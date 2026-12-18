'use strict';
/*
 * More party games, each a small module the room engine in party.js calls:
 *   min            fewest players
 *   start(room)    first phase of a new round
 *   needed(room)   ids of players who still have to tap in this phase
 *   isDone(act)    optional: when a tap counts as done (default: any tap)
 *   check(room, p, body) -> { err } or { act }   validates a tap
 *   instant(room, p, body) -> error text or null  optional: a tap that changes the room at once
 *   advance(room, acts, s)  moves to the next phase
 *   pub(room, s)   what the big screen may see
 *   priv(room, p, s, act)  what this player's phone may see (secrets included)
 */
const C = require('./party-content');
const LB = require('./party-content-lb');
const TOPICS = require('./party-topics');
const CC = (room) => (room && room.settings && room.settings.lang === 'lb' ? LB : C);

module.exports = function ({ rnd, shuffle, phase }) {
  const ids = (room) => room.players.map((p) => p.id);
  const has = (room, id) => room.players.some((p) => p.id === id);
  const addPts = (room, pts) => room.players.forEach((p) => { p.score = (p.score || 0) + (pts[p.id] || 0); });
  /* Latin or Arabic answers: drop accents and harakat, fold the alef, ta marbuta and ya shapes, drop a leading "the" or "ال" */
  const digits = (s) => String(s || '').replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x6f0).replace(/٫/g, '.').replace(/٬/g, ',');
  const norm = (s) => digits(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/^(a|an|the)\s+/, '').replace(/^ال(?=\S\S)/, '').replace(/\s+ال(?=\S\S)/g, ' ').replace(/[^a-z0-9\u0621-\u064a]/g, '');
  const str = (v, max) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');
  /** A fresh item from a list, avoiding ones this room has already had. */
  function pick(room, key, list) {
    room.used = room.used || {};
    const tn = room.settings && room.settings.topics && room.settings.topics[key];
    const K = key.toUpperCase(), set = list === LB[K] ? TOPICS.lb : list === C[K] ? TOPICS.en : null;
    const only = tn && set && set[key] && set[key][tn];
    const all = only ? only.filter((i) => i < list.length) : list.map((_, i) => i);
    key += (room.settings && room.settings.lang === 'lb' ? '_lb' : '');
    const used = room.used[key] || [];
    let free = all.filter((i) => !used.includes(i));
    if (!free.length) { free = all; room.used[key] = used.filter((i) => !all.includes(i)); }
    const i = free[rnd(free.length)];
    room.used[key] = (room.used[key] || []).concat(i);
    return list[i];
  }
  const tallyVotes = (acts, voters) => { const t = {}; voters.forEach((id) => { const a = acts[id]; if (a && a.target) (t[a.target] = t[a.target] || []).push(id); }); return t; };
  const stamp = (room, extra) => Object.assign(room, extra || {});
  const turnOrder = (room) => shuffle(ids(room)).slice(0, 10);

  const G = {};

  /* ---------------- Most likely to ---------------- */
  G.likely = {
    min: 3,
    start(room) { room.cur = { prompt: pick(room, 'likely', CC(room).LIKELY) }; room.round = (room.round || 0) + 1; return phase(room, 'likely-q'); },
    needed: (room) => (room.phase === 'likely-q' ? ids(room) : []),
    check(room, p, b) { const t = str(b.target, 20); return has(room, t) ? { act: { target: t } } : { err: 'Pick a player.' }; },
    advance(room, acts) {
      if (room.phase === 'likely-reveal') return this.start(room);
      const t = tallyVotes(acts, ids(room));
      const best = Math.max(0, ...Object.values(t).map((l) => l.length));
      const top = best ? Object.keys(t).filter((k) => t[k].length === best) : [];
      const pts = {};
      top.forEach((k) => t[k].forEach((v) => { pts[v] = (pts[v] || 0) + 1; }));
      addPts(room, pts);
      Object.assign(room.cur, { tally: t, top, points: pts });
      return phase(room, 'likely-reveal');
    },
    pub: (room) => room.cur,
    priv: (room) => room.cur,
  };

  /* ---------------- Would you rather ---------------- */
  G.wyr = {
    min: 2,
    start(room) { const [a, b] = pick(room, 'wyr', CC(room).WYR); room.cur = { a, b }; room.round = (room.round || 0) + 1; return phase(room, 'wyr-q'); },
    needed: (room) => (room.phase === 'wyr-q' ? ids(room) : []),
    check: (room, p, b) => (b.target === 'a' || b.target === 'b' ? { act: { target: b.target } } : { err: 'Pick one.' }),
    advance(room, acts) {
      if (room.phase === 'wyr-reveal') return this.start(room);
      const t = tallyVotes(acts, ids(room)); const A = t.a || [], B = t.b || [];
      const win = A.length > B.length ? A : B.length > A.length ? B : [];
      const pts = {}; win.forEach((id) => { pts[id] = 1; });
      addPts(room, pts);
      Object.assign(room.cur, { votes: { a: A, b: B }, points: pts });
      return phase(room, 'wyr-reveal');
    },
    pub: (room) => room.cur,
    priv: (room) => room.cur,
  };

  /* ---------------- Fake answer (bluff) ---------------- */
  G.bluff = {
    min: 3,
    start(room) {
      const [q, answer] = pick(room, 'bluff', CC(room).BLUFF);
      room.cur = { q, answer };
      room.round = (room.round || 0) + 1;
      return stamp(phase(room, 'bluff-write'), { talkEnds: Date.now() + 90000 });
    },
    needed: (room) => (room.phase === 'bluff-write' || room.phase === 'bluff-vote' ? ids(room) : []),
    check(room, p, b) {
      if (room.phase === 'bluff-write') {
        const text = str(b.text, 40);
        if (!text) return { err: 'Type a fake answer.' };
        if (norm(text) === norm(room.cur.answer)) return { err: 'That is the real answer! Type a fake one to fool the others.' };
        return { act: { text } };
      }
      const c = (room.cur.choices || []).find((x) => x.id === b.target);
      if (!c) return { err: 'Pick an answer.' };
      if (c.by.includes(p.id)) return { err: 'That is your own answer. Pick another.' };
      return { act: { target: c.id } };
    },
    advance(room, acts) {
      const cur = room.cur;
      if (room.phase === 'bluff-write') {
        const groups = {};
        for (const id of ids(room)) {
          const a = acts[id]; if (!a || !a.text) continue;
          const k = norm(a.text);
          (groups[k] = groups[k] || { text: a.text, by: [] }).by.push(id);
        }
        const list = Object.values(groups).map((g) => ({ text: g.text, by: g.by, truth: false }));
        list.push({ text: cur.answer, by: [], truth: true });
        cur.choices = shuffle(list).map((c, i) => Object.assign(c, { id: 'c' + i }));
        return stamp(phase(room, 'bluff-vote'), { talkEnds: Date.now() + 60000 });
      }
      if (room.phase === 'bluff-vote') {
        const t = tallyVotes(acts, ids(room)); const pts = {};
        const add = (id, n) => { pts[id] = (pts[id] || 0) + n; };
        for (const c of cur.choices) {
          const pickers = t[c.id] || [];
          if (c.truth) pickers.forEach((id) => add(id, 2));
          else c.by.forEach((author) => add(author, pickers.length));
        }
        addPts(room, pts);
        Object.assign(cur, { picks: t, points: pts });
        return phase(room, 'bluff-reveal');
      }
      return this.start(room);
    },
    pub(room) {
      const c = room.cur, open = room.phase === 'bluff-reveal';
      return { q: c.q, answer: open ? c.answer : null, picks: open ? c.picks : null, points: open ? c.points : null,
        choices: c.choices ? c.choices.map((x) => (open ? x : { id: x.id, text: x.text })) : null };
    },
    priv(room, p) { const v = this.pub(room); if (room.phase === 'bluff-vote') v.mine = (room.cur.choices.find((x) => x.by.includes(p.id)) || {}).id || null; return v; },
  };

  /* ---------------- Closest number ---------------- */
  G.number = {
    min: 2,
    start(room) { const [q, answer, unit] = pick(room, 'number', CC(room).NUMBER); room.cur = { q, answer, unit }; room.round = (room.round || 0) + 1; return stamp(phase(room, 'num-q'), { talkEnds: Date.now() + (room.settings.numSecs || 45) * 1000 }); },
    needed: (room) => (room.phase === 'num-q' ? ids(room) : []),
    check(room, p, b) { const n = Number(digits(b.text).replace(/[,\s]/g, '')); return Number.isFinite(n) && String(b.text || '').trim() !== '' ? { act: { num: Math.round(n * 100) / 100 } } : { err: 'Type a number.' }; },
    advance(room, acts) {
      if (room.phase === 'num-reveal') return this.start(room);
      const c = room.cur;
      const res = ids(room).filter((id) => acts[id]).map((id) => ({ pid: id, num: acts[id].num, diff: Math.abs(acts[id].num - c.answer) })).sort((a, b) => a.diff - b.diff);
      const pts = {}; let rank = 0, prev = null;
      res.forEach((r, i) => { if (r.diff !== prev) { rank = i + 1; prev = r.diff; } r.rank = rank; const n = [0, 3, 2, 1][rank] || 0; if (n) pts[r.pid] = n; });
      addPts(room, pts);
      Object.assign(c, { results: res, points: pts });
      return phase(room, 'num-reveal');
    },
    pub(room) { const c = room.cur, open = room.phase === 'num-reveal'; return { q: c.q, unit: c.unit, answer: open ? c.answer : null, results: open ? c.results : null, points: open ? c.points : null }; },
    priv(room) { return this.pub(room); },
  };

  /* ---------------- Two truths and a lie ---------------- */
  G.truths = {
    min: 3,
    start(room) { room.cur = { entries: {}, order: [], idx: 0 }; room.round = (room.round || 0) + 1; return stamp(phase(room, 'tt-write'), { talkEnds: Date.now() + 180000 }); },
    author: (room) => room.cur.order[room.cur.idx],
    needed(room) {
      if (room.phase === 'tt-write') return ids(room);
      if (room.phase === 'tt-vote') return ids(room).filter((id) => id !== this.author(room));
      return [];
    },
    check(room, p, b) {
      if (room.phase === 'tt-write') {
        const texts = Array.isArray(b.texts) ? b.texts.slice(0, 3).map((t) => str(t, 90)) : [];
        const lie = Number(b.target);
        if (texts.length !== 3 || texts.some((t) => !t)) return { err: 'Write all three.' };
        if (![0, 1, 2].includes(lie)) return { err: 'Choose which one is the lie.' };
        return { act: { texts, target: String(lie) } };
      }
      if (p.id === this.author(room)) return { err: 'These are yours. Wait for the others.' };
      return ['0', '1', '2'].includes(b.target) ? { act: { target: b.target } } : { err: 'Pick one.' };
    },
    advance(room, acts) {
      const c = room.cur;
      if (room.phase === 'tt-write') {
        for (const id of ids(room)) if (acts[id] && acts[id].texts) c.entries[id] = { texts: acts[id].texts, lie: Number(acts[id].target) };
        c.order = shuffle(Object.keys(c.entries)); c.idx = 0;
        return phase(room, c.order.length ? 'tt-vote' : 'tt-end');
      }
      if (room.phase === 'tt-vote') {
        const author = this.author(room), e = c.entries[author];
        const t = tallyVotes(acts, ids(room).filter((id) => id !== author));
        const pts = {};
        (t[String(e.lie)] || []).forEach((id) => { pts[id] = 1; });
        const fooled = Object.entries(t).filter(([k]) => k !== String(e.lie)).reduce((n, [, l]) => n + l.length, 0);
        if (fooled) pts[author] = fooled;
        addPts(room, pts);
        Object.assign(c, { tally: t, points: pts });
        return phase(room, 'tt-reveal');
      }
      if (room.phase === 'tt-reveal') {
        c.idx += 1; c.tally = null; c.points = null;
        return phase(room, c.idx < c.order.length ? 'tt-vote' : 'tt-end');
      }
      return this.start(room);
    },
    pub(room) {
      const c = room.cur, a = c.order[c.idx], e = a && c.entries[a];
      const v = { written: Object.keys(c.entries).length, turn: c.idx + 1, turns: c.order.length };
      if ((room.phase === 'tt-vote' || room.phase === 'tt-reveal') && e) Object.assign(v, { author: a, texts: e.texts });
      if (room.phase === 'tt-reveal') Object.assign(v, { lie: e.lie, tally: c.tally, points: c.points });
      return v;
    },
    priv(room, p) { const v = this.pub(room); v.isAuthor = v.author === p.id; v.wrote = !!room.cur.entries[p.id]; return v; },
  };

  /* ---------------- Charades ---------------- */
  const TURN_MS = { charades: 60000, draw: 80000 };
  G.charades = {
    min: 3,
    start(room) { room.cur = { order: turnOrder(room), idx: 0 }; room.round = (room.round || 0) + 1; return this.turn(room); },
    turn(room) {
      const c = room.cur;
      c.actor = c.order[c.idx]; c.done = []; c.word = pick(room, 'charades', CC(room).CHARADES);
      return stamp(phase(room, 'char-turn'), { talkEnds: Date.now() + TURN_MS.charades });
    },
    needed: () => [],
    check: () => ({ err: 'Watch the actor and shout your guess!' }),
    instant(room, p, b) {
      const c = room.cur;
      if (room.phase !== 'char-turn' || p.id !== c.actor) return 'Only the actor uses these buttons.';
      if (room.talkEnds && Date.now() > room.talkEnds + 3000) return 'Time is up.';
      const t = String(b.target || '');
      if (t === 'skip') c.done.push({ word: c.word, got: false });
      else if (t.startsWith('got:')) {
        const by = t.slice(4);
        if (!has(room, by) || by === p.id) return 'Pick who guessed it.';
        c.done.push({ word: c.word, got: true, by });
        addPts(room, { [by]: 2, [p.id]: 1 });
      } else return 'Unknown button.';
      c.word = pick(room, 'charades', CC(room).CHARADES);
      room.tick = (room.tick || 0) + 1;
      return null;
    },
    advance(room) {
      const c = room.cur;
      if (room.phase === 'char-turn') return phase(room, 'char-reveal');
      if (room.phase === 'char-reveal') { c.idx += 1; return c.idx < c.order.length ? this.turn(room) : phase(room, 'char-end'); }
      return this.start(room);
    },
    pub(room) { const c = room.cur; return { actor: c.actor, done: c.done, turn: c.idx + 1, turns: c.order.length }; },
    priv(room, p) { const v = this.pub(room); if (room.phase === 'char-turn' && p.id === room.cur.actor) v.word = room.cur.word; return v; },
  };

  /* ---------------- Draw it ---------------- */
  G.draw = {
    min: 3,
    start(room) { room.cur = { order: turnOrder(room), idx: 0 }; room.round = (room.round || 0) + 1; return this.turn(room); },
    turn(room) {
      const c = room.cur;
      c.drawer = c.order[c.idx]; c.word = pick(room, 'draw', CC(room).DRAW); c.results = null;
      phase(room, 'draw-turn');
      c.drawStep = room.step;
      return stamp(room, { talkEnds: Date.now() + TURN_MS.draw });
    },
    needed: (room) => (room.phase === 'draw-turn' ? ids(room).filter((id) => id !== room.cur.drawer) : []),
    isDone: (a) => !!(a && a.correct),
    check(room, p, b, acts) {
      if (room.phase !== 'draw-turn') return { err: 'Wait for the next drawing.' };
      if (p.id === room.cur.drawer) return { err: 'You are drawing!' };
      if (acts[p.id] && acts[p.id].correct) return { err: 'You already got it.' };
      const text = str(b.text, 40);
      if (!text) return { err: 'Type a guess.' };
      return { act: { text, correct: norm(text) === norm(room.cur.word) } };
    },
    advance(room, acts) {
      const c = room.cur;
      if (room.phase === 'draw-turn') {
        const right = Object.values(acts).filter((a) => a.correct && a.pid !== c.drawer).sort((a, b) => a.at - b.at);
        const pts = {};
        right.forEach((a, i) => { pts[a.pid] = Math.max(1, 5 - i); });
        if (right.length) pts[c.drawer] = right.length;
        addPts(room, pts);
        c.results = { right: right.map((a) => a.pid), points: pts };
        return phase(room, 'draw-reveal');
      }
      if (room.phase === 'draw-reveal') { c.idx += 1; return c.idx < c.order.length ? this.turn(room) : phase(room, 'draw-end'); }
      return this.start(room);
    },
    pub(room, s) {
      const c = room.cur, open = room.phase !== 'draw-turn';
      const acts = s.acts || {};
      return {
        drawer: c.drawer, turn: c.idx + 1, turns: c.order.length, drawing: s.drawing || [],
        hint: c.word ? c.word.replace(/[^ ]/g, '_') : '', word: open ? c.word : null, results: open ? c.results : null,
        right: room.phase === 'draw-turn' ? Object.values(acts).filter((a) => a.correct).sort((a, b) => a.at - b.at).map((a) => a.pid) : null,
        guesses: room.phase === 'draw-turn' ? Object.values(acts).filter((a) => !a.correct).sort((a, b) => b.at - a.at).slice(0, 8).map((a) => ({ pid: a.pid, text: a.text })) : null,
      };
    },
    priv(room, p, s, act) {
      const v = this.pub(room, s);
      const isDrawer = p.id === room.cur.drawer;
      if (isDrawer || (act && act.correct)) v.word = room.cur.word;
      if (isDrawer) delete v.drawing; // the drawer has it on their own canvas
      v.isDrawer = isDrawer;
      v.lastGuess = act ? { text: act.text, correct: !!act.correct } : null;
      return v;
    },
  };

  return G;
};
