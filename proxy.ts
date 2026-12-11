import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (request.nextUrl.pathname === "/auth/callback" || !["GET", "HEAD"].includes(request.method)) return response;

  const url = process.env.NEXT_PUBLIC_FAMILY_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_FAMILY_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;

  const cookieName = "sb-" + new URL(url).hostname.split(".")[0] + "-auth-token";
  if (!request.cookies.getAll().some(({ name }) => name === cookieName || /^\d+$/.test(name.slice(cookieName.length + 1)) && name.startsWith(cookieName + "."))) {
    return response;
  }

  const client = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (changes) => {
        for (const { name, value } of changes) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of changes) {
          response.cookies.set(name, value, {
            ...options,
            httpOnly: true,
            secure: options.secure || Boolean(process.env.VERCEL) || process.env.APP_AUTH_ORIGIN?.startsWith("https:"),
          });
        }
      },
    },
  });
  await client.auth.getClaims();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/auth/:path*", "/family/:path*", "/registries/:path*", "/studio/:path*"],
};
