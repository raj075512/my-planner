import Link from "next/link";
import { base, one, qs, type Search } from "@/lib/data";
import { loadBoard } from "@/lib/board";
import { dayKey, fmtTime, relDay, TZ } from "@/lib/time";
import { TYPE_LABEL, TYPE_ONE, type Account } from "@/lib/types";
import { accountLabel } from "@/lib/lang";
import { Head, TypeTabs } from "@/components/ui";
import { CheckPosted, DeletePost } from "@/components/client";
import { BoardDays } from "@/components/board";
import { ICheck, IPlus } from "@/components/icons";
import { NoAccount } from "@/components/no-account";

export const metadata = { title: "Planner" };

/**
 * Every slot of the picked type (Reels by default) for all languages, or one language, starting today in India time.
 * Posted slots keep their place with a ✓; open slots ahead get Make new.
 */
export default async function Planner({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { supabase, accounts, type, lang } = await base(sp);
  const shown = accounts.filter((a) => a.active && (!lang || a.language === lang));
  if (!shown.length) return <NoAccount />;
  const days = ({ "1": 1, "7": 7 } as Record<string, number>)[one(sp.days) ?? ""] ?? 2; // default: today + tomorrow
  const label = (a: Account) => accountLabel(a.username, a.language);
  const b = await loadBoard(supabase, shown, type, days);
  const what = TYPE_ONE[type].toLowerCase();
  const cur = { type, lang };
  const dq = days === 2 ? null : String(days);
  const n = { posted: b.cards.filter((c) => c.state === "posted").length, ready: b.cards.filter((c) => c.state === "queued").length,
    empty: b.cards.filter((c) => c.state === "empty").length, missed: b.cards.filter((c) => c.state === "missed").length };
  const accName = new Map(shown.map((a) => [a.id, a]));

  return (
    <div className="page">
      <Head title="Planner" sub={`${TYPE_LABEL[type]} for ${lang ? label(shown[0]!) : `all ${shown.length} languages`}, one column per posting time, in India time (IST). Daily per language: 1 reel (6 PM), 2 carousels (11 AM, 7 PM), 2 slideshows (1 PM, 9 PM). Posts not posted are removed 24 h after their time.`}>
        <Link className="btn" href={`/library${qs({ type, lang }, { new: "1" })}`}><IPlus size={17} /> Add your own</Link>
      </Head>
      <TypeTabs type={type} href={(t) => `/planner${qs(cur, { type: t, days: dq })}`} />
      <div className="filters">
        <Link className={`chip ${!lang ? "on" : ""}`} href={`/planner${qs({ type }, { days: dq })}`}>All languages</Link>
        {accounts.filter((a) => a.active).map((a) => (
          <Link key={a.id} className={`chip ${lang === a.language ? "on" : ""}`} href={`/planner${qs({ type, lang: a.language }, { days: dq })}`}>{label(a)}</Link>
        ))}
        <span className="grow" />
        {([2, 1, 7] as const).map((d) => <Link key={d} className={`chip ${days === d ? "on" : ""}`} href={`/planner${qs(cur, { days: d === 2 ? null : String(d) })}`}>{d === 2 ? "Today + tomorrow" : d === 1 ? "Today only" : "7 days"}</Link>)}
      </div>
      <div className="row wrap board-sum">
        <span className="grow"><b>{b.cards.length}</b> {what} slots{days === 1 ? " today" : days === 2 ? " today + tomorrow" : ""}: <b>{n.posted}</b> posted ✓ · <b>{n.ready}</b> ready · <b>{n.empty}</b> empty{n.missed ? <> · <b>{n.missed}</b> not posted</> : null}</span>
        <CheckPosted accountIds={shown.map((a) => a.id)} />
      </div>

      {b.requested.length > 0 && (
        <div className="board-note card">
          <b>Being made: {b.requested.length}</b>
          <ul>{b.requested.map((it) => <li key={it.id}>{label(accName.get(it.account_id)!)} {what} · asked {relDay(dayKey(new Date(it.created_at), TZ), TZ)} {fmtTime(new Date(it.created_at), TZ)} <DeletePost id={it.id} what={`${what} request`} cancel /></li>)}</ul>
          <small className="muted">The next daily run (about 11:00 IST) makes {b.requested.length === 1 ? "it" : "them"} first and puts {b.requested.length === 1 ? "it" : "them"} in the next free slot.</small>
        </div>
      )}

      <BoardDays cards={b.cards} today={b.today} type={type} lang={lang} urls={b.urls} captions={b.captions} spares={b.spares} />
      {!b.cards.length && <p className="empty">No {what} slots in this window. Add posting times in Settings.</p>}

      {b.extra.length > 0 && (
        <section className="bday posted">
          <h2><ICheck size={18} /> Also posted today <small className="muted">not near any of the set times</small></h2>
          <ul className="bposted">
            {b.extra.map((p, i) => (
              <li key={i}><span className="tick" aria-label="Posted"><ICheck size={13} /></span><span className="blang">{label(p.acc)}</span>
                <span className="grow">{p.title}</span><small className="muted">{fmtTime(p.when, TZ)} IST</small>
                {p.link && <a className="muted sm" href={p.link} target="_blank" rel="noopener noreferrer">Instagram ↗</a>}</li>
            ))}
          </ul>
        </section>
      )}

      <details className="howto card">
        <summary>How to post one (about a minute)</summary>
        <ol>
          <li>Press <b>Download</b> on the card (the file is named time-date-name-type-language) and <b>Copy caption</b>.</li>
          <li>Instagram → + → pick the media → add your own sound in Instagram.</li>
          <li>Paste the caption → Share, or schedule it for the slot time.</li>
          <li>Once it&apos;s live, the planner sees it within 15 minutes and marks that card <b>✓ Posted</b> (or press Check Instagram now).</li>
        </ol>
      </details>
    </div>
  );
}
