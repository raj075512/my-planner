// Server settings read when a request runs, not baked in at build time.
// Next.js copies `process.env.NEXT_PUBLIC_*` into the bundle during the build,
// so a variable that only exists at run time would come out empty there.
const read = (k: string) => (process.env[k] ?? "").trim();

export const supabaseUrl = () => read("NEXT_PUBLIC_SUPABASE_URL");
export const supabaseAnonKey = () => read("NEXT_PUBLIC_SUPABASE_ANON_KEY");

/** Names (never values) of settings that are missing or don't look right. */
export function envProblems(): string[] {
  const out: string[] = [];
  const url = supabaseUrl(), anon = supabaseAnonKey();
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url)) out.push(url ? "NEXT_PUBLIC_SUPABASE_URL (should look like https://xxxx.supabase.co)" : "NEXT_PUBLIC_SUPABASE_URL");
  if (!/^(eyJ|sb_publishable_)/.test(anon)) out.push(anon ? "NEXT_PUBLIC_SUPABASE_ANON_KEY (should start with eyJ or sb_publishable_)" : "NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const svc = read("SUPABASE_SERVICE_ROLE_KEY");
  if (!/^(eyJ|sb_secret_)/.test(svc)) out.push(svc ? "SUPABASE_SERVICE_ROLE_KEY (should start with eyJ or sb_secret_)" : "SUPABASE_SERVICE_ROLE_KEY");
  if (!read("OWNER_EMAILS").includes("@")) out.push("OWNER_EMAILS");
  if (!read("CRON_SECRET")) out.push("CRON_SECRET");
  return out;
}
