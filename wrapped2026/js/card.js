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

  // One idea on one page: the year as a clock round the moon, every month a picture of that month. Three numbers, one award, and air.
  const TONES = {
    // Banno's own colours: the mint of the cloud, the pale yellow of the hat, the dark green of the scarf
    mint: { pale: true, plate: ['rgba(236,250,243,.95)', 'rgba(255,248,214,.95)'], bg: ['#79cdc0', '#b4e5d3', '#eef4cb', '#ffe8a3'], ridge: ['#a5e2d1', '#2c7a70'], ink: '#123f3d', soft: '#2b5f59', num: '#123f3d', line: 'rgba(24,84,78,.42)', glow: 'rgba(255,255,240,.9)', cloud: .3, moon: '#7cc9b6', bar: '#47a898', hi: '#17524c' },
    night: { plate: ['rgba(20,32,110,.93)', 'rgba(38,50,150,.93)'], bg: ['#050a28', '#101c62', '#2f3a9c', '#7a72c4'], ink: '#fff', soft: '#d5dbff', num: CREAM, line: 'rgba(255,226,150,.5)', glow: 'rgba(255,238,200,.5)', cloud: .5, bar: '#7f8cf0', hi: GOLD },
    dusk: { plate: ['rgba(62,32,118,.93)', 'rgba(112,58,142,.93)'], bg: ['#1a1146', '#48277f', '#9a4f9c', '#f0a093'], ink: '#fff', soft: '#ffe3ee', num: '#fff0c4', line: 'rgba(255,232,190,.6)', glow: 'rgba(255,214,200,.55)', cloud: .4, bar: '#c58be0', hi: GOLD },
    gold: { plate: ['rgba(66,46,6,.94)', 'rgba(118,84,14,.94)'], bg: ['#160f02', '#4a3506', '#a27512', '#f0cf6a'], ink: '#fff', soft: '#fff0c2', num: '#ffe79a', line: 'rgba(255,226,130,.6)', glow: 'rgba(255,222,120,.55)', cloud: .4, bar: '#c9992b', hi: '#fff3cf' },
    dawn: { pale: true, plate: ['rgba(232,228,255,.94)', 'rgba(250,232,246,.94)'], bg: ['#93a4ee', '#cdb8f0', '#f9cfe0', '#ffe9cb'], ink: '#2a2162', soft: '#4b4183', num: '#2a2162', line: 'rgba(74,58,140,.45)', glow: 'rgba(255,255,255,.85)', cloud: .85, bar: '#8a7fd6', hi: '#2a2162' },
  };
  // the ink of the letters, not their line box, sits in the middle
  const mid = (x, t, cx, cy, font, col, max = 960) => { x.font = font; x.textAlign = 'left'; const m = x.measureText(t), w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, k = Math.min(1, max / w); x.save(); x.translate(cx, cy); x.scale(k, k); x.fillStyle = col; x.fillText(t, m.actualBoundingBoxLeft - w / 2, m.actualBoundingBoxAscent - h / 2); x.restore(); return h * k; };

  // what the moon says, then at most three numbers; nothing is told twice
  function said(f) {
    const D = f.dump?.slots > 0 ? f.dump : null, F = f.facts || {}, pal = F.partner?.who?.[0], fy = f.friendship_years, old = Data.past(f), L = [], add = (ok, v, l) => ok && L.length < 3 && L.push([v, l]);
    const big = D ? [D.slots, 'เฟรมในปี 2026'] : old ? [old, 'เฟรมที่ผ่านมา'] : fy >= 1 ? [fy, 'ปีที่รู้จักกัน'] : f.newbie ? [f.newbie.no, 'เพื่อนใหม่คนที่'] : f.camp ? [f.camp.name, 'ค่ายที่รู้จักกัน'] : [2026, 'บันทึกประจำปี'];
    if (f.me) { add(f.me.people, `${f.me.people} คน`, 'ที่อยู่ใน Dump ปีนี้'); add(f.me.fresh, `${f.me.fresh} คน`, 'เพื่อนใหม่ปี 2026'); add(f.me.cards, `${f.me.cards} คน`, 'ที่ได้รับการ์ด'); return { big, L }; }
    add(f.camp?.house, f.camp?.house, 'บ้านของคุณ'); add(f.camp && f.squad?.size > 1, `${f.squad?.size} คน`, `จาก ${f.camp?.name} ในม้วนฟิล์ม`);
    add(D?.rank, `#${D?.rank}`, D && Data.group(f)); add(f.family && D?.all_rank, `#${D?.all_rank}`, `รวมทุกคน ${D?.all_people} คน`); add(pal, pal?.name, `ออกเฟรมด้วยกัน ${pal?.n} ครั้ง`); add((D || old) && fy >= 1, `${fy} ปี`, 'ที่รู้จักกัน'); add(D && f.newbie, `คนที่ ${f.newbie?.no}`, 'เพื่อนใหม่ปี 2026'); add(f.met?.date, f.met && Data.day(f.met.date), 'วันแรกที่เจอปีนี้'); add(F.streak >= 2, `${F.streak} เดือน`, 'อยู่ใน Dump ติดกัน'); add(f.universes >= 2, `${f.universes}`, 'จักรวาลที่เจอกัน'); add(f.card?.collector_number, `#${f.card?.collector_number}`, 'ผู้สะสมการ์ด');
    return { big, L };
  }
  function paint(x, C, bank) {
    const g = x.createLinearGradient(0, 0, 0, H); C.bg.forEach((c, i) => g.addColorStop([0, .4, .74, 1][i], c)); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { const y = i * 211 % 1500; x.globalAlpha = (.2 + (i * 37 % 60) / 100) * (1 - y / 1700); x.fillStyle = '#fff'; x.beginPath(); x.arc(i * 397 % W, y, .9 + i % 3 * .7, 0, 7); x.fill(); } x.globalAlpha = 1;
    if (bank) { x.globalAlpha = C.cloud; x.drawImage(bank, -160, 1650, 1400, 1400 * bank.height / bank.width); x.globalAlpha = 1; }
    if (!C.pale) { const d = x.createLinearGradient(0, 1240, 0, 1700); d.addColorStop(0, C.bg[0] + '00'); d.addColorStop(1, C.bg[0] + 'b8'); x.fillStyle = d; x.fillRect(0, 1240, W, H - 1240); }
  }
  // Banno in the picture, in front of a soft light: always behind the clock, the bars or the mountain, never under words
  const tint = (x, C, a, b, r) => { if (!C.moon) return; x.save(); x.globalCompositeOperation = 'color'; x.fillStyle = C.moon; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); x.restore(); };
  const fade = (c, a) => c.replace(/[\d.]+\)$/, a + ')');
  const banno = async (x, C, cx, cy, w, pose) => { if (Rig.calm) pose = { ...pose, e: 'e1', m: 'm1' }; const g = x.createRadialGradient(cx, cy, w * .1, cx, cy, w * .66); g.addColorStop(0, C.glow); g.addColorStop(1, fade(C.glow, 0)); x.fillStyle = g; x.fillRect(cx - w, cy - w, w * 2, w * 2); if (C !== TONES.gold) return Rig.paint(x, cx, cy, w, pose);
    const im = await load('assets/gold-banno.webp'), k = w * 1.06; if (!im) return Rig.paint(x, cx, cy, w, pose); // the gold card has the gold Banno on it
    x.save(); x.translate(cx, cy); x.rotate((pose.rot || 0) * Math.PI / 180); x.shadowColor = 'rgba(255,214,90,.75)'; x.shadowBlur = 46; x.drawImage(im, -k * .53, -k * .55, k, k * im.height / im.width); x.restore(); };
  // the room that is left holds pictures of the year: first the ones not already on the page
  const extra = async (f, K, n) => { const used = new Set(K.months.map((m) => m.pic?.src)), all = [...f.pics, ...f.cells].filter((p, i, A) => p?.src && A.findIndex((q) => q.src === p.src) === i), now = all.filter((p) => !p.wide && (f.old || !p.ym || p.ym.startsWith('2026'))), fresh = now.filter((p) => !used.has(p.src)), L = [...fresh, ...now.filter((p) => used.has(p.src))].slice(0, n + 5), got = [];
    // two shots of the same moment look like one picture printed twice, so only one of them is used
    const look = (im) => { const c = document.createElement('canvas'), y = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = 8; y.drawImage(im, 0, 0, 8, 8); return y.getImageData(0, 0, 8, 8).data; }, far = (a, b) => a.reduce((t, v, i) => t + Math.abs(v - b[i]), 0) / a.length;
    for (const o of await Promise.all(L.map(async (q) => ({ q, im: await load(q.src) })))) { if (!o.im || got.length === n) continue; o.k = look(o.im); if (got.every((g) => far(g.k, o.k) > 14)) got.push(o); } return got; };
  const pin = (x, o, cx, cy, w, deg) => { if (!o) return; x.save(); x.translate(cx, cy); x.rotate(deg * Math.PI / 180); print(x, o.im, { x: .5, y: .5 }, w, w * 256 / 216, 10, 30); x.restore(); };
  // the gold card wears a gold frame
  const frame = (x, C) => { if (C !== TONES.gold) return; const g = x.createLinearGradient(0, 0, W, H); [[0, '#fff3c0'], [.25, '#d9a520'], [.5, '#fff0b0'], [.75, '#c48f16'], [1, '#ffe9a0']].forEach(([a, c]) => g.addColorStop(a, c)); x.strokeStyle = g; x.lineWidth = 12; x.beginPath(); x.roundRect(24, 24, W - 48, H - 48, 40); x.stroke(); x.lineWidth = 2; x.beginPath(); x.roundRect(42, 42, W - 84, H - 84, 28); x.stroke(); for (const [a, b] of [[34, 34], [W - 34, 34], [34, H - 34], [W - 34, H - 34]]) star(x, a, b, 30); };
  const fit = (x, t, max, size, least = 40, face = T) => { let s = size; do { x.font = `600 ${s}px ${face}`; s -= 4; } while (x.measureText(t).width > max && s > least); return x.font; };
  // a New Year's card: the greeting stands at the foot of every summary
  function greeting(x, C, f, k) {
    const mem = f.mode === 'memorial', big = mem ? 'In Loving Memory' : 'Happy New Year 2027', wish = mem ? 'ด้วยรักและระลึกถึงเสมอ' : Data.wish(f, k);
    text(x, big, 540, 1748, fit(x, big, 900, 74, 40, E), C.num, 900, C.pale ? {} : { glow: C.glow });
    text(x, wish, 540, 1804, `500 36px ${T}`, C.ink, 920); const n = f.me ? 'from Banno' : 'from Glory'; x.font = `600 32px ${E}`; const w = x.measureText(n).width / 2; text(x, n, 540, 1854, `600 32px ${E}`, C.num, 400);
    for (const d of [-1, 1]) { x.fillStyle = C.line; x.fillRect(540 + d * (w + 100) - 60, 1843, 120, 2); star(x, 540 + d * (w + 26), 1844, 11); }
  }
  const award = (x, C, aw, y) => { if (!aw) return; x.font = `600 38px ${T}`; const tx = Math.min(800, x.measureText(aw.t).width), l = 540 - (tx + 70) / 2; star(x, l + 26, y - 12, 30); left(x, aw.t, l + 70, y, `600 38px ${T}`, C.ink, 800); };
  // up to three numbers in a row
  const row = (x, C, L, y, v = 58) => { const w = 960 / L.length; L.forEach(([a, l], i) => { const c = 60 + w * (i + .5); text(x, a, c, y, `600 ${v}px ${T}`, C.num, w - 40); text(x, l, c, y + 46, `500 27px ${T}`, C.soft, w - 28); if (i) { x.fillStyle = C.line; x.fillRect(60 + w * i - 1, y - 44, 2, 92); } }); };
  // the three numbers, and what the story counted on the way, told once
  const more = (f, L, n) => { const has = new Set(L.map((q) => String(q[0]))); return [...L, ...Story.facts(f).filter(([v, l]) => !has.has(String(v)) && !/เยอะสุด \d/.test(l) && !(/ไม่ขาด/.test(l) && L.some((q) => /ติดกัน/.test(q[1]))))].slice(0, n); };

  async function clock(f, tone) {
    const x = await sheet(), C = TONES[tone] || TONES.night, { big, L } = said(f), K = Data.clock(f), aw = Data.awards(f)[0], light = !!C.pale, story = Data.story(f);
    const [moon, bank, ...ims] = await Promise.all([load('assets/sky/moon.webp'), load('assets/sky/bank.webp'), ...K.months.map((m) => load(m.pic && (m.pic.crop || m.pic.src)))]);
    paint(x, C, bank); const drop = (L.length ? 0 : 70) + (aw ? 0 : 40), cy = 884 + drop, R = 312, at = (i, r) => { const a = (i + 1) * Math.PI / 6 - Math.PI / 2; return [540 + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    mid(x, "Banno's Diary 2026 Wrapped", 540, 104, `600 36px ${E}`, C.num);
    // Banno looks over the top of the clock; the clock is a plate of glass in front
    { const E3 = await extra(f, K, 2); if (E3.length > 1) { pin(x, E3[0], 184, 372 + drop, 160, -9); pin(x, E3[1], 896, 388 + drop, 160, 8); } }
    await banno(x, C, 540, 494 + drop, 660, { e: 'e2', m: 'm2', head: -4, arm: 18 });
    x.save(); x.shadowColor = 'rgba(5,8,40,.4)'; x.shadowBlur = 40; const pl = x.createLinearGradient(0, cy - R, 0, cy + R); pl.addColorStop(0, C.plate[0]); pl.addColorStop(1, C.plate[1]); x.fillStyle = pl; x.beginPath(); x.arc(540, cy, R, 0, 7); x.fill(); x.restore(); x.strokeStyle = C.num; x.lineWidth = 3; x.beginPath(); x.arc(540, cy, R, 0, 7); x.stroke();
    if (moon) x.drawImage(moon, 540 - 176, cy - 176, 352, 352); tint(x, C, 540, cy, 178); x.strokeStyle = C.moon ? C.line : 'rgba(60,69,144,.55)'; x.lineWidth = 1.6; x.beginPath(); for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30, r = i % 5 ? 158 : 150; x.moveTo(540 + Math.cos(a) * 165, cy + Math.sin(a) * 165); x.lineTo(540 + Math.cos(a) * r, cy + Math.sin(a) * r); } x.stroke();
    mid(x, String(big[0]), 540, cy - 18, `600 ${String(big[0]).length > 3 ? 104 : 148}px ${E}`, C.moon ? C.num : '#252a6c', 260); mid(x, big[1], 540, cy + 80, `600 29px ${T}`, C.moon ? C.soft : '#3a3f86', 250);
    K.months.forEach((m, i) => { const [a, b] = at(i, R), im = ims[i], best = m.n && m.n === K.top;
      if (im) round(x, im, m.pic, a, b, m.n ? 48 + 24 * Math.sqrt(m.n / K.top) : 64, best ? GOLD : '#fffdf8'); else if (m.n) star(x, a, b, 24 + 16 * m.n / K.top); else { x.fillStyle = light ? '#fff' : CREAM; x.beginPath(); x.arc(a, b, 8, 0, 7); x.fill(); }
      if (!K.mixed) { const [p, q] = at(i, 209); mid(x, Data.MON[i], p, q, `${best ? 600 : 500} 25px ${T}`, best ? C.num : C.soft, 90); } });
    // the words, clear of everything
    text(x, f.name, 540, 1366 + drop, fit(x, f.name, 900, 104), C.ink, 900, light ? {} : { glow: 'rgba(255,216,115,.45)' }); if (story) { x.font = `500 35px ${T}`; text(x, story, 540, 1440 + drop, `500 ${x.measureText(story).width > 960 ? 30 : 35}px ${T}`, C.soft, 960); }
    if (L.length) row(x, C, L, 1536 + drop); award(x, C, aw, 1650); greeting(x, C, f, 0); frame(x, C);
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
    const x = await sheet(), C = TONES[tone], { L } = said(f), big = G ? [G.frames, 'เฟรมที่มีครอบครัวเรา'] : said(f).big, { Y, who: all } = counts(f), who = G ? f.facts?.kin || [] : all, m = G ? G.m26 : counts(f).m, months = m.filter(Boolean).length, K = Data.clock(f), aw = G ? { t: `${f.name} อยู่อันดับ ${f.dump.rank} ของบ้าน` } : Data.awards(f)[0], M = 90, B = 900;
    const main = months ? m.map((n, i) => [Data.MON[i], n]) : Y, top = Math.max(...main.map((q) => q[1])), bi = main.findIndex((q) => q[1] === top), pics = main.map((_, i) => (months && K.months[i].pic) || null);
    const [bank, faces, ims] = await Promise.all([load('assets/sky/bank.webp'), Promise.all(pics.map((p) => load(p && (p.crop || p.src)))), Promise.all(who.map((w) => load(w.pic && (w.pic.crop || w.pic.src))))]);
    paint(x, C, bank);
    left(x, "Banno's Diary 2026 Wrapped", M, 118, `600 34px ${E}`, C.num, B); { const nm = G ? 'ครอบครัวของเรา' : f.name; left(x, nm, M, 230, fit(x, nm, B, 96), C.ink, B); }
    // the number, by its ink on the left edge
    const t = String(big[0]), by = 510; x.font = `600 ${t.length > 3 ? 220 : 310}px ${E}`; const q = x.measureText(t); x.fillStyle = C.num; x.fillText(t, M + q.actualBoundingBoxLeft, by);
    const nx = M + q.actualBoundingBoxLeft + q.actualBoundingBoxRight + 44, D = f.dump, rk = D?.slots > 0 && D.rank, two = rk && (G || D.all_rank) ? 48 : 0; left(x, big[1], nx, by - (rk ? 122 + two : 6), `600 44px ${T}`, C.num, 990 - nx);
    if (rk) { const s = G ? [`${G.people} คนในบ้าน`, `จากทั้งหมด ${D.total_slots} เฟรมในปี 2026`, G.most > 2 && `รวมกันเยอะสุด ${G.most} คนในเฟรมเดียว`] : [`อันดับ ${rk}`, Data.group(f), two && `นับรวมทุกคน อันดับ ${D.all_rank} จาก ${D.all_people}`]; left(x, s[0], nx, by - 50 - two, `600 56px ${T}`, C.ink, 990 - nx); left(x, s[1], nx, by - 2 - two, `500 32px ${T}`, C.soft, 990 - nx); if (s[2]) left(x, s[2], nx, by - 2, `500 32px ${T}`, C.soft, 990 - nx); }
    if (!G) { x.font = `600 96px ${T}`; if (x.measureText(f.name).width < 440) { const E3 = await extra(f, K, 2); if (E3.length > 1) { pin(x, E3[0], 764, 184, 116, -7); pin(x, E3[1], 900, 190, 116, 6); } } }
    // the bars, a picture on each; Banno sits behind them where they are lowest
    const years = G ? G.top.map((p) => [p.me ? f.name : p.name, p.n, p.me]) : months && Y.length > 1 ? Y : [], lists = years.length || who.length, base = 1130, tall = 330, step = B / main.length, bw = Math.min(months ? 46 : 84, step * .62), rad = (i) => (i === bi ? 52 : 34), roof = (i) => (main[i][1] ? tall * main[i][1] / top + (faces[i] ? rad(i) * 2 + 16 : 0) + 46 : 0), X = (i) => M + step * (i + .5);
    { let best = null; for (let c = 240; c <= 850; c += 20) { const over = Math.max(0, ...main.map((_, i) => (Math.abs(X(i) - c) < 150 ? roof(i) : 0))), w = Math.max(270, Math.min(560, (base - over - 560) / .64)); if (!best || w - over * .5 > best.k) best = { c, w, over, k: w - over * .5 }; }
      const cy = Math.max(565 + best.w * .53, Math.min(base - best.w * .43, base - best.over - best.w * .1)); x.save(); x.beginPath(); x.rect(0, 0, W, base); x.clip(); await banno(x, C, best.c, cy, best.w, { e: 'stars', m: 'm5', head: 4, arm: 20 }); x.restore(); }
    main.forEach(([l, n], i) => { const cx = X(i), h = tall * n / top, hi = i === bi, rr = rad(i); if (n) { x.save(); x.shadowColor = 'rgba(5,8,40,.35)'; x.shadowBlur = 14; bar(x, cx - bw / 2, base - h, bw, h, hi ? C.hi : C.bar); x.restore(); if (h <= 54) { x.fillStyle = '#fffdf8'; x.beginPath(); x.roundRect(cx - 21, base - h - 37, 42, 32, 16); x.fill(); } mid(x, String(n), cx, h > 54 ? base - h + 28 : base - h - 21, `600 ${hi ? 36 : 28}px ${T}`, h > 54 ? (hi ? (C.pale ? '#fff' : '#20184a') : '#fff') : '#1c1f63'); } else { x.fillStyle = C.line; x.beginPath(); x.arc(cx, base - 6, 5, 0, 7); x.fill(); }
      mid(x, l, cx, base + 32, `${hi ? 600 : 500} 25px ${T}`, hi ? C.num : C.soft, step - 6); if (n && faces[i]) round(x, faces[i], pics[i], cx, base - h - rr - (h > 54 ? 14 : 46), rr, hi ? C.hi : '#fffdf8'); });
    x.fillStyle = C.line; x.fillRect(M, base, B, 2);
    // two short lists: the years, and who was there
    const y0 = base + 116, pair = years.length && who.length, w = pair ? 410 : B, list = (a, name, R) => { left(x, name, a, y0, `600 32px ${T}`, C.soft, w); const mx = Math.max(...R.map((r) => r.n)); R.forEach((r, i) => { const y = y0 + 58 + i * (R.length > 4 ? 56 : 72); let s = a; if (r.im) { round(x, r.im, r.q, a + 28, y, 26, '#fffdf8'); s += 72; } left(x, r.l, s, y + 11, `600 32px ${T}`, C.ink, r.im ? 138 : 118); const bx = s + (r.im ? 152 : 130), room = a + w - 56 - bx, len = Math.max(r.n ? 8 : 0, room * r.n / mx); if (len) bar(x, bx, y - 11, len, 22, r.hi ? C.hi : C.bar, true); left(x, String(r.n), bx + len + 14, y + 11, `600 32px ${T}`, r.hi ? C.num : C.ink, 60); }); };
    if (years.length) list(M, G ? 'ใครอยู่ในเฟรมบ่อยสุด' : 'เฟรมในแต่ละปี', years.map(([l, n, me]) => ({ l, n, hi: me || l === '2026' })));
    if (who.length) list(years.length ? 580 : M, G ? `คนในบ้านที่อยู่กับ${f.name}` : 'ออกเฟรมด้วยกันบ่อยสุด', who.map((p, i) => ({ l: p.name, n: p.n, im: ims[i], q: p.pic, hi: false })));
    if (!lists) { const F = more(f, L.filter((r) => String(r[0])[0] !== '#' || !f.dump?.rank), 6); for (let i = 0; i < F.length; i += 3) row(x, C, F.slice(i, i + 3), y0 + 40 + i / 3 * 150); }
    award(x, C, aw, 1642); greeting(x, C, f, 1); frame(x, C); return x.canvas.toDataURL('image/jpeg', .93);
  }

  async function peak(f, tone) {
    const x = await sheet(), C = TONES[tone], { big, L } = said(f), { m } = counts(f), K = Data.clock(f), top = Math.max(...m), bi = m.indexOf(top), aw = Data.awards(f)[0], light = !!C.pale, pics = K.months.map((q) => q.pic);
    const [moon, bank, ...faces] = await Promise.all([load('assets/sky/moon.webp'), load('assets/sky/bank.webp'), ...pics.map((p) => load(p && (p.crop || p.src)))]); paint(x, C, bank);
    const base = 1236, tall = 430, X = (i) => 78 + i * 84, P = [[-60, 0], ...m.map((n, i) => [X(i), n / top]), [1140, 0]];
    // a smooth line that passes through every month and never goes over or under it
    const d = P.slice(1).map((p, i) => (p[1] - P[i][1]) / (p[0] - P[i][0])), g = P.map((_, i) => (!i || i === P.length - 1 || d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]))), ridge = (k) => { x.moveTo(P[0][0], base); for (let i = 1; i < P.length; i++) { const [a, u] = P[i - 1], [b, v] = P[i], h = (b - a) / 3, Y = (n) => base - n * tall * k; x.bezierCurveTo(a + h, Y(u + g[i - 1] * h), b - h, Y(v - g[i] * h), b, Y(v)); } };
    const px = X(bi), py = base - tall, rightSide = bi < 6, bx = rightSide ? 790 : 280, bw = 680, h = x.createRadialGradient(px, py, 60, px, py, 330); h.addColorStop(0, C.glow); h.addColorStop(.4, fade(C.glow, .18)); h.addColorStop(1, fade(C.glow, 0)); x.fillStyle = h; x.fillRect(0, py - 330, W, 660); if (moon) x.drawImage(moon, px - 128, py - 128, 256, 256); tint(x, C, px, py, 130);
    // Banno rises from behind the lower side of the mountain, face clear of every picture
    const over = Math.max(0, ...m.map((n, i) => (n && Math.abs(X(i) - bx) < bw * .3 ? tall * n / top + 44 : 0))), ty = Math.max(130 + bw * .53, Math.min(base - bw * .36, base - over - bw * .13));
    { const E3 = await extra(f, K, 3), room = ty - bw * .5, w = Math.min(192, (room - 40) / 1.55), fx = (v) => (rightSide ? v : W - v); if (w > 130) [[618, .5, -8], [870, .52, 8], [744, .42, 1]].forEach(([a, b, d], i) => (E3.length > 2 || i < E3.length) && pin(x, E3[i], fx(a), Math.max(70 + w * .75, room * b + 20), w, rightSide ? d : -d)); }
    x.save(); x.beginPath(); x.rect(0, 0, W, base); x.clip(); await banno(x, C, bx, ty, bw, { e: 'e2', m: 'm2', head: rightSide ? -5 : 5, arm: 18, rot: rightSide ? -4 : 4 }); x.restore();
    const ink = C.ridge || (light ? ['#b3a6ec', '#5b4fae'] : tone === 'gold' ? ['#e2b43c', '#5a3f08'] : tone === 'dusk' ? ['#b06cc0', '#3a1f70'] : ['#5f6ee0', '#141f68']), v = x.createLinearGradient(0, py, 0, base); v.addColorStop(0, ink[0]); v.addColorStop(1, ink[1]);
    x.save(); x.shadowColor = 'rgba(5,8,40,.45)'; x.shadowBlur = 30; x.fillStyle = v; x.beginPath(); ridge(1); x.lineTo(1140, base); x.closePath(); x.fill(); x.restore(); x.save(); x.beginPath(); ridge(1); x.lineTo(1140, base); x.closePath(); x.clip(); x.strokeStyle = 'rgba(255,255,255,.13)'; x.lineWidth = 2; for (let k = .85; k > .1; k -= .15) { x.beginPath(); ridge(k); x.stroke(); } x.restore();
    x.fillStyle = ink[1]; x.fillRect(0, base - 1, W, 60); const foot = x.createLinearGradient(0, base + 58, 0, base + 120); foot.addColorStop(0, ink[1]); foot.addColorStop(1, ink[1] + '00'); x.fillStyle = foot; x.fillRect(0, base + 58, W, 64); x.strokeStyle = light ? '#fff' : CREAM; x.lineWidth = 5; x.beginPath(); ridge(1); x.stroke();
    // a picture on every month that has one, the count on a small tag
    [...m.keys()].filter((i) => m[i]).sort((a, b) => (a === bi) - (b === bi)).forEach((i) => { const best = i === bi, y = base - tall * m[i] / top, rr = best ? 78 : 37; if (faces[i]) round(x, faces[i], pics[i], X(i), y, rr, best ? GOLD : '#fffdf8'); else star(x, X(i), y, best ? 48 : 24); const tw = best ? 140 : 40, th = best ? 50 : 32, ty = y + (faces[i] ? rr : best ? 48 : 24) - (best ? 20 : 10); x.fillStyle = best ? GOLD : '#fffdf8'; x.beginPath(); x.roundRect(X(i) - tw / 2, ty, tw, th, th / 2); x.fill(); mid(x, best ? `${top} เฟรม` : String(m[i]), X(i), ty + th / 2, `600 ${best ? 30 : 24}px ${T}`, '#1c1f63', tw - 12); });
    m.forEach((n, i) => mid(x, Data.MON[i], X(i), base + 42, `${i === bi ? 600 : 500} 25px ${T}`, i === bi ? GOLD : '#e6e6ff', 80));
    // the words stand on the side Banno is not
    const say = (t, y, font, col, max) => { x.font = font; const w = Math.min(max, x.measureText(t).width); text(x, t, rightSide ? 80 : 1000 - w, y, font, col, max, { left: true }); }; say("Banno's Diary 2026", 118, `600 34px ${E}`, C.num, 440); say(f.name, 256, fit(x, f.name, 430, 112), C.ink, 430);
    { const t = String(big[0]); x.font = `600 ${t.length > 3 ? 150 : 230}px ${E}`; const q = x.measureText(t), w = q.actualBoundingBoxLeft + q.actualBoundingBoxRight; x.fillStyle = C.num; x.fillText(t, (rightSide ? 80 : 1000 - w) + q.actualBoundingBoxLeft, 490); } say(big[1], 556, `600 40px ${T}`, C.soft, 430);
    const F = more(f, L, 6); for (let i = 0; i < F.length; i += 3) row(x, C, F.slice(i, i + 3), (F.length > 3 ? 1406 : 1470) + i / 3 * 122, 48);
    award(x, C, aw, 1642); greeting(x, C, f, 2); frame(x, C); return x.canvas.toDataURL('image/jpeg', .93);
  }
  const sum = (f, tone, style) => ({ stats, peak }[styles(f).includes(style) ? style : ''] || clock)(f, TONES[tone] ? tone : 'mint');

  async function dump(f, pg) {
    const x = await sheet(), L = Data.page(f, pg), n = L.length, ims = await Promise.all(L.map((q) => load(q.src)));
    const title = `เฟรมที่มี ${f.name} อยู่ด้วย${f.cells.length >= 48 ? ` ${pg + 1}/2` : ''}`, span = Data.span(L);
    if (n >= 6) { const { cols: c, list } = Data.fill(f, pg, W, H, 1.001), w = W / c, h = w * 256 / 216, all = await Promise.all(list.map((o) => load(o.q.src))); list.forEach((o, i) => cover(x, all[i], { x: .5, y: .5 }, Math.floor(o.c * w), Math.floor(o.r * h), Math.ceil(w * o.s), Math.ceil(h))); }
    else { await sky(x, 0, 0); const P = { 1: [[540, 860, 800, -2]], 2: [[360, 590, 570, -4], [720, 1160, 570, 3]], 3: [[310, 520, 480, -4], [770, 640, 480, 3], [470, 1250, 500, -1]], 4: [[295, 490, 460, -3], [785, 560, 460, 3], [295, 1160, 460, 2], [785, 1230, 460, -3]], 5: [[285, 420, 400, -3], [795, 460, 400, 3], [540, 885, 400, 1], [285, 1310, 400, 3], [795, 1350, 400, -3]] }[n]; P.forEach(([cx, cy, w, a], i) => { x.save(); x.translate(cx, cy); x.rotate(a * Math.PI / 180); print(x, ims[i], L[i], w, w * 256 / 216, 16, 44); x.restore(); }); }
    const g = x.createLinearGradient(0, H - 330, 0, H); g.addColorStop(0, 'rgba(6,11,44,0)'); g.addColorStop(.55, 'rgba(6,11,44,.72)'); g.addColorStop(1, 'rgba(6,11,44,.94)'); x.fillStyle = g; x.fillRect(0, H - 330, W, 330); text(x, title, 540, H - 122, `600 48px ${T}`, '#fff', 960); text(x, `${span}, Banno's Diary 2026`, 540, H - 62, `500 32px ${T}`, GOLD, 960); return x.canvas.toDataURL('image/jpeg', .92);
  }
  return { sum, clan: (f) => stats(f, 'mint', f.clan), dump, TONES, styles };
})();
