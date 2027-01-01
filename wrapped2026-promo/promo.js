// The story, in one take: Banno Award 2026 is back → the face of everyone who got one → they become one card →
// it cracks and Banno bursts out → the roll of film rewinds, every year as long as the next → and winds forward to today and the link.
(() => {
  const HOME = 'https://bannodiary.github.io/wrapped2026/';
  const IMG = '../wrapped2026-promo/img/';
  const CARD = 'assets/cards/blue-excited.webp';
  const THIS_YEAR = 2026;
  const EACH = 1000; // ms from one year to the next, the same for all
  const WIND = 340;  // ms of it spent moving

  // newest first; face: the Banno of that year, in img/b<year>.webp
  const YEARS = [
    { year: 2025, face: 2025, color: '#6a3fc4', made: ['Banno Award\u00a0: Dump Bingo!', 'Best of Dump 2025 + Postcard Award'] },
    { year: 2024, face: 2024, color: '#28408f', made: ['1st Best of Dump 2024', 'Banno New year Quiz film of dream 2024'] },
    { year: 2023, face: 2022, color: '#14788f', made: ['4th Best of 2023'] },
    { year: 2022, face: 2022, color: '#a8791c', made: ['1st Glory Award 2022 ประกาศ 10 รางวัลแห่งปี', '3rd Best of 2022'] },
    { year: 2021, face: 2021, color: '#3b77cf', made: ['2nd Best of 2021'] },
    { year: 2020, face: 2020, color: '#1f9a72', made: ['2020 Instagram Game Story &amp; Free Stickers', '1st Best of 2020'] },
    { year: 2019, face: 2019, color: '#c23a34', made: ['Banno New\u00a0Year Postcard'] },
    { year: 2018, face: 2018, color: '#2f63b8', made: ['Macaron Priority\u00a0card 14/2/2018'] },
  ];
  const faceOf = (year) => `${IMG}b${year}.webp?v=3`;

  let clock = 0; // ms of the story so far; it stands still while the page is hidden
  const view = Stage.view, beat = Stage.beat, W = () => Stage.W, H = () => Stage.H, u = Roll.unit;

  // ── tools ──
  // a new scene; the one before it is cut, or fades
  function scene(html = '', { fade = false } = {}) {
    for (const old of $$('.p-scene', view)) {
      if (!fade) { old.remove(); continue; }
      old.classList.add('out');
      setTimeout(() => old.remove(), 200);
    }
    const el = document.createElement('section');
    el.className = 'p-scene';
    el.innerHTML = html;
    view.append(el);
    return el;
  }

  function slam(power = 1) {
    Sound.slam();
    if (Sky.RM) return;
    Sky.shake = .5 * power;
    const jolt = (x, y) => ({ transform: `translate(${x * power}px,${y * power}px) scale(1.05)` });
    document.body.animate([jolt(7, -5), jolt(-6, 4), jolt(3, 0), { transform: 'none' }], 170);
  }

  function flash(opacity, ms) {
    const background = '#fff6da';
    $('#flash').animate([{ opacity: Sky.RM ? .2 : opacity, background }, { opacity: 0, background }], ms);
  }

  const burst = (y, look) => Sky.burst(innerWidth / 2, y, look);

  function reset() {
    Stage.stop();
    Sky.clear();
    Sky.rise(.12, 500);
    Rig.show(false);
    Rig.rot = 0;
    Rig.feel('idle');
    Roll.close();
    Wall.set({ show: 'winners', on: 0, count: 0, pull: 0, cy: .48 });
    Sound.start();
    Sound.lift(1);
  }

  // ── the scenes ──
  async function itIsBack() {
    scene('<div class="p-mid"><p class="p-big p-pop">กลับมาแล้ว</p><p class="p-award p-pop" style="--i:2">Banno Award<b>2026</b></p></div>');
    slam(.8);
    Sound.note(1);
    burst(H() * .5, { n: 50, power: 2, stars: 16, paper: 20 });
    await beat(1350);

    scene('<div class="p-mid"><p class="p-big p-pop">และโฉมหน้าผู้ได้รับ<br>รางวัลทั้งหมด<br>ในปีนี้คือ...</p></div>');
    Sound.whoosh(.35);
    Sound.charge(1.2);
    await beat(1250);
  }

  // faster and faster, until the wall is full; then all of them run into one point
  async function everyoneWhoGotOne() {
    const STEPS = 14, all = Wall.slots();
    scene();
    Wall.set({ on: 1 });
    for (let k = 1; k <= STEPS; k++) {
      Wall.glide({ count: all * (k / STEPS) ** 1.7 + (k === STEPS ? 8 : 0) }, 125);
      Sound.tick(k * 3);
      if (k % 5 === 0) Sound.note(k / 5);
      await beat(125);
    }
    slam(.7);
    await beat(750);
    Sound.whoosh(.7);
    Wall.glide({ pull: 1 }, 620);
    await beat(430);
  }

  async function theCardCracks() {
    const el = scene(`<div class="p-card"><div class="p-pic"><img src="${CARD}" alt=""></div><b>Banno&rsquo;s Diary</b><i></i></div>`);
    const card = $('.p-card', el);
    await beat(330);
    Wall.set({ on: 0, pull: 0, show: 'friends' });
    Sound.charge(.9);
    for (const [k, ms] of [[1, 260], [2, 230], [3, 230]]) {
      card.dataset.crack = k;
      Sound.crack(k * 2);
      await beat(ms);
    }

    const r = $('img', card).getBoundingClientRect(), y = r.top + r.height / 2;
    scene();
    slam(1.4);
    flash(.95, 420);
    Sound.win();
    burst(y, { n: 80, power: 2.4, stars: 24, paper: 40 });
    Wall.set({ on: .95, speed: 7, dim: .42 });
    Rig.at(W() / 2, y, r.width);
    Rig.show(true);
    Rig.feel('joy');
    Rig.squash(12);
    await Rig.fly(W() / 2, H() * .5, Math.min(W() * 1.12, H() * .6), 330, { ease: 'back' });
    await beat(300);
  }

  async function backThroughTheYears() {
    const today = {
      color: '#1d2a86', cls: 'p-today', picture: '',
      words: `<p>ของคุณรออยู่ในนี้</p><small>พิมพ์ชื่อเล่นแล้วเปิดดูเลย</small><a target="_top" href="${HOME}">bannodiary.github.io<br>/wrapped2026</a>`,
    };
    const years = YEARS.map(({ face, color, made }) => ({
      color, picture: `<img class="p-${face}" src="${faceOf(face)}" alt="">`, words: made.map((t) => `<p>${t}</p>`).join(''),
    }));
    Roll.open($('.p-roll', scene(Roll.html([today, ...years]))), THIS_YEAR);
    Wall.set({ speed: -.6, dim: 0 });
    Rig.fly(W() / 2, H() * 1.5, u() * 90, WIND, { ease: 'io' }).then(() => Rig.show(false));

    const start = clock, until = (ms) => beat(Math.max(0, start + ms - clock)); // from the first year on, so small waits never add up
    for (let n = 1; n <= YEARS.length; n++) {
      const turn = (n - 1) * EACH;
      Roll.glide({ at: n }, WIND);
      Sound.shutter();
      await until(turn + WIND - 60); // the character lands just before the film stands still
      Roll.land(n);
      Sound.slam();
      Sound.note(YEARS.length + 1 - n);
      await until(turn + EACH);
    }
  }

  async function andToToday() {
    $('.p-roll', view).classList.add('p-end');
    Roll.glide({ at: 0 }, 1250);
    Wall.glide({ on: 0 }, 900);
    Sound.reel(1.2);
    Sound.whoosh(1.2);
    await beat(1130);

    slam(.9);
    flash(.45, 320);
    Sound.win();
    Sound.lift(2);
    Sky.rise(.75, 900);
    burst(H() * .4, { n: 60, power: 2, stars: 20, paper: 30 });
    Rig.at(W() / 2, H() * .5, u() * 30);
    Rig.show(true);
    Rig.feel('wave');
    Rig.fly(W() / 2, H() * .428, u() * 55, 420, { ease: 'back' });
    for (let k = 0; k < 5; k++) {
      const side = k % 2 ? 1 : -1;
      Sky.firework(innerWidth / 2 + side * u() * (30 + Math.random() * 12), H() * (.16 + Math.random() * .22), k, .8);
      await beat(800);
    }
  }

  let ready = false, playing = false;
  async function play() {
    if (playing) return;
    playing = true;
    reset();
    await itIsBack();
    await everyoneWhoGotOne();
    await theCardCracks();
    await backThroughTheYears();
    await andToToday();
    playing = false;
  }

  // ── one clock for everything on the page ──
  let last = performance.now();
  function tick(now) {
    requestAnimationFrame(tick);
    const real = Math.min(.4, Math.max(.001, (now - last) / 1000)), dt = Math.min(.05, real);
    last = now;
    if (document.hidden) return;
    clock += real * 1000;
    for (const task of [...Stage.tasks]) task(dt);
    Stage.tick(real);
    Rig.frame(dt);
    Sky.frame(dt);
    Wall.frame(dt);
    Roll.frame(dt);
  }

  // ── the first page is quiet: start recording, then tap once everything is here ──
  Stage.size();
  Rig.at(W() / 2, H() * .5, W() * .6);
  Rig.show(false);
  Sky.onOpen = () => Sound.boom();
  requestAnimationFrame(tick);

  const hint = $('p', scene('<div class="p-mid"><p class="p-hint">รอแป๊บนะ</p></div>'));
  const pictures = [CARD, ...new Set(YEARS.map((y) => faceOf(y.face)))].map((src) => Object.assign(new Image(), { src }).decode().catch(() => {}));
  Promise.all([Wall.ready, document.fonts.load('600 40px Cinzel', '2026').catch(() => {}), ...pictures]).then(() => {
    ready = true;
    hint.textContent = 'แตะจอเพื่อเริ่ม';
  });

  addEventListener('click', (e) => { if (ready && !e.target.closest('a')) play(); });
  for (const name of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(name, (e) => e.preventDefault(), { passive: false });
  window.Promo = { play }; // for render.mjs
})();
