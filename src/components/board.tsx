import Link from "next/link";
import type { Card } from "@/lib/board";
import { addDays, fmtDay, fmtTime, fmtWeekday, TZ } from "@/lib/time";
import { TYPE_ONE, type PostType } from "@/lib/types";
import { accountLabel, topicOf } from "@/lib/lang";
import { qs } from "@/lib/data";
import { Copy, DeletePost, MakeOne, ReplacePost, ThumbVideo } from "./client";
import { ICheck, IDownload } from "./icons";

const VIDEO = /\.(mp4|mov|m4v|webm)$/i;

/**
 * One section per day; inside it one column per posting time in India time (IST),
 * and in each column one small card per language for that time.
 */
export function BoardDays({ cards, today, type, lang, urls, captions, spares }: {
  cards: Card[]; today: string; type: PostType; lang: string | null;
  urls: Record<string, string>; captions: Record<string, string>; spares: Record<string, number>;
}) {
  const what = TYPE_ONE[type].toLowerCase();
  const now = Date.now();
  const byDay = new Map<string, Map<number, Card[]>>();
  for (const c of cards) {
    const cols = byDay.get(c.day) ?? new Map<number, Card[]>();
    const t = c.when.getTime();
    cols.set(t, [...(cols.get(t) ?? []), c]);
    byDay.set(c.day, cols);
  }
  return (
    <>
      {[...byDay.entries()].map(([day, cols]) => {
        const list = [...cols.values()].flat();
        const posted = list.filter((c) => c.state === "posted").length;
        const ready = list.filter((c) => c.state === "queued").length;
        return (
          <section key={day} className="bday">
            <h2>{day === today ? "Today" : day === addDays(today, 1) ? "Tomorrow" : fmtWeekday(day)} <span className="muted">{fmtWeekday(day)} {fmtDay(day)}</span>{" "}
              <small className="muted">{posted ? `${posted} posted · ` : ""}{ready} ready · {list.length} posts</small></h2>
            <div className="tcols">
              {[...cols.entries()].sort((a, b) => a[0] - b[0]).map(([t, col]) => {
                const done = col.filter((c) => c.state === "posted").length;
                const fill = col.filter((c) => c.state === "queued").length;
                const open = col.filter((c) => c.state === "empty").length;
                const missed = col.filter((c) => c.state === "missed").length;
                return (
                  <div key={t} className={`tcol ${t < now - 3600e3 ? "past" : ""}`}>
                    <div className="tcol-h">
                      <span className="tcol-time">{fmtTime(new Date(t), TZ)} <small>IST</small></span>
                      <small className="muted">{done ? `${done} posted · ` : ""}{fill} ready{open ? ` · ${open} empty` : ""}{missed ? ` · ${missed} not posted` : ""}</small>
                    </div>
                    <ul className="tlist">
                      {col.map((c) => <MiniCard key={c.acc.id} c={c} type={type} lang={lang} urls={urls} caption={c.item ? captions[c.item.id] ?? "" : ""} spares={spares[c.acc.id] ?? 0} what={what} />)}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}

function MiniCard({ c, type, lang, urls, caption, spares, what }: { c: Card; type: PostType; lang: string | null; urls: Record<string, string>; caption: string; spares: number; what: string }) {
  const it = c.item;
  const media = it?.media_paths.filter(Boolean) ?? [];
  const isVideo = !!it && (it.post_type === "reel" || VIDEO.test(media[0] ?? ""));
  const href = it ? `/content/${it.id}${qs({ account: it.account_id, type, lang }, {})}` : "";
  const chip = <span className="blang">{accountLabel(c.acc.username, c.acc.language)}</span>;

  if (!it && c.state !== "posted") {
    return (
      <li className={`mcard row-card t-${type} ${c.state}`} title={c.state === "empty" ? "Empty slot" : undefined}>
        {chip}
        {c.state === "missed" ? <span className="muted sm grow">Not posted</span>
          : <MakeOne accountId={c.acc.id} type={type} spares={spares} label="Make new" />}
      </li>
    );
  }

  const thumb = it && media.length ? (
    isVideo
      ? <ThumbVideo src={urls[media[0]!] ?? ""} poster={it.cover_path ? urls[it.cover_path] : undefined} />
      : (
        <div className="mthumb s">
          <div className="bstrip">{media.map((p, i) => <img key={p} src={urls[p]} alt={`Slide ${i + 1}`} loading="lazy" draggable={false} />)}</div>
          {media.length > 1 && <span className="bcount">{media.length}</span>}
        </div>
      )
  ) : c.posted?.thumb ? <div className="mthumb s"><img src={c.posted.thumb} alt="" loading="lazy" /></div>
    : <div className="mthumb none muted">{it ? "No media" : ""}</div>;

  return (
    <li className={`mcard t-${type} ${c.state}`}>
      {thumb}
      <div className="mbody">
        <div className="mhead">
          {chip}
          {c.state === "posted" && c.posted && <span className="mposted"><ICheck size={11} /> Posted {fmtTime(c.posted.when, TZ)}</span>}
          {c.state === "queued" && it?.stage === "scheduled" && <span className="badge s-scheduled">Scheduled</span>}
        </div>
        {it ? <Link className="mtitle" href={href}>{topicOf(it.title)}</Link> : <p className="mtitle">{c.posted?.title}</p>}
        {c.state !== "posted" && it && <p className="mcap" title={caption}>{caption || <span className="muted">No caption yet</span>}</p>}
      </div>
      {c.state === "posted" ? (
        c.posted?.link ? <div className="mact"><a className="muted sm" href={c.posted.link} target="_blank" rel="noopener noreferrer">See on Instagram ↗</a></div> : null
      ) : it ? (
        <div className="mact">
          {media.length > 0 && <a className="btn primary sm" href={`/api/download/${it.id}`} title={isVideo || media.length === 1 ? `Download the ${what}` : `Download all ${media.length} slides (zip)`}><IDownload size={14} /> Download</a>}
          {caption && <a className="btn sm" href={`/api/download/${it.id}?caption=1`} title="Download the caption (.txt)"><IDownload size={14} /> Caption</a>}
          {caption && <Copy text={caption} compact />}
          <ReplacePost id={it.id} what={what} compact />
          <DeletePost id={it.id} what={what} />
        </div>
      ) : null}
    </li>
  );
}
