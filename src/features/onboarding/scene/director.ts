import { Box3, Quaternion, Vector2, Vector3, type PerspectiveCamera } from "three";
import type { Setup } from "./props/setup";
import { damp, damp1, frameBox, frameRect, orient, type Region } from "./camera";

export type Stage = 0 | 1 | 2 | 3 | 4 | 5;

type Ctx = { stage: Stage; mode: "dev" | "game"; setup: Setup; points: Vector3[]; aspect: number };

const CLOSE: Region = { x0: -0.16, x1: 0.86, y0: -0.78, y1: 0.76 };
const WIDE: Region = { x0: -0.08, x1: 0.86, y0: -0.64, y1: 0.7 };
const DESK: Region = { x0: -0.1, x1: 0.88, y0: -0.7, y1: 0.72 };

const SHOTS: Record<0 | 1 | 2 | 3, { yaw: number; pitch: number; region: Region }> = {
  0: { yaw: 0.2, pitch: 0.1, region: CLOSE },
  1: { yaw: 0.32, pitch: 0.4, region: WIDE },
  2: { yaw: 0.9, pitch: 0.46, region: DESK },
  3: { yaw: 0.72, pitch: 0.38, region: CLOSE },
};

export function createDirector(camera: PerspectiveCamera) {
  const pos = new Vector3();
  const look = new Vector3();
  const vPos = new Vector3();
  const vLook = new Vector3();
  const goalPos = new Vector3();
  const goalLook = new Vector3();
  const anchor = new Vector3();
  const vAnchor = new Vector3();
  const goalAnchor = new Vector3();
  const radius = { v: 60, s: 0 };
  const pull = { v: 0, s: 0 };
  const blur = { v: 4, s: 0 };
  const back = new Vector3();
  const box = new Box3();
  const ndc = new Vector3();
  const focus = new Vector2(0.6, 0.5);
  let goalRadius = 60;
  let goalBlur = 4;
  let time = 0.7;
  let stage: Stage = 0;

  return {
    yaw: SHOTS[3].yaw,
    aim(ctx: Ctx, snap: boolean) {
      stage = ctx.stage;
      if (stage <= 3) {
        const shot = SHOTS[stage as 0 | 1 | 2 | 3];
        const yaw = shot.yaw;
        const g = frameBox(ctx.points, orient(yaw, shot.pitch), camera.fov, ctx.aspect, shot.region);
        goalPos.copy(g.pos);
        goalLook.copy(g.look);
        box.setFromPoints(ctx.points).getCenter(goalAnchor);
        goalRadius = box.getSize(back).length() / 2;
        goalBlur = 4;
        time = 0.62;
      } else {
        const s = ctx.setup;
        const c = s.group.localToWorld(s.screen.center.clone());
        const n = new Vector3(0, 0, 1).applyQuaternion(s.group.getWorldQuaternion(new Quaternion()));
        const g = frameRect(c, n, s.screen.width, s.screen.height, camera.fov, ctx.aspect, stage === 4 ? 0.8 : 1.04, stage === 5);
        goalPos.copy(g.pos);
        goalLook.copy(g.look);
        goalAnchor.copy(c);
        goalRadius = Math.max(s.screen.width, 60);
        goalBlur = stage === 4 ? 40 : 0;
        time = stage === 4 ? 0.6 : 0.42;
      }
      if (snap) {
        pos.copy(goalPos);
        look.copy(goalLook);
        anchor.copy(goalAnchor);
        radius.v = goalRadius;
        blur.v = goalBlur;
        vPos.set(0, 0, 0);
        vLook.set(0, 0, 0);
        vAnchor.set(0, 0, 0);
        pull.v = pull.s = radius.s = blur.s = 0;
      }
    },
    update(t: number, dt: number) {
      damp(pos, vPos, goalPos, time * 1.12, dt);
      damp(look, vLook, goalLook, time * 0.82, dt);
      damp(anchor, vAnchor, goalAnchor, time * 0.9, dt);
      damp1(radius, goalRadius, time, dt);
      damp1(blur, goalBlur, 0.4, dt);
      const travel = stage <= 3 ? Math.min(110, Math.hypot(goalLook.x - look.x, goalLook.z - look.z) * 0.22) : 0;
      damp1(pull, travel, 0.32, dt);
      back.copy(pos).sub(look).setY(0).normalize();
      const sway = stage >= 4 ? 0 : 0.7;
      camera.position.copy(pos).addScaledVector(back, pull.v);
      camera.position.y += pull.v * 0.12;
      camera.position.x += Math.sin(t * 0.19) * sway;
      camera.position.y += Math.sin(t * 0.27) * sway * 0.5;
      camera.lookAt(look);
      camera.updateMatrixWorld();
      ndc.copy(anchor).project(camera);
      focus.set((ndc.x + 1) / 2, (ndc.y + 1) / 2);
      return { anchor, radius: radius.v, goal: goalAnchor, goalRadius, focus, blur: blur.v };
    },
  };
}
