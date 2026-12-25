// 3D card reveal: a holographic card lifts out of the photo, spins, lands in a burst of light.
// Three.js is loaded on demand from a free CDN; without WebGL a CSS version plays instead.
(function (g) {
  const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches && !/[?&]motion/.test(location.search);
  let threeP = null;
  const preload = () => (threeP ||= import(THREE_URL).catch(() => null));
  const hasGL = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })();
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const ease = { out: (t) => 1 - Math.pow(1 - t, 3), inOut: (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, back: (t) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2), in: (t) => t * t * t };
  const CW = 768, CH = 1024; // card texture, 3:4

  function rr(x, c, w, h, r) { x.beginPath(); x.moveTo(r, 0); x.arcTo(w, 0, w, h, r); x.arcTo(w, h, 0, h, r); x.arcTo(0, h, 0, 0, r); x.arcTo(0, 0, w, 0, r); x.closePath(); }
  function frontCanvas(img, d, extra) {
    const c = document.createElement('canvas'); c.width = CW; c.height = CH; const x = c.getContext('2d');
    rr(x, c, CW, CH, 54); x.save(); x.clip();
    const gr = x.createLinearGradient(0, 0, CW, CH); gr.addColorStop(0, '#fffaf0'); gr.addColorStop(.55, d.color || '#f4e6ff'); gr.addColorStop(1, '#d9d2ff');
    x.fillStyle = gr; x.fillRect(0, 0, CW, CH);
    x.globalAlpha = .5; for (let i = 0; i < 70; i++) { const px = (i * 197) % CW, py = (i * 331) % CH, s = 2 + (i % 4); x.fillStyle = '#fff'; x.beginPath(); x.arc(px, py, s, 0, 7); x.fill(); } x.globalAlpha = 1;
    const ir = img.width / img.height, w = CW * .86, h = w / ir; x.shadowColor = 'rgba(40,30,90,.25)'; x.shadowBlur = 30; x.shadowOffsetY = 12;
    x.drawImage(img, (CW - w) / 2 + (d.dx || 0) / 100 * w, 70, w, h); x.shadowColor = 'transparent';
    x.fillStyle = 'rgba(29,26,82,.9)'; x.textAlign = 'center';
    x.font = '700 58px Cinzel, serif'; x.fillText(d.name || '', CW / 2, CH - 150, CW - 80);
    x.font = '500 32px "IBM Plex Sans Thai", sans-serif'; x.fillText(d.th || '', CW / 2, CH - 98, CW - 80);
    x.font = '600 24px Outfit, sans-serif'; x.globalAlpha = .7; x.fillText(`BANNO'S DIARY · 2026${extra ? ' · ' + extra : ''}`, CW / 2, CH - 50); x.globalAlpha = 1;
    x.restore(); x.lineWidth = 10; x.strokeStyle = 'rgba(255,255,255,.9)'; rr(x, c, CW, CH, 54); x.stroke();
    return c;
  }
  function maskCanvas(img, d) {
    const c = document.createElement('canvas'); c.width = CW; c.height = CH; const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, CW, CH);
    const ir = img.width / img.height, w = CW * .86, h = w / ir;
    const m = document.createElement('canvas'); m.width = CW; m.height = CH; const mx = m.getContext('2d');
    mx.drawImage(img, (CW - w) / 2 + (d.dx || 0) / 100 * w, 70, w, h); mx.globalCompositeOperation = 'source-in'; mx.fillStyle = '#141414'; mx.fillRect(0, 0, CW, CH);
    x.filter = 'blur(6px)'; x.drawImage(m, 0, 0); x.filter = 'none';
    x.filter = 'blur(28px)'; x.fillStyle = 'rgba(0,0,0,.6)'; x.beginPath(); x.ellipse(CW / 2, CH - 110, CW * .42, 80, 0, 0, 7); x.fill(); x.filter = 'none'; // keep the title readable
    return c;
  }
  function backCanvas() {
    const c = document.createElement('canvas'); c.width = CW; c.height = CH; const x = c.getContext('2d');
    rr(x, c, CW, CH, 54); x.clip();
    const gr = x.createLinearGradient(0, 0, CW, CH); gr.addColorStop(0, '#2b2f86'); gr.addColorStop(.6, '#5a4dc4'); gr.addColorStop(1, '#a796f5'); x.fillStyle = gr; x.fillRect(0, 0, CW, CH);
    x.strokeStyle = 'rgba(255,216,115,.85)'; x.lineWidth = 6; rr(x, c, CW, CH, 54); x.stroke(); x.lineWidth = 2; x.strokeRect(40, 40, CW - 80, CH - 80);
    x.save(); x.translate(CW / 2, CH / 2 - 60); x.fillStyle = '#ffd873'; x.beginPath();
    for (let i = 0; i < 16; i++) { const r = i % 2 ? 46 : 150, a = i * Math.PI / 8 - Math.PI / 2; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.shadowColor = '#ffd873'; x.shadowBlur = 40; x.fill(); x.restore();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '700 64px Cinzel, serif'; x.fillText("Banno's Diary", CW / 2, CH - 230); x.font = '600 44px Cinzel, serif'; x.fillStyle = '#ffd873'; x.fillText('2026 · Wrapped', CW / 2, CH - 160);
    return c;
  }
  function glowCanvas(stops) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); const gr = x.createRadialGradient(128, 128, 0, 128, 128, 128); stops.forEach(([o, col]) => gr.addColorStop(o, col)); x.fillStyle = gr; x.fillRect(0, 0, 256, 256); return c; }
  function raysCanvas() {
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.translate(256, 256);
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, w = .05 + (i % 3) * .025; const gr = x.createRadialGradient(0, 0, 0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,240,200,.55)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); x.fillStyle = gr; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 256, a - w, a + w); x.closePath(); x.fill(); }
    return c;
  }

  const FRONT_FS = `
    uniform sampler2D map, uMask; uniform float uTime, uSweep, uHolo; uniform vec2 uTilt; varying vec2 vUv;
    vec3 hue(float h){ return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    void main(){
      vec4 base = texture2D(map, vUv); if (base.a < .02) discard;
      float h = vUv.x*1.2 + vUv.y*.8 + uTilt.x*1.6 + uTilt.y*.9 + uTime*.05;
      vec3 foil = hue(fract(h)) * .9 + .1;
      float edge = smoothstep(.0, .35, abs(vUv.y-.5)+abs(vUv.x-.5)*.6);
      float fm = texture2D(uMask, vUv).r;
      vec3 col = base.rgb + foil * uHolo * (.08 + .24*edge) * fm;
      float band = 1. - smoothstep(0., .09, abs(vUv.x*.8 + vUv.y*.6 - uSweep));
      col += vec3(1.,.97,.9) * band * .55;
      vec2 cell = floor(vUv*vec2(60.,80.)); float r = hash(cell);
      float tw = step(.965, r) * pow(max(0., sin(uTime*3. + r*40. + uTilt.x*8.)), 12.);
      col += vec3(1.) * tw * uHolo * 1.4 * (.35 + .65*fm);
      gl_FragColor = vec4(col, base.a);
    }`;
  const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
  const PTS_VS = `attribute float aSeed; attribute vec3 aCol; uniform float uTime, uSize; varying vec3 vCol; varying float vA;
    void main(){ vCol = aCol; vec4 mv = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mv;
      vA = .45 + .55*pow(max(0., sin(uTime*2.2 + aSeed*30.)), 3.); gl_PointSize = uSize * (1.2 + aSeed) * (6. / -mv.z); }`;
  const PTS_FS = `varying vec3 vCol; varying float vA; void main(){ vec2 p = gl_PointCoord - .5; float d = length(p);
      float s = max(0., 1. - d*2.); float cross = max(0., 1. - abs(p.x)*14.) * max(0., 1. - abs(p.y)*2.5) + max(0., 1. - abs(p.y)*14.) * max(0., 1. - abs(p.x)*2.5);
      float a = (pow(s, 3.) + cross*.6) * vA; if (a < .01) discard; gl_FragColor = vec4(vCol * a, a); }`;

  async function play(host, opts) {
    const d = opts.design, img = await loadImg(d.image);
    const THREE = (!reduce && hasGL) ? await preload() : null;
    if (!THREE) return cssPlay(host, opts, img);
    host.innerHTML = '';
    const W = () => host.clientWidth || innerWidth, H = () => host.clientHeight || innerHeight;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(W(), H()); renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, W() / H(), .1, 100); cam.position.z = 9;
    const tex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    const cardW = Math.min(2.6, 2 * 9 * Math.tan(17.5 * Math.PI / 180) * (W() / H()) * .62), cardH = cardW * CH / CW;

    const card = new THREE.Group(); scene.add(card);
    const uni = { map: { value: tex(frontCanvas(img, d, opts.serial)) }, uMask: { value: tex(maskCanvas(img, d)) }, uTime: { value: 0 }, uSweep: { value: -1 }, uHolo: { value: 0 }, uTilt: { value: new THREE.Vector2() } };
    const front = new THREE.Mesh(new THREE.PlaneGeometry(cardW, cardH), new THREE.ShaderMaterial({ uniforms: uni, vertexShader: VS, fragmentShader: FRONT_FS, transparent: true }));
    front.position.z = .012; card.add(front);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(cardW, cardH), new THREE.MeshBasicMaterial({ map: tex(backCanvas()), transparent: true }));
    back.rotation.y = Math.PI; back.position.z = -.012; card.add(back);

    const add = (cv, size, color) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(cv), color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); m.scale.set(size, size, 1); m.position.z = -.6; scene.add(m); return m; };
    const glow = add(glowCanvas([[0, 'rgba(255,240,210,1)'], [.25, 'rgba(255,210,140,.55)'], [.6, 'rgba(200,170,255,.18)'], [1, 'rgba(0,0,0,0)']]), cardH * 2.6, 0xffffff);
    const rays = new THREE.Mesh(new THREE.PlaneGeometry(cardH * 3.6, cardH * 3.6), new THREE.MeshBasicMaterial({ map: tex(raysCanvas()), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
    rays.position.z = -1.2; scene.add(rays);

    // particles: dust orbiting the card, exploding outward on landing
    const N = 700, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), seed = new Float32Array(N), col = new Float32Array(N * 3);
    const pal = [[1, .86, .45], [1, 1, 1], [.8, .72, 1], [.62, .94, 1]];
    for (let i = 0; i < N; i++) {
      const r = .3 + Math.random() * .5, a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1);
      pos.set([Math.sin(b) * Math.cos(a) * r, Math.sin(b) * Math.sin(a) * r, Math.cos(b) * r * .5], i * 3);
      const sp = 2.5 + Math.random() * 5; vel.set([Math.sin(b) * Math.cos(a) * sp, Math.sin(b) * Math.sin(a) * sp, Math.cos(b) * sp * .6], i * 3);
      seed[i] = Math.random(); col.set(pal[i % 4], i * 3);
    }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1)); pg.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    const pu = { uTime: { value: 0 }, uSize: { value: 0 } };
    const pts = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: pu, vertexShader: PTS_VS, fragmentShader: PTS_FS, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    scene.add(pts);

    // start pose: matches the card in the photo
    const unit = (2 * 9 * Math.tan(17.5 * Math.PI / 180)) / H();
    const f = opts.from; const start = f ? { x: (f.x + f.w / 2 - W() / 2) * unit, y: -(f.y + f.h / 2 - H() / 2) * unit, s: Math.max(.15, (f.w * unit) / cardW), rz: -(f.rot || 0) } : { x: 0, y: -4, s: .3, rz: 0 };
    card.position.set(start.x, start.y, 0); card.scale.setScalar(start.s); card.rotation.z = start.rz;

    const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e) => { const p = e.touches ? e.touches[0] : e; tilt.tx = (p.clientX / innerWidth - .5) * 2; tilt.ty = (p.clientY / innerHeight - .5) * 2; };
    addEventListener('pointermove', onMove); addEventListener('touchmove', onMove, { passive: true });
    const onOri = (e) => { if (e.gamma == null) return; tilt.tx = Math.max(-1, Math.min(1, e.gamma / 30)); tilt.ty = Math.max(-1, Math.min(1, (e.beta - 40) / 30)); };
    addEventListener('deviceorientation', onOri);
    const onResize = () => { renderer.setSize(W(), H()); cam.aspect = W() / H(); cam.updateProjectionMatrix(); };
    addEventListener('resize', onResize);

    let phase = 'rise', t0 = performance.now(), last = t0, exitT0 = 0, landedRes, exitRes, alive = true, burstT = -1;
    const landed = new Promise((r) => (landedRes = r));
    const RISE = 1.9;
    function frame(now) {
      if (!alive) return;
      if (!host.isConnected) return destroy();
      const step = Math.min(50, Math.max(0, now - last)) / 1000; last = now; // real time per frame: same speed at 30, 60 or 120 Hz
      const t = (now - t0) / 1000; uni.uTime.value = pu.uTime.value = t;
      tilt.x += (tilt.tx - tilt.x) * .06; tilt.y += (tilt.ty - tilt.y) * .06;
      if (phase === 'rise') {
        const k = Math.min(1, t / RISE), e = ease.inOut(k), lift = Math.sin(Math.PI * Math.min(1, k * 1.1));
        card.position.set(start.x * (1 - e), start.y * (1 - e), lift * 1.6);
        card.scale.setScalar(start.s + (1 - start.s) * ease.back(Math.min(1, k * 1.05)));
        card.rotation.set(-lift * .5, e * Math.PI * 4, start.rz * (1 - e));
        glow.material.opacity = e * .8; uni.uHolo.value = e;
        pu.uSize.value = 14 + 40 * e; pts.position.copy(card.position);
        if (k >= 1) { phase = 'idle'; burstT = t; landedRes(); }
      } else if (phase === 'idle') {
        const it = t - RISE;
        card.position.set(0, Math.sin(it * 1.3) * .06, 0);
        card.rotation.set(tilt.y * .28 + Math.sin(it * .9) * .05, tilt.x * .38 + Math.sin(it * .7) * .08, 0);
        uni.uTilt.value.set(card.rotation.y, card.rotation.x);
        uni.uSweep.value = ((it * .45) % 2.4) - .4;
        glow.material.opacity = .75 + Math.sin(it * 2) * .12; glow.scale.setScalar(cardH * (2.6 + Math.sin(it * 2) * .08));
        rays.material.opacity = Math.min(.55, it * .8); rays.rotation.z = it * .12;
      } else if (phase === 'exit') {
        const k = Math.min(1, (now - exitT0) / 850), e = ease.in(k);
        card.position.z = e * 8.5; card.rotation.y += 1.2 * step; glow.material.opacity *= Math.pow(.92, step * 60); rays.material.opacity *= Math.pow(.9, step * 60);
        pts.scale.setScalar(1 + e * 3); pts.position.z = e * 3;
        renderer.domElement.style.opacity = String(1 - Math.max(0, k - .6) / .4);
        if (k >= 1) { exitRes(); return destroy(); }
      }
      if (burstT >= 0) { // particles fly out and settle into a slow orbit
        const bt = t - burstT, p = pg.attributes.position.array, dmp = Math.exp(-bt * 2.2), dt = step, turn = .09 * step;
        for (let i = 0; i < N * 3; i += 3) { p[i] += vel[i] * dmp * dt; p[i + 1] += vel[i + 1] * dmp * dt; p[i + 2] += vel[i + 2] * dmp * dt * .5; const x = p[i], y = p[i + 1]; p[i] = x * Math.cos(turn) - y * Math.sin(turn); p[i + 1] = x * Math.sin(turn) + y * Math.cos(turn); }
        pg.attributes.position.needsUpdate = true; pts.position.lerp(new THREE.Vector3(0, 0, 0), .1);
      }
      renderer.render(scene, cam); requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    function destroy() {
      if (!alive) return; alive = false;
      removeEventListener('pointermove', onMove); removeEventListener('touchmove', onMove); removeEventListener('deviceorientation', onOri); removeEventListener('resize', onResize);
      const freeTex = (t) => { if (!t) return; if (t.image && t.image.width) { t.image.width = t.image.height = 0; } t.dispose(); };
      scene.traverse((o) => { o.geometry && o.geometry.dispose(); if (o.material) { freeTex(o.material.map); freeTex(o.material.uniforms?.map?.value); freeTex(o.material.uniforms?.uMask?.value); o.material.dispose(); } });
      renderer.dispose(); try { renderer.forceContextLoss(); } catch {} renderer.domElement.width = renderer.domElement.height = 0; renderer.domElement.remove();
    }
    return {
      gl: true, landed,
      skip() { if (phase === 'rise') t0 -= RISE * 1000; },
      exit() { if (phase === 'exit') return Promise.resolve(); phase = 'exit'; exitT0 = performance.now(); return new Promise((r) => (exitRes = r)); },
      destroy,
    };
  }

  // CSS fallback (no WebGL / reduced motion)
  function cssPlay(host, opts, img) {
    host.innerHTML = '';
    const wrap = document.createElement('div'); wrap.className = 'rv-css';
    const c = frontCanvas(img, opts.design, opts.serial); c.className = 'rv-card'; wrap.appendChild(c); host.appendChild(wrap);
    const f = opts.from, r = host.getBoundingClientRect();
    if (f && !reduce) { c.style.transform = `translate(${f.x + f.w / 2 - r.width / 2}px, ${f.y + f.h / 2 - r.height / 2}px) scale(${Math.max(.15, f.w / c.getBoundingClientRect().width)}) rotate(${(f.rot || 0) * 57.3}deg)`; }
    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('in')));
    const landed = new Promise((res) => setTimeout(res, reduce ? 50 : 1300));
    return { gl: false, landed, skip() {}, exit() { wrap.classList.add('away'); return new Promise((res) => setTimeout(() => { wrap.remove(); res(); }, reduce ? 50 : 600)); }, destroy() { wrap.remove(); } };
  }

  g.Reveal3D = { play, preload, hasGL };
})(window);
