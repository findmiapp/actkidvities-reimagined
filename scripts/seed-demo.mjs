import { createHash, createHmac } from "node:crypto";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import bcrypt from "bcryptjs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

function connection(name) {
  const publicUrl = new URL(process.env[`NEXT_PUBLIC_${name}_SUPABASE_URL`] ?? "");
  const database = new URL(process.env[`${name}_DATABASE_URL`] ?? "");
  const project = publicUrl.hostname.match(/^([a-z0-9]{20})\.supabase\.co$/)?.[1];
  const direct = database.hostname === `db.${project}.supabase.co`;
  const pooler = database.hostname.endsWith(".pooler.supabase.com") && database.username === `postgres.${project}`;
  if (!project || publicUrl.protocol !== "https:" || !["postgres:", "postgresql:"].includes(database.protocol)
    || (!direct && !pooler)) {
    throw Error(`${name} database connection must belong to its configured Supabase project.`);
  }
  if (!database.searchParams.has("sslmode")) database.searchParams.set("sslmode", "require");
  return { project, dsn: database.href };
}

function execute(database, label, input) {
  const result = spawnSync("psql", ["-X", "--set=ON_ERROR_STOP=1", "-f", "-"], {
    input,
    env: { ...process.env, PGDATABASE: database.dsn },
    stdio: ["pipe", "ignore", "inherit"],
  });
  if (result.error || result.status !== 0) throw Error(`${label} failed. Verify the connection and apply its schema migrations first.`);
  console.log(`${label} seeded.`);
}

const discovery = connection("DISCOVERY");
const family = connection("FAMILY");
if (discovery.project === family.project) throw Error("Discovery and Family must use distinct projects.");

execute(discovery, "Discovery catalog", read("supabase/discovery/002_seed.sql"));
execute(discovery, "Discovery vectors", read("supabase/discovery/005_seed_embeddings.sql"));
const registryMigration = read("supabase/family/migrations/20261210233600_registry_examples.sql");
const publicSeed = registryMigration.indexOf("\ninsert into public.registry_examples");
if (publicSeed < 0) throw Error("Registry examples seed is missing.");
execute(family, "Family registry examples", registryMigration.slice(publicSeed));

const token = process.env.FAMILY_DEMO_POOL_TOKEN;
if (token) {
  if (!/^[a-f0-9]{64}$/.test(token)) throw Error("The demo pool token must be 64 lowercase hexadecimal characters.");
  const credentials = [];
  for (const kind of ["family", "provider"]) {
    for (let seat_number = 1; seat_number <= 24; seat_number++) {
      const email = `ak-demo-${kind}-${String(seat_number).padStart(2, "0")}@reimagined-demo.invalid`;
      const password = createHmac("sha256", token).update(email).digest("hex");
      credentials.push({ kind, seat_number, password_hash: bcrypt.hashSync(password, 10) });
    }
  }
  const digest = createHash("sha256").update(token).digest("hex");
  execute(family, "One-time Family and provider demo seats",
    `select ak_private.seed_demo_accounts('${JSON.stringify(credentials)}'::jsonb, decode('${digest}', 'hex'));`);
}
