import { addDays, at, dayKey, TZ } from "./time";
import type { Item, PostType, Slot } from "./types";

export type PlannedSlot = { when: Date; day: string; time: string; post_type: PostType; account_id: string; item: Item | null; past?: boolean };

/** Key of one slot occurrence, used to mark slots already posted. */
export const slotKey = (accountId: string, when: Date) => `${accountId}|${when.getTime()}`;

/**
 * Fill upcoming slots in order. Items you have already scheduled in Instagram
 * keep their locked time (scheduled_for); everything else that isn't live
 * takes the next free slot of its type, in queue order.
 * opt.since: also list earlier slots from this time (marked past: they never get a queued item).
 * opt.done: slots already posted (slotKey); they don't get a queued item either.
 */
export function planSlots(slots: Slot[], items: Item[], days = 14, now = new Date(), tz = TZ, opt: { since?: Date; done?: Set<string> } = {}): PlannedSlot[] {
  const cutoff = now.getTime() - 60 * 60 * 1000; // keep the last hour visible
  const since = Math.min(opt.since?.getTime() ?? cutoff, cutoff);
  const first = dayKey(new Date(since), tz);
  const today = dayKey(now, tz);
  const out: PlannedSlot[] = [];
  for (let day = first; day <= addDays(today, days - 1); day = addDays(day, 1)) {
    for (const s of slots) {
      const when = at(day, s.time_of_day, tz);
      if (when.getTime() < since) continue;
      out.push({ when, day, time: s.time_of_day.slice(0, 5), post_type: s.post_type, account_id: s.account_id, item: null, past: when.getTime() < cutoff });
    }
  }
  out.sort((a, b) => a.when.getTime() - b.when.getTime());

  const locked = items.filter((it) => it.stage === "scheduled" && it.scheduled_for);
  for (const it of locked) {
    const t = new Date(it.scheduled_for!).getTime();
    const slot = out.find((s) => !s.item && s.post_type === it.post_type && s.account_id === it.account_id && Math.abs(s.when.getTime() - t) < 60_000);
    if (slot) slot.item = it;
    else if (t >= since) out.push({ when: new Date(t), day: dayKey(new Date(t), tz), time: "", post_type: it.post_type, account_id: it.account_id, item: it, past: t < cutoff });
  }
  const queue = items
    .filter((it) => it.stage !== "live" && !(it.stage === "scheduled" && it.scheduled_for))
    .sort((a, b) => a.queue_position - b.queue_position || a.created_at.localeCompare(b.created_at));
  for (const it of queue) {
    if (it.stage !== "ready" && it.stage !== "scheduled") continue; // ideas don't take a slot yet
    const slot = out.find((s) => !s.item && !s.past && !opt.done?.has(slotKey(s.account_id, s.when)) && s.post_type === it.post_type && s.account_id === it.account_id);
    if (slot) slot.item = it;
  }
  return out.sort((a, b) => a.when.getTime() - b.when.getTime());
}
