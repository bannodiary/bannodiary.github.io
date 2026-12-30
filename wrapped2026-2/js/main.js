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

  // ── the first page ──
  function land(msg = '') {
    Rig.show(false); Sky.liveTo = 1; const c = S.put(`${Story.moon()}<p class="eye">Banno's Diary</p><h1>2026<br>Wrapped</h1><form data-own><input id="nick" maxlength="24" placeholder="พิมพ์ชื่อเล่นของคุณ" aria-label="ชื่อเล่นของคุณ" autocomplete="nickname" enterkeyhint="go"><button class="btn">เปิดเรื่องราวของฉัน</button></form><p class="msg" role="status">${msg}</p><div class="hits"></div><a class="link" href="?c=demo-regular">ดูตัวอย่าง</a>`, 'land'), i = $('input', c), say = $('.msg', c), hits = $('.hits', c); ring($('.moon', c), .75); i.value = store.get('bw26-2.nick') || '';
    i.addEventListener('input', () => { say.textContent = ''; hits.innerHTML = ''; });
    $('form', c).addEventListener('submit', async (e) => { e.preventDefault(); Sound.start(); const nick = i.value.trim(); if (!nick) return i.focus(); store.set('bw26-2.nick', nick); let L = []; try { L = await Data.find(nick); } catch { say.textContent = 'ต่อเน็ตไม่ได้ ลองใหม่อีกครั้งนะ'; return; }
      if (!L.length) { Sound.soft(); say.textContent = 'ยังไม่เจอชื่อนี้ ลองชื่อเล่นที่ Banno เรียกดูนะ'; return; } i.blur(); if (L.length === 1) return open(L[0].t, nick);
      say.textContent = `มีคนชื่อนี้ ${L.length} คน คุณคือคนไหน`; hits.innerHTML = L.map((h) => `<button class="btn alt" data-t="${esc(h.t)}">${esc(Data.spell(nick, h))}<small>${esc(h.o || '')}</small></button>`).join(''); });
    hits.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) open(b.dataset.t, i.value.trim()); });
  }
  async function open(t, typed) { if (typed) store.set('bw26-2.as', { t, n: typed }); const as = store.get('bw26-2.as'); try { film = await Data.load(t.replace(/[^\w-]/g, '')); } catch { return land('ไม่เจอเรื่องราวนี้ ลองพิมพ์ชื่อเล่นแทนนะ'); }
    if (film.mode === 'memorial') { location.href = `../wrapped2026/?c=${encodeURIComponent(film.token)}`; return; } // a quiet film stays in the quiet version
    film.name = (as?.t === film.token && as.n) || film.nickname.replace(/\s*\(.*?\)\s*/g, ' ').trim() || film.nickname; { const was = film.nickname.replace(/\s*\(.*?\)\s*/g, ' ').trim(); for (const a of [film.achievements, film.hall].flat()) if (was.length > 2 && a?.title) a.title = a.title.replaceAll(was, film.name); } history.replaceState(null, '', `?c=${encodeURIComponent(film.token)}${q.get('at') ? '&at=' + q.get('at') : ''}`); if (q.get('at')) gate(); else scan(); }

  // ── the postcard: scanning it lets Banno out, whichever card it is ──
  function scan(msg = '') {
    Rig.show(false); Scan.ready().catch(() => {}); const c = S.put(`<div class="fan" aria-hidden="true"><img src="assets/cards/gold-gentle.webp" alt=""><img src="assets/cards/ywc-wink.webp" alt=""><img src="assets/cards/blue-smile.webp" alt=""><i></i></div><h2>สแกนโปสการ์ดของคุณ ${esc(film.name)}</h2><p class="lead" role="status">${msg || 'มีใครบางคนรออยู่ในการ์ดใบนั้น'}</p><div class="col"><button class="btn shoot">สแกนโปสการ์ด</button><button class="btn alt album">เลือกรูปจากอัลบั้ม</button></div><button class="link pass">ไม่มีการ์ดอยู่ใกล้ตัว ไปต่อเลย</button>`, 'land scanp'); let busy = false; Sky.liveTo = 1; ring($('.fan', c), .6);
    const go = async (how) => { if (busy) return; busy = true; Sound.start(); const p = await how(); if (!p) { busy = false; return; } const at = await Scan.look(p); if (!at) { Sound.soft(); return scan('ยังไม่เห็นการ์ดชัด ๆ ลองให้เห็นทั้งใบ หรือไปต่อได้เลย'); } out(at); };
    $('.shoot', c).addEventListener('click', () => go(Scan.shoot)); $('.album', c).addEventListener('click', () => go(Scan.album)); $('.pass', c).addEventListener('click', () => { if (busy) return; busy = true; Sound.start(); Rig.at(S.W / 2, S.H * 1.25, S.spots().hero[2] * .7); Rig.show(true); gate(); });
  }
  // Banno rises out of the card on the photo
  async function out(at) { const w = Math.max(90, Math.min(S.W * .8, at.w * .86)); S.at = 'hero'; S.clear(); Rig.at(at.x - S.left, at.y, w * .6); Rig.show(true); Rig.feel('wow'); Sound.charge(.9); S.flash('#fff1c9', 1500); Rig.fly(at.x - S.left, at.y - w * .1, w, 1000, { ease: 'back' }); await S.beat(850); Scan.dive(at); Sound.win(); buzz([20, 40, 60]); Sky.burst(at.x, at.y, { n: 60, power: 1.6, stars: 16, paper: 30 }); await S.beat(650); gate(); }

  // ── ready to go, under the arch of light ──
  const arch = () => `<svg class="arch" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="ar" x2="0" y2="1"><stop stop-color="#fff4cf"/><stop offset=".55" stop-color="#ffd873" stop-opacity=".7"/><stop offset="1" stop-color="#cdbbff" stop-opacity="0"/></linearGradient><radialGradient id="ag" cy=".42"><stop stop-color="#fff1c9" stop-opacity=".6"/><stop offset=".5" stop-color="#b9b4ff" stop-opacity=".22"/><stop offset="1" stop-color="#b9b4ff" stop-opacity="0"/></radialGradient></defs><ellipse cx="195" cy="420" rx="230" ry="340" fill="url(#ag)"/>${[[170, 1.4, .5], [146, 2.4, .85], [124, 1, .5], [104, .8, .35]].map(([r, w, o]) => `<path class="a" d="M${195 - r} 760V${206 + r}A${r} ${r} 0 0 1 ${195 + r} ${206 + r}V760" fill="none" stroke="url(#ar)" stroke-width="${w}" opacity="${o}"/>`).join('')}<path class="run" d="M49 760V352A146 146 0 0 1 341 352V760"/><path class="run r2" d="M341 760V376A146 146 0 0 0 49 376V760"/>${Array.from({ length: 13 }, (_, i) => { const x = (i - 6) * 62; return `<path d="M${195 + x * .22} 610L${195 + x} 900" stroke="#ffe9b0" stroke-width=".8" opacity="${.42 - Math.abs(i - 6) * .05}"/>`; }).join('')}</svg>`;
  function gate() {
    S.at = 'hero'; Rig.show(true); Rig.feel('wave'); if (q.get('at')) Rig.at(...S.spots().hero); Rig.fly(...S.spots().hero, 1300, { ease: 'back' }); const c = S.put(`${arch()}<h1>พร้อมไหม ${esc(film.name)}</h1><p class="lead">เมฆก้อนนี้รอพาคุณไปดูปี 2026</p><div class="sp"></div><button class="btn go">ขึ้นเมฆเลย</button>`, 'gate'); Sky.liveTo = 1; Sky.swirl(.7, innerWidth / 2, S.spots().hero[1]);
    $('.go', c).addEventListener('click', async (e) => { e.currentTarget.disabled = true; Sound.start(); Sound.note(4); document.body.classList.add('busy'); await Promise.all([Promise.race([film.ready, new Promise((r) => setTimeout(r, 9000))]), document.fonts.ready]); document.body.classList.remove('busy'); play(q.get('at')); }, { once: true });
  }

  // ── the flight ──
  async function play(at) {
    S.stop(); const run = S.run; Sky.clear(); Sky.liveTo = .4; S.at = 'home'; list = Story.STOPS.filter((s) => { try { return s.when(film); } catch { return false; } }); got = 0; hud.hidden = false; $('#stars').innerHTML = list.map(() => `<li>${Story.spark('#fff')}</li>`).join('');
    let i = at ? Math.max(0, at === 'end' ? list.length : list.findIndex((s) => s.id === at)) : 0; for (let k = 0; k < i; k++) star(k, true);
    if (!i) await S.guard(launch(run)); if (run !== S.run) return;
    for (; i < list.length; i++) { S.at = 'home'; await list[i].run(film); if (run !== S.run) return; star(i); }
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
    const [hx, hy, hw] = S.spots().home, big = S.spots().hero[2]; S.clear(); if (Sky.alt > .05) Sky.rise(0, 900); Rig.feel('stars'); Sky.dimTo = .34; Sky.swirl(1, innerWidth / 2, S.H * .62); Sound.charge(1.5);
    Rig.fly(hx, S.H * .66, big * .84, 1300, { ease: 'io' }); for (let k = 0; k < 5; k++) { Rig.squash(2 + k * 1.5); Sound.note(k); buzz(8 + k * 5); if (!Sky.RM) Sky.shake = .12 + k * .1; await S.beat(260); }
    Rig.squash(11); await S.beat(300); if (run !== S.run) return S.dead();
    Sky.dimTo = 0; Sky.swirl(0); S.flash('#fff1c9', 1300); Sound.launch(); Sound.whoosh(2.4); buzz([30, 30, 120]); Sky.shake = Sky.RM ? 0 : 1; Sky.boost(3600, 3.3); Sky.rise(.05, 3600); Sky.burst(innerWidth / 2, S.H * .74, { n: 90, power: 2.2, stars: 22 }); Rig.feel('wow'); Rig.squash(-14);
    await S.guard(Rig.fly(hx, S.H * .36, big * .8, 750, { ease: 'back' })); Rig.squash(-7); Rig.fly(hx, S.H * .42, big * .86, 1500, { ease: 'io' }); await S.beat(850); Rig.feel('joy'); Sky.burst(innerWidth / 2, S.H * .5, { n: 40, power: 1.6, stars: 12 }); Sound.whoosh(1.4); await S.beat(900);
    S.flash('#dfe8ff', 1500); Sound.win(); const off = flock(list.length); await S.guard(Rig.fly(...S.spots().talk, 1100, { ease: 'back' })); await S.say(`เกาะแน่น ๆ นะ ${film.name} ไปเก็บดาวของปีนี้กัน`, { mood: 'stars' }); off(); Rig.feel('wow'); Sound.whoosh(1); await S.beat(760);
  }
  function star(i, quiet) { const li = $$('#stars li')[i]; if (!li) return; got = i + 1; if (quiet || document.body.classList.contains('bare')) return li.classList.add('on'); const a = Rig.vis ? S.mid(Rig.el) : [innerWidth / 2, S.H * .5], b = S.mid(li), n = document.createElement('div'); n.innerHTML = Story.spark('#ffd98a'); n.className = 'gift'; document.body.append(n);
    n.animate([{ transform: `translate(${a[0]}px,${a[1]}px) translate(-50%,-50%) scale(.2)` }, { transform: `translate(${a[0]}px,${a[1] - S.H * .22}px) translate(-50%,-50%) scale(1.25) rotate(140deg)`, offset: .4, easing: 'cubic-bezier(.6,0,.8,.4)' }, { transform: `translate(${b[0]}px,${b[1]}px) translate(-50%,-50%) scale(.24) rotate(360deg)` }], { duration: Sky.RM ? 200 : 1200, easing: 'cubic-bezier(.2,.8,.4,1)' }).onfinish = () => { n.remove(); li.classList.add('on'); Sound.note(Math.min(9, i)); Sky.burst(b[0], b[1], { n: 12, stars: 3, power: .5 }); }; }

  // ── the last page: pictures to keep, sliding by themselves ──
  async function end() {
    const run = S.run; S.hush(); S.at = 'off'; Sky.sunTo = 0; Sky.seaTo = 0; Sky.rise(.62, 1600); Rig.feel('idle'); S.clear(); Sky.liveTo = .8; const pages = [...(film.clan?.frames ? ['clan'] : []), ...[0, 1].filter((p) => Data.page(film, p).length)], n = 1 + pages.length, made = Array.from({ length: n }, () => null), TN = Object.keys(Card.TONES), sums = {}; let tone = TN.includes(store.get('bw26-2.tone')) ? store.get('bw26-2.tone') : 'night'; const ST = Card.styles(film); let style = ST.includes(store.get('bw26-2.style')) ? store.get('bw26-2.style') : 'clock'; const get = (i) => (i ? made[i] || (made[i] = pages[i - 1] === 'clan' ? Card.clan(film) : Card.dump(film, pages[i - 1])) : sums[style + tone] || (sums[style + tone] = Card.sum(film, tone, style))); hud.classList.add('done');
    Rig.fly(S.W * .5, S.H * 1.4, S.spots().home[2], 700, { ease: 'in' }).then(() => { if (run === S.run) Rig.show(false); });
    const c = S.put(`<div class="run" data-own>${made.map((_, i) => `<figure><img alt="${pages[i - 1] === 'clan' ? 'สรุปปี 2026 ของครอบครัว ' : i ? 'Dump ของ' : 'สรุปปี 2026 ของ'}${esc(film.name)}"></figure>`).join('')}</div><div class="dots">${n > 1 ? made.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('') : ''}</div><div class="looks" data-own>${ST.length > 1 ? `<div class="styles" role="group" aria-label="แบบของภาพ">${ST.map((k) => `<button data-style="${k}" class="${k === style ? 'on' : ''}" aria-pressed="${k === style}">${{ clock: 'นาฬิกา', stats: 'กราฟ', peak: 'ภูเขา' }[k]}</button>`).join('')}</div>` : ''}<div class="tones" role="group" aria-label="สีของภาพ">${TN.map((k) => `<button data-tone="${k}" class="${k === tone ? 'on' : ''}" aria-label="${{ night: 'กลางคืน', dusk: 'พลบค่ำ', dawn: 'รุ่งเช้า' }[k]}" style="--a:${Card.TONES[k].bg[1]};--b:${Card.TONES[k].bg[3]}"></button>`).join('')}</div></div><div class="row"><button class="btn save">บันทึกภาพนี้</button><button class="btn alt again">บินอีกรอบ</button></div>`, 'end'), box = $('.run', c), figs = [...box.children], dots = $$('.dots i', c); let cur = 0, mine = false;
    const pos = (i) => figs[i].offsetLeft - (box.clientWidth - figs[i].offsetWidth) / 2, near = (x) => figs.reduce((m, _, i) => (Math.abs(pos(i) - x) < Math.abs(pos(m) - x) ? i : m), 0), show = (i) => { cur = i; $('.looks', c).classList.toggle('off', i > 0); dots.forEach((d, k) => d.classList.toggle('on', k === i)); }, glide = (i) => { show(i); box.scrollTo({ left: pos(i), behavior: 'smooth' }); setTimeout(() => { if (cur === i && Math.abs(box.scrollLeft - pos(i)) > 4) box.scrollLeft = pos(i); }, 900); };
    let st = 0; box.addEventListener('scroll', () => { clearTimeout(st); st = setTimeout(() => show(near(box.scrollLeft)), 130); }, { passive: true }); for (const ev of ['pointerdown', 'touchstart', 'wheel']) c.addEventListener(ev, () => { mine = true; }, { passive: true });
    let x0 = null, s0 = 0; box.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; x0 = e.clientX; s0 = box.scrollLeft; box.style.scrollSnapType = 'none'; box.setPointerCapture(e.pointerId); e.preventDefault(); }); box.addEventListener('pointermove', (e) => { if (x0 != null) box.scrollLeft = s0 - e.clientX + x0; }); box.addEventListener('pointerup', (e) => { if (x0 == null) return; const d = e.clientX - x0; x0 = null; glide(Math.max(0, Math.min(n - 1, near(s0) + (d < -40 ? 1 : d > 40 ? -1 : 0)))); setTimeout(() => { box.style.scrollSnapType = ''; }, 1000); });
    const redraw = async () => { const k = style + tone, u = await get(0); if (style + tone !== k || run !== S.run) return; const im = figs[0].firstElementChild; im.src = u; await im.decode().catch(() => {}); if (!Sky.RM) im.animate([{ transform: 'rotateY(-14deg) scale(.96)', opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' }); };
    const choose = (kind, all, set) => $$(`[data-${kind}]`, c).forEach((b) => b.addEventListener('click', () => { const k = b.dataset[kind]; if (b.classList.contains('on') || cur) return; mine = true; set(k); store.set(`bw26-2.${kind}`, k); $$(`[data-${kind}]`, c).forEach((q) => { q.classList.toggle('on', q === b); q.setAttribute('aria-pressed', q === b); }); Sound.note(all.indexOf(k) * 2); buzz(8); redraw(); }));
    choose('tone', TN, (k) => { tone = k; }); choose('style', ST, (k) => { style = k; });
    $('.save', c).addEventListener('click', async () => { const i = cur, url = await get(i), name = i ? `banno-dump-2026-${i}.jpg` : 'banno-wrapped-2026.jpg'; try { const file = new File([await (await fetch(url)).blob()], name, { type: 'image/jpeg' }); if (/Android|iPhone|iPad|Mobile/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e.name === 'AbortError') return; } const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); Sound.win(); });
    $('.again', c).addEventListener('click', () => { hud.classList.remove('done'); Rig.at(...S.spots().off); Rig.show(true); S.clear(); play(); });
    for (let i = 0; i < n; i++) { const u = await get(i); if (run !== S.run) return; const im = figs[i].firstElementChild; im.src = u; await im.decode().catch(() => {}); figs[i].classList.add('in'); if (!i) { Sound.win(); const [x, y] = S.mid(box); Sky.burst(x, y, { n: 50, power: 1.8, stars: 14, paper: 60 }); } }
    let ft = 0, fk = 0, sp = 0; if (!Sky.RM) S.tasks.add(function f(dt) { if (run !== S.run || !c.isConnected) return S.tasks.delete(f); sp += dt; if (sp > 7) return S.tasks.delete(f); ft -= dt; if (ft < 0) { ft = 1.2 + Math.random(); Sky.firework(innerWidth / 2 + (fk++ % 2 ? 1 : -1) * Math.min(innerWidth, 760) * (.2 + Math.random() * .24), S.H * (.1 + Math.random() * .3), fk, .8 + Math.random() * .35); } });
    let t = 0; if (n > 1) S.tasks.add(function f(dt) { if (mine || run !== S.run) return S.tasks.delete(f); t += dt; if (t > (cur ? 5 : 7)) { t = 0; glide((cur + 1) % n); } });
  }

  const c = q.get('c') || q.get('film'); if (c) open(c); else land();
})();
