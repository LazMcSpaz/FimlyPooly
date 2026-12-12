(function () {
'use strict';
const B = window.BattleSim, CELL = 6, AW = B.W * CELL, AH = B.H * CELL, $ = id => document.getElementById(id);
const cv = $('field'), ctx = cv.getContext('2d');
let S = null, snaps = [], cfg = { level: 'even', plan: 'random', seed: 1 }, speed = 1, paused = false, acc = 0, last = 0, K = 2, raf = 0, done = false;
let prev = [], arrows = [], sparks = [], tq = [], logI = 0, tAt = 0, hl = null, hlAt = 0, bg = null, pullArm = 0, lastChips = '', lastBars = '', showing = null;
const TICK = 1000 / B.TPS, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
try { const s = JSON.parse(localStorage.getItem('ssbt') || '{}'); if (s.level) cfg.level = s.level; if (s.plan) cfg.plan = s.plan; } catch (e) {}

// ---- start screen ----
function paintStart() { document.querySelectorAll('#lv button').forEach(b => b.classList.toggle('go', b.dataset.lv === cfg.level)); $('plan').value = cfg.plan; }
$('lv').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; cfg.level = b.dataset.lv; paintStart(); });
$('plan').addEventListener('change', e => { cfg.plan = e.target.value; });
$('go').addEventListener('click', () => { cfg.seed = (Math.random() * 2147483647) | 0; begin(); });
$('again').addEventListener('click', () => begin());
$('newf').addEventListener('click', () => { cfg.seed = (Math.random() * 2147483647) | 0; begin(); });
$('sett').addEventListener('click', () => show('start'));
function show(id) { showing = id; $('start').style.display = id === 'start' ? 'block' : 'none'; $('fight').style.display = id === 'fight' ? 'flex' : 'none'; $('result').style.display = id === 'result' ? 'block' : 'none'; if (id === 'start') paintStart(); window.scrollTo(0, 0); }

function begin() { try { localStorage.setItem('ssbt', JSON.stringify({ level: cfg.level, plan: cfg.plan })); } catch (e) {}
  S = B.makeFight({ seed: cfg.seed, level: cfg.level, plan: cfg.plan }); snaps = []; arrows = []; sparks = []; tq = []; logI = 0; tAt = 0; ticker.cur = null; done = false; paused = false; speed = 1; acc = 0; last = 0; pullArm = 0; lastChips = ''; lastBars = ''; hl = null;
  kCap = 99; prev = S.units.map(u => [u.x, u.y]); $('odds').textContent = 'in the open · odds ' + cap1(cfg.level);
  $('t1').textContent = 'The two sides close.'; $('t2').textContent = ''; $('call').style.display = 'none'; $('idle').style.display = 'block'; $('pause').textContent = 'II'; $('sp1').classList.add('go'); $('sp2').classList.remove('go'); $('pull').textContent = 'Pull out'; $('pull').disabled = false;
  show('fight'); size(); makeBg(); chips(); bars(); if (!raf) raf = requestAnimationFrame(frame); }

// ---- the field ----
// the field takes what is left once the header, the ticker and a full call card have room, so a call never runs off the screen
let kCap = 99;
function size() { const w = $('wrap').clientWidth - 6, dpr = window.devicePixelRatio || 1, hOf = id => $(id).getBoundingClientRect().height;
  const callNeed = w >= 370 ? 272 : 310, room = window.innerHeight - hOf('fhead') - hOf('bars') - hOf('tick') - callNeed - 22;
  K = Math.max(1, Math.min(kCap, Math.floor(w * dpr / AW), Math.floor(Math.max(110, room) * dpr / AH))); cv.width = AW * K; cv.height = AH * K; cv.style.width = (AW * K / dpr) + 'px'; cv.style.height = (AH * K / dpr) + 'px'; ctx.imageSmoothingEnabled = false; }
