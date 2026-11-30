import type { Figure } from "@/features/home/lobby/figure";

type V = [number, number, number];
export type Pose = { by: number; lean: number; head: V; rArm: V; lArm: V; rLeg: V; lLeg: V };

const JOINTS = ["head", "rArm", "lArm", "rLeg", "lLeg"] as const;
const REST = { head: 24, body: 18, rightArm: 22, leftArm: 22 };

export function mix(a: Pose, b: Pose, k: number): Pose {
  const l = (x: number, y: number) => x + (y - x) * k;
  const v = (x: V, y: V): V => [l(x[0], y[0]), l(x[1], y[1]), l(x[2], y[2])];
  const out = { by: l(a.by, b.by), lean: l(a.lean, b.lean) } as Pose;
  for (const j of JOINTS) out[j] = v(a[j], b[j]);
  return out;
}

function tilt(j: Figure["skin"]["head"], y: number, a: number, r: V) {
  j.position.y = 12 + (y - 12) * Math.cos(a);
  j.position.z = (y - 12) * Math.sin(a);
  j.rotation.set(a + r[0], r[1], r[2]);
}

export function apply(f: Figure, p: Pose) {
  const s = f.skin;
  f.body.position.set(0, p.by, 0);
  tilt(s.body, REST.body, p.lean, [0, 0, 0]);
  tilt(s.head, REST.head, p.lean, p.head);
  tilt(s.rightArm, REST.rightArm, p.lean, p.rArm);
  tilt(s.leftArm, REST.leftArm, p.lean, p.lArm);
  s.rightLeg.rotation.set(...p.rLeg);
  s.leftLeg.rotation.set(...p.lLeg);
}

export function fallPose(t: number): Pose {
  return {
    by: 0,
    lean: 0.12,
    head: [0.45 + Math.sin(t * 3) * 0.05, Math.sin(t * 1.7) * 0.2, 0],
    rArm: [Math.sin(t * 9) * 0.3, 0, -2.4 + Math.sin(t * 13) * 0.22],
    lArm: [Math.cos(t * 9) * 0.3, 0, 2.4 - Math.sin(t * 12) * 0.22],
    rLeg: [Math.sin(t * 10) * 0.5, 0, -0.35],
    lLeg: [-Math.sin(t * 10) * 0.5, 0, 0.35],
  };
}

export function tumblePose(t: number): Pose {
  return {
    by: 0,
    lean: 0,
    head: [Math.sin(t * 20) * 0.3, 0, 0],
    rArm: [Math.sin(t * 24) * 1.2, 0, -1.6 + Math.sin(t * 19) * 0.8],
    lArm: [Math.cos(t * 22) * 1.2, 0, 1.6 - Math.sin(t * 17) * 0.8],
    rLeg: [Math.sin(t * 21) * 0.9, 0, -0.4],
    lLeg: [-Math.sin(t * 21) * 0.9, 0, 0.4],
  };
}

export const HERO: Pose = {
  by: -8,
  lean: 0.5,
  head: [-0.6, 0, 0],
  rArm: [-0.95, 0, -0.12],
  lArm: [0.6, 0, 1.15],
  rLeg: [-1.45, 0, -0.08],
  lLeg: [1.25, 0, 0.12],
};

export function coolPose(t: number): Pose {
  const b = Math.sin(t * 2);
  return {
    by: b * 0.15,
    lean: 0,
    head: [-0.08, 0.18, 0.08],
    rArm: [0, 0, -2.85 + b * 0.05],
    lArm: [-0.35, 0, 0.62],
    rLeg: [0, 0, -0.12],
    lLeg: [0, 0, 0.12],
  };
}

export function crashPose(t: number): Pose {
  const twitch = Math.max(0, Math.sin(t * 2.3)) ** 12;
  return {
    by: 0,
    lean: 0,
    head: [0, 0, 0],
    rArm: [0, 0, -2.9],
    lArm: [0, 0, 2.7 + twitch * 0.2],
    rLeg: [0, 0, -0.35],
    lLeg: [twitch * 0.5, 0, 0.4],
  };
}
