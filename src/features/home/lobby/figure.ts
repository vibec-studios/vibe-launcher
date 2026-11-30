import { BoxGeometry, DoubleSide, Group, Mesh, MeshLambertMaterial, type Texture } from "three";

type Rect = [number, number, number, number];

function box(w: number, h: number, d: number, u: number, v: number, pw = w, ph = h, pd = d, th = 64) {
  const g = new BoxGeometry(w, h, d);
  const face = ([x1, y1, x2, y2]: Rect) => {
    const a = x1 / 64;
    const b = x2 / 64;
    const c = 1 - y1 / th;
    const e = 1 - y2 / th;
    return [a, c, b, c, a, e, b, e];
  };
  const top: Rect = [u + pd, v, u + pd + pw, v + pd];
  const bottom: Rect = [u + pd + pw, v + pd, u + pd + pw * 2, v];
  const left: Rect = [u, v + pd, u + pd, v + pd + ph];
  const front: Rect = [u + pd, v + pd, u + pd + pw, v + pd + ph];
  const right: Rect = [u + pd + pw, v + pd, u + pd * 2 + pw, v + pd + ph];
  const back: Rect = [u + pd * 2 + pw, v + pd, u + pd * 2 + pw * 2, v + pd + ph];
  g.attributes.uv.array.set([right, left, top, bottom, front, back].flatMap(face));
  g.attributes.uv.needsUpdate = true;
  return g;
}

function material(map: Texture, fill: number, double = false) {
  return new MeshLambertMaterial({ map, alphaTest: 0.5, side: double ? DoubleSide : undefined, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: fill });
}

export function createFigure(map: Texture, slim: boolean, fill = 0.15) {
  const inner = material(map, fill);
  const outer = material(map, fill, true);
  const aw = slim ? 3 : 4;
  const body = new Group();
  const joint = (x: number, y: number, z: number, uv: [number, number], uv2: [number, number], size: [number, number, number], dy: number) => {
    const [w, h, d] = size;
    const p = new Group();
    p.position.set(x, y, z);
    const a = new Mesh(box(w, h, d, ...uv), inner);
    const b = new Mesh(box(w + 0.5, h + 0.5, d + 0.5, ...uv2, w, h, d), outer);
    a.position.y = b.position.y = dy;
    a.castShadow = b.castShadow = true;
    p.add(a, b);
    body.add(p);
    return p;
  };
  const skin = {
    head: joint(0, 24, 0, [0, 0], [32, 0], [8, 8, 8], 4),
    body: joint(0, 18, 0, [16, 16], [16, 32], [8, 12, 4], 0),
    rightArm: joint(-4 - aw / 2, 22, 0, [40, 16], [40, 32], [aw, 12, 4], -4),
    leftArm: joint(4 + aw / 2, 22, 0, [32, 48], [48, 48], [aw, 12, 4], -4),
    rightLeg: joint(-2, 12, 0, [0, 16], [0, 32], [4, 12, 4], -6),
    leftLeg: joint(2, 12, 0, [16, 48], [0, 48], [4, 12, 4], -6),
  };
  const cape = new Group();
  cape.position.set(0, 24, -2.5);
  cape.visible = false;
  body.add(cape);
  const root = new Group();
  root.add(body);
  let capeMat: MeshLambertMaterial | null = null;
  return {
    root,
    body,
    skin,
    cape,
    setCape(tex: Texture | null) {
      cape.clear();
      capeMat?.dispose();
      capeMat = null;
      cape.visible = !!tex;
      if (!tex) return;
      capeMat = material(tex, fill, true);
      const m = new Mesh(box(10, 16, 1, 0, 0, 10, 16, 1, 32), capeMat);
      m.position.y = -8;
      m.rotation.y = Math.PI;
      m.castShadow = true;
      cape.add(m);
    },
    dispose() {
      root.traverse((o) => (o as Mesh).geometry?.dispose());
      inner.dispose();
      outer.dispose();
      capeMat?.dispose();
    },
  };
}

export type Figure = ReturnType<typeof createFigure>;
