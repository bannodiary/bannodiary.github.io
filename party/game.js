// ภาพ เสียง และการควบคุม ส่วนกติกาอยู่ใน sim.js
const H = 640, GROUND = 526, COOKIE_X = 230, BASE = 1138;     // พิกัดทั้งหมดยึดจอ 1138x640 ของเกม
// จอยาวกว่านั้นเห็นด่านกว้างขึ้น: W = ความกว้างที่เห็น, L และ R = ระยะที่ปุ่มและตัวละครขยับเข้ามาจากขอบซ้ายและขวา
let W = BASE, L = 0, R = 0;
const $ = id => document.getElementById(id);
const stage = $('stage'), view = $('view'), g = view.getContext('2d', { alpha: false });
let cookie = 'ch33', sim = new Sim('ch33'), mode = 'load', last = 0, debt = 0, clock = 0, endAt = 0, pops = [];

const store = {   // บางเบราว์เซอร์ปิด localStorage เมื่อเปิดจากไฟล์
  get(k) { try { return localStorage.getItem('cookieweb.' + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('cookieweb.' + k, v); } catch { /* ไม่ได้บันทึก แต่ยังเล่นได้ */ } },
};

// ---------- ภาพ
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let warm = [], sheets = [], ratio = 1, turned = false, sharp = 2;     // sharp = ความคมของภาพ ลดลงเองเมื่อเครื่องวาดไม่ทัน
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
  const r = Math.min(sharp, devicePixelRatio || 1);
  view.width = Math.round(stage.clientWidth * r); view.height = Math.round(stage.clientHeight * r);
  ratio = view.width / W;
}
const wrap = (v, w) => ((v % w) + w) % w;
// เตรียมฉากหลังขนาดเต็มไว้ตั้งแต่โหลด ตอนเปลี่ยนฉากจะได้ไม่สะดุด
function prepare(b, img) { b.art = canvas(b.w, H); const c = b.art.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(img, 0, 0, b.w, H); }
function backdrop(x) {
  const { now, old, t } = sim.fade(x);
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
  ch01: { ...CLASSIC },
  ch07: { ...CLASSIC }, ch13: { ...CLASSIC }, ch16: { ...CLASSIC }, ch23: { ...CLASSIC, hurt: '64', shine: ['91-94', .13], fire: ['89 90', .1] }, ch25: { ...CLASSIC, hurt: '64', shine: ['83 84 95 96', .14], fire: ['93 94', .12] }, ch35: { ...CLASSIC, hurt: '64' },      // บอสของโหมดสู้บอส
  ch33: { ...CLASSIC, run: ['32-35', .062], fast: ['36-39', .038], tired: ['73-77', .125], hurt: ['5 64', .1],
    aim: { all: ['78-87', .08], slide: ['10 11', .042] }, lance: { all: ['88-91', .042] }, bless: { all: ['92-96', .07] } },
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
  if (phase === 'sunk') return loop(m.drop); if (phase === 'rocket') return loop(m.lance ? m.lance.all : m.slide); if (phase === 'lance') return loop(m.lance.all);
  if (sim.cookie === 'ch530' && (phase === 'fall' || phase === 'frozen' || phase === 'storm' && t < SKILL.ch530.big))
    return once(m[phase === 'storm' ? 'big' : 'cast'][!sim.grounded ? 'air' : sim.sliding ? 'slide' : 'run'], t);
  if (sim.sliding && (phase === 'aim' || phase === 'bless')) return loop(m.slide);          // ตั้งหอกอยู่ก็ยังสไลด์หลบได้ ภาพต้องตรงกับตัวที่ชน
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
const DROP = 0.32;
function drawObstacle(o, x, d) {
  let y = GROUND + 6; const since = sim.time - o.hit, skin = THEMES[sim.sceneAt(o.x)].key + '_';
  if (o.k === 'v') return o.hit ? since < 0.4 && pic(BOOM[Math.floor(since / 0.08)], x, y) : pic(cycle(['mn_01', 'mn_02'], 0.15), x, y);
  if (o.smash) {                                            // กระเด็นหมุนออกไป
    if (o.ice) return;
    if (!o.hit || since > 0.7) return;
    g.save(); g.translate(x + since * 900, GROUND - 90 - since * 900 + since * since * 700); g.rotate(since * 14); mid(skin + (o.pop ? POP[o.k].at(-1) : PIC[o.hang ? 'hang' : o.k][0]), 0, 0, 0.8); g.restore(); return;
  }
  if (o.freeze) return ice(o, x, () => still(o, x, d, y, skin));
  const u = o.born === undefined || o.sky ? 1 : Math.min(1, (sim.time - o.born) / 0.18); if (u < 1) y += (o.hang ? -1 : 1) * 200 * (1 - u) ** 2;      // หนามที่บอสทุ่มขึ้นมา
  if (o.sky) { const v = (sim.time - o.born) / DROP; if (v < 1) { g.globalAlpha = 0.45 * v; g.fillStyle = '#1a0208'; g.beginPath(); g.ellipse(x, GROUND, 30 + 40 * v, 9, 0, 0, 6.283); g.fill(); g.globalAlpha = 0.7; stamp(FIREBALL, x, GROUND - 90 - 560 * (1 - v * v), 0.9); g.globalAlpha = 1; y = GROUND + 6 - 560 * (1 - v * v); } }      // หล่นจากฟ้า มีเงาบอกจุดตก
  still(o, x, d, y, skin);
}
function ice(o, x, paint) {
  paint(); const k = o.hang ? 2.4 : o.k === '3' || o.k === 'b' ? 1.5 : 1.05;
  pic('ch530_effect01_049', x, o.hang ? GROUND - 100 : GROUND + 8, k);
}
function still(o, x, d, y, skin) {
  const kind = Math.floor(o.x / TILE) % 2;
  const [, from, far] = o.grow || [0, 1, 1], size = o.grow ? mix(from, 1, (far - d) / (o.fast ?? speedAt(o.x)) / 0.6) : 1;      // โตหรือหดเสร็จใน 0.6 วินาที
  if (o.hang) return pic(skin + PIC.hang[kind], x, GROUND - hangY(o, d) - 6, size);
  if (!o.pop) return pic(skin + PIC[o.k][kind], x, y, size);
  if (popped(d)) pic(skin + POP[o.k][Math.min(POP[o.k].length - 1, Math.floor((510 - d) / 24))], x, y);
  else if (d < 750) pic(skin + cycle(['jpnoti_01', 'jpnoti_02'], 0.07), x, y);
}
const LOOK = {
  a: ['jelly_big_1', 'jelly_big_1', 'jelly_big_1', 'jelly_big_2', 'jelly_big_2', 'jelly_big_2'],
  1: ['jelly_10'], 3: ['jelly_30'], I: ['jelly_40'], 4: seq('jelly_coin_', 4, 1), P: seq('jelly_coin2_', 6, 1), b: seq('coin_big_', 4, 1),
  M: seq('item08_energy_', 4), N: seq('item09_bigenergy_', 4), D: seq('item03_invincible_', 4), E: seq('item04_biggest_', 4), F: seq('item05_magnet_', 4),
  V: ['ch37_jelly_0', 'ch37_jelly_1'], Z: ['ch37_jelly_0', 'ch37_jelly_1'], w: ['ch529_jelly_01'], u: ['ch529_jelly_01'], C: ['jellybean_25'], B: seq('ch28_jelly_', 4), $: seq('ch28_jelly_', 4), X: seq('ch530_jelly01_0', 4, 1), Y: seq('ch530_jelly02_0', 4, 1),
  J: seq('pet42_jelly', 4), y: seq('pet42_jelly', 4), T: seq('item01_shield_', 4),
  x: seq('ch530_jelly01_0', 4, 1), q: ['jellybean_ch30'], m: seq('item08_energy_', 4), c: seq('pet47_jelly_', 4), e: seq('item08_energy_', 4),
  A: [...'bonustime'].map(c => 'jelly_alphabet_' + c),
  G: seq('item06_coin_', 4), H: seq('item07_sjelly_', 4), '#': seq('item12_full_', 4),
};
const flip = it => { const t = (sim.time - (it.flip ?? -9)) / 0.32; return t < 1 ? 0.45 + 0.55 * t + 0.35 * Math.sin(t * Math.PI) : 1; };   // เพิ่งกลายเป็นหมี: เด้งพองขึ้นมา
const drawItem = (it, x) => it.k === '$' ? bossBomb(x, GROUND - it.y, 1, GOLD) : it.k === 'A' ? letterJelly(it, x) : it.k === 'B' ? drawBomb(it, x) : it.flip ? mid('jelly_30', x, GROUND - it.y, flip(it)) : mid(it.k === 'a' ? cycle(['jelly_big_1', 'jelly_big_2'], 0.25) : cycle(LOOK[it.k], 0.09), x, GROUND - it.y);
function drawBomb(it, x) {                                   // เยลลี่พลุ  ลูกใหญ่มีประกายและดาววิ่งรอบ
  const y = GROUND - it.y, k = (1 + 0.07 * Math.sin(clock * 9 + it.x)) * flip({ flip: it.lit }); if (!it.big) return mid(cycle(LOOK.B, 0.08), x, y, k);
  mid(cycle(LOOK.B, 0.08), x, y - 6, 1.75);                 // ลูกยักษ์นิ่ง พลุแตกรอบเดียวตอนเปิดเวที
  for (let i = 0; i < 3; i++) { const a = clock * 4 + i * 2.094; mid('pet26_jelly1_0', x + 62 * Math.cos(a), y + 50 * Math.sin(a), 0.5); }
}
function letterJelly(it, x) {                                // ตัวอักษรโบนัสไทม์ มีแสงวาบข้างหลังให้เห็นชัด
  const y = GROUND - it.y + 5 * Math.sin(clock * 5 + it.x); g.globalAlpha = 0.45 + 0.2 * Math.sin(clock * 6); mid('ov_game_eff_bonus1', x, y, 1.5); g.globalAlpha = 1; mid(LOOK.A[it.n], x, y, 1.35 + 0.07 * Math.sin(clock * 7));
}
const LAMB = { sleep: [0, 1, 2, 3, 4].map(c => art('ch529_effect_', `${23 + c * 4}-${26 + c * 4}`)), walk: [0, 1, 2, 3, 4].map(c => art('ch529_effect_', `${47 + c * 4}-${50 + c * 4}`)) };
const colour = it => it.c;
function drawGuardItem(it, x) {                              // ไอเทมที่หิ่งห้อยเสก (เกราะ T และพุ่ง J): ใหญ่ มีแสงกับวงแหวนล้อม เห็นชัดแม้ฉากมืดหรือมีโชว์อยู่
  const y = GROUND - it.y - 14 + 7 * Math.sin(clock * 5), age = sim.time - it.born, k = Math.min(1, age / 0.18) * (1 + 0.35 * Math.max(0, 1 - age / 0.4)) * (1 + 0.05 * Math.sin(clock * 8));
  stamp(GLOW, x, y, 1.75 * k); g.lineWidth = 5; g.strokeStyle = '#eaffa0';
  for (const d of [0, 0.5]) { const u = (clock * 0.9 + d) % 1; g.globalAlpha = 1 - u; g.beginPath(); g.arc(x, y, (46 + 48 * u) * k, 0, 6.283); g.stroke(); } g.globalAlpha = 1;
  mid(cycle(LOOK[it.k], 0.09), x, y, 1.75 * k);
  for (let i = 0; i < 5; i++) { const a = clock * 2.6 + i * 1.257; mid(`ov_game_eff_ye_${i % 2}`, x + 70 * k * Math.cos(a), y + 70 * k * Math.sin(a), 0.7); }
}
function drawExtra(it, x) {                                  // ของที่ความสามารถสร้างขึ้น
  if (it.k === 'B') return drawBomb(it, x); if (it.k === 'l') return drawLeaf(it, x);
  if (it.k === 'L') return pic(cycle(LAMB[it.awake ? 'walk' : 'sleep'][colour(it)], it.awake ? 0.08 : 0.12), x, GROUND + 36 - it.y, 1.3);
  if (it.k === 'Z') { const a = clock * 3 + it.born; for (const d of [0, 3.14]) mid(cycle(seq('ov_game_eff_ye_', 2), 0.12), x + 46 * Math.cos(a + d), GROUND - it.y + 30 * Math.sin(a + d), 1.1); return mid(cycle(LOOK.Z, 0.16, clock + it.born), x, GROUND - it.y, 1.45); }
  if (it.k === 'H' || it.k === '3') return mid(cycle(LOOK[it.k], 0.09), x, GROUND - it.y, Math.min(1, 0.35 + (sim.time - it.born) * 1.8) * (it.k === '3' ? 0.85 * flip(it) : 1));
  if (it.k === 'S' || it.k === 'C') {                         // เยลลี่ในรูปพลุ ตั้งตรงตลอด แค่พองจากเล็กไปใหญ่ ดาวพลิกตัววับเป็นระลอก
    const turn = Math.floor((clock * 1.1 + (it.tx - it.ty) * 0.0016) % 1 * 22), k = Math.min(1, 0.35 + (sim.time - it.born) * 1.8);
    return mid(it.k === 'C' ? 'jellybean_25' : `pet26_jelly${it.c}_${turn < 4 ? turn : 0}`, x, GROUND - it.y, k * (it.k === 'C' ? 0.8 : 0.95));
  }
  if (it.k === 'x') return mid(cycle(LOOK.x, 0.1, clock + it.tx * 0.002), x, GROUND - it.y, Math.min(1, 0.4 + (sim.time - it.born) * 1.7) * 0.74);
  if (it.k === 'm') return mid(cycle(LOOK.m, 0.09), x, GROUND - it.y, 0.62 + 0.04 * Math.sin(clock * 7));
  if (it.k === 'q') { const t = Math.min(1, (sim.time - it.born) / 0.35); return mid('jellybean_ch30', x, GROUND - it.y, (0.4 + 0.6 * t) * (0.8 + 0.04 * Math.sin(clock * 5 + it.tx * 0.02))); }
  if (it.k === 'c') return mid(cycle(LOOK.c, 0.1), x, GROUND - it.y, Math.min(1, 0.4 + (sim.time - it.born) * 1.6) * (it.plus ? 1.2 : 0.9));
  if (it.k === 'e') return drawPotion(x, GROUND - it.y + 5 * Math.sin(clock * 5));
  if (it.k === 'V') return mid(cycle(LOOK.V, 0.16, clock + it.born), x, GROUND - it.y, 0.88);
  if (it.ball) {                                             // เด้งดึ๋ง: แบนตอนแตะพื้น ยืดตอนพุ่ง
    const t = sim.time - it.hit, s = t < 0.45 ? 0.1 * Math.exp(-t * 7) * Math.cos(t * 22) : -0.03 * Math.min(1, Math.abs(it.vy) / 900), grow = Math.min(1, 0.4 + (sim.time - it.born) * 3) * 1.12;
    g.save(); g.translate(x, GROUND - it.y + 24 * s); g.scale(grow * (1 + s), grow * (1 - s)); mid(LOOK.u[0], 0, 0); g.restore(); return;
  }
  if (!it.from) return mid(cycle(LOOK[it.k], 0.09, clock + (it.tx + it.ty) * 0.004), x, GROUND - it.y);   // เหรียญหมุนไล่กันเป็นระลอก รูปพลุจึงไม่หายพร้อมกัน
  g.save(); g.translate(x, GROUND - it.y); g.rotate((sim.time - it.born) * 9); mid(cycle(LOOK[it.k], 0.09), 0, 0, Math.min(1, 0.5 + (sim.time - it.born) * 2)); g.restore();   // หมุนระหว่างกระเด็น
}

const drawPotion = (x, y) => { mid(cycle(seq('ch30_effect_5_', 4), 0.1), x, y, 1.25); mid(cycle(LOOK.e, 0.09), x, y, 0.95); };
// ตัวเลขของเกม: n = ขาว, y = เหลือง
function text(s, x, y, font = 'n', k = 1, align = 0, red = 0) {       // x = ขอบซ้าย (0) กลาง (.5) หรือขวา (1), y = กึ่งกลางตัวเลข
  const list = [...s].map(ch => font + ch), wide = list.reduce((n, a) => n + ATLAS[a][6] * k, 0); x -= wide * align;
  for (const a of list) { const w = ATLAS[a][6] * k; pic(a, x + w / 2, y + 22 * k, k); if (red) { const [, , aw, ah, ox, oy, fw, fh] = ATLAS[a]; g.globalAlpha = red; g.drawImage(redden(a), x + w / 2 + (ox - fw / 2) * k, y + 22 * k + (oy - fh) * k, aw * k, ah * k); g.globalAlpha = 1; } x += w; }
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
let sky = [], skyNext = 0, dusk = 0, gloom = 0;
// พลุเปิดโชว์ของเชอร์รี่: เกจเต็มปุ๊บ จุดพร้อมกันทีเดียวหลังเยลลี่ที่เพิ่งกลายเป็นเยลลี่พลุ เป็นภาพประกอบอย่างเดียว
let show = [];
const BLOOM = seq('ch28_effect1_', 6, 1);
// ระเบิดแดงของจรวด: แสงแดงจาง ๆ ดวงเล็ก กับพลุแตกย้อมแดง
const reds = {}, redden = name => reds[name] ??= (() => { const [x, y, w, h, , , , , page] = ATLAS[name], c = document.createElement('canvas'); c.width = w; c.height = h; const p = c.getContext('2d'); p.drawImage(sheets[page], x, y, w, h, 0, 0, w, h); p.globalCompositeOperation = 'source-atop'; p.globalAlpha = 0.72; p.fillStyle = '#ff2a1a'; p.fillRect(0, 0, w, h); return c; })();
const FIREBALL = (() => { const c = document.createElement('canvas'); c.width = c.height = 200; const p = c.getContext('2d'), r = p.createRadialGradient(100, 100, 6, 100, 100, 100); r.addColorStop(0, '#ffe2a8'); r.addColorStop(0.28, '#ff7a3c'); r.addColorStop(0.62, 'rgba(226,30,24,.85)'); r.addColorStop(1, 'rgba(160,0,10,0)'); p.fillStyle = r; p.fillRect(0, 0, 200, 200); return c; })();
let booms = [];
function drawBooms(cam) {
  booms = booms.filter(b => clock - b.t < 0.6);
  for (const b of booms) {
    const t = clock - b.t; if (t < 0) continue; const u = t / 0.6, x = b.x - cam, y = GROUND - b.y, open = 1 - (1 - u) ** 3, d = 120 * b.k * (0.5 + 0.5 * open);
    g.globalAlpha = 0.5 * (1 - u) ** 1.3; g.drawImage(FIREBALL, x - d / 2, y - d / 2, d, d);
    g.globalAlpha = 1; const c = redden(BLOOM[Math.min(4, Math.floor(u * 5))]), k = 1.15 * b.k; g.drawImage(c, x - c.width * k / 2, y - c.height * k / 2, c.width * k, c.height * k);
  } g.globalAlpha = 1;
}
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
  const on = sim.grand && sim.partying && mode === 'play'; shade(0.86);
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
// ---------- ด่านบอสคุกกี้ผู้กล้าหาญ
function bossBomb(x, y, k = 1, light = FIREBALL) { g.globalAlpha = light === GOLD ? 0.9 : 0.6; stamp(light, x, y, (light === GOLD ? 0.95 : 0.62) * k); g.globalAlpha = 1; mid(cycle(BOMB, 0.08), x, y, k * (1.15 + 0.07 * Math.sin(clock * 9))); }
const shots = () => ({ ch37: seq('ch37_effect4_', 3, 1), ch530: ['jellybean_ch30'], ch529: ['ch529_jelly_01'], ch28: BOMB, V: LOOK.V, Z: LOOK.Z, L: ['ch529_jelly_01'] }); let SHOT;
// ท่าร่ายไม้เท้า: ฉากหรี่ลง บอสลอยตัว ไม้เท้าผุดเป็นวงหมุนรอบตัว ประกายไหลเข้ามารวม แล้วยิงออกทีละเล่ม
function caneRing(f, x, y, behind) {
  const k = soft(f.aura || 0); if (k < 0.02) return; const ready = f.wind ? 1 - f.wind / f.full : 1, n = f.wind ? 6 : (f.shots || []).length * 2, cy = y - 125;
  if (behind) {
    if (!sim.raid) { g.globalAlpha = 0.34 * k; g.fillStyle = '#1a0208'; g.fillRect(-L, 0, W, H); } g.globalAlpha = 0.75 * k; stamp(HALO[f.def.shot], x, cy, 2.6 + 0.12 * Math.sin(clock * 9));
    g.save(); g.translate(x, cy); g.rotate(clock * 0.5); const ray = g.createRadialGradient(0, 0, 40, 0, 0, 330); const [c0, c1] = { star: ['#a9ccff', '80,140,255'], orb: ['#b6f2ff', '50,200,255'], bat: ['#ffb0d2', '200,20,90'] }[f.def.shot] || ['#ffc46a', '255,150,80']; ray.addColorStop(0, c0); ray.addColorStop(1, `rgba(${c1},0)`); g.fillStyle = ray; for (let i = 0; i < 12; i++) { g.rotate(0.5236); g.globalAlpha = k * (i % 2 ? 0.22 : 0.4); g.beginPath(); g.moveTo(0, 0); g.lineTo(-26, -330); g.lineTo(26, -330); g.fill(); } g.restore();
  }
  for (let i = 0; i < n; i++) {
    const a = clock * 4.2 + i * 6.283 / n, front = Math.sin(a) > 0; if (front === behind) continue; const r = 190 * soft(Math.min(1, ready * 1.4)), px = x + r * Math.cos(a), py = cy + 0.42 * r * Math.sin(a), s = 0.55 + 0.13 * Math.sin(a);
    shotArt(f.def.shot, px, py, s, clock * 9 + i, k, 0.65 * k);
  }
  if (!behind && f.wind) for (let i = 0; i < 10; i++) { const u = (clock * 1.7 + i / 10) % 1, a = i * 2.4; g.globalAlpha = k * u; mid('ov_game_eff_ye_' + i % 2, x + 270 * (1 - u) * Math.cos(a), cy + 210 * (1 - u) * Math.sin(a), 0.6 + 0.6 * u); }
  g.globalAlpha = 1;
}
// ออร่าบอสตามขั้น: ขั้นสูงขึ้น เปลวไฟรอบตัวสูงขึ้น มีไม้เท้าโคจร ประกายลอยทั้งฉาก
let tierK = 0;
function bossAura(f, x, y, behind) {
  const n = f.mood === 'fight' ? f.tier : f.mood === 'enter' ? 0 : -1; tierK += ((n < 0 ? 0 : n) - tierK) * 0.06; const k = tierK; if (k < 0.05) return;
  if (behind) {
    if (!sim.raid) { g.globalAlpha = Math.min(0.2, 0.05 * k); g.fillStyle = '#3a0010'; g.fillRect(-L, 0, W, H); }
    for (let i = 0; i < Math.round(4 + 3 * k); i++) { const s = i * 0.618 % 1, u = (clock * (0.9 + 0.5 * s) + s * 7) % 1; g.globalAlpha = 0.6 * (1 - u) * Math.min(1, k); stamp(FIREBALL, x + (s - 0.5) * 210 * (1 - 0.4 * u), y - 20 - (130 + 45 * k) * u, (0.75 + 0.1 * k) * (1 - 0.55 * u)); }
  } else if (!sim.raid) for (let i = 0; i < Math.round(5 * k); i++) { const s = i * 0.618 % 1, u = (clock * (0.22 + 0.2 * s) + i * 0.37) % 1; g.globalAlpha = Math.min(1, k) * Math.sin(u * 3.14) * 0.9; stamp(FIREBALL, wrap(i * 211 - clock * 60, W + 60) - L - 30, H - 60 - (H - 120) * u, 0.07 + 0.08 * s); }
  if (k > 1.6 && !f.float) for (let i = 0; i < 2 + (k > 2.6); i++) { const a = clock * 3 + i * 6.283 / (2 + (k > 2.6)); if (Math.sin(a) > 0 === behind) continue; const px = x + 150 * Math.cos(a), py = y - 120 + 45 * Math.sin(a); shotArt(f.def.shot, px, py, 0.42, clock * 8 + i, 1, 0.6); }
  g.globalAlpha = 1;
}
// ฉลองชนะบอส: แสงทองหมุนช้า ๆ หลังคุกกี้ พลุลูกใหญ่ทยอยแตก ริบบิ้นกับหัวใจโปรยลงมา เพื่อน ๆ วิ่งกระโดดด้วยกัน
const CONFETTI = ['#ff5a6e', '#ffd23f', '#5ed3ff', '#8be36a', '#ff9ae0', '#fff3cf'];
let won = -9, wonBoom = 0;
function drawWin(cam, y, front) {
  const t = clock - won, D = BRAVE.cheer; if (t > D) return; const k = Math.min(1, t / 0.5) * Math.min(1, (D - t) / 0.9), cx = COOKIE_X, cy = GROUND - y - 80;
  if (!front) {
    g.globalAlpha = 0.8 * k; stamp(GOLD, cx, cy, 5.2 + 0.2 * Math.sin(clock * 3)); g.globalAlpha = k; g.save(); g.translate(cx, cy); g.rotate(clock * 0.3); stamp(RAYS(), 0, 0, 2); g.restore();
    for (let i = 0; i < 9; i++) { const at = 0.25 + i * 0.4, u = (t - at) / 1.15; if (u < 0 || u > 1) continue; const px = -L + W * (0.14 + 0.75 * (i * 0.618 % 1)), py = 90 + 150 * (i * 0.37 % 1), c = CONFETTI[i % 5], r = (120 + 60 * (i % 3)) * (1 - (1 - u) ** 3);
      g.fillStyle = c; g.globalAlpha = (1 - u) * k; g.beginPath(); for (let j = 0; j < 26; j++) { const a = j * 6.283 / 26, q = j % 2 ? 1 : 0.62, ax = px + r * q * Math.cos(a), ay = py + r * q * Math.sin(a) + 70 * u * u; g.moveTo(ax + 5, ay); g.arc(px + r * q * Math.cos(a), py + r * q * Math.sin(a) + 70 * u * u, (j % 2 ? 6 : 5) * (1 - 0.6 * u), 0, 6.283); } g.fill();
      if (wonBoom <= i) { wonBoom = i + 1; sound(i % 2 ? 'item' : 'blast'); } }
    g.globalAlpha = 1; return;
  }
  for (let i = 0; i < 44; i++) { const s = i * 0.618 % 1, u = (t * (0.3 + 0.16 * s) + i * 0.37) % 1, px = -L + wrap(i * 97 + 46 * Math.sin(clock * 2 + i) - t * 70, W), py = -20 + (H + 40) * u; if (t < u * 1.2) continue; g.save(); g.globalAlpha = k; g.translate(px, py); g.rotate(clock * (2 + 3 * s) + i); g.scale(1, Math.cos(clock * (5 + 4 * s) + i)); if (i % 9 === 0) mid('energy_icon_3', 0, 0, 1.1); else { g.fillStyle = CONFETTI[i % 6]; g.fillRect(-8, -5, 16, 10); } g.restore(); }
  const e = Math.min(1, t / 0.45), pop = 1 + 0.35 * Math.sin(e * Math.PI) - (1 - e); if (t < D - 0.3) for (let i = 0; i < 6; i++) { const a = clock * 2.4 + i * 1.047; shotArt(trophy, cx + 122 * Math.cos(a), cy + 78 * Math.sin(a), 0.42 * pop, clock * 5 + i, k, 0); }      // ไม้เท้าของบอสหมุนล้อมคุกกี้เป็นถ้วยรางวัล
  g.globalAlpha = 1;
}
let rayArt; const RAYS = () => rayArt ||= paintOnce(640, 640, c => {      // แสงแฉกวาดเก็บไว้ครั้งเดียว แล้วหมุนทั้งภาพ
  const r = c.createRadialGradient(320, 320, 30, 320, 320, 320); r.addColorStop(0, 'rgba(255,232,150,.9)'); r.addColorStop(1, 'rgba(255,200,90,0)'); c.fillStyle = r; c.translate(320, 320);
  for (let i = 0; i < 14; i++) { c.rotate(6.283 / 14); c.globalAlpha = i % 2 ? 0.3 : 0.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(-23, -320); c.lineTo(23, -320); c.fill(); }
});
// ตัวหนังสือเยลลี่: วาดเยลลี่ขนาดเท่าในด่านลงภาพเดียวต่อตัวอักษร เก็บไว้ใช้ซ้ำ บนจอจึงวาดแค่ตัวละครั้ง  ทยอยเตรียมทีละตัวตั้งแต่ยังอยู่นอกจอ
let glyphAt = -9; const glyphs = {}, JELLY = ['jelly_30', 'jelly_40', 'jelly_10'], BEAD = 34;
function glyph(o) {
  const dots = dotsOf(o.w).filter(d => d.c === o.n), low = Math.min(...dots.map(d => d.y)), k = Math.min(1.5, ratio), wide = o.right - o.left + BEAD * 2, tall = o.high - low + BEAD * 2;
  const art = paintOnce(Math.ceil(wide * k), Math.ceil(tall * k), c => { c.imageSmoothingQuality = 'high'; for (const d of dots.sort((a, b) => b.y - a.y)) { const [sx, sy, w, h, , , , , page] = ATLAS[JELLY[o.n % 3]]; c.drawImage(sheets[page], sx, sy, w, h, (d.x - o.left + BEAD - w / 2) * k, (o.high - d.y + BEAD - h / 2) * k, w * k, h * k); } });
  return { art, k, wide, tall, high: o.high };
}
function drawWords(cam) {
  for (const o of sim.words) {
    const key = o.w + o.n, x = o.x - cam; let a = glyphs[key]; if (!a) { if (clock - glyphAt < 0.12 && x - 250 > W) continue; glyphAt = clock; a = glyphs[key] = glyph(o); }
    if (o.hit || x < -L - 400 || x > W + 400) continue;
    if (!o.ate) { stamp(a.art, x, GROUND - GIFT.low - a.high - BEAD + a.tall / 2, 1 / a.k); continue; }
    for (const d of o.rows ??= [...o.dots].sort((p, q) => q.y - p.y)) if (!d.got) mid(JELLY[o.n % 3], o.from + d.x - cam, GROUND - GIFT.low - d.y);      // ตัวที่กำลังเก็บ วาดเฉพาะเม็ดที่เหลือ
  } g.globalAlpha = 1;
}
let robbed = null, later = [];                                              // เสียงกับแรงสั่นที่ต้องรอของตกถึงพื้น
function brewing(f, x, y) {                                   // บอสดื่มขวดเลือด: หัวใจไหลเข้าตัว
  if (!f.brew) return; const u = 1 - f.brew / BRAVE.brew; g.globalAlpha = 0.5; stamp(GLOW, x, y - 120, 2.8); g.globalAlpha = 1; mid(cycle(LOOK.N, 0.1), x - 70, y - 215 + 6 * Math.sin(clock * 9), 1.2);
  for (let i = 0; i < 9; i++) { const v = (clock * 1.3 + i / 9) % 1, a = i * 2.4; g.globalAlpha = Math.sin(v * 3.14); mid('energy_icon_3', x + 190 * (1 - v) * Math.cos(a), y - 120 + 150 * (1 - v) * Math.sin(a), 1.3); } g.globalAlpha = 1;
}
let lives = [];
function drawRival(cam, between) {                            // คุกกี้ผู้กล้าหาญตัวใหญ่ที่วิ่งมาท้า มีแสงแดงรอบตัว
  const v = sim.rival; if (!v) return; const a = MOVES.ch01, x = v.px + (v.x - v.px) * between - cam, y = GROUND - (v.py + (v.y - v.py) * between), k = 1.6; if (x > W + 200) return;
  g.globalAlpha = 0.5 + 0.12 * Math.sin(clock * 6); stamp(FIREBALL, x, y - 95, 1.9); g.globalAlpha = 1;
  const p = v.under || v.slide ? a.slide : !v.grounded ? (v.vy > 0 ? a.jump : a.fall) : a.fast; pic(cycle(p[0], p[1] * 2.4), x, y, k);
  if (!v.under) mid('tutorial_item_arrow', x, y - 262 + 9 * Math.sin(clock * 7), 1.35);
}
function drawLives(cam, y) {                                  // เลือดบอสไหลเป็นสายเข้าตัวคุกกี้ ถึงแล้ววิ่งต่อไปที่เกจ
  lives = lives.filter(l => { if (clock - l.t < 0.62) return true; hearts.push({ x: COOKIE_X, y: GROUND - y - 70, t: clock }); refillAt = clock; effect(seq('ov_game_eff_pi_', 2), 0.08, null, { k: 1.5 }); sound('energy'); return false; });
  for (const l of lives) for (let i = 4; i >= 0; i--) {
    const u = Math.max(0, clock - l.t - i * 0.028) / 0.62, e = u * u * (3 - 2 * u), x = COOKIE_X + l.dx * (1 - e), py = GROUND - 110 + (45 - y) * e - (110 + 26 * (l.n % 3)) * Math.sin(u * Math.PI) * (l.n % 2 ? 1 : 0.55);
    g.globalAlpha = (i ? 0.38 - i * 0.07 : 1) * Math.min(1, u * 8); if (!i) { stamp(FIREBALL, x, py, 0.42); } mid('energy_icon_3', x, py, (i ? 1.5 - i * 0.18 : 1.9)); }
  g.globalAlpha = 1;
}
const paintOnce = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return c; };
// ---------- โหมดสู้บอส: ของที่ขว้าง ลำแสง ประตูเลือกพลัง ป้ายชื่อ และเกจพิฆาต
const halo = (a, b) => paintOnce(160, 160, c => { const r = c.createRadialGradient(80, 80, 0, 80, 80, 80); r.addColorStop(0, `rgba(${a},.95)`); r.addColorStop(0.4, `rgba(${b},.5)`); r.addColorStop(1, `rgba(${b},0)`); c.fillStyle = r; c.fillRect(0, 0, 160, 160); });
const HALO = { cane: FIREBALL, ball: FIREBALL, fire: FIREBALL, star: halo('225,240,255', '80,140,255'), bone: halo('235,255,190', '110,210,60'), orb: halo('235,255,255', '50,200,255'), bat: halo('255,210,235', '200,20,90') };
const ink = (c, w, fill, line = '#3a1a10') => { c.lineJoin = c.lineCap = 'round'; c.strokeStyle = line; c.lineWidth = w; c.stroke(); c.fillStyle = fill; c.fill(); };
const SHOTS = {
  ball: paintOnce(130, 130, c => { c.beginPath(); c.arc(65, 65, 50, 0, 6.283); ink(c, 10, '#39343f', '#120d14'); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(46, 42, 11, 17, 0.8, 0, 6.283); c.fill(); c.strokeStyle = '#e8372c'; c.lineWidth = 9; c.beginPath(); c.moveTo(48, 66); c.lineTo(84, 98); c.moveTo(84, 66); c.lineTo(48, 98); c.stroke(); }),
  star: paintOnce(140, 140, c => { c.translate(70, 70); c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 22 : 62; c.lineTo(r * Math.cos(a), r * Math.sin(a)); } c.closePath(); ink(c, 9, '#cfdcf0', '#172243'); c.fillStyle = '#8ea4c8'; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(0, 0); c.lineTo(58, 0); c.lineTo(16, 16); c.fill(); } c.beginPath(); c.arc(0, 0, 10, 0, 6.283); ink(c, 6, '#e8372c', '#172243'); }),
  bone: paintOnce(170, 80, c => { const path = () => { c.beginPath(); c.moveTo(38, 30); c.lineTo(132, 30); c.arc(140, 24, 15, 2.6, 0.9); c.arc(140, 54, 15, -0.9, 3.6); c.lineTo(38, 50); c.arc(30, 54, 15, -0.5, 4.1); c.arc(30, 24, 15, 2.2, 0.5); c.closePath(); }; path(); ink(c, 11, '#fff7e6', '#4a2a14'); }),
  orb: paintOnce(150, 130, c => { c.beginPath(); c.moveTo(34, 65); c.lineTo(8, 38); c.lineTo(10, 92); c.closePath(); ink(c, 8, '#35c6f2', '#123a63'); c.beginPath(); c.moveTo(116, 65); c.lineTo(142, 38); c.lineTo(140, 92); c.closePath(); ink(c, 8, '#35c6f2', '#123a63'); c.beginPath(); c.arc(75, 65, 44, 0, 6.283); ink(c, 9, '#4fd2ff', '#123a63'); c.save(); c.clip(); c.strokeStyle = '#ffe14d'; c.lineWidth = 13; for (let i = -1; i < 3; i++) { c.beginPath(); c.moveTo(20 + i * 32, 118); c.lineTo(70 + i * 32, 12); c.stroke(); } c.restore(); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.ellipse(58, 44, 8, 13, 0.7, 0, 6.283); c.fill(); }),
  fire: paintOnce(90, 170, c => { const path = () => { c.beginPath(); c.moveTo(45, 156); c.lineTo(45, 66); c.moveTo(18, 22); c.lineTo(18, 48); c.quadraticCurveTo(20, 68, 45, 68); c.quadraticCurveTo(70, 68, 72, 48); c.lineTo(72, 22); }; c.lineCap = 'round'; c.strokeStyle = '#2b0505'; c.lineWidth = 27; path(); c.stroke(); c.strokeStyle = '#ff5a1f'; c.lineWidth = 16; path(); c.stroke(); c.strokeStyle = '#ffd24a'; c.lineWidth = 6; path(); c.stroke(); }),
};
function shotArt(kind, x, y, k, turn, alpha = 1, glow = 0.8) {
  if (glow) { g.globalAlpha = glow; stamp(HALO[kind], x, y, kind === 'star' || kind === 'bone' || kind === 'orb' || kind === 'bat' ? 1.7 * k : 1.4 * k); } g.globalAlpha = alpha;
  if (kind === 'bat') { mid(cycle(BATS, 0.06), x, y, 1.5 * k); g.globalAlpha = 1; return; }
  g.save(); g.translate(x, y); g.rotate(turn); stamp(kind === 'cane' ? CANE : SHOTS[kind], 0, 0, k); g.restore(); g.globalAlpha = 1;
}
const BATS = art('ch35_', '92-94 96-98', 4), RING = seq('boss_ring_', 8, 1); let trophy = 'cane', banner = null, finAt = -9, dodgeAt = -9, stepAt = -9;
const labels = {}, label = (s, px, fill = '#fff', line = '#4a1d0c') => labels[s + px + fill] ||= (() => {      // ข้อความไทยเก็บเป็นภาพ คมตามจอ วาดซ้ำได้ไม่เปลือง
  const k = 2, font = `700 ${px * k}px "Leelawadee UI","Sukhumvit Set","Noto Sans Thai",Tahoma,sans-serif`, probe = paintOnce(1, 1, () => {}).getContext('2d'); probe.font = font; const w = Math.ceil(probe.measureText(s).width / k) + px, h = Math.ceil(px * 2.1);
  return { w, h, k, art: paintOnce(w * k, h * k, c => { c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = line; c.lineWidth = px * 0.3 * k; c.strokeText(s, w * k / 2, h * k * 0.55); c.fillStyle = fill; c.fillText(s, w * k / 2, h * k * 0.55); }) };
})();
const say = (s, x, y, px, k = 1, fill, line) => { const a = label(s, px, fill, line); stamp(a.art, x, y, k / a.k); };
const warnAt = s => { if (sim.mighty) return; g.globalAlpha = 1; say(s, COOKIE_X + 190, GROUND - 215, 34, 1 + 0.06 * Math.sin(clock * 12), '#ffe14d', '#7a1208'); };      // บอกท่าหลบข้างหัวคุกกี้
const PERK = { power: ['โจมตีแรงขึ้น', () => cycle(BOMB, 0.1), 0.95], guard: ['โล่กันชน +2', () => 'item01_shield_0', 0.8], friend: ['เพื่อนมาช่วยถี่ขึ้น', () => 'ch37_0032', 0.55], rich: ['คะแนนบอสเพิ่ม', () => 'jelly_big_1', 0.62], need: ['พิฆาตเต็มไวขึ้น', () => 'item12_full_0', 0.8], heart: ['เลือดเต็มหลอด', () => 'item09_bigenergy_0', 0.8] };
function drawGate(cam) {                                      // สามชั้นให้เลือก วิ่งผ่านชั้นไหนได้ชั้นนั้น
  const q = sim.gate; if (!q) return; const x = q.x - cam; if (x < -L - 300 || x > W + 300) return; const t = q.got < 0 ? 0 : sim.time - q.t;
  q.list.forEach((o, i) => {
    const mine = i === q.got, y = GROUND - o.y - (q.got < 0 ? 5 * Math.sin(clock * 3 + i * 2) : 0), k = mine ? 1 + 0.5 * Math.min(1, t / 0.25) : 1, a = q.got < 0 ? 1 : mine ? Math.max(0, 1 - Math.max(0, t - 0.35) / 0.3) : Math.max(0, 1 - t / 0.2); if (a <= 0) return;
    g.globalAlpha = 0.75 * a; stamp(GOLD, x, y, 1.35 * k); g.globalAlpha = a; g.beginPath(); g.arc(x, y, 50 * k, 0, 6.283); g.fillStyle = '#fff6e2'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#b8641f'; g.stroke();
    const [name, icon, size] = PERK[o.k], [sx, sy, w0, h0, , , , , page] = ATLAS[icon()], z = size * k; g.drawImage(sheets[page], sx, sy, w0, h0, x - w0 * z / 2, y - h0 * z / 2, w0 * z, h0 * z); if (q.got < 0 || mine) { const w = label(name, 25); stamp(w.art, x + 62 + w.w / 2, y, 1 / w.k); }
  }); g.globalAlpha = 1;
}
function drawBeam(f, x, y) {                                  // เส้นเตือนหนาขึ้นเรื่อย ๆ พร้อมไอคอนบอกท่าหลบ แล้วลำแสงกวาดทั้งแถว
  const b = f.beam; if (!b) return; const low = b.kind === 'low', on = RAID[b.kind], u = Math.min(1, b.t / RAID.warn), at = b.t - RAID.warn, py = GROUND - (low ? 34 : 128), from = x - 60, h = low ? 58 : 74, fire = f.def.shot === 'fire', tone = fire ? ['#fff3c0', '#ffa02e', '#e2321a'] : ['#ffffff', '#7be6ff', '#2a7de0'];
  g.globalAlpha = 0.9; stamp(HALO[f.def.shot], from, py, at < 0 ? 0.3 + 0.7 * u : Math.max(0, 1 - Math.max(0, at - on) * 5)); 
  if (at < 0) {
    g.globalAlpha = 0.3 + 0.25 * u; g.fillStyle = tone[2]; g.fillRect(-L, py - h / 2, from + L, h); g.globalAlpha = 0.85; g.fillStyle = tone[1]; g.fillRect(-L, py - 1.5 - 2 * u, from + L, 3 + 4 * u);
    for (let i = 0; i < 7; i++) { const v = (clock * 1.8 + i / 7) % 1, a = i * 2.4; g.globalAlpha = v; mid('ov_game_eff_' + (fire ? 'or_' : 'wh_') + i % 2, from + 150 * (1 - v) * Math.cos(a), py + 130 * (1 - v) * Math.sin(a), 0.5 + 0.6 * v); }
    warnAt(low ? 'กระโดด!' : 'สไลด์!');
  } else if (at < on + 0.12) {
    const k = Math.min(1, at / 0.05) * Math.min(1, (on + 0.12 - at) / 0.12), wob = 5 * Math.sin(clock * 50); g.globalAlpha = Math.min(1, k);
    for (const [n, w] of [[2, 1.25], [1, 0.85], [0, 0.42]]) { const e = h * w * (0.6 + 0.4 * k) + wob * (2 - n) * 0.5; g.fillStyle = tone[n]; g.beginPath(); g.roundRect(-L - 60, py - e / 2, from + L + 60, e, e / 2); g.fill(); }
    if (!fire) { g.strokeStyle = '#eaffff'; g.lineWidth = 4; g.beginPath(); for (let i = 0; i <= 16; i++) g.lineTo(from - i * (from + L) / 16, py + (i % 2 ? 1 : -1) * (h * 0.55 + 8 * Math.sin(clock * 60 + i * 2))); g.stroke(); }
    else for (let i = 0; i < 9; i++) stamp(FIREBALL, from - ((i / 9 + clock * 2.4) % 1) * (from + L), py + 14 * Math.sin(i * 2 + clock * 20), 0.42);
  } g.globalAlpha = 1;
}
function raidHud() {                                          // เกจพิฆาต: หลบได้หนึ่งครั้งติดหนึ่งดวง  ข้าง ๆ คือโล่ที่เหลือ
  const need = sim.perks.need, y = 156, x0 = 84, full = soft(Math.max(0, 1 - (clock - finAt) / 0.8)); const w = label('พิฆาต', 21); stamp(w.art, x0 - 26, y, 1 / w.k);
  for (let i = 0; i < need; i++) { const on = i < sim.focus || full > 0, pop = i === sim.focus - 1 ? 0.5 * Math.max(0, 1 - (clock - dodgeAt) / 0.3) : 0.4 * full, x = x0 + 34 + i * 31; if (on) { g.globalAlpha = 0.7; stamp(GOLD, x, y, 0.42 + pop); g.globalAlpha = 1; } g.beginPath(); g.arc(x, y, 11 * (1 + pop), 0, 6.283); g.fillStyle = on ? '#ffd23f' : '#5a3a22'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#4a1d0c'; g.stroke(); }
  if (sim.perks.guard) { const x = x0 + 34 + need * 31 + 22; mid('item01_shield_0', x, y, 0.5); text(String(sim.perks.guard), x + 24, y, 'y', 0.9); }
}
function drawBanner() {                                       // ป้ายกลางจอตอนบอสมา ลุกขึ้น หรือใช้ท่าพิฆาต
  const b = banner; if (!b) return; const t = clock - b.t, D = b.life; if (t > D) { banner = null; return; } const k = soft(Math.min(1, t / 0.22)) * soft(Math.min(1, (D - t) / 0.25)), cx = (W - L - R) / 2, y = 235;
  g.globalAlpha = 0.62 * k; g.fillStyle = '#1c0a06'; g.beginPath(); g.moveTo(-L, y - 48 * k); g.lineTo(W - L, y - 58 * k); g.lineTo(W - L, y + 58 * k); g.lineTo(-L, y + 48 * k); g.fill(); g.globalAlpha = k;
  const slide = 260 * (1 - soft(Math.min(1, t / 0.3))); if (b.small) say(b.small, cx - slide, y - 32, 23, 1, '#ffd98a'); say(b.big, cx + slide, y + (b.small ? 13 : 0), 44, 1, b.tone || '#fff'); g.globalAlpha = 1;
}
function drawBoss(cam, between) {
  later = later.filter(q => { if (clock < q.t) return true; q.f(); return false; });
  for (const m of sim.allies) {                              // เพื่อนที่มาช่วยสู้ กระโดดปล่อยพลัง
    const a = MOVES[m.id], x = m.px + (m.x - m.px) * between - cam, y = GROUND - (m.py + (m.y - m.py) * between), t = sim.time - m.cast, cast = t < 0.45;
    if (cast) { g.globalAlpha = 0.7 * (1 - t / 0.45); stamp(GLOW, x, y - 60, 1.7); g.globalAlpha = 1; }
    const p = cast ? m.id === 'ch33' ? a.lance.all : m.id === 'ch28' ? a.toss : m.id === 'ch530' ? a.cast.run : a.jump : !m.grounded ? (m.vy > 0 ? a.jump : a.fall) : m.slide ? a.slide : a.run;
    pic(cycle(p[0], p[1]), x, y - (cast ? 46 * Math.sin(t / 0.45 * Math.PI) : 0));
  }
  // บอสใช้ท่าใหญ่ (ลำแสง พุ่งชน ร่ายเป็นชุด): ฉากและของทุกอย่างเฟดมืดลง เหลือบอส อันตราย และคุกกี้ที่สว่าง
  if (gloom > 0.01) { g.globalAlpha = 0.62 * gloom; g.fillStyle = '#07030d'; g.fillRect(-L - 20, -20, W + 40, H + 40); g.globalAlpha = 1; }
  const f = sim.foe; if (f) {
    const a = MOVES[f.def.id], x = f.px + (f.x - f.px) * between - cam, y = GROUND - (f.py + (f.y - f.py) * between), hit = sim.time - f.hurt, angry = f.mood === 'fight' && f.hp < f.max / 2, down = f.mood === 'down';
    const lunge = f.charge && f.charge.home === undefined, p = f.mood === 'rise' ? (f.t < 1.25 ? a.tired : a.jump) : f.stun ? a.hurt : f.beam ? (f.beam.t > RAID.warn && f.beam.t < RAID.warn + RAID[f.beam.kind] ? a.fire : a.shine) || a.jump : lunge ? a.slide : f.charge ? a.roll : f.float ? (f.wind ? a.jump : a.roll) : down ? (f.y > 0 ? a.hurt : a.tired) : f.mood === 'flee' ? a.fast : f.brew ? a.tired && a.jump : f.wind ? f.move === 'slam' || f.move === 'pound' ? a.slide : a.jump : f.mood === 'enter' && f.dash && f.back < 1 && !f.y ? a.fast : f.y > 0 ? (f.vy > 0 ? a.jump : a.fall) : hit < 0.16 ? a.hurt : angry ? a.fast : a.run;
    const name = down && !f.y ? once(p, f.t - 0.6) : f.mood === 'rise' && f.t < 1.25 ? once(p, f.t * 1.4) : cycle(p[0], p[1]), k = (f.dash ? 1.6 + 0.5 * soft(Math.min(1, f.t / 1.1)) : 2.1) + 0.05 * f.tier - (f.beam && f.def.id === 'ch23' ? 0.45 : 0), turn = 1 - 2 * soft(f.back), face = f.mood === 'flee' ? 1 : Math.sign(turn || 1) * Math.max(0.15, Math.abs(turn)), sq = f.wind ? 0.05 * Math.sin(clock * 50) : 0;
    bossAura(f, x, y, true); caneRing(f, x, y, true);
    if (angry) { g.globalAlpha = 0.32 + 0.1 * Math.sin(clock * 7); stamp(FIREBALL, x, y - 120, 2); g.globalAlpha = 1; }
    if (f.beam && f.def.id === 'ch25') { g.globalAlpha = 0.8; g.save(); g.translate(x, y - 130); g.rotate(clock); mid(RING[Math.min(7, Math.floor(f.beam.t / 0.08))], 0, 0, 2.6); g.restore(); g.globalAlpha = 1; }
    if (f.mood === 'rise') { g.globalAlpha = 0.4 + 0.5 * f.t / RAID.rise; stamp(HALO.bone, x, y - 60, 1.5 + 1.6 * f.t); g.globalAlpha = 1; }
    if (f.charge) for (let i = 3; i > 0; i--) { g.globalAlpha = 0.3 * (1 - i / 4); g.save(); g.translate(x + i * (lunge ? 46 : -30), y); g.scale(face, 1); pic(name, 0, 0, k); g.restore(); } g.globalAlpha = 1;
    g.save(); g.translate(x + (hit < 0.16 ? 8 * Math.sin(clock * 80) : 0) + 46 * Math.max(0, 1 - (clock - critAt) / 0.25) ** 2, y); g.scale(face, 1 + sq); pic(name, 0, 0, k);
    if (hit < 0.2 && !down) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.4 * (1 - hit / 0.2); pic(name, 0, 0, k); } g.restore(); g.globalAlpha = 1; caneRing(f, x, y, false); bossAura(f, x, y, false); brewing(f, x, y); drawBeam(f, x, y);
    if (f.stun) for (let i = 0; i < 4; i++) { const q = clock * 5 + i * 1.571; mid('ov_game_eff_ye_' + i % 2, x + 74 * Math.cos(q), y - 262 + 17 * Math.sin(q), 1.25); }      // ดาววนหัว = บอสมึน ตีแรงขึ้น
    if (lunge && x > COOKIE_X) warnAt('กระโดด!');
  }
  for (const c of sim.canes) {                               // ไม้เท้าลูกกวาดหมุนติดไฟ มีเงาไล่หลังเป็นหาง
    const age = sim.time - c.born, x = c.px + (c.x - c.px) * between - cam, drop = soft(Math.min(1, age / 0.25)), y = GROUND - (c.from + (c.y - c.from) * drop), k = (c.kind === 'big' ? 1.02 : 0.72) * (0.5 + 0.5 * drop) * (c.shot === 'ball' ? 0.9 : 1), turn = -age * 13, side = c.back ? -1 : 1, HOT = HALO[c.shot];
    if (c.back && x < 60) { warnAt('กระโดด!'); }      // กระดูกวกมาจากข้างหลัง เตือนที่ขอบซ้าย
    for (let i = 5; i > 0; i--) { const n = Math.min(1, age / 0.3) * (1 - i / 6); g.globalAlpha = 0.5 * n; stamp(HOT, x + side * i * 34 * k / 0.72, y + 5 * Math.sin(clock * 20 + i), (0.95 - i * 0.1) * k); }
    for (let i = 3; i > 0; i--) { g.globalAlpha = 0.3 * (1 - i / 4); shotArt(c.shot, x + side * i * 26, y, k, turn + i * 0.55, 0.3 * (1 - i / 4), 0); }
    g.globalAlpha = 0.85; stamp(HOT, x, y, (HOT === FIREBALL ? 1.05 : 1.45) * k); shotArt(c.shot, x, y, k, turn, 1, 0);
    if (c.kind === 'big') for (let i = 0; i < 3; i++) { const u = (clock * 3 + i / 3) % 1; g.globalAlpha = 1 - u; mid('ov_game_eff_or_' + i % 2, x + 40 + 110 * u, GROUND - 10 - 60 * Math.sin(u * 3.1), 1.1); } g.globalAlpha = 1;
  }
  if (sim.tosses.length) SHOT ||= shots();
  for (const b of sim.tosses) { if (b.t < 0) continue;
    const x = b.px + (b.x - b.px) * between - cam, y = GROUND - (b.py + (b.y - b.py) * between);
    if (b.kind === 'bomb' || b.kind === 'ch28') { bossBomb(x, y, sim.raid ? 0.9 : 1.1, sim.raid ? GOLD : FIREBALL); continue; }
    g.globalAlpha = 0.8; stamp(GLOW, x, y, 0.9); g.globalAlpha = 1; if (b.kind === 'cane') { g.save(); g.translate(x, y); g.rotate(clock * 14); stamp(CANE, 0, 0, 0.62); g.restore(); continue; } if (b.kind === 'ch33') { stamp(LEAF, x, y, 0.6); continue; }
    g.save(); g.translate(x, y); if (b.kind !== 'ch37') g.rotate(clock * 9); mid(cycle(SHOT[b.kind], 0.08), 0, 0, 1.4); g.restore();
  }
}
// เลขดาเมจ: เด้งออกจากตัวบอสแล้วตกลง ลอยอยู่กับบอสไม่ไหลไปกับพื้น  ติดคริ = ตัวใหญ่สีแดง มีคำกำกับและแสงแตก  แรงเล็ก ๆ รวมเป็นเลขเดียวทุก 0.35 วิ
let hurts = [], dribble = 0, dribbleAt = -9, critAt = -9, hurtN = 0;
const DMG = 100, dmg = n => Math.max(1, Math.round(n * DMG)).toLocaleString('en');
function wound(ev) {
  const x = ev.x - sim.x + COOKIE_X, y = GROUND - ev.y;
  if (ev.small) { dribble += ev.hit; if (clock - dribbleAt < 0.35) return; dribbleAt = clock; hurts.push({ s: dmg(dribble), x: x - 40, y: y - 40, dx: -30, k: 0.55, t: clock, life: 0.6 }); dribble = 0; return; }
  const i = hurtN++; hurts.push({ s: dmg(ev.hit), x: x + [-60, 35, -15, 70][i % 4], y: y - [40, 85, 120, 60][i % 4], dx: [-70, 60, -30, 85][i % 4], k: ev.crit ? 1.35 : 0.85, crit: ev.crit, t: clock, life: ev.crit ? 1 : 0.75 });
  if (ev.crit) { critAt = clock; shake = Math.max(shake, 7); sound('blast'); } if (hurts.length > 14) hurts.shift();
}
function drawHurts() {
  hurts = hurts.filter(h => clock - h.t < h.life);
  for (const pass of [false, true]) for (const h of hurts) if (!!h.crit === pass) {
    const t = clock - h.t, u = t / h.life, x = Math.min(W - L - R - 90, h.x + h.dx * u), y = Math.max(h.crit ? 245 : 200, h.y - (h.crit ? 120 : 95) * Math.sin(Math.min(1, u * 1.25) * 2.2)), k = h.k * (t < 0.1 ? 0.5 + 9 * t : 1 + 0.4 * Math.max(0, 1 - (t - 0.1) / 0.12)), a = Math.min(1, (1 - u) / 0.3);
    if (h.crit) {
      if (t < 0.3) { const q = t / 0.3; g.globalAlpha = 0.8 * (1 - q); stamp(GOLD, h.x, h.y, 1.4 + 1.6 * q); for (let i = 0; i < 8; i++) { const r = i * 0.785 + h.t, d = 40 + 130 * q; mid('ov_game_eff_ye_' + i % 2, h.x + d * Math.cos(r), h.y + d * Math.sin(r), 1.3 * (1 - q * 0.5)); } }
      g.globalAlpha = a; say('คริติคอล!', x, y - 46 * k, 27, Math.min(1.25, k / h.k), '#fff3a0', '#a3140c');
    }
    g.globalAlpha = a; if (h.crit) { text(h.s, x, y, 'y', k, 0.5, 0.55 * a); } else text(h.s, x, y, 'n', k, 0.5);
  } g.globalAlpha = 1;
}
let bossShown = 1, stungAt = -9;
let stripe; const foeStripe = () => stripe ||= (() => { const [sx, sy, w, h, , , , , page] = ATLAS.energy_gage_0; return paintOnce(w, h, c => { c.drawImage(sheets[page], sx, sy, w, h, 0, 0, w, h); c.globalCompositeOperation = 'multiply'; c.fillStyle = '#ff6a5e'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'destination-in'; c.drawImage(sheets[page], sx, sy, w, h, 0, 0, w, h); }); })();
function bossBar() {                                          // เกจเลือดบอส กลางจอใต้แถวเหรียญ มีหน้าบอสกำกับ
  const f = sim.foe; if (f.mood === 'flee') return; const u = f.hp / f.max, in_ = f.mood === 'enter' ? soft(Math.min(1, f.t / 0.8)) : f.mood === 'down' ? Math.max(0, 1 - Math.max(0, f.t - 0.8) / 0.5) : 1; if (in_ <= 0) return;
  // ใช้ชิ้นส่วนเดียวกับหลอดพลังของคุกกี้ กลับด้านให้ไอคอนอยู่ขวา ลายทางย้อมแดงให้แยกออกว่าเป็นของบอส
  const jolt = Math.max(0, 1 - (clock - critAt) / 0.3), w = 340, h = GAUGE.h, x = W - L - R - w - 74 + 7 * jolt * Math.sin(clock * 70), y = 107, now = w * Math.max(0, u), late = w * Math.max(u, bossShown), cx = x + w + 27, cy = y + h / 2, [fx0, fy0] = { ch25: [0, 20], ch07: [-14, 14] }[f.def.id] || [0, 0];
  g.globalAlpha = in_; g.save(); g.translate(x + w, 0); g.scale(-1, 1);
  slice('energy_gage_back_0', 0, y, w); pic('energy_gage_back_1', w + 5, y + 34);
  if (late > now + 1) { g.fillStyle = '#fff1c9'; g.fillRect(now, y + 3, late - now, h - 6); }      // ส่วนที่เพิ่งโดนตี ค้างสีอ่อนแล้วไหลตาม
  if (now > 1) { const c = foeStripe(), n = Math.min(now, c.width), [, , , , ox, oy] = ATLAS.energy_gage_0; g.drawImage(c, 0, 0, n, c.height, ox, y + oy, n, c.height); }
  if (now > 6) mid(cycle(['energy_gage_bar_0', 'energy_gage_bar_1'], 0.1), now - 4, cy); g.restore();
  text(Math.ceil(Math.max(0, f.mood === 'down' ? 0 : f.max * bossShown > f.hp ? f.max * bossShown : f.hp) * DMG).toLocaleString('en'), x + w / 2 - 8, cy, 'n', 0.58, 0.5); g.globalAlpha = in_;
  g.save(); g.translate(cx, 0); g.scale(-1, 1); pic('gage_back', 0, cy + 29); g.restore(); g.save(); g.beginPath(); g.arc(cx, cy, 23, 0, 6.283); g.fillStyle = '#ffe9bd'; g.fill(); g.clip(); g.translate(cx, cy); g.scale(-1, 1); pic(MOVES[f.def.id].run[0][0], fx0, 68 - fy0, 0.68); g.restore();
  if (sim.raid) { const n = label((n => `${n > BOSSES.length ? `รอบ ${Math.ceil(n / BOSSES.length)} · ` : ''}บอสตัวที่ ${n}  ${f.def.name}`)(sim.beaten + (f.mood === 'down' ? 0 : 1)), 21); stamp(n.art, x + w - n.w / 2 - 12, y + h + 16, 1 / n.k); } g.globalAlpha = 1;
}
function drawMates(cam, between) {
  const r = sim.rest;
  if (r) pic(once(MOVES[r.id].tired, sim.time - r.t), r.x - cam, GROUND - r.y);
  for (const m of sim.pack.length ? sim.pack : sim.mate ? [sim.mate] : []) {
    if (m.x - cam > W + 200 || m.px === undefined) continue;
    const a = MOVES[m.id], loop = p => cycle(p[0], p[1], clock + (m.i || 0) * 0.13), x = m.px + (m.x - m.px) * between - cam, y = GROUND - (m.py + (m.y - m.py) * between);
    pic(loop(!m.grounded ? (m.vy > 0 ? a.jump : a.fall) : m.slide ? a.slide : m.gone || m.pass || m.way === 'tease' && m.back || m.behind && m.age > 1.8 ? a.fast : a.run), x, y);
    if (!m.gone && !m.behind && m.way !== 'tease') mid('tutorial_item_arrow', x, y - 168 + 7 * Math.sin(clock * 7));
  }
}

