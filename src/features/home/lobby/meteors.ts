import { AdditiveBlending, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from "three";

const R = 3200;
const LEN = 420;

type Meteor = { mesh: Mesh; mat: ShaderMaterial; start: number; dur: number; from: Vector3; vel: Vector3 };

function meteor(): Meteor {
  const geo = new PlaneGeometry(LEN, 5);
  geo.translate(-LEN / 2, 0, 0);
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: AdditiveBlending,
    uniforms: { uFade: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uFade; varying vec2 vUv;
      void main(){
        float a = pow(vUv.x, 2.4) * pow(1.0 - abs(vUv.y - 0.5) * 2.0, 1.6) * uFade;
        gl_FragColor = vec4(mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.95, 0.85), vUv.x) * a * 2.2, a);
      }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return { mesh, mat, start: 0, dur: 1, from: new Vector3(), vel: new Vector3() };
}

export function createMeteors() {
  const list = [meteor(), meteor()];
  const p = new Vector3();
  const x = new Vector3();
  const y = new Vector3();
  const z = new Vector3();
  const m = new Matrix4();
  let next = 3;

  const spawn = (t: number, m0: Meteor) => {
    const az = (Math.random() - 0.5) * 1.6;
    const el = 0.55 + Math.random() * 0.45;
    m0.from.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    const side = Math.random() < 0.5 ? -1 : 1;
    m0.vel.set(side, -0.55 - Math.random() * 0.4, side * 0.2).normalize();
    m0.vel.sub(z.copy(m0.from).multiplyScalar(m0.vel.dot(m0.from))).normalize();
    m0.start = t;
    m0.dur = 0.9 + Math.random() * 0.7;
    m0.mesh.visible = true;
  };

  return {
    meshes: list.map((l) => l.mesh),
    update(t: number) {
      if (t > next) {
        const free = list.find((l) => !l.mesh.visible);
        if (free) spawn(t, free);
        next = t + 3 + Math.random() * 6;
      }
      for (const l of list) {
        if (!l.mesh.visible) continue;
        const k = (t - l.start) / l.dur;
        if (k >= 1 || k < 0) {
          l.mesh.visible = false;
          continue;
        }
        p.copy(l.from).addScaledVector(l.vel, k * 0.42).normalize();
        x.copy(l.vel);
        z.copy(p).negate();
        y.crossVectors(z, x).normalize();
        x.crossVectors(y, z).normalize();
        m.makeBasis(x, y, z);
        l.mesh.position.copy(p).multiplyScalar(R);
        l.mesh.quaternion.setFromRotationMatrix(m);
        l.mat.uniforms.uFade.value = Math.sin(k * Math.PI) ** 0.7;
      }
    },
    dispose() {
      for (const l of list) {
        l.mesh.geometry.dispose();
        l.mat.dispose();
      }
    },
  };
}
