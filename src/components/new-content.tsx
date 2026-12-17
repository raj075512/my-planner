"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createItem, updateItem } from "@/app/actions";
import { uploadFiles } from "./upload";
import { POST_TYPES, TYPE_ONE, type PostType, type Stage } from "@/lib/types";

export function NewContent({ accountId, type, back }: { accountId: string; type: PostType; back: string }) {
  const router = useRouter();
  const [t, setT] = useState<PostType>(type);
  const [title, setTitle] = useState("");
  const [stage, setStage] = useState<Stage>("idea");
  const [hooks, setHooks] = useState(["", "", "", "", ""]);
  const [caps, setCaps] = useState(["", "", "", "", ""]);
  const [files, setFiles] = useState<File[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form className="card stack new" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setMsg(null);
      try {
        const id = await createItem({ account_id: accountId, post_type: t, title, stage: files.length && stage === "idea" ? "ready" : stage, media_paths: [], hooks, captions: caps });
        if (files.length) {
          const paths = await uploadFiles(files, `${accountId}/${id}`, (d) => setMsg(`Uploading ${d}/${files.length}…`));
          await updateItem(id, { media_paths: paths });
        }
        router.push(`/content/${id}?account=${accountId}&type=${t}`);
      } catch (err) { setMsg(err instanceof Error ? err.message : "Could not save"); setBusy(false); }
    }}>
      <div className="card-h"><h2 className="grow">New content</h2><a className="btn ghost sm" href={back}>Cancel</a></div>
      <div className="grid-3">
        <label className="field"><span>Type</span>
          <select value={t} onChange={(e) => setT(e.target.value as PostType)}>{POST_TYPES.map((p) => <option key={p} value={p}>{TYPE_ONE[p]}</option>)}</select></label>
        <label className="field"><span>Title</span><input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Burger 804" /></label>
        <label className="field"><span>Stage</span>
          <select value={stage} onChange={(e) => setStage(e.target.value as Stage)}>{["idea", "script", "production", "ready"].map((s) => <option key={s}>{s}</option>)}</select></label>
      </div>
      <label className="field"><span>{t === "reel" ? "Video (optional now)" : "Slides, in order (optional now)"}</span>
        <input type="file" accept={t === "reel" ? "video/*" : "image/*"} multiple={t !== "reel"} onChange={(e) => setFiles([...(e.target.files ?? [])])} /></label>
      <div className="grid-2">
        <fieldset className="stack"><legend>Up to 5 hooks</legend>
          {hooks.map((h, i) => <input key={i} value={h} placeholder={`Hook ${i + 1}`} onChange={(e) => setHooks(hooks.map((x, k) => (k === i ? e.target.value : x)))} />)}</fieldset>
        <fieldset className="stack"><legend>Up to 5 captions</legend>
          {caps.map((c, i) => <textarea key={i} rows={2} value={c} placeholder={`Caption ${i + 1}`} onChange={(e) => setCaps(caps.map((x, k) => (k === i ? e.target.value : x)))} />)}</fieldset>
      </div>
      <div className="row"><button className="btn primary" disabled={busy}>{busy && <span className="spinner" aria-hidden />}{busy ? "Saving…" : "Save"}</button>{msg && <small className="muted">{msg}</small>}</div>
    </form>
  );
}
