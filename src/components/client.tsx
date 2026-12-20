"use client";
import { useState, useTransition } from "react";
import { checkPostedNow, chooseOption, deletePost, makeOne, markScheduled, moveItem, replacePost, saveCaption, setStage, syncNow, setReplied } from "@/app/actions";
import { TYPE_ONE, type PostType, type Stage } from "@/lib/types";
import { ICheck, ICopy, IDown, ICal, ILive, IPlay, IUp, IRefresh, ISpark, ITrash } from "./icons";

export function useAct() {
  const [pending, start] = useTransition();
  return { pending, run: (fn: () => Promise<unknown>) => start(async () => { await fn(); }) };
}

export function Copy({ text, label = "Copy caption", compact = false }: { text: string; label?: string; compact?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={compact ? "icon-btn" : "btn"} aria-label={compact ? label : undefined} title={compact ? (done ? "Copied" : label) : undefined} onClick={async () => {
      try { await navigator.clipboard.writeText(text); } catch {
        const t = document.createElement("textarea"); t.value = text; document.body.append(t); t.select(); document.execCommand("copy"); t.remove();
      }
      setDone(true); setTimeout(() => setDone(false), 1600);
    }}>
      {done ? <ICheck size={compact ? 15 : 18} /> : <ICopy size={compact ? 15 : 18} />}{compact ? null : <> {done ? "Copied" : label}</>}
    </button>
  );
}

/** 📅 Scheduled → ● Live, tap again to undo. (No song step: you add the sound yourself in Instagram.) */
export function Steps({ id, stage, slotIso }: { id: string; stage: Stage; song?: boolean; slotIso?: string | null }) {
  const { pending, run } = useAct();
  const sched = stage === "scheduled" || stage === "live";
  const live = stage === "live";
  return (
    <div className={`steps ${pending ? "busy" : ""}`}>
      <button type="button" className={`chip ${sched ? "on" : ""}`} onClick={() => run(() => sched ? setStage(id, "ready") : markScheduled(id, slotIso ?? null))}><ICal size={15} /> Scheduled</button>
      <button type="button" className={`chip ${live ? "on live" : ""}`} onClick={() => run(() => setStage(id, live ? "scheduled" : "live"))}><ILive size={15} /> Live</button>
    </div>
  );
}

export function Move({ id }: { id: string }) {
  const { pending, run } = useAct();
  return (
    <span className={`move ${pending ? "busy" : ""}`}>
      <button type="button" aria-label="Move earlier" onClick={() => run(() => moveItem(id, -1))}><IUp size={16} /></button>
      <button type="button" aria-label="Move later" onClick={() => run(() => moveItem(id, 1))}><IDown size={16} /></button>
    </span>
  );
}

/** Small reel preview on a board card: tap to play or pause (silent; you add the sound in Instagram). */
export function ThumbVideo({ src, poster }: { src: string; poster?: string }) {
  const [playing, setPlaying] = useState(false);
  return (
    <button type="button" className="mthumb v" aria-label={playing ? "Pause preview" : "Play preview"}
      onClick={(e) => { const v = e.currentTarget.querySelector("video"); if (!v) return; if (v.paused) v.play().catch(() => {}); else v.pause(); }}>
      <video src={poster ? src : `${src}#t=0.5`} poster={poster} muted playsInline loop preload={poster ? "none" : "metadata"}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      {!playing && <span className="mplay" aria-hidden><IPlay size={20} /></span>}
    </button>
  );
}

/** Trash button on a planner row: asks first, then deletes the post and its files. */
export function DeletePost({ id, what, cancel = false }: { id: string; what: string; cancel?: boolean }) {
  const { pending, run } = useAct();
  const ask = cancel ? `Cancel this ${what}? It won't be made.` : `Delete this ${what}? It's removed from the planner with all its files. This can't be undone.`;
  return (
    <button type="button" className={`icon-btn del ${pending ? "busy" : ""}`} aria-label={cancel ? `Cancel this ${what}` : `Delete this ${what}`} title={cancel ? "Cancel" : "Delete"}
      disabled={pending} onClick={() => { if (confirm(ask)) run(() => deletePost(id)); }}>
      {pending ? <span className="spinner" aria-hidden /> : <ITrash size={16} />}
    </button>
  );
}

