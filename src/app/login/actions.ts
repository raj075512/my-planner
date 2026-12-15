"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/supabase/server";
import { ownerEmails } from "@/lib/auth";

export async function sendLink(form: FormData) {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  // Only owner emails get a link. Everyone sees the same reply, so the page
  // never confirms which addresses are allowed.
  if (email && ownerEmails().includes(email)) {
    const h = await headers();
    const origin = process.env.URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
    const supabase = await db();
    await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${origin}/auth/callback` } });
  }
  redirect("/login?sent=1");
}
