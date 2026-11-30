import { Group, MeshLambertMaterial } from "three";
import { box } from "./board";
import { B, GROUND } from "./terrain";

type V3 = [number, number, number];

export const RACK = { camera: [13, 9, 134] as V3, center: [14, 5, 0] as V3 };

const HALF = 1.375 * B;
const H = 2.35 * B;
const Z = 0.9 * B;
const POST = HALF + 3.5;
const FOLDS = 6;
const STRIP = 4.2;
const SHUT = (HALF + 1.2) / FOLDS;
const BUNCH = 1.55;
const TOP = H - 1.9;
const LOW = 0.9;
const TIE_Y = 12;
const VELVET = ["#8a2a52", "#72214a"];

const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function mat(color: string, glow = 0.06) {
  return new MeshLambertMaterial({ color, emissive: color, emissiveIntensity: glow });
}

type Mats = { velvet: MeshLambertMaterial[]; heading: MeshLambertMaterial; trim: MeshLambertMaterial; ring: MeshLambertMaterial };
type Fold = { hang: Group; leaf: Group; ring: Group };
type Curtain = { side: number; folds: Fold[]; tie: Group };

function ball(m: MeshLambertMaterial, x: number, y: number, z: number, s: number) {
  const t = s * 0.62;
  return [box(s, t, t, m, x, y, z), box(t, s, t, m, x, y, z), box(t, t, s, m, x, y, z)];
}

function ring(m: MeshLambertMaterial) {
  const g = new Group();
  g.add(box(0.8, 0.7, 3.6, m, 0, 1.45, 0), box(0.8, 0.7, 3.6, m, 0, -1.45, 0), box(0.8, 2.2, 0.7, m, 0, 0, 1.45), box(0.8, 2.2, 0.7, m, 0, 0, -1.45));
  return g;
}

function tieBack(side: number, m: Mats) {
  const tie = new Group();
  tie.position.set(side * (POST - HALF), TIE_Y, 0);
  const near = POST - HALF;
  const far = near + FOLDS * BUNCH;
  const mid = -side * (near + far) / 2;
  const depth = STRIP * Math.sqrt(1 - (BUNCH / STRIP) ** 2) + 1;
  tie.add(
    box(far - near + 0.9, 1.1, depth, m.trim, mid, 0, 0),
    box(near, 0.6, 0.6, m.trim, (-side * near) / 2, 0, 0),
    box(1.3, 1.3, 1.3, m.trim, mid, -0.9, depth / 2 + 0.3),
    box(0.9, 2.6, 0.9, m.trim, mid, -2.9, depth / 2 + 0.3),
    box(1.1, 0.5, 1.1, m.heading, mid, -1.9, depth / 2 + 0.3),
  );
  tie.visible = false;
  return tie;
}

function curtain(side: number, m: Mats, parent: Group): Curtain {
  const root = new Group();
  root.position.set(side * HALF, 0, Z);
  const h = TOP - LOW;
  const folds: Fold[] = [];
  for (let i = 0; i < FOLDS; i++) {
    const hang = new Group();
    const leaf = new Group();
    leaf.add(
      box(STRIP, h, 0.5, m.velvet[i % 2], 0, -h / 2, 0),
      box(STRIP + 0.1, 1.6, 0.7, m.heading, 0, -0.8, 0),
      box(STRIP + 0.15, 1.1, 0.75, m.trim, 0, -h + 0.55, 0),
    );
    hang.add(leaf);
    const r = ring(m.ring);
    root.add(hang, r);
    folds.push({ hang, leaf, ring: r });
  }
  const tie = tieBack(side, m);
  root.add(tie);
  parent.add(root);
  return { side, folds, tie };
}

function lay(c: Curtain, e: number, sway: number, tie: number) {
  const s = SHUT + (BUNCH - SHUT) * e;
  const th = Math.acos(Math.min(1, s / STRIP));
  c.folds.forEach((f, i) => {
    const x = -c.side * (s * i + s / 2);
    f.hang.position.set(x, TOP, 0);
    f.ring.position.set(x, H - 0.1, 0);
    f.leaf.rotation.y = (i % 2 ? 1 : -1) * th;
    f.hang.rotation.z = -c.side * sway * (0.7 + (0.3 * i) / (FOLDS - 1));
  });
  c.tie.visible = tie > 0.01;
  c.tie.scale.x = Math.max(0.01, smooth(tie));
}

function stands(base: Group) {
  const wood = mat("#4a3326", 0.05);
  const dark = mat("#33241c", 0.05);
  const brass = mat("#b58c42", 0.1);
  const len = POST * 2 + 4;
  const low = 3.1;
  const high = H - 1.6;
  for (const s of [-1, 1]) {
    const x = s * POST;
    base.add(
      box(8, 1, 7, dark, x, 0.5, Z),
      box(5, 1.4, 4.4, wood, x, 1.7, Z),
      box(2.8, 0.7, 2.8, brass, x, 2.75, Z),
      box(2, high - low, 2, wood, x, (high + low) / 2, Z),
      box(2.6, 0.6, 2.6, brass, x, TIE_Y, Z),
      box(3.2, 3.2, 3.2, brass, x, H, Z),
      ...ball(brass, s * (POST + 3.6), H, Z, 3),
      box(1.2, 1.2, 1.2, brass, s * (POST + 5.6), H, Z),
    );
  }
  base.add(box(len, 2, 2, brass, 0, H, Z));
}

export function createRack() {
  const group = new Group();
  group.visible = false;
  const base = new Group();
  base.position.y = GROUND;
  group.add(base);
  stands(base);
  const m: Mats = {
    velvet: VELVET.map((c) => mat(c, 0.14)),
    heading: mat("#4e1532", 0.1),
    trim: mat("#c9a04a", 0.14),
    ring: mat("#d6b062", 0.14),
  };
  const curtains = [curtain(-1, m, base), curtain(1, m, base)];

  let open = 0;
  let hold = 0;
  let tie = 0;
  let sw = 0;
  let sv = 0;
  let last = 0;
  const queued: (() => void)[] = [];
  const flush = () => queued.splice(0).forEach((f) => f());

  return {
    group,
    swap(fn: () => void) {
      if (!group.visible) return fn();
      queued.push(fn);
    },
    update(dt: number, k: number) {
      group.visible = k > 0.004;
      if (!group.visible) {
        open = tie = sw = sv = last = 0;
        flush();
        return;
      }
      group.position.y = (1 - smooth(k)) ** 2 * 110;
      if (queued.length && ((open <= 0.001 && Math.abs(sw) < 0.025) || dt === 0)) {
        flush();
        hold = 0.35;
      }
      hold = dt === 0 ? 0 : Math.max(0, hold - dt);
      const target = queued.length || hold > 0 || k < 0.85 ? 0 : 1;
      if (dt === 0) {
        open = tie = target;
        sw = sv = 0;
      } else {
        if (target > open || tie < 0.05) open += clamp(target - open, -dt * 4.2, dt * 2.2);
        const tied = target === 1 && open >= 1 && Math.abs(sw) < 0.015 && Math.abs(sv) < 0.08;
        tie = clamp(tie + (tied ? dt * 3 : -dt * 10), 0, 1);
      }
      const e = smooth(open);
      if (dt > 0) {
        const drive = clamp((e - last) / dt, -7, 7) * 0.018;
        sv += ((drive - sw) * 38 - sv * 7.5) * dt;
        sw += sv * dt;
      }
      last = e;
      curtains.forEach((c) => lay(c, e, sw * (1 - tie), tie));
    },
  };
}

export type Rack = ReturnType<typeof createRack>;
