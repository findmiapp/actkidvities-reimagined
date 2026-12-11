import assert from "node:assert/strict";
import test from "node:test";
import { assertDevelopmentEnvironment, developmentDatabaseConnection, developmentSupabaseOrigin } from "../lib/workspace-isolation.mjs";

test("permits a fixture-only preview with neither credentials nor origins", () => {
  assert.doesNotThrow(() => assertDevelopmentEnvironment({}));
});

test("requires complete pairs and rejects both frozen competition projects", () => {
  assert.throws(() => assertDevelopmentEnvironment({ NEXT_PUBLIC_DISCOVERY_SUPABASE_PUBLISHABLE_KEY: "fake" }), /both/);
  for (const ref of ["cpjbdxvbnispvqasdvit", "ayjrgujylzbufoscaunb"]) {
    assert.throws(() => developmentSupabaseOrigin(`https://${ref}.supabase.co`), /isolated/);
  }
});

test("matches local API and SQL ports and rejects a mismatched hosted database", () => {
  const local = developmentDatabaseConnection("http://127.0.0.1:55321", "postgresql://postgres:postgres@127.0.0.1:55322/postgres");
  assert.equal(local.origin, "http://127.0.0.1:55321");
  assert.throws(() => developmentDatabaseConnection("http://127.0.0.1:55321", "postgresql://postgres:postgres@127.0.0.1:56322/postgres"), /match/);
  assert.throws(() => developmentDatabaseConnection("https://abcdefghijklmnopqrst.supabase.co", "postgresql://postgres@db.cpjbdxvbnispvqasdvit.supabase.co/postgres"), /match/);
});

test("rejects non-canonical origins and a shared project", () => {
  assert.throws(() => developmentSupabaseOrigin("https://user:secret@abcdefghijklmnopqrst.supabase.co"), /bare origins/);
  assert.throws(() => developmentSupabaseOrigin("https://unrelated.example"), /canonical/);
  assert.throws(() => assertDevelopmentEnvironment({
    NEXT_PUBLIC_DISCOVERY_SUPABASE_URL: "http://127.0.0.1:55321",
    NEXT_PUBLIC_DISCOVERY_SUPABASE_PUBLISHABLE_KEY: "fake",
    NEXT_PUBLIC_FAMILY_SUPABASE_URL: "http://127.0.0.1:55321",
    NEXT_PUBLIC_FAMILY_SUPABASE_PUBLISHABLE_KEY: "fake",
  }), /distinct/);
});
