import { BoxGeometry, CanvasTexture, CylinderGeometry, Group, LinearFilter, Mesh, MeshLambertMaterial, SRGBColorSpace, type Material } from "three";
import type { Lang } from "@/i18n/languages";
import { PAL } from "./palette";

export const mat = (color: string) => new MeshLambertMaterial({ color, flatShading: true });

export function box(w: number, h: number, d: number, m: Material | Material[], x: number, y: number, z: number, cast = true) {
  const mesh = new Mesh(new BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}

export function cyl(r: number, len: number, m: Material, seg = 8) {
  const mesh = new Mesh(new CylinderGeometry(r, r, len, seg), m);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createPin() {
  const g = new Group();
  const head = mat(PAL.brand);
  const needle = cyl(0.14, 1.6, mat("#c3c8cf"), 6);
  needle.rotation.x = Math.PI / 2;
  needle.position.z = 0.8;
  const collar = cyl(0.55, 0.35, head, 10);
  collar.rotation.x = Math.PI / 2;
  collar.position.z = 1.7;
  const stem = cyl(0.32, 1.1, head, 8);
  stem.rotation.x = Math.PI / 2;
  stem.position.z = 2.4;
  const cap = cyl(0.75, 0.5, head, 10);
  cap.rotation.x = Math.PI / 2;
  cap.position.z = 3.2;
  g.add(needle, collar, stem, cap);
  return g;
}

const HELLO: Record<Lang, string> = {
  de: "Hallo!",
  en: "Hello!",
  es: "¡Hola!",
  fr: "Bonjour !",
  pl: "Cześć!",
  "pt-BR": "Olá!",
  tr: "Merhaba!",
};

const NOTE = "#f3e3a6";
const NOTE_EDGE = "#e2cf8a";

export function createNote() {
  const S = 160;
  const cv = document.createElement("canvas");
  cv.width = S;
  cv.height = S;
  const g = cv.getContext("2d");
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearFilter;
  tex.generateMipmaps = false;
  const draw = (l: Lang) => {
    if (!g) return;
    g.fillStyle = NOTE;
    g.fillRect(0, 0, S, S);
    g.fillStyle = NOTE_EDGE;
    g.fillRect(0, 0, S, 14);
    const text = HELLO[l];
    let size = 40;
    g.font = `600 ${size}px system-ui, 'Segoe UI', sans-serif`;
    while (g.measureText(text).width > S - 34 && size > 20) {
      size -= 2;
      g.font = `600 ${size}px system-ui, 'Segoe UI', sans-serif`;
    }
    g.fillStyle = PAL.slate;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, S / 2, S / 2 + 4);
    g.fillStyle = PAL.brand;
    g.fillRect(S / 2 - 22, S / 2 + size / 2 + 12, 44, 4);
    tex.needsUpdate = true;
  };
  draw("de");
  const side = mat(NOTE_EDGE);
  const face = new MeshLambertMaterial({ map: tex });
  const sheet = box(7, 7, 0.12, [side, side, side, side, face, side], 0, 0, 0.06, false);
  const group = new Group();
  group.add(sheet);
  return { group, draw };
}
