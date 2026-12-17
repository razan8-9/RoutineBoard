# RoutineBoard — visual routines and social stories

**Build a step-by-step picture schedule, a First–Then board, or a short
social story in a few minutes, then use it on screen or print it.**

![RoutineBoard app preview: the sample morning routine, three steps done](preview/app-preview.svg)

*App preview rendered from the built-in sample morning routine by
`tools/generate-preview.mjs`, using the same pictogram library and sample
data as the app itself.*

## Why I built it

A lot of children — including many autistic children — find a day easier
when they can see what happens next instead of only hearing it. Families
and teachers already make visual schedules and social stories for this,
usually by hunting for pictures, laying them out in a document, and
reprinting the whole thing every time one step changes. I wanted to see
how much of that friction a small, focused web page could remove: pick
picture cards, put them in order, tick them off as the routine happens,
and print a clean copy for the fridge or the classroom wall when a screen
isn't the right tool.

RoutineBoard is a visual support tool. It doesn't diagnose or treat
anything, and it isn't a substitute for the people who know a child well —
it just makes the board itself quick to build and change.

## What it does

- **Visual schedules** — a library of 30 pictogram-style cards (hand-drawn
  inline SVG shapes with a label and a calm colour each; no emoji, no
  external images). Tap a card to add it, write your own step, rename any
  step, and give it a duration. Reorder by dragging, with Earlier/Later
  buttons, or with Alt + arrow keys on a focused card.
- **Check-off mode** — big "Mark done" buttons, a progress bar, and a
  "next up" line. The routine resets with one tap.
- **First–Then board** — two large cards only: what's happening now and
  what comes next, derived automatically from the schedule. Finishing the
  first card advances the board.
- **Visual timer** — a bar that shrinks as time passes, for one step or
  the whole routine (with a small bar per step). Numbers can be hidden
  entirely, because "how much is left" doesn't always need digits.
- **Social stories** — four editable templates (going to the dentist,
  riding the bus, a new classroom, getting a haircut) plus write-your-own.
  Each page pairs a pictogram with a sentence or two; edit the words to
  match the real place and people, then read page by page in a large,
  calm reader (arrow keys work too).
- **Sensory-friendly looks** — Calm (muted colours), High contrast, and
  Large text themes share one predictable layout; switching never moves
  anything. The app respects `prefers-reduced-motion` and has its own
  reduce-motion toggle.
- **Printing** — schedules and stories print on a clean black-and-white
  sheet (pictograms as outlines, tick boxes on the schedule), so a basic
  home printer is enough.
- **Your data stays yours** — everything saves in the browser's local
  storage on the device. Export/import moves a board between devices as a
  JSON file. There is no account, no server, and nothing is uploaded.
- **A sample to start from** — first open shows a morning routine and a
  dentist story, so the app explains itself. "Reset to sample" restores
  them any time.

## Run it

No build step and no dependencies. Open `index.html` directly in a
browser, or serve the folder with any static server:

```bash
npx serve .                 # or: python3 -m http.server
# then open the printed URL (usually http://localhost:3000)
```

The model code uses plain scripts rather than ES modules on purpose, so
the page also works from a `file://` URL — handy for a classroom computer
with no internet.

## Run the tests

The schedule model, story model, timer math, validation, and
export/import logic are pure modules with unit tests on Node's built-in
test runner — nothing to install:

```bash
npm test        # node --test tests/*.test.js
npm run preview # regenerate preview/app-preview.svg from the sample data
```

## How it's put together

Logic and presentation are kept apart. The model modules have no DOM in
them, which is what makes them testable and keeps the UI honest:

```
index.html            page shell, tabs, theme controls
src/
  cards.js            pictogram library (30 cards as data + SVG shapes)
  schedule.js         schedule model: ordering, completion, First–Then
  story.js            story model + the four templates
  timer.js            visual-timer math (shrinking bar, per-step segments)
  validation.js       plain-language validation for boards and imports
  sample.js           the seed morning routine
  storage.js          localStorage, export/import JSON (version 1)
  app.js              rendering and events; calls the models, holds no rules
  styles.css          themes (calm / high contrast / large text), layout
  print.css           black-and-white print sheet
tests/                node:test suites for the model modules
tools/
  generate-preview.mjs      renders preview/app-preview.svg from sample data
  generate-preview-png.py   local PNG/GIF renders (Pillow; not committed)
```

A few decisions worth mentioning:

- **First–Then is derived, not stored.** The board is just "the first
  unfinished step and the one after it", computed from the schedule every
  time. There's no second copy of the routine to keep in sync, and
  ticking a later step early can't make the board skip ahead.
- **Templates are copied, never edited in place.** Using a story template
  deep-copies it with fresh ids, so personalising one child's dentist
  story can't change the template or another copy.
- **The timer bar shrinks.** It answers "how much is left" at a glance,
  and the numbers are optional. When time runs out the bar simply empties
  and says "Finished" — no flashing, no sound.
- **Import validates before it replaces.** A broken or wrong-version file
  is rejected with a plain-language reason, and the board on the device
  is left untouched.

## Where it stands, and its limits

This is a complete, working first version: schedules, First–Then, timer,
stories, themes, printing, and export/import all function, and the model
logic is covered by tests. Honest limits:

- The pictograms are simple line drawings I made for this project, not a
  recognised symbol set (like PCS or Widgit). For some children a familiar
  symbol system matters, and swapping in real symbol artwork would be the
  first thing to do before classroom use.
- There's one schedule at a time (plus as many stories as you like).
  Multiple named routines — school morning, bedtime, weekend — would be a
  natural next step; the export format already carries a version number
  for that kind of change.
- Drag-to-reorder uses HTML5 drag, which doesn't reach touch screens; on
  a tablet the Earlier/Later buttons do the same job, but a proper touch
  drag would be nicer.
- No photos yet. Being able to use a photo of the child's own classroom
  or dentist's chair would make stories more concrete — it needs care
  with storage size and privacy, so I left it out rather than rushing it.
- It hasn't been tested with the families and teachers it's meant for.
  Their feedback — especially on wording, card choices, and print layout —
  would matter more than anything I can guess at my desk.

## License

MIT — see [LICENSE](LICENSE).
