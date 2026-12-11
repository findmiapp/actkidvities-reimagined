import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";

const reservation = createServer();
await new Promise((resolve, reject) => {
  reservation.once("error", reject);
  reservation.listen(0, "127.0.0.1", resolve);
});
const { port } = reservation.address();
await new Promise((resolve) => reservation.close(resolve));

const fixtureEnvironment = {
  NEXT_PUBLIC_DISCOVERY_SUPABASE_URL: "",
  NEXT_PUBLIC_DISCOVERY_SUPABASE_PUBLISHABLE_KEY: "",
  NEXT_PUBLIC_FAMILY_SUPABASE_URL: "",
  NEXT_PUBLIC_FAMILY_SUPABASE_PUBLISHABLE_KEY: "",
  DISCOVERY_BRIDGE_TOKEN: "",
  FAMILY_DEMO_POOL_TOKEN: "",
  APP_AUTH_ORIGIN: "",
  AUTH_RECOVERY_SECRET: "",
};

const application = spawn(process.execPath, [
  "node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port),
], { env: { ...process.env, ...fixtureEnvironment }, stdio: "ignore" });

const origin = `http://127.0.0.1:${port}`;
const get = (path, options = {}) => fetch(origin + path, {
  ...options, redirect: "manual", signal: AbortSignal.timeout(6000),
});

try {
  let home;
  for (let attempt = 0; attempt < 50 && !home; attempt++) {
    if (application.exitCode !== null) throw new Error("The built preview did not start.");
    try { home = await get("/"); }
    catch { await sleep(180); }
  }
  assert.equal(home?.status, 200);
  const html = await home.text();
  for (const marker of ["Everything childhood.", "discovery-hero.webp", "Family Command Center", "Fixture catalog"]) {
    assert.ok(html.includes(marker), `Missing fixture homepage marker: ${marker}`);
  }
  assert.ok(!html.includes("Catalog by Supabase"));
  const image = await get("/discovery-hero.webp");
  assert.equal(image.status, 200);
  assert.match(image.headers.get("content-type") ?? "", /^image\/webp/);

  const query = "Activities in Brooklyn under $50 for a seven-year-old";
  const search = await get("/?q=" + encodeURIComponent(query));
  assert.equal(search.status, 200);
  assert.ok((await search.text()).includes("Search results"));
  const assistant = await get("/api/discovery-assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: query }),
  });
  assert.equal(assistant.status, 200);
  const ideas = await assistant.json();
  assert.equal(ideas.matches.length + ideas.alternatives.length, 3);

  const registries = await get("/registries/examples");
  assert.equal(registries.status, 200);
  const registryExamples = await registries.text();
  assert.ok(registryExamples.includes("Little engineer"), "The fixture registry did not render.");
  assert.ok(registryExamples.includes("Sample wishlists for this preview."), "The preview registry provenance did not render.");

  const auth = await get("/auth");
  assert.equal(auth.status, 200);
  assert.match(await auth.text(), /unavailable/i);
  assert.equal((await get("/family/calendar.ics")).status, 401);
  console.log("Fixture preview passed: homepage, photography, search, assistant, Auth gating, private calendar.");
} finally {
  await new Promise((resolve) => {
    if (application.exitCode !== null || application.signalCode !== null) return resolve();
    application.once("exit", resolve);
    application.kill();
  });
}
