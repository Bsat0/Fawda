'use strict';
/*
 * Fawda — all API logic. Works the same on Vercel (serverless) and on your own computer.
 * Nothing important is kept in memory between requests: everything lives in the store
 * (Neon Postgres online, a JSON file locally). Phones and the big screen ask for the game
 * state about once a second, and timed steps (intro -> question -> reveal) are worked out
 * from clock times, so no server has to stay running.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { makeStore } = require('./store');

const store = makeStore();

const CATEGORIES = ['General', 'Scouting', 'Science', 'Geography', 'History', 'Math', 'Language', 'Religion', 'Sports', 'Arts', 'Technology', 'Fun'];
const TIMES = [5, 10, 15, 20, 30, 45, 60, 90, 120];
const INTRO_MS = 3500;
const SESSION_DAYS = 30;
const GAME_TTL = 8 * 3600;        // seconds a live game is kept
const ATTEMPT_TTL = 6 * 3600;

const uid = (n = 9) => crypto.randomBytes(n).toString('base64url');
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const safeUrl = (v) => { const s = str(v, 600); return /^https:\/\/[^\s"'<>]+$/i.test(s) ? s : ''; };
const color = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '#6d4cff');
const clone = (o) => JSON.parse(JSON.stringify(o));

/* ------------------------------------------------------------------ */
/* Main record: users, invites, challenges                             */
/* ------------------------------------------------------------------ */
const EMPTY_MAIN = () => ({ users: [], invites: [], challenges: [] });

async function loadMain() {
  const r = await store.get('main');
  if (r) return r.v;
  const fresh = EMPTY_MAIN();
  if (await store.add('main', fresh)) {
    if (!(await migrateOldFile())) await seed();
  }
  return (await store.get('main')).v;
}
const updateMain = async (fn) => { await loadMain(); return store.update('main', fn); };

/** Bring over data saved by the older version of Fawda (data/db.json), when running locally. */
async function migrateOldFile() {
  if (store.kind !== 'file') return false;
  const old = path.join(process.env.DATA_DIR || path.join(__dirname, '..', 'data'), 'db.json');
  let db; try { db = JSON.parse(fs.readFileSync(old, 'utf8')); } catch (e) { return false; }
  const users = db.users || [];
  if (users.length && !users.some((u) => u.role === 'owner')) {
    const first = users.slice().sort((a, b) => a.createdAt - b.createdAt)[0];
    users.forEach((u) => { u.role = u === first ? 'owner' : (u.role || 'host'); });
  }
  await store.put('main', { users, invites: db.invites || [], challenges: db.challenges || [] });
  for (const q of db.quizzes || []) await store.put('q:' + q.id, q);
  for (const r of db.reports || []) await saveReport(r, db.challenges || []);
  for (const [tok, s] of Object.entries(db.sessions || {})) {
    const left = SESSION_DAYS * 86400 - Math.floor((Date.now() - s.created) / 1000);
    if (left > 0) await store.put('s:' + tok, { userId: s.userId, created: s.created }, left);
  }
  fs.renameSync(old, old + '.migrated');
  return true;
}

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString('hex');
const publicUser = (u) => u && { id: u.id, username: u.username, displayName: u.displayName, avatar: u.avatar, createdAt: u.createdAt, isOwner: u.role === 'owner' };
const isOwner = (u) => !!u && u.role === 'owner';

function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) { try { out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); } catch (e) { /* */ } }
  });
  return out;
}
const secure = (req) => (String(req.headers['x-forwarded-proto'] || '').startsWith('https') ? '; Secure' : '');
const clientIp = (req) => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || (req.socket && req.socket.remoteAddress) || 'x';

async function startSession(req, res, user) {
  const tok = uid(24);
  await store.put('s:' + tok, { userId: user.id, created: Date.now() }, SESSION_DAYS * 86400);
  res.setHeader('Set-Cookie', [`fw_session=${tok}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure(req)}`, `qs_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure(req)}`]);
}

async function currentUser(req, main) {
  const ck = parseCookies(req), tok = ck.fw_session || ck.qs_session;
  if (!tok) return null;
  const s = await store.get('s:' + tok);
  if (!s) return null;
  const u = main.users.find((x) => x.id === s.v.userId);
  return u && !u.disabled ? u : null;
}

/* ------------------------------------------------------------------ */
/* Quizzes                                                             */
/* ------------------------------------------------------------------ */
function cleanQuestion(x) {
  x = x || {};
  const type = ['quiz', 'truefalse', 'type', 'poll'].includes(x.type) ? x.type : 'quiz';
  const out = {
    id: typeof x.id === 'string' && x.id ? x.id.slice(0, 24) : uid(6), type, text: str(x.text, 300), image: safeUrl(x.image),
    time: TIMES.includes(Number(x.time)) ? Number(x.time) : 20, points: [0, 1, 2].includes(Number(x.points)) ? Number(x.points) : 1,
  };
  if (type === 'truefalse') { out.options = ['True', 'False']; out.correct = [Array.isArray(x.correct) && Number(x.correct[0]) === 1 ? 1 : 0]; }
  else if (type === 'type') out.answers = (Array.isArray(x.answers) ? x.answers : []).map((a) => str(a, 80)).filter(Boolean).slice(0, 10);
  else {
    out.options = (Array.isArray(x.options) ? x.options : []).slice(0, 6).map((o) => str(o, 120));
    while (out.options.length < 2) out.options.push('');
    out.correct = type === 'poll' ? [] : [...new Set((Array.isArray(x.correct) ? x.correct : []).map(Number))]
      .filter((i) => Number.isInteger(i) && i >= 0 && i < out.options.length);
  }
  if (type === 'poll') out.points = 0;
  return out;
}
function cleanQuiz(input) {
  input = input || {};
  return {
    title: str(input.title, 120) || 'Untitled quiz', description: str(input.description, 500),
    category: CATEGORIES.includes(input.category) ? input.category : 'General', emoji: str(input.emoji, 8) || '🎯',
    color: /^#[0-9a-f]{6}$/i.test(input.color || '') ? input.color : '#5b4bdb', visibility: input.visibility === 'public' ? 'public' : 'private',
    questions: (Array.isArray(input.questions) ? input.questions : []).slice(0, 100).map(cleanQuestion),
  };
}
function quizProblems(quiz) {
  const probs = [];
  if (!quiz.questions.length) probs.push('Add at least one question.');
  quiz.questions.forEach((q, i) => {
    const n = `Question ${i + 1}`;
    if (!q.text) probs.push(`${n} has no question text.`);
    if (q.type === 'quiz' || q.type === 'poll') {
      if (q.options.filter((o) => o).length < 2) probs.push(`${n} needs at least two answers.`);
      if (q.type === 'quiz' && !q.correct.some((c) => q.options[c])) probs.push(`${n} needs a correct answer marked.`);
    }
    if (q.type === 'type' && !q.answers.length) probs.push(`${n} needs at least one accepted answer.`);
  });
  return probs;
}
function playable(quiz) {
  return quiz.questions.filter((q) => q.text).map((q) => {
    const c = clone(q);
    if (c.type === 'quiz' || c.type === 'poll') {
      const keep = []; c.options.forEach((o, i) => { if (o) keep.push(i); });
      c.correct = (c.correct || []).filter((i) => keep.includes(i)).map((i) => keep.indexOf(i));
      c.options = keep.map((i) => c.options[i]);
    }
    return c;
  });
}
function quizSummary(q, viewer, main) {
  const owner = main.users.find((u) => u.id === q.ownerId);
  return {
    id: q.id, title: q.title, description: q.description, category: q.category, emoji: q.emoji, color: q.color,
    visibility: q.visibility, questionCount: q.questions.length, plays: q.plays || 0,
    owner: owner ? owner.displayName : 'Fawda', mine: !!viewer && viewer.id === q.ownerId,
    starter: q.ownerId === 'system', updatedAt: q.updatedAt, createdAt: q.createdAt,
  };
}
const canView = (q, user) => q.visibility === 'public' || (user && q.ownerId === user.id);
const getQuiz = async (id) => { const r = await store.get('q:' + String(id || '').slice(0, 40)); return r ? r.v : null; };
const listQuizzes = async (where) => Object.values(await store.find([], ['q:'], where));

