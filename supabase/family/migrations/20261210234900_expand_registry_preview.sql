update public.registry_examples
set listing_slugs = array[
  'pocket-circuit-lab', 'lego-city-studio', 'junior-science-open-lab',
  'design-a-marble-machine', 'inventors-birthday-lab'
]
where slug = 'little-engineer' and is_demo;
