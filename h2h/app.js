(() => {
'use strict';
const T = window.THEME, V = window.BUILD, D = document;
const $ = (s, r = D) => r.querySelector(s), $$ = (s, r = D) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const el = h => { const t = D.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const MODS = [['home', '目錄', '章節目錄'], ['hangul', '40音', '40音'], ['sound', '音變', '音變'], ['word', '單詞', '單詞'], ['grammar', '語法', '語法'], ['sent', '句子', '句子'], ['fun', '興趣', '興趣練習'], ['game', '消消樂', '消消樂'], ['review', '複習', '複習']];
const NAME = Object.fromEntries(MODS.map(m => [m[0], m[2]]));
const LEARN = ['hangul', 'sound', 'word', 'grammar', 'sent'];
const MOD_OF = {h: 'hangul', p: 'sound', w: 'word', g: 'grammar', s: 'sent'};
const PER = {sound: 1, word: 5, grammar: 1, sent: 1}, CHUNK = {sound: 5, word: 10, grammar: 5, sent: 5};
const IV = [1, 3, 7, 15, 30];
const IC = {
  spk: '<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11"/></svg>',
  slow: '慢', down: '<svg viewBox="0 0 24 24"><path d="M5 9l7 7 7-7"/></svg>',
  mic: '<svg viewBox="0 0 24 24"><path d="M12 3a3 3 0 013 3v6a3 3 0 01-6 0V6a3 3 0 013-3zM5.5 11.5a6.5 6.5 0 0013 0M12 18v3"/></svg>',
  save: '<svg viewBox="0 0 24 24"><path d="M12 4v10M8 10.5l4 4 4-4M4.5 16v3.5h15V16"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M5 4h14v16H5zM12 8.500v7M8.500 12h7"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};


const KEY = `hk.${T.id}.progress`;
const today = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5);
const blank = () => ({v: 1, t: 0, days: {}, cards: {}, pool: {n: 0, day: 0}, chap: {}, sess: {}, last: {}, seen: {}, fun: {}, game: {}, tip: 0});
let S = blank();
(() => {
  let raw = null;
  try { raw = localStorage.getItem(KEY); if (raw) S = Object.assign(blank(), JSON.parse(raw)); }
  catch (e) { try { localStorage.setItem(KEY + '.bad', raw); const b = localStorage.getItem(KEY + '.bak'); if (b) S = Object.assign(blank(), JSON.parse(b)); } catch (_) {} }
  try { if (raw && !S.days[today()]) localStorage.setItem(KEY + '.bak', JSON.stringify(S)); } catch (e) {}
})();
function save() {
  S.t = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('手機空間不足，進度沒有存到，請先匯出存檔'); }
}

function merge(a, b) {
  const o = blank(), newer = (x, y) => !x ? y : !y ? x : ((y.t || 0) > (x.t || 0) ? y : x);
  const each = (k, f) => { for (const i of new Set([...Object.keys(a[k] || {}), ...Object.keys(b[k] || {})])) o[k][i] = f((a[k] || {})[i], (b[k] || {})[i]); };
  each('days', () => 1); each('cards', newer); each('sess', newer);
  each('chap', newer); each('fun', (x, y) => Math.max(x || 0, y || 0)); each('seen', (x, y) => Math.max(x || 0, y || 0));
  each('game', (x, y) => ({s: Math.max(x ? x.s : 0, y ? y.s : 0), p: Math.max(x ? x.p : 0, y ? y.p : 0)}));
  o.last = Object.assign({}, (a.t > b.t ? b : a).last, (a.t > b.t ? a : b).last);
  o.pool = {n: Math.max(a.pool.n, b.pool.n), day: Math.max(a.pool.day, b.pool.day)};
  o.tip = Math.max(a.tip || 0, b.tip || 0); o.t = Math.max(a.t, b.t);
  return o;
}

const POOLMAX = Math.max(...Object.keys(PER).map(k => Math.ceil(window.POOL[k] / PER[k])));
const released = m => Math.min(window.POOL[m] || 0, S.pool.n * (PER[m] || 0));
const newToday = m => S.pool.day === today() && S.pool.n <= Math.ceil((window.POOL[m] || 0) / (PER[m] || 1)) && PER[m] && (S.seen[m] || 0) < today() ? released(m) - Math.min(window.POOL[m], (S.pool.n - 1) * PER[m]) : 0;
function checkin() {
  const d = today(); let fresh = false;
  if (!S.days[d]) S.days[d] = 1;
  if (S.pool.day < d) { if (S.pool.n < POOLMAX) { S.pool.n++; fresh = true; } S.pool.day = d; M = {}; }
  save(); return fresh;
}
function grade(id, ok) {
  const d = today(), c = S.cards[id] || {s: -1, n: 0, w: 0, d: 0};
  if (ok) {
    if (c.f === d || c.s < 0) { c.s = 0; c.d = d + IV[0]; }
    else if (c.d <= d) { c.s = Math.min(c.s + 1, IV.length - 1); c.d = d + IV[c.s]; }
    c.so = 0;
  } else { c.w++; c.f = d; c.s = 0; c.d = d; c.so = Date.now() + 6e5; }
  c.n++; c.t = Date.now(); S.cards[id] = c;
}
const dueIds = (day = today(), soon = false) => Object.keys(S.cards).filter(i => MOD_OF[i[0]] && S.cards[i].d <= day && (soon || !S.cards[i].so || S.cards[i].so <= Date.now()));


const A = new Audio(); A.preservesPitch = A.webkitPreservesPitch = A.mozPreservesPitch = true;
const mem = new Map(); let seq = 0, endCur = null;
function h53(s) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const busy = new Map();
function audioURL(text) {
  const h = h53(text.trim());
  if (mem.has(h)) return Promise.resolve(mem.get(h));
  if (!busy.has(h)) busy.set(h, fetchAudio(h).finally(() => busy.delete(h)));
  return busy.get(h);
}
async function fetchAudio(h) {
  const p = `audio/${h.slice(0, 2)}/${h}.mp3`;
  let C = null, r = null;
  try { C = await caches.open(`hk-audio-${T.id}`); r = await C.match(p); } catch (e) {}
  if (!r) { r = await fetch(p); if (!r.ok) throw new Error('no audio'); if (C) C.put(p, r.clone()).catch(() => {}); }
  const u = URL.createObjectURL(await r.blob()); mem.set(h, u);
  if (mem.size > 90) { const k = mem.keys().next().value; URL.revokeObjectURL(mem.get(k)); mem.delete(k); }
  return u;
}
function stop() { seq++; A.pause(); if (endCur) { const f = endCur; endCur = null; f(false); } $$('.play,.tk.on').forEach(x => x.classList.remove('play', 'on')); }
async function playURL(u, rate, my) {
  if (my !== seq) return false;
  A.src = u; A.playbackRate = A.defaultPlaybackRate = rate;
  return new Promise(res => {
    endCur = res; A.onended = () => { endCur = null; res(true); }; A.onerror = () => { endCur = null; res(false); };
    A.play().catch(() => { endCur = null; res(false); });
  });
}
async function play(text, rate = 1, node) {
  stop(); const my = seq; if (node) node.classList.add(node.classList.contains('tk') ? 'on' : 'play');
  let ok = false;
  try { ok = await playURL(await audioURL(text), rate, my); } catch (e) { toast('讀音載入失敗，請檢查網路後再點一次'); }
  if (node && my === seq) node.classList.remove('play', 'on');
  return ok;
}
async function playTokens(box, rate) {
  stop(); const my = seq;
  for (const t of $$('.tk', box)) {
    if (my !== seq) return; t.classList.add('on');
    try { await playURL(await audioURL(t.dataset.say), rate, my); } catch (e) {}
    t.classList.remove('on'); if (my !== seq) return; await wait(rate < .8 ? 260 : 120);
  }
}
D.addEventListener('pointerdown', () => {
  if (!A.src) { A.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='; A.play().catch(() => {}); }
  try { navigator.storage.persist(); } catch (e) {}
}, {once: true, capture: true});


let M = {};
function load(mod) {
  if (M[mod]) return M[mod];
  return M[mod] = fetch(`data/${mod}.json?v=${V}`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => {
    if (mod === 'fun') return j;
    const m = {j, by: {}, ch: []};
    const add = (nm, items, dy) => { const c = {nm, items, key: items[0].id, dy}; m.ch.push(c); items.forEach(o => { m.by[o.id] = o; o._c = c; }); };
    j.chapters.forEach(c => add(c.nm, c.items));
    const d = j.daily.slice(0, released(mod)), n = CHUNK[mod];
    for (let i = 0; i < d.length; i += n) add(`每日新增 ${i / n + 1}`, d.slice(i, i + n), 1);
    return m;
  }).catch(e => { delete M[mod]; throw e; });
}


function masc(id, cls = '') {
  const u = `mascots/${id}.webp`;
  return `<div class="masc ${cls}" data-m="${id}" style="--img:url(${u})"><i class="sh"></i><div class="t"><div class="j">${[-9, -7, -5, -3, -1.5].map(z => `<img class="b" src="${u}" alt="" style="transform:translateZ(${z}px)">`).join('')}<img src="${u}" alt=""><i class="g"></i></div></div></div>`;
}
let tiltQ = 0;
D.addEventListener('pointermove', e => {
  if (tiltQ) return; tiltQ = requestAnimationFrame(() => {
    tiltQ = 0;
    for (const m of $$('.masc')) {
      const r = m.getBoundingClientRect(), x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / 190)), y = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / 260));
      m.style.setProperty('--ry', x * 27 + 'deg'); m.style.setProperty('--rx', -y * 20 + 'deg'); m.style.setProperty('--gx', x * 34); m.style.setProperty('--gy', y * 30);
    }
  });
}, {passive: true});
function hop(m, c = 'hop') { if (!m) return; m.classList.remove('hop', 'sad'); void m.offsetWidth; m.classList.add(c); setTimeout(() => m.classList.remove(c), c === 'sad' ? 1800 : 760); }


