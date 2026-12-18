// Test mode (?test): rapid-fire scanning. Camera shoots continuously (or on tap), or a batch of
// library photos runs back to back. Keeps a tally and a log, and the failed shots for sending back.
(function (g) {
  const MAX_KEEP = 40, CAP = 1200;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function open({ recognize, designs, seenAt = 0.45 }) {
    const el = document.createElement('section'); el.className = 'burst';
    el.innerHTML = `
      <video playsinline muted autoplay></video>
      <div class="cam-guide" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="bu-top">
        <div class="bu-tally"><b class="ok">0</b><span>มั่นใจ</span><b class="guess">0</b><span>เดา</span><b class="bad">0</b><span>ไม่เห็นการ์ด</span><b class="wrong">0</b><span>ผิดลาย</span><b class="crash">0</b><span>ล่ม</span></div>
        <label class="bu-expect">ลายที่ถืออยู่ <select><option value="">ไม่ระบุ</option>${designs.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select></label>
      </div>
      <div class="bu-last" hidden><canvas width="96" height="128"></canvas><div><b class="bu-name"></b><span class="bu-meta"></span></div></div>
      <ol class="bu-log"></ol>
      <div class="bu-bar">
        <button class="cam-side bu-close">ปิด</button>
        <button class="shutter bu-shot" aria-label="ถ่าย"><i></i></button>
        <button class="cam-side bu-auto">รัวอัตโนมัติ</button>
      </div>
      <div class="bu-tools">
        <label class="bu-batch">เลือกหลายรูป<input type="file" accept="image/*" multiple hidden></label>
        <button class="bu-save">บันทึกภาพที่ไม่มั่นใจ (0)</button>
        <button class="bu-copy">คัดลอกผล</button>
      </div>`;
    document.body.appendChild(el);
    const $ = (s) => el.querySelector(s), video = $('video');
    const cap = document.createElement('canvas'), thumb = $('.bu-last canvas').getContext('2d');
    const tally = { ok: 0, guess: 0, bad: 0, wrong: 0, crash: 0 }, log = [], kept = [];
    let stream = null, auto = false, busy = false, n = 0, alive = true;

    (async () => {
      try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false }); video.srcObject = stream; await video.play().catch(() => {}); }
      catch { el.classList.add('nocam'); $('.bu-shot').disabled = true; $('.bu-auto').disabled = true; }
    })();

    function verdict(r) {
      const want = $('.bu-expect select').value, top = r.results && r.results[0];
      if (r.error) return 'crash';
      if (!top || !(r.align >= seenAt)) return 'bad';
      if (want && top.id !== want) return 'wrong';
      return r.found !== false && r.confident ? 'ok' : 'guess';
    }
    async function run(source, label) {
      const t = performance.now(); let r;
      try { r = await recognize(source); } catch (e) { r = { found: false, error: String(e && e.message || e) }; }
      const ms = Math.round(performance.now() - t), v = verdict(r), top = r.results && r.results[0];
      tally[v]++; n++;
      const d = top && top.design, line = `#${n} ${v.toUpperCase()} ${d ? d.name : '—'} a=${r.align != null ? r.align.toFixed(2) : '–'} m=${r.margin != null ? r.margin.toFixed(2) : '–'} ${r.confident ? 'conf' : ''} ${ms}ms${r.error ? ' ERR ' + r.error : ''}${label ? ' · ' + label : ''}`;
      log.push(line);
      // thumbnail of what was shot
      const sw = source.width || source.naturalWidth, sh = source.height || source.naturalHeight, k = Math.max(96 / sw, 128 / sh);
      thumb.clearRect(0, 0, 96, 128); thumb.drawImage(source, (96 - sw * k) / 2, (128 - sh * k) / 2, sw * k, sh * k);
      $('.bu-last').hidden = false; $('.bu-last').className = 'bu-last ' + v;
      $('.bu-name').textContent = { ok: '✓ ', guess: '≈ ', bad: '✕ ', wrong: '≠ ', crash: '⚠ ' }[v] + (d ? d.name : 'หาไม่เจอ');
      $('.bu-meta').textContent = `align ${r.align != null ? r.align.toFixed(2) : '–'} · margin ${r.margin != null ? r.margin.toFixed(2) : '–'} · ${ms}ms`;
      for (const k2 of Object.keys(tally)) $('.bu-tally .' + k2).textContent = tally[k2];
      const li = document.createElement('li'); li.className = v; li.textContent = line; $('.bu-log').prepend(li);
      while ($('.bu-log').children.length > 30) $('.bu-log').lastChild.remove();
      if (v === 'ok') Sound.tick();
      if (v !== 'ok' && kept.length < MAX_KEEP) {
        const blob = await new Promise((res) => (source instanceof HTMLCanvasElement ? source : toCanvas(source)).toBlob(res, 'image/jpeg', .88));
        const ts = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
        kept.push(new File([blob], `burst-${v}_${ts}_${n}_a${r.align != null ? r.align.toFixed(2) : 'x'}_m${r.margin != null ? r.margin.toFixed(2) : 'x'}_${(r.results || []).slice(0, 3).map(x => x.id).join('-') || 'none'}.jpg`, { type: 'image/jpeg' }));
        $('.bu-save').textContent = `บันทึกภาพที่ไม่มั่นใจ (${kept.length})`;
      }
    }
    function toCanvas(img) { const c = document.createElement('canvas'); const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.min(1, CAP / Math.max(w, h)); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c; }
    function grab() {
      const vw = video.videoWidth, vh = video.videoHeight; if (!vw) return null;
      const k = Math.min(1, CAP / Math.max(vw, vh)); cap.width = Math.round(vw * k); cap.height = Math.round(vh * k);
      cap.getContext('2d').drawImage(video, 0, 0, cap.width, cap.height); return cap;
    }
    async function shot() {
      if (busy || !alive) return; const c = grab(); if (!c) return;
      busy = true; el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 150);
      try { await run(c); } finally { busy = false; }
    }
    async function loop() { while (auto && alive) { await shot(); await new Promise((r) => setTimeout(r, 250)); } }

    $('.bu-shot').onclick = shot;
    $('.bu-auto').onclick = () => { auto = !auto; $('.bu-auto').classList.toggle('on', auto); $('.bu-auto').textContent = auto ? 'หยุดรัว' : 'รัวอัตโนมัติ'; if (auto) loop(); };
    $('.bu-batch input').onchange = async (e) => {
      const files = [...e.target.files]; e.target.value = ''; auto = false; $('.bu-auto').classList.remove('on'); $('.bu-auto').textContent = 'รัวอัตโนมัติ';
      for (const [i, f] of files.entries()) {
        if (!alive) break; $('.bu-name').textContent = `กำลังทดสอบรูป ${i + 1}/${files.length}…`; $('.bu-last').hidden = false;
        const url = URL.createObjectURL(f), im = new Image(); im.src = url;
        try { await im.decode(); busy = true; await run(toCanvas(im), f.name); } catch { log.push(`โหลดรูปไม่ได้: ${f.name}`); } finally { busy = false; URL.revokeObjectURL(url); }
      }
    };
    $('.bu-save').onclick = async () => {
      if (!kept.length) return;
      if (navigator.canShare && navigator.canShare({ files: kept })) { try { await navigator.share({ files: kept, title: 'scan test' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      for (const f of kept) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); await new Promise((r) => setTimeout(r, 300)); }
    };
    $('.bu-copy').onclick = async () => {
      const txt = `Scan burst test · ${new Date().toLocaleString('th-TH')} · ${navigator.userAgent}\nมั่นใจ ${tally.ok} · เดา ${tally.guess} · ไม่เห็นการ์ด ${tally.bad} · ผิดลาย ${tally.wrong} · ล่ม ${tally.crash} (ลายที่ถือ: ${$('.bu-expect select').value || 'ไม่ระบุ'})\n` + log.join('\n');
      try { await navigator.clipboard.writeText(txt); $('.bu-copy').textContent = 'คัดลอกแล้ว ✓'; } catch { prompt('คัดลอกข้อความนี้', txt); }
      setTimeout(() => ($('.bu-copy').textContent = 'คัดลอกผล'), 1500);
    };
    $('.bu-close').onclick = () => { alive = false; auto = false; stream && stream.getTracks().forEach((t) => t.stop()); cap.width = cap.height = 0; el.remove(); Sound.reset && Sound.reset(); };
  }
  g.Burst = { open };
})(window);
