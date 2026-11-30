import { Mesh, MeshLambertMaterial, PlaneGeometry, type Group } from "three";
import { hash, pixelTexture, type Kit } from "./gamingKit";
import { PAL } from "./palette";
import { cyl, rbox, textured } from "./gamingShapes";

export const DESK_Y = 19;
export const DESK_W = 100;
export const DESK_D = 36;

const KEY = "#454b5b";
const KEY_MOD = "#373c49";
const RUG = "#3a3546";
const RUG_EDGE = "#2c2836";

function woodTexture() {
  return pixelTexture(96, 36, (g) => {
    g.fillStyle = PAL.woodLight;
    g.fillRect(0, 0, 96, 36);
    for (let y = 0; y < 36; y++) {
      for (let x = 0; x < 96; x += 4) {
        const v = hash(x * 13 + y * 7);
        if (v > 0.82) {
          g.fillStyle = v > 0.94 ? PAL.wood : "#715842";
          g.fillRect(x + Math.floor(v * 3), y, 3 + Math.floor(v * 6), 1);
        }
      }
      if (y % 9 === 8) {
        g.fillStyle = "#6a523f";
        g.fillRect(0, y, 96, 1);
      }
    }
  });
}

function keysTexture() {
  const rows = [
    Array(15).fill(1),
    [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
    [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3],
    [3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3],
    [2, 2, 7, 2, 2],
  ];
  return pixelTexture(61, 21, (g) => {
    g.fillStyle = PAL.slateDark;
    g.fillRect(0, 0, 61, 21);
    rows.forEach((row, r) => {
      let x = 1;
      row.forEach((u, i) => {
        g.fillStyle = r === 0 && i === 0 ? PAL.brandSoft : u > 1 ? KEY_MOD : KEY;
        g.fillRect(x, 1 + r * 4, u * 4 - 1, 3);
        x += u * 4;
      });
    });
  });
}

function topPlane(parent: Group, mat: MeshLambertMaterial, w: number, d: number, x: number, y: number, z: number) {
  const m = new Mesh(new PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function buildDesk(kit: Kit, g: Group) {
  const wood = textured(woodTexture());
  const frame = kit.solid(PAL.slateDark);
  rbox(g, wood, DESK_W, 2.2, DESK_D, 0, DESK_Y - 2.2, -DESK_D / 2, 0.5);
  for (const x of [-DESK_W / 2 + 6, DESK_W / 2 - 6]) {
    rbox(g, frame, 3, DESK_Y - 2.2, 4, x, 0, -DESK_D / 2, 0.4);
    rbox(g, frame, 3, 1.4, DESK_D - 6, x, 0, -DESK_D / 2, 0.4);
    rbox(g, frame, 2, 1.6, DESK_D - 8, x, DESK_Y - 3.8, -DESK_D / 2, 0.3);
  }
  rbox(g, frame, DESK_W - 14, 1.4, 1.6, 0, DESK_Y - 3.6, -DESK_D + 4, 0.3);

  const mat = kit.solid(PAL.fabric);
  rbox(g, mat, 62, 0.3, 22, 2, DESK_Y, -10, 0.12);
  const kb = kit.group(g, -5, DESK_Y + 0.3, -8);
  rbox(kb, kit.solid(PAL.slate), 31, 1.4, 10, 0, 0, 0, 0.35);
  topPlane(kb, textured(keysTexture()), 30, 9.4, 0, 1.42, 0);
  const mouse = kit.group(g, 18, DESK_Y + 0.3, -8, -0.1);
  rbox(mouse, kit.solid(PAL.slateLight), 3.4, 1.4, 5.4, 0, 0, 0, 0.6);
  rbox(mouse, kit.solid(PAL.slateDark), 0.5, 0.4, 1.4, 0, 1.2, -1.4, 0.15);
}

export function buildRug(kit: Kit, g: Group) {
  const rug = kit.group(g, 0, 0, 2);
  const edge = cyl(rug, kit.solid(RUG_EDGE), 44, 44, 0.4, 0, 0, 0, 40);
  edge.scale.set(1.25, 1, 0.82);
  const top = cyl(rug, kit.solid(RUG), 41, 41, 0.5, 0, 0, 0, 40);
  top.scale.set(1.25, 1, 0.82);
  edge.castShadow = top.castShadow = false;
}
