/* Fawda — shared helpers for every page */
(function () {
  const FW = {};
  // saved under the old name (qs_...) before the move to Fawda: copy over once, then tidy up
  [window.localStorage, window.sessionStorage].forEach((st) => {
    try {
      for (let i = st.length - 1; i >= 0; i--) {
        const k = st.key(i);
        if (k && k.indexOf('qs_') === 0) { const nk = 'fw_' + k.slice(3); if (st.getItem(nk) === null) st.setItem(nk, st.getItem(k)); st.removeItem(k); }
      }
    } catch (e) { /* storage blocked: nothing to move */ }
  });

  FW.CHAR_COLORS = ['#ff6b35', '#e83f6f', '#6d4cff', '#2f80ed', '#13a89e', '#7aa61e', '#f0a500', '#14213d'];
  FW.AVATARS = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐵', '🐨', '🐙', '🦄', '🐝', '🦉', '🐢', '🐬', '🦖', '🐧', '🐱', '🐶', '🐰', '🦅', '🐳', '🌵', '🚀', '⚽', '🎸'];
  FW.EMOJIS = ['🎯', '⚜️', '🌍', '🔬', '📚', '🧮', '🕌', '⛺', '🧭', '🏕️', '🌲', '🔥', '🎨', '🎵', '⚽', '💡', '🧠', '🚀', '🏛️', '🐾', '🍎', '✏️', '🗺️', '⭐'];
  FW.COLORS = ['#ff6b35', '#13a89e', '#6d4cff', '#e83f6f', '#2f80ed', '#1f7a4d', '#7a3cc9', '#14213d', '#c27c0e', '#1c6fb8'];
  FW.SHAPES = ['▲', '◆', '●', '■', '⬢', '✚'];
  FW.initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || '?';

  FW.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  FW.$ = (sel, root) => (root || document).querySelector(sel);
  FW.$$ = (sel, root) => [...(root || document).querySelectorAll(sel)];
  FW.param = (k) => new URLSearchParams(location.search).get(k);

  /* Most requests finish before anyone notices. Only one slower than 350 ms shows the thin loading bar. */
  let busyN = 0, busyT = null;
  FW.busy = function (on) {
    busyN = Math.max(0, busyN + (on ? 1 : -1));
    if (busyN && !busyT && !document.documentElement.classList.contains('fw-busy')) busyT = setTimeout(() => { busyT = null; if (busyN) document.documentElement.classList.add('fw-busy'); }, 350);
    if (!busyN) { clearTimeout(busyT); busyT = null; document.documentElement.classList.remove('fw-busy'); }
  };
  FW.api = async function (method, url, body) {
    const opts = { method, headers: {}, credentials: 'same-origin' };
    if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    let res;
    FW.busy(true);
    try { res = await fetch(url, opts); } catch (e) { FW.busy(false); throw new Error('Could not reach the server. Check your internet connection.'); }
    FW.busy(false);
    let data = {};
    try { data = await res.json(); } catch (e) { /* empty */ }
    if (!res.ok) { const err = new Error(data.error || 'Something went wrong.'); err.status = res.status; throw err; }
    return data;
  };

  let meCache = null;
  FW.me = async function (force) {
    if (!meCache || force) meCache = FW.api('GET', '/api/me').catch(() => ({ user: null, categories: [], times: [] }));
    return meCache;
  };

  /** Send to login if signed out; returns the user. */
  FW.requireUser = async function () {
    const { user } = await FW.me();
    if (!user) { location.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.search); throw new Error('login'); }
    return user;
  };

  FW.toast = function (msg, bad) {
    let box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast' + (bad ? ' bad' : '');
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  };

  /** Simple modal. Returns the modal element; call close() to remove. */
  FW.modal = function (html, onMount) {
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

  FW.confirm = function (title, text, okLabel, danger) {
    return new Promise((resolve) => {
      const m = FW.modal(`<h2>${FW.esc(title)}</h2><p class="muted">${FW.esc(text)}</p>
        <div class="row"><button class="btn secondary" data-no>Cancel</button><button class="btn ${danger ? 'danger' : ''}" data-yes>${FW.esc(okLabel || 'OK')}</button></div>`);
      m.querySelector('[data-no]').onclick = () => { m.close(); resolve(false); };
      m.querySelector('[data-yes]').onclick = () => { m.close(); resolve(true); };
      m.querySelector('[data-yes]').focus();
    });
  };

  FW.when = function (ts) {
    if (!ts) return '';
    const d = new Date(ts), now = Date.now(), diff = (now - ts) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) return Math.floor(diff / 60) + ' min ago';
    if (diff < 86400) return Math.floor(diff / 3600) + ' h ago';
    if (diff < 86400 * 7) return Math.floor(diff / 86400) + ' days ago';
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  };
  FW.num = (n) => Number(n || 0).toLocaleString();

  FW.logoHtml = '<a class="logo" href="/" aria-label="Fawda, home"><span class="mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.0 1.0 L14.3 8.5 L20.3 8.5 L17.0 12.0 L20.8 17.8 L13.4 15.3 L12.0 20.4 L9.4 16.0 L1.7 16.4 L8.0 12.0 L4.2 6.8 L10.0 7.2Z" fill="#142033"/><circle cx="20.6" cy="3.6" r="1.6" fill="#142033"/><circle cx="3.2" cy="20.4" r="1.2" fill="#142033"/></svg></span><span>Fawda</span><span class="ar" lang="ar">فوضى</span></a>';

  /** Top navigation. Only the host has an account; players never log in. */
  FW.nav = async function (active) {
    const { user } = await FW.me();
    const el = document.createElement('header');
    el.className = 'nav';
    const links = user ? [['dashboard', '/dashboard.html', 'Dashboard'], ['library', '/discover.html', 'Quiz library']] : [];
    el.innerHTML = `<div class="wrap">${FW.logoHtml}
      <nav class="nav-links">${links.map(([k, h, t]) => `<a href="${h}" class="${k === active ? 'active' : ''}">${t}</a>`).join('')}</nav>
      <div class="spacer"></div>
      ${user
        ? `<a class="btn sm" href="/editor.html">＋<span class="btn-label"> New quiz</span></a>
           <a class="user-chip" href="/dashboard.html#profile" title="Your profile"><span class="av">${FW.esc(FW.initials(user.displayName))}</span><span class="btn-label">${FW.esc(user.displayName)}</span></a>`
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

  FW.quizCard = function (q, actionsHtml) {
    return `<article class="qcard">
      <div class="cover" style="background:${FW.esc(q.color)}">${FW.esc(q.emoji)}<span class="count">${q.questionCount} Qs</span></div>
      <div class="body">
        <div class="row" style="gap:6px"><span class="pill">${FW.esc(q.category)}</span>${q.starter ? '<span class="pill ok">Starter</span>' : ''}</div>
        <h3>${FW.esc(q.title)}</h3>
        <p class="desc">${FW.esc(q.description || 'No description yet.')}</p>
        <p class="small muted" style="margin:0">by ${FW.esc(q.owner)} · ${FW.num(q.plays)} plays</p>
        <div class="actions">${actionsHtml || ''}</div>
      </div>
    </article>`;
  };

  /** Start hosting a live game for a quiz. */
  FW.hostQuiz = async function (quizId) {
    try {
      await FW.requireUser();
      const lang = window.FW_LANG === 'en' ? 'en' : 'lb';
      const r = await FW.api('POST', '/api/games', { quizId, lang });
      sessionStorage.setItem('fw_host_' + r.pin, r.hostKey);
      if (window.FW_LB && FW_LB.follow) FW_LB.follow(r.pin, lang);
      location.href = '/host.html?pin=' + r.pin;
    } catch (e) { if (e.message !== 'login') FW.toast(e.message, true); }
  };

  /** Ask how long the challenge stays open, then create it. */
  FW.challengeQuiz = async function (quizId) {
    try { await FW.requireUser(); } catch (e) { return; }
    FW.modal(`<h2>🏁 Send as a challenge</h2>
      <p class="muted">Players open a link and play on their own time. You see everyone's results in Reports.</p>
      <label class="field">Keep it open for
        <select class="input" id="ch-days"><option value="1">1 day</option><option value="3">3 days</option><option value="7" selected>1 week</option><option value="14">2 weeks</option><option value="0">No end date</option></select>
      </label>
      <div class="row"><button class="btn secondary" data-cancel>Cancel</button><button class="btn" data-go>Create link</button></div>`, (m, close) => {
      m.querySelector('[data-cancel]').onclick = close;
      m.querySelector('[data-go]').onclick = async () => {
        try {
          const r = await FW.api('POST', '/api/challenges', { quizId, days: Number(m.querySelector('#ch-days').value) });
          close();
          FW.shareChallenge(r.challenge.code);
        } catch (e) { FW.toast(e.message, true); }
      };
    });
  };

  FW.shareChallenge = function (code) {
    const link = location.origin + '/challenge.html?code=' + code;
    FW.modal(`<h2>Your challenge is ready 🎉</h2>
      <p class="muted">Share this link in your group chat. Players can also type the code on the Join page.</p>
      <div class="card center" style="background:#f3eee6;box-shadow:none"><div class="muted small">Challenge code</div><div style="font-size:2.2rem;font-weight:900;letter-spacing:.12em">${code}</div></div>
      <label class="field" style="margin-top:14px">Link<input class="input" readonly value="${FW.esc(link)}"></label>
      <div class="row"><a class="btn secondary" href="/challenge.html?code=${code}">Open it</a><button class="btn" data-copy>Copy link</button></div>`, (m) => {
      m.querySelector('[data-copy]').onclick = () => FW.copy(link);
    });
  };

  FW.copy = async function (text) {
    try { await navigator.clipboard.writeText(text); FW.toast('Copied!'); }
    catch (e) { FW.toast('Could not copy — select the text and copy it yourself.', true); }
  };

  /* ---------- sounds (generated, no files) ---------- */
  let ctx = null;
  FW.muted = localStorage.getItem('fw_muted') === '1';
  FW.setMuted = (m) => { FW.muted = m; localStorage.setItem('fw_muted', m ? '1' : '0'); };
  FW.beep = function (freq, dur, type, vol) {
    if (FW.muted) return;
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
  FW.sfx = {
    tick: () => FW.beep(880, 0.06, 'square', 0.05),
    join: () => { FW.beep(660, 0.1); setTimeout(() => FW.beep(990, 0.12), 90); },
    good: () => { FW.beep(523, 0.12, 'triangle', 0.2); setTimeout(() => FW.beep(659, 0.12, 'triangle', 0.2), 110); setTimeout(() => FW.beep(784, 0.2, 'triangle', 0.2), 220); },
    bad: () => { FW.beep(300, 0.18, 'sawtooth', 0.08); setTimeout(() => FW.beep(220, 0.25, 'sawtooth', 0.08), 160); },
    go: () => { FW.beep(440, 0.1, 'triangle', 0.2); setTimeout(() => FW.beep(880, 0.2, 'triangle', 0.2), 120); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => FW.beep(f, 0.25, 'triangle', 0.2), i * 140)),
    /** A drumroll that speeds up over ms. */
    drum: (ms) => { const t0 = Date.now(); const hit = () => { const k = (Date.now() - t0) / ms; if (k >= 1) return; FW.beep(110 + k * 50, 0.05, 'triangle', 0.08 + k * 0.1); setTimeout(hit, 120 - k * 85); }; hit(); },
    /** A short sting when a place is shown: lower for 3rd, higher for 2nd. */
    sting: (place) => { const b = place === 3 ? 392 : 466; [b, b * 1.25, b * 1.5].forEach((f, i) => setTimeout(() => FW.beep(f, 0.22, 'triangle', 0.18), i * 90)); },
    fanfare: () => [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => setTimeout(() => FW.beep(f, i === 7 ? 0.6 : 0.18, 'triangle', 0.22), [0, 120, 240, 420, 640, 860, 980, 1180][i])),
  };

  /** The final results reveal, the same on the big screen and the phones.
      Times are in ms after the game ended. With fewer than 3 players the missing places are skipped. */
  FW.revealPlan = function (count) {
    const steps = [{ at: 0, kind: 'tease' }];
    let t = 2600;
    if (count >= 3) { steps.push({ at: t, kind: 'place', place: 3 }); t += 4200; }
    if (count >= 2) { steps.push({ at: t, kind: 'place', place: 2 }); t += 4200; }
    if (count >= 1) { steps.push({ at: t, kind: 'drum' }); t += 3200; steps.push({ at: t, kind: 'place', place: 1 }); t += 6500; }
    return { steps, end: t };
  };

  FW.confetti = function (count) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div');
    box.className = 'confetti';
    const colors = ['#f2a516', '#2f63c9', '#23905a', '#d14343', '#ffffff', '#b7c0cc'];
    for (let i = 0; i < (count || 120); i++) {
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
  FW.tile = (i, text, extra, tag) => `<${tag || 'button'} class="ans c${i} ${extra || ''}" data-i="${i}"><span class="shape" aria-hidden="true">${FW.SHAPES[i]}</span><span>${FW.esc(text)}</span></${tag || 'button'}>`;

  FW.avatarPicker = function (container, current, onPick) {
    container.className = 'avatar-pick';
    container.innerHTML = FW.AVATARS.map((a) => `<button type="button" class="${a === current ? 'on' : ''}" aria-label="Avatar ${a}">${a}</button>`).join('');
    container.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      FW.$$('button', container).forEach((x) => x.classList.remove('on'));
      b.classList.add('on'); onPick(b.textContent);
    };
  };

  /** Head-and-shoulders character in a circle. */
  FW.badge = (avatar, color, size) => `<span class="char" style="--cs:${size || 44}px" aria-hidden="true">${window.FWChar.svg(avatar)}</span>`;
  /** Full-body character. */
  /** opts.mode: 'wave' or 'cheer'. opts.bg: false for a character standing on its own. */
  FW.figure = (avatar, size, opts) => { opts = opts || {}; return `<span class="char-full ${opts.mode || ''}" style="--cs:${size || 120}px;--bd:-${(Math.random() * 4).toFixed(2)}s" aria-hidden="true">${window.FWChar.svg(avatar, { crop: 'full', bg: opts.bg })}</span>`; };
  /** The saved character on this device, or a new random one. */
  FW.myCharacter = function () {
    const a = localStorage.getItem('fw_avatar');
    return window.FWChar.decode(a) ? a : window.FWChar.random();
  };
  FW.charColor = (code) => { const o = window.FWChar.decode(code); return o ? window.FWChar.PARTS[7].colors[o.outfitColor] : '#2f5d8a'; };

  /** Character creator. state = {avatar}. Calls onChange(state) after each change. */
  FW.characterPicker = function (container, state, onChange) {
    const C = window.FWChar;
    if (!C.decode(state.avatar)) state.avatar = C.random();
    let tab = 'outfit';
    const BUST = ['hair', 'eyes', 'mouth', 'hat'];
    const paint = () => {
      const o = C.decode(state.avatar);
      const part = C.PARTS.find((p) => p.key === tab);
      const opts = part.colors
        ? part.colors.map((c, i) => `<button type="button" data-v="${i}" class="${o[tab] === i ? 'on' : ''}" style="background:${c}" aria-label="${part.label} ${i + 1}"></button>`).join('')
        : part.names.map((n, i) => {
          const code = C.encode(Object.assign({}, o, { [tab]: i }));
          return `<button type="button" data-v="${i}" class="${o[tab] === i ? 'on' : ''}" aria-label="${FW.esc(n)}">${C.svg(code, { crop: BUST.includes(tab) ? 'bust' : 'full' })}<span class="lbl">${FW.esc(n)}</span></button>`;
        }).join('');
      container.innerHTML = `<div class="cc">
        <div class="cc-stage">${FW.figure(state.avatar, 150)}<button type="button" class="btn secondary sm" data-rand>Shuffle</button></div>
        <div><div class="cc-tabs" role="tablist">${C.PARTS.map((p) => `<button type="button" role="tab" aria-selected="${p.key === tab}" data-tab="${p.key}" class="${p.key === tab ? 'on' : ''}">${p.label}</button>`).join('')}</div>
        <div class="cc-opts ${part.colors ? 'swatches' : ''}">${opts}</div></div>
      </div>`;
      const tabs = container.querySelector('.cc-tabs'), on = tabs.querySelector('.on');
      tabs.scrollLeft = Math.max(0, on.offsetLeft - tabs.offsetLeft - 40);
    };
    paint();
    container.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.tab) { tab = b.dataset.tab; paint(); return; }
      if (b.hasAttribute('data-rand')) state.avatar = C.random();
      else if (b.dataset.v != null) { const o = C.decode(state.avatar); o[tab] = Number(b.dataset.v); state.avatar = C.encode(o); }
      else return;
      state.color = FW.charColor(state.avatar);
      paint(); if (onChange) onChange(state);
      FW.beep(700 + Math.random() * 300, 0.06, 'triangle', 0.06);
    };
  };

  /** Count a number up inside an element. */
  FW.countUp = function (el, from, to, ms) {
    if (!el) return;
    const t0 = performance.now(), d = ms || 900;
    const step = (t) => { const k = Math.min(1, (t - t0) / d); el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))).toLocaleString(); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };

  /** Ask the server for the game state about once a second. Calls onData only when something changed. */
  FW.live = function (url, onData, opts) {
    opts = opts || {};
    const every = opts.every || 1000;
    let last = '', stopped = false, timer = null, busy = false, again = false, fails = 0;
    const take = (d) => { const sig = JSON.stringify(Object.assign({}, d, { serverNow: 0 })); if (sig !== last) { last = sig; onData(d); } };
    async function tick() {
      if (stopped) return;
      clearTimeout(timer);
      if (busy) { again = true; return; }
      busy = true;
      try {
        const r = await fetch(url, { cache: 'no-store', credentials: 'same-origin' });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) { if (opts.onError) opts.onError(d.error || 'Something went wrong.', r.status); }
        else take(d);
        fails = 0; document.documentElement.classList.remove('fw-offline');
      } catch (e) { if (++fails >= 3) document.documentElement.classList.add('fw-offline'); /* offline for a moment: try again */ }
      busy = false;
      if (stopped) return;
      if (again) { again = false; return tick(); }
      timer = setTimeout(tick, document.hidden ? every * 3 : every);
    }
    tick();
    /* push: show a state the server already sent back (after a tap), without waiting for the next refresh */
    return { refresh: tick, push(d) { if (!stopped && d) take(d); }, stop() { stopped = true; clearTimeout(timer); } };
  };

  /** Drawings for "Draw it": strokes are {c: colour, w: width, p: [x, y, x, y…]} on a 1000 × 750 board. */
  FW.PALETTE = ['#1d2433', '#d14343', '#2f63c9', '#23905a', '#e0a526', '#6e4fc4', '#8a5a3c', '#ffffff'];
  FW.WIDTHS = [0, 5, 10, 22, 44];
  FW.paint = function (canvas, strokes) {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    const W = Math.max(1, Math.round(r.width * dpr)), H = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const g = canvas.getContext('2d'), k = W / 1000;
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const st of strokes || []) {
      const p = st.p || [];
      if (p.length < 2) continue;
      g.strokeStyle = FW.PALETTE[st.c] || '#1d2433'; g.fillStyle = g.strokeStyle;
      g.lineWidth = (FW.WIDTHS[st.w] || 5) * k;
      if (p.length <= 3) { g.beginPath(); g.arc(p[0] * k, p[1] * k, g.lineWidth / 2, 0, 7); g.fill(); continue; }
      g.beginPath(); g.moveTo(p[0] * k, p[1] * k);
      for (let i = 2; i < p.length; i += 2) g.lineTo(p[i] * k, p[i + 1] * k);
      g.stroke();
    }
  };

  /* A pressed button reacts at once, before the server answers. */
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest && e.target.closest('button, .btn, [data-target]');
    if (!b || b.disabled) return;
    b.classList.add('is-pressed');
    const up = () => setTimeout(() => b.classList.remove('is-pressed'), 160);
    b.addEventListener('pointerup', up, { once: true }); b.addEventListener('pointercancel', up, { once: true });
  }, { passive: true });

  /* the bar and the "reconnecting" note live once on every page */
  const addChrome = () => {
    if (document.getElementById('fw-loadbar')) return;
    document.body.insertAdjacentHTML('beforeend', '<div id="fw-loadbar" aria-hidden="true"></div><div id="fw-offline" role="status">Reconnecting…</div>');
  };
  if (document.body) addChrome(); else document.addEventListener('DOMContentLoaded', addChrome);

  window.FW = FW;
})();
