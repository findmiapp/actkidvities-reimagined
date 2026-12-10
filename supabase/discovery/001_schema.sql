create table if not exists public.businesses (
  slug text primary key,
  name text not null check (char_length(name) between 2 and 100),
  description text not null,
  location text not null,
  image text not null default '/catalog/play.webp',
  owner_id uuid,
  is_demo boolean not null default true
);

create table if not exists public.categories (
  slug text primary key,
  name text not null unique
);

create table if not exists public.business_locations (
  slug text primary key,
  business_slug text not null references public.businesses(slug),
  area text not null,
  venue text not null,
  latitude numeric(8,5),
  longitude numeric(8,5),
  is_demo boolean not null default true
);

create table if not exists public.listings (
  slug text primary key,
  title text not null check (char_length(title) between 2 and 160),
  kind text not null check (kind in ('Activity', 'Event', 'Experience', 'Product', 'Birthday')),
  description text not null check (char_length(description) between 2 and 1200),
  category text not null,
  location text not null,
  price numeric(8,2) not null default 0 check (price >= 0),
  min_age smallint not null default 0 check (min_age between 0 and 18),
  max_age smallint not null default 18 check (max_age between min_age and 18),
  setting text not null default 'Either' check (setting in ('Indoor', 'Outdoor', 'Either')),
  accessibility text[] not null default '{}',
  interests text[] not null default '{}',
  available boolean not null default true,
  starts_at timestamptz,
  image text not null default '/catalog/play.webp',
  business_slug text references public.businesses(slug),
  owner_id uuid,
  capacity smallint check (capacity > 0),
  published boolean not null default true,
  is_demo boolean not null default true,
  created_at timestamptz not null default now(),
  lexemes tsvector generated always as (
    to_tsvector('english', title || ' ' || description || ' ' || category || ' ' || kind)
  ) stored
);

create index if not exists listings_text on public.listings using gin (lexemes);
create index if not exists listings_filters on public.listings (location, kind, starts_at, price) where published and available;

create table if not exists public.reviews (
  id text primary key,
  listing_slug text not null references public.listings(slug),
  attribution text not null,
  body text not null,
  stars smallint not null check (stars between 1 and 5),
  is_demo boolean not null default true
);

create unique index if not exists businesses_one_per_owner on public.businesses (owner_id) where owner_id is not null;

alter table public.businesses enable row level security;
alter table public.categories enable row level security;
alter table public.business_locations enable row level security;
alter table public.listings enable row level security;
alter table public.reviews enable row level security;

create policy "Read public businesses" on public.businesses for select to anon, authenticated using (true);
create policy "Read public categories" on public.categories for select to anon, authenticated using (true);
create policy "Read public locations" on public.business_locations for select to anon, authenticated using (true);
create policy "Read public listings" on public.listings for select to anon, authenticated using (published);
create policy "Read public demo reviews" on public.reviews for select to anon, authenticated using (
  is_demo and exists(select 1 from public.listings where slug = listing_slug and published)
);

revoke select on public.listings, public.businesses from anon, authenticated;
grant select (slug, name, description, location, image, is_demo) on public.businesses to anon, authenticated;
grant select on public.categories, public.business_locations, public.reviews to anon, authenticated;
grant select (slug, title, kind, description, category, location, price, min_age, max_age, setting, accessibility, interests, available, starts_at, image, business_slug, capacity, published, created_at, lexemes) on public.listings to anon, authenticated;
revoke insert, update, delete on public.businesses, public.categories, public.business_locations, public.listings, public.reviews from anon, authenticated;

create or replace function public.search_catalog(terms text default '', filters jsonb default '{}')
returns table (
  slug text, title text, kind text, description text, category text, location text,
  price numeric, min_age smallint, max_age smallint, setting text, accessibility text[],
  interests text[], available boolean, starts_at timestamptz, image text, business_slug text,
  capacity smallint, published boolean, rank real
) language sql stable security invoker set search_path = '' as $$
  with tokens as (
    select case when count(*) > 0 then to_tsquery('english', string_agg(quote_literal(word), ' | ')) end as q
    from unnest(tsvector_to_array(to_tsvector('english', left(coalesce(terms, ''), 200)))) as word
  )
  select l.slug, l.title, l.kind, l.description, l.category, l.location, l.price,
         l.min_age, l.max_age, l.setting, l.accessibility, l.interests, l.available,
         l.starts_at, l.image, l.business_slug, l.capacity, l.published,
         coalesce(ts_rank_cd(l.lexemes, tokens.q), 0) as rank
  from public.listings l cross join tokens
  where l.published and l.available
    and (not(filters ? 'location') or lower(l.location) = lower(filters->>'location'))
    and (not(filters ? 'category') or lower(l.category) = lower(filters->>'category'))
    and (not(filters ? 'kind') or lower(l.kind) = lower(filters->>'kind'))
    and (not(filters ? 'setting') or lower(l.setting) in (lower(filters->>'setting'), 'either'))
    and (not(filters ? 'accessibility') or filters->>'accessibility' = any(l.accessibility))
    and (not(filters ? 'maxPrice') or l.price <= (filters->>'maxPrice')::numeric)
    and (not(filters ? 'strictPrice') or l.price < (filters->>'strictPrice')::numeric)
    and (not(filters ? 'capacity') or l.capacity >= (filters->>'capacity')::smallint)
    and (not(filters ? 'start') or l.starts_at >= (filters->>'start')::timestamptz)
    and (not(filters ? 'end') or l.starts_at < (filters->>'end')::timestamptz)
    and not exists (
      select 1 from jsonb_array_elements_text(coalesce(filters->'ages','[]')) as age
      where age::numeric not between l.min_age and l.max_age
    )
  order by rank desc, l.created_at desc, l.slug
  limit 500;
$$;

revoke execute on function public.search_catalog(text,jsonb) from public;
grant execute on function public.search_catalog(text,jsonb) to anon, authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'listings') then
    alter publication supabase_realtime add table public.listings;
  end if;
end $$;
