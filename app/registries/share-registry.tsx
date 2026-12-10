"use client";

import Link from "next/link";
import { useState } from "react";

export default function ShareRegistry({ id }: { id: string }) {
  const path = "/registries/" + id;
  const [status, setStatus] = useState("");
  const [uncopied, setUncopied] = useState("");

  async function copy() {
    const url = new URL(path, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Link copied");
      setUncopied("");
    } catch {
      setStatus("Select the link to copy it");
      setUncopied(url);
    }
  }

  return <div className="ak-share">
    <Link href={path}>Open public registry →</Link>
    <button type="button" className="ak-secondary" onClick={copy}>Copy link</button>
    <span role="status">{status}</span>
    {uncopied && <input aria-label="Public registry link" value={uncopied} readOnly autoFocus onFocus={(event) => event.currentTarget.select()} />}
  </div>;
}
