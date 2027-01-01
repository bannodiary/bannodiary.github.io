// The wall of faces behind everything. It shows one of two walls:
//   winners  everyone who was handed a card this year, in the order they got it
//   friends  the friends who were in the Dumps, in columns that run up and down
const Wall = (() => {
  const WINNERS = { count: 169, cols: 14, cell: 112 };
  const FRIENDS = { count: 192, cols: 12, cell: 132, perSheet: 96 };
  const IMG = '../wrapped2026-promo/img/';

  const picture = (src) => Object.assign(new Image(), { src });
  const winners = picture(`${IMG}r0.webp?v=2`);
  const friends = [picture(`${IMG}f0.webp?v=1`), picture(`${IMG}f1.webp?v=1`)];
  let sheets = []; // the friends again as canvases, which draw faster than pictures

  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  canvas.id = 'wall';
  $('#sky').after(canvas);

  // show: which wall · on: how much of it is seen · speed: of the columns · dim: night over the friends
  // count: how many winners are up · pull: 0 the wall … 1 all of them in one point, at cy of the height
  const wall = glider({ show: 'friends', on: 0, speed: 1, dim: .5, count: 0, pull: 0, cy: .5 });
  let run = 0; // how far the columns have come, in cells
  let w = 0, h = 0, k = 1;

  const noise = (n) => ((Math.sin(n * 127.1) * 43758.5453) % 1 + 1) % 1; // the same number for the same n, 0 … 1

  function fit() {
    const ratio = Math.min(3, devicePixelRatio || 1);
    if (w !== innerWidth || h !== innerHeight || k !== ratio) {
      [w, h, k] = [innerWidth, innerHeight, ratio];
      canvas.width = w * k;
      canvas.height = h * k;
    }
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, w, h);
  }

  // the fewest columns that give everyone a place
  function grid() {
    const room = (cols) => cols * Math.ceil(h * cols / w);
    let cols = 1;
    while (room(cols) < WINNERS.count) cols++;
    return { cols, slots: room(cols), size: w / cols };
  }

  function drawWinners() {
    const { cols, slots, size } = grid(), { count, cell } = WINNERS;
    for (let i = 0; i < Math.min(slots, Math.ceil(wall.count)); i++) {
      const born = Math.min(1, (wall.count - i) / 7);
      let x = (i % cols + .5) * size, y = (Math.floor(i / cols) + .5) * size, z = size * (1 + (1 - born) * .9);
      if (wall.pull) { // on a spiral into the middle, each in its own time
        const gone = Math.min(1, Math.max(0, wall.pull * 1.5 - noise(i * 3.3) * .5)) ** 2;
        if (gone >= 1) continue;
        const turn = gone * 2.4, dx = (x - w / 2) * (1 - gone), dy = (y - h * wall.cy) * (1 - gone);
        x = w / 2 + dx * Math.cos(turn) - dy * Math.sin(turn);
        y = h * wall.cy + dx * Math.sin(turn) + dy * Math.cos(turn);
        z = size * (1 - gone * .6);
      }
      const who = i % count, sx = who % WINNERS.cols * cell, sy = Math.floor(who / WINNERS.cols) * cell;
      g.drawImage(winners, sx + 1, sy + 1, cell - 2, cell - 2, x - z / 2 + .75, y - z / 2 + .75, z - 1.5, z - 1.5);
      if (born < 1) { // a flash as they land
        g.globalAlpha = (1 - born) * .8;
        g.fillStyle = '#fff6da';
        g.fillRect(x - z / 2, y - z / 2, z, z);
        g.globalAlpha = 1;
      }
    }
  }

  function drawFriends() {
    const { count, cell, perSheet } = FRIENDS;
    const cols = Math.max(8, Math.round(w / 56)), size = w / cols, rows = Math.ceil(h / size) + 1;
    for (let c = 0; c < cols; c++) {
      const off = run * (c % 2 ? 1 : -1) * (.8 + noise(c) * .5), whole = Math.floor(off);
      for (let r = -1; r < rows; r++) {
        const who = (((r - whole) * 7 + c * 31) % count + count) % count, sheet = sheets[Math.floor(who / perSheet)], at = who % perSheet;
        if (sheet) g.drawImage(sheet, at % FRIENDS.cols * cell + 1, Math.floor(at / FRIENDS.cols) * cell + 1, cell - 2, cell - 2, c * size + 1, (r + off - whole) * size + 1, size - 2, size - 2);
      }
    }
    if (wall.dim) {
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = `rgba(8,12,62,${wall.dim})`;
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'source-over';
    }
  }

  const ready = Promise.all([winners, ...friends].map((i) => i.decode().catch(() => {}))).then(() => {
    sheets = friends.map((im) => {
      const sheet = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight });
      sheet.getContext('2d').drawImage(im, 0, 0);
      return sheet;
    });
  });

  return Object.assign(wall, {
    ready,
    slots: () => { fit(); return grid().slots; },
    frame(dt) {
      wall.step(dt);
      run += dt * wall.speed * (Sky.RM ? .25 : 1);
      canvas.style.opacity = wall.on;
      if (wall.on < .01) return;
      fit();
      wall.show === 'winners' ? drawWinners() : drawFriends();
    },
  });
})();