/* ------------------------------------------------------------------ */
/* Answer checking + scoring                                           */
/* ------------------------------------------------------------------ */
function norm(s) {
  return String(s || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim().replace(/^(the|a|an) /, '');
}
function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
function typedMatches(given, accepted) {
  const g = norm(given);
  if (!g) return false;
  return accepted.some((a) => { const t = norm(a); if (g === t) return true; return levenshtein(g, t) <= (t.length <= 3 ? 0 : t.length <= 6 ? 1 : 2); });
}
function judge(q, choice, elapsedMs, streakBefore) {
  if (q.type === 'poll') return { correct: null, points: 0, bonus: 0, streak: streakBefore };
  const correct = q.type === 'type' ? typeof choice === 'string' && typedMatches(choice, q.answers) : Number.isInteger(choice) && q.correct.includes(choice);
  if (!correct) return { correct: false, points: 0, bonus: 0, streak: 0 };
  const streak = streakBefore + 1;
  if (!q.points) return { correct: true, points: 0, bonus: 0, streak };
  const frac = Math.min(1, Math.max(0, elapsedMs / (q.time * 1000)));
  return { correct: true, points: Math.round(1000 * q.points * (1 - frac / 2)), bonus: streak >= 2 ? Math.min(500, (streak - 1) * 100) : 0, streak };
}
function questionForPlayers(q, reveal) {
  const out = { type: q.type, text: q.text, image: q.image, time: q.time, points: q.points };
  if (q.options) out.options = q.options;
  if (reveal) { if (q.correct) out.correct = q.correct; if (q.answers) out.answers = q.answers; }
  return out;
}
function cleanChoice(q, raw) {
  if (q.type === 'type') return str(raw, 80) || null;
  return Number.isInteger(raw) && raw >= 0 && raw < q.options.length ? raw : null;
}

/* ------------------------------------------------------------------ */
/* Reports                                                             */
/* ------------------------------------------------------------------ */
function challengeBoard(rep) {
  const best = new Map();
  for (const p of rep.players) { const k = p.name.toLowerCase(); if (!best.has(k) || best.get(k).score < p.score) best.set(k, p); }
  return [...best.values()].sort((a, b) => b.score - a.score)
    .map((p, i) => ({ name: p.name, avatar: p.avatar, color: p.color, score: p.score, rank: i + 1, correct: p.answers.filter((x) => x && x.correct).length }));
}
function reportAccuracy(r) {
  let right = 0, total = 0;
  r.questions.forEach((q, i) => { if (q.type === 'poll') return; r.players.forEach((p) => { total++; if (p.answers[i] && p.answers[i].correct) right++; }); });
  return total ? Math.round((right / total) * 100) : null;
}
async function saveReport(r, challenges) {
  await store.put('rep:' + r.id, r);
  const ch = (challenges || []).find((c) => c.reportId === r.id);
  await store.put('rs:' + r.id, {
    id: r.id, ownerId: r.ownerId, kind: r.kind, title: r.title, emoji: r.emoji, startedAt: r.startedAt, endedAt: r.endedAt,
    players: r.players.length, questions: r.questions.length, accuracy: reportAccuracy(r),
    winner: r.kind === 'live' ? (r.players[0] && r.players[0].name) : (challengeBoard(r)[0] || {}).name, code: ch ? ch.code : null,
  });
}

/* ------------------------------------------------------------------ */
/* Live games                                                          */
/* ------------------------------------------------------------------ */
// A short in-memory cache: when many phones ask at once, one database read serves them all.
const snapCache = new Map();
const forget = (pin) => snapCache.delete(pin);

function effective(g, answers, players, now) {
  let state = g.state, qStart = g.qStart || null, phaseEnds = null;
  const q = g.quiz.questions[g.qIndex];
  if (state === 'intro') {
    if (now >= g.phaseAt + INTRO_MS) { state = 'question'; qStart = g.phaseAt + INTRO_MS; } else phaseEnds = g.phaseAt + INTRO_MS;
  }
  if (state === 'question') {
    const end = qStart + q.time * 1000;
    phaseEnds = end;
    let answered = 0, lastAt = 0;
    for (const p of players) { const a = answers.get(p.id); if (a) { answered++; lastAt = Math.max(lastAt, a.at); } }
    if (now >= end + 400 || (players.length && answered >= players.length && now >= lastAt + 700)) { state = 'reveal'; phaseEnds = null; }
  }
  return { state, qStart, phaseEnds };
}

async function snapshot(pin, fresh) {
  const c = snapCache.get(pin);
  if (!fresh && c && Date.now() - c.at < 600) return c.snap;
  const gr = await store.get('g:' + pin);
  if (!gr) { snapCache.delete(pin); return null; }
  const g = gr.v;
  const prefixes = ['p:' + pin + ':'];
  if (g.qIndex >= 0) prefixes.push('a:' + pin + ':' + g.qIndex + ':');
  const rows = g.state === 'closed' ? {} : await store.find([], prefixes);
  const list = [], answers = new Map();
  for (const [k, v] of Object.entries(rows)) { if (k.startsWith('p:')) list.push(v); else answers.set(v.pid, v); }
  const gain = (p) => (p.last && p.last.q === g.qIndex ? (p.last.points || 0) + (p.last.bonus || 0) : 0);
  list.slice().sort((a, b) => (b.score - gain(b)) - (a.score - gain(a)) || a.joinedAt - b.joinedAt).forEach((p, i) => { p.prevRank = i + 1; });
  list.sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt).forEach((p, i) => { p.rank = i + 1; p.gained = gain(p); if (g.qIndex <= 0) p.prevRank = p.rank; });
  const now = Date.now();
  const snap = { g, list, answers, eff: effective(g, answers, list, now), now };
  snapCache.set(pin, { at: now, snap });
  return snap;
}

const gradableSoFar = (g) => g.quiz.questions.slice(0, g.qIndex + 1).filter((q) => q.type !== 'poll').length;

function counts(q, answers) {
  if (!q.options) return null;
  const c = q.options.map(() => 0);
  for (const a of answers.values()) if (Number.isInteger(a.choice) && a.choice < c.length) c[a.choice]++;
  return c;
}
function typedSummary(answers) {
  const tally = {};
  for (const a of answers.values()) {
    if (typeof a.choice !== 'string') continue;
    const k = a.choice.trim().slice(0, 40); if (!k) continue;
    tally[k] = tally[k] || { text: k, n: 0, correct: a.correct }; tally[k].n++;
  }
  return Object.values(tally).sort((x, y) => y.n - x.n).slice(0, 8);
}
const card = (p) => ({ id: p.id, name: p.name, avatar: p.avatar, color: p.color, score: p.score, rank: p.rank });

