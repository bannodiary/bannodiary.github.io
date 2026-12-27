// ภาพ เสียง และการควบคุม ส่วนกติกาอยู่ใน sim.js
const H = 640, GROUND = 526, COOKIE_X = 230, BASE = 1138;     // พิกัดทั้งหมดยึดจอ 1138x640 ของเกม
// จอยาวกว่านั้นเห็นด่านกว้างขึ้น: W = ความกว้างที่เห็น, L และ R = ระยะที่ปุ่มและตัวละครขยับเข้ามาจากขอบซ้ายและขวา
let W = BASE, L = 0, R = 0;
const $ = id => document.getElementById(id);
const stage = $('stage'), view = $('view'), g = view.getContext('2d', { alpha: false });
let cookie = 'ch01', sim = new Sim(), mode = 'load', last = 0, debt = 0, clock = 0, endAt = 0, pops = [];

const store = {   // บางเบราว์เซอร์ปิด localStorage เมื่อเปิดจากไฟล์
  get(k) { try { return localStorage.getItem('cookieweb.' + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('cookieweb.' + k, v); } catch { /* ไม่ได้บันทึก แต่ยังเล่นได้ */ } },
};

// ---------- ภาพ
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let warm = [], sheets = [], ratio = 1, turned = false;
// วางภาพโดยให้กึ่งกลางล่างของกรอบภาพเดิมอยู่ที่ (x, y)
function pic(name, x, y, k = 1) {
  const [sx, sy, w, h, ox, oy, fw, fh, page] = ATLAS[name];
  g.drawImage(sheets[page], sx, sy, w, h, x + (ox - fw / 2) * k, y + (oy - fh) * k, w * k, h * k);
}
const mid = (name, x, y, k = 1) => pic(name, x, y + ATLAS[name][7] * k / 2, k);
const cycle = (list, sec, t = clock) => list[Math.floor(t / sec) % list.length];
const seq = (name, n, from = 0) => Array.from({ length: n }, (_, i) => name + (i + from));

function resize() {
  const box = $('full'), css = getComputedStyle(box), safe = Object.fromEntries(['Top', 'Right', 'Bottom', 'Left'].map(k => [k, parseFloat(css['padding' + k]) || 0]));
  const bw = box.offsetWidth, bh = box.offsetHeight, touch = matchMedia('(pointer: coarse)').matches; turned = touch && bh > bw;
  const long = turned ? bh : bw, short = turned ? bw : bh, shape = Math.min(2.4, Math.max(BASE / H, long / short)), wide = Math.min(long, short * shape), px = shape * H / wide;
  stage.style.width = wide + 'px'; stage.style.height = wide / shape + 'px'; stage.classList.toggle('turned', turned); W = H * shape;
  // ตำแหน่งปุ่มอ้างจากขอบเครื่องจริง ตามภาพเกมบนจอ 2000x919 (ห่างขอบเพิ่ม 90)  ส่วนที่เบราว์เซอร์กินไปแล้วจึงหักออก ปุ่มจะอยู่ที่เดิมบนเครื่อง
  const real = touch ? Math.max(screen.width, screen.height) : long, want = 90 * Math.min(1, Math.max(0, (H * (touch ? real / Math.min(screen.width, screen.height) : shape) - BASE) / 254));
  const lost = Math.max(0, real - long), head = !turned ? lost / 2 : safe.Top ? 0 : safe.Bottom ? lost : Math.min(lost, 62), bar = (long - wide) / 2;
  const [near0, near1] = turned ? [safe.Top, safe.Bottom] : [safe.Left, safe.Right];
  L = Math.max(0, want - (head + bar) * px, (near0 - bar) * px - 14); R = Math.max(0, want - (lost - head + bar) * px, (near1 - bar) * px - 14);
  const over = Math.max(0, BASE - (W - L - R)); if (over) { const k = Math.max(0, 1 - over / (L + R)); L *= k; R *= k; }
  const r = Math.min(2, devicePixelRatio || 1);
  view.width = Math.round(stage.clientWidth * r); view.height = Math.round(stage.clientHeight * r);
  ratio = view.width / W;
}
const wrap = (v, w) => ((v % w) + w) % w;
// เตรียมฉากหลังขนาดเต็มไว้ตั้งแต่โหลด ตอนเปลี่ยนฉากจะได้ไม่สะดุด
function prepare(b, img) { b.art = canvas(b.w, H); const c = b.art.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(img, 0, 0, b.w, H); }
const FADE = 420;                                            // ฉากหลังค่อย ๆ เปลี่ยนในระยะนี้ หลังวิ่งข้ามเขตฉากใหม่
function backdrop(x) {
  const now = sceneAt(x), old = sceneAt(x - FADE), edge = Math.floor(x / TILE / 12) * TILE * 12, t = (x - edge) / FADE;
  const paint = (n, alpha) => { g.globalAlpha = alpha; g.fillStyle = THEMES[n].floor; g.fillRect(-L, 0, W, H); for (const b of THEMES[n].layers) scroll(b, x); };
  if (now !== old) paint(old, 1);
  paint(now, now === old ? 1 : t); g.globalAlpha = 1;
}
function scroll(b, cam) { for (let x = -L - wrap(cam * b.rate, b.w); x < W - L; x += b.w) g.drawImage(b.art, x, 0, b.w + 1, H); }

// ---------- ท่าของคุกกี้: [เฟรม, วินาทีต่อเฟรม] ตามตารางท่า (aniinfo) ของเกม
const nums = spec => spec.split(' ').flatMap(p => { const [a, b = a] = p.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); });
const art = (head, spec, digits = 3) => nums(spec).map(n => head + String(n).padStart(digits, '0'));
const CLASSIC = { jump: '1', roll: ['2-5', .062], fall: '6', land: '7', slide: ['10 11', .042], run: ['32-35', .055], fast: ['36-39', .017], drop: ['64-67', .1], tired: ['73-77', .14], hurt: ['81 82', .08] };
const MOVES = {
  ch01: CLASSIC,
  ch37: { ...CLASSIC, run: ['32-35', .09], fast: ['36-39', .062] },
  ch28: { ...CLASSIC, run: ['32-35', .064], fast: ['36-39', .038], drop: '64', tired: ['73-79', .125], hurt: ['64 63', .1], toss: ['91-96', .06],
    mad: { jump: ['87-90', .042], roll: ['2-5', .062], fall: ['87-90', .042], land: '83', slide: ['10 11', .042], run: ['83-86', .05], fast: ['83-86', .05] },
    sunk: { all: ['64', .1] }, rocket: { all: ['10', .1] } },
  ch529: { jump: '43', roll: ['5-8', .062], fall: '42', land: '9', slide: ['125-128', .042], run: ['10-13', .072], fast: ['121-124', .038], drop: ['107-111', .1], tired: ['129-133 139', .14], hurt: ['119 120', .08],
    lit: { jump: '28', roll: ['18-21', .062], fall: '27', land: '22', slide: ['33-36', .042], run: ['37-41', .08], fast: ['29-32', .038] },
    change: { all: ['44-53', .065] }, back: { all: ['54-60', .1] },
    ride: { jump: '65', roll: ['66-69', .07], fall: ['61-64', .06], land: '65', slide: ['81-84', .06], run: ['73-76', .06], fast: ['77-80', .06] } },
  ch530: { jump: '19', roll: ['5-8', .07], fall: '18', land: '9', slide: ['117-120', .05], run: ['12-17', .072], fast: ['90-95', .05], drop: ['75-80', .1], tired: ['121-126 133', .14], hurt: ['88 89', .08],
    cast: { air: ['110-116', .1], slide: ['96-102', .1], run: ['103-109', .1] },
    big: { air: ['42-52', .1], slide: ['31-41', .1], run: ['20-30', .1] } },
};
for (const [id, m] of Object.entries(MOVES)) MOVES[id] = (function read(o) {
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? [art(id + '_', v, 4), 1] : Array.isArray(v) ? [art(id + '_', v[0], 4), v[1]] : read(v)]));
})(m);
const once = ([list, sec], t) => list[Math.min(list.length - 1, Math.max(0, Math.floor(t / sec)))];
let phase = '', since = 0;                                   // ช่วงของความสามารถ และเวลาที่เริ่ม
function pose() {
  const m = MOVES[sim.cookie], loop = (a, t = clock) => cycle(a[0], a[1], t), t = sim.time - since;
  if (mode === 'ready') return loop(m.run);
  if (sim.state === 'win') return m.jump[0][0];
  if (sim.state === 'tired') return once(m.tired, clock - endAt);
  if (sim.state === 'fell') return loop(m.drop);
  if (sim.hurt) return loop(m.hurt);
  if (sim.cookie === 'ch530' && (phase === 'fall' || phase === 'frozen' || phase === 'storm' && t < SKILL.ch530.big))
    return once(m[phase === 'storm' ? 'big' : 'cast'][!sim.grounded ? 'air' : sim.sliding ? 'slide' : 'run'], t);
  const now = m[phase] || m; if (now.all) return once(now.all, t);
  if (now.start && t < 0.68) return once(now.start, t);
  if (!sim.grounded) return sim.jumps > 1 && sim.airTime < 0.25 ? loop(now.roll, sim.airTime) : loop(sim.vy > 0 ? now.jump : now.fall);
  if (sim.sliding) return loop(now.slide);
  if (m.toss && !phase && sim.time - throwAt < 0.36) return once(m.toss, sim.time - throwAt);
  if (sim.landed < 0.05 && phase !== 'lit') return now.land[0][0];
  if (phase === 'lit') return once(now.run, t);
  return sim.blast ? loop(now.fast) : loop(now.run, sim.x / 600);          // ก้าวขาตามระยะที่วิ่งจริง
}

