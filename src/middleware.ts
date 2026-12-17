import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { envProblems, supabaseAnonKey, supabaseUrl } from "./lib/env";

type CookieToSet = { name: string; value: string; options: CookieOptions };

// Keeps the Supabase session cookie fresh. Access itself is checked per page
// (lib/auth.ts) and by row level security in the database, not here.
export async function middleware(request: NextRequest) {
  // If Supabase sends the sign-in link to the site root (or any page), pass it on.
  const { pathname, searchParams } = request.nextUrl;
  if (pathname !== "/auth/callback" && (searchParams.has("code") || searchParams.has("token_hash"))) {
    const to = request.nextUrl.clone();
    to.pathname = "/auth/callback";
    return NextResponse.redirect(to);
  }
  let response = NextResponse.next({ request });
  const url = supabaseUrl(), key = supabaseAnonKey();
  if (envProblems().length || process.env.DEMO === "1") return response;
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list: CookieToSet[]) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  await supabase.auth.getUser();
  return response;
}

export const config = { matcher: ["/((?!_next/|api/cron|icon.png|robots.txt|favicon).*)"] };
