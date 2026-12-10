create or replace function public.read_demo_offering(bridge_token text, owner uuid)
returns table (slug text, title text, kind text, location text, price numeric, published boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  expected bytea;
  offered bytea;
  mismatch integer := 0;
  owned_slug text;
begin
  if owner is null or bridge_token is null or bridge_token !~ '^[a-f0-9]{64}$' then
    return;
  end if;
  select config.secret_digest into expected from ak_private.provider_bridge config where slot;
  if expected is null then
    return;
  end if;
  offered := sha256(convert_to(bridge_token, 'UTF8'));
  for i in 0..31 loop
    mismatch := mismatch | (get_byte(offered, i) # get_byte(expected, i));
  end loop;
  if mismatch <> 0 then
    return;
  end if;

  owned_slug := 'studio-demo-' || left(encode(sha256(convert_to(bridge_token || owner::text, 'UTF8')), 'hex'), 20);
  return query select listing.slug, listing.title, listing.kind, listing.location, listing.price, listing.published
    from public.listings listing
    where listing.slug = owned_slug and listing.owner_id = owner and listing.is_demo;
end;
$$;

revoke all on function public.read_demo_offering(text, uuid) from public, authenticated;
grant execute on function public.read_demo_offering(text, uuid) to anon;
