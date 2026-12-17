// Renders preview/app-preview.svg from the real sample routine and the
// real pictogram library, so the preview can never drift from the app.
// Run: npm run preview
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const cards = require('../src/cards.js');
const { sampleSchedule } = require('../src/sample.js');
const timer = require('../src/timer.js');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const sched = sampleSchedule();
const doneCount = 3; // show the board mid-routine: 3 done, next highlighted

const W = 1200;
const H = 800;
const parts = [];
parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif">`);
parts.push(`<rect width="${W}" height="${H}" fill="#f4f1ea"/>`);
parts.push(`<text x="48" y="66" font-size="40" font-weight="800" fill="#2f3532">RoutineBoard</text>`);
parts.push(`<text x="48" y="98" font-size="19" fill="#5d6660">Visual routines and social stories, built in minutes.</text>`);

// Tabs
const tabs = ['Schedule', 'First – Then', 'Visual timer', 'Social stories'];
let tx = 48;
tabs.forEach((tab, i) => {
  const w = 34 + tab.length * 10.5;
  const active = i === 0;
  parts.push(`<rect x="${tx}" y="122" width="${w}" height="42" rx="21" fill="${active ? '#3e7c6b' : '#fffdf8'}" stroke="${active ? '#3e7c6b' : '#d8d0bf'}" stroke-width="2"/>`);
  parts.push(`<text x="${tx + w / 2}" y="150" font-size="18" font-weight="700" text-anchor="middle" fill="${active ? '#ffffff' : '#2f3532'}">${esc(tab)}</text>`);
  tx += w + 14;
});

// Panel
parts.push(`<rect x="48" y="188" width="1104" height="528" rx="18" fill="#fffdf8" stroke="#d8d0bf" stroke-width="2"/>`);
parts.push(`<text x="80" y="238" font-size="28" font-weight="800" fill="#2f3532">${esc(sched.title)}</text>`);
parts.push(`<text x="1120" y="238" font-size="19" font-weight="700" text-anchor="end" fill="#2f3532">${doneCount} of ${sched.steps.length} done</text>`);
// Progress bar
const frac = doneCount / sched.steps.length;
parts.push(`<rect x="80" y="256" width="1040" height="18" rx="9" fill="#efe9dd" stroke="#d8d0bf"/>`);
parts.push(`<rect x="80" y="256" width="${Math.round(1040 * frac)}" height="18" rx="9" fill="#3e7c6b"/>`);
parts.push(`<text x="80" y="304" font-size="18" fill="#5d6660">Next up: ${esc(sched.steps[doneCount].label)}. Planned time: about ${esc(timer.formatMinutes(sched.steps.reduce((a, s) => a + s.durationMin, 0)))}.</text>`);

// Step cards, 4 per row
const cardW = 248;
const cardH = 178;
const gapX = 16;
const gapY = 16;
const startX = 80;
const startY = 326;
sched.steps.forEach((step, i) => {
  const col = i % 4;
  const row = Math.floor(i / 4);
  const x = startX + col * (cardW + gapX);
  const y = startY + row * (cardH + gapY);
  const card = cards.getCard(step.cardId);
  const done = i < doneCount;
  const next = i === doneCount;
  parts.push(`<g opacity="${done ? 0.62 : 1}">`);
  parts.push(`<rect x="${x}" y="${y}" width="${cardW}" height="${cardH}" rx="16" fill="#ffffff" stroke="${next ? '#3e7c6b' : '#d8d0bf'}" stroke-width="${next ? 3.5 : 2}"/>`);
  parts.push(`<text x="${x + 16}" y="${y + 30}" font-size="19" font-weight="800" fill="#5d6660">${i + 1}</text>`);
  // Pictogram tile
  const tile = 84;
  const tileX = x + (cardW - tile) / 2;
  const tileY = y + 14;
  parts.push(`<rect x="${tileX}" y="${tileY}" width="${tile}" height="${tile}" rx="20" fill="${card.bg}"/>`);
  const scale = 64 / 64 * (tile - 18) / 64;
  const iconX = tileX + (tile - 64 * scale) / 2;
  const iconY = tileY + (tile - 64 * scale) / 2;
  parts.push(`<g transform="translate(${iconX.toFixed(1)} ${iconY.toFixed(1)}) scale(${scale.toFixed(3)})" fill="none" stroke="${card.ink}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${card.icon}</g>`);
  parts.push(`<text x="${x + cardW / 2}" y="${y + 128}" font-size="20" font-weight="700" text-anchor="middle" fill="#2f3532" ${done ? 'text-decoration="line-through"' : ''}>${esc(step.label)}</text>`);
  parts.push(`<text x="${x + cardW / 2}" y="${y + 154}" font-size="16" text-anchor="middle" fill="#5d6660">${done ? '✓ Done · ' : ''}${esc(timer.formatMinutes(step.durationMin))}</text>`);
  parts.push('</g>');
});

parts.push(`<text x="48" y="762" font-size="17" fill="#5d6660">App preview — the sample morning routine, rendered from the app's own pictogram library and sample data.</text>`);
parts.push('</svg>');

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'preview', 'app-preview.svg');
writeFileSync(out, parts.join('\n') + '\n');
console.log('Wrote', out);
