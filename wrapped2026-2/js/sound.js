// Every sound is made here: a small tune in C major under the flight, and rewards that always land in key.
const Sound = (() => {
  let ctx = null, out = null, mus = null, on = true, next = 0, step = 0, lift = 0; const N = (n) => 440 * 2 ** ((n - 69) / 12);
  const PENTA = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96], CH = [[48, 64, 67, 71], [45, 60, 64, 67], [41, 60, 65, 69], [43, 59, 62, 67]], ARP = [0, 2, 1, 3, 2, 1, 3, 2];
  const start = () => { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return false; } out = ctx.createGain(); out.gain.value = on ? .5 : 0; const c = ctx.createDynamicsCompressor(); out.connect(c); c.connect(ctx.destination); mus = ctx.createGain(); mus.gain.value = 0; mus.connect(out); mus.gain.linearRampToValueAtTime(.55, ctx.currentTime + 3); next = ctx.currentTime + .1; } if (ctx.state === 'suspended') ctx.resume(); return true; };
  const tone = (f, t, d, type, peak, to = out, slide) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d); a.gain.setValueAtTime(.0001, t); a.gain.linearRampToValueAtTime(peak, t + .008); a.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(a); a.connect(to); o.start(t); o.stop(t + d + .03); };
  let nb = null; const hiss = (t, d, f0, f1, peak, q = 1) => { if (!nb) { nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const x = nb.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; } const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = nb; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); a.gain.setValueAtTime(.0001, t); a.gain.linearRampToValueAtTime(peak, t + d * .3); a.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(f); f.connect(a); a.connect(out); s.start(t); s.stop(t + d + .05); };
  setInterval(() => { // the tune, written a little ahead of time
    if (!ctx || ctx.state !== 'running' || document.hidden) return; if (next < ctx.currentTime) next = ctx.currentTime + .05;
    while (next < ctx.currentTime + .35) { const bar = Math.floor(step / 8) % 4, c = CH[bar], i = step % 8; if (!i) { tone(N(c[0]), next, 2.3, 'triangle', .13, mus); for (const n of c.slice(1)) tone(N(n), next, 2.4, 'sine', .035, mus); }
      if (lift || i % 2 === 0) tone(N(c[1 + ARP[i] % 3] + 12), next, .5, 'triangle', .05 + .02 * lift, mus); if (lift > 1 && i % 4 === 0) tone(110, next, .16, 'sine', .22, mus, 45); step++; next += .29; } }, 120);
  const S = { start, get on() { return on; }, set on(v) { on = v; if (out) out.gain.setTargetAtTime(v ? .5 : 0, ctx.currentTime, .05); }, lift(v) { lift = v; } };
  const def = (n, f) => { S[n] = (...a) => { if (on && ctx && !document.hidden) f(ctx.currentTime, ...a); }; };
  def('blip', (t, i = 0) => tone(420 + (i * 97 % 160), t, .05, 'triangle', .05));
  def('note', (t, i) => { const f = N(PENTA[Math.min(i, PENTA.length - 1)]); tone(f, t, .5, 'triangle', .2); tone(f * 2, t + .03, .35, 'sine', .08); hiss(t, .07, 2600, 5000, .16); });
  def('tick', (t, i = 0) => tone(900 + i * 14, t, .035, 'square', .025));
  def('whoosh', (t, d = .9) => hiss(t, d, 260, 2600, .3, .8));
  def('charge', (t, d) => { tone(90, t, d, 'sawtooth', .05, out, 420); hiss(t, d, 200, 1800, .14); });
  def('launch', (t) => { hiss(t, 1.6, 2400, 180, .5, .6); tone(130, t, .7, 'sine', .4, out, 38); });
  def('win', (t) => [72, 76, 79, 84, 88].forEach((n, i) => { tone(N(n), t + i * .075, .7, 'triangle', .13); tone(N(n + 12), t + i * .075, .4, 'sine', .05); }));
  def('soft', (t) => [76, 72].forEach((n, i) => tone(N(n), t + i * .13, .3, 'triangle', .1)));
  def('crack', (t, i) => { hiss(t, .1, 1800, 900, .4, 2); tone(N(60 + i * 5), t, .2, 'square', .05); });
  def('slam', (t) => { tone(120, t, .4, 'sine', .5, out, 36); hiss(t, .3, 3000, 300, .3); });
  def('scratch', (t) => hiss(t, .06, 3000, 3600, .06, 1.5));
  def('shutter', (t) => { hiss(t, .05, 5000, 2500, .4, 2); hiss(t + .09, .06, 3500, 1800, .3, 2); });
  def('clock', (t) => { tone(1900, t, .03, 'square', .03); tone(950, t + .01, .04, 'triangle', .05); });
  def('reel', (t, d = 2) => { for (let i = 0; i < d * 14; i++) hiss(t + i / 14, .035, 2400, 1700, .07 * (1 - i / d / 16), 3); });
  def('boom', (t) => { tone(95, t, .5, 'sine', .3, out, 34); hiss(t, .9, 1400, 240, .16); [0, 1, 2, 3].forEach((i) => hiss(t + .35 + i * .11, .05, 4000, 5200, .05, 3)); });
  return S;
})();
const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };
