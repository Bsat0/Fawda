'use strict';
/*
 * QuizSpark — live quiz game server.
 * Plain Node.js, no dependencies. Data is kept in data/db.json.
 * Live games use Server-Sent Events (host + players) and JSON POSTs.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 4210;
const PUB = path.join(__dirname, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const CATEGORIES = ['General', 'Scouting', 'Science', 'Geography', 'History', 'Math', 'Language', 'Religion', 'Sports', 'Arts', 'Technology', 'Fun'];
const TIMES = [5, 10, 15, 20, 30, 45, 60, 90, 120];
const INTRO_MS = 3500;          // "get ready" screen before answers open
const SESSION_DAYS = 30;

/* ------------------------------------------------------------------ */
/* Storage                                                             */
/* ------------------------------------------------------------------ */
let db = { users: [], sessions: {}, quizzes: [], reports: [], challenges: [], history: [], invites: [] };

function loadDb() {
  try {
    const saved = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    db = Object.assign(db, saved);
  } catch (e) { /* first run */ }
  // Accounts made before owners existed: the earliest becomes the owner, the rest hosts.
  if (db.users.length && !db.users.some((u) => u.role === 'owner')) {
    const first = db.users.slice().sort((a, b) => a.createdAt - b.createdAt)[0];
    db.users.forEach((u) => { u.role = u === first ? 'owner' : (u.role || 'host'); });
    save();
  }
  if (!db.invites) db.invites = [];
  seed();
}

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 250);
}
function saveNow() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, DB_FILE);
}

const uid = (n = 9) => crypto.randomBytes(n).toString('base64url');
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const safeUrl = (v) => {
  const s = str(v, 600);
  return /^https:\/\/[^\s"'<>]+$/i.test(s) ? s : '';
};

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */
function hashPw(pw, salt) { return crypto.scryptSync(pw, salt, 64).toString('hex'); }

function publicUser(u) {
  return u && { id: u.id, username: u.username, displayName: u.displayName, avatar: u.avatar, createdAt: u.createdAt, isOwner: u.role === 'owner' };
}

function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

function currentUser(req) {
  const tok = parseCookies(req).qs_session;
  if (!tok) return null;
  const s = db.sessions[tok];
  if (!s) return null;
  if (Date.now() - s.created > SESSION_DAYS * 864e5) { delete db.sessions[tok]; save(); return null; }
  const u = db.users.find((x) => x.id === s.userId);
  return u && !u.disabled ? u : null;
}

function startSession(res, user) {
  const tok = uid(24);
  db.sessions[tok] = { userId: user.id, created: Date.now() };
  save();
  res.setHeader('Set-Cookie', `qs_session=${tok}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`);
}

const loginTries = new Map(); // ip -> {count, until}
function tooManyTries(ip) {
  const t = loginTries.get(ip);
  return t && t.count >= 8 && Date.now() < t.until;
}
function noteFailedTry(ip) {
  const t = loginTries.get(ip) || { count: 0, until: 0 };
  t.count += 1; t.until = Date.now() + 10 * 60e3;
  loginTries.set(ip, t);
}

/* ------------------------------------------------------------------ */
/* Quizzes                                                             */
/* ------------------------------------------------------------------ */
function cleanQuestion(x) {
  x = x || {};
  const type = ['quiz', 'truefalse', 'type', 'poll'].includes(x.type) ? x.type : 'quiz';
  const out = {
    id: typeof x.id === 'string' && x.id ? x.id.slice(0, 24) : uid(6),
    type,
    text: str(x.text, 300),
    image: safeUrl(x.image),
    time: TIMES.includes(Number(x.time)) ? Number(x.time) : 20,
    points: [0, 1, 2].includes(Number(x.points)) ? Number(x.points) : 1,
  };
  if (type === 'truefalse') {
    out.options = ['True', 'False'];
    out.correct = [Array.isArray(x.correct) && Number(x.correct[0]) === 1 ? 1 : 0];
  } else if (type === 'type') {
    out.answers = (Array.isArray(x.answers) ? x.answers : []).map((a) => str(a, 80)).filter(Boolean).slice(0, 10);
  } else {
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
    title: str(input.title, 120) || 'Untitled quiz',
    description: str(input.description, 500),
    category: CATEGORIES.includes(input.category) ? input.category : 'General',
    emoji: str(input.emoji, 8) || '🎯',
    color: /^#[0-9a-f]{6}$/i.test(input.color || '') ? input.color : '#5b4bdb',
    visibility: input.visibility === 'public' ? 'public' : 'private',
    questions: (Array.isArray(input.questions) ? input.questions : []).slice(0, 100).map(cleanQuestion),
  };
}

/** Problems that stop a quiz from being played. */
function quizProblems(quiz) {
  const probs = [];
  if (!quiz.questions.length) probs.push('Add at least one question.');
  quiz.questions.forEach((q, i) => {
    const n = `Question ${i + 1}`;
    if (!q.text) probs.push(`${n} has no question text.`);
    if (q.type === 'quiz' || q.type === 'poll') {
      const filled = q.options.filter((o) => o);
      if (filled.length < 2) probs.push(`${n} needs at least two answers.`);
      if (q.type === 'quiz' && !q.correct.some((c) => q.options[c])) probs.push(`${n} needs a correct answer marked.`);
    }
    if (q.type === 'type' && !q.answers.length) probs.push(`${n} needs at least one accepted answer.`);
  });
  return probs;
}

/** A playable copy: blank answers removed, correct indexes remapped. */
function playable(quiz) {
  return quiz.questions.filter((q) => q.text).map((q) => {
    const c = JSON.parse(JSON.stringify(q));
    if (c.type === 'quiz' || c.type === 'poll') {
      const keep = [];
      c.options.forEach((o, i) => { if (o) keep.push(i); });
      c.correct = (c.correct || []).filter((i) => keep.includes(i)).map((i) => keep.indexOf(i));
      c.options = keep.map((i) => c.options[i]);
    }
    return c;
  });
}

function quizSummary(q, viewer) {
  const owner = db.users.find((u) => u.id === q.ownerId);
  return {
    id: q.id, title: q.title, description: q.description, category: q.category, emoji: q.emoji, color: q.color,
    visibility: q.visibility, questionCount: q.questions.length, plays: q.plays || 0,
    owner: owner ? owner.displayName : 'QuizSpark', mine: !!viewer && viewer.id === q.ownerId,
    starter: q.ownerId === 'system', updatedAt: q.updatedAt, createdAt: q.createdAt,
  };
}

const canView = (q, user) => q.visibility === 'public' || (user && q.ownerId === user.id);

/* ------------------------------------------------------------------ */
/* Answer checking + scoring                                           */
/* ------------------------------------------------------------------ */
function norm(s) {
  return String(s || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^(the|a|an) /, '');
}
function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}
/** Typed answers forgive small spelling mistakes. */
function typedMatches(given, accepted) {
  const g = norm(given);
  if (!g) return false;
  return accepted.some((a) => {
    const t = norm(a);
    if (g === t) return true;
    const allowed = t.length <= 3 ? 0 : t.length <= 6 ? 1 : 2;
    return levenshtein(g, t) <= allowed;
  });
}

