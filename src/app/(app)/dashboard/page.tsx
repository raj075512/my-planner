import Link from "next/link";
import { base, loadOptions, loadPlan, qs, type Search } from "@/lib/data";
import { planSlots } from "@/lib/schedule";
import { postedSince, tracker } from "@/lib/posted";
import { signAll } from "@/lib/media";
import { addDays, dayKey, fmtDay, fmtTime, fmtWeekday, istAlso, relDay } from "@/lib/time";
import { TYPE_LABEL, TYPE_ONE } from "@/lib/types";
import { Card, Empty, Head, Stat, Thumb, TypeTabs, n } from "@/components/ui";
import { Steps } from "@/components/client";
import { IArrow, ICal, ICheck, IChat, IEdit, ILive, IPlus, ISpark, IStack, IExternal } from "@/components/icons";
import { NoAccount } from "@/components/no-account";

export const metadata = { title: "Dashboard" };

// "7a", "3p", "11:30p" for the narrow phone tracker.
const short = (d: Date, tz: string) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: true }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.hour}${p.minute === "00" ? "" : `:${p.minute}`}${(p.dayPeriod ?? "").toLowerCase().startsWith("a") ? "a" : "p"}`;
};

export default async function Dashboard({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { supabase, account, type, lang } = await base(sp);
  if (!account) return <NoAccount />;
  const cur = { account: account.id, type, lang };
  const tz = account.timezone;

  const { slots, items } = await loadPlan(supabase, account.id);
  const mine = items.filter((i) => i.post_type === type);
  const plan = planSlots(slots.filter((s) => s.post_type === type), mine, 7, new Date(), tz);
  const upcoming = plan.filter((p) => p.item).slice(0, 4);
  const empty7 = plan.filter((p) => !p.item).length;
  const opts = await loadOptions(supabase, upcoming.map((p) => p.item!.id));
  const urls = await signAll(supabase, upcoming.flatMap((p) => [p.item!.cover_path, p.item!.media_paths[0]]));

  const since = new Date(Date.now() - 8 * 864e5).toISOString();
  const posts = await postedSince(supabase, account.id, type, since);
  const days = tracker(posts, slots, type, new Date(), tz);
  const postedSlots = days.reduce((a, d) => a + d.cells.filter((c) => c.state === "posted").length, 0);
  const dueSlots = days.reduce((a, d) => a + d.cells.filter((c) => c.state !== "later").length, 0);

  const { data: cm } = await supabase.from("ig_comments").select("sentiment, needs_reply, replied, ig_media!inner(post_type)")
    .eq("account_id", account.id).eq("ig_media.post_type", type).gte("commented_at", new Date(Date.now() - 7 * 864e5).toISOString());
  const comments = cm ?? [];
  const pos = comments.filter((c) => c.sentiment === "positive").length;
  const neu = comments.filter((c) => c.sentiment === "neutral").length;
  const reply = comments.filter((c) => c.needs_reply && !c.replied).length;

  const pre = mine.filter((i) => i.stage === "idea" || i.stage === "script");
  const current = mine.filter((i) => ["production", "ready", "scheduled"].includes(i.stage));
  const live = mine.filter((i) => i.stage === "live").sort((a, b) => (b.posted_at ?? "").localeCompare(a.posted_at ?? "")).slice(0, 5);
  const live7 = posts.length;
  const progress = (s: string) => ({ idea: 10, script: 25, production: 50, ready: 75, scheduled: 90, live: 100 })[s] ?? 0;

  const recs: { title: string; sub: string; href: string }[] = [];
  if (empty7) recs.push({ title: `Add ${empty7} more ${TYPE_LABEL[type].toLowerCase()} for the next 7 days`, sub: `${plan.length - empty7} of ${plan.length} slots have something queued.`, href: `/library${qs(cur, { new: "1" })}` });
  if (reply) recs.push({ title: `Reply to ${reply} comment${reply > 1 ? "s" : ""}`, sub: "Questions and complaints from the last 7 days.", href: `/comments${qs(cur, { filter: "reply" })}` });
  const noPick = mine.filter((i) => i.stage === "ready" && (!i.selected_hook || !i.selected_caption)).length;
  if (noPick) recs.push({ title: `Pick a hook and caption for ${noPick} item${noPick > 1 ? "s" : ""}`, sub: "Ready items need both before they can be posted.", href: `/library${qs(cur, {})}` });
  if (pre.length) recs.push({ title: `Move ${pre.length} idea${pre.length > 1 ? "s" : ""} into production`, sub: "Scripts and ideas waiting in pre-production.", href: `/library${qs(cur, { stage: "idea" })}` });
  if (account.last_sync_error) recs.push({ title: "Instagram sync is failing", sub: account.last_sync_error, href: `/settings${qs(cur, {})}` });
  else if (!account.last_synced_at) recs.push({ title: "Connect Instagram for analytics", sub: "Add the account's IG_TOKEN_… in Netlify to pull reach and comments daily.", href: `/settings${qs(cur, {})}` });

  const today = dayKey(new Date(), tz);
  return (
    <div className="page">
      <Head title="My-Planner Dashboard" sub={`Plan, create and post @${account.username} content.`}>
        <Link className="btn dark" href={`/analytics${qs(cur, {})}`}>Go to Analytics <IArrow size={17} /></Link>
      </Head>
      <TypeTabs type={type} href={(t) => `/dashboard${qs(cur, { type: t })}`} />

      <div className="grid-top">
        <div>
          <div className="sec-h"><h2>{TYPE_LABEL[type]} overview</h2><p className="muted sm">Pipeline, schedule and engagement for {TYPE_LABEL[type].toLowerCase()}.</p></div>
          <div className="stats">
            <Stat icon={<IEdit />} value={mine.filter((i) => i.stage === "ready").length} label="Ready to post" />
            <Stat icon={<ICal />} value={mine.filter((i) => i.stage === "scheduled").length} label="Scheduled" />
            <Stat icon={<ILive />} value={live7} label="Posted (7 days)" />
            <Stat icon={<IStack />} value={plan.filter((p) => p.item).length} label="In queue (7 days)" />
          </div>
        </div>
        <Card className="tracker" icon={<ICal />} title={`Posting tracker · last 7 days`} sub={`${fmtDay(addDays(today, -6))} – ${fmtDay(today)} · ${postedSlots} of ${dueSlots} slots posted`}>
          <div className="trk">
            {days.map((d) => (
              <div key={d.day} className={`trk-d ${d.day === today ? "today" : ""}`}>
                <b>{fmtDay(d.day)}</b><small>{d.day === today ? "Today" : fmtWeekday(d.day)}</small>
                <ul>
                  {d.cells.map((c) => (
                    <li key={c.time} className={c.state} title={c.post ? `${c.post.title} · ${fmtTime(new Date(c.post.when), tz)}` : c.state === "missed" ? "Nothing posted" : "Later"}>
                      <i>{c.state === "posted" && <ICheck size={11} />}</i>
                      {(() => { const d = c.post ? new Date(c.post.when) : new Date(`2000-01-01T${c.time}:00Z`); const z = c.post ? tz : "UTC";
                        const t = <><span className="tf">{fmtTime(d, z)}</span><span className="ts">{short(d, z)}</span></>;
                        return c.post?.link ? <a href={c.post.link} target="_blank" rel="noopener noreferrer">{t}</a> : <span>{t}</span>; })()}
                    </li>
                  ))}
                  {d.extra.map((p, k) => <li key={k} className="posted extra"><i><ICheck size={11} /></i><span><span className="tf">{fmtTime(new Date(p.when), tz)}</span><span className="ts">{short(new Date(p.when), tz)}</span></span></li>)}
                </ul>
              </div>
            ))}
          </div>
          <p className="legend"><span><i className="posted" /> posted</span><span><i className="missed" /> missed</span><span><i className="later" /> later today</span></p>
        </Card>
      </div>

      <div className="grid-mid">
        <Card title={`Upcoming ${TYPE_LABEL[type]}`} sub={`Your next ${TYPE_LABEL[type].toLowerCase()} in posting order.`} action={<Link className="btn sm" href={`/planner${qs(cur, {})}`}>View all <IArrow size={15} /></Link>}>
          {upcoming.length ? (
            <ul className="up">
              {upcoming.map((p, i) => {
                const it = p.item!;
                const hook = opts.find((o) => o.content_id === it.id && o.kind === "hook" && o.idx === (it.selected_hook ?? 1));
                return (
                  <li key={it.id} className={i === 0 ? "next" : ""}>
                    <Link href={`/content/${it.id}${qs(cur, {})}`}><Thumb type={type} url={urls[it.cover_path ?? ""] ?? urls[it.media_paths[0] ?? ""]} /></Link>
                    <div className="up-b">
                      <small className="when">{relDay(p.day, tz)} · {fmtTime(p.when, tz)}{istAlso(p.when, tz) && ` (${istAlso(p.when, tz)})`}</small>
                      <Link href={`/content/${it.id}${qs(cur, {})}`} className="ttl">{it.title}{i === 0 && <em> · do this next</em>}</Link>
                      <Steps id={it.id} stage={it.stage} song={it.song_added} slotIso={p.when.toISOString()} />
                      {hook && <p className="muted sm clip">{hook.body}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : <Empty>Nothing queued. Add a {TYPE_ONE[type].toLowerCase()} in the Content Library.</Empty>}
        </Card>

        <Card title={`Content workflow (${TYPE_LABEL[type]})`} sub="Move content from idea to published.">
          <div className="board">
            <div className="col">
              <h3>Pre-production <span className="cnt">{pre.length}</span></h3><small className="muted">Ideas and scripts.</small>
              <ul>{pre.slice(0, 6).map((i) => <li key={i.id}><Link href={`/content/${i.id}${qs(cur, {})}`}><span className="box" />{i.title} <em className="muted">({i.stage})</em></Link></li>)}</ul>
              <Link className="btn ghost sm full" href={`/library${qs(cur, { new: "1" })}`}><IPlus size={15} /> Add idea</Link>
            </div>
            <div className="col cur">
              <h3>Current <span className="cnt">{current.length}</span></h3><small className="muted">In production or ready to post.</small>
              <ul>{current.slice(0, 6).map((i) => (
                <li key={i.id}><Link href={`/content/${i.id}${qs(cur, {})}`} className="prog-row"><span className="grow">{i.title}</span><small>{progress(i.stage)}%</small></Link>
                  <span className="bar"><span style={{ width: `${progress(i.stage)}%` }} /></span></li>
              ))}</ul>
            </div>
            <div className="col">
              <h3>Post-publication <span className="cnt">{live.length}</span></h3><small className="muted">Live.</small>
              <ul>{live.map((i) => <li key={i.id} className="done"><ICheck size={15} /><Link href={`/content/${i.id}${qs(cur, {})}`} className="grow">{i.title}</Link><small className="muted">{i.posted_at ? fmtDay(dayKey(new Date(i.posted_at), tz)) : ""}</small></li>)}</ul>
              {!live.length && <Empty>Nothing live yet.</Empty>}
            </div>
          </div>
        </Card>
      </div>

      <div className="grid-bot">
        <Card icon={<IChat />} title={`Comments summary (${TYPE_LABEL[type]})`} sub="Across the last 7 days of posts." action={<Link className="btn sm" href={`/comments${qs(cur, {})}`}>View comments <IArrow size={15} /></Link>}>
          <div className="csum">
            <div className="big"><b>{n(comments.length)}</b><span>Total comments</span></div>
            <div><b>{pos}</b><span>Positive</span></div>
            <div><b>{neu}</b><span>Neutral</span></div>
            <div><b>{reply}</b><span>Needs reply</span></div>
          </div>
          {!account.last_synced_at && <p className="muted sm">Comments appear after the first Instagram sync.</p>}
        </Card>
        <Card icon={<ISpark />} title={`Planner recommendations (${TYPE_LABEL[type]})`} sub="Next steps to keep the pipeline on track.">
          {recs.length ? <ul className="recs">{recs.slice(0, 4).map((r, i) => (
            <li key={i} className={i === 0 ? "first" : ""}><Link href={r.href}><span className="dot">{i === 0 ? <ICheck size={13} /> : null}</span><span className="grow"><b>{r.title}</b><small className="muted">{r.sub}</small></span><IArrow size={16} /></Link></li>
          ))}</ul> : <Empty>All caught up.</Empty>}
        </Card>
      </div>
    </div>
  );
}