const PIC = { 2: ['jp1', 'jp3'], 3: ['jp2', 'jp4'], hang: ['sd1', 'sd2'] };
const POP = { a: seq('jp5_0', 4, 1), b: seq('jp6_0', 5, 1) }, BOOM = seq('mnbk_0', 5, 1);
function drawObstacle(o, x, d) {
  const y = GROUND + 6, since = sim.time - o.hit, skin = THEMES[sceneAt(o.x)].key + '_';
  if (o.k === 'v') return o.hit ? since < 0.4 && pic(BOOM[Math.floor(since / 0.08)], x, y) : pic(cycle(['mn_01', 'mn_02'], 0.15), x, y);
  if (o.smash) {                                            // กระเด็นหมุนออกไป
    if (o.ice) return;
    if (!o.hit || since > 0.7) return;
    g.save(); g.translate(x + since * 900, GROUND - 90 - since * 900 + since * since * 700); g.rotate(since * 14); mid(skin + (o.pop ? POP[o.k].at(-1) : PIC[o.hang ? 'hang' : o.k][0]), 0, 0, 0.8); g.restore(); return;
  }
  if (o.freeze) return ice(o, x, () => still(o, x, d, y, skin));
  still(o, x, d, y, skin);
}
function ice(o, x, paint) {
  paint(); const k = o.hang ? 2.4 : o.k === '3' || o.k === 'b' ? 1.5 : 1.05;
  pic('ch530_effect01_049', x, o.hang ? GROUND - 100 : GROUND + 8, k);
}
function still(o, x, d, y, skin) {
  const kind = Math.floor(o.x / TILE) % 2;
  const [, from, far] = o.grow || [0, 1, 1], size = o.grow ? mix(from, 1, (far - d) / speedAt(o.x) / 0.6) : 1;      // โตหรือหดเสร็จใน 0.6 วินาที
  if (o.hang) return pic(skin + PIC.hang[kind], x, GROUND - hangY(o, d) - 6, size);
  if (!o.pop) return pic(skin + PIC[o.k][kind], x, y, size);
  if (popped(d)) pic(skin + POP[o.k][Math.min(POP[o.k].length - 1, Math.floor((510 - d) / 24))], x, y);
  else if (d < 750) pic(skin + cycle(['jpnoti_01', 'jpnoti_02'], 0.07), x, y);
}
const LOOK = {
  1: ['jelly_10'], 3: ['jelly_30'], I: ['jelly_40'], 4: seq('jelly_coin_', 4, 1), P: seq('jelly_coin2_', 6, 1), b: seq('coin_big_', 4, 1),
  M: seq('item08_energy_', 4), N: seq('item09_bigenergy_', 4), D: seq('item03_invincible_', 4), E: seq('item04_biggest_', 4), F: seq('item05_magnet_', 4),
  V: ['ch37_jelly_0', 'ch37_jelly_1'], Z: ['ch37_jelly_0', 'ch37_jelly_1'], w: ['ch529_jelly_01'], u: ['ch529_jelly_01'], C: ['jellybean_25'], B: seq('ch28_jelly_', 4), X: seq('ch530_jelly01_0', 4, 1), Y: seq('ch530_jelly02_0', 4, 1),
  G: seq('item06_coin_', 4), H: seq('item07_sjelly_', 4), '#': seq('item12_full_', 4),
};
const flip = it => { const t = (sim.time - (it.flip ?? -9)) / 0.32; return t < 1 ? 0.45 + 0.55 * t + 0.35 * Math.sin(t * Math.PI) : 1; };   // เพิ่งกลายเป็นหมี: เด้งพองขึ้นมา
const drawItem = (it, x) => it.k === 'B' ? drawBomb(it, x) : it.flip ? mid('jelly_30', x, GROUND - it.y, flip(it)) : mid(it.k === 'a' ? cycle(['jelly_big_1', 'jelly_big_2'], 0.25) : cycle(LOOK[it.k], 0.09), x, GROUND - it.y);
function drawBomb(it, x) {                                   // เยลลี่พลุ  ลูกใหญ่มีประกายและดาววิ่งรอบ
  const y = GROUND - it.y, k = (1 + 0.07 * Math.sin(clock * 9 + it.x)) * flip({ flip: it.lit }); if (!it.big) return mid(cycle(LOOK.B, 0.08), x, y, k);
  mid(cycle(LOOK.B, 0.08), x, y - 6, 1.75);                 // ลูกยักษ์นิ่ง พลุแตกรอบเดียวตอนเปิดเวที
  for (let i = 0; i < 3; i++) { const a = clock * 4 + i * 2.094; mid('pet26_jelly1_0', x + 62 * Math.cos(a), y + 50 * Math.sin(a), 0.5); }
}
const LAMB = { sleep: [0, 1, 2, 3, 4].map(c => art('ch529_effect_', `${23 + c * 4}-${26 + c * 4}`)), walk: [0, 1, 2, 3, 4].map(c => art('ch529_effect_', `${47 + c * 4}-${50 + c * 4}`)) };
const colour = it => it.c;
function drawExtra(it, x) {                                  // ของที่ความสามารถสร้างขึ้น
  if (it.k === 'B') return drawBomb(it, x);
  if (it.k === 'L') return pic(cycle(LAMB[it.awake ? 'walk' : 'sleep'][colour(it)], it.awake ? 0.08 : 0.12), x, GROUND + 36 - it.y, 1.3);
  if (it.k === 'Z') { const a = clock * 3 + it.born; for (const d of [0, 3.14]) mid(cycle(seq('ov_game_eff_ye_', 2), 0.12), x + 46 * Math.cos(a + d), GROUND - it.y + 30 * Math.sin(a + d), 1.1); return mid(cycle(LOOK.Z, 0.16, clock + it.born), x, GROUND - it.y, 1.45); }
  if (it.k === 'H' || it.k === '3') return mid(cycle(LOOK[it.k], 0.09), x, GROUND - it.y, Math.min(1, 0.35 + (sim.time - it.born) * 1.8) * (it.k === '3' ? 0.85 * flip(it) : 1));
  if (it.k === 'S' || it.k === 'C') {                         // เยลลี่ในรูปพลุ ตั้งตรงตลอด แค่พองจากเล็กไปใหญ่ ดาวพลิกตัววับเป็นระลอก
    const turn = Math.floor((clock * 1.1 + (it.tx - it.ty) * 0.0016) % 1 * 22), k = Math.min(1, 0.35 + (sim.time - it.born) * 1.8);
    return mid(it.k === 'C' ? 'jellybean_25' : `pet26_jelly${it.c}_${turn < 4 ? turn : 0}`, x, GROUND - it.y, k * (it.k === 'C' ? 0.8 : 0.95));
  }
  if (it.k === 'V') return mid(cycle(LOOK.V, 0.16, clock + it.born), x, GROUND - it.y, 0.88);
  if (it.ball) {                                             // เด้งดึ๋ง: แบนตอนแตะพื้น ยืดตอนพุ่ง
    const t = sim.time - it.hit, s = t < 0.45 ? 0.1 * Math.exp(-t * 7) * Math.cos(t * 22) : -0.03 * Math.min(1, Math.abs(it.vy) / 900), grow = Math.min(1, 0.4 + (sim.time - it.born) * 3) * 1.12;
    g.save(); g.translate(x, GROUND - it.y + 24 * s); g.scale(grow * (1 + s), grow * (1 - s)); mid(LOOK.u[0], 0, 0); g.restore(); return;
  }
  if (!it.from) return mid(cycle(LOOK[it.k], 0.09, clock + (it.tx + it.ty) * 0.004), x, GROUND - it.y);   // เหรียญหมุนไล่กันเป็นระลอก รูปพลุจึงไม่หายพร้อมกัน
  g.save(); g.translate(x, GROUND - it.y); g.rotate((sim.time - it.born) * 9); mid(cycle(LOOK[it.k], 0.09), 0, 0, Math.min(1, 0.5 + (sim.time - it.born) * 2)); g.restore();   // หมุนระหว่างกระเด็น
}

