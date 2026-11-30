import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector3 } from "three";
import { STAR_H, STAR_W, loadStars } from "./starfield";

const UNIT = 2.3;

export function createConstellation(center: Vector3, from: Vector3) {
  const geo = new BufferGeometry();
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 } },
    vertexShader: `
      uniform float uTime; uniform float uScale; attribute vec4 aStar; varying float vA;
      void main(){
        float tw = 0.5 + 0.5 * sin(uTime * aStar.z + aStar.w);
        vA = aStar.y * (0.55 + 0.45 * tw * tw);
        gl_PointSize = aStar.x * (5.0 + tw * 1.6) * uScale;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float core = smoothstep(0.35, 0.0, d);
        float halo = smoothstep(1.0, 0.1, d) * 0.35;
        float a = (core + halo) * vA;
        gl_FragColor = vec4(mix(vec3(0.75, 0.82, 1.0), vec3(1.0), core) * a * 1.6, a);
      }`,
  });
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  points.position.copy(center);
  points.lookAt(from);

  void loadStars().then((stars) => {
    const pos = new Float32Array(stars.length * 3);
    const data = new Float32Array(stars.length * 4);
    stars.forEach((s, i) => {
      pos[i * 3] = (s.x - STAR_W / 2) * UNIT;
      pos[i * 3 + 1] = -(s.y - STAR_H / 2) * UNIT;
      data.set([s.r, s.base, s.speed, s.phase], i * 4);
    });
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    geo.setAttribute("aStar", new BufferAttribute(data, 4));
  });

  return {
    points,
    update(t: number, scale: number) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uScale.value = scale;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
