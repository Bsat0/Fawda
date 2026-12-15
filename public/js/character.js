/* Fawda characters: full-body figures built from parts.
   A character is stored as "~" + 10 base-36 digits:
   background, skin, hair, hair colour, eyes, mouth, outfit, outfit colour, hat, extra. */
(function () {
  const C = {};
  C.PARTS = [
    { key: 'bg', label: 'Background', colors: ['#dce6f5', '#d9efe4', '#f6e3cf', '#ead9f2', '#f5d9dd', '#d6eef0', '#ece7d3', '#e3e6ea', '#1f3a5f', '#2d4a3e'] },
    { key: 'skin', label: 'Skin', colors: ['#f6d7bf', '#eec4a1', '#dca47c', '#c2865a', '#9a6440', '#6e452b'] },
    { key: 'hair', label: 'Hair', names: ['Short', 'Side part', 'Buzz cut', 'Curly', 'Long', 'Bun', 'Ponytail', 'Spiky', 'Bald'] },
    { key: 'hairColor', label: 'Hair colour', colors: ['#1e1b1a', '#3b2a20', '#6b4426', '#a8683a', '#d8b26b', '#b4462f', '#8a8f98'] },
    { key: 'eyes', label: 'Eyes', names: ['Calm', 'Happy', 'Wide', 'Wink', 'Focused'] },
    { key: 'mouth', label: 'Mouth', names: ['Smile', 'Grin', 'Surprised', 'Neutral', 'Smirk'] },
    { key: 'outfit', label: 'Outfit', names: ['Scout uniform', 'T-shirt', 'Hoodie', 'Sports jersey', 'Suit and tie', 'Jacket', 'Sweater'] },
    { key: 'outfitColor', label: 'Outfit colour', colors: ['#2f5d8a', '#3d6b4f', '#b8a27a', '#8a2f3b', '#2b2f3a', '#d0d4da', '#c7792a', '#5b4b8a', '#2a7f86', '#c9a227'] },
    { key: 'hat', label: 'Hat', names: ['None', 'Scout hat', 'Cap', 'Beanie', 'Beret', 'Headscarf', 'Headphones'] },
    { key: 'extra', label: 'Extras', names: ['None', 'Glasses', 'Sunglasses', 'Scout sash', 'Medal', 'Backpack'] },
  ];
  const size = (p) => (p.colors || p.names).length;
  const ALPHA = '0123456789abcdefghijklmnopqrstuvwxyz';

  C.decode = function (code) {
    const s = String(code || '');
    if (s[0] !== '~' || s.length < 11) return null;
    const o = {};
    C.PARTS.forEach((p, i) => { const n = ALPHA.indexOf(s[i + 1]); o[p.key] = n >= 0 && n < size(p) ? n : 0; });
    return o;
  };
  C.encode = (o) => '~' + C.PARTS.map((p) => ALPHA[Math.min(size(p) - 1, Math.max(0, o[p.key] | 0))]).join('');
  C.random = function () {
    const o = {};
    C.PARTS.forEach((p) => { o[p.key] = Math.floor(Math.random() * size(p)); });
    if (Math.random() < 0.6) o.hat = 0;
    if (Math.random() < 0.5) o.extra = 0;
    return C.encode(o);
  };

  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = (c) => Math.round(Math.min(255, Math.max(0, k < 0 ? c * (1 + k) : c + (255 - c) * k)));
    return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((c) => f(c).toString(16).padStart(2, '0')).join('');
  }
  const light = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150; };

  const INK = '#1d2433';

  /** SVG markup. opts.crop: 'bust' (head and shoulders) or 'full'. opts.bg: false to leave out the background. */
  C.svg = function (code, opts) {
    opts = opts || {};
    const o = C.decode(code) || C.decode(C.fallback(code));
    const P = (k) => C.PARTS.find((p) => p.key === k);
    const skin = P('skin').colors[o.skin], skinD = shade(skin, -0.14);
    const hairC = P('hairColor').colors[o.hairColor], hairD = shade(hairC, -0.25);
    const cloth = P('outfitColor').colors[o.outfitColor], clothD = shade(cloth, -0.22), clothL = shade(cloth, 0.18);
    const bg = P('bg').colors[o.bg];
    const accent = ['#c8372d', '#e0a526', '#2f5d8a', '#f2f2f2', '#3d6b4f', '#7a2f8a'][(o.outfitColor + 3) % 6];
    const pants = o.outfit === 0 ? shade(cloth, -0.38) : o.outfit === 4 ? clothD : '#2c3444';
    const scarf = o.hat === 5, hatN = o.hat;
    // layers are kept in groups so the page can move them (breathe, blink, wave, jump)
    const B = { hb: [], back: [], legs: [], al: [], ar: [], body: [], head: [], eyes: [], mouth: [] };
    let into = 'back';
    const add = (s) => B[into].push(s);

    // back layers: long hair, ponytail, headscarf drape, backpack
    if (o.extra === 5) add(`<rect x="28" y="76" width="64" height="40" rx="10" fill="${shade('#5a6b4a', 0)}"/>`);
    into = 'hb';
    if (scarf) add(`<path d="M32 56 Q28 16 60 16 Q92 16 88 56 L92 84 Q60 96 28 84Z" fill="${accent === '#f2f2f2' ? '#d9d4cc' : shade(accent, -0.1)}"/>`);
    else if (o.hair === 4) add(`<path d="M34 50 Q31 18 60 18 Q89 18 86 50 L89 88 Q74 94 60 91 Q46 94 31 88Z" fill="${hairD}"/>`);
    else if (o.hair === 6) add(`<path d="M80 34 Q102 42 94 78 Q90 64 80 52Z" fill="${hairD}"/>`);

    // legs + shoes
    into = 'legs';
    add(`<rect x="39" y="114" width="20" height="34" rx="5" fill="${pants}"/><rect x="61" y="114" width="20" height="34" rx="5" fill="${pants}"/>`);
    add(`<path d="M36 152 Q36 144 44 144 L59 144 L59 153 L38 153Z" fill="${INK}"/><path d="M61 144 L76 144 Q84 144 84 152 L82 153 L61 153Z" fill="${INK}"/>`);
    // arms + hands
    const sleeve = o.outfit === 1 || o.outfit === 3 ? null : cloth;
    [['al', 21], ['ar', 86]].forEach(([k, x]) => {
      B[k].push(`<rect x="${x}" y="76" width="13" height="40" rx="6.5" fill="${sleeve || skin}"/>`);
      if (!sleeve) B[k].push(`<rect x="${x}" y="76" width="13" height="16" rx="6" fill="${cloth}"/>`);
      B[k].push(`<circle cx="${x + 6.5}" cy="117" r="5.5" fill="${skin}"/>`);
    });
    // neck + torso
    into = 'body';
    add(`<rect x="53" y="62" width="14" height="14" rx="4" fill="${skinD}"/>`);
    add(`<path d="M33 120 L33 87 Q33 73 48 71 L72 71 Q87 73 87 87 L87 120Z" fill="${cloth}"/>`);
    add(`<path d="M33 112 L87 112 L87 120 L33 120Z" fill="${clothD}" opacity=".35"/>`);

    // outfit details
    switch (o.outfit) {
      case 0: // scout uniform: collar, neckerchief, woggle, pockets, shoulder badge
        add(`<path d="M47 71 L60 80 L54 88Z M73 71 L60 80 L66 88Z" fill="${clothL}"/>`);
        add(`<path d="M46 71 L74 71 L60 99Z" fill="${accent}"/><path d="M46 71 L74 71 L71 74 L49 74Z" fill="${shade(accent, -0.2)}"/>`);
        add(`<circle cx="60" cy="84" r="3.6" fill="none" stroke="#7a5a2e" stroke-width="2.2"/>`);
        add(`<rect x="38" y="90" width="13" height="11" rx="2" fill="${clothD}" opacity=".55"/><rect x="69" y="90" width="13" height="11" rx="2" fill="${clothD}" opacity=".55"/>`);
        add(`<path d="M38 90 L51 90 L51 94 L38 94Z M69 90 L82 90 L82 94 L69 94Z" fill="${clothD}"/>`);
        B.ar.push(`<circle cx="92.5" cy="86" r="3.4" fill="#e0a526" stroke="${clothD}" stroke-width="1"/>`);
        add(`<rect x="33" y="112" width="54" height="5" fill="#5a4026"/><rect x="56" y="111.5" width="8" height="6" rx="1" fill="#c9a227"/>`);
        break;
      case 1: // t-shirt
        add(`<path d="M51 71 Q60 80 69 71Z" fill="${skinD}"/>`);
        break;
      case 2: // hoodie
        add(`<path d="M44 72 Q60 90 76 72 Q72 64 60 64 Q48 64 44 72Z" fill="${clothD}"/>`);
        add(`<path d="M55 80 L54 94 M65 80 L66 94" stroke="${clothL}" stroke-width="1.6" stroke-linecap="round"/>`);
        add(`<path d="M44 100 L76 100 L72 112 L48 112Z" fill="${clothD}" opacity=".45"/>`);
        break;
      case 3: { // jersey
        const t = light(cloth) ? INK : '#fff';
        add(`<path d="M52 71 L60 81 L68 71Z" fill="${skinD}"/><path d="M50 71 L60 83 L70 71" fill="none" stroke="${t}" stroke-width="2"/>`);
        B.al.push(`<rect x="21" y="86" width="13" height="3" fill="${t}" opacity=".8"/>`); B.ar.push(`<rect x="86" y="86" width="13" height="3" fill="${t}" opacity=".8"/>`);
        add(`<text x="60" y="106" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="17" fill="${t}">${(o.bg * 3 + o.skin + 1) % 23 + 1}</text>`);
        break; }
      case 4: // suit and tie
        add(`<path d="M50 71 L70 71 L60 104Z" fill="#f4f4f2"/>`);
        add(`<path d="M58.2 75 L61.8 75 L63.4 96 L60 101 L56.6 96Z" fill="${accent === '#f2f2f2' ? '#8a2f3b' : accent}"/>`);
        add(`<path d="M49 71 L58 98 L52 86 L46 84 L50 78Z M71 71 L62 98 L68 86 L74 84 L70 78Z" fill="${clothD}"/>`);
        add(`<circle cx="60" cy="108" r="1.4" fill="${clothD}"/>`);
        break;
      case 5: // open jacket over a tee
        add(`<rect x="51" y="71" width="18" height="49" fill="#eceae4"/><path d="M51 71 L51 120 M69 71 L69 120" stroke="${clothD}" stroke-width="2"/>`);
        add(`<path d="M47 71 L54 71 L51 86Z M73 71 L66 71 L69 86Z" fill="${clothD}"/>`);
        break;
      case 6: // sweater
        add(`<path d="M50 71 Q60 82 70 71" fill="none" stroke="${clothD}" stroke-width="3"/>`);
        add(`<path d="M37 94 L83 94" stroke="${clothL}" stroke-width="3" stroke-dasharray="3 3"/>`);
        break;
    }
    // extras on the body
    if (o.extra === 3) add(`<path d="M35 77 L44 72 L87 110 L87 120 L80 120Z" fill="#5f7340"/>${[[48, 84], [58, 93], [68, 102]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3" fill="${['#e0a526', '#c8372d', '#2f80ed'][i]}"/>`).join('')}`);
    if (o.extra === 4) add(`<path d="M52 71 L60 90 L68 71" fill="none" stroke="#2f5d8a" stroke-width="4"/><circle cx="60" cy="94" r="6" fill="#e0a526" stroke="#b5841a" stroke-width="1.5"/>`);
    if (o.extra === 5) add(`<path d="M40 72 L42 112 M80 72 L78 112" stroke="#4a5a3a" stroke-width="5" stroke-linecap="round"/>`);

    // head
    into = 'head';
    add(`<circle cx="36" cy="50" r="5" fill="${skinD}"/><circle cx="84" cy="50" r="5" fill="${skinD}"/>`);
    add(`<ellipse cx="60" cy="47" rx="23.5" ry="25" fill="${skin}"/>`);

    // hair on top of the head
    const H = {
      0: `M35 50 Q33 21 60 21 Q87 21 85 50 Q81 36 60 34 Q40 35 35 50Z`,
      1: `M35 50 Q32 19 62 20 Q89 22 85 50 Q84 37 75 32 Q63 40 44 37 Q38 41 35 50Z`,
      2: `M37 44 Q38 25 60 25 Q82 25 83 44 Q74 33 60 33 Q46 33 37 44Z`,
      4: `M35 52 Q33 20 60 20 Q87 20 85 52 Q82 34 66 32 Q56 38 40 38 Q36 44 35 52Z`,
      5: `M35 50 Q33 21 60 21 Q87 21 85 50 Q81 36 60 34 Q40 35 35 50Z`,
      6: `M35 50 Q33 21 60 21 Q87 21 85 50 Q81 36 60 34 Q40 35 35 50Z`,
      7: `M35 49 L35 31 L44 35 L45 20 L54 30 L60 15 L66 30 L75 20 L76 35 L85 31 L85 49 Q77 37 60 36 Q43 37 35 49Z`,
    };
    if (!scarf && hatN !== 1 && hatN !== 3) {
      if (o.hair === 3) add([[40, 36, 9], [50, 27, 10], [62, 24, 10], [74, 28, 10], [82, 37, 8], [36, 46, 6], [85, 46, 6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${hairC}"/>`).join(''));
      else if (H[o.hair]) add(`<path d="${H[o.hair]}" fill="${hairC}"${o.hair === 2 ? ' opacity=".85"' : ''}/>`);
      if (o.hair === 5) add(`<circle cx="60" cy="18" r="9" fill="${hairC}"/>`);
    }
    if (scarf) add(`<path d="M35 60 Q33 23 60 23 Q87 23 85 60" fill="none" stroke="${accent === '#f2f2f2' ? '#e6e1d8' : accent}" stroke-width="7"/>`);

    // face
    const eye = (x) => {
      switch (o.eyes) {
        case 1: return `<path d="M${x - 3.5} 51 Q${x} 46.5 ${x + 3.5} 51" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`;
        case 2: return `<circle cx="${x}" cy="49.5" r="4.6" fill="#fff"/><circle cx="${x}" cy="50" r="2.6" fill="${INK}"/>`;
        case 3: return x < 60 ? `<circle cx="${x}" cy="50" r="2.8" fill="${INK}"/>` : `<path d="M${x - 3.5} 50 Q${x} 53 ${x + 3.5} 50" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`;
        case 4: return `<ellipse cx="${x}" cy="50.5" rx="3.2" ry="2.2" fill="${INK}"/>`;
        default: return `<circle cx="${x}" cy="50" r="2.8" fill="${INK}"/>`;
      }
    };
    B.eyes.push(eye(51) + eye(69));
    const browY = o.eyes === 4 ? 44 : 42.5;
    add(`<path d="M46.5 ${browY + 0.6} L55 ${browY - 0.6} M65 ${browY - 0.6} L73.5 ${browY + 0.6}" stroke="${scarf ? INK : hairD}" stroke-width="2.2" stroke-linecap="round" opacity=".85"/>`);
    add(`<path d="M60 52 Q62.5 56 59 57.5" fill="none" stroke="${skinD}" stroke-width="1.8" stroke-linecap="round"/>`);
    into = 'mouth';
    switch (o.mouth) {
      case 1: add(`<path d="M52 60 Q60 70 68 60Z" fill="${INK}"/><path d="M53.5 60.5 L66.5 60.5 L65.5 62.5 L54.5 62.5Z" fill="#fff"/>`); break;
      case 2: add(`<ellipse cx="60" cy="63" rx="3.6" ry="4.4" fill="${INK}"/>`); break;
      case 3: add(`<path d="M55 62 L65 62" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`); break;
      case 4: add(`<path d="M54 62.5 Q62 64.5 67 59.5" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`); break;
      default: add(`<path d="M53 60 Q60 66.5 67 60" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`);
    }
    into = 'head2';
    B.head2 = [];
    // glasses
    if (o.extra === 1) add(`<g fill="none" stroke="${INK}" stroke-width="1.8"><rect x="44.5" y="44.5" width="13" height="10" rx="3.5"/><rect x="62.5" y="44.5" width="13" height="10" rx="3.5"/><path d="M57.5 48.5 Q60 46.5 62.5 48.5 M44.5 48 L37 46 M75.5 48 L83 46"/></g>`);
    if (o.extra === 2) add(`<g><rect x="44" y="44.5" width="14" height="9.5" rx="3.5" fill="${INK}"/><rect x="62" y="44.5" width="14" height="9.5" rx="3.5" fill="${INK}"/><path d="M58 48 L62 48 M44 47.5 L37 46 M76 47.5 L83 46" stroke="${INK}" stroke-width="1.8"/></g>`);

    // hats
    switch (hatN) {
      case 1: add(`<ellipse cx="60" cy="32" rx="36" ry="7" fill="#9b7a48"/><path d="M41 32 Q42 13 52 11 Q60 16 68 11 Q78 13 79 32Z" fill="#b08d57"/><path d="M41 28 L79 28 L79 32 L41 32Z" fill="#5a4026"/><path d="M60 13 L60 24" stroke="#8c6d3f" stroke-width="2"/>`); break;
      case 2: add(`<path d="M35 40 Q35 19 60 19 Q85 19 85 40Z" fill="${clothD}"/><path d="M58 37 L97 39 Q94 45 60 43Z" fill="${shade(clothD, -0.2)}"/><circle cx="60" cy="20" r="2.2" fill="${shade(clothD, -0.3)}"/>`); break;
      case 3: add(`<path d="M34 42 Q34 14 60 14 Q86 14 86 42Z" fill="${accent === '#f2f2f2' ? '#8a8f98' : accent}"/><rect x="33" y="36" width="54" height="9" rx="4" fill="${shade(accent === '#f2f2f2' ? '#8a8f98' : accent, -0.22)}"/><circle cx="60" cy="13" r="5" fill="${shade(accent, 0.25)}"/>`); break;
      case 4: add(`<ellipse cx="56" cy="27" rx="27" ry="9" fill="${accent === '#f2f2f2' ? INK : accent}" transform="rotate(-10 56 27)"/><circle cx="56" cy="18" r="2.4" fill="${INK}"/>`); break;
      case 6: add(`<path d="M34 50 Q32 17 60 17 Q88 17 86 50" fill="none" stroke="${INK}" stroke-width="5"/><rect x="28" y="42" width="11" height="17" rx="5" fill="${INK}"/><rect x="81" y="42" width="11" height="17" rx="5" fill="${INK}"/><rect x="30" y="45" width="7" height="11" rx="3" fill="${accent}"/><rect x="83" y="45" width="7" height="11" rx="3" fill="${accent}"/>`); break;
    }

    const crop = opts.crop === 'full' ? '0 0 120 160' : '14 8 92 92';
    const bgEl = opts.bg === false ? '' : opts.crop === 'full'
      ? `<rect x="0" y="0" width="120" height="160" rx="14" fill="${bg}"/><ellipse cx="60" cy="154" rx="34" ry="5" fill="#000" opacity=".1"/>`
      : `<rect x="14" y="8" width="92" height="92" fill="${bg}"/>`;
    const j = (k) => B[k].join('');
    // a wide-open cheering mouth, shown only while the character celebrates
    const cheerMouth = `<g class="qc-mo"><path d="M51.5 59 Q60 73 68.5 59Z" fill="${INK}"/><path d="M53 59.6 L67 59.6 L66 62 L54 62Z" fill="#fff"/><ellipse cx="60" cy="66.6" rx="4.2" ry="2.4" fill="#d9534f"/></g>`;
    const fig = `<g class="qc-fig"><g class="qc-hb">${j('hb')}</g>${j('back')}<g class="qc-legs">${j('legs')}</g><g class="qc-al">${j('al')}</g><g class="qc-ar">${j('ar')}</g>${j('body')}<g class="qc-head">${j('head')}<g class="qc-eyes">${j('eyes')}</g><g class="qc-mouth">${j('mouth')}</g>${cheerMouth}${j('head2')}</g></g>`;
    return `<svg viewBox="${crop}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${bgEl}${fig}</svg>`;
  };

  /** Old emoji avatars still turn into a stable character. */
  C.fallback = function (code) {
    let h = 7;
    for (const ch of String(code || '?')) h = (h * 31 + ch.codePointAt(0)) >>> 0;
    const o = {};
    C.PARTS.forEach((p) => { o[p.key] = h % size(p); h = Math.floor(h / size(p)) + 13; });
    o.hat = 0; o.extra = 0;
    return C.encode(o);
  };

  window.FWChar = C; window.QSChar = C;
})();