// ตัวเลขของเกม: n = ขาว, y = เหลือง
function text(s, x, y, font = 'n', k = 1, align = 0) {       // x = ขอบซ้าย (0) กลาง (.5) หรือขวา (1), y = กึ่งกลางตัวเลข
  const list = [...s].map(ch => font + ch), wide = list.reduce((n, a) => n + ATLAS[a][6] * k, 0); x -= wide * align;
  for (const a of list) { const w = ATLAS[a][6] * k; pic(a, x + w / 2, y + 22 * k, k); x += w; }
  return wide;
}

// ---------- เอฟเฟกต์: เล่นเฟรมจบแล้วหายไป  at = พิกัดในด่าน ถ้าไม่ใส่จะติดตัวคุกกี้
let shards = [], fx = [], trail = [], flock = [], flames = [], hearts = [];
function effect(list, sec, at, more) { if (fx.length < 90) fx.push({ list, sec, at, t: clock, k: 1, dx: 0, dy: 60, ...more }); }
function drawEffects(cam, y, front) {
  fx = fx.filter(e => clock - e.t < (e.life || e.sec * e.list.length));
  for (const e of fx) if (e.rise !== undefined) { if (front) mid(cycle(e.list, e.sec), e.at.x - cam, H + 60 - (H + 60 - GROUND + e.rise) * (clock - e.t) / e.life); } else if (!!e.back !== front) mid(e.list[Math.max(0, Math.floor((clock - e.t) / e.sec))], e.at ? e.at.x - cam : COOKIE_X + e.dx, GROUND - (e.at ? e.at.y : y + e.dy * big), e.k);
}
// เวทีฟินาเล่: ทั้งฉากมืดลง เหลือเหรียญ พลุ และตัวละครเด่น
function shade(k) { if (dusk < 0.01) return; g.globalAlpha = k * dusk; g.fillStyle = '#050507'; g.fillRect(-L, 0, W, H); g.globalAlpha = 1; }
// ท้องฟ้าฟินาเล่: พลุของเกมขึ้นรัว ๆ อยู่หลังด่าน
let sky = [], skyNext = 0, dusk = 0;
// พลุเปิดโชว์ของเชอร์รี่: เกจเต็มปุ๊บ จุดพร้อมกันทีเดียวหลังเยลลี่ที่เพิ่งกลายเป็นเยลลี่พลุ เป็นภาพประกอบอย่างเดียว
let show = [];
const BLOOM = seq('ch28_effect1_', 6, 1);
function startShow() {
  show = [];
  for (const it of sim.items) if (it.k === 'B' && !it.got && it.x < sim.x + sim.view + 40 && show.every(s => Math.hypot(s.x - it.x, s.y - it.y) > 105)) show.push({ x: it.x, y: it.y, t: clock, k: 1.35 + 0.35 * (show.length % 3) / 2 });
  sound('blast'); shake = Math.max(shake, 5);
}
function opening(cam) {
  show = show.filter(s => clock - s.t < 0.66); g.globalAlpha = 0.9;
  for (const s of show) { const t = clock - s.t; mid(BLOOM[Math.min(5, Math.floor(t / 0.11))], s.x - cam, GROUND - s.y, s.k * (0.85 + 0.25 * Math.min(1, t / 0.3))); }
  g.globalAlpha = 1;
}
function finaleSky() {
  const on = sim.grand && sim.phase === 'party' && mode === 'play'; shade(0.86);
  if (on && clock > skyNext) {
    skyNext = clock + 0.13; const n = Math.floor(Math.random() * 3);
    sky.push({ n, x: 60 - L + Math.random() * (W - 60), y: 50 + Math.random() * 300, t: clock, k: (n === 2 ? 1.5 : 1) * (0.8 + Math.random() * 0.9) });
  }
  sky = sky.filter(s => clock - s.t < 1.05);
  for (const s of sky) {
    const t = clock - s.t;
    if (t < 0.4) mid(cycle(seq(`ch37_effect${4 + s.n}_`, 3, 1), 0.1), s.x, H + (s.y - H) * (1 - (1 - t / 0.4) ** 2), 0.7);
    else mid(seq(`ch37_effect${1 + s.n}_`, 6, 1)[Math.min(5, Math.floor((t - 0.4) / 0.11))], s.x, s.y, s.k);
  }
}
// ฝูงแกะวิ่งนำแกะยักษ์ ตัวเล็กอยู่แถวหลัง
function drawHerd(small) { for (const a of sim.herd) if (a.small === small) pic(cycle(LAMB.walk[a.c], 0.07, clock + a.to), COOKIE_X + a.gap, GROUND + (small ? 0 : 6) - a.y, small ? 0.7 : 1.05); }
function drawPops(cam) {
  pops = pops.filter(p => clock - p.t < (p.art ? 1.1 : 0.6));
  for (const p of pops) {
    const t = clock - p.t;
    if (p.art) { const up = Math.min(1, t / 0.25); g.globalAlpha = Math.min(1, (1.1 - t) / 0.25); mid(p.art, p.x - cam, Math.max(60, p.y - 110 * up), 0.4 + 0.6 * up); continue; }   // ป้ายชื่อไอเทมลอยขึ้นตรงที่เก็บ
    g.globalAlpha = Math.min(1, 2 - t / 0.3); text(p.s, p.x - cam, p.y - 70 * (1 - (1 - t / 0.6) ** 2), 'y', 0.8, 0.5);
  }
  g.globalAlpha = 1;
}

// ---------- คุกกี้ที่วิ่งอยู่ข้างหน้า และตัวเก่าที่หยุดพัก
function drawMates(cam, between) {
  const r = sim.rest, m = sim.mate;
  if (r) pic(once(MOVES[r.id].tired, sim.time - r.t), r.x - cam, GROUND - r.y);
  if (!m || m.x - cam > W + 200) return;
  const a = MOVES[m.id], loop = p => cycle(p[0], p[1]), x = m.px + (m.x - m.px) * between - cam, y = GROUND - (m.py + (m.y - m.py) * between);
  pic(loop(!m.grounded ? (m.vy > 0 ? a.jump : a.fall) : m.slide ? a.slide : m.lead ? a.fast : a.run), x, y);
  if (!m.lead) mid('tutorial_item_arrow', x, y - 168 + 7 * Math.sin(clock * 7));
}

