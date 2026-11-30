import { Tooltip, cn } from "@/components/ui";
import { formatDuration } from "@/lib/format";
import { intlLocale, useLang, useT } from "@/i18n";
import type { Range } from "./usePlaytimeStats";

type Bar = { from: number; secs: number };

function axisStep(maxSecs: number): number {
  const h = maxSecs / 3600;
  for (const step of [0.25, 0.5, 1, 2, 3, 5, 10, 20, 25, 50, 100, 200]) if (h / step <= 4) return step;
  return Math.ceil(h / 4 / 100) * 100;
}

export function PlayChart({ bars, range }: { bars: Bar[]; range: Range }) {
  const t = useT();
  const loc = intlLocale(useLang((s) => s.lang));
  const max = Math.max(1, ...bars.map((b) => b.secs));
  const step = axisStep(max);
  const ticks = Array.from({ length: Math.max(1, Math.ceil(max / 3600 / step)) + 1 }, (_, n) => n * step);
  const top = ticks[ticks.length - 1] * 3600;
  const tick = (h: number) => (h === 0 ? "0" : h < 1 ? `${Math.round(h * 60)} min` : `${h.toLocaleString(loc, { maximumFractionDigits: 2 })} h`);
  const label = (from: number) =>
    range === "year"
      ? new Date(from).toLocaleDateString(loc, { month: "short" })
      : range === "week"
        ? new Date(from).toLocaleDateString(loc, { weekday: "short" })
        : new Date(from).getDate().toString();
  const tip = (b: Bar) =>
    `${new Date(b.from).toLocaleDateString(loc, range === "year" ? { month: "long", year: "numeric" } : { weekday: "long", day: "numeric", month: "long" })}: ${b.secs >= 60 ? formatDuration(b.secs) : t("stats.not_played")}`;
  return (
    <div>
      <div className="flex gap-3">
        <div className="relative h-[180px] w-12 shrink-0 text-right text-caption tabular-nums text-dim">
          {ticks.map((h) => (
            <span key={h} className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: `${(h * 3600 * 100) / top}%` }}>
              {tick(h)}
            </span>
          ))}
        </div>
        <div className="relative flex h-[180px] flex-1 items-end gap-1 border-b border-line2">
          {ticks.slice(1).map((h) => (
            <div key={h} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-line" style={{ bottom: `${(h * 3600 * 100) / top}%` }} />
          ))}
          {bars.map((b, n) => (
            <Tooltip key={b.from} content={tip(b)}>
              <div className="group relative flex h-full flex-1 items-end justify-center">
                <div className="absolute inset-0 rounded-xs group-hover:bg-white/[.03]" />
                <div
                  className={cn(
                    "relative w-full max-w-[40px] rounded-t-xs bg-brand transition-[height,filter] duration-150 group-hover:brightness-110",
                    n === bars.length - 1 ? "opacity-100" : "opacity-85",
                  )}
                  style={{ height: `${(b.secs / top) * 100}%`, minHeight: b.secs >= 60 ? 2 : 0 }}
                />
              </div>
            </Tooltip>
          ))}
        </div>
      </div>
      <div className="ml-[60px] mt-2 flex gap-1 text-center text-caption text-dim">
        {bars.map((b, n) => {
          const current = n === bars.length - 1;
          return (
            <span key={b.from} className={cn("flex-1 truncate", current && "font-semibold text-text")}>
              {range !== "month" || n % 3 === 0 || current ? label(b.from) : ""}
            </span>
          );
        })}
      </div>
    </div>
  );
}