/** Make one: takes this account's spare post of that type (instant) or asks the next daily run for one. */
export function MakeOne({ accountId, type, spares, label }: { accountId: string; type: PostType; spares: number; label?: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const what = TYPE_ONE[type].toLowerCase();
  return (
    <span className="make-one">
      <button type="button" className="btn sm" disabled={pending} title={spares ? `A ready ${what} goes into the queue now` : `The next daily run makes it (about 11:00 IST)`}
        onClick={() => start(async () => {
          try {
            const r = await makeOne(accountId, type);
            setMsg(r.made === "spare" ? `Added: ${r.title}` : `Asked for: the next daily run makes it`);
          } catch (e) { setMsg(e instanceof Error ? e.message : "Could not make one"); }
        })}>
        {pending ? <span className="spinner" aria-hidden /> : <ISpark size={15} />} {label ?? `Make a ${what}`}
      </button>
      {msg && <small className="muted" role="status">{msg}</small>}
    </span>
  );
}

/** Make new on a post: a new one takes this slot (straight away when a spare is ready), and this one is deleted. */
export function ReplacePost({ id, what, compact = false }: { id: string; what: string; compact?: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="make-one">
      <button type="button" className={compact ? "icon-btn new" : "btn sm"} disabled={pending} title={`Make new: swap this ${what} for a new one`} aria-label={compact ? `Make a new ${what}` : undefined}
        onClick={() => {
          if (!confirm(`Make a new ${what} for this slot? This one is deleted with its files.`)) return;
          start(async () => {
            try {
              const r = await replacePost(id);
              setMsg(r.made === "spare" ? "New one added" : "Asked for: the next daily run makes it");
            } catch (e) { setMsg(e instanceof Error ? e.message : "Could not make a new one"); }
          });
        }}>
        {pending ? <span className="spinner" aria-hidden /> : <ISpark size={15} />}{compact ? null : " Make new"}
      </button>
      {msg && <small className="muted" role="status">{msg}</small>}
    </span>
  );
}

/** The post's one caption: a few lines, tap to read all, one tap to copy. */
export function CaptionBox({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  if (!text) return <p className="muted sm">No caption yet.</p>;
  return (
    <div className="capbox">
      <p className={open ? "" : "clamp"} onClick={() => setOpen(!open)}>{text}</p>
      <Copy text={text} />
    </div>
  );
}

/** Edit the one caption on the post page. */
export function CaptionEditor({ id, text }: { id: string; text: string }) {
  const [v, setV] = useState(text);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); start(async () => { await saveCaption(id, v); setSaved(true); setTimeout(() => setSaved(false), 1500); }); }}>
      <textarea rows={8} value={v} maxLength={2200} onChange={(e) => setV(e.target.value)} aria-label="Caption" />
      <div className="row"><button className="btn primary" disabled={pending || v === text}>{pending && <span className="spinner" aria-hidden />}{pending ? "Saving…" : saved ? "Saved" : "Save caption"}</button><Copy text={v} /></div>
    </form>
  );
}

export function StageSelect({ id, stage }: { id: string; stage: Stage }) {
  const { pending, run } = useAct();
  const list: string[] = ["idea", "script", "production", "ready", "scheduled", "live"];
  if (!list.includes(stage)) list.push(stage); // spare / requested are set by the app
  return (
    <select className="sel" disabled={pending} value={stage} onChange={(e) => run(() => setStage(id, e.target.value as Stage))}>
      {list.map((s) => <option key={s} value={s} disabled={s === "spare" || s === "requested"}>{s[0]!.toUpperCase() + s.slice(1)}</option>)}
    </select>
  );
}

export function PickOption({ id, kind, idx, selected, children }: { id: string; kind: "hook" | "caption"; idx: number; selected: boolean; children: React.ReactNode }) {
  const { pending, run } = useAct();
  return (
    <button type="button" className={`opt ${selected ? "on" : ""} ${pending ? "busy" : ""}`} aria-pressed={selected} onClick={() => run(() => chooseOption(id, kind, idx))}>
      <span className="opt-n">{selected ? <ICheck size={14} /> : idx}</span>
      <span className="opt-b">{children}</span>
    </button>
  );
}

export function SyncButton({ accountId }: { accountId: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="sync">
      <button type="button" className="btn" disabled={pending} onClick={() => start(async () => { const r = await syncNow(accountId); setMsg(r.ok ? `Synced: ${r.detail}` : r.detail); })}>
        <IRefresh size={18} className={pending ? "spin" : ""} /> {pending ? "Syncing…" : "Sync Instagram now"}
      </button>
      {msg && <small className="muted">{msg}</small>}
    </span>
  );
}

export function RepliedToggle({ id, replied }: { id: string; replied: boolean }) {
  const { pending, run } = useAct();
  return (
    <button type="button" className={`chip ${replied ? "on" : ""} ${pending ? "busy" : ""}`} onClick={() => run(() => setReplied(id, !replied))}>
      <ICheck size={14} /> {replied ? "Replied" : "Mark replied"}
    </button>
  );
}

/** Reads the accounts' latest Instagram posts now and ticks the matching planner items Posted. */
export function CheckPosted({ accountId, accountIds }: { accountId?: string; accountIds?: string[] }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const ids = accountIds ?? (accountId ? [accountId] : []);
  return (
    <span className="row">
      <button type="button" className="btn sm" disabled={pending} onClick={() => start(async () => {
        let ticked = 0; const skipped: string[] = [];
        for (const id of ids) {
          const r = await checkPostedNow(id);
          if ("skipped" in r && r.skipped) skipped.push(r.skipped); else ticked += r.ticked ?? 0;
        }
        setMsg(ticked ? `Ticked ${ticked} as posted` : skipped.length === ids.length && skipped.length ? skipped[0]! : "Nothing new posted");
      })}><IRefresh size={15} /> {pending ? "Checking…" : "Check Instagram now"}</button>
      {msg && <small className="muted">{msg}</small>}
    </span>
  );
}