function judge(q, choice, elapsedMs, streakBefore) {
  if (q.type === 'poll') return { correct: null, points: 0, bonus: 0, streak: streakBefore };
  let correct = false;
  if (q.type === 'type') correct = typeof choice === 'string' && typedMatches(choice, q.answers);
  else correct = Number.isInteger(choice) && q.correct.includes(choice);
  if (!correct) return { correct: false, points: 0, bonus: 0, streak: 0 };
  const streak = streakBefore + 1;
  if (!q.points) return { correct: true, points: 0, bonus: 0, streak };
  const frac = Math.min(1, Math.max(0, elapsedMs / (q.time * 1000)));
  const points = Math.round(1000 * q.points * (1 - frac / 2));
  const bonus = streak >= 2 ? Math.min(500, (streak - 1) * 100) : 0;
  return { correct: true, points, bonus, streak };
}

function questionForPlayers(q, reveal) {
  const out = { type: q.type, text: q.text, image: q.image, time: q.time, points: q.points };
  if (q.options) out.options = q.options;
  if (reveal) {
    if (q.correct) out.correct = q.correct;
    if (q.answers) out.answers = q.answers;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* History (each signed-in player's results)                           */
/* ------------------------------------------------------------------ */
function addHistory(entry) {
  if (!entry.userId) return;
  db.history.push(Object.assign({ id: uid(6), at: Date.now() }, entry));
  if (db.history.length > 20000) db.history.splice(0, db.history.length - 20000);
}

/* ------------------------------------------------------------------ */
/* Live games                                                          */
/* ------------------------------------------------------------------ */
const games = new Map();

function newPin() {
  let p;
  do { p = String(100000 + crypto.randomInt(900000)); } while (games.has(p));
  return p;
}

function activePlayers(g) { return [...g.players.values()]; }

function ranked(g) {
  const list = activePlayers(g).sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt);
  list.forEach((p, i) => { p.rank = i + 1; });
  return list;
}

function counts(g, q) {
  if (!q.options) return null;
  const c = q.options.map(() => 0);
  for (const a of g.answers.values()) if (Number.isInteger(a.choice) && a.choice < c.length) c[a.choice]++;
  return c;
}

function typedSummary(g) {
  const tally = {};
  for (const a of g.answers.values()) {
    if (typeof a.choice !== 'string') continue;
    const k = a.choice.trim().slice(0, 40);
    if (!k) continue;
    tally[k] = tally[k] || { text: k, n: 0, correct: a.correct };
    tally[k].n++;
  }
  return Object.values(tally).sort((x, y) => y.n - x.n).slice(0, 8);
}

function hostView(g) {
  const q = g.quiz.questions[g.qIndex];
  const reveal = ['reveal', 'leaderboard', 'ended'].includes(g.state);
  const list = ranked(g);
  const v = {
    role: 'host', pin: g.pin, state: g.state, title: g.quiz.title, emoji: g.quiz.emoji,
    total: g.quiz.questions.length, qIndex: g.qIndex, serverNow: Date.now(), phaseEnds: g.phaseEnds,
    locked: g.locked, settings: g.settings, playerCount: list.length,
    answeredCount: g.answers ? g.answers.size : 0, reportId: g.reportId || null,
  };
  if (g.state === 'lobby') v.players = list.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, color: p.color, connected: p.connected }));
  if (q && g.state !== 'lobby') v.question = questionForPlayers(q, reveal && g.state === 'reveal');
  if (g.state === 'reveal') {
    v.counts = counts(g, q);
    if (q.type === 'type') v.typed = typedSummary(g);
    v.correctCount = [...g.answers.values()].filter((a) => a.correct).length;
  }
  if (g.state === 'leaderboard' || g.state === 'ended') {
    const last = (p) => { const a = p.answers[g.qIndex]; return a ? (a.points || 0) + (a.bonus || 0) : 0; };
    v.leaderboard = list.slice(0, g.state === 'ended' ? 300 : 10).map((p) => ({
      id: p.id, name: p.name, avatar: p.avatar, color: p.color, score: p.score, rank: p.rank,
      moved: p.prevRank ? p.prevRank - p.rank : 0, streak: p.streak, gained: last(p),
      correct: p.answers.filter((a) => a && a.correct).length,
    }));
  }
  if (g.state === 'ended') {
    v.stats = {
      players: list.length,
      accuracy: accuracy(g),
    };
  }
  return v;
}

function accuracy(g) {
  let right = 0, total = 0;
  g.quiz.questions.forEach((q, i) => {
    if (q.type === 'poll' || i > g.qIndex) return;
    for (const p of g.players.values()) { total++; if (p.answers[i] && p.answers[i].correct) right++; }
  });
  return total ? Math.round((right / total) * 100) : 0;
}

function playerView(g, p) {
  const q = g.quiz.questions[g.qIndex];
  const v = {
    role: 'player', pin: g.pin, state: g.state, title: g.quiz.title, emoji: g.quiz.emoji,
    total: g.quiz.questions.length, qIndex: g.qIndex, serverNow: Date.now(), phaseEnds: g.phaseEnds,
    playerCount: g.players.size, showOnDevices: g.settings.showOnDevices,
    me: { id: p.id, name: p.name, avatar: p.avatar, color: p.color, score: p.score, rank: p.rank || null, streak: p.streak },
  };
  if (q && g.state !== 'lobby') {
    v.question = questionForPlayers(q, g.state === 'reveal');
    const a = g.answers.get(p.id);
    v.answered = !!a;
    if (a) v.myChoice = a.choice;
    if (g.state === 'reveal' || g.state === 'leaderboard') {
      const r = p.answers[g.qIndex];
      v.result = r ? { correct: r.correct, points: r.points, bonus: r.bonus, choice: r.choice } : null;
      v.moved = p.prevRank ? p.prevRank - p.rank : 0;
      const list = ranked(g);
      const ahead = list[p.rank - 2];
      v.behind = ahead ? { name: ahead.name, gap: ahead.score - p.score } : null;
    }
  }
  if (g.state === 'ended') {
    v.standings = ranked(g).slice(0, 300).map((x) => ({ id: x.id, name: x.name, avatar: x.avatar, color: x.color, score: x.score, rank: x.rank }));
    v.podium = v.standings.slice(0, 3);
    v.myCorrect = p.answers.filter((a) => a && a.correct).length;
    v.gradable = g.quiz.questions.slice(0, g.qIndex + 1).filter((q2) => q2.type !== 'poll').length;
  }
  return v;
}

