create schema if not exists ak_private;
revoke all on schema ak_private from public, anon, authenticated;

create table if not exists ak_private.demo_pool_config (
  slot boolean primary key default true check (slot),
  token_digest bytea not null check (octet_length(token_digest) = 32)
);

create table if not exists ak_private.demo_seats (
  email text primary key,
  kind text not null check (kind in ('family', 'provider')),
  seat_number smallint not null check (seat_number between 1 and 50),
  claimed_at timestamptz,
  unique (kind, seat_number)
);

revoke all on ak_private.demo_pool_config, ak_private.demo_seats from public, anon, authenticated;

create or replace function public.claim_demo_account(pool_token text, seat_kind text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected bytea;
  offered bytea;
  mismatch integer := 0;
  seat_email text;
begin
  if pool_token is null or pool_token !~ '^[a-f0-9]{64}$'
    or seat_kind is null or seat_kind not in ('family', 'provider') then
    return null;
  end if;
  select token_digest into expected from ak_private.demo_pool_config where slot;
  if expected is null then
    return null;
  end if;
  offered := sha256(convert_to(pool_token, 'UTF8'));
  for i in 0..31 loop
    mismatch := mismatch | (get_byte(offered, i) # get_byte(expected, i));
  end loop;
  if mismatch <> 0 then
    return null;
  end if;

  update ak_private.demo_seats as used
  set claimed_at = now()
  from (
    select email from ak_private.demo_seats
    where kind = seat_kind and claimed_at is null
    order by seat_number
    for update skip locked
    limit 1
  ) as next
  where used.email = next.email
  returning used.email into seat_email;
  return seat_email;
end;
$$;

revoke all on function public.claim_demo_account(text, text) from public, authenticated;
grant execute on function public.claim_demo_account(text, text) to anon;

-- Only the project administrator can seed synthetic Auth identities.
-- Credentials are generated and bcrypt-hashed outside the database.
create or replace function ak_private.seed_demo_accounts(credentials jsonb, pool_digest bytea)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  seat record;
  account_id uuid;
  account_email text;
  example_id uuid;
  seeded integer := 0;
begin
  insert into ak_private.demo_pool_config (slot, token_digest) values (true, pool_digest)
  on conflict (slot) do nothing;
  if not exists (select 1 from ak_private.demo_pool_config where slot and token_digest = pool_digest) then
    raise exception 'Demo pool digest differs from the configured pool';
  end if;

  for seat in select * from jsonb_to_recordset(credentials)
    as row(kind text, seat_number smallint, password_hash text)
  loop
    if seat.kind not in ('family','provider') or seat.seat_number not between 1 and 50
      or seat.password_hash is null or seat.password_hash !~ '^\$2[ab]\$10\$[./A-Za-z0-9]{53}$' then
      raise exception 'Invalid synthetic seat record';
    end if;
    account_email := 'ak-demo-' || seat.kind || '-' || lpad(seat.seat_number::text, 2, '0') || '@reimagined-demo.invalid';
    select id into account_id from auth.users where email = account_email
      and raw_app_meta_data->>'competition_demo' = 'true'
      and raw_app_meta_data->>'demo_role' = seat.kind;

    if account_id is null then
      account_id := gen_random_uuid();
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        confirmation_token, recovery_token, email_change_token_new, email_change,
        raw_app_meta_data, raw_user_meta_data, is_super_admin, created_at, updated_at
      ) values (
        '00000000-0000-0000-0000-000000000000', account_id, 'authenticated', 'authenticated',
        account_email, seat.password_hash, now(), '', '', '', '',
        jsonb_build_object('provider','email','providers',jsonb_build_array('email'),'competition_demo',true,'demo_role',seat.kind),
        '{}'::jsonb, false, now(), now()
      );
      insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
      values (account_id::text, account_id, jsonb_build_object(
        'sub', account_id::text, 'email', account_email, 'email_verified', true
      ), 'email', now(), now());
    end if;

    insert into ak_private.demo_seats (email, kind, seat_number)
    values (account_email, seat.kind, seat.seat_number)
    on conflict (email) do nothing;
    seeded := seeded + 1;

    if seat.kind = 'family' and seat.seat_number <= 10 then
      insert into public.family_profiles (owner_id, display_name, neighborhood)
      values (account_id, 'Demo family ' || seat.seat_number,
        (array['Brooklyn','Staten Island','Manhattan','Jersey City','Hoboken','Bayonne'])[1+(seat.seat_number-1)%6])
      on conflict (owner_id) do nothing;
      insert into public.fictional_children (owner_id, display_name, age)
      values (account_id,
        (array['Juniper','Milo','Clover','River','Indigo','Wren','Poppy','Sage','Rowan','Fern'])[seat.seat_number],
        2 + seat.seat_number)
      on conflict (owner_id, display_name) do nothing;
      insert into public.family_items (owner_id, listing_slug, listing_title, kind, collection, planned_for)
      values (account_id, 'quiet-storytime', 'Quiet Storytime', 'planned', 'Weekend ideas', current_date + 1 + seat.seat_number % 4),
             (account_id, 'pocket-circuit-lab', 'Pocket Circuit Lab', 'saved', 'Gifts & birthdays', null)
      on conflict (owner_id, listing_slug, kind) do nothing;

      example_id := md5(account_id::text || '/demo-registry')::uuid;
      insert into public.registries (id, owner_id, title, kind, is_public)
      values (example_id, account_id, 'A wishlist for our next adventure', 'General wishlist', false)
      on conflict (id) do nothing;
      insert into public.registry_items (registry_id, listing_slug, listing_title, kind)
      values (example_id, 'pocket-circuit-lab', 'Pocket Circuit Lab', 'Product'),
             (example_id, 'design-a-marble-machine', 'Design a Marble Machine', 'Experience')
      on conflict (registry_id, listing_slug) do nothing;
    end if;
  end loop;
  return seeded;
end;
$$;

revoke all on function ak_private.seed_demo_accounts(jsonb, bytea) from public, anon, authenticated;
