// The flight, stop by stop. Each stop: { id, when(f), run(f) }. A stop with nothing to tell about this person is left out.
const Story = (() => {
  const { esc, day, MON } = Data, S = Stage, W = () => S.W, H = () => S.H;
  const pose = (n, ms = 700, o) => Rig.fly(...S.spots()[n], ms, o);
  // between stops Banno never leaves: the cloud shoots up and Banno loops, darts or swoops at the glass
  let turn = 0;
  async function up(alt, to = 'home') {
    S.at = to; S.hush(); S.clear(); Sky.rise(alt, 1500); Sky.boost(1000, .95); Sound.whoosh(1.1); Rig.feel('idle'); const h = S.spots().home[2], k = turn++ % 3;
    if (k === 0) await S.guard(Rig.fly(W() * .5, H() * .42, h * 1.15, 820, { arc: W() * .34, spin: 1 }));
    else if (k === 1) { await S.guard(Rig.fly(W() * .2, H() * .3, h * .7, 430)); await S.guard(Rig.fly(W() * .82, H() * .44, h * .85, 460)); }
    else { await S.guard(Rig.fly(W() * .5, H() * .56, W() * 1.35, 560, { ease: 'in' })); S.flash('#eafcf6', 260); }
    await S.guard(pose(to, 560, { ease: 'back' })); Rig.squash(3);
  }
  const pop = (n, o) => { const [x, y] = S.mid(n); Sky.burst(x, y, o); }, slam = (n, o = {}) => { Sky.shake = Sky.RM ? 0 : .8; Sound.slam(); buzz(30); n && n.classList.add('slam'); n && pop(n, { n: 34, power: 1.2, stars: 8, ...o }); };
  // when nobody touches it for a while, Banno does it: fn every `every` ms after `first` ms of quiet
  const lazy = (el, first, every, fn) => { const run = S.run; let t = first; const f = (dt) => { if (run !== S.run || !el.isConnected) return S.tasks.delete(f); if (S.held) return; t -= dt * 1000; if (t <= 0) { t = every; if (fn() === false) S.tasks.delete(f); } }; S.tasks.add(f); return { touch() { t = Math.max(t, 2600); }, end() { S.tasks.delete(f); } }; };
  const sure = (n) => typeof n === 'number' && isFinite(n);

  const STOPS = [
    { id: 'met', when: (f) => f.first_met_year || f.newbie || f.met || Data.STORY[f.story_type], async run(f) {
      await up(.08); const y = f.first_met_year, n = f.friendship_years, nb = f.newbie, line = Data.STORY[f.story_kind] || Data.STORY[f.story_type];
      const met = f.met?.date ? `<p class="note">ปีนี้เจอกันวันแรก ${day(f.met.date)}${f.met.no ? `<br>เป็นคนที่ ${f.met.no} จาก ${f.met.of} คนที่ได้เจอในปี 2026` : ''}</p>` : '';
      if (y && n >= 1) { const c = S.put(`<p class="lead">ย้อนเวลากลับไปวันที่เราเจอกัน</p><p class="huge"><b>2026</b></p><p class="lead late">รู้จักกันมา ${n} ปีแล้ว</p><div class="late">${met}</div>`), b = $('b', c); Rig.feel('think'); await S.beat(500);
        Sky.boost(420, 1.7); await S.guard(S.count(b, 2026, y, 1700, 0, (k) => Sound.tick(40 - k * 40))); slam(b); c.classList.add('told'); Rig.feel('wow', 900); await S.beat(700); await S.say(n >= 10 ? `${n} ปี! นานจนเมฆก้อนนี้ยังไม่เกิดเลย` : n >= 5 ? `${n} ปีแล้วเหรอ เร็วเหมือนนั่งเมฆ` : `${n} ปีแล้วนะ และยังมีต่อ`, { mood: 'joy' }); }
      else if (nb) { const c = S.put(`<p class="lead">เพื่อนใหม่ของปี 2026 คนที่</p><p class="huge"><b>0</b></p><p class="lead late">จาก ${nb.of} คน</p><div class="late">${met}</div>`), b = $('b', c); await S.beat(400); await S.guard(S.count(b, 0, nb.no, 1100, 0, (k) => Sound.tick(k * 40))); slam(b); c.classList.add('told'); await S.beat(600); }
      else if (met) { const c = S.put(`<p class="lead">ปีนี้เราเจอกันวันแรก</p><p class="huge word"><b>${day(f.met.date)}</b></p>${f.met.no ? `<p class="lead late">เป็นคนที่ ${f.met.no} จาก ${f.met.of} คนที่ได้เจอ</p>` : ''}`); await S.beat(700); slam($('b', c)); c.classList.add('told'); }
      if (line) await S.say(line, { mood: 'wave' }); } },

    { id: 'guess', when: (f) => f.dump?.slots > 0, async run(f) {
      await up(.2); const n = f.dump.slots, far = Math.max(2, Math.round(n * .6)), set = [...new Set([n, n > far ? n - far : n + far * 2, n + far])].sort((a, b) => a - b), c = S.put(`<h2>ปีนี้เราอยู่ใน Dump<br>ด้วยกันกี่เฟรม</h2><div class="opts" data-own>${set.map((v) => `<button class="btn alt" data-v="${v}">${v}</button>`).join('')}</div>`, 'quiz');
      S.say('ทายซิ! ตอบถูกมีรางวัล', { stay: true, mood: 'think' });
      const pick = await S.guard(new Promise((ok) => { const z = lazy(c, 11000, 9999, () => { ok(null); return false; }); $$('button', c).forEach((b) => b.addEventListener('click', () => { z.end(); ok(b); }, { once: true })); }));
      const right = $(`[data-v="${n}"]`, c), won = pick === right; $$('button', c).forEach((b) => { b.disabled = true; b.classList.add(b === right ? 'yes' : 'no'); }); S.hush();
      if (won) { Sound.win(); buzz([20, 40, 20]); Rig.feel('joy', 2400); pop(right, { n: 50, power: 1.5, stars: 14, paper: 50 }); } else { Sound.soft(); Rig.feel('shy', 1800); pop(right, {}); }
      await S.beat(300); await S.say(won ? 'ถูกเป๊ะ! จำแม่นกว่าเราอีก' : pick ? `เกือบแล้ว จริง ๆ คือ ${n} เฟรม` : `เฉลยให้ก็ได้ ${n} เฟรม`);
      const m = f.facts?.m26 || [], has = m.filter(Boolean).length > 1, top = Math.max(...m, 1), best = m.indexOf(top), air = f.dump.airtime;
      const d = S.put(`<p class="lead">อยู่ด้วยกันใน Dump ปี 2026</p><p class="huge"><b>0</b><small>เฟรม</small></p>${has ? `<div class="towers" role="img" aria-label="จำนวนเฟรมแต่ละเดือน">${m.map((v, i) => `<i class="${i === best ? 'best' : ''}" style="--h:${v / top};--i:${i}"><em>${v || ''}</em><u></u><s>${i === best || (i % 3 === 0 && Math.abs(i - best) > 1) ? MON[i] : ''}</s></i>`).join('')}</div>` : ''}${sure(air) ? `<p class="note">คิดเป็น ${Number(air).toFixed(1)}% ของทั้งปี</p>` : ''}`);
      await S.guard(S.count($('b', d), 0, n, 1300, 0, (k) => Sound.tick(k * 30))); slam($('b', d), { stars: 4 }); await S.say(has ? `เดือนที่เจอกันบ่อยสุดคือ ${MON[best]} มีตั้ง ${top} เฟรม` : n === 1 ? 'เฟรมเดียว แต่หายากมากนะ' : 'ทุกเฟรมยังจำได้อยู่เลย'); } },

    { id: 'catch', when: () => true, async run(f) {
      await up(.32, 'mini'); const pics = f.pics.slice(0, 9), real = pics.length > 0, list = real ? pics : Array(6).fill(null), n = list.length, cols = n <= 4 ? 2 : 3;
      const c = S.put(`<h2>${real ? 'ความทรงจำลอยอยู่เต็มเลย' : 'ดาวตกลอยมาเต็มเลย'}</h2><div class="float" data-own style="--c:${n === 1 ? 1 : cols};--r:${Math.ceil(n / cols)}">${list.map((p, i) => `<button class="bub" style="--i:${i};--t:${(i * 37 % 11) - 5}deg" aria-label="แตะเพื่อเปิด">${p ? `<img src="${p.src}" alt="" style="object-position:${Data.focus(p.x)}% ${Data.focus(p.y)}%">` : '<img class="st" src="assets/mascot/sparkL.webp" alt="">'}</button>`).join('')}</div>`, 'wide');
      S.say(real ? (f.old ? 'รูปเก่าของเราทั้งนั้น แตะให้แตกเลย' : 'แตะฟองให้แตก รูปของเราอยู่ข้างใน') : 'ช่วยกันแตะเก็บดาวให้ครบนะ', { stay: true, mood: 'wave' });
      let k = 0; const bs = $$('.bub', c); await S.guard(new Promise((ok) => { const hit = (b, mine) => { if (b.classList.contains('open')) return; b.classList.add('open'); Sound.note(k); buzz(12); pop(b, { n: 16, stars: 4, power: .7 }); k++; if (mine) z.touch(); if (k === 3) Rig.feel('joy', 900); if (k === n) { z.end(); setTimeout(ok, 350); } };
        const z = lazy(c, 5200, 480, () => { const b = bs.find((q) => !q.classList.contains('open')); if (!b) return false; hit(b); }); bs.forEach((b) => b.addEventListener('pointerdown', () => hit(b, true))); }));
      Sound.win(); Rig.feel('joy', 2000); c.classList.add('all'); pop($('.float', c), { n: 40, power: 1.6, stars: 12, paper: 40 }); await S.say(real ? (n === 1 ? 'ได้มาหนึ่งใบ เก็บไว้อย่างดีเลย' : `ครบ ${n} รูปแล้ว ดูให้เต็มตาก่อน`) : 'ครบแล้ว! ได้ดาวมาเต็มกระเป๋า'); if (real) await S.wait(1500); } },

    { id: 'partner', when: (f) => f.facts?.partner?.who?.length && f.partnerPic, async run(f) {
      await up(.42, 'mini'); const p = f.facts.partner, who = p.who[0], q = f.partnerPic;
      const c = S.put(`<h2>คุณออกเฟรมคู่กับใครบ่อยสุด</h2><div class="scr" data-own><img src="${q.src}" alt="" style="object-position:${Data.focus(q.x)}% ${Data.focus(q.y)}%"><canvas></canvas></div><p class="lead late">${esc(who.name)}</p><p class="note late">อยู่เฟรมเดียวกัน ${who.n} ครั้ง${p.who.length > 1 ? `<br>รองลงมา ${p.who.slice(1, 3).map((w) => `${esc(w.name)} ${w.n}`).join(', ')}` : ''}</p>`, 'wide');
      S.say('มีเมฆบังอยู่ ถูออกให้หน่อย', { stay: true, mood: 'think' });
      const cv = $('canvas', c), box = $('.scr', c), w = box.clientWidth, h = box.clientHeight, x = cv.getContext('2d'); cv.width = w; cv.height = h; const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#dff8f1'); g.addColorStop(1, '#7ccdc5'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { x.globalAlpha = .55; x.drawImage(Sky.cloud(i % 3, '#eafcf6', '#8fdad0', '#4aa7a6'), (i % 3) * w * .34 - w * .16, Math.floor(i / 3) * h * .34 - 10, w * .62, w * .31); } x.globalAlpha = 1; x.globalCompositeOperation = 'destination-out'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = w * .24;
      await S.guard(new Promise((ok) => { const seen = new Set(); let last = null, off = 0, a = 0; const rub = (px, py) => { x.beginPath(); x.moveTo(...(last || [px, py])); x.lineTo(px + .1, py); x.stroke(); last = [px, py]; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if (Math.hypot((i + .5) * w / 8 - px, (j + .5) * h / 8 - py) < w * .15) seen.add(i * 8 + j); if (performance.now() - off > 70) { off = performance.now(); Sound.scratch(); const r = box.getBoundingClientRect(); Sky.burst(r.left + px, r.top + py, { n: 3, stars: 0, power: .4 }); } if (seen.size > 34) { z.end(); cv.classList.add('gone'); ok(); } };
        const z = lazy(c, 5200, 16, () => { a += .011; const k = a * 5 % 1, row = Math.floor(a * 5); rub(w * (row % 2 ? 1 - k : k), h * (.1 + a * .85)); }), at = (e) => { const r = box.getBoundingClientRect(); return [(e.clientX - r.left) * w / r.width, (e.clientY - r.top) * h / r.height]; };
        box.addEventListener('pointerdown', (e) => { last = null; box.setPointerCapture(e.pointerId); z.touch(); rub(...at(e)); }); box.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') { z.touch(); rub(...at(e)); } }); box.addEventListener('pointerup', () => { last = null; }); }));
      Sound.win(); buzz([20, 40, 20]); Rig.feel('wow', 900); c.classList.add('told'); pop(box, { n: 46, power: 1.5, stars: 12, paper: 30 }); await S.beat(500); await S.say(`${who.name}นี่เอง! คู่นี้ ${who.n} เฟรมเลยนะ`, { mood: 'joy' }); await S.wait(900); } },

    { id: 'rank', when: (f) => f.dump?.slots > 0 && sure(f.dump.rank), async run(f) {
      await up(.5); const r = f.dump.rank, n = f.dump.total_people, p = f.prev?.rank, c = S.put(`<p class="lead">อันดับคนที่อยู่ใน Dump บ่อยที่สุด</p><p class="huge big"><small>#</small><b>${n}</b></p><p class="note late">จากทั้งหมด ${n} คน</p>`), b = $('b', c);
      await S.say('จับแน่น ๆ จะพุ่งขึ้นไปดูอันดับแล้ว', { mood: 'stars' }); Sky.ruler = 1; Sky.rise(.62, 3000); Sky.boost(1500, 2.5); Sound.charge(2.4); Sound.lift(2); const s = S.spots().home; Rig.fly(W() / 2, H() * .7, s[2] * .86, 2300, { arc: 26 }); let last = 0;
      await S.guard(S.count(b, n, r, 2600, 0, (k) => { Sky.shake = Sky.RM ? 0 : .12 + k * .2; if (performance.now() - last > 55) { last = performance.now(); Sound.tick(k * 60); } })); Sky.boost(0, .1); Sky.v = 14; Sky.ruler = 0; Sound.lift(1); S.flash('#fff3cf'); slam(b, { n: 60, power: 1.7, stars: 16, paper: r <= 10 ? 70 : 0 }); c.classList.add('told'); if (r <= 3) { Sky.firework(); Sky.firework(); } pose('home', 600, { ease: 'back' }); await S.beat(600);
      await S.say(r === 1 ? 'ที่หนึ่ง! ไม่มีใครอยู่สูงกว่านี้แล้ว' : r <= 10 ? `ติด Top 10 เลย อันดับ ${r}!` : p && r < p ? `ปีก่อนอันดับ ${p} ปีนี้ขึ้นมาตั้ง ${p - r} อันดับ` : `อันดับ ${r} วิวตรงนี้สวยนะ`, { mood: 'joy' }); if (p && r <= 10 && r < p) await S.say(`ปีก่อนยังอยู่อันดับ ${p} อยู่เลย`); } },

    { id: 'facts', when: (f) => facts(f).length > 0, async run(f) {
      await up(.66); S.say('มีเรื่องเล็ก ๆ ที่แอบนับไว้ให้', { mood: 'wave', stay: true }); const L = facts(f);
      for (const [i, [big, unit, line]] of L.entries()) { const c = S.put(`<p class="lead">${line}</p><p class="huge ${/^#?\d+$/.test(big) ? '' : 'word'}"><b>${esc(big)}</b>${unit ? `<small>${unit}</small>` : ''}</p>`, i % 2 ? 'fromR' : 'fromL'); await S.beat(280); Sound.note(i + 2); pop($('b', c), { n: 18, stars: 5 }); Rig.squash(3); if (i === 1) S.hush(); await S.wait(2300); } S.hush(); } },

    { id: 'worlds', when: (f) => (f.universe_names || []).length >= 2, async run(f) {
      await up(.74); const U = f.universe_names.slice(0, 6), c = S.put(`<h2>เราเจอกันมาแล้ว<br>${f.universes > U.length ? f.universes : U.length} จักรวาล</h2><div class="isles">${U.map((u, i) => `<span style="--i:${i}">${esc(u)}</span>`).join('')}</div>`); await S.beat(500);
      for (const [i, n] of $$('.isles span', c).entries()) { n.classList.add('on'); Sound.note(i); pop(n, { n: 10, stars: 2, power: .6 }); await S.beat(330); } await S.say(U.length >= 4 ? 'ไปที่ไหนก็เจอกัน บังเอิญไปไหม' : 'คนละที่ แต่ก็ยังเจอกันอยู่ดี', { mood: 'joy' }); } },

    { id: 'awards', when: (f) => Data.awards(f).length > 0, async run(f) {
      await up(.82); const L = Data.awards(f).slice(0, 3); Sky.dimTo = .45;
      for (const [i, a] of L.entries()) { const c = S.put(`<div class="prize ${a.gold ? 'gold' : 'ice'}"><div class="rays"></div><button class="egg" data-own aria-label="แตะเพื่อเปิดดาวรางวัล"><img src="assets/mascot/sparkL.webp" alt=""></button><div class="won"><span>${a.by ? 'Banno Award' : a.gold ? 'รางวัลสีทอง' : 'รางวัลสีฟ้า'}</span><b class="${a.t.length > 40 ? 'xl' : a.t.length > 22 ? 'l' : ''}">${esc(a.t)}</b>${a.d ? `<p>${esc(a.d)}</p>` : ''}</div></div>`, 'wide2'), egg = $('.egg', c), pz = $('.prize', c);
        S.say(i === 0 ? 'มีของขวัญในดาว แตะแรง ๆ ให้แตก' : i === L.length - 1 ? 'ดวงสุดท้ายแล้ว!' : 'ยังมีอีกดวง', { stay: true, mood: 'stars' });
        await S.guard(new Promise((ok) => { let k = 0; const z = lazy(c, 4200, 620, () => hit()), hit = (mine) => { if (k >= 3) return false; k++; egg.style.setProperty('--k', k); egg.classList.remove('hit'); void egg.offsetWidth; egg.classList.add('hit'); Sound.crack(k); buzz(15 * k); pop(egg, { n: 8 * k, stars: 2 * k, power: .5 + k * .2 }); if (mine) z.touch(); if (k === 3) { z.end(); ok(); } }; egg.addEventListener('pointerdown', () => hit(true)); }));
        Sound.charge(.55); egg.classList.add('last'); await S.beat(560); S.flash(a.gold ? '#fff0b8' : '#c9f6ff', 600); pz.classList.add('open'); Sky.shake = Sky.RM ? 0 : 1; Sound.win(); Sound.slam(); buzz([30, 40, 60]); pop(pz, { n: 80, power: 1.9, stars: 18, paper: 60, colors: a.gold ? ['#ffd564', '#fff3cf', '#ff9e7a'] : ['#9fe8ff', '#fff', '#7fd6ce'] }); Rig.feel('joy', 2600); S.hush(); await S.wait(3000); }
      Sky.dimTo = 0; const h = (f.hall || []).slice(0, 5); if (h.length) { S.put(`<h2>รางวัลที่เคยได้</h2><ol class="hall">${h.map((q, i) => `<li style="--i:${i}"><em>${q.year}</em>${esc(q.title.replace(/^Banno Award:\s*/, ''))}</li>`).join('')}</ol>`); Sound.soft(); await S.say('ของเก่าก็ยังเก็บไว้ครบ', { mood: 'wave' }); await S.wait(900); } } },

    { id: 'dump', when: (f) => f.cells.length > 0, async run(f) {
      for (const pg of [0, 1]) { const L = Data.page(f, pg); if (!L.length) break; if (!pg) await up(.88, 'mini'); const n = L.length, few = n < 6, R = few ? [] : Data.rows(n, W(), H()); let k = 0;
        const cell = (q, i, st) => `<i style="--i:${i};${st}"><img src="${q.src}" alt="" style="object-position:${Data.focus(q.x)}% ${Data.focus(q.y)}%"></i>`, all = f.cells.length >= 48;
        const c = S.put(`${few ? `<h2>Dump ของเรา</h2><div class="prints n${n}">${L.map((q, i) => cell(q, i, `--t:${[-4, 3, -2, 4, -3][i]}deg`)).join('')}</div>` : `<div class="wall">${R.map((m) => `<div>${Array.from({ length: m }, () => cell(L[k], k++, '')).join('')}</div>`).join('')}</div><p class="tag"><b>Dump ของเรา${all ? ` ${pg + 1}/2` : ''}</b>${Data.span(L)}</p>`}`, few ? 'wide' : 'full');
        for (let i = 0; i < Math.min(n, 12); i++) { Sound.tick(i * 5); await S.beat(60); } Sound.win(); if (pg) { await S.wait(4200); break; } await S.say(few ? 'น้อยแต่ครบทุกรูปนะ' : 'นี่ไง ทั้งหมดที่ผ่านมาของเรา', { mood: 'joy' }); await S.wait(few ? 1200 : 2600); } } },

    { id: 'finale', when: () => true, async run(f) {
      await up(.9); S.clear(); Sound.lift(1); await S.say('ถึงยอดฟ้าแล้ว คืนสุดท้ายของปี ต้องมีพลุ', { mood: 'stars' });
      const c = S.put('<p class="hint2">แตะตรงไหนก็ได้บนฟ้า เพื่อจุดพลุ</p>', 'pad'); let n = 0; const run = S.run, hit = (e) => { if (run !== S.run) return; n++; Sky.firework(e.clientX, Math.max(70, e.clientY), n % 4, 1); Sound.whoosh(.5); buzz(8); if (n === 4) Rig.feel('joy', 1500); }; c.dataset.own = 1; c.addEventListener('pointerdown', hit);
      const z = lazy(c, 1300, 1000, () => { Sky.firework(); }); await S.beat(8500); z.end(); c.removeEventListener('pointerdown', hit); Sky.dimTo = .3; Sound.lift(2); Rig.feel('wow');
      for (const k of [3, 2, 1]) { const d = S.put(`<p class="huge big"><b>${k}</b></p>`); await S.beat(60); slam($('b', d), { stars: 3 }); await S.beat(790); } S.clear(); S.flash('#fff3cf', 700); Sky.shake = Sky.RM ? 0 : 1; Sound.win(); Rig.feel('joy');
      Sky.spell(f.name, H() * .3, Math.min(W() * .86, 460), [innerWidth / 2, H() * .36]); for (let i = 0; i < 7; i++) { Sky.firework((i % 2 ? .82 : .18) * innerWidth + (i * 53 % 60) - 30, H() * (.14 + (i * 29 % 30) / 100), i % 4, .85); await S.beat(430); }
      S.say(f.message || `ขอบคุณที่อยู่ในปี 2026 ของเรานะ ${f.name}`, { stay: true, mood: 'wave' }); await S.wait(4600); S.hush(); Sky.unspell(); Sky.dimTo = 0; Sky.rise(1, 3400); Sky.sunTo = 1; Sound.lift(1); await S.beat(1300);
      const d = S.put(`<p class="lead">สวัสดีปีใหม่ล่วงหน้า</p><p class="huge big"><b>2027</b></p>${f.wish_next ? `<p class="lead">${esc(f.wish_next)}</p>` : ''}`, 'dawn'); await S.beat(250); slam($('b', d), { n: 50, stars: 14, paper: 60 }); await S.say('พระอาทิตย์ขึ้นแล้ว ปีหน้าบินด้วยกันอีกนะ', { mood: 'joy' }); await S.wait(900); } },
  ];

  function facts(f) { const F = f.facts || {}, c = f.card, L = [];
    if (F.duo) L.push([`${F.duo}`, 'เฟรม', 'รูปที่มีแค่เราสองคน']); if (F.streak >= 2) L.push([`${F.streak}`, 'เดือน', 'อยู่ใน Dump ติดกันนานสุด']); if (F.crew >= 3) L.push([`${F.crew}`, 'คน', 'เฟรมที่คนเยอะที่สุดของเรา']); if (F.first) L.push([Data.ym(F.first), '', 'เฟรมแรกที่เจอกันใน Dump']);
    if (c?.collector_number) L.push([`#${c.collector_number}`, '', `ผู้สะสมการ์ด จากทั้งหมด ${c.total_collectors} คน`]); for (const m of (f.moments || []).slice(0, 2)) L.push([m.title, '', `จำได้ไหม ${day(m.date)}`]); return L.slice(0, 5); }
  return { STOPS, up, pose, slam, pop };
})();
