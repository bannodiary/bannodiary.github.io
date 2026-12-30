// Starts everything: one clock for the whole page, the name screen, the stops one after another, and the last page.
(() => {
  const S = Stage, { esc, store } = Data, q = new URLSearchParams(location.search), hud = $('#hud'); let film = null, list = [], got = 0;
  S.size(); Rig.at(...S.spots().hero); Rig.show(false); S.onsize = () => { if (!Rig.tw) { const n = S.at || 'hero'; Rig.at(...S.spots()[n]); } };

  // ── the clock ──
  let last = performance.now(); const loop = (now) => { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (document.hidden) return; const dt = Math.min(.05, Math.max(.001, raw)); for (const f of [...S.tasks]) f(dt); S.tick(dt); Rig.frame(dt); S.place(); Sky.frame(dt); }; requestAnimationFrame(loop);
  Sky.onOpen = () => Sound.boom();

  // ── the page never zooms, however it is tapped ──
  for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  let tapT = 0; document.addEventListener('touchend', (e) => { const n = Date.now(); if (n - tapT < 320 && !e.target.closest('button,input,a,.run')) e.preventDefault(); tapT = n; }, { passive: false });

  // ── tap = next line, hold = stop and look ──
  let down = 0, hold = 0; addEventListener('pointerdown', (e) => { if (e.target.closest('button,input,a,[data-own]')) return; down = performance.now(); clearTimeout(hold); if (!hud.hidden) hold = setTimeout(() => { S.held = true; document.body.classList.add('held'); }, 380); });
  const free = () => { clearTimeout(hold); if (S.held) { S.held = false; document.body.classList.remove('held'); down = 0; } }; addEventListener('pointercancel', free);
  addEventListener('pointerup', (e) => { const was = S.held; free(); if (was || !down || hud.hidden || e.target.closest('button,input,a,[data-own]')) return; down = 0; S.skip(); });
  addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('keydown', (e) => { if (!hud.hidden && (e.key === ' ' || e.key === 'ArrowRight') && !e.target.closest('button,input')) { e.preventDefault(); S.skip(); } });
  $('.r-hit').addEventListener('click', () => { Sound.start(); Rig.feel(['joy', 'wow', 'shy', 'stars'][Math.floor(Math.random() * 4)], 1300); Sound.note(Math.floor(Math.random() * 6)); buzz(10); const [x, y] = S.mid(Rig.el); Sky.burst(x, y, { n: 18, stars: 6 }); });
  const mute = $('#mute'), setMute = (v) => { Sound.on = !v; mute.classList.toggle('off', v); store.set('bw26-2.mute', v); }; setMute(!!store.get('bw26-2.mute')); mute.addEventListener('click', () => { Sound.start(); setMute(Sound.on); }); $('#quit').addEventListener('click', () => { location.href = location.pathname; });

  // threads of light turning round what the page is about
  const ring = (el, v) => setTimeout(() => { if (el.isConnected && !el.closest('.leave')) Sky.swirl(v, innerWidth / 2, S.mid(el)[1]); }, 950); // once the page has settled

  // ── the first page: a name and the postcard, all on one page ──
  const find = (() => { const m = new Map(); return (n) => { let o = m.get(n); if (!o) { m.set(n, o = {}); o.p = Data.find(n).then((L) => (o.L = L), (e) => { m.delete(n); throw e; }); o.p.catch(() => {}); } return o; }; })(); // looked up while they type, so a touch can open the camera at once
  function land(msg = '') {
    Rig.show(false); S.at = 'hero'; Sky.liveTo = 1; setTimeout(() => Scan.ready().catch(() => {}), 1200);
    const c = S.put(`<p class="eye">GLORY &amp; BANNO AWARD 2026</p><h1>2026 Wrapped</h1><div class="front" aria-hidden="true">${Story.moon()}<div class="fan"><img src="assets/cards/gold-gentle.webp" alt=""><img src="assets/cards/ywc-wink.webp" alt=""><img src="assets/cards/blue-smile.webp" alt=""><i></i></div></div><form data-own><input id="nick" maxlength="24" placeholder="พิมพ์ชื่อเล่นของคุณ" aria-label="ชื่อเล่นของคุณ" autocomplete="nickname" enterkeyhint="done"></form><p class="msg" role="status">${msg}</p><div class="hits" data-own></div><div class="col"><button class="btn shoot">สแกนโปสการ์ด</button><button class="btn alt album">เลือกรูปจากอัลบั้ม</button></div><div class="ways"><button class="link pass">ไม่มีการ์ด ไปต่อเลย</button><a class="link" href="?c=demo-regular">ดูตัวอย่าง</a></div>`, 'land'), i = $('input', c), say = $('.msg', c), hits = $('.hits', c); ring($('.front', c), .7);
    let busy = false, who = null, typing = 0; const same = (n) => film && n === film.name; i.value = film ? film.name : store.get('bw26-2.nick') || ''; if (i.value && !film) find(i.value.trim());
    const tell = (t) => { say.textContent = t; }, stop = (t) => { busy = false; document.body.classList.remove('busy'); if (t) { Sound.soft(); tell(t); } };
    // nobody by that name, or more than one: say so and let them choose; then go on with what they were doing
    const ask = (n, L, next) => { if (!L.length) { hits.innerHTML = ''; stop('ยังไม่เจอชื่อนี้ อาจต้องใช้ชื่อที่โกลรี่ตั้งให้ ลองทักมาที่ DM หน่อยนะ'); return; } i.blur(); tell(`มีคนชื่อนี้ ${L.length} คน คุณคือคนไหน`); hits.innerHTML = L.map((h) => `<button class="btn alt" data-t="${esc(h.t)}">${esc(Data.spell(n, h))}<small>${esc(h.o || '')}</small></button>`).join(''); hits.scrollIntoView({ block: 'nearest' });
      hits.onclick = (e) => { const t = e.target.closest('[data-t]'); if (!t || busy) return; who = t.dataset.t; hits.innerHTML = ''; tell(''); next(); }; };
    async function go(how) { if (busy) return; Sound.start(); const n = i.value.trim(); if (!n) { tell('พิมพ์ชื่อเล่นก่อนนะ'); return i.focus(); }
      store.set('bw26-2.nick', n); const known = who || same(n) ? null : find(n).L; if (known && known.length !== 1) return ask(n, known, () => go(how));
      busy = true; tell(''); let p = null; if (how) { p = await how(); if (!p) return stop(); } document.body.classList.add('busy');
      if (!who && !same(n)) { let L; try { L = await find(n).p; } catch { return stop('ต่อเน็ตไม่ได้ ลองใหม่อีกครั้งนะ'); } if (L.length !== 1) { stop(); return ask(n, L, () => go(how && (async () => p))); } who = L[0].t; }
      if (who && !(await load(who, n))) { who = null; return stop('ต่อเน็ตไม่ได้ ลองใหม่อีกครั้งนะ'); } document.body.classList.remove('busy'); i.blur();
      if (!how) { Rig.at(S.W / 2, S.H * 1.25, S.spots().hero[2] * .7); Rig.show(true); return gate(); }
      const at = await Scan.look(p); if (!at) { Sound.soft(); return land('ยังไม่เห็นการ์ดชัด ๆ ลองให้เห็นทั้งใบ หรือไปต่อได้เลย'); } own(at.card); store.set('bw26-2.card', { t: film.token, id: at.card }); out(at); }
    i.addEventListener('input', () => { who = null; tell(''); hits.innerHTML = ''; clearTimeout(typing); const n = i.value.trim(); if (n) typing = setTimeout(() => find(n), 300); });
    $('form', c).addEventListener('submit', async (e) => { e.preventDefault(); i.blur(); const n = i.value.trim(); if (!n || busy || who || same(n)) return; const done = () => tell('เจอแล้ว สแกนโปสการ์ดต่อได้เลย'); try { const L = await find(n).p; if (n !== i.value.trim() || busy) return; if (L.length === 1) done(); else ask(n, L, done); } catch { stop('ต่อเน็ตไม่ได้ ลองใหม่อีกครั้งนะ'); } });
    $('.shoot', c).addEventListener('click', () => go(Scan.shoot)); $('.album', c).addEventListener('click', () => go(Scan.album)); $('.pass', c).addEventListener('click', () => go(null));
  }
  async function load(t, typed) { if (typed) store.set('bw26-2.as', { t, n: typed }); const as = store.get('bw26-2.as'); try { film = await Data.load(t.replace(/[^\w-]/g, '')); } catch { return false; }
    if (film.mode === 'memorial') { location.href = `../wrapped2026/?c=${encodeURIComponent(film.token)}`; return S.dead(); } // a quiet film stays in the quiet version
    const was = film.nickname.replace(/\s*\(.*?\)\s*/g, ' ').trim() || film.nickname; film.name = (as?.t === film.token && as.n) || was; const card = store.get('bw26-2.card'); if (card?.t === film.token) own(card.id);
    for (const a of [film.achievements, film.hall].flat()) if (was.length > 2 && a?.title) a.title = a.title.replaceAll(was, film.name); // their award carries the name as they write it
    history.replaceState(null, '', `?c=${encodeURIComponent(film.token)}${q.get('at') ? '&at=' + q.get('at') : ''}`); return true; }
  async function open(t) { if (!(await load(t))) return land('ไม่เจอเรื่องราวนี้ ลองพิมพ์ชื่อเล่นแทนนะ'); if (q.get('at')) gate(); else land(); }
  // the postcard lets Banno out, whichever card it is. Only campers were given the camp's cards, so that card says where they come from. (Some campers got a plain one: their film knows it anyway)
  function own(id) { film.scan = id; if (!film.camp || film.camp.scan) film.camp = /^ywc/.test(id || '') ? { name: 'YWC21', scan: true } : null; }
  // Banno climbs out of the card on the photo, then jumps right up to the viewer
  async function out(at) { const w = Math.max(90, Math.min(S.W * .8, at.w * .86)), x = at.x - S.left; S.at = 'hero'; S.clear(); Rig.at(x, at.y + w * .12, w * .22); Rig.show(true); Rig.feel('wow'); Sound.charge(.9); S.flash('#fff1c9', 1500);
    await S.guard(Rig.fly(x, at.y - w * .06, w * .85, 620, { ease: 'back' })); Scan.dive(at); Sound.win(); buzz([20, 40, 60]); Sky.burst(at.x, at.y, { n: 60, power: 1.8, stars: 16, paper: 30 }); if (at.card === 'golden-glory') for (let i = 0; i < 4; i++) Sky.firework(innerWidth * (i % 2 ? .8 : .2), S.H * (.16 + i * .1), 0, .9, i * .16);
    await S.guard(Rig.fly(S.W / 2, S.H * .52, Math.min(S.W * 1.3, S.H * .7), 640, { ease: 'back' })); Rig.squash(-8); Sound.whoosh(.8); await S.beat(520); gate(); }

  // ── ready to go, under the arch of light ──
  const arch = () => `<svg class="arch" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="ar" x2="0" y2="1"><stop stop-color="#fff4cf"/><stop offset=".55" stop-color="#ffd873" stop-opacity=".7"/><stop offset="1" stop-color="#cdbbff" stop-opacity="0"/></linearGradient><radialGradient id="ag" cy=".42"><stop stop-color="#fff1c9" stop-opacity=".6"/><stop offset=".5" stop-color="#b9b4ff" stop-opacity=".22"/><stop offset="1" stop-color="#b9b4ff" stop-opacity="0"/></radialGradient></defs><ellipse cx="195" cy="420" rx="230" ry="340" fill="url(#ag)"/>${[[170, 1.4, .5], [146, 2.4, .85], [124, 1, .5], [104, .8, .35]].map(([r, w, o]) => `<path class="a" d="M${195 - r} 760V${206 + r}A${r} ${r} 0 0 1 ${195 + r} ${206 + r}V760" fill="none" stroke="url(#ar)" stroke-width="${w}" opacity="${o}"/>`).join('')}<path class="run" d="M49 760V352A146 146 0 0 1 341 352V760"/><path class="run r2" d="M341 760V376A146 146 0 0 0 49 376V760"/>${Array.from({ length: 13 }, (_, i) => { const x = (i - 6) * 62; return `<path d="M${195 + x * .22} 610L${195 + x} 900" stroke="#ffe9b0" stroke-width=".8" opacity="${.42 - Math.abs(i - 6) * .05}"/>`; }).join('')}</svg>`;
  function gate() {
    S.at = 'hero'; Rig.show(true); Rig.feel('wave'); if (q.get('at')) Rig.at(...S.spots().hero); Rig.fly(...S.spots().hero, 1300, { ease: Rig.w > S.spots().hero[2] ? 'io' : 'back' }); const c = S.put(`${arch()}<h1>พร้อมไหม ${esc(film.name)}</h1><p class="lead">${film.scan === 'golden-glory' ? 'การ์ดสีทองใบนี้ มีฉากพิเศษซ่อนอยู่ด้วยนะ' : /^ywc/.test(film.scan || '') ? 'ยินดีต้อนรับชาว YWC21<br>เมฆก้อนนี้รอพาคุณไปดูปี 2026' : 'เมฆก้อนนี้รอพาคุณไปดูปี 2026'}</p><div class="sp"></div><p class="note from">เนื้อหาทั้งหมดมาจาก DUMP ที่ลงใน IG และแท็กชื่อด้วยมือ ไม่ได้ใช้ AI แท็กภาพ สแกนหน้า หรือใส่ข้อมูล ถ้าชื่อหรือรูปไหนแท็กผิด ต้องขออภัยด้วยน้า</p><button class="btn go">ขึ้นเมฆเลย</button>`, 'gate'); Sky.liveTo = 1; Sky.swirl(.7, innerWidth / 2, S.spots().hero[1]);
    $('.go', c).addEventListener('click', async (e) => { e.currentTarget.disabled = true; Sound.start(); Sound.note(4); document.body.classList.add('busy'); await Promise.all([Promise.race([film.ready, new Promise((r) => setTimeout(r, 9000))]), document.fonts.ready]); document.body.classList.remove('busy'); play(q.get('at')); }, { once: true });
  }

  // ── the flight ──
  async function play(at) {
    S.stop(); const run = S.run; Sky.clear(); Sky.liveTo = .4; S.at = 'home'; list = Story.STOPS.filter((s) => { try { return s.when(film); } catch { return false; } }); got = 0; hud.hidden = false; $('#stars').innerHTML = list.map(() => `<li>${Story.spark('#fff')}</li>`).join('');
    let i = at ? Math.max(0, at === 'end' ? list.length : list.findIndex((s) => s.id === at)) : 0; for (let k = 0; k < i; k++) star(k, true);
    if (!i) await S.guard(launch(run)); if (run !== S.run) return;
    for (; i < list.length; i++) { S.at = 'home'; S.earn = () => { S.earn = null; star(i); }; await list[i].run(film); if (run !== S.run) return; S.earn?.(); } // a stop may light its star before it ends
    end();
  }
  // the stars of this year burst out of Banno and fill the whole sky, big ones near and small ones far, then dash off up to be caught
  function flock(n) {
    const w = innerWidth, cx = w / 2, [, by, bw] = S.spots().talk, k = Math.min(1.15, Math.max(.8, S.W / 400)), rnd = (a, b) => a + Math.random() * (b - a), L = [], more = Math.round((w > 700 ? 46 : 30) * Math.max(.6, Sky.q));
    // never over Banno, the speech bubble or the buttons
    const free = (x, y, r) => y > 60 + r && y < S.H - r && ((x - cx) / (bw * .56 + r)) ** 2 + ((y - by) / (bw * .6 + r)) ** 2 > 1 && !(Math.abs(y - (by - bw * .5 - 34)) < 32 + r && Math.abs(x - cx) < Math.min(S.W / 2, 190) + r);
    for (let i = 0; i < n + more; i++) { const d = i < n ? rnd(46, 66) * k : i % 3 ? rnd(9, 17) * k : rnd(22, 34) * k; let best = null, far = -1e9; // of many places, the one with most room
      for (let j = 0; j < 40; j++) { const x = rnd(d * .4, w - d * .4), y = rnd(60, S.H * .97); if (!free(x, y, d * .42)) continue; const g = L.reduce((m, o) => Math.min(m, Math.hypot(x - o.x, y - o.y) - (o.d + d) * .5), 1e4); if (g > far) { far = g; best = { x, y, d }; } if (i >= n && g > 26) break; }
      if (best && far > 0) L.push({ ...best, big: i < n, i }); }
    const at = (x, y, s, r) => `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) scale(${s.toFixed(3)}) rotate(${r}deg)`;
    L.forEach((o) => { const { x, y, d, big, i } = o, el = o.el = document.createElement('div'), z = d / 64, a = Math.atan2(y - by, x - cx) - .9, r = Math.hypot(x - cx, y - by) * .62, wait = big ? 200 + i * 60 : rnd(120, 900); el.className = 'gift flock' + (big ? '' : ' far'); el.style.setProperty('--i', i); el.style.setProperty('--t', `${rnd(1.4, 3).toFixed(2)}s`); el.innerHTML = Story.spark(); document.body.append(el); // they swing out in a curve
      el.animate([{ transform: at(cx, by, .05, -260), opacity: 0 }, { transform: at(cx + Math.cos(a) * r, by + Math.sin(a) * r, z * 1.35, -80), opacity: 1, offset: .55 }, { transform: at(x, y, z, 0), opacity: 1 }], { duration: Sky.RM ? 1 : big ? 1000 : 1200, delay: wait, easing: 'cubic-bezier(.2,.75,.3,1)', fill: 'both' });
      if (big) setTimeout(() => { Sound.note(Math.min(9, i)); Sky.burst(x, y, { n: 7, stars: 1, power: .45 }); }, wait + 850); });
    Sky.liveTo = 1; Sky.swirl(.75, cx, by);
    return () => { Sky.liveTo = .4; Sky.swirl(0); L.forEach(({ el, x, y, d, big }) => { const z = d / 64; el.animate([{ transform: at(x, y, z, 0), opacity: 1 }, { transform: at(cx + (x - cx) * .5, -80, z * .6, 300), opacity: 1 }], { duration: big ? 640 : 820, delay: y / S.H * 260, easing: 'cubic-bezier(.6,-.3,.8,.5)', fill: 'both' }).onfinish = () => el.remove(); }); };
  }
  // the take-off: gather light, hold one breath, shoot up, and break through the clouds into an open sky
  async function launch(run) {
    const [hx] = S.spots().home, big = S.spots().hero[2]; S.clear(); if (Sky.alt > .05) Sky.rise(0, 900); Rig.feel('stars'); Sky.dimTo = .34; Sky.swirl(1, innerWidth / 2, S.H * .62); Sound.charge(1.5);
    Rig.fly(hx, S.H * .62, big * 1.1, 1300, { ease: 'io' }); for (let k = 0; k < 5; k++) { Rig.squash(2 + k * 1.5); Sound.note(k); buzz(8 + k * 5); if (!Sky.RM) Sky.shake = .12 + k * .1; await S.beat(260); }
    Rig.squash(11); await S.beat(300); if (run !== S.run) return S.dead();
    Sky.dimTo = 0; Sky.swirl(0); S.flash('#fff1c9', 1300); Sound.launch(); Sound.whoosh(2.4); buzz([30, 30, 120]); Sky.shake = Sky.RM ? 0 : 1; Sky.boost(3600, 3.3); Sky.rise(.05, 3600); Sky.burst(innerWidth / 2, S.H * .74, { n: 90, power: 2.2, stars: 22 }); Rig.feel('wow'); Rig.squash(-14);
    await S.guard(Rig.fly(hx, S.H * .4, big * 1.02, 750, { ease: 'back' })); Rig.squash(-7); Rig.fly(hx, S.H * .46, big * 1.14, 1500, { ease: 'io' }); await S.beat(850); Rig.feel('joy'); Sky.burst(innerWidth / 2, S.H * .5, { n: 40, power: 1.6, stars: 12 }); Sound.whoosh(1.4); await S.beat(900);
    S.flash('#dfe8ff', 1500); Sound.win(); const off = flock(list.length); await S.guard(Rig.fly(...S.spots().talk, 1100, { ease: 'back' })); await S.say(`เกาะแน่น ๆ นะ ${film.name} ไปเก็บดาวของปีนี้กัน`, { mood: 'stars' }); off(); Rig.feel('wow'); Sound.whoosh(1); await S.beat(760);
  }
  function star(i, quiet) { const li = $$('#stars li')[i]; if (!li) return; got = i + 1; if (quiet || document.body.classList.contains('bare')) return li.classList.add('on'); const a = Rig.vis ? S.mid(Rig.el) : [innerWidth / 2, S.H * .5], b = S.mid(li), n = document.createElement('div'); n.innerHTML = Story.spark('#ffd98a'); n.className = 'gift'; document.body.append(n);
    n.animate([{ transform: `translate(${a[0]}px,${a[1]}px) translate(-50%,-50%) scale(.2)` }, { transform: `translate(${a[0]}px,${a[1] - S.H * .22}px) translate(-50%,-50%) scale(1.25) rotate(140deg)`, offset: .4, easing: 'cubic-bezier(.6,0,.8,.4)' }, { transform: `translate(${b[0]}px,${b[1]}px) translate(-50%,-50%) scale(.24) rotate(360deg)` }], { duration: Sky.RM ? 200 : 1200, easing: 'cubic-bezier(.2,.8,.4,1)' }).onfinish = () => { n.remove(); li.classList.add('on'); Sound.note(Math.min(9, i)); Sky.burst(b[0], b[1], { n: 12, stars: 3, power: .5 }); }; }

  // ── the last page: pictures to keep, sliding by themselves ──
  async function end() {
    const run = S.run; S.hush(); S.at = 'off'; Sky.sunTo = 0; Sky.seaTo = 0; Sky.rise(.62, 1600); Rig.feel('idle'); S.clear(); Sky.liveTo = .8; const ST = Card.styles(film), pages = [...ST, ...(film.clan?.frames ? ['clan'] : []), ...[0, 1].filter((p) => Data.page(film, p).length)], n = pages.length, made = Array.from({ length: n }, () => null), TN = Object.keys(Card.TONES).filter((k) => k !== 'gold' || Data.gold(film)), sums = {}; let tone = TN.includes(store.get('bw26-2.colour')) ? store.get('bw26-2.colour') : TN.includes('gold') ? 'gold' : 'mint'; const get = (i) => { const p = pages[i]; return i < ST.length ? sums[p + tone] || (sums[p + tone] = Card.sum(film, tone, p)) : made[i] || (made[i] = p === 'clan' ? Card.clan(film) : Card.dump(film, p)); }; hud.classList.add('done');
    Rig.fly(S.W * .5, S.H * 1.4, S.spots().home[2], 700, { ease: 'in' }).then(() => { if (run === S.run) Rig.show(false); });
    const c = S.put(`<div class="run" data-own>${made.map((_, i) => `<figure><img alt="${pages[i] === 'clan' ? 'สรุปปี 2026 ของครอบครัว ' : i < ST.length ? 'สรุปปี 2026 ของ' : 'Dump ของ'}${esc(film.name)}"></figure>`).join('')}</div><div class="dots">${n > 1 ? made.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('') : ''}</div><div class="looks" data-own><div class="tones" role="group" aria-label="สีของภาพ">${TN.map((k) => `<button data-tone="${k}" class="${k === tone ? 'on' : ''}" aria-label="${{ mint: 'สีโกลรี่', night: 'กลางคืน', dusk: 'พลบค่ำ', dawn: 'รุ่งเช้า', gold: 'สีทอง' }[k]}" style="--a:${Card.TONES[k].bg[1]};--b:${Card.TONES[k].bg[3]}"></button>`).join('')}</div></div><div class="row"><button class="btn save">บันทึกภาพนี้</button><button class="btn alt again">บินอีกรอบ</button></div>`, 'end'), box = $('.run', c), figs = [...box.children], dots = $$('.dots i', c); let cur = 0, mine = false;
    const pos = (i) => figs[i].offsetLeft - (box.clientWidth - figs[i].offsetWidth) / 2, near = (x) => figs.reduce((m, _, i) => (Math.abs(pos(i) - x) < Math.abs(pos(m) - x) ? i : m), 0), show = (i) => { cur = i; $('.looks', c).classList.toggle('off', i >= ST.length); dots.forEach((d, k) => d.classList.toggle('on', k === i)); }, glide = (i) => { show(i); box.scrollTo({ left: pos(i), behavior: 'smooth' }); setTimeout(() => { if (cur === i && Math.abs(box.scrollLeft - pos(i)) > 4) box.scrollLeft = pos(i); }, 900); };
    let st = 0; box.addEventListener('scroll', () => { clearTimeout(st); st = setTimeout(() => show(near(box.scrollLeft)), 130); }, { passive: true }); for (const ev of ['pointerdown', 'touchstart', 'wheel']) c.addEventListener(ev, () => { mine = true; }, { passive: true });
    let x0 = null, s0 = 0; box.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; x0 = e.clientX; s0 = box.scrollLeft; box.style.scrollSnapType = 'none'; box.setPointerCapture(e.pointerId); e.preventDefault(); }); box.addEventListener('pointermove', (e) => { if (x0 != null) box.scrollLeft = s0 - e.clientX + x0; }); box.addEventListener('pointerup', (e) => { if (x0 == null) return; const d = e.clientX - x0; x0 = null; glide(Math.max(0, Math.min(n - 1, near(s0) + (d < -40 ? 1 : d > 40 ? -1 : 0)))); setTimeout(() => { box.style.scrollSnapType = ''; }, 1000); });
    // a new colour repaints the picture being looked at first, then the others
    const redraw = async () => { const k = tone, now = cur; for (const i of [now, ...ST.keys()].filter((v, j) => !j || v !== now)) { const u = await get(i); if (tone !== k || run !== S.run) return; const im = figs[i].firstElementChild; im.src = u; await im.decode().catch(() => {}); if (i === now && !Sky.RM) im.animate([{ transform: 'rotateY(-14deg) scale(.96)', opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' }); } };
    $$('[data-tone]', c).forEach((b) => b.addEventListener('click', () => { if (b.classList.contains('on') || cur >= ST.length) return; mine = true; tone = b.dataset.tone; store.set('bw26-2.colour', tone); $$('[data-tone]', c).forEach((q) => q.classList.toggle('on', q === b)); Sound.note(TN.indexOf(tone) * 2); buzz(8); redraw(); }));
    $('.save', c).addEventListener('click', async () => { const i = cur, url = await get(i), name = typeof pages[i] === 'number' ? `banno-dump-2026-${pages[i] + 1}.jpg` : `banno-wrapped-2026-${pages[i]}.jpg`; try { const file = new File([await (await fetch(url)).blob()], name, { type: 'image/jpeg' }); if (/Android|iPhone|iPad|Mobile/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e.name === 'AbortError') return; } const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); Sound.win(); });
    $('.again', c).addEventListener('click', () => { hud.classList.remove('done'); Rig.at(...S.spots().off); Rig.show(true); S.clear(); play(); });
    for (let i = 0; i < n; i++) { const u = await get(i); if (run !== S.run) return; const im = figs[i].firstElementChild; im.src = u; await im.decode().catch(() => {}); figs[i].classList.add('in'); if (!i) { Sound.win(); const [x, y] = S.mid(box); Sky.burst(x, y, { n: 50, power: 1.8, stars: 14, paper: 60 }); } }
    let ft = 0, fk = 0, sp = 0; if (!Sky.RM) S.tasks.add(function f(dt) { if (run !== S.run || !c.isConnected) return S.tasks.delete(f); sp += dt; if (sp > 7) return S.tasks.delete(f); ft -= dt; if (ft < 0) { ft = 1.2 + Math.random(); Sky.firework(innerWidth / 2 + (fk++ % 2 ? 1 : -1) * Math.min(innerWidth, 760) * (.2 + Math.random() * .24), S.H * (.1 + Math.random() * .3), fk, .8 + Math.random() * .35); } });
    let t = 0; if (n > 1) S.tasks.add(function f(dt) { if (mine || run !== S.run) return S.tasks.delete(f); t += dt; if (t > (cur ? 5 : 7)) { t = 0; glide((cur + 1) % n); } });
  }

  const c = q.get('c') || q.get('film'); if (c) open(c); else land();
})();
