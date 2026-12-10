create extension if not exists vector with schema extensions;

create table if not exists public.listing_embeddings (
  listing_slug text primary key references public.listings(slug) on delete cascade,
  embedding extensions.vector(384) not null,
  model_revision text not null
);

alter table public.listing_embeddings enable row level security;

create policy "Read vectors for public listings"
on public.listing_embeddings for select to anon, authenticated
using (exists (select 1 from public.listings where slug = listing_slug and published and available));

revoke insert, update, delete on public.listing_embeddings from anon, authenticated;
grant select on public.listing_embeddings to anon, authenticated;

create or replace function public.concept_catalog(
  query_vector extensions.vector,
  terms text default '',
  filters jsonb default '{}'
)
returns table (
  slug text, title text, kind text, category text, location text, price numeric,
  min_age smallint, max_age smallint, starts_at timestamptz, similarity double precision
)
language sql stable security invoker set search_path = ''
as $$
  with candidates as (
    select catalog.*, case
      when extensions.vector_dims(query_vector) = 384 and embedding.embedding is not null then
        1.0 - (embedding.embedding operator(extensions.<=>) query_vector)
      else null
    end as similarity
    from public.search_catalog(terms, filters) catalog
    left join public.listing_embeddings embedding on embedding.listing_slug = catalog.slug
      and embedding.model_revision = '751bff37182d3f1213fa05d7196b954e230abad9'
  )
  select candidates.slug, candidates.title, candidates.kind, candidates.category, candidates.location,
         candidates.price, candidates.min_age, candidates.max_age, candidates.starts_at, candidates.similarity
  from candidates
  where candidates.similarity >= 0.2 or candidates.rank > 0
  order by 0.8 * greatest(coalesce(candidates.similarity, 0), 0)
    + 0.2 * least(candidates.rank * 4, 1) desc, candidates.slug
  limit 12;
$$;

revoke execute on function public.concept_catalog(extensions.vector, text, jsonb) from public;
grant execute on function public.concept_catalog(extensions.vector, text, jsonb) to anon, authenticated;
