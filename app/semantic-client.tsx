"use client";

import Link from "next/link";
import { useState } from "react";
import type { FeatureExtractionPipeline } from "@huggingface/transformers";
import embeddingModel from "@/lib/embedding-model.json";
import style from "./semantic-ideas.module.css";

interface SimilarIdea {
  slug: string;
  title: string;
  kind: string;
  location: string;
  price: number;
  min_age: number;
  max_age: number;
}

let model: Promise<FeatureExtractionPipeline> | undefined;

function loadModel() {
  model ??= import("@huggingface/transformers").then(({ env, pipeline }) => {
    env.allowLocalModels = false;
    if (env.backends.onnx.wasm) {
      env.backends.onnx.wasm.numThreads = 1;
      env.backends.onnx.wasm.proxy = true;
    }
    return pipeline("feature-extraction", embeddingModel.id, {
      revision: embeddingModel.revision,
      dtype: "q8",
      device: "wasm",
    });
  }).catch((error: unknown) => {
    model = undefined;
    throw error;
  });
  return model;
}

const priceLabel = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2, minimumFractionDigits: 0 });

export default function SemanticClient({
  query, terms, constraints,
}: {
  query: string;
  terms: string;
  constraints: Record<string, unknown>;
}) {
  const [state, setState] = useState<"ready" | "loading" | "error" | "results">("ready");
  const [ideas, setIdeas] = useState<SimilarIdea[]>([]);

  async function findIdeas() {
    setState("loading");
    try {
      const embed = await loadModel();
      const result = await embed(query, { pooling: "mean", normalize: true });
      const values = Array.from(result.data as Float32Array);
      if (values.length !== embeddingModel.dimensions || !values.every(Number.isFinite)) throw new Error("Unexpected embedding");
      const endpoint = new URL("/rest/v1/rpc/concept_catalog", process.env.NEXT_PUBLIC_DISCOVERY_SUPABASE_URL);
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: process.env.NEXT_PUBLIC_DISCOVERY_SUPABASE_PUBLISHABLE_KEY ?? "" },
        body: JSON.stringify({ query_vector: `[${values.join(",")}]`, terms, filters: constraints }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error("Concept retrieval was unavailable");
      setIdeas(await response.json() as SimilarIdea[]);
      setState("results");
    } catch {
      setState("error");
    }
  }

  return (
    <section className={style.panel} aria-label="Semantic discovery" aria-busy={state === "loading"}>
      <div className={style.top}>
        <div>
          <h3>Explore similar ideas</h3>
          <p>Use meaning along with keywords. The model runs in your browser and downloads about 45 MB on first use.</p>
        </div>
        {state !== "results" && <button type="button" onClick={findIdeas} disabled={state === "loading"}>
          {state === "loading" ? "Finding ideas…" : state === "error" ? "Retry similar ideas" : "Find similar ideas"}
        </button>}
      </div>
      {state === "loading" && <p role="status">Loading the local search model. The results above are ready to browse.</p>}
      {state === "error" && <p role="status">Similar ideas are unavailable on this device. Your regular search results are still available.</p>}
      {state === "results" && (ideas.length
        ? <ul className={style.ideas}>{ideas.map((idea) => <li key={idea.slug}>
          <Link href={`/listing/${idea.slug}`}>
            <span>{idea.kind} · {idea.location}</span>
            <strong>{idea.title}</strong>
            <span>Ages {idea.min_age}–{idea.max_age} · {idea.price === 0 ? "Free" : priceLabel.format(idea.price)}</span>
          </Link>
        </li>)}</ul>
        : <p role="status">No similar listings fit these criteria.</p>)}
    </section>
  );
}
