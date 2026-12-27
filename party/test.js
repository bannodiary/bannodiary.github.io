// หาวิธีเล่นที่ผ่านด่านได้จริง แล้วกดตามนั้นกับกติกาจริงอีกรอบ:  node test.js [ไฟล์เก็บปุ่ม]
const assert = require('assert');
const { Sim, SHAPES, FINALE, GRAND, HUGE, ITEM, COOKIES, LEVEL, LENGTH, TILE, DT } = require('./sim.js');
const EVERY = 4, KEEP = 70;                                    // เลือกปุ่มทุก 1/30 วินาที เก็บทางเลือกที่ดีที่สุดไว้เท่านี้

// ผู้เล่นจำลอง: ใช้ของในด่านร่วมกัน จำเองว่าเก็บชิ้นไหนแล้ว จึงคัดลอกได้เร็ว
const level = new Sim(); level.mateWait = Infinity;
class Try extends Sim {
  static from(s) {
    const c = Object.create(Try.prototype); Object.assign(c, s); c.events = []; c.mine = new Set();
    for (const o of s.mine || []) if (o.x > s.x - 300) c.mine.add(o);
    return c;
  }
  collect() {                                                  // ไม่นับแม่เหล็กและเยลลี่หมี ซึ่งมีแต่ช่วยให้ง่ายขึ้น
    while (this.firstItem < level.items.length && level.items[this.firstItem].x < this.x - 200) this.firstItem++;
    const top = this.y + (this.sliding ? 54 : 124);
    for (let i = this.firstItem; i < level.items.length && level.items[i].x < this.x + 80; i++) {
      const it = level.items[i], d = ITEM[it.k];
      if (this.mine.has(it) || Math.abs(it.x - this.x) >= d.r + 24 || it.y <= this.y - d.r || it.y >= top + d.r) continue;
      this.mine.add(it); this.score += d.score; this.energy = Math.min(this.maxEnergy, this.energy + (d.energy || 0) / 100 * this.maxEnergy);
      if (d.power === 'blast' || d.power === 'giant') this[d.power] = d.power === 'blast' ? 2.2 : 3.4;
    }
  }
  collide() {
    const list = this.obstacles, out = [];
    this.obstacles = level.obstacles.slice(this.firstObstacle, this.firstObstacle + 9).filter(o => !this.mine.has(o)).map(o => { const c = { ...o, from: o }; out.push(c); return c; });
    const at = this.firstObstacle; this.firstObstacle = 0; super.collide(); this.firstObstacle = at; this.obstacles = list;
    for (const o of out) if (o.hit) this.mine.add(o.from);
    while (this.firstObstacle < level.obstacles.length && level.obstacles[this.firstObstacle].x < this.x - 200) this.firstObstacle++;
  }
}
const worth = s => s.score + s.energy / s.maxEnergy * 200000 - s.hits * 1e6;
function search() {
  let layer = [Try.from(level)], done = null;
  while (layer.length && !done) {
    const next = new Map();
    for (const s of layer) for (const key of ['', 'slide', 'jump']) {
      if (key === 'jump' && s.jumps > 1 || key === 'slide' && !s.grounded) continue;
      const c = Try.from(s); c.keys = { key, back: s.keys }; c.slide(key === 'slide'); if (key === 'jump') c.jump();
      for (let n = 0; n < EVERY && c.state === 'run'; n++) c.step();
      if (c.state === 'win') { if (!done || worth(c) > worth(done)) done = c; continue; }
      if (c.state !== 'run') continue;
      const id = [c.x / 40, c.y / 14, c.vy / 180, c.jumps, c.blast ? 1 : 0, c.giant ? 1 : 0].map(Math.round).join(), old = next.get(id);
      if (!old || worth(c) > worth(old)) next.set(id, c);
    }
    layer = [...next.values()].sort((a, b) => worth(b) - worth(a)).slice(0, KEEP);
  }
  const keys = []; for (let k = done?.keys; k; k = k.back) keys.unshift(k.key);
  return keys;
}
function play(keys) {
  const s = new Sim(); let n = 0; s.mateWait = Infinity;
  while (s.state === 'run' && s.time < 1200) {
    if (keys && n % EVERY === 0) { const k = keys[n / EVERY]; s.slide(k === 'slide'); if (k === 'jump') s.jump(); }
    s.step(); s.events.length = 0; n++;
  }
  return s;
}

// ปุ่มที่หาได้เก็บไว้ใน test-keys.json  ถ้าด่านและกติกาเหมือนเดิมใช้ซ้ำได้เลย ถ้าเล่นตามแล้วไม่ผ่านจึงหาใหม่ (ราว 2 นาที)
const fs = require('fs'), CACHE = __dirname + '/test-keys.json', NAME = ['', 'slide', 'jump'];
let keys = fs.existsSync(CACHE) ? [...JSON.parse(fs.readFileSync(CACHE, 'utf8'))].map(n => NAME[n]) : null;
if (keys) { const t = play(keys); if (t.state !== 'win' || t.hits) keys = null; }
if (!keys) { keys = search(); fs.writeFileSync(CACHE, JSON.stringify(keys.map(k => NAME.indexOf(k)).join(''))); }
const s = play(keys), got = s.items.filter(i => i.got).length;
console.log({ state: s.state, time: +s.time.toFixed(1), energy: +s.energy.toFixed(1), hits: s.hits, score: s.score, coins: s.coins, items: `${got}/${s.items.length}`, parts: LEVEL.length / 12 });
console.log('ชน', s.obstacles.filter(o => o.hit && !o.smash).map(o => { const t = Math.floor(o.x / TILE); return Math.floor(t / 12) + ' ' + LEVEL.slice(t - t % 12, t - t % 12 + 12) + ' ช่อง ' + t % 12; }));
assert.equal(s.state, 'win'); assert.equal(s.hits, 0);

