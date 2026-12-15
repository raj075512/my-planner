import "server-only";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient as createAdmin } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { demoClient, isDemo } from "../demo";

type CookieToSet = { name: string; value: string; options: CookieOptions };

export function hasSupabase() {
  if (isDemo()) return true;
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/** Session-bound client: every query runs as the signed-in user and RLS applies. */
export async function db() {
  if (isDemo()) return demoClient() as ReturnType<typeof createServerClient>;
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list: CookieToSet[]) {
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch { /* server component */ }
      },
    },
  });
}

/** Service-role client. Server only: the nightly sync and token storage. Bypasses RLS. */
export function admin() {
  if (isDemo()) return demoClient() as ReturnType<typeof createAdmin>;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false } });
}
