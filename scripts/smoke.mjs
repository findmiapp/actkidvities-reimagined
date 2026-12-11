import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const address = process.argv[2];
assert(address, "Usage: node scripts/smoke.mjs <http(s)://app> [--allow-fixture] [--exercise-demo]");
const base = new URL(address);
assert(["http:", "https:"].includes(base.protocol), "Expected an HTTP(S) URL");
const allowFixture = process.argv.includes("--allow-fixture");
const exerciseDemo = process.argv.includes("--exercise-demo");
const homeHeadline = "Everything childhood";
const get = async (path, options) => {
  const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(12000), ...options });
  assert.equal(response.status, 200, `${path} returned HTTP ${response.status}`);
  assert.equal(new URL(response.url).origin, base.origin, `${path} left the app origin`);
  return response.text();
};

function confirmNoSecrets(body, label) {
  assert(!/sb_secret_[A-Za-z0-9_-]{15,}/.test(body), `Secret-shaped Supabase key in ${label}`);
  for (const name of ["DISCOVERY_BRIDGE_TOKEN", "FAMILY_DEMO_POOL_TOKEN", "DISCOVERY_SUPABASE_SERVICE_ROLE_KEY", "FAMILY_SUPABASE_SERVICE_ROLE_KEY", "OPENAI_API_KEY"]) {
    const secret = process.env[name];
    assert(!secret || !body.includes(secret), `${name} leaked in ${label}`);
  }
  for (const token of body.matchAll(/eyJ[A-Za-z0-9_-]+\.(eyJ[A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g)) {
    try {
      const claims = JSON.parse(Buffer.from(token[1], "base64url").toString("utf8"));
      if (claims.role === "service_role") throw new Error(`Service-role JWT in ${label}`);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
  }
}

const home = await get("/");
assert(home.includes(homeHeadline), "Missing editorial homepage headline");
if (!allowFixture) assert(home.includes("Catalog by Supabase"), "Page did not confirm the live catalog");
confirmNoSecrets(home, "homepage");
console.log("PASS homepage, public access, catalog source");

const query = "Something fun for my seven-year-old under $50 in Brooklyn";
const resultHtml = await get(`/?q=${encodeURIComponent(query)}`);
assert(resultHtml.includes("Search results"), "Search results view did not render");
assert(/class="discovery-result-count">[1-9]/.test(resultHtml), "Search returned no results");
const listing = resultHtml.match(/href="(\/listing\/[^"]+)"/)?.[1];
assert(listing, "Search did not link to a listing");
const details = await get(listing);
assert(/<h1[\s>]/.test(details), "Listing detail heading is missing");
confirmNoSecrets(details, "listing");
const directory = await get("/businesses");
const storefrontPath = directory.match(/href="(\/businesses\/[^"?]+)"/)?.[1];
assert(storefrontPath, "Business directory did not link to a storefront");
const storefront = await get(storefrontPath);
assert(storefront.includes("Demo storefront") && storefront.includes("/listing/"), "Storefront did not render offerings");
confirmNoSecrets(directory, "business directory");
confirmNoSecrets(storefront, "storefront");
const additionalRoutes = ["/family", "/registries", "/studio"];
if (home.includes('href="/explore-map"')) additionalRoutes.push("/explore-map");
const pages = await Promise.all(additionalRoutes.map(async (path) => {
  const html = await get(path);
  confirmNoSecrets(html, path);
  return html;
}));
console.log(`PASS conversational search, listing detail (${listing}), storefront and core navigation`);
const scriptPaths = [...new Set([home, resultHtml, details, directory, storefront, ...pages].flatMap((page) =>
  [...page.matchAll(/<script[^>]+src="([^"]+)"/g)].map((match) => match[1]))
  .filter((path) => path.startsWith("/_next/")))];
assert(scriptPaths.length, "No browser scripts were found");
await Promise.all(scriptPaths.map(async (path) => confirmNoSecrets(await get(path), path)));
console.log(`PASS no known secret values or privileged keys in critical-route HTML and ${scriptPaths.length} browser scripts`);

const profile = await mkdtemp(join(tmpdir(), "ak-mobile-smoke-"));
const chromium = spawn(process.env.CHROMIUM_BIN ?? "chromium", [
  "--headless", "--disable-gpu", "--remote-debugging-port=0",
  `--user-data-dir=${profile}`, "about:blank",
], { stdio: "ignore" });
let socket;
let discoverySocket;
try {
  let port;
  for (let index = 0; index < 60 && !port; index++) {
    try {
      port = (await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0];
    } catch {
      assert.equal(chromium.exitCode, null, "Chromium exited before mobile testing");
      await delay(150);
    }
  }
  assert(port, "Chromium did not expose its local test endpoint");
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  async function connect(url) {
    const connection = new WebSocket(url);
    await new Promise((resolve, reject) => {
      connection.addEventListener("open", resolve, { once: true });
      connection.addEventListener("error", reject, { once: true });
    });
    return connection;
  }
  socket = await connect(tabs.find((tab) => tab.type === "page").webSocketDebuggerUrl);
  let commandId = 0;
  const command = (method, params = {}, connection = socket) => new Promise((resolve, reject) => {
    const id = ++commandId;
    const end = setTimeout(() => {
      connection.removeEventListener("message", receive);
      reject(new Error(`${method} timed out`));
    }, 8000);
    function receive(event) {
      const message = JSON.parse(event.data);
      if (message.id !== id) return;
      clearTimeout(end);
      connection.removeEventListener("message", receive);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
    connection.addEventListener("message", receive);
    connection.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => (await command("Runtime.evaluate", {
    expression, returnByValue: true,
  })).result.value;
  async function until(expression, label) {
    for (let index = 0; index < 70; index++) {
      const result = await evaluate(expression).catch(() => undefined);
      if (result) return result;
      const failed = await evaluate(`['error', 'unavailable'].includes(new URL(location.href).searchParams.get('status'))`).catch(() => false);
      assert(!failed, `${label} failed in the app`);
      await delay(200);
    }
    assert.fail(`${label} did not complete`);
  }
  await command("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await command("Page.navigate", { url: base.href });
  let layout;
  for (let index = 0; index < 40; index++) {
    const result = await command("Runtime.evaluate", {
      expression: `JSON.stringify({
        ready: document.readyState === "complete",
        heading: document.querySelector("h1")?.textContent,
        width: document.documentElement.clientWidth,
        contentWidth: document.documentElement.scrollWidth,
        search: document.querySelector("#discovery-query")?.getBoundingClientRect().width,
        navigation: Boolean(document.querySelector('a[href="/family"]')),
        overflow: [...document.querySelectorAll(".discovery *")].map(element => ({
          name: element.getAttribute("class") || element.tagName,
          right: Math.round(element.getBoundingClientRect().right),
        })).filter(element => element.right > 392).sort((a, b) => b.right - a.right).slice(0, 4),
      })`,
      returnByValue: true,
    });
    layout = result.result.value ? JSON.parse(result.result.value) : undefined;
    if (layout?.ready && layout.heading?.includes(homeHeadline) && layout.search) break;
    await delay(250);
  }
  assert(layout?.heading?.includes(homeHeadline), "Mobile homepage did not load");
  assert.equal(layout.width, 390, "Mobile viewport was not applied");
  assert(layout.contentWidth <= layout.width + 1, `Content overflows mobile viewport by ${layout.contentWidth - layout.width}px (${JSON.stringify(layout.overflow)})`);
  assert(layout.search > 120 && layout.navigation, "Mobile search or navigation is unavailable");
  console.log("PASS 390px mobile homepage, search, navigation and no horizontal overflow");

  const sections = await evaluate(`(() => {
    const links = [...document.querySelectorAll('.home-journeys a')];
    const family = document.querySelector('#plan');
    const registry = document.querySelector('#celebrate');
    const providers = document.querySelector('#providers');
    return {
      journeys: links.map(link => [link.querySelector('strong')?.textContent, link.getAttribute('href'), link.getBoundingClientRect().width]),
      searchPreview: document.querySelectorAll('.home-preview-results a[href^="/listing/"]').length,
      family: family?.textContent,
      calendar: family?.querySelectorAll('a[href^="/family?plan="]').length,
      saved: Boolean(family?.querySelector('a[href^="/family?save="]')),
      registryItems: [...(registry?.querySelectorAll('li small') ?? [])].map(item => item.textContent.split(' · ')[0]),
      studio: Boolean(providers?.querySelector('a[href="/studio"]')),
      storefront: Boolean(providers?.querySelector('a[href^="/businesses/"]')),
    };
  })()`);
  assert.deepEqual(sections.journeys.map(([name, href]) => [name, href]), [
    ["Discover", "/?all=1#results"], ["Plan", "/family"], ["Celebrate", "/registries/examples"],
  ]);
  assert(sections.journeys.every(([, , width]) => width > 40), "Homepage journey links are not visible");
  assert(sections.searchPreview >= 2 && sections.calendar > 0 && sections.saved && sections.studio && sections.storefront,
    "Homepage is missing search, calendar, saved idea, or provider previews");
  assert(sections.family.includes("Rowan") && sections.family.includes("Wren"), "Fictional age profiles are missing");
  if (!allowFixture) assert(sections.registryItems.includes("Product") && sections.registryItems.some(kind => kind !== "Product"),
    "The live example registry should contain products and outings");
  const imageSelectors = [".discovery-card-media img"];
  if (!allowFixture) imageSelectors.push("#celebrate img");
  for (const selector of imageSelectors) {
    const image = `document.querySelector(${JSON.stringify(selector)})`;
    await evaluate(`${image}?.scrollIntoView({behavior:'instant'});true`);
    try {
      await until(`Boolean(${image}?.complete && ${image}.naturalWidth > 0)`, `Load image for ${selector}`);
    } catch (error) {
      const details = await evaluate(`(() => {
        const img = ${image};
        if (!img) return null;
        const rect = img.getBoundingClientRect();
        return {src:img.currentSrc, complete:img.complete, naturalWidth:img.naturalWidth, top:rect.top, bottom:rect.bottom, scroll:scrollY};
      })()`);
      throw new Error(`${error.message}: ${JSON.stringify(details)}`);
    }
  }
  await evaluate("window.scrollTo({top:0,behavior:'instant'});true");
  console.log("PASS visible Discover, Plan and Celebrate paths, product previews and listing photography");

  const launcher = 'button[aria-label="Open discovery assistant"]';
  const dialog = '[role="dialog"][aria-label="Discovery assistant"]';
  const launcherPlacement = await until(`(() => {
    const button = document.querySelector(${JSON.stringify(launcher)});
    if (!button) return false;
    const rect = button.getBoundingClientRect();
    return { right: innerWidth - rect.right, bottom: innerHeight - rect.bottom };
  })()`, "Locate bottom-right assistant launcher");
  assert(launcherPlacement.right >= 0 && launcherPlacement.right <= 35 && launcherPlacement.bottom >= 0 && launcherPlacement.bottom <= 35,
    "Assistant is outside the bottom-right corner");
  await until(`(() => {
    const panel = document.querySelector(${JSON.stringify(dialog)});
    if (panel) return true;
    document.querySelector(${JSON.stringify(launcher)})?.click();
    return false;
  })()`, "Open discovery assistant");
  await until(`document.activeElement?.getAttribute('aria-label') === 'Your family activity idea'`, "Focus assistant input");
  await command("Input.insertText", { text: query });
  await until(`Boolean(document.querySelector('button[aria-label="Find ideas"]:enabled'))`, "Type assistant query");
  await evaluate(`document.querySelector('button[aria-label="Find ideas"]').click();true`);
  const assistantOptions = await until(`(() => {
    const results = [...document.querySelectorAll(${JSON.stringify(`${dialog} a[href^="/listing/"]`)})];
    return results.length >= 3 && results.map(link => [link.getAttribute('href'), link.textContent]);
  })()`, "Get three matching assistant options");
  for (const [href, label] of assistantOptions) {
    assert(resultHtml.includes(`href="${href}"`) && label.includes("Brooklyn"), "Assistant recommendation is outside the matching catalog options");
  }
  await evaluate(`document.querySelector(${JSON.stringify(dialog + ' button[aria-label="Close discovery assistant"]')}).click();true`);
  await until(`!document.querySelector(${JSON.stringify(dialog)})`, "Close discovery assistant");
  console.log(`PASS bottom-right typed assistant returned ${assistantOptions.length} matching catalog options`);

  await command("Runtime.evaluate", { expression: `{
    const input = document.querySelector("#discovery-query");
    input.value = ${JSON.stringify(query)};
    input.form.requestSubmit();
  }` });
  let cards = [];
  for (let index = 0; index < 60 && cards.length === 0; index++) {
    const result = await command("Runtime.evaluate", {
      expression: `new URL(location.href).searchParams.get("q") === ${JSON.stringify(query)} &&
        [...document.querySelectorAll(".discovery-card-copy")].map((card) => ({
          location: card.querySelector("p")?.textContent,
          age: card.querySelector(".discovery-card-meta span")?.textContent,
          price: card.querySelector(".discovery-card-meta strong")?.textContent,
        }))`,
      returnByValue: true,
    }).catch(() => undefined);
    if (Array.isArray(result?.result.value)) cards = result.result.value;
    if (cards.length === 0) await delay(250);
  }
  assert(cards.length, "Submitting the mobile search form returned no listings");
  for (const card of cards) {
    const ages = card.age?.match(/\d+/g)?.map(Number);
    const price = card.price === "Free" ? 0 : Number(card.price?.replace(/[^0-9.]/g, ""));
    assert(card.location?.startsWith("Brooklyn"), "Search returned a listing outside Brooklyn");
    assert(ages?.length === 2 && ages[0] <= 7 && ages[1] >= 7, "Search returned an out-of-age listing");
    assert(price < 50, "Search returned an over-budget listing");
  }
  console.log(`PASS mobile search form returned ${cards.length} listings satisfying place, age and budget`);

  if (exerciseDemo) {
    const pathLink = (prefix) => `document.querySelector('a[href^="${prefix}"]')?.getAttribute('href')`;
    const buttonFound = (label) => `[...document.querySelectorAll('button')].some((button) => button.textContent.trim() === ${JSON.stringify(label)})`;
    async function clickButton(label, fields = {}) {
      await until(buttonFound(label), `Find ${label}`);
      const clicked = await evaluate(`(() => {
        const button = [...document.querySelectorAll('button')].find((button) => button.textContent.trim() === ${JSON.stringify(label)});
        if (!button?.form) return false;
        for (const [name, value] of Object.entries(${JSON.stringify(fields)})) {
          button.form.elements.namedItem(name).value = value;
        }
        button.click();
        return true;
      })()`);
      assert(clicked, `Could not submit ${label}`);
    }
    const navigate = (path) => command("Page.navigate", { url: new URL(path, base).href });
    const savedSlug = listing.slice("/listing/".length);
    await navigate(`/family?save=${encodeURIComponent(savedSlug)}`);
    await clickButton("Start demo session");
    await clickButton("Save to collection");
    await until(`location.pathname === '/family' && !!document.querySelector('a[href=${JSON.stringify(listing)}]') && document.body.textContent.includes('Changes saved.')`, "Save listing to the demo family");
    assert(!(await get("/family")).includes(`href="${listing}"`), "An unauthenticated visitor can see the saved listing");
    console.log("PASS isolated Project B demo authentication and saved listing");

    await navigate(`/family?plan=${encodeURIComponent(savedSlug)}`);
    await clickButton("Add to calendar");
    await until(`location.pathname === '/family' && [...document.querySelectorAll('.ak-panel')].some((panel) => panel.querySelector('h2')?.textContent === 'Family calendar' && panel.querySelector('a[href=${JSON.stringify(listing)}]'))`, "Plan listing on the demo calendar");
    const calendar = (await command("Runtime.evaluate", {
      expression: `fetch('/family/calendar.ics').then(async (response) => ({
        status: response.status,
        type: response.headers.get('Content-Type'),
        body: await response.text(),
      }))`, awaitPromise: true, returnByValue: true,
    })).result.value;
    assert(calendar.status === 200 && calendar.type.startsWith("text/calendar") && calendar.body.includes("BEGIN:VEVENT"),
      "The authenticated calendar download did not contain the planned event");
    const loggedOutCalendar = await fetch(new URL("/family/calendar.ics", base), { signal: AbortSignal.timeout(12000) });
    assert.equal(loggedOutCalendar.status, 401, "Logged-out visitor could download the family calendar");
    console.log("PASS Project B family calendar planning and private authenticated ICS export");

    await navigate(`/registries?listing=${encodeURIComponent(savedSlug)}`);
    await clickButton("Create registry", { title: "Competition QA wishlist", visibility: "public" });
    const registryPath = await until(pathLink("/registries/"), "Create a shareable registry");
    await until(`new URL(location.href).searchParams.get('listing') === ${JSON.stringify(savedSlug)}`, "Preserve the selected listing while creating a registry");
    assert(await evaluate(`[...document.querySelectorAll('form select[name="listing"]')].some((select) => select.value === ${JSON.stringify(savedSlug)})`), "Registry did not select the intended listing");
    await until(buttonFound("Copy link"), "Find registry copy control");
    await evaluate(`[...document.querySelectorAll('button')].find((button) => button.textContent.trim() === 'Copy link').click()`);
    await until(`[...document.querySelectorAll('[role="status"]')].some((status) => ['Link copied', 'Select the link to copy it'].includes(status.textContent))`, "Copy public registry link");
    await clickButton("Add to registry", { listing: savedSlug });
    await until(`document.querySelector('.ak-panel .ak-workspace-list a[href=${JSON.stringify(listing)}]')?.href`, "Add the listing to the registry");
    const shared = await get(registryPath);
    assert(shared.includes("Competition QA wishlist") && shared.includes(listing), "The logged-out registry page is incomplete");
    console.log("PASS registry creation, item management and logged-out sharing");

    await navigate("/studio");
    await clickButton("Publish storefront", { storefront: "maker", storefrontLocation: "Hoboken" });
    const studioStorefront = await until(pathLink("/businesses/studio-shop-"), "Publish the session's demo storefront");
    assert((await get(studioStorefront)).includes("Paper Moon Makers"), "Published storefront was unavailable to a logged-out visitor");
    const offeringFields = { template: "activity", location: "Hoboken", price: "27" };
    await clickButton("Save as draft", offeringFields);
    await until(`document.querySelector('.ak-feature p')?.textContent.startsWith('Draft')`, "Save the listing as a private draft");
    assert(!(await get(studioStorefront)).includes("After-school Paper Engineering"), "The new draft leaked through the public storefront");
    console.log("PASS scoped demo storefront and private draft");

    const liveQuery = "/?q=Paper%20Engineering%20in%20Hoboken";
    const discoveryTab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
    discoverySocket = await connect(discoveryTab.webSocketDebuggerUrl);
    let joined = false;
    discoverySocket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.method !== "Network.webSocketFrameReceived") return;
      try {
        const frame = JSON.parse(message.params.response.payloadData);
        const payload = Array.isArray(frame) ? frame[4] : frame.payload;
        if (payload?.status === "ok" && payload.response?.postgres_changes?.length) joined = true;
      } catch {
        // Ignore non-JSON websocket messages.
      }
    });
    await command("Network.enable", {}, discoverySocket);
    await command("Page.navigate", { url: new URL(liveQuery, base).href }, discoverySocket);
    for (let index = 0; index < 50 && !joined; index++) await delay(200);

    await clickButton("Publish to discovery", offeringFields);
    const publishedPath = await until(pathLink("/listing/studio-demo-"), "Publish the scoped demo offering");
    assert((await get(publishedPath)).includes("After-school Paper Engineering"), "Published offering detail was unavailable");
    assert((await get(liveQuery)).includes(`href="${publishedPath}"`), "Published offering did not appear in discovery");
    assert((await get(studioStorefront)).includes(`href="${publishedPath}"`), "Published offering did not appear on its storefront");
    console.log("PASS Project B identity authorized a scoped Project A publish, public detail, and discoverability");

    let refreshed = false;
    for (let index = 0; index < 48 && joined && !refreshed; index++) {
      const result = await command("Runtime.evaluate", { expression: `Boolean(document.querySelector('a[href=${JSON.stringify(publishedPath)}]'))`, returnByValue: true }, discoverySocket);
      refreshed = result.result.value;
      if (!refreshed) await delay(250);
    }
    if (refreshed) console.log("PASS live Supabase subscription refreshed an already-open discovery tab");
    else console.error(joined ? "UNVERIFIED discovery tab did not refresh after publication" : "UNVERIFIED browser did not acknowledge the Realtime subscription");
  }
} finally {
  discoverySocket?.close();
  socket?.close();
  if (chromium.exitCode === null) {
    chromium.kill("SIGTERM");
    await Promise.race([new Promise((resolve) => chromium.once("exit", resolve)), delay(1000)]);
  }
  await rm(profile, { recursive: true, force: true, maxRetries: 3 });
}

