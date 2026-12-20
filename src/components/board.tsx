import Link from "next/link";
import type { Card } from "@/lib/board";
import { addDays, fmtDay, fmtTime, fmtWeekday, TZ, tzCity } from "@/lib/time";
import { TYPE_ONE, type PostType } from "@/lib/types";
import { accountLabel, topicOf } from "@/lib/lang";
import { qs } from "@/lib/data";
import { CaptionBox, DeletePost, MakeOne, ReplacePost } from "./client";
import { ICheck, IDownload } from "./icons";

const VIDEO = /\.(mp4|mov|m4v|webm)$/i;

/** Day sections of slot cards: the post with Download / Make new / Delete, a small ✓ Posted mark once it's out, Make new on empty slots. */
export function BoardDays({ cards, today, type, lang, urls, captions, spares }: {
  cards: Card[]; today: string; type: PostType; lang: string | null;
  urls: Record<string, string>; captions: Record<string, string>; spares: Record<string, number>;
}) {
  const what = TYPE_ONE[type].toLowerCase();
  const byDay = new Map<string, Card[]>();
  for (const c of cards) byDay.set(c.day, [...(byDay.get(c.day) ?? []), c]);
  return (
    <>
      {[...byDay.entries()].map(([day, list]) => {
        const posted = list.filter((c) => c.state === "posted").length;
        const ready = list.filter((c) => c.state === "queued").length;
        return (
          <section key={day} className="bday">
            <h2>{day === today ? "Today" : day === addDays(today, 1) ? "Tomorrow" : fmtWeekday(day)} <span className="muted">{fmtWeekday(day)} {fmtDay(day)}</span>{" "}
              <small className="muted">{posted ? `${posted} posted · ` : ""}{ready} ready · {list.length} slots</small></h2>
            <ul className="bgrid">
              {list.map((c, k) => <SlotCard key={`${c.acc.id}-${c.when.getTime()}-${k}`} c={c} type={type} lang={lang} urls={urls} caption={c.item ? captions[c.item.id] ?? "" : ""} spares={spares[c.acc.id] ?? 0} what={what} />)}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function SlotCard({ c, type, lang, urls, caption, spares, what }: { c: Card; type: PostType; lang: string | null; urls: Record<string, string>; caption: string; spares: number; what: string }) {
  const it = c.item;
  const media = it?.media_paths.filter(Boolean) ?? [];
  const isVideo = !!it && (it.post_type === "reel" || VIDEO.test(media[0] ?? ""));
  const href = it ? `/content/${it.id}${qs({ account: it.account_id, type, lang }, {})}` : "";
  return (
    <li className={`bcard t-${type} ${c.state}`}>
      <div className="bcard-h">
        <span className="blang">{accountLabel(c.acc.username, c.acc.language)}</span>
        <span className="btime"><b>{fmtTime(c.when, TZ)}</b> IST</span>
      </div>
      <small className="muted blocal">{fmtTime(c.when, c.acc.timezone)} in {tzCity(c.acc.timezone)} · @{c.acc.username}</small>
      {c.state === "posted" && c.posted && (
        <p className="bposted-mark"><span className="tick" aria-hidden><ICheck size={12} /></span> Posted {fmtTime(c.posted.when, TZ)}
          {c.posted.link && <a href={c.posted.link} target="_blank" rel="noopener noreferrer">Instagram ↗</a>}</p>
      )}
      {it ? (
        <>
          {!media.length ? <div className="bmedia none muted">No media yet</div>
            : isVideo ? (
              <div className="bmedia v">
                {it.cover_path && urls[it.cover_path]
                  ? <video src={urls[media[0]!]} poster={urls[it.cover_path]} controls playsInline preload="none" />
                  : <video src={`${urls[media[0]!] ?? ""}#t=0.5`} controls playsInline preload="metadata" />}
              </div>
            ) : (
              <div className="bmedia s">
                <div className="bstrip">{media.map((p, i) => <img key={p} src={urls[p]} alt={`Slide ${i + 1}`} loading="lazy" draggable={false} />)}</div>
                <span className="bcount">{media.length} slides · swipe</span>
              </div>
            )}
          <Link className="btitle" href={href}>{topicOf(it.title)}</Link>
          {c.state === "queued" && it.stage === "scheduled" && <span className="badge s-scheduled">Scheduled</span>}
          {c.state !== "posted" && <CaptionBox text={caption} />}
          {c.state !== "posted" && (
            <div className="bact">
              {media.length > 0 && <a className="btn primary sm" href={`/api/download/${it.id}`}><IDownload size={16} /> {isVideo || media.length === 1 ? "Download" : `Download all ${media.length}`}</a>}
              <ReplacePost id={it.id} what={what} />
              <DeletePost id={it.id} what={what} />
            </div>
          )}
          {c.state !== "posted" && !isVideo && media.length > 1 && (
            <small className="bslides muted">One slide: {media.map((_, i) => <a key={i} href={`/api/download/${it.id}?slide=${i + 1}`}>{i + 1}</a>)}</small>
          )}
        </>
      ) : c.state === "posted" && c.posted ? (
        <>
          {c.posted.thumb ? <div className="bmedia s small"><img src={c.posted.thumb} alt="" loading="lazy" /></div> : null}
          <p className="btitle">{c.posted.title}</p>
          <small className="muted">Posted straight on Instagram</small>
        </>
      ) : c.state === "missed" ? (
        <div className="bempty"><p className="muted">Not posted</p></div>
      ) : (
        <div className="bempty">
          <p className="muted">Empty slot</p>
          <MakeOne accountId={c.acc.id} type={type} spares={spares} label="Make new" />
        </div>
      )}
    </li>
  );
}
