"use client";
import { useRef, useState, useTransition } from "react";
import { setIgSong } from "@/app/actions";
import type { TrendingSong } from "@/lib/types";
import { langLabel } from "@/lib/lang";
import { IMusic } from "./icons";

const LANG: Record<string, string> = { en: "UK", es: "Spain", pt: "Brazil", de: "Germany", fr: "France", ja: "Japan" };

/** This week's top 5 Instagram songs for the account's language. Listen to Apple's 30 s clip, pick one. */
export function TrendingSongs({ id, language, songs, selected }: { id: string; language: string; songs: TrendingSong[]; selected: string | null }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [pick, setPick] = useState(selected);
  const [pending, run] = useTransition();

  function listen(s: TrendingSong) {
    if (!s.preview_url) return;
    if (playing === s.id) { audio.current?.pause(); setPlaying(null); return; }
    audio.current?.pause();
    const a = new Audio(s.preview_url);
    a.onended = () => setPlaying(null);
    audio.current = a;
    a.play().then(() => setPlaying(s.id)).catch(() => setPlaying(null));
  }
  function choose(s: TrendingSong | null) {
    const next = s && pick !== s.id ? s.id : null;
    setPick(next);
    run(() => setIgSong(id, next));
  }

  if (!songs.length) return <p className="empty">No list for this language yet. Ask Claude to refresh this week&apos;s songs.</p>;
  return (
    <div className="tsongs">
      <small className="muted">Top 5 for {langLabel(language)} · {LANG[language] ?? language}, week of {new Date(songs[0]!.week_of).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}. Check the ↗ trend arrow in Instagram&apos;s music picker before posting.</small>
      {songs.map((s) => (
        <div key={s.id} className={`tsong ${pick === s.id ? "on" : ""}`}>
          <button type="button" className={`tsong-play ${playing === s.id ? "on" : ""}`} disabled={!s.preview_url} onClick={() => listen(s)}
            aria-label={s.preview_url ? (playing === s.id ? `Stop ${s.title}` : `Listen to ${s.title}`) : "No clip: listen in Instagram"} title={s.preview_url ? "30-second clip from Apple Music" : "Instagram-only track: listen in the app"}>
            {playing === s.id ? <span className="igp-pause sm" aria-hidden /> : <span className="tri" aria-hidden />}
          </button>
          <button type="button" className="tsong-b" onClick={() => choose(s)} disabled={pending}>
            <b>{s.rank}. {s.title}</b><span>{s.artist}</span>
            <small>{s.source_url ? <a href={s.source_url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>{s.basis}</a> : s.basis}</small>
          </button>
          <span className="tsong-pick" aria-hidden>{pick === s.id ? "✓" : ""}</span>
        </div>
      ))}
      {songs.some((s) => s.apple_url) && <small className="muted"><IMusic size={11} /> Clips: Apple Music previews.</small>}
    </div>
  );
}