const idle = play();                                          // ไม่กดอะไรเลย ต้องแพ้
console.log('ไม่กดเลย', idle.state, Math.round(idle.x / LENGTH * 100) + '%');
assert.notEqual(idle.state, 'win'); assert(idle.x < LENGTH / 2);
const one = new Sim(); one.jump(); one.step(); let peak = 0; while (!one.grounded) { one.step(); peak = Math.max(peak, one.y); }
assert(Math.abs(peak - 160) < 3 && Math.abs(one.x - 300) < 12); // สูง 80 ยาว 150 หน่วย ตามตารางของเกม
if (process.argv[2] === 'solve') process.exit();

// ความสามารถ: วิ่งทั้งด่านด้วยปุ่มเดิมแบบพลังไม่หมดและไม่ตกหลุม ทุกช่วงต้องเกิดและจบเองได้
const PHASES = { ch37: ['party'], ch28: ['mad'], ch529: ['lit', 'change', 'ride', 'back'], ch530: ['fall', 'frozen', 'storm'] };
for (const id of Object.keys(COOKIES)) {
  const s = new Sim(id), seen = {}; let n = 0, old = ''; s.mateWait = Infinity;
  while (s.state === 'run' && s.time < 1200) {
    if (n++ % EVERY === 0) { const k = keys[Math.floor(s.time / DT / EVERY)]; s.slide(k === 'slide'); if (k === 'jump') s.jump(); }
    s.energy = s.maxEnergy; s.step(); s.events.length = 0;
    assert(s.y > -30 || !s.bridge, 'ตกหลุมตอนขี่แกะ');
    if (s.y < -30) { s.y = 0; s.vy = 0; s.state = 'run'; s.grounded = true; s.x += 300; }
    if (s.phase !== old) { old = s.phase; seen[old || 'จบ'] = (seen[old || 'จบ'] || 0) + 1; }
  }
  assert.equal(s.state, 'win'); assert(Number.isFinite(s.score) && s.extra.length <= 520);
  for (const p of PHASES[id] || []) assert(seen[p] > 0 && seen['จบ'] > 0, id + ' ' + p);
  console.log(id, s.score.toLocaleString('en'), JSON.stringify(seen));
}
// เก็บคุกกี้ข้างหน้า: ต้องเปลี่ยนตัวพร้อมใช้ความสามารถ และตัวเก่าต้องเกิดทั้งสองแบบ
const START = { ch37: 'party', ch28: 'mad', ch529: 'change', ch530: 'storm' }, count = { rest: 0, lead: 0 }, ids = {};
for (let seed = 1; seed < 17; seed++) {
  let r = seed * 7919; const s = new Sim('ch01', () => (r = r * 48271 % 2147483647) / 2147483647); let n = 0, swaps = 0;
  while (s.state === 'run' && s.time < 1200) {
    if (n++ % EVERY === 0) { const k = keys[Math.floor(s.time / DT / EVERY)]; s.slide(k === 'slide'); if (k === 'jump') s.jump(); }
    s.energy = s.maxEnergy; const phase = s.phase; s.step();
    for (const e of s.events.splice(0)) if (e.ev === 'swap') { swaps++; ids[e.id] = (ids[e.id] || 0) + 1; count[s.rest ? 'rest' : 'lead']++; assert(!s.busy === false && (e.id === 'ch01' ? s.blast : s.phase === START[e.id]), e.id); }
    assert(s.y > -30 || !s.bridge, 'ตกหลุมตอนขี่แกะ');
    if (s.y < -30) { s.y = 0; s.vy = 0; s.state = 'run'; s.grounded = true; s.x += 300; }
  }
  assert.equal(s.state, 'win'); assert(swaps, 'ไม่ได้สลับเลย');   // ปุ่มชุดนี้กระโดดบ่อย จึงข้ามคุกกี้ไปหลายตัว
}
console.log('เก็บคุกกี้', JSON.stringify(ids), JSON.stringify(count)); assert(count.rest && count.lead && ['ch28', 'ch37', 'ch529', 'ch530'].every(id => ids[id]));
// เชอร์รี่: ตกหลุมทุกหลุมในด่าน จรวดพร้อม = ขี่บินได้ ไม่ว่ากดแบบไหนก็ไม่ตกและลงพื้นได้จริง  ไม่พร้อม = ตก
{ const sinks = []; let n = 0, far = 1e9; for (let at = 2; at < LEVEL.length - 90; at++) if ('0~'.includes(LEVEL[at]) && !'0~'.includes(LEVEL[at - 1])) for (const way of ['ไม่พร้อม', 'ปล่อย', 'ค้าง', 'สลับ']) {
  const s = new Sim('ch28'); s.mateWait = Infinity; s.x = (at + 0.4) * TILE; s.y = -10; s.vy = -200; s.grounded = false; s.jumps = 2; s.petWait = way === 'ไม่พร้อม' ? 9 : 0; const x = s.x;
  while (s.state === 'run' && !s.phase) s.step(); if (way === 'ไม่พร้อม') { assert.equal(s.state, 'fell'); continue; }
  assert.equal(s.phase, 'sunk'); let deep = 0; const fell = s.time; while (s.phase === 'sunk') { s.step(); deep = Math.min(deep, s.y); } assert(s.time - fell > 0.4 && deep < -250, deep + ' ' + (s.time - fell)); sinks.push(s.time - fell);
  assert.equal(s.phase, 'rocket'); let hi = 0, lo = 999, t = 0; while (s.phase === 'rocket') { s.hold(way === 'ค้าง' || way === 'สลับ' && t % 1 < 0.45); s.energy = 300; s.step(); t += DT; if (t > 1.6) { hi = Math.max(hi, s.y); lo = Math.min(lo, s.y); } assert(s.extra.length <= 520); }
  if (way === 'ปล่อย') assert.equal(hi, 0); if (way === 'ค้าง') assert(lo > 295); if (way === 'สลับ') assert(hi - lo > 60);
  far = Math.min(far, s.x - x); while (!s.grounded && s.state === 'run') { s.energy = 300; s.step(); }
  assert.equal(s.state, 'run', 'ลงจากจรวดแล้วตกหลุม ' + at); assert(!s.hits); n++; }
  console.log('ขี่จรวด', n, 'รอบ บินไกลอย่างน้อย', Math.round(far), 'อยู่ในหลุม', Math.min(...sinks).toFixed(2), '-', Math.max(...sinks).toFixed(2)); assert(n > 30 && far >= 8000 - 1); }
