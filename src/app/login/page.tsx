import { sendLink } from "./actions";
import { missingEnv } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ sent?: string; denied?: string; error?: string }> }) {
  const sp = await searchParams;
  const missing = missingEnv();
  if (missing.length) return (
    <main className="login">
      <div className="login-card">
        <h1>Setup needed</h1>
        <p className="muted">Fix {missing.length === 1 ? "this setting" : "these settings"} in Netlify → Site configuration → Environment variables. Paste only the value (no name, no quotes, no spaces), use scope “All scopes”, then Deploys → Trigger deploy → Clear cache and deploy.</p>
        <ul>{missing.map((k) => <li key={k}><code>{k}</code></li>)}</ul>
      </div>
    </main>
  );
  return (
    <main className="login">
      <div className="login-card">
        <img src="/icon.png" alt="" width={56} height={56} className="brand-icon" />
        <h1>My-Planner</h1>
        <p className="muted">Private planner for PocketCalorie content. Owner access only.</p>
        {sp.sent ? (
          <p className="note ok">If that email is allowed, a sign-in link is on its way. Open it on this device.</p>
        ) : (
          <form action={sendLink} className="stack">
            <label className="field">
              <span>Email</span>
              <input name="email" type="email" required autoComplete="email" inputMode="email" autoCapitalize="none" enterKeyHint="send" />
            </label>
            <button className="btn primary" type="submit">Email me a sign-in link</button>
          </form>
        )}
        {sp.denied && <p className="note warn">That account isn't allowed here.</p>}
        {sp.error && <p className="note warn">{sp.error === "other_browser"
          ? "That link was opened in a different browser from the one that asked for it. Open it in this browser, or ask for a new one here."
          : sp.error === "otp_expired" ? "That link has expired or was already used. Ask for a new one (wait a minute between tries)."
          : "That link didn't work. Ask for a new one."} <small className="muted">({sp.error})</small></p>}
      </div>
    </main>
  );
}
