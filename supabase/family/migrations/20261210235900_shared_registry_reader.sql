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
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'listing_slug', item.listing_slug,
        'listing_title', item.listing_title,
        'kind', item.kind
      ) order by item.listing_title)
      from public.registry_items item where item.registry_id = registry.id
    ), '[]'::jsonb)
  )
  from public.registries registry
  where registry.id = requested_id and registry.is_public
$$;

revoke all on function public.read_shared_registry(uuid) from public;
grant execute on function public.read_shared_registry(uuid) to anon, authenticated;
