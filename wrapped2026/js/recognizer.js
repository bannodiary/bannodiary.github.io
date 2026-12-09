// Sticker recognizer: finds the sticker in a photo (all designs share one layout),
// aligns it to the canonical frame, then compares color + face against every design.
(function (global) {
  const FW = 240, FH = 255;               // canonical frame (design art is 1884x2000)
  const FACE = { x0: 92, y0: 86, x1: 168, y1: 138 }; // eyes + mouth, in canonical px
  const COARSE = 128, FINE = 480;          // photo long side for search / refine

  const loadImage = (src) => new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src;
  });

  let scratch = null; // one reusable canvas: iOS Safari caps total canvas memory, and many short-lived canvases can exhaust it
  function pixels(img, w, h) {
    const c = scratch || (scratch = document.createElement('canvas')); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    if (!x) throw new Error('canvas-unavailable');
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
    return x.getImageData(0, 0, w, h).data;
  }
  function gray(d, n) {
    const g = new Float32Array(n);
    for (let i = 0, j = 0; i < n; i++, j += 4) g[i] = 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
    return g;
  }
  function blur(src, w, h, r) {
    if (r < 1) return src;
    const tmp = new Float32Array(w * h), out = new Float32Array(w * h), k = 2 * r + 1;
    for (let y = 0; y < h; y++) {
      let s = 0; const o = y * w;
      for (let x = -r; x <= r; x++) s += src[o + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        tmp[o + x] = s / k;
        s += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = -r; y <= r; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        out[y * w + x] = s / k;
        s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
      }
    }
    return out;
  }
  function edges(g, w, h, r) {
    const b = blur(g, w, h, 1), m = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, gx = b[i + 1] - b[i - 1], gy = b[i + w] - b[i - w];
      m[i] = Math.sqrt(gx * gx + gy * gy);
    }
    return blur(m, w, h, r);
  }
  // Opponent color channels: L, red-green, yellow-blue
  function lab(d, n) {
    const L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n);
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const r = d[j], g = d[j + 1], b = d[j + 2];
      L[i] = 0.299 * r + 0.587 * g + 0.114 * b; A[i] = r - g; B[i] = (r + g) / 2 - b;
    }
    return { L, A, B };
  }

  function sampleNN(P, w, h, x, y) {
    const xi = x | 0, yi = y | 0;
    return (xi < 0 || yi < 0 || xi >= w || yi >= h) ? NaN : P[yi * w + xi];
  }
  function sampleBL(P, w, h, x, y) {
    if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) return NaN;
    const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, i = yi * w + xi;
    return (P[i] * (1 - fx) + P[i + 1] * fx) * (1 - fy) + (P[i + w] * (1 - fx) + P[i + w + 1] * fx) * fy;
  }

  // Zero-mean, unit-norm template values at points
  function normVals(v) {
    let m = 0; for (const x of v) m += x; m /= v.length;
    let s = 0; const o = new Float32Array(v.length);
    for (let i = 0; i < v.length; i++) { o[i] = v[i] - m; s += o[i] * o[i]; }
    s = Math.sqrt(s) || 1; for (let i = 0; i < o.length; i++) o[i] /= s;
    return o;
  }

  // Affine T = [tx, ty, a, b, c, d]: photo = (tx + a*px + b*py, ty + c*px + d*py), p relative to frame center
  function corr(P, w, h, pts, tv, T, bil) {
    const [tx, ty, a, b, c, d] = T, smp = bil ? sampleBL : sampleNN;
    let sp = 0, spp = 0, stp = 0, n = 0, out = 0;
    for (let i = 0; i < tv.length; i++) {
      const px = pts[2 * i], py = pts[2 * i + 1];
      const v = smp(P, w, h, tx + a * px + b * py, ty + c * px + d * py);
      if (v !== v) { out++; continue; }
      sp += v; spp += v * v; stp += tv[i] * v; n++;
    }
    if (out > tv.length * 0.12 || n < 10) return -1;
    const den = Math.sqrt(Math.max(1e-9, spp - sp * sp / n));
    return stp / den * (n / tv.length);
  }

  class Recognizer {
    async init(designs, onProgress) {
      this.designs = designs;
      const N = FW * FH;
      this.tpl = [];
      let i = 0;
      for (const d of designs) {
        const img = await loadImage(d.image);
        const px = pixels(img, FW, FH);
        const c = lab(px, N);
        this.tpl.push({ id: d.id, ...c, E: edges(c.L, FW, FH, 1), Ec: edges(c.L, FW, FH, 4), alignOK: !d.altLayout });
        onProgress && onProgress(++i / designs.length);
      }
      // Union art mask (non-white anywhere)
      const mask = new Uint8Array(N);
      for (const t of this.tpl) for (let k = 0; k < N; k++) if (t.L[k] < 232) mask[k] = 1;
      this.mask = mask;
      const avg = (key) => {
        const a = new Float32Array(N); let m = 0;
        for (const t of this.tpl) if (t.alignOK) { m++; for (let k = 0; k < N; k++) a[k] += t[key][k]; }
        for (let k = 0; k < N; k++) a[k] /= m; return a;
      };
      const Ef = avg('E'), Ec = avg('Ec');
      const mk = (step, F) => {
        const pts = [], v = [];
        for (let y = step / 2; y < FH; y += step) for (let x = step / 2; x < FW; x += step) {
          const k = (y | 0) * FW + (x | 0); if (!mask[k]) continue;
          pts.push(x - FW / 2, y - FH / 2); v.push(F[k]);
        }
        return { pts: Float32Array.from(pts), tv: normVals(v) };
      };
      this.coarse = mk(9, Ec);
      this.fine = mk(3, Ef);
      // Classification points (step 2 over mask) and face points (every px in face box)
      const cp = [], fp = [];
      for (let y = 1; y < FH; y += 2) for (let x = 1; x < FW; x += 2) if (mask[y * FW + x]) cp.push(y * FW + x);
      for (let y = FACE.y0; y < FACE.y1; y++) for (let x = FACE.x0; x < FACE.x1; x++) fp.push(y * FW + x);
      this.cIdx = Int32Array.from(cp); this.fIdx = Int32Array.from(fp);
      // Discriminative pixels: where the designs' luminance disagree the most
      const al = this.tpl.filter(t => t.alignOK), dp = [];
      for (let k = 0; k < N; k++) {
        if (!mask[k]) continue;
        let m = 0, q = 0; for (const t of al) { m += t.L[k]; q += t.L[k] * t.L[k]; }
        m /= al.length; if (q / al.length - m * m > 30 * 30) dp.push(k);
      }
      this.dIdx = Int32Array.from(dp);
      for (const t of this.tpl) t.hist = hist(t.L, t.A, t.B, this.cIdx);
      return this;
    }

    async recognize(img, onStage, dense) {
      const tick = () => new Promise(r => { const m = new MessageChannel(); m.port1.onmessage = () => r(); m.port2.postMessage(0); });
      const W0 = img.naturalWidth || img.width, H0 = img.naturalHeight || img.height;
      const sz = (L) => { const k = L / Math.max(W0, H0); return [Math.round(W0 * k), Math.round(H0 * k)]; };
      const [cw, ch] = sz(COARSE), [fw, fh] = sz(FINE);
      const cpx = pixels(img, cw, ch), fpx = pixels(img, fw, fh);
      const Pc = edges(gray(cpx, cw * ch), cw, ch, 1);
      const Pf = edges(gray(fpx, fw * fh), fw, fh, 1);
      onStage && onStage('search'); await tick();

      // 1) coarse exhaustive search: scale (sticker width fraction), rotation, position
      const { pts, tv } = this.coarse, top = [];
      const minSide = Math.min(cw, ch);
      const np = tv.length, maxOut = np * 0.12;
      for (let f = 0.35; f <= 1.05; f *= dense ? 1.05 : 1.1) {
        const s = f * minSide / FW;
        for (let th = -21; th <= 21; th += dense ? 3 : 6) {
          const r = th * Math.PI / 180, a = s * Math.cos(r), b = s * Math.sin(r);
          for (let ty = (ch * 0.12) | 0; ty < ch * 0.88; ty += 2) for (let tx = (cw * 0.12) | 0; tx < cw * 0.88; tx += 2) {
            let sp = 0, spp = 0, stp = 0, out = 0;
            for (let i = 0; i < np; i++) {
              const px = pts[2 * i], py = pts[2 * i + 1];
              const x = (tx + a * px - b * py) | 0, y = (ty + b * px + a * py) | 0;
              if (x < 0 || y < 0 || x >= cw || y >= ch) { if (++out > maxOut) break; continue; }
              const v = Pc[y * cw + x]; sp += v; spp += v * v; stp += tv[i] * v;
            }
            if (out > maxOut) continue;
            const n = np - out, sc = stp / Math.sqrt(Math.max(1e-9, spp - sp * sp / n)) * (n / np);
            if (sc > 0) top.push([sc, tx, ty, a, -b, b, a]);
          }
        }
        await tick();
      }
      top.sort((p, q) => q[0] - p[0]);
      const seeds = [];
      for (const c of top) {
        if (seeds.length >= (dense ? 16 : 8)) break;
        if (seeds.every(s => Math.hypot(s[1] - c[1], s[2] - c[2]) > 4 || Math.abs(s[3] - c[3]) > 0.05)) seeds.push(c);
      }
      if (!seeds.length) return { found: false };
      onStage && onStage('refine'); await tick();

      // 2) refine each seed on the fine level with a 6-dof affine coordinate descent
      const k = fw / cw;
      let best = null;
      for (const s of seeds) {
        let T = [s[1] * k, s[2] * k, s[3] * k, s[4] * k, s[5] * k, s[6] * k];
        const res = this.descend(Pf, fw, fh, T);
        if (!best || res.score > best.score) best = res;
      }
      const align = best.score; this.lastSeeds = seeds;
      if (!dense && align < 0.55) {
        onStage && onStage('retry');
        const again = await this.recognize(img, onStage, true);
        if (again.found !== false && again.align > align) return again;
      }
      onStage && onStage('compare'); await tick();

      // 3) warp photo into the canonical frame and compare with every design
      const C = lab(fpx, fw * fh);
      const warp = (P) => {
        const o = new Float32Array(FW * FH), [tx, ty, a, b, c, d] = best.T;
        for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
          const px = x - FW / 2, py = y - FH / 2;
          const v = sampleBL(P, fw, fh, tx + a * px + b * py, ty + c * px + d * py);
          o[y * FW + x] = v === v ? v : 255;
        }
        return o;
      };
      const WL = warp(C.L), WA = warp(C.A), WB = warp(C.B);
      const ph = hist(WL, WA, WB, this.cIdx);
      const results = this.tpl.map((t, i) => {
        const l = ncc(WL, t.L, this.cIdx, 0, 0);
        const chroma = (ncc(WA, t.A, this.cIdx, 0, 0) + ncc(WB, t.B, this.cIdx, 0, 0)) / 2;
        let face = -1, dist = -1;
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) face = Math.max(face, ncc(WL, t.L, this.fIdx, dx, dy));
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) dist = Math.max(dist, ncc(WL, t.L, this.dIdx, dx, dy));
        return { id: t.id, design: this.designs[i], score: 0.5 * l + 1.0 * chroma + 1.0 * face + 1.5 * dist + 2.0 * inter(ph, t.hist), l, chroma, face, dist, hist: inter(ph, t.hist) };
      });
      results.sort((p, q) => q.score - p.score);
      const margin = results[0].score - results[1].score;
      return { found: align > 0.3, align, margin, confident: (align > 0.4 && margin > 0.05) || (align > 0.8 && margin > 0.025) || margin > 0.4, results, T: best.T, fw, fh, outline: this.coarse.pts, warpL: WL };
    }

    descend(P, w, h, T) {
      const { pts, tv } = this.fine;
      let cur = corr(P, w, h, pts, tv, T, true);
      const sc = Math.hypot(T[2], T[3]);
      let steps = [3, 3, 0.04 * sc, 0.04 * sc, 0.04 * sc, 0.04 * sc];
      for (let it = 0; it < 6; it++) {
        let moved = true, guard = 0;
        while (moved && guard++ < 25) {
          moved = false;
          for (let p = 0; p < 6; p++) for (const sg of [1, -1]) {
            const U = T.slice(); U[p] += sg * steps[p];
            const v = corr(P, w, h, pts, tv, U, true);
            if (v > cur) { cur = v; T = U; moved = true; }
          }
        }
        steps = steps.map(x => x / 2);
      }
      return { T, score: cur };
    }
  }

  // NCC between warped photo channel X and template channel Y over idx, template shifted by (dx,dy)
  function ncc(X, Y, idx, dx, dy) {
    const off = dy * FW + dx;
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, n = 0;
    for (let i = 0; i < idx.length; i++) {
      const k = idx[i], j = k + off; if (j < 0 || j >= Y.length) continue;
      const x = X[k], y = Y[j];
      sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; n++;
    }
    const cov = sxy - sx * sy / n, vx = sxx - sx * sx / n, vy = syy - sy * sy / n;
    return cov / Math.sqrt(Math.max(1e-6, vx * vy));
  }

  // Color histogram: 12 hue bins (weighted by chroma) + dark bin, normalized
  function hist(L, A, B, idx) {
    const h = new Float32Array(13); let tot = 0;
    for (let i = 0; i < idx.length; i++) {
      const k = idx[i], a = A[k], b = B[k], c = Math.hypot(a, b);
      if (L[k] < 55) { h[12] += 30; tot += 30; continue; }
      if (c < 22) continue;
      const bin = Math.floor(((Math.atan2(a, b) / Math.PI + 1) / 2) * 12) % 12;
      h[bin] += c; tot += c;
    }
    for (let i = 0; i < 13; i++) h[i] /= tot || 1;
    return h;
  }
  const inter = (p, q) => { let s = 0; for (let i = 0; i < p.length; i++) s += Math.min(p[i], q[i]); return s; };

  global.StickerRecognizer = Recognizer;
  global.StickerRecognizer.FRAME = { FW, FH };
})(window);
