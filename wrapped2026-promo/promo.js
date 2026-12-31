// One take, cut fast: Banno Award 2026 is back → the face of everyone who got one → they become one card → it cracks and Banno bursts out → the years run backwards to the first → the link.
// Behind it all is a wall of the friends who were in the Dumps.
(() => {
  const S = Stage, view = S.view, W = () => S.W, H = () => S.H, home = 'https://bannodiary.github.io/wrapped2026/', IMG = '../wrapped2026-promo/img/', quiet = Sky.RM;
  S.size(); Rig.at(W() / 2, H() * .5, W() * .6); Rig.show(false);
  const load = (s) => { const i = new Image(); i.src = s; return i; }, sheets = [0, 1].map((n) => load(`${IMG}f${n}.webp?v=1`)), N = 192, T = 132, flat = [], got = load(`${IMG}r0.webp?v=2`), G = 169, GT = 112;   // got: everyone who was handed a card this year, in the order they got it

  // ── the wall of friends ──
  // on: how much of it shows · speed: columns running up and down · lit: share of the faces that are lit · pull: 0 the wall … 1 all of them in the middle
  const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.id = 'wall'; $('#sky').after(cv);
  const wall = { on: 0, speed: 1, lit: 1, pull: 0, to: {}, y: 0, t: 0, dim: .5, key: '' };
  const go = (to, ms = 0) => { for (const [k, v] of Object.entries(to)) { if (ms) wall.to[k] = [wall[k], v, 0, ms]; else { delete wall.to[k]; wall[k] = v; } } };
  const rnd = (n) => ((Math.sin(n * 127.1) * 43758.5453) % 1 + 1) % 1;
  function paint(dt) {
    for (const [k, a] of Object.entries(wall.to)) { a[2] = Math.min(1, a[2] + dt * 1000 / a[3]); const e = a[2] * a[2] * (3 - 2 * a[2]); wall[k] = a[0] + (a[1] - a[0]) * e; if (a[2] >= 1) delete wall.to[k]; }
    const k = Math.min(3, devicePixelRatio || 1), w = innerWidth, h = innerHeight, key = w + 'x' + h + k; if (key !== wall.key) { wall.key = key; cv.width = w * k; cv.height = h * k; }
    if (wall.got) { paintGot(); return; }
    cv.style.opacity = wall.on; if (wall.on < .01) return; wall.t += dt; wall.y += dt * wall.speed * (quiet ? .25 : 1);
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h);
    const cols = Math.max(8, Math.round(w / 56)), s = w / cols, rows = Math.ceil(h / s) + 1, p = wall.pull, cx = w / 2, cy = h * .5, G1 = wall.tight ? -.3 : 1; // tight: no gaps, or the fireworks behind shine through them as bright squares
    for (let c = 0; c < cols; c++) { const off = wall.y * s * (c % 2 ? 1 : -1) * (.8 + rnd(c) * .5), base = Math.floor(off / s), fr = off - base * s;
      for (let r = -1; r < rows; r++) { if (p >= 1) continue; const n = (((r - base) * 7 + c * 31) % N + N) % N, id = n, sh = flat[Math.floor(n / 96)]; if (!sh) continue;
        const q = rnd(id * 3.3 + c), a = wall.lit >= 1 ? 1 : q < wall.lit ? 1 : 0; if (!a) continue;
        let x = c * s, y = r * s + fr, z = s; if (p) { const e = Math.min(1, Math.max(0, p * 1.5 - q * .5)), f = e * e, d = 1 - f, an = f * 2.6, dx = (x + s / 2 - cx) * d, dy = (y + s / 2 - cy) * d; x = cx + dx * Math.cos(an) - dy * Math.sin(an); y = cy + dx * Math.sin(an) + dy * Math.cos(an); z = s * (1 - f * .86); x -= z / 2; y -= z / 2; }
        const m = n % 96; g.drawImage(sh, (m % 12) * T + 1, Math.floor(m / 12) * T + 1, T - 2, T - 2, x + G1, y + G1, z - G1 * 2, z - G1 * 2); } }
    if (wall.dim && p < 1) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(8,12,62,${wall.dim * (1 - p * .8)})`; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; }
  }
  // this year's cards, one small square each, in the order they were given
  function paintGot() {
    const w = innerWidth, h = innerHeight, k = Math.min(3, devicePixelRatio || 1); let cols = Math.ceil(Math.sqrt(G * w / h)); while (cols * Math.ceil(h * cols / w) < G) cols++; if (Math.ceil(h * (cols - 1) / w) * (cols - 1) >= G) cols--;
    const s = w / cols, rows = Math.ceil(h / s), oy = 0, p = wall.pull; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); cv.style.opacity = wall.on; wall.slots = cols * rows;
    for (let i = 0; i < Math.min(wall.slots, Math.ceil(wall.n)); i++) { const m = i % G, born = Math.min(1, (wall.n - i) / 7), q = rnd(i * 3.3); let x = (i % cols + .5) * s, y = oy + (Math.floor(i / cols) + .5) * s, z = s * (1 + (1 - born) * .9), f = 0;
      if (p) { f = Math.min(1, Math.max(0, p * 1.5 - q * .5)) ** 2; const d = 1 - f, an = f * 2.4, dx = (x - w / 2) * d, dy = (y - h * wall.cy) * d; x = w / 2 + dx * Math.cos(an) - dy * Math.sin(an); y = h * wall.cy + dx * Math.sin(an) + dy * Math.cos(an); z = s * (1 - f * .6); if (f >= 1) continue; }
      g.drawImage(got, (m % 14) * GT + 1, Math.floor(m / 14) * GT + 1, GT - 2, GT - 2, x - z / 2 + .75, y - z / 2 + .75, z - 1.5, z - 1.5); if (born < 1) { g.globalAlpha = (1 - born) * .8; g.fillStyle = '#fff6da'; g.fillRect(x - z / 2, y - z / 2, z, z); g.globalAlpha = 1; } }
  }
  let last = performance.now(); (function loop(now) { requestAnimationFrame(loop); const real = Math.min(.4, Math.max(.001, ((now || last) - last) / 1000)), dt = Math.min(.05, real); last = now || last; if (document.hidden) return; for (const f of [...S.tasks]) f(dt); S.tick(real); Rig.frame(dt); Sky.frame(dt); paint(dt); })();
  Sky.onOpen = () => Sound.boom();

  const put = (html, cls = '', cut) => { for (const o of $$('.sc', view)) { if (cut) o.remove(); else { o.classList.add('out'); setTimeout(() => o.remove(), 200); } } const d = document.createElement('section'); d.className = 'sc ' + cls; d.innerHTML = html; view.append(d); return d; };
  const hit = (n = 1) => { Sound.slam(); if (!quiet) { Sky.shake = .5 * n; document.body.animate([{ transform: `translate(${7 * n}px,${-5 * n}px) scale(1.05)` }, { transform: `translate(${-6 * n}px,${4 * n}px) scale(1.05)` }, { transform: `translate(${3 * n}px,0) scale(1.05)` }, { transform: 'none' }], 170); } };
  const flash = (o = .75, ms = 260) => $('#flash').animate([{ opacity: quiet ? .2 : o, background: '#fff6da' }, { opacity: 0, background: '#fff6da' }], ms);

  // year, what was made, whose picture (the Banno of that year), the colour of that year
  const A = [[2018, ['Macaron Priority card 14/2/2018'], 2018, '#2f63b8'], [2019, ['Banno New Year Postcard'], 2019, '#c23a34'], [2020, ['2020 Instagram Game Story & Free Stickers', '1st Best of 2020'], 2020, '#1f9a72'], [2021, ['2nd Best of 2021'], 2021, '#3b77cf'], [2022, ['1st Glory Award 2022 ประกาศ 10 รางวัลแห่งปี', '3rd Best of 2022'], 2022, '#a8791c'], [2023, ['4th Best of 2023'], 2022, '#7a4bc0'], [2024, ['1st Best of Dump 2024', 'Banno New year Quiz film of dream 2024'], 2024, '#28408f'], [2025, ['Banno Award\u00a0: Dump Bingo!', 'Best of Dump 2025 + Postcard Award'], 2025, '#6a3fc4']];
  const HOLD = [900, 760, 1150, 640, 1050, 580, 980, 1080];

  let playing = false;
  async function play() {
    if (playing) return; playing = true; S.stop(); Sound.start(); Sound.lift(1); Sky.clear(); Sky.swirl(0); Sky.rise(.12, 500); Rig.show(false); Rig.rot = 0; Rig.feel('idle'); wall.to = {}; go({ got: 0, on: 0, speed: 1, lit: 1, pull: 0, dim: .5, tight: 0 });
    // 1. it is back; everyone who got one this year, faster and faster; all of them run into one card, and something inside wants out
    let c = put('<div class="pcore"><p class="big pop">กลับมาแล้ว</p><p class="num back pop" style="--i:2">Banno Award<br><b>2026</b></p></div>', '', true); hit(.8); Sound.note(1); Sky.burst(innerWidth / 2, H() * .5, { n: 50, power: 2, stars: 16, paper: 20 }); await S.beat(1350);
    c = put('<div class="pcore"><p class="big pop">และโฉมหน้าผู้ได้รับ<br>รางวัลทั้งหมด<br>ในปีนี้คือ...</p></div>', '', true); Sound.whoosh(.35); Sound.charge(1.2); go({ got: 1, on: 1, n: 0, cy: .54 }); await S.beat(1250); c = put('', '', true);
    const total = wall.slots; for (let k = 1; k <= 14; k++) { go({ n: total * (k / 14) ** 1.7 + (k === 14 ? 8 : 0) }, 125); Sound.tick(k * 3); if (k % 5 === 0) Sound.note(k / 5); await S.beat(125); }
    hit(.7); await S.beat(750); Sound.whoosh(.7); go({ pull: 1 }, 620); await S.beat(430);
    c = put('<div class="cards"><div class="pc"><div class="pic"><img src="assets/cards/blue-excited.webp" alt=""></div><b>Banno&rsquo;s Diary</b><i></i></div></div>', '', true);
    const card = $('.pc', c), im = $('img', card); await S.beat(330); go({ got: 0, on: 0, pull: 0 });
    for (const [k, t] of [[1, 260], [2, 230], [3, 230]]) { card.className = 'pc k' + k; void card.offsetWidth; card.classList.add('shake'); Sound.crack(k * 2); if (k === 1) Sound.charge(.9); await S.beat(t); }
    const r = im.getBoundingClientRect(); hit(1.4); flash(.95, 420); Sound.win(); Sky.burst(innerWidth / 2, r.top + r.height / 2, { n: 80, power: 2.4, stars: 24, paper: 40 }); c = put('', '', true);
    go({ on: .95, speed: 7, dim: .42 }); Rig.at(W() / 2, r.top + r.height * .5, r.width); Rig.show(true); Rig.feel('joy'); Rig.squash(12); await Rig.fly(W() / 2, H() * .5, Math.min(W() * 1.12, H() * .6), 330, { ease: 'back' }); await S.beat(260);
    // 2. back through every year, one hard cut each
    Rig.fly(W() / 2, -H() * .5, W() * .6, 260, { ease: 'io' }); Sound.whoosh(.4); await S.beat(230); Rig.show(false);
    for (const [i, [y, L, who, col]] of [...A].reverse().entries()) {
      go({ speed: -(2.4 + i * .8), dim: .12 }); c = put(`<div class="wash" style="--c:${col}"></div><b class="num yr2">${y}</b><div class="who" style="--c:${col};--t:${i % 2 ? 4 : -4}deg;--sx:${i % 2 ? 46 : -46}vw"><img src="${IMG}b${who}.webp?v=2" alt=""></div><div class="evt${L.length > 1 ? ' two' : ''}">${L.map((t, k) => `<p style="--i:${k}">${t.replace('&', '&amp;')}</p>`).join('')}</div>`, 'fyr', true);
      hit(.8); flash(.5, 180); Sound.note(8 - i); Sky.burst(innerWidth / 2, H() * .3, { n: 14, stars: 6, power: 1.4 }); await S.beat(HOLD[7 - i]);
    }
    // 3. everybody runs into one star, and it opens on today
    c = put('', '', true); go({ speed: -9, dim: 0 }, 250); await S.beat(260); Sky.swirl(1, innerWidth / 2, H() * .5); go({ pull: 1 }, 800); Sound.whoosh(.9); await S.beat(820); go({ on: 0, pull: 0 }); Sound.lift(2); Sky.rise(.9, 900); Sound.boom(); Sky.swirl(0); await S.beat(60);
    // 4. go and open yours
    go({ tight: 1 }); go({ on: .6, speed: .7, dim: .62 }, 300); hit(1.4); flash(.8, 400); Sound.win(); Rig.at(W() / 2, H() * 1.3, W() * .5); Rig.show(true); Rig.feel('wave'); Rig.fly(W() / 2, H() * .45, Math.min(W() * .84, H() * .4), 480, { ease: 'back' });
    c = put(`<div class="top" style="top:11%"><p class="big pop">ของคุณรออยู่ในนี้</p><p class="lead2 pop" style="--i:2">Wrapped Banno Award 2026</p></div><div class="foot"><p class="lead2 pop" style="--i:2">พิมพ์ชื่อเล่นแล้วเปิดดูเลย</p><a class="url" target="_top" href="${home}">bannodiary.github.io/wrapped2026</a></div>`, '', true); Sky.burst(innerWidth / 2, H() * .3, { n: 80, power: 2, stars: 20, paper: 40 });
    for (let k = 0; k < 6; k++) { Sky.firework(innerWidth / 2 + (k % 2 ? 1 : -1) * Math.min(innerWidth, 520) * (.26 + Math.random() * .14), H() * (.1 + Math.random() * .16), k, .85); await S.beat(800); }
    playing = false;
  }
  // the first page is quiet: start recording, then tap once everything is here
  put('<p class="lead2" style="margin-top:46vh">รอแป๊บนะ</p>'); let ready = false;
  Promise.all([got, ...sheets, ...[2018, 2019, 2020, 2021, 2022, 2024, 2025].map((y) => load(`${IMG}b${y}.webp?v=2`)), load('assets/cards/blue-excited.webp')].map((i) => i.decode().catch(() => {}))).then(() => { sheets.forEach((im, i) => { const q = document.createElement('canvas'); q.width = im.naturalWidth; q.height = im.naturalHeight; q.getContext('2d').drawImage(im, 0, 0); flat[i] = q; }); ready = true; if (!playing) $('.lead2', view).textContent = 'แตะจอเพื่อเริ่ม'; });
  addEventListener('click', (e) => { if (ready && !e.target.closest('a')) play(); }); addEventListener('contextmenu', (e) => e.preventDefault()); for (const ev of ['gesturestart', 'dblclick']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  window.Promo = { play, wall };
})();
