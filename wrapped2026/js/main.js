{
const $ = (s, r = document) => r.querySelector(s);
const { SCENES, CHAPTERS, esc, compareMessage } = Scenes;
const sky = new Sky($('#sky'));
const params = new URLSearchParams(location.search);
const token = (params.get('c') || params.get('film') || '').replace(/[^\w-]/g, '');
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const show = (id) => document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));

// the key of the sealed part (photos and other people's names) is only in the friend's own link: #k=...
const linkKey = (() => { const k = (location.hash.match(/k=([\w-]{43})/) || [])[1]; return [k, token && store.get('bw26.k.' + token, '')].filter(Boolean); })();
addEventListener('hashchange', () => { if (/k=/.test(location.hash)) location.reload(); }); // the full link pasted over an open film
let film = null, sealed = Promise.resolve(), list = [], idx = -1, busyUntil = 0, transitioning = false;

// ── recognizer warm-up ─────────────────────────
let rec = null;
const recReady = new StickerRecognizer().init(DESIGNS).then(r => (rec = r)).catch(() => null);

// ── scan: photo → analysing overlay → 3D reveal ──
const STAGES = {
  search: ['กำลังหาการ์ด…', 'ส่องหาก้อนเมฆกับแว่นตา'], retry: ['ขอดูใกล้ ๆ อีกที…', 'มุมกล้องเอียงนิดหน่อย กำลังลองใหม่'],
  refine: ['เจอขอบการ์ดแล้ว! จัดให้ตรง…', 'ปรับมุมการ์ดให้ตรง'], compare: ['เทียบหน้าตา…', 'ขยิบตา? ยิ้มกว้าง? ดาวสีอะไร?'],
};
const ORDER = ['search', 'refine', 'compare', 'found'];
function setStep(s, sub) {
  const k = ORDER.indexOf(s === 'retry' ? 'search' : s);
  document.querySelectorAll('.scan-steps li').forEach((li, i) => { li.classList.toggle('done', i < k); li.classList.toggle('now', i === k); });
  if (STAGES[s]) { $('#stageText').textContent = STAGES[s][0]; $('#stageSub').textContent = STAGES[s][1]; }
  if (sub != null) $('#stageSub').textContent = sub;
}
const CARD_SEEN = 0.45;
async function safeRecognize(im, onStage) {
  try { await recReady; if (!rec) throw new Error('recognizer-not-ready'); return await rec.recognize(im, onStage); }
  catch (e1) { // a crash is not "card not found": rebuild the recognizer once and retry
    try { rec = await new StickerRecognizer().init(DESIGNS); return await rec.recognize(im, onStage); }
    catch (e2) { return { found: false, error: String((e2 && e2.message) || e2) + ' (first: ' + String((e1 && e1.message) || e1) + ')' }; }
  }
}
async function runScan(source, mode) {
  Reveal3D.preload();
  const im = $('#scanImg');
  if (im.src.startsWith('blob:')) URL.revokeObjectURL(im.src);
  im.src = source instanceof HTMLCanvasElement ? source.toDataURL('image/jpeg', .9) : URL.createObjectURL(source);
  await im.decode().catch(() => {});
  $('#scan').classList.remove('emerging'); $('.scan-in').style.transformOrigin = '';
  show('scan'); setStep('search'); $('#scan').classList.remove('locked');
  const an = ScanFX.analyzer($('#scanBox'), im), t0 = performance.now();
  const r = await safeRecognize(im, (st) => setStep(st));
  await ScanFX.wait(Math.max(0, 1800 - (performance.now() - t0))); // let the search read on screen
  let d = null;
  // Keep the flow going: whenever the scan has any guess at all, go with the closest design.
  // Only a photo with nothing card-like in it stops here.
  // A real card scores 0.6+ in testing; photos with no card stay around 0.3. Below the line: say so, don't guess.
  const top = r.results && r.results[0], sure = r.found !== false && r.confident, seen = !!top && r.align >= CARD_SEEN;
  if (!seen) {
    an.stop(); testKeep(source, r, mode);
    const msg = 'ไม่เจอการ์ดในภาพนี้เลย ลองถ่ายใหม่ให้เห็นตัวการ์ดทั้งใบ ตั้งการ์ดให้ตรง ๆ และมีแสงพอนะ';
    if (mode === 'gate') { show('gate'); $('#gateMsg').textContent = msg + ' หรือกดเปิดดูต่อได้เลย'; }
    else { show('land'); $('#landMsg').textContent = msg; }
    return;
  }
  if (!sure) testKeep(source, r, mode);
  d = top.design; // designs are handed out at random: the scanned card is the person's card
  if (mode === 'gate') film.card = { ...(film.card || {}), design_id: d.id };
  setStep('compare'); $('#stageText').textContent = 'กำลังล็อกเป้า…';
  const rect = await an.found(r);
  setStep('found', 'เปิดม้วนฟิล์มได้เลย'); $('#stageText').textContent = 'เจอแล้ว!'; $('#scan').classList.add('locked');
  await ScanFX.wait(600); an.fadeOut();
  // the card comes alive: Banno 2026 rises out of the photo, then the film opens with it at the gate
  const clear = window.Mascot ? await Mascot.emerge(rect) : () => {};
  sky.burst(innerWidth / 2, innerHeight * .46, { n: 120, colors: ['#ffe08a', '#fff', '#c9b8ff', '#9ff0ff'] });
  await ScanFX.wait(350);
  sky.warpPulse(900); an.stop(); clear();
  start(mode === 'gate' ? film : genericFilm(d));
}
// test mode (?test): unsure / failed scans are collected quietly (the flow keeps going);
// the TEST menu saves them all at once. Filenames carry the scan numbers for tuning.
const testKept = [];
async function testKeep(source, r, mode) {
  if (!params.has('test')) return;
  const top = (r.results || []).slice(0, 3), f2 = (v) => (v != null ? v.toFixed(2) : 'x');
  const ts = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
  const kind = r.error ? 'CRASH' : !top.length ? 'none' : r.found === false ? 'notfound' : 'unsure';
  const name = `scan-${kind}_${ts}_${mode}_a${f2(r.align)}_m${f2(r.margin)}_${top.map(x => x.id).join('-') || 'none'}.jpg`;
  try {
    const c = source instanceof HTMLCanvasElement ? source : (() => { const i = $('#scanImg'), k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), cc = document.createElement('canvas'); cc.width = Math.round(i.naturalWidth * k); cc.height = Math.round(i.naturalHeight * k); cc.getContext('2d').drawImage(i, 0, 0, cc.width, cc.height); return cc; })();
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', .9));
    if (c !== source) c.width = c.height = 0;
    if (testKept.length >= 40) testKept.shift();
    testKept.push(new File([blob], name, { type: 'image/jpeg' }));
  } catch {}
  const msg = r.error ? `ระบบสแกนล่ม (${r.error}) — ลองต่อให้แล้ว` : !top.length ? 'ไม่เห็นการ์ดในภาพเลย' : `ไม่มั่นใจ เลยเดาว่าเป็น ${top[0].design.name} (align ${f2(r.align)})`;
  toast(`TEST · ${msg} · เก็บภาพไว้แล้ว ${testKept.length} ภาพ`);
  const btn = document.querySelector('.tm-savekept'); if (btn) btn.querySelector('b').textContent = `บันทึกภาพที่ไม่มั่นใจ (${testKept.length})`;
}
function toast(text) {
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = text; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 3200);
}
async function saveFiles(files) {
  if (!files.length) return;
  if (navigator.canShare && navigator.canShare({ files })) { try { await navigator.share({ files, title: 'scan test' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  for (const f of files) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); await new Promise((r) => setTimeout(r, 300)); }
}
async function reveal(d, rect, o = {}) {
  const scr = $('#reveal'); scr.classList.remove('landed');
  $('#revEyebrow').textContent = o.eyebrow || 'Your 2026 Card'; $('#revName').textContent = d.name; $('#revTh').textContent = d.th || '';
  $('#revMeta').textContent = o.meta || ''; $('#revGo').textContent = o.go || 'เปิดม้วนฟิล์ม';
  show('reveal'); Sound.whoosh();
  const ctl = await Reveal3D.play($('#revealGL'), { design: d, from: rect, serial: o.serial });
  const skip = () => ctl.skip(); scr.addEventListener('click', skip);
  ctl.landed.then(() => { scr.classList.add('landed'); Sound.chime(); sky.burst(innerWidth / 2, innerHeight * .4, { n: 90, colors: ['#ffe08a', '#fff', '#c9b8ff', '#9ff0ff'] }); });
  await new Promise((res) => { $('#revGo').onclick = (e) => { e.stopPropagation(); res(); }; });
  scr.removeEventListener('click', skip);
  Sound.whoosh(); scr.classList.remove('landed');
  await Promise.all([ctl.exit(), sky.warpPulse(900)]);
}
async function scanWithCamera(mode) {
  Sound.unlock(); Reveal3D.preload();
  const lib = $(mode === 'gate' ? '#gateLib' : '#lib');
  let shot;
  try { shot = await ScanFX.openCamera(() => lib.click()); }
  catch { $(mode === 'gate' ? '#gateCam' : '#cam').click(); return; } // no live camera: use the phone's camera app
  if (!shot) return show(mode);
  runScan(shot, mode);
}

// ── landing / gate ─────────────────────────────
async function boot() {
  $('#nick').value = store.get('bw26.nick', '');
  if (token) {
    try {
      const r = await fetch(`films/${token}.json`, { cache: 'no-cache' }); if (!r.ok) throw 0;
      film = await r.json();
      sealed = (async (f) => { for (const k of linkKey) if (await openSealed(f, token, k)) break;
        if (f.sealed === 2 && !f.cells) $('#gateKey').hidden = false; })(film); // pictures exist but this link has no key: say so
      $('#gateName').textContent = film.nickname;
      show('gate');
    } catch { $('#landMsg').textContent = 'ไม่พบม้วนฟิล์มจากลิงก์นี้ ลองสแกนการ์ดเพื่อดูเวอร์ชันทั่วไปได้เลย'; show('land'); }
  } else show('land');
}

for (const [id, mode] of [['#cam', 'land'], ['#lib', 'land'], ['#gateCam', 'gate'], ['#gateLib', 'gate']])
  $(id).addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) { Sound.unlock(); runScan(f, mode); } });
