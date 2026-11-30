import { Color } from "three";
import { hash, pixelTexture } from "./gamingKit";
import { drawHud } from "./gamingHud";

const W = 128;
const H = 64;
const LAKE = 45;

const SKY_TOP = new Color("#5b86c4");
const SKY_LOW = new Color("#b9d2e6");
const SKY_WARM = new Color("#e9cfae");
const C = {
  sun: "#fff0c2",
  cloud: "#eef2f8",
  cloudShade: "#d3dce9",
  far: "#8aa0bd",
  snow: "#dfe7f1",
  mid: "#6c8a86",
  forest: "#4c7350",
  forestDark: "#3f6444",
  water: "#4a74aa",
  waterLight: "#6a92c2",
  waterDeep: "#3d6496",
  sand: "#d4c38e",
  grass: "#74a352",
  grassDark: "#638f45",
  dirt: "#7b5a40",
  dirtDark: "#684a34",
  stone: "#7c8088",
  log: "#6b4f35",
  leaf: "#4f8a3e",
  leafDark: "#40753a",
};

const farRidge = (x: number) => Math.round(31 - Math.max(0, Math.sin(x * 0.06 + 0.4)) * 7 - Math.sin(x * 0.17) * 1.5);
const midRidge = (x: number) => Math.round(38 + Math.sin(x * 0.045 + 2) * 2.5 + Math.sin(x * 0.13) * 1);
const forestRidge = (x: number) => Math.round(42 + Math.sin(x * 0.03 + 4) * 1.5 - (hash(Math.floor(x / 3)) > 0.4 ? 1 : 0));
const STEPS = [6, 6, 6, 5, 5, 5, 5, 4, 4, 3, 3, 2, 1];

function sky(g: CanvasRenderingContext2D, warm: number) {
  const low = SKY_LOW.clone().lerp(SKY_WARM, warm);
  const c = new Color();
  for (let y = 0; y < LAKE; y++) {
    c.copy(SKY_TOP).lerp(low, Math.min(1, y / 40));
    g.fillStyle = `#${c.getHexString()}`;
    g.fillRect(0, y, W, 1);
  }
}

function sun(g: CanvasRenderingContext2D, sy: number) {
  g.fillStyle = C.sun;
  g.fillRect(99, sy, 6, 6);
}

function clouds(g: CanvasRenderingContext2D, t: number) {
  const span = W + 40;
  for (let k = 0; k < 5; k++) {
    const len = 10 + Math.round(hash(k + 3) * 12);
    const x = Math.round((((k * 37 + hash(k) * 20 + t * 0.9) % span) + span) % span) - 30;
    const y = 4 + Math.round(hash(k + 9) * 12);
    g.fillStyle = C.cloud;
    g.fillRect(x, y, len, 2);
    g.fillRect(x + 3, y - 1, len - 7, 1);
    g.fillStyle = C.cloudShade;
    g.fillRect(x + 1, y + 2, len - 2, 1);
  }
}

function ridges(g: CanvasRenderingContext2D) {
  for (let x = 0; x < W; x++) {
    const f = farRidge(x);
    g.fillStyle = C.far;
    g.fillRect(x, f, 1, LAKE - f);
    if (f < 26) {
      g.fillStyle = C.snow;
      g.fillRect(x, f, 1, 26 - f);
    }
    const m = midRidge(x);
    g.fillStyle = C.mid;
    g.fillRect(x, m, 1, LAKE - m);
    const r = forestRidge(x);
    g.fillStyle = hash(x * 0.7) > 0.7 ? C.forestDark : C.forest;
    g.fillRect(x, r, 1, LAKE - r);
  }
}

function lake(g: CanvasRenderingContext2D, t: number) {
  for (let y = LAKE; y < H; y++) {
    g.fillStyle = y < LAKE + 2 ? C.waterLight : y > 56 ? C.waterDeep : C.water;
    g.fillRect(0, y, W, 1);
  }
  const tick = Math.floor(t * 1.6);
  g.fillStyle = C.waterLight;
  for (let i = 0; i < 14; i++) {
    const v = hash(i * 7.3 + tick * 0.37);
    g.fillRect(40 + Math.floor(v * 86), LAKE + 3 + Math.floor(hash(i + tick * 1.7) * 14), 2 + Math.floor(v * 4), 1);
  }
  g.fillStyle = "rgba(255,236,190,0.3)";
  for (let y = LAKE + 1; y < H; y += 2) {
    const wob = Math.round(Math.sin(t * 1.3 + y) * 1.5);
    if (hash(y + Math.floor(t * 2)) > 0.35) g.fillRect(100 + wob, y, 4 - ((y - LAKE) >> 3), 1);
  }
}

function shore(g: CanvasRenderingContext2D) {
  STEPS.forEach((n, i) => {
    const x = i * 4;
    const top = H - n * 4 + 2;
    g.fillStyle = C.sand;
    if (n <= 2) g.fillRect(x, top - 1, 4, 2);
    for (let y = top; y < H; y++)
      for (let px = x; px < x + 4; px++) {
        const v = hash(px * 5.1 + y * 11.3);
        const d = y - top;
        g.fillStyle = d === 0 ? (v > 0.5 ? C.grass : C.grassDark) : d < 9 ? (v > 0.82 ? C.dirtDark : C.dirt) : v > 0.93 ? C.dirtDark : C.stone;
        if (n > 2 || d > 0) g.fillRect(px, y, 1, 1);
      }
  });
}

function tree(g: CanvasRenderingContext2D, x: number, base: number) {
  g.fillStyle = C.log;
  g.fillRect(x, base - 10, 2, 10);
  for (let y = 0; y < 8; y++)
    for (let px = 0; px < 12; px++) {
      if ((y < 2 || y > 5) && (px < 2 || px > 9)) continue;
      if (y === 0 && (px < 3 || px > 8)) continue;
      g.fillStyle = hash(px * 3.7 + y * 9.1) > 0.68 ? C.leafDark : C.leaf;
      g.fillRect(x - 5 + px, base - 17 + y, 1, 1);
    }
}

function paint(g: CanvasRenderingContext2D, t: number) {
  const day = 0.5 + 0.5 * Math.sin(t * 0.08 - 1.2);
  sky(g, day * 0.45);
  sun(g, 9 + Math.round(day * 4));
  clouds(g, t);
  ridges(g);
  lake(g, t);
  shore(g);
  tree(g, 13, H - STEPS[3] * 4 + 2);
  drawHud(g, W, H, t);
}

export function createGameScreen() {
  let ctx: CanvasRenderingContext2D | null = null;
  const texture = pixelTexture(W, H, (g) => {
    ctx = g;
    paint(g, 0);
  });
  let last = -1;
  return {
    texture,
    aspect: W / H,
    update(t: number) {
      if (!ctx || Math.abs(t - last) < 0.12) return;
      last = t;
      paint(ctx, t);
      texture.needsUpdate = true;
    },
  };
}
