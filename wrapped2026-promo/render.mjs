// Makes banno-award-2026.mp4 (1080x1920, 30 fps, with sound) from play.html, one frame at a time on a clock of its own.
//   node wrapped2026-promo/render.mjs [work folder]             the film (needs Chrome and ffmpeg)
//   node wrapped2026-promo/render.mjs [work folder] 1.0,4.5,9   only pictures at these seconds
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, resolve, extname, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const WORK = resolve(process.argv[2] || join(tmpdir(), 'banno-promo'));
const STILLS = (process.argv[3] || '').split(',').filter(Boolean).map(Number);
const OUT = join(HERE, 'banno-award-2026.mp4');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FPS = 30, LONGEST = 45; // seconds
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.mp3': 'audio/mpeg' };

await mkdir(WORK, { recursive: true });

// ── a small server: gives the site's files, and takes the sound back ──
async function answer(req, res) {
  if (req.method === 'POST') {
    const parts = [];
    for await (const part of req) parts.push(part);
    await writeFile(join(WORK, 'sound.wav'), Buffer.concat(parts));
    return res.end('ok');
  }
  const path = decodeURIComponent(req.url.split('?')[0]), file = resolve(join(ROOT, path));
  if (!file.startsWith(ROOT + sep)) return res.writeHead(403).end();
  try {
    let data = await readFile(file);
    if (path.endsWith('/js/sky.js')) data = data.toString('utf8').replace('S.q > .7 ? 1.6', 'S.q > .7 ? 2.5'); // the sky at the film's full size
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(data);
  } catch {
    res.writeHead(404).end();
  }
}

