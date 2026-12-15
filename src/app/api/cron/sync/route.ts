import { NextResponse } from "next/server";
import { admin } from "@/lib/supabase/server";
import { syncAccount } from "@/lib/instagram";

export const dynamic = "force-dynamic";
export const maxDuration = 26;

// Called once a day by netlify/functions/daily-sync.mts with the CRON_SECRET.
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const sb = admin();
  const { data: accounts } = await sb.from("accounts").select("id, username").eq("active", true);
  const results = [];
  for (const a of accounts ?? []) results.push({ account: a.username, ...(await syncAccount(sb, a.id)) });
  return NextResponse.json({ results });
}
