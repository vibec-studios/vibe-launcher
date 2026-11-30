import { Color, Group, MeshBasicMaterial, PointLight, Vector3, type Object3D } from "three";
import { createKit, type Kit } from "./gamingKit";
import { PAL, SCREEN_GLOW } from "./palette";
import { makeScreen, type Painter, type Screen } from "./devScreen";
import { editor, serverConsole } from "./devApps";
import { modList, perf } from "./devApps2";
import { blockPreview, worldMap } from "./devApps3";
import { beam, cyl } from "./devParts";
import { DESK_D, DESK_W, DESK_Y, chair, desk, deskTop, lamp, mug, plant, tower } from "./devFurniture";
import type { Setup } from "./setup";

const BW = 34;
const BH = 19.5;
const TW = 32;
const TH = 18;
const Z0 = -30;
const POLE_Z = -38;
const LOW_Y = DESK_Y + 17;
const TOP_Y = LOW_Y + BH / 2 + TH / 2 + 2;
const WRAP = 0.36;
const TILT = 0.08;

type Slot = { w: number; h: number; x: number; y: number; z: number; ry: number; rx: number };

function row(w: number, h: number, y: number, z: number, rx: number): Slot[] {
  const gap = 1.6;
  const off = w / 2 + gap / 2 + (Math.cos(WRAP) * w) / 2;
  const fwd = (Math.sin(WRAP) * w) / 2;
  return [
    { w, h, x: -off, y, z: z + fwd, ry: WRAP, rx },
    { w, h, x: 0, y, z, ry: 0, rx },
    { w, h, x: off, y, z: z + fwd, ry: -WRAP, rx },
  ];
}

function monitor(kit: Kit, parent: Object3D, s: Slot, paint: Painter, phase: number, glow: Color) {
  const g = new Group();
  g.position.set(s.x, s.y, s.z);
  g.rotation.set(s.rx, s.ry, 0, "YXZ");
  parent.add(g);
  const shell = kit.solid(PAL.slateDark);
  kit.box(g, shell, s.w + 1.2, s.h + 1.2, 1, 0, -(s.h + 1.2) / 2, -0.5);
  kit.box(g, kit.solid(PAL.slate), s.w - 4, s.h - 4, 1.2, 0, -(s.h - 4) / 2, -1.6);
  kit.box(g, kit.solid(PAL.metalDark), 5, 5, 1.2, 0, -2.5, -2.6);
  kit.box(g, kit.solid(PAL.slateLight), s.w + 1.2, 0.3, 0.2, 0, -(s.h + 1.2) / 2, 0.02);
  const scr = makeScreen(Math.round(s.w * 7.5), Math.round(s.h * 7.5), paint, 12, phase);
  const mat = new MeshBasicMaterial({ map: scr.texture, toneMapped: false, color: glow });
  kit.plane(g, mat, s.w, s.h, 0, 0, 0.05);
  const back = new Vector3(0, 0, -3.2).applyEuler(g.rotation).add(g.position);
  return { scr, back };
}

function mount(kit: Kit, g: Object3D, backs: Vector3[]) {
  const metal = kit.solid(PAL.metalDark);
  const top = Math.max(...backs.map((b) => b.y)) + 2;
  kit.box(g, metal, 6, 1.6, 6, 0, DESK_Y, POLE_Z);
  kit.box(g, metal, 4, 4, 1.4, 0, DESK_Y - 4, -DESK_D + 0.2);
  cyl(g, kit.solid(PAL.metal), 1.4, 1.4, top - DESK_Y, 0, DESK_Y, POLE_Z, 10);
  for (const b of backs) {
    const hub = new Vector3(0, b.y, POLE_Z);
    const elbow = new Vector3(b.x * 0.55, b.y, (POLE_Z + b.z) / 2 - 2);
    beam(g, metal, hub, elbow, 1.4, 1.2);
    beam(g, metal, elbow, b, 1.4, 1.2);
    cyl(g, kit.solid(PAL.slateLight), 1, 1, 1.6, elbow.x, elbow.y - 0.8, elbow.z, 8);
  }
}

export function createDevSetup(): Setup {
  const kit = createKit();
  const group = new Group();
  desk(kit, group);
  deskTop(kit, group);
  mug(kit, group, 33, -7);
  plant(kit, group, -52, -11);
  lamp(kit, group, 54, -12);
  tower(kit, group, DESK_W / 2 + 10, -DESK_D / 2);
  chair(kit, group, 0, 16);
  const glow = new Color(SCREEN_GLOW, SCREEN_GLOW, SCREEN_GLOW);
  const low = row(BW, BH, LOW_Y, Z0, 0);
  const high = row(TW, TH, TOP_Y, Z0 - 1, TILT);
  const apps: [Slot, Painter, number][] = [
    [low[0], serverConsole(), 0.3],
    [low[1], editor(), 0],
    [low[2], perf(), 0.6],
    [high[0], modList(), 0.9],
    [high[1], worldMap(), 0.2],
    [high[2], blockPreview(), 0.5],
  ];
  const built = apps.map(([s, p, ph]) => monitor(kit, group, s, p, ph, glow));
  mount(kit, group, built.map((b) => b.back));
  const spill = new PointLight(PAL.cool, 140, 70, 1.6);
  spill.position.set(0, LOW_Y - 4, Z0 + 14);
  group.add(spill);
  const screens: Screen[] = built.map((b) => b.scr);
  return {
    group,
    seat: new Vector3(0, 11, 16),
    screen: { center: new Vector3(0, LOW_Y, Z0 + 0.05), width: BW, height: BH },
    focus: new Vector3(0, (LOW_Y + TOP_Y) / 2 - 2, -26),
    update(dt, t) {
      kit.update(t);
      for (const s of screens) s.tick(dt);
    },
  };
}
