import { useMemo, type RefObject } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Images } from "lucide-react";
import { cn } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { useT } from "@/i18n";
import { openShot, ShotThumb, useScreenshots } from "@/features/screenshots/shots";
import { SHOTS_H, SHOTS_W } from "../lobby/boardSize";
import { SLOT } from "../lobby/photoline";
import { useStageView } from "./view";

const HALF = Math.floor(SLOT.count / 2);
const wrap = (i: number, n: number) => ((i % n) + n) % n;

export function useVaultShots() {
  const { data } = useScreenshots(null);
  return useMemo(() => (data ?? []).filter((s) => !s.file_name.startsWith("panorama_")).sort((a, b) => b.taken_at - a.taken_at), [data]);
}

export function useVaultOpen() {
  const nav = useNavigate();
  return (path?: string) => {
    if (path) openShot(path);
    nav({ to: "/screenshots" });
  };
}

export function ShotsLine({ slots }: { slots: RefObject<(HTMLDivElement | null)[]> }) {
  const t = useT();
  const shots = useVaultShots();
  const index = useStageView((s) => s.shotIndex);
  const step = useStageView((s) => s.stepShot);
  const open = useVaultOpen();
  const n = shots.length;
  return (
    <>
      {Array.from({ length: SLOT.count }, (_, i) => {
        const shot = n ? shots[wrap(index + i - HALF, n)] : null;
        const center = i === HALF;
        return (
          <div
            key={i}
            ref={(el) => {
              slots.current[i] = el;
            }}
            style={{ width: SHOTS_W, height: SHOTS_H, opacity: 0, visibility: "hidden" }}
            className="absolute left-0 top-0 flex origin-top-left flex-col bg-[#f4f1ea] p-4 pb-0 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.06)]"
          >
            <button
              disabled={!shot}
              onClick={() => shot && (center ? open(shot.path) : step(i - HALF))}
              className={cn("group relative h-[288px] w-full overflow-hidden bg-[#1b1d24]", center ? "cursor-zoom-in" : "cursor-pointer")}
            >
              {shot ? (
                <ShotThumb path={shot.path} className="absolute inset-0" />
              ) : (
                center && (
                  <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-white/70">
                    <Images size={30} className="text-white/35" />
                    <span className="text-[15px] font-semibold">{t("shots.empty.title")}</span>
                  </span>
                )
              )}
              <span className="pointer-events-none absolute inset-0 shadow-[inset_0_0_0_3px_rgb(139_124_255/0)] transition-shadow duration-150 group-hover:shadow-[inset_0_0_0_3px_rgb(139_124_255/0.85)]" />
            </button>
            <span className="flex flex-1 items-center justify-center font-display text-[17px] tracking-[0.04em] text-[#5b5664]">{shot ? formatDate(shot.taken_at) : ""}</span>
          </div>
        );
      })}
    </>
  );
}
