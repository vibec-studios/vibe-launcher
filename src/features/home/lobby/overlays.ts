import { Vector3, type Camera } from "three";
import { placeBoard } from "./boardView";
import { SHOTS_H, SHOTS_W } from "./boardSize";
import { SLOT, type PhotoLine } from "./photoline";
import { SPOTS, type SpotKey, type Surface } from "./spots";

export type OverlayEls = (key: string) => HTMLElement | null;

const p = new Vector3();
const slots: Surface[] = Array.from({ length: SLOT.count }, () => ({ corners: [], w: SHOTS_W, h: SHOTS_H }));

export function placeOverlays(els: OverlayEls, spot: SpotKey, k: number, line: PhotoLine, cam: Camera, w: number, h: number) {
  placeBoard(els("stats"), SPOTS.stats, spot === "stats" ? k : 0, cam, p, w, h);
  slots.forEach((s, i) => {
    line.corners(i, s.corners);
    placeBoard(els(`shot${i}`), s, spot === "shots" ? k : 0, cam, p, w, h, line.alpha(i));
  });
}
