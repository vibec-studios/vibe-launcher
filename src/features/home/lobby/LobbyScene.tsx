import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { SkinVariant } from "@/lib/types";
import type { LobbyAssets } from "./images";
import type { Engine } from "./engine";
import { releaseEngine, takeEngine } from "./engineCache";
import { scenePick, type SceneFriend } from "../stage/sceneFriends";
import type { SpotKey } from "./spots";
import { useStageView } from "../stage/view";

export interface LobbySceneProps {
  skin: string | null;
  variant: SkinVariant;
  cape: string | null;
  name: string | null;
  paused: boolean;
  view: SpotKey | null;
  sky: boolean;
  board: RefObject<HTMLDivElement | null>;
  shotSlots: RefObject<(HTMLDivElement | null)[]>;
  friends: SceneFriend[];
  assets: LobbyAssets;
  onError?: () => void;
  onReady?: () => void;
  intro?: boolean;
  introZoom?: boolean;
  onIntroEnd?: () => void;
}

export default function LobbyScene({ skin, variant, cape, name, paused, view, sky, board, shotSlots, friends, assets, onError, onReady, intro, introZoom = false, onIntroEnd }: LobbySceneProps) {
  const host = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  const fail = useRef(onError);
  fail.current = onError;
  const ready = useRef(onReady);
  ready.current = onReady;
  const introOn = useRef(intro);
  const zoomOn = useRef(introZoom);
  zoomOn.current = introZoom;
  const introEnd = useRef(onIntroEnd);
  introEnd.current = onIntroEnd;
  const viewOn = useRef(view);
  viewOn.current = view;

  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    let e: Engine;
    try {
      e = takeEngine(assets);
    } catch {
      fail.current?.();
      return;
    }
    const detach = e.attach(el, (key) => (key === "stats" ? board.current : (shotSlots.current[Number(key.slice(4))] ?? null)), viewOn.current, () => ready.current?.(), introOn.current, () => introEnd.current?.(), zoomOn.current);
    setEngine(e);
    scenePick.current = (x, y) => e.pick(x, y);
    return () => {
      scenePick.current = null;
      detach();
      releaseEngine(e);
      setEngine(null);
    };
  }, [assets, board, shotSlots]);

  useEffect(() => engine?.setSkin(skin, variant), [engine, skin, variant]);
  useEffect(() => engine?.setCape(cape), [engine, cape]);
  useEffect(() => engine?.setName(name), [engine, name]);
  useEffect(() => engine?.setRunning(!paused), [engine, paused]);
  useEffect(() => engine?.setView(view), [engine, view]);
  const shotTick = useStageView((s) => s.shotTick);
  useEffect(() => {
    if (shotTick) engine?.slideShots(useStageView.getState().shotDir);
  }, [engine, shotTick]);
  useEffect(() => engine?.setSky(sky), [engine, sky]);
  const introStarted = useRef(false);
  useEffect(() => {
    if (!engine) return;
    if (!introStarted.current) {
      introStarted.current = true;
      return;
    }
    if (intro) engine.playIntro(() => introEnd.current?.(), zoomOn.current);
  }, [engine, intro]);
  useEffect(() => engine?.setFriends(friends), [engine, friends]);

  return <div ref={host} className="absolute inset-0" />;
}
