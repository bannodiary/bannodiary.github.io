// หาวิธีเล่นที่ผ่านด่านได้จริง แล้วกดตามนั้นกับกติกาจริงอีกรอบ:  node test.js [ไฟล์เก็บปุ่ม]
const assert = require('assert');
const { Sim, SKILL, SHAPES, FINALE, GRAND, HUGE, ITEM, COOKIES, LEVEL, LENGTH, TILE, DT } = require('./sim.js');
const EVERY = 4, KEEP = 70;                                    // เลือกปุ่มทุก 1/30 วินาที เก็บทางเลือกที่ดีที่สุดไว้เท่านี้

// ผู้เล่นจำลอง: ใช้ของในด่านร่วมกัน จำเองว่าเก็บชิ้นไหนแล้ว จึงคัดลอกได้เร็ว
const level = new Sim(); level.mateWait = level.petNext = Infinity; level.revive = false;   // ด่านต้องผ่านได้เองโดยไม่พึ่งการช่วยชีวิต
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
      this.mine.add(it); this.score += d.score; this.energy = Math.min(this.maxEnergy, this.energy + (d.energy || 0));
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
      const c = Try.from(s); c.energy = c.maxEnergy; c.keys = { key, back: s.keys }; c.slide(key === 'slide'); if (key === 'jump') c.jump();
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
  const s = new Sim(); let n = 0; s.mateWait = s.petNext = Infinity; s.revive = false;
  while (s.state === 'run' && s.time < 1200) {
    if (keys && n % EVERY === 0) { const k = keys[n / EVERY]; s.slide(k === 'slide'); if (k === 'jump') s.jump(); }
    if (keys) s.energy = s.maxEnergy; s.step(); s.magnet = 0;   // ตรวจแค่ว่าหลบได้หมด พลังหมดแล้วเกมให้เล่นต่อได้
    s.events.length = 0; n++;   // ต้องผ่านได้โดยไม่พึ่งแม่เหล็ก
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
const PHASES = { ch33: ['aim', 'lance', 'bless'], ch37: ['party'], ch28: ['mad'], ch529: ['lit', 'change', 'ride', 'back'], ch530: ['fall', 'frozen', 'storm'] };
for (const id of Object.keys(COOKIES)) {
  const s = new Sim(id), seen = {}; let n = 0, old = '', low = 0; s.mateWait = Infinity;
  while (s.state === 'run' && s.time < 1200) {
    if (n++ % EVERY === 0) { const k = keys[Math.floor(s.time / DT / EVERY)]; s.slide(k === 'slide'); if (k === 'jump') s.jump(); }
    s.energy = s.maxEnergy; s.step(); s.events.length = 0;
    low = s.y < -30 && s.bridge ? (low || 0) + 1 : 0; assert(low < 2, 'ตกหลุมตอนขี่แกะ');
    if (s.y < -30) { s.y = 0; s.vy = 0; s.state = 'run'; s.grounded = true; s.x += 300; }
    if (s.phase !== old) { old = s.phase; seen[old || 'จบ'] = (seen[old || 'จบ'] || 0) + 1; }
  }
  assert.equal(s.state, 'win'); assert(Number.isFinite(s.score) && s.extra.length <= 520);
  for (const p of PHASES[id] || []) assert(seen[p] > 0 && seen['จบ'] > 0, id + ' ' + p);
  console.log(id, s.score.toLocaleString('en'), JSON.stringify(seen));
}
// เก็บคุกกี้ข้างหน้า: ต้องเปลี่ยนตัวพร้อมใช้ความสามารถ และตัวเก่าต้องเกิดทั้งสองแบบ
const START = { ch33: 'lance', ch37: 'party', ch28: 'mad', ch529: 'change', ch530: 'storm' }, count = { rest: 0, lead: 0 }, ids = {};
for (let seed = 1; seed < 17; seed++) {
  let r = seed * 7919; const s = new Sim('ch01', () => (r = r * 48271 % 2147483647) / 2147483647); let n = 0, swaps = 0, low = 0;
  while (s.state === 'run' && s.time < 1200) {
    if (n++ % EVERY === 0) { const k = keys[Math.floor(s.time / DT / EVERY)]; s.slide(k === 'slide'); if (k === 'jump') s.jump(); }
    s.energy = s.maxEnergy; const phase = s.phase; s.step();
    for (const e of s.events.splice(0)) if (e.ev === 'swap') { swaps++; ids[e.id] = (ids[e.id] || 0) + 1; count[s.pack.length ? 'lead' : 'rest']++; assert(!s.busy === false && (e.id === 'ch01' ? s.blast : s.phase === START[e.id]), e.id); }
    low = s.y < -30 && s.bridge ? (low || 0) + 1 : 0; assert(low < 2, 'ตกหลุมตอนขี่แกะ');
    if (s.y < -30) { s.y = 0; s.vy = 0; s.state = 'run'; s.grounded = true; s.x += 300; }
  }
  assert.equal(s.state, 'win'); assert(swaps, 'ไม่ได้สลับเลย');   // ปุ่มชุดนี้กระโดดบ่อย จึงข้ามคุกกี้ไปหลายตัว
}
console.log('เก็บคุกกี้', JSON.stringify(ids), JSON.stringify(count)); assert(count.rest && count.lead && ['ch33', 'ch28', 'ch37', 'ch529', 'ch530'].every(id => ids[id]));
// ฟินาเล่คุกกี้ผลัด: ออกครบทุกตัวไม่ซ้ำ แซงกันจริง เก็บได้ตัวเดียว ที่เหลือวิ่งออกจอแล้วเงียบจนกว่าจะสุ่มใหม่  ไม่เก็บเลยก็วิ่งหนีไปเอง
{ let done = 0, first = {}, passes = 0; const ways = {}; for (let k = 1; k <= 24; k++) { let r = k * 7919; const s = new Sim(['ch33', 'ch37', 'ch28', 'ch529', 'ch530', 'ch01'][k % 6], () => (r = r * 48271 % 2147483647) / 2147483647); s.x = 1500 + k * 3000; s.petWait = Infinity; s.obstacles = []; s.turns = 9; s.mateWait = 0; const id = s.cookie, flat = () => { if (s.phase !== 'sunk' && s.y < 0) { s.y = s.vy = 0; s.state = 'run'; s.grounded = true; } };
  while (!s.pack.length && s.time < 60) { s.energy = 300; s.count = 0; s.step(); flat(); } const ids = s.pack.map(m => m.id), way = s.pack[0].way; ways[way] = (ways[way] || 0) + 1; assert(s.pack.every(m => m.way === way && m.x > s.x === s.pack[0].x > s.x)); assert.equal(new Set(ids).size, id === 'ch01' ? 5 : 4); assert(!ids.includes(id) && !ids.includes('ch01')); assert.equal(s.mate, null);
  let order = '', from = s.time; while (s.cookie === id && s.pack.some(m => !m.gone) && s.time < from + 60) { s.energy = 300; s.count = 0; s.step(); flat(); const now = [...s.pack].sort((a, b) => a.x - b.x).map(m => m.i).join(''); if (now !== order) { order = now; passes++; } }
  assert(way !== 'tease' || s.cookie === id); if (s.cookie !== id) { done++; first[s.cookie] = (first[s.cookie] || 0) + 1; assert(ids.includes(s.cookie) && s.pack.every(m => m.gone && m.id !== s.cookie) && s.rest); } const now = s.cookie, t = s.time;
  while (s.time < t + 28) { s.energy = 300; s.step(); flat(); assert.equal(s.cookie, now); assert(!s.mate); if (s.time > t + 4) assert(!s.pack.length); } }
  const s = new Sim('ch33'); s.x = 1500; s.obstacles = []; s.turns = 9; s.mateWait = 0; s.step(); s.setCookie('ch37'); console.log('ฟินาเล่คุกกี้ผลัด เก็บได้', done, 'จาก 24', JSON.stringify(ways), JSON.stringify(first), 'สลับที่เฉลี่ย', Math.round(passes / 24)); assert(ways.front && ways.behind && ways.tease && done >= 24 - ways.tease - 5 && Object.keys(first).length >= 4 && passes > (24 - ways.tease) * 8); }
// ราชินีน้ำแข็ง: เกจนับตามครั้งที่ปล่อยดาวหิมะ ครบ 6 จึงพายุ  ของที่เข้าจอช่วงแช่แข็งและช่วงพายุแตกเป็นกองหิมะ ไม่โดนชน
{ const s = new Sim('ch530'); s.mateWait = Infinity; s.x = 1500; s.items = []; let casts = 0, storms = 0, ices = 0, inStorm = 0, was = ''; const flat = () => { if (s.y < 0) { s.y = s.vy = 0; s.state = 'run'; s.grounded = true; s.phase === 'sunk' && (s.phase = ''); } };
  while (storms < 3 && s.time < 120) { s.energy = 300; s.step(); flat(); if (s.phase === 'frozen' && was !== 'frozen') { casts++; assert.equal(s.count, casts); } if (s.phase === 'storm' && was !== 'storm') { assert.equal(casts, 6); casts = 0; storms++; } was = s.phase; for (const e of s.events.splice(0)) if (e.ev === 'shatter') { ices++; inStorm += s.phase === 'storm'; assert(s.extra.filter(i => i.born === s.time).length >= 5); } }
  console.log('ราชินีน้ำแข็ง พายุ', storms, 'แตก', ices, 'ระหว่างพายุ', inStorm); assert(storms === 3 && ices > 20 && inStorm > 5); }
// เพ็ทคู่คุกกี้: แมวชีสออกไปวางเหรียญถี่ขึ้นและคาบจดหมายมาให้  เกล็ดหิมะปิดหลุมราว 75% ออกมาดูดแล้วคายดวงใหญ่  สโนว์บอลทุก 8 วินาที และโปรยหิมะตอนสกิลใหญ่
{ const { SNOW, FLAKE, PETS } = require('./sim.js'); for (const [list, gap] of [[SNOW, 55], [FLAKE, 47]]) list.forEach((a, i) => list.forEach((b, j) => assert(i <= j || Math.hypot(a[0] - b[0], a[1] - b[1]) > gap)));
  const make = id => { let r = 31; const s = new Sim(id, () => (r = r * 48271 % 2147483647) / 2147483647); s.mateWait = s.petNext = Infinity; s.x = 1500; return s; }, run = s => { s.energy = 300; s.obstacles = []; s.step(); }, dry = s => { if (s.sunk || s.flying) { s.phase = ''; s.y = s.vy = 0; s.grounded = true; } };
  const c = make('ch37'), at = []; let cards = 0; while (c.pets[0].paws < 25 || at.length < 3) { run(c); dry(c); if (c.pets[0].party) at.length = 0; cards += c.events.filter(i => i.k === 'V' && i.sent).length; for (const e of c.events.splice(0)) if (e === 'meow') at.push(c.time); } assert(Math.abs(at.at(-1) - at.at(-2) - PETS.cat.least) < 0.1 && cards >= 3); c.setCookie('ch28'); assert.equal(c.pets.length, 0); c.setCookie('ch37'); assert(c.pets[0].k === 'cat' && c.pets[0].gap === PETS.cat.first);
  const z = make('ch37'); z.special = true; z.pets[0].fete = 99; let big = 0; while (z.time < 5) { run(z); dry(z); z.clock = -9; big += z.events.splice(0).filter(i => i.k === 'Z' && i.sent).length; } assert.equal(z.count, 3); assert.equal(big, PETS.cat.cards);
  const pass = luck => { const keep = PETS.ice.luck, s = make('ch530'); PETS.ice.luck = luck; let pits = 0, iced = 0, sunk = 0; while (s.x < LENGTH - 6000) { run(s); const i = Math.floor(s.x / TILE); if (!s.flying && !s.sunk && Math.floor(s.px / TILE) !== i && '0~'.includes(s.tileAt(s.x)) && !'0~'.includes(s.tileAt(s.px))) { pits++; iced += s.ice.has(i); } for (const e of s.events.splice(0)) if (e === 'sunk') sunk++; } PETS.ice.luck = keep; return [pits, iced, sunk]; }, [pits, iced, sunk] = pass(PETS.ice.luck), [, , bare] = pass(0), [, , sure] = pass(1);
  const f = make('ch530'); let sucks = 0, spits = 0; while (f.time < 90) { run(f); dry(f); for (const e of f.events.splice(0)) { if (e === 'suck') sucks++; if (e === 'spit') { spits++; const own = f.extra.filter(i => i.born === f.time && 'qm'.includes(i.k)); assert(own.length >= FLAKE.length && own.filter(i => i.k === 'm').length === 1 && own.every(i => i.ty > 25 && i.ty < 440)); } } } assert(sucks >= 3 && spits >= sucks - 1); f.magnet = 1; f.step(); assert.equal(f.sucker, f.pets[0]);
  const p = make('ch529'), drop = [], kinds = {}; let flakes = 0; while (p.time < 100) { run(p); dry(p); p.count = p.clock = p.lambWait = 0; for (const e of p.events.splice(0)) if (e === 'potion') drop.push(p.time); for (const i of p.extra) if (i.k === 'e' && i.born === p.time) kinds[i.gift || 'พลัง'] = (kinds[i.gift || 'พลัง'] || 0) + 1; flakes += p.extra.filter(i => i.k === 'q' && i.born === p.time).length; }
  assert(Math.abs(drop[1] - drop[0] - 8) < 0.1 && kinds['พลัง'] >= 2 && Object.keys(kinds).length >= 3); const had = p.energy = 100; p.take({ k: 'e', x: 0, y: 0 }); assert.equal(p.energy, had + 15); p.take({ k: 'e', gift: 'E', x: 0, y: 0 }); assert(p.giant > 3 && p.energy === had + 15);
  const w = make('ch529'); w.count = 5; let rain = 0, lured = 0; while (w.time < 9) { run(w); dry(w); if (w.magnet && w.sucker === w.pets[0]) lured += DT; const q = w.pets[0].big; if (q && q.t > 3.6) rain += w.extra.filter(i => i.k === 'q' && i.born === w.time).length; }
  console.log('เพ็ท จดหมาย', cards, big, 'สะพานน้ำแข็ง', iced, 'จาก', pits, 'ตก', sunk, 'ไม่มีเพ็ทตก', bare, 'ปิดทุกหลุมตก', sure, 'ดูด', sucks, 'คาย', spits, 'ขวด', JSON.stringify(kinds), 'สโนว์บอลดูด', lured.toFixed(1), 'โปรย', rain);
  assert(iced / pits > 0.6 && iced / pits < 0.9 && sunk < bare * 0.8 && sure <= 1 && lured > 2.8 && rain > 40); }
// เพื่อนเพ็ท: โผล่มาเองหนึ่งตัว หรือตามมาสองตัวไม่ซ้ำ แล้วกลับไปเอง  เพ็ทหลักไม่เปลี่ยน  ไม่มีโล่ ไม่มีจดหมายให้คุกกี้อื่น  จรวดเพื่อนทุบพื้นแล้วพาขี่สั้นกว่าของเชอร์รี่
{ const { PETS } = require('./sim.js'); const got = {}; let solo = 0, duo = 0, home = 0, slam = 0, rode = [], cards = 0; for (const id of ['ch01', 'ch33', 'ch28', 'ch37', 'ch529', 'ch530']) for (let k = 1; k < 9; k++) { let r = k * 7919; const s = new Sim(id, () => (r = r * 48271 % 2147483647) / 2147483647); s.loop = true; s.mateWait = Infinity; s.x = 1500 + k * 9000; s.petNext = 0.5; s.petAge = -99;
  const own = s.pets[0]?.k; let up = 0, came = false; while (s.time < 34) { s.energy = 300; s.obstacles = []; if (s.y === 0 && s.pitAt(s.x + 60) && !s.strike) s.jump(); s.step(); const f = s.pets.filter(p => p.friend); if (f.length && !came) { came = true; f.length > 1 ? duo++ : solo++; for (const p of f) got[p.k] = 1; }
    if (came && !f.length) { home++; came = false; s.petNext = Infinity; } assert(new Set(s.pets.map(p => p.k)).size === s.pets.length && !s.pets.some(p => p.k === PETS.mine[id]) && s.pets.find(p => !p.friend)?.k === own && !s.extra.some(i => i.k === 'T'));
    if (id !== 'ch37') cards += s.extra.filter(i => 'VZ'.includes(i.k)).length; if (s.phase === 'rocket' && !up) up = s.x; for (const e of s.events.splice(0)) { if (e.ev === 'crack') slam++; if (e === 'rescued' && up) { if (s.short) rode.push(s.x - up); up = 0; } } } }
  console.log('เพื่อนเพ็ท มาเดี่ยว', solo, 'มาคู่', duo, 'กลับครบ', home, Object.keys(got).join(' '), 'ทุบพื้น', slam, 'ขี่', rode.map(Math.round).join(' ')); assert(solo > 6 && duo > 6 && home >= 40 && Object.keys(got).length === 5 && !cards && rode.every(d => d < 5600)); }
// เพื่อนเพ็ทมีสองแบบ: โบนัสสกิลใหญ่ทำครั้งเดียวแล้วกลับทันที  สกิลเล็กทำได้หลายครั้งจนครบเวลา ไม่มีสกิลใหญ่
{ const { PETS } = require('./sim.js'), out = {}; let grand = 0, all = 0; for (let k = 1; k < 200; k++) { let r = k * 7919; const s = new Sim('ch01', () => (r = r * 48271 % 2147483647) / 2147483647); s.join(1); all++; grand += s.pets[0].grand; } assert(grand / all > 0.2 && grand / all < 0.4);
  for (const kind of PETS.kinds) for (const big of [true, false]) { let r = 77; const s = new Sim('ch01', () => (r = r * 48271 % 2147483647) / 2147483647); s.mateWait = s.petNext = Infinity; s.x = 1500; s.join(1); const p = s.pets[0]; p.k = kind; p.grand = big; p.clock = 99; const n = {}; let done = 0, busyEnd = 0, gone = 0;
    while (s.time < 45 && !gone) { s.energy = 300; if (kind !== 'rocket') s.obstacles = []; else if (big) s.obstacles = []; if (big && kind === 'rocket') s.blast = s.giant = s.safe = s.magnet = 0; else if (s.pitAt(s.x + 60) || s.y < 0) { s.y = Math.max(0, s.y); s.safe = 1; } s.step(); for (const e of s.events.splice(0)) { const id = typeof e === 'string' ? e : e.ev || e.k; n[id] = (n[id] || 0) + 1; if (id === 'bonusSkill') done = s.time; } if (p.trip || p.potion || p.big || p.party || s.sucker === p || s.strike || s.sunk || s.flying) busyEnd = s.time; if (!s.pets.includes(p)) gone = s.time; }
    out[kind + (big ? '+' : '')] = gone.toFixed(1); assert(gone, kind + big); if (big) assert(n.bonusSkill === 1 && gone - busyEnd < 1.3, kind + ' ' + gone + ' ' + busyEnd); else assert(!n.bonusSkill && !n.spit && !n.crack && !n.fete && gone > 17, kind); if (!big && kind === 'cat') assert(n.meow >= 4); if (!big && kind === 'globe') assert(n.potion >= 2); if (big && kind === 'rocket') assert(n.crack === 1); if (big && kind === 'ice') assert(n.spit === 1); }
  console.log('สกิลเพื่อนเพ็ท โบนัส', grand, 'จาก', all, 'กลับวินาทีที่', JSON.stringify(out)); }
// เปลี่ยนคุกกี้: เพื่อนเพ็ทอยู่ต่อด้วยเวลาเดิม  ซ้ำกับเพ็ทหลักตัวใหม่ก็สลับหลักกับรอง จำนวนเพ็ทไม่หายไม่ซ้ำ
{ const { PETS } = require('./sim.js'), main = id => PETS.own[id] || PETS.mine[id], ids = ['ch33', 'ch28', 'ch37', 'ch529', 'ch530']; let kept = 0, traded = 0; for (const a of ids) for (const b of ids) if (a !== b) for (const mode of ['ซ้ำ', 'ไม่ซ้ำ', 'กำลังไปตาม']) {
  let r = 99; const s = new Sim(a, () => (r = r * 48271 % 2147483647) / 2147483647); s.mateWait = Infinity; s.x = 1500; while (s.time < 2) { s.obstacles = []; s.step(); } s.y = 0; const all = () => [main(s.cookie), ...s.pets.filter(p => p.friend).map(p => p.k)];
  if (mode === 'กำลังไปตาม') { s.call = { t: 0.5 }; s.setCookie(b); assert(s.pets.filter(p => p.friend).length === 2 && !s.call); assert(new Set(all()).size === 3); continue; }
  const pick = PETS.kinds.filter(k => k !== main(a) && (k === main(b)) === (mode === 'ซ้ำ')); s.join(1); const f = s.pets.find(p => p.friend); f.k = pick[0]; const until = f.until; s.setCookie(b); const now = s.pets.filter(p => p.friend);
  assert(now.length === 1 && now[0].until === until && now[0].slot === f.slot && now[0].k === (mode === 'ซ้ำ' ? main(a) : pick[0]) && new Set(all()).size === 2 && s.pets.filter(p => !p.friend).every(p => p.until === Infinity)); mode === 'ซ้ำ' ? traded++ : kept++;
  while (s.pets.some(p => p.friend) && s.time < 60) { s.energy = 300; s.obstacles = []; s.petNext = Infinity; s.step(); if (s.state !== 'run') { s.state = 'run'; s.y = s.vy = 0; } } assert(!s.pets.some(p => p.friend)); }
  console.log('เปลี่ยนคุกกี้ เพื่อนอยู่ต่อ', kept, 'สลับหลักรอง', traded); assert(kept === 20 && traded === 20); }
// เกล็ดหิมะของเพ็ทดูดไม่ได้ทั้งแม่เหล็กและบนจรวด แต่วิ่งชนเก็บได้  เยลลี่อื่นยังถูกดูด
for (const way of ['magnet', 'fly']) { const s = new Sim('ch01'); s.mateWait = s.petNext = Infinity; s.x = 1500; s.obstacles = []; s.items = []; if (way === 'fly') { s.flyTo = 9e4; s.lift = s.time; s.go('rocket', 0); } const high = way === 'fly' ? 230 : 420; s.spawn('q', s.x + 420, high); s.spawn('x', s.x + 420, high); const [q, c] = s.extra; while (s.time < 0.35) { s.energy = 100; if (way === 'magnet') s.magnet = 2; else s.y = s.vy = 0; s.step(); } assert(q.x === q.tx && q.y === high && !q.got, way); assert(c.got || c.x !== c.tx, way + ' ' + c.x); }
{ const s = new Sim('ch01'); s.mateWait = s.petNext = Infinity; s.x = 1500; s.obstacles = []; s.items = []; s.spawn('q', s.x + 300, 60); const q = s.extra[0]; while (s.time < 1) s.step(); assert(q.got); }
// วนด่าน: ความเร็วเท่าท้ายรอบแรกไปตลอด  กระโดดยังได้ระยะและความสูงเท่าเดิม
{ const s = new Sim('ch01'), at = f => (s.x = LENGTH * f, s.pace), top = at(0.999); assert(at(0) < top && [1.0001, 1.25, 1.9, 2.1, 5.5].every(f => at(f) === top)); s.x = LENGTH + 1500; s.obstacles = []; s.items = []; const x = s.x; let peak = 0; s.jump(); s.step(); while (!s.grounded) { s.step(); peak = Math.max(peak, s.y); } assert(Math.abs(peak - 160) < 4 && Math.abs(s.x - x - 300) < 16); }
// จรวดดอกไม้ไฟพุ่งไประเบิดสิ่งกีดขวาง: ทั้งตอนมาช่วยคุกกี้อื่นและอยู่กับเชอร์รี่ ระเบิดตรงสิ่งกีดขวางเสมอ
for (const id of ['ch37', 'ch28']) { let r = 7, n = 0, broke = 0; const s = new Sim(id, () => (r = r * 48271 % 2147483647) / 2147483647); s.mateWait = s.petNext = Infinity; s.x = 1500; if (id === 'ch37') { s.join(1); Object.assign(s.pets.at(-1), { k: 'rocket', grand: false, until: 60 }); }
  while (s.time < 34) { s.energy = 300; s.safe = 1; if (id === 'ch28') s.beat = 9; s.step(); if (s.sunk || s.flying) { s.phase = ''; s.y = s.vy = 0; s.grounded = true; } for (const e of s.events.splice(0)) if (e.ev === 'petBoom') { n++; broke += e.at.length; assert(e.at.some(([x]) => Math.abs(x - e.x) < 1) && e.x - s.x > 200, 'ระเบิดไม่ตรง'); } }
  console.log('จรวดระเบิดแดง', id, n, 'ครั้ง ทำลาย', broke, 'ชิ้น'); assert(n >= 3 && broke >= n); }
// แมวคาบจดหมายอยู่แล้วได้แม่เหล็ก: ส่งจดหมายให้ครบก่อน แรงดูดตามตัวแมว แล้วค่อยไปยืนกลางจอ
{ const s = new Sim('ch37', () => 0.5); s.mateWait = s.petNext = Infinity; s.x = 1500; const p = s.pets[0]; p.party = { t: 0, n: 0, dx: -118, y: 120 }; let sent = 0, at = null; while (p.party) { s.energy = 300; s.obstacles = []; s.clock = 0; s.y = s.vy = 0; s.grounded = true; if (p.party.t > 2) s.magnet = 2; s.step(); sent += s.events.splice(0).filter(i => i.k === 'V' && i.sent).length; if (p.party) { if (s.magnet) assert(Math.abs(s.hook.x - s.x - p.party.dx) < 1 && s.hook.y === p.party.y); if (sent < 3 && p.party.t > 3.45) assert(Math.abs(p.party.dx - 72) < 12); at = [p.party.dx, p.party.y]; } }
  assert.equal(sent, 3); assert(Math.hypot(at[0] - 360, at[1] - 245) < 12, at.join()); assert(Math.hypot(s.hook.x - s.x - 360, s.hook.y - 245) < 1); }
// ชีสเค้กตกหลุมระหว่างปาร์ตี้: พลุยังยิงต่อบนจรวดจนครบเวลา พลุแตกข้างหน้าเสมอ ทั้งปาร์ตี้ปกติและฟินาเล่
for (const grand of [false, true]) { let r = 5; const s = new Sim('ch37', () => (r = r * 48271 % 2147483647) / 2147483647); s.mateWait = s.petNext = Infinity; s.x = 1500; s.obstacles = []; s.items = []; s.grand = grand; const time = grand ? SKILL.ch37.grand : SKILL.ch37.party; s.go('party', time); s.beat = s.fired = 0; s.first = 1; while (s.timer > time - 1) { s.energy = 300; s.step(); } s.y = 0; s.sink(); let shots = 0, pops = 0, near = 1e9, end = 0; s.events.length = 0; const from = s.time;
  while (s.sunk || s.flying) { s.energy = 300; s.magnet = 0; s.step(); if (!s.partying && !end) end = s.time - from; for (const e of s.events.splice(0)) { if (e.ev === 'rocket') shots++; if (e.ev === 'boom') { pops++; near = Math.min(near, e.x - s.x); } } }
  console.log('พลุบนจรวด', grand ? 'ฟินาเล่' : 'ปกติ', 'ยิง', shots, 'แตก', pops, 'ใกล้สุด', Math.round(near), 'จบใน', end.toFixed(1), s.phase || 'ว่าง'); assert(shots >= 5 && pops >= 5 && near > 180); assert(end ? Math.abs(end - time + 1) < 0.1 && s.phase === '' : s.phase === 'party'); }
// ด่านบอสคุกกี้ผู้กล้าหาญ: เข้าหลังเก็บขวดเปลี่ยนด่านเท่านั้น ชนะได้ขวดใหญ่ แพ้บอสหนี แล้วด่านถัดไปต่อจากเดิมทุกช่อง
{ const { BRAVE, sceneAt } = require('./sim.js'), P = 12 * TILE, edge = 8 * P;
  const make = (id, x = edge - 3000) => { let r = 5; const s = new Sim(id, () => (r = r * 48271 % 2147483647) / 2147483647); s.brave = s.loop = true; s.mateWait = s.petNext = Infinity; s.x = x; s.seen = Math.floor((x + s.view + 500) / P); s.quiet = 9; return s; };
  const base = new Sim(), same = (s, from) => { for (let x = from + 60; x < from + 40000; x += TILE) assert.equal(s.tileAt(x), base.tileAt(s.home(x))); const at = Math.max(from, s.x) + 300, o = s.obstacles.filter(o => o.x > at), b = new Sim().obstacles.filter(o => o.x > s.home(at)); assert.deepEqual(o.slice(0, 50).map(i => Math.round(s.home(i.x))), b.slice(0, 50).map(i => Math.round(i.x))); for (const l of [s.items.filter(i => !i.got), s.obstacles]) for (let i = 1; i < l.length; i++) assert(l[i].x >= l[i - 1].x); };
  const go = (s, bottle, until) => { const seen = {}, friends = new Set(); let had = 0; while (!until(s) && s.time < 120) { s.energy = 200; s.y = Math.max(0, s.y); s.obstacles = s.obstacles.filter(o => s.arena && s.arena.rest ? true : o.x > s.x + 40); if (!s.arena) { for (const i of s.items) if (i.k === 'N' && i.x > s.x && i.x < edge && !i.got) { if (!bottle) i.got = 1; else if (i.x - s.x < 60) s.take(i); } } s.step(); for (const m of s.allies) friends.add(m.id); for (const e of s.events.splice(0)) { const k = e.gift || e.ev || e; if (typeof k === 'string') seen[k] ??= s.time; if (e === 'bossDown') s.blast = 1.2; if (e.gift === 'N') had++; } } return { seen, friends, had }; };
  const w = make('ch37'), a = go(w, true, s => s.arena && s.arena.to < Infinity && s.x > s.arena.to + 200 && !s.prize); assert(a.seen.boss && a.seen.bossDown && a.had === 1 && a.friends.size >= 2 && !a.friends.has('ch37')); assert(w.arena.from >= edge && w.arena.from < edge + 1200 && sceneAt(edge - 1) !== sceneAt(edge) && w.sceneAt(w.arena.from + 100) === 0 && w.sceneAt(w.arena.to + 10) === sceneAt(edge)); same(w, w.arena.to);
  { const u = make('ch37'); u.quiet = 0; u.rand = () => 0.99; const e = go(u, true, s => s.arena || s.x > edge + 6000); assert(!e.seen.boss && !u.arena && !u.past && u.quiet === 1); }      // ได้ขวดแต่สุ่มไม่เจอบอส: เหมือนกัน
  const keep = BRAVE.hp; BRAVE.hp = 9999; const f = make('ch33'), c = go(f, true, s => s.arena && s.arena.to < Infinity && s.x > s.arena.to); BRAVE.hp = keep; assert(c.seen.bossGone && !c.had && Math.abs(c.seen.bossGone - c.seen.boss - BRAVE.stay) < 0.2); same(f, f.arena.to); const to = f.arena.to, cutAt = f.arena.from; while (f.arena) { f.energy = 200; f.obstacles = f.obstacles.filter(o => o.x > f.x + 200); f.step(); } assert(Math.abs(f.mile - (f.x - f.past)) < 1e-6 && f.past === to - cutAt);
  // ในด่านบอส: ไม่มีเยลลี่ปูทาง ของที่เสกพุ่งใส่บอสหมด (ได้คะแนนและเหรียญ) ไม้เท้าต่ำกระโดดพ้น ไม้เท้าสูงสไลด์พ้น ยืนเฉย ๆ โดน ใช้สกิลอยู่ตีกลับ
  const ring = id => { const s = make(id); go(s, true, s => s.foe && s.foe.mood === 'fight'); s.foe.wait = s.foe.call = Infinity; s.extra = []; s.tosses = []; s.allies = []; s.canes = []; s.obstacles = []; s.safe = 0; return s; };
  const r = ring('ch28'); assert(r.items.filter(i => i.x > r.arena.from && !i.got).every(i => i.k === '$')); r.clock = -99; r.queue = []; r.beat = 99; const coins = r.coins, hp = r.foe.hp; for (let i = 0; i < 30; i++) r.spawn('P', r.x + 200 + i * 20, 200, { x: r.x + 400, y: 200, t: 0.3 }); r.spawn('M', r.x + 5000, 60); for (let i = 0; i < 150; i++) { r.energy = 200; r.beat = 99; r.step(); } assert(!r.extra.some(i => i.k === 'P') && r.extra.some(i => i.k === 'M') && r.coins >= coins + 300 && r.foe.hp < hp);
  const cane = (y, act, party, big, v = 620) => { const s = ring('ch530'); s.clock = -99; if (party) s.giant = 9; s.items = []; s.pets = []; s.canes = [{ v, kind: big ? 'big' : y > 80 ? 'high' : 'low', x: s.x + 500, px: 0, y, from: y, born: s.time }]; const h = s.hits; let back = 0; for (let i = 0; i < 160; i++) { s.energy = 200; const c = s.canes[0]; if (act === 'jump' && c && c.x - s.x < 130 * v / 620 && s.grounded) s.jump(); s.slide(act === 'slide'); s.step(); back += s.tosses.some(b => b.kind === 'cane'); } return [s.hits - h, back > 0]; };
  assert.deepEqual([cane(34), cane(34, 'jump'), cane(104), cane(104, 'slide'), cane(34, 'slide'), cane(34, '', true), cane(52, 'jump', false, true), cane(52, 'slide', false, true)], [[1, false], [0, false], [1, false], [0, false], [1, false], [0, true], [0, false], [1, false]]);
  assert.deepEqual([cane(34, 'jump', false, false, 770), cane(104, 'slide', false, false, 770), cane(52, 'jump', false, true, 770)], [[0, false], [0, false], [0, false]], 'ไม้เท้าเร็วสุดต้องหลบได้');
  // ฉากหลังตอนเปลี่ยนฉาก: ต้องเริ่มเฟดจาก 0 ไปจน 1 ไม่กระโดด แม้ผ่านด่านบอสหรือด่านตัวหนังสือมาแล้ว
  { let faded = 0; for (const seed of [1, 2, 4]) { let r = seed * 7919, was = null, fought = 0; const s = new Sim('ch33', () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); s.brave = s.loop = s.bonus = s.auto = true;
    while (s.time < 230 && s.state === 'run') { s.energy = 200; s.safe = 1; s.step(); s.events.length = 0; if (s.y < 0) { s.y = s.vy = 0; s.grounded = true; } if (s.foe && s.foe.mood === 'fight' && (fought += DT) > 4) { s.strikeFoe(99999, 'bomb'); fought = 0; }
      const f = s.fade(s.x), on = f.now !== f.old; if (on && !was) { faded++; assert(f.t < 0.06, 'เฟดเริ่มกลางคัน ' + s.time); } else if (on) assert(f.now === was.now && Math.abs(f.t - was.t) < 0.06, 'เฟดกระโดด ' + s.time); else if (was) assert(was.t > 0.94, 'เฟดจบก่อน ' + s.time); was = on ? f : null; } } assert(faded > 15); console.log('เปลี่ยนฉากเฟดเรียบ', faded, 'ครั้ง'); }
  { const s = ring('ch33'); s.clock = s.glow = -99; s.glow = 99; s.energy = 60; s.strikeFoe(999, 'bomb'); let n = 0, got = 0; for (let i = 0; i < 300; i++) { s.step(); for (const e of s.events.splice(0)) { if (e.ev === 'bossLife') n++; if (e.gift === 'N') got++; } } assert(n === BRAVE.lives && got === 1 && s.energy > 60 + BRAVE.life * n + 25 && !s.flow); }
  // ตัวใหญ่วิ่งมาท้า: ออกมาตอนไม่มีเพื่อน ชนแล้วเข้าด่านบอสทันที กระโดดข้ามแล้วไม่สู้ จบแล้วแผนที่ต่อจากจุดที่ตัดออกไป
  { const { RIVAL } = require('./sim.js'); for (const leap of ['', 'one', 'early', 'two']) for (const at of [2000, 30000, 61000]) { const s = make('ch28', at); s.items = s.items.filter(i => i.k !== 'N'); s.seen = 1e9; s.clock = -99; s.rivalWait = 0.1; s.petNext = s.mateWait = Infinity; let hit = 0, came = 0, t0 = s.time, tried = 0;
    while (s.time < t0 + 30 && !s.foe && !(came && !s.rival)) { s.energy = 200; s.beat = 9; s.obstacles = s.obstacles.filter(o => o.x > s.x + 900); if (s.y < 0) { s.y = s.vy = 0; s.grounded = true; } s.count = 0; s.petWait = 99; const v = s.rival, gap = v ? v.x - s.x : 1e9; if (v) { came = 1; assert(s.quietTime && !s.mate); if (leap && !tried && s.grounded && gap > 0 && gap < (leap === 'early' ? 420 : 190)) { s.jump(); tried = 1; } else if (leap && leap !== 'one' && s.jumps === 1 && s.airTime > 0.1) s.jump(); } s.step(); for (const e of s.events.splice(0)) if (e.ev === 'clash') hit = s.time; }
    assert(came); if (leap === 'two') { assert(!hit && !s.foe && s.rivalWait > RIVAL.again - 1, 'หลบไม่พ้น ' + at); continue; }
    assert(hit && s.foe && s.foe.dash, 'ไม่เข้าด่าน ' + leap + at); { const h = s.hits, t = s.time; let ahead = 0; while (s.foe.mood === 'enter' && s.time < t + 9) { s.energy = 200; s.safe = 1; if (s.y < 0) { s.y = s.vy = 0; s.grounded = true; } s.step(); ahead = Math.max(ahead, s.foe.x - s.x); } assert(s.foe.mood === 'fight' && s.time - t < 3.2 && ahead > 480 && s.foe.back === 1 && s.hits === h, 'วิ่งไปตั้งหลักไม่สำเร็จ ' + at); } s.strikeFoe(999, 'bomb'); const r = s.arena, cut = r.from; for (let x = r.to; x < r.to + 9000; x += TILE) assert.equal(s.tileAt(x + 60), base.tileAt(x + 60 - r.to + cut)); assert(!s.pitAt(r.to + 60)); for (const l of [s.items.filter(i => !i.got), s.obstacles]) for (let i = 1; i < l.length; i++) assert(l[i].x >= l[i - 1].x);
    for (let i = 0; i < 3600 && s.arena; i++) { s.energy = 200; s.step(); } assert(!s.arena && !s.rival && s.rivalWait > RIVAL.again - 25); } }
  // หลุมที่จรวดทุบในด่านบอส: กว้าง 2 ช่อง กระโดดชั้นเดียวพ้น ไม่กระโดดก็ตก และไม่มีท่าบอสมาซ้อน
  { const tries = [], pit = lead => { const s = ring('ch28'); s.petWait = 0; s.petAge = 41; s.strikeWait = 0; s.missed = false; let edgeX = 0, wide = 0, fell = false; for (let i = 0; i < 900 && !(edgeX && s.x > edgeX + wide * TILE + 80); i++) { s.energy = 200; s.clock = -99; s.safe = 0; s.step(); if (s.strike && s.strike.done && !edgeX) { edgeX = s.strike.i * TILE; wide = s.holes.size; assert(!s.canes.length && !s.foe.wind); } if (edgeX && lead !== null && s.grounded && !s.jumps && s.x < edgeX && s.x + lead >= edgeX) s.jump(); if (s.sunk) { fell = true; break; } } assert.equal(wide, BRAVE.hole); return fell; };
    assert(pit(null)); for (let d = 0; d <= 80; d += 5) if (!pit(d)) tries.push(d); console.log('หลุมในด่านบอส กระโดดชั้นเดียวพ้นเมื่อกดก่อนขอบ', tries[0], '-', tries.at(-1), 'px'); assert(tries.length >= 9); }
  // ท่าใหม่: หลุม 1-3 ช่องกระโดดพ้นทุกขนาด ของหล่นจากฟ้าห่างพอหลบ ขโมยคะแนนเก็บคืนได้ครบ ดื่มเลือดแล้วโดนตีหยุด
  { const seen = {}; for (let k = 1; k <= 30; k++) { let q = k * 7919; const s = ring('ch530'); s.rand = () => (q = q * 48271 % 2147483647) / 2147483647; s.items = []; s.pets = []; s.foe.tier = 3; s.foe.lv = 7; s.foe.move = 'pound'; s.foe.wind = 0.1; s.holes.clear(); let n = 0, h = s.hits; for (let i = 0; i < 420; i++) { s.energy = 200; s.clock = -99; if (s.holes.size && !n) n = s.holes.size; const at = n && Math.min(...s.holes.keys()) * TILE; if (n && s.grounded && at > s.x && at - s.x < 40) s.jump(); if (n === 3 && s.jumps === 1 && s.vy < 0) s.jump(); s.step(); assert(!s.sunk && s.y >= 0, 'ข้ามหลุมไม่พ้น ' + n); } assert.equal(s.hits, h); seen[n] = (seen[n] || 0) + 1; } assert(seen[1] && seen[2] && seen[3] && !seen[4]); console.log('หลุมที่บอสทุบ', JSON.stringify(seen));
    const d = ring('ch33'); d.act.call(Object.assign(d, {}), 'low'); d.canes = []; d.foe.tier = 4; d.foe.move = 'drop'; d.act('drop'); d.safe = 99; for (let i = 0; i < 500; i++) { d.energy = 200; d.safe = 9; d.step(); } const sky = d.obstacles.filter(o => o.sky); assert(sky.length >= 3); for (let i = 1; i < sky.length; i++) assert(sky[i].x - sky[i - 1].x > 400);
    const t = ring('ch33'); t.score = 1e6; t.steal(); const lost = 1e6 - t.score, loot = t.extra.filter(i => i.loot); assert(lost > 119000 && lost <= 120000 && loot.filter(i => i.k === 'a').length > 6 && loot.reduce((a, i) => a + i.loot, 0) === lost); for (let i = 0; i < 100; i++) { t.energy = 200; t.safe = 9; t.step(); } assert(loot.every(i => !i.shot && !i.arms)); const before = t.score; for (const i of loot) if (!i.got) t.take(i); assert.equal(t.score, 1e6); { t.extra = []; t.coins = 1000; t.rand = () => 0.1; t.steal(); const gone = 1000 - t.coins, purse = t.extra.filter(i => i.purse); assert(gone > 300 && gone <= 400 && purse.some(i => i.k === 'b')); for (const i of purse) t.take(i); assert.equal(t.coins, 1000); }
    const hp = ring('ch33'); hp.foe.hp = 50; hp.act('heal'); for (let i = 0; i < 60; i++) hp.step(); const up = hp.foe.hp; assert(up > 55); hp.strikeFoe(1, 'bomb'); assert(!hp.foe.brew); hp.step(); assert(hp.foe.hp <= up);
    const many = {}; for (let k = 1; k < 60; k++) { let q = k * 7919; hp.rand = () => (q = q * 48271 % 2147483647) / 2147483647; hp.allies = []; hp.summon(); const ids = hp.allies.map(m => m.id); assert(new Set(ids).size === ids.length && !ids.includes(hp.cookie)); many[ids.length] = (many[ids.length] || 0) + 1; } assert(many[1] && many[2] && many[3]); console.log('เพื่อนออกมาครั้งละ', JSON.stringify(many));
    const late = make('ch33'); late.time = 600; late.bosses = 2; late.openArena(late.x + 3000); late.enter(late.x + 900, 0, false); assert(late.foe.lv === 6 && late.foe.max > BRAVE.hp * 1.5); const sc = late.score; late.strikeFoe(1, 'bomb'); assert(late.score - sc === BRAVE.score * (1 + BRAVE.richer * 5)); }
  // ด่านเปล่าแจกเยลลี่เป็นคำ: หลังชนะบอส และสุ่มหลังขวดเปลี่ยนด่าน  พื้นเรียบ ไม่มีสิ่งกีดขวาง เก็บด้วยการแตะเหมือนเยลลี่ปกติ แผนที่ต่อจากเดิม
  { const { WORDS, dotsOf } = require('./sim.js'); assert.deepEqual(Object.keys(WORDS), ['เก่งมาก', 'เจ๋งแจ๋ว', 'เดฟปลอม']); const met = {};
    for (let k = 0; k < 6; k++) { const s = make(['ch28', 'ch33', 'ch37', 'ch530', 'ch529', 'ch01'][k], edge - 2000); s.quiet = 0; s.x = edge - s.view - 400; let q = 0; const seq = [0.99, 0.1, k % 3 / 3 + 0.05]; s.rand = () => q < 3 ? seq[q++] : 0.5; s.battle(); assert(s.arena && s.arena.gift, 'ไม่มีด่านเปล่า'); const a = s.arena, list = s.words, had = s.items.length; met[s.word] = 1; assert(list.length >= 7 && list.length <= 9 && list.every(o => o && o.x > a.from && o.x < a.to)); assert(a.from === edge && s.sceneAt(a.from + 100) === sceneAt(edge) && !s.obstacles.some(o => o.x > a.from && o.x < a.to)); for (let x = a.from; x < a.to; x += TILE) assert(!s.pitAt(x + 60)); same(s, a.to);
      while (s.x < a.to - 100) { s.energy = 200; if (s.x < a.from) { s.safe = 1; if (s.y < 0) { s.y = s.vy = 0; s.grounded = true; if (s.phase === 'sunk') s.phase = ''; } } if (k % 2 && s.x > a.from && s.grounded) s.jump(); s.step(); assert(s.x < a.from || !s.sunk); }
      const all = list.flatMap(o => o.dots), got = all.filter(d => d.got).length; assert(!s.foe && list.every(o => o.ate === o.dots.filter(d => d.got).length && !!o.hit === (o.ate === o.dots.length))); assert(got > all.length * 0.15 && got < all.length, 'ต้องเก็บได้เฉพาะเม็ดที่ตัวแตะ ' + got + '/' + all.length);
      if (!(k % 2) && !'ch529ch28'.includes(s.cookie)) assert(all.some(d => !d.got && d.y > 160), 'วิ่งเฉย ๆ ต้องไม่ได้แถวบน'); }
    assert(Object.keys(met).length === 3 && w.word); console.log('ด่านเปล่าแจกเยลลี่', Object.keys(met).map(m => m + ' ' + dotsOf(m).length).join(', ')); }
  const off = make('ch37'); off.brave = false; const d = go(off, true, s => s.x > edge + 3000); assert(!d.seen.boss && !off.arena);
  console.log('ด่านบอส ชนะใน', (a.seen.bossDown - a.seen.boss).toFixed(1), 'วิ เพื่อน', [...a.friends].join(' '), 'บอสหนีเมื่อครบ', (c.seen.bossGone - c.seen.boss).toFixed(1)); }
// คุกกี้ผลัดโผล่ได้ทั้งข้างหน้าและข้างหลัง  ตัวที่มาข้างหลังแซงขึ้นไปนำก่อนเสมอ ไม่ชนเปลี่ยนตัวตอนแซง
{ let back = 0, front = 0, ahead = 0; for (let k = 1; k < 17; k++) { let r = k * 7919; const s = new Sim('ch37', () => (r = r * 48271 % 2147483647) / 2147483647); s.petNext = Infinity; s.mateWait = 0; s.x = 1500 + k * 5000; let from = 0, was = '';
  while (s.time < 9) { s.energy = 300; s.obstacles = []; s.y = Math.max(0, s.y); if (s.phase === 'sunk' || s.phase === 'rocket') s.phase = ''; s.safe = 1; s.step(); if (s.pack.length) break; if (s.mate && !from) { from = s.mate.behind ? 1 : 2; from === 1 ? back++ : front++; } if (s.mate && from === 1 && was === 'b' && !s.mate.behind) { ahead++; break; } if (s.mate) was = s.mate.behind ? 'b' : ''; assert(from !== 1 || s.cookie === 'ch37' || was !== 'b'); } }
  console.log('คุกกี้ผลัด จากข้างหน้า', front, 'จากข้างหลัง', back, 'แซงขึ้นนำ', ahead); assert(back > 2 && front > 2 && ahead === back); }
// กองเกล็ดน้ำแข็งจากการทำลายไม่ทับเยลลี่หิมะที่มีอยู่ก่อน
{ let r = 5, bad = 0, all = 0; const s = new Sim('ch530', () => (r = r * 48271 % 2147483647) / 2147483647); s.mateWait = s.petNext = Infinity; s.x = 1500; const old = s.shatter; s.shatter = function (o) { const had = this.extra.filter(i => !i.got); old.call(this, o); if (this.phase === 'storm') return; for (const a of this.extra) if (a.born === this.time && a.k === 'x' && !had.includes(a)) { all++; if (had.some(b => Math.hypot(a.tx - b.tx, a.ty - b.ty) < 45)) bad++; assert(a.ty > 40 && a.ty < 420); } };
  while (s.time < 120) { s.energy = 300; s.step(); if (s.sunk || s.flying) { s.phase = ''; s.y = s.vy = 0; s.grounded = true; } } console.log('เกล็ดจากการทำลาย', all, 'ซ้อน', bad); assert(all > 300 && bad / all < 0.02); }
// เชอร์รี่ตกหลุมตอนคลั่ง: บนจรวดปาถี่และเปลี่ยนเยลลี่ต่อจนหมดเวลา แล้วคืนเยลลี่ครบ  ตกตอนปกติไม่เปลี่ยนเยลลี่
for (const mad of [true, false]) { let r = 77; const s = new Sim('ch28', () => (r = r * 48271 % 2147483647) / 2147483647); s.mateWait = Infinity; s.obstacles = []; s.x = 1500; s.items = Array.from({ length: 300 }, (_, i) => ({ k: 'I', x: 1600 + i * 60, y: 60 + i * 97 % 300, got: 0 })); if (mad) s.release(); s.step(); s.sink(); assert.equal(s.fury > 4, mad); let turned = 0, throws = [];
  while (s.phase === 'sunk' || s.flying) { s.energy = 300; s.step(); if (s.flying && s.items.some(i => i.k === 'B' && !i.got)) turned++; for (const e of s.events.splice(0)) if (['throw', 'throwMad'].includes(e)) throws.push(s.time); }
  const gap = throws.slice(1).map((t, i) => t - throws[i]); console.log('เชอร์รี่บนจรวด', mad ? 'คลั่ง' : 'ปกติ', 'เปลี่ยนเยลลี่', turned, 'ก้าว ปา', throws.length, 'ห่าง', gap.slice(0, 4).map(g => g.toFixed(2)).join(' ')); assert.equal(turned > 0, mad); assert(throws.length >= 5);
  while (s.fury > 0 || s.phase) { s.energy = 300; s.step(); if (s.y < 0 && s.phase !== 'sunk') { s.y = s.vy = 0; s.grounded = true; } } assert(!s.items.some(i => i.k === 'B' && !i.got)); }
// เชอร์รี่: ตกหลุมทุกหลุมในด่าน ขี่จรวดบินได้ทุกครั้งแม้เพิ่งช่วยไป ไม่ว่ากดแบบไหนก็ไม่ตกและลงพื้นได้จริง
{ const sinks = []; let n = 0, far = 1e9; for (let at = 2; at < LEVEL.length - 90; at++) if ('0~'.includes(LEVEL[at]) && !'0~'.includes(LEVEL[at - 1])) for (const way of ['ไม่พร้อม', 'ปล่อย', 'ค้าง', 'สลับ']) {
  const s = new Sim('ch28'); s.mateWait = Infinity; s.x = (at + 0.4) * TILE; s.y = -10; s.vy = -200; s.grounded = false; s.jumps = 2; s.petWait = way === 'ไม่พร้อม' ? 9 : 0; const x = s.x;
  while (s.state === 'run' && !s.phase) s.step();
  assert.equal(s.phase, 'sunk'); let deep = 0; const fell = s.time; while (s.phase === 'sunk') { s.step(); deep = Math.min(deep, s.y); } assert(s.time - fell > 0.4 && deep < -250, deep + ' ' + (s.time - fell)); sinks.push(s.time - fell);
  assert.equal(s.phase, 'rocket'); let hi = 0, lo = 999, t = 0; while (s.phase === 'rocket') { s.hold(way === 'ค้าง' || way === 'สลับ' && t % 1 < 0.45); s.energy = 300; s.step(); t += DT; if (t > 1.6) { hi = Math.max(hi, s.y); lo = Math.min(lo, s.y); } assert(s.extra.length <= 520); }
  if (way === 'ปล่อย') assert.equal(hi, 0); if (way === 'ค้าง') assert(lo > 295); if (way === 'สลับ') assert(hi - lo > 60);
  far = Math.min(far, s.x - x); while (!s.grounded && s.state === 'run') { s.energy = 300; s.step(); }
  assert.equal(s.state, 'run', 'ลงจากจรวดแล้วตกหลุม ' + at); assert(!s.hits); n++; }
  console.log('ขี่จรวด', n, 'รอบ บินไกลอย่างน้อย', Math.round(far), 'อยู่ในหลุม', Math.min(...sinks).toFixed(2), '-', Math.max(...sinks).toFixed(2)); assert(n > 30 && far >= 6000 - 1 && far < 8000); }
// ทุกคุกกี้: ไม่กดอะไรเลยทั้งด่าน ตกกี่ครั้งก็ถูกช่วย พลังหมดกี่ครั้งก็ฟื้นเต็มหลอด จนถึงเส้นชัย
{ for (const id of Object.keys(COOKIES)) { let r = 77; const s = new Sim(id, () => (r = r * 48271 % 2147483647) / 2147483647); let sunk = 0, saved = 0, back = 0; s.mateWait = Infinity;
  while (s.state === 'run' && s.time < 1500) { s.step(); assert(s.energy > 0); for (const e of s.events.splice(0)) { if (e === 'sunk') sunk++; if (e === 'rescued') saved++; if (e === 'revive') { back++; assert.equal(s.energy, s.maxEnergy); assert(s.safe > 1.9); } } }
  console.log('ไม่กดเลย', id, s.state, Math.round(s.time) + ' วิ ตกแล้วช่วย', sunk, saved, 'ฟื้น', back); assert.equal(s.state, 'win'); assert(sunk > 5 && saved === sunk && (back > 0 || id === 'ch33')); }   // พิทาชิโอฟื้นพลังบ่อยจนไม่เคยหมด จึงลองแยก
  const s = new Sim('ch33'); s.energy = 0.01; s.step(); assert.equal(s.energy, s.maxEnergy); assert.equal(s.state, 'run'); }
// ตกหลุมระหว่างใช้ความสามารถ: หยุดเวลาไว้ ลงจากจรวดแล้วใช้ต่อด้วยเวลาที่เหลือเท่าเดิม
{ const s = new Sim('ch33'); s.mateWait = s.petNext = Infinity; s.obstacles = []; s.go('lance', 4); s.x = (LEVEL.search(/00/) - 1) * TILE; while (s.phase === 'lance') { s.energy = 300; s.step(); assert(s.y >= 0); } }   // พุ่งเร็วไม่ตกหลุม
for (const [id, phase] of [['ch530', 'storm']]) { const s = new Sim(id); s.mateWait = Infinity; s.obstacles = []; s.x = 1500; s.go(phase, 4); s.y = -39; s.vy = -300; s.grounded = false; s.jumps = 2; s.leapt = false; s.x = (LEVEL.search(/00/) + 0.5) * TILE;
  while (s.phase === phase) s.step(); assert.equal(s.phase, 'sunk'); while (s.phase === 'sunk' || s.phase === 'rocket') { s.energy = 300; s.step(); } assert.equal(s.phase, phase); assert(s.timer > 3.8); }
// ขอบหลุม: ปลายเท้ายังแตะขอบต้องไม่ตก  ลงขาดไปนิดเดียวเกาะขอบได้  แต่วิ่งตกเฉย ๆ ข้ามหลุมช่องเดียวไม่ได้ และลงกลางหลุมต้องตก
{ let n = 0, ran = 0; for (let at = 12; at < LEVEL.length - 20; at++) { if (LEVEL[at] !== '0' || LEVEL[at - 1] !== '1' || LEVEL[at - 2] !== '1') continue; let end = at; while (LEVEL[end] === '0') end++; if (LEVEL[end] !== '1' || LEVEL[end + 1] !== '1') continue;
  const make = () => { const s = new Sim(); s.revive = false; s.mateWait = Infinity; s.obstacles = []; s.items = []; s.px = s.x; return s; };
  const drop = short => { const s = make(); s.x = end * TILE - short; s.y = 90; s.vy = -s.gravity * 0.1; s.grounded = false; s.leapt = true; s.jumps = 2; const g = s.gravity, t = (s.vy + Math.sqrt(s.vy ** 2 + 2 * g * 90)) / g; s.x -= s.speed * t; while (s.state === 'run' && !s.grounded) s.step(); return s.state; };
  assert.equal(drop(30), 'run', 'ขอบ ' + at); assert.equal(drop(45), 'run', 'เกาะ ' + at); if (end - at > 1) assert.equal(drop(110), 'fell', 'กลางหลุม ' + at); n++;
  const w = make(); w.x = (at - 1) * TILE; while (w.state === 'run' && w.x < (end + 1) * TILE) w.step(); assert.equal(w.state, 'fell', 'วิ่งข้ามหลุม ' + at); ran++;
  const e = make(); e.x = at * TILE + 20; e.step(); assert(e.grounded, 'ยืนปลายขอบ ' + at); }
  console.log('ขอบหลุม', n, 'หลุม วิ่งตก', ran); assert(n > 20); }
// ตัวใหญ่ วิ่งเร็ว กระพริบอมตะ: วิ่งข้ามทุกหลุมโดยไม่กดอะไร และถ้าหมดเวลากลางหลุมก็ยังไปถึงขอบ  ไม่มีอะไรช่วยต้องตก
{ const sum = {}; for (const way of ['giant', 'blast', 'safe', 'หมดกลางหลุม', 'ปกติ']) { let n = 0, ok = 0, seen = 0; for (let at = 30; at < LEVEL.length - 90; at++) if ('0~'.includes(LEVEL[at]) && !'0~'.includes(LEVEL[at - 1])) {
  if (seen++ % 5) continue; let end = at; while ('0~'.includes(LEVEL[end])) end++; const s = new Sim('ch01'); s.mateWait = s.petNext = Infinity; s.revive = false; s.obstacles = []; s.items = []; s.pets = []; s.x = s.px = at * TILE - 150; n++;
  while (s.state === 'run' && s.x < end * TILE + 60) { s.energy = 300; if (way === 'หมดกลางหลุม') s.safe = s.x < at * TILE + 50 ? 1 : 0; else if (way !== 'ปกติ') s[way] = 1; s.step(); assert(way === 'ปกติ' || s.y >= 0); } if (s.state === 'run') { ok++; s.safe = s.giant = s.blast = 0; s.step(); assert(!s.hover); } } sum[way] = ok + '/' + n; assert(n > 10 && ok === (way === 'ปกติ' ? 0 : n), way + ' ' + ok + '/' + n); }
  console.log('ข้ามหลุม', JSON.stringify(sum)); }
// จังหวะนิ้ว: กดช้าหลังเลยขอบ 0.14 วินาทียังรอดทุกหลุม (ยังเหลือชั้นสอง)  กดก่อนเท้าแตะพื้น 0.16 วินาทีก็กระโดดต่อ  ไม่กดยังตกเหมือนเดิม
{ let n = 0, saved = 0, twice = 0; for (let at = 12; at < LEVEL.length - 20; at++) { if (LEVEL[at] !== '0' || LEVEL.slice(at - 3, at) !== '111') continue; let end = at; while (LEVEL[end] === '0') end++; if (end - at > 2) continue;
  const s = new Sim(); s.mateWait = Infinity; s.obstacles = []; s.items = []; s.x = s.px = at * TILE - 200; n++; while (s.x < at * TILE) s.step(); const t = s.time; let hit = 0; while (s.x < end * TILE && !s.sunk) { if (!hit && s.time >= t + 0.14) { s.jump(); hit = 1; } s.step(); if (hit === 1 && s.jumps) hit = 1 + s.jumps; } if (!s.sunk) saved++; if (hit === 2) twice++; }
  const l = new Sim(); l.obstacles = []; l.items = []; l.x = l.px = 1500; l.y = 200; l.vy = 0; l.grounded = false; l.jumps = 2; const land = Math.sqrt(400 / l.gravity); let jumped = false, asked = false; while (l.time < 1) { if (!asked && l.time > land - 0.16) { asked = true; l.jump(); } l.step(); if (l.events.splice(0).includes('jump')) jumped = true; }
  console.log('กดช้า 0.14 วิ รอด', saved, 'จาก', n, 'ยังเหลือชั้นสอง', twice); assert(n > 10 && saved === n && jumped); }
// พิทาชิโอ: พุ่งทุก 11 วินาที นาน 4 วินาที ทะลุสิ่งกีดขวาง จบแล้วได้พลัง 10%  หิ่งห้อยโยนไอเทมทุก 17 วินาทีและเก็บได้โดยไม่กระโดด  ชนเจ็บ 28 แทน 40
{ const s = new Sim('ch33'); s.mateWait = Infinity; s.items = []; const flat = () => { s.y = s.vy = 0; s.grounded = true; s.state = 'run'; }, dash = [], heal = []; let gems = 0, got = 0, from = 0, had = 0, broke = 0, n = 0; const all = s.obstacles; s.x = 1500;
  while (s.time < 90) { flat(); if (s.phase !== 'lance') { s.safe = Math.max(s.safe, 0.1); } had = s.energy = 150; s.step(); assert(!s.phase || ['aim', 'lance', 'bless'].includes(s.phase));
    for (const e of s.events.splice(0)) { if (e === 'lance') { from = s.time; dash.push(s.time); } if (e === 'bless') { assert(Math.abs(s.time - from - 4) < 0.02); heal.push(s.energy - had); } if (e === 'gem') gems++; if (e.k === 'J') { got++; assert(s.blast > 2.4); } if (e.ev === 'smash' && s.phase === 'lance') broke++; } }
  console.log('พิทาชิโอ พุ่งตอน', dash.map(Math.round).join(' '), 'ทำลาย', broke, 'หิ่งห้อยโยน', gems, 'เก็บได้', got, 'พลังคืน', heal[0].toFixed(1)); assert(dash.length >= 5 && broke > 5 && gems >= 4 && got >= gems - 1 && !s.hits && heal.every(h => Math.abs(h - 10) < 0.2));
  const h = new Sim('ch33'); h.obstacles = [{ k: '2', half: 18, top: 80, x: 200, hit: 0, smash: false }]; h.items = []; let e = 0; while (!h.hits) { e = h.energy; h.step(); } assert(Math.abs(e - h.energy - 28) < 0.1); }
// เชอร์รี่: ช่วงปกติปาทุก 3 วินาที ยิ่งไม่ชนรูปยิ่งใหญ่  เกจเต็มแล้วปาถี่ จบแล้วเยลลี่พลุกลับเป็นของเดิม
{ let r = 6153063; const s = new Sim('ch28', () => (r = r * 48271 % 2147483647) / 2147483647); s.mateWait = s.petNext = Infinity; s.obstacles = []; const gaps = [], per = [[0, 0], [0, 0]], kinds = {}; let last = 0, most = 0, mad = 0, shot = 0, shapes = 0, back = 0, was = '', fast = 0;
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
  assert(gaps[0] >= 2.9 && gaps[gaps.length >> 1] < 3.1 && kinds.C > kinds.S && s.tier === 4 && per[1][1] / per[1][0] > per[0][1] / per[0][0] && !shots[0] && !shots[1] && (shots[2] || 0) < 3 && shots[3] && shots[4] && kinds.C > 100 && kinds.S > 100 && kinds.H >= 1 && kinds.H <= 7 && most <= 520 && mad >= 3 && shot && back);
  s.items.forEach((i, n) => { if (!i.got && i.x > s.x + 3000 && i.k !== 'B') assert.equal(i.k, first[n]); });
  s.items.push({ k: '1', x: s.x + 1000, y: 50, got: 0 }); s.setCookie('ch01'); assert(!s.items.some(i => i.k === 'B' && !i.got));
  const j = new Sim('ch28'); j.obstacles = []; j.x = 200; j.rush = 0.2; const x = j.x; j.jump(); j.step(); while (!j.grounded) j.step(); assert(Math.abs(j.x - x - 300) < 14);
  const h = new Sim('ch28'); h.rush = 0.2; h.clean = 20; h.obstacles = [{ k: '2', half: 18, top: 80, x: 200, hit: 0, smash: false }]; while (!h.hits) h.step(); assert.equal(h.rush + h.tier, 0); }
// เยลลี่พลุลูกใหญ่: เก็บแล้วปาหลายลูกคนละที่  ช่วงเกจเต็มมีทั้งเล็กกลางใหญ่ และลูกยักษ์ไม่บ่อย
{ let r = 5; const s = new Sim('ch28', () => (r = r * 48271 % 2147483647) / 2147483647); s.mateWait = Infinity; s.obstacles = []; s.x = 1500; s.beat = 1e9; s.items = Array.from({ length: 60 }, (_, i) => ({ k: 'I', x: 1600 + i * 60, y: 60 + i * 97 % 300, got: 0 }));
  s.take({ k: 'B', was: '1', big: true, x: s.x, y: 60, got: 0 }); const at = []; while (s.time < 2.5) { s.energy = 300; s.y = s.vy = 0; s.grounded = true; s.state = 'run'; s.step(); for (const e of s.events.splice(0)) if (e.shape) at.push([e.x - s.x, e.y]); }
  assert.equal(s.count, 1, 'ลูกใหญ่ต้องได้เกจ 1');   // ปาออกไปกี่ลูกก็นับเกจแค่ 1
  console.log('ลูกใหญ่ปา', at.length, 'ลูก', at.map(a => a.map(Math.round).join(',')).join(' ')); assert(at.length >= 4 && Math.max(...at.map(a => a[0])) - Math.min(...at.map(a => a[0])) > 200 && Math.max(...at.map(a => a[1])) - Math.min(...at.map(a => a[1])) > 80);
  const m = new Sim('ch28', () => (r = r * 48271 % 2147483647) / 2147483647), size = { เล็ก: 0, กลาง: 0, ใหญ่: 0 }; m.mateWait = m.petNext = Infinity; m.obstacles = []; let most = 0, n = 0; while (m.time < 100) { m.energy = 300; m.beat = 9; m.count = 6; m.step(); if (m.y < -20 || m.phase === 'rocket') { m.phase = m.phase === 'mad' ? 'mad' : ''; m.y = m.vy = 0; m.grounded = true; m.state = 'run'; } m.petAge = 0; most = Math.max(most, m.extra.length); n += m.phase === 'mad' ? DT : 0;
    for (const e of m.events.splice(0)) if (e.shape) size[e.size > 130 ? 'ใหญ่' : e.size > 80 ? 'กลาง' : 'เล็ก']++; }
  console.log('ช่วงเกจเต็ม', Math.round(n), 'วิ', JSON.stringify(size), 'บนจอมากสุด', most); assert(size.เล็ก > size.กลาง && size.กลาง > size.ใหญ่ && size.ใหญ่ >= 3 && most <= 520); }
// ช่วงเกจไม่เต็ม: เริ่มเกม จบช่วงปาถี่ หรือลงจากจรวด ต้องรอ 2-3 วินาทีก่อนปาชุดแรก  เกจเต็มแล้วเริ่มปาถี่ทันที
{ const waits = [], rapid = []; for (let k = 1; k < 9; k++) { let r = k * 7919; const s = new Sim('ch28', () => (r = r * 48271 % 2147483647) / 2147483647); s.mateWait = Infinity; s.obstacles = []; s.x = 1500; s.extra = [];
  let calm = 0, mad = null, was = ''; s.items = Array.from({ length: 900 }, (_, i) => ({ k: 'I', x: 1600 + i * 60, y: 60 + i * 97 % 300, got: 0 }));
  while (s.time < 45) { s.energy = 300; if (s.phase !== 'rocket' && s.phase !== 'sunk') { s.y = s.vy = 0; s.grounded = true; s.state = 'run'; } if (k % 2 && s.time > 8 && s.time < 8 + DT) { s.flyTo = s.x + 2000; s.lift = s.time; s.go('rocket', 0); } s.step();
    if (was && !s.phase) calm = s.time; if (s.phase === 'mad' && was !== 'mad') mad = s.time; was = s.phase;
    for (const e of s.events.splice(0)) { if (e === 'throw' && calm !== null) { waits.push(s.time - calm); calm = null; } if (e === 'throwMad' && mad !== null && s.phase === 'mad') { rapid.push(s.time - mad); mad = null; } } } }
  console.log('รอก่อนปาชุดแรก', waits.length, 'ครั้ง', Math.min(...waits).toFixed(2), '-', Math.max(...waits).toFixed(2), 'เกจเต็มแล้วปาภายใน', Math.max(...rapid).toFixed(2)); assert(Math.min(...waits) >= 1.98 && Math.max(...waits) < 3.4 && Math.max(...rapid) < 0.95 && waits.length > 15 && rapid.length >= 5); }
// ไม่ลงหลุมครบ 40 วินาที จรวดทุบพื้นเป็นหลุม: วิ่งเฉย ๆ หรือกระโดดก็ลงแล้วถูกช่วยขึ้นมา  เปลี่ยนตัวกลางคันพื้นกลับมา  คุกกี้อื่นไม่มีหลุมเพิ่ม
{ let falls = 0, over = 0, free = 0; for (let at = 30; at < LEVEL.length - 85; at += 23) for (const way of [0, 1, 2, 3]) {
  const s = new Sim('ch28'); s.mateWait = Infinity; s.x = at * TILE; if (s.pitAt(s.x) || s.pitAt(s.x + 100)) continue; s.petWait = 0; s.petAge = 39.5; let hole = 0, n = 0;
  while (s.phase !== 'rocket' && s.time < 14) { s.energy = 300; s.obstacles = []; s.safe = s.giant = s.blast = 0; if (way && n++ % (30 * way + 20) === 0) s.jump(); s.step(); if (s.strike && s.strike.done) hole++; if (s.state !== 'run') break; }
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
for (const id of ['ch33', 'ch28', 'ch37', 'ch529', 'ch530']) for (const y of [20, 96, 168, 264, 300]) for (const k of ['M', 'N']) {
  const s = new Sim(id); s.x = 1500; s.obstacles = []; s.swap(id); s.mate = null; s.mateWait = Infinity;
  const it = { k, x: s.x + 1000, y, got: 0 }; s.items = [it]; while (s.x < it.x + 200 && !it.got) s.step();
  assert(it.got, `${id} ${k} ${y}`); const had = s.energy = 20; s.take(it); assert.equal(s.energy, had + ITEM[k].energy);
}
// เจตนา: กระโดดชั้นเดียว กระโดดตั้งแต่ไกล หรือลงมาโดนตัว = เก็บเสมอ  กระโดดสองชั้นตอนใกล้ = ข้ามพ้น
for (const [name, gap, wall, want] of [['ไกล', 300, 0, 'ch37'], ['ข้ามหนาม', 190, 1, 'ch37'], ['ชั้นเดียวใกล้', 150, 0, 'ch37'], ['สองชั้นใกล้', 150, 3, 'ch01'], ['สองชั้นไกล', 330, 3, 'ch37'], ['ลงมาทับ', 60, 2, 'ch37']]) {
  const s = new Sim(); s.x = 1500; s.items = []; s.obstacles = wall === 1 ? [{ k: '2', half: 18, top: 80, x: 1620, hit: 0, smash: false }] : [];
  if (wall === 2) { s.y = 150; s.vy = -100; s.grounded = false; s.jumps = 2; } else s.jump();
  s.mate = { id: 'ch37', x: s.x + gap, y: 0, vy: 0, grounded: true }; for (let n = 0; n < 900 && s.mate && s.cookie === 'ch01'; n++) { if (wall === 3 && n === 28) s.jump(); s.step(); } assert.equal(s.cookie, want, name); assert.equal(s.hits, 0);
}
// พลุปกติและฟินาเล่ทำลายสิ่งกีดขวาง ไม่โดนชน
for (const big of [false, true]) { const s = new Sim('ch37'); s.x = 20 * TILE; s.mateWait = Infinity; s.items = []; s.special = big; s.count = SKILL.ch37.need; s.step(); assert.equal(s.grand, big); let n = 0; while (s.phase) { s.energy = 99; s.step(); if (s.y < -20) { s.y = s.vy = 0; s.state = 'run'; s.grounded = true; } } n = s.obstacles.filter(o => o.smash).length; console.log(big ? 'ฟินาเล่ทำลาย' : 'พลุปกติทำลาย', n, 'ชิ้น ชน', s.hits); assert(n > 5 && !s.hits); }
{ const s = new Sim(); s.x = 1500; s.y = 60; s.grounded = false; s.leapt = false; s.jumps = 1; s.airTime = 9; s.items = []; s.obstacles = []; s.jump(); s.mate = { id: 'ch37', x: s.x + 150, y: 0, vy: 0, grounded: true };   // ตกขอบแล้วกดครั้งเดียว = ชั้นเดียว
  for (let n = 0; n < 900 && s.mate && s.cookie === 'ch01'; n++) s.step(); assert.equal(s.cookie, 'ch37'); }
// ชนตัวที่แช่แข็งแล้ว = แตก ไม่เจ็บ ไม่นับเกจ
{ const s = new Sim('ch530'); s.x = 1500; s.items = []; s.mateWait = Infinity; s.obstacles = [{ k: '2', half: 18, top: 80, x: 1700, hit: 0, smash: false, freeze: true }]; for (let n = 0; n < 80; n++) s.step(); assert.equal(s.hits, 0); assert.equal(s.count, 0); assert(s.obstacles[0].smash); assert(s.extra.length >= 3); }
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
for (const id of ['ch530']) { const s = new Sim('ch01'); s.items = []; s.obstacles = []; s.x = 1500; s.mateWait = Infinity; s.energy = s.maxEnergy / 2; s.swap(id); assert(Math.abs(s.energy - 0.5 * s.maxEnergy - 30) < 1e-6); s.mate = null;
  let got = 0, made = new Set(); while (s.phase) { s.energy = 99; s.step(); if (s.y < -20) { s.y = 0; s.state = 'run'; } s.extra.forEach(i => made.add(i)); got += s.events.splice(0).filter(e => e.k).length; } console.log('พายุ เสก', made.size, 'เก็บได้โดยไม่กระโดด', got); assert(made.size > 100); }
// บัตรเชิญ พลุ และฝูงแกะ
for (const d of [...SHAPES, ...FINALE]) assert(d.length >= 21 && d.every(([a, b, k]) => Math.hypot(a, b) < 1.4 && ITEM[k]));
{ const s = new Sim('ch529'); s.x = 1500; s.take({ k: 'L', x: 1560, y: 30 }); assert.equal(s.extra.length, 24); assert(s.extra.every(i => i.k === 'u')); s.items = []; s.obstacles = []; s.mateWait = Infinity; let got = 0; for (let n = 0; n < 900; n++) { s.energy = 99; s.lambWait = 9; s.clock = 0; s.step(); got += s.events.splice(0).filter(e => e.k === 'u').length; } console.log('เยลลี่เด้ง วิ่งเฉย ๆ เก็บได้', got, 'จาก 24'); assert(got >= 18 && got <= 24); }
{ const s = new Sim('ch37'); s.x = 1500; s.items = []; s.obstacles = []; s.mateWait = Infinity; let kinds = new Set(), boom = 0, first = 0, coins = new Set();
  for (let n = 0; n < 6000 && !(boom && !s.phase); n++) { s.energy = 99; s.step(); if (s.y < -20) { s.y = s.vy = 0; s.state = 'run'; s.grounded = true; }
    if (s.phase && !first) first = s.time; for (const e of s.events.splice(0)) if (e.ev === 'boom') { boom++; kinds.add(e.dots); } s.extra.forEach(i => i.k !== 'V' && coins.add(i)); }
  console.log('ชีสเค้ก ปาร์ตี้แรกตอนวิ่งบนพื้นอย่างเดียว', first.toFixed(1), 'วิ พลุ', boom, 'ลูก', kinds.size, 'แบบ เหรียญ', coins.size); assert(kinds.size === 11 && coins.size > 350 && first > 5); }
{ let r = 99; const s = new Sim('ch529', () => (r = r * 48271 % 2147483647) / 2147483647); s.x = 1500; s.items = []; s.obstacles = []; s.mateWait = Infinity; let lambs = new Set(), wool = new Set(), ahead = 0, ride = 0, air = 0, herd = 0;
  for (let n = 0; n < 6000 && !(ride && !s.phase); n++) { s.energy = 99; s.step(); s.events.length = 0; if (s.y < -20) { s.y = s.vy = 0; s.state = 'run'; s.grounded = true; }
    if (s.phase === 'ride') { ride = ride || s.time; herd += s.extra.filter(i => i.k === 'u' && i.born === s.time).length; ahead = Math.max(ahead, s.herd.filter(a => a.gap > 150 && a.gap < 900).length); } s.extra.forEach(i => (i.k === 'L' ? lambs : wool).add(i)); for (const i of s.extra) if (i.k === 'L') { assert(i.y >= 30); if (i.y === 30) assert(!s.pitAt(i.x), 'แกะอยู่เหนือหลุม'); }
    air += s.herd.filter(a => a.y === 0 && s.pitAt(s.x + a.gap)).length; assert(s.herd.every(a => a.y >= 0 && a.y < 260)); }
  console.log('ปุยฝ้าย ขี่แกะครั้งแรก', ride.toFixed(1), 'วิ ลูกแกะ', lambs.size, 'แกะนำหน้า', ahead, 'เยลลี่', wool.size, 'แกะนำยืนเหนือหลุม', air, 'ก้าว เยลลี่จากฝูงตอนขี่', herd); assert(herd >= 20 && herd < 120); assert(ahead === 12 && wool.size >= 45 && [...lambs].some(i => i.vx) ); }
// ฟินาเล่สุ่มมา แต่ไม่เกินรอบที่ 3
for (const [luck, want] of [[() => 0.99, 3], [() => 0.1, 1]]) { const s = new Sim('ch37', luck); s.x = 1500; s.items = []; s.obstacles = []; s.mateWait = Infinity; let n = 0;
  while (!s.special && n < 9) { s.count = SKILL.ch37.need; do { s.energy = 99; s.step(); if (s.y < -20) { s.y = s.vy = 0; s.state = 'run'; s.grounded = true; } } while (s.phase); n++; } assert.equal(n, want); }
// รอบฟินาเล่: ปาร์ตี้ปกติ -> จดหมายพิเศษ -> พลุฟินาเล่ -> กลับมาปกติ
for (const d of [...GRAND, HUGE]) assert(d.filter(p => p[2] === 'b').length >= 3 && d.every(([a, b, k]) => Math.hypot(a, b) < 1.4 && ITEM[k]));
{ const s = new Sim('ch37', () => 0.1); s.x = 1500; s.items = []; s.obstacles = []; s.mateWait = Infinity; const log = [], made = { p: 0, g: 0 }, seen = new Set(); let t0 = 0, wait = 0, n = 0;
  while (n++ < 12000 && log.join() !== 'party,special,grand,normal') { s.energy = 99; if (n % 110 === 0) s.jump(); s.step(); if (s.y < -20) { s.y = s.vy = 0; s.state = 'run'; s.grounded = true; }
    const now = s.phase ? (s.grand ? 'grand' : 'party') : s.special ? 'special' : log.length ? 'normal' : ''; if (now && log.at(-1) !== now) { log.push(now); if (now === 'special') t0 = s.time; if (now === 'grand') wait = s.time - t0; }
    for (const i of s.extra) if (!seen.has(i) && s.phase) { seen.add(i); made[s.grand ? 'g' : 'p'] += ITEM[i.k].coins || 0; } }
  console.log('ฟินาเล่', log.join(' > '), 'เก็บครบใน', wait.toFixed(1), 'วิ เหรียญที่เสก ปกติ', made.p, 'ฟินาเล่', made.g); assert.equal(log.length, 4); assert(made.g > made.p * 1.3); }
const swap = new Sim(); assert.equal(swap.maxEnergy, 330); swap.energy = 165; swap.setCookie('ch530'); assert.equal(swap.energy, 207.5); swap.setCookie('ch01'); assert.equal(swap.energy, 165);
console.log('ผ่านทั้งหมด');

// โบนัสไทม์: เก็บครบ 9 ตัวแล้วบิน จบแล้วกลับมาที่เดิมเป๊ะ พลังกับความสามารถไม่ลดระหว่างบิน
{ const out = [];
  for (const id of ['ch33', 'ch37', 'ch28', 'ch529', 'ch530']) {
    const s = new Sim(id); s.bonus = true; let before = null, seen = 0, missed = 0, got = 0, start = 0;
    for (let i = 0; i < 1200 / DT && s.state === 'run'; i++) {
      const was = s.fever, a = [s.x, s.y, s.energy, s.phase, s.timer, s.time], j = s.score; if (s.time * 3 % 2 < DT) s.jump(); s.hold(s.fever && s.fever.t % 1 < 0.5);
      s.step(); s.events.length = 0;
      if (s.fever && !was) { before = [s.fever.back.x, s.fever.back.y, s.energy, s.phase, s.timer, s.time]; start = s.score; seen++; assert.equal(s.letters, 9); }
      if (s.fever) { assert.ok(s.y >= 0 && s.y <= 330); assert.equal(s.time, before[5]); }
      if (was && !s.fever) { assert.deepEqual([s.x, s.y, s.phase, s.timer, s.time], [before[0], before[1], before[3], before[4], before[5]]); assert.ok(s.energy >= before[2] && s.letters === 0 && s.safe >= 2 && !s.flying); assert.ok(s.score - start > 5000, id + ' เก็บได้น้อย ' + (s.score - start)); got += s.score - start; }
    }
    assert.equal(s.state, 'win', id); assert.ok(seen >= 3, id + ' โบนัส ' + seen); out.push(`${id} ${seen} ครั้ง เฉลี่ย ${Math.round(got / seen).toLocaleString('en')}`);
  }
  for (const [, sets] of BONUS) for (const p of sets) for (const z of p.split(' ')) assert.ok('134IPab#F'.includes(z.split(',')[2]), z);
  console.log('โบนัสไทม์', out.join(' | ')); }

// พิทาชิโอเวอร์ชันแก้: โล่กันชนหนึ่งครั้งแล้วพุ่งทันที พุ่งไม่ตกหลุมทุกหลุมในด่าน โล่ใหม่ไม่เร็วกว่า 60 วินาทีและไม่ซ้อน
{ const make = () => { const s = new Sim('ch33'); s.mod = true; s.mateWait = s.glow = Infinity; return s; };
  const s = make(); s.obstacles = [{ k: '2', half: 18, top: 80, x: 400, hit: 0, smash: false }]; s.items = []; let e = s.energy;
  while (s.shield) { e = s.energy; s.step(); } assert(s.phase === 'lance' && s.obstacles[0].smash && !s.hits && Math.abs(e - s.energy - 28) < 1 && Math.abs(s.debt - 28) < 1);
  const t = s.time; while (s.phase === 'lance') { assert(Math.abs(s.speed / s.pace - 2.3) < 1e-9); s.step(); } assert(Math.abs(s.time - t - 6) < 0.05);
  s.obstacles = [{ k: '2', half: 18, top: 80, x: s.x + 2500, hit: 0, smash: false }]; s.firstObstacle = 0; while (!s.hits && s.time < t + 11) { s.clock = 0; s.step(); } assert.equal(s.hits, 1);   // ไม่มีโล่แล้วต้องเจ็บ
  let made = 0, back = 0; while (!back && s.time < t + 90) { s.clock = 0; s.step(); for (const i of s.extra) if (i.k === 'T' && !i.seen) { i.seen = true; made++; assert(s.time - t >= 60 - 0.1); } if (s.shield) back = s.time - t; } assert(back && made >= 1);
  for (const till = s.time + 100; s.time < till && s.state === 'run';) { s.clock = 0; s.obstacles = []; s.firstObstacle = 0; s.step(); assert(s.shield && !s.extra.some(i => i.k === 'T')); }
  // เริ่มพุ่งก่อนถึงหลุมทุกหลุม ให้หมดเวลาตอนอยู่กลางหลุมด้วย
  let pits = 0, sunk = 0; for (let i = 20; i < LENGTH / TILE - 60; i++) if ('0~'.includes(LEVEL[i]) && !'0~'.includes(LEVEL[i - 1])) for (const [far, time] of [[300, 6], [200, 0.35], [-60, 6]]) {
    const q = make(); q.loop = true; q.items = []; q.obstacles = []; q.x = i * TILE - far; q.y = far < 0 ? -30 : 0; q.grounded = far > 0; q.go('lance', time); pits++; while (q.phase === 'lance' || q.phase === 'bless') { q.step(); if (q.sunk || q.y < 0) sunk++; } }
  // ใบไม้: ในแสงได้คะแนนมากกว่า และพังสิ่งกีดขวางแล้วมีใบไม้เพิ่ม
  const b = make(); b.items = []; b.obstacles = []; b.x = 3000; b.go('lance', 6); b.step(); const at = b.beams[0].x, score = x => { b.score = 0; b.leaf(x, 200); const it = b.extra.at(-1); it.lum = b.inBeam(it) ? 1 : 0; b.take(it); return b.score; }, dim = score(at + 230), lit = score(at); assert(dim === 7325 && lit === 28452);
  const had = b.extra.length; b.smash({ x: b.x + 100 }); assert(b.extra.length >= had + 5);
  const o = new Sim('ch33'); o.x = 1500; o.obstacles = []; o.go('lance', 4); o.step(); assert(!o.beams.length && !o.covers.size && o.speed / o.pace === 1.7);        // ดั้งเดิมไม่เปลี่ยน
  console.log('พิทาชิโอเวอร์ชันแก้ หลุม', pits, 'ตก', sunk, 'โล่ใหม่ใน', back.toFixed(1), 'วิ ใบไม้', dim, 'ในแสง', lit); assert.equal(sunk, 0); }

// แม่เหล็กอยู่ที่เพ็ท: เยลลี่กลางจอถูกเก็บที่เพ็ทโดยคุกกี้ไม่ต้องแตะ  ตัวอักษรโบนัสเก็บสลับลำดับได้ ซ้ำไม่นับ
{ const s = new Sim('ch37'); s.x = 1500; s.obstacles = []; s.mateWait = Infinity; s.clock = -99; s.magnet = 2.8; s.items = Array.from({ length: 20 }, (_, i) => ({ k: '3', x: 1900 + i * 50, y: 150 + i % 4 * 80, got: 0 })); s.firstItem = 0; let far = 0;
  while (s.magnet) { const x = s.x; s.step(); for (const i of s.items) if (i.got && !i.seen) { i.seen = true; if (i.x > x + 250) far++; } } while (s.lure) s.step();
  console.log('เพ็ทดูดเก็บเอง', far, 'จาก 20'); assert(far >= 16);
  const l = new Sim('ch37'); l.bonus = true; l.step(); for (const n of [8, 3, 3, 0]) l.take({ k: 'A', n, x: 0, y: 0 }); assert.equal(l.letters, 3); for (const n of [1, 2, 4, 5, 6, 7]) l.take({ k: 'A', n, x: 0, y: 0 }); assert(l.letters === 9 && l.feverIn > 0); }

// แม่เหล็กที่เพ็ทแรงพอ: เยลลี่ข้างหลังเพ็ทถึงตัวเร็ว ไม่ค้าง  พลุกางเสร็จก่อนจึงถูกดูด ทั้งพลุเชอร์รี่และชีสเค้ก
{ for (const speed of [1500, 60000, 300000]) { const s = new Sim('ch37'); s.x = speed; s.obstacles = []; s.mateWait = Infinity; s.clock = -99; s.magnet = 2.8; s.lure = 1; s.items = [40, 120, 200, 280].flatMap(d => [40, 200, 330].map(y => ({ k: '3', x: s.x + d, y, got: 0 }))); s.firstItem = 0; const t = s.time;
    while (s.items.some(i => !i.got) && s.time < t + 2) { s.y = s.vy = 0; s.grounded = true; s.step(); } const late = s.time - t; console.log('ของหลังเพ็ทถูกดูดหมดใน', late.toFixed(2), 'วิ ความเร็วด่าน', Math.round(s.speed)); assert(late < 0.75); }
  for (const id of ['ch28', 'ch37']) { const s = new Sim(id); s.x = 6000; s.obstacles = []; s.mateWait = Infinity; let made = 0, bad = 0, eaten = 0; const pos = new Map();
    if (id === 'ch37') { s.go('party', 5.4); s.fired = 0; s.first = 0; } else s.release();
    for (const t = s.time; s.time < t + 5;) { s.magnet = 1; s.y = s.vy = 0; s.grounded = true; s.obstacles = []; s.firstObstacle = 0; s.step();
      for (const i of s.extra) if (i.from && i.from.t === 0.38) pos.set(i, 0); for (const i of pos.keys()) if (!pos.get(i) && !i.from) { pos.set(i, 1); made++; if (!i.got && Math.hypot(i.x - i.tx, i.y - i.ty) > 1) bad++; if (i.got && s.time - i.born < 0.37) eaten++; } }
    let got = [...pos.keys()].filter(i => i.got).length; console.log('พลุตอนมีแม่เหล็ก', id, 'กาง', made, 'กางไม่ครบ', bad, 'ถูกดูดเก็บ', got); assert(made > 100 && !bad && got > made * 0.5); } }

// พลังสีฟ้าหลังพุ่งจบ: เพิ่ม 10 หน่วย ไม่เกินหลอด หลอดเต็มก็ยังเห็นสีฟ้า ใช้หมดก่อนสีส้ม
{ const s = new Sim('ch33'); s.items = []; s.obstacles = []; s.mateWait = s.glow = Infinity; s.x = 1500; s.energy = 100; s.go('lance', 0.01); while (s.phase === 'lance') s.step(); const top = s.energy; assert(Math.abs(s.blue - 10) < 0.1 && Math.abs(top - 110) < 0.2);
  s.clock = -99; while (s.blue) { s.y = s.vy = 0; s.grounded = true; s.step(); } assert(Math.abs(top - s.energy - 10) < 0.1); s.energy = s.maxEnergy - 3; s.go('lance', 0); s.step(); assert(s.blue > 9.5 && s.blue < 10.1 && s.energy <= s.maxEnergy); }

// พุ่งแบบเวอร์ชันแก้: พลังลดเร็วแล้วแสงคืนให้เป็นสีฟ้า จบการพุ่งต้องไม่ขาดทุน ไม่ว่าเริ่มที่พลังเท่าไร
{ const out = []; for (const e of [5, 40, 150, 300]) { const s = new Sim('ch33'); s.mod = true; s.mateWait = s.glow = Infinity; s.items = []; s.obstacles = []; s.x = 1500; s.energy = e; s.go('lance', 6); let low = e, dip = 0, back = 0, had = e;
    while (s.phase === 'lance') { s.step(); assert(s.energy > 0 && s.blue <= s.energy); low = Math.min(low, s.energy); if (s.energy < had) dip += had - s.energy; had = s.energy; for (const v of s.events.splice(0)) { if (v === 'refill') back++; assert(v !== 'revive'); } }
    for (let i = 0; i < 3; i++) s.step(); out.push(`${e} ต่ำสุด ${low.toFixed(0)} จบ ${s.energy.toFixed(1)} ฟ้า ${s.blue.toFixed(0)} คืน ${back} ครั้ง`); assert(Math.abs(s.energy - e - 10) < 0.5 && !s.debt && back > 5 && (e < 40 || dip > 100)); }
  { const s = new Sim('ch33'); s.mod = true; s.mateWait = s.glow = Infinity; s.items = []; s.obstacles = []; s.x = 1500; s.energy = 150; s.go('lance', 6); while (s.debt < 10 || s.debt === undefined) s.step(); const all = s.energy + s.debt; s.resetSkill(); assert(Math.abs(s.energy - all) < 0.01 && !s.debt); }   // ถูกตัดกลางทางก็ได้คืน
  console.log('พลังตอนพุ่ง', out.join(' | ')); }

// เวอร์ชันแก้: ชนตอนตั้งหอกไม่เสียพลังและโล่ไม่แตก  ชนตอนมีโล่เสียพลังแล้วได้คืนครบเป็นสีฟ้าในแสงแรก พลังน้อยแค่ไหนก็ไม่ตาย
{ const make = (e, at) => { const s = new Sim('ch33'); s.mod = true; s.mateWait = s.glow = Infinity; s.items = []; s.x = 1500; s.energy = e; s.obstacles = [{ k: '2', half: 18, top: 80, x: 1500 + at, hit: 0, smash: false }]; s.firstObstacle = 0; return s; };
  { const s = make(200, 200); s.shield = true; s.go('aim', 0.8); while (!s.obstacles[0].smash) { assert(s.phase === 'aim'); s.step(); } assert(s.phase === 'aim' && s.shield && !s.hits && s.energy > 197 && !s.debt); }
  { const s = make(200, 200); s.mod = false; s.go('aim', 0.8); while (!s.hits) { assert(s.phase === 'aim'); s.step(); } }                 // แบบดั้งเดิมยังเจ็บเหมือนเดิม
  const out = []; for (const e of [10, 200]) { const s = make(e, 150); while (s.shield) s.step(); const t = s.time, low = s.energy; assert(low >= 1 && !s.hits); while (!s.events.includes('refill')) s.step(); while (s.debt > 0.5) s.step(); out.push(`${e} เหลือ ${low.toFixed(0)} คืนเป็น ${s.energy.toFixed(0)} ฟ้า ${s.blue.toFixed(0)} ใน ${(s.time - t).toFixed(2)} วิ`); assert(Math.abs(s.energy - e) < 2 && s.blue > (e > 50 ? 27 : 8) && s.time - t < 1.6); }
  console.log('ชนตอนมีโล่', out.join(' | ')); }

// วนด่าน: สองรอบต่อเนื่อง ของรอบใหม่ครบเท่าเดิม พื้นตรงกับรอบแรก ไม่มีเส้นชัย
{ const s = new Sim('ch33'); s.loop = true; const all = s.items.length, walls = s.obstacles.length; s.mateWait = Infinity; let laps = 0; s.x = LENGTH - 9000;
  while (!laps && s.time < 60) { s.step(); for (const e of s.events.splice(0)) if (e === 'lap') laps++; } assert(s.state === 'run' && laps === 1);
  const next = s.items.filter(i => i.x >= LENGTH - 1 && i.x < 2 * LENGTH).length; assert(next === all && s.obstacles.filter(o => o.x >= LENGTH).length === walls);
  for (let i = 0; i < LEVEL.length; i += 7) assert(s.tileAt((i + LEVEL.length + 0.5) * TILE) === LEVEL[i] || s.covers.size || s.fills.size || s.holes.size);
  s.x = 2 * LENGTH - 9000; while (laps < 2 && s.time < 200) { s.step(); for (const e of s.events.splice(0)) if (e === 'lap') laps++; } assert(s.state === 'run' && laps === 2 && s.items.length < all * 1.2); console.log('วนด่าน', laps, 'รอบ ของต่อรอบ', next); }

// พลังหมด: หยุดถามก่อน กดเล่นต่อแล้วอยู่จุดเดิม พลังเต็ม คะแนนอยู่ครบ
for (const id of Object.values(['ch33', 'ch28', 'ch37', 'ch529', 'ch530'])) { const s = new Sim(id); s.loop = s.ask = true; s.mateWait = Infinity; s.x = 9000; s.energy = 2; while (s.state === 'run' && s.time < 60) s.step(); assert(s.state === 'tired', id); const x = s.x, p = s.score; s.resume(); assert(s.state === 'run' && s.x === x && s.score === p && s.energy === s.maxEnergy); for (let i = 0; i < 240; i++) s.step(); assert(s.state === 'run' && s.x > x); }

// ฝูงหิ่งห้อย: โชว์ครบก่อนแล้วเพ็ทจึงเสกไอเทม ระหว่างโชว์ไม่ชน ไม่ตกหลุม
{ let shows = 0, got = 0, smash = 0, most = 0; for (let at = 20; at < LEVEL.length - 200; at += 97) { const s = new Sim('ch33'); s.mod = true; s.mateWait = Infinity; s.x = at * TILE; if (s.pitAt(s.x) || s.pitAt(s.x + 60)) continue; s.glow = 0; let from = 0, end = 0, gem = 0; const hits = () => s.hits;
    while (!gem && s.time < 22) { const was = s.showing, n = hits(), sc = s.phase; s.step(); if (s.showing) { assert(hits() === n && sc !== 'sunk'); } if (was && !s.showing) end = s.time; for (const e of s.events.splice(0)) { if (e === 'swarm') from = s.time; if (e === 'gem') gem = s.time; if (from && !end) { if (e.ev === 'smash') smash++; if (e.k) got++; } } if (s.phase === 'sunk') break; }
    if (end) { shows++; assert(Math.abs(end - from - 6.5) < 0.05); if (gem) { assert(gem > end); most = Math.max(most, gem - end); } } }
  console.log('ฝูงหิ่งห้อย โชว์', shows, 'พัง', smash, 'เก็บ', got, 'เสกช้าสุดหลังจบ', most.toFixed(2)); assert(shows > 25 && smash > 20 && got > 500); }

// ฉากตอนวนด่าน: รอบ 2 อยู่ฉากสุดท้ายต่อแล้วย้อนทีละฉากถึงฉากแรก รอบ 3 เดินหน้าใหม่ ไม่มีจุดไหนกระโดดข้ามฉาก
{ const { sceneAt } = require('./sim.js'), seen = []; let last = 0; for (let x = 60; x < 3 * LENGTH; x += TILE * 12) { const n = sceneAt(x); assert(Math.abs(n - last) <= 1); if (n !== last || !seen.length) seen.push(n); last = n; }
  assert(sceneAt(LENGTH + 100) === 12 && sceneAt(LENGTH + 39 * 12 * TILE) === 12 && sceneAt(2 * LENGTH - 100) === 0); console.log('ลำดับฉาก', seen.join(' ')); assert(seen.length === 37); }

// โชว์ของเพ็ทซ้อนกับการพุ่งได้: เริ่มโชว์ระหว่างพุ่ง และเริ่มพุ่งระหว่างโชว์ ทั้งคู่ครบเวลา  เกราะมาได้แม้มีโชว์หรือกำลังพุ่ง
{ const make = () => { const s = new Sim('ch33'); s.mod = s.loop = true; s.mateWait = Infinity; s.x = 9000; s.shieldWait = 99; return s; };
  for (const way of [0, 1]) { const s = make(); if (way) { s.glow = 0; s.clock = 15; } else { s.go('lance', 6); s.glow = 1; } let both = 0, show = 0, dash = 0; while (s.time < 12) { s.step(); assert(!s.hits && s.phase !== 'sunk'); if (s.showing) show += DT; if (s.dash) dash += DT; if (s.showing && s.dash) both += DT; if (s.time > 9 && !s.showing && !s.dash) break; s.glow = Math.max(s.glow, s.troop ? -9 : s.time > 3 ? 9 : -9); s.clock = s.time > 3 ? 0 : s.clock; }
    console.log('ซ้อนกัน', way, both.toFixed(1), 'โชว์', show.toFixed(1), 'พุ่ง', dash.toFixed(1)); assert(both > 3 && Math.abs(show - 6.5) < 0.1 && Math.abs(dash - 6) < 0.1); }
  const s = make(); s.shield = false; s.shieldWait = 0; s.glow = 0; let seen = 0; while (!s.shield && s.time < 12) { s.step(); if (s.showing && s.extra.some(i => i.k === 'T')) seen++; } assert(s.shield && seen); }

// เสกจากกลางวง: หลังโชว์ ไอเทมพุ่งเกิดกลางจอแล้วลอยลงมาให้วิ่งเก็บได้เอง  เกราะที่มาระหว่างโชว์ก็เกิดกลางวง
for (const k of ['J', 'T']) { const s = new Sim('ch33'); s.mod = s.loop = true; s.mateWait = Infinity; s.x = 9000; s.glow = 0; s.shield = k === 'J'; s.shieldWait = k === 'T' ? 1 : 99; let it = null, got = 0;
  while (s.time < 20 && !got) { s.clock = 0; s.step(); if (!it && (it = s.extra.find(i => i.k === k))) { assert(it.from && Math.abs(it.x - s.x - s.hub) < 20); assert(k === 'T' || !s.showing); } if (it && (k === 'J' ? s.blast : s.shield)) got = s.time - it.born; }
  console.log('เสกจากกลางวง', k, got.toFixed(2)); assert(got > 0.45 && got < 2); }

// เล่นต่ออัตโนมัติ: พลังหมดแล้ววิ่งต่อทันทีที่จุดเดิม เลือดเต็มเป็นสีฟ้า ไม่หยุดถาม แล้วสีฟ้าหมดก่อนเลือดปกติ
for (const id of ['ch33', 'ch28', 'ch37', 'ch529', 'ch530']) for (const mod of [false, true]) { const s = new Sim(id); s.mod = mod; s.loop = s.ask = s.auto = true; s.mateWait = Infinity; s.x = 9000; s.energy = 2; let lives = 0; while (s.time < 90) { const x = s.x; s.step(); assert(s.state === 'run' && s.energy > 0 && s.x >= x && s.blue <= s.energy + 1e-6); if (s.events.splice(0).includes('revive')) { lives++; assert(s.energy === s.maxEnergy && s.blue === s.maxEnergy); s.energy = s.blue = lives < 3 ? 2 : s.maxEnergy; } } assert(lives >= 3, id + lives); }

// เกจฟ้าไม่กลายเป็นเกจปกติเพราะสกิล: ใช้สกิลพิทาชิโอทั้งพุ่ง โชว์ และไอเทมพุ่ง ฟ้าเต็มหลอดต้องยังฟ้าทั้งหลอด  ผลัดตัวแล้วสัดส่วนสีฟ้าเท่าเดิม
for (const x of [9000, 60000, 150000]) { const s = new Sim('ch33'); s.mod = s.loop = s.ask = s.auto = true; s.mateWait = Infinity; s.x = x; s.energy = s.blue = s.maxEnergy; s.clock = 10; let dash = 0, show = 0, blast = 0; while (s.time < 60) { const was = s.energy - s.blue, calm = !s.phase && !s.blast && !s.showing; s.step(); if (s.dash) dash++; if (s.showing) show++; if (s.blast) blast++; const now = s.energy - s.blue; if (!calm) assert(now <= was + 0.01, 'ส้มเพิ่ม ' + now); } assert(dash && show && blast); }
{ const s = new Sim('ch33'); s.blue = s.energy = 200; s.setCookie('ch28'); assert(Math.abs(s.blue - s.energy) < 1e-6 && s.blue > 100); s.blue = s.energy / 2; s.setCookie('ch33'); assert(Math.abs(s.blue * 2 - s.energy) < 1e-6 && Math.abs(s.energy - 200) < 1e-6); }

// โหมดสู้บอส: บอสเจ็ดตัวมาตามลำดับ ล้มแล้วข้ามเข้าฉากใหม่ ทุกท่าหลบได้จริง ซอมบี้ลุกได้ครั้งเดียว
for (const id of ['ch37', 'ch33', 'ch28', 'ch529', 'ch530']) { const { BOSSES, RAID } = require('./sim.js'); let r = 77; const s = new Sim(id, () => (r = r * 48271 % 2147483647) / 2147483647); s.brave = s.loop = s.ask = s.mod = true; s.startRaid(); const who = [], scenes = []; let rose = 0, picked = 0, back = 0, was = 0;
  while (who.length < 8 && s.time < 330) { const f = s.foe, b = f && f.beam; let j = s.pitAt(s.x + 70), h = false;
    for (const c of s.canes) { const off = c.x - s.x; if (c.back) { back++; if (off < 0 && off > -130) j = true; } else if (off > -40 && off < (c.kind === 'big' ? 175 : 150)) c.kind === 'high' ? h = true : j = true; }
    if (b) { const at = RAID.warn - b.t; if (b.kind === 'low' ? at < 0.13 && at > -0.05 : at < 0.1 && at > -RAID.high) b.kind === 'low' ? j = true : h = true; } if (f && f.charge && f.charge.home === undefined && f.x > s.x && f.x - s.x < 330) j = true;
    for (const o of s.near(-60, 230)) if (o.hang) h = true; else if (o.x - s.x < 170) j = true;
    s.slide(h && !j); if (s.grounded && j) s.jump(); else if (!s.grounded && s.jumps < 2 && s.vy < 60 && (s.pitAt(s.x + 130) || s.near(0, 170).some(o => o.k === '3'))) s.jump();
    s.step(); assert(s.state === 'run' && Number.isFinite(s.x + s.y + s.score + s.energy) && s.x >= was, 'สะดุด'); was = s.x;
    for (const e of s.events.splice(0)) { if (e === 'boss') { who.push(s.foe.def.id); scenes.push(s.sceneAt(s.x)); } if (e === 'risen') { rose++; assert(s.foe.def.id === 'ch13'); } if (e.ev === 'perk') picked++; } }
  assert.deepEqual(who, [...BOSSES.map(b => b.id), 'ch01']); assert.deepEqual(scenes, [...BOSSES.map(b => b.scene), BOSSES[0].scene]); assert(new Set(BOSSES.map(b => b.scene)).size === 7 && rose === 1 && picked === 7 && back && s.hits <= 6, id + ' โดน ' + s.hits + ' ลุก ' + rose + ' เลือก ' + picked); console.log('สู้บอส', id, 'ครบ 7 ตัวใน', Math.round(s.time) + ' วิ โดน', s.hits); }

// โหมดสู้บอส: กติกาของท่าใหม่ทีละอย่าง (ลำแสง พุ่งชน เหยียบ โล่ ดูดเลือด พิฆาต ประตูเลือกพลัง)
{ const { BOSSES, RAID, FINISH } = require('./sim.js'), set = (n, id = 'ch37') => { const s = new Sim(id, () => 0.5); s.brave = s.loop = s.ask = true; s.startRaid(); s.beaten = n; s.arena.zones[0] = { x: 0, n, scene: BOSSES[n].scene }; while (!(s.foe && s.foe.mood === 'fight')) s.step(); Object.assign(s.foe, { wait: 99, rob: 99, call: 99 }); s.items = []; s.extra = []; s.canes = []; s.pets = []; s.petNext = 1e9; s.focus = 0; s.safe = 0; return s; };
  const beam = (kind, act) => { const s = set(4); s.foe.beam = { t: 0, kind, left: 1 }; while (s.foe.beam) { act(s, RAID.warn - s.foe.beam.t); s.step(); } return [s.hits, s.focus]; };
  assert.deepEqual(beam('low', () => {}), [1, 0]); assert.deepEqual(beam('high', () => {}), [1, 0]); assert.deepEqual(beam('low', (s, at) => { if (at < 0.13 && at > 0 && s.grounded) s.jump(); }), [0, 1]); assert.deepEqual(beam('high', (s, at) => s.slide(at < 0.1)), [0, 1]);
  const lunge = near => { const s = set(2), hp = s.foe.hp; s.foe.charge = {}; let steps = 0; while (s.foe.charge) { if (near && s.grounded && s.foe.charge.home === undefined && s.foe.x > s.x && s.foe.x - s.x < near) s.jump(); s.step(); steps += s.events.splice(0).filter(e => e.ev === 'step').length; } return { hits: s.hits, focus: s.focus, steps, lost: hp - s.foe.hp }; };
  const stand = lunge(0), hop = lunge(330), stomp = lunge(420); assert(stand.hits === 1 && !stand.focus && !hop.hits && hop.focus === 1, JSON.stringify([stand, hop])); assert(!stomp.hits && stomp.steps === 1 && stomp.focus === 1 && stomp.lost >= RAID.stomp, JSON.stringify(stomp));
  { const s = set(5); s.perks.guard = 1; s.focus = 3; s.struck(); assert(!s.hits && !s.perks.guard && s.focus === 3); s.foe.hp = 50; s.struck(); assert(s.hits === 1 && !s.focus && s.foe.hp > 50); }      // แวมไพร์ได้เลือดเมื่อเราเจ็บ
  for (const id of ['ch37', 'ch33', 'ch28', 'ch529', 'ch530']) { const s = set(1, id), hp = s.foe.hp = s.foe.max = 9999; s.skill = () => {}; for (let i = 0; i < RAID.need; i++) s.dodged(); assert(!s.focus && s.foe.stun === FINISH[id].stun && s.tosses.length === FINISH[id].n); for (let i = 0; i < 300; i++) s.step(); const dealt = hp - s.foe.hp; assert(Math.abs(dealt - FINISH[id].n * FINISH[id].hit * RAID.stunned) < 1, id + ' ' + dealt); }
  RAID.levels.forEach((y, i) => { const s = set(0); s.gate = { x: s.x + 5, list: ['power', 'guard', 'need'].map((k, n) => ({ k, y: RAID.levels[n] })), got: -1, t: 0 }; s.y = y - 60; s.vy = 0; s.grounded = !i; s.jumps = 1; s.step(); s.step(); assert(s.gate.got === i, 'ประตู ' + i); assert([s.perks.power === 1.25, s.perks.guard === 2, s.perks.need === RAID.need - 1][i]); });
  { const s = new Sim('ch37'); assert(!s.raid && s.perks.power === 1); s.brave = true; s.openArena(3000); s.enter(900, 0, false); assert(s.foe.def.id === 'ch01' && s.foe.max === 240); }
  // สกิลในโหมดสู้บอส: ทุกตัวต้องทำบอสเจ็บด้วยสกิลตัวเอง และของลอยบนจอไม่ล้น
  for (const id of ['ch37', 'ch33', 'ch28', 'ch529', 'ch530']) { const s = set(0, id), hp = s.foe.hp = s.foe.max = 9999; let most = 0; for (let i = 0; i < 30 * 120; i++) { s.energy = 300; s.foe.call = s.foe.wait = s.foe.rob = 99; s.items = []; s.step(); most = Math.max(most, s.extra.length); } assert(hp - s.foe.hp > 40 && most < 90, id + ' แรง ' + Math.round(hp - s.foe.hp) + ' ของ ' + most); console.log('สกิลใส่บอส 30 วิ', id, Math.round(hp - s.foe.hp), 'ของบนจอมากสุด', most); }
  // ระเบิดนำทาง: ลำแสงต่ำดันระเบิดขึ้นเป็นโค้งกระโดด ลำแสงสูงดึงลงแถวสไลด์
  for (const [kind, ok] of [['low', y => y > 140], ['high', y => y < 40]]) { const s = set(4); s.items = [-78, 0, 78].map(d => ({ k: '$', x: s.x + s.speed * 1.05 + d, y: 100, got: 0 })); s.foe.beam = { t: 0, kind, left: 1 }; for (let i = 0; i < 95; i++) s.step(); assert(s.items.filter(i => i.k === '$' && i.to !== undefined).length === 3 && s.items.filter(i => i.to !== undefined).every(i => ok(i.y)), kind); }
  // คริติคอล: สุ่มต่ำ = ติด แรงสองเท่า, สุ่มกลาง = ไม่ติด, เหยียบหัวติดเสมอ, แรงเล็ก ๆ ไม่ติด  และตัวเลขที่โชว์ตรงกับเลือดที่หายจริง
  for (const [r, kind, crit] of [[0.05, 'bomb', true], [0.5, 'bomb', false], [0.5, 'stomp', true], [0.05, 'skill', false]]) { const s = set(0), hp = s.foe.hp; s.rand = () => r; s.events = []; s.strikeFoe(10, kind); const e = s.events.find(e => e.ev === 'bossHit'); assert(e.crit === crit && Math.abs(hp - s.foe.hp - e.hit) < 1e-6 && (crit ? e.hit > 17 : e.hit < 11), kind + r); }
  // วนรอบ: บอสตัวที่ 8 กลับมาเป็นตัวแรก เลือดมากขึ้น เราเจ็บหนักขึ้นทุกรอบไม่มีเพดาน และหมดพลังแล้วจบจริง
  { const go = n => { const s = new Sim('ch37', () => 0.5); s.brave = s.loop = s.ask = true; s.startRaid(); s.beaten = s.bosses = n; s.arena.zones[0] = { x: 0, n, scene: BOSSES[n % 7].scene }; while (!(s.foe && s.foe.mood === 'fight')) s.step(); s.safe = 0; const had = s.energy; s.struck(); return { id: s.foe.def.id, max: s.foe.max, lost: had - s.energy, round: s.round, s }; }, all = [0, 7, 14, 21, 49].map(go);
    all.forEach((a, i) => { assert(a.id === 'ch01' && a.round === [0, 1, 2, 3, 7][i]); if (i) assert(a.max > all[i - 1].max && a.lost > all[i - 1].lost); }); const s = all[4].s; s.energy = 1; s.safe = 0; s.struck(); for (let i = 0; i < 400 && s.state === 'run'; i++) s.step(); assert(s.state === 'tired', s.state); console.log('วนรอบ เลือดบอส', all.map(a => a.max).join(' '), 'เจ็บครั้งละ', all.map(a => Math.round(a.lost)).join(' ')); }
  console.log('ท่าของโหมดสู้บอส ผ่าน'); }
