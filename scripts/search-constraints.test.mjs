import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

const file = new URL("../lib/discovery.ts", import.meta.url);
const source = ts.transpileModule(readFileSync(file, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText;

function discovery({ fetch, env = {} } = {}) {
  const module = { exports: {} };
  // Load the production search module with isolated process settings and transport.
  const evaluate = new Function("module", "exports", "require", "process", "fetch", source);
  evaluate(module, module.exports, createRequire(file), { env }, fetch);
  return module.exports;
}

const { interpretSearch } = discovery();
const now = new Date("2026-12-10T23:30:00Z");

test("parses complete mixed-age lists and keeps age bounds out of the budget", () => {
  assert.deepEqual(interpretSearch("Activities for ages four, seven, and nine", {}, now).constraints.ages, [4, 7, 9]);
  assert.deepEqual(interpretSearch("Activities for 4 and 7 year olds", {}, now).constraints.ages, [4, 7]);
  const search = interpretSearch("An indoor activity for children under 5 years old with a budget of $35", {}, now);
  assert.deepEqual(search.constraints.ages, [0, 4]);
  assert.equal(search.constraints.strictPrice, undefined);
  assert.equal(search.constraints.maxPrice, 35);
});

test("applies the strictest budgets and preserves decimal or thousands prices", () => {
  const search = interpretSearch("Birthday party under $1,300 and no more than $280.50", { maxPrice: "300" }, now);
  assert.equal(search.constraints.strictPrice, 1300);
  assert.equal(search.constraints.maxPrice, 280.5);
  assert.equal(search.constraints.kind, "Birthday");
  assert.ok(search.criteria.includes("Up to $280.5"));
  assert.equal(interpretSearch("Anything under 50", {}, now).constraints.strictPrice, 50);
  assert.equal(interpretSearch("Activities", { maxPrice: " " }, now).constraints.maxPrice, undefined);
});

test("exact New York dates use both sides of daylight saving transitions", () => {
  const spring = interpretSearch("", { date: "2026-03-08" }, new Date("2026-03-01T12:00:00Z"));
  assert.equal(spring.constraints.start, "2026-03-08T05:00:00.000Z");
  assert.equal(spring.constraints.end, "2026-03-09T04:00:00.000Z");
  const fall = interpretSearch("", { date: "2026-11-01" }, new Date("2026-10-25T12:00:00Z"));
  assert.equal(fall.constraints.start, "2026-11-01T04:00:00.000Z");
  assert.equal(fall.constraints.end, "2026-11-02T05:00:00.000Z");
});

test("invalid dates cannot widen results, and past dates retain the requested label", async () => {
  const invalid = interpretSearch("Activities on 2026-02-30", {}, now);
  assert.ok(invalid.criteria.includes("Invalid date"));
  assert.ok(invalid.constraints.start >= invalid.constraints.end);
  const { items } = await discovery().listings("", { date: "2026-02-30" });
  assert.equal(items.length, 0);
  const past = interpretSearch("", { date: "2026-12-06" }, now);
  assert.deepEqual(past.criteria, ["Dec 6"]);
});

test("published database rows cannot bypass hard filters with a high lexical score", async () => {
  const base = {
    slug: "candidate", title: "Pottery Birthday", kind: "Birthday", description: "Birthday party",
    category: "Arts & Crafts", location: "Brooklyn", price: 149, min_age: 5, max_age: 13,
    setting: "Indoor", accessibility: ["Sensory-friendly"], interests: ["crafts"], available: true,
    starts_at: "2026-12-12T17:00:00Z", image: "/catalog/arts.webp", business_slug: null, capacity: 12,
    published: true, rank: 1,
  };
  const mismatches = {
    borough: { location: "Hoboken" }, age: { max_age: 6 }, price: { price: 150 },
    group: { capacity: 10 }, access: { accessibility: [] }, listingType: { kind: "Product" },
    unpublished: { published: false }, unavailable: { available: false },
  };
  let sent;
  const { listings } = discovery({
    env: {
      NEXT_PUBLIC_DISCOVERY_SUPABASE_URL: "https://test.invalid",
      NEXT_PUBLIC_DISCOVERY_SUPABASE_PUBLISHABLE_KEY: "test-key",
    },
    fetch: async (_url, request) => {
      sent = JSON.parse(request.body);
      return Response.json([
        ...Object.entries(mismatches).map(([slug, row]) => ({ ...base, ...row, slug, rank: 99 })),
        base,
      ]);
    },
  });
  const result = await listings("Indoor sensory-friendly birthdays in Brooklyn for 12 children, age 7, under $150");
  assert.deepEqual(result.items.map(({ slug }) => slug), [base.slug]);
  assert.equal(result.source, "supabase");
  assert.equal(sent.filters.strictPrice, 150);
  assert.equal(sent.filters.capacity, 12);
  assert.deepEqual(sent.filters.ages, [7]);
});

test("class and borough preferences have precise boundaries without changing broad activities", () => {
  const narrow = interpretSearch("LEGO building classes near Brooklyn", {}, now);
  assert.equal(narrow.constraints.kind, "Activity");
  assert.equal(narrow.constraints.location, "Brooklyn");
  assert.deepEqual(narrow.words, ["lego", "building"]);
  assert.equal(interpretSearch("Free activities in Brooklyn", {}, now).constraints.kind, undefined);
  assert.equal(interpretSearch("Something in Bayonneville", {}, now).constraints.location, undefined);
});
