import { signIn } from "./actions";
import { Submit } from "@/components/submit";
import { missingEnv } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ denied?: string; error?: string }> }) {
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
        <form action={signIn} className="stack">
          <label className="field">
            <span>Email</span>
            <input name="email" type="email" required autoComplete="username" inputMode="email" autoCapitalize="none" />
          </label>
          <label className="field">
            <span>Password</span>
            <input name="password" type="password" required autoComplete="current-password" enterKeyHint="go" />
          </label>
          <Submit busy="Signing in…">Sign in</Submit>
        </form>
        {sp.error && <p className="note warn">Wrong email or password.</p>}
        {sp.denied && <p className="note warn">That account isn&apos;t allowed here.</p>}
      </div>
    </main>
  );
}
