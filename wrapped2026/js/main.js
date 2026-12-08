{
const $ = (s, r = document) => r.querySelector(s);
const { SCENES, CHAPTERS, esc, compareMessage } = Scenes;
const sky = new Sky($('#sky'));
const params = new URLSearchParams(location.search);
const token = (params.get('c') || params.get('film') || '').replace(/[^\w-]/g, '');
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const show = (id) => document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));

let film = null, list = [], idx = -1, busyUntil = 0, transitioning = false;

// ── recognizer warm-up ─────────────────────────
let rec = null;
const recReady = new StickerRecognizer().init(DESIGNS).then(r => (rec = r)).catch(() => null);

async function recognizeFile(file) {
  const url = URL.createObjectURL(file);
  $('#scanImg').src = url; show('scan');
  const stages = { search: 'กำลังหาการ์ด…', retry: 'ขอดูใกล้ ๆ อีกที…', refine: 'เจอแล้ว! จัดให้ตรง…', compare: 'เทียบลายการ์ด…' };
  const st = (s) => { if (stages[s]) $('#stageText').textContent = stages[s]; };
  st('search');
  try {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    await recReady; if (!rec) throw 0;
    return await rec.recognize(im, st);
  } catch { return { found: false }; }
}

// ── landing / gate ─────────────────────────────
async function boot() {
  $('#nick').value = store.get('bw26.nick', '');
  if (token) {
    try {
      const r = await fetch(`films/${token}.json`, { cache: 'no-cache' }); if (!r.ok) throw 0;
      film = await r.json();
      $('#gateName').textContent = film.nickname;
      show('gate');
    } catch { $('#landMsg').textContent = 'ไม่พบม้วนฟิล์มจากลิงก์นี้ ลองสแกนการ์ดเพื่อดูเวอร์ชันทั่วไปได้เลย'; show('land'); }
  } else show('land');
}

function bindScan(input, onResult) {
  input.addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; onResult(await recognizeFile(f)); });
}
// gate: personal film — scan unlocks
for (const id of ['#gateCam', '#gateLib']) bindScan($(id), (r) => {
  const want = film.card?.design_id, got = r.found !== false && r.results[0];
  const match = got && (got.id === want || r.results.slice(0, 3).some(x => x.id === want));
  if (match || !want) return start(film);
  show('gate');
  $('#gateMsg').textContent = got ? 'อืม… การ์ดใบนี้ดูไม่ใช่ลายของม้วนฟิล์มนี้นะ ลองสแกนอีกครั้ง หรือเปิดดูต่อได้เลย' : 'ยังมองไม่ชัดเลย ลองถ่ายให้เห็นทั้งใบ หรือเปิดดูต่อได้เลย';
});
$('#gateSkip').addEventListener('click', () => start(film));
// land: no personal link — design-only film
for (const id of ['#cam', '#lib']) bindScan($(id), (r) => {
  if (r.found !== false && r.confident) return start(genericFilm(r.results[0].design));
  show('pick'); renderPick(r.found !== false ? r.results.slice(0, 4).map(x => x.design) : DESIGNS);
});
$('#nick').addEventListener('input', () => store.set('bw26.nick', $('#nick').value.trim()));
function renderPick(ds) { $('#cands').innerHTML = ds.map(d => `<button class="cand" data-id="${d.id}"><img src="${d.image}" alt="">${esc(d.name)}</button>`).join(''); }
$('#cands').addEventListener('click', (e) => { const b = e.target.closest('.cand'); if (b) start(genericFilm(DESIGNS.find(d => d.id === b.dataset.id))); });
$('#pickAll').addEventListener('click', () => renderPick(DESIGNS));
$('#pickBack').addEventListener('click', () => show(film ? 'gate' : 'land'));
function genericFilm(d) { return { nickname: $('#nick').value.trim() || 'คุณ', card: { design_id: d.id, printed: d.printed }, generic: true }; }

