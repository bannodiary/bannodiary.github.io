// กติกาของเกม: ด่าน การเคลื่อนที่ การชน คะแนน (ไม่ยุ่งกับภาพและเสียง จึงทดสอบด้วย node test.js ได้)
// หน่วยเป็นพิกเซลของจอ 1138x640 = 2 เท่าของหน่วยในเกม ตำแหน่ง y คือความสูงจากพื้น (ขึ้น = บวก)
// ค่าที่กำกับว่า "ตามเกม" มาจากตาราง InnerSystemConfig, CRXPlatformStatData และ JellyStatData
if (typeof module !== 'undefined') Object.assign(globalThis, require('./level.js'));

const TILE = 120, DT = 1 / 120;
const RUN_SPEED = 600, JUMP_W = 300, JUMP_H = 160, JUMP2_H = 170;       // ตามเกม
const HEAD = 124, FEET = 20, SLIDE_H = 54, PLATFORM = 120, EDGE = 36, LEDGE = 40;              // ตามเกม
const EASY = { buffer: 0.2, late: 0.12, deep: 100 };                   // ช่วยจังหวะนิ้ว: กดก่อนเท้าแตะพื้นได้กี่วินาที, กดหลังเลยขอบกี่วินาทียังนับเป็นกระโดดชั้นแรก, ยังไม่ได้กระโดดร่วงลึกแค่ไหนยังกดกลับขึ้นมาได้
const DRAIN = 3, HIT_COST = 40, BOOST = 230;                          // หน่วยพลังตามเกม: ลดต่อวินาที, เสียต่อการชน (InnerSystemConfig), พลังเสริมระดับ 50 ให้คุกกี้ทุกตัว (upgrade01_50)
const SAFE_TIME = 2, HURT_TIME = 0.5;
const POWER = { blast: 2.2, giant: 3.4, magnet: 2.8, bears: 3.4 };                  // วินาที ตามเกม

// พื้น: 0 หลุม  : พื้นที่มีแท่นลอย  ~ หลุมที่มีแท่นลอย  ตัวอื่นคือพื้นธรรมดา (อาจมีสิ่งกีดขวาง)
const RAW = PARTS.map(p => p[1]).join(''), LEVEL = RAW.replace(/[cq]/g, '0');   // q = หลุมที่มีของห้อยอยู่ข้างบน  c = พื้นยุบ ถล่มเป็นหลุมก่อนเราไปถึง
const LENGTH = LEVEL.length * TILE;
const tileAt = x => LEVEL[Math.floor(x / TILE) % LEVEL.length] || '1';      // เลยท้ายด่านแล้ววนกลับไปฉากแรก
const partAt = x => PARTS[Math.max(0, Math.floor(x / TILE / 12)) % PARTS.length];
const speedAt = x => RUN_SPEED * (x < LENGTH ? partAt(x) : PARTS.at(-1))[0];       // วนด่านแล้ววิ่งเร็วเท่าท้ายรอบแรกไปตลอด ไม่กลับไปช้า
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
  const speed = o.fast ?? speedAt(o.x);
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
  O: { score: 600, r: 26 },                                               // เยลลี่ที่เรียงเป็นคำ
  V: { score: 20000, r: 32 },                                              // ชีสเค้ก: บัตรเชิญ
  Z: { score: 80000, r: 46 },                                             // ชีสเค้ก: จดหมายพิเศษรอบฟินาเล่
  u: { score: 9500, r: 32 },                                              // ปุยฝ้าย: กองเยลลี่ตอนเก็บแกะ
  L: { score: 0, r: 66 }, w: { score: 22400, r: 32 },                     // ปุยฝ้าย: ลูกแกะหลับ, เยลลี่ขนแกะ
  C: { score: 2500, r: 32 }, S: { score: 4000, r: 32 }, B: { score: 12000, r: 36 },   // เชอร์รี่: เยลลี่เชอร์รี่ เยลลี่ดาว และเยลลี่พลุ (เก็บแล้วยิงพลุ)
  l: { score: 7325, r: 28 },                                               // พิทาชิโอเวอร์ชันแก้: เยลลี่ใบไม้หิ่งห้อย
  $: { score: 15000, r: 42 },                                                // ด่านบอส: ระเบิด เก็บแล้วขว้างใส่บอส
  T: { score: 50000, r: 56 },                                                // พิทาชิโอเวอร์ชันแก้: ไอเทมโล่
  A: { score: 437, r: 36 },                                                // ตัวอักษร BONUSTIME (it.n = ตัวที่เท่าไร)
  y: { score: 12000, energy: 15, power: 'blast', r: 44 },                   // หิ่งห้อยที่มาช่วยคุกกี้อื่น: พุ่งสั้นกว่า
  J: { score: 50000, energy: 30, power: 'blast', r: 56 },                   // หิ่งห้อย: ฟื้นพลังพร้อมพุ่งทะยาน
  x: { score: 4600, r: 26 }, q: { score: 2800, r: 26 }, m: { score: 1500, energy: 10, r: 32 },  // x = ผลึกของราชินีน้ำแข็ง (เล็ก), q = เกล็ดหิมะของเพ็ท, m = ขวดเลือดจิ๋ว
                                                // เยลลี่เกล็ดหิมะ
  c: { score: 8000, coins: 20, r: 40 }, e: { score: 3000, energy: 15, r: 40 }, // เหรียญแมว และขวดพลังหิมะ
  X: { score: 12000, r: 40 }, Y: { score: 12000, r: 40 },                 // ราชินีน้ำแข็ง: เยลลี่ผลึก
});

// คุกกี้: พลังตามระดับ 8 ในตาราง EquipmentDataCookieRun (ผู้กล้า ระดับ 1)
const COOKIES = {
  ch01: { energy: 100 },                                                  // ตัวเปล่าไม่มีความสามารถ ใช้ในการทดสอบเท่านั้น ไม่มีให้เลือกในเกม
  ch33: { energy: 160 }, ch37: { energy: 160 }, ch28: { energy: 160 }, ch529: { energy: 160 }, ch530: { energy: 185 },
};
// ความสามารถ เวลาเป็นวินาที ระยะเป็นพิกเซล
// ch28 ch37 ใช้จำนวนและเวลาจากตารางเกม  ch529 ch530 ใช้ค่าจาก ../source/cookie_skill.py
// ราชินีน้ำแข็ง: เยลลี่เกล็ดหิมะเรียงเป็นรูปเกล็ดน้ำแข็งหกแฉก [เยื้อง, สูง] ห่างกันพอดีไม่ซ้อน
const SNOW = [[0, 0], ...[56, 112].flatMap(r => Array.from({ length: 6 }, (_, i) => [r * Math.sin(i * Math.PI / 3), r * Math.cos(i * Math.PI / 3)]))];
// เกล็ดหิมะดวงใหญ่ที่เพ็ทคายออกมา: แฉกยาวมีกิ่ง
const FLAKE = [[0, 0], ...Array.from({ length: 6 }, (_, i) => i * Math.PI / 3).flatMap(a => [...[1, 2, 3, 4].map(r => [r * 48 * Math.sin(a), r * 48 * Math.cos(a)]), ...[-1, 1].map(d => [148 * Math.sin(a + d * 0.34), 148 * Math.cos(a + d * 0.34)])])];
// เพ็ท  cat = แมวเหมียวชีสวิ่งไปวางเหรียญข้างหน้าถี่ขึ้นเรื่อย ๆ และออกไปคาบจดหมายมาให้, ice = เกล็ดหิมะสร้างสะพานข้ามหลุม ออกมาดูดเยลลี่แล้วคายเป็นดวงใหญ่
// globe = สโนว์บอลปล่อยขวดบินนำหน้า และดูดเยลลี่ไปโปรยเป็นหิมะตอนสกิลใหญ่, fly = หิ่งห้อยเสกไอเทมพุ่ง, rocket = จรวดพุ่งไปเคลียร์ทาง
const PETS = {
  own: { ch37: 'cat', ch529: 'globe', ch530: 'ice' }, kinds: ['cat', 'ice', 'globe', 'fly', 'rocket'], mine: { ch33: 'fly', ch28: 'rocket' }, trip: [0.45, 0.7, 1.25],
  cat: { first: 3, least: 2.2, faster: 0.94, fete: 15, cards: 3, coins: 9 }, ice: { luck: 0.75, ahead: 640, suck: 18, time: 2.2 }, globe: { every: 8, fly: 2.4, step: 78, luck: 0.5, gifts: 'DEFH', suck: 3, rain: 3.2 }, fly: { every: 20 }, rocket: { every: 6, blast: 430, ride: 3500 },
  show: { first: 35, again: 45, luck: 0.5, friends: 2, stay: 18, call: 1.7, bonus: 0.3 },      // เพื่อนมาอยู่ด้วย: โผล่มาเองหนึ่งตัว หรือเพ็ทหลักออกไปตามมาทีละ friends ตัว  อยู่ stay วินาทีแล้วกลับไป
};
const newPet = k => ({ k, clock: k === 'fly' ? 17 : k === 'rocket' ? 4 : 0, gap: PETS.cat.first, castAt: -9, fete: 0, paws: 0, trip: null, party: null, potion: null, big: null, born: -9, until: Infinity });
const FIREWORK = { P: 5500, 4: 5500, b: 20000 };                          // ชีสเค้ก: เหรียญที่แตกจากพลุได้คะแนนเพิ่มจากเหรียญในด่าน
const SKILL = {
  ch37: { need: 25, every: 0.45, party: 5.4, shot: 0.24, fuse: 0.45, size: 104, last: 190,
    rare: 10, fast: 0.62, luck: 0.33, sure: 3, grand: 9.6, wide: 0.62, big: 150, huge: 225, rain: 2.5  },    // เก็บบัตรเชิญครบ 25 ใบ จรวดพุ่งขึ้นแตกเป็นดอกเหรียญ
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
  ch530: { need: 6, every: 3, fall: 0.5, comets: 4, gap: 0.12, frozen: 0.45, chill: 1.1, big: 1.1, storm: 4.6, snow: 0.034, spike: 1.2 },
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
  for (const it of items) if (it.k === 'N') { const i = Math.floor(it.x / TILE / 12), next = PARTS[i + 1]; it.door = (i + 1) * 12 * TILE - it.x < 300 && (!next || next[3] !== PARTS[i][3]); }      // ขวดเปลี่ยนด่าน จำไว้ที่ตัวขวด เพราะแม่เหล็กดูดขวดออกจากที่เดิมได้
  return { obstacles, items };
}

// ด่านบอสคุกกี้ผู้กล้าหาญ: แทรกหลังขวดเปลี่ยนด่าน  luck = โอกาสต่อขวด, sure = ไม่ออกมากี่ขวดแล้วออกแน่, stay = สู้ได้นานสุดกี่วินาที
// bomb ally skill = พลังที่บอสเสียต่อระเบิดหนึ่งลูก ต่อหนึ่งท่าของเพื่อน และต่อครึ่งวินาทีที่เราใช้สกิล
const BRAVE = { luck: 0.4, sure: 3, hp: 240, stay: 45, bomb: 6, ally: 5, skill: 2.5, ahead: 600, score: 15000, friends: [3, 4.5], attack: [1.7, 2.5], angry: [1.25, 1.8], jelly: 0.35, soak: 6, cane: 620, hole: 2, calm: 4,
  level: 180, top: 7, harder: 0.14, richer: 0.3, tier: 8, heal: 0.14, heals: 2, brew: 1.6, steal: 0.03, loot: 14, cheer: 4.6,      // level = เล่นกี่วินาทีบอสเก่งขึ้นหนึ่งขั้น (เจอหนึ่งครั้งก็หนึ่งขั้น), harder richer = เลือดและคะแนนที่เพิ่มต่อขั้น, tier = สู้นานกี่วินาทีท่าอลังการขึ้นหนึ่งขั้น
  life: 5, lives: 12, beat: 0.68,
  volley: [['low', 'high', 'low'], ['high', 'low', 'high'], ['low', 'low', 'high'], ['high', 'low', 'big']] };      // life x lives = เลือดที่ไหลจากบอสเข้าคุกกี้, beat = จังหวะห่างของชุดไม้เท้า
