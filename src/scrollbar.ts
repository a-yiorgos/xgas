// A vertical Athena-style scrollbar used as a temperature control.
// As in changeTemp() in util.c, the top of the bar is the hottest.
import { MAXTEMP } from "./sim.ts";

const KEY_STEPS: Record<string, number> = {
  ArrowUp: 10, ArrowRight: 10, ArrowDown: -10, ArrowLeft: -10, PageUp: 50, PageDown: -50,
};

/** Returns a function that shows a temperature without calling onChange. */
export function createScrollbar(
  bar: HTMLElement,
  onChange: (temperature: number) => void,
): (temperature: number) => void {
  const thumb = bar.querySelector<HTMLElement>(".thumb")!;
  let value = 0;

  const show = (temperature: number) => {
    value = Math.min(MAXTEMP, Math.max(0, temperature));
    thumb.style.top = `${(1 - value / MAXTEMP) * 100}%`;
    bar.setAttribute("aria-valuenow", value.toFixed(0));
    bar.setAttribute("aria-valuetext", `${value.toFixed(1)} K`);
  };
  const change = (temperature: number) => {
    show(temperature);
    onChange(value);
  };
  const jump = (e: PointerEvent) => {
    const r = bar.getBoundingClientRect();
    const top = r.top + bar.clientTop;
    change(MAXTEMP * (1 - (e.clientY - top) / bar.clientHeight));
  };

  bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", String(MAXTEMP));
  bar.addEventListener("mousedown", (e) => {
    if (e.button === 1) e.preventDefault(); // no autoscroll
  });
  bar.addEventListener("pointerdown", (e) => {
    if (e.button > 1) return;
    bar.setPointerCapture(e.pointerId);
    jump(e);
  });
  bar.addEventListener("pointermove", (e) => {
    if (bar.hasPointerCapture(e.pointerId)) jump(e);
  });
  bar.addEventListener("keydown", (e) => {
    if (e.key === "Home") change(MAXTEMP);
    else if (e.key === "End") change(0);
    else if (e.key in KEY_STEPS) change(value + KEY_STEPS[e.key]);
    else return;
    e.preventDefault();
  });
  return show;
}
