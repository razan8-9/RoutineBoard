'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const cards = require('../src/cards.js');
const storage = require('../src/storage.js');
const validation = require('../src/validation.js');
const { sampleState, sampleSchedule } = require('../src/sample.js');
const ST = require('../src/story.js');

test('card library: unique ids, labels, colours, SVG shapes, no emoji', () => {
  const ids = new Set(cards.CARDS.map((c) => c.id));
  assert.equal(ids.size, cards.CARDS.length);
  assert.ok(cards.CARDS.length >= 24);
  for (const card of cards.CARDS) {
    assert.ok(card.label.trim(), card.id);
    assert.match(card.bg, /^#[0-9a-f]{6}$/i);
    assert.match(card.ink, /^#[0-9a-f]{6}$/i);
    assert.match(card.icon, /<(circle|rect|line|path)/);
    assert.doesNotMatch(card.label + card.icon, /\p{Extended_Pictographic}/u, card.id);
  }
  assert.match(cards.iconSvg('bus'), /^<svg .*viewBox="0 0 64 64"/);
  assert.equal(cards.getCard('unknown-card').id, 'custom');
});

test('sample morning routine is valid and uses known cards', () => {
  const sched = sampleSchedule();
  assert.equal(validation.validateSchedule(sched).ok, true);
  assert.equal(sched.steps.length, 8);
  assert.ok(sched.steps.every((s) => cards.hasCard(s.cardId) && !s.done));
});

test('export/import round-trips a full board', () => {
  const state = sampleState();
  const story = ST.instantiateTemplate('new-classroom');
  state.stories = [story];
  state.activeStoryId = story.id;
  state.settings = { theme: 'contrast', showTimerNumbers: false, reduceMotion: true };
  state.schedule.steps[0].done = true;

  const text = storage.serializeState(state);
  const result = storage.parseImport(text);
  assert.equal(result.ok, true, result.errors.join(' '));
  assert.deepEqual(result.state, state);
});

test('import rejects broken files with plain-language errors', () => {
  assert.equal(storage.parseImport('not json').ok, false);
  assert.match(storage.parseImport('not json').errors[0], /not valid JSON/);
  assert.equal(storage.parseImport('{"version": 99}').ok, false);
  assert.match(storage.parseImport('{"version": 99}').errors.join(' '), /version/);

  const bad = sampleState();
  bad.schedule.steps[0].label = '';
  bad.schedule.steps[1].durationMin = 9999;
  const result = storage.parseImport(JSON.stringify(bad));
  assert.equal(result.ok, false);
  assert.match(result.errors.join(' '), /label cannot be empty/);
  assert.match(result.errors.join(' '), /duration/);
});

test('validation catches duplicate ids and empty stories', () => {
  const sched = sampleSchedule();
  sched.steps[1].id = sched.steps[0].id;
  const check = validation.validateSchedule(sched);
  assert.equal(check.ok, false);
  assert.match(check.errors.join(' '), /share the id/);

  const storyCheck = validation.validateStory({ id: 's', title: 'T', pages: [] });
  assert.equal(storyCheck.ok, false);
  assert.match(storyCheck.errors.join(' '), /at least one page/);
});

test('normalizeState fills defaults and drops a stale active story', () => {
  const state = storage.normalizeState({
    version: 1,
    schedule: sampleSchedule(),
    stories: [],
    activeStoryId: 'gone',
    settings: { theme: 'neon' },
  });
  assert.equal(state.activeStoryId, null);
  assert.deepEqual(state.settings, { theme: 'calm', showTimerNumbers: true, reduceMotion: false });
  assert.equal(storage.normalizeState(null).schedule.title, 'Morning routine');
});

test('save/load through a storage stub; failures stay quiet', () => {
  const backing = {};
  const stub = {
    getItem: (k) => (k in backing ? backing[k] : null),
    setItem: (k, v) => { backing[k] = v; },
  };
  assert.equal(storage.load(stub), null);
  assert.equal(storage.save(stub, sampleState()), true);
  assert.equal(storage.load(stub).schedule.title, 'Morning routine');

  backing[storage.STORAGE_KEY] = '{broken';
  assert.equal(storage.load(stub), null, 'corrupt saved data falls back instead of crashing');

  const full = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
  assert.equal(storage.save(full, sampleState()), false);
});
