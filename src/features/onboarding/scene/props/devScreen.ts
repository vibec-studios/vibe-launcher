import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from "three";
import { PAL } from "./palette";

export type Painter = (g: CanvasRenderingContext2D, w: number, h: number, t: number) => void;
export type Screen = { texture: CanvasTexture; tick(dt: number): void };

export const UI = {
  bg: PAL.screenBg,
  panel: PAL.screenPanel,
  line: PAL.screenLine,
  text: PAL.screenText,
  muted: PAL.screenMuted,
  dim: "#3a4256",
  accent: PAL.brand,
  accentSoft: PAL.brandSoft,
  cool: PAL.cool,
  ok: PAL.ok,
  warn: PAL.warn,
  err: PAL.err,
  warm: PAL.warm,
} as const;

export function makeScreen(w: number, h: number, paint: Painter, hz = 12, phase = 0): Screen {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d")!;
  const texture = new CanvasTexture(cv);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  texture.colorSpace = SRGBColorSpace;
  let acc = 0;
  let t = phase;
  paint(g, w, h, t);
  return {
    texture,
    tick(dt) {
      acc += dt;
      t += dt;
      if (acc < 1 / hz) return;
      acc = 0;
      paint(g, w, h, t);
      texture.needsUpdate = true;
    },
  };
}

export function rand(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function rect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, r = 0) {
  g.fillStyle = color;
  if (r <= 0) {
    g.fillRect(x, y, w, h);
    return;
  }
  g.beginPath();
  g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  g.fill();
}

export function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

export function frame(g: CanvasRenderingContext2D, w: number, h: number, title: number, color: string = UI.accent) {
  rect(g, 0, 0, w, h, UI.bg);
  rect(g, 0, 0, w, 14, UI.panel);
  rect(g, 0, 14, w, 1, UI.line);
  dot(g, 8, 7, 2.2, UI.dim);
  dot(g, 15, 7, 2.2, UI.dim);
  dot(g, 22, 7, 2.2, UI.dim);
  rect(g, w / 2 - title / 2, 5.5, title, 3, UI.muted, 1.5);
  rect(g, w - 16, 5, 8, 4, color, 2);
}

export function bars(g: CanvasRenderingContext2D, x: number, y: number, parts: [number, string][], h = 3, gap = 3) {
  let cx = x;
  for (const [len, color] of parts) {
    rect(g, cx, y, len, h, color, h / 2);
    cx += len + gap;
  }
  return cx;
}

export function spark(g: CanvasRenderingContext2D, vals: number[], x: number, y: number, w: number, h: number, color: string, fill?: string) {
  if (vals.length < 2) return;
  const step = w / (vals.length - 1);
  const py = (v: number) => y + h - Math.max(0, Math.min(1, v)) * h;
  g.beginPath();
  vals.forEach((v, i) => (i ? g.lineTo(x + i * step, py(v)) : g.moveTo(x, py(v))));
  if (fill) {
    g.save();
    g.lineTo(x + w, y + h);
    g.lineTo(x, y + h);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.restore();
    g.beginPath();
    vals.forEach((v, i) => (i ? g.lineTo(x + i * step, py(v)) : g.moveTo(x, py(v))));
  }
  g.strokeStyle = color;
  g.lineWidth = 1.5;
  g.lineJoin = "round";
  g.stroke();
}

export function alpha(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
