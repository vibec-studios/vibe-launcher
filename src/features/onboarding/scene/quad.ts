import type { Camera, Vector3 } from "three";

const q = new Float64Array(8);

export function placeQuad(el: HTMLElement, corners: Vector3[], cam: Camera, w: number, h: number, bw: number, bh: number) {
  let front = true;
  corners.forEach((c, i) => {
    const p = c.clone().project(cam);
    if (p.z <= -1 || p.z >= 1) front = false;
    q[i * 2] = ((p.x + 1) / 2) * w;
    q[i * 2 + 1] = ((1 - p.y) / 2) * h;
  });
  el.style.visibility = front ? "visible" : "hidden";
  if (!front) return;
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (dx3 * dy2 - dx2 * dy3) / det;
  const k = (dx1 * dy3 - dx3 * dy1) / det;
  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + k * x3;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + k * y3;
  const m = [a / bw, d / bw, 0, g / bw, b / bh, e / bh, 0, k / bh, 0, 0, 1, 0, x0, y0, 0, 1];
  el.style.transform = `matrix3d(${m.map((n) => n.toFixed(6)).join(",")})`;
}
