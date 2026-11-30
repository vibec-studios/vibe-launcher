import { Color, Mesh, MeshBasicMaterial, PointLight, TorusGeometry, type Group } from "three";
import type { Kit } from "./gamingKit";
import { PAL, SCREEN_GLOW } from "./palette";
import { rbox } from "./gamingShapes";

const L = 20;
const H = 25;
const T = 11;
const CASE = "#3d4250";
const INNER = "#171a22";

export function buildTower(kit: Kit, g: Group, x: number, y: number, z: number) {
  const t = kit.group(g, x, y, z);
  const shell = kit.solid(CASE);
  const inner = kit.solid(INNER);
  const back = -T / 2;

  rbox(t, shell, L, H, 1.2, 0, 0, back + 0.6, 0.4);
  rbox(t, shell, L, 1.4, T, 0, H - 1.4, 0, 0.4);
  rbox(t, shell, L, 1.6, T, 0, 0, 0, 0.4);
  rbox(t, shell, 1.4, H, T, -L / 2 + 0.7, 0, 0, 0.45);
  rbox(t, kit.solid(PAL.slate), 1.4, H, T, L / 2 - 0.7, 0, 0, 0.45);
  for (let i = 0; i < 6; i++) rbox(t, inner, 0.2, 0.5, T - 4, L / 2 + 0.02, 6 + i * 2.4, 0, 0.1).castShadow = false;

  rbox(t, inner, L - 2.6, H - 3, 0.4, 0, 1.6, back + 1.3, 0.1);
  rbox(t, kit.solid(PAL.slate), 12, 15, 0.5, -1.6, 7, back + 1.6, 0.1);
  rbox(t, kit.solid(PAL.metalDark), 4.6, 4.6, 2.2, -2.6, 13.4, back + 2.6, 0.6);
  rbox(t, kit.solid(PAL.slateLight), 13, 2.6, 5.2, -0.8, 7.6, back + 4.6, 0.4);
  rbox(t, kit.solid(PAL.slateDark), 13.2, 0.6, 5.4, -0.8, 7.2, back + 4.6, 0.2);
  rbox(t, kit.solid(PAL.slate), L - 2.8, 4.2, T - 2.4, 0, 1.6, 0, 0.3);
  rbox(t, kit.solid(PAL.metalDark), 2.6, 9, 3, L / 2 - 3, 6, back + 3, 0.4);

  const accent = new MeshBasicMaterial({ color: new Color(PAL.brand).multiplyScalar(SCREEN_GLOW * 0.9), toneMapped: false });
  const ring = new Mesh(new TorusGeometry(1.7, 0.28, 4, 20), accent);
  ring.position.set(-2.6, 15.7, back + 4.85);
  t.add(ring);
  const strip = rbox(t, accent, L - 3.4, 0.35, 0.35, 0, H - 2.1, T / 2 - 1.4, 0.1);
  strip.castShadow = false;

  const glass = new MeshBasicMaterial({ color: "#9aa6c8", transparent: true, opacity: 0.06, depthWrite: false });
  const pane = rbox(t, glass, L - 2.6, H - 3, 0.3, 0, 1.5, T / 2 - 0.2, 0.1);
  pane.castShadow = pane.receiveShadow = false;

  const glow = new PointLight(PAL.brand, 120, 30, 2);
  glow.position.set(0, H * 0.6, 0.5);
  t.add(glow);
  return t;
}