function hostView(s) {
  const { g, list, answers, eff, now } = s;
  if (g.state === 'closed') return { role: 'host', state: 'closed', message: g.message || 'This game has ended.' };
  const st = eff.state, q = g.quiz.questions[g.qIndex];
  const live = new Set(list.map((p) => p.id));
  const mine = new Map([...answers].filter(([pid]) => live.has(pid)));
  const v = {
    role: 'host', pin: g.pin, state: st, title: g.quiz.title, emoji: g.quiz.emoji, total: g.quiz.questions.length, qIndex: g.qIndex,
    serverNow: now, phaseEnds: eff.phaseEnds, locked: g.locked, settings: g.settings, playerCount: list.length,
    answeredCount: mine.size, reportId: g.reportId || null,
  };
  if (st === 'lobby') v.players = list.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, color: p.color, connected: true }));
  if (q && st !== 'lobby') v.question = questionForPlayers(q, st === 'reveal');
  if (st === 'reveal') {
    v.counts = counts(q, mine);
    if (q.type === 'type') v.typed = typedSummary(mine);
    v.correctCount = [...mine.values()].filter((a) => a.correct).length;
  }
  if (st === 'leaderboard' || st === 'ended') {
    v.leaderboard = list.slice(0, st === 'ended' ? 300 : 10).map((p) => Object.assign(card(p), {
      moved: p.prevRank - p.rank, streak: p.streak, gained: p.gained, correct: p.correct || 0,
    }));
  }
  if (st === 'ended') {
    const grad = gradableSoFar(g) * list.length;
    v.endedAt = g.endedAt || null;
    v.stats = { players: list.length, accuracy: grad ? Math.round((list.reduce((t, p) => t + (p.correct || 0), 0) / grad) * 100) : 0 };
  }
  return v;
}

function playerView(s, p) {
  const { g, list, answers, eff, now } = s;
  const st = eff.state, q = g.quiz.questions[g.qIndex];
  const v = {
    role: 'player', pin: g.pin, state: st, title: g.quiz.title, emoji: g.quiz.emoji, total: g.quiz.questions.length, qIndex: g.qIndex,
    serverNow: now, phaseEnds: eff.phaseEnds, playerCount: list.length, showOnDevices: g.settings.showOnDevices, lang: g.settings.lang || 'lb',
    me: { id: p.id, name: p.name, avatar: p.avatar, color: p.color, score: p.score, rank: st === 'lobby' ? null : p.rank, streak: p.streak },
  };
  if (q && st !== 'lobby') {
    v.question = questionForPlayers(q, st === 'reveal');
    const a = answers.get(p.id);
    v.answered = !!a;
    if (a) v.myChoice = a.choice;
    if (st === 'reveal' || st === 'leaderboard') {
      const r = p.last && p.last.q === g.qIndex ? p.last : null;
      v.result = r ? { correct: r.correct, points: r.points, bonus: r.bonus, choice: r.choice } : null;
      v.moved = p.prevRank - p.rank;
      const ahead = list[p.rank - 2];
      v.behind = ahead ? { name: ahead.name, gap: ahead.score - p.score } : null;
      // scoreboard on every phone: the top 5, plus the player's own row if lower down
      v.top = list.slice(0, 5).map((x) => Object.assign(card(x), { gained: x.gained, moved: x.prevRank - x.rank }));
      if (p.rank > 5) v.top.push(Object.assign(card(p), { gained: p.gained, moved: p.prevRank - p.rank }));
    }
  }
  if (st === 'ended') {
    v.standings = list.slice(0, 300).map(card);
    v.endedAt = g.endedAt || null;
    v.podium = v.standings.slice(0, 3);
    v.myCorrect = p.correct || 0;
    v.gradable = gradableSoFar(g);
  }
  return v;
}

async function newPin() {
  for (let i = 0; i < 20; i++) {
    const p = String(100000 + crypto.randomInt(900000));
    if (!(await store.get('g:' + p))) return p;
  }
  throw new Error('Could not make a PIN. Try again.');
}

async function finishGame(pin) {
  const s = await snapshot(pin, true);
  if (!s || s.g.reportId || s.g.state === 'ended') return;
  const { g, list } = s;
  const questions = g.quiz.questions.slice(0, Math.max(0, g.qIndex + 1));
  const all = questions.length ? await store.find([], ['a:' + pin + ':']) : {};
  const by = {};
  for (const a of Object.values(all)) { (by[a.pid] = by[a.pid] || [])[a.q] = { choice: a.choice, correct: a.correct, points: a.points, bonus: a.bonus, ms: a.ms }; }
  const reportId = questions.length ? uid(8) : null;
  const won = await store.update('g:' + pin, (cur) => {
    if (!cur || cur.reportId || cur.state === 'ended') return undefined;
    return Object.assign(cur, { state: 'ended', reportId, endedAt: Date.now(), won: reportId });
  }, GAME_TTL);
  forget(pin);
  if (!reportId || !won || won.won !== reportId) return;
  const main = await loadMain();
  await saveReport({
    id: reportId, kind: 'live', quizId: g.quizId, title: g.quiz.title, emoji: g.quiz.emoji, ownerId: g.hostId,
    startedAt: g.created, endedAt: Date.now(), questions,
    players: list.map((p) => ({ name: p.name, avatar: p.avatar, color: p.color, userId: null, score: p.score, rank: p.rank, answers: questions.map((_, i) => (by[p.id] || [])[i] || null) })),
  }, main.challenges);
}

/* ------------------------------------------------------------------ */
/* Self-paced attempts (challenges + practice)                         */
/* ------------------------------------------------------------------ */
const challengeOpen = (c) => c.open && (!c.deadline || Date.now() < c.deadline);
function newChallengeCode(main) {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c;
  do { c = Array.from({ length: 6 }, () => abc[crypto.randomInt(abc.length)]).join(''); } while (main.challenges.some((x) => x.code === c));
  return c;
}
async function finishAttempt(a) {
  const gradable = a.questions.filter((q) => q.type !== 'poll').length;
  const correct = a.answers.filter((x) => x && x.correct).length;
  let rank = null, players = null;
  if (a.challengeCode) {
    const main = await loadMain();
    const ch = main.challenges.find((c) => c.code === a.challengeCode);
    if (ch) {
      const rep = await store.update('rep:' + ch.reportId, (r) => {
        if (!r) return undefined;
        r.players.push({ name: a.name, avatar: a.avatar, color: a.color, userId: null, score: a.score, answers: a.answers, at: Date.now() });
        r.endedAt = Date.now();
        return r;
      });
      if (rep) {
        await saveReport(rep, main.challenges);
        const board = challengeBoard(rep);
        const me = board.find((p) => p.name.toLowerCase() === a.name.toLowerCase());
        rank = me ? me.rank : null; players = board.length;
      }
    }
  }
  return { score: a.score, correct, gradable, rank, players };
}

