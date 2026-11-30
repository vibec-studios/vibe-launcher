import { Vector3, type PerspectiveCamera } from "three";
import { GROUND } from "./terrain";
import { floorAt } from "./friends";

export function pickGround(cam: PerspectiveCamera, host: HTMLElement, cx: number, cy: number) {
  const r = host.getBoundingClientRect();
  const o = new Vector3().setFromMatrixPosition(cam.matrixWorld);
  const d = new Vector3(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1, 0.5).unproject(cam).sub(o).normalize();
  if (d.y > -0.02) return null;
  let x = 0;
  let z = 0;
  for (const h of [0, 1]) {
    const t = (GROUND + (h ? floorAt(x, z) : 0) - o.y) / d.y;
    x = o.x + d.x * t;
    z = o.z + d.z * t;
  }
  const dist = Math.hypot(x, z);
  const k = dist > 150 ? 150 / dist : dist < 28 ? 28 / Math.max(dist, 1) : 1;
  return { x: dist < 1 ? 28 : x * k, z: z * k };
}
