import { writeFile } from "node:fs/promises";

const locations = [
  ["Brooklyn", 40.6782, -73.9442], ["Staten Island", 40.579, -74.151],
  ["Manhattan", 40.7831, -73.9712], ["Jersey City", 40.7178, -74.0431],
  ["Hoboken", 40.7439, -74.0324], ["Bayonne", 40.6687, -74.1143],
];

const groups = [
  ["Arts & Crafts", "arts", "Juniper Clay Lab", "Brooklyn", ["clay", "pottery", "painting"], "Indoor", [
    ["Make a Mini Clay Village", "Shape colorful houses and tiny garden pieces from air-dry clay in a guided pottery studio.", 36, 5, 12],
    ["Winter Makers Market", "Meet fictional local makers and try an open table for stamping and painting winter cards.", 0, 3, 16],
    ["Family Wheel-Tryout", "An instructor guides small family groups through their first pottery wheel project.", 48, 7, 15],
    ["Clay at Home Kit", "Air-dry clay and wooden tools for a tabletop sculpting project, with illustrated idea cards.", 24, 5, 13],
    ["Tiny Town Birthday Workshop", "Paint, build and take home clay houses at a guided studio birthday session.", 275, 5, 13, 14],
  ]],
  ["STEM", "stem", "Little Signal Workshop", "Jersey City", ["science", "lego", "coding", "engineering", "educational"], "Indoor", [
    ["LEGO Bridge Builders", "Explore engineering with LEGO bricks, build a bridge and experiment with adding loads.", 30, 6, 11],
    ["Junior Science Open Lab", "Hands-on science stations include magnets, simple circuits and colorful pH experiments.", 15, 5, 13],
    ["Design a Marble Machine", "Build a modular marble run and test how angle and friction change its speed.", 42, 7, 14],
    ["Pocket Circuit Lab", "An educational science gift kit for building LED paper circuits without soldering.", 34, 8, 16],
    ["Inventor’s Birthday Lab", "A group birthday science session with marble races and cooperative invention challenges.", 285, 6, 14, 16],
  ]],
  ["Outdoors", "outdoors", "Kite & Creek Club", "Staten Island", ["hiking", "animals", "parks", "nature"], "Outdoor", [
    ["Trail Detectives", "Follow a short trail with an educator and look for tracks, leaves and traces of local wildlife.", 18, 4, 10],
    ["Winter Park Ramble", "A friendly, unhurried public nature walk through a flat park loop.", 0, 2, 15],
    ["Build and Fly a Kite", "Family teams design simple paper kites and take them to a breezy field to fly.", 25, 5, 14],
    ["Explorer Field Pouch", "A durable reusable field pouch with an activity guide, pencil and child-safe hand lens.", 19, 5, 13],
    ["Creek Club Birthday Trek", "A guided park scavenger hunt with benches and time for a birthday picnic.", 220, 4, 13, 18],
  ]],
  ["Sports", "sports", "Sidekick Fieldhouse", "Bayonne", ["soccer", "movement", "fitness", "play"], "Indoor", [
    ["First Touch Soccer", "Practice dribbling and passing in small groups on a soft indoor court.", 28, 4, 9],
    ["Family Movement Morning", "Drop in for easy obstacle courses, coop games and a quiet break area.", 12, 2, 10],
    ["Learn to Rally", "A playful first racquet lesson for children with adaptable equipment and partner drills.", 32, 6, 15],
    ["Backyard Skills Set", "Soft cones and a foam ball for simple backyard movement games.", 26, 3, 13],
    ["Fieldhouse Birthday Games", "A coach leads a private group through short games designed for mixed skill levels.", 295, 4, 14, 20],
  ]],
  ["Music", "music", "Pocket Orchestra", "Hoboken", ["music", "dance", "rhythm"], "Indoor", [
    ["Little Rhythm Lab", "Learn simple rhythms on shakers, hand drums and bells at a gentle volume.", 22, 2, 7],
    ["Music in the Afternoon", "A relaxed set of interactive songs with room to move or sit away from the speakers.", 0, 1, 12],
    ["Make a One-Song Band", "Try easy percussion patterns and layer them into a family song.", 41, 4, 12],
    ["Build a Beat Box", "A small set of percussion instruments with rhythm cards and a reusable fabric case.", 31, 3, 12],
    ["Big Band Birthday", "Children form teams to try instruments and perform a short birthday rhythm together.", 280, 4, 13, 16],
  ]],
  ["Food", "food", "Flour Parade Kitchen", "Manhattan", ["cooking", "baking", "food"], "Indoor", [
    ["Pizza Dough Play", "Roll small pizza bases, explore toppings and learn how dough grows.", 38, 4, 11],
    ["Family Bread Table", "A bakery educator demonstrates simple loaves before a hands-on family baking session.", 20, 5, 14],
    ["Build a Bento Lunch", "Practice simple, hands-on kitchen skills by assembling a balanced lunch box.", 46, 6, 15],
    ["Tiny Baker’s Starter Kit", "Reusable measuring cups, a rolling pin and a set of simple baking recipe cards.", 32, 5, 14],
    ["Mini Pizza Birthday Table", "A private pizza-making table with flexible ingredient options and room for family guests.", 295, 4, 14, 14],
  ]],
  ["Books", "books", "Cloud Ladder Books", "Brooklyn", ["reading", "writing", "stories", "educational"], "Indoor", [
    ["Draw Your First Comic", "Learn how panels work, then make a comic starring your own character.", 24, 6, 15],
    ["Quiet Storytime", "An inclusive low-volume story session with picture books, movement breaks and floor cushions.", 0, 0, 8],
    ["Bookbinding for Beginners", "Make a small folded notebook with colorful covers and stitched pages.", 29, 6, 16],
    ["Space Stories Library Pack", "Three fictional educational illustrated books about space and hands-on constellation cards.", 38, 5, 12],
    ["Storybook Studio Birthday", "Make collaborative picture books at a birthday party with a story facilitator.", 245, 3, 12, 14],
  ]],
  ["Nature", "nature", "Moss & Sparrow House", "Jersey City", ["nature", "science", "birds", "plants", "educational"], "Outdoor", [
    ["Birdhouse Builders", "Assemble a simple birdhouse and learn how nesting spaces help local birds.", 35, 6, 14],
    ["Winter Bird Count", "Meet at an accessible park entrance and identify winter birds with a guide.", 0, 4, 17],
    ["Pollinator Garden Lab", "Explore a raised-bed educational garden and assemble a seed card to take home.", 27, 4, 12],
    ["Window Garden Kit", "A child-friendly planter with herb seeds and a plant growth journal.", 22, 4, 14],
    ["Backyard Biologist Birthday", "A hands-on ecology-themed birthday session with simple animal tracking activities.", 260, 4, 14, 15],
  ]],
  ["Performance", "performance", "Moonbeam Puppet Room", "Manhattan", ["theater", "puppets", "dance", "acting"], "Indoor", [
    ["Make a Shadow Puppet", "Design a paper character and see how a small stage transforms it with light.", 25, 5, 12],
    ["The Little Lantern Show", "A short original puppet performance with a relaxed arrival and a choice of seating.", 18, 2, 12],
    ["Backstage for Beginners", "Try costumes and learn how puppeteers make characters move.", 34, 6, 14],
    ["Pocket Shadow Theater", "A portable paper theater with shapes and simple performance prompts.", 27, 5, 14],
    ["Puppet Parade Birthday", "A small performance followed by a hands-on puppet-building birthday activity.", 280, 3, 13, 17],
  ]],
  ["Play", "play", "Dandelion Play Loft", "Hoboken", ["play", "sensory", "movement", "building"], "Indoor", [
    ["Soft Start Play Club", "A low-volume session for toddlers and older siblings with soft blocks and open movement.", 16, 1, 9],
    ["Family Open Studio", "An open indoor play session with flexible routines, a quiet corner and gentle lighting.", 0, 1, 10],
    ["Cardboard Worlds", "Work together to build a neighborhood with big cardboard shapes, tape and crayons.", 28, 2, 10],
    ["Make-Believe Building Set", "Large washable play shapes and storytelling prompts for mixed-age group play.", 39, 2, 10],
    ["Play Loft Birthday", "A private birthday gathering with open-ended play and an optional calm activity corner.", 285, 1, 10, 20],
  ]],
];

