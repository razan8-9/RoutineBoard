'use strict';
/*
 * RoutineBoard UI. All rules live in the model modules (schedule,
 * story, timer, validation, storage); this file only renders state
 * and turns clicks/keys into model calls. Rendering is whole-view
 * innerHTML plus event delegation — with a board this size that is
 * simpler and more predictable than incremental DOM patching, and the
 * timer updates its bar directly so it never triggers a re-render.
 */
(function () {
  const RB = window.RoutineBoard;
  const { cards, schedule: S, story: ST, timer: T, storage, sample } = RB;

  // ---------- state ----------
  function seedState() {
    const state = sample.sampleState();
    const story = ST.instantiateTemplate('dentist-visit');
    state.stories = [story];
    state.activeStoryId = story.id;
    return state;
  }

  let state = storage.load(window.localStorage) || seedState();
  let view = 'schedule';
  let editMode = false;
  let reader = null; // { index } while reading the active story
  let dragStepId = null;

  const timer = {
    target: 'routine', // 'routine' or a step id
    minutes: null,     // null = use the target's planned duration
    elapsedBase: 0,    // seconds banked before the current run
    startedAt: null,   // performance.now() when the current run began
    running: false,
    announcedFinish: false,
  };

  const appEl = document.getElementById('app');
  const statusEl = document.getElementById('status');

  function save() { storage.save(window.localStorage, state); }

  function setStatus(message, isError) {
    statusEl.textContent = message || '';
    statusEl.className = 'status' + (isError ? ' error' : '');
  }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function picHtml(cardId) {
    const card = cards.getCard(cardId);
    return `<span class="pic" style="background:${card.bg};color:${card.ink}">${cards.iconSvg(cardId)}</span>`;
  }

  function activeStory() {
    return state.stories.find((s) => s.id === state.activeStoryId) || state.stories[0] || null;
  }

  function replaceStory(next) {
    state = {
      ...state,
      stories: state.stories.map((s) => (s.id === next.id ? next : s)),
      activeStoryId: next.id,
    };
  }

  // ---------- schedule view ----------
  function stepCardHtml(step, index, nextId) {
    const classes = ['step-card'];
    if (step.done) classes.push('is-done');
    if (step.id === nextId) classes.push('is-next');
    const meta = step.durationMin ? T.formatMinutes(step.durationMin) : 'No set time';
    let edit = '';
    if (editMode) {
      const options = cards.CARDS.map((card) =>
        `<option value="${card.id}"${card.id === step.cardId ? ' selected' : ''}>${esc(card.label)}</option>`).join('');
      edit = `
      <div class="step-edit">
        <span class="drag-handle" draggable="true" data-drag="${step.id}"
          title="Drag to reorder, or use the move buttons">Drag to reorder</span>
        <label>Words
          <input type="text" data-step-label="${step.id}" value="${esc(step.label)}" maxlength="80">
        </label>
        <label>Picture
          <select data-step-card="${step.id}">${options}</select>
        </label>
        <label>Minutes (0 = no set time)
          <input type="number" data-step-minutes="${step.id}" value="${step.durationMin}" min="0" max="240" step="1">
        </label>
        <div class="row">
          <button type="button" class="small" data-action="move-step" data-id="${step.id}" data-delta="-1"
            ${index === 0 ? 'disabled' : ''} aria-label="Move ${esc(step.label)} earlier">← Earlier</button>
          <button type="button" class="small" data-action="move-step" data-id="${step.id}" data-delta="1"
            ${index === state.schedule.steps.length - 1 ? 'disabled' : ''} aria-label="Move ${esc(step.label)} later">Later →</button>
          <button type="button" class="small danger" data-action="delete-step" data-id="${step.id}">Delete</button>
        </div>
      </div>`;
    }
    return `
    <article class="${classes.join(' ')}" data-step-card="${step.id}"
      ${editMode ? `tabindex="0" aria-label="Step ${index + 1}: ${esc(step.label)}. Press Alt plus arrow keys to reorder."` : ''}>
      <span class="step-number" aria-hidden="true">${index + 1}</span>
      ${picHtml(step.cardId)}
      <p class="step-label">${esc(step.label)}</p>
      <p class="step-meta">${esc(meta)}</p>
      <button type="button" class="done-button" data-action="toggle-step" data-id="${step.id}"
        aria-pressed="${step.done}" aria-label="Mark ${esc(step.label)} ${step.done ? 'not done' : 'done'}">
        ${step.done ? '✓ Done' : 'Mark done'}
      </button>
      ${edit}
    </article>`;
  }

  function scheduleView() {
    const sched = state.schedule;
    const prog = S.progress(sched);
    const ft = S.firstThen(sched);
    const totalMin = S.totalDurationMin(sched);
    const board = sched.steps.length
      ? `<div class="board">${sched.steps.map((s, i) => stepCardHtml(s, i, ft.first && ft.first.id)).join('')}</div>`
      : '<p class="empty-note">No steps yet. Turn on Edit board and add picture cards below.</p>';

    const library = editMode ? `
      <section class="panel" aria-labelledby="library-h">
        <h3 id="library-h">Add a step</h3>
        <p class="hint">Tap a picture to add it to the end of the routine. You can rename it and set its minutes on the card.</p>
        <div class="library">
          ${cards.CARDS.map((card) => `
            <button type="button" data-action="add-card" data-id="${card.id}"
              aria-label="Add step: ${esc(card.label)}">
              ${picHtml(card.id)}<span>${esc(card.label)}</span>
            </button>`).join('')}
        </div>
        <form class="custom-step" id="custom-step-form">
          <input type="text" id="custom-step-text" maxlength="80"
            placeholder="Or write your own step, e.g. Feed the cat" aria-label="Custom step words">
          <button type="submit" class="primary">Add my step</button>
        </form>
      </section>` : '';

    return `
    <section class="panel" aria-labelledby="sched-title">
      <div class="toolbar" style="margin-top:0">
        <input type="text" class="title-input" id="sched-title" data-schedule-title
          value="${esc(sched.title)}" maxlength="80" aria-label="Routine name">
        <span class="spacer"></span>
        <button type="button" data-action="toggle-edit" aria-pressed="${editMode}">
          ${editMode ? '✓ Finished editing' : '✎ Edit board'}</button>
        <button type="button" data-action="reset-checks">Reset ticks</button>
        <button type="button" data-action="print-schedule">Print schedule</button>
      </div>
      <div class="progress-wrap">
        <div class="progress-track" role="progressbar" aria-label="Routine progress"
          aria-valuemin="0" aria-valuemax="${prog.total}" aria-valuenow="${prog.done}">
          <div class="progress-fill" style="width:${Math.round(prog.fraction * 100)}%"></div>
        </div>
        <span class="progress-text">${prog.total ? `${prog.done} of ${prog.total} done` : 'No steps yet'}</span>
      </div>
      <p class="hint">${prog.allDone
        ? 'All finished. Well done.'
        : ft.first ? `Next up: <strong>${esc(ft.first.label)}</strong>.` : ''}
        ${totalMin ? ` Planned time: about ${esc(T.formatMinutes(totalMin))}.` : ''}</p>
      ${board}
    </section>
    ${library}
    <section class="panel" aria-labelledby="board-file-h">
      <h3 id="board-file-h">Save, move, or start over</h3>
      <p class="hint">The board saves automatically on this device. Export makes a file you can
      import on another device; importing replaces the board on this device.</p>
      <div class="toolbar">
        <button type="button" data-action="export">Export board (.json)</button>
        <button type="button" data-action="import">Import board…</button>
        <input type="file" id="import-file" accept="application/json,.json" hidden>
        <span class="spacer"></span>
        <button type="button" data-action="reset-sample">Reset to sample morning</button>
        <button type="button" class="danger" data-action="clear-steps">Clear all steps</button>
      </div>
    </section>`;
  }

  // ---------- first–then view ----------
  function ftCard(word, step, emptyText) {
    if (!step) {
      return `<div class="ft-card"><p class="ft-word">${word}</p><p class="ft-empty">${emptyText}</p></div>`;
    }
    return `
    <div class="ft-card ${word === 'First' ? 'first' : ''}">
      <p class="ft-word">${word}</p>
      ${picHtml(step.cardId)}
      <p class="ft-label">${esc(step.label)}</p>
      <p class="step-meta">${step.durationMin ? esc(T.formatMinutes(step.durationMin)) : ''}</p>
    </div>`;
  }

  function firstThenView() {
    const ft = S.firstThen(state.schedule);
    const body = ft.first ? `
      <div class="first-then">
        ${ftCard('First', ft.first, '')}
        <span class="ft-arrow" aria-hidden="true">→</span>
        ${ftCard('Then', ft.then, 'All finished after this one.')}
      </div>
      <div class="toolbar" style="justify-content:center">
        <button type="button" class="primary" data-action="ft-done" data-id="${ft.first.id}">
          ✓ Finished “${esc(ft.first.label)}”</button>
        <button type="button" data-action="reset-checks">Start the routine again</button>
      </div>
      <p class="hint" style="text-align:center">${ft.remaining} step${ft.remaining === 1 ? '' : 's'} left in “${esc(state.schedule.title)}”.</p>`
      : `
      <div class="first-then">
        ${ftCard('First', null, state.schedule.steps.length ? 'Everything is done.' : 'Add steps on the Schedule tab first.')}
        <span class="ft-arrow" aria-hidden="true">→</span>
        ${ftCard('Then', null, state.schedule.steps.length ? 'Well done.' : '')}
      </div>
      ${state.schedule.steps.length ? `<div class="toolbar" style="justify-content:center">
        <button type="button" class="primary" data-action="reset-checks">Start the routine again</button></div>` : ''}`;
    return `<section class="panel" aria-labelledby="ft-h">
      <h2 id="ft-h">First – Then</h2>
      <p class="hint">Two cards only: what is happening now, and what comes next.
      Finishing the first card moves the board on by itself.</p>
      ${body}
    </section>`;
  }

  // ---------- timer view ----------
  function timerPlannedSec() {
    if (timer.minutes !== null) return timer.minutes * 60;
    if (timer.target === 'routine') return T.totalDurationSec(state.schedule.steps);
    const step = state.schedule.steps.find((s) => s.id === timer.target);
    return step ? step.durationMin * 60 : 0;
  }

  function timerElapsedSec() {
    const running = timer.running && timer.startedAt !== null
      ? (performance.now() - timer.startedAt) / 1000 : 0;
    return timer.elapsedBase + running;
  }

  function timerTargetLabel() {
    if (timer.target === 'routine') return `the whole routine (${state.schedule.title})`;
    const step = state.schedule.steps.find((s) => s.id === timer.target);
    return step ? `“${step.label}”` : 'this step';
  }

  function timerView() {
    const planned = timerPlannedSec();
    const elapsed = timerElapsedSec();
    const remaining = T.remainingSeconds(elapsed, planned);
    const finished = T.isFinished(elapsed, planned);
    const pct = Math.round(T.remainingFraction(elapsed, planned) * 100);
    const showNumbers = state.settings.showTimerNumbers;

    const targets = [
      `<button type="button" data-action="timer-target" data-id="routine"
        aria-pressed="${timer.target === 'routine'}">Whole routine</button>`,
      ...state.schedule.steps.map((s) =>
        `<button type="button" data-action="timer-target" data-id="${s.id}"
          aria-pressed="${timer.target === s.id}">${esc(s.label)}</button>`),
    ].join('');

    let segments = '';
    if (timer.target === 'routine' && state.schedule.steps.length) {
      const segs = T.routineSegments(state.schedule.steps, elapsed);
      segments = `<div class="segment-list" aria-label="Time in each step">
        ${state.schedule.steps.map((s, i) => {
          const seg = segs[i];
          const width = seg.state === 'done' ? 0
            : seg.state === 'active' ? Math.round((1 - seg.fraction) * 100) : 100;
          const meta = seg.state === 'untimed' ? 'no set time'
            : seg.state === 'done' ? 'time done'
            : seg.state === 'active' ? 'now' : T.formatMinutes(s.durationMin);
          return `<div class="segment" data-state="${seg.state}">
            <span>${esc(s.label)}</span>
            <span class="track"><span class="fill" data-segment-fill="${s.id}" style="display:block;width:${width}%"></span></span>
            <span class="seg-meta" data-segment-meta="${s.id}">${esc(meta)}</span>
          </div>`;
        }).join('')}
      </div>`;
    }

    return `<section class="panel" aria-labelledby="timer-h">
      <h2 id="timer-h">Visual timer</h2>
      <p class="hint">The bar shrinks as time passes, so “how much is left” is visible
      without reading numbers. Numbers are optional.</p>
      <h3>Time for</h3>
      <div class="timer-targets">${targets}</div>
      <div class="toolbar">
        <label>Minutes
          <input type="number" id="timer-minutes" min="0" max="240" step="1"
            value="${Math.round(planned / 60)}" style="width:6rem">
        </label>
        <label class="control check">
          <input type="checkbox" id="timer-numbers" ${showNumbers ? 'checked' : ''}>
          <span>Show numbers</span>
        </label>
      </div>
      <p class="timer-readout" id="timer-readout" ${showNumbers ? '' : 'hidden'}>
        ${finished ? 'Finished' : esc(T.formatClock(remaining)) + ' left'}</p>
      <p class="timer-readout" id="timer-word" ${showNumbers ? 'hidden' : ''}>
        ${finished ? 'Finished' : 'Time left for ' + esc(timerTargetLabel())}</p>
      <div class="timer-bar-track" role="progressbar" aria-label="Time remaining"
        aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" id="timer-bar">
        <div class="timer-bar-fill${finished ? ' finished' : ''}" id="timer-fill" style="width:${pct}%"></div>
      </div>
      <div class="toolbar" style="justify-content:center">
        <button type="button" class="primary" data-action="timer-start" ${planned === 0 ? 'disabled' : ''}>
          ${timer.running ? 'Pause' : (elapsed > 0 && !finished ? 'Keep going' : 'Start')}</button>
        <button type="button" data-action="timer-reset">Reset timer</button>
      </div>
      ${planned === 0 ? '<p class="hint" style="text-align:center">Set some minutes above, or give the step a duration on the Schedule tab.</p>' : ''}
      ${segments}
    </section>`;
  }

  function paintTimer() {
    const fill = document.getElementById('timer-fill');
    if (!fill) return;
    const planned = timerPlannedSec();
    const elapsed = timerElapsedSec();
    const finished = T.isFinished(elapsed, planned);
    const pct = T.remainingFraction(elapsed, planned) * 100;
    fill.style.width = pct + '%';
    fill.classList.toggle('finished', finished);
    const bar = document.getElementById('timer-bar');
    if (bar) bar.setAttribute('aria-valuenow', String(Math.round(pct)));
    const readout = document.getElementById('timer-readout');
    if (readout && !readout.hidden) {
      readout.textContent = finished
        ? 'Finished'
        : T.formatClock(T.remainingSeconds(elapsed, planned)) + ' left';
    }
    const word = document.getElementById('timer-word');
    if (word && !word.hidden) {
      word.textContent = finished ? 'Finished' : 'Time left for ' + timerTargetLabel();
    }
    if (timer.target === 'routine') {
      const segs = T.routineSegments(state.schedule.steps, elapsed);
      segs.forEach((seg) => {
        const el = document.querySelector(`[data-segment-fill="${seg.stepId}"]`);
        if (el) {
          el.style.width = (seg.state === 'done' ? 0
            : seg.state === 'active' ? (1 - seg.fraction) * 100 : 100) + '%';
        }
      });
    }
    if (finished && timer.running) {
      timer.running = false;
      timer.elapsedBase = planned;
      timer.startedAt = null;
      if (!timer.announcedFinish) {
        timer.announcedFinish = true;
        setStatus('Timer finished.');
      }
      render(); // refresh Start/Pause wording once, at the end
    }
  }

  window.setInterval(() => { if (timer.running) paintTimer(); }, 250);

  // ---------- stories view ----------
  function storiesView() {
    const story = activeStory();
    if (reader && story) return readerView(story);

    const templates = ST.TEMPLATES.map((t) => {
      const first = t.pages[0];
      return `<article class="template-card">
        ${picHtml(first.cardId)}
        <h3>${esc(t.title)}</h3>
        <p>${esc(t.blurb)} ${t.pages.length} pages.</p>
        <button type="button" data-action="add-template" data-id="${t.id}">Use this story</button>
      </article>`;
    }).join('');

    const list = state.stories.length
      ? `<div class="story-list">${state.stories.map((s) =>
          `<button type="button" data-action="select-story" data-id="${s.id}"
            aria-pressed="${story && s.id === story.id}">${esc(s.title)}</button>`).join('')}</div>`
      : '<p class="hint">No stories yet. Start from a template above, or write your own.</p>';

    let editor = '';
    if (story) {
      const cardOptions = (selected) => cards.CARDS.map((card) =>
        `<option value="${card.id}"${card.id === selected ? ' selected' : ''}>${esc(card.label)}</option>`).join('');
      editor = `
      <section class="panel" aria-labelledby="story-editor-h">
        <div class="toolbar" style="margin-top:0">
          <input type="text" class="title-input" data-story-title value="${esc(story.title)}"
            maxlength="80" aria-label="Story title">
          <span class="spacer"></span>
          <button type="button" class="primary" data-action="open-reader">Read together</button>
          <button type="button" data-action="print-story">Print story</button>
          <button type="button" class="danger" data-action="delete-story" data-id="${story.id}">Delete story</button>
        </div>
        <p class="hint" id="story-editor-h">Edit the words so they match the real place and
        people. Short, concrete sentences work best: what will happen, in order.</p>
        ${story.pages.map((page, i) => `
        <article class="page-editor">
          <div>${picHtml(page.cardId)}<p class="page-number" style="text-align:center">Page ${i + 1} of ${story.pages.length}</p></div>
          <div class="fields">
            <label>Picture
              <select data-page-card="${page.id}">${cardOptions(page.cardId)}</select>
            </label>
            <label>Words
              <textarea data-page-text="${page.id}" maxlength="500">${esc(page.text)}</textarea>
            </label>
            <div class="row">
              <button type="button" class="small" data-action="move-page" data-id="${page.id}" data-delta="-1"
                ${i === 0 ? 'disabled' : ''}>↑ Earlier</button>
              <button type="button" class="small" data-action="move-page" data-id="${page.id}" data-delta="1"
                ${i === story.pages.length - 1 ? 'disabled' : ''}>Later ↓</button>
              <button type="button" class="small danger" data-action="delete-page" data-id="${page.id}"
                ${story.pages.length <= 1 ? 'disabled' : ''}>Delete page</button>
            </div>
          </div>
        </article>`).join('')}
        <button type="button" data-action="add-page">+ Add a page</button>
      </section>`;
    }

    return `
    <section class="panel" aria-labelledby="templates-h">
      <h2 id="templates-h">Social stories</h2>
      <p class="hint">A social story walks through something new, one calm page at a time,
      before it happens. Start from a template and make it yours.</p>
      <div class="template-grid">${templates}</div>
      <div class="toolbar">
        <button type="button" data-action="new-story">Write my own story</button>
      </div>
      <h3>My stories</h3>
      ${list}
    </section>
    ${editor}`;
  }

  function readerView(story) {
    const { page, index, total, isFirst, isLast } = ST.readerPage(story, reader.index);
    reader.index = index;
    return `<section class="panel reader" aria-labelledby="reader-h">
      <h2 id="reader-h">${esc(story.title)}</h2>
      ${picHtml(page.cardId)}
      <p class="reader-text">${esc(page.text)}</p>
      <div class="reader-nav">
        <button type="button" data-action="reader-prev" ${isFirst ? 'disabled' : ''}>← Back</button>
        <span class="reader-count" aria-live="polite">Page ${index + 1} of ${total}</span>
        ${isLast
          ? '<button type="button" class="primary" data-action="close-reader">The end ✓</button>'
          : '<button type="button" class="primary" data-action="reader-next">Next →</button>'}
        <button type="button" data-action="close-reader">Close</button>
      </div>
      <p class="hint">Arrow keys turn the pages too.</p>
    </section>`;
  }

  // ---------- print ----------
  function buildPrintSheet(kind) {
    const sheet = document.getElementById('print-sheet');
    if (kind === 'story') {
      const story = activeStory();
      if (!story) return false;
      sheet.innerHTML = `<h1>${esc(story.title)}</h1>
        <p class="print-sub">A story to read together, one page at a time.</p>
        ${story.pages.map((page, i) => `
          <div class="print-page">${picHtml(page.cardId)}
            <p>${esc(page.text)}</p>
            <p class="page-num">Page ${i + 1} of ${story.pages.length}</p>
          </div>`).join('')}`;
    } else {
      const sched = state.schedule;
      sheet.innerHTML = `<h1>${esc(sched.title)}</h1>
        <p class="print-sub">Tick each box as you finish the step.</p>
        <div class="print-steps">
        ${sched.steps.map((step, i) => `
          <div class="print-step">
            <p class="num">Step ${i + 1}</p>
            ${picHtml(step.cardId)}
            <p class="label">${esc(step.label)}</p>
            <p class="meta">${step.durationMin ? esc(T.formatMinutes(step.durationMin)) : ''}</p>
            <div class="tick" aria-hidden="true"></div>
          </div>`).join('')}
        </div>`;
    }
    return true;
  }

  // ---------- render ----------
  function render() {
    document.body.dataset.theme = state.settings.theme;
    document.body.dataset.motion = state.settings.reduceMotion ? 'reduced' : 'auto';
    document.getElementById('theme-select').value = state.settings.theme;
    document.getElementById('motion-toggle').checked = state.settings.reduceMotion;
    document.querySelectorAll('.tab').forEach((tab) => {
      if (tab.dataset.view === view) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    appEl.innerHTML = view === 'schedule' ? scheduleView()
      : view === 'first-then' ? firstThenView()
      : view === 'timer' ? timerView()
      : storiesView();
  }

  function update(nextState, message) {
    state = nextState;
    save();
    render();
    if (message) setStatus(message);
  }

  // ---------- actions ----------
  const actions = {
    'toggle-edit': () => { editMode = !editMode; render(); },
    'toggle-step': (el) => {
      const next = S.toggleStep(state.schedule, el.dataset.id);
      const step = next.steps.find((s) => s.id === el.dataset.id);
      update({ ...state, schedule: next },
        step.done ? `Done: ${step.label}.` : `Not done yet: ${step.label}.`);
    },
    'ft-done': (el) => {
      const next = S.setStepDone(state.schedule, el.dataset.id, true);
      const ft = S.firstThen(next);
      update({ ...state, schedule: next },
        ft.first ? `Next: ${ft.first.label}.` : 'All finished. Well done.');
    },
    'reset-checks': () => update(
      { ...state, schedule: S.resetCompletion(state.schedule) }, 'Ticks cleared. Ready to start again.'),
    'add-card': (el) => {
      const card = cards.getCard(el.dataset.id);
      const step = S.createStep(card.id, card.label, 5);
      update({ ...state, schedule: S.addStep(state.schedule, step) }, `Added “${card.label}”.`);
    },
    'delete-step': (el) => {
      const step = state.schedule.steps.find((s) => s.id === el.dataset.id);
      update({ ...state, schedule: S.removeStep(state.schedule, el.dataset.id) },
        step ? `Removed “${step.label}”.` : 'Step removed.');
    },
    'move-step': (el) => {
      update({ ...state, schedule: S.nudgeStep(state.schedule, el.dataset.id, Number(el.dataset.delta)) });
      const card = appEl.querySelector(`[data-step-card="${el.dataset.id}"]`);
      if (card) card.focus();
    },
    'clear-steps': () => {
      if (!state.schedule.steps.length) return;
      if (window.confirm('Remove every step from this routine? Stories are kept.')) {
        update({ ...state, schedule: S.createSchedule(state.schedule.title, []) }, 'Routine cleared.');
      }
    },
    'reset-sample': () => {
      if (window.confirm('Replace the board with the sample morning routine and starter story?')) {
        reader = null;
        update(seedState(), 'Back to the sample morning routine.');
      }
    },
    'export': () => {
      const blob = new Blob([storage.serializeState(state)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'routineboard.json';
      a.click();
      URL.revokeObjectURL(url);
      setStatus('Board exported as routineboard.json.');
    },
    'import': () => document.getElementById('import-file').click(),
    'print-schedule': () => { buildPrintSheet('schedule'); window.print(); },
    'print-story': () => { if (buildPrintSheet('story')) window.print(); },

    'timer-target': (el) => {
      timer.target = el.dataset.id;
      timer.minutes = null;
      timer.elapsedBase = 0;
      timer.running = false;
      timer.startedAt = null;
      timer.announcedFinish = false;
      render();
    },
    'timer-start': () => {
      if (timer.running) {
        timer.elapsedBase = timerElapsedSec();
        timer.running = false;
        timer.startedAt = null;
      } else {
        if (T.isFinished(timer.elapsedBase, timerPlannedSec())) timer.elapsedBase = 0;
        timer.announcedFinish = false;
        timer.startedAt = performance.now();
        timer.running = true;
      }
      render();
    },
    'timer-reset': () => {
      timer.elapsedBase = 0;
      timer.running = false;
      timer.startedAt = null;
      timer.announcedFinish = false;
      render();
      setStatus('Timer reset.');
    },

    'add-template': (el) => {
      const story = ST.instantiateTemplate(el.dataset.id);
      if (!story) return;
      reader = null;
      update({ ...state, stories: [...state.stories, story], activeStoryId: story.id },
        `Added “${story.title}”. Edit the words to make it yours.`);
    },
    'new-story': () => {
      const story = ST.createStory('My story');
      reader = null;
      update({ ...state, stories: [...state.stories, story], activeStoryId: story.id },
        'New story started.');
    },
    'select-story': (el) => {
      reader = null;
      update({ ...state, activeStoryId: el.dataset.id });
    },
    'delete-story': (el) => {
      const story = state.stories.find((s) => s.id === el.dataset.id);
      if (!window.confirm(`Delete the story “${story ? story.title : ''}”?`)) return;
      const stories = state.stories.filter((s) => s.id !== el.dataset.id);
      reader = null;
      update({ ...state, stories, activeStoryId: stories[0] ? stories[0].id : null }, 'Story deleted.');
    },
    'add-page': () => {
      const story = activeStory();
      if (!story) return;
      replaceStory(ST.addPage(story, ST.createPage('calm', 'Write this page here.')));
      save(); render();
    },
    'delete-page': (el) => {
      const story = activeStory();
      if (!story) return;
      replaceStory(ST.removePage(story, el.dataset.id));
      save(); render();
    },
    'move-page': (el) => {
      const story = activeStory();
      if (!story) return;
      replaceStory(ST.nudgePage(story, el.dataset.id, Number(el.dataset.delta)));
      save(); render();
    },
    'open-reader': () => { reader = { index: 0 }; render(); },
    'close-reader': () => { reader = null; render(); },
    'reader-next': () => { if (reader) { reader.index += 1; render(); } },
    'reader-prev': () => { if (reader) { reader.index -= 1; render(); } },
  };

  document.addEventListener('click', (event) => {
    const tab = event.target.closest('.tab');
    if (tab) {
      view = tab.dataset.view;
      if (view !== 'stories') reader = null;
      setStatus('');
      render();
      return;
    }
    const el = event.target.closest('[data-action]');
    if (el && actions[el.dataset.action]) actions[el.dataset.action](el, event);
  });

  document.addEventListener('submit', (event) => {
    if (event.target.id !== 'custom-step-form') return;
    event.preventDefault();
    const input = document.getElementById('custom-step-text');
    const label = input.value.trim();
    if (!label) { setStatus('Write the step first, then add it.', true); return; }
    const step = S.createStep('custom', label, 5);
    update({ ...state, schedule: S.addStep(state.schedule, step) }, `Added “${label}”.`);
  });

  document.addEventListener('change', (event) => {
    const el = event.target;
    if (el.id === 'theme-select') {
      update({ ...state, settings: { ...state.settings, theme: el.value } });
    } else if (el.id === 'motion-toggle') {
      update({ ...state, settings: { ...state.settings, reduceMotion: el.checked } });
    } else if (el.id === 'timer-numbers') {
      update({ ...state, settings: { ...state.settings, showTimerNumbers: el.checked } });
    } else if (el.id === 'timer-minutes') {
      timer.minutes = Math.min(240, Math.max(0, Math.round(Number(el.value) || 0)));
      timer.elapsedBase = 0;
      timer.running = false;
      timer.startedAt = null;
      render();
    } else if (el.id === 'import-file') {
      const file = el.files && el.files[0];
      if (!file) return;
      file.text().then((text) => {
        const result = storage.parseImport(text);
        if (!result.ok) {
          setStatus('Could not import that file: ' + result.errors.join(' '), true);
          return;
        }
        reader = null;
        update(result.state, 'Board imported.');
      }).catch(() => setStatus('Could not read that file.', true));
    } else if (el.hasAttribute('data-schedule-title')) {
      update({ ...state, schedule: S.renameSchedule(state.schedule, el.value) });
    } else if (el.hasAttribute('data-step-label')) {
      const label = el.value.trim();
      if (label) update({ ...state, schedule: S.updateStep(state.schedule, el.dataset.stepLabel, { label }) });
      else render();
    } else if (el.hasAttribute('data-step-card')) {
      update({ ...state, schedule: S.updateStep(state.schedule, el.dataset.stepCard, { cardId: el.value }) });
    } else if (el.hasAttribute('data-step-minutes')) {
      const minutes = Math.min(240, Math.max(0, Math.round(Number(el.value) || 0)));
      update({ ...state, schedule: S.updateStep(state.schedule, el.dataset.stepMinutes, { durationMin: minutes }) });
    } else if (el.hasAttribute('data-story-title')) {
      const story = activeStory();
      if (story) { replaceStory(ST.renameStory(story, el.value)); save(); render(); }
    } else if (el.hasAttribute('data-page-card')) {
      const story = activeStory();
      if (story) { replaceStory(ST.updatePage(story, el.dataset.pageCard, { cardId: el.value })); save(); render(); }
    } else if (el.hasAttribute('data-page-text')) {
      const story = activeStory();
      if (story && el.value.trim()) {
        replaceStory(ST.updatePage(story, el.dataset.pageText, { text: el.value.trim() }));
        save(); render();
      } else render();
    }
  });

  // Keyboard: Alt+arrows reorder a focused step card; arrows turn reader pages.
  document.addEventListener('keydown', (event) => {
    const inField = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (reader && view === 'stories' && !inField) {
      if (event.key === 'ArrowRight') { reader.index += 1; render(); }
      if (event.key === 'ArrowLeft') { reader.index -= 1; render(); }
      if (event.key === 'Escape') { reader = null; render(); }
      return;
    }
    const card = event.target.closest && event.target.closest('[data-step-card]');
    if (card && event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      const delta = event.key === 'ArrowLeft' ? -1 : 1;
      update({ ...state, schedule: S.nudgeStep(state.schedule, card.dataset.stepCard, delta) });
      const moved = appEl.querySelector(`[data-step-card="${card.dataset.stepCard}"]`);
      if (moved) moved.focus();
    }
  });

  // Drag to reorder (edit mode). The move buttons and Alt+arrows cover
  // touch and keyboard, where HTML5 drag does not reach.
  document.addEventListener('dragstart', (event) => {
    const handle = event.target.closest && event.target.closest('[data-drag]');
    if (!handle) return;
    dragStepId = handle.dataset.drag;
    const card = appEl.querySelector(`[data-step-card="${dragStepId}"]`);
    if (card) card.classList.add('dragging');
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', dragStepId);
    }
  });
  document.addEventListener('dragover', (event) => {
    if (!dragStepId) return;
    const card = event.target.closest && event.target.closest('[data-step-card]');
    appEl.querySelectorAll('.drop-target').forEach((n) => n.classList.remove('drop-target'));
    if (card && card.dataset.stepCard !== dragStepId) {
      event.preventDefault();
      card.classList.add('drop-target');
    }
  });
  document.addEventListener('drop', (event) => {
    const card = event.target.closest && event.target.closest('[data-step-card]');
    if (!dragStepId || !card) return;
    event.preventDefault();
    const toIndex = state.schedule.steps.findIndex((s) => s.id === card.dataset.stepCard);
    const movedId = dragStepId;
    dragStepId = null;
    update({ ...state, schedule: S.moveStep(state.schedule, movedId, toIndex) }, 'Step moved.');
  });
  document.addEventListener('dragend', () => {
    dragStepId = null;
    appEl.querySelectorAll('.dragging,.drop-target')
      .forEach((n) => n.classList.remove('dragging', 'drop-target'));
  });

  buildPrintSheet('schedule');
  save();
  render();
})();
