import { NextRequest, NextResponse } from "next/server";
import { familyClient } from "@/lib/family";
import { accountAuthConfigured, authOrigin, clearRecovery, grantRecovery, isDemoUser } from "@/lib/account-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const origin = authOrigin ?? request.nextUrl.origin;
  function respond(path: string) {
    const response = NextResponse.redirect(new URL(path, origin), 303);
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }

  if (!accountAuthConfigured || request.nextUrl.origin !== origin) {
    return respond("/auth?status=unavailable");
  }
  const invalid = "/auth?mode=recover&status=invalid-link";
  const code = request.nextUrl.searchParams.get("code");
  if (!code || !/^[a-z0-9_-]{20,200}$/i.test(code)) return respond(invalid);
  const flowId = request.nextUrl.searchParams.get("sb_flow_id");
  const client = await familyClient();
  if (!client) return respond("/auth?status=unavailable");

  const { data, error } = await client.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
  if (error || !data.session || !data.user) return respond(invalid);
  if (isDemoUser(data.user)) {
    await client.auth.signOut({ scope: "local" });
    return respond(invalid);
  }

  // Auth JS returns this PKCE verifier marker alongside AuthTokenResponse.
  if ("redirectType" in data && data.redirectType === "recovery") {
    if (await grantRecovery(client)) return respond("/auth/reset");
    await client.auth.signOut({ scope: "local" });
    return respond(invalid);
  }
  await clearRecovery();
  return respond("/auth?status=confirmed");
}
