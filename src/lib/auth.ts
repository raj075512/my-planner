import "server-only";
import { redirect } from "next/navigation";
import { db } from "./supabase/server";
import { DEMO_EMAIL, isDemo } from "./demo";
import { envProblems } from "./env";

export function ownerEmails() {
  if (isDemo()) return [DEMO_EMAIL];
  return (process.env.OWNER_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
}

/** Names (never values) of settings the server is missing or that look wrong. */
export function missingEnv() {
  return isDemo() ? [] : envProblems();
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
