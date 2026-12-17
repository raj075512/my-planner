import { base, type Search } from "@/lib/data";
import { admin } from "@/lib/supabase/server";
import { ago, tzCity } from "@/lib/time";
import type { Account, Slot } from "@/lib/types";
import { Card, Head } from "@/components/ui";
import { SlotsEditor } from "@/components/slots-editor";
import { SyncButton } from "@/components/client";
import { saveAccount } from "@/app/actions";
import { Submit } from "@/components/submit";

export const metadata = { title: "Settings" };

const LANGS: Record<string, string> = { en: "English", es: "Spanish", fr: "French", de: "German", ja: "Japanese", pt: "Portuguese", it: "Italian", hi: "Hindi", ar: "Arabic", ko: "Korean", nl: "Dutch", tr: "Turkish" };
const ZONES = ["Europe/London", "Europe/Madrid", "Europe/Paris", "Europe/Berlin", "Europe/Rome", "Asia/Tokyo", "America/Sao_Paulo", "America/New_York", "America/Los_Angeles", "Asia/Kolkata", "Asia/Dubai", "Asia/Seoul", "Australia/Sydney"];

function AccountForm({ a, hasToken }: { a?: Account; hasToken?: boolean }) {
  return (
    <form action={saveAccount} className="stack">
      {a && <input type="hidden" name="id" value={a.id} />}
      <div className="grid-3">
        <label className="field"><span>Username</span><input name="username" required defaultValue={a?.username} placeholder="pocketcalorie" autoCapitalize="none" /></label>
        <label className="field"><span>Display name</span><input name="display_name" defaultValue={a?.display_name ?? ""} /></label>
        <label className="field"><span>Language</span>
          <select name="language" defaultValue={a?.language ?? "en"}>
            {Object.entries(LANGS).map(([code, name]) => <option key={code} value={code}>{name} ({code})</option>)}
          </select></label>
        <label className="field"><span>Instagram user ID</span><input name="ig_user_id" defaultValue={a?.ig_user_id ?? ""} inputMode="numeric" /></label>
        <label className="field"><span>Timezone (posting times follow it)</span>
          <select name="timezone" defaultValue={a?.timezone ?? "Asia/Kolkata"}>
            {[...new Set([...ZONES, a?.timezone ?? "Asia/Kolkata"])].map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}
          </select></label>
        <label className="field"><span>Access token {hasToken ? "(saved)" : ""}</span>
          <input name="token" type="password" autoComplete="off" placeholder={hasToken ? "Leave empty to keep the saved one" : "Paste the account's token"} /></label>
      </div>
      <label className="check"><input type="checkbox" name="active" defaultChecked={a?.active ?? true} /> Include in the nightly sync</label>
      <Submit busy="Saving…">{a ? "Save account" : "Add account"}</Submit>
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
      <Card title={`Instagram accounts (${accounts.length})`} sub="Open an account to edit it, add its Instagram user ID and token, or sync it now.">
        <ul className="acc-list">
          {accounts.map((a) => (
            <li key={a.id}>
              <details>
                <summary>
                  <b>@{a.username}</b>
                  <span className="chip">{a.language.toUpperCase()}</span>
                  <span className="muted sm grow">{tzCity(a.timezone)} · {a.last_synced_at ? `synced ${ago(a.last_synced_at)}` : "not connected yet"}</span>
                  <span className={`conn ${withToken.has(a.id) && a.ig_user_id ? "ok" : ""}`} title={withToken.has(a.id) && a.ig_user_id ? "Connected" : "Needs user ID and token"} />
                </summary>
                <div className="acc-body">
                  {a.last_sync_error && <p className="note warn">Last sync failed: {a.last_sync_error}</p>}
                  <AccountForm a={a} hasToken={withToken.has(a.id)} />
                  <div className="row"><SyncButton accountId={a.id} /></div>
                </div>
              </details>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Add another account" sub="Each account gets its own schedule, content and analytics. Group accounts by language for analytics.">
        <AccountForm />
      </Card>
      <Card title="Daily sync">
        <p className="muted">Every day at 6:00 am IST a Netlify scheduled function pulls each active account&apos;s daily reach, the last 30 days of posts with their insights, and comments. Use “Sync Instagram now” to run it straight away.</p>
      </Card>
    </div>
  );
}
