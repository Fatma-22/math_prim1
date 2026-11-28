/* =====================================================================
   ITEMS — one renderer per interaction type. Each draws transparent
   controls on top of the page image, in page pixels.
   ===================================================================== */
(function () {
  'use strict';
  const C = window.Core;
  const SVG = 'http://www.w3.org/2000/svg';

  const COLORS = [
    ['red', '#e53935'], ['orange', '#fb8c00'], ['yellow', '#fdd835'], ['green', '#43a047'],
    ['blue', '#42a5f5'], ['purple', '#8e44ad'], ['brown', '#a1673f'], ['grey', '#a7adb5'], ['pink', '#f48fb1'],
  ];

  /* ---------- DOM helpers ---------- */
  function el(tag, cls, box, parent, attrs) {
    const n = document.createElement(tag);
    n.className = 'el ' + (cls || '');
    if (box) Object.assign(n.style, { left: box[0] + 'px', top: box[1] + 'px', width: box[2] != null ? box[2] + 'px' : '', height: box[3] != null ? box[3] + 'px' : '' });
    if (tag === 'button') n.type = 'button';
    if (attrs) Object.entries(attrs).forEach(([k, v]) => { if (k === 'text') n.textContent = v; else n.setAttribute(k, v); });
    if (parent) parent.appendChild(n);
    return n;
  }
  function svg(tag, attrs, parent) {
    const n = document.createElementNS(SVG, tag);
    Object.entries(attrs || {}).forEach(([k, v]) => n.setAttribute(k, v));
    if (parent) parent.appendChild(n);
    return n;
  }
  function ring(ctx, r, cls, grow) {
    const g = 5 + (grow || 0);
    const w = r[2] + g * 2, h = r[3] + g * 2;
    const s = svg('svg', { class: 'el ring ' + (cls || ''), viewBox: `0 0 ${w} ${h}` });
    Object.assign(s.style, { left: r[0] - g + 'px', top: r[1] - g + 'px', width: w + 'px', height: h + 'px' });
    svg('ellipse', { cx: w / 2, cy: h / 2, rx: w / 2 - 2, ry: h / 2 - 2, transform: `rotate(-2 ${w / 2} ${h / 2})` }, s);
    ctx.root.appendChild(s);
  }
  function badge(ctx, x, y, status, text, extra) {
    const t = text != null ? text : status === 'ok' ? '✓' : '✗';
    el('div', `badge ${status || ''} ${extra || ''}`, [Math.min(x, 1117), y], ctx.root, { text: t });
  }
  function keytag(ctx, x, y, text, cls) { el('div', 'keytag ' + (cls || ''), [x, y], ctx.root, { text }); }
  /* correct answer beside a box; boxes in the left margin get it underneath */
  function fieldKey(ctx, r, text) {
    if (r[0] < 150) keytag(ctx, r[0] + r[2] / 2, r[1] + r[3] + 1, text);
    else keytag(ctx, r[0] + r[2] + 12, r[1] + r[3] / 2, text, 'side');
  }

  /* ---------- feedback rules ---------- */
  const locked = (a) => C.isSubmitted(a);
  /* Assessment answers stay hidden until the model is submitted. */
  function status(qid) {
    const q = C.questions[qid];
    if (!q) return null;
    const r = C.mark(qid);
    if (q.a) return C.isSubmitted(q.a) ? (r === 'ok' ? 'ok' : 'bad') : null;
    return r === 'empty' ? null : r;
  }
  const showKey = (a) => C.isSubmitted(a) && C.state.subs[a].showKey;

  /* ---------- text-like fields (number, word, sentence, written) ---------- */
  function field(ctx, o) {
    const [, , w, h] = o.r;
    const active = ctx.ui.active === o.key;
    const shown = active && ctx.ui.draft != null ? ctx.ui.draft : o.value;
    const text = shown == null ? '' : String(shown);
    const b = el('button', 'field', o.r, ctx.root, { 'aria-label': o.label, 'data-key': o.key });
    if (text) b.classList.add('filled');
    if (active) b.classList.add('active');
    if (o.status) b.classList.add(o.status);
    if (o.free) b.classList.add('free');
    b.textContent = text;
    b.style.fontSize = Math.max(11, Math.min(h * 0.8, (w - 4) / Math.max(1, text.length * 0.56))) + 'px';
    b.disabled = !!o.disabled;
    b.onclick = () => ctx.open(o);
    return b;
  }

  const R = {};

  R.num = R.sentence = R.pick = (ctx, it) => {
    const st = status(it.id);
    field(ctx, {
      key: it.id, r: it.r, kind: it.type, options: it.options, value: C.val(it.id), status: st,
      disabled: locked(it.a), label: 'Answer box', qid: C.questions[it.id] ? it.id : null,
      commit: (v) => C.set(it.id, v),
    });
    if (st) badge(ctx, it.r[0] + it.r[2] - 4, it.r[1] + 3, st);
    if (showKey(it.a) && st === 'bad') fieldKey(ctx, it.r, it.answer);
  };

  R.free = (ctx, it) => {
    field(ctx, {
      key: it.id, r: it.r, kind: it.kind === 'num' ? 'num' : it.kind, value: C.val(it.id), free: true,
      label: it.label, maxLength: it.kind === 'date' ? 7 : 3, commit: (v) => C.set(it.id, v),
    });
  };

  R.eq = (ctx, it) => {
    const values = C.val(it.id) || [];
    const st = status(it.id);
    it.boxes.forEach((r, i) => {
      field(ctx, {
        key: `${it.id}.${i}`, r, kind: 'num', value: values[i], status: st, disabled: locked(it.a),
        label: `Number box ${i + 1}`, qid: it.id,
        next: i + 1 < it.boxes.length ? `${it.id}.${i + 1}` : null,
        commit: (v) => {
          const e = (C.val(it.id) || []).slice();
          while (e.length < it.boxes.length) e.push('');
          e[i] = v || '';
          C.set(it.id, e.some((x) => x !== '' && x != null) ? e : null);
        },
      });
    });
    const last = it.boxes[it.boxes.length - 1];
    if (st) badge(ctx, last[0] + last[2] + 18, last[1] + last[3] / 2, st);
    if (showKey(it.a) && st === 'bad') {
      const [x, y, z] = it.answer.map(Number);
      const op = x - y === z ? '−' : '+';
      keytag(ctx, last[0] + last[2] + 36, last[1] + last[3] / 2, `${x} ${op} ${y} = ${z}`, 'side');
    }
  };

  R.choice = (ctx, it) => {
    const v = C.val(it.id);
    const st = status(it.id);
    it.options.forEach((r, i) => {
      const b = el('button', 'hot choice' + (v === i ? ' sel' : ''), r, ctx.root, { 'aria-label': `Choice ${i + 1}`, 'aria-pressed': v === i, 'data-id': it.id });
      b.disabled = locked(it.a);
      b.onclick = () => {
        C.set(it.id, v === i ? null : i);
        ctx.changed(v === i || it.a ? null : it.id);
      };
    });
    if (v !== undefined) {
      const r = it.options[v];
      ring(ctx, r, st);
      if (st) badge(ctx, r[0] + r[2] + 4, r[1], st);
    }
    if (showKey(it.a) && st === 'bad') ring(ctx, it.options[it.answer], 'key', 3);
  };

  /* several "circle the …" questions sharing one picture */
  R.multi = (ctx, it) => {
    const open = it.questions.filter((s) => !locked(s.a));
    let current = ctx.ui.multi[it.id];
    if (!open.some((s) => s.id === current)) {
      const next = open.find((s) => C.val(s.id) === undefined) || open[0];
      current = next && next.id;
    }
    it.questions.forEach((s, j) => {
      const st = status(s.id);
      const line = el('button', 'qline' + (s.id === current ? ' active' : ''), s.r, ctx.root, { 'aria-label': `Question ${s.q}`, 'data-q': s.id });
      line.disabled = locked(s.a);
      line.onclick = () => { ctx.ui.multi[it.id] = s.id; ctx.changed(); };
      if (st) badge(ctx, s.r[0] + s.r[2] + 18, s.r[1] + s.r[3] / 2, st);
      const v = C.val(s.id);
      const bx = (i) => it.objects[i][0] + 12 + j * 21;
      if (showKey(s.a) && st === 'bad') {
        ring(ctx, it.objects[s.answer], 'key', j * 5);
        badge(ctx, bx(s.answer), it.objects[s.answer][1] + it.objects[s.answer][3] + 8, 'ok', s.q, 'qn');
      }
      ctx.after.push(() => {
        if (v === undefined) return;
        ring(ctx, it.objects[v], st, j * 5);
        badge(ctx, bx(v), it.objects[v][1] - 8, st, s.q, 'qn');
      });
    });
    it.objects.forEach((r, i) => {
      const b = el('button', 'hot choice', r, ctx.root, { 'aria-label': `Picture ${i + 1}`, 'data-id': it.id });
      b.disabled = !current;
      b.onclick = () => {
        const same = C.val(current) === i;
        C.set(current, same ? null : i);
        if (!same) {
          const next = open.find((s) => C.val(s.id) === undefined);
          ctx.ui.multi[it.id] = next ? next.id : current;
        } else ctx.ui.multi[it.id] = current;
        ctx.changed();
      };
    });
  };

  /* ---------- matching: drag from dot to dot, or tap one then the other ---------- */
  R.match = (ctx, it) => {
    const layer = svg('svg', { class: 'lines' });
    ctx.root.appendChild(layer);
    const v = C.val(it.id) || {};
    const line = (a, b, cls) => svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: cls || '' }, layer);
    Object.entries(v).forEach(([l, r]) => {
      const st = status(`${it.id}#${l}`);
      line(it.left[l], it.right[r], st);
      if (st) badge(ctx, (it.left[l][0] * 2 + it.right[r][0]) / 3, (it.left[l][1] * 2 + it.right[r][1]) / 3, st);
    });

    const connect = (l, r) => {
      const m = Object.assign({}, C.val(it.id));
      Object.keys(m).forEach((k) => { if (m[k] === r) delete m[k]; });
      m[l] = r;
      C.set(it.id, m);
      ctx.ui.pending = null;
      ctx.changed(`${it.id}#${l}`);
    };
    const ends = [];
    const choose = (end) => {
      const p = ctx.ui.pending;
      if (p && p.id === it.id && p.side !== end.side) {
        connect(end.side === 'left' ? end.i : p.i, end.side === 'right' ? end.i : p.i);
        return;
      }
      if (p && p.id === it.id && p.side === end.side && p.i === end.i) {
        ctx.ui.pending = null;
        // second tap on the same end removes its line
        const m = Object.assign({}, C.val(it.id));
        Object.keys(m).forEach((l) => { if ((end.side === 'left' && Number(l) === end.i) || (end.side === 'right' && m[l] === end.i)) delete m[l]; });
        C.set(it.id, Object.keys(m).length ? m : null);
      } else ctx.ui.pending = { id: it.id, side: end.side, i: end.i };
      ctx.changed();
    };

    ['left', 'right'].forEach((side) => it[side].forEach((pt, i) => {
      const end = { side, i, pt };
      const p = ctx.ui.pending;
      const active = p && p.id === it.id && p.side === side && p.i === i;
      const targets = [el('button', 'dot' + (active ? ' active' : ''), [pt[0], pt[1]], ctx.root, { 'aria-label': `${side} dot ${i + 1}` })];
      const z = (it[side + 'Zones'] || [])[i];
      if (z) {
        const zone = el('button', 'zone' + (active ? ' active' : ''), z, null, { 'aria-label': `${side} group ${i + 1}`, tabindex: '-1' });
        ctx.root.insertBefore(zone, ctx.root.firstChild);
        targets.push(zone);
      }
      targets.forEach((t) => {
        t.dataset.end = `${it.id}|${side}|${i}`;
        ends.push(t);
        t.onclick = (ev) => { if (ev.detail === 0) choose(end); };      // keyboard
        t.onpointerdown = (ev) => {
          ev.preventDefault();
          t.setPointerCapture(ev.pointerId);
          const start = [ev.clientX, ev.clientY];
          let temp = null;
          t.onpointermove = (m) => {
            if (!temp && Math.hypot(m.clientX - start[0], m.clientY - start[1]) < 8) return;
            const to = ctx.point(m);
            if (!temp) temp = line(pt, to);
            temp.setAttribute('x2', to[0]); temp.setAttribute('y2', to[1]);
          };
          t.onpointercancel = () => { t.onpointermove = null; if (temp) temp.remove(); };
          t.onpointerup = (u) => {
            t.onpointermove = null;
            if (!temp) { choose(end); return; }
            temp.remove();
            const under = document.elementFromPoint(u.clientX, u.clientY);
            const hit = under && under.closest('[data-end]');
            if (!hit) return;
            const [id, s2, j] = hit.dataset.end.split('|');
            if (id === it.id && s2 !== side) connect(side === 'left' ? i : Number(j), side === 'right' ? i : Number(j));
          };
        };
      });
    }));
  };

  /* ---------- tap-to-count helper (not marked) ---------- */
  R.count = (ctx, it) => {
    const v = C.val(it.id) || [];
    it.points.forEach((p, i) => {
      const s = it.size, n = v.indexOf(i);
      const b = el('button', 'counter', [p[0] - s / 2, p[1] - s / 2, s, s], ctx.root, { 'aria-label': 'Count this picture', 'data-id': it.id });
      if (n >= 0) { const tag = document.createElement('b'); tag.textContent = n + 1; b.appendChild(tag); }
      b.onclick = () => {
        const next = n >= 0 ? v.filter((x) => x !== i) : v.concat(i);
        C.set(it.id, next.length ? next : null);
        ctx.changed();
      };
    });
  };

  /* ---------- cross out (×) ---------- */
  R.cross = (ctx, it) => {
    const v = C.val(it.id) || [];
    // in an assessment, crossing out is a helper: lock it with the model on that page
    const lock = ctx.pageLockedFor(it);
    it.points.forEach((p, i) => {
      const s = it.size;
      const b = el('button', 'crosser', [p[0] - s / 2, p[1] - s / 2, s, s], ctx.root, { 'aria-label': 'Cross out', 'aria-pressed': v.includes(i), 'data-id': it.id });
      b.disabled = lock;
      if (v.includes(i)) {
        const mark = svg('svg', { viewBox: '0 0 10 10', preserveAspectRatio: 'none' });
        svg('path', { d: 'M1 1 L9 9 M9 1.3 L1.2 9' }, mark);
        b.appendChild(mark);
      }
      b.onclick = () => {
        const next = v.includes(i) ? v.filter((x) => x !== i) : v.concat(i);
        C.set(it.id, next.length ? next : null);
        const done = it.required > 0 && next.length === it.required;
        ctx.changed(done && !v.includes(i) ? it.id : null);
      };
    });
    if (it.required === undefined || !v.length) return;
    // too few: say nothing yet. Right number: tick. Too many: cross.
    const st = v.length === it.required ? 'ok' : v.length > it.required ? 'bad' : null;
    if (st) {
      const x = Math.max(...it.points.map((p) => p[0])), y = Math.min(...it.points.map((p) => p[1]));
      badge(ctx, x + it.size / 2 + 12, y - 8, st);
    }
  };

  /* ---------- colour the picture chart ---------- */
  R.color = (ctx, it) => {
    const v = C.val(it.id) || {};
    const st = it.a ? status(it.id) : (ctx.ui.checked[it.id] ? status(it.id) : null);
    it.cols.forEach(([x0, x1], c) => {
      for (let r = 0; r < it.rows.length - 1; r += 1) {
        const k = `${c},${r}`, y0 = it.rows[r], y1 = it.rows[r + 1];
        const b = el('button', 'cell' + (v[k] ? ' on' : ''), [x0 + 3, y0 + 3, x1 - x0 - 6, y1 - y0 - 6], ctx.root, { 'aria-label': `Colour ${it.names[c]} box ${it.rows.length - 1 - r}`, 'data-id': it.id, 'data-cell': k });
        if (v[k]) b.style.background = COLORS.find((q) => q[0] === v[k])[1];
        b.disabled = locked(it.a);
        b.onclick = () => {
          const m = Object.assign({}, C.val(it.id));
          const pickd = ctx.ui.color;
          if (pickd === 'erase' || m[k] === pickd) delete m[k]; else m[k] = pickd;
          ctx.ui.checked[it.id] = false;
          C.set(it.id, Object.keys(m).length ? m : null);
          ctx.changed();
        };
      }
      const bottom = it.rows[it.rows.length - 1], top = it.rows[0];
      const counts = C.columnCounts(it);
      if (st) badge(ctx, (x0 + x1) / 2, top - 2, counts[c] === it.answer[c] ? 'ok' : 'bad');
      if (showKey(it.a) && st === 'bad') keytag(ctx, (x0 + x1) / 2, bottom - 18, `${it.answer[c]} boxes`);
    });
    if (!it.a && it.check) {
      const b = el('button', 'mini', [it.check[0], it.check[1], 190, 46], ctx.root, { text: '✔ Check colouring' });
      b.onclick = () => {
        if (C.mark(it.id) === 'empty') { ctx.toast('Colour the boxes first.'); return; }
        ctx.ui.checked[it.id] = true;
        ctx.changed(it.id);
      };
    }
    if (it.note && (st || showKey(it.a))) {
      keytag(ctx, it.noteAt[0], it.noteAt[1], it.note);
    }
  };

  /* ---------- measuring grid: tap squares to number them (not marked) ---------- */
  R.grid = (ctx, it) => {
    const [x, y, w, h] = it.r, cw = w / it.cols, ch = h / it.rows;
    const v = C.val(it.id) || [];
    for (let c = 0; c < it.cols; c += 1) {
      for (let r = 0; r < it.rows; r += 1) {
        const k = `${c},${r}`, n = v.indexOf(k);
        const b = el('button', 'gridcell' + (n >= 0 ? ' on' : ''), [x + c * cw, y + r * ch, cw, ch], ctx.root, { 'aria-label': 'Count this square', tabindex: '-1', 'data-id': it.id });
        if (n >= 0) b.textContent = n + 1;
        b.onclick = () => {
          const next = n >= 0 ? v.filter((q) => q !== k) : v.concat(k);
          C.set(it.id, next.length ? next : null);
          ctx.changed();
        };
      }
    }
  };

  /* ---------- drawing ---------- */
  function paint(g, strokes) {
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);   // larger than needed, which is fine
    strokes.forEach((s) => {
      g.strokeStyle = s.c; g.lineWidth = s.t === 'o' ? 3 : 3.5; g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      if (s.t === 'o') g.arc(s.x, s.y, 13, 0, Math.PI * 2);
      else s.p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
      if (s.t !== 'o' && s.p.length === 1) g.lineTo(s.p[0][0] + 0.1, s.p[0][1]);
      g.stroke();
    });
  }
  /* Turns a <canvas> into a drawing surface bound to a stored list of strokes. */
  function surface(canvas, w, h, key, getTool) {
    canvas.width = w * 2; canvas.height = h * 2;
    const g = canvas.getContext('2d');
    g.setTransform(2, 0, 0, 2, 0, 0);
    const strokes = () => C.val(key) || [];
    const redraw = (list) => paint(g, list);
    redraw(strokes());
    const at = (e) => {
      const b = canvas.getBoundingClientRect();
      return [Math.round((e.clientX - b.left) / b.width * w), Math.round((e.clientY - b.top) / b.height * h)];
    };
    const near = (s, p) => (s.t === 'o' ? Math.hypot(s.x - p[0], s.y - p[1]) < 18 : s.p.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 11));
    canvas.onpointerdown = (e) => {
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      const tool = getTool(), p = at(e);
      let list = strokes().slice(), cur = null;
      if (tool.mode === 'circle') list.push({ t: 'o', c: tool.color, x: p[0], y: p[1] });
      else if (tool.mode === 'erase') list = list.filter((s) => !near(s, p));
      else { cur = { t: 'p', c: tool.color, p: [p] }; list.push(cur); }
      redraw(list);
      canvas.onpointermove = (m) => {
        const q = at(m);
        if (cur) { const l = cur.p[cur.p.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 2) { cur.p.push(q); redraw(list); } }
        else if (tool.mode === 'erase') { list = list.filter((s) => !near(s, q)); redraw(list); }
      };
      canvas.onpointerup = canvas.onpointercancel = () => {
        canvas.onpointermove = canvas.onpointerup = canvas.onpointercancel = null;
        C.set(key, list.length ? list : null);
      };
    };
    return { redraw: () => redraw(strokes()) };
  }

  R.draw = (ctx, it) => {
    const [, , w, h] = it.r;
    const c = el('canvas', 'draw', it.r, ctx.root, { 'aria-label': 'Drawing area', 'data-id': it.id });
    surface(c, w, h, it.id, () => ctx.ui.pen);
  };

  R.story = (ctx, it) => {
    const done = !!(C.val(it.id) || C.val(it.id + ':draw'));
    const st = it.a ? (C.isSubmitted(it.a) && C.mark(it.id) !== 'empty' ? C.mark(it.id) : null) : null;
    const b = el('button', 'mini story' + (done ? ' done' : ''), [it.at[0], it.at[1], 38, 38], ctx.root, { text: done ? '✓' : '✎', 'aria-label': `Tell a story for ${it.label}`, title: 'Tell your story', 'data-id': it.id });
    b.onclick = () => ctx.openStory(it);
    if (st) badge(ctx, it.at[0] + 54, it.at[1] + 19, st);
  };

  /* ---------- measuring stamps (hand / foot / pencil), not marked ---------- */
  R.stamp = (ctx, it) => {
    const v = C.val(it.id) || [];
    const area = el('button', 'stamparea', it.r, ctx.root, { 'aria-label': 'Place a measuring mark', 'data-id': it.id });
    area.onclick = (e) => {
      if (e.detail === 0) return;
      const p = ctx.point(e);
      const icon = it.icons.includes(ctx.ui.stamp) ? ctx.ui.stamp : it.icons[0];
      C.set(it.id, v.concat([{ x: Math.round(p[0]), y: Math.round(p[1]), i: icon }]));
      ctx.changed();
    };
    v.forEach((s, i) => {
      const m = el('button', 'stampmark', [s.x, s.y], ctx.root, { text: s.i, 'aria-label': 'Remove mark' });
      const n = v.slice(0, i + 1).filter((q) => q.i === s.i).length;
      const tag = document.createElement('b'); tag.textContent = n; m.appendChild(tag);
      m.onclick = () => { const next = v.filter((_, j) => j !== i); C.set(it.id, next.length ? next : null); ctx.changed(); };
    });
  };

  /* ---------- draw a whole page ---------- */
  function renderPage(page, ctx) {
    ctx.root.textContent = '';
    ctx.after = [];
    // an assessment model's pictures on this page lock when that model is submitted
    ctx.pageLockedFor = (it) => {
      const i = page.items.indexOf(it);
      const owner = page.items.slice(i + 1).find((x) => x.a);
      return !!(owner && locked(owner.a));
    };
    page.items.forEach((it) => R[it.type](ctx, it));
    ctx.after.forEach((f) => f());
    C.WB.assessments.forEach((m) => {
      m.buttons.filter((b) => b.page === page.n).forEach((b) => {
        const done = C.isSubmitted(m.id), s = done ? C.modelScore(m.id) : null;
        const btn = el('button', 'mini submit' + (done ? ' done' : ''), [b.x, b.y, 144, 34], ctx.root, {
          text: done ? `⭐ ${s.right}/${s.total} Results` : '✔ Submit', 'data-model': m.id, 'aria-label': `${done ? 'Results' : 'Submit'} ${m.name}`,
        });
        btn.onclick = () => ctx.submit(m.id);
      });
    });
  }

  window.Items = { renderPage, surface, COLORS };
})();
