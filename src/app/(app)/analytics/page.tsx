import Link from "next/link";
import { base, qs, type Search, one } from "@/lib/data";
import { dailyReach, er, heat, postStats, totals } from "@/lib/analytics";
import { ago, tzCity } from "@/lib/time";
import { TYPE_LABEL, type PostType } from "@/lib/types";
import { Card, Empty, Head, TypeTabs, n } from "@/components/ui";
import { LineChart } from "@/components/charts";
import { SyncButton } from "@/components/client";
import { langLabel } from "@/lib/lang";
import { NoAccount } from "@/components/no-account";

export const metadata = { title: "Analytics" };

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const BLOCKS = ["12a", "3a", "6a", "9a", "12p", "3p", "6p", "9p"];
const pct = (v: number | null) => (v == null ? "—" : `${(v * 100).toFixed(1)}%`);

function Delta({ now, prev, pp }: { now: number | null; prev: number | null; pp?: boolean }) {
  if (now == null || prev == null || (!pp && prev === 0)) return <small className="muted">no earlier data</small>;
  const d = pp ? (now - prev) * 100 : ((now - prev) / prev) * 100;
  const up = d >= 0;
  return <small className={`delta ${up ? "up" : "down"}`}>{up ? "↑" : "↓"} {Math.abs(d).toFixed(1)}{pp ? " pp" : "%"}</small>;
}

