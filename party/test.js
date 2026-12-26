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
  while (s.state === 'run' && s.time < 500) {
    if (keys && n % EVERY === 0) { const k = keys[n / EVERY]; s.slide(k === 'slide'); if (k === 'jump') s.jump(); }
    s.step(); s.events.length = 0; n++;
  }
  return s;
}

const keys = search(), s = play(keys), got = s.items.filter(i => i.got).length;
console.log({ state: s.state, time: +s.time.toFixed(1), energy: +s.energy.toFixed(1), hits: s.hits, score: s.score, coins: s.coins, items: `${got}/${s.items.length}`, parts: LEVEL.length / 12 });
console.log('ชน', s.obstacles.filter(o => o.hit && !o.smash).map(o => { const t = Math.floor(o.x / TILE); return Math.floor(t / 12) + ' ' + LEVEL.slice(t - t % 12, t - t % 12 + 12) + ' ช่อง ' + t % 12; }));
assert.equal(s.state, 'win'); assert.equal(s.hits, 0);

const idle = play();                                          // ไม่กดอะไรเลย ต้องแพ้
console.log('ไม่กดเลย', idle.state, Math.round(idle.x / LENGTH * 100) + '%');
assert.notEqual(idle.state, 'win'); assert(idle.x < LENGTH / 2);
const one = new Sim(); one.jump(); one.step(); let peak = 0; while (!one.grounded) { one.step(); peak = Math.max(peak, one.y); }
assert(Math.abs(peak - 160) < 3 && Math.abs(one.x - 300) < 12); // สูง 80 ยาว 150 หน่วย ตามตารางของเกม
if (process.argv[2]) require('fs').writeFileSync(process.argv[2], JSON.stringify(keys));   // เก็บปุ่มไว้เล่นซ้ำในเบราว์เซอร์

// ความสามารถ: วิ่งทั้งด่านด้วยปุ่มเดิมแบบพลังไม่หมดและไม่ตกหลุม ทุกช่วงต้องเกิดและจบเองได้
const PHASES = { ch37: ['party'], ch39: ['ride'], ch529: ['lit', 'change', 'ride', 'back'], ch530: ['fall', 'frozen', 'storm'] };
for (const id of Object.keys(COOKIES)) {
  const s = new Sim(id), seen = {}; let n = 0, old = ''; s.mateWait = Infinity;
  while (s.state === 'run' && s.time < 500) {
    if (n++ % EVERY === 0) { const k = keys[Math.floor(s.time / DT / EVERY)]; s.slide(k === 'slide'); if (k === 'jump') s.jump(); }
    s.energy = s.maxEnergy; s.step(); s.events.length = 0;
    assert(s.y > -30 || !s.bridge, 'ตกหลุมตอนขี่แกะ');
    if (s.y < -30) { s.y = 0; s.vy = 0; s.state = 'run'; s.grounded = true; s.x += 300; }
    if (s.phase !== old) { old = s.phase; seen[old || 'จบ'] = (seen[old || 'จบ'] || 0) + 1; }
  }
  assert.equal(s.state, 'win'); assert(Number.isFinite(s.score) && s.extra.length < 420);
  for (const p of PHASES[id] || []) assert(seen[p] > 0 && seen['จบ'] > 0, id + ' ' + p);
  console.log(id, s.score.toLocaleString('en'), JSON.stringify(seen));
}
// เก็บคุกกี้ข้างหน้า: ต้องเปลี่ยนตัวพร้อมใช้ความสามารถ และตัวเก่าต้องเกิดทั้งสองแบบ
const START = { ch37: 'party', ch39: 'ride', ch529: 'change', ch530: 'storm' }, count = { rest: 0, lead: 0 }, ids = {};
for (let seed = 1; seed < 17; seed++) {
  let r = seed * 7919; const s = new Sim('ch01', () => (r = r * 48271 % 2147483647) / 2147483647); let n = 0, swaps = 0;
  while (s.state === 'run' && s.time < 500) {
    if (n++ % EVERY === 0) { const k = keys[Math.floor(s.time / DT / EVERY)]; s.slide(k === 'slide'); if (k === 'jump') s.jump(); }
    s.energy = s.maxEnergy; const phase = s.phase; s.step();
    for (const e of s.events.splice(0)) if (e.ev === 'swap') { swaps++; ids[e.id] = (ids[e.id] || 0) + 1; count[s.rest ? 'rest' : 'lead']++; assert(!s.busy === false && (e.id === 'ch01' ? s.blast : s.phase === START[e.id]), e.id); }
    assert(s.y > -30 || !s.bridge, 'ตกหลุมตอนขี่แกะ');
    if (s.y < -30) { s.y = 0; s.vy = 0; s.state = 'run'; s.grounded = true; s.x += 300; }
  }
  assert.equal(s.state, 'win'); assert(swaps, 'ไม่ได้สลับเลย');   // ปุ่มชุดนี้กระโดดบ่อย จึงข้ามคุกกี้ไปหลายตัว
}
console.log('เก็บคุกกี้', JSON.stringify(ids), JSON.stringify(count)); assert(count.rest && count.lead && !ids.ch39 && ['ch37', 'ch529', 'ch530'].every(id => ids[id]));
{ const s = new Sim('ch39', () => 0); s.swap('ch37'); assert(s.rest && !s.mate, 'โซดาตัวเก่าต้องไม่วิ่งนำ'); }
// โซดาขี่คลื่น: กดค้างขึ้นจนสุด ปล่อยลงถึงพื้น ผ่านหลุมได้ และจบแล้วไม่ตกหลุมทันที
for (let at = 2; at < LEVEL.length - 60; at += 7) for (const held of [false, true]) {
  const s = new Sim('ch39'); s.mateWait = Infinity; s.obstacles = []; s.items = []; s.x = at * TILE; if ('0~'.includes(LEVEL[at])) continue;
  s.surf(); s.hold(held); let top = 0; while (s.flying) { s.step(); top = Math.max(top, s.y); assert(s.y >= 0 && s.state === 'run'); }
  assert.equal(top, held ? 290 : 0); assert(s.solid);
  if (held) { s.surf(); s.hold(false); for (let n = 0; n < 150; n++) s.step(); assert.equal(s.y, 0); }
}
// ระหว่างใช้ความสามารถต้องได้ยาพลังทุกความสูง และได้ตามสัดส่วนพลังเต็ม
for (const id of ['ch37', 'ch39', 'ch529', 'ch530']) for (const y of [20, 96, 168, 264, 300]) for (const k of ['M', 'N']) {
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