/* ------------------------------------------------------------------ */
/* HTTP helpers                                                        */
/* ------------------------------------------------------------------ */
function send(res, status, obj, headers) {
  res.writeHead(status, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, headers || {}));
  res.end(JSON.stringify(obj));
}
const fail = (res, status, error) => send(res, status, { error });

async function readBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body)) return req.body.length ? JSON.parse(req.body.toString('utf8')) : {};
    if (typeof req.body === 'string') return req.body ? JSON.parse(req.body) : {};
    return req.body;
  }
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 1e6) { reject(new Error('too big')); req.destroy(); return; } chunks.push(c); });
    req.on('end', () => { if (!chunks.length) return resolve({}); try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}
function csvCell(v) {
  const s = v == null ? '' : String(v);
  const safe = /^[=+\-@]/.test(s) ? "'" + s : s;
  return /[",\n]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe;
}

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */
const routes = [];
// light routes skip loading accounts (the many game requests from phones)
const route = (method, pattern, fn, light) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn, light });

route('GET', '/api/health', async (req, res) => {
  try { send(res, 200, { ok: true, storage: store.kind, rows: await store.ping() }); }
  catch (e) { send(res, 500, { ok: false, storage: store.kind, error: e.message }); }
}, true);

/* --- accounts --- */
route('POST', '/api/auth/register', async (req, res, ctx) => {
  const b = ctx.body;
  const username = str(b.username, 24).toLowerCase();
  const password = typeof b.password === 'string' ? b.password : '';
  const displayName = str(b.displayName, 40) || username;
  if (!/^[a-z0-9_.]{3,24}$/.test(username)) return fail(res, 400, 'Usernames use 3–24 letters, numbers, dots or underscores.');
  if (password.length < 6) return fail(res, 400, 'Passwords need at least 6 characters.');
  const salt = uid(12);
  const user = { id: uid(8), username, displayName, avatar: str(b.avatar, 8) || '🦊', salt, hash: hashPw(password, salt), createdAt: Date.now() };
  let problem = null;
  await updateMain((m) => {
    problem = null;
    const invite = m.users.length ? m.invites.find((i) => i.code === String(b.invite || '') && !i.usedBy && !i.revoked) : null;
    if (m.users.length && !invite) { problem = [403, 'You need an invite link from the owner to create a host account.']; return undefined; }
    if (m.users.some((u) => u.username === username)) { problem = [409, 'That username is taken. Try another one.']; return undefined; }
    user.role = m.users.length ? 'host' : 'owner';
    m.users.push(user);
    if (invite) { invite.usedBy = user.id; invite.usedAt = Date.now(); }
    return m;
  });
  if (problem) return fail(res, problem[0], problem[1]);
  await startSession(req, res, user);
  send(res, 201, { user: publicUser(user) });
});

route('POST', '/api/auth/login', async (req, res, ctx) => {
  const rlKey = 'rl:' + crypto.createHash('sha256').update(clientIp(req)).digest('hex').slice(0, 24);
  const rl = await store.get(rlKey);
  if (rl && rl.v.count >= 8) return fail(res, 429, 'Too many tries. Wait 10 minutes and try again.');
  const username = str(ctx.body.username, 24).toLowerCase();
  const password = typeof ctx.body.password === 'string' ? ctx.body.password : '';
  const user = ctx.main.users.find((u) => u.username === username);
  const ok = user && crypto.timingSafeEqual(Buffer.from(hashPw(password, user.salt), 'hex'), Buffer.from(user.hash, 'hex'));
  if (!ok) { await store.put(rlKey, { count: (rl ? rl.v.count : 0) + 1 }, 600); return fail(res, 401, 'Wrong username or password.'); }
  if (user.disabled) return fail(res, 403, 'The owner has turned off this account.');
  if (rl) await store.del(rlKey);
  await startSession(req, res, user);
  send(res, 200, { user: publicUser(user) });
});

route('POST', '/api/auth/logout', async (req, res) => {
  const ck = parseCookies(req), tok = ck.fw_session || ck.qs_session;
  if (tok) await store.del('s:' + tok);
  send(res, 200, { ok: true }, { 'Set-Cookie': [`fw_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure(req)}`, `qs_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure(req)}`] });
});

route('GET', '/api/me', async (req, res, ctx) => send(res, 200, { user: publicUser(ctx.user), setupNeeded: ctx.main.users.length === 0, categories: CATEGORIES, times: TIMES }));

route('PUT', '/api/me', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in.');
  const b = ctx.body;
  if (b.newPassword) {
    if (String(b.newPassword).length < 6) return fail(res, 400, 'Passwords need at least 6 characters.');
    const cur = typeof b.currentPassword === 'string' ? b.currentPassword : '';
    if (hashPw(cur, ctx.user.salt) !== ctx.user.hash) return fail(res, 400, 'Your current password is not right.');
  }
  const m = await updateMain((m2) => {
    const u = m2.users.find((x) => x.id === ctx.user.id); if (!u) return undefined;
    const d = str(b.displayName, 40); if (d) u.displayName = d;
    const a = str(b.avatar, 8); if (a) u.avatar = a;
    if (b.newPassword) { u.salt = uid(12); u.hash = hashPw(String(b.newPassword), u.salt); }
    return m2;
  });
  send(res, 200, { user: publicUser(m.users.find((x) => x.id === ctx.user.id)) });
});

/* --- host invites (owner only) --- */
route('GET', '/api/invites', async (req, res, ctx) => {
  if (!isOwner(ctx.user)) return fail(res, 403, 'Only the owner can manage hosts.');
  const quizzes = await listQuizzes();
  const hosts = ctx.main.users.filter((u) => u.id !== ctx.user.id).map((u) => ({
    id: u.id, username: u.username, displayName: u.displayName, avatar: u.avatar, createdAt: u.createdAt,
    quizzes: quizzes.filter((q) => q.ownerId === u.id).length, disabled: !!u.disabled,
  }));
  const invites = ctx.main.invites.filter((i) => !i.usedBy && !i.revoked).map((i) => ({ code: i.code, note: i.note, createdAt: i.createdAt }));
  send(res, 200, { hosts, invites });
});
route('POST', '/api/invites', async (req, res, ctx) => {
  if (!isOwner(ctx.user)) return fail(res, 403, 'Only the owner can invite hosts.');
  const inv = { code: uid(9), note: str(ctx.body.note, 60), createdBy: ctx.user.id, createdAt: Date.now(), usedBy: null };
  await updateMain((m) => { m.invites.push(inv); return m; });
  send(res, 201, { invite: { code: inv.code, note: inv.note } });
});
route('DELETE', '/api/invites/:code', async (req, res, ctx) => {
  if (!isOwner(ctx.user)) return fail(res, 403, 'Only the owner can manage hosts.');
  await updateMain((m) => { const inv = m.invites.find((i) => i.code === ctx.params.code); if (!inv) return undefined; inv.revoked = true; return m; });
  send(res, 200, { ok: true });
});
route('GET', '/api/invites/:code/check', async (req, res, ctx) => {
  send(res, 200, { valid: ctx.main.invites.some((i) => i.code === ctx.params.code && !i.usedBy && !i.revoked) });
});
route('POST', '/api/hosts/:id/access', async (req, res, ctx) => {
  if (!isOwner(ctx.user)) return fail(res, 403, 'Only the owner can manage hosts.');
  let found = false;
  await updateMain((m) => {
    const u = m.users.find((x) => x.id === ctx.params.id && x.role !== 'owner');
    found = !!u; if (!u) return undefined;
    u.disabled = !!ctx.body.disabled; return m;
  });
  if (!found) return fail(res, 404, 'Host not found.');
  send(res, 200, { ok: true });
});

