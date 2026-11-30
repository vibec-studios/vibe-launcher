import { Vector3, type CanvasTexture, type Scene, type Sprite } from "three";
import { B, groundHeight } from "./terrain";
import { createFigure, type Figure } from "./figure";
import { disposeSprite, loadImage, nameTag, skinTexture, sleepTag } from "./skins";
import { LobbyAnimation } from "./animation";
import { SleepAnimation } from "./sleep";
import type { SceneFriend } from "../stage/sceneFriends";

export type { SceneFriend };

type Entry = { fig: Figure | null; tag: Sprite; zzz: Sprite[]; anim: LobbyAnimation; nap: SleepAnimation; tex: CanvasTexture | null; skin: string; seed: number; asleep: boolean; x: number; y: number; z: number };

export const floorAt = (x: number, z: number) => groundHeight(Math.round(x / B), Math.round(z / B)) * B;
const facing = (x: number, z: number) => Math.atan2(-x * 0.6, 196 - z);

const head = new Vector3();

export function createFriends(scene: Scene, changed: () => void) {
  const all = new Map<string, Entry>();
  const alive = (e: Entry) => [...all.values()].includes(e);

  const place = (e: Entry) => {
    e.tag.position.set(e.x, e.y + 38, e.z);
    for (const z of e.zzz) z.visible = e.asleep;
    if (!e.fig) return;
    e.fig.root.position.set(e.x, e.y, e.z);
    e.fig.root.rotation.y = facing(e.x, e.z);
  };

  const dress = (e: Entry, url: string, slim: boolean, id: string) => {
    const backup = `https://mc-heads.net/skin/${id}`;
    loadImage(url)
      .catch(() => (url === backup ? Promise.reject() : loadImage(backup)))
      .then((img) => {
        if (e.skin !== url || !alive(e)) return;
        if (e.fig) scene.remove(e.fig.root);
        e.fig?.dispose();
        e.tex?.dispose();
        e.tex = skinTexture(img);
        e.fig = createFigure(e.tex, slim);
        scene.add(e.fig.root);
        place(e);
        changed();
      })
      .catch(() => {});
  };

  const drop = (e: Entry) => {
    if (e.fig) scene.remove(e.fig.root);
    e.fig?.dispose();
    e.tex?.dispose();
    scene.remove(e.tag, ...e.zzz);
    disposeSprite(e.tag);
    e.zzz.forEach(disposeSprite);
  };

  return {
    sync(list: SceneFriend[]) {
      for (const [id, e] of all)
        if (!list.some((l) => l.id === id)) {
          drop(e);
          all.delete(id);
        }
      for (const l of list) {
        let e = all.get(l.id);
        if (!e) {
          const seed = Math.random() * 10;
          e = { fig: null, tag: nameTag(l.name), zzz: [2.6, 3.4, 4.3].map(sleepTag), anim: new LobbyAnimation(seed, 2 + Math.random() * 8), nap: new SleepAnimation(l.id, seed), tex: null, skin: "", seed, asleep: false, x: 0, y: 0, z: 0 };
          scene.add(e.tag, ...e.zzz);
          all.set(l.id, e);
        }
        e.x = l.x;
        e.z = l.z;
        e.y = -16 + floorAt(l.x, l.z);
        e.asleep = !!l.asleep;
        place(e);
        if (e.skin !== l.skin) {
          e.skin = l.skin;
          dress(e, l.skin, l.slim, l.id);
        }
      }
      list.filter((l) => l.asleep).forEach((l, i) => all.get(l.id)?.nap.setPose(i));
    },
    update(t: number, dt: number) {
      for (const e of all.values()) {
        if (!e.fig) continue;
        const k = t + e.seed;
        if (!e.asleep) {
          e.fig.body.rotation.set(0, 0, 0);
          const toMe = Math.atan2(-e.x, -e.z) - facing(e.x, e.z);
          e.anim.gaze.yaw = Math.sin(k * 0.09) > 0.35 ? Math.max(-1, Math.min(1, toMe)) : 0;
          e.anim.gaze.pitch = -0.08;
          e.anim.update(e.fig, dt);
          continue;
        }
        e.nap.apply(e.fig, k);
        e.fig.root.updateMatrixWorld(true);
        e.fig.skin.head.getWorldPosition(head);
        e.tag.position.set(head.x, head.y + 11, head.z);
        const rate = 0.28 + e.nap.snore * 0.5;
        e.zzz.forEach((z, i) => {
          const q = (k * rate + i / 3) % 1;
          z.position.set(head.x + 3 + q * 7 + Math.sin(q * 6 + i) * 1.2, head.y + 4 + q * 14, head.z + 1);
          z.material.opacity = Math.sin(q * Math.PI) ** 1.5 * (0.75 + e.nap.snore * 0.25);
        });
      }
    },
    show(on: boolean) {
      for (const e of all.values()) {
        e.tag.visible = on;
        e.zzz.forEach((z) => (z.visible = on));
        if (e.fig) e.fig.root.visible = on;
      }
    },
    spots: () => [...all.values()].map((e) => [e.x, e.y + 16, e.z] as [number, number, number]),
  };
}