const CANES = { low: { y: 34, h: 22, r: 34 }, high: { y: 112, h: 20, r: 34 }, big: { y: 52, h: 38, r: 46 } };      // big = ไม้เท้ายักษ์กลิ้งมากับพื้น ต้องกระโดด
//   // jelly = พลังที่เสียต่อของที่พุ่งใส่หนึ่งชิ้น รวมไม่เกิน soak ต่อวินาที, cane = ความเร็วไม้เท้าที่บอสขว้าง
// คุกกี้ผู้กล้าหาญตัวใหญ่วิ่งมาท้า: first again = รอกี่วินาทีก่อนออกมา, reach = กระโดดในระยะนี้ถือว่าตั้งใจหลบ, warp = แสงคลุมจอก่อนเข้าด่านบอส
// ด่านเปล่าแจกเยลลี่เป็นคำไทย (ตัวหนังสือไม่มีหัว IBM Plex Sans Thai เส้นละสองแถว)  WORDS = จุดละ 6 ตัวอักษร: x สามหลัก y สองหลัก (ฐาน 36) สีหนึ่งหลัก
const WORDS = {
  'เก่งมาก': '0001200001i00001z00002f00002v00003b00003s00004800004o00030m000752000a07000i17000i1n000i24000i2k000i30000i3g000i3x000i4d000i4t000l0r000p03000y0k001502001c0f00353r10383b103946103i4j103k32103n3p103t43103u2r103u4u103x0j103x0z103x1f103x1v103x2b10403g10450610454e104852104934104e2o104f0g104f0w104f1c104f1s104f28104j4m104o56104z4q105459105f4r105k59105v4p105z57106a4k106f52106n4a106t4u106v3x10703i10713210720d10720t10721910721p10722510722m10726t20727820727n20744j107980207c45107e6m207f07107h3q107j3a107k0l107k12107k1i107k1y107k2e107k2u107k6y207k7d207k7s209t3i009v3300a12p00a73l00a82a00ae1v00ae3600ak2s00al1h00ar1200ar2d00ax0o00ay1y00b41k00b50900ba1500bh0r00bi0200bn4r00bs5500bt0k00by0200c14m00c75400c90n00cd0500cg4h00cm4z00cn0u00cs0a00cs4700cw1700cz3t00d04q00d11m00d33d00d40l00d42200d52i00d52y00da4e00dd0y00dg4000di1d00dk3k00dl1t00dm3400dn2900do2o00g30p10g31510g31l10g32110g32h10g32x10g33d10g33t10g34810g34o10g50910ga5210gj0a10gl0p10gl1q10gl2610gl2m10gl3210gl3i10gl3y10gl4d10gl4t10go1b10gz0j10h21510hc0910he0v10hq0410hs0n10i60110i70j10im0010in0i10j10310j20o10jc1010jf0a10jh1f10jj1v10jk2b10jk2r10jk3710jk3n10jk4310jk4j10jm4y10jq0m10jw1010k01g10k04z10k11w10k22c10k22s10k23810k23n10k24310k24j10m84q20m94c20ml5020mn4e20n05620n14m20ng4q20ng5920nv5920nw4r20ob5720oc4o20op4g20oq5220ow4220oz3m20p00i20p00y20p01e20p01u20p02a20p02q20p03620p34t20p80620pb4f20pf4020ph3k20pi0g20pi0w20pi1c20pi1s20pi2820pi2o20pi3420rf3i00rm3600rr3s00rx4700s13500s64k00sc3v00sf2x00sh3i00si4u00sj2i00sk0q00sk1600sk1m00sk2200sk4800sl0b00st3a00sw5200sx4h00sz0800sz2v00t20o00t21400t21j00t21z00t22f00tb5600tc4o00tr5900ts4q00u65900u74r00um5700un4o00v15300v24h00vd4700vf4v00vk3t00vn3d00vp0q00vp1600vp1m00vp2100vp2h00vp2x00vr0a00vr4k00vz4700w43s00w50900w63c00w70o00w71400w71k00w72000w72g00w72w0',
  'เจ๋งแจ๋ว': '0001300001j00002000002g00002w00003c00003t00004900004p00030n000753000a08000i18000i1o000i25000i2l000i31000i3h000i3y000i4e000i4u000l0s000p04000y0l001503001c0g002x4710313s10324m103a2k103e3w103e4v103i4b103k29103m2s103s53103v4j103w2110411m10422p104717104857104a4p104b2d104c0s104h0d104h1y104m1j104o5a104q4r104s02104s14104x0p10535a10564r105802105b0l105j58105m4o105n7m205o04105r0n105x7c205z5410604i10607u20640710650t106c46106d4w106d7c206f16106g7v206h0f106h6y206h8a206j3s106k1l106m21106m3d106m6k206o2h106o2x106o8o206p4l106s0r106x48106z16106z6q206z76206z7z206z8f20723t10731l10743d10752110762h10762x107b7c207b7u207q7e207r7t20993k009c35009i2r009n3n009o2c009v1x009v3800a11j00a12u00a72f00a81400ae0p00ae2000ak0b00ak1m00ar1700ax0s00ay0300b44s00b90l00b95600be0300bi4n00bo5500bp0n00bu0600bx4i00c30v00c45000c90b00c94800cd1800cg3u00ch4r00ci1n00ck3e00cl0l00cl2200cm2i00cm2y00cr4f00cu0z00cy4000cz1d00d13l00d21t00d33500d42900d52p00fs1310fs1j10fs2010fs2g10fs2w10fs3c10fs3t10fs4910fs4p10fv0n10fz5310g20810ga1810ga1o10ga2510ga2l10ga3110ga3h10ga3y10ga4e10ga4u10gd0s10gh0410gq0l10gx0310h40g10ig1j20ig1z20ig2f20ig2w20ig3c20ig3s20ig4820ig4o20ih1320ij0n20in5220iq0920iy1o20iy2420iy2k20iy3120iy3h20iy3x20iy4d20iy4t20iz1820j10s20j50420je0l20jl0320js0g20lj4k00lr2f00ls4900lu4v00lx2s00m52900m64g00m95300md2q00me1x00mj1i00mk4n00mo1400mo5700mq2i00mu0p00mw2300mz0a00mz4q00n11o00n45a00n61900nb0u00nc0200nf4s00nj5a00nl0k00ns0300nv4q00nz5800o10m00o47o10o80400oa4m00ob7c10oe5500og0p00oh7u10on0800on4d00or1000or7c10os4x00ow4000ox7v10oy7110oy8a10oz1e00p00h00p13l00p16m10p21u00p42a00p43500p44m00p52q00p58o10pa0u00pd4900pf6p10pg1800pg7410pg8010pg8f10pj3u00pk1o00pl3f00pm2300pn2j00pn2z00pq7c10ps7u10q67e10q77s10rj4620rm4k20ry4420rz4t20sb4e20sc5220sf0920sm0l20so4n20ss0120ss5720t20j20t34r20t80020t85a20ti0i20tj4s20to0020to5920ty0k20tz4p20u35720u40220uc0r20ud4h20ui5120uj0920um1320un4420ut1i20ut3p20uu4r20uv0j20uw1y20uw3a20uy2e20uy2u20v40w20v44e20va1b20va3z20vd1r20vd3j20vf2720vf3320vg2n2',
  'เดฟปลอม': '0001700001n00002400002k00003000003g00003x00004d00004t00030r000757000a0c000i1c000i1s000i29000i2p000i35000i3l000i42000i4i000i4y000l0w000p08000y0p001507001c0k00372j10382y10392310393e103b1n103c3u103g18103h49103n0u103p2l103p4m103q30103r25103s3g103u1p103w3w103y0j103z1b10404x10444a10490y104c0a104e56104f4l104m0q104r05104t4s104t5b10520m10560310584v10595e105i0k105l07105o4w105o5e10644t10645c106i4n106j57106u4c106x4z10713y10753i10763310770v10771b10771r10772710772n10784o10790f107g4b107l3w107m0d107o3g107p0t107p19107p1p107p24107p2k107p3010a04t20a34d20a35820a53x20a73h20a93120ab2m20ad2620af1q20ah1a20ah5520ai0u20aj4p20am4920ao3t20aq3e20as0i20as2y20au2i20aw2220ay1m20b60e20ba1520be1k20bi0n20bi2020bm2f20bq2u20bs0z20bu3a20bw1f20by3p20c01u20c24520c42a20c64k20c82p20cc3420cf4x20cg3k20cj3z20co4f20co5920cw4520d03q20d05220d43a20d82v20d94q20dc2g20de4b20dg2020di3v20dk1l20dl3g20do1520dq3020du0q20du2l20dy2520e21q20e61a20e70i20eg1120ej1h20el0f20el1x20em2c20eo2s20eq3820et3o20ev4420ew4k20ex0q20ey5020f01520f05f20f21l20f35v20f42120f52h20f56b20f72x20f76r20fa3d20fc3s20fd4820ff4o20ff7420fh5420fj5k20fm6020fo6f20fq6v20hw2g00hw2w00hw3c00hw3s00hw4800hw4o00hx2000hy5300hz1k00i31500ib0r00ic5400ie2g00ie2w00ie3c00ie3s00ie4800ie4o00if2000ii1k00in0g00io1600iz0v00j10900je0o00jg0500jt0m00jw0300k90m00kc0400kp0q00kr0700l20y00l60e00lb1b00lg1r00lh2700li2n00li3300li3i00li3y00li4e00li4u00li5a00li5q00li6600li6m00lj0o00lp7000lr1100lw1g00lz1w00m02c00m02s00m03800m03o00m04300m04j00m04z00m05f00m05v00m06b00m06r00og1710og1m10og4m10oj2210ol0r10om4910op2h10or4y10ot0e10oy1o10oz1810p04h10p12r10p32310p45610p50t10p60510pd4p10pf2e10pg2y10pi0k10pk5b10pm0110ps4u10pv2h10pw3010py0i10q05e10q20010q84w10qb0b10qb2i10qc3010qg5e10qo4v10qr2i10qs3010qv5c10r44s10r72i10r83010rb5910rh4k10rn2i10ro3010rp4610rp5210rt3q10rv0w10rv1d10rv1t10rv2910rv3a10rw0h10s04q10s74c10s90d10sb3w10sc3g10sd0s10sd1810sd1o10sd2410sd2k10sd3010up2020ur1l20ur2g20us4o20uv1520uv4a20uz2u20v20r20v44z20v81w20v94f20va2c20vb1g20ve0g20vf2w20vi1220vi5620vm4n20vp2e20vs0920vv0s20vv2w20vy5b20w14t20w22k20w80520wa0n20we5e20wh4v20wo0320wq0l20wt5e20wx4v20x40420x60n20x95c20xd4t20xj0620xl0q20xp5920xr4m20xy0c20xz0z20y34c20y35120y81c20yb0l20yb3y20yd1r20yf3i20yf4r20yg2720yh2n20yh3220ym0y20yo4e20yt1c20yu3z20yw1r20yx3j20yy2720yz3320z02n211f0u011f1a011f1q011f26011f2m011f32011f3i011f3y011f4d011f4t011h0f011m57011v0e011x0u011x1v011x2b011x2r011x37011x3n011x43011x4j011x4y011z1g012b0o012e1a012n0f012q1001320901340s013i06013j0o013x04013z0n014d07014e0t014o14014r0e014t1j014v1z014w2f014w2v014w3b014w3r014w47014w4n014y5201510q015915015c1k015c53015d20015e2g015e2w015e3c015e3r015e47015e4n0',
};
// luck = โอกาสเจอหลังขวดเปลี่ยนด่านรอบที่ไม่มีบอส (ชนะบอสได้ทุกครั้ง), low = ความสูงแถวล่าง, lead tail = พื้นว่างก่อนและหลังคำ
const GIFT = { luck: 0.4, low: 46, lead: 520, tail: 360 };
const dotsOf = w => WORDS[w].match(/.{6}/g).map(q => ({ x: parseInt(q.slice(0, 3), 36), y: parseInt(q.slice(3, 5), 36), c: +q[5] }));
const RIVAL = { first: 50, again: 80, reach: 200 };
const KEEPERS = 'VZLTJyDEFGHMNmeAB$';                                      // ของที่ยังต้องเก็บเองในด่านบอส: ตัวชาร์จสกิล ไอเทม และขวดเลือด  นอกนั้นพุ่งใส่บอสหมด
class Sim {
  constructor(cookie = 'ch01', rand = Math.random) {
    Object.assign(this, buildLevel()); this.extra = [];                    // extra = ของที่ความสามารถสร้างขึ้น
    this.x = this.px = 0; this.y = this.py = 0; this.vy = 0; this.time = 0;       // px py = ตำแหน่งก้าวก่อน ใช้วาดภาพให้ลื่น
    this.cookie = cookie; this.energy = this.maxEnergy; this.resetSkill(); this.score = 0; this.coins = 0; this.hits = 0;
    this.grounded = true; this.jumps = 0; this.sliding = false; this.slideHeld = false; this.held = false; this.buffer = 0;
    this.blast = 0; this.giant = 0; this.magnet = 0; this.bears = 0;
    this.aloft = 0; this.safe = 0; this.hover = false; this.hurt = 0; this.airTime = 0; this.landed = 9; this.state = 'run';   // run | tired | fell | win
    this.firstItem = 0; this.firstObstacle = 0; this.events = [];
    this.blue = 0; this.hub = 399; this.mod = false; this.shield = true; this.shieldWait = 0; this.covers = new Map(); this.beams = []; this.lure = 0;                      // mod = พิทาชิโอเวอร์ชันแก้, covers = หลุมที่เมฆปิดไว้, lure = เพ็ทออกไปดูดเยลลี่แค่ไหน 0-1
    this.brave = false; this.arena = this.foe = this.prize = this.flow = null; this.past = this.quiet = this.seen = this.bosses = 0; this.allies = []; this.tosses = []; this.canes = []; this.rival = null; this.rivalWait = RIVAL.first; this.party = 0;      // brave = มีด่านบอสไหม (เกมเปิดเสมอ), past = ระยะด่านบอสที่ผ่านไปแล้ว
    this.bonus = false; this.have = []; this.letters = 0; this.letter = null; this.letterWait = 3; this.feverIn = 0; this.fever = null; this.fevers = 0;   // bonus = เปิดโบนัสไทม์ไหม (เกมเปิดเสมอ)
    this.loop = false; this.laid = LENGTH; this.ask = this.auto = false;                // loop = วนด่านไม่มีเส้นชัย, ask = พลังหมดแล้วหยุดถามก่อน ไม่ฟื้นเอง (เกมเปิดทั้งคู่)
    this.revive = true;                                                    // ตกหลุมมีจรวดมาช่วย พลังหมดแล้วฟื้นเต็มหลอด ไม่จำกัดครั้ง
    this.view = 908; this.rand = rand; this.mate = this.rest = null; this.pack = []; this.ice = new Set(); this.iced = 0; this.petNext = PETS.show.first; this.packAge = this.turns = 0; this.mateWait = RELAY.first; this.petWait = SKILL.ch28.pet; this.petAge = 0; this.holes = new Map(); this.fills = new Map(); this.stages = 0; this.strike = null; this.missed = false; this.strikeWait = 0; this.parties = 0;             // parties = ปาร์ตี้ปกติที่ผ่านมาโดยยังไม่ได้ฟินาเล่, mate = คุกกี้ที่วิ่งอยู่ข้างหน้า, rest = ตัวเก่าที่หยุดพัก
  }
  get end() { const a = this.arena; return this.loop ? Infinity : LENGTH + this.past + (a ? a.to - a.from : 0); }
  // ด่านบอสแทรกอยู่กลางแผนที่ ทุกอย่างหลังจากนั้นเลื่อนออกไป  home = ตำแหน่งในแผนที่ปกติ หรือ null ถ้าอยู่ในด่านบอส
  home(x) { const a = this.arena; return !a || x < a.from ? x - this.past : x < a.to ? null : x - this.past - (a.to - a.from); }
  fastAt(x) { return speedAt(this.home(x) ?? this.arena.from - this.past - 1); }
  sceneAt(x) { const h = this.home(x), a = this.arena; return h === null ? a.gift ? sceneAt(a.from - this.past) : 0 : sceneAt(h); }
  get mile() { return this.home(this.x) ?? this.arena.from - this.past - 1; }
  get showing() { return !!this.troop && this.troop.t < SKILL.mod.show; }                        // ฝูงหิ่งห้อยกำลังโชว์
  // วนด่าน: ใกล้สุดด่านก็ต่อของรอบถัดไป แล้วทิ้งของที่ผ่านไปไกลแล้ว
  extend() {
    const next = buildLevel(), old = o => o.x > this.x - 1500, add = o => { o.x += this.laid; o.fast = speedAt(LENGTH); return o; };
    this.items = this.items.filter(old).concat(next.items.map(add)); this.obstacles = this.obstacles.filter(old).concat(next.obstacles.map(add)); this.firstItem = this.firstObstacle = 0; this.laid += LENGTH;
    for (const m of [this.covers, this.ice, this.fills, this.holes]) for (const i of m.keys()) if ((i + 20) * TILE < this.x) m.delete(i);
  }
  resume() { if (this.state !== 'tired') return; this.state = 'run'; this.energy = this.maxEnergy; this.blue = this.hurt = 0; this.safe = Math.max(this.safe, 2.5); this.events.push('revive'); }   // เล่นต่อจากจุดเดิม
  get maxEnergy() { return COOKIES[this.cookie].energy + BOOST; }
  get bridge() { return this.cookie === 'ch529' && (this.riding || this.phase === 'back'); }      // บนแกะยักษ์ไม่ตกหลุม
  get light() { return !this.flying && !this.sunk && !!(this.blast || this.giant || this.safe || this.phase === 'lance'); }   // ตัวใหญ่ วิ่งเร็ว หรือกระพริบอมตะ วิ่งข้ามหลุมได้
  get busy() { return !!(this.showing || this.blast || this.riding || ['back', 'party', 'storm', 'mad', 'lance', 'rocket', 'sunk'].includes(this.phase)); }
  get modded() { return this.mod && this.cookie === 'ch33'; }
  get dash() { return this.modded && this.phase === 'lance'; }                                   // กำลังพุ่งแบบเวอร์ชันแก้
  get hook() {
    const q = this.magnet && !this.flying && !this.sunk && !this.sucker && this.pets.find(p => p.party && !p.friend); if (q) return { x: this.x + q.party.dx, y: q.party.y, pet: true };      // แมวกำลังคาบจดหมาย: แรงดูดอยู่ตรงที่แมวอยู่
    return this.magnet && !this.flying && !this.sunk ? { x: this.x + HOOK.x * this.lure - 118 * (1 - this.lure), y: HOOK.y * this.lure + (this.y + 118) * (1 - this.lure), pet: true } : { x: this.x + 10, y: this.y + 60 }; }   // แม่เหล็กอยู่ที่เพ็ท ตอนขี่จรวดอยู่ที่ตัวเอง
  get pullSpeed() { return this.fever ? this.fever.speed : this.speed; }
  get riding() { return this.phase === 'change' || this.phase === 'ride'; }                       // ขี่แกะยักษ์
  get mighty() { return !!(this.blast || this.giant || this.riding || this.modded && this.phase === 'aim' || this.showing || ['storm', 'party', 'mad', 'lance', 'rocket'].includes(this.phase)); }  // ชนอะไรก็พัง
  get speed() { return this.pace * (this.flying ? 1.9 : this.blast || this.phase === 'lance' ? (this.dash ? SKILL.mod.fast : 1.7) : this.riding ? 1.5 : this.hurt ? (this.grounded ? 0.5 : 0.85) : 1); }
  get pace() { return this.fastAt(this.x) * (1 + this.rush); }                                       // rush = เชอร์รี่วิ่งเร็วขึ้นเท่าไร
  // เปลี่ยนคุกกี้: เพื่อนเพ็ทอยู่ต่อครบเวลาเดิม  ถ้าเพื่อนซ้ำกับเพ็ทหลักของคุกกี้ใหม่ ตัวนั้นขึ้นมาเป็นเพ็ทหลัก แล้วเพ็ทหลักเดิมไปอยู่แทนที่ด้วยเวลาที่เหลือ
  handOver() {
    this.dart = { k: 'rocket', clock: 3, trip: null, castAt: -9 };
    const kind = PETS.own[this.cookie] || PETS.mine[this.cookie], own = PETS.own[this.cookie], had = this.pets || [], old = had.find(p => !p.friend), was = old ? old.k : this.mainPet, twin = had.find(p => p.friend && p.k === kind), rest = had.filter(p => p.friend && p !== twin), calling = this.call;
    const move = { moved: this.time, party: null, trip: null }; this.pets = own ? [twin ? { ...twin, ...move, friend: false, grand: false, until: Infinity, from: twin.slot } : newPet(own)] : [];
    this.took = twin && !own ? { t: this.time, slot: twin.slot } : null;                         // เพ็ทหลักที่ผูกกับสกิล (หิ่งห้อย จรวด) เลื่อนจากที่ของเพื่อนเหมือนกัน
    if (twin && was && was !== kind && !rest.some(p => p.k === was)) rest.push({ ...(old || newPet(was)), ...move, friend: true, slot: twin.slot, born: twin.born, until: twin.until, from: -1 });
    this.pets.push(...rest); this.mainPet = kind; this.sucker = this.call = null; this.backAt = -9; if (calling) { this.backAt = this.time; this.join(PETS.show.friends); }      // กำลังออกไปตามเพื่อนอยู่ ก็กลับมาพร้อมเพื่อน
  }
  resetSkill() { this.handOver(); this.rush = 0; this.troop = null; if (this.debt) this.repay(this.debt); this.debt = 0; this.bright = null; this.errand = null; this.beams = []; this.bombs = []; this.clean = this.pop = this.fired = this.luckyWait = 0; this.queue = []; this.marks = []; this.bigNext = false; this.giftTry = this.throwTry = 0; this.bearWait = 8; this.phase = ''; this.kept = null; this.glow = 6; this.timer = 0; this.clock = 0; this.count = this.fury = this.chill = 0; this.combo = 0; this.beat = this.cookie === 'ch28' ? 2.5 : 0; this.frozen = []; this.rockets = []; this.spikes = this.flakes = 0; this.herd = []; this.lambWait = 0.4; this.special = this.grand = false; }
  go(phase, timer) { if (phase === 'change') this.gather(); this.phase = phase; this.timer = timer; this.events.push(phase); }
  // เปลี่ยนตัวกลางทาง: พลังเหลือสัดส่วนเดิม ความสามารถเริ่มนับใหม่
  setCookie(id) { const max = this.maxEnergy; this.cookie = id; const k = this.maxEnergy / max; this.energy *= k; this.blue *= k; this.extra = this.extra.filter(i => i.k !== 'L' && i.k !== 'B'); for (const i of this.arena && this.arena.rest ? this.items.concat(this.arena.rest.items) : this.items) if (i.k === 'B') i.k = i.was; for (const i of this.holes.keys()) if ((i + 1) * TILE > this.x - 60) this.holes.delete(i); this.strike = null; this.resetSkill(); }
  // แรงโน้มถ่วงแปรตามความเร็ว ระยะกระโดดจึงเท่าเดิมทุกช่วง ตรงกับโค้งเยลลี่ในแพทเทิร์น
  get gravity() { return 8 * JUMP_H * (this.pace / JUMP_W) ** 2; }
  // มีที่ยืนที่ความสูง h ไหม (ปลายเท้ายังแตะขอบอยู่ = ยังไม่ตก)
  stand(h) { return [-EDGE, EDGE].some(d => { const k = this.tileAt(this.x + d); return h ? k === ':' || k === '~' : this.bridge || this.hover || k !== '0' && k !== '~' || this.covers.has(Math.floor((this.x + d) / TILE)); }); }
  jump() { if (this.state === 'run') this.buffer = EASY.buffer; }
  slide(on) { this.slideHeld = on; }
  hold(on) { this.held = on; }                                 // ปุ่มกระโดดถูกกดค้างอยู่ไหม ใช้ตอนขี่จรวด
  // holes = หลุมที่จรวดทุบไว้  fills = หลุมที่ถูกปิดรอบเชอร์รี่ยักษ์ (แท่นลอยเหนือหลุมยังอยู่)
  tileAt(x) { const i = Math.floor(x / TILE), h = this.home(x), k = h === null ? '1' : tileAt(h); return this.holes.has(i) ? (k === ':' || k === '~' ? '~' : '0') : this.fills.has(i) ? (k === '0' ? '1' : k === '~' ? ':' : k) : k; }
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
    this.short = this.cookie !== 'ch28' && !!this.strike; if (this.short) this.strike = null;        // หลุมที่จรวดเพื่อนทุบ ขี่สั้นกว่า
    this.hurt = 0; this.go('sunk', SKILL.ch28.sink);
  }
  climb() {                                                    // หลุมแคบ ขึ้นมาก่อนชนขอบ
    const s = SKILL.ch28; if (this.timer > 0 && (this.timer >= s.sink - 0.42 || this.pitAt(this.x + 90))) return;
    this.flyTo = this.x + (this.short ? PETS.rocket.ride : this.cookie === 'ch28' ? s.ride : s.far); this.lift = this.time; this.go('rocket', 0);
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
      if (this.jumps && !this.leapt && this.airTime < EASY.late) this.jumps = 0;            // เพิ่งเลยขอบมา ยังได้ครบสองชั้น
      this.vy = Math.sqrt(2 * this.gravity * (this.jumps ? JUMP2_H : JUMP_H)); this.jumps++; this.buffer = 0; this.airTime = 0;
      this.twice = !this.grounded && this.leapt; this.leapt = true;         // กดกระโดดสองครั้งจริง ๆ ไม่นับการวิ่งเลยขอบ
      this.grounded = this.sliding = false; this.intent(); this.events.push(this.jumps > 1 ? 'jump2' : 'jump');
    }
    this.x += this.speed * DT; if (this.loop) { if (this.x > this.laid - 6000 && !(this.arena && this.arena.to === Infinity)) this.extend(); const n = Math.floor(this.mile / LENGTH); if (n > (this.laps || 0)) { this.laps = n; this.events.push('lap'); } }
    if (this.light) this.hover = true; else if (this.hover) { this.hover = false; if (!this.flying && !this.sunk && !this.stand(0)) this.hover = true; }   // หมดเวลากลางหลุม พยุงต่อจนถึงขอบ
    if ((this.bridge || this.hover) && this.y < 0) { this.y = this.vy = this.jumps = 0; this.grounded = true; }
    const away = this.flying || this.sunk;
    if (!away && this.grounded && !this.stand(this.y)) { this.grounded = this.leapt = false; this.jumps = 1; this.airTime = 0; }   // วิ่งเลยขอบ ยังกระโดดได้อีกครั้ง
    if (!away && !this.grounded) {
      const before = this.y, g = this.gravity;
      this.airTime += DT; this.y += this.vy * DT - g * DT * DT / 2; this.vy -= g * DT;
      // เท้าต่ำกว่าขอบนิดเดียวแล้วถึงพื้นพอดี = เกาะขึ้นได้  เฉพาะที่กระโดดมา วิ่งตกเฉย ๆ ข้ามหลุมไม่ได้
      const low = this.leapt && this.vy < 0 ? LEDGE : 0, h = [PLATFORM, 0].find(h => (before >= h && this.y <= h || this.y < h && this.y > h - low) && this.stand(h));
      if (this.vy < 0 && h !== undefined) { this.y = h; this.vy = 0; this.grounded = true; this.jumps = 0; this.landed = 0; this.events.push('land'); }
      else if (this.vy < 0 && this.y < -(this.leapt ? LEDGE : EASY.deep) && this.revive) this.sink();       // กำลังกระโดดกลับขึ้นมายังไม่นับว่าตก
      else if (this.vy < 0 && this.y < -(this.leapt ? LEDGE : EASY.deep)) { this.state = 'fell'; this.events.push('end'); return; }
    }
    const slide = this.slideHeld && this.grounded && !away;
    if (slide && !this.sliding) this.events.push('slide');
    this.sliding = slide;

    if (this.dash) this.burn(); else { if (this.debt) this.repay(this.debt); this.energy -= DRAIN * DT * (this.cookie === 'ch33' ? SKILL.ch33.drain : 1); }
    this.skill(); this.petWork(); this.runMate();
    if (this.bears) this.bearParty();
    this.collect(); this.collide(); if (this.brave) this.battle(); if (this.bonus && !this.fighting) this.spell();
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
      it.px = it.x; if (it.arms) { if (it.from) this.drift(it); continue; } const card = it.k === 'V' || it.k === 'Z';
      if (card) this.glide(it); if (it.awake) this.trot(it); if (it.ball && !it.held) this.bounce(it);
      if (it.fall && !it.from) { it.y = Math.max(34, it.y - it.fall * DT); if (it.y > 34) it.x += 34 * Math.sin(this.time * 2.2 + it.born * 7 + it.ty) * DT; }
      if (it.k === 'l') it.lum = Math.min(1, Math.max(0, it.lum + (this.inBeam(it) ? DT : -DT) * 7));
      if (it.from) { if (this.magnet && it.from.sway && it.k !== 'q') it.from = null; else { this.drift(it); if (!it.from) it.open = this.time; } }   // พลุกางออกเป็นรูปให้เสร็จก่อน แล้วค่อยถูกดูด
      const drawn = it.from || this.magnet && this.time - it.open < 0.12 ? 0 : it.hooked ? 9999 : this.magnet ? (this.hook.pet ? HOOK.reach : MAGNET_R) : this.flying ? MAGNET_R : this.grand && this.phase ? 210 : it.k === 'l' && this.dash ? SKILL.mod.reach : 0;        // พลุฟินาเล่: เหรียญใกล้ตัวไหลเข้าหาเอง
      it.held = false; if (drawn && !it.got && !card && it.k !== 'L' && it.k !== 'q') {                      // แกะกับเกล็ดหิมะของเพ็ทดูดไม่ได้ ต้องเก็บเอง
        const to = this.hook, dx = to.x - it.x, dy = to.y - it.y, far = Math.hypot(dx, dy); if (to.pet && far < 46) { this.take(it); continue; } if (far < drawn && far > 1) { it.held = true; if (to.pet) it.hooked = true; const go = Math.min(far, (it.hooked ? tug(far, dx, this.pullSpeed) : pull(far, dx > 0, this.speed)) * DT) / far; it.x += dx * go; it.y += dy * go; } }
      const r = ITEM[it.k].r + (it.big ? 22 : 0) + (it.lum || 0) * 18;
      if ((it.ball || it.from && it.from.free) && this.time - it.born < 0.35) continue;                 // เพิ่งพุ่งออกมา ให้ลอยไปข้างหน้าก่อน
      if (!it.got && Math.abs(it.x - x) < r + wide && it.y > y - r && it.y < top + r) this.take(it);
    }
    this.extra = this.extra.filter(it => !it.got && it.x > x - 400 && it.y > -260);
  }
  take(it) {
    if (it.k === 'e' && it.gift) it.k = it.gift;                              // ขวดของสโนว์บอล เปิดมาเป็นไอเทมสุ่ม
    const d = ITEM[it.k]; it.got = this.time;
    this.score += d.score * (it.plus || 1); this.coins += d.coins || 0; const had = this.energy; this.energy = Math.min(this.maxEnergy, this.energy + (d.energy || 0)); if (this.cookie === 'ch33' && (it.k === 'J' || this.phase || this.blast || this.showing)) this.blue += this.energy - had;   // พลังที่ได้ระหว่างสกิลพิทาชิโอเป็นสีฟ้า
                // energy = กี่หน่วย ไม่ใช่เปอร์เซ็นต์
    if (it.k === '$') this.hurl('bomb', it.x, it.y, BRAVE.bomb); else if (this.foe && 'VZL'.includes(it.k)) this.hurl(it.k, it.x, it.y, BRAVE.ally);
    if (it.born !== undefined) this.score += FIREWORK[it.k] || 0; if (it.loot) this.score += it.loot;      // คะแนนที่บอสขโมยไป เก็บคืนได้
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
    if (d.power) this[d.power] = it.k === 'J' ? SKILL.ch33.boost : it.k === 'y' ? Math.max(this.blast, 1.6) : POWER[d.power];
    const ahead = (list, far) => list.filter(o => !o.got && o.x > this.x - 100 && o.x < this.x + far);
    if (it.k === 'H') this.bears = POWER.bears;
    if (it.k === 'G') for (const o of ahead(this.obstacles, 2200)) { o.smash = true; this.coins += 10; this.events.push({ ev: 'coin', x: o.x, y: 50 }); }                           // สิ่งกีดขวางเป็นเหรียญ
    if (it.k === '#') for (const o of ahead(this.items, 880)) this.take(o);                                                       // เก็บทั้งจอ
  }
  collide() {
    const { obstacles, x } = this, power = this.mighty;
    while (this.firstObstacle < obstacles.length && obstacles[this.firstObstacle].x < x - 420) this.firstObstacle++;
    if (this.safe && !power || this.y < -LEDGE) return;                       // กำลังร่วงอยู่ในหลุม ไม่ชนของบนพื้น
    const half = this.sliding ? 40 : 16, top = this.y + (this.sliding ? SLIDE_H : HEAD), feet = this.y + (this.sliding ? 0 : FEET);
    for (let i = this.firstObstacle; i < obstacles.length && obstacles[i].x < x + 200; i++) {
      const o = obstacles[i], d = o.x - x;
      if (o.smash || Math.abs(d) >= o.half + half || (o.pop && !popped(d))) continue;
      const low = o.hang ? hangY(o, d) : 0;
      if (o.hang ? top <= low || feet > low + 900 : feet >= o.top) continue;
      if (o.freeze) { this.shatter(o); continue; }                                   // ชนตัวที่แช่แข็งแล้ว = แตก ไม่เจ็บ
      o.hit = this.time;
      if (power) { this.smash(o); continue; }
      return this.struck(o);
    }
  }
  struck(o) {                                                  // โดนชนจริง ๆ จากสิ่งกีดขวาง o หรือของที่บอสขว้าง
    if (this.modded && this.shield) { this.shield = false; this.shieldWait = SKILL.mod.shield; if (o) this.smash(o); this.lose(HIT_COST * SKILL.ch33.hurt); this.events.push('guard'); this.go('lance', SKILL.mod.lance); this.beams = []; return; }   // โล่แตกแล้วพุ่งทันที พลังที่เสียได้คืนเป็นสีฟ้าในแสงแรก
    this.hits++; this.energy -= HIT_COST * (this.cookie === 'ch33' ? SKILL.ch33.hurt : 1); this.safe = SAFE_TIME; this.hurt = HURT_TIME; this.rush = this.clean = 0; this.events.push('hit');
  }
  // น้ำแข็งแตกเป็นเยลลี่หิมะหนึ่งกอง: ตกอยู่แถวเดิม ถ้าใกล้ตัวเกินไปก็กระเด็นไปข้างหน้าให้เก็บทัน  แตกในพายุได้โบนัส
  shatter(o) {
    const y = o.hang ? 250 : 75; o.smash = o.ice = true; o.hit = this.time; this.events.push({ ev: 'shatter', x: o.x, y });
    const [to, high] = this.room(Math.max(o.x, this.x + this.speed * 0.5 + 230));
    SNOW.forEach(([a, b], i) => this.spawn('x', to + a, high + b, { x: o.x, y, t: 0.34 + (i > 0) * 0.06 + (i > 6) * 0.06, arc: 40, free: true }));
  }
  // หาที่ว่างให้รูปเกล็ดน้ำแข็ง: ห้ามทับเยลลี่หิมะอื่น และเลี่ยงของในด่านเท่าที่ทำได้
  room(from) {
    const own = this.extra.filter(i => !i.got && i.tx > from - 180 && i.tx < from + 1500), list = this.items.slice(this.firstItem).filter(i => !i.got && i.x > from - 180 && i.x < from + 1500); let best = [from, 160], least = Infinity;
    for (let x = from; x < from + 1300; x += 40) for (const y of [160, 220, 280]) {
      let cost = (x - from) / 40; if (cost >= least) return best;
      for (const [a, b] of SNOW) { for (const i of own) if (Math.hypot(i.tx - x - a, i.ty - y - b) < 26 + ITEM[i.k].r * 0.75) cost += 100; for (const i of list) if (Math.hypot(i.x - x - a, i.y - y - b) < 22 + ITEM[i.k].r * 0.9) cost += 1.5; }
      if (cost < least) { least = cost; best = [x, y]; }
    }
    return best;
  }
  // ---------- เพ็ทคู่คุกกี้
  petWork() {
    const away = this.sunk || this.flying || this.x > this.end - 2500;
    // แม่เหล็ก: ถ้ามีเกล็ดหิมะอยู่ด้วย มันเป็นคนออกไปดูด หมดแล้วคายเป็นดวงใหญ่
    if (this.magnet && !this.sucker) this.sucker = this.pets.find(p => p.k === 'ice' && !p.friend) || null;
    if (!this.magnet && this.sucker) { if (this.sucker.k === 'ice' && this.pets.includes(this.sucker)) this.spit(this.sucker); this.sucker = null; }
    if (this.strike && this.cookie !== 'ch28' && !this.sunk && !this.flying) this.smite();
    for (const p of this.pets) {
      const working = p.potion || p.big || p.trip || p.party || this.sucker === p || p.k === 'rocket' && (this.strike || this.sunk || this.flying);
      if (p.friend && p.grand && p.done && !working) p.until = Math.min(p.until, this.time + 1);                       // สกิลใหญ่ใช้ครั้งเดียวแล้วกลับเลย
      if (p.friend && (working || p.grand && !p.done && this.time < p.born + PETS.show.stay + 14)) p.until = Math.max(p.until, this.time + 1.1);      // กำลังทำงานหรือรอปล่อยสกิลใหญ่อยู่ เสร็จก่อนค่อยกลับ
      if (p.potion) this.pour(p);
      if (p.big) this.snowfall(p);
      if (p.trip) { const was = p.trip.t, t = p.trip.t += DT; if (was < PETS.trip[0] && t >= PETS.trip[0]) this.deliver(p); if (t >= PETS.trip[2]) p.trip = null; }
      if (p.party) this.fetch(p);
      if (!away && !(this.call && !p.friend) && this.time > p.born + 1.4 && this.time < p.until - 1) p.friend && p.grand ? this.grandPet(p) : this[p.k + 'Pet'](p);
    }
    if (this.pets.some(p => this.time >= p.until)) this.pets = this.pets.filter(p => this.time < p.until);
    if (!away) this.petShow();
  }
  // เพื่อนที่มาพร้อมโบนัส: รอจังหวะเหมาะแล้วปล่อยสกิลใหญ่ครั้งเดียว
  grandPet(p) {
    if (p.done || this.time < p.born + 2.2 || this.busy || this.magnet || this.strike) return;
    if (p.k === 'cat') p.party = { t: 0, n: 0, dx: -118, y: 120 };                                // คาบเหรียญแมวมาโปรย
    if (p.k === 'ice') { this.magnet = PETS.ice.time; this.sucker = p; }                           // ดูดแล้วคายเกล็ดหิมะยักษ์
    if (p.k === 'globe') { p.big = { t: 0, n: 0 }; this.magnet = PETS.globe.suck; this.sucker = p; }
    if (p.k === 'fly') { if (!this.clear()) return; this.send(p, 560, 105); }                      // ไอเทมพุ่งแบบเต็ม
    if (p.k === 'rocket') { if (this.light) return; this.smite(); if (!this.strike) return; }      // ทุบพื้นแล้วพาบิน
    p.done = true; p.castAt = this.time; this.events.push({ ev: 'bonusSkill', k: p.k });
  }
  send(p, dx, y) { p.trip = { t: 0, at: this.x + dx + this.speed * PETS.trip[0], y }; p.castAt = this.time; }
  deliver(p) {                                                 // เพ็ทไปถึงจุดข้างหน้าแล้ววางของตรงนั้น
    const { at: x, y } = p.trip, from = { x, y, t: 0.22, arc: 26 };
    if (p.k === 'cat') { this.spawn('c', x, y, from); this.extra.at(-1).plus = 2; this.events.push('meow'); }
    if (p.k === 'fly') { this.spawn(p.friend && p.grand ? 'J' : 'y', x, y, from); this.events.push('gem'); }
    if (p.k === 'rocket') {      // ระเบิดแดงตรงสิ่งกีดขวาง ลามไปชิ้นข้าง ๆ
      const hit = this.obstacles.slice(this.firstObstacle).filter(o => !o.smash && Math.abs(o.x - x) < PETS.rocket.blast); for (const o of hit) this.smash(o);
      this.events.push({ ev: 'petBoom', x, y, at: hit.map(o => [o.x, o.hang ? 230 : 65]) });
    }
  }
  catPet(p) {
    const s = PETS.cat; if (p.party) return;
    if (this.cookie === 'ch37' && (p.fete += DT) >= s.fete && !this.phase && !this.magnet && !p.trip)      /* จดหมายมีเฉพาะตอนชีสเค้กเป็นคุกกี้หลัก */ { p.fete = 0; p.party = { t: 0, n: 0, dx: -118, y: 120 }; this.events.push('fete'); return; }
    if ((p.clock += DT) < p.gap || p.trip || this.magnet) return;
    p.clock = 0; p.gap = Math.max(s.least, p.gap * s.faster); const n = p.paws++; this.send(p, 520 + n % 2 * 90, [70, 150, 230][n % 3]);
  }
  fetch(p) {                                                   // แมวอยากปาร์ตี้: วิ่งออกนอกจอ แล้วคาบจดหมายกลับมาโปรยเต็มทาง
    const q = p.party, far = this.view + 160, t = q.t += DT, soft = u => u * u * (3 - 2 * u);
    q.dx = t < 0.7 ? -118 + (far + 118) * soft(t / 0.7) : t < 1.6 ? far : far - (far + 118) * soft(Math.min(1, (t - 1.6) / 2.4)); q.y = 120 + (t < 0.7 ? 0 : 110 * Math.sin((t - 1.6) * 3.4)); q.load = t > 1.2 && t < 3.4;
    if (!p.friend) {                                           // จดหมายของชีสเค้ก: คาบมาส่งถึงตัว ทีละใบ  กำลังใช้สกิลหรือถูกช่วยจากหลุมอยู่ ก็คาบรอที่เดิมจนว่าง
      const s = PETS.cat, busy = !!this.phase, near = soft(Math.min(1, Math.max(0, (t - 1.6) / 1.9))); q.load = t > 1.2 && q.n < s.cards;
      if (t >= 3.5 && q.n < s.cards) { q.t = 3.5; q.wait = Math.min(1, Math.max(0, (q.wait || 0) + (busy ? DT : -DT) / 0.45)); if (!busy && !q.wait && (q.hand = (q.hand || 0) + DT) >= 0.14) { q.hand = 0; q.n++; this.take({ k: this.special ? 'Z' : 'V', x: this.x + 34, y: this.y + 72, got: 0, born: this.time, sent: true }); } }
      const front = 72, back = t < 3.5 || q.n < s.cards ? soft(q.wait || 0) : soft(Math.min(1, (q.t - 3.5) / 0.7));
      if (t >= 1.6) { q.dx = far + (front - far) * near + (-118 + (HOOK.x + 118) * this.lure - front) * back; q.y = (120 + 110 * Math.sin((t - 1.6) * 3.4)) * (1 - near) + (this.y + 85 + ((HOOK.y - this.y - 85) * this.lure) * back) * near; }      // ส่งเสร็จ: แม่เหล็กยังอยู่ก็ไปยืนดูดกลางจอ ไม่งั้นกลับที่เดิม
      if (q.t >= 4.2) p.party = null; return;
    }
    const total = PETS.cat.coins;
    if (t > 1.6 && q.dx > 260 && !this.sunk && q.n < total && t - 1.6 >= 0.35 + q.n * 1.05 / total) { const n = q.n++; this.spawn('c', this.x + q.dx, q.y + n % 3 * 55 - 55); }
    if (t >= 4) p.party = null;
  }
  icePet(p) {
    const s = PETS.ice, x = this.x, to = Math.floor((x + s.ahead) / TILE), pit = n => this.pitAt((n + 0.5) * TILE) && !this.holes.has(n);
    for (let i = Math.max(this.iced + 1, Math.floor((x + 240) / TILE)); i <= to; i++) {      // ลงจากจรวดแล้วย้อนดูหลุมที่เลยมาระหว่างบินด้วย
      this.iced = i; if (!pit(i) || pit(i - 1) || this.rand() >= s.luck) continue;
      for (let n = i; pit(n); n++) { this.ice.add(n); this.covers.set(n, this.time + (n - i) * 0.07); }
      p.castAt = this.time; this.events.push('bridge');
    }
    if (p.friend || this.magnet || this.busy) return;
    if ((p.clock += DT) >= s.suck) { p.clock = 0; this.magnet = s.time; this.sucker = p; this.events.push('suck'); }
  }
  spit(p) {
    const x = this.x + this.speed * 0.4 + 480, y = 232, from = { x: this.x + HOOK.x, y: HOOK.y, t: 0.42, arc: 1, free: true }; p.castAt = this.time; p.clock = 0;
    FLAKE.forEach(([a, b], i) => this.spawn(i ? 'q' : 'm', x + a, y + b, from)); this.events.push('spit');
  }
  globePet(p) {
    const s = PETS.globe, skill = ['ride', 'storm', 'party', 'lance', 'mad'].includes(this.phase);
    if (skill && !p.friend && !p.used && !p.big && !this.magnet) { p.used = true; p.big = { t: 0, n: 0 }; this.magnet = s.suck; this.sucker = p; this.events.push('suck'); }
    if (!skill) p.used = false;
    if ((p.clock += DT) < s.every || p.big || p.potion) return;
    p.clock = 0; p.castAt = this.time; const x = this.x; p.potion = { t: 0, x: x - 100, px: x - 100, y: 190, py: 190, last: x + 240 }; this.events.push('potion');
  }
  pour(pet) {                                                  // ขวดพลังหิมะบินแซงไปข้างหน้าเป็นคลื่น แล้วลอยรอให้เก็บ
    const p = pet.potion, s = PETS.globe; p.t += DT; const u = Math.min(1, p.t / s.fly);
    p.px = p.x; p.py = p.y; p.x = Math.max(p.x, this.x - 100 + 860 * u * u * (3 - 2 * u)); p.y = 190 + 85 * Math.sin(p.t * 4.4);
    if (u >= 1) { this.spawn('e', p.x + 70, p.y); if (this.rand() < s.luck) this.extra.at(-1).gift = s.gifts[Math.floor(this.rand() * s.gifts.length) % s.gifts.length]; pet.potion = null; } else if (p.x - p.last > s.step) { p.last = p.x; this.spawn('q', p.x, p.y); if (Math.abs(p.y - 190) > 26) this.spawn('q', p.x, 380 - p.y); }     // เกล็ดหิมะสองสายพันกัน
  }
  snowfall(p) {                                                // สโนว์บอลอยู่กลางฉากดูดเยลลี่ แล้วลอยขึ้นเหนือจอโปรยเป็นหิมะ
    const s = PETS.globe, q = p.big; q.t += DT; const t = q.t - s.suck - 0.6;
    if (t > 0 && !q.open) { q.open = true; this.events.push({ ev: 'snowburst', x: this.x + 360, y: 420 }); }
    for (; t > 0 && t < s.rain && q.n * 0.042 < t; ) { const n = ++q.n, to = this.x + 430 + n * 0.618 % 1 * 760; this.spawn('q', to, 45 + n * 0.755 % 1 * 300, { x: to + 70, y: 620, t: 0.7, sway: 26 }); }
    if (t > s.rain && !q.last) {                               // ปิดท้ายด้วยเกล็ดหิมะยักษ์แตกออกกลางฟ้า มีขวดเลือดจิ๋วตรงกลาง
      q.last = true; const x = this.x + this.speed * 0.4 + 520, y = 232, from = { x, y: 400, t: 0.45, arc: 1, free: true }; FLAKE.forEach(([a, b], i) => this.spawn(i ? 'q' : 'm', x + a, y + b, from)); this.events.push({ ev: 'snowburst', x, y });
    }
    if (t > s.rain + 0.7) p.big = null;
  }
  flyPet(p) { if ((p.clock += DT) >= PETS.fly.every && !p.trip && !this.blast && !this.phase && this.clear()) { p.clock = 0; this.send(p, 560, 105); } }
  // เล็งสิ่งกีดขวางที่จะยังอยู่ข้างหน้าตอนจรวดไปถึง
  aim(p) { const go = this.speed * PETS.trip[0], o = this.near(go + 300, go + 820)[0]; if (!o) return false; p.trip = { t: 0, at: o.x, y: o.hang ? 230 : 75 }; p.castAt = this.time; return true; }
  // จรวดของเชอร์รี่ก็พุ่งไประเบิดทางได้ ระหว่างรอชาร์จไปทุบพื้น
  dash28() {
    const p = this.dart, s = PETS.rocket;
    if (p.trip) { const was = p.trip.t, t = p.trip.t += DT; if (was < PETS.trip[0] && t >= PETS.trip[0]) this.deliver(p); if (t >= PETS.trip[2]) p.trip = null; return; }
    if ((p.clock += DT) >= s.every && !this.strike && !this.call && !this.magnet && this.petAge < SKILL.ch28.full - 2 && this.aim(p)) p.clock = 0;
  }
  rocketPet(p) {
    p.clock += DT; const s = PETS.rocket;                      // สกิลเล็ก: พุ่งไปเคลียร์ทาง
    if (p.clock >= s.every && !p.trip && this.aim(p)) p.clock = 0;
  }
  // ---------- เพื่อนเพ็ทมาอยู่ด้วย: โผล่มาเอง หรือเพ็ทหลักออกไปตามมา  อยู่ข้างหลังเป็นกลุ่ม ครบเวลาก็กลับไป  เพ็ทหลักไม่เปลี่ยนตัว
  join(count) {
    const s = PETS.show, ready = { cat: 2, ice: PETS.ice.suck - 5, globe: PETS.globe.every - 3, fly: PETS.fly.every - 4, rocket: 2 };
    for (let slot = 0; slot < count; slot++) {
      const list = PETS.kinds.filter(k => k !== PETS.mine[this.cookie] && !this.pets.some(p => p.k === k)), k = list[Math.floor(this.rand() * list.length) % list.length]; if (!k) return;
      this.pets.push({ ...newPet(k), clock: ready[k], born: this.time, until: this.time + s.stay + slot * 0.3, friend: true, slot, grand: this.rand() < s.bonus, done: false });
    }
    this.events.push('friends');
  }
  petShow() {
    const s = PETS.show;
    if (this.call) { if ((this.call.t += DT) >= s.call) { this.call = null; this.backAt = this.time; this.join(s.friends); } return; }
    if (this.quietTime || this.pets.some(p => p.friend) || (this.petNext -= DT) > 0 || this.busy || this.magnet || this.pack.length || this.strike || this.errand || this.pets.some(p => p.trip || p.party || p.big || p.potion)) return;
    this.petNext = s.again; if (this.rand() < s.luck) this.join(1); else { this.call = { t: 0 }; this.events.push('call'); }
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
    const g = this.gravity * 0.5; it.push *= Math.exp(-1.7 * DT); it.x += (0.42 * this.fastAt(this.x) + it.push * this.speed) * DT;
    const before = it.y, k = this.tileAt(it.x); it.y += it.vy * DT; it.vy -= g * DT;
    const h = it.vy < 0 && [k === ':' || k === '~' ? PLATFORM + 30 : 0, this.pitAt(it.x) ? 0 : 30].find(h => h && before >= h && it.y < h);
    if (it.y < 0) it.push = -0.42 * this.fastAt(this.x) / this.speed;                  // เจอหลุม: ร่วงลงไปตรง ๆ
    if (h) { it.y = h; it.high = Math.max(70, it.high * 0.78); it.vy = Math.sqrt(2 * g * it.high); it.hit = this.time; }
  }
  drift(it) {
    const f = it.from, t = Math.min(1, (this.time - it.born) / f.t), e = f.arc ? 1 - (1 - t) ** 2 : t;
    it.x = f.x + (it.tx - f.x) * e; it.y = f.y + (it.ty - f.y) * e + (f.arc || 0) * Math.sin(t * Math.PI) + (f.sway || 0) * Math.sin(t * 9) * (1 - t);
    if (t === 1) it.from = null;
  }
  // บัตรเชิญบินไปทางเดียวกับเราช้า ๆ โบกขึ้นลง พอเข้าใกล้ตัว (หรือในระยะแม่เหล็ก) จะหยุดลอยหนีแล้วพุ่งเข้าหาเราเลย
  glide(it) {
    const t = this.time - it.born, wild = it.k === 'Z', dx = this.x + 10 - it.x, dy = this.y + 60 - (wild ? it.y : it.ty);      // wild = การ์ดยักษ์: พุ่งสวนมาเร็วและแกว่งแรงกว่า
    const far = Math.hypot(dx, this.y + 60 - it.y);
    if (it.caught || this.magnet && far < MAGNET_R) {
      it.caught = true; if (far < 1) return;
      const go = Math.min(far, Math.max(dx > 0 ? this.speed + 420 : 330, this.magnet ? pull(far, false, this.speed) : 0) * DT) / far; it.x += dx * go; it.y += (this.y + 60 - it.y) * go; return;
    }
    it.x += this.fastAt(this.x) * (wild ? 0.15 : 0.5) * DT; it.y = Math.max(40, it.ty + (wild ? 52 : 24) * Math.sin(t * (wild ? 3.6 : 2.4) + it.born * 5));
    if (dx > (wild ? -130 : -170) && dx < 50 && Math.abs(dy) < (wild ? 95 : 130)) it.caught = true;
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
    if (this.rand() < 0.8) Object.assign(it, { awake: true, vx: this.fastAt(this.x) * (0.2 + this.rand() * 0.35), vy: 0, wait: this.rand() });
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

  // ---------- ด่านบอสคุกกี้ผู้กล้าหาญ
  get fighting() { return !!this.foe || !!this.arena && this.x < this.arena.to; }
  between([a, b]) { return a + this.rand() * (b - a); }
  // เปิดทางให้ด่านบอสตรงรอยต่อฉาก ตั้งแต่ยังอยู่นอกจอ  ของฉากถัดไปเก็บไว้ก่อน (rest) สู้จบค่อยเลื่อนมาต่อท้าย
  openArena(from) {
    const cut = k => { const l = this[k], i = l.findIndex(o => o.x >= from); if (i < 0) return []; this[k] = l.slice(0, i); return l.slice(i); };
    const rest = { items: cut('items'), obstacles: cut('obstacles') }; for (const o of rest.obstacles) o.fast ??= speedAt(o.x - this.past);
    this.arena = { from, to: Infinity, next: from, n: 0, rest };
    if (this.strike && !this.strike.done) this.strike = null; for (const i of this.holes.keys()) if (i * TILE >= from) this.holes.delete(i);      // หลุมกว้างของฉากเดิมไม่ติดเข้ามา
  }
  pave() {                                                     // ในด่านบอสมีแค่ระเบิดให้เก็บ ไม่มีเยลลี่ปูทาง
    const a = this.arena, high = [60, 205, 60, 320, 205];
    while (a.next < this.x + this.view + 700) {
      const n = a.n++, list = [];
      if (n) for (const [i, d] of [330, 810, 1290].entries()) { const x = a.next + d, y = high[(n * 3 + i) % 5]; list.push({ k: '$', x, y, got: 0 }); }
      this.items = this.items.concat(list); a.next += 12 * TILE;
    }
  }
  // ต่อท้ายฉากด้วยพื้นเรียบโล่ง ๆ กับเยลลี่เรียงเป็นคำ ไม่ซ้ำคำเดิมติดกัน
  write() {
    const a = this.arena, all = Object.keys(WORDS).filter(w => w !== this.word), w = this.word = all[Math.floor(this.rand() * all.length)], dots = dotsOf(w), from = a.next + GIFT.lead;
    this.items = this.items.concat(dots.map(d => ({ k: 'O', c: d.c, x: from + d.x, y: GIFT.low + d.y, got: 0 }))); a.next += Math.ceil((GIFT.lead + dots.at(-1).x + GIFT.tail) / TILE) * TILE;
  }
  // ตัวหนังสือค้างให้อ่านก่อน พอวิ่งมาถึงเยลลี่แถวนั้นค่อยไหลเข้าตัว เก็บได้ทุกเม็ดไม่ต้องกระโดด
  sip() {
    for (let i = this.firstItem; i < this.items.length && this.items[i].x < this.x + 110; i++) { const o = this.items[i]; if (o.k !== 'O' || o.got || o.hooked) continue; const k = Math.min(1, 16 * DT); o.x += this.speed * DT + (this.x - o.x) * k; o.y += (this.y + 60 - o.y) * k; }
  }
  closeArena(won) {
    for (const i of this.items) if (i.k === '$' && !i.got) i.k = 'P'; for (const i of this.extra) i.arms = i.shot = null; this.canes = [];      // ไม่มีบอสให้ขว้างแล้ว ระเบิดที่เหลือเป็นเหรียญ
    if (won) this.write(); const a = this.arena, len = a.next - a.from; a.to = a.next; for (const o of [...a.rest.items, ...a.rest.obstacles]) o.x += len;
    this.items = this.items.concat(a.rest.items); this.obstacles = this.obstacles.concat(a.rest.obstacles); a.rest = null; this.laid += len;
  }
  // ช่วงเงียบ: ถึงเวลาตัวใหญ่ออกมาแล้ว เพื่อนคุกกี้กับเพ็ทเพื่อนไม่ออกมาซ้อน
  get quietTime() { return this.brave && !this.arena && (!!this.rival || this.rivalWait <= 0); }
  // คุกกี้ผู้กล้าหาญตัวใหญ่วิ่งอยู่ข้างหน้า: ชน = เขาวิ่งแซงไปตั้งหลักข้างหน้าแล้วหันมาสู้ ฉากบอสไหลเข้ามาเอง  กระโดดสองชั้นถูกจังหวะ = ไม่สู้
  challenge() {
    if (this.arena) { this.rival = null; this.rivalWait = Math.max(this.rivalWait, this.arena.gift ? 3 : RIVAL.again); return; }
    const v = this.rival, base = this.fastAt(this.x), g = this.gravity;
    if (!v) {
      if ((this.rivalWait -= DT) > 0 || this.busy || this.fever || this.feverIn || this.mate || this.pack.length || this.rest || this.call || this.strike || this.pets.some(p => p.friend) || this.x > this.end - 12000) return;
      const x = this.x + this.view + 150; this.rival = { x, px: x, y: 0, py: 0, vy: 0, grounded: true, under: false, slide: false }; this.events.push('rival'); return;
    }
    v.px = v.x; v.py = v.y; const gap = v.x - this.x; if (this.grounded && gap > 90) v.under = false;
    v.x += DT * (v.under ? this.dodge(gap, base, g) : this.busy ? this.speed * (gap < 700 ? 1.3 : 1) : base * (gap > 420 ? 0.55 : 0.74)); this.trail(v, g, Math.sqrt(2.2 * g * JUMP_H));
    if (gap < -420) { this.rival = null; this.rivalWait = RIVAL.again; }
    else if (!this.busy && !this.feverIn && !v.under && Math.abs(gap) < 80 && this.y < v.y + 200 && v.y < this.y + HEAD) {
      let i = Math.ceil((this.x + this.view + 160) / TILE); while ([-1, 0, 1, 2].some(n => this.pitAt((i + n + 0.5) * TILE))) i++;      // ต่อฉากบอสนอกจอตรงพื้นเรียบ กลับมาจะได้ไม่ตกหลุม
      this.rival = null; this.hurt = 0; this.safe = Math.max(this.safe, 0.8); this.openArena(i * TILE); this.enter(v.x, v.y, true); this.events.push({ ev: 'clash', x: v.x, y: v.y + 90 });
    }
  }
  // บอสออกมา: dash = ตัวที่เพิ่งชนกัน วิ่งแซงขึ้นไปแล้วค่อยหันกลับมา  ไม่ใช่ = วิ่งเข้ามาจากนอกจอด้านขวา
  enter(x, y, dash) {
    const lv = Math.min(BRAVE.top, 1 + this.bosses++ + Math.floor(this.time / BRAVE.level)), hp = Math.round(BRAVE.hp * (1 + BRAVE.harder * (lv - 1)));
    this.foe = { x, px: x, y, py: y, vy: 0, hp, max: hp, lv, tier: 0, dash, back: dash ? 0 : 1, t: 0, age: 0, wait: 1, wind: 0, mood: 'enter', hurt: -9, tick: 0, call: 2.5, left: [], heals: BRAVE.heals }; this.events.push('boss');
  }
  battle() {
    const P = 12 * TILE; this.reward(); this.challenge(); this.party = Math.max(0, this.party - DT); const a = this.arena;
    if (!a) {                                                  // ใกล้รอยต่อฉากหรือยัง สุ่มตั้งแต่ยังอยู่นอกจอ ได้บอสเมื่อไรบอสออกมาแน่ จึงไม่มีฉากบอสเปล่า
      this.aid(); const i = Math.floor((this.x + this.view + 500 - this.past) / P); if (i <= this.seen) return; this.seen = i;
      if (this.rival || (i % PARTS.length ? PARTS[i % PARTS.length][3] === PARTS[i % PARTS.length - 1][3] : !this.loop)) return;
      if (++this.quiet >= BRAVE.sure || this.rand() < BRAVE.luck) { this.quiet = 0; this.openArena(i * P + this.past); this.arena.door = this.items.findLast(o => o.door && !o.got && o.x > this.x); }
      else if (this.rand() < GIFT.luck) { this.openArena(i * P + this.past); this.arena.gift = true; this.arena.door = this.items.findLast(o => o.door && !o.got && o.x > this.x); this.closeArena(true); }
      return;
    }
    this.sip(); const d = a.door; if (d && !d.got && d.x - this.x < 260) { d.y += (this.y + 60 - d.y) * Math.min(1, 9 * DT); if (d.x - this.x < 30) this.take(d); }      // ขวดเปลี่ยนด่านลอยเข้าตัว เก็บก่อนเจอบอสเสมอ
    this.aid(); this.fling(); this.volley(); this.dodgeCanes();
    if (a.to < Infinity) { if (this.x > a.to + 4000 && !this.foe) { this.past += a.to - a.from; this.seen = Math.floor((this.x + this.view + 500 - this.past) / P); this.arena = null; } }
    else { this.pave(); if (!this.foe && this.x >= a.from - 200) this.enter(this.x + this.view + 220, 0, false); }
    if (this.foe) this.duel();
  }
  // ของที่เสกออกมาระหว่างสู้: กางออกเป็นรูปให้เห็นก่อนครู่หนึ่ง แล้วทยอยพุ่งใส่บอส ได้คะแนนเต็มเหมือนเก็บเอง
  volley() {
    const f = this.foe; if (!f || !['enter', 'fight'].includes(f.mood)) return; f.soak = Math.min(3, (f.soak ?? 3) + BRAVE.soak * DT);
    for (const it of this.extra) {
      if (it.got || KEEPERS.includes(it.k) || it.gift || it.loot) continue; it.arms = true; if (it.from) continue;
      const mix = (it.born * 7.3 + it.tx * 0.0137 + it.ty * 0.031) % 1;
      if (!it.shot) { it.wait = (it.wait ?? 0.12 + mix * 0.4) - DT; if (it.wait <= 0) it.shot = { t: 0, x: it.x - this.x, y: it.y }; else continue; }
      const q = it.shot, u = Math.min(1, (q.t += DT) / 0.42), e = u * u; it.x = this.x + q.x + (f.x - this.x - q.x) * e; it.y = q.y + (f.y + 120 - q.y) * e + (mix - 0.5) * 220 * Math.sin(u * Math.PI);
      if (u < 1) continue;
      const d = ITEM[it.k], n = Math.min(BRAVE.jelly, f.soak); it.got = this.time; this.score += d.score * (it.plus || 1) + (FIREWORK[it.k] || 0); this.coins += d.coins || 0; f.soak -= n; f.heat = (f.heat || 0) + n;
      this.events.push({ ev: 'sting', x: it.x, y: it.y });
    }
    if (f.heat >= 3) { const n = f.heat; f.heat = 0; this.strikeFoe(n, 'jelly'); }
  }
  // ไม้เท้าลูกกวาดที่บอสขว้าง: ต่ำ = กระโดดข้าม  สูง = สไลด์ลอด  ใช้สกิลอยู่ = ตีกลับไปโดนบอส
  dodgeCanes() {
    for (const c of this.canes) {
      c.px = c.x; c.x += (this.speed - BRAVE.cane) * DT; const top = this.y + (this.sliding ? SLIDE_H : HEAD), feet = this.y + (this.sliding ? 0 : FEET);
      if (c.done || Math.abs(c.x - this.x) > CANES[c.kind].r || top < c.y - CANES[c.kind].h || feet > c.y + CANES[c.kind].h || this.sunk) continue;
      if (this.mighty) { c.done = true; this.hurl('cane', c.x, c.y, BRAVE.bomb); } else if (!this.safe) { c.done = true; this.struck(); }
    }
    this.canes = this.canes.filter(c => !c.done && c.x > this.x - 500);
  }
  throwCane(kind) { const f = this.foe; this.canes.push({ kind, x: f.x - 60, px: f.x - 60, y: CANES[kind].y, from: f.y + 130, born: this.time }); this.events.push({ ev: 'caneThrow', x: f.x - 60, y: f.y + 130, kind }); }
  duel() {
    const f = this.foe, S = BRAVE, g = this.gravity, gap = f.x - this.x; f.px = f.x; f.py = f.y; f.t += DT;
    f.aura = Math.min(1, Math.max(0, (f.aura || 0) + (f.float ? DT : -DT) * 3)); if (f.mood !== 'fight') f.float = false;
    if (f.float) { f.vy = 0; f.y += (78 + 8 * Math.sin(f.t * 6) - f.y) * Math.min(1, 9 * DT); }                       // ลอยตัวร่ายไม้เท้าเป็นชุด
    else if (f.hop && f.mood === 'fight') { const u = Math.min(1, (f.hop.t += DT) / f.hop.T); f.y = 170 * 4 * u * (1 - u); f.vy = 0; if (u === 1) { f.y = 0; f.hop = null; } }      // เด้งเตี้ย ๆ ข้ามหลุมที่ตัวเองทุบ ไม่หลุดจอ
    else if (f.y > 0 || f.vy) { f.y += f.vy * DT; f.vy -= g * DT; if (f.y <= 0) { f.y = 0; f.vy = f.mood === 'down' && f.vy < -500 ? -f.vy * 0.35 : 0; if (f.stomp) { f.stomp = false; if (f.move === 'pound') this.pound(); else this.slam(); } } }
    if (f.mood === 'down') { f.x += this.speed * Math.max(0, 1 - f.t / 0.9) * DT; if (gap < -500) this.foe = null; return; }      // แพ้แล้วกระเด็นล้ม นอนอยู่กับที่ให้เราวิ่งผ่าน
    if (f.mood === 'flee') { f.x += (this.speed + 700) * DT; if (gap > this.view + 400) this.foe = null; return; }
    const want = Math.min(S.ahead, this.view - 170) + 26 * Math.sin(f.t * 1.7); f.x += DT * (this.speed + Math.max(-420, Math.min(500, (want - gap) * 3)));
    if (f.mood === 'enter') {
      for (const o of this.near(0, gap + 60)) if (Math.abs(o.x - f.x) < 60) this.smash(o); if (f.dash && this.pitAt(f.x + 40) && !f.y) f.vy = Math.sqrt(2 * g * 150);      // วิ่งแซงขึ้นไป ชนอะไรก็กระจาย
      if (f.t > 0.5 && gap > want - 70) f.back = Math.min(1, f.back + DT / 0.3);
      if (f.t > 1.4 && f.back === 1 && !f.y && gap < want + 90 && this.x >= this.arena.from - 100) f.mood = 'fight'; return;
    }
    f.age += DT; const tier = Math.min(4, Math.floor((f.lv - 1) / 2 + f.age / S.tier)); if (tier > f.tier) { f.tier = tier; this.events.push({ ev: 'bossUp', x: f.x, y: f.y + 120, n: tier }); }      // ยิ่งสู้นานยิ่งเก่ง
    if (f.t > S.stay) { f.mood = 'flee'; this.closeArena(); this.events.push('bossGone'); return; }
    if ((this.blast || ['lance', 'ride'].includes(this.phase)) && (f.tick += DT) >= 0.5) { f.tick = 0; this.strikeFoe(S.skill, 'skill'); if (f.mood !== 'fight') return; }       // สกิลของเราก็ทำให้บอสเสียพลัง
    if ((f.call -= DT) <= 0 && !this.allies.length) { f.call = this.between(S.friends); this.summon(); }
    if (f.brew) {                                              // ดื่มขวดเลือด เพิ่มพลังตัวเอง โดนระเบิดหรือท่าเพื่อนเมื่อไรก็หยุด
      f.brew = Math.max(0, f.brew - DT); f.hp = Math.min(f.max, f.hp + f.max * S.heal / S.brew * DT); return;
    }
    if (f.wind) { if ((f.wind -= DT) > 0) return; f.wind = 0; this.act(f.move); return; }
    if (f.shots && f.shots.length) { if ((f.beat -= DT) <= 0) { f.beat = f.move === 'drop' ? 0.95 : S.beat; const k = f.shots.shift(); if (f.move === 'drop') this.slam(k); else this.throwCane(k); if (!f.shots.length) f.float = false; } return; }
    if (this.hurt || this.flying || this.sunk || this.strike || f.y || (f.wait -= DT) > 0) return;
    // เลือกท่า: ยิ่งขั้นสูงยิ่งใช้ท่าใหญ่ ไม่ใช้ท่าเดิมติดกัน  ย่อตัวเตือนก่อนเสมอ
    const n = f.tier, list = { volley: 2 + n, pound: 3 + n, drop: 2 + n, slam: 2, low: 1, high: 1, big: 1 + n / 2, steal: this.score > 50000 ? 1.4 : 0, heal: f.heals && f.hp < f.max * 0.6 ? 2.5 : 0 }; delete list[f.move];
    let r = this.rand() * Object.values(list).reduce((a, b) => a + b, 0); f.move = Object.keys(list).find(k => (r -= list[k]) < 0) || 'low';
    f.float = f.move === 'volley'; f.wind = f.full = f.float ? 0.95 : ['drop', 'steal'].includes(f.move) ? 0.7 : 0.5; f.wait = Math.max(1, this.between(f.hp < f.max / 2 ? S.angry : S.attack) - 0.12 * n);
  }
  act(move) {
    const f = this.foe, S = BRAVE, g = this.gravity, n = f.tier;
    if (move === 'slam' || move === 'pound') { f.vy = Math.sqrt(2 * g * (move === 'pound' ? 170 : 110)); f.stomp = true; }
    else if (move === 'volley') { f.shots = [...S.volley[Math.floor(this.rand() * S.volley.length)]]; if (n > 2) f.shots.push(f.shots.at(-1) === 'high' ? 'low' : 'high'); f.beat = 0; }
    else if (move === 'drop') { f.shots = Array.from({ length: Math.min(4, 2 + Math.floor(n / 2)) }, () => this.rand() < 0.62 ? '2' : '3'); f.beat = 0; }
    else if (move === 'heal') { f.heals--; f.brew = S.brew; this.events.push('bossHeal'); }
    else if (move === 'steal') this.steal();
    else this.throwCane(move);
  }
  // ทุบพื้นแตกเป็นหลุม 1-3 ช่องตรงหน้าบอส แล้วเด้งตัวข้ามไปเอง  1-2 ช่อง = กระโดดชั้นเดียว  3 ช่อง = สองชั้น
  pound() {
    const f = this.foe, r = this.rand(), n = f.tier < 1 ? 1 + (r < 0.5) : r < 0.3 ? 1 : r < 0.7 ? 2 : 3, i = Math.ceil((f.x + 30) / TILE), last = this.obstacles.at(-1);
    f.hop = { t: 0, T: (n + 1.6) * TILE / this.speed }; if (last && last.x > i * TILE - 330 || [-3, -2, -1].some(d => this.pitAt((i + d + 0.5) * TILE))) return;
    for (let k = 0; k < n; k++) this.holes.set(i + k, this.time + k * 0.05); this.events.push({ ev: 'pound', x: (i + n / 2) * TILE, y: 20, n });
    for (const o of this.items) if (o.k === '$' && !o.got && o.x > i * TILE - 200 && o.x < (i + n) * TILE + 200) o.y = n > 2 ? 300 : 200;      // ระเบิดแถวหลุมย้ายไปอยู่ในวงกระโดด
  }
  // แกล้งขโมยคะแนน: คะแนนส่วนหนึ่งกระเด็นออกมาเป็นเยลลี่กับเหรียญ เก็บคืนได้หมด
  steal() {
    const n = BRAVE.loot, each = Math.floor(Math.min(this.score * BRAVE.steal, 150000 * this.foe.lv) / n), from = { x: this.x + this.view * 0.8, y: 470, arc: 60 }; if (!each) return;
    this.score -= each * n; this.events.push({ ev: 'steal', n: each * n, x: from.x, y: from.y });
    for (let i = 0; i < n; i++) { this.spawn(i % 3 ? '3' : 'P', this.x + this.speed * 1.1 + 170 + i * 62, 70 + 95 * Math.abs(Math.sin(i * 0.9)), { ...from, t: 0.6 + i * 0.045 }); this.extra.at(-1).loot = each; }
  }
  // drop = หล่นจากฟ้าลงมาทุบพื้น
  slam(drop) {                                                    // บอสทุ่มพื้น: หนามเตี้ย หนามสูง หรือของห้อยโผล่ตรงที่บอสยืน
    const r = this.rand(), k = drop || (r < 0.45 ? '2' : r < 0.7 ? '3' : '4'), x = this.foe.x + (drop ? 90 : 40), last = this.obstacles.at(-1); if (last && last.x > x - 330 || [-330, -220, -110, 0, 110, 220, 330].some(d => this.pitAt(x + d))) return;
    this.obstacles.push({ k, ...OBSTACLE[k], x, hit: 0, smash: false, born: this.time, sky: !!drop }); this.events.push({ ev: drop ? 'drop' : 'stomp', x, y: 10 });
    for (const i of this.items) if (i.k === '$' && !i.got && Math.abs(i.x - x) < 170) i.y = k === '4' ? 40 : k === '3' ? 320 : 205;       // ระเบิดแถวนั้นย้ายไปอยู่ในทางหลบ
  }
  hurl(kind, x, y, hit) { if (this.foe && this.foe.mood !== 'down') this.tosses.push({ kind, x, y, px: x, py: y, t: 0, hit, sx: x - this.x, sy: y }); }
  fling() {
    const f = this.foe; if (!f || f.mood === 'down') { this.tosses = []; return; }
    for (const b of this.tosses) { b.px = b.x; b.py = b.y; const u = Math.min(1, (b.t += DT) / 0.5), to = f.x - this.x; b.x = this.x + b.sx + (to - b.sx) * u; b.y = b.sy + (f.y + 130 - b.sy) * u + 130 * Math.sin(u * Math.PI); if (u === 1) { b.done = true; this.strikeFoe(b.hit, b.kind); } }
    this.tosses = this.tosses.filter(b => !b.done);
  }
  strikeFoe(n, kind) {
    const f = this.foe; if (!f || f.mood !== 'fight' && f.mood !== 'enter') return;
    f.hp = Math.max(0, f.hp - n); f.hurt = this.time; const won = Math.round(BRAVE.score * (1 + BRAVE.richer * (f.lv - 1 + f.tier)) / 100) * 100; this.score += won; this.events.push({ ev: 'bossHit', x: f.x, y: f.y + 130, kind, n: won });
    if (f.brew && kind !== 'jelly' && kind !== 'skill') { f.brew = 0; this.events.push('bossSpill'); }
    if (f.hp) return;
    f.mood = 'down'; f.t = 0; f.stomp = false; f.wind = 0; f.vy = 900; f.y = Math.max(1, f.y); f.float = false; f.shots = null; f.brew = 0; this.party = BRAVE.cheer; this.cheer(); this.safe = Math.max(this.safe, 1.5);
    for (const o of this.obstacles) if (o.x > this.x && !o.smash) this.smash(o); for (const i of this.holes.keys()) if (i * TILE > this.x + 60) { this.holes.delete(i); this.fills.set(i, this.time); }      // ชนะแล้วหลุมที่บอสทุบปิดหมด
    this.spawn('N', f.x, 300); this.prize = this.extra.at(-1); this.prize.gift = 'N'; this.flow = { n: 0, t: 0.35, x: f.x - this.x }; this.events.push('bossDown'); this.closeArena(true);
  }
  // ขวดเลือดใหญ่ของรางวัล: ตกจากตัวบอส แล้วลอยเข้าหาคุกกี้เอง ไม่มีทางพลาด
  reward() {
    const w = this.flow; if (w) { if (this.foe) w.x = this.foe.x - this.x; if ((w.t -= DT) <= 0) { w.t = 0.09; this.energy = Math.min(this.maxEnergy, this.energy + BRAVE.life); this.events.push({ ev: 'bossLife', dx: Math.max(-260, w.x), n: w.n }); if (++w.n >= BRAVE.lives) this.flow = null; } }      // เลือดบอสไหลเข้าตัวเราทีละดวง
    const p = this.prize; if (!p) return; if (p.got) { this.prize = null; return; }
    const t = this.time - p.born; if (!this.extra.includes(p)) this.extra.push(p); if (t < 1) { p.y = Math.max(70, p.y - 230 * DT); p.x = Math.max(p.x, this.x + 170); } else { const k = Math.min(1, 7 * DT); p.x += this.speed * DT + (this.x + 20 - p.x) * k; p.y += (this.y + 60 - p.y) * k; }
  }
  // เพื่อนคุกกี้วิ่งขึ้นมาจากข้างหลัง ปล่อยพลังใส่บอสสามครั้ง แล้วผ่อนฝีเท้ากลับไป  สุ่มมาตัวเดียวหรือหลายตัว ไม่ซ้ำกัน และวนครบทุกตัวก่อนจึงมีใครได้ออกอีก
  summon() {
    const f = this.foe, r = this.rand(), many = r < 0.4 ? 1 : r < 0.7 ? 2 : r < 0.9 ? 3 : 4;
    for (let n = 0; n < many; n++) {
      f.left = f.left.filter(id => id !== this.cookie && !this.allies.some(m => m.id === id)); if (!f.left.length) { if (n) break; f.left = this.friends(); }
      this.friend(f.left.splice(Math.floor(this.rand() * f.left.length), 1)[0], n);
    }
  }
  friends() { return Object.keys(COOKIES).filter(id => !RELAY.never.includes(id) && id !== this.cookie && !this.allies.some(m => m.id === id)); }
  friend(id, n) { const x = this.x - 430 - n * 70; this.allies.push({ id, x, px: x, y: 0, py: 0, vy: 0, grounded: true, slide: false, age: 0, shots: 0, cast: this.time - 0.75 + n * 0.18, spot: [150, -130, 270, -240][n] }); }
  cheer() { this.friends().forEach((id, n) => this.friend(id, n)); this.allies.forEach((m, n) => m.spot = [150, -130, 270, -240][n % 4]); }      // ชนะแล้วเพื่อนทุกตัววิ่งออกมาฉลองด้วยกัน
  aid() {
    const g = this.gravity, hop = Math.sqrt(2.2 * g * JUMP_H), on = this.foe && ['enter', 'fight'].includes(this.foe.mood);
    for (const m of this.allies) {
      m.px = m.x; m.py = m.y; const gap = m.x - this.x, leave = this.party > 0.8 ? false : !on || m.shots >= 3 && this.time - m.cast > 0.7; m.age += DT;
      m.x += DT * Math.max(this.speed * 0.3, this.speed + (leave ? -430 : Math.max(-300, Math.min(520, (m.spot - gap) * 4)))); this.trail(m, g, hop);
      if (this.party > 0.8 && m.grounded && Math.abs(m.spot - gap) < 90) { m.vy = hop * (0.6 + 0.1 * (m.spot & 1)); m.grounded = false; }
      if (on && !leave && Math.abs(m.spot - gap) < 60 && m.shots < 3 && this.time - m.cast > 0.75) { m.shots++; m.cast = this.time; this.hurl(m.id, m.x + 30, m.y + 80, BRAVE.ally); this.events.push({ ev: 'ally', x: m.x, y: m.y + 70, id: m.id }); }
    }
    this.allies = this.allies.filter(m => m.x > this.x - 620);
  }

  // ---------- คุกกี้ที่วิ่งอยู่ข้างหน้า: ชนแล้วเปลี่ยนเป็นตัวนั้นพร้อมใช้ความสามารถทันที
  // ตอนกดกระโดด: ตั้งใจหลบคุกกี้ข้างหน้าไหม  ต้องกระโดดสองชั้น (ชั้นเดียว = เก็บเสมอ) และใกล้พอที่จะข้ามได้ = ตั้งใจ  ถ้ามีหลุมหรือสิ่งกีดขวางให้ข้ามอยู่แล้ว ต้องใกล้มากจริง ๆ จึงนับ
  intent() {
    if (this.busy || !this.twice) return;
    const v = this.rival; if (v) { const gap = v.x - this.x, must = this.near(-10, 230).some(o => !o.hang) || [60, 120, 180].some(d => this.pitAt(this.x + d)); if (gap > 10 && gap < (must ? 110 : RIVAL.reach)) v.under = true; }      // ตัวใหญ่ต้องกระโดดสองชั้นตอนใกล้พอดี ชั้นเดียวหรือผิดจังหวะ = โดน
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
    const x = this.x, base = this.fastAt(x), g = this.gravity, hop = Math.sqrt(2.2 * g * JUMP_H);
    if (this.rest) { this.rest.y = Math.max(0, this.rest.y - 500 * DT); if (this.rest.x < x - 500) this.rest = null; }
    if (this.pack.length) return this.runPack(base, g, hop);
    const m = this.mate;
    if (!m) {
      if (this.fighting || this.quietTime || (this.mateWait -= DT) > 0 || this.busy || x > this.end - 9000) return;
      const ids = Object.keys(COOKIES).filter(id => !RELAY.never.includes(id) && id !== this.cookie), one = id => ({ id, x: x + this.view + 92, y: 0, vy: 0, grounded: true, lead: false, slide: false });
      if (++this.turns >= RELAY.sure || this.rand() < RELAY.luck) {           // ฟินาเล่คุกกี้ผลัด: ออกมาพร้อมกันทุกตัว ไม่ซ้ำ
        const roll = this.rand(), way = roll < 0.4 ? 'front' : roll < 0.75 ? 'behind' : 'tease', back = way === 'behind' || way === 'tease' && this.rand() < 0.5;      // ทั้งกลุ่มมาแบบเดียวกันเสมอ: ข้างหน้าหมด ข้างหลังหมด หรือวิ่งผ่านแกล้งเฉย ๆ
        this.turns = way === 'tease' ? RELAY.sure - 1 : 0; this.packAge = 0; this.pack = ids.map((id, i) => ({ ...one(id), x: back ? x - 430 - i * 95 : x + this.view + 92 + i * 95, i, way, back, wait: way === 'tease' ? 0.45 : 0.5 + this.rand() })); this.events.push('pack'); return;
      }
      this.mate = one(ids[Math.floor(this.rand() * ids.length)]); if (this.rand() < 0.5) Object.assign(this.mate, { x: x - 430, behind: true, age: 0 }); return;      // ครึ่งหนึ่งโผล่มาจากข้างหลัง วิ่งตามอยู่ครู่หนึ่งแล้วแซงขึ้นไปนำ
    }
    m.px = m.x; m.py = m.y;
    const gap = m.x - x, busy = this.busy;
    if (m.behind) {
      if (!busy) m.age += DT; const want = m.age < 1.8 ? -150 + 14 * Math.sin(m.age * 5) : 520; m.x += DT * Math.max(base * 0.3, this.speed + Math.max(-300, Math.min(m.age < 1.8 ? 420 : 360, (want - gap) * 4)));
      this.trail(m, g, hop); if (gap > 430) m.behind = false; return;
    }
    // โดนตัวกันเมื่อไรก็เปลี่ยนตัวเสมอ แม้กระโดดสองชั้น
    if (this.grounded && gap > 60) m.under = false;
    m.x += DT * (m.under ? this.dodge(gap, base, g) : busy ? this.speed * (gap < 700 ? 1.3 : 1) : base * (gap > 420 ? 0.6 : 0.78));
    this.trail(m, g, hop);
    if (gap < -420) { this.mate = null; this.mateWait = RELAY.missed; }
    else if (!busy && this.meets(m)) this.swap(m.id);
  }
  // ฟินาเล่คุกกี้ผลัด: วิ่งสลับแซงกันกลางจอ แล้วค่อย ๆ เข้ามาใกล้ให้เลือก  เก็บได้ตัวหนึ่ง ที่เหลือ (gone) เร่งหนีออกนอกจอ
  runPack(base, g, hop) {
    if (this.pack[0].way === 'tease') {                                        // วิ่งผ่านแกล้ง: ทางเดียวกัน จังหวะกระโดดเดียวกัน เก็บไม่ได้
      for (const m of this.pack) {
        m.px = m.x; m.py = m.y; m.x += DT * (m.back ? this.speed + 330 : base * 0.12);
        if (m.grounded && Math.abs(m.x - this.x) < 520 && (m.wait -= DT) <= 0) { m.wait = 0.5; m.vy = hop * 0.62; m.grounded = false; } this.trail(m, g, hop);
      }
      this.pack = this.pack.filter(m => m.back ? m.x < this.x + this.view + 240 : m.x > this.x - 520); if (!this.pack.length) this.mateWait = RELAY.missed; return;
    }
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
  shoot(r) { r.t = SKILL.ch37.fuse; r.x += this.aloft * r.t; r.ev = 'rocket'; this.rockets.push(r); this.events.push(r); }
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
    const s = SKILL.ch28, k = this.strike, f = this.foe;
    if (!k) {
      if (this.fighting && (!f || f.mood === 'down')) return;                 // ด่านเปล่าแจกเยลลี่ไม่มีหลุม
      if (f && (f.wind || f.stomp || f.float || this.canes.length || f.shots && f.shots.length)) return;      // ไม่ทุบหลุมซ้อนกับท่าของบอส
      if (this.cookie === 'ch28' && (this.petAge < s.full || this.petWait > 0) || this.call || this.dart.trip || this.phase || this.blast || this.magnet || this.missed && this.safe > 0 || this.x > this.end - 8500 || (this.strikeWait -= DT) > 0) return;
      let i = Math.ceil((this.x + this.speed * s.dash + 300) / TILE); if ([-1, 0, 1, 2, 3, 4, 5, 6].some(n => (this.y < 60 ? '~0' : ':~0').includes(this.tileAt((i + n + 0.5) * TILE)))) return;
      const wide = this.home((i + 0.5) * TILE) === null ? BRAVE.hole : s.hole;                                 // ในด่านบอสหลุมแคบพอให้กระโดดข้ามได้
      this.strike = { t: this.time, i, wide, x: (i + wide / 2) * TILE, done: false }; this.events.push('dash'); return;
    }
    if (!k.done && this.time - k.t >= s.dash) {
      k.done = true; for (let n = 0; n < k.wide; n++) this.holes.set(k.i + n, this.time + Math.abs(n - k.wide / 2 + 0.5) * 0.04);   // แตกจากกลางหลุมออกไปสองข้าง
     
      for (const o of this.near(0, 2400)) if (o.x > k.i * TILE - (f ? 330 : 40) && o.x < (k.i + k.wide) * TILE + (f ? 330 : 40)) this.smash(o);
      this.events.push({ ev: 'crack', x: k.x, y: 20 });
    }
    if (k.done && this.x > (k.i + k.wide) * TILE + 60) { this.strike = null; this.missed = true; this.strikeWait = f ? BRAVE.calm : 0.3; }   // ไม่ได้ลงหลุม: โกรธอีกรอบทันทีที่หมดสถานะอมตะ
  }
  cherry() {
    const s = SKILL.ch28, x = this.x, old = this.tier;
    if (this.petWait > 0 && (this.petWait -= DT) <= 0) this.events.push('petReady');
    this.petAge += DT; this.smite(); if (this.sunk || this.flying) this.dart.trip = null; else this.dash28();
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
  // ปาร์ตี้พลุของชีสเค้ก  ตกหลุมหรือขี่จรวดอยู่ก็ยังยิงต่อ (เวลาเดินไปด้วย) คุกกี้อื่นหยุดเวลาไว้แล้วใช้ต่อหลังลง
  get partying() { return this.phase === 'party' || !!this.kept && this.kept[0] === 'party' && this.cookie === 'ch37'; }
  feteAloft() {
    const now = [this.phase, this.timer], fast = this.speed; this.phase = 'party'; this.timer = this.kept[1] - DT; this.aloft = Math.max(0, fast - this.speed);      // aloft = บินเร็วกว่าวิ่งเท่าไร จุดพลุไกลออกไปตามนั้น
    this.fete(); this.kept = this.phase ? ['party', this.timer] : null; this.aloft = 0; [this.phase, this.timer] = now;
  }
  fete() {
    const s = SKILL.ch37, x = this.x;
    for (const o of this.near(-60, 420)) this.smash(o);                    // พลุกวาดสิ่งกีดขวางข้างหน้าให้หมด ทั้งรอบปกติและฟินาเล่
    if (this.grand) {
      // พลุฟินาเล่: ลูกใหญ่เรียงต่อกัน เหรียญเล็กผสมเหรียญใหญ่
      if ((this.beat -= DT) <= 0 && this.timer > s.rain + 1) { this.beat += s.wide; const i = this.fired++; this.shoot({ n: i % 3, rich: true, dots: GRAND[(i + this.first) % GRAND.length], size: s.big, x: x + 820, y: i % 2 ? 275 : 200 }); }
      if (this.timer <= s.rain + s.fuse && this.fired >= 0) { this.fired = -1; this.flakes = 0; this.shoot({ n: 2, rich: true, dots: HUGE, size: s.huge, x: x + 1060, y: 250 }); }
      if (this.timer < s.rain && this.timer > 0.4 && this.flakes * 0.045 < s.rain - this.timer) {     // ลูกสุดท้ายแตกแล้วฝนเหรียญโปรยจากฟ้า
        const n = ++this.flakes, to = x + this.aloft * 0.75 + 520 + n * 0.618 % 1 * 760; this.spawn(n % 9 === 5 ? 'b' : 'P', to, 45 + n * 0.755 % 1 * 230, { x: to + 60, y: 620, t: 0.75, sway: 26 });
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
  }
  skill() {
    if (this.cookie !== 'ch28' && (this.sunk || this.flying)) { if (this.partying) this.feteAloft(); this.timer -= DT; if (this.sunk) this.climb(); if (this.herd.length) this.lead(); return; }
    const s = SKILL[this.cookie]; if (!s) return;
    const x = this.x, go = (phase, timer) => this.go(phase, timer);
    this.clock += DT; this.timer -= DT;
    if (this.cookie === 'ch28') return this.cherry();

    if (this.cookie === 'ch33') {
      if (this.showing) this.parade();
      if ((this.glow -= DT) <= 0 && !this.blast && x < this.end - 3000) {
        if (this.modded && !this.troop) { if (this.grounded && !this.call && !this.errand) { this.troop = { t: 0, next: 0 }; this.events.push('swarm'); } }        // เรียกฝูงมาโชว์ก่อน จบแล้วค่อยเสกไอเทม  ซ้อนกับการพุ่งของคุกกี้ได้
        else if (!this.showing && !this.phase && !this.call && this.clear()) { this.errand ||= { k: 'J', t: 0, mid: !!this.troop && !this.lure }; this.troop = null; this.glow = s.item; } }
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
      if (this.phase) this.fete();
      else if (this.count >= (this.special ? s.rare : s.need)) { this.grand = this.special; this.special = false; if (this.grand) this.extra = this.extra.filter(i => i.k !== 'Z'); go('party', this.grand ? s.grand : s.party); this.beat = this.fired = 0; this.first = Math.floor(this.rand() * 10); }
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
      else if (this.clock >= s.every) { this.clock = 0; this.comets = Array.from({ length: s.comets }, (_, i) => ({ x: x + 700 + i * 190, y: i % 2 ? 225 : 110, at: this.time + s.fall + i * s.gap })); go('fall', s.fall + (s.comets - 1) * s.gap + 0.02); }
    } else if (this.phase === 'fall') {
      for (const c of this.comets) if (!c.done && this.time >= c.at) {        // ดาวหิมะแตกกลางอากาศ เป็นเยลลี่ผลึกรูปเกล็ดหิมะหกแฉก
        c.done = true; this.events.push({ ev: 'ice', x: c.x, y: c.y }); this.spawn('X', c.x, c.y);
        for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.52; this.spawn(i % 2 ? 'X' : 'Y', c.x + Math.cos(a) * 76, c.y + Math.sin(a) * 76, { x: c.x, y: c.y, t: 0.28, arc: 0.01 }); }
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

if (typeof module !== 'undefined') module.exports = { Sim, WORDS, dotsOf, BRAVE, RIVAL, SNOW, FLAKE, PETS, sceneAt, RAW, SHAPES, FINALE, GRAND, HUGE, ITEM, COOKIES, SKILL, LEVEL, LENGTH, TILE, DT };
