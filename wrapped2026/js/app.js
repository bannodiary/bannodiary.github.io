{
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'bannoWrapped2026.collection', NICK = 'bannoWrapped2026.nick';
const byId = Object.fromEntries(DESIGNS.map(d => [d.id, d]));

// Personality meters per design: [สดใส, กล้า, ขี้เล่น]
const TRAITS = {
  'gold-wink': [84, 70, 97], 'gold-gentle': [90, 62, 70], 'gold-grin': [88, 93, 80],
  'blue-smile': [78, 66, 58], 'blue-excited': [99, 72, 92], 'blue-brave': [72, 98, 64], 'blue-happy': [97, 64, 84],
  'ywc-grin': [90, 95, 85], 'ywc-wink': [86, 88, 96], 'glory-awards': [92, 90, 88], 'golden-glory': [99, 99, 99],
};

// --- storage (may be unavailable) ---
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
let collection = store.get(KEY, []);
$('nick').value = store.get(NICK, '');
$('nick').addEventListener('input', () => store.set(NICK, $('nick').value.trim()));

// --- sky ---
{
  let h = ''; for (let i = 0; i < 40; i++) h += `<i style="left:${(i * 37.7) % 100}%;top:${(i * 23.3) % 70}%;opacity:${0.2 + (i % 5) / 8}"></i>`;
  $('sky').innerHTML = h;
}

// --- screens ---
const show = (id) => { for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id); window.scrollTo(0, 0); };

function renderDex() {
  $('dexCount').textContent = `${collection.length}/${DESIGNS.length} ลาย`;
  $('dexGrid').innerHTML = DESIGNS.map(d => {
    const got = collection.includes(d.id);
    return `<button class="cell ${got ? '' : 'locked'}" data-id="${d.id}" aria-label="${got ? esc(d.name) : 'ยังไม่ปลดล็อก'}"><img src="${d.image}" alt="" loading="lazy"></button>`;
  }).join('');
}
$('dexGrid').addEventListener('click', (e) => {
  const b = e.target.closest('.cell'); if (!b) return;
  if (collection.includes(b.dataset.id)) openStory(byId[b.dataset.id]);
});
renderDex();

// --- recognizer (warm up in background) ---
let rec = null;
const recReady = new StickerRecognizer().init(DESIGNS).then(r => (rec = r)).catch(() => null);

async function handleFile(file) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  $('scanImg').src = url;
  show('scan');
  const stages = { search: ['กำลังหาการ์ด…', 'ส่องหาก้อนเมฆกับแว่นตา'], retry: ['ขอดูใกล้ ๆ อีกที…', 'มุมกล้องเอียงนิดหน่อย กำลังลองใหม่'], refine: ['เจอแล้ว! จัดให้ตรง…', 'ปรับมุมการ์ด'], compare: ['เทียบหน้าตา…', 'ขยิบตา? ยิ้มกว้าง? ดาวสีอะไร?'] };
  const stage = (s) => { const t = stages[s]; if (t) { $('stageText').textContent = t[0]; $('stageSub').textContent = t[1]; } };
  stage('search');
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    await recReady;
    if (!rec) throw new Error('init');
    const r = await rec.recognize(img, stage);
    if (r.found !== false && r.confident) return openStory(r.results[0].design);
    showPick(r);
  } catch (err) {
    showPick({ found: false });
  }
}
for (const id of ['cam', 'lib']) $(id).addEventListener('change', (e) => { handleFile(e.target.files[0]); e.target.value = ''; });

function showPick(r) {
  const found = r && r.found;
  $('pickTitle').textContent = found ? 'ใช่ลายนี้ไหม?' : 'ยังมองไม่ชัดเลย';
  $('pickSub').textContent = found ? 'แต่ละลายหน้าตาคล้ายกันมาก ช่วยแตะลายที่ตรงกับการ์ดของคุณ' : 'ลองถ่ายใหม่ให้เห็นการ์ดทั้งใบ หรือเลือกลายเองจากด้านล่าง';
  let list = DESIGNS;
  if (found) {
    list = r.results.slice(0, 3).map(x => x.design);
    const byColor = r.results.slice().sort((p, q) => q.hist - p.hist)[0].design;
    if (!list.includes(byColor)) list.push(byColor);
  }
  renderCands(list, found);
  $('showAll').hidden = !found;
  show('pick');
}
function renderCands(list, markBest) {
  $('cands').innerHTML = list.map((d, i) => `<button class="cand ${markBest && i === 0 ? 'best' : ''}" data-id="${d.id}"><img src="${d.image}" alt="">${esc(d.name)}</button>`).join('');
}
$('cands').addEventListener('click', (e) => { const b = e.target.closest('.cand'); if (b) openStory(byId[b.dataset.id]); });
$('showAll').addEventListener('click', () => { renderCands(DESIGNS, false); $('showAll').hidden = true; });
$('backHome').addEventListener('click', () => show('home'));

