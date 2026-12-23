(() => {
  'use strict';
  const SR = 16000, N = 512, WIN = 400, HOP = 160, MEL = 26, CEP = 9, WARP = [.84, .92, 1, 1.08, 1.16];
  let ctx;
  async function pcm(blob) {
    const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    ctx = ctx || new AC(1, SR, SR);
    const buf = await blob.arrayBuffer(), a = await new Promise((ok, no) => { const p = ctx.decodeAudioData(buf, ok, no); if (p && p.then) p.then(ok, no); });
    const c = a.numberOfChannels, x = new Float32Array(a.length);
    for (let k = 0; k < c; k++) { const d = a.getChannelData(k); for (let i = 0; i < x.length; i++) x[i] += d[i] / c; }
    if (a.sampleRate === SR) return x;
    const r = a.sampleRate / SR, y = new Float32Array(Math.floor(x.length / r)); for (let i = 0; i < y.length; i++) { const p = i * r, j = p | 0; y[i] = x[j] + ((x[j + 1] || 0) - x[j]) * (p - j); } return y;
  }
  function trim(x) {
    const F = 160, e = []; for (let i = 0; i + F <= x.length; i += F) { let s = 0; for (let j = 0; j < F; j++) s += x[i + j] * x[i + j]; e.push(Math.sqrt(s / F)); }
    const mx = Math.max(...e, 0); if (mx < .008) return null;
    const so = [...e].sort((a, b) => a - b), floor = so[so.length * .1 | 0], th = Math.max(mx * .06, Math.min(floor * 3, mx * .25)); let a = 0, b = e.length - 1; while (a < b && e[a] < th) a++; while (b > a && e[b] < th) b--;
    if (b - a < 12) return null;
    const y = x.slice(Math.max(0, a - 3) * F, Math.min(e.length, b + 4) * F); let p = 0; for (const v of y) p = Math.max(p, Math.abs(v)); return y.map(v => v / p);
  }
  const cos = Float32Array.from({length: N / 2}, (_, i) => Math.cos(2 * Math.PI * i / N)), sin = Float32Array.from({length: N / 2}, (_, i) => Math.sin(2 * Math.PI * i / N));
  function fft(re, im) {
    for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let l = 2; l <= N; l <<= 1) { const h = l >> 1, st = N / l; for (let i = 0; i < N; i += l) for (let j = 0; j < h; j++) { const c = cos[j * st], s = -sin[j * st], a = i + j, b = a + h, tr = re[b] * c - im[b] * s, ti = re[b] * s + im[b] * c; re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti; } }
  }
  const mel = f => 2595 * Math.log10(1 + f / 700), inv = m => 700 * (10 ** (m / 2595) - 1);
  const EDGES = WARP.map(w => Array.from({length: MEL + 2}, (_, i) => Math.min(8000, inv(mel(100) + (mel(6600) - mel(100)) * i / (MEL + 1)) * w) / SR * N));
  function mfcc(x, edges = EDGES[2]) {
    const out = [], re = new Float32Array(N), im = new Float32Array(N);
    for (let p = 0; p + WIN <= x.length; p += HOP) {
      re.fill(0); im.fill(0); for (let i = 0; i < WIN; i++) re[i] = (x[p + i] - .97 * (x[p + i - 1] || 0)) * (.54 - .46 * Math.cos(2 * Math.PI * i / (WIN - 1)));
      fft(re, im); const e = new Float32Array(MEL);
      for (let m = 0; m < MEL; m++) { let s = 0; for (let k = Math.ceil(edges[m]); k < edges[m + 2]; k++) { const w = k < edges[m + 1] ? (k - edges[m]) / (edges[m + 1] - edges[m]) : (edges[m + 2] - k) / (edges[m + 2] - edges[m + 1]); s += w * (re[k] * re[k] + im[k] * im[k]); } e[m] = Math.log(s + 1e-6); }
      const c = new Float32Array(CEP); for (let i = 0; i < CEP; i++) { let s = 0; for (let m = 0; m < MEL; m++) s += e[m] * Math.cos(Math.PI * i * (m + .5) / MEL); c[i] = s * (1 + 11 * Math.sin(Math.PI * i / 22)) / 12; } out.push(c);
    }

    const n = out.length; for (let i = 0; i < CEP; i++) { let m = 0, v = 0; for (const c of out) m += c[i]; m /= n; for (const c of out) v += (c[i] - m) ** 2; v = Math.sqrt(v / n) || 1; for (const c of out) c[i] = (c[i] - m) / v; }
    return out.map((c, t) => { const a = out[Math.max(0, t - 2)], b = out[Math.min(n - 1, t + 2)], o = new Float32Array(CEP * 2); for (let i = 0; i < CEP; i++) { o[i] = c[i]; o[CEP + i] = (b[i] - a[i]) * .8; } return o; });
  }
  function dtw(a, b) {
    const n = a.length, m = b.length, band = Math.max(20, Math.abs(n - m) + Math.max(n, m) * .22 | 0); let pr = new Float64Array(m + 1).fill(1e9), len = new Float64Array(m + 1); pr[0] = 0;
    for (let i = 1; i <= n; i++) { const cu = new Float64Array(m + 1).fill(1e9), cl = new Float64Array(m + 1), mid = i * m / n; for (let j = Math.max(1, mid - band | 0); j <= Math.min(m, mid + band); j++) { let d = 0; const x = a[i - 1], y = b[j - 1]; for (let k = 0; k < x.length; k++) d += (x[k] - y[k]) ** 2; d = Math.sqrt(d); const u = pr[j - 1] + d, v = pr[j] + d * 1.15, w = cu[j - 1] + d * 1.15; if (u <= v && u <= w) { cu[j] = u; cl[j] = len[j - 1] + 1; } else if (v <= w) { cu[j] = v; cl[j] = len[j] + 1; } else { cu[j] = w; cl[j] = cl[j - 1] + 1; } } pr = cu; len = cl; }
    return pr[m] / (len[m] || 1);
  }
  const peaks = x => Array.from({length: 60}, (_, i) => { let p = 0; const s = x.length / 60; for (let j = i * s | 0; j < (i + 1) * s; j++) p = Math.max(p, Math.abs(x[j])); return p; });
  window.HKScore = async (mine, std) => {
    const [x, y] = await Promise.all([pcm(mine), pcm(std)]), a = trim(x), b = trim(y); if (!a || !b) return null;

    const B = mfcc(b), cost = Math.min(...EDGES.map(e => dtw(B, mfcc(a, e)))), rt = a.length / b.length, slow = rt > 2.2 || rt < .45 ? 12 : 0;

    const v = Math.round(Math.min(100, 100 - (cost - 3) * 40) - slow);
    return {v: Math.max(5, v), cost, a: peaks(b), b: peaks(a)};
  };
})();
