import { sendLink } from "./actions";

export const metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ sent?: string; denied?: string; error?: string }> }) {
  const sp = await searchParams;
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
        {sp.error && <p className="note warn">That link didn't work. Ask for a new one.</p>}
      </div>
    </main>
  );
}