// ---------- ภาพของไอเทมและความสามารถรอบตัวคุกกี้
const SPEED_GLOW = art('ch529_effect_', '6-17'), DUST = art('ch529_effect_', '67-70'), MAGNET = seq('effect05_magnet_', 6);
// จรวดดอกไม้ไฟ: วิ่งตามหลังเชอร์รี่ ตัวเรืองแสง = พร้อมช่วย ตอนช่วยจะยืดตัวพาบิน
const PET = { idle: art('pet36_', '1-4', 4), ready: art('pet36_', '5-8', 4), light: art('pet36_', '39-42', 4), fly: art('pet36_', '43-46', 4), warm: art('pet36_', '27-30', 4), hot: art('pet36_', '33-35', 4) }, BOMB = seq('ch28_jelly_', 4);
let petDown = false, throwAt = -9, tilt = 0;                                   // tilt = จรวดเชิดหัวตามแรงขึ้นลง
function firework(y) {
  if (sim.cookie !== 'ch28' || sim.state === 'fell') return;
  const t = sim.time - since;
  if (phase === 'rocket') {
    g.save(); g.translate(COOKIE_X, GROUND - y - 14); g.rotate(tilt);
    for (const d of [250, 160]) mid(cycle(seq('pet36_effect3_', 3), 0.07, clock + d), 40 - d, 0, 1.5);
    mid(t < 0.4 ? PET.light[Math.floor(t / 0.1)] : cycle(PET.fly, 0.08), 24, 0, 1.45); g.restore(); return;
  }
  for (let i = 0; i < sim.tier; i++) { const a = clock * 3.2 + i * 6.283 / sim.tier; mid(cycle(seq(`pet26_jelly${1 + i * 2 % 7}_`, 4), 0.1, clock + i), COOKIE_X + 78 * Math.cos(a), GROUND - y - 66 + 30 * Math.sin(a), 0.62); }   // ดาวหมุนรอบตัว = ขั้นที่ไม่ชนมา
  // ยิ่งนานยิ่งชาร์จ: ตัวค่อย ๆ โต สีเปลี่ยน มีประกายไหลเข้าตัว ใกล้เต็มจะสั่น
  const p = trail.find(q => q.x <= sim.x - 100), c = Math.min(1, sim.petAge / SKILL.ch28.full), ready = sim.petWait <= 0, k = 0.8 + 0.6 * c * c * (3 - 2 * c), k2 = k * (c > 0.8 ? 1 + 0.05 * Math.sin(clock * 22) : 1);
  let px = COOKIE_X - 112 - 34 * c, py = GROUND - 92 - 10 * c - Math.max(0, p ? p.y : 0) + 7 * Math.sin(clock * 5), turn = 0; const hit = sim.strike;
  const look = cycle(!ready ? PET.idle : c < 0.35 ? PET.ready : c < 0.7 ? PET.warm : PET.hot, c > 0.7 ? 0.07 : 0.1);
  if (phase === 'sunk') {                                    // ดำตามลงไปช่วยในหลุม
    if (petDown) return; const u = Math.min(1, t / 0.5); px += (COOKIE_X - px) * u; py = py + (H + 90 - py) * u * u; turn = 1.3 * u;
  } else if (hit) {
    if (hit.done) { petDown = true; return; }
    const u = (sim.time - hit.t) / SKILL.ch28.dash, to = hit.x - sim.x + COOKIE_X;            // ถอยตั้งหลัก แล้วพุ่งโค้งลงไปทุบพื้น
    if (u < 0.3) { px -= 40 * Math.sin(u / 0.3 * Math.PI / 2); px += 5 * Math.sin(clock * 80); } else { const v = (u - 0.3) / 0.7, e = v * v; px += (to - px) * e - 40 * (1 - v); py += (GROUND - 10 - py) * e - 190 * Math.sin(v * Math.PI); turn = -0.5 + 1.7 * v; }
    g.save(); g.translate(px, py); g.rotate(turn); if (u > 0.3) mid(cycle(seq('pet36_effect3_', 3), 0.07), -110, 0, 1.6); mid(u < 0.3 ? look : cycle(PET.fly, 0.06), 0, 0, k); g.restore(); return;
  } else petDown = false;
  if (ready && c > 0.35 && phase !== 'sunk') for (let i = 0, n = c > 0.7 ? 8 : 4; i < n; i++) { const u = (clock * 1.3 + i / n) % 1, a = i * 2.4 + clock * 0.6, r = (1 - u) * (60 + 60 * c); g.globalAlpha = u; mid(`pet26_jelly1_0`, px + r * Math.cos(a), py + r * Math.sin(a) * 0.8, 0.5 - 0.25 * u); g.globalAlpha = 1; }
  if (ready && c > 0.7) for (const d of [0, 0.5]) {          // แสงพลุหายใจเข้าออก: สองวงสลับจังหวะ พองออกจนแตกแฉกแล้วหดกลับเข้าตัว
    const u = 0.5 - 0.5 * Math.cos((clock * 1.5 + d) * 6.283); g.globalAlpha = 0.35 + 0.5 * u;
    g.save(); g.translate(px, py); g.rotate(clock * 0.7 + d * 0.8); mid(BLOOM[Math.min(3, Math.floor(u * 4))], 0, 0, (0.55 + 0.95 * u) * (0.7 + 0.5 * c)); g.restore(); g.globalAlpha = 1;
  }
  g.save(); g.translate(px, py); g.rotate(turn); mid(look, 0, 0, k2); g.restore();
}
function drawBombs(cam, between) {
  for (const b of sim.bombs) if (sim.time > b.born) { g.save(); g.translate((b.px ?? b.x) + (b.x - (b.px ?? b.x)) * between - cam, GROUND - b.y); g.rotate((sim.time - b.born) * 11); mid(cycle(BOMB, 0.06), 0, 0, 1.15); g.restore(); }
}
function flame(cam) {                                        // ลูกไฟทิ้งไว้ตามทางที่พุ่งผ่าน แล้วค่อย ๆ มอด
  if (sim.blast && (!flames.length || sim.x - flames.at(-1).x > 38)) flames.push({ x: sim.x, y: sim.y, t: clock });
  flames = flames.filter(f => clock - f.t < 0.75);
  for (const f of flames) { const age = clock - f.t; mid('effect03_invincible_1', f.x - cam - 46, GROUND - f.y - 58 * big, (age > 0.45 ? 1.1 - (age - 0.45) * 2.6 : 1.1) * big); }
}
function aura(y) {                                           // ชั้นหลังตัวคุกกี้
  const t = sim.time - since, cy = GROUND - y - 62 * big; firework(y); orbit(y, false);
  if (sim.cookie === 'ch529' && phase === 'ride') { mid(cycle(SPEED_GLOW, 0.06), COOKIE_X + 60, cy, 1.1); if (sim.grounded) pic(cycle(DUST, 0.08), COOKIE_X - 120, GROUND + 14); }
  if (sim.cookie === 'ch529' && !sim.riding) flock.slice(0, sim.count).forEach((f, i) => {
    const t = Math.min(1, (clock - f.t) / 0.55), late = f.from + (-104 - 74 * i - f.from) * t * t * (3 - 2 * t), back = Math.max(0, -late), p = trail.find(q => q.x <= sim.x - back);
    pic(cycle(LAMB.walk[f.c], 0.09, clock + i * 0.05), COOKIE_X + late, GROUND + 4 - Math.max(0, p ? p.y : 0) - 70 * Math.sin(t * Math.PI), 1.3 - 0.25 * t);   // กระโดดจากที่เก็บไปต่อท้ายแถว
  });
  if (sim.cookie === 'ch530' && phase === 'storm' && t < 0.9) pic(art('ch530_effect01_', '54-61')[Math.min(7, Math.floor(t / 0.11))], COOKIE_X, GROUND + 40);
  if (sim.flying || sim.magnet && !(sim.magnet < 0.6 && clock % 0.16 < 0.08)) mid(cycle(MAGNET, 0.08), COOKIE_X, cy, 1.5 * big);
}
// เกล็ดหิมะโปรยทั่วจอ ใช้ผลึกหิมะของเกม  power 0-1 = หนาแค่ไหน
let snow = 0, snowAt = 0, drop = 0, blow = 0;                // drop และ blow สะสมทางที่ตกมาแล้ว จึงเดินหน้าอย่างเดียว พายุอ่อนลงก็แค่ช้าลง ไม่ถอยกลับ
function snowfall() {
  const dt = Math.min(0.1, Math.max(0, clock - snowAt)), want = phase === 'storm' ? 1 : phase ? 0.24 : 0.1; snowAt = clock;
  snow += (want - snow) * (1 - Math.exp(-dt * 2.5)); drop += dt * (0.7 + 1.3 * snow); blow += dt * (0.25 + 1.2 * snow);
  for (let i = 0, n = 90 * snow; i < n; i++) {
    const a = i * 0.618 % 1, b = i * 0.755 % 1, size = (0.05 + b * b * 0.16) * (0.6 + 0.4 * snow), x = wrap(a * 1300 - blow * (70 + 350 * b) - sim.x * (0.15 + 0.3 * b), W + 100) - 50 - L;
    g.save(); g.globalAlpha = (0.45 + 0.5 * b) * (0.6 + 0.4 * snow) * Math.min(1, n - i); g.translate(x, wrap(a * 5237 + drop * (90 + 260 * b), 700) - 30); g.rotate(clock * (a - 0.5) * 2 + i); mid('ch530_effect01_050', 0, 0, size); g.restore();
  }
}
function weather() {                                         // พายุน้ำแข็งเต็มจอ
  if (sim.cookie !== 'ch530') { snow = 0; return; }
  snowfall();
  const t = sim.time - since, S = SKILL.ch530;
  if (phase === 'fall') for (const c of sim.comets) { const f = (c.at - sim.time) / S.fall; if (!c.done && f < 1) mid('ch530_effect02_021', c.x - sim.x + COOKIE_X - 100 - 420 * f, GROUND - c.y - 40 - 480 * f); }
  if (phase !== 'storm' || t < S.big) return;
  const s = t - S.big, winds = art('ch530_effect01_', '36-44');
  g.globalAlpha = Math.min(1, s * 5, (S.storm - s) * 4 + 0.05);
  [0.1, 0.5, 0.9].forEach((x, i) => pic(winds[(Math.floor(s / 0.08) + i * 4) % 9], x * W - L, H, 1.12));       // ลมหิมะสามชั้นคนละจังหวะ จอจึงไม่มีช่วงโล่ง
  const rim = ATLAS['ch530_effect02_016'][6]; g.save(); g.translate(-L, 0); g.scale(W / rim, H / 320);
  pic('ch530_effect02_0' + (s < 0.16 ? 16 + Math.floor(s / 0.08) : 18 + Math.floor(s / 0.12) % 3), rim / 2, 320); g.restore(); g.globalAlpha = 1;
}
const CHARGE = art('ch530_effect01_', '25-33');
// เยลลี่ระเบิดที่สะสมไว้หมุนรอบตัวเชอร์รี่ จำนวน = เกจ (ช่วงเกจเต็ม = ลูกที่เก็บมารอปา)  อ้อมหลังตัวแล้ววนมาข้างหน้า พอปล่อยก็เหวี่ยงออก
let balls = [], flung = [], ringAt = 0;
function orbit(y, front) {
  if (sim.cookie !== 'ch28') { balls = []; flung = []; return; }
  if (!front) {
    const want = phase === 'mad' ? Math.min(6, sim.queue.length) : sim.count, dt = Math.min(0.05, Math.max(0, clock - ringAt)); ringAt = clock;
    while (balls.length > want) flung.push({ ...balls.shift(), out: clock });
    while (balls.length < want) balls.push({ t: clock, a: balls.length ? balls.at(-1).a + 6.283 / want : 0 });
    balls.forEach((b, i) => { const to = balls[0].a + 6.283 * i / balls.length; b.a += i ? (to - b.a) * Math.min(1, dt * 7) : dt * 3.4; });      // เว้นระยะเท่ากันเสมอ ลูกใหม่มาก็ค่อย ๆ ขยับแบ่งที่
    flung = flung.filter(b => clock - b.out < 0.35);
  }
  for (const b of [...balls, ...flung]) {
    const near = Math.sin(b.a); if (near > 0 !== front) continue;
    const go = b.out ? (clock - b.out) / 0.35 : 0, pop = Math.min(1, (clock - b.t) / 0.25), r = (1 + 2.4 * go) * (0.4 + 0.6 * pop);
    g.globalAlpha = 1 - go; mid(cycle(LOOK.B, 0.08, clock + b.t), COOKIE_X + 104 * big * r * Math.cos(b.a), GROUND - y - 82 * big + 30 * big * r * near, (1.1 + 0.2 * near) * (0.4 + 0.6 * pop + 0.45 * Math.sin(pop * Math.PI))); g.globalAlpha = 1;
  }
}
function skillGauge(y) {                                     // เกจเหนือหัว
  const top = GROUND - y - 184 * big, t = sim.time - since;
  if (sim.cookie === 'ch529' && !sim.riding && phase !== 'back') {
    mid('ch529_effect_079', COOKIE_X, top); for (let i = 0; i < sim.count; i++) mid(cycle(['ch529_effect_081', 'ch529_effect_082'], 0.3), COOKIE_X - 68 + 34 * i, top);
  }
  if (sim.cookie === 'ch530' && (phase !== 'storm' || t < 0.8)) mid(phase === 'storm' ? CHARGE[Math.min(8, Math.floor(t / 0.09))] : 'ch530_effect01_' + String(sim.count * 3).padStart(3, '0'), COOKIE_X, top - 10, 0.5);
  shards = shards.filter(q => clock - q.t < 0.5);              // ผลึกจากน้ำแข็งที่แตกลอยเข้าเกจ
  if (sim.cookie === 'ch530' && phase !== 'storm') for (const q of shards) { const t = (clock - q.t) / 0.5, e = t * t; mid('ch530_effect01_050', q.x + (COOKIE_X - q.x) * e, q.y + (top - 10 - q.y) * e - 90 * Math.sin(t * Math.PI), 0.34 - 0.16 * t); }
  if (sim.cookie === 'ch37' && sim.special) { mid('ch37_jelly_0', COOKIE_X - 22, top + 40, 0.8); text(String(SKILL.ch37.rare - sim.count), COOKIE_X + 30, top + 42, 'y', 1, 0.5); }   // เหลืออีกกี่ใบ
  else if (sim.cookie === 'ch37' && phase !== 'party' && sim.count) text(String(sim.count), COOKIE_X - 34, top + 42, 'y', 1, 0.5);
  const left = phase === 'party' ? sim.timer / (sim.grand ? SKILL.ch37.grand : SKILL.ch37.party) : phase === 'mad' ? sim.timer / SKILL.ch28.mad : phase === 'rocket' ? (sim.flyTo - sim.x) / SKILL.ch28.far : 0;
  orbit(y, true);
  if (left > 0) { mid('gage0', COOKIE_X, top + 32); slice('gage1', COOKIE_X - 34, top + 21, 68 * Math.min(1, left)); }
}

