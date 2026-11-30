import { Group, PointLight, Vector3, type Object3D } from "three";
import type { Kit } from "./gamingKit";
import { PAL } from "./palette";
import { beam, cyl, slab } from "./devParts";

export const DESK_Y = 19;
export const DESK_W = 120;
export const DESK_D = 42;

const TOP = 1.6;
const CHAIR = "#5a5675";
const SHELL = "#4a4f5e";

export function desk(kit: Kit, g: Object3D) {
  const wood = kit.solid(PAL.wood);
  const edge = kit.solid(PAL.woodDark);
  const frame = kit.solid(PAL.metalDark);
  kit.box(g, wood, DESK_W, TOP, DESK_D, 0, DESK_Y - TOP, -DESK_D / 2);
  kit.box(g, edge, DESK_W, 0.5, 0.4, 0, DESK_Y - TOP, 0);
  for (const s of [-1, 1]) {
    const x = s * (DESK_W / 2 - 6);
    kit.box(g, frame, 3, 1.2, DESK_D - 4, x, 0, -DESK_D / 2);
    kit.box(g, frame, 3, DESK_Y - TOP - 2.2, 4, x, 1.2, -DESK_D / 2);
    kit.box(g, frame, 3, 1, DESK_D - 8, x, DESK_Y - TOP - 1, -DESK_D / 2);
  }
  kit.box(g, frame, DESK_W - 12, 1.2, 1.2, 0, DESK_Y - TOP - 1.2, -DESK_D + 6);
}

export function deskTop(kit: Kit, g: Object3D) {
  kit.box(g, kit.solid(PAL.slateDark), 56, 0.25, 20, 2, DESK_Y, -10);
  const kb = kit.group(g, -2, DESK_Y + 0.25, -9);
  kit.box(kb, kit.solid(PAL.slate), 28, 1, 8.5, 0, 0, 0);
  for (let r = 0; r < 4; r++) kit.box(kb, kit.solid(PAL.slateLight), 25.5 - (r === 3 ? 8 : 0), 0.35, 1.4, 0, 1, -3 + r * 1.95);
  const mouse = kit.group(g, 22, DESK_Y + 0.25, -9);
  kit.box(mouse, kit.solid(PAL.slateLight), 2.6, 1, 4, 0, 0, 0);
  kit.box(mouse, kit.solid(PAL.slate), 0.4, 0.3, 1.4, 0, 1, -1.1);
}

export function mug(kit: Kit, g: Object3D, x: number, z: number) {
  const m = kit.group(g, x, DESK_Y, z);
  cyl(m, kit.solid(PAL.paper), 1.9, 1.7, 4.2, 0, 0, 0, 10);
  cyl(m, kit.solid("#3b2a20"), 1.6, 1.6, 0.2, 0, 3.9, 0, 10);
  kit.box(m, kit.solid(PAL.paperShade), 0.8, 2.4, 1.4, 2.1, 0.8, 0);
}

export function plant(kit: Kit, g: Object3D, x: number, z: number) {
  const p = kit.group(g, x, DESK_Y, z);
  cyl(p, kit.solid(PAL.clay), 3.6, 2.8, 5.5, 0, 0, 0, 8);
  cyl(p, kit.solid("#3b2a20"), 3.3, 3.3, 0.3, 0, 5.3, 0, 8);
  const leaf = [kit.solid(PAL.plant), kit.solid(PAL.plantDark)];
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + 0.3;
    const len = 6 + (k % 3) * 2;
    const tilt = 0.25 + (k % 3) * 0.18;
    const l = slab(p, leaf[k % 2], 1.6, len, 0.4, Math.cos(a) * 1.2, 5.4, Math.sin(a) * 1.2, 0, -a + Math.PI / 2, 0);
    l.geometry.translate(0, len / 2, 0);
    l.rotation.set(tilt, Math.PI / 2 - a, 0, "YXZ");
  }
}

