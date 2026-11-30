import type { ReactNode } from "react";

export function MetaChip({ icon, children, title }: { icon: ReactNode; children: ReactNode; title?: string }) {
  return (
    <span className="flex h-7 min-w-0 items-center gap-1.5 whitespace-nowrap rounded-pill bg-white/[.045] px-2.5" title={title}>
      <span className="flex shrink-0 text-dim">{icon}</span>
      <span className="truncate">{children}</span>
    </span>
  );
}
