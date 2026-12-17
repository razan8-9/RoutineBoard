'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ST = require('../src/story.js');
const cards = require('../src/cards.js');

test('there are four templates, each with real pages and known cards', () => {
  assert.deepEqual(ST.TEMPLATES.map((t) => t.id),
    ['dentist-visit', 'riding-the-bus', 'new-classroom', 'haircut']);
  for (const template of ST.TEMPLATES) {
    assert.ok(template.pages.length >= 4, template.id);
    for (const page of template.pages) {
      assert.ok(cards.hasCard(page.cardId), `${template.id}: ${page.cardId}`);
      assert.ok(page.text.trim().length > 10);
    }
  }
});

test('instantiating a template deep-copies it with fresh ids', () => {
  let n = 0;
  const idFn = (prefix) => `${prefix}-${++n}`;
  const a = ST.instantiateTemplate('dentist-visit', idFn);
  const b = ST.instantiateTemplate('dentist-visit', idFn);
  assert.equal(a.title, 'Going to the dentist');
  assert.equal(a.templateId, 'dentist-visit');
  assert.notEqual(a.id, b.id);
  assert.notEqual(a.pages[0].id, b.pages[0].id);

  const edited = ST.updatePage(a, a.pages[0].id, { text: 'We drive to Dr. Levi.' });
  assert.equal(edited.pages[0].text, 'We drive to Dr. Levi.');
  assert.equal(b.pages[0].text, ST.getTemplate('dentist-visit').pages[0].text,
    'editing one copy leaves the other and the template untouched');
  assert.equal(ST.instantiateTemplate('nope'), null);
});

test('createStory always has at least one page', () => {
  const story = ST.createStory('My story', [], 's1');
  assert.equal(story.pages.length, 1);
});

test('page add, move, nudge, and remove', () => {
  let story = ST.instantiateTemplate('riding-the-bus');
  const firstId = story.pages[0].id;
  story = ST.addPage(story, ST.createPage('home', 'Then we are home.', 'extra'));
  assert.equal(story.pages.at(-1).id, 'extra');
  story = ST.movePage(story, 'extra', 0);
  assert.equal(story.pages[0].id, 'extra');
  story = ST.nudgePage(story, 'extra', 1);
  assert.equal(story.pages[1].id, 'extra');
  assert.equal(story.pages[0].id, firstId);
  story = ST.removePage(story, 'extra');
  assert.ok(!story.pages.some((p) => p.id === 'extra'));
});

test('a story cannot be emptied by deleting its last page', () => {
  const story = ST.createStory('One page', [ST.createPage('calm', 'Hello.', 'p1')], 's1');
  assert.equal(ST.removePage(story, 'p1').pages.length, 1);
});

test('updatePage changes words and picture but not the id', () => {
  const story = ST.createStory('S', [ST.createPage('bus', 'Old.', 'p1')], 's1');
  const next = ST.updatePage(story, 'p1', { cardId: 'car', text: 'New.', id: 'hacked' });
  assert.deepEqual(next.pages[0], { id: 'p1', cardId: 'car', text: 'New.' });
  assert.equal(story.pages[0].text, 'Old.', 'original is not mutated');
});

test('readerPage clamps position and reports ends', () => {
  const story = ST.instantiateTemplate('haircut');
  assert.equal(ST.readerPage(story, -5).index, 0);
  assert.equal(ST.readerPage(story, -5).isFirst, true);
  const last = ST.readerPage(story, 999);
  assert.equal(last.index, story.pages.length - 1);
  assert.equal(last.isLast, true);
  assert.equal(last.total, story.pages.length);
});