// ---------- ภาพของไอเทมและความสามารถรอบตัวคุกกี้
const SPEED_GLOW = art('ch529_effect_', '6-17'), DUST = art('ch529_effect_', '67-70'), MAGNET = seq('effect05_magnet_', 6);
// จรวดดอกไม้ไฟ: วิ่งตามหลังเชอร์รี่ ตัวเรืองแสง = พร้อมช่วย ตอนช่วยจะยืดตัวพาบิน
const PET = { idle: art('pet36_', '1-4', 4), ready: art('pet36_', '5-8', 4), light: art('pet36_', '39-42', 4), fly: art('pet36_', '43-46', 4), warm: art('pet36_', '27-30', 4), hot: art('pet36_', '33-35', 4) }, BOMB = seq('ch28_jelly_', 4);
// เพ็ทบินไปกลางจอตอนดูดแม่เหล็ก และบินไปวางไอเทมข้างหน้าแล้วกลับ เหมือนในเกม
const soft = u => u * u * (3 - 2 * u);
// ระหว่างโชว์ หิ่งห้อยของเราบินไปอยู่กลางวง ตัวใหญ่ขึ้น หมุนวนเบา ๆ แล้วกลับมาพร้อมฝูง  starring = อยู่กลางวงแค่ไหน 0-1
function petHalo(x, y, k) {                                  // รัศมีกับวงแหวนแสงรอบตัวเอกของวง
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55 * k; stamp(GLOW, x, y, 2.6 + 0.25 * Math.sin(clock * 6));
  for (let i = 0; i < 10; i++) { const a = clock * 2.2 + i * 0.6283; g.globalAlpha = k * (0.55 + 0.45 * Math.sin(clock * 6 + i * 1.9)); stamp(GLOW, x + 104 * Math.cos(a), y + 72 * Math.sin(a), 0.2); }
  g.globalCompositeOperation = 'source-over'; g.lineWidth = 3; g.strokeStyle = '#eaffc0'; for (const d of [0, 0.5]) { const u = (clock * 0.7 + d) % 1; g.globalAlpha = k * 0.7 * (1 - u); g.beginPath(); g.arc(x, y, 60 + 90 * u, 0, 6.283); g.stroke(); } g.globalAlpha = 1;
}
let starK = 0, starT = 0;                                    // อยู่กลางวงต่อหลังโชว์จบจนเสกไอเทมเสร็จ แล้วค่อยบินกลับ
const starring = () => { const e = sim.errand, on = (sim.troop || e && e.mid && e.t < 0.5) && !sim.sunk && !sim.flying; starK = Math.min(1, Math.max(0, starK + (on ? 1 : -1) * Math.min(0.05, Math.max(0, clock - starT)) / 0.6)); starT = clock; return soft(starK); };
function petAt(px, py) {
  if (sim.took) { const [x, y] = slide(sim.took.t, sim.took.slot, HOME); px += x - HOME[0]; py -= y - HOME[1]; }
  const [far, puff] = roam(null); px += (OUT() - px) * far; py += (GROUND - 235 - py) * far; petK = puff;
  const s = starring(); if (s) { px += (W / 2 - L + 60 + 26 * Math.sin(clock * 2.6) - px) * s; py += (245 + 16 * Math.sin(clock * 5.2) - py) * s; }
  const e = sim.errand && !sim.errand.mid ? sim.errand : null, u = soft(sim.sucker ? 0 : sim.lure || (e ? Math.min(1, (e.t < 0.4 ? e.t : 0.8 - e.t) / 0.4) : 0)); if (u <= 0) return [px, py, 0];
  const [tx, ty] = sim.lure ? [COOKIE_X + 360, GROUND - 245 + 5 * Math.sin(clock * 9)] : [COOKIE_X + 560, GROUND - 105]; return [px + (tx - px) * u, py + (ty - py) * u, u];
}
function lureArt(px, py) {                                   // วงแม่เหล็กสีฟ้ารอบเพ็ท และดาวส้มเหลืองลากตามหลัง
  if (!sim.lure || sim.sucker && Math.abs(px - COOKIE_X) < 60) return;
  for (let i = 0; i < 9; i++) { const u = (clock * 1.8 + i / 9) % 1; g.globalAlpha = (1 - u) * sim.lure; mid(`ov_game_eff_${i % 3 ? 'or' : 'ye'}_${i % 2}`, px - 40 - 230 * u, py + 16 * Math.sin(i * 2.4 + clock * 5), 0.8 - 0.35 * u); } g.globalAlpha = 1;
  if (sim.magnet && !(sim.magnet < 0.6 && clock % 0.3 < 0.12)) mid(cycle(MAGNET, 0.08), px, py, 1.25 * sim.lure);
}
// หางแสงของพิทาชิโอ: แถบยาวถึงขอบซ้าย โค้งตามทางที่กระโดดผ่านมา  ต่อภาพหางของเกมทีละคอลัมน์
const comet33 = document.createElement('canvas');
function comb(k) {
  let first = null; for (const q of trail) if (q.hot) first = q.x; if (first === null) return;
  const [sx, sy, sw, sh, , , , , page] = ATLAS[cycle(['ch33_effect1_1', 'ch33_effect1_2'], 0.1)], far = Math.ceil(COOKIE_X + L), c = comet33.getContext('2d'), lo = Math.floor(sw * 0.3), hi = Math.floor(sw * 0.72), top = GROUND - 58 * big;
  if (comet33.width !== far || comet33.height !== H) { comet33.width = far; comet33.height = H; } else c.clearRect(0, 0, far, H);
  for (let d = 0, j = 0; d < far; d += 4) {
    while (j < trail.length - 1 && trail[j].x > trail[0].x - d) j++; const q = trail[j]; if (!q.hot) continue;
    const next = trail[Math.max(0, j - 1)], f = next.x > q.x ? Math.min(1, Math.max(0, (trail[0].x - d - q.x) / (next.x - q.x))) : 0, y = q.y + (next.y - q.y) * f;
    let u = d; if (u > sw - lo) { const n = (u - (sw - lo)) % (2 * (hi - lo)); u = sw - (n < hi - lo ? lo + n : 2 * hi - lo - n); }
    const thin = Math.min(1, (q.x - first + 14) / 150), h = sh * k * big * thin; c.drawImage(sheets[page], sx + Math.min(sw - 4, Math.max(0, sw - u - 4)), sy, 4, sh, far - d - 4, top - y - h / 2, 4, h);
  }
  g.globalAlpha = 0.85; g.drawImage(comet33, COOKIE_X - far - 10, 0); g.globalAlpha = 1;
}
let petDown = false, throwAt = -9, tilt = 0;                                   // tilt = จรวดเชิดหัวตามแรงขึ้นลง
// หิ่งห้อยของพิทาชิโอ: บินตามหลัง ใกล้โยนไอเทมจะสว่างวาบ  ตกหลุมก็ดำลงไปช้อนขึ้นมาแล้วพาบิน
const FLY = { idle: art('pet42_', '1-4', 4), glow: art('pet42_', '5-8', 4), fast: art('pet42_', '9-12', 4), star: art('pet42_', '27-35', 4) };
let blastAt = -9, blastWas = 0;
function firefly(y) {
  const t = sim.time - since, comet = (x, y, k) => midGreen(cycle(['pet42_effect_1', 'pet42_effect_2'], 0.08), x, y, k);
  if (phase === 'rocket') { g.save(); g.translate(COOKIE_X, GROUND - y); g.rotate(tilt); mid(cycle(['ch33_effect1_1', 'ch33_effect1_2'], 0.08), 0, -62, 1.5); comet(-86, 12, 1.5); mid(cycle(FLY.fast, 0.05), 0, 14, 1.25); g.restore(); return; }
  if (phase === 'aim' && sim.modded) { for (let i = 0; i < 10; i++) {       // เวอร์ชันแก้: ละอองแสงไหลเข้าหาปลายหอก
    const u = (t * 2.2 + i / 10) % 1, a = i * 2.4 + t * 2, r = (1 - u) * 130, tip = Math.min(1, t / 0.24), down = Math.max(0, (t - 0.56) / 0.24);
    g.globalAlpha = u * Math.min(1, t / 0.2); mid(`ov_game_eff_ye_${i % 2}`, COOKIE_X + 6 + 100 * down + r * Math.cos(a), GROUND - y - 110 - 100 * tip * (1 - down) + 55 * down + r * Math.sin(a), 0.9 - 0.5 * u);
  } g.globalAlpha = 1; }
  const zoom = sim.blast && phase !== 'lance'; if (sim.blast > blastWas + 0.01) blastAt = clock; blastWas = sim.blast;      // ไอเทมพุ่งใช้แสงชุดเดียวกับสกิล
  comb(sim.dash || zoom && sim.modded ? 1.25 : 1);
  if (phase === 'lance' || zoom) {                          // กรวยแสงขนาดตามเกมจริง ปลายอยู่หน้าหอก 171 พิกเซล  เวอร์ชันแก้ใหญ่กว่า
    const t = zoom ? clock - blastAt : sim.time - since, wide = sim.dash || zoom && sim.modded, k = (wide ? 1.35 : 1) * big, open = 1 - (1 - Math.min(1, t / 0.2)) ** 3, cy = GROUND - y - 58 * big; g.globalAlpha = Math.min(1, (zoom ? sim.blast : sim.timer) / 0.3);
    g.save(); g.translate(COOKIE_X - 14 * k, cy); g.scale(k * (0.5 + 0.5 * open), k * open); mid(cycle(['ch33_effect2_1', 'ch33_effect2_2'], 0.1), 0, 0); g.restore(); g.globalAlpha = 1;
    if (wide && t < 0.4) { const u = t / 0.4; g.globalAlpha = 1 - u; g.strokeStyle = '#c9f56b'; for (const d of [0, 0.25]) if (u > d) { g.lineWidth = 16 * (1 - u); g.beginPath(); g.ellipse(COOKIE_X + 100, cy, 30 + 190 * (u - d), 50 + 260 * (u - d), 0, 0, 6.283); g.stroke(); } g.globalAlpha = 1; }   // วงแรงอัดตอนปล่อย
  }
  const p = trail.find(q => q.x <= sim.x - 100), quick = sim.blast || phase === 'lance';
  let px = COOKIE_X - 118 + 6 * Math.sin(clock * 2.3), py = GROUND - 118 - Math.max(0, p ? p.y : 0) + 12 * Math.sin(clock * 4);
  if (phase === 'sunk') { const u = Math.min(1, t / 0.5); px += (COOKIE_X - px) * u; py += (H + 90 - py) * u * u; }
  [px, py] = petAt(px, py); const star = starring(), cast = sim.errand ? Math.min(1, sim.errand.t / 0.2, Math.max(0, (0.8 - sim.errand.t) / 0.2)) : 0, out = sim.lure || sim.errand || star > 0; lureArt(px, py); if (star) petHalo(px, py, star); if (quick && !out) comet(px - 60, py, 1);
  mid(star && !sim.errand && !sim.lure ? cycle(FLY.star, 0.09) : phase === 'aim' || sim.errand ? cycle(FLY.glow, 0.1) : quick || out || phase === 'sunk' ? cycle(FLY.fast, 0.05) : cycle(FLY.idle, 0.1), px, py, petK + star * (sim.lure ? 0.3 : 0.75 - 0.4 * cast + 0.08 * Math.sin(clock * 6)));
}

