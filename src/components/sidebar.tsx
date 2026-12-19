"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Account } from "@/lib/types";
import { langLabel } from "@/lib/lang";
import { IChart, IChat, IFolder, IGear, IHome, ICal, IOut } from "./icons";
import { signOut } from "@/app/actions";
import { Submit } from "./submit";

const NAV = [
  { href: "/dashboard", label: "Dashboard", short: "Home", Icon: IHome },
  { href: "/planner", label: "Planner", short: "Plan", Icon: ICal },
  { href: "/library", label: "Content Library", short: "Library", Icon: IFolder },
  { href: "/comments", label: "Comments", short: "Replies", Icon: IChat },
  { href: "/analytics", label: "Analytics", short: "Stats", Icon: IChart },
  { href: "/settings", label: "Settings", Icon: IGear },
];

export function Sidebar({ accounts, email }: { accounts: Account[]; email: string }) {
  const path = usePathname();
  const sp = useSearchParams();
  const router = useRouter();
  const keep = new URLSearchParams();
  for (const k of ["account", "type", "lang"]) { const v = sp.get(k); if (v) keep.set(k, v); }
  const q = keep.toString() ? `?${keep}` : "";
  const langs = [...new Set(accounts.map((a) => a.language))];
  const lang = sp.get("lang") ?? "";
  const shown = lang ? accounts.filter((a) => a.language === lang) : accounts;
  const current = sp.get("account") ?? shown[0]?.id ?? "";
  const currentAcc = accounts.find((a) => a.id === current);
  // Accounts grouped under their full language name, e.g. "English (EN)".
  const accountOptions = [...new Set(shown.map((a) => a.language))].map((l) => (
    <optgroup key={l} label={langLabel(l)}>
      {shown.filter((a) => a.language === l).map((a) => <option key={a.id} value={a.id}>@{a.username}</option>)}
    </optgroup>
  ));

  const go = (patch: Record<string, string>) => {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) v ? p.set(k, v) : p.delete(k);
    router.push(`${path}?${p}`);
  };

  return (
    <>
      <aside className="side">
        <div className="side-brand">
          <img src="/icon.png" alt="" width={40} height={40} className="brand-icon" />
          <div><b>My-Planner</b><small>by PocketCalorie</small></div>
        </div>
        <nav className="side-nav">
          {NAV.map(({ href, label, Icon }) => (
            <Link key={href} href={href + q} className={path.startsWith(href) ? "on" : ""}><Icon /> {label}</Link>
          ))}
        </nav>
        <div className="side-foot">
          {langs.length > 1 && (
            <label className="side-sel"><span>Language</span>
              <select value={lang} onChange={(e) => go({ lang: e.target.value, account: "" })}>
                <option value="">All languages</option>
                {langs.map((l) => <option key={l} value={l}>{langLabel(l)}</option>)}
              </select>
            </label>
          )}
          <label className="side-sel"><span>Account</span>
            <select value={current} onChange={(e) => go({ account: e.target.value })}>{accountOptions}</select>
            {currentAcc && <small className="side-lang">{langLabel(currentAcc.language)}</small>}
          </label>
          <form action={signOut}><Submit className="side-out" busy="Signing out…"><IOut size={18} /> Sign out</Submit></form>
        </div>
      </aside>
      <header className="mtop">
        <img src="/icon.png" alt="" width={30} height={30} className="brand-icon" />
        {langs.length > 1 && (
          <select aria-label="Language" value={lang} onChange={(e) => go({ lang: e.target.value, account: "" })}>
            <option value="">All languages</option>
            {langs.map((l) => <option key={l} value={l}>{langLabel(l)}</option>)}
          </select>
        )}
        <select aria-label="Account" className="grow" value={current} onChange={(e) => go({ account: e.target.value })}>{accountOptions}</select>
      </header>
      <nav className="tabbar" aria-label="Main">
        {NAV.map(({ href, label, short, Icon }) => (
          <Link key={href} href={href + q} className={path.startsWith(href) ? "on" : ""}><Icon size={22} /><span>{short ?? label}</span></Link>
        ))}
      </nav>
    </>
  );
}
