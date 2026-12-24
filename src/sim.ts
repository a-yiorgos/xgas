// The physics of xgas, with no DOM dependency.
// Port of chamber.c, dynamics.c, molecule.c and the numeric parts of util.c
// and timestep.c. Copyright 1989-1991 Massachusetts Institute of Technology
// and Larry Medwin; see LICENSE.
//
// Units: millimetres, microseconds, degrees Kelvin. y points down.
//
// Collision points are whole millimetres, and a trajectory is recomputed from
// its two integer endpoints at every collision. The original did this to stay
// numerically stable, so Math.trunc() below stands for C's float-to-int
// assignment and must not be removed.

const KB = 1.38062e-16; // Boltzmann's constant in ergs/degree
const MASS = 3.32e-24; // H2 molecule mass in grams
export const MAXTEMP = 500;
export const INITTEMP = 300;
const SMALL = 1.0e-10; // effectively zero

/** Pixels per mm. The original got int(3.78) = 3 from a 96 dpi display. */
export const SCALE = 3;

/** Below this, molecules would never reach a wall and could never warm up. */
const MIN_SPEED_TEMP = 1;
/** Stops a timestep longer than every flight time from looping forever. */
const MAX_COLLISIONS_PER_STEP = 100;

export interface Coord {
  x: number;
  y: number;
}

type Matrix = readonly [readonly [number, number], readonly [number, number]];

interface WallType {
  reflect: Coord;
  toRotate: Matrix; // to the canonical orientation: wall on the left
  fromRotate: Matrix;
}

const TOP = 0;
const RIGHT = 1;
const BOTTOM = 2;
const LEFT = 3;
// Corners. None is 0, so 0 can mean "not a corner".
const NW = 4;
const SW = 5;
const SE = 6;
const NE = 7;

const R0: Matrix = [[1, 0], [0, 1]];
const R90: Matrix = [[0, -1], [1, 0]];
const R180: Matrix = [[-1, 0], [0, -1]];
const R270: Matrix = [[0, 1], [-1, 0]];

/** Indexed by the wall and corner constants above. */
const WALL_PARAM: readonly WallType[] = [
  { reflect: { x: 1, y: -1 }, toRotate: R270, fromRotate: R90 }, // TOP
  { reflect: { x: -1, y: 1 }, toRotate: R180, fromRotate: R180 }, // RIGHT
  { reflect: { x: 1, y: -1 }, toRotate: R90, fromRotate: R270 }, // BOTTOM
  { reflect: { x: -1, y: 1 }, toRotate: R0, fromRotate: R0 }, // LEFT
  { reflect: { x: -1, y: -1 }, toRotate: R0, fromRotate: R0 }, // NW
  { reflect: { x: -1, y: -1 }, toRotate: R90, fromRotate: R270 }, // SW
  { reflect: { x: -1, y: -1 }, toRotate: R180, fromRotate: R180 }, // SE
  { reflect: { x: -1, y: -1 }, toRotate: R270, fromRotate: R90 }, // NE
];

export interface Wall {
  end: readonly [Coord, Coord]; // first is nearer the origin
  type: number;
}

export interface Box {
  walls: Wall[]; // walls[0] is the hole
  temperature: number;
}

/** A point on a molecule's path; t is the flight time since the previous one. */
export interface PathPoint extends Coord {
  t: number;
}

export interface Molecule {
  temperature: number; // kinetic energy in degrees Kelvin
  pos: Coord; // current position, not rounded
  vel: Coord; // mm per microsecond
  collisionPos: Coord; // next collision (the last one, while finding the next)
  collisionTime: number; // microseconds until the next collision
  collisionWall: Wall | null;
  thisBox: number;
  path: PathPoint[]; // the last timestep: start, bounces, end. For drawing only.
}

export interface SimOptions {
  timestepSize: number;
  randomBounce: number;
  equilibrium: number;
  maxMolecules: number;
}

/** Magnitude of a molecule's velocity at a temperature, in mm/microsecond. */
export function vEquilibrium(temperature: number): number {
  const t = Math.max(temperature, MIN_SPEED_TEMP);
  return 1.0e-5 * Math.sqrt((2.0 * KB * t) / MASS);
}

export class Simulation {
  readonly options: SimOptions;
  readonly chamber: [Box, Box] = [
    { walls: [], temperature: INITTEMP },
    { walls: [], temperature: INITTEMP },
  ];
  molecules: Molecule[] = [];
  timestep = 0;
  /** Times a molecule had to be re-aimed; the original exited instead. */
  recoveries = 0;
  private heightMM = 0;
  private readonly random: () => number;

  constructor(options: SimOptions, widthPx: number, heightPx: number, random = Math.random) {
    this.options = options;
    this.random = random;
    this.resize(widthPx, heightPx);
  }

  /** Simulated time in microseconds. */
  get time(): number {
    return this.timestep * this.options.timestepSize;
  }

