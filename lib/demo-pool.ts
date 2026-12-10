import "server-only";
import { createHmac } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type DemoSeat = "family" | "provider";

export async function claimDemoSession(client: SupabaseClient, kind: DemoSeat) {
  const token = process.env.FAMILY_DEMO_POOL_TOKEN;
  const url = process.env.NEXT_PUBLIC_FAMILY_SUPABASE_URL;
  const apiKey = process.env.NEXT_PUBLIC_FAMILY_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !/^[a-f0-9]{64}$/.test(token) || !url || !apiKey) return false;

  const pool = createClient(url, apiKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: email, error } = await pool.rpc("claim_demo_account", {
    pool_token: token,
    seat_kind: kind,
  });
  if (error || typeof email !== "string"
    || !new RegExp(`^ak-demo-${kind}-[0-9]{2}@reimagined-demo\\.invalid$`).test(email)) {
    return false;
  }

  const password = createHmac("sha256", token).update(email).digest("hex");
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) return false;
  if (signIn.data.user?.app_metadata.competition_demo !== true
    || signIn.data.user.app_metadata.demo_role !== kind) {
    await client.auth.signOut({ scope: "local" });
    return false;
  }
  return true;
}
