import { useEffect, useRef } from "react";
import { cn } from "@/components/ui";
import { createDrop, type DropSkin, type DropState } from "./dropScene";

export function LoginDrop({ state, skin, className }: { state: DropState; skin?: DropSkin; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drop = useRef<ReturnType<typeof createDrop> | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    const d = createDrop(ref.current);
    drop.current = d;
    return () => {
      d.dispose();
      drop.current = null;
    };
  }, []);
  useEffect(() => drop.current?.set(state, skin), [state, skin]);
  return (
    <div aria-hidden className={cn("relative h-[190px] overflow-hidden", className)}>
      <canvas ref={ref} className="block h-full w-full" />
    </div>
  );
}