function fitCall() { let guard = 0; while (document.documentElement.scrollHeight > window.innerHeight + 1 && K > 1 && guard++ < 8) { kCap = K - 1; size(); } }
function makeBg() { bg = document.createElement('canvas'); bg.width = AW; bg.height = AH; const x = bg.getContext('2d'); let sd = (cfg.seed * 9301 + 49297) % 233280; if (sd < 0) sd = -sd; const rn = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  x.fillStyle = '#55682f'; x.fillRect(0, 0, AW, AH);
  for (let i = 0; i < 26; i++) { x.fillStyle = rn() < 0.5 ? '#5b6f33' : '#4f622c'; const w = 10 + Math.floor(rn() * 26), h = 5 + Math.floor(rn() * 9); x.fillRect(Math.floor(rn() * AW) - 8, Math.floor(rn() * AH) - 4, w, h); }
  // a cart track across the middle of the field
  const ry = 62 + Math.floor(rn() * 14); for (let px = 0; px < AW; px++) { const y = ry + Math.round(Math.sin(px / 23 + sd % 7) * 3 + Math.sin(px / 9) * 1); x.fillStyle = '#7c6c46'; x.fillRect(px, y, 1, 6); x.fillStyle = '#6a5b3a'; if (px % 3) { x.fillRect(px, y + 1, 1, 1); x.fillRect(px, y + 4, 1, 1); } }
  for (let i = 0; i < 150; i++) { x.fillStyle = 'rgba(0,0,0,.13)'; x.fillRect(Math.floor(rn() * AW), Math.floor(rn() * AH), 2, 1); }
  for (let i = 0; i < 70; i++) { x.fillStyle = '#6f8440'; const px = Math.floor(rn() * AW), py = Math.floor(rn() * AH); x.fillRect(px, py, 1, 2); x.fillRect(px + 1, py + 1, 1, 1); }
  for (let i = 0; i < 9; i++) { const px = Math.floor(rn() * AW), py = Math.floor(rn() * AH); x.fillStyle = '#8d8c7a'; x.fillRect(px, py, 2, 1); x.fillStyle = '#6d6c5c'; x.fillRect(px, py + 1, 2, 1); } }

const MAPS = {
  our: ['.HHH.', '.HHH.', 'TTTTT', 'TTTTT', '.ttt.', '.L.L.', '.L.L.'],
  foe: ['.hhh.', '.FFF.', 'TTTTT', 'TTTTT', '.ttt.', '.L.L.', '.L.L.'],
  heavy: ['.HHH.', '.HFH.', 'TTTTT', 'TTTTT', '.ttt.', '.L.L.', '.L.L.'],
  chief: ['w...w', '.HHH.', '.HFH.', 'TTTTT', 'TTTTT', 'TtttT', '.L.L.', '.L.L.'],
  cap: ['..p..', '.HHH.', '.HHH.', 'TTTTT', 'TyyyT', 'TtttT', '.L.L.', '.L.L.'],
};
const PAL = {
  m: { map: 'our', H: '#aab2ba', T: '#c8382a', t: '#8f241a', L: '#2a1a12' },
  a0: { map: 'our', H: '#4f6a2a', T: '#d9862e', t: '#a55f17', L: '#2a1a12' },
  c: { map: 'cap', H: '#e9c14a', T: '#a02418', t: '#6e150c', y: '#e9c14a', p: '#f4e8c6', L: '#2a1a12' },
  f: { map: 'foe', h: '#3b2a1a', F: '#c98f63', T: '#3f6fe0', t: '#2c4fa8', L: '#1c1a22' },
  a1: { map: 'foe', h: '#2c3e73', F: '#c98f63', T: '#7fa0e8', t: '#5a7cc6', L: '#1c1a22' },
  h: { map: 'heavy', H: '#b8c0c8', F: '#c98f63', T: '#2c3e73', t: '#1f2c55', L: '#12131c' },
  l: { map: 'chief', H: '#b8c0c8', F: '#c98f63', T: '#8b2fa8', t: '#5e1c74', w: '#efe6cf', L: '#12131c' },
};
const palOf = u => PAL[u.k === 'a' ? 'a' + u.s : u.k];
function fig(u, px, py, now) { const P = palOf(u), map = MAPS[P.map], rows = map.length, x0 = Math.round(px * CELL - 2.5), y0 = Math.round(py * CELL + 2 - rows);
  const g = S.groups[u.g], flash = S.t - u.hitT <= 0 && u.hp > 0, hurt = u.hp < u.mx, walk = Math.hypot(u.x - prev[u.i][0], u.y - prev[u.i][1]) > 0.05, step = walk && Math.floor(now / 160) % 2 === 1;
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(x0 + 1, y0 + rows - 1, 4, 1);
  if (u.fled) ctx.globalAlpha = 0.6;
  for (let r = 0; r < rows; r++) { const row = map[r]; for (let c = 0; c < 5; c++) { let ch = row[c]; if (ch === '.') continue; if (r === rows - 1 && step) { if (c === 1) continue; } if (r === rows - 2 && step && c === 3) { } 
      ctx.fillStyle = flash ? '#ffffff' : (hurt && ch === 'T') ? P.t : P[ch]; ctx.fillRect(x0 + c, y0 + r, 1, 1); } }
  if (step) { ctx.fillStyle = flash ? '#fff' : P.L; ctx.fillRect(x0 + 2, y0 + rows - 1, 1, 1); }
  if (!u.fled) gear(u, g, x0, y0, rows, flash);
  ctx.globalAlpha = 1;
  if (hurt && u.hp > 0 && !flash) { ctx.fillStyle = '#5a0e08'; ctx.fillRect(x0 + (u.s === 0 ? 3 : 1), y0 + (rows - 5), 1, 1); } }
