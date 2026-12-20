"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { admin } from "@/lib/supabase/server";
import { syncAccount, checkPosted } from "@/lib/instagram";
import { containerStatus, contextFor, createCarousel, createChild, createReel, publishContainer } from "@/lib/publish";
import { POST_TYPES, STAGES, TYPE_ONE, type PostType, type Stage } from "@/lib/types";
import { accountLabel } from "@/lib/lang";

const done = () => revalidatePath("/", "layout");

export async function setStage(id: string, stage: Stage) {
  if (!STAGES.includes(stage)) throw new Error("bad stage");
  const { supabase } = await requireOwner();
  const patch: Record<string, unknown> = { stage };
  if (stage !== "scheduled" && stage !== "live") patch.scheduled_for = null;
  if (stage === "live") patch.posted_at = new Date().toISOString();
  if (stage !== "live") patch.posted_at = null;
  await supabase.from("content_items").update(patch).eq("id", id);
  done();
}

/** "I scheduled it in Instagram for this slot" — locks the time. */
export async function markScheduled(id: string, whenIso: string | null) {
  const { supabase } = await requireOwner();
  await supabase.from("content_items").update({ stage: "scheduled", scheduled_for: whenIso }).eq("id", id);
  done();
}

export async function setSong(id: string, on: boolean) {
  const { supabase } = await requireOwner();
  await supabase.from("content_items").update({ song_added: on }).eq("id", id);
  done();
}

export async function chooseOption(id: string, kind: "hook" | "caption", idx: number) {
  if (idx < 1 || idx > 5) throw new Error("bad option");
  const { supabase } = await requireOwner();
  await supabase.from("content_items").update(kind === "hook" ? { selected_hook: idx } : { selected_caption: idx }).eq("id", id);
  done();
}

export async function saveOptions(id: string, kind: "hook" | "caption", bodies: string[]) {
  const { supabase } = await requireOwner();
  const rows = bodies.slice(0, 5).map((b, i) => ({ content_id: id, kind, idx: i + 1, body: b.trim() })).filter((r) => r.body);
  await supabase.from("content_options").delete().eq("content_id", id).eq("kind", kind).gt("idx", rows.length);
  if (rows.length) await supabase.from("content_options").upsert(rows, { onConflict: "content_id,kind,idx" });
  done();
}

export async function setHookMedia(optionId: string, path: string | null) {
  const { supabase } = await requireOwner();
  await supabase.from("content_options").update({ media_path: path }).eq("id", optionId);
  done();
}

export async function updateItem(id: string, patch: { title?: string; notes?: string; media_paths?: string[]; cover_path?: string | null }) {
  const { supabase } = await requireOwner();
  await supabase.from("content_items").update(patch).eq("id", id);
  done();
}

export async function createItem(input: { account_id: string; post_type: PostType; title: string; stage: Stage; media_paths: string[]; hooks: string[]; captions: string[] }) {
  if (!POST_TYPES.includes(input.post_type) || !STAGES.includes(input.stage)) throw new Error("bad input");
  const { supabase } = await requireOwner();
  const { data: last } = await supabase.from("content_items").select("queue_position").eq("account_id", input.account_id)
    .eq("post_type", input.post_type).order("queue_position", { ascending: false }).limit(1).maybeSingle();
  const hooks = input.hooks.map((s) => s.trim()).filter(Boolean).slice(0, 5);
  const caps = input.captions.map((s) => s.trim()).filter(Boolean).slice(0, 5);
  const { data, error } = await supabase.from("content_items").insert({
    account_id: input.account_id, post_type: input.post_type, title: input.title.trim() || "Untitled", stage: input.stage,
    media_paths: input.media_paths, queue_position: (last?.queue_position ?? 0) + 1,
    selected_hook: hooks.length ? 1 : null, selected_caption: caps.length ? 1 : null,
  }).select("id").single();
  if (error || !data) throw new Error(error?.message ?? "could not save");
  const opts = [
    ...hooks.map((body, i) => ({ content_id: data.id, kind: "hook", idx: i + 1, body })),
    ...caps.map((body, i) => ({ content_id: data.id, kind: "caption", idx: i + 1, body })),
  ];
  if (opts.length) await supabase.from("content_options").insert(opts);
  done();
  return data.id as string;
}

