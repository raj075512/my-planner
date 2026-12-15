"use client";
import { useRef, useState } from "react";
import { browserDb } from "@/lib/supabase/client";

/** Uploads straight from the browser to the private "content" bucket (owner session, RLS-checked). */
export async function uploadFiles(files: File[], folder: string, onProgress?: (done: number) => void) {
  const sb = browserDb();
  const paths: string[] = [];
  for (const [i, f] of files.entries()) {
    const ext = f.name.split(".").pop()?.toLowerCase() ?? "bin";
    const path = `${folder}/${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await sb.storage.from("content").upload(path, f, { contentType: f.type, upsert: false });
    if (error) throw new Error(`${f.name}: ${error.message}`);
    paths.push(path);
    onProgress?.(i + 1);
  }
  return paths;
}

export function UploadButton({ folder, accept, multiple, label, onDone }: { folder: string; accept: string; multiple?: boolean; label: string; onDone: (paths: string[]) => Promise<unknown> | void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<string | null>(null);
  return (
    <span className="upl">
      <input ref={ref} type="file" hidden accept={accept} multiple={multiple} onChange={async (e) => {
        const files = [...(e.target.files ?? [])];
        if (!files.length) return;
        try {
          setState(`Uploading 0/${files.length}…`);
          const paths = await uploadFiles(files, folder, (d) => setState(`Uploading ${d}/${files.length}…`));
          setState("Saving…");
          await onDone(paths);
          setState(null);
        } catch (err) { setState(err instanceof Error ? err.message : "Upload failed"); }
        e.target.value = "";
      }} />
      <button type="button" className="btn" onClick={() => ref.current?.click()}>{label}</button>
      {state && <small className="muted">{state}</small>}
    </span>
  );
}
