import { UI, alpha, dot, frame, rand, rect, spark, type Painter } from "./devScreen";

function ring(g: CanvasRenderingContext2D, x: number, y: number, rad: number, v: number, color: string) {
  g.lineWidth = 3;
  g.lineCap = "round";
  g.strokeStyle = UI.line;
  g.beginPath();
  g.arc(x, y, rad, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = color;
  g.beginPath();
  g.arc(x, y, rad, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, Math.min(1, v)));
  g.stroke();
}

function grid(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, shift: number) {
  g.fillStyle = alpha(UI.line, 0.7);
  for (let k = 1; k < 4; k++) g.fillRect(x, y + (h * k) / 4, w, 0.6);
  for (let gx = x + (shift % 20); gx < x + w; gx += 20) g.fillRect(gx, y, 0.6, h);
}

export function perf(): Painter {
  const r = rand(7);
  const tps: number[] = [];
  const ram: number[] = [];
  let mem = 0.45;
  let last = 0;
  let acc = 0;
  for (let k = 0; k < 60; k++) {
    tps.push(0.9 + r() * 0.04);
    mem = Math.min(0.85, mem + r() * 0.012);
    ram.push(mem);
  }
  return (g, w, h, t) => {
    acc += t - last;
    last = t;
    if (acc > 0.25) {
      acc = 0;
      const dip = r() < 0.05 ? 0.2 + r() * 0.15 : 0;
      tps.push(0.9 + r() * 0.05 - dip);
      mem += r() * 0.014;
      if (mem > 0.82) mem = 0.42 + r() * 0.06;
      ram.push(mem);
      tps.shift();
      ram.shift();
    }
    const shift = -t * 6;
    frame(g, w, h, 30, UI.cool);
    const pw = w - 70;
    rect(g, 6, 20, pw, 56, UI.panel, 3);
    dot(g, 13, 27, 2, UI.ok);
    rect(g, 18, 26, 24, 2.5, UI.muted, 1.2);
    grid(g, 10, 34, pw - 8, 38, shift);
    rect(g, 10, 34 + 38 * 0.05, pw - 8, 0.8, alpha(UI.ok, 0.35));
    spark(g, tps, 10, 34, pw - 8, 38, UI.ok);
    rect(g, 6, 82, pw, h - 88, UI.panel, 3);
    dot(g, 13, 89, 2, UI.accent);
    rect(g, 18, 88, 20, 2.5, UI.muted, 1.2);
    grid(g, 10, 96, pw - 8, h - 106, shift);
    spark(g, ram, 10, 96, pw - 8, h - 106, UI.accentSoft, alpha(UI.accent, 0.22));
    const sx = w - 58;
    rect(g, sx, 20, 52, h - 26, UI.panel, 3);
    const cpu = 0.35 + Math.sin(t * 0.9) * 0.12 + Math.sin(t * 2.3) * 0.04;
    const gauges: [number, string][] = [[cpu, UI.cool], [ram[ram.length - 1], UI.accentSoft], [0.4, UI.warm]];
    gauges.forEach(([v, col], k) => {
      const y = 38 + k * 38;
      if (y > h - 12) return;
      ring(g, sx + 18, y, 10, v, col);
      rect(g, sx + 33, y - 4, 14, 2.5, UI.text, 1.2);
      rect(g, sx + 33, y + 2, 10, 2.5, UI.dim, 1.2);
    });
  };
}

const BLOCKS = [
  ["#6d9a4f", "#7a5a3e"],
  ["#8a8f98", "#6c717a"],
  ["#9a7448", "#6e5134"],
  ["#78c4cf", "#4c8f9a"],
  ["#b05a4e", "#7a3a33"],
  ["#d9c38a", "#b29a62"],
  ["#5d4a8f", "#3e3166"],
];

function blockIcon(g: CanvasRenderingContext2D, x: number, y: number, s: number, k: number) {
  const [a, b] = BLOCKS[k % BLOCKS.length];
  rect(g, x, y, s, s, b, 1.5);
  rect(g, x, y, s, s * 0.4, a, 1.5);
}

export function modList(): Painter {
  const rows = [
    { name: 30, ver: 14, on: true },
    { name: 24, ver: 12, on: true },
    { name: 38, ver: 16, on: true },
    { name: 20, ver: 10, on: false },
    { name: 32, ver: 14, on: true },
    { name: 26, ver: 12, on: true },
    { name: 34, ver: 10, on: false },
  ];
  return (g, w, h, t) => {
    frame(g, w, h, 36);
    rect(g, 6, 20, w - 12, 24, UI.panel, 3);
    blockIcon(g, 11, 24, 16, 0);
    rect(g, 33, 26, 46, 3, UI.text, 1.5);
    rect(g, 33, 33, 30, 2.5, UI.muted, 1.2);
    rect(g, w - 40, 26, 30, 12, UI.accent, 3);
    g.fillStyle = UI.bg;
    g.beginPath();
    g.moveTo(w - 28, 28.5);
    g.lineTo(w - 22, 32);
    g.lineTo(w - 28, 35.5);
    g.fill();
    const sel = Math.floor(t / 1.6) % rows.length;
    const dl = (t * 0.18) % 1;
    rows.forEach((row, k) => {
      const y = 50 + k * 12;
      if (y > h - 10) return;
      if (k === sel) rect(g, 6, y - 2, w - 12, 12, alpha(UI.accent, 0.12), 2);
      blockIcon(g, 11, y, 8, k + 1);
      rect(g, 25, y + 1.5, row.name, 2.5, row.on ? UI.text : UI.muted, 1.2);
      rect(g, 25, y + 5.5, row.ver, 2, UI.dim, 1);
      if (k === 2) {
        rect(g, 80, y + 3, w - 120, 2, UI.line, 1);
        rect(g, 80, y + 3, (w - 120) * dl, 2, UI.accentSoft, 1);
      }
      const on = row.on;
      rect(g, w - 26, y + 1, 14, 7, on ? alpha(UI.accent, 0.85) : UI.line, 3.5);
      dot(g, on ? w - 15.5 : w - 22.5, y + 4.5, 2.5, on ? UI.text : UI.muted);
    });
  };
}
