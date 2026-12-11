import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import ts from "typescript";

const file = new URL("../lib/registry-examples.ts", import.meta.url);
const require = createRequire(file);
const fixture = require("./demo-registry-examples.json");
const { listings } = require("./demo-catalog.json");
const source = ts.transpileModule(readFileSync(file, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText;

function registryExamples({ env = {}, fetch } = {}) {
  const module = { exports: {} };
  const load = new Function("exports", "require", "process", "fetch", source);
  load(module.exports, (id) => id === "server-only" ? {} : require(id), { env }, fetch);
  return module.exports;
}

const configured = {
  NEXT_PUBLIC_FAMILY_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_FAMILY_SUPABASE_PUBLISHABLE_KEY: "test-key",
};

test("unconfigured preview reads all or one fixture without a network request", async () => {
  const { readRegistryExampleCatalog, readRegistryExamples } = registryExamples({
    fetch: () => assert.fail("unconfigured preview attempted a network request"),
  });
  assert.deepEqual(await readRegistryExampleCatalog(), { source: "fixture", examples: fixture });
  const selection = await readRegistryExamples("little-engineer");
  assert.equal(selection.length, 1);
  assert.equal(selection[0].listing_slugs.length, 5);
  assert.deepEqual(await readRegistryExamples("unknown"), []);
});

test("partial configuration, HTTP errors, transport errors and malformed rows stay unavailable", async () => {
  const partial = registryExamples({
    env: { NEXT_PUBLIC_FAMILY_SUPABASE_URL: configured.NEXT_PUBLIC_FAMILY_SUPABASE_URL },
    fetch: () => assert.fail("partial configuration attempted a network request"),
  });
  const expected = { source: "unavailable", examples: [] };
  assert.deepEqual(await partial.readRegistryExampleCatalog(), expected);

  for (const fetch of [
    async () => new Response(null, { status: 503 }),
    async () => { throw new Error("mock network failure"); },
    async () => Response.json({ examples: fixture }),
    async () => Response.json([{ ...fixture[0], listing_slugs: null }]),
  ]) {
    assert.deepEqual(await registryExamples({ env: configured, fetch }).readRegistryExampleCatalog(), expected);
  }
});

test("configured reads preserve successful Family results including empty selections", async () => {
  const familyExample = { ...fixture[0], slug: "new-example" };
  for (const examples of [[], [familyExample]]) {
    const { readRegistryExampleCatalog } = registryExamples({
      env: configured,
      fetch: async (url, request) => {
        assert.equal(url.pathname, "/rest/v1/registry_examples");
        assert.equal(url.searchParams.get("slug"), "eq.new-example");
        assert.equal(request.headers.apikey, configured.NEXT_PUBLIC_FAMILY_SUPABASE_PUBLISHABLE_KEY);
        assert.equal(request.cache, "no-store");
        return Response.json(examples);
      },
    });
    assert.deepEqual(await readRegistryExampleCatalog("new-example"), { source: "family", examples });
  }
});

test("the preview fixture matches the competition's synthetic registry migrations and catalog", async () => {
  const database = new PGlite();
  try {
    await database.exec("create role anon; create role authenticated;");
    for (const filename of ["20261210233600_registry_examples.sql", "20261210234900_expand_registry_preview.sql"]) {
      const migration = new URL(`../supabase/family/migrations/${filename}`, import.meta.url);
      await database.exec(readFileSync(migration, "utf8"));
    }
    const { rows } = await database.query("select slug,title,kind,description,listing_slugs from registry_examples order by title");
    assert.deepEqual(fixture, rows);

    const published = new Set(listings.filter((item) => item.published).map((item) => item.slug));
    for (const example of fixture) {
      for (const slug of example.listing_slugs) assert(published.has(slug), `Missing fixture listing: ${slug}`);
    }
  } finally {
    await database.close();
  }
});
