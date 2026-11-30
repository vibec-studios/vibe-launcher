import { useEffect, useRef } from "react";

const END = 0.0035;
const STEPS = [1, 0.32, 0.1, 0.035, 0.014, 0.0075, END];

export function StarIris() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const frame = (k: number, opacity = 1) => ({ transform: `translate(-50%, -50%) scale(${k})`, opacity });
    const a = el.animate(
      [...STEPS.map((k) => frame(k)), frame(END * 1.35), frame(END), frame(END * 1.2, 0.85), frame(END * 0.6, 0)],
      { duration: 2600, easing: "linear", fill: "forwards" },
    );
    return () => a.cancel();
  }, []);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <div ref={ref} className="absolute left-1/2 top-1/2 h-[400vmax] w-[400vmax]">
        <svg viewBox="0 0 9 9" className="block h-full w-full" shapeRendering="crispEdges">
          <g fill="#c9bfff" opacity="0.45">
            <rect x="2" y="2" width="1" height="1" />
            <rect x="6" y="2" width="1" height="1" />
            <rect x="2" y="6" width="1" height="1" />
            <rect x="6" y="6" width="1" height="1" />
          </g>
          <g fill="#ffffff">
            <rect x="3" y="3" width="3" height="3" />
            <rect x="4" y="0" width="1" height="3" />
            <rect x="4" y="6" width="1" height="3" />
            <rect x="0" y="4" width="3" height="1" />
            <rect x="6" y="4" width="3" height="1" />
          </g>
        </svg>
      </div>
    </div>
  );
}