$('#camBtn').addEventListener('click', () => scanWithCamera('land'));
$('#gateCamBtn').addEventListener('click', () => scanWithCamera('gate'));
$('#gateSkip').addEventListener('click', () => start(film, params.get('at')));
$('#nick').addEventListener('input', () => { store.set('bw26.nick', $('#nick').value.trim()); $('#nameHits').hidden = true; $('#landMsg').textContent = ''; });
// type a nickname → open that friend's film. Lookups are hashed files, so the site never lists everyone.
const nameKey = (s) => { s = (s || '').normalize('NFC').toLowerCase().replace(/[\s.\-_'’]+/g, '');
  return s.replace(/^(พี่|น้อง|ครู|อาจารย์|อ\.|คุณ|p(?=[฀-๿]))/, '') || s; };
async function nameHash(k) {
  const data = new TextEncoder().encode('bw26:' + k);
  const b = window.crypto?.subtle ? new Uint8Array(await crypto.subtle.digest('SHA-256', data)) : sha256(data); // subtle needs https; local Wi-Fi preview is http
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 20); }
function sha256(m) { // small fallback for http:// previews
  const K = [], H = [], r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let c = 2, n = 0; n < 64; c++) { let p = true; for (let d = 2; d * d <= c; d++) if (c % d === 0) { p = false; break; }
    if (p) { if (n < 8) H[n] = (Math.pow(c, 1 / 2) * 2 ** 32) | 0; K[n++] = (Math.pow(c, 1 / 3) * 2 ** 32) | 0; } }
  const l = m.length, nb = ((l + 9 + 63) >> 6) << 6, b = new Uint8Array(nb); b.set(m); b[l] = 0x80;
  const dv = new DataView(b.buffer); dv.setUint32(nb - 4, l * 8); dv.setUint32(nb - 8, Math.floor(l / 2 ** 29));
  const w = new Int32Array(64);
  for (let o = 0; o < nb; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getInt32(o + i * 4);
    for (let i = 16; i < 64; i++) { const a = w[i - 15], c = w[i - 2];
      w[i] = (w[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[i - 7] + (r(c, 17) ^ r(c, 19) ^ (c >>> 10))) | 0; }
    let [A, B, C, D, E, F, G, X] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (X + (r(E, 6) ^ r(E, 11) ^ r(E, 25)) + ((E & F) ^ (~E & G)) + K[i] + w[i]) | 0;
      const t2 = ((r(A, 2) ^ r(A, 13) ^ r(A, 22)) + ((A & B) ^ (A & C) ^ (B & C))) | 0;
      X = G; G = F; F = E; E = (D + t1) | 0; D = C; C = B; B = A; A = (t1 + t2) | 0; }
    [A, B, C, D, E, F, G, X].forEach((v, i) => (H[i] = (H[i] + v) | 0)); }
  const out = new Uint8Array(32), ov = new DataView(out.buffer); H.forEach((v, i) => ov.setUint32(i * 4, v >>> 0)); return out; }
