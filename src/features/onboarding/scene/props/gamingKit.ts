import {
  BoxGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NearestFilter,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  type Material,
  type Object3D,
} from "three";

export function pixelTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  draw(g);
  const t = new CanvasTexture(c);
  t.magFilter = t.minFilter = NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function hash(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

type Hue = { mat: MeshBasicMaterial; offset: number; speed: number; s: number; l: number };

export function createKit() {
  const solids = new Map<string, MeshLambertMaterial>();
  const glows = new Map<string, MeshBasicMaterial>();
  const hues: Hue[] = [];
  const rainbowTex = pixelTexture(16, 1, (g) => {
    for (let i = 0; i < 16; i++) {
      g.fillStyle = `hsl(${(i / 16) * 360},100%,58%)`;
      g.fillRect(i, 0, 1, 1);
    }
  });
  rainbowTex.wrapS = RepeatWrapping;
  const rainbow = new MeshBasicMaterial({ map: rainbowTex, toneMapped: false });

  const solid = (color: string) => {
    let m = solids.get(color);
    if (!m) {
      m = new MeshLambertMaterial({ color, flatShading: true });
      solids.set(color, m);
    }
    return m;
  };
  const glow = (color: string) => {
    let m = glows.get(color);
    if (!m) {
      m = new MeshBasicMaterial({ color, toneMapped: false });
      glows.set(color, m);
    }
    return m;
  };
  const hue = (offset = 0, speed = 0.08, s = 1, l = 0.55) => {
    const mat = new MeshBasicMaterial({ toneMapped: false });
    hues.push({ mat, offset, speed, s, l });
    return mat;
  };
  const box = (parent: Object3D, mat: Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new Mesh(new BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z);
    const lit = !(mat instanceof MeshBasicMaterial);
    m.castShadow = lit;
    m.receiveShadow = lit;
    parent.add(m);
    return m;
  };
  const plane = (parent: Object3D, mat: Material, w: number, h: number, x: number, y: number, z: number) => {
    const m = new Mesh(new PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const group = (parent: Object3D, x: number, y: number, z: number, ry = 0) => {
    const g = new Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    parent.add(g);
    return g;
  };
  const update = (t: number) => {
    rainbowTex.offset.x = (t * 0.25) % 1;
    for (const h of hues) h.mat.color.setHSL((((h.offset + t * h.speed) % 1) + 1) % 1, h.s, h.l);
  };
  return { solid, glow, hue, box, plane, group, rainbow, update };
}

export type Kit = ReturnType<typeof createKit>;

export type Part = { update(dt: number, t: number): void };