// เชอร์รี่: ช่วงปกติปาห่าง 2-3.5 วินาที ยิ่งไม่ชนรูปยิ่งใหญ่  เกจเต็มแล้วปาถี่ จบแล้วเยลลี่พลุกลับเป็นของเดิม
{ let r = 6153063; const s = new Sim('ch28', () => (r = r * 48271 % 2147483647) / 2147483647); s.mateWait = Infinity; s.obstacles = []; const gaps = [], per = [[0, 0], [0, 0]], kinds = {}; let last = 0, most = 0, mad = 0, shot = 0, shapes = 0, back = 0, was = '', fast = 0;
  const first = s.items.map(i => i.k), turns = {}, shots = {}; let turn = '';
  for (let n = 1; n <= 120 * 120; n++) { s.energy = 300; s.step(); if (s.y < -20) { s.y = s.vy = 0; s.grounded = true; s.state = 'run'; } if (s.phase === 'rocket' || s.phase === 'sunk') s.phase = ''; s.petAge = 0;
    for (const i of s.extra) if (i.born === s.time) { kinds[i.k] = (kinds[i.k] || 0) + 1; assert(i.ty >= 34 && i.ty < 470, 'พลุหลุดจอ ' + i.ty); }
    for (const i of s.extra) if (!i.from && !i.got && !s.magnet) { if (i.at) assert.equal(i.at, i.y); i.at = i.y; }
    most = Math.max(most, s.extra.length); if (s.phase !== 'mad') assert(!s.items.some(i => i.k === 'B' && !i.got), 'เยลลี่ในด่านเปลี่ยนนอกช่วงเกจ');
    if (was === 'mad' && !s.phase) { assert(!s.items.some(i => i.k === 'B' && !i.got)); assert.equal(s.count, 0); last = 0; }
    was = s.phase;
    for (const e of s.events.splice(0)) { if (e === 'mad') { mad++; last = 0; } if (e === 'throwMad') fast++; if (e.ev === 'revert') back++; if (e.k === 'B') shot++;
      if (e === 'throw' || e === 'gift') { if (last) { gaps.push(s.time - last); if (e === 'gift') assert.equal(turn, 'throw'); } last = s.time; turn = e; turns[e] = (turns[e] || 0) + 1; }
      if (e === 'throw') { const c = s.bombs.filter(b => b.dots && b.born === s.time); shots[c.length] = (shots[c.length] || 0) + 1; assert(new Set(c.map(b => Math.round(b.to) + ' ' + b.high)).size === c.length);
        const a = per[+(s.tier === 4)]; a[0]++; a[1] += s.bombs.reduce((n, b) => n + (b.dots && b.born === s.time ? b.dots.length : 0), 0); }
      if (e.shape) { shapes++; assert(s.items.some(i => i.x === e.x && '13IBa'.includes(i.k)), 'พลุออกนอกจุดเยลลี่'); assert(e.x - s.x > 380, 'พลุใกล้ตัวไป ' + (e.x - s.x)); } } }
  gaps.sort((a, b) => a - b); console.log('เชอร์รี่ 2 นาที', JSON.stringify(kinds), 'บนจอมากสุด', most, 'พลุ', shapes, 'ปล่อยสแต็ก', mad, 'ปาถี่', fast, 'เก็บเยลลี่พลุ', shot, 'ระเบิดกลับ', back, JSON.stringify(turns), 'ลูกต่อครั้ง', JSON.stringify(shots), 'ช่วงห่าง', gaps[0].toFixed(2), gaps[gaps.length >> 1].toFixed(2), gaps.at(-1).toFixed(2), 'เยลลี่ต่อครั้ง ขั้นแรก', Math.round(per[0][1] / per[0][0]), 'ขั้นสุดท้าย', Math.round(per[1][1] / per[1][0]));
  assert(gaps[0] >= 1.99 && gaps[gaps.length >> 1] < 3.6 && s.tier === 4 && per[1][1] / per[1][0] > per[0][1] / per[0][0] && !shots[0] && !shots[1] && (shots[2] || 0) < 3 && shots[3] && shots[4] && kinds.C > 100 && kinds.S > 100 && kinds.H >= 1 && kinds.H <= 7 && most <= 520 && mad > 3 && shot && back);
  s.items.forEach((i, n) => { if (!i.got && i.x > s.x + 3000 && i.k !== 'B') assert.equal(i.k, first[n]); });
  s.items.push({ k: '1', x: s.x + 1000, y: 50, got: 0 }); s.setCookie('ch01'); assert(!s.items.some(i => i.k === 'B' && !i.got));
  const j = new Sim('ch28'); j.obstacles = []; j.x = 200; j.rush = 0.2; const x = j.x; j.jump(); j.step(); while (!j.grounded) j.step(); assert(Math.abs(j.x - x - 300) < 14);
  const h = new Sim('ch28'); h.rush = 0.2; h.clean = 20; h.obstacles = [{ k: '2', half: 18, top: 80, x: 200, hit: 0, smash: false }]; while (!h.hits) h.step(); assert.equal(h.rush + h.tier, 0); }
