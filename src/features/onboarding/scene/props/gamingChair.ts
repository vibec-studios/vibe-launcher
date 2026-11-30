import type { Group } from "three";
import type { Kit } from "./gamingKit";
import { PAL } from "./palette";
import { cyl, rbox } from "./gamingShapes";

const PANEL = "#5a627a";
const BODY = "#474e63";

export function buildChair(kit: Kit, g: Group, z: number) {
  const c = kit.group(g, 0, 0, z);
  const dark = kit.solid(PAL.slateDark);
  const metal = kit.solid(PAL.metalDark);
  const fabric = kit.solid(BODY);
  const panel = kit.solid(PANEL);

  for (let i = 0; i < 5; i++) {
    const s = kit.group(c, 0, 0, 0, (i / 5) * Math.PI * 2);
    rbox(s, dark, 1.8, 1.3, 9.5, 0, 1.4, -4.6, 0.4);
    cyl(s, metal, 0.9, 0.9, 1.4, 0, 0, -8.8, 8);
  }
  cyl(c, metal, 1.2, 1.4, 6, 0, 2.4, 0, 10);
  rbox(c, dark, 9, 1, 9, 0, 8, 0, 0.3);

  rbox(c, fabric, 19, 3, 15, 0, 8.8, -1.5, 1.1);
  rbox(c, panel, 12, 0.6, 11, 0, 11.4, -2.2, 0.3);
  for (const x of [-1, 1]) {
    cyl(c, metal, 0.6, 0.6, 7, x * 11, 9, 1.5, 6);
    rbox(c, dark, 3, 1.2, 9, x * 11, 16, 0.5, 0.5);
  }

  const back = kit.group(c, 0, 11.4, 5);
  back.rotation.x = 0.12;
  rbox(back, fabric, 18, 18, 3.4, 0, 0, 0, 1.3);
  rbox(back, panel, 10, 12.5, 0.6, 0, 3, -1.8, 0.3);
  for (const x of [-1, 1]) rbox(back, fabric, 3, 13, 4.6, x * 8.4, 1.5, -0.6, 1);
}