const openFilm = (t) => { location.href = `?c=${encodeURIComponent(t)}`; };
$('#nameForm').addEventListener('submit', async (e) => {
  e.preventDefault(); Sound.unlock();
  const k = nameKey($('#nick').value); if (!k) { $('#nick').focus(); return; }
  $('#nameGo').disabled = true;
  let hits = [];
  try { const r = await fetch(`films/n/${await nameHash(k)}.json`, { cache: 'no-cache' }); if (r.ok) hits = await r.json(); } catch {}
  $('#nameGo').disabled = false;
  if (hits.length === 1) return openFilm(hits[0].t);
  if (!hits.length) { $('#landMsg').textContent = 'ยังไม่เจอม้วนฟิล์มของชื่อนี้ ลองพิมพ์ชื่อเล่นที่ Banno เรียก หรือสแกนการ์ดเพื่อดูเวอร์ชันทั่วไปได้เลย'; return; }
  $('#landMsg').textContent = `มีหลายคนชื่อ "${$('#nick').value.trim()}" คุณอยู่สังกัดไหน?`;
  $('#nameHits').innerHTML = hits.map((h, i) => `<button class="cta ghost" data-t="${esc(h.t)}"><b>${esc(h.n)}</b><span>${esc(h.o || `คนที่ ${i + 1}`)}</span></button>`).join('');
  $('#nameHits').hidden = false;
});
$('#nameHits').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) openFilm(b.dataset.t); });
function renderPick(ds) { $('#cands').innerHTML = ds.map(d => `<button class="cand" data-id="${d.id}"><img src="${d.image}" alt="" style="translate:${d.dx}% 0">${esc(d.name)}</button>`).join(''); }
$('#cands').addEventListener('click', async (e) => { const b = e.target.closest('.cand'); if (!b) return; const d = DESIGNS.find(x => x.id === b.dataset.id); Sound.whoosh(); await sky.warpPulse(900); start(genericFilm(d)); });
$('#pickAll').addEventListener('click', () => renderPick(DESIGNS));
$('#pickBack').addEventListener('click', () => show(film ? 'gate' : 'land'));
function genericFilm(d) { return { nickname: $('#nick').value.trim() || 'คุณ', card: { design_id: d.id, printed: d.printed }, generic: true }; }

