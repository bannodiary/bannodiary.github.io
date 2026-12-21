// Scene transitions that go with the star warp.
//  clouds(): clouds rush out from the centre past the edges, as if flying through them at warp speed.
//  stars():  a light shower of sparkles sweeping across, for scene changes inside a chapter.
(function (g) {
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches && !/[?&]motion/.test(location.search);
  let cloudImgs; // cloud SVGs as images: drawn once, then only moved (cheap on phones)
  const cloudSrc = () => cloudImgs || (cloudImgs = [1, 2, 3, 4].map((i) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(Art.cloud('pearl', i).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))));
  // where each cloud flies to (vw/vh-ish units relative to the stage), and when it starts
  const PATHS = [[-75, -55, 0], [80, -45, 0.06], [-85, 35, 0.12], [78, 50, 0.04], [-20, 85, 0.18], [30, -85, 0.1], [-60, 0, 0.22], [65, 5, 0.16]];

  function clouds(stage) {
    if (reduce() || !g.Art) return;
    const src = cloudSrc();
    const el = document.createElement('div');
    el.className = 'tx-clouds';
    el.innerHTML = PATHS.map(([x, y, d], i) => `<img src="${src[i % 4]}" alt="" style="--x:${x}%;--y:${y}%;--d:${d}s">`).join('') +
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

  g.Tx = { clouds, stars };
})(window);
