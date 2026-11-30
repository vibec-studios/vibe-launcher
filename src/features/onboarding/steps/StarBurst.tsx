import { useEffect, useRef } from "react";

const COUNT = 1400;
const SPAN = 2.4;

function rnd(i: number) {
  const s = Math.sin(i * 91.7 + 13.1) * 43758.5453;
  return s - Math.floor(s);
}

export function StarBurst({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    const w = (c.width = Math.max(1, c.clientWidth));
    const h = (c.height = Math.max(1, c.clientHeight));
    const stars = Array.from({ length: COUNT }, (_, i) => ({
      x: rnd(i) * w,
      y: rnd(i + 5000) * h,
      at: Math.pow(i / COUNT, 0.42) * SPAN,
      size: 1.5 + rnd(i + 3000) * 2,
    }));
    const start = performance.now();
    let raf = 0;
    let fired = false;
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      const p = Math.min(1, t / SPAN);
      const grow = 1 + 5 * p * p * p;
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "#0d0b3a";
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "lighter";
      for (const s of stars) {
        const k = t - s.at;
        if (k < 0) break;
        const pop = k < 0.2 ? 1 + Math.sin((k / 0.2) * Math.PI) * 1.4 : 1;
        const z = s.size * grow * pop;
        g.fillStyle = "rgba(170,160,255,0.18)";
        g.fillRect(s.x - z * 1.6, s.y - z * 1.6, z * 3.2, z * 3.2);
        g.fillStyle = `rgba(255,255,255,${Math.min(1, k / 0.05)})`;
        g.fillRect(s.x - z / 2, s.y - z / 2, z, z);
      }
      const wash = Math.max(0, (p - 0.55) / 0.45);
      if (wash > 0) {
        g.globalCompositeOperation = "source-over";
        g.fillStyle = `rgba(255,255,255,${wash * wash})`;
        g.fillRect(0, 0, w, h);
      }
      if (!fired && t > SPAN + 0.3) {
        fired = true;
        done.current();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={ref} className="block h-full w-full bg-[#0d0b3a]" />;
}
