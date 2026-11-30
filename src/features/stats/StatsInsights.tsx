import { useMemo, useState } from "react";
import { Tooltip, cn } from "@/components/ui";
import { formatDuration } from "@/lib/format";
import type { PlaySession } from "@/lib/types";
import { intlLocale, useLang, useT } from "@/i18n";
import { SubNav } from "@/features/instances/page/SubNav";
import { toolRow } from "@/features/instances/page/ListPanel";
import { spread } from "./insights";
import { ActivityHeatmap, HeatLegend } from "./StatsActivity";

export const hourLabel = (h: number, loc: string) => new Date(2000, 0, 1, h).toLocaleTimeString(loc, { hour: "numeric" });
export const dayName = (i: number, loc: string, style: "long" | "short") => new Date(2024, 0, 1 + i).toLocaleDateString(loc, { weekday: style });

function Bars({ values, label, tip, current }: { values: number[]; label: (i: number) => string; tip: (i: number) => string; current?: number }) {
  const max = Math.max(1, ...values);
  return (
    <>
      <div className="flex h-[140px] items-end gap-1 border-b border-line2">
        {values.map((v, i) => (
          <Tooltip key={i} content={tip(i)}>
            <div className="group relative flex h-full flex-1 items-end justify-center">
              <div className="absolute inset-0 rounded-xs group-hover:bg-white/[.04]" />
              <div
                className={cn("relative w-full max-w-[40px] rounded-t-xs bg-brand transition-[filter] duration-150 group-hover:brightness-115", i !== current && "opacity-80")}
                style={{ height: `${(v / max) * 100}%`, minHeight: v >= 60 ? 2 : 0 }}
              />
            </div>
          </Tooltip>
        ))}
      </div>
      <div className="mt-2 flex gap-1 text-center text-caption text-dim">
        {values.map((_, i) => (
          <span key={i} className={cn("flex w-0 flex-1 justify-center whitespace-nowrap", i === current && "font-semibold text-text")}>
            {label(i)}
          </span>
        ))}
      </div>
    </>
  );
}

type View = "hours" | "weekdays" | "year";

export function Rhythm({ list, from, year }: { list: PlaySession[]; from: number; year: PlaySession[] }) {
  const t = useT();
  const loc = intlLocale(useLang((s) => s.lang));
  const [view, setView] = useState<View>("hours");
  const s = useMemo(() => spread(list, from), [list, from]);
  const now = new Date();
  const time = (secs: number) => (secs >= 60 ? formatDuration(secs) : t("stats.not_played"));
  return (
    <section className="min-w-0 overflow-hidden rounded-card border border-line bg-panel">
      <div className={toolRow}>
        <SubNav<View>
          value={view}
          onChange={setView}
          items={[
            { value: "hours", label: t("stats.rhythm.hours") },
            { value: "weekdays", label: t("stats.rhythm.weekdays") },
            { value: "year", label: t("stats.rhythm.year") },
          ]}
        />
        <div className="flex-1" />
        {view === "year" && <HeatLegend />}
      </div>
      <div className="px-5 pb-4 pt-2">
        {view === "hours" ? (
          <Bars
            values={s.hours}
            current={now.getHours()}
            label={(h) => (h % 3 === 0 ? hourLabel(h, loc) : "")}
            tip={(h) => `${hourLabel(h, loc)} – ${hourLabel((h + 1) % 24, loc)}: ${time(s.hours[h])}`}
          />
        ) : view === "weekdays" ? (
          <Bars
            values={s.weekdays}
            current={(now.getDay() + 6) % 7}
            label={(i) => dayName(i, loc, "short")}
            tip={(i) => `${dayName(i, loc, "long")}: ${time(s.weekdays[i])}`}
          />
        ) : (
          <ActivityHeatmap year={year} />
        )}
      </div>
    </section>
  );
}
