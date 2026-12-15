import "server-only";
import { redirect } from "next/navigation";
import { db } from "./supabase/server";

export function ownerEmails() {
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
