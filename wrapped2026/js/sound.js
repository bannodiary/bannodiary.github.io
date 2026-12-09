// Tiny synthesized sound kit: projector, shutter, sparkle, whoosh, tick. No audio files.
(function (g) {
  let ctx = null, on = true, master = null;
  const ensure = () => {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination); } catch { return null; } }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  const noise = (dur) => { const b = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(); s.buffer = b; return s; };
  const env = (node, t, a, peak, d) => { const gn = ctx.createGain(); gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(peak, t + a); gn.gain.exponentialRampToValueAtTime(0.0001, t + a + d); node.connect(gn); gn.connect(master); return gn; };
  const tone = (f, t, d, type = 'sine', peak = 0.2) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; env(o, t, 0.005, peak, d); o.start(t); o.stop(t + d + 0.05); };

  const S = {
    get on() { return on; }, set on(v) { on = v; },
    unlock() { ensure(); },
    reset() { try { ctx && ctx.close(); } catch {} ctx = null; master = null; ensure(); },
    sparkle() { if (!on || !ensure()) return; const t = ctx.currentTime; [1568, 2093, 2637, 3136].forEach((f, i) => tone(f, t + i * 0.06, 0.5, 'sine', 0.08)); },
    chime() { if (!on || !ensure()) return; const t = ctx.currentTime; [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * 0.09, 1.1, 'triangle', 0.09)); },
    shutter() { if (!on || !ensure()) return; const t = ctx.currentTime; const n = noise(0.12), f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500; n.connect(f); env(f, t, 0.002, 0.5, 0.05); n.start(t); const n2 = noise(0.1), f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1200; n2.connect(f2); env(f2, t + 0.08, 0.002, 0.35, 0.06); n2.start(t + 0.08); },
    projector(sec = 1.4) { if (!on || !ensure()) return; const t = ctx.currentTime; for (let i = 0; i < sec * 14; i++) { const n = noise(0.03), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 300; n.connect(f); env(f, t + i / 14, 0.002, 0.12, 0.025); n.start(t + i / 14); } },
    whoosh() { if (!on || !ensure()) return; const t = ctx.currentTime; const n = noise(1.0), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3000, t + 0.6); n.connect(f); env(f, t, 0.25, 0.35, 0.6); n.start(t); },
    tick() { if (!on || !ensure()) return; tone(1800, ctx.currentTime, 0.03, 'square', 0.03); },
  };
  g.Sound = S;
})(window);
