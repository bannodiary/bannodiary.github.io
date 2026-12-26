// Banno 2026, alive: the artwork cut into layers, moved by springs. Hair, ribbon and scarf drag behind when the cloud speeds up,
// the mouth moves while talking, and the face changes with the mood. Only transforms change, so it costs the phone very little.
const Rig = (() => {
  const LAYERS = [['base', 22.37, 34.19, 56.57, 36.4], ['ribbon', 59.56, 10.05, 33.94, 39.71], ['sparkR', 66.84, 44.98, 17.69, 18.75], ['tailL', 19.12, 50.37, 8.97, 19.61], ['bodyA1', 17.3, 48.77, 67.62, 48.77], ['hairBack', 25.62, 16.05, 53.58, 42.89],
    ['bodyA2', 38.75, 49.88, 36.93, 26.84], ['arm', 24.58, 55.39, 24.32, 10.66], ['bodyB', 42.39, 53.68, 31.86, 17.28], ['head', 19.12, 3.19, 58.65, 54.53], ['sparkL', 14.82, 36.52, 23.8, 24.63], ['bodyC', 25.49, 56.13, 47.46, 30.64]];
  const skin = '<g fill="#fadcc4"><ellipse cx="470" cy="465" rx="44" ry="49"/><ellipse cx="657.5" cy="456" rx="44" ry="49"/></g>';
  const brow = '<g fill="#000"><path d="M513.8 435.5C514.7 432.9 513.3 430 510.6 429.2L442 406.1C439.3 405.2 436.5 406.7 435.6 409.3C434.7 411.9 436.1 414.7 438.8 415.6L507.4 438.7C510 439.6 512.9 438.2 513.8 435.5Z"/><path d="M696 400.5C695.3 398.2 692.7 397 690.4 397.7L621 421C618.6 421.8 617.3 424.3 618.1 426.7C618.9 429 621.4 430.3 623.8 429.5L693.2 406.2C695.6 405.4 696.9 402.9 696 400.5Z"/></g>';
  const patch = '<rect x="509" y="492" width="116" height="92" rx="30" fill="#fadcc4"/>', ink = 'fill="none" stroke="#160f0a" stroke-width="10" stroke-linecap="round"';
  const star = (x, y) => `<path transform="translate(${x} ${y})" d="M0-46Q7-9 40 0Q7 9 0 46Q-7 9-40 0Q-7-9 0-46Z" fill="#ffd564" stroke="#160f0a" stroke-width="7" stroke-linejoin="round"/>`;
  const FACE = `<svg class="face" viewBox="0 0 1025 1088" aria-hidden="true">
    <g data-e="blink">${skin}<g ${ink}><path d="M436 470Q470 494 505 468"/><path d="M623 461Q657 485 692 459"/></g>${brow}</g>
    <g data-e="joy">${skin}<g ${ink} stroke-width="12"><path d="M434 482Q470 430 506 480"/><path d="M621 473Q657 421 693 471"/></g></g>
    <g data-e="stars">${skin}${star(470, 465)}${star(657, 456)}</g>
    <g data-m="small">${patch}<path d="M538 530Q567 560 597 528" ${ink}/></g>
    <g data-m="mid">${patch}<path d="M536 518H599Q596 556 567 556T536 518Z" fill="#fff" stroke="#160f0a" stroke-width="8" stroke-linejoin="round"/></g>
    <g data-m="o">${patch}<ellipse cx="567" cy="538" rx="20" ry="25" fill="#8c3b34" stroke="#160f0a" stroke-width="8"/></g>
    <g data-x="blush" stroke="#ee7f63" stroke-width="9" stroke-linecap="round"><path d="M408 534l15-24M432 536l15-24M456 538l15-24"/><path d="M642 530l15-24M666 532l15-24M690 534l15-24"/></g></svg>`;
  const el = document.getElementById('rig'); el.innerHTML = LAYERS.map(([n, x, y, w, h]) => `<div class="ml l-${n}"><img src="assets/mascot/${n}.webp" alt="" draggable="false" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%">${n === 'head' ? FACE : ''}</div>`).join('') + '<button class="r-hit" aria-label="ทักทาย Banno"></button>';
  const L = Object.fromEntries(LAYERS.map(([n]) => [n, el.querySelector('.l-' + n)])), G = (q) => Object.fromEntries([...el.querySelectorAll(`[data-${q}]`)].map((n) => [n.dataset[q], n])), eyes = G('e'), mouths = G('m'), blush = el.querySelector('[data-x]');
  const BASE = 420; el.style.width = BASE + 'px';
  const R = { el, x: 0, y: 0, w: 200, rot: 0, sx: 1, sy: 1, mood: 'idle', talking: false, tw: null, vis: 1, hop: 0, spin: 0 };
  const sp = {}; for (const n of ['head', 'hair', 'ribbon', 'tail', 'arm']) sp[n] = { a: 0, v: 0 };
  const spring = (n, to, k, c, dt) => { const s = sp[n]; s.v += ((to - s.a) * k - s.v * c) * dt; s.a += s.v * dt; return s.a; };
  let t = 0, blinkAt = 2, px = 0, py = 0, vx = 0, vy = 0, sq = 0, sqv = 0, moodT = 0, back = 'idle', eNow = '', mNow = '', bNow = null, lastW = 0;
  const EASE = { io: (k) => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2), out: (k) => 1 - Math.pow(1 - k, 3), in: (k) => k * k * k, back: (k) => 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2) };
  R.at = (x, y, w) => { R.tw = null; R.x = px = x; R.y = py = y; R.w = w; };
  // fly to a place; arc bends the way there, spin turns head over heels
  R.fly = (x, y, w, ms = 900, { ease = 'io', arc = 0, spin = 0 } = {}) => new Promise((ok) => { R.tw && R.tw.ok(); if (Sky.RM) { ms = Math.min(ms, 350); arc = spin = 0; } R.tw = { x0: R.x, y0: R.y, w0: R.w, x, y, w, ms, t: 0, e: EASE[ease], arc, spin, ok }; });
  R.feel = (m, ms) => { R.mood = m; if (!ms) back = m; moodT = ms ? ms / 1000 : 0; if (m === 'joy' || m === 'wow') R.squash(); };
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
    T('head', r(head)); T('hairBack', r(hair)); T('ribbon', r(rib)); T('tailL', r(tail)); T('arm', r(arm)); T('sparkL', r(arm)); const tw = 1 + Math.sin(t * 3.4) * .1 + (joy ? .12 : 0); T('sparkR', r(Math.sin(t * 1.3) * 9), `scale(${tw.toFixed(3)})`);
    const k = R.w / BASE; el.style.transform = `translate3d(${(R.x - BASE / 2).toFixed(1)}px,${(R.y - BASE * .53 + (bob - hop) * R.w).toFixed(1)}px,0) rotate(${(lean * .75 + R.rot + R.spin).toFixed(2)}deg) scale(${(k * (1 + s)).toFixed(4)},${(k * (1 - s)).toFixed(4)})`;
    // the face
    if (t > blinkAt + .13) blinkAt = t + 1.6 + Math.random() * 3.4; const e = joy || m === 'bye' ? 'joy' : m === 'stars' ? 'stars' : t > blinkAt ? 'blink' : ''; const mo = R.talking ? ['', 'small', 'mid', 'o'][Math.floor(t * 11) % 4] : m === 'wow' ? 'o' : m === 'shy' || m === 'think' ? 'small' : '', b = m === 'shy' || joy;
    if (e !== eNow) { eNow && eyes[eNow].classList.remove('on'); e && eyes[e].classList.add('on'); eNow = e; } if (mo !== mNow) { mNow && mouths[mNow].classList.remove('on'); mo && mouths[mo].classList.add('on'); mNow = mo; } if (b !== bNow) blush.classList.toggle('on', bNow = b);
    Sky.trail = R.vis ? [R.x + Stage.left, R.y + R.w * .36, Math.hypot(vx, vy)] : null;
  };
  R.show = (v) => { R.vis = v; el.classList.toggle('gone', !v); };
  R.LAYERS = LAYERS; return R;
})();