type Sb = Awaited<ReturnType<typeof requireOwner>>["supabase"];

/** Deletes a post and every file it has: media, cover, song, hook videos and the Instagram-ready copies in <account>/<id>/. */
async function removePost(supabase: Sb, id: string) {
  const { data: it } = await supabase.from("content_items").select("account_id, media_paths, cover_path, song_path").eq("id", id).maybeSingle();
  if (!it) return null;
  const { data: opts } = await supabase.from("content_options").select("media_path").eq("content_id", id);
  const files = new Set([...(it.media_paths ?? []), it.cover_path, it.song_path, ...(opts ?? []).map((o) => o.media_path)].filter(Boolean) as string[]);
  const bucket = supabase.storage.from("content");
  const walk = async (dir: string, depth: number): Promise<void> => {
    const { data } = await bucket.list(dir, { limit: 1000 });
    for (const f of data ?? []) {
      if (f.id) files.add(`${dir}/${f.name}`);          // a file
      else if (depth < 2) await walk(`${dir}/${f.name}`, depth + 1); // a folder (ig/, hooks/)
    }
  };
  await walk(`${it.account_id}/${id}`, 0);
  // Keep any file another post still uses (e.g. a slideshow whose cover is its carousel's first slide).
  const all = [...files];
  const none = { data: [] as never[] };
  const [{ data: m }, { data: c }, { data: s }, { data: o }] = !all.length ? [none, none, none, none] : await Promise.all([
    supabase.from("content_items").select("media_paths").neq("id", id).overlaps("media_paths", all),
    supabase.from("content_items").select("cover_path").neq("id", id).in("cover_path", all),
    supabase.from("content_items").select("song_path").neq("id", id).in("song_path", all),
    supabase.from("content_options").select("media_path").neq("content_id", id).in("media_path", all),
  ]);
  const shared = new Set([...(m ?? []).flatMap((r) => r.media_paths ?? []), ...(c ?? []).map((r) => r.cover_path), ...(s ?? []).map((r) => r.song_path), ...(o ?? []).map((r) => r.media_path)]);
  const list = all.filter((f) => !shared.has(f));
  for (let i = 0; i < list.length; i += 100) await bucket.remove(list.slice(i, i + 100));
  const { error } = await supabase.from("content_items").delete().eq("id", id);
  if (error) throw new Error(error.message);
  return it.account_id as string;
}

export async function deleteItem(id: string) {
  const { supabase } = await requireOwner();
  const accountId = await removePost(supabase, id);
  done();
  redirect(accountId ? `/planner?account=${accountId}` : "/planner");
}

/** Delete from the planner list: stays on the page. */
export async function deletePost(id: string) {
  const { supabase } = await requireOwner();
  await removePost(supabase, id);
  done();
}

/**
 * "Make one": puts a new post of this type in the queue. The daily run keeps one spare per account and type,
 * so this is instant while a spare is there; otherwise it leaves a request that the next daily run makes first.
 */


/** No spare left: save a request that the next daily run makes first. */
async function askForOne(supabase: Sb, accountId: string, postType: PostType, pos: number) {
  const { data: acc } = await supabase.from("accounts").select("username, language").eq("id", accountId).single();
  const title = `${accountLabel(acc?.username ?? "", acc?.language ?? "en")} ${TYPE_ONE[postType].toLowerCase()} · being made`;
  const { error } = await supabase.from("content_items").insert({
    account_id: accountId, post_type: postType, stage: "requested", title, queue_position: pos,
    notes: `[make-request ${new Date().toISOString()}] Asked for with Make new. The next daily run makes it and puts it in the queue.`,
  });
  if (error) throw new Error(error.message);
  return title;
}

