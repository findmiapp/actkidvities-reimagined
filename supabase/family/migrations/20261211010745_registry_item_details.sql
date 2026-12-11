alter table public.registries
  add column if not exists description text not null default ''
  check (char_length(description) <= 240);

alter table public.registry_items
  add column if not exists quantity smallint not null default 1
  check (quantity between 1 and 99),
  add column if not exists priority text not null default 'standard'
  check (priority in ('standard', 'high'));

grant update (quantity, priority) on public.registry_items to authenticated;

create policy "Owner updates their registry item options" on public.registry_items for update to authenticated
using (exists (
  select id from public.registries where id = registry_id and owner_id = (select auth.uid())
))
with check (exists (
  select id from public.registries where id = registry_id and owner_id = (select auth.uid())
));

create or replace function public.read_shared_registry(requested_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'title', registry.title,
    'kind', registry.kind,
    'description', registry.description,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'listing_slug', item.listing_slug,
        'listing_title', item.listing_title,
        'kind', item.kind,
        'quantity', item.quantity,
        'priority', item.priority
      ) order by item.priority, item.listing_title)
      from public.registry_items item where item.registry_id = registry.id
    ), '[]'::jsonb)
  )
  from public.registries registry
  where registry.id = requested_id and registry.is_public
$$;

revoke all on function public.read_shared_registry(uuid) from public;
grant execute on function public.read_shared_registry(uuid) to anon, authenticated;
