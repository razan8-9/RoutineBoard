'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const T = require('../src/timer.js');

test('remainingFraction shrinks from 1 to 0 and clamps', () => {
  assert.equal(T.remainingFraction(0, 300), 1);
  assert.equal(T.remainingFraction(150, 300), 0.5);
  assert.equal(T.remainingFraction(300, 300), 0);
  assert.equal(T.remainingFraction(999, 300), 0);
  assert.equal(T.remainingFraction(-10, 300), 1);
  assert.equal(T.elapsedFraction(75, 300), 0.25);
});

test('a zero-length timer reads as finished, never NaN', () => {
  assert.equal(T.remainingFraction(0, 0), 0);
  assert.equal(T.remainingSeconds(0, 0), 0);
  assert.equal(T.isFinished(0, 0), false);
  assert.equal(T.isFinished(300, 300), true);
  assert.equal(T.isFinished(299, 300), false);
});

test('remainingSeconds and formatClock', () => {
  assert.equal(T.remainingSeconds(90, 300), 210);
  assert.equal(T.remainingSeconds(400, 300), 0);
  assert.equal(T.formatClock(300), '5:00');
  assert.equal(T.formatClock(7), '0:07');
  assert.equal(T.formatClock(750), '12:30');
  assert.equal(T.formatClock(59.2), '1:00');
  assert.equal(T.formatClock(0), '0:00');
});

test('formatMinutes speaks plainly', () => {
  assert.equal(T.formatMinutes(0), 'No set time');
  assert.equal(T.formatMinutes(1), '1 minute');
  assert.equal(T.formatMinutes(15), '15 minutes');
  assert.equal(T.formatMinutes(60), '1 h');
  assert.equal(T.formatMinutes(66), '1 h 6 min');
});

const steps = [
  { id: 'a', durationMin: 5 },
  { id: 'b', durationMin: 0 },
  { id: 'c', durationMin: 10 },
  { id: 'd', durationMin: 5 },
];

test('routineSegments splits elapsed time across steps', () => {
  assert.equal(T.totalDurationSec(steps), 20 * 60);

  let segs = T.routineSegments(steps, 0);
  assert.deepEqual(segs.map((s) => s.state), ['active', 'untimed', 'upcoming', 'upcoming']);
  assert.equal(segs[0].fraction, 0);

  segs = T.routineSegments(steps, 150); // halfway through step a
  assert.equal(segs[0].state, 'active');
  assert.equal(segs[0].fraction, 0.5);

  segs = T.routineSegments(steps, 5 * 60 + 300); // a done, halfway through c
  assert.deepEqual(segs.map((s) => s.state), ['done', 'untimed', 'active', 'upcoming']);
  assert.equal(segs[2].fraction, 0.5);

  segs = T.routineSegments(steps, 20 * 60);
  assert.deepEqual(segs.map((s) => s.state), ['done', 'untimed', 'done', 'done']);
  assert.ok(segs.every((s) => s.fraction === 1 || s.state === 'untimed'));
});
