// The whole sky is one canvas: painted clouds, a star field one flies through, and every effect. Drawn from small pictures
// made once, so a phone keeps up. It watches its own speed and draws less when the phone is slow.
const Sky = (() => {
  // height of the flight → [top, middle, bottom, glow across the sky, second glow, how bright the clouds are]
  const KEYS = [
    [0, '#060b2c', '#15297c', '#5a7bd4', [150, 170, 255, .30], [255, 205, 150, .16], .92],
    [.2, '#040922', '#0f246a', '#3458b6', [255, 220, 160, .20], [120, 160, 255, .20], .8],
    [.4, '#050a28', '#112b74', '#2f75b8', [130, 220, 255, .24], [170, 150, 255, .18], .8],
    [.6, '#080728', '#241f72', '#6857bc', [230, 170, 255, .24], [120, 190, 255, .16], .72],
    [.8, '#06071f', '#1b1b56', '#5d4a86', [255, 214, 140, .26], [190, 150, 255, .18], .6],
    [.9, '#030618', '#0c1b52', '#2b4b9f', [170, 150, 255, .22], [120, 220, 255, .14], .66],
    [.96, '#020109', '#0a0824', '#1f1744', [255, 214, 140, .10], [150, 120, 255, .14], .22],
    [1, '#3c55b4', '#b48fd0', '#ffd6ac', [255, 240, 210, .45], [255, 190, 210, .30], 1]];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), css = (c) => (c.length > 3 ? `rgba(${c.slice(0, 3).map(Math.round).join(',')},${c[3].toFixed(3)})` : `rgb(${c.map(Math.round).join(',')})`);
  const K = KEYS.map(([a, t, m, b, g1, g2, c]) => [a, hex(t), hex(m), hex(b), g1, g2, [c]]), RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = document.getElementById('sky'), g = cv.getContext('2d', { alpha: false }), cache = {}, back = document.createElement('canvas'), bg = back.getContext('2d', { alpha: false });
  const S = { W: 0, H: 0, q: RM ? .4 : matchMedia('(pointer: coarse)').matches ? .8 : 1, /* phones start lighter */ t: 0, v: 0, slow: 0, alt: 0, from: 0, to: 0, k: 1, ms: 1, boostT: 0, boostV: 0, dim: 0, dimTo: 0, shake: 0, ruler: 0, trail: null, sun: 0, sunTo: 0, sea: 1, seaTo: 1, fall: 0, lit: 0, live: 1, liveTo: 1, meteor: 1.2, sw: 0, swTo: 0, swX: 0, swY: 0 };
  let P = [], shells = [], stars = [], letters = [], con = null, painted = -9;
  const pic = (n) => { const i = new Image(); i.src = n; return i; }, IM = { c: [1, 2, 3].map((i) => pic(`assets/sky/cloud${i}.webp`)), bank: pic('assets/sky/bank.webp'), star: pic('assets/star.webp'), next: pic('assets/next.webp') };
  // clouds hang where they are while a story is told, and slide down past us only while we climb
  const wisps = [[.03, .24, 1, 0], [.98, .15, .8, 1], [.95, .6, 1, 2], [.02, .6, .85, 1], [.97, -.2, 1.15, 0], [.04, -.5, 1, 2]].map(([x, y, z, n]) => ({ x, y, z, n }));

  const rush = [0, 1, 2, 3].map((n) => ({ x: n % 2 ? .95 : .05, y: -.3 - n * .55, n: n % 3 }));
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
  const dot = (c) => cache[c = c.length === 4 ? c.replace(/\w/g, '$&$&') : c] || (cache[c] = canvas(48, 48, (x) => { const l = x.createRadialGradient(24, 24, 0, 24, 24, 24); [[0, '#fff'], [.09, '#fff'], [.24, c], [.55, c + '55'], [1, c + '00']].forEach(([a, v]) => l.addColorStop(a, v)); x.fillStyle = l; x.fillRect(0, 0, 48, 48); }));
  const flare = canvas(64, 64, (x) => { x.translate(32, 32); x.fillStyle = '#fff'; for (const [r, w, a] of [[30, 1.5, 0], [30, 1.5, Math.PI / 2], [13, 1.4, Math.PI / 4], [13, 1.4, -Math.PI / 4]]) { x.save(); x.rotate(a); x.beginPath(); x.moveTo(-r, 0); x.quadraticCurveTo(0, 0, 0, w); x.quadraticCurveTo(0, 0, r, 0); x.quadraticCurveTo(0, 0, 0, -w); x.quadraticCurveTo(0, 0, -r, 0); x.fill(); x.fillRect(-r * .6, -.5, r * 1.2, 1); x.restore(); } x.drawImage(dot('#bcd4ff'), -12, -12, 24, 24); });
  const ball = (stops) => canvas(256, 256, (x) => { const l = x.createRadialGradient(128, 128, 0, 128, 128, 128); stops.forEach(([a, c]) => l.addColorStop(a, c)); x.fillStyle = l; x.fillRect(0, 0, 256, 256); }), glow = ball([[0, 'rgba(255,214,140,1)'], [.3, 'rgba(255,190,120,.5)'], [1, 'rgba(255,170,130,0)']]), disc = ball([[0, '#fffdf2'], [.6, '#fff5d8'], [.82, 'rgba(255,232,180,.96)'], [.92, 'rgba(255,224,165,.45)'], [1, 'rgba(255,214,150,0)']]);
  const starIm = canvas(64, 64, (x) => { const l = x.createLinearGradient(10, 6, 54, 58); l.addColorStop(0, '#fff'); l.addColorStop(.45, '#ffe6a0'); l.addColorStop(1, '#ffc25e'); x.drawImage(dot('#ffd98a'), 0, 0, 64, 64); x.fillStyle = l; x.translate(32, 32); x.beginPath(); x.moveTo(0, -30); for (let i = 1; i <= 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, r = i % 2 ? 9 : 30; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); });
  // a ray of morning light: no edge anywhere, and gone before it reaches the top
  const ray = canvas(96, 192, (x) => { const d = x.createImageData(96, 192); for (let i = 0; i < 96 * 192; i++) { const v = Math.floor(i / 96) / 191, u = (i % 96 - 47.5) / (5 + v * 42), f = Math.exp(-u * u * 4.5) * Math.pow(1 - v, 1.7) * Math.min(1, v * 7) * Math.max(0, 1 - Math.pow(Math.abs(i % 96 - 47.5) / 47.5, 4)); d.data[i * 4] = 255; d.data[i * 4 + 1] = 232; d.data[i * 4 + 2] = 196; d.data[i * 4 + 3] = f * 255; } x.putImageData(d, 0, 0); });
  // slow veils of coloured light behind the stars
  const veils = ['120,150,255', '190,130,255', '110,215,255'].map((c) => ball([[0, `rgba(${c},.5)`], [.45, `rgba(${c},.2)`], [1, `rgba(${c},0)`]]));
  // a line of light, bright at the head and gone at the tail
  const beam = (c) => cache['|' + c] || (cache['|' + c] = canvas(16, 256, (x) => { const l = x.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, c + '00'); l.addColorStop(.6, c + '66'); l.addColorStop(.95, '#ffffff'); l.addColorStop(1, '#ffffff00'); x.fillStyle = l; for (const [w, a] of [[16, .1], [10, .22], [5, .5], [2, 1]]) { x.globalAlpha = a; x.fillRect(8 - w / 2, 0, w, 256); } }));
  // a fine paper grain over everything, like print
  document.getElementById('grain').style.backgroundImage = `url(${canvas(160, 160, (x) => { const d = x.createImageData(160, 160); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random(); d.data[i] = d.data[i + 1] = d.data[i + 2] = v > .5 ? 255 : 0; d.data[i + 3] = Math.abs(v - .5) * 44; } x.putImageData(d, 0, 0); }).toDataURL()})`;

  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v) => Math.max(0, Math.min(1, v));
  const touch = matchMedia('(pointer: coarse)').matches; let last = '';
  function size() {
    S.H = Math.max(innerHeight, S.H && (touch || Math.abs(innerHeight - S.H) < 120) && innerWidth === S.lastW ? S.H : 0); S.W = S.lastW = innerWidth; // the address bar or the keyboard coming and going is not a new screen
    const now = [S.W, S.H, S.q, devicePixelRatio].join(); if (now === last) return; last = now;
    const k = Math.min(devicePixelRatio || 1, S.q > .7 ? 1.6 : S.q > .5 ? 1.3 : 1); cv.width = Math.round(S.W * k); cv.height = Math.round(S.H * k); cv.style.height = S.H + 'px'; S.dpr = k; back.width = Math.ceil(S.W / 3); back.height = Math.ceil(S.H / 3); painted = -9;
    if (!stars.length) stars = Array.from({ length: 250 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random(), p: rnd(0, 6.3), s: Math.random() }));
  }
  addEventListener('resize', size); window.visualViewport?.addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 400)); size();

  const add = (o) => { if (P.length < 1500 * S.q) P.push(o); };
  const GOLD = ['#ffd98a', '#fff3cf', '#a9d8ff'], ALL = ['#ffc14d', '#ff7ab8', '#56d2ff', '#ffe08a', '#7a94ff', '#b78bff', '#6fe8c4'];
  // the reward burst: light, gold stars, and paper when it is a big one
  function burst(x, y, { n = 26, power = 1, colors = GOLD, stars: st = 6, paper = 0 } = {}) {
    n = Math.ceil(n * S.q);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = rnd(50, 300) * power; add({ k: 0, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, d: 2.4, g: 60, l: 0, m: rnd(.6, 1.4), s: rnd(6, 17), c: colors[i % colors.length] }); }
    for (let i = 0; i < st; i++) { const a = Math.random() * 6.283, v = rnd(110, 300) * power; add({ k: 1, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, d: 2, g: 200, l: 0, m: rnd(.9, 1.6), s: rnd(14, 28), r: rnd(0, 6), w: rnd(-4, 4) }); }
    for (let i = 0; i < paper * S.q; i++) { const a = rnd(-2.6, -.5), v = rnd(240, 560) * power; add({ k: 2, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, d: 1.7, g: 300, l: 0, m: rnd(1.8, 3), s: rnd(5, 9), r: rnd(0, 6), w: rnd(-6, 6), c: ALL[i % ALL.length] }); }
    add({ k: 3, x, y, vx: 0, vy: 0, d: 0, g: 0, l: 0, m: .7, s: 90 * power, c: colors[0] });
  }
  // fireworks. 0 double flower · 1 planet with a ring · 2 star · 3 golden willow · 4 crackling flower · 5 palm · 6 spiral
  const KINDS = 7;
  function firework(x = rnd(.12, .88) * S.W, y = rnd(.1, .42) * S.H, kind = Math.floor(rnd(0, KINDS)), s = 1, wait = 0) { const i = Math.floor(rnd(0, ALL.length)); shells.push({ x, x0: x + rnd(-40, 40), y0: S.H + 10, y, l: -wait, m: .8, kind: kind % KINDS, s, c: ALL[i], c2: ALL[(i + 1 + Math.floor(rnd(0, 3))) % ALL.length] }); }
  function open(s) {
    const p = Math.min(S.W, 520) * 1.05 * s.s, { x, y, kind, c, c2 } = s, q = S.q, ray = (a, v, o) => add({ k: 4, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, d: 1.9, g: 46, l: 0, m: rnd(1.7, 2.6), s: 16, c, tail: .18, ...o }), TAU = 6.283;
    add({ k: 5, x, y, vx: 0, vy: 0, d: 0, g: 0, l: 0, m: .9, s: 460 * s.s, c }); S.lit = Math.min(1, S.lit + .55 * s.s);
    if (kind === 1) { for (let i = 0, n = 54 * q; i < n; i++) { const a = i / n * TAU, X = Math.cos(a) * p, Y = Math.sin(a) * p * .3; add({ k: 4, x, y, vx: X * .94 + Y * .34, vy: Y * .94 - X * .34, d: 1.9, g: 40, l: 0, m: rnd(1.7, 2.2), s: 13, c: c2, tail: .14 }); } for (let i = 0; i < 46 * q; i++) ray(rnd(0, TAU), p * .42 * Math.sqrt(Math.random()), { m: 1.7 }); }
    else if (kind === 2) for (let i = 0, n = 80 * q; i < n; i++) { const a = i / n * TAU, r = .55 + .45 * Math.cos(5 * a); ray(a - Math.PI / 2, p * r, { c: i % 3 ? c : c2 }); }
    else if (kind === 3) for (let i = 0; i < 70 * q; i++) ray(rnd(0, TAU), p * rnd(.35, .82), { c: i % 5 ? '#ffd98a' : '#fff3cf', d: 1.15, g: 95, m: rnd(2.3, 3.3), s: 10, tail: .34 });
    else if (kind === 4) for (let i = 0; i < 46 * q; i++) ray(rnd(0, TAU), p * rnd(.6, 1), { c: i % 2 ? c : c2, m: rnd(.8, 1.3), pop: 1 });
    else if (kind === 5) for (let i = 0, n = 15; i < n; i++) { const a = i / n * TAU + rnd(-.1, .1); for (let j = 0; j < 5 * q; j++) ray(a, p * (1 - j * .1), { d: 1.6, g: 80, s: 17 - j * 2.4, m: 2.2 - j * .16, tail: .24, c: j ? c : '#fff3cf' }); }
    else if (kind === 6) for (let i = 0, n = 84 * q; i < n; i++) { const u = i / n; ray(u * TAU * 3, p * (.18 + .82 * u), { c: i % 3 ? c : c2, m: 1.4 + u }); }
    else { for (let i = 0; i < 74 * q; i++) ray(i * 2.4, p * rnd(.78, 1)); for (let i = 0; i < 34 * q; i++) ray(rnd(0, TAU), p * rnd(.3, .5), { c: c2, m: 1.7 }); }
    add({ k: 3, x, y, vx: 0, vy: 0, d: 0, g: 0, l: 0, m: .5, s: 130 * s.s, c }); S.onOpen && S.onOpen();
  }
  // a name written in lights
  function spell(text, cy, w, from) {
    const fs = 200, c = canvas(10, 10, () => {}), x = c.getContext('2d'), font = `600 ${fs}px "IBM Plex Sans Thai", sans-serif`; x.font = font; const tw = x.measureText(text).width, cw = Math.ceil(tw + 80), ch = 420; c.width = cw; c.height = ch; x.font = font; x.fillStyle = '#fff'; x.fillText(text, 40, 270);
    const d = x.getImageData(0, 0, cw, ch).data, pts = []; let top = ch, bot = 0; const step = 5; for (let py = 0; py < ch; py += step) for (let px = 0; px < cw; px += step) if (d[(py * cw + px) * 4 + 3] > 120) { pts.push([px, py]); top = Math.min(top, py); bot = Math.max(bot, py); }
    const k = Math.min(w / tw, 150 / (bot - top), .75), max = Math.round(1100 * Math.max(.55, S.q)); for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
    const s = Math.max(5, Math.min(10, Math.sqrt(pts.length * step * step / max) * k * 1.9));
    letters = pts.slice(0, max).map(([px, py], i) => { const a = Math.random() * 6.283, r = rnd(40, 260); return { hx: S.W / 2 + (px + rnd(-2.6, 2.6) - cw / 2) * k, hy: cy + (py + rnd(-2.6, 2.6) - (top + bot) / 2) * k, x: from[0] + Math.cos(a) * r, y: from[1] + Math.sin(a) * r, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, s, p: rnd(0, 6.3), c: ['#fff3cf', '#ffd98a', '#ffd98a', '#a9d8ff'][i % 4], w: rnd(0, .5) }; }); S.spellT = 0; }
  function unspell() { for (const o of letters) add({ k: 0, x: o.x, y: o.y, vx: rnd(-30, 30), vy: rnd(-20, 40), d: .6, g: 60, l: 0, m: rnd(.7, 1.7), s: o.s * 1.3, c: o.c }); letters = []; }
  // a small constellation draws itself in a corner of the sky at every stop
  const SHAPES = [[[0, .7], [.18, .45], [.38, .5], [.55, .3], [.78, .38], [1, .1], [.86, .62]], [[0, .2], [.22, .55], [.5, .35], [.78, .6], [1, .25]], [[.1, .9], [.3, .55], [.5, .2], [.7, .55], [.9, .9], [.3, .55], [.7, .55]], [[0, .5], [.25, .3], [.45, .5], [.7, .2], [1, .4], [.7, .2], [.6, 0]], [[.2, 0], [.1, .45], [.5, .65], [.9, .45], [.8, 0], [.5, .65], [.5, 1]]];
  function constel(n) { const w = Math.min(S.W * .36, 170), h = w * .5, left = S.W / 2 - Math.min(S.W, 520) / 2, x0 = n % 2 ? left + Math.min(S.W, 520) - w - 22 : left + 22, y0 = Math.max(74, S.H * .095) + (n * 13 % 5) * 5; con = { t: -.5, a: 1, to: 1, p: SHAPES[n % SHAPES.length].map(([x, y]) => [x0 + x * w, y0 + y * h]) }; }

  function paint(k, i) { // the still part of the sky: redrawn only while the flight climbs
    const A = K[i - 1], B = K[i], C = [1, 2, 3, 4, 5].map((j) => mix(A[j], B[j], k)), w = back.width, h = back.height, l = bg.createLinearGradient(0, 0, 0, h), R = Math.max(w, h) * .72; C.slice(0, 3).forEach((c, j) => l.addColorStop([0, .55, 1][j], css(c))); bg.setTransform(1, 0, 0, 1, 0, 0); bg.fillStyle = l; bg.fillRect(0, 0, w, h);
    for (const [c, x, y, a, sy, r] of [[C[3], .5, .34, -.5, .3, R], [C[4], .82, .62, .7, .5, R * .62], [C[4], .1, .12, .2, .6, R * .5]]) { bg.setTransform(1, 0, 0, 1, w * x, h * y); bg.rotate(a); bg.scale(1, sy); const o = bg.createRadialGradient(0, 0, 0, 0, 0, r); o.addColorStop(0, css(c)); o.addColorStop(.5, css([...c.slice(0, 3), c[3] * .4])); o.addColorStop(1, css([...c.slice(0, 3), 0])); bg.fillStyle = o; bg.beginPath(); bg.arc(0, 0, r, 0, 7); bg.fill(); } }
  const ok = (i) => i.complete && i.naturalWidth;

  function frame(dt) {
    const { W, H } = S; S.t += dt; const t = S.t;
    // draw less when frames run late, for good
    S.slow += ((dt > .0255 ? 1 : 0) - S.slow) * .03; if (S.slow > .6 && S.q > .4 && t > 2) { S.q = S.q > .7 ? .6 : .38; S.slow = 0; size(); }
    if (S.k < 1) { S.k = Math.min(1, S.k + dt * 1000 / S.ms); const e = S.k * S.k * (3 - 2 * S.k); S.alt = S.from + (S.to - S.from) * e; }
    S.boostT = Math.max(0, S.boostT - dt); S.v += ((S.boostT ? S.boostV : 0) - S.v) * Math.min(1, dt * (S.boostT ? 3.4 : 1.9)); if (S.v < 3 && !S.boostT) S.v = 0; const ease = (n, to, r) => { S[n] += (to - S[n]) * Math.min(1, dt * r); }; ease('dim', S.dimTo, 4); ease('live', RM ? 0 : S.liveTo, 1.2); S.sunP = Math.max(0, Math.min(1, (S.sunP || 0) + (S.sunTo ? dt / 2.5 : -dt))); S.sun = S.sunP * S.sunP * (3 - 2 * S.sunP); ease('sw', S.swTo, 2.2); S.lit = Math.max(0, S.lit - dt * 1.1); S.shake = Math.max(RM ? 0 : clamp((S.v - 1500) / 2000) * .4, S.shake - dt * 2);
    const warp = clamp((S.v - 60) / 900); if (warp > .2) { S.fall = Math.min(1.3, S.fall + S.v / H * .5 * dt); if (S.fall > 1) S.sea = 0; } else if (S.fall > 0 && S.v < 120) { S.fall = 0; S.sea = 0; } if (!S.fall) ease('sea', S.seaTo, 1.3);
    let i = 1; while (i < K.length - 1 && S.alt > K[i][0]) i++; const k = clamp((S.alt - K[i - 1][0]) / (K[i][0] - K[i - 1][0])), tone = K[i - 1][6][0] + (K[i][6][0] - K[i - 1][6][0]) * k, day = clamp((S.alt - .96) / .04), night = 1 - day * .85;
    if (Math.abs(S.alt - painted) > .0015) { paint(k, i); painted = S.alt; }
    if (S.sun > .5 && S.q > .4 && Math.random() < dt * 9) add({ k: 0, x: rnd(0, W), y: H * rnd(.45, 1), vx: rnd(-8, 8), vy: rnd(-36, -14), d: 0, g: 0, l: 0, m: rnd(2.5, 5), s: rnd(5, 13), c: '#ffe3a0' });
    g.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); g.globalAlpha = 1; g.drawImage(back, 0, 0, W, H);
    if (S.shake) g.translate(rnd(-3, 3) * S.shake, rnd(-3, 3) * S.shake);
    if (S.sun > .005) { const h = Math.min(W * .56, H * .28), r = h * .86, y = H + r - (h * .98 + r) * S.sun, x = W / 2; g.globalCompositeOperation = 'lighter'; const L = Math.min(H * .78, r * 5.2); for (let j = 0; j < 11; j++) { const w = L * (.3 + (j * 5 % 4) * .1); g.globalAlpha = Math.max(0, .34 * S.sun * (.62 + .38 * Math.sin(t * .55 + j * 1.9))); g.save(); g.translate(x, y); g.rotate(j / 11 * 6.283 + Math.sin(t * .09) * .22 + j % 3 * .12); g.drawImage(ray, -w / 2, 0, w, L * (.8 + (j * 3 % 5) * .07)); g.restore(); } g.globalAlpha = .8 * S.sun; g.drawImage(glow, x - r * 2.7, y - r * 2.7, r * 5.4, r * 5.4); g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(.92, S.sun * 2); g.drawImage(disc, x - r, y - r, r * 2, r * 2); }
    // the sky is never still: veils of light wander, a star shoots across, gold dust rises. Full on the pages that wait for a tap, quiet under a story
    const calm = S.live * (1 - warp), sway = Math.max(0, (S.live - .4) / .6);
    if (calm > .02 && S.q > .3) { g.globalCompositeOperation = 'lighter'; veils.forEach((v, j) => { const w = Math.min(W, 760) * (1.15 + j * .15), h = H * .5, x = W / 2 + Math.sin(t * (.17 + j * .05) + j * 2.1) * Math.min(W, 760) * .42, y = H * (.2 + j * .22) + Math.cos(t * (.13 + j * .04) + j) * H * .08; g.globalAlpha = calm * night * (.42 + .24 * Math.sin(t * (.5 + j * .13) + j * 2)); g.save(); g.translate(x, y); g.rotate(-.42 + Math.sin(t * .11 + j) * .22); g.drawImage(v, -w / 2, -h / 2, w, h); g.restore(); }); g.globalCompositeOperation = 'source-over'; }
    if (calm > .1 && night > .5) { if ((S.meteor -= dt * calm) < 0) { S.meteor = rnd(1.1, 2.8); const d = Math.random() < .5 ? 1 : -1, v = rnd(420, 680); add({ k: 6, x: d > 0 ? rnd(-.1, .55) * W : rnd(.45, 1.1) * W, y: rnd(.03, .5) * H, vx: d * v, vy: v * rnd(.16, .34), d: 0, g: 0, l: 0, m: rnd(.8, 1.3), s: rnd(90, 170), c: S.meteor > 2 ? '#ffd98a' : '#b9d6ff' }); }
      if (Math.random() < dt * 11 * sway * S.q) add({ k: 0, soft: 1, x: rnd(0, W), y: H * rnd(.35, 1.02), vx: rnd(-10, 10), vy: rnd(-46, -16), d: 0, g: 0, l: 0, m: rnd(2.6, 5), s: rnd(6, 15), c: GOLD[Math.floor(Math.random() * 3)] }); }
    // climbing: every star slides down past us, near ones faster, and stretches into a line of light when the cloud shoots up
    const ns = Math.ceil(stars.length * Math.max(.5, S.q)); g.lineCap = 'round';
    for (let j = 0; j < ns; j++) { const s = stars[j], d = .12 + s.z * s.z * 1.25, len = Math.min(H * .42, S.v * d * .13); if (!RM) s.y += S.v * d * dt / H; if (s.y * H - len > H) { s.y = -Math.random() * .12; s.x = Math.random(); }
      if (calm > .02) { const X = (s.x - .5) * W, Y = (s.y - .4) * H, o = 1 + calm * (.02 + s.z * s.z * .13) * dt, w = calm * (.012 + s.z * .03) * dt; s.x = .5 + (X - Y * w) * o / W; s.y = .4 + (Y + X * w) * o / H; if (s.x < -.03 || s.x > 1.03 || s.y < -.15 || s.y > 1.03) { s.x = Math.random(); s.y = Math.random(); s.f = 0; } } if (s.f < 1) s.f = Math.min(1, s.f + dt * .8);
      const x = s.x * W, y = s.y * H, a = (.4 + .6 * s.z) * (.62 + .38 * Math.sin(t * 1.7 + s.p)) * night * (s.f ?? 1), r = .5 + s.z * 1.1 + s.s * .4;
      if (warp > .04 && len > 5) { const c = s.s > .7 ? '#ffe3a6' : s.s > .35 ? '#b9d6ff' : '#ffffff'; g.strokeStyle = g.fillStyle = c; g.lineWidth = r * 1.15; for (const [q, k2] of [[1, .22], [.5, .3], [.2, .5]]) { g.globalAlpha = a * k2; g.beginPath(); g.moveTo(x, y - len * q); g.lineTo(x, y); g.stroke(); } g.globalAlpha = a; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
      else { g.globalAlpha = a; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); if (s.s > .9) { const z = r * (14 + calm * 9 * Math.sin(t * 1.3 + s.p * 3)); g.globalAlpha = a * .8; g.drawImage(flare, x - z / 2, y - z / 2, z, z); } } }
    if (con) { con.t += dt; con.a += ((con.to && warp < .1 ? 1 : 0) - con.a) * Math.min(1, dt * 3); if (con.a > .02 && con.t > 0) { const n = con.p.length, u = Math.min(n - 1, con.t * 3); g.globalAlpha = .4 * con.a * night; g.strokeStyle = '#dcd7ff'; g.lineWidth = 1; g.beginPath(); con.p.forEach(([x, y], j) => { if (!j) g.moveTo(x, y); else if (j <= u) g.lineTo(x, y); else if (j - 1 < u) { const [a, b] = con.p[j - 1], e = u - j + 1; g.lineTo(a + (x - a) * e, b + (y - b) * e); } }); g.stroke(); con.p.forEach(([x, y], j) => { if (j > u) return; g.globalAlpha = con.a * night * (.7 + .3 * Math.sin(t * 2 + j)); const z = j % 3 ? 9 : 15; g.drawImage(dot('#cfe0ff'), x - z / 2, y - z / 2, z, z); }); } }
    S.dist = (S.dist || 0) + S.v * dt; const fast = clamp((S.v - 900) / 1500), cw = Math.min(W, 620);
    if (fast > .01) { // the big climb: ribbons of light, a glow from below, and great clouds that rush past on both sides
      g.globalCompositeOperation = 'lighter'; const n = Math.ceil(46 * S.q), C = ['#8fb8ff', '#ffd98a', '#c9b2ff', '#7fe0ff', '#ffb3dd'];
      g.globalAlpha = .5 * fast; g.drawImage(glow, W / 2 - cw * 1.1, H * .62, cw * 2.2, H * .9);
      for (let j = 0; j < n; j++) { const u = (j * .618) % 1, z = .35 + (j * .37 % 1) * .9, L = H * (.22 + z * .5) * fast, sp = H + L, y = (S.dist * z * .85 + j * 397) % sp - L, e = Math.abs(u - .5) * 2; g.globalAlpha = fast * (.16 + .62 * e) * Math.min(1, z); const w = 3 + z * 9; g.drawImage(beam(C[j % 5]), u * W - w / 2, y, w, L); }
      g.globalCompositeOperation = 'source-over';
      for (const c of rush) { const im = IM.c[c.n]; c.y += S.v * .8 * dt / H; if (c.y > 1.1) { c.y = -1.1 - Math.random() * .8; c.x = c.x < .5 ? rnd(-.05, .12) : rnd(.88, 1.05); c.n = Math.floor(rnd(0, 3)); } if (!ok(im)) continue; const w = cw * 1.25, h = w * im.naturalHeight / im.naturalWidth * 1.5; g.globalAlpha = .6 * fast; g.drawImage(im, W / 2 + (c.x - .5) * cw * 1.1 - w / 2, c.y * H, w, h); } }
    for (const [ci, c] of wisps.entries()) { const im = IM.c[c.n]; if (!ok(im)) continue; const w = cw * .7 * c.z, h = w * im.naturalHeight / im.naturalWidth; c.y += S.v * c.z * .55 * dt / H; if (c.y * H - h > H) { c.y = -h / H - Math.random() * .5; c.x = c.x < .5 ? rnd(-.06, .12) : rnd(.88, 1.06); c.n = Math.floor(rnd(0, 3)); } const X = W / 2 + (c.x - .5) * cw + Math.sin(t * (.26 + ci * .03) + ci * 1.9) * cw * .1 * sway, Y = c.y * H + Math.sin(t * .4 + ci * 2.3) * 9 * sway; if (Y + h < 0) continue; g.globalAlpha = .46 * tone; g.drawImage(im, X - w / 2, Y, w, h); }
    if (S.sw > .01) { // threads of light turning round the middle
      g.globalCompositeOperation = 'lighter'; const n = Math.ceil(30 * Math.max(.5, S.q)), R = Math.min(W, 560) * .62; for (let j = 0; j < n; j++) { const u = j / n, r = R * (.42 + .75 * u), a = t * (.9 - u * .5) + j * 2.4, L = .5 + (j * 7 % 10) / 7; g.strokeStyle = j % 4 === 0 ? '#ffd98a' : j % 3 ? '#6f9dff' : '#c3ecff'; g.lineWidth = .7 + (j * 5 % 4) * .55; for (const [q, al] of [[L, .16], [L * .55, .24], [L * .2, .45]]) { g.globalAlpha = al * S.sw; g.beginPath(); g.ellipse(S.swX, S.swY, r, r * .42, -.24, a - q, a); g.stroke(); } if (j % 3 === 0) { const c = Math.cos(-.24), s = Math.sin(-.24), X = Math.cos(a) * r, Y = Math.sin(a) * r * .42; g.globalAlpha = .9 * S.sw; g.drawImage(dot('#fff3cf'), S.swX + X * c - Y * s - 6, S.swY + X * s + Y * c - 6, 12, 12); } } g.globalCompositeOperation = 'source-over'; }
    if (S.sea > .01 && ok(IM.bank)) { const bw = Math.max(cw * 1.7, W * 1.15), bh = bw * IM.bank.naturalHeight / IM.bank.naturalWidth, room = (bw - W) / 2, dr = Math.sin(t * .23) * room * .38 * sway, y = H - bh * .5 + S.fall * bh * .75; g.globalAlpha = .5 * tone * S.sea; g.save(); g.scale(-1, 1); g.drawImage(IM.bank, -W - room + dr, y - bh * .16, bw, bh); g.restore(); g.globalAlpha = .82 * tone * S.sea; g.drawImage(IM.bank, -room * 1.5 + dr, y, bw, bh); if (S.lit > .02) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = S.lit * .5 * S.sea; g.drawImage(IM.bank, -room * 1.5 + dr, y, bw, bh); g.globalCompositeOperation = 'source-over'; } }
    g.globalAlpha = 1;
    if (S.ruler) { S.rulerY = ((S.rulerY || 0) + S.v * dt) % 60; g.fillStyle = '#ffd98a'; const l = W / 2 - Math.min(W, 520) / 2; for (let y = -60 + S.rulerY; y < H; y += 60) { g.globalAlpha = .55 * S.ruler; g.fillRect(l, y, 22, 1.5); g.fillRect(W - l - 22, y, 22, 1.5); g.globalAlpha = .3 * S.ruler; for (const q of [15, 30, 45]) { g.fillRect(l, y + q, 10, 1); g.fillRect(W - l - 10, y + q, 10, 1); } } g.globalAlpha = 1; }
    if (S.dim > .01) { g.fillStyle = '#02030f'; g.globalAlpha = S.dim; g.fillRect(-20, -20, W + 40, H + 40); g.globalAlpha = 1; }
    // the stars that fall off the cloud Banno rides
    if (S.trail && S.q > .3) { const [x, y, v] = S.trail; S.tr = (S.tr || 0) + dt * (1.6 + Math.min(60, v * .06 + S.v * .04)) * S.q; while (S.tr > 1) { S.tr--; if (Math.random() < .2) add({ k: 1, x: x + rnd(-40, 40), y: y + rnd(-6, 12), vx: rnd(-20, 20), vy: rnd(30, 90) + S.v * .3, d: .4, g: 40, l: 0, m: rnd(.8, 1.5), s: rnd(8, 16), r: rnd(0, 6), w: rnd(-3, 3) }); else add({ k: 0, x: x + rnd(-46, 46), y: y + rnd(-6, 12), vx: rnd(-16, 16), vy: rnd(20, 80) + S.v * .3, d: .4, g: 20, l: 0, m: rnd(.7, 1.4), s: rnd(5, 12), c: GOLD[Math.floor(Math.random() * 3)] }); } }
    for (const s of shells) { s.l += dt; if (s.l < 0) continue; const u = Math.min(1, s.l / s.m), e = 1 - Math.pow(1 - u, 2.4), y = s.y0 + (s.y - s.y0) * e, x = s.x0 + (s.x - s.x0) * e; g.globalCompositeOperation = 'lighter'; for (let j = 0; j < 9; j++) { g.globalAlpha = .7 * (1 - j / 9); const z = 12 - j; g.drawImage(dot('#ffd98a'), x - z / 2 + Math.sin(t * 30 + j) * j * .2, y + j * 10 - z / 2, z, z); } if (s.l >= s.m) { s.done = 1; open(s); } }
    shells = shells.filter((s) => !s.done);
    g.globalCompositeOperation = 'lighter'; const live = [];
    for (const p of P) { p.l += dt; if (p.l >= p.m) { if (p.pop && P.length < 1300 * S.q) for (let j = 0; j < 4; j++) add({ k: 0, x: p.x, y: p.y, vx: rnd(-90, 90), vy: rnd(-90, 90), d: 2, g: 50, l: 0, m: rnd(.3, .8), s: rnd(6, 13), c: j % 2 ? '#fff3cf' : p.c }); continue; }
      const f = Math.exp(-p.d * dt); p.vx *= f; p.vy = p.vy * f + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > H + 60) continue; live.push(p); const u = 1 - p.l / p.m;
      if (p.k === 6) { g.globalAlpha = Math.sin(u * Math.PI); g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(p.vy, p.vx) - Math.PI / 2); g.drawImage(beam(p.c), -4, -p.s, 8, p.s); g.restore(); }
      else if (p.k === 0) { g.globalAlpha = p.soft ? Math.sin(u * Math.PI) : u; const z = p.s * (.4 + .6 * u); g.drawImage(dot(p.c), p.x - z / 2, p.y - z / 2, z, z); }
      else if (p.k === 4) { g.globalAlpha = Math.min(1, u * 1.7) * (u < .4 ? .6 + .4 * Math.sin(t * 24 + p.x) : 1); g.strokeStyle = p.c; g.lineWidth = 1.6; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * p.tail, p.y - p.vy * p.tail); g.stroke(); g.drawImage(dot(p.c), p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
      else if (p.k === 5) { g.globalAlpha = u * u * .55; const z = p.s * (1.15 - u * .4); g.drawImage(dot(p.c), p.x - z / 2, p.y - z / 2, z, z); }
      else if (p.k === 3) { g.globalAlpha = u * .55; g.strokeStyle = p.c; g.lineWidth = 2.5 * u; g.beginPath(); g.arc(p.x, p.y, p.s * (1 - u * u), 0, 7); g.stroke(); } }
    if (letters.length) { S.spellT += dt; for (const o of letters) { if (S.spellT > o.w) { const q = 26, c = 9; o.vx += ((o.hx - o.x) * q - o.vx * c) * dt; o.vy += ((o.hy - o.y) * q - o.vy * c) * dt; } o.x += o.vx * dt; o.y += o.vy * dt; g.globalAlpha = .84 + .16 * Math.sin(t * 5 + o.p); g.drawImage(dot(o.c), o.x - o.s / 2, o.y - o.s / 2, o.s, o.s); } }
    g.globalCompositeOperation = 'source-over';
    for (const p of live) { if (p.k !== 1 && p.k !== 2) continue; const u = 1 - p.l / p.m; p.r += p.w * dt; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.min(1, u * 2.4);
      if (p.k === 1) { g.drawImage(ok(IM.star) ? IM.star : starIm, -p.s / 2, -p.s / 2, p.s, p.s); } else { g.scale(1, Math.cos(p.l * 7 + p.w)); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s * .35, p.s, p.s * .7); } g.restore(); }
    P = live; g.globalAlpha = 1;
  }
  return Object.assign(S, { frame, burst, firework, spell, unspell, constel, KINDS, ALL, RM, IM,
    rise(alt, ms = 1600) { S.from = S.alt; S.to = alt; S.k = 0; S.ms = ms; if (con) con.to = 0; }, boost(v, sec) { if (RM) return; S.boostV = v; S.boostT = sec; }, swirl(v, x = S.W / 2, y = S.H * .4) { S.swTo = v; if (v) { S.swX = x; S.swY = y; } }, // one thing at a time floats down from above: a star, a piece of paper
    sprinkle() { const star = Math.random() < .42; add({ k: star ? 1 : 2, x: rnd(-20, S.W), y: -24, vx: rnd(-14, 26), vy: rnd(46, 92), d: .02, g: 1.5, l: 0, m: 16, s: star ? rnd(12, 26) : rnd(7, 12), r: rnd(0, 6), w: rnd(-1.3, 1.3), c: ['#ffd873', '#fff4cf', '#f6b9e8', '#b9b4f0', '#9fd8ff'][Math.random() * 5 | 0] }); },
    clear() { P = []; shells = []; letters = []; S.dimTo = S.ruler = S.sunTo = S.sun = S.sunP = S.swTo = 0; S.seaTo = 1; }, count: () => P.length });
})();
