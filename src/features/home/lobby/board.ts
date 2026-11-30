import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PointLight, RepeatWrapping, type Material, type Texture } from "three";
import { B, BOARD_AT, GROUND, groundHeight } from "./terrain";

type V3 = [number, number, number];

const AT = BOARD_AT;
const FACE = 0.8;
const W = 8 * B;
const T = 0.375 * B;
const H = (W - 2 * T) / 1.6 + 2 * T;
const D = 0.5 * B;
const LIFT = 1.25 * B;
const R = 250;

export const PANEL = { w: W - 2 * T, h: H - 2 * T };

const sin = Math.sin(FACE);
const cos = Math.cos(FACE);
const postX = W / 2 - 0.9 * B;

function layout() {
  const cx = AT.x * B;
  const cz = AT.z * B;
  const base = Math.max(...[-postX, postX].map((o) => groundHeight(Math.round((cx + o * cos) / B), Math.round((cz - o * sin) / B))));
  const gy = GROUND + base * B;
  const center: V3 = [cx, gy + LIFT + H / 2, cz];
  const at = (lx: number, ly: number, lz: number): V3 => [center[0] + lx * cos + lz * sin, center[1] + ly, center[2] - lx * sin + lz * cos];
  const hw = PANEL.w / 2;
  const hh = PANEL.h / 2;
  return {
    center,
    ground: gy,
    camera: at(0, R * 0.12, R),
    corners: [at(-hw, hh, 0.5), at(hw, hh, 0.5), at(hw, -hh, 0.5), at(-hw, -hh, 0.5)] as V3[],
  };
}

export const BOARD = layout();

export function wood(t: Texture, rx: number, ry: number) {
  const map = t.clone();
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(rx, ry);
  map.needsUpdate = true;
  return new MeshLambertMaterial({ map });
}

