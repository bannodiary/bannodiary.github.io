// กติกาของเกม: ด่าน การเคลื่อนที่ การชน คะแนน (ไม่ยุ่งกับภาพและเสียง จึงทดสอบด้วย node test.js ได้)
// หน่วยเป็นพิกเซลของจอ 1138x640 = 2 เท่าของหน่วยในเกม ตำแหน่ง y คือความสูงจากพื้น (ขึ้น = บวก)
// ค่าที่กำกับว่า "ตามเกม" มาจากตาราง InnerSystemConfig, CRXPlatformStatData และ JellyStatData
if (typeof module !== 'undefined') globalThis.PARTS = require('./level.js').PARTS;

const TILE = 120, DT = 1 / 120;
const RUN_SPEED = 600, JUMP_W = 300, JUMP_H = 160, JUMP2_H = 170;       // ตามเกม
const HEAD = 124, FEET = 20, SLIDE_H = 54, PLATFORM = 120;              // ตามเกม
const DRAIN = 3, HIT_COST = 40, BOOST = 230;                          // หน่วยพลังตามเกม: ลดต่อวินาที, เสียต่อการชน (InnerSystemConfig), พลังเสริมระดับ 50 ให้คุกกี้ทุกตัว (upgrade01_50)
const SAFE_TIME = 2, HURT_TIME = 0.5;
const POWER = { blast: 2.2, giant: 3.4, magnet: 2.8 };                  // วินาที ตามเกม

// พื้น: 0 หลุม  : พื้นที่มีแท่นลอย  ~ หลุมที่มีแท่นลอย  ตัวอื่นคือพื้นธรรมดา (อาจมีสิ่งกีดขวาง)
const RAW = PARTS.map(p => p[1]).join(''), LEVEL = RAW.replace(/c/g, '0');   // c = พื้นยุบ ถล่มเป็นหลุมก่อนเราไปถึง
const LENGTH = LEVEL.length * TILE;
const tileAt = x => LEVEL[Math.floor(x / TILE)] || '1';
const partAt = x => PARTS[Math.min(PARTS.length - 1, Math.max(0, Math.floor(x / TILE / 12)))];
const speedAt = x => RUN_SPEED * partAt(x)[0], sceneAt = x => partAt(x)[3];

// สิ่งกีดขวาง: ครึ่งกว้าง, สูง หรือ hang = ห้อยลงมา
const OBSTACLE = {
  2: { half: 18, top: 80 }, 3: { half: 26, top: 160 }, a: { half: 18, top: 80, pop: true }, b: { half: 26, top: 160, pop: true },
  v: { half: 20, top: 40 }, 4: { half: 44, hang: true }, g: { half: 44, hang: true }, o: { half: 44, hang: true }, p: { half: 44, hang: true }, r: { half: 44, hang: true },
};
const mix = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
// ขอบล่างของสิ่งที่ห้อยอยู่ เมื่อคุกกี้อยู่ห่าง d พิกเซล
function hangY(o, d) {
  const speed = speedAt(o.x);
  if (o.k === 'g') return mix(600, 70, (720 - d) / speed / 0.2);        // หล่นลงมา
  if (o.k === 'o') return mix(400, 0, (800 - d) / speed / 2);           // ค่อย ๆ ลง
  if (o.k === 'p') return mix(0, 140, (800 - d) / speed / 2);           // ค่อย ๆ ขึ้น
  return o.k === 'r' ? 300 : 70;
}
const popped = d => d < 510;                                            // หนามโผล่ เตือนที่ 750 แล้วขึ้นที่ 510

// ชนิดเยลลี่: คะแนน, เหรียญ, รัศมีเก็บ
const ITEM = {
  1: { score: 200, r: 24 }, 3: { score: 564, r: 24 }, I: { score: 858, r: 24 }, 4: { score: 120, coins: 1, r: 24 }, P: { score: 372, coins: 10, r: 24 },
  a: { score: 5000, r: 50 }, b: { score: 780, coins: 100, r: 50 }, M: { score: 2000, energy: 10, r: 32 }, N: { score: 5000, energy: 40, r: 40 },
  D: { score: 300, power: 'blast', r: 32 }, E: { score: 300, power: 'giant', r: 32 }, F: { score: 300, power: 'magnet', r: 32 },
  G: { score: 300, r: 32 }, H: { score: 300, r: 32 }, '#': { score: 720, r: 32 },
};

// ของที่ความสามารถสร้างขึ้น
Object.assign(ITEM, {
  V: { score: 5000, r: 32 },                                              // ชีสเค้ก: บัตรเชิญ
  Z: { score: 15000, r: 46 },                                             // ชีสเค้ก: จดหมายพิเศษรอบฟินาเล่
  u: { score: 7000, r: 32 },                                              // ปุยฝ้าย: กองเยลลี่ตอนเก็บแกะ
  L: { score: 0, r: 66 }, w: { score: 19000, r: 32 },                     // ปุยฝ้าย: ลูกแกะหลับ, เยลลี่ขนแกะ
  X: { score: 14500, r: 40 }, Y: { score: 14500, r: 40 },                 // ราชินีน้ำแข็ง: เยลลี่ผลึก
});

// คุกกี้: พลังตามระดับ 8 ในตาราง EquipmentDataCookieRun (ผู้กล้า ระดับ 1)
const COOKIES = {
  ch01: { energy: 100 }, ch37: { energy: 160 }, ch39: { energy: 160 }, ch529: { energy: 160 }, ch530: { energy: 185 },
};
// ความสามารถ เวลาเป็นวินาที ระยะเป็นพิกเซล
// ch37 ch39 ใช้จำนวนและเวลาจากตารางเกม  ch529 ch530 ใช้ค่าจาก ../source/cookie_skill.py
const SKILL = {
  ch37: { need: 18, every: 0.34, party: 5.4, shot: 0.24, fuse: 0.45, size: 104, last: 190,
    rare: 10, fast: 0.4, luck: 0.33, sure: 3, grand: 9.6, wide: 0.62, big: 150, huge: 225, rain: 2.5  },    // เก็บบัตรเชิญครบ 18 ใบ จรวดพุ่งขึ้นแตกเป็นดอกเหรียญ
  ch39: { ride: 4000, rise: 560, sink: 520, top: 290 },                                                   // กินยาแล้วขี่คลื่น 2000 หน่วย
  ch529: { need: 5, every: 5.6, lit: 0.4, change: 0.65, ride: 9.5, back: 0.7, wool: 10, herd: 12, gift: 24 },
  ch530: { need: 6, every: 3, fall: 0.5, comets: 4, gap: 0.12, frozen: 0.45, big: 1.1, storm: 5.5, far: 840, snow: 0.034, spike: 1.2 },
};

