'use strict';
/*
 * Party games: Odd one out and Mafia.
 * A room lives in one record (pr:<pin>). Each player's tap (a vote, a night action, "ready")
 * is its own record (pa:<pin>:<step>:<playerId>), so many phones can tap at once without clashing.
 * "step" goes up by one on every phase change, so old taps never count in a new phase.
 * Secrets (the word, who is odd, the roles) only ever go to the phone they belong to:
 * the big screen gets them only once they are revealed.
 */
const crypto = require('crypto');

const ROOM_TTL = 10 * 3600;
const MIN = { odd: 3, mafia: 4, faker: 3 };
const C = require('./party-content');
const MAX_PLAYERS = 16;

const LB = require('./party-content-lb');
const TOPICS = require('./party-topics');
// cards come in English (C) or Lebanese Arabizi (LB); the host picks per room
const CC = (room) => (room && room.settings && room.settings.lang === 'lb' ? LB : C);
const wordsOf = (room) => CC(room).ODD;

const ROLE_INFO = {
  mafia: { name: 'Mafia', side: 'mafia' },
  detective: { name: 'Detective', side: 'village' },
  doctor: { name: 'Doctor', side: 'village' },
  villager: { name: 'Villager', side: 'village' },
};

module.exports = function registerParty({ route, store, send, fail, str, uid, color }) {
  const rnd = (n) => crypto.randomInt(n);
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const card = (p) => ({ id: p.id, name: p.name, avatar: p.avatar, color: p.color, score: p.score || 0 });
  const MORE = require('./party-more')({ rnd, shuffle, phase });
  const modOf = (room) => (room.phase !== 'lobby' && room.phase !== 'closed' ? MORE[room.game] : null);
  const GAME_IDS = ['odd', 'mafia', 'faker'].concat(Object.keys(MORE));
  const minOf = (g) => MIN[g] || (MORE[g] && MORE[g].min) || 3;

  /* ---------- reading a room ---------- */
  const cache = new Map();
  const forget = (pin) => cache.delete(pin);
  /** The room, its taps for this phase and its drawing: one query when the store can, three if not. */
  let bundleOk = true;
  async function bundle(pin) {
    if (bundleOk && store.roomBundle) {
      try { return await store.roomBundle(pin); } catch (e) { bundleOk = false; console.error('roomBundle failed, using separate reads:', e.message); }
    }
    const r = await store.get('pr:' + pin);
    if (!r) return null;
    const room = r.v;
    const acts = room.phase !== 'lobby' ? Object.values(await store.find([], [`pa:${pin}:${room.step}:`])) : [];
    let drawing = null;
    if (room.cur && room.cur.drawStep && (room.phase === 'draw-turn' || room.phase === 'draw-reveal')) {
      const d = await store.get(`pdr:${pin}:${room.cur.drawStep}`);
      drawing = d ? d.v : null;
    }
    return { room, acts, drawing };
  }
  async function load(pin, fresh) {
    const c = cache.get(pin);
    if (!fresh && c && Date.now() - c.at < 500) return c.s;
    const b = await bundle(pin);
    if (!b) { cache.delete(pin); return null; }
    const room = b.room;
    const acts = {};
    if (room.phase !== 'lobby') for (const a of b.acts) acts[a.pid] = a;
    let drawing = null;
    if (room.game === 'draw' && room.cur && room.cur.drawStep && (room.phase === 'draw-turn' || room.phase === 'draw-reveal')) drawing = b.drawing ? b.drawing.strokes : [];
    const s = { room, acts, now: Date.now(), drawing };
    cache.set(pin, { at: Date.now(), s });
    if (cache.size > 300) cache.delete(cache.keys().next().value);
    return s;
  }
  const save = async (pin, fn) => { const out = await store.update('pr:' + pin, (cur) => (cur ? fn(cur) : undefined), ROOM_TTL); forget(pin); return out; };

  /* ---------- who still has to tap ---------- */
  function needed(room) {
    const P = room.players;
    const mod = modOf(room);
    if (mod) return mod.needed(room);
    const alive = (p) => !room.mafia || room.mafia.alive[p.id];
    switch (room.phase) {
      case 'odd-vote': return P.map((p) => p.id);
      case 'odd-guess': return [room.odd.oddId];
      case 'maf-roles': return P.map((p) => p.id);
      case 'maf-night': case 'maf-vote': return P.filter(alive).map((p) => p.id);
      default: return [];
    }
  }

  /* ---------- views ---------- */
  function common(s) {
    const { room } = s;
    const need = needed(room);
    const mod = modOf(room);
    const done = (id) => (mod && mod.isDone ? mod.isDone(s.acts[id]) : !!s.acts[id]);
    return {
      pin: room.pin, game: room.game, phase: room.phase, step: room.step, serverNow: s.now, phaseAt: room.phaseAt,
      talkEnds: room.talkEnds || null, settings: room.settings, locked: room.locked,
      players: room.players.map((p) => Object.assign(card(p), {
        alive: room.mafia ? !!room.mafia.alive[p.id] : true,
        done: need.includes(p.id) ? done(p.id) : null,
      })),
      waitingFor: need.filter((id) => !done(id)).length, needCount: need.length,
      round: room.round || 0,
      limit: limitOf(room),
      gain: room.gain || null,
    };
  }

  function hostView(s) {
    const { room } = s;
    const v = Object.assign(common(s), { role: 'host' });
    const mod = modOf(room);
    if (mod && room.cur) v.cur = mod.pub(room, s);
    if (room.odd && room.phase.startsWith('odd-')) {
      const o = room.odd;
      v.odd = { category: o.category, firstAsker: o.firstAsker };
      if (['odd-reveal', 'odd-guess', 'odd-end'].includes(room.phase)) Object.assign(v.odd, { tally: o.tally, accused: o.accused, caught: o.caught, oddId: o.oddId });
      if (room.phase === 'odd-end') Object.assign(v.odd, { word: o.word, guess: o.guess, guessedRight: o.guessedRight, points: o.points });
    }
    if (room.mafia && room.phase.startsWith('maf-')) {
      const m = room.mafia;
      v.mafia = { day: m.day, counts: m.counts, last: room.phase === 'maf-morning' || room.phase === 'maf-day' ? m.lastNight : null };
      if (room.phase === 'maf-verdict' || (room.phase === 'maf-night' && m.lastVote)) v.mafia.vote = m.lastVote;
      // a player's role shows on the big screen once they are out (if the host chose that), and everyone's at the end
      v.mafia.known = {};
      for (const p of room.players) if (room.phase === 'maf-end' || (!m.alive[p.id] && room.settings.revealRoles)) v.mafia.known[p.id] = m.roles[p.id];
      if (room.phase === 'maf-end') v.mafia.winner = m.winner;
    }
    v.scores = room.players.map(card).sort((a, b) => b.score - a.score);
    return v;
  }

  function playerView(s, p) {
    const { room } = s;
    const v = Object.assign(common(s), { role: 'player', me: card(p), myAct: s.acts[p.id] ? { target: s.acts[p.id].target, text: s.acts[p.id].text, num: s.acts[p.id].num, texts: s.acts[p.id].texts } : null });
    const mod = modOf(room);
    if (mod && room.cur) v.cur = mod.priv(room, p, s, s.acts[p.id]);
    if (room.odd && room.phase.startsWith('odd-')) {
      const o = room.odd, isOdd = o.oddId === p.id;
      v.odd = { category: o.category, isOdd, word: isOdd ? null : o.word, firstAsker: o.firstAsker };
      if (['odd-reveal', 'odd-guess', 'odd-end'].includes(room.phase)) Object.assign(v.odd, { tally: o.tally, accused: o.accused, caught: o.caught, oddId: o.oddId });
      if (room.phase === 'odd-guess' && isOdd) v.odd.options = o.options;
      if (room.phase === 'odd-end') Object.assign(v.odd, { word: o.word, guess: o.guess, guessedRight: o.guessedRight, points: o.points });
    }
    if (room.mafia && room.phase.startsWith('maf-')) {
      const m = room.mafia, role = m.roles[p.id];
      v.mafia = { day: m.day, counts: m.counts, myRole: role, alive: !!m.alive[p.id], last: room.phase === 'maf-morning' || room.phase === 'maf-day' ? m.lastNight : null };
      if (role === 'mafia') {
        v.mafia.partners = room.players.filter((x) => x.id !== p.id && m.roles[x.id] === 'mafia').map((x) => x.id);
        if (room.phase === 'maf-night') v.mafia.partnerPicks = Object.fromEntries(v.mafia.partners.map((id) => [id, s.acts[id] ? s.acts[id].target : null]));
      }
      if (role === 'detective') v.mafia.checks = m.checks || [];
      if (room.phase === 'maf-verdict') v.mafia.vote = m.lastVote;
      v.mafia.known = {};
      for (const x of room.players) {
        if (room.phase === 'maf-end' || !m.alive[p.id] || (!m.alive[x.id] && room.settings.revealRoles)) v.mafia.known[x.id] = m.roles[x.id];
      }
      if (room.phase === 'maf-end') v.mafia.winner = m.winner;
    }
    return v;
  }

  /* ---------- starting rounds ---------- */
  /* How many rounds a game lasts, chosen in the lobby. Turn games count a round as everyone having a turn. */
  const TURN_GAMES = ['truths', 'charades', 'draw'];
  const ROUND_END = ['likely-reveal', 'wyr-reveal', 'bluff-reveal', 'num-reveal', 'odd-end', 'tt-end', 'char-end', 'draw-end'];
  const limitOf = (room) => (room.game === 'mafia' ? 0 : TURN_GAMES.includes(room.game) ? (room.settings.turns || 1) : (room.settings.rounds || 10));
  const startGame = (r) => (r.game === 'mafia' ? deal(r) : MORE[r.game] ? MORE[r.game].start(r) : newOddRound(r));

  /** Seconds players get to answer in phases that would otherwise wait for everyone. */
  const ANSWER_SECS = { 'likely-q': 30, 'wyr-q': 25, 'tt-vote': 45, 'odd-vote': 60, 'odd-guess': 45, 'maf-vote': 90 };
  function phase(room, name, extra) {
    room.phase = name; room.step = (room.step || 0) + 1; room.phaseAt = Date.now();
    room.talkEnds = ANSWER_SECS[name] ? Date.now() + ANSWER_SECS[name] * 1000 : null;
    if (extra) Object.assign(room, extra);
    // points won since the last phase change: the after-round leaderboard shows them
    const snap = {};
    room.players.forEach((p) => { snap[p.id] = p.score || 0; });
    const before = room.lastSnap || {};
    const gain = {};
    let any = false;
    for (const id in snap) { const d = snap[id] - (before[id] || 0); if (d) { gain[id] = d; any = true; } }
    room.gain = room.lastSnap && any ? gain : null;
    room.lastSnap = snap;
    return room;
  }

  function newOddRound(room) {
    if (room.game === 'faker') {
      room.usedTasks = (room.usedTasks || []).filter((i) => typeof i === 'number');
      let free = CC(room).FAKER.map((_, i) => i).filter((i) => !room.usedTasks.includes(i));
      if (!free.length) { room.usedTasks = []; free = CC(room).FAKER.map((_, i) => i); }
      const ti = free[rnd(free.length)];
      room.usedTasks.push(ti);
      const task = CC(room).FAKER[ti];
      const fakerId = room.players[rnd(room.players.length)].id;
      const starters = room.players.filter((x) => x.id !== fakerId);
      room.odd = { category: 'Task', word: task, oddId: fakerId, options: [], firstAsker: starters[rnd(starters.length)].id, mode: 'faker' };
      room.round = (room.round || 0) + 1;
      return phase(room, 'odd-word', { talkEnds: Date.now() + room.settings.talkSecs * 1000 });
    }
    const WORDS = wordsOf(room), CATS = Object.keys(WORDS);
    const cat = room.settings.category && WORDS[room.settings.category] ? room.settings.category : CATS[rnd(CATS.length)];
    const list = WORDS[cat];
    const used = room.usedWords || [];
    const fresh = list.filter((w) => !used.includes(w));
    const word = (fresh.length ? fresh : list)[rnd((fresh.length ? fresh : list).length)];
    room.usedWords = used.concat(word).slice(-400);
    const others = shuffle(list.filter((w) => w !== word)).slice(0, 7);
    const oddId = room.players[rnd(room.players.length)].id;
    // whoever starts asking should not be the odd one, or they have no clue what to ask
    const starters = room.players.filter((x) => x.id !== oddId);
    room.odd = { category: cat, word, oddId, options: shuffle(others.concat(word)), firstAsker: starters[rnd(starters.length)].id };
    room.round = (room.round || 0) + 1;
    return phase(room, 'odd-word', { talkEnds: Date.now() + room.settings.talkSecs * 1000 });
  }

  function deal(room) {
    const n = room.players.length;
    const mafiaN = Math.max(1, Math.floor(n / 4));
    const roles = Array(mafiaN).fill('mafia');
    roles.push('detective');
    if (n >= 5) roles.push('doctor');
    while (roles.length < n) roles.push('villager');
    const order = shuffle(roles);
    const m = { roles: {}, alive: {}, day: 1, checks: [], lastNight: null, lastVote: null, winner: null };
    room.players.forEach((p, i) => { m.roles[p.id] = order[i]; m.alive[p.id] = true; });
    m.counts = { mafia: mafiaN, detective: 1, doctor: n >= 5 ? 1 : 0, villager: n - mafiaN - 1 - (n >= 5 ? 1 : 0) };
    room.mafia = m;
    room.round = (room.round || 0) + 1;
    return phase(room, 'maf-roles');
  }

  /* ---------- resolving taps ---------- */
  function tally(players, acts, voters) {
    const t = {};
    for (const id of voters) { const a = acts[id]; if (!a || !a.target) continue; (t[a.target] = t[a.target] || []).push(id); }
    let top = null, best = 0, tie = false;
    for (const [target, list] of Object.entries(t)) {
      if (target === 'skip') continue;
      if (list.length > best) { best = list.length; top = target; tie = false; } else if (list.length === best) tie = true;
    }
    return { tally: t, top: tie ? null : top, best };
  }

  function winnerOf(room) {
    const m = room.mafia;
    const alive = room.players.filter((p) => m.alive[p.id]);
    const maf = alive.filter((p) => m.roles[p.id] === 'mafia').length;
    if (!maf) return 'village';
    if (maf >= alive.length - maf) return 'mafia';
    return null;
  }

  function endMafia(room, winner) {
    room.mafia.winner = winner;
    for (const p of room.players) if (ROLE_INFO[room.mafia.roles[p.id]].side === winner) p.score = (p.score || 0) + 3;
    return phase(room, 'maf-end');
  }

  /** Moves the room on one phase. acts = the taps for the current step. */
  function advance(room, acts, s) {
    const mod = modOf(room);
    if (mod) return mod.advance(room, acts, s);
    const P = room.players;
    switch (room.phase) {
      case 'odd-word': return phase(room, 'odd-vote');
      case 'odd-vote': {
        const o = room.odd;
        const r = tally(P, acts, P.map((p) => p.id));
        o.tally = r.tally; o.accused = r.top; o.caught = r.top === o.oddId;
        return phase(room, 'odd-reveal');
      }
      case 'odd-reveal': {
        const o = room.odd;
        if (o.caught && o.mode !== 'faker') return phase(room, 'odd-guess');
        return scoreOdd(room, null);
      }
      case 'odd-guess': {
        const a = acts[room.odd.oddId];
        return scoreOdd(room, a ? a.target : null);
      }
      case 'odd-end': return newOddRound(room);

      case 'maf-roles': return phase(room, 'maf-night');
      case 'maf-night': {
        const m = room.mafia;
        const alive = P.filter((p) => m.alive[p.id]);
        const by = (role) => alive.filter((p) => m.roles[p.id] === role);
        const picks = by('mafia').map((p) => acts[p.id] && acts[p.id].target).filter((t) => t && m.alive[t] && m.roles[t] !== 'mafia');
        let target = null;
        if (picks.length) {
          const count = {}; picks.forEach((t) => { count[t] = (count[t] || 0) + 1; });
          const best = Math.max(...Object.values(count));
          const top = Object.keys(count).filter((t) => count[t] === best);
          target = top[rnd(top.length)];
        }
        const doc = by('doctor')[0];
        const saved = doc && acts[doc.id] ? acts[doc.id].target : null;
        const det = by('detective')[0];
        if (det && acts[det.id] && acts[det.id].target && acts[det.id].target !== det.id) {
          const t = acts[det.id].target;
          m.checks = (m.checks || []).concat({ day: m.day, target: t, isMafia: m.roles[t] === 'mafia' });
        }
        const killed = target && target !== saved ? target : null;
        if (killed) m.alive[killed] = false;
        m.lastNight = { killed, saved: !!(target && target === saved), role: killed && room.settings.revealRoles ? m.roles[killed] : null };
        m.lastVote = null;
        return phase(room, 'maf-morning');
      }
      case 'maf-morning': {
        const w = winnerOf(room);
        if (w) return endMafia(room, w);
        return phase(room, 'maf-day', { talkEnds: Date.now() + room.settings.talkSecs * 1000 });
      }
      case 'maf-day': return phase(room, 'maf-vote');
      case 'maf-vote': {
        const m = room.mafia;
        const voters = P.filter((p) => m.alive[p.id]).map((p) => p.id);
        const r = tally(P, acts, voters);
        const skips = (r.tally.skip || []).length;
        const out = r.top && r.best > skips ? r.top : null;
        if (out) m.alive[out] = false;
        m.lastVote = { tally: r.tally, out, role: out && room.settings.revealRoles ? m.roles[out] : null };
        return phase(room, 'maf-verdict');
      }
      case 'maf-verdict': {
        const w = winnerOf(room);
        if (w) return endMafia(room, w);
        room.mafia.day += 1;
        return phase(room, 'maf-night');
      }
      case 'maf-end': return deal(room);
      default: return null;
    }
  }

  function scoreOdd(room, guess) {
    const o = room.odd, P = room.players;
    const right = !!guess && guess === o.word;
    o.guess = guess; o.guessedRight = right;
    const pts = {};
    const add = (id, n) => { pts[id] = (pts[id] || 0) + n; };
    const votedOdd = (o.tally[o.oddId] || []);
    if (!o.caught) add(o.oddId, 3);
    else if (right) { add(o.oddId, 2); votedOdd.forEach((id) => add(id, 1)); }
    else { P.forEach((p) => { if (p.id !== o.oddId) add(p.id, votedOdd.includes(p.id) ? 2 : 1); }); }
    P.forEach((p) => { p.score = (p.score || 0) + (pts[p.id] || 0); });
    o.points = pts;
    return phase(room, 'odd-end');
  }

  /* ---------- checking a tap ---------- */
  function checkAct(room, p, target) {
    const ids = room.players.map((x) => x.id);
    const m = room.mafia;
    switch (room.phase) {
      case 'odd-vote':
        if (target === p.id) return 'You cannot vote for yourself.';
        return ids.includes(target) ? null : 'Pick a player.';
      case 'odd-guess':
        if (p.id !== room.odd.oddId) return 'Only the odd one out guesses.';
        return room.odd.options.includes(target) ? null : 'Pick one of the words.';
      case 'maf-roles': return target === 'ready' ? null : 'Tap ready.';
      case 'maf-night': {
        if (!m.alive[p.id]) return 'You are out of the game.';
        if (!ids.includes(target) || !m.alive[target]) return 'Pick a player who is still in.';
        const role = m.roles[p.id];
        if (role === 'mafia' && m.roles[target] === 'mafia') return 'Pick someone who is not Mafia.';
        if ((role === 'detective' || role === 'villager') && target === p.id) return 'Pick someone else.';
        return null;
      }
      case 'maf-vote':
        if (!m.alive[p.id]) return 'You are out of the game.';
        if (target === 'skip') return null;
        if (target === p.id) return 'You cannot vote for yourself.';
        return ids.includes(target) && m.alive[target] ? null : 'Pick a player who is still in.';
      default: return 'Nothing to tap right now.';
    }
  }

  async function newPartyPin() {
    for (let i = 0; i < 20; i++) {
      const p = String(100000 + rnd(900000));
      if (!(await store.get('g:' + p)) && !(await store.get('pr:' + p))) return p;
    }
    throw new Error('Could not make a PIN. Try again.');
  }

  /* ---------- routes ---------- */
  route('POST', '/api/party', async (req, res, ctx) => {
    if (!ctx.user) return fail(res, 401, 'Please log in to open a party room.');
    const game = GAME_IDS.includes(ctx.body.game) ? ctx.body.game : 'odd';
    const room = {
      pin: await newPartyPin(), hostKey: uid(16), hostId: ctx.user.id, game, created: Date.now(),
      phase: 'lobby', step: 0, phaseAt: Date.now(), locked: false, players: [], kicked: [], round: 0,
      settings: { category: '', talkSecs: 180, revealRoles: true, rounds: 10, turns: 1, lang: ctx.body.lang === 'en' ? 'en' : 'lb' },
    };
    if (!(await store.add('pr:' + room.pin, room, ROOM_TTL))) return fail(res, 409, 'Please try again.');
    send(res, 201, { pin: room.pin, hostKey: room.hostKey });
  });

  route('GET', '/api/party/:pin', async (req, res, ctx) => {
    const s = await load(ctx.params.pin, true);
    if (!s || s.room.phase === 'closed') return fail(res, 404, 'No game with that PIN. Check the number on the big screen.');
    send(res, 200, { pin: s.room.pin, game: s.room.game, phase: s.room.phase, locked: s.room.locked, lang: (s.room.settings && s.room.settings.lang) || 'lb' });
  }, true);

  route('POST', '/api/party/:pin/join', async (req, res, ctx) => {
    const pin = ctx.params.pin;
    const name = str(ctx.body.name, 20).replace(/\s+/g, ' ');
    if (!name) return fail(res, 400, 'Type a nickname first.');
    const p = { id: uid(6), key: uid(12), name, avatar: str(ctx.body.avatar, 16) || '?', color: color(ctx.body.color), score: 0, joinedAt: Date.now() };
    let problem = null;
    await save(pin, (room) => {
      problem = null;
      if (room.phase === 'closed') { problem = [404, 'This room has closed.']; return undefined; }
      if (room.phase !== 'lobby') { problem = [409, 'A round is being played. Ask the host to go back to the lobby, then join.']; return undefined; }
      if (room.locked) { problem = [403, 'The host has locked this room.']; return undefined; }
      if (room.players.length >= MAX_PLAYERS) { problem = [403, 'This room is full (16 players).']; return undefined; }
      if (room.players.some((x) => x.name.toLowerCase() === name.toLowerCase())) { problem = [409, 'Someone already took that nickname. Pick another.']; return undefined; }
      room.players.push(p);
      return room;
    });
    if (problem) return fail(res, problem[0], problem[1]);
    const r = await store.get('pr:' + pin);
    if (!r) return fail(res, 404, 'No game with that PIN. Check the number on the big screen.');
    if (!r.v.players.some((x) => x.id === p.id)) return fail(res, 409, 'Please try again.');
    send(res, 201, { playerId: p.id, key: p.key });
  }, true);

  route('GET', '/api/party/:pin/state', async (req, res, ctx) => {
    const s = await load(ctx.params.pin, false);
    if (!s || s.room.phase === 'closed') return send(res, 200, { phase: 'closed', message: (s && s.room.message) || 'This room has closed.' });
    const key = ctx.query.get('key');
    if (ctx.query.get('role') === 'host') {
      if (key !== s.room.hostKey) return fail(res, 403, 'Not the host.');
      return send(res, 200, hostView(s));
    }
    const pid = ctx.query.get('pid');
    if ((s.room.kicked || []).includes(pid)) return send(res, 200, { phase: 'kicked' });
    let st = s, p = s.room.players.find((x) => x.id === pid);
    if (!p) { st = await load(ctx.params.pin, true); p = st && st.room.players.find((x) => x.id === pid); }
    if (!p || p.key !== key) return fail(res, 403, 'You are not in this room.');
    send(res, 200, playerView(st, p));
  }, true);

  async function sendView(res, pin, pid) {
    const s = await load(pin, true);
    const p = s && s.room.players.find((x) => x.id === pid);
    send(res, 200, p ? { ok: true, view: playerView(s, p) } : { ok: true });
  }

  route('POST', '/api/party/:pin/act', async (req, res, ctx) => {
    const pin = ctx.params.pin;
    const s = await load(pin, true);
    if (!s) return fail(res, 404, 'This room has closed.');
    const p = s.room.players.find((x) => x.id === String(ctx.body.playerId || ''));
    if (!p || p.key !== ctx.body.key) return fail(res, 403, 'You are not in this room.');
    if (Number(ctx.body.step) !== s.room.step) return fail(res, 409, 'Too late, the game has moved on.');
    const mod = modOf(s.room);
    if (mod && mod.instant) {
      let bad = null;
      await save(pin, (r) => { if (r.step !== s.room.step) { bad = 'Too late, the game has moved on.'; return undefined; } const p2 = r.players.find((x) => x.id === p.id); bad = mod.instant(r, p2, ctx.body); return bad ? undefined : r; });
      if (bad) return fail(res, 400, bad);
      return sendView(res, pin, p.id);
    }
    let act;
    if (mod) {
      const r = mod.check(s.room, p, ctx.body, s.acts);
      if (r.err) return fail(res, 400, r.err);
      act = r.act;
    } else {
      const target = str(ctx.body.target, 40);
      const bad = checkAct(s.room, p, target);
      if (bad) return fail(res, 400, bad);
      act = { target };
    }
    await store.put(`pa:${pin}:${s.room.step}:${p.id}`, Object.assign({ pid: p.id, at: Date.now() }, act), ROOM_TTL);
    forget(pin);
    sendView(res, pin, p.id);
  }, true);

  route('POST', '/api/party/:pin/host', async (req, res, ctx) => {
    const pin = ctx.params.pin, b = ctx.body;
    const s = await load(pin, true);
    if (!s || b.key !== s.room.hostKey) return fail(res, 403, 'Not the host.');
    const room = s.room;
    let problem = null;
    switch (b.action) {
      case 'start': {
        if (room.phase !== 'lobby') return fail(res, 400, 'Already playing.');
        const need = minOf(room.game);
        if (room.players.length < need) return fail(res, 400, `This game needs at least ${need} players.`);
        await save(pin, (r) => {
          if (r.phase !== 'lobby') return undefined;
          r.round = 0;
          r.players.forEach((p) => { p.score = 0; });
          r.lastSnap = null; r.gain = null;
          return startGame(r);
        });
        break;
      }
      case 'next': {
        if (Number(b.step) !== room.step) break; // someone already moved it on
        if (room.phase === 'final') break;
        // the last round is over: final results instead of another round
        if (ROUND_END.includes(room.phase) && limitOf(room) && (room.round || 0) >= limitOf(room)) {
          await save(pin, (r) => (r.step === room.step ? phase(r, 'final') : undefined));
          break;
        }
        const acts = s.acts;
        await save(pin, (r) => (r.step === room.step ? advance(r, acts, s) || undefined : undefined));
        break;
      }
      case 'lobby':
        await save(pin, (r) => phase(r, 'lobby', { odd: null, mafia: null, cur: null }));
        break;
      case 'again': {
        // same game again from zero points (questions already played stay used, so no repeats)
        const need = minOf(room.game);
        if (room.players.length < need) return fail(res, 400, `This game needs at least ${need} players.`);
        await save(pin, (r) => {
          r.players.forEach((p) => { p.score = 0; });
          Object.assign(r, { round: 0, lastSnap: null, gain: null, odd: null, mafia: null, cur: null });
          return startGame(r);
        });
        break;
      }
      case 'game':
        if (room.phase !== 'lobby') return fail(res, 400, 'Go back to the lobby first.');
        await save(pin, (r) => Object.assign(r, { game: GAME_IDS.includes(b.game) ? b.game : 'odd' }));
        break;
      case 'settings':
        await save(pin, (r) => {
          if (b.lang === 'lb' || b.lang === 'en') { if (r.settings.lang !== b.lang) { r.settings.lang = b.lang; r.settings.category = ''; r.used = {}; r.usedTasks = []; r.usedWords = []; } }
          if (typeof b.category === 'string') r.settings.category = wordsOf(r)[b.category] ? b.category : '';
          const tp = (TOPICS[r.settings.lang === 'lb' ? 'lb' : 'en'] || {})[r.game];
          if (typeof b.topic === 'string' && tp) { r.settings.topics = r.settings.topics || {}; r.settings.topics[r.game] = tp[b.topic] ? b.topic : ''; }
          if ([15, 30, 45, 60, 90, 120].includes(Number(b.numSecs))) r.settings.numSecs = Number(b.numSecs);
          if (Number.isFinite(Number(b.talkSecs))) r.settings.talkSecs = Math.min(600, Math.max(30, Number(b.talkSecs)));
          if (typeof b.revealRoles === 'boolean') r.settings.revealRoles = b.revealRoles;
          if (Number.isFinite(Number(b.rounds))) r.settings.rounds = Math.min(50, Math.max(1, Math.round(Number(b.rounds))));
          if (Number.isFinite(Number(b.turns))) r.settings.turns = Math.min(5, Math.max(1, Math.round(Number(b.turns))));
          return r;
        });
        break;
      case 'lock': await save(pin, (r) => Object.assign(r, { locked: !!b.locked })); break;
      case 'kick':
        await save(pin, (r) => {
          problem = null;
          if (r.phase !== 'lobby') { problem = 'Players can be removed in the lobby.'; return undefined; }
          r.players = r.players.filter((x) => x.id !== b.playerId);
          r.kicked = (r.kicked || []).concat(String(b.playerId || ''));
          return r;
        });
        break;
      case 'resetScores': await save(pin, (r) => { r.players.forEach((p) => { p.score = 0; }); r.lastSnap = null; r.gain = null; return r; }); break;
      case 'close': await save(pin, (r) => Object.assign(r, { phase: 'closed', message: 'The host closed the room.' })); break;
      case 'talkMore': await save(pin, (r) => (r.talkEnds ? Object.assign(r, { talkEnds: Math.max(r.talkEnds, Date.now()) + 60000 }) : undefined)); break;
      default: return fail(res, 400, 'Unknown action.');
    }
    if (problem) return fail(res, 400, problem);
    const s2 = await load(pin, true);
    send(res, 200, s2 ? { ok: true, view: hostView(s2) } : { ok: true });
  }, true);

  /* The drawer's phone sends the whole drawing a few times a second while they draw. */
  route('POST', '/api/party/:pin/draw', async (req, res, ctx) => {
    const pin = ctx.params.pin;
    const s = await load(pin, true);
    if (!s) return fail(res, 404, 'This room has closed.');
    const room = s.room;
    const p = room.players.find((x) => x.id === String(ctx.body.playerId || ''));
    if (!p || p.key !== ctx.body.key) return fail(res, 403, 'You are not in this room.');
    if (room.phase !== 'draw-turn' || !room.cur || room.cur.drawer !== p.id) return fail(res, 409, 'Time is up.');
    const raw = Array.isArray(ctx.body.strokes) ? ctx.body.strokes.slice(0, 500) : [];
    let total = 0;
    const strokes = [];
    for (const st of raw) {
      if (!st || !Array.isArray(st.p)) continue;
      const pts = st.p.slice(0, 3000).map((n) => Math.max(0, Math.min(1000, Math.round(Number(n) || 0))));
      total += pts.length;
      if (total > 16000) break;
      strokes.push({ c: Math.max(0, Math.min(9, st.c | 0)), w: Math.max(1, Math.min(4, st.w | 0)), p: pts });
    }
    await store.put(`pdr:${pin}:${room.cur.drawStep}`, { strokes }, ROOM_TTL);
    forget(pin);
    send(res, 200, { ok: true });
  }, true);

  route('GET', '/api/party-categories', async (req, res, ctx) => send(res, 200, { categories: Object.keys((ctx.query.get('lang') === 'lb' ? LB : C).ODD), topics: Object.fromEntries(Object.entries(TOPICS[ctx.query.get('lang') === 'lb' ? 'lb' : 'en'] || {}).map(([g, t]) => [g, Object.keys(t)])) }), true);
};
