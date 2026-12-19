"use client";
import { useState, useTransition } from "react";
import { checkPostedNow, chooseOption, markScheduled, moveItem, setSong, setStage, syncNow, setReplied } from "@/app/actions";
import type { Stage } from "@/lib/types";
import { ICheck, ICopy, IDown, IMusic, ICal, ILive, IUp, IRefresh } from "./icons";

export function useAct() {
  const [pending, start] = useTransition();
  return { pending, run: (fn: () => Promise<unknown>) => start(async () => { await fn(); }) };
}

export function Copy({ text, label = "Copy caption" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn" onClick={async () => {
      try { await navigator.clipboard.writeText(text); } catch {
        const t = document.createElement("textarea"); t.value = text; document.body.append(t); t.select(); document.execCommand("copy"); t.remove();
      }
      setDone(true); setTimeout(() => setDone(false), 1600);
    }}>
      {done ? <ICheck size={18} /> : <ICopy size={18} />} {done ? "Copied" : label}
    </button>
  );
}

/** ♫ Song → 📅 Scheduled → ● Live, tap again to undo. */
export function Steps({ id, stage, song, slotIso }: { id: string; stage: Stage; song: boolean; slotIso?: string | null }) {
  const { pending, run } = useAct();
  const sched = stage === "scheduled" || stage === "live";
  const live = stage === "live";
  return (
    <div className={`steps ${pending ? "busy" : ""}`}>
      <button type="button" className={`chip ${song ? "on" : ""}`} onClick={() => run(() => setSong(id, !song))}><IMusic size={15} /> Song</button>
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

export function StageSelect({ id, stage }: { id: string; stage: Stage }) {
  const { pending, run } = useAct();
  return (
    <select className="sel" disabled={pending} value={stage} onChange={(e) => run(() => setStage(id, e.target.value as Stage))}>
      {["idea", "script", "production", "ready", "scheduled", "live"].map((s) => <option key={s} value={s}>{s[0]!.toUpperCase() + s.slice(1)}</option>)}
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

/** Reads the account's latest Instagram posts now and ticks the matching planner items Live. */
export function CheckPosted({ accountId }: { accountId: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <span className="row">
      <button type="button" className="btn sm" disabled={pending} onClick={() => start(async () => {
        const r = await checkPostedNow(accountId);
        setMsg("skipped" in r && r.skipped ? r.skipped : r.ticked ? `Ticked ${r.ticked} as posted` : "Nothing new posted");
      })}><IRefresh size={15} /> {pending ? "Checking…" : "Check Instagram now"}</button>
      {msg && <small className="muted">{msg}</small>}
    </span>
  );
}