let hitAt = -9, shown = 1, big = 1, shake = 0;                        // ค่าที่ค่อย ๆ ไล่ตามของจริง
function ease(dt) {
  const near = (a, b, k) => a + (b - a) * (1 - Math.exp(-k * dt));
  shown = near(shown, sim.energy / sim.maxEnergy, 10); big = near(big, sim.giant && !sim.bridge ? 1.9 : 1, 14); shake = near(shake, 0, 12); tilt = near(tilt, sim.phase === 'rocket' ? -sim.vy / 1700 : 0, 12); dusk = near(dusk, sim.grand && sim.phase === 'party' ? 1 : 0, 4);
}
// ตำแหน่งตาม playing.ccbi ของเกม (หน่วยในไฟล์ x 2) หลอดยาวตามพลังสูงสุดของคุกกี้
const GAUGE = { x: 80, y: 62, per: 1.87, h: 34 };
function slice(name, x, y, w) {                              // ตัดเฉพาะส่วนซ้ายของหลอด
  const [sx, sy, sw, h, ox, oy, , , page] = ATLAS[name]; w = Math.min(w - ox, sw); if (w > 0) g.drawImage(sheets[page], sx, sy, w, h, x + ox, y + oy, w, h);
}
function hud() {
  const full = sim.maxEnergy * GAUGE.per, now = full * Math.max(0, shown), low = sim.energy < sim.maxEnergy * 0.25;
  const red = Math.max(0, 1 - (clock - hitAt) / 0.45);
  if (red && mode === 'play') {                               // จอแดงวูบตอนชน
    const [sx, sy, sw, sh, , , , , page] = ATLAS.energy_warning_back; g.globalAlpha = red;
    g.drawImage(sheets[page], sx + 1, sy, sw - 2, sh, -L, 0, W, H); g.globalAlpha = 1;
  }
  slice('energy_gage_back_0', GAUGE.x, GAUGE.y, full); pic('energy_gage_back_1', GAUGE.x + full + 5, GAUGE.y + 34);
  slice('energy_gage_0', GAUGE.x, GAUGE.y, now); if (now > 6) mid(cycle(['energy_gage_bar_0', 'energy_gage_bar_1'], 0.1), GAUGE.x + now - 4, GAUGE.y + 17);
  pic('gage_back', 53, 108); mid('energy_icon_1', 54, 78, low && mode === 'play' ? 0.8 + 0.08 * Math.sin(clock * 14) : 0.8);
  if (low && mode === 'play') { const r = clock * 1.6 % 1; g.globalAlpha = 1 - r; mid('fx_lifelack_circle', 54, 78, 0.25 + 0.35 * r); g.globalAlpha = 1; }
  hearts = hearts.filter(h => clock - h.t < 0.45);
  for (const h of hearts) { const t = (clock - h.t) / 0.45; mid('energy_icon_3', h.x + (54 - h.x) * t, h.y + (78 - h.y) * t, 2.2); }
  mid('howfar_bg', 170, 110); mid('howfar_gb', 85 + 158 * Math.min(1, sim.x / LENGTH), 110);
  const edge = W - L - R;                                      // ขอบขวาของแถบปุ่ม ตำแหน่งวัดจากภาพเกมจริง
  mid('bullet_coin', 561, 27); text(sim.coins.toLocaleString('en'), 586, 27);
  const wide = text(sim.score.toLocaleString('en'), edge - 79, 27, 'n', 1, 1); mid('bullet_jelly', edge - 101 - wide, 27);
  if (mode === 'play') mid('btn_pause', edge - 35, 31);
  mid(input.jump ? 'btn_jump_p' : 'btn_jump', 107, 556); mid(input.slide ? 'btn_slide_p' : 'btn_slide', edge - 108, 556);
}

