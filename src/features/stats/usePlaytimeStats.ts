import { useEffect, useMemo } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import { sumIn } from "./playtime";

export type Range = "week" | "month" | "year";

const DAY = 86_400_000;
const startOfDay = (t: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

function buckets(range: Range, now = Date.now()): { start: number; edges: number[] } {
  if (range === "year") {
    const d = new Date(now);
    const edges: number[] = [];
    for (let m = 11; m >= 0; m--) edges.push(new Date(d.getFullYear(), d.getMonth() - m, 1).getTime());
    return { start: edges[0], edges };
  }
  const days = range === "week" ? 7 : 30;
  const today = startOfDay(now);
  const edges = Array.from({ length: days }, (_, i) => today - (days - 1 - i) * DAY);
  return { start: edges[0], edges };
}

export function duration(s: number): string {
  if (s <= 0) return "–";
  if (s < 60) return "< 1 min";
  if (s >= 100 * 3600) return `${Math.round(s / 3600).toLocaleString()} h`;
  return formatDuration(s);
}

function playtimeQuery(range: Range, start: number) {
  return { queryKey: ["playtime", range, start], queryFn: () => api.playtimeSessions(start), staleTime: 30_000 };
}

export function usePrefetchPlaytime() {
  const qc = useQueryClient();
  useEffect(() => {
    for (const r of ["week", "month", "year"] as Range[]) void qc.prefetchQuery(playtimeQuery(r, buckets(r).start));
  }, [qc]);
}

export function usePlaytimeStats(range: Range) {
  const { start, edges } = useMemo(() => buckets(range), [range]);
  const q = useQuery({ ...playtimeQuery(range, start), placeholderData: keepPreviousData });
  const data = useMemo(() => {
    const list = q.data ?? [];
    const bars = edges.map((from, n) => {
      const to = edges[n + 1] ?? (range === "year" ? new Date(new Date(from).getFullYear(), new Date(from).getMonth() + 1, 1).getTime() : from + DAY);
      return { from, to, secs: sumIn(list, from, to) };
    });
    const perInst = new Map<string, { secs: number; sessions: number }>();
    for (const s of list) {
      const secs = Math.max(0, s.end - Math.max(s.start, start)) / 1000;
      const e = perInst.get(s.instance_id) ?? { secs: 0, sessions: 0 };
      e.secs += secs;
      e.sessions++;
      perInst.set(s.instance_id, e);
    }
    const rows = [...perInst.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.secs - a.secs);
    const total = bars.reduce((n, b) => n + b.secs, 0);
    const active = bars.filter((b) => b.secs >= 60).length;
    return { bars, rows, total, active, sessions: list.length };
  }, [q.data, edges, range, start]);
  return { q, start, edges, data, loading: !q.data && !q.isError, empty: !!q.data && data.total < 60 };
}

export function useSessions(range: Range) {
  const { start } = useMemo(() => buckets(range), [range]);
  const q = useQuery({ ...playtimeQuery(range, start), placeholderData: keepPreviousData });
  return { list: q.data ?? [], start };
}
