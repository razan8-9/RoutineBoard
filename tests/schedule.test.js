'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/schedule.js');
const { sampleSchedule } = require('../src/sample.js');

function board() {
  return S.createSchedule('Morning', [
    S.createStep('wake', 'Wake up', 5, 'a'),
    S.createStep('clothes', 'Get dressed', 10, 'b'),
    S.createStep('breakfast', 'Eat breakfast', 15, 'c'),
    S.createStep('bus', 'Ride the bus', 20, 'd'),
  ]);
}
const ids = (sched) => sched.steps.map((s) => s.id);

test('createStep trims the label and clamps duration', () => {
  const step = S.createStep('custom', '  Feed the cat  ', -3, 'x');
  assert.equal(step.label, 'Feed the cat');
  assert.equal(step.durationMin, 0);
  assert.equal(step.done, false);
});

test('addStep appends by default and inserts at an index', () => {
  const sched = board();
  assert.deepEqual(ids(S.addStep(sched, S.createStep('teeth', 'Brush teeth', 3, 'e'))),
    ['a', 'b', 'c', 'd', 'e']);
  assert.deepEqual(ids(S.addStep(sched, S.createStep('teeth', 'Brush teeth', 3, 'e'), 1)),
    ['a', 'e', 'b', 'c', 'd']);
  assert.deepEqual(ids(sched), ['a', 'b', 'c', 'd'], 'original is not mutated');
});

test('moveStep reorders and clamps out-of-range targets', () => {
  assert.deepEqual(ids(S.moveStep(board(), 'a', 2)), ['b', 'c', 'a', 'd']);
  assert.deepEqual(ids(S.moveStep(board(), 'd', 0)), ['d', 'a', 'b', 'c']);
  assert.deepEqual(ids(S.moveStep(board(), 'a', 99)), ['b', 'c', 'd', 'a']);
  assert.deepEqual(ids(S.moveStep(board(), 'missing', 0)), ['a', 'b', 'c', 'd']);
});

test('nudgeStep moves one place and stops at the ends', () => {
  assert.deepEqual(ids(S.nudgeStep(board(), 'b', 1)), ['a', 'c', 'b', 'd']);
  assert.deepEqual(ids(S.nudgeStep(board(), 'a', -1)), ['a', 'b', 'c', 'd']);
  assert.deepEqual(ids(S.nudgeStep(board(), 'd', 1)), ['a', 'b', 'c', 'd']);
});

test('removeStep and updateStep keep the rest intact', () => {
  assert.deepEqual(ids(S.removeStep(board(), 'b')), ['a', 'c', 'd']);
  const renamed = S.updateStep(board(), 'b', { label: 'Pyjamas off, clothes on', id: 'hacked' });
  assert.equal(renamed.steps[1].label, 'Pyjamas off, clothes on');
  assert.equal(renamed.steps[1].id, 'b', 'id cannot be patched');
});

test('completion: toggle, progress, and reset', () => {
  let sched = board();
  sched = S.toggleStep(sched, 'a');
  sched = S.setStepDone(sched, 'b', true);
  assert.deepEqual(S.progress(sched), { done: 2, total: 4, fraction: 0.5, allDone: false });
  sched = S.toggleStep(sched, 'a');
  assert.equal(S.progress(sched).done, 1);
  sched = S.resetCompletion(sched);
  assert.equal(S.progress(sched).done, 0);
  const empty = S.progress(S.createSchedule('Empty', []));
  assert.deepEqual(empty, { done: 0, total: 0, fraction: 0, allDone: false });
});

test('firstThen derives first/next from the first unfinished step', () => {
  let sched = board();
  let ft = S.firstThen(sched);
  assert.equal(ft.first.id, 'a');
  assert.equal(ft.then.id, 'b');
  assert.equal(ft.remaining, 4);

  sched = S.setStepDone(sched, 'a', true);
  ft = S.firstThen(sched);
  assert.equal(ft.first.id, 'b');
  assert.equal(ft.then.id, 'c');

  // Ticking a later step early does not skip the board ahead.
  sched = S.setStepDone(sched, 'c', true);
  ft = S.firstThen(sched);
  assert.equal(ft.first.id, 'b');
  assert.equal(ft.then.id, 'c');
  assert.equal(ft.remaining, 2);
});

test('firstThen at the last step and when everything is done', () => {
  let sched = board();
  ['a', 'b', 'c'].forEach((id) => { sched = S.setStepDone(sched, id, true); });
  let ft = S.firstThen(sched);
  assert.equal(ft.first.id, 'd');
  assert.equal(ft.then, null);
  sched = S.setStepDone(sched, 'd', true);
  ft = S.firstThen(sched);
  assert.deepEqual(ft, { first: null, then: null, remaining: 0 });
  assert.equal(S.progress(sched).allDone, true);
});

test('totalDurationMin sums planned minutes', () => {
  assert.equal(S.totalDurationMin(board()), 50);
  assert.equal(S.totalDurationMin(sampleSchedule()), 66);
});

test('renameSchedule ignores a blank name', () => {
  assert.equal(S.renameSchedule(board(), '  School morning ').title, 'School morning');
  assert.equal(S.renameSchedule(board(), '   ').title, 'Morning');
});
