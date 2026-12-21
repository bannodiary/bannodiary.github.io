// Banno 2026 — the year's character, cut into layers (assets/mascot/*.webp) so each part can move.
// It shows up at set moments: it pops up once the card is scanned and walks into the gate (opening),
// it rides a cloud across some chapter changes, and it pops up for the special prize (the pack).
(function (g) {
  const LAYERS = [ // % of the 1025×1088 artwork, bottom to top in drawing order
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

  let el, say, sayT, reactT, base = 'idle', flying = null;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches && !/[?&]motion/.test(location.search);

  function mount(stage) {
    if (el) { if (el.parentNode !== stage) stage.appendChild(el); return el; }
    el = document.createElement('div');
    el.className = 'mascot at-off no-tap'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<div class="m-fig">${LAYERS.map(([n, x, y, w, h]) =>
      `<div class="ml ml-${n}"><img src="assets/mascot/${n}.webp" alt="" draggable="false" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%">${n === 'head' ? LIDS + SHY : ''}</div>`).join('')}
      <i class="m-hit"></i></div><p class="m-say"></p>`;
    say = el.querySelector('.m-say');
    el.querySelector('.m-hit').addEventListener('click', (e) => {
      e.stopPropagation();
      react(Math.random() < 0.5 ? 'cheer' : 'wave');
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
  function react(m, ms = 1500) { // a short burst of another mood, then back
    if (!el) return; clearTimeout(reactT);
    el.dataset.mood = m; reactT = setTimeout(() => { el.dataset.mood = base; }, ms);
  }
  // New spot: if it was hidden, jump there without sliding across the screen, then pop in.
  function place(at, extra = '') {
    const wasHidden = el.classList.contains('gone') || el.classList.contains('at-off');
    el.style.cssText = wasHidden ? 'transition:none' : '';
    el.className = `mascot at-${at} no-tap ${extra} ${wasHidden ? 'appear' : ''}`.replace(/\s+/g, ' ').trim();
    if (wasHidden) { void el.offsetWidth; el.style.transition = ''; setTimeout(() => el && el.classList.remove('appear'), 800); }
  }
  const shown = () => !!el && !el.classList.contains('at-off') && !el.classList.contains('gone');

  // Opening, once the card is scanned (or the film is opened): the character pops up big, in a flash of light.
  function intro(stage) {
    const fromCard = el && el.classList.contains('at-emerge');
    mount(stage); talk(''); clearTimeout(reactT); clearTimeout(flying); flying = null;
    if (fromCard) { // zoom into the gate scene, and the big character dashes down to its spot in front of the door
      const from = el.getBoundingClientRect();
      el.style.cssText = 'transition:none'; el.className = 'mascot at-hero no-tap'; setMood('cheer');
      const to = el.getBoundingClientRect();
      el.style.transformOrigin = '0 0';
      el.style.transform = `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width})`;
      const sc = stage.querySelector('.scene.sc-welcome') || stage.lastElementChild; // zoom the gate scene in, not the character
      if (sc) { sc.classList.add('zoomin'); setTimeout(() => sc.classList.remove('zoomin'), 1300); }
      void el.offsetWidth;
      el.style.transition = 'transform 1s cubic-bezier(.55,-0.25,.3,1.25)'; el.style.transform = '';
      g.Sound && Sound.whoosh && Sound.whoosh();
      setTimeout(() => { if (!el.classList.contains('at-hero')) return; el.style.cssText = ''; el.classList.add('appear'); setMood('wave'); g.Sound && Sound.sparkle && Sound.sparkle(); setTimeout(() => el.classList.remove('appear'), 800); }, 1000);
      return;
    }
    place('hero', 'flashin'); setMood('cheer');
    g.Sound && Sound.sparkle && Sound.sparkle();
    setTimeout(() => { if (!el.classList.contains('at-hero')) return; el.classList.remove('flashin'); setMood('wave'); }, 1500);
  }

  // Walks into the gate: shrinks toward its centre and fades.
  async function enterDoor(door) {
    if (!el || !el.classList.contains('at-hero')) return;
    talk(''); setMood('cheer');
    const s = el.parentNode.getBoundingClientRect(), m = el.getBoundingClientRect();
    const d = door ? door.getBoundingClientRect() : { left: s.left + s.width / 2, top: s.top + s.height * 0.3, width: 0, height: 0 };
    const w = m.width * 0.16;
    el.classList.remove('flashin', 'appear'); el.classList.add('to-door');
    el.style.left = (d.left - s.left + d.width / 2 - w / 2) + 'px';
    el.style.top = (d.top - s.top + d.height * 0.55 - w / 2) + 'px';
    el.style.width = w + 'px';
    await wait(reduce() ? 50 : 950);
    el.classList.add('gone');
  }

  // Rides a cloud across the screen during a chapter change.
  function fly() {
    if (!el || reduce()) return;
    clearTimeout(flying); talk('');
    el.style.cssText = 'transition:none'; el.className = 'mascot at-fly no-tap'; setMood('wave');
    flying = setTimeout(() => { flying = null; if (el.classList.contains('at-fly')) el.classList.add('gone'); }, 2600);
  }

  // Special prize (the film pack): pops up from the bottom corner.
  function prize() {
    if (!el) return; clearTimeout(flying); flying = null;
    place('prize'); setMood('idle');
  }

  // Free placement inside the current scene (used by the 2027 scene).
  function pose(box, mood) {
    if (!el) return; clearTimeout(flying); flying = null;
    if (!el.classList.contains('at-free') || !shown()) place('free');
    el.style.left = box.left + 'px'; el.style.top = box.top + 'px'; el.style.width = box.width + 'px';
    setMood(mood);
  }

  // Leaves where it stands: a quick sparkle and fade, never a fall off screen.
  function hide() { if (!el || flying || !shown()) return; talk(''); el.classList.add('gone'); }

  // After a scan: light bursts out of the card in the photo and the character rises out of it, big.
  // Returns a function that clears the light once the film has taken over.
  async function emerge(rect) {
    const ov = document.createElement('div'); ov.className = 'm-emerge';
    ov.innerHTML = '<i class="em-glow"></i><i class="em-rays"></i><i class="em-ring"></i><i class="em-ring r2"></i>';
    document.body.appendChild(ov);
    const cx = rect ? rect.cx : innerWidth / 2, cy = rect ? rect.cy : innerHeight / 2;
    ov.style.setProperty('--cx', cx + 'px'); ov.style.setProperty('--cy', cy + 'px');
    // the scan screen (photo, frame, steps) dives away into the card: no frame left around the character
    const scan = document.getElementById('scan'), si = scan && scan.querySelector('.scan-in');
    if (si) { const b = si.getBoundingClientRect(); si.style.transformOrigin = `${cx - b.left}px ${cy - b.top}px`; scan.classList.add('emerging'); }
    mount(ov); talk(''); clearTimeout(flying); flying = null; clearTimeout(reactT);
    el.style.cssText = 'transition:none'; el.className = 'mascot at-emerge no-tap'; setMood('cheer');
    const w = el.getBoundingClientRect().width || 300;
    el.style.setProperty('--dx', (cx - innerWidth / 2) + 'px'); el.style.setProperty('--dy', (cy - innerHeight * 0.46) + 'px');
    el.style.setProperty('--s0', Math.max(0.12, Math.min(0.6, (rect ? rect.w : 120) / w)).toFixed(3));
    void el.offsetWidth; ov.classList.add('go'); el.classList.add('rise');
    g.Sound && Sound.whoosh && Sound.whoosh();
    await wait(reduce() ? 200 : 900); g.Sound && Sound.chime && Sound.chime();
    setMood('wave');
    await wait(reduce() ? 100 : 1100);
    return () => {
      ov.classList.add('out'); setTimeout(() => ov.remove(), 900);
      setTimeout(() => { if (scan) scan.classList.remove('emerging'); if (si) si.style.transformOrigin = ''; }, 1200);
    };
  }

  g.Mascot = { emerge, mount, intro, enterDoor, fly, prize, pose, react, talk, hide, shown };
})(window);
