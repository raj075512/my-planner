"use client";
import { useFormStatus } from "react-dom";

/** Form submit button that shows a spinner and blocks double taps while the action runs. */
export function Submit({ children, busy, className = "btn primary" }: { children: React.ReactNode; busy?: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending}>
      {pending && <span className="spinner" aria-hidden />}
      {pending ? (busy ?? children) : children}
    </button>
  );
}
