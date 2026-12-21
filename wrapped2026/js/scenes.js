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
    new: ['New Friend', 'ใครจะไปคิดว่าในปี 2026 เราจะได้รู้จักกัน'],
    reunion: ['Reunion', 'หลังจากไม่ได้เจอกันมานาน ในที่สุดปีนี้ก็พาเรากลับมาอยู่ในเฟรมเดียวกันอีกครั้ง'],
    regular: ['Regular', 'ดูเหมือนว่าปีนี้เราจะมีเรื่องราวร่วมกันอยู่หลายตอนเลยนะ'],
    long_time: ['Long-time Friend', 'ผ่านมาหลายซีซันแล้ว แต่เรื่องราวของเราก็ยังมีตอนใหม่ ๆ'],
    unexpected: ['Unexpected Encounter', 'บางการพบเจอก็ไม่ได้อยู่ในแผน แต่กลับกลายเป็นเรื่องราวที่น่าจดจำ'],
    no_encounter: ['No Encounter', 'แม้ปีนี้จะไม่มีโอกาสได้เจอกัน แต่เรื่องราวที่เคยเกิดขึ้นก็ยังเป็นส่วนหนึ่งในความทรงจำ'],
  };

  // finer routes picked in Lifeline (story_kind); anything else falls back to STORY[story_type]
  const KIND = {
    new_close: ['Instant Connection', 'เพิ่งรู้จักกันปีนี้ แต่สนิทกันเร็วเหมือนรู้จักกันมานาน'],
    family: ['Family', 'ไม่ว่าจะกี่ซีซัน ก็มีกันและกันอยู่ในทุกตอนของเรื่องราว'],
    closer: ['Finally, Our Episode', 'ได้ยินชื่อกันมานาน รู้จักกันมาก็นาน แต่ปีนี้เพิ่งได้คุยกันจริงจังสักที'],
  };
  const route = (f) => KIND[f.story_kind] || STORY[f.story_type];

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
    anniversary: ['Anniversary Edition', 'ครบรอบปีสำคัญของเรื่องราวเรา', 'gold'],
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

  // deterministic options for the guessing quiz
  function guessOptions(n) {
    const set = new Set([n]);
    for (const c of [Math.max(1, Math.round(n * 0.5)), n + Math.max(2, Math.round(n * 0.7)), Math.max(1, n - 2), n * 2 + 3, n + 1, n + 5]) { if (set.size >= 4) break; if (c > 0) set.add(c); }
    return [...set].sort((a, b) => a - b);
  }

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

  const SCENES = [
    // ── The Gateway of Memories ──────────────────────────────
    { id: 'welcome', ch: 'gateway', when: () => true,
      html: (f) => `
        <div class="gate">${Art.door('#c9b8ff')}</div>${clouds('lav', 'low')}
        <div class="reel-float">${Art.reel()}</div>${sparkles(7)}
        <div class="copy bottom">
          <p class="eyebrow">Banno's Diary · 2026 Wrapped</p>
          <h1 class="th-h">สวัสดี ${esc(f.nickname)}!</h1>
          <p>ดูเหมือนว่าม้วนฟิล์มแห่งปี 2026 ของคุณจะพร้อมฉายแล้วนะ พร้อมย้อนกลับไปดูเรื่องราวของเราหรือยัง?</p>
          <button class="cta" data-act="next">Play My Story</button>
          ${f.card?.serial ? `<p class="mini">การ์ด ${esc(f.card.serial)}</p>` : ''}
        </div>`,
      enter: (el, f, api) => { api.sound.projector(1.2); } },

    { id: 'previously', ch: 'gateway', when: () => true,
      html: (f) => `
        ${(() => { const pics = [...(f.dump?.images || []).map((src) => ({ src })), ...(f.highlights || []), ...(f.memories?.photos || [])].filter((p) => p && p.src);
          const frame = (k) => (pics.length ? img(pics[k % pics.length].src, '', k) : Art.memoryArt(k + 3));
          const reel = (o, cls) => { const fr = Array.from({ length: 7 }, (_, k) => frame(k + o)); return `<div class="pv-reel ${cls}"><div class="pv-run">${Art.filmStrip(fr)}${Art.filmStrip(fr)}</div></div>`; };
          return `<div class="pv-reels">${reel(0, 'r1')}${reel(3, 'r2')}</div>`; })()}
        <div class="copy">
          <p class="eyebrow en">Previously on Banno's Diary</p>
          <h2 class="th-h">ม้วนฟิล์มต้นปี 2026</h2>
          <p>ย้อนกลับไปเมื่อต้นปี 2026 เราเริ่มต้นม้วนฟิล์มที่เต็มไปด้วยความฝันและเรื่องราวที่ยังไม่เกิดขึ้น</p>
        </div>`,
      enter: (el, f, api) => api.sound.projector(1.6) },

    { id: 'dreams', ch: 'gateway', when: () => true,
      html: (f) => `
        <div class="float-frames">${[0, 1, 2, 3, 4, 5].map((i) => (f.highlights || [])[i]).map((h, i) => `<div class="mf mf${i}">${img(h?.src, h?.caption, i + 11)}</div>`).join('')}</div>
        <div class="copy">
          <p class="eyebrow en">From Dreams to Memories</p>
          <p class="lead">จากเรื่องราวที่เราเคยจินตนาการ สู่เรื่องราวที่เกิดขึ้นจริง</p>
          <p>ปี 2026 พาฉันไปพบกับผู้คน สถานที่ และเรื่องราวมากมาย</p>
          <p class="reveal-late">และหนึ่งในนั้น… มีคุณอยู่ด้วย</p>
          <h2 class="name-glow reveal-later">${esc(f.nickname)}</h2>
        </div>`,
      enter: (el, f, api) => { later(el, 2600, () => { api.sound.sparkle(); api.burstAt(el.querySelector('.name-glow'), { n: 30 }); }); } },

    // ── The Clock of Our Story ───────────────────────────────
    { id: 'debut', ch: 'clock', when: (f) => num(f.first_met_year),
      html: (f) => `
        <div class="clock-wrap">${Art.clock()}</div>
        ${f.first_photo ? `<div class="polaroid tilt-l">${img(f.first_photo, 'ภาพแรก')}<span>${f.first_met_year + 543}</span></div>` : ''}
        <div class="copy">
          <p class="eyebrow en">Your Debut</p>
          <p>จำได้ไหมว่าเราเริ่มรู้จักกันตั้งแต่เมื่อไหร่?</p>
          <div class="year-roll"><span class="big num" data-from="2026" data-plain="1">2026</span></div>
          <p>เรื่องราวของเราเริ่มต้นขึ้นในปี ${f.first_met_year}${f.origin ? ` ณ จักรวาล <b class="origin" style="--oc:${esc(f.origin.color || '#c9b8ff')}">${esc(f.origin.name)}</b>` : ''}</p>
        </div>`,
      enter: (el, f, api) => { api.sound.tick(); countUp(el.querySelector('.year-roll .big'), f.first_met_year, 1800, 0, () => api.sound.tick()); } },

    { id: 'howlong', ch: 'clock', when: (f) => num(f.friendship_years),
      html: (f) => {
        const y0 = f.first_met_year ?? 2026, yrs = Array.from({ length: Math.min(12, 2026 - y0 + 1) }, (_, i) => 2026 - Math.min(11, 2026 - y0) + i);
        const zero = f.friendship_years < 1;
        return `
        <div class="copy">
          <p class="eyebrow en">How Long Has It Been?</p>
          ${zero ? `<h2 class="th-h">ซีซันแรกของเรา</h2><p>เรื่องราวของเราเพิ่งเริ่มต้นในปีนี้เอง และนี่เป็นแค่ตอนแรกเท่านั้น</p>`
                 : `<p>เผลอแป๊บเดียว เรื่องราวของเราก็เริ่มต้นมาแล้ว</p><div class="huge num"><span class="cnt">0</span><small> ปี</small></div><p>เวลาผ่านไปเร็วเหมือนกันนะ!</p>`}
        </div>
        <div class="timeline">${yrs.map((y, i) => `<div class="tl" style="--i:${i}"><i></i><span>${y}</span></div>`).join('')}</div>`;
      },
      enter: (el, f) => countUp(el.querySelector('.cnt'), f.friendship_years, 1200) },

    { id: 'route', ch: 'clock', when: (f) => !!route(f),
      html: (f) => { const [t, m] = route(f);
        return `<div class="route-orb">${Art.crystalStar('ice')}</div>
        <div class="copy"><p class="eyebrow en">Special Story Route</p><h2 class="en-h">${t}</h2><p class="lead">${m}</p>
        ${num(f.reunion_gap_days) && f.story_type === 'reunion' ? `<p class="mini">ห่างกันไป ${fmt(f.reunion_gap_days)} วัน</p>` : ''}
        ${f.unexpected && f.story_type !== 'unexpected' ? '<p class="mini">และการเจอกันครั้งแรกของปีนี้ ก็ไม่ได้อยู่ในแผนเลยสักนิด</p>' : ''}</div>`; } },

    // ── Fragments of 2026 ────────────────────────────────────
    { id: 'rookie', ch: 'clock', when: (f) => !!f.newbie,
      html: (f) => { const n = f.newbie, days = n.met ? Math.max(1, Math.round((Date.now() - new Date(n.met)) / 864e5)) : 0;
        return `
        <div class="cast-badge"><span class="en">New Cast</span><b class="num">#<span class="cnt">0</span></b><small>of ${n.of}</small></div>
        <div class="copy"><p class="eyebrow en">Welcome to the Cast</p>
          <h2 class="th-h">นักแสดงหน้าใหม่ของปี 2026</h2>
          <p>คุณคือเพื่อนใหม่คนที่ <b class="num">${n.no}</b> จาก <b class="num">${n.of}</b> คน ที่ปีนี้ได้เข้ามาอยู่ในม้วนฟิล์มของฉัน</p>
          ${n.met ? `<p>เราเจอกันครั้งแรกเมื่อ <b>${thDate(n.met)}</b><br>รู้จักกันมาแล้ว <b class="num">${fmt(days)}</b> วัน</p>` : ''}
          <p class="mini">ซีซันแรกของเราเพิ่งเริ่มต้นเท่านั้นเอง</p></div>`; },
      enter: (el, f, api) => { countUp(el.querySelector('.cnt'), f.newbie.no, 1100); later(el, 1200, () => { api.sound.sparkle(); api.burstAt(el.querySelector('.cast-badge'), { n: 40 }); }); } },

    { id: 'squad', ch: 'clock', when: (f) => !!f.squad,
      html: (f) => `
        <div class="squad">${Array.from({ length: Math.min(f.squad.size, 24) }, (_, i) => `<i style="--i:${i}" class="${i === 0 ? 'me' : ''}"></i>`).join('')}</div>
        <div class="copy"><p class="eyebrow en">Your Universe</p>
          <p>จากจักรวาล <b>${esc(f.squad.name)}</b></p>
          <div class="huge num"><span class="cnt">0</span><small> คน</small></div>
          <p>ที่ได้มีชื่ออยู่ในม้วนฟิล์มปีนี้ด้วยกัน รวมถึงคุณ</p>
          ${num(f.universes) ? `<p class="mini">และเราเจอกันมาแล้วใน <b class="num">${f.universes}</b> จักรวาล</p>` : ''}</div>`,
      enter: (el, f) => countUp(el.querySelector('.cnt'), f.squad.size, 1200) },

    // Multiverse: the worlds we share, and who usually turns up with you
    { id: 'multiverse', ch: 'fragments', when: (f) => (f.universe_names || []).length >= 2 || (f.costars || []).length > 0,
      html: (f) => { const U = (f.universe_names || []).slice(0, 6), C = (f.costars || []).slice(0, 3), n = U.length;
        const at = (i, k, r) => { const a = (i / k) * Math.PI * 2 - Math.PI / 2; return `left:${50 + Math.cos(a) * r}%;top:${50 + Math.sin(a) * r}%`; };
        return `
        <div class="mv">
          <div class="mv-ring"></div><div class="mv-ring r2"></div>
          <div class="mv-spin">${U.map((u, i) => `<div class="mv-p" style="${at(i, n, 46)};--i:${i}"><span>${esc(u)}</span></div>`).join('')}</div>
          <div class="mv-core"><i>${Art.sparkle('#ffe08a')}</i><b>${esc(f.nickname)}</b></div>
        </div>
        <div class="copy">
          <p class="eyebrow en">Our Multiverse</p>
          ${n >= 2 ? `<h2 class="th-h">เราเจอกันมาแล้ว <span class="num">${n}</span> จักรวาล</h2>` : '<h2 class="th-h">ทุกครั้งที่ได้เจอคุณ</h2>'}
          ${C.length ? `<p>${n >= 2 ? 'และทุกครั้งที่เจอคุณ ' : ''}มักจะได้เจอคนเหล่านี้ด้วยเสมอ</p>
          <div class="mv-co">${C.map((c, i) => `<span style="--i:${i}"><i>${Art.sparkle(i ? '#fff' : '#ffe08a')}</i><b>${esc(c.name)}</b><em>${c.n} เฟรมด้วยกัน</em></span>`).join('')}</div>` : ''}
        </div>`; },
      enter: (el, f, api) => { api.sound.sparkle(); later(el, 900, () => api.burstAt(el.querySelector('.mv-core'), { n: 40 })); } },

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

    { id: 'guess', ch: 'fragments', when: (f) => !!f.dump && f.dump.slots > 0 && f.mode !== 'memorial',
      html: (f) => `
        <div class="copy">
          <p class="eyebrow en">Guess Your Airtime</p>
          <h2 class="th-h">คิดว่าปีนี้คุณได้ออกจอไปทั้งหมดกี่เฟรม?</h2>
          <div class="quiz">${guessOptions(f.dump.slots).map(o => `<button class="opt num" data-v="${o}">${o}</button>`).join('')}</div>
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
          <p class="lead">นี่คือเฟรมที่มีคุณอยู่ด้วย!</p>
        </div>
        ${f.dump.images?.length ? `<div class="thumbs">${f.dump.images.slice(0, 8).map((s, i) => `<button class="th" data-zoom="${esc(s)}" style="--i:${i}">${img(s, 'เฟรม')}</button>`).join('')}</div>` : ''}`; },
      enter: (el, f, api) => { countUp(el.querySelector('.cnt-p'), f.dump.airtime, 1600, 1); later(el, 1500, () => api.sound.sparkle()); } },

    { id: 'rank', ch: 'fragments', when: (f) => !!f.dump && num(f.dump.rank) && f.mode !== 'memorial',
      html: (f) => { const r = f.dump.rank, tier = r <= 3 ? 'top3' : r <= 10 ? 'top10' : '';
        return `
        <div class="rank-badge ${tier}">${Art.crystalStar(tier ? 'gold' : 'ice')}<div class="rank-n num"><span class="rank-med"><small>#</small><span class="slot">?</span></span></div></div>
        <div class="copy">
          <p class="eyebrow en">Dump Chart</p>
          <p>คุณครองอันดับที่ <b class="num">${r}</b> จากผู้ที่ปรากฏตัวใน Dump ทั้งหมด <b class="num">${f.dump.total_people}</b> คน</p>
          ${tier ? `<p class="tier">${tier === 'top3' ? 'TOP 3 ของปี!' : 'ติด TOP 10!'}</p>` : ''}
          <p class="mini">อันดับนี้นับจากจำนวนเฟรม ไม่ใช่อันดับความสนิทนะ</p>
        </div>`; },
      enter: (el, f, api) => {
        const s = el.querySelector('.slot'), max = Math.max(f.dump.total_people, 10); let i = 0;
        s.style.display = 'inline-block'; s.style.minWidth = `${String(max).length}ch`; s.style.textAlign = 'center';
        const spin = setInterval(() => { s.textContent = 1 + Math.floor(Math.random() * max); api.sound.tick(); if (++i > 18 || el.closest('.fast')) { clearInterval(spin); s.textContent = f.dump.rank; s.style.minWidth = ''; el.querySelector('.rank-badge').classList.add('landed'); api.sound.chime(); api.burstAt(s, { n: f.dump.rank <= 10 ? 70 : 30 }); } }, 70);
      } },

    { id: 'compare', ch: 'fragments', when: (f) => !!f.dump && !!compareMessage(f) && f.mode !== 'memorial',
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

    // ── Starlight Collection (awards) ────────────────────────
    { id: 'hall', ch: 'starlight', when: (f) => (f.hall || []).length > 0,
      html: (f) => { const yrs = [...new Set(f.hall.map(a => a.year))];
        return `
        <div class="copy"><p class="eyebrow en">Banno Award · Hall of Fame</p>
          <h2 class="th-h">ก่อนจะเปิดรางวัลปีนี้…</h2>
          <p>ย้อนดูเส้นทางรางวัลของคุณกันหน่อย คุณมีชื่ออยู่ใน Banno Award มาแล้ว <b class="num">${yrs.length}</b> ปี</p></div>
        <ol class="hall">${f.hall.map((a, i) => `<li style="--i:${i}"><span class="en yr">${a.year}</span><div><b>${esc(a.title)}</b>${a.desc ? `<small>${esc(a.desc)}</small>` : ''}</div></li>`).join('')}
          <li class="now" style="--i:${f.hall.length}"><span class="en yr">2026</span><div><b>?</b><small>แตะเพื่อไปดูรางวัลปีนี้</small></div></li></ol>`; },
      enter: (el, f, api) => later(el, 400 + f.hall.length * 250, () => api.sound.sparkle()) },

    { id: 'achievements', ch: 'starlight', when: (f) => (f.achievements || []).some(a => ACH[a] || a.title),
      html: (f) => { const list = f.achievements.map(a => typeof a === 'string' ? ACH[a] && { id: a, t: ACH[a][0], d: ACH[a][1], k: ACH[a][2] } : { t: a.title, d: a.desc || '', k: a.kind || 'gold' }).filter(Boolean).slice(0, 3);
        return `
        <div class="copy"><p class="eyebrow en">Achievement Unlocked</p><h2 class="th-h">คุณปลดล็อกรางวัลประจำปีแล้ว!</h2><p class="mini">แตะดาวเพื่อเปิดรางวัล</p></div>
        <div class="awards n${list.length}">${list.map((a, i) => `<button class="award" style="--i:${i}"><div class="aw-in">
          <div class="aw-front">${Art.crystalStar(a.k)}</div>
          <div class="aw-back ${a.k}"><div class="aw-star">${Art.sparkle('#fff')}</div><b class="en">${esc(a.t)}</b><span>${esc(a.d)}</span></div></div></button>`).join('')}</div>`; },
      enter: (el, f, api) => {
        el.querySelectorAll('.award').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); if (b.classList.contains('open')) return; b.classList.add('open'); api.sound.chime(); api.burstAt(b, { colors: ['#ffe08a', '#fff', '#ffd36b'], n: 50 }); }));
      } },

    { id: 'awardday', ch: 'starlight', when: (f) => (f.award_day || []).length > 0,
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

    // ── Memory Library ───────────────────────────────────────
    { id: 'moments', ch: 'library', when: (f) => (f.memories?.photos || []).length > 0,
      html: (f) => `
        <div class="book-wrap">${Art.book()}</div>
        <div class="book-glow"></div><div class="mem-rise">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<i style="--i:${i};width:${8 + (i % 3) * 4}px">${Art.sparkle(i % 3 ? '#fff' : '#ffe08a')}</i>`).join('')}</div>
        <div class="polaroids">${f.memories.photos.slice(0, 6).map((p, i) => `<button class="polaroid" data-zoom="${esc(p.src || '')}" style="--i:${i};--rot:${((i * 37) % 14) - 7}deg">${img(p.src, p.caption, i + 21)}<span>${esc(p.caption || thDate(p.date))}</span></button>`).join('')}</div>
        <div class="copy bottom"><p class="eyebrow en">Moments We Shared</p>
          <p>แต่เรื่องราวของเราไม่ได้มีแค่ภาพที่อยู่ใน Dump หรอกนะ นี่คือบางช่วงเวลาที่เราได้เดินทางผ่านมาด้วยกันในปี 2026</p></div>`,
      enter: (el, f, api) => api.sound.shutter() },

    { id: 'memstats', ch: 'library', when: (f) => num(f.memories?.photo_count) && f.memories.photo_count > 0,
      html: (f) => { const m = f.memories;
        return `<div class="ribbons">${Art.ribbon('#f2c14e')}${Art.ribbon('#cfc4f5')}</div>
        <div class="copy"><p class="eyebrow en">Memory Statistics</p>
          <p>ปีนี้เรามีภาพร่วมกัน</p><div class="huge num"><span class="cnt">0</span><small> ภาพ</small></div>
          ${num(m.event_count) ? `<p>จาก <b class="num">${m.event_count}</b> เหตุการณ์</p>` : ''}
          ${m.top_month ? `<p class="mini">เดือนที่มีภาพมากที่สุด: ${thDate(m.top_month)}</p>` : ''}</div>`; },
      enter: (el, f) => countUp(el.querySelector('.cnt'), f.memories.photo_count, 1300) },

    { id: 'thennow', ch: 'library', when: (f) => !!(f.then_now?.then && f.then_now?.now),
      html: (f) => `
        <div class="copy"><p class="eyebrow en">Then &amp; Now</p><p>จากเฟรมแรกที่เราเคยอยู่ด้วยกัน จนถึงเฟรมล่าสุดของปีนี้ มีอะไรเปลี่ยนไปเยอะเหมือนกันนะ</p></div>
        <div class="tn">
          <div class="polaroid tilt-l">${img(f.then_now.then.src, 'ภาพแรก', 31)}<span>${esc(f.then_now.then.label || '')}</span></div>
          <div class="tn-arrow">${Art.sparkle('#fff')}</div>
          <div class="polaroid tilt-r">${img(f.then_now.now.src, 'ภาพล่าสุด', 32)}<span>${esc(f.then_now.now.label || '')}</span></div>
        </div>`,
      enter: (el, f, api) => api.sound.shutter() },

    // ── Starlight Collection (card) ──────────────────────────
    { id: 'pack', ch: 'starlight', when: (f) => !!f.card,
      html: (f) => `
        <div class="copy"><p class="eyebrow en">Special Film Pack</p>
          <p>ก่อนที่ภาพยนตร์เรื่องนี้จะจบลง ฉันมีของที่ระลึกจากการผจญภัยครั้งนี้เก็บไว้ให้คุณด้วย</p>
          <p class="lead">พร้อมเปิดม้วนฟิล์มพิเศษของคุณหรือยัง?</p></div>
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
                .then((ctl) => ctl.landed.then(() => { api.sound.chime(); api.burstAt(host, { n: 80 }); }));
            } else { el.classList.add('flipped'); api.sound.chime(); api.burstAt(el.querySelector('.pack'), { n: 70 }); }
          }); };
        el.querySelector('.open-pack').addEventListener('click', open); el.querySelector('.pack').addEventListener('click', open);
        const hc = el.querySelector('.holo-card');
        el.addEventListener('pointermove', (e) => { if (!el.classList.contains('flipped')) return; const r = el.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; hc.style.setProperty('--tx', x); hc.style.setProperty('--ty', y); });
      } },

    { id: 'collector', ch: 'starlight', when: (f) => !!f.card,
      html: (f) => { const c = f.card, d = (window.DESIGNS || []).find(x => x.id === c.design_id);
        return `
        <div class="mini-card">${d ? `<img src="${d.image}" alt="" style="translate:${d.dx}% 0">` : ''}</div>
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
    { id: 'next', ch: 'beyond', when: (f) => f.mode !== 'memorial',
      html: () => `
        <div class="nx-shoot">${[0, 1, 2].map((i) => `<i style="--i:${i}"></i>`).join('')}</div>
        <div class="copy nx-top"><p class="eyebrow en">Coming Soon · Next Season</p><h2 class="en-h">2027</h2></div>
        <div class="nx-stage"><div class="nx-glow"></div>
          <div class="nx-fig"><img class="nx-sil" src="assets/next-silhouette.webp" alt="ตัวละครปริศนาของปี 2027"><i class="nx-rim"></i>
            <div class="nx-orbit">${[0, 1, 2, 3].map((i) => `<i style="--a:${i * 90}deg">${Art.sparkle(i % 2 ? '#ffe08a' : '#cfc4f5')}</i>`).join('')}</div></div></div>
        <div class="copy bottom nx-end"><p class="nx-hny">สวัสดีปีใหม่ 2027 ล่วงหน้านะ</p><p class="nx-see">แล้วเจอกันใหม่ในปีหน้า</p></div>`,
      // the 2026 character plays centre stage, the lights go down, and next year's character waits in the dark
      enter: (el, f, api) => {
        const st = el.querySelector('.nx-stage');
        const box = (k, w) => { const r = st.getBoundingClientRect(), s = el.getBoundingClientRect(); return { left: r.left - s.left + r.width * k - w / 2, top: r.top - s.top + r.height * 0.5 - w * 0.53, width: w }; };
        if (window.Mascot) Mascot.pose(box(0.5, Math.min(st.clientHeight * 0.95, el.clientWidth * 0.8, 340)), 'cheer');
        later(el, 1700, () => window.Mascot && Mascot.react('wave', 1200));
        later(el, 2800, () => {
          el.classList.add('dim'); api.sound.whoosh();
          if (window.Mascot) { const w = Math.min(150, el.clientWidth * 0.32); Mascot.pose({ ...box(0.13, w), top: st.offsetTop + st.clientHeight - w * 0.95 }, 'think'); }
        });
        later(el, 3900, () => { el.classList.add('told'); api.sound.sparkle(); api.burstAt(el.querySelector('.nx-top .en-h'), { n: 50 }); });
        later(el, 4700, () => el.classList.add('wish'));
        // now and then the shadow stirs, and the 2026 character jumps
        const fig = el.querySelector('.nx-fig'); let k = 0;
        const stir = () => { if (!el.isConnected) return; fig.classList.remove('stir'); void fig.offsetWidth; fig.classList.add('stir');
          if (window.Mascot) Mascot.react(k++ % 2 ? 'cheer' : 'shy', 1300); api.sound.sparkle(); };
        later(el, 5300, stir);
        // then straight on to the summary, so the scene never lingers
        setTimeout(() => { if (el.isConnected && el.classList.contains('on') && !el.classList.contains('out')) api.next(); }, 7800);
      } },

    // Finale: the year's moments become a constellation named after the friend, then the title card.
    { id: 'credits', ch: 'beyond', when: () => true,
      html: (f) => { const hl = (f.highlights || []).slice(0, 7);
        const P = [[14, 46], [30, 20], [50, 34], [70, 14], [88, 38], [68, 66], [36, 70]];
        const frames = P.map((p, i) => ({ p, h: hl[i] || null, i }));
        return `
        <div class="fin-sky">
          <svg class="fin-lines" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline pathLength="100" points="${[...P, P[2]].map((p) => p.join(',')).join(' ')}"/></svg>
          ${frames.map(({ p, h, i }) => `<div class="fin-star" style="left:${p[0]}%;top:${p[1]}%;--i:${i}"><div class="fin-ph">${img(h?.src, h?.caption, i + 21)}</div><b></b></div>`).join('')}
        </div>
        <div class="fin-name"><p class="eyebrow en">a new constellation</p><h2 class="th-h">กลุ่มดาว${esc(f.nickname)}</h2>
          ${f.message ? `<p class="msg">${esc(f.message)}</p>` : ''}</div>
        <div class="fin-card"><img alt="การ์ดสรุป Banno's Diary 2026 Wrapped ของ${esc(f.nickname)}"><i class="fin-load"></i></div>
        <div class="copy bottom end">
          <div class="row"><button class="cta" data-act="save">บันทึกภาพสรุป</button><button class="cta ghost" data-act="replay">ดูอีกครั้ง</button></div>
        </div>`; },
      // once the constellation is complete, the summary picture of the year comes up, ready to save
      enter: (el, f, api) => {
        // lines in real pixels, so the drawn line meets every star exactly (no stretched dashes)
        { const sky = el.querySelector('.fin-sky'), sv = el.querySelector('.fin-lines'), pl = sv.querySelector('polyline'), W = sky.clientWidth, H = sky.clientHeight;
          sv.setAttribute('viewBox', `0 0 ${W} ${H}`); sv.removeAttribute('preserveAspectRatio');
          pl.setAttribute('points', pl.getAttribute('points').split(' ').map((q) => { const [a, b] = q.split(',').map(Number); return `${a / 100 * W},${b / 100 * H}`; }).join(' ')); }
        api.sound.chime();
        const im = el.querySelector('.fin-card img');
        const ready = api.summary().then((u) => { im.src = u; return im.decode().catch(() => {}); }).catch(() => {});
        later(el, 2300, () => { el.classList.add('s2'); api.sound.sparkle(); });
        later(el, f.message ? 4600 : 3800, async () => {
          el.classList.add('s3'); api.sound.whoosh();
          if (window.Mascot && f.mode !== 'memorial') Mascot.fly();
          await ready; if (!el.isConnected) return;
          el.classList.add('s4'); api.sound.chime(); api.burstAt(el.querySelector('.fin-card'), { n: 70 });
        });
      } },
  ];

  g.Scenes = { SCENES, CHAPTERS, ACH, STORY, esc, thDate, compareMessage };
})(window);
