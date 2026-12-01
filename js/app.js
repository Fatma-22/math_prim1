/* =====================================================================
   APP — navigation, zoom, answer pad, tools, assessments, scores.
   ===================================================================== */
(function () {
  'use strict';
  const C = window.Core, I = window.Items, WB = C.WB;
  const $ = (id) => document.getElementById(id);
  const viewport = $('viewport'), sizer = $('sizer'), stage = $('stage'), overlay = $('overlay');
  const img = $('page-img'), dock = $('dock'), toolbar = $('toolbar'), modal = $('modal'), card = modal.firstElementChild;
  const DEBUG = /[?&]debug=1/.test(location.search);
  const pad2 = (n) => String(n).padStart(2, '0');

  let current = 1, scale = 1, toastTimer = null, modalClose = null;
  const freshUI = () => ({ active: null, draft: null, spec: null, multi: {}, pending: null, checked: {}, color: 'red', pen: { mode: 'circle', color: '#1668c7' }, stamp: null, paintMode: 'paint' });
  const page = () => WB.pages[current - 1];
  const bookLabel = (p) => (p.bookPage ? `Book page ${p.bookPage}` : 'Cover');
  let ui = freshUI();

  /* ---------- small DOM helper for app chrome ---------- */
  function h(tag, props, ...kids) {
    const n = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (k.startsWith('on')) n[k] = v;
      else if (k === 'class') n.className = v;
      else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
    });
    if (tag === 'button') n.type = 'button';
    kids.flat().forEach((k) => { if (k != null && k !== false) n.append(k); });
    return n;
  }

  function toast(text, kind) {
    const t = $('toast');
    t.textContent = text; t.className = kind || ''; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 1800);
  }

  /* ---------- rendering ---------- */
  const ctx = {
    root: overlay,
    get ui() { return ui; },
    toast,
    point(e) { const b = stage.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * page().w, (e.clientY - b.top) / b.height * page().h]; },
    changed(feedbackId) {
      render();
      if (!feedbackId) return;
      const q = C.questions[feedbackId];
      if (!q || q.a) return;                       // no hints during assessments
      const r = C.mark(feedbackId);
      if (r === 'ok') toast('🌟 Well done!', 'good');
      else if (r === 'bad') toast('Not yet. Try again!', 'try');
    },
    open: openPad,
    openStory,
    submit: submitModel,
  };

  function render() {
    I.renderPage(WB.pages[current - 1], ctx);
    if (DEBUG) debugBoxes();
    updateClear();
    updateStatus();
  }

  function updateStatus() {
    const p = WB.pages[current - 1];
    const s = C.practiceScore(current);
    const st = $('page-status');
    st.textContent = `Page ${current} of ${WB.pages.length}`;
    const mods = Object.values(C.models).filter((m) => m.buttons.some((b) => b.page === current));
    let sub = bookLabel(p);
    if (s.total) sub += ` · ⭐ ${s.right}/${s.total}`;
    else if (mods.length) sub += ` · ${mods.filter((m) => C.isSubmitted(m.id)).length}/${mods.length} submitted`;
    st.appendChild(h('small', null, sub));
  }

  function go(n, keepScroll) {
    n = Math.min(WB.pages.length, Math.max(1, n | 0));
    closePad(true);
    const keep = { color: ui.color, pen: ui.pen, multi: ui.multi, checked: ui.checked };
    ui = Object.assign(freshUI(), keep);
    current = n; C.state.page = n; C.save();
    overlay.textContent = '';
    img.src = `pages/page-${pad2(n)}.jpg`;
    img.alt = `${bookLabel(WB.pages[n - 1])}: ${WB.pages[n - 1].title}`;
    $('page-select').value = n;
    $('btn-prev').disabled = n === 1;
    $('btn-next').disabled = n === WB.pages.length;
    buildToolbar();
    render();
    fit();
    if (!keepScroll) viewport.scrollTo(0, 0);
    if (n < WB.pages.length) new Image().src = `pages/page-${pad2(n + 1)}.jpg`;
  }

  /* ---------- zoom: 'auto' | 'page' | 'width' | number ---------- */
  function fit() {
    const pad = window.innerWidth <= 700 ? 8 : 16;
    const aw = viewport.clientWidth - pad, ah = viewport.clientHeight - pad;
    const mode = C.state.settings.zoom || 'auto';
    const { w, h: ph } = page();
    stage.style.width = `${w}px`; stage.style.height = `${ph}px`;
    const wide = aw / w, whole = Math.min(wide, ah / ph);
    scale = mode === 'width' ? wide : mode === 'page' ? whole : typeof mode === 'number' ? mode : Math.min(wide, 900 / w);
    scale = Math.max(0.15, Math.min(3, scale));
    stage.style.transform = `scale(${scale})`;
    sizer.style.width = Math.floor(w * scale) + 'px';
    sizer.style.height = Math.floor(ph * scale) + 'px';
    $('fit-label').textContent = mode === 'page' ? 'Wide' : 'Whole page';
  }
  function zoom(factor) { C.state.settings.zoom = Math.max(0.15, Math.min(3, scale * factor)); C.save(); fit(); }

  /* ---------- answer pad ---------- */
  function openPad(spec) {
    if (ui.spec && ui.spec.key !== spec.key) commitPad(true);
    if (spec.kind === 'text' || spec.kind === 'date') { closePad(true); openText(spec); return; }
    ui.spec = spec; ui.active = spec.key; ui.draft = spec.value == null ? '' : String(spec.value);
    ui.touched = false;
    buildPad(); render(); keepVisible(spec.key);
    const n = overlay.querySelector(`[data-key="${spec.key}"]`); if (n) n.focus({ preventScroll: true });
  }
  function keepVisible(key) {
    requestAnimationFrame(() => {
      const f = overlay.querySelector(`[data-key="${key}"]`);
      if (!f) return;
      const a = f.getBoundingClientRect(), v = viewport.getBoundingClientRect();
      if (a.top < v.top + 30 || a.bottom > v.bottom - 30) viewport.scrollBy({ top: a.top - v.top - v.height / 2, behavior: 'smooth' });
      if (a.left < v.left || a.right > v.right) viewport.scrollBy({ left: a.left - v.left - v.width / 2, behavior: 'smooth' });
    });
  }
  function buildPad() {
    const s = ui.spec;
    dock.textContent = '';
    dock.hidden = false;
    dock.className = s.layout || '';
    if (s.kind === 'pick') {
      dock.append(h('div', { class: 'label' }, 'Choose your answer'));
      s.options.forEach((o) => dock.append(h('button', { class: 'word' + (ui.draft === o ? ' on' : ''), onclick: () => { ui.draft = o; ui.touched = true; commitPad(); } }, o)));
      dock.append(h('button', { title: 'Erase', 'aria-label': 'Erase', onclick: () => { ui.draft = ''; ui.touched = true; commitPad(); } }, '⌫'));
      dock.append(h('button', { 'aria-label': 'Close', onclick: () => closePad() }, '✕'));
      return;
    }
    dock.append(h('div', { class: 'readout', 'aria-live': 'polite' }, ui.draft || '…'));
    const keys = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
    if (s.kind === 'sentence') keys.push('−', '+', '=');
    keys.forEach((k) => dock.append(h('button', { 'data-k': k, onclick: () => type(k) }, k)));
    dock.append(h('button', { 'aria-label': 'Erase', onclick: () => type('back') }, '⌫'));
    dock.append(h('button', { class: 'go', 'data-k': 'ok', onclick: () => commitPad() }, '✓ OK'));
    dock.append(h('button', { 'aria-label': 'Close', onclick: () => closePad() }, '✕'));
  }
  function type(k) {
    const s = ui.spec; if (!s) return;
    const max = s.kind === 'sentence' ? 12 : s.maxLength || 2;
    let d = ui.touched ? ui.draft : '';
    if (k === 'back') d = ui.draft.slice(0, -1);
    else if (k === '10' && s.kind !== 'sentence') d = '10';
    else d = (d + k).slice(0, max);
    ui.draft = d; ui.touched = true;
    const out = dock.querySelector('.readout'); if (out) out.textContent = d || '…';
    render();
  }
  function commitPad(silent) {
    const s = ui.spec; if (!s) return;
    const changed = ui.touched;
    if (changed) s.commit(ui.draft);
    const nextKey = s.next, qid = s.qid;
    ui.spec = ui.active = ui.draft = null; dock.hidden = true;
    if (silent) return;
    ctx.changed(changed ? qid : null);
    if (nextKey && changed) {
      const n = overlay.querySelector(`[data-key="${nextKey}"]`);
      if (n && !n.textContent) n.click();
    }
  }
  function closePad(commit) {
    if (!ui.spec) { dock.hidden = true; return; }
    if (commit) { commitPad(true); return; }
    ui.spec = ui.active = ui.draft = null; dock.hidden = true; render();
  }

  /* ---------- tools shown only on pages that need them ---------- */
  function updateClear() {
    const b = toolbar.querySelector('#btn-clear-count');
    if (b) b.disabled = !C.hasCounted(current);
  }
  function buildToolbar() {
    const items = WB.pages[current - 1].items;
    const has = (t) => items.some((i) => i.type === t);
    const paints = items.some((i) => i.paint);
    toolbar.textContent = '';
    const press = (btn, on) => { btn.setAttribute('aria-pressed', on); return btn; };
    const rebuild = () => buildToolbar();
    if (items.some((i) => C.COUNTING.includes(i.type))) {
      toolbar.append(h('button', { class: 'text clear', id: 'btn-clear-count', title: 'Erase the counting numbers and start again from 1', onclick: () => {
        closePad(true); C.clearCount(current); render(); toast('Count cleared. Start again from 1.');
      } }, '🔄 Clear count · مسح العد'));
    }
    if (paints) {
      [['paint', '🖌 Colour'], ['count', '👆 Count']].forEach(([m, label]) => toolbar.append(press(h('button', { class: 'text', 'data-paint': m, onclick: () => { ui.paintMode = m; rebuild(); render(); } }, label), ui.paintMode === m)));
    }
    if (has('color') || has('tally') || has('pairs') || paints) {
      toolbar.append(h('span', null, 'Colour:'));
      I.COLORS.forEach(([name, hex]) => {
        const b = h('button', { 'aria-label': name, title: name, 'data-color': name, onclick: () => { ui.color = name; rebuild(); } });
        b.style.background = hex; toolbar.append(press(b, ui.color === name));
      });
      toolbar.append(press(h('button', { class: 'text', 'data-color': 'erase', onclick: () => { ui.color = 'erase'; rebuild(); } }, 'Eraser'), ui.color === 'erase'));
    }
    if (items.some((i) => i.type === 'draw' && !i.paint)) {
      toolbar.append(h('span', null, 'Draw:'));
      [['circle', '◯ Circle'], ['pen', '✏️ Pencil'], ['erase', 'Eraser']].forEach(([m, label]) =>
        toolbar.append(press(h('button', { class: 'text', 'data-mode': m, onclick: () => { ui.pen = Object.assign({}, ui.pen, { mode: m }); rebuild(); } }, label), ui.pen.mode === m)));
      ['#1668c7', '#d11f2f', '#15803d', '#222222'].forEach((c) => {
        const b = h('button', { 'aria-label': 'Pencil colour', onclick: () => { ui.pen = { mode: ui.pen.mode === 'erase' ? 'pen' : ui.pen.mode, color: c }; rebuild(); } });
        b.style.background = c; toolbar.append(press(b, ui.pen.color === c));
      });
    }
    const two = items.find((i) => i.type === 'stamp' && i.icons.length > 1);
    if (two) {
      if (!two.icons.includes(ui.stamp)) ui.stamp = two.icons[0];
      toolbar.append(h('span', null, 'Measure with:'));
      two.icons.forEach((ic) => toolbar.append(press(h('button', { onclick: () => { ui.stamp = ic; rebuild(); } }, ic), ui.stamp === ic)));
    }
    toolbar.hidden = !toolbar.children.length;
    updateClear();
  }

  /* ---------- modal ---------- */
  function showModal(nodes, onClose) {
    card.textContent = ''; card.append(...nodes.filter(Boolean)); modal.hidden = false; card.scrollTop = 0;
    modalClose = onClose || null;
    const f = card.querySelector('textarea,input,.btn.primary,button'); if (f) f.focus({ preventScroll: true });
  }
  function hideModal() { if (modal.hidden) return; modal.hidden = true; card.textContent = ''; const f = modalClose; modalClose = null; if (f) f(); }
  const actions = (...b) => h('div', { class: 'actions' }, b);
  const button = (label, fn, cls) => h('button', { class: 'btn ' + (cls || ''), onclick: fn }, label);
  function confirmBox(title, text, yes, onYes, danger) {
    showModal([h('h2', null, title), h('p', null, text),
      actions(button('Go back', hideModal), button(yes, () => { hideModal(); onYes(); }, danger ? 'warn' : 'primary'))]);
  }

  function openText(spec) {
    const date = spec.kind === 'date';
    const input = h('input', { class: 'line', maxlength: date ? 7 : 40, placeholder: date ? 'day/month' : '', inputmode: date ? 'numeric' : 'text', 'aria-label': spec.label });
    input.value = spec.value || '';
    const done = () => { spec.commit(input.value.trim()); hideModal(); render(); };
    input.onkeydown = (e) => { if (e.key === 'Enter') done(); };
    showModal([h('h2', null, spec.label), input, actions(button('Cancel', hideModal), button('Save', done, 'primary'))]);
  }

  /* ---------- "make a story": write and/or draw ---------- */
  function openStory(it) {
    const lock = C.isSubmitted(it.a);
    const text = h('textarea', { placeholder: 'Write your story here…', 'aria-label': 'Your story', readonly: lock });
    text.value = C.val(it.id) || '';
    text.oninput = () => C.set(it.id, text.value);
    const canvas = h('canvas', { class: 'draw', 'aria-label': 'Draw your story' });
    const pen = { mode: 'pen', color: '#1668c7' };
    const sketch = h('div', { class: 'sketch' }, canvas);
    const surface = I.surface(canvas, 660, 188, it.id + ':draw', () => pen);
    if (lock) canvas.style.pointerEvents = 'none';
    const tools = h('div', { class: 'tools' },
      button('✏️ Pencil', () => { pen.mode = 'pen'; }), button('◯ Circle', () => { pen.mode = 'circle'; }),
      button('Eraser', () => { pen.mode = 'erase'; }), button('Clear drawing', () => { C.set(it.id + ':draw', null); surface.redraw(); }));
    showModal([h('h2', null, it.label), h('p', null, 'Tell your story: write it, draw it, or both.'), text, sketch,
      lock ? null : tools, actions(button('Done', hideModal, 'primary'))], render);
  }

  /* ---------- assessments ---------- */
  function submitModel(a) {
    closePad(true);
    if (C.isSubmitted(a)) { showResult(a); return; }
    render();
    const s = C.modelScore(a), m = C.models[a];
    const finish = () => { C.submit(a); ui.multi = {}; render(); showResult(a); };
    if (s.unanswered) {
      confirmBox(`Submit ${m.name}?`, `${s.unanswered} question${s.unanswered > 1 ? 's are' : ' is'} not answered yet${m.questions.some((q) => q.page !== current) ? ' (this model may continue on another page)' : ''}.`, 'Submit now', finish);
    } else finish();
  }
  function showResult(a) {
    const m = C.models[a], s = C.modelScore(a), sub = C.state.subs[a];
    const stars = s.total ? Math.round(s.right / s.total * 5) : 0;
    const list = h('ul', { class: 'qlist' }, m.questions.map((q) => {
      const r = C.mark(q.id);
      const label = typeof q.q === 'number' ? `Question ${q.q}` : q.q;
      if (q.manual) {
        const has = C.val(q.item.id) || C.val(q.item.id + ':draw');
        const t = (value, text, aria) => h('button', { 'aria-pressed': sub.teacher[q.id] === value, 'aria-label': aria, onclick: () => { C.teacherMark(a, q.id, value); render(); showResult(a); } }, text);
        return h('li', { class: r === 'empty' ? '' : r }, h('i', null, r === 'ok' ? '✓' : r === 'bad' ? '✗' : '?'),
          h('span', null, `${label}: story (${has ? 'written' : 'not written'}). Teacher marks:`),
          h('button', { onclick: () => { hideModal(); go(q.page); openStory(q.item); } }, 'Read'),
          t(true, '✓', 'Mark story correct'), t(false, '✗', 'Mark story incorrect'));
      }
      return h('li', { class: r }, h('i', null, r === 'ok' ? '✓' : '✗'),
        h('span', null, `${label}: ${r === 'ok' ? 'correct' : r === 'empty' ? 'not answered' : 'not correct'}`),
        h('button', { onclick: () => { hideModal(); go(q.page); } }, `p.${q.page}`));
    }));
    showModal([
      h('h2', null, `${m.set}: ${m.name}`),
      h('div', { class: 'bigscore' }, `${s.right} / ${s.total}`),
      h('div', { class: 'stars', 'aria-hidden': 'true' }, '★'.repeat(stars) + '☆'.repeat(5 - stars)),
      s.pending ? h('p', null, 'The story question is added to the score after a teacher marks it.') : null,
      list,
      h('p', null, `Attempts: ${sub.attempts} · Best: ${sub.best.right}/${sub.best.total}`),
      actions(
        button('↺ Try again', () => { C.retry(a); ui.multi = {}; hideModal(); render(); toast('Try again. You can do it!'); }),
        s.right < s.total ? button(sub.showKey ? 'Hide answers' : 'Show answers on page', () => { sub.showKey = !sub.showKey; C.save(); hideModal(); render(); }) : null,
        button('Close', hideModal, 'primary')),
    ]);
  }

  function showScores() {
    closePad(true); render();
    const practice = C.practiceScore();
    const ids = Object.keys(C.models);
    const done = ids.filter((a) => C.isSubmitted(a) || (C.state.subs[a] || {}).best);
    const best = done.reduce((t, a) => { const b = C.state.subs[a].best; return b ? [t[0] + b.right, t[1] + b.total] : t; }, [0, 0]);
    const tile = (big, text) => h('div', { class: 'tile' }, h('b', null, big), text);
    const rows = ids.map((a, i) => {
      const m = C.models[a], sub = C.state.subs[a] || {}, first = i % 3 === 0;
      const now = C.isSubmitted(a) ? C.modelScore(a) : null;
      return [
        first ? h('tr', null, h('th', { colspan: 5 }, m.set)) : null,
        h('tr', { 'data-row': a }, h('td', null, m.name),
          h('td', null, now ? `${now.right}/${now.total}${now.pending ? ' + story' : ''}` : '—'),
          h('td', null, sub.best ? `${sub.best.right}/${sub.best.total}` : '—'),
          h('td', null, String(sub.attempts || 0)),
          h('td', null, h('button', { onclick: () => { hideModal(); go(m.buttons[0].page); } }, 'Open'))),
      ];
    });
    const perPage = WB.pages.map((p) => ({ p, s: C.practiceScore(p.n) })).filter((x) => x.s.total).map(({ p, s }) =>
      h('tr', null, h('td', null, `Page ${p.n} · ${p.title}`), h('td', null, `${s.right}/${s.total}`),
        h('td', null, h('button', { onclick: () => { hideModal(); go(p.n); } }, 'Open'))));
    showModal([
      h('h2', null, '⭐ My score summary'),
      h('div', { class: 'tiles' },
        tile(`${practice.right}/${practice.total}`, 'Classwork and homework correct'),
        tile(`${done.length}/${ids.length}`, 'Assessment models done'),
        tile(best[1] ? `${Math.round(best[0] / best[1] * 100)}%` : '—', best[1] ? `Best assessment scores: ${best[0]}/${best[1]}` : 'Best assessment scores')),
      h('h3', null, 'Weekly assessments'),
      h('table', null, h('tr', null, ['Model', 'Score', 'Best', 'Tries', ''].map((t) => h('th', null, t))), rows.flat()),
      h('h3', null, 'Classwork and homework'),
      h('table', null, perPage),
      C.storageOK ? null : h('p', null, '⚠ This browser is not saving progress (private window or blocked storage).'),
      actions(
        button('Erase all progress', () => confirmBox('Erase all progress?', 'Every answer, drawing and score will be deleted from this browser.', 'Erase', () => { C.resetAll(); ui = freshUI(); go(1); }, true), 'warn'),
        button('Close', hideModal, 'primary')),
    ]);
  }

  function showPages() {
    closePad(true); render();
    const grid = h('div', { class: 'thumbs' }, WB.pages.map((p) => {
      const s = C.practiceScore(p.n);
      return h('button', { class: p.n === current ? 'now' : '', title: p.title, onclick: () => { hideModal(); go(p.n); } },
        h('img', { src: `thumbs/page-${pad2(p.n)}.jpg`, alt: '', loading: 'lazy' }),
        `${p.n} (${p.bookPage ? `p.${p.bookPage}` : 'cover'})${s.total ? ` · ${s.right}/${s.total}` : ''}`);
    }));
    showModal([h('h2', null, 'All pages'), grid, actions(button('Close', hideModal, 'primary'))]);
  }

  /* ---------- debug overlay for maintainers: index.html?debug=1 ---------- */
  function debugBoxes() {
    const box = (r, label) => {
      const d = document.createElement('div'); d.className = 'debug';
      Object.assign(d.style, { left: r[0] + 'px', top: r[1] + 'px', width: r[2] + 'px', height: r[3] + 'px' });
      d.textContent = label; overlay.appendChild(d);
    };
    WB.pages[current - 1].items.forEach((it) => {
      if (it.r) box(it.r, it.id);
      if (it.boxes) it.boxes.forEach((r) => box(r, it.id));
      if (it.options && Array.isArray(it.options[0])) it.options.forEach((r, i) => box(r, `${it.id}:${i}`));
      if (it.objects) it.objects.forEach((r, i) => box(r, i));
      if (it.points) it.points.forEach((p, i) => box([p[0] - 3, p[1] - 3, 6, 6], i));
      if (it.zones) it.zones.forEach((r, i) => box(r, `${it.id}:${i}`));
      if (it.c) box([it.c[0] - it.rx, it.c[1] - it.ry, it.rx * 2, it.ry * 2], it.id);
      if (it.left) [...it.left, ...it.right].forEach((p) => box([p[0] - 3, p[1] - 3, 6, 6], ''));
    });
  }
  if (DEBUG) stage.addEventListener('click', (e) => console.log('page point', ctx.point(e).map(Math.round)), true);

  /* ---------- full screen ---------- */
  const root = document.documentElement;
  const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;
  function immersive(on) {
    document.body.classList.toggle('immersive', on); $('btn-exit-immersive').hidden = !on; fit();
  }
  function toggleFull() {
    if (fsElement()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    const req = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!req) { immersive(true); return; }
    const p = req.call(root);
    if (p && p.catch) p.catch(() => immersive(true));
  }
  ['fullscreenchange', 'webkitfullscreenchange'].forEach((ev) => document.addEventListener(ev, () => {
    $('btn-full').setAttribute('aria-pressed', !!fsElement()); setTimeout(fit, 60);
  }));

  /* ---------- wiring ---------- */
  const select = $('page-select');
  let chapter = null, group = null;
  WB.pages.forEach((p) => {
    const names = { Start: 'Start of the book', General: 'General exercises', End: 'End of the book' };
    if (p.chapter !== chapter) { chapter = p.chapter; group = h('optgroup', { label: names[chapter] || `Chapter ${chapter}` }); select.append(group); }
    group.append(h('option', { value: p.n }, `${p.n}. ${p.title}${p.bookPage ? ` (p.${p.bookPage})` : ''}`));
  });
  select.onchange = () => go(Number(select.value));
  $('btn-prev').onclick = () => go(current - 1);
  $('btn-next').onclick = () => go(current + 1);
  $('btn-pages').onclick = showPages;
  $('btn-scores').onclick = showScores;
  $('btn-full').onclick = toggleFull;
  $('btn-exit-immersive').onclick = () => immersive(false);
  $('btn-zoom-in').onclick = () => zoom(1.2);
  $('btn-zoom-out').onclick = () => zoom(1 / 1.2);
  $('btn-fit').onclick = () => { C.state.settings.zoom = C.state.settings.zoom === 'page' ? 'width' : 'page'; C.save(); fit(); viewport.scrollTo(0, 0); };
  const setSpots = (on) => { C.state.settings.spots = on; C.save(); document.body.classList.toggle('spots', on); $('btn-spots').setAttribute('aria-pressed', on); };
  $('btn-spots').onclick = () => setSpots(!C.state.settings.spots);
  $('btn-original').onclick = () => {
    closePad(true); render();
    const on = document.body.classList.toggle('original');
    $('btn-original').setAttribute('aria-pressed', on);
  };
  $('btn-reset').onclick = () => confirmBox('Start this page again?', 'Answers and drawings on this page will be erased. Models that continue on another page will need to be submitted again.', 'Erase this page', () => {
    closePad(false); C.resetPage(current); ui = freshUI(); buildToolbar(); render();
  }, true);
  modal.addEventListener('pointerdown', (e) => { if (e.target === modal) hideModal(); });

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!modal.hidden) { if (e.key === 'Escape') hideModal(); return; }
    if (ui.spec) {
      if (e.key === 'Escape') closePad(false);
      else if (ui.spec.kind !== 'pick') {
        if (/^[0-9]$/.test(e.key) || (ui.spec.maxLength && e.key === '/')) type(e.key);
        else if (ui.spec.kind === 'sentence' && ['-', '+', '='].includes(e.key)) type(e.key === '-' ? '−' : e.key);
        else if (e.key === 'Backspace') type('back');
        else if (e.key === 'Enter') commitPad();
        else return;
        e.preventDefault();
      }
      return;
    }
    if (e.target.tagName === 'SELECT') return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(current + 1); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(current - 1); }
  });

  let resizeTimer = null, lastW = window.innerWidth;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (window.innerWidth !== lastW && typeof C.state.settings.zoom === 'number') C.state.settings.zoom = 'auto';
      lastW = window.innerWidth; fit();
    }, 80);
  });
  img.addEventListener('error', () => toast('Page picture not found. Keep the "pages" folder next to index.html.', 'try'));

  setSpots(C.state.settings.spots !== false);
  go(C.state.page || 1);
  if (!C.storageOK) toast('Progress will not be saved in this browser.', 'try');
  window.App = { go, get page() { return current; } };
})();