// ── player ─────────────────────────────────────
function start(f, at) {
  film = f; list = SCENES.filter(s => { try { return s.when(f); } catch { return false; } });
  Sound.unlock(); show('player'); idx = -1;
  $('#bars').innerHTML = list.map(() => '<b><i></i></b>').join('');
  go(Math.max(0, list.findIndex(s => s.id === at)));
}
const api = {
  sky, sound: Sound,
  burstAt(el, o) { if (!el) return; const r = el.getBoundingClientRect(), s = $('#sky').getBoundingClientRect(); sky.burst(r.left + r.width / 2 - s.left, r.top + r.height / 2 - s.top, o); },
};
async function go(i) {
  if (transitioning || i < 0 || i >= list.length || i === idx) return;
  transitioning = true;
  const s = list[i], prev = list[idx], stage = $('#stage');
  const chapterChange = !prev || prev.ch !== s.ch;
  const old = stage.querySelector('.scene.on');
  if (old) old.classList.add('out');
  if (chapterChange) { Sound.whoosh(); sky.theme(s.ch); await sky.warpPulse(i === 0 ? 700 : 1100); }
  else await new Promise(r => setTimeout(r, 380));
  if (old) old.remove();
  const el = document.createElement('section');
  el.className = `scene sc-${s.id} ch-${s.ch}`; el.innerHTML = s.html(film); stage.appendChild(el);
  idx = i; document.body.dataset.ch = s.ch;
  $('#chapter').textContent = CHAPTERS[s.ch];
  document.querySelectorAll('#bars b').forEach((b, k) => b.className = k < i ? 'done' : k === i ? 'now' : '');
  requestAnimationFrame(() => el.classList.add('on'));
  try { s.enter && s.enter(el, film, api); } catch (e) { console.error(e); }
  busyUntil = performance.now() + 1300;
  transitioning = false;
}
function next() { if (idx < list.length - 1) go(idx + 1); }
function back() { if (idx > 0) go(idx - 1); }
function tap(dir) {
  const el = $('#stage .scene.on');
  if (el && performance.now() < busyUntil && !el.classList.contains('fast')) { el.classList.add('fast'); busyUntil = 0; return; } // skip animation first
  dir > 0 ? next() : back();
}
$('#stage').addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]');
  if (act) { e.stopPropagation(); const a = act.dataset.act; if (a === 'next') { busyUntil = 0; next(); } else if (a === 'share') share(); else if (a === 'replay') start(film); return; }
  const z = e.target.closest('[data-zoom]'); if (z && z.dataset.zoom) { e.stopPropagation(); zoom(z.dataset.zoom); return; }
  if (e.target.closest('button,a,input')) return;
  const r = $('#stage').getBoundingClientRect(); tap(e.clientX - r.left < r.width * 0.3 ? -1 : 1);
});
let sx = null;
$('#stage').addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
$('#stage').addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 60) { e.preventDefault(); busyUntil = 0; dx < 0 ? next() : back(); } });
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
  const url = await shareCard(film);
  openModal(`<img class="share-img" src="${url}" alt="การ์ดสรุป Wrapped"><p class="mini">กดค้างที่รูปเพื่อบันทึก แล้วแชร์ลงสตอรี่ได้เลย</p>
    <div class="row"><a class="cta" href="${url}" download="banno-wrapped-2026.jpg">บันทึกรูป</a><button class="cta ghost x">ปิด</button></div>`);
}
async function shareCard(f) {
  try { await document.fonts.ready; } catch {}
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0a0a2c'); g.addColorStop(.55, '#2b2f86'); g.addColorStop(1, '#c9c3f2'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 140; i++) { x.globalAlpha = .2 + (i % 7) / 9; x.fillStyle = '#fff'; x.beginPath(); x.arc((i * 397) % W, (i * 211) % 1300, 1 + (i % 3), 0, 7); x.fill(); }
  x.globalAlpha = 1;
  const star = (cx, cy, s, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(cx, cy - s); x.quadraticCurveTo(cx + s * .1, cy - s * .1, cx + s, cy); x.quadraticCurveTo(cx + s * .1, cy + s * .1, cx, cy + s); x.quadraticCurveTo(cx - s * .1, cy + s * .1, cx - s, cy); x.quadraticCurveTo(cx - s * .1, cy - s * .1, cx, cy - s); x.fill(); };
  star(150, 260, 40, '#fff'); star(930, 420, 28, '#ffe08a'); star(880, 180, 18, '#fff');
  x.textAlign = 'center';
  x.fillStyle = '#cfc4f5'; x.font = '600 40px Cinzel, serif'; x.fillText("BANNO'S DIARY · 2026 WRAPPED", W / 2, 140);
  const d = DESIGNS.find(z => z.id === f.card?.design_id);
  if (d) { const im = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = d.image; }); if (im) { x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 50; x.shadowOffsetY = 20; x.drawImage(im, 240, 190, 600, 600 * im.height / im.width); x.restore(); } }
  x.fillStyle = '#fff'; x.font = '600 92px "IBM Plex Sans Thai", sans-serif'; x.fillText(f.nickname, W / 2, 940, 960);
  x.fillStyle = '#e9e4ff'; x.font = '500 40px "IBM Plex Sans Thai", sans-serif';
  const sub = [d && d.name, f.first_met_year && `รู้จักกันตั้งแต่ ${f.first_met_year}`, f.origin && f.origin.name].filter(Boolean).join('  ·  ');
  x.fillText(sub, W / 2, 1010, 980);
  const stats = [];
  if (f.dump && f.mode !== 'memorial') {
    stats.push([`${f.dump.slots}`, 'เฟรมใน Dump']); stats.push([`${Number(f.dump.airtime).toFixed(1)}%`, 'Airtime']);
    if (f.dump.rank) stats.push([`#${f.dump.rank}`, `จาก ${f.dump.total_people} คน`]);
  }
  if (f.friendship_years >= 1) stats.push([`${f.friendship_years}`, 'ปีที่รู้จักกัน']);
  if (f.card?.collector_number) stats.push([`#${f.card.collector_number}`, 'ผู้สะสม']);
  const s4 = stats.slice(0, 4), bw = 440, bh = 210;
  s4.forEach(([v, l], i) => { const col = i % 2, row = Math.floor(i / 2), bx = 90 + col * (bw + 20), by = 1080 + row * (bh + 20);
    x.fillStyle = 'rgba(255,255,255,.14)'; x.beginPath(); x.roundRect(bx, by, bw, bh, 28); x.fill();
    x.fillStyle = '#ffe08a'; x.font = '600 96px "Space Grotesk", sans-serif'; x.fillText(v, bx + bw / 2, by + 115);
    x.fillStyle = '#fff'; x.font = '500 36px "IBM Plex Sans Thai", sans-serif'; x.fillText(l, bx + bw / 2, by + 170); });
  const msg = f.dump && compareMessage(f);
  x.fillStyle = '#1d1a52'; x.font = '500 42px "IBM Plex Sans Thai", sans-serif';
  if (msg) x.fillText(msg, W / 2, 1610, 960);
  x.font = 'italic 600 60px "Cormorant Garamond", serif'; x.fillText('New Day, Same Joy.', W / 2, 1720);
  x.font = '500 30px Outfit, sans-serif'; x.fillStyle = '#3b3780'; x.fillText('bannodiary.github.io/wrapped2026', W / 2, 1830);
  return c.toDataURL('image/jpeg', 0.9);
}

