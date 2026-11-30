import { BoxGeometry, Mesh, TorusGeometry, type Group } from "three";
import { hash, pixelTexture, type Kit } from "./gamingKit";
import { PAL } from "./palette";
import { cyl, rbox, textured } from "./gamingShapes";

const GRASS = "#6f9a4e";
const GRASS_DARK = "#5d8742";
const DIRT = "#7b5a40";
const DIRT_DARK = "#684a34";
const POT = "#8e5b45";

export function buildHeadset(kit: Kit, g: Group, x: number, y: number, z: number) {
  const s = kit.group(g, x, y, z, -0.35);
  const metal = kit.solid(PAL.metalDark);
  cyl(s, kit.solid(PAL.wood), 3.6, 3.8, 1, 0, 0, 0, 12);
  cyl(s, metal, 0.5, 0.5, 15, 0, 1, 0, 6);
  rbox(s, metal, 4, 0.8, 1.6, 0, 15.6, 0, 0.3);
  const band = new Mesh(new TorusGeometry(5, 0.7, 5, 12, Math.PI), kit.solid(PAL.metal));
  band.position.set(0, 12.1, 0);
  band.castShadow = true;
  s.add(band);
  for (const sx of [-1, 1]) {
    rbox(s, kit.solid(PAL.slateLight), 2.2, 5.6, 4.6, sx * 5, 8.4, 0, 1);
    rbox(s, kit.solid(PAL.fabric), 0.8, 4.6, 3.8, sx * 3.7, 8.9, 0, 0.35);
  }
}

export function buildMug(kit: Kit, g: Group, x: number, y: number, z: number) {
  const m = kit.group(g, x, y, z, 0.6);
  cyl(m, kit.solid(PAL.paperShade), 2, 1.8, 4.6, 0, 0, 0, 12);
  cyl(m, kit.solid(PAL.woodDark), 1.6, 1.6, 0.1, 0, 4.4, 0, 12);
  const handle = new Mesh(new TorusGeometry(1.2, 0.35, 4, 8), kit.solid(PAL.paperShade));
  handle.position.set(2, 2.3, 0);
  m.add(handle);
}

export function buildController(kit: Kit, g: Group, x: number, y: number, z: number) {
  const c = kit.group(g, x, y, z, 0.45);
  const body = kit.solid(PAL.slateLight);
  rbox(c, body, 7.4, 1.4, 3.4, 0, 0, 0, 0.6);
  for (const sx of [-1, 1]) rbox(c, body, 2.8, 1.4, 3.4, sx * 2.8, 0, 1.6, 0.9);
  for (const sx of [-1, 1]) cyl(c, kit.solid(PAL.slateDark), 0.6, 0.6, 0.6, sx * 1.5, 1.3, 0.6, 8);
  for (const [bx, bz] of [[2.6, -0.6], [3.2, -0.1], [2.0, -0.1]]) cyl(c, kit.solid(PAL.metal), 0.3, 0.3, 0.4, bx, 1.3, bz, 6);
}

export function buildPlant(kit: Kit, g: Group, x: number, y: number, z: number) {
  const p = kit.group(g, x, y, z);
  cyl(p, kit.solid(POT), 4.6, 3.6, 8, 0, 0, 0, 10);
  cyl(p, kit.solid(PAL.woodDark), 4.2, 4.2, 0.2, 0, 7.8, 0, 10);
  const blades = [
    [0, 0, 22, 0.05, 0],
    [-1.8, 0.8, 17, -0.22, 0.4],
    [1.9, -0.6, 19, 0.2, -0.3],
    [0.8, 1.9, 14, 0.1, 1.2],
    [-1.2, -1.8, 15, -0.12, 2.2],
  ];
  blades.forEach(([bx, bz, h, tilt, ry], i) => {
    const b = kit.group(p, bx, 7.5, bz, ry);
    b.rotation.z = tilt;
    rbox(b, kit.solid(i % 2 ? PAL.plantDark : PAL.plant), 1.8, h, 0.8, 0, 0, 0, 0.35);
  });
}

function blockFace(top: boolean) {
  return pixelTexture(8, 8, (g) => {
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        const v = hash(x * 3.1 + y * 17.7 + (top ? 5 : 0));
        const grass = top || y < 2 || (y === 2 && v > 0.5);
        g.fillStyle = grass ? (v > 0.6 ? GRASS_DARK : GRASS) : v > 0.7 ? DIRT_DARK : DIRT;
        g.fillRect(x, y, 1, 1);
      }
  });
}

export function buildBlock(kit: Kit, g: Group, x: number, y: number, z: number, size: number, ry: number) {
  const side = textured(blockFace(false));
  const top = textured(blockFace(true));
  const bottom = kit.solid(DIRT);
  const m = new Mesh(new BoxGeometry(size, size, size), [side, side, top, bottom, side, side]);
  m.position.set(x, y + size / 2, z);
  m.rotation.y = ry;
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}