const COLORS = Object.values(T.mascots).map(m => m.color).concat('#ffffff');
let fxId = 0;
function fx(ok, mid, text, ms = ok ? 1300 : 1600, free) {
  const F = $('#fx'), my = ++fxId;
  F.className = `on ${ok ? 'win' : 'rain'}${free ? '' : ' tap'}`;
  F.innerHTML = `<canvas></canvas>${ok ? '' : '<i class="cloud" style="left:4%"></i><i class="cloud" style="left:36%;top:5%"></i><i class="cloud" style="right:4%;top:11%"></i>'}${masc(mid, 'who')}<div class="badge">${text || (ok ? '答對了' : '再想想')}</div>`;
  hop($('.masc', F), ok ? 'hop' : 'sad');
  const c = $('canvas', F), g = c.getContext('2d'), q = Math.min(2, devicePixelRatio || 1), W = c.width = innerWidth * q, H = c.height = innerHeight * q, t0 = performance.now();
  let P = [];
  if (!ok) for (let i = 0; i < 130; i++) P.push([Math.random() * W, Math.random() * H, (16 + Math.random() * 13) * q]);
  const boom = () => { const x = W * (.14 + Math.random() * .72), y = H * (.12 + Math.random() * .38), col = COLORS[Math.random() * COLORS.length | 0]; for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283, v = (3 + Math.random() * 6) * q; P.push([x, y, Math.cos(a) * v, Math.sin(a) * v, 1, Math.random() < .3 ? '#fff' : col]); } };
  let nb = 0;
  (function step(t) {
    if (my !== fxId) return;
    g.clearRect(0, 0, W, H);
    if (ok) {
      if ((t - t0) / 170 > nb && t - t0 < ms - 450) { nb++; boom(); }
      P = P.filter(p => p[4] > 0);
      for (const p of P) { p[0] += p[2]; p[1] += p[3]; p[2] *= .96; p[3] = p[3] * .96 + .13 * q; p[4] -= .019; g.globalAlpha = Math.max(0, p[4]); g.fillStyle = p[5]; g.beginPath(); g.arc(p[0], p[1], 3.4 * q, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    } else {
      g.strokeStyle = 'rgba(214,230,246,.85)'; g.lineWidth = 1.7 * q; g.beginPath();
      for (const p of P) { g.moveTo(p[0], p[1]); g.lineTo(p[0] - 3 * q, p[1] + 17 * q); p[1] += p[2]; if (p[1] > H) { p[1] = -20 * q; p[0] = Math.random() * W; } }
      g.stroke();
    }
    requestAnimationFrame(step);
  })(t0);
  const skip = new Promise(r => { F.onclick = () => { if (performance.now() - t0 > 300) r(); }; });
  return Promise.race([wait(ms), skip]).then(() => { if (my === fxId) { fxId++; F.className = ''; F.innerHTML = ''; } });
}
let toastT; function toast(s) { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }


const PUNCT = /^[ .,?!~…"'“”‘’()·:;、。]+|[ .,?!~…"'“”‘’()·:;、。]+$/g;
function toks(text, hl = []) {
  const mark = new Uint8Array(text.length);
  for (const h of hl) for (let i = text.indexOf(h); h && i >= 0; i = text.indexOf(h, i + 1)) mark.fill(1, i, i + h.length);
  let p = 0;
  return text.split(' ').map(w => { const at = p; p += w.length + 1; const s = w.replace(PUNCT, ''); return s ? `<span class="tk${mark.subarray(at, at + w.length).some(Boolean) ? ' red' : ''}" role="button" data-say="${esc(s)}">${esc(w)}</span>` : esc(w); }).join(' ');
}
const spk = t => `<button class="ic" data-play="${esc(t)}" aria-label="聽標準讀音">${IC.spk}</button>`;
const slw = t => `<button class="ic" data-slow="${esc(t)}" aria-label="慢速播放">${IC.slow}</button>`;
const exbox = (k, z, hl) => `<div class="exbox"><div class="exrow"><div class="ko">${toks(k, hl)}</div>${spk(k)}${slw(k)}</div><div class="exz">${esc(z)}</div></div>`;
let swiped = 0;
D.addEventListener('click', e => {
  if (Date.now() - swiped < 350) { e.stopPropagation(); e.preventDefault(); return; }
  const m = e.target.closest('.masc'); if (m) hop(m);
  const b = e.target.closest('[data-say],[data-play],[data-slow]'); if (!b) return;
  if (b.dataset.say) play(b.dataset.say, 1, b); else if (b.dataset.play) play(b.dataset.play, 1, b); else play(b.dataset.slow, .62, b);
}, true);


const rnd = seed => { let x = parseInt(h53(seed).slice(-7), 36) >>> 0; return () => ((x = Math.imul(x ^ (x >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); };
const shuf = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const SAME = [['ㅐ', 'ㅔ'], ['ㅒ', 'ㅖ'], ['ㅙ', 'ㅚ', 'ㅞ'], ['아버지', '아빠'], ['어머니', '엄마'], ['저녁', '밤']];
const clash = (a, b) => SAME.some(g => g.includes(a.ko) && g.includes(b.ko));
function others(m, o, n, f, r) {
  const out = [], used = new Set([f(o)]);
  for (const x of shuf(o._c.items, r).concat(shuf(Object.values(m.by), r))) { if (out.length >= n) break; if (x === o || used.has(f(x)) || clash(o, x)) continue; used.add(f(x)); out.push(f(x)); }
  return out;
}
const fsz = s => s.length <= 1 ? 'f1' : s.length <= 4 ? 'f2' : s.length <= 9 ? 'f3' : 'f4';
function quizOf(mod, m, o, rev, seed) {
  const r = rnd(o.id + seed); let ask, big, cls, right, bad, two = false;
  if (mod === 'hangul') {
    two = true;
    if (rev) { ask = '選出這個讀音的字母'; big = esc(o.ro); cls = 'f2'; right = o.ko; bad = others(m, o, 3, x => x.ko, r); }
    else { ask = '這個字母怎麼讀？'; big = o.ko; cls = 'f1'; right = o.ro; bad = others(m, o, 3, x => x.ro, r); }
  } else if (mod === 'word') {
    two = true;
    if (rev) { ask = '選出對應的韓語'; big = esc(o.zh); cls = o.zh.length > 5 ? 'f4' : 'f3'; right = o.ko; bad = others(m, o, 3, x => x.ko, r); }
    else { ask = '選出中文意思'; big = esc(o.ko); cls = fsz(o.ko); right = o.zh; bad = others(m, o, 3, x => x.zh, r); }
  } else if (mod === 'sound') { ask = '實際讀音是哪一個？'; big = esc(o.ko); cls = fsz(o.ko); right = `[${o.pr}]`; bad = o.bad.map(x => `[${x}]`); }
  else if (mod === 'grammar') { ask = '選出正確的語法'; big = `<div>${esc(o.q).replace('___', '<span class="blank">&nbsp;</span>')}<small>${esc(o.qz)}</small></div>`; cls = 'f4'; right = o.op[0]; bad = o.op.slice(1); }
  else {
    if (rev) { ask = '選出對應的韓語'; big = esc(o.zh); cls = 'f4'; right = o.ko; bad = others(m, o, 2, x => x.ko, r); }
    else { ask = '這句話是什麼意思？'; big = esc(o.ko); cls = 'f4'; right = o.zh; bad = others(m, o, 2, x => x.zh, r); }
  }
  return {ask, big, cls, two, opts: shuf([right, ...bad], r), right};
}
const filled = o => o.q.replace('___', o.op[0]);
const mainSay = (mod, o) => mod === 'hangul' ? o.say : mod === 'grammar' ? filled(o) : o.ko;


const mmss = t => `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`, qi = o => rnd(o.id + 'q')() * o.items.length | 0;
const TABS = {hangul: ['講解', '老師影片', '手寫', '跟讀'], word: ['講解', '手寫', '跟讀'], sound: ['講解', '規則影片', '手寫', '跟讀'], grammar: ['用法', '例句', '跟讀'], sent: ['講解', '跟讀'], song: ['詞語', '影片', '跟讀'], scene: ['詞語', '影片', '跟練']};
const iframe = (bv, p, t) => `<div class="vid"><iframe allow="autoplay; fullscreen; encrypted-media" allowfullscreen referrerpolicy="origin" sandbox="allow-scripts allow-same-origin allow-presentation allow-forms" src="https://player.bilibili.com/player.html?isOutside=true&bvid=${bv}&p=${p || 1}&t=${t || 0}&autoplay=1&danmaku=0&high_quality=1" title="講解影片"></iframe></div>`;
function pane(mod, m, o, tab, host) {
  const name = TABS[mod][tab]; stop(); stopRec();
  host.className = 'pane'; host.innerHTML = '';
  if (name === '手寫') return pad(host, o.ko, mod === 'hangul' ? o.say : o.ko);
  if (name === '跟讀' || name === '跟練') {
    const L = mod === 'hangul' ? [[o.say, '字母音'], [o.ex[0][0], o.ex[0][1]], [o.ex[1][0], o.ex[1][1]]] : mod === 'word' || mod === 'sound' ? [[o.ko, '單詞'], [o.ex, '例句']] : mod === 'grammar' ? [[o.ex, '例句'], [filled(o), '題目句']] : mod === 'sent' ? [[o.ko, '這一句'], [o.ex, '例句']] : o.items.map((l, i) => [l.ex, String(i + 1), l.exz, [l.hl]]);
    return follow(host, L);
  }
  if (name === '老師影片') { host.innerHTML = iframe(...o.v) + `<div class="wd" style="font-size:44px">${o.ko}<span class="pr">${esc(o.ro)}</span></div><div class="nt">${o._c.nm === '緊音' ? '老師在這一段一起講 ㄲ ㄸ ㅃ ㅆ ㅉ' : 'ㅊㅋㅌㅍ'.includes(o.ko) ? '老師在這一段一起講 ㅋ ㅌ ㅍ ㅊ' : 'ㅙㅞ'.includes(o.ko) ? '老師在這一段對比 ㅙ 和 ㅞ' : '影片會從老師講這個音的地方開始播'}</div><div class="say">${spk(o.say)}</div>`; host.classList.add('mid'); return; }
  if (name === '規則影片') { const R = m.j.rules[o.rule]; host.innerHTML = iframe(...R.v) + `<div class="zh"><b>${esc(R.nm)}</b></div><div class="nt">${esc(R.d)}</div>`; host.classList.add('mid'); return; }
  if (name === '影片') {
    const at = o._at == null ? o.t : Math.max(0, o._at - 2), nm = `<div class="zh"><b>${esc(o.show || `${o.artist}《${o.title}》`)}</b></div>`; o._at = null;
    host.innerHTML = o.bv ? iframe(o.bv, o.p, at) + nm + `<div class="row cue">${o.items.map((l, i) => l.at == null ? '' : `<button class="btn sm" data-i="${i}">${esc(l.ko)} <small>${mmss(l.at)}</small></button>`).join('')}</div>${o.vn ? `<div class="nt">${esc(o.vn)}</div>` : ''}` : nm + '<div class="nt">這首歌還沒有找到能播的影片</div>';
    host.onclick = e => { const x = e.target.closest('[data-i]'); if (x) { o._at = o.items[+x.dataset.i].at; pane(mod, m, o, tab, host); } };
    host.classList.add('mid'); return;
  }
  host.classList.add('mid');
  if (mod === 'hangul') host.innerHTML = `<div class="wd" style="font-size:clamp(66px,14dvh,104px)">${o.ko}<span class="pr">${esc(o.ro)}</span></div>
    <div class="say"><button class="btn sm" data-play="${o.say}">${IC.spk}讀音</button><button class="btn sm" data-play="${o.nm}">${IC.spk}${o.nm}</button><button class="btn sm" data-play="${o.sy}">${IC.spk}${o.sy}</button><button class="btn sm" data-slow="${o.say}">慢速</button></div>
    <div class="exbox nt" style="text-align:left">${esc(o.pos)}</div><div class="pair">${o.ex.map(x => `<button class="btn" data-play="${esc(x[0])}"><b>${esc(x[0])}</b>${esc(x[1])}</button>`).join('')}</div>`;
  else if (mod === 'word') host.innerHTML = `<div class="wd" style="font-size:${o.ko.length > 5 ? 42 : 64}px">${esc(o.ko)}${o.pr ? `<span class="pr">[${esc(o.pr)}]</span>` : ''}</div><div class="zh">${esc(o.zh)}</div><div class="say">${spk(o.ko)}${slw(o.ko)}</div>${exbox(o.ex, o.exz)}${o.nt ? `<div class="nt">${esc(o.nt)}</div>` : ''}`;
  else if (mod === 'sound') host.innerHTML = `<div class="wd" style="font-size:50px">${esc(o.ko)}<span class="pr">[${esc(o.pr)}]</span></div><div class="zh">${esc(o.zh)}</div><div class="say">${spk(o.ko)}${slw(o.ko)}<span class="pill">${esc(m.j.rules[o.rule].nm)}</span></div><div class="nt">${esc(o.ds)}</div>${exbox(o.ex, o.exz)}`;
  else if (mod === 'grammar') {
    if (tab === 0) host.innerHTML = `<div class="wd" style="font-size:${o.ko.length > 14 ? 25 : 32}px">${esc(o.ko)}</div><div class="zh">${esc(o.zh)}</div><div class="say">${spk(o.say)}${slw(o.say)}</div><dl class="kv" style="margin:0"><dt>用法</dt><dd>${esc(o.us)}</dd><dt>接續</dt><dd>${esc(o.cn)}</dd><dt>語氣</dt><dd class="lv">${o.lv.split('　').map(x => `<span>${esc(x)}</span>`).join('')}</dd></dl>`;
    else host.innerHTML = `<div class="wd" style="font-size:28px">${esc(o.ko)}</div>${exbox(o.ex, o.exz)}${exbox(filled(o), o.qz, [o.op[0]])}`;
  } else if (mod === 'sent') host.innerHTML = `<div class="wd" style="font-size:${o.ko.length > 13 ? 27 : 33}px;line-height:1.3">${toks(o.ko)}</div><div class="zh">${esc(o.zh)}</div><div class="say">${spk(o.ko)}${slw(o.ko)}</div><div class="nt">${esc(o.us)}</div>${exbox(o.ex, o.exz)}`;
  else {
    host.innerHTML = `<div class="nt">${esc(o.use || `${o.artist}《${o.title}》${o.titleZh === o.title ? '' : o.titleZh}`)}</div><div class="lines">${o.items.map((l, i) => `<div class="ln it" data-i="${i}" role="button" tabindex="0"><span class="red">${esc(l.ko)}</span><small>${esc(l.zh)}</small>${l.at == null ? '' : `<button class="at" data-at="${i}" aria-label="從 ${mmss(l.at)} 播放">▶ ${mmss(l.at)}</button>`}</div>`).join('')}</div><div class="gn"></div><div class="tag tip2">例句是原創；${mod === 'scene' ? '原句請點時間看片段' : o.items[0].at == null ? '這些詞歌裡都有唱到' : '點時間聽歌裡怎麼唱'}</div>`;
    const pick = i => { $$('.ln', host).forEach((x, k) => x.classList.toggle('on', k === i)); const l = o.items[i]; $('.gn', host).innerHTML = `<div class="nt">${l.w ? `歌裡唱 <b class="red">${esc(l.w)}</b>。` : ''}${esc(l.n)}</div>${exbox(l.ex, l.exz, [l.hl])}`; };
    pick(qi(o));
    host.onclick = e => {
      const t = e.target.closest('[data-at]'), l = e.target.closest('.ln');
      if (t) { o._at = o.items[+t.dataset.at].at; $$('.sub button', host.parentElement)[1].click(); }
      else if (l) { pick(+l.dataset.i); play(o.items[+l.dataset.i].ko); }
    };
    return;
  }
  host.onclick = null;
}


function cardView(box, mod, m, o, entry, opt) {

  const card = el('<section class="card"></section>'); box.replaceChildren(card); if (opt.dir) card.classList.add(opt.dir > 0 ? 'inR' : 'inL');
  swipe(card, opt.go);
  const reveal = auto => {
    card.innerHTML = `<div class="sub" role="tablist">${TABS[mod].map((t, i) => `<button role="tab" aria-selected="${!i}">${t}</button>`).join('')}</div><div class="pane"></div>`;
    const P = $('.pane', card);
    $$('.sub button', card).forEach((b, i) => b.onclick = () => { $$('.sub button', card).forEach((x, k) => x.setAttribute('aria-selected', k === i)); P.onclick = null; pane(mod, m, o, i, P); });
    pane(mod, m, o, 0, P);
    if (auto) play(say);
  };
  if (entry[1] >= 0) return reveal(false);
  const say = opt.say ? opt.say(o) : mainSay(mod, o);
  const q = opt.quiz ? opt.quiz(o) : quizOf(mod, m, o, opt.rev, opt.seed);
  card.innerHTML = `<div class="quiz"><div class="ask">${q.ask}</div><div class="big ${q.cls}">${q.big}</div><div class="opts ${q.two ? 'two' : ''}">${q.opts.map(x => `<button class="opt${mod === 'sound' ? ' pn' : ''}">${esc(x)}</button>`).join('')}</div></div>`;
  $$('.opt', card).forEach((b, i) => b.onclick = async () => {
    const ok = q.opts[i] === q.right; $('.opts', card).classList.add('done');
    b.classList.add(ok ? 'r' : 'w'); if (!ok) $$('.opt', card)[q.opts.indexOf(q.right)].classList.add('r');
    entry[1] = ok ? 1 : 0; opt.answer(ok); audioURL(say).catch(() => {});
    await wait(ok ? 160 : 520); if (!card.isConnected) return;
    await fx(ok, opt.mid); if (card.isConnected) reveal(true);
  });
}
function swipe(node, go) {
  let x0 = 0, y0 = 0, on = 0, id = -1;
  node.addEventListener('pointerdown', e => { if (e.target.closest('canvas,input,iframe')) return; x0 = e.clientX; y0 = e.clientY; on = 1; id = e.pointerId; });
  node.addEventListener('pointermove', e => {
    if (!on || e.pointerId !== id) return; const dx = e.clientX - x0, dy = e.clientY - y0;
    if (on === 1) { if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { on = 0; return; } if (Math.abs(dx) > 12) { on = 2; try { node.setPointerCapture(id); } catch (_) {} } }
    if (on === 2) node.style.transform = `translateX(${dx}px) rotate(${dx / 34}deg)`;
  });
  const end = e => { if (!on || e.pointerId !== id) return; const dx = e.clientX - x0, was = on; on = 0; node.style.transform = ''; if (was === 2) { swiped = Date.now(); if (e.type === 'pointerup' && Math.abs(dx) > 55) go(dx < 0 ? 1 : -1); } };
  node.addEventListener('pointerup', end); node.addEventListener('pointercancel', end);
}


function pad(host, text, say, compact) {
  const ch = [...text.replace(/[^가-힣ㄱ-ㅣ]/g, '')], ink = ch.map(() => []); let cur = 0, ghost = true;
  const w = el(`<div class="pad">${ch.length > 1 ? `<div class="cells">${ch.map((c, i) => `<button data-i="${i + 1}">${c}</button>`).join('')}</div>` : ''}<div class="cv"><canvas aria-label="手寫區"></canvas></div><div class="row"><button class="btn sm" data-a="g">隱藏描紅</button><button class="btn sm" data-a="c">清空重寫</button>${compact ? '' : `<button class="btn sm" data-a="s">${IC.spk}聽讀音</button>`}</div></div>`);
  host.append(w); const cv = $('canvas', w), g = cv.getContext('2d'); let n = 0, q = 1;
  const paint = () => {
    g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, n, n);
    g.strokeStyle = 'rgba(216,69,59,.42)'; g.lineWidth = 1.4; g.setLineDash([7, 6]); g.beginPath(); g.moveTo(n / 2, 0); g.lineTo(n / 2, n); g.moveTo(0, n / 2); g.lineTo(n, n / 2); g.stroke(); g.setLineDash([]);
    if (ghost) { g.fillStyle = 'rgba(216,69,59,.24)'; g.font = `${n * .8}px Trace,"Malgun Gothic","Apple SD Gothic Neo",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const b = g.measureText(ch[cur]); g.fillText(ch[cur], n / 2 + (b.actualBoundingBoxLeft - b.actualBoundingBoxRight) / 2, n / 2 + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2); }
    g.strokeStyle = '#4a3a33'; g.lineWidth = Math.max(6, n / 26); g.lineCap = g.lineJoin = 'round';
    for (const s of ink[cur]) { g.beginPath(); g.moveTo(s[0][0] * n, s[0][1] * n); if (s.length === 1) g.lineTo(s[0][0] * n + .1, s[0][1] * n); for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i]; g.quadraticCurveTo(a[0] * n, a[1] * n, (a[0] + b[0]) / 2 * n, (a[1] + b[1]) / 2 * n); } g.stroke(); }
    $$('.cells button', w).forEach((b, i) => b.classList.toggle('on', i === cur));
    const c = $('.cells', w); if (c) c.classList.toggle('hide', !ghost);
  };
  const size = () => { const r = $('.cv', w).getBoundingClientRect(); n = Math.floor(Math.max(90, Math.min(r.width, r.height) - 4)); q = Math.min(3, devicePixelRatio || 1); cv.width = cv.height = n * q; cv.style.width = cv.style.height = n + 'px'; paint(); };
  if (window.ResizeObserver) new ResizeObserver(() => cv.isConnected && size()).observe($('.cv', w)); else requestAnimationFrame(size);
  D.fonts.load('40px Trace', text).then(() => cv.isConnected && paint()).catch(() => {});
  let on = null; const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); on = [pt(e)]; ink[cur].push(on); paint(); });
  cv.addEventListener('pointermove', e => { if (!on) return; for (const x of (e.getCoalescedEvents ? e.getCoalescedEvents() : [e])) on.push(pt(x)); paint(); });
  const up = () => { on = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('touchmove', e => e.preventDefault(), {passive: false}); cv.addEventListener('touchstart', e => e.preventDefault(), {passive: false});
  $$('.cells button', w).forEach((b, i) => b.onclick = () => { cur = i; paint(); });
  const gb = $('[data-a=g]', w), lab = () => { if (compact) gb.classList.toggle('on', ghost); else gb.textContent = ghost ? '隱藏描紅' : '顯示描紅'; gb.setAttribute('aria-pressed', ghost); paint(); };
  gb.onclick = () => { ghost = !ghost; lab(); };
  $('[data-a=c]', w).onclick = () => { ink[cur].length = 0; paint(); };
  if (!compact) $('[data-a=s]', w).onclick = e => play(say, 1, e.currentTarget);
  else { ghost = false; gb.textContent = '描紅'; gb.classList.remove('sm'); const cb = $('[data-a=c]', w); cb.textContent = '清空'; cb.classList.remove('sm'); compact.append(gb, cb); $('.row', w).remove(); lab(); }
  return {show() { ghost = true; lab(); }};
}


let rec = null;
function stopRec() { if (rec) { rec.cancel = true; try { rec.m.stop(); } catch (e) {} rec.s.getTracks().forEach(t => t.stop()); rec = null; } }
function follow(host, L) {
  let cur = 0, mine = null; host.classList.add('mid');
  const draw = () => {
    const [k, , z, hl] = L[cur]; mine = null;
    host.innerHTML = `${L.length > 1 ? `<div class="row">${L.map((l, i) => `<button class="btn sm${i === cur ? ' on' : ''}" data-l="${i}">${esc(l[1])}</button>`).join('')}</div>` : ''}<div class="fl-line">${toks(k, hl)}</div>${z ? `<div class="exz" style="text-align:center">${esc(z)}</div>` : ''}
      <div class="fl-btns"><button class="btn" data-a="std">${IC.spk}整句標準</button><button class="btn" data-a="wd">逐字讀音</button><button class="btn" data-a="sl">慢速逐字</button><button class="btn" data-a="cmp" disabled>對比回放</button></div>
      <button class="btn pri rec" data-a="rec">${IC.mic}按一下開始跟讀</button><div class="score"><span class="tag">錄完會打分，也能和標準音對比</span></div>`;
  };
  draw();
  const go = async () => {
    const b = $('[data-a=rec]', host);
    if (rec) { try { rec.m.stop(); } catch (e) {} return; }
    stop();
    if (!navigator.mediaDevices || !window.MediaRecorder) return toast('這個瀏覽器不能錄音，請用 Safari 或 Chrome 打開');
    let s; try { s = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true}}); } catch (e) { return toast('沒有麥克風權限，請在瀏覽器設定裡允許'); }
    if (!host.isConnected) return s.getTracks().forEach(t => t.stop());
    const m = new MediaRecorder(s), chunks = [], me = rec = {m, s, cancel: false}; const k = L[cur][0];
    m.ondataavailable = e => e.data.size && chunks.push(e.data);
    m.onstop = async () => {
      s.getTracks().forEach(t => t.stop()); if (rec === me) rec = null; if (me.cancel || !host.isConnected) return;
      b.classList.remove('live'); b.innerHTML = IC.mic + '再讀一次';
      const box = $('.score', host); box.innerHTML = '<span class="tag">打分中…</span>';
      const blob = new Blob(chunks, {type: m.mimeType}); if (mine) URL.revokeObjectURL(mine); mine = URL.createObjectURL(blob); $('[data-a=cmp]', host).disabled = false;
      try {
        await script('score.js'); const r = await window.HKScore(blob, await (await fetch(await audioURL(k))).blob());
        if (!host.isConnected) return;
        if (!r) { box.innerHTML = '<span class="nt">沒有聽到聲音，靠近手機再讀一次</span>'; return; }
        const v = r.v, col = v >= 80 ? '#3d9a5f' : v >= 60 ? '#e3a008' : '#d8453b';
        box.innerHTML = `<div class="ring" style="--v:${v};--sc:${col}"><span>${v}</span></div><div><canvas class="wave" width="360" height="124" aria-hidden="true"></canvas><div class="tag">${v >= 85 ? '很接近標準音' : v >= 70 ? '不錯，再順一點' : v >= 55 ? '再聽一次慢速，跟著讀' : '先逐字練，再讀整句'}</div></div>`;
        const g = $('canvas', box).getContext('2d'); const line = (p, y, c) => { g.fillStyle = c; p.forEach((x, i) => g.fillRect(i * 6, y - x * 28, 4, Math.max(2, x * 56))); }; line(r.a, 30, getComputedStyle(D.body).getPropertyValue('--deep')); line(r.b, 94, col);
        if (v >= 80) hop($('.head .masc'));
      } catch (e) { box.innerHTML = '<span class="nt">這次沒能打分，可以先用對比回放聽聽看</span>'; }
    };
    m.start(); b.classList.add('live'); b.innerHTML = IC.mic + '讀完按一下停止';
    setTimeout(() => { if (rec === me) try { m.stop(); } catch (e) {} }, 3500 + k.length * 420);
  };
  host.onclick = async e => {
    const l = e.target.closest('[data-l]'), a = e.target.closest('[data-a]'); if (l) { stopRec(); stop(); cur = +l.dataset.l; return draw(); } if (!a) return;
    const k = L[cur][0];
    if (a.dataset.a === 'std') play(k, 1, a); if (a.dataset.a === 'wd') playTokens($('.fl-line', host), 1); if (a.dataset.a === 'sl') playTokens($('.fl-line', host), .62);
    if (a.dataset.a === 'rec') go();
    if (a.dataset.a === 'cmp' && mine) { if (await play(k)) { await wait(250); const my = seq; await playURL(mine, 1, my); } }
  };
}
const scripts = {}; const script = u => scripts[u] || (scripts[u] = new Promise((ok, no) => { const s = D.createElement('script'); s.src = u + '?v=' + V; s.onload = ok; s.onerror = () => { delete scripts[u]; no(); }; D.head.append(s); }));


const view = $('#view'); let page = '';
function paintTheme(p) { const m = T.mascots[T.pages[p]]; const r = D.documentElement.style; r.setProperty('--c', m.color); r.setProperty('--deep', m.deep); r.setProperty('--soft', m.soft); const t = $('meta[name=theme-color]'); if (t) t.content = m.soft; }
function tabs() { const n = dueIds(today(), true).length; $('#tabs').innerHTML = MODS.map(m => `<button data-p="${m[0]}"${m[0] === page ? ' aria-current="page"' : ''}>${m[1]}${m[0] === 'review' && n ? `<span class="n">${n > 99 ? '99+' : n}</span>` : ''}</button>`).join(''); }
$('#tabs').onclick = e => { const b = e.target.closest('button'); if (b) nav(b.dataset.p); };
let into = 0;
function nav(p) { if (location.hash === '#' + p) route(); else if (p === page && location.hash.includes('/')) up(p); else location.hash = p; }
function enter(p) { into = 1; location.hash = p; }
function up(p) { if (into) { into = 0; history.back(); } else location.replace('#' + p); }
async function route() {
  const [p, sub] = location.hash.slice(1).split('/'); page = NAME[p] ? p : 'home'; if (!sub) into = 0; stop(); stopRec(); closeSheet(1); fxId++; $('#fx').className = ''; $('#fx').innerHTML = '';
  paintTheme(page); tabs(); view.replaceChildren();
  try { await ({home, fun, game, review}[page] || (() => learn(page)))(sub); }
  catch (e) { console.error(e); view.innerHTML = `<div class="clr">${masc(T.pages[page])}<div class="zh">內容載入失敗，請檢查網路</div><button class="btn pri">再試一次</button></div>`; $('.btn', view).onclick = route; }
}
function head(p, title, done, total, onTitle) {
  const h = el(`<header class="head">${masc(T.pages[p])}<button class="ttl"${onTitle ? '' : ' disabled'}><b><span>${esc(title)}</span>${onTitle ? IC.down : ''}</b><div class="bar"><i></i></div></button><span class="cnt"></span></header>`);
  h.set = (d, t) => { $('.bar i', h).style.width = (t ? d / t * 100 : 0) + '%'; $('.cnt', h).textContent = `${d}/${t}`; }; h.set(done, total);
  if (onTitle) $('.ttl', h).onclick = onTitle; return h;
}
const navRow = go => { const n = el('<div class="navr"><button class="btn">‹ 上一張</button><button class="btn pri">下一張 ›</button></div>'); const [a, b] = $$('button', n); a.onclick = () => go(-1); b.onclick = () => go(1); return n; };

function home() {
  const cnt = {}; for (const i in S.cards) { const m = MOD_OF[i[0]]; if (m) cnt[m] = (cnt[m] || 0) + 1; }
  const lv = Object.values(S.game), due = dueIds(today(), true).length, nd = Object.keys(S.days).length;
  view.innerHTML = `<div class="stat"><span class="pill ok">今日已打卡 ✓</span><span class="pill">累計 <b>${nd}</b> 天</span></div><div class="hero">${masc(T.main)}</div><div class="mods">${MODS.slice(1).map(([k, , nm]) => {
    const t = LEARN.includes(k) ? window.TOTAL[k] + released(k) : 0, c = cnt[k] || 0, m = T.pages[k], w = newToday(k);
    const sub = t ? `${c}/${t}` : k === 'game' ? `${lv.length} 關　${lv.reduce((a, x) => a + x.s, 0)} 星` : k === 'review' ? `今天 ${due} 張` : '歌曲 動畫 韓劇';
    return `<button class="mod" data-p="${k}" style="--p:${t ? c / t : 0};--mc:${T.mascots[m].color};--md:${T.mascots[m].deep}"><img src="mascots/${m}s.webp" alt=""><span><b>${nm}</b><small>${sub}</small></span>${w ? `<i class="new">新 +${w}</i>` : k === 'review' && due ? '<i class="new go">先複習</i>' : ''}</button>`;
  }).join('')}</div><div class="home-foot"><button class="btn sm" data-a="save">${IC.save}存檔</button><button class="btn sm" data-a="add">${IC.plus}加到桌面</button></div>`;
  $$('.mod', view).forEach(b => b.onclick = () => nav(b.dataset.p));
  $('[data-a=save]', view).onclick = saveSheet; $('[data-a=add]', view).onclick = addSheet;
}


async function learn(mod, key, restart) {
  const m = await load(mod); if (page !== mod) return;
  const sk = c => mod + ':' + c.key;
  const ch = m.ch.find(c => c.key === (key || S.last[mod])) || m.ch.find(c => !S.chap[sk(c)]) || m.ch[0], K = sk(ch);
  S.last[mod] = ch.key; if (ch.dy) S.seen[mod] = today();
  let ss = S.sess[K]; if (!ss || restart) ss = S.sess[K] = {q: ch.items.map(o => [o.id, -1]), i: 0};
  for (const o of ch.items) if (!ss.q.some(e => e[0] === o.id)) { ss.q.push([o.id, -1]); ss.fin = 0; }
  const put = () => { ss.t = Date.now(); save(); }; put();
  const got = () => ch.items.filter(o => ss.q.some(e => e[0] === o.id && e[1] === 1)).length;
  const H = head(mod, ch.nm, got(), ch.items.length, () => chapters(mod, m, ch)), box = el('<div style="flex:1;min-height:0;display:flex;flex-direction:column"></div>');
  view.replaceChildren(H, box);
  if (ss.fin) return firm(mod, m, ch, ss, box, H, put);
  const go = d => {
    stop(); stopRec();
    if (d < 0) { if (!ss.i) return toast('已經是第一張'); ss.i--; }
    else if (ss.i < ss.q.length - 1) ss.i++;
    else { const k = ss.q.findIndex((e, i) => e[1] < 0 && !ss.q.slice(i + 1).some(x => x[0] === e[0])); if (k >= 0 && k !== ss.i) { ss.i = k; toast('還有沒答的卡'); } else if (k === ss.i) return toast('先選一個答案'); else { ss.fin = 1; ss.c = 0; ss.cr = {}; put(); return learn(mod, ch.key); } }
    put(); show(d);
  };
  const show = d => {
    const e = ss.q[ss.i], o = m.by[e[0]], again = ss.q.slice(0, ss.i).some(x => x[0] === e[0]);
    cardView(cardBox, mod, m, o, e, {dir: d, go, rev: again && mod !== 'sound' && mod !== 'grammar', seed: ss.i, mid: T.pages[mod], answer(ok) {
      grade(o.id, ok); if (!ok) ss.q.splice(Math.min(ss.i + 4, ss.q.length), 0, [o.id, -1]);
      put(); H.set(got(), ch.items.length); hop($('.masc', H), ok ? 'hop' : 'sad'); tabs();
    }});
  };
  const cardBox = el('<div style="flex:1;min-height:0;display:flex"></div>'); box.append(cardBox, navRow(go)); show(0);
}
function chapters(mod, m, cur) {
  const mk = c => { const k = mod + ':' + c.key, s = S.sess[k], n = c.items.filter(o => S.cards[o.id]).length; return `<button class="ch${c === cur ? ' on' : ''}${S.chap[k] ? ' done' : ''}" data-k="${c.key}">${esc(c.nm)}<small>${S.chap[k] ? '已完成 ✓' : n || s ? `學過 ${n}/${c.items.length}` : `${c.items.length} 張`}</small></button>`; };
  const d = m.ch.filter(c => c.dy).reverse();
  sheet(`<h2>${NAME[mod]}<button class="ic" data-x aria-label="關閉">${IC.x}</button></h2>${d.length ? `<div class="chs" style="margin-bottom:12px">${d.map(mk).join('')}</div>` : ''}<div class="chs">${m.ch.filter(c => !c.dy).map(mk).join('')}</div>`, b => {
    $$('.ch', b).forEach(x => x.onclick = () => { closeSheet(); learn(mod, x.dataset.k, !!S.chap[mod + ':' + x.dataset.k]); });
  });
}

function firm(mod, m, ch, ss, box, H, put) {
  const n = ch.items.length;
  if (ss.c >= n) {
    const ok = Object.values(ss.cr).filter(Boolean).length, first = !S.chap[mod + ':' + ch.key]; S.chap[mod + ':' + ch.key] = {t: Date.now()}; put();
    const nx = m.ch.slice(m.ch.indexOf(ch) + 1).find(c => !S.chap[mod + ':' + c.key]) || m.ch.find(c => !S.chap[mod + ':' + c.key]);
    box.innerHTML = `<div class="card"><div class="clr">${masc(T.pages[mod])}<div class="zh"><b>${esc(ch.nm)}</b> 學完了</div><div class="say"><span class="pill ok">記住 <b>${ok}</b></span><span class="pill">還沒記住 <b>${n - ok}</b></span></div><div class="nt">明天會出現在複習裡</div><div class="col" style="width:80%">${nx ? `<button class="btn pri" data-a="n">下一章：${esc(nx.nm)}</button>` : ''}<button class="btn" data-a="r">這一章再學一次</button></div></div></div>`;
    H.set(n, n); if (first) fx(true, T.pages[mod], '完成一章', 2200, 1);
    if (nx) $('[data-a=n]', box).onclick = () => learn(mod, nx.key); $('[data-a=r]', box).onclick = () => learn(mod, ch.key, true); return;
  }
  const o = ch.items[ss.c], say = mod === 'grammar' ? o.say : mainSay(mod, o), write = mod === 'hangul' || mod === 'word' || mod === 'sound', ans = mod === 'hangul' ? o.ro : o.zh;
  H.set(ss.c, n); $('.ttl b span', H).textContent = ch.nm + ' 鞏固';
  box.innerHTML = `<div class="card"><div class="pane"><div class="say tools"><button class="btn pri" data-play="${esc(say)}">${IC.spk}聽讀音</button><button class="btn" data-slow="${esc(say)}">慢速</button></div><form class="ans"><input autocomplete="off" autocapitalize="off" placeholder="${mod === 'hangul' ? '寫出羅馬音' : '寫出中文意思'}" aria-label="${mod === 'hangul' ? '羅馬音' : '中文意思'}"><button class="btn">對答案</button></form><div class="res"></div></div></div><div class="navr"><button class="btn no" data-r="0">還沒記住</button><button class="btn ok" data-r="1">記住了</button></div>`;
  const P = $('.pane', box), R = $('.res', box); const pd = write ? pad(P, o.ko, say, $('.say', P)) : null; if (!write) { R.classList.add('tall'); R.innerHTML = masc(T.pages[mod]); }
  const norm = s => s.toLowerCase().replace(/（.*?）|\(.*?\)|[\s。，！？…,.!?]/g, ''), parts = s => norm(s.replace(/[、／/]/g, '|')).split('|').filter(Boolean);
  const open = () => { R.innerHTML = `${write ? '' : masc(T.pages[mod])}<b>${esc(o.ko)}</b><span>${esc(ans)}</span>`; if (pd) pd.show(); };
  $('form', box).onsubmit = e => { e.preventDefault(); const i = $('input', box); i.blur(); const v = norm(i.value); open(); if (v) { const y = parts(ans).some(p => p === v || (v.length > 1 && (p.includes(v) || v.includes(p)))); $('b', R).insertAdjacentHTML('afterend', y ? '<span style="color:#256b40">寫對了 ✓</span>' : ''); if (y) hop($('.masc', H)); } };
  $$('[data-r]', box).forEach(b => b.onclick = () => { const y = b.dataset.r === '1'; if (!y) grade(o.id, false); ss.cr[o.id] = y ? 1 : 0; ss.c++; put(); tabs(); stop(); hop($('.masc', H), y ? 'hop' : 'sad'); firm(mod, m, ch, ss, box, H, put); });
  play(say);
}


async function review() {
  const d = today(), all = dueIds(d, true), now = dueIds(), f = n => Object.keys(S.cards).filter(i => MOD_OF[i[0]] && S.cards[i].d > d && S.cards[i].d <= d + n).length;
  const H = head('review', '今天的複習', 0, all.length); H.querySelector('.cnt').textContent = '';
  const c = el(`<div class="card"><div class="clr">${masc(T.pages.review)}<div><div class="due">${all.length}</div><div class="zh">張今天要複習</div></div><button class="btn pri" style="width:70%;height:50px;font-size:22px"${now.length ? '' : ' disabled'}>${now.length ? '開始複習' : all.length ? '10 分鐘後再出現' : '今天都複習完了'}</button><div style="width:100%"><div class="tag" style="margin-bottom:4px">之後要複習的張數</div><div class="fore">${IV.map(n => `<div><b>${f(n)}</b>${n} 天內</div>`).join('')}</div></div></div></div>`);
  view.replaceChildren(H, c); if (!now.length) return;
  $('.btn', c).onclick = async () => {
    const ids = shuf(now, Math.random).sort((a, b) => S.cards[a].d - S.cards[b].d).slice(0, 30), mods = [...new Set(ids.map(i => MOD_OF[i[0]]))], ms = {};
    for (const x of mods) ms[x] = await load(x); if (page !== 'review') return;
    const q = ids.filter(i => ms[MOD_OF[i[0]]].by[i]).map(i => [i, -1]), total = q.length; let i = 0; if (!total) return;
    const h = head('review', '複習', 0, total), cb = el('<div style="flex:1;min-height:0;display:flex"></div>');
    const got = () => new Set(q.filter(e => e[1] === 1).map(e => e[0])).size;
    const go = dd => { stop(); stopRec(); if (dd < 0) { if (!i) return toast('已經是第一張'); i--; } else if (q[i][1] < 0) return toast('先選一個答案'); else if (i < q.length - 1) i++; else { fx(true, T.pages.review, '複習完成', 2000, 1); return review(); } show(dd); };
    const show = dd => { const e = q[i], mod = MOD_OF[e[0][0]], o = ms[mod].by[e[0]]; cardView(cb, mod, ms[mod], o, e, {dir: dd, go, rev: S.cards[o.id].s >= 1 && mod !== 'sound' && mod !== 'grammar', seed: 'r' + d + i, mid: T.pages[mod], answer(ok) { grade(o.id, ok); if (!ok) q.splice(Math.min(i + 4, q.length), 0, [o.id, -1]); save(); h.set(got(), total); tabs(); }}); };
    view.replaceChildren(h, cb, navRow(go)); show(0);
  };
}


const FUN = [['songs', '喜歡的歌'], ['cartoon', '動畫片'], ['drama', '韓劇']];
function fun(sub) {
  if (FUN.some(f => f[0] === sub)) return funDeck(sub);
  const ms = [T.pages.fun, ...Object.keys(T.mascots).filter(x => x !== T.pages.fun && x !== T.main)];
  view.innerHTML = `<div class="gates">${FUN.map(([k, n], i) => `<button class="gate" data-k="${k}" style="--mc:${T.mascots[ms[i]].color}">${masc(ms[i])}${n}</button>`).join('')}</div>`;
  $$('.gate', view).forEach(b => b.onclick = () => enter('fun/' + b.dataset.k));
}
async function funDeck(k) {
  const list = (await load('fun'))[k]; if (page !== 'fun') return; const song = k === 'songs', kind = song ? 'song' : 'scene'; let i = Math.min(S.last['fun.' + k] || 0, list.length - 1);
  const res = {}, done = () => list.filter(o => S.fun[o.id]).length, nm = FUN.find(f => f[0] === k)[1], to = n => { const d = n - i; i = n; stop(); stopRec(); S.last['fun.' + k] = i; save(); show(d); };
  const H = head('fun', nm, done(), list.length, song ? () => songSheet(list, i, to) : () => up('fun')), cb = el('<div style="flex:1;min-height:0;display:flex"></div>');
  const go = d => i + d < 0 ? toast('已經是第一張') : i + d >= list.length ? toast('已經是最後一張') : to(i + d);
  const quiz = o => {
    const r = rnd(o.id), l = o.items[qi(o)];
    return {ask: song ? `${esc(o.artist)}《${esc(o.title)}》` : `${esc(o.show)}　${esc(o.title)}`, big: `<div>${esc(l.ko)}<small>${song ? '歌裡' : '片段裡'}會聽到，是什麼意思？</small></div>`, cls: l.ko.length > 7 ? 'f4' : 'f3', two: song, right: l.zh, opts: shuf([l.zh, ...shuf(o.items.filter(x => x !== l), r).slice(0, song ? 3 : 2).map(x => x.zh)], r)};
  };
  const show = d => { const o = list[i], e = res[o.id] || (res[o.id] = [o.id, S.fun[o.id] ? 1 : -1]); H.set(i + 1, list.length); $('.ttl b span', H).textContent = song ? o.title : `${nm}　${o.title}`; cardView(cb, kind, null, o, e, {dir: d, go, quiz, say: x => x.items[qi(x)].ko, mid: T.pages.fun, answer(ok) { if (ok) { S.fun[o.id] = 1; save(); } else e.retry = 1; hop($('.masc', H), ok ? 'hop' : 'sad'); }}); if (e.retry) { e[1] = -1; e.retry = 0; } };
  view.replaceChildren(H, cb, navRow(go)); show(0);
}

function songSheet(list, i, to) {
  const num = {}; list.forEach(o => num[o.artist] = (num[o.artist] || 0) + 1);
  const who = o => num[o.artist] > 2 ? o.artist : '其他', al = o => who(o) === '其他' ? o.artist : o.al, W = [...new Set(list.map(who))];
  const draw = (w, a) => {
    const L = list.filter(o => who(o) === w), n = x => { const g = L.filter(o => al(o) === x); return `${g.filter(o => S.fun[o.id]).length}/${g.length}`; };
    const grid = a ? L.filter(o => al(o) === a).map(o => `<button class="ch${o === list[i] ? ' on' : ''}${S.fun[o.id] ? ' done' : ''}" data-s="${list.indexOf(o)}">${esc(o.title)}<small>${S.fun[o.id] ? '學過 ✓' : esc(o.titleZh === o.title ? o.artist : o.titleZh)}</small></button>`)
      : [...new Set(L.map(al))].map(x => `<button class="ch${x === al(list[i]) && w === who(list[i]) ? ' on' : ''}" data-l="${esc(x)}">${esc(x)}<small>${n(x)} 首</small></button>`);
    sheet(`<h2>${a ? esc(a) : '選一首歌'}<button class="ic" data-x aria-label="關閉">${IC.x}</button></h2><div class="row" style="margin-bottom:10px">${a ? '<button class="btn sm" data-b>‹ 專輯</button>' : W.map(x => `<button class="btn sm${x === w ? ' on' : ''}" data-w="${esc(x)}">${esc(x)}</button>`).join('')}</div><div class="chs">${grid.join('')}</div>`, b => {
      $$('[data-w]', b).forEach(x => x.onclick = () => draw(x.dataset.w)); $$('[data-l]', b).forEach(x => x.onclick = () => draw(w, x.dataset.l));
      $$('[data-s]', b).forEach(x => x.onclick = () => { closeSheet(); to(+x.dataset.s); }); if (a) $('[data-b]', b).onclick = () => draw(w);
    });
  };
  draw(who(list[i]));
}


async function game(sub) {
  const m = await load('word'); if (page !== 'game') return;
  const W = m.ch.filter(c => !c.dy).flatMap(c => c.items), N = Math.ceil(W.length / 6); let cur = 1; while (cur <= N && S.game[cur]) cur++; cur = Math.min(cur, N);
  if (+sub === cur || S.game[sub]) return level(+sub, W, N);
  const gap = 92, HH = N * gap + 190, X = i => 50 + Math.sin(i * 1.25) * 27, Y = i => HH - 105 - (i - 1) * gap;
  let br = ''; for (let i = 1; i <= N; i++) { const x = X(i), y = Y(i); br += `<path d="M50 ${y + 46}Q${(50 + x) / 2} ${y + 40} ${x} ${y + 8}" stroke="#a87f5c" stroke-width="7" fill="none" vector-effect="non-scaling-stroke" stroke-linecap="round"/>`; const s = x > 50 ? -1 : 1; br += `<ellipse cx="${50 + s * 12}" cy="${y + 6}" rx="7" ry="13" fill="#bfe0a6" transform="rotate(${s * 24} ${50 + s * 12} ${y + 6})"/>`; }
  const t = el(`<div class="tree"><div class="trunk" style="height:${HH}px"><svg viewBox="0 0 100 ${HH}" preserveAspectRatio="none" aria-hidden="true"><path d="M50 ${HH}V40" stroke="#a87f5c" stroke-width="20" vector-effect="non-scaling-stroke" stroke-linecap="round"/><path d="M0 ${HH - 14}H100V${HH}H0Z" fill="#bfe0a6"/>${br}</svg>${Array.from({length: N}, (_, k) => k + 1).map(i => { const r = S.game[i]; return `<button class="node ${r ? 'done' : i === cur ? 'cur' : 'lock'}" style="left:${X(i)}%;top:${Y(i)}px" data-n="${i}"${r || i === cur ? '' : ' disabled'} aria-label="第 ${i} 關">${i}${r ? `<em>${'★'.repeat(r.s)}${'☆'.repeat(3 - r.s)}</em>` : ''}</button>`; }).join('')}</div></div>`);
  const b = el('<button class="btn pri goto">回到當前關</button>'); view.replaceChildren(t, b);
  const center = s => t.scrollTo({top: Y(cur) - t.clientHeight / 2, behavior: s}); center('auto'); b.onclick = () => center('smooth');
  t.onclick = e => { const n = e.target.closest('.node'); if (n) enter('game/' + n.dataset.n); };
}
function level(n, W, N) {
  const ws = W.slice((n - 1) * 6, n * 6), tiles = shuf(ws.flatMap(o => [[o, 1], [o, 0]]), Math.random); let sel = -1, sc = 0, bad = 0, combo = 0, left = ws.length, lock = false;
  view.innerHTML = `<div class="ghead"><button class="ic" aria-label="離開">${IC.x}</button><b>第 ${n} 關</b><span class="pill"><b class="pt">0</b> 分</span></div><div class="board">${tiles.map(([o, k]) => `<button class="tile ${k ? 'k' : ''}">${esc(k ? o.ko : o.zh)}</button>`).join('')}</div>`;
  $('.ic', view).onclick = () => up('game'); const B = $$('.tile', view);
  B.forEach((b, i) => b.onclick = async () => {
    const [o, k] = tiles[i]; play(o.ko); if (b.classList.contains('gone') || lock || sel === i) return;
    if (sel < 0) { sel = i; b.classList.add('on'); return; }
    const p = B[sel], [o2, k2] = tiles[sel];
    if (k === k2) { p.classList.remove('on'); b.classList.add('on'); sel = i; return; }
    sel = -1; p.classList.remove('on');
    if (o === o2) { combo++; sc += 100 + (combo - 1) * 20; left--; for (const x of [p, b]) x.classList.add('gone', 'pop'); }
    else { combo = 0; bad++; sc = Math.max(0, sc - 20); lock = true; for (const x of [p, b]) x.classList.add('bad'); setTimeout(() => { for (const x of [p, b]) x.classList.remove('bad'); lock = false; }, 460); }
    $('.pt', view).textContent = sc;
    if (!left) {
      const s = bad <= 1 ? 3 : bad <= 4 ? 2 : 1, old = S.game[n] || {s: 0, p: 0}; S.game[n] = {s: Math.max(s, old.s), p: Math.max(sc, old.p)};
      const L = Object.keys(T.mascots), id = L.filter(x => x !== S.last.gm)[Math.random() * (L.length - 1) | 0]; S.last.gm = id; save(); lock = true; await wait(650); if (page !== 'game' || !b.isConnected) return;
      await fx(true, id, '通關！', 2400); if (page === 'game' && b.isConnected) summary(n, ws, W, N, s, sc, id);
    }
  });
}
function summary(n, ws, W, N, s, sc, id) {
  let i = 0; const L = Object.keys(T.mascots), k0 = L.indexOf(id), cb = el('<div style="flex:1;min-height:0;display:flex"></div>');
  const go = d => { if (i + d < 0) return; if (i + d > ws.length) return toast('已經是最後一張'); i += d; show(d); };
  const show = d => {
    const c = el(`<section class="card ${d > 0 ? 'inR' : d < 0 ? 'inL' : ''}"></section>`); cb.replaceChildren(c); swipe(c, go);
    if (!i) { c.innerHTML = `<div class="clr">${masc(id)}<div class="stars" aria-label="${s} 顆星">${'★'.repeat(s)}${'☆'.repeat(3 - s)}</div><div class="zh"><b style="font-size:40px">${sc}</b> 分</div><div class="row">${n < N ? '<button class="btn pri" data-a="n">下一關</button>' : ''}<button class="btn" data-a="r">再玩一次</button><button class="btn" data-a="t">回到大樹</button></div><div class="nt">往左滑，看這一關的詞</div></div>`; c.onclick = e => { const a = e.target.closest('[data-a]'); if (!a) return; stop(); ({n: () => location.replace('#game/' + (n + 1)), r: () => level(n, W, N), t: () => up('game')})[a.dataset.a](); }; return; }
    const o = ws[i - 1]; c.innerHTML = `<div class="clr">${masc(L[(k0 + i) % L.length])}<div class="wd" style="font-size:50px">${esc(o.ko)}${o.pr ? `<span class="pr">[${esc(o.pr)}]</span>` : ''}</div><div class="zh">${esc(o.zh)}</div><div class="say">${spk(o.ko)}${slw(o.ko)}</div><div style="width:100%;text-align:left">${exbox(o.ex, o.exz)}</div></div>`; play(o.ko);
  };
  view.replaceChildren(cb, navRow(go)); show(0);
}


function sheet(html, bind) { const s = $('#sheet'); if (s.hidden) history.pushState({sheet: 1}, ''); s.innerHTML = `<div class="sh-in" role="dialog" aria-modal="true">${html}</div>`; s.hidden = false; const x = $('[data-x]', s); if (x) x.onclick = closeSheet; s.onclick = e => { if (e.target === s) closeSheet(); }; bind && bind(s); }
function closeSheet(gone) { const s = $('#sheet'); if (s.hidden) return; s.hidden = true; s.innerHTML = ''; if (gone !== 1 && history.state && history.state.sheet) history.back(); }
addEventListener('popstate', () => closeSheet(1));
const WARN = '進度只存在這台裝置的瀏覽器裡。刪掉桌面圖標、清除瀏覽器資料，進度就會不見。換手機或清理之前，請先匯出存檔。';
function saveSheet() {
  sheet(`<h2>存檔<button class="ic" data-x aria-label="關閉">${IC.x}</button></h2><p class="tip">${WARN}</p><div class="col"><button class="btn pri" data-a="out">匯出存檔</button><button class="btn" data-a="in">匯入存檔</button></div><input type="file" accept=".json,application/json,text/plain" hidden>`, s => {
    const f = $('input', s);
    $('[data-a=out]', s).onclick = async () => {
      const name = `${T.name}-存檔-${new Date().toLocaleDateString('sv')}.json`, file = new File([JSON.stringify({app: 'hk', id: T.id, at: new Date().toISOString(), data: S})], name, {type: 'application/json'});
      if (/Android|iPhone|iPad/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({files: [file]})) { try { await navigator.share({files: [file], title: name}); return toast('存檔已匯出'); } catch (e) { if (e.name === 'AbortError') return; } }
      const a = el(`<a download="${esc(name)}"></a>`); a.href = URL.createObjectURL(file); D.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); toast('存檔已下載');
    };
    $('[data-a=in]', s).onclick = () => f.click();
    f.onchange = async () => {
      try {
        const j = JSON.parse(await f.files[0].text()); if (j.app !== 'hk' || !j.data || !j.data.cards) throw 0; if (j.id !== T.id) return toast('這是另一個版本的存檔，不能匯入這裡');
        S = merge(S, Object.assign(blank(), j.data)); save(); M = {}; closeSheet(); toast('匯入完成，已和這台的進度合併'); route();
      } catch (e) { toast('這個檔案不是存檔，請重新選擇'); }
    };
  });
}
let bip = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); bip = e; });
const inApp = /MicroMessenger|Line\/|FBAN|FBAV|Instagram|Threads/i.test(navigator.userAgent);
function addSheet() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const how = inApp ? '你現在是在聊天軟體裡打開的。請先點右上角選單，選「用瀏覽器開啟」，再加到桌面。' : ios ? '用 Safari 打開，點下方的分享按鈕，選「加入主畫面」。' : '點瀏覽器右上角的選單，選「加到主畫面」或「安裝應用程式」。';
  sheet(`<h2>加到桌面<button class="ic" data-x aria-label="關閉">${IC.x}</button></h2><div class="say"><img src="icons/192.png" alt="" width="84" height="84" style="border-radius:20px;border:2px solid var(--ink)"></div><p class="tip" style="margin-top:10px">${how}</p>${ios ? '<p class="tip">iPhone 的桌面圖標和 Safari 各存各的進度。請先加到桌面，再從圖標打開開始學；已經學過的，用存檔搬過去。</p>' : ''}<p class="tip">${WARN}</p>${bip ? '<button class="btn pri" style="width:100%" data-a="i">現在加到桌面</button>' : ''}`, s => { const b = $('[data-a=i]', s); if (b) b.onclick = async () => { bip.prompt(); bip = null; closeSheet(); }; });
}


const fresh = checkin(); addEventListener('hashchange', route); route();
if (fresh) toast('今天新增了學習卡');
if (!S.tip) { S.tip = 1; save(); setTimeout(() => { if (page === 'home' && $('#sheet').hidden) addSheet(); }, 3200); }
D.addEventListener('visibilitychange', () => { if (!D.hidden && !S.days[today()]) { checkin(); if (page === 'home') route(); else tabs(); } });
addEventListener('storage', e => { if (e.key === KEY && e.newValue) try { S = merge(S, JSON.parse(e.newValue)); } catch (_) {} });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
window.HK = {load, pane, cardView, quizOf, TABS, audioURL, get S() { return S; }, merge, grade, today, h53, dueIds, setS(x) { S = x; save(); }};
})();
