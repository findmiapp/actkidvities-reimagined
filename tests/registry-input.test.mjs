import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const file = new URL("../lib/registry-input.ts", import.meta.url);
const source = ts.transpileModule(readFileSync(file, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { registryDescription, registryDescriptionLength, registryItemOptions, registryQuantityLimit } = await import(
  "data:text/javascript;base64," + Buffer.from(source).toString("base64")
);

test("registry descriptions are optional, trimmed, and limited like the database field", () => {
  assert.equal(registryDescription("  Board games and day trips\n"), "Board games and day trips");
  assert.equal(registryDescription("   "), "");
  const max = "🎈".repeat(registryDescriptionLength);
  assert.equal(registryDescription(max), max);
  assert.equal(registryDescription(max + "x"), null);
  assert.equal(registryDescription(null), null);
  assert.equal(registryDescription(new Blob(["file"])), null);
});

test("only integer item quantities and supported priorities are accepted", () => {
  assert.deepEqual(registryItemOptions("1", "standard"), { quantity: 1, priority: "standard" });
  const max = String(registryQuantityLimit);
  assert.deepEqual(registryItemOptions(max, "high"), { quantity: registryQuantityLimit, priority: "high" });
  for (const quantity of [null, "0", "-2", "1.5", "02", "1e1", "1 ", "100", new Blob(["1"])]) {
    assert.equal(registryItemOptions(quantity, "standard"), null);
  }
  for (const priority of [null, "High", "critical", "high ", new Blob(["high"])]) {
    assert.equal(registryItemOptions("1", priority), null);
  }
});
