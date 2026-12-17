/** Grey placeholder blocks shown while a page's data loads. */
export const Sk = ({ w = "100%", h = 14, r = 8, className = "" }: { w?: number | string; h?: number; r?: number; className?: string }) => (
  <span className={`sk ${className}`} style={{ width: w, height: h, borderRadius: r }} aria-hidden />
);

export function SkCard({ lines = 3, tall = 0 }: { lines?: number; tall?: number }) {
  return (
    <section className="card sk-card" aria-hidden>
      <Sk w="45%" h={18} />
      <Sk w="70%" h={12} />
      {tall > 0 && <Sk h={tall} r={14} />}
      {Array.from({ length: lines }, (_, i) => <Sk key={i} w={`${92 - i * 11}%`} />)}
    </section>
  );
}

export function SkPage({ stats = 0, cards = 2, tall = 0, children }: { stats?: number; cards?: number; tall?: number; children?: React.ReactNode }) {
  return (
    <div className="page" role="status" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="sk-head"><Sk w={220} h={30} r={10} /><Sk w={300} h={13} /></div>
      {stats > 0 && <div className="stats">{Array.from({ length: stats }, (_, i) => <section key={i} className="card sk-card"><Sk w={22} h={22} r={6} /><Sk w={48} h={30} /><Sk w="60%" h={12} /></section>)}</div>}
      {children}
      {Array.from({ length: cards }, (_, i) => <SkCard key={i} tall={i === 0 ? tall : 0} />)}
    </div>
  );
}
