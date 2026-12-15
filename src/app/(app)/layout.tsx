import { Suspense } from "react";
import { requireOwner } from "@/lib/auth";
import { Sidebar } from "@/components/sidebar";
import type { Account } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireOwner();
  const { data } = await supabase.from("accounts").select("*").order("created_at");
  return (
    <div className="shell">
      <Suspense><Sidebar accounts={(data ?? []) as Account[]} email={user.email ?? ""} /></Suspense>
      <main className="main">{children}</main>
    </div>
  );
}
