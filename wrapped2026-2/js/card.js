// The pictures to keep, 1080×1920: the year in one page (only what this person has), and their Dump.
const Card = (() => {
  const W = 1080, H = 1920, CREAM = '#fff4cf', GOLD = '#ffd873', T = '"IBM Plex Sans Thai", sans-serif', E = 'Cinzel, serif';
  const load = (src) => new Promise((r) => { if (!src) return r(null); const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  async function sheet() { try { await Promise.race([Promise.all([`600 80px "IBM Plex Sans Thai"`, `500 40px "IBM Plex Sans Thai"`, `600 80px Cinzel`].map((q) => document.fonts.load(q, 'กขค 123 ABC'))), new Promise((r) => setTimeout(r, 2500))]); } catch {} const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.lineJoin = 'round'; return x; }
  // centred by hand, and squeezed only when it would not fit
  const text = (x, t, cx, y, font, col, max = 960, { glow, left } = {}) => { x.font = font; x.textAlign = 'left'; const w0 = x.measureText(t).width, k = Math.min(1, max / w0), px = left ? cx : cx - w0 * k / 2; x.save(); x.translate(px, y); x.scale(k, 1); if (glow) { x.shadowColor = glow; x.shadowBlur = 40; } x.fillStyle = col; x.fillText(t, 0, 0); x.restore(); return w0 * k; };
  const print = (x, im, q, w, h, m, foot) => { x.save(); x.shadowColor = 'rgba(6,10,44,.5)'; x.shadowBlur = 34; x.shadowOffsetY = 14; x.fillStyle = '#fffdf8'; x.beginPath(); x.roundRect(-w / 2 - m, -h / 2 - m, w + m * 2, h + m + foot, 8); x.fill(); x.restore(); cover(x, im, q, -w / 2, -h / 2, w, h); };
  const cover = (x, im, q, a, b, w, h) => { if (!im) return; const k = Math.max(w / im.width, h / im.height), sw = w / k, sh = h / k; x.drawImage(im, (im.width - sw) * Data.focus(q.x) / 100, (im.height - sh) * Data.focus(q.y) / 100, sw, sh, a, b, w, h); };
  const star = (x, cx, cy, r) => { const im = Sky.IM.star; if (im.naturalWidth) x.drawImage(im, cx - r * 1.25, cy - r * 1.25, r * 2.5, r * 2.5); };
  // the same night: stars, a moon behind Banno, painted clouds
  async function sky(x, my, mr) { const g = x.createLinearGradient(0, 0, 0, H); ['#060b2c', '#17267c', '#4d4fae', '#b48fd0'].forEach((c, i) => g.addColorStop(i / 3, c)); x.fillStyle = g; x.fillRect(0, 0, W, H); for (let i = 0; i < 150; i++) { x.globalAlpha = .25 + (i * 37 % 60) / 100; x.fillStyle = '#fff'; x.beginPath(); x.arc(i * 397 % W, i * 211 % 1500, .8 + i % 3 * .7, 0, 7); x.fill(); } x.globalAlpha = 1; for (const [a, b, r] of [[120, 210, 20], [960, 150, 26], [930, 560, 16], [150, 620, 14], [70, 1010, 16], [1010, 980, 18]]) star(x, a, b, r, 'rgba(255,240,205,.9)');
    const P = await Promise.all(['moon', 'cloud1', 'cloud2', 'cloud3', 'bank'].map((n) => load(`assets/sky/${n}.webp`))), put = (i, a, b, w, al) => { if (P[i]) { x.globalAlpha = al; x.drawImage(P[i], a, b, w, w * P[i].height / P[i].width); x.globalAlpha = 1; } };
    if (mr) { const h = x.createRadialGradient(540, my, mr * .8, 540, my, mr * 1.7); h.addColorStop(0, 'rgba(255,240,205,.55)'); h.addColorStop(.4, 'rgba(170,175,255,.22)'); h.addColorStop(1, 'rgba(170,175,255,0)'); x.fillStyle = h; x.fillRect(0, 0, W, my + mr * 2); put(0, 540 - mr, my - mr, mr * 2, 1); put(1, -150, my + mr * .2, 620, .85); put(3, 650, my + mr * .1, 560, .8); }
    put(4, -160, 1490, 1400, .55); }
  const wrap = (x, t, max) => { if (x.measureText(t).width <= max) return [t]; const g = window.Intl?.Segmenter ? [...new Intl.Segmenter('th', { granularity: 'word' }).segment(t)].map((s) => s.segment) : t.split(/(?<= )/), half = x.measureText(t).width / 2; let a = ''; while (g.length > 1 && x.measureText(a + g[0]).width <= Math.max(half, 60)) a += g.shift(); return [a.trim(), g.join('').trim()]; };

  // One idea on one page: the year as a clock round the moon, every month a picture of that month. Three numbers, one award, and air.
  const TONES = {
    night: { bg: ['#050a28', '#101c62', '#2f3a9c', '#7a72c4'], ink: '#fff', soft: '#d5dbff', num: CREAM, line: 'rgba(255,226,150,.5)', glow: 'rgba(255,238,200,.5)', cloud: .5, bar: '#7f8cf0', hi: GOLD },
    dusk: { bg: ['#1a1146', '#48277f', '#9a4f9c', '#f0a093'], ink: '#fff', soft: '#ffe3ee', num: '#fff0c4', line: 'rgba(255,232,190,.6)', glow: 'rgba(255,214,200,.55)', cloud: .4, bar: '#c58be0', hi: GOLD },
    gold: { bg: ['#160f02', '#4a3506', '#a27512', '#f0cf6a'], ink: '#fff', soft: '#fff0c2', num: '#ffe79a', line: 'rgba(255,226,130,.6)', glow: 'rgba(255,222,120,.55)', cloud: .4, bar: '#c9992b', hi: '#fff3cf' },
    dawn: { bg: ['#93a4ee', '#cdb8f0', '#f9cfe0', '#ffe9cb'], ink: '#2a2162', soft: '#4b4183', num: '#2a2162', line: 'rgba(74,58,140,.45)', glow: 'rgba(255,255,255,.85)', cloud: .85, bar: '#8a7fd6', hi: '#2a2162' },
  };
  // the ink of the letters, not their line box, sits in the middle
  const mid = (x, t, cx, cy, font, col, max = 960) => { x.font = font; x.textAlign = 'left'; const m = x.measureText(t), w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, k = Math.min(1, max / w); x.save(); x.translate(cx, cy); x.scale(k, k); x.fillStyle = col; x.fillText(t, m.actualBoundingBoxLeft - w / 2, m.actualBoundingBoxAscent - h / 2); x.restore(); return h * k; };

  // what the moon says, then at most three numbers; nothing is told twice
  function said(f) {
    const D = f.dump?.slots > 0 ? f.dump : null, F = f.facts || {}, pal = F.partner?.who?.[0], fy = f.friendship_years, old = Data.past(f), L = [], add = (ok, v, l) => ok && L.length < 3 && L.push([v, l]);
    const big = D ? [D.slots, 'เฟรมในปี 2026'] : old ? [old, 'เฟรมที่ผ่านมา'] : fy >= 1 ? [fy, 'ปีที่รู้จักกัน'] : f.newbie ? [f.newbie.no, 'เพื่อนใหม่คนที่'] : f.camp ? [f.camp.name, 'ค่ายที่รู้จักกัน'] : [2026, 'บันทึกประจำปี'];
    add(f.camp?.house, f.camp?.house, 'บ้านของคุณ'); add(f.camp && f.squad?.size > 1, `${f.squad?.size} คน`, `จาก ${f.camp?.name} ในม้วนฟิล์ม`);
    add(D?.rank, `#${D?.rank}`, D && Data.group(f)); add(f.family && D?.all_rank, `#${D?.all_rank}`, `รวมทุกคน ${D?.all_people} คน`); add(pal, pal?.name, `ออกเฟรมด้วยกัน ${pal?.n} ครั้ง`); add((D || old) && fy >= 1, `${fy} ปี`, 'ที่รู้จักกัน'); add(D && f.newbie, `คนที่ ${f.newbie?.no}`, 'เพื่อนใหม่ปี 2026'); add(f.met?.date, f.met && Data.day(f.met.date), 'วันแรกที่เจอปีนี้'); add(F.streak >= 2, `${F.streak} เดือน`, 'อยู่ใน Dump ติดกัน'); add(f.universes >= 2, `${f.universes}`, 'จักรวาลที่เจอกัน'); add(f.card?.collector_number, `#${f.card?.collector_number}`, 'ผู้สะสมการ์ด');
    return { big, L };
  }
  function paint(x, C, bank) {
    const g = x.createLinearGradient(0, 0, 0, H); C.bg.forEach((c, i) => g.addColorStop([0, .4, .74, 1][i], c)); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { const y = i * 211 % 1500; x.globalAlpha = (.2 + (i * 37 % 60) / 100) * (1 - y / 1700); x.fillStyle = '#fff'; x.beginPath(); x.arc(i * 397 % W, y, .9 + i % 3 * .7, 0, 7); x.fill(); } x.globalAlpha = 1;
    if (bank) { x.globalAlpha = C.cloud; x.drawImage(bank, -160, 1650, 1400, 1400 * bank.height / bank.width); x.globalAlpha = 1; }
  }
  async function clock(f, tone) {
    const x = await sheet(), C = TONES[tone] || TONES.night, { big, L } = said(f), K = Data.clock(f), aw = Data.awards(f)[0], light = tone === 'dawn';
    const [moon, bank, ...ims] = await Promise.all([load('assets/sky/moon.webp'), load('assets/sky/bank.webp'), ...K.months.map((m) => load(m.pic && (m.pic.crop || m.pic.src)))]);
    paint(x, C, bank);
    // a row the person does not have gives its room to the others
    const story = Data.story(f); x.font = `500 36px ${T}`; const say = story ? wrap(x, story, 860) : [], tall = 860 + 178 + say.length * 54 + (L.length ? 190 : 0) + (aw ? 120 : 0), drop = Math.max(0, (1560 - tall) / 2);
    const cy = 690 + drop * .8, R = 352, at = (i, r) => { const a = (i + 1) * Math.PI / 6 - Math.PI / 2; return [540 + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    mid(x, "Banno's Diary 2026 Wrapped", 540, 176 + drop * .45, `600 38px ${E}`, C.num);
    // the moon and its hours
    const h = x.createRadialGradient(540, cy, 150, 540, cy, 440); h.addColorStop(0, C.glow); h.addColorStop(.45, C.glow.replace(/[\d.]+\)$/, '.16)')); h.addColorStop(1, C.glow.replace(/[\d.]+\)$/, '0)')); x.fillStyle = h; x.fillRect(0, cy - 460, W, 920);
    x.strokeStyle = C.line; x.lineWidth = 2; x.beginPath(); x.arc(540, cy, R, 0, 7); x.stroke(); if (moon) x.drawImage(moon, 540 - 192, cy - 192, 384, 384);
    x.strokeStyle = 'rgba(60,69,144,.55)'; x.lineWidth = 1.6; x.beginPath(); for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30, r = i % 5 ? 172 : 164; x.moveTo(540 + Math.cos(a) * 180, cy + Math.sin(a) * 180); x.lineTo(540 + Math.cos(a) * r, cy + Math.sin(a) * r); } x.stroke();
    mid(x, String(big[0]), 540, cy - 18, `600 ${String(big[0]).length > 3 ? 112 : 158}px ${E}`, '#252a6c', 280); mid(x, big[1], 540, cy + 86, `600 30px ${T}`, '#3a3f86', 270);
    K.months.forEach((m, i) => { const [a, b] = at(i, R), im = ims[i], best = m.n && m.n === K.top;
      if (im) { const r = m.n ? 48 + 25 * Math.sqrt(m.n / K.top) : 66; x.save(); x.shadowColor = 'rgba(5,8,40,.45)'; x.shadowBlur = 26; x.shadowOffsetY = 8; x.fillStyle = best ? GOLD : '#fffdf8'; x.beginPath(); x.arc(a, b, r + 5, 0, 7); x.fill(); x.restore(); x.save(); x.beginPath(); x.arc(a, b, r, 0, 7); x.clip(); cover(x, im, m.pic, a - r, b - r, r * 2, r * 2); x.restore(); }
      else if (m.n) star(x, a, b, 24 + 16 * m.n / K.top); else { x.fillStyle = light ? '#fff' : CREAM; x.beginPath(); x.arc(a, b, 6, 0, 7); x.fill(); }
      if (!K.mixed) { const [p, q] = at(i, 229); mid(x, Data.MON[i], p, q, `${best ? 600 : 500} 25px ${T}`, best ? C.num : C.soft, 90); } });
    // the words
    let y = cy + 582; text(x, f.name, 540, y, `600 112px ${T}`, C.ink, 900, light ? {} : { glow: 'rgba(255,216,115,.55)' }); y += 78; say.forEach((l) => { text(x, l, 540, y, `500 36px ${T}`, C.soft, 900); y += 54; });
    if (L.length) { const w = 960 / L.length; y += 92; L.forEach(([v, l], i) => { const a = 60 + w * (i + .5); text(x, v, a, y, `600 62px ${T}`, C.num, w - 44); text(x, l, a, y + 50, `500 28px ${T}`, C.soft, w - 32); if (i) { x.fillStyle = C.line; x.fillRect(60 + w * i - 1, y - 48, 2, 100); } }); y += 98; }
    if (aw) { x.font = `600 38px ${T}`; const tx = x.measureText(aw.t).width, k = Math.min(1, 800 / tx), full = tx * k + 70, l = 540 - full / 2; y += 74; star(x, l + 26, y - 12, 30); text(x, aw.t, l + 70, y, `600 38px ${T}`, C.ink, 800, { left: true }); }
    return x.canvas.toDataURL('image/jpeg', .93);
  }

  // ── the same year as statistics, and as a mountain. Only for people who have counts ──
  const counts = (f) => { const F = f.facts || {}, m = F.m26 || []; let Y = Object.entries(F.years || {}).map(([y, n]) => [y, n]); while (Y.length && !Y[0][1]) Y.shift(); return { m, months: m.filter(Boolean).length, Y: Y.slice(-5), who: F.partner?.who || [] }; };
  const styles = (f) => { const { months, Y } = counts(f); return ['clock', ...(months || Y.length > 1 ? ['stats'] : []), ...(months > 1 ? ['peak'] : [])]; };
  const left = (x, t, a, y, font, col, max) => text(x, t, a, y, font, col, max, { left: true });
  const round = (x, im, q, a, b, r, ring) => { x.save(); x.shadowColor = 'rgba(5,8,40,.45)'; x.shadowBlur = 24; x.shadowOffsetY = 8; x.fillStyle = ring; x.beginPath(); x.arc(a, b, r + 5, 0, 7); x.fill(); x.restore(); x.save(); x.beginPath(); x.arc(a, b, r, 0, 7); x.clip(); cover(x, im, q, a - r, b - r, r * 2, r * 2); x.restore(); };
  const bar = (x, a, b, w, h, col, side) => { const r = Math.min(10, w / 2, h / 2); x.fillStyle = col; x.beginPath(); x.roundRect(a, b, w, h, side ? [0, r, r, 0] : [r, r, 0, 0]); x.fill(); };

  // G: the same page for the whole family
  async function stats(f, tone, G) {
    const x = await sheet(), C = TONES[tone], { L } = said(f), big = G ? [G.frames, 'เฟรมที่มีครอบครัวเรา'] : said(f).big, { Y, who } = counts(f), m = G ? G.m26 : counts(f).m, months = m.filter(Boolean).length, K = Data.clock(f), aw = G ? { t: `${f.name} อยู่อันดับ ${f.dump.rank} ของบ้าน` } : Data.awards(f)[0], M = 90, B = 900;
    const main = months ? m.map((n, i) => [Data.MON[i], n]) : Y, top = Math.max(...main.map((q) => q[1])), bi = main.findIndex((q) => q[1] === top), pic = months && K.months[bi].pic;
    const [bank, face, ...ims] = await Promise.all([load('assets/sky/bank.webp'), load(pic && (pic.crop || pic.src)), ...who.map((w) => load(w.pic && (w.pic.crop || w.pic.src)))]);
    paint(x, C, bank);
    const years = G ? G.top.map((p) => [p.me ? f.name : p.name, p.n, p.me]) : months && Y.length > 1 ? Y : [], lists = years.length || who.length, rest = lists ? [] : L.filter((r) => String(r[0])[0] !== '#' || !f.dump?.rank), rows = Math.max(years.length, who.length), grow = lists ? 0 : rest.length ? 230 : 330, drop = aw ? 0 : 40;
    left(x, "Banno's Diary 2026 Wrapped", M, 190 + drop, `600 34px ${E}`, C.num, B); left(x, G ? 'ครอบครัวของเรา' : f.name, M, 310 + drop, `600 96px ${T}`, C.ink, B);
    // the number, by its ink on the left edge
    const t = String(big[0]), sz = t.length > 3 ? 230 : 330, by = 610 + drop; x.font = `600 ${sz}px ${E}`; const q = x.measureText(t); x.fillStyle = C.num; x.fillText(t, M + q.actualBoundingBoxLeft, by);
    const nx = M + q.actualBoundingBoxLeft + q.actualBoundingBoxRight + 44, D = f.dump, rk = D?.slots > 0 && D.rank, two = rk && (G || D.all_rank) ? 48 : 0; left(x, big[1], nx, by - (rk ? 122 + two : 6), `600 44px ${T}`, C.num, 990 - nx);
    if (rk) { const s = G ? [`${G.people} คนในบ้าน`, `จากทั้งหมด ${D.total_slots} เฟรมในปี 2026`, G.most > 2 && `รวมกันเยอะสุด ${G.most} คนในเฟรมเดียว`] : [`อันดับ ${rk}`, Data.group(f), two && `นับรวมทุกคน อันดับ ${D.all_rank} จาก ${D.all_people}`]; left(x, s[0], nx, by - 50 - two, `600 56px ${T}`, C.ink, 990 - nx); left(x, s[1], nx, by - 2 - two, `500 32px ${T}`, C.soft, 990 - nx); if (s[2]) left(x, s[2], nx, by - 2, `500 32px ${T}`, C.soft, 990 - nx); }
    // frames by month (or by year): one colour, the best one lit
    const base = 1130 + grow + drop, tall = 250 + grow, step = B / main.length, bw = Math.min(months ? 46 : 84, step * .62), hl = months ? 'เฟรมในแต่ละเดือน' : 'เฟรมในแต่ละปี', hf = `600 32px ${T}`; x.font = hf;
    left(x, hl, face && bi < main.length / 2 ? M + B - x.measureText(hl).width : M, 712 + drop, hf, C.soft, 420); // on the side the tall one is not
    main.forEach(([l, n], i) => { const cx = M + step * (i + .5), h = tall * n / top, hi = i === bi; if (n) bar(x, cx - bw / 2, base - h, bw, h, hi ? C.hi : C.bar); else { x.fillStyle = C.line; x.beginPath(); x.arc(cx, base - 5, 5, 0, 7); x.fill(); }
      if (n) mid(x, String(n), cx, base - h - 26, `600 ${hi ? 40 : 28}px ${T}`, hi ? C.num : C.soft); mid(x, l, cx, base + 32, `${hi ? 600 : 500} 25px ${T}`, hi ? C.num : C.soft, step - 6); if (hi && face) round(x, face, pic, cx, base - h - 112, 52, C.hi); });
    x.fillStyle = C.line; x.fillRect(M, base, B, 2);
    // two short lists: the years, and who was there
    const y0 = base + 128, pair = years.length && who.length, w = pair ? 410 : B, list = (a, name, R) => { left(x, name, a, y0, `600 32px ${T}`, C.soft, w); const mx = Math.max(...R.map((r) => r.n)); R.forEach((r, i) => { const y = y0 + 62 + i * (R.length > 4 ? 58 : 74); let s = a; if (r.im) { round(x, r.im, r.q, a + 28, y, 26, '#fffdf8'); s += 72; } left(x, r.l, s, y + 11, `600 32px ${T}`, C.ink, r.im ? 138 : 118); const bx = s + (r.im ? 152 : 130), room = a + w - 56 - bx, len = Math.max(r.n ? 8 : 0, room * r.n / mx); if (len) bar(x, bx, y - 11, len, 22, r.hi ? C.hi : C.bar, true); left(x, String(r.n), bx + len + 14, y + 11, `600 32px ${T}`, r.hi ? C.num : C.ink, 60); }); };
    if (years.length) list(M, G ? 'ใครอยู่ในเฟรมบ่อยสุด' : 'เฟรมในแต่ละปี', years.map(([l, n, me]) => ({ l, n, hi: me || l === '2026' })));
    const a2 = years.length ? 580 : M; if (who.length) list(a2, G ? `อยู่เฟรมเดียวกับ${f.name}` : 'ออกเฟรมด้วยกันบ่อยสุด', who.map((p, i) => ({ l: p.name, n: p.n, im: ims[i], q: p.pic, hi: false })));
    rest.forEach(([v, l], i) => { const w = B / rest.length, a = M + i * w; left(x, v, a, y0 + 20, `600 58px ${T}`, C.num, w - 30); left(x, l, a, y0 + 68, `500 30px ${T}`, C.soft, w - 30); });
    if (aw) { const y = 1668; star(x, M + 26, y - 12, 30); left(x, aw.t, M + 70, y, `600 38px ${T}`, C.ink, 820); }
    return x.canvas.toDataURL('image/jpeg', .93);
  }

  async function peak(f, tone) {
    const x = await sheet(), C = TONES[tone], { big, L } = said(f), { m } = counts(f), K = Data.clock(f), top = Math.max(...m), bi = m.indexOf(top), pic = K.months[bi].pic, aw = Data.awards(f)[0], light = tone === 'dawn';
    const [moon, bank, face] = await Promise.all([load('assets/sky/moon.webp'), load('assets/sky/bank.webp'), load(pic && (pic.crop || pic.src))]); paint(x, C, bank);
    const base = 1290, tall = 480, X = (i) => 78 + i * 84, P = [[-60, 0], ...m.map((n, i) => [X(i), n / top]), [1140, 0]];
    // a smooth line that passes through every month and never goes over or under it
    const d = P.slice(1).map((p, i) => (p[1] - P[i][1]) / (p[0] - P[i][0])), g = P.map((_, i) => (!i || i === P.length - 1 || d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]))), ridge = (k) => { x.moveTo(P[0][0], base); for (let i = 1; i < P.length; i++) { const [a, u] = P[i - 1], [b, v] = P[i], h = (b - a) / 3, Y = (n) => base - n * tall * k; x.bezierCurveTo(a + h, Y(u + g[i - 1] * h), b - h, Y(v - g[i] * h), b, Y(v)); } };
    const px = X(bi), py = base - tall, mx = Math.max(200, Math.min(880, px)), my = py + 20;
    const h = x.createRadialGradient(mx, my, 100, mx, my, 420); h.addColorStop(0, C.glow); h.addColorStop(.4, C.glow.replace(/[\d.]+\)$/, '.18)')); h.addColorStop(1, C.glow.replace(/[\d.]+\)$/, '0)')); x.fillStyle = h; x.fillRect(0, my - 430, W, 860); if (moon) x.drawImage(moon, mx - 170, my - 170, 340, 340);
    const ink = light ? ['#b3a6ec', '#5b4fae'] : tone === 'gold' ? ['#e2b43c', '#5a3f08'] : tone === 'dusk' ? ['#b06cc0', '#3a1f70'] : ['#5f6ee0', '#141f68'], v = x.createLinearGradient(0, py, 0, base); v.addColorStop(0, ink[0]); v.addColorStop(1, ink[1]);
    x.fillStyle = v; x.beginPath(); ridge(1); x.lineTo(1140, base); x.closePath(); x.fill(); x.save(); x.clip(); x.strokeStyle = 'rgba(255,255,255,.13)'; x.lineWidth = 2; for (let k = .85; k > .1; k -= .15) { x.beginPath(); ridge(k); x.stroke(); } x.restore();
    x.strokeStyle = light ? '#fff' : CREAM; x.lineWidth = 5; x.beginPath(); ridge(1); x.stroke(); const foot = x.createLinearGradient(0, base + 56, 0, base + 150); foot.addColorStop(0, ink[1]); foot.addColorStop(1, ink[1] + '00'); x.fillStyle = foot; x.fillRect(0, base - 1, W, 152);
    m.forEach((n, i) => { const best = i === bi, y = base - tall * n / top; if (n && !best) { x.fillStyle = light ? '#fff' : CREAM; x.beginPath(); x.arc(X(i), y, 9, 0, 7); x.fill(); const lo = m[i - 1] || 0, hi = m[i + 1] || 0, side = hi > n && lo <= n ? -1 : lo > n && hi <= n ? 1 : 0; x.save(); x.shadowColor = light ? '#fff' : '#0b1446'; x.shadowBlur = 12; for (let k = 0; k < 3; k++) mid(x, String(n), X(i) + side * 30, y - (side ? 18 : 32), `600 30px ${T}`, C.ink); x.restore(); } mid(x, Data.MON[i], X(i), base + 34, `${best ? 600 : 500} 25px ${T}`, best ? GOLD : '#e6e6ff', 80); });
    if (face) round(x, face, pic, px, py, 74, GOLD); else star(x, px, py, 44);
    const tag = `${top} เฟรม`; x.fillStyle = GOLD; x.beginPath(); x.roundRect(px - 68, py + 54, 136, 50, 25); x.fill(); mid(x, tag, px, py + 79, `600 30px ${T}`, '#1c1f63', 116);
    // the words above, the numbers below the mountain
    mid(x, "Banno's Diary 2026 Wrapped", 540, 172, `600 36px ${E}`, C.num); text(x, f.name, 540, 326, `600 100px ${T}`, C.ink, 900, light ? {} : { glow: 'rgba(255,216,115,.45)' });
    mid(x, String(big[0]), 540, 468, `600 ${String(big[0]).length > 3 ? 150 : 210}px ${E}`, C.num, 800); mid(x, big[1], 540, 606, `600 38px ${T}`, C.soft);
    if (L.length) { const w = 960 / L.length; L.forEach(([a, l], i) => { const c = 60 + w * (i + .5); text(x, a, c, 1494, `600 62px ${T}`, C.num, w - 44); text(x, l, c, 1544, `500 28px ${T}`, C.soft, w - 32); if (i) { x.fillStyle = C.line; x.fillRect(60 + w * i - 1, 1446, 2, 100); } }); }
    if (aw) { x.font = `600 38px ${T}`; const tx = Math.min(800, x.measureText(aw.t).width), l = 540 - (tx + 70) / 2, y = L.length ? 1660 : 1500; star(x, l + 26, y - 12, 30); left(x, aw.t, l + 70, y, `600 38px ${T}`, C.ink, 800); }
    return x.canvas.toDataURL('image/jpeg', .93);
  }
  const sum = (f, tone, style) => ({ stats, peak }[styles(f).includes(style) ? style : ''] || clock)(f, TONES[tone] ? tone : 'night');

  async function dump(f, pg) {
    const x = await sheet(), L = Data.page(f, pg), n = L.length, ims = await Promise.all(L.map((q) => load(q.src)));
    const title = `เฟรมที่มี ${f.name} อยู่ด้วย${f.cells.length >= 48 ? ` ${pg + 1}/2` : ''}`, span = Data.span(L);
    if (n >= 6) { const { cols: c, list } = Data.fill(f, pg, W, H, 1.001), w = W / c, h = w * 256 / 216, all = await Promise.all(list.map((o) => load(o.q.src))); list.forEach((o, i) => cover(x, all[i], { x: .5, y: .5 }, Math.floor(o.c * w), Math.floor(o.r * h), Math.ceil(w * o.s), Math.ceil(h))); }
    else { await sky(x, 0, 0); const P = { 1: [[540, 860, 800, -2]], 2: [[360, 590, 570, -4], [720, 1160, 570, 3]], 3: [[310, 520, 480, -4], [770, 640, 480, 3], [470, 1250, 500, -1]], 4: [[295, 490, 460, -3], [785, 560, 460, 3], [295, 1160, 460, 2], [785, 1230, 460, -3]], 5: [[285, 420, 400, -3], [795, 460, 400, 3], [540, 885, 400, 1], [285, 1310, 400, 3], [795, 1350, 400, -3]] }[n]; P.forEach(([cx, cy, w, a], i) => { x.save(); x.translate(cx, cy); x.rotate(a * Math.PI / 180); print(x, ims[i], L[i], w, w * 256 / 216, 16, 44); x.restore(); }); }
    const g = x.createLinearGradient(0, H - 330, 0, H); g.addColorStop(0, 'rgba(6,11,44,0)'); g.addColorStop(.55, 'rgba(6,11,44,.72)'); g.addColorStop(1, 'rgba(6,11,44,.94)'); x.fillStyle = g; x.fillRect(0, H - 330, W, 330); text(x, title, 540, H - 122, `600 48px ${T}`, '#fff', 960); text(x, `${span}, Banno's Diary 2026`, 540, H - 62, `500 32px ${T}`, GOLD, 960); return x.canvas.toDataURL('image/jpeg', .92);
  }
  return { sum, clan: (f) => stats(f, 'dusk', f.clan), dump, TONES, styles };
})();
