import { CanvasTexture, NearestFilter, SRGBColorSpace } from "three";

const MARK = [".##.", "#..#", "..#.", ".#..", "....", ".#.."];

const HOOD = ["#6a7090", "#666c8b", "#6f7596"];
const SLEEVE = ["#5f6584", "#5b6180", "#63698a"];
const PANTS = ["#2f3341", "#2c303d", "#333746"];
const SHADOW = "#14161d";
const SHOE = "#16171c";
const SOLE = "#d8d6d0";
const ACCENT = "#b7adff";

type G = CanvasRenderingContext2D;

function fill(g: G, x: number, y: number, w: number, h: number, shades: string[]) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      g.fillStyle = shades[((x + i) * 7 + (y + j) * 13) % shades.length];
      g.fillRect(x + i, y + j, 1, 1);
    }
}

function limb(g: G, u: number, v: number, shades: string[]) {
  fill(g, u + 4, v, 8, 4, shades);
  fill(g, u, v + 4, 16, 12, shades);
}

function head(g: G) {
  fill(g, 8, 0, 16, 8, HOOD);
  fill(g, 0, 8, 32, 8, HOOD);
  g.fillStyle = SHADOW;
  g.fillRect(9, 9, 6, 7);
  g.fillStyle = "#1c1f29";
  g.fillRect(9, 9, 6, 1);
  g.fillStyle = ACCENT;
  MARK.forEach((row, y) => [...row].forEach((ch, x) => ch === "#" && g.fillRect(10 + x, 10 + y, 1, 1)));
}

function body(g: G) {
  fill(g, 20, 16, 16, 4, HOOD);
  fill(g, 16, 20, 24, 12, HOOD);
  g.fillStyle = "#585e7c";
  g.fillRect(21, 27, 6, 3);
  g.fillStyle = "#e6e3f2";
  g.fillRect(22, 20, 1, 3);
  g.fillRect(25, 20, 1, 3);
  g.fillStyle = "#545a77";
  g.fillRect(20, 31, 8, 1);
}

function arms(g: G) {
  limb(g, 40, 16, SLEEVE);
  limb(g, 32, 48, SLEEVE);
  g.fillStyle = "#545a77";
  g.fillRect(40, 29, 16, 1);
  g.fillRect(32, 61, 16, 1);
  g.fillStyle = SHADOW;
  g.fillRect(40, 30, 16, 2);
  g.fillRect(32, 62, 16, 2);
  g.fillRect(48, 16, 4, 4);
  g.fillRect(40, 48, 4, 4);
}

function legs(g: G) {
  limb(g, 0, 16, PANTS);
  limb(g, 16, 48, PANTS);
  for (const [x, y] of [[0, 29], [16, 61]]) {
    g.fillStyle = SHOE;
    g.fillRect(x, y, 16, 2);
    g.fillStyle = SOLE;
    g.fillRect(x, y + 2, 16, 1);
  }
}

export function questionSkin() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  head(g);
  body(g);
  arms(g);
  legs(g);
  const t = new CanvasTexture(c);
  t.magFilter = t.minFilter = NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = SRGBColorSpace;
  return t;
}
