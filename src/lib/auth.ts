import "server-only";
import { redirect } from "next/navigation";
import { db } from "./supabase/server";
import { DEMO_EMAIL, isDemo } from "./demo";

export function ownerEmails() {
  if (isDemo()) return [DEMO_EMAIL];
  return (process.env.OWNER_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
}

/** Names (never values) of the settings the server needs and doesn't have. */
export function missingEnv() {
  if (isDemo()) return [];
  const need = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "OWNER_EMAILS", "CRON_SECRET"];
  return need.filter((k) => !process.env[k]);
}

/** Every page calls this. Signed out → /login. Signed in but not an owner → /login?denied. */
export async function requireOwner() {
  if (missingEnv().length) redirect("/login");
  const supabase = await db();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!ownerEmails().includes((user.email ?? "").toLowerCase())) {
    await supabase.auth.signOut();
    redirect("/login?denied=1");
  }
  return { supabase, user };
}
