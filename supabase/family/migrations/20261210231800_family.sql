create table if not exists public.family_profiles (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check(char_length(display_name) between 1 and 60),
  neighborhood text not null check(char_length(neighborhood) between 1 and 60)
);

create table if not exists public.fictional_children (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check(char_length(display_name) between 1 and 30),
  age int not null check(age between 0 and 17),
  unique(owner_id, display_name)
);

create table if not exists public.family_items (
  owner_id uuid not null references auth.users(id) on delete cascade,
  listing_slug text not null check(length(listing_slug) between 1 and 100),
  listing_title text not null check(length(listing_title) between 1 and 120),
  kind text not null check(kind in ('saved', 'planned')),
  planned_for date,
  collection text not null default 'Favorites' check(length(collection) between 1 and 40),
  created_at timestamptz not null default now(),
  primary key(owner_id, listing_slug, kind),
  check (kind <> 'planned' or planned_for is not null)
);

create table if not exists public.registries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check(length(title) between 1 and 80),
  kind text not null check(kind in ('Birthday','Holiday','General wishlist','Baby registry','Educational wishlist','Experience wishlist')),
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.registry_items (
  registry_id uuid not null references public.registries(id) on delete cascade,
  listing_slug text not null check(length(listing_slug) between 1 and 100),
  listing_title text not null check(length(listing_title) between 1 and 120),
  kind text not null check(kind in ('Activity','Event','Experience','Product','Birthday')),
  primary key(registry_id, listing_slug)
);

alter table public.family_profiles enable row level security;
alter table public.fictional_children enable row level security;
alter table public.family_items enable row level security;
alter table public.registries enable row level security;
alter table public.registry_items enable row level security;

revoke all on public.family_profiles, public.fictional_children, public.family_items, public.registries, public.registry_items from anon, authenticated;
grant select, insert, update on public.family_profiles, public.fictional_children, public.family_items, public.registries to authenticated;
grant select, insert, delete on public.registry_items to authenticated;
grant select(id, title, kind, is_public, created_at) on public.registries to anon;
grant select on public.registry_items to anon;

create policy "Owner manages their family profile" on public.family_profiles for all to authenticated
using (owner_id = (select auth.uid())) with check(owner_id = (select auth.uid()));
create policy "Owner manages their fictional children" on public.fictional_children for all to authenticated
using (owner_id = (select auth.uid())) with check(owner_id = (select auth.uid()));
create policy "Owner manages their plans and saves" on public.family_items for all to authenticated
using (owner_id = (select auth.uid())) with check(owner_id = (select auth.uid()));

create policy "Anyone can view explicitly shared registries" on public.registries for select to anon, authenticated
using (is_public or owner_id = (select auth.uid()));
create policy "Owner creates their registries" on public.registries for insert to authenticated
with check(owner_id = (select auth.uid()));
create policy "Owner updates their registries" on public.registries for update to authenticated
using(owner_id = (select auth.uid())) with check(owner_id = (select auth.uid()));

create policy "Visitors can view items on registries they can view" on public.registry_items for select to anon, authenticated
using (exists(select id from public.registries where id = registry_id));
create policy "Owner adds their registry items" on public.registry_items for insert to authenticated
with check (exists(select id from public.registries where id = registry_id and owner_id = (select auth.uid())));
create policy "Owner removes their registry items" on public.registry_items for delete to authenticated
using (exists(select id from public.registries where id = registry_id and owner_id = (select auth.uid())));

create index if not exists registries_owner_idx on public.registries(owner_id);
