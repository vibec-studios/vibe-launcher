import { BufferGeometry, DoubleSide, InstancedMesh, Matrix4, MeshLambertMaterial, PlaneGeometry, Quaternion, Vector3, type Texture } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const B = 16;
const GROUND = -16;

function cross(): BufferGeometry {
  const a = new PlaneGeometry(B, B);
  a.rotateY(Math.PI / 4);
  const b = new PlaneGeometry(B, B);
  b.rotateY(-Math.PI / 4);
  const g = mergeGeometries([a, b])!;
  g.translate(0, B / 2, 0);
  return g;
}

export function createPlants(spots: [number, number, number][], r: () => number, map: Texture) {
  const mat = new MeshLambertMaterial({ map, alphaTest: 0.5, side: DoubleSide });
  const mesh = new InstancedMesh(cross(), mat, Math.max(1, spots.length));
  const m = new Matrix4();
  const q = new Quaternion();
  const up = new Vector3(0, 1, 0);
  spots.forEach(([x, h, z], i) => {
    const s = 0.6 + r() * 0.45;
    q.setFromAxisAngle(up, r() * Math.PI);
    m.compose(new Vector3(x * B + (r() - 0.5) * 6, GROUND + h * B, z * B + (r() - 0.5) * 6), q, new Vector3(s, s, s));
    mesh.setMatrixAt(i, m);
  });
  mesh.count = spots.length;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
