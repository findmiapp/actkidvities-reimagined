import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, realpath } from "node:fs/promises";
import { join, sep } from "node:path";

const model = JSON.parse(await readFile(new URL("../lib/embedding-model.json", import.meta.url), "utf8"));
const modelChecksums = {
  "config.json": "7135149f7cffa1a573466c6e4d8423ed73b62fd2332c575bf738a0d033f70df7",
  "tokenizer.json": "da0e79933b9ed51798a3ae27893d3c5fa4a201126cef75586296df9b4d2c62a0",
  "tokenizer_config.json": "9261e7d79b44c8195c1cada2b453e55b00aeb81e907a6664974b4d7776172ab3",
  "onnx/model_quantized.onnx": "afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1",
};
const usage = "Usage: AK_EMBEDDING_MODEL_DIR=<offline-model-root> node scripts/process-listing-embeddings.mjs --run-local";

function query(sql) {
  // The disposable Discovery port agrees with scripts/local-supabase.mjs.
  // Explicit arguments and a fresh environment keep hosted credentials out of psql.
  const result = spawnSync("psql", [
    "-X", "-w", "-qAt", "-v", "ON_ERROR_STOP=1", "-h", "127.0.0.1", "-p", "55322", "-U", "postgres", "-d", "postgres",
  ], {
    input: sql,
    encoding: "utf8",
    timeout: 10000,
    env: { PATH: process.env.PATH, PGPASSWORD: "postgres", PGCONNECT_TIMEOUT: "4" },
  });
  if (result.error?.code === "ENOENT") throw new Error("Install psql to process embeddings on the local Discovery stack.");
  if (result.error || result.status !== 0) throw new Error("The disposable Discovery database or embedding queue is unavailable at 127.0.0.1:55322.");
  return result.stdout.trim();
}

async function verifyModel(directory) {
  for (const [name, expected] of Object.entries(modelChecksums)) {
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(join(directory, model.id, name))) hash.update(chunk);
    if (hash.digest("hex") !== expected) throw new Error("The local artifact does not match the pinned MiniLM model: " + name);
  }
}

async function work() {
  if (process.argv.slice(2).join(" ") === "--help") {
    console.log(usage);
    console.log(`Store the four pinned model files under <offline-model-root>/${model.id}/.`);
    console.log(`Model revision ${model.revision}. The worker handles up to five queued jobs per run on 127.0.0.1:55322.`);
    return;
  }
  if (process.argv.slice(2).join(" ") !== "--run-local" || !process.env.AK_EMBEDDING_MODEL_DIR) {
    throw new Error(usage);
  }

  query("select 1 from ak_private.listing_embedding_jobs limit 1;");
  const directory = await realpath(process.env.AK_EMBEDDING_MODEL_DIR);
  await verifyModel(directory);
  const { env, pipeline } = await import("@huggingface/transformers");
  env.allowRemoteModels = false;
  env.localModelPath = directory + sep;
  const embed = await pipeline("feature-extraction", model.id, { dtype: "q8", revision: model.revision });

  try {
    const jobs = JSON.parse(query("select coalesce(json_agg(job), '[]'::json) from ak_private.claim_listing_embeddings(5) job;"));
    let stored = 0;
    let retried = 0;
    let obsolete = 0;
    for (const job of jobs) {
      const { listing_slug: slug, lease_token: token, source_text: source } = job;
      if (!/^[a-z0-9][a-z0-9-]{0,120}$/.test(slug) || !/^[a-f0-9-]{36}$/.test(token)) {
        throw new Error("The embedding queue returned an unexpected listing identifier or lease token.");
      }
      let vector;
      let failure;
      try {
        const tensor = await embed(source, { pooling: "mean", normalize: true });
        vector = Array.from(tensor.data);
        if (vector.length !== model.dimensions || !vector.every(Number.isFinite)
          || Math.abs(Math.hypot(...vector) - 1) > 0.02) failure = "invalid_embedding";
      } catch {
        failure = "inference_failed";
      }
      const params = `'${slug}', '${token}'`;
      if (failure) {
        if (query(`select ak_private.retry_listing_embedding(${params}, '${failure}');`) === "t") retried++;
        else obsolete++;
      } else {
        const value = vector.map((entry) => Number(entry.toFixed(5))).join(",");
        if (query(`select ak_private.finish_listing_embedding(${params}, '[${value}]'::extensions.vector);`) === "t") stored++;
        else obsolete++;
      }
    }
    console.log(`Local embedding jobs · claimed ${jobs.length} · stored ${stored} · marked failed ${retried} · obsolete ${obsolete}`);
  } finally {
    await embed.dispose();
  }
}

try {
  await work();
} catch (error) {
  console.error(error instanceof Error ? error.message : "The local embedding worker failed.");
  process.exitCode = 1;
}
