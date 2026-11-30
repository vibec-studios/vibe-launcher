import { UI, alpha, bars, dot, frame, rand, rect, type Painter } from "./devScreen";

const SYNTAX = [UI.accentSoft, UI.cool, UI.text, UI.text, UI.ok, UI.warn, UI.muted];
type Tok = [number, string];
type Line = { indent: number; toks: Tok[] };

function codeLine(i: number): Line {
  const r = rand(i * 7919 + 17);
  const indent = [0, 1, 1, 2, 2, 3][Math.floor(r() * 6)];
  if (r() < 0.1) return { indent, toks: [] };
  if (r() < 0.12) return { indent, toks: [[20 + Math.floor(r() * 40), UI.dim]] };
  const n = 2 + Math.floor(r() * 4);
  const toks: Tok[] = [[8 + Math.floor(r() * 12), SYNTAX[Math.floor(r() * 2)]]];
  for (let k = 1; k < n; k++) toks.push([6 + Math.floor(r() * 22), SYNTAX[2 + Math.floor(r() * 5)]]);
  return { indent, toks };
}

const lineLen = (l: Line) => l.toks.reduce((s, [n]) => s + n + 3, 0);

export function editor(): Painter {
  let L = 18;
  let c = 0;
  const r = rand(99);
  return (g, w, h, t) => {
    const cur = codeLine(L);
    c += 2 + Math.floor(r() * 3);
    if (c > lineLen(cur) + 6) {
      L++;
      c = 0;
    }
    frame(g, w, h, 40);
    rect(g, 0, 15, 12, h - 25, UI.panel);
    for (let k = 0; k < 4; k++) rect(g, 3, 20 + k * 11, 6, 6, k === 0 ? UI.accent : UI.dim, 1.5);
    const tx = 12;
    const tw = 54;
    rect(g, tx, 15, tw, h - 25, alpha(UI.panel, 0.55));
    rect(g, tx + tw, 15, 1, h - 25, UI.line);
    const tree: [number, number, boolean][] = [[0, 28, true], [1, 24, true], [2, 30, false], [2, 22, false], [2, 34, false], [1, 20, true], [2, 26, false], [2, 18, false], [0, 26, true], [1, 30, false]];
    tree.forEach(([d, len, folder], k) => {
      const y = 21 + k * 9;
      if (y > h - 18) return;
      if (k === 3) rect(g, tx, y - 3, tw, 9, alpha(UI.accent, 0.18));
      rect(g, tx + 5 + d * 5, y, 3, 3, folder ? UI.warn : k === 3 ? UI.accentSoft : UI.cool, 0.8);
      rect(g, tx + 11 + d * 5, y, Math.min(len, tw - 14 - d * 5), 3, k === 3 ? UI.text : UI.muted, 1.5);
    });
    const ex = tx + tw + 1;
    rect(g, ex, 15, w - ex, 11, UI.panel);
    rect(g, ex, 15, 42, 11, UI.bg);
    rect(g, ex, 15, 42, 1, UI.accent);
    rect(g, ex + 6, 19, 3, 3, UI.accentSoft, 0.8);
    rect(g, ex + 12, 19.5, 24, 2.5, UI.text, 1.2);
    rect(g, ex + 48, 19.5, 26, 2.5, UI.muted, 1.2);
    const top0 = 32;
    const lh = 7;
    const rows = Math.floor((h - top0 - 12) / lh);
    const top = Math.max(0, L - rows + 2);
    const cx0 = ex + 18;
    const maxW = w - cx0 - 18;
    for (let k = 0; k < rows; k++) {
      const i = top + k;
      const y = top0 + k * lh;
      if (i === L) rect(g, ex, y - 2, w - ex - 10, 7, alpha(UI.accent, 0.08));
      rect(g, ex + 4, y, i % 10 === 0 ? 8 : 5, 2.5, i === L ? UI.muted : UI.dim, 1.2);
      if (i > L) continue;
      const line = codeLine(i);
      let x = line.indent * 8;
      for (let d = 0; d < line.indent; d++) rect(g, cx0 + d * 8 + 1, y - 2, 0.6, lh, alpha(UI.line, 0.9));
      for (const [len, col] of line.toks) {
        const shown = i === L ? Math.min(len, c - x) : len;
        if (shown > 0 && x < maxW) rect(g, cx0 + x, y, Math.min(shown, maxW - x), 2.5, col, 1.2);
        x += len + 3;
      }
      if (i === L && Math.floor(t * 2.2) % 2 === 0) rect(g, cx0 + Math.min(c, maxW), y - 1.5, 1, 5.5, UI.text);
    }
    const mx = w - 10;
    rect(g, mx, 26, 10, h - 36, alpha(UI.panel, 0.6));
    rect(g, mx, 26 + ((top * 1.2) % (h - 60)), 10, 18, alpha(UI.text, 0.06));
    for (let k = 0; k < 40; k++) {
      const line = codeLine(Math.max(0, L - 30) + k);
      const y = 28 + k * 2.2;
      if (y > h - 14) break;
      rect(g, mx + 1.5 + line.indent, y, Math.min(7 - line.indent, lineLen(line) / 12), 1, alpha(line.toks[0]?.[1] ?? UI.dim, 0.6));
    }
    rect(g, 0, h - 10, w, 10, UI.panel);
    rect(g, 0, h - 10, 22, 10, alpha(UI.accent, 0.85));
    rect(g, 6, h - 6, 10, 2.5, UI.bg, 1.2);
    bars(g, 28, h - 6, [[16, UI.muted], [10, UI.dim]], 2.5, 5);
    dot(g, w - 40, h - 5, 2, UI.ok);
    rect(g, w - 34, h - 6, 26, 2.5, UI.muted, 1.2);
  };
}

