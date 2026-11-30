import { BackSide, BufferAttribute, BufferGeometry, Color, Mesh, NormalBlending, Points, ShaderMaterial, SphereGeometry, Vector3 } from "three";
import { softDot } from "./textures";

export const SUN = new Vector3(-0.3, 0.2, -0.93).normalize();

const SKY_FRAG = `
  uniform float uTime; uniform vec3 uZenith; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uSun; uniform float uStars; varying vec3 vDir;
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n2(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    float a = hash(vec3(i, 1.0)); float b = hash(vec3(i + vec2(1.0, 0.0), 1.0));
    float c = hash(vec3(i + vec2(0.0, 1.0), 1.0)); float d = hash(vec3(i + vec2(1.0), 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.2, h));
    col = mix(col, uZenith, smoothstep(0.15, 0.65, h));
    col += uHorizon * 0.35 * exp(-abs(h) * 14.0) * smoothstep(0.2, -0.6, d.z);
    float sd = max(dot(d, uSun), 0.0);
    col += vec3(1.0, 0.62, 0.34) * (pow(sd, 8.0) * 0.3 + pow(sd, 90.0) * 1.2);
    col += vec3(1.0, 0.9, 0.75) * smoothstep(0.9993, 0.9996, sd) * 6.0;
    col = mix(col, col * vec3(0.16, 0.15, 0.34), uStars * smoothstep(0.04, 0.55, h));
    vec3 sp = floor(d * 380.0);
    float star = step(0.9972 - uStars * 0.0018, hash(sp)) * smoothstep(0.12 - uStars * 0.06, 0.45 - uStars * 0.15, h) * (1.0 - sd);
    float tw = 0.5 + 0.5 * sin(uTime * (1.2 + hash(sp + 7.0) * 2.5) + hash(sp + 3.0) * 40.0);
    col += star * (0.35 + 0.65 * tw * tw) * (1.0 + uStars * 0.8) * mix(vec3(1.0), vec3(0.8, 0.88, 1.0), hash(sp + 11.0));
    if (h > 0.0) {
      vec2 uv = d.xz / (h + 0.22);
      float band = 0.0;
      for (int i = 0; i < 3; i++) {
        float fi = float(i);
        float y = uv.y + sin(uv.x * 0.9 + uTime * 0.04 * (1.0 + fi) + fi * 2.3) * 0.7 + (n2(uv * 0.7 + vec2(uTime * 0.03, fi)) - 0.5) * 1.2;
        band += exp(-pow(y - (-2.4 + fi * 1.1), 2.0) * 3.0) * (0.55 + 0.45 * n2(vec2(uv.x * 2.5 + uTime * 0.12, fi * 7.0)));
      }
      vec3 aur = mix(vec3(0.15, 1.0, 0.62), vec3(1.0, 0.3, 0.85), smoothstep(0.25, 0.85, n2(uv * 0.35 + 5.0)));
      col += aur * band * 0.18 * smoothstep(0.1, 0.4, h) * (1.0 - uStars * 0.55);
    }
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createSky() {
  const mat = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new Color("#33378f") },
      uMid: { value: new Color("#a173c4") },
      uHorizon: { value: new Color("#ffa86e") },
      uSun: { value: SUN },
      uStars: { value: 0 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: SKY_FRAG,
  });
  const mesh = new Mesh(new SphereGeometry(4000, 32, 16), mat);
  mesh.renderOrder = -1;
  return { mesh, mat };
}

export function createSnow(count = 1600) {
  const pos = new Float32Array(count * 3);
  const rnd = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 900;
    pos[i * 3 + 1] = Math.random() * 360;
    pos[i * 3 + 2] = -620 + Math.random() * 760;
    rnd[i] = Math.random();
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("aRand", new BufferAttribute(rnd, 1));
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 300 }, uOpacity: { value: 0.9 }, uMap: { value: softDot(32, 4) } },
    vertexShader: `
      uniform float uTime; uniform float uScale; attribute float aRand; varying float vFade;
      void main(){
        vec3 p = position;
        p.y = mod(p.y - uTime * (14.0 + aRand * 12.0), 360.0) - 30.0;
        p.x += sin(uTime * 0.7 + aRand * 31.0) * 10.0;
        p.z += cos(uTime * 0.5 + aRand * 17.0) * 7.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = -mv.z;
        vFade = smoothstep(4.0, 30.0, dist) * (1.0 - smoothstep(500.0, 1100.0, dist));
        gl_PointSize = min(14.0, (1.2 + aRand * 2.2) * uScale / dist);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uOpacity; varying float vFade;
      void main(){ float a = texture2D(uMap, gl_PointCoord).a * vFade * uOpacity; if (a < 0.02) discard; gl_FragColor = vec4(vec3(1.0), a); }`,
  });
  const pts = new Points(geo, mat);
  pts.frustumCulled = false;
  return { pts, mat };
}
