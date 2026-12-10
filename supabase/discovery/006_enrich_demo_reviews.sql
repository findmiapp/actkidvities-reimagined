update public.reviews as review
set body = demo.body
from (values
    ('demo-review-1', 'make-a-mini-clay-village', 'The clay houses were easy to make in stages. Taking a break halfway through helped our family finish a little village together.'),
    ('demo-review-2', 'lego-bridge-builders', 'The build-and-test rounds gave our older kid a challenge and our younger kid a way to help by sorting pieces.'),
    ('demo-review-3', 'trail-detectives', 'The short trail left time to stop for tracks and leaves. We liked that the group waited at each marker.'),
    ('demo-review-4', 'first-touch-soccer', 'The drills started slowly and built up to partner play. A first-time player could get comfortable before the group game.'),
    ('demo-review-5', 'little-rhythm-lab', 'The instructor let us try the shakers before joining in. It made the group rhythm feel approachable.'),
    ('demo-review-6', 'pizza-dough-play', 'Shaping a small pizza kept the project manageable. The toppings table made it easy for everyone to make a different one.'),
    ('demo-review-7', 'draw-your-first-comic', 'The folded-napkin sketch was a good warm-up before drawing the first panel. We finished a three-panel story together.'),
    ('demo-review-8', 'birdhouse-builders', 'An adult could hold the pieces while the kids assembled the box. The notes about where birds nest were a nice touch.'),
    ('demo-review-9', 'make-a-shadow-puppet', 'The shadow screen made even a simple paper shape feel theatrical. Seeing how it changed at different distances was the highlight.'),
    ('demo-review-10', 'soft-start-play-club', 'The quiet corner made it easy to take a pause and return to the shared block area when we were ready.')
) as demo(id, listing_slug, body)
where review.id = demo.id and review.listing_slug = demo.listing_slug and review.is_demo;