function writeEvent(res, data) {
  try { res.write(`data: ${JSON.stringify(data)}\n\n`); } catch (e) { /* closed */ }
}

function broadcast(g) {
  g.lastActivity = Date.now();
  if (g.state !== 'lobby') ranked(g);
  for (const c of g.clients) {
    if (c.role === 'host') writeEvent(c.res, hostView(g));
    else {
      const p = g.players.get(c.playerId);
      if (p) writeEvent(c.res, playerView(g, p));
    }
  }
}

function startQuestion(g) {
  clearTimeout(g.timer);
  g.state = 'intro';
  g.answers = new Map();
  g.phaseEnds = Date.now() + INTRO_MS;
  broadcast(g);
  g.timer = setTimeout(() => openAnswers(g), INTRO_MS);
}

function openAnswers(g) {
  clearTimeout(g.timer);
  const q = g.quiz.questions[g.qIndex];
  g.state = 'question';
  g.qStart = Date.now();
  g.phaseEnds = g.qStart + q.time * 1000;
  broadcast(g);
  g.timer = setTimeout(() => reveal(g), q.time * 1000 + 400);
}

function reveal(g) {
  clearTimeout(g.timer);
  if (g.state !== 'question') return;
  for (const p of g.players.values()) {
    p.prevRank = p.rank;
    if (!g.answers.has(p.id)) {
      p.streak = 0;
      p.answers[g.qIndex] = { choice: null, correct: false, points: 0, bonus: 0, ms: null };
    }
  }
  g.state = 'reveal';
  g.phaseEnds = null;
  broadcast(g);
}

function finishGame(g) {
  clearTimeout(g.timer);
  g.state = 'ended';
  g.phaseEnds = null;
  if (!g.reportId) {
    const list = ranked(g);
    const played = g.qIndex + 1;
    const questions = g.quiz.questions.slice(0, Math.max(0, played));
    const report = {
      id: uid(8), kind: 'live', quizId: g.quizId, title: g.quiz.title, emoji: g.quiz.emoji,
      ownerId: g.hostId, startedAt: g.created, endedAt: Date.now(), questions,
      players: list.map((p) => ({
        name: p.name, avatar: p.avatar, color: p.color, userId: p.userId || null, score: p.score, rank: p.rank,
        answers: questions.map((_, i) => p.answers[i] || null),
      })),
    };
    if (questions.length) {
      db.reports.push(report);
      g.reportId = report.id;
      const gradable = questions.filter((q) => q.type !== 'poll').length;
      for (const p of list) {
        addHistory({
          userId: p.userId, kind: 'live', title: g.quiz.title, emoji: g.quiz.emoji, score: p.score, rank: p.rank,
          players: list.length, correct: p.answers.filter((a) => a && a.correct).length, gradable,
        });
      }
      save();
    }
  }
  broadcast(g);
}

function hostAction(g, action, body) {
  switch (action) {
    case 'start':
      if (g.state !== 'lobby') return 'The game has already started.';
      if (!g.players.size) return 'Wait for at least one player to join.';
      g.qIndex = 0; g.started = Date.now();
      const q = db.quizzes.find((x) => x.id === g.quizId);
      if (q) { q.plays = (q.plays || 0) + 1; save(); }
      startQuestion(g); return null;
    case 'next':
      if (g.state === 'intro') { openAnswers(g); return null; }
      if (g.state === 'question') { reveal(g); return null; }
      if (g.state === 'reveal') {
        if (g.qIndex >= g.quiz.questions.length - 1) { finishGame(g); return null; }
        g.state = 'leaderboard'; broadcast(g); return null;
      }
      if (g.state === 'leaderboard') { g.qIndex++; startQuestion(g); return null; }
      return 'Nothing to move on to.';
    case 'end':
      if (g.state === 'lobby') { closeGame(g, 'The host closed the game.'); return null; }
      if (g.state === 'question') reveal(g);
      finishGame(g); return null;
    case 'lock': g.locked = !!body.locked; broadcast(g); return null;
    case 'kick': {
      const p = g.players.get(body.playerId);
      if (!p) return 'Player not found.';
      g.players.delete(p.id);
      for (const c of g.clients) if (c.playerId === p.id) { writeEvent(c.res, { role: 'player', state: 'kicked' }); }
      broadcast(g); return null;
    }
    case 'settings':
      if (typeof body.showOnDevices === 'boolean') g.settings.showOnDevices = body.showOnDevices;
      broadcast(g); return null;
    default: return 'Unknown action.';
  }
}

function closeGame(g, why) {
  clearTimeout(g.timer);
  for (const c of g.clients) { writeEvent(c.res, { role: c.role, state: 'closed', message: why }); try { c.res.end(); } catch (e) { /* */ } }
  games.delete(g.pin);
}

/* ------------------------------------------------------------------ */
/* Self-paced attempts (challenges + practice)                         */
/* ------------------------------------------------------------------ */
const attempts = new Map();

function finishAttempt(a) {
  a.done = true;
  const gradable = a.questions.filter((q) => q.type !== 'poll').length;
  const correct = a.answers.filter((x) => x && x.correct).length;
  let rank = null, players = null;
  if (a.challengeCode) {
    const ch = db.challenges.find((c) => c.code === a.challengeCode);
    const rep = ch && db.reports.find((r) => r.id === ch.reportId);
    if (rep) {
      rep.players.push({ name: a.name, avatar: a.avatar, color: a.color, userId: a.userId || null, score: a.score, answers: a.answers, at: Date.now() });
      rep.endedAt = Date.now();
      const board = challengeBoard(rep);
      const me = board.find((p) => p.name.toLowerCase() === a.name.toLowerCase());
      rank = me ? me.rank : null; players = board.length;
    }
  }
  addHistory({
    userId: a.userId, kind: a.challengeCode ? 'challenge' : 'practice', title: a.title, emoji: a.emoji,
    score: a.score, rank, players, correct, gradable,
  });
  save();
  return { score: a.score, correct, gradable, rank, players };
}

