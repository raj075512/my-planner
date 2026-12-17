import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { db } from "@/lib/supabase/server";

// Two kinds of sign-in link arrive here:
//  • ?token_hash=…&type=email   (works in any browser; needs the email template below)
//  • ?code=…                    (PKCE; only works in the browser that asked for the link)
// Supabase → Authentication → Emails → "Magic Link" and "Confirm signup" templates:
//   <a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email">Sign in</a>
export async function GET(req: Request) {
  const url = new URL(req.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = (url.searchParams.get("type") ?? "email") as EmailOtpType;
  const code = url.searchParams.get("code");
  const supabase = await db();
  let reason = "missing";
  if (tokenHash) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL("/dashboard", url.origin));
    reason = error.code ?? "verify_failed";
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/dashboard", url.origin));
    reason = error.code ?? (error.name === "AuthPKCECodeVerifierMissingError" ? "other_browser" : "exchange_failed");
  }
  return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(reason)}`, url.origin));
}
