import type { PointerEvent as ReactPointerEvent } from "react";
import { create } from "zustand";
import type { Friend } from "@/lib/vibe-sdk";
import { Avatar } from "@/features/social/FriendsList";
import { scenePick, useSceneFriends } from "./sceneFriends";
import { useStageView } from "./view";

export const useFriendDrag = create<{ friend: Friend | null; x: number; y: number }>(() => ({ friend: null, x: 0, y: 0 }));

const overScene = (x: number, y: number) => !!document.elementFromPoint(x, y)?.closest('[data-part="home-player"]');

function swallowClick() {
  const stop = (c: MouseEvent) => {
    c.stopPropagation();
    c.preventDefault();
  };
  window.addEventListener("click", stop, { capture: true, once: true });
  window.setTimeout(() => window.removeEventListener("click", stop, { capture: true }), 50);
}

export function startFriendDrag(e: ReactPointerEvent, f: Friend) {
  if (e.button !== 0 || useStageView.getState().stats) return;
  const sx = e.clientX;
  const sy = e.clientY;
  let active = false;
  const move = (ev: PointerEvent) => {
    if (!active && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
    active = true;
    useFriendDrag.setState({ friend: f, x: ev.clientX, y: ev.clientY });
  };
  const end = (ev: PointerEvent) => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
    if (!active) return;
    useFriendDrag.setState({ friend: null });
    swallowClick();
    if (ev.type !== "pointerup" || !overScene(ev.clientX, ev.clientY)) return;
    const at = scenePick.current?.(ev.clientX, ev.clientY);
    if (!at) return;
    const u = f.user;
    useSceneFriends
      .getState()
      .place({ id: u.id, name: u.name, skin: u.skin?.url ?? `https://mc-heads.net/skin/${u.id}`, slim: u.skin?.model === "slim" }, at.x, at.z);
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
}

export function FriendDragGhost() {
  const { friend, x, y } = useFriendDrag();
  if (!friend) return null;
  return (
    <div className="pointer-events-none fixed z-50 flex flex-col items-center" style={{ left: x, top: y, transform: "translate(-50%, -100%)" }}>
      <div className="rounded-[6px] bg-black/40 p-1 shadow-[0_10px_24px_-6px_rgb(0_0_0/0.6)] backdrop-blur-sm">
        <Avatar user={friend.user} size={34} />
      </div>
      <span className="mt-1 h-1.5 w-5 rounded-full bg-black/45 blur-[1px]" />
    </div>
  );
}