const sampleReviews = [
  "The clay houses were easy to make in stages. Taking a break halfway through helped our family finish a little village together.",
  "The build-and-test rounds gave our older kid a challenge and our younger kid a way to help by sorting pieces.",
  "The short trail left time to stop for tracks and leaves. We liked that the group waited at each marker.",
  "The drills started slowly and built up to partner play. A first-time player could get comfortable before the group game.",
  "The instructor let us try the shakers before joining in. It made the group rhythm feel approachable.",
  "Shaping a small pizza kept the project manageable. The toppings table made it easy for everyone to make a different one.",
  "The folded-napkin sketch was a good warm-up before drawing the first panel. We finished a three-panel story together.",
  "An adult could hold the pieces while the kids assembled the box. The notes about where birds nest were a nice touch.",
  "The shadow screen made even a simple paper shape feel theatrical. Seeing how it changed at different distances was the highlight.",
  "The quiet corner made it easy to take a pause and return to the shared block area when we were ready.",
];

const kinds = ["Activity", "Event", "Experience", "Product", "Birthday"];
const slug = (name) => name.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const result = { categories: [], businesses: [], business_locations: [], listings: [], reviews: [] };

for (const [i, [category, id, name, location, interests, setting, offerings]] of groups.entries()) {
  const businessSlug = slug(name);
  const image = `/catalog/${id}.webp`;
  const description = `${name} is a fictional ${location} provider offering ${category.toLowerCase()} for families across a range of ages.`;
  const [, latitude, longitude] = locations.find(([area]) => area === location);
  result.categories.push({ slug: id, name: category });
  result.businesses.push({ slug: businessSlug, name, description, location, image, is_demo: true });
  result.business_locations.push({ slug: businessSlug, business_slug: businessSlug, area: location,
    venue: `${name} demonstration location`, latitude: latitude + i / 10000, longitude, is_demo: true });
  for (const [j, [title, body, price, min_age, max_age, capacity]] of offerings.entries()) {
    const day = j === 3 || j === 4 ? null : 11 + ((i + j) % 3);
    const starts_at = day
      ? `2026-12-${day}T${j === 1 ? "13" : day === 11 ? "15" : "11"}:00:00-05:00`
      : null;
    const accessibility = [
      ...(i % 4 !== 2 ? ["Wheelchair accessible"] : []),
      ...([4, 6, 8, 9].includes(i) && j !== 3 ? ["Sensory-friendly"] : []),
    ];
    const listing = { slug: slug(title), title, kind: kinds[j], description: body, category, location, price,
      min_age, max_age, setting: j === 3 ? "Either" : setting, accessibility, interests, available: true,
      starts_at, image, business_slug: businessSlug, capacity: capacity ?? null, published: true, is_demo: true };
    result.listings.push(listing);
    if (j === 0) {
      result.reviews.push({ id: `demo-review-${i + 1}`, listing_slug: listing.slug, attribution: `Fictional family ${i + 1}`,
        body: sampleReviews[i], stars: 4 + (i % 2), is_demo: true });
    }
  }
}

