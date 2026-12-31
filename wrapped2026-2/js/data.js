// Whose flight it is. The people's data is the first version's: ../wrapped2026/films, so one build feeds both.
const Data = (() => {
  const ROOT = '../wrapped2026/films/', esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MON = 'ม.ค. ก.พ. มี.ค. เม.ย. พ.ค. มิ.ย. ก.ค. ส.ค. ก.ย. ต.ค. พ.ย. ธ.ค.'.split(' '), EN = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const day = (s) => { const [, m, d] = String(s).split('-').map(Number); return `${d || ''} ${MON[m - 1] || ''}`.trim(); }, ym = (s) => `${MON[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}`;
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  // a nickname → the films with that name. Lookups are hashed files, so the site never lists everyone
  const TITLE = /^(?:พี่|น้อง|คุณ|ครู|อาจารย์|อจ|ดร|หมอ|เฮีย|เจ๊|เจ้|ซ้อ|ลุง|ป้า|น้า|นางสาว|นาง|นาย|ช่าง|โค้ช|อี้|กู๋|เจ็ก|หยี|ผ่อผ่อ|p(?=[ก-๛]))(?=[^ะ-ฺ็-๎].)/, TITLE_DOT = /^\s*(?:(?:อ|p|n|aj|dr)[.'’]\s*|(?:p|phi|nong|kru|ajarn|khun|dr)\s+)/;
  const nameKeys = (s) => { s = (s || '').normalize('NFC').toLowerCase(); const clean = (x) => x.replace(/[\s.\-_'’]+/g, ''), out = [clean(s)];
    for (let t = clean(s.replace(TITLE_DOT, '')), u; t; t = u) { if (!out.includes(t)) out.push(t); u = t.replace(TITLE, ''); if (u === t) break; }
    return out.filter(Boolean); };
  async function look(k) { const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('bw26:' + k)));
    const r = await fetch(`${ROOT}n/${[...b].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 20)}.json`, { cache: 'no-cache' }); return r.ok ? r.json() : []; }
  // as typed first, then with พี่, ครู, อาจารย์ … taken off; nobody twice
  const found = async (keys) => (await Promise.all(keys.map(look))).flat().filter((h, i, all) => all.findIndex((x) => x.t === h.t) === i);
  const find = async (nick) => { const k = nameKeys(nick), L = await found(k); return L.length ? L : found([...new Set(k.map((x) => '~' + x.replace(/[็-์]/g, '')))]); }; // nobody: the same name with other tone marks (ก๊อต, ก็อต)
  // a name with several spellings: show the one its owner typed. Banno's own spelling is shown only when it is the same name with a title on it
  const spell = (typed, h) => (nameKeys(h.n).includes(nameKeys(typed)[0]) ? h.n : typed);
  async function load(token) { const r = await fetch(`${ROOT}${token}.json`, { cache: 'no-cache' }); if (!r.ok) throw new Error('not found'); const f = await r.json(); f.token = token; f.pics = []; f.cells = []; f.ready = pictures(f).catch((e) => console.warn('pictures not opened', e)); return f; }
  async function pictures(f) {
    if (f.demo_cells) return cells(f, Array.from({ length: f.demo_cells }, (_, i) => ({ ym: `${2023 + Math.floor(i * 4 / f.demo_cells)}-${String(i * 5 % 12 + 1).padStart(2, '0')}`, x: .5, y: .5, src: drawn(i) })));
    if (!f.sealed || !f.k) return;
    const r = await fetch(`${ROOT}${f.token}.bin`, { cache: 'no-cache' }); if (!r.ok) return; const b = await r.arrayBuffer(), raw = Uint8Array.from(atob(f.k.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']), p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12)), n = new DataView(p).getUint32(0);
    const { cells: sheet, ...rest } = JSON.parse(new TextDecoder().decode(p.slice(4, 4 + n))); Object.assign(f, rest); if (!sheet) return;
    const im = new Image(), u = URL.createObjectURL(new Blob([p.slice(4 + n)], { type: 'image/webp' })); im.src = u; await im.decode();
    const cut = (k, n) => new Promise((ok) => { const c = document.createElement('canvas'); c.width = sheet.w * n; c.height = sheet.h; c.getContext('2d').drawImage(im, -(k % sheet.cols) * sheet.w, -Math.floor(k / sheet.cols) * sheet.h); c.toBlob((b) => ok(URL.createObjectURL(b)), 'image/jpeg', .9); });
    // a wide picture keeps its whole self (src) and an upright part of it (crop)
    const all = await Promise.all(sheet.cells.map(async ([m, x, y, more, wide], i) => { const crop = await cut(i, 1); return wide ? { ym: m, x, y, more, wide: true, crop, src: await cut(wide, 2) } : { ym: m, x, y, more, src: crop }; }));
    URL.revokeObjectURL(u); cells(f, all);
  }
  // the Dump page mixes the years; everywhere else this year comes first, older pictures only when there are none
  // more = 2: the photo from the day this year's card was handed over. It always has a place, and it does not turn a film of older frames into one of this year
  function cells(f, all) { f.cells = all.filter((c) => !c.more); const card = all.filter((c) => c.more === 2), L = all.filter((c) => c.more !== 2), now = L.filter((c) => c.ym.startsWith('2026')), from = now.length ? now : L.slice(-12), n = Math.min(12 - card.length, from.length); f.old = !now.length && L.length > 0; f.pics = [...Array.from({ length: n }, (_, i) => from[Math.floor((i + .5) * from.length / n)]), ...card].sort((a, b) => (a.ym < b.ym ? -1 : a.ym > b.ym ? 1 : 0)); if (f.facts?.partner) { f.partnerPic = all[f.facts.partner.photo]; f.facts.partner.who.forEach((w) => { w.pic = all[w.photo]; }); } f.facts?.kin?.forEach((w) => { w.pic = all[w.photo]; }); }
  // pictures that are upright by themselves first, wide ones (cut upright) only to fill up, in the order of the year
  function upright(f, n) { const now = f.cells.filter((p) => f.old || p.ym.startsWith('2026')), all = [...f.pics, ...now].filter((p, i, A) => A.findIndex((q) => q.src === p.src) === i); return [...all.filter((p) => p.more === 2), ...all.filter((p) => !p.wide && p.more !== 2), ...all.filter((p) => p.wide)].slice(0, n).sort((a, b) => (a.ym < b.ym ? -1 : a.ym > b.ym ? 1 : 0)).map((p) => (p.wide ? { ...p, src: p.crop, wide: false } : p)); }
  function drawn(i) { const C = [['#0b1a52', '#5a7bd4'], ['#241f72', '#b48fd0'], ['#112b74', '#7fc4e8'], ['#1b1b56', '#ffc9a0']][i % 4]; return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="216" height="256" viewBox="0 0 216 256"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="${C[0]}"/><stop offset="1" stop-color="${C[1]}"/></linearGradient></defs><path d="M0 0h216v256H0z" fill="url(#a)"/><circle cx="${50 + i * 37 % 120}" cy="${70 + i * 23 % 60}" r="26" fill="#fff3cf"/><path d="M-10 226q40-50 80-20 40-60 90-10 40-30 70 20v50H-10z" fill="#fff" opacity=".85"/></svg>`); }
  const page = (f, p) => (f.cells.length >= 48 ? f.cells.slice(p * 24, p * 24 + 24) : p ? [] : f.cells.slice(0, 24)), span = (l) => { const t = (q) => `${EN[+q.slice(5) - 1]} ${q.slice(0, 4)}`, M = l.map((q) => q.ym).sort(), a = t(M[0]), b = t(M[M.length - 1]); return a === b ? a : `${a} – ${b}`; };
  // pictures from edge to edge, never cropped: as few columns as keep every one of them above the words; the rows after
  // that (under the words) go on with pictures from the other page, or from the start. → { cols, list }
  // a wide picture takes two places
  function fill(f, pg, W, H, most) { const L = page(f, pg), n = L.reduce((a, q) => a + (q.wide ? 2 : 1), 0), h = (c) => W / c * 256 / 216; let c = 2; while (c < 7 && Math.ceil(n / c) * h(c) > H * most) c++;
    const more = [...page(f, 1 - pg), ...L], left = [...L], list = [], rows = Math.ceil(H / h(c) - .02); let k = 0, r = 0;
    while (left.length || r < rows) { let room = c; while (room) { const i = left.findIndex((q) => (q.wide ? 2 : 1) <= room); let q = i < 0 ? more[k++ % more.length] : left.splice(i, 1)[0], s = q.wide ? 2 : 1; if (s > room) { s = 1; q = { ...q, src: q.crop, wide: false }; } list.push({ q, s, c: c - room, r }); room -= s; } r++; } return { cols: c, list }; }
  // the year as a clock: every month at its hour, with a picture of that month when there is one. → { months: [{ n, pic }], top, mixed }
  // nothing from this year: older pictures stand round the clock instead, and the months are not named
  function clock(f) { const m = f.facts?.m26 || [], has = m.some(Boolean), months = Array.from({ length: 12 }, (_, i) => ({ n: m[i] || 0, pic: null }));
    if (f.old) { const L = f.pics.slice(0, 12), k = L.length; L.forEach((p, i) => { months[Math.round(i * 12 / k) % 12].pic = p; }); return { months, top: 0, mixed: true }; }
    for (const p of [...f.pics, ...f.cells]) { if (!p.ym.startsWith('2026')) continue; const q = months[+p.ym.slice(5) - 1]; if (q && !q.pic && (!has || q.n)) q.pic = p; }
    return { months, top: Math.max(...months.map((q) => q.n)), mixed: false }; }
  const focus = (v) => Math.round(Math.max(0, Math.min(1, ((v ?? .5) - .5) * 1.8 + .5)) * 100);

  const STORY = { new: 'ยินดีที่ได้รู้จักนะ ปีนี้มีเพื่อนใหม่เพิ่มอีกคน', reunion: 'ไม่ได้เจอกันนาน ปีนี้ได้กลับมาออกเฟรมอีกครั้ง', regular: 'ปีนี้ออกเฟรมบ่อยเลยนะ', long_time: 'รู้จักกันมาหลายปี ปีนี้ก็ยังมีเรื่องสนุก ๆ เพิ่มอีก', unexpected: 'เจอกันแบบไม่ได้นัด แต่จำได้แม่นเลย', no_encounter: 'ปีนี้ยังไม่มีเฟรมใหม่ แต่ภาพเก่า ๆ ยังเก็บไว้ครบนะ', new_close: 'เพิ่งรู้จักกันปีนี้ แต่คุยกันถูกคอเร็วมาก', family: 'ไม่ว่าจะกี่ปี ครอบครัวก็อยู่ในทุกตอนของเรื่องนี้', closer: 'รู้จักกันมานาน ปีนี้ได้คุยกันเยอะขึ้นแล้ว' };
  // nothing from this year: the words say so. past = every frame of the years before, only for them
  const story = (f) => (f.mode === 'memorial' ? 'ทุกเฟรมยังเก็บไว้อย่างดีเสมอนะ' : f.me ? 'ขอบคุณที่เก็บเรื่องราวของทุกคนไว้ตลอดปีนะ' : f.camp ? `ยินดีที่ได้รู้จักชาว ${f.camp.name} นะ` : f.away ? STORY.no_encounter : STORY[f.story_kind] || STORY[f.story_type]), past = (f) => (f.dump?.slots > 0 ? 0 : Object.values(f.facts?.years || {}).reduce((a, b) => a + b, 0));
  const group = (f) => `จาก${f.family ? 'ครอบครัว' : ''} ${f.dump.total_people} คน${f.family ? '' : 'ที่พบ'}`;
  const ACH = { reigning_champion: ['Reigning Champion', 'อันดับ 1 สองปีติด', 1], new_champion: ['New Champion', 'ขึ้นอันดับ 1 เป็นครั้งแรก', 1], rising_star: ['Rising Star', 'อันดับดีขึ้นอย่างน้อย 5 อันดับ', 1], the_og: ['The OG', 'รู้จักกันมาตั้งแต่ 5 ปีขึ้นไป', 0], rookie: ['Rookie of the Year', 'เพื่อนใหม่ที่มีเฟรมมากที่สุด', 1], comeback: ['The Comeback', 'กลับมาเจอกันหลังห่างกันอย่างน้อย 1 ปี', 0], rare_cameo: ['Rare Cameo', 'โผล่มาเฟรมเดียว แต่หายากที่สุด', 0], consistent: ['The Consistent', 'ติด Top 10 สองปีติด', 1], record_breaker: ['Record Breaker', 'เฟรมมากกว่าปีก่อน', 1], multiverse: ['Multiverse Traveler', 'เจอกันในอย่างน้อย 2 จักรวาล', 0], anniversary: ['Anniversary Edition', 'รู้จักกันครบ 5, 10, 15 หรือ 20 ปี', 1], unexpected: ['Unexpected Adventure', 'พบกันโดยไม่คาดคิด', 0] };
  // the awards, Banno Award first: { t, d, gold, by }
  const awards = (f) => (f.achievements || []).map((a) => (typeof a === 'string' ? ACH[a] && { t: ACH[a][0], d: ACH[a][1], gold: !!ACH[a][2] } : { t: (a.title || '').replace(/^Banno Award:\s*/, ''), d: a.desc || '', gold: true, by: true })).filter((a) => a && a.t).sort((a, b) => !!b.by - !!a.by);
  // before the new year it is an early greeting, from 1 January 2027 on it is the real one
  const greet = () => (new Date().getFullYear() >= 2027 ? 'สวัสดีปีใหม่' : 'สวัสดีปีใหม่ล่วงหน้า');
  const gold = (f) => f.mode !== 'memorial' && (!!f.gold || f.scan === 'golden-glory');   // holds the all-gold character
  // the wish for the new year: Banno's own words if there are any, or one of these. The same person always gets the same ones, a different one on each picture
  const WISH = ['ขอให้สุขภาพแข็งแรง ยิ้มได้ทุกวันเลยนะ', 'ขอให้เจอแต่คนดี ๆ และเรื่องดี ๆ ตลอดปี', 'ขอให้สิ่งที่ตั้งใจไว้ สำเร็จทุกอย่างเลยนะ', 'ขอให้มีความสุขมาก ๆ โชคดีตลอดปีนะ', 'ขอให้การงาน การเรียน ราบรื่นไปทั้งปี', 'ขอให้ปีใหม่นี้ใจดีกับคุณในทุก ๆ วัน', 'ขอให้เงินทองไหลมา สุขภาพดีไม่มีป่วย', 'ขอให้ได้ทำสิ่งที่รัก และภูมิใจในตัวเองนะ', 'ขอให้ทุกความพยายาม ผลิบานในปีใหม่นี้', 'ขอให้หลับสบาย ตื่นมาสดใสทุกเช้า', 'ขอให้มีแรงใจ ผ่านทุกเรื่องไปได้สวย', 'ขอให้ความฝันเข้าใกล้ขึ้นอีกก้าวในทุกวัน'];
  const wish = (f, k = 0) => f.wish_next || WISH[([...(f.token || f.name || '')].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7) + k * 5) % WISH.length];
  return { upright, gold, spell, greet, wish, esc, MON, day, ym, store, find, load, page, span, focus, fill, clock, drawn, story, past, group, awards };
})();
