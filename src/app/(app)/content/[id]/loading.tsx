import { SkCard, SkPage } from "@/components/skeleton";
export default function Loading() {
  return <SkPage cards={0}><div className="content-grid"><SkCard lines={6} tall={320} /><SkCard lines={5} /></div></SkPage>;
}