async function takeSpare(supabase: Sb, accountId: string, postType: PostType, pos: number) {
  const { data: spare } = await supabase.from("content_items").select("id, title").eq("account_id", accountId)
    .eq("post_type", postType).eq("stage", "spare").order("created_at").limit(1).maybeSingle();
  if (!spare) return null;
  const { error } = await supabase.from("content_items").update({ stage: "ready", queue_position: pos }).eq("id", spare.id).eq("stage", "spare");
  if (error) throw new Error(error.message);
  return spare.title as string;
}

export async function makeOne(accountId: string, postType: PostType): Promise<{ made: "spare" | "requested"; title: string }> {
  if (!POST_TYPES.includes(postType)) throw new Error("bad type");
  const { supabase } = await requireOwner();
  const { data: last } = await supabase.from("content_items").select("queue_position").eq("account_id", accountId)
    .eq("post_type", postType).order("queue_position", { ascending: false }).limit(1).maybeSingle();
  const pos = (last?.queue_position ?? 0) + 1;
  const spare = await takeSpare(supabase, accountId, postType, pos);
  const title = spare ?? await askForOne(supabase, accountId, postType, pos);
  done();
  return { made: spare ? "spare" : "requested", title };
}

/** Make new on a post: a new one takes its place in the same slot, and this one is deleted with its files. */
export async function replacePost(id: string): Promise<{ made: "spare" | "requested"; title: string }> {
  const { supabase } = await requireOwner();
  const { data: it } = await supabase.from("content_items").select("account_id, post_type, queue_position").eq("id", id).maybeSingle();
  if (!it) throw new Error("That post is already gone. Reload the page.");
  const spare = await takeSpare(supabase, it.account_id, it.post_type as PostType, it.queue_position);
  await removePost(supabase, id);
  const title = spare ?? await askForOne(supabase, it.account_id, it.post_type as PostType, it.queue_position);
  done();
  return { made: spare ? "spare" : "requested", title };
}

/** The post's one caption (the selected one, else number 1). */
export async function saveCaption(id: string, body: string) {
  const { supabase } = await requireOwner();
  const { data: it } = await supabase.from("content_items").select("selected_caption").eq("id", id).single();
  const idx = it?.selected_caption ?? 1;
  const text = body.trim().slice(0, 2200);
  if (text) await supabase.from("content_options").upsert({ content_id: id, kind: "caption", idx, body: text }, { onConflict: "content_id,kind,idx" });
  else await supabase.from("content_options").delete().eq("content_id", id).eq("kind", "caption").eq("idx", idx);
  await supabase.from("content_items").update({ selected_caption: text ? idx : null }).eq("id", id);
  done();
}

export async function moveItem(id: string, dir: -1 | 1) {
  const { supabase } = await requireOwner();
  const { data: it } = await supabase.from("content_items").select("*").eq("id", id).single();
  if (!it) return;
  const { data: list } = await supabase.from("content_items").select("id, queue_position").eq("account_id", it.account_id)
    .eq("post_type", it.post_type).neq("stage", "live").order("queue_position");
  const arr = list ?? [];
  const i = arr.findIndex((x) => x.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= arr.length) return;
  const reordered = [...arr];
  [reordered[i], reordered[j]] = [reordered[j]!, reordered[i]!];
  await Promise.all(reordered.map((x, k) => supabase.from("content_items").update({ queue_position: k + 1 }).eq("id", x.id)));
  done();
}

