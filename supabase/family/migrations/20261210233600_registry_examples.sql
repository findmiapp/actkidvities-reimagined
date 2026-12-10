create table if not exists public.registry_examples (
  slug text primary key,
  title text not null check (char_length(title) between 1 and 80),
  kind text not null check (kind in ('Birthday','Holiday','General wishlist','Baby registry','Educational wishlist','Experience wishlist')),
  description text not null check (char_length(description) between 1 and 240),
  listing_slugs text[] not null check (cardinality(listing_slugs) between 1 and 6),
  is_demo boolean not null default true check (is_demo)
);

alter table public.registry_examples enable row level security;
revoke all on public.registry_examples from anon, authenticated;
grant select on public.registry_examples to anon, authenticated;
create policy "Read synthetic registry inspiration" on public.registry_examples
for select to anon, authenticated using (is_demo);

insert into public.registry_examples(slug, title, kind, description, listing_slugs) values
  ('little-engineer', 'Little engineer', 'Birthday', 'Mix a hands-on building party with a project to keep making at home.', array['inventors-birthday-lab','pocket-circuit-lab','lego-city-studio']),
  ('winter-makers', 'Winter makers', 'Holiday', 'A creative holiday shortlist for a family that enjoys working with their hands.', array['clay-at-home-kit','winter-makers-market']),
  ('slow-sunday', 'Slow Sunday', 'General wishlist', 'Simple ideas for a weekend with time to read, play, and take things slowly.', array['quiet-storytime','space-stories-library-pack']),
  ('first-outings', 'First family outings', 'Baby registry', 'A gentle first outing and future ideas for a family with growing siblings.', array['quiet-storytime','family-open-studio','make-believe-building-set']),
  ('science-outside', 'Science outside', 'Educational wishlist', 'Take an interest in local wildlife from the window to the neighborhood park.', array['window-garden-kit','winter-bird-count','birdhouse-builders']),
  ('field-day', 'A neighborhood field day', 'Experience wishlist', 'Movement and the outdoors for siblings who like to stay active.', array['first-touch-soccer','build-and-fly-a-kite','backyard-skills-set']),
  ('little-baker', 'Little baker', 'Birthday', 'A pretend party plan for a child who always wants to help in the kitchen.', array['mini-pizza-birthday-table','tiny-bakers-starter-kit']),
  ('paper-worlds', 'Paper worlds', 'Educational wishlist', 'Drawing, making books, and short projects for a young storyteller.', array['draw-your-first-comic','bookbinding-for-beginners','space-stories-library-pack']),
  ('theater-at-home', 'Theater at home', 'Holiday', 'See a puppet show and bring the idea home with a tabletop theater.', array['the-little-lantern-show','pocket-shadow-theater']),
  ('make-some-noise', 'Make a little music', 'Experience wishlist', 'A mix of gentle group music and instruments to experiment with at home.', array['little-rhythm-lab','make-a-one-song-band','build-a-beat-box'])
on conflict (slug) do nothing;
