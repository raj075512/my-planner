import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Short-lived signed URLs for private files in the "content" bucket. */
export async function signAll(supabase: SupabaseClient, paths: (string | null | undefined)[], seconds = 3600) {
  const list = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (!list.length) return {} as Record<string, string>;
  const { data } = await supabase.storage.from("content").createSignedUrls(list, seconds);
  return Object.fromEntries((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path!, d.signedUrl as string])) as Record<string, string>;
}
