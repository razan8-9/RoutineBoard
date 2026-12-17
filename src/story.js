'use strict';
/*
 * Social story model and templates.
 *
 * A story is a short sequence of pages; each page pairs one pictogram
 * with one or two calm, concrete sentences about what will happen.
 * Templates are starting points a family or teacher edits to match the
 * real place and people — instantiating one always deep-copies it, so
 * editing a copy never changes the template or another copy.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RoutineBoard = root.RoutineBoard || {};
  root.RoutineBoard.story = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  let counter = 0;
  function defaultId(prefix) {
    counter += 1;
    return `${prefix}-${Date.now().toString(36)}-${counter}`;
  }

  const TEMPLATES = [
    {
      id: 'dentist-visit',
      title: 'Going to the dentist',
      blurb: 'A check-up visit, step by step.',
      pages: [
        { cardId: 'car', text: 'Today I am going to the dentist. A grown-up I know will come with me.' },
        { cardId: 'wait', text: 'First we wait in the waiting room. I can look at a book or hold my toy.' },
        { cardId: 'dentist', text: 'The dentist will say hello. The dentist helps keep my teeth healthy.' },
        { cardId: 'quiet', text: 'I will sit in a big chair that leans back. I can wear headphones if the sounds bother me.' },
        { cardId: 'teeth', text: 'The dentist will look at my teeth with a small mirror and count them.' },
        { cardId: 'finished', text: 'When the dentist is finished, I can sit up. Then we go home.' },
      ],
    },
    {
      id: 'riding-the-bus',
      title: 'Riding the bus',
      blurb: 'Waiting, getting on, and getting off.',
      pages: [
        { cardId: 'backpack', text: 'I will take my bag and wait at the bus stop with a grown-up.' },
        { cardId: 'wait', text: 'We wait until we see the bus coming. Waiting can take a few minutes.' },
        { cardId: 'bus', text: 'When the bus stops, the door opens. I step up and find a seat.' },
        { cardId: 'quiet', text: 'On the bus I sit in my seat. I can look out of the window.' },
        { cardId: 'finished', text: 'When we get to our stop, I stand up and step down carefully. We are there.' },
      ],
    },
    {
      id: 'new-classroom',
      title: 'My new classroom',
      blurb: 'Meeting a new room and a new teacher.',
      pages: [
        { cardId: 'school', text: 'I am going to a new classroom. It is in my school.' },
        { cardId: 'backpack', text: 'I will hang my bag on a hook. My hook might have my name on it.' },
        { cardId: 'classroom', text: 'The room will have tables, chairs, and pictures on the walls.' },
        { cardId: 'book', text: 'My teacher will show me where to sit. I can ask for help if I need it.' },
        { cardId: 'calm', text: 'If I need a break, I can go to the calm corner for a little while.' },
        { cardId: 'home', text: 'At the end of the day, I will pack my bag and go home.' },
      ],
    },
    {
      id: 'haircut',
      title: 'Getting a haircut',
      blurb: 'The chair, the cape, and the buzzing sound.',
      pages: [
        { cardId: 'car', text: 'Today I am going to get my hair cut. A grown-up I know will stay with me.' },
        { cardId: 'wait', text: 'We might wait a little while. I can watch or hold my toy.' },
        { cardId: 'haircut', text: 'I will sit in a chair and wear a cape so hair does not get on my clothes.' },
        { cardId: 'quiet', text: 'The clippers make a buzzing sound and might tickle. I can ask for a break.' },
        { cardId: 'finished', text: 'When it is finished, the cape comes off and I can look in the mirror.' },
      ],
    },
  ];

  function createPage(cardId, text, id) {
    return { id: id || defaultId('page'), cardId: cardId || 'custom', text: text || '' };
  }

  function createStory(title, pages, id) {
    return {
      id: id || defaultId('story'),
      title: title || 'My story',
      pages: pages && pages.length ? pages.slice() : [createPage('calm', 'Write the first page here.')],
    };
  }

  function getTemplate(templateId) {
    return TEMPLATES.find((t) => t.id === templateId) || null;
  }

  /** Deep-copy a template into an editable story with fresh ids. */
  function instantiateTemplate(templateId, idFn) {
    const template = getTemplate(templateId);
    if (!template) return null;
    const nextId = idFn || defaultId;
    return {
      id: nextId('story'),
      title: template.title,
      templateId: template.id,
      pages: template.pages.map((page) => ({
        id: nextId('page'),
        cardId: page.cardId,
        text: page.text,
      })),
    };
  }

  function addPage(story, page, index) {
    const pages = story.pages.slice();
    const at = index === undefined ? pages.length : Math.min(Math.max(0, index), pages.length);
    pages.splice(at, 0, page);
    return { ...story, pages };
  }

  function removePage(story, pageId) {
    if (story.pages.length <= 1) return story; // a story keeps at least one page
    return { ...story, pages: story.pages.filter((pg) => pg.id !== pageId) };
  }

  function updatePage(story, pageId, patch) {
    return {
      ...story,
      pages: story.pages.map((pg) => (pg.id === pageId ? { ...pg, ...patch, id: pg.id } : pg)),
    };
  }

  function movePage(story, pageId, toIndex) {
    const from = story.pages.findIndex((pg) => pg.id === pageId);
    if (from === -1) return story;
    const pages = story.pages.slice();
    const [page] = pages.splice(from, 1);
    const at = Math.min(Math.max(0, toIndex), pages.length);
    pages.splice(at, 0, page);
    return { ...story, pages };
  }

  function nudgePage(story, pageId, delta) {
    const from = story.pages.findIndex((pg) => pg.id === pageId);
    if (from === -1) return story;
    return movePage(story, pageId, from + delta);
  }

  function renameStory(story, title) {
    return { ...story, title: (title || '').trim() || story.title };
  }

  /** Clamp a reader position into range; returns page + neighbours info. */
  function readerPage(story, index) {
    const total = story.pages.length;
    const at = Math.min(Math.max(0, index || 0), Math.max(0, total - 1));
    return {
      page: story.pages[at] || null,
      index: at,
      total,
      isFirst: at === 0,
      isLast: at === total - 1,
    };
  }

  return {
    TEMPLATES,
    createPage,
    createStory,
    getTemplate,
    instantiateTemplate,
    addPage,
    removePage,
    updatePage,
    movePage,
    nudgePage,
    renameStory,
    readerPage,
  };
});