// เพ็ทคู่ของแต่ละตัว บินตามหลัง ทำท่าตอนใช้ความสามารถ  ตกหลุมแล้วจรวดยังเป็นคนมาช่วย
const BUDDY = {
  cat: { idle: art('pet47_', '1-4', 4), fast: art('pet47_', '5-8', 4), cast: art('pet47_', '9-12', 4), spark: 'ye' },
  globe: { idle: art('pet38_', '1-4', 4), fast: art('pet38_', '9-12', 4), cast: art('pet38_', '5-8', 4), spark: 'wh' },
  ice: { idle: art('pet23_', '1-4', 4), fast: art('pet23_', '5-8', 4), cast: art('pet23_', '27-35', 4), spark: 'bl' },
  fly: { idle: FLY.idle, fast: FLY.fast, cast: FLY.glow, spark: 'ye' }, rocket: { idle: PET.idle, fast: PET.fly, cast: PET.light, spark: 'or' },
};
const SLOTS = [[-198, 96], [-82, 192], [-164, 186]];         // ที่อยู่ของเพื่อน: เกาะกลุ่มข้างหลัง วิ่งตามรอยทีละตัวแบบแกะ
const unit = v => Math.min(1, Math.max(0, v));
// เพ็ทเข้าออกจอ: [ไปไกลแค่ไหน 0 = อยู่ที่เดิม 1 = พ้นขอบจอ, ขนาด]  พองตัวให้เห็นก่อนออก กลับถึงที่แล้วขนาดเท่าเดิม
function roam(p) {
  if (p && p.friend) {
    const came = 1 - soft(unit((sim.time - p.born - p.slot * 0.14) / 1.1)), left = sim.time - (p.until - 1); if (left <= 0) return [came, 1 + 0.6 * unit(came * 3)];
    return [soft(unit((left - 0.3) / 0.7)), 1 + 0.6 * soft(unit(left / 0.3))];
  }
  if (sim.call) return [soft(unit((sim.call.t - 0.45) / 0.85)), 1 + 0.8 * soft(unit(sim.call.t / 0.4))];
  const u = 1 - soft(unit((sim.time - sim.backAt) / 1.1)); return [u, 1 + 0.8 * unit(u * 3)];
}
const HOME = [-118, 100], slide = (at, from, home) => { const u = 1 - soft(unit((sim.time - at) / 0.6)), [x, y] = from < 0 ? HOME : SLOTS[from]; return [home[0] + (x - home[0]) * u, home[1] + (y - home[1]) * u + 60 * Math.sin(u * Math.PI)]; };   // สลับที่กันระหว่างเพ็ทหลักกับเพื่อน
const OUT = () => W - L + 170; let petK = 1;                 // petK = ขนาดเพ็ทของพิทาชิโอกับเชอร์รี่ตอนออกไปตามเพื่อน
function buddies(y) { for (const p of sim.pets) buddy(p, y); }
function strikeArt(px, py, look, k) {                        // จรวดถอยตั้งหลัก แล้วพุ่งโค้งลงไปทุบพื้น
  const hit = sim.strike, u = (sim.time - hit.t) / SKILL.ch28.dash, to = hit.x - sim.x + COOKIE_X; let turn = 0;
  if (u < 0.3) { px -= 40 * Math.sin(u / 0.3 * Math.PI / 2); px += 5 * Math.sin(clock * 80); } else { const v = (u - 0.3) / 0.7, e = v * v; px += (to - px) * e - 40 * (1 - v); py += (GROUND - 10 - py) * e - 190 * Math.sin(v * Math.PI); turn = -0.5 + 1.7 * v; }
  g.save(); g.translate(px, py); g.rotate(turn); if (u > 0.3) mid(cycle(seq('pet36_effect3_', 3), 0.07), -110, 0, 1.6); mid(u < 0.3 ? look : cycle(PET.fly, 0.06), 0, 0, k); g.restore();
}
function buddy(p, y) {
  const slam = p.k === 'rocket' && p.friend; if (slam && (phase === 'sunk' || phase === 'rocket' || sim.strike && sim.strike.done)) return;      // กำลังช่วยพาขึ้นจากหลุม
  const j = p.friend ? p.slot + 1 : 0, [hx, hy] = p.from === undefined ? p.friend ? SLOTS[p.slot] : HOME : slide(p.moved, p.from, p.friend ? SLOTS[p.slot] : HOME), a = BUDDY[p.k], back = trail.find(q => q.x <= sim.x + hx), fly = phase === 'rocket', t = sim.time - p.castAt, ride = sim.bridge ? 130 : 0, lead = !p.friend;
  let px = COOKIE_X + hx - ride * 0.4, py = GROUND - hy - ride - Math.max(0, back ? back.y : 0) - (fly ? 50 : 0) + 7 * Math.sin(clock * 5 + j * 1.3), busy = false, k = p.friend ? 0.95 : 1.08; const to = (x, h, u) => { px += (x - px) * u; py += (GROUND - h - py) * u; };
  px = Math.max(px, 46 - L + j * 12); const [far, puff] = roam(p); if (far > 0) { to(OUT(), 235 + 55 * (j % 3), far); busy = true; } k *= puff;
  if (slam && sim.strike) return strikeArt(px, py, cycle(PET.hot, 0.07), 1.25);
  if (p.trip) { const [go, stay, end] = PETS.trip, n = p.trip.t, u = soft(n < go ? n / go : n < stay ? 1 : Math.max(0, (end - n) / (end - stay))); to(p.trip.at - (trail[0] ? trail[0].x : sim.x) + COOKIE_X, p.trip.y, u);      /* ยืนตรงจุดบนทางที่วางของพอดี ไม่ลอยตามจอ */ k += (p.k === 'cat' ? 0.75 : 0.4) * u; busy = true; }
  if (p.party) { const u = Math.max(p.friend ? 0 : Math.min(1, p.party.t / 0.2) * soft(sim.lure), Math.min(1, p.party.t / 0.2, Math.max(0, ((p.friend ? 4 : 4.2) - p.party.t) / 0.3))); k += p.friend ? 0 : 0.35 * sim.lure; to(COOKIE_X + p.party.dx, p.party.y, u); k += 0.85 * soft(Math.min(1, p.party.t / 0.35, Math.max(0, ((p.friend ? 4 : 4.2) - p.party.t) / 0.6))); busy = true; }
  if (p.big) {                                               // สโนว์บอลกลางฉาก: ยิ่งดูดยิ่งโต มีพายุหิมะหมุนรอบตัว แล้วลอยขึ้นไปโปรย
    const s = PETS.globe, n = p.big.t - s.suck, u = soft(Math.min(1, p.big.t / 0.35)), up = n < 0 ? 0 : soft(Math.min(1, n / 0.6)), home = soft(unit((n - s.rain - 0.6) / 0.7)), full = unit(p.big.t / s.suck), on = u * (1 - home);
    to(COOKIE_X + 360, 245 + 420 * up, on); k = 1.08 + (0.6 + 1.3 * full + (n < 0 ? 0.08 * Math.sin(clock * 16) : 0)) * on; busy = true;
    if (n < 0.6) { g.globalAlpha = 0.45 * u; stamp(GLOW, px, py, 2 + 2.4 * full); for (let i = 0; i < 26; i++) { const v = (clock * 0.9 + i / 26) % 1, b = i * 2.4 + v * 5, r = (1 - v) * (190 + 110 * full) + 40 * k * v; g.globalAlpha = u * Math.min(1, v * 3); mid(i % 3 ? `ov_game_eff_wh_${i % 2}` : 'jellybean_ch30', px + r * Math.cos(b), py + r * 0.72 * Math.sin(b), i % 3 ? 1 : 0.42); } g.globalAlpha = 1; }
  }
  else if (sim.lure && !p.party && (sim.sucker ? sim.sucker === p : lead)) { to(COOKIE_X + 360, 245 + 5 * Math.sin(clock * 9), soft(sim.lure)); busy = true; k += 0.35 * sim.lure; }
  if (sim.lure && (sim.sucker ? sim.sucker === p : lead)) lureArt(px, py);
  const cast = t < 0.7; if (cast) k += 0.3 * Math.sin(t / 0.7 * Math.PI);
  if (cast) for (let i = 0; i < 6; i++) { const u = t / 0.7, b = i * 1.047 + t * 2; g.globalAlpha = 1 - u; mid(`ov_game_eff_${a.spark}_${i % 2}`, px + (30 + 60 * u) * Math.cos(b), py + (30 + 60 * u) * Math.sin(b), 0.8); } g.globalAlpha = 1;
  mid(busy || fly || sim.busy || sim.blast || sim.call ? cycle(a.fast, 0.07) : cast ? cycle(a.cast, 0.09) : cycle(a.idle, 0.12, clock + j * 0.05), px, py, k);
  if (p.friend && p.grand && !p.done && far < 0.5) { const a = clock * 4; g.globalAlpha = 0.9; for (const d of [0, 2.1, 4.2]) mid(`ov_game_eff_${BUDDY[p.k].spark}_${Math.floor(clock * 8 + d) % 2}`, px + 50 * Math.cos(a + d), py + 34 * Math.sin(a + d), 1); g.globalAlpha = 1; }      // ประกายวนรอบตัว = มาพร้อมสกิลใหญ่
  if (p.party && p.party.load) for (let i = 0, n = (p.friend ? PETS.cat.coins : PETS.cat.cards) - p.party.n; i < Math.min(3, n); i++) mid(cycle(p.friend ? LOOK.c : sim.special ? LOOK.Z : LOOK.V, 0.16, clock + i), px - 34 + i * 34, py + 40 - 9 * (i % 2), p.friend ? 0.6 : 0.8);      // จดหมายที่คาบมา
}
function firework(y) {
  if (sim.state !== 'fell') buddies(y);
  if (sim.cookie === 'ch33') return firefly(y);
  if (sim.cookie !== 'ch28' && sim.pets.length && phase !== 'sunk' && phase !== 'rocket') return;
  const own = sim.cookie === 'ch28'; if (sim.bridge && !sim.lure || sim.state === 'fell') return;          // คุกกี้อื่นก็มีจรวดตามมาช่วย แต่ไม่ชาร์จไปทุบพื้น
  const t = sim.time - since;
  if (phase === 'rocket') {
    g.save(); g.translate(COOKIE_X, GROUND - y - 14); g.rotate(tilt);
    for (const d of [250, 160]) mid(cycle(seq('pet36_effect3_', 3), 0.07, clock + d), 40 - d, 0, 1.5);
    mid(t < 0.4 ? PET.light[Math.floor(t / 0.1)] : cycle(PET.fly, 0.08), 24, 0, 1.45); g.restore(); return;
  }
  for (let i = 0; i < sim.tier; i++) { const a = clock * 3.2 + i * 6.283 / sim.tier; mid(cycle(seq(`pet26_jelly${1 + i * 2 % 7}_`, 4), 0.1, clock + i), COOKIE_X + 78 * Math.cos(a), GROUND - y - 66 + 30 * Math.sin(a), 0.62); }   // ดาวหมุนรอบตัว = ขั้นที่ไม่ชนมา
  // ยิ่งนานยิ่งชาร์จ: ตัวค่อย ๆ โต สีเปลี่ยน มีประกายไหลเข้าตัว ใกล้เต็มจะสั่น
  const p = trail.find(q => q.x <= sim.x - 100), c = own ? Math.min(1, sim.petAge / SKILL.ch28.full) : 0, ready = !own || sim.petWait <= 0, k = 0.8 + 0.6 * c * c * (3 - 2 * c), k2 = k * (c > 0.8 ? 1 + 0.05 * Math.sin(clock * 22) : 1);
  let px = COOKIE_X - 112 - 34 * c, py = GROUND - 92 - 10 * c - Math.max(0, p ? p.y : 0) + 7 * Math.sin(clock * 5), turn = 0; const hit = sim.strike;
  const look = cycle(!ready ? PET.idle : c < 0.35 ? PET.ready : c < 0.7 ? PET.warm : PET.hot, c > 0.7 ? 0.07 : 0.1);
  if (phase === 'sunk') {                                    // ดำตามลงไปช่วยในหลุม
    if (petDown) return; const u = Math.min(1, t / 0.5); if (sim.cookie !== 'ch28') px = -L - 80; px += (COOKIE_X - px) * u; py = py + (H + 90 - py) * u * u; turn = 1.3 * u;
  } else if (hit) {
    if (hit.done) { petDown = true; return; }
    return strikeArt(px, py, look, k);
  } else {
    petDown = false; [px, py] = petAt(px, py); lureArt(px, py); const d = own && sim.dart.trip;
    if (d) {                                                 // พุ่งไประเบิดสิ่งกีดขวางแล้วบินกลับ
      const [go, stay, end] = PETS.trip, u = soft(d.t < go ? d.t / go : d.t < stay ? 1 : Math.max(0, (end - d.t) / (end - stay))); px += (d.at - (trail[0] ? trail[0].x : sim.x) + COOKIE_X - px) * u; py += (GROUND - d.y - py) * u;
      if (d.t < go) mid(cycle(seq('pet36_effect3_', 3), 0.07), px - 110, py, 1.4); mid(cycle(PET.fly, 0.06), px, py, 1.1 + 0.4 * u); return;
    }
  }
  if (ready && c > 0.35 && phase !== 'sunk') for (let i = 0, n = c > 0.7 ? 8 : 4; i < n; i++) { const u = (clock * 1.3 + i / n) % 1, a = i * 2.4 + clock * 0.6, r = (1 - u) * (60 + 60 * c); g.globalAlpha = u; mid(`pet26_jelly1_0`, px + r * Math.cos(a), py + r * Math.sin(a) * 0.8, 0.5 - 0.25 * u); g.globalAlpha = 1; }
  if (ready && c > 0.7) for (const d of [0, 0.5]) {          // แสงพลุหายใจเข้าออก: สองวงสลับจังหวะ พองออกจนแตกแฉกแล้วหดกลับเข้าตัว
    const u = 0.5 - 0.5 * Math.cos((clock * 1.5 + d) * 6.283); g.globalAlpha = 0.35 + 0.5 * u;
    g.save(); g.translate(px, py); g.rotate(clock * 0.7 + d * 0.8); mid(BLOOM[Math.min(3, Math.floor(u * 4))], 0, 0, (0.55 + 0.95 * u) * (0.7 + 0.5 * c)); g.restore(); g.globalAlpha = 1;
  }
  g.save(); g.translate(px, py); g.rotate(turn); mid(look, 0, 0, k2 * petK); g.restore();
}
function drawBombs(cam, between) {
  for (const b of sim.bombs) if (sim.time > b.born) { g.save(); g.translate((b.px ?? b.x) + (b.x - (b.px ?? b.x)) * between - cam, GROUND - b.y); g.rotate((sim.time - b.born) * 11); mid(cycle(BOMB, 0.06), 0, 0, 1.15); g.restore(); }
}
// แสงของพิทาชิโอเป็นเขียวพิสตาชิโออ่อนทั้งเกม: verdant = ย้อมภาพหางแสงของเพ็ท
const greens = {}, midGreen = (name, x, y, k) => { const c = greens[name] ??= verdant(name); g.drawImage(c, x - c.width * k / 2, y - c.height * k / 2, c.width * k, c.height * k); };
function verdant(name) {
  const [sx, sy, w, h, , , , , page] = ATLAS[name], c = canvas(w, h), x = c.getContext('2d'); x.drawImage(sheets[page], sx, sy, w, h, 0, 0, w, h);
  x.globalCompositeOperation = 'color'; x.fillStyle = '#b4d488'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-in'; x.drawImage(sheets[page], sx, sy, w, h, 0, 0, w, h); return c;
}
function flame(cam) {                                        // ลูกไฟทิ้งไว้ตามทางที่พุ่งผ่าน แล้วค่อย ๆ มอด
  if (sim.blast && (!flames.length || sim.x - flames.at(-1).x > 38)) flames.push({ x: sim.x, y: sim.y, t: clock });
  flames = flames.filter(f => clock - f.t < 0.75);
  if (sim.cookie === 'ch33') return;                         // แสงของพิทาชิโออยู่ใน firefly()
  for (const f of flames) { const age = clock - f.t, k = (age > 0.45 ? 1.1 - (age - 0.45) * 2.6 : 1.1) * big, x = f.x - cam - 46, y = GROUND - f.y - 58 * big;
    mid('effect03_invincible_1', x, y, k); }
}
function aura(y) {                                           // ชั้นหลังตัวคุกกี้
  const t = sim.time - since, cy = GROUND - y - 62 * big; firework(y); orbit(y, false);
  if (sim.cookie === 'ch529' && phase === 'ride') { mid(cycle(SPEED_GLOW, 0.06), COOKIE_X + 60, cy, 1.1); if (sim.grounded) pic(cycle(DUST, 0.08), COOKIE_X - 120, GROUND + 14); }
  if (sim.cookie === 'ch529' && !sim.riding) flock.slice(0, sim.count).forEach((f, i) => {
    const t = Math.min(1, (clock - f.t) / 0.55), late = f.from + (-104 - 74 * i - f.from) * t * t * (3 - 2 * t), back = Math.max(0, -late), p = trail.find(q => q.x <= sim.x - back);
    pic(cycle(LAMB.walk[f.c], 0.09, clock + i * 0.05), COOKIE_X + late, GROUND + 4 - Math.max(0, p ? p.y : 0) - 70 * Math.sin(t * Math.PI), 1.3 - 0.25 * t);   // กระโดดจากที่เก็บไปต่อท้ายแถว
  });
  if (sim.cookie === 'ch530' && phase === 'storm' && t < 0.9) pic(art('ch530_effect01_', '54-61')[Math.min(7, Math.floor(t / 0.11))], COOKIE_X, GROUND + 40);
  if (sim.flying) mid(cycle(MAGNET, 0.08), COOKIE_X, cy, 1.5 * big);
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
    const want = phase === 'mad' || sim.fury > 0 ? Math.min(6, sim.queue.length) : sim.count, dt = Math.min(0.05, Math.max(0, clock - ringAt)); ringAt = clock;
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
  shards = shards.filter(q => clock - q.t < 0.5);              // ผลึกจากดาวหิมะที่แตกลอยเข้าเกจ
  if (sim.cookie === 'ch530' && phase !== 'storm') for (const q of shards) { const t = (clock - q.t) / 0.5, e = t * t; mid('ch530_effect01_050', q.x + (COOKIE_X - q.x) * e, q.y + (top - 10 - q.y) * e - 90 * Math.sin(t * Math.PI), 0.34 - 0.16 * t); }
  if (sim.cookie === 'ch37' && sim.special) { mid('ch37_jelly_0', COOKIE_X - 22, top + 40, 0.8); text(String(SKILL.ch37.rare - sim.count), COOKIE_X + 30, top + 42, 'y', 1, 0.5); }   // เหลืออีกกี่ใบ
  else if (sim.cookie === 'ch37' && !sim.partying && sim.count) text(String(sim.count), COOKIE_X - 34, top + 42, 'y', 1, 0.5);
  if (sim.cookie === 'ch33' && !sim.flying && !sim.sunk) {     // เกจสีเขียวบนหัวตามเกมจริง: เต็มตอนตั้งหอก แล้วลดลงระหว่างพุ่ง
    const full = sim.dash ? sim.kit('mod').lance : SKILL.ch33.lance, u = Math.min(1, Math.max(0, phase === 'aim' ? 1 : phase === 'lance' ? sim.timer / full : phase === 'bless' ? 0 : sim.clock / (sim.mod ? SKILL.mod.every : SKILL.ch33.every))), y0 = GROUND - y - 152 * big;
    mid('gage0', COOKIE_X, y0); slice('gage1', COOKIE_X - 34, y0 - 11, 68 * u);
  }
  const left = phase === 'party' ? sim.timer / (sim.grand ? SKILL.ch37.grand : sim.kit('ch37').party) : phase === 'mad' ? sim.timer / sim.kit('ch28').mad : phase === 'rocket' ? (sim.flyTo - sim.x) / (sim.cookie === 'ch28' ? SKILL.ch28.ride : SKILL.ch28.far) : 0;
  orbit(y, true);
  if (left > 0) { mid('gage0', COOKIE_X, top + 32); slice('gage1', COOKIE_X - 34, top + 21, 68 * Math.min(1, left)); }
}

