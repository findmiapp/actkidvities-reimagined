import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export const familyConfigured = Boolean(
  process.env.NEXT_PUBLIC_FAMILY_SUPABASE_URL && process.env.NEXT_PUBLIC_FAMILY_SUPABASE_PUBLISHABLE_KEY
);

export const studioConfigured = Boolean(
  process.env.NEXT_PUBLIC_DISCOVERY_SUPABASE_URL && process.env.NEXT_PUBLIC_DISCOVERY_SUPABASE_PUBLISHABLE_KEY && process.env.DISCOVERY_BRIDGE_TOKEN
);

export async function familyClient() {
  if (!familyConfigured) return null;
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_FAMILY_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_FAMILY_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (updates) => {
          try {
            for (const { name, value, options } of updates) {
              cookieStore.set(name, value, {
                ...options, httpOnly: true,
                secure: options.secure || Boolean(process.env.VERCEL) || process.env.APP_AUTH_ORIGIN?.startsWith("https:"),
              });
            }
          } catch {
            // Server Components have a read-only cookie jar.
          }
        }
      }
    }
  );
}

export function discoveryWriter() {
  if (!studioConfigured) return null;
  return createClient(
    process.env.NEXT_PUBLIC_DISCOVERY_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_DISCOVERY_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

export async function familyContext() {
  const client = await familyClient();
  if (!client) return null;
  const { data: { user } } = await client.auth.getUser();
  return { client, user };
}