// ── the sealed part ────────────────────────────
async function openSealed(f, tk, k) {
  if (f.demo_cells) return addCells(f, Array.from({ length: f.demo_cells }, (_, i) => ({ ym: `${2023 + Math.floor(i * 4 / f.demo_cells)}-${String(i * 5 % 12 + 1).padStart(2, '0')}`, x: .5, y: .5,
    src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(Art.memoryArt(i + 3).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="216" height="256" ')) })));
  if (!f.sealed || !k || !window.crypto?.subtle) return;
  try {
    const r = await fetch(`films/${tk}.bin`, { cache: 'no-cache' }); if (!r.ok) return;
    const b = await r.arrayBuffer(), raw = Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12)), n = new DataView(p).getUint32(0);
    const { cells, ...rest } = JSON.parse(new TextDecoder().decode(p.slice(4, 4 + n)));
    store.set('bw26.k.' + tk, k); // it opened: this device remembers it
    Object.assign(f, rest); if (!cells) return true; f.seen = cells.seen;
    const im = new Image(), u = URL.createObjectURL(new Blob([p.slice(4 + n)], { type: 'image/webp' })); im.src = u; await im.decode();
    const out = await Promise.all(cells.cells.map(([ym, x, y, more], i) => new Promise((ok) => { const c = document.createElement('canvas'); c.width = cells.w; c.height = cells.h;
      c.getContext('2d').drawImage(im, -(i % cells.cols) * cells.w, -Math.floor(i / cells.cols) * cells.h); c.toBlob((bl) => ok({ ym, x, y, more, src: URL.createObjectURL(bl) }), 'image/jpeg', .9); })));
    URL.revokeObjectURL(u); addCells(f, out); return true;
  } catch (e) { console.warn('sealed part not opened', e); } // wrong or old key: the film plays without it
}
function addCells(f, all) {
  f.cells = all.filter((c) => !c.more); f.seen = f.seen || f.cells.length;   // the Dump page mixes the years
  const now = all.filter((c) => c.ym.startsWith('2026'));                    // everywhere else: this year, older only when there is none
  const from = now.length ? now : all.slice(-14), n = Math.min(14, from.length);
  f.pics = Array.from({ length: n }, (_, i) => ({ src: from[Math.floor((i + .5) * from.length / n)].src }));
  if (f.facts?.partner) f.partner_photo = all[f.facts.partner.photo]?.src;
  if (f.dump && !f.dump.images) f.dump.images = now.slice(0, 8).map((c) => c.src);
}

// ── player ─────────────────────────────────────
async function start(f, at) {
  Sound.unlock(); // while still inside the tap, before any await
  try { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]); } catch {} // avoid text jumping when fonts swap in
  await Promise.race([sealed, new Promise(r => setTimeout(r, 6000))]); // photos ready before the first scene
  film = f; list = SCENES.filter(s => { try { return s.when(f); } catch { return false; } });
  Sound.unlock(); show('player'); idx = -1;
  $('#bars').innerHTML = list.map(() => '<b><i></i></b>').join('');
  go(Math.max(0, list.findIndex(s => s.id === at)));
}
// ── plays on by itself, like a story ───────────
const AUTO = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const play = { t: 0, dur: 0, held: false, last: 0 };
function playFor(ms) { play.t = 0; play.dur = AUTO ? ms : 0; play.last = performance.now(); }
setInterval(() => {
  const now = performance.now(), dt = Math.min(250, now - play.last); play.last = now;
  if (!play.dur || play.held || transitioning || document.hidden || !$('#player').classList.contains('on') || $('#modal').classList.contains('on') || document.querySelector('.ad-story')) return;
  play.t += dt; const b = $('#bars b.now i'); if (b) b.style.transform = `scaleX(${Math.min(1, play.t / play.dur)})`;
  if (play.t >= play.dur) { play.dur = 0; next(); }
}, 100);
const holdFor = (s, el) => s.hold || Math.max(5600, Math.min(10000, 3400 + el.textContent.replace(/\s+/g, ' ').trim().length * 34));
{ let h = 0; const stage = $('#stage');
  const free = () => { clearTimeout(h); if (play.held) { play.held = false; $('#player').classList.remove('held'); play.letGo = performance.now(); } };
  stage.addEventListener('pointerdown', (e) => { if (e.target.closest('button,a,input,video')) return; h = setTimeout(() => { play.held = true; $('#player').classList.add('held'); }, 280); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) stage.addEventListener(ev, free);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
}
const api = {
  after(ms) { playFor(ms); }, // a scene that waited for the viewer goes on from here
  sky, sound: Sound,
  next() { busyUntil = 0; next(); },
  summary: () => summaryUrl(), picture: (i) => pictureUrl(i),
  burstAt(el, o) { if (!el) return; const r = el.getBoundingClientRect(), s = $('#sky').getBoundingClientRect(); sky.burst(r.left + r.width / 2 - s.left, r.top + r.height / 2 - s.top, o); },
};
// Banno (the 2026 character) appears at set moments only: the card turns into it on the opening
// and it walks into the gate; it rides a cloud through some chapter warps; it brings the special prize.
const MASCOT_FLY = { clock: 1, starlight: 1 }; // chapters it rides a cloud into
function mascotFor(s, stage) {
  if (!window.Mascot) return;
  Mascot.mount(stage);
  if (film.mode === 'memorial') return Mascot.hide();
  if (s.id === 'welcome') {
    Mascot.intro(stage);
    return setTimeout(() => { const m = document.querySelector('.mascot'); if (m) api.burstAt(m, { n: 70 }); }, 120);
  }
  if (s.id === 'next') return; // the scene directs it
  Mascot.hide();
}
async function go(i) {
  if (transitioning || i < 0 || i >= list.length || i === idx) return;
  transitioning = true; play.dur = 0;
  const s = list[i], prev = list[idx], stage = $('#stage');
  const chapterChange = !prev || prev.ch !== s.ch;
  if (prev && prev.id === 'welcome' && window.Mascot && Mascot.shown()) await Mascot.enterDoor(stage.querySelector('.sc-welcome .gate'));
  const olds = [...stage.querySelectorAll('.scene')]; // all of them: a scene added this frame isn't .on yet
  olds.forEach((o) => o.classList.add('out'));
  if (chapterChange) {
    Sound.whoosh(); sky.theme(s.ch);
    if (prev && window.Tx) Tx.clouds(stage);
    if (prev && window.Mascot && MASCOT_FLY[s.ch] && s.id !== 'pack' && film.mode !== 'memorial') { Mascot.mount(stage); Mascot.fly(); }
    await sky.warpPulse(i === 0 ? 700 : 900);
  } else { window.Tx && Tx.stars(stage); await new Promise(r => setTimeout(r, 300)); }
  olds.forEach((o) => o.remove()); stage.querySelectorAll('.scene').forEach((o) => o.remove());
  const el = document.createElement('section');
  el.className = `scene sc-${s.id} ch-${s.ch}${s.bleed ? ' bleed' : ''}`; $('#player').classList.toggle('bleeds', !!s.bleed); $('#player').classList.toggle('first', i === 1); el.innerHTML = s.html(film); stage.appendChild(el);
  if (window.Tx) { Tx.filmEdges(stage); if (!s.bleed && !['next', 'awardday', 'credits', 'multiverse'].includes(s.id)) Tx.constellation(el, i); }
  idx = i; document.body.dataset.ch = s.ch;
  $('#chapter').textContent = CHAPTERS[s.ch];
  document.querySelectorAll('#bars b').forEach((b, k) => { b.className = k < i ? 'done' : k === i ? 'now' : ''; b.firstChild.style.transform = ''; });
  requestAnimationFrame(() => el.classList.add('on'));
  mascotFor(s, stage);
  try { s.enter && s.enter(el, film, api); } catch (e) { console.error(e); }
  if (!s.wait) playFor(holdFor(s, el));
  busyUntil = performance.now() + 1300;
  transitioning = false;
}
function next() { if (idx < list.length - 1) go(idx + 1); }
function back() { if (idx > 0) go(idx - 1); }
// skip the entrance: only animations that end are finished. The endless ones (reel, floating, spinning) keep
// their own speed: shortening those to .01s made them loop a hundred times a second, the fast shaking on phones.
function skipIn(el) {
  el.classList.add('fast'); busyUntil = 0;
  for (const a of el.getAnimations ? el.getAnimations({ subtree: true }) : []) {
    try { if (a.effect.getComputedTiming().endTime !== Infinity && a.animationName !== 'dPush') a.finish(); } catch {}
  }
}
function tap(dir) {
  const el = $('#stage .scene.on');
  if (el && performance.now() < busyUntil && !el.classList.contains('fast')) { skipIn(el); return; } // skip animation first
  dir > 0 ? next() : back();
}
$('#stage').addEventListener('click', (e) => {
  if (performance.now() - (play.letGo || 0) < 350) return; // that was a hold, not a tap
  const act = e.target.closest('[data-act]');
  if (act) { e.stopPropagation(); const a = act.dataset.act; if (a === 'next') { busyUntil = 0; next(); } else if (a === 'share') share(); else if (a === 'save') saveSummary(); else if (a === 'replay') start(film); return; }
  const z = e.target.closest('[data-zoom]'); if (z && z.dataset.zoom) { e.stopPropagation(); zoom(z.dataset.zoom); return; }
  if (e.target.closest('button,a,input,video,.no-tap,.fin-run')) return;
  const r = $('#stage').getBoundingClientRect(); tap(e.clientX - r.left < r.width * 0.3 ? -1 : 1);
});
let sx = null;
$('#stage').addEventListener('touchstart', (e) => { sx = e.target.closest('.fin-run') ? null : e.touches[0].clientX; }, { passive: true });
$('#stage').addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 60 && !play.held) { e.preventDefault(); busyUntil = 0; dx < 0 ? next() : back(); } });
document.addEventListener('keydown', (e) => { if (!$('#player').classList.contains('on')) return; if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); tap(1); } else if (e.key === 'ArrowLeft') tap(-1); else if (e.key === 'Escape') closeModal(); });
$('#mute').addEventListener('click', (e) => { e.stopPropagation(); Sound.on = !Sound.on; $('#mute').classList.toggle('off', !Sound.on); $('#mute').setAttribute('aria-label', Sound.on ? 'ปิดเสียง' : 'เปิดเสียง'); });
$('#exit').addEventListener('click', (e) => { e.stopPropagation(); show(token && film && !film.generic ? 'gate' : 'land'); sky.theme('gateway'); });