let rays = 0;                                                // ลำแสงมีเฉพาะตอนคุกกี้พุ่ง ไม่ค้างไปถึงโชว์ของเพ็ท
let hitAt = -9, shown = 1, big = 1, shake = 0;                        // ค่าที่ค่อย ๆ ไล่ตามของจริง
function ease(dt) {
  const near = (a, b, k) => a + (b - a) * (1 - Math.exp(-k * dt));
  rays = near(rays, sim.dash ? 1 : 0, 7); shown = near(shown, sim.energy / sim.maxEnergy, 10); big = near(big, sim.giant && !sim.bridge ? 1.9 : 1, 14); shake = near(shake, 0, 12); bossShown = near(bossShown, sim.foe ? sim.foe.hp / sim.foe.max : 1, 7); tilt = near(tilt, sim.phase === 'rocket' ? -sim.vy / 1700 : 0, 12); dusk = near(dusk, sim.dash || sim.grand && sim.partying ? 1 : sim.showing ? 0.75 : 0, 4); { const f = sim.raid && sim.foe, on = f && f.mood === 'fight' && !f.stun && (f.beam || f.float || f.charge && f.charge.home === undefined || f.wind && ['beam', 'charge'].includes(f.move)); gloom = near(gloom, on ? 1 : 0, on ? 9 : 5); }
}
// ตำแหน่งตาม playing.ccbi ของเกม (หน่วยในไฟล์ x 2) หลอดยาวตามพลังสูงสุดของคุกกี้
const GAUGE = { x: 80, y: 62, per: 1.87, h: 34 };
function slice(name, x, y, w) {                              // ตัดเฉพาะส่วนซ้ายของหลอด
  const [sx, sy, sw, h, ox, oy, , , page] = ATLAS[name]; w = Math.min(w - ox, sw); if (w > 0) g.drawImage(sheets[page], sx, sy, w, h, x + ox, y + oy, w, h);
}
function hud() {
  const full = sim.maxEnergy * GAUGE.per, now = full * Math.max(0, shown), low = !sim.dash && sim.energy < sim.maxEnergy * 0.25;
  const red = Math.max(0, 1 - (clock - hitAt) / 0.45);
  if (red && mode === 'play') {                               // จอแดงวูบตอนชน
    const [sx, sy, sw, sh, , , , , page] = ATLAS.energy_warning_back; g.globalAlpha = red;
    g.drawImage(sheets[page], sx + 1, sy, sw - 2, sh, -L, 0, W, H); g.globalAlpha = 1;
  }
  slice('energy_gage_back_0', GAUGE.x, GAUGE.y, full); pic('energy_gage_back_1', GAUGE.x + full + 5, GAUGE.y + 34);
  slice('energy_gage_0', GAUGE.x, GAUGE.y, now); const blue = Math.min(now, sim.blue * GAUGE.per); if (blue > 1) { g.save(); g.beginPath(); g.rect(GAUGE.x + now - blue, GAUGE.y, blue, GAUGE.h); g.clip(); slice('energy_gage_1', GAUGE.x, GAUGE.y, now); g.restore(); }
  if (clock - refillAt < 0.45) { g.globalAlpha = 1 - (clock - refillAt) / 0.45; stamp(GLOW, GAUGE.x + now, GAUGE.y + 17, 0.75); g.globalAlpha = 1; } if (now > 6) mid(cycle(['energy_gage_bar_0', 'energy_gage_bar_1'], 0.1), GAUGE.x + now - 4, GAUGE.y + 17);
  pic('gage_back', 53, 108); mid('energy_icon_1', 54, 78, low && mode === 'play' ? 0.8 + 0.08 * Math.sin(clock * 14) : 0.8);
  if (low && mode === 'play') { const r = clock * 1.6 % 1; g.globalAlpha = 1 - r; mid('fx_lifelack_circle', 54, 78, 0.25 + 0.35 * r); g.globalAlpha = 1; }
  hearts = hearts.filter(h => clock - h.t < 0.45);
  for (const h of hearts) { const t = (clock - h.t) / 0.45; mid('energy_icon_3', h.x + (54 - h.x) * t, h.y + (78 - h.y) * t, 2.2); }
  mid('howfar_bg', 170, 110); mid('howfar_gb', 85 + 158 * Math.min(1, sim.raid ? sim.beaten % BOSSES.length / BOSSES.length : (sim.fever ? sim.home(sim.fever.back.x) ?? 0 : sim.mile) % LENGTH / LENGTH), 110); if (sim.bonus) letterBar(); if (sim.foe) bossBar(); if (sim.raid) raidHud();
  const edge = W - L - R;                                      // ขอบขวาของแถบปุ่ม ตำแหน่งวัดจากภาพเกมจริง
  // โดนจี้: ตัวเลขแดงขึ้น สั่น ไหลลง แล้วค่อยจางกลับ
  const rob = on => { const r = robbed && robbed.coin === on ? 1 - (clock - robbed.t) / 1.5 : 0; return r > 0 ? { red: Math.min(1, r * 1.8), dx: 5 * r * Math.sin(clock * 45), left: Math.round(robbed.n * Math.max(0, r * 1.5 - 0.5)), k: 1 + 0.16 * r } : { red: 0, dx: 0, left: 0, k: 1 }; }, rc = rob(true), rs = rob(false);
  if (rc.red) { g.globalAlpha = 0.75 * rc.red; stamp(FIREBALL, 600, 27, 0.9); g.globalAlpha = 1; } if (rs.red) { g.globalAlpha = 0.75 * rs.red; g.drawImage(FIREBALL, edge - 330, -40, 290, 134); g.globalAlpha = 1; }
  mid('bullet_coin', 561 + rc.dx, 27, rc.k); text((sim.coins + rc.left).toLocaleString('en'), 586 + rc.dx, 27, 'n', rc.k, 0, rc.red);
  const wide = text((sim.score + rs.left).toLocaleString('en'), edge - 79 + rs.dx, 27, 'n', rs.k, 1, rs.red); mid('bullet_jelly', edge - 101 - wide, 27);
  if (mode === 'play') mid('btn_pause', edge - 35, 31);
  mid(input.jump ? 'btn_jump_p' : 'btn_jump', 107, 556); mid(input.slide ? 'btn_slide_p' : 'btn_slide', edge - 108, 556);
}

