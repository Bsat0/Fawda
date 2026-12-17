/* Each party game's identity: colours, emblem, background pattern and wordmark. */
(function () {
  const svgUrl = (svg) => `url('data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}')`;
  const tile = (w, h, body) => svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`);

  const G = {
    odd: {
      name: 'Odd one out', min: 3, tagline: 'Everyone knows the word. Except one.',
      text: 'Everyone gets the same secret word, except one player who does not know it. Take turns asking each other about it without saying it, then vote: who is the odd one out?',
      bg: '#14807a', deep: '#063d3a', acc: '#ff8a5c',
      emblem: '<circle cx="14" cy="14" r="7" class="w"/><circle cx="32" cy="14" r="7" class="w"/><circle cx="50" cy="14" r="7" class="w"/><circle cx="14" cy="32" r="7" class="w"/><circle cx="34" cy="34" r="9" class="a"/><circle cx="50" cy="32" r="7" class="w"/><circle cx="14" cy="50" r="7" class="w"/><circle cx="32" cy="50" r="7" class="w"/><circle cx="50" cy="50" r="7" class="w"/>',
      motif: (a) => tile(96, 96, `<g fill="#fff" opacity=".07"><circle cx="12" cy="12" r="5"/><circle cx="36" cy="12" r="5"/><circle cx="60" cy="12" r="5"/><circle cx="84" cy="12" r="5"/><circle cx="12" cy="36" r="5"/><circle cx="36" cy="36" r="5"/><circle cx="84" cy="36" r="5"/><circle cx="12" cy="60" r="5"/><circle cx="36" cy="60" r="5"/><circle cx="60" cy="60" r="5"/><circle cx="84" cy="60" r="5"/><circle cx="12" cy="84" r="5"/><circle cx="36" cy="84" r="5"/><circle cx="60" cy="84" r="5"/><circle cx="84" cy="84" r="5"/></g><circle cx="61" cy="37" r="6" fill="${a}" opacity=".35"/>`),
      wm: () => 'Odd one <span class="wm-out">out</span>',
    },
    faker: {
      name: 'Faker', min: 3, tagline: 'Do what they do. Don\'t get caught.',
      text: 'Everyone gets the same task, like "point at the funniest person", except the faker, who has no idea and has to copy the others. Do it all at once, then vote: who was faking?',
      bg: '#5b2473', deep: '#1f0830', acc: '#d9f24f',
      emblem: '<path class="a" d="M4 24c9-9 21-8 28-1 7-7 19-8 28 1-1 16-11 23-20 18-4-2-5-7-8-7s-4 5-8 7C15 47 5 40 4 24z"/><ellipse cx="19" cy="29" rx="6" ry="4" class="d"/><ellipse cx="45" cy="29" rx="6" ry="4" class="d"/><path d="M32 41v14" class="ws" stroke-width="3" stroke-linecap="round"/>',
      motif: (a) => tile(140, 120, `<g fill="${a}" opacity=".1" transform="translate(16 20) scale(.55)"><path d="M4 24c9-9 21-8 28-1 7-7 19-8 28 1-1 16-11 23-20 18-4-2-5-7-8-7s-4 5-8 7C15 47 5 40 4 24z"/></g><g fill="#fff" opacity=".06" transform="translate(84 70) scale(.45) rotate(-14)"><path d="M4 24c9-9 21-8 28-1 7-7 19-8 28 1-1 16-11 23-20 18-4-2-5-7-8-7s-4 5-8 7C15 47 5 40 4 24z"/></g>`),
      wm: () => '<span class="wm-ghost" aria-hidden="true">Faker</span>Faker',
    },
    mafia: {
      name: 'Mafia', min: 4, tagline: 'The town sleeps. Someone doesn\'t.',
      text: 'Secret Mafia hide among the village, with a detective and a doctor. At night the Mafia choose someone to take. By day everyone talks and votes someone out. The big screen is the narrator.',
      bg: '#1b2440', deep: '#04070e', acc: '#f1e3bd', acc2: '#d0353a',
      emblem: '<ellipse cx="32" cy="44" rx="29" ry="8" class="w"/><path class="w" d="M14 43c0-14 4-25 9-27 4-2 6 3 9 3s5-5 9-3c5 2 9 13 9 27z"/><path class="r" d="M14.5 36h35l.5 7h-36z"/>',
      motif: () => tile(60, 60, '<path d="M50 0L38 22M20 30L8 52" stroke="#fff" stroke-width="1.4" opacity=".07"/>'),
      skyline: true,
      wm: () => 'Mafia',
    },
    likely: {
      name: 'Most likely to', min: 3, tagline: 'The group decides. No take-backs.',
      text: 'Who is most likely to get lost on a hike? Everyone votes for a player on their phone. Vote with the crowd to score a point.',
      bg: '#a3216a', deep: '#3a0624', acc: '#ffcd3c',
      emblem: '<path class="a" d="M8 46l-4-30 15 12 13-20 13 20 15-12-4 30z"/><rect x="8" y="49" width="48" height="7" rx="2" class="a"/><circle cx="32" cy="34" r="4" class="d"/>',
      motif: (a) => tile(150, 150, `<path fill="${a}" opacity=".16" d="M30 20l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/><path fill="#fff" opacity=".08" d="M112 94l2 5 5 .5-4 3.5 1 5-4-2.5-4 2.5 1-5-4-3.5 5-.5z"/>`),
      spot: true,
      wm: () => 'Most likely to<span class="wm-dots">…</span>',
    },
    wyr: {
      name: 'Would you rather', min: 2, tagline: 'Two doors. Pick one.',
      text: 'Two choices, one tap. See how the group splits, and score when you side with the majority.',
      bg: '#b8432f', deep: '#2f4fb0', acc: '#ffd23f', split: true,
      emblem: '<rect x="29" y="10" width="6" height="48" rx="2" class="w"/><path class="red" d="M30 14H10l-6 7 6 7h20z"/><path class="blue" d="M34 30h20l6 7-6 7H34z"/>',
      motif: () => tile(80, 80, '<text x="10" y="40" font-family="sans-serif" font-weight="800" font-size="26" fill="#fff" opacity=".06">' + (window.FW_LB && window.FW_LB.G ? 'أو' : 'or') + '</text>'),
      wm: () => '<span class="wm-a">Would you</span> <span class="wm-b">rather</span>',
    },
    truths: {
      name: 'Two truths and a lie', min: 3, tagline: 'Two are real. Spot the fake.',
      text: 'Everyone writes two true things and one lie about themselves. Then the group guesses each player\'s lie. Fool them to score.',
      bg: '#3f6e1f', deep: '#132406', acc: '#ff9cc0',
      emblem: '<rect x="6" y="8" width="52" height="12" rx="6" class="w"/><rect x="6" y="26" width="52" height="12" rx="6" class="w"/><rect x="6" y="44" width="52" height="12" rx="6" class="a" transform="rotate(-6 32 50)"/>',
      motif: (a) => tile(130, 110, `<path fill="#fff" opacity=".07" d="M14 16h40a8 8 0 018 8v10a8 8 0 01-8 8H30l-10 8v-8h-6a8 8 0 01-8-8V24a8 8 0 018-8z"/><path fill="${a}" opacity=".12" d="M76 62h36a7 7 0 017 7v9a7 7 0 01-7 7h-5v7l-9-7H76a7 7 0 01-7-7v-9a7 7 0 017-7z"/>`),
      wm: () => 'Two truths <span class="wm-lie">and a lie</span>',
    },
    bluff: {
      name: 'Fake answer', min: 3, tagline: 'Make it up. Make it believable.',
      text: 'A strange but true fact with a blank. Everyone writes a fake answer to fool the others, then tries to pick the real one.',
      bg: '#c2560f', deep: '#3d1802', acc: '#ffe7b8',
      emblem: '<rect x="6" y="10" width="52" height="44" rx="6" class="w" transform="rotate(-5 32 32)"/><path d="M14 42h22" class="ds" stroke-width="4" stroke-linecap="round" transform="rotate(-5 32 32)"/><path d="M40 22c0-5 4-8 8-8s8 3 8 7c0 5-7 6-7 11" class="as" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="49" cy="40" r="3" class="a"/>',
      motif: (a) => tile(120, 100, `<text x="10" y="40" font-family="sans-serif" font-weight="800" font-size="34" fill="${a}" opacity=".12">?</text><path d="M60 78h40" stroke="#fff" stroke-width="4" opacity=".07" stroke-linecap="round"/>`),
      wm: () => { let i = 0; return ['Fake', 'answer'].map((w) => `<span class="wm-word">${w.split('').map((c) => `<span class="wm-cut" style="--r:${[-6, 4, -3, 7, -5, 3, -7, 5, -4, 6][i++ % 10]}deg">${c}</span>`).join('')}</span>`).join(''); },
    },
    number: {
      name: 'Closest number', min: 2, tagline: 'Nobody knows. Guess closest.',
      text: 'A question with a number for an answer. Everyone types a guess, and the three closest score.',
      bg: '#2b2f99', deep: '#0b0d3d', acc: '#59e6e6',
      emblem: '<circle cx="32" cy="32" r="27" class="w"/><circle cx="32" cy="32" r="19" class="a"/><circle cx="32" cy="32" r="11" class="w"/><circle cx="32" cy="32" r="4" class="a"/><path d="M33 31L58 6" class="ds" stroke-width="3" stroke-linecap="round"/><path class="d" d="M52 4l8 0-2 8z"/>',
      motif: (a) => tile(48, 48, `<path d="M0 .5H48M.5 0V48" stroke="${a}" stroke-width="1" opacity=".1"/>`),
      ruler: true,
      wm: () => 'Closest <span class="wm-num">number</span>',
    },
    charades: {
      name: 'Charades', min: 3, tagline: 'No words. All drama.',
      text: 'One player acts out the word on their phone, without talking. Everyone shouts guesses, and the actor taps who got it.',
      bg: '#8c1b2e', deep: '#2a040c', acc: '#f5c451',
      emblem: '<path class="a" d="M4 6h56v8H4z"/><path class="red" d="M4 14h14c-2 14 2 30 6 44H4z"/><path class="red" d="M60 14H46c2 14-2 30-6 44h20z"/><circle cx="32" cy="38" r="7" class="w"/><path class="w" d="M24 58c0-8 4-12 8-12s8 4 8 12z"/>',
      motif: () => tile(40, 40, '<rect width="20" height="40" fill="#000" opacity=".12"/>'),
      curtains: true,
      wm: () => 'Charades',
    },
    draw: {
      name: 'Draw it', min: 3, tagline: 'You draw. They guess. Fast.',
      text: 'One player draws on their phone and the drawing appears live on the big screen. Everyone else types guesses. Faster guesses score more.',
      bg: '#28493f', deep: '#0f201b', acc: '#ffe36b',
      emblem: '<path class="a" d="M14 46L44 16l8 8-30 30-10 2z"/><path class="w" d="M44 16l5-5a3 3 0 014 0l4 4a3 3 0 010 4l-5 5z"/><path class="d" d="M12 56l2-10 8 8z"/><path d="M6 60c6-4 10 2 16-2" class="ws" stroke-width="3" fill="none" stroke-linecap="round"/>',
      motif: (a) => tile(220, 180, `<g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".08"><path d="M20 40c10-14 20 14 30 0s20 14 30 0"/><path d="M150 30l6 12 13 2-9 9 2 13-12-6-12 6 2-13-9-9 13-2z"/><path d="M60 130a14 14 0 1 0 14-14 9 9 0 1 1-9 9"/></g><path d="M150 140h40" stroke="${a}" stroke-width="4" stroke-linecap="round" opacity=".14"/>`),
      wm: () => 'Draw it'.split('').map((c, i) => (c === ' ' ? ' ' : `<span style="color:${['#ffe36b', '#ff9cc0', '#8fd3ff', '#b9f3a0', '#ffffff', '#ffb46b'][i % 6]}">${c}</span>`)).join(''),
    },
  };
  const ORDER = ['odd', 'faker', 'mafia', 'likely', 'wyr', 'truths', 'bluff', 'number', 'charades', 'draw'];
  const GROUPS = [['Secret roles', ['odd', 'faker', 'mafia']], ['Get to know each other', ['likely', 'wyr', 'truths']], ['Quick thinking', ['bluff', 'number']], ['Act it out', ['charades', 'draw']]];

  /** CSS custom properties for one game, for a style attribute or an element. */
  function vars(id) {
    const g = G[id] || G.odd;
    return { '--g-bg': g.bg, '--g-deep': g.deep, '--g-acc': g.acc, '--g-acc2': g.acc2 || g.acc, '--spark': g.acc, '--night': g.deep };
  }
  const varStyle = (id) => Object.entries(vars(id)).map(([k, v]) => `${k}:${v}`).join(';');

  /** The layered background for a game: pattern, scenery, then the colour field. */
  function background(id, skyH) {
    const g = G[id] || G.odd, L = [];
    if (g.skyline) L.push(`${svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="200" viewBox="0 0 1200 200" preserveAspectRatio="none"><path fill="#000" opacity=".55" d="M0 200V120h60V80h40v40h30V60h50v60h40V100h50v20h30V40h60v80h40V90h40v30h50V70h30v50h40V110h60V50h50v70h40V90h30v30h50V60h40v60h40v80z"/><g fill="#f1e3bd" opacity=".5"><rect x="275" y="60" width="8" height="8"/><rect x="295" y="80" width="8" height="8"/><rect x="745" y="70" width="8" height="8"/><rect x="152" y="80" width="6" height="6"/><rect x="1080" y="80" width="8" height="8"/></g></svg>')} bottom / 100% ${skyH || '26vh'} no-repeat`);
    if (g.curtains) L.push('linear-gradient(90deg, rgba(0,0,0,.45), transparent 9%, transparent 91%, rgba(0,0,0,.45))');
    if (g.spot) L.push('radial-gradient(ellipse 40% 80% at 18% -10%, rgba(255,255,255,.14), transparent 70%), radial-gradient(ellipse 40% 80% at 82% -10%, rgba(255,205,60,.14), transparent 70%)');
    if (g.ruler) L.push(`${svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="34"><path d="M.5 34V0M10.5 34V22M20.5 34V12M30.5 34V22" stroke="#59e6e6" stroke-width="1.5" opacity=".35"/></svg>')} bottom left / 40px 34px repeat-x`);
    L.push(`${g.motif(g.acc)} repeat`);
    if (g.split) L.push(`linear-gradient(100deg, ${g.bg} 0 50%, ${g.deep} 50% 100%)`);
    else L.push(`radial-gradient(ellipse 120% 90% at 50% 0%, ${g.bg} 0%, ${g.deep} 75%)`);
    return L.join(', ');
  }

  const emblem = (id, size) => `<svg class="pg-emb" width="${size || 64}" height="${size || 64}" viewBox="0 0 64 64" aria-hidden="true">${(G[id] || G.odd).emblem}</svg>`;
  const wordmark = (id, tag) => `<${tag || 'div'} class="pg-wm wm-${id}">${(G[id] || G.odd).wm()}</${tag || 'div'}>`;

  /** Dress the page (or one element) in a game's identity. */
  function apply(id, el) {
    el = el || document.body;
    const v = vars(id);
    for (const k in v) el.style.setProperty(k, v[k]);
    el.style.background = background(id);
    el.style.backgroundAttachment = 'fixed';
    el.dataset.g = id;
    el.classList.add('pg-themed');
  }

  /* Arabic or Lebanese names (from lb.js). Arabic letters join, so effects work on whole words, never single letters. */
  if (window.FW_LB && window.FW_LB.G) {
    const L = window.FW_LB.G, cols = ['#ffe36b', '#ff9cc0', '#8fd3ff', '#b9f3a0', '#ffffff', '#ffb46b'];
    for (const id in L) {
      const g = G[id]; if (!g) continue;
      const [name, tagline, text, wm, cut] = L[id], label = wm || name;
      Object.assign(g, { name, tagline }); if (text) g.text = text;
      if (id === 'bluff') g.wm = () => (cut || label.split(' ')).map((w, i) => `<span class="wm-word"><span class="wm-cut" style="--r:${[-5, 4, -3, 6][i % 4]}deg">${w}</span></span>`).join(' ');
      else if (id === 'draw') g.wm = () => label.split(' ').map((w, i) => `<span style="color:${cols[i % 6]}">${w}</span>`).join(' ');
      else g.wm = () => label;
    }
    if (window.FW_LB.GROUPS) GROUPS.forEach((gr) => { gr[0] = window.FW_LB.GROUPS[gr[0]] || gr[0]; });
  }
  window.FW_GAMES = { G, ORDER, GROUPS, vars, varStyle, background, emblem, wordmark, apply };
})();