function gear(u, g, x0, y0, rows, flash) { const up = u.s === 0, att = S.t - u.atkT <= 1, b = rows - 7, wall = g.stance === 'wall';
  if (u.k === 'a') { ctx.fillStyle = '#5b3d1e'; const bx = x0 + 5; ctx.fillRect(bx, y0 + b + 1, 1, 1); ctx.fillRect(bx + 1, y0 + b + 2, 1, 2); ctx.fillRect(bx, y0 + b + 4, 1, 1); if (att) { ctx.fillStyle = '#f4e8c6'; ctx.fillRect(bx, y0 + b + 2, 1, 2); } return; }
  if (up) { // your men, seen from behind
    const th = att ? -2 : 0; ctx.fillStyle = u.k === 'c' ? '#dfe5ea' : '#6b4a26'; ctx.fillRect(x0 + 5, y0 + b - 2 + th, 1, u.k === 'c' ? 5 : 7); ctx.fillStyle = '#eef2f5'; ctx.fillRect(x0 + 5, y0 + b - 2 + th, 1, 1);
    if (wall) { ctx.fillStyle = '#a9783e'; ctx.fillRect(x0 - 1, y0 + b - 1, 7, 2); ctx.fillStyle = '#f0dcae'; ctx.fillRect(x0 - 1, y0 + b - 2, 7, 1); ctx.fillStyle = '#5b3d1e'; ctx.fillRect(x0 + 2, y0 + b - 1, 1, 1); }
    else if (u.k !== 'c') { ctx.fillStyle = '#a9783e'; ctx.fillRect(x0 - 1, y0 + b + 2, 1, 3); ctx.fillStyle = '#f0dcae'; ctx.fillRect(x0 - 1, y0 + b + 3, 1, 1); } }
  else { const th = att ? 2 : 0;
    if (u.k === 'h') { ctx.fillStyle = '#6b4a26'; ctx.fillRect(x0 + 5, y0 + 1 + th, 1, 7); ctx.fillStyle = '#eef2f5'; ctx.fillRect(x0 + 5, y0 + 7 + th, 1, 1); ctx.fillStyle = '#1f2c55'; ctx.fillRect(x0, y0 + 2, 3, 4); ctx.fillStyle = '#8fa3d8'; ctx.fillRect(x0, y0 + 2, 3, 1); ctx.fillRect(x0 + 1, y0 + 4, 1, 1); }
    else { ctx.fillStyle = '#6b4a26'; ctx.fillRect(x0 - 1, y0 + b + 1 + th, 1, 5); ctx.fillStyle = '#c9d1d8'; ctx.fillRect(x0 - 2, y0 + b + 4 + th, 2, 2); }
    if (wall && u.k !== 'h') { ctx.fillStyle = '#2c4fa8'; ctx.fillRect(x0 - 1, y0 + b + 2, 7, 3); ctx.fillStyle = '#b9c9f2'; ctx.fillRect(x0 - 1, y0 + b + 5, 7, 1); ctx.fillStyle = '#16264f'; ctx.fillRect(x0 + 2, y0 + b + 3, 1, 1); } } }
