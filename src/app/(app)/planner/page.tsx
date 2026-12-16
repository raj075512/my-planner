import Link from "next/link";
import { base, loadOptions, loadPlan, qs, type Search, one } from "@/lib/data";
import { planSlots } from "@/lib/schedule";
import { signAll } from "@/lib/media";
import { fmtTime, istAlso, relDay, tzCity } from "@/lib/time";
import { POST_TYPES, TYPE_ONE, type PostType } from "@/lib/types";
import { Head, Thumb, TYPE_ICON } from "@/components/ui";
import { Copy, Move, Steps } from "@/components/client";
import { IPlus } from "@/components/icons";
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
  const urls = await signAll(supabase, filled.flatMap((i) => [i.cover_path, i.media_paths[0]]));
  const byDay = new Map<string, typeof plan>();
  for (const p of plan) byDay.set(p.day, [...(byDay.get(p.day) ?? []), p]);
  const firstOpen = plan.find((p) => p.item && p.item.stage !== "scheduled" && p.item.stage !== "live")?.item?.id;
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
      <details className="howto card">
        <summary>How to post one (about a minute)</summary>
        <ol>
          <li>Open the item and check the hook and caption you picked.</li>
          <li><b>Save video</b> (or the slides) to your phone and <b>Copy caption</b>.</li>
          <li>Instagram → + → pick the media → add a song from Instagram&apos;s library → tick <b>Song</b>.</li>
          <li>Paste the caption → Advanced settings → <b>Schedule</b> for the slot time → tick <b>Scheduled</b>.</li>
          <li>Once it&apos;s live, the nightly sync ticks <b>Live</b> (or tick it yourself).</li>
        </ol>
      </details>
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
                        <div className="row"><Link className="ttl grow" href={`/content/${it.id}${qs(cur, { type: it.post_type })}`}>{it.title}{it.id === firstOpen && <em> · do this next</em>}</Link>{it.stage !== "scheduled" && <Move id={it.id} />}</div>
                        <Steps id={it.id} stage={it.stage} song={it.song_added} slotIso={p.when.toISOString()} />
                        {cap && <div className="row"><Copy text={cap.body} /></div>}
                      </div>
                    </div>
                  ) : (
                    <div className="slot-b"><p className="muted">Empty slot.</p><Link className="btn sm" href={`/library${qs(cur, { new: "1", type: p.post_type })}`}><IPlus size={15} /> Add {TYPE_ONE[p.post_type].toLowerCase()}</Link></div>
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
