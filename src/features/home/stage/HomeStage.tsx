import { useEffect, useRef, type ReactNode } from "react";
import { ArrowLeft, BarChart3, Images, Shirt } from "lucide-react";
import { Skeleton, cn } from "@/components/ui";
import { useT } from "@/i18n";
import { useBackStep } from "@/app/useBackStep";
import { useHomeData } from "../useHomeData";
import { LobbyStage } from "./LobbyStage";
import { FriendsDock } from "./FriendsDock";
import { CreateButton, StageContinue } from "./StageLeft";
import { MorphBox } from "./MorphBox";
import { CreateFlow, SwitchPanel, type CreateStep } from "./CreateFlow";
import { SwitchList } from "./SwitchList";
import { useStepNav } from "./useStepNav";
import { useOnboardingActive } from "@/features/onboarding/store";
import { StageGreeting } from "./StageGreeting";
import { usePickedInstance } from "./InstanceSwitch";
import { useStageView } from "./view";
import { FriendDragGhost } from "./FriendDrag";
import { ShotsControls } from "./ShotsControls";
import { WardrobePanel } from "./WardrobePanel";

export function HomeStage() {
  const t = useT();
  const stage = useRef<HTMLDivElement>(null);
  const flow = useStepNav<CreateStep | "switch">();
  const create = flow.step;
  const setCreate = (s: CreateStep | "switch" | null) => (s ? flow.go(s) : flow.close());
  const { stats, setStats, shots, setShots, skins, setSkins, sky: skyOn, setSky, intro, endIntro } = useStageView();
  const onboarding = useOnboardingActive();
  const sky = skyOn && !onboarding;
  const hide = cn("transition-opacity duration-300", (stats || shots || skins || sky || intro || onboarding) && "pointer-events-none opacity-0");
  useEffect(() => {
    if (!stats && !shots && !skins && !sky && !create) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && (setStats(false), setShots(false), setSky(false), flow.close());
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [stats, shots, skins, sky, create, setStats, setShots, setSky, flow.close]);
  useEffect(() => () => (setStats(false), setShots(false), setSky(false)), [setStats, setShots, setSky]);
  useBackStep(() => {
    if (!stats && !shots && !skins && !sky) return false;
    setSky(false);
    return true;
  });
  useEffect(() => {
    if (!intro) return;
    const t = window.setTimeout(endIntro, 3000);
    return () => window.clearTimeout(t);
  }, [intro, endIntro]);
  const { list, hero: last, loading } = useHomeData();
  const picked = usePickedInstance((s) => s.id);
  const hero = list.find((i) => i.id === picked) ?? last;
  return (
    <div
      ref={stage}
      data-part="home"
      className="vl-on-scene @container relative isolate h-full overflow-hidden"
      onWheel={(e) => {
        if (stats || shots || skins || Math.abs(e.deltaY) < 4 || (e.target as HTMLElement).closest(".scroll")) return;
        setSky(e.deltaY > 0);
      }}
    >
      <LobbyStage stageRef={stage} />
      <div className={cn("absolute bottom-6 left-6 flex max-w-[calc(100%-300px)] flex-col items-start gap-6", hide)}>
        {!loading && !hero && !create && <StageGreeting count={list.length} loading={loading} />}
        {!loading && !hero && !create && <CreateButton onClick={() => setCreate("choose")} />}
        {loading ? (
          <Skeleton className="h-[64px] w-[420px] rounded-panel" />
        ) : (
          (hero || create) && (
            <MorphBox view={create ?? "play"}>
              {create === "switch" && hero ? (
                <SwitchPanel title={t("home.stage.switch")} onClose={() => setCreate(null)}>
                  <SwitchList current={hero} list={list} onDone={() => setCreate(null)} />
                </SwitchPanel>
              ) : create && create !== "switch" ? (
                <CreateFlow step={create} onStep={flow.go} onBack={flow.back} onClose={flow.close} />
              ) : (
                hero && <StageContinue key={hero.id} instance={hero} onCreate={() => setCreate("choose")} onSwitch={() => setCreate("switch")} />
              )}
            </MorphBox>
          )
        )}
      </div>
      <FriendDragGhost />
      <ShotsControls show={shots && !intro && !onboarding} />
      <WardrobePanel show={skins && !intro && !onboarding} />
      <div className={cn("absolute bottom-6 right-6 flex items-end gap-2 transition-opacity duration-300", (intro || onboarding || skins) && "pointer-events-none opacity-0")}>
        <ViewButton on={skins} set={setSkins} label={t("home.stage.skins")} icon={<Shirt size={17} />} />
        <ViewButton on={shots} set={setShots} label={t("shots.title")} icon={<Images size={17} />} />
        <ViewButton on={stats} set={setStats} label={t("home.stage.stats")} icon={<BarChart3 size={17} />} />
        <FriendsDock />
      </div>
    </div>
  );
}

function ViewButton({ on, set, label, icon }: { on: boolean; set: (on: boolean) => void; label: string; icon: ReactNode }) {
  const t = useT();
  const text = on ? t("home.stage.stats_close") : label;
  return (
    <button
      onClick={() => set(!on)}
      aria-pressed={on}
      aria-label={text}
      title={text}
      className="vl-scene-glass grid h-10 w-10 place-items-center rounded-pill text-text transition-colors duration-150 hover:bg-white/10"
    >
      {on ? <ArrowLeft size={17} /> : icon}
    </button>
  );
}