function body(u) { const P = palOf(u), x0 = Math.round(u.x * CELL - 3), y0 = Math.round(u.y * CELL); ctx.fillStyle = '#5a0e08'; ctx.fillRect(x0 + 1, y0 + 2, 3, 1); ctx.fillStyle = P.t; ctx.fillRect(x0, y0, 5, 2); ctx.fillStyle = P.H || P.h; ctx.fillRect(x0 + 5, y0, 2, 2); ctx.fillStyle = P.L; ctx.fillRect(x0 - 2, y0 + 1, 2, 1); }
const FLAG = { L: '#c8382a', C: '#c8382a', R: '#c8382a', A: '#d9862e', V: '#8f241a', eL: '#3f6fe0', eC: '#3f6fe0', eR: '#3f6fe0', eA: '#7fa0e8', eV: '#2c3e73', eG: '#8b2fa8' };
function banner(g, now) { if (!g.n || !FLAG[g.id]) return; const off = g.side === 0 ? 2.3 : 1.7, x = Math.round((g.cx - g.fx * off) * CELL), y = Math.round((g.cy - g.fy * off) * CELL), wav = g.nv < 0.38, dx = wav && Math.floor(now / 140) % 2 ? 1 : 0;
  ctx.fillStyle = '#2a1a0e'; ctx.fillRect(x, y - 9, 1, 10); ctx.fillStyle = wav && Math.floor(now / 280) % 2 ? '#e8d7a8' : FLAG[g.id]; ctx.fillRect(x + 1 + dx, y - 9, 5, 3);
  if (g.side === 0) { ctx.fillStyle = '#f0dcae'; ctx.fillRect(x + (g.id === 'L' ? 1 : g.id === 'R' ? 5 : 3) + dx, y - 8, 1, 1); }
  ctx.fillStyle = '#1a0f08'; ctx.fillRect(x - 3, y + 2, 9, 2); ctx.fillStyle = g.side === 0 ? '#f0a23a' : '#9db7f5'; ctx.fillRect(x - 3, y + 2, Math.max(1, Math.round(9 * g.n / g.n0)), 2); }
function box(ids, mark, now, col) { const a = 0.55 + 0.4 * Math.sin(now / 160); ctx.globalAlpha = a; ctx.fillStyle = col;
  const rect = (x0, y0, x1, y1) => { for (let x = x0; x <= x1; x += 2) { ctx.fillRect(x, y0, 1, 1); ctx.fillRect(x, y1, 1, 1); } for (let y = y0; y <= y1; y += 2) { ctx.fillRect(x0, y, 1, 1); ctx.fillRect(x1, y, 1, 1); } };
  for (const id of ids) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const u of S.units) if (u.g === id && B.standing(u)) { x0 = Math.min(x0, u.x); y0 = Math.min(y0, u.y); x1 = Math.max(x1, u.x); y1 = Math.max(y1, u.y); } if (x1 < 0) continue; rect(Math.round(x0 * CELL - 6), Math.round(y0 * CELL - 9), Math.round(x1 * CELL + 7), Math.round(y1 * CELL + 5)); }
  if (mark >= 0) { const u = S.units[mark]; if (u) rect(Math.round(u.x * CELL - 6), Math.round(u.y * CELL - 9), Math.round(u.x * CELL + 6), Math.round(u.y * CELL + 5)); }
  ctx.globalAlpha = 1; }
