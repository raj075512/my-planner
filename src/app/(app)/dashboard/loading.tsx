import { Sk, SkCard, SkPage } from "@/components/skeleton";
export default function Loading() {
  return (
    <SkPage stats={4} cards={0}>
      <div className="sk-tabs"><Sk h={42} r={12} /><Sk h={42} r={12} /><Sk h={42} r={12} /></div>
      <SkCard lines={2} tall={150} />
      <div className="grid-mid"><SkCard lines={4} /><SkCard lines={4} /></div>
    </SkPage>
  );
}
