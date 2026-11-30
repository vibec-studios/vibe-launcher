import { hash } from "./gamingKit";
import { UI, alpha, dot, frame, rect, type Painter } from "./devScreen";

function vnoise(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const h = (a: number, b: number) => hash(a * 57.3 + b * 131.7);
  const top = h(xi, yi) + (h(xi + 1, yi) - h(xi, yi)) * sx;
  const bot = h(xi, yi + 1) + (h(xi + 1, yi + 1) - h(xi, yi + 1)) * sx;
  return top + (bot - top) * sy;
}

const height = (x: number, y: number) => vnoise(x / 9, y / 9) * 0.65 + vnoise(x / 3.5, y / 3.5) * 0.35;

const TERRAIN: [number, string][] = [
  [0.36, "#2a4060"],
  [0.42, "#33527a"],
  [0.46, "#a89c78"],
  [0.62, "#527a48"],
  [0.74, "#41613c"],
  [0.84, "#6a6e78"],
  [1.01, "#a4a8b1"],
];

const tile = (v: number) => (TERRAIN.find(([m]) => v < m) ?? TERRAIN[TERRAIN.length - 1])[1];

export function worldMap(): Painter {
  return (g, w, h, t) => {
    frame(g, w, h, 28, UI.ok);
    const mx = 6;
    const my = 20;
    const mw = w - 12;
    const mh = h - 34;
    const cell = 4;
    const ox = t * 0.8;
    const oy = Math.sin(t * 0.15) * 4;
    const fx = ox - Math.floor(ox);
    g.save();
    g.beginPath();
    g.roundRect(mx, my, mw, mh, 3);
    g.clip();
    for (let cy = 0; cy <= mh / cell; cy++) {
      for (let cx = -1; cx <= mw / cell; cx++) {
        const v = height(cx + Math.floor(ox), cy + Math.floor(oy));
        g.fillStyle = tile(v);
        g.fillRect(mx + (cx - fx) * cell, my + cy * cell, cell + 0.5, cell + 0.5);
      }
    }
    g.fillStyle = alpha(UI.bg, 0.18);
    for (let gx = mx + ((-ox * cell) % 32) + 32; gx < mx + mw; gx += 32) g.fillRect(gx, my, 0.6, mh);
    for (let gy = my + 16; gy < my + mh; gy += 32) g.fillRect(mx, gy, mw, 0.6);
    const px = mx + mw * 0.5 + Math.sin(t * 0.6) * 10;
    const py = my + mh * 0.5 + Math.cos(t * 0.45) * 6;
    const p = (t * 0.7) % 1;
    g.strokeStyle = alpha(UI.accentSoft, 1 - p);
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(px, py, 3 + p * 9, 0, Math.PI * 2);
    g.stroke();
    dot(g, px, py, 3, UI.bg);
    dot(g, px, py, 2, UI.accentSoft);
    dot(g, mx + mw * 0.22, my + mh * 0.3, 1.8, UI.warm);
    dot(g, mx + mw * 0.78, my + mh * 0.66, 1.8, UI.warm);
    g.restore();
    rect(g, 6, h - 11, 30, 2.5, UI.muted, 1.2);
    rect(g, 40, h - 11, 18, 2.5, UI.dim, 1.2);
    rect(g, w - 34, h - 12, 8, 5, UI.panel, 1.5);
    rect(g, w - 24, h - 12, 8, 5, UI.panel, 1.5);
    rect(g, w - 14, h - 12, 8, 5, alpha(UI.accent, 0.7), 1.5);
  };
}

type P = [number, number];

function face(g: CanvasRenderingContext2D, pts: P[], color: string) {
  g.fillStyle = color;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
}

const lerp = (a: P, b: P, k: number): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

function grassBlock(g: CanvasRenderingContext2D, cx: number, cy: number, s: number, a: number) {
  const tilt = 0.5;
  const corner = (k: number): P => {
    const ang = a + (k * Math.PI) / 2;
    return [cx + Math.cos(ang) * s, cy + Math.sin(ang) * s * tilt];
  };
  const top = [0, 1, 2, 3].map(corner);
  const hgt = s * 1.25;
  const sides = [0, 1, 2, 3]
    .map((k) => ({ k, depth: Math.sin(a + ((k + 0.5) * Math.PI) / 2) }))
    .filter((f) => f.depth > 0)
    .sort((p, q) => p.depth - q.depth);
  g.fillStyle = alpha("#000000", 0.35);
  g.beginPath();
  g.ellipse(cx, cy + hgt + s * 0.35, s * 1.2, s * 0.35, 0, 0, Math.PI * 2);
  g.fill();
  for (const { k, depth } of sides) {
    const p0 = top[k];
    const p1 = top[(k + 1) % 4];
    const d0: P = [p0[0], p0[1] + hgt];
    const d1: P = [p1[0], p1[1] + hgt];
    const shade = depth > 0.7 ? 1 : 0.8;
    face(g, [p0, p1, d1, d0], shade === 1 ? "#7a5a3e" : "#634831");
    face(g, [p0, p1, lerp(p1, d1, 0.22), lerp(p0, d0, 0.22)], shade === 1 ? "#527a48" : "#4e7741");
  }
  face(g, top, "#6fa35a");
  g.strokeStyle = alpha("#ffffff", 0.18);
  g.lineWidth = 0.8;
  g.beginPath();
  top.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.stroke();
}

export function blockPreview(): Painter {
  return (g, w, h, t) => {
    frame(g, w, h, 32, UI.accentSoft);
    const vw = w - 70;
    rect(g, 6, 20, vw, h - 26, UI.panel, 3);
    g.save();
    g.beginPath();
    g.roundRect(6, 20, vw, h - 26, 3);
    g.clip();
    const cx = 6 + vw / 2;
    const cy = 20 + (h - 26) * 0.32;
    g.strokeStyle = alpha(UI.line, 0.9);
    g.lineWidth = 0.6;
    for (let k = -4; k <= 4; k++) {
      g.beginPath();
      g.moveTo(cx + k * 14, h - 6);
      g.lineTo(cx + k * 6, cy + 46);
      g.stroke();
    }
    grassBlock(g, cx, cy + Math.sin(t * 1.4) * 1.5, 26, t * 0.6);
    g.restore();
    const sx = w - 58;
    rect(g, sx, 20, 52, h - 26, UI.panel, 3);
    const props: [number, string][] = [[30, UI.text], [22, UI.muted], [34, UI.muted], [18, UI.muted]];
    props.forEach(([len, col], k) => {
      const y = 28 + k * 12;
      rect(g, sx + 6, y, len, 2.5, col, 1.2);
      rect(g, sx + 6, y + 5, 40, 2, UI.line, 1);
      rect(g, sx + 6, y + 5, 40 * (0.3 + ((k * 0.23 + 0.2) % 0.6)), 2, k === 0 ? UI.accentSoft : UI.dim, 1);
    });
    const slot = 9;
    for (let k = 0; k < 4; k++) {
      const x = sx + 6 + k * (slot + 2);
      const y = h - 22;
      const on = k === Math.floor(t / 2) % 4;
      rect(g, x, y, slot, slot, on ? alpha(UI.accent, 0.35) : UI.bg, 2);
      rect(g, x + 2, y + 2, slot - 4, slot - 4, ["#6fa35a", "#8a8f98", "#9a7448", "#78c4cf"][k], 1);
    }
  };
}
