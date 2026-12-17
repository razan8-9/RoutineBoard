'use strict';
/*
 * Visual timer math. Pure functions, no DOM, no clock of their own:
 * callers pass elapsed seconds in, which keeps every rule testable.
 *
 * The bar shrinks: remainingFraction starts at 1 and reaches 0 when the
 * time is up. That direction matters for a visual timer — "how much is
 * left" is the question the bar answers at a glance.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RoutineBoard = root.RoutineBoard || {};
  root.RoutineBoard.timer = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function clamp01(value) {
    if (!Number.isFinite(value)) return 0;
    return Math.min(1, Math.max(0, value));
  }

  /** Fraction of the total time that has elapsed, 0..1. */
  function elapsedFraction(elapsedSec, totalSec) {
    if (!(totalSec > 0)) return 1;
    return clamp01(elapsedSec / totalSec);
  }

  /** Fraction of the total time still left, 1..0 (the shrinking bar). */
  function remainingFraction(elapsedSec, totalSec) {
    return 1 - elapsedFraction(elapsedSec, totalSec);
  }

  function remainingSeconds(elapsedSec, totalSec) {
    if (!(totalSec > 0)) return 0;
    return Math.max(0, totalSec - Math.max(0, elapsedSec));
  }

  function isFinished(elapsedSec, totalSec) {
    return totalSec > 0 && elapsedSec >= totalSec;
  }

  /** "5:00", "0:07", "12:30". Rounds up so 4:59.2 still reads 5:00-ish. */
  function formatClock(seconds) {
    const total = Math.max(0, Math.ceil(seconds || 0));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return mins + ':' + String(secs).padStart(2, '0');
  }

  function formatMinutes(minutes) {
    if (!minutes) return 'No set time';
    if (minutes < 60) return minutes + (minutes === 1 ? ' minute' : ' minutes');
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m ? `${h} h ${m} min` : `${h} h`;
  }

  /**
   * Split a routine's elapsed time across its steps.
   * steps: [{ id, durationMin }]. Returns one entry per step:
   * { stepId, state: 'done'|'active'|'upcoming'|'untimed', fraction }
   * where fraction is how much of that step's own time has elapsed.
   * Steps with no set duration are 'untimed' and consume no time.
   */
  function routineSegments(steps, elapsedSec) {
    let cursor = 0; // seconds consumed by earlier timed steps
    let activeSeen = false;
    return (steps || []).map((step) => {
      const dur = Math.max(0, (step.durationMin || 0) * 60);
      if (dur === 0) {
        return { stepId: step.id, state: 'untimed', fraction: 0 };
      }
      const start = cursor;
      cursor += dur;
      if (elapsedSec >= cursor) {
        return { stepId: step.id, state: 'done', fraction: 1 };
      }
      if (!activeSeen && elapsedSec >= start) {
        activeSeen = true;
        return {
          stepId: step.id,
          state: 'active',
          fraction: clamp01((elapsedSec - start) / dur),
        };
      }
      return { stepId: step.id, state: 'upcoming', fraction: 0 };
    });
  }

  function totalDurationSec(steps) {
    return (steps || []).reduce(
      (sum, step) => sum + Math.max(0, (step.durationMin || 0) * 60), 0);
  }

  return {
    clamp01,
    elapsedFraction,
    remainingFraction,
    remainingSeconds,
    isFinished,
    formatClock,
    formatMinutes,
    routineSegments,
    totalDurationSec,
  };
});
