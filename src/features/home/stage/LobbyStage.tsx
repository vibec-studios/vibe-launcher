import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui";
import { MsaDialog } from "@/features/accounts/MsaDialog";
import { isRunning, useGameStore } from "@/lib/queries";
import { useT } from "@/i18n";
import { usePlayer } from "./usePlayer";
import { useLobbyAssets } from "../lobby/images";
import { StatsBoard } from "./StatsBoard";
import { ShotsLine } from "./ShotsLine";
import { useStageView } from "./view";
import { useOnboardingActive } from "@/features/onboarding/store";
import { SkyVersion } from "./SkyVersion";
import { useSceneFriends } from "./sceneFriends";
import { useFriendDrag } from "./FriendDrag";
import { useFriends } from "@/features/social/hooks";

const loadScene = () => import("../lobby/LobbyScene");
const LobbyScene = lazy(loadScene);
void loadScene();
const SkinViewer3D = lazy(() => import("@/features/skins/SkinViewer3D"));

function useScenePaused(ref: RefObject<HTMLElement | null>) {
  const game = useGameStore((s) => Object.values(s.states).some(isRunning));
  const [hidden, setHidden] = useState(document.visibilityState === "hidden");
  const [offscreen, setOffscreen] = useState(false);
  useEffect(() => {
    const vis = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", vis);
    const el = ref.current;
    const io = el
      ? new IntersectionObserver(([e]) => setOffscreen(!e.isIntersecting))
      : null;
    if (el) io?.observe(el);
    return () => {
      document.removeEventListener("visibilitychange", vis);
      io?.disconnect();
    };
  }, [ref]);
  return game || hidden || offscreen;
}

const sky =
  "linear-gradient(180deg, #0d0b3a 0%, #2a1a66 38%, #8a4d8c 56%, #6f76c8 64%, #a9b4f0 100%)";

export function LobbyStage({
  stageRef,
  children,
}: {
  stageRef: RefObject<HTMLDivElement | null>;
  children?: ReactNode;
}) {
  const t = useT();
  const p = usePlayer();
  const onboarding = useOnboardingActive();
  const paused = useScenePaused(stageRef) || onboarding;
  const assets = useLobbyAssets();
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [msa, setMsa] = useState(false);
  const stats = useStageView((s) => s.stats);
  const skyView = useStageView((s) => s.sky) && !onboarding;
  const intro = useStageView((s) => s.intro);
  const introZoom = useStageView((s) => s.introZoom);
  const endIntro = useStageView((s) => s.endIntro);
  useEffect(() => {
    if (failed) endIntro();
  }, [failed, endIntro]);
  const board = useRef<HTMLDivElement>(null);
  const shotSlots = useRef<(HTMLDivElement | null)[]>([]);
  const shots = useStageView((s) => s.shots);
  const skinsView = useStageView((s) => s.skins);
  const dress = useStageView((s) => s.dress);
  const placed = useSceneFriends((s) => s.list);
  const allFriends = useFriends();
  const sceneFriends = useMemo(
    () => placed.map((p) => ({ ...p, asleep: allFriends.find((f) => f.user.id === p.id)?.presence.status === "offline" })),
    [placed, allFriends],
  );
  const dropping = useFriendDrag((s) => !!s.friend);
  return (
    <div
      data-part="home-player"
      aria-label={p.name ?? t("home.stage.player")}
      className="fixed inset-0"
      style={{ background: sky }}
    >
      {failed
        ? p.skin && (
            <div className="absolute inset-x-0 bottom-20 top-8 mx-auto max-w-[360px]">
              <Suspense fallback={null}>
                <SkinViewer3D
                  skin={p.skin}
                  variant={p.variant}
                  cape={p.cape}
                  animation="idle"
                  zoomable={false}
                />
              </Suspense>
            </div>
          )
        : assets && (
            <Suspense fallback={null}>
              <div
                className={`absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`}
              >
                <LobbyScene
                  skin={dress.skin?.url ?? p.skin}
                  variant={dress.skin?.variant ?? p.variant}
                  cape={dress.cape === undefined ? p.cape : (p.capes.find((c) => c.id === dress.cape)?.data_url ?? null)}
                  name={p.name}
                  paused={paused}
                  view={stats ? "stats" : shots ? "shots" : skinsView ? "skins" : null}
                  sky={skyView}
                  board={board}
                  shotSlots={shotSlots}
                  friends={sceneFriends}
                  onError={() => setFailed(true)}
                  assets={assets}
                  onReady={() => setReady(true)}
                  intro={intro}
                  introZoom={introZoom}
                  onIntroEnd={endIntro}
                />
              </div>
            </Suspense>
          )}
      <div
        aria-hidden
        className={`vl-scene-scrim pointer-events-none absolute inset-0 transition-opacity duration-700 ${stats || shots || skyView ? "opacity-40" : ""}`}
      />
      {failed ? stats && <StatsBoard centered /> : <StatsBoard ref={board} />}
      {!failed && <ShotsLine slots={shotSlots} />}
      <SkyVersion show={skyView} />
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-0 shadow-[inset_0_0_0_2px_var(--ui-accent)] transition-opacity duration-150 ${dropping ? "opacity-60" : "opacity-0"}`}
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-5 flex flex-col items-center gap-2.5 [&>*]:pointer-events-auto">
        {!p.waiting && p.needsLogin && (
          <Button
            variant="subtle"
            icon={<LogIn size={15} />}
            onClick={() => setMsa(true)}
          >
            {p.account ? t("home.stage.relogin") : t("home.stage.login")}
          </Button>
        )}
        {children}
      </div>
      <MsaDialog open={msa} onOpenChange={setMsa} />
    </div>
  );
}
