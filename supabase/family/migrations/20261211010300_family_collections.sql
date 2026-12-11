create table public.family_collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (
    char_length(name) between 1 and 40
    and name = btrim(name)
    and name !~ '[[:cntrl:]]'
    and lower(name) not in ('favorites', 'weekend ideas', 'rainy-day list', 'gifts & birthdays')
  ),
  created_at timestamptz not null default now(),
  unique (owner_id, id)
);

create unique index family_collections_owner_name_key on public.family_collections (owner_id, lower(name));

alter table public.family_collections enable row level security;

revoke all on public.family_collections from anon, authenticated;
grant select, insert on public.family_collections to authenticated;

create policy "Owners view their collections" on public.family_collections
for select to authenticated using (owner_id = (select auth.uid()));

create policy "Owners create their collections" on public.family_collections
for insert to authenticated with check (owner_id = (select auth.uid()));

alter table public.family_items
  add column collection_id uuid,
  add constraint family_items_owned_collection_fkey
    foreign key (owner_id, collection_id) references public.family_collections (owner_id, id),
  add constraint family_items_collection_for_save
    check (collection_id is null or kind = 'saved');

create index family_items_owner_collection_idx on public.family_items (owner_id, collection_id)
where collection_id is not null;
