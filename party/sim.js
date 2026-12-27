// กติกาของเกม: ด่าน การเคลื่อนที่ การชน คะแนน (ไม่ยุ่งกับภาพและเสียง จึงทดสอบด้วย node test.js ได้)
// หน่วยเป็นพิกเซลของจอ 1138x640 = 2 เท่าของหน่วยในเกม ตำแหน่ง y คือความสูงจากพื้น (ขึ้น = บวก)
// ค่าที่กำกับว่า "ตามเกม" มาจากตาราง InnerSystemConfig, CRXPlatformStatData และ JellyStatData
if (typeof module !== 'undefined') Object.assign(globalThis, require('./level.js'));

const TILE = 120, DT = 1 / 120;
const RUN_SPEED = 600, JUMP_W = 300, JUMP_H = 160, JUMP2_H = 170;       // ตามเกม
const HEAD = 124, FEET = 20, SLIDE_H = 54, PLATFORM = 120, EDGE = 36, LEDGE = 40;              // ตามเกม
const DRAIN = 3, HIT_COST = 40, BOOST = 230;                          // หน่วยพลังตามเกม: ลดต่อวินาที, เสียต่อการชน (InnerSystemConfig), พลังเสริมระดับ 50 ให้คุกกี้ทุกตัว (upgrade01_50)
const SAFE_TIME = 2, HURT_TIME = 0.5;
const POWER = { blast: 2.2, giant: 3.4, magnet: 2.8, bears: 3.4 };                  // วินาที ตามเกม

// พื้น: 0 หลุม  : พื้นที่มีแท่นลอย  ~ หลุมที่มีแท่นลอย  ตัวอื่นคือพื้นธรรมดา (อาจมีสิ่งกีดขวาง)
const RAW = PARTS.map(p => p[1]).join(''), LEVEL = RAW.replace(/[cq]/g, '0');   // q = หลุมที่มีของห้อยอยู่ข้างบน  c = พื้นยุบ ถล่มเป็นหลุมก่อนเราไปถึง
const LENGTH = LEVEL.length * TILE;
const tileAt = x => LEVEL[Math.floor(x / TILE) % LEVEL.length] || '1';      // เลยท้ายด่านแล้ววนกลับไปฉากแรก
const partAt = x => PARTS[Math.max(0, Math.floor(x / TILE / 12)) % PARTS.length];
const speedAt = x => RUN_SPEED * partAt(x)[0];
// รอบคี่ใช้ฉากตามด่าน  รอบคู่แพทเทิร์นเริ่มใหม่แต่อยู่ฉากสุดท้ายต่ออีก STAY ท่อน แล้วไล่ฉากย้อนกลับจนถึงฉากแรก รอบถัดไปจึงต่อกันสนิท
const STAY = 40, LAST = PARTS.at(-1)[3];
const sceneAt = x => { const i = Math.max(0, Math.floor(x / TILE / 12)), n = i % PARTS.length; return Math.floor(i / PARTS.length) % 2 ? n < STAY ? LAST : LAST - 1 - Math.floor((n - STAY) / (PARTS.length - STAY) * LAST) : PARTS[n][3]; };

// สิ่งกีดขวาง: ครึ่งกว้าง, สูง หรือ hang = ห้อยลงมา
const OBSTACLE = {
  2: { half: 18, top: 80 }, 3: { half: 26, top: 160 }, a: { half: 18, top: 80, pop: true }, b: { half: 26, top: 160, pop: true },
  v: { half: 20, top: 40 }, 4: { half: 44, hang: true }, g: { half: 44, hang: true }, o: { half: 44, hang: true }, p: { half: 44, hang: true }, r: { half: 44, hang: true }, q: { half: 44, hang: true }, z: { half: 44, hang: true },
};
// ของที่ค่อย ๆ โตหรือหดตอนเราเข้าใกล้: [ใช้รูปแบบไหน, ขนาดตอนแรก, เริ่มเปลี่ยนที่ระยะเท่าไร]
const GROW = { x: ['2', 0.5, 600], y: ['3', 0.5, 600], '!': ['4', 0.5, 600], '@': ['2', 1.3, 1000], '#': ['3', 1.3, 1000] };
const mix = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
// ขอบล่างของสิ่งที่ห้อยอยู่ เมื่อคุกกี้อยู่ห่าง d พิกเซล
function hangY(o, d) {
  const speed = speedAt(o.x);
  if (o.k === 'g') return mix(600, 70, (720 - d) / speed / 0.2);        // หล่นลงมา
  if (o.k === 'o') return mix(400, 0, (800 - d) / speed / 2);           // ค่อย ๆ ลง
  if (o.k === 'p') return mix(0, 140, (800 - d) / speed / 2);           // ค่อย ๆ ขึ้น
  return o.k === 'r' || o.k === 'q' ? 300 : o.k === 'z' ? 180 : 70;
}
const popped = d => d < 510;                                            // หนามโผล่ เตือนที่ 750 แล้วขึ้นที่ 510

// ชนิดเยลลี่: คะแนน, เหรียญ, รัศมีเก็บ
const ITEM = {
  1: { score: 300, r: 24 }, 3: { score: 850, r: 24 }, I: { score: 1300, r: 24 }, 4: { score: 180, coins: 1, r: 24 }, P: { score: 560, coins: 10, r: 24 },
  a: { score: 7500, r: 50 }, b: { score: 1200, coins: 100, r: 50 }, M: { score: 3000, energy: 30, r: 32 }, N: { score: 7500, energy: 40, r: 40 },
  D: { score: 500, power: 'blast', r: 32 }, E: { score: 500, power: 'giant', r: 32 }, F: { score: 500, power: 'magnet', r: 32 },
  G: { score: 500, r: 32 }, H: { score: 500, r: 32 }, '#': { score: 1100, r: 32 },
};

// ของที่ความสามารถสร้างขึ้น
Object.assign(ITEM, {
  V: { score: 20000, r: 32 },                                              // ชีสเค้ก: บัตรเชิญ
  Z: { score: 80000, r: 46 },                                             // ชีสเค้ก: จดหมายพิเศษรอบฟินาเล่
  u: { score: 9500, r: 32 },                                              // ปุยฝ้าย: กองเยลลี่ตอนเก็บแกะ
  L: { score: 0, r: 66 }, w: { score: 26000, r: 32 },                     // ปุยฝ้าย: ลูกแกะหลับ, เยลลี่ขนแกะ
  C: { score: 2500, r: 32 }, S: { score: 4000, r: 32 }, B: { score: 12000, r: 36 },   // เชอร์รี่: เยลลี่เชอร์รี่ เยลลี่ดาว และเยลลี่พลุ (เก็บแล้วยิงพลุ)
  l: { score: 7325, r: 28 },                                               // พิทาชิโอเวอร์ชันแก้: เยลลี่ใบไม้หิ่งห้อย
  T: { score: 50000, r: 56 },                                                // พิทาชิโอเวอร์ชันแก้: ไอเทมโล่
  A: { score: 437, r: 36 },                                                // ตัวอักษร BONUSTIME (it.n = ตัวที่เท่าไร)
  J: { score: 50000, energy: 30, power: 'blast', r: 56 },                   // หิ่งห้อย: ฟื้นพลังพร้อมพุ่งทะยาน
  X: { score: 12000, r: 40 }, Y: { score: 12000, r: 40 },                 // ราชินีน้ำแข็ง: เยลลี่ผลึก
});

