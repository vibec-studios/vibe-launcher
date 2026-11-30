import { Box3, Group, Vector3, type CanvasTexture, type Object3D, type Scene } from "three";
import { createFigure, type Figure } from "@/features/home/lobby/figure";
import { loadImage, skinTexture } from "@/features/home/lobby/skins";
import { questionSkin } from "./qskin";
import { sit, stand } from "./pose";

export type CastMember = { skin: string; slim: boolean };

type Member = { fig: Figure; tex: CanvasTexture; root: Group; seated: boolean; seed: number; yaw: number; pitch: number };
type Spot = { stage: number; board: Box3; setup: Object3D; seat: Vector3 };

const FILL = 0.14;
const ROW = [0, 9, 3, 11, 5];
const TURN = [-0.55, -0.3, -0.45, -0.2, -0.35];

export function createCast(scene: Scene, onChange: () => void) {
  const group = new Group();
  scene.add(group);
  let members: Member[] = [];
  let key = "";
  let last: Spot | null = null;

  const build = (m: Member, tex: CanvasTexture, slim: boolean) => {
    m.root.remove(m.fig.root);
    m.fig.dispose();
    m.tex.dispose();
    m.tex = tex;
    m.fig = createFigure(tex, slim, FILL);
    m.root.add(m.fig.root);
  };
  const add = (i: number) => {
    const root = new Group();
    const tex = questionSkin();
    const fig = createFigure(tex, false, FILL);
    root.add(fig.root);
    group.add(root);
    members.push({ fig, tex, root, seated: false, seed: i * 1.9, yaw: 0, pitch: 0 });
  };
  const clear = () => {
    for (const m of members) {
      group.remove(m.root);
      m.fig.dispose();
      m.tex.dispose();
    }
    members = [];
  };

  const arrange = (stage: number, board: Box3, setup: Object3D, seat: Vector3) => {
    last = { stage, board, setup, seat };
    members.forEach((m, i) => {
      m.root.visible = stage === 0 ? i === 0 : stage === 1 || i === 0;
      m.seated = stage >= 2 && i === 0;
      if (m.seated) {
        m.root.position.copy(setup.localToWorld(seat.clone().add(new Vector3(0, 0, 1.5))));
        m.root.rotation.set(0, setup.rotation.y + Math.PI, 0);
        return;
      }
      if (stage === 0) {
        m.root.position.set(board.max.x + 12, 0, 9);
        m.root.rotation.set(0, -0.6, 0);
        m.yaw = -0.55;
        m.pitch = -0.14;
        return;
      }
      m.root.position.set(board.max.x + 13 + i * 14, 0, 7 + ROW[i % ROW.length]);
      m.root.rotation.set(0, TURN[i % TURN.length], 0);
      m.yaw = 0.18 - (i % 2) * 0.12;
      m.pitch = -0.04;
    });
  };
  const rearrange = () => {
    if (last) arrange(last.stage, last.board, last.setup, last.seat);
    onChange();
  };
  const reset = (n: number) => {
    clear();
    for (let i = 0; i < n; i++) add(i);
  };
  reset(1);

  return {
    set(list: CastMember[]) {
      const k = list.map((c) => c.skin).join("|");
      if (k === key) return;
      key = k;
      const wanted = list.slice(0, 5);
      reset(Math.max(1, wanted.length));
      rearrange();
      wanted.forEach((c, i) =>
        loadImage(c.skin)
          .then((img) => {
            if (key !== k || !members[i]) return;
            build(members[i], skinTexture(img), c.slim);
            rearrange();
          })
          .catch(() => {}),
      );
    },
    arrange,
    bounds(out: Box3) {
      out.makeEmpty();
      const p = new Vector3();
      for (const m of members) {
        if (!m.root.visible) continue;
        m.root.getWorldPosition(p);
        const h = m.seated ? 22 : 33;
        const base = m.seated ? p.y + 1 : 0;
        out.expandByPoint(new Vector3(p.x - 10, base, p.z - 9));
        out.expandByPoint(new Vector3(p.x + 10, base + h, p.z + 9));
      }
      return out;
    },
    update(_dt: number, t: number) {
      for (const m of members) {
        if (!m.root.visible) continue;
        if (m.seated) sit(m.fig, t, m.seed);
        else stand(m.fig, t, m.seed, m.yaw, m.pitch);
      }
    },
    dispose: clear,
  };
}
