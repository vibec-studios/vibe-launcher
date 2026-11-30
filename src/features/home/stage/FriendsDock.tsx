import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronUp, Hand, MapPinOff } from "lucide-react";
import type { Friend } from "@/lib/vibe-sdk";
import { cn } from "@/components/ui";
import { useVibe } from "@/lib/vibe";
import { useSocial } from "@/features/social/service";
import { useFriends, useOnline } from "@/features/social/hooks";
import { Avatar } from "@/features/social/FriendsList";
import { useT } from "@/i18n";
import { FriendLine } from "../Side";
import { useSceneFriends } from "./sceneFriends";
import { startFriendDrag } from "./FriendDrag";

const panel = "vl-scene-glass rounded-panel";

function useClickAway(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open, close]);
  return ref;
}

export function FriendsDock() {
  const t = useT();
  const vibe = useVibe();
  const online = useOnline();
  const hosts = useSocial((s) => s.hosts);
  const friends = useFriends();
  const [open, setOpen] = useState(false);
  const placed = useSceneFriends((s) => s.list);
  const unplace = useSceneFriends((s) => s.remove);
  useEffect(() => {
    if (!friends.length) return;
    for (const p of placed) if (!friends.some((f) => f.user.id === p.id)) unplace(p.id);
  }, [friends, placed, unplace]);
  const ref = useClickAway(open, () => setOpen(false));
  const hostOf = (f: Friend) => Object.values(hosts).find((h) => h.host.id === f.user.id && h.status === "online");
  const on = useMemo(() => friends.filter((f) => f.presence.status !== "offline"), [friends]);
  if (!vibe.social || !online || !friends.length) return null;
  const rank = (f: Friend) => (hostOf(f) ? 0 : f.presence.status !== "offline" ? 1 : 2);
  const list = friends.slice().sort((a, b) => rank(a) - rank(b));
  return (
    <div ref={ref} className="relative">
      {open && (
        <div className={cn(panel, "absolute bottom-full right-0 mb-2 w-[300px] overflow-hidden")}>
          <div className="flex items-center justify-between px-3 pb-1 pt-3">
            <span className="text-[13px] font-semibold text-text">{t("home.friends")}</span>
            <Link to="/social" className="text-[12.5px] font-medium text-muted hover:text-text">
              {t("home.friends.all")}
            </Link>
          </div>
          {list.length > 0 && (
            <p className="flex items-center gap-1.5 px-3 pb-1.5 text-[11.5px] text-dim">
              <Hand size={12} />
              {t("home.stage.drag_hint")}
            </p>
          )}
          {list.length ? (
            <div className="scroll max-h-[320px] pb-1.5">
              {list.map((f) => (
                <div key={f.user.id} onPointerDown={(e) => startFriendDrag(e, f)} className={cn("relative cursor-grab select-none active:cursor-grabbing", f.presence.status === "offline" && "opacity-55 hover:opacity-90")}>
                  <FriendLine friend={f} host={hostOf(f)} />
                  {placed.some((p) => p.id === f.user.id) && !hostOf(f) && (
                    <button
                      onClick={() => unplace(f.user.id)}
                      title={t("home.stage.remove_friend")}
                      aria-label={t("home.stage.remove_friend")}
                      className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-ctl text-muted transition-colors duration-100 hover:bg-white/10 hover:text-text"
                    >
                      <MapPinOff size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="px-3 pb-3.5 pt-1 text-meta text-dim">{t("home.friends.none")}</p>
          )}
        </div>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cn(panel, "flex h-10 items-center gap-2.5 rounded-pill pl-2 pr-3")}
      >
        {on.length > 0 && (
          <span className="flex -space-x-1.5">
            {on.slice(0, 3).map((f) => (
              <span key={f.user.id} onPointerDown={(e) => startFriendDrag(e, f)} className="cursor-grab select-none rounded-full ring-2 ring-[var(--surface-1)]">
                <Avatar user={f.user} size={22} />
              </span>
            ))}
          </span>
        )}
        <span className="text-[13px] font-semibold text-text">
          {on.length === 1 ? t("home.stage.friends_one") : t("home.stage.friends_n", { n: on.length })}
        </span>
        <ChevronUp size={14} className={cn("text-muted transition-transform duration-150", !open && "rotate-180")} />
      </button>
    </div>
  );
}
