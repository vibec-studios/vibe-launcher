import { forwardRef, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Maximize2 } from "lucide-react";
import { useInstances } from "@/lib/queries";
import { instanceAccent } from "@/lib/format";
import { cn } from "@/components/ui";
import { InstanceIcon } from "@/components/instance/InstanceIcon";
import { intlLocale, useLang, useT } from "@/i18n";
import { duration, usePlaytimeStats, usePrefetchPlaytime, type Range } from "@/features/stats/usePlaytimeStats";
import { BOARD_H, BOARD_W } from "../lobby/boardSize";
import { BoardChart, BoardInstances, Kpi, chalkGrain, ink } from "./StatsBoardParts";

const RANGES: Range[] = ["week", "month", "year"];

const hours = (s: number, loc: string) => (s < 3600 ? duration(s) : `${(s / 3600).toLocaleString(loc, { maximumFractionDigits: 1 })} h`);

export const StatsBoard = forwardRef<HTMLDivElement, { centered?: boolean }>(function StatsBoard({ centered }, ref) {
  const t = useT();
  const nav = useNavigate();
  const loc = intlLocale(useLang((s) => s.lang));
  const [range, setRange] = useState<Range>("week");
  usePrefetchPlaytime();
  const { data, empty, loading } = usePlaytimeStats(range);
  const { data: instances = [] } = useInstances();
  const byId = useMemo(() => new Map(instances.map((i) => [i.id, i])), [instances]);
  const top = data.rows[0];
  const topInst = top ? byId.get(top.id) : undefined;
  return (
    <div
      ref={ref}
      style={{ width: BOARD_W, height: BOARD_H, maskImage: chalkGrain(), WebkitMaskImage: chalkGrain(), ...(centered ? {} : { opacity: 0, visibility: "hidden" }) }}
      className={cn(
        "absolute flex flex-col gap-3 p-5 [text-shadow:0_0_5px_rgb(255_255_255/0.22)]",
        ink.soft,
        centered ? "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-panel bg-[#2e3a34]" : "left-0 top-0 origin-top-left mix-blend-screen",
      )}
    >
      <div className="flex items-center gap-3">
        <span className={cn("font-display text-[15px] uppercase tracking-[0.04em]", ink.gold)}>{t("home.stage.stats")}</span>
        <div className="ml-auto flex items-center gap-0.5 rounded-[7px] p-0.5 shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.18)]">
          {RANGES.map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              aria-pressed={range === r}
              className={cn(
                "rounded-[4px] px-2.5 py-1 text-[11.5px] font-semibold transition-colors duration-150",
                range === r ? cn(ink.gold, "shadow-[inset_0_0_0_1.5px_rgb(246_220_143/0.75)]") : cn(ink.soft, "hover:bg-white/10 hover:text-[#f3f1e8]"),
              )}
            >
              {t(`stats.range.${r}`)}
            </button>
          ))}
        </div>
        <button
          onClick={() => nav({ to: "/stats" })}
          className={cn(
            "group flex items-center gap-1.5 rounded-[6px] bg-white/[.05] px-2.5 py-1 text-[11.5px] font-semibold shadow-[inset_0_0_0_1px_rgb(246_220_143/0.35)] transition-all duration-150",
            "hover:bg-white/10 hover:text-[#fff6d8] hover:shadow-[inset_0_0_0_1.5px_rgb(246_220_143/0.9)]",
            ink.gold,
          )}
        >
          <Maximize2 size={12} className="transition-transform duration-150 group-hover:scale-110" />
          {t("home.stage.stats_open")}
        </button>
      </div>
      {loading ? null : empty ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <p className={cn("text-[15px] font-semibold", ink.text)}>{t(`stats.empty.title.${range}`)}</p>
          {range !== "year" && (
            <button
              onClick={() => setRange("year")}
              className={cn("rounded-[6px] bg-white/[.06] px-3 py-1.5 text-[12px] font-semibold transition-colors duration-150 hover:bg-white/[.12]", ink.gold)}
            >
              {t("stats.empty.show_year")}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2.5">
            <Kpi
              label={t("stats.total")}
              value={hours(data.total, loc)}
              sub={t(range === "year" ? "stats.total_sub_months" : "stats.total_sub_days", { n: data.active, of: data.bars.length })}
            />
            <Kpi
              label={t("stats.sessions")}
              value={data.sessions.toLocaleString(loc)}
              sub={data.sessions ? t("stats.avg", { time: duration(data.total / data.sessions) }) : null}
            />
            <Kpi
              label={t("stats.top")}
              name
              value={
                top ? (
                  <span className="flex min-w-0 items-center gap-2">
                    <InstanceIcon icon={topInst?.icon} seed={top.id} accent={instanceAccent(top.id, topInst?.accent ?? null)} size={20} />
                    <span className="truncate">{topInst?.name ?? t("stats.deleted")}</span>
                  </span>
                ) : (
                  "–"
                )
              }
              sub={top ? t("stats.top_sub", { time: duration(top.secs), pct: Math.round((top.secs / (data.total || 1)) * 100) }) : null}
            />
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-[1.3fr_1fr] gap-2.5">
            <BoardChart bars={data.bars} range={range} loc={loc} title={t(range === "year" ? "stats.chart.per_month" : "stats.chart.per_day")} />
            <BoardInstances rows={data.rows} byId={byId} total={data.total} title={t("stats.per_instance")} />
          </div>
        </>
      )}
    </div>
  );
});
