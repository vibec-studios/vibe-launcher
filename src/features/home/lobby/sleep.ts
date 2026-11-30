import type { Figure } from "./figure";

type J = [number, number, number];
type Pose = { rot: J; pos: J; torso: J; head: J; rArm: J; lArm: J; rLeg: J; lLeg: J };
type Name = "sit" | "slump" | "back" | "side" | "curl";
type Event = "scratch" | "twitch" | "stir" | "snore";

const HALF = Math.PI / 2;
const NAMES: Name[] = ["back", "sit", "side", "curl", "slump"];
const EVENTS: Event[] = ["scratch", "twitch", "stir", "snore"];

function pose(n: Name, k: number): Pose {
  const b = Math.sin(k * 0.9);
  const drift = Math.sin(k * 0.17);
  switch (n) {
    case "sit":
      return {
        rot: [0, 0, 0],
        pos: [0, -10 + b * 0.1, 0.4],
        torso: [0.14 + b * 0.02, 0, 0],
        head: [0.6 + Math.sin(k * 0.45) * 0.07, 0.18 + drift * 0.08, 0.12],
        rArm: [-0.95 + b * 0.03, 0.15, 0.18],
        lArm: [-0.95 + b * 0.03, -0.15, -0.18],
        rLeg: [-HALF + 0.06, 0.22, 0],
        lLeg: [-HALF + 0.06, -0.22, 0],
      };
    case "slump":
      return {
        rot: [0, 0, 0],
        pos: [0, -10 + b * 0.1, 0],
        torso: [0.05 + b * 0.02, 0, 0.06],
        head: [0.3, 0.1 + drift * 0.05, 0.55 + Math.sin(k * 0.3) * 0.05],
        rArm: [-0.15, 0, -0.32 + b * 0.02],
        lArm: [-0.2, 0, 0.35 - b * 0.02],
        rLeg: [-HALF + 0.12, 0.38, 0],
        lLeg: [-HALF + 0.02, -0.12, 0],
      };
    case "back":
      return {
        rot: [-HALF, HALF, 0],
        pos: [0, 3 + b * 0.18, 0],
        torso: [b * 0.025, 0, 0],
        head: [0.05, 0.45 + drift * 0.1, 0],
        rArm: [0.15, 0, -2.75 + b * 0.03],
        lArm: [0.15, 0, 2.75 - b * 0.03],
        rLeg: [0.02, 0, -0.06],
        lLeg: [0.22 + drift * 0.04, 0, 0.1],
      };
    case "side":
      return {
        rot: [0, 0, HALF],
        pos: [0, 4.5 + b * 0.12, 0],
        torso: [0.16 + b * 0.025, 0, 0],
        head: [0.3 + drift * 0.04, 0, 0.12],
        rArm: [-1.35 + b * 0.02, 0, 0.12],
        lArm: [-1.5 + b * 0.02, 0, -0.08],
        rLeg: [-1.05, 0, 0.02],
        lLeg: [-0.85 + drift * 0.05, 0, 0.06],
      };
    case "curl":
      return {
        rot: [0, Math.PI, -HALF],
        pos: [0, 4.5 + b * 0.12, 0],
        torso: [0.38 + b * 0.025, 0, 0],
        head: [0.5 + drift * 0.05, 0.1, -0.1],
        rArm: [-1.9 + b * 0.02, 0, 0.25],
        lArm: [-1.75 + b * 0.02, 0, -0.2],
        rLeg: [-1.75, 0, 0.05],
        lLeg: [-1.55 + drift * 0.04, 0, -0.04],
      };
  }
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const envelope = (k: number) => smooth(Math.min(1, k / 0.25)) * (1 - smooth(Math.max(0, (k - 0.7) / 0.3)));

export class SleepAnimation {
  private name: Name;
  private event: Event | null = null;
  private eventAt = 0;
  private nextEvent: number;
  snore = 0;

  constructor(id: string, seed: number) {
    let h = 0;
    for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    this.name = NAMES[h % NAMES.length];
    this.nextEvent = 5 + (seed % 1) * 8;
  }

  setPose(i: number) {
    this.name = NAMES[i % NAMES.length];
  }

  apply(f: Figure, k: number) {
    if (!this.event && k > this.nextEvent) {
      this.event = EVENTS[Math.floor(Math.random() * EVENTS.length)];
      this.eventAt = k;
    }
    const p = pose(this.name, k);
    this.snore = 0;
    if (this.event) {
      const q = (k - this.eventAt) / 1.6;
      const e = envelope(Math.min(1, q));
      if (this.event === "scratch") {
        p.rArm = [p.rArm[0] - 1.6 * e, p.rArm[1], p.rArm[2] - 0.5 * e + Math.sin(k * 18) * 0.08 * e];
        p.head = [p.head[0], p.head[1] - 0.25 * e, p.head[2]];
      }
      if (this.event === "twitch") p.lLeg = [p.lLeg[0] + Math.sin(q * Math.PI * 3) * 0.25 * e, p.lLeg[1], p.lLeg[2]];
      if (this.event === "stir") {
        p.head = [p.head[0] - 0.2 * e, p.head[1] + Math.sin(q * Math.PI * 2) * 0.4 * e, p.head[2]];
        p.torso = [p.torso[0], p.torso[1] + 0.12 * e, p.torso[2]];
      }
      if (this.event === "snore") {
        p.head = [p.head[0] - 0.22 * e, p.head[1], p.head[2]];
        this.snore = e;
      }
      if (q >= 1) {
        this.event = null;
        this.nextEvent = k + 6 + Math.random() * 8;
      }
    }
    f.body.rotation.order = "YXZ";
    f.body.rotation.set(...p.rot);
    f.body.position.set(...p.pos);
    f.skin.body.rotation.set(...p.torso);
    f.skin.head.rotation.set(...p.head);
    f.skin.rightArm.rotation.set(...p.rArm);
    f.skin.leftArm.rotation.set(...p.lArm);
    f.skin.rightLeg.rotation.set(...p.rLeg);
    f.skin.leftLeg.rotation.set(...p.lLeg);
    f.cape.rotation.x = 0.3;
  }
}
