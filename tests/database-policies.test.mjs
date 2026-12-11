import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";

const root = new URL("../", import.meta.url);
const owner = "10000000-0000-4000-8000-000000000001";
const other = "10000000-0000-4000-8000-000000000002";

async function openDatabase(path) {
  const database = new PGlite({ extensions: { vector } });
  await database.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create schema extensions;
    create table auth.users (id uuid primary key);
    insert into auth.users values ('${owner}'), ('${other}');
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
  `);
  const folder = new URL(path, root);
  for (const file of readdirSync(folder).filter((item) => item.endsWith(".sql")).sort()) {
    await database.exec(readFileSync(new URL(file, folder), "utf8"));
  }
  return database;
}

async function actor(database, role, id = "") {
  await database.exec("reset role");
  await database.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
  await database.exec(role === "anon" ? "set role anon" : "set role authenticated");
}

test("Family RLS protects profiles, saved items, and private registry items", async () => {
  const db = await openDatabase("supabase/family/migrations/");
  try {
    await actor(db, "authenticated", owner);
    await db.query("insert into family_profiles values ($1, 'Synthetic owner', 'Brooklyn')", [owner]);
    const { rows: [collection] } = await db.query("insert into family_collections(owner_id, name) values ($1, 'Museum days') returning id", [owner]);
    await assert.rejects(db.query("insert into family_collections(owner_id, name) values ($1, 'museum days')", [owner]), /duplicate key/);
    await db.query(`insert into family_items(owner_id, listing_slug, listing_title, kind, collection, collection_id)
      values ($1, 'synthetic-listing', 'Synthetic listing', 'saved', 'Museum days', $2)`, [owner, collection.id]);
    assert.equal((await db.query("select collection_id from family_items")).rows[0].collection_id, collection.id);
    const { rows: [registry] } = await db.query(`insert into registries(owner_id, title, kind)
      values ($1, 'Synthetic registry', 'Birthday') returning id`, [owner]);
    await db.query(`insert into registry_items values ($1, 'synthetic-listing', 'Synthetic listing', 'Activity')`, [registry.id]);
    await db.query("update registry_items set quantity = 3, priority = 'high' where registry_id = $1", [registry.id]);
    await assert.rejects(db.query("update registry_items set quantity = 0 where registry_id = $1", [registry.id]), /check constraint/);

    await actor(db, "authenticated", other);
    assert.equal((await db.query("select * from family_profiles")).rows.length, 0);
    assert.equal((await db.query("select * from family_items")).rows.length, 0);
    assert.equal((await db.query("select * from family_collections")).rows.length, 0);
    await assert.rejects(db.query(`insert into family_items(owner_id, listing_slug, listing_title, kind, collection_id)
      values ($1, 'foreign-listing', 'Synthetic foreign save', 'saved', $2)`, [other, collection.id]), /family_items_owned_collection_fkey/);
    assert.equal((await db.query("select id from registries where id = $1", [registry.id])).rows.length, 0);
    await assert.rejects(db.query("insert into family_profiles values ($1, 'Impersonation', 'Brooklyn')", [owner]), /row-level security/);

    await actor(db, "anon");
    const privateResult = await db.query("select read_shared_registry($1) as registry", [registry.id]);
    assert.equal(privateResult.rows[0].registry, null);

    await actor(db, "authenticated", owner);
    await db.query("update registries set is_public = true, description = 'Synthetic occasion' where id = $1", [registry.id]);
    await actor(db, "anon");
    const publicResult = await db.query("select read_shared_registry($1) as registry", [registry.id]);
    assert.equal(publicResult.rows[0].registry.description, "Synthetic occasion");
    assert.deepEqual(publicResult.rows[0].registry.items[0], {
      listing_slug: "synthetic-listing", listing_title: "Synthetic listing", kind: "Activity", quantity: 3, priority: "high",
    });

    await actor(db, "authenticated", other);
    await assert.rejects(db.query("insert into registry_items values ($1, 'foreign-edit', 'Synthetic foreign edit', 'Product')", [registry.id]), /row-level security/);
    assert.equal((await db.query("update registry_items set quantity = 5 where registry_id = $1 returning quantity", [registry.id])).rows.length, 0);
    await assert.rejects(db.query("update registry_items set listing_title = 'Unauthorized field' where registry_id = $1", [registry.id]), /permission denied/);
    assert.equal((await db.query("update registries set title = 'Foreign edit' where id = $1 returning id", [registry.id])).rows.length, 0);
  } finally {
    await db.close();
  }
});

test("Discovery grants allow public reads without allowing direct catalog writes", async () => {
  const db = await openDatabase("supabase/discovery/");
  try {
    await actor(db, "anon");
    const { rows: [listing] } = await db.query("select slug from listings where published limit 1");
    assert.ok(listing.slug);
    await assert.rejects(db.query("update listings set title = 'Synthetic edit' where slug = $1", [listing.slug]), /permission denied/);
    const { rows: [{ count }] } = await db.query("select count(*)::int from listing_embeddings");
    assert.ok(count >= 10);
  } finally {
    await db.close();
  }
});
