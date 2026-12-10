create or replace function ak_private.link_demo_storefront()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  storefront text;
begin
  if new.owner_id is not null and new.is_demo then
    perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text, 2710));
    select business.slug into storefront from public.businesses business where business.owner_id = new.owner_id;
    if storefront is not null then
      new.business_slug := storefront;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function ak_private.link_demo_storefront() from public, anon, authenticated;
create trigger link_demo_storefront before insert or update on public.listings
for each row execute function ak_private.link_demo_storefront();

create or replace function public.save_demo_storefront(
  bridge_token text,
  owner uuid,
  storefront_template text,
  storefront_location text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected bytea;
  offered bytea;
  mismatch integer := 0;
  owned_slug text;
  saved_slug text;
  store_name text;
  store_description text;
  store_image text;
  lat numeric;
  lon numeric;
begin
  if owner is null or bridge_token is null or bridge_token !~ '^[a-f0-9]{64}$' then
    raise exception 'Storefront authentication failed' using errcode = '42501';
  end if;
  select config.secret_digest into expected from ak_private.provider_bridge config where slot;
  if expected is null then
    raise exception 'Storefront authentication failed' using errcode = '42501';
  end if;
  offered := sha256(convert_to(bridge_token, 'UTF8'));
  for i in 0..31 loop
    mismatch := mismatch | (get_byte(offered, i) # get_byte(expected, i));
  end loop;
  if mismatch <> 0 then
    raise exception 'Storefront authentication failed' using errcode = '42501';
  end if;

  case storefront_template
    when 'maker' then
      store_name := 'Paper Moon Makers';
      store_description := 'A fictional neighborhood workshop for families who like to learn by making things together.';
      store_image := '/catalog/arts.webp';
    when 'outdoors' then
      store_name := 'Little Trail Collective';
      store_description := 'A fictional outdoors club offering gentle local adventures for kids and their families.';
      store_image := '/catalog/outdoors.webp';
    when 'music' then
      store_name := 'Bright Note Studio';
      store_description := 'A fictional studio where curious kids can explore instruments, movement, and sound.';
      store_image := '/catalog/music.webp';
    else
      raise exception 'Invalid storefront template' using errcode = '22023';
  end case;

  select point.latitude, point.longitude into lat, lon
  from (values
    ('Brooklyn',40.67820,-73.94420), ('Staten Island',40.57900,-74.15100), ('Manhattan',40.78310,-73.97120),
    ('Jersey City',40.71780,-74.04310), ('Hoboken',40.74390,-74.03240), ('Bayonne',40.66870,-74.11430)
  ) as point(area,latitude,longitude) where point.area = storefront_location;
  if lat is null then
    raise exception 'Invalid storefront location' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(owner::text, 2710));
  owned_slug := 'studio-shop-' || left(encode(sha256(convert_to(bridge_token || '/storefront/' || owner::text, 'UTF8')), 'hex'), 20);
  insert into public.businesses as existing(slug,name,description,location,image,owner_id,is_demo)
  values(owned_slug,store_name,store_description,storefront_location,store_image,owner,true)
  on conflict(slug) do update
  set name=excluded.name,description=excluded.description,location=excluded.location,image=excluded.image
  where existing.owner_id=owner and existing.is_demo
  returning existing.slug into saved_slug;
  if saved_slug is null then
    raise exception 'Storefront owner did not match' using errcode = '42501';
  end if;

  insert into public.business_locations(slug,business_slug,area,venue,latitude,longitude,is_demo)
  values(owned_slug,owned_slug,storefront_location,store_name || ' demonstration location',lat,lon,true)
  on conflict(slug) do update set area=excluded.area,venue=excluded.venue,latitude=excluded.latitude,longitude=excluded.longitude;
  update public.listings listing set business_slug = saved_slug
    where listing.owner_id = owner and listing.is_demo and listing.business_slug is distinct from saved_slug;
  return saved_slug;
end;
$$;

revoke all on function public.save_demo_storefront(text,uuid,text,text) from public, authenticated;
grant execute on function public.save_demo_storefront(text,uuid,text,text) to anon;
