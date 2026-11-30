import { create } from "zustand";
import type { SkinVariant } from "@/lib/types";

export type Dress = { skin?: { id: string; url: string; variant: SkinVariant }; cape?: string | null };

type StageView = {
  stats: boolean;
  shots: boolean;
  skins: boolean;
  shotIndex: number;
  shotDir: number;
  shotTick: number;
  stepShot: (dir: number) => void;
  dress: Dress;
  setDress: (d: Dress) => void;
  sky: boolean;
  intro: boolean;
  introZoom: boolean;
  endIntro: () => void;
  replayIntro: (zoom?: boolean) => void;
  setStats: (on: boolean) => void;
  setShots: (on: boolean) => void;
  setSkins: (on: boolean) => void;
  setSky: (on: boolean) => void;
};

const closed = { stats: false, shots: false, skins: false, sky: false, dress: {} };

export const useStageView = create<StageView>((set) => ({
  ...closed,
  shotIndex: 0,
  shotDir: 0,
  shotTick: 0,
  stepShot: (dir) => set((s) => ({ shotIndex: s.shotIndex + dir, shotDir: dir, shotTick: s.shotTick + 1 })),
  setDress: (dress) => set({ dress }),
  intro: true,
  introZoom: false,
  endIntro: () => set({ intro: false, introZoom: false }),
  replayIntro: (zoom = false) => set({ ...closed, intro: true, introZoom: zoom }),
  setStats: (stats) => set({ ...closed, stats }),
  setShots: (shots) => set({ ...closed, shots }),
  setSkins: (skins) => set({ ...closed, skins }),
  setSky: (sky) => set({ ...closed, sky }),
}));
