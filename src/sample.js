'use strict';
/*
 * The seed board shown on first open: a sample morning routine, so the app explains itself before anyone
 * has to build anything. The UI adds a starter story on first open;
 * "Reset to sample" restores both.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RoutineBoard = root.RoutineBoard || {};
  root.RoutineBoard.sample = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function sampleSchedule() {
    const steps = [
      ['wake', 'Wake up', 5],
      ['wash', 'Wash hands and face', 5],
      ['clothes', 'Get dressed', 10],
      ['breakfast', 'Eat breakfast', 15],
      ['teeth', 'Brush teeth', 3],
      ['backpack', 'Pack my bag', 5],
      ['shoes', 'Shoes on', 3],
      ['bus', 'Ride the bus', 20],
    ];
    return {
      title: 'Morning routine',
      steps: steps.map(([cardId, label, durationMin], i) => ({
        id: `sample-step-${i + 1}`,
        cardId,
        label,
        durationMin,
        done: false,
      })),
    };
  }

  function sampleState() {
    return {
      version: 1,
      schedule: sampleSchedule(),
      stories: [],
      activeStoryId: null,
      settings: { theme: 'calm', showTimerNumbers: true, reduceMotion: false },
    };
  }

  return { sampleSchedule, sampleState };
});