function arrowLine(a, b, now) { const A = S.groups[a], Bg = S.groups[b]; if (!A || !Bg || !A.n || !Bg.n) return; const x0 = A.cx * CELL, y0 = A.cy * CELL, x1 = Bg.cx * CELL, y1 = Bg.cy * CELL, d = Math.hypot(x1 - x0, y1 - y0); if (d < 14) return; const ux = (x1 - x0) / d, uy = (y1 - y0) / d, ph = Math.floor(now / 90) % 4;
  ctx.fillStyle = '#ffd34a'; for (let s = 8 + ph; s < d - 8; s += 4) ctx.fillRect(Math.round(x0 + ux * s), Math.round(y0 + uy * s), 1, 1);
  const hx = x1 - ux * 8, hy = y1 - uy * 8; for (let k = 0; k < 4; k++) { ctx.fillRect(Math.round(hx - ux * k - uy * k), Math.round(hy - uy * k + ux * k), 1, 1); ctx.fillRect(Math.round(hx - ux * k + uy * k), Math.round(hy - uy * k - ux * k), 1, 1); } }

function draw(f, now) { ctx.setTransform(K, 0, 0, K, 0, 0); ctx.drawImage(bg, 0, 0);
  const U = S.units; for (const u of U) if (u.hp <= 0) body(u);
  for (const id of S.gids) banner(S.groups[id], now);
  const cap = B.capUnit(S); if (cap && B.standing(cap)) { const x = Math.round(cap.x * CELL) - 6, y = Math.round(cap.y * CELL); ctx.fillStyle = '#2a1a0e'; ctx.fillRect(x, y - 12, 1, 13); ctx.fillStyle = '#e9c14a'; ctx.fillRect(x - 6, y - 12, 6, 4); ctx.fillStyle = '#a02418'; ctx.fillRect(x - 4, y - 11, 2, 2); }
  const list = []; for (const u of U) { if (u.hp <= 0 || u.out) continue; const p = prev[u.i]; list.push([u, p[0] + (u.x - p[0]) * f, p[1] + (u.y - p[1]) * f]); }
  list.sort((a, b) => a[2] - b[2]); for (const e of list) fig(e[0], e[1], e[2], now);
  for (let i = arrows.length - 1; i >= 0; i--) { const a = arrows[i], p = (now - a.t) / a.dur; if (p >= 1) { if (a.hit) sparks.push({ x: a.x1, y: a.y1, t: now, k: 'hit' }); arrows.splice(i, 1); continue; } if (p < 0) continue; const x = a.x0 + (a.x1 - a.x0) * p, y = a.y0 + (a.y1 - a.y0) * p - Math.sin(Math.PI * p) * 7, dx = (a.x1 - a.x0), dy = (a.y1 - a.y0) - Math.cos(Math.PI * p) * 7 * 3, l = Math.hypot(dx, dy) || 1;
    ctx.fillStyle = '#f4e8c6'; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); ctx.fillStyle = '#4a3320'; ctx.fillRect(Math.round(x - dx / l * 1.5), Math.round(y - dy / l * 1.5), 1, 1); ctx.fillRect(Math.round(x - dx / l * 2.5), Math.round(y - dy / l * 2.5), 1, 1); }
  for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i], age = now - s.t, life = s.k === 'hit' ? 220 : 130; if (age > life) { sparks.splice(i, 1); continue; } const x = Math.round(s.x), y = Math.round(s.y);
    if (s.k === 'hit') { ctx.fillStyle = age < 90 ? '#ffffff' : '#ffd9a0'; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); } else if (s.k === 'block') { ctx.fillStyle = '#ffe07a'; ctx.fillRect(x - 1, y - 1, 2, 2); } else { ctx.fillStyle = 'rgba(240,240,230,.8)'; ctx.fillRect(x, y, 1, 1); } }
  if (S.call) { box(S.call.focus, S.call.mark, now, '#fff2b0'); if (S.call.arrow) arrowLine(S.call.arrow[0], S.call.arrow[1], now); }
  else if (hl && now - hlAt < 1500) box([hl], -1, now, '#fff2b0'); }

// ---- the loop ----
function takeFx() { const now = performance.now(), U = S.units; for (const e of S.fx) { const d = U[e.d], a = e.a >= 0 ? U[e.a] : null; if (!d) continue; const dx = d.x * CELL, dy = d.y * CELL - 3;
    if (e.k === 'arrow' && a) arrows.push({ x0: a.x * CELL, y0: a.y * CELL - 4, x1: dx, y1: dy, t: now, dur: 420 / speed, hit: e.hit });
    else if (e.k === 'hit') sparks.push({ x: dx, y: dy, t: now, k: 'hit' }); else if (e.k === 'block') sparks.push({ x: dx, y: dy + (d.s === 0 ? -3 : 3), t: now, k: 'block' }); else if (e.k === 'miss' && a) sparks.push({ x: (dx + a.x * CELL) / 2, y: (dy + a.y * CELL - 3) / 2, t: now, k: 'miss' }); }
  for (; logI < S.log.length; logI++) tq.push(S.log[logI]); }
