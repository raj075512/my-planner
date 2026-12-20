"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { publishCheck, publishCreate, publishSlide, saveSong, setAiLabel } from "@/app/actions";
import { uploadFiles, UploadButton } from "./upload";
import { IMusic, IPlay } from "./icons";
import { reloadIfStale, STALE } from "./stale-reload";

const SLIDE_MS = 3200;

/** Instagram-style phone preview. Plays the chosen song in sync with the slides or video. */
export function PostPreview({ username, kind, media, caption, song, songStart, songTitle }: {
  username: string; kind: "video" | "slides"; media: string[]; caption: string;
  song: string | null; songStart: number; songTitle: string | null;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [slide, setSlide] = useState(0);
  const [more, setMore] = useState(false);

  // Slides auto-advance while playing, like a slideshow with music.
  useEffect(() => {
    if (!playing || kind !== "slides") return;
    const t = setInterval(() => setSlide((s) => (s + 1) % media.length), SLIDE_MS);
    return () => clearInterval(t);
  }, [playing, kind, media.length]);
  useEffect(() => {
    const el = track.current;
    if (el) el.scrollTo({ left: slide * el.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [slide]);
  // Restart from the song's start point when the song or start changes.
  useEffect(() => { stop(); }, [song, songStart]); // eslint-disable-line react-hooks/exhaustive-deps

  function stop() {
    audio.current?.pause(); video.current?.pause();
    setPlaying(false);
  }
  async function play() {
    if (playing) return stop();
    if (audio.current) audio.current.currentTime = songStart;
    if (video.current) { video.current.currentTime = 0; video.current.muted = Boolean(song); }
    if (kind === "slides") setSlide(0);
    setPlaying(true);
    await Promise.all([audio.current?.play(), video.current?.play()].filter(Boolean)).catch(() => setPlaying(false));
  }

  const short = caption.length > 110 && !more;
  return (
    <div className="igp">
      <div className="igp-head">
        <span className="igp-av">{username.slice(0, 1).toUpperCase()}</span>
        <span className="igp-who"><b>{username}</b>{song && <small><IMusic size={11} /> {songTitle || "Your song"}</small>}</span>
      </div>
      <div className={`igp-media ${kind}`}>
        {kind === "video"
          ? <video ref={video} src={media[0]} playsInline preload="metadata" onEnded={stop} onClick={play} />
          : <div className="igp-track" ref={track} onScroll={(e) => { const el = e.currentTarget; if (!playing) setSlide(Math.round(el.scrollLeft / el.clientWidth)); }}>
              {media.map((u, i) => <img key={u} src={u} alt={`Slide ${i + 1}`} draggable={false} />)}
            </div>}
        <button type="button" className={`igp-play ${playing ? "on" : ""}`} onClick={play} aria-label={playing ? "Pause preview" : "Play preview"}>
          {playing ? <span className="igp-pause" aria-hidden /> : <IPlay size={30} />}
        </button>
        {kind === "slides" && media.length > 1 && <span className="igp-count">{slide + 1}/{media.length}</span>}
      </div>
      {kind === "slides" && media.length > 1 && <div className="igp-dots">{media.map((_, i) => <i key={i} className={i === slide ? "on" : ""} />)}</div>}
      <p className="igp-cap"><b>{username}</b> {short ? <>{caption.slice(0, 110).trimEnd()}… <button type="button" className="linkish" onClick={() => setMore(true)}>more</button></> : caption}</p>
      {song && <audio ref={audio} src={song} preload="auto" onEnded={stop} />}
    </div>
  );
}

/** Pick the song for the preview (and for the posted video), and where in the song it starts. */
export function SongPicker({ id, folder, title, start, hasSong }: { id: string; folder: string; title: string | null; start: number; hasSong: boolean }) {
  const [t, setT] = useState(title ?? ""), [s, setS] = useState(String(start || 0));
  const [pending, run] = useTransition();
  return (
    <div className="stack">
      <span className="row">
        <UploadButton folder={`${folder}/song`} accept="audio/mpeg,audio/mp4,audio/aac,audio/x-m4a,audio/wav,.mp3,.m4a,.aac,.wav" label={hasSong ? "Replace song" : "Upload a song"}
          onDone={(p) => saveSong(id, { song_path: p[0]!, song_title: t || null })} />
        {hasSong && <button type="button" className="btn ghost sm" disabled={pending} onClick={() => run(() => saveSong(id, { song_path: null }))}>Remove</button>}
      </span>
      {hasSong && (
        <form className="row" onSubmit={(e) => { e.preventDefault(); run(() => saveSong(id, { song_title: t, song_start: Number(s) })); }}>
          <label className="field grow"><span>Song name (shown in the preview)</span><input value={t} maxLength={120} onChange={(e) => setT(e.target.value)} /></label>
          <label className="field"><span>Start at (sec)</span><input type="number" min={0} step={0.5} value={s} onChange={(e) => setS(e.target.value)} style={{ width: 90 }} /></label>
          <button className="btn" disabled={pending}>{pending && <span className="spinner" aria-hidden />}Save</button>
        </form>
      )}
    </div>
  );
}

/* ── Posting ─────────────────────────────────────── */

async function loadImage(url: string) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = url;
  await img.decode();
  return img;
}

/** Instagram's API takes images from 4:5 to 1.91:1, so 3:4 slides are centre-cropped to 4:5 (1080 × 1350). */
async function toFourFive(url: string): Promise<Blob> {
  const img = await loadImage(url);
  const W = 1080, H = 1350;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
  g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
  g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  return new Promise((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error("Could not make JPEG"))), "image/jpeg", 0.92));
}

/** Mixes the song into the video in the browser (ffmpeg.wasm, loaded from this site). Video is copied, audio becomes AAC. */
async function mixSong(videoUrl: string, songUrl: string, start: number, onLog: (s: string) => void): Promise<Blob> {
  const [{ FFmpeg }, { fetchFile, toBlobURL }] = await Promise.all([import("@ffmpeg/ffmpeg"), import("@ffmpeg/util")]);
  const ff = new FFmpeg();
  onLog("Loading the video tool (32 MB, first time only)…");
  await ff.load({
    coreURL: await toBlobURL("/ffmpeg/ffmpeg-core.js", "text/javascript"),
    wasmURL: await toBlobURL("/ffmpeg/ffmpeg-core.wasm", "application/wasm"),
  });
  onLog("Mixing the song into the video…");
  const ext = (new URL(songUrl, location.href).pathname.split(".").pop() || "mp3").toLowerCase();
  await ff.writeFile("in.mp4", await fetchFile(videoUrl));
  await ff.writeFile(`song.${ext}`, await fetchFile(songUrl));
  const code = await ff.exec(["-i", "in.mp4", "-ss", String(start), "-i", `song.${ext}`, "-map", "0:v:0", "-map", "1:a:0",
    "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-shortest", "-movflags", "+faststart", "out.mp4"]);
  if (code !== 0) throw new Error("Could not mix the song into the video");
  const data = await ff.readFile("out.mp4");
  ff.terminate();
  return new Blob([new Uint8Array(data as Uint8Array)], { type: "video/mp4" });
}

export function PublishPanel({ id, folder, username, kind, media, song, songStart, aiLabel, ready, status, error, permalink, igSong }: {
  id: string; folder: string; username: string; kind: "video" | "slides"; media: string[]; song: string | null; songStart: number;
  aiLabel: boolean; ready: boolean; status: "processing" | "error" | "published" | null; error: string | null; permalink: string | null;
  igSong?: { title: string; artist: string } | null;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(status === "error" ? error : null);
  const [link, setLink] = useState<string | null>(permalink);
  const [ai, setAi] = useState(aiLabel);

  async function poll() {
    for (let i = 0; i < 60; i++) {
      const r = await publishCheck(id);
      if (r.status === "published") { setLink(r.permalink ?? null); setMsg("Posted."); return; }
      if (r.status === "error") throw new Error(r.error);
      setMsg(`Instagram is processing it… (${(i + 1) * 5}s)`);
      await new Promise((ok) => setTimeout(ok, 5000));
    }
    throw new Error("Instagram is still processing. Reload this page in a minute to check again.");
  }

  // Resume polling if the page was reloaded mid-post.
  useEffect(() => {
    if (status !== "processing") return;
    setBusy(true);
    poll().catch((e) => setErr(e instanceof Error ? e.message : String(e))).finally(() => setBusy(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function go() {
    const what = kind === "video" ? "this video" : `these ${media.length} slides`;
    const withSong = !igSong && song && kind === "video";
    if (!confirm(`Post ${what} to @${username} on Instagram now, with the selected caption${withSong ? " and your song" : igSong ? ", WITHOUT the Instagram song" : ""}? It goes live straight away.`)) return;
    setBusy(true); setErr(null);
    try {
      let files: File[];
      if (kind === "video") {
        setMsg("Preparing the video…");
        const blob = song && !igSong ? await mixSong(media[0]!, song, songStart, setMsg) : await (await fetch(media[0]!)).blob();
        files = [new File([blob], "post.mp4", { type: "video/mp4" })];
      } else {
        setMsg("Resizing slides to 4:5 for Instagram…");
        files = await Promise.all(media.map(async (u, i) => new File([await toFourFive(u)], `slide-${String(i + 1).padStart(2, "0")}.jpg`, { type: "image/jpeg" })));
      }
      setMsg("Uploading…");
      const paths = await uploadFiles(files, `${folder}/ig`, (d) => setMsg(`Uploading ${d}/${files.length}…`));
      let r;
      if (kind === "video") {
        setMsg("Sending the video to Instagram…");
        r = await publishCreate(id, { video: paths[0]! });
      } else {
        const children: string[] = [];
        for (const [i, p] of paths.entries()) {
          setMsg(`Sending slide ${i + 1}/${paths.length} to Instagram…`);
          const c = await publishSlide(id, p);
          if (!c.child) throw new Error(c.error ?? "Instagram did not accept a slide");
          children.push(c.child);
        }
        setMsg("Creating the carousel…");
        r = await publishCreate(id, { children });
      }
      if (r.status === "error") throw new Error(r.error);
      await poll();
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      if (STALE.test(m)) { setMsg("The planner was just updated. Reloading the page: press Post again after it loads."); reloadIfStale(e); return; }
      setErr(/unexpected response/i.test(m) ? "The server didn't answer in time. Nothing was posted unless Instagram shows it; press Post again." : m); setMsg(null);
    } finally { setBusy(false); }
  }

  if (status === "published" || link) {
    return <div className="pub done"><b>Posted to @{username}.</b>{link && <a className="btn" href={link} target="_blank" rel="noopener noreferrer">View on Instagram ↗</a>}</div>;
  }
  if (igSong) {
    const name = `${igSong.title} ${igSong.artist}`;
    return (
      <div className="pub">
        <b>Post in the Instagram app with &ldquo;{igSong.title}&rdquo;</b>
        <ol className="app-steps">
          <li>Save the {kind === "video" ? "video" : `${media.length} slides`} (buttons below).</li>
          <li>Instagram → <b>+</b> → Post → pick {kind === "video" ? "the video" : "all slides in order"}.</li>
          <li>Tap <b>Add music</b> → search <button type="button" className="linkish strong" onClick={() => navigator.clipboard.writeText(name)}>{name} (copy)</button>.</li>
          <li>Paste the caption (Copy caption below) → Share.</li>
        </ol>
        <small className="muted">The planner marks it Live on the next sync, or tap Live below.</small>
        <hr className="pub-sep" />
        <b>Or post straight from here, without the song</b>
        <small className="muted">Instagram doesn&apos;t let apps add its library songs, so this posts the {kind === "video" ? "video" : "slides"} as they are{kind === "video" ? " (silent)" : ""}. To use this, you can also tap the picked song again to unpick it.</small>
        <label className="check"><input type="checkbox" checked={ai} disabled={busy} onChange={(e) => { setAi(e.target.checked); setAiLabel(id, e.target.checked); }} /> Label as AI-generated (Instagram&apos;s &ldquo;AI info&rdquo; tag)</label>
        <button type="button" className="btn" disabled={!ready || busy} onClick={go}>{busy && <span className="spinner" aria-hidden />}{busy ? "Posting…" : `Post to @${username} now (no song)`}</button>
        {!ready && <small className="muted">Write the caption and add the media first.</small>}
        {msg && <small className="muted">{msg}</small>}{err && <small className="err">{err}</small>}
      </div>
    );
  }
  return (
    <div className="pub">
      <label className="check"><input type="checkbox" checked={ai} disabled={busy} onChange={(e) => { setAi(e.target.checked); setAiLabel(id, e.target.checked); }} /> Label as AI-generated (Instagram&apos;s &ldquo;AI info&rdquo; tag)</label>
      {kind === "slides" && song && <p className="note">Instagram&apos;s API can&apos;t add music to a carousel, so this posts without the song. For a carousel with a song, use Save + Instagram below and pick the song in the app.</p>}
      {kind === "video" && song && <p className="note">The song is mixed into the video before posting. Only use music you have the rights to: Instagram can mute or block copyrighted songs posted this way. For an Instagram library song, post in the app instead.</p>}
      <button type="button" className="btn primary" disabled={!ready || busy} onClick={go}>
        {busy && <span className="spinner" aria-hidden />}{busy ? "Posting…" : `Post to @${username} now`}
      </button>
      {!ready && <small className="muted">Write the caption and add the media first.</small>}
      {msg && <small className="muted">{msg}</small>}
      {err && <small className="err">{err}</small>}
    </div>
  );
}
