import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, dayKey, tzOffset } from "./time";
import type { PostType } from "./types";

export type PostStat = {
  id: string; account_id: string; caption: string | null; permalink: string | null; thumbnail_url: string | null; posted_at: string;
  reach: number; views: number; likes: number; comments: number; shares: number; saves: number; watch_ms: number; avg_watch_ms: number | null;
};

/** Posts in [from, to) with their latest lifetime insights. */
export async function postStats(sb: SupabaseClient, accountIds: string[], type: PostType, fromIso: string, toIso: string) {
  const { data: media } = await sb.from("ig_media").select("id, account_id, caption, permalink, thumbnail_url, posted_at")
    .in("account_id", accountIds).eq("post_type", type).gte("posted_at", fromIso).lt("posted_at", toIso);
  const ids = (media ?? []).map((m) => m.id);
  const { data: ins } = ids.length ? await sb.from("media_insights").select("*").in("media_id", ids).order("day", { ascending: false }) : { data: [] };
  const latest = new Map<string, Record<string, number | null>>();
  for (const r of ins ?? []) if (!latest.has(r.media_id)) latest.set(r.media_id, r);
  return (media ?? []).map((m) => {
    const r = latest.get(m.id) ?? {};
    return { ...m, reach: r.reach ?? 0, views: r.views ?? 0, likes: r.likes ?? 0, comments: r.comments ?? 0, shares: r.shares ?? 0,
      saves: r.saves ?? 0, watch_ms: r.total_watch_time_ms ?? 0, avg_watch_ms: r.avg_watch_time_ms ?? null } as PostStat;
  });
}

export function totals(ps: PostStat[]) {
  const s = (k: keyof PostStat) => ps.reduce((a, p) => a + (Number(p[k]) || 0), 0);
  const reach = s("reach"), inter = s("likes") + s("comments") + s("shares") + s("saves");
  return { posts: ps.length, reach, views: s("views"), likes: s("likes"), comments: s("comments"), shares: s("shares"), saves: s("saves"),
    watchHours: s("watch_ms") / 3.6e6, er: reach ? inter / reach : null, interactions: inter };
}

export const er = (p: PostStat) => (p.reach ? (p.likes + p.comments + p.shares + p.saves) / p.reach : 0);

/** Daily account reach for the range (summed across accounts), null where nothing was synced. */
export async function dailyReach(sb: SupabaseClient, accountIds: string[], days: number, tz: string) {
  const today = dayKey(new Date(), tz);
  const from = addDays(today, -(days - 1));
  const { data } = await sb.from("account_insights").select("day, reach").in("account_id", accountIds).gte("day", from);
  const by = new Map<string, number>();
  for (const r of data ?? []) if (r.reach != null) by.set(r.day, (by.get(r.day) ?? 0) + Number(r.reach));
  return Array.from({ length: days }, (_, i) => { const day = addDays(from, i); return { day, value: by.has(day) ? by.get(day)! : null }; });
}

/** Average reach per post by weekday × 3-hour block, in the account's timezone. */
export function heat(ps: PostStat[], tz: string) {
  const cells = Array.from({ length: 7 }, () => Array.from({ length: 8 }, () => ({ n: 0, reach: 0 })));
  for (const p of ps) {
    const d = new Date(p.posted_at);
    const local = new Date(d.getTime() + tzOffset(d, tz) * 60000);
    const wd = (local.getUTCDay() + 6) % 7, blk = Math.floor(local.getUTCHours() / 3);
    cells[wd]![blk]!.n++; cells[wd]![blk]!.reach += p.reach;
  }
  return cells.map((row) => row.map((c) => ({ n: c.n, avg: c.n ? c.reach / c.n : null })));
}
