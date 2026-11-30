import { BoxGeometry, Group, InstancedMesh, Matrix4, MeshLambertMaterial, MeshPhongMaterial, type Material, type Texture } from "three";
import { blockTextures, rng } from "./textures";
import { megaSpruce, spruce } from "./trees";
import { createPlants } from "./plants";

export const B = 16;
export const GROUND = -16;

const hash = (x: number, z: number) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const smooth = (t: number) => t * t * (3 - 2 * t);
function noise(x: number, z: number) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const u = smooth(x - xi);
  const v = smooth(z - zi);
  const a = hash(xi, zi);
  const b = hash(xi + 1, zi);
  const c = hash(xi, zi + 1);
  const d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x: number, z: number) => noise(x, z) * 0.6 + noise(x * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, z * 4.3) * 0.1;

const Z_MIN = -56;
const Z_MAX = 14;
const halfWidth = (z: number) => Math.round(18 + (Z_MAX - z) * 0.9);
const inLake = (x: number, z: number) => ((x + 8) / 4.4) ** 2 + ((z + 1.5) / 3.1) ** 2 < 1;
const nearLake = (x: number, z: number) => ((x + 8) / 5.6) ** 2 + ((z + 1.5) / 4.2) ** 2 < 1;

function height(x: number, z: number) {
  if (inLake(x, z)) return -1;
  const d = Math.hypot(x, z * 1.1);
  if (d < 3.2) return 0;
  const ramp = Math.min(1, (d - 3.2) / 12);
  const roll = fbm(x * 0.11 + 3, z * 0.11 - 7);
  const far = Math.max(0, -z - 14) * 0.07 + (Math.abs(x) / 28) ** 2 * 4;
  const h = (roll - 0.42) * (2.2 + ramp * 4) + far * ramp;
  const v = nearLake(x, z) ? Math.min(0, Math.round(h)) : Math.max(0, Math.round(h * ramp + (d < 8 ? 0 : 0.2)));
  return lineClear(x, z, 0) ? Math.min(v, 0) : v;
}