// between = เศษของก้าวที่ยังไม่ถึง ใช้เฉลี่ยตำแหน่งก้าวก่อนกับก้าวนี้ ภาพจึงลื่นทั้งจอ 60 120 และ 144 Hz
function draw(between = 1) {
  const x = sim.px + (sim.x - sim.px) * between, y = sim.py + (sim.y - sim.py) * between, cam = x - COOKIE_X;
  g.setTransform(ratio, 0, 0, ratio, L * ratio, 0); g.imageSmoothingQuality = 'medium';
  sim.view = W - L - COOKIE_X;
  if (sim.phase !== phase) { if (!(phase === 'fall' && sim.phase === 'frozen')) since = sim.time; phase = sim.phase; }
  if (!trail[0] || trail[0].x !== x) { trail.unshift({ x, y }); trail.length = Math.min(trail.length, 90); }
  if (warm.length) g.drawImage(warm.pop(), -L, 0, 8, 8);   // ส่งภาพทุกแผ่นเข้าการ์ดจอตั้งแต่หน้าเมนู เฟรมละแผ่น ระหว่างเล่นจึงไม่สะดุด
  backdrop(x); finaleSky(); opening(cam);
  if (shake > 0.3 && !calm) g.translate(Math.sin(clock * 90) * shake, Math.cos(clock * 70) * shake * 0.6);
  const obstacles = [], from = cam - L - 170, to = cam + W + 170;
  for (let i = sim.firstObstacle; i < sim.obstacles.length && sim.obstacles[i].x < to; i++) if (sim.obstacles[i].x > from) obstacles.push(sim.obstacles[i]);
  for (const o of obstacles) if (o.hang) drawObstacle(o, o.x - cam, o.x - x);
  for (let i = Math.floor((cam - L) / TILE) - 1; i * TILE < cam + W; i++) {
    const k = sim.tileAt((i + 0.5) * TILE), tx = (i + 0.5) * TILE - cam, skin = THEMES[sceneAt(i * TILE)].key + '_';
    const up = Math.min(1, Math.max(0, (sim.time - (sim.fills.get(i) ?? -9)) / 0.28));                    // หลุมที่ถูกปิด พื้นเด้งขึ้นมาจากข้างล่าง
    if (k !== '0' && k !== '~') pic(skin + 'tb1', tx, GROUND - 6 + 120 + 200 * (1 - up) ** 2 - 14 * Math.sin(up * Math.PI));
    else if (sim.holes.has(i)) { const t = sim.time - sim.holes.get(i); if (t < 0.9) { const u = Math.max(0, t); g.save(); g.translate(tx, GROUND - 6 + 60 + 1500 * u * u); g.rotate(u * (i % 2 ? 1.1 : -1.1)); pic(skin + 'tb1', 0, 60); g.restore(); } }   // พื้นที่จรวดทุบแตกร่วงลงไป
    else if (RAW[i] === 'c') {                                // พื้นยุบ: เข้าใกล้แล้วถล่มลงใน 0.5 วินาที
      const t = Math.max(0, (720 - (i + 0.5) * TILE + x) / speedAt(x) / 0.5); if (t < 1.3) pic(skin + 'tb1', tx + (t ? Math.sin(clock * 60 + i) * 2 : 0), GROUND - 6 + 120 + 260 * t * t);
    }
  }
  shade(0.35);
  for (let i = Math.floor((cam - L) / TILE) - 1; i * TILE < cam + W; i++) {   // แท่นลอยไม่มืดตามฉากฟินาเล่ จะได้เห็นชัด
    const k = sim.tileAt((i + 0.5) * TILE), tx = (i + 0.5) * TILE - cam, skin = THEMES[sceneAt(i * TILE)].key + '_';
    if (k === ':' || k === '~') pic(skin + 'fh', tx, GROUND - PLATFORM - 6 + ATLAS[skin + 'fh'][7]);
  }
  for (const o of obstacles) if (!o.hang) drawObstacle(o, o.x - cam, o.x - x);
  for (let i = sim.firstItem; i < sim.items.length && sim.items[i].x < to; i++) if (!sim.items[i].got) drawItem(sim.items[i], sim.items[i].x - cam);
  for (const it of sim.extra) if (!it.got && it.x < to) drawExtra(it, (it.px ?? it.x) + (it.x - (it.px ?? it.x)) * between - cam);
  drawHerd(true); drawEffects(cam, y, false); drawMates(cam, between); drawBombs(cam, between); flame(cam); aura(y); drawHerd(false);
  const p = pose();
  // กะพริบแบบจางเข้าออกช่วงที่ยังชนไม่ได้
  g.globalAlpha = sim.safe && !sim.hurt && sim.state === 'run' && !sim.mighty ? 0.65 + 0.35 * Math.sin(clock * 24) : 1;
  const squash = sim.grounded && sim.landed < 0.12 && !sim.sliding ? 0.1 * Math.sin(sim.landed / 0.12 * Math.PI) : 0;
  g.save(); g.translate(COOKIE_X, GROUND - y); if (tilt) { g.translate(0, -14); g.rotate(tilt); g.translate(0, 14); } g.scale(1 + squash, 1 - squash); pic(p, 0, 0, big); g.restore(); g.globalAlpha = 1;
  drawEffects(cam, y, true); if (mode === 'play' && sim.state === 'run') skillGauge(y);
  g.setTransform(ratio, 0, 0, ratio, L * ratio, 0); weather(); drawPops(cam);
  hud();
}

