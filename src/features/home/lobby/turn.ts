export function bindTurn(el: HTMLElement, o: { get: () => number; set: (v: number) => void; start: () => void; end: () => void }) {
  let startX = 0;
  let startYaw = 0;
  let held = false;
  el.addEventListener("pointerdown", (e) => {
    held = true;
    startX = e.clientX;
    startYaw = o.get();
    el.setPointerCapture(e.pointerId);
    o.start();
  });
  el.addEventListener("pointermove", (e) => {
    if (held) o.set(startYaw + (e.clientX - startX) * 0.012);
  });
  const up = () => {
    held = false;
    o.end();
  };
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
}
