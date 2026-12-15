import { addDays, at, dayKey, TZ } from "./time";
import type { Item, PostType, Slot } from "./types";

export type PlannedSlot = { when: Date; day: string; time: string; post_type: PostType; account_id: string; item: Item | null };

/**
 * Fill upcoming slots in order. Items you have already scheduled in Instagram
 * keep their locked time (scheduled_for); everything else that isn't live
 * takes the next free slot of its type, in queue order.
 */
export function planSlots(slots: Slot[], items: Item[], days = 14, now = new Date(), tz = TZ): PlannedSlot[] {
  const today = dayKey(now, tz);
  const out: PlannedSlot[] = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(today, i);
    for (const s of slots) {
      const when = at(day, s.time_of_day, tz);
      if (when.getTime() < now.getTime() - 60 * 60 * 1000) continue; // keep the last hour visible
      out.push({ when, day, time: s.time_of_day.slice(0, 5), post_type: s.post_type, account_id: s.account_id, item: null });
    }
  }
  out.sort((a, b) => a.when.getTime() - b.when.getTime());

  const locked = items.filter((it) => it.stage === "scheduled" && it.scheduled_for);
  for (const it of locked) {
    const t = new Date(it.scheduled_for!).getTime();
    const slot = out.find((s) => !s.item && s.post_type === it.post_type && s.account_id === it.account_id && Math.abs(s.when.getTime() - t) < 60_000);
    if (slot) slot.item = it;
    else out.push({ when: new Date(t), day: dayKey(new Date(t), tz), time: "", post_type: it.post_type, account_id: it.account_id, item: it });
  }
  const queue = items
    .filter((it) => it.stage !== "live" && !(it.stage === "scheduled" && it.scheduled_for))
    .sort((a, b) => a.queue_position - b.queue_position || a.created_at.localeCompare(b.created_at));
  for (const it of queue) {
    if (it.stage !== "ready" && it.stage !== "scheduled") continue; // ideas don't take a slot yet
    const slot = out.find((s) => !s.item && s.post_type === it.post_type && s.account_id === it.account_id);
    if (slot) slot.item = it;
  }
  return out.sort((a, b) => a.when.getTime() - b.when.getTime());
}
