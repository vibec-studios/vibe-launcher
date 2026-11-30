import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, PointLight, Points, ShaderMaterial } from "three";
import { B, GROUND } from "./terrain";
import { softDot } from "./textures";

const GLOWS: { at: [number, number, number]; color: string; power: number; reach: number }[] = [
  { at: [-7, 2, -10], color: "#ffb15e", power: 230, reach: 480 },
  { at: [10, 1.5, -4], color: "#ff9a7a", power: 160, reach: 380 },
  { at: [-12, 3, 3], color: "#ffcf8a", power: 120, reach: 380 },
  { at: [4, 4, 5], color: "#ffd9a8", power: 110, reach: 320 },
];

function orbs(count: number) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? 1 : -1;
    pos[i * 3] = side * (8 + Math.random() * 22) * B;
    pos[i * 3 + 1] = GROUND + (1 + Math.random() * 3.5) * B;
    pos[i * 3 + 2] = -(4 + Math.random() * 30) * B;
    seed[i] = Math.random();
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("aSeed", new BufferAttribute(seed, 1));
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 300 }, uMap: { value: softDot(64) } },
    vertexShader: `
      uniform float uTime; uniform float uScale; attribute float aSeed; varying float vA;
      void main(){
        vec3 p = position;
        p.y += sin(uTime * 0.6 + aSeed * 20.0) * 4.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = 0.55 + 0.45 * sin(uTime * (0.8 + aSeed) + aSeed * 30.0);
        gl_PointSize = (10.0 + aSeed * 10.0) * uScale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uMap; varying float vA;
      void main(){ float a = texture2D(uMap, gl_PointCoord).a * vA; gl_FragColor = vec4(vec3(1.0, 0.72, 0.38) * a * 1.4, a); }`,
  });
  const pts = new Points(geo, mat);
  pts.frustumCulled = false;
  return { pts, mat };
}

export function createLights() {
  const group = new Group();
  const lights = GLOWS.map(({ at, color, power, reach }) => {
    const l = new PointLight(color, power, reach, 1);
    l.position.set(at[0] * B, GROUND + at[1] * B, at[2] * B);
    group.add(l);
    return { l, power };
  });
  const glow = orbs(26);
  group.add(glow.pts);
  return {
    group,
    setScale(s: number) {
      glow.mat.uniforms.uScale.value = s;
    },
    update(t: number) {
      glow.mat.uniforms.uTime.value = t;
      lights.forEach(({ l, power }, i) => {
        l.intensity = power * (0.93 + Math.sin(t * 0.8 + i * 2.1) * 0.04 + Math.sin(t * 2.3 + i) * 0.03);
      });
    },
  };
}
