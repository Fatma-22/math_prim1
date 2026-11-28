# Primary One Mathematics — Interactive Workbook

30 original pages (book pages 26–55) with interactive answers on top.
Plain HTML, CSS and JavaScript. No server, no internet, no installation.

## Run it

1. Unzip the whole folder. Keep the files together.
2. Double-click `index.html` (Chrome, Edge, Firefox or Safari).

Phone or tablet: opening a local HTML file is unreliable on many of them. Serve the folder
from a computer on the same Wi-Fi instead:

    cd math-workbook
    python -m http.server 8000

Then open `http://<computer-IP-address>:8000` on the device.
You can also upload the folder to any static web host.

### تشغيل سريع
فك الضغط عن الملف كله، ثم افتح `index.html` بالمتصفح. لا يحتاج إنترنت ولا تثبيت.

## Using the workbook

| To do this | Do this |
|---|---|
| Choose or circle an answer | Tap it. Tap again to remove it |
| Write a number or word | Tap the empty box, then use the answer pad (keyboard also works) |
| Circle several students or cars | Tap the question line, then tap the picture |
| Match | Drag from dot to dot, or tap one end then the other |
| Colour a chart | Pick a colour, tap the boxes, then **Check colouring** (assessment: **Submit**) |
| Draw or circle | Use the tools under the top bar |
| Count | Tap each object; it gets a number |
| Cross out | Tap the object to mark ✕ |
| Tell a story | Tap the ✎ button: type and/or draw |
| Measure (pages 18–19) | Tap the picture to place hand, foot or pencil marks |
| Weekly assessment | Answer, then **Submit** beside the model name |

Top bar: **Pages** (thumbnails), page list, zoom, **Spots** (show/hide answer outlines),
**Original** (page exactly as printed), **Redo page**, **Scores**, **Full screen**.

## Marking and scores

- Classwork and homework are marked as soon as you answer.
- Weekly assessments show nothing until **Submit**. Then: score, each question right or
  wrong, **Try again**, and **Show answers on page** (only if asked).
- Story questions cannot be marked by a computer. In the result window a teacher presses
  ✓ or ✗; the story then counts in that model's score.
- Counting taps, free drawing, measuring marks, "Week" and "Date" are saved but not scored.

## Saved progress

Progress is stored in the browser (`localStorage`) on that device only. It belongs to the
browser and the folder or web address used; moving either may start fresh. Private windows
may not save. One browser holds one student's progress: use **Scores → Erase all progress**
before another student, or give each student a separate browser profile.

Answers are inside `js/data.js`, so a technically curious person can read them.
This is a practice tool, not a secure exam.

## Project structure

    index.html          page layout
    css/style.css       appearance of the app and the overlays
    js/data.js          ALL exercises: positions and answers (edit this)
    js/core.js          saving, marking, scores
    js/items.js         one renderer per interaction type
    js/app.js           navigation, zoom, answer pad, assessments, score screen
    pages/              30 page images, 1133 × 1587 PNG
    thumbs/             page previews
    tools/              script that rebuilds pages/ from the PDF
    PLAN.md             page-by-page plan and answer key (teacher)
    QA.md               what was checked, and points to confirm

## Maintenance

- Open `index.html?debug=1` to see every hotspot and its id over the page. Clicking prints
  page coordinates in the browser console.
- Fix an answer: find its id in `js/data.js` and change the answer. For a multiple-choice
  item the answer is the option position counted from **0**.
- Move a box: change its `[x, y, width, height]` (page-image pixels).
- Page images are the PDF's own scan pixels (not resized), converted from CMYK to sRGB and
  stored without further lossy compression.