/* --- dashboard --- */
route('GET', '/api/dashboard', async (req, res, ctx) => {
  const u = ctx.user; if (!u) return fail(res, 401, 'Please log in.');
  const [mine, reports] = await Promise.all([listQuizzes({ ownerId: u.id }), store.find([], ['rs:'], { ownerId: u.id })]);
  const reps = Object.values(reports);
  send(res, 200, {
    creator: {
      quizzes: mine.length, questions: mine.reduce((s, q) => s + q.questions.length, 0),
      games: reps.filter((r) => r.kind === 'live').length,
      challenges: ctx.main.challenges.filter((c) => c.ownerId === u.id).length,
      playersReached: reps.reduce((s, r) => s + (r.players || 0), 0),
    },
    player: { played: 0, wins: 0, points: 0, accuracy: null },
    history: [],
  });
});

/* --- quizzes --- */
route('GET', '/api/quizzes/mine', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in.');
  const list = (await listQuizzes({ ownerId: ctx.user.id })).sort((a, b) => b.updatedAt - a.updatedAt);
  send(res, 200, { quizzes: list.map((q) => Object.assign(quizSummary(q, ctx.user, ctx.main), { problems: quizProblems(q).length })) });
});
route('GET', '/api/quizzes/public', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in.');
  const term = norm(ctx.query.get('q') || '');
  const cat = ctx.query.get('category') || '';
  let list = (await listQuizzes({ visibility: 'public' })).filter((q) => q.questions.length && !quizProblems(q).length);
  if (cat) list = list.filter((q) => q.category === cat);
  if (term) list = list.filter((q) => norm(q.title + ' ' + q.description + ' ' + q.category).includes(term));
  list.sort((a, b) => (b.plays || 0) - (a.plays || 0) || b.updatedAt - a.updatedAt);
  send(res, 200, { quizzes: list.slice(0, 120).map((q) => quizSummary(q, ctx.user, ctx.main)) });
});
route('GET', '/api/quizzes/:id', async (req, res, ctx) => {
  const q = await getQuiz(ctx.params.id);
  if (!q || !canView(q, ctx.user)) return fail(res, 404, 'Quiz not found.');
  const mine = ctx.user && q.ownerId === ctx.user.id;
  const out = Object.assign(quizSummary(q, ctx.user, ctx.main), { problems: quizProblems(q) });
  out.questions = mine ? q.questions : q.questions.map((x) => ({ type: x.type, text: x.text, time: x.time }));
  send(res, 200, { quiz: out });
});
route('POST', '/api/quizzes', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in to create quizzes.');
  const q = Object.assign({ id: uid(8), ownerId: ctx.user.id, createdAt: Date.now(), updatedAt: Date.now(), plays: 0 }, cleanQuiz(ctx.body));
  await store.put('q:' + q.id, q);
  send(res, 201, { quiz: Object.assign(quizSummary(q, ctx.user, ctx.main), { questions: q.questions, problems: quizProblems(q) }) });
});
route('PUT', '/api/quizzes/:id', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 404, 'Quiz not found.');
  const q = await store.update('q:' + ctx.params.id, (cur) => (cur && cur.ownerId === ctx.user.id ? Object.assign(cur, cleanQuiz(ctx.body), { updatedAt: Date.now() }) : undefined));
  if (!q || q.ownerId !== ctx.user.id) return fail(res, 404, 'Quiz not found.');
  send(res, 200, { quiz: Object.assign(quizSummary(q, ctx.user, ctx.main), { questions: q.questions, problems: quizProblems(q) }) });
});
route('DELETE', '/api/quizzes/:id', async (req, res, ctx) => {
  const q = await getQuiz(ctx.params.id);
  if (!ctx.user || !q || q.ownerId !== ctx.user.id) return fail(res, 404, 'Quiz not found.');
  await store.del('q:' + q.id);
  send(res, 200, { ok: true });
});
route('POST', '/api/quizzes/:id/duplicate', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in to copy quizzes.');
  const src = await getQuiz(ctx.params.id);
  if (!src || !canView(src, ctx.user)) return fail(res, 404, 'Quiz not found.');
  const copy = Object.assign(clone(src), {
    id: uid(8), ownerId: ctx.user.id, createdAt: Date.now(), updatedAt: Date.now(), plays: 0, visibility: 'private',
    title: (src.ownerId === ctx.user.id ? 'Copy of ' : '') + src.title,
  });
  await store.put('q:' + copy.id, copy);
  send(res, 201, { quiz: quizSummary(copy, ctx.user, ctx.main) });
});

/* --- live games --- */
route('POST', '/api/games', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in to host a game.');
  const quiz = await getQuiz(ctx.body.quizId);
  if (!quiz || !canView(quiz, ctx.user)) return fail(res, 404, 'Quiz not found.');
  const probs = quizProblems(quiz);
  if (probs.length) return fail(res, 400, 'This quiz is not ready yet: ' + probs[0]);
  store.cleanup().catch(() => {});
  const g = {
    pin: await newPin(), hostKey: uid(16), hostId: ctx.user.id, quizId: quiz.id,
    quiz: { title: quiz.title, emoji: quiz.emoji, questions: playable(quiz) },
    state: 'lobby', qIndex: -1, phaseAt: null, qStart: null, locked: false, kicked: [],
    settings: { showOnDevices: ctx.body.showOnDevices !== false, lang: ctx.body.lang === 'en' ? 'en' : 'lb' }, created: Date.now(),
  };
  if (!(await store.add('g:' + g.pin, g, GAME_TTL))) return fail(res, 409, 'Please try again.');
  send(res, 201, { pin: g.pin, hostKey: g.hostKey });
});

route('GET', '/api/games/:pin', async (req, res, ctx) => {
  const r = await store.get('g:' + ctx.params.pin);
  const g = r && r.v;
  if (!g || g.state === 'ended' || g.state === 'closed') return fail(res, 404, 'No game with that PIN. Check the number on the big screen.');
  send(res, 200, { pin: g.pin, title: g.quiz.title, emoji: g.quiz.emoji, state: g.state, locked: g.locked, lang: (g.settings && g.settings.lang) || 'lb' });
}, true);

route('POST', '/api/games/:pin/join', async (req, res, ctx) => {
  const pin = ctx.params.pin;
  const s = await snapshot(pin, true);
  if (!s || s.g.state === 'ended' || s.g.state === 'closed') return fail(res, 404, 'No game with that PIN. Check the number on the big screen.');
  if (s.g.locked) return fail(res, 403, 'The host has locked this game.');
  if (s.list.length >= 300) return fail(res, 403, 'This game is full.');
  const name = str(ctx.body.name, 20).replace(/\s+/g, ' ');
  if (!name) return fail(res, 400, 'Type a nickname first.');
  if (!(await store.add('pn:' + pin + ':' + name.toLowerCase(), { at: Date.now() }, GAME_TTL))) return fail(res, 409, 'Someone already took that nickname. Pick another.');
  const p = {
    id: uid(6), key: uid(12), name, avatar: str(ctx.body.avatar, 16) || '🙂', color: color(ctx.body.color),
    score: 0, streak: 0, correct: 0, last: null, gradedQ: -1, lastCorrect: false, joinedAt: Date.now(),
  };
  await store.put('p:' + pin + ':' + p.id, p, GAME_TTL);
  forget(pin);
  send(res, 201, { playerId: p.id, key: p.key });
}, true);

