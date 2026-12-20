import Link from "next/link";
import { notFound } from "next/navigation";
import { base, loadOptions, loadPlan, qs, type Search } from "@/lib/data";
import { planSlots } from "@/lib/schedule";
import { signAll } from "@/lib/media";
import { fmtTime, istAlso, relDay, dayKey, tzCity } from "@/lib/time";
import type { Item } from "@/lib/types";
import { TYPE_ONE } from "@/lib/types";
import { Card, Head } from "@/components/ui";
import { Copy, Move, PickOption, StageSelect, Steps } from "@/components/client";
import { DeleteButton, HookVideo, MediaUpload, OptionsEditor, TitleNotes } from "@/components/content-editor";
import { IArrow, IDownload, IExternal } from "@/components/icons";
import { PostPreview, PublishPanel, SongPicker } from "@/components/post-preview";
import { TrendingSongs } from "@/components/trending-songs";
import type { TrendingSong } from "@/lib/types";
import { deleteItem } from "@/app/actions";
import { saveName } from "@/lib/lang";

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
  const cap = caps.find((o) => o.idx === it.selected_caption) ?? null;
  // Reels are videos; a slideshow can be a video (mp4) or a set of images.
  const { data: tsRows } = await supabase.from("trending_songs").select("*").eq("language", acc?.language ?? "en").order("week_of", { ascending: false }).order("rank").limit(10);
  const songs = ((tsRows ?? []) as TrendingSong[]).filter((t, _, all) => t.week_of === all[0]!.week_of);
  const igSong = it.ig_song_id ? ((tsRows ?? []) as TrendingSong[]).find((t) => t.id === it.ig_song_id) ?? (await supabase.from("trending_songs").select("*").eq("id", it.ig_song_id).maybeSingle()).data as TrendingSong | null : null;
  const isVideo = it.post_type === "reel" || /\.(mp4|mov|m4v|webm)$/i.test(it.media_paths[0] ?? "");

  const media = hook?.media_path && isVideo ? [hook.media_path] : it.media_paths;
  const urls = await signAll(supabase, [...media, it.cover_path, it.song_path, ...hooks.map((h) => h.media_path)]);
  const { data: dl } = media.length ? await supabase.storage.from("content").createSignedUrls(media, 3600, { download: true }) : { data: [] };

  const { slots, items } = await loadPlan(supabase, it.account_id);
  const slot = planSlots(slots.filter((s) => s.post_type === it.post_type), items.filter((x) => x.post_type === it.post_type), 30, new Date(), tz).find((p) => p.item?.id === it.id);
  // Saved files are named day-time-type-language (the planned slot, else the scheduled or posted time, else now).
  const when = slot?.when ?? new Date(it.scheduled_for ?? it.posted_at ?? Date.now());
  const saveUrl = (u: string, path: string, i: number) => {
    const ext = (path.split(".").pop() || (isVideo ? "mp4" : "jpg")).toLowerCase();
    const url = new URL(u, "http://local");
    url.searchParams.set("download", saveName(when, tz, it.post_type, acc?.language ?? "en", ext, isVideo ? undefined : i + 1));
    return u.startsWith("http") ? url.toString() : url.pathname + url.search;
  };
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
        <Card title="Ready to post" sub={ready ? (slot ? `Goes out ${relDay(dayKey(slot.when, tz), tz)} at ${fmtTime(slot.when, tz)}${istAlso(slot.when, tz) ? ` ${tzCity(tz)} time (${istAlso(slot.when, tz)})` : ""}` : "Not in a slot yet: mark it Ready and it joins the queue.") : "Pick a hook and a caption, and upload the media."} className="ready">
          {media.length
            ? <PostPreview username={acc?.username ?? ""} kind={isVideo ? "video" : "slides"} media={media.map((p) => urls[p]!).filter(Boolean)}
                caption={cap?.body ?? ""}
                song={igSong ? igSong.preview_url : it.song_path ? urls[it.song_path] ?? null : null} songStart={igSong ? 0 : it.song_start ?? 0}
                songTitle={igSong ? `${igSong.title} · ${igSong.artist}${igSong.preview_url ? "" : " (listen in Instagram)"}` : it.song_title ?? null} />
            : <p className="empty">No {isVideo ? "video" : "slides"} yet.</p>}
          {hook && <p className="ready-hook"><small className="muted">Hook {hook.idx}{hook.media_path ? " · its own video" : ""}</small>{hook.body}</p>}
          {cap && <pre className="ready-cap">{cap.body}</pre>}
          <div className="actions">
            {(dl ?? []).map((d, i) => d.signedUrl && <a key={i} className="btn primary" href={saveUrl(d.signedUrl, media[i] ?? "", i)}><IDownload size={18} /> {isVideo ? "Save video" : `Slide ${i + 1}`}</a>)}
            {cap && <Copy text={cap.body} />}
            <a className="btn" href="instagram://camera"><IExternal size={18} /> Instagram</a>
          </div>
          {it.stage !== "live" || it.publish_status === "published" ? (
            <PublishPanel id={it.id} folder={folder} username={acc?.username ?? ""} kind={isVideo ? "video" : "slides"} media={media.map((p) => urls[p]!).filter(Boolean)}
              song={it.song_path ? urls[it.song_path] ?? null : null} songStart={it.song_start ?? 0} aiLabel={it.ai_label !== false} ready={ready}
              status={it.publish_status ?? null} error={it.publish_error ?? null} permalink={it.publish_status === "published" ? it.permalink : null}
              igSong={igSong ? { title: igSong.title, artist: igSong.artist } : null} />
          ) : null}
          <Steps id={it.id} stage={it.stage} song={it.song_added} slotIso={slot?.when.toISOString() ?? it.scheduled_for} />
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
          <Card title="Instagram song" sub="This week's top 5 for this account's language. Pick one: it plays in the preview, and you add it in the Instagram app when posting.">
            <TrendingSongs id={it.id} language={acc?.language ?? "en"} songs={songs} selected={it.ig_song_id ?? null} />
          </Card>
          <Card title="Your own song file" sub="Royalty-free music you own. For videos it is mixed in when you post from here.">
            <SongPicker id={it.id} folder={folder} title={it.song_title ?? null} start={it.song_start ?? 0} hasSong={Boolean(it.song_path)} />
          </Card>
          <Card title="Pick a caption" sub="Copied exactly as shown into Instagram.">
            <div className="opts">
              {caps.map((c) => <PickOption key={c.id} id={it.id} kind="caption" idx={c.idx} selected={c.idx === it.selected_caption}><span className="cap-prev">{c.body}</span></PickOption>)}
              {!caps.length && <p className="empty">No captions yet. Write up to 5 below.</p>}
            </div>
          </Card>
        </div>
      </div>

      <div className="grid-2">
        <Card title="Media"><MediaUpload id={it.id} folder={folder} isVideo={isVideo} current={it.media_paths} allowVideo={it.post_type === "slideshow"} /></Card>
        <Card title="Details"><TitleNotes id={it.id} title={it.title} notes={it.notes} /></Card>
        <Card title="Edit the 5 hooks"><OptionsEditor id={it.id} kind="hook" options={hooks} /></Card>
        <Card title="Edit the 5 captions"><OptionsEditor id={it.id} kind="caption" options={caps} /></Card>
      </div>
      <div className="danger"><DeleteButton action={deleteItem.bind(null, it.id)} label={`Delete this ${TYPE_ONE[it.post_type].toLowerCase()}`} /></div>
    </div>
  );
}
