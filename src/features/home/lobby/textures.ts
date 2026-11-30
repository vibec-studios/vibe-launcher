import { CanvasTexture, NearestFilter, SRGBColorSpace } from "three";

const N = 16;

export function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

type Rgb = [number, number, number];
type Px = (x: number, y: number, r: () => number) => Rgb | [number, number, number, number] | null;

export type Images = Partial<Record<string, HTMLImageElement>>;

function texture(c: HTMLCanvasElement) {
  const t = new CanvasTexture(c);
  t.magFilter = NearestFilter;
  t.minFilter = NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = SRGBColorSpace;
  return t;
}

function fromImage(img: HTMLImageElement, tint?: Rgb) {
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0, img.naturalWidth, img.naturalWidth, 0, 0, N, N);
  if (tint) {
    const d = g.getImageData(0, 0, N, N);
    for (let i = 0; i < d.data.length; i += 4) for (let k = 0; k < 3; k++) d.data[i + k] = (d.data[i + k] * tint[k]) / 255;
    g.putImageData(d, 0, 0);
  }
  return texture(c);
}

function paint(seed: number, px: Px) {
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const g = c.getContext("2d")!;
  const img = g.createImageData(N, N);
  const r = rng(seed);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const p = px(x, y, r);
      if (!p) continue;
      const i = (y * N + x) * 4;
      img.data[i] = p[0];
      img.data[i + 1] = p[1];
      img.data[i + 2] = p[2];
      img.data[i + 3] = p[3] ?? 255;
    }
  g.putImageData(img, 0, 0);
  return texture(c);
}

const pick = (r: () => number, pal: Rgb[]) => pal[Math.floor(r() * pal.length)];

const SNOW: Rgb[] = [[249, 254, 254], [242, 250, 252], [235, 245, 249], [226, 238, 244]];
const DIRT: Rgb[] = [[134, 96, 67], [121, 85, 58], [150, 108, 74], [107, 75, 51], [93, 65, 44]];
const STONE: Rgb[] = [[125, 125, 125], [116, 116, 116], [136, 136, 136], [104, 104, 104], [143, 143, 143]];
const MOSS: Rgb[] = [[89, 109, 45], [74, 94, 38], [104, 124, 54]];
const LOG: Rgb[] = [[58, 37, 16], [74, 48, 22], [46, 30, 13], [66, 43, 19]];
const NEEDLES: Rgb[] = [[38, 62, 38], [48, 76, 46], [58, 90, 54], [31, 52, 33], [66, 99, 60]];
const FERN: Rgb[] = [[70, 110, 52], [86, 128, 62], [58, 94, 44]];
const PLANK: Rgb[] = [[150, 124, 88], [143, 117, 82], [157, 130, 93], [137, 112, 78]];
const SLATE: Rgb[] = [[45, 57, 51], [43, 55, 49], [47, 59, 53]];

const REAL: Record<string, [string, Rgb?]> = {
  snowTop: ["snow"],
  snowSide: ["grass_block_snow"],
  dirt: ["dirt"],
  stone: ["stone"],
  mossy: ["mossy_cobblestone"],
  logSide: ["spruce_log"],
  logTop: ["spruce_log_top"],
  leaves: ["spruce_leaves", [97, 153, 97]],
  leavesTop: ["snow"],
  ice: ["ice"],
  fern: ["fern", [128, 180, 151]],
};

export function blockTextures(images: Images = {}) {
  const own = generated();
  const out = { ...own } as Record<keyof typeof own, CanvasTexture>;
  for (const key of Object.keys(out) as (keyof typeof own)[]) {
    const [name, tint] = REAL[key] ?? [];
    const img = name ? images[name] : undefined;
    if (img) out[key] = fromImage(img, tint);
  }
  return out;
}

function generated() {
  const edge = Array.from({ length: N }, (_, x) => 2 + ((x * 5 + 3) % 4 === 0 ? 1 : 0) + ((x * 3) % 7 === 0 ? 1 : 0));
  return {
    snowTop: paint(11, (_x, _y, r) => pick(r, r() < 0.7 ? SNOW.slice(0, 2) : SNOW)),
    snowSide: paint(12, (x, y, r) => (y < edge[x] ? pick(r, SNOW) : pick(r, DIRT))),
    dirt: paint(13, (_x, _y, r) => pick(r, DIRT)),
    stone: paint(14, (x, y, r) => {
      const crack = (x * 7 + y * 3) % 17 === 0 || (x + y * 5) % 19 === 0;
      return crack ? [92, 92, 92] : pick(r, STONE);
    }),
    mossy: paint(21, (x, y, r) => {
      const mortar = y % 5 === 0 || (x + (Math.floor(y / 5) % 2) * 3) % 6 === 0;
      if (r() < 0.32) return pick(r, MOSS);
      return mortar ? [96, 96, 96] : pick(r, STONE);
    }),
    logSide: paint(15, (x, _y, r) => {
      const c = pick(r, LOG);
      return x % 4 === 1 ? [c[0] * 0.75, c[1] * 0.75, c[2] * 0.75] : c;
    }),
    logTop: paint(16, (x, y, r) => {
      const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
      if (d > 6) return pick(r, LOG);
      const ring = Math.round(d) % 2;
      return ring ? [116, 84, 50] : [98, 70, 40];
    }),
    leaves: paint(17, (_x, _y, r) => (r() < 0.1 ? null : r() < 0.05 ? pick(r, SNOW) : pick(r, NEEDLES))),
    leavesTop: paint(18, (_x, _y, r) => (r() < 0.06 ? null : r() < 0.78 ? pick(r, SNOW) : pick(r, NEEDLES))),
    ice: paint(19, (x, y, r) => {
      const streak = (x + y * 2) % 11 === 0 || (x * 3 + y) % 13 === 0;
      const c: Rgb = streak ? [214, 232, 252] : r() < 0.5 ? [145, 183, 253] : [158, 192, 250];
      return [...c, 225];
    }),
    planks: paint(23, (_x, y, r) => {
      const seam = y % 4 === 3;
      const c = PLANK[(Math.floor(y / 4) + (r() < 0.25 ? 1 : 0)) % PLANK.length];
      return seam ? [c[0] * 0.8, c[1] * 0.78, c[2] * 0.76] : c;
    }),
    slate: paint(24, (_x, _y, r) => (r() < 0.01 ? [62, 74, 68] : pick(r, SLATE))),
    fern: paint(22, (x, y, r) => {
      const stem = Math.abs(x - 7.5) < 1 && y > 3;
      const frond = y > 2 && Math.abs(x - 7.5) < (16 - y) * 0.45 + 1 && (x + y) % 2 === 0;
      if (!stem && !frond) return null;
      return y < 6 && r() < 0.5 ? pick(r, SNOW) : pick(r, FERN);
    }),
  };
}

export function softDot(size = 64, inner = 0) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(size / 2, size / 2, inner, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
