import { create } from "zustand";

export type SceneFriend = { id: string; name: string; skin: string; slim: boolean; x: number; z: number; asleep?: boolean };
type Pick = (x: number, y: number) => { x: number; z: number } | null;

export const MAX_SCENE_FRIENDS = 5;
export const scenePick: { current: Pick | null } = { current: null };

const KEY = "vl.scene.friends";

function read(): SceneFriend[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.slice(-MAX_SCENE_FRIENDS) : [];
  } catch {
    return [];
  }
}

function write(list: SceneFriend[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    return;
  }
}

function apart(list: SceneFriend[], x: number, z: number) {
  for (const o of list) {
    const d = Math.hypot(x - o.x, z - o.z);
    if (d < 22) {
      const a = d < 0.5 ? Math.random() * Math.PI * 2 : Math.atan2(z - o.z, x - o.x);
      x = o.x + Math.cos(a) * 22;
      z = o.z + Math.sin(a) * 22;
    }
  }
  return { x, z };
}

export const useSceneFriends = create<{
  list: SceneFriend[];
  place: (f: Omit<SceneFriend, "x" | "z">, x: number, z: number) => void;
  remove: (id: string) => void;
}>((set, get) => ({
  list: read(),
  place: (f, x, z) => {
    const rest = get().list.filter((l) => l.id !== f.id);
    const list = [...rest, { ...f, ...apart(rest, x, z) }].slice(-MAX_SCENE_FRIENDS);
    write(list);
    set({ list });
  },
  remove: (id) => {
    const list = get().list.filter((l) => l.id !== id);
    write(list);
    set({ list });
  },
}));
