"use client";
import { useState, useTransition } from "react";
import { saveSlots } from "@/app/actions";
import { POST_TYPES, TYPE_LABEL, type PostType, type Slot } from "@/lib/types";

const mins = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);

export function SlotsEditor({ accountId, slots }: { accountId: string; slots: Slot[] }) {
  const [state, setState] = useState(() => Object.fromEntries(POST_TYPES.map((t) => [t, slots.filter((s) => s.post_type === t).map((s) => s.time_of_day.slice(0, 5)).sort()])) as Record<PostType, string[]>);
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);

  // Check the whole day: every post should be 2–4 h from the next one.
  const all = POST_TYPES.flatMap((t) => state[t].filter(Boolean).map((time) => ({ t, time }))).sort((a, b) => mins(a.time) - mins(b.time));
  const gaps = all.map((x, i) => {
    const nx = all[(i + 1) % all.length]!;
    const g = ((mins(nx.time) - mins(x.time) + 1440) % 1440) || 1440;
    return { from: x, to: nx, g };
  });
  const tight = gaps.filter((g, i) => g.g < 120 && !(i === gaps.length - 1 && all.length > 1 && g.g === 1440));

  return (
    <div className="stack">
      <div className="grid-3">
        {POST_TYPES.map((t) => (
          <fieldset key={t} className="stack"><legend>{TYPE_LABEL[t]} · {state[t].length}/day</legend>
            {state[t].map((v, i) => (
              <span key={i} className="row">
                <input type="time" className="grow" value={v} onChange={(e) => setState({ ...state, [t]: state[t].map((x, k) => (k === i ? e.target.value : x)) })} />
                <button type="button" className="btn ghost sm" aria-label="Remove" onClick={() => setState({ ...state, [t]: state[t].filter((_, k) => k !== i) })}>✕</button>
              </span>
            ))}
            <button type="button" className="btn ghost sm" onClick={() => setState({ ...state, [t]: [...state[t], "12:00"] })}>+ Add time</button>
          </fieldset>
        ))}
      </div>
      <p className="day-line">{all.map((x, i) => <span key={i} className={`t-${x.t}`}>{x.time} {x.t[0]!.toUpperCase()}</span>)}</p>
      {tight.length > 0 && <p className="note warn">Less than 2 h apart: {tight.map((g) => `${g.from.time} → ${g.to.time}`).join(", ")}.</p>}
      <button className="btn primary" disabled={pending} onClick={() => start(async () => {
        await Promise.all(POST_TYPES.map((t) => saveSlots(accountId, t, state[t])));
        setSaved(true); setTimeout(() => setSaved(false), 1500);
      })}>{pending && <span className="spinner" aria-hidden />}{pending ? "Saving…" : saved ? "Saved" : "Save schedule"}</button>
    </div>
  );
}
