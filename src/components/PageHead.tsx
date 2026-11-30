import type { ReactNode } from "react";

export function PageHead({ title, chips, actions, lead }: { title: ReactNode; chips?: ReactNode; actions?: ReactNode; lead?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-4 pb-1 pt-2">
      {lead}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[26px] font-bold leading-tight tracking-[-0.015em] text-text">{title}</div>
        {chips && <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12.5px] font-medium text-muted">{chips}</div>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
