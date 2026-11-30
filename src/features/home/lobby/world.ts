import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GROUND, buildTerrain } from "./terrain";
import { SUN, createSky, createSnow } from "./sky";
import { blockTextures, softDot } from "./textures";
import type { LobbyAssets } from "./images";
import { createLights } from "./lights";
import { createFocusPass } from "./focus";
import { createRaysPass } from "./rays";
import { createMeteors } from "./meteors";
import { createConstellation } from "./constellation";
import { createBoard } from "./board";
import { createPhotoLine } from "./photoline";
import { createRack } from "./rack";

export interface CameraPose {
  position: [number, number, number];
  quaternion: [number, number, number, number];
  fov: number;
}

function blob(w: number, d: number, opacity: number) {
  const m = new Mesh(
    new PlaneGeometry(w, d),
    new MeshBasicMaterial({ map: softDot(64, 6), color: 0x2a2450, transparent: true, opacity, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, GROUND + 0.15, 0);
  return m;
}

export function createWorld(canvas: HTMLCanvasElement, assets: LobbyAssets) {
  const tex = blockTextures(assets.images);
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  const scene = new Scene();
  scene.background = new Color("#6a4fa6");
  scene.fog = new FogExp2("#9a72a8", 0.00046);
  const sky = createSky();
  scene.add(sky.mesh);
  const terrain = buildTerrain(tex);
  scene.add(terrain);
  scene.add(blob(30, 22, 0.42));
  const shadows: Mesh[] = [];
  scene.add(createBoard(tex));
  const line = createPhotoLine(tex);
  scene.add(line.group);
  const rack = createRack();
  scene.add(rack.group);
  const props = createLights();
  scene.add(props.group);
  const from = new Vector3(0, 16, 236);
  const title = createConstellation(new Vector3(0, 238, -60).sub(from).normalize().multiplyScalar(3000).add(from), from);
  scene.add(title.points);
  let pixel = 1;
  const meteors = createMeteors();
  scene.add(...meteors.meshes);
  const snow = createSnow();
  scene.add(snow.pts);

  scene.add(new HemisphereLight("#8f9dff", "#c9a6c8", 0.95));
  const sun = new DirectionalLight("#ffc690", 2.7);
  sun.position.copy(SUN).multiplyScalar(900);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -760, right: 760, top: 760, bottom: -760, near: 10, far: 2600 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);

  const camera = new PerspectiveCamera(32, 1, 1, 6000);
  let view = 0;
  let skyView = 0;
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const rays = createRaysPass(SUN);
  composer.addPass(rays.pass);
  const bloom = new UnrealBloomPass(new Vector2(256, 256), 0.42, 0.6, 0.85);
  composer.addPass(bloom);
  const focus = createFocusPass();
  composer.addPass(focus.pass);
  composer.addPass(new OutputPass());

  return {
    scene,
    line,
    rack,
    setSize(w: number, h: number, dpr: number) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
      focus.setSize(w * dpr, h * dpr);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      snow.mat.uniforms.uScale.value = h * dpr * 0.9;
      props.setScale(h * dpr * 0.9);
      pixel = dpr;
    },
    setSpots(spots: [number, number, number][]) {
      while (shadows.length < spots.length) {
        const m = blob(22, 16, 0.5);
        shadows.push(m);
        scene.add(m);
      }
      shadows.forEach((m, i) => {
        m.visible = i < spots.length;
        if (m.visible) m.position.set(spots[i][0], GROUND + spots[i][1] + 0.15, spots[i][2]);
      });
    },
    setHaze(h: number) {
      focus.setHaze(h);
    },
    setInset(x: number, y: number) {
      focus.setInset(x, y, pixel);
    },
    setView(k: number) {
      view = k;
      focus.setView(k);
    },
    setSky(s: number) {
      skyView = s;
      sky.mat.uniforms.uStars.value = s;
      snow.mat.uniforms.uOpacity.value = 0.9 - s * 0.7;
    },
    render(pose: CameraPose, time: number) {
      camera.position.set(...pose.position);
      camera.quaternion.set(...pose.quaternion);
      if (camera.fov !== pose.fov) {
        camera.fov = pose.fov;
        camera.updateProjectionMatrix();
      }
      rays.update(camera);
      rays.pass.uniforms.uStrength.value *= (1 - view * 0.6) * (1 - Math.min(1, skyView * 1.5));
      snow.mat.uniforms.uTime.value = time;
      props.update(time);
      sky.mat.uniforms.uTime.value = time;
      meteors.update(time);
      title.update(time, pixel);
      composer.render();
    },
    dispose() {
      scene.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const x of mats) {
          (x as MeshBasicMaterial).map?.dispose();
          x.dispose();
        }
      });
      composer.dispose();
      renderer.dispose();
    },
  };
}

export type World = ReturnType<typeof createWorld>;