  /** Rebuild the walls. As in the original, this removes all molecules. */
  resize(widthPx: number, heightPx: number): void {
    this.molecules = [];

    // One pixel less, so that the far walls can be drawn inside the window.
    const w = (widthPx - 1) / SCALE;
    const h = (heightPx - 1) / SCALE;
    this.heightMM = h;

    const pt = (x: number, y: number): Coord => ({ x: Math.trunc(x), y: Math.trunc(y) });
    const p = [
      pt(0, 0), pt(0, h),
      pt(w / 2, 0), pt(w / 2, h),
      pt(w, 0), pt(w, h),
      pt(w / 2, 0.4 * h), pt(w / 2, 0.6 * h),
    ];
    const wall = (a: number, b: number, type: number): Wall => ({ end: [p[a], p[b]], type });

    //  p0 ---w2--- p2 ---w2--- p4
    //  |           w1           |
    //  |           p6           |
    //  w3          w0 (hole)    w3
    //  |           p7           |
    //  |           w5           |
    //  p1 ---w4--- p3 ---w4--- p5
    this.chamber[0].walls = [
      wall(6, 7, RIGHT), wall(2, 6, RIGHT), wall(0, 2, TOP),
      wall(0, 1, LEFT), wall(1, 3, BOTTOM), wall(7, 3, RIGHT),
    ];
    this.chamber[1].walls = [
      wall(6, 7, LEFT), wall(2, 6, LEFT), wall(2, 4, TOP),
      wall(4, 5, RIGHT), wall(3, 5, BOTTOM), wall(7, 3, LEFT),
    ];
  }

  /** Remove the molecules, and restart the clock and the temperatures. */
  reset(): void {
    this.molecules = [];
    this.timestep = 0;
    for (const box of this.chamber) box.temperature = INITTEMP;
  }

  /** Add a molecule at a pixel position. Returns false when the chamber is full. */
  addMolecule(xPx: number, yPx: number): boolean {
    if (this.molecules.length >= this.options.maxMolecules) return false;

    const far = this.chamber[1].walls[4].end[1];
    const x = Math.min(far.x, Math.max(0, Math.trunc(xPx / SCALE)));
    const y = Math.min(far.y, Math.max(0, Math.trunc(yPx / SCALE)));

    // The original always uses the temperature of the left box.
    const temperature = this.chamber[0].temperature;
    const theta = this.frand(0, 2 * Math.PI);
    const v = vEquilibrium(temperature);
    const vel = { x: Math.cos(theta) * v, y: Math.sin(theta) * v };

    // Exactly on the dividing wall: the direction decides.
    const xmid = this.xmid;
    const thisBox = x === xmid ? (vel.x > 0 ? 1 : 0) : x < xmid ? 0 : 1;

    const mol: Molecule = {
      temperature,
      pos: { x, y },
      vel,
      collisionPos: { x, y },
      collisionTime: 0,
      collisionWall: null,
      thisBox,
      path: [{ x, y, t: 0 }],
    };
    this.findNextCollision(mol);
    this.molecules.push(mol);
    return true;
  }

  /** Add as many molecules as still fit. */
  fill(xPx: number, yPx: number): void {
    while (this.addMolecule(xPx, yPx));
  }

  /** Advance every molecule by one timestep. */
  step(): void {
    for (const mol of this.molecules) this.dynamics(mol);
    this.timestep++;
  }

  private get xmid(): number {
    return this.chamber[0].walls[0].end[0].x;
  }

  private frand(min: number, max: number): number {
    return this.random() * (max - min) + min;
  }

  private dynamics(mol: Molecule): void {
    const dt = this.options.timestepSize;
    mol.path = [{ ...mol.pos, t: 0 }];

    // As in the original, time already used up before a bounce is not deducted
    // from the timestep.
    let bounces = 0;
    while (mol.collisionTime <= dt) {
      if (++bounces > MAX_COLLISIONS_PER_STEP) return; // stay at the last bounce
      mol.path.push({ ...mol.collisionPos, t: mol.collisionTime });
      this.collide(mol);
      this.findNextCollision(mol);
    }

    // Inertia
    mol.pos.x += mol.vel.x * dt;
    mol.pos.y += mol.vel.y * dt;
    mol.collisionTime -= dt;
    mol.path.push({ ...mol.pos, t: dt });
  }

  /** Bounce off the wall at collisionPos: new direction and temperature. */
  private collide(mol: Molecule): void {
    const { randomBounce, equilibrium } = this.options;
    const corner = this.whichCorner(mol.collisionPos, mol.thisBox);
    const { reflect, toRotate, fromRotate } = WALL_PARAM[corner || mol.collisionWall!.type];

    const vx = mol.vel.x * reflect.x;
    const vy = mol.vel.y * reflect.y;

    // Rotate so that the wall is on the left (or the corner is at top left).
    let x = vx * toRotate[0][0] + vy * toRotate[0][1];
    let y = vx * toRotate[1][0] + vy * toRotate[1][1];

    let theta: number;
    if (Math.abs(x) > SMALL) theta = Math.atan(y / x);
    else theta = y > 0 ? Math.PI / 2 : -Math.PI / 2;

    const thetaRand = this.frand(corner ? 0 : -Math.PI / 2, Math.PI / 2);
    theta = (1 - randomBounce) * theta + randomBounce * thetaRand;

    mol.temperature =
      (1 - equilibrium) * mol.temperature + equilibrium * this.chamber[mol.thisBox].temperature;

    const v = vEquilibrium(mol.temperature);
    x = v * Math.cos(theta);
    y = v * Math.sin(theta);
    mol.vel.x = x * fromRotate[0][0] + y * fromRotate[0][1];
    mol.vel.y = x * fromRotate[1][0] + y * fromRotate[1][1];
  }

