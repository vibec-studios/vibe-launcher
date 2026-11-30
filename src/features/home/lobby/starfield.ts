export type Star = { x: number; y: number; r: number; base: number; speed: number; phase: number };

export const STAR_W = 960;
export const STAR_H = 140;

const TEXT = "VIBE LAUNCHER";
const TEXT_STEP = 11.5;

let cached: Promise<Star[]> | null = null;

function star(x: number, y: number, bright: number): Star {
  return {
    x: x + (Math.random() - 0.5) * 1.4,
    y: y + (Math.random() - 0.5) * 1.4,
    r: 0.9 + Math.random() * 0.9 + bright * 0.6,
    base: 0.55 + Math.random() * 0.35 + bright * 0.1,
    speed: 0.8 + Math.random() * 2.2,
    phase: Math.random() * Math.PI * 2,
  };
}

async function textStars(): Promise<Star[]> {
  await document.fonts.load("8px Silkscreen").catch(() => undefined);
  const c = document.createElement("canvas");
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.font = "16px Silkscreen";
  const w = Math.ceil(g.measureText(TEXT).width);
  const h = 20;
  c.width = w;
  c.height = h;
  g.font = "16px Silkscreen";
  g.textBaseline = "top";
  g.fillStyle = "#fff";
  g.fillText(TEXT, 0, 2);
  const d = g.getImageData(0, 0, w, h).data;
  const out: Star[] = [];
  const step = TEXT_STEP / 2;
  const ox = STAR_W / 2 - (w * step) / 2;
  const oy = STAR_H / 2 - step * 9;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 110) out.push(star(ox + x * step, oy + y * step, 0.5));
  return out;
}

export function loadStars() {
  cached ??= textStars();
  return cached;
}
