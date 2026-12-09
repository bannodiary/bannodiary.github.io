// Live camera viewfinder + the "analysing your card" overlay drawn over the photo.
(function (g) {
  const $ = (s) => document.querySelector(s);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches && !/[?&]motion/.test(location.search);
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? Math.min(ms, 80) : ms));

  // ── camera ────────────────────────────────────
  // Resolves with a canvas of the captured frame, null if closed, or rejects if no camera.
  async function openCamera(onAlbum) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('nocam');
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
    const v = $('#camVideo'); v.srcObject = stream; await v.play().catch(() => {});
    const scr = $('#camera'); document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s === scr));
    return new Promise((resolve) => {
      const stop = () => { stream.getTracks().forEach(t => t.stop()); v.srcObject = null; off(); };
      const shoot = () => {
        const vw = v.videoWidth, vh = v.videoHeight; if (!vw) return;
        const k = Math.min(1, 1600 / Math.max(vw, vh)), c = document.createElement('canvas');
        c.width = Math.round(vw * k); c.height = Math.round(vh * k); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        stop(); Sound.reset(); Sound.shutter();
        scr.classList.add('flash'); setTimeout(() => scr.classList.remove('flash'), 400);
        resolve(c);
      };
      const close = () => { stop(); Sound.reset(); resolve(null); };
      const album = () => { stop(); Sound.reset(); resolve(null); onAlbum && onAlbum(); };
      const off = () => { $('#camShutter').removeEventListener('click', shoot); $('#camClose').removeEventListener('click', close); $('#camAlbum').removeEventListener('click', album); };
      $('#camShutter').addEventListener('click', shoot); $('#camClose').addEventListener('click', close); $('#camAlbum').addEventListener('click', album);
    });
  }

  // ── analysis overlay ──────────────────────────
  function analyzer(box, img) {
    const cv = box.querySelector('canvas'), x = cv.getContext('2d');
    const dpr = Math.min(2, devicePixelRatio || 1);
    let W, H, map, raf, mode = 'search', t0 = performance.now(), feats = [], dots = null, quad = null, foundT = 0, fadeT = 0;
    function layout() {
      const r = box.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
      const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, s = Math.min(W / iw, H / ih);
      map = { s, ox: (W - iw * s) / 2, oy: (H - ih * s) / 2, iw, ih, r };
    }
    layout();
    function draw(now) {
      const t = (now - t0) / 1000; x.clearRect(0, 0, W, H);
      // scanning grid + sweep line
      const sweepY = (Math.sin(t * 1.6) * .5 + .5) * H, a0 = mode === 'search' ? 1 : Math.max(0, 1 - (now - foundT) / 600);
      if (a0 > 0) {
        for (let gy = 12; gy < H; gy += 22) for (let gx = 12; gx < W; gx += 22) {
          const near = Math.max(0, 1 - Math.abs(gy - sweepY) / 70);
          x.fillStyle = `rgba(201,184,255,${(.12 + near * .7) * a0})`; x.fillRect(gx - 1, gy - 1, 2 + near * 1.5, 2 + near * 1.5);
        }
        const gr = x.createLinearGradient(0, sweepY - 40, 0, sweepY + 40); gr.addColorStop(0, 'rgba(255,216,115,0)'); gr.addColorStop(.5, `rgba(255,236,180,${.55 * a0})`); gr.addColorStop(1, 'rgba(255,216,115,0)');
        x.fillStyle = gr; x.fillRect(0, sweepY - 40, W, 80);
        if (mode === 'search' && Math.random() < .35) feats.push({ x: Math.random() * W, y: Math.random() * H, t });
        feats = feats.filter(f => t - f.t < .9);
        for (const f of feats) { const k = 1 - (t - f.t) / .9, s = 5 + (1 - k) * 6; x.strokeStyle = `rgba(255,255,255,${k * .8 * a0})`; x.lineWidth = 1.2; x.beginPath(); x.moveTo(f.x - s, f.y); x.lineTo(f.x + s, f.y); x.moveTo(f.x, f.y - s); x.lineTo(f.x, f.y + s); x.stroke(); }
      }
      // found: dots ripple over the card, then glowing brackets lock on
      if (dots) {
        const ft = (now - foundT) / 1000, fade = fadeT ? Math.max(0, 1 - (now - fadeT) / 400) : 1;
        x.save(); x.globalCompositeOperation = 'lighter';
        for (const p of dots) {
          const k = Math.min(1, Math.max(0, (ft * 1.6 - p.d) * 4)); if (!k) continue;
          const pulse = p.edge ? 1 : .55 + .45 * Math.sin(ft * 6 + p.d * 12);
          x.fillStyle = p.edge ? `rgba(255,220,130,${k * fade})` : `rgba(180,230,255,${k * .55 * pulse * fade})`;
          const s = p.edge ? 2.6 : 1.6; x.beginPath(); x.arc(p.x, p.y, s * (1 + (1 - k)), 0, 7); x.fill();
        }
        // outline segments between neighbouring edge dots
        x.strokeStyle = `rgba(255,216,115,${Math.min(1, Math.max(0, ft * 1.6 - .7)) * .7 * fade})`; x.lineWidth = 1.4; x.beginPath();
        for (const [a, b] of dots.links) { x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); } x.stroke();
        const qk = Math.min(1, Math.max(0, (ft - .75) / .45));
        if (qk > 0) {
          const e = 1 - Math.pow(1 - qk, 3), grow = 1 + (1 - e) * .25, cx = quad.cx, cy = quad.cy;
          x.shadowColor = '#ffd873'; x.shadowBlur = 16; x.strokeStyle = `rgba(255,236,170,${e * fade})`; x.lineWidth = 3.5; x.lineCap = 'round';
          quad.c.forEach((c, i) => {
            const n = quad.c[(i + 1) % 4], p = quad.c[(i + 3) % 4], X = cx + (c.x - cx) * grow, Y = cy + (c.y - cy) * grow, L = .2;
            x.beginPath(); x.moveTo(X + (n.x - c.x) * L, Y + (n.y - c.y) * L); x.lineTo(X, Y); x.lineTo(X + (p.x - c.x) * L, Y + (p.y - c.y) * L); x.stroke();
          });
        }
        x.restore();
      }
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    const toBox = (fx, fy, r) => ({ x: map.ox + fx * (map.iw / r.fw) * map.s, y: map.oy + fy * (map.ih / r.fh) * map.s });
    return {
      async found(r) {
        layout(); mode = 'found'; foundT = performance.now();
        const [tx, ty, a, b, c, d] = r.T, P = r.outline, cx0 = W / 2, cy0 = H / 2, list = [], key = new Map();
        for (let i = 0; i < P.length; i += 2) { const px = P[i], py = P[i + 1]; const q = toBox(tx + a * px + b * py, ty + c * px + d * py, r); q.gx = Math.round(px / 9); q.gy = Math.round(py / 9); list.push(q); key.set(q.gx + ',' + q.gy, q); }
        const links = [];
        for (const q of list) {
          const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => key.get((q.gx + dx) + ',' + (q.gy + dy)));
          q.edge = nb.some(n => !n);
        }
        for (const q of list) if (q.edge) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const n = key.get((q.gx + dx) + ',' + (q.gy + dy)); if (n && n.edge) links.push([q, n]); }
        const ctr = toBox(tx, ty, r), maxD = Math.max(...list.map(q => Math.hypot(q.x - ctr.x, q.y - ctr.y))) || 1;
        list.forEach(q => (q.d = Math.hypot(q.x - ctr.x, q.y - ctr.y) / maxD * .5));
        dots = list; dots.links = links;
        const cs = [[-120, -127.5], [120, -127.5], [120, 127.5], [-120, 127.5]].map(([px, py]) => toBox(tx + a * px + b * py, ty + c * px + d * py, r));
        quad = { c: cs, cx: ctr.x, cy: ctr.y };
        let ticks = 0; const tk = setInterval(() => { Sound.tick(); if (++ticks > 6) clearInterval(tk); }, 110);
        await wait(1250); Sound.sparkle(); await wait(450);
        const xs = cs.map(p => p.x), ys = cs.map(p => p.y), R = map.r, sc = Math.hypot(a, c) * (map.iw / r.fw) * map.s;
        return { x: R.left + Math.min(...xs), y: R.top + Math.min(...ys), w: 240 * sc, h: 255 * sc, rot: Math.atan2(c, a), cx: R.left + ctr.x, cy: R.top + ctr.y };
      },
      fadeOut() { fadeT = performance.now(); },
      stop() { cancelAnimationFrame(raf); x.clearRect(0, 0, W, H); },
    };
  }

  // Test helper: a fake "photo" of a card lying on a desk.
  async function samplePhoto(design) {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = design.image; });
    const c = document.createElement('canvas'); c.width = 900; c.height = 1200; const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 900, 1200); gr.addColorStop(0, '#c9a27a'); gr.addColorStop(1, '#9a7553'); x.fillStyle = gr; x.fillRect(0, 0, 900, 1200);
    for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(80,50,30,${.05 + (i % 5) * .02})`; x.beginPath(); x.moveTo(0, i * 14 + (i % 3) * 3); x.bezierCurveTo(300, i * 14 + 8, 600, i * 14 - 6, 900, i * 14 + 4); x.stroke(); }
    x.save(); x.translate(450, 610); x.rotate(-.12); const w = 600, h = w * im.height / im.width;
    x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 30; x.shadowOffsetY = 14;
    const m = document.createElement('canvas'); m.width = im.width; m.height = im.height; const mx = m.getContext('2d'); mx.fillStyle = '#fff'; mx.fillRect(0, 0, m.width, m.height); mx.globalCompositeOperation = 'destination-in'; mx.drawImage(im, 0, 0); mx.globalCompositeOperation = 'source-over'; mx.drawImage(im, 0, 0);
    x.drawImage(m, -w / 2, -h / 2, w, h); x.restore(); m.width = m.height = 0;
    return c;
  }

  g.ScanFX = { openCamera, analyzer, samplePhoto, wait };
})(window);
