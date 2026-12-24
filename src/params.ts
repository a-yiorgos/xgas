// Replaces the X resources and command-line options with URL parameters.
// Defaults are those of XGas.ad (the app-defaults file).

export interface Params {
  timestepSize: number; // simulated microseconds per timestep
  delay: number; // real milliseconds between timesteps
  randomBounce: number; // 0 elastic angle .. 1 random angle
  equilibrium: number; // 0 no energy exchange .. 1 immediate
  maxMolecules: number;
  autoStart: boolean;
  motion: "smooth" | "original";
  width: number; // chamber size in pixels
  height: number;
  foreground: string;
  background: string;
}

export const DEFAULTS: Readonly<Params> = {
  timestepSize: 3,
  delay: 30,
  randomBounce: 0.2,
  equilibrium: 0.5,
  maxMolecules: 50,
  autoStart: false,
  motion: "smooth",
  width: 300,
  height: 300,
  foreground: "black",
  background: "white",
};

/** Smallest chamber side, in pixels, that still has a usable hole. */
export const MIN_SIZE = 60;

/** Parse a query string. Names ignore case; invalid values fall back to defaults. */
export function parseParams(query: string): Params {
  const values = new Map<string, string>();
  for (const [k, v] of new URLSearchParams(query)) values.set(k.toLowerCase(), v.trim());

  const text = (...names: string[]) => names.map((n) => values.get(n)).find((v) => v !== undefined);
  const num = (def: number, min: number, max: number, ...names: string[]) => {
    const raw = text(...names);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
  };
  const auto = text("autostart", "as");

  return {
    timestepSize: num(DEFAULTS.timestepSize, 0.01, 1000, "timestepsize", "ts"),
    delay: num(DEFAULTS.delay, 1, 60000, "delay", "d"),
    randomBounce: num(DEFAULTS.randomBounce, 0, 1, "randombounce", "rb"),
    equilibrium: num(DEFAULTS.equilibrium, 0, 1, "equilibrium", "eq"),
    maxMolecules: Math.floor(num(DEFAULTS.maxMolecules, 1, 10000, "maxmolecules", "mm")),
    // A bare "?autoStart" counts as true.
    autoStart: auto !== undefined && !/^(0|false|no|off)$/i.test(auto),
    motion: text("motion")?.toLowerCase() === "original" ? "original" : "smooth",
    width: Math.floor(num(DEFAULTS.width, MIN_SIZE, 4000, "width")),
    height: Math.floor(num(DEFAULTS.height, MIN_SIZE, 4000, "height")),
    foreground: text("foreground", "fg") || DEFAULTS.foreground,
    background: text("background", "bg") || DEFAULTS.background,
  };
}