route('GET', '/api/games/:pin/state', async (req, res, ctx) => {
  const s = await snapshot(ctx.params.pin, false);
  if (!s) return send(res, 200, { state: 'closed', message: 'This game has ended.' });
  const role = ctx.query.get('role'), key = ctx.query.get('key');
  if (role === 'host') {
    if (key !== s.g.hostKey) return fail(res, 403, 'Not the host.');
    return send(res, 200, hostView(s));
  }
  const pid = ctx.query.get('pid');
  if (s.g.state === 'closed') return send(res, 200, { role: 'player', state: 'closed', message: s.g.message || 'This game has ended.' });
  if ((s.g.kicked || []).includes(pid)) return send(res, 200, { role: 'player', state: 'kicked' });
  let p = s.list.find((x) => x.id === pid);
  if (!p) { // maybe joined a moment ago and the cached copy is older
    const s2 = await snapshot(ctx.params.pin, true);
    p = s2 && s2.list.find((x) => x.id === pid);
    if (!p || p.key !== key) return fail(res, 403, 'You are not in this game.');
    return send(res, 200, playerView(s2, p));
  }
  if (p.key !== key) return fail(res, 403, 'You are not in this game.');
  send(res, 200, playerView(s, p));
}, true);

route('POST', '/api/games/:pin/host', async (req, res, ctx) => {
  const pin = ctx.params.pin;
  const s = await snapshot(pin, true);
  if (!s || ctx.body.key !== s.g.hostKey) return fail(res, 403, 'Not the host.');
  const st = s.eff.state, g = s.g, b = ctx.body;
  const last = g.qIndex >= g.quiz.questions.length - 1;
  const set = async (fn) => { await store.update('g:' + pin, (cur) => (cur ? fn(cur) || cur : undefined), GAME_TTL); forget(pin); };
  switch (b.action) {
    case 'start':
      if (st !== 'lobby') return fail(res, 400, 'The game has already started.');
      if (!s.list.length) return fail(res, 400, 'Wait for at least one player to join.');
      await set((c) => Object.assign(c, { state: 'intro', qIndex: 0, phaseAt: Date.now(), qStart: null, startedAt: Date.now() }));
      store.update('q:' + g.quizId, (q) => (q ? Object.assign(q, { plays: (q.plays || 0) + 1 }) : undefined)).catch(() => {});
      break;
    case 'next':
      if (st === 'intro') await set((c) => Object.assign(c, { state: 'question', qStart: Date.now() }));
      else if (st === 'question') await set((c) => Object.assign(c, { state: 'reveal' }));
      else if (st === 'reveal') { if (last) await finishGame(pin); else await set((c) => Object.assign(c, { state: 'leaderboard' })); }
      else if (st === 'leaderboard') await set((c) => Object.assign(c, { state: 'intro', qIndex: c.qIndex + 1, phaseAt: Date.now(), qStart: null }));
      else return fail(res, 400, 'Nothing to move on to.');
      break;
    case 'end':
      if (st === 'lobby') await set((c) => Object.assign(c, { state: 'closed', message: 'The host closed the game.' }));
      else await finishGame(pin);
      break;
    case 'lock': await set((c) => Object.assign(c, { locked: !!b.locked })); break;
    case 'kick': {
      const p = s.list.find((x) => x.id === b.playerId);
      if (!p) return fail(res, 400, 'Player not found.');
      await store.del('p:' + pin + ':' + p.id);
      await store.del('pn:' + pin + ':' + p.name.toLowerCase());
      await set((c) => { c.kicked = (c.kicked || []).concat(p.id); });
      break;
    }
    case 'settings':
      if (typeof b.showOnDevices === 'boolean') await set((c) => { c.settings.showOnDevices = b.showOnDevices; });
      break;
    default: return fail(res, 400, 'Unknown action.');
  }
  const after = await store.get('g:' + pin);
  send(res, 200, { ok: true, reportId: (after && after.v.reportId) || null });
}, true);

route('POST', '/api/games/:pin/answer', async (req, res, ctx) => {
  const pin = ctx.params.pin;
  const [gr, pr] = await Promise.all([store.get('g:' + pin), store.get('p:' + pin + ':' + String(ctx.body.playerId || '').slice(0, 20))]);
  if (!gr) return fail(res, 404, 'Game not found.');
  const g = gr.v;
  if (!pr || pr.v.key !== ctx.body.key) return fail(res, 403, 'You are not in this game.');
  const now = Date.now();
  const eff = effective(g, new Map(), [], now);
  if (eff.state !== 'question') return fail(res, 409, 'Too late — time is up.');
  const q = g.quiz.questions[g.qIndex];
  const choice = cleanChoice(q, ctx.body.choice);
  if (choice === null) return fail(res, 400, 'Pick an answer.');
  const ms = now - eff.qStart;
  const p = pr.v;
  let prevGradable = -1;
  for (let j = g.qIndex - 1; j >= 0; j--) if (g.quiz.questions[j].type !== 'poll') { prevGradable = j; break; }
  const streakBefore = p.gradedQ === prevGradable && p.lastCorrect ? p.streak : 0;
  const r = judge(q, choice, ms, streakBefore);
  const rec = { pid: p.id, q: g.qIndex, choice, correct: r.correct, points: r.points, bonus: r.bonus, ms, at: now };
  if (!(await store.add('a:' + pin + ':' + g.qIndex + ':' + p.id, rec, GAME_TTL))) return fail(res, 409, 'You already answered.');
  await store.update('p:' + pin + ':' + p.id, (cur) => {
    if (!cur) return undefined;
    cur.score += r.points + r.bonus;
    cur.last = { q: g.qIndex, choice, correct: r.correct, points: r.points, bonus: r.bonus };
    if (q.type !== 'poll') { cur.streak = r.streak; cur.gradedQ = g.qIndex; cur.lastCorrect = !!r.correct; if (r.correct) cur.correct = (cur.correct || 0) + 1; }
    return cur;
  }, GAME_TTL);
  forget(pin);
  send(res, 200, { ok: true });
}, true);