result.listings.push({
  slug: "lego-city-studio", title: "LEGO City Studio", kind: "Activity",
  description: "Build bridges and miniature streets from LEGO bricks in a guided Brooklyn building class.",
  category: "STEM", location: "Brooklyn", price: 32, min_age: 5, max_age: 12, setting: "Indoor",
  accessibility: ["Wheelchair accessible"], interests: ["lego", "building", "engineering"], available: true,
  starts_at: "2026-12-12T12:00:00-05:00", image: "/catalog/stem.webp", business_slug: "juniper-clay-lab",
  capacity: 10, published: true, is_demo: true,
});

// Dollar-quoted JSON is expanded using the actual PostgreSQL column types.
// Conflict-ignore keeps reseeding safe and preserves changes made after initial setup.
const sql = Object.entries(result).map(([table, rows]) => {
  const columns = Object.keys(rows[0]).join(", ");
  return `insert into public.${table} (${columns})
select ${columns} from jsonb_populate_recordset(null::public.${table}, $seed$
${JSON.stringify(rows, null, 2)}
$seed$) on conflict do nothing;`;
}).join("\n\n");

await writeFile(new URL("../lib/demo-catalog.json", import.meta.url), JSON.stringify(result, null, 2) + "\n");
await writeFile(new URL("../supabase/discovery/002_seed.sql", import.meta.url),
  "-- Generated by node scripts/seed-discovery.mjs. All records are fictional.\n\nbegin;\n\n" + sql + "\n\ncommit;\n");
