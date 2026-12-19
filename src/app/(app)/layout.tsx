import { Suspense } from "react";
import { requireOwner } from "@/lib/auth";
import { Sidebar } from "@/components/sidebar";
import type { Account } from "@/lib/types";
import { isDemo } from "@/lib/demo";
import { StaleReload } from "@/components/stale-reload";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireOwner();
  const { data } = await supabase.from("accounts").select("*").order("created_at").order("username");
  return (
    <div className="shell">
      <StaleReload />
      <Suspense><Sidebar accounts={(data ?? []) as Account[]} email={user.email ?? ""} /></Suspense>
      <main className="main">
        {isDemo() && <p className="demo-bar">Demo mode on this Mac: your 5 reels, hooks and captions are real; every analytics number, comment and past post is <b>sample data</b>.</p>}
        {children}
      </main>
    </div>
  );
}
