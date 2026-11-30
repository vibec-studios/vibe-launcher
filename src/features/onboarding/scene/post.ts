import { Vector2, type Camera, type Scene, type WebGLRenderer } from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { createFocusPass } from "@/features/home/lobby/focus";

export function createPost(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new Vector2(256, 256), 0.22, 0.5, 0.95);
  composer.addPass(bloom);
  const focus = createFocusPass();
  focus.setInset(-5000, -5000, 1);
  focus.setView(1);
  composer.addPass(focus.pass);
  composer.addPass(new OutputPass());
  const u = focus.pass.uniforms;

  return {
    setSize(w: number, h: number, dpr: number) {
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
      focus.setSize(w * dpr, h * dpr);
    },
    setFocus(x: number, y: number, blur: number) {
      u.uCenter.value.set(x, y);
      u.uStrength.value = blur;
    },
    render() {
      composer.render();
    },
    dispose() {
      composer.dispose();
    },
  };
}