// รูปพลุเหรียญ [ขวา, ขึ้น, ชนิดเหรียญ] รัศมีเป็น 1  P = ทอง 4 = เงิน
const ring = (n, r, k, turn = 0) => Array.from({ length: n }, (_, i) => { const a = (i + turn) / n * 2 * Math.PI; return [r * Math.sin(a), r * Math.cos(a), k]; });
// เส้นหักมุม: วางเหรียญระยะเท่ากันตามเส้น n เหรียญ
const path = (n, k, pts, close = true) => {
  const p = close ? [...pts, pts[0]] : pts, len = p.slice(1).map((b, i) => Math.hypot(b[0] - p[i][0], b[1] - p[i][1])), all = len.reduce((a, b) => a + b, 0);
  return Array.from({ length: n }, (_, m) => { let d = all * m / (close ? n : n - 1), i = 0; while (i < len.length - 1 && d > len[i]) d -= len[i++]; const f = Math.min(1, d / len[i]); return [p[i][0] + (p[i + 1][0] - p[i][0]) * f, p[i][1] + (p[i + 1][1] - p[i][1]) * f, k]; });
};
const corners = (n, inner) => Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI, r = i % 2 ? inner : 1; return [r * Math.sin(a), r * Math.cos(a)]; });
const curve = (n, k, f) => path(n, k, Array.from({ length: 180 }, (_, i) => f(i / 90 * Math.PI)));
const heart = (n, r, k) => curve(n, k, a => [r * Math.sin(a) ** 3, r * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]);
const petals = (n, k, m) => curve(n, k, a => { const r = 0.62 + 0.42 * Math.abs(Math.cos(m * a / 2)); return [r * Math.sin(a), r * Math.cos(a)]; });
const SHAPES = [
  [[0, 0, 'P'], ...ring(6, 0.42, 'P'), ...petals(22, '4', 5)],        // ดอกไม้
  [...path(20, 'P', corners(5, 0.5)), ...ring(5, 0.3, '4')],                                               // ดาว
  [...heart(20, 1, 'P'), ...heart(9, 0.48, '4')],                                                          // หัวใจ
  [0, 1, 2, 3].flatMap(arm => Array.from({ length: 6 }, (_, i) => { const a = arm * Math.PI / 2 + i * 0.3, r = 0.2 + i * 0.165; return [r * Math.sin(a), r * Math.cos(a), arm % 2 ? 'P' : '4']; })),   // กังหัน
  [...ring(16, 0.92, 'P'), ...ring(4, 0.24, '4', 0.5).map(([a, b, k]) => [a, b - 0.25, k]), [-0.36, 0.32, '4'], [0.36, 0.32, '4'], [-0.95, 0.95, 'P'], [0.95, 0.95, 'P'], [-0.62, 1.05, 'P'], [0.62, 1.05, 'P']],   // หน้าหมี
  [...ring(17, 1, 'P'), ...ring(10, 0.62, '4'), ...ring(4, 0.25, 'P', 0.5)],                               // วงแหวนสามชั้น
  [...path(12, 'P', [[0.1, 0], [0.55, 0.85], [1.05, 0.7], [0.85, 0.05]]), ...path(12, 'P', [[-0.1, 0], [-0.55, 0.85], [-1.05, 0.7], [-0.85, 0.05]]), ...path(7, '4', [[0.15, -0.2], [0.75, -0.25], [0.5, -0.85]]), ...path(7, '4', [[-0.15, -0.2], [-0.75, -0.25], [-0.5, -0.85]])],   // ผีเสื้อ
  [...path(24, 'P', [[-1, -0.65], [-1, 0.6], [-0.5, 0], [0, 0.95], [0.5, 0], [1, 0.6], [1, -0.65]]), [-0.5, -0.3, '4'], [0, -0.3, '4'], [0.5, -0.3, '4']],     // มงกุฎ
  [...path(18, '4', [[0, -1], [-1, 0.25], [-0.55, 0.8], [0.55, 0.8], [1, 0.25]]), ...path(5, 'P', [[-0.6, 0.25], [0.6, 0.25]], false), [-0.25, -0.2, 'P'], [0.25, -0.2, 'P'], [0, -0.5, 'P']],   // เพชร
  [...ring(18, 1, 'P'), [-0.35, 0.3, '4'], [0.35, 0.3, '4'], ...Array.from({ length: 6 }, (_, i) => { const a = -1.1 + i * 0.44; return [0.6 * Math.sin(a), -0.55 * Math.cos(a), '4']; })],   // หน้ายิ้ม
];
const FINALE = [                                                                                         // ลูกยักษ์ปิดท้าย สุ่มหนึ่งแบบ
  [...heart(34, 1, 'P'), ...heart(22, 0.68, '4'), [0, 0.1, 'b']],
  [...path(35, 'P', corners(5, 0.5)), ...ring(12, 0.38, '4'), [0, 0, 'b']],
  [[0, 0, 'b'], ...ring(14, 0.45, '4'), ...petals(42, 'P', 6)],
];

