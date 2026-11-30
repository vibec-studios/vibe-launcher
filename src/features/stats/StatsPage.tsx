// OWNER: Frontend-Agent A. Spielzeit-Statistik: letzte 7/30 Tage bzw. 12 Monate. Oben eine Übersicht (Gesamtzeit, Kennzahlen,
// Balken je Tag bzw. Monat), darunter Instanzen und Orte, dann der Rhythmus (Tageszeit, Wochentag, Jahr).
import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { CalendarDays } from "lucide-react";
import { useInstances } from "@/lib/queries";
import { Button, EmptyState, ErrorState, Page, Segmented, Skeleton } from "@/components/ui";
import { MetaChip } from "@/components/instance/MetaChip";
import { PageHead } from "@/components/PageHead";
import { intlLocale, useLang, useT } from "@/i18n";
import { usePlaytimeStats, useSessions, type Range } from "./usePlaytimeStats";
import { StatsOverview } from "./StatsOverview";
import { Rhythm } from "./StatsInsights";
import { InstanceList, PlaceList } from "./StatsLists";

export function StatsPage() {
  const t = useT();
  const nav = useNavigate();
  const lang = useLang((s) => s.lang);
  const loc = intlLocale(lang);
  const [range, setRange] = useState<Range>("week");
  const { q, start, edges, data, loading, empty } = usePlaytimeStats(range);
  const list = q.data ?? [];
  const year = useSessions("year").list;
  const { data: instances = [] } = useInstances();
  const byId = useMemo(() => new Map(instances.map((i) => [i.id, i])), [instances]);

  const period = useMemo(() => {
    const last = edges[edges.length - 1];
    const end = range === "year" ? Date.now() : last;
    try {
      return new Intl.DateTimeFormat(loc, range === "year" ? { month: "short", year: "numeric" } : { day: "numeric", month: "short" }).formatRange(
        new Date(start),
        new Date(end),
      );
    } catch {
      return "";
    }
  }, [edges, range, start, loc]);

  return (
    <Page width="wide">
      <PageHead
        title={<h1>{t("stats.title")}</h1>}
        chips={period && <MetaChip icon={<CalendarDays size={13} />}>{period}</MetaChip>}
        actions={
          <Segmented<Range>
            size="md"
            value={range}
            onChange={setRange}
            items={[
              { value: "week", label: t("stats.range.week") },
              { value: "month", label: t("stats.range.month") },
              { value: "year", label: t("stats.range.year") },
            ]}
          />
        }
      />

      {q.isError ? (
        <div className="rounded-card border border-line bg-panel">
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        </div>
      ) : loading ? (
        <div className="flex flex-col gap-3" aria-busy>
          <Skeleton className="h-[330px] rounded-card" />
          <Skeleton className="h-[220px] rounded-card" />
        </div>
      ) : empty ? (
        <div className="rounded-card border border-line bg-panel">
          <EmptyState
            icon="chart"
            title={t(`stats.empty.title.${range}`)}
            text={t("stats.empty.text")}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {range !== "year" && (
                  <Button size="sm" onClick={() => setRange("year")}>
                    {t("stats.empty.show_year")}
                  </Button>
                )}
                <Button size="sm" variant="subtle" onClick={() => nav({ to: "/instances" })}>
                  {t("stats.empty.library")}
                </Button>
              </div>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <StatsOverview data={data} range={range} list={list} from={start} year={year} />
          <div className="grid grid-cols-[1.4fr_1fr] gap-3 max-[1000px]:grid-cols-1">
            <InstanceList rows={data.rows} byId={byId} total={data.total} />
            <PlaceList list={list} from={start} />
          </div>
          <Rhythm list={list} from={start} year={year} />
        </div>
      )}
    </Page>
  );
}