/* --- challenges --- */
route('POST', '/api/challenges', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in to create a challenge.');
  const quiz = await getQuiz(ctx.body.quizId);
  if (!quiz || !canView(quiz, ctx.user)) return fail(res, 404, 'Quiz not found.');
  const probs = quizProblems(quiz);
  if (probs.length) return fail(res, 400, 'This quiz is not ready yet: ' + probs[0]);
  const days = Number(ctx.body.days);
  const rep = { id: uid(8), kind: 'challenge', quizId: quiz.id, title: quiz.title, emoji: quiz.emoji, ownerId: ctx.user.id, startedAt: Date.now(), endedAt: Date.now(), questions: playable(quiz), players: [] };
  let ch;
  const m = await updateMain((m2) => {
    ch = {
      code: newChallengeCode(m2), quizId: quiz.id, ownerId: ctx.user.id, title: quiz.title, emoji: quiz.emoji, description: quiz.description,
      createdAt: Date.now(), reportId: rep.id, open: true, deadline: days > 0 && days <= 60 ? Date.now() + days * 864e5 : null,
    };
    m2.challenges.push(ch); return m2;
  });
  await saveReport(rep, m.challenges);
  send(res, 201, { challenge: ch });
});
route('GET', '/api/challenges/mine', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in.');
  const mine = ctx.main.challenges.filter((c) => c.ownerId === ctx.user.id).sort((a, b) => b.createdAt - a.createdAt);
  const sums = await store.find(mine.map((c) => 'rs:' + c.reportId), []);
  send(res, 200, { challenges: mine.map((c) => Object.assign({}, c, { attempts: (sums['rs:' + c.reportId] || {}).players || 0, isOpen: challengeOpen(c) })) });
});
route('GET', '/api/challenges/:code', async (req, res, ctx) => {
  const c = ctx.main.challenges.find((x) => x.code === String(ctx.params.code).toUpperCase());
  if (!c) return fail(res, 404, 'No challenge with that code.');
  const r = await store.get('rep:' + c.reportId);
  const rep = r && r.v;
  const owner = ctx.main.users.find((u) => u.id === c.ownerId);
  send(res, 200, {
    challenge: {
      code: c.code, title: c.title, emoji: c.emoji, description: c.description, deadline: c.deadline, isOpen: challengeOpen(c),
      questionCount: rep ? rep.questions.length : 0, host: owner ? owner.displayName : '', mine: !!ctx.user && ctx.user.id === c.ownerId,
    },
    leaderboard: rep ? challengeBoard(rep).slice(0, 20) : [],
  });
});
route('POST', '/api/challenges/:code/close', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 404, 'Challenge not found.');
  let found = false;
  await updateMain((m) => {
    const c = m.challenges.find((x) => x.code === ctx.params.code && x.ownerId === ctx.user.id);
    found = !!c; if (!c) return undefined;
    c.open = !!ctx.body.reopen; if (c.open && c.deadline && c.deadline < Date.now()) c.deadline = null;
    return m;
  });
  if (!found) return fail(res, 404, 'Challenge not found.');
  send(res, 200, { ok: true });
});

/* --- self-paced attempts --- */
route('POST', '/api/solo/start', async (req, res, ctx) => {
  const name = str(ctx.body.name, 20) || (ctx.user && ctx.user.displayName) || 'Player';
  let questions, title, emoji, code = null, quizId = null;
  if (ctx.body.code) {
    const c = ctx.main.challenges.find((x) => x.code === String(ctx.body.code).toUpperCase());
    if (!c) return fail(res, 404, 'No challenge with that code.');
    if (!challengeOpen(c)) return fail(res, 403, 'This challenge has closed.');
    const rep = await store.get('rep:' + c.reportId);
    if (!rep) return fail(res, 404, 'No challenge with that code.');
    questions = rep.v.questions; title = c.title; emoji = c.emoji; code = c.code;
  } else {
    const quiz = await getQuiz(ctx.body.quizId);
    if (!quiz || !canView(quiz, ctx.user)) return fail(res, 404, 'Quiz not found.');
    if (quizProblems(quiz).length) return fail(res, 400, 'This quiz is not ready yet.');
    questions = playable(quiz); title = quiz.title; emoji = quiz.emoji; quizId = quiz.id;
  }
  const a = {
    id: uid(16), questions, title, emoji, challengeCode: code, quizId, name, avatar: str(ctx.body.avatar, 16) || '🙂', color: color(ctx.body.color),
    qIndex: -1, qStart: 0, score: 0, streak: 0, answers: [], done: false, created: Date.now(),
  };
  await store.put('at:' + a.id, a, ATTEMPT_TTL);
  send(res, 201, { attemptId: a.id, title, emoji, total: questions.length });
});
route('POST', '/api/solo/:id/next', async (req, res, ctx) => {
  let err = null;
  const a = await store.update('at:' + ctx.params.id, (cur) => {
    err = null;
    if (!cur) { err = [404, 'This game expired. Start again.']; return undefined; }
    if (cur.done) { err = [409, 'You already finished.']; return undefined; }
    if (cur.qIndex < 0 || cur.answers[cur.qIndex]) { cur.qIndex++; cur.qStart = Date.now(); return cur; }
    return undefined;
  }, ATTEMPT_TTL);
  if (err) return fail(res, err[0], err[1]);
  if (a.qIndex >= a.questions.length) return fail(res, 409, 'No more questions.');
  send(res, 200, { qIndex: a.qIndex, total: a.questions.length, question: questionForPlayers(a.questions[a.qIndex], false), elapsed: Date.now() - a.qStart, score: a.score });
}, true);
route('POST', '/api/solo/:id/answer', async (req, res, ctx) => {
  let err = null, r = null, late = false, q = null;
  const a = await store.update('at:' + ctx.params.id, (cur) => {
    err = null;
    if (!cur || cur.qIndex < 0) { err = [404, 'This game expired. Start again.']; return undefined; }
    if (cur.answers[cur.qIndex]) { err = [409, 'You already answered.']; return undefined; }
    q = cur.questions[cur.qIndex];
    const ms = Date.now() - cur.qStart;
    const choice = cleanChoice(q, ctx.body.choice);
    late = ms > q.time * 1000 + 1500;
    r = choice === null || late ? { correct: q.type === 'poll' ? null : false, points: 0, bonus: 0, streak: 0 } : judge(q, choice, ms, cur.streak);
    cur.streak = r.streak; cur.score += r.points + r.bonus;
    cur.answers[cur.qIndex] = { choice, correct: r.correct, points: r.points, bonus: r.bonus, ms };
    if (cur.qIndex >= cur.questions.length - 1) cur.done = true;
    return cur;
  }, ATTEMPT_TTL);
  if (err) return fail(res, err[0], err[1]);
  const last = a.qIndex >= a.questions.length - 1;
  const out = { correct: r.correct, points: r.points, bonus: r.bonus, streak: a.streak, score: a.score, late, reveal: questionForPlayers(q, true), last };
  if (last) out.final = await finishAttempt(a);
  send(res, 200, out);
});