// พลุฟินาเล่ b = เหรียญใหญ่ (100) แทรกในเหรียญทองเล็ก
const at = (n, r, turn = 0) => ring(n, r, 'b', turn);
const GRAND = [
  [[0, 0, 'b'], ...at(5, 0.68), ...petals(30, 'P', 5).map(([a, b, k]) => [a * 1.18, b * 1.18, k])],            // ดอกไม้เหรียญใหญ่
  [...at(5, 1), ...path(20, 'P', corners(5, 0.5)).filter(([a, b]) => Math.hypot(a, b) < 0.78), ...ring(5, 0.25, '4')],         // ดาวยอดเหรียญใหญ่
  [...heart(32, 1.12, 'P'), [-0.42, 0.38, 'b'], [0.42, 0.38, 'b'], [0, -0.25, 'b']],                       // หัวใจ
  [...ring(24, 0.98, 'P'), [-0.85, 0.95, 'b'], [0.85, 0.95, 'b'], [0, -0.2, 'b'], [-0.42, 0.32, '4'], [0.42, 0.32, '4'], [-0.42, -0.6, '4'], [0, -0.72, '4'], [0.42, -0.6, '4']],   // หน้าหมีหูเหรียญใหญ่
  [...path(28, 'P', [[-1.05, -0.8], [-1.05, 0.4], [-0.5, -0.1], [0, 0.6], [0.5, -0.1], [1.05, 0.4], [1.05, -0.8]]), [-1.05, 0.75, 'b'], [0, 0.95, 'b'], [1.05, 0.75, 'b'], [0, -0.45, 'b']],   // มงกุฎ
];
const HUGE = [[0, 0, 'b'], ...ring(12, 0.33, '4'), ...at(8, 0.6), ...ring(24, 0.86, 'P'), ...petals(48, 'P', 8).map(([a, b, k]) => [a * 1.06, b * 1.06, k])];

// แม่เหล็ก: ไกลดูดเบา ใกล้ดูดแรงขึ้น
// คุกกี้ผลัด: รอกี่วินาทีจึงออกมา (ตอนเริ่ม, หลังผลัด, หลังข้ามไป), โอกาสที่ตัวเก่าวิ่งนำให้เก็บคืน, ตัวที่ไม่ออกมาเอง
const RELAY = { first: 8, again: 16, missed: 9, lead: 0.25, never: ['ch01', 'ch39'] };
const MAGNET_R = 300, pull = (far, late, speed) => Math.max(700 - 450 * far / MAGNET_R, late ? speed + 160 : 0);   // late = เลยตัวไปแล้ว ให้ตามทันเสมอ

function buildLevel() {
  const obstacles = [], items = [];
  [...LEVEL].forEach((k, i) => { if (OBSTACLE[k]) obstacles.push({ k, ...OBSTACLE[k], x: (i + 0.5) * TILE, hit: 0, smash: false }); });
  PARTS.forEach((p, i) => {
    if (p[2]) for (const s of p[2].split(' ')) { const [c, r, k] = s.split(','); items.push({ k, x: i * 12 * TILE + (+c + 1) * 30, y: 24 + 24 * r, got: 0 }); }
  });
  items.sort((a, b) => a.x - b.x);
  return { obstacles, items };
}

class Sim {
  constructor(cookie = 'ch01', rand = Math.random) {
    Object.assign(this, buildLevel()); this.extra = [];                    // extra = ของที่ความสามารถสร้างขึ้น
    this.x = this.px = 0; this.y = this.py = 0; this.vy = 0; this.time = 0;       // px py = ตำแหน่งก้าวก่อน ใช้วาดภาพให้ลื่น
    this.cookie = cookie; this.energy = this.maxEnergy; this.resetSkill(); this.score = 0; this.coins = 0; this.hits = 0;
    this.grounded = true; this.jumps = 0; this.sliding = false; this.slideHeld = false; this.held = false; this.buffer = 0;
    this.blast = 0; this.giant = 0; this.magnet = 0;
    this.safe = 0; this.hurt = 0; this.airTime = 0; this.landed = 9; this.state = 'run';   // run | tired | fell | win
    this.firstItem = 0; this.firstObstacle = 0; this.events = [];
    this.view = 908; this.rand = rand; this.mate = this.rest = null; this.mateWait = RELAY.first; this.parties = 0;             // parties = ปาร์ตี้ปกติที่ผ่านมาโดยยังไม่ได้ฟินาเล่, mate = คุกกี้ที่วิ่งอยู่ข้างหน้า, rest = ตัวเก่าที่หยุดพัก
  }
  get maxEnergy() { return COOKIES[this.cookie].energy + BOOST; }
  get bridge() { return this.cookie === 'ch529' && (this.riding || this.phase === 'back'); }      // บนแกะยักษ์ไม่ตกหลุม
  get busy() { return !!(this.blast || this.riding || ['back', 'party', 'storm'].includes(this.phase)); }
  get riding() { return this.phase === 'change' || this.phase === 'ride'; }                       // ขี่แกะยักษ์หรือขี่คลื่น
  get mighty() { return !!(this.blast || this.giant || this.riding || this.phase === 'storm' || this.phase === 'party'); }  // ชนอะไรก็พัง
  get speed() { return speedAt(this.x) * (this.blast ? 1.7 : this.riding ? 1.5 : this.hurt ? 0.5 : 1); }
  resetSkill() { this.phase = ''; this.timer = 0; this.clock = 0; this.count = 0; this.combo = 0; this.beat = 0; this.frozen = []; this.rockets = []; this.spikes = this.flakes = 0; this.herd = []; this.lambWait = 0.4; this.special = this.grand = false; }
  go(phase, timer) { if (phase === 'change') this.gather(); this.phase = phase; this.timer = timer; this.events.push(phase); }
  // เปลี่ยนตัวกลางทาง: พลังเหลือสัดส่วนเดิม ความสามารถเริ่มนับใหม่
  setCookie(id) { const part = this.energy / this.maxEnergy; this.cookie = id; this.energy = part * this.maxEnergy; this.extra = this.extra.filter(i => i.k !== 'L'); this.resetSkill(); }
  // แรงโน้มถ่วงแปรตามความเร็ว ระยะกระโดดจึงเท่าเดิมทุกช่วง ตรงกับโค้งเยลลี่ในแพทเทิร์น
  get gravity() { return 8 * JUMP_H * (speedAt(this.x) / JUMP_W) ** 2; }
  // มีที่ยืนที่ความสูง h ไหม (เผื่อขอบเท้า 18 พิกเซลให้กระโดดได้ทัน)
  stand(h) { return [-18, 18].some(d => { const k = tileAt(this.x + d); return h ? k === ':' || k === '~' : this.bridge || k !== '0' && k !== '~'; }); }
  jump() { if (this.state === 'run') this.buffer = 0.12; }
  slide(on) { this.slideHeld = on; }
  hold(on) { this.held = on; }                                 // ปุ่มกระโดดถูกกดค้างอยู่ไหม ใช้ตอนโซดาขี่คลื่น
  get flying() { return this.cookie === 'ch39' && this.phase === 'ride'; }
  // พื้นใต้เท้าและข้างหน้าไม่เป็นหลุม จบการขี่ได้ปลอดภัย
  get solid() { return [-18, 18, 90, 160].every(d => !'0~'.includes(tileAt(this.x + d))); }
  // ขี่คลื่น: กดค้างลอยขึ้น ปล่อยลง ไม่ตกหลุม
  fly() {
    const s = SKILL.ch39, want = this.held ? s.rise : -s.sink;
    this.vy += (want - this.vy) * Math.min(1, 9 * DT); this.y += this.vy * DT;
    if (this.y <= 0) { this.y = 0; this.vy = Math.max(0, this.vy); } else if (this.y >= s.top) { this.y = s.top; this.vy = Math.min(0, this.vy); }
    this.grounded = this.y === 0; this.jumps = this.grounded ? 0 : 1; this.airTime = 9; this.buffer = 0; this.sliding = false;
  }