// คุกกี้: พลังตามระดับ 8 ในตาราง EquipmentDataCookieRun (ผู้กล้า ระดับ 1)
const COOKIES = {
  ch01: { energy: 100 },                                                  // ตัวเปล่าไม่มีความสามารถ ใช้ในการทดสอบเท่านั้น ไม่มีให้เลือกในเกม
  ch33: { energy: 160 }, ch37: { energy: 160 }, ch28: { energy: 160 }, ch529: { energy: 160 }, ch530: { energy: 185 },
};
// ความสามารถ เวลาเป็นวินาที ระยะเป็นพิกเซล
// ch28 ch37 ใช้จำนวนและเวลาจากตารางเกม  ch529 ch530 ใช้ค่าจาก ../source/cookie_skill.py
const SNOW = [[-46, 42], [0, 42], [46, 42], [-23, 84], [23, 84]];                  // ราชินีน้ำแข็ง: กองหิมะ [เยื้อง, สูง]
const FIREWORK = { P: 5500, 4: 5500, b: 20000 };                          // ชีสเค้ก: เหรียญที่แตกจากพลุได้คะแนนเพิ่มจากเหรียญในด่าน
const SKILL = {
  ch37: { need: 18, every: 0.45, party: 5.4, shot: 0.24, fuse: 0.45, size: 104, last: 190,
    rare: 10, fast: 0.4, luck: 0.33, sure: 3, grand: 9.6, wide: 0.62, big: 150, huge: 225, rain: 2.5  },    // เก็บบัตรเชิญครบ 18 ใบ จรวดพุ่งขึ้นแตกเป็นดอกเหรียญ
  // ปาเชอร์รี่ทุก calm วินาที (สุ่ม) ครั้งละ 1 เกจ  ไม่ชนนานขึ้นทุก grow วินาทีเลื่อนหนึ่งขั้น (0-4): ใหญ่ขึ้น หลายลูกขึ้น  shells size เรียงตามขั้น
  // เกจครบ need (ปาเอง หรือเก็บเยลลี่พลุ) ปล่อยพร้อมกัน แล้วปาถี่ทุก rapid อยู่ mad วินาที เยลลี่ในทางเป็นเยลลี่พลุ หมดเวลาแล้วระเบิดกลับเป็นของเดิม
  // sink = ร่วงอยู่ในหลุมกี่วินาทีก่อนจรวดพาขึ้น  full = ไม่ได้ช่วยนานเท่านี้ จรวดชาร์จเต็มแล้วพุ่งไปทุบพื้นข้างหน้าเป็นหลุม hole ช่อง ใช้เวลาพุ่ง dash วินาที
  // เยลลี่พลุช่วงปกติเป็นลูกใหญ่ เก็บแล้วปา spray ลูกกระจายทั่วจอ  ช่วงเกจเต็มสุ่มขนาดเล็กกลางใหญ่ ลูกยักษ์ห่างกันอย่างน้อย lucky วินาที
  // bear = พลุแถมยาปาร์ตี้เยลลี่หมี ห่างกันอย่างน้อยกี่วินาที
  // จรวดดอกไม้ไฟ (เพ็ทคู่หู): พร้อมทุก 20 วินาที ตกหลุมแล้วขี่บินได้ 4000 หน่วย  up down = แรงขับตอนกดค้างและแรงดึงตอนปล่อย
  ch28: { grow: 6, calm: [3, 3], rapid: 0.55, bear: 18, shells: [1, 1, 2, 2, 3], size: [84, 94, 104, 116, 128], huge: 168, small: 62, fuse: 0.5, wide: 100, jelly: 8,
    need: 6, mad: 5, gap: 0.16, spray: 5, stage: 330, frame: 116, lucky: 1.6, ramp: 30, fast: 0.2, pet: 20, sink: 0.8, full: 40, hole: 6, dash: 0.9, far: 8000, ride: 6000, high: 170, up: 2500, down: 1900, most: 560, top: 300, combo: 500 },
  // พิทาชิโอ: พุ่งทุก every วินาที นาน lance จบแล้วได้พลังสีฟ้า heal หน่วยต่อท้ายหลอด (ถูกใช้ก่อนสีส้ม)  เกราะแข็งเสียพลังตอนชนแค่ hurt เท่า แต่พลังลดเร็วขึ้น drain เท่า (ตารางเกมขั้น 8)
  // หิ่งห้อย: โยนไอเทมฟื้นพลังพร้อมพุ่งทะยาน boost วินาที ให้ทุก item วินาที
  // โบนัสไทม์: ตัวอักษรที่ยังขาดโผล่มาแทนเยลลี่ในทางทุก letter วินาที พลาดแล้วมาใหม่  ครบ 9 ตัวขึ้นไปบินเก็บเยลลี่ time วินาที (up down = ความเร็วขึ้นลงตามเกม)
  bonus: { letter: 4.5, wait: 0.9, time: 12, up: 340, down: 360, top: 330 },
  ch33: { every: 11, aim: 0.8, lance: 4, bless: 0.35, heal: 10, hurt: 0.7, drain: 1.2, item: 17, boost: 2.5 },
  // พิทาชิโอเวอร์ชันแก้ (sim.mod): พุ่งเร็วและนานกว่า มีโล่กันชนหนึ่งครั้ง แตกแล้วเพ็ทส่งโล่ใหม่ทุก shield วินาที
  // ระหว่างพุ่งพลังไหลออก burn หน่วยต่อวินาที พอเข้าแสงได้คืนเป็นสีฟ้าเท่าที่เสียไป (refill ต่อวินาที) จบแล้วไม่ขาดทุน
  // แสงส่องลงทางทุก gap พิกเซล กว้าง wide  เยลลี่ใบไม้ในแสงได้คะแนนเพิ่ม lit  ใบไม้ร่วงมาใหม่ทุก rain วินาที
  mod: { every: 16, fast: 2.3, lance: 6, shield: 60, gap: 470, wide: 105, lit: 21127, rain: 0.058, burn: 65, refill: 420, show: 6.5, friend: 2500, reach: 190 },
  ch529: { need: 5, every: 6, lit: 0.4, change: 0.65, ride: 7.5, back: 0.7, wool: 10, herd: 12, gift: 24 },
  ch530: { need: 6, every: 3, fall: 0.5, comets: 4, gap: 0.12, frozen: 0.45, chill: 2.5, big: 1.1, storm: 5.5, snow: 0.034, spike: 1.2 },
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

// รูปพลุเชอร์รี่ เก็บเป็นเส้น [ชนิด, จุดหักมุม, ปิดปลายไหม] แล้วค่อยวางเยลลี่ถี่เท่ากันทุกขนาด  P = เส้นหลัก 4 = ส่วนตกแต่ง
const loop = f => Array.from({ length: 60 }, (_, i) => f(i / 30 * Math.PI));
const disc = (x, y, r) => loop(a => [x + r * Math.sin(a), y + r * Math.cos(a)]);
const love = r => loop(a => [r * Math.sin(a) ** 3, r * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]);
const bloom = (m, r) => loop(a => { const d = r * (0.6 + 0.4 * Math.abs(Math.cos(m * a / 2))); return [d * Math.sin(a), d * Math.cos(a)]; });
const star = r => corners(5, 0.48).map(([a, b]) => [a * r, b * r]);
const small = (r, lines) => lines.map(([k, pts, open]) => [k, pts.map(([a, b]) => [a * r, b * r]), open]);
const CHERRY = [['P', disc(-0.52, -0.5, 0.45)], ['P', disc(0.52, -0.55, 0.45)], ['4', [[-0.45, 0.1], [-0.2, 0.62], [0.2, 1]], 1], ['4', [[0.48, 0.05], [0.42, 0.5], [0.2, 1]], 1], ['4', [[0.32, 1], [0.62, 1.16], [0.98, 0.95], [0.64, 0.8]]]];
// tone = สีดาว [เส้นหลัก, ตกแต่ง]  1 เหลือง 2 ฟ้า 3 ชมพู 4 แดง 5 น้ำเงิน 6 เขียว 7 ม่วง
const cherryArt = { tone: [4, 6], lines: CHERRY };
const CHERRY_SHAPES = [cherryArt,
  { tone: [1, 2], lines: [['P', star(1)], ['4', star(0.45)]] },
  { tone: [3, 1], lines: [['P', love(1)], ['4', love(0.5)]] }, cherryArt,
  { tone: [3, 1], lines: [['P', bloom(5, 1)], ['4', disc(0, 0, 0.28)]] },
  { tone: [1, 4], lines: [['P', disc(0, 0, 1)], ['4', disc(-0.36, 0.3, 0.1)], ['4', disc(0.36, 0.3, 0.1)], ['4', [[-0.55, -0.2], [-0.35, -0.48], [0, -0.6], [0.35, -0.48], [0.55, -0.2]], 1]] }, cherryArt,
  { tone: [7, 2], lines: [['P', [[0.1, 0], [0.5, 0.85], [1.05, 0.75], [0.9, 0.05]]], ['P', [[-0.1, 0], [-0.5, 0.85], [-1.05, 0.75], [-0.9, 0.05]]], ['4', [[0.14, -0.2], [0.8, -0.25], [0.52, -0.9]]], ['4', [[-0.14, -0.2], [-0.8, -0.25], [-0.52, -0.9]]]] },
  { tone: [1, 3], lines: [['P', disc(0, -0.08, 0.86)], ['P', disc(-0.78, 0.8, 0.24)], ['P', disc(0.78, 0.8, 0.24)], ['4', disc(-0.32, 0.12, 0.08)], ['4', disc(0.32, 0.12, 0.08)], ['4', disc(0, -0.3, 0.17)]] }, cherryArt,
  { tone: [1, 4], lines: [['P', [[-1, -0.7], [-1, 0.6], [-0.5, 0], [0, 0.95], [0.5, 0], [1, 0.6], [1, -0.7]]], ['4', [[-0.65, -0.35], [0.65, -0.35]], 1]] },
  { tone: [2, 5], lines: [0, 1, 2, 3, 4, 5].map(m => [m % 2 ? 'P' : '4', Array.from({ length: 9 }, (_, i) => { const a = m * Math.PI / 3 + i * 0.16, r = 0.14 + i * 0.107; return [r * Math.sin(a), r * Math.cos(a)]; }), 1]) }];
const CHERRY_HUGE = [
  { tone: [4, 6], lines: [...small(0.68, CHERRY), ['4', disc(0, 0, 1)]] },
  { tone: [3, 1], lines: [['P', love(1)], ['4', love(0.72)], ['P', love(0.42)]] },
  { tone: [1, 2], lines: [['4', disc(0, 0, 1)], ['P', star(0.86)], ['4', star(0.4)]] },
  { tone: [3, 7], lines: [['P', bloom(6, 1)], ['4', bloom(6, 0.66)], ['P', disc(0, 0, 0.22)]] }];
const CHERRY_SMALL = [{ tone: [2, 5], lines: [['P', disc(0, 0, 0.95)]] }, { tone: [3, 1], lines: [['P', love(1)]] }, { tone: [1, 4], lines: [['P', star(1.05)]] }, cherryArt];
// กรอบดาวรอบเชอร์รี่ยักษ์: ดาวใหญ่ ดอกไม้ วงแหวนสองชั้น  เว้นตรงกลางไว้ให้ลูกยักษ์
const STAGE = [{ lines: [['P', star(1)]] }, { lines: [['P', bloom(5, 1)]] }, { lines: [['P', disc(0, 0, 0.95)], ['P', disc(0, 0, 0.62)]] }];
function trace(art, size, step) {                                          // step = เยลลี่ในรูปห่างกันกี่พิกเซล
  const made = art.made ??= {}, key = size + ' ' + step; if (made[key]) return made[key];
  return made[key] = art.lines.flatMap(([k, pts, open]) => { const p = open ? pts : [...pts, pts[0]], len = p.slice(1).reduce((n, b, i) => n + Math.hypot(b[0] - p[i][0], b[1] - p[i][1]), 0) * size; return path(Math.max(open ? 2 : 3, Math.round(len / step) + (open ? 1 : 0)), k, pts, !open); });
}
// ไล่สีดาวจากบนลงล่าง: พระอาทิตย์ตก ทะเล ลูกกวาด รุ้ง
const BLEND = [[1, 4, 3, 7], [6, 2, 5, 7], [1, 3, 7, 2], [4, 1, 6, 2, 5, 7]];

// แม่เหล็ก: ไกลดูดเบา ใกล้ดูดแรงขึ้น
// คุกกี้ผลัด: รอกี่วินาทีจึงออกมา (ตอนเริ่ม, หลังผลัด, หลังข้ามไป), โอกาสที่ตัวเก่าวิ่งนำให้เก็บคืน, ตัวที่ไม่ออกมาเอง
const HOOK = { x: 360, y: 245, reach: 440 };                                         // จุดที่เพ็ทบินไปยืนดูดเยลลี่กลางจอ (วัดจากคุกกี้)
// แรงดูดของเพ็ท: เยลลี่ที่อยู่ข้างหลังได้ความเร็ววิ่งบวกเพิ่ม จึงตามทันเพ็ทเร็วเท่ากับของข้างหน้า
const tug = (far, dx, speed) => 800 + 400 * Math.max(0, 1 - far / HOOK.reach) + Math.max(0, dx / far) * speed;
const RELAY = { first: 20, again: 40, missed: 30, luck: 0.25, sure: 3, weave: 4, stay: 17, never: ['ch01'] };   // ฟินาเล่: โอกาส luck ไม่เกินครั้งที่ sure ต้องได้  weave = แซงกันกลางจอกี่วินาทีก่อนเข้ามาให้เลือก
const MAGNET_R = 300, pull = (far, late, speed) => Math.max(700 - 450 * far / MAGNET_R, late ? speed + 160 : 0);   // late = เลยตัวไปแล้ว ให้ตามทันเสมอ

function buildLevel() {
  const obstacles = [], items = [];
  [...RAW].forEach((c, i) => { const grow = GROW[c], k = grow ? grow[0] : c; if (OBSTACLE[k]) obstacles.push({ k, grow, ...OBSTACLE[k], x: (i + 0.5) * TILE, hit: 0, smash: false }); });
  PARTS.forEach((p, i) => {
    if (p[2]) for (const s of p[2].split(' ')) { const [c, r, k] = s.split(','); items.push({ k: k[0] === 'A' ? 'a' : k, ...k[1] && { n: +k[1] }, x: i * 12 * TILE + (+c + 1) * 30, y: 24 + 24 * r, got: 0 }); }   // จุดตัวอักษรเป็นหมียักษ์ จนกว่าจะขาดตัวนั้น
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
    this.blast = 0; this.giant = 0; this.magnet = 0; this.bears = 0;
    this.safe = 0; this.hurt = 0; this.airTime = 0; this.landed = 9; this.state = 'run';   // run | tired | fell | win
    this.firstItem = 0; this.firstObstacle = 0; this.events = [];
    this.blue = 0; this.hub = 399; this.mod = false; this.shield = true; this.shieldWait = 0; this.covers = new Map(); this.beams = []; this.lure = 0;                      // mod = พิทาชิโอเวอร์ชันแก้, covers = หลุมที่เมฆปิดไว้, lure = เพ็ทออกไปดูดเยลลี่แค่ไหน 0-1
    this.bonus = false; this.have = []; this.letters = 0; this.letter = null; this.letterWait = 3; this.feverIn = 0; this.fever = null; this.fevers = 0;   // bonus = เปิดโบนัสไทม์ไหม (เกมเปิดเสมอ)
    this.loop = false; this.laid = LENGTH; this.ask = this.auto = false;                // loop = วนด่านไม่มีเส้นชัย, ask = พลังหมดแล้วหยุดถามก่อน ไม่ฟื้นเอง (เกมเปิดทั้งคู่)
    this.revive = true;                                                    // ตกหลุมมีจรวดมาช่วย พลังหมดแล้วฟื้นเต็มหลอด ไม่จำกัดครั้ง
    this.view = 908; this.rand = rand; this.mate = this.rest = null; this.pack = []; this.packAge = this.turns = 0; this.mateWait = RELAY.first; this.petWait = SKILL.ch28.pet; this.petAge = 0; this.holes = new Map(); this.fills = new Map(); this.stages = 0; this.strike = null; this.missed = false; this.strikeWait = 0; this.parties = 0;             // parties = ปาร์ตี้ปกติที่ผ่านมาโดยยังไม่ได้ฟินาเล่, mate = คุกกี้ที่วิ่งอยู่ข้างหน้า, rest = ตัวเก่าที่หยุดพัก
  }
  get end() { return this.loop ? Infinity : LENGTH; }
  get showing() { return !!this.troop && this.troop.t < SKILL.mod.show; }                        // ฝูงหิ่งห้อยกำลังโชว์
  // วนด่าน: ใกล้สุดด่านก็ต่อของรอบถัดไป แล้วทิ้งของที่ผ่านไปไกลแล้ว
  extend() {
    const next = buildLevel(), old = o => o.x > this.x - 1500, add = o => { o.x += this.laid; return o; };
    this.items = this.items.filter(old).concat(next.items.map(add)); this.obstacles = this.obstacles.filter(old).concat(next.obstacles.map(add)); this.firstItem = this.firstObstacle = 0; this.laid += LENGTH;
    for (const m of [this.covers, this.fills, this.holes]) for (const i of m.keys()) if ((i + 20) * TILE < this.x) m.delete(i);
  }
  resume() { if (this.state !== 'tired') return; this.state = 'run'; this.energy = this.maxEnergy; this.blue = this.hurt = 0; this.safe = Math.max(this.safe, 2.5); this.events.push('revive'); }   // เล่นต่อจากจุดเดิม
  get maxEnergy() { return COOKIES[this.cookie].energy + BOOST; }
  get bridge() { return this.cookie === 'ch529' && (this.riding || this.phase === 'back'); }      // บนแกะยักษ์ไม่ตกหลุม
  get busy() { return !!(this.showing || this.blast || this.riding || ['back', 'party', 'storm', 'mad', 'lance', 'rocket', 'sunk'].includes(this.phase)); }
  get modded() { return this.mod && this.cookie === 'ch33'; }
  get dash() { return this.modded && this.phase === 'lance'; }                                   // กำลังพุ่งแบบเวอร์ชันแก้
  get hook() { return this.magnet && !this.flying && !this.sunk ? { x: this.x + HOOK.x * this.lure - 118 * (1 - this.lure), y: HOOK.y * this.lure + (this.y + 118) * (1 - this.lure), pet: true } : { x: this.x + 10, y: this.y + 60 }; }   // แม่เหล็กอยู่ที่เพ็ท ตอนขี่จรวดอยู่ที่ตัวเอง
  get pullSpeed() { return this.fever ? this.fever.speed : this.speed; }
  get riding() { return this.phase === 'change' || this.phase === 'ride'; }                       // ขี่แกะยักษ์
  get mighty() { return !!(this.blast || this.giant || this.riding || this.modded && this.phase === 'aim' || this.showing || ['storm', 'party', 'mad', 'lance', 'rocket'].includes(this.phase)); }  // ชนอะไรก็พัง
  get speed() { return this.pace * (this.flying ? 1.9 : this.blast || this.phase === 'lance' ? (this.dash ? SKILL.mod.fast : 1.7) : this.riding ? 1.5 : this.hurt ? 0.5 : 1); }
  get pace() { return speedAt(this.x) * (1 + this.rush); }                                       // rush = เชอร์รี่วิ่งเร็วขึ้นเท่าไร
  resetSkill() { this.rush = 0; this.troop = null; if (this.debt) this.repay(this.debt); this.debt = 0; this.bright = null; this.errand = null; this.beams = []; this.bombs = []; this.clean = this.pop = this.fired = this.luckyWait = 0; this.queue = []; this.marks = []; this.bigNext = false; this.giftTry = this.throwTry = 0; this.bearWait = 8; this.phase = ''; this.kept = null; this.glow = 6; this.timer = 0; this.clock = 0; this.count = this.fury = this.chill = 0; this.combo = 0; this.beat = this.cookie === 'ch28' ? 2.5 : 0; this.frozen = []; this.rockets = []; this.spikes = this.flakes = 0; this.herd = []; this.lambWait = 0.4; this.special = this.grand = false; }
  go(phase, timer) { if (phase === 'change') this.gather(); this.phase = phase; this.timer = timer; this.events.push(phase); }
  // เปลี่ยนตัวกลางทาง: พลังเหลือสัดส่วนเดิม ความสามารถเริ่มนับใหม่
  setCookie(id) { const max = this.maxEnergy; this.cookie = id; const k = this.maxEnergy / max; this.energy *= k; this.blue *= k; this.extra = this.extra.filter(i => i.k !== 'L' && i.k !== 'B'); for (const i of this.items) if (i.k === 'B') i.k = i.was; for (const i of this.holes.keys()) if ((i + 1) * TILE > this.x - 60) this.holes.delete(i); this.strike = null; this.resetSkill(); }
  // แรงโน้มถ่วงแปรตามความเร็ว ระยะกระโดดจึงเท่าเดิมทุกช่วง ตรงกับโค้งเยลลี่ในแพทเทิร์น
  get gravity() { return 8 * JUMP_H * (this.pace / JUMP_W) ** 2; }
  // มีที่ยืนที่ความสูง h ไหม (ปลายเท้ายังแตะขอบอยู่ = ยังไม่ตก)
  stand(h) { return [-EDGE, EDGE].some(d => { const k = this.tileAt(this.x + d); return h ? k === ':' || k === '~' : this.bridge || k !== '0' && k !== '~' || this.covers.has(Math.floor((this.x + d) / TILE)); }); }
  jump() { if (this.state === 'run') this.buffer = 0.12; }
  slide(on) { this.slideHeld = on; }
  hold(on) { this.held = on; }                                 // ปุ่มกระโดดถูกกดค้างอยู่ไหม ใช้ตอนขี่จรวด
  // holes = หลุมที่จรวดทุบไว้  fills = หลุมที่ถูกปิดรอบเชอร์รี่ยักษ์ (แท่นลอยเหนือหลุมยังอยู่)
  tileAt(x) { const i = Math.floor(x / TILE), k = tileAt(x); return this.holes.has(i) ? (k === ':' || k === '~' ? '~' : '0') : this.fills.has(i) ? (k === '0' ? '1' : k === '~' ? ':' : k) : k; }
  get sunk() { return this.phase === 'sunk'; }                                                    // ร่วงอยู่ในหลุม รอจรวดมาช่วย
  get flying() { return this.phase === 'rocket'; }                                                // ขี่จรวด มีแม่เหล็กในตัวตลอดช่วงบิน
  // พื้นใต้เท้าและข้างหน้าไม่เป็นหลุม จบการขี่ได้ปลอดภัย
  get solid() { return [-18, 18, 90, 160].every(d => !this.pitAt(this.x + d)); }
  // ขี่จรวดดอกไม้ไฟ: พุ่งขึ้นจากหลุมก่อน แล้วกดค้าง = เร่งขึ้น ปล่อย = ค่อย ๆ ตก มีแรงเฉื่อย ไม่ตกหลุม  ครบระยะก็ลงตรงที่มีพื้นรับ
  fly() {
    const s = SKILL.ch28;
    if (this.time - this.lift < 0.5) { this.y += (s.high - this.y) * Math.min(1, 7 * DT); this.vy = 0; }
    else {
      this.vy = Math.max(-s.most, Math.min(s.most, this.vy + (this.held ? s.up : -s.down) * DT)); this.y += this.vy * DT;
      if (this.y < 0) { this.y = 0; this.vy = Math.max(0, this.vy); } else if (this.y > s.top) { this.y = s.top; this.vy = Math.min(0, this.vy); }
    }
    this.grounded = this.sliding = false; this.jumps = 1; this.airTime = 9; this.buffer = 0;
    if (this.x < this.flyTo && this.x < this.end - 6 * TILE || [0, 60, 120, 180, 240, 300].some(d => this.pitAt(this.x + d))) return;
    [this.phase, this.timer] = this.kept || ['', 0]; this.kept = null; this.vy = 0; if (this.cookie === 'ch28') { this.bigNext = false; this.beat = 2 + this.rand(); this.queue = []; } this.safe = Math.max(this.safe, 1.2); this.events.push('rescued');
  }

  // ตกหลุม: จรวดดำลงไปช่วยแล้วพาบิน  ความสามารถที่ใช้ค้างอยู่หยุดเวลาไว้ ลงจากจรวดแล้วใช้ต่อ
  sink() {
    if (this.cookie === 'ch28') { this.petWait = SKILL.ch28.pet; this.petAge = 0; this.strike = null; this.missed = false; if (this.phase === 'mad') this.fury = this.timer; }      // ตกหลุมตอนคลั่ง: สกิลเดินต่อบนจรวด
    else this.kept = this.phase && this.phase !== 'lit' ? [this.phase, this.timer] : null;
    this.hurt = 0; this.go('sunk', SKILL.ch28.sink);
  }
  climb() {                                                    // หลุมแคบ ขึ้นมาก่อนชนขอบ
    const s = SKILL.ch28; if (this.timer > 0 && (this.timer >= s.sink - 0.42 || this.pitAt(this.x + 90))) return;
    this.flyTo = this.x + (this.cookie === 'ch28' ? s.ride : s.far); this.lift = this.time; this.go('rocket', 0);
  }

  // ตัวอักษรถัดไปแทนที่เยลลี่ธรรมดาที่อยู่ในทางนอกจอ จึงอยู่ในจุดที่วิ่งเก็บได้เสมอ
  spell() {
    const s = SKILL.bonus, m = this.letter;
    if (this.feverIn > 0) { this.feverIn = Math.max(1e-6, this.feverIn - DT); if (this.feverIn <= 1e-6 && !this.flying && !this.sunk) { this.feverIn = 0; this.rise(); } return; }   // กำลังถูกช่วยจากหลุม รอให้ลงก่อน
    for (let i = this.firstItem; i < this.items.length && this.items[i].x < this.x + this.view + 200; i++) { const it = this.items[i]; if (it.k === 'a' && it.n !== undefined && !this.have[it.n] && it.x > this.x + this.view) it.k = 'A'; }   // จุดที่เกมวางตัวอักษรไว้จริง
    if (m) { if (m.got || m.x < this.x - 200) { this.letter = null; this.letterWait = s.letter; } return; }
    if ((this.letterWait -= DT) > 0 || this.x > this.end - 6000) return;
    const from = this.x + this.view + 80, left = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(n => !this.have[n]);
    const put = from => {                                      // สุ่มจากตัวที่ยังขาด ไม่ต้องเรียงลำดับ
      let best = null;
      for (let i = this.firstItem; i < this.items.length && this.items[i].x < from + 700; i++) { const it = this.items[i]; if (!it.got && it.x > from && '13I'.includes(it.k) && (!best || Math.abs(it.y - 100) < Math.abs(best.y - 100))) best = it; }
      if (best) { best.k = 'A'; best.n = left.splice(Math.floor(this.rand() * left.length) % left.length, 1)[0]; this.letter = best; } return best;
    };
    const one = put(from); if (!one) this.letterWait = 0.3; else if (left.length && this.rand() < 0.3) put(one.x + 90);   // บางครั้งมาเป็นคู่แบบในเกม
  }
  // เข้าโบนัสไทม์: พักด่านไว้ทั้งหมด (เวลา ความสามารถ และพลังหยุด) แล้วบินในฉากของตัวเอง จบแล้วกลับมาที่เดิม
  rise() {
    const n = this.fevers++ % BONUS.length, [speed, sets] = BONUS[n], s = SKILL.bonus, back = {}, items = [], left = sets.slice(1);
    for (const k of ['items', 'extra', 'firstItem', 'x', 'y', 'vy', 'grounded', 'sliding', 'magnet']) back[k] = this[k];
    for (let i = 0; i * 1440 < speed * RUN_SPEED * s.time; i++) for (const p of (i ? left.splice(Math.floor(this.rand() * left.length), 1)[0] : sets[0]).split(' ')) { const [c, r, k] = p.split(','); items.push({ k, x: 500 + i * 1440 + (+c + 1) * 30, y: 24 + 24 * r, got: 0 }); }
    items.sort((a, b) => a.x - b.x);
    Object.assign(this, { items, extra: [], firstItem: 0, x: 0, px: 0, y: Math.max(0, Math.min(s.top, this.y)), py: Math.max(0, Math.min(s.top, this.y)), vy: 0, grounded: false, sliding: false, magnet: 0, buffer: 0 });
    this.fever = { n, speed: speed * RUN_SPEED, t: 0, time: s.time, up: 0.45, back }; this.events.push('fever');
  }
  soar() {
    const f = this.fever, s = SKILL.bonus; f.t += DT; this.magnet = Math.max(0, this.magnet - DT); this.reach();
    if (this.buffer > 0) { f.up = 0.2; this.buffer = 0; } else f.up -= DT;                       // แตะ = ขึ้น 0.2 วินาที กดค้าง = ขึ้นต่อเนื่อง
    const want = this.held || f.up > 0 ? s.up : -s.down; this.vy += Math.max(-3600 * DT, Math.min(3600 * DT, want - this.vy)); this.y += this.vy * DT;
    if (this.y < 0) this.y = this.vy = 0; else if (this.y > s.top) { this.y = s.top; this.vy = 0; }
    this.x += f.speed * DT; this.collect();
    if (f.t < f.time) return;
    Object.assign(this, f.back); this.px = this.x; this.py = this.y; this.buffer = 0; this.fever = null; this.letters = 0; this.have = []; this.letterWait = SKILL.bonus.letter; this.letter = null;
    this.safe = Math.max(this.safe, 2); this.events.push('feverEnd');
  }

  reach() { this.lure = Math.min(1, Math.max(0, this.lure + (this.magnet && !this.flying && !this.sunk ? DT : -DT) / 0.3)); }   // เพ็ทบินออกไปและกลับ 0.3 วินาที
  step() {
    this.px = this.x; this.py = this.y;
    if (this.fever) return this.soar();
    if (this.state !== 'run') { if (this.state === 'fell' && this.y > -900) { this.vy -= this.gravity * DT; this.y += this.vy * DT; } return; }
    this.time += DT; this.landed += DT; this.buffer -= DT; const had = this.energy;
    for (const k of ['safe', 'hurt', 'blast', 'giant', 'magnet', 'bears']) this[k] = Math.max(0, this[k] - DT);
    if (this.flying) this.fly(); this.reach(); if (this.dash || this.modded && this.blast) this.cloud(this.showing ? 1400 : 480); else if (this.showing) this.cloud(1400);
    if (this.sunk) { this.vy -= this.gravity * DT; this.y = Math.max(-340, this.y + this.vy * DT); this.jumps = 2; this.airTime = 9; this.safe = Math.max(this.safe, 0.3); }
    if (this.buffer > 0 && this.jumps < 2) {
      this.vy = Math.sqrt(2 * this.gravity * (this.jumps ? JUMP2_H : JUMP_H)); this.jumps++; this.buffer = 0; this.airTime = 0;
      this.twice = !this.grounded && this.leapt; this.leapt = true;         // กดกระโดดสองครั้งจริง ๆ ไม่นับการวิ่งเลยขอบ
      this.grounded = this.sliding = false; this.intent(); this.events.push(this.jumps > 1 ? 'jump2' : 'jump');
    }
    this.x += this.speed * DT; if (this.loop) { if (this.x > this.laid - 6000) this.extend(); if (Math.floor(this.x / LENGTH) > Math.floor(this.px / LENGTH)) this.events.push('lap'); }
    if (this.bridge && this.y < 0) { this.y = this.vy = this.jumps = 0; this.grounded = true; }
    const away = this.flying || this.sunk;
    if (!away && this.grounded && !this.stand(this.y)) { this.grounded = this.leapt = false; this.jumps = 1; this.airTime = 9; }   // วิ่งเลยขอบ ยังกระโดดได้อีกครั้ง
    if (!away && !this.grounded) {
      const before = this.y, g = this.gravity;
      this.airTime += DT; this.y += this.vy * DT - g * DT * DT / 2; this.vy -= g * DT;
      // เท้าต่ำกว่าขอบนิดเดียวแล้วถึงพื้นพอดี = เกาะขึ้นได้  เฉพาะที่กระโดดมา วิ่งตกเฉย ๆ ข้ามหลุมไม่ได้
      const low = this.leapt && this.vy < 0 ? LEDGE : 0, h = [PLATFORM, 0].find(h => (before >= h && this.y <= h || this.y < h && this.y > h - low) && this.stand(h));
      if (this.vy < 0 && h !== undefined) { this.y = h; this.vy = 0; this.grounded = true; this.jumps = 0; this.landed = 0; this.events.push('land'); }
      else if (this.y < -LEDGE && this.revive) this.sink();
      else if (this.y < -LEDGE) { this.state = 'fell'; this.events.push('end'); return; }
    }
    const slide = this.slideHeld && this.grounded && !away;
    if (slide && !this.sliding) this.events.push('slide');
    this.sliding = slide;

    if (this.dash) this.burn(); else { if (this.debt) this.repay(this.debt); this.energy -= DRAIN * DT * (this.cookie === 'ch33' ? SKILL.ch33.drain : 1); }
    this.skill(); this.runMate();
    if (this.bears) this.bearParty();
    this.collect(); this.collide(); if (this.bonus) this.spell();
    if (this.energy < had) this.blue = Math.max(0, this.blue - had + this.energy); this.blue = Math.min(this.blue, this.energy);         // พลังที่เสียไปหักจากส่วนสีฟ้าก่อน
    if (this.energy <= 0 && this.auto) { this.energy = this.blue = this.maxEnergy; this.debt = this.hurt = 0; this.safe = Math.max(this.safe, 2); this.events.push('revive'); }   // เล่นต่ออัตโนมัติ: คืนชีพทันทีไม่หยุดวิ่ง เลือดที่เติมเป็นสีฟ้าทั้งหลอด
    if (this.energy <= 0 && this.revive && !this.ask) { this.energy = this.maxEnergy; this.hurt = 0; this.safe = Math.max(this.safe, 2); this.events.push('revive'); }
    if (this.energy <= 0) { this.energy = 0; if (this.grounded) { this.state = 'tired'; this.events.push('end'); return; } }
    if (this.x >= this.end - 2 * TILE && this.grounded) { this.state = 'win'; this.events.push('win'); }
  }
  collect() {
    const { items, x, y } = this, ram = this.bridge, grow = ram ? 1 : this.giant ? 1.9 : 1;
    const top = y + (ram ? 230 : (this.sliding ? SLIDE_H : HEAD) * grow), wide = ram ? 100 : 24 * grow, hook = this.hook, far0 = HOOK.x + HOOK.reach;   // แกะยักษ์เก็บได้เต็มตัว
    while (this.firstItem < items.length && items[this.firstItem].x < x - 400) this.firstItem++;
    for (let i = this.firstItem; i < items.length && items[i].x < x + far0; i++) {
      const it = items[i]; if (it.got) continue;
      if (this.magnet || it.hooked || this.flying || this.busy && ITEM[it.k].energy) {                  // ระหว่างใช้ความสามารถ ยาพลังลอยเข้าหาตัวเอง
        const own = this.busy && ITEM[it.k].energy, to = own ? { x: x + 10, y: y + 60 } : hook, dx = to.x - it.x, dy = to.y - it.y, far = Math.hypot(dx, dy);
        if (to.pet && far < 46) { this.take(it); continue; }          // เพ็ทเก็บให้
        const pet = !own && (to.pet || it.hooked);                       // ติดแรงดูดแล้วต้องถึงที่ แม่เหล็กหมดกลางทางก็ลอยมาหาคุกกี้ต่อ
        if ((far < (own ? 420 : pet ? HOOK.reach : MAGNET_R) || it.hooked) && far > 1) { if (pet) it.hooked = true; const go = Math.min(far, (own ? 2400 : pet ? tug(far, dx, this.pullSpeed) : pull(far, dx > 0, this.speed)) * DT) / far; it.x += dx * go; it.y += dy * go; }
      }
      const r = ITEM[it.k].r;
      if (Math.abs(it.x - x) < r + wide && it.y > y - r && it.y < top + r) this.take(it);
    }
    this.collectExtra(x, y, top, wide);
  }
  // ปาร์ตี้เยลลี่หมี: ระหว่างนี้เยลลี่ธรรมดาสีฟ้า (และเยลลี่เชอร์รี่) ในจอทยอยกลายเป็นหมีเหลืองทีละตัว  ตัวที่ใกล้เกินไปเปลี่ยนไม่ทัน
  bearParty() {
    const to = this.x + this.view + 40, late = this.x + 200;
    const turn = it => {
      const k = it.k === 'B' ? it.was : it.k; if (it.got || it.from || it.x > to || k !== '1' && k !== 'C') return;
      if (!it.turn || it.turn < this.time - 1) it.turn = this.time + 0.12 + (it.x * 0.0137 + it.y * 0.031) % 1 * 0.85;
      if (this.time < it.turn || it.x < late) return;
      if (it.k === 'B') { it.was = '3'; return; }
      it.k = '3'; it.flip = this.time; this.events.push({ ev: 'bear', x: it.x, y: it.y });
    };
    for (let i = this.firstItem; i < this.items.length && this.items[i].x < to; i++) turn(this.items[i]);
    this.extra.forEach(turn);
  }
  collectExtra(x, y, top, wide) {
    if (!this.extra.length) return;
    for (const it of this.extra) {
      it.px = it.x; const card = it.k === 'V' || it.k === 'Z';
      if (card) this.glide(it); if (it.awake) this.trot(it); if (it.ball && !it.held) this.bounce(it);
      if (it.fall && !it.from) { it.y = Math.max(34, it.y - it.fall * DT); if (it.y > 34) it.x += 34 * Math.sin(this.time * 2.2 + it.born * 7 + it.ty) * DT; }
      if (it.k === 'l') it.lum = Math.min(1, Math.max(0, it.lum + (this.inBeam(it) ? DT : -DT) * 7));
      if (it.from) { if (this.magnet && it.from.sway) it.from = null; else { this.drift(it); if (!it.from) it.open = this.time; } }   // พลุกางออกเป็นรูปให้เสร็จก่อน แล้วค่อยถูกดูด
      const drawn = it.from || this.magnet && this.time - it.open < 0.12 ? 0 : it.hooked ? 9999 : this.magnet ? (this.hook.pet ? HOOK.reach : MAGNET_R) : this.flying ? MAGNET_R : this.grand && this.phase ? 210 : it.k === 'l' && this.dash ? SKILL.mod.reach : 0;        // พลุฟินาเล่: เหรียญใกล้ตัวไหลเข้าหาเอง
      it.held = false; if (drawn && !it.got && !card && it.k !== 'L') { const to = this.hook, dx = to.x - it.x, dy = to.y - it.y, far = Math.hypot(dx, dy); if (to.pet && far < 46) { this.take(it); continue; } if (far < drawn && far > 1) { it.held = true; if (to.pet) it.hooked = true; const go = Math.min(far, (it.hooked ? tug(far, dx, this.pullSpeed) : pull(far, dx > 0, this.speed)) * DT) / far; it.x += dx * go; it.y += dy * go; } }
      const r = ITEM[it.k].r + (it.big ? 22 : 0) + (it.lum || 0) * 18;
      if ((it.ball || it.from && it.from.free) && this.time - it.born < 0.35) continue;                 // เพิ่งพุ่งออกมา ให้ลอยไปข้างหน้าก่อน
      if (!it.got && Math.abs(it.x - x) < r + wide && it.y > y - r && it.y < top + r) this.take(it);
    }
    this.extra = this.extra.filter(it => !it.got && it.x > x - 400 && it.y > -260);
  }
  take(it) {
    const d = ITEM[it.k]; it.got = this.time;
    this.score += d.score; this.coins += d.coins || 0; const had = this.energy; this.energy = Math.min(this.maxEnergy, this.energy + (d.energy || 0)); if (this.cookie === 'ch33' && (it.k === 'J' || this.phase || this.blast || this.showing)) this.blue += this.energy - had;   // พลังที่ได้ระหว่างสกิลพิทาชิโอเป็นสีฟ้า
                // energy = กี่หน่วย ไม่ใช่เปอร์เซ็นต์
    if (it.born !== undefined) this.score += FIREWORK[it.k] || 0;
    this.events.push(it);
    if (it.k === 'l' && it.lum > 0.4) { it.lit = true; this.score += SKILL.mod.lit; }
    if (it.k === 'T') this.shield = true;
    if (it.k === 'A' && !this.have[it.n] && (this.have[it.n] = true) && ++this.letters === 9) this.feverIn = SKILL.bonus.wait;
    if (it.k === (this.special ? 'Z' : 'V') && this.cookie === 'ch37' && !this.phase) this.count++;
    if (it.k === 'L' && !this.riding && this.count < SKILL.ch529.need) {
      this.count++;                                               // เก็บแกะได้ เยลลี่ปุยฝ้ายพุ่งกระจายแล้วเด้งดึ๋งอยู่กลางฉาก
      for (let i = 0, n = SKILL.ch529.gift; i < n; i++) this.toss(it.x, it.y + 30, 1.9 + 1.7 * i / n, 150 + i * 0.618 % 1 * 190);
    }
    if (it.k === 'B') { this.pick(it); if (!this.phase) this.count = Math.min(SKILL.ch28.need, this.count + 1); }
    if (d.power) this[d.power] = it.k === 'J' ? SKILL.ch33.boost : POWER[d.power];
    const ahead = (list, far) => list.filter(o => !o.got && o.x > this.x - 100 && o.x < this.x + far);
    if (it.k === 'H') this.bears = POWER.bears;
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
      if (o.freeze) { this.shatter(o); continue; }                                   // ชนตัวที่แช่แข็งแล้ว = แตก ไม่เจ็บ
      o.hit = this.time;
      if (power) { this.smash(o); continue; }
      if (this.modded && this.shield) { this.shield = false; this.shieldWait = SKILL.mod.shield; this.smash(o); this.lose(HIT_COST * SKILL.ch33.hurt); this.events.push('guard'); this.go('lance', SKILL.mod.lance); this.beams = []; return; }   // โล่แตกแล้วพุ่งทันที พลังที่เสียได้คืนเป็นสีฟ้าในแสงแรก
      this.hits++; this.energy -= HIT_COST * (this.cookie === 'ch33' ? SKILL.ch33.hurt : 1); this.safe = SAFE_TIME; this.hurt = HURT_TIME; this.rush = this.clean = 0; this.events.push('hit');
      return;
    }
  }
  // น้ำแข็งแตกเป็นเยลลี่หิมะหนึ่งกอง: ตกอยู่แถวเดิม ถ้าใกล้ตัวเกินไปก็กระเด็นไปข้างหน้าให้เก็บทัน  แตกในพายุได้โบนัส
  shatter(o) {
    const y = o.hang ? 250 : 75, to = Math.max(o.x, this.x + this.speed * 0.45 + 180); o.smash = o.ice = true; o.hit = this.time; this.events.push({ ev: 'shatter', x: o.x, y });
    SNOW.forEach(([a, b], i) => this.spawn(i % 2 ? 'X' : 'Y', to + a, b, { x: o.x, y, t: 0.34 + i * 0.03, arc: 90, free: true }));
  }
  // แช่แข็งทุกอย่างที่เข้ามาในจอ แล้วแตกทีละชิ้น
  frost(on) {
    const s = SKILL.ch530; if (on) for (const o of this.near(60, this.view + 30)) if (!o.freeze) { o.freeze = true; this.frozen.push({ o, t: this.time }); }
    this.frozen = this.frozen.filter(({ o, t }) => { if (o.smash || o.x < this.x - 300) return false; if (this.time - t < s.frozen) return true; this.shatter(o); return false; });
  }
  smash(o) {
    o.smash = true; o.hit = this.time; this.score += 500 + (this.cookie === 'ch28' ? SKILL.ch28.combo : 0); this.events.push({ ev: 'smash', x: o.x, y: 80 });
    if (this.dash) for (let i = 0, n = Math.min(14, 5 + this.combo++); i < n; i++) { const at = (this.combo * 0.31 + i * 0.618) % 1; this.leaf(o.x + 330 + at * 620, 70 + i * 0.755 % 1 * 330, { x: o.x, y: 90, t: 0.4 + i * 0.02, arc: 150 }); }   // ยิ่งพังต่อเนื่องใบไม้ยิ่งเยอะ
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
    const before = it.y, k = this.tileAt(it.x); it.y += it.vy * DT; it.vy -= g * DT;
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
  pitAt(x) { return '0~'.includes(this.tileAt(x)) && !this.covers.has(Math.floor(x / TILE)); }
  // เวอร์ชันแก้: ระหว่างพุ่ง เมฆผุดปิดหลุมข้างหน้าทั้งหลุมและค้างไว้ เหยียบได้จริง หมดเวลากลางหลุมก็ไม่ตก
  cloud(far = 480) {
    for (let i = Math.floor((this.x - 60) / TILE); i * TILE < this.x + far; i++) if (this.pitAt((i + 0.5) * TILE)) for (let j = i; this.pitAt((j + 0.5) * TILE); j++) this.covers.set(j, this.time + (j - i) * 0.05);
    if (this.y < 0) { this.y = this.vy = this.jumps = 0; this.grounded = true; }
  }
  // จุดที่เพ็ทจะวางไอเทมเก็บได้ง่ายไหม: ไม่มีหลุมหรือสิ่งกีดขวางรอบ ๆ
  clear() { const at = 560 + this.speed * 0.4; return this.grounded && ![-240, -120, 0, 120].some(d => this.pitAt(this.x + at + d)) && !this.near(at - 190, at + 130).length; }
  // debt = พลังที่เสียไประหว่างพุ่งและยังไม่ได้คืน  ไม่มีทางหมดหลอดระหว่างพุ่ง
  burn() {
    const s = SKILL.mod, b = this.beams.find(b => Math.abs(b.x - this.x) < s.wide * 0.9);
    if (!b) { this.lose(s.burn * DT); return; }
    if (b !== this.bright) { this.bright = b; if (this.debt > 3) this.events.push('refill'); }
    this.repay(s.refill * DT);
  }
  lose(most) { const lost = Math.min(most, Math.max(0, this.energy - 1)); this.energy -= lost; this.debt += lost; }
  repay(most) { const back = Math.min(most, this.debt, this.maxEnergy - this.energy); this.energy += back; this.blue = Math.min(this.energy, this.blue + Math.min(most, this.debt)); this.debt = Math.max(0, this.debt - most); }   // คืนส่วนสีฟ้าครบเสมอ แม้หลอดเต็มเพราะเก็บยาไปก่อน
  // ฝูงหิ่งห้อย: ช่วยพังสิ่งกีดขวาง เก็บเยลลี่ทั้งจอ และปิดหลุมให้ ไล่จากใกล้ไปไกลทีละชิ้น  ไอเทมพลังพิเศษเหลือไว้ให้เก็บเอง
  parade() {
    const p = this.troop, x = this.x, lot = o => o.x * 0.0137 % 1; p.t += DT;
    const due = (o, near, wide) => o.x - x < Math.min(near + lot(o) * wide, p.t * 1500 - 60), swoop = (x, y) => { if (this.time >= p.next) { p.next = this.time + 0.045; this.events.push({ ev: 'swoop', x, y }); } };
    for (const o of this.near(-60, this.view)) if (due(o, 380, 420)) { swoop(o.x, 80); this.smash(o); for (let i = 0; i < 4; i++) this.leaf(o.x + 260 + i * 70, 110 + i * 755 % 4 * 60, { x: o.x, y: 90, t: 0.4 + i * 0.03, arc: 130 }); }
    const pick = it => { if (!it.got && !it.from && it.x > x - 120 && !ITEM[it.k].power && !'JT'.includes(it.k) && (it.sent || due(it, 260, 560))) { if (!it.sent) { it.sent = this.time; swoop(it.x, it.y); } else if (this.time - it.sent > 0.28) { this.take(it); this.score += SKILL.mod.friend; } } };       // หิ่งห้อยบินไปถึงก่อนจึงเก็บ
    for (let i = this.firstItem; i < this.items.length && this.items[i].x < x + this.view; i++) pick(this.items[i]);
    if (!this.dash) this.extra.forEach(pick);                               // ระหว่างพุ่ง ใบไม้เป็นของคุกกี้
  }
  // แสงและเยลลี่ใบไม้ของการพุ่ง
  inBeam(it) { return this.dash && this.beams.some(b => Math.abs(it.x - b.x) < SKILL.mod.wide * (1 - it.y / 1100)); }
  leaf(x, y, from) { if (this.extra.length < 230) { this.spawn('l', x, y, from); Object.assign(this.extra.at(-1), { fall: 70 + this.rand() * 90, lum: 0 }); } }
  glade() {
    const s = SKILL.mod, x = this.x, r = this.rand, end = x + this.view + 160;
    if (!this.beams.length) { this.combo = 0; this.beat = 0; this.beams.push({ x: x + 330, t: this.time }); for (let i = 0; i < 26; i++) this.leaf(x + 160 + i * 0.618 % 1 * (this.view + 60), 330 + r() * 330); }
    for (let b; (b = this.beams.at(-1)).x < end;) { const at = b.x + s.gap + r() * 110; this.beams.push({ x: at, t: this.time }); for (let i = 0; i < 6; i++) this.leaf(at + (r() - 0.5) * 180, 60 + i * 72 + r() * 70); }
    this.beams = this.beams.filter(b => b.x > x - 500);
    if ((this.beat -= DT) <= 0) { this.beat += s.rain; this.leaf(x + this.view + 60 + r() * 60, 60 + r() * 500); }
  }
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
    if (this.busy || !this.twice) return;
    for (const m of this.pack.length ? this.pack : this.mate ? [this.mate] : []) {
    const gap = m.x - this.x, must = this.near(-10, 230).some(o => !o.hang) || [60, 120, 180].some(d => this.pitAt(this.x + d));
    if (gap > -20 && gap < (must ? 120 : 215)) m.under = true; }
  }
  // วิ่งบนพื้น หลบหนาม ข้ามหลุม  hop = แรงกระโดด
  trail(m, g, hop) {
    const pit = '0~'.includes(this.tileAt(m.x + 30)), close = this.obstacles.slice(this.firstObstacle, this.firstObstacle + 30).filter(o => !o.smash && Math.abs(o.x - m.x) < 130);
    m.slide = m.grounded && close.some(o => o.hang);
    if (m.grounded && !m.under && (pit || close.some(o => !o.hang && o.x > m.x))) { m.vy = hop; m.grounded = false; }
    if (!m.grounded) { m.y += m.vy * DT; m.vy -= g * DT; if (m.y <= 0) { m.y = 0; if (pit && !m.under) m.vy = hop; else m.grounded = true; } }
  }
  meets(m) { return Math.abs(m.x - this.x) < 46 && this.y < m.y + 110 && m.y < this.y + (this.sliding ? SLIDE_H : HEAD); }
  // ตั้งใจข้าม: ตัวข้างหน้าผ่อนฝีเท้าพอดีให้เราข้ามพ้นก่อนเท้าแตะพื้น
  dodge(gap, base, g) { const air = this.grounded ? 0 : (this.vy + Math.sqrt(Math.max(0, this.vy ** 2 + 2 * g * this.y))) / g; return gap > -80 && air ? Math.max(0, Math.min(base * 0.78, this.speed - (gap + 130) / Math.max(air, 0.05))) : base * 0.3; }
  runMate() {
    const x = this.x, base = speedAt(x), g = this.gravity, hop = Math.sqrt(2.2 * g * JUMP_H);
    if (this.rest) { this.rest.y = Math.max(0, this.rest.y - 500 * DT); if (this.rest.x < x - 500) this.rest = null; }
    if (this.pack.length) return this.runPack(base, g, hop);
    const m = this.mate;
    if (!m) {
      if ((this.mateWait -= DT) > 0 || this.busy || x > this.end - 9000) return;
      const ids = Object.keys(COOKIES).filter(id => !RELAY.never.includes(id) && id !== this.cookie), one = id => ({ id, x: x + this.view + 92, y: 0, vy: 0, grounded: true, lead: false, slide: false });
      if (++this.turns >= RELAY.sure || this.rand() < RELAY.luck) {           // ฟินาเล่คุกกี้ผลัด: ออกมาพร้อมกันทุกตัว ไม่ซ้ำ
        this.turns = 0; this.packAge = 0; this.pack = ids.map((id, i) => ({ ...one(id), x: x + this.view + 92 + i * 80, i, wait: 0.5 + this.rand() })); this.events.push('pack'); return;
      }
      this.mate = one(ids[Math.floor(this.rand() * ids.length)]); return;
    }
    m.px = m.x; m.py = m.y;
    const gap = m.x - x, busy = this.busy;
    // โดนตัวกันเมื่อไรก็เปลี่ยนตัวเสมอ แม้กระโดดสองชั้น
    if (this.grounded && gap > 60) m.under = false;
    m.x += DT * (m.under ? this.dodge(gap, base, g) : busy ? this.speed * (gap < 700 ? 1.3 : 1) : base * (gap > 420 ? 0.6 : 0.78));
    this.trail(m, g, hop);
    if (gap < -420) { this.mate = null; this.mateWait = RELAY.missed; }
    else if (!busy && this.meets(m)) this.swap(m.id);
  }
  // ฟินาเล่คุกกี้ผลัด: วิ่งสลับแซงกันกลางจอ แล้วค่อย ๆ เข้ามาใกล้ให้เลือก  เก็บได้ตัวหนึ่ง ที่เหลือ (gone) เร่งหนีออกนอกจอ
  runPack(base, g, hop) {
    const n = this.pack.length, busy = this.busy; if (!busy) this.packAge += DT;
    const t = this.packAge, middle = Math.max(110, 560 - Math.max(0, t - RELAY.weave) * 75);
    if (t > RELAY.stay && !this.pack[0].gone) { for (const m of this.pack) m.gone = true; this.mateWait = RELAY.missed; }
    for (const m of this.pack) {
      m.px = m.x; m.py = m.y; const gap = m.x - this.x;
      if (gap < -46) m.pass = true; else if (gap > 120) m.pass = false;                    // ถูกข้ามไปแล้ววิ่งแซงกลับขึ้นไป ไม่นับว่าชน
      if (this.grounded && gap > 60) m.under = false;
      const want = middle + 210 * Math.sin(this.time * (0.95 + 0.22 * m.i) + m.i * 6.283 / n);
      m.x += DT * (m.gone ? this.speed + 900 : m.under ? this.dodge(gap, base, g) : Math.max(base * 0.2, this.speed + Math.max(-base * 0.7, Math.min(520, (want - gap) * 2.2))));
      if (m.grounded && !m.gone && gap > 170 && (m.wait -= DT) <= 0) { m.wait = 0.7 + this.rand() * 1.3; m.vy = hop * (0.6 + 0.45 * this.rand()); m.grounded = false; }
      this.trail(m, g, hop);
    }
    this.pack = this.pack.filter(m => !m.gone || m.x - this.x < this.view + 240);
    const got = !busy && this.pack.find(m => !m.gone && !m.pass && this.meets(m)); if (got) this.swap(got.id);
  }
  swap(id) {
    const old = { id: this.cookie, x: this.x, px: this.x, y: Math.max(0, this.y), py: Math.max(0, this.y), vy: 0, grounded: false, slide: false, t: this.time };
    this.setCookie(id); this.energy = Math.min(this.maxEnergy, this.energy + ITEM.M.energy);   // ผลัดตัวได้พลังเท่ายาขวดเล็ก
    this.mate = this.rest = null; this.mateWait = RELAY.again; this.safe = Math.max(this.safe, 1); this.hurt = 0;
    this.rest = old; for (const m of this.pack) m.gone = true; this.pack = this.pack.filter(m => m.id !== id);   // ตัวเก่าหยุดพัก ตัวที่ไม่ได้เลือกวิ่งหนีออกจอ
    this.events.push({ ev: 'swap', x: this.x, y: this.y + 60, id });
    if (id === 'ch37') { this.go('party', SKILL.ch37.party); this.fired = 0; this.first = Math.floor(this.rand() * 10); }
    if (id === 'ch28') this.release();
    if (id === 'ch33') this.go('lance', this.mod ? SKILL.mod.lance : SKILL.ch33.lance);
    if (id === 'ch529') this.go('change', SKILL.ch529.change);
    if (id === 'ch530') this.go('storm', SKILL.ch530.big + SKILL.ch530.storm);
    if (id === 'ch01') { this.blast = POWER.blast; this.events.push('blast'); }
  }
  shoot(r) { r.t = SKILL.ch37.fuse; r.ev = 'rocket'; this.rockets.push(r); this.events.push(r); }
  // ---------- เชอร์รี่
  get tier() { return Math.min(4, Math.floor(this.clean / SKILL.ch28.grow)); }                    // ขั้นความอลังการ ยิ่งไม่ชนนานยิ่งสูง
  bomb(to, high, more) { this.bombs.push({ x: this.x + 40, y: this.y + 90, to, high, born: this.time, fuse: SKILL.ch28.fuse, ...more }); }
  // ปาระเบิดใส่สิ่งกีดขวางข้างหน้า
  lob(n) {
    const from = this.x + this.speed * SKILL.ch28.fuse + 300;
    for (const o of this.near(170, 1400).filter(o => o.x > from && !this.bombs.some(b => !b.dots && Math.abs(b.to - o.x) < 60)).slice(0, n)) this.bomb(o.x, o.hang ? 230 : 60);
  }
  // พลุรูปทรง: แตกตรงที่มีเยลลี่ของด่านเท่านั้น เยลลี่เรียงเป็นรูปค้างอยู่กลางอากาศ และไม่ซ้อนรูปที่เพิ่งจุด  คืนค่าว่าจุดได้ไหม
  // high = ความสูงที่อยากได้, reach = มองหาเยลลี่ไกลออกไปอีกเท่าไร  ตอนแตกจะอยู่กลางจอค่อนขวา ไม่ใกล้ตัว
  shell(art, size, high, reach = this.view * 0.4, bear = false, skip = 0) {
    const from = this.x + this.speed * SKILL.ch28.fuse + Math.max(this.view * 0.62, this.speed * 0.5 + size) + skip, roll = this.rand(), style = roll < 0.45 ? 0 : roll < 0.75 ? 1 : roll < 0.875 ? 2 : 3; let best = null, near = 1e9;      // เชอร์รี่ออกบ่อยกว่าดาว และรูปใหญ่กว่า
    if (style < 2) size = Math.min(SKILL.ch28.huge, size * 1.18);
    const dots = trace(art, size, style < 2 ? 21 : 26); if (this.extra.length + this.bombs.reduce((n, b) => n + (b.dots ? b.dots.length : 0), 0) + dots.length > 480) return false;                              // ของบนจอเยอะพอแล้ว
    this.marks = this.marks.filter(m => m.x > this.x - 300);
    for (let i = this.firstItem; i < this.items.length && this.items[i].x < from + reach; i++) {
      const it = this.items[i]; if (it.got || it.x < from || !'13IBa'.includes(it.k)) continue;
      const y = Math.min(Math.max(high + (it.y - high) * 0.3, size + 40), Math.max(size + 40, 385 - size)), far = it.x - from + Math.abs(y - high) * 1.5;
      if (far < near && this.marks.every(m => Math.hypot(m.x - it.x, m.y - y) > (m.size + size) * 0.95)) { near = far; best = { x: it.x, y }; }
    }
    if (!best) return false;
    this.marks.push({ ...best, size });
    this.bomb(best.x, best.y, { dots, size, tone: art.tone, bear, style, blend: BLEND[Math.floor(this.rand() * 4) % 4] }); return true;
  }
  burst(b) {
    const s = SKILL.ch28; b.done = true; this.events.push({ ev: 'cherry', x: b.to, y: b.high, size: b.size || 90, shape: !!b.dots });
    for (const o of this.near(-60, 2200)) if (Math.abs(o.x - b.to) < s.wide) this.smash(o);
    if (!b.dots) { for (let i = 0; i < s.jelly; i++) this.spawn('C', b.to - 20 + i * 36, 48 + 105 * Math.sin((i + 0.5) / s.jelly * Math.PI), { x: b.to, y: b.high, t: 0.3 + i * 0.03, arc: 70 }); return; }
    if (b.bear) this.spawn('H', b.to, b.high, { x: b.to, y: b.high, t: 0.38, arc: 1 });       // แถมยาปาร์ตี้เยลลี่หมีกลางรูป
    b.dots.forEach(([dx, dy, k]) => {                                       // style: 0 เชอร์รี่ล้วน 1 เชอร์รี่ตกแต่งด้วยดาว 2 ดาวสองสีตามรูป 3 ดาวไล่สีบนลงล่าง
      const star = b.style === 1 ? k === '4' : b.style > 1;
      if (b.bear && Math.hypot(dx, dy) * b.size < 44) return;
      this.spawn(star ? 'S' : 'C', b.to + dx * b.size, Math.max(34, b.high + dy * b.size), { x: b.to, y: b.high, t: 0.38, arc: 1 }); this.extra.at(-1).c = b.style === 3 ? b.blend[Math.min(b.blend.length - 1, Math.floor(Math.max(0, 1 - dy) / 2.01 * b.blend.length))] : b.tone[+(k === '4')];
    });
  }
  // เก็บเยลลี่พลุ: ลูกใหญ่ = ปาหลายลูกคนละมุมจอ  ลูกธรรมดาช่วงเกจเต็ม = หนึ่งลูกสุ่มขนาด นาน ๆ ทีได้ลูกยักษ์
  pick(it) {
    const s = SKILL.ch28, r = () => this.rand(), any = list => list[Math.floor(r() * list.length) % list.length], till = this.time + 2;
    if (it.big) {
      const spots = [[0.02, 110], [0.34, 300], [0.02, 300], [0.34, 110], [0.18, 205]];           // [เลื่อนไปขวากี่ส่วนของจอ, ความสูง]
      this.queue.unshift(...Array.from({ length: s.spray }, (_, i) => ({ art: any(CHERRY_SHAPES), size: any([72, 84, 96]), high: spots[i % 5][1], skip: spots[i % 5][0] * this.view, reach: 240, till, gap: 0.07 }))); return;
    }
    if (this.queue.length >= 8) return;
    const luck = r(), high = 105 + r() * 215;
    if (luck > 0.86 && this.time > this.luckyWait) { this.luckyWait = this.time + s.lucky; this.queue.unshift({ art: any(CHERRY_HUGE), size: any([140, s.huge]), high: 215, reach: 500, till }); }
    else if (luck > 0.58) this.queue.push({ art: any(CHERRY_SHAPES), size: any([88, 104]), high, reach: 500, till });
    else this.queue.push({ art: any(CHERRY_SMALL), size: any([50, s.small, 70]), high, reach: 500, till });
  }
  // ปล่อยระเบิดที่สะสมไว้พร้อมกันเป็นแถว
  release() {
    this.go('mad', SKILL.ch28.mad); this.queue = []; this.beat = 0.3; this.plant(140, this.view + 40, 99);   // เยลลี่ในจอเปลี่ยนพร้อมกันจังหวะเดียวกับพลุเปิดโชว์
    for (let i = 0; i < SKILL.ch28.need; i++) this.shell(CHERRY_SMALL[(i + this.fired) % 4], 70, i % 2 ? 285 : 125, 700);
  }
  // ลูกใหญ่ช่วงปกติ: เป็นชิ้นเพิ่มลอยในช่องว่างข้างแถวเยลลี่ก่อนเข้าจอ ไม่แตะเยลลี่ของด่าน  คืนค่าว่าวางได้ไหม
  gift() {
    const x = this.x + this.view + 90, gear = k => ITEM[k].power || ITEM[k].energy || 'GH#'.includes(k), list = this.items.slice(this.firstItem).filter(i => !i.got && i.x > x - 180 && i.x < x + 600); let best = null, top = 0;
    for (let at = x; at < x + 420 && at < this.end - 1500; at += 35) for (const y of [150, 190, 235, 280]) {
      let free = 170, room = 150; for (const i of list) { const d = Math.hypot(i.x - at, i.y - y) - ITEM[i.k].r; if (gear(i.k)) free = Math.min(free, d); else room = Math.min(room, d); }
      const good = free * 3 + room - y / 40; if (free > 105 && good > top) { top = good; best = { x: at, y }; }       // ห่างจากยาและไอเทม ส่วนเยลลี่ที่ทับกันจะถูกเก็บให้ตอนเปิดเวที
    }
    if (!best) return false;
    this.spawn('B', best.x, best.y); this.extra.at(-1).big = true; return true;
  }
  // เชอร์รี่ยักษ์โผล่เข้าจอ: เปิดเวทีให้ ระเบิดสิ่งกีดขวางรอบ ๆ ปิดหลุมทั้งหลุม แล้วดาวพุ่งออกจากกลางลูกมาเรียงล้อม
  openStage(it) {
    const s = SKILL.ch28, at = Math.floor(it.x / TILE), n = this.stages++, tone = BLEND[n % BLEND.length]; it.stage = this.time;
    for (const o of this.near(0, this.view + 400)) if (Math.abs(o.x - it.x) < s.stage) this.smash(o);
    for (const o of [...this.items.slice(this.firstItem), ...this.extra]) if (!o.got && !o.big && Math.hypot(o.x - it.x, o.y - it.y) < s.frame + 26 + ITEM[o.k].r && !ITEM[o.k].power && !ITEM[o.k].energy && !'GH#LB'.includes(o.k)) this.take(o);   // เก็บเยลลี่รอบ ๆ ให้เลย เหลือแต่ดาว
    const pit = i => this.pitAt((i + 0.5) * TILE), fill = i => this.fills.set(i, this.time + Math.abs(i - at) * 0.05);
    for (let i = Math.floor((it.x - s.stage) / TILE); i * TILE < it.x + s.stage; i++) if (pit(i)) { fill(i); for (const d of [-1, 1]) for (let j = i + d; pit(j); j += d) fill(j); }
    for (const [dx, dy] of trace(STAGE[n % STAGE.length], s.frame, 31)) {
      this.spawn('S', it.x + dx * s.frame, it.y + dy * s.frame, { x: it.x, y: it.y, t: 0.42, arc: 1 }); this.extra.at(-1).c = tone[Math.min(tone.length - 1, Math.floor(Math.max(0, 1 - dy) / 2.01 * tone.length))];
    }
    this.events.push({ ev: 'stage', x: it.x, y: it.y });
  }
  // เยลลี่ธรรมดาในช่วงข้างหน้ากลายเป็นเยลลี่พลุ (เฉพาะช่วงเกจเต็ม)  n = กี่ชิ้น
  plant(from, to, n) {
    for (let i = this.firstItem; n && i < this.items.length && this.items[i].x < this.x + to; i++) { const it = this.items[i]; if (!it.got && it.x > this.x + from && '13I'.includes(it.k)) { it.was = it.k; it.k = 'B'; it.lit = this.time; n--; } }
  }
  // หมดเกจ: เยลลี่พลุที่เหลือระเบิดหายไป กลับเป็นเยลลี่เดิม
  revert() { for (const it of this.items) if (it.k === 'B' && !it.got) { it.k = it.was; if (it.x > this.x - 260 && it.x < this.x + this.view + 60) this.events.push({ ev: 'revert', x: it.x, y: it.y }); } }
  // จรวดชาร์จเต็ม: เลือกพื้นเรียบข้างหน้า พุ่งไปทุบให้เป็นหลุม เชอร์รี่จะได้ลงไปแล้วขี่ขึ้นมา  กระโดดพ้นได้ก็จะลองใหม่
  smite() {
    const s = SKILL.ch28, k = this.strike;
    if (!k) {
      if (this.petAge < s.full || this.petWait > 0 || this.phase || this.blast || this.magnet || this.missed && this.safe > 0 || this.x > this.end - 8500 || (this.strikeWait -= DT) > 0) return;
      let i = Math.ceil((this.x + this.speed * s.dash + 300) / TILE); if ([-1, 0, 1, 2, 3, 4, 5, 6].some(n => (this.y < 60 ? '~0' : ':~0').includes(this.tileAt((i + n + 0.5) * TILE)))) return;
      this.strike = { t: this.time, i, x: (i + s.hole / 2) * TILE, done: false }; this.events.push('dash'); return;
    }
    if (!k.done && this.time - k.t >= s.dash) {
      k.done = true; for (let n = 0; n < s.hole; n++) this.holes.set(k.i + n, this.time + Math.abs(n - s.hole / 2 + 0.5) * 0.04);   // แตกจากกลางหลุมออกไปสองข้าง
     
      for (const o of this.near(0, 2400)) if (o.x > k.i * TILE - 40 && o.x < (k.i + s.hole) * TILE + 40) this.smash(o);
      this.events.push({ ev: 'crack', x: k.x, y: 20 });
    }
    if (k.done && this.x > (k.i + s.hole) * TILE + 60) { this.strike = null; this.missed = true; this.strikeWait = 0.3; }   // ไม่ได้ลงหลุม: โกรธอีกรอบทันทีที่หมดสถานะอมตะ
  }
  cherry() {
    const s = SKILL.ch28, x = this.x, old = this.tier;
    if (this.petWait > 0 && (this.petWait -= DT) <= 0) this.events.push('petReady');
    this.petAge += DT; this.smite();
    if (!this.hurt) { this.rush = Math.min(s.fast, this.rush + s.fast / s.ramp * DT); this.clean += DT; if (this.tier > old) this.events.push('tier'); }
    for (const b of this.bombs) {
      const t = (this.time - b.born) / b.fuse; b.px = b.x;
      if (b.sx === undefined) { b.sx = b.x; b.sy = b.y; }
      if (t >= 1) { this.burst(b); continue; }
      b.x = b.sx + (b.to - b.sx) * t; b.y = b.sy + (b.high - b.sy) * t + 170 * Math.sin(t * Math.PI);
    }
    this.bombs = this.bombs.filter(b => !b.done);
    if (this.fury > 0) {                                                     // fury = เวลาคลั่งที่เหลือระหว่างอยู่กับจรวด ลงแล้วยังเหลือก็คลั่งต่อ
      if (!this.flying && !this.sunk) { this.phase = 'mad'; this.timer = this.fury; this.fury = 0; this.beat = 0.3; }
      else if ((this.fury -= DT) > 0.3) this.plant(140, this.view + 40, 99); else if (this.fury <= 0) { this.fury = this.count = 0; this.queue = []; this.revert(); }
    }
    if (this.sunk) return this.climb();
    const lane = (i, size) => i % 2 ? Math.max(size + 40, 385 - size) : size + 40;                 // สลับแถวล่างกับแถวบน
    this.bearWait -= DT;
    for (const it of this.extra) if (it.big && !it.stage && it.x < x + this.view - 120) this.openStage(it);
    const calm = () => s.calm[0] + this.rand() * (s.calm[1] - s.calm[0]);
    if ((this.beat -= DT) <= 0 && this.bigNext && !this.phase) {               // ช่วงปกติสลับกันทีละอย่าง: ปาเอง → เชอร์รี่ยักษ์ให้เก็บ → ปาเอง ห่างกัน 2-3.5 วินาที
      if (this.gift()) { this.bigNext = false; this.giftTry = 0; this.beat = calm(); this.events.push('gift'); }
      else if ((this.giftTry += 0.12) > 1) { this.bigNext = false; this.giftTry = 0; } else this.beat = 0.12;      // ไม่มีที่วางนานเกินไป ข้ามไปปาเองแทน
    } else if (this.beat <= 0) {
      const i = this.fired, size = s.size[this.tier], big = this.tier > 2 && i % 4 === 3, bear = !big && this.bearWait <= 0 && !this.bears && this.rand() < 0.7, before = [this.bombs.slice(), this.marks.slice()]; let lit = 0; this.lob(2);
      if (big) lit += this.shell(CHERRY_HUGE[Math.floor(this.rand() * 4) % 4], s.huge, 225);
      for (let n = 0; !lit && n < 1 || !big && n < (this.phase && !this.flying ? s.shells[this.tier] : 1); n++) lit += this.shell(CHERRY_SHAPES[(i * 5 + n) % 12], size, lane(i + n, size), this.view * 0.4 + n * 200, bear && !n);
      if (lit && !this.phase) {                                              // ปาพร้อมกัน 3-5 ลูก ตกคนละที่
        const total = 3 + Math.floor(this.rand() * 3), spots = [[0.3, 300], [0, 110], [0.3, 110], [0, 300], [0.15, 205], [0.42, 200]], turn = Math.floor(this.rand() * 6);
        for (const small of [size * 0.8, 66, 52]) for (let n = 0; n < 6 && lit < total; n++) { const [part, high] = spots[(n + turn) % 6]; lit += this.shell(CHERRY_SHAPES[(i * 5 + n * 7 + 3) % 12], small, high, 600, false, part * this.view); }
        if (lit < 3 && (this.throwTry += 0.12) < 1.2) { [this.bombs, this.marks] = before; lit = 0; }      // ข้างหน้ามีที่ไม่ถึง 3 ลูก รออีกนิดค่อยปา
      }
      if (!lit) this.beat = 0.12;                                          // ช่วงนี้ไม่มีเยลลี่ รอจนกว่าจะมี
      else {
        if (this.bombs.some(b => b.bear && b.born === this.time)) this.bearWait = s.bear; this.fired++; this.beat = this.phase ? s.rapid : calm(); this.events.push(this.phase ? 'throwMad' : 'throw');
        if (!this.phase) { this.count = Math.min(s.need, this.count + 1); this.bigNext = true; this.throwTry = 0; }
      }
    } else if (this.flying && Math.floor(this.time / 0.22) > Math.floor((this.time - DT) / 0.22)) this.lob(1);
    if ((this.pop -= DT) <= 0 && this.queue.length) {                       // พลุที่ได้จากเยลลี่พลุออกไปทีละลูก ถ้าจุดนั้นยังไม่มีเยลลี่หรือยังไม่ว่างก็ข้ามไปลูกถัดไปก่อน
      const at = this.queue.findIndex(q => this.shell(q.art, q.size, q.high, q.reach, false, q.skip || 0)); this.pop = 0.06;
      if (at >= 0) { this.pop = this.queue[at].gap || s.gap; this.queue.splice(at, 1); this.events.push('throwMad'); }
      this.queue = this.queue.filter(q => q.till > this.time);
    }
    if (this.phase === 'mad') { if (this.timer > 0.3) this.plant(140, this.view + 40, 99); else if (this.timer <= 0) { this.phase = ''; this.count = 0; this.queue = []; this.bigNext = false; this.beat = 2 + this.rand(); this.revert(); this.safe = Math.max(this.safe, 0.6); } }
    else if (!this.phase && this.count >= s.need) this.release();
  }

  // ---------- ความสามารถของคุกกี้
  skill() {
    if (this.cookie !== 'ch28' && (this.sunk || this.flying)) { this.timer -= DT; if (this.sunk) this.climb(); if (this.herd.length) this.lead(); return; }
    const s = SKILL[this.cookie]; if (!s) return;
    const x = this.x, go = (phase, timer) => this.go(phase, timer);
    this.clock += DT; this.timer -= DT;
    if (this.cookie === 'ch28') return this.cherry();

    if (this.cookie === 'ch33') {
      if (this.showing) this.parade();
      if ((this.glow -= DT) <= 0 && !this.blast && x < this.end - 3000) {
        if (this.modded && !this.troop) { if (this.grounded && !this.errand) { this.troop = { t: 0, next: 0 }; this.events.push('swarm'); } }        // เรียกฝูงมาโชว์ก่อน จบแล้วค่อยเสกไอเทม  ซ้อนกับการพุ่งของคุกกี้ได้
        else if (!this.showing && !this.phase && this.clear()) { this.errand ||= { k: 'J', t: 0, mid: !!this.troop && !this.lure }; this.troop = null; this.glow = s.item; } }
      if (this.modded && !this.shield && (this.shieldWait -= DT) <= 0 && !this.errand && x < this.end - 3000 && this.clear()) { this.shieldWait = SKILL.mod.shield; this.errand = { k: 'T', t: 0, mid: !!this.troop && !this.lure }; }
      const e = this.errand; if (e) { const was = e.t; e.t += DT; if (was < 0.4 && e.t >= 0.4) { this.spawn(e.k, x + 560, 105, e.mid ? { x: x + this.hub, y: 281, t: 0.45, arc: 50 } : undefined); this.events.push('gem'); } if (e.t >= 0.8) this.errand = null; }   // เพ็ทบินไปวางไอเทมข้างหน้าแล้วกลับ  mid = อยู่กลางวงอยู่แล้ว เสกตรงนั้นให้ไอเทมลอยลงมา (hub = ระยะจากคุกกี้ถึงกลางวง)
      if (this.dash) this.glade();
      if (!this.phase) { if (this.clock >= (this.mod ? SKILL.mod.every : s.every) && !this.blast) go('aim', s.aim); return; }
      if (this.timer > 0) return;
      if (this.phase === 'aim') { this.beams = []; go('lance', this.mod ? SKILL.mod.lance : s.lance); }
      else if (this.phase === 'lance') { this.energy = Math.min(this.maxEnergy, this.energy + s.heal); this.blue = Math.min(this.energy, this.blue + s.heal); this.safe = Math.max(this.safe, 1.2); this.clock = 0; go('bless', s.bless); }
      else this.phase = '';
      return;
    }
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
        else if ((this.lambWait -= DT) <= 0) { this.lambWait = 4 + this.rand(); this.lamb(x + this.view + 52); }   // แกะสุ่มโผล่ตามทาง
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
    this.chill -= DT; this.frost(this.chill > 0 || this.phase === 'storm');
    if (!this.phase) {
      if (this.count >= s.need) { go('storm', s.big + s.storm); this.combo = this.beat = this.spikes = this.flakes = 0; }
      else if (this.clock >= s.every) { this.clock = 0; this.comets = Array.from({ length: s.comets }, (_, i) => ({ x: x + 700 + i * 190, y: i % 2 ? 215 : 95, at: this.time + s.fall + i * s.gap })); go('fall', s.fall + (s.comets - 1) * s.gap + 0.02); }
    } else if (this.phase === 'fall') {
      for (const c of this.comets) if (!c.done && this.time >= c.at) {        // ดาวหิมะแตกกลางอากาศ เป็นเยลลี่ผลึกรูปเกล็ดหิมะหกแฉก
        c.done = true; this.events.push({ ev: 'ice', x: c.x, y: c.y }); this.spawn('X', c.x, c.y);
        for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.52; this.spawn(i % 2 ? 'X' : 'Y', c.x + Math.cos(a) * 66, c.y + Math.sin(a) * 66, { x: c.x, y: c.y, t: 0.28, arc: 0.01 }); }
      }
      if (this.timer > 0) return;
      this.phase = 'frozen'; this.timer = s.frozen; this.chill = s.chill; this.count = Math.min(s.need, this.count + 1); this.events.push('petal');   // เกจนับครั้งที่ปล่อยดาวหิมะ
    } else if (this.phase === 'frozen' && this.timer <= 0) this.phase = '';
    else if (this.phase === 'storm') {
      if (this.timer > s.storm) return;
      const past = s.storm - this.timer, rows = Math.floor(past / s.spike);
      if (rows >= this.spikes && this.timer > 0.8) {                        // น้ำแข็งพุ่งจากพื้นเป็นระลอก พาเยลลี่กระเด็นขึ้นมา
        this.spikes = rows + 1; this.events.push('spikes');
        for (let i = 0; i < 14; i++) this.spawn(i % 2 ? 'X' : 'Y', x + 520 + i * 52, 60 + i * 0.618 % 1 * 230, { x: x + 700 + i * 24, y: 0, t: 0.4 + i * 0.02, arc: 150 });
      }
      for (this.beat += DT / s.snow; this.beat >= 1 && this.timer > 0.5; this.beat--) {           // หิมะโปรยเป็นเยลลี่ผลึกจากฟ้า เต็มความสูงจอ
        const n = ++this.flakes, to = x + 560 + n * 0.618 % 1 * 1000, up = n * 0.755 % 1; this.spawn(n % 2 ? 'X' : 'Y', to, n % 3 ? 40 + up * 210 : 250 + up * 230, { x: to + 160, y: 600, t: 0.8, sway: 30 });
      }
      if (this.timer <= 0) { this.phase = ''; this.clock = 0; this.count = 0; }
    }
  }
}

if (typeof module !== 'undefined') module.exports = { Sim, sceneAt, RAW, SHAPES, FINALE, GRAND, HUGE, ITEM, COOKIES, SKILL, LEVEL, LENGTH, TILE, DT };