export const groundHeight = (x: number, z: number) => height(x, z);
export const BOARD_AT = { x: -14, z: -3 };
export const LINE_AT = { x: 15, z: -6, face: -0.75, r: 10 };
const LINE_CAM = { x: LINE_AT.x + Math.sin(LINE_AT.face) * LINE_AT.r, z: LINE_AT.z + Math.cos(LINE_AT.face) * LINE_AT.r };
function lineClear(x: number, z: number, pad: number) {
  const dx = LINE_CAM.x - LINE_AT.x;
  const dz = LINE_CAM.z - LINE_AT.z;
  const t = Math.max(0, Math.min(1, ((x - LINE_AT.x) * dx + (z - LINE_AT.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - LINE_AT.x, z - LINE_AT.z) < 8.5 + pad || Math.hypot(x - LINE_AT.x - dx * t, z - LINE_AT.z - dz * t) < 5 + pad;
}
const nearBoard = (x: number, z: number) => Math.hypot(x - BOARD_AT.x, z - BOARD_AT.z) < 6 || lineClear(x, z, 1.5);
const wardrobeClear = (x: number, z: number) => z > 1 && z < 11 && Math.abs(x) < 6;

type Kind = "snow" | "dirt" | "stone" | "mossy" | "ice" | "log" | "leaves";

function materials(t: ReturnType<typeof blockTextures>): Record<Kind, Material | Material[]> {
  const lam = (map: Texture, extra = {}) => new MeshLambertMaterial({ map, ...extra });
  const box = (side: Material, top: Material, bottom: Material) => [side, side, top, bottom, side, side];
  const dirt = lam(t.dirt);
  const leaves = { alphaTest: 0.5 };
  return {
    snow: box(lam(t.snowSide), lam(t.snowTop), dirt),
    dirt,
    stone: lam(t.stone),
    mossy: lam(t.mossy),
    ice: new MeshPhongMaterial({ map: t.ice, shininess: 140, specular: 0xe4eeff, transparent: true, opacity: 0.9 }),
    log: box(lam(t.logSide), lam(t.logTop), lam(t.logTop)),
    leaves: box(lam(t.leaves, leaves), lam(t.leavesTop, leaves), lam(t.leaves, leaves)),
  };
}

const BOULDERS: [number, number, number, Kind][] = [
  [-5, -6, 1, "mossy"], [-6, -6, 2, "mossy"], [-5, -7, 1, "stone"], [9, -5, 1, "stone"], [9, -6, 2, "stone"], [10, -6, 1, "mossy"],
  [-13, 1, 1, "stone"], [-12, 2, 1, "mossy"],
];

export function buildTerrain(tex: ReturnType<typeof blockTextures>) {
  const cells = new Map<string, [Kind, number, number, number]>();
  const put = (k: Kind, x: number, y: number, z: number) => {
    const key = `${x},${y},${z}`;
    if (k === "leaves" && cells.has(key)) return;
    cells.set(key, [k, x, y, z]);
  };
  const hAt = (x: number, z: number) => (Math.abs(x) > halfWidth(z) || z < Z_MIN || z > Z_MAX ? -4 : height(x, z));
  const r = rng(42);
  const trees: [number, number, number][] = [];
  const spots: [number, number, number][] = [];
  for (let z = Z_MIN; z <= Z_MAX; z++) {
    const w = halfWidth(z);
    for (let x = -w; x <= w; x++) {
      const h = height(x, z);
      const low = Math.min(hAt(x + 1, z), hAt(x - 1, z), hAt(x, z + 1), hAt(x, z - 1));
      const steep = h - low >= 2;
      const top: Kind = inLake(x, z) ? "ice" : h - low >= 3 && r() < 0.5 ? "stone" : "snow";
      for (let y = Math.max(h - 4, Math.min(h, low + 1)); y <= h; y++) put(y === h ? top : h - y < 3 && !steep ? "dirt" : "stone", x, y, z);
      const d = Math.hypot(x, z);
      if (inLake(x, z) || d < 4) continue;
      if (top !== "ice" && d < 22 && r() < 0.11 && !nearBoard(x, z) && !wardrobeClear(x, z)) spots.push([x, h, z]);
      const open = d < 7 || z > 5 || (z > 1 && Math.abs(x) < 8) || (z > -44 && Math.abs(x) < 15 + z * -0.1) || nearLake(x, z) || nearBoard(x, z);
      const chance = open ? 0 : d < 18 ? 0.09 : z < -40 ? 0.025 : 0.05;
      if (r() < chance && !trees.some(([tx, tz, s]) => Math.abs(tx - x) < 3 + s && Math.abs(tz - z) < 3 + s)) {
        const mega = d > 14 && z < -6 && r() < 0.18;
        trees.push([x, z, mega ? 2 : 0]);
        (mega ? megaSpruce : spruce)(put, x, h, z, r);
      }
    }
  }
  for (const [x, z, n, k] of BOULDERS) for (let y = 1; y <= n; y++) put(k, x, height(x, z) + y, z);
  const mats = materials(tex);
  const geo = new BoxGeometry(B, B, B);
  const group = new Group();
  const m = new Matrix4();
  const byKind = new Map<Kind, number[]>();
  for (const [k, x, y, z] of cells.values()) {
    const list = byKind.get(k) ?? [];
    list.push(x, y, z);
    byKind.set(k, list);
  }
  for (const [kind, list] of byKind) {
    const n = list.length / 3;
    const mesh = new InstancedMesh(geo, mats[kind], n);
    for (let i = 0; i < n; i++) mesh.setMatrixAt(i, m.makeTranslation(list[i * 3] * B, GROUND - B / 2 + list[i * 3 + 1] * B, list[i * 3 + 2] * B));
    mesh.castShadow = kind !== "ice";
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.add(createPlants(spots.filter(([x, h, z]) => !cells.has(`${x},${h + 1},${z}`)), r, tex.fern));
  return group;
}
