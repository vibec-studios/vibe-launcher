type Icon = string[];

const ICONS: Icon[] = [
  ["#7aa85a", "#7aa85a", "#7b5a40", "#7b5a40"],
  ["#8b6a48", "#6b4f35", "#8b6a48", "#6b4f35"],
  ["#8d8f94", "#777a80", "#777a80", "#8d8f94"],
  ["#a9b7c4", "#a9b7c4", "", "#6b4f35"],
  ["", "#c7ccd4", "#6b4f35", ""],
  ["#c25a4e", "#c25a4e", "#a8463c", "#c25a4e"],
  ["", "#e7c46a", "", "#6b4f35"],
  ["#b9bec7", "#4a77b0", "#b9bec7", "#b9bec7"],
  ["#d8c46a", "", "", "#5d8742"],
];

export function drawHud(g: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const slots = ICONS.length;
  const pitch = 7;
  const x0 = Math.round(w / 2 - (slots * pitch + 1) / 2);
  const y0 = h - 9;
  g.fillStyle = "rgba(18,20,28,0.55)";
  g.fillRect(x0, y0, slots * pitch + 1, 8);
  const sel = Math.floor(t / 4) % slots;
  ICONS.forEach((icon, i) => {
    const x = x0 + 1 + i * pitch;
    g.fillStyle = "rgba(120,126,142,0.32)";
    g.fillRect(x, y0 + 1, 6, 6);
    icon.forEach((c, j) => {
      if (!c) return;
      g.fillStyle = c;
      g.fillRect(x + 1 + (j % 2) * 2, y0 + 2 + Math.floor(j / 2) * 2, 2, 2);
    });
  });
  const sx = x0 + sel * pitch;
  g.fillStyle = "rgba(220,224,232,0.85)";
  g.fillRect(sx, y0, 8, 1);
  g.fillRect(sx, y0 + 7, 8, 1);
  g.fillRect(sx, y0, 1, 8);
  g.fillRect(sx + 7, y0, 1, 8);

  g.fillStyle = "rgba(235,238,244,0.55)";
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2) - 2;
  g.fillRect(cx, cy - 2, 1, 5);
  g.fillRect(cx - 2, cy, 5, 1);
}
