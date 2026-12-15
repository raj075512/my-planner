import Link from "next/link";
export function NoAccount() {
  return (
    <div className="page"><section className="card"><h2>No account yet</h2>
      <p className="muted">Add your first Instagram account in Settings to start planning.</p>
      <Link className="btn primary" href="/settings">Open Settings</Link></section></div>
  );
}
