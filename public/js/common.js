/* QuizSpark — shared helpers for every page */
(function () {
  const QS = {};

  QS.CHAR_COLORS = ['#ff6b35', '#e83f6f', '#6d4cff', '#2f80ed', '#13a89e', '#7aa61e', '#f0a500', '#14213d'];
  QS.AVATARS = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐵', '🐨', '🐙', '🦄', '🐝', '🦉', '🐢', '🐬', '🦖', '🐧', '🐱', '🐶', '🐰', '🦅', '🐳', '🌵', '🚀', '⚽', '🎸'];
  QS.EMOJIS = ['🎯', '⚜️', '🌍', '🔬', '📚', '🧮', '🕌', '⛺', '🧭', '🏕️', '🌲', '🔥', '🎨', '🎵', '⚽', '💡', '🧠', '🚀', '🏛️', '🐾', '🍎', '✏️', '🗺️', '⭐'];
  QS.COLORS = ['#ff6b35', '#13a89e', '#6d4cff', '#e83f6f', '#2f80ed', '#1f7a4d', '#7a3cc9', '#14213d', '#c27c0e', '#1c6fb8'];
  QS.SHAPES = ['★', '●', '◆', '♥', '▲', '■'];

  QS.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  QS.$ = (sel, root) => (root || document).querySelector(sel);
  QS.$$ = (sel, root) => [...(root || document).querySelectorAll(sel)];
  QS.param = (k) => new URLSearchParams(location.search).get(k);

  QS.api = async function (method, url, body) {
    const opts = { method, headers: {}, credentials: 'same-origin' };
    if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    let res;
    try { res = await fetch(url, opts); } catch (e) { throw new Error('Could not reach the server. Check your internet connection.'); }
    let data = {};
    try { data = await res.json(); } catch (e) { /* empty */ }
    if (!res.ok) { const err = new Error(data.error || 'Something went wrong.'); err.status = res.status; throw err; }
    return data;
  };

  let meCache = null;
  QS.me = async function (force) {
    if (!meCache || force) meCache = QS.api('GET', '/api/me').catch(() => ({ user: null, categories: [], times: [] }));
    return meCache;
  };

  /** Send to login if signed out; returns the user. */
  QS.requireUser = async function () {
    const { user } = await QS.me();
    if (!user) { location.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.search); throw new Error('login'); }
    return user;
  };

  QS.toast = function (msg, bad) {
    let box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast' + (bad ? ' bad' : '');
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  };

  /** Simple modal. Returns the modal element; call close() to remove. */
  QS.modal = function (html, onMount) {
    const bg = document.createElement('div');
    bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
    const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    bg.addEventListener('click', (e) => { if (e.target === bg) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(bg);
    bg.close = close;
    const first = bg.querySelector('input, select, textarea, button');
    if (first) first.focus();
    if (onMount) onMount(bg.querySelector('.modal'), close);
    return bg;
  };

  QS.confirm = function (title, text, okLabel, danger) {
    return new Promise((resolve) => {
      const m = QS.modal(`<h2>${QS.esc(title)}</h2><p class="muted">${QS.esc(text)}</p>
        <div class="row"><button class="btn secondary" data-no>Cancel</button><button class="btn ${danger ? 'danger' : ''}" data-yes>${QS.esc(okLabel || 'OK')}</button></div>`);
      m.querySelector('[data-no]').onclick = () => { m.close(); resolve(false); };
      m.querySelector('[data-yes]').onclick = () => { m.close(); resolve(true); };
      m.querySelector('[data-yes]').focus();
    });
  };

  QS.when = function (ts) {
    if (!ts) return '';
    const d = new Date(ts), now = Date.now(), diff = (now - ts) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) return Math.floor(diff / 60) + ' min ago';
    if (diff < 86400) return Math.floor(diff / 3600) + ' h ago';
    if (diff < 86400 * 7) return Math.floor(diff / 86400) + ' days ago';
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  };
  QS.num = (n) => Number(n || 0).toLocaleString();

  QS.logoHtml = '<a class="logo" href="/"><span class="mark">✦</span><span>Quiz<b>Spark</b></span></a>';

  /** Top navigation. Only the host has an account; players never log in. */
  QS.nav = async function (active) {
    const { user } = await QS.me();
    const el = document.createElement('header');
    el.className = 'nav';
    const links = user ? [['dashboard', '/dashboard.html', 'Dashboard'], ['library', '/discover.html', 'Quiz library']] : [];
    el.innerHTML = `<div class="wrap">${QS.logoHtml}
      <nav class="nav-links">${links.map(([k, h, t]) => `<a href="${h}" class="${k === active ? 'active' : ''}">${t}</a>`).join('')}</nav>
      <div class="spacer"></div>
      ${user
        ? `<a class="btn sm" href="/editor.html">＋<span class="btn-label"> New quiz</span></a>
           <a class="user-chip" href="/dashboard.html#profile" title="Your profile"><span class="av">${QS.esc(user.avatar)}</span><span class="btn-label">${QS.esc(user.displayName)}</span></a>`
        : `<a class="btn teal sm" href="/">🎮 Join a game</a>`}
    </div>`;
    document.body.prepend(el);
    if (user) {
      const tabs = document.createElement('nav');
      tabs.className = 'mobile-tabs';
      tabs.innerHTML = [['dashboard', '/dashboard.html', '📊', 'Dashboard'], ['library', '/discover.html', '📚', 'Library'], ['create', '/editor.html', '➕', 'New quiz']]
        .map(([k, h, i, t]) => `<a href="${h}" class="${k === active ? 'active' : ''}"><span>${i}</span>${t}</a>`).join('');
      document.body.appendChild(tabs);
      document.body.classList.add('has-tabs');
    }
    return user;
  };

  QS.quizCard = function (q, actionsHtml) {
    return `<article class="qcard">
      <div class="cover" style="background:${QS.esc(q.color)}">${QS.esc(q.emoji)}<span class="count">${q.questionCount} Qs</span></div>
      <div class="body">
        <div class="row" style="gap:6px"><span class="pill">${QS.esc(q.category)}</span>${q.starter ? '<span class="pill ok">Starter</span>' : ''}</div>
        <h3>${QS.esc(q.title)}</h3>
        <p class="desc">${QS.esc(q.description || 'No description yet.')}</p>
        <p class="small muted" style="margin:0">by ${QS.esc(q.owner)} · ${QS.num(q.plays)} plays</p>
        <div class="actions">${actionsHtml || ''}</div>
      </div>
    </article>`;
  };

  /** Start hosting a live game for a quiz. */
  QS.hostQuiz = async function (quizId) {
    try {
      await QS.requireUser();
      const r = await QS.api('POST', '/api/games', { quizId });
      sessionStorage.setItem('qs_host_' + r.pin, r.hostKey);
      location.href = '/host.html?pin=' + r.pin;
    } catch (e) { if (e.message !== 'login') QS.toast(e.message, true); }
  };

  /** Ask how long the challenge stays open, then create it. */
  QS.challengeQuiz = async function (quizId) {
    try { await QS.requireUser(); } catch (e) { return; }
    QS.modal(`<h2>🏁 Send as a challenge</h2>
      <p class="muted">Players open a link and play on their own time. You see everyone's results in Reports.</p>
      <label class="field">Keep it open for
        <select class="input" id="ch-days"><option value="1">1 day</option><option value="3">3 days</option><option value="7" selected>1 week</option><option value="14">2 weeks</option><option value="0">No end date</option></select>
      </label>
      <div class="row"><button class="btn secondary" data-cancel>Cancel</button><button class="btn" data-go>Create link</button></div>`, (m, close) => {
      m.querySelector('[data-cancel]').onclick = close;
      m.querySelector('[data-go]').onclick = async () => {
        try {
          const r = await QS.api('POST', '/api/challenges', { quizId, days: Number(m.querySelector('#ch-days').value) });
          close();
          QS.shareChallenge(r.challenge.code);
        } catch (e) { QS.toast(e.message, true); }
      };
    });
  };

  QS.shareChallenge = function (code) {
    const link = location.origin + '/challenge.html?code=' + code;
    QS.modal(`<h2>Your challenge is ready 🎉</h2>
      <p class="muted">Share this link in your group chat. Players can also type the code on the Join page.</p>
      <div class="card center" style="background:#f3eee6;box-shadow:none"><div class="muted small">Challenge code</div><div style="font-size:2.2rem;font-weight:900;letter-spacing:.12em">${code}</div></div>
      <label class="field" style="margin-top:14px">Link<input class="input" readonly value="${QS.esc(link)}"></label>
      <div class="row"><a class="btn secondary" href="/challenge.html?code=${code}">Open it</a><button class="btn" data-copy>Copy link</button></div>`, (m) => {
      m.querySelector('[data-copy]').onclick = () => QS.copy(link);
    });
  };

  QS.copy = async function (text) {
    try { await navigator.clipboard.writeText(text); QS.toast('Copied!'); }
    catch (e) { QS.toast('Could not copy — select the text and copy it yourself.', true); }
  };

  /* ---------- sounds (generated, no files) ---------- */
  let ctx = null;
  QS.muted = localStorage.getItem('qs_muted') === '1';
  QS.setMuted = (m) => { QS.muted = m; localStorage.setItem('qs_muted', m ? '1' : '0'); };
  QS.beep = function (freq, dur, type, vol) {
    if (QS.muted) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(vol || 0.15, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (dur || 0.15));
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + (dur || 0.15));
    } catch (e) { /* sound not available */ }
  };
  QS.sfx = {
    tick: () => QS.beep(880, 0.06, 'square', 0.05),
    join: () => { QS.beep(660, 0.1); setTimeout(() => QS.beep(990, 0.12), 90); },
    good: () => { QS.beep(523, 0.12, 'triangle', 0.2); setTimeout(() => QS.beep(659, 0.12, 'triangle', 0.2), 110); setTimeout(() => QS.beep(784, 0.2, 'triangle', 0.2), 220); },
    bad: () => { QS.beep(300, 0.18, 'sawtooth', 0.08); setTimeout(() => QS.beep(220, 0.25, 'sawtooth', 0.08), 160); },
    go: () => { QS.beep(440, 0.1, 'triangle', 0.2); setTimeout(() => QS.beep(880, 0.2, 'triangle', 0.2), 120); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => QS.beep(f, 0.25, 'triangle', 0.2), i * 140)),
  };

  QS.confetti = function () {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div');
    box.className = 'confetti';
    const colors = ['#ff6b35', '#13a89e', '#6d4cff', '#e83f6f', '#ffcf3f', '#2f80ed'];
    for (let i = 0; i < 120; i++) {
      const p = document.createElement('i');
      p.style.left = Math.random() * 100 + 'vw';
      p.style.background = colors[i % colors.length];
      p.style.animationDuration = 2.5 + Math.random() * 2.5 + 's';
      p.style.animationDelay = Math.random() * 1.2 + 's';
      p.style.transform = `rotate(${Math.random() * 360}deg)`;
      box.appendChild(p);
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 6500);
  };

  /** Answer tile HTML. */
  QS.tile = (i, text, extra, tag) => `<${tag || 'button'} class="ans c${i} ${extra || ''}" data-i="${i}"><span class="shape" aria-hidden="true">${QS.SHAPES[i]}</span><span>${QS.esc(text)}</span></${tag || 'button'}>`;

  QS.avatarPicker = function (container, current, onPick) {
    container.className = 'avatar-pick';
    container.innerHTML = QS.AVATARS.map((a) => `<button type="button" class="${a === current ? 'on' : ''}" aria-label="Avatar ${a}">${a}</button>`).join('');
    container.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      QS.$$('button', container).forEach((x) => x.classList.remove('on'));
      b.classList.add('on'); onPick(b.textContent);
    };
  };

  /** Round character badge (emoji on a coloured circle). */
  QS.badge = (avatar, color, size) => `<span class="char" style="--cc:${QS.esc(color || '#6d4cff')};--cs:${size || 44}px" aria-hidden="true">${QS.esc(avatar || '🙂')}</span>`;

  /** Character + colour picker with a live preview. state = {avatar, color}. */
  QS.characterPicker = function (container, state, onChange) {
    const paint = () => {
      container.innerHTML = `<div class="char-pick">
        <div class="char-preview">${QS.badge(state.avatar, state.color, 96)}</div>
        <div class="avatar-pick" data-chars>${QS.AVATARS.map((a) => `<button type="button" class="${a === state.avatar ? 'on' : ''}" aria-label="Character ${a}">${a}</button>`).join('')}</div>
        <div class="color-pick" data-colors>${QS.CHAR_COLORS.map((c) => `<button type="button" style="background:${c}" data-c="${c}" class="${c === state.color ? 'on' : ''}" aria-label="Colour ${c}"></button>`).join('')}</div>
      </div>`;
    };
    paint();
    container.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.closest('[data-chars]')) state.avatar = b.textContent;
      else if (b.dataset.c) state.color = b.dataset.c;
      else return;
      paint(); if (onChange) onChange(state);
      QS.beep(700 + Math.random() * 300, 0.07, 'triangle', 0.08);
    };
  };

  /** Count a number up inside an element. */
  QS.countUp = function (el, from, to, ms) {
    if (!el) return;
    const t0 = performance.now(), d = ms || 900;
    const step = (t) => { const k = Math.min(1, (t - t0) / d); el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))).toLocaleString(); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };

  /** Ask the server for the game state about once a second. Calls onData only when something changed. */
  QS.live = function (url, onData, opts) {
    opts = opts || {};
    const every = opts.every || 1000;
    let last = '', stopped = false, timer = null, busy = false, again = false;
    async function tick() {
      if (stopped) return;
      clearTimeout(timer);
      if (busy) { again = true; return; }
      busy = true;
      try {
        const r = await fetch(url, { cache: 'no-store', credentials: 'same-origin' });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) { if (opts.onError) opts.onError(d.error || 'Something went wrong.', r.status); }
        else {
          const sig = JSON.stringify(Object.assign({}, d, { serverNow: 0 }));
          if (sig !== last) { last = sig; onData(d); }
        }
      } catch (e) { /* offline for a moment: try again */ }
      busy = false;
      if (stopped) return;
      if (again) { again = false; return tick(); }
      timer = setTimeout(tick, document.hidden ? every * 3 : every);
    }
    tick();
    return { refresh: tick, stop() { stopped = true; clearTimeout(timer); } };
  };

  window.QS = QS;
})();