// ── test menu (open with ?test) ────────────────
const TESTS = [
  ['demo-regular', 'เพื่อนประจำ', 'ติด Top 3 · มีปี 2025 เทียบ · รางวัล Banno Award · ภาพความทรงจำ · การ์ด'],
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
    <label class="tm-row">เริ่มที่ซีน <select id="tmScene"><option value="">ซีนแรก</option>${SCENES.map(s => `<option value="${s.id}">${s.id} · ${CHAPTERS[s.ch]}</option>`).join('')}</select></label>
    <div class="tm-list">${TESTS.map(([id, t, d]) => `<div class="tm-item"><button class="tm-play" data-film="${id}"><b>${t}</b><span>${d}</span></button><a class="tm-gate" href="?c=${id}&test" title="เปิดผ่านหน้าสแกนการ์ด">ผ่านหน้าสแกน</a></div>`).join('')}</div>
    <p class="tm-h">ไม่มีลิงก์ส่วนตัว · เลือกลายการ์ด</p>
    <div class="tm-designs">${DESIGNS.map(d => `<button class="tm-d" data-design="${d.id}" title="${esc(d.name)}"><img src="${d.image}" alt="${esc(d.name)}"></button>`).join('')}</div>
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
    if (b.dataset.film) {
      try { const f = await fetch(`films/${b.dataset.film}.json`, { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); }); setOpen(false); start(f, at); }
      catch { b.querySelector('span').textContent = 'ไม่พบไฟล์ films/' + b.dataset.film + '.json'; }
    } else if (b.dataset.design) { setOpen(false); start(genericFilm(DESIGNS.find(d => d.id === b.dataset.design)), at); }
    else if (b.dataset.screen) { setOpen(false); if (b.dataset.screen === 'pick') renderPick(DESIGNS); show(b.dataset.screen); sky.theme('gateway'); }
  });
  ['pointerdown', 'touchstart', 'keydown'].forEach(ev => box.addEventListener(ev, (e) => e.stopPropagation()));
}
if (params.has('test')) testMenu();

boot();
}