// เยลลี่พลุลูกใหญ่: เก็บแล้วปาหลายลูกคนละที่  ช่วงเกจเต็มมีทั้งเล็กกลางใหญ่ และลูกยักษ์ไม่บ่อย
{ let r = 5; const s = new Sim('ch28', () => (r = r * 48271 % 2147483647) / 2147483647); s.mateWait = Infinity; s.obstacles = []; s.x = 1500; s.beat = 1e9; s.items = Array.from({ length: 60 }, (_, i) => ({ k: 'I', x: 1600 + i * 60, y: 60 + i * 97 % 300, got: 0 }));
  s.take({ k: 'B', was: '1', big: true, x: s.x, y: 60, got: 0 }); const at = []; while (s.time < 2.5) { s.energy = 300; s.y = s.vy = 0; s.grounded = true; s.state = 'run'; s.step(); for (const e of s.events.splice(0)) if (e.shape) at.push([e.x - s.x, e.y]); }
  assert.equal(s.count, 1, 'ลูกใหญ่ต้องได้เกจ 1');   // ปาออกไปกี่ลูกก็นับเกจแค่ 1
  console.log('ลูกใหญ่ปา', at.length, 'ลูก', at.map(a => a.map(Math.round).join(',')).join(' ')); assert(at.length >= 4 && Math.max(...at.map(a => a[0])) - Math.min(...at.map(a => a[0])) > 200 && Math.max(...at.map(a => a[1])) - Math.min(...at.map(a => a[1])) > 80);
  const m = new Sim('ch28', () => (r = r * 48271 % 2147483647) / 2147483647), size = { เล็ก: 0, กลาง: 0, ใหญ่: 0 }; m.mateWait = Infinity; m.obstacles = []; let most = 0, n = 0; while (m.time < 100) { m.energy = 300; m.beat = 9; m.count = 5; m.step(); if (m.y < -20 || m.phase === 'rocket') { m.phase = m.phase === 'mad' ? 'mad' : ''; m.y = m.vy = 0; m.grounded = true; m.state = 'run'; } m.petAge = 0; most = Math.max(most, m.extra.length); n += m.phase === 'mad' ? DT : 0;
    for (const e of m.events.splice(0)) if (e.shape) size[e.size > 130 ? 'ใหญ่' : e.size > 80 ? 'กลาง' : 'เล็ก']++; }
  console.log('ช่วงเกจเต็ม', Math.round(n), 'วิ', JSON.stringify(size), 'บนจอมากสุด', most); assert(size.เล็ก > size.กลาง && size.กลาง > size.ใหญ่ && size.ใหญ่ >= 3 && most <= 520); }
// ช่วงเกจไม่เต็ม: เริ่มเกม จบช่วงปาถี่ หรือลงจากจรวด ต้องรอ 2-3 วินาทีก่อนปาชุดแรก  เกจเต็มแล้วเริ่มปาถี่ทันที
{ const waits = [], rapid = []; for (let k = 1; k < 9; k++) { let r = k * 7919; const s = new Sim('ch28', () => (r = r * 48271 % 2147483647) / 2147483647); s.mateWait = Infinity; s.obstacles = []; s.x = 1500; s.extra = [];
  let calm = 0, mad = null, was = ''; s.items = Array.from({ length: 900 }, (_, i) => ({ k: 'I', x: 1600 + i * 60, y: 60 + i * 97 % 300, got: 0 }));
  while (s.time < 45) { s.energy = 300; if (s.phase !== 'rocket' && s.phase !== 'sunk') { s.y = s.vy = 0; s.grounded = true; s.state = 'run'; } if (k % 2 && s.time > 8 && s.time < 8 + DT) { s.flyTo = s.x + 2000; s.lift = s.time; s.go('rocket', 0); } s.step();
    if (was && !s.phase) calm = s.time; if (s.phase === 'mad' && was !== 'mad') mad = s.time; was = s.phase;
    for (const e of s.events.splice(0)) { if (e === 'throw' && calm !== null) { waits.push(s.time - calm); calm = null; } if (e === 'throwMad' && mad !== null && s.phase === 'mad') { rapid.push(s.time - mad); mad = null; } } } }
  console.log('รอก่อนปาชุดแรก', waits.length, 'ครั้ง', Math.min(...waits).toFixed(2), '-', Math.max(...waits).toFixed(2), 'เกจเต็มแล้วปาภายใน', Math.max(...rapid).toFixed(2)); assert(Math.min(...waits) >= 1.98 && Math.max(...waits) < 3.4 && Math.max(...rapid) < 0.8 && waits.length > 15 && rapid.length > 8); }
// ไม่ลงหลุมครบ 40 วินาที จรวดทุบพื้นเป็นหลุม: วิ่งเฉย ๆ หรือกระโดดก็ลงแล้วถูกช่วยขึ้นมา  เปลี่ยนตัวกลางคันพื้นกลับมา  คุกกี้อื่นไม่มีหลุมเพิ่ม
{ let falls = 0, over = 0, free = 0; for (let at = 30; at < LEVEL.length - 85; at += 23) for (const way of [0, 1, 2, 3]) {
  const s = new Sim('ch28'); s.mateWait = Infinity; s.x = at * TILE; if (s.pitAt(s.x) || s.pitAt(s.x + 100)) continue; s.petWait = 0; s.petAge = 39.5; let hole = 0, n = 0;
  while (s.phase !== 'rocket' && s.time < 14) { s.energy = 300; s.safe = 9; if (way && n++ % (30 * way + 20) === 0) s.jump(); s.step(); if (s.strike && s.strike.done) hole++; if (s.state !== 'run') break; }
  assert.equal(s.state, 'run', 'ตกหลุมแล้วไม่ได้ช่วย ' + at); if (hole) { s.holes.size && s.phase === 'rocket' ? falls++ : over++; assert(s.holes.size >= 6); }
  const rode = s.phase === 'rocket'; while (s.phase === 'rocket') { s.energy = 300; s.step(); } while (!s.grounded && s.state === 'run') { s.energy = 300; s.step(); } assert.notEqual(s.state, 'fell'); if (s.state === 'win') continue; assert(s.petAge < 12 || !rode); if (!rode) free++; }
  console.log('จรวดทุบหลุม ลงแล้วช่วยขึ้น', falls, 'กระโดดพ้น', over, 'ยังไม่ได้ลงใน 14 วิ', free); assert(falls > 60 && free < falls * 0.1);
  const s = new Sim('ch28'); s.mateWait = Infinity; s.x = 2000; s.obstacles = []; s.petWait = 0; s.petAge = 121; while (!s.holes.size) { s.energy = 300; s.step(); if (s.phase === 'mad') s.phase = ''; } s.setCookie('ch37'); assert.equal(s.holes.size, 0); }
