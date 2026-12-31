// Banno 2026, alive: the artwork cut into layers, moved by springs. Hair, ribbon and scarf drag behind when the cloud speeds up,
// the mouth moves while talking, and the face changes with the mood. Only transforms change, so it costs the phone very little.
const Rig = (() => {
  const LAYERS = [['ribbon', 59.56, 10.05, 33.94, 39.71], ['sparkR', 66.84, 44.98, 17.69, 18.75], ['tailL', 19.12, 50.37, 8.97, 19.61], ['cloud', 17.37, 61.76, 67.61, 36.03], ['legR', 45.56, 60.85, 27.41, 22.06], ['legL', 39.02, 65.9, 24.29, 21.23], ['low', 17.17, 64.61, 31.61, 22.33], ['hairBack', 25.62, 16.05, 53.58, 42.89], ['bodyA2', 38.75, 49.88, 36.93, 26.84], ['arm', 24.58, 55.39, 24.32, 10.66], ['bodyB', 42.39, 53.68, 31.86, 17.28], ['head0', 18.93, 3.03, 59.02, 54.87], ['sparkL', 14.82, 36.52, 23.8, 24.63], ['bodyC', 25.49, 56.13, 47.46, 30.64]];
  // Banno's own expressions: eyes and mouths, drawn to sit on the bare head
  const FACES = [['e1', 41.76, 37.32, 26.73, 9.93], ['e2', 40.2, 36.49, 29.66, 9.93], ['e4', 40.68, 37.13, 28.68, 9.56], ['e5', 40.2, 36.49, 28.39, 10.94], ['m1', 51.02, 46.69, 8.59, 3.49], ['m2', 49.85, 45.77, 11.02, 8.46], ['m5', 49.76, 45.4, 11.12, 8.18]];
  const at = ([, x, y, w, h]) => `left:${x}%;top:${y}%;width:${w}%;height:${h}%`, star = (x, y) => `<path transform="translate(${x} ${y})" d="M0-46Q7-9 40 0Q7 9 0 46Q-7 9-40 0Q-7-9 0-46Z" fill="#ffd564" stroke="#160f0a" stroke-width="7" stroke-linejoin="round"/>`;
  const FACE = FACES.map((f) => `<img class="fx" data-f="${f[0]}" src="assets/mascot/${f[0]}.webp" alt="" draggable="false" style="${at(f)}">`).join('') + `<svg class="fx face" data-f="stars" viewBox="0 0 1025 1088" aria-hidden="true">${star(470, 465)}${star(657, 456)}</svg><svg class="fx face" data-f="o" viewBox="0 0 1025 1088" aria-hidden="true"><ellipse cx="567" cy="534" rx="19" ry="23" fill="#fff" stroke="#160f0a" stroke-width="8"/></svg>`;
  const el = document.getElementById('rig'); el.innerHTML = LAYERS.map((l) => `<div class="ml l-${l[0]}"><img src="assets/mascot/${l[0]}.webp" alt="" draggable="false" style="${at(l)}">${l[0] === 'head0' ? FACE : ''}</div>`).join('') + '<button class="r-hit" aria-label="ทักทาย Banno"></button>';
  const L = Object.fromEntries(LAYERS.map(([n]) => [n, el.querySelector('.l-' + n)])), F = Object.fromEntries([...el.querySelectorAll('[data-f]')].map((n) => [n.dataset.f, n]));
  const BASE = 420; el.style.width = BASE + 'px';
  const R = { el, x: 0, y: 0, w: 200, rot: 0, sx: 1, sy: 1, mood: 'idle', talking: false, tw: null, vis: 1, hop: 0, spin: 0 };
  const sp = {}; for (const n of ['head', 'hair', 'ribbon', 'tail', 'arm', 'legL', 'legR', 'cloud']) sp[n] = { a: 0, v: 0 };
  const spring = (n, to, k, c, dt) => { const s = sp[n]; s.v += ((to - s.a) * k - s.v * c) * dt; s.a += s.v * dt; return s.a; };
  let t = 0, blinkAt = 2, px = 0, py = 0, vx = 0, vy = 0, sq = 0, sqv = 0, moodT = 0, back = 'idle', eNow = '', mNow = '', lastW = 0;
  const EASE = { io: (k) => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2), out: (k) => 1 - Math.pow(1 - k, 3), in: (k) => k * k * k, back: (k) => 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2) };
  R.at = (x, y, w) => { R.tw = null; R.x = px = x; R.y = py = y; R.w = w; };
  // fly to a place; arc bends the way there, spin turns head over heels
  R.fly = (x, y, w, ms = 900, { ease = 'io', arc = 0, spin = 0 } = {}) => new Promise((ok) => { R.tw && R.tw.ok(); if (Sky.RM) { ms = Math.min(ms, 350); arc = spin = 0; } R.tw = { x0: R.x, y0: R.y, w0: R.w, x, y, w, ms, t: 0, e: EASE[ease], arc, spin, ok }; });
  R.feel = (m, ms) => { if (R.calm && m !== 'wave') m = 'idle'; R.mood = m; if (!ms) back = m; moodT = ms ? ms / 1000 : 0; if (m === 'joy' || m === 'wow') R.squash(); };
  R.squash = (v = 5) => { sqv += Sky.RM ? 0 : v; };
  R.frame = (dt) => {
    t += dt; if (moodT && (moodT -= dt) <= 0) { moodT = 0; R.mood = back; }
    if (R.tw) { const w = R.tw; w.t += dt * 1000; const k = Math.min(1, w.t / w.ms), e = w.e(k), b = Math.sin(Math.PI * k) * w.arc; R.x = w.x0 + (w.x - w.x0) * e + b; R.y = w.y0 + (w.y - w.y0) * e - Math.abs(b) * .25; R.w = w.w0 + (w.w - w.w0) * e; R.spin = w.spin * 360 * EASE.io(k); if (k === 1) { R.tw = null; R.spin = 0; w.ok(); } }
    const m = R.mood, joy = m === 'joy', q = Math.max(dt, .001); vx += ((R.x - px) / q - vx) * Math.min(1, dt * 12); vy += ((R.y - py) / q - vy) * Math.min(1, dt * 12); px = R.x; py = R.y;
    const lean = Math.max(-20, Math.min(20, vx * .022)), up = Math.max(-1, Math.min(1, vy / 900)), wind = Math.min(1, Sky.v / 900), fl = Math.sin(t * 17) * 4 * wind;
    sqv += (-sq * 260 - sqv * 13) * dt; sq += sqv * dt; const s = Math.max(-.16, Math.min(.16, sq * .35));
    const hop = joy && !R.tw ? Math.abs(Math.sin(t * 6.2)) * .09 : 0, bob = Math.sin(t * 1.9) * .016;
    const head = spring('head', (m === 'think' ? 9 + Math.sin(t * 2) * 2 : m === 'shy' ? -8 + Math.sin(t * 2.4) * 2 : Math.sin(t * 1.4) * 2.4) + (R.talking ? Math.sin(t * 11) * 1.7 : 0) - lean * .55, 90, 11, dt);
    const hair = spring('hair', head * 1.15 - lean * .7 + fl, 60, 7, dt), rib = spring('ribbon', Math.sin(t * 2.1) * 4 - lean * 1.7 + up * 20 + fl * 2.4 - wind * 9, 40, 5, dt), tail = spring('tail', Math.sin(t * 2.4 + 1) * 6 - lean * 1.6 - up * 16 + fl * 2, 40, 5, dt);
    const wave = m === 'wave' || joy, arm = spring('arm', wave ? -9 + Math.sin(t * 13) * 17 : Math.sin(t * 2) * 4 + (m === 'wow' ? -20 : 0) - lean * .5, 190, 15, dt);
    const T = (n, ...a) => { L[n].style.transform = a.join(' '); }, r = (v) => `rotate(${v.toFixed(2)}deg)`;
    T('head0', r(head)); T('hairBack', r(hair)); T('ribbon', r(rib)); T('tailL', r(tail)); T('arm', r(arm)); T('sparkL', r(arm)); const tw = 1 + Math.sin(t * 3.4) * .1 + (joy ? .12 : 0); T('sparkR', r(Math.sin(t * 1.3) * 9), `scale(${tw.toFixed(3)})`);
    // the feet swing over the edge of the cloud, and the cloud gives under the weight
    const kick = joy ? 9 : 4.2, w2 = joy ? 9 : 2.3; T('legL', r(spring('legL', Math.sin(t * w2) * kick - lean * .5 - up * 8, 120, 9, dt))); T('legR', r(spring('legR', Math.sin(t * w2 + 2.1) * kick - lean * .5 - up * 8, 120, 9, dt))); const c = Math.sin(t * 1.9 + .8) * .014 + spring('cloud', hop * 1.1 + up * .05, 150, 9, dt); T('cloud', `scale(${(1 + c).toFixed(4)},${(1 - c * 1.3).toFixed(4)})`);
    const k = R.w / BASE; el.style.transform = `translate3d(${(R.x - BASE * .512).toFixed(1)}px,${(R.y - BASE * .53 + (bob - hop) * R.w).toFixed(1)}px,0) rotate(${(lean * .75 + R.rot + R.spin).toFixed(2)}deg) scale(${(k * (1 + s)).toFixed(4)},${(k * (1 - s)).toFixed(4)})`;
    // the face
    if (t > blinkAt + .15) blinkAt = t + 1.8 + Math.random() * 3.4; const go = wind > .5 && !moodT, e = joy ? 'e2' : m === 'stars' ? 'stars' : m === 'wave' || m === 'shy' || t > blinkAt ? 'e4' : go ? 'e5' : 'e1', mo = R.talking ? ['m1', 'm2', 'm5', 'o'][Math.floor(t * 10) % 4] : m === 'wow' ? 'o' : joy ? 'm2' : go || m === 'stars' || m === 'wave' ? 'm5' : 'm1';
    if (e !== eNow) { eNow && F[eNow].classList.remove('on'); F[e].classList.add('on'); eNow = e; } if (mo !== mNow) { mNow && F[mNow].classList.remove('on'); F[mo].classList.add('on'); mNow = mo; }
    Sky.trail = R.vis ? [R.x + Stage.left, R.y + R.w * .36, Math.hypot(vx, vy)] : null;
  };
  R.show = (v) => { R.vis = v; el.classList.toggle('gone', !v); };
  // the same layers on a canvas; o = { e, m, head, arm, rot } picks the face and the pose
  const art = (n) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `assets/mascot/${n}.webp`; });
  R.paint = async (x, cx, cy, w, { e = 'e2', m = 'm2', head = 0, arm = 0, rot = 0 } = {}) => {
    const h = w * 1088 / 1025, P = 60, c = document.createElement('canvas'), y = c.getContext('2d'); c.width = w + P * 2; c.height = h + P * 2; y.imageSmoothingQuality = 'high'; const O = { head0: [49, 56, head], hairBack: [49, 56, head], ribbon: [63, 46, head * 1.6], arm: [47, 61, arm], sparkL: [47, 61, arm] }, list = LAYERS.flatMap((l) => (l[0] === 'head0' ? [l, ...FACES.filter((f) => f[0] === e || f[0] === m).map((f) => [...f, 'head0'])] : [l]));
    const im = await Promise.all(list.map((l) => art(l[0]))); list.forEach((l, i) => { const [ox, oy, a] = O[l[5] || l[0]] || [0, 0, 0], X = P + ox * w / 100, Y = P + oy * h / 100; y.save(); y.translate(X, Y); y.rotate(a * Math.PI / 180); y.translate(-X, -Y); if (im[i]) y.drawImage(im[i], P + l[1] * w / 100, P + l[2] * h / 100, l[3] * w / 100, l[4] * h / 100); y.restore();
      if (l[0] === 'head0' && e === 'stars') { y.save(); y.translate(X, Y); y.rotate(head * Math.PI / 180); y.translate(-X, -Y); y.translate(P, P); y.scale(w / 1025, w / 1025); for (const [a, b] of [[470, 465], [657, 456]]) { y.save(); y.translate(a, b); const s = new Path2D('M0-46Q7-9 40 0Q7 9 0 46Q-7 9-40 0Q-7-9 0-46Z'); y.lineJoin = 'round'; y.lineWidth = 7; y.strokeStyle = '#160f0a'; y.fillStyle = '#ffd564'; y.fill(s); y.stroke(s); y.restore(); } y.restore(); } });
    x.save(); x.translate(cx, cy); x.rotate(rot * Math.PI / 180); x.shadowColor = 'rgba(6,10,44,.5)'; x.shadowBlur = 36; x.shadowOffsetY = 14; x.drawImage(c, -w * .512 - P, -w * .53 - P); x.restore(); };
  R.LAYERS = LAYERS; R.PORTRAIT = LAYERS.flatMap((l) => (l[0] === 'head0' ? [l, FACES[0], FACES[5]] : [l])); return R;
})();
