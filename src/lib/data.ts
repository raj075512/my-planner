import "server-only";
import { requireOwner } from "./auth";
import type { Account, Item, Option, PostType, Slot } from "./types";
import { POST_TYPES } from "./types";
import { planSlots } from "./schedule";

export type Search = { [k: string]: string | string[] | undefined };
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Shared loader: the owner check, the accounts, and which account/type is selected. */
export async function base(sp: Search) {
  const { supabase, user } = await requireOwner();
  const { data: accounts } = await supabase.from("accounts").select("*").order("created_at").order("username");
  const accs = (accounts ?? []) as Account[];
  const lang = one(sp.lang);
  const filtered = lang ? accs.filter((a) => a.language === lang) : accs;
  const account = filtered.find((a) => a.id === one(sp.account)) ?? filtered[0] ?? null;
  const t = one(sp.type) as PostType | undefined;
  const type: PostType = t && POST_TYPES.includes(t) ? t : "reel";
  return { supabase, user, accounts: accs, account, type, lang: lang ?? null };
}

export async function loadPlan(supabase: Awaited<ReturnType<typeof base>>["supabase"], accountId: string) {
  const [{ data: slots }, { data: items }] = await Promise.all([
    supabase.from("schedule_slots").select("*").eq("account_id", accountId).order("time_of_day"),
    supabase.from("content_items").select("*").eq("account_id", accountId).order("queue_position"),
  ]);
  return { slots: (slots ?? []) as Slot[], items: (items ?? []) as Item[] };
}

/** This post's planned slot (the next 30 days), or null when it isn't in one. */
export async function slotOf(supabase: Awaited<ReturnType<typeof base>>["supabase"], it: Item, tz: string) {
  const { slots, items } = await loadPlan(supabase, it.account_id);
  return planSlots(slots.filter((s) => s.post_type === it.post_type), items.filter((x) => x.post_type === it.post_type), 30, new Date(), tz)
    .find((p) => p.item?.id === it.id) ?? null;
}

export async function loadOptions(supabase: Awaited<ReturnType<typeof base>>["supabase"], ids: string[]) {
  if (!ids.length) return [] as Option[];
  const { data } = await supabase.from("content_options").select("*").in("content_id", ids).order("idx");
  return (data ?? []) as Option[];
}

/** Query-string helper that keeps account/type/lang while changing one key. */
export function qs(cur: { account?: string | null; type?: string | null; lang?: string | null }, patch: Record<string, string | null | undefined>) {
  const p = new URLSearchParams();
  const merged = { account: cur.account ?? null, type: cur.type ?? null, lang: cur.lang ?? null, ...patch };
  for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : "";
}
