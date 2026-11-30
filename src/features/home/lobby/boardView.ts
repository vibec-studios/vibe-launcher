import type { Camera, Vector3 } from "three";
import type { Surface } from "./spots";

const quad = new Float64Array(8);

function homography(q: Float64Array, W: number, H: number) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (dx3 * dy2 - dx2 * dy3) / det;
  const h = (dx1 * dy3 - dx3 * dy1) / det;
  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + h * x3;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + h * y3;
  const m = [a / W, d / W, 0, g / W, b / H, e / H, 0, h / H, 0, 0, 1, 0, x0, y0, 0, 1];
  return `matrix3d(${m.map((n) => n.toFixed(6)).join(",")})`;
}

export function placeBoard(el: HTMLElement | null, spot: Surface, k: number, cam: Camera, p: Vector3, w: number, h: number, alpha = 1) {
  if (!el) return;
  let front = k > 0.001;
  if (front)
    spot.corners.forEach((c, i) => {
      p.set(c[0], c[1], c[2]).project(cam);
      if (p.z <= -1 || p.z >= 1) front = false;
      quad[i * 2] = ((p.x + 1) / 2) * w;
      quad[i * 2 + 1] = ((1 - p.y) / 2) * h;
    });
  el.style.opacity = front ? String(alpha) : "0";
  el.style.visibility = front ? "visible" : "hidden";
  el.style.pointerEvents = k > 0.9 && alpha > 0.5 ? "auto" : "none";
  if (!front) return;
  el.style.transform = homography(quad, spot.w, spot.h);
  const cx = (quad[0] + quad[2] + quad[4] + quad[6]) / 4 - w / 2;
  const cy = (quad[1] + quad[3] + quad[5] + quad[7]) / 4 - h * 0.48;
  const r = Math.hypot(cx, cy) / h;
  const blur = Math.max(0, Math.min(1, (r - 0.12) / 0.5)) ** 2 * 7;
  el.style.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : "";
}