export function lamp(kit: Kit, g: Object3D, x: number, z: number) {
  const l = kit.group(g, x, DESK_Y, z);
  const metal = kit.solid(PAL.metalDark);
  cyl(l, metal, 3, 3.4, 0.9, 0, 0, 0, 10);
  const a = new Vector3(0, 0.9, 0);
  const b = new Vector3(1, 10, -2);
  const c = new Vector3(-5, 13, 1);
  beam(l, metal, a, b, 0.9);
  beam(l, metal, b, c, 0.9);
  const head = new Group();
  head.position.copy(c);
  head.rotation.set(0.35, -1.2, 0, "YXZ");
  l.add(head);
  cyl(head, kit.solid(PAL.slateLight), 1.2, 3.2, 3.2, 0, -3, 0, 10);
  cyl(head, kit.glow(PAL.warm), 2.8, 2.8, 0.2, 0, -3.1, 0, 10);
  const light = new PointLight(PAL.warm, 120, 50, 1.6);
  light.position.set(c.x, c.y - 5, c.z);
  l.add(light);
}

export function tower(kit: Kit, g: Object3D, x: number, z: number) {
  const t = kit.group(g, x, 0, z);
  const w = 13;
  const h = 32;
  const d = 30;
  kit.box(t, kit.solid(PAL.slateLight), w, h, d, 0, 0.8, 0);
  kit.box(t, kit.solid(PAL.metalDark), w - 1, 0.8, d - 2, 0, 0, 0);
  kit.box(t, kit.solid(PAL.slate), w - 1.6, h - 1.6, 0.4, 0, 1.6, d / 2);
  for (let k = 0; k < 7; k++) kit.box(t, kit.solid(PAL.slateDark), w - 4.4, 0.3, 0.2, 0, 6 + k * 2.6, d / 2 + 0.3);
  kit.box(t, kit.glow(PAL.brandSoft), 0.4, h - 6, 0.2, -w / 2 + 1.2, 3.8, d / 2 + 0.35);
  kit.box(t, kit.glow(PAL.brandSoft), 0.9, 0.9, 0.2, w / 2 - 2, h - 2.4, d / 2 + 0.35);
}

export function chair(kit: Kit, g: Object3D, x: number, z: number) {
  const c = kit.group(g, x, 0, z);
  const metal = kit.solid(PAL.metalDark);
  const fabric = kit.solid(CHAIR);
  const trim = kit.solid(SHELL);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3;
    const tip = new Vector3(Math.cos(a) * 9, 1.4, Math.sin(a) * 9);
    beam(c, metal, new Vector3(0, 2, 0), tip, 1.6, 1);
    cyl(c, trim, 0.9, 0.9, 1.2, tip.x, 0, tip.z, 6);
  }
  cyl(c, metal, 1.6, 1.6, 2, 0, 1.4, 0, 8);
  cyl(c, kit.solid(PAL.metal), 0.8, 0.8, 5, 0, 3.4, 0, 8);
  kit.box(c, metal, 10, 1, 10, 0, 8, 0);
  kit.box(c, trim, 19, 1.2, 18, 0, 8.6, 0);
  kit.box(c, fabric, 18, 2, 17, 0, 9.4, -0.3);
  for (const s of [-1, 1]) {
    kit.box(c, metal, 1.2, 6, 1.2, s * 10.4, 9, 2.5);
    kit.box(c, trim, 2.4, 1, 9, s * 10.4, 15, 1);
  }
  kit.box(c, metal, 3, 1.2, 5, 0, 8.6, 9);
  const back = new Group();
  back.position.set(0, 11, 10);
  back.rotation.x = -0.12;
  c.add(back);
  kit.box(back, metal, 2.4, 6, 1.2, 0, 0, 0.6);
  kit.box(back, trim, 17.4, 21, 2.6, 0, 4, 0.6);
  kit.box(back, fabric, 16, 19.4, 1.2, 0, 4.8, -0.9);
  kit.box(back, fabric, 10, 5, 2.4, 0, 27, 0);
  kit.box(back, trim, 2, 2.4, 1.2, 0, 24.8, 0.6);
}
