import Link from "next/link";
import { base, loadOptions, qs, type Search, one } from "@/lib/data";
import { signAll } from "@/lib/media";
import { STAGES, TYPE_LABEL, type Item } from "@/lib/types";
import { Head, Thumb, TypeTabs, Empty } from "@/components/ui";
import { NewContent } from "@/components/new-content";
import { IPlus } from "@/components/icons";
import { NoAccount } from "@/components/no-account";

export const metadata = { title: "Content Library" };

export default async function Library({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { supabase, account, type, lang } = await base(sp);
  if (!account) return <NoAccount />;
  const cur = { account: account.id, type, lang };
  const stage = one(sp.stage);
  let q = supabase.from("content_items").select("*").eq("account_id", account.id).eq("post_type", type);
  if (stage) q = q.eq("stage", stage);
  const { data } = await q.order("stage").order("queue_position");
  const items = (data ?? []) as Item[];
  const opts = await loadOptions(supabase, items.map((i) => i.id));
  const urls = await signAll(supabase, items.flatMap((i) => [i.cover_path, i.media_paths[0]]));

  return (
    <div className="page">
      <Head title="Content Library" sub="Every reel, carousel and slideshow, with its hooks and captions.">
        <Link className="btn primary" href={`/library${qs(cur, { new: "1" })}`}><IPlus size={17} /> New content</Link>
      </Head>
      {one(sp.new) && <NewContent accountId={account.id} type={type} back={`/library${qs(cur, {})}`} />}
      <TypeTabs type={type} href={(t) => `/library${qs(cur, { type: t })}`} />
      <div className="filters">
        <Link className={`chip ${!stage ? "on" : ""}`} href={`/library${qs(cur, {})}`}>All</Link>
        {STAGES.map((s) => <Link key={s} className={`chip ${stage === s ? "on" : ""}`} href={`/library${qs(cur, { stage: s })}`}>{s[0]!.toUpperCase() + s.slice(1)}</Link>)}
      </div>
      {items.length ? (
        <ul className="lib">
          {items.map((it) => {
            const h = opts.filter((o) => o.content_id === it.id && o.kind === "hook").length;
            const c = opts.filter((o) => o.content_id === it.id && o.kind === "caption").length;
            return (
              <li key={it.id}>
                <Link href={`/content/${it.id}${qs(cur, {})}`}>
                  <Thumb type={it.post_type} url={urls[it.cover_path ?? ""] ?? urls[it.media_paths[0] ?? ""]} label={it.post_type !== "reel" && it.media_paths.length ? `${it.media_paths.length} slides` : undefined} />
                  <b>{it.title}</b>
                  <span className="row sm"><span className={`badge s-${it.stage}`}>{it.stage}</span><span className="muted">{h}/5 hooks · {c}/5 captions</span></span>
                  {!it.media_paths.length && <small className="warn-t">No media uploaded</small>}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <Empty>No {TYPE_LABEL[type].toLowerCase()} here yet.</Empty>}
    </div>
  );
}
