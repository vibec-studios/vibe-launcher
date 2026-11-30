import type { Figure } from "./figure";

type Act = "look" | "wave" | "stretch" | "warm" | "nod" | "shiver" | "kick";

const DURATION: Record<Act, number> = { look: 4.5, wave: 3, stretch: 3.6, warm: 4.2, nod: 1.6, shiver: 1.8, kick: 2.2 };
const ACTS = Object.keys(DURATION) as Act[];
const ARM = Math.PI * 0.02;
const CAPE = Math.PI * 0.06;

const ease = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const envelope = (k: number) => ease(0, 0.25, k) * (1 - ease(0.72, 1, k));
const wobble = (t: number, s: number) => Math.sin(t * 0.37 + s) * 0.6 + Math.sin(t * 0.83 + s * 2.1) * 0.3 + Math.sin(t * 1.9 + s * 3.7) * 0.1;

export class LobbyAnimation {
  gaze = { yaw: 0, pitch: 0 };
  private look = { yaw: 0, pitch: 0 };
  private progress = 0;
  private act: Act | null = null;
  private start = 0;
  private next: number;
  private last: Act | null = null;
  private seed: number;

  constructor(seed = 0, delay = 4) {
    this.seed = seed;
    this.next = delay;
  }

  update(p: Figure, dt: number): void {
    this.progress += dt;
    const t = this.progress;
    if (!this.act && t >= this.next) {
      const pool = ACTS.filter((a) => a !== this.last);
      this.act = this.last = pool[Math.floor(Math.random() * pool.length)];
      this.start = t;
    }
    let k = 0;
    if (this.act) {
      k = (t - this.start) / DURATION[this.act];
      if (k >= 1) {
        this.act = null;
        this.next = t + 4 + Math.random() * 6;
      }
    }
    const e = this.act ? envelope(k) : 0;
    const follow = Math.min(1, dt * 3.5);
    this.look.yaw += (this.gaze.yaw - this.look.yaw) * follow;
    this.look.pitch += (this.gaze.pitch - this.look.pitch) * follow;
    const s = p.skin;
    const breathe = Math.sin(t * 1.6) * 0.025;
    const shift = Math.sin(t * 0.21 + this.seed) * 0.5 + 0.5;
    const yaw = this.look.yaw + wobble(t, this.seed) * 0.08;
    const pitch = this.look.pitch + wobble(t * 0.8, this.seed + 5) * 0.035 + Math.sin(t * 1.6) * 0.012;
    s.head.rotation.set(pitch, yaw, wobble(t * 0.6, this.seed + 9) * 0.025);
    s.body.rotation.set(0, this.look.yaw * 0.12, (shift - 0.5) * 0.04);
    s.leftArm.rotation.set(Math.sin(t * 0.9 + this.seed) * 0.03, 0, ARM + breathe + shift * 0.03);
    s.rightArm.rotation.set(-Math.sin(t * 0.9 + this.seed) * 0.03, 0, -ARM - breathe - (1 - shift) * 0.03);
    s.leftLeg.rotation.set(0, 0, 0.025 * shift);
    s.rightLeg.rotation.set(0, 0, -0.025 * (1 - shift));
    p.body.position.set((shift - 0.5) * 0.5, Math.sin(t * 1.6) * 0.12, 0);
    p.cape.rotation.x = CAPE + Math.sin(t * 1.1) * 0.025 + Math.max(0, Math.sin(t * 0.3 + this.seed)) * 0.04;

    switch (this.act) {
      case "look":
        s.head.rotation.y = yaw * (1 - e) + Math.sin(k * Math.PI * 2) * 0.7 * e;
        s.head.rotation.x = pitch * (1 - e) + 0.05 * e;
        break;
      case "wave":
        s.rightArm.rotation.z = -ARM - (2.5 + Math.sin(t * 7) * 0.22) * e;
        s.head.rotation.z = 0.08 * e;
        break;
      case "stretch":
        s.rightArm.rotation.z = -ARM - 2.9 * e;
        s.leftArm.rotation.z = ARM + 2.9 * e;
        s.head.rotation.x = pitch * (1 - e) - 0.25 * e;
        p.body.position.y += 0.4 * e;
        break;
      case "warm": {
        const rub = Math.sin(t * 9) * 0.05 * e;
        s.rightArm.rotation.x = -1.15 * e + rub;
        s.leftArm.rotation.x = -1.15 * e - rub;
        s.rightArm.rotation.z = -ARM + 0.42 * e;
        s.leftArm.rotation.z = ARM - 0.42 * e;
        s.head.rotation.x = pitch * (1 - e) + 0.2 * e;
        break;
      }
      case "nod":
        s.head.rotation.x = pitch + Math.sin(k * Math.PI * 4) * 0.18 * e;
        break;
      case "shiver": {
        const q = Math.sin(t * 38) * e;
        s.body.rotation.z += q * 0.025;
        s.head.rotation.z += q * 0.04;
        s.rightArm.rotation.x = -0.35 * e;
        s.leftArm.rotation.x = -0.35 * e;
        s.rightArm.rotation.z = -ARM + 0.25 * e + q * 0.03;
        s.leftArm.rotation.z = ARM - 0.25 * e - q * 0.03;
        break;
      }
      case "kick": {
        const swing = Math.sin(Math.min(1, k * 1.6) * Math.PI * 2);
        s.rightLeg.rotation.x = -swing * 0.55 * e;
        s.leftArm.rotation.x = -swing * 0.25 * e;
        s.rightArm.rotation.x = swing * 0.2 * e;
        s.head.rotation.x = pitch * (1 - e) + 0.35 * e;
        break;
      }
    }
  }
}
