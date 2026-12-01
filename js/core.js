/* =====================================================================
   CORE — saved progress, marking and scoring. No page drawing here.
   ===================================================================== */
(function () {
  'use strict';
  const WB = window.WORKBOOK;
  const KEY = 'math-workbook-p1-full:v1';

  /* ---------- index every item and every markable question ---------- */
  const items = {};      // item id -> item (with .page)
  const questions = {};  // question id -> { id, item, page, a, q, index }
  WB.pages.forEach((p) => p.items.forEach((it) => {
    if (items[it.id]) throw new Error('Duplicate id ' + it.id);
    it.page = p.n; items[it.id] = it;
    const add = (id, extra) => {
      questions[id] = Object.assign({ id, item: it, page: p.n, a: it.a || null, q: it.q || null }, extra);
    };
    switch (it.type) {
      case 'choice': case 'num': case 'pick': case 'sentence':
        if (it.answer !== null) add(it.id); break;
      case 'eq': case 'color': case 'clock': add(it.id); break;
      case 'tally': if (it.required > 0) add(it.id); break;
      /* colour pairs: one question for each pair */
      case 'pairs':
        for (let i = 0; i < it.boxes.length / 2; i += 1) add(`${it.id}#${i}`, { index: i });
        break;
      case 'multi': it.questions.forEach((s) => add(s.id, { a: s.a || null, q: s.q, sub: s })); break;
      case 'match': it.answer.forEach((_, i) => add(`${it.id}#${i}`, Object.assign({ index: i }, it.a ? { q: `Question ${it.q} (pair ${i + 1})` } : {}))); break;
      case 'cross': if (it.required > 0) add(it.id); break;
      case 'story': if (it.a) add(it.id, { manual: true }); break;
      default: break;
    }
  }));

  /* ---------- storage (works without it, just doesn't remember) ---------- */
  const blank = () => ({ answers: {}, subs: {}, page: 1, settings: { spots: true } });
  let storageOK = true;
  let state = blank();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) state = Object.assign(blank(), JSON.parse(raw));
  } catch (e) { storageOK = false; }

  let timer = null;
  function flush() {
    clearTimeout(timer); timer = null;
    try { window.localStorage.setItem(KEY, JSON.stringify(state)); storageOK = true; }
    catch (e) { storageOK = false; }
  }
  function save() { clearTimeout(timer); timer = setTimeout(flush, 200); }
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  const val = (id) => state.answers[id];
  function set(id, v) {
    if (v === undefined || v === null || v === '') delete state.answers[id];
    else state.answers[id] = v;
    save();
  }

  /* the box that completes box i in a "colour the pairs" item */
  function partner(it, i) {
    const half = it.boxes.length / 2;
    return it.values.findIndex((v, j) => j >= half && v === it.sum - it.values[i]);
  }
  /* 'ok' | 'bad' | null for the colour used on one box */
  function pairState(it, i) {
    const v = val(it.id) || {};
    if (!v[i]) return null;
    const same = Object.keys(v).filter((k) => v[k] === v[i]).map(Number);
    if (same.length < 2) return null;
    return same.length === 2 && it.values[same[0]] + it.values[same[1]] === it.sum ? 'ok' : 'bad';
  }

  /* ---------- marking: 'ok' | 'bad' | 'empty' ---------- */
  const normSentence = (s) => String(s || '').replace(/\s+/g, '').replace(/[−–—]/g, '-');
  /* in a sentence that only adds, the numbers may come in any order */
  const addKey = (s) => {
    const m = /^(\d+(?:\+\d+)+)=(\d+)$/.exec(normSentence(s));
    return m ? `${m[1].split('+').map(Number).sort((a, b) => a - b).join('+')}=${Number(m[2])}` : normSentence(s);
  };
  const normNumber = (s) => (/^\d+$/.test(String(s)) ? String(Number(s)) : String(s));

  /* coloured cells in each column of a chart */
  function columnCounts(it) {
    const v = val(it.id) || {};
    return it.cols.map((_, c) => Object.keys(v).filter((k) => Number(k.split(',')[0]) === c).length);
  }

  function mark(qid) {
    const q = questions[qid]; const it = q.item;
    if (q.manual) {
      const m = (state.subs[q.a] || {}).teacher || {};
      return m[qid] === true ? 'ok' : m[qid] === false ? 'bad' : 'empty';
    }
    if (it.type === 'multi') { const v = val(qid); return v === undefined ? 'empty' : v === q.sub.answer ? 'ok' : 'bad'; }
    if (it.type === 'match') { const v = (val(it.id) || {})[q.index]; return v === undefined ? 'empty' : v === it.answer[q.index] ? 'ok' : 'bad'; }
    if (it.type === 'pairs') {
      const m = val(it.id) || {}; const i = q.index; const j = partner(it, i);
      if (!m[i] || !m[j]) return 'empty';
      return m[i] === m[j] && pairState(it, i) === 'ok' ? 'ok' : 'bad';
    }
    const v = val(it.id);
    switch (it.type) {
      case 'choice': case 'pick': return v === undefined ? 'empty' : v === it.answer ? 'ok' : 'bad';
      case 'num': {
        if (v === undefined) return 'empty';
        if (it.rule) { const n = Number(v); return n >= it.rule.min && n <= it.rule.max ? 'ok' : 'bad'; }
        return normNumber(v) === it.answer ? 'ok' : 'bad';
      }
      case 'sentence': return v === undefined ? 'empty' : addKey(v) === addKey(it.answer) ? 'ok' : 'bad';
      case 'eq': {
        const e = v || [];
        if (it.boxes.some((_, i) => e[i] === undefined || e[i] === null || e[i] === '')) return 'empty';
        if (it.check) return it.check(e.map(Number)) ? 'ok' : 'bad';
        const g = e.map(normNumber); const a = it.answer;
        if (it.anyOrder) return g.slice().sort().join() === a.slice().sort().join() ? 'ok' : 'bad';
        const same = a.every((x, i) => g[i] === x);
        const swapped = it.commutative && g[0] === a[1] && g[1] === a[0] && g[2] === a[2];
        return same || swapped ? 'ok' : 'bad';
      }
      case 'cross': {
        const n = (v || []).length;
        return n === 0 ? 'empty' : n === it.required ? 'ok' : 'bad';
      }
      case 'tally': {
        const n = Object.keys(v || {}).length;
        return n === 0 ? 'empty' : n === it.required ? 'ok' : 'bad';
      }
      case 'clock': {
        /* hands are stored as angles in degrees, clockwise from 12 */
        const hands = v || {};
        if (hands.m === undefined || (!it.fixed && hands.h === undefined)) return 'empty';
        const [hour, min] = it.answer;
        if (hands.m !== (min * 6) % 360) return 'bad';
        if (it.fixed) return 'ok';
        const base = (hour * 30) % 360;
        return hands.h === base || (min === 30 && hands.h === (base + 15) % 360) ? 'ok' : 'bad';
      }
      case 'color': {
        const c = columnCounts(it);
        if (c.every((n) => n === 0)) return 'empty';
        return c.every((n, i) => n === it.answer[i]) ? 'ok' : 'bad';
      }
      default: return 'empty';
    }
  }

  /* ---------- weekly assessments ---------- */
  const models = {};
  WB.assessments.forEach((m) => {
    const qs = Object.values(questions).filter((q) => q.a === m.id);
    const order = (q) => q.page * 1000 + Object.keys(questions).indexOf(q.id);
    qs.sort((x, y) => order(x) - order(y));
    models[m.id] = Object.assign({ questions: qs }, m);
  });

  const isSubmitted = (a) => !!(a && state.subs[a] && state.subs[a].submitted);

  /* Story questions count only once a teacher has marked them. */
  function modelScore(a) {
    let right = 0, total = 0, pending = 0, unanswered = 0;
    models[a].questions.forEach((q) => {
      const r = mark(q.id);
      if (q.manual) {
        if (r === 'empty') pending += 1; else { total += 1; if (r === 'ok') right += 1; }
        return;
      }
      total += 1; if (r === 'ok') right += 1; if (r === 'empty') unanswered += 1;
    });
    return { right, total, pending, unanswered };
  }

  function updateBest(a) {
    const s = state.subs[a]; const sc = modelScore(a);
    const pct = sc.total ? sc.right / sc.total : 0;
    if (!s.best || pct >= s.best.pct) s.best = { right: sc.right, total: sc.total, pct };
    save();
  }
  function submit(a) {
    const s = state.subs[a] || (state.subs[a] = {});
    s.submitted = true; s.showKey = false; s.attempts = (s.attempts || 0) + 1; s.teacher = s.teacher || {};
    updateBest(a);
  }
  function teacherMark(a, qid, good) {
    const s = state.subs[a]; s.teacher = s.teacher || {};
    s.teacher[qid] = good;
    updateBest(a);
  }
  function retry(a) {
    models[a].questions.forEach((q) => {
      if (q.item.type === 'multi') delete state.answers[q.id];
      else delete state.answers[q.item.id];
    });
    // crossing-out helpers on the same page belong to the attempt too
    const s = state.subs[a] || {};
    state.subs[a] = { attempts: s.attempts || 0, best: s.best };
    save();
  }

  /* practice = every markable question that is not part of an assessment */
  function practiceScore(pageNo) {
    const qs = Object.values(questions).filter((q) => !q.a && (!pageNo || q.page === pageNo));
    return { right: qs.filter((q) => mark(q.id) === 'ok').length, total: qs.length };
  }

  function resetPage(pageNo) {
    const p = WB.pages[pageNo - 1];
    const touched = new Set();
    p.items.forEach((it) => {
      delete state.answers[it.id];
      delete state.answers[`${it.id}:draw`];
      if (it.type === 'multi') it.questions.forEach((s) => delete state.answers[s.id]);
      if (it.a) touched.add(it.a);
      if (it.type === 'multi') it.questions.forEach((s) => s.a && touched.add(s.a));
    });
    touched.forEach((a) => { const s = state.subs[a]; if (s) state.subs[a] = { attempts: s.attempts, best: s.best }; });
    save();
  }
  /* forget the counting marks on a page, so the next count starts at 1 */
  const COUNTING = ['count', 'tap', 'grid'];
  const hasCounted = (pageNo) => WB.pages[pageNo - 1].items.some((it) => COUNTING.includes(it.type) && state.answers[it.id]);
  function clearCount(pageNo) {
    WB.pages[pageNo - 1].items.forEach((it) => { if (COUNTING.includes(it.type)) delete state.answers[it.id]; });
    save();
  }
  function resetAll() { const settings = state.settings; state = blank(); state.settings = settings; flush(); }

  window.Core = {
    WB, items, questions, models,
    get state() { return state; },
    get storageOK() { return storageOK; },
    val, set, save, mark, columnCounts, normSentence, pairState, COUNTING, hasCounted, clearCount,
    isSubmitted, modelScore, submit, retry, teacherMark, practiceScore, resetPage, resetAll,
  };
})();