  /** Corner type at a position, or 0. */
  private whichCorner({ x, y }: Coord, box: number): number {
    const xmid = this.xmid;
    const far = this.chamber[1].walls[4].end[1];
    const left = box === 0 ? 0 : xmid;
    const right = box === 0 ? xmid : far.x;
    if (y === 0) return x === left ? NW : x === right ? NE : 0;
    if (y === far.y) return x === left ? SW : x === right ? SE : 0;
    return 0;
  }

  private findNextCollision(mol: Molecule): void {
    // The original printed an error and exited when no wall was found, which
    // happened when clicking on the edge of the chamber. Re-aim instead.
    const last = { ...mol.collisionPos };
    while (!this.tryNextCollision(mol, last)) {
      this.recoveries++;
      mol.collisionPos = { ...last };
      this.aimInside(mol);
    }
  }

  /** Point a molecule at a random interior point of its box. */
  private aimInside(mol: Molecule): void {
    const [near, far] = [this.chamber[mol.thisBox].walls[2].end[0], this.chamber[mol.thisBox].walls[4].end[1]];
    const dx = near.x + this.frand(0.1, 0.9) * (far.x - near.x) - mol.collisionPos.x;
    const dy = near.y + this.frand(0.1, 0.9) * (far.y - near.y) - mol.collisionPos.y;
    const len = Math.hypot(dx, dy) || 1;
    const v = vEquilibrium(mol.temperature);
    mol.vel.x = (dx / len) * v;
    mol.vel.y = (dy / len) * v;
  }

  private tryNextCollision(mol: Molecule, last: Coord): boolean {
    const box = this.goesThroughHole(mol) ? 1 - mol.thisBox : mol.thisBox;

    for (const wall of this.chamber[box].walls.slice(1)) {
      if (wall === mol.collisionWall) continue;
      const hit = hitWall(mol, wall);
      if (!hit) continue;

      // Correct the equations of motion for the rounded endpoint.
      mol.vel.x = (hit.x - last.x) / hit.t;
      mol.vel.y = (hit.y - last.y) / hit.t;
      mol.pos = { ...last };
      mol.collisionPos = { x: hit.x, y: hit.y };
      mol.collisionTime = hit.t;
      mol.collisionWall = wall;
      mol.thisBox = box;
      return true;
    }
    return false;
  }

  private goesThroughHole(mol: Molecule): boolean {
    const hole = this.chamber[mol.thisBox].walls[0];
    const { x: x0, y: y0 } = mol.collisionPos;
    if (Math.abs(mol.vel.x) < SMALL) return false;

    // Heading that way, and not already on the wall?
    const t = (hole.end[0].x - x0) / mol.vel.x;
    if (t <= 0) return false;

    const yPos = Math.trunc(y0 + mol.vel.y * t);
    if (!(yPos > hole.end[0].y && yPos < hole.end[1].y)) return false;

    if (mol.vel.x < 0) return true;
    // Level flight. The original said "no" here and then found no wall to hit.
    if (Math.abs(mol.vel.y) < SMALL) return true;

    // Moving right, the hit on the top or bottom wall can be rounded back to
    // the corner under the hole. Then it does not go through after all.
    const tWall = ((mol.vel.y > 0 ? this.heightMM : 0) - y0) / mol.vel.y;
    return Math.trunc(x0 + mol.vel.x * tWall) !== hole.end[0].x;
  }
}

/** Where and when a molecule hits a wall, or null if it does not. */
function hitWall(mol: Molecule, wall: Wall): PathPoint | null {
  const [a, b] = wall.end;
  const { x: x0, y: y0 } = mol.collisionPos;

  if (wall.type === TOP || wall.type === BOTTOM) {
    if (Math.abs(mol.vel.y) < SMALL) return null;
    const t = (a.y - y0) / mol.vel.y;
    if (t <= 0) return null;
    const x = Math.trunc(x0 + mol.vel.x * t);
    return x >= a.x && x <= b.x ? { x, y: a.y, t } : null;
  }

  if (Math.abs(mol.vel.x) < SMALL) return null;
  const t = (a.x - x0) / mol.vel.x;
  if (t <= 0) return null;
  const y = Math.trunc(y0 + mol.vel.y * t);
  return y >= a.y && y <= b.y ? { x: a.x, y, t } : null;
}

/** Position along the last timestep's path; fraction 0 is its start, 1 its end. */
export function positionAt(mol: Molecule, fraction: number): Coord {
  if (fraction >= 1) return mol.pos;
  const { path } = mol;
  let left = fraction * path.reduce((sum, p) => sum + p.t, 0);
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    if (left <= b.t && b.t > 0) {
      const f = left / b.t;
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    }
    left -= b.t;
  }
  return mol.pos;
}
