import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/components/ui";
import { useT } from "@/i18n";

export function Stat({ label, value, sub, className }: { label: ReactNode; value: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 rounded-ctl bg-white/[.03] px-4 py-3", className)}>
      <div className="flex items-center gap-2 text-[12.5px] font-medium text-muted">{label}</div>
      <div className="mt-0.5 truncate text-[20px] font-semibold text-text">{value}</div>
      {sub && <div className="mt-0.5 truncate text-[12.5px] text-dim">{sub}</div>}
    </div>
  );
}

export function MoreOptions({ children, defaultOpen = false }: { children: ReactNode; defaultOpen?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="flex flex-col gap-5">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 self-start rounded-ctl px-1 py-1 text-[12.5px] font-semibold text-muted transition-colors hover:text-text"
      >
        <ChevronRight size={14} className={cn("transition-transform duration-150", open && "rotate-90")} />
        {t("isd.more_options")}
      </button>
      {open && children}
    </div>
  );
}

export function ActionTile({ icon, title, text, onClick, disabled }: { icon: ReactNode; title: ReactNode; text: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="vl-scard-body group flex min-w-0 items-start gap-3 rounded-card bg-surface p-4 text-left transition-colors hover:bg-surface2 disabled:pointer-events-none disabled:opacity-50"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-ctl bg-white/[.05] text-muted transition-colors group-hover:text-accent">{icon}</span>
      <span className="min-w-0">
        <span className="block text-[13.5px] font-semibold text-text">{title}</span>
        <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{text}</span>
      </span>
    </button>
  );
}