// ── Chrome, over its debugging socket ──
async function openChrome() {
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${join(WORK, 'chrome')}`, '--no-first-run', '--hide-scrollbars', '--force-color-profile=srgb', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const address = await new Promise((ok, no) => {
    let said = '';
    chrome.stderr.on('data', (d) => {
      said += d;
      const found = said.match(/ws:\/\/\S+/);
      if (found) ok(found[0]);
    });
    chrome.on('exit', () => no(Error('Chrome closed: ' + said)));
  });
  const socket = new WebSocket(address);
  await new Promise((ok) => { socket.onopen = ok; });

  const waiting = new Map(), errors = [];
  let id = 0, sessionId;
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) {
      const { ok, no } = waiting.get(m.id);
      waiting.delete(m.id);
      m.error ? no(Error(m.error.message)) : ok(m.result);
    } else if (m.method === 'Runtime.exceptionThrown') {
      const { exception, text } = m.params.exceptionDetails;
      errors.push(exception?.description || text);
    }
  };
  const send = (method, params = {}) => new Promise((ok, no) => {
    waiting.set(++id, { ok, no });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  sessionId = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;

  const run = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const photo = async () => Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 98, optimizeForSpeed: true })).data, 'base64');
  const close = () => { socket.close(); chrome.kill(); };
  return { send, run, photo, close, errors };
}

// ── runs inside the page, before anything else: its clock, timers, animations, chance and sound all follow T, which only moves when STEP is called ──
function ownClock() {
  const RATE = 48000, SECONDS = 60;
  const realTimeout = setTimeout.bind(window), Offline = window.OfflineAudioContext, born = new WeakMap();
  let T = 0, ids = 1e6, frames = [], timers = [], audio = null, seed = 26;

  Math.random = () => { // mulberry32: the same film every time
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  performance.now = () => T;
  Date.now = () => 1.7e12 + T;
  window.requestAnimationFrame = (f) => { frames.push(f); return ++ids; };
  window.setTimeout = (f, ms = 0, ...args) => { timers.push({ id: ++ids, at: T + ms, f: () => f(...args) }); return ids; };
  window.clearTimeout = (id) => { timers = timers.filter((t) => t.id !== id); };
  window.AudioContext = function () {
    audio = new Offline(2, RATE * SECONDS, RATE);
    Object.defineProperty(audio, 'currentTime', { get: () => T / 1000 });
    audio.resume = async () => {};
    return audio;
  };

  window.REAL = (ms) => new Promise((ok) => realTimeout(ok, ms));
  window.STEP = async (ms) => {
    T += ms;
    for (const t of timers.filter((t) => t.at <= T)) {
      timers.splice(timers.indexOf(t), 1);
      t.f();
    }
    const now = frames;
    frames = [];
    for (const f of now) f(T);
    await REAL(0);
    for (const a of document.getAnimations()) {
      if (!born.has(a)) { born.set(a, T); a.pause(); }
      const t = T - born.get(a);
      if (t >= a.effect.getComputedTiming().endTime) a.finish(); else a.currentTime = t;
    }
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
  };
  window.SOUND = async (seconds) => { // everything played so far, as a 32-bit float WAV
    const made = await audio.startRendering(), n = Math.min(made.length, Math.round(seconds * RATE));
    const v = new DataView(new ArrayBuffer(44 + n * 8)), text = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
    text(0, 'RIFF'); v.setUint32(4, 36 + n * 8, true); text(8, 'WAVEfmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 3, true); v.setUint16(22, 2, true); v.setUint32(24, RATE, true);
    v.setUint32(28, RATE * 8, true); v.setUint16(32, 8, true); v.setUint16(34, 32, true);
    text(36, 'data'); v.setUint32(40, n * 8, true);
    const left = made.getChannelData(0), right = made.getChannelData(1);
    for (let i = 0; i < n; i++) {
      v.setFloat32(44 + i * 8, left[i], true);
      v.setFloat32(48 + i * 8, right[i], true);
    }
    await fetch('/sound', { method: 'POST', body: v.buffer });
  };
}

// ── ffmpeg ──
const finished = (p) => new Promise((ok, no) => {
  p.on('error', no);
  p.on('exit', (code) => (code ? no(Error('ffmpeg ' + code)) : ok()));
});
const encoder = (to) => spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-',
  '-vf', 'scale=1080:1920:in_range=pc:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd,unsharp=3:3:0.35:3:3:0,format=yuv420p',
  '-c:v', 'libx264', '-preset', 'medium', '-profile:v', 'high', '-crf', '15', '-maxrate', '20M', '-bufsize', '30M',
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', to], { stdio: ['pipe', 'inherit', 'inherit'] });
const joinSound = (silent, from, seconds) => spawn('ffmpeg', ['-y', '-v', 'error', '-i', silent, '-ss', String(from), '-i', join(WORK, 'sound.wav'),
  '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', `loudnorm=I=-14:TP=-1.5:LRA=11,afade=t=out:st=${(seconds - 1.2).toFixed(2)}:d=1.2`,
  '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-t', seconds.toFixed(3), '-movflags', '+faststart', OUT], { stdio: 'inherit' });

// ── the work ──
const server = createServer(answer);
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const page = await openChrome();
try {
  await page.send('Page.enable');
  await page.send('Runtime.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width: 432, height: 768, deviceScaleFactor: 2.5, mobile: false });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${ownClock})()` });
  await page.send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/wrapped2026-promo/play.html` });
  await page.run('new Promise((ok) => document.readyState === "complete" ? ok() : addEventListener("load", ok))');
  await page.run(`(async () => {
    const fonts = ['600 40px Cinzel', '500 40px Cinzel', '400 20px "IBM Plex Sans Thai"', '500 20px "IBM Plex Sans Thai"', '600 20px "IBM Plex Sans Thai"'];
    await Promise.all(fonts.map((f) => document.fonts.load(f, 'กลับมา Banno 2026')));
    await REAL(1500);
    for (let i = 0; i < 60; i++) await STEP(1000 / 60);
  })()`);
  if (!(await page.run('document.body.innerText')).includes('แตะจอเพื่อเริ่ม')) throw Error('the page did not get ready');
  await page.run('window.START = performance.now() / 1000; Promo.play().then(() => { window.DONE = true; }); REAL(2500)');

  const silent = join(WORK, 'silent.mp4'), film = STILLS.length ? null : encoder(silent), filmDone = film && finished(film);
  let n = 0;
  for (; n < FPS * LONGEST && !(await page.run('window.DONE')); n++) {
    await page.run('STEP(1000 / 60).then(() => STEP(1000 / 60))');
    const at = (n + 1) / FPS;
    if (film) {
      if (!film.stdin.write(await page.photo())) await new Promise((ok) => film.stdin.once('drain', ok));
    } else {
      for (const s of STILLS) if (Math.abs(s - at) < .5 / FPS) await writeFile(join(WORK, `at-${s}.jpg`), await page.photo());
    }
  }

  const seconds = n / FPS;
  console.log(`${n} frames, ${seconds.toFixed(2)} s`);
  if (page.errors.length) console.log('page errors:', page.errors);
  if (film) {
    film.stdin.end();
    await filmDone;
    const start = await page.run('START');
    await page.run(`SOUND(${start + seconds})`);
    await finished(joinSound(silent, start, seconds));
    console.log('made', OUT);
  }
} finally {
  page.close();
  server.close();
}
