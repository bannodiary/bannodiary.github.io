// Starts everything: one clock for the whole page, the name screen, the stops one after another, and the last page.
(() => {
  const S = Stage, { esc, store } = Data, q = new URLSearchParams(location.search), hud = $('#hud'); let film = null, list = [], got = 0;
  S.size(); Rig.at(...S.spots().land); Rig.show(true); S.onsize = () => { if (!Rig.tw) { const n = S.at || 'land'; Rig.at(...S.spots()[n]); } };

  // ── the clock ──
  let last = performance.now(); const loop = (now) => { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (document.hidden) return; const dt = Math.min(.05, Math.max(.001, raw)); for (const f of [...S.tasks]) f(dt); S.tick(dt); Rig.frame(dt); S.place(); Sky.frame(dt); }; requestAnimationFrame(loop);
  Sky.onOpen = () => Sound.boom();

  // ── tap = next line, hold = stop and look ──
  let down = 0, hold = 0; addEventListener('pointerdown', (e) => { if (e.target.closest('button,input,a,[data-own]')) return; down = performance.now(); clearTimeout(hold); if (!hud.hidden) hold = setTimeout(() => { S.held = true; document.body.classList.add('held'); }, 380); });
  const free = () => { clearTimeout(hold); if (S.held) { S.held = false; document.body.classList.remove('held'); down = 0; } }; addEventListener('pointercancel', free);
  addEventListener('pointerup', (e) => { const was = S.held; free(); if (was || !down || hud.hidden || e.target.closest('button,input,a,[data-own]')) return; down = 0; S.skip(); });
  addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('keydown', (e) => { if (!hud.hidden && (e.key === ' ' || e.key === 'ArrowRight') && !e.target.closest('button,input')) { e.preventDefault(); S.skip(); } });
  $('.r-hit').addEventListener('click', () => { Sound.start(); Rig.feel(['joy', 'wow', 'shy', 'stars'][Math.floor(Math.random() * 4)], 1300); Sound.note(Math.floor(Math.random() * 6)); buzz(10); const [x, y] = S.mid(Rig.el); Sky.burst(x, y, { n: 18, stars: 6 }); });
  const mute = $('#mute'), setMute = (v) => { Sound.on = !v; mute.classList.toggle('off', v); store.set('bw26-2.mute', v); }; setMute(!!store.get('bw26-2.mute')); mute.addEventListener('click', () => { Sound.start(); setMute(Sound.on); }); $('#quit').addEventListener('click', () => { location.href = location.pathname; });

  // ── the first page ──
  function land(msg = '') {
    const c = S.put(`<div class="gap"></div><h1>ขึ้นเมฆไปดูปี 2026<br>กับ Banno</h1><form data-own><input id="nick" maxlength="24" placeholder="พิมพ์ชื่อเล่นของคุณ" aria-label="ชื่อเล่นของคุณ" autocomplete="nickname" enterkeyhint="go"><button class="btn">ออกบิน</button></form><p class="msg" role="status">${msg}</p><div class="hits"></div><a class="demo" href="?c=demo-regular">ดูเที่ยวบินตัวอย่าง</a>`, 'land'), i = $('input', c), say = $('.msg', c), hits = $('.hits', c); i.value = store.get('bw26-2.nick') || '';
    i.addEventListener('focus', () => Rig.feel('think')); i.addEventListener('blur', () => Rig.feel('idle')); i.addEventListener('input', () => { Rig.squash(2); Rig.feel('joy', 350); say.textContent = ''; hits.innerHTML = ''; });
    $('form', c).addEventListener('submit', async (e) => { e.preventDefault(); Sound.start(); const nick = i.value.trim(); if (!nick) return i.focus(); store.set('bw26-2.nick', nick); let L = []; try { L = await Data.find(nick); } catch { say.textContent = 'ต่อเน็ตไม่ได้ ลองใหม่อีกครั้งนะ'; return; }
      if (!L.length) { Rig.feel('shy', 2000); Sound.soft(); say.textContent = 'ยังไม่เจอชื่อนี้ ลองชื่อเล่นที่ Banno เรียกดูนะ'; return; } i.blur(); if (L.length === 1) return open(L[0].t);
      say.textContent = `มีคนชื่อนี้ ${L.length} คน คุณคือคนไหน`; hits.innerHTML = L.map((h) => `<button class="btn alt" data-t="${esc(h.t)}">${esc(h.n)}<small>${esc(h.o || '')}</small></button>`).join(''); });
    hits.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) open(b.dataset.t); });
  }
  async function open(t) { try { film = await Data.load(t.replace(/[^\w-]/g, '')); } catch { return land('ไม่เจอเที่ยวบินนี้ ลองพิมพ์ชื่อเล่นแทนนะ'); }
    if (film.mode === 'memorial') { location.href = `../wrapped2026/?c=${encodeURIComponent(film.token)}`; return; } // a quiet film stays in the quiet version
    film.name = film.nickname.replace(/\s*\(.*?\)\s*/g, ' ').trim() || film.nickname; history.replaceState(null, '', `?c=${encodeURIComponent(film.token)}${q.get('at') ? '&at=' + q.get('at') : ''}`); gate(); }
  function gate() {
    S.at = 'hero'; Rig.feel('wave'); Rig.fly(...S.spots().hero, 900, { ease: 'back' }); const c = S.put(`<h1 class="who">${esc(film.name)}</h1><p class="lead">เมฆก้อนนี้รอคุณอยู่</p><div class="sp"></div><button class="btn go">ขึ้นเมฆเลย</button>`, 'gate');
    $('.go', c).addEventListener('click', async (e) => { e.currentTarget.disabled = true; Sound.start(); Sound.note(4); document.body.classList.add('busy'); await Promise.all([Promise.race([film.ready, new Promise((r) => setTimeout(r, 9000))]), document.fonts.ready]); document.body.classList.remove('busy'); play(q.get('at')); }, { once: true });
  }

  // ── the flight ──
  async function play(at) {
    S.stop(); const run = S.run; Sky.clear(); S.at = 'home'; list = Story.STOPS.filter((s) => { try { return s.when(film); } catch { return false; } }); got = 0; hud.hidden = false; $('#stars').innerHTML = list.map(() => '<li><img src="assets/mascot/sparkR.webp" alt=""></li>').join('');
    let i = at ? Math.max(0, at === 'end' ? list.length : list.findIndex((s) => s.id === at)) : 0; for (let k = 0; k < i; k++) star(k, true);
    if (!i) { S.clear(); if (Sky.alt > .05) Sky.rise(0, 900); Rig.feel('stars'); Sound.charge(1); Sky.boost(260, 1); await S.guard(Rig.fly(S.W / 2, S.H * .58, S.spots().hero[2] * .92, 900)); if (run !== S.run) return; S.flash('#eafcf6', 600); Sound.launch(); buzz([20, 30, 80]); Sky.shake = Sky.RM ? 0 : 1; Sky.boost(1900, 1.5); Sky.burst(innerWidth / 2, S.H * .7, { n: 70, power: 1.9, stars: 18 }); Rig.squash(-9); await S.guard(Rig.fly(...S.spots().home, 1000, { ease: 'back' })); await S.say(`เกาะแน่น ๆ นะ ${film.name}! เราจะไปเก็บดาวของปีนี้กัน`, { mood: 'joy' }); }
    for (; i < list.length; i++) { S.at = 'home'; await list[i].run(film); if (run !== S.run) return; star(i); }
    end();
  }
  function star(i, quiet) { const li = $$('#stars li')[i]; if (!li) return; got = i + 1; if (quiet) return li.classList.add('on'); const a = S.mid(Rig.el), b = S.mid(li), n = document.createElement('img'); n.src = 'assets/mascot/sparkL.webp'; n.className = 'gift'; document.body.append(n);
    n.animate([{ transform: `translate(${a[0]}px,${a[1]}px) translate(-50%,-50%) scale(.2)` }, { transform: `translate(${a[0]}px,${a[1] - S.H * .22}px) translate(-50%,-50%) scale(1.25) rotate(140deg)`, offset: .4, easing: 'cubic-bezier(.6,0,.8,.4)' }, { transform: `translate(${b[0]}px,${b[1]}px) translate(-50%,-50%) scale(.24) rotate(360deg)` }], { duration: Sky.RM ? 200 : 900, easing: 'cubic-bezier(.2,.8,.4,1)' }).onfinish = () => { n.remove(); li.classList.add('on'); Sound.note(Math.min(9, i)); Sky.burst(b[0], b[1], { n: 12, stars: 3, power: .5 }); }; }

  // ── the last page: pictures to keep, sliding by themselves ──
  async function end() {
    const run = S.run; S.hush(); S.at = 'off'; Sky.sunTo = 1; if (Sky.to !== 1) Sky.rise(1, 900); Rig.feel('idle'); S.clear(); const pages = [0, 1].filter((p) => Data.page(film, p).length), n = 1 + pages.length, made = Array.from({ length: n }, () => null), get = (i) => made[i] || (made[i] = i ? Card.dump(film, pages[i - 1]) : Card.sum(film)); hud.classList.add('done');
    Rig.fly(S.W * .5, S.H * 1.4, S.spots().home[2], 700, { ease: 'in' }).then(() => { if (run === S.run) Rig.show(false); });
    const c = S.put(`<div class="run" data-own>${made.map((_, i) => `<figure><img alt="${i ? 'Dump ของ' : 'สรุปปี 2026 ของ'}${esc(film.name)}"></figure>`).join('')}</div><div class="dots">${n > 1 ? made.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('') : ''}</div><div class="row"><button class="btn save">บันทึกภาพนี้</button><button class="btn alt again">บินอีกรอบ</button></div>`, 'end'), box = $('.run', c), figs = [...box.children], dots = $$('.dots i', c); let cur = 0, mine = false;
    const pos = (i) => figs[i].offsetLeft - (box.clientWidth - figs[i].offsetWidth) / 2, near = (x) => figs.reduce((m, _, i) => (Math.abs(pos(i) - x) < Math.abs(pos(m) - x) ? i : m), 0), show = (i) => { cur = i; dots.forEach((d, k) => d.classList.toggle('on', k === i)); }, glide = (i) => { show(i); box.scrollTo({ left: pos(i), behavior: 'smooth' }); setTimeout(() => { if (cur === i && Math.abs(box.scrollLeft - pos(i)) > 4) box.scrollLeft = pos(i); }, 900); };
    let st = 0; box.addEventListener('scroll', () => { clearTimeout(st); st = setTimeout(() => show(near(box.scrollLeft)), 130); }, { passive: true }); for (const ev of ['pointerdown', 'touchstart', 'wheel']) c.addEventListener(ev, () => { mine = true; }, { passive: true });
    let x0 = null, s0 = 0; box.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; x0 = e.clientX; s0 = box.scrollLeft; box.style.scrollSnapType = 'none'; box.setPointerCapture(e.pointerId); e.preventDefault(); }); box.addEventListener('pointermove', (e) => { if (x0 != null) box.scrollLeft = s0 - e.clientX + x0; }); box.addEventListener('pointerup', (e) => { if (x0 == null) return; const d = e.clientX - x0; x0 = null; glide(Math.max(0, Math.min(n - 1, near(s0) + (d < -40 ? 1 : d > 40 ? -1 : 0)))); setTimeout(() => { box.style.scrollSnapType = ''; }, 1000); });
    $('.save', c).addEventListener('click', async () => { const i = cur, url = await get(i), name = i ? `banno-dump-2026-${i}.jpg` : 'banno-wrapped-2026.jpg'; try { const file = new File([await (await fetch(url)).blob()], name, { type: 'image/jpeg' }); if (/Android|iPhone|iPad|Mobile/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e.name === 'AbortError') return; } const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); Sound.win(); });
    $('.again', c).addEventListener('click', () => { hud.classList.remove('done'); Rig.show(true); Rig.at(...S.spots().off); S.clear(); play(); });
    for (let i = 0; i < n; i++) { const u = await get(i); if (run !== S.run) return; const im = figs[i].firstElementChild; im.src = u; await im.decode().catch(() => {}); figs[i].classList.add('in'); if (!i) { Sound.win(); const [x, y] = S.mid(box); Sky.burst(x, y, { n: 50, power: 1.8, stars: 14, paper: 60 }); } }
    let t = 0; if (n > 1) S.tasks.add(function f(dt) { if (mine || run !== S.run) return S.tasks.delete(f); t += dt; if (t > (cur ? 5 : 7)) { t = 0; glide((cur + 1) % n); } });
  }

  const c = q.get('c') || q.get('film'); if (c) open(c); else land();
})();
