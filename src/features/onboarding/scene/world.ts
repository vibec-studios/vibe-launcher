import { ACESFilmicToneMapping, Box3, Color, PCFSoftShadowMap, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three";
import type { Lang } from "@/i18n";
import { createWhiteboard } from "./props/whiteboard";
import { createDevSetup } from "./props/devSetup";
import { createGamingSetup } from "./props/gamingSetup";
import type { Setup } from "./props/setup";
import { createCast, type CastMember } from "./cast";
import { createHeads } from "./heads";
import { placeQuad } from "./quad";
import { createLights } from "./lights";
import { createPost } from "./post";
import { createDirector, type Stage } from "./director";
import { boxCorners, meshCorners } from "./camera";

export type { CastMember, Stage };

export function createOnbWorld(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  const scene = new Scene();
  scene.background = new Color("#000000");

  const board = createWhiteboard();
  scene.add(board.group);
  const setups: Record<"dev" | "game", Setup> = { dev: createDevSetup(), game: createGamingSetup() };
  setups.dev.group.position.set(250, 0, -40);
  setups.game.group.position.set(425, 0, -40);
  scene.add(setups.dev.group, setups.game.group);

  const camera = new PerspectiveCamera(34, 1, 1, 4000);
  const lights = createLights(scene);
  const post = createPost(renderer, scene, camera);
  const heads = createHeads();
  scene.add(heads.group);

  let stage: Stage = 0;
  let vibe = false;
  let mode: "dev" | "game" = "game";
  let screenEl: HTMLElement | null = null;
  let elSize = { w: 640, h: 400 };
  let view = { w: 1, h: 1 };
  const boardBox = new Box3();
  const tmp = new Box3();

  const active = () => setups[mode];
  const director = createDirector(camera);

  const subject = () => {
    const pts: Vector3[] = [];
    if (stage <= 1) return boxCorners(cast.bounds(tmp), meshCorners(board.group, pts));
    meshCorners(active().group, pts);
    boxCorners(cast.bounds(tmp), pts);
    if (stage === 3 && vibe) boxCorners(heads.bounds(tmp), pts);
    return pts;
  };

  const aim = (snap = false) => {
    director.aim({ stage, mode, setup: active(), points: subject(), aspect: camera.aspect }, snap);
  };

  const layout = () => {
    board.group.updateWorldMatrix(true, true);
    boardBox.setFromObject(board.group);
    setups.dev.group.visible = stage < 3 || mode === "dev";
    setups.game.group.visible = stage < 3 || mode === "game";
    const s = active();
    s.group.updateWorldMatrix(true, true);
    cast.arrange(stage, boardBox, s.group, s.seat);
    heads.place(new Box3().setFromObject(s.group), s.group.localToWorld(s.screen.center.clone()), director.yaw);
  };

  const cast = createCast(scene, () => aim());

  const corners = () => {
    const s = active();
    const { center, width, height } = s.screen;
    return [
      [-width / 2, height / 2],
      [width / 2, height / 2],
      [width / 2, -height / 2],
      [-width / 2, -height / 2],
    ].map(([x, y]) => s.group.localToWorld(new Vector3(center.x + x, center.y + y, center.z + 0.4)));
  };

  layout();
  aim(true);

  return {
    setLang(l: Lang) {
      board.setLang(l);
    },
    setStage(s: Stage, instant = false) {
      stage = s;
      heads.set(vibe && stage >= 3);
      layout();
      aim(instant);
    },
    setMode(m: "dev" | "game") {
      mode = m;
      layout();
      aim();
    },
    setVibe(on: boolean) {
      vibe = on;
      heads.set(vibe && stage >= 3);
      aim();
    },
    setCast(list: CastMember[]) {
      cast.set(list);
      layout();
      aim();
    },
    setScreenEl(el: HTMLElement | null, w: number, h: number) {
      screenEl = el;
      elSize = { w, h };
    },
    screenAspect() {
      const s = active().screen;
      return s.width / s.height;
    },
    setSize(w: number, h: number, dpr: number) {
      view = { w, h };
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      post.setSize(w, h, dpr);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      aim();
    },
    render(t: number, dt: number) {
      const shot = director.update(t, dt);
      lights.update(shot.goal, shot.goalRadius, shot.anchor, shot.radius, camera.position, dt);
      post.setFocus(shot.focus.x, shot.focus.y, shot.blur);
      board.update(dt, t);
      setups.dev.update(dt, t);
      setups.game.update(dt, t);
      cast.update(dt, t);
      heads.update(dt, t);
      if (screenEl) {
        if (stage >= 4) placeQuad(screenEl, corners(), camera, view.w, view.h, elSize.w, elSize.h);
        else screenEl.style.visibility = "hidden";
      }
      post.render();
    },
    dispose() {
      cast.dispose();
      heads.dispose();
      lights.dispose();
      scene.traverse((o) => (o as unknown as { geometry?: { dispose(): void } }).geometry?.dispose());
      post.dispose();
      renderer.dispose();
    },
  };
}

export type OnbWorld = ReturnType<typeof createOnbWorld>;
