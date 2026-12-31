// Scanning the postcard: the live camera, "reading the card" drawn over the photo, and the check that a card is really there.
// Any of Banno's cards opens the flight; the all-gold one and the camp ones add a scene of their own.
const Scan = (() => {
  const CARDS = 'gold-wink gold-gentle gold-grin blue-smile blue-excited blue-brave blue-happy ywc-grin ywc-wink glory-awards golden-glory'.split(' '), SEEN = .45; // a real card scores .6 and up, photos without one about .3
  const box = document.createElement('div'); box.id = 'scan'; box.innerHTML = `
    <section class="cam" hidden><video playsinline muted autoplay></video><div class="guide" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></div><p>วางการ์ดให้อยู่ในกรอบ แล้วกดปุ่มกลม</p>
      <div class="bar"><button class="x">ยกเลิก</button><button class="shot" aria-label="ถ่ายรูปการ์ด"><i></i></button><button class="alb">อัลบั้ม</button></div></section>
    <section class="read" hidden><div class="in"><div class="photo"><img alt="รูปการ์ดที่ถ่าย"><canvas aria-hidden="true"></canvas></div><p class="st" aria-live="polite"></p></div></section>
    <input type="file" accept="image/*" class="f-cam" capture="environment" hidden><input type="file" accept="image/*" class="f-lib" hidden>`;
  document.body.append(box); const cam = $('.cam', box), read = $('.read', box), video = $('video', box), im = $('.photo img', box), st = $('.st', box), wait = (ms) => new Promise((r) => setTimeout(r, Sky.RM ? Math.min(ms, 120) : ms));

  let rec = null; // the reader is loaded when the scan page opens, not before
  const make = () => new StickerRecognizer().init(CARDS.map((id) => ({ id, image: `assets/cards/${id}.webp` })));
  const ready = () => rec || (rec = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/recognizer.js?v=2'; s.onload = ok; s.onerror = no; document.head.append(s); }).then(make).catch((e) => { rec = null; throw e; }));

  const pick = (sel) => new Promise((ok) => { const i = $(sel, box); i.value = ''; i.onchange = () => ok(i.files[0] || null); i.oncancel = () => ok(null); i.click(); });
  async function shoot() { // a photo (canvas or file), or null
    let stream; try { if (!navigator.mediaDevices?.getUserMedia) throw 0; stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false }); } catch { return pick('.f-cam'); } // no live camera: the phone's own camera app
    video.srcObject = stream; await video.play().catch(() => {}); cam.hidden = false;
    return new Promise((ok) => { const stop = () => { stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; cam.hidden = true; };
      $('.x', cam).onclick = () => { stop(); ok(null); }; $('.alb', cam).onclick = () => { const p = pick('.f-lib'); stop(); ok(p); };
      $('.shot', cam).onclick = () => { const w = video.videoWidth, h = video.videoHeight; if (!w) return; const k = Math.min(1, 1600 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(video, 0, 0, c.width, c.height); stop(); Sound.shutter(); ok(c); }; });
  }

  // the overlay: a grid of light and a sweeping line while looking, then dots light up along the card and corners lock on
  function overlay() {
    const el = $('.photo', box), cv = $('canvas', el), x = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1); let W, H, map, raf, t0 = performance.now(), feats = [], dots = null, quad = null, foundT = 0, fadeT = 0;
    const layout = () => { const r = el.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); const s = Math.min(W / im.naturalWidth, H / im.naturalHeight); map = { s, ox: (W - im.naturalWidth * s) / 2, oy: (H - im.naturalHeight * s) / 2, r }; }; layout();
    const draw = (now) => { raf = requestAnimationFrame(draw); const t = (now - t0) / 1000, sy = (Math.sin(t * 1.6) * .5 + .5) * H, a0 = !foundT ? 1 : Math.max(0, 1 - (now - foundT) / 600); x.clearRect(0, 0, W, H);
      if (a0 > 0) { for (let gy = 12; gy < H; gy += 22) for (let gx = 12; gx < W; gx += 22) { const near = Math.max(0, 1 - Math.abs(gy - sy) / 70); x.fillStyle = `rgba(190,215,255,${(.12 + near * .7) * a0})`; x.fillRect(gx - 1, gy - 1, 2 + near * 1.5, 2 + near * 1.5); }
        const g = x.createLinearGradient(0, sy - 40, 0, sy + 40); g.addColorStop(0, 'rgba(255,217,138,0)'); g.addColorStop(.5, `rgba(255,236,190,${.55 * a0})`); g.addColorStop(1, 'rgba(255,217,138,0)'); x.fillStyle = g; x.fillRect(0, sy - 40, W, 80);
        if (!foundT && Math.random() < .35) feats.push({ x: Math.random() * W, y: Math.random() * H, t }); feats = feats.filter((f) => t - f.t < .9); for (const f of feats) { const k = 1 - (t - f.t) / .9, s = 5 + (1 - k) * 6; x.strokeStyle = `rgba(255,255,255,${k * .8 * a0})`; x.lineWidth = 1.2; x.beginPath(); x.moveTo(f.x - s, f.y); x.lineTo(f.x + s, f.y); x.moveTo(f.x, f.y - s); x.lineTo(f.x, f.y + s); x.stroke(); } }
      if (dots) { const ft = (now - foundT) / 1000, fade = fadeT ? Math.max(0, 1 - (now - fadeT) / 400) : 1; x.save(); x.globalCompositeOperation = 'lighter';
        for (const p of dots) { const k = Math.min(1, Math.max(0, (ft * 1.6 - p.d) * 4)); if (!k) continue; x.fillStyle = p.edge ? `rgba(255,222,150,${k * fade})` : `rgba(180,225,255,${k * .5 * (.55 + .45 * Math.sin(ft * 6 + p.d * 12)) * fade})`; x.beginPath(); x.arc(p.x, p.y, (p.edge ? 2.6 : 1.6) * (2 - k), 0, 7); x.fill(); }
        const q = Math.min(1, Math.max(0, (ft - .75) / .45)); if (q > 0) { const e = 1 - Math.pow(1 - q, 3), grow = 1 + (1 - e) * .25; x.shadowColor = '#ffd98a'; x.shadowBlur = 16; x.strokeStyle = `rgba(255,236,180,${e * fade})`; x.lineWidth = 3; x.lineCap = 'round'; quad.c.forEach((c, i) => { const n = quad.c[(i + 1) % 4], p = quad.c[(i + 3) % 4], X = quad.x + (c.x - quad.x) * grow, Y = quad.y + (c.y - quad.y) * grow; x.beginPath(); x.moveTo(X + (n.x - c.x) * .2, Y + (n.y - c.y) * .2); x.lineTo(X, Y); x.lineTo(X + (p.x - c.x) * .2, Y + (p.y - c.y) * .2); x.stroke(); }); }
        x.restore(); } }; raf = requestAnimationFrame(draw);
    return { fade() { fadeT = performance.now(); }, stop() { cancelAnimationFrame(raf); x.clearRect(0, 0, W, H); },
      async found(r) { layout(); foundT = performance.now(); const [tx, ty, a, b, c, d] = r.T, at = (px, py) => ({ x: map.ox + (tx + a * px + b * py) * (im.naturalWidth / r.fw) * map.s, y: map.oy + (ty + c * px + d * py) * (im.naturalHeight / r.fh) * map.s }), P = r.outline, key = new Set(), L = []; for (let i = 0; i < P.length; i += 2) { const q = at(P[i], P[i + 1]); q.g = [Math.round(P[i] / 9), Math.round(P[i + 1] / 9)]; key.add(q.g.join()); L.push(q); }
        const m = at(0, 0), far = Math.max(...L.map((q) => Math.hypot(q.x - m.x, q.y - m.y))) || 1; for (const q of L) { q.edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => !key.has(`${q.g[0] + i},${q.g[1] + j}`)); q.d = Math.hypot(q.x - m.x, q.y - m.y) / far * .5; }
        quad = { x: m.x, y: m.y, c: [[-120, -127.5], [120, -127.5], [120, 127.5], [-120, 127.5]].map(([i, j]) => at(i, j)) }; dots = L; for (let i = 0; i < 6; i++) setTimeout(() => Sound.tick(i * 8), i * 110); await wait(1250); Sound.win(); await wait(500);
        return { x: map.r.left + m.x, y: map.r.top + m.y, w: 240 * Math.hypot(a, c) * (im.naturalWidth / r.fw) * map.s }; } };
  }

  // photo → where the card is on the screen { x, y, w }, or null when there is no card in it
  async function look(photo) {
    if (im.src.startsWith('blob:')) URL.revokeObjectURL(im.src); im.src = photo instanceof HTMLCanvasElement ? photo.toDataURL('image/jpeg', .9) : URL.createObjectURL(photo); await im.decode().catch(() => {});
    read.hidden = false; read.className = 'read'; st.textContent = 'กำลังหาการ์ด'; if (!im.naturalWidth) { read.hidden = true; return null; } const ov = overlay(), t0 = performance.now(); let r = null;
    for (let i = 0; i < 2 && !r; i++) { try { r = await (await ready()).recognize(im, (s) => { st.textContent = s === 'compare' || s === 'refine' ? 'เจอขอบการ์ดแล้ว' : 'กำลังหาการ์ด'; }); } catch (e) { rec = window.StickerRecognizer ? make() : null; rec && rec.catch(() => {}); console.warn('scan', e); } }
    await wait(Math.max(0, 1500 - (performance.now() - t0))); if (!(r && r.results && r.results[0] && r.align >= SEEN)) { ov.stop(); read.hidden = true; return null; }
    const at = await ov.found(r); st.textContent = 'เจอการ์ดแล้ว'; read.classList.add('locked'); await wait(450); ov.fade(); return { ...at, card: which(r.results), stop: () => ov.stop() };
  }
  // yellow light can make a plain card look like the all-gold one, so gold has to win clearly
  const which = ([a, ...more]) => (a.id === 'golden-glory' && a.score - (more.find((q) => q.id === 'glory-awards')?.score ?? 0) < .2 ? 'glory-awards' : a.id);
  // the photo dives into the card
  const dive = (at) => { const b = $('.in', read), r = b.getBoundingClientRect(); const X = `${at.x - r.left}px`, Y = `${at.y - r.top}px`; b.style.transformOrigin = `${X} ${Y}`; b.style.setProperty('--x', X); b.style.setProperty('--y', Y); b.style.setProperty('--r2', `${Math.round(at.w * .62)}px`); void b.offsetWidth; read.classList.add('dive'); setTimeout(() => { read.hidden = true; at.stop(); }, 1200); };
  return { ready, shoot, album: () => pick('.f-lib'), look, dive };
})();
