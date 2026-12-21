// Scene transitions that go with the star warp.
//  clouds(): clouds rush out from the centre past the edges, as if flying through them at warp speed.
//  stars():  a light shower of sparkles sweeping across, for scene changes inside a chapter.
(function (g) {
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches && !/[?&]motion/.test(location.search);
  const TONES = ['mint', 'lav', 'pearl', 'mint'];
  // where each cloud flies to (vw/vh-ish units relative to the stage), and when it starts
  const PATHS = [[-75, -55, 0], [80, -45, 0.06], [-85, 35, 0.12], [78, 50, 0.04], [-20, 85, 0.18], [30, -85, 0.1], [-60, 0, 0.22], [65, 5, 0.16]];

  function clouds(stage) {
    if (reduce() || !g.Art) return;
    const el = document.createElement('div');
    el.className = 'tx-clouds';
    el.innerHTML = PATHS.map(([x, y, d], i) => `<img src="assets/cloud.webp" class="art-cloud tone-${TONES[i % 4]}" alt="" style="--x:${x}%;--y:${y}%;--d:${d}s">`).join('') +
      Array.from({ length: 10 }, (_, i) => `<i class="tx-star" style="--x:${((i * 71) % 180) - 90}%;--y:${((i * 47) % 180) - 90}%;--d:${(i * 0.05).toFixed(2)}s">${Art.sparkle(i % 3 ? '#fff' : '#ffe08a')}</i>`).join('');
    stage.appendChild(el);
    setTimeout(() => el.remove(), 1700);
  }

  function stars(stage) {
    if (reduce() || !g.Art) return;
    const el = document.createElement('div');
    el.className = 'tx-stars';
    el.innerHTML = Array.from({ length: 9 }, (_, i) =>
      `<i style="left:${20 + (i * 29) % 90}%;top:${-10 + (i * 41) % 60}%;--d:${(i * 0.045).toFixed(2)}s;--s:${8 + (i * 5) % 12}px">${Art.sparkle(i % 2 ? '#fff' : '#ffe08a')}</i>`).join('');
    stage.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  // A small constellation drawing itself into the sky of a scene (behind the content).
  const SHAPES = [
    [[0, .7], [.18, .45], [.38, .5], [.55, .3], [.78, .38], [1, .1], [.86, .62]],
    [[0, .2], [.22, .55], [.5, .35], [.78, .6], [1, .25]],
    [[.1, .9], [.3, .55], [.5, .2], [.7, .55], [.9, .9], [.3, .55], [.7, .55]],
    [[0, .5], [.25, .3], [.45, .5], [.7, .2], [1, .4], [.7, .2], [.6, 0]],
    [[.2, 0], [.1, .45], [.5, .65], [.9, .45], [.8, 0], [.5, .65], [.5, 1]],
  ];
  function constellation(scene, n = 0) {
    if (!scene) return;
    // drawn in real pixels, so the stars stay round and the lines meet them exactly on any screen
    const W = scene.clientWidth || 375, H = scene.clientHeight || 700;
    const pts = SHAPES[n % SHAPES.length], right = n % 2;
    const w = Math.min(W * (0.34 + ((n * 7) % 14) / 100), 220), h = w * (0.42 + ((n * 5) % 8) / 40);
    const x0 = right ? W - 18 - w : 18, y0 = Math.max(70, H * (0.09 + ((n * 13) % 10) / 100));
    const P = pts.map(([x, y]) => [Math.round(x0 + x * w), Math.round(y0 + y * h)]);
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    el.setAttribute('viewBox', `0 0 ${W} ${H}`); el.setAttribute('class', 'constel');
    el.innerHTML = `<polyline points="${P.map((p) => p.join(',')).join(' ')}" pathLength="100"/>` +
      P.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i % 3 ? 1.8 : 2.6}" style="--d:${(0.25 + i * 0.16).toFixed(2)}s"/>`).join('');
    scene.prepend(el);
  }
  // Sprocket edges down both sides: the whole film runs like a reel through a projector.
  function filmEdges(stage) {
    if (stage.querySelector('.film-edge')) return;
    const el = document.createElement('div'); el.className = 'film-edge'; el.innerHTML = '<i></i><i></i>';
    stage.prepend(el);
  }

  g.Tx = { clouds, stars, constellation, filmEdges };
})(window);
