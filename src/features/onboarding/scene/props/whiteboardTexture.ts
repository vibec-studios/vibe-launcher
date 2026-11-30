import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from "three";
import { LANGUAGES, type Lang } from "@/i18n/languages";
import { PAL } from "./palette";
import { MH, MW, countryMask, landMask } from "./whiteboardMap";

export const PPU = 16;
export const TW = 48 * PPU;
export const TH = 32 * PPU;
const CELL = 7;
const MX = (TW - MW * CELL) / 2;
const MY = 78;

const C = {
  boardTop: "#dfdbd3",
  boardBottom: "#d3cfc6",
  sea: "#d4dce0",
  seaGap: "#ccd5d9",
  land: "#84a08b",
  landGap: "#7b9682",
  hot: PAL.brand,
  hotGap: "#7a6be8",
  ink: "#7d6df5",
  text: PAL.slate,
  muted: "#8a8f98",
};

const A0 = -2.3;

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

const PIN_A = -1.15;

function oval(mask: Uint8Array) {
  const b = bounds(mask);
  const rx = Math.max(b.rx, b.ry) + 14;
  const ry = Math.max(b.ry, b.rx * 0.8) + 12;
  return { cx: b.cx, cy: b.cy, rx, ry };
}

export function spotUV(l: Lang) {
  const o = oval(countryMask(l));
  const k = 1 + (PIN_A - A0) * 0.018;
  return { u: (o.cx + Math.cos(PIN_A) * o.rx * k) / TW, v: (o.cy + Math.sin(PIN_A) * o.ry * k) / TH };
}

function cell(g: CanvasRenderingContext2D, c: number, r: number, fill: string, gap: string) {
  const x = MX + c * CELL;
  const y = MY + r * CELL;
  g.fillStyle = gap;
  g.fillRect(x, y, CELL, CELL);
  g.fillStyle = fill;
  g.fillRect(x, y, CELL - 1, CELL - 1);
}

function paintBase(g: CanvasRenderingContext2D) {
  const grad = g.createLinearGradient(0, 0, TW * 0.4, TH);
  grad.addColorStop(0, C.boardTop);
  grad.addColorStop(1, C.boardBottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, TW, TH);
  const land = landMask();
  for (let r = 0; r < MH; r++)
    for (let c = 0; c < MW; c++) {
      const on = land[r * MW + c];
      cell(g, c, r, on ? C.land : C.sea, on ? C.landGap : C.seaGap);
    }
}

function bounds(mask: Uint8Array) {
  let x0 = MW;
  let y0 = MH;
  let x1 = 0;
  let y1 = 0;
  for (let r = 0; r < MH; r++)
    for (let c = 0; c < MW; c++)
      if (mask[r * MW + c]) {
        x0 = Math.min(x0, c);
        y0 = Math.min(y0, r);
        x1 = Math.max(x1, c + 1);
        y1 = Math.max(y1, r + 1);
      }
  return { cx: MX + ((x0 + x1) / 2) * CELL, cy: MY + ((y0 + y1) / 2) * CELL, rx: ((x1 - x0) / 2) * CELL, ry: ((y1 - y0) / 2) * CELL };
}

function ring(g: CanvasRenderingContext2D, mask: Uint8Array, p: number) {
  if (p <= 0) return;
  const b = oval(mask);
  const { rx, ry } = b;
  const a0 = A0;
  const sweep = (Math.PI * 2 + 0.45) * ease(p);
  g.save();
  g.strokeStyle = C.ink;
  g.lineWidth = 4;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  const steps = Math.max(2, Math.ceil(sweep * 24));
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (sweep * i) / steps;
    const k = 1 + (a - a0) * 0.018;
    const x = b.cx + Math.cos(a) * rx * k;
    const y = b.cy + Math.sin(a) * ry * k;
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.stroke();
  g.restore();
}

function legend(g: CanvasRenderingContext2D, l: Lang, p: number) {
  const name = LANGUAGES.find((x) => x.code === l)?.name ?? l;
  const x = MX;
  const y = MY + MH * CELL + 30;
  g.save();
  g.globalAlpha = ease(p);
  g.fillStyle = C.hot;
  g.fillRect(x, y - 9, 12, 12);
  g.fillStyle = C.text;
  g.font = "600 19px system-ui, 'Segoe UI', sans-serif";
  g.textBaseline = "middle";
  g.fillText(name, x + 22, y - 2);
  g.restore();
}

export function createBoardTexture() {
  const cv = document.createElement("canvas");
  cv.width = TW;
  cv.height = TH;
  const g = cv.getContext("2d");
  const base = document.createElement("canvas");
  base.width = TW;
  base.height = TH;
  const bg = base.getContext("2d");
  if (bg) paintBase(bg);
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  let lang: Lang = "de";
  let since = 10;
  let done = false;

  const draw = () => {
    if (!g) return;
    const mask = countryMask(lang);
    g.drawImage(base, 0, 0);
    const fill = ease(since / 0.35);
    for (let r = 0; r < MH; r++)
      for (let c = 0; c < MW; c++) {
        if (!mask[r * MW + c]) continue;
        g.globalAlpha = fill;
        cell(g, c, r, C.hot, C.hotGap);
      }
    g.globalAlpha = 1;
    ring(g, mask, (since - 0.15) / 0.6);
    legend(g, lang, since / 0.4);
    tex.needsUpdate = true;
  };
  draw();

  return {
    texture: tex,
    setLang(l: Lang) {
      if (l === lang && since > 0) return;
      lang = l;
      since = 0;
      done = false;
      draw();
    },
    update(dt: number) {
      if (done) return;
      since += dt;
      done = since > 1;
      draw();
    },
  };
}