export async function saveAccount(form: FormData) {
  const { supabase } = await requireOwner();
  const id = String(form.get("id") ?? "");
  const row = {
    username: String(form.get("username") ?? "").replace(/^@/, "").trim(),
    display_name: String(form.get("display_name") ?? "").trim() || null,
    ig_user_id: String(form.get("ig_user_id") ?? "").trim() || null,
    language: String(form.get("language") ?? "en").trim().toLowerCase() || "en",
    timezone: String(form.get("timezone") ?? "Asia/Kolkata").trim() || "Asia/Kolkata",
    active: form.get("active") !== null,
  };
  if (!row.username) throw new Error("username required");
  try { new Intl.DateTimeFormat("en", { timeZone: row.timezone }); } catch { throw new Error("unknown timezone"); }
  let accountId = id;
  if (id) await supabase.from("accounts").update(row).eq("id", id);
  else {
    const { data } = await supabase.from("accounts").insert(row).select("id").single();
    accountId = data!.id;
    await supabase.from("schedule_slots").insert([
      ["reel", "07:00"], ["reel", "15:00"], ["reel", "23:00"], ["carousel", "11:00"], ["carousel", "19:00"], ["slideshow", "13:00"], ["slideshow", "21:00"],
    ].map(([post_type, time_of_day]) => ({ account_id: accountId, post_type, time_of_day })));
  }
  done();
}

export async function saveSlots(accountId: string, type: PostType, times: string[]) {
  const { supabase } = await requireOwner();
  const clean = [...new Set(times.map((t) => t.slice(0, 5)).filter((t) => /^\d\d:\d\d$/.test(t)))].sort();
  await supabase.from("schedule_slots").delete().eq("account_id", accountId).eq("post_type", type);
  if (clean.length) await supabase.from("schedule_slots").insert(clean.map((t) => ({ account_id: accountId, post_type: type, time_of_day: t })));
  done();
}

/** "Check Instagram now" on the planner: tick Live whatever this account has posted. */
export async function checkPostedNow(accountId: string) {
  await requireOwner();
  const r = await checkPosted(admin(), accountId).catch((e) => ({ ticked: 0, skipped: e instanceof Error ? e.message : String(e) }));
  done();
  return r;
}

export async function syncNow(accountId: string) {
  await requireOwner();
  const r = await syncAccount(admin(), accountId);
  done();
  return r;
}

export async function setReplied(commentId: string, replied: boolean) {
  const { supabase } = await requireOwner();
  await supabase.from("ig_comments").update({ replied }).eq("id", commentId);
  done();
}

export async function signOut() {
  const { supabase } = await requireOwner();
  await supabase.auth.signOut();
  redirect("/login");
}

/* ── Song preview ─────────────────────────────────── */

export async function saveSong(id: string, patch: { song_path?: string | null; song_title?: string | null; song_start?: number }) {
  const { supabase } = await requireOwner();
  const row: Record<string, unknown> = {};
  if (patch.song_path !== undefined) row.song_path = patch.song_path;
  if (patch.song_title !== undefined) row.song_title = patch.song_title?.slice(0, 120) || null;
  if (patch.song_start !== undefined) row.song_start = Math.max(0, Math.min(3600, Number(patch.song_start) || 0));
  if (patch.song_path === null) Object.assign(row, { song_title: null, song_start: 0 });
  await supabase.from("content_items").update(row).eq("id", id);
  done();
}

export async function setAiLabel(id: string, on: boolean) {
  const { supabase } = await requireOwner();
  await supabase.from("content_items").update({ ai_label: on }).eq("id", id);
  done();
}

/* ── Post straight to Instagram ───────────────────── */

type PublishResult = { status: "processing" | "published" | "error"; error?: string; permalink?: string | null };

/** Loads and checks the post before any Instagram call. */
async function publishable(id: string) {
  const { supabase } = await requireOwner();
  const { data: it } = await supabase.from("content_items").select("id, account_id, stage, selected_caption, ai_label, publish_status").eq("id", id).single();
  if (!it) throw new Error("Post not found");
  if (it.stage === "live" || it.publish_status === "published") throw new Error("Already posted");
  return { supabase, it, prefix: `${it.account_id}/${it.id}/ig/` };
}

async function failed(id: string, e: unknown): Promise<PublishResult> {
  const error = e instanceof Error ? e.message : String(e);
  const { supabase } = await requireOwner();
  await supabase.from("content_items").update({ publish_status: "error", publish_error: error }).eq("id", id);
  done();
  return { status: "error", error };
}

