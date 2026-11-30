import { useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRight, Globe, Server } from "lucide-react";
import type { Instance, PlaySession } from "@/lib/types";
import { instanceAccent } from "@/lib/format";
import { cn } from "@/components/ui";
import { InstanceIcon } from "@/components/instance/InstanceIcon";
import { intlLocale, useLang, useT } from "@/i18n";
import { Section } from "./StatsKpi";
import { spread } from "./insights";
import { duration } from "./usePlaytimeStats";

type Row = { id: string; secs: number; sessions: number };

export function InstanceList({ rows, byId, total }: { rows: Row[]; byId: Map<string, Instance>; total: number }) {
  const t = useT();
  const nav = useNavigate();
  const loc = intlLocale(useLang((s) => s.lang));
  return (
    <Section title={t("stats.per_instance")} flush>
      {rows.map((r) => {
        const inst = byId.get(r.id);
        const accent = instanceAccent(r.id, inst?.accent ?? null);
        return (
          <button
            key={r.id}
            disabled={!inst}
            onClick={() => nav({ to: "/instances/$id", params: { id: r.id }, search: { tab: "content" } })}
            title={inst ? t("stats.open") : undefined}
            className="group flex h-12 w-full min-w-0 items-center gap-3.5 border-t border-line px-5 text-left text-[13px] transition-colors duration-100 enabled:hover:bg-white/[.04] disabled:cursor-default"
          >
            <InstanceIcon icon={inst?.icon} seed={r.id} accent={accent} size={28} />
            <span className="min-w-0 flex-1">
              <span className={cn("block truncate font-semibold", inst ? "text-text" : "text-dim")}>{inst?.name ?? t("stats.deleted")}</span>
              <span className="mt-1 block h-1 overflow-hidden rounded-pill bg-white/[.06]">
                <span className="block h-full rounded-pill transition-[width] duration-300" style={{ width: `${(r.secs / (rows[0].secs || 1)) * 100}%`, background: accent }} />
              </span>
            </span>
            <span className="shrink-0 text-right leading-tight">
              <span className="block font-semibold tabular-nums text-text">{duration(r.secs)}</span>
              <span className="block text-caption tabular-nums text-dim">
                {Math.round((r.secs / (total || 1)) * 100)} % · {t(r.sessions === 1 ? "stats.one_session" : "stats.n_sessions", { n: r.sessions.toLocaleString(loc) })}
              </span>
            </span>
            <ChevronRight size={15} className={cn("-mr-1 shrink-0 text-dim transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-text", !inst && "invisible")} />
          </button>
        );
      })}
    </Section>
  );
}

export function PlaceList({ list, from }: { list: PlaySession[]; from: number }) {
  const t = useT();
  const loc = intlLocale(useLang((s) => s.lang));
  const places = useMemo(() => spread(list, from).places.slice(0, 6), [list, from]);
  return (
    <Section title={t("stats.places")} flush>
      {places.length ? (
        places.map((p) => (
          <div key={`${p.kind}:${p.name}`} className="flex h-12 min-w-0 items-center gap-3.5 border-t border-line px-5 text-[13px]">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-ctl bg-surface2 text-muted">
              {p.kind === "server" ? <Server size={14} /> : <Globe size={14} />}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate font-semibold text-text">{p.name}</span>
              <span className="block text-caption text-dim">{t(p.kind === "server" ? "stats.server" : "stats.world")}</span>
            </span>
            <span className="shrink-0 text-right leading-tight">
              <span className="block font-semibold tabular-nums text-text">{duration(p.secs)}</span>
              <span className="block text-caption tabular-nums text-dim">
                {t(p.sessions === 1 ? "stats.one_session" : "stats.n_sessions", { n: p.sessions.toLocaleString(loc) })}
              </span>
            </span>
          </div>
        ))
      ) : (
        <p className="border-t border-line px-5 py-4 text-meta text-dim">{t("stats.places_none")}</p>
      )}
    </Section>
  );
}
