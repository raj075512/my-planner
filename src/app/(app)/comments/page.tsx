import Link from "next/link";
import { base, qs, type Search, one } from "@/lib/data";
import { ago } from "@/lib/time";
import { TYPE_LABEL } from "@/lib/types";
import { Head, TypeTabs, Empty, Card } from "@/components/ui";
import { RepliedToggle } from "@/components/client";
import { NoAccount } from "@/components/no-account";

export const metadata = { title: "Comments" };

export default async function Comments({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { supabase, account, type, lang } = await base(sp);
  if (!account) return <NoAccount />;
  const cur = { account: account.id, type, lang };
  const filter = one(sp.filter);
  let q = supabase.from("ig_comments").select("id, username, body, commented_at, sentiment, needs_reply, replied, like_count, ig_media!inner(post_type, permalink, caption)")
    .eq("account_id", account.id).eq("ig_media.post_type", type);
  if (filter === "reply") q = q.eq("needs_reply", true).eq("replied", false);
  else if (filter) q = q.eq("sentiment", filter);
  const { data } = await q.order("commented_at", { ascending: false }).limit(200);
  const rows = data ?? [];

  return (
    <div className="page">
      <Head title="Comments" sub={`Comments on @${account.username}'s ${TYPE_LABEL[type].toLowerCase()}, from the nightly sync.`} />
      <TypeTabs type={type} href={(t) => `/comments${qs(cur, { type: t, filter })}`} />
      <div className="filters">
        {[["", "All"], ["reply", "Needs reply"], ["positive", "Positive"], ["neutral", "Neutral"], ["negative", "Negative"]].map(([k, l]) => (
          <Link key={k} className={`chip ${(filter ?? "") === k ? "on" : ""}`} href={`/comments${qs(cur, { filter: k || null })}`}>{l}</Link>
        ))}
      </div>
      <Card>
        {rows.length ? (
          <ul className="cmts">
            {rows.map((c) => {
              const m = (Array.isArray(c.ig_media) ? c.ig_media[0] : c.ig_media) as { permalink: string | null; caption: string | null } | undefined;
              return (
                <li key={c.id}>
                  <span className="avatar">{(c.username ?? "?")[0]!.toUpperCase()}</span>
                  <div className="grow">
                    <div className="row sm"><b>@{c.username}</b><span className="muted">{ago(c.commented_at)}</span>
                      <span className={`badge c-${c.sentiment}`}>{c.sentiment}</span>{c.needs_reply && !c.replied && <span className="badge warn">needs reply</span>}</div>
                    <p>{c.body}</p>
                    <div className="row sm">
                      {m?.permalink && <a className="muted" href={m.permalink} target="_blank" rel="noopener noreferrer">On “{(m.caption ?? "").split("\n")[0]!.slice(0, 50)}” ↗</a>}
                      <span className="grow" /><RepliedToggle id={c.id} replied={c.replied} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <Empty>{account.last_synced_at ? "No comments match." : "No comments yet. They arrive with the first Instagram sync."}</Empty>}
        <p className="muted sm">Positive / neutral / negative and “needs reply” are set by simple word rules (questions and complaints need a reply). Check before trusting them.</p>
      </Card>
    </div>
  );
}
