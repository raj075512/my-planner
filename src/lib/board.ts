import "server-only";
import { loadOptions, type base } from "./data";
import { planSlots, slotKey } from "./schedule";
import { signAll } from "./media";
import { addDays, at, dayKey, TZ } from "./time";
import type { Account, Item, PostType, Slot } from "./types";

type Sb = Awaited<ReturnType<typeof base>>["supabase"];

/** Something already posted: a planner item ticked Live, or a post found on Instagram. */
export type PostedInfo = { when: Date; link: string | null; title: string; thumb: string | null; item: Item | null };

export type Card = {
  acc: Account; when: Date; day: string;
  state: "posted" | "queued" | "empty" | "missed";
  item: Item | null;
  posted?: PostedInfo;
};

/**
 * Every slot of these accounts for one post type, from the start of today (India time) for `days` days.
 * A post counts for the nearest of that account's slots within 3 hours, so a posted slot keeps its place
 * on the board with a tick; queued posts fill the open slots that are still ahead.
 */
export async function loadBoard(supabase: Sb, accounts: Account[], type: PostType, days: number, now = new Date()) {
  const ids = accounts.map((a) => a.id);
  const today = dayKey(now, TZ);
  const lastDay = addDays(today, days - 1);
  const start = at(today, "00:00", TZ);
  const sinceIso = new Date(start.getTime() - 3 * 3600e3).toISOString();
  const [{ data: sRows }, { data: iRows }, { data: mRows }] = await Promise.all([
    supabase.from("schedule_slots").select("*").in("account_id", ids).eq("post_type", type).order("time_of_day"),
    supabase.from("content_items").select("*").in("account_id", ids).eq("post_type", type).order("queue_position"),
    supabase.from("ig_media").select("id, account_id, posted_at, permalink, thumbnail_url, caption, content_id").in("account_id", ids).eq("post_type", type).gte("posted_at", sinceIso),
  ]);
  const slots = (sRows ?? []) as Slot[];
  const items = (iRows ?? []) as Item[];
  const media = (mRows ?? []) as { id: string; account_id: string; posted_at: string; permalink: string | null; thumbnail_url: string | null; caption: string | null; content_id: string | null }[];
  const byId = new Map(items.map((i) => [i.id, i]));

  const cards: Card[] = [];
  const extra: (PostedInfo & { acc: Account })[] = [];
  for (const acc of accounts) {
    const mySlots = slots.filter((s) => s.account_id === acc.id);
    const myItems = items.filter((i) => i.account_id === acc.id);
    // Posted since the start of today: Instagram posts (with their planner item when linked) plus items ticked Live by hand.
    const linked = new Set(media.map((m) => m.content_id).filter(Boolean));
    const posts: PostedInfo[] = [
      ...media.filter((m) => m.account_id === acc.id).map((m) => {
        const it = m.content_id ? byId.get(m.content_id) ?? null : null;
        return { when: new Date(m.posted_at), link: m.permalink ?? it?.permalink ?? null, title: it?.title ?? ((m.caption ?? "").split("\n")[0]!.slice(0, 80) || "Instagram post"), thumb: m.thumbnail_url, item: it };
      }),
      ...myItems.filter((i) => i.stage === "live" && (i.posted_at ?? "") >= sinceIso && !linked.has(i.id) && !i.ig_media_id)
        .map((i) => ({ when: new Date(i.posted_at!), link: i.permalink, title: i.title, thumb: null, item: i })),
    ].sort((a, b) => a.when.getTime() - b.when.getTime());

    // Match each post to the nearest free slot within 3 h.
    const bare = planSlots(mySlots, [], days + 2, now, acc.timezone, { since: start });
    const done = new Map<string, PostedInfo>();
    for (const p of posts) {
      let best: (typeof bare)[number] | null = null;
      for (const s of bare) {
        const d = Math.abs(s.when.getTime() - p.when.getTime());
        if (d <= 3 * 3600e3 && !done.has(slotKey(acc.id, s.when)) && (!best || d < Math.abs(best.when.getTime() - p.when.getTime()))) best = s;
      }
      if (best) done.set(slotKey(acc.id, best.when), p);
      else if (dayKey(p.when, TZ) >= today) extra.push({ ...p, acc });
    }
    for (const s of planSlots(mySlots, myItems, days + 2, now, acc.timezone, { since: start, done: new Set(done.keys()) })) {
      const day = dayKey(s.when, TZ);
      if (day < today || day > lastDay) continue;
      const posted = done.get(slotKey(acc.id, s.when));
      cards.push({ acc, when: s.when, day, item: posted ? posted.item : s.item, posted,
        state: posted ? "posted" : s.item ? "queued" : s.past ? "missed" : "empty" });
    }
  }
  cards.sort((a, b) => a.when.getTime() - b.when.getTime() || a.acc.username.localeCompare(b.acc.username));

  const shownItems = cards.map((c) => c.item).filter((i): i is Item => Boolean(i));
  const opts = await loadOptions(supabase, shownItems.map((i) => i.id));
  const captions = Object.fromEntries(shownItems.map((it) => {
    const caps = opts.filter((o) => o.content_id === it.id && o.kind === "caption");
    return [it.id, (caps.find((o) => o.idx === (it.selected_caption ?? 1)) ?? caps[0])?.body ?? ""];
  })) as Record<string, string>;
  const urls = await signAll(supabase, shownItems.flatMap((i) => [...i.media_paths, i.cover_path]));
  const requested = items.filter((i) => i.stage === "requested");
  const spares = Object.fromEntries(accounts.map((a) => [a.id, items.filter((i) => i.account_id === a.id && i.stage === "spare").length])) as Record<string, number>;
  const postedRecent = items.filter((i) => i.stage === "live" && (i.posted_at ?? "") >= new Date(now.getTime() - 864e5).toISOString())
    .sort((a, b) => (b.posted_at ?? "").localeCompare(a.posted_at ?? ""));
  return { cards, extra, captions, urls, requested, spares, postedRecent, today };
}
