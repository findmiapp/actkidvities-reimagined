import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { setTimeout as pause } from "node:timers/promises";
import { fileURLToPath } from "node:url";

// Start a fresh, disposable Supabase stack with email confirmation and Mailpit.
// Set ACCOUNT_E2E_FAMILY_ORIGIN, ACCOUNT_E2E_MAIL_ORIGIN, and
// ACCOUNT_E2E_PUBLISHABLE_KEY. Allow http://127.0.0.1:3017/auth/callback in
// local Auth (or use ACCOUNT_E2E_WEB_PORT and allowlist that port instead).
// Use the installed test driver and set CHROMIUM_BIN to a local Chromium executable.
// Run with: node scripts/account-e2e.mjs

function loopback(value) {
  const url = new URL(value);
  if (url.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
      || !url.port || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("Expected an HTTP loopback origin with an explicit port.");
  }
  return url.origin;
}

function publicKey(value) {
  if (/^sb_publishable_[a-z0-9_-]+$/i.test(value)) return true;
  try {
    const payload = JSON.parse(Buffer.from(value.split(".")[1], "base64url").toString("utf8"));
    return payload.role === "anon";
  } catch {
    return false;
  }
}

async function requireFreePort(port) {
  const test = createServer();
  await new Promise((resolve, reject) => {
    test.once("error", reject);
    test.listen(port, "127.0.0.1", resolve);
  });
  await new Promise((resolve) => test.close(resolve));
}

const localFetch = (url, options = {}) => fetch(url, {
  ...options, redirect: "error", signal: AbortSignal.timeout(3000),
});