// จรวดทุบหลุมตอนเพิ่งชนแล้วไม่ได้ลง: รอจนหมดอมตะแล้วโกรธซ้ำ จนกว่าจะได้ลง
{ let n = 0; const waits = []; for (let at = 40; at < LEVEL.length - 160; at += 31) { const s = new Sim('ch28'); s.mateWait = Infinity; s.obstacles = []; s.x = at * TILE; s.petWait = 0; s.petAge = 40; let clear = 0, again = 0, first = 0;
  while (s.time < 20 && !again && s.phase !== 'sunk') { s.energy = 300; if (s.phase) s.phase = ''; if (!clear) { s.safe = first ? Math.max(0, 1.5 - (s.time - first)) : 2; s.y = s.vy = 0; s.grounded = true; s.state = 'run'; } const had = s.strike; if (first && !clear && !s.safe) clear = s.time; s.step();
    if (had && !s.strike && !first && s.missed) first = s.time; if (first && !had && s.strike) { again = s.time; assert(clear, 'โกรธซ้ำทั้งที่ยังอมตะ'); } }
  if (again) { waits.push(again - clear); n++; } }
  waits.sort((a, b) => a - b); console.log('โกรธซ้ำ', n, 'ครั้ง หลังหมดอมตะ', waits[0].toFixed(2), waits[waits.length >> 1].toFixed(2), waits.at(-1).toFixed(2)); assert(n > 8 && waits[waits.length >> 1] < 1.5); }
// เวทีเชอร์รี่ยักษ์: รอบลูกไม่มีสิ่งกีดขวางและหลุม พื้นที่ปิดแล้ววิ่งผ่านได้จริง ดาวล้อมไม่หลุดจอ  ทั้งด่าน
{ let n = 0, filled = 0, hit = 0, stars = 0; for (let k = 0; k < 40; k++) { let r = k * 7919 + 5; const s = new Sim('ch28', () => (r = r * 48271 % 2147483647) / 2147483647); s.mateWait = Infinity; s.x = 1500 + k * (LEVEL.length * TILE - 20000) / 40; s.petAge = -99; if (s.pitAt(s.x)) s.x += 700; let it = null, base = 0;
  while (s.time < 9) { s.energy = 300; s.petAge = -99; if (!it) { s.y = s.vy = 0; s.grounded = true; s.state = 'run'; s.safe = 1; s.blast = 0; } s.step(); if (s.phase) s.phase = '';
    if (!it && (it = s.extra.find(i => i.stage))) { n++; const own = s.extra.filter(i => i.k === 'S' && i.born === s.time); stars += own.length; assert(it.x - s.x > 500 && own.length >= 15 && own.every(i => i.ty >= 30 && i.ty <= 440));
      for (let d = -325; d <= 325; d += 25) assert(!s.pitAt(it.x + d)); assert(!s.items.some(i => !i.got && Math.hypot(i.x - it.x, i.y - it.y) < 125 && '13I4Pab'.includes(i.k)), 'เยลลี่รอบลูกยักษ์ยังอยู่'); assert(!s.obstacles.some(o => !o.smash && Math.abs(o.x - it.x) < 325)); filled += s.fills.size; hit += s.obstacles.filter(o => o.hit === s.time).length; }
    if (it && s.x > it.x - 300 && s.x < it.x + 300) assert.equal(s.state, 'run', 'ตกตรงที่ปิดหลุม'); if (s.state !== 'run' || it && s.x > it.x + 300) break; } }
  console.log('เวทีเชอร์รี่ยักษ์', n, 'ครั้ง ปิดหลุม', filled, 'ช่อง ทำลาย', hit, 'ชิ้น ดาวต่อครั้ง', Math.round(stars / n)); assert(n > 25 && filled && hit); }
const sceneOf = at => require('./level.js').PARTS[Math.floor(at / 12)][3];
// ทุบซ้ำหลายครั้งในรอบเดียว พื้นทุกหลุมต้องแตกภายในเสี้ยววินาที (เคยพลาด: ตั้งแต่ครั้งที่สองภาพพื้นไม่แตก)  และทุบได้ทุกฉาก
{ const scenes = {}; let twice = 0; for (let at = 20; at < LEVEL.length - 90; at += 9) { const s = new Sim('ch28'); s.mateWait = Infinity; s.x = at * TILE; if (s.pitAt(s.x)) continue; s.petWait = 0; s.petAge = 40; const seen = new Set();
  while (s.time < 9 && seen.size < 12) { s.energy = 300; s.obstacles.length = 0; s.y = s.vy = 0; s.grounded = true; s.state = 'run'; s.safe = 0; s.blast = 0; s.bigNext = false; s.beat = 9; if (s.phase) s.phase = ''; s.step(); for (const [i, t] of s.holes) if (!seen.has(i)) { seen.add(i); assert(t >= s.time - DT && t < s.time + 0.2); assert(s.pitAt((i + 0.5) * TILE)); } }
  const k = sceneOf(at); scenes[k] ??= [0, 0]; scenes[k][0]++; scenes[k][1] += seen.size > 0; twice += seen.size > 6; }
  console.log('ทุบพื้นได้ทุกฉาก [ลอง, ได้]', JSON.stringify(scenes), 'ทุบซ้ำ', twice); assert(Object.keys(scenes).length === 13 && twice > 20 && Object.values(scenes).every(([a, b]) => b / a > 0.8)); }
