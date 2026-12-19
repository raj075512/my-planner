"use client";
import { useState, useTransition } from "react";
import { saveOptions, setHookMedia, updateItem } from "@/app/actions";
import type { Option } from "@/lib/types";
import { UploadButton } from "./upload";

export function OptionsEditor({ id, kind, options }: { id: string; kind: "hook" | "caption"; options: Option[] }) {
  const [vals, setVals] = useState(() => [1, 2, 3, 4, 5].map((i) => options.find((o) => o.idx === i)?.body ?? ""));
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); start(async () => { await saveOptions(id, kind, vals); setSaved(true); setTimeout(() => setSaved(false), 1500); }); }}>
      {vals.map((v, i) => (
        <label key={i} className="field"><span>{kind === "hook" ? "Hook" : "Caption"} {i + 1}</span>
          <textarea rows={kind === "hook" ? 2 : 5} value={v} maxLength={kind === "hook" ? 200 : 2200}
            onChange={(e) => setVals(vals.map((x, k) => (k === i ? e.target.value : x)))} /></label>
      ))}
      <button className="btn primary" disabled={pending}>{pending && <span className="spinner" aria-hidden />}{pending ? "Saving…" : saved ? "Saved" : `Save ${kind}s`}</button>
    </form>
  );
}

export function HookVideo({ option, folder }: { option: Option; folder: string }) {
  return (
    <span className="hookvid">
      <UploadButton folder={folder} accept="video/*" label={option.media_path ? "Replace video" : "Add video for this hook"} onDone={(p) => setHookMedia(option.id, p[0]!)} />
      {option.media_path && <button type="button" className="btn ghost sm" onClick={() => setHookMedia(option.id, null)}>Remove</button>}
    </span>
  );
}

const VIDEO = /\.(mp4|mov|m4v|webm)$/i;

export function MediaUpload({ id, folder, isVideo, current, allowVideo = false }: { id: string; folder: string; isVideo: boolean; current: string[]; allowVideo?: boolean }) {
  // A slideshow can be a video or a set of images: an empty one accepts either.
  const either = allowVideo && !current.length;
  return (
    <span className="row">
      <UploadButton folder={folder} accept={either ? "image/*,video/*" : isVideo ? "video/*" : "image/*"} multiple={!isVideo}
        label={current.length ? (isVideo ? "Replace video" : "Add slides") : either ? "Upload video or slides" : (isVideo ? "Upload video" : "Upload slides")}
        onDone={(p) => {
          const vid = p.find((x) => VIDEO.test(x));
          return updateItem(id, { media_paths: isVideo || vid ? [vid ?? p[0]!] : [...current, ...p] });
        }} />
      {!isVideo && current.length > 0 && <button type="button" className="btn ghost sm" onClick={() => updateItem(id, { media_paths: [] })}>Clear slides</button>}
      <UploadButton folder={folder} accept="image/*" label="Set cover" onDone={(p) => updateItem(id, { cover_path: p[0]! })} />
    </span>
  );
}

export function TitleNotes({ id, title, notes }: { id: string; title: string; notes: string | null }) {
  const [t, setT] = useState(title), [nt, setN] = useState(notes ?? "");
  const [pending, start] = useTransition();
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); start(() => updateItem(id, { title: t, notes: nt })); }}>
      <label className="field"><span>Title</span><input value={t} onChange={(e) => setT(e.target.value)} /></label>
      <label className="field"><span>Notes (song idea, script, links)</span><textarea rows={3} value={nt} onChange={(e) => setN(e.target.value)} /></label>
      <button className="btn" disabled={pending}>{pending && <span className="spinner" aria-hidden />}{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}

export function DeleteButton({ action, label }: { action: () => Promise<void>; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className="btn ghost sm" disabled={pending}
      onClick={() => { if (confirm(`${label}? Its files are removed too. This can't be undone.`)) start(() => action()); }}>
      {pending && <span className="spinner" aria-hidden />}{pending ? "Deleting…" : label}
    </button>
  );
}
