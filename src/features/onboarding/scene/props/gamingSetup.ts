import { Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, PointLight, Vector3 } from "three";
import { createKit, type Kit } from "./gamingKit";
import { createGameScreen } from "./gamingScreen";
import { PAL, SCREEN_GLOW } from "./palette";
import { rbox } from "./gamingShapes";
import { buildDesk, buildRug, DESK_Y } from "./gamingDesk";
import { buildChair } from "./gamingChair";
import { buildTower } from "./gamingTower";
import { buildBlock, buildController, buildHeadset, buildMug, buildPlant } from "./gamingGear";
import type { Setup } from "./setup";

const MON_Z = -24;
const SCREEN_W = 54;

function monitor(kit: Kit, g: Group, w: number, h: number, cy: number) {
  const m = kit.group(g, 0, 0, MON_Z);
  const metal = kit.solid(PAL.metalDark);
  const shell = kit.solid(PAL.slate);
  rbox(m, metal, 18, 0.7, 9, 0, DESK_Y, -1.5, 0.35);
  rbox(m, metal, 4, cy - DESK_Y - 2, 1.6, 0, DESK_Y, -3.6, 0.4);
  rbox(m, shell, 14, 10, 2.6, 0, cy - 6, -2.6, 1);
  const bottom = cy - h / 2;
  rbox(m, shell, w + 1.6, h + 2.6, 2, 0, bottom - 1.8, -1.2, 0.5);
  rbox(m, kit.solid(PAL.slateDark), w + 1.2, h + 2.2, 0.6, 0, bottom - 1.5, -0.1, 0.25);
  const mat = new MeshBasicMaterial({ toneMapped: false, color: new Color(1, 1, 1).multiplyScalar(SCREEN_GLOW) });
  return { m, mat };
}

export function createGamingSetup(): Setup {
  const kit = createKit();
  const group = new Group();
  buildRug(kit, group);
  buildDesk(kit, group);
  buildChair(kit, group, 16);
  buildTower(kit, group, -38, DESK_Y, -24);
  buildHeadset(kit, group, 37, DESK_Y, -24);
  buildMug(kit, group, 33, DESK_Y, -5);
  buildController(kit, group, -30, DESK_Y + 0.3, -4);
  buildBlock(kit, group, 38, DESK_Y, -13, 4, 0.5);
  buildPlant(kit, group, -59, 0, -16);

  const game = createGameScreen();
  game.texture.anisotropy = 4;
  const w = SCREEN_W;
  const h = w / game.aspect;
  const cy = DESK_Y + 10 + h / 2;
  const { m, mat } = monitor(kit, group, w, h, cy);
  mat.map = game.texture;
  const face = new Mesh(new PlaneGeometry(w, h), mat);
  face.position.set(0, cy, 0.25);
  m.add(face);

  const spill = new PointLight(PAL.cool, 90, 60, 2);
  spill.position.set(0, cy - 4, MON_Z + 14);
  group.add(spill);

  return {
    group,
    seat: new Vector3(0, 11, 16),
    screen: { center: new Vector3(0, cy, MON_Z + 0.25), width: w, height: h },
    focus: new Vector3(0, cy - 6, -18),
    update(_dt, t) {
      kit.update(t);
      game.update(t);
    },
  };
}
