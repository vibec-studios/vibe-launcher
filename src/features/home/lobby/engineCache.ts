import type { LobbyAssets } from "./images";
import { createEngine, type Engine } from "./engine";

const KEEP_MS = 180_000;

let kept: { assets: LobbyAssets; engine: Engine; timer: number } | null = null;

export function takeEngine(assets: LobbyAssets): Engine {
  if (kept && kept.assets === assets) {
    clearTimeout(kept.timer);
    return kept.engine;
  }
  kept?.engine.dispose();
  kept = null;
  const engine = createEngine(assets);
  kept = { assets, engine, timer: 0 };
  return engine;
}

export function releaseEngine(engine: Engine) {
  if (!kept || kept.engine !== engine) return;
  const k = kept;
  k.timer = window.setTimeout(() => {
    if (kept !== k) return;
    k.engine.dispose();
    kept = null;
  }, KEEP_MS);
}
