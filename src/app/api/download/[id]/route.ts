import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/auth";
import { slotOf } from "@/lib/data";
import { fileName } from "@/lib/lang";
import { zipFiles } from "@/lib/zip";
import type { Item } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 26;

/**
 * One-click download, named time-date-name-type-language (India time of the post's slot).
 * A video or a single slide: a redirect to a short-lived signed link that saves under that name.
 * A carousel: one ZIP with every slide, in order. ?slide=N saves just that slide.
 * ?caption=1 saves the post's caption as a .txt file with the same name.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireOwner();
  const { data } = await supabase.from("content_items").select("*").eq("id", id).maybeSingle();
  if (!data) return new Response("Not found", { status: 404 });
  const it = data as Item;
  const media = (it.media_paths ?? []).filter(Boolean);
  const wantCaption = new URL(req.url).searchParams.get("caption") === "1";
  if (!media.length && !wantCaption) return new Response("This post has no media yet", { status: 404 });
  const { data: acc } = await supabase.from("accounts").select("username, language, timezone").eq("id", it.account_id).single();
  const slot = await slotOf(supabase, it, acc?.timezone ?? "Asia/Kolkata");
  const when = slot?.when ?? new Date(it.scheduled_for ?? it.posted_at ?? Date.now());
  const ext = (p: string) => (p.split(".").pop() || "jpg").toLowerCase();
  const name = (p: string, slide?: number) => fileName({ when, title: it.title, type: it.post_type, username: acc?.username ?? "", lang: acc?.language ?? "en", ext: ext(p), slide });

  if (wantCaption) {
    const { data: caps } = await supabase.from("content_options").select("idx, body").eq("content_id", it.id).eq("kind", "caption").order("idx");
    const body = ((caps ?? []).find((c) => c.idx === (it.selected_caption ?? 1)) ?? (caps ?? [])[0])?.body?.trim();
    if (!body) return new Response("This post has no caption yet", { status: 404 });
    const capName = name("x.txt").replace(/\.txt$/, "_caption.txt");
    return new Response(body + "\n", {
      headers: { "content-type": "text/plain; charset=utf-8", "content-disposition": `attachment; filename="${capName}"`, "cache-control": "private, no-store" },
    });
  }

  const n = Number(new URL(req.url).searchParams.get("slide")) || 0;
  if (n < 0 || n > media.length) return new Response("No such slide", { status: 404 });
  if (media.length === 1 || n) {
    const path = n ? media[n - 1]! : media[0]!;
    const { data: signed, error } = await supabase.storage.from("content").createSignedUrl(path, 600, { download: name(path, media.length > 1 ? n || 1 : undefined) });
    if (error || !signed?.signedUrl) return new Response("Could not prepare the download", { status: 502 });
    return NextResponse.redirect(new URL(signed.signedUrl, req.url), 302);
  }
  const files = await Promise.all(media.map(async (p, i) => {
    const { data: blob, error } = await supabase.storage.from("content").download(p);
    if (error || !blob) throw new Error(`Could not read slide ${i + 1}`);
    return { name: name(p, i + 1), data: new Uint8Array(await blob.arrayBuffer()) };
  }));
  // Netlify answers at most ~6 MB in one response: past that, list the slides to save one by one instead.
  const total = files.reduce((a, f) => a + f.data.length, 0);
  if (total > 5_500_000) {
    const links = media.map((p, i) => `<li><a href="?slide=${i + 1}">Save slide ${i + 1}</a> <small>${name(p, i + 1)}</small></li>`).join("");
    return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Save the slides</title>
<body style="font:16px -apple-system,system-ui,sans-serif;padding:24px;max-width:640px"><h1 style="font-size:20px">These ${media.length} slides are too big for one zip</h1>
<p>Save them one by one, in order:</p><ol style="line-height:2">${links}</ol><p><a href="javascript:history.back()">← Back</a></p></body>`,
      { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" } });
  }
  const zipName = name("x.zip");
  return new Response(zipFiles(files) as unknown as BodyInit, {
    headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="${zipName}"`, "cache-control": "private, no-store" },
  });
}
