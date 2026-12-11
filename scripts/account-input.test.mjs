import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const file = new URL("../lib/account-input.ts", import.meta.url);
const source = ts.transpileModule(readFileSync(file, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { accountNext, accountOrigin, accountPassword, adultEmail } = await import(
  "data:text/javascript;base64," + Buffer.from(source).toString("base64")
);

test("account continuation preserves only approved navigation paths and parameters", () => {
  assert.equal(accountNext("/family?plan=outdoor-club&extra=blocked"), "/family?plan=outdoor-club");
  assert.equal(accountNext("/registries?listing=toy-42"), "/registries?listing=toy-42");
  assert.equal(accountNext("/studio"), "/studio");
  assert.equal(accountNext("/"), "/");
});

test("account continuation cannot redirect outside the application", () => {
  for (const value of [
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\n/evil.example",
    "/\t/[",
    "/%2F%2Fevil.example",
    "/auth/callback?code=spoof",
    "/family?save=%2Fevil.example",
    "/family#private",
    ["/studio", "//evil.example"],
  ]) assert.equal(accountNext(value), "/family");
});

test("auth origin accepts HTTPS and loopback development only", () => {
  assert.equal(accountOrigin("https://app.example.org/"), "https://app.example.org");
  assert.equal(accountOrigin("http://localhost:3000"), "http://localhost:3000");
  assert.equal(accountOrigin("http://app.example.org"), null);
  assert.equal(accountOrigin("https://account:password@app.example.org"), null);
  assert.equal(accountOrigin("https://app.example.org/auth"), null);
  assert.equal(accountOrigin("https://app.example.org/?query=1"), null);
});

test("adult email rejects malformed and synthetic demo account identities", () => {
  assert.equal(adultEmail(" Family.User@example.org "), "Family.User@example.org");
  assert.equal(adultEmail("name with space@example.org"), null);
  assert.equal(adultEmail("ak-demo-family-01@REIMAGINED-DEMO.invalid"), null);
  assert.equal(adultEmail("no-at-symbol"), null);
});

test("new passwords enforce character minimum and bcrypt byte maximum", () => {
  assert.equal(accountPassword("short"), null);
  assert.equal(accountPassword("short", false), "short");
  assert.equal(accountPassword("🔐".repeat(18)), "🔐".repeat(18));
  assert.equal(accountPassword("🔐".repeat(19)), null);
  assert.equal(accountPassword("x".repeat(73), false), null);
  assert.equal(accountPassword(" different password "), " different password ");
});