/** Best attempt per player name. */
function challengeBoard(rep) {
  const best = new Map();
  for (const p of rep.players) {
    const k = p.name.toLowerCase();
    if (!best.has(k) || best.get(k).score < p.score) best.set(k, p);
  }
  return [...best.values()].sort((a, b) => b.score - a.score)
    .map((p, i) => ({ name: p.name, avatar: p.avatar, color: p.color, score: p.score, rank: i + 1, correct: p.answers.filter((x) => x && x.correct).length }));
}

function newChallengeCode() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c;
  do { c = Array.from({ length: 6 }, () => abc[crypto.randomInt(abc.length)]).join(''); }
  while (db.challenges.some((x) => x.code === c));
  return c;
}

/* ------------------------------------------------------------------ */
/* HTTP helpers                                                        */
/* ------------------------------------------------------------------ */
function send(res, status, obj, headers) {
  const body = JSON.stringify(obj);
  res.writeHead(status, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, headers || {}));
  res.end(body);
}
const fail = (res, status, error) => send(res, status, { error });

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 1e6) { reject(new Error('too big')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (e) { reject(new Error('bad json')); }
    });
    req.on('error', reject);
  });
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
};

function serveStatic(req, res, pathname) {
  let p = pathname;
  if (p === '/') p = '/index.html';
  if (!path.extname(p)) p += '.html';
  const file = path.join(PUB, path.normalize(p));
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) {
      fs.readFile(path.join(PUB, '404.html'), (e2, d2) => {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(e2 ? 'Not found' : d2);
      });
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    res.end(data);
  });
}

function csvCell(v) {
  const s = v == null ? '' : String(v);
  const safe = /^[=+\-@]/.test(s) ? "'" + s : s; // stop spreadsheet formula injection
  return /[",\n]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe;
}

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */
const routes = [];
const route = (method, pattern, fn) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn });

/* --- accounts --- */
route('POST', '/api/auth/register', async (req, res, ctx) => {
  const b = ctx.body;
  // The first account is the owner. After that, only people with an invite link can sign up.
  const invite = db.users.length ? db.invites.find((i) => i.code === String(b.invite || '') && !i.usedBy && !i.revoked) : null;
  if (db.users.length && !invite) return fail(res, 403, 'You need an invite link from the owner to create a host account.');
  const username = str(b.username, 24).toLowerCase();
  const password = typeof b.password === 'string' ? b.password : '';
  const displayName = str(b.displayName, 40) || username;
  if (!/^[a-z0-9_.]{3,24}$/.test(username)) return fail(res, 400, 'Usernames use 3–24 letters, numbers, dots or underscores.');
  if (password.length < 6) return fail(res, 400, 'Passwords need at least 6 characters.');
  if (db.users.some((u) => u.username === username)) return fail(res, 409, 'That username is taken. Try another one.');
  const salt = uid(12);
  const user = { id: uid(8), username, displayName, avatar: str(b.avatar, 8) || '🦊', salt, hash: hashPw(password, salt), createdAt: Date.now(), role: db.users.length ? 'host' : 'owner' };
  db.users.push(user);
  if (invite) { invite.usedBy = user.id; invite.usedAt = Date.now(); }
  startSession(res, user);
  send(res, 201, { user: publicUser(user) });
});

route('POST', '/api/auth/login', async (req, res, ctx) => {
  const ip = req.socket.remoteAddress;
  if (tooManyTries(ip)) return fail(res, 429, 'Too many tries. Wait 10 minutes and try again.');
  const username = str(ctx.body.username, 24).toLowerCase();
  const password = typeof ctx.body.password === 'string' ? ctx.body.password : '';
  const user = db.users.find((u) => u.username === username);
  const ok = user && crypto.timingSafeEqual(Buffer.from(hashPw(password, user.salt), 'hex'), Buffer.from(user.hash, 'hex'));
  if (!ok) { noteFailedTry(ip); return fail(res, 401, 'Wrong username or password.'); }
  if (user.disabled) return fail(res, 403, 'The owner has turned off this account.');
  loginTries.delete(ip);
  startSession(res, user);
  send(res, 200, { user: publicUser(user) });
});

route('POST', '/api/auth/logout', async (req, res) => {
  const tok = parseCookies(req).qs_session;
  if (tok) { delete db.sessions[tok]; save(); }
  send(res, 200, { ok: true }, { 'Set-Cookie': 'qs_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' });
});

route('GET', '/api/me', async (req, res, ctx) => send(res, 200, { user: publicUser(ctx.user), setupNeeded: db.users.length === 0, categories: CATEGORIES, times: TIMES }));

route('PUT', '/api/me', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in.');
  const d = str(ctx.body.displayName, 40); if (d) ctx.user.displayName = d;
  const a = str(ctx.body.avatar, 8); if (a) ctx.user.avatar = a;
  if (ctx.body.newPassword) {
    if (String(ctx.body.newPassword).length < 6) return fail(res, 400, 'Passwords need at least 6 characters.');
    const cur = typeof ctx.body.currentPassword === 'string' ? ctx.body.currentPassword : '';
    if (hashPw(cur, ctx.user.salt) !== ctx.user.hash) return fail(res, 400, 'Your current password is not right.');
    ctx.user.salt = uid(12); ctx.user.hash = hashPw(String(ctx.body.newPassword), ctx.user.salt);
  }
  save();
  send(res, 200, { user: publicUser(ctx.user) });
});