// ขี่จรวดมีแม่เหล็ก: เยลลี่ในระยะ 200 ถูกดูดมาเก็บหมด ลงแล้วหยุดดูด
{ const s = new Sim('ch28'); s.mateWait = Infinity; s.obstacles = []; s.x = 1500; const grid = () => Array.from({ length: 60 }, (_, i) => ({ k: 'I', x: s.x + 900 + i * 70, y: [20, 110, 200, 290][i % 4], got: 0 })); s.items = grid(); s.beat = 99; s.flyTo = s.x + 9000; s.lift = s.time; s.go('rocket', 0);
  while (s.x < s.items.at(-1).x + 300) { s.energy = 300; s.beat = 99; s.y = 150; s.vy = 0; s.step(); } const got = s.items.filter(i => i.got).length;
  s.phase = ''; s.items = grid(); s.firstItem = 0; s.y = 0; while (s.x < s.items.at(-1).x + 300) { s.energy = 300; s.beat = 99; s.y = s.vy = 0; s.grounded = true; s.state = 'run'; s.petAge = 0; s.step(); }
  const ran = s.items.filter(i => i.got).length; console.log('แม่เหล็กจรวด เก็บได้', got, 'จาก 60  วิ่งปกติ', ran); assert(got > 57 && ran < 32); }
// ปาร์ตี้เยลลี่หมี: เยลลี่ฟ้าทยอยเป็นหมีเหลืองทีละตัวใน 3.4 วินาที ตัวใกล้ไม่ทัน หมีชมพูไม่เปลี่ยน หลังจากนั้นปกติ
{ const s = new Sim(); s.x = 1500; s.obstacles = []; s.mateWait = Infinity; s.items = Array.from({ length: 100 }, (_, i) => ({ k: i % 10 ? '1' : 'I', x: 1550 + i * 60, y: 300, got: 0 }));
  s.take({ k: 'H', x: s.x, y: 60, got: 0 }); const steps = []; let near = 0;
  const run = () => { s.energy = 300; s.y = 0; s.vy = 0; s.grounded = true; s.state = 'run'; s.step(); let n = 0; for (const e of s.events.splice(0)) if (e.ev === 'bear') { n++; assert(e.x - s.x > 190); } if (n) steps.push(n); return n; };
  s.step(); assert(s.items.every(i => i.k !== '3')); while (s.bears) run(); const end = s.x; for (let n = 0; n < 120; n++) assert(!run());
  for (const i of s.items) { if (i.x < 1720) assert.notEqual(i.k, '3'); if (i.x > end + s.view + 60 && i.x < end + 2000) assert.notEqual(i.k, '3'); }
  const mid = s.items.filter(i => i.x > 2400 && i.x < end + 200 && i.k !== 'I'); console.log('ปาร์ตี้หมี เปลี่ยน', steps.reduce((a, b) => a + b, 0), 'ตัว ทยอย', steps.length, 'จังหวะ'); assert(mid.every(i => i.k === '3') && steps.length > 20 && Math.max(...steps) < 6); }
// ระหว่างใช้ความสามารถต้องได้ยาพลังทุกความสูง และได้ตามสัดส่วนพลังเต็ม
for (const id of ['ch28', 'ch37', 'ch529', 'ch530']) for (const y of [20, 96, 168, 264, 300]) for (const k of ['M', 'N']) {
  const s = new Sim(id); s.x = 1500; s.obstacles = []; s.swap(id); s.mate = null; s.mateWait = Infinity;
  const it = { k, x: s.x + 1000, y, got: 0 }; s.items = [it]; while (s.x < it.x + 200 && !it.got) s.step();
  assert(it.got, `${id} ${k} ${y}`); const had = s.energy = 20; s.take(it); assert.equal(s.energy, had + ITEM[k].energy / 100 * s.maxEnergy);
}
// เจตนา: กระโดดชั้นเดียว กระโดดตั้งแต่ไกล หรือลงมาโดนตัว = เก็บเสมอ  กระโดดสองชั้นตอนใกล้ = ข้ามพ้น
for (const [name, gap, wall, want] of [['ไกล', 300, 0, 'ch37'], ['ข้ามหนาม', 190, 1, 'ch37'], ['ชั้นเดียวใกล้', 150, 0, 'ch37'], ['สองชั้นใกล้', 150, 3, 'ch01'], ['สองชั้นไกล', 330, 3, 'ch37'], ['ลงมาทับ', 60, 2, 'ch37']]) {
  const s = new Sim(); s.x = 1500; s.items = []; s.obstacles = wall === 1 ? [{ k: '2', half: 18, top: 80, x: 1620, hit: 0, smash: false }] : [];
  if (wall === 2) { s.y = 150; s.vy = -100; s.grounded = false; s.jumps = 2; } else s.jump();
  s.mate = { id: 'ch37', x: s.x + gap, y: 0, vy: 0, grounded: true }; for (let n = 0; n < 900 && s.mate && s.cookie === 'ch01'; n++) { if (wall === 3 && n === 28) s.jump(); s.step(); } assert.equal(s.cookie, want, name); assert.equal(s.hits, 0);
}
// พลุปกติและฟินาเล่ทำลายสิ่งกีดขวาง ไม่โดนชน
for (const big of [false, true]) { const s = new Sim('ch37'); s.x = 20 * TILE; s.mateWait = Infinity; s.items = []; s.special = big; s.count = 18; s.step(); assert.equal(s.grand, big); let n = 0; while (s.phase) { s.energy = 99; s.step(); if (s.y < -20) { s.y = s.vy = 0; s.state = 'run'; s.grounded = true; } } n = s.obstacles.filter(o => o.smash).length; console.log(big ? 'ฟินาเล่ทำลาย' : 'พลุปกติทำลาย', n, 'ชิ้น ชน', s.hits); assert(n > 5 && !s.hits); }
{ const s = new Sim(); s.x = 1500; s.y = 60; s.grounded = false; s.leapt = false; s.jumps = 1; s.airTime = 9; s.items = []; s.obstacles = []; s.jump(); s.mate = { id: 'ch37', x: s.x + 150, y: 0, vy: 0, grounded: true };   // ตกขอบแล้วกดครั้งเดียว = ชั้นเดียว
  for (let n = 0; n < 900 && s.mate && s.cookie === 'ch01'; n++) s.step(); assert.equal(s.cookie, 'ch37'); }
