import { PerspectiveCamera } from "three";
import type { SkinVariant } from "@/lib/types";
import { createWorld, type CameraPose } from "./world";
import type { LobbyAssets } from "./images";
import { placeOverlays, type OverlayEls } from "./overlays";
import { CAM_R, CAM_Y, placeCamera } from "./camPlace";
import { SPOTS, type SpotKey } from "./spots";
import { createFriends, type SceneFriend } from "./friends";
import { pickGround } from "./ground";
import { createPlayer } from "./player";
import { bindTurn } from "./turn";

const YAW = 0.15;
const PITCH = -Math.atan2(CAM_Y, CAM_R);
const FOV = 32;
const ZOOM_FOV = 1.2;
const ZOOM_S = 2.4;
const clamp = (v: number, a: number) => Math.max(-a, Math.min(a, v));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const still = () =>
  document.documentElement.dataset.reduceMotion === "true" || (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

function pose(c: PerspectiveCamera): CameraPose {
  return { position: [c.position.x, c.position.y, c.position.z], quaternion: [c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w], fov: c.fov };
}

function canvas(cls: string) {
  const c = document.createElement("canvas");
  c.className = cls;
  return c;
}

export function createEngine(assets: LobbyAssets) {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const wc = canvas("vl-scene-depth absolute inset-0 block h-full w-full cursor-grab touch-none active:cursor-grabbing");
  const w = createWorld(wc, assets);
  const cam = new PerspectiveCamera(FOV, 1, 1, 6000);
  const me = createPlayer(w.scene, YAW, () => redraw());
  const anim = me.anim;
  const friends = createFriends(w.scene, () => redraw());

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const pan = { f: 0, target: 0 };
  const tilt = { f: 0, v: 0, target: 0 };
  const intro = { haze: 0, at: -1, zoom: false, end: null as (() => void) | null };
  const setFov = (f: number) => {
    if (cam.fov === f) return;
    cam.fov = f;
    cam.updateProjectionMatrix();
  };
  let skyOn = false;
  const cubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const ease = () => cubic(pan.f);
  const lead = () => cubic(Math.min(1, pan.target ? pan.f * 1.25 : Math.max(0, pan.f * 1.25 - 0.25)));
  let host: HTMLElement | null = null;
  let boards: OverlayEls = () => null;
  let spot: SpotKey = "stats";
  let next: SpotKey | null = null;
  let ready: (() => void) | null = null;
  let running = false;
  let raf = 0;
  let last = 0;
  let time = 0;
  let held = false;
  let idleSince = 0;
  let current = { skin: undefined as string | null | undefined, variant: "", cape: undefined as string | null | undefined, name: undefined as string | null | undefined };

  const place = (mx: number, my: number) =>
    placeCamera(cam, { mx, my, k: ease(), l: lead(), time, u: tilt.f < 0 ? tilt.f * 0.35 : tilt.f, spot: SPOTS[spot] });

  const draw = (dt: number) => {
    if (!host) return;
    time += dt;
    mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 1.4);
    mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 1.4);
    pan.f += clamp(pan.target - pan.f, dt * 0.55);
    if (next && pan.f < 0.02) {
      spot = next;
      next = null;
      pan.target = 1;
    }
    if (dt > 0) {
      tilt.v += ((tilt.target - tilt.f) * 15 - tilt.v * 4.2) * dt;
      tilt.f += tilt.v * dt;
      if (Math.abs(tilt.target - tilt.f) < 0.001 && Math.abs(tilt.v) < 0.002) tilt.f = tilt.target;
    }
    const sk = Math.max(0, Math.min(1, tilt.f));
    const a = place(mouse.x, mouse.y);
    const k = ease();
    anim.gaze.yaw = clamp(mix(a + mouse.x * 0.4, SPOTS[spot].yaw, k) - me.wrap.rotation.y, 1.1);
    anim.gaze.pitch = clamp(mix(PITCH * 0.8 + mouse.y * 0.25, 0.05, k) - sk * 0.7, 0.8);
    if (intro.at >= 0 && dt > 0) {
      if (time - intro.at > 0.15) intro.haze = Math.max(0, intro.haze - dt * 2.4);
      if (!intro.zoom && time - intro.at > 1.1 && tilt.target === 1) {
        tilt.target = skyOn ? 1 : 0;
        intro.end?.();
        intro.end = null;
      }
      if (intro.haze === 0 && tilt.target === 0) intro.at = -1;
    }
    if (intro.zoom) {
      const p = intro.at < 0 ? 1 : Math.min(1, (time - intro.at) / ZOOM_S);
      setFov(ZOOM_FOV * (FOV / ZOOM_FOV) ** (1 - (1 - p) ** 2));
      if (p >= 1) intro.zoom = false;
    }
    w.setHaze(intro.haze);
    w.setView(Math.max(k, sk));
    w.setSky(sk);
    cam.updateMatrixWorld();
    w.line.update(dt, time);
    placeOverlays(boards, spot, k, w.line, cam, host.clientWidth, host.clientHeight);
    me.update(dt);
    friends.update(time, dt);
    w.rack.update(dt, spot === "skins" ? k : 0);
    const crowd = spot !== "skins" || k < 0.4;
    me.showTag(crowd);
    friends.show(crowd);
    if (!held && time - idleSince > 3) {
      const y = me.wrap.rotation.y;
      me.wrap.rotation.y = y + (YAW - y) * Math.min(1, dt * 1.5);
    }
    w.render(pose(cam), time);
    if (ready) {
      const r = ready;
      ready = null;
      r();
    }
  };
  const tick = (now: number) => {
    draw(Math.min(0.1, (now - last) / 1000));
    last = now;
    raf = requestAnimationFrame(tick);
  };
  const loop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    if (!host) return;
    if (running && !still()) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
      return;
    }
    if (intro.at >= 0) {
      tilt.f = tilt.target = 0;
      tilt.v = 0;
      intro.haze = 0;
      intro.at = -1;
      intro.zoom = false;
      setFov(FOV);
      intro.end?.();
      intro.end = null;
    }
    draw(0);
  };
  const size = () => {
    if (!host) return;
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    cam.aspect = width / height;
    cam.updateProjectionMatrix();
    place(mouse.x, mouse.y);
    w.setSize(width, height, Math.min(dpr, 1.25));
    const css = getComputedStyle(host);
    const px = (v: string) => parseFloat(css.getPropertyValue(v)) || 0;
    const scene = !!host.closest('[data-scene="on"]');
    w.setInset(scene ? px("--rail-w") : 0, scene ? px("--titlebar-h") : 0);
    if (!raf) draw(0);
  };
  const ro = new ResizeObserver(size);

  bindTurn(wc, {
    get: () => me.wrap.rotation.y,
    set: (v) => {
      me.wrap.rotation.y = v;
      redraw();
    },
    start: () => (held = true),
    end: () => ((held = false), (idleSince = time)),
  });
  const track = (e: PointerEvent) => {
    if (!host) return;
    const b = host.getBoundingClientRect();
    mouse.tx = clamp(((e.clientX - b.left) / b.width) * 2 - 1, 1);
    mouse.ty = clamp(((e.clientY - b.top) / b.height) * 2 - 1, 1);
  };
  const startIntro = (end?: () => void, zoom = false) => {
    if (still()) return end?.();
    tilt.f = tilt.target = 1;
    tilt.v = 0;
    intro.zoom = zoom;
    setFov(zoom ? ZOOM_FOV : FOV);
    intro.haze = zoom ? 0 : 1;
    intro.at = time;
    intro.end = end ?? null;
  };
  const redraw = () => {
    if (!raf) draw(0);
  };

  return {
    attach(el: HTMLElement, boardEl: OverlayEls, view: SpotKey | null, onReady: () => void, introOn = false, onIntroEnd?: () => void, zoom = false) {
      host = el;
      boards = boardEl;
      ready = onReady;
      if (view) spot = view;
      pan.f = pan.target = view ? 1 : 0;
      if (introOn) startIntro(onIntroEnd, zoom);
      else onIntroEnd?.();
      el.append(wc);
      ro.observe(el);
      window.addEventListener("pointermove", track);
      size();
      loop();
      return () => {
        cancelAnimationFrame(raf);
        raf = 0;
        ro.disconnect();
        window.removeEventListener("pointermove", track);
        wc.remove();
        host = null;
        ready = null;
      };
    },
    setRunning(on: boolean) {
      running = on;
      loop();
    },
    setFriends(list: SceneFriend[]) {
      friends.sync(list);
      w.setSpots(friends.spots());
      redraw();
    },
    pick(cx: number, cy: number) {
      return host ? pickGround(cam, host, cx, cy) : null;
    },
    playIntro(end: () => void, zoom = false) {
      startIntro(end, zoom);
      redraw();
    },
    setSky(on: boolean) {
      if (on === skyOn) return;
      skyOn = on;
      tilt.target = on ? 1 : 0;
      if (!raf) {
        tilt.f = tilt.target;
        tilt.v = 0;
        draw(0);
      }
    },
    slideShots(dir: number) {
      w.line.slide(dir);
      redraw();
    },
    setView(view: SpotKey | null) {
      next = view && view !== spot && pan.f > 0.02 ? view : null;
      if (view && !next) spot = view;
      pan.target = view && !next ? 1 : 0;
      if (!raf) {
        if (next) spot = next;
        next = null;
        pan.f = pan.target = view ? 1 : 0;
        draw(0);
      }
    },
    setSkin(skin: string | null, variant: SkinVariant) {
      if (current.skin === skin && current.variant === variant) return;
      current = { ...current, skin, variant };
      w.rack.swap(() => me.setSkin(skin, variant === "slim"));
    },
    setCape(cape: string | null) {
      if (current.cape === cape) return;
      current = { ...current, cape };
      w.rack.swap(() => me.setCape(cape));
    },
    setName(name: string | null) {
      if (current.name === name) return;
      current = { ...current, name };
      me.setName(name);
    },
    dispose() {
      ro.disconnect();
      w.dispose();
    },
  };
}

export type Engine = ReturnType<typeof createEngine>;
