import { Vector2, Vector3, type PerspectiveCamera } from "three";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

const tmp = new Vector3();

export function createRaysPass(sun: Vector3) {
  const pass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uSun: { value: new Vector2(0.5, 1.1) },
      uTint: { value: new Vector3(1.0, 0.72, 0.42) },
      uStrength: { value: 0 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform vec2 uSun; uniform vec3 uTint; uniform float uStrength; varying vec2 vUv;
      void main(){
        vec4 base = texture2D(tDiffuse, vUv);
        vec2 step = (vUv - uSun) * (0.9 / 28.0);
        float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        vec2 c = vUv - step * j;
        float decay = 1.0;
        float acc = 0.0;
        for (int i = 0; i < 28; i++) {
          c -= step;
          vec3 s = texture2D(tDiffuse, c).rgb;
          float l = max(dot(s, vec3(0.2126, 0.7152, 0.0722)) - 0.7, 0.0);
          float inb = float(c.x >= 0.0 && c.x <= 1.0 && c.y >= 0.0 && c.y <= 1.0);
          acc += l * smoothstep(0.55, 0.8, c.y) * decay * inb;
          decay *= 0.95;
        }
        float fall = 1.0 - smoothstep(0.0, 1.25, distance(vUv, uSun));
        gl_FragColor = vec4(base.rgb + uTint * acc * fall * uStrength, base.a);
      }`,
  });
  return {
    pass,
    update(camera: PerspectiveCamera) {
      tmp.copy(sun).multiplyScalar(3000).add(camera.position).project(camera);
      const front = tmp.z < 1 ? 1 : 0;
      pass.uniforms.uSun.value.set(tmp.x * 0.5 + 0.5, tmp.y * 0.5 + 0.5);
      pass.uniforms.uStrength.value = 0.08 * front;
    },
  };
}
