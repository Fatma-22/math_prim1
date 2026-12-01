/* =====================================================================
   WORKBOOK DATA — shared builders.

   The pages are described in part1.js (pages 1–26), part2.js (27–56)
   and part3.js (57–74). Coordinates are [x, y, width, height] (or [x, y]
   for points) measured in pixels of that page's image (1133 x 1587; the
   two covers are a few pixels wider).
   Tip: open index.html?debug=1 to see the boxes and ids on top of a page.

   To fix an answer, change the `answer` value there. Nothing else to edit.
   ===================================================================== */
(function () {
  'use strict';

  const make = (type) => (id, props) => Object.assign({ type, id }, props);
  const choice   = (id, options, answer, x) => Object.assign({ type: 'choice', id, options, answer }, x);
  const num      = (id, r, answer, x)       => Object.assign({ type: 'num', id, r, answer: String(answer) }, x);
  /* any number from min to max is correct */
  const range    = (id, r, min, max, x)     => Object.assign({ type: 'num', id, r, answer: `${min}–${max}`, rule: { min, max } }, x);
  const pick     = (id, r, options, answer, x) => Object.assign({ type: 'pick', id, r, options, answer }, x);
  const TIMES = [];
  for (let h = 1; h <= 12; h += 1) TIMES.push(`${h} o'clock`);
  for (let h = 1; h <= 12; h += 1) TIMES.push(`half past ${h}`);
  const time     = (id, r, answer, x)       => Object.assign({ type: 'pick', id, r, options: TIMES, answer, layout: 'times' }, x);
  const sentence = (id, r, answer, x)       => Object.assign({ type: 'sentence', id, r, answer }, x);
  const eq       = (id, boxes, answer, x)   => Object.assign({ type: 'eq', id, boxes, answer: answer.map(String) }, x);
  const free     = (id, r, kind, label)     => ({ type: 'free', id, r, kind, label });
  const draw     = (id, r, x)               => Object.assign({ type: 'draw', id, r }, x);
  const story    = (id, at, label, x)       => Object.assign({ type: 'story', id, at, label }, x);
  const count    = (id, points, size)       => ({ type: 'count', id, points, size: size || 44 });
  /* tap anywhere inside these pictures to number the things one by one */
  const tap      = (id, zones, x)           => Object.assign({ type: 'tap', id, zones }, x);
  const cross    = (id, points, x)          => Object.assign({ type: 'cross', id, points, size: 42 }, x);
  /* colour `required` of these printed circles */
  const tally    = (id, points, required, x) => Object.assign({ type: 'tally', id, points, required, size: 34 }, x);
  /* a clock face: centre, radii, and the time as [hour, minute] */
  const clock    = (id, c, rx, ry, answer, x) => Object.assign({ type: 'clock', id, c, rx, ry, answer }, x);
  const stamp    = make('stamp');
  const color    = make('color');
  const multi    = make('multi');
  const match    = make('match');
  const grid     = make('grid');
  const pairs    = make('pairs');

  /* "Week ……" and "Date: / /" lines (written answers, not marked) */
  const header = (p, weekX, dateX, y, tag) => [
    free(`p${p}-week${tag || ''}`, [weekX, y - 15, 96, 30], 'num', 'Week'),
    free(`p${p}-date${tag || ''}`, [dateX, y - 15, 98, 30], 'date', 'Date'),
  ];
  /* a row of same-sized objects centred on the given x positions */
  const row = (xs, y, w, h) => xs.map((x) => [x - w / 2, y, w, h]);
  /* the circles of a printed frame, from column and row centres */
  const circles = (xs, ys) => ys.reduce((all, y) => all.concat(xs.map((x) => [x, y])), []);

  /* page images that are not 1133 x 1587 */
  const SIZES = { 1: [1140, 1586], 74: [1148, 1586] };

  const pages = [];
  const page = (bookPage, chapter, title, items) => {
    const n = pages.length + 1;
    const [w, h] = SIZES[n] || [1133, 1587];
    pages.push({ n, w, h, bookPage, chapter, title, items });
  };

  window.WB_BUILD = {
    pages, page, header, row, circles,
    choice, num, range, pick, time, sentence, eq, free, draw, story, count, tap, cross, tally, clock,
    stamp, color, multi, match, grid, pairs,
  };
})();
