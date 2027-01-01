// The years as one roll of film. roll.at says which frame is in the gate: 0 is this year, 1 last year, and so on.
// The frames, the holes along the edges and the number all follow it. The number stands between the frames' colour and their pictures.
const Roll = (() => {
  const HEIGHT = 177.78; // of a frame, in hundredths of its width
  const roll = glider({ at: 0 });
  let box = null, frames = [], wheels = [], newest = 0;

  const unit = () => Math.min(innerWidth / 100, innerHeight / HEIGHT); // the --u of promo.css, in pixels

  const pen = document.createElement('canvas').getContext('2d'), widths = {};
  function widthOf(digit) { // in em
    if (!widths[digit]) {
      pen.font = '600 200px Cinzel';
      widths[digit] = pen.measureText(digit).width / 200;
    }
    return widths[digit];
  }

  function place() {
    const tall = HEIGHT * unit();
    for (const f of frames) {
      const off = roll.at - f.dataset.n;
      f.style.visibility = Math.abs(off) < 1 ? '' : 'hidden';
      f.style.transform = `translateY(${off * tall}px)`;
    }
    box.style.setProperty('--run', `${roll.at * tall}px`);

    // the number turns like a counter: the older year comes down from above, the newer one leaves below
    const year = newest - roll.at, older = Math.floor(year + 1e-6), part = Math.max(0, year - older);
    wheels.forEach((wheel, i) => {
      const a = String(older)[i], b = String(older + 1)[i], [up, down] = wheel.children, still = a === b || !part;
      up.textContent = a;
      down.textContent = b;
      down.style.visibility = still ? 'hidden' : '';
      up.style.transform = `translate(-50%,${still ? 0 : -part * 100}%)`;
      down.style.transform = `translate(-50%,${(1 - part) * 100}%)`;
      wheel.style.width = `${widthOf(a) * (1 - part) + widthOf(b) * part}em`;
    });
  }

  return Object.assign(roll, {
    unit,
    // list: newest first, each { year, color, picture, words, cls }
    html: (list) => {
      const frame = ({ color, cls = '' }, n, inside) => `<div class="p-frame ${cls}" data-n="${n}" style="--c:${color}">${inside}</div>`;
      return `<div class="p-roll">
        ${list.map((f, n) => frame(f, n, '<i class="p-color"></i>')).join('')}
        <div class="p-title"><p><span>Wrapped </span>Banno Award</p><div class="p-year">${'<b><i></i><i></i></b>'.repeat(4)}</div></div>
        ${list.map((f, n) => frame(f, n, `${f.picture}<div class="p-pane">${f.words}</div>`)).join('')}
        <u></u><u></u></div>`;
    },
    open(el, year) {
      box = el;
      newest = year;
      frames = $$('.p-frame', el);
      wheels = $$('.p-year b', el);
      roll.set({ at: 0 });
      place();
    },
    close() { box = null; },
    land(n) { for (const f of frames) f.classList.toggle('on', +f.dataset.n === n); }, // the one in the gate bounces
    frame(dt) {
      roll.step(dt);
      if (box) place();
    },
  });
})();
