// road.js: side-on pixel-art travel animation between two places.
// Global `Road.play(canvas, trip, callbacks)`; see /tmp/ui/road.md for the brief.
// Self-contained: draws all its own art in the project palette (art/sprites.py PAL).
// Optional: near entries may carry people ('Roduro'|'Qotiro'|'Horaro'|'Tadoro', default Roduro) and coast; trip.fromPeople / trip.toPeople style the start and end towns.
(function () {
  'use strict';

  // ---------- palette ----------
  const G = ['#23402c', '#35603a', '#558a45', '#86b45e'], E = ['#3b2a22', '#5c4230', '#836043', '#ad8a5f'],
    S = ['#262833', '#3e4250', '#5d6474', '#8a92a0'], C = ['#1b1620', '#2f2532', '#4a3a45'],
    Wt = ['#18284a', '#24467a', '#3a72a8', '#73acd0'], Wd = ['#33201a', '#57351f', '#80542b', '#ad7d3c'],
    Sd = ['#9a7c52', '#c4a571', '#e3cc98'], Sk = ['#5e3a2b', '#9c6446', '#d39a70'], R = ['#5c2027', '#9a3530', '#cf6340'],
    Au = ['#9c7418', '#d1a62a', '#f1d877'], B = ['#a89d84', '#d9d0b4', '#f3ecd6'], F = ['#d4531a', '#f39a2c', '#fbe17a'],
    T = ['#1e5c5c', '#3a9a8e', '#7fd8c4'], V = ['#352240', '#5c3a72', '#8f62a8'], K = '#14121b', SH = '#0c0a10', M = ['#4a5a2a', '#7a8a3a'];
  const rgbCache = {};
  const rgb = h => rgbCache[h] || (rgbCache[h] = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

  // ---------- deterministic noise ----------
  function h01(a, b) {
    let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x632be5ab, 0xc2b2ae35);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }
  function vn(x, seed) { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return h01(i, seed) * (1 - s) + h01(i + 1, seed) * s; }
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const BAYER = [0, 2, 3, 1]; // 2x2 ordered dither thresholds (/4)
  const dith = (x, y) => (BAYER[(x & 1) + ((y & 1) << 1)] + 0.5) / 4;

  // ---------- small sprite builder ----------
  function mk(w, h, fn) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
    const P = (x, y, col) => { if (x < 0 || y < 0 || x >= w || y >= h || !col) return; g.fillStyle = col; g.fillRect(x | 0, y | 0, 1, 1); };
    const Rr = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, ww | 0, hh | 0); };
    const meta = fn(P, Rr, g) || {}; meta.cv = cv; meta.w = w; meta.h = h; return meta;
  }
  const cache = new Map();
  const spr = (key, fn) => { let s = cache.get(key); if (!s) { s = fn(); cache.set(key, s); } return s; };
  function tinted(base, col, a, key) { // red wash for hostile sites
    return spr(key, () => mk(base.w, base.h, (P, Rr, g) => { g.drawImage(base.cv, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a; g.fillStyle = col; g.fillRect(0, 0, base.w, base.h); return Object.assign({}, base, { cv: undefined }); }));
  }

  // seasonal ramps
  const SEAS = ['spring', 'summer', 'autumn', 'winter'];
  const leafRamp = (season, v) => {
    if (season === 'spring') return [G[1], G[2], G[3]];
    if (season === 'autumn') return [[R[0], R[1], R[2]], [Au[0], Au[1], Au[2]], [M[0], Au[0], Au[1]], [R[0], F[0], Au[1]]][v % 4];
    return [G[0], G[1], G[2]];
  };

  function sprDecid(seed, size, season, bare) {
    return spr(`d${seed}|${size}|${season}|${bare}`, () => {
      const w = size, ch = Math.round(size * 0.85), th = size > 9 ? 4 : 3, h = ch + th;
      return mk(w, h, (P) => {
        const tx = Math.floor((w - 1) / 2);
        if (season === 'winter') {
          for (let y = 1; y < h; y++) P(tx, y, Wd[1]);
          if (w > 9) for (let y = ch - 2; y < h; y++) P(tx + 1, y, Wd[0]);
          const nb = 3 + (seed % 3);
          for (let i = 0; i < nb; i++) {
            const y0 = 2 + Math.floor(h01(seed, i) * (ch - 2)), dir = i % 2 ? 1 : -1, len = 2 + Math.floor(h01(seed, i + 9) * (w / 2 - 1));
            for (let k = 1; k <= len; k++) { const x = tx + dir * k, y = y0 - Math.floor(k * 0.7); P(x, y, k === len ? Wd[2] : Wd[1]); if (!bare && (k === len || h01(seed + k, i) < 0.3)) P(x, y - 1, B[2]); }
          }
          P(tx, 0, Wd[2]); if (!bare) P(tx, 1, B[2]);
          return;
        }
        const [d, m, l] = leafRamp(season, seed);
        const cx = (w - 1) / 2, cy = (ch - 1) / 2, rx = w / 2, ry = ch / 2;
        for (let y = 0; y < ch; y++) for (let x = 0; x < w; x++) {
          const dx = (x - cx) / rx, dy = (y - cy) / ry, a = Math.atan2(dy, dx);
          const rr = 0.86 + 0.18 * vn(a * 2.2 + 7, seed);
          if (dx * dx + dy * dy > rr * rr) continue;
          let n = dx * 0.6 + dy * 0.8 + (h01((x >> 1) + seed * 7, (y >> 1)) - 0.5) * 0.7;
          let col = n < -0.42 ? l : n > 0.3 ? d : m;
          if (season === 'spring' && n < 0.3) { const q = h01(x + seed * 31, y * 7); if (q < 0.2) col = B[2]; else if (q < 0.25) col = R[2]; }
          P(x, y, col);
        }
        for (let y = ch - 1; y < h; y++) { P(tx, y, Wd[1]); if (w > 9) P(tx + 1, y, Wd[0]); }
        if (w > 9) { P(tx - 1, h - 1, Wd[1]); P(tx + 2, h - 1, Wd[0]); }
      });
    });
  }
  function sprPine(seed, size, season, snowy) {
    return spr(`p${seed}|${size}|${season}|${snowy}`, () => {
      const w = size | 1, h = Math.round(size * 1.6), body = h - 2, cx = (w - 1) / 2;
      return mk(w, h, (P) => {
        const snow = snowy || season === 'winter';
        for (let y = 0; y < body; y++) {
          const tier = (y % 4), half = Math.max(0, Math.round((y / body) * (w / 2) - (3 - tier) * 0.45));
          for (let x = Math.ceil(cx - half); x <= Math.floor(cx + half); x++) {
            const dx = x - cx; let col = dx < -half + 1 ? G[2] : dx > 0 ? G[0] : G[1];
            if (snow && (tier === 0 || (dx < -half + 1 && h01(x, y + seed) < 0.6))) col = tier === 0 ? B[2] : B[1];
            P(x, y, col);
          }
        }
        P(Math.round(cx), 0, snow ? B[2] : G[1]);
        for (let y = body; y < h; y++) P(Math.floor(cx), y, Wd[1]);
      });
    });
  }
  function sprBush(seed, season, dark) {
    return spr(`b${seed}|${season}|${dark}`, () => mk(7, 4, (P) => {
      let [d, m, l] = season === 'winter' ? [S[2], B[1], B[2]] : leafRamp(season === 'spring' ? 'summer' : season, seed);
      if (dark && season !== 'winter') [d, m, l] = season === 'autumn' ? [G[0], M[0], M[1]] : [G[0], G[1], G[2]];
      for (let y = 0; y < 4; y++) for (let x = 0; x < 7; x++) {
        const dx = (x - 3) / 3.5, dy = (y - 2.4) / 2.4; if (dx * dx + dy * dy > 1) continue;
        P(x, y, y === 3 ? d : (dx + dy < -0.5 ? l : dx + dy > 0.4 ? d : m));
      }
    }));
  }
  function sprReeds(seed, season) {
    return spr(`r${seed}|${season}`, () => mk(6, 8, (P) => {
      const stem = season === 'winter' ? Sd[0] : season === 'autumn' ? Sd[1] : M[1];
      for (let i = 0; i < 4; i++) {
        const x = Math.floor(h01(seed, i) * 6), ht = 4 + Math.floor(h01(seed, i + 5) * 4);
        for (let y = 8 - ht; y < 8; y++) P(x, y, y > 5 ? M[0] : stem);
        if (i % 2 === 0) { P(x, 8 - ht, Wd[1]); P(x, 9 - ht, Wd[1]); }
      }
    }));
  }
  function sprRock(seed, size, season) {
    return spr(`k${seed}|${size}|${season}`, () => {
      const w = size, h = Math.max(3, Math.round(size * 0.6));
      return mk(w, h, (P) => {
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const dx = (x - (w - 1) / 2) / (w / 2), dy = (y - h) / h; const r = 0.9 + 0.2 * vn(x * 0.9, seed);
          if (dx * dx + dy * dy > r * r) continue;
          let col = dx + dy * 1.2 < -0.9 ? S[3] : dx > 0.35 || y === h - 1 ? S[1] : S[2];
          if (season === 'winter' && (y === 0 || (y < h / 2 && dx < 0 && h01(x, seed) < 0.5))) col = B[2];
          P(x, y, col);
        }
      });
    });
  }
  function sprDrift(seed) {
    return spr(`dr${seed}`, () => mk(10, 3, (P) => {
      for (let x = 0; x < 10; x++) { const hgt = Math.round(3 * Math.sin(Math.PI * (x + 0.5) / 10) * (0.7 + 0.3 * h01(seed, x))); for (let y = 3 - hgt; y < 3; y++) P(x, y, y === 3 - hgt ? B[2] : x > 6 ? S[3] : B[1]); }
    }));
  }
  function sprTuft(kind, seed, season) {
    return spr(`t${kind}|${seed}|${season}`, () => mk(5, 4, (P) => {
      if (kind === 'stone') { P(1, 3, S[1]); P(2, 3, S[1]); P(1, 2, S[3]); P(2, 2, S[2]); if (seed % 2) { P(3, 3, S[1]); } if (season === 'winter') P(1, 2, B[2]); return; }
      if (kind === 'snow') { P(0, 3, B[1]); P(1, 2, B[2]); P(2, 2, B[2]); P(3, 3, B[1]); P(1, 3, B[1]); P(2, 3, B[1]); return; }
      const g1 = kind === 'sand' ? Sd[0] : kind === 'reed' ? M[1] : season === 'autumn' ? Au[0] : season === 'winter' ? Sd[0] : G[2];
      const g2 = kind === 'sand' ? M[0] : kind === 'reed' ? M[0] : season === 'autumn' ? M[0] : season === 'winter' ? E[2] : G[1];
      P(2, 0, g1); P(1, 1, g1); P(2, 1, g2); P(3, 1, g1); P(0, 2, g1); P(2, 2, g2); P(4, 2, g1); P(1, 3, g2); P(2, 3, g2); P(3, 3, g2);
      if (kind === 'reed') { P(2, 0, Wd[1]); }
      if (season === 'spring' && seed % 3 === 0) P(2, 0, seed % 2 ? B[2] : Au[2]);
      if (season === 'autumn' && seed % 3 === 0) P(3, 0, R[2]);
    }));
  }

  // houses: wall + roof, side-on, light from the left. Returns window pixels and chimney for lights/smoke.
  function sprHouse(seed, season, big) {
    return spr(`h${seed}|${season}|${big}`, () => {
      const r = i => h01(seed, i);
      const w = (big ? 13 : 10) + Math.floor(r(1) * 4), wallH = (big ? 7 : 5) + Math.floor(r(2) * 2), roofH = 4 + Math.floor(r(3) * 2);
      const gable = r(4) < 0.45, chim = r(5) < 0.6;
      const h = wallH + roofH + (chim ? 2 : 0), top = h - wallH - roofH;
      const wallT = Math.floor(r(6) * 3), roofT = Math.floor(r(7) * 3);
      const wall = [[B[0], B[1], Wd[1]], [S[1], S[2], S[0]], [Wd[1], Wd[2], Wd[0]]][wallT];
      const roof = [[E[3], Sd[1], Sd[0]], [R[0], R[1], R[2]], [S[0], S[1], S[2]]][roofT];
      const meta = { windows: [], smoke: null };
      const cv = mk(w, h, (P) => {
        // wall
        for (let y = h - wallH; y < h; y++) for (let x = 0; x < w; x++) {
          let c = x >= w - 2 ? wall[0] : wall[1];
          if (wallT === 0 && (x === 0 || x === w - 1 || y === h - wallH)) c = Wd[1];
          if (wallT === 1 && ((y + (x >> 1)) % 3 === 0) && h01(x, y + seed) < 0.4) c = wall[2];
          if (wallT === 2 && x % 3 === 2) c = wall[2];
          P(x, y, c);
        }
        // roof
        for (let y = 0; y < roofH; y++) {
          const yy = top + y;
          let x0, x1;
          if (gable) { const half = Math.round(((y + 1) / roofH) * (w / 2 + 1)); x0 = Math.floor(w / 2) - half; x1 = Math.ceil(w / 2) - 1 + half; }
          else { x0 = roofH - 1 - y - 1; x1 = w - (roofH - 1 - y); }
          for (let x = x0; x <= x1; x++) {
            let c = (x - x0) < 2 ? roof[2] : (x1 - x) < 2 ? roof[0] : roof[1];
            if (y === roofH - 1) c = roof[0];
            if (roofT === 1 && y % 2 === 1 && x % 2 === 0) c = roof[0];
            if (roofT === 0 && h01(x, yy + seed) < 0.2) c = roof[0];
            if (season === 'winter' && (y === 0 || (y < 2 && h01(x, seed) < 0.7))) c = B[2];
            P(x, yy, c);
          }
        }
        // chimney
        if (chim) { const cx = gable ? w - 4 : Math.floor(w * 0.7); for (let y = 0; y < 3; y++) { P(cx, y + top - 1 + 1, S[1]); P(cx + 1, y + top - 1 + 1, S[0]); } meta.smoke = [cx, top - 1]; }
        // door + windows
        const dx = 2 + Math.floor(r(8) * (w - 6)); for (let y = h - 3; y < h; y++) { P(dx, y, Wd[0]); P(dx + 1, y, Wd[0]); }
        P(dx + 1, h - 2, Au[1]);
        const wy = h - wallH + 2;
        for (let x = 1; x < w - 2; x += 4) { if (Math.abs(x - dx) < 3) continue; P(x, wy, K); P(x + 1, wy, K); meta.windows.push([x, wy], [x + 1, wy]); }
      });
      return Object.assign(cv, meta);
    });
  }
  // ---------- houses in the style of the place's main people (the owner's concept art), side-on, light from the left ----------
  // each returns { cv, w, h, windows: [[x, y]...] (lit at night), smoke: [x, y] | null }
  const normPeople = p => { const s = String(p || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); return s.startsWith('qot') ? 'Qotiro' : s.startsWith('hor') ? 'Horaro' : s.startsWith('tad') ? 'Tadoro' : 'Roduro'; };
  const lighter = { [S[0]]: S[1], [S[1]]: S[2], [S[2]]: S[3], [S[3]]: S[3] };
  // Roduro: grown dark stone, a dome or a barrel vault, ring grain round a round-topped plank door, round amber windows, moss on top, firewood and a pot by the door
  function sprRoduro(seed, season, big) {
    return spr(`R${seed}|${season}|${big}`, () => {
      const r = i => h01(seed, i), vault = r(1) < 0.45;
      const w = vault ? (big ? 18 : 14) + Math.floor(r(2) * 4) : (big ? 15 : 11) + Math.floor(r(2) * 3);
      const bh = vault ? (big ? 10 : 8) : (big ? 12 : 9) + Math.floor(r(3) * 2), chim = r(5) < 0.55, extra = 7;
      const W = w + extra, H = bh + (chim ? 3 : 0), meta = { windows: [], smoke: null };
      const dw = big ? 4 : 3, dh = big ? 6 : 5, dcx = vault ? w - 3 - dw / 2 : w / 2 + (r(6) < 0.5 ? -1 : 1), rr = Math.min(bh - 1, vault ? 5 : 99);
      const inside = (x, y) => { if (x < 0 || x >= w || y < H - bh || y >= H) return false;
        if (!vault) { const dx = (x + 0.5 - w / 2) / (w / 2), dy = (y + 0.5 - H) / bh; return dx * dx + dy * dy <= 1; }
        const fy = H - 0.5 - y, end = Math.min(x + 0.5, w - 0.5 - x); return end >= rr || fy <= bh - rr || Math.hypot(rr - end, fy - (bh - rr)) <= rr; };
      const isDoor = (x, y) => Math.abs(x + 0.5 - dcx) < dw / 2 && y >= H - dh && !(y === H - dh && (Math.abs(x + 0.5 - dcx) > dw / 2 - 1) && dw > 2);
      const cv = mk(W, H, (P) => {
        for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { if (!inside(x, y)) continue;
          const dx = (x + 0.5 - w / 2) / (w / 2); let c = vault ? (x < 2 ? S[2] : x >= w - 2 ? S[0] : S[1]) : (dx < -0.55 ? S[2] : dx > 0.55 ? S[0] : S[1]);
          const ring = Math.hypot(x + 0.5 - dcx, (y + 0.5 - H) * 0.95);
          if (ring > dh + 2.5 && Math.floor(ring) % 2 === 0) c = lighter[c];
          P(x, y, c); }
        // the door in its deep ringed arch
        for (let y = H - dh - 2; y < H; y++) for (let x = Math.floor(dcx - dw / 2) - 2; x < dcx + dw / 2 + 2; x++) { if (!inside(x, y) || isDoor(x, y)) continue;
          let d = 9; for (let yy = H - dh; yy < H; yy++) for (let xx = Math.floor(dcx - dw / 2); xx < dcx + dw / 2; xx++) if (isDoor(xx, yy)) d = Math.min(d, Math.max(Math.abs(xx - x), Math.abs(yy - y)));
          if (d === 1) P(x, y, x < dcx ? S[3] : S[2]); else if (d === 2) P(x, y, S[0]); }
        for (let y = H - dh; y < H; y++) for (let x = Math.floor(dcx - dw / 2); x < dcx + dw / 2; x++) if (isDoor(x, y)) P(x, y, y === H - 1 ? Wd[0] : (x & 1) ? Wd[1] : Wd[2]);
        P(Math.floor(dcx + dw / 2) - 1, H - 3, Au[1]);
        // round amber windows, away from the door
        const wins = vault ? [3, 3 + Math.floor((w - 12) / 2)].filter(x => x + 2 < dcx - dw / 2 - 2) : [Math.round(w * 0.2), Math.round(w * 0.72)].filter(x => Math.abs(x + 1 - dcx) > dw / 2 + 3);
        const wy = H - (big ? 7 : 6);
        for (const x of wins) { if (!inside(x, wy - 1) || !inside(x + 1, wy - 1)) continue; P(x, wy - 1, S[3]); P(x + 1, wy - 1, S[2]); P(x, wy, Au[2]); P(x + 1, wy, Au[1]); P(x, wy + 1, Au[1]); P(x + 1, wy + 1, Au[0]); meta.windows.push([x, wy], [x + 1, wy], [x, wy + 1], [x + 1, wy + 1]); }
        // moss (and snow in winter) along the top, the odd drip of ivy down the wall
        for (let x = 0; x < w; x++) { let y0 = -1; for (let y = 0; y < H; y++) if (inside(x, y)) { y0 = y; break; } if (y0 < 0) continue;
          const m = h01(x, seed + 3), lit = x < w * 0.55;
          if (season === 'winter') { P(x, y0, B[2]); if (m < 0.5) P(x, y0 + 1, lit ? B[1] : M[0]); continue; }
          P(x, y0, lit ? M[1] : G[1]); if (m < 0.6) P(x, y0 + 1, lit ? G[2] : M[0]); if (m < 0.18) { P(x, y0 + 2, G[1]); if (!isDoor(x, y0 + 3)) P(x, y0 + 3, G[0]); } }
        // crystal lamp on an iron bracket beside the door
        const lx = Math.round(dcx + dw / 2 + 1); if (inside(lx, H - dh - 1)) { P(lx, H - dh, K); P(lx, H - dh - 1, Au[2]); P(lx, H - dh - 2, Au[1]); meta.windows.push([lx, H - dh - 1]); }
        if (chim) { const cx = Math.round(w * (vault ? 0.3 : 0.62)); let y0 = 0; while (y0 < H && !inside(cx, y0)) y0++; for (let y = y0 - 3; y < y0 + 1; y++) { P(cx, y, S[2]); P(cx + 1, y, S[0]); } P(cx, y0 - 3, S[3]); meta.smoke = [cx, y0 - 4]; }
        // stacked firewood and a terracotta pot
        const fx = w + 1; for (let k = 0; k < 3; k++) for (let j = 0; j < 3 - (k === 2 ? 1 : 0); j++) { P(fx + j * 2 + (k === 2 ? 1 : 0), H - 1 - k, Wd[3]); P(fx + j * 2 + 1 + (k === 2 ? 1 : 0), H - 1 - k, Wd[1]); }
        if (r(7) < 0.7) { P(fx + 5, H - 1, R[0]); P(fx + 6, H - 1, R[1]); P(fx + 5, H - 2, Sk[1]); P(fx + 6, H - 2, R[1]); P(fx + 5, H - 3, Sk[0]); }
      });
      return Object.assign(cv, meta);
    });
  }
  // Qotiro: grey dressed stone blocks, stepped, flat roofs, outside stairs, rust awning on the roof terrace, a bronze sun over the door
  function sprQotiro(seed, season, big) {
    return spr(`Q${seed}|${season}|${big}`, () => {
      const r = i => h01(seed, i), w = (big ? 16 : 12) + Math.floor(r(1) * 3), h1 = big ? 8 : 6, h2 = big ? 5 : 4, w2 = Math.round(w * 0.55), x2 = 1 + Math.floor(r(2) * 2);
      const W = w + h1, H = h1 + h2 + 1, meta = { windows: [], smoke: null }, win = season === 'winter';
      const cv = mk(W, H, (P) => {
        const block = (x0, y0, bw, bh) => { for (let y = y0; y < y0 + bh; y++) for (let x = x0; x < x0 + bw; x++) { const fy = y - y0, row = Math.floor((fy - 1) / 2);
            let c = x === x0 + bw - 1 ? S[1] : S[2]; if (fy === 0) c = win ? B[2] : S[3]; else if ((fy - 1) % 2 === 1 && fy < bh - 1) c = x === x0 + bw - 1 ? S[1] : '#7d8592'; else if ((x - x0 + row * 3) % 5 === 0 && fy > 0) c = S[1]; if (fy === bh - 1) c = S[1]; P(x, y, c); } };
        block(x2, H - h1 - h2, w2, h2 + 1); block(0, H - h1, w, h1);
        // door with a pale lintel and the sun over it
        const dx = 2 + Math.floor(r(3) * 2); for (let y = H - 4; y < H; y++) { P(dx, y, Wd[0]); P(dx + 1, y, Wd[1]); } P(dx - 1, H - 5, B[0]); P(dx, H - 5, B[1]); P(dx + 1, H - 5, B[1]); P(dx + 2, H - 5, B[0]); P(dx, H - 6, Au[1]); P(dx + 1, H - 6, Au[0]);
        // small deep-set windows
        const wy = H - h1 + 2; for (let x = dx + 4; x < w - 2; x += 3) { P(x, wy, K); P(x, wy + 1, K); meta.windows.push([x, wy], [x, wy + 1]); }
        const uy = H - h1 - h2 + 2; for (let x = x2 + 2; x < x2 + w2 - 1; x += 3) { P(x, uy, K); meta.windows.push([x, uy]); }
        // outside stairs up the right side to the roof
        for (let k = 0; k < h1; k++) { const x = w + h1 - 1 - k, y = H - 1 - k; P(x, y, win && k % 2 ? B[2] : S[3]); for (let yy = y + 1; yy < H; yy++) P(x, yy, yy === y + 1 ? S[1] : S[2]); }
        // the roof terrace: a rust awning on poles, a pot of herbs
        const ax = x2 + w2 + 1, aw = Math.min(6, w - ax - 1), ay = H - h1 - 4;
        if (aw >= 3) { for (let x = ax; x < ax + aw; x++) { P(x, ay + (x - ax > aw / 2 ? 1 : 0), R[2]); P(x, ay + 1 + (x - ax > aw / 2 ? 1 : 0), x - ax > aw / 2 ? R[0] : R[1]); } for (let y = ay + 2; y < H - h1; y++) { P(ax, y, Wd[1]); P(ax + aw - 1, y + 1, Wd[1]); } if (win) P(ax + 1, ay, B[2]); }
        const px = w - 2; P(px, H - h1 - 1, Sk[1]); P(px, H - h1 - 2, win ? B[2] : G[2]); P(px + 1, H - h1 - 2, win ? B[1] : G[1]);
      });
      return Object.assign(cv, meta);
    });
  }
  // Horaro: a dark wicker egg on thick stilts, plank deck with a rope rail and a ladder; over the water on the coast. Sometimes an upturned boat hull.
  function sprHoraro(seed, season, big, coast) {
    return spr(`H${seed}|${season}|${big}|${coast}`, () => {
      const r = i => h01(seed, i), meta = { windows: [], smoke: null }, win = season === 'winter';
      if (!big && r(9) < 0.3) { // upturned hull on the shore stones
        const w = 14, h = 7, W = w, H = h + 2;
        const cv = mk(W, H, (P) => {
          for (let x = 0; x < W; x++) { P(x, H - 1, h01(x, seed) < 0.5 ? S[1] : S[2]); if (h01(x, seed + 1) < 0.4) P(x, H - 2, S[2]); }
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (x + 0.5 - w * 0.55) / (w * 0.5), dy = (y + 0.5 - h) / h; if (dx * dx * 0.9 + dy * dy > 1 || (x === 0 && y < h - 2)) continue; P(x, y + 0, y % 2 ? (dx > 0.5 ? Wd[0] : Wd[1]) : (dx < -0.3 ? Wd[3] : Wd[2])); if (win && y === 0) P(x, y, B[2]); }
          P(4, h - 3, Au[1]); P(5, h - 3, Au[2]); meta.windows.push([4, h - 3], [5, h - 3]); for (let y = h - 4; y < h; y++) { P(8, y, K); P(9, y, Wd[0]); } P(9, -1 + 1, S[1]); P(10, 0, S[1]); meta.smoke = [10, -1];
        });
        return Object.assign(cv, meta);
      }
      const w = (big ? 16 : 12) + Math.floor(r(1) * 3), eh = big ? 9 : 7, legs = 4, bot = coast ? 3 : 2, W = w + 4, H = eh + 1 + legs + bot, dk = H - bot - legs - 1;
      const cv = mk(W, H, (P) => {
        if (coast) for (let y = H - bot; y < H; y++) for (let x = 0; x < W; x++) P(x, y, y === H - bot ? Wt[2] : (h01(x, y + seed) < 0.12 ? Wt[3] : Wt[1]));
        else for (let x = 0; x < w; x++) { P(x, H - 1, h01(x, seed) < 0.5 ? S[1] : S[2]); if (h01(x, seed + 2) < 0.5) P(x, H - 2, S[2]); }
        for (const lx of [1, Math.floor(w / 2) - 1, w - 3]) for (let y = dk + 1; y < H - (coast ? 1 : 1); y++) { P(lx, y, S[1]); P(lx + 1, y, S[0]); }
        for (let x = 0; x < w + 3; x++) P(x, dk, (x & 3) === 0 ? Wd[1] : Wd[2]);
        for (let x = w; x < w + 3; x++) P(x, dk - 2, E[3]); P(w + 2, dk - 1, Wd[1]); P(w + 2, dk - 2, Wd[1]); P(w, dk - 1, Wd[1]);
        for (let y = dk + 1; y < H - 1; y++) { P(w + 1, y, Wd[2]); P(w + 3, y, Wd[2]); if ((y - dk) % 2 === 0) P(w + 2, y, Wd[1]); }
        const cx = w / 2, rx = w / 2 - 0.5;
        for (let y = dk - eh; y < dk; y++) for (let x = 0; x < w; x++) { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - dk) / eh; if (dx * dx + dy * dy > 1) continue;
          const strand = (x + (y % 2) * 2) % 4 !== 0; let c = strand ? (y % 2 ? E[1] : Wd[1]) : S[0];
          if (strand && dx < -0.2 && dy < -0.3) c = Wd[2]; if (strand && dx > 0.55) c = Wd[0]; if (win && dy < -0.8) c = B[2]; P(x, y, c); }
        const wx = Math.round(w * 0.28), wy = dk - Math.round(eh * 0.55); P(wx, wy, Au[2]); P(wx + 1, wy, Au[1]); P(wx, wy - 1, S[1]); P(wx + 1, wy - 1, S[1]); P(wx - 1, wy, S[1]); P(wx + 2, wy, S[1]); meta.windows.push([wx, wy], [wx + 1, wy]);
        const ddx = Math.round(w * 0.66); for (let y = dk - 4; y < dk; y++) { P(ddx, y, K); P(ddx + 1, y, y === dk - 4 ? Wd[0] : K); }
        if (big) { const px = 2; for (let y = dk - eh - 3; y < dk; y++) if (y < dk - eh + 1) P(px - 2, y + 3, Wd[1]); }
      });
      return Object.assign(cv, meta);
    });
  }
  // Tadoro: pale canvas tents with written marks
  function sprTadoro(seed, season, big) {
    return spr(`T${seed}|${season}|${big}`, () => {
      const r = i => h01(seed, i), w = (big ? 15 : 11) + (r(1) < 0.5 ? 0 : 2), h = big ? 12 : 9, W = w + 2, H = h + 2, cx = Math.floor(W / 2), meta = { windows: [], smoke: null };
      const lav = hex(mix(rgb(B[0]), rgb(V[2]), 0.22)), lavD = hex(mix(rgb(S[3]), rgb(V[1]), 0.25));
      const cv = mk(W, H, (P) => {
        P(cx, 0, Wd[1]); P(cx, 1, Wd[1]);
        for (let y = 2; y < H; y++) { const half = Math.round((y - 1) / (H - 2) * (w / 2)); for (let x = cx - half; x <= cx + half; x++) { let c = x < cx - 1 ? B[1] : x <= cx ? lav : lavD; if (season === 'winter' && y < 4 + (x < cx ? 1 : 0)) c = B[2]; if (x === cx - half || x === cx + half) c = x < cx ? B[0] : S[2]; P(x, y, c); } }
        for (let y = H - 5; y < H; y++) { const hw = Math.floor((y - (H - 5)) / 2); for (let x = cx - hw; x <= cx + hw; x++) P(x, y, x < cx ? C[1] : C[0]); }
        for (let k = 0; k < (big ? 7 : 4); k++) { const y = 5 + Math.floor(r(10 + k) * (H - 8)), half = Math.round((y - 1) / (H - 2) * (w / 2)), x = cx - half + 1 + Math.floor(r(20 + k) * Math.max(1, half * 2 - 2)); if (Math.abs(x - cx) > 1) { P(x, y, V[1]); if (k % 2) P(x + 1, y, V[1]); } }
        P(0, H - 1, Wd[1]); P(W - 1, H - 1, Wd[1]);
      });
      return Object.assign(cv, meta);
    });
  }
  function sprHouseP(people, seed, season, big, coast) {
    const P = normPeople(people);
    return P === 'Qotiro' ? sprQotiro(seed, season, big) : P === 'Horaro' ? sprHoraro(seed, season, big, !!coast) : P === 'Tadoro' ? sprTadoro(seed, season, big) : sprRoduro(seed, season, big);
  }
  // Roduro tower of stacked ringed drums with an amber crystal crown (roduro_wizard_tower)
  function sprRTower(seed, season) {
    return spr(`rt${seed}|${season}`, () => {
      const meta = { windows: [] };
      const cv = mk(11, 26, (P) => {
        const drums = [[22, 26, 5], [15, 22, 4.5], [9, 15, 4], [5, 9, 3]];
        for (const [y0, y1, rx] of drums) for (let y = y0; y < y1; y++) for (let x = 0; x < 11; x++) { const dx = (x + 0.5 - 5.5) / rx, dy = (y + 0.5 - (y0 + y1) / 2) / ((y1 - y0) / 2 + 0.3); if (dx * dx + dy * dy > 1) continue;
          let c = dx < -0.5 ? S[2] : dx > 0.5 ? S[0] : S[1]; if (Math.floor(Math.hypot(dx * 4, dy * 3)) % 2 === 1 && c !== S[0]) c = lighter[c]; if (dy < -0.75) c = season === 'winter' ? B[2] : M[1]; P(x, y, c); }
        [[5, 0, Au[2]], [5, 1, Au[2]], [4, 2, Au[1]], [6, 2, Au[0]], [5, 2, Au[1]], [3, 3, Au[1]], [5, 3, Au[0]], [7, 3, Au[0]], [4, 4, Au[1]], [6, 4, Au[1]], [5, 4, Au[2]]].forEach(([x, y, c]) => P(x, y, c));
        for (const [x, y] of [[4, 11], [6, 18], [3, 18]]) { P(x, y, Au[1]); P(x + 1, y, Au[2]); meta.windows.push([x, y], [x + 1, y]); }
        for (let y = 23; y < 26; y++) { P(5, y, Wd[1]); P(6, y, Wd[2]); } P(4, 23, S[3]); P(7, 23, S[3]); P(5, 22, S[3]); P(6, 22, S[3]);
      });
      return Object.assign(cv, meta);
    });
  }
  // Horaro drying poles with nets and cloth; Tadoro banner pole; a camp fire
  function sprNets(seed) {
    return spr(`nets${seed}`, () => mk(12, 12, (P) => {
      for (let y = 1; y < 12; y++) { P(0, y, Wd[1]); P(11, y, Wd[1]); } for (let x = 0; x < 12; x++) P(x, 1, E[3]);
      for (let y = 2; y < 9; y++) for (let x = 1; x < 6; x++) if ((x + y) % 2 === 0) P(x, y, S[3]);
      const cl = [R[1], B[1], T[1]]; for (let k = 0; k < 3; k++) for (let y = 2; y < 6 + k; y++) P(7 + k, y, cl[(k + seed) % 3]);
    }));
  }
  function sprBanner(seed) { return spr(`ban${seed}`, () => mk(7, 16, (P) => { for (let y = 0; y < 16; y++) P(1, y, Wd[1]); for (let y = 1; y < 6; y++) for (let x = 2; x < 7 - (y > 3 ? y - 3 : 0); x++) P(x, y, y === 1 ? V[2] : V[1]); P(3, 3, B[1]); P(5, 2, B[1]); })); }
  function sprFire() { return spr('fire', () => Object.assign(mk(7, 5, (P) => { P(1, 4, Wd[1]); P(2, 4, Wd[0]); P(3, 4, Wd[1]); P(4, 4, Wd[0]); P(5, 4, Wd[1]); P(3, 3, F[0]); P(2, 3, F[1]); P(4, 3, F[0]); P(3, 2, F[2]); P(0, 4, S[2]); P(6, 4, S[2]); }), { fire: [3, 2], smoke: [3, 1] })); }
  function sprTower(seed, season, ruined) {
    return spr(`tw${seed}|${season}|${ruined}`, () => mk(9, 22, (P) => {
      const top = ruined ? 5 : 3;
      for (let y = top; y < 22; y++) for (let x = 1; x < 8; x++) {
        if (ruined && y < 8 && x > 2 + (y - top) * 1.5) continue;
        let c = x >= 6 ? S[1] : x === 1 ? S[3] : S[2]; if ((y + (x >> 1)) % 4 === 0 && h01(x, y) < 0.5) c = S[1]; P(x, y, c);
      }
      if (!ruined) { for (let x = 0; x < 9; x++) P(x, 3, x % 2 ? S[2] : S[3]); for (let x = 0; x < 9; x += 2) P(x, 2, S[2]); }
      else { P(2, top - 1, S[2]); P(1, 21, S[1]); P(8, 21, S[1]); P(0, 21, S[2]); }
      P(4, 9, K); P(4, 10, K); P(4, 15, K); P(4, 16, K); P(4, 21, Wd[0]); P(4, 20, Wd[0]); P(5, 21, Wd[0]); P(5, 20, Wd[0]);
      if (season === 'winter' && !ruined) for (let x = 0; x < 9; x += 2) P(x, 2, B[2]);
    }));
  }
  function sprSign(seed) {
    return spr('sign', () => mk(9, 9, (P) => {
      for (let y = 3; y < 9; y++) P(4, y, Wd[1]);
      for (let x = 0; x < 9; x++) for (let y = 0; y < 4; y++) P(x, y, x === 0 || y === 0 ? Wd[3] : x === 8 || y === 3 ? Wd[0] : Wd[2]);
      for (let x = 2; x < 7; x += 1) if (x !== 4) P(x, 2, Wd[0]);
    }));
  }
  function sprWell(season) {
    return spr('well' + season, () => mk(7, 8, (P) => {
      for (let x = 0; x < 7; x++) { P(x, 0, season === 'winter' ? B[2] : R[1]); }
      for (let x = 1; x < 6; x++) P(x, 1, R[0]);
      P(1, 2, Wd[1]); P(1, 3, Wd[1]); P(5, 2, Wd[1]); P(5, 3, Wd[1]); P(3, 2, Wd[0]); P(3, 3, S[3]);
      for (let y = 4; y < 8; y++) for (let x = 0; x < 7; x++) P(x, y, x === 0 ? S[3] : x === 6 ? S[1] : S[2]);
    }));
  }
  function sprHay(season) {
    return spr('hay' + season, () => mk(7, 6, (P) => {
      for (let y = 0; y < 6; y++) for (let x = 0; x < 7; x++) { const dx = (x - 3) / 3.5, dy = (y - 5) / 5.5; if (dx * dx + dy * dy > 1) continue; P(x, y, season === 'winter' && y < 2 ? B[2] : dx < -0.3 ? Au[2] : dx > 0.4 ? Au[0] : Au[1]); }
    }));
  }

  // ---------- site silhouettes ----------
  function siteShape(near) {
    const s = ((near.type || '') + ' ' + (near.what || '') + ' ' + (near.name || '')).toLowerCase();
    if (/overgrowth|grove|zone|thicket/.test(s)) return 'grove';
    if (/cave|grotto|cavern/.test(s)) return 'cave';
    if (/barrow|tomb|cairn|mound|howe/.test(s)) return 'barrow';
    if (/tower|lookout|signal|ward|watch/.test(s)) return 'tower';
    if (/camp|bandit|legion/.test(s)) return 'camp';
    if (/shrine|circle|stone|henge|altar/.test(s)) return 'stones';
    if (/lair|den|warren|nest|roost|hole/.test(s)) return 'den';
    if (/delv|mine|dig|pit/.test(s)) return 'mine';
    if (/homestead|farm|granary|toll|house|mill/.test(s)) return 'ruinhouse';
    if (/battle|field/.test(s)) return 'banners';
    return 'ruin';
  }
  function sprSite(shape, seed, season) {
    return spr(`s${shape}|${seed}|${season}`, () => {
      const grassTop = season === 'winter' ? [B[1], B[2]] : season === 'autumn' ? [M[0], M[1]] : [G[1], G[2]];
      const meta = { fire: null, smoke: null };
      let cv;
      if (shape === 'cave') cv = mk(22, 13, (P) => {
        for (let y = 0; y < 13; y++) for (let x = 0; x < 22; x++) {
          const dx = (x - 10.5) / 11, dy = (y - 13) / 13, r = 0.85 + 0.2 * vn(x * 0.7, seed); if (dx * dx + dy * dy > r * r) continue;
          let c = dx + dy < -0.9 ? S[3] : dx > 0.3 ? S[1] : S[2]; if (y < 3 && h01(x, seed) < 0.6) c = grassTop[(x + y) % 2]; P(x, y, c);
        }
        for (let y = 6; y < 13; y++) for (let x = 7; x < 15; x++) { const dx = (x - 10.5) / 4, dy = (y - 13) / 7; if (dx * dx + dy * dy <= 1) P(x, y, dx * dx + dy * dy > 0.6 ? C[0] : SH); }
      });
      else if (shape === 'barrow') cv = mk(24, 11, (P) => {
        for (let y = 0; y < 11; y++) for (let x = 0; x < 24; x++) { const dx = (x - 11.5) / 12, dy = (y - 11) / 8; if (dx * dx + dy * dy > 1) continue; P(x, y, dx + dy < -0.7 ? grassTop[1] : dx > 0.35 ? G[0] : grassTop[0]); }
        for (let y = 0; y < 5; y++) { P(11, y, S[3]); P(12, y, S[1]); }
        for (let y = 6; y < 11; y++) for (let x = 9; x < 15; x++) P(x, y, x === 9 || x === 14 || y === 6 ? S[2] : SH);
      });
      else if (shape === 'tower') cv = sprTower(seed, season, seed % 2 === 0).cv;
      else if (shape === 'camp') cv = mk(22, 10, (P) => {
        const tent = (ox, c) => { for (let y = 0; y < 8; y++) for (let x = -y / 1.3; x <= y / 1.3; x++) P(ox + Math.round(x), y + 2, x < -0.5 ? c[2] : x > 0.5 ? c[0] : c[1]); P(ox, 1, Wd[1]); };
        tent(5, [R[0], R[1], R[2]]); tent(16, [E[1], E[2], E[3]]);
        P(10, 9, Wd[1]); P(11, 9, Wd[0]); P(12, 9, Wd[1]); P(11, 8, F[0]); P(10, 8, F[1]); P(11, 7, F[2]);
        meta.fire = [11, 7]; meta.smoke = [11, 6];
      });
      else if (shape === 'stones') cv = mk(20, 11, (P) => {
        const st = [[2, 7], [7, 10], [12, 9], [17, 6]];
        st.forEach(([x0, ht], i) => { for (let y = 11 - ht; y < 11; y++) { P(x0, y, S[3]); P(x0 + 1, y, S[2]); P(x0 + 2, y, S[1]); } if (season === 'winter') P(x0, 11 - ht, B[2]); if (i === 1) { P(x0 + 1, 11 - ht + 3, T[2]); P(x0 + 1, 11 - ht + 4, T[1]); } });
        for (let x = 4; x < 7; x++) P(x, 10 - 7, S[2]);
      });
      else if (shape === 'den') cv = mk(20, 10, (P) => {
        for (let y = 0; y < 10; y++) for (let x = 0; x < 20; x++) { const dx = (x - 8) / 9, dy = (y - 10) / 10; if (dx * dx + dy * dy <= 1) P(x, y, dx + dy < -0.8 ? S[3] : dx > 0.3 ? S[1] : S[2]); }
        for (let y = 5; y < 10; y++) for (let x = 5; x < 11; x++) { const dx = (x - 8) / 3, dy = (y - 10) / 5; if (dx * dx + dy * dy <= 1) P(x, y, SH); }
        P(13, 9, B[1]); P(14, 9, B[2]); P(15, 9, B[1]); P(14, 8, B[1]); P(17, 9, B[0]); P(18, 9, B[1]);
      });
      else if (shape === 'mine') cv = mk(20, 12, (P) => {
        for (let y = 0; y < 12; y++) for (let x = 0; x < 20; x++) { const dx = (x - 9.5) / 10, dy = (y - 12) / 12; if (dx * dx + dy * dy <= 0.95) P(x, y, dx + dy < -0.8 ? E[3] : dx > 0.3 ? E[1] : E[2]); }
        for (let y = 5; y < 12; y++) for (let x = 7; x < 13; x++) P(x, y, SH);
        for (let y = 5; y < 12; y++) { P(6, y, Wd[2]); P(13, y, Wd[1]); } for (let x = 6; x < 14; x++) P(x, 4, Wd[2]);
      });
      else if (shape === 'ruinhouse') cv = mk(16, 11, (P) => {
        for (let y = 3; y < 11; y++) for (let x = 0; x < 16; x++) { if (y < 6 && (x > 5 && x < 11)) continue; if (y < 4 + (x % 5)) continue; P(x, y, h01(x, y + seed) < 0.35 ? K : x > 12 ? S[0] : S[1]); }
        for (let y = 0; y < 9; y++) P(3, y, Wd[0]); for (let x = 2; x < 8; x++) P(x, 1 + ((x - 2) >> 1), Wd[0]);
        for (let y = 7; y < 11; y++) { P(7, y, SH); P(8, y, SH); }
      });
      else if (shape === 'banners') cv = mk(18, 14, (P) => {
        for (let x = 0; x < 18; x++) { const hg = Math.round(2 * Math.sin(x / 3)) + 2; for (let y = 14 - hg; y < 14; y++) P(x, y, season === 'winter' ? B[1] : G[0]); }
        [[3, 12, 1], [9, 9, 0], [14, 11, -1]].forEach(([x0, ht, lean]) => { for (let y = 0; y < ht; y++) P(x0 + Math.round(lean * y / ht * 2), 14 - y, Wd[1]); const ty = 14 - ht; for (let y = 0; y < 3; y++) for (let x = 1; x < 4; x++) P(x0 + lean * 2 + x, ty + y + (x > 2 && y === 2 ? -9 : 0), y === 0 ? R[2] : R[1]); });
        P(6, 12, S[3]); P(7, 11, S[3]); P(12, 13, B[1]);
      });
      else if (shape === 'grove') cv = mk(22, 20, (P) => {
        for (let y = 0; y < 13; y++) for (let x = 0; x < 22; x++) {
          const dx = (x - 10.5) / 11, dy = (y - 6.5) / 6.8, r = 0.8 + 0.25 * vn(Math.atan2(dy, dx) * 3, seed); if (dx * dx + dy * dy > r * r) continue;
          const n = dx * 0.6 + dy * 0.8 + (h01(x >> 1, y >> 1) - 0.5) * 0.7; let c = n < -0.4 ? G[1] : n > 0.3 ? SH : G[0]; if (h01(x * 3, y + 5) < 0.07) c = V[2]; else if (h01(x, y * 3) < 0.04) c = T[2]; P(x, y, c);
        }
        for (let y = 11; y < 20; y++) { P(10, y, Wd[0]); P(11, y, Wd[1]); P(12, y, Wd[0]); }
        for (let i = 0; i < 4; i++) { const dir = i < 2 ? -1 : 1; for (let k = 1; k < 5 + i; k++) P(11 + dir * k, 19 - Math.floor(k / 2.5) + (i % 2), Wd[0]); }
      });
      else cv = mk(18, 12, (P) => { // ruin: broken walls and a column
        for (let x = 0; x < 18; x++) { const hgt = x < 3 ? 9 - x : x < 8 ? 4 + (x % 2) : x < 11 ? 2 : x < 13 ? 11 : 3 + (x % 3); for (let y = 12 - hgt; y < 12; y++) P(x, y, x === 11 || x === 0 ? S[3] : x === 12 ? S[1] : (y + x) % 3 === 0 ? S[1] : S[2]); }
        if (season === 'winter') { P(0, 3, B[2]); P(11, 1, B[2]); }
        P(5, 11, S[3]); P(15, 11, S[1]);
      });
      if (!cv.cv) cv = { cv, w: cv.width, h: cv.height };
      return Object.assign(cv, meta);
    });
  }

  // ---------- the traveller (side-on, facing right; 8x13) ----------
  // a hair, s skin, S skin shade, t tunic (gold), T tunic shade, r red trim, p pack, P pack shade, l legs, b boots, f spear shaft, x spear tip
  const WALK_TOP = ['..aaa...', '.aaaas..', '.aaass..', '.aasS...', 'pPtttt.f', 'pPttTst.', 'pPtTTt.f', 'pPrrrr.f', '.PtttT.f', '..tTT..f'];
  const WALK_LEGS = [['.lT..l.f', '.l...l.f', 'bb...bbf'], ['..ll...f', '..ll...f', '..bbb..f'], ['..l.l..f', '.l...l.f', 'bb...bbf']];
  const WKEY = { a: K, s: Sk[2], S: Sk[1], t: Au[1], T: Au[0], r: R[1], p: Wd[2], P: Wd[1], l: E[1], b: SH, f: Wd[2], x: S[3] };
  function sprWalker(fr) {
    return spr('walk' + fr, () => mk(8, 14, (P) => {
      const rows = ['.......x'].concat(WALK_TOP, WALK_LEGS[fr]);
      rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') P(x, y, WKEY[ch]); }));
      if (fr === 2) { P(1, 11, E[0]); P(5, 12, E[0]); } // far leg darker on the opposite stride
    }));
  }

  // ---------- terrain colours ----------
  // returns [base, alt, dark] hex for the land behind and before the road
  function groundCols(t, season) {
    const win = season === 'winter';
    switch (t) {
      case 's': return [B[2], B[1], S[3]];
      case 'm': return win ? [B[1], B[2], S[2]] : [S[2], S[1], S[0]];
      case 'r': return win ? [B[1], S[3], S[2]] : [S[2], E[3], S[1]];
      case 'b': return win ? [B[0], M[0], S[1]] : [M[0], G[0], C[1]];
      case 'w': case 'v': case 'l': case 'i': return [Sd[1], Sd[2], Sd[0]];
      case 'f': return win ? [B[1], B[0], S[2]] : season === 'autumn' ? [M[0], E[1], G[0]] : [G[1], G[0], SH];
      case 'h': return win ? [B[1], B[2], S[3]] : season === 'autumn' ? [M[1], M[0], E[1]] : season === 'spring' ? [G[2], G[3], G[1]] : [G[2], G[1], G[0]];
      default: return win ? [B[2], B[1], S[3]] : season === 'autumn' ? [M[1], Au[0], M[0]] : season === 'spring' ? [G[2], G[3], G[1]] : [G[2], G[1], G[0]];
    }
  }
  function fieldCol(id, season) {
    const opts = season === 'spring' ? [G[3], E[2], G[2], E[1]] : season === 'summer' ? [Au[1], G[2], Au[2], G[1]] : season === 'autumn' ? [Sd[1], E[2], M[1], Au[0]] : [B[2], B[1], B[2], B[1]];
    return opts[Math.floor(h01(id, 77) * 4)];
  }

  // sky keyframes over one game day: [time, top, horizon, tintColour, tintAlpha, night]
  // the island's weather: overcast grey-green skies, warm only low at dawn and dusk (the concept art's look)
  const SKY = [
    [0.00, '#3e4354', '#b48a74', '#a86448', 0.14, 0.4],
    [0.10, '#76858a', '#c2ccc4', '#000000', 0.0, 0],
    [0.55, '#76858a', '#c2ccc4', '#000000', 0.0, 0],
    [0.66, '#3d3c52', '#b07a5e', '#a0563a', 0.18, 0.15],
    [0.76, '#0d1119', '#1f2731', '#0b1220', 0.55, 1],
    [0.94, '#0d1119', '#1f2731', '#0b1220', 0.55, 1],
    [1.00, '#3e4354', '#b48a74', '#a86448', 0.14, 0.4],
  ];
  function skyAt(tod, season) {
    tod = ((tod % 1) + 1) % 1;
    let i = 0; while (i < SKY.length - 2 && SKY[i + 1][0] <= tod) i++;
    const a = SKY[i], b = SKY[i + 1], f = (tod - a[0]) / Math.max(1e-6, b[0] - a[0]);
    let top = mix(rgb(a[1]), rgb(b[1]), f), hor = mix(rgb(a[2]), rgb(b[2]), f);
    const night = a[5] + (b[5] - a[5]) * f;
    if (season === 'winter') { top = mix(top, [150, 158, 168], 0.3 * (1 - night)); hor = mix(hor, [208, 212, 214], 0.35 * (1 - night)); }
    if (season === 'autumn') hor = mix(hor, [214, 180, 140], 0.12 * (1 - night));
    if (season === 'summer') { top = mix(top, [110, 140, 160], 0.25 * (1 - night)); hor = mix(hor, [205, 215, 210], 0.2 * (1 - night)); }
    const ta = a[4] + (b[4] - a[4]) * f, tc = mix(rgb(a[3]), rgb(b[3]), f);
    return { top, hor, tint: tc, ta, night };
  }

  // ---------- route preparation ----------
  const FARH = { m: 34, s: 36, r: 15, h: 17, f: 7, p: 5, b: 3, w: 0, v: 0, l: 2, i: 3 };
  function prepare(trip) {
    let sm = Array.isArray(trip.samples) && trip.samples.length ? trip.samples : [{ t: 'p' }];
    const N = sm.length, Tt = new Array(N), riv = [];
    for (let i = 0; i < N; i++) { const t = String((sm[i] && sm[i].t) || 'p'); const lo = t.toLowerCase(); Tt[i] = FARH[lo] !== undefined ? lo : 'p'; }
    const ridge = new Float32Array(N), sea = new Float32Array(N), snowy = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      let mx = 0, sw = 0, cnt = 0, sn = 0;
      for (let j = i - 9; j <= i + 9; j++) {
        const t = Tt[clamp(j, 0, N - 1)], fall = 1 - Math.abs(i - j) / 11;
        mx = Math.max(mx, FARH[t] * fall);
        if (Math.abs(i - j) <= 6) { cnt++; if (t === 'w' || t === 'v') sw++; if ((t === 's' || t === 'm') && fall > 0.3) sn = 1; }
      }
      ridge[i] = mx; sea[i] = sw / cnt; snowy[i] = sn;
    }
    // smooth sea a little
    const sea2 = new Float32Array(N); for (let i = 0; i < N; i++) { let s = 0, c = 0; for (let j = i - 3; j <= i + 3; j++) { s += sea[clamp(j, 0, N - 1)]; c++; } sea2[i] = s / c; }
    // river crossings
    for (let i = 0; i < N; i++) if (sm[i] && sm[i].river) { let j = i; while (j + 1 < N && sm[j + 1] && sm[j + 1].river) j++; riv.push({ c: (i + j) / 2 + 0.5, bridge: h01(i, 991) < 0.6 }); i = j; }
    // places along the way
    const places = [];
    for (let i = 0; i < N; i++) {
      const nr = sm[i] && sm[i].near; if (!nr || !nr.name) continue;
      let j = i; for (let k = i + 1; k < Math.min(N, i + 4); k++) if (sm[k] && sm[k].near && sm[k].near.name === nr.name) j = k;
      while (j + 1 < N && sm[j + 1] && sm[j + 1].near && sm[j + 1].near.name === nr.name) j++;
      if (nr.name !== ((trip.from && trip.from.name) || trip.from) && nr.name !== ((trip.to && trip.to.name) || trip.to) && !places.some(p => p.name === nr.name)) places.push(Object.assign({ c: (i + j) / 2 + 0.5 }, nr));
      i = j;
    }
    return { N, T: Tt, ridge, sea: sea2, snowy, riv, places };
  }

  // ---------- play ----------
  function play(canvas, trip, cb) {
    trip = trip || {}; cb = cb || {};
    const ctx = canvas.getContext('2d');
    const season = SEAS.includes(trip.season) ? trip.season : 'summer';
    const days = Math.max(0.25, +trip.days || 1), dayN = Math.max(1, Math.ceil(days - 1e-9));
    const total = clamp(days * 2, 3, 12);
    const R0 = prepare(trip), N = R0.N;
    const SPEED = 52; // low-res px per second of walking at full pace
    const CELL = clamp(SPEED * total / N, 1.2, 40);
    const startTod = trip.start != null ? +trip.start : 0.08;
    const k1 = 0.16, k2 = 0.3;
    const blur = (arr, r) => { let a = arr; for (let pass = 0; pass < 2; pass++) { const o = new Float32Array(N); for (let i = 0; i < N; i++) { let sum = 0, c = 0; for (let j = i - r; j <= i + r; j++) { sum += a[clamp(j, 0, N - 1)]; c++; } o[i] = sum / c; } a = o; } return a; };
    const ridge1 = blur(R0.ridge, clamp(Math.round(14 / (CELL * k1)), 1, 40)), ridge2 = blur(R0.ridge, clamp(Math.round(10 / (CELL * k2)), 1, 30));
    // places: from/to towns at the ends, plus spacing so clusters and labels do not pile up
    const places = R0.places.slice();
    const endName = e => e && typeof e === 'object' ? e.name : e, endPeople = (e, p) => p || (e && typeof e === 'object' ? e.people : null);
    const endKind = e => (e && typeof e === 'object' && e.kind) || 'town', endSite = e => e && typeof e === 'object' && e.kind === 'site' ? { type: e.type, what: e.what, hostile: !!e.hostile } : {};
    const seaAt = c => R0.sea[clamp(Math.floor(c), 0, N - 1)];
    if (trip.from) places.push({ c: 0.4, name: endName(trip.from), kind: endKind(trip.from), origin: true, ...endSite(trip.from), people: endPeople(trip.from, trip.fromPeople), coast: (trip.from && trip.from.coast) || seaAt(0) > 0.15 });
    if (trip.to) places.push({ c: N - 0.2, name: endName(trip.to), kind: endKind(trip.to), dest: true, ...endSite(trip.to), people: endPeople(trip.to, trip.toPeople), coast: (trip.to && trip.to.coast) || seaAt(N - 1) > 0.15 });
    places.sort((a, b) => (a.origin ? -1 : b.origin ? 1 : a.dest ? 1 : b.dest ? -1 : a.c - b.c));
    places.forEach((p, i) => {
      p.seed = 1 + Math.floor(h01(i, (p.name || '').length * 13) * 9999);
      if (p.kind === 'site') p.shape = siteShape(p);
      else { // a cluster of houses in the style of the place's main people (default Roduro)
        p.people = normPeople(p.people); const coast = !!p.coast || seaAt(p.c) > 0.15; if (p.people === 'Horaro' && !coast) p.people = 'Roduro'; const n = p.kind === 'village' ? 2 + (p.seed % 2) : 4 + (p.seed % 2); p.houses = []; let x = -Math.floor(n * 6.5);
        for (let k = 0; k < n; k++) { const landK = p.people === 'Horaro' && k < Math.ceil(n / 2), hs = sprHouseP(landK ? 'Roduro' : p.people, p.seed * 7 + k, season, p.kind !== 'village' && k === (landK ? 0 : n - 1), coast && !landK); p.houses.push({ dx: x, s: hs }); x += hs.w + 1 + Math.floor(h01(p.seed, k) * 3); }
        p.extra = p.people === 'Horaro' ? 'nets' : p.people === 'Tadoro' ? (p.kind === 'village' ? 'fire' : 'banner') : p.kind === 'village' ? (p.seed % 2 ? 'hay' : 'well') : p.people === 'Roduro' ? 'rtower' : 'tower';
        p.halfW = Math.max(n * 6.5, x) + 8; }
      if (p.kind === 'site') p.halfW = 14;
    });
    // keep clusters (and their labels) apart: push forward from the origin, then back from the destination
    const gap = (a, b) => (a.halfW + b.halfW + 14) / CELL;
    for (let i = 1; i < places.length; i++) if (places[i].c - places[i - 1].c < gap(places[i - 1], places[i]) && !places[i].dest) places[i].c = places[i - 1].c + gap(places[i - 1], places[i]);
    for (let i = places.length - 2; i >= 0; i--) if (places[i + 1].c - places[i].c < gap(places[i], places[i + 1]) && !places[i].origin) places[i].c = places[i + 1].c - gap(places[i], places[i + 1]);

    // segments between stops
    const stopsIn = Array.isArray(trip.stops) ? trip.stops : [];
    const stopList = stopsIn.map((f, i) => ({ f: clamp(+f || 0, 0, 1), i })).sort((a, b) => a.f - b.f || a.i - b.i);
    const bounds = [0].concat(stopList.map(s => s.f), [1]);
    let frozen = false, seg = 0, segT = 0, waiting = false, stopped = false, finished = false, raf = 0, last = 0, clock = 0, frac = 0;
    const segDur = i => total * (bounds[i + 1] - bounds[i]);
    function eased(t, d) { // trapezoid velocity: ease in and out of every leg
      if (d <= 1e-6) return 1; t = clamp(t / d, 0, 1); const r = Math.min(0.45, Math.max(0.05, d * 0.3)) / d, rr = Math.min(r, 0.5), vmax = 1 / (1 - rr);
      if (t < rr) return vmax * t * t / (2 * rr); if (t < 1 - rr) return vmax * (rr / 2 + (t - rr)); return 1 - vmax * (1 - t) * (1 - t) / (2 * rr);
    }
    function advance(dt) {
      if (waiting || finished || stopped || frozen) return;
      segT += dt;
      const d = segDur(seg);
      frac = bounds[seg] + (bounds[seg + 1] - bounds[seg]) * eased(segT, d);
      if (segT >= d) {
        frac = bounds[seg + 1];
        if (seg < stopList.length) {
          const st = stopList[seg]; seg++; segT = 0; waiting = true;
          let pr; try { pr = cb.onStop ? cb.onStop(st.i) : null; } catch (e) { console.error(e); }
          Promise.resolve(pr).catch(e => console.error(e)).then(() => { waiting = false; });
        } else { finished = true; try { cb.onProgress && cb.onProgress(1, dayN); } catch (e) { } try { cb.onDone && cb.onDone(); } catch (e) { console.error(e); } }
      }
    }

    // buffers
    let lo = null, lctx = null, ob = null, octx = null, img = null, L = null;
    function layout() {
      const cw = canvas.width, ch = canvas.height; if (!cw || !ch) return false;
      const portrait = ch > cw * 1.2;
      const s = Math.max(2, portrait ? Math.floor(ch / 200) : Math.floor(Math.min(ch / 125, cw / 190)));
      const Wl = Math.ceil(cw / s), Hl = Math.ceil(ch / s);
      const inset = Math.max(0, Math.min(ch * 0.7, +(trip.inset ? trip.inset() : 0) || 0)), visH = Math.ceil((ch - inset) / s);
      const bb = inset > 0 ? Math.max(48, visH - Math.max(4, Math.round(visH * 0.06))) : portrait ? Math.round(Hl * 0.9) : Hl - Math.max(8, Math.round(Hl * 0.08));
      const tall = portrait || inset > 0, nearH = tall ? clamp(Math.round(bb * 0.07), 10, 18) : 10, roadH = 9, groundH = tall ? clamp(Math.round(bb * 0.3), 22, 64) : 22;
      const roadBot = bb - nearH, roadTop = roadBot - roadH, H0 = roadTop - groundH;
      L = { cw, ch, inset, s, Wl, Hl, bb, roadTop, roadBot, H0, portrait, wx: Math.round(Wl * (portrait ? 0.36 : 0.32)), ox: Math.floor((cw - Wl * s) / 2), oy: Math.floor((ch - Hl * s) / 2) };
      lo = document.createElement('canvas'); lo.width = Wl; lo.height = Hl; lctx = lo.getContext('2d');
      ob = document.createElement('canvas'); ob.width = Wl; ob.height = Hl; octx = ob.getContext('2d');
      img = lctx.createImageData(Wl, Hl);
      return true;
    }
    const rowK = y => y < L.H0 ? 0.45 : y < L.roadTop ? 0.45 + 0.45 * (y - L.H0) / (L.roadTop - 1 - L.H0) : y < L.roadBot ? 1 : y < L.bb ? 1.1 + 0.45 * (y - L.roadBot) / (L.bb - 1 - L.roadBot) : 1.6;
    const yOfK = k => Math.round(L.H0 + (k - 0.45) / 0.45 * (L.roadTop - 1 - L.H0));
    const terr = c => R0.T[clamp(Math.floor(c), 0, N - 1)];
    const interp = (arr, c) => { c = clamp(c - 0.5, 0, N - 1); const i = Math.floor(c), f = c - i; return arr[i] * (1 - f) + arr[Math.min(N - 1, i + 1)] * f; };

    function render(time) {
      if (!L || canvas.width !== L.cw || canvas.height !== L.ch || (trip.inset && Math.abs((+trip.inset() || 0) - L.inset) > 6)) if (!layout()) return;
      const { Wl, Hl, H0, roadTop, roadBot, bb, wx, s } = L;
      const cam = frac * N * CELL, camC = cam / CELL;
      const tod = startTod + frac * days, sky = skyAt(tod, season);
      const tintC = sky.tint, ta = sky.ta;
      const data = img.data;
      // per-column far ridges
      const fh1 = new Int16Array(Wl), fh2 = new Int16Array(Wl), sn1 = new Uint8Array(Wl), sn2 = new Uint8Array(Wl), seaRows = new Int8Array(Wl);
      const o1 = Math.floor(cam * k1), o2 = Math.floor(cam * k2), o0 = Math.floor(cam * 0.45);
      for (let x = 0; x < Wl; x++) {
        const c1 = camC + (x - wx) / (CELL * k1), c2 = camC + (x - wx) / (CELL * k2), c0 = camC + (x - wx) / (CELL * 0.45);
        const u1 = o1 + x - wx, u2 = o2 + x - wx;
        const p1 = interp(ridge1, c1), p2 = interp(ridge2, c2), se1 = interp(R0.sea, c1), se2 = interp(R0.sea, c2);
        const rdg = (x, sd) => 1 - Math.abs(2 * vn(x, sd) - 1);
        const j1 = clamp((p1 - 12) / 14, 0, 1), j2 = clamp((p2 - 12) / 14, 0, 1);
        const n1 = (1 - j1) * (0.75 * vn(u1 / 26, 11) + 0.25 * vn(u1 / 9, 14)) + j1 * (0.6 * rdg(u1 / 14, 12) + 0.3 * rdg(u1 / 6, 13) + 0.1 * vn(u1 / 2, 15));
        const n2 = (1 - j2) * (0.75 * vn(u2 / 21, 21) + 0.25 * vn(u2 / 8, 24)) + j2 * (0.6 * rdg(u2 / 11, 22) + 0.3 * rdg(u2 / 5, 23) + 0.1 * vn(u2 / 2, 25));
        fh1[x] = Math.round((p1 * (0.45 + 0.75 * n1) + 3) * (1 - clamp(se1 * 1.8, 0, 1)));
        fh2[x] = Math.round((p2 * 0.62 * (0.4 + 0.75 * n2) + 2) * (1 - clamp(se2 * 1.8, 0, 1)));
        sn1[x] = (R0.snowy[clamp(Math.floor(c1), 0, N - 1)] && fh1[x] > 18) || (season === 'winter' && fh1[x] > 8) ? 1 : 0;
        sn2[x] = (R0.snowy[clamp(Math.floor(c2), 0, N - 1)] && fh2[x] > 16) || (season === 'winter' && fh2[x] > 6) ? 1 : 0;
        seaRows[x] = Math.round(clamp(interp(R0.sea, c0) * 2.2, 0, 1) * 8);
      }
      const far1c = mix(rgb(S[2]), sky.hor, 0.5), far1d = mix(rgb(S[1]), sky.hor, 0.45), far1s = mix(rgb(B[2]), sky.hor, 0.35);
      const far2c = mix(rgb(G[0]), sky.hor, 0.25), far2d = mix(rgb(S[0]), sky.hor, 0.2), far2s = mix(rgb(B[1]), sky.hor, 0.2);
      // sun / moon
      let sunX = -99, sunY = 0, sunR = 0, sunCol = null, moon = false;
      const tday = ((tod % 1) + 1) % 1;
      if (tday < 0.72) { const f = tday / 0.72; sunX = Math.round(Wl * (0.08 + 0.84 * f)); sunY = Math.round(H0 - 8 - Math.sin(Math.PI * f) * (H0 - 14)); sunR = 3; sunCol = mix(rgb(F[2]), rgb(B[2]), Math.sin(Math.PI * f)); }
      else if (tday > 0.76) { const f = (tday - 0.76) / 0.24; sunX = Math.round(Wl * (0.15 + 0.7 * f)); sunY = Math.round(H0 - 10 - Math.sin(Math.PI * f) * (H0 - 18)); sunR = 3; sunCol = rgb(B[2]); moon = true; }
      // rivers per row
      const rivRows = [];
      for (let y = H0; y < bb; y++) {
        const k = rowK(y), spans = [];
        for (const rv of R0.riv) { const cx = wx + (rv.c * CELL - cam) * k, hw = 3 + 5 * k; if (cx + hw >= 0 && cx - hw < Wl) spans.push([cx - hw, cx + hw, rv]); }
        rivRows[y] = spans;
      }
      const tw = time * 0.001;
      const put = (i, c, tint) => { let r = c[0], g = c[1], b = c[2]; if (tint && ta > 0) { r += (tintC[0] - r) * ta; g += (tintC[1] - g) * ta; b += (tintC[2] - b) * ta; } data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255; };
      for (let y = 0; y < Hl; y++) {
        const k = rowK(y), off = Math.floor(cam * k);
        const tq = clamp(y / Math.max(1, H0), 0, 1) * 7;
        for (let x = 0; x < Wl; x++) {
          const i = (y * Wl + x) * 4;
          if (y < H0) {
            const t1 = H0 - fh1[x], t2 = H0 - fh2[x];
            if (y >= t2) { const top = y - t2; const lit2 = x + 1 < Wl && fh2[x + 1] >= fh2[x]; put(i, sn2[x] && top < Math.max(1, fh2[x] - 12) * 0.5 ? far2s : (!lit2 && top > 0) || (top > 4 && (x + y) % 5 === 0) ? far2d : far2c, true); continue; }
            if (y >= t1) { const top = y - t1, lit = x + 1 < Wl && fh1[x + 1] >= fh1[x]; put(i, sn1[x] && top < Math.max(1, (fh1[x] - 14)) * 0.55 ? far1s : (lit && top > 1 ? far1c : far1d), true); continue; }
            // sky
            const band = Math.floor(tq + dith(x, y) - 0.5) / 7;
            let c = mix(sky.top, sky.hor, clamp(band, 0, 1));
            if (sunCol) { const dx = x - sunX, dy = y - sunY, d2 = dx * dx + dy * dy; if (d2 <= sunR * sunR + 1) { c = mix(c, sunCol, moon ? 0.9 : 0.45); if (moon && (dx - 2) * (dx - 2) + (dy + 1) * (dy + 1) <= 6) c = mix(sky.top, sky.hor, clamp(sunY / H0, 0, 1)); } else if (!moon && d2 <= (sunR + 3) * (sunR + 3) && dith(x, y) < 0.5) c = mix(c, sunCol, 0.15); }
            { // banks of low cloud drifting slowly, lit pale on top and grey beneath
              const cu = x + cam * 0.04 + tw * 0.8, n2 = (fx, fy, sd) => { const y0 = Math.floor(fy), f = fy - y0, sm = f * f * (3 - 2 * f); return vn(fx, sd + y0 * 7) * (1 - sm) + vn(fx, sd + y0 * 7 + 7) * sm; };
              const band = n2(cu / 26, y / 6, 40) * 0.7 + n2(cu / 9, y / 2.5, 90) * 0.3 - clamp(1 - y / Math.max(1, H0), 0, 1) * 0.1;
              if (band > 0.58 - dith(x, y) * 0.08) c = mix(c, band > 0.66 ? mix(sky.hor, [236, 238, 232], 0.25) : mix(sky.top, [60, 66, 72], 0.25), 0.35 * (1 - sky.night * 0.6)); }
            if (sky.night > 0.2 && y < H0 - 6) { const hs = h01(x, y * 131); if (hs < 0.012) { const tw2 = 0.6 + 0.4 * Math.sin(tw * 3 + hs * 900); c = mix(c, rgb(B[2]), clamp((sky.night - 0.2) * 1.4, 0, 1) * tw2); } }
            put(i, c, false); continue;
          }
          const u = off + x - wx, c = u / (CELL * k);
          let col;
          if (y < roadTop) {
            const ry = y - H0, t = terr(c + (dith(x, y) - 0.5) * 0.3), gc = groundCols(t, season);
            if (seaRows[x] > 0 && ry < seaRows[x]) { col = ry === 0 ? rgb(Wt[1]) : (h01(u >> 1, y) < 0.08 + 0.05 * Math.sin(tw * 4 + u) ? rgb(Wt[3]) : rgb(ry > seaRows[x] - 2 ? Wt[2] : Wt[1])); }
            else if (seaRows[x] > 0 && ry < seaRows[x] + 2) col = rgb(ry === seaRows[x] ? B[1] : Sd[2]);
            else if (t === 'p' && R0.sea[clamp(Math.floor(c), 0, N - 1)] < 0.2) {
              const fp = c * CELL / 20 + 0.37, fid = Math.floor(fp), fr = fp - fid;
              if (fr < 0.06 || fr > 0.97) col = rgb(season === 'winter' ? S[3] : G[0]);
              else { const fc = fieldCol(fid, season); col = rgb(fc); if ((fc === E[2] || fc === E[1]) && (y & 1)) col = rgb(E[1] === fc ? E[0] : E[1]); else if (h01(u >> 1, y) < 0.12) col = mix(col, rgb(gc[2]), 0.4); }
            } else if (t === 'b' && vn(u / 5, y * 7 + 3) > 0.72) col = rgb(season === 'winter' ? S[3] : Wt[1]);
            else { const hs = h01(u >> 1, y); col = rgb(hs < 0.18 ? gc[1] : hs > 0.94 ? gc[2] : gc[0]); }
          } else if (y < roadBot) {
            const ry = y - roadTop, t = terr(c);
            if (t === 'b') { const pl = (u & 3) === 0; col = rgb(ry === 0 || ry === 8 ? Wd[0] : pl ? Wd[0] : ((u >> 2) % 3 === 0 ? Wd[1] : Wd[2])); }
            else {
              const base = season === 'winter' ? [B[1], E[2], B[2]] : (t === 'r' || t === 'm') ? [E[3], S[2], B[0]] : (t === 'w' || t === 'v') ? [Sd[1], E[3], Sd[2]] : [E[2], E[1], E[3]];
              col = rgb(base[0]);
              if (ry === 0) col = rgb(season === 'winter' ? B[2] : groundCols(t, season)[2]);
              else if (ry === 8) col = rgb(E[1]);
              else if ((ry === 3 || ry === 6) && h01(u >> 1, ry) < 0.7) col = rgb(base[1]);
              else if (h01(u, y) < 0.05) col = rgb(base[2]);
            }
          } else if (y < bb) {
            const t = terr(c + (dith(x, y) - 0.5) * 0.3), gc = groundCols(t, season);
            const hs = h01(u >> 1, y); col = mix(rgb(hs < 0.2 ? gc[1] : hs > 0.9 ? gc[2] : gc[0]), rgb(SH), 0.12);
            if (y === roadBot) col = mix(col, rgb(SH), 0.25);
          } else {
            const dy = y - bb, hs = h01(u, y);
            col = rgb(dy === 0 ? (season === 'winter' ? B[0] : G[0]) : dy < 4 ? E[1] : dy < 9 ? (hs < 0.06 ? S[1] : E[0]) : (hs < 0.04 ? S[0] : C[0]));
          }
          const rs = rivRows[y];
          if (rs && rs.length) for (const [x0, x1, rv] of rs) if (x >= x0 && x <= x1) {
            const edge = x - x0 < 1 || x1 - x < 1;
            if (y >= roadTop && y < roadBot && !rv.bridge) { col = rgb(edge ? E[1] : (h01(u, y + Math.floor(tw * 6)) < 0.15 ? Wt[3] : Wt[2])); break; }
            col = rgb(edge ? (season === 'winter' ? B[0] : M[0]) : (h01((u >> 1) + Math.floor(tw * 5), y) < 0.12 ? Wt[3] : season === 'winter' && y < roadTop ? B[0] : Wt[2]));
            break;
          }
          put(i, col, true);
        }
      }
      lctx.putImageData(img, 0, 0);

      // ---------- objects ----------
      octx.clearRect(0, 0, Wl, Hl);
      const lights = [], labels = [], smokes = [];
      const draw = (sp, sx, by) => { octx.drawImage(sp.cv, Math.round(sx - sp.w / 2), Math.round(by - sp.h)); };
      const nearPlace = (c, pad) => places.some(p => Math.abs(c - p.c) * CELL < p.halfW + pad);
      const nearRiver = c => R0.riv.some(r => Math.abs(c - r.c) * CELL < 10);
      function slots(k, sp, salt, fn) {
        const off = Math.floor(cam * k), u0 = off - wx - 30, u1 = off - wx + Wl + 30;
        for (let j = Math.floor(u0 / sp); j <= Math.ceil(u1 / sp); j++) {
          const u = j * sp + Math.floor(h01(j, salt) * sp * 0.8), c = u / (CELL * k);
          if (c < -2 || c > N + 2) continue;
          fn(terr(c), c, wx + u - off, j);
        }
      }
      // far tree line / scrub
      const layers = [[0.5, 4, 101], [0.62, 6, 202], [0.78, 9, 303]];
      for (const [k, sp, salt] of layers) {
        const by = yOfK(k) + 1, sz = k < 0.55 ? 0 : k < 0.7 ? 1 : 2;
        slots(k, sp, salt, (t, c, sx, j) => {
          if (k > 0.6 && (nearPlace(c, 4) || nearRiver(c))) return;
          const r = h01(j, salt + 1), v = Math.floor(h01(j, salt + 2) * 997);
          if (t === 'f') { if (r < 0.92) draw(r < 0.35 ? sprPine(v % 7, [7, 9, 11][sz] + (v % 2) * 2, season, false) : sprDecid(v % 9, [7, 9, 11][sz] + (v % 3), season), sx, by); }
          else if (t === 'p') { if (k > 0.55 && r < 0.05) draw(sprDecid(v % 9, 9 + (v % 3), season), sx, by); else if (k < 0.55 && r < 0.4 && R0.sea[clamp(Math.floor(c), 0, N - 1)] < 0.2) draw(sprBush(v % 5, season, true), sx, by); }
          else if (t === 'h') { if (r < 0.12) draw(sprDecid(v % 9, 8 + (v % 3), season), sx, by); else if (r < 0.4) draw(sprBush(v % 5, season, false), sx, by); else if (r < 0.48) draw(sprRock(v % 5, 5, season), sx, by); }
          else if (t === 'b') { if (r < 0.5) draw(sprReeds(v % 6, season), sx, by); else if (r < 0.55) draw(sprDecid(v % 9, 8, 'winter', true), sx, by); }
          else if (t === 'r') { if (r < 0.45) draw(sprRock(v % 6, 5 + sz * 2 + (v % 3), season), sx, by); else if (r < 0.52) draw(sprBush(v % 5, season, false), sx, by); }
          else if (t === 'm') { if (r < 0.35) draw(sprRock(v % 6, 6 + sz * 2 + (v % 3), season), sx, by); else if (r < 0.6) draw(sprPine(v % 7, [7, 9, 9][sz], season, true), sx, by); }
          else if (t === 's') { if (r < 0.4) draw(sprDrift(v % 5), sx, by); else if (r < 0.5) draw(sprPine(v % 7, [7, 9, 9][sz], season, true), sx, by); else if (r < 0.56) draw(sprRock(v % 6, 5, 'winter'), sx, by); }
          else if (t === 'w' || t === 'v' || t === 'i') { if (r < 0.15 && k > 0.55) draw(sprTuft('sand', v % 4, season), sx, by); }
        });
      }
      // places
      const nightOn = sky.night > 0.25;
      for (const p of places) {
        const sx0 = wx + (p.c * CELL - cam);
        if (sx0 < -80 || sx0 > Wl + 80) continue;
        if (p.kind === 'site') {
          const k = 0.8, sx = wx + (p.c * CELL - cam) * k, by = yOfK(k) + 1;
          let sp = sprSite(p.shape, p.seed % 4, season);
          if (p.hostile) sp = tinted(sp, R[1], 0.35, `hx${p.shape}|${p.seed % 4}|${season}`);
          draw(sp, sx, by);
          const left = Math.round(sx - sp.w / 2), top = Math.round(by - sp.h);
          const base = sprSite(p.shape, p.seed % 4, season);
          if (base.smoke) smokes.push([left + base.smoke[0], top + base.smoke[1], p.seed]);
          if (base.fire) lights.push([left + base.fire[0], top + base.fire[1], 'fire']);
          labels.push({ x: sx, y: top - 2, text: p.name, hostile: !!p.hostile, kind: 'site' });
        } else {
          const k = 0.88, by = yOfK(k) + 1, sx = wx + (p.c * CELL - cam) * k;
          if (p.extra === 'tower' || p.extra === 'rtower') { const hb = p.houses[Math.min(2, p.houses.length - 1)], tsp = p.extra === 'rtower' ? sprRTower(p.seed, season) : sprTower(p.seed, season, false), tx = Math.round(sx + hb.dx + 2 - tsp.w / 2), ty = Math.round(by - 2 - tsp.h);
            octx.drawImage(tsp.cv, tx, ty); if (nightOn && tsp.windows) for (const [a, b] of tsp.windows) lights.push([tx + a, ty + b, 'win']); }
          for (const h of p.houses) {
            const left = Math.round(sx + h.dx), top = Math.round(by - h.s.h);
            octx.drawImage(h.s.cv, left, top);
            if (nightOn) for (const [wx2, wy2] of h.s.windows) lights.push([left + wx2, top + wy2, 'win']);
            if (h.s.smoke) smokes.push([left + h.s.smoke[0], top + h.s.smoke[1], p.seed + h.dx]);
          }
          const lastH = p.houses[p.houses.length - 1], rightX = sx + lastH.dx + lastH.s.w;
          if (p.extra === 'well') draw(sprWell(season), rightX + 5, by);
          if (p.extra === 'hay') draw(sprHay(season), rightX + 5, by);
          if (p.extra === 'nets') draw(sprNets(p.seed % 3), rightX + 8, by);
          if (p.extra === 'banner') draw(sprBanner(p.seed % 3), rightX + 5, by);
          if (p.extra === 'fire') { const f = sprFire(), fl = Math.round(rightX + 6 - f.w / 2), ft = Math.round(by - f.h); octx.drawImage(f.cv, fl, ft); lights.push([fl + f.fire[0], ft + f.fire[1], 'fire']); smokes.push([fl + f.smoke[0], ft + f.smoke[1], p.seed]); }
          // signpost on the road edge, ahead of the cluster
          const sgx = Math.round(p.origin ? wx + (p.c * CELL - cam) + lastH.dx + lastH.s.w + 4 + (!/tower/.test(p.extra) ? 10 : 0) : wx + ((p.c * CELL - cam) + p.houses[0].dx - 6)), sgy = roadTop + 2;
          draw(sprSign(), sgx, sgy);
          labels.push({ x: sgx, y: sgy - 10, text: p.name, hostile: false, kind: p.kind || 'town', dest: !!p.dest });
        }
      }
      // smoke (behind nothing, over sprites)
      for (const [x, y, sd] of smokes) for (let q = 0; q < 4; q++) {
        const ph = (tw * 0.45 + q / 4 + (sd % 7) / 7) % 1; const px = Math.round(x + ph * 4 + Math.sin(ph * 6 + sd) * 1.2), py = Math.round(y - ph * 12);
        if (ph > 0.75 && (px + py) & 1) continue; octx.fillStyle = ph < 0.4 ? B[0] : S[3]; octx.fillRect(px, py, ph > 0.3 ? 2 : 1, 1);
      }
      // bridges and fords on the road
      for (const rv of R0.riv) {
        const cx = Math.round(wx + (rv.c * CELL - cam)); if (cx < -20 || cx > Wl + 20) continue;
        const hw = 9;
        if (rv.bridge) {
          octx.fillStyle = Wd[0]; octx.fillRect(cx - hw - 1, roadTop + 1, hw * 2 + 3, roadBot - roadTop);
          for (let x = cx - hw; x <= cx + hw; x++) { octx.fillStyle = (x & 1) ? Wd[2] : Wd[3]; octx.fillRect(x, roadTop + 2, 1, roadBot - roadTop - 3); }
          octx.fillStyle = Wd[1]; octx.fillRect(cx - hw - 1, roadTop - 3, hw * 2 + 3, 1);
          for (let x = cx - hw - 1; x <= cx + hw + 1; x += 4) { octx.fillStyle = Wd[1]; octx.fillRect(x, roadTop - 3, 1, 5); }
          octx.fillStyle = Wd[0]; octx.fillRect(cx - hw - 1, roadBot - 1, hw * 2 + 3, 1);
        } else {
          for (let q = 0; q < 4; q++) { const sx = cx - 6 + q * 4; octx.fillStyle = S[3]; octx.fillRect(sx, roadTop + 3 + (q % 2) * 2, 2, 1); octx.fillStyle = S[1]; octx.fillRect(sx, roadTop + 4 + (q % 2) * 2, 2, 1); }
        }
      }
      // the traveller
      const walking = !waiting && !finished && frac > 0 && frac < 1;
      const dist = cam, fr = walking ? [0, 1, 2, 1][Math.floor(dist / 5) % 4] : 1;
      const wsp = sprWalker(fr), wy = roadTop + 6 - (walking && fr === 1 ? 1 : 0);
      octx.fillStyle = 'rgba(12,10,16,0.35)'; octx.fillRect(wx - 3, roadTop + 6, 7, 1);
      octx.drawImage(wsp.cv, wx - 4, wy - wsp.h + 1);
      // near layer (faster)
      slots(1.35, 5, 404, (t, c, sx, j) => {
        const r = h01(j, 405), v = Math.floor(h01(j, 406) * 97), by = bb - 1 - (j % 3);
        if (nearRiver(c)) return;
        let kind = null;
        if (t === 'r' || t === 'm') kind = r < 0.45 ? 'stone' : r < 0.6 ? 'grass' : null;
        else if (t === 's') kind = r < 0.45 ? 'snow' : r < 0.55 ? 'stone' : null;
        else if (t === 'b') kind = r < 0.55 ? 'reed' : null;
        else if (t === 'w' || t === 'v' || t === 'i') kind = r < 0.3 ? 'sand' : null;
        else kind = r < 0.5 ? (season === 'winter' && r < 0.3 ? 'snow' : 'grass') : r < 0.58 ? 'stone' : null;
        if (kind) draw(sprTuft(kind, v % 6, season), sx, by + 1);
      });
      // tint the object layer to the time of day, then lights on top
      if (ta > 0) { octx.globalCompositeOperation = 'source-atop'; octx.globalAlpha = ta; octx.fillStyle = hex(tintC); octx.fillRect(0, 0, Wl, Hl); octx.globalAlpha = 1; octx.globalCompositeOperation = 'source-over'; }
      lctx.drawImage(ob, 0, 0);
      // overcast: wash the colour out a little and lay a grey-green haze over everything; the lights stay warm on top
      lctx.globalCompositeOperation = 'saturation'; lctx.globalAlpha = 0.32; lctx.fillStyle = '#808080'; lctx.fillRect(0, 0, Wl, Hl);
      lctx.globalCompositeOperation = 'source-over'; lctx.globalAlpha = 0.08 * (1 - sky.night); lctx.fillStyle = '#8fa096'; lctx.fillRect(0, 0, Wl, Hl); lctx.globalAlpha = 1;
      for (const [x, y, kind] of lights) {
        if (kind === 'fire') { const fl = Math.sin(tw * 13 + x) > 0; lctx.fillStyle = fl ? F[2] : F[1]; lctx.fillRect(x, y, 1, 1); if (sky.night > 0.25) { lctx.globalAlpha = 0.25 * sky.night; lctx.fillStyle = F[1]; lctx.fillRect(x - 3, y - 2, 7, 5); lctx.globalAlpha = 1; } }
        else { lctx.fillStyle = (x + Math.floor(tw)) % 5 ? Au[2] : F[2]; lctx.fillRect(x, y, 1, 1); }
      }
      // weather particles
      if (season === 'winter') { lctx.fillStyle = B[2]; for (let q = 0; q < Math.round(Wl * 0.35); q++) { const sp = 6 + h01(q, 1) * 8, px = Math.floor((h01(q, 2) * Wl * 1.3 + Math.sin(tw + q) * 3 - frac * N * CELL * 0.6) % (Wl * 1.3) + Wl * 1.3) % Math.ceil(Wl * 1.3), py = Math.floor((h01(q, 3) * Hl + tw * sp) % bb); lctx.globalAlpha = 0.85 - sky.night * 0.4; lctx.fillRect(px, py, 1, 1); } lctx.globalAlpha = 1; }
      if (season === 'autumn') for (let q = 0; q < 6; q++) { const px = Math.floor(((h01(q, 5) * Wl * 1.5 - (tw * 9 + cam * 0.9)) % (Wl * 1.5) + Wl * 1.5) % (Wl * 1.5)), py = Math.floor(H0 + ((h01(q, 6) * 30 + tw * 7) % (bb - H0))); lctx.fillStyle = q % 2 ? R[2] : Au[1]; lctx.fillRect(px, py + Math.round(Math.sin(tw * 3 + q)), 1, 1); }

      // ---------- upscale + text ----------
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(lo, 0, 0, Wl, Hl, L.ox, L.oy, Wl * s, Hl * s);
      const fs = Math.max(11, Math.round(s * 3)), font = `${fs}px 'IM Fell English', Georgia, serif`;
      ctx.font = font; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      for (const lb of labels) {
        const X = Math.round(lb.x * s + L.ox), Y = Math.round(lb.y * s + L.oy) - fs * 0.6;
        const w = ctx.measureText(lb.text).width + fs * 0.8;
        if (X + w / 2 < 0 || X - w / 2 > L.cw) continue;
        ctx.fillStyle = lb.hostile ? 'rgba(60,14,20,0.82)' : 'rgba(20,18,27,0.78)'; ctx.fillRect(Math.round(X - w / 2), Math.round(Y - fs * 0.65), Math.round(w), Math.round(fs * 1.3));
        ctx.fillStyle = lb.hostile ? R[2] : lb.dest ? Au[2] : lb.kind === 'site' ? B[1] : Au[2];
        ctx.fillText(lb.text, X, Y + 1);
      }
      // day counter + destination
      const dayNow = Math.min(dayN, Math.floor(frac * days) + 1);
      const below = !L.portrait && !L.inset && L.ch - ((bb + 4) * s + L.oy) >= fs * 3.2 + fs * 1.4;
      const line1 = trip.to ? `To ${endName(trip.to)}` : 'On the road', line2 = `Day ${dayNow} of ${dayN}`;
      ctx.textAlign = 'left';
      const pad = Math.round(fs * 0.7), bx = below ? Math.round(wx * s + L.ox - fs * 2) : pad, by0 = below ? Math.round((bb + 4) * s + L.oy) : pad;
      ctx.font = `${Math.round(fs * 1.2)}px 'IM Fell English', Georgia, serif`;
      const w1 = ctx.measureText(line1).width; ctx.font = font; const w2 = ctx.measureText(line2).width;
      const bw = Math.max(w1, w2) + pad * 2, bh = fs * 3.2;
      const bxx = clamp(bx, pad, L.cw - bw - pad);
      ctx.fillStyle = 'rgba(20,18,27,0.72)'; ctx.fillRect(bxx, by0, bw, bh);
      ctx.fillStyle = Au[2]; ctx.font = `${Math.round(fs * 1.2)}px 'IM Fell English', Georgia, serif`; ctx.fillText(line1, bxx + pad, by0 + fs * 1.0);
      ctx.fillStyle = B[1]; ctx.font = font; ctx.fillText(line2, bxx + pad, by0 + fs * 2.3);
      // progress bar along the bottom of the plate
      ctx.fillStyle = 'rgba(243,236,214,0.18)'; ctx.fillRect(bxx + pad, by0 + bh - 5, bw - pad * 2, 2);
      ctx.fillStyle = Au[1]; ctx.fillRect(bxx + pad, by0 + bh - 5, Math.round((bw - pad * 2) * frac), 2);
      return dayNow;
    }

    let drawErr = 0;
    function frame(ts) {
      if (stopped) return;
      if (!last) last = ts; const dt = Math.min(0.1, (ts - last) / 1000); last = ts; clock += dt;
      advance(dt);
      let day = Math.min(dayN, Math.floor(frac * days) + 1);
      try { day = render(ts) || day; } catch (e) { if (drawErr++ < 3) console.error('Road render', e); }
      try { cb.onProgress && cb.onProgress(frac, day); } catch (e) { }
      raf = requestAnimationFrame(frame); // keeps drawing (smoke, stars, idle walker) while paused at a stop
      if (finished && !trip.keepDrawing) stopDrawingSoon(); // after arrival, linger 1.5 s then stop drawing
    }
    let lingerT = null;
    function stopDrawingSoon() { if (lingerT) return; lingerT = setTimeout(() => { cancelAnimationFrame(raf); stopped = true; }, 1500); }
    raf = requestAnimationFrame(frame);

    return {
      skip() { if (stopped || waiting || finished) return; segT = segDur(seg); },
      stop() { stopped = true; cancelAnimationFrame(raf); if (lingerT) clearTimeout(lingerT); },
      get progress() { return frac; },
      get paused() { return waiting; },
      _seek(f) { frozen = true; frac = clamp(f, 0, 1); }, // test hook: freeze at a given point of the route (no callbacks fire after this)
    };
  }

  window.Road = { play, _siteShape: siteShape };
})();