// between = เศษของก้าวที่ยังไม่ถึง ใช้เฉลี่ยตำแหน่งก้าวก่อนกับก้าวนี้ ภาพจึงลื่นทั้งจอ 60 120 และ 144 Hz
// ---------- โบนัสไทม์: ฉากท้องฟ้าของตัวเอง  ภาพด่านเลื่อนลงตอนลอยขึ้น และเลื่อนกลับตอนจบ (ไม่มีแสงวาบ)
// เข้าออกโบนัสตาม fever.ccbi: แสงเหลืองนวลค่อย ๆ ท่วมจอแล้วจาง ไม่ใช่แสงวาบ
let glareAt = -9;
function glare() {
  const f = sim.fever, rest = f ? f.time - f.t : sim.feverIn > 0 && !sim.flying && !sim.sunk ? sim.feverIn : 9, a = soft(Math.max(1 - Math.min(1, rest / 0.45), 1 - Math.min(1, (clock - glareAt) / 0.8))); if (a <= 0 || mode !== 'play' && mode !== 'pause') return;
  g.save(); g.translate((W - L - R) / 2, H / 2); g.rotate(clock * 0.25); g.globalAlpha = 0.5 * a; mid('fever_light', 0, 0, 4.2); g.restore();
  g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.92 * a; g.fillStyle = 'rgb(255,252,154)'; g.fillRect(-L, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
function drawBonus(between) {
  const f = sim.fever, x = sim.px + (sim.x - sim.px) * between, y = sim.py + (sim.y - sim.py) * between, cam = x - COOKIE_X, sky = SKIES[f.n], to = cam + W + 60, m = MOVES[sim.cookie];
  g.fillStyle = sky.floor; g.fillRect(-L, 0, W, H); for (const b of sky.layers) scroll(b, x);
  for (let i = sim.firstItem; i < sim.items.length && sim.items[i].x < to; i++) if (!sim.items[i].got) drawItem(sim.items[i], sim.items[i].x - cam);
  drawEffects(cam, y, false);
  const [px, py] = petAt(COOKIE_X - 108, GROUND - y - 96 + 10 * Math.sin(clock * 4)), lean = -sim.vy / 1900;
  for (let i = 0; i < 5; i++) { const u = (clock * 1.6 + i / 5) % 1; g.globalAlpha = 1 - u; mid(`ov_game_eff_ye_${i % 2}`, COOKIE_X - 20 - 190 * u, GROUND - y - 40 + 26 * Math.sin(i * 2.4 + clock * 3), 0.9 - 0.5 * u); } g.globalAlpha = 1;
  lureArt(px, py); if (sim.cookie === 'ch33') mid(cycle(FLY.fast, 0.05), px, py, 1); else if (sim.pets[0] && sim.cookie !== 'ch28') mid(cycle(BUDDY[sim.pets[0].k].fast, 0.07), px, py, 1.08); else mid(cycle(PET.ready, 0.1), px, py, 0.85);
  g.save(); g.translate(COOKIE_X, GROUND - y - 62); g.rotate(lean); pic(cycle(sim.vy > 0 ? m.jump[0] : m.fall[0], sim.vy > 0 ? m.jump[1] : m.fall[1]), 0, 62); g.restore();
  drawEffects(cam, y, true); drawBooms(cam); drawPops(cam); hud();
  if (f.t < 1.7) { const a = Math.min(1, f.t / 0.25), k = 2.6 * (a + 0.25 * Math.sin(a * Math.PI)); g.globalAlpha = Math.min(1, (1.7 - f.t) / 0.3); mid('effect02_fever_text', (W - L - R) / 2, 200, k); g.globalAlpha = 1; }
}
// แถบ BONUSTIME เหนือหลอดพลัง ตำแหน่งตาม playing.ccbi: เก็บตัวไหนก่อนก็ได้ ตัวนั้นมีสีในช่องของมัน  ระหว่างโบนัสเป็นเวลาที่เหลือ
const CUT = [0, 32, 67, 104, 140, 172, 207, 228, 267, 296];
function letterBar() {
  const x = 28, y = 9, f = sim.fever; mid('fever_timer_bg', x + 148, y + 20);
  if (f) return slice(cycle(['fever_timer_1', 'fever_timer_2'], 0.15), x, y, 296 * Math.max(0, 1 - f.t / f.time));
  const [sx, sy, , sh, , , , , page] = ATLAS[sim.feverIn > 0 ? cycle(['fever_timer_1', 'fever_timer_2'], 0.1) : 'fever_timer_1'];
  for (let n = 0; n < 9; n++) if (sim.have[n]) g.drawImage(sheets[page], sx + CUT[n], sy, CUT[n + 1] - CUT[n], sh, x + CUT[n], y, CUT[n + 1] - CUT[n], sh);
  const t = clock - letterAt.t; if (t < 0.36) mid('ov_game_eff_bonus' + Math.min(2, Math.floor(t / 0.12)), x + (CUT[letterAt.n] + CUT[letterAt.n + 1]) / 2, y + 20);
}
let leafPop = -9, letterAt = { t: -9, n: 0 };
// ---------- พิทาชิโอเวอร์ชันแก้: แสงส่องทางเป็นระยะ เยลลี่ใบไม้หิ่งห้อย เมฆปิดหลุม
const BEAM = paintOnce(300, 600, c => {                     // ลำแสงบานลงมาถึงพื้น ขอบนุ่ม
  for (let i = 0; i < 14; i++) { const u = i / 13, up = 34 + 26 * u, low = 78 + 40 * u, f = c.createLinearGradient(0, 0, 0, 540); f.addColorStop(0, 'rgba(250,255,190,.085)'); f.addColorStop(1, 'rgba(190,240,110,.05)'); c.fillStyle = f; c.beginPath(); c.moveTo(150 - up, 0); c.lineTo(150 + up, 0); c.lineTo(150 + low, 540); c.lineTo(150 - low, 540); c.fill(); }
  c.translate(150, 540); c.scale(1, 0.22); const r = c.createRadialGradient(0, 0, 0, 0, 0, 130); r.addColorStop(0, 'rgba(235,255,150,.75)'); r.addColorStop(1, 'rgba(180,240,90,0)'); c.fillStyle = r; c.fillRect(-150, -150, 300, 300);
});
const GOLD = paintOnce(160, 160, c => { const r = c.createRadialGradient(80, 80, 0, 80, 80, 80); r.addColorStop(0, 'rgba(255,240,170,.9)'); r.addColorStop(0.4, 'rgba(255,196,80,.4)'); r.addColorStop(1, 'rgba(255,160,40,0)'); c.fillStyle = r; c.fillRect(0, 0, 160, 160); });
const GLOW = paintOnce(160, 160, c => { const r = c.createRadialGradient(80, 80, 0, 80, 80, 80); r.addColorStop(0, 'rgba(244,255,150,.95)'); r.addColorStop(0.35, 'rgba(200,250,90,.45)'); r.addColorStop(1, 'rgba(150,230,50,0)'); c.fillStyle = r; c.fillRect(0, 0, 160, 160); });
const LEAF = paintOnce(128, 128, c => {                     // เยลลี่ใบไม้ เส้นขอบหนาและเงาวาวแบบเยลลี่ของเกม
  const leaf = () => { c.beginPath(); c.moveTo(64, 8); c.bezierCurveTo(108, 30, 112, 82, 64, 108); c.bezierCurveTo(16, 82, 20, 30, 64, 8); c.closePath(); };
  c.lineJoin = c.lineCap = 'round'; c.strokeStyle = '#2c5f10'; c.lineWidth = 11; c.beginPath(); c.moveTo(64, 104); c.quadraticCurveTo(66, 116, 76, 121); c.stroke(); leaf(); c.lineWidth = 12; c.stroke();
  const f = c.createLinearGradient(30, 10, 96, 110); f.addColorStop(0, '#e6ff7a'); f.addColorStop(0.5, '#9be63a'); f.addColorStop(1, '#4fae1f'); c.fillStyle = f; leaf(); c.fill();
  c.strokeStyle = '#5fae22'; c.lineWidth = 5; c.beginPath(); c.moveTo(64, 26); c.lineTo(64, 98); for (const y of [50, 70]) { c.moveTo(64, y + 14); c.lineTo(44, y); c.moveTo(64, y + 14); c.lineTo(84, y); } c.stroke();
  c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.ellipse(45, 40, 6, 13, 0.5, 0, 6.283); c.fill(); c.beginPath(); c.arc(38, 60, 4, 0, 6.283); c.fill();
});
const CANE = paintOnce(90, 170, c => {                      // ไม้เท้าลูกกวาดของบอส
  const path = () => { c.beginPath(); c.moveTo(26, 150); c.lineTo(26, 50); c.arc(46, 50, 20, Math.PI, 0); c.lineTo(66, 62); };
  c.lineCap = 'round'; c.strokeStyle = '#4a1d0c'; c.lineWidth = 28; path(); c.stroke(); c.strokeStyle = '#fff8ee'; c.lineWidth = 18; path(); c.stroke();
  c.lineCap = 'butt'; c.strokeStyle = '#e02a2a'; c.setLineDash([14, 16]); path(); c.stroke(); c.setLineDash([]);
});
const stamp = (c, x, y, k) => g.drawImage(c, x - c.width * k / 2, y - c.height * k / 2, c.width * k, c.height * k);
function drawBeams(cam) {
  if (rays < 0.02) return;
  for (const b of sim.beams) {
    const x = b.x - cam, a = rays * Math.min(1, (sim.time - b.t) / 0.35); if (x < -L - 160 || x > W) continue;
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(BEAM, x - 150, GROUND - 540); g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 11; i++) { const u = (clock * 0.32 + i * 0.618 + b.x * 0.01) % 1; g.globalAlpha = a * Math.sin(u * Math.PI); mid(`ov_game_eff_ye_${i % 2}`, x + (i * 0.755 % 1 - 0.5) * 150, 40 + u * 470, 0.55); }
  }
  g.globalAlpha = 1;
}
// เสาแสงตอนตั้งหอก: จังหวะกว้างแคบตามภาพ ch33_effect3 ของเกม แต่ยาวถึงขอบบนจอและขอบนุ่ม จึงไม่เห็นรอยขาด
const PILLAR = paintOnce(320, 400, c => {
  const f = c.createLinearGradient(0, 0, 320, 0); for (const [p, a] of [[0, 0], [0.16, 0.16], [0.34, 0.5], [0.5, 0.74], [0.66, 0.5], [0.84, 0.16], [1, 0]]) f.addColorStop(p, `rgba(${p === 0.5 ? '214,246,164' : '140,206,96'},${Math.min(0.92, a * 1.5)})`); c.fillStyle = f; c.fillRect(0, 0, 320, 400);
  for (const [x, w] of [[92, 26], [150, 40], [214, 22]]) { const r = c.createLinearGradient(x - w, 0, x + w, 0); r.addColorStop(0, 'rgba(255,255,225,0)'); r.addColorStop(0.5, 'rgba(255,255,225,.34)'); r.addColorStop(1, 'rgba(255,255,225,0)'); c.fillStyle = r; c.fillRect(x - w, 0, w * 2, 400); }
  c.globalCompositeOperation = 'destination-in'; const d = c.createLinearGradient(0, 0, 0, 400); d.addColorStop(0, '#000'); d.addColorStop(0.55, 'rgba(0,0,0,.85)'); d.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = d; c.fillRect(0, 0, 320, 400);
});
let pillarAt = -9, refillAt = -9;
function drawPillar(y) {
  const t = (clock - pillarAt) / 0.85; if (t < 0 || t >= 1) return;
  const wide = 40 + 260 * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 1.2, low = Math.max(120, GROUND - y - 60 * big), a = Math.min(1, t * 7) * Math.min(1, (1 - t) * 4);
  g.globalAlpha = a; g.drawImage(PILLAR, COOKIE_X - wide / 2, -20, wide, low + 20);
  for (let i = 0; i < 16; i++) { const u = (t * 0.9 + i * 0.618) % 1, x = COOKIE_X + (i * 0.755 % 1 - 0.5) * wide * 0.8; g.globalAlpha = a * Math.sin(u * Math.PI); mid(`ov_game_eff_ye_${i % 2}`, x, u * low, 0.6 + 0.5 * (i * 0.37 % 1)); }
  g.globalAlpha = 1;
}
function drawLeaf(it, x) {
  const y = GROUND - it.y, l = it.lum, k = Math.min(1, 0.4 + (sim.time - it.born) * 3) * (0.46 + 0.32 * l), beat = 0.75 + 0.25 * Math.sin(clock * 5 + it.born * 9);
  g.globalAlpha = (0.55 + 0.45 * l) * beat; stamp(GLOW, x, y, 0.6 + 0.65 * l); g.globalAlpha = 1;
  g.save(); g.translate(x, y); g.rotate(0.55 * Math.sin(clock * 2.4 + it.born * 7) + 0.3); stamp(LEAF, 0, 0, k); g.restore();
}
// โล่: ฟองแสงสีเขียวโปร่งหุ้มทั้งตัว หายใจเบา ๆ มีเงาวาวกับหิ่งห้อยวนรอบขอบ  ได้โล่ = พองขึ้น  โล่แตก = เศษแสงกับใบไม้ปลิวออก
const BUBBLE = paintOnce(260, 260, c => {
  const r = c.createRadialGradient(130, 130, 40, 130, 130, 120); r.addColorStop(0, 'rgba(190,255,120,.03)'); r.addColorStop(0.72, 'rgba(170,245,90,.12)'); r.addColorStop(0.92, 'rgba(180,250,80,.42)'); r.addColorStop(1, 'rgba(120,210,40,0)');
  c.fillStyle = r; c.fillRect(0, 0, 260, 260); c.lineCap = 'round';
  c.strokeStyle = 'rgba(235,255,170,.9)'; c.lineWidth = 3.5; c.beginPath(); c.arc(130, 130, 111, 0, 6.283); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 8; c.beginPath(); c.arc(130, 130, 95, 3.5, 4.35); c.stroke(); c.beginPath(); c.arc(130, 130, 95, 4.55, 4.68); c.stroke();
});
let guardK = 0, guardAt = -9, guardLow = 0, broke = null;
function drawShield(cam, y) {
  const dt = Math.min(0.05, Math.max(0, clock - guardAt)), on = sim.modded && sim.shield && !sim.flying && !sim.sunk; guardAt = clock;
  guardK += ((on ? 1 : 0) - guardK) * (1 - Math.exp(-(on ? 9 : 14) * dt)); guardLow += ((sim.sliding ? 1 : 0) - guardLow) * (1 - Math.exp(-16 * dt));
  if (broke) {
    const t = clock - broke.t, u = t / 0.6, x = broke.x - cam, cy = GROUND - broke.y; if (u >= 1) broke = null; else {
      const e = 1 - (1 - u) ** 3; g.globalAlpha = (1 - u) ** 2; stamp(BUBBLE, x, cy, 0.8 + 0.75 * e);
      for (let i = 0; i < 12; i++) { const a = i * 0.524 + 0.2, d = 70 + (110 + i % 3 * 45) * e; g.save(); g.globalAlpha = 1 - u; g.translate(x + d * Math.cos(a), cy + d * Math.sin(a) + 90 * u * u); g.rotate(a + 5 * u); if (i % 2) stamp(LEAF, 0, 0, 0.3); else { g.fillStyle = '#dcff8c'; g.beginPath(); g.moveTo(-11, -5); g.lineTo(12, 0); g.lineTo(-7, 9); g.fill(); } g.restore(); }
      g.globalAlpha = 1;
    }
  }
  if (guardK < 0.02) return;
  const beat = Math.sin(clock * 2.6), rx = (98 + 16 * guardLow) * big, ry = (98 - 26 * guardLow) * big, cy = GROUND - y - (66 - 20 * guardLow) * big, k = 0.6 + 0.4 * guardK;
  g.save(); g.globalAlpha = guardK * (0.82 + 0.1 * beat); g.translate(COOKIE_X, cy); g.scale(k * rx / 111 * (1 + 0.012 * beat), k * ry / 111 * (1 - 0.012 * beat)); g.drawImage(BUBBLE, -130, -130); g.restore();
  for (let i = 0; i < 3; i++) { const a = clock * 1.5 + i * 2.094; g.globalAlpha = guardK * (0.65 + 0.35 * Math.sin(clock * 4 + i * 2)); stamp(GLOW, COOKIE_X + rx * k * Math.cos(a), cy + ry * k * Math.sin(a), 0.2); }
  g.globalAlpha = 1;
}
// ---------- ฝูงหิ่งห้อยเต็มจอก่อนเสกไอเทม: บินเข้ามา -> สายแสงไขว้ทั้งจอ -> ดอกไม้หมุนสองชั้น -> หัวใจดวงใหญ่ -> รวมเข้าหาเพ็ท
// ตัวที่ช่วยงานแยกจากฝูง บินโค้งไปถึงเป้าแล้วแตกเป็นละอองแสง
let swoops = []; const TROOP = 96, FLIT = 0.28, ease01 = u => soft(Math.min(1, Math.max(0, u)));
function troopAt(i, t, y) {
  const s = i * 0.618 % 1, u = (i / TROOP + t * 0.11) % 1, side = i % 2 ? 1 : -1, from = i % 3 ? -L - 80 - 300 * s : W - L + 80 + 300 * s, mx = W / 2 - L + 60;
  let px = from + (-L + u * W - from) * ease01((t - s * 0.4) / 0.6), py = 60 + 400 * s; py += (250 + side * 135 * Math.sin(u * 10 + t * 2.6) - py) * ease01((t - s * 0.4) / 0.6);
  const to = (x, yy, at) => { const k = ease01((t - at - s * 0.3) / 0.55); px += (x - px) * k; py += (yy - py) * k; };
  if (t > 2.1) { const inner = i % 3 === 0, a = i / TROOP * 6.283 + t * (inner ? -1.7 : 1.1), r = inner ? 85 + 22 * Math.cos(5 * a) : 185 + 42 * Math.cos(6 * (a - t * 0.4)); to(mx + r * 1.75 * Math.cos(a), 255 + r * Math.sin(a), 2.1); }
  if (t > 3.9) { const a = i / TROOP * 6.283 + t * 0.5, k = (i % 3 === 0 ? 6.4 : 12) * (1 + 0.07 * Math.sin(t * 8)); to(mx + k * 1.25 * 16 * Math.sin(a) ** 3, 245 - k * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)), 3.9); }
  const end = ease01((t - SKILL.mod.show + 0.8 - s * 0.3) / 0.45); px += (mx - px) * end; py += (245 - py) * end; return [px, py, 1 - 0.6 * end];
}
// จุดแสงของฝูงมีหลายร้อยจุดต่อเฟรม: บวกแสงลงภาพเล็ก 1 ใน 4 ของจอเอง แล้ววาดขึ้นจอครั้งเดียว (แสงฟุ้งขอบนุ่มอยู่แล้ว ขยายกลับจึงเหมือนเดิม)
// ตารางสีของ GLOW: [ความทึบ 32 ระดับ][ระยะจากกลางยกกำลังสอง 256 ช่อง] เก็บเป็นสองเท่าของสีจริง  RB = น้ำเงิน 16 บิตบน แดง 16 บิตล่าง  จึงบวกสองสีพร้อมกันได้
const SPARK_K = 4, SPARK_RB = new Uint32Array(33 * 256), SPARK_G = new Uint32Array(33 * 256);
{
  const stops = [[0, 244, 255, 150, .95], [0.35, 200, 250, 90, .45], [1, 150, 230, 50, 0]];
  for (let i = 0; i < 256; i++) { const d = Math.sqrt(i / 256), [p, q] = d < 0.35 ? stops : stops.slice(1), u = (d - p[0]) / (q[0] - p[0]), v = c => p[c] + (q[c] - p[c]) * u; for (let a = 0; a < 33; a++) { const c = n => Math.round(v(n) * v(4) * a / 16); SPARK_RB[a * 256 + i] = c(3) * 65536 + c(1); SPARK_G[a * 256 + i] = c(2); } }
}
let sparkArt = null, sparkCtx, sparkImg, sparkBits, sparkRB, sparkG, sparkTop, sparkLow;
function sparkStart() {
  const w = Math.ceil(W / SPARK_K) + 1, h = Math.ceil(H / SPARK_K) + 1;
  if (!sparkArt || sparkArt.width !== w) { sparkArt = document.createElement('canvas'); sparkArt.width = w; sparkArt.height = h; sparkCtx = sparkArt.getContext('2d', { alpha: false, willReadFrequently: true }); sparkImg = sparkCtx.createImageData(w, h); sparkBits = new Uint32Array(sparkImg.data.buffer); sparkRB = new Uint32Array(w * h); sparkG = new Uint32Array(w * h); }
  sparkRB.fill(0); sparkG.fill(0); sparkTop = h; sparkLow = -1;
}
function spark(x, y, k, a) {                                  // เหมือน stamp(GLOW, x, y, k) ที่ความทึบ a
  const r = 80 * k / SPARK_K, lv = Math.round(Math.min(1, a) * 32) * 256; if (!(r > 0) || lv <= 0) return;
  const w = sparkArt.width, px = (x + L) / SPARK_K - 0.5, py = y / SPARK_K - 0.5, m = 255.9 / (r * r), y0 = Math.max(0, Math.ceil(py - r)), y1 = Math.min(sparkArt.height - 1, Math.floor(py + r)), rb = sparkRB, gr = sparkG;
  if (px + r < 0 || px - r > w - 1 || y0 > y1) return; if (y0 < sparkTop) sparkTop = y0; if (y1 > sparkLow) sparkLow = y1;
  for (let j = y0; j <= y1; j++) {
    const e = (j - py) * (j - py), half = Math.sqrt(Math.max(0, r * r - e)), x0 = Math.max(0, Math.ceil(px - half)), x1 = Math.min(w - 1, Math.floor(px + half));
    for (let i = x0, o = j * w + x0; i <= x1; i++, o++) { const q = lv + (((i - px) * (i - px) + e) * m | 0); rb[o] += SPARK_RB[q]; gr[o] += SPARK_G[q]; }
  }
}
function sparkEnd() {
  if (sparkLow < sparkTop) return; const w = sparkArt.width, h = sparkLow - sparkTop + 1, rb = sparkRB, gr = sparkG, out = sparkBits;
  for (let o = sparkTop * w, end = (sparkLow + 1) * w; o < end; o++) {
    const n = gr[o]; if (!n) { out[o] = 0xff000000; continue; }
    const r = (rb[o] & 65535) >> 1, b = rb[o] >>> 17, v = n >> 1; out[o] = 0xff000000 | (b > 255 ? 255 : b) << 16 | (v > 255 ? 255 : v) << 8 | (r > 255 ? 255 : r);
  }
  sparkCtx.putImageData(sparkImg, 0, 0, 0, sparkTop, w, h); g.globalAlpha = 1; g.drawImage(sparkArt, 0, sparkTop, w, h, -L, sparkTop * SPARK_K, w * SPARK_K, h * SPARK_K);
}
function drawTroop(cam, y) {
  swoops = swoops.filter(q => clock - q.t < FLIT + 0.4); if (!sim.showing) { if (!swoops.length) return; }
  const t = sim.troop ? Math.min(sim.troop.t, SKILL.mod.show) : SKILL.mod.show, on = sim.showing, open = Math.min(1, t / 0.5) * Math.min(1, (SKILL.mod.show - t) / 0.5);
  g.globalCompositeOperation = 'lighter';
  sparkStart();
  if (on) {
    g.globalAlpha = open * (0.2 + 0.07 * Math.sin(clock * 4)); stamp(GLOW, W / 2 - L + 60, 250, 7);                    // แสงนวลกลางฝูงแทนลำแสง
    for (let i = 0; i < 46; i++) { const s = i * 0.618 % 1, x = wrap(i * 173 + clock * (26 + 40 * s), W + 80) - L - 40, yy = 40 + i * 0.755 % 1 * 460 + 18 * Math.sin(clock * 1.7 + i); spark(x, yy, 0.12 + 0.16 * s, open * (0.3 + 0.55 * Math.max(0, Math.sin(clock * 3.1 + i * 2.3)))); }   // ละอองหิ่งห้อยระยิบทั้งจอ
    for (let i = 0; i < TROOP; i++) for (let n = 2; n >= 0; n--) { const [x, yy, k] = troopAt(i, Math.max(0, t - n * 0.045), y); spark(x, yy, (n ? 0.2 : i % 8 ? 0.3 : 0.65) * k, (n ? 0.3 / n : 0.75 + 0.25 * Math.sin(clock * 7 + i * 2)) * Math.min(1, t * 5)); }
  }
  for (const q of swoops) {
    const age = clock - q.t, tx = q.x - cam, ty = GROUND - q.y;
    if (age < FLIT) for (let n = 3; n >= 0; n--) { const u = Math.max(0, age - n * 0.022) / FLIT, v = u * u * (3 - 2 * u), hump = 90 * Math.sin(v * Math.PI) * q.bend; spark(q.fx + (tx - q.fx) * v, q.fy + (ty - q.fy) * v - hump, n ? 0.22 : 0.42, n ? 0.4 / n : 1); }
    else { const u = (age - FLIT) / 0.4; spark(tx, ty, 0.4 + 0.7 * u, 0.7 * (1 - u)); for (let i = 0; i < 6; i++) { const a = i * 1.047 + q.bend * 3; spark(tx + 62 * Math.sqrt(u) * Math.cos(a), ty + 62 * Math.sqrt(u) * Math.sin(a) + 24 * u * u, 0.15 * (1 - u) + 0.04, 1 - u); } }
  }
  sparkEnd();
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  if (on) for (let i = 0; i < TROOP; i += 8) { const [x, yy, k] = troopAt(i, t, y); mid(FLY.fast[Math.floor(clock / 0.05 + i) % 4], x, yy, (0.66 + 0.2 * (i % 3) / 2) * k); }
}
function drawClouds(cam) { for (const [i, t] of sim.covers) { const x = (i + 0.5) * TILE - cam, u = (sim.time - t) / 0.09; if (u >= 0 && x > -L - 80 && x < W) if (sim.ice.has(i)) mid('pet23_effect_' + (u < 4 ? Math.floor(u) : 4 + Math.floor(clock / 0.12 + i) % 4), x, GROUND - 40, 1.2); else mid('pet49_effect1_' + Math.min(3, Math.floor(u)), x, GROUND + 20 - 7 * Math.sin(Math.min(1, u / 5) * Math.PI), 1.04); } }
function draw(between = 1) {
  if (sim.fever) { g.setTransform(ratio, 0, 0, ratio, L * ratio, 0); g.imageSmoothingQuality = 'medium'; sim.view = W - L - COOKIE_X; drawBonus(between); return glare(); }
  const x = sim.px + (sim.x - sim.px) * between, y = sim.py + (sim.y - sim.py) * between, cam = x - COOKIE_X;
  g.setTransform(ratio, 0, 0, ratio, L * ratio, 0); g.imageSmoothingQuality = 'medium';
  sim.view = W - L - COOKIE_X; sim.hub = W / 2 - L + 60 - COOKIE_X;
  if (sim.phase !== phase) { if (!(phase === 'fall' && sim.phase === 'frozen')) since = sim.time; phase = sim.phase; }
  if (!trail[0] || trail[0].x !== x) { trail.unshift({ x, y, hot: phase === 'aim' || phase === 'lance' || sim.cookie === 'ch33' && sim.blast > 0 }); trail.length = Math.min(trail.length, 90); }
  if (warm.length) g.drawImage(warm.pop(), -L, 0, 8, 8);   // ส่งภาพทุกแผ่นเข้าการ์ดจอตั้งแต่หน้าเมนู เฟรมละแผ่น ระหว่างเล่นจึงไม่สะดุด
  backdrop(x); finaleSky(); opening(cam);
  if (shake > 0.3 && !calm) g.translate(Math.sin(clock * 90) * shake, Math.cos(clock * 70) * shake * 0.6);
  const obstacles = [], from = cam - L - 170, to = cam + W + 170;
  for (let i = sim.firstObstacle; i < sim.obstacles.length && sim.obstacles[i].x < to; i++) if (sim.obstacles[i].x > from) obstacles.push(sim.obstacles[i]);
  for (const o of obstacles) if (o.hang) drawObstacle(o, o.x - cam, o.x - x);
  for (let i = Math.floor((cam - L) / TILE) - 1; i * TILE < cam + W; i++) {
    const k = sim.tileAt((i + 0.5) * TILE), tx = (i + 0.5) * TILE - cam, skin = THEMES[sim.sceneAt(i * TILE)].key + '_';
    const up = Math.min(1, Math.max(0, (sim.time - (sim.fills.get(i) ?? -9)) / 0.28));                    // หลุมที่ถูกปิด พื้นเด้งขึ้นมาจากข้างล่าง
    if (k !== '0' && k !== '~') pic(skin + 'tb1', tx, GROUND - 6 + 120 + 200 * (1 - up) ** 2 - 14 * Math.sin(up * Math.PI));
    else if (sim.holes.has(i)) { const t = sim.time - sim.holes.get(i); if (t < 0.9) { const u = Math.max(0, t); g.save(); g.translate(tx, GROUND - 6 + 60 + 1500 * u * u); g.rotate(u * (i % 2 ? 1.1 : -1.1)); pic(skin + 'tb1', 0, 60); g.restore(); } }   // พื้นที่จรวดทุบแตกร่วงลงไป
    else if (RAW[(sim.home(i * TILE) ?? 0) / TILE % RAW.length] === 'c') {                                // พื้นยุบ: เข้าใกล้แล้วถล่มลงใน 0.5 วินาที
      const t = Math.max(0, (720 - (i + 0.5) * TILE + x) / sim.fastAt(x) / 0.5); if (t < 1.3) pic(skin + 'tb1', tx + (t ? Math.sin(clock * 60 + i) * 2 : 0), GROUND - 6 + 120 + 260 * t * t);
    }
  }
  shade(0.35); drawBeams(cam); drawClouds(cam);
  for (let i = Math.floor((cam - L) / TILE) - 1; i * TILE < cam + W; i++) {   // แท่นลอยไม่มืดตามฉากฟินาเล่ จะได้เห็นชัด
    const k = sim.tileAt((i + 0.5) * TILE), tx = (i + 0.5) * TILE - cam, skin = THEMES[sim.sceneAt(i * TILE)].key + '_';
    if (k === ':' || k === '~') pic(skin + 'fh', tx, GROUND - PLATFORM - 6 + ATLAS[skin + 'fh'][7]);
  }
  const extras = huge => { for (const it of sim.extra) if (!it.got && it.x < to && !'TJ'.includes(it.k) && huge === !!((it.loot || it.purse) && 'ab'.includes(it.k)) && (g.globalAlpha = sim.raid && it.arms ? 0.55 : 1)) drawExtra(it, (it.px ?? it.x) + (it.x - (it.px ?? it.x)) * between - cam); g.globalAlpha = 1; };
  extras(true);                                              // หมียักษ์เหรียญยักษ์ที่บอสจี้มา อยู่หลังหนาม ไม่บังอันตราย
  for (const o of obstacles) if (!o.hang) drawObstacle(o, o.x - cam, o.x - x);
  for (let i = sim.firstItem; i < sim.items.length && sim.items[i].x < to; i++) if (!sim.items[i].got) drawItem(sim.items[i], sim.items[i].x - cam);
  if (sim.words.length) drawWords(cam);
  extras(false); if (sim.raid) drawGate(cam);
  for (const { potion: p } of sim.pets) if (p) drawPotion(p.px + (p.x - p.px) * between - cam, GROUND - p.py - (p.y - p.py) * between);
  drawWin(cam, y, false); drawHerd(true); drawTroop(cam, y); drawEffects(cam, y, false); drawEffects(cam, y, true); drawBooms(cam); drawPillar(y); for (const it of sim.extra) if ('TJ'.includes(it.k) && !it.got) drawGuardItem(it, it.x - cam); drawMates(cam, between); drawRival(cam, between); drawBoss(cam, between); drawLives(cam, y); drawBombs(cam, between); flame(cam); aura(y); drawHerd(false);
  { const u = (clock - finAt) / 0.9; if (u < 1) { g.globalAlpha = 0.9 * (1 - u); stamp(GOLD, COOKIE_X, GROUND - y - 70, 3 + 2 * u); g.save(); g.translate(COOKIE_X, GROUND - y - 70); g.rotate(clock); stamp(RAYS(), 0, 0, 0.7 + 0.9 * soft(u)); g.restore(); g.globalAlpha = 1; } }
  const p = pose();
  // กะพริบแบบจางเข้าออกช่วงที่ยังชนไม่ได้
  g.globalAlpha = sim.safe && !sim.hurt && sim.state === 'run' && !sim.mighty ? 0.65 + 0.35 * Math.sin(clock * 24) : 1;
  const squash = sim.grounded && sim.landed < 0.12 && !sim.sliding ? 0.035 * Math.sin(sim.landed / 0.12 * Math.PI) : 0;
  g.save(); g.translate(COOKIE_X, GROUND - y); if (tilt) { g.translate(0, -14); g.rotate(tilt); g.translate(0, 14); } g.scale(1 + squash, 1 - squash); pic(p, 0, 0, big); g.restore(); g.globalAlpha = 1;
  if (sim.cookie === 'ch33' || broke) drawShield(cam, y); else guardK = 0;
  if (mode === 'play' && sim.state === 'run') skillGauge(y);
  g.setTransform(ratio, 0, 0, ratio, L * ratio, 0); weather(); drawHurts(); drawPops(cam);
  drawWin(cam, y, true); drawBanner(); hud(); glare();
}