/* --- reports --- */
route('GET', '/api/reports', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in.');
  const list = Object.values(await store.find([], ['rs:'], { ownerId: ctx.user.id })).sort((a, b) => b.endedAt - a.endedAt);
  send(res, 200, { reports: list });
});
async function ownReport(ctx) {
  if (!ctx.user) return null;
  const r = await store.get('rep:' + ctx.params.id);
  return r && r.v.ownerId === ctx.user.id ? r.v : null;
}
route('GET', '/api/reports/:id', async (req, res, ctx) => {
  const r = await ownReport(ctx);
  if (!r) return fail(res, 404, 'Report not found.');
  send(res, 200, { report: Object.assign({}, r, { accuracy: reportAccuracy(r), board: r.kind === 'challenge' ? challengeBoard(r) : null }) });
});
route('DELETE', '/api/reports/:id', async (req, res, ctx) => {
  const r = await ownReport(ctx);
  if (!r) return fail(res, 404, 'Report not found.');
  await store.del('rep:' + r.id); await store.del('rs:' + r.id);
  await updateMain((m) => { const before = m.challenges.length; m.challenges = m.challenges.filter((c) => c.reportId !== r.id); return m.challenges.length === before ? undefined : m; });
  send(res, 200, { ok: true });
});
route('GET', '/api/reports/:id/csv', async (req, res, ctx) => {
  const r = await ownReport(ctx);
  if (!r) return fail(res, 404, 'Report not found.');
  const head = ['Rank', 'Player', 'Score', 'Correct'].concat(r.questions.map((q, i) => `Q${i + 1}: ${q.text}`));
  const rows = [...r.players].sort((a, b) => b.score - a.score).map((p, idx) => {
    const cells = [idx + 1, p.name, p.score, p.answers.filter((a) => a && a.correct).length];
    r.questions.forEach((q, i) => {
      const a = p.answers[i];
      if (!a || a.choice === null || a.choice === undefined) return cells.push('—');
      cells.push(`${q.type === 'type' ? a.choice : (q.options[a.choice] || '')}${a.correct === true ? ' ✔' : a.correct === false ? ' ✘' : ''}`);
    });
    return cells;
  });
  const csv = '﻿' + [head].concat(rows).map((row) => row.map(csvCell).join(',')).join('\r\n');
  const fname = (r.title || 'report').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'report';
  res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${fname}.csv"`, 'Cache-Control': 'no-store' });
  res.end(csv);
});

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */
async function handleApi(req, res) {
  const url = new URL(req.url, 'http://x');
  let pathname = url.pathname;
  // On Vercel every /api/... call is routed to one function; the original path comes back in ?__path=
  if (url.searchParams.has('__path')) { pathname = '/api/' + url.searchParams.get('__path'); url.searchParams.delete('__path'); }
  try { pathname = decodeURIComponent(pathname); } catch (e) { return fail(res, 400, 'Bad address.'); }
  pathname = pathname.replace(/\/+$/, '');
  for (const r of routes) {
    if (r.method !== req.method) continue;
    const m = r.re.exec(pathname);
    if (!m) continue;
    const ctx = { params: m.groups || {}, query: url.searchParams, user: null, main: null, body: {} };
    try {
      if (req.method === 'POST' || req.method === 'PUT') {
        try { ctx.body = await readBody(req); } catch (e) { return fail(res, 400, 'Could not read that request.'); }
        if (!ctx.body || typeof ctx.body !== 'object') ctx.body = {};
      }
      if (!r.light) { ctx.main = await loadMain(); ctx.user = await currentUser(req, ctx.main); }
      await r.fn(req, res, ctx);
    } catch (e) {
      console.error(e);
      if (!res.headersSent) fail(res, 500, 'Something went wrong on our side. ' + (e && e.message ? '(' + e.message.slice(0, 160) + ')' : ''));
    }
    return;
  }
  fail(res, 404, 'Not found.');
}

/* ------------------------------------------------------------------ */
/* Starter quizzes                                                     */
/* ------------------------------------------------------------------ */
async function seed() {
  const mc = (text, options, correct, time = 20, extra = {}) => Object.assign({ type: 'quiz', text, options, correct: [correct], time, points: 1 }, extra);
  const tf = (text, isTrue, time = 10) => ({ type: 'truefalse', text, correct: [isTrue ? 0 : 1], time, points: 1 });
  const ty = (text, answers, time = 30) => ({ type: 'type', text, answers, time, points: 1 });
  const starters = [
    {
      title: 'Scouting Basics', emoji: '⚜️', color: '#1f7a4d', category: 'Scouting', description: 'Knots, history and camp skills every scout should know.',
      questions: [
        mc('Who founded the Scout movement?', ['Robert Baden-Powell', 'Thomas Edison', 'Ernest Thompson Seton', 'Winston Churchill'], 0),
        mc('Where was the first experimental Scout camp held in 1907?', ['Brownsea Island', 'Gilwell Park', 'Isle of Wight', 'Cardiff'], 0),
        ty('What is the Scout motto?', ['Be Prepared', 'Be Prepared!']),
        mc('Which knot joins two ropes of the same thickness?', ['Reef knot', 'Bowline', 'Clove hitch', 'Sheet bend'], 0),
        tf('A bowline makes a loop that does not slip.', true),
        mc('How many fingers are raised in the Scout sign?', ['Two', 'Three', 'Four', 'Five'], 1, 15),
        mc('Which symbol is used in the World Scout emblem?', ['Fleur-de-lis', 'Star', 'Oak leaf', 'Compass rose'], 0),
        mc('In which city was the first World Scout Jamboree held in 1920?', ['London', 'Paris', 'Rome', 'Copenhagen'], 0),
        tf('The red end of a compass needle usually points south.', false),
        { type: 'poll', text: 'Which camp activity do you enjoy most?', options: ['Hiking', 'Campfire', 'Cooking', 'Pioneering'], time: 20 },
      ],
    },
    {
      title: 'World Geography', emoji: '🌍', color: '#1c6fb8', category: 'Geography', description: 'Capitals, continents and natural wonders.',
      questions: [
        mc('What is the capital of Lebanon?', ['Beirut', 'Tripoli', 'Sidon', 'Byblos'], 0),
        mc('Which is the largest ocean on Earth?', ['Atlantic', 'Indian', 'Pacific', 'Arctic'], 2),
        mc('Which river flows through Cairo?', ['Tigris', 'Nile', 'Euphrates', 'Jordan'], 1),
        mc('What is the highest mountain above sea level?', ['K2', 'Mont Blanc', 'Kilimanjaro', 'Mount Everest'], 3),
        tf('Australia is both a country and a continent.', true),
        ty('What is the capital city of Japan?', ['Tokyo']),
        mc('On which continent is the Sahara Desert?', ['Asia', 'Africa', 'Australia', 'South America'], 1),
        mc('Which country has the most people living in it?', ['United States', 'India', 'Russia', 'Brazil'], 1),
      ],
    },
    {
      title: 'Science Quick Fire', emoji: '🔬', color: '#7a3cc9', category: 'Science', description: 'Fast questions about planets, the body and everyday science.',
      questions: [
        mc('Which planet is known as the Red Planet?', ['Venus', 'Mars', 'Jupiter', 'Mercury'], 1, 15),
        mc('What gas do plants take in from the air to make food?', ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Helium'], 2),
        ty('What is the chemical formula for water?', ['H2O']),
        tf('Sound travels faster than light.', false),
        mc('What is the largest planet in our solar system?', ['Saturn', 'Earth', 'Jupiter', 'Neptune'], 2, 15),
        mc('At sea level, water boils at…', ['50 °C', '90 °C', '100 °C', '120 °C'], 2, 15, { points: 2 }),
        mc('How many lungs does a human have?', ['One', 'Two', 'Three', 'Four'], 1, 10),
        tf('The Sun is a star.', true),
      ],
    },
  ];
  for (const s of starters) {
    const q = Object.assign({ id: uid(8), ownerId: 'system', createdAt: Date.now(), updatedAt: Date.now(), plays: 0 }, cleanQuiz(Object.assign({ visibility: 'public' }, s)));
    await store.put('q:' + q.id, q);
  }
}

// Party games (Odd one out, Mafia)
require('./party')({ route, store, send, fail, str, uid, color });

module.exports = { handleApi, store };
