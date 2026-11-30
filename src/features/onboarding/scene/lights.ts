import { CircleGeometry, Color, Fog, HemisphereLight, Mesh, MeshLambertMaterial, SpotLight, Vector3, type Scene } from "three";
import { damp, damp1 } from "./camera";

function spot(color: string, power: number, shadow: boolean) {
  const l = new SpotLight(color, power, 0, 0.5, 0.9, 0);
  l.castShadow = shadow;
  if (shadow) {
    l.shadow.mapSize.set(2048, 2048);
    l.shadow.bias = -0.00025;
    l.shadow.normalBias = 0.4;
    l.shadow.camera.near = 20;
    l.shadow.camera.far = 2500;
  }
  return l;
}

const tmp = new Vector3();

export function createLights(scene: Scene) {
  const hemi = new HemisphereLight("#c9c6dc", "#1c1719", 1.8);
  const key = spot("#fff0dc", 4.6, true);
  const rim = spot("#9db6ff", 5.5, false);
  const fill = spot("#ffd7b4", 0.9, false);
  const floor = new Mesh(new CircleGeometry(3000, 64), new MeshLambertMaterial({ color: "#24222c" }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.05;
  floor.receiveShadow = true;
  const fog = new Fog(new Color("#000000"), 400, 1200);
  scene.fog = fog;
  scene.add(hemi, key, key.target, rim, rim.target, fill, fill.target, floor);

  const aimAt = (l: SpotLight, anchor: Vector3, r: number, dx: number, dy: number, dz: number, spread: number) => {
    l.position.set(anchor.x + dx * r, anchor.y + dy * r, anchor.z + dz * r);
    l.target.position.set(anchor.x, anchor.y - r * 0.25, anchor.z);
    l.angle = Math.min(1.2, Math.atan((r * spread) / l.position.distanceTo(l.target.position)));
  };

  const at = new Vector3();
  const vAt = new Vector3();
  const radius = { v: 60, s: 0 };
  let level = 1;
  let moving = false;
  let first = true;
  const base = [key.intensity, rim.intensity, fill.intensity];

  return {
    update(goal: Vector3, goalR: number, view: Vector3, viewR: number, cam: Vector3, dt: number) {
      if (first || dt >= 0.5) {
        first = false;
        at.copy(goal);
        radius.v = goalR;
        vAt.set(0, 0, 0);
      }
      if (at.distanceTo(goal) > Math.max(goalR, radius.v) * 1.5) moving = true;
      if (moving) {
        level = Math.max(0, level - dt / 0.3);
        if (level === 0) {
          at.copy(goal);
          radius.v = goalR;
          vAt.set(0, 0, 0);
          moving = false;
        }
      } else {
        level = Math.min(1, level + dt / 0.7);
        damp(at, vAt, goal, 0.5, dt);
        damp1(radius, goalR, 0.5, dt);
      }
      const k = level * level * (3 - 2 * level);
      [key, rim, fill].forEach((l, i) => (l.intensity = base[i] * k));
      const r = radius.v;
      aimAt(key, at, r, -1.3, 2.6, 1.9, 1.55);
      aimAt(rim, at, r, 1.9, 1.6, -2.3, 1.1);
      aimAt(fill, at, r, 1.6, 0.4, 2.4, 1.3);
      const d = tmp.copy(cam).sub(view).length();
      fog.near = d + viewR * 0.4;
      fog.far = d + viewR * 3.2;
    },
    dispose() {
      floor.geometry.dispose();
      floor.material.dispose();
      key.dispose();
      rim.dispose();
      fill.dispose();
    },
  };
}
