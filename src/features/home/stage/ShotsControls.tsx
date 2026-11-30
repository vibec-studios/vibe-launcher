import { useEffect } from "react";
import { ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";
import { cn } from "@/components/ui";
import { useT } from "@/i18n";
import { useStageView } from "./view";
import { useVaultOpen, useVaultShots } from "./ShotsLine";

const round = "vl-scene-glass grid h-11 w-11 place-items-center rounded-pill text-text transition-colors duration-150 hover:bg-white/10";

export function ShotsControls({ show }: { show: boolean }) {
  const t = useT();
  const shots = useVaultShots();
  const index = useStageView((s) => s.shotIndex);
  const step = useStageView((s) => s.stepShot);
  const open = useVaultOpen();
  const n = shots.length;
  useEffect(() => {
    if (!show || n < 2) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [show, n, step]);
  const current = n ? (((index % n) + n) % n) + 1 : 0;
  return (
    <div className={cn("absolute inset-x-0 bottom-6 flex items-center justify-center gap-3 transition-opacity duration-300", show ? "opacity-100" : "pointer-events-none opacity-0")}>
      {n > 1 && (
        <button onClick={() => step(-1)} aria-label={t("shots.prev")} className={round}>
          <ChevronLeft size={20} />
        </button>
      )}
      <div className="vl-scene-glass flex h-11 items-center gap-3 rounded-pill pl-4 pr-1.5 text-[13px] font-semibold text-text">
        <span className="tabular-nums text-white/70">{n ? `${current} / ${n}` : "0"}</span>
        <button onClick={() => open(shots[current - 1]?.path)} className="flex h-8 items-center gap-1.5 rounded-pill bg-white/[.08] px-3 text-[12px] hover:bg-white/15">
          <Maximize2 size={13} />
          {t("home.stage.stats_open")}
        </button>
      </div>
      {n > 1 && (
        <button onClick={() => step(1)} aria-label={t("shots.next")} className={round}>
          <ChevronRight size={20} />
        </button>
      )}
    </div>
  );
}
