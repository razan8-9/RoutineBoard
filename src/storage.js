'use strict';
/*
 * Persistence and interchange.
 *
 * The whole board is one JSON object (version 1). It lives in
 * localStorage on the device, and the same JSON is what Export writes
 * and Import reads — so a board made at home can move to a classroom
 * tablet as a file, with no account and no server.
 */
(function (root, factory) {
  const validation = (typeof module !== 'undefined' && module.exports)
    ? require('./validation.js')
    : root.RoutineBoard.validation;
  const sample = (typeof module !== 'undefined' && module.exports)
    ? require('./sample.js')
    : root.RoutineBoard.sample;
  const api = factory(validation, sample);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RoutineBoard = root.RoutineBoard || {};
  root.RoutineBoard.storage = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (validation, sample) {
  const STORAGE_KEY = 'routineboard.v1';
  const THEMES = ['calm', 'contrast', 'large'];

  /** Fill in defaults so older/partial data still loads predictably. */
  function normalizeState(raw) {
    const base = sample.sampleState();
    if (!raw || typeof raw !== 'object') return base;
    const settings = (raw.settings && typeof raw.settings === 'object') ? raw.settings : {};
    const stories = Array.isArray(raw.stories) ? raw.stories : [];
    const activeStoryId = stories.some((s) => s && s.id === raw.activeStoryId)
      ? raw.activeStoryId
      : (stories[0] ? stories[0].id : null);
    return {
      version: 1,
      schedule: raw.schedule || base.schedule,
      stories,
      activeStoryId,
      settings: {
        theme: THEMES.includes(settings.theme) ? settings.theme : 'calm',
        showTimerNumbers: settings.showTimerNumbers !== false,
        reduceMotion: settings.reduceMotion === true,
      },
    };
  }

  function serializeState(state) {
    return JSON.stringify(normalizeState(state), null, 2);
  }

  /**
   * Parse an exported board. Returns { ok, state, errors } and never
   * throws, so the UI can show the reason instead of failing silently.
   */
  function parseImport(text) {
    let raw;
    try {
      raw = JSON.parse(text);
    } catch (err) {
      return { ok: false, state: null, errors: ['That file is not valid JSON.'] };
    }
    const check = validation.validateState(raw);
    if (!check.ok) return { ok: false, state: null, errors: check.errors };
    return { ok: true, state: normalizeState(raw), errors: [] };
  }

  /** storageLike is localStorage in the browser, a stub in tests. */
  function save(storageLike, state) {
    try {
      storageLike.setItem(STORAGE_KEY, serializeState(state));
      return true;
    } catch (err) {
      return false; // private mode / quota: the board still works in memory
    }
  }

  function load(storageLike) {
    try {
      const text = storageLike.getItem(STORAGE_KEY);
      if (!text) return null;
      const parsed = parseImport(text);
      return parsed.ok ? parsed.state : null;
    } catch (err) {
      return null;
    }
  }

  return { STORAGE_KEY, THEMES, normalizeState, serializeState, parseImport, save, load };
});
