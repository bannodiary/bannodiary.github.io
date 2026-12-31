// The stage: where things stand, waiting (a tap skips, holding pauses), Banno's speech, and small drawing helpers.
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const Stage = (() => {
  const el = $('#stage'), view = $('#view'), say = $('#say'), sayP = $('p', say), S = { el, view, W: 0, H: 0, left: 0, run: 0, held: false };
  const size = () => { const r = el.getBoundingClientRect(); S.W = r.width; S.H = r.height; S.left = r.left; const k = S.spots(); el.style.setProperty('--foot', `${Math.round(k.home[2] * 1.06 + 84)}px`); el.style.setProperty('--foot1', `${Math.round(k.home[2] * 1.06 + 14)}px`); el.style.setProperty('--foot2', `${Math.round(k.peek[2] * .58 + 14)}px`); };
  // where Banno can be: [x, y, width]
  S.spots = () => { const { W, H } = S, h = Math.min(W * .54, H * .25), m = Math.min(W * .54, H * .24), b = Math.min(W * .86, H * .43), n = Math.min(W * .84, H * .39), top = (S.words || 0) + 12, d = Math.min(W * .98, H * .47, H - 14 - top), a = Math.min(W * .84, H * .44); return { home: [W / 2, H - h * .53 - 8, h], peek: [W / 2, H - m * .05, m], talk: [W / 2, H * .56, b], down: [W / 2, H + m * .7, m], hero: [W / 2, H * .5, a], stand: [W / 2, H * .7, n], sun: [W / 2, Math.max(H * .71, top + d * .53), d], fly: [W / 2, H * .56, Math.min(W * .92, H * .45)], land: [W / 2, H * .34, Math.min(W * .74, H * .37)], off: [W / 2, H + h, h], up: [W / 2, -h, h] }; };
  // ── waiting ──
  let waits = [], typing = null; S.dead = () => new Promise(() => {});
  S.wait = (ms) => new Promise((ok) => waits.push({ ms: Sky.RM ? ms * .8 : ms, ok, run: S.run }));   // a tap skips it
  S.beat = (ms) => new Promise((ok) => waits.push({ ms, ok, run: S.run, hard: true }));                // a tap does not
  S.tick = (dt) => { if (S.held) return; for (const w of [...waits]) { if (w.run !== S.run) { waits.splice(waits.indexOf(w), 1); continue; } w.ms -= dt * 1000; if (w.ms <= 0) { waits.splice(waits.indexOf(w), 1); w.ok(); } } type(dt); };
  S.tap = null;                                                                                        // a scene that waits for a touch anywhere
  S.skip = () => { if (S.tap) { S.tap(); return true; } if (typing) { typing.n = typing.g.length; return true; } const w = waits.filter((x) => !x.hard); if (!w.length) return false; waits = waits.filter((x) => x.hard); w.forEach((x) => x.run === S.run && x.ok()); return true; };
  S.guard = async (p) => { const r = S.run, v = await p; return r === S.run ? v : S.dead(); };
  S.stop = () => { S.run++; S.tap = null; waits = []; typing = null; S.hush(); };
  // ── speech ──
  const cut = window.Intl?.Segmenter ? ((q) => (s) => [...q.segment(s)].map((x) => x.segment))(new Intl.Segmenter('th')) : (s) => s.match(/[\s\S][\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]*/g) || [];
  function type(dt) { const T = typing; if (!T) return; T.n = Math.min(T.g.length, T.n + dt * 30); const n = Math.floor(T.n); if (n !== T.at) { T.at = n; T.a.textContent = T.g.slice(0, n).join(''); T.b.textContent = T.g.slice(n).join(''); if (n % 3 === 0) Sound.blip(n); } if (n >= T.g.length) { typing = null; Rig.talking = false; T.ok(); } }
  // says a line, keeps it up long enough to read; stay = leave it there
  S.say = async (text, { stay = false, mood } = {}) => { const run = S.run; if (mood) Rig.feel(mood); sayP.innerHTML = '<span></span><span class="to"></span>'; const [a, b] = sayP.children, g = cut(text); b.textContent = text; say.classList.remove('on'); void say.offsetWidth; say.classList.add('on'); place(true); Rig.talking = true;
    await new Promise((ok) => { typing = { g, n: 0, at: -1, a, b, ok }; }); if (run !== S.run) return S.dead(); await S.wait(700 + g.length * 34); if (!stay) S.hush(); };
  S.hush = () => { say.classList.remove('on'); Rig.talking = false; };
  let sh = 0; const place = S.place = (fresh) => { if (!say.classList.contains('on')) return; if (fresh) sh = say.offsetHeight; const y = Math.max(70, Rig.y - Rig.w * .5 - sh - 6); say.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`; };
  // ── what is on the stage ──
  S.put = (html, cls = '') => { const old = $$('.card:not(.leave)', view); old.forEach((o) => { o.classList.add('leave'); setTimeout(() => o.remove(), 380); }); const d = document.createElement('section'); d.className = 'card ' + cls; d.innerHTML = html; view.append(d); return d; };
  S.clear = () => $$('.card', view).forEach((o) => { o.classList.add('leave'); setTimeout(() => o.remove(), 380); });
  S.mid = (n) => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  // letters sit in the middle by their ink, not by their line box
  const pen = document.createElement('canvas').getContext('2d');
  S.ink = (n) => { const s = getComputedStyle(n); pen.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; const m = pen.measureText(n.textContent), a = m.fontBoundingBoxAscent, d = m.fontBoundingBoxDescent, dy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent - a + d) / 2, dx = (m.width - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft)) / 2; n.style.translate = `${dx.toFixed(1)}px ${dy.toFixed(1)}px`; };
  S.flash = (c = '#fff', ms = 900) => $('#flash').animate([{ opacity: 0, background: c }, { opacity: .38, background: c, offset: .25 }, { opacity: 0, background: c }], { duration: ms, easing: 'ease-in-out' });
  S.count = (n, from, to, ms, dec = 0, each) => new Promise((ok) => { const run = S.run; let t = 0, last = null; const fmt = (v) => Number(v).toLocaleString('en-US', { useGrouping: false, minimumFractionDigits: dec, maximumFractionDigits: dec }); S.tasks.add(function f(dt) { if (run !== S.run || !n.isConnected) return S.tasks.delete(f); if (S.held) return; t += dt * 1000; const k = Math.min(1, t / ms), e = 1 - Math.pow(1 - k, 3), v = fmt(from + (to - from) * e); if (v !== last) { n.textContent = last = v; each && each(k); } if (k === 1) { S.tasks.delete(f); ok(); } }); });
  S.tasks = new Set(); addEventListener('resize', () => { size(); S.onsize && S.onsize(); }); S.size = size; return S;
})();
