# Primary One Mathematics — Interactive Workbook

The whole book (74 pages) with interactive answers on top of the original pages.
Plain HTML, CSS and JavaScript. No server, no internet, no installation.

## Run it

1. Unzip the whole folder. Keep the files together.
2. Double-click `index.html` (Chrome, Edge, Firefox or Safari).

Phone or tablet: opening a local HTML file is unreliable on many of them. Serve the folder
from a computer on the same Wi-Fi instead:

    cd math-workbook-full
    python -m http.server 8000

Then open `http://<computer-IP-address>:8000` on the device.
You can also upload the folder to any static web host.

### تشغيل سريع
فك الضغط عن الملف كله، ثم افتح `index.html` بالمتصفح. لا يحتاج إنترنت ولا تثبيت.

## Using the workbook

| To do this | Do this |
|---|---|
| Choose or circle an answer | Tap it. Tap again to remove it |
| Write a number, word or time | Tap the empty box, then use the answer pad (keyboard also works) |
| **Count things** | Tap each picture; it gets a number 1, 2, 3 … Tap a number to remove it |
| **Start counting again from 1** | Press **Clear count · مسح العد** at the bottom. Answers and colouring stay |
| Colour a picture on a page that also has counting | Press **Colour** or **Count** at the bottom |
| Colour circles, cards or a chart | Pick a colour, tap them (charts: then **Check colouring** or **Submit**) |
| Draw hands on a clock | Drag from the centre: short hand first, then long hand. ↺ erases them |
| Circle several students or cars | Tap the question line, then tap the picture |
| Match | Drag from dot to dot, or tap one end then the other |
| Draw or circle | Use the tools at the bottom |
| Cross out | Tap the object to mark ✕ |
| Tell a story | Tap the ✎ button: type and/or draw |
| Measure | Tap the picture to place hand, foot or pencil marks |
| Weekly assessment | Answer, then **Submit** beside the model or group name |

Top bar: **Pages** (thumbnails), page list grouped by chapter, zoom, **Spots**
(show/hide answer outlines), **Original** (page exactly as printed), **Redo page**,
**Scores**, **Full screen**.

Page numbers: app page 1 is the front cover, so the printed book page is the app page minus 1.

## Marking and scores

- Classwork and homework are marked as soon as you answer.
- Weekly assessments show nothing until **Submit**. Then: score, each question right or
  wrong, **Try again**, and **Show answers on page** (only if asked).
- Story questions cannot be marked by a computer. In the result window a teacher presses
  ✓ or ✗; the story then counts in that model's score.
- Counting marks, free drawing, measuring marks, "Week" and "Date" are saved but not scored.

## Saved progress

Progress is stored in the browser (`localStorage`) on that device only. It belongs to the
browser and the folder or web address used; moving either may start fresh. Private windows
may not save. One browser holds one student's progress: use **Scores → Erase all progress**
before another student, or give each student a separate browser profile.

Answers are inside `js/data/`, so a technically curious person can read them.
This is a practice tool, not a secure exam.

## Project structure

    index.html            page layout
    css/style.css         appearance of the app and the overlays
    js/data/helpers.js    short builders for each exercise type
    js/data/part1.js      exercises, app pages 1–26
    js/data/part2.js      exercises, app pages 27–56
    js/data/part3.js      exercises, app pages 57–74
    js/data/finish.js     weekly assessments, Submit buttons, extra counting areas
    js/core.js            saving, marking, scores
    js/items.js           one renderer per interaction type
    js/app.js             navigation, zoom, answer pad, tools, assessments, scores
    pages/                74 page images (original size, high-quality JPEG)
    thumbs/               page previews
    tools/                script that rebuilds pages/ from the PDF
    PLAN.md               page-by-page plan and answer key (teacher)
    QA.md                 what was checked, and points to confirm

## Maintenance

- Open `index.html?debug=1` to see every hotspot and its id over the page. Clicking prints
  page coordinates in the browser console.
- Fix an answer: find its id in `js/data/` (an id starting `p42-` is on app page 42) and
  change the answer. For a multiple-choice item the answer is the option position counted
  from **0**.
- Move a box: change its `[x, y, width, height]` (page-image pixels).
- Page images keep the PDF scan's own pixel size (not resized), converted from CMYK to
  sRGB and saved as JPEG at quality 95 with full colour resolution.