/* --- host invites (owner only) --- */
const isOwner = (u) => !!u && u.role === 'owner';
route('GET', '/api/invites', async (req, res, ctx) => {
  if (!isOwner(ctx.user)) return fail(res, 403, 'Only the owner can manage hosts.');
  const hosts = db.users.filter((u) => u.id !== ctx.user.id).map((u) => ({
    id: u.id, username: u.username, displayName: u.displayName, avatar: u.avatar, createdAt: u.createdAt,
    quizzes: db.quizzes.filter((q) => q.ownerId === u.id).length, disabled: !!u.disabled,
  }));
  const invites = db.invites.filter((i) => !i.usedBy && !i.revoked).map((i) => ({ code: i.code, note: i.note, createdAt: i.createdAt }));
  send(res, 200, { hosts, invites });
});
route('POST', '/api/invites', async (req, res, ctx) => {
  if (!isOwner(ctx.user)) return fail(res, 403, 'Only the owner can invite hosts.');
  const inv = { code: uid(9), note: str(ctx.body.note, 60), createdBy: ctx.user.id, createdAt: Date.now(), usedBy: null };
  db.invites.push(inv); save();
  send(res, 201, { invite: { code: inv.code, note: inv.note } });
});
route('DELETE', '/api/invites/:code', async (req, res, ctx) => {
  if (!isOwner(ctx.user)) return fail(res, 403, 'Only the owner can manage hosts.');
  const inv = db.invites.find((i) => i.code === ctx.params.code);
  if (inv) { inv.revoked = true; save(); }
  send(res, 200, { ok: true });
});
route('GET', '/api/invites/:code/check', async (req, res, ctx) => {
  const inv = db.invites.find((i) => i.code === ctx.params.code && !i.usedBy && !i.revoked);
  send(res, 200, { valid: !!inv });
});
route('POST', '/api/hosts/:id/access', async (req, res, ctx) => {
  if (!isOwner(ctx.user)) return fail(res, 403, 'Only the owner can manage hosts.');
  const u = db.users.find((x) => x.id === ctx.params.id && x.role !== 'owner');
  if (!u) return fail(res, 404, 'Host not found.');
  u.disabled = !!ctx.body.disabled;
  if (u.disabled) for (const [tok, sess] of Object.entries(db.sessions)) if (sess.userId === u.id) delete db.sessions[tok];
  save(); send(res, 200, { ok: true });
});

/* --- dashboard --- */
route('GET', '/api/dashboard', async (req, res, ctx) => {
  const u = ctx.user; if (!u) return fail(res, 401, 'Please log in.');
  const myQuizzes = db.quizzes.filter((q) => q.ownerId === u.id);
  const myReports = db.reports.filter((r) => r.ownerId === u.id);
  const hist = db.history.filter((h) => h.userId === u.id);
  const gradable = hist.reduce((s, h) => s + (h.gradable || 0), 0);
  const right = hist.reduce((s, h) => s + (h.correct || 0), 0);
  send(res, 200, {
    creator: {
      quizzes: myQuizzes.length,
      questions: myQuizzes.reduce((s, q) => s + q.questions.length, 0),
      games: myReports.filter((r) => r.kind === 'live').length,
      challenges: db.challenges.filter((c) => c.ownerId === u.id).length,
      playersReached: myReports.reduce((s, r) => s + r.players.length, 0),
    },
    player: {
      played: hist.length,
      wins: hist.filter((h) => h.rank === 1 && h.players > 1).length,
      points: hist.reduce((s, h) => s + (h.score || 0), 0),
      accuracy: gradable ? Math.round((right / gradable) * 100) : null,
    },
    history: hist.slice(-50).reverse(),
  });
});

/* --- quizzes --- */
route('GET', '/api/quizzes/mine', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in.');
  const list = db.quizzes.filter((q) => q.ownerId === ctx.user.id).sort((a, b) => b.updatedAt - a.updatedAt);
  send(res, 200, { quizzes: list.map((q) => Object.assign(quizSummary(q, ctx.user), { problems: quizProblems(q).length })) });
});

route('GET', '/api/quizzes/public', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in.');
  const term = norm(ctx.query.get('q') || '');
  const cat = ctx.query.get('category') || '';
  let list = db.quizzes.filter((q) => q.visibility === 'public' && q.questions.length && !quizProblems(q).length);
  if (cat) list = list.filter((q) => q.category === cat);
  if (term) list = list.filter((q) => norm(q.title + ' ' + q.description + ' ' + q.category).includes(term));
  list.sort((a, b) => (b.plays || 0) - (a.plays || 0) || b.updatedAt - a.updatedAt);
  send(res, 200, { quizzes: list.slice(0, 120).map((q) => quizSummary(q, ctx.user)) });
});

route('GET', '/api/quizzes/:id', async (req, res, ctx) => {
  const q = db.quizzes.find((x) => x.id === ctx.params.id);
  if (!q || !canView(q, ctx.user)) return fail(res, 404, 'Quiz not found.');
  const mine = ctx.user && q.ownerId === ctx.user.id;
  const out = Object.assign(quizSummary(q, ctx.user), { problems: quizProblems(q) });
  // Only the owner sees the answers in the full question list.
  out.questions = mine ? q.questions : q.questions.map((x) => ({ type: x.type, text: x.text, time: x.time }));
  send(res, 200, { quiz: out });
});

route('POST', '/api/quizzes', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in to create quizzes.');
  if (db.quizzes.filter((q) => q.ownerId === ctx.user.id).length >= 500) return fail(res, 400, 'You have reached the quiz limit.');
  const q = Object.assign({ id: uid(8), ownerId: ctx.user.id, createdAt: Date.now(), updatedAt: Date.now(), plays: 0 }, cleanQuiz(ctx.body));
  db.quizzes.push(q); save();
  send(res, 201, { quiz: Object.assign(quizSummary(q, ctx.user), { questions: q.questions, problems: quizProblems(q) }) });
});

route('PUT', '/api/quizzes/:id', async (req, res, ctx) => {
  const q = db.quizzes.find((x) => x.id === ctx.params.id);
  if (!ctx.user || !q || q.ownerId !== ctx.user.id) return fail(res, 404, 'Quiz not found.');
  Object.assign(q, cleanQuiz(ctx.body), { updatedAt: Date.now() });
  save();
  send(res, 200, { quiz: Object.assign(quizSummary(q, ctx.user), { questions: q.questions, problems: quizProblems(q) }) });
});

route('DELETE', '/api/quizzes/:id', async (req, res, ctx) => {
  const i = db.quizzes.findIndex((x) => x.id === ctx.params.id);
  if (!ctx.user || i < 0 || db.quizzes[i].ownerId !== ctx.user.id) return fail(res, 404, 'Quiz not found.');
  db.quizzes.splice(i, 1); save();
  send(res, 200, { ok: true });
});

