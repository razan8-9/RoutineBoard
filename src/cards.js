'use strict';
/*
 * Pictogram card library.
 *
 * Each card is plain data: a stable id, a short label, a calm background
 * colour, an ink colour, and the inner markup of a simple line pictogram
 * drawn in a 64x64 viewBox. The icons are hand-drawn SVG shapes (no emoji,
 * no icon font, no external images) so the app works offline and prints
 * cleanly in black and white: the UI renders them with `currentColor`.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RoutineBoard = root.RoutineBoard || {};
  root.RoutineBoard.cards = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  // Shorthand builders keep the icon definitions readable.
  const c = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;
  const l = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  const r = (x, y, w, h, rx) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx || 3}"/>`;
  const p = (d) => `<path d="${d}"/>`;

  const CARDS = [
    { id: 'wake', label: 'Wake up', bg: '#fdeec9', ink: '#8a6414',
      icon: c(32, 34, 11) + l(32, 12, 32, 17) + l(14, 20, 18, 24) + l(50, 20, 46, 24) + l(10, 34, 15, 34) + l(54, 34, 49, 34) + l(16, 54, 48, 54) },
    { id: 'breakfast', label: 'Breakfast', bg: '#fde3cf', ink: '#95501d',
      icon: p('M12 30h40c0 12-8 20-20 20S12 42 12 30Z') + l(8, 30, 56, 30) + p('M24 22c0-4 4-4 4-8M36 22c0-4 4-4 4-8') },
    { id: 'teeth', label: 'Brush teeth', bg: '#d9eef5', ink: '#1f637c',
      icon: p('M22 14c-6 0-9 5-8 11 1 7 3 25 7 25 3 0 3-12 7-12s4 12 7 12c4 0 6-18 7-25 1-6-2-11-8-11-4 0-5 2-6 2s-2-2-6-2Z') + l(24, 24, 24, 24.1) + l(40, 24, 40, 24.1) },
    { id: 'clothes', label: 'Get dressed', bg: '#e4def7', ink: '#4c3f8f',
      icon: p('M24 12 12 22l7 8 5-4v26h16V26l5 4 7-8-12-10a8 8 0 0 1-16 0Z') },
    { id: 'shoes', label: 'Shoes on', bg: '#f9dede', ink: '#8c3434',
      icon: p('M10 44V26c8 0 12 4 16 8 4 3 10 5 18 6 6 1 10 3 10 7v3H10Z') + l(10, 50, 54, 50) + l(20, 34, 26, 30) + l(26, 39, 32, 35) },
    { id: 'backpack', label: 'Pack bag', bg: '#ddefd8', ink: '#37663a',
      icon: r(16, 18, 32, 36, 9) + p('M25 18v-3a7 7 0 0 1 14 0v3') + r(24, 34, 16, 13, 4) },
    { id: 'bus', label: 'Ride the bus', bg: '#fff0bf', ink: '#7d6410',
      icon: r(12, 12, 40, 34, 6) + l(12, 28, 52, 28) + l(25, 12, 25, 28) + l(39, 12, 39, 28) + c(21, 50, 4) + c(43, 50, 4) + l(17, 38, 21, 38) + l(43, 38, 47, 38) },
    { id: 'school', label: 'School', bg: '#dbe7fb', ink: '#2c4f8a',
      icon: p('M10 30 32 12l22 18') + p('M16 27v25h32V27') + r(27, 38, 10, 14, 2) + l(32, 12, 32, 6) + p('M32 6h9l-3 4 3 4h-9') },
    { id: 'classroom', label: 'Classroom', bg: '#e2f0e4', ink: '#2f6b45',
      icon: r(10, 12, 44, 28, 3) + l(18, 22, 40, 22) + l(18, 30, 34, 30) + l(22, 40, 16, 54) + l(42, 40, 48, 54) },
    { id: 'book', label: 'Read', bg: '#f3e2c7', ink: '#7d5518',
      icon: p('M32 18C27 13 18 12 12 14v36c6-2 15-1 20 4 5-5 14-6 20-4V14c-6-2-15-1-20 4Z') + l(32, 18, 32, 54) },
    { id: 'write', label: 'Write', bg: '#e8e4f9', ink: '#51458f',
      icon: p('M44 10l10 10L26 48l-12 4 4-12Z') + l(38, 16, 48, 26) },
    { id: 'play', label: 'Play', bg: '#ffe0ec', ink: '#8f3560',
      icon: c(32, 32, 20) + p('M14 24c10 4 26 4 36 0M14 42c10-4 26-4 36 0M32 12c-6 12-6 28 0 40M32 12c6 12 6 28 0 40') },
    { id: 'wash', label: 'Wash hands', bg: '#d7f0f2', ink: '#1d6a73',
      icon: p('M32 8c8 12 14 20 14 29a14 14 0 1 1-28 0c0-9 6-17 14-29Z') + p('M25 40a7 7 0 0 0 6 7') },
    { id: 'drink', label: 'Drink water', bg: '#dceffb', ink: '#25608c',
      icon: p('M18 16h28l-3 38H21Z') + l(18, 30, 46, 30) + l(38, 16, 44, 6) },
    { id: 'lunch', label: 'Lunch', bg: '#e6f3d3', ink: '#4d7020',
      icon: p('M32 24c-3-4-9-5-13-1-6 6-4 22 2 28 3 3 7 1 11 1s8 2 11-1c6-6 8-22 2-28-4-4-10-3-13 1Z') + p('M32 24c0-6 3-10 8-12 0 6-3 10-8 12Z') },
    { id: 'home', label: 'Go home', bg: '#fde8d7', ink: '#8a5522',
      icon: p('M10 32 32 12l22 20') + p('M17 28v24h30V28') + r(27, 39, 10, 13, 2) },
    { id: 'bath', label: 'Bath', bg: '#d9ecfa', ink: '#2a6391',
      icon: p('M8 32h48c0 12-8 19-20 19H28C16 51 8 44 8 32Z') + l(16, 51, 14, 57) + l(48, 51, 50, 57) + c(22, 22, 4) + c(34, 17, 5) + c(45, 23, 3.5) },
    { id: 'pyjamas', label: 'Pyjamas', bg: '#e3def5', ink: '#4a4186',
      icon: p('M42 10a20 20 0 1 0 12 34A22 22 0 0 1 42 10Z') + p('M46 14l1.8 4.2L52 20l-4.2 1.8L46 26l-1.8-4.2L40 20l4.2-1.8Z') },
    { id: 'bed', label: 'Bedtime', bg: '#dde3f5', ink: '#3c4a7d',
      icon: p('M8 48V22') + p('M8 40h48v8') + p('M8 40c10-6 22-6 30 0') + r(11, 30, 14, 8, 3) + l(8, 54, 56, 54) },
    { id: 'dentist', label: 'Dentist', bg: '#dff2ee', ink: '#22685c',
      icon: p('M22 14c-6 0-9 5-8 11 1 7 3 25 7 25 3 0 3-12 7-12s4 12 7 12c4 0 6-18 7-25 1-6-2-11-8-11-4 0-5 2-6 2s-2-2-6-2Z') + p('M46 8l1.5 3.5L51 13l-3.5 1.5L46 18l-1.5-3.5L41 13l3.5-1.5Z') },
    { id: 'haircut', label: 'Haircut', bg: '#f9e2e2', ink: '#8a3a3a',
      icon: c(18, 46, 7) + c(18, 18, 7) + l(23, 41, 52, 14) + l(23, 23, 52, 50) },
    { id: 'music', label: 'Music', bg: '#efe0f7', ink: '#633a85',
      icon: p('M26 46V14l24-5v30') + c(19, 47, 7) + c(43, 40, 7) },
    { id: 'quiet', label: 'Quiet time', bg: '#e2e8e2', ink: '#42604a',
      icon: p('M14 40v-8a18 18 0 0 1 36 0v8') + r(10, 38, 10, 16, 4) + r(44, 38, 10, 16, 4) },
    { id: 'walk', label: 'Walk', bg: '#e5f2d9', ink: '#47702e',
      icon: p('M24 10a7 13 0 1 1 0.1 0Z') + p('M42 34a7 13 0 1 1 0.1 0Z') },
    { id: 'tree', label: 'Outside', bg: '#dcf0d9', ink: '#33703c',
      icon: c(32, 24, 15) + l(32, 38, 32, 54) + p('M32 46l-8-6M32 42l8-6') + l(14, 56, 50, 56) },
    { id: 'car', label: 'Car ride', bg: '#e0e7f2', ink: '#3a5578',
      icon: p('M12 40l5-14c1-3 3-4 6-4h18c3 0 5 1 6 4l5 14') + r(8, 38, 48, 12, 4) + c(19, 50, 4) + c(45, 50, 4) },
    { id: 'wait', label: 'Wait', bg: '#f2ecd8', ink: '#71622a',
      icon: c(32, 34, 20) + l(32, 34, 32, 22) + l(32, 34, 41, 39) + l(24, 8, 40, 8) },
    { id: 'calm', label: 'Calm corner', bg: '#fbe3e8', ink: '#8f3d55',
      icon: p('M32 52S12 39 12 25a10 10 0 0 1 20-3 10 10 0 0 1 20 3c0 14-20 27-20 27Z') },
    { id: 'finished', label: 'Finished', bg: '#dcf2e2', ink: '#276845',
      icon: c(32, 32, 21) + p('M21 33l8 8 15-17') },
    { id: 'custom', label: 'My step', bg: '#ececec', ink: '#4a4a4a',
      icon: r(14, 14, 36, 36, 8) + p('M32 24v16M24 32h16') },
  ];

  const byId = {};
  CARDS.forEach((card) => { byId[card.id] = card; });

  function getCard(id) {
    return byId[id] || byId.custom;
  }

  function hasCard(id) {
    return Object.prototype.hasOwnProperty.call(byId, id);
  }

  /** Full inline SVG markup for a card, sized by the caller via CSS. */
  function iconSvg(id, className) {
    const card = getCard(id);
    const cls = className ? ` class="${className}"` : '';
    return `<svg${cls} viewBox="0 0 64 64" fill="none" stroke="currentColor" ` +
      `stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" ` +
      `aria-hidden="true" focusable="false">${card.icon}</svg>`;
  }

  return { CARDS, getCard, hasCard, iconSvg };
});
