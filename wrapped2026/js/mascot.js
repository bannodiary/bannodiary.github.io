// Banno 2026 — the year's character, cut into layers (assets/mascot/*.webp) so each part can move.
// Layer boxes are % of the 1025×1088 artwork, bottom to top in drawing order.
(function (g) {
  const LAYERS = [
    ['base', 22.37, 34.19, 56.57, 36.4], ['ribbon', 59.56, 10.05, 33.94, 39.71], ['sparkR', 66.84, 44.98, 17.69, 18.75],
    ['tailL', 19.12, 50.37, 8.97, 19.61], ['bodyA1', 17.3, 48.77, 67.62, 48.77], ['hairBack', 25.62, 16.05, 53.58, 42.89],
    ['bodyA2', 38.75, 49.88, 36.93, 26.84], ['arm', 24.58, 55.39, 24.32, 10.66], ['bodyB', 42.39, 53.68, 31.86, 17.28],
    ['head', 19.12, 3.19, 58.65, 54.53], ['sparkL', 14.82, 36.52, 23.8, 24.63], ['bodyC', 25.49, 56.13, 47.46, 30.64],
  ];
  // eyelids for blinking: skin over each eye, a closed-eye line, then the brow drawn again on top
  const LIDS = `<svg class="m-lids" viewBox="0 0 1025 1088" aria-hidden="true">
    <g fill="#F9DBC4"><ellipse cx="470" cy="465" rx="44" ry="49"/><ellipse cx="657.5" cy="456" rx="44" ry="49"/></g>
    <g fill="none" stroke="#160F0A" stroke-width="9" stroke-linecap="round"><path d="M436 470Q470 494 505 468"/><path d="M623 461Q657 485 692 459"/></g>
    <g fill="#000"><path d="M513.79 435.548C514.672 432.923 513.259 430.081 510.635 429.199L441.959 406.128C439.334 405.246 436.492 406.659 435.611 409.283C434.729 411.908 436.142 414.75 438.766 415.632L507.442 438.703C510.067 439.585 512.909 438.172 513.79 435.548Z"/>
    <path d="M696.09 400.555C695.302 398.201 692.754 396.932 690.399 397.72L620.943 420.991C618.589 421.78 617.32 424.328 618.109 426.682C618.897 429.037 621.446 430.306 623.8 429.517L693.256 406.246C695.61 405.457 696.879 402.909 696.09 400.555Z"/></g></svg>`;
  const SHY = `<svg class="m-shy" viewBox="0 0 1025 1088" aria-hidden="true"><g stroke="#e8846a" stroke-width="7" stroke-linecap="round">
    <path d="M410 520l14-22M432 522l14-22M454 524l14-22"/><path d="M640 512l14-22M662 514l14-22M684 516l14-22"/></g></svg>`;
  const TAP_LINES = ['ฮึบ!', 'อยู่ตรงนี้นะ', 'ดูต่อเลย!', 'ปีนี้สนุกมากเลยเนอะ', 'แตะขวาเพื่อไปต่อนะ', 'ว้าว!'];

  let el, say, sayT, reactT, base = 'idle';
  const v = (u) => u + (g.ASSET_V ? '?v=' + g.ASSET_V : '');

  function mount(stage) {
    if (el) return el;
    el = document.createElement('div');
    el.className = 'mascot at-off no-tap'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<div class="m-fig">${LAYERS.map(([n, x, y, w, h]) =>
      `<div class="ml ml-${n}"><img src="${v('assets/mascot/' + n + '.webp')}" alt="" draggable="false" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%">${n === 'head' ? LIDS + SHY : ''}</div>`).join('')}
      <i class="m-hit"></i></div><p class="m-say"></p>`;
    say = el.querySelector('.m-say');
    el.querySelector('.m-hit').addEventListener('click', (e) => {
      e.stopPropagation();
      react(Math.random() < 0.5 ? 'cheer' : 'wave');
      talk(TAP_LINES[Math.floor(Math.random() * TAP_LINES.length)], 1800);
      g.Sound && Sound.sparkle && Sound.sparkle();
    });
    stage.appendChild(el);
    return el;
  }

  function talk(text, ms = 3200) {
    if (!el) return; clearTimeout(sayT);
    if (!text) { say.classList.remove('on'); return; }
    say.textContent = text; say.classList.remove('on'); void say.offsetWidth; say.classList.add('on');
    sayT = setTimeout(() => say.classList.remove('on'), ms);
  }

  function setMood(m) { base = m || 'idle'; el.dataset.mood = base; }

  // a short burst of another mood, then back to the scene's mood
  function react(m, ms = 1500) {
    if (!el) return; clearTimeout(reactT);
    el.dataset.mood = m; reactT = setTimeout(() => { el.dataset.mood = base; }, ms);
  }

  // per-scene role: { at: 'corner'|'greet'|'peek'|'off', mood, say, delay }
  function scene(role) {
    if (!el) return; clearTimeout(reactT); talk('');
    const r = role || { at: 'corner' };
    el.className = `mascot at-${r.at || 'corner'} no-tap`;
    setMood(r.mood);
    if (r.say) setTimeout(() => { if (el.classList.contains('at-' + (r.at || 'corner'))) talk(r.say, r.sayMs || 3400); }, r.delay ?? 900);
  }

  function hide() { if (el) { el.className = 'mascot at-off no-tap'; talk(''); } }

  g.Mascot = { mount, scene, react, talk, hide };
})(window);