// ── modal: zoom + share ────────────────────────
function openModal(html) { $('#modalBody').innerHTML = html; $('#modal').classList.add('on'); }
function closeModal() { $('#modal').classList.remove('on'); }
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' || e.target.closest('.x')) closeModal(); });
const zoom = (src) => openModal(`<img class="zoomed" src="${esc(src)}" alt="">`);

async function share() {
  openModal('<p class="mini">กำลังสร้างการ์ดสรุป…</p>');
  const url = await summaryUrl();
  openModal(`<img class="share-img" src="${url}" alt="การ์ดสรุป Wrapped"><p class="mini">ม้วนฟิล์มปี 2026 ของคุณ · กดค้างที่รูปเพื่อบันทึก แล้วแชร์ลงสตอรี่ได้เลย</p>
    <div class="row"><a class="cta" href="${url}" download="banno-wrapped-2026.jpg">บันทึกรูป</a><button class="cta ghost x">ปิด</button></div>`);
}
// the summary picture is drawn once per film and reused (finale, save, share)
let sumFor = null, sumP = null;
// pictures at the end: 0 = the summary, 1 and 2 = the person's own Dump pages
let picFor = null, picP = [];
function pictureUrl(i) { if (!i) return summaryUrl(); if (picFor !== film) { picFor = film; picP = []; } return picP[i] || (picP[i] = dumpCard(film, i - 1)); }
async function dumpCard(f, pg) {
  try { await Promise.race([Promise.all(['700 58px Outfit', '500 32px Outfit', '600 46px "IBM Plex Sans Thai"'].map((q) => document.fonts.load(q, 'กขค ABC 123'))), ScanFX.wait(2500)]); } catch {}
  const L = Scenes.dumpPage(f, pg), n = L.length, W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const ims = await Promise.all(L.map((q) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = q.src; })));
  x.imageSmoothingQuality = 'high';
  const cover = (im, q, bx, by, bw, bh) => { if (!im) return; const k = Math.max(bw / im.width, bh / im.height), sw = bw / k, sh = bh / k;
    x.drawImage(im, (im.width - sw) * Scenes.focus(q.x) / 100, (im.height - sh) * Scenes.focus(q.y) / 100, sw, sh, bx, by, bw, bh); };
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#06061e'); g.addColorStop(.5, '#1c1a5c'); g.addColorStop(1, '#5a4aa8'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const all = f.cells.length >= 48, title = `our dump${all ? ` ${pg + 1}/2` : ''}`;
  if (n >= 6) { // the same full page as in the film
    const rows = Scenes.dumpRows(n, W, H), h = H / rows.length; let k = 0;
    rows.forEach((m, r) => { for (let i = 0; i < m; i++, k++) cover(ims[k], L[k], Math.floor(i * W / m), Math.floor(r * h), Math.ceil(W / m), Math.ceil(h)); });
    const sh = x.createLinearGradient(0, H - 330, 0, H); sh.addColorStop(0, 'rgba(6,6,30,0)'); sh.addColorStop(1, 'rgba(6,6,30,.88)'); x.fillStyle = sh; x.fillRect(0, H - 330, W, 330);
  } else { // a few prints in the night sky
    x.fillStyle = '#fff'; for (let i = 0; i < 110; i++) { x.globalAlpha = .25 + (i * 37 % 60) / 100; x.beginPath(); x.arc(i * 397 % W, i * 719 % H, 1 + i % 3, 0, 6.3); x.fill(); } x.globalAlpha = 1;
    const P = { 1: [[540, 900, 760, -2]], 2: [[350, 680, 560, -5], [730, 1160, 560, 4]], 3: [[310, 600, 480, -5], [775, 770, 480, 4], [390, 1330, 500, -1]],
      4: [[300, 580, 470, -4], [775, 650, 470, 3], [310, 1200, 470, 3], [780, 1270, 470, -4]], 5: [[290, 520, 430, -4], [790, 560, 430, 3], [280, 1310, 430, 3], [800, 1340, 430, -4], [540, 940, 370, 1]] }[n];
    P.forEach(([cx, cy, w, a], i) => { const pad = w * .045, ph = (w - pad * 2) * 256 / 216, h = ph + pad * 2 + w * .11; x.save(); x.translate(cx, cy); x.rotate(a * Math.PI / 180);
      x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 40; x.shadowOffsetY = 16; x.fillStyle = '#fbf8ff'; x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, 12); x.fill(); x.shadowColor = 'transparent';
      cover(ims[i], L[i], -w / 2 + pad, -h / 2 + pad, w - pad * 2, ph); x.fillStyle = '#4a4378'; x.textAlign = 'center'; x.font = '500 32px Outfit, sans-serif'; x.fillText(Scenes.dumpSpan([L[i]]), 0, h / 2 - w * .055); x.restore(); });
  }
  // the yellow sticker, and whose Dump it is
  x.save(); x.translate(60, 96); x.rotate(-.05); x.textAlign = 'left'; const span = Scenes.dumpSpan(L);
  x.font = '700 58px Outfit, sans-serif'; const w1 = x.measureText(title).width; x.font = '500 32px Outfit, sans-serif'; const w2 = x.measureText(span).width, bw = Math.max(w1, w2) + 76;
  x.shadowColor = 'rgba(6,6,30,.45)'; x.shadowBlur = 30; x.shadowOffsetY = 10; const yg = x.createLinearGradient(0, 0, 0, 150); yg.addColorStop(0, '#fff3cf'); yg.addColorStop(1, '#ffd873'); x.fillStyle = yg; x.beginPath(); x.roundRect(0, 0, bw, 150, 34); x.fill(); x.shadowColor = 'transparent';
  x.fillStyle = '#231a4e'; x.font = '700 58px Outfit, sans-serif'; x.fillText(title, 38, 74); x.fillStyle = '#4a3d80'; x.font = '500 32px Outfit, sans-serif'; x.fillText(span, 38, 122); x.restore();
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '600 46px "IBM Plex Sans Thai", sans-serif'; x.fillText(f.nickname, W / 2, H - 108, W - 120);
  x.fillStyle = '#e2dafc'; x.font = '500 32px Outfit, sans-serif'; x.fillText("Banno's Diary · 2026 Wrapped", W / 2, H - 56);
  return c.toDataURL('image/jpeg', .92);
}
function summaryUrl() { if (sumFor !== film || !sumP) { sumFor = film; sumP = shareCard(film); } return sumP; }
async function saveSummary() {
  const i = Number(document.querySelector('.sc-credits')?.dataset.pic || 0), url = await pictureUrl(i), name = i ? `banno-dump-2026-${i}.jpg` : 'banno-wrapped-2026.jpg';
  try {
    const file = new File([await (await fetch(url)).blob()], name, { type: 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: "Banno's Diary 2026 Wrapped" }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  toast("บันทึกภาพแล้ว");
}
async function shareCard(f) {
  const FONTS = ['600 92px "IBM Plex Sans Thai"', '500 40px "IBM Plex Sans Thai"', '600 96px "Space Grotesk"', '600 40px Cinzel', 'italic 600 60px "Cormorant Garamond"', '500 30px Outfit'];
  try { await Promise.race([Promise.all(FONTS.map((q) => document.fonts.load(q, 'กขค ABC 123'))), ScanFX.wait(2500)]); await document.fonts.ready; } catch {}
  const load = (src) => new Promise((r) => { if (!src) return r(null); const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  const svgSrc = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  // night dream sky
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#06061e'); g.addColorStop(.45, '#1c1a5c'); g.addColorStop(.8, '#3a2c7a'); g.addColorStop(1, '#120c30'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const glow = (cx, cy, r, col) => { const q = x.createRadialGradient(cx, cy, 0, cx, cy, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
  glow(540, 470, 520, 'rgba(160,130,255,.35)'); glow(540, 1780, 600, 'rgba(255,200,120,.16)');
  for (let i = 0; i < 220; i++) { x.globalAlpha = .15 + (i % 7) / 10; x.fillStyle = i % 9 ? '#fff' : '#ffe08a'; x.beginPath(); x.arc((i * 397) % W, (i * 211 + (i % 5) * 37) % H, .8 + (i % 3) * .9, 0, 7); x.fill(); }
  x.globalAlpha = 1;
  const star = (cx, cy, s, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(cx, cy - s); x.quadraticCurveTo(cx + s * .1, cy - s * .1, cx + s, cy); x.quadraticCurveTo(cx + s * .1, cy + s * .1, cx, cy + s); x.quadraticCurveTo(cx - s * .1, cy + s * .1, cx - s, cy); x.quadraticCurveTo(cx - s * .1, cy - s * .1, cx, cy - s); x.fill(); };
  // film sprockets down both edges
  x.fillStyle = 'rgba(255,255,255,.10)'; for (let y = 20; y < H; y += 56) { x.beginPath(); x.roundRect(14, y, 22, 30, 5); x.roundRect(W - 36, y, 22, 30, 5); x.fill(); }
  x.textAlign = 'left';
  const fill = x.fillText.bind(x); // centered by hand: iOS can misplace textAlign=center while a web font is still arriving
  x.fillText = (t, cx, y, max) => { let w = x.measureText(t).width; const k = max && w > max ? max / w : 1; w *= k;
    x.save(); x.translate(cx - w / 2, y); x.scale(k, 1); fill(t, 0, 0); x.restore(); };
  x.fillStyle = '#cfc4f5'; x.font = '600 36px Cinzel, serif'; x.fillText("BANNO'S DIARY · 2026 WRAPPED", W / 2, 110);
  // a constellation behind the character
  const C = [[120, 330], [260, 210], [420, 260], [660, 170], [860, 250], [950, 450], [820, 600]];
  x.strokeStyle = 'rgba(255,232,170,.42)'; x.lineWidth = 2.5; x.beginPath(); C.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke();
  C.forEach(([a, b], i) => { glow(a, b, 26, 'rgba(255,224,150,.7)'); star(a, b, i % 2 ? 13 : 19, '#fff'); });
  // the character, big in the middle: the person's card design, or Banno 2026 herself
  glow(540, 450, 330, 'rgba(255,214,140,.28)');
  const d = DESIGNS.find(z => z.id === f.card?.design_id);
  const cardIm = d && await load(d.image);
  if (cardIm) { const ch = 520, cw = ch * cardIm.width / cardIm.height;
    x.save(); x.shadowColor = 'rgba(255,214,140,.6)'; x.shadowBlur = 60; x.drawImage(cardIm, 540 - cw / 2 + (d.dx || 0) / 100 * cw, 170, cw, ch); x.restore(); }
  else if (window.Mascot && Mascot.LAYERS) {
    const mh = 540, mw = mh * 1025 / 1088, mx = 540 - mw / 2, my = 160;
    const ims = await Promise.all(Mascot.LAYERS.map(([n]) => load(`assets/mascot/${n}.webp`)));
    x.save(); x.shadowColor = 'rgba(255,224,170,.55)'; x.shadowBlur = 50;
    Mascot.LAYERS.forEach(([, lx, ly, lw, lh], i) => { if (ims[i]) x.drawImage(ims[i], mx + lx / 100 * mw, my + ly / 100 * mh, lw / 100 * mw, lh / 100 * mh); });
    x.restore(); }
  x.fillStyle = '#fff'; x.font = '600 92px "IBM Plex Sans Thai", sans-serif'; x.fillText(f.nickname, W / 2, 800, 960);
  x.fillStyle = '#e9e4ff'; x.font = '500 36px "IBM Plex Sans Thai", sans-serif';
  const sub = [d && d.name, f.first_met_year && `รู้จักกันตั้งแต่ ${f.first_met_year}`, f.origin && f.origin.name].filter(Boolean).join('  ·  ');
  if (sub) x.fillText(sub, W / 2, 862, 960);
  // film strip: the person's own Dump frames first, then highlights, then drawn memories
  const pics = Scenes.filmPics(f);
  const fy = 905, fh = 250;
  x.save(); x.translate(540, fy + fh / 2); x.rotate(-.035); x.translate(-540, -(fy + fh / 2));
  x.fillStyle = '#0d0b24'; x.fillRect(-20, fy, W + 40, fh);
  x.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 30; i++) { x.beginPath(); x.roundRect(10 + i * 38, fy + 12, 20, 16, 3); x.roundRect(10 + i * 38, fy + fh - 28, 20, 16, 3); x.fill(); }
  for (let i = 0; i < 5; i++) { const im = await load(pics.length && pics[i % pics.length].src) || await load(svgSrc(Art.memoryArt(i + 21)));
    const bx = 34 + i * 206, by = fy + 40, bw = 190, bh = fh - 80;
    x.save(); x.beginPath(); x.roundRect(bx, by, bw, bh, 8); x.clip();
    if (im) { const k = Math.max(bw / im.width, bh / im.height); x.drawImage(im, bx + (bw - im.width * k) / 2, by + (bh - im.height * k) / 2, im.width * k, im.height * k); }
    x.restore(); }
  x.restore();
  x.fillStyle = '#cfc4f5'; x.font = '500 28px Outfit, sans-serif'; x.fillText('MY 2026 IN FRAMES', W / 2, fy + fh + 56);
  // the year in numbers: up to six tiles, with last year beside where there is one
  const P = f.prev || {}, tiles = [];
  if (f.dump && f.dump.slots > 0 && f.mode !== 'memorial') {
    tiles.push([`${f.dump.slots}`, 'เฟรมใน Dump', P.slots != null ? `ปีก่อน: ${P.slots}` : '']);
    tiles.push([`${Number(f.dump.airtime).toFixed(1)}%`, 'Airtime', P.airtime != null ? `ปีก่อน: ${P.airtime}%` : '']);
    if (f.dump.rank) tiles.push([`#${f.dump.rank}`, `จาก ${f.dump.total_people} คน`, P.rank ? `ปีก่อน: #${P.rank}` : '']);
  }
  if (f.friendship_years >= 1) tiles.push([`${f.friendship_years}`, 'ปีที่รู้จักกัน', f.first_met_year ? `ตั้งแต่ ${f.first_met_year}` : '']);
  if (f.memories?.photo_count) tiles.push([`${f.memories.photo_count}`, 'ภาพร่วมกัน', f.memories.event_count ? `${f.memories.event_count} เหตุการณ์` : '']);
  if (f.card?.collector_number) tiles.push([`#${f.card.collector_number}`, 'ผู้สะสมการ์ด', f.card.history?.length > 1 ? `สะสม ${f.card.history.length} ปี` : '']);
  if (f.seen > (f.dump?.slots || 0)) tiles.push([`${f.seen}`, 'เฟรมในทุก Dump', 'ตั้งแต่ปี 2022']);
  if (f.met?.date) tiles.push([Scenes.thDay(f.met.date), 'วันแรกที่เจอปีนี้', f.met.no ? `คนที่ ${f.met.no} จาก ${f.met.of}` : '']);
  if ((f.achievements || []).length && tiles.length < 3) tiles.push([`${f.achievements.length}`, 'รางวัลปีนี้', 'Banno Award']);
  const T = tiles.slice(0, 6), cols = T.length <= 4 ? T.length || 1 : 3, rowsN = Math.ceil(T.length / cols), gap = 18, tw = (W - 140 - gap * (cols - 1)) / cols, th = 172, ty0 = 1220;
  T.forEach(([v, l, n], i) => { const col = i % cols, row = Math.floor(i / cols), bx = 70 + col * (tw + gap), by = ty0 + row * (th + gap);
    x.fillStyle = 'rgba(255,255,255,.08)'; x.strokeStyle = 'rgba(255,216,115,.35)'; x.lineWidth = 2; x.beginPath(); x.roundRect(bx, by, tw, th, 26); x.fill(); x.stroke();
    x.fillStyle = '#ffe08a'; x.font = '600 70px "Space Grotesk", sans-serif'; x.fillText(v, bx + tw / 2, by + 82, tw - 24);
    x.fillStyle = '#fff'; x.font = '500 29px "IBM Plex Sans Thai", sans-serif'; x.fillText(l, bx + tw / 2, by + 124, tw - 16);
    if (n) { x.fillStyle = '#a99fd8'; x.font = '500 24px "IBM Plex Sans Thai", sans-serif'; x.fillText(n, bx + tw / 2, by + 156, tw - 16); } });
  // awards
  const ACH = Scenes.ACH || {};
  const aw = (f.achievements || []).map((a) => (typeof a === 'string' ? ACH[a] && ACH[a][0] : a.title)).filter(Boolean).slice(0, 3);
  let ay = ty0 + rowsN * (th + gap) + 14;
  if (aw.length) { x.font = '500 30px "IBM Plex Sans Thai", sans-serif';
    const ws = aw.map((t) => Math.min(x.measureText(t).width + 86, 900));
    const rows = [[]]; let acc = 0; aw.forEach((t, i) => { if (acc + ws[i] > 940 && rows[rows.length - 1].length) { rows.push([]); acc = 0; } rows[rows.length - 1].push([t, ws[i]]); acc += ws[i] + 14; });
    rows.forEach((row) => { let cx = 540 - (row.reduce((a, [, w]) => a + w, 0) + 14 * (row.length - 1)) / 2;
      row.forEach(([t, w]) => { x.fillStyle = 'rgba(255,214,120,.14)'; x.strokeStyle = 'rgba(255,214,120,.55)'; x.beginPath(); x.roundRect(cx, ay, w, 54, 27); x.fill(); x.stroke();
        star(cx + 32, ay + 27, 12, '#ffe08a'); x.fillStyle = '#fff3d0'; x.fillText(t, cx + w / 2 + 14, ay + 37, w - 76); cx += w + 14; });
      ay += 68; }); }
  x.fillStyle = '#fff'; x.font = 'italic 600 66px "Cormorant Garamond", serif'; x.fillText('New Day, Same Joy.', W / 2, Math.max(ay + 70, 1790));
  x.font = '500 28px Outfit, sans-serif'; x.fillStyle = '#8f86c8'; x.fillText('bannodiary.github.io/wrapped2026', W / 2, 1880);
  const url = c.toDataURL('image/jpeg', 0.92); c.width = c.height = 0;
  return url;
}

// ── test menu (open with ?test) ────────────────
const TESTS = [
  ['demo-regular', 'เพื่อนประจำ', 'ติด Top 3 · มีสถิติปีก่อนเทียบ · รางวัล Banno Award · ภาพความทรงจำ · การ์ด'],
  ['demo-new', 'เพื่อนใหม่ปีนี้', 'ซีซันแรก · Rookie · ไม่มีภาพความทรงจำ'],
  ['demo-reunion', 'กลับมาเจอกัน', 'ห่างกันไป 540 วัน · The Comeback'],
  ['demo-memorial', 'Memorial', 'ซ่อนซีนอันดับและ Dump · ไม่มีการ์ด'],
  ['demo-quiet', 'ปีนี้ไม่ได้เจอกัน', '0 เฟรม · ข้ามซีน Dump · การ์ด Golden Glory'],
];
function testMenu() {
  const box = document.createElement('div'); box.className = 'testmenu'; box.id = 'testmenu';
  box.innerHTML = `<button class="tm-toggle" aria-expanded="false">TEST</button>
  <div class="tm-panel" hidden>
    <p class="tm-h">ทดสอบแต่ละแบบ <small>ข้อมูลสมมติจาก films/demo-*</small></p>
    <button class="tm-burst tm-savekept" data-savekept="1"><b>บันทึกภาพที่ไม่มั่นใจ (0)</b><span>ภาพที่ระบบเดาลาย/หาไม่เจอ ระหว่างเล่นปกติ · ส่งให้ Claude</span></button>
    <button class="tm-burst" data-burst="1"><b>โหมดสแกนรัว ๆ</b><span>กล้องถ่ายต่อเนื่องหรือเลือกหลายรูป · นับติด/ไม่ติด · เก็บภาพที่ไม่ติด</span></button>
    <label class="tm-row tm-check"><input type="checkbox" id="tmSim" checked> จำลองการสแกนการ์ดก่อนเข้าฟิล์ม</label>
    <label class="tm-row">เริ่มที่ซีน <select id="tmScene"><option value="">ซีนแรก</option>${SCENES.map(s => `<option value="${s.id}">${s.id} · ${CHAPTERS[s.ch]}</option>`).join('')}</select></label>
    <div class="tm-list">${TESTS.map(([id, t, d]) => `<div class="tm-item"><button class="tm-play" data-film="${id}"><b>${t}</b><span>${d}</span></button><a class="tm-gate" href="?c=${id}&test" title="เปิดผ่านหน้าสแกนการ์ด">ผ่านหน้าสแกน</a></div>`).join('')}</div>
    <p class="tm-h">ไม่มีลิงก์ส่วนตัว · เลือกลายการ์ด</p>
    <div class="tm-designs">${DESIGNS.map(d => `<button class="tm-d" data-design="${d.id}" title="${esc(d.name)}"><img src="${d.image}" alt="${esc(d.name)}" style="translate:${d.dx}% 0"></button>`).join('')}</div>
    <p class="tm-h">ข้ามไปหน้าจอ</p>
    <div class="tm-screens"><button data-screen="land">หน้าแรก</button><button data-screen="pick">เลือกลาย</button><a href="./?test">รีเซ็ต</a></div>
  </div>`;
  document.body.appendChild(box);
  const panel = box.querySelector('.tm-panel'), tog = box.querySelector('.tm-toggle');
  const setOpen = (o) => { panel.hidden = !o; tog.setAttribute('aria-expanded', o); };
  tog.addEventListener('click', (e) => { e.stopPropagation(); setOpen(panel.hidden); });
  box.addEventListener('click', async (e) => {
    e.stopPropagation();
    const at = $('#tmScene').value, b = e.target.closest('button'); if (!b) return;
    if (b.dataset.savekept) return saveFiles(testKept.slice());
    if (b.dataset.burst) { setOpen(false); Sound.unlock(); return Burst.open({ recognize: (im) => safeRecognize(im), designs: DESIGNS, seenAt: CARD_SEEN }); }
    if (b.dataset.film) {
      try {
        const f = await fetch(`films/${b.dataset.film}.json`, { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); }); setOpen(false); await openSealed(f, b.dataset.film);
        if (!$('#tmSim').checked) return start(f, at);
        film = f; $('#gateName').textContent = f.nickname; Sound.unlock();
        runScan(await ScanFX.samplePhoto(DESIGNS.find(d => edKey(d.id) === (f.card?.editions || [])[0]) || DESIGNS[0]), 'gate');
      }
      catch { b.querySelector('span').textContent = 'ไม่พบไฟล์ films/' + b.dataset.film + '.json'; }
    } else if (b.dataset.design) {
      const d = DESIGNS.find(x => x.id === b.dataset.design); setOpen(false);
      if ($('#tmSim').checked) { film = null; Sound.unlock(); runScan(await ScanFX.samplePhoto(d), 'land'); } else start(genericFilm(d), at);
    }
    else if (b.dataset.screen) { setOpen(false); if (b.dataset.screen === 'pick') renderPick(DESIGNS); show(b.dataset.screen); sky.theme('gateway'); }
  });
  ['pointerdown', 'touchstart', 'keydown'].forEach(ev => box.addEventListener(ev, (e) => e.stopPropagation()));
}
if (params.has('test')) testMenu();

boot();
}
