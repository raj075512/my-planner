"use client";
import { useEffect } from "react";

/** After a new deploy, an open tab still calls the old server actions and Next.js answers
 *  "Server Action … was not found on the server". Reload once so the tab gets the new code. */
export const STALE = /Server Action .* was not found on the server|failed-to-find-server-action/i;

export function reloadIfStale(e: unknown) {
  const m = e instanceof Error ? e.message : String(e ?? "");
  if (!STALE.test(m)) return false;
  const key = "stale-reload-at";
  const last = Number(sessionStorage.getItem(key) ?? 0);
  if (Date.now() - last < 30_000) return false; // never loop
  sessionStorage.setItem(key, String(Date.now()));
  location.reload();
  return true;
}

export function StaleReload() {
  useEffect(() => {
    const onRej = (ev: PromiseRejectionEvent) => { if (reloadIfStale(ev.reason)) ev.preventDefault(); };
    const onErr = (ev: ErrorEvent) => { if (reloadIfStale(ev.error ?? ev.message)) ev.preventDefault(); };
    addEventListener("unhandledrejection", onRej);
    addEventListener("error", onErr);
    return () => { removeEventListener("unhandledrejection", onRej); removeEventListener("error", onErr); };
  }, []);
  return null;
}