route('POST', '/api/quizzes/:id/duplicate', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in to copy quizzes.');
  const src = db.quizzes.find((x) => x.id === ctx.params.id);
  if (!src || !canView(src, ctx.user)) return fail(res, 404, 'Quiz not found.');
  const copy = JSON.parse(JSON.stringify(src));
  Object.assign(copy, {
    id: uid(8), ownerId: ctx.user.id, createdAt: Date.now(), updatedAt: Date.now(), plays: 0, visibility: 'private',
    title: (src.ownerId === ctx.user.id ? 'Copy of ' : '') + src.title,
  });
  db.quizzes.push(copy); save();
  send(res, 201, { quiz: quizSummary(copy, ctx.user) });
});

/* --- live games --- */
route('POST', '/api/games', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in to host a game.');
  const quiz = db.quizzes.find((x) => x.id === ctx.body.quizId);
  if (!quiz || !canView(quiz, ctx.user)) return fail(res, 404, 'Quiz not found.');
  const probs = quizProblems(quiz);
  if (probs.length) return fail(res, 400, 'This quiz is not ready yet: ' + probs[0]);
  const g = {
    pin: newPin(), hostKey: uid(16), hostId: ctx.user.id, quizId: quiz.id,
    quiz: { title: quiz.title, emoji: quiz.emoji, questions: playable(quiz) },
    state: 'lobby', qIndex: -1, players: new Map(), clients: new Set(), answers: new Map(),
    locked: false, settings: { showOnDevices: ctx.body.showOnDevices !== false },
    created: Date.now(), lastActivity: Date.now(), phaseEnds: null,
  };
  games.set(g.pin, g);
  send(res, 201, { pin: g.pin, hostKey: g.hostKey });
});

route('GET', '/api/games/:pin', async (req, res, ctx) => {
  const g = games.get(ctx.params.pin);
  if (!g || g.state === 'ended') return fail(res, 404, 'No game with that PIN. Check the number on the big screen.');
  send(res, 200, { pin: g.pin, title: g.quiz.title, emoji: g.quiz.emoji, state: g.state, locked: g.locked });
});

route('POST', '/api/games/:pin/join', async (req, res, ctx) => {
  const g = games.get(ctx.params.pin);
  if (!g || g.state === 'ended') return fail(res, 404, 'No game with that PIN. Check the number on the big screen.');
  if (g.locked) return fail(res, 403, 'The host has locked this game.');
  if (g.players.size >= 300) return fail(res, 403, 'This game is full.');
  const name = str(ctx.body.name, 20).replace(/\s+/g, ' ');
  if (!name) return fail(res, 400, 'Type a nickname first.');
  if ([...g.players.values()].some((p) => p.name.toLowerCase() === name.toLowerCase())) return fail(res, 409, 'Someone already took that nickname. Pick another.');
  const p = {
    id: uid(6), key: uid(12), name, avatar: str(ctx.body.avatar, 8) || '🙂', color: /^#[0-9a-f]{6}$/i.test(ctx.body.color || '') ? ctx.body.color : '#6d4cff',
    userId: ctx.user ? ctx.user.id : null, score: 0, streak: 0, answers: [], joinedAt: Date.now(), connected: false, rank: null, prevRank: null,
  };
  g.players.set(p.id, p);
  broadcast(g);
  send(res, 201, { playerId: p.id, key: p.key });
});

route('GET', '/api/games/:pin/stream', async (req, res, ctx) => {
  const g = games.get(ctx.params.pin);
  const role = ctx.query.get('role');
  const key = ctx.query.get('key');
  if (!g) return fail(res, 404, 'Game not found.');
  let client;
  if (role === 'host') {
    if (key !== g.hostKey) return fail(res, 403, 'Not the host.');
    client = { role: 'host', res };
  } else {
    const p = g.players.get(ctx.query.get('pid'));
    if (!p || p.key !== key) return fail(res, 403, 'You are not in this game.');
    client = { role: 'player', res, playerId: p.id };
    p.connected = true;
  }
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 2000\n\n');
  g.clients.add(client);
  req.on('close', () => {
    g.clients.delete(client);
    if (client.playerId) {
      const p = g.players.get(client.playerId);
      if (p && ![...g.clients].some((c) => c.playerId === p.id)) { p.connected = false; if (g.state === 'lobby') broadcast(g); }
    }
  });
  if (role !== 'host' && g.state === 'lobby') broadcast(g); else writeEvent(res, role === 'host' ? hostView(g) : playerView(g, g.players.get(client.playerId)));
});

route('POST', '/api/games/:pin/host', async (req, res, ctx) => {
  const g = games.get(ctx.params.pin);
  if (!g || ctx.body.key !== g.hostKey) return fail(res, 403, 'Not the host.');
  const err = hostAction(g, ctx.body.action, ctx.body);
  if (err) return fail(res, 400, err);
  send(res, 200, { ok: true, reportId: g.reportId || null });
});

route('POST', '/api/games/:pin/answer', async (req, res, ctx) => {
  const g = games.get(ctx.params.pin);
  if (!g) return fail(res, 404, 'Game not found.');
  const p = g.players.get(ctx.body.playerId);
  if (!p || p.key !== ctx.body.key) return fail(res, 403, 'You are not in this game.');
  if (g.state !== 'question') return fail(res, 409, 'Too late — time is up.');
  if (g.answers.has(p.id)) return fail(res, 409, 'You already answered.');
  const q = g.quiz.questions[g.qIndex];
  let choice = ctx.body.choice;
  if (q.type === 'type') choice = str(choice, 80);
  else choice = Number.isInteger(choice) && choice >= 0 && choice < q.options.length ? choice : null;
  if (choice === null || choice === '') return fail(res, 400, 'Pick an answer.');
  const ms = Date.now() - g.qStart;
  const r = judge(q, choice, ms, p.streak);
  p.streak = r.streak;
  p.score += r.points + r.bonus;
  p.answers[g.qIndex] = { choice, correct: r.correct, points: r.points, bonus: r.bonus, ms };
  g.answers.set(p.id, { choice, correct: r.correct });
  send(res, 200, { ok: true });
  const waiting = [...g.players.values()].filter((x) => x.connected && !g.answers.has(x.id)).length;
  if (!waiting) { clearTimeout(g.timer); g.timer = setTimeout(() => reveal(g), 700); }
  broadcast(g);
});