  step() {
    this.px = this.x; this.py = this.y;
    if (this.state !== 'run') { if (this.state === 'fell' && this.y > -900) { this.vy -= this.gravity * DT; this.y += this.vy * DT; } return; }
    this.time += DT; this.landed += DT; this.buffer -= DT;
    for (const k of ['safe', 'hurt', 'blast', 'giant', 'magnet']) this[k] = Math.max(0, this[k] - DT);
    if (this.flying) this.fly();
    if (this.buffer > 0 && this.jumps < 2) {
      this.vy = Math.sqrt(2 * this.gravity * (this.jumps ? JUMP2_H : JUMP_H)); this.jumps++; this.buffer = 0; this.airTime = 0;
      this.twice = !this.grounded && this.leapt; this.leapt = true;         // กดกระโดดสองครั้งจริง ๆ ไม่นับการวิ่งเลยขอบ
      this.grounded = this.sliding = false; this.intent(); this.events.push(this.jumps > 1 ? 'jump2' : 'jump');
    }
    this.x += this.speed * DT;
    if (this.bridge && this.y < 0) { this.y = this.vy = this.jumps = 0; this.grounded = true; }
    if (!this.flying && this.grounded && !this.stand(this.y)) { this.grounded = this.leapt = false; this.jumps = 1; this.airTime = 9; }   // วิ่งเลยขอบ ยังกระโดดได้อีกครั้ง
    if (!this.flying && !this.grounded) {
      const before = this.y, g = this.gravity;
      this.airTime += DT; this.y += this.vy * DT - g * DT * DT / 2; this.vy -= g * DT;
      const h = [PLATFORM, 0].find(h => before >= h && this.y <= h && this.stand(h));
      if (this.vy < 0 && h !== undefined) { this.y = h; this.vy = 0; this.grounded = true; this.jumps = 0; this.landed = 0; this.events.push('land'); }
      else if (this.y < -40) { this.state = 'fell'; this.events.push('end'); return; }
    }
    const slide = this.slideHeld && this.grounded && !this.flying;
    if (slide && !this.sliding) this.events.push('slide');
    this.sliding = slide;

    this.energy -= DRAIN * DT;
    this.skill(); this.runMate();
    this.collect(); this.collide();
    if (this.energy <= 0) { this.energy = 0; if (this.grounded) { this.state = 'tired'; this.events.push('end'); return; } }
    if (this.x >= LENGTH - 2 * TILE && this.grounded) { this.state = 'win'; this.events.push('win'); }
  }
  collect() {
    const { items, x, y } = this, ram = this.bridge, grow = ram ? 1 : this.giant ? 1.9 : 1;
    const top = y + (ram ? 230 : (this.sliding ? SLIDE_H : HEAD) * grow), wide = ram ? 100 : 24 * grow,   // แกะยักษ์เก็บได้เต็มตัว
      mx = x + 10, my = y + 60;
    while (this.firstItem < items.length && items[this.firstItem].x < x - 400) this.firstItem++;
    for (let i = this.firstItem; i < items.length && items[i].x < x + 460; i++) {
      const it = items[i]; if (it.got) continue;
      if (this.magnet || this.busy && ITEM[it.k].energy) {                  // ระหว่างใช้ความสามารถ ยาพลังลอยเข้าหาตัวเอง
        const dx = mx - it.x, dy = my - it.y, far = Math.hypot(dx, dy);
        const own = this.busy && ITEM[it.k].energy;
        if (far < (own ? 420 : MAGNET_R) && far > 1) { const go = Math.min(far, (own ? 2400 : pull(far, dx > 0, this.speed)) * DT) / far; it.x += dx * go; it.y += dy * go; }
      }
      const r = ITEM[it.k].r;
      if (Math.abs(it.x - x) < r + wide && it.y > y - r && it.y < top + r) this.take(it);
    }
    this.collectExtra(x, y, top, wide);
  }
  collectExtra(x, y, top, wide) {
    if (!this.extra.length) return;
    for (const it of this.extra) {
      it.px = it.x; const card = it.k === 'V' || it.k === 'Z';
      if (card) this.glide(it); if (it.awake) this.trot(it); if (it.ball && !it.held) this.bounce(it);
      if (it.from) { if (this.magnet) it.from = null; else this.drift(it); }
      const drawn = this.magnet ? MAGNET_R : this.grand && this.phase && !it.from ? 210 : 0;        // พลุฟินาเล่: เหรียญใกล้ตัวไหลเข้าหาเอง
      it.held = false; if (drawn && !it.got && !card && it.k !== 'L') { const dx = x + 10 - it.x, dy = y + 60 - it.y, far = Math.hypot(dx, dy); if (far < drawn && far > 1) { it.held = true; const go = Math.min(far, pull(far, dx > 0, this.speed) * DT) / far; it.x += dx * go; it.y += dy * go; } }
      const r = ITEM[it.k].r;
      if ((it.ball || it.from && it.from.free) && this.time - it.born < 0.35) continue;                 // เพิ่งพุ่งออกมา ให้ลอยไปข้างหน้าก่อน
      if (!it.got && Math.abs(it.x - x) < r + wide && it.y > y - r && it.y < top + r) this.take(it);
    }
    this.extra = this.extra.filter(it => !it.got && it.x > x - 400 && it.y > -260);
  }
  take(it) {
    const d = ITEM[it.k]; it.got = this.time;
    this.score += d.score; this.coins += d.coins || 0; this.energy = Math.min(this.maxEnergy, this.energy + (d.energy || 0) / 100 * this.maxEnergy);
    this.events.push(it);
    if (it.k === (this.special ? 'Z' : 'V') && this.cookie === 'ch37' && !this.phase) this.count++;
    if (it.k === 'L' && !this.riding && this.count < SKILL.ch529.need) {
      this.count++;                                               // เก็บแกะได้ เยลลี่ปุยฝ้ายพุ่งกระจายแล้วเด้งดึ๋งอยู่กลางฉาก
      for (let i = 0, n = SKILL.ch529.gift; i < n; i++) this.toss(it.x, it.y + 30, 1.9 + 1.7 * i / n, 150 + i * 0.618 % 1 * 190);
    }
    if (d.energy && this.cookie === 'ch39') this.surf();
    if (d.power) this[d.power] = POWER[d.power];
    const ahead = (list, far) => list.filter(o => !o.got && o.x > this.x - 100 && o.x < this.x + far);
    if (it.k === 'H') for (const o of ahead(this.items, 2200)) if (o.k === '1' || o.k === '3') o.k = 'I';                         // เยลลี่เป็นหมีชมพู
    if (it.k === 'G') for (const o of ahead(this.obstacles, 2200)) { o.smash = true; this.coins += 10; this.events.push({ ev: 'coin', x: o.x, y: 50 }); }                           // สิ่งกีดขวางเป็นเหรียญ
    if (it.k === '#') for (const o of ahead(this.items, 880)) this.take(o);                                                       // เก็บทั้งจอ
  }
  collide() {
    const { obstacles, x } = this, power = this.mighty;
    while (this.firstObstacle < obstacles.length && obstacles[this.firstObstacle].x < x - 420) this.firstObstacle++;
    if (this.safe && !power) return;
    const half = this.sliding ? 40 : 16, top = this.y + (this.sliding ? SLIDE_H : HEAD), feet = this.y + (this.sliding ? 0 : FEET);
    for (let i = this.firstObstacle; i < obstacles.length && obstacles[i].x < x + 200; i++) {
      const o = obstacles[i], d = o.x - x;
      if (o.smash || Math.abs(d) >= o.half + half || (o.pop && !popped(d))) continue;
      const low = o.hang ? hangY(o, d) : 0;
      if (o.hang ? top <= low || feet > low + 900 : feet >= o.top) continue;
      if (o.freeze && !power) { this.shatter(o); if (this.cookie === 'ch530') this.count = Math.min(SKILL.ch530.need, this.count + 1); continue; }   // ชนตัวที่แช่แข็งแล้ว = เก็บ ไม่เจ็บ
      o.hit = this.time;
      if (power) { this.smash(o); continue; }
      this.hits++; this.energy -= HIT_COST; this.safe = SAFE_TIME; this.hurt = HURT_TIME; this.events.push('hit');
      return;
    }
  }
  // น้ำแข็งแตก: ผลึกกระเด็นออกมาเป็นเยลลี่ 3 ชิ้น
  shatter(o) {
    const y = o.hang ? 250 : 75; o.smash = o.ice = true; o.hit = this.time; this.events.push({ ev: 'shatter', x: o.x, y });
    for (let i = 0; i < 3; i++) this.spawn(i % 2 ? 'X' : 'Y', o.x + 300 + i * 80, 60 + i * 55, { x: o.x, y, t: 0.4 + i * 0.05, arc: 90, free: true });
  }
  smash(o) {
    o.smash = true; o.hit = this.time; this.score += 500; this.events.push({ ev: 'smash', x: o.x, y: 80 });
    if (this.cookie === 'ch529' && this.riding) for (let i = 0; i < SKILL.ch529.wool; i++) {   // ขนแกะระเบิดกระจายไปข้างหน้า
      const n = ++this.combo; this.spawn('w', o.x + 330 + n * 0.618 % 1 * 640, 45 + n * 0.755 % 1 * 215, { x: o.x, y: 90, t: 0.35 + i * 0.025, arc: 130 });
    }
  }
  // from = จุดที่เยลลี่ลอยออกมา ใช้เวลา t วินาทีจึงถึงที่ arc = ความโค้ง
  spawn(k, x, y, from) { this.extra.push({ k, x: from ? from.x : x, y: from ? from.y : y, got: 0, born: this.time, from, tx: x, ty: y }); }
  // เยลลี่เด้ง: พุ่งไปข้างหน้าด้วยแรง push แล้วค่อย ๆ ช้าลงให้เราไล่ทัน เด้งพื้นไปเรื่อย ๆ เตี้ยลงทีละนิด
  toss(x, y, push, high) { this.spawn('u', x, y); Object.assign(this.extra.at(-1), { ball: true, push, high, vy: Math.sqrt(2 * this.gravity * 0.5 * high), hit: -9 }); }
  bounce(it) {
    const g = this.gravity * 0.5; it.push *= Math.exp(-1.7 * DT); it.x += (0.42 * speedAt(this.x) + it.push * this.speed) * DT;
    const before = it.y, k = tileAt(it.x); it.y += it.vy * DT; it.vy -= g * DT;
    const h = it.vy < 0 && [k === ':' || k === '~' ? PLATFORM + 30 : 0, this.pitAt(it.x) ? 0 : 30].find(h => h && before >= h && it.y < h);
    if (it.y < 0) it.push = -0.42 * speedAt(this.x) / this.speed;                  // เจอหลุม: ร่วงลงไปตรง ๆ
    if (h) { it.y = h; it.high = Math.max(70, it.high * 0.78); it.vy = Math.sqrt(2 * g * it.high); it.hit = this.time; }
  }
  drift(it) {
    const f = it.from, t = Math.min(1, (this.time - it.born) / f.t), e = f.arc ? 1 - (1 - t) ** 2 : t;
    it.x = f.x + (it.tx - f.x) * e; it.y = f.y + (it.ty - f.y) * e + (f.arc || 0) * Math.sin(t * Math.PI) + (f.sway || 0) * Math.sin(t * 9) * (1 - t);
    if (t === 1) it.from = null;
  }
  // บัตรเชิญบินไปทางเดียวกับเราช้า ๆ โบกขึ้นลง พอเข้าใกล้ตัว (หรือในระยะแม่เหล็ก) จะหยุดลอยหนีแล้วพุ่งเข้าหาเราเลย
  glide(it) {
    const t = this.time - it.born, dx = this.x + 10 - it.x, dy = this.y + 60 - it.ty;
    const far = Math.hypot(dx, this.y + 60 - it.y);
    if (it.caught || this.magnet && far < MAGNET_R) {
      it.caught = true; if (far < 1) return;
      const go = Math.min(far, Math.max(dx > 0 ? this.speed + 420 : 330, this.magnet ? pull(far, false, this.speed) : 0) * DT) / far; it.x += dx * go; it.y += (this.y + 60 - it.y) * go; return;
    }
    it.x += speedAt(this.x) * 0.5 * DT; it.y = it.ty + 24 * Math.sin(t * 2.4 + it.born * 5);
    if (dx > -170 && dx < 50 && Math.abs(dy) < 130) it.caught = true;
  }
  // ---------- ฝูงแกะ: เจอสิ่งกีดขวางหรือหลุมก็กระโดด นอกนั้นกระโดดเล่นเอง
  pitAt(x) { return '0~'.includes(tileAt(x)); }
  hop(a, x, ground, high, speed = 0) {
    const g = this.gravity, danger = this.pitAt(x + 50) || this.obstacles.slice(this.firstObstacle, this.firstObstacle + 30).some(o => !o.smash && !o.hang && o.x > x && o.x - x < 120);
    if (a.y <= ground && (danger || (a.wait -= DT) <= 0)) { 
      let h = danger ? 150 : 60 + this.rand() * high; const land = h => x + speed * 2 * Math.sqrt(2 * h / g);
      while (h < 330 && [-40, 0, 40].some(d => this.pitAt(land(h) + d))) h += 10;   // กระโดดให้พ้นหลุม ลงบนพื้นเสมอ
      a.vy = Math.sqrt(2 * g * h); a.wait = 0.1 + this.rand() * 0.9; a.y = ground + 0.01; }
    if (a.y > ground) { const up = a.vy > 0; a.y += a.vy * DT; a.vy -= g * DT; if (a.y <= ground) { a.y = ground; if (this.pitAt(x)) a.wait = 0; } return up && a.vy <= 0; }   // จริงตอนถึงจุดสูงสุด
    return false;
  }
  trot(it) {
    if ([40, 80, 120, 170].some(d => this.pitAt(it.x + d))) it.vx = 0;    // ถึงขอบหลุมก็หยุด กระโดดเล่นอยู่กับที่
    it.x += it.vx * DT; this.hop(it, it.x, 30, 90); }
  lamb(x) {
    while ([-60, 0, 60].some(d => this.pitAt(x + d))) x += 20;                                                     // ลูกแกะในด่าน ส่วนใหญ่วิ่งเล่น บางตัวหลับ
    this.spawn('L', x, 30); const it = this.extra.at(-1); it.c = Math.floor(this.rand() * 5) % 5;
    if (this.rand() < 0.8) Object.assign(it, { awake: true, vx: speedAt(this.x) * (0.2 + this.rand() * 0.35), vy: 0, wait: this.rand() });
  }
  gather() { this.herd = Array.from({ length: SKILL.ch529.herd }, (_, i) => ({ c: i % 5, gap: -330 - i * 45, to: i < 8 ? 235 + i * 78 : 270 + (i - 8) * 165, small: i >= 8, y: 0, vy: 0, wait: this.rand() })); }
  lead() {                                                      // ฝูงแกะวิ่งนำแกะยักษ์ กระโดดแล้วดีดเยลลี่ปุยฝ้ายออกมาเป็นระยะ
    for (const a of this.herd) {
      const want = this.riding ? a.to + 26 * Math.sin(this.time * 1.7 + a.to) : 1300; a.gap += Math.sign(want - a.gap) * Math.min(Math.abs(want - a.gap), 900 * DT);
      const x = this.x + a.gap;
      if (this.hop(a, x, 0, 170, this.speed) && this.phase === 'ride' && !a.small && ++this.combo % 2) for (const p of [0.4, 0.8]) this.toss(x, a.y + 50, p, 110 + this.rand() * 130);
    }
    this.herd = this.herd.filter(a => a.gap < 1250);
  }
  near(from, to) { return this.obstacles.slice(this.firstObstacle, this.firstObstacle + 24).filter(o => !o.smash && !o.hit && o.x > this.x + from && o.x < this.x + to); }

