import type { ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import type { Instance } from "@/lib/types";
import { instanceAccent } from "@/lib/format";
import { cn } from "@/components/ui";
import { InstanceIcon } from "@/components/instance/InstanceIcon";
import { useT } from "@/i18n";
import { duration, type Range } from "@/features/stats/usePlaytimeStats";

export const ink = { text: "text-[#f3f1e8]", soft: "text-[#dcdccf]", dim: "text-[#a9b3ab]", gold: "text-[#f6dc8f]" };
const box = "rounded-[7px] shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.22)]";

let grain = "";
export function chalkGrain() {
  if (grain) return grain;
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const g = c.getContext("2d")!;
  const img = g.createImageData(96, 96);
  for (let i = 0; i < img.data.length; i += 4) {
    const r = Math.random();
    img.data[i + 3] = r < 0.14 ? 120 + r * 500 : 255;
  }
  g.putImageData(img, 0, 0);
  grain = `url(${c.toDataURL()})`;
  return grain;
}
const heading = cn("text-[10.5px] font-semibold uppercase tracking-[0.08em]", ink.dim);

export function Kpi({ label, value, sub, name }: { label: string; value: ReactNode; sub?: ReactNode; name?: boolean }) {
  return (
    <div className={cn(box, "min-w-0 px-3 py-2.5 transition-colors duration-150 hover:bg-white/[.06]")}>
      <div className={heading}>{label}</div>
      <div className={cn("mt-1 flex min-h-[26px] min-w-0 items-center truncate", ink.text, name ? "text-[14.5px] font-semibold" : "font-display text-[19px]")}>
        {value}
      </div>
      <div className={cn("mt-0.5 min-h-[15px] truncate text-[11px]", ink.dim)}>{sub}</div>
    </div>
  );
}

type Bar = { from: number; secs: number };

export function BoardChart({ bars, range, loc, title }: { bars: Bar[]; range: Range; loc: string; title: string }) {
  const max = Math.max(1, ...bars.map((b) => b.secs));
  const label = (from: number, n: number) =>
    range === "year"
      ? new Date(from).toLocaleDateString(loc, { month: "narrow" })
      : range === "week"
        ? new Date(from).toLocaleDateString(loc, { weekday: "short" })
        : n % 5 === 0 || n === bars.length - 1
          ? String(new Date(from).getDate())
          : "";
  return (
    <div className={cn(box, "flex min-h-0 flex-col px-3 pb-2 pt-2.5")}>
      <div className={heading}>{title}</div>
      <div className={cn("mt-6 flex min-h-0 flex-1 items-end", range === "month" ? "gap-[2px]" : "gap-1.5")}>
        {bars.map((b) => (
          <div key={b.from} className="group relative flex h-full flex-1 flex-col items-center justify-end">
            <span
              className={cn(
                "pointer-events-none absolute -top-5 z-10 whitespace-nowrap rounded-[4px] bg-[#1d2622] px-1.5 py-0.5 text-[10.5px] font-semibold opacity-0 shadow-lg transition-opacity duration-100 group-hover:opacity-100",
                ink.gold,
              )}
            >
              {b.secs >= 60 ? duration(b.secs) : "–"}
            </span>
            <div
              className="w-full rounded-t-[2px] bg-[#dddbcf] transition-colors duration-150 group-hover:bg-[#f6dc8f]"
              style={{ height: `${Math.max(3, (b.secs / max) * 100)}%`, opacity: b.secs >= 60 ? 0.82 : 0.16 }}
            />
          </div>
        ))}
      </div>
      <div className={cn("mt-1.5 flex", range === "month" ? "gap-[2px]" : "gap-1.5")}>
        {bars.map((b, n) => (
          <span key={b.from} className={cn("flex w-0 flex-1 justify-center whitespace-nowrap text-[10px]", n === bars.length - 1 ? ink.text : ink.dim)}>
            {label(b.from, n)}
          </span>
        ))}
      </div>
    </div>
  );
}

type Row = { id: string; secs: number; sessions: number };

export function BoardInstances({ rows, byId, total, title }: { rows: Row[]; byId: Map<string, Instance>; total: number; title: string }) {
  const t = useT();
  const nav = useNavigate();
  return (
    <div className={cn(box, "flex min-h-0 flex-col py-2")}>
      <div className={cn(heading, "px-3 pb-1")}>{title}</div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {rows.slice(0, 5).map((r) => {
          const inst = byId.get(r.id);
          const accent = instanceAccent(r.id, inst?.accent ?? null);
          return (
            <button
              key={r.id}
              disabled={!inst}
              onClick={() => nav({ to: "/instances/$id", params: { id: r.id }, search: { tab: "content" } })}
              title={inst ? t("stats.open") : undefined}
              className="group flex h-9 w-full min-w-0 shrink-0 items-center gap-2.5 px-3 text-left transition-colors duration-100 enabled:hover:bg-white/[.07]"
            >
              <InstanceIcon icon={inst?.icon} seed={r.id} accent={accent} size={20} />
              <span className="min-w-0 flex-1">
                <span className={cn("block truncate text-[12.5px] font-semibold", inst ? ink.text : ink.dim)}>{inst?.name ?? t("stats.deleted")}</span>
                <span className="mt-0.5 block h-1 overflow-hidden rounded-full bg-white/[.08]">
                  <span className="block h-full rounded-full" style={{ width: `${(r.secs / (rows[0].secs || 1)) * 100}%`, background: accent }} />
                </span>
              </span>
              <span className={cn("shrink-0 text-right text-[11.5px] tabular-nums", ink.soft)}>
                {duration(r.secs)}
                <span className={cn("ml-1.5", ink.dim)}>{Math.round((r.secs / (total || 1)) * 100)} %</span>
              </span>
              <ChevronRight
                size={13}
                className={cn("-mr-1 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5", ink.dim, !inst && "invisible")}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
