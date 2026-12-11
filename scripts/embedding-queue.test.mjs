import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";

const pgliteDist = process.env.AK_PGLITE_TEST_DIST;
if (!pgliteDist) throw new Error("Set AK_PGLITE_TEST_DIST to the dist directory of a local PGlite 0.3.15 install.");

const atDist = (file) => pathToFileURL(resolve(pgliteDist, file)).href;
const { PGlite } = await import(atDist("index.js"));
const { vector } = await import(atDist("vector/index.js"));
const db = new PGlite({ extensions: { vector } });
const model = JSON.parse(await readFile(new URL("../lib/embedding-model.json", import.meta.url), "utf8"));
const candidate = "test-new-school-lab";
const vectorText = JSON.stringify([1, ...Array(model.dimensions - 1).fill(0)]);

async function migration(filename) {
  await db.exec(await readFile(new URL("../supabase/discovery/" + filename, import.meta.url), "utf8"));
}

const rows = async (sql, params) => (await db.query(sql, params)).rows;
const claim = async () => (await rows("select * from ak_private.claim_listing_embeddings(1)"))[0];
const finish = async (job) => (await rows("select ak_private.finish_listing_embedding($1, $2, $3) as ok",
  [job.listing_slug, job.lease_token, vectorText]))[0].ok;
const retry = async (job) => (await rows("select ak_private.retry_listing_embedding($1, $2, 'inference_failed') as ok",
  [job.listing_slug, job.lease_token]))[0].ok;
const queue = async () => (await rows("select * from ak_private.listing_embedding_jobs where listing_slug = $1", [candidate]))[0];
const insertFixture = ({ published, available }) => db.query(`
  insert into public.listings (slug, title, kind, description, category, location, published, available)
  values ($1, 'School Lab', 'Activity', 'Explore circuits together.', 'Science', 'Brooklyn', $2, $3)
`, [candidate, published, available]);

async function prepare() {
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create schema extensions; grant usage on schema extensions to anon, authenticated;");
  for (const name of [
    "001_schema.sql", "002_seed.sql", "003_demo_publish_bridge.sql", "004_semantic_search.sql",
    "005_seed_embeddings.sql", "006_enrich_demo_reviews.sql", "007_provider_listing_status.sql", "008_demo_storefront.sql",
  ]) await migration(name);
  await insertFixture({ published: true, available: true });
  await migration("009_publication_embedding_queue.sql");
}

test("publication queue protects privileges, leases and retries, and does not requeue seeded vectors", async () => {
  try {
    await prepare();
    assert.equal((await rows("select count(*)::int as n from public.listing_embeddings"))[0].n, 51);
    assert.deepEqual((await rows("select listing_slug from ak_private.listing_embedding_jobs")).map((row) => row.listing_slug), [candidate]);
    for (const role of ["anon", "authenticated", "service_role"]) {
      await db.exec("set role " + role);
      await assert.rejects(db.query("select * from ak_private.claim_listing_embeddings(1)"), { code: "42501" });
      await assert.rejects(db.query("select source_text from ak_private.listing_embedding_jobs"), { code: "42501" });
      await db.exec("reset role");
    }

    const original = await claim();
    assert.match(original.source_text, /Explore circuits/);
    assert.equal(original.attempt, 1);
    assert.equal(await claim(), undefined);
    await db.query("update public.listings set price = 12, title = title where slug = $1", [candidate]);
    assert.equal((await queue()).lease_token, original.lease_token);

    await db.query("update public.listings set description = 'Build a tiny circuit together.' where slug = $1", [candidate]);
    assert.equal(await finish(original), false);
    assert.equal(await retry(original), false);
    const edited = await claim();
    assert.match(edited.source_text, /Build a tiny circuit/);
    assert.equal(edited.attempt, 1);
    await assert.rejects(db.query("select ak_private.finish_listing_embedding($1, $2, '[1]'::extensions.vector)", [candidate, edited.lease_token]), {
      code: "22023",
    });
    assert.equal(await retry(edited), true);
    assert.equal((await queue()).last_failure, "inference_failed");
    assert.equal(await claim(), undefined);

    await db.query("update ak_private.listing_embedding_jobs set available_at = now() - interval '1 second' where listing_slug = $1", [candidate]);
    const retried = await claim();
    assert.equal(retried.attempt, 2);
    await db.query("update ak_private.listing_embedding_jobs set lease_until = now() - interval '1 second' where listing_slug = $1", [candidate]);
    assert.equal(await finish(retried), false);
    const afterCrash = await claim();
    assert.equal(afterCrash.attempt, 3);
    assert.equal(await finish(afterCrash), true);
    assert.equal(await finish(afterCrash), false);
    assert.equal(await queue(), undefined);
    assert.deepEqual(await rows("select model_revision from public.listing_embeddings where listing_slug = $1", [candidate]), [
      { model_revision: model.revision },
    ]);

    await db.query("update public.listings set available = false where slug = $1", [candidate]);
    assert.equal(await queue(), undefined);
    assert.deepEqual(await rows("select listing_slug from public.listing_embeddings where listing_slug = $1", [candidate]), []);
    await db.query("update public.listings set available = true where slug = $1", [candidate]);
    assert.equal((await queue()).attempts, 0);

    for (let attempt = 1; attempt <= 5; attempt++) {
      const job = await claim();
      assert.equal(job.attempt, attempt);
      assert.equal(await retry(job), true);
      await db.query("update ak_private.listing_embedding_jobs set available_at = now() - interval '1 second' where listing_slug = $1", [candidate]);
    }
    assert.equal(await claim(), undefined);
    await db.query("update public.listings set published = false where slug = $1", [candidate]);
    assert.equal(await queue(), undefined);
    await db.query("update public.listings set published = true where slug = $1", [candidate]);
    assert.equal((await queue()).attempts, 0);
  } finally {
    await db.close();
  }
});
