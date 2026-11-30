import type { ReactNode } from "react";
import { X } from "lucide-react";
import { IconButton, cn } from "@/components/ui";

export function BarButton({ icon, children, onClick, disabled, danger }: { icon: ReactNode; children: ReactNode; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex h-8 items-center gap-1.5 rounded-ctl px-2.5 text-[13px] font-medium transition-colors duration-100 disabled:pointer-events-none disabled:opacity-35",
        danger ? "text-danger hover:bg-danger/10" : "text-text hover:bg-white/[.07]",
      )}
    >
      {icon}
      {children}
    </button>
  );
}

export function SelectionDock({ label, clearLabel, onClear, children }: { label: ReactNode; clearLabel: string; onClear: () => void; children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center px-3">
      <div className="pointer-events-auto flex items-center gap-0.5 rounded-card bg-overlay p-1 pl-3 shadow-e2 animate-slide-up">
        <span className="mr-2 text-[13px] font-semibold tabular-nums text-text">{label}</span>
        {children}
        <span className="mx-1 h-5 w-px bg-line2" />
        <IconButton label={clearLabel} tip variant="ghost" size="sm" onClick={onClear}>
          <X size={14} />
        </IconButton>
      </div>
    </div>
  );
}