const LEVELS = [UI.ok, UI.cool, UI.cool, UI.cool, UI.warn, UI.accentSoft];
const HEADS = ["#c99a6e", "#8a6a4f", "#e0b48a", "#6d4c3a", "#b88462", "#d8a77c"];

export function serverConsole(): Painter {
  const r = rand(5);
  const entries: { lvl: string; a: number; b: number }[] = [];
  const push = () => entries.push({ lvl: LEVELS[Math.floor(r() * LEVELS.length)], a: 20 + r() * 60, b: r() < 0.5 ? 10 + r() * 40 : 0 });
  for (let k = 0; k < 20; k++) push();
  let acc = 0;
  let last = 0;
  let players = 4;
  return (g, w, h, t) => {
    acc += t - last;
    last = t;
    if (acc > 0.9) {
      acc = 0;
      push();
      if (entries.length > 40) entries.shift();
      if (r() < 0.25) players = Math.max(2, Math.min(6, players + (r() < 0.5 ? -1 : 1)));
    }
    frame(g, w, h, 34, UI.ok);
    rect(g, 6, 20, w - 12, 20, UI.panel, 3);
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    dot(g, 15, 30, 4.5, alpha(UI.ok, 0.18 + pulse * 0.15));
    dot(g, 15, 30, 2.5, UI.ok);
    rect(g, 24, 26, 40, 3, UI.text, 1.5);
    rect(g, 24, 32, 26, 2.5, UI.muted, 1.2);
    for (let k = 0; k < players; k++) {
      const x = w - 14 - k * 10;
      rect(g, x - 4, 26, 8, 8, HEADS[k % HEADS.length], 1.5);
      rect(g, x - 2.5, 29, 1.5, 1.5, UI.bg);
      rect(g, x + 1, 29, 1.5, 1.5, UI.bg);
    }
    const lh = 8;
    const top = 46;
    const bottom = h - 18;
    const rows = Math.floor((bottom - top) / lh);
    const slide = Math.min(1, acc * 5);
    g.save();
    g.beginPath();
    g.rect(0, top - 2, w, bottom - top + 2);
    g.clip();
    const list = entries.slice(-(rows + 1));
    list.forEach((e, k) => {
      const y = top + (k - 1 + (1 - slide)) * lh;
      rect(g, 8, y, 14, 2.5, UI.dim, 1.2);
      rect(g, 27, y - 0.5, 10, 3.5, alpha(e.lvl, 0.85), 1.5);
      rect(g, 42, y, Math.min(e.a, w - 60), 2.5, k === list.length - 1 ? UI.text : UI.muted, 1.2);
      if (e.b) rect(g, 46 + e.a, y, Math.min(e.b, w - 52 - e.a), 2.5, UI.dim, 1.2);
    });
    g.restore();
    rect(g, 6, h - 14, w - 12, 9, UI.panel, 2);
    g.strokeStyle = UI.accentSoft;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(10, h - 12);
    g.lineTo(13, h - 9.5);
    g.lineTo(10, h - 7);
    g.stroke();
    const typed = Math.floor((t * 8) % 40);
    rect(g, 17, h - 11, typed, 2.5, UI.text, 1.2);
    if (Math.floor(t * 2.4) % 2 === 0) rect(g, 18 + typed, h - 12.5, 1, 5.5, UI.text);
  };
}