// ---------- เสียง
let ac, buffers = {}, muted = store.get('muted') === '1', lastPlay = {};
const tune = f => { const a = new Audio(`assets/${f}.ogg`); a.loop = true; a.volume = 0.45; return a; }, bgm = tune('bgm'), fevers = SKIES.map((_, i) => tune('fever' + i));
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
function music(on) { const now = sim.fever ? fevers[sim.fever.n] : bgm; for (const a of [bgm, ...fevers]) if (a !== now || !on || muted) a.pause(); if (on && !muted) now.play().catch(() => {}); }
function setMuted(m) { muted = m; store.set('muted', m ? '1' : '0'); $('sound').textContent = m ? 'เปิดเสียง' : 'ปิดเสียง'; music(mode === 'play'); }

// ---------- สถานะเกม
function panel(title, button, rows) {
  $('title').textContent = title; $('go').textContent = button; $('go').disabled = false;
  const shop = mode === 'ready'; $('panel').firstElementChild.classList.toggle('shop', shop); $('shelf').hidden = !shop; $('relay').hidden = !shop; $('home').hidden = shop; $('raid').hidden = !shop; $('home').textContent = { ask: 'จบรอบนี้', over: 'เลือกคุกกี้' }[mode] || 'กลับหน้าหลัก'; $('result').hidden = !rows; $('keys').hidden = shop || !!rows;
  $('result').replaceChildren(...(rows || []).flatMap(([a, b]) => [['dt', a], ['dd', b]].map(([tag, s]) => { const e = document.createElement(tag); e.textContent = s; return e; })));
  describe(); $('panel').hidden = false; $('go').focus({ preventScroll: true });
}
// คุกกี้ผลัด: เลือกเปิดปิดได้ที่หน้าหลัก จำค่าไว้  ปิด = วิ่งตัวเดียวทั้งด่าน
let relay = store.get('relay') !== '0';
function setRelay(on) { relay = on; store.set('relay', on ? '1' : '0'); $('relay').setAttribute('aria-checked', on); $('relay').querySelector('b').textContent = on ? 'เปิด' : 'ปิด'; }
let auto = store.get('auto') === '1';                          // เล่นต่ออัตโนมัติ: พลังหมดแล้วคืนชีพวิ่งต่อเลยไม่ถาม
function setAuto(on) { auto = on; sim.auto = on && !raid; store.set('auto', on ? '1' : '0'); $('auto').setAttribute('aria-checked', on); $('auto').querySelector('b').textContent = on ? 'เปิด' : 'ปิด'; }
const BONUS_ON = false;                                       // โบนัสไทม์ปิดไว้ก่อน: ไม่มีเยลลี่ตัวอักษร แถบ และฉากโบนัส  เปิดกลับ = true
let modOn = store.get('skill') !== 'old';                      // พิทาชิโอ: เวอร์ชันแก้เป็นค่าเริ่มต้น  ปิด = ดั้งเดิมตามเกม
function setMod(on) { modOn = on; sim.mod = on; store.set('skill', on ? 'new' : 'old'); $('mod').setAttribute('aria-checked', on); $('mod').querySelector('b').textContent = on ? 'เวอร์ชันแก้' : 'ดั้งเดิม'; describe(); }
const held = () => mode === 'pause' || mode === 'ask', lap = () => Math.floor(sim.mile / LENGTH) + 1;     // held = รอบนี้ยังไม่จบ
// ชุดคุกกี้: เปลี่ยนชุด = ชี้ท่าของตัวนั้นไปที่แผ่นภาพของชุด ทุกที่ที่วาดตัวนั้น (วิ่ง เพื่อน ผลัดตัว) จึงเปลี่ยนตามหมด
const SUITS = COSTUMES, plain = {}, faces = {}, suitsOf = id => SUITS.filter(s => s.who === id);
const wearing = id => { const key = store.get('suit.' + id) ?? suitsOf(id)[0]?.key; return suitsOf(id).find(s => s.key === key); };      // ยังไม่เคยเลือก = ชุดแรกที่เพิ่มไว้  '' = ชุดเดิม
function dressUp(id) {
  const suit = wearing(id); for (const s of suitsOf(id)) for (const n of Object.keys(s.frames)) if (n !== 'face') plain[n] ??= ATLAS[n];
  for (const n of Object.keys(plain)) if (n.startsWith(id + '_')) ATLAS[n] = suit?.frames[n] ? [...suit.frames[n], PAGES.length + SUITS.indexOf(suit)] : plain[n];
}
for (const s of SUITS) ATLAS[s.file] = [...s.frames.face, PAGES.length + SUITS.indexOf(s)];
function nextSuit() { const list = ['', ...suitsOf(cookie).map(s => s.key)]; store.set('suit.' + cookie, list[(list.indexOf(wearing(cookie)?.key ?? '') + 1) % list.length]); dressUp(cookie); faces[cookie]?.(); describe(); }
function describe() { $('dress').hidden = mode !== 'ready' || !suitsOf(cookie).length; $('dress').querySelector('b').textContent = wearing(cookie)?.name ?? 'ดั้งเดิม'; $('mod').hidden = mode !== 'ready' || cookie !== 'ch33'; const e = document.querySelector('.item[data-id=ch33] span'); if (e) e.textContent = modOn ? 'มีโล่กันชน พุ่งไวและไกล ไม่ตกหลุม เก็บใบไม้ในลำแสงได้คะแนนก้อนโต' : CAST.ch33[1]; }
let raid = false;                                              // รอบนี้เป็นโหมดสู้บอสไหม
function reset() { sim = new Sim(cookie); if (raid) sim.startRaid(); banner = null; finAt = dodgeAt = critAt = dribbleAt = -9; hurts = []; dribble = 0; trophy = 'cane'; sim.bonus = BONUS_ON; sim.brave = true; sim.mod = modOn; sim.loop = sim.ask = true; sim.auto = auto && !raid; $('auto').style.display = raid ? 'none' : ''; swoops = []; booms = []; lives = []; record = false; glareAt = -9; later = []; robbed = null; glyphAt = won = -9; tierK = 0; broke = null; guardK = 0; blastWas = 0; pillarAt = refillAt = -9; letterAt = { t: -9, n: 0 }; pops = []; shards = []; fx = []; trail = []; flock = []; flames = []; hearts = []; sky = []; show = []; dusk = gloom = 0; phase = ''; throwAt = hitAt = -9; shown = 1; big = 1; shake = 0; if (!relay) sim.mateWait = Infinity; }
function home() {                                            // เลิกรอบนี้ กลับไปเลือกคุกกี้ใหม่
  if (mode === 'ask') return finish(); if (mode !== 'pause' && mode !== 'over') return;
  mode = 'ready'; raid = false; reset(); panel('เลือกคุกกี้', 'เริ่มวิ่ง');
}
function start() {
  if (locked) return;
  unlock(); input.clear();
  if (mode === 'ask') sim.resume(); else if (mode !== 'pause') { reset(); bgm.currentTime = 0; sound('start'); }
  mode = 'play'; debt = 0; $('panel').hidden = true; music(true);
}
function pause() {
  if (mode !== 'play' || sim.state !== 'run') return;
  mode = 'pause'; keep(); input.clear(); music(false); panel('หยุดพัก', 'เล่นต่อ');
}
let record = false;
function keep() { const key = raid ? 'raid.best' : 'best', best = Number(store.get(key)) || 0; if (sim.score > best) { record = true; store.set(key, sim.score); } if (raid && sim.beaten > (Number(store.get('raid.most')) || 0)) store.set('raid.most', sim.beaten); return best; }   // จดสถิติ (เล่นต่ออัตโนมัติไม่มีหน้าจบรอบ จึงจดตอนคืนชีพและหยุดพักด้วย)
function finish() {
  const ask = mode === 'play' && sim.state === 'tired' && !raid, best = keep(); mode = ask ? 'ask' : 'over';   // พลังหมด: ถามก่อนว่าจะเล่นต่อจากจุดเดิมไหม
  input.clear();
  panel(ask ? 'พลังหมดแล้ว เล่นต่อไหม?' : { win: 'ถึงเส้นชัยแล้ว', tired: 'จบรอบนี้', fell: 'ตกหลุม' }[sim.state], ask ? 'ต่อจากจุดเดิม' : raid ? 'สู้อีกครั้ง' : 'วิ่งอีกครั้ง', [
    ...raid ? [['ไปถึง', `รอบที่ ${sim.round + 1}`], ['ล้มบอสได้', `${sim.beaten} ตัว`], ['ล้มได้มากที่สุด', `${store.get('raid.most') || 0} ตัว`]] : [],
    [record ? 'คะแนน (สถิติใหม่)' : 'คะแนน', sim.score.toLocaleString()], ['สถิติสูงสุด', Math.max(best, sim.score).toLocaleString()],
    ['เหรียญ', sim.coins.toLocaleString()], ...raid ? [] : [['ระยะทาง', (lap() > 1 ? `รอบที่ ${lap()} · ` : '') + Math.floor(sim.mile % LENGTH / LENGTH * 100) + '%']],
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
    if (ev.ev === 'swoop') { const [fx, fy] = troopAt(Math.floor(Math.random() * TROOP), sim.troop ? sim.troop.t : 0, sim.y); swoops.push({ x: ev.x, y: ev.y, t: clock, fx, fy, bend: Math.random() * 2 - 1 }); return; }
    if (ev.ev === 'coin') effect(seq('effect06_coin_', 4), 0.07, ev, { k: 1.6 });
    if (ev.ev === 'petBoom') { booms.push({ x: ev.x, y: ev.y, k: 1.7, t: clock }); for (const [x, y] of ev.at) if (Math.abs(x - ev.x) > 50) booms.push({ x, y, k: 1.05, t: clock + Math.abs(x - ev.x) / 3000 }); shake = Math.max(shake, 6); sound('blast'); }
    if (ev.ev === 'caneThrow') { booms.push({ x: ev.x, y: ev.y, k: ev.kind === 'big' ? 1.3 : 0.9, t: clock }); effect(seq('ov_game_eff_or_', 2), 0.09, ev, { k: 2 }); shake = Math.max(shake, ev.kind === 'big' ? 8 : 4); sound('throw'); if (ev.kind === 'big') sound('blast'); return; }
    if (ev.ev === 'dodge') { dodgeAt = clock; sound('item'); return; }
    if (ev.ev === 'beam') { shake = Math.max(shake, 5); sound('blast'); return; }
    if (ev.ev === 'charge') { effect(seq('ov_game_eff_wh_', 2), 0.09, ev, { k: 2.4 }); sound('slide'); sound('mad'); return; }
    if (ev.ev === 'step') { effect(seq('effect14_bump_', 3, 1), 0.08, ev, { k: 1.7 }); shake = Math.max(shake, 6); sound('smash'); sound('jump'); return; }
    if (ev.ev === 'perk') { effect(seq('effect20_full_', 4), 0.08, ev, { k: 2 }); if (ev.k === 'heart') refillAt = clock; sound(ev.k === 'heart' ? 'bigenergy' : 'fever'); return; }
    if (ev.ev === 'bounty') { pops.push({ s: '+' + ev.n.toLocaleString('en'), x: sim.x + 260, y: 250, t: clock + 0.3 }); return; }
    if (ev.ev === 'bossLife') { lives.push({ dx: ev.dx, n: ev.n, t: clock }); return; }
    if (ev.ev === 'clash') { for (let i = 0; i < 3; i++) booms.push({ x: ev.x + 50 * Math.cos(i * 2.1), y: ev.y + 50 * Math.sin(i * 2.1), k: 1.3, t: clock + i * 0.07 }); shake = 9; sound('blast'); return; }
    if (ev.ev === 'sting') { if (clock - stungAt > (sim.raid ? 0.18 : 0.05)) { stungAt = clock; effect(seq('ov_game_eff_wh_', 2), 0.08, ev, { k: 1.3 }); sound('bear'); } return; }
    if (ev.ev === 'stomp') { effect(seq('effect14_bump_', 3, 1), 0.08, ev, { k: 1.5 }); shake = Math.max(shake, 7); sound('smash'); }
    if (ev.ev === 'pound') { for (let i = 0; i < ev.n; i++) effect(seq('effect14_bump_', 3, 1), 0.09, { x: ev.x + (i - (ev.n - 1) / 2) * TILE, y: 10 }, { k: 1.9 }); booms.push({ x: ev.x, y: 40, k: 0.9 + 0.3 * ev.n, t: clock }); shake = Math.max(shake, 7 + ev.n); sound('smash'); sound('blast'); return; }
    if (ev.ev === 'drop') { const at = { x: ev.x, y: 10 }; later.push({ t: clock + DROP, f: () => { effect(seq('effect14_bump_', 3, 1), 0.08, at, { k: 1.7 }); shake = Math.max(shake, 7); sound('smash'); } }); sound('throw'); return; }
    if (ev.ev === 'bossUp') { for (let i = 0; i < 2 + ev.n; i++) booms.push({ x: ev.x + 80 * Math.cos(i * 2.1), y: ev.y + 80 * Math.sin(i * 2.1), k: 1.1, t: clock + i * 0.07 }); shake = Math.max(shake, 7); sound('mad'); return; }
    if (ev.ev === 'steal') { robbed = { coin: ev.coin, n: ev.n, t: clock }; pops.push({ s: '-' + ev.n.toLocaleString('en'), x: ev.x - 60, y: 190, t: clock }); effect(seq('ov_game_eff_ye_', 2), 0.09, ev, { k: 2.6 }); sound('mad'); sound('coin'); return; }
    if (ev.ev === 'ally') { effect(seq('ov_game_eff_ye_', 2), 0.09, ev, { k: 1.8 }); sound(ev.id === 'ch28' ? 'throw' : 'item'); }
    if (ev.ev === 'bossHit') { const n = ev.kind; if (n === 'bomb' || n === 'ch28' || n === 'cane') booms.push({ x: ev.x, y: ev.y, k: 1.3, t: clock }); else effect(n === 'ch37' ? seq('ch37_effect1_', 6, 1) : n === 'ch530' ? art('ch530_effect01_', '50-53') : seq('effect20_full_', 4), 0.08, ev, { k: n === 'skill' || n === 'jelly' ? 1 : 1.5 }); if (sim.raid) { const e = ['bomb', 'ch28', 'cane'].includes(n) ? booms.at(-1) : fx.at(-1); if (e) e.k *= n === 'stomp' ? 1 : 0.6; } if (n !== 'skill' && n !== 'jelly') { shake = Math.max(shake, sim.raid ? 2 : 4); sound('smash'); } wound(ev); }
    if (ev.ev === 'bonusSkill') { effect(seq('effect20_full_', 4), 0.08, null, { k: 2 }); sound('start'); }
    if (ev.ev === 'snowburst') { effect(seq('effect20_full_', 4), 0.08, ev, { k: 2.6 }); shake = Math.max(shake, 6); sound('blast'); }
    if (ev.ev === 'ice') { effect(art('ch530_effect01_', '50-53'), 0.07, ev); shards.push({ x: ev.x - sim.x + COOKIE_X, y: GROUND - ev.y, t: clock }); }
    if (ev.ev === 'shatter') { effect(art('ch530_effect01_', '50-53'), 0.075, ev, { k: 1.25 }); effect(art('ch530_effect01_', '45-48'), 0.1, { x: ev.x + 20, y: ev.y + 70 }, { k: 1.4 }); shake = Math.max(shake, 2); sound('smash'); }
    return;
  }
  if (typeof ev !== 'string') return collected(ev);
  if (ev === 'end' || ev === 'win') { endAt = clock; music(false); }
  if (ev === 'jump2') effect(seq('effect_double_jump_', 3), 0.07, { x: sim.x - 20, y: sim.y + 10 }, { back: true });
  if (ev === 'hit') { shake = 12; hitAt = clock; effect(seq('effect14_bump_', 3, 1), 0.08, { x: sim.x + 50, y: sim.y + 80 }); }
  if (ev === 'lit') effect(art('ch529_effect_', '18-22'), 0.08, null, { dx: 40, dy: 70 });
  if (ev === 'change') { flock = []; effect(art('ch529_effect_', '71-74'), 0.12, null, { dy: 90 }); }
  if (ev === 'back') effect(art('ch529_effect_', '75-78'), 0.1, null, { dy: 90 });
  if (ev === 'pack') { sound('fever'); return; }
  if (ev === 'mad') startShow();
  if (ev === 'tier') effect(seq('effect20_full_', 4), 0.08, null, { k: 1.6 });
  if (ev === 'throw') throwAt = sim.time;
  if (ev === 'fever' || ev === 'feverEnd') {
    glareAt = clock; fx = []; pops = []; trail = []; flames = []; hearts = []; music(true);
    if (ev === 'fever') { fevers[sim.fever.n].currentTime = 0; } else effect(seq('effect20_full_', 4), 0.08, null, { k: 2.4 });
  }

  const pillar = () => { pillarAt = clock; };                // เสาแสงลงมาที่ปลายหอกตอนตั้งท่า
  if (ev === 'aim') pillar();
  if (ev === 'lance') { shake = Math.max(shake, sim.dash ? 6 : 3); if (phase !== 'aim') pillar(); if (sim.dash) effect(seq('effect20_full_', 4), 0.06, null, { dx: 100, dy: 58, k: 2.2 }); }
  if (ev === 'refill') { refillAt = clock; for (const d of [-26, 0, 26]) hearts.push({ x: COOKIE_X + d, y: GROUND - sim.y - 70 - Math.abs(d), t: clock + Math.abs(d) * 0.002 }); effect(seq('effect15_bigbottle1_', 6), 0.06, null, { k: 0.9 }); sound('energy'); return; }
  if (ev === 'swarm') { effect(seq('effect20_full_', 4), 0.08, null, { k: 2.4 }); sound('fever'); sound('mad'); return; }
  if (ev === 'finisher') { finAt = clock; banner = { t: clock, life: 1.1, big: 'ท่าพิฆาต!', tone: '#ffe14d' }; sound('fever'); sound('giant'); return; }
  if (ev === 'block') { broke = { x: sim.x, y: sim.y + 66, t: clock }; sound('giant'); shake = Math.max(shake, 4); return; }
  if (ev === 'leech') { sound('energy'); effect(seq('ov_game_eff_pi_', 2), 0.09, { x: sim.foe.x, y: 150 }, { k: 2.2 }); return; }
  if (ev === 'fallen') { shake = Math.max(shake, 7); sound('smash'); return; }
  if (ev === 'risen') { banner = { t: clock, life: 1.4, small: sim.foe.def.name, big: 'ลุกขึ้นมาอีกครั้ง!', tone: '#b8f06a' }; shake = Math.max(shake, 7); sound('mad'); return; }
  if (ev === 'boss' && sim.raid) banner = { t: clock, life: 2.1, small: sim.round && !(sim.beaten % BOSSES.length) ? `เริ่มรอบที่ ${sim.round + 1} บอสทุกตัวเก่งขึ้น` : `บอสตัวที่ ${sim.beaten + 1}`, big: sim.foe.def.name, tone: sim.round && !(sim.beaten % BOSSES.length) ? '#ff9a7a' : undefined };
  if (ev === 'bossDown') trophy = sim.foe.def.shot;
  if (ev === 'boss') { bossShown = 1; shake = Math.max(shake, 6); sound('ch01jump'); sound('mad'); return; }
  if (ev === 'bossDown') { for (let i = 0; i < 5; i++) booms.push({ x: sim.foe.x + 70 * Math.cos(i * 1.9), y: 120 + 80 * Math.sin(i * 1.9), k: 1.5, t: clock + i * 0.09 }); effect(seq('effect20_full_', 4), 0.09, { x: sim.foe.x, y: 130 }, { k: 3 }); won = clock; wonBoom = 0; shake = 10; sound('blast'); sound('win'); return; }
  if (ev === 'rival') { sound('mad'); return; }
  if (ev === 'bossHeal') { sound('energy'); return; }
  if (ev === 'bossSpill') { sound('smash'); shake = Math.max(shake, 5); effect(seq('ov_game_eff_pi_', 2), 0.09, { x: sim.foe.x, y: sim.foe.y + 150 }, { k: 2.4 }); return; }
  if (ev === 'bossGone') { sound('slide'); return; }
  if (ev === 'lap') { sound('start'); return; }
  if (ev === 'guard') { broke = { x: sim.x, y: sim.y + 66, t: clock }; guardK = 0; sound('giant'); return; }
  if (ev === 'bless') { effect(seq('ch33_effect4_', 5), 0.13, { x: sim.x - 10, y: sim.y + 120 }); hearts.push({ x: COOKIE_X, y: GROUND - sim.y - 60, t: clock }); }
  if (sim.cookie === 'ch33' && (ev === 'rocket' || ev === 'rescued')) { effect(seq('ch33_effect4_', 5), 0.12, null, { dy: 90, k: 1.3 }); if (ev === 'rocket') shake = 4; }
  else if (ev === 'rocket') { effect(seq('pet36_effect1_', 5), 0.1, { x: sim.x, y: 30 }, { k: 1.6 }); shake = 6; }
  if (ev === 'rescued' && sim.cookie !== 'ch33') effect(seq('pet36_effect2_', 6, 1), 0.09, { x: sim.x + 40, y: sim.y + 60 }, { k: 2 });
  if (ev === 'revive') { keep(); effect(seq('effect20_full_', 4), 0.08, null, { k: 3 }); effect(['effect16_bigbottle2_0'], 0.4, null, { k: 1.5 }); hearts.push({ x: COOKIE_X, y: GROUND - sim.y - 60, t: clock }); pops.push({ art: LABEL.N, x: sim.x + 60, y: GROUND - sim.y - 100, t: clock }); sound('bigenergy'); }
  if (ev === 'special') { effect(seq('effect20_full_', 4), 0.09, null, { k: 3 }); sound('bigenergy'); }
  if (ev === 'storm') effect(art('ch530_effect01_', '62-66'), 0.12, null, { dy: 80 });
  if (ev === 'spikes') for (const d of [420, 1000]) effect(art('ch530_effect02_', '5-15'), 0.12, { x: sim.x + d + 400, y: 262 }, { back: true });
  if (ev === 'meow') return;                                  // แมวเสกถี่ ไม่ต้องมีเสียงทุกครั้ง
  sound({ potion: 'item', bridge: 'smash', suck: 'magnet', spit: 'blast', fete: 'item', call: 'item', friends: 'start', jump2: 'jump', party: 'start', change: 'giant', storm: 'blast', throwMad: 'mad', petReady: 'item', tier: 'item', rocket: 'blast', dash: 'mad', sunk: 'hit', rescued: 'cherry', revive: 'start', gem: 'item', feverEnd: 'start', aim: 'item', lance: 'blast', bless: 'energy' }[ev] || ev);
}
const SOUND = { J: 'blast', y: 'blast', 1: 'jelly', 3: 'bear', I: 'bear', 4: 'coin', P: 'coin', a: 'big', b: 'bigcoin', M: 'energy', N: 'bigenergy', D: 'blast', E: 'giant', F: 'magnet', V: 'item', $: 'throw', Z: 'bigenergy', u: 'lamb', L: 'lamb', w: 'lamb', x: 'bear', m: 'energy', X: 'bear', Y: 'bear', C: 'bear', S: 'bear', B: 'item', q: 'bear', c: 'bigcoin', e: 'energy' };
const SPARK = { x: 'bl', m: 'pi', 1: 'bl', 3: 'ye', I: 'pi', 4: 'wh', P: 'ye', V: 'or', Z: 'pi', w: 'wh', u: 'wh', X: 'bl', Y: 'bl', C: 'pi', S: 'ye', B: 'or', q: 'bl' };
const LABEL = { e: 'effect01_shield_text', J: 'effect01_shield_text', y: 'effect01_shield_text', M: 'effect01_shield_text', N: 'effect01_shield_text', D: 'effect03_invincible_text', E: 'effect04_biggest_text', F: 'effect05_magnet_text', G: 'effect06_coin_text', H: 'effect07_sjelly_text' };
function collected(it) {
  if (it.k === 'l') { effect(seq('ov_game_eff_ye_', 2), 0.09, it, { k: it.lit ? 2 : 1 }); if (it.lit && clock - leafPop > 0.09) leafPop = clock, pops.push({ s: '+' + (ITEM.l.score + SKILL.mod.lit).toLocaleString('en'), x: it.x + 60, y: GROUND - it.y - 40, t: clock }); sound('bear'); return; }
  if (it.k === 'A') { letterAt = { t: clock, n: it.n }; effect(seq('ov_game_eff_bonus', 3), 0.08, it, { k: 1.4 }); if (sim.letters === 9) { effect(seq('ov_game_eff_bonus_all_', 9), 0.09, null, { dx: 160, dy: 230, k: 1.3 }); sound('fever'); } else sound('item'); return; }
  const d = ITEM[it.k], onScreen = () => sim.items.slice(sim.firstItem, sim.firstItem + 200).filter(i => i.x < sim.x + W);
  if (SPARK[it.k]) effect(seq(`ov_game_eff_${SPARK[it.k]}_`, 2), 0.09, it);
  else if (it.k === 'L') { if (!sim.riding && flock.length < sim.count) { flock.push({ c: colour(it), from: it.x - sim.x, t: clock }); effect(art('ch529_effect_', '43-46'), 0.07, it); } }
  else if (LABEL[it.k]) { effect(seq('effect15_bigbottle1_', 6), 0.08, it); if (d.energy) hearts.push({ x: it.x - sim.x + COOKIE_X, y: GROUND - it.y, t: clock }); if (it.k === 'N') effect(['effect16_bigbottle2_0'], 0.3, null, { k: 1.3 }); }
  else effect(it.k === 'a' ? seq('jelly_big_effect_', 5) : seq('jelly_big_effect_', 4, 1), 0.07, it);
  if (LABEL[it.k]) pops.push({ art: LABEL[it.k], x: it.x, y: GROUND - it.y, t: clock });
  if (it.k === 'B' && it.big) { effect(seq('ch28_effect1_', 6, 1), 0.07, it, { k: 2.2 }); shake = Math.max(shake, 3); sound('cherry'); }
  if (it.k === 'H') effect(seq('effect07_sjelly_', 6), 0.07, null, { k: 1.6 });
  if (it.k === '#') for (const i of onScreen()) if (i.got === it.got) effect(seq('effect20_full_', 4), 0.07, i);
  if (d.score && !SPARK[it.k] && !LABEL[it.k] && !(sim.raid && it.k === '$')) pops.push({ s: '+' + (it.loot || it.purse || d.score).toLocaleString('en'), x: it.x + 60, y: GROUND - it.y - 40, t: clock });
  sound(SOUND[it.k] || 'item');
}
// วาดไม่ทันต่อเนื่องราว 2 วินาที = ลดความคมทีละขั้น  ลดแล้วไม่ช่วยก็คืนค่าเดิมและเลิกลอง (เครื่องล็อก 30 เฟรมไว้เอง)
const pace = { sum: 0, n: 0, was: 0, off: false };
function lighten(ms) {
  if (pace.off || mode !== 'play' || ms > 90) return;
  pace.sum += ms; if (++pace.n < 100) return; const avg = pace.sum / pace.n; pace.sum = pace.n = 0;
  if (pace.was) { if (avg > pace.was * 0.92) { sharp = Math.min(2, sharp + 0.3); pace.off = true; resize(); return; } pace.was = 0; }
  if (avg > 20 && sharp > 1.2) { pace.was = avg; sharp = Math.max(1.1, Math.min(sharp, devicePixelRatio || 1) - 0.3); resize(); }
}
function frame(now) {
  lighten(now - last);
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
  ch33: ['พิทาชิโอ', 'พุ่งทะลุทุกอย่างเป็นระยะแล้วฟื้นพลัง มีหิ่งห้อยคอยช่วย'],
  ch37: ['ชีสเค้ก', 'เก็บบัตรเชิญครบ 18 ใบจุดพลุเหรียญ มีลุ้นรอบจดหมายใหญ่ เก็บครบ 10 ใบได้พลุฟินาเล่ · แมวเหมียวชีสวางเหรียญแมวและคาบจดหมายมาให้'],
  ch28: ['เชอร์รี่', 'จุดพลุเชอร์รี่เป็นรูปต่าง ๆ ยิ่งไม่ชนยิ่งอลังการ ตกหลุมได้ขี่จรวด กดค้างเพื่อบินขึ้น'],
  ch529: ['ดอกปุยฝ้าย', 'พาลูกแกะครบ 5 ตัว ได้ขี่แกะยักษ์พุ่งชนทุกอย่าง · สโนว์บอลปล่อยขวดของขวัญและโปรยหิมะ'],
  ch530: ['ราชินีน้ำแข็ง', 'ปล่อยดาวหิมะแช่แข็งสิ่งกีดขวางให้แตกเป็นกองหิมะ ครบ 6 ครั้งเรียกพายุน้ำแข็ง · เกล็ดหิมะสร้างสะพานข้ามหลุมและดูดเยลลี่'],
};
function choose(id) {
  if (mode === 'play' || held()) return;           // ระหว่างวิ่ง เปลี่ยนตัวด้วยการเก็บคุกกี้ที่วิ่งอยู่ข้างหน้า
  cookie = id; store.set('cookie', id); if (sim.cookie !== id) { sim.setCookie(id); phase = sim.phase; flock = []; throwAt = -9; }
  for (const b of $('cast').children) { const on = b.dataset.id === id; b.setAttribute('aria-pressed', on); b.lastChild.textContent = on ? 'เลือกแล้ว' : 'เลือก'; }
  describe(); glideTo(spotOf(id));
}
function next(d = 1) { if (mode !== 'ready') return; const ids = Object.keys(CAST), n = ids.length; choose(ids[(ids.indexOf(cookie) + d + n) % n]); }
const TONE = { ch33: '#a9cf74', ch37: '#f3bd4a', ch28: '#ee8080', ch529: '#c9b1e0', ch530: '#86c4f0' };
function buildCast() {
  for (const [id, [name, skill]] of Object.entries(CAST)) {
    const b = document.createElement('button'), face = canvas(500, 372), c = face.getContext('2d'), add = (tag, s) => { const e = document.createElement(tag); e.textContent = s; b.append(e); };
    const put = (art, x, y, k) => { const [sx, sy, w, h, , , , , page] = ATLAS[art]; c.drawImage(sheets[page], sx, sy, w, h, x - w * k / 2, y - h * k / 2, w * k, h * k); };
    c.imageSmoothingQuality = 'high'; faces[id] = () => { const suit = wearing(id); c.clearRect(0, 0, 500, 372); c.globalAlpha = 0.55; put('shop_product_bg_light', 250, 186, 2); c.globalAlpha = 1; const art = suit ? suit.file : id + '_shop'; put(art, 250, 188, 344 / ATLAS[art][3]); }; faces[id]();
    b.type = 'button'; b.className = 'item'; b.dataset.id = id; b.style.setProperty('--tone', TONE[id]); b.append(face); add('strong', name); add('span', skill); add('em', 'เลือก'); b.onclick = () => choose(id); $('cast').append(b);
  }
  choose(CAST[store.get('cookie')] ? store.get('cookie') : 'ch33');
}
// แถวการ์ดเลื่อนเอง เพราะหน้าเว็บปิดการเลื่อนของเบราว์เซอร์ไว้ และมือถือแนวตั้งหมุนจออยู่  ปัดแล้วไหลต่อตามแรงและหยุดตรงการ์ด
const shelf = $('cast'); let grab = null, dragged = false, glide = 0;
const along = e => turned ? e.clientY : e.clientX, limit = () => shelf.scrollWidth - shelf.clientWidth;
const middle = b => Math.min(limit(), Math.max(0, b.offsetLeft - shelf.offsetLeft + b.offsetWidth / 2 - shelf.clientWidth / 2)), spotOf = id => { const b = [...shelf.children].find(e => e.dataset.id === id); return b ? middle(b) : 0; };
function edges() { $('back').hidden = shelf.scrollLeft < 4; $('more').hidden = shelf.scrollLeft > limit() - 4; }
function glideTo(to, time = 320) {
  const from = shelf.scrollLeft, t0 = performance.now(), run = ++glide; to = Math.min(limit(), Math.max(0, to));
  const step = now => { if (run !== glide) return; const u = time ? Math.min(1, Math.max(0, (now - t0) / time)) : 1; shelf.scrollLeft = from + (to - from) * (1 - (1 - u) ** 3); edges(); if (u < 1) requestAnimationFrame(step); }; step(t0);
}
const page = d => glideTo(shelf.scrollLeft + d * shelf.children[0].offsetWidth * 2);
shelf.addEventListener('pointerdown', e => { if (e.button || grab) return; glide++; dragged = false; grab = { id: e.pointerId, at: along(e), from: shelf.scrollLeft, last: along(e), t: e.timeStamp, v: 0 }; });
document.addEventListener('pointermove', e => {
  if (!grab || e.pointerId !== grab.id) return; const p = along(e), dt = e.timeStamp - grab.t;
  if (!dragged && Math.abs(p - grab.at) < 8) return; dragged = true; shelf.classList.add('drag'); shelf.scrollLeft = grab.from - (p - grab.at); edges();
  if (dt > 0) { grab.v += ((p - grab.last) / dt - grab.v) * 0.5; grab.last = p; grab.t = e.timeStamp; }
});
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, e => {
  if (!grab || e.pointerId !== grab.id) return; const v = e.timeStamp - grab.t > 80 ? 0 : grab.v; grab = null; shelf.classList.remove('drag'); if (!dragged) return;
  const to = shelf.scrollLeft - v * 260, stops = [0, limit(), ...[...shelf.children].map(middle)]; glideTo(stops.reduce((a, b) => Math.abs(b - to) < Math.abs(a - to) ? b : a), 380); setTimeout(() => { dragged = false; });
});
shelf.addEventListener('click', e => { if (dragged) { e.stopPropagation(); e.preventDefault(); } }, true);     // ปัดแล้วปล่อยบนการ์ดไม่นับเป็นการเลือก
shelf.addEventListener('dragstart', e => e.preventDefault()); shelf.addEventListener('scroll', edges);
shelf.addEventListener('wheel', e => { if (e.ctrlKey) return; e.preventDefault(); glideTo(shelf.scrollLeft + (e.deltaY || e.deltaX) * 1.6, 180); }, { passive: false });
new ResizeObserver(() => glideTo(spotOf(cookie), 0)).observe(shelf);
$('back').onclick = () => page(-1); $('more').onclick = () => page(1);

