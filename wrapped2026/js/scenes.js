// Scene definitions. Each scene: id, ch (chapter/theme), when(f) → show?, html(f), enter(el, f, api).
(function (g) {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => typeof v === 'number' && isFinite(v);
  const fmt = (v, d = 0) => Number(v).toLocaleString('th-TH', { maximumFractionDigits: d, minimumFractionDigits: d });
  const TH_MONTH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  const thDate = (s) => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return d ? `${d} ${TH_MONTH[m - 1]} ${y + 543}` : m ? `${TH_MONTH[m - 1]} ${y + 543}` : `${y + 543}`; };
  const img = (src, alt = '', seed = 1) => src ? `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy">` : Art.memoryArt(seed);

  const CHAPTERS = {
    gateway: 'The Gateway of Memories', clock: 'The Clock of Our Story', fragments: 'Fragments of 2026',
    library: 'Memory Library', starlight: 'Starlight Collection', beyond: 'Beyond the Next Sky',
  };

  const STORY = {
    new: ['New Friend', 'ยินดีที่ได้รู้จักนะ ปี 2026 มีเพื่อนใหม่เพิ่มอีกคน'],
    reunion: ['Reunion', 'ไม่ได้เจอกันนาน ปีนี้ได้กลับมาออกเฟรมอีกครั้ง'],
    regular: ['Regular', 'ปีนี้ออกเฟรมบ่อยเลยนะ'],
    long_time: ['Long-time Friend', 'รู้จักกันมาหลายซีซัน ปีนี้ก็ยังมีเรื่องสนุก ๆ เพิ่มอีก'],
    unexpected: ['Unexpected Encounter', 'บางการพบเจอก็ไม่ได้อยู่ในแผน แต่กลับกลายเป็นเรื่องราวที่น่าจดจำ'],
    no_encounter: ['No Encounter', 'ปีนี้ยังไม่มีเฟรมใหม่ แต่ภาพเก่า ๆ ยังเก็บไว้ครบนะ'],
  };

  // finer routes picked in Lifeline (story_kind); anything else falls back to STORY[story_type]
  const KIND = {
    new_close: ['Instant Connection', 'เพิ่งรู้จักกันปีนี้ แต่คุยกันถูกคอเร็วมาก'],
    family: ['Family', 'ไม่ว่าจะกี่ซีซัน ครอบครัวก็อยู่ในทุกตอนของเรื่องนี้'],
    closer: ['Finally, Our Episode', 'รู้จักกันมานาน ปีนี้ได้คุยกันเยอะขึ้นแล้ว'],
  };
  const route = (f) => (f.camp ? [f.camp.name, `ยินดีที่ได้รู้จักชาว ${f.camp.name} นะ${f.camp.house ? ` บ้าน ${f.camp.house}` : ''}`] : f.away ? STORY.no_encounter : null) || KIND[f.story_kind] || STORY[f.story_type];

  const ACH = {
    reigning_champion: ['Reigning Champion', 'อันดับ 1 สองปีติด', 'gold'],
    new_champion: ['New Champion', 'ขึ้นอันดับ 1 เป็นครั้งแรก', 'gold'],
    rising_star: ['Rising Star', 'อันดับดีขึ้นอย่างน้อย 5 อันดับ', 'gold'],
    the_og: ['The OG', 'รู้จักกันมาตั้งแต่ 5 ปีขึ้นไป', 'ice'],
    rookie: ['Rookie of the Year', 'เพื่อนใหม่ที่มีเฟรมมากที่สุด', 'gold'],
    comeback: ['The Comeback', 'กลับมาเจอกันหลังห่างกันอย่างน้อย 1 ปี', 'ice'],
    rare_cameo: ['Rare Cameo', 'ปรากฏตัว 1 เฟรม แต่เป็นเฟรมที่หายากที่สุด', 'ice'],
    consistent: ['The Consistent', 'ติด Top 10 สองปีติด', 'gold'],
    record_breaker: ['Record Breaker', 'เฟรมมากกว่าปีก่อน', 'gold'],
    multiverse: ['Multiverse Traveler', 'เจอกันในอย่างน้อย 2 จักรวาล', 'ice'],
    anniversary: ['Anniversary Edition', 'รู้จักกันครบ 5, 10, 15 หรือ 20 ปี', 'gold'],
    unexpected: ['Unexpected Adventure', 'พบกันโดยไม่คาดคิด', 'ice'],
  };

  function countUp(el, to, ms = 1400, dec = 0, onTick) {
    if (!el) return; const t0 = performance.now(), from = Number(el.dataset.from || 0);
    el.style.display = 'inline-block'; el.style.minWidth = `${Math.max(String(Math.round(to)).length, String(Math.round(from)).length) + (dec ? dec + 1 : 0) + (Math.abs(to) >= 1000 && !el.dataset.plain ? 1 : 0)}ch`;
    const show = (v) => el.dataset.plain ? String(Math.round(v)) : fmt(v, dec);
    const step = (t) => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = show(from + (to - from) * e); onTick && onTick(k); if (k < 1 && !el.closest('.fast')) requestAnimationFrame(step); else el.textContent = show(to); };
    requestAnimationFrame(step);
  }
  const later = (el, ms, fn) => setTimeout(() => { if (el.isConnected) fn(); }, el.closest('.fast') ? 0 : ms);

  function compareMessage(f) {
    const d = f.dump, p = f.prev;
    if (f.story_type === 'new') return 'เปิดตัวซีซันแรกก็มีบทแล้ว';
    if (!p) return null;
    if (!p.slots) return 'ปีนี้คุณกลับมาแล้ว';
    if (num(p.rank) && num(d.rank) && d.rank < p.rank) return `ไต่อันดับขึ้น ${p.rank - d.rank} อันดับ`;
    if (d.slots > p.slots && p.slots > 0) return `Airtime มากกว่าเดิม ${fmt(d.slots / p.slots, 1)} เท่า`;
    if (num(p.rank) && d.rank === p.rank) return 'รักษาตำแหน่งไว้ได้อีกปี';
    return 'ปีนี้อาจมีบทน้อยลงหน่อย แต่ทุกเฟรมก็ยังน่าจดจำ';
  }

  const clouds = (tone, cls = '') => `<div class="clouds-layer ${cls}">${[1, 2, 3].map(i => `<div class="cl cl${i}">${Art.cloud(tone, i)}</div>`).join('')}</div>`;
  const sparkles = (n = 6, c = '#fff') => Array.from({ length: n }, (_, i) => `<i class="spk" style="left:${(i * 37 + 11) % 92}%;top:${(i * 53 + 7) % 80}%;animation-delay:${(i * 0.37) % 2}s">${Art.sparkle(c)}</i>`).join('');

  const EN_MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const thMon = (d) => { const m = Number(String(d).split('-')[1]); return m ? 'ม.ค. ก.พ. มี.ค. เม.ย. พ.ค. มิ.ย. ก.ค. ส.ค. ก.ย. ต.ค. พ.ย. ธ.ค.'.split(' ')[m - 1] : '2026'; };
  const thDay = (d) => `${Number(String(d).split('-')[2]) || ''} ${thMon(d)}`.trim();
  const filmPics = (f) => [...(f.pics || f.highlights || []), ...(f.memories?.photos || [])].filter((p) => p && p.src);
  const hasWorlds = (f) => (f.universe_names || []).length >= 2 || (!f.facts?.partner && (f.costars || []).length > 0);
  const ymTh = (ym) => `${thMon(ym)} ${ym.slice(0, 4)}`;
  // small true stories from the Dumps, only the ones this person has
  const factList = (f) => { const F = f.facts || {}; return [
    F.streak && [`${F.streak} เดือนติด`, 'ที่คุณโผล่ใน Dump แบบไม่ขาด'],
    F.peak && [ymTh(F.peak[0]), `เดือนทองของคุณ ออก ${F.peak[1]} เฟรม`],
    F.crew && [`${F.crew} คน`, 'เฟรมที่คุณรวมแก๊งแน่นที่สุด'],
    F.first && [ymTh(F.first), 'เฟรมแรกของคุณใน Dump'],
    F.months && [`${F.months} เดือน`, 'ที่มีคุณอยู่ในนั้น'],
  ].filter(Boolean).slice(0, 4); };
  const dumpPage = (f, pg) => { const c = f.cells || []; return c.length >= 48 ? c.slice(pg * 24, pg * 24 + 24) : pg ? [] : c.slice(0, 24); };
  const dumpSpan = (l) => { const a = l[0].ym, b = l[l.length - 1].ym, t = (q) => `${EN_MONTH[+q.slice(5) - 1]} ${q.slice(0, 4)}`; return a === b ? t(a) : `${t(a)} – ${t(b)}`; };
  const focus = (v) => Math.round(Math.max(0, Math.min(1, ((v ?? .5) - .5) * 1.8 + .5)) * 100);
  // how many cells in each row, so n cells fill the screen exactly and stay close to the Dump's own shape
  function dumpRows(n, W, H) {
    if (n === 24) return [4, 4, 4, 4, 4, 4];
    let best = null, bv = 1e9;
    for (let r = 2; r <= 8 && r <= n; r++) {
      const lo = Math.floor(n / r), big = n % r, rows = Array.from({ length: r }, (_, i) => lo + (Math.floor((i + 1) * big / r) - Math.floor(i * big / r)));
      if (Math.max(...rows) > 5) continue;
      const v = rows.reduce((a, c) => a + Math.abs(Math.log((W / c) / (H / r) / .8)), 0) / r;
      if (v < bv) { bv = v; best = rows; }
    }
    return best || [n];
  }

  const guessOptions = (n, many) => { // the right one can be the lowest, the highest or between, and stand anywhere
    const g = Math.max(1, Math.round(n * (.25 + Math.random() * .3))), low = Math.floor(Math.random() * many), L = [n];
    for (let i = 1; i <= low && n - g * i > 0; i++) L.push(n - g * i);
    for (let i = 1; L.length < many; i++) L.push(n + g * i);
    for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
    return L; };
  const SCENES = [
    // One chapter after another, never back and forth: who we are -> this year in numbers -> our pictures -> gifts -> goodbye.
    // hold = ms before it moves on by itself (default: by the length of the text) · wait = the viewer moves it on
    // ── The Gateway of Memories ──────────────────────────────
    { id: 'welcome', wait: 1, ch: 'gateway', when: () => true,
      html: (f) => `
        <div class="gate">${Art.door('#c9b8ff')}</div>${clouds('lav', 'low')}
        <div class="reel-float">${Art.reel()}</div>${sparkles(7)}
        <div class="copy bottom">
          <p class="eyebrow">Banno's Diary · 2026 Wrapped</p>
          <h1 class="th-h">${f.mode === 'memorial' ? `แด่${esc(f.nickname)}` : `สวัสดี ${esc(f.nickname)}!`}</h1>
          <p>${f.mode === 'memorial' ? "เรื่องราวและภาพที่เก็บไว้ด้วยรักและระลึกถึง" : "ดูเหมือนว่าม้วนฟิล์มแห่งปี 2026 ของคุณจะพร้อมฉายแล้วนะ พร้อมย้อนกลับไปดูหรือยัง?"}</p>
          <button class="cta" data-act="next">${f.mode === 'memorial' ? "เปิดดูความทรงจำ" : "Play My Story"}</button>
          ${f.card?.serial ? `<p class="mini">การ์ด ${esc(f.card.serial)}</p>` : ''}
        </div>`,
      enter: (el, f, api) => { api.sound.projector(1.2); } },

    { id: 'dreams', hold: 9000, ch: 'gateway', when: () => true,
      html: (f) => `
        ${(() => { const pics = filmPics(f);
          const frame = (k) => (pics.length ? img(pics[k % pics.length].src, '', k) : Art.memoryArt(k + 3));
          const reel = (o, cls) => { const fr = Array.from({ length: 7 }, (_, k) => frame(k + o)); return `<div class="pv-reel ${cls}"><div class="pv-run">${Art.filmStrip(fr)}${Art.filmStrip(fr)}</div></div>`; };
          return `<div class="pv-reels">${reel(0, 'r1')}${reel(3, 'r2')}</div>`; })()}
        <div class="copy">
          <p class="eyebrow en">Previously on Banno's Diary</p>
          <p class="lead">${f.away ? 'ปี 2026 ผ่านไปไวมาก แต่ม้วนฟิล์มเก่ายังเก็บไว้ครบ' : 'ปี 2026 พาฉันไปพบกับผู้คน สถานที่ และเรื่องราวมากมาย'}</p>
          <p class="reveal-late">และ${f.away ? 'ใน' : 'หนึ่งใน'}นั้น… มีคุณอยู่ด้วย</p>
          <h2 class="name-glow reveal-later">${esc(f.nickname)}</h2>
        </div>`,
      enter: (el, f, api) => { api.sound.projector(1.6); later(el, 2600, () => { api.sound.sparkle(); api.burstAt(el.querySelector('.name-glow'), { n: 30 }); }); } },

    // ── The Clock of Our Story ───────────────────────────────
    { id: 'debut', ch: 'clock', hold: 9000, when: (f) => num(f.first_met_year) && f.friendship_years >= 1,
      html: (f) => { const n = f.friendship_years, k = Math.min(n, 9), yrs = Array.from({ length: k + 1 }, (_, i) => Math.round(f.first_met_year + (n * i) / k));
        return `
        <div class="clock-wrap">${Art.clock()}</div>
        ${f.first_photo ? `<div class="polaroid tilt-l">${img(f.first_photo, 'ภาพแรก')}<span>${f.first_met_year}</span></div>` : ''}
        <div class="copy">
          <p class="eyebrow en">Your Debut</p>
          <p>${f.met_by === 'frame' ? 'เฟรมแรกที่เก็บไว้ของเรา คือปี' : f.seen_year ? 'ได้รู้จักกันจริง ๆ ในปี' : 'รู้จักกันมาตั้งแต่ปี'}</p>
          <div class="year-roll"><span class="big num" data-from="2026" data-plain="1">2026</span></div>
          <p class="reveal-late">${f.mode === 'memorial' ? "ขอบคุณสำหรับ" : "เผลอแป๊บเดียว ก็"} <b class="num gold">${n}</b> ${f.mode === 'memorial' ? "ปีที่ได้รู้จักกัน" : "ปีแล้วนะ"}${f.seen_year ? `<br><small>แต่เคยเจอกันผ่าน ๆ มาตั้งแต่ปี ${f.seen_year}${f.seen_how ? `<br>${esc(f.seen_how)}` : ''}</small>` : ''}</p>
        </div>
        <div class="timeline">${yrs.map((y, i) => `<div class="tl" style="--i:${i}"><i></i><span>${i === 0 || i === k || k < 6 ? y : ''}</span></div>`).join('')}</div>`; },
      enter: (el, f, api) => { api.sound.tick(); countUp(el.querySelector('.year-roll .big'), f.first_met_year, 1800, 0); later(el, 2600, () => api.sound.sparkle()); } },

    { id: 'rookie', ch: 'clock', when: (f) => !!f.newbie,
      html: (f) => { const n = f.newbie, days = n.met ? Math.max(1, Math.round((Date.now() - new Date(n.met)) / 864e5)) : 0;
        return `
        <div class="cast-badge"><span class="en">New Cast</span><b class="num">#<span class="cnt">0</span></b><small>of ${n.of}</small></div>
        <div class="copy"><p class="eyebrow en">Welcome to the Cast</p>
          <h2 class="th-h">นักแสดงหน้าใหม่ของปี 2026</h2>
          <p>คุณคือเพื่อนใหม่คนที่ <b class="num">${n.no}</b> จาก <b class="num">${n.of}</b> คน ที่ปีนี้ได้เข้ามาอยู่ในม้วนฟิล์มของฉัน</p>
          ${n.met ? `<p>${f.seen_year ? `เคยเจอกันผ่าน ๆ มาตั้งแต่ปี ${f.seen_year}${f.seen_how ? `<br>${esc(f.seen_how)}` : ''}<br>ได้รู้จักกันจริง ๆ เมื่อ` : 'เราเจอกันครั้งแรกเมื่อ'} <b>${thDate(n.met)}</b><br>รู้จักกันมาแล้ว <b class="num">${fmt(days)}</b> วัน</p>` : ''}
          <p class="mini">นี่เพิ่งซีซันแรกเท่านั้นเอง</p></div>`; },
      enter: (el, f, api) => { countUp(el.querySelector('.cnt'), f.newbie.no, 1100); later(el, 1200, () => { api.sound.sparkle(); api.burstAt(el.querySelector('.cast-badge'), { n: 40 }); }); } },

    { id: 'firstday', ch: 'clock', when: (f) => !!f.met?.date && !f.newbie,
      html: (f) => { const [, m, d] = f.met.date.split('-').map(Number);
        return `
        <div class="cal"><i class="cal-p p3"></i><i class="cal-p p2"></i><div class="cal-p p1"><span>${TH_MONTH[m - 1]}</span><b class="num">${d || ''}</b><small class="en">2026</small></div></div>
        <div class="copy"><p class="eyebrow en">The First Day of This Season</p>
          <h2 class="th-h">วันแรกที่ได้เจอกันในปีนี้</h2>
          ${num(f.met.no) ? `<p>คุณคือคนที่ <b class="num gold">${f.met.no}</b> จาก <b class="num">${f.met.of}</b> คน ที่ฉันได้เจอในปี 2026</p>` : ''}</div>`; },
      enter: (el, f, api) => { api.sound.shutter(); later(el, 1300, () => { api.sound.sparkle(); api.burstAt(el.querySelector('.cal'), { n: 36 }); }); } },

    { id: 'route', ch: 'clock', when: (f) => !!route(f) && (f.away || !(f.newbie && !KIND[f.story_kind]) && !(f.story_type === 'long_time' && !KIND[f.story_kind] && num(f.first_met_year))),
      html: (f) => { const [t, m] = route(f);
        return `<div class="route-orb">${Art.crystalStar('ice')}</div>
        <div class="copy"><p class="eyebrow en">Special Story Route</p><h2 class="en-h">${t}</h2><p class="lead">${m}</p>
        ${num(f.reunion_gap_days) && f.story_type === 'reunion' ? `<p class="mini">ห่างกันไป ${fmt(f.reunion_gap_days)} วัน</p>` : ''}
        ${f.unexpected && f.story_type !== 'unexpected' ? '<p class="mini">และการเจอกันครั้งแรกของปีนี้ ก็ไม่ได้อยู่ในแผนเลยสักนิด</p>' : ''}</div>`; } },

    { id: 'squad', ch: 'clock', when: (f) => !!f.squad && !hasWorlds(f),
      html: (f) => `
        <div class="squad">${Array.from({ length: Math.min(f.squad.size, 24) }, (_, i) => `<i style="--i:${i}" class="${i === 0 ? 'me' : ''}"></i>`).join('')}</div>
        <div class="copy"><p class="eyebrow en">Your Universe</p>
          <p>จากจักรวาล <b>${esc(f.squad.name)}</b></p>
          <div class="huge num"><span class="cnt">0</span><small> คน</small></div>
          <p>ที่ได้มีชื่ออยู่ในม้วนฟิล์มปีนี้ด้วยกัน รวมถึงคุณ</p>
          ${num(f.universes) ? `<p class="mini">และเราเจอกันมาแล้วใน <b class="num">${f.universes}</b> จักรวาล</p>` : ''}</div>`,
      enter: (el, f) => countUp(el.querySelector('.cnt'), f.squad.size, 1200) },

    // ── Fragments of 2026 ────────────────────────────────────
    { id: 'dump', ch: 'fragments', when: (f) => !!f.dump && f.dump.slots > 0 && f.mode !== 'memorial',
      html: (f) => `
        <div class="jigsaw">${Array.from({ length: 12 }, (_, i) => { const r = Math.floor(i / 4), c = i % 4, s = [r ? -1 : 0, c < 3 ? 1 : 0, r < 2 ? 1 : 0, c ? -1 : 0];
          return `<svg class="jp" viewBox="-30 -30 160 160" style="--r:${r};--c:${c};--d:${(i * 0.07).toFixed(2)}s;--rx:${((i * 73) % 200) - 100}px;--ry:${((i * 41) % 160) - 120}px"><path d="${Art.piecePath(s)}"/></svg>`; }).join('')}</div>
        <div class="copy">
          <p class="eyebrow en">The 2026 Dump</p>
          <p>ปีนี้ฉันบันทึกเรื่องราวลงใน Year Dump ทั้งหมด</p>
          <div class="huge num"><span class="cnt">0</span><small> เฟรม</small></div>
          <p class="lead">แต่คุณรู้ไหมว่าคุณปรากฏตัวอยู่ในนั้นกี่เฟรม?</p>
        </div>`,
      enter: (el, f, api) => { api.sound.whoosh(); countUp(el.querySelector('.cnt'), f.dump.total_slots, 1600); } },

    { id: 'guess', wait: 1, ch: 'fragments', when: (f) => !!f.dump && f.dump.slots > 0 && f.mode !== 'memorial',
      html: (f) => `
        <div class="copy">
          <p class="eyebrow en">Guess Your Airtime</p>
          <h2 class="th-h">คิดว่าปีนี้คุณได้ออกจอไปทั้งหมดกี่เฟรม?</h2>
          <div class="quiz">${guessOptions(f.dump.slots, 4).map(o => `<button class="opt num" data-v="${o}">${o}</button>`).join('')}</div>
          <p class="quiz-msg mini">แตะเพื่อเลือกคำตอบ</p>
        </div>`,
      enter: (el, f, api) => {
        el.querySelector('.quiz').addEventListener('click', (e) => {
          const b = e.target.closest('.opt'); if (!b || el.dataset.done) return; el.dataset.done = 1; e.stopPropagation();
          const right = Number(b.dataset.v) === f.dump.slots;
          el.querySelectorAll('.opt').forEach(o => o.classList.add(Number(o.dataset.v) === f.dump.slots ? 'right' : 'dim'));
          if (!right) b.classList.add('wrong');
          el.querySelector('.quiz-msg').textContent = right ? 'ถูกเป๊ะ! ความจำดีมาก ✦ ไปดูกันต่อเลย' : `เฉลย: ${f.dump.slots} เฟรม! ไปดูกันต่อเลย`;
          el.querySelector('.quiz-msg').classList.add('lead');
          right ? (api.sound.chime(), api.burstAt(b)) : (api.sound.tick(), api.burstAt(el.querySelector('.opt.right'), { n: 24 }));
          setTimeout(() => { if (el.isConnected && el.classList.contains('on') && !el.classList.contains('out')) api.next(); }, 2200);
        });
      } },

    { id: 'airtime', ch: 'fragments', when: (f) => !!f.dump && f.dump.slots > 0 && f.mode !== 'memorial',
      html: (f) => { const p = f.dump.airtime, C = 2 * Math.PI * 52;
        return `
        <div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="rg-bg"/><circle cx="60" cy="60" r="52" class="rg-fg" style="--len:${C};--to:${C * (1 - Math.min(1, p / 100))}"/></svg>
          <div class="ring-in"><span class="num cnt-p">0</span><small>% Airtime</small></div></div>
        <div class="copy">
          <p class="eyebrow en">Airtime Reveal</p>
          <p>คุณปรากฏตัวทั้งหมด <b class="num">${f.dump.slots}</b> เฟรม</p>
          ${f.dump.images?.length ? '<p class="lead">นี่คือเฟรมที่มีคุณอยู่ด้วย!</p>' : `<p class="lead">จากทั้งหมด ${f.dump.total_slots} เฟรมของปีนี้</p>`}
        </div>
        ${f.dump.images?.length ? `<div class="thumbs">${f.dump.images.slice(0, 8).map((s, i) => `<button class="th" data-zoom="${esc(s)}" style="--i:${i}">${img(s, 'เฟรม')}</button>`).join('')}</div>` : ''}`; },
      enter: (el, f, api) => { countUp(el.querySelector('.cnt-p'), f.dump.airtime, 1600, 1); later(el, 1500, () => api.sound.sparkle()); } },

    { id: 'rank', ch: 'fragments', when: (f) => !!f.dump && num(f.dump.rank) && (f.family || f.dump.rank <= 10) && f.dump.slots > 0 && f.mode !== 'memorial',
      html: (f) => { const r = f.dump.rank, tier = r <= 3 ? 'top3' : r <= 10 ? 'top10' : '';
        return `
        <div class="rank-badge ${tier}">${Art.crystalStar(tier ? 'gold' : 'ice')}<div class="rank-n num"><span class="rank-med"><small>#</small><span class="slot">?</span></span></div></div>
        <div class="copy">
          <p class="eyebrow en">Dump Chart</p>
          <p>คุณครองอันดับที่ <b class="num">${r}</b> จาก${f.family ? 'ครอบครัว' : ''} <b class="num">${f.dump.total_people}</b> คน${f.family ? '' : 'ที่พบใน Dump'}</p>
          ${f.dump.all_rank ? `<p class="${f.family ? 'lead' : 'mini'}">นับรวมทุกคน อยู่อันดับ <b class="num">${f.dump.all_rank}</b> จาก ${f.dump.all_people} คน</p>` : ''}
          ${tier ? `<p class="tier">${tier === 'top3' ? 'TOP 3 ของปี!' : 'ติด TOP 10!'}</p>` : ''}
          <p class="mini">อันดับนี้นับจากจำนวนเฟรม ไม่ใช่อันดับความสนิทนะ</p>
        </div>`; },
      enter: (el, f, api) => {
        const s = el.querySelector('.slot'), max = Math.max(f.dump.total_people, 10); let i = 0;
        s.style.display = 'inline-block'; s.style.minWidth = `${String(max).length}ch`; s.style.textAlign = 'center';
        const spin = setInterval(() => { s.textContent = 1 + Math.floor(Math.random() * max); api.sound.tick(); if (++i > 18 || el.closest('.fast')) { clearInterval(spin); s.textContent = f.dump.rank; s.style.minWidth = ''; el.querySelector('.rank-badge').classList.add('landed'); api.sound.chime(); api.burstAt(s, { n: f.dump.rank <= 10 ? 70 : 30 }); } }, 70);
      } },

    // the family's own summary, beside the usual numbers
    { id: 'clan', ch: 'fragments', hold: 9000, when: (f) => f.clan?.frames > 0,
      html: (f) => { const G = f.clan; return `
        <div class="copy"><p class="eyebrow en">Family Dump</p><p>ปีนี้ครอบครัวอยู่ใน Dump ทั้งหมด</p>
          <div class="huge num"><span class="cnt">0</span><small> เฟรม</small></div>
          <p>มีคนในครอบครัวอยู่ในนั้น <b class="num">${G.people}</b> คน${G.most > 2 ? ` รวมกันเยอะสุด <b class="num">${G.most}</b> คนในเฟรมเดียว` : ''}</p>
          <div class="mv-co">${G.top.map((p, i) => `<span style="--i:${i}"><i>${Art.sparkle(p.me ? '#ffe08a' : '#fff')}</i><b>${esc(p.me ? f.nickname : p.name)}</b><em>${p.n} เฟรม</em></span>`).join('')}</div></div>`; },
      enter: (el, f, api) => { countUp(el.querySelector('.cnt'), f.clan.frames, 1400); later(el, 1500, () => api.sound.sparkle()); } },

    { id: 'compare', ch: 'fragments', when: (f) => !!f.dump && !!f.prev && f.dump.slots > 0 && f.dump.slots >= (f.prev.slots || 0) && !!compareMessage(f) && f.mode !== 'memorial',
      html: (f) => { const p = f.prev || {}, d = f.dump, mx = Math.max(d.slots, p.slots || 0, 1);
        const col = (yr, o, cls) => `<div class="cmp ${cls}"><span class="en">${yr}</span>
          <div class="bar"><i style="--h:${((o.slots || 0) / mx) * 100}%"></i></div>
          <b class="num">${num(o.slots) ? o.slots : '–'}</b><small>เฟรม</small>
          <small>${num(o.airtime) ? fmt(o.airtime, 1) + '%' : ''}</small><small>${num(o.rank) ? 'อันดับ ' + o.rank : ''}</small></div>`;
        return `
        <div class="copy"><p class="eyebrow en">Last Year vs. 2026</p><p>ปีนี้ Airtime ของคุณเปลี่ยนไปอย่างไร?</p>
        ${num(p.rank) && num(d.rank) ? `<p>จากอันดับ <b class="num">${p.rank}</b> สู่อันดับ <b class="num">${d.rank}</b></p>` : ''}</div>
        <div class="cmp-row">${col('ปีก่อน', p, 'old')}${col(2026, d, 'new')}</div>
        <p class="lead verdict">${compareMessage(f)}</p>`; },
      enter: (el, f, api) => later(el, 1200, () => api.sound.sparkle()) },

    // ── Memory Library ───────────────────────────────────────
    // a friend who has left: the framed picture Banno gave them, from Lifeline, before their Dump
    { id: 'memoframe', ch: 'library', hold: 11000, when: (f) => f.mode === 'memorial' && !!f.frame?.img,
      html: (f) => `
        <i class="mf-light"></i>
        <div class="keepframe"><div class="mf-mat"><img src="${esc(f.frame.img)}" alt="กรอบรูปของ${esc(f.nickname)}"></div></div>
        <div class="mf-plate"><h2 class="th-h">${esc(f.nickname)}</h2><p>${esc(f.frame.title || 'ด้วยรักและอาลัย')}</p></div>`,
      enter: (el, f, api) => { if (window.Mascot) Mascot.hide(); } },

    // Our Dump: the person's own cells, full screen like an IG story. 24 make a 4 x 6 page, 48 make two pages,
    // 6-23 fill the screen in rows that fit, 1-5 are too few to fill it and hang as prints in the sky.
    ...[0, 1].map((pg) => ({ id: pg ? 'ourdump2' : 'ourdump', ch: 'library', hold: 9500, bleed: 1, when: (f) => dumpPage(f, pg).length > 0,
      html: (f) => { const L = dumpPage(f, pg), n = L.length, all = f.cells, ys = [...new Set(all.map((c) => c.ym.slice(0, 4)))].sort();
        const cell = (c, i) => `<div class="dc" style="--i:${i}"><img src="${esc(c.src)}" alt="" style="object-position:${focus(c.x)}% ${focus(c.y)}%"></div>`;
        if (n < 6) return `
          <div class="prints n${n}">${L.map((c, i) => `<figure class="pr pr${i}" style="--i:${i}"><img src="${esc(c.src)}" alt=""><figcaption class="en">${dumpSpan([c])}</figcaption></figure>`).join('')}</div>
          <div class="copy"><p class="eyebrow en">Our Dump</p><h2 class="th-h">${n === 1 ? 'เฟรมที่มีคุณอยู่ด้วย' : `${n} เฟรมที่มีคุณอยู่ด้วย`}</h2>
            <p>${n === 1 ? 'มีแค่เฟรมเดียว แต่เก็บไว้อย่างดีเลยนะ' : 'ไม่ได้มีเยอะ แต่ทุกเฟรมเก็บไว้อย่างดีเลยนะ'}</p></div>`;
        let k = 0; const st = document.getElementById('stage'), rows = dumpRows(n, st.clientWidth || 390, st.clientHeight || 844);
        return `
          <div class="dgrid">${rows.map((c) => `<div class="dr">${L.slice(k, k + c).map((q) => cell(q, k++)).join('')}</div>`).join('')}</div>
          <div class="dshade"></div>
          <div class="dstick"><b class="en">our dump${all.length >= 48 ? ` ${pg + 1}/2` : ''}</b><span>${dumpSpan(L)}</span></div>
          <div class="copy dend"><h2 class="th-h">${pg ? 'จนถึงวันนี้' : all.length >= 48 ? 'เริ่มจากตรงนี้' : ys.length > 1 ? `${ys.length} ปีในจอเดียว` : 'ทั้งปีในจอเดียว'}</h2></div>`; },
      enter: (el, f, api) => { const n = dumpPage(f, pg).length; api.sound.projector(1.5); later(el, 500 + n * 75, () => api.sound.shutter()); later(el, 1300 + n * 75, () => api.sound.sparkle()); } })),

    { id: 'partner', ch: 'library', hold: 9500, when: (f) => !!f.facts?.partner && !!f.partner_photo,
      html: (f) => { const [a, ...more] = f.facts.partner.who;
        return `
        <div class="duo"><i class="duo-b"></i><figure><img src="${esc(f.partner_photo)}" alt=""></figure></div>
        <div class="copy">
          <p class="eyebrow en">Your Frame Partner</p>
          <p class="lead">คุณออกเฟรมกับใครบ่อยที่สุด?</p>
          <h2 class="name-glow reveal-later duo-n">${esc(a.name)}</h2>
          <p class="duo-l">อยู่เฟรมเดียวกันมาแล้ว <b class="num gold">${a.n}</b> เฟรม</p>
          ${more.length ? `<div class="mv-co duo-m">${more.map((c, i) => `<span style="--i:${i}"><i>${Art.sparkle('#fff')}</i><b>${esc(c.name)}</b><em>${c.n} เฟรม</em></span>`).join('')}</div>` : ''}
        </div>`; },
      enter: (el, f, api) => { api.sound.shutter(); later(el, 2600, () => { api.sound.sparkle(); api.burstAt(el.querySelector('.duo-n'), { n: 40 }); }); } },

    { id: 'facts', ch: 'library', hold: 8500, when: (f) => factList(f).length > 1,
      html: (f) => { const L = factList(f);
        return `
        <div class="copy"><p class="eyebrow en">Little Things in Our Dump</p><h2 class="th-h">เรื่องเล็ก ๆ ที่ Dump จำได้</h2></div>
        <div class="facts n${L.length}">${L.map(([v, t], i) => `<div style="--i:${i}"><b>${esc(v)}</b><span>${esc(t)}</span></div>`).join('')}</div>`; },
      enter: (el, f, api) => { factList(f).forEach((_, i) => later(el, 700 + i * 550, () => api.sound.tick())); } },

    // things we did together this year that have no picture yet
    { id: 'told', ch: 'library', when: (f) => (f.moments || []).length > 0,
      html: (f) => `
        <div class="copy"><p class="eyebrow en">Moments We Shared</p><h2 class="th-h">เรื่องที่ทำด้วยกันในปีนี้</h2></div>
        <ol class="hall">${f.moments.map((m, i) => `<li style="--i:${i}"><span class="yr">${thMon(m.date)}</span><div><b>${esc(m.title)}</b></div></li>`).join('')}</ol>`,
      enter: (el, f, api) => api.sound.sparkle() },

    { id: 'moments', ch: 'library', when: (f) => (f.memories?.photos || []).length > 0,
      html: (f) => `
        <div class="book-wrap">${Art.book()}</div>
        <div class="book-glow"></div><div class="mem-rise">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<i style="--i:${i};width:${8 + (i % 3) * 4}px">${Art.sparkle(i % 3 ? '#fff' : '#ffe08a')}</i>`).join('')}</div>
        <div class="polaroids">${f.memories.photos.slice(0, 6).map((p, i) => `<button class="polaroid" data-zoom="${esc(p.src || '')}" style="--i:${i};--rot:${((i * 37) % 14) - 7}deg">${img(p.src, p.caption, i + 21)}<span>${esc(p.caption || thDate(p.date))}</span></button>`).join('')}</div>
        <div class="copy bottom"><p class="eyebrow en">Moments We Shared</p>
          <p>ยังมีภาพอื่นนอกจากใน Dump ด้วยนะ นี่คือบางช่วงของปี 2026</p></div>`,
      enter: (el, f, api) => api.sound.shutter() },

    { id: 'memstats', ch: 'library', when: (f) => num(f.memories?.photo_count) && f.memories.photo_count > 2,
      html: (f) => { const m = f.memories;
        return `<div class="ribbons">${Art.ribbon('#f2c14e')}${Art.ribbon('#cfc4f5')}</div>
        <div class="copy"><p class="eyebrow en">Memory Statistics</p>
          <p>ปีนี้เรามีภาพร่วมกัน</p><div class="huge num"><span class="cnt">0</span><small> ภาพ</small></div>
          ${num(m.event_count) ? `<p>จาก <b class="num">${m.event_count}</b> เหตุการณ์</p>` : ''}
          ${m.top_month ? `<p class="mini">เดือนที่มีภาพมากที่สุด: ${thDate(m.top_month)}</p>` : ''}</div>`; },
      enter: (el, f) => countUp(el.querySelector('.cnt'), f.memories.photo_count, 1300) },

    { id: 'thennow', ch: 'library', when: (f) => !!(f.then_now?.then && f.then_now?.now),
      html: (f) => `
        <div class="copy"><p class="eyebrow en">Then &amp; Now</p><p>จากเฟรมแรก จนถึงเฟรมล่าสุดของปีนี้ มีอะไรเปลี่ยนไปเยอะเหมือนกันนะ</p></div>
        <div class="tn">
          <div class="polaroid tilt-l">${img(f.then_now.then.src, 'ภาพแรก', 31)}<span>${esc(f.then_now.then.label || '')}</span></div>
          <div class="tn-arrow">${Art.sparkle('#fff')}</div>
          <div class="polaroid tilt-r">${img(f.then_now.now.src, 'ภาพล่าสุด', 32)}<span>${esc(f.then_now.now.label || '')}</span></div>
        </div>`,
      enter: (el, f, api) => api.sound.shutter() },

    { id: 'multiverse', ch: 'library', hold: 9000, when: hasWorlds,
      html: (f) => { const U = (f.universe_names || []).slice(0, 6), C = f.facts?.partner ? [] : (f.costars || []).slice(0, 3), n = U.length;
        const at = (i, k, r) => { const a = (i / k) * Math.PI * 2 - Math.PI / 2; return `left:${50 + Math.cos(a) * r}%;top:${50 + Math.sin(a) * r}%`; };
        return `
        <div class="mv">
          <div class="mv-ring"></div><div class="mv-ring r2"></div>
          <div class="mv-spin">${U.map((u, i) => `<div class="mv-p" style="${at(i, n, 46)};--i:${i}"><span>${esc(u)}</span></div>`).join('')}</div>
          <div class="mv-core"><i>${Art.sparkle('#ffe08a')}</i><b>${esc(f.nickname)}</b></div>
        </div>
        <div class="copy">
          <p class="eyebrow en">Our Multiverse</p>
          ${n >= 2 ? `<h2 class="th-h">เจอกันมาแล้ว <span class="num">${n}</span> จักรวาล</h2>` : '<h2 class="th-h">เพื่อนร่วมเฟรมของคุณ</h2>'}
          ${C.length ? `<p>${n >= 2 ? 'และทุกครั้งที่เจอคุณ ' : ''}มักจะได้เจอคนเหล่านี้ด้วย</p>
          <div class="mv-co">${C.map((c, i) => `<span style="--i:${i}"><i>${Art.sparkle(i ? '#fff' : '#ffe08a')}</i><b>${esc(c.name)}</b><em>${c.n} เฟรมด้วยกัน</em></span>`).join('')}</div>` : ''}
        </div>`; },
      enter: (el, f, api) => { api.sound.sparkle(); later(el, 900, () => api.burstAt(el.querySelector('.mv-core'), { n: 40 })); } },

    // ── Starlight Collection ─────────────────────────────────
    { id: 'hall', ch: 'starlight', when: (f) => (f.hall || []).length > 0 && (f.achievements || []).length > 0,
      html: (f) => { const yrs = [...new Set(f.hall.map(a => a.year))];
        return `
        <div class="copy"><p class="eyebrow en">Banno Award · Hall of Fame</p>
          <h2 class="th-h">ก่อนจะเปิดรางวัลปีนี้…</h2>
          <p>ย้อนดูเส้นทางรางวัลของคุณกันหน่อย คุณมีชื่ออยู่ใน Banno Award มาแล้ว <b class="num">${yrs.length}</b> ปี</p></div>
        <ol class="hall">${f.hall.map((a, i) => `<li style="--i:${i}"><span class="en yr">${a.year}</span><div><b>${esc(a.title)}</b>${a.desc ? `<small>${esc(a.desc)}</small>` : ''}</div></li>`).join('')}
          <li class="now" style="--i:${f.hall.length}"><span class="en yr">2026</span><div><b>?</b><small>ไปดูรางวัลปีนี้กัน</small></div></li></ol>`; },
      enter: (el, f, api) => later(el, 400 + f.hall.length * 250, () => api.sound.sparkle()) },

    { id: 'achievements', wait: 1, ch: 'starlight', when: (f) => (f.achievements || []).some(a => ACH[a] || a.title),
      html: (f) => { const list = f.achievements.map(a => typeof a === 'string' ? ACH[a] && { id: a, t: ACH[a][0], d: ACH[a][1], k: ACH[a][2] } : { t: (a.title || '').replace(/^Banno Award:\s*/, ''), by: /^Banno Award:/.test(a.title || ''), d: a.desc || '', k: a.kind || 'gold' }).filter(Boolean).slice(0, 3);
        return `
        <div class="copy"><p class="eyebrow en">Achievement Unlocked</p><h2 class="th-h">คุณปลดล็อกรางวัลประจำปีแล้ว!</h2><p class="mini">แตะตรงไหนก็ได้เพื่อเปิดรางวัล</p></div>
        <div class="awards n${list.length}">${list.map((a, i) => `<button class="award${a.t.length > 24 || a.d.length > 34 ? ' wide' : ''}" style="--i:${i}"><div class="aw-in">
          <div class="aw-front">${Art.crystalStar(a.k)}</div>
          <div class="aw-back ${a.k}"><div class="aw-star">${Art.sparkle('#fff')}</div>${a.by ? '<small>Banno Award</small>' : ''}<b class="en">${esc(a.t)}</b><span>${esc(a.d)}</span></div></div></button>`).join('')}</div>`; },
      enter: (el, f, api) => {
        // a touch anywhere opens the next one; when all are open it moves on as usual
        el.addEventListener('click', (e) => { const b = !e.target.closest('.award') && el.querySelector('.award:not(.open)'); if (b) { e.stopPropagation(); b.click(); } });
        el.querySelectorAll('.award').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); if (b.classList.contains('open')) return; b.classList.add('open'); if (!el.querySelector('.award:not(.open)')) api.after(3600); api.sound.chime(); api.burstAt(b, { colors: ['#ffe08a', '#fff', '#ffd36b'], n: 50 }); }));
      } },

    { id: 'awardday', wait: 1, ch: 'starlight', when: (f) => (f.award_day || []).length > 0,
      html: (f) => { const m = f.award_day[0], tease = m.tease, yr = m.year || 2026;
        const media = m.type === 'video'
          ? `<video class="ad-media" src="${esc(m.src)}" playsinline preload="metadata" ${tease ? '' : 'autoplay muted loop'}></video>`
          : `<img class="ad-media" src="${esc(m.src)}" alt="">`;
        return `
        <div class="copy"><p class="eyebrow en">Award Day ${yr}</p>
          <p>${tease ? 'จำได้ไหม… วันที่คุณรับ Banno Award' : 'ภาพจากวันที่คุณรับ Banno Award'}</p></div>
        <div class="ad-frame no-tap ${m.type}${tease ? ' teased' : ''}">${media}
          ${tease ? `<div class="ad-veil"><b>กล้าดูไหม?</b><span>ถ้าไม่เขินก็เปิดเลย!</span>
            <button class="cta ad-open">เปิดเลย!</button><button class="link ad-skip">ไม่ดีกว่า เขิน &gt;///&lt;</button></div>` : ''}
          ${m.type === 'video' && !tease ? '<button class="ad-sound" aria-label="เปิดเสียง">เปิดเสียง</button>' : ''}</div>
        ${m.caption ? `<p class="mini ad-cap">${esc(m.caption)}</p>` : ''}`; },
      enter: (el, f, api) => {
        const fr = el.querySelector('.ad-frame'), v = el.querySelector('video');
        const m = f.award_day[0];
        const story = () => { // full screen, 9:16, progress bar on top, tap to pause, ✕ or the end closes it
          if (v) v.pause();
          const o = document.createElement('div'); o.className = 'ad-story';
          o.innerHTML = `<div class="st-bar"><b></b></div><button class="st-x" aria-label="ปิด">✕</button>` +
            (m.type === 'video' ? `<video src="${esc(m.src)}" playsinline autoplay></video>` : `<img src="${esc(m.src)}" alt="">`) +
            (m.caption ? `<p class="st-cap">${esc(m.caption)}</p>` : '');
          document.body.appendChild(o); requestAnimationFrame(() => o.classList.add('on'));
          const sv = o.querySelector('video'), bar = o.querySelector('.st-bar b');
          const close = () => { o.classList.remove('on'); setTimeout(() => o.remove(), 350); if (v && !fr.classList.contains('teased')) { v.muted = true; v.play().catch(() => {}); } };
          o.querySelector('.st-x').addEventListener('click', (e) => { e.stopPropagation(); close(); });
          o.addEventListener('click', (e) => { e.stopPropagation(); if (sv) sv.paused ? sv.play() : sv.pause(); });
          if (sv) { sv.muted = false; sv.play().catch(() => { sv.muted = true; sv.play().catch(() => {}); });
            sv.addEventListener('timeupdate', () => { bar.style.width = (sv.currentTime / (sv.duration || 1) * 100) + '%'; }); sv.addEventListener('ended', close); }
          else bar.style.width = '100%';
        };
        el.querySelector('.ad-open')?.addEventListener('click', (e) => { e.stopPropagation(); fr.classList.remove('teased'); fr.classList.add('revealed');
          api.sound.chime(); api.burstAt(fr, { n: 60, colors: ['#ffe08a', '#ff9ec7', '#fff'] }); setTimeout(story, 500); });
        el.querySelector('.ad-skip')?.addEventListener('click', (e) => { e.stopPropagation(); api.next(); });
        el.querySelector('.ad-sound')?.addEventListener('click', (e) => { e.stopPropagation(); v.muted = !v.muted; e.target.textContent = v.muted ? 'เปิดเสียง' : 'ปิดเสียง'; if (v.paused) v.play().catch(() => {}); });
        fr.addEventListener('click', (e) => { if (e.target.closest('button')) return; e.stopPropagation(); if (!fr.classList.contains('teased')) story(); });
      } },

    { id: 'pack', wait: 1, ch: 'starlight', when: (f) => !!f.card,
      html: (f) => `
        <div class="copy"><p class="eyebrow en">Special Film Pack</p>
          <p>${f.mode === 'memorial' ? "ของที่ระลึกประจำปี 2026 ใบนี้ ยังเก็บไว้ให้เสมอนะ" : "ก่อนที่ภาพยนตร์เรื่องนี้จะจบลง ฉันมีของที่ระลึกจากการผจญภัยครั้งนี้เก็บไว้ให้คุณด้วย"}</p>
          ${f.mode === 'memorial' ? "" : `<p class="lead">พร้อมเปิดม้วนฟิล์มพิเศษของคุณหรือยัง?</p>`}</div>
        <div class="pack">${Art.envelope()}</div>
        <button class="cta ghost open-pack">แตะเพื่อเปิดซอง</button>`,
      enter: (el, f, api) => {
        const all = window.DESIGNS || [];
        let d = all.find(x => x.id === f.card.design_id);
        if (!d && all.length) { // opened without scanning: a random design from the editions they received (Frost Star if unknown)
          const eds = f.card.editions || [], pool = all.filter(x => eds.includes(edKey(x.id)));
          const from = pool.length ? pool : all.filter(x => edKey(x.id) === 'blue');
          d = from[Math.floor(Math.random() * from.length)];
          if (d) f.card.design_id = d.id; // this viewing only, so the collector scene shows the same card
        }
        const card = el.querySelector('.env-card');
        card.innerHTML = `<div class="holo-card"><div class="hc-face hc-back"><span class="en">Banno's Diary</span><b>2026</b></div><div class="hc-face hc-front">${d ? `<img src="${d.image}" alt="${esc(d.name)}" style="translate:${d.dx}% 0">` : ''}<i class="holo"></i></div></div>`;
        const open = (e) => { e && e.stopPropagation(); if (el.dataset.opened) return; el.dataset.opened = 1; el.classList.add('opened'); api.sound.whoosh();
          later(el, 900, () => {
            if (window.Mascot) Mascot.react('cheer', 2600);
            if (d && window.Reveal3D && Reveal3D.hasGL) {
              const host = document.createElement('div'); host.className = 'pack-gl'; el.appendChild(host);
              const q = el.querySelector('.env-card').getBoundingClientRect(), hr = el.getBoundingClientRect();
              el.classList.add('flipped', 'gl');
              Reveal3D.play(host, { design: d, from: { x: q.left - hr.left, y: q.top - hr.top, w: q.width, h: q.height }, serial: f.card.serial })
                .then((ctl) => ctl.landed.then(() => { api.sound.chime(); api.burstAt(host, { n: 80 }); api.after(5200); }));
            } else { el.classList.add('flipped'); api.sound.chime(); api.burstAt(el.querySelector('.pack'), { n: 70 }); api.after(5200); }
          }); };
        el.querySelector('.open-pack').addEventListener('click', open); el.querySelector('.pack').addEventListener('click', open);
        const hc = el.querySelector('.holo-card');
        el.addEventListener('pointermove', (e) => { if (!el.classList.contains('flipped')) return; const r = el.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; hc.style.setProperty('--tx', x); hc.style.setProperty('--ty', y); });
      } },

    // only for those who hold the all-gold character
    { id: 'glory', hold: 9000, ch: 'starlight', when: (f) => f.mode !== 'memorial' && (!!f.gold || f.card?.design_id === 'golden-glory'),
      html: (f) => `
        <div class="gl-rain" aria-hidden="true">${Array.from({ length: 24 }, (_, i) => `<i style="left:${(i * 37 + 9) % 100}%;--d:${(-(i * .83) % 6).toFixed(2)}s;--t:${(4.4 + i % 5 * .7).toFixed(1)}s"></i>`).join('')}</div>
        <div class="gl-idol"><i class="gl-beam"></i><img class="gl-aura" src="assets/gold-glow.webp" alt=""><img src="assets/gold-banno.webp" alt="Banno สีทอง"></div>
        <div class="copy"><h2 class="en-h gl-t">Glory Awards</h2><p>คุณเป็นหนึ่งในไม่กี่คนที่ได้ตัวสีทองนี้ไป</p><p class="lead">เก่งมากเลยนะ ${esc(f.nickname)}<br>ปีหน้าขอให้เปล่งประกายกว่าเดิม</p></div>`,
      enter: (el, f, api) => { if (window.Mascot) Mascot.hide(); api.sound.whoosh(); const im = el.querySelector('.gl-idol'), o = { n: 90, colors: ['#ffd98a', '#fff3cf', '#f2c81c', '#fff'] }; later(el, 500, () => { api.sound.chime(); api.burstAt(im, o); }); later(el, 2600, () => { api.sound.sparkle(); api.burstAt(im, o); }); } },

    { id: 'collector', ch: 'starlight', when: (f) => !!f.card,
      html: (f) => { const c = f.card, d = (window.DESIGNS || []).find(x => x.id === c.design_id), blue = (c.editions || [])[0] === 'blue';
        return `
        <div class="mini-card${d ? '' : ` star${blue ? ' blue' : ''}`}">${d ? `<img src="${d.image}" alt="" style="translate:${d.dx}% 0">` : Art.crystalStar(blue ? 'ice' : 'gold')}</div>
        <div class="copy"><p class="eyebrow en">Collector Statistics</p>
          ${d ? `<h2 class="en-h">${esc(d.name)}</h2><p>${esc(d.th)}</p>` : (c.editions || []).length ? `<h2 class="en-h">${esc(c.editions.map(edName).join(' + '))}</h2>` : ''}
          ${c.received_date ? `<p>คุณได้รับของที่ระลึกประจำปี 2026 เมื่อวันที่ <b>${thDate(c.received_date)}</b></p>` : ''}
          ${num(c.collector_number) ? `<p>เป็นผู้สะสมหมายเลข</p><div class="huge num">#<span class="cnt">0</span></div>${num(c.total_collectors) ? `<p>จากทั้งหมด <b class="num">${c.total_collectors}</b> คน</p>` : ''}` : ''}
          <div class="chips">
            ${d && num((c.printed || {})[d.id] ?? d.printed) ? `<span>ลายนี้พิมพ์ ${(c.printed || {})[d.id] ?? d.printed} ใบ · ${esc(d.edition)}</span>` : ''}
            ${(c.editions || []).length > 1 ? `<span>ปีนี้ได้การ์ด ${c.editions.length} ใบ: ${esc(c.editions.map(edName).join(' + '))}</span>` : ''}
            ${(c.history || []).length > 1 ? `<span>สะสมมาแล้ว ${c.history.length} ปี (${c.history.join(', ')})</span>` : ''}
          </div></div>`; },
      enter: (el, f) => countUp(el.querySelector('.cnt'), f.card.collector_number || 0, 1300) },

    // ── Beyond the Next Sky ──────────────────────────────────
    { id: 'next', hold: 7400, ch: 'beyond', when: (f) => f.mode !== 'memorial',
      html: () => `
        <div class="nx-shoot">${[0, 1, 2].map((i) => `<i style="--i:${i}"></i>`).join('')}</div>
        <div class="copy nx-top"><p class="eyebrow en">Coming Soon · Next Season</p><h2 class="en-h">2027</h2></div>
        <div class="nx-stage"><div class="nx-rays"></div><div class="nx-glow"></div><i class="nx-wave"></i><i class="nx-wave w2"></i>
          <div class="nx-fig"><img class="nx-sil" src="assets/next-silhouette.webp" alt="ตัวละครปริศนาของปี 2027"><i class="nx-rim"></i>
            <div class="nx-orbit">${[0, 1, 2, 3].map((i) => `<i style="--a:${i * 90}deg">${Art.sparkle(i % 2 ? '#ffe08a' : '#cfc4f5')}</i>`).join('')}</div></div></div>
        <div class="copy bottom nx-end"><p class="nx-hny">สวัสดีปีใหม่ 2027 ล่วงหน้านะ</p><p class="nx-see">แล้วเจอกันใหม่ในปีหน้า</p></div>`,
      // the 2026 character plays centre stage, the lights go down, and next year's character waits in the dark
      enter: (el, f, api) => {
        const st = el.querySelector('.nx-stage');
        const box = (k, w) => { const r = st.getBoundingClientRect(), s = el.getBoundingClientRect(); return { left: r.left - s.left + r.width * k - w / 2, top: r.top - s.top + r.height * 0.5 - w * 0.53, width: w }; };
        // 2026 waves goodbye and bows out quickly; then next year's shadow wakes with light
        if (window.Mascot) Mascot.pose(box(0.5, Math.min(st.clientHeight * 0.95, el.clientWidth * 0.8, 340)), 'wave');
        later(el, 1100, () => window.Mascot && Mascot.hide());
        later(el, 1300, () => { el.classList.add('dim'); api.sound.whoosh(); });
        later(el, 2100, () => { el.classList.add('awake'); api.sound.chime && api.sound.chime(); api.burstAt(st, { n: 70 }); });
        later(el, 2600, () => { el.classList.add('told'); api.sound.sparkle(); api.burstAt(el.querySelector('.nx-top .en-h'), { n: 40 }); });
        later(el, 3300, () => el.classList.add('wish'));
        const fig = el.querySelector('.nx-fig');
        const stir = () => { if (!el.isConnected) return; fig.classList.remove('stir'); void fig.offsetWidth; fig.classList.add('stir'); api.sound.sparkle(); };
        later(el, 3900, stir); later(el, 5400, stir);
      } },

    { id: 'credits', wait: 1, ch: 'beyond', when: () => true,
      html: (f) => { const hl = filmPics(f);
        const P = [[14, 46], [30, 20], [50, 34], [70, 14], [88, 38], [68, 66], [36, 70]];
        const frames = P.map((p, i) => ({ p, h: hl[i % (hl.length || 1)] || null, i }));
        return `
        <div class="fin-sky">
          <svg class="fin-lines" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline pathLength="100" points="${[...P, P[2]].map((p) => p.join(',')).join(' ')}"/></svg>
          ${frames.map(({ p, h, i }) => `<div class="fin-star" style="left:${p[0]}%;top:${p[1]}%;--i:${i}"><div class="fin-ph">${img(h?.src, h?.caption, i + 21)}</div><b></b></div>`).join('')}
        </div>
        <div class="fin-name"><p class="eyebrow en">a new constellation</p><h2 class="th-h">กลุ่มดาว${esc(f.nickname)}</h2>
          ${f.message ? `<p class="msg">${esc(f.message)}</p>` : ''}</div>
        <div class="fin-card"><i class="fin-load"></i><div class="fin-run"><figure><img alt="การ์ดสรุป Banno's Diary 2026 Wrapped ของ${esc(f.nickname)}"></figure>${[0, 1].map((pg) => (dumpPage(f, pg).length ? `<figure><img alt="Dump ของ${esc(f.nickname)}"></figure>` : '')).join('')}</div></div>
        <div class="copy bottom end">
${dumpPage(f, 0).length ? `<div class="fin-dots" aria-hidden="true">${[0, 1, 2].slice(0, dumpPage(f, 1).length ? 3 : 2).map((i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}
          <div class="row"><button class="cta" data-act="save">บันทึกภาพนี้</button><button class="cta ghost" data-act="replay">ดูอีกครั้ง</button></div>
        </div>`; },
      // once the constellation is complete, the summary picture of the year comes up, ready to save
      enter: (el, f, api) => {
        // lines in real pixels, so the drawn line meets every star exactly (no stretched dashes)
        { const sky = el.querySelector('.fin-sky'), sv = el.querySelector('.fin-lines'), pl = sv.querySelector('polyline'), W = sky.clientWidth, H = sky.clientHeight;
          sv.setAttribute('viewBox', `0 0 ${W} ${H}`); sv.removeAttribute('preserveAspectRatio');
          pl.setAttribute('points', pl.getAttribute('points').split(' ').map((q) => { const [a, b] = q.split(',').map(Number); return `${a / 100 * W},${b / 100 * H}`; }).join(' ')); }
        api.sound.chime();
        const run = el.querySelector('.fin-run'), figs = [...run.children], ims = figs.map((q) => q.firstElementChild), dots = [...el.querySelectorAll('.fin-dots i')];
        const put = (i) => api.picture(i).then((u) => { ims[i].src = u; return ims[i].decode().catch(() => {}); }).catch(() => {});
        const ready = put(0), all = ready.then(async () => { for (let i = 1; i < ims.length; i++) await put(i); });
        // the pictures go by on their own; a finger, mouse or wheel takes over. "Save" saves the one in the middle
        const pos = (i) => figs[i].offsetLeft - (run.clientWidth - figs[i].offsetWidth) / 2, at = () => figs.reduce((m, _, i) => (Math.abs(pos(i) - run.scrollLeft) < Math.abs(pos(m) - run.scrollLeft) ? i : m), 0);
        let still = 0, mine = false; const show = (i) => { el.dataset.pic = i; dots.forEach((b, k) => b.classList.toggle('on', k === i)); };
        const glide = (i) => { show(i); run.scrollTo({ left: pos(i), behavior: 'smooth' }); setTimeout(() => { if (el.dataset.pic === String(i) && Math.abs(run.scrollLeft - pos(i)) > 4) run.scrollLeft = pos(i); }, 1000); };
        run.addEventListener('scroll', () => { clearTimeout(still); still = setTimeout(() => show(at()), 140); }, { passive: true });
        for (const ev of ['pointerdown', 'touchstart', 'wheel']) el.addEventListener(ev, () => { mine = true; }, { passive: true });
        { let x0 = null, s0 = 0; // drag with a mouse
          run.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { x0 = e.clientX; s0 = run.scrollLeft; run.style.scrollSnapType = 'none'; run.setPointerCapture(e.pointerId); e.preventDefault(); } });
          run.addEventListener('pointermove', (e) => { if (x0 != null) run.scrollLeft = s0 - (e.clientX - x0); });
          for (const ev of ['pointerup', 'pointercancel']) run.addEventListener(ev, (e) => { if (x0 == null) return; const dx = e.clientX - x0, from = figs.reduce((m, _, i) => (Math.abs(pos(i) - s0) < Math.abs(pos(m) - s0) ? i : m), 0); x0 = null;
            glide(Math.max(0, Math.min(figs.length - 1, from + (dx < -40 ? 1 : dx > 40 ? -1 : 0)))); setTimeout(() => { run.style.scrollSnapType = ''; }, 1050); }); }
        if (ims.length > 1) all.then(() => { let n = 0; const step = () => { if (mine || !el.isConnected) return; if (el.classList.contains('s4') && !document.hidden && ++n > 6) { n = at() ? 2 : 0; glide((at() + 1) % ims.length); } setTimeout(step, 1000); }; step(); }); // 7 s on the summary, 5 on a Dump
        later(el, 2300, () => { el.classList.add('s2'); api.sound.sparkle(); });
        later(el, f.message ? 4600 : 3800, async () => {
          el.classList.add('s3'); api.sound.whoosh();
          if (window.Mascot && f.mode !== 'memorial') Mascot.fly();
          await ready; if (!el.isConnected) return;
          el.classList.add('s4'); api.sound.chime(); api.burstAt(el.querySelector('.fin-card'), { n: 70 });
        });
      } },
  ];

  g.Scenes = { SCENES, CHAPTERS, ACH, STORY, esc, thDate, compareMessage, dumpRows, thDay, filmPics, dumpPage, dumpSpan, focus };
})(window);
