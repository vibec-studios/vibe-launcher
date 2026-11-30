import { Group, MeshLambertMaterial, Vector3 } from "three";
import type { Lang } from "@/i18n/languages";
import { PAL } from "./palette";
import { createBoardTexture, spotUV } from "./whiteboardTexture";
import { box, createNote, createPin, cyl, mat } from "./whiteboardBits";

const W = 48;
const H = 32;
const CY = 34.5;
const T = 1.1;
const POST_X = W / 2 + T + 1.4;

const FRAME = mat("#a9afb7");
const STAND = mat(PAL.metalDark);
const CAP = mat(PAL.slateDark);
const BACK = mat("#8d939b");
const SKIN = mat("#d8d5ce");

function stand(group: Group) {
  for (const s of [-1, 1]) {
    const x = s * POST_X;
    group.add(box(1.6, 53, 1.6, STAND, x, 30, 0), box(2, 0.8, 2, CAP, x, 56.9, 0), box(1.8, 1.4, 19, STAND, x, 3.3, 0));
    const knob = cyl(1.1, 1.2, CAP, 10);
    knob.rotation.z = Math.PI / 2;
    knob.position.set(x + s * 1.2, CY, 0);
    group.add(knob, box(1.4, 1.4, 1.4, CAP, x - s * 1.3, CY, 0));
    for (const z of [-8.4, 8.4]) {
      const wheel = cyl(1.15, 0.9, CAP, 10);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 1.15, z);
      group.add(box(1.4, 0.9, 1.4, STAND, x, 2.35, z), wheel);
    }
  }
  group.add(box(POST_X * 2, 1.2, 1.2, STAND, 0, 9, 0));
}

function board(group: Group, face: MeshLambertMaterial) {
  group.add(box(W, H, 0.8, [SKIN, SKIN, SKIN, SKIN, face, BACK], 0, CY, 0));
  const z = 0.15;
  group.add(
    box(W + T * 2, T, 1.3, FRAME, 0, CY + H / 2 + T / 2, z),
    box(W + T * 2, T, 1.3, FRAME, 0, CY - H / 2 - T / 2, z),
    box(T, H, 1.3, FRAME, -W / 2 - T / 2, CY, z),
    box(T, H, 1.3, FRAME, W / 2 + T / 2, CY, z),
  );
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) group.add(box(1.6, 1.6, 1.5, CAP, sx * (W / 2 + T / 2), CY + sy * (H / 2 + T / 2), z));
}

function marker(cap: string, x: number, yaw: number) {
  const g = new Group();
  const body = cyl(0.5, 3.6, mat("#e4e2dc"), 8);
  const tip = cyl(0.55, 1.4, mat(cap), 8);
  const end = cyl(0.42, 0.3, mat(cap), 8);
  body.position.y = 0.2;
  tip.position.y = -2.2;
  end.position.y = 2.15;
  g.add(body, tip, end);
  g.rotation.set(0, yaw, Math.PI / 2);
  g.position.set(x, CY - H / 2 - T - 0.55, 1.9);
  return g;
}

function tray(group: Group) {
  const y = CY - H / 2 - T - 1.15;
  group.add(
    box(30, 0.5, 3.2, FRAME, 0, y, 1.6),
    box(30, 1.1, 0.4, FRAME, 0, y + 0.55, 3.2),
    box(0.5, 1.3, 3.2, CAP, -15.2, y + 0.4, 1.6),
    box(0.5, 1.3, 3.2, CAP, 15.2, y + 0.4, 1.6),
    marker(PAL.slate, -7, 0.04),
    marker(PAL.brand, -1.5, -0.06),
    marker(PAL.clay, 4.5, 0.03),
  );
}

const backOut = (x: number) => {
  const k = x - 1;
  return 1 + 2.70158 * k * k * k + 1.70158 * k * k;
};

export function createWhiteboard() {
  const group = new Group();
  const tex = createBoardTexture();
  const face = new MeshLambertMaterial({ map: tex.texture });
  stand(group);
  board(group, face);
  tray(group);
  const note = createNote();
  note.group.position.set(15.6, CY - 9.6, 0.4);
  note.group.rotation.z = -0.05;
  const pin = createPin();
  group.add(note.group, pin);
  let since = 10;
  let lang: Lang = "de";

  const place = () => {
    const { u, v } = spotUV(lang);
    pin.position.set((u - 0.5) * W, CY + (0.5 - v) * H, 0.4);
  };
  place();

  return {
    group,
    focus: new Vector3(0, CY, 0.5),
    setLang(l: Lang) {
      if (l === lang) return;
      lang = l;
      tex.setLang(l);
      note.draw(l);
      place();
      since = 0;
    },
    update(dt: number, t: number) {
      since += dt;
      tex.update(dt);
      const x = Math.min(1, Math.max(0, since - 0.4) / 0.45);
      const s = Math.max(0.001, backOut(x));
      pin.scale.setScalar(s);
      pin.position.z = 0.4 + (1 - Math.min(1, x * 1.3)) * 5;
      pin.rotation.set(-0.3 + Math.sin(t * 0.9) * 0.015, 0.25, 0);
      const n = Math.min(1, since / 0.5);
      note.group.rotation.x = Math.sin(n * Math.PI) * 0.35 * (1 - n);
      note.group.rotation.z = -0.05 + Math.sin(since * 14) * Math.exp(-since * 6) * 0.08;
    },
  };
}