// ---------- เสียง
let ac, buffers = {}, muted = store.get('muted') === '1', lastPlay = {};
const bgm = new Audio('assets/bgm.ogg'); bgm.loop = true; bgm.volume = 0.45;
function unlock() {   // เบราว์เซอร์ยอมให้มีเสียงหลังผู้เล่นกดครั้งแรกเท่านั้น
  if (ac) { ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC();
  for (const [k, b64] of Object.entries(SOUNDS))
    ac.decodeAudioData(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer).then(b => { buffers[k] = b; }, e => console.warn('เสียงใช้ไม่ได้', k, e));
}
function sound(k) {
  if (k === 'jump' || k === 'slide') k = buffers[sim.cookie + k] ? sim.cookie + k : 'ch01' + k;
  if (muted || !buffers[k] || clock - (lastPlay[k] ?? -1) < 0.05) return;
  lastPlay[k] = clock; const s = ac.createBufferSource(), v = ac.createGain();
  v.gain.value = k === 'jelly' || k === 'coin' ? 0.4 : k === 'cherry' || k === 'mad' ? 0.45 : 0.8; s.buffer = buffers[k]; s.connect(v).connect(ac.destination); s.start();
}
function music(on) { if (on && !muted) bgm.play().catch(() => {}); else bgm.pause(); }
function setMuted(m) { muted = m; store.set('muted', m ? '1' : '0'); $('sound').textContent = m ? 'เปิดเสียง' : 'ปิดเสียง'; music(mode === 'play'); }

// ---------- สถานะเกม
function panel(title, button, rows) {
  $('title').textContent = title; $('go').textContent = button; $('go').disabled = false;
  $('cast').hidden = $('skill').hidden = $('relay').hidden = mode === 'pause'; $('home').hidden = mode !== 'pause'; $('result').hidden = !rows; $('keys').hidden = !!rows;
  $('result').replaceChildren(...(rows || []).flatMap(([a, b]) => [['dt', a], ['dd', b]].map(([tag, s]) => { const e = document.createElement(tag); e.textContent = s; return e; })));
  $('panel').hidden = false; $('go').focus({ preventScroll: true });
}
// คุกกี้ผลัด: เลือกเปิดปิดได้ที่หน้าหลัก จำค่าไว้  ปิด = วิ่งตัวเดียวทั้งด่าน
let relay = store.get('relay') !== '0';
function setRelay(on) { relay = on; store.set('relay', on ? '1' : '0'); $('relay').setAttribute('aria-checked', on); $('relay').querySelector('b').textContent = on ? 'เปิด' : 'ปิด'; }
function reset() { sim = new Sim(cookie); pops = []; shards = []; fx = []; trail = []; flock = []; flames = []; hearts = []; sky = []; show = []; dusk = 0; phase = ''; throwAt = hitAt = -9; shown = 1; big = 1; shake = 0; if (!relay) sim.mateWait = Infinity; }
function home() {                                            // เลิกรอบนี้ กลับไปเลือกคุกกี้ใหม่
  if (mode !== 'pause') return;
  mode = 'ready'; reset(); panel('คุกกี้รัน ตัวอย่างบนเว็บ', 'เริ่มวิ่ง');
}
function start() {
  if (locked) return;
  unlock(); input.clear();
  if (mode !== 'pause') { reset(); bgm.currentTime = 0; sound('start'); }
  mode = 'play'; debt = 0; $('panel').hidden = true; music(true);
}
function pause() {
  if (mode !== 'play' || sim.state !== 'run') return;
  mode = 'pause'; input.clear(); music(false); panel('หยุดพัก', 'เล่นต่อ');
}
function finish() {
  mode = 'over'; const best = Number(store.get('best')) || 0, record = sim.score > best; if (record) store.set('best', sim.score);
  panel({ win: 'ถึงเส้นชัยแล้ว', tired: 'พลังหมดแล้ว', fell: 'ตกหลุม' }[sim.state], 'วิ่งอีกครั้ง', [
    [record ? 'คะแนน (สถิติใหม่)' : 'คะแนน', sim.score.toLocaleString()], ['สถิติสูงสุด', Math.max(best, sim.score).toLocaleString()],
    ['เหรียญ', sim.coins.toLocaleString()], ['ระยะทาง', Math.min(100, Math.round(sim.x / (LENGTH - 2 * TILE) * 100)) + '%'],
  ]);
}
function handle(ev) {
  if (ev.ev) {
    if (ev.ev === 'smash') { shake = sim.phase === 'party' ? 1.5 : 5; effect(seq('effect11_obstacle_', 4), 0.07, ev); sound('smash'); }
    if (ev.ev === 'bear') effect(seq('effect07_sjelly_', 6), 0.055, ev, { k: 0.8 });
    if (ev.ev === 'stage') { effect(BLOOM, 0.09, ev, { k: 2.9 }); shake = Math.max(shake, 5); sound('blast'); }
    if (ev.ev === 'revert') { effect(seq('ch28_effect1_', 6, 1), 0.07, ev, { k: 0.75 }); sound('cherry'); }
    if (ev.ev === 'crack') { effect(seq('pet36_effect1_', 5), 0.1, { x: ev.x, y: 40 }, { k: 2.6 }); effect(seq('pet36_effect2_', 6, 1), 0.09, { x: ev.x, y: 60 }, { k: 2.4 }); shake = 10; sound('smash'); sound('blast'); }
    if (ev.ev === 'cherry') { effect(seq('ch28_effect1_', 6, 1), 0.07, ev, { k: ev.size / 58 }); sound('cherry'); if (ev.size > 150) shake = Math.max(shake, 2); }
    if (ev.ev === 'rocket') fx.push({ list: seq(`ch37_effect${4 + ev.n}_`, 3, 1), sec: 0.1, at: ev, t: clock, k: 1, rise: ev.y, life: SKILL.ch37.fuse });
    if (ev.ev === 'boom') { effect(seq(`ch37_effect${1 + ev.n}_`, 6, 1), 0.1, ev, { k: (ev.n === 2 ? 2.2 : 1.3) * ev.size / 92 }); sound('smash');
      if (ev.rich) {                                            // ฟินาเล่: แตกซ้อนหลายสีรอบลูกใหญ่ จอสั่นเบา ๆ ไม่กะพริบ
        const last = ev.size > 200; shake = last ? 5 : 2; if (last) sound('blast');
        for (let i = 0, n = last ? 8 : 4; i < n; i++) { const a = i / n * 6.283 + 0.6; effect(seq(`ch37_effect${1 + (ev.n + i) % 3}_`, 6, 1), 0.09 + i % 3 * 0.03, { x: ev.x + Math.cos(a) * ev.size, y: ev.y + Math.sin(a) * ev.size * 0.8 }, { k: last ? 1.8 : 1.3 }); }
      } }
    if (ev.ev === 'swap') {
      phase = sim.phase; since = sim.time; flock = []; throwAt = -9;
      effect(seq('effect20_full_', 4), 0.07, null, { k: 3 }); effect(seq('effect15_bigbottle1_', 6), 0.08); sound('energy');
      hearts.push({ x: COOKIE_X, y: GROUND - ev.y, t: clock }); pops.push({ art: LABEL.M, x: ev.x + 60, y: GROUND - ev.y - 40, t: clock });
    }
    if (ev.ev === 'coin') effect(seq('effect06_coin_', 4), 0.07, ev, { k: 1.6 });
    if (ev.ev === 'ice') effect(art('ch530_effect01_', '50-53'), 0.07, ev);
    if (ev.ev === 'shatter') { effect(art('ch530_effect01_', '50-53'), 0.075, ev, { k: 1.25 }); effect(art('ch530_effect01_', '45-48'), 0.1, { x: ev.x + 20, y: ev.y + 70 }, { k: 1.4 }); shards.push({ x: ev.x - sim.x + COOKIE_X, y: GROUND - ev.y, t: clock }); shake = Math.max(shake, 2); sound('smash'); }
    return;
  }
  if (typeof ev !== 'string') return collected(ev);
  if (ev === 'end' || ev === 'win') { endAt = clock; music(false); }
  if (ev === 'jump2') effect(seq('effect_double_jump_', 3), 0.07, { x: sim.x - 20, y: sim.y + 10 }, { back: true });
  if (ev === 'hit') { shake = 12; hitAt = clock; effect(seq('effect14_bump_', 3, 1), 0.08, { x: sim.x + 50, y: sim.y + 80 }); }
  if (ev === 'lit') effect(art('ch529_effect_', '18-22'), 0.08, null, { dx: 40, dy: 70 });
  if (ev === 'change') { flock = []; effect(art('ch529_effect_', '71-74'), 0.12, null, { dy: 90 }); }
  if (ev === 'back') effect(art('ch529_effect_', '75-78'), 0.1, null, { dy: 90 });
  if (ev === 'mad') startShow();
  if (ev === 'tier') effect(seq('effect20_full_', 4), 0.08, null, { k: 1.6 });
  if (ev === 'throw') throwAt = sim.time;
  if (ev === 'rocket') { effect(seq('pet36_effect1_', 5), 0.1, { x: sim.x, y: 30 }, { k: 1.6 }); shake = 6; }
  if (ev === 'rescued') effect(seq('pet36_effect2_', 6, 1), 0.09, { x: sim.x + 40, y: sim.y + 60 }, { k: 2 });
  if (ev === 'special') { effect(seq('effect20_full_', 4), 0.09, null, { k: 3 }); sound('bigenergy'); }
  if (ev === 'storm') effect(art('ch530_effect01_', '62-66'), 0.12, null, { dy: 80 });
  if (ev === 'spikes') for (const d of [420, 1000]) effect(art('ch530_effect02_', '5-15'), 0.12, { x: sim.x + d + 400, y: 262 }, { back: true });
  sound({ jump2: 'jump', party: 'start', change: 'giant', storm: 'blast', throwMad: 'mad', petReady: 'item', tier: 'item', rocket: 'blast', dash: 'mad', sunk: 'hit', rescued: 'cherry' }[ev] || ev);
}
const SOUND = { 1: 'jelly', 3: 'bear', I: 'bear', 4: 'coin', P: 'coin', a: 'big', b: 'bigcoin', M: 'energy', N: 'bigenergy', D: 'blast', E: 'giant', F: 'magnet', V: 'item', Z: 'bigenergy', u: 'lamb', L: 'lamb', w: 'lamb', X: 'bear', Y: 'bear', C: 'bear', S: 'bear', B: 'item' };
const SPARK = { 1: 'bl', 3: 'ye', I: 'pi', 4: 'wh', P: 'ye', V: 'or', Z: 'pi', w: 'wh', u: 'wh', X: 'bl', Y: 'bl', C: 'pi', S: 'ye', B: 'or' };
const LABEL = { M: 'effect01_shield_text', N: 'effect01_shield_text', D: 'effect03_invincible_text', E: 'effect04_biggest_text', F: 'effect05_magnet_text', G: 'effect06_coin_text', H: 'effect07_sjelly_text' };
function collected(it) {
  const d = ITEM[it.k], onScreen = () => sim.items.slice(sim.firstItem, sim.firstItem + 200).filter(i => i.x < sim.x + W);
  if (SPARK[it.k]) effect(seq(`ov_game_eff_${SPARK[it.k]}_`, 2), 0.09, it);
  else if (it.k === 'L') { if (!sim.riding && flock.length < sim.count) { flock.push({ c: colour(it), from: it.x - sim.x, t: clock }); effect(art('ch529_effect_', '43-46'), 0.07, it); } }
  else if (LABEL[it.k]) { effect(seq('effect15_bigbottle1_', 6), 0.08, it); if (d.energy) hearts.push({ x: it.x - sim.x + COOKIE_X, y: GROUND - it.y, t: clock }); if (it.k === 'N') effect(['effect16_bigbottle2_0'], 0.3, null, { k: 1.3 }); }
  else effect(it.k === 'a' ? seq('jelly_big_effect_', 5) : seq('jelly_big_effect_', 4, 1), 0.07, it);
  if (LABEL[it.k]) pops.push({ art: LABEL[it.k], x: it.x, y: GROUND - it.y, t: clock });
  if (it.k === 'B' && it.big) { effect(seq('ch28_effect1_', 6, 1), 0.07, it, { k: 2.2 }); shake = Math.max(shake, 3); sound('cherry'); }
  if (it.k === 'H') effect(seq('effect07_sjelly_', 6), 0.07, null, { k: 1.6 });
  if (it.k === '#') for (const i of onScreen()) if (i.got === it.got) effect(seq('effect20_full_', 4), 0.07, i);
  if (d.score && !SPARK[it.k] && !LABEL[it.k]) pops.push({ s: '+' + d.score.toLocaleString('en'), x: it.x + 60, y: GROUND - it.y - 40, t: clock });
  sound(SOUND[it.k] || 'item');
}
function frame(now) {
  const dt = Math.min(0.1, Math.max(0, now - last) / 1000 || 0); last = now;
  if (mode !== 'pause') clock += dt;
  if (mode === 'play') {
    for (debt += dt; debt >= DT; debt -= DT) sim.step();
    sim.events.splice(0).forEach(handle);
    if (sim.state !== 'run' && clock - endAt > 1.3) finish();
  }
  if (mode !== 'pause') ease(dt);
  draw(mode === 'play' ? debt / DT : 1); requestAnimationFrame(frame);
}

// ---------- เลือกคุกกี้
const CAST = {
  ch01: ['คุกกี้ผู้กล้า', 'ไม่มีความสามารถพิเศษ เหมาะกับการฝึกด่าน'],
  ch37: ['ชีสเค้ก', 'เก็บบัตรเชิญครบ 18 ใบจุดพลุเหรียญ มีลุ้นรอบจดหมายใหญ่ เก็บครบ 10 ใบได้พลุฟินาเล่'],
  ch28: ['เชอร์รี่', 'จุดพลุเชอร์รี่เป็นรูปต่าง ๆ ยิ่งไม่ชนยิ่งอลังการ ตกหลุมได้ขี่จรวด กดค้างเพื่อบินขึ้น'],
  ch529: ['ดอกปุยฝ้าย', 'พาลูกแกะครบ 5 ตัว ได้ขี่แกะยักษ์พุ่งชนทุกอย่าง'],
  ch530: ['ราชินีน้ำแข็ง', 'แช่แข็งสิ่งกีดขวางครบ 6 ชิ้น เรียกพายุน้ำแข็ง'],
};
function choose(id) {
  if (mode === 'play' || mode === 'pause') return;           // ระหว่างวิ่ง เปลี่ยนตัวด้วยการเก็บคุกกี้ที่วิ่งอยู่ข้างหน้า
  cookie = id; store.set('cookie', id); if (sim.cookie !== id) { sim.setCookie(id); phase = sim.phase; flock = []; throwAt = -9; }
  for (const b of $('cast').children) b.setAttribute('aria-pressed', b.dataset.id === id);
  $('skill').textContent = CAST[id][1];
}
function next() { const ids = Object.keys(CAST); choose(ids[(ids.indexOf(cookie) + 1) % ids.length]); }
function buildCast() {
  for (const [id, [name]] of Object.entries(CAST)) {
    const b = document.createElement('button'), face = canvas(180, 180), c = face.getContext('2d'), [sx, sy, w, h, , , , , page] = ATLAS[MOVES[id].run[0][0]], k = Math.min(172 / w, 172 / h);
    c.imageSmoothingQuality = 'high'; c.drawImage(sheets[page], sx, sy, w, h, 90 - w * k / 2, 176 - h * k, w * k, h * k);
    b.type = 'button'; b.dataset.id = id; b.append(face, name); b.onclick = () => choose(id); $('cast').append(b);
  }
  choose(CAST[store.get('cookie')] ? store.get('cookie') : 'ch01');
}

// ---------- ควบคุม
const input = {
  jump: false, slide: false, pointers: new Map(),
  press(k) { this[k] = true; if (k === 'jump') { sim.jump(); sim.hold(true); } else sim.slide(true); },
  release(k) { this[k] = false; if (k === 'slide') sim.slide(false); else sim.hold(false); },
  clear() { this.pointers.clear(); this.release('jump'); this.release('slide'); },
};
// ---------- PIN: ถามทุกครั้งที่เปิดเกม  เปลี่ยนรหัสได้ตรงนี้ (ตัวเลขล้วน กี่หลักก็ได้)
const PIN = '990555';
let locked = true, typed = '';
function showPin(text = `PIN ${PIN.length} หลัก`, bad = false) {
  $('dots').replaceChildren(...[...PIN].map((_, i) => { const d = document.createElement('i'); d.className = i < typed.length ? 'on' : ''; return d; }));
  $('hint').textContent = text; $('hint').className = bad ? 'bad' : '';
}
function pinKey(k) {
  if (!locked) return;
  typed = k === 'ล้าง' ? '' : k === 'ลบ' ? typed.slice(0, -1) : typed + k;
  if (typed.length < PIN.length) return showPin();
  const ok = typed === PIN; typed = '';
  if (!ok) return showPin('PIN ไม่ถูกต้อง ลองใหม่', true);
  locked = false; $('lock').hidden = true; $('panel').inert = false;
}
for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'ล้าง', '0', 'ลบ']) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = k; if (k.length > 1) b.className = 'word'; b.onclick = () => pinKey(k); $('pad').append(b);
}
showPin();
addEventListener('keydown', e => {                          // ระหว่างล็อก ปุ่มของเกมใช้ไม่ได้
  if (!locked || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = /^\d$/.test(e.key) ? e.key : (e.code.match(/^(?:Digit|Numpad)(\d)$/) || [])[1];   // แป้นภาษาไทยก็พิมพ์เลขได้
  if (k || e.key === 'Backspace') { e.preventDefault(); if (!e.repeat) pinKey(k || 'ลบ'); }
  if (!['Tab', 'Enter', 'Space'].includes(e.code)) e.preventDefault();
  e.stopImmediatePropagation();
});
const KEYS = { Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', ArrowDown: 'slide', KeyS: 'slide' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyP' || e.code === 'Escape') { if (!e.repeat) mode === 'pause' ? start() : pause(); return; }
  if (e.code === 'Enter' || e.code === 'NumpadEnter') { if (e.target.closest?.('.mini') || mode === 'load') return; e.preventDefault(); if (!e.repeat) next(); return; }
  if (e.code === 'Space' && mode !== 'play' && mode !== 'load' && !e.target.closest?.('.mini')) { e.preventDefault(); if (!e.repeat) start(); return; }
  if (KEYS[e.code] && mode === 'play') { e.preventDefault(); if (!e.repeat) input.press(KEYS[e.code]); }
});
addEventListener('keyup', e => { if (KEYS[e.code] && mode === 'play') { e.preventDefault(); input.release(KEYS[e.code]); } });
// ---------- จอสัมผัสและเมาส์: นิ้วอยู่ฝั่งไหนปุ่มนั้นทำงาน เลื่อนนิ้วข้ามฝั่งปุ่มเปลี่ยนตามทันที ใช้ได้หลายนิ้วพร้อมกัน
function spot(p) {                                           // จุดบนจอ -> พิกัดเกม แม้จอถูกหมุนหรือแตะขอบดำนอกภาพ
  const r = stage.getBoundingClientRect(), u = turned ? (p.clientY - r.top) / r.height : (p.clientX - r.left) / r.width, v = turned ? (r.right - p.clientX) / r.width : (p.clientY - r.top) / r.height;
  return [u * W - L, v * H];
}
function finger(id, p, down) {
  const [x, y] = spot(p), was = input.pointers.get(id), half = W / 2 - L; if (!down && !was) return;
  if (down && Math.hypot(x - (W - L - R - 35), y - 31) < 62) return pause();
  const k = !was ? (x < half ? 'jump' : 'slide') : x < half - 30 ? 'jump' : x > half + 30 ? 'slide' : was;   // กลางจอเผื่อไว้ ปุ่มจะได้ไม่สลับไปมา
  if (k === was) return;
  input.pointers.set(id, k); if (was) letGo(was); input.press(k);
}
function letGo(k) { if (![...input.pointers.values()].includes(k)) input.release(k); }
function lift(id) { const k = input.pointers.get(id); if (k) { input.pointers.delete(id); letGo(k); } }
const onTouch = e => {
  if (mode !== 'play') return;
  e.preventDefault();                                        // ไม่ให้เบราว์เซอร์หน่วงรอดูว่าเป็นการแตะสองครั้งหรือปัดจอ
  for (const id of [...input.pointers.keys()]) if (id !== 'mouse' && ![...e.touches].some(t => t.identifier === id)) lift(id);   // กันปุ่มค้าง
  if (e.type === 'touchstart' || e.type === 'touchmove') for (const t of e.changedTouches) { finger(t.identifier, t, e.type === 'touchstart'); if (mode !== 'play') return; }
};
for (const n of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) document.addEventListener(n, onTouch, { passive: false });
document.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' && mode === 'play' && e.button === 0) finger('mouse', e, true); });
document.addEventListener('pointermove', e => { if (e.pointerType !== 'touch' && mode === 'play') finger('mouse', e, false); });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, e => { if (e.pointerType !== 'touch') lift('mouse'); });
addEventListener('contextmenu', e => { if (stage.contains(e.target)) e.preventDefault(); });
addEventListener('blur', pause); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
for (const [t, n] of [[window, 'resize'], [window, 'orientationchange'], [window.visualViewport, 'resize']]) t?.addEventListener(n, resize);
new ResizeObserver(resize).observe($('full'));
// ห้ามซูมหน้าเว็บ: ถ่างนิ้ว (iPhone ไม่สนค่าใน viewport), แตะสองครั้ง, Ctrl+ล้อเมาส์, Ctrl + - 0
for (const n of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && ['Equal', 'Minus', 'Digit0', 'NumpadAdd', 'NumpadSubtract', 'Numpad0'].includes(e.code)) e.preventDefault(); });
$('go').onclick = start; $('home').onclick = home; $('relay').onclick = () => setRelay(!relay); setRelay(relay); $('sound').onclick = () => setMuted(!muted);

setMuted(muted);
const layers = THEMES.flatMap(t => t.layers);
Promise.all([...PAGES, ...layers.map(b => b.file)].map(n => load(`assets/${n}.png`))).then(all => {
  // แกะภาพลงผืนผ้าใบไว้ตั้งแต่โหลด สลับตัวกลางทางจะได้ไม่สะดุด
  sheets = all.splice(0, PAGES.length).map(i => { const c = canvas(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); return c; });
  layers.forEach((b, i) => prepare(b, all[i])); resize(); warm = [...sheets, ...layers.map(b => b.art)]; buildCast(); mode = 'ready'; panel('คุกกี้รัน ตัวอย่างบนเว็บ', 'เริ่มวิ่ง'); requestAnimationFrame(frame);
}, e => { $('title').textContent = 'โหลดภาพไม่ได้: ' + e.message; });
