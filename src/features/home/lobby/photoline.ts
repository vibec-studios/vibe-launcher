import { Color, Group, MeshBasicMaterial, MeshLambertMaterial, PointLight, Vector3, type Material, type Texture } from "three";
import { B, GROUND, LINE_AT, groundHeight } from "./terrain";
import { box, wood } from "./board";

type V3 = [number, number, number];

const FACE = LINE_AT.face;
const HALF = 5.6 * B;
const POST_H = 4.2 * B;
const TOP_Y = POST_H - 0.45 * B;
const SAG = 0.8 * B;
const SP = 2 * B;
const R = LINE_AT.r * B;

export const SLOT = { w: 1.6 * B, h: 1.95 * B, count: 7 };

const lineY = (x: number) => TOP_Y - SAG * (1 - (x / HALF) ** 2);
const cardY = (x: number) => lineY(x) - 0.12 * B - SLOT.h / 2;

function layout() {
  const cx = LINE_AT.x * B;
  const cz = LINE_AT.z * B;
  const sin = Math.sin(FACE);
  const cos = Math.cos(FACE);
  const ends = [-HALF, HALF].map((lx) => groundHeight(Math.round((cx + lx * cos) / B), Math.round((cz - lx * sin) / B)));
  const gy = GROUND + Math.max(...ends) * B;
  const at = (lx: number, ly: number, lz: number): V3 => [cx + lx * cos + lz * sin, gy + ly, cz - lx * sin + lz * cos];
  const y = cardY(0);
  return { origin: at(0, 0, 0), center: at(0, y, 0), camera: at(0, y + 0.3 * B, R) };
}

export const LINE = layout();

const BULBS = ["#ffd98a", "#ff9f7a", "#b7adff", "#9fe0c0"];
const corner = new Vector3();

type Tex = { logSide: Texture; planks: Texture; snowTop: Texture };

function lantern(g: Group, x: number, iron: Material, glow: Material, snow: Material) {
  const y = POST_H;
  g.add(box(0.44 * B, 0.07 * B, 0.44 * B, iron, x, y + 0.035 * B, 0));
  const core = box(0.32 * B, 0.34 * B, 0.32 * B, glow, x, y + 0.24 * B, 0);
  core.castShadow = false;
  g.add(core);
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(box(0.06 * B, 0.34 * B, 0.06 * B, iron, x + dx * 0.17 * B, y + 0.24 * B, dz * 0.17 * B));
  g.add(box(0.4 * B, 0.07 * B, 0.4 * B, iron, x, y + 0.445 * B, 0));
  g.add(box(0.26 * B, 0.06 * B, 0.26 * B, iron, x, y + 0.51 * B, 0));
  g.add(box(0.1 * B, 0.1 * B, 0.04 * B, iron, x, y + 0.59 * B, 0));
  g.add(box(0.42 * B, 0.03 * B, 0.42 * B, snow, x, y + 0.495 * B, 0));
}

function rig(g: Group, tex: Tex) {
  const log = wood(tex.logSide, 0.5, 4);
  const iron = new MeshLambertMaterial({ color: "#3a3b44" });
  const glow = new MeshBasicMaterial({ color: "#ffd98a" });
  const snow = new MeshLambertMaterial({ map: tex.snowTop, color: "#e4e8f2" });
  const twine = [new MeshLambertMaterial({ color: "#c2a074" }), new MeshLambertMaterial({ color: "#94724c" })];
  const socket = new MeshLambertMaterial({ color: "#2e3a2c" });
  const lights: PointLight[] = [];
  for (const x of [-HALF, HALF]) {
    g.add(box(0.5 * B, POST_H + 2 * B, 0.5 * B, log, x, (POST_H - 2 * B) / 2, 0));
    g.add(box(0.62 * B, 0.1 * B, 0.62 * B, twine[1], x, TOP_Y + 0.07 * B, 0), box(0.6 * B, 0.08 * B, 0.6 * B, twine[0], x, TOP_Y - 0.04 * B, 0));
    g.add(box(0.6 * B, 0.08 * B, 0.6 * B, twine[1], x, TOP_Y - 0.13 * B, 0));
    lantern(g, x, iron, glow, snow);
    const light = new PointLight("#ffcf96", 160, 230, 1);
    light.position.set(x, POST_H + 0.4 * B, 0.8 * B);
    g.add(light);
    lights.push(light);
  }
  const n = 64;
  const bulbs = BULBS.map((c) => new MeshBasicMaterial({ color: c }));
  const base = BULBS.map((c) => new Color(c));
  for (let i = 0; i < n; i++) {
    const x0 = -HALF + (2 * HALF * i) / n;
    const x1 = -HALF + (2 * HALF * (i + 1)) / n;
    const y0 = lineY(x0);
    const y1 = lineY(x1);
    const seg = box(Math.hypot(x1 - x0, y1 - y0) + 0.02 * B, 0.065 * B, 0.065 * B, twine[i % 2], (x0 + x1) / 2, (y0 + y1) / 2, 0);
    seg.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    g.add(seg);
    if (i % 6 !== 2 || i > n - 4) continue;
    const k = (i / 6) | 0;
    g.add(box(0.07 * B, 0.08 * B, 0.07 * B, socket, x1, y1 - 0.07 * B, -0.07 * B));
    const bulb = box(0.1 * B, 0.14 * B, 0.1 * B, bulbs[k % bulbs.length], x1, y1 - 0.18 * B, -0.07 * B);
    bulb.castShadow = false;
    g.add(bulb);
  }
  return (t: number) => {
    bulbs.forEach((m, k) => m.color.copy(base[k]).multiplyScalar(0.82 + 0.18 * Math.sin(t * 1.1 + k * 1.9)));
    lights.forEach((l, k) => (l.intensity = 160 * (0.95 + 0.03 * Math.sin(t * 2.3 + k * 2) + 0.02 * Math.sin(t * 5.1 + k))));
  };
}

