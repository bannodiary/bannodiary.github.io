// One take: the new year's postcards → Banno jumps out of the picture → every Banno Award of the past, fast → Wrapped 2026.
(() => {
  const S = Stage, view = S.view, W = () => S.W, H = () => S.H, home = 'https://bannodiary.github.io/wrapped2026-2/';
  S.size(); Rig.at(W() / 2, H() * .5, W() * .6); Rig.show(false);
  let last = performance.now(); (function loop(now) { requestAnimationFrame(loop); const dt = Math.min(.05, Math.max(.001, ((now || last) - last) / 1000)); last = now || last; if (document.hidden) return; for (const f of [...S.tasks]) f(dt); S.tick(dt); Rig.frame(dt); Sky.frame(dt); })();
  Sky.onOpen = () => Sound.boom();
  const put = (html, cls = '') => { for (const o of $$('.sc', view)) { o.classList.add('out'); setTimeout(() => o.remove(), 300); } const d = document.createElement('section'); d.className = 'sc ' + cls; d.innerHTML = html; view.append(d); return d; };
  const boom = (y = .36, n = 60) => Sky.burst(innerWidth / 2, H() * y, { n, power: 2, stars: 16, paper: 24 });

  const A = [[2018, ['Macaron Priority card 14/2/2018']], [2019, ['Banno New Year Postcard']], [2020, ['2020 Instagram Game Story & Free Stickers', '1st Best of 2020']], [2021, ['2nd Best of 2021']], [2022, ['1st Glory Award 2022 ประกาศ 10 รางวัลแห่งปี', '3rd Best of 2022']], [2023, ['4th Best of 2023']], [2024, ['1st Best of Dump 2024', 'Banno New year Quiz film of dream 2024']], [2025, ['Banno Award : Dump Bingo!', 'Best of Dump 2025 + Postcard Award']]];

  let playing = false;
  async function play() {
    if (playing) return; playing = true; const quiet = Sky.RM; S.stop(); Sound.start(); Sound.lift(1); Sky.clear(); Sky.swirl(0); Sky.dimTo = 0; Sky.rise(.12, 800); Rig.show(false); Rig.rot = 0; Rig.feel('idle');
    // 1. the postcards of the new year are dealt on the table
    let c = put(`<p class="big up" style="margin-top:15vh">จำโปสการ์ดใบนี้<br>ได้ไหม</p><div class="cards">${[['mint', 'blue-smile', '-14deg', '-34%', '2%', 0], ['gold', 'gold-grin', '13deg', '34%', '1%', .16], ['', 'gold-gentle', '-2deg', '0%', '0%', .32]].map(([k, im, r, x, y, d]) => `<div class="pc ${k}" style="--tilt:${r};--x:${x};--y:${y};--d:${d}s"><div class="pic"><img src="assets/cards/${im}.webp" alt=""></div><b>Banno&rsquo;s Diary</b></div>`).join('')}</div>`);
    for (const t of [200, 160, 160]) { await S.beat(t); Sound.whoosh(.35); } await S.beat(1500);
    // 2. the picture moves, and Banno is out of it
    const top = $$('.pc', c)[2], im = $('img', top); Sound.scratch(); top.classList.add('shake'); await S.beat(620); top.classList.remove('shake'); void top.offsetWidth; top.classList.add('shake'); Sound.charge(.5); await S.beat(520);
    const r = im.getBoundingClientRect(); Rig.at(r.left - S.left + r.width / 2, r.top + r.height * .5, r.width * 1.05); Rig.show(true); top.classList.add('empty'); Rig.feel('wow'); Rig.squash(9); S.flash('#fff1c9', 700); Sound.win(); Sky.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 70, power: 2.2, stars: 22, paper: 30 }); $('.big', c).style.opacity = 0; await Rig.fly(W() / 2, H() * .47, Math.min(W() * 1.02, H() * .56), 520, { ease: 'back' }); Rig.feel('joy', 900); await S.beat(620);
    c.classList.add('gone2'); Sound.whoosh(.8); await S.beat(420);
    c = put('<p class="big up" style="margin-top:14vh">ย้อนกลับไปดู</p><p class="num up" style="--i:1;white-space:nowrap;font-size:clamp(36px,10.8vw,58px);margin-top:8px">Banno Award</p>'); Sky.rise(.35, 1500); Sky.boost(1500, 1.6); Rig.feel('wave', 1500); Rig.fly(W() / 2, H() * .62, Math.min(W() * .84, H() * .42), 600, { ease: 'io' }); await S.beat(1500);
    // 3. every year is a frame of the film
    Sound.reel(1.2); const foot = Math.min(W() * .44, H() * .21), step = H() * .84; Rig.fly(W() / 2, H() - foot * .42, foot, 600, { ease: 'io' });
    c = put(`<div class="reelf" style="height:${step * (A.length - 1) + H()}px;transform:translateY(${H()}px)"><div class="strip2"></div>${A.map(([y, L], i) => `<div class="fyr" style="top:${i * step + H() * .085}px"><b class="num">${y}</b>${L.map((t) => `<p>${t.replace('&', '&amp;')}</p>`).join('')}</div>`).join('')}</div>`);
    const film = $('.reelf', c), ys = $$('.fyr', c); await S.beat(60);
    for (const [i, [, L]] of A.entries()) { film.style.transform = `translateY(${-i * step}px)`; Sound.whoosh(.25); Sky.boost(1300, .3); Rig.squash(3); await S.beat(170); ys[i].classList.add('on'); Sound.note(i); if (i % 3 === 1) Rig.feel('wow', 700); if (i % 3 === 2) Rig.feel('joy', 700); await S.beat(L.length > 1 ? 1250 : 820); }
    // 4. the film runs out into the new year
    film.style.transition = 'transform .8s cubic-bezier(.6,0,1,.6)'; film.style.transform = `translateY(${-A.length * step - H()}px)`; Sky.boost(2200, 1.4); Sound.charge(.9); Rig.feel('stars'); Rig.fly(W() / 2, H() * .65, Math.min(W() * .8, H() * .38), 800, { ease: 'io', spin: quiet ? 0 : 1 }); Sky.rise(.9, 1800); await S.beat(900);
    c = put(`<p class="big up" style="margin-top:12vh">และปีนี้</p><div class="y26 num"></div><div class="late2"></div>`); await S.beat(450); const box = $('.y26', c);
    for (const n of '2026') { const s = document.createElement('span'); s.textContent = n; box.append(s); Sound.slam(); Sky.shake = quiet ? 0 : .5; Sky.burst(innerWidth / 2 + (box.children.length - 2.5) * W() * .18, H() * .24, { n: 18, stars: 6, power: 1.2 }); await S.beat(170); }
    S.flash('#fff1c9', 1100); Sound.win(); boom(.26, 80); Rig.feel('joy'); Rig.squash(10); Sky.swirl(1, innerWidth / 2, H() * .65); $('.late2', c).innerHTML = '<p class="big up" style="font-size:clamp(28px,8.2vw,42px)">Wrapped Banno Award</p>'; for (const [x, w] of [[.2, .1], [.8, .35]]) Sky.firework(innerWidth / 2 + (x - .5) * Math.min(innerWidth, 520), H() * .2, undefined, .9, w); await S.beat(1500);
    const tail = document.createElement('p'); tail.className = 'lead up foot'; tail.style.top = '85%'; tail.textContent = 'Best of Dump 2026 + Postcard Award'; c.append(tail); Sound.note(8); await S.beat(1700);
    // 5. what is waiting inside
    Rig.fly(W() / 2, H() * .65, Math.min(W() * .86, H() * .4), 700, { ease: 'io' });
    for (const [i, [a, b, mood]] of [['ปีนี้คุณออก<br>กี่เฟรม', '?', 'think'], ['ออกเฟรมกับใคร<br>บ่อยที่สุด', '?', 'shy'], ['แล้วได้<br>รางวัลอะไร', '?', 'stars']].entries()) { put(`<div class="ask"><p class="big up">${a}</p><p class="q up" style="--i:1">${b}</p></div>`); Rig.feel(mood); Rig.squash(4); Sound.note(3 + i * 2); await S.beat(1150); }
    // 6. go and open yours
    Rig.feel('wave'); Rig.fly(W() / 2, H() * .5, Math.min(W() * .82, H() * .4), 800, { ease: 'back' }); Sound.lift(2); Sound.win();
    put(`<div class="ask" style="top:12.5%"><p class="big up">ไปเปิด Wrapped<br>ของคุณกัน</p></div><div class="foot"><p class="lead up" style="--i:1">พิมพ์ชื่อเล่น หรือสแกนโปสการ์ด</p><a class="url" href="${home}">bannodiary.github.io/wrapped2026-2</a></div>`); boom(.3, 70);
    for (let k = 0; k < 6; k++) { Sky.firework(innerWidth / 2 + (k % 2 ? 1 : -1) * Math.min(innerWidth, 520) * (.24 + Math.random() * .14), H() * (.1 + Math.random() * .16), k, .85); await S.beat(900); }
    playing = false;
  }
  // the first page is the postcard sky with one line on it: start recording, then tap
  put('<p class="lead up" style="margin-top:46vh">แตะจอเพื่อเริ่ม</p>'); Promise.all([...['blue-smile', 'gold-grin', 'gold-gentle'].map((n) => `assets/cards/${n}.webp`)].map((s) => { const i = new Image(); i.src = s; return i.decode().catch(() => {}); }));
  addEventListener('click', (e) => { if (!e.target.closest('a')) play(); }); addEventListener('contextmenu', (e) => e.preventDefault()); for (const ev of ['gesturestart', 'dblclick']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  window.Promo = { play };
})();
