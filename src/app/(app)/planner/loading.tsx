import { Sk, SkPage } from "@/components/skeleton";
export default function Loading() {
  return (
    <SkPage cards={0}>
      <div className="sk-row"><Sk w={140} h={40} r={12} /><Sk w={60} h={30} r={99} /><Sk w={60} h={30} r={99} /><Sk w={80} h={30} r={99} /></div>
      <ul className="slots" aria-hidden>
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i} className="slot sk-card"><Sk w="40%" h={18} /><div className="sk-row"><Sk w={84} h={84} r={12} /><div className="sk-col"><Sk w="80%" /><Sk w="55%" /><Sk w="65%" h={28} r={99} /></div></div></li>
        ))}
      </ul>
    </SkPage>
  );
}
