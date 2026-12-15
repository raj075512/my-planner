import { base, type Search } from "@/lib/data";
import { admin } from "@/lib/supabase/server";
import { ago } from "@/lib/time";
import type { Account, Slot } from "@/lib/types";
import { Card, Head } from "@/components/ui";
import { SlotsEditor } from "@/components/slots-editor";
import { SyncButton } from "@/components/client";
import { saveAccount } from "@/app/actions";

export const metadata = { title: "Settings" };

function AccountForm({ a, hasToken }: { a?: Account; hasToken?: boolean }) {
  return (
    <form action={saveAccount} className="stack">
      {a && <input type="hidden" name="id" value={a.id} />}
      <div className="grid-3">
        <label className="field"><span>Username</span><input name="username" required defaultValue={a?.username} placeholder="pocketcalorie" autoCapitalize="none" /></label>
        <label className="field"><span>Display name</span><input name="display_name" defaultValue={a?.display_name ?? ""} /></label>
        <label className="field"><span>Language (ISO code)</span><input name="language" defaultValue={a?.language ?? "en"} maxLength={8} autoCapitalize="none" /></label>
        <label className="field"><span>Instagram user ID</span><input name="ig_user_id" defaultValue={a?.ig_user_id ?? ""} inputMode="numeric" /></label>
        <label className="field"><span>Timezone</span><input name="timezone" defaultValue={a?.timezone ?? "Asia/Kolkata"} /></label>
        <label className="field"><span>Access token {hasToken ? "(saved)" : ""}</span>
          <input name="token" type="password" autoComplete="off" placeholder={hasToken ? "Leave empty to keep the saved one" : "Paste the account's token"} /></label>
      </div>
      <label className="check"><input type="checkbox" name="active" defaultChecked={a?.active ?? true} /> Include in the nightly sync</label>
      <button className="btn primary">{a ? "Save account" : "Add account"}</button>
      <p className="muted sm">The token is stored server-side in a table the browser can&apos;t read, and is only used for the Instagram sync.</p>
    </form>
  );
}

export default async function Settings({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { supabase, accounts, account } = await base(sp);
  const { data: slots } = account ? await supabase.from("schedule_slots").select("*").eq("account_id", account.id) : { data: [] };
  let withToken = new Set<string>();
  try {
    const { data } = await admin().from("account_secrets").select("account_id");
    withToken = new Set((data ?? []).map((d) => d.account_id));
  } catch { /* service key not set */ }

  return (
    <div className="page">
      <Head title="Settings" sub="Accounts, posting times and the Instagram sync." />
      {account && (
        <Card title={`Posting times · @${account.username}`} sub="Times are in the account's timezone. Keep every post 2–4 hours from the next.">
          <SlotsEditor accountId={account.id} slots={(slots ?? []) as Slot[]} />
        </Card>
      )}
      {accounts.map((a) => (
        <Card key={a.id} title={`@${a.username}`} sub={`${a.language.toUpperCase()} · ${a.timezone} · ${a.last_synced_at ? `last sync ${ago(a.last_synced_at)}` : "never synced"}`}
          action={<SyncButton accountId={a.id} />}>
          {a.last_sync_error && <p className="note warn">Last sync failed: {a.last_sync_error}</p>}
          <AccountForm a={a} hasToken={withToken.has(a.id)} />
        </Card>
      ))}
      <Card title="Add another account" sub="Each account gets its own schedule, content and analytics. Group accounts by language for analytics.">
        <AccountForm />
      </Card>
      <Card title="Daily sync">
        <p className="muted">Every day at 6:00 am IST a Netlify scheduled function pulls each active account&apos;s daily reach, the last 30 days of posts with their insights, and comments. Use “Sync Instagram now” to run it straight away.</p>
      </Card>
    </div>
  );
}
