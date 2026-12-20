import Link from "next/link";
import { POST_TYPES, TYPE_LABEL, type PostType } from "@/lib/types";
import { IImages, IPlay, IStack } from "./icons";

export const TYPE_ICON = { reel: IPlay, carousel: IStack, slideshow: IImages } as const;

export function TypeTabs({ type, href }: { type: PostType; href: (t: PostType) => string }) {
  return (
    <div className="tabs" role="tablist">
      {POST_TYPES.map((t) => {
        const Icon = TYPE_ICON[t];
        return (
          <Link key={t} href={href(t)} role="tab" aria-selected={t === type} className={t === type ? "on" : ""}>
            <Icon size={19} /> {TYPE_LABEL[t]}
          </Link>
        );
      })}
    </div>
  );
}

export function Head({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <header className="head">
      <div><h1>{title}</h1>{sub && <p className="muted">{sub}</p>}</div>
      {children && <div className="head-r">{children}</div>}
    </header>
  );
}

export function Card({ title, sub, action, children, className = "", icon }: { title?: string; sub?: string; action?: React.ReactNode; children: React.ReactNode; className?: string; icon?: React.ReactNode }) {
  return (
    <section className={`card ${className}`}>
      {title && (
        <div className="card-h">
          {icon && <span className="card-i">{icon}</span>}
          <div className="grow"><h2>{title}</h2>{sub && <p className="muted sm">{sub}</p>}</div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ icon, value, label, note, hi }: { icon: React.ReactNode; value: React.ReactNode; label: string; note?: React.ReactNode; hi?: boolean }) {
  return (
    <div className={`stat ${hi ? "hi" : ""}`}>
      <span className="stat-i">{icon}</span>
      <b>{value}</b>
      <span>{label}</span>
      {note && <small className="pill">{note}</small>}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="empty">{children}</p>;
}

export function Thumb({ url, type, label }: { url?: string | null; type: PostType; label?: string }) {
  const Icon = TYPE_ICON[type];
  return (
    <div className="thumb">
      {url ? (type === "reel" || /\.(mp4|mov|m4v|webm)([?#]|$)/i.test(url)
        ? <video src={`${url}#t=0.5`} muted playsInline preload="metadata" />
        : <img src={url} alt="" loading="lazy" />)
        : <span className="thumb-ph"><Icon size={26} /></span>}
      {label && <span className="thumb-l">{label}</span>}
    </div>
  );
}

export const n = (v: number | null | undefined) => {
  if (v == null) return "—";
  if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (Math.abs(v) >= 1e4) return `${(v / 1e3).toFixed(1)}K`;
  return v.toLocaleString("en-IN");
};