  // ---------- คุกกี้ที่วิ่งอยู่ข้างหน้า: ชนแล้วเปลี่ยนเป็นตัวนั้นพร้อมใช้ความสามารถทันที
  // ตอนกดกระโดด: ตั้งใจหลบคุกกี้ข้างหน้าไหม  ต้องกระโดดสองชั้น (ชั้นเดียว = เก็บเสมอ) และใกล้พอที่จะข้ามได้ = ตั้งใจ  ถ้ามีหลุมหรือสิ่งกีดขวางให้ข้ามอยู่แล้ว ต้องใกล้มากจริง ๆ จึงนับ
  intent() {
    const m = this.mate; if (!m || m.lead || this.busy || !this.twice) return;
    const gap = m.x - this.x, must = this.near(-10, 230).some(o => !o.hang) || [60, 120, 180].some(d => this.pitAt(this.x + d));
    if (gap > -20 && gap < (must ? 120 : 215)) m.under = true;
  }
  runMate() {
    const x = this.x, base = speedAt(x), g = this.gravity, hop = Math.sqrt(2.2 * g * JUMP_H);
    if (this.rest) { this.rest.y = Math.max(0, this.rest.y - 500 * DT); if (this.rest.x < x - 500) this.rest = null; }
    const m = this.mate;
    if (!m) {
      if ((this.mateWait -= DT) > 0 || this.busy || x > LENGTH - 9000) return;
      const ids = Object.keys(COOKIES).filter(id => !RELAY.never.includes(id) && id !== this.cookie);
      this.mate = { id: ids[Math.floor(this.rand() * ids.length)], x: x + this.view + 92, y: 0, vy: 0, grounded: true, lead: false, slide: false }; return;
    }
    m.px = m.x; m.py = m.y;
    const gap = m.x - x, busy = this.busy;
    if (m.lead && gap > 760) m.lead = false;
    // ตั้งใจข้าม: ตัวข้างหน้าผ่อนฝีเท้าพอดีให้เราข้ามพ้นก่อนเท้าแตะพื้น  โดนตัวกันเมื่อไรก็เปลี่ยนตัวเสมอ แม้กระโดดสองชั้น
    if (this.grounded && gap > 60) m.under = false;
    const air = this.grounded ? 0 : (this.vy + Math.sqrt(Math.max(0, this.vy ** 2 + 2 * g * this.y))) / g, dodge = Math.max(0, Math.min(base * 0.78, this.speed - (gap + 130) / Math.max(air, 0.05)));
    m.x += DT * (m.lead ? this.speed + 700 : m.under ? (gap > -80 && air ? dodge : base * 0.3) : busy ? this.speed * (gap < 700 ? 1.3 : 1) : base * (gap > 420 ? 0.6 : 0.78));
    const pit = '0~'.includes(tileAt(m.x + 30)), close = this.obstacles.slice(this.firstObstacle, this.firstObstacle + 30).filter(o => !o.smash && Math.abs(o.x - m.x) < 130);
    m.slide = m.grounded && close.some(o => o.hang);
    if (m.grounded && !m.under && (pit || close.some(o => !o.hang && o.x > m.x))) { m.vy = hop; m.grounded = false; }
    if (!m.grounded) { m.y += m.vy * DT; m.vy -= g * DT; if (m.y <= 0) { m.y = 0; if (pit && !m.under) m.vy = hop; else m.grounded = true; } }
    if (gap < -420) { this.mate = null; this.mateWait = RELAY.missed; }
    else if (!m.lead && !busy && Math.abs(gap) < 46 && this.y < m.y + 110 && m.y < this.y + (this.sliding ? SLIDE_H : HEAD)) this.swap(m.id);
  }
  swap(id) {
    const old = { id: this.cookie, x: this.x, px: this.x, y: Math.max(0, this.y), py: Math.max(0, this.y), vy: 0, grounded: false, slide: false, t: this.time };
    this.setCookie(id); this.energy = Math.min(this.maxEnergy, this.energy + ITEM.M.energy / 100 * this.maxEnergy);   // ผลัดตัวได้พลังเท่ายาขวดเล็ก
    this.mate = this.rest = null; this.mateWait = RELAY.again; this.safe = Math.max(this.safe, 1); this.hurt = 0;
    if (old.id === 'ch39' || this.rand() >= RELAY.lead) this.rest = old; else this.mate = { ...old, lead: true };        // ตัวเก่าหยุดพัก หรือวิ่งนำไปให้เก็บต่อ
    this.events.push({ ev: 'swap', x: this.x, y: this.y + 60, id });
    if (id === 'ch37') { this.go('party', SKILL.ch37.party); this.fired = 0; this.first = Math.floor(this.rand() * 10); }
    if (id === 'ch39') this.surf();
    if (id === 'ch529') this.go('change', SKILL.ch529.change);
    if (id === 'ch530') this.go('storm', SKILL.ch530.big + SKILL.ch530.storm);
    if (id === 'ch01') { this.blast = POWER.blast; this.events.push('blast'); }
  }
  shoot(r) { r.t = SKILL.ch37.fuse; r.ev = 'rocket'; this.rockets.push(r); this.events.push(r); }
  surf() { if (!this.phase) this.events.push('surf'); this.phase = 'ride'; this.timer = this.x + SKILL.ch39.ride; }