// ชนตัวที่แช่แข็งแล้ว = แตกและนับ ไม่เจ็บ
{ const s = new Sim('ch530'); s.x = 1500; s.items = []; s.mateWait = Infinity; s.obstacles = [{ k: '2', half: 18, top: 80, x: 1700, hit: 0, smash: false, freeze: true }]; for (let n = 0; n < 80; n++) s.step(); assert.equal(s.hits, 0); assert.equal(s.count, 1); assert(s.obstacles[0].smash); assert(s.extra.length >= 3); }
// เยลลี่เด้งเหนือหลุมต้องร่วงลงไป ไม่ลอยค้าง
{ const s = new Sim('ch529'), pit = LEVEL.search(/000/); assert(pit > 0); s.x = (pit - 3) * TILE; s.items = []; s.obstacles = []; s.mateWait = Infinity; s.toss((pit + 1.5) * TILE, 200, 0, 40); const it = s.extra[0]; it.push = -0.42;
  let low = 200; for (let n = 0; n < 200 && s.extra.includes(it); n++) { s.bounce(it); low = Math.min(low, it.y); } console.log('เยลลี่ร่วงหลุม ต่ำสุด', low | 0); assert(low < -200); }
// จดหมาย: พอถูกดูดแล้วต้องไม่เลื่อนหนีไปข้างหน้า และถึงตัวเร็ว ทั้งมีและไม่มีแม่เหล็ก
for (const magnet of [0, 9]) { const s = new Sim('ch37'); s.x = 1500; s.items = []; s.obstacles = []; s.mateWait = Infinity; s.clock = -99; s.spawn('V', 2000, 120); const it = s.extra[0]; let from = 0, last = 0, back = 0;
  for (let n = 0; n < 900 && !it.got; n++) { s.magnet = magnet; last = it.x; s.step(); if (from && it.x > last && last > s.x + 40) back++; if (it.caught) from ||= s.time; }
  console.log('จดหมาย แม่เหล็ก', magnet, 'ดูดนาน', (it.got - from).toFixed(2), 'วิ เลื่อนหนี', back); assert(it.got && !back && it.got - from < 0.5); }
// กระโดดข้ามคุกกี้ข้างหน้าได้ ถ้าไม่กระโดดต้องเก็บได้
for (const two of [false, true]) {
  const pass = [];
  for (let from = 20; from <= 400; from += 10) {
    const s = new Sim(); s.x = 1500; s.items = []; s.obstacles = []; s.mate = { id: 'ch37', x: s.x + 420, y: 0, vy: 0, grounded: true }; let n = 0, up = 0;
    while (n++ < 900 && s.mate && s.cookie === 'ch01') { const gap = s.mate.x - s.x; if (!up && gap <= from) { s.jump(); up = n; } if (two && n === up + 28) s.jump(); s.step(); }
    if (s.cookie === 'ch01') pass.push(from);
  }
  console.log(two ? 'กระโดดสองชั้น' : 'กระโดดชั้นเดียว', 'ข้ามได้เมื่อห่าง', pass[0] + '-' + pass.at(-1), pass.length); assert(two ? pass.length >= 10 : pass.length === 0);
}
{ const s = new Sim(); s.x = 1500; s.items = []; s.obstacles = []; s.mate = { id: 'ch37', x: s.x + 420, y: 0, vy: 0, grounded: true }; for (let n = 0; n < 900 && s.cookie === 'ch01'; n++) s.step(); assert.equal(s.cookie, 'ch37'); }
// จำนวนเยลลี่ที่เสก และเลือดตอนผลัดตัว
{ const s = new Sim('ch529'); s.riding; s.go('ride', 5); s.smash({ x: 900 }); assert.equal(s.extra.length, 10); for (let n = 0; n < 90; n++) { s.x = 0; s.step(); } assert(s.extra.every(i => !i.from && i.x > 1200 && i.y > 40 && i.y < 262)); }
for (const id of ['ch530']) { const s = new Sim('ch01'); s.items = []; s.obstacles = []; s.x = 1500; s.mateWait = Infinity; s.energy = s.maxEnergy / 2; s.swap(id); assert(Math.abs(s.energy - 0.6 * s.maxEnergy) < 1e-6); s.mate = null;
  let got = 0, made = new Set(); while (s.phase) { s.energy = 99; s.step(); if (s.y < -20) { s.y = 0; s.state = 'run'; } s.extra.forEach(i => made.add(i)); got += s.events.splice(0).filter(e => e.k).length; } console.log('พายุ เสก', made.size, 'เก็บได้โดยไม่กระโดด', got); assert(made.size > 100); }
