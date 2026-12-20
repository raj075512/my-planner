import Link from "next/link";
import { base, one, qs, type Search } from "@/lib/data";
import { loadBoard } from "@/lib/board";
import { dayKey, fmtTime, relDay, TZ } from "@/lib/time";
import { TYPE_LABEL, TYPE_ONE, type Account } from "@/lib/types";
import { accountLabel, topicOf } from "@/lib/lang";
import { Head, TypeTabs } from "@/components/ui";
import { DeletePost } from "@/components/client";
import { BoardDays } from "@/components/board";
import { ICheck } from "@/components/icons";
import { NoAccount } from "@/components/no-account";

export const metadata = { title: "Dashboard" };

/**
 * The posting board: every slot of every language account for the picked type, in India time,
 * with the finished post, its one caption, Download, Make new and Delete; posted slots keep a ✓.
 */
export default async function Dashboard({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { supabase, accounts, type, lang } = await base(sp);
  const shown = accounts.filter((a) => a.active && (!lang || a.language === lang));
  if (!shown.length) return <NoAccount />;
  const days = one(sp.days) === "7" ? 7 : 2;
  const label = (a: Account) => accountLabel(a.username, a.language);
  const b = await loadBoard(supabase, shown, type, days);
  const accName = new Map(shown.map((a) => [a.id, a]));
  const what = TYPE_ONE[type].toLowerCase();
  const cur = { type, lang };
  const dq = days === 7 ? "7" : null;
  const open = b.cards.filter((c) => c.state === "empty").length;

  return (
    <div className="page">
      <Head title="Posting board" sub={`Every ${what} slot for ${lang ? label(shown[0]!) : `all ${shown.length} languages`}, one column per posting time in India time (IST). Download it, copy the caption, add your own sound in Instagram.`} />
      <TypeTabs type={type} href={(t) => `/dashboard${qs(cur, { type: t, days: dq })}`} />
      <div className="filters">
        <Link className={`chip ${!lang ? "on" : ""}`} href={`/dashboard${qs({ type }, { days: dq })}`}>All languages</Link>
        {accounts.filter((a) => a.active).map((a) => (
          <Link key={a.id} className={`chip ${lang === a.language ? "on" : ""}`} href={`/dashboard${qs({ type, lang: a.language }, { days: dq })}`}>{label(a)}</Link>
        ))}
        <span className="grow" />
        <Link className={`chip ${days === 2 ? "on" : ""}`} href={`/dashboard${qs(cur, {})}`}>Today + tomorrow</Link>
        <Link className={`chip ${days === 7 ? "on" : ""}`} href={`/dashboard${qs(cur, { days: "7" })}`}>7 days</Link>
      </div>
      <p className="board-sum"><b>{b.cards.filter((c) => c.state === "posted").length}</b> posted ✓ · <b>{b.cards.filter((c) => c.state === "queued").length}</b> ready{open ? <> · <b>{open}</b> empty (press Make new, or the daily run fills them at about 11:00)</> : ""}.</p>

      {b.requested.length > 0 && (
        <div className="board-note card">
          <b>Being made: {b.requested.length}</b>
          <ul>{b.requested.map((it) => <li key={it.id}>{label(accName.get(it.account_id)!)} {what} · asked {relDay(dayKey(new Date(it.created_at), TZ), TZ)} {fmtTime(new Date(it.created_at), TZ)} <DeletePost id={it.id} what={`${what} request`} cancel /></li>)}</ul>
          <small className="muted">The next daily run (about 11:00 IST) makes {b.requested.length === 1 ? "it" : "them"} first and puts {b.requested.length === 1 ? "it" : "them"} in the next free slot.</small>
        </div>
      )}

      <BoardDays cards={b.cards} today={b.today} type={type} lang={lang} urls={b.urls} captions={b.captions} spares={b.spares} />
      {!b.cards.length && <p className="empty">No {what} slots in this window. Add posting times in Settings.</p>}

      <section className="bday posted">
        <h2><ICheck size={18} /> Posted <small className="muted">{b.postedRecent.length} {TYPE_LABEL[type].toLowerCase()} in the last 24 hours · Instagram is checked every 15 minutes</small></h2>
        {b.postedRecent.length ? (
          <ul className="bposted">
            {b.postedRecent.map((it) => (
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
