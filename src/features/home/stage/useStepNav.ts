import { useCallback, useEffect, useRef, useState } from "react";
import { interceptBack, interceptForward } from "@/app/backNav";

export function useStepNav<T>() {
  const [stack, setStack] = useState<{ list: T[]; at: number }>({ list: [], at: -1 });
  const ref = useRef(stack);
  ref.current = stack;
  const step = stack.at >= 0 ? stack.list[stack.at] : null;

  const go = useCallback((s: T) => setStack((st) => ({ list: [...st.list.slice(0, st.at + 1), s], at: st.at + 1 })), []);
  const close = useCallback(() => setStack({ list: [], at: -1 }), []);
  const back = useCallback(() => setStack((st) => (st.at <= 0 ? { list: [], at: -1 } : { ...st, at: st.at - 1 })), []);

  useEffect(() => {
    const offBack = interceptBack(() => {
      if (ref.current.at < 0) return false;
      back();
      return true;
    });
    const offFwd = interceptForward(() => {
      const st = ref.current;
      if (st.at < 0) return false;
      if (st.at < st.list.length - 1) setStack({ ...st, at: st.at + 1 });
      return true;
    });
    return () => {
      offBack();
      offFwd();
    };
  }, [back]);

  return { step, go, back, close };
}