function ticker(now) { if (!tq.length) return; const cur = ticker.cur, hold = (cur ? (cur.w >= 4 ? 1500 : cur.w >= 3 ? 1200 : cur.w >= 2 ? 900 : 600) : 0) / speed; if (now - tAt < hold && !(S.call || done)) return;
  while (tq.length > 2 && tq[0].w <= 1) tq.shift(); const n = tq.shift(); if (!n) return; if (cur) $('t2').textContent = cur.s; $('t1').textContent = n.s; ticker.cur = n; tAt = now; }
function frame(now) { raf = requestAnimationFrame(frame); if (showing !== 'fight' || !S) { last = now; return; } const dt = Math.min(120, now - (last || now)); last = now;
  const ended = S.end && S.t >= S.endT;
  if (!paused && !S.call && !ended) { acc += dt * speed; let n = 0; while (acc >= TICK && n++ < 4) { acc -= TICK; for (const u of S.units) { prev[u.i][0] = u.x; prev[u.i][1] = u.y; } B.step(S); takeFx(); if (S.call || (S.end && S.t >= S.endT)) { acc = TICK; break; } } }
  draw(S.call || ended ? 1 : Math.min(1, acc / TICK), now); ticker(now); chips(); bars();
  if (S.call && $('call').style.display === 'none') openCall();
  if (ended && !done) { done = true; $('pull').disabled = true; setTimeout(result, 1300); } }
document.addEventListener('visibilitychange', () => { last = 0; });
window.addEventListener('resize', () => { if (showing === 'fight') { kCap = 99; size(); if (S && S.call) fitCall(); } });

const WORD = { wall: 'shield wall', charge: 'charging', back: 'falling back', swing: 'going round', wait: 'waiting', hold: 'holding' };
function chips() { const ids = ['L', 'C', 'R', 'A', 'V'], nm = { L: 'Left', C: 'Centre', R: 'Right', A: 'Archers', V: 'Reserve' }; let h = '';
  for (const id of ids) { const g = S.groups[id]; const st = !g.n ? (g.broke ? 'broken' : 'gone') : g.nv < 0.38 ? 'wavering' : g.stance === 'loose' ? 'shooting' : WORD[g.stance] || (g.eng ? 'fighting' : 'advancing');
    h += `<div class="chip${!g.n ? ' gone' : g.nv < 0.38 ? ' bad' : ''}" data-g="${id}"><b>${nm[id]}</b><span class="n">${g.n} of ${g.n0}</span><i>${st}</i></div>`; }
  if (h !== lastChips) { $('chips').innerHTML = h; lastChips = h; } }
$('chips').addEventListener('click', e => { const c = e.target.closest('.chip'); if (c) { hl = c.dataset.g; hlAt = performance.now(); } });
function bars() { let us = 0, them = 0; for (const u of S.units) if (B.standing(u) && u.k !== 'c') { if (u.s === 0) us++; else them++; } const k = us + '|' + them; if (k === lastBars) return; lastBars = k;
  $('nu').textContent = us; $('nt').textContent = them; const top = Math.max(S.n0[0], S.n0[1]); $('bu').firstElementChild.style.width = Math.round(100 * us / top) + '%'; $('bt').firstElementChild.style.width = Math.round(100 * them / top) + '%'; }
