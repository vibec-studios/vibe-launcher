import { Box3, BoxGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Vector3, type Texture } from "three";
import { loadImage, skinTexture } from "@/features/home/lobby/skins";
import { PAL } from "./props/palette";
import { questionSkin } from "./qskin";

const NAMES = ["MHF_Alex", "Notch", "jeb_", "Dinnerbone", "MHF_Steve", "Grumm", "Herobrine"];
const SIZE = 8;
const GAP = 4.5;

function headGeometry(size: number, u: number, v: number) {
  const g = new BoxGeometry(size, size, size);
  const f = (x1: number, y1: number, x2: number, y2: number) => [x1 / 64, 1 - y1 / 64, x2 / 64, 1 - y1 / 64, x1 / 64, 1 - y2 / 64, x2 / 64, 1 - y2 / 64];
  g.attributes.uv.array.set([
    ...f(u + 16, v + 8, u + 24, v + 16),
    ...f(u, v + 8, u + 8, v + 16),
    ...f(u + 8, v, u + 16, v + 8),
    ...f(u + 16, v + 8, u + 24, v),
    ...f(u + 8, v + 8, u + 16, v + 16),
    ...f(u + 24, v + 8, u + 32, v + 16),
  ]);
  return g;
}

const lit = (map: Texture, double = false) =>
  new MeshLambertMaterial({ map, alphaTest: 0.5, side: double ? DoubleSide : undefined, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.22 });

const backOut = (x: number) => {
  const k = x - 1;
  return 1 + 2.2 * k * k * k + 1.2 * k * k;
};

type Head = { root: Group; inner: MeshLambertMaterial; outer: MeshLambertMaterial; base: Vector3; seed: number; k: number };

export function createHeads() {
  const group = new Group();
  const dot = new MeshBasicMaterial({ color: PAL.ok, toneMapped: false });
  const ring = new MeshBasicMaterial({ color: "#0c0d12" });
  const list: Head[] = NAMES.map((name, i) => {
    const tex = questionSkin();
    const inner = lit(tex);
    const outer = lit(tex, true);
    const root = new Group();
    root.add(new Mesh(headGeometry(SIZE, 0, 0), inner), new Mesh(headGeometry(SIZE + 0.8, 32, 0), outer));
    const badge = new Mesh(new BoxGeometry(2.6, 2.6, 0.6), ring);
    badge.position.set(SIZE / 2 - 0.4, -SIZE / 2 + 0.4, SIZE / 2 + 0.7);
    const light = new Mesh(new BoxGeometry(1.7, 1.7, 0.6), dot);
    light.position.set(SIZE / 2 - 0.4, -SIZE / 2 + 0.4, SIZE / 2 + 1);
    root.add(badge, light);
    group.add(root);
    loadImage(`https://mc-heads.net/skin/${name}`)
      .then((img) => {
        const t = skinTexture(img);
        inner.map?.dispose();
        inner.map = inner.emissiveMap = outer.map = outer.emissiveMap = t;
        inner.needsUpdate = outer.needsUpdate = true;
      })
      .catch(() => {});
    return { root, inner, outer, base: new Vector3(), seed: i * 1.7, k: 0 };
  });
  let on = false;
  let since = 0;
  let yaw = 0;

  return {
    group,
    place(box: Box3, anchor: Vector3, facing: number) {
      const n = list.length;
      const width = Math.min(n * (SIZE + GAP), (box.max.x - box.min.x) * 0.95);
      const right = new Vector3(Math.cos(facing), 0, -Math.sin(facing));
      yaw = facing;
      list.forEach((h, i) => {
        const u = i / (n - 1) - 0.5;
        h.base.copy(anchor).addScaledVector(right, u * width);
        h.base.y = box.max.y + SIZE * 1.5 + (0.25 - u * u) * 12;
      });
    },
    bounds(out: Box3) {
      out.makeEmpty();
      for (const h of list) {
        out.expandByPoint(h.base.clone().addScalar(-SIZE));
        out.expandByPoint(h.base.clone().addScalar(SIZE));
      }
      return out;
    },
    set(v: boolean) {
      if (v && !on) since = 0;
      on = v;
    },
    update(dt: number, t: number) {
      since += dt;
      let any = false;
      list.forEach((h, i) => {
        if (on) h.k = Math.min(1, Math.max(h.k, (since - 0.15 - i * 0.09) / 0.5));
        else h.k = Math.max(0, h.k - dt * 4);
        const s = on ? backOut(h.k) : h.k * h.k;
        any ||= h.k > 0;
        h.root.visible = h.k > 0;
        h.root.scale.setScalar(Math.max(0.001, s));
        h.root.position.set(h.base.x, h.base.y + Math.sin(t * 1.1 + h.seed) * 0.8, h.base.z);
        h.root.rotation.set(Math.sin(t * 0.7 + h.seed) * 0.04, yaw + Math.sin(t * 0.5 + h.seed) * 0.1, 0);
      });
      group.visible = any;
    },
    dispose() {
      group.traverse((o) => (o as Mesh).geometry?.dispose());
    },
  };
}
