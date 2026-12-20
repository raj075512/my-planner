import { NextResponse } from "next/server";
import { admin } from "@/lib/supabase/server";
import { checkPosted } from "@/lib/instagram";

export const dynamic = "force-dynamic";
export const maxDuration = 26;

// Called every 15 minutes by netlify/functions/posted-check.mts with the CRON_SECRET.
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const sb = admin();
  const { data: accounts } = await sb.from("accounts").select("id, username").eq("active", true);
  const results = await Promise.all((accounts ?? []).map(async (a) => {
    try { return { account: a.username, ...(await checkPosted(sb, a.id)) }; }
    catch (e) { return { account: a.username, error: e instanceof Error ? e.message : String(e) }; }
  }));
  return NextResponse.json({ results });
}