  // ---------- ความสามารถของคุกกี้
  skill() {
    const s = SKILL[this.cookie]; if (!s) return;
    const x = this.x, go = (phase, timer) => this.go(phase, timer);
    if (this.cookie === 'ch39') { if (this.phase && x >= this.timer && this.solid) { this.phase = ''; this.safe = Math.max(this.safe, 0.6); this.events.push('surfEnd'); } return; }
    this.clock += DT; this.timer -= DT;

    if (this.cookie === 'ch37') {
      if (this.phase) {
        for (const o of this.near(-60, 420)) this.smash(o);                    // พลุกวาดสิ่งกีดขวางข้างหน้าให้หมด ทั้งรอบปกติและฟินาเล่
        if (this.grand) {
          // พลุฟินาเล่: ลูกใหญ่เรียงต่อกัน เหรียญเล็กผสมเหรียญใหญ่
          if ((this.beat -= DT) <= 0 && this.timer > s.rain + 1) { this.beat += s.wide; const i = this.fired++; this.shoot({ n: i % 3, rich: true, dots: GRAND[(i + this.first) % GRAND.length], size: s.big, x: x + 820, y: i % 2 ? 275 : 200 }); }
          if (this.timer <= s.rain + s.fuse && this.fired >= 0) { this.fired = -1; this.flakes = 0; this.shoot({ n: 2, rich: true, dots: HUGE, size: s.huge, x: x + 1060, y: 250 }); }
          if (this.timer < s.rain && this.timer > 0.4 && this.flakes * 0.045 < s.rain - this.timer) {     // ลูกสุดท้ายแตกแล้วฝนเหรียญโปรยจากฟ้า
            const n = ++this.flakes, to = x + 520 + n * 0.618 % 1 * 760; this.spawn(n % 9 === 5 ? 'b' : 'P', to, 45 + n * 0.755 % 1 * 230, { x: to + 60, y: 620, t: 0.75, sway: 26 });
          }
        } else if ((this.beat -= DT) <= 0 && this.timer > 0.8) {                      // เรียงสองแถวสลับสูงต่ำ แต่ยิงสลับที่กัน พลุจึงไม่ทับกัน
          this.beat += s.shot; const i = this.fired++, at = i - i % 4 + [2, 0, 3, 1][i % 4];
          this.shoot({ n: i % 3, dots: SHAPES[(at * 3 + this.first) % 10], size: s.size, x: x + 760 + (at - i) * s.shot * this.speed, y: at % 2 ? 315 : 130 });
        }
        if (!this.grand && this.timer <= s.fuse + 0.05 && this.fired >= 0) { this.fired = -1; this.shoot({ n: 2, dots: FINALE[Math.floor(this.rand() * 3) % 3], size: s.last, x: x + 1010, y: 225 }); }
        for (const r of this.rockets) if ((r.t -= DT) <= 0) {                // แตกแล้วเหรียญพุ่งจากกลางลูกออกไปเรียงเป็นรูป
          for (const [a, b, k] of r.dots) this.spawn(k, r.x + a * r.size, r.y + b * r.size, { x: r.x, y: r.y, t: 0.38, arc: 1 });
          this.events.push({ ...r, ev: 'boom' });
        }
        this.rockets = this.rockets.filter(r => r.t > 0);
        if (this.timer <= 0) {                                               // จบปาร์ตี้ปกติแล้วสุ่มรอบจดหมายพิเศษ ไม่เกินรอบที่ 3 ต้องได้
          this.phase = ''; this.count = 0; this.clock = 0; if (this.grand) this.parties = 0; else this.parties++;
          this.special = !this.grand && (this.parties >= s.sure || this.rand() < s.luck); this.grand = false; if (this.special) { this.extra = this.extra.filter(i => i.k !== 'V'); this.events.push('special'); }
        }
      } else if (this.count >= (this.special ? s.rare : s.need)) { this.grand = this.special; this.special = false; if (this.grand) this.extra = this.extra.filter(i => i.k !== 'Z'); go('party', this.grand ? s.grand : s.party); this.beat = this.fired = 0; this.first = Math.floor(this.rand() * 10); }
      else if (this.special) { if (this.clock >= s.fast) { this.clock = 0; const n = ++this.combo; this.spawn('Z', x + this.view + 72, 50 + n * 0.414 % 1 * 350); } }
      else if (this.clock >= s.every) {                                    // บัตรเชิญลอยอยู่ทั่วทาง สูงต่ำไม่เท่ากัน
        this.clock = 0; const n = ++this.combo; this.spawn('V', x + this.view + 52, 45 + n * 0.414 % 1 * 385);
      }
      return;
    }
    if (this.cookie === 'ch529') {
      this.lead();
      if (!this.phase || this.phase === 'lit') {
        if (this.phase && this.timer <= 0) this.phase = '';
        if (this.count >= s.need) { this.extra = this.extra.filter(i => i.k !== 'L'); go('change', s.change); }
        else if (this.clock >= s.every) { this.clock = 0; go('lit', s.lit); for (let i = 0; i < 2; i++) this.lamb(x + this.view + 52 + 260 * i); }
        else if ((this.lambWait -= DT) <= 0) { this.lambWait = 2.2 + this.rand() * 1.6; this.lamb(x + this.view + 52); }   // แกะสุ่มโผล่ตามทาง
        return;
      }
      if (this.riding) for (const o of this.near(-60, 190)) this.smash(o);
      if (this.timer > 0) return;
      if (this.phase === 'change') { this.phase = 'ride'; this.timer = s.ride; }
      else if (this.phase === 'ride') { go('back', s.back); this.safe = Math.max(this.safe, 0.8); }
      else if (this.solid) { this.phase = ''; this.clock = 0; this.count = 0; }   // รอให้พ้นหลุมก่อนลงจากแกะ
      return;
    }
    // ch530
    if (!this.phase) {
      if (this.count >= s.need) { go('storm', s.big + s.storm); this.combo = this.beat = this.spikes = this.flakes = 0; }
      else if (this.clock >= s.every) { this.clock = 0; this.comets = Array.from({ length: s.comets }, (_, i) => ({ x: x + 700 + i * 190, y: i % 2 ? 215 : 95, at: this.time + s.fall + i * s.gap })); go('fall', s.fall + (s.comets - 1) * s.gap + 0.02); }
    } else if (this.phase === 'fall') {
      for (const c of this.comets) if (!c.done && this.time >= c.at) {        // ดาวหิมะแตกกลางอากาศ เป็นเยลลี่ผลึกรูปเกล็ดหิมะหกแฉก
        c.done = true; this.events.push({ ev: 'ice', x: c.x, y: c.y }); this.spawn('X', c.x, c.y);
        for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.52; this.spawn(i % 2 ? 'X' : 'Y', c.x + Math.cos(a) * 66, c.y + Math.sin(a) * 66, { x: c.x, y: c.y, t: 0.28, arc: 0.01 }); }
      }
      if (this.timer > 0) return;
      this.frozen = this.near(120, s.far).slice(0, 8); for (const o of this.frozen) o.freeze = true;
      this.phase = 'frozen'; this.timer = s.frozen;
    } else if (this.phase === 'frozen' && this.timer <= 0) {
      const list = this.frozen.filter(o => !o.smash); list.forEach(o => this.shatter(o)); this.frozen = [];
      this.count = Math.min(s.need, this.count + list.length); this.phase = ''; if (list.length) this.events.push('petal');
    } else if (this.phase === 'storm') {
      if (this.timer > s.storm) return;
      const past = s.storm - this.timer, rows = Math.floor(past / s.spike);
      if (rows >= this.spikes && this.timer > 0.8) {                        // น้ำแข็งพุ่งจากพื้นเป็นระลอก พาเยลลี่กระเด็นขึ้นมา
        this.spikes = rows + 1; this.events.push('spikes');
        for (let i = 0; i < 14; i++) this.spawn(i % 2 ? 'X' : 'Y', x + 520 + i * 52, 60 + i * 0.618 % 1 * 230, { x: x + 700 + i * 24, y: 0, t: 0.4 + i * 0.02, arc: 150 });
      }
      for (const o of this.near(40, s.far)) { this.shatter(o); this.score += 65000 + (this.combo ? 30000 : 0); this.combo++; }
      for (this.beat += DT / s.snow; this.beat >= 1 && this.timer > 0.5; this.beat--) {           // หิมะโปรยเป็นเยลลี่ผลึกจากฟ้า เต็มความสูงจอ
        const n = ++this.flakes, to = x + 560 + n * 0.618 % 1 * 1000, up = n * 0.755 % 1; this.spawn(n % 2 ? 'X' : 'Y', to, n % 3 ? 40 + up * 210 : 250 + up * 230, { x: to + 160, y: 600, t: 0.8, sway: 30 });
      }
      if (this.timer <= 0) { this.phase = ''; this.clock = 0; this.count = 0; }
    }
  }
}

if (typeof module !== 'undefined') module.exports = { Sim, RAW, SHAPES, FINALE, GRAND, HUGE, ITEM, COOKIES, SKILL, LEVEL, LENGTH, TILE, DT };