// --- story ---
function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; }
function rarity(n) { return n <= 1 ? ['Legendary', 5] : n <= 3 ? ['Super Rare', 4] : n <= 5 ? ['Rare', 3] : ['Classic', 2]; }

let idx = 0, slides = [], current = null;
function openStory(d) {
  current = d;
  if (!collection.includes(d.id)) { collection.push(d.id); store.set(KEY, collection); }
  renderDex();
  const nick = $('nick').value.trim();
  const who = nick ? esc(nick) : 'คุณ';
  const h = hash(d.id + '|' + nick);
  const good = 300 + (h % 66);
  const tr = TRAITS[d.id] || [80, 80, 80];
  const jit = (v, k) => Math.min(100, Math.max(40, v - 4 + ((h >> (k * 4)) % 9)));
  const [rname, rstars] = rarity(d.printed);
  document.documentElement.style.setProperty('--accent', d.color);
  const got = collection.length;

  slides = [
    `<div class="k">Banno's Diary Wrapped 2026</div><h2>ปีนี้ของ${who}<br>มีการ์ดใบหนึ่งรออยู่</h2><p>การ์ดใบนี้ถูกเลือกมาให้${who}โดยเฉพาะ… ไปดูกันว่าเป็นใคร</p>`,
    `<img class="card" src="${d.image}" alt="${esc(d.name)}"><div class="k">${esc(d.edition)}</div><h2>${esc(d.name)}</h2><p>${esc(d.th)}</p>`,
    `<div class="k">ความหายาก</div><div class="huge">${'★'.repeat(rstars)}</div><h2>${rname}</h2><p>ลายนี้มีแค่ ${d.printed} ใบในโลก และหนึ่งในนั้นอยู่ในมือ${who}</p>`,
    `<div class="k">ตัวตนของการ์ดใบนี้</div><h2>${esc(d.vibe)}</h2><p>พลังพิเศษ: ${esc(d.power)}</p>`,
    `<div class="k">สถิติปี 2026 ของ${who}</div><div class="huge">${good}</div><p>วันดี ๆ จาก 365 วัน</p>
     <div class="meter">${[['ความสดใส', tr[0]], ['ความกล้า', tr[1]], ['ความขี้เล่น', tr[2]]].map(([l, v], k) => `<div><span>${l}</span><span>${jit(v, k)}%</span></div><s><i data-w="${jit(v, k)}"></i></s>`).join('')}</div>
     <p class="small">สถิติแบบขำ ๆ คำนวณจากลายการ์ดกับชื่อของคุณ</p>`,
    `<div class="k">สมุดสะสมลาย</div><div class="huge">${got}/${DESIGNS.length}</div><p>${got >= DESIGNS.length ? 'ครบทุกลายแล้ว! ตัวจริงเสียงจริง' : 'ปีนี้มีทั้งหมด ' + DESIGNS.length + ' ลาย ไปดูการ์ดของเพื่อนแล้วสแกนสะสมต่อได้เลย'}</p>
     <div class="grid" style="width:100%;max-width:340px">${DESIGNS.map(x => `<div class="cell ${collection.includes(x.id) ? '' : 'locked'}"><img src="${x.image}" alt=""></div>`).join('')}</div>`,
    `<div class="final" style="display:contents"><div class="k">${esc(d.wish)}</div><img class="share" id="shareImg" alt="การ์ดสรุป Wrapped"><p class="small">กดค้างที่รูปเพื่อบันทึกแล้วแชร์ลงสตอรี่</p>
     <div class="row"><button id="copyTxt">คัดลอกข้อความ</button><button class="ghost" id="again">สแกนใบอื่น</button></div></div>`,
  ];
  $('slides').innerHTML = slides.map((s, i) => `<section class="slide" data-i="${i}">${s}</section>`).join('');
  $('bars').innerHTML = slides.map(() => '<b></b>').join('');
  $('story').classList.add('on');
  document.body.style.overflow = 'hidden';
  go(0);
  makeShare(d, nick, rname, rstars, good).then(u => { const im = $('shareImg'); if (im) im.src = u; });
  $('copyTxt').onclick = async (e) => {
    e.stopPropagation();
    const t = `Banno's Diary Wrapped 2026\nการ์ดของ${nick || 'ฉัน'}: ${d.name} (${d.th})\n${rname} ${'★'.repeat(rstars)} · มีแค่ ${d.printed} ใบ\nวันดี ๆ ปีนี้: ${good}/365\n${d.wish}`;
    try { await navigator.clipboard.writeText(t); e.target.textContent = 'คัดลอกแล้ว'; } catch { e.target.textContent = 'คัดลอกไม่ได้'; }
  };
  $('again').onclick = (e) => { e.stopPropagation(); closeStory(); };
}
function go(i) {
  idx = Math.max(0, Math.min(slides.length - 1, i));
  document.querySelectorAll('.slide').forEach((s, k) => s.classList.toggle('on', k === idx));
  document.querySelectorAll('.bars b').forEach((b, k) => b.classList.toggle('done', k <= idx));
  const cur = document.querySelector(`.slide[data-i="${idx}"]`);
  cur.querySelectorAll('.meter i').forEach(el => { el.style.width = '0'; requestAnimationFrame(() => requestAnimationFrame(() => (el.style.width = el.dataset.w + '%'))); });
  $('hint').style.display = idx === 0 ? '' : 'none';
}
function closeStory() { $('story').classList.remove('on'); document.body.style.overflow = ''; show('home'); }
$('closeStory').addEventListener('click', (e) => { e.stopPropagation(); closeStory(); });
$('stageWrap').addEventListener('click', (e) => {
  if (e.target.closest('button,a,img.share')) return;
  const r = $('stageWrap').getBoundingClientRect();
  go(e.clientX - r.left < r.width / 3 ? idx - 1 : idx + 1);
});
document.addEventListener('keydown', (e) => {
  if (!$('story').classList.contains('on')) return;
  if (e.key === 'ArrowRight' || e.key === ' ') go(idx + 1);
  else if (e.key === 'ArrowLeft') go(idx - 1);
  else if (e.key === 'Escape') closeStory();
});

