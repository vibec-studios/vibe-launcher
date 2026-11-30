import type { ReactNode } from "react";
import { cn } from "./cn";

export interface TabItem<V extends string> {
  value: V;
  label: ReactNode;
  icon?: ReactNode;
  badge?: ReactNode;
}

/** Tab-Leiste: ruhige Labels, aktiver Tab als dezente Fläche mit Akzent-Symbol. */
export function Tabs<V extends string>({
  value,
  onChange,
  items,
  className,
  right,
}: {
  value: V;
  onChange: (v: V) => void;
  items: TabItem<V>[];
  className?: string;
  right?: ReactNode;
}) {
  return (
    <div data-part="tabs" className={cn("vl-tabs flex h-11 items-center gap-1", className)} role="tablist">
      {items.map((it) => {
        const active = it.value === value;
        return (
          <button
            key={it.value}
            role="tab"
            data-part="tab"
            aria-selected={active}
            onClick={() => onChange(it.value)}
            className={cn(
              "vl-tab flex h-8 items-center gap-2 rounded-ctl px-3 text-[13.5px] font-semibold transition-colors duration-150",
              active ? "bg-surface2 text-text [&>svg]:text-accent" : "text-muted hover:bg-white/[.04] hover:text-text",
            )}
          >
            {it.icon}
            {it.label}
            {it.badge !== undefined && it.badge !== null && (
              <span className="vl-tab-badge min-w-5 rounded-pill bg-white/[.08] px-1.5 text-center text-[11px] font-medium leading-5 text-muted">{it.badge}</span>
            )}
          </button>
        );
      })}
      {right && <div className="ml-auto flex items-center gap-2">{right}</div>}
    </div>
  );
}

/** Segment-Umschalter (z. B. Modrinth | CurseForge). */
export function Segmented<V extends string>({
  value,
  onChange,
  items,
  className,
  size = "sm",
  label,
}: {
  value: V;
  onChange: (v: V) => void;
  items: { value: V; label: ReactNode; disabled?: boolean; title?: string }[];
  className?: string;
  size?: "sm" | "md";
  label?: string;
}) {
  return (
    <div data-part="segmented" className={cn("vl-seg inline-flex shrink-0 gap-0.5 rounded-ctl bg-field p-0.5", size === "md" && "vl-seg-md", className)} role="radiogroup" aria-label={label}>
      {items.map((it) => (
        <button
          key={it.value}
          role="radio"
          aria-checked={it.value === value}
          disabled={it.disabled}
          title={it.title}
          aria-label={it.title}
          onClick={() => onChange(it.value)}
          className={cn(
            "vl-seg-item inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[max(0px,calc(var(--r-ctl)-2px))] px-3 text-[13px] font-semibold transition-colors duration-150 disabled:opacity-40",
            size === "md" ? "h-8" : "h-7",
            it.value === value ? "bg-surface3 text-text" : "text-muted hover:text-text",
          )}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}
