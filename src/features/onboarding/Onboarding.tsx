import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAccounts, useSettings } from "@/lib/queries";
import { patchSettings, setMode, useMode } from "@/lib/mode";
import { useLang, useT } from "@/i18n";
import { Button, cn, toast } from "@/components/ui";
import { Logo3D } from "@/components/Logo3D";
import { WindowControls } from "@/app/WindowControls";
import { MorphBox } from "@/features/home/stage/MorphBox";
import { useStageView } from "@/features/home/stage/view";
import { useOnboarding } from "./store";
import { OnboardingFrame } from "./components/OnboardingFrame";
import { OnbScene } from "./scene/OnbScene";
import type { Stage } from "./scene/world";
import { AccountPick, ModePick, VibePick } from "./steps/Compact";
import { ScreenImport } from "./steps/ScreenImport";
import { WelcomeStep } from "./steps/WelcomeStep";
import { StarIris } from "./steps/StarIris";
import { StarBurst } from "./steps/StarBurst";

const STEPS = 6;

export function Onboarding() {
  const t = useT();
  const nav = useNavigate();
  const mode = useMode();
  const manual = useOnboarding((s) => s.open);
  const leaving = useOnboarding((s) => s.leaving);
  const settings = useSettings().data;
  const fresh = settings?.onboarding_done === false;
  useEffect(() => {
    if (!manual && fresh && mode === "expert") void setMode("simple").catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [stage, setStage] = useState<Stage>(0);
  const lang = useLang((s) => s.lang);
  const { data: accounts = [] } = useAccounts();
  const cast = useMemo(() => (stage === 0 ? [] : accounts.map((a) => ({ skin: `https://mc-heads.net/skin/${a.uuid}`, slim: false }))), [stage, accounts]);
  const vibe = !!settings?.vibe.enabled;
  const next = () => setStage((s) => Math.min(s + 1, 5) as Stage);
  const back = () => setStage((s) => Math.max(s - 1, 0) as Stage);

  const finish = async () => {
    useOnboarding.setState({ leaving: true });
    nav({ to: "/" });
    useStageView.getState().replayIntro(true);
    window.setTimeout(() => useOnboarding.setState({ open: false, leaving: false }), 2700);
    try {
      await patchSettings({ onboarding_done: true, simple_hint_seen: true });
    } catch (e) {
      toast.error(e);
    }
  };

  if (leaving)
    return (
      <OnboardingFrame label={t("onb.aria")}>
        <StarIris />
      </OnboardingFrame>
    );

  const screen =
    stage === 4 ? (
      <ScreenImport onDone={next} />
    ) : stage === 5 ? (
      <StarBurst onDone={() => void finish()} />
    ) : null;

  return (
    <OnboardingFrame label={t("onb.aria")}>
      <OnbScene stage={stage} lang={lang} cast={cast} mode={mode === "expert" ? "dev" : "game"} vibe={vibe} screen={screen} />
      <div aria-hidden className={cn("pointer-events-none fixed inset-0 bg-white transition-opacity duration-500 ease-in", stage === 5 ? "opacity-100 delay-[1900ms]" : "opacity-0")} />
      <div aria-hidden className={cn("vl-onb-shade pointer-events-none absolute inset-0 transition-opacity duration-700", stage >= 4 && "opacity-0")} />
      <header data-tauri-drag-region className={cn("relative z-10 flex h-[var(--titlebar-h)] shrink-0 items-center pl-4 transition-opacity duration-500", stage === 5 && "opacity-0")}>
        <div data-tauri-drag-region className="flex items-center gap-2 text-[13px] font-semibold text-muted">
          <Logo3D size={22} speed={0} float={false} interactive={false} hoverSpin={false} />
          Vibe Launcher
        </div>
        <div data-tauri-drag-region className="flex h-full flex-1 items-center justify-center gap-1.5">
          {Array.from({ length: STEPS }, (_, i) => (
            <span
              key={i}
              className={cn("h-1 transition-[width,background-color] duration-200", i === stage ? "w-8 bg-brand" : i < stage ? "w-4 bg-white/40" : "w-4 bg-white/12")}
              aria-hidden
            />
          ))}
        </div>
        <WindowControls />
      </header>

      <main className={cn("relative z-10 flex min-h-0 flex-1 items-end p-6 transition-opacity duration-500", stage >= 4 && "pointer-events-none opacity-0")}>
        <MorphBox view={String(stage)} className="vl-onb-card" inner="bottom-0 left-0 w-[min(460px,calc(100vw-48px))]">
          <div className="flex flex-col gap-5 p-6">
            {stage === 0 ? <WelcomeStep /> : stage === 1 ? <AccountPick /> : stage === 2 ? <ModePick /> : <VibePick />}
            <div className="flex items-center gap-3">
              {stage > 0 && (
                <Button variant="subtle" icon={<ArrowLeft size={15} />} onClick={back}>
                  {t("common.back")}
                </Button>
              )}
              <div className="flex-1" />
              <Button variant="primary" size="lg" onClick={next} className="min-w-[150px]">
                {stage === 0 ? t("onb.start") : t("onb.next")}
                <ArrowRight size={16} />
              </Button>
            </div>
          </div>
        </MorphBox>
      </main>
    </OnboardingFrame>
  );
}
