'use strict';
/*
 * Schedule model: an ordered list of steps, each with a pictogram card,
 * a label, an optional duration, and a done flag.
 *
 * All operations are pure — they return a new schedule and never mutate
 * the one passed in. That keeps the UI simple (render whatever comes
 * back) and makes ordering/completion rules easy to test.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RoutineBoard = root.RoutineBoard || {};
  root.RoutineBoard.schedule = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  let counter = 0;
  function defaultId(prefix) {
    counter += 1;
    return `${prefix}-${Date.now().toString(36)}-${counter}`;
  }

  function createStep(cardId, label, durationMin, id) {
    return {
      id: id || defaultId('step'),
      cardId: cardId || 'custom',
      label: (label || '').trim(),
      durationMin: Math.max(0, Math.round(durationMin || 0)),
      done: false,
    };
  }

  function createSchedule(title, steps) {
    return { title: title || 'My routine', steps: (steps || []).slice() };
  }

  function addStep(schedule, step, index) {
    const steps = schedule.steps.slice();
    const at = index === undefined
      ? steps.length
      : Math.min(Math.max(0, index), steps.length);
    steps.splice(at, 0, step);
    return { ...schedule, steps };
  }

  function removeStep(schedule, stepId) {
    return { ...schedule, steps: schedule.steps.filter((s) => s.id !== stepId) };
  }

  function updateStep(schedule, stepId, patch) {
    return {
      ...schedule,
      steps: schedule.steps.map((s) => (s.id === stepId ? { ...s, ...patch, id: s.id } : s)),
    };
  }

  /** Move a step to a new index (clamped). Used by drag and keyboard alike. */
  function moveStep(schedule, stepId, toIndex) {
    const from = schedule.steps.findIndex((s) => s.id === stepId);
    if (from === -1) return schedule;
    const steps = schedule.steps.slice();
    const [step] = steps.splice(from, 1);
    const at = Math.min(Math.max(0, toIndex), steps.length);
    steps.splice(at, 0, step);
    return { ...schedule, steps };
  }

  /** Move one place earlier (-1) or later (+1); no-op at the ends. */
  function nudgeStep(schedule, stepId, delta) {
    const from = schedule.steps.findIndex((s) => s.id === stepId);
    if (from === -1) return schedule;
    return moveStep(schedule, stepId, from + delta);
  }

  function setStepDone(schedule, stepId, done) {
    return updateStep(schedule, stepId, { done: !!done });
  }

  function toggleStep(schedule, stepId) {
    const step = schedule.steps.find((s) => s.id === stepId);
    if (!step) return schedule;
    return setStepDone(schedule, stepId, !step.done);
  }

  function resetCompletion(schedule) {
    return { ...schedule, steps: schedule.steps.map((s) => ({ ...s, done: false })) };
  }

  function renameSchedule(schedule, title) {
    return { ...schedule, title: (title || '').trim() || schedule.title };
  }

  function progress(schedule) {
    const total = schedule.steps.length;
    const done = schedule.steps.filter((s) => s.done).length;
    return {
      done,
      total,
      fraction: total === 0 ? 0 : done / total,
      allDone: total > 0 && done === total,
    };
  }

  /**
   * First–Then derivation: "first" is the first step not yet done,
   * "then" is the step after it (whether or not that one is done —
   * the board should show what actually comes next in the routine).
   * Returns nulls when there is nothing left.
   */
  function firstThen(schedule) {
    const idx = schedule.steps.findIndex((s) => !s.done);
    if (idx === -1) return { first: null, then: null, remaining: 0 };
    return {
      first: schedule.steps[idx],
      then: schedule.steps[idx + 1] || null,
      remaining: schedule.steps.slice(idx).filter((s) => !s.done).length,
    };
  }

  function totalDurationMin(schedule) {
    return schedule.steps.reduce((sum, s) => sum + Math.max(0, s.durationMin || 0), 0);
  }

  return {
    createStep,
    createSchedule,
    addStep,
    removeStep,
    updateStep,
    moveStep,
    nudgeStep,
    setStepDone,
    toggleStep,
    resetCompletion,
    renameSchedule,
    progress,
    firstThen,
    totalDurationMin,
  };
});
