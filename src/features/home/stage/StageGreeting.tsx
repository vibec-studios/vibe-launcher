import { Link } from "@tanstack/react-router";
import { Clock, Layers } from "lucide-react";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui";
import { useT } from "@/i18n";
import { useGreeting } from "../useHomeData";
import { usePlayer } from "./usePlayer";

function daypart(h: number) {
  if (h >= 5 && h < 11) return "home.stage.morning";
  if (h >= 11 && h < 18) return "home.stage.day";
  if (h >= 18 && h < 23) return "home.stage.evening";
  return "home.stage.night";
}

function Pill({ icon, to, children }: { icon: ReactNode; to: "/stats" | "/instances"; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex h-7 items-center gap-1.5 rounded-pill bg-surface2 px-2.5 text-[12.5px] font-medium text-muted shadow-[inset_0_0_0_1px_var(--line-1)] backdrop-blur-sm transition-colors duration-150 hover:bg-surface3 hover:text-text"
    >
      {icon}
      {children}
    </Link>
  );
}

export function StageGreeting({ count, loading }: { count: number; loading: boolean }) {
  const t = useT();
  const g = useGreeting(count);
  const { name } = usePlayer();
  if (loading || g.pending)
    return (
      <div className="flex flex-col gap-2.5" aria-busy>
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="h-10 w-72" />
      </div>
    );
  return (
    <header data-part="home-header" className="flex min-w-0 flex-col gap-3">
      <div className="min-w-0">
        <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted">{t(daypart(new Date().getHours()))}</p>
        <h1 className="vl-scene-name mt-1.5 truncate text-[40px] leading-[1.1] text-text" title={name ?? undefined}>
          {name ?? g.title}
        </h1>
      </div>
      {count > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Pill icon={<Layers size={13} />} to="/instances">
            {g.summary}
          </Pill>
          <Pill icon={<Clock size={13} />} to="/stats">
            {g.week}
          </Pill>
        </div>
      )}
    </header>
  );
}
