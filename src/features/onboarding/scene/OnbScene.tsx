import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Lang } from "@/i18n";
import { createOnbWorld, type CastMember, type OnbWorld, type Stage } from "./world";

const still = () =>
  document.documentElement.dataset.reduceMotion === "true" || (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

const SW = 820;

type Props = { stage: Stage; lang: Lang; cast: CastMember[]; mode: "dev" | "game"; vibe: boolean; screen?: ReactNode };

export function OnbScene({ stage, lang, cast, mode, vibe, screen }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const screenEl = useRef<HTMLDivElement>(null);
  const world = useRef<OnbWorld | null>(null);
  const [ready, setReady] = useState(false);
  const [aspect, setAspect] = useState(16 / 9);
  const init = useRef({ stage, lang, cast, mode, vibe });
  init.current = { stage, lang, cast, mode, vibe };
  const sh = Math.round(SW / aspect);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    let w: OnbWorld;
    try {
      w = createOnbWorld(c);
    } catch {
      return;
    }
    world.current = w;
    const i = init.current;
    w.setMode(i.mode);
    w.setStage(i.stage, true);
    w.setLang(i.lang);
    w.setCast(i.cast);
    w.setVibe(i.vibe);
    setAspect(w.screenAspect());
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    const size = () => w.setSize(Math.max(1, c.clientWidth), Math.max(1, c.clientHeight), dpr);
    size();
    const ro = new ResizeObserver(size);
    ro.observe(c);
    let raf = 0;
    let timer = 0;
    let last = performance.now();
    let t = 0;
    let first = true;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      t += dt;
      w.render(t, still() ? 1 : dt);
      if (first) {
        first = false;
        setReady(true);
      }
      if (document.visibilityState === "visible") raf = requestAnimationFrame(tick);
      else timer = window.setTimeout(() => tick(performance.now()), 250);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      ro.disconnect();
      w.dispose();
      world.current = null;
    };
  }, []);

  useEffect(() => world.current?.setScreenEl(screenEl.current, SW, sh), [sh, ready]);
  useEffect(() => world.current?.setStage(stage), [stage]);
  useEffect(() => world.current?.setLang(lang), [lang]);
  useEffect(() => world.current?.setCast(cast), [cast]);
  useEffect(() => world.current?.setVibe(vibe), [vibe]);
  useEffect(() => {
    world.current?.setMode(mode);
    if (world.current) setAspect(world.current.screenAspect());
  }, [mode]);

  return (
    <div className="absolute inset-0 overflow-hidden bg-black">
      <canvas ref={canvas} className={`block h-full w-full transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`} />
      <div
        ref={screenEl}
        className="absolute left-0 top-0 origin-top-left overflow-hidden bg-[#0b0d14]"
        style={{ width: SW, height: sh, visibility: "hidden" }}
      >
        {screen}
      </div>
    </div>
  );
}