/** Step 1 (carousels): send ONE prepared 4:5 slide to Instagram. Returns its container id. */
export async function publishSlide(id: string, path: string): Promise<{ child?: string; error?: string }> {
  try {
    const { supabase, it, prefix } = await publishable(id);
    if (!path.startsWith(prefix) || !path.endsWith(".jpg")) throw new Error("Prepared slide is missing");
    const ctx = await contextFor(supabase, it.account_id);
    const { data: signed } = await supabase.storage.from("content").createSignedUrl(path, 6 * 3600);
    if (!signed?.signedUrl) throw new Error("Could not sign the slide");
    return { child: await createChild(ctx, signed.signedUrl) };
  } catch (e) {
    return { error: (await failed(id, e)).error };
  }
}

/** Step 2: create the post container (carousel from its slides, or a Reel from the prepared video) with the selected caption. */
export async function publishCreate(id: string, input: { children?: string[]; video?: string }): Promise<PublishResult> {
  try {
    const { supabase, it, prefix } = await publishable(id);
    const { data: cap } = await supabase.from("content_options").select("body").eq("content_id", id).eq("kind", "caption").eq("idx", it.selected_caption ?? 1).maybeSingle();
    if (!cap?.body) throw new Error("Pick a caption first");
    const ctx = await contextFor(supabase, it.account_id);
    const ai = it.ai_label !== false;
    let container: string;
    if (input.video) {
      if (!input.video.startsWith(prefix) || !input.video.endsWith(".mp4")) throw new Error("Prepared video is missing");
      const { data: signed } = await supabase.storage.from("content").createSignedUrl(input.video, 6 * 3600);
      if (!signed?.signedUrl) throw new Error("Could not sign the video");
      container = await createReel(ctx, signed.signedUrl, cap.body, ai);
    } else {
      const children = input.children ?? [];
      if (children.some((c) => !/^\d+$/.test(c))) throw new Error("Bad slide container");
      container = await createCarousel(ctx, children, cap.body, ai);
    }
    await supabase.from("content_items").update({ ig_container_id: container, publish_status: "processing", publish_error: null }).eq("id", id);
    done();
    return { status: "processing" };
  } catch (e) {
    return failed(id, e);
  }
}

/** Called every few seconds by the page until Instagram has processed the media, then publishes it. */
export async function publishCheck(id: string): Promise<PublishResult> {
  const { supabase } = await requireOwner();
  const { data: it } = await supabase.from("content_items").select("id, account_id, ig_container_id, publish_status, permalink").eq("id", id).single();
  if (!it?.ig_container_id) return { status: "error", error: "Nothing is being posted" };
  if (it.publish_status === "published") return { status: "published", permalink: it.permalink };
  try {
    const ctx = await contextFor(supabase, it.account_id);
    const st = await containerStatus(ctx, it.ig_container_id);
    if (st.code === "IN_PROGRESS") return { status: "processing" };
    if (st.code === "ERROR" || st.code === "EXPIRED") throw new Error(`Instagram could not process it (${st.code}${st.detail ? `: ${st.detail}` : ""})`);
    // Claim the publish so two polls can't post twice.
    const { data: claimed } = await supabase.from("content_items").update({ publish_status: "published" }).eq("id", id).eq("publish_status", "processing").select("id");
    if (!claimed?.length) return { status: "processing" };
    const pub = await publishContainer(ctx, it.ig_container_id);
    await supabase.from("content_items").update({
      stage: "live", posted_at: pub.timestamp, ig_media_id: pub.mediaId, permalink: pub.permalink, publish_error: null,
    }).eq("id", id);
    done();
    return { status: "published", permalink: pub.permalink };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    await supabase.from("content_items").update({ publish_status: "error", publish_error: error }).eq("id", id);
    done();
    return { status: "error", error };
  }
}

/** Pick (or clear) this week's Instagram song for a post. The song itself is added in the Instagram app. */
export async function setIgSong(id: string, songId: string | null) {
  const { supabase } = await requireOwner();
  await supabase.from("content_items").update({ ig_song_id: songId }).eq("id", id);
  done();
}
