import { CylinderGeometry, Mesh, MeshLambertMaterial, type BufferGeometry, type Material, type Object3D, type Texture } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

function place(parent: Object3D, geo: BufferGeometry, mat: Material, x: number, y: number, z: number, shadow = true) {
  const m = new Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = shadow;
  parent.add(m);
  return m;
}

export function rbox(parent: Object3D, mat: Material, w: number, h: number, d: number, x: number, y: number, z: number, r = 0.6) {
  const rad = Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
  return place(parent, new RoundedBoxGeometry(w, h, d, 2, rad), mat, x, y + h / 2, z);
}

export function cyl(parent: Object3D, mat: Material, rTop: number, rBottom: number, h: number, x: number, y: number, z: number, seg = 10) {
  return place(parent, new CylinderGeometry(rTop, rBottom, h, seg), mat, x, y + h / 2, z);
}

export function textured(map: Texture, color = "#ffffff") {
  return new MeshLambertMaterial({ map, color, flatShading: true });
}
