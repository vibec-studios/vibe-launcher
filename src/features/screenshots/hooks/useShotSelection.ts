import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Screenshot } from "@/lib/types";

export type PickEvent = { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean };

export function useShotSelection(shots: Screenshot[]) {
  const [sel, setSel] = useState<Set<string>>(() => new Set());
  const anchor = useRef<string | null>(null);
  const order = useMemo(() => new Map(shots.map((s, n) => [s.path, n])), [shots]);

  useEffect(() => {
    setSel((cur) => {
      if (!cur.size) return cur;
      const next = new Set([...cur].filter((p) => order.has(p)));
      return next.size === cur.size ? cur : next;
    });
  }, [order]);

  const clear = useCallback(() => {
    setSel(new Set());
    anchor.current = null;
  }, []);

  const pick = useCallback(
    (s: Screenshot, e: PickEvent) => {
      setSel((cur) => {
        const next = new Set(cur);
        const from = anchor.current !== null ? order.get(anchor.current) : undefined;
        const to = order.get(s.path);
        if (e.shiftKey && from !== undefined && to !== undefined) {
          const [a, b] = from < to ? [from, to] : [to, from];
          for (let n = a; n <= b; n++) next.add(shots[n].path);
        } else if (next.has(s.path)) next.delete(s.path);
        else next.add(s.path);
        return next;
      });
      if (!e.shiftKey) anchor.current = s.path;
    },
    [order, shots],
  );

  const selectAll = useCallback(() => setSel(new Set(shots.map((s) => s.path))), [shots]);

  useEffect(() => {
    if (!sel.size) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("[role=dialog][data-state=open]")) clear();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sel.size, clear]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "a" || el?.closest("input, textarea, [contenteditable], [role=dialog]")) return;
      e.preventDefault();
      selectAll();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectAll]);

  const items = useMemo(() => shots.filter((s) => sel.has(s.path)), [shots, sel]);
  return { sel, items, pick, clear, selectAll };
}