// ---------- ควบคุม
const input = {
  jump: false, slide: false, pointers: new Map(),
  press(k) { this[k] = true; if (k === 'jump') { sim.jump(); sim.hold(true); } else sim.slide(true); },
  release(k) { this[k] = false; if (k === 'slide') sim.slide(false); else sim.hold(false); },
  clear() { this.pointers.clear(); this.release('jump'); this.release('slide'); },
};
// ---------- PIN: ถามครั้งแรกครั้งเดียว จำไว้ในเครื่องนั้น เปลี่ยนรหัสเมื่อไรจะถามใหม่  เปลี่ยนรหัสได้ตรงนี้ (ตัวเลขล้วน กี่หลักก็ได้)
const PIN = '845215';
let locked = true, typed = '';
function letIn() { locked = false; $('lock').hidden = true; $('panel').inert = false; }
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
  store.set('pin', PIN); letIn();
}
for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'ล้าง', '0', 'ลบ']) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = k; if (k.length > 1) b.className = 'word'; b.onclick = () => pinKey(k); $('pad').append(b);
}
showPin(); if (store.get('pin') === PIN) letIn(); else $('lock').hidden = false;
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
  if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && mode === 'ready') { e.preventDefault(); next(e.code === 'ArrowLeft' ? -1 : 1); return; }
  if (KEYS[e.code] && mode === 'play') { e.preventDefault(); if (!e.repeat) input.press(KEYS[e.code]); }
});
addEventListener('keyup', e => { if (KEYS[e.code] && mode === 'play') { e.preventDefault(); input.release(KEYS[e.code]); } });
// ---------- จอสัมผัสและเมาส์: นิ้วอยู่ฝั่งไหนปุ่มนั้นทำงาน เลื่อนนิ้วข้ามฝั่งปุ่มเปลี่ยนตามทันที ใช้ได้หลายนิ้วพร้อมกัน
function spot(p) {                                           // จุดบนจอ -> พิกัดเกม แม้จอถูกหมุนหรือแตะขอบดำนอกภาพ
  const r = stage.getBoundingClientRect(), u = turned ? (p.clientY - r.top) / r.height : (p.clientX - r.left) / r.width, v = turned ? (r.right - p.clientX) / r.width : (p.clientY - r.top) / r.height;
  return [u * W - L, v * H];
}
function finger(id, p, down) {
  if (down) lift(id);                                        // เลขนิ้วถูกใช้ซ้ำ แต่ตอนยกครั้งก่อนเบราว์เซอร์ไม่ได้บอก: นับเป็นการแตะใหม่เสมอ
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
$('go').onclick = start; $('raid').onclick = () => { raid = true; start(); }; $('home').onclick = home; $('relay').onclick = () => setRelay(!relay); setRelay(relay); $('auto').onclick = () => setAuto(!auto); setAuto(auto); $('dress').onclick = nextSuit; $('mod').onclick = () => setMod(!modOn); setMod(modOn); $('sound').onclick = () => setMuted(!muted);

setMuted(muted);
const layers = [...THEMES, ...SKIES].flatMap(t => t.layers);
const files = [...PAGES, ...SUITS.map(s => s.file), 'bosses']; for (const [n, v] of Object.entries(BOSS_ART)) ATLAS[n] = [...v, files.length - 1]; Promise.all([...files, ...layers.map(b => b.file)].map(n => load(`assets/${n}.png`))).then(all => {
  // แกะภาพลงผืนผ้าใบไว้ตั้งแต่โหลด สลับตัวกลางทางจะได้ไม่สะดุด
  sheets = all.splice(0, files.length).map(i => { const c = canvas(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); return c; });
  layers.forEach((b, i) => prepare(b, all[i])); resize(); warm = [...sheets, ...layers.map(b => b.art)]; Object.keys(CAST).forEach(dressUp); buildCast(); mode = 'ready'; panel('เลือกคุกกี้', 'เริ่มวิ่ง'); requestAnimationFrame(frame);
}, e => { $('title').textContent = 'โหลดภาพไม่ได้: ' + e.message; });
