import { BOARD } from "./board";
import { LINE } from "./photoline";
import { RACK } from "./rack";
import { BOARD_H, BOARD_W, SHOTS_H, SHOTS_W } from "./boardSize";

type V3 = [number, number, number];

export type SpotKey = "stats" | "shots" | "skins";
export type Spot = { center: V3; camera: V3; corners: V3[]; w: number; h: number; yaw: number };
export type Surface = Pick<Spot, "corners" | "w" | "h">;

const yaw = (c: V3) => Math.atan2(c[0], c[2]);

export const SPOTS: Record<SpotKey, Spot> = {
  stats: { center: BOARD.center, camera: BOARD.camera, corners: BOARD.corners, w: BOARD_W, h: BOARD_H, yaw: yaw(BOARD.center) },
  shots: { center: LINE.center, camera: LINE.camera, corners: [], w: SHOTS_W, h: SHOTS_H, yaw: yaw(LINE.center) },
  skins: { center: RACK.center, camera: RACK.camera, corners: [], w: 0, h: 0, yaw: 0 },
};

export const SPOT_KEYS = Object.keys(SPOTS) as SpotKey[];
