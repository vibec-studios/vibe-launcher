import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/components/ui";

export function MorphBox({ children, className, style, view, inner: innerClass }: { children: ReactNode; className?: string; style?: CSSProperties; view: string; inner?: string }) {
  const inner = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const measure = () => setSize({ w: el.offsetWidth, h: el.offsetHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    content.current?.animate(
      [
        { opacity: 0, transform: "translateY(6px) scale(0.985)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }, [view]);

  return (
    <div
      className={cn("vl-scene-glass relative overflow-hidden rounded-panel transition-[width,height] duration-[420ms] ease-[cubic-bezier(0.22,1.2,0.36,1)]", className)}
      style={{ ...style, width: size?.w, height: size?.h }}
    >
      <div ref={inner} className={cn("absolute", innerClass ?? "bottom-0 left-0 w-max max-w-[min(560px,calc(100vw-160px))]")}>
        <div ref={content}>{children}</div>
      </div>
    </div>
  );
}
