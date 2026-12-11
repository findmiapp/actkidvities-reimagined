import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("../", import.meta.url));
const directory = join(tmpdir(), "actkidvities-post-competition");
const command = process.argv[2] ?? "prepare";
if (!["prepare", "start", "status", "stop"].includes(command)) {
  throw new Error("Usage: node scripts/local-supabase.mjs [prepare|start|status|stop]");
}

for (const [name, offset] of [["discovery", 1000], ["family", 2000]]) {
  const workdir = join(directory, name);
  const config = join(workdir, "supabase", "config.jsonc");
  const migrations = join(workdir, "supabase", "migrations");
  if (command === "prepare" || command === "start") {
    mkdirSync(migrations, { recursive: true });
    if (!existsSync(config)) {
      const settings = {
        project_id: `ak-post-${name}`,
        api: { enabled: true, port: 54321 + offset },
        db: {
          port: 54322 + offset, shadow_port: 54320 + offset, major_version: 17,
          seed: { enabled: false },
        },
        realtime: { enabled: true },
        studio: { enabled: false, port: 54323 + offset },
        local_smtp: { enabled: name === "family", port: 54324 + offset },
        storage: { enabled: false },
        edge_runtime: { enabled: false, inspector_port: 8083 + offset },
        analytics: { enabled: false, port: 54327 + offset },
        auth: {
          enabled: true,
          site_url: "http://127.0.0.1:3000",
          additional_redirect_urls: ["http://127.0.0.1:3000/auth/callback", "http://127.0.0.1:3017/auth/callback"],
          enable_signup: name === "family",
          enable_anonymous_sign_ins: name === "family",
          email: { enable_confirmations: true, max_frequency: "1s" },
        },
      };
      writeFileSync(config, JSON.stringify(settings, null, 2) + "\n", { flag: "wx" });
    }

    const source = name === "family" ? "supabase/family/migrations" : "supabase/discovery";
    for (const file of readdirSync(join(repo, source)).filter((entry) => entry.endsWith(".sql")).sort()) {
      const versioned = name === "family" ? file : `20261210000${file}`;
      copyFileSync(join(repo, source, file), join(migrations, versioned));
    }
    console.log(`${name}: ${workdir}`);
  }

  if (command === "prepare") continue;
  if (!existsSync(config)) throw new Error("Prepare the disposable stacks first.");
  const status = spawnSync("npx", ["--yes", "supabase@3.6.0", command, "--workdir", workdir], {
    stdio: "inherit",
  });
  if (status.error || status.status !== 0) throw new Error(`Local Supabase ${name} ${command} failed.`);
}
