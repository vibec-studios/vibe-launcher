import type { Figure } from "@/features/home/lobby/figure";

const REST: [keyof Figure["skin"], number][] = [["head", 24], ["body", 18], ["rightArm", 22], ["leftArm", 22]];

export function stand(f: Figure, t: number, seed: number, yaw: number, pitch: number) {
  const s = f.skin;
  for (const [k, y] of REST) s[k].position.set(s[k].position.x, y, 0);
  const b = Math.sin(t * 1.5 + seed);
  const sh = Math.sin(t * 0.23 + seed);
  f.body.position.set(sh * 0.2, b * 0.07, 0);
  s.body.rotation.set(0, yaw * 0.12, sh * 0.012);
  s.head.rotation.set(pitch + Math.sin(t * 0.6 + seed) * 0.025, yaw + Math.sin(t * 0.31 + seed) * 0.07, 0);
  s.rightArm.rotation.set(Math.sin(t * 0.9 + seed) * 0.025, 0, -0.06 - b * 0.012);
  s.leftArm.rotation.set(-Math.sin(t * 0.9 + seed) * 0.025, 0, 0.06 + b * 0.012);
  s.rightLeg.rotation.set(0, 0, -0.02);
  s.leftLeg.rotation.set(0, 0, 0.02);
}

function tilt(j: { position: { y: number; z: number }; rotation: { x: number } }, y: number, a: number, extra: number) {
  j.position.y = 12 + (y - 12) * Math.cos(a);
  j.position.z = (y - 12) * Math.sin(a);
  j.rotation.x = a + extra;
}

export function sit(f: Figure, t: number, seed: number) {
  const s = f.skin;
  const b = Math.sin(t * 1.4 + seed);
  const lean = 0.32 + b * 0.012;
  f.body.position.set(0, -10.5, 0);
  tilt(s.body, 18, lean, 0);
  tilt(s.head, 24, lean, -0.3 + Math.sin(t * 0.5 + seed) * 0.03);
  s.head.rotation.y = Math.sin(t * 0.27 + seed) * 0.12;
  tilt(s.rightArm, 22, lean, -1.25 + Math.sin(t * 8 + seed) * 0.025);
  tilt(s.leftArm, 22, lean, -1.25 + Math.sin(t * 6.7 + seed) * 0.025);
  s.rightArm.rotation.z = 0.1;
  s.leftArm.rotation.z = -0.1;
  s.rightLeg.rotation.set(-Math.PI / 2 + 0.06, 0.08, 0);
  s.leftLeg.rotation.set(-Math.PI / 2 + 0.06, -0.08, 0);
}
