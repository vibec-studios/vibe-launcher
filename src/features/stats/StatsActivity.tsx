import { useMemo } from "react";
import { cn } from "@/components/ui";
import { formatDuration } from "@/lib/format";
import type { PlaySession } from "@/lib/types";
import { intlLocale, useLang, useT } from "@/i18n";
import { activity, calendar } from "./insights";

const LEVELS = ["bg-white/[.05]", "bg-brand/30", "bg-brand/55", "bg-brand/80", "bg-brand"];

export function HeatLegend() {
  const t = useT();
  return (
    <div className="flex items-center gap-1.5 text-caption text-dim">
      {t("stats.activity_less")}
      {LEVELS.map((c) => (
        <span key={c} className={cn("h-[11px] w-[11px] rounded-[3px]", c)} />
      ))}
      {t("stats.activity_more")}
    </div>
  );
}

export function ActivityHeatmap({ year }: { year: PlaySession[] }) {
  const t = useT();
  const loc = intlLocale(useLang((s) => s.lang));
  const { days } = useMemo(() => activity(year), [year]);
  const { cols, today } = useMemo(() => calendar(53), []);
  const max = Math.max(1, ...days.values());
  const level = (secs: number) => (secs < 60 ? 0 : Math.min(4, 1 + Math.floor((secs / max) * 3.999)));
  const months = cols.map((c, i) => {
    const m = new Date(c[0]).getMonth();
    return i === 0 || new Date(cols[i - 1][0]).getMonth() !== m ? new Date(c[0]).toLocaleDateString(loc, { month: "short" }) : "";
  });
  return (
    <div className="overflow-x-auto pb-1">
      <div className="flex min-w-max justify-between gap-[3px]">
        {cols.map((col, i) => (
          <div key={col[0]} className="flex flex-col gap-[3px]">
            <span className="h-4 whitespace-nowrap text-caption leading-none text-dim">{months[i]}</span>
            {col.map((k) => {
              const secs = days.get(k) ?? 0;
              return (
                <span
                  key={k}
                  title={k > today ? undefined : `${new Date(k).toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "long" })}: ${secs >= 60 ? formatDuration(secs) : t("stats.not_played")}`}
                  className={cn(
                    "h-[15px] w-[15px] rounded-[3px] transition-transform duration-100 hover:scale-125",
                    k > today ? "invisible" : LEVELS[level(secs)],
                    k === today && "ring-1 ring-text/60",
                  )}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