// บัตรเชิญ พลุ และฝูงแกะ
for (const d of [...SHAPES, ...FINALE]) assert(d.length >= 21 && d.every(([a, b, k]) => Math.hypot(a, b) < 1.4 && ITEM[k]));
{ const s = new Sim('ch529'); s.x = 1500; s.take({ k: 'L', x: 1560, y: 30 }); assert.equal(s.extra.length, 24); assert(s.extra.every(i => i.k === 'u')); s.items = []; s.obstacles = []; s.mateWait = Infinity; let got = 0; for (let n = 0; n < 900; n++) { s.energy = 99; s.lambWait = 9; s.clock = 0; s.step(); got += s.events.splice(0).filter(e => e.k === 'u').length; } console.log('เยลลี่เด้ง วิ่งเฉย ๆ เก็บได้', got, 'จาก 24'); assert(got >= 18 && got <= 24); }
{ const s = new Sim('ch37'); s.x = 1500; s.items = []; s.obstacles = []; s.mateWait = Infinity; let kinds = new Set(), boom = 0, first = 0, coins = new Set();
  for (let n = 0; n < 3000 && !(boom && !s.phase); n++) { s.energy = 99; s.step(); if (s.y < -20) { s.y = s.vy = 0; s.state = 'run'; s.grounded = true; }
    if (s.phase && !first) first = s.time; for (const e of s.events.splice(0)) if (e.ev === 'boom') { boom++; kinds.add(e.dots); } s.extra.forEach(i => i.k !== 'V' && coins.add(i)); }
  console.log('ชีสเค้ก ปาร์ตี้แรกตอนวิ่งบนพื้นอย่างเดียว', first.toFixed(1), 'วิ พลุ', boom, 'ลูก', kinds.size, 'แบบ เหรียญ', coins.size); assert(kinds.size === 11 && coins.size > 350 && first > 5); }
{ let r = 99; const s = new Sim('ch529', () => (r = r * 48271 % 2147483647) / 2147483647); s.x = 1500; s.items = []; s.obstacles = []; s.mateWait = Infinity; let lambs = new Set(), wool = new Set(), ahead = 0, ride = 0, air = 0, herd = 0;
  for (let n = 0; n < 6000 && !(ride && !s.phase); n++) { s.energy = 99; s.step(); s.events.length = 0; if (s.y < -20) { s.y = s.vy = 0; s.state = 'run'; s.grounded = true; }
    if (s.phase === 'ride') { ride = ride || s.time; herd += s.extra.filter(i => i.k === 'u' && i.born === s.time).length; ahead = Math.max(ahead, s.herd.filter(a => a.gap > 150 && a.gap < 900).length); } s.extra.forEach(i => (i.k === 'L' ? lambs : wool).add(i)); for (const i of s.extra) if (i.k === 'L') { assert(i.y >= 30); if (i.y === 30) assert(!s.pitAt(i.x), 'แกะอยู่เหนือหลุม'); }
    air += s.herd.filter(a => a.y === 0 && s.pitAt(s.x + a.gap)).length; assert(s.herd.every(a => a.y >= 0 && a.y < 260)); }
  console.log('ปุยฝ้าย ขี่แกะครั้งแรก', ride.toFixed(1), 'วิ ลูกแกะ', lambs.size, 'แกะนำหน้า', ahead, 'เยลลี่', wool.size, 'แกะนำยืนเหนือหลุม', air, 'ก้าว เยลลี่จากฝูงตอนขี่', herd); assert(herd >= 20 && herd < 120); assert(ahead === 12 && wool.size >= 45 && [...lambs].some(i => i.vx) ); }
// ฟินาเล่สุ่มมา แต่ไม่เกินรอบที่ 3
for (const [luck, want] of [[() => 0.99, 3], [() => 0.1, 1]]) { const s = new Sim('ch37', luck); s.x = 1500; s.items = []; s.obstacles = []; s.mateWait = Infinity; let n = 0;
  while (!s.special && n < 9) { s.count = 18; do { s.energy = 99; s.step(); if (s.y < -20) { s.y = s.vy = 0; s.state = 'run'; s.grounded = true; } } while (s.phase); n++; } assert.equal(n, want); }
// รอบฟินาเล่: ปาร์ตี้ปกติ -> จดหมายพิเศษ -> พลุฟินาเล่ -> กลับมาปกติ
for (const d of [...GRAND, HUGE]) assert(d.filter(p => p[2] === 'b').length >= 3 && d.every(([a, b, k]) => Math.hypot(a, b) < 1.4 && ITEM[k]));
{ const s = new Sim('ch37', () => 0.1); s.x = 1500; s.items = []; s.obstacles = []; s.mateWait = Infinity; const log = [], made = { p: 0, g: 0 }, seen = new Set(); let t0 = 0, wait = 0, n = 0;
  while (n++ < 12000 && log.join() !== 'party,special,grand,normal') { s.energy = 99; if (n % 110 === 0) s.jump(); s.step(); if (s.y < -20) { s.y = s.vy = 0; s.state = 'run'; s.grounded = true; }
    const now = s.phase ? (s.grand ? 'grand' : 'party') : s.special ? 'special' : log.length ? 'normal' : ''; if (now && log.at(-1) !== now) { log.push(now); if (now === 'special') t0 = s.time; if (now === 'grand') wait = s.time - t0; }
    for (const i of s.extra) if (!seen.has(i) && s.phase) { seen.add(i); made[s.grand ? 'g' : 'p'] += ITEM[i.k].coins || 0; } }
  console.log('ฟินาเล่', log.join(' > '), 'เก็บครบใน', wait.toFixed(1), 'วิ เหรียญที่เสก ปกติ', made.p, 'ฟินาเล่', made.g); assert.equal(log.length, 4); assert(made.g > made.p * 1.3); }
const swap = new Sim(); assert.equal(swap.maxEnergy, 330); swap.energy = 165; swap.setCookie('ch530'); assert.equal(swap.energy, 207.5); swap.setCookie('ch01'); assert.equal(swap.energy, 165);
console.log('ผ่านทั้งหมด');