$('pause').addEventListener('click', () => { paused = !paused; $('pause').textContent = paused ? '▶' : 'II'; });
$('sp1').addEventListener('click', () => { speed = 1; $('sp1').classList.add('go'); $('sp2').classList.remove('go'); });
$('sp2').addEventListener('click', () => { speed = 2; $('sp2').classList.add('go'); $('sp1').classList.remove('go'); });
$('pull').addEventListener('click', () => { if (!S || S.end || S.pull) return; const now = performance.now(); if (pullArm && now - pullArm < 400) return; if (pullArm && now - pullArm < 4000) { pullArm = 0; B.pullOut(S); closeCall(); $('pull').disabled = true; $('pull').textContent = 'Pulling out'; } else { pullArm = now; $('pull').textContent = 'Tap again to pull out'; setTimeout(() => { if (pullArm && performance.now() - pullArm >= 3900) { pullArm = 0; if (!S.pull) $('pull').textContent = 'Pull out'; } }, 4000); } });

// ---- a call ----
function openCall() { const c = S.call; const T = B.clone(S); T.log = []; T.fx = []; snaps.push(T);
  $('call').innerHTML = `<h3>${esc(c.title)}</h3>` + c.opts.map(o => `<button data-k="${esc(o.k)}"><b>${esc(o.t)}</b><span>${esc(o.d)}</span></button>`).join('');
  $('idle').style.display = 'none'; $('call').style.display = 'block'; fitCall(); openCall.at = performance.now(); }
function closeCall() { $('call').style.display = 'none'; $('idle').style.display = 'block'; }
$('call').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !S || !S.call) return; if (performance.now() - (openCall.at || 0) < 350) return; B.answer(S, b.dataset.k); for (; logI < S.log.length; logI++) tq.push(S.log[logI]); closeCall(); acc = 0; last = 0; });

// ---- afterwards ----
const HEAD = { win: 'You won.', yield: 'They yielded. You won.', loss: 'You lost.', partial: 'Neither side won.', withdrew: 'You pulled out.' };
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
function result() { const R = B.summary(S), st = S.stats; $('rh').textContent = HEAD[S.end] || 'It is over.';
  const down = R.dead.length + R.hurt.length, won = S.end === 'win' || S.end === 'yield';
  $('rs').textContent = `The fight lasted ${R.secs} seconds. ` + (S.end === 'yield' ? `${R.theirDown} of their ${R.n0[1]} were down when the rest threw down their arms.` : won ? `${R.theirDown} of their ${R.n0[1]} were down when the rest broke and ran.` : S.end === 'loss' ? `Your company broke with ${down} of its ${R.n0[0]} down. ${R.theirDown} of their ${R.n0[1]} were down.` : S.end === 'withdrew' ? `You left the field with ${down} of your ${R.n0[0]} down. ${R.theirDown} of their ${R.n0[1]} were down.` : `${down} of your ${R.n0[0]} were down, and ${R.theirDown} of their ${R.n0[1]}.`);
  const parts = []; if (R.dead.length) parts.push('Killed: ' + list(R.dead) + '.'); if (R.hurt.length) parts.push('Badly hurt: ' + list(R.hurt) + '.'); if (R.wounded.length) parts.push('Wounded, and will mend: ' + list(R.wounded) + '.'); if (!R.dead.length && !R.hurt.length) parts.unshift('No one was killed or badly hurt.');
  $('rl').textContent = parts.join(' ');
  const fb = st.firstBreak, tp = []; if (fb) { const g = S.groups[fb.id]; tp.push(`${cap1(g.label)} ${g.pl ? 'were' : 'was'} the first to break, ${Math.round(fb.t / B.TPS)} seconds in.`); } if (st.chiefDown) tp.push(`Their chief fell after ${Math.round(st.chiefDown / B.TPS)} seconds.`); if (st.chargeBrokeOnUs >= 2) tp.push('Their charge broke on your shields.'); if (st.chargeBrokeOnThem >= 2) tp.push('Your charge broke on their shields.');
  $('rt').textContent = tp.join(' ');
  const H = S.hist; $('rcalls').innerHTML = H.length ? H.map((h, i) => `<li id="rc${i}"><b>${esc(h.title)}</b>You chose: ${esc(h.pick.charAt(0).toLowerCase() + h.pick.slice(1))}.<span class="v">Working out what it changed…</span></li>`).join('') : '<li>The fight ended before any call was needed.</li>';
  show('result'); judge(0, 0, {}); }
