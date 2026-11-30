import { AmbientLight, DirectionalLight, Group, Mesh, PerspectiveCamera, Scene, WebGLRenderer, type Material, type Texture } from "three";
import { createFigure } from "@/features/home/lobby/figure";
import { loadImage, skinTexture } from "@/features/home/lobby/skins";
import { questionSkin } from "@/features/onboarding/scene/qskin";
import { HERO, apply, coolPose, crashPose, fallPose, mix, tumblePose } from "./dropPose";
import { dust, shadow, streaks } from "./dropProps";

export type DropState = "fall" | "land" | "crash";
export type DropSkin = { url: string; slim: boolean };

const HOVER = 46;
const DROP = 0.55;
const FLIP = Math.PI / 2 + Math.PI * 2;
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export function createDrop(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new Scene();
  scene.add(new AmbientLight(0xffffff, 2));
  const sun = new DirectionalLight(0xffffff, 2.4);
  sun.position.set(30, 60, 50);
  scene.add(sun);
  const cam = new PerspectiveCamera(30, 1, 1, 600);
  const shade = shadow(scene);
  const wind = streaks(scene);
  const puff = dust(scene);
  const spin = new Group();
  scene.add(spin);

  let tex: Texture = questionSkin();
  let fig = createFigure(tex, false, 0.22);
  const mount = () => {
    fig.root.position.y = -16;
    spin.add(fig.root);
  };
  mount();
  const swap = (next: Texture, slim: boolean) => {
    spin.remove(fig.root);
    fig.dispose();
    tex.dispose();
    tex = next;
    fig = createFigure(tex, slim, 0.22);
    mount();
  };

  let state: DropState = "fall";
  let since = 0;
  let time = 0;
  let impact = -1;
  let from = HOVER;
  let feet = HOVER + 70;
  let shake = 0;
  let token = 0;
  let questioned = true;

  const frame = (dt: number) => {
    time += dt;
    const k = time - since;
    let look = 15;
    let speed = 0;
    let alpha = 0;
    if (state === "fall") {
      const e = smooth(Math.min(1, k / 0.9));
      feet = HOVER + (1 - e) * 70 + Math.sin(time * 2.2) * 1.5;
      look = HOVER + 14;
      speed = 55;
      alpha = 1;
      spin.position.y = feet + 16;
      spin.rotation.set(0, Math.sin(time * 0.8) * 0.3, Math.sin(time * 1.3) * 0.08);
      fig.root.rotation.y = 0;
      apply(fig, fallPose(time));
    } else {
      const u = Math.min(1, k / DROP);
      const left = 1 - u * u;
      look = 15 + (from - 1) * (1 - smooth(u * 1.15));
      speed = 55 * (1 - u);
      alpha = 1 - u;
      if (u >= 1 && impact < 0) {
        impact = time;
        puff.burst(0, state === "crash" ? 1.35 : 1);
        shake = state === "crash" ? 1.8 : 0.9;
      }
      const a = impact < 0 ? 0 : time - impact;
      if (state === "land") {
        feet = from * left;
        spin.position.y = feet + 16;
        const rise = smooth((a - 0.75) / 0.4);
        spin.rotation.set(0, rise * 0.35, 0);
        fig.root.rotation.y = 0;
        apply(fig, impact < 0 ? mix(fallPose(time), HERO, smooth(u * 1.4)) : mix(HERO, coolPose(time), rise));
      } else {
        const hop = impact < 0 ? 0 : Math.abs(Math.sin(a * 9)) * 4 * Math.exp(-a * 5);
        spin.position.y = 2 + (from + 14) * left + hop;
        spin.rotation.set(0, 0, -FLIP * Math.min(1, u * u));
        fig.root.rotation.y = (Math.PI / 2) * u;
        apply(fig, impact < 0 ? tumblePose(time) : crashPose(time));
      }
    }
    shade.update(state === "crash" && impact >= 0 ? 0 : feet, 0, state === "crash" && impact >= 0 ? 2 : 1);
    wind.update(speed * 2.2 * dt, look, alpha);
    puff.update(dt);
    const amp = impact < 0 ? 0 : shake * Math.exp(-(time - impact) * 7);
    const lift = state === "crash" && impact >= 0 ? smooth((time - impact - 0.25) / 0.7) * 45 : 0;
    cam.position.set((Math.random() - 0.5) * amp, look + 5 + lift + (Math.random() - 0.5) * amp, 100 - lift * 0.6);
    cam.lookAt(0, look - lift * 0.2, 0);
    renderer.render(scene, cam);
  };

  const resize = () => {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  let raf = 0;
  let last = performance.now();
  const loop = (now: number) => {
    frame(Math.min(0.05, (now - last) / 1000));
    last = now;
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  return {
    set(next: DropState, skin?: DropSkin) {
      if (next === state) return;
      const my = ++token;
      state = next;
      since = time;
      impact = -1;
      if (next === "fall") {
        spin.rotation.set(0, 0, 0);
        if (!questioned) swap(questionSkin(), false);
        questioned = true;
        return;
      }
      from = Math.max(0, feet);
      if (next === "land" && skin)
        loadImage(skin.url)
          .then((img) => {
            if (my !== token) return;
            swap(skinTexture(img), skin.slim);
            questioned = false;
          })
          .catch(() => {});
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      token++;
      fig.dispose();
      tex.dispose();
      scene.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose();
        (m.material as Material | undefined)?.dispose?.();
      });
      renderer.dispose();
    },
  };
}
