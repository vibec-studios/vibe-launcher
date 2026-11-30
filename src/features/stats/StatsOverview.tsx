import { useMemo } from "react";
import type { PlaySession } from "@/lib/types";
import { intlLocale, useLang, useT } from "@/i18n";
import { Figure } from "./StatsKpi";
import { PlayChart } from "./StatsChart";
import { activity, spread } from "./insights";
import { dayName, hourLabel } from "./StatsInsights";
import { duration, type Range } from "./usePlaytimeStats";

type Data = { bars: { from: number; secs: number }[]; total: number; active: number; sessions: number };

export function StatsOverview({ data, range, list, from, year }: { data: Data; range: Range; list: PlaySession[]; from: number; year: PlaySession[] }) {
  const t = useT();
  const loc = intlLocale(useLang((s) => s.lang));
  const s = useMemo(() => spread(list, from), [list, from]);
  const a = useMemo(() => activity(year), [year]);
  const days = (n: number) => (n === 1 ? t("stats.days_one") : t("stats.days_n", { n }));
  return (
    <section className="rounded-card border border-line bg-panel">
      <div className="grid grid-cols-[1.4fr_repeat(4,minmax(0,1fr))] gap-5 px-5 pb-2 pt-5 max-[1100px]:grid-cols-3 max-[1100px]:gap-y-4">
        <Figure
          hero
          label={t("stats.total")}
          value={duration(data.total)}
          sub={t(range === "year" ? "stats.total_sub_months" : "stats.total_sub_days", { n: data.active, of: data.bars.length })}
        />
        <Figure
          label={t("stats.sessions")}
          value={data.sessions.toLocaleString(loc)}
          sub={data.sessions ? t("stats.avg", { time: duration(data.total / data.sessions) }) : null}
        />
        <Figure
          label={t("stats.longest")}
          value={duration(s.longest.secs)}
          sub={s.longest.at ? t("stats.longest_sub", { date: new Date(s.longest.at).toLocaleDateString(loc, { day: "numeric", month: "long" }) }) : null}
        />
        <Figure label={t("stats.streak")} value={days(a.current)} sub={t("stats.streak_best", { days: days(a.best) })} />
        <Figure
          label={t("stats.peak")}
          value={`${hourLabel(s.peakHour, loc)} – ${hourLabel((s.peakHour + 1) % 24, loc)}`}
          sub={t("stats.peak_sub", { day: dayName(s.peakDay, loc, "long") })}
        />
      </div>
      <div className="px-5 pb-4 pt-5">
        <PlayChart bars={data.bars} range={range} />
      </div>
    </section>
  );
}