const KB = 6, NB = 5;   // each answer is tried over 30 sets of dice, a few at a time so the page stays live
function judge(i, j, acc, b) { const mine = S; b = b || 0; if (i >= snaps.length || i >= S.hist.length) return; const snap = snaps[i], opts = snap.call.opts;
  if (j >= opts.length) { verdict(i, acc); return setTimeout(() => judge(i + 1, 0, {}, 0), 10); }
  setTimeout(() => { if (S !== mine || showing !== 'result') return; const k = opts[j].k, r = B.evalCall(snap, KB, k, b * KB)[k], a = acc[k] || (acc[k] = { s: 0, win: 0, down: 0 }); a.s += r.s / NB; a.win += r.win / NB; a.down += r.down / NB; if (b + 1 < NB) judge(i, j, acc, b + 1); else judge(i, j + 1, acc, 0); }, 8); }
function verdict(i, e) { const h = S.hist[i], li = $('rc' + i); if (!li) return; const c = e[h.k], ks = Object.keys(e), n10 = x => Math.round(x * 10), nm = k => '“' + h.opts.find(o => o.k === k).t + '”';
  const best = ks.slice().sort((a, b) => e[b].win - e[a].win)[0], worst = ks.slice().sort((a, b) => e[a].win - e[b].win)[0], spread = e[best].win - e[worst].win, diff = e[best].win - c.win; let cls = 'mid', s;
  const fights = n => n === 1 ? '1 fight in 10' : n + ' fights in 10';
  if (h.id === 'man') { const who = h.title.split(' is hurt')[0]; const lived = !S.stats.ourDead.includes(who), downed = S.stats.ourHurt.includes(who); s = S.stats.ourSaved.includes(who) ? who + ' was dragged out alive.' : !lived ? (h.k === 'save' ? 'They did not reach ' + who + ' in time. He died in the press.' : who + ' died in the press.') : downed ? who + ' went down, badly hurt, but lived.' : h.k === 'save' ? who + ' lived.' : who + ' got out by himself.'; cls = !lived ? 'bad' : downed ? 'mid' : 'good'; if (spread >= 0.3) s += ` For the fight itself it mattered: about ${fights(n10(c.win))} won this way, against ${n10(e[h.k === 'save' ? 'leave' : 'save'].win)} with ${nm(h.k === 'save' ? 'leave' : 'save')}.`; }
  else if (h.id === 'losing' && h.k === 'out') { const st = e.stand; s = `You pulled out. Standing on would have won about ${fights(n10(st.win))} from there, with about ${Math.round(st.down)} men down.`; cls = st.win >= 0.35 ? 'bad' : 'good'; }
  else if (h.id === 'waver' && h.k === 'quarter' && S.end === 'yield') { s = 'They yielded, and it ended there.'; cls = 'good'; }
  else if (spread < 0.2) { s = `It made little difference: about ${fights(n10(c.win))} won from there, whichever you chose.`; }
  else if (diff <= 0.1 && (spread >= 0.25 || best === h.k)) { cls = 'good'; s = `A good call: about ${fights(n10(c.win))} won from there this way, against ${n10(e[worst].win)} with ${nm(worst)}.`; }
  else if (diff >= 0.25) { cls = 'bad'; s = `It cost you: about ${fights(n10(c.win))} won from there this way, against ${n10(e[best].win)} with ${nm(best)}.`; }
  else if (e[best].win - c.win < 0.05) { cls = 'good'; const b2 = ks.filter(k => k !== h.k).sort((a, b) => e[b].win - e[a].win)[0]; s = `A good call: about ${fights(n10(c.win))} won from there. ${nm(b2)} would have done about as well.`; }
  else { const b2 = best === h.k ? ks.filter(k => k !== h.k).sort((a, b) => e[b].win - e[a].win)[0] : best; s = best === h.k ? `A good call: about ${fights(n10(c.win))} won from there, against ${n10(e[b2].win)} with ${nm(b2)}.` : `A fair call: about ${fights(n10(c.win))} won from there. ${nm(best)} was a little better, at ${n10(e[best].win)}.`; if (best === h.k) cls = 'good'; }
  li.className = cls; li.querySelector('.v').textContent = s; }

show('start');
/*TESTHOOK*/
})();
