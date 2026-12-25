// Sky canvas: layered stars, milky band, chapter palettes, star-warp transition, sparkle bursts.
(function (g) {
  const THEMES = {
    gateway:  { top: '#0a0a2c', mid: '#2b2f86', bot: '#8d8fe0', band: 'rgba(196,170,255,.22)', star: 1 },
    clock:    { top: '#060a22', mid: '#16245e', bot: '#3a4aa0', band: 'rgba(255,214,140,.14)', star: 1 },
    fragments:{ top: '#060b26', mid: '#16306e', bot: '#2c6a9c', band: 'rgba(140,230,255,.18)', star: 1 },
    library:  { top: '#0b0826', mid: '#2a1d64', bot: '#5e4aa0', band: 'rgba(255,190,230,.16)', star: 1 },
    starlight:{ top: '#07060c', mid: '#1c1608', bot: '#4a3a14', band: 'rgba(255,214,120,.18)', star: 1 },
    beyond:   { top: '#020108', mid: '#0c0822', bot: '#22163c', band: 'rgba(255,214,140,.10)', star: .9 }, // dark: what comes next is still a secret
  };
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  class Sky {
    constructor(canvas) {
      this.c = canvas; this.x = canvas.getContext('2d');
      this.from = this.to = THEMES.gateway; this.t = 1; this.warp = 0; this.warpTarget = 0;
      this.parts = []; this.stars = [];
      this.resize(); addEventListener('resize', () => this.resize());
      for (let i = 0; i < 260; i++) this.stars.push({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(), tw: Math.random() * 6.28, s: Math.random() });
      this.last = performance.now(); requestAnimationFrame((t) => this.frame(t));
    }
    resize() {
      const d = Math.min(1.5, devicePixelRatio || 1); // a full-screen canvas at 2x/3x is the costliest thing on a phone
      const w = this.c.clientWidth, h = this.c.clientHeight;
      if (!w || !h || (w === this.w && Math.abs(h - this.h) < 130)) return; // a phone's address bar sliding: redrawing would flash
      this.w = w; this.h = h;
      this.c.width = this.w * d; this.c.height = this.h * d; this.x.setTransform(d, 0, 0, d, 0, 0);
    }
    theme(name) { const th = THEMES[name] || THEMES.gateway; if (th === this.to) return; this.from = this.cur || this.to; this.to = th; this.t = 0; }
    // Star warp: ramp up, hold, release. Returns a promise resolved at peak (swap scenes there).
    warpPulse(ms = 900) {
      if (reduce) return Promise.resolve();
      this.warpTarget = 1;
      return new Promise((res) => setTimeout(() => { res(); setTimeout(() => (this.warpTarget = 0), ms * 0.25); }, ms * 0.55));
    }
    burst(x, y, opts = {}) {
      if (reduce) return;
      const cols = opts.colors || ['#fff', '#ffe08a', '#cfc4f5', '#9ff0ff'], n = opts.n || 46;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.28, v = (opts.speed || 4) * (0.4 + Math.random());
        this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (opts.up || 1), life: 1, s: 2 + Math.random() * 4, c: cols[i % cols.length], star: Math.random() < 0.5 });
      }
    }
    pal() {
      const k = Math.min(1, this.t), e = k * k * (3 - 2 * k), A = this.from, B = this.to;
      const p = { top: mix(hex(A.top), hex(B.top), e), mid: mix(hex(A.mid), hex(B.mid), e), bot: mix(hex(A.bot), hex(B.bot), e), star: A.star + (B.star - A.star) * e, band: e < 0.5 ? A.band : B.band };
      this.cur = this.t >= 1 ? B : this.cur; return p;
    }
    frame(now) {
      requestAnimationFrame((t) => this.frame(t));
      if (now - this.last < 11) return; // 120/144 Hz screens: every other frame is enough here
      const dt = Math.max(0, Math.min(50, now - this.last)), f = dt / 16.7; this.last = now; // f: same speed on every screen
      if (this.t < 1) this.t += dt / 1400;
      this.warp += (this.warpTarget - this.warp) * Math.min(1, dt / 160);
      const { x, w, h } = this, p = this.pal();
      const gr = x.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, rgb(p.top)); gr.addColorStop(0.55, rgb(p.mid)); gr.addColorStop(1, rgb(p.bot));
      x.fillStyle = gr; x.fillRect(0, 0, w, h);
      // milky band
      x.save(); x.translate(w * 0.5, h * 0.35); x.rotate(-0.5);
      const bg = x.createRadialGradient(0, 0, 0, 0, 0, Math.max(w, h) * 0.7);
      bg.addColorStop(0, p.band); bg.addColorStop(1, 'rgba(0,0,0,0)');
      x.scale(1, 0.28); x.fillStyle = bg; x.beginPath(); x.arc(0, 0, Math.max(w, h) * 0.7, 0, 6.28); x.fill(); x.restore();
      // stars (with warp streaks)
      const cx = w / 2, cy = h * 0.45, sp = 0.0004 + this.warp * 0.03;
      for (const s of this.stars) {
        if (!reduce) s.z -= sp * dt * 0.06; if (s.z <= 0.02) { s.z = 1; s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; }
        const k = 0.35 / s.z, px = cx + s.x * w * k, py = cy + s.y * h * k;
        if (px < -20 || px > w + 20 || py < -20 || py > h + 20) { s.z = 1; continue; }
        const tw = 0.55 + 0.45 * Math.sin(now / 600 + s.tw), a = Math.min(1, (1 - s.z) * 1.4) * tw * p.star;
        const r = (1 - s.z) * 1.8 + s.s * 0.6;
        if (this.warp > 0.05) {
          const k2 = 0.35 / (s.z + sp * 6), qx = cx + s.x * w * k2, qy = cy + s.y * h * k2;
          // plain strokes: a gradient per star per frame made the warp stutter on phones
          x.strokeStyle = s.s > 0.7 ? `rgba(190,255,215,${a})` : `rgba(255,248,225,${a})`;
          x.lineWidth = r * 1.4; x.lineCap = 'round'; x.beginPath(); x.moveTo(qx, qy); x.lineTo(px, py); x.stroke();
        } else {
          x.fillStyle = `rgba(255,255,255,${a})`; x.beginPath(); x.arc(px, py, r, 0, 6.28); x.fill();
          if (s.s > 0.93 && a > 0.4) { x.fillStyle = `rgba(255,255,255,${a * 0.8})`; x.fillRect(px - r * 4, py - 0.5, r * 8, 1); x.fillRect(px - 0.5, py - r * 4, 1, r * 8); }
        }
      }
      // particles
      for (const q of this.parts) {
        q.x += q.vx * f; q.y += q.vy * f; q.vy += 0.08 * f; q.vx *= Math.pow(0.98, f); q.life -= dt / 1300;
        x.globalAlpha = Math.max(0, q.life); x.fillStyle = q.c;
        if (q.star) { x.save(); x.translate(q.x, q.y); x.rotate(q.life * 4); const s = q.s * 1.6; x.beginPath(); x.moveTo(0, -s); x.lineTo(s * .25, -s * .25); x.lineTo(s, 0); x.lineTo(s * .25, s * .25); x.lineTo(0, s); x.lineTo(-s * .25, s * .25); x.lineTo(-s, 0); x.lineTo(-s * .25, -s * .25); x.fill(); x.restore(); }
        else { x.beginPath(); x.arc(q.x, q.y, q.s / 2, 0, 6.28); x.fill(); }
      }
      x.globalAlpha = 1; this.parts = this.parts.filter(q => q.life > 0);
    }
  }
  g.Sky = Sky;
})(window);
