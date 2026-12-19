import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { tokenEnvName, tokenFor } from "./instagram";

const GRAPH = "https://graph.facebook.com/v23.0";

async function ig(token: string, method: "GET" | "POST", path: string, params: Record<string, string>) {
  const qs = new URLSearchParams(params);
  const res = await fetch(method === "GET" ? `${GRAPH}/${path}?${qs}` : `${GRAPH}/${path}`, {
    method,
    headers: { Authorization: `OAuth ${token}`, ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
    body: method === "POST" ? qs : undefined,
    cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    const e = body.error ?? {};
    throw new Error(e.error_user_msg || e.message || `Instagram HTTP ${res.status}`);
  }
  return body;
}

type Ctx = { token: string; igUser: string };

export async function contextFor(sb: SupabaseClient, accountId: string): Promise<Ctx> {
  const { data: acc } = await sb.from("accounts").select("username, ig_user_id").eq("id", accountId).single();
  if (!acc?.ig_user_id) throw new Error("This account has no Instagram user ID (Settings).");
  const token = tokenFor(acc.username);
  if (!token) throw new Error(`No token: set ${tokenEnvName(acc.username)} in Netlify, then redeploy.`);
  return { token, igUser: acc.ig_user_id };
}

/** Creates the Instagram container(s). Returns the container id to poll and publish. */
export async function createContainer(c: Ctx, input: { kind: "carousel" | "video"; urls: string[]; caption: string; ai: boolean }) {
  const ai: Record<string, string> = input.ai ? { is_ai_generated: "true" } : {};
  if (input.kind === "video") {
    const r = await ig(c.token, "POST", `${c.igUser}/media`, { media_type: "REELS", video_url: input.urls[0]!, caption: input.caption, share_to_feed: "true", ...ai });
    return r.id as string;
  }
  if (input.urls.length < 2 || input.urls.length > 20) throw new Error("A carousel needs 2 to 20 slides.");
  const children: string[] = [];
  for (const url of input.urls) {
    const r = await ig(c.token, "POST", `${c.igUser}/media`, { image_url: url, is_carousel_item: "true" });
    children.push(r.id);
  }
  const r = await ig(c.token, "POST", `${c.igUser}/media`, { media_type: "CAROUSEL", children: children.join(","), caption: input.caption, ...ai });
  return r.id as string;
}

export async function containerStatus(c: Ctx, containerId: string) {
  const r = await ig(c.token, "GET", containerId, { fields: "status_code,status" });
  return { code: r.status_code as "IN_PROGRESS" | "FINISHED" | "ERROR" | "EXPIRED" | "PUBLISHED", detail: (r.status as string | undefined) ?? "" };
}

export async function publishContainer(c: Ctx, containerId: string) {
  const r = await ig(c.token, "POST", `${c.igUser}/media_publish`, { creation_id: containerId });
  const mediaId = r.id as string;
  const m = await ig(c.token, "GET", mediaId, { fields: "permalink,timestamp" }).catch(() => ({}));
  return { mediaId, permalink: (m as { permalink?: string }).permalink ?? null, timestamp: (m as { timestamp?: string }).timestamp ?? new Date().toISOString() };
}
