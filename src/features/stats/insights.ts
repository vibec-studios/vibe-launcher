import type { PlaySession } from "@/lib/types";

const HOUR = 3_600_000;

export const dayKey = (t: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};
const nextDay = (k: number) => dayKey(k + 36 * HOUR);
const prevDay = (k: number) => dayKey(k - 12 * HOUR);

export type Place = { kind: "world" | "server"; name: string; secs: number; sessions: number };

export function spread(list: PlaySession[], from: number) {
  const hours: number[] = Array(24).fill(0);
  const weekdays: number[] = Array(7).fill(0);
  let longest = { secs: 0, at: 0 };
  const places = new Map<string, Place>();
  for (const s of list) {
    const start = Math.max(s.start, from);
    if (s.end <= start) continue;
    const secs = (s.end - start) / 1000;
    if (secs > longest.secs) longest = { secs, at: s.start };
    for (let t = start; t < s.end; ) {
      const d = new Date(t);
      const next = Math.min(s.end, new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1).getTime());
      hours[d.getHours()] += (next - t) / 1000;
      weekdays[(d.getDay() + 6) % 7] += (next - t) / 1000;
      t = next;
    }
    const name = s.server ?? s.world;
    if (!name) continue;
    const kind = s.server ? "server" : "world";
    const key = `${kind}:${s.instance_id}:${name}`;
    const e = places.get(key) ?? { kind, name, secs: 0, sessions: 0 };
    e.secs += secs;
    e.sessions++;
    places.set(key, e);
  }
  const peak = (l: number[]) => l.reduce((best, v, i) => (v > l[best] ? i : best), 0);
  return {
    hours,
    weekdays,
    longest,
    peakHour: peak(hours),
    peakDay: peak(weekdays),
    places: [...places.values()].sort((a, b) => b.secs - a.secs),
  };
}

export function activity(list: PlaySession[]) {
  const days = new Map<number, number>();
  for (const s of list)
    for (let t = s.start; t < s.end; ) {
      const k = dayKey(t);
      const next = Math.min(s.end, nextDay(k));
      days.set(k, (days.get(k) ?? 0) + (next - t) / 1000);
      t = next;
    }
  const played = (k: number) => (days.get(k) ?? 0) >= 60;
  const today = dayKey(Date.now());
  let current = 0;
  for (let k = played(today) ? today : prevDay(today); played(k); k = prevDay(k)) current++;
  let best = 0;
  let run = 0;
  let prev = 0;
  for (const d of [...days.keys()].filter(played).sort((a, b) => a - b)) {
    run = prev && prevDay(d) === prev ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { days, current, best };
}

export function calendar(weeks: number) {
  const today = dayKey(Date.now());
  const monday = dayKey(today - ((new Date(today).getDay() + 6) % 7) * 24 * HOUR);
  let start = monday;
  for (let i = 0; i < (weeks - 1) * 7; i++) start = prevDay(start);
  const cols: number[][] = [];
  for (let k = start; k <= today; ) {
    const col: number[] = [];
    for (let i = 0; i < 7; i++) {
      col.push(k);
      k = nextDay(k);
    }
    cols.push(col);
  }
  return { cols, today };
}