/* --- challenges (self-paced, shareable) --- */
route('POST', '/api/challenges', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in to create a challenge.');
  const quiz = db.quizzes.find((x) => x.id === ctx.body.quizId);
  if (!quiz || !canView(quiz, ctx.user)) return fail(res, 404, 'Quiz not found.');
  const probs = quizProblems(quiz);
  if (probs.length) return fail(res, 400, 'This quiz is not ready yet: ' + probs[0]);
  const days = Number(ctx.body.days);
  const rep = {
    id: uid(8), kind: 'challenge', quizId: quiz.id, title: quiz.title, emoji: quiz.emoji, ownerId: ctx.user.id,
    startedAt: Date.now(), endedAt: Date.now(), questions: playable(quiz), players: [],
  };
  const ch = {
    code: newChallengeCode(), quizId: quiz.id, ownerId: ctx.user.id, title: quiz.title, emoji: quiz.emoji,
    description: quiz.description, createdAt: Date.now(), reportId: rep.id, open: true,
    deadline: days > 0 && days <= 60 ? Date.now() + days * 864e5 : null,
  };
  db.reports.push(rep); db.challenges.push(ch); save();
  send(res, 201, { challenge: ch });
});

route('GET', '/api/challenges/mine', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in.');
  const list = db.challenges.filter((c) => c.ownerId === ctx.user.id).sort((a, b) => b.createdAt - a.createdAt).map((c) => {
    const rep = db.reports.find((r) => r.id === c.reportId);
    return Object.assign({}, c, { attempts: rep ? rep.players.length : 0, isOpen: challengeOpen(c) });
  });
  send(res, 200, { challenges: list });
});

const challengeOpen = (c) => c.open && (!c.deadline || Date.now() < c.deadline);

route('GET', '/api/challenges/:code', async (req, res, ctx) => {
  const c = db.challenges.find((x) => x.code === String(ctx.params.code).toUpperCase());
  if (!c) return fail(res, 404, 'No challenge with that code.');
  const rep = db.reports.find((r) => r.id === c.reportId);
  const owner = db.users.find((u) => u.id === c.ownerId);
  send(res, 200, {
    challenge: {
      code: c.code, title: c.title, emoji: c.emoji, description: c.description, deadline: c.deadline,
      isOpen: challengeOpen(c), questionCount: rep ? rep.questions.length : 0, host: owner ? owner.displayName : '',
      mine: !!ctx.user && ctx.user.id === c.ownerId,
    },
    leaderboard: rep ? challengeBoard(rep).slice(0, 20) : [],
  });
});

route('POST', '/api/challenges/:code/close', async (req, res, ctx) => {
  const c = db.challenges.find((x) => x.code === ctx.params.code);
  if (!ctx.user || !c || c.ownerId !== ctx.user.id) return fail(res, 404, 'Challenge not found.');
  c.open = !!ctx.body.reopen; if (c.open && c.deadline && c.deadline < Date.now()) c.deadline = null;
  save(); send(res, 200, { ok: true });
});

/* --- self-paced attempts --- */
route('POST', '/api/solo/start', async (req, res, ctx) => {
  const name = str(ctx.body.name, 20) || (ctx.user && ctx.user.displayName) || 'Player';
  let questions, title, emoji, code = null, quizId = null;
  if (ctx.body.code) {
    const c = db.challenges.find((x) => x.code === String(ctx.body.code).toUpperCase());
    if (!c) return fail(res, 404, 'No challenge with that code.');
    if (!challengeOpen(c)) return fail(res, 403, 'This challenge has closed.');
    const rep = db.reports.find((r) => r.id === c.reportId);
    questions = rep.questions; title = c.title; emoji = c.emoji; code = c.code;
  } else {
    const quiz = db.quizzes.find((x) => x.id === ctx.body.quizId);
    if (!quiz || !canView(quiz, ctx.user)) return fail(res, 404, 'Quiz not found.');
    if (quizProblems(quiz).length) return fail(res, 400, 'This quiz is not ready yet.');
    questions = playable(quiz); title = quiz.title; emoji = quiz.emoji; quizId = quiz.id;
  }
  const a = {
    id: uid(16), questions, title, emoji, challengeCode: code, quizId, name, avatar: str(ctx.body.avatar, 8) || '🙂', color: /^#[0-9a-f]{6}$/i.test(ctx.body.color || '') ? ctx.body.color : '#6d4cff',
    userId: ctx.user ? ctx.user.id : null, qIndex: -1, qStart: 0, score: 0, streak: 0, answers: [], done: false, created: Date.now(),
  };
  attempts.set(a.id, a);
  send(res, 201, { attemptId: a.id, title, emoji, total: questions.length });
});

route('POST', '/api/solo/:id/next', async (req, res, ctx) => {
  const a = attempts.get(ctx.params.id);
  if (!a) return fail(res, 404, 'This game expired. Start again.');
  if (a.done) return fail(res, 409, 'You already finished.');
  if (a.qIndex < 0 || a.answers[a.qIndex]) { a.qIndex++; a.qStart = Date.now(); }
  if (a.qIndex >= a.questions.length) return fail(res, 409, 'No more questions.');
  const q = a.questions[a.qIndex];
  send(res, 200, { qIndex: a.qIndex, total: a.questions.length, question: questionForPlayers(q, false), elapsed: Date.now() - a.qStart, score: a.score });
});

route('POST', '/api/solo/:id/answer', async (req, res, ctx) => {
  const a = attempts.get(ctx.params.id);
  if (!a || a.qIndex < 0) return fail(res, 404, 'This game expired. Start again.');
  if (a.answers[a.qIndex]) return fail(res, 409, 'You already answered.');
  const q = a.questions[a.qIndex];
  const ms = Date.now() - a.qStart;
  let choice = ctx.body.choice;
  if (q.type === 'type') choice = str(choice, 80) || null;
  else choice = Number.isInteger(choice) && choice >= 0 && choice < q.options.length ? choice : null;
  const late = ms > q.time * 1000 + 1500;
  const r = choice === null || late ? { correct: q.type === 'poll' ? null : false, points: 0, bonus: 0, streak: 0 } : judge(q, choice, ms, a.streak);
  a.streak = r.streak; a.score += r.points + r.bonus;
  a.answers[a.qIndex] = { choice, correct: r.correct, points: r.points, bonus: r.bonus, ms };
  const last = a.qIndex >= a.questions.length - 1;
  const out = { correct: r.correct, points: r.points, bonus: r.bonus, streak: a.streak, score: a.score, late, reveal: questionForPlayers(q, true), last };
  if (last) out.final = finishAttempt(a);
  send(res, 200, out);
});

