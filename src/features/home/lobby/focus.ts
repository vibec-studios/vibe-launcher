import { Vector2 } from "three";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

export function createFocusPass() {
  const pass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uRes: { value: new Vector2(1, 1) },
      uCenter: { value: new Vector2(0.5, 0.48) },
      uStrength: { value: 18 },
      uBack: { value: 1 },
      uHaze: { value: 0 },
      uInset: { value: new Vector2(0, 0) },
      uFade: { value: 60 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform vec2 uRes; uniform vec2 uCenter; uniform float uStrength; uniform float uBack; uniform vec2 uInset; uniform float uFade; uniform float uHaze; varying vec2 vUv;
      void main(){
        vec2 d = (vUv - uCenter) * vec2(uRes.x / uRes.y * 0.55, 1.0);
        float k = max(smoothstep(0.16, 0.78, length(d)), smoothstep(0.42, 0.95, vUv.y) * 0.85 * uBack);
        vec2 px = vec2(vUv.x * uRes.x, (1.0 - vUv.y) * uRes.y);
        vec2 edge = 1.0 - smoothstep(uInset - uFade * 0.6, uInset + uFade * 2.4, px);
        float m = 1.0 - (1.0 - edge.x) * (1.0 - edge.y);
        vec2 far = 1.0 - smoothstep(uInset - uFade * 0.4, uInset + uFade * 3.4, px);
        float mb = 1.0 - (1.0 - far.x) * (1.0 - far.y);
        float r = max(max(k * k * uStrength, mb * mb * 28.0), uHaze * 26.0);
        vec4 acc = texture2D(tDiffuse, vUv);
        float w = 1.0;
        float j = fract(sin(dot(vUv * uRes, vec2(12.9898, 78.233))) * 43758.5453) * 6.2832;
        if (r > 0.5) {
          for (int i = 1; i < 32; i++) {
            float a = float(i) * 2.39996 + j;
            float rr = sqrt(float(i) / 32.0) * r;
            acc += texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * rr / uRes);
            w += 1.0;
          }
        }
        vec3 c = acc.rgb / w;
        c = mix(c, vec3(0.03, 0.02, 0.07) + c / (1.0 + c) * 0.22, m);
        c = mix(c, c / (1.0 + c) * 0.75, mb * 0.6);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(c, c * vec3(0.84, 0.9, 1.14), (1.0 - smoothstep(0.02, 0.5, l)) * 0.6);
        c *= mix(vec3(1.0), vec3(1.07, 1.0, 0.9), smoothstep(0.35, 1.3, l));
        c = mix(vec3(0.18), c, 1.12);
        c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.1);
        c *= mix(1.0, 0.68, smoothstep(0.3, 1.05, length(d)));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  return {
    pass,
    setSize(w: number, h: number) {
      pass.uniforms.uRes.value.set(w, h);
    },
    setInset(x: number, y: number, dpr: number) {
      pass.uniforms.uInset.value.set(x * dpr, y * dpr);
      pass.uniforms.uFade.value = 64 * dpr;
    },
    setHaze(h: number) {
      pass.uniforms.uHaze.value = h;
    },
    setView(k: number) {
      pass.uniforms.uBack.value = 1 - k;
      pass.uniforms.uStrength.value = 18 - k * 6;
    },
  };
}
