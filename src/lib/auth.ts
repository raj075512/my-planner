import "server-only";
import { redirect } from "next/navigation";
import { db } from "./supabase/server";
import { DEMO_EMAIL, isDemo } from "./demo";

export function ownerEmails() {
  if (isDemo()) return [DEMO_EMAIL];
  return (process.env.OWNER_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
}

/** Every page calls this. Signed out → /login. Signed in but not an owner → /login?denied. */
export async function requireOwner() {
  const supabase = await db();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!ownerEmails().includes((user.email ?? "").toLowerCase())) {
    await supabase.auth.signOut();
    redirect("/login?denied=1");
  }
  return { supabase, user };
}
