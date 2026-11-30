import type { ReactNode } from "react";
import { cn } from "@/components/ui";

export function Figure({ label, value, sub, hero }: { label: string; value: ReactNode; sub?: ReactNode; hero?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-col", !hero && "border-l border-line pl-5")}>
      <div className="truncate text-meta text-muted">{label}</div>
      <div className={cn("mt-1 truncate font-bold leading-tight tracking-[-0.01em] tabular-nums text-text", hero ? "text-[30px]" : "text-[17px]")}>{value}</div>
      <div className="mt-1 min-h-[17px] truncate text-meta text-dim">{sub}</div>
    </div>
  );
}

export function Section({ title, aside, children, flush }: { title: ReactNode; aside?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <section className={cn("min-w-0 overflow-hidden rounded-card border border-line bg-panel pt-4", flush ? "" : "px-5 pb-4")}>
      <div className={cn("flex min-h-8 items-center justify-between gap-3", flush ? "px-5 pb-3" : "mb-4")}>
        <h2 className="text-section text-text">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
