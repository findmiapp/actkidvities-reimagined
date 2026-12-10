create schema if not exists ak_private;
revoke all on schema ak_private from public, anon, authenticated;
create table if not exists ak_private.provider_bridge (
  slot boolean primary key default true check(slot),
  secret_digest bytea not null check(octet_length(secret_digest) = 32)
);
revoke all on ak_private.provider_bridge from public, anon, authenticated;

create or replace function public.publish_demo_offering(
  bridge_token text,
  owner uuid,
  offer_template text,
  offer_location text,
  offer_price integer,
  make_public boolean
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
  result_slug text;
  offer_title text;
  offer_kind text;
  offer_description text;
  offer_category text;
  offer_interests text[];
  offer_image text;
begin
  if bridge_token is null or bridge_token !~ '^[a-f0-9]{64}$' then
    raise exception 'Publishing authentication failed' using errcode = '42501';
  end if;
  select p.secret_digest into expected from ak_private.provider_bridge p where slot = true;
  if expected is null then
    raise exception 'Publishing authentication failed' using errcode = '42501';
  end if;
  offered := sha256(convert_to(bridge_token, 'UTF8'));
  for i in 0..31 loop
    mismatch := mismatch | (get_byte(offered, i) # get_byte(expected, i));
  end loop;
  if mismatch <> 0 then
    raise exception 'Publishing authentication failed' using errcode = '42501';
  end if;
  if owner is null or offer_location is null or offer_location not in
    ('Brooklyn', 'Staten Island', 'Manhattan', 'Jersey City', 'Hoboken', 'Bayonne')
    or offer_price is null or offer_price not between 0 and 300 or make_public is null then
    raise exception 'Invalid listing details' using errcode = '22023';
  end if;
  case offer_template
    when 'activity' then
      offer_title := 'After-school Paper Engineering';
      offer_kind := 'Activity';
      offer_description := 'Build bridges and moving sculptures with recycled paper in this fictional drop-in workshop.';
      offer_category := 'Arts & Crafts';
      offer_interests := array['engineering', 'crafts', 'STEM'];
      offer_image := '/catalog/arts.webp';
    when 'event' then
      offer_title := 'Little Lantern Walk';
      offer_kind := 'Event';
      offer_description := 'A short, guided evening walk ending with a story circle. A fictional event.';
      offer_category := 'Outdoors';
      offer_interests := array['nature', 'walk', 'storytelling'];
      offer_image := '/catalog/outdoors.webp';
    when 'experience' then
      offer_title := 'Neighborhood Sound Lab';
      offer_kind := 'Experience';
      offer_description := 'Explore rhythm with everyday instruments in a small group. A fictional hands-on experience.';
      offer_category := 'Music';
      offer_interests := array['music', 'rhythm', 'hands-on'];
      offer_image := '/catalog/music.webp';
    when 'product' then
      offer_title := 'Pocket Planet Field Kit';
      offer_kind := 'Product';
      offer_description := 'A fictional field journal kit with paper tools for exploring the world outside.';
      offer_category := 'STEM';
      offer_interests := array['science', 'nature', 'observation'];
      offer_image := '/catalog/stem.webp';
    when 'birthday' then
      offer_title := 'Cardboard Kingdom Birthday';
      offer_kind := 'Birthday';
      offer_description := 'A fictional hosted birthday for building a collaborative cardboard castle.';
      offer_category := 'Parties';
      offer_interests := array['engineering', 'birthday', 'crafts'];
      offer_image := '/catalog/play.webp';
    else
      raise exception 'Invalid offering template' using errcode = '22023';
  end case;

  owned_slug := 'studio-demo-' || left(encode(sha256(convert_to(bridge_token || owner::text, 'UTF8')), 'hex'), 20);
  insert into public.listings as existing(
    slug, owner_id, title, kind, description, category, location, price,
    min_age, max_age, setting, interests, starts_at, image, capacity, published, is_demo
  ) values (
    owned_slug, owner, offer_title, offer_kind, offer_description, offer_category, offer_location, offer_price,
    5, 12, case when offer_kind = 'Event' then 'Outdoor' else 'Indoor' end,
    offer_interests, case when offer_kind <> 'Product' then now() + interval '2 days' end,
    offer_image, case when offer_kind = 'Birthday' then 12 end, make_public, true
  )
  on conflict(slug) do update
    set title = excluded.title, kind = excluded.kind, description = excluded.description,
        category = excluded.category, location = excluded.location, price = excluded.price,
        setting = excluded.setting, interests = excluded.interests, starts_at = excluded.starts_at,
        image = excluded.image, capacity = excluded.capacity, published = excluded.published
    where existing.owner_id = owner and existing.is_demo
  returning existing.slug into result_slug;
  if result_slug is null then
    raise exception 'Offering owner did not match' using errcode = '42501';
  end if;
  return result_slug;
end;
$$;

revoke all on function public.publish_demo_offering(text, uuid, text, text, integer, boolean) from public, authenticated;
grant execute on function public.publish_demo_offering(text, uuid, text, text, integer, boolean) to anon;
