"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/supabase/server";
import { ownerEmails } from "@/lib/auth";

/** Email + password, no emails sent. Only owner emails can get in. */
export async function signIn(form: FormData) {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password || !ownerEmails().includes(email)) redirect("/login?error=wrong");
  const supabase = await db();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect("/login?error=wrong");
  redirect("/dashboard");
}
