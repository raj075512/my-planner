import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, dayKey } from "./time";
import type { PostType } from "./types";

const GRAPH = "https://graph.facebook.com/v23.0";

class IgError extends Error {}

async function call(token: string, path: string, params: Record<string, string> = {}) {
  const url = `${GRAPH}/${path}?${new URLSearchParams(params)}`;
  const res = await fetch(url, { headers: { Authorization: `OAuth ${token}` }, cache: "no-store" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    const e = body.error ?? {};
    const msg = e.error_subcode === 5258005 ? "Instagram API access is blocked for this app (Meta subcode 5258005)" : (e.message ?? `HTTP ${res.status}`);
    throw new IgError(msg);
  }
  return body;
}

function typeOf(m: { media_product_type?: string; media_type?: string }): PostType {
  if (m.media_type === "CAROUSEL_ALBUM") return "carousel";
  return "reel";
}

const POS = /(love|great|amazing|helpful|thank|awesome|nice|cool|wow|perfect|useful|🔥|😍|🙌|❤️|👏|💯)/i;
const NEG = /(scam|fake|bad|worst|hate|doesn'?t work|not working|wrong|useless|terrible|broken)/i;
const ASK = /(\?|^(how|what|where|when|which|does|do|can|is|are|price|link)\b)/i;

/** Env var that holds an account's token, e.g. pocketcalorie.uk -> IG_TOKEN_UK. Set in Netlify, never in the database. */
export function tokenEnvName(username: string) {
  const suffix = (username.split(".").pop() || username).toUpperCase().replace(/[^A-Z0-9]/g, "_");
  return `IG_TOKEN_${suffix}`;
}
export function tokenFor(username: string) {
  return process.env[tokenEnvName(username)]?.trim() || null;
}

export function classify(text: string) {
  const sentiment = NEG.test(text) ? "negative" : POS.test(text) ? "positive" : "neutral";
  return { sentiment, needs_reply: ASK.test(text.trim()) || sentiment === "negative" };
}

/** First 60 characters of a caption, whitespace collapsed, so a caption pasted into Instagram matches the planner's. */
export const capKey = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, 60).toLowerCase();

/**
 * Quick check (every 15 minutes): read the account's latest posts and tick Live every planner item whose
 * caption (or Instagram id) matches. No insights or comments, so it stays fast and light on the API.
 */
export async function checkPosted(sb: SupabaseClient, accountId: string) {
  const { data: acc } = await sb.from("accounts").select("id, ig_user_id, username").eq("id", accountId).single();
  const token = acc ? tokenFor(acc.username) : null;
  if (!acc?.ig_user_id || !token) return { ticked: 0, skipped: "no Instagram user ID or token" };
  const media = await call(token, `${acc.ig_user_id}/media`, { fields: "id,caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp", limit: "15" });
  const { data: items } = await sb.from("content_items").select("id, post_type, selected_caption, ig_media_id, stage").eq("account_id", accountId).neq("stage", "live");
  const ids = (items ?? []).map((i) => i.id);
  const { data: caps } = ids.length ? await sb.from("content_options").select("content_id, idx, body").eq("kind", "caption").in("content_id", ids) : { data: [] };
  const keyOf = (id: string, idx: number | null) => capKey(caps?.find((c) => c.content_id === id && c.idx === (idx ?? 1))?.body);
  const ticked: string[] = [];
  for (const m of media.data ?? []) {
    const head = capKey(m.caption);
    const match = (items ?? []).find((it) => !ticked.includes(it.id) && (it.ig_media_id === m.id || (head && keyOf(it.id, it.selected_caption) === head)));
    if (!match) continue;
    await sb.from("ig_media").upsert({
      id: m.id, account_id: accountId, post_type: match.post_type, media_type: m.media_type, media_product_type: m.media_product_type,
      caption: m.caption, permalink: m.permalink, thumbnail_url: m.thumbnail_url ?? m.media_url, posted_at: m.timestamp, content_id: match.id, updated_at: new Date().toISOString(),
    });
    await sb.from("content_items").update({ ig_media_id: m.id, permalink: m.permalink, posted_at: m.timestamp, stage: "live" }).eq("id", match.id);
    ticked.push(match.id);
  }
  return { ticked: ticked.length };
}

/** Pull the last 30 days of posts, their insights and comments, plus daily account reach. */
export async function syncAccount(sb: SupabaseClient, accountId: string) {
  const { data: acc } = await sb.from("accounts").select("id, ig_user_id, username").eq("id", accountId).single();
  const envName = tokenEnvName(acc?.username ?? "");
  const envToken = acc ? tokenFor(acc.username) : null;
  const run = await sb.from("sync_runs").insert({ account_id: accountId }).select("id").single();
  const finish = async (ok: boolean, detail: string) => {
    await sb.from("sync_runs").update({ finished_at: new Date().toISOString(), ok, detail }).eq("id", run.data?.id);
    await sb.from("accounts").update({ last_synced_at: new Date().toISOString(), last_sync_error: ok ? null : detail }).eq("id", accountId);
  };
  try {
    if (!acc?.ig_user_id) throw new IgError("No Instagram user ID set for this account");
    if (!envToken) throw new IgError(`No token: set ${envName} in Netlify → Site configuration → Environment variables, then redeploy`);
    const token = envToken, ig = acc.ig_user_id;
    const today = dayKey(new Date());

    // Daily account reach (time series) + today's follower count.
    const since = Math.floor(new Date(`${addDays(today, -29)}T00:00:00Z`).getTime() / 1000);
    const until = Math.floor(Date.now() / 1000);
    const reach = await call(token, `${ig}/insights`, { metric: "reach", period: "day", since: String(since), until: String(until) });
    const rows: Record<string, { account_id: string; day: string; reach?: number; follower_count?: number }> = {};
    for (const v of reach.data?.[0]?.values ?? []) {
      const day = String(v.end_time).slice(0, 10);
      rows[day] = { account_id: accountId, day, reach: v.value };
    }
    const prof = await call(token, ig, { fields: "followers_count,username" });
    rows[today] = { ...(rows[today] ?? { account_id: accountId, day: today }), follower_count: prof.followers_count };
    if (Object.keys(rows).length) await sb.from("account_insights").upsert(Object.values(rows));

    // Posts from the last 30 days.
    const media = await call(token, `${ig}/media`, { fields: "id,caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp", limit: "50" });
    const cutoff = Date.now() - 30 * 864e5;
    const recent = (media.data ?? []).filter((m: { timestamp: string }) => new Date(m.timestamp).getTime() >= cutoff);

    const { data: items } = await sb.from("content_items").select("id, post_type, selected_caption, ig_media_id").eq("account_id", accountId);
    const { data: caps } = await sb.from("content_options").select("content_id, idx, body").eq("kind", "caption");
    const capOf = (id: string, idx: number | null) => capKey(caps?.find((c) => c.content_id === id && c.idx === (idx ?? 1))?.body);

    let posts = 0, comments = 0;
    for (const m of recent) {
      const head = capKey(m.caption);
      const match = items?.find((it) => it.ig_media_id === m.id) ?? (head ? items?.find((it) => capOf(it.id, it.selected_caption) === head) : undefined);
      await sb.from("ig_media").upsert({
        id: m.id, account_id: accountId, post_type: match?.post_type ?? typeOf(m), media_type: m.media_type,
        media_product_type: m.media_product_type, caption: m.caption, permalink: m.permalink,
        thumbnail_url: m.thumbnail_url ?? m.media_url, posted_at: m.timestamp, content_id: match?.id ?? null, updated_at: new Date().toISOString(),
      });
      if (match && !match.ig_media_id) {
        await sb.from("content_items").update({ ig_media_id: m.id, permalink: m.permalink, posted_at: m.timestamp, stage: "live" }).eq("id", match.id);
      }
      const isReel = m.media_product_type === "REELS";
      const metrics = ["reach", "views", "likes", "comments", "shares", "saved", "total_interactions"]
        .concat(isReel ? ["ig_reels_avg_watch_time", "ig_reels_video_view_total_time"] : []);
      const ins = await call(token, `${m.id}/insights`, { metric: metrics.join(",") }).catch(() => ({ data: [] }));
      const val = (n: string) => ins.data?.find((d: { name: string }) => d.name === n)?.values?.[0]?.value ?? null;
      await sb.from("media_insights").upsert({
        media_id: m.id, day: today, reach: val("reach"), views: val("views"), likes: val("likes"), comments: val("comments"),
        shares: val("shares"), saves: val("saved"), total_interactions: val("total_interactions"),
        avg_watch_time_ms: val("ig_reels_avg_watch_time"), total_watch_time_ms: val("ig_reels_video_view_total_time"),
      });
      const cm = await call(token, `${m.id}/comments`, { fields: "id,text,username,timestamp,like_count", limit: "50" }).catch(() => ({ data: [] }));
      for (const c of cm.data ?? []) {
        const k = classify(c.text ?? "");
        await sb.from("ig_comments").upsert({ id: c.id, media_id: m.id, account_id: accountId, username: c.username, body: c.text, commented_at: c.timestamp, like_count: c.like_count ?? 0, sentiment: k.sentiment, needs_reply: k.needs_reply }, { onConflict: "id", ignoreDuplicates: false });
        comments++;
      }
      posts++;
    }
    const detail = `${posts} posts, ${comments} comments`;
    await finish(true, detail);
    return { ok: true, detail };
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    await finish(false, detail);
    return { ok: false, detail };
  }
}
