import { useEffect, useRef } from "react";
import { interceptBack, interceptForward } from "./backNav";

export function useBackStep(back: () => boolean, forward?: () => boolean) {
  const b = useRef(back);
  const f = useRef(forward);
  b.current = back;
  f.current = forward;
  useEffect(() => {
    const offBack = interceptBack(() => b.current());
    const offFwd = interceptForward(() => f.current?.() ?? false);
    return () => {
      offBack();
      offFwd();
    };
  }, []);
}
