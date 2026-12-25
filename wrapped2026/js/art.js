// Original vector art for Banno's Diary Wrapped 2026 — every object is a separate SVG so it can move on its own.
(function (g) {
  let n = 0; const uid = (p) => `${p}${++n}`;

  // 4-point sparkle
  const sparkle = (c = '#fff') => `<svg viewBox="-12 -12 24 24" class="art-sparkle"><path fill="${c}" d="M0-12C1 -3 3-1 12 0 3 1 1 3 0 12-1 3-3 1-12 0-3-1-1-3 0-12z"/></svg>`;

  // Soft layered cloud. tone: 'mint' | 'lav' | 'pearl' | 'gold'
  const TONES = { mint: ['#e9fbf7', '#bfe8e0', '#8fcfc7'], lav: ['#f4f0ff', '#cfc4f5', '#9c8fd8'], pearl: ['#ffffff', '#e6ecff', '#b9c4ee'], gold: ['#fff6dc', '#f6dc96', '#d9ae4f'] };
  function cloud(tone = 'pearl', seed = 1) {
    return `<img class="art-cloud tone-${TONES[tone] ? tone : 'pearl'}${seed % 2 ? '' : ' flip'}" src="assets/cloud.webp" alt="" draggable="false">`;
  }

  // Fantasy arched gateway with glowing glass
  function door(tint = '#b9a8ff') {
    const id = uid('dr');
    return `<svg viewBox="0 0 200 300" class="art-door"><defs>
      <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".55" stop-color="${tint}" stop-opacity=".75"/><stop offset="1" stop-color="#6d7fe0" stop-opacity=".55"/></linearGradient>
      <linearGradient id="${id}f" x1="0" x2="1"><stop offset="0" stop-color="#f3eaff"/><stop offset=".5" stop-color="#ffffff"/><stop offset="1" stop-color="#cfd8ff"/></linearGradient>
      <radialGradient id="${id}h" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
      <ellipse cx="100" cy="170" rx="120" ry="150" fill="url(#${id}h)"/>
      <path d="M20 300V110A80 80 0 0 1 180 110V300z" fill="url(#${id}f)"/>
      <path d="M36 292V112A64 64 0 0 1 164 112V292z" fill="url(#${id}g)"/>
      <g stroke="#fff" stroke-width="3" fill="none" opacity=".9"><path d="M100 48V292M36 170H164M36 230H164"/><circle cx="100" cy="112" r="30"/><circle cx="100" cy="112" r="12"/></g>
      <g fill="#fff">${[[68, 200], [132, 200], [68, 262], [132, 262]].map(([x, y]) => `<path transform="translate(${x} ${y}) scale(.9)" d="M0-12C1-3 3-1 12 0 3 1 1 3 0 12-1 3-3 1-12 0-3-1-1-3 0-12z"/>`).join('')}</g></svg>`;
  }

  // Film reel (spinning part separate via class)
  function reel(c = '#cfd6ff') {
    const id = uid('rl');
    const holes = Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3; return `<circle cx="${50 + Math.cos(a) * 26}" cy="${50 + Math.sin(a) * 26}" r="10" fill="#1b1740"/>`; }).join('');
    return `<svg viewBox="0 0 100 100" class="art-reel"><defs><radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="${c}"/><stop offset="1" stop-color="#7d86c9"/></radialGradient></defs>
      <g class="spin"><circle cx="50" cy="50" r="46" fill="url(#${id})" stroke="#fff" stroke-width="2"/>${holes}<circle cx="50" cy="50" r="7" fill="#fff"/><circle cx="50" cy="50" r="3" fill="#1b1740"/></g></svg>`;
  }

  // Horizontal film strip with frames; frames = array of inner HTML (img or svg) or empty
  function filmStrip(frames = 6) {
    const list = Array.isArray(frames) ? frames : Array.from({ length: frames }, () => '');
    return `<div class="film-strip">${list.map(f => `<div class="ff">${f || ''}</div>`).join('')}</div>`;
  }

  // Ornate floating clock with separate hands
  function clock() {
    const id = uid('ck');
    const nums = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    const t = nums.map((s, i) => { const a = (i * 30 - 90) * Math.PI / 180; return `<text x="${100 + Math.cos(a) * 70}" y="${100 + Math.sin(a) * 70 + 5}" text-anchor="middle">${s}</text>`; }).join('');
    const ticks = Array.from({ length: 60 }, (_, i) => `<line x1="100" y1="16" x2="100" y2="${i % 5 ? 21 : 26}" transform="rotate(${i * 6} 100 100)"/>`).join('');
    return `<svg viewBox="0 0 200 200" class="art-clock"><defs>
      <radialGradient id="${id}f" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#fffdf6"/><stop offset="1" stop-color="#e9e1cc"/></radialGradient>
      <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset=".5" stop-color="#d4a540"/><stop offset="1" stop-color="#fff0b0"/></linearGradient></defs>
      <circle cx="100" cy="100" r="98" fill="url(#${id}r)"/><circle cx="100" cy="100" r="90" fill="url(#${id}f)"/>
      <g stroke="#7a6a45" stroke-width="1.4">${ticks}</g>
      <g font-family="Cinzel,serif" font-size="13" fill="#5b4a2a">${t}</g>
      <g class="hand-h"><path d="M97 100L100 52 103 100z" fill="#3b2f1c"/></g>
      <g class="hand-m"><path d="M98.5 100L100 30 101.5 100z" fill="#3b2f1c"/></g>
      <circle cx="100" cy="100" r="5" fill="#d4a540" stroke="#3b2f1c"/></svg>`;
  }

  // Faceted crystal star; gold or ice
  function crystalStar(kind = 'gold', points = 8) {
    const id = uid('cs');
    const cols = kind === 'gold' ? ['#fffbe8', '#ffe08a', '#e8b443', '#b98320'] : ['#ffffff', '#dfe8ff', '#a9b9f5', '#7f8ee0'];
    const R = 48, r = 18, facets = [];
    for (let i = 0; i < points * 2; i++) {
      const a0 = (i * Math.PI) / points - Math.PI / 2, a1 = ((i + 1) * Math.PI) / points - Math.PI / 2;
      const p0 = i % 2 ? r : R, p1 = (i + 1) % 2 ? r : R;
      const x0 = 50 + Math.cos(a0) * p0, y0 = 50 + Math.sin(a0) * p0, x1 = 50 + Math.cos(a1) * p1, y1 = 50 + Math.sin(a1) * p1;
      facets.push(`<path d="M50 50L${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}z" fill="${cols[(i % 4)]}"/>`);
    }
    return `<svg viewBox="0 0 100 100" class="art-crystal"><defs><radialGradient id="${id}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${cols[1]}" stop-opacity=".8"/><stop offset="1" stop-color="${cols[1]}" stop-opacity="0"/></radialGradient></defs>
      <circle cx="50" cy="50" r="50" fill="url(#${id})"/><g stroke="#fff" stroke-width=".6" stroke-opacity=".7">${facets.join('')}</g><circle cx="44" cy="40" r="4" fill="#fff" opacity=".9"/></svg>`;
  }

  // Jigsaw piece outline (tabs on given sides: [top,right,bottom,left] 1=out,-1=in,0=flat)
  function piecePath(s = [1, 1, -1, -1], w = 100) {
    const k = w / 100, t = (dir, x0, y0, dx, dy) => {
      if (!dir) return `L${x0 + dx * 100 * k} ${y0 + dy * 100 * k}`;
      const nx = -dy * dir, ny = dx * dir, P = (u, v) => `${x0 + (dx * u + nx * v) * k} ${y0 + (dy * u + ny * v) * k}`;
      return `L${P(35, 0)}C${P(38, -14)} ${P(28, -26)} ${P(50, -26)}C${P(72, -26)} ${P(62, -14)} ${P(65, 0)}L${P(100, 0)}`;
    };
    return `M0 0${t(s[0], 0, 0, 1, 0)}${t(s[1], 100 * k, 0, 0, 1)}${t(s[2], 100 * k, 100 * k, -1, 0)}${t(s[3], 0, 100 * k, 0, -1)}z`;
  }

  function book() {
    const id = uid('bk');
    const lines = (x) => Array.from({ length: 7 }, (_, i) => `<line x1="${x}" y1="${48 + i * 12}" x2="${x + 70}" y2="${46 + i * 12}"/>`).join('');
    return `<svg viewBox="0 0 220 150" class="art-book"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#ece6ff"/><stop offset=".48" stop-color="#ffffff"/><stop offset=".5" stop-color="#d9d2f7"/><stop offset=".52" stop-color="#ffffff"/><stop offset="1" stop-color="#e6ecff"/></linearGradient></defs>
      <path d="M10 30Q60 14 110 32 160 14 210 30V136Q160 120 110 138 60 120 10 136z" fill="#8f83d6"/>
      <path d="M16 26Q62 10 110 28 158 10 204 26V128Q158 112 110 130 62 112 16 128z" fill="url(#${id})"/>
      <g stroke="#b9b0e6" stroke-width="1.2">${lines(28)}${lines(122)}</g></svg>`;
  }

  const plane = (c = '#ffffff') => `<svg viewBox="0 0 60 40" class="art-plane"><path d="M2 20L58 2 40 38 28 24z" fill="${c}"/><path d="M28 24L58 2 22 30z" fill="#d6dcff"/><path d="M2 20L28 24 22 30z" fill="#eef1ff"/></svg>`;

  function envelope() {
    const id = uid('ev');
    return `<div class="art-envelope">
      <svg class="env-back" viewBox="0 0 300 200"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6f1ff"/><stop offset=".5" stop-color="#d9d0ff"/><stop offset="1" stop-color="#f7e9c8"/></linearGradient></defs><rect width="300" height="200" rx="14" fill="url(#${id})"/></svg>
      <div class="env-card"></div>
      <svg class="env-front" viewBox="0 0 300 200"><path d="M0 200L150 96 300 200z" fill="#ece4ff"/><path d="M0 0L150 110 0 200z" fill="#e2d9ff"/><path d="M300 0L150 110 300 200z" fill="#e2d9ff"/>
        <g transform="translate(150 118)"><circle r="18" fill="#d4a540"/><path fill="#fff7d6" d="M0-11C1-3 3-1 11 0 3 1 1 3 0 11-1 3-3 1-11 0-3-1-1-3 0-11z"/></g></svg>
      <svg class="env-flap" viewBox="0 0 300 120"><path d="M0 0H300L150 112z" fill="#cfc3ff"/><path d="M0 0H300L150 112z" fill="none" stroke="#fff" stroke-opacity=".6"/></svg>
    </div>`;
  }

  const ribbon = (c = '#f2c14e') => `<svg viewBox="0 0 400 60" class="art-ribbon" preserveAspectRatio="none"><path d="M0 30C80 0 140 60 200 30S320 0 400 30" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round"/></svg>`;

  // Abstract memory placeholder frame (no people) — used when no real photo
  // a frame with no photo in it: a small night sky of its own (moon, hills or clouds, a constellation)
  function memoryArt(seed = 1) {
    const id = uid('ma'), k = Math.abs(seed) % 6, r = (n) => ((seed * 73 + n * 151) % 97) / 97;
    const [a, b, c] = [['#1b1a55', '#6a54b8', '#8f7ad6'], ['#14204f', '#3f6fae', '#6fa3cf'], ['#2a1850', '#9a5aa8', '#c98ac0'], ['#101a48', '#4a4fb0', '#7d86dc'], ['#241a4a', '#b0776a', '#dba68a'], ['#0f2444', '#3f8f9a', '#7cc4c0']][k];
    const P = [0, 1, 2, 3].map((n) => [14 + n * 23 + r(n) * 9, 18 + r(n + 4) * 30]), mx = 24 + r(9) * 50;
    const low = k % 2 ? `<path d="M0 82Q22 ${60 + r(5) * 12} 46 76T100 68V100H0z" fill="${c}" opacity=".55"/><path d="M0 92Q30 ${74 + r(6) * 8} 62 88T100 82V100H0z" fill="${a}" opacity=".55"/>`
      : `<g fill="${c}" opacity=".6"><circle cx="${12 + r(5) * 10}" cy="92" r="16"/><circle cx="36" cy="${94 - r(6) * 6}" r="19"/><circle cx="62" cy="95" r="17"/><circle cx="${84 + r(7) * 8}" cy="90" r="18"/></g>`;
    return `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
      <rect width="100" height="100" fill="url(#${id})"/><circle cx="${mx}" cy="56" r="17" fill="#fff" opacity=".08"/><circle cx="${mx}" cy="56" r="10" fill="#ffeec2" opacity=".9"/><circle cx="${mx + 4.5}" cy="53" r="8.6" fill="${b}" opacity="${k < 3 ? .95 : 0}"/>
      ${low}<polyline points="${P.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#ffe9b0" stroke-width=".6" opacity=".5"/>
      ${P.map((p, n) => `<circle cx="${p[0]}" cy="${p[1]}" r="${n % 2 ? 1.2 : 1.8}" fill="#fff"/>`).join('')}</svg>`;
  }

  g.Art = { sparkle, cloud, door, reel, filmStrip, clock, crystalStar, piecePath, book, plane, envelope, ribbon, memoryArt };
})(window);
