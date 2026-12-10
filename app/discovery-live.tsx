"use client";

import { createClient } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function DiscoveryLive() {
  const router = useRouter();

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_DISCOVERY_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_DISCOVERY_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return;

    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    let pending: ReturnType<typeof setTimeout> | undefined;

    function refresh() {
      if (pending) clearTimeout(pending);
      pending = setTimeout(() => router.refresh(), 300);
    }

    const channel = client
      .channel("public-discovery-listings")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "listings" }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "listings" }, refresh)
      .subscribe();

    return () => {
      if (pending) clearTimeout(pending);
      void client.removeChannel(channel);
    };
  }, [router]);

  return null;
}
