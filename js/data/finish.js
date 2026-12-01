/* =====================================================================
   Weekly assessments (where each "Submit" button sits), then hand the
   whole book to the app.
   ===================================================================== */
(function () {
  'use strict';
  const assessments = [];
  const week = (key, title, models) => models.forEach(([m, name, buttons]) =>
    assessments.push({ id: key + m, set: title, name, buttons: buttons.map(([page, x, y]) => ({ page, x, y })) }));
  const abc = (key, title, spots, word) => week(key, title, ['A', 'B', 'C'].map((m, i) => [m, `${word || 'Model'} (${m})`, spots[i]]));

  abc('u1', 'Chapter 1 · Numbers up to 10 (assessment 1)', [[[8, 650, 606]], [[8, 650, 1268], [9, 850, 660]], [[9, 650, 735]]]);
  abc('u2', 'Chapter 1 · Numbers up to 10 (assessment 2)', [[[13, 660, 273]], [[13, 660, 1114], [14, 850, 662]], [[14, 660, 716]]]);
  abc('u3', 'Chapter 1 · Numbers up to 10 (assessment 3)', [[[17, 650, 276]], [[18, 650, 190]], [[19, 650, 188]]]);
  abc('u4', 'Chapter 1 · Numbers up to 10 (assessment 4)', [[[22, 650, 428]], [[22, 650, 752]], [[22, 650, 1052]]]);
  abc('u5', 'Chapter 1 · Numbers up to 10 (assessment 5)', [[[26, 665, 277]], [[26, 665, 592]], [[26, 665, 890]]]);

  abc('c2', "Chapter 2 · What's the position?", [[[29, 662, 254]], [[29, 566, 741]], [[29, 670, 1245], [30, 740, 420]]]);
  abc('c3', 'Chapter 3 · Addition', [[[33, 655, 592]], [[33, 655, 1153], [34, 290, 655]], [[34, 636, 677]]]);
  abc('c4', 'Chapter 4 · Subtraction (assessment 1)', [[[38, 645, 266]], [[38, 645, 876]], [[39, 668, 185]]]);
  abc('c4b', 'Chapter 4 · Subtraction (assessment 2)', [[[42, 635, 613]], [[42, 635, 984]], [[43, 664, 182]]]);
  abc('c5', 'Chapter 5 · Comparing lengths', [[[47, 650, 258]], [[47, 645, 866]], [[48, 650, 190]]]);
  week('c6', 'Chapter 6 · Representing data', [
    ['A', 'Model (A)', [[55, 662, 277]]],
    ['B', 'Group (B)', [[56, 340, 187]]],
    ['C', 'Group (C)', [[56, 340, 802]]],
  ]);

  abc('c7', 'Chapter 7 · Numbers greater than ten (assessment 1)', [[[60, 665, 254]], [[60, 665, 647]], [[60, 665, 1052]]], 'Group');
  abc('c7b', 'Chapter 7 · Numbers greater than ten (assessment 2)', [[[63, 665, 264]], [[63, 665, 542]], [[63, 665, 822]]], 'Group');
  abc('c8', 'Chapter 8 · Reading the clock', [[[65, 665, 268]], [[65, 665, 670]], [[65, 665, 1070]]]);
  abc('c9', 'Chapter 9 · Operations with 3 numbers', [[[68, 665, 263]], [[68, 665, 615]], [[68, 665, 1037]]], 'Group');

  /* Pages where the child counts several kinds of things in pictures or charts:
     tap to number them, then "Clear count" so the next kind starts at 1 again.
     Placed first, so every answer control stays on top. */
  const counting = {
    31: [20, [[252, 966, 200, 46], [250, 1045, 200, 46], [272, 1110, 160, 46], [255, 1193, 170, 46]]],
    40: [22, [[205, 1128, 202, 135], [431, 1128, 229, 135], [681, 1128, 229, 135]]],
    52: [22, [[707, 313, 292, 308], [716, 685, 274, 295], [657, 1037, 338, 382]]],
    53: [22, [[527, 456, 243, 373], [808, 456, 240, 373], [524, 1035, 240, 367], [797, 1035, 251, 367]]],
    54: [24, [[272, 421, 276, 516], [589, 421, 274, 516]]],
    56: [24, [[663, 233, 347, 526], [658, 876, 345, 424]]],
    60: [18, [[256, 342, 594, 48], [247, 730, 598, 48], [256, 1127, 594, 48]]],
  };
  Object.entries(counting).forEach(([n, [size, zones]]) =>
    window.WB_BUILD.pages[n - 1].items.unshift({ type: 'tap', id: `p${n}-tap`, zones, size }));

  window.WORKBOOK = { pages: window.WB_BUILD.pages, assessments };
})();
