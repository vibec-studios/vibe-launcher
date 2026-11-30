import type { PerspectiveCamera } from "three";
import type { Spot } from "./spots";

export const LOOK_Y = 16;
export const CAM_Y = 34;
export const CAM_R = 196;

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export function placeCamera(cam: PerspectiveCamera, o: { mx: number; my: number; k: number; l: number; time: number; u: number; spot: Spot }) {
  const { mx, my, k, l, time, u, spot } = o;
  const a = mx * 0.035;
  const arc = Math.sin(Math.PI * k);
  const [sx, sy, sz] = spot.camera;
  const [cx, cy, cz] = spot.center;
  const ix = Math.sin(time * 0.21) * 2.6 + Math.sin(time * 0.067) * 1.6;
  const iy = Math.sin(time * 0.29 + 1.3) * 1.3;
  const iz = Math.sin(time * 0.13 + 0.4) * 2;
  cam.position.set(
    mix(Math.sin(a) * CAM_R, sx + mx * 5, k) + ix,
    mix(CAM_Y + my * 4, sy + my * 3, k) + arc * 26 + iy - u * 18,
    mix(Math.cos(a) * CAM_R, sz, k) + arc * 30 + iz + u * 40,
  );
  cam.lookAt(mix(0, cx, l) + ix * 0.35 + mx * 60 * u, mix(LOOK_Y, cy, l) + iy * 0.4 + u * (200 + my * 30), mix(0, cz, l) - u * 60);
  return a * (1 - k);
}
