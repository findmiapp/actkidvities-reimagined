import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { accountOrigin } from "./account-input";
import { familyConfigured } from "./family";

export const authOrigin = accountOrigin(process.env.APP_AUTH_ORIGIN);
const recoveryKey = /^[a-f0-9]{64}$/.test(process.env.AUTH_RECOVERY_SECRET || "")
  ? Buffer.from(process.env.AUTH_RECOVERY_SECRET!, "hex")
  : null;
export const accountAuthConfigured = Boolean(familyConfigured && authOrigin && recoveryKey);
const recoveryMaxAge = 15 * 60;
const requestMaxAge = 60 * 60;
const proofCookie = "ak-recovery";
const requestCookie = "ak-recovery-request";
const proofPath = "/auth";
const validSessionId = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

export function isDemoUser(user: User) {
  return user.is_anonymous || user.app_metadata.competition_demo === true;
}

function recoveryMac(purpose: "requested" | "verified", identity: string, expiresAt: number) {
  return createHmac("sha256", recoveryKey!).update(purpose + ":" + identity + ":" + expiresAt).digest();
}

async function writeProof(name: string, purpose: "requested" | "verified", identity: string, maxAge: number) {
  const expiresAt = Math.floor(Date.now() / 1000) + maxAge;
  const mac = recoveryMac(purpose, identity, expiresAt).toString("hex");
  (await cookies()).set(name, expiresAt + "." + mac, {
    httpOnly: true, sameSite: "lax", secure: authOrigin!.startsWith("https:"),
    maxAge, path: proofPath,
  });
}

async function readProof(name: string, maxAge: number) {
  const proof = (await cookies()).get(name)?.value;
  if (!proof || !/^\d{1,12}\.[a-f0-9]{64}$/.test(proof)) return null;
  const [expiry, mac] = proof.split(".");
  const expiresAt = Number(expiry);
  const now = Math.floor(Date.now() / 1000);
  if (expiresAt <= now || expiresAt > now + maxAge) return null;
  return { expiresAt, mac: Buffer.from(mac, "hex") };
}

async function removeProof(name: string) {
  (await cookies()).set(name, "", {
    maxAge: 0, path: proofPath, secure: authOrigin?.startsWith("https:"),
    sameSite: "lax", httpOnly: true,
  });
}

async function verifiedIdentity(client: SupabaseClient) {
  const { data } = await client.auth.getClaims();
  const claims = data?.claims;
  if (!claims || typeof claims.sub !== "string" || !validSessionId.test(claims.sub) ||
      typeof claims.session_id !== "string" || !validSessionId.test(claims.session_id)) return null;
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email || user.id !== claims.sub || isDemoUser(user)) return null;
  return { email: user.email.toLowerCase(), key: user.id + ":" + claims.session_id };
}

export async function requestRecovery(email: string) {
  if (!accountAuthConfigured) return;
  await writeProof(requestCookie, "requested", email.toLowerCase(), requestMaxAge);
}

export async function grantRecovery(client: SupabaseClient) {
  if (!accountAuthConfigured) return false;
  const intent = await readProof(requestCookie, requestMaxAge);
  if (!intent) return false;
  const actor = await verifiedIdentity(client);
  if (!actor || !timingSafeEqual(recoveryMac("requested", actor.email, intent.expiresAt), intent.mac)) return false;
  await writeProof(proofCookie, "verified", actor.key, recoveryMaxAge);
  await removeProof(requestCookie);
  return true;
}

export async function hasRecovery(client: SupabaseClient) {
  if (!accountAuthConfigured) return false;
  const proof = await readProof(proofCookie, recoveryMaxAge);
  if (!proof) return false;
  const actor = await verifiedIdentity(client);
  return Boolean(actor && timingSafeEqual(
    recoveryMac("verified", actor.key, proof.expiresAt),
    proof.mac
  ));
}

export async function clearRecovery() {
  await removeProof(proofCookie);
  await removeProof(requestCookie);
}