let processStep = "checking local prerequisites";
let application;
let browser;
try {
  const webPort = Number(process.env.ACCOUNT_E2E_WEB_PORT || "3017");
  assert.ok(Number.isInteger(webPort) && webPort >= 1024 && webPort <= 65535);
  const origin = "http://127.0.0.1:" + webPort;
  const authApi = loopback(process.env.ACCOUNT_E2E_FAMILY_ORIGIN);
  const mailbox = loopback(process.env.ACCOUNT_E2E_MAIL_ORIGIN);
  const key = process.env.ACCOUNT_E2E_PUBLISHABLE_KEY || "";
  assert.ok(publicKey(key));
  await requireFreePort(webPort);
  assert.ok((await localFetch(authApi + "/auth/v1/settings", { headers: { apikey: key } })).ok);
  assert.ok((await localFetch(mailbox + "/api/v1/messages")).ok);

  const suffix = randomBytes(6).toString("hex");
  const recipient = "qa-" + suffix + "@local-auth.example";
  const original = "Checking-Original-" + randomBytes(6).toString("hex");
  const replacement = "Checking-Replacement-" + randomBytes(6).toString("hex");

  async function delivered(previous) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const search = new URLSearchParams({ query: "to:" + recipient });
      const response = await localFetch(mailbox + "/api/v1/search?" + search);
      assert.ok(response.ok);
      const listing = await response.json();
      const row = listing.messages.find((candidate) => candidate.ID !== previous);
      if (row) {
        const result = await localFetch(mailbox + "/api/v1/message/" + encodeURIComponent(row.ID));
        assert.ok(result.ok);
        const body = await result.json();
        const links = (body.HTML || "").match(/https?:[^"'\s<>]+/g) || [];
        const verify = links.find((link) => link.includes("/auth/v1/verify?"));
        assert.ok(verify);
        const target = new URL(verify.replace(/&amp;/g, "&"));
        assert.equal(target.origin, authApi);
        assert.equal(target.pathname, "/auth/v1/verify");
        const destination = new URL(target.searchParams.get("redirect_to"));
        assert.equal(destination.origin, origin);
        assert.equal(destination.pathname, "/auth/callback");
        const action = await fetch(target, {
          redirect: "manual", signal: AbortSignal.timeout(3000),
        });
        assert.ok(action.status >= 300 && action.status < 400);
        const callback = new URL(action.headers.get("Location"), authApi);
        assert.equal(callback.origin, origin);
        assert.equal(callback.pathname, "/auth/callback");
        return { id: row.ID, target: callback.href };
      }
      await pause(250);
    }
    throw new Error("Timed out waiting for synthetic local email.");
  }

  processStep = "starting an isolated local app";
  const project = fileURLToPath(new URL("../", import.meta.url));
  const next = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));
  application = spawn(process.execPath, [next, "dev", "--hostname", "127.0.0.1", "--port", String(webPort)], {
    cwd: project,
    stdio: "ignore",
    env: {
      ...process.env,
      NODE_ENV: "development",
      NEXT_TELEMETRY_DISABLED: "1",
      VERCEL: "",
      NEXT_PUBLIC_FAMILY_SUPABASE_URL: authApi,
      NEXT_PUBLIC_FAMILY_SUPABASE_PUBLISHABLE_KEY: key,
      NEXT_PUBLIC_DISCOVERY_SUPABASE_URL: "",
      NEXT_PUBLIC_DISCOVERY_SUPABASE_PUBLISHABLE_KEY: "",
      DISCOVERY_BRIDGE_TOKEN: "",
      FAMILY_DEMO_POOL_TOKEN: "",
      APP_AUTH_ORIGIN: origin,
      AUTH_RECOVERY_SECRET: randomBytes(32).toString("hex"),
    },
  });
  let ready = false;
  for (let attempt = 0; attempt < 40 && !ready; attempt++) {
    if (application.exitCode !== null) break;
    try {
      ready = (await localFetch(origin + "/auth")).ok;
    } catch {
      // The development server has not started listening yet.
    }
    if (!ready) await pause(300);
  }
  assert.ok(ready);

  processStep = "launching local Chromium";
  const { chromium } = await import("playwright-core");
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN || "/usr/bin/chromium" });
  async function newLocalPage() {
    const page = await browser.newPage({ serviceWorkers: "block" });
    await page.context().route("**/*", (route) => {
      const target = new URL(route.request().url());
      if (target.origin === origin || target.origin === authApi) return route.continue();
      return route.abort();
    });
    page.setDefaultTimeout(12000);
    return page;
  }
  const page = await newLocalPage();
  processStep = "registering and confirming a synthetic account";
  await page.goto(origin + "/auth?mode=register");
  await page.getByLabel("Email address").fill(recipient);
  await page.getByLabel("Password", { exact: true }).fill(original);
  await page.getByLabel("Confirm password").fill(original);
  await page.getByRole("checkbox", { name: /18 or older/ }).check();
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await page.getByText(/Check your inbox/).waitFor();
  const confirmation = await delivered();
  await page.goto(confirmation.target);
  await page.getByRole("heading", { name: "Your account" }).waitFor();
  await page.getByText(/Your email is confirmed/).waitFor();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByText(/You’re signed out/).waitFor();
  console.log("PASS register, same-browser confirmation, authenticated account, logout");

  processStep = "recovering a password with the local mail link";
  await page.goto(origin + "/auth/reset");
  await page.getByText(/This link could not be opened/).waitFor();
  await page.getByLabel("Email address").fill(recipient);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await page.getByText(/If an account exists/).waitFor();
  const recovery = await delivered(confirmation.id);
  const second = await newLocalPage();
  await second.goto(origin + "/auth/reset");
  await second.getByText(/This link could not be opened/).waitFor();
  await second.close();
  await page.goto(recovery.target);
  await page.getByRole("heading", { name: "Choose a new password" }).waitFor();
  await page.getByLabel("New password", { exact: true }).fill(replacement);
  await page.getByLabel("Confirm new password", { exact: true }).fill(replacement);
  await page.getByRole("button", { name: "Update password" }).click();
  await page.getByText(/Your password was updated/).waitFor();

  await page.getByLabel("Email address").fill(recipient);
  processStep = "checking that the old password was revoked";
  await page.getByLabel("Password", { exact: true }).fill(original);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByText(/Sign-in failed/).waitFor();

  await page.getByLabel("Email address").fill(recipient);
  await page.getByLabel("Password", { exact: true }).fill(replacement);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(origin + "/family");
  await page.getByRole("heading", { name: "Family plans" }).waitFor();
  await page.goto(origin + "/auth/reset");
  await page.getByText(/This link could not be opened/).waitFor();
  console.log("PASS guarded recovery, superseded password rejected, new password signs in, recovery cannot replay");
} catch {
  console.error("Account E2E failed while " + processStep + ".");
  process.exitCode = 1;
} finally {
  await browser?.close();
  application?.kill("SIGTERM");
}
