import Link from "next/link";
import { base, loadOptions, loadPlan, qs, type Search, one } from "@/lib/data";
import { planSlots } from "@/lib/schedule";
import { signAll } from "@/lib/media";
import { dayKey, fmtTime, istAlso, relDay, tzCity } from "@/lib/time";
import { POST_TYPES, TYPE_ONE, type PostType } from "@/lib/types";
import { Head, Thumb, TYPE_ICON } from "@/components/ui";
import { CheckPosted, Copy, DeletePost, MakeOne, Move, Steps } from "@/components/client";
import { ICheck, IPlus } from "@/components/icons";
import { NoAccount } from "@/components/no-account";

export const metadata = { title: "Planner" };

export default async function Planner({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { supabase, account, type, lang } = await base(sp);
  if (!account) return <NoAccount />;
  const tz = account.timezone;
  const cur = { account: account.id, type, lang };
  const show = (one(sp.show) ?? "all") as PostType | "all";
  const days = Math.min(Number(one(sp.days) ?? 7) || 7, 30);

  const { slots, items } = await loadPlan(supabase, account.id);
  const plan = planSlots(slots.filter((s) => show === "all" || s.post_type === show), items, days, new Date(), tz);
  const filled = plan.filter((p) => p.item).map((p) => p.item!);
  const opts = await loadOptions(supabase, filled.map((i) => i.id));
  // Posted in the last 7 days (ticked by the 15-minute Instagram check, or by hand): shown in their own list with a tick.
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  const posted = items.filter((i) => i.stage === "live" && (show === "all" || i.post_type === show) && (i.posted_at ?? "") >= weekAgo)
    .sort((a, b) => (b.posted_at ?? "").localeCompare(a.posted_at ?? ""));
  const urls = await signAll(supabase, [...filled, ...posted].flatMap((i) => [i.cover_path, i.media_paths[0]]));
  const byDay = new Map<string, typeof plan>();
  for (const p of plan) byDay.set(p.day, [...(byDay.get(p.day) ?? []), p]);
  const firstOpen = plan.find((p) => p.item && p.item.stage !== "scheduled" && p.item.stage !== "live")?.item?.id;
  // Make one: spares are made ahead by the daily run; requests wait for the next run.
  const spares = Object.fromEntries(POST_TYPES.map((t) => [t, items.filter((i) => i.stage === "spare" && i.post_type === t).length])) as Record<PostType, number>;
  const requested = items.filter((i) => i.stage === "requested" && (show === "all" || i.post_type === show));
  const perDay = POST_TYPES.map((t) => `${slots.filter((s) => s.post_type === t).length} ${TYPE_ONE[t].toLowerCase()}${slots.filter((s) => s.post_type === t).length === 1 ? "" : "s"}`).join(" · ");

  return (
    <div className="page">
      <Head title="Planner" sub={`Every slot for @${account.username}, in ${tzCity(tz)} time${tz === "Asia/Kolkata" ? "" : " (IST shown in grey)"}. Per day: ${perDay}.`}>
        <Link className="btn primary" href={`/library${qs(cur, { new: "1" })}`}><IPlus size={17} /> New content</Link>
      </Head>
      <div className="filters">
        {(["all", ...POST_TYPES] as const).map((t) => (
          <Link key={t} className={`chip ${show === t ? "on" : ""}`} href={`/planner${qs(cur, { show: t === "all" ? null : t, days: days === 7 ? null : String(days) })}`}>{t === "all" ? "All" : TYPE_ONE[t]}</Link>
        ))}
        <span className="grow" />
        {[7, 14, 30].map((d) => <Link key={d} className={`chip ${days === d ? "on" : ""}`} href={`/planner${qs(cur, { show: show === "all" ? null : show, days: d === 7 ? null : String(d) })}`}>{d} days</Link>)}
      </div>
      <div className="make-bar card">
        <div className="grow"><b>Make one</b> <small className="muted">A new post goes into the queue and fills the next empty slot. {POST_TYPES.map((t) => `${spares[t]} ${TYPE_ONE[t].toLowerCase()} ready`).join(" · ")}; with none ready, the next daily run (about 11:00 IST) makes it.</small></div>
        <div className="row wrap">{POST_TYPES.map((t) => <MakeOne key={t} accountId={account.id} type={t} spares={spares[t]} />)}</div>
      </div>
      {requested.length > 0 && (
        <section className="day">
          <h2>Being made <small className="muted">{requested.length} asked for · the next daily run makes {requested.length === 1 ? "it" : "them"} and puts {requested.length === 1 ? "it" : "them"} in the queue</small></h2>
          <ul className="slots">
            {requested.map((it) => {
              const Icon = TYPE_ICON[it.post_type];
              return (
                <li key={it.id} className={`slot open t-${it.post_type}`}>
                  <div className="slot-t"><b>Asked {relDay(dayKey(new Date(it.created_at), tz), tz)} {fmtTime(new Date(it.created_at), tz)}</b><span className="type"><Icon size={14} /> {TYPE_ONE[it.post_type]}</span></div>
                  <div className="slot-b"><p className="muted grow">{it.title}</p><DeletePost id={it.id} what={`${TYPE_ONE[it.post_type].toLowerCase()} request`} cancel /></div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <details className="howto card">
        <summary>How to post one (about a minute)</summary>
        <ol>
          <li>Open the item and check the hook and caption you picked.</li>
          <li><b>Save video</b> (or the slides) to your phone and <b>Copy caption</b>.</li>
          <li>Instagram → + → pick the media → add a song from Instagram&apos;s library → tick <b>Song</b>.</li>
          <li>Paste the caption → Advanced settings → <b>Schedule</b> for the slot time → tick <b>Scheduled</b>.</li>
          <li>Once it&apos;s live, the planner sees it within 15 minutes, ticks it and moves it to <b>Posted</b> (or tick <b>Live</b> yourself).</li>
        </ol>
      </details>
      <section className="day posted-sec">
        <div className="row"><h2 className="grow"><ICheck size={18} /> Posted <small className="muted">{posted.length} in the last 7 days · checked with Instagram every 15 minutes</small></h2><CheckPosted accountId={account.id} /></div>
        {posted.length ? (
          <ul className="slots">
            {posted.slice(0, 14).map((it) => {
              const Icon = TYPE_ICON[it.post_type];
              const when = it.posted_at ? new Date(it.posted_at) : null;
              return (
                <li key={it.id} className={`slot posted t-${it.post_type}`}>
                  <div className="slot-t"><b>{when ? `${relDay(dayKey(when, tz), tz)} ${fmtTime(when, tz)}` : "Posted"}</b><span className="type"><Icon size={14} /> {TYPE_ONE[it.post_type]}</span></div>
                  <div className="slot-b">
                    <Link href={`/content/${it.id}${qs(cur, { type: it.post_type })}`}><Thumb type={it.post_type} url={urls[it.cover_path ?? ""] ?? urls[it.media_paths[0] ?? ""]} /></Link>
                    <div className="grow">
                      <div className="row"><span className="tick" aria-label="Posted"><ICheck size={14} /></span><Link className="ttl grow" href={`/content/${it.id}${qs(cur, { type: it.post_type })}`}>{it.title}</Link></div>
                      {it.permalink && <a className="muted sm" href={it.permalink} target="_blank" rel="noopener noreferrer">View on Instagram ↗</a>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <p className="muted sm">Nothing posted from the planner yet this week. Once a post is live on Instagram it moves here with a tick.</p>}
      </section>
      {[...byDay.entries()].map(([day, list]) => (
        <section key={day} className="day">
          <h2>{relDay(day, tz)} <small className="muted">{list.filter((p) => p.item).length}/{list.length} filled</small></h2>
          <ul className="slots">
            {list.map((p, k) => {
              const Icon = TYPE_ICON[p.post_type];
              const it = p.item;
              const cap = it && opts.find((o) => o.content_id === it.id && o.kind === "caption" && o.idx === (it.selected_caption ?? 1));
              return (
                <li key={k} className={`slot ${it ? "" : "open"} ${it?.id === firstOpen ? "next" : ""} t-${p.post_type}`}>
                  <div className="slot-t"><b>{fmtTime(p.when, tz)}</b>{istAlso(p.when, tz) && <small className="ist">{istAlso(p.when, tz)}</small>}<span className="type"><Icon size={14} /> {TYPE_ONE[p.post_type]}</span></div>
                  {it ? (
                    <div className="slot-b">
                      <Link href={`/content/${it.id}${qs(cur, { type: it.post_type })}`}><Thumb type={it.post_type} url={urls[it.cover_path ?? ""] ?? urls[it.media_paths[0] ?? ""]} /></Link>
                      <div className="grow">
                        <div className="row"><Link className="ttl grow" href={`/content/${it.id}${qs(cur, { type: it.post_type })}`}>{it.title}{it.id === firstOpen && <em> · do this next</em>}</Link>{it.stage !== "scheduled" && <Move id={it.id} />}<DeletePost id={it.id} what={TYPE_ONE[it.post_type].toLowerCase()} /></div>
                        <Steps id={it.id} stage={it.stage} song={it.song_added} slotIso={p.when.toISOString()} />
                        {cap && <div className="row"><Copy text={cap.body} /></div>}
                      </div>
                    </div>
                  ) : (
                    <div className="slot-b wrap"><p className="muted">Empty slot.</p><MakeOne accountId={account.id} type={p.post_type} spares={spares[p.post_type]} /><Link className="btn sm ghost" href={`/library${qs(cur, { new: "1", type: p.post_type })}`}><IPlus size={15} /> Add your own</Link></div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
