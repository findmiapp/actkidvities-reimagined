create table ak_private.listing_embedding_jobs (
  listing_slug text primary key references public.listings(slug) on delete cascade,
  source_text text not null,
  attempts smallint not null default 0 check (attempts between 0 and 5),
  available_at timestamptz not null default now(),
  lease_token uuid,
  lease_until timestamptz,
  last_failure text check (last_failure in ('inference_failed', 'invalid_embedding')),
  check ((lease_token is null) = (lease_until is null))
);

alter table ak_private.listing_embedding_jobs enable row level security;
revoke all on ak_private.listing_embedding_jobs from public, anon, authenticated, service_role;

create index listing_embedding_jobs_due on ak_private.listing_embedding_jobs (available_at, listing_slug)
where attempts < 5;

create function ak_private.embedding_source(
  title text, description text, category text, kind text, interests text[]
)
returns text
language sql immutable set search_path = ''
as $$
  select title || '. ' || description || ' ' || category || ' ' || kind
    || '. ' || coalesce(array_to_string(interests, ', '), '') || '.';
$$;

create function ak_private.queue_listing_embedding()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  source text;
begin
  if not (new.published and new.available) then
    delete from ak_private.listing_embedding_jobs where listing_slug = new.slug;
    delete from public.listing_embeddings where listing_slug = new.slug;
    return new;
  end if;

  source := ak_private.embedding_source(new.title, new.description, new.category, new.kind, new.interests);
  if tg_op = 'UPDATE' and old.published and old.available
    and source = ak_private.embedding_source(old.title, old.description, old.category, old.kind, old.interests) then
    return new;
  end if;

  insert into ak_private.listing_embedding_jobs as job (listing_slug, source_text)
  values (new.slug, source)
  on conflict (listing_slug) do update
    set source_text = excluded.source_text, attempts = 0, available_at = now(),
      lease_token = null, lease_until = null, last_failure = null
    where job.source_text is distinct from excluded.source_text;

  -- A result from an older version of the listing should not be ranked.
  delete from public.listing_embeddings where listing_slug = new.slug;
  return new;
end;
$$;

create trigger queue_listing_embedding
after insert or update of title, description, category, kind, interests, published, available
on public.listings for each row execute function ak_private.queue_listing_embedding();

create function ak_private.claim_listing_embeddings(batch_size integer)
returns table (listing_slug text, source_text text, lease_token uuid, attempt smallint)
language sql volatile set search_path = ''
as $$
  with eligible as (
    select jobs.listing_slug
    from ak_private.listing_embedding_jobs jobs
    where jobs.attempts < 5 and jobs.available_at <= now()
      and (jobs.lease_until is null or jobs.lease_until <= now())
    order by jobs.available_at, jobs.listing_slug
    limit least(greatest(coalesce(batch_size, 1), 1), 10)
    for update skip locked
  )
  update ak_private.listing_embedding_jobs jobs
  set attempts = jobs.attempts + 1, lease_token = gen_random_uuid(), lease_until = now() + interval '5 minutes'
  from eligible
  where jobs.listing_slug = eligible.listing_slug
  returning jobs.listing_slug, jobs.source_text, jobs.lease_token, jobs.attempts;
$$;

create function ak_private.finish_listing_embedding(
  job_slug text, job_token uuid, result_embedding extensions.vector
)
returns boolean
language plpgsql set search_path = ''
as $$
begin
  if result_embedding is null or extensions.vector_dims(result_embedding) <> 384
    or abs(extensions.vector_norm(result_embedding) - 1) > 0.02 then
    raise exception 'Expected a normalized 384-dimensional embedding' using errcode = '22023';
  end if;

  -- Use the same listing-before-queue lock order as a publication or listing edit.
  perform 1 from public.listings
    where slug = job_slug and published and available for update;
  if not found then return false; end if;

  delete from ak_private.listing_embedding_jobs
    where listing_slug = job_slug and lease_token = job_token and lease_until > now();
  if not found then return false; end if;

  insert into public.listing_embeddings (listing_slug, embedding, model_revision)
  values (job_slug, result_embedding, '751bff37182d3f1213fa05d7196b954e230abad9')
  on conflict (listing_slug) do update
    set embedding = excluded.embedding, model_revision = excluded.model_revision;
  return true;
end;
$$;

create function ak_private.retry_listing_embedding(job_slug text, job_token uuid, failure text)
returns boolean
language plpgsql set search_path = ''
as $$
begin
  if failure is null or failure not in ('inference_failed', 'invalid_embedding') then
    raise exception 'Unexpected embedding failure code' using errcode = '22023';
  end if;

  update ak_private.listing_embedding_jobs
    set last_failure = failure, lease_token = null, lease_until = null,
      available_at = now() + make_interval(secs => 30 * (1 << (attempts - 1)))
    where listing_slug = job_slug and lease_token = job_token and lease_until > now();
  return found;
end;
$$;

revoke all on function ak_private.embedding_source(text, text, text, text, text[]),
  ak_private.queue_listing_embedding(), ak_private.claim_listing_embeddings(integer),
  ak_private.finish_listing_embedding(text, uuid, extensions.vector), ak_private.retry_listing_embedding(text, uuid, text)
  from public, anon, authenticated, service_role;

insert into ak_private.listing_embedding_jobs (listing_slug, source_text)
  select listing.slug, ak_private.embedding_source(
    listing.title, listing.description, listing.category, listing.kind, listing.interests
  )
  from public.listings listing
  where listing.published and listing.available and not exists (
    select 1 from public.listing_embeddings embedding
    where embedding.listing_slug = listing.slug
      and embedding.model_revision = '751bff37182d3f1213fa05d7196b954e230abad9'
  )
  on conflict (listing_slug) do nothing;
