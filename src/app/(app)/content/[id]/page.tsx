import Link from "next/link";
import { notFound } from "next/navigation";
import { base, loadOptions, qs, slotOf, type Search } from "@/lib/data";
import { signAll } from "@/lib/media";
import { fmtTime, istAlso, relDay, dayKey, tzCity } from "@/lib/time";
import type { Item } from "@/lib/types";
import { TYPE_ONE } from "@/lib/types";
import { Card, Head } from "@/components/ui";
import { CaptionEditor, Copy, Move, PickOption, StageSelect, Steps } from "@/components/client";
import { DeleteButton, HookVideo, MediaUpload, OptionsEditor, TitleNotes } from "@/components/content-editor";
import { IArrow, IDownload, IExternal } from "@/components/icons";
import { PostPreview, PublishPanel } from "@/components/post-preview";
import { deleteItem } from "@/app/actions";

// Server actions run in this page's function: give Instagram calls room (Netlify's default is 10 s).
export const maxDuration = 26;

export default async function ContentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { supabase, lang } = await base(sp);
  const { data } = await supabase.from("content_items").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const it = data as Item;
  const { data: acc } = await supabase.from("accounts").select("timezone, username, language").eq("id", it.account_id).single();
  const tz = acc?.timezone ?? "Asia/Kolkata";
  const cur = { account: it.account_id, type: it.post_type, lang };
  const opts = await loadOptions(supabase, [it.id]);
  const hooks = opts.filter((o) => o.kind === "hook");
  const caps = opts.filter((o) => o.kind === "caption");
  const hook = hooks.find((o) => o.idx === it.selected_hook) ?? null;
  // One caption per post: the selected one, else the first.
  const cap = caps.find((o) => o.idx === (it.selected_caption ?? 1)) ?? caps[0] ?? null;
  // Reels are videos; a slideshow can be a video (mp4) or a set of images.
  const isVideo = it.post_type === "reel" || /\.(mp4|mov|m4v|webm)$/i.test(it.media_paths[0] ?? "");

  const media = hook?.media_path && isVideo ? [hook.media_path] : it.media_paths;
  const urls = await signAll(supabase, [...media, it.cover_path, ...hooks.map((h) => h.media_path)]);
  const slot = await slotOf(supabase, it, tz);
  // Downloads go through /api/download, named time-date-name-type-language (a hook's own video is saved as it is).
  const ownHookVideo = media[0] !== it.media_paths[0];
  const ready = Boolean(hook && cap && media.length);
  const folder = `${it.account_id}/${it.id}`;

  return (
    <div className="page">
      <Head title={it.title} sub={`${TYPE_ONE[it.post_type]} for @${acc?.username ?? ""}`}>
        <StageSelect id={it.id} stage={it.stage} />
        {it.stage !== "live" && <Move id={it.id} />}
        <Link className="btn" href={`/planner${qs(cur, {})}`}>Planner <IArrow size={16} /></Link>
        <DeleteButton action={deleteItem.bind(null, it.id)} label={`Delete this ${TYPE_ONE[it.post_type].toLowerCase()}`} />
      </Head>

      <div className="content-grid">
        <Card title="Ready to post" sub={ready ? (slot ? `Goes out ${relDay(dayKey(slot.when, tz), tz)} at ${fmtTime(slot.when, tz)}${istAlso(slot.when, tz) ? ` ${tzCity(tz)} time (${istAlso(slot.when, tz)})` : ""}` : "Not in a slot yet: mark it Ready and it joins the queue.") : "Pick a hook, write the caption, and upload the media."} className="ready">
          {media.length
            ? <PostPreview username={acc?.username ?? ""} kind={isVideo ? "video" : "slides"} media={media.map((p) => urls[p]!).filter(Boolean)}
                caption={cap?.body ?? ""} song={null} songStart={0} songTitle={null} />
            : <p className="empty">No {isVideo ? "video" : "slides"} yet.</p>}
          {hook && <p className="ready-hook"><small className="muted">Hook {hook.idx}{hook.media_path ? " · its own video" : ""}</small>{hook.body}</p>}
          {cap && <pre className="ready-cap">{cap.body}</pre>}
          <div className="actions">
            {media.length > 0 && (ownHookVideo
              ? <a className="btn primary" href={urls[media[0]!]} download><IDownload size={18} /> Save video</a>
              : <a className="btn primary" href={`/api/download/${it.id}`}><IDownload size={18} /> {isVideo || media.length === 1 ? "Download" : `Download all ${media.length} (zip)`}</a>)}
            {!isVideo && media.length > 1 && !ownHookVideo && media.map((_, i) => <a key={i} className="btn sm" href={`/api/download/${it.id}?slide=${i + 1}`}>Slide {i + 1}</a>)}
            {cap && <Copy text={cap.body} />}
            <a className="btn" href="instagram://camera"><IExternal size={18} /> Instagram</a>
          </div>
          {it.stage !== "live" || it.publish_status === "published" ? (
            <PublishPanel id={it.id} folder={folder} username={acc?.username ?? ""} kind={isVideo ? "video" : "slides"} media={media.map((p) => urls[p]!).filter(Boolean)}
              song={null} songStart={0} aiLabel={it.ai_label !== false} ready={ready}
              status={it.publish_status ?? null} error={it.publish_error ?? null} permalink={it.publish_status === "published" ? it.permalink : null} igSong={null} />
          ) : null}
          <Steps id={it.id} stage={it.stage} slotIso={slot?.when.toISOString() ?? it.scheduled_for} />
          {it.permalink && <a className="muted sm" href={it.permalink} target="_blank" rel="noopener noreferrer">View on Instagram ↗</a>}
        </Card>

        <div className="stack-lg">
          <Card title="Pick a hook" sub="The opening line or on-screen text. A hook can carry its own video version.">
            <div className="opts">
              {hooks.map((h) => (
                <div key={h.id} className="opt-wrap">
                  <PickOption id={it.id} kind="hook" idx={h.idx} selected={h.idx === it.selected_hook}>{h.body}{h.media_path && <em className="tag">video</em>}</PickOption>
                  {isVideo && <HookVideo option={h} folder={`${folder}/hooks`} />}
                </div>
              ))}
              {!hooks.length && <p className="empty">No hooks yet. Write up to 5 below.</p>}
            </div>
          </Card>
          <Card title="Caption" sub="One caption, copied exactly as shown into Instagram. Add your sound yourself in the Instagram app.">
            <CaptionEditor key={cap?.body ?? ""} id={it.id} text={cap?.body ?? ""} />
          </Card>
        </div>
      </div>

      <div className="grid-2">
        <Card title="Media"><MediaUpload id={it.id} folder={folder} isVideo={isVideo} current={it.media_paths} allowVideo={it.post_type === "slideshow"} /></Card>
        <Card title="Details"><TitleNotes id={it.id} title={it.title} notes={it.notes} /></Card>
        <Card title="Edit the 5 hooks"><OptionsEditor id={it.id} kind="hook" options={hooks} /></Card>
      </div>
      <div className="danger"><DeleteButton action={deleteItem.bind(null, it.id)} label={`Delete this ${TYPE_ONE[it.post_type].toLowerCase()}`} /></div>
    </div>
  );
}