export function box(w: number, h: number, d: number, mat: Material, x: number, y: number, z: number) {
  const m = new Mesh(new BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

type Tex = { planks: Texture; slate: Texture; snowTop: Texture; logSide: Texture; logTop: Texture };

const LIP = 0.15 * B;
const LEG = 0.4 * B;
const LEG_X = W / 2 + LEG / 2;
const ROOF_Y = H / 2 + 0.3 * B;

function tinted(t: Texture, w: number, h: number, color: string) {
  const m = wood(t, Math.max(w / B, 0.25), Math.max(h / B, 0.25));
  m.color.set(color);
  return m;
}

function rect(g: Group, t: number, d: number, z: number, tex: Texture, color: string) {
  const across = tinted(tex, W, t, color);
  const up = tinted(tex, t, H, color);
  g.add(
    box(W, t, d, across, 0, H / 2 - t / 2, z),
    box(W, t, d, across, 0, -H / 2 + t / 2, z),
    box(t, H - 2 * t, d, up, -W / 2 + t / 2, 0, z),
    box(t, H - 2 * t, d, up, W / 2 - t / 2, 0, z),
  );
}

function frame(g: Group, tex: Tex) {
  rect(g, T, D - 2, -1, tex.planks, "#efe4d4");
  rect(g, T - LIP, 2, D / 2 - 1, tex.planks, "#b08e72");
  const cap = new MeshLambertMaterial({ map: tex.logTop, color: "#d9c3a8" });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) g.add(box(T, T, 1, cap, sx * (W / 2 - T / 2), sy * (H / 2 - T / 2), D / 2 + 0.5));
  const slate = wood(tex.slate, PANEL.w / B, PANEL.h / B);
  slate.emissive.set("#0b0f0d");
  g.add(box(PANEL.w, PANEL.h, 0.25 * B, slate, 0, 0, -0.125 * B), box(W, H, 1, tinted(tex.planks, W, H, "#8c7260"), 0, 0, -D / 2 - 0.5));
}

function legs(g: Group, tex: Tex) {
  const cx = AT.x * B;
  const cz = AT.z * B;
  const low = Math.min(...[-LEG_X, LEG_X].map((o) => groundHeight(Math.round((cx + o * cos) / B), Math.round((cz - o * sin) / B))));
  const bottom = GROUND + (low - 1) * B - BOARD.center[1];
  const top = ROOF_Y;
  const log = wood(tex.logSide, 0.5, (top - bottom) / B);
  log.color.set("#d8c8b8");
  for (const s of [-1, 1]) g.add(box(LEG, top - bottom, LEG, log, s * LEG_X, (top + bottom) / 2, 0));
  g.add(box(2 * LEG_X, ROOF_Y - H / 2, 0.3 * B, tinted(tex.planks, 2 * LEG_X, ROOF_Y - H / 2, "#a3846a"), 0, (H / 2 + ROOF_Y) / 2, -0.5));
}

function roof(g: Group, tex: Tex) {
  const snow = new MeshLambertMaterial({ map: tex.snowTop, color: "#e4e8f2" });
  const steps: [number, number, number, number, string][] = [
    [2 * LEG_X + 1.4 * B, 0.22 * B, D + 1.4 * B, 0.35 * B, "#8a6a55"],
    [2 * LEG_X + 0.4 * B, 0.22 * B, D + 0.7 * B, 0.3 * B, "#977662"],
    [2 * LEG_X - 0.8 * B, 0.18 * B, 0.55 * B, 0.3 * B, "#a3826c"],
  ];
  let y = ROOF_Y;
  for (const [w, h, d, z, c] of steps) {
    g.add(box(w, h, d, tinted(tex.planks, w, h, c), 0, y + h / 2, z));
    g.add(box(w + 0.5, 0.06 * B, d + 0.5, snow, 0, y + h + 0.03 * B, z));
    y += h;
  }
}

function tray(g: Group, tex: Tex) {
  const top = -H / 2 + T - 0.1 * B;
  const w = PANEL.w * 0.86;
  const z = D / 2;
  const plank = tinted(tex.planks, w, 0.14 * B, "#e2d4c2");
  g.add(box(w, 0.14 * B, 0.5 * B, plank, 0, top - 0.07 * B, z + 0.25 * B), box(w, 0.06 * B, 0.08 * B, plank, 0, top + 0.03 * B, z + 0.46 * B));
  const sticks: [string, number, number, number, number][] = [
    ["#f4f1ea", 0.32, -38, 0.2, 0],
    ["#f2bccb", 0.26, -27, 0.3, 0.22],
    ["#bcd6f2", 0.18, 24, 0.24, -0.15],
  ];
  for (const [c, l, x, dz, r] of sticks) {
    const m = box(l * B, 0.08 * B, 0.08 * B, new MeshLambertMaterial({ color: c }), x, top + 0.04 * B, z + dz * B);
    m.rotation.y = r;
    g.add(m);
  }
  const felt = new MeshLambertMaterial({ color: "#8d8b94" });
  const grip = tinted(tex.planks, 0.5 * B, 0.08 * B, "#7a5a44");
  g.add(box(0.5 * B, 0.06 * B, 0.22 * B, felt, 40, top + 0.03 * B, z + 0.24 * B), box(0.48 * B, 0.08 * B, 0.2 * B, grip, 40, top + 0.1 * B, z + 0.24 * B));
}

function lantern(g: Group) {
  const iron = new MeshLambertMaterial({ color: "#2e2b33" });
  const lit = new MeshBasicMaterial({ color: "#ffd27e" });
  const out = LEG_X + LEG / 2;
  const x = out + 0.62 * B;
  const arm = H / 2 - 0.1 * B;
  const top = arm - 0.05 * B - 0.22 * B;
  g.add(
    box(0.72 * B, 0.1 * B, 0.1 * B, iron, out + 0.36 * B, arm, 0),
    box(0.05 * B, 0.22 * B, 0.05 * B, iron, x, arm - 0.05 * B - 0.11 * B, 0),
    box(0.14 * B, 0.06 * B, 0.14 * B, iron, x, top + 0.03 * B, 0),
    box(0.32 * B, 0.08 * B, 0.32 * B, iron, x, top - 0.04 * B, 0),
    box(0.26 * B, 0.34 * B, 0.26 * B, lit, x, top - 0.25 * B, 0),
    box(0.32 * B, 0.06 * B, 0.32 * B, iron, x, top - 0.45 * B, 0),
  );
  const light = new PointLight("#ffc27a", 45, 90, 1);
  light.position.set(x, top - 0.25 * B, 0.6 * B);
  g.add(light);
}

export function createBoard(tex: Tex) {
  const g = new Group();
  g.position.set(...BOARD.center);
  g.rotation.y = FACE;
  frame(g, tex);
  legs(g, tex);
  roof(g, tex);
  tray(g, tex);
  lantern(g);
  const glow = new PointLight("#ffe4c4", 150, 220, 1);
  glow.position.set(0, -H * 0.1, 3.5 * B);
  g.add(glow);
  return g;
}
