import assert from "node:assert/strict";
import { test } from "node:test";
import { positionAt, SCALE, Simulation, vEquilibrium, type SimOptions } from "../src/sim.ts";

const OPTIONS: SimOptions = { timestepSize: 3, randomBounce: 0.2, equilibrium: 0.5, maxMolecules: 50 };

/** Small seeded generator (mulberry32), so that failures can be repeated. */
function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const make = (options: Partial<SimOptions> = {}, w = 300, h = 300, seed = 1) =>
  new Simulation({ ...OPTIONS, ...options }, w, h, seeded(seed));

function assertInside(sim: Simulation): void {
  const far = sim.chamber[1].walls[4].end[1];
  const xmid = sim.chamber[0].walls[0].end[0].x;
  for (const m of sim.molecules) {
    const where = `(${m.pos.x}, ${m.pos.y}) at step ${sim.timestep}`;
    assert.ok(m.pos.x >= -1e-6 && m.pos.x <= far.x + 1e-6, where);
    assert.ok(m.pos.y >= -1e-6 && m.pos.y <= far.y + 1e-6, where);
    assert.ok(m.collisionTime >= -1e-6, `overdue collision ${where}`);
    // The next collision is on a wall of the box the molecule is counted in.
    const { x } = m.collisionPos;
    assert.ok(m.thisBox === 0 ? x <= xmid : x >= xmid, where);
  }
}

test("vEquilibrium matches the kinetic energy formula", () => {
  assert.ok(Math.abs(vEquilibrium(300) - 1.5796) < 1e-3); // mm per microsecond
  assert.ok(Math.abs(vEquilibrium(400) / vEquilibrium(100) - 2) < 1e-12);
});

test("walls are whole millimetres with the hole in the middle fifth", () => {
  const [hole, above] = make().chamber[0].walls;
  assert.deepEqual(hole.end, [{ x: 49, y: 39 }, { x: 49, y: 59 }]);
  assert.deepEqual(above.end, [{ x: 49, y: 0 }, { x: 49, y: 39 }]);
});

test("adding molecules stops at maxMolecules", () => {
  const sim = make({ maxMolecules: 3 });
  assert.equal(sim.addMolecule(50, 50), true);
  sim.fill(50, 50);
  assert.equal(sim.molecules.length, 3);
  assert.equal(sim.addMolecule(50, 50), false);
});

test("resize removes molecules; reset also restores clock and temperatures", () => {
  const sim = make();
  sim.fill(50, 50);
  sim.step();
  sim.resize(400, 200);
  assert.equal(sim.molecules.length, 0);
  assert.equal(sim.time, 3);
  sim.chamber[1].temperature = 10;
  sim.reset();
  assert.equal(sim.time, 0);
  assert.equal(sim.chamber[1].temperature, 300);
});

test("molecules stay inside and are not lost over long runs", () => {
  for (const [w, h] of [[300, 300], [60, 60], [517, 233]]) {
    for (const randomBounce of [0, 0.2, 1]) {
      const sim = make({ randomBounce }, w, h, w + h);
      sim.fill(w / 4, h / 2);
      for (let i = 0; i < 5000; i++) {
        sim.step();
        assertInside(sim);
      }
      assert.equal(sim.molecules.length, 50);
    }
  }
});

test("clicking anywhere works, including edges and corners", () => {
  // The original exits here with "couldn't find a wall to hit".
  const sim = make({ maxMolecules: 20000 });
  for (let x = 0; x <= 300; x += 3) for (let y = 0; y <= 300; y += 3) sim.addMolecule(x, y);
  assert.ok(sim.recoveries > 0);
  for (let i = 0; i < 100; i++) {
    sim.step();
    assertInside(sim);
  }
});

test("level flight passes through the hole", () => {
  const sim = make({ randomBounce: 0 });
  sim.addMolecule(30, 150);
  const m = sim.molecules[0];
  // Bounce off the left wall at the height of the hole, moving straight.
  const left = sim.chamber[0].walls[3];
  Object.assign(m, { vel: { x: -1, y: 0 }, collisionPos: { x: 0, y: 50 }, collisionTime: 0, collisionWall: left, thisBox: 0 });
  sim.step();
  assert.equal(sim.recoveries, 0);
  assert.equal(m.thisBox, 1);
  assert.equal(m.vel.y, 0);
});

test("extreme settings neither hang nor lose molecules", () => {
  for (const options of [
    { timestepSize: 1000 },
    { timestepSize: 0.01 },
    { equilibrium: 1 },
    { equilibrium: 0 },
  ]) {
    const sim = make(options);
    for (const box of sim.chamber) box.temperature = 0;
    sim.fill(100, 100);
    for (let i = 0; i < 200; i++) {
      sim.step();
      assertInside(sim);
    }
  }
});

test("molecules reach the wall temperature", () => {
  const sim = make({ equilibrium: 1 });
  sim.fill(75, 150);
  for (const box of sim.chamber) box.temperature = 450;
  for (let i = 0; i < 1000; i++) sim.step();
  for (const m of sim.molecules) assert.equal(m.temperature, 450);
});

test("molecules gather in the colder box", () => {
  // The effect that the original documentation describes.
  const sim = make({ maxMolecules: 200 });
  sim.chamber[0].temperature = 500;
  sim.chamber[1].temperature = 50;
  sim.fill(75, 150);
  let cold = 0;
  const steps = 5000;
  for (let i = 0; i < 2 * steps; i++) {
    sim.step();
    if (i >= steps) cold += sim.molecules.filter((m) => m.pos.x * SCALE > 147).length;
  }
  assert.ok(cold / steps / 200 > 0.6, `cold share ${cold / steps / 200}`);
});

test("positionAt follows the path of the last timestep, including bounces", () => {
  const sim = make();
  sim.addMolecule(75, 150);
  const m = sim.molecules[0];
  assert.deepEqual(positionAt(m, 0), { x: 25, y: 50 });
  sim.step();
  assert.deepEqual(positionAt(m, 0), { x: 25, y: 50 });
  assert.deepEqual(positionAt(m, 1), m.pos);
  m.path = [{ x: 2, y: 0, t: 0 }, { x: 0, y: 2, t: 1 }, { x: 6, y: 8, t: 3 }];
  assert.deepEqual(positionAt(m, 0.125), { x: 1, y: 1 });
  assert.deepEqual(positionAt(m, 0.25), { x: 0, y: 2 });
  assert.deepEqual(positionAt(m, 0.5), { x: 2, y: 4 });
});
