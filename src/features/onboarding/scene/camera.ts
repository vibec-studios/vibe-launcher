import { Box3, Euler, Quaternion, Vector3, type Mesh, type Object3D } from "three";

export type Region = { x0: number; x1: number; y0: number; y1: number };
export type Goal = { pos: Vector3; look: Vector3 };

const tmpBox = new Box3();
const ch = new Vector3();
const step = new Vector3();

export function orient(yaw: number, pitch: number) {
  return new Quaternion().setFromEuler(new Euler(-pitch, yaw, 0, "YXZ"));
}

export function boxCorners(box: Box3, out: Vector3[] = []) {
  if (box.isEmpty()) return out;
  for (let i = 0; i < 8; i++) out.push(new Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
  return out;
}

export function meshCorners(root: Object3D, out: Vector3[] = []) {
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    const g = (o as Mesh).geometry;
    if (!(o as Mesh).isMesh || !g) return;
    if (!g.boundingBox) g.computeBoundingBox();
    boxCorners(tmpBox.copy(g.boundingBox!).applyMatrix4(o.matrixWorld), out);
  });
  return out;
}

export function frameBox(points: Vector3[], q: Quaternion, fov: number, aspect: number, r: Region): Goal {
  const tanV = Math.tan((fov * Math.PI) / 360);
  const tanH = tanV * aspect;
  const c = tmpBox.setFromPoints(points).getCenter(new Vector3());
  const inv = q.clone().invert();
  const pts = points.map((p) => p.clone().sub(c).applyQuaternion(inv));
  const near = Math.max(...pts.map((p) => p.z)) + 2;
  const span = (d: number, tan: number, lo: number, hi: number, key: "x" | "y") => {
    let a = -Infinity;
    let b = Infinity;
    for (const p of pts) {
      const k = (d - p.z) * tan;
      a = Math.max(a, p[key] - hi * k);
      b = Math.min(b, p[key] - lo * k);
    }
    return [a, b] as const;
  };
  const fits = (d: number) => {
    const [ax, bx] = span(d, tanH, r.x0, r.x1, "x");
    const [ay, by] = span(d, tanV, r.y0, r.y1, "y");
    return ax <= bx && ay <= by;
  };
  let lo = near;
  let hi = near + 50;
  while (!fits(hi) && hi < 1e5) hi *= 2;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (fits(m)) hi = m;
    else lo = m;
  }
  const [ax, bx] = span(hi, tanH, r.x0, r.x1, "x");
  const [ay, by] = span(hi, tanV, r.y0, r.y1, "y");
  const off = new Vector3((ax + bx) / 2, (ay + by) / 2, 0).applyQuaternion(q);
  const look = c.clone().add(off);
  const pos = look.clone().add(new Vector3(0, 0, hi).applyQuaternion(q));
  return { pos, look };
}

export function frameRect(center: Vector3, normal: Vector3, w: number, h: number, fov: number, aspect: number, fill: number, cover: boolean): Goal {
  const tanV = Math.tan((fov * Math.PI) / 360);
  const tanH = tanV * aspect;
  const dv = h / (2 * tanV * fill);
  const dh = w / (2 * tanH * fill);
  const d = cover ? Math.min(dv, dh) : Math.max(dv, dh);
  return { look: center.clone(), pos: center.clone().addScaledVector(normal, d) };
}

export function damp(cur: Vector3, vel: Vector3, goal: Vector3, time: number, dt: number) {
  const w = 2 / time;
  const x = w * dt;
  const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  ch.copy(cur).sub(goal);
  step.copy(vel).addScaledVector(ch, w).multiplyScalar(dt);
  vel.addScaledVector(step, -w).multiplyScalar(e);
  cur.copy(goal).add(ch.add(step).multiplyScalar(e));
}

export function damp1(cur: { v: number; s: number }, goal: number, time: number, dt: number) {
  const w = 2 / time;
  const x = w * dt;
  const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const c = cur.v - goal;
  const t = (cur.s + w * c) * dt;
  cur.s = (cur.s - w * t) * e;
  cur.v = goal + (c + t) * e;
}
