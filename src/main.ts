// Wires the page to the simulation. Port of main.c and timestep.c.
import { setupHelp } from "./help.ts";
import { setIcon } from "./icon.ts";
import { DEFAULTS, MIN_SIZE, parseParams } from "./params.ts";
import { draw } from "./render.ts";
import { createScrollbar } from "./scrollbar.ts";
import { INITTEMP, Simulation } from "./sim.ts";

/** Longest real time to catch up on, e.g. after the tab was in the background. */
const MAX_FRAME_MS = 250;

const byId = (id: string) => document.getElementById(id)!;

const params = parseParams(location.search);
for (const key of ["foreground", "background"] as const) {
  if (!CSS.supports("color", params[key])) params[key] = DEFAULTS[key];
}
document.documentElement.style.setProperty("--fg", params.foreground);
document.documentElement.style.setProperty("--bg", params.background);

const lab = byId("lab");
const canvas = lab.querySelector("canvas")!;
const ctx = canvas.getContext("2d")!;
let width = params.width;
let height = params.height;
lab.style.width = `${width}px`;
lab.style.height = `${height}px`;

const sim = new Simulation(params, width, height);

// Real time since the last timestep. In smooth mode this is also how much of
// that timestep has been shown; at `delay`, all of it has.
let elapsed = params.delay;
let lastFrame = 0;
let frameRequest = 0;

function redraw(): void {
  const ratio = window.devicePixelRatio || 1;
  const w = Math.round(width * ratio);
  const h = Math.round(height * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  }
  draw(ctx, sim, params, elapsed / params.delay, ratio);
  byId("clock").textContent = `${(sim.time / 1000).toFixed(3).padStart(6)} msec`;
}

function onFrame(now: number): void {
  elapsed += Math.min(MAX_FRAME_MS, Math.max(0, now - lastFrame));
  lastFrame = now;
  // A delay longer than MAX_FRAME_MS just takes several frames to add up.
  while (elapsed >= params.delay) {
    sim.step();
    elapsed -= params.delay;
  }
  redraw();
  frameRequest = requestAnimationFrame(onFrame);
}

function setRunning(running: boolean): void {
  if (running && !frameRequest) {
    lastFrame = performance.now();
    frameRequest = requestAnimationFrame(onFrame);
  } else if (!running) {
    cancelAnimationFrame(frameRequest);
    frameRequest = 0;
  }
  byId("run").setAttribute("aria-pressed", String(running));
  byId("pause").setAttribute("aria-pressed", String(!running));
}

// Temperature controls
const showTemperature = sim.chamber.map((box, i) => {
  const display = byId(`tempDisplay${i}`);
  const setTemperature = (t: number) => {
    box.temperature = t;
    display.textContent = `${t.toFixed(1)} K`;
  };
  const showThumb = createScrollbar(byId(`tempControl${i}`), setTemperature);
  return (t: number) => {
    showThumb(t);
    setTemperature(t);
  };
});

function reset(): void {
  setRunning(false);
  sim.reset();
  elapsed = params.delay;
  for (const show of showTemperature) show(INITTEMP);
  redraw();
}

// Buttons
byId("quit").addEventListener("click", reset);
byId("run").addEventListener("click", () => setRunning(true));
byId("pause").addEventListener("click", () => setRunning(false));
byId("step").addEventListener("click", () => {
  sim.step();
  if (!frameRequest) elapsed = params.delay; // show the whole step at once
  redraw();
});
setupHelp(byId("help"), byId("helpShell") as HTMLDialogElement);

// Molecules
canvas.addEventListener("mousedown", (e) => {
  if (e.button > 1) return;
  e.preventDefault(); // no autoscroll or text selection
  const r = canvas.getBoundingClientRect();
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  if (e.button === 1 || e.shiftKey) sim.fill(x, y);
  else sim.addMolecule(x, y);
  redraw();
});

// Resizing removes the molecules, as in the original.
new ResizeObserver(() => {
  const w = Math.max(MIN_SIZE, lab.clientWidth);
  const h = Math.max(MIN_SIZE, lab.clientHeight);
  if (w === width && h === height) return;
  width = w;
  height = h;
  sim.resize(w, h);
  redraw();
}).observe(lab);

setIcon();
reset();
if (params.autoStart) {
  sim.fill(width / 4, height / 2);
  setRunning(true);
}
