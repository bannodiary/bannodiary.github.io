// The whole world is one canvas: the sky, clouds, stars and every effect. Drawn from small pictures made once, so a phone keeps up.
// It watches its own speed and draws less when the phone is slow.
const Sky = (() => {
  const SKY = [ // height of the flight → colours, top to bottom
    [0, '#081634', '#144a6b', '#3b9a98'], [.3, '#0a1c47', '#1b5f8c', '#63bdb4'], [.62, '#03060f', '#0a2143', '#1a5a78'],
    [.9, '#050c22', '#0f2a52', '#256a80'], [1, '#2f7fae', '#ffb48c', '#ffe6a6']];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), css = (c) => `rgb(${c.map(Math.round).join(',')})`;
  const KEYS = SKY.map(([a, ...c]) => [a, c.map(hex)]), RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = document.getElementById('sky'), g = cv.getContext('2d', { alpha: false }), cache = {};
  const S = { W: 0, H: 0, q: RM ? .4 : matchMedia('(pointer: coarse)').matches ? .8 : 1, /* phones start lighter */ t: 0, v: 14, slow: 0, alt: 0, from: 0, to: 0, k: 1, ms: 1, boostT: 0, boostV: 0, dim: 0, dimTo: 0, shake: 0, ruler: 0, trail: null, sun: 0, sunTo: 0 };
  let P = [], shells = [], stars = [], clouds = [], letters = [];
  const starIm = new Image(); starIm.src = 'assets/mascot/sparkR.webp';

  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
  const dot = (c) => cache[c = c.length === 4 ? c.replace(/\w/g, '$&$&') : c] || (cache[c] = canvas(48, 48, (x) => { const l = x.createRadialGradient(24, 24, 0, 24, 24, 24); [[0, '#fff'], [.14, '#fff'], [.28, c], [.55, c + '44'], [1, c + '00']].forEach(([a, v]) => l.addColorStop(a, v)); x.fillStyle = l; x.fillRect(0, 0, 48, 48); }));
  // clouds like the one Banno rides: a soft white rim round a teal body
  const PUFF = [[[70, 96, 44], [128, 72, 56], [196, 60, 50], [252, 88, 48], [170, 104, 52], [300, 108, 32]], [[60, 104, 34], [106, 80, 46], [168, 90, 50], [226, 76, 40], [274, 104, 36]], [[90, 100, 40], [150, 78, 48], [214, 98, 44]]];
  const cloud = (i, rim, a, b) => cache['c' + i + a] || (cache['c' + i + a] = canvas(360, 176, (x) => {
    x.save(); x.shadowColor = rim; x.shadowBlur = 18; x.fillStyle = rim; for (const [cx, cy, r] of PUFF[i]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); } x.restore();
    const l = x.createLinearGradient(0, 20, 0, 160); l.addColorStop(0, a); l.addColorStop(1, b); x.fillStyle = l; for (const [cx, cy, r] of PUFF[i]) { x.beginPath(); x.arc(cx, cy, r - 5, 0, 7); x.fill(); }
    x.strokeStyle = rim; x.lineWidth = 3; x.globalAlpha = .55; x.lineCap = 'round'; for (const [cx, cy, r] of PUFF[i].slice(1, 4)) { x.beginPath(); x.arc(cx, cy, r * .66, 3.6, 5.2); x.stroke(); } }));

  const rnd = (a, b) => a + Math.random() * (b - a);
  function size() {
    S.W = innerWidth; S.H = Math.max(innerHeight, S.H && Math.abs(innerHeight - S.H) < 120 && innerWidth === S.lastW ? S.H : 0); S.lastW = innerWidth; // the address bar coming and going is not a new screen
    const k = Math.min(devicePixelRatio || 1, S.q > .8 ? 2 : S.q > .5 ? 1.5 : 1); cv.width = Math.round(S.W * k); cv.height = Math.round(S.H * k); cv.style.height = S.H + 'px'; S.dpr = k;
    if (!stars.length) { stars = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), z: rnd(.25, 1), p: rnd(0, 6.3) })); clouds = Array.from({ length: 7 }, (_, i) => ({ x: rnd(-.2, .9), y: i / 7, z: i < 4 ? rnd(.3, .5) : rnd(.8, 1.2), i: i % 3 })); }
  }
  addEventListener('resize', size); size();

  const add = (o) => { if (P.length < 900 * S.q) P.push(o); };
  const GOLD = ['#ffd564', '#fff3cf', '#7fd6ce'], ALL = ['#ffd564', '#ff9e7a', '#7fd6ce', '#fff3cf', '#7fb4ff', '#ff8fb0'];
  // the reward burst: light, gold stars, and paper when it is a big one
  function burst(x, y, { n = 26, power = 1, colors = GOLD, stars: st = 6, paper = 0 } = {}) {
    n = Math.ceil(n * S.q);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = rnd(60, 330) * power; add({ k: 0, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, d: 2.6, g: 90, l: 0, m: rnd(.5, 1.1), s: rnd(8, 20), c: colors[i % colors.length] }); }
    for (let i = 0; i < st; i++) { const a = Math.random() * 6.283, v = rnd(120, 340) * power; add({ k: 1, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, d: 2, g: 260, l: 0, m: rnd(.8, 1.4), s: rnd(16, 34), r: rnd(0, 6), w: rnd(-5, 5) }); }
    for (let i = 0; i < paper * S.q; i++) { const a = rnd(-2.6, -.5), v = rnd(260, 640) * power; add({ k: 2, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, d: 1.7, g: 420, l: 0, m: rnd(1.6, 2.8), s: rnd(6, 11), r: rnd(0, 6), w: rnd(-7, 7), c: ALL[i % ALL.length] }); }
    add({ k: 3, x, y, vx: 0, vy: 0, d: 0, g: 0, l: 0, m: .5, s: 90 * power, c: colors[0] });
  }
  // fireworks: a shell climbs, opens as a ball, ring, star or heart, and rains down
  function firework(x = rnd(.12, .88) * S.W, y = rnd(.12, .45) * S.H, kind = Math.floor(rnd(0, 4)), size2 = 1) { shells.push({ x, y0: S.H + 10, y, l: 0, m: .75, kind, s: size2, c: ALL[Math.floor(rnd(0, ALL.length))], c2: ALL[Math.floor(rnd(0, ALL.length))] }); }
  const shape = (kind, i, n) => { const a = i / n * 6.283; if (kind === 1) return [Math.cos(a), Math.sin(a) * .42];
    if (kind === 2) { const r = .55 + .45 * Math.cos(5 * a); return [Math.sin(a) * r, -Math.cos(a) * r]; }
    if (kind === 3) return [Math.pow(Math.sin(a), 3), -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16];
    const r = rnd(.55, 1); return [Math.cos(a) * r, Math.sin(a) * r]; };
  function open(s) { const n = Math.ceil((s.kind ? 64 : 96) * S.q), p = Math.min(S.W, 520) * .92 * s.s;
    add({ k: 5, x: s.x, y: s.y, vx: 0, vy: 0, d: 0, g: 0, l: 0, m: .7, s: 420 * s.s, c: s.c });
    for (let i = 0; i < n; i++) { const [a, b] = shape(s.kind, i, n); add({ k: 4, x: s.x, y: s.y, vx: a * p, vy: b * p, d: 1.9, g: 46, l: 0, m: rnd(1.5, 2.3), s: 15, c: i % 3 ? s.c : s.c2 }); }
    if (s.kind > 1) for (let i = 0; i < 22 * S.q; i++) { const a = Math.random() * 6.283, v = p * rnd(.15, .4); add({ k: 4, x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, d: 1.7, g: 40, l: 0, m: rnd(1.2, 1.8), s: 12, c: '#fff3cf' }); }
    if (s.kind === 1) for (let i = 0; i < n * .7; i++) { const a = Math.random() * 6.283, v = p * rnd(.08, .4); add({ k: 4, x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, d: 1.9, g: 46, l: 0, m: 1.4, s: 10, c: s.c2 }); }
    add({ k: 3, x: s.x, y: s.y, vx: 0, vy: 0, d: 0, g: 0, l: 0, m: .4, s: 130 * s.s, c: s.c }); S.onOpen && S.onOpen(); }
  // a name written in lights
  function spell(text, cy, w, from) {
    const fs = 200, c = canvas(10, 10, () => {}), x = c.getContext('2d'), font = `600 ${fs}px Mitr, sans-serif`; x.font = font; const tw = x.measureText(text).width, cw = Math.ceil(tw + 80), ch = 380; c.width = cw; c.height = ch; x.font = font; x.fillStyle = '#fff'; x.fillText(text, 40, 250);
    const d = x.getImageData(0, 0, cw, ch).data, pts = []; let top = ch, bot = 0; const step = 5; for (let py = 0; py < ch; py += step) for (let px = 0; px < cw; px += step) if (d[(py * cw + px) * 4 + 3] > 120) { pts.push([px, py]); top = Math.min(top, py); bot = Math.max(bot, py); }
    const k = Math.min(w / tw, 150 / (bot - top), .75), max = Math.round(1100 * Math.max(.55, S.q)); for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
    const s = Math.max(5, Math.min(10, Math.sqrt(pts.length * step * step / max) * k * 1.9));
    letters = pts.slice(0, max).map(([px, py], i) => { const a = Math.random() * 6.283, r = rnd(40, 260); return { hx: S.W / 2 + (px + rnd(-2.6, 2.6) - cw / 2) * k, hy: cy + (py + rnd(-2.6, 2.6) - (top + bot) / 2) * k, x: from[0] + Math.cos(a) * r, y: from[1] + Math.sin(a) * r, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, s, p: rnd(0, 6.3), c: ['#fff3cf', '#ffd564', '#ffd564', '#7fd6ce'][i % 4], w: rnd(0, .35) }; }); S.spellT = 0; }
  function unspell() { for (const o of letters) add({ k: 0, x: o.x, y: o.y, vx: rnd(-30, 30), vy: rnd(-20, 40), d: .6, g: 90, l: 0, m: rnd(.7, 1.7), s: o.s * 1.3, c: o.c }); letters = []; }

  function frame(dt) {
    const { W, H } = S; S.t += dt; const t = S.t;
    // draw less when frames run late, for good
    S.slow += ((dt > .0255 ? 1 : 0) - S.slow) * .03; if (S.slow > .6 && S.q > .4 && t > 2) { S.q = S.q > .7 ? .6 : .38; S.slow = 0; size(); }
    if (S.k < 1) { S.k = Math.min(1, S.k + dt * 1000 / S.ms); const e = S.k * S.k * (3 - 2 * S.k); S.alt = S.from + (S.to - S.from) * e; }
    S.boostT = Math.max(0, S.boostT - dt); S.v += ((S.boostT ? S.boostV : 14) - S.v) * Math.min(1, dt * 3.2); S.dim += (S.dimTo - S.dim) * Math.min(1, dt * 4); S.sun += (S.sunTo - S.sun) * Math.min(1, dt * .9); S.shake = Math.max(0, S.shake - dt * 2.4);
    let i = 1; while (i < KEYS.length - 1 && S.alt > KEYS[i][0]) i++; const [a0, c0] = KEYS[i - 1], [a1, c1] = KEYS[i], k = Math.max(0, Math.min(1, (S.alt - a0) / (a1 - a0)));
    g.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); const l = g.createLinearGradient(0, 0, 0, H); for (let j = 0; j < 3; j++) l.addColorStop(j / 2, css(mix(c0[j], c1[j], k))); g.fillStyle = l; g.fillRect(0, 0, W, H);
    if (S.shake) g.translate(rnd(-9, 9) * S.shake, rnd(-9, 9) * S.shake);
    const day = Math.max(0, (S.alt - .93) / .07), warp = Math.min(1, Math.max(0, S.v - 120) / 900);
    if (S.sun > .01) { const y = H * (1.15 - .5 * S.sun), r = Math.min(W, 520) * .3; g.globalCompositeOperation = 'lighter'; g.globalAlpha = .8 * S.sun; g.drawImage(dot('#ffcf7a'), W / 2 - r * 3.6, y - r * 3.6, r * 7.2, r * 7.2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(W / 2, y, r, 0, 7); g.fill(); }
    // stars stretch into lines when the cloud goes fast
    g.strokeStyle = g.fillStyle = '#f4fbff'; const ns = Math.ceil(stars.length * Math.max(.5, S.q));
    for (let j = 0; j < ns; j++) { const s = stars[j]; s.y += S.v * s.z * dt / H * .9; if (s.y > 1.05) { s.y -= 1.12; s.x = Math.random(); } const x = s.x * W, y = s.y * H; g.globalAlpha = (1 - day) * (.35 + .5 * s.z * (.6 + .4 * Math.sin(t * 2 + s.p)));
      if (warp > .02) { g.lineWidth = 1 + s.z; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 110 * warp * s.z); g.stroke(); } else { const r = .7 + s.z; g.fillRect(x - r / 2, y - r / 2, r, r); if (j % 13 === 0) { const z = 16 + 6 * Math.sin(t * 1.7 + s.p); g.drawImage(dot('#bfeaff'), x - z / 2, y - z / 2, z, z); } } }
    for (const c of clouds) { c.y += S.v * c.z * dt / H; if (c.y > 1.25) { c.y = -.3; c.x = rnd(-.25, .85); } const w = Math.min(W, 620) * (.42 + c.z * .4), h = w * 176 / 360, im = cloud(c.i, '#eafcf6', '#8fdad0', '#4aa7a6'); g.globalAlpha = (1 - day) * (c.z < .6 ? .3 : .5) * (S.alt > .5 && S.alt < .8 ? .45 : 1); const px = c.x * W + Math.sin(t * .12 + c.i * 2) * 14; if (g.globalAlpha > .02) g.drawImage(im, px, c.y * H, w, h); if (day > .02) { g.globalAlpha = day * .85; g.drawImage(cloud(c.i, '#ffffff', '#fff1dc', '#ffc7a3'), px, c.y * H, w, h); } }
    g.globalAlpha = 1;
    if (S.ruler) { S.rulerY = ((S.rulerY || 0) + S.v * dt) % 60; g.fillStyle = '#fff3cf'; for (let y = -60 + S.rulerY; y < H; y += 60) { g.globalAlpha = .5 * S.ruler; g.fillRect(0, y, 26, 3); g.fillRect(W - 26, y, 26, 3); g.globalAlpha = .25 * S.ruler; for (const q of [15, 30, 45]) { g.fillRect(0, y + q, 12, 2); g.fillRect(W - 12, y + q, 12, 2); } } g.globalAlpha = 1; }
    if (S.dim > .01) { g.fillStyle = '#040a18'; g.globalAlpha = S.dim; g.fillRect(-20, -20, W + 40, H + 40); g.globalAlpha = 1; }
    // the stars that fall off the cloud Banno rides
    if (S.trail && S.q > .3) { const [x, y, v] = S.trail; S.tr = (S.tr || 0) + dt * (5 + Math.min(70, v * .07 + S.v * .04)) * S.q; while (S.tr > 1) { S.tr--; if (Math.random() < .25) add({ k: 1, x: x + rnd(-40, 40), y: y + rnd(-6, 12), vx: rnd(-20, 20), vy: rnd(30, 90) + S.v * .3, d: .4, g: 40, l: 0, m: rnd(.7, 1.3), s: rnd(10, 19), r: rnd(0, 6), w: rnd(-3, 3) }); else add({ k: 0, x: x + rnd(-46, 46), y: y + rnd(-6, 12), vx: rnd(-16, 16), vy: rnd(20, 80) + S.v * .3, d: .4, g: 20, l: 0, m: rnd(.6, 1.2), s: rnd(6, 14), c: GOLD[Math.floor(Math.random() * 3)] }); } }
    for (const s of shells) { s.l += dt; const e = 1 - Math.pow(1 - Math.min(1, s.l / s.m), 2.4), y = s.y0 + (s.y - s.y0) * e; g.globalCompositeOperation = 'lighter'; for (let j = 0; j < 6; j++) { g.globalAlpha = .7 * (1 - j / 6); const z = 12 - j; g.drawImage(dot('#ffd564'), s.x - z / 2, y + j * 9 - z / 2, z, z); } if (s.l >= s.m) { s.done = 1; open(s); } }
    shells = shells.filter((s) => !s.done);
    g.globalCompositeOperation = 'lighter'; const live = [];
    for (const p of P) { p.l += dt; if (p.l >= p.m) continue; const f = Math.exp(-p.d * dt); p.vx *= f; p.vy = p.vy * f + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > H + 60) continue; live.push(p); const u = 1 - p.l / p.m;
      if (p.k === 0) { g.globalAlpha = u; const z = p.s * (.4 + .6 * u); g.drawImage(dot(p.c), p.x - z / 2, p.y - z / 2, z, z); }
      else if (p.k === 4) { g.globalAlpha = Math.min(1, u * 1.7) * (u < .4 ? .6 + .4 * Math.sin(t * 24 + p.x) : 1); g.strokeStyle = p.c; g.lineWidth = 1.8; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .16, p.y - p.vy * .16); g.stroke(); g.drawImage(dot(p.c), p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
      else if (p.k === 5) { g.globalAlpha = u * u * .75; const z = p.s * (1.15 - u * .4); g.drawImage(dot(p.c), p.x - z / 2, p.y - z / 2, z, z); }
      else if (p.k === 3) { g.globalAlpha = u * .8; g.strokeStyle = p.c; g.lineWidth = 5 * u; g.beginPath(); g.arc(p.x, p.y, p.s * (1 - u * u), 0, 7); g.stroke(); } }
    if (letters.length) { S.spellT += dt; for (const o of letters) { if (S.spellT > o.w) { const q = 38, c = 9.5; o.vx += ((o.hx - o.x) * q - o.vx * c) * dt; o.vy += ((o.hy - o.y) * q - o.vy * c) * dt; } o.x += o.vx * dt; o.y += o.vy * dt; g.globalAlpha = .84 + .16 * Math.sin(t * 5 + o.p); g.drawImage(dot(o.c), o.x - o.s / 2, o.y - o.s / 2, o.s, o.s); } }
    g.globalCompositeOperation = 'source-over';
    for (const p of live) { if (p.k !== 1 && p.k !== 2) continue; const u = 1 - p.l / p.m; p.r += p.w * dt; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.min(1, u * 2.4);
      if (p.k === 1) { if (starIm.naturalWidth) g.drawImage(starIm, -p.s / 2, -p.s * .56, p.s, p.s * 1.12); } else { g.scale(1, Math.cos(p.l * 7 + p.w)); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s * .35, p.s, p.s * .7); } g.restore(); }
    P = live; g.globalAlpha = 1;
  }
  return Object.assign(S, { frame, burst, firework, spell, unspell, cloud, ALL, RM,
    rise(alt, ms = 1600) { S.from = S.alt; S.to = alt; S.k = 0; S.ms = ms; }, boost(v, sec) { if (RM) return; S.boostV = v; S.boostT = sec; }, clear() { P = []; shells = []; letters = []; S.dimTo = S.ruler = S.sunTo = S.sun = 0; }, count: () => P.length });
})();