export default async function Analytics({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { supabase, account, accounts, type, lang } = await base(sp);
  if (!account) return <NoAccount />;
  const range = [7, 28, 90].includes(Number(one(sp.range))) ? Number(one(sp.range)) : 28;
  const scope = one(sp.scope) === "all" ? "all" : "one";
  const group = accounts.filter((a) => !lang || a.language === lang);
  const ids = scope === "all" ? group.map((a) => a.id) : [account.id];
  const cur = { account: account.id, type, lang };
  const keep = { range: range === 28 ? null : String(range), scope: scope === "all" ? "all" : null };
  const tz = account.timezone;

  const now = Date.now();
  const from = new Date(now - range * 864e5).toISOString(), prevFrom = new Date(now - 2 * range * 864e5).toISOString(), to = new Date(now + 864e5).toISOString();
  const [ps, prev, reach] = await Promise.all([
    postStats(supabase, ids, type, from, to),
    postStats(supabase, ids, type, prevFrom, from),
    dailyReach(supabase, ids, range, tz),
  ]);
  const t = totals(ps), p = totals(prev);
  const top = [...ps].sort((a, b) => b.views - a.views || b.reach - a.reach).slice(0, 8);
  const grid = heat(ps, tz);
  const maxHeat = Math.max(0, ...grid.flat().map((c) => c.avg ?? 0));
  const best = grid.flatMap((row, d) => row.map((c, b) => ({ d, b, ...c }))).filter((c) => c.n > 0).sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0)).slice(0, 3);

  const { data: cm } = await supabase.from("ig_comments").select("sentiment, needs_reply, ig_media!inner(post_type)").in("account_id", ids)
    .eq("ig_media.post_type", type).gte("commented_at", from);
  const comments = cm ?? [];
  const positive = comments.length ? comments.filter((c) => c.sentiment === "positive").length / comments.length : null;

  const perAccount = scope === "all" ? await Promise.all(group.map(async (a) => ({ a, t: totals(await postStats(supabase, [a.id], type, from, to)) }))) : [];
  const avgEr = ps.length ? ps.reduce((s, x) => s + er(x), 0) / ps.length : 0;
  const recs: string[] = [];
  if (best[0] && ps.length >= 5) recs.push(`Your ${TYPE_LABEL[type].toLowerCase()} posted ${DAYS[best[0].d]} around ${BLOCKS[best[0].b]} reach the most people on average (${n(Math.round(best[0].avg ?? 0))} per post).`);
  const strong = ps.filter((x) => er(x) > avgEr * 1.3);
  if (strong.length && ps.length >= 5) recs.push(`${strong.length} post${strong.length > 1 ? "s" : ""} beat the average engagement by 30%+. Reuse their hook style: “${(strong[0]!.caption ?? "").split("\n")[0]!.slice(0, 60)}”.`);
  if (type === "reel" && ps.some((x) => x.avg_watch_ms)) {
    const avgW = ps.filter((x) => x.avg_watch_ms).reduce((s, x) => s + (x.avg_watch_ms ?? 0), 0) / ps.filter((x) => x.avg_watch_ms).length;
    recs.push(`Average watch time is ${(avgW / 1000).toFixed(1)} s. Keep the key message inside the first ${Math.max(2, Math.floor(avgW / 1000))} seconds.`);
  }

  const syncedOnce = accounts.some((a) => ids.includes(a.id) && a.last_synced_at);
  const scopeName = scope === "all" ? `${group.length} account${group.length > 1 ? "s" : ""}${lang ? ` (${langLabel(lang)})` : ""}` : `@${account.username}`;

  return (
    <div className="page">
      <Head title={`${TYPE_LABEL[type]} Analytics`} sub={`Performance for ${scopeName}, last ${range} days.`}>
        <div className="seg">{[7, 28, 90].map((r) => <Link key={r} className={r === range ? "on" : ""} href={`/analytics${qs(cur, { ...keep, range: r === 28 ? null : String(r) })}`}>{r} days</Link>)}</div>
        {group.length > 1 && <div className="seg">
          <Link className={scope === "one" ? "on" : ""} href={`/analytics${qs(cur, { ...keep, scope: null })}`}>This account</Link>
          <Link className={scope === "all" ? "on" : ""} href={`/analytics${qs(cur, { ...keep, scope: "all" })}`}>All{lang ? ` ${langLabel(lang)}` : ""}</Link>
        </div>}
      </Head>
      <TypeTabs type={type} href={(x: PostType) => `/analytics${qs(cur, { ...keep, type: x })}`} />

      {!syncedOnce && (
        <div className="note warn row">
          <span className="grow">No Instagram data yet. Numbers fill in after the first sync{account.last_sync_error ? ` (last error: ${account.last_sync_error})` : ""}.</span>
          <SyncButton accountId={account.id} />
        </div>
      )}
      {syncedOnce && account.last_synced_at && <p className="muted sm">Last synced {ago(account.last_synced_at)}.</p>}

      <div className="kpis">
        <div className="kpi hi"><span>{TYPE_LABEL[type]} published</span><b>{t.posts}</b><Delta now={t.posts} prev={p.posts} /></div>
        <div className="kpi"><span>Total reach</span><b>{n(t.reach)}</b><Delta now={t.reach} prev={p.reach} /></div>
        <div className="kpi"><span>Total views</span><b>{n(t.views)}</b><Delta now={t.views} prev={p.views} /></div>
        {type === "reel"
          ? <div className="kpi"><span>Watch time</span><b>{t.watchHours.toFixed(1)} h</b><Delta now={t.watchHours} prev={p.watchHours} /></div>
          : <div className="kpi"><span>Saves</span><b>{n(t.saves)}</b><Delta now={t.saves} prev={p.saves} /></div>}
        <div className="kpi"><span>Engagement rate</span><b>{pct(t.er)}</b><Delta now={t.er} prev={p.er} pp /></div>
      </div>
      <p className="muted sm">Compared with posts from the {range} days before. Engagement rate = (likes + comments + shares + saves) ÷ reach.</p>

      <div className="grid-an">
        <Card title="Daily reach" sub={`Accounts reached per day · ${scopeName} (all post types)`}>
          {reach.some((r) => r.value != null) ? <LineChart points={reach} label="Accounts reached" /> : <Empty>Daily reach appears after the first sync.</Empty>}
        </Card>
        <Card title={`Best posting times (${TYPE_LABEL[type]})`} sub={`Average reach per post, by weekday and 3-hour block (${tzCity(tz)} time).`}>
          {ps.length ? (
            <div className="heat-wrap">
              <table className="heat">
                <thead><tr><th />{BLOCKS.map((b) => <th key={b}>{b}</th>)}</tr></thead>
                <tbody>{grid.map((row, d) => (
                  <tr key={d}><th>{DAYS[d]}</th>{row.map((c, b) => (
                    <td key={b} title={c.n ? `${DAYS[d]} ${BLOCKS[b]}: ${c.n} post${c.n > 1 ? "s" : ""}, avg reach ${Math.round(c.avg ?? 0).toLocaleString("en-IN")}` : `${DAYS[d]} ${BLOCKS[b]}: no posts`}
                      style={{ ["--a" as string]: c.avg != null && maxHeat ? 0.12 + 0.88 * (c.avg / maxHeat) : 0 }} className={c.n ? "has" : ""} />
                  ))}</tr>
                ))}</tbody>
              </table>
              <ol className="best">{best.map((b, i) => <li key={i} className={i === 0 ? "first" : ""}><b>{DAYS[b.d]} · {BLOCKS[b.b]}</b><small className="muted">{n(Math.round(b.avg ?? 0))} avg · {b.n} post{b.n > 1 ? "s" : ""}</small></li>)}</ol>
            </div>
          ) : <Empty>Needs posts to compare.</Empty>}
        </Card>
      </div>

      <div className="grid-3c">
        <Card title="Audience engagement" sub={`Share of reach · ${pct(t.er)} overall`}>
          {t.reach ? (
            <ul className="hbars">{([["Likes", t.likes], ["Comments", t.comments], ["Shares", t.shares], ["Saves", t.saves]] as const).map(([k, v]) => (
              <li key={k}><span>{k}</span><span className="hb"><span style={{ width: `${Math.min(100, (v / Math.max(1, t.likes, t.comments, t.shares, t.saves)) * 100)}%` }} /></span><b>{n(v)}</b><small className="muted">{pct(v / t.reach)}</small></li>
            ))}</ul>
          ) : <Empty>No reach data yet.</Empty>}
        </Card>
        <Card title="Comment insights" sub={`${n(comments.length)} comments in ${range} days`}>
          {comments.length ? (
            <ul className="hbars">{(["positive", "neutral", "negative"] as const).map((s) => {
              const c = comments.filter((x) => x.sentiment === s).length;
              return <li key={s}><span className="cap">{s}</span><span className="hb"><span style={{ width: `${(c / comments.length) * 100}%` }} /></span><b>{c}</b><small className="muted">{pct(c / comments.length)}</small></li>;
            })}
              <li><span>Need reply</span><span className="hb" /><b>{comments.filter((c) => c.needs_reply).length}</b><small /></li>
            </ul>
          ) : <Empty>No comments yet.</Empty>}
          {positive != null && <p className="muted sm">Sentiment uses simple word rules.</p>}
        </Card>
        <Card title="Reach & watch time">
          <div className="pair">
            <div><span className="muted sm">Average reach per post</span><b>{t.posts ? n(Math.round(t.reach / t.posts)) : "—"}</b><Delta now={t.posts ? t.reach / t.posts : null} prev={p.posts ? p.reach / p.posts : null} /></div>
            {type === "reel" && <div><span className="muted sm">Average watch time</span><b>{(() => { const w = ps.filter((x) => x.avg_watch_ms); return w.length ? `${(w.reduce((s, x) => s + (x.avg_watch_ms ?? 0), 0) / w.length / 1000).toFixed(1)} s` : "—"; })()}</b></div>}
            {type !== "reel" && <div><span className="muted sm">Shares per post</span><b>{t.posts ? (t.shares / t.posts).toFixed(1) : "—"}</b></div>}
          </div>
        </Card>
      </div>

      <div className="grid-an">
        <Card title={`Top-performing ${TYPE_LABEL[type].toLowerCase()}`} sub="Sorted by views.">
          {top.length ? (
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Post</th><th>Posted</th><th className="r">Views</th><th className="r">Reach</th><th className="r">Eng. rate</th></tr></thead>
              <tbody>{top.map((x, i) => (
                <tr key={x.id}>
                  <td><a href={x.permalink ?? "#"} target="_blank" rel="noopener noreferrer" className="row">{x.thumbnail_url && <img src={x.thumbnail_url} alt="" width={36} height={36} className="mini" />}<span className="clip">{(x.caption ?? "Untitled").split("\n")[0]}</span></a></td>
                  <td className="muted">{new Date(x.posted_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: tz })}</td>
                  <td className={`r ${i === 0 ? "hl" : ""}`}>{n(x.views)}</td><td className="r">{n(x.reach)}</td><td className="r">{pct(er(x))}</td>
                </tr>
              ))}</tbody>
            </table></div>
          ) : <Empty>No posts in this period.</Empty>}
        </Card>
        <Card title="What the numbers say" className="dark-card">
          {recs.length ? <ul className="recs-d">{recs.map((r, i) => <li key={i}>{r}</li>)}</ul>
            : <p>Recommendations appear once there are at least 5 synced {TYPE_LABEL[type].toLowerCase()} in this period. Nothing here is guessed.</p>}
        </Card>
      </div>

      {scope === "all" && perAccount.length > 1 && (
        <Card title="By account" sub="Same period and post type, per account.">
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Account</th><th>Language</th><th className="r">Posts</th><th className="r">Reach</th><th className="r">Views</th><th className="r">Eng. rate</th></tr></thead>
            <tbody>{perAccount.map(({ a, t: at }) => (
              <tr key={a.id}><td>@{a.username}</td><td>{langLabel(a.language)}</td><td className="r">{at.posts}</td><td className="r">{n(at.reach)}</td><td className="r">{n(at.views)}</td><td className="r">{pct(at.er)}</td></tr>
            ))}</tbody>
          </table></div>
        </Card>
      )}
    </div>
  );
}
