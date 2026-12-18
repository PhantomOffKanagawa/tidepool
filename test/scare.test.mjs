// A fright at one place (a right click on the welcome page's water): only the animals near it flee, and they flee away from it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pool, put, now, TICK } from './helpers/engine.mjs';

test('a scare at one place turns the animals near it away, and leaves the far ones alone', () => {
  const p = pool('pond');
  const near = put(p, 'koi', 300, 300, { h: Math.PI }), far = put(p, 'koi', 800, 300, { h: Math.PI });
  p.scare(260, 300, 70); p.step(TICK);
  const a = now(p, near), b = now(p, far);
  // The near one was heading left, toward the fright at its left: now it heads right, away from it.
  assert.ok(Math.cos(a.h) > .5, `the near koi heads away: ${a.h}`);
  assert.ok(Math.cos(b.h) < -.5, `the far koi keeps its heading: ${b.h}`);
});
