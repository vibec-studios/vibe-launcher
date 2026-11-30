import type { ReactNode } from "react";
import { Switch, cn } from "@/components/ui";

/** Zeile mit Titel, Erklärung, optionalem Zusatz und Schalter rechts. */
export function AreaRow({ on, disabled, title, desc, right, onChange, note }: { on: boolean; disabled?: boolean; title: string; desc: string; right?: ReactNode; note?: ReactNode; onChange: (v: boolean) => void }) {
  return (
    <div className={cn("flex items-center gap-4 border-line px-4 py-3 [&+&]:border-t", disabled && "opacity-55")}>
      <button type="button" disabled={disabled} onClick={() => onChange(!on)} className="min-w-0 flex-1 text-left disabled:cursor-default">
        <div className="text-[13.5px] font-medium text-text">{title}</div>
        <div className="mt-0.5 text-[12.5px] leading-relaxed text-muted">{desc}</div>
        {note}
      </button>
      {right && <div className="flex shrink-0 items-center gap-1.5">{right}</div>}
      <Switch checked={on} disabled={disabled} onChange={onChange} label={title} />
    </div>
  );
}