// --- share image (1080x1920) ---
async function makeShare(d, nick, rname, rstars, good) {
  try { await document.fonts.ready; } catch {}
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(540, 300, 50, 540, 700, 1500);
  g.addColorStop(0, d.color); g.addColorStop(0.45, '#0d3440'); g.addColorStop(1, '#082630');
  x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
  x.fillStyle = 'rgba(255,255,255,.7)';
  for (let i = 0; i < 60; i++) { x.globalAlpha = 0.2 + (i % 5) / 8; x.beginPath(); x.arc((i * 377) % 1080, (i * 233) % 1300, 2 + (i % 3), 0, 7); x.fill(); }
  x.globalAlpha = 1;
  x.fillStyle = 'rgba(191,232,224,.18)';
  x.beginPath(); x.moveTo(0, 1700); for (let k = 0; k <= 6; k++) x.quadraticCurveTo(k * 180 + 90, 1600 + (k % 2) * 60, (k + 1) * 180, 1700); x.lineTo(1080, 1920); x.lineTo(0, 1920); x.fill();
  const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = d.image; });
  x.textAlign = 'center';
  x.fillStyle = '#bfe8e0'; x.font = '500 40px Mitr, sans-serif';
  x.fillText("Banno's Diary Wrapped 2026", 540, 130);
  x.fillStyle = '#fff'; x.font = '500 54px Mitr, sans-serif';
  x.fillText(nick ? `การ์ดของ ${nick}` : 'การ์ดของฉันปีนี้', 540, 215);
  if (img) { x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 50; x.shadowOffsetY = 24; x.drawImage(img, 120, 270, 840, 840 * img.height / img.width); x.restore(); }
  x.fillStyle = d.color; x.font = '500 46px Mitr, sans-serif'; x.fillText(`${'★'.repeat(rstars)}  ${rname}`, 540, 1250);
  x.fillStyle = '#fff'; x.font = '600 96px Mitr, sans-serif'; x.fillText(d.name, 540, 1360);
  x.fillStyle = '#dcefeb'; x.font = '400 48px Sarabun, sans-serif'; x.fillText(d.th, 540, 1430);
  x.font = '500 44px Mitr, sans-serif'; x.fillStyle = '#fff';
  x.fillText(`วันดี ๆ ปีนี้ ${good}/365  ·  มีแค่ ${d.printed} ใบ`, 540, 1530);
  x.fillStyle = '#f2c14e'; x.font = '500 40px Mitr, sans-serif'; x.fillText(d.wish, 540, 1800, 960);
  return c.toDataURL('image/jpeg', 0.9);
}
}