/* --- reports --- */
route('GET', '/api/reports', async (req, res, ctx) => {
  if (!ctx.user) return fail(res, 401, 'Please log in.');
  const list = db.reports.filter((r) => r.ownerId === ctx.user.id).sort((a, b) => b.endedAt - a.endedAt).map((r) => ({
    id: r.id, kind: r.kind, title: r.title, emoji: r.emoji, startedAt: r.startedAt, endedAt: r.endedAt,
    players: r.players.length, questions: r.questions.length, accuracy: reportAccuracy(r),
    winner: r.kind === 'live' ? (r.players[0] && r.players[0].name) : (challengeBoard(r)[0] || {}).name,
    code: r.kind === 'challenge' ? (db.challenges.find((c) => c.reportId === r.id) || {}).code : null,
  }));
  send(res, 200, { reports: list });
});

function reportAccuracy(r) {
  let right = 0, total = 0;
  r.questions.forEach((q, i) => {
    if (q.type === 'poll') return;
    r.players.forEach((p) => { total++; if (p.answers[i] && p.answers[i].correct) right++; });
  });
  return total ? Math.round((right / total) * 100) : null;
}

route('GET', '/api/reports/:id', async (req, res, ctx) => {
  const r = db.reports.find((x) => x.id === ctx.params.id);
  if (!ctx.user || !r || r.ownerId !== ctx.user.id) return fail(res, 404, 'Report not found.');
  send(res, 200, { report: Object.assign({}, r, { accuracy: reportAccuracy(r), board: r.kind === 'challenge' ? challengeBoard(r) : null }) });
});

route('DELETE', '/api/reports/:id', async (req, res, ctx) => {
  const i = db.reports.findIndex((x) => x.id === ctx.params.id);
  if (!ctx.user || i < 0 || db.reports[i].ownerId !== ctx.user.id) return fail(res, 404, 'Report not found.');
  const [r] = db.reports.splice(i, 1);
  db.challenges = db.challenges.filter((c) => c.reportId !== r.id);
  save(); send(res, 200, { ok: true });
});

route('GET', '/api/reports/:id/csv', async (req, res, ctx) => {
  const r = db.reports.find((x) => x.id === ctx.params.id);
  if (!ctx.user || !r || r.ownerId !== ctx.user.id) return fail(res, 404, 'Report not found.');
  const head = ['Rank', 'Player', 'Score', 'Correct'].concat(r.questions.map((q, i) => `Q${i + 1}: ${q.text}`));
  const players = [...r.players].sort((a, b) => b.score - a.score);
  const rows = players.map((p, idx) => {
    const cells = [idx + 1, p.name, p.score, p.answers.filter((a) => a && a.correct).length];
    r.questions.forEach((q, i) => {
      const a = p.answers[i];
      if (!a || a.choice === null || a.choice === undefined) return cells.push('—');
      const txt = q.type === 'type' ? a.choice : (q.options[a.choice] || '');
      cells.push(`${txt}${a.correct === true ? ' ✔' : a.correct === false ? ' ✘' : ''}`);
    });
    return cells;
  });
  const csv = '﻿' + [head].concat(rows).map((row) => row.map(csvCell).join(',')).join('\r\n');
  const fname = (r.title || 'report').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'report';
  res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${fname}.csv"` });
  res.end(csv);
});

/* ------------------------------------------------------------------ */
/* Server                                                              */
/* ------------------------------------------------------------------ */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const pathname = decodeURIComponent(url.pathname);
  if (!pathname.startsWith('/api/')) {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    return serveStatic(req, res, pathname);
  }
  for (const r of routes) {
    if (r.method !== req.method) continue;
    const m = r.re.exec(pathname);
    if (!m) continue;
    const ctx = { params: m.groups || {}, query: url.searchParams, user: currentUser(req), body: {} };
    if (req.method === 'POST' || req.method === 'PUT') {
      try { ctx.body = await readBody(req); } catch (e) { return fail(res, 400, 'Could not read that request.'); }
      if (!ctx.body || typeof ctx.body !== 'object') ctx.body = {};
    }
    try { await r.fn(req, res, ctx); } catch (e) { console.error(e); if (!res.headersSent) fail(res, 500, 'Something went wrong on our side.'); }
    return;
  }
  fail(res, 404, 'Not found.');
});

// keep SSE connections alive, tidy up old games and attempts
setInterval(() => {
  const now = Date.now();
  for (const g of games.values()) {
    for (const c of g.clients) { try { c.res.write(': ping\n\n'); } catch (e) { /* */ } }
    const idle = now - g.lastActivity;
    if ((g.state === 'ended' && idle > 30 * 60e3) || idle > 4 * 3600e3) closeGame(g, 'This game has ended.');
  }
  for (const a of attempts.values()) if (now - a.created > 6 * 3600e3) attempts.delete(a.id);
}, 15000).unref();

/* ------------------------------------------------------------------ */
/* Starter quizzes                                                     */
/* ------------------------------------------------------------------ */
function seed() {
  if (db.quizzes.some((q) => q.ownerId === 'system')) return;
  const mc = (text, options, correct, time = 20, extra = {}) => Object.assign({ type: 'quiz', text, options, correct: [correct], time, points: 1 }, extra);
  const tf = (text, isTrue, time = 10) => ({ type: 'truefalse', text, correct: [isTrue ? 0 : 1], time, points: 1 });
  const ty = (text, answers, time = 30) => ({ type: 'type', text, answers, time, points: 1 });
  const starters = [
    {
      title: 'Scouting Basics', emoji: '⚜️', color: '#1f7a4d', category: 'Scouting',
      description: 'Knots, history and camp skills every scout should know.',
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
      title: 'World Geography', emoji: '🌍', color: '#1c6fb8', category: 'Geography',
      description: 'Capitals, continents and natural wonders.',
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
      title: 'Science Quick Fire', emoji: '🔬', color: '#7a3cc9', category: 'Science',
      description: 'Fast questions about planets, the body and everyday science.',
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
  starters.forEach((s) => {
    db.quizzes.push(Object.assign({ id: uid(8), ownerId: 'system', createdAt: Date.now(), updatedAt: Date.now(), plays: 0 },
      cleanQuiz(Object.assign({ visibility: 'public' }, s))));
  });
  save();
}

loadDb();
server.listen(PORT, () => console.log(`QuizSpark is running at http://localhost:${PORT}`));
process.on('SIGINT', () => { saveNow(); process.exit(0); });
process.on('SIGTERM', () => { saveNow(); process.exit(0); });
