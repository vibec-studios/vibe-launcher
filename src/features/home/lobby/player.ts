import { Group, type CanvasTexture, type Scene, type Sprite } from "three";
import { LobbyAnimation } from "./animation";
import { createFigure, type Figure } from "./figure";
import { capeTexture, disposeSprite, loadImage, nameTag, skinTexture } from "./skins";

export function createPlayer(scene: Scene, yaw: number, changed: () => void) {
  const wrap = new Group();
  wrap.position.set(0, -16, 0);
  wrap.rotation.y = yaw;
  scene.add(wrap);
  const anim = new LobbyAnimation();
  let fig: Figure | null = null;
  let skinTex: CanvasTexture | null = null;
  let capeTex: CanvasTexture | null = null;
  let tag: Sprite | null = null;
  let skinUrl: string | null = null;
  let capeUrl: string | null = null;

  return {
    wrap,
    anim,
    setSkin(url: string | null, slim: boolean) {
      skinUrl = url;
      if (!url) return;
      loadImage(url)
        .then((img) => {
          if (skinUrl !== url) return;
          if (fig) wrap.remove(fig.root);
          fig?.dispose();
          skinTex?.dispose();
          skinTex = skinTexture(img);
          fig = createFigure(skinTex, slim, 0.32);
          fig.setCape(capeTex);
          wrap.add(fig.root);
          changed();
        })
        .catch(() => {});
    },
    setCape(url: string | null) {
      capeUrl = url;
      if (!url) {
        fig?.setCape(null);
        capeTex?.dispose();
        capeTex = null;
        changed();
        return;
      }
      loadImage(url)
        .then((img) => {
          if (capeUrl !== url) return;
          capeTex?.dispose();
          capeTex = capeTexture(img);
          fig?.setCape(capeTex);
          changed();
        })
        .catch(() => {});
    },
    setName(name: string | null) {
      if (tag) {
        scene.remove(tag);
        disposeSprite(tag);
        tag = null;
      }
      if (!name) return;
      tag = nameTag(name, 3.8);
      tag.position.set(0, 23, 0);
      scene.add(tag);
      changed();
    },
    showTag(on: boolean) {
      if (tag) tag.visible = on;
    },
    update(dt: number) {
      if (fig) anim.update(fig, dt);
    },
  };
}
