import Link from "next/link";
import { base, loadOptions, one, qs, type Search } from "@/lib/data";
import { planSlots, type PlannedSlot } from "@/lib/schedule";
import { signAll } from "@/lib/media";
import { addDays, dayKey, fmtDay, fmtTime, fmtWeekday, relDay, TZ, tzCity } from "@/lib/time";
import { TYPE_LABEL, TYPE_ONE, type Account, type Item, type Slot } from "@/lib/types";
import { accountLabel, topicOf } from "@/lib/lang";
import { Head, TypeTabs } from "@/components/ui";
import { CaptionBox, DeletePost, MakeOne, ReplacePost } from "@/components/client";
import { ICheck, IDownload } from "@/components/icons";
import { NoAccount } from "@/components/no-account";

export const metadata = { title: "Dashboard" };

type Row = PlannedSlot & { acc: Account };
const VIDEO = /\.(mp4|mov|m4v|webm)$/i;

/**
 * The posting board: every slot of every language account for the picked type, in India time,
 * with the finished post, its one caption, Download, Make new and Delete.
 */
export default async function Dashboard({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { supabase, accounts, type, lang } = await base(sp);
  const shown = accounts.filter((a) => a.active && (!lang || a.language === lang));
  if (!shown.length) return <NoAccount />;
  const days = one(sp.days) === "7" ? 7 : 2;
  const ids = shown.map((a) => a.id);
  const label = (a: Account) => accountLabel(a.username, a.language);

  const [{ data: sRows }, { data: iRows }] = await Promise.all([
    supabase.from("schedule_slots").select("*").in("account_id", ids).eq("post_type", type).order("time_of_day"),
    supabase.from("content_items").select("*").in("account_id", ids).eq("post_type", type).order("queue_position"),
  ]);
  const slots = (sRows ?? []) as Slot[];
  const items = (iRows ?? []) as Item[];
  const now = new Date();
  const today = dayKey(now, TZ);
  const lastDay = addDays(today, days - 1);
  const rows: Row[] = shown
    .flatMap((acc) => planSlots(slots.filter((s) => s.account_id === acc.id), items.filter((i) => i.account_id === acc.id), days + 2, now, acc.timezone).map((p) => ({ ...p, acc })))
    .filter((r) => { const d = dayKey(r.when, TZ); return d >= today && d <= lastDay; })
    .sort((a, b) => a.when.getTime() - b.when.getTime() || label(a.acc).localeCompare(label(b.acc)));

  const filled = rows.filter((r) => r.item).map((r) => r.item!);
  const dayAgo = new Date(now.getTime() - 864e5).toISOString();
  const posted = items.filter((i) => i.stage === "live" && (i.posted_at ?? "") >= dayAgo).sort((a, b) => (b.posted_at ?? "").localeCompare(a.posted_at ?? ""));
  const requested = items.filter((i) => i.stage === "requested");
  const spares = Object.fromEntries(shown.map((a) => [a.id, items.filter((i) => i.account_id === a.id && i.stage === "spare").length]));
  const opts = await loadOptions(supabase, filled.map((i) => i.id));
  const caption = (it: Item) => {
    const caps = opts.filter((o) => o.content_id === it.id && o.kind === "caption");
    return (caps.find((o) => o.idx === (it.selected_caption ?? 1)) ?? caps[0])?.body ?? "";
  };
  const urls = await signAll(supabase, filled.flatMap((i) => [...i.media_paths, i.cover_path]));
  const byDay = new Map<string, Row[]>();
  for (const r of rows) { const d = dayKey(r.when, TZ); byDay.set(d, [...(byDay.get(d) ?? []), r]); }
  const accName = new Map(shown.map((a) => [a.id, a]));
  const what = TYPE_ONE[type].toLowerCase();
  const cur = { type, lang };

  return (
    <div className="page">
      <Head title="Posting board" sub={`Every ${what} slot for ${lang ? label(shown[0]!) : `all ${shown.length} languages`}, in India time. Download it, copy the caption, add your own sound in Instagram.`} />
      <TypeTabs type={type} href={(t) => `/dashboard${qs(cur, { type: t, days: days === 7 ? "7" : null })}`} />
      <div className="filters">
        <Link className={`chip ${!lang ? "on" : ""}`} href={`/dashboard${qs({ type }, { days: days === 7 ? "7" : null })}`}>All languages</Link>
        {accounts.filter((a) => a.active).map((a) => (
          <Link key={a.id} className={`chip ${lang === a.language ? "on" : ""}`} href={`/dashboard${qs({ type, lang: a.language }, { days: days === 7 ? "7" : null })}`}>{label(a)}</Link>
        ))}
        <span className="grow" />
        <Link className={`chip ${days === 2 ? "on" : ""}`} href={`/dashboard${qs(cur, {})}`}>Today + tomorrow</Link>
        <Link className={`chip ${days === 7 ? "on" : ""}`} href={`/dashboard${qs(cur, { days: "7" })}`}>7 days</Link>
      </div>
      <p className="board-sum"><b>{filled.length} of {rows.length}</b> {TYPE_LABEL[type].toLowerCase()} ready{rows.length - filled.length ? <> · <b>{rows.length - filled.length}</b> empty (press Make new, or the daily run fills them at about 11:00)</> : " · every slot is filled"}.</p>

      {requested.length > 0 && (
        <div className="board-note card">
          <b>Being made: {requested.length}</b>
          <ul>{requested.map((it) => <li key={it.id}>{label(accName.get(it.account_id)!)} {what} · asked {relDay(dayKey(new Date(it.created_at), TZ), TZ)} {fmtTime(new Date(it.created_at), TZ)} <DeletePost id={it.id} what={`${what} request`} cancel /></li>)}</ul>
          <small className="muted">The next daily run (about 11:00 IST) makes {requested.length === 1 ? "it" : "them"} first and puts {requested.length === 1 ? "it" : "them"} in the next free slot.</small>
        </div>
      )}

      {[...byDay.entries()].map(([day, list]) => (
        <section key={day} className="bday">
          <h2>{day === today ? "Today" : day === addDays(today, 1) ? "Tomorrow" : fmtWeekday(day)} <span className="muted">{fmtWeekday(day)} {fmtDay(day)}</span> <small className="muted">{list.filter((r) => r.item).length}/{list.length} ready</small></h2>
          <ul className="bgrid">
            {list.map((r, k) => {
              const it = r.item;
              const media = it?.media_paths.filter(Boolean) ?? [];
              const isVideo = !!it && (it.post_type === "reel" || VIDEO.test(media[0] ?? ""));
              return (
                <li key={`${r.acc.id}-${r.when.getTime()}-${k}`} className={`bcard t-${type} ${it ? "" : "empty"}`}>
                  <div className="bcard-h">
                    <span className="blang">{label(r.acc)}</span>
                    <span className="btime"><b>{fmtTime(r.when, TZ)}</b> IST</span>
                  </div>
                  <small className="muted blocal">{fmtTime(r.when, r.acc.timezone)} in {tzCity(r.acc.timezone)} · @{r.acc.username}</small>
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
                      <Link className="btitle" href={`/content/${it.id}${qs({ account: it.account_id, type, lang }, {})}`}>{topicOf(it.title)}</Link>
                      {it.stage === "scheduled" && <span className="badge s-scheduled">Scheduled</span>}
                      <CaptionBox text={caption(it)} />
                      <div className="bact">
                        {media.length > 0 && <a className="btn primary sm" href={`/api/download/${it.id}`}><IDownload size={16} /> {isVideo || media.length === 1 ? "Download" : `Download all ${media.length}`}</a>}
                        <ReplacePost id={it.id} what={what} />
                        <DeletePost id={it.id} what={what} />
                      </div>
                      {!isVideo && media.length > 1 && (
                        <small className="bslides muted">One slide: {media.map((_, i) => <a key={i} href={`/api/download/${it.id}?slide=${i + 1}`}>{i + 1}</a>)}</small>
                      )}
                    </>
                  ) : (
                    <div className="bempty">
                      <p className="muted">Empty slot</p>
                      <MakeOne accountId={r.acc.id} type={type} spares={spares[r.acc.id] ?? 0} label="Make new" />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {!rows.length && <p className="empty">No {what} slots in this window. Add posting times in Settings.</p>}

      <section className="bday posted">
        <h2><ICheck size={18} /> Posted <small className="muted">{posted.length} {TYPE_LABEL[type].toLowerCase()} in the last 24 hours · Instagram is checked every 15 minutes, and posted ones leave the board</small></h2>
        {posted.length ? (
          <ul className="bposted">
            {posted.map((it) => (
              <li key={it.id}>
                <span className="tick" aria-label="Posted"><ICheck size={13} /></span>
                <span className="blang">{label(accName.get(it.account_id)!)}</span>
                <Link className="grow" href={`/content/${it.id}${qs({ account: it.account_id, type, lang }, {})}`}>{topicOf(it.title)}</Link>
                <small className="muted">{it.posted_at ? `${relDay(dayKey(new Date(it.posted_at), TZ), TZ)} ${fmtTime(new Date(it.posted_at), TZ)}` : ""}</small>
                {it.permalink && <a className="muted sm" href={it.permalink} target="_blank" rel="noopener noreferrer">Instagram ↗</a>}
              </li>
            ))}
          </ul>
        ) : <p className="muted sm">Nothing posted in the last 24 hours.</p>}
      </section>
    </div>
  );
}
