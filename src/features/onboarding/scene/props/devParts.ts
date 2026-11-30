import { BoxGeometry, CylinderGeometry, Mesh, Vector3, type Material, type Object3D } from "three";

const shade = (m: Mesh) => {
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

export function cyl(parent: Object3D, mat: Material, rTop: number, rBot: number, h: number, x: number, y: number, z: number, seg = 8) {
  const m = shade(new Mesh(new CylinderGeometry(rTop, rBot, h, seg), mat));
  m.position.set(x, y + h / 2, z);
  parent.add(m);
  return m;
}

export function beam(parent: Object3D, mat: Material, a: Vector3, b: Vector3, w: number, h = w) {
  const dir = b.clone().sub(a);
  const m = shade(new Mesh(new BoxGeometry(w, h, dir.length()), mat));
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), dir.normalize());
  parent.add(m);
  return m;
}

export function slab(parent: Object3D, mat: Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
  const m = shade(new Mesh(new BoxGeometry(w, h, d), mat));
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz, "YXZ");
  parent.add(m);
  return m;
}
