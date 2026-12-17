'use strict';
/*
 * Validation for schedules, stories, and imported state.
 * Every function returns { ok, errors } with plain-language messages,
 * because the same text is shown to a parent importing a file and
 * asserted on in tests. Nothing here mutates its input.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RoutineBoard = root.RoutineBoard || {};
  root.RoutineBoard.validation = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const LIMITS = {
    titleMax: 80,
    labelMax: 80,
    pageTextMax: 500,
    stepsMax: 60,
    pagesMax: 50,
    storiesMax: 100,
    durationMinMax: 240,
  };

  function isPlainObject(v) {
    return typeof v === 'object' && v !== null && !Array.isArray(v);
  }

  function checkText(errors, value, field, max, required) {
    if (typeof value !== 'string') {
      errors.push(`${field} must be text.`);
      return;
    }
    if (required && value.trim() === '') errors.push(`${field} cannot be empty.`);
    if (value.length > max) errors.push(`${field} is longer than ${max} characters.`);
  }

  function validateStep(step, index, errors) {
    const where = `Step ${index + 1}`;
    if (!isPlainObject(step)) { errors.push(`${where} is not an object.`); return; }
    if (typeof step.id !== 'string' || step.id === '') errors.push(`${where} has no id.`);
    if (typeof step.cardId !== 'string' || step.cardId === '') {
      errors.push(`${where} has no picture card.`);
    }
    checkText(errors, step.label, `${where} label`, LIMITS.labelMax, true);
    if (typeof step.durationMin !== 'number' || !Number.isFinite(step.durationMin) ||
        step.durationMin < 0 || step.durationMin > LIMITS.durationMinMax) {
      errors.push(`${where} duration must be between 0 and ${LIMITS.durationMinMax} minutes.`);
    }
    if (typeof step.done !== 'boolean') errors.push(`${where} done flag must be true or false.`);
  }

  function validateSchedule(schedule) {
    const errors = [];
    if (!isPlainObject(schedule)) return { ok: false, errors: ['Schedule is missing.'] };
    checkText(errors, schedule.title, 'Schedule title', LIMITS.titleMax, true);
    if (!Array.isArray(schedule.steps)) {
      errors.push('Schedule steps must be a list.');
    } else {
      if (schedule.steps.length > LIMITS.stepsMax) {
        errors.push(`A schedule can hold at most ${LIMITS.stepsMax} steps.`);
      }
      const seen = new Set();
      schedule.steps.forEach((step, i) => {
        validateStep(step, i, errors);
        if (isPlainObject(step) && typeof step.id === 'string') {
          if (seen.has(step.id)) errors.push(`Two steps share the id "${step.id}".`);
          seen.add(step.id);
        }
      });
    }
    return { ok: errors.length === 0, errors };
  }

  function validateStory(story) {
    const errors = [];
    if (!isPlainObject(story)) return { ok: false, errors: ['Story is missing.'] };
    if (typeof story.id !== 'string' || story.id === '') errors.push('Story has no id.');
    checkText(errors, story.title, 'Story title', LIMITS.titleMax, true);
    if (!Array.isArray(story.pages) || story.pages.length === 0) {
      errors.push('A story needs at least one page.');
    } else {
      if (story.pages.length > LIMITS.pagesMax) {
        errors.push(`A story can hold at most ${LIMITS.pagesMax} pages.`);
      }
      const seen = new Set();
      story.pages.forEach((page, i) => {
        const where = `Page ${i + 1}`;
        if (!isPlainObject(page)) { errors.push(`${where} is not an object.`); return; }
        if (typeof page.id !== 'string' || page.id === '') errors.push(`${where} has no id.`);
        if (typeof page.cardId !== 'string' || page.cardId === '') {
          errors.push(`${where} has no picture card.`);
        }
        checkText(errors, page.text, `${where} text`, LIMITS.pageTextMax, true);
        if (typeof page.id === 'string') {
          if (seen.has(page.id)) errors.push(`Two pages share the id "${page.id}".`);
          seen.add(page.id);
        }
      });
    }
    return { ok: errors.length === 0, errors };
  }

  function validateState(state) {
    const errors = [];
    if (!isPlainObject(state)) return { ok: false, errors: ['That file does not contain a RoutineBoard board.'] };
    if (state.version !== 1) {
      errors.push(`Unsupported board version: ${JSON.stringify(state.version)}. This app reads version 1.`);
    }
    errors.push(...validateSchedule(state.schedule).errors);
    if (!Array.isArray(state.stories)) {
      errors.push('Stories must be a list.');
    } else {
      if (state.stories.length > LIMITS.storiesMax) {
        errors.push(`At most ${LIMITS.storiesMax} stories can be imported at once.`);
      }
      state.stories.forEach((story) => errors.push(...validateStory(story).errors));
    }
    return { ok: errors.length === 0, errors };
  }

  return { LIMITS, validateSchedule, validateStory, validateState };
});
