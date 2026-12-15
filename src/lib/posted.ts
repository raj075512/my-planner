import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, at, dayKey, TZ } from "./time";
import type { PostType, Slot } from "./types";

export type Posted = { when: string; title: string; link: string | null; source: "instagram" | "planner" };

/** Everything posted for one account+type since `sinceIso`: synced Instagram posts plus items ticked Live by hand. */
export async function postedSince(sb: SupabaseClient, accountId: string, type: PostType, sinceIso: string) {
  const [{ data: media }, { data: items }] = await Promise.all([
    sb.from("ig_media").select("id, posted_at, caption, permalink, content_id").eq("account_id", accountId).eq("post_type", type).gte("posted_at", sinceIso),
    sb.from("content_items").select("id, title, posted_at, permalink, ig_media_id").eq("account_id", accountId).eq("post_type", type).eq("stage", "live").gte("posted_at", sinceIso),
  ]);
  const out: Posted[] = (media ?? []).map((m) => ({ when: m.posted_at, title: (m.caption ?? "").split("\n")[0]!.slice(0, 60) || "Instagram post", link: m.permalink, source: "instagram" }));
  const linked = new Set((media ?? []).map((m) => m.content_id).filter(Boolean));
  for (const it of items ?? []) if (!linked.has(it.id) && !it.ig_media_id) out.push({ when: it.posted_at!, title: it.title, link: it.permalink, source: "planner" });
  return out.sort((a, b) => a.when.localeCompare(b.when));
}

export type TrackerDay = { day: string; cells: { time: string; state: "posted" | "missed" | "later"; post?: Posted }[]; extra: Posted[] };

/** 7 days × slot times. A post counts for the nearest slot within 3 h. */
export function tracker(posts: Posted[], slots: Slot[], type: PostType, now = new Date(), tz = TZ): TrackerDay[] {
  const times = slots.filter((s) => s.post_type === type).map((s) => s.time_of_day.slice(0, 5)).sort();
  const today = dayKey(now, tz);
  const used = new Set<Posted>();
  const days: TrackerDay[] = [];
  for (let i = 6; i >= 0; i--) {
    const day = addDays(today, -i);
    const cells = times.map((time) => {
      const t = at(day, time, tz).getTime();
      const hit = posts.find((p) => !used.has(p) && Math.abs(new Date(p.when).getTime() - t) <= 3 * 3600e3);
      if (hit) { used.add(hit); return { time, state: "posted" as const, post: hit }; }
      return { time, state: t <= now.getTime() ? ("missed" as const) : ("later" as const) };
    });
    days.push({ day, cells, extra: [] });
  }
  for (const p of posts) if (!used.has(p)) days.find((d) => d.day === dayKey(new Date(p.when), tz))?.extra.push(p);
  return days;
}