function card(tex: { planks: Texture }) {
  const g = new Group();
  const mat = new MeshLambertMaterial({ color: "#f3f0ea", transparent: true });
  const pin = wood(tex.planks, 0.15, 0.5);
  pin.color.set("#fff1dc");
  pin.transparent = true;
  const steel = new MeshLambertMaterial({ color: "#8e939c", transparent: true });
  const top = SLOT.h / 2;
  g.add(
    box(SLOT.w, SLOT.h, 0.04 * B, mat, 0, 0, 0),
    box(0.13 * B, 0.5 * B, 0.045 * B, pin, 0, top + 0.07 * B, 0.05 * B),
    box(0.13 * B, 0.5 * B, 0.045 * B, pin, 0, top + 0.07 * B, -0.05 * B),
    box(0.16 * B, 0.045 * B, 0.17 * B, steel, 0, top + 0.21 * B, 0),
  );
  return { g, mats: [mat, pin, steel] };
}

export function createPhotoLine(tex: Tex) {
  const group = new Group();
  group.position.set(...LINE.origin);
  group.rotation.y = FACE;
  const twinkle = rig(group, tex);
  const half = Math.floor(SLOT.count / 2);
  const cards = Array.from({ length: SLOT.count }, () => card(tex));
  for (const c of cards) group.add(c.g);
  const alphas = cards.map(() => 1);
  const slide = { f: 0, v: 0 };

  const layout = (t: number) => {
    group.updateMatrixWorld(true);
    cards.forEach((c, i) => {
      const u = i - half + slide.f;
      const x = u * SP;
      const a = Math.max(0, Math.min(1, (2.85 - Math.abs(u)) * 1.6));
      alphas[i] = a;
      for (const m of c.mats) m.opacity = a;
      c.g.visible = a > 0.02;
      const slope = (2 * SAG * x) / (HALF * HALF);
      c.g.position.set(x, cardY(x), 0.02 * B);
      c.g.rotation.set(0, 0, Math.atan(slope) * 0.5 + Math.sin(t * 0.9 + i * 2.3) * 0.035 + (((i * 37) % 7) - 3) * 0.012);
      c.g.updateMatrixWorld(true);
    });
  };
  layout(0);

  return {
    group,
    slide(dir: number) {
      slide.f += dir;
    },
    update(dt: number, t: number) {
      const s = Math.min(dt, 0.05);
      slide.v += (-slide.f * 55 - slide.v * 12) * s;
      slide.f += slide.v * s;
      if (Math.abs(slide.f) < 0.0005 && Math.abs(slide.v) < 0.001) slide.f = slide.v = 0;
      layout(t);
      twinkle(t);
    },
    alpha: (i: number) => alphas[i],
    corners(i: number, out: V3[]) {
      const m = cards[i].g.matrixWorld;
      const w = SLOT.w / 2;
      const h = SLOT.h / 2;
      [[-w, h], [w, h], [w, -h], [-w, -h]].forEach(([x, y], k) => {
        corner.set(x, y, 0.03 * B).applyMatrix4(m);
        out[k] = [corner.x, corner.y, corner.z];
      });
      return out;
    },
  };
}

export type PhotoLine = ReturnType<typeof createPhotoLine>;
