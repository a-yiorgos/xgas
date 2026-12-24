import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULTS, parseParams } from "../src/params.ts";

test("defaults", () => {
  assert.deepEqual(parseParams(""), DEFAULTS);
});

test("long names, short names and any case", () => {
  assert.equal(parseParams("?timeStepSize=5").timestepSize, 5);
  const p = parseParams("?ts=1&d=10&rb=0.9&eq=1&mm=7&as=true&fg=navy&bg=%23eee&motion=original");
  assert.deepEqual(p, {
    ...DEFAULTS,
    timestepSize: 1, delay: 10, randomBounce: 0.9, equilibrium: 1, maxMolecules: 7,
    autoStart: true, foreground: "navy", background: "#eee", motion: "original",
  });
});

test("autoStart as a flag", () => {
  assert.equal(parseParams("?autoStart").autoStart, true);
  assert.equal(parseParams("?autoStart=false").autoStart, false);
});

test("invalid values use the default, out of range values are clamped", () => {
  const p = parseParams("?ts=abc&d=0&rb=5&eq=-1&mm=&width=1&motion=x&fg=");
  assert.deepEqual(p, {
    ...DEFAULTS, delay: 1, randomBounce: 1, equilibrium: 0, width: 60,
  });
});
