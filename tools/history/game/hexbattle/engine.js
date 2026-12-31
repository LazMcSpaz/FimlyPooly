/* Sellswords hex battles: the RULES. A battle is its starting picture (cfg) plus a string of short orders; run them again
   and the same fight comes out. No drawing, no Date, no Math.random, no page: works in node.

   start(cfg) -> S          the field, before deployment
   order(S, tok) -> bool    one order by the player; false (and nothing changed) if it is not allowed
   replay(cfg, 'D..;m..')   start + every order
   Orders (g = group letter, cc = hex number in base 36, two letters):
     D<cc><men>-<cc><men>..  deploy (men = one letter each, from cfg.men)      e  end turn      u  take back the last move
     m<g><cc> move   a<g><t> attack or shoot group t   s<g><t> shove   p<g><t> pin with arrows   k<g><t> knives from behind
     h<g> tend the fallen or hurt   n<g> guard the neighbours   b<g> brace   l<g> slip (move again)   y<g> rally
     f<g><cc> fire spell   w<g> ward   d<g> dread   o<g><cc> grab / free / loot / search   t<g><cc> set fire   x<g> leave the field
     z  the sergeant fights the rest   r  sound the retreat (the men make for our edge)
   S.ev grows with everything that happened, in order, for the screen to act out. */
(function (root) {
  const M = (root && root.HexMaps) || require('./maps.js');
  const { DIRS, dist, cOf } = M, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const A62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  /* the numbers of the fight, in one place */
  const P = {
    hit: .36, shot: .44, back: .7, front: 7, maxGroups: 6, maxMen: 10, bleed: 3, turns: 18,
    high: 1.15, flank: 1.25, brace: 1.45, guardStance: 1.2, waver: .75, pinAim: .8, night: .7, lead: 1.06, spring: 1.25,
    cover: [1, 1.14, 1.28], coverShot: [1, 1.25, 1.55], range: 5, farDrop: .06, spellRange: 5,
    nvHit: 16, nvDown: 34, nvFlank: 5, nvFriend: 9, nvChief: 16, nvRest: 7, wavers: 30, capAura: 5,
    capDeadWon: .03, capDeadLost: .08, fireFells: 3, warnTurns: 6, block: .22, blockWall: .38, guardTake: .5,
  };
  /* a soldier's tag in the game -> his type here */
  const TYPE = { brute: 'brute', steady: 'guard', archer: 'archer', scout: 'scout', medic: 'medic', mage: 'mage', knife: 'knife', oath: 'oath' };
  const TYPENAME = { sword: 'swordsman', brute: 'brute', guard: 'guard', archer: 'archer', scout: 'scout', medic: 'healer', mage: 'mage', knife: 'knife', oath: 'old hand' };
  /* two paths for each type; the deed on the right that he does more of decides (weights: a rare deed counts for more) */
  const PATHS = {
    brute: { shover: { n: 'Shover', deeds: { shove: 1 }, d: 'shoves harder' }, reaver: { n: 'Reaver', deeds: { kill: 1 }, d: 'hits harder' } },
    guard: { wall: { n: 'Wall', deeds: { block: 1, stand: .5 }, d: 'turns more blows meant for others' }, anvil: { n: 'Anvil', deeds: { back: 1 }, d: 'strikes back at full strength' } },
    archer: { marksman: { n: 'Marksman', deeds: { shot: .5, kill: 1 }, d: 'shoots straighter and further' }, pinner: { n: 'Pinner', deeds: { pin: 1.2 }, d: 'pins them harder' } },
    scout: { pathfinder: { n: 'Pathfinder', deeds: { slip: 1, spot: 2 }, d: 'moves further' }, skirmisher: { n: 'Skirmisher', deeds: { flank: 1 }, d: 'hits harder from the side' } },
    medic: { mender: { n: 'Mender', deeds: { save: 2 }, d: 'saves one more at a time' }, steadier: { n: 'Steadier', deeds: { heal: 1.5, hit: .4 }, d: 'steadies the men he tends' } },
    mage: { firehand: { n: 'Fire-hand', deeds: { fire: 1 }, d: 'throws hotter fire' }, warder: { n: 'Warder', deeds: { ward: 3 }, d: 'holds wards longer' } },
    knife: { cutter: { n: 'Cutter', deeds: { stab: 1 }, d: 'cuts deeper from behind' }, shade: { n: 'Shade', deeds: { slip: 1, flank: 1 }, d: 'slips away without a blow' } },
    sword: { duellist: { n: 'Duellist', deeds: { kill: 1, chief: 4 }, d: 'hits truer' }, shieldman: { n: 'Shieldman', deeds: { back: .7, stand: .5 }, d: 'is harder to hurt' } },
  };
  PATHS.oath = PATHS.sword;
  /* the enemy, by kind: how brave, how fast, how they behave (ai.js reads mood) */
  const FOES = {
    outlaw: { nv: 56, mv: 4, mood: 'rush', one: 'an outlaw', chief: 'their chief', arch: .24, brute: .15 },
    house: { nv: 72, mv: 4, mood: 'line', one: 'a house sword', chief: 'their captain', arch: .25, guard: .3 },
    guard: { nv: 68, mv: 4, mood: 'hold', one: 'a guard', chief: 'the guard captain', arch: .2, guard: .3 },
    dead: { nv: 160, mv: 3, mood: 'rush', one: 'one of the dead', chief: 'the one that leads them', arch: 0 },
    pack: { nv: 58, mv: 6, mood: 'circle', one: 'one of the pack', chief: 'the pack leader', beast: 1 },
    great: { nv: 400, mv: 4, mood: 'great', one: 'the beast', chief: 'the beast', beast: 1, big: 1 },
  };

  function rnd(S) { S.rs = S.rs + 0x6D2B79F5 | 0; let t = Math.imul(S.rs ^ S.rs >>> 15, 1 | S.rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  const b36 = i => i.toString(36).padStart(2, '0'), un36 = s => parseInt(s, 36);
  const ev = (S, k, o) => { const e = { k, ...o }; S.ev.push(e); return e; };
  const say = (S, s, o) => ev(S, 'say', { s, ...o });

  /* ---- questions about the field */
  const nbs = (S, i) => S.nb[i];
  const D = (S, a, b) => dist(S.G[a], S.G[b]);
  const active = g => !g.out && g.men.length > 0;
  const steady = g => active(g) && !g.broke;
  const has = (g, k) => g.men.filter(m => m.k === k);
  const at = (S, i) => S.occ[i] == null ? null : S.groups[S.occ[i]];
  const foesOf = (S, g) => S.groups.filter(x => x.s !== g.s && active(x) && !x.hid);
  /* a level change between two neighbouring hexes is a ridge, unless it is a slope: a road over both, or a ramp on either.
     Nobody climbs a ridge or fights across it; one level can be hopped down. Decks, stairs and wall tops keep their own rule. */
  const slope = (a, b) => (a.t === 'road' && b.t === 'road') || !!a.ramp || !!b.ramp;
  const ridge = (S, i, j) => { const a = S.G[i], b = S.G[j]; return (a.h || 0) !== (b.h || 0) && !a.hi && !b.hi && !a.ladder && !b.ladder && !slope(a, b); };
  /* side by side and within reach: a wall top is out of reach from the ground, unless a ladder stands there */
  /* a building's own yard wall runs between these two hexes (pieces.js walls, from yard_walls.py) */
  const barred = (S, i, j) => !!S.bars[i + '|' + j];
  const touch = (S, i, j) => D(S, i, j) === 1 && !ridge(S, i, j) && !barred(S, i, j) && (Math.abs(height(S.G[i]) - height(S.G[j])) <= 2 || !!(S.G[i].ladder || S.G[j].ladder));
  const threatens = g => steady(g) && !g.hid;     /* would strike at someone who walks away */
  function occ(S) { S.occ = {}; for (const g of S.groups) if (active(g)) S.occ[g.i] = g.n; if (S.cart && !S.cart.out && !S.cart.lost) S.cartAt = S.cart.i; else S.cartAt = -1; }
  const height = c => (c.h || 0) + (c.hi || 0);
  const cap = (S, i) => S.G[i].cap;
  /* cover someone on hex i has against a blow from hex j: his own hex, or a low wall or trunk between the two */
  function cover(S, i, j) { const c = S.G[i]; let v = c.cover; if (D(S, i, j) > 1) for (const k of nbs(S, i)) { const g = S.G[k]; if (D(S, k, j) < D(S, i, j) && (g.full || g.spots) && height(g) >= height(c) && k !== j) { const ln = line(S, i, j); if (ln[0] === k) v = Math.max(v, g.full ? 2 : g.cover); } } return Math.min(2, v); }
  function line(S, a, b) { const A = S.G[a], B = S.G[b], n = D(S, a, b), out = []; for (let k = 1; k < n; k++) { const t = k / n, q = A.q + (B.q - A.q) * t + 1e-6, r = A.r + (B.r - A.r) * t + 2e-6, s = -q - r; let rq = Math.round(q), rr = Math.round(r); const rs = Math.round(s), dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s); if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs; out.push(rr * S.W + cOf(rq, rr)); } return out; }
  /* can someone on a see b? tall things and higher ground between block it, unless you stand well above them */
  function sees(S, a, b) { const top = Math.max(height(S.G[a]), height(S.G[b])); let was = a; for (const k of line(S, a, b).concat(b)) { if (barred(S, was, k)) return false; was = k; if (k === b) break; const c = S.G[k]; if (!c) return false; if (height(c) > top) return false; if (c.sight && top < height(c) + 1) return false; } return true; }
  /* is b caught between a (on hex i) and another of a's side? */
  function flanked(S, B, i, side) { const dirOf = (x, y) => { const p = S.G[x], q = S.G[y]; return DIRS.findIndex(d => p.q + d[0] === q.q && p.r + d[1] === q.r); }; const d0 = dirOf(B.i, i); if (d0 < 0) return false;
    for (const k of nbs(S, B.i)) { if (k === i) continue; const o = at(S, k); if (!o || o === S.moving || o.s !== side || !steady(o) || o.hid || !touch(S, B.i, k)) continue; const d = Math.abs(dirOf(B.i, k) - d0), gap = Math.min(d, 6 - d); if (gap >= 2) return true; } return false; }

  /* ---- moving */
  function moveOf(S, g) { let m = g.mv0; if (g.s === 0) { const sc = has(g, 'scout'); m = 4 + (sc.length * 2 >= g.men.length ? 1 : 0) + (sc.length === g.men.length ? 1 : 0) + (sc.some(x => x.path === 'pathfinder') && sc.length * 2 >= g.men.length ? 1 : 0); } if (g.pin) m -= g.pin; return Math.max(1, m); }
  function stepCost(S, g, a, b) { const A = S.G[a], B = S.G[b]; if (B.full || (!B.move && !A.pit)) return 99; const up = height(B) - height(A), rungs = A.ladder || B.ladder; if (Math.abs(up) > 2 && !rungs) return 99; if (barred(S, a, b) || (ridge(S, a, b) && up !== -1)) return 99; let c = B.move + (up === -1 && ridge(S, a, b) ? 2 : 0); if (g.rough && c > 1) c--; if (up > 0) c += Math.min(up, 2); if (S.fires[b]) c += 1; if (A.water === 2) c += 1; return c; }
  /* every hex the group can walk to: { hex: { c: cost, from, blows: free blows taken on the way } } */
  function reach(S, g, budget) { const lim = budget == null ? moveOf(S, g) : budget, best = { [g.i]: { c: 0, blows: 0, from: -1 } }, Q = [g.i]; const zone = i => g.sly ? 0 : nbs(S, i).reduce((n, k) => { const o = at(S, k); return n + (o && o.s !== g.s && threatens(o) && touch(S, i, k) ? 1 : 0); }, 0);
    while (Q.length) { let bi = 0; for (let k = 1; k < Q.length; k++) { const a = best[Q[k]], b = best[Q[bi]]; if (a.c < b.c || (a.c === b.c && a.blows < b.blows)) bi = k; } const i = Q.splice(bi, 1)[0], b = best[i], z = zone(i);
      for (const j of nbs(S, i)) { const o = at(S, j); if (o && (o.s !== g.s && !o.hid)) continue; if (j === S.cartAt) continue; const c = b.c + stepCost(S, g, i, j); if (c > lim && !(i === g.i && lim >= 1 && c < 90 && b.c === 0)) continue; const e = best[j], bl = b.blows + z; if (!e || c < e.c || (c === e.c && bl < e.blows)) { best[j] = { c, blows: bl, from: i }; if (!Q.includes(j)) Q.push(j); } } }
    return best; }
  const canStop = (S, g, i) => { const o = at(S, i); return (!o || o === g || o.hid) && i !== S.cartAt && !S.G[i].full && S.G[i].move > 0 && g.men.length <= cap(S, i); };
  function pathTo(S, g, i, R) { const p = []; let k = i; while (k !== g.i && k >= 0) { p.unshift(k); k = R[k].from; } return p; }

  /* ---- hitting. chance(...) is what the preview shows and what the dice use: one place */
  const mean = (a, f) => a.length ? a.reduce((s, x) => s + f(x), 0) / a.length : 0;
  function atk(S, a, A, B, i, o) { const m = a.at * (A.s === 0 ? S.cfg.out || 1 : S.cfg.foeAt || 1) * (a.hp < a.mx ? .92 : 1) * (A.vet ? P.lead : 1) * (A.nv < P.wavers ? P.waver : 1) * (A.pin ? P.pinAim : 1) * (A.spr ? P.spring : 1);
    let k = m; if (!o.shot) { if (height(S.G[i]) > height(S.G[B.i])) k *= P.high; if (o.flank) k *= P.flank * (a.path === 'skirmisher' ? 1.15 : 1); } if (a.path === 'duellist' || a.path === 'reaver') k *= 1.1; if (a.path === 'marksman' && o.shot) k *= 1.15; if (a.k === 'archer' && !o.shot) k *= .75; return k; }
  function def(S, B, j, shot, spell) { let d = mean(B.men, m => m.df * (m.path === 'shieldman' ? 1.12 : 1)); if (!spell) d *= (shot ? P.coverShot : P.cover)[cover(S, B.i, j)]; if (B.brace) d *= P.brace; if (B.guard) d *= P.guardStance; if (B.ward) d *= 1.8; if (B.tired) d *= .7; if (B.broke) d *= .75; if (S.G[B.i].water) d *= .85; return d; }
  function chance(S, a, A, B, i, o) { let p = (o.shot ? P.shot : P.hit) * Math.pow(atk(S, a, A, B, i, o) / Math.max(.1, def(S, B, i, o.shot)), .85) * (o.mul || 1); if (o.shot) { p -= P.farDrop * Math.max(0, D(S, i, B.i) - 3); if (S.cfg.night) p *= P.night; if (height(S.G[i]) > height(S.G[B.i])) p *= 1.1; } return clamp(p, .05, .92); }
  /* who swings: how many dice each side throws. A great beast throws several */
  function hands(g, o) { let L = g.men; if (o.only) L = L.filter(o.only); if (g.big) return Array.from({ length: Math.max(1, Math.round(g.dice * (o.back ? .55 : 1) * (.55 + .45 * g.men[0].hp / g.men[0].mx))) }, () => g.men[0]); L = L.slice().sort((a, b) => b.at - a.at); return L.slice(0, o.shot ? 10 : P.front); }
  const dmgOf = (a, B) => a.k === 'brute' ? 1 + (a.path === 'reaver' ? .5 : .35) : a.big ? 1.4 : B.big ? 1.15 : 1;
  const rangeOf = (S, g) => { const a = has(g, 'archer'); return a.length ? P.range + (a.every(m => m.path === 'marksman') ? 1 : 0) + (height(S.G[g.i]) > 0 ? 1 : 0) : 1; };
  const shooters = m => m.k === 'archer';
  function canShoot(S, g, B, i) { i = i == null ? g.i : i; const d = D(S, i, B.i); return has(g, 'archer').length > 0 && d >= 1 && !touch(S, i, B.i) && d <= rangeOf(S, g) && !nbs(S, i).some(k => { const o = at(S, k); return o && o.s !== g.s && threatens(o) && touch(S, i, k); }) && sees(S, i, B.i); }
  /* mark the hexes where a ladder stands */
  const rungs = (S, map) => { for (const c of S.G) { const P = c.pc != null && M.pieceOf(map.pieces[c.pc]); if (P && P.tags.includes('ladder')) c.ladder = true; } };
  /* the numbers of a blow before it is struck */
  function forecast(S, g, B, what, i) { i = i == null ? g.i : i; const shot = what === 'shoot' || what === 'pin', o = { shot, flank: !shot && flanked(S, B, i, g.s), only: shot ? shooters : what === 'knife' ? m => m.k === 'knife' : null, mul: what === 'pin' ? .55 : 1 }; if (what === 'knife') o.mul = knifeMul(S, g, B, o.flank);
    const L = hands(g, o), ps = L.map(a => chance(S, a, g, B, i, o)); let hits = 0; L.forEach((a, k) => { hits += ps[k] * (a.k === 'knife' && what === 'knife' ? 1.7 : dmgOf(a, B)); }); const gs = has(B, 'guard').length; if (gs) hits *= 1 - .25 * Math.min(1, gs * 3 / (gs * 3 + B.men.length - gs)); 
    const tot = B.men.reduce((s, m) => s + m.hp, 0); const r = { p: mean(ps, x => x), n: L.length, hits: Math.min(tot, hits), downs: Math.min(B.men.length, hits * hits * .55 / Math.max(1, tot) * (B.men.length / Math.max(1, tot / 1.6)) + hits * .22), flank: o.flank, cover: cover(S, B.i, i), high: height(S.G[i]) > height(S.G[B.i]), back: 0, backP: 0, kills: hits >= tot * .9 };
    if (!shot && what !== 'knife' && !B.broke) { const bo = { back: 1, mul: backMul(B) }, BL = hands(B, bo), g0 = { ...g, i }, q = BL.map(b => { const s0 = g.i; g.i = i; const p = chance(S, b, B, g, B.i, bo); g.i = s0; return p; }); r.backP = mean(q, x => x); r.back = BL.reduce((s, b, k) => s + q[k] * dmgOf(b, g0), 0); } return r; }
  const backMul = B => B.brace || (B.men.some(m => m.path === 'anvil')) ? .95 : P.back;
  const knifeMul = (S, g, B, fl) => fl || S.cfg.night || B.broke || B.nv < P.wavers ? 1.7 : 1.1;

  const NAME = m => m.cap ? 'You' : m.name;
  /* one side's dice against a group: returns [{by, m, dmg}] worked out before anyone falls, so both sides roll */
  function rollHits(S, g, B, i, o) { const out = []; for (const a of hands(g, o)) { if (rnd(S) >= chance(S, a, g, B, i, o)) continue; let d = 1; const x = o.dmg || dmgOf(a, B); d = Math.floor(x) + (rnd(S) < x % 1 ? 1 : 0); out.push({ a, d }); } return out; }
  function land(S, g, B, hits, how) { const E = { hits: [], block: [] }; const sh = guardNear(S, B); let nHit = 0, nDown = 0;
    for (const h of hits) { if (!B.men.length) break; let T = B, L = B.men; if (sh && sh.men.length && how !== 'fire' && rnd(S) < P.guardTake * .6) { const gs = has(sh, 'guard'); if (gs.length) { T = sh; L = gs; } }
      const w = L.map(m => (m.k === 'guard' ? 2.6 : 1) * (m.hp < m.mx && m.hp <= 1 ? .8 : 1) * (m.cap ? .75 : 1) * (m.boss ? .5 : 1)); let x = rnd(S) * w.reduce((s, v) => s + v, 0), k = 0; while (k < L.length - 1 && (x -= w[k]) > 0) k++; const m = L[k];
      if (m.k === 'guard' && how !== 'fire' && rnd(S) < (m.path === 'wall' ? P.blockWall : P.block) + (T.guard ? .12 : 0)) { deed(m, 'block'); E.block.push({ g: T.n, id: m.id }); continue; }
      if (how === 'fire' && S.fells != null && m.hp - h.d <= 0) { if (S.fells <= 0) { if (m.hp <= 1) continue; h.d = m.hp - 1; } else S.fells--; }   /* one spell can only fell so many */
      nHit++; m.hp -= h.d; if (h.a) { deed(h.a, 'hit'); if (how === 'shot') deed(h.a, 'shot'); if (how === 'back') deed(h.a, 'back'); if (how === 'knife') deed(h.a, 'stab'); if (how === 'flank') deed(h.a, 'flank'); if (how === 'fire') deed(h.a, 'fire'); }
      E.hits.push({ g: T.n, id: m.id, hp: Math.max(0, m.hp), d: h.d, by: h.a ? h.a.id : null }); if (m.hp <= 0) { nDown++; fall(S, T, m, h.a, g, how); } }
    if (nHit) shake(S, B, (nHit * P.nvHit + nDown * P.nvDown) / Math.max(1.6, B.n0 * .55 + .8), how); return E; }
  function guardNear(S, B) { for (const k of nbs(S, B.i)) { const o = at(S, k); if (o && o.s === B.s && o.guard && steady(o) && has(o, 'guard').length) return o; } return null; }
  function deed(m, k, n) { if (!m || !m.dd) return; m.dd[k] = (m.dd[k] || 0) + (n || 1); }
  function fall(S, g, m, by, G, how) { g.men = g.men.filter(x => x !== m); const line = { g: g.n, id: m.id, i: g.i, by: by ? by.id : null, boss: !!m.boss, how }; ev(S, 'down', line); S.stats.down[g.s]++;
    if (g.s === 0) { S.bodies.push({ m, i: g.i, t: m.cap ? 99 : P.bleed }); if (m.cap) { say(S, 'You are knocked down!', { i: g.i, c: 'bad' }); for (const o of S.groups) if (o.s === 0) shake(S, o, 8); } else say(S, m.name + ' is down!', { i: g.i, c: 'bad' }); }
    else { S.lost.push(m); if (by && by.dd) { by.kills = (by.kills || 0) + 1; deed(by, 'kill'); if (m.boss) { deed(by, 'chief'); by.chief = (by.chief || 0) + 1; }
        const F = FOES[S.cfg.foe.kind], who = m.boss ? S.cfg.foe.boss || F.chief : F.one; say(S, how === 'fire' ? `${NAME(by)} burned ${who}` : how === 'shot' ? `${NAME(by)} shot ${who}` : `${NAME(by)} cut down ${who}`, { i: g.i, c: m.boss ? 'big' : 'good', by: by.id }); }
      if (m.boss && !m.big) { say(S, 'Their leader is down!', { i: g.i, c: 'big' }); for (const o of S.groups) if (o.s === 1 && active(o)) shake(S, o, P.nvChief); } }
    if (!g.men.length) { ev(S, 'gone', { g: g.n, i: g.i }); if (g.carry) dropLoad(S, g); if (g.s === 1) for (const o of S.groups) if (o.s === 1 && steady(o) && o !== g && D(S, o.i, g.i) <= 3) shake(S, o, P.nvFriend); occ(S); } else { g.vet = leaderOf(g); } }
  function shake(S, g, v, how) { if (!active(g) || g.big) return; g.nv -= v * (g.guard || (how === 'back' && g.brace) ? .6 : g.brace ? .8 : 1) * (g.s === 0 ? .85 : 1); if (g.nv <= 0 && !g.broke) { g.broke = true; g.nv = -5; g.brace = g.guard = false; ev(S, 'break', { g: g.n, i: g.i }); say(S, g.s === 0 ? 'They break and run!' : 'They break!', { i: g.i, c: g.s ? 'good' : 'bad' }); S.stats.broke[g.s]++; if (g.carry) dropLoad(S, g);
      for (const o of S.groups) if (o !== g && o.s === g.s && steady(o) && D(S, o.i, g.i) <= 3) shake(S, o, P.nvFriend); } }
  const leaderOf = g => { const L = g.men.filter(m => m.cap || m.boss || m.k === 'oath' || m.vet); return L.length ? L.sort((a, b) => (b.cap ? 9 : b.lvl || 1) - (a.cap ? 9 : a.lvl || 1))[0].id : null; };

  /* a clash: A strikes B from where it stands, and B strikes back */
  function clash(S, A, B, what) { const shot = what === 'shoot' || what === 'pin', fl = !shot && flanked(S, B, A.i, A.s); face(S, A, B.i); if (!shot && !B.big) face(S, B, A.i);
    const o = { shot, flank: fl, only: shot ? shooters : what === 'knife' ? m => m.k === 'knife' : null, mul: what === 'pin' ? .55 : what === 'knife' ? knifeMul(S, A, B, fl) : what === 'free' ? .6 : 1, dmg: what === 'knife' ? 1.7 : 0 };
    const h1 = rollHits(S, A, B, A.i, o), noBack = shot || what === 'knife' || what === 'free' || B.broke || A.hidStrike, h2 = noBack ? [] : rollHits(S, B, A, B.i, { back: 1, mul: backMul(B) });
    const e = ev(S, 'hit', { a: A.n, b: B.n, what, flank: fl, from: A.i, to: B.i, n: hands(A, o).length }); if (fl) shake(S, B, P.nvFlank);
    const r1 = land(S, A, B, h1, shot ? 'shot' : what === 'knife' ? 'knife' : fl ? 'flank' : 'hit'); const r2 = noBack ? { hits: [], block: [] } : land(S, B, A, h2, 'back'); e.hits = r1.hits; e.block = r1.block; e.back = r2.hits; e.backBlock = r2.block;
    if (what === 'pin' && B.men.length && !B.big) { const pn = has(A, 'archer'); B.pin = Math.max(B.pin || 0, 2 + (pn.some(m => m.path === 'pinner') ? 1 : 0)); shake(S, B, 4 + pn.length); for (const m of pn) deed(m, 'pin'); ev(S, 'pin', { g: B.n }); }
    A.spr = 0; A.hidStrike = 0; if (!shot) for (const k of B.men) if (B.brace || B.guard) deed(k, 'stand', .5); return e; }
  const face = (S, g, i) => { const a = S.G[g.i], b = S.G[i], dx = (b.q + b.r / 2) - (a.q + a.r / 2), dy = (b.r - a.r) * .8; const an = Math.atan2(dy, dx) * 180 / Math.PI; g.dir = (Math.round(an / 60) + 6) % 6; };

  /* ---- a group walks a path, taking free blows and springing what it finds */
  function walk(S, g, path, o) { o = o || {}; let e = ev(S, 'move', { g: g.n, path: [g.i], run: !!o.run }), dice = false; const from = g.i, stop = () => { settle(S, g, from); return { dice: true, stop: true }; };
    for (const j of path) { if (!g.sly && !o.free) for (const k of nbs(S, g.i)) { const f = at(S, k); if (!f || f.s === g.s || !threatens(f) || !active(g) || !touch(S, g.i, k)) continue; dice = true; clash(S, f, g, 'free'); if (!active(g)) return { dice, stop: true }; if (g.broke && !o.run) return stop(); }
      const h = at(S, j); if (h && h !== g && h.s !== g.s && h.hid) { reveal(S, h); return stop(); }
      face(S, g, j); if (S.ev[S.ev.length - 1] !== e) e = ev(S, 'move', { g: g.n, path: [g.i], run: !!o.run }); e.path.push(j); g.i = j;
      if (S.fires[j]) { dice = true; burnMen(S, g); if (!active(g)) { occ(S); return { dice, stop: true }; } if (g.broke && !o.run) return stop(); } }
    occ(S); if (g.s === 0 && spot(S, g)) dice = true; return { dice }; }
  /* stopped half-way on a hex it may not share: step to the nearest free one */
  function settle(S, g, from) { S.occ = {}; for (const o of S.groups) if (o !== g && active(o)) S.occ[o.i] = o.n; const ok = i => S.occ[i] == null && i !== S.cartAt && !S.G[i].full && S.G[i].move && g.men.length <= cap(S, i); if (!ok(g.i)) { const L = S.G.filter(c => ok(c.i)).sort((a, b) => D(S, a.i, g.i) - D(S, b.i, g.i) || D(S, a.i, from) - D(S, b.i, from)); if (L[0]) { ev(S, 'move', { g: g.n, path: [g.i, L[0].i] }); g.i = L[0].i; } } occ(S); if (g.s === 0) spot(S, g); }
  function reveal(S, h, why) { if (!h.hid) return; h.hid = false; occ(S); ev(S, 'reveal', { g: h.n, i: h.i, why: why || 'spot' }); }
  /* scouts see hidden enemies from four hexes, others from two */
  function spot(S, g) { let any = false; for (const h of S.groups) if (h.hid && active(h)) { const sc = has(g, 'scout'), d = D(S, g.i, h.i); if (d <= (sc.length ? 4 : 2)) { if (sc.length && d > 2) { for (const m of sc) deed(m, 'spot'); say(S, sc[0].name + ' spots an ambush!', { i: h.i, c: 'good' }); } reveal(S, h); any = true; } } return any; }
  function burnMen(S, g) { if (g.big) { const h = [{ a: null, d: 1 + (rnd(S) < .5 ? 1 : 0) }]; const r = land(S, g, g, h, 'fire'); ev(S, 'burn', { g: g.n, hits: r.hits }); return; } const h = g.men.map(() => rnd(S) < .28 ? { a: null, d: 1 } : null).filter(Boolean); const r = h.length ? land(S, g, g, h, 'fire') : { hits: [] }; ev(S, 'burn', { g: g.n, hits: r.hits }); }
  function light(S, i, t) { if (S.G[i].water) return; S.fires[i] = Math.max(S.fires[i] || 0, t); ev(S, 'fire', { i, t }); }

  /* ---- shoving: brutes drive a group back one hex, into whatever is there */
  function shoveOdds(S, A, B) { if (B.big) return 0; const br = has(A, 'brute'); const w = br.length * 1.5 + br.filter(m => m.path === 'shover').length * .8 + (A.men.length - br.length) * .25; return clamp(.3 + .5 * w / Math.max(1, B.men.length) - (B.brace ? .2 : 0) - (B.guard ? .3 : 0) - (height(S.G[B.i]) > height(S.G[A.i]) ? .15 : 0), .05, .95); }
  function shoveTo(S, A, B) { const a = S.G[A.i], b = S.G[B.i], q = 2 * b.q - a.q, r = 2 * b.r - a.r, c = cOf(q, r); if (c < 0 || c >= S.W || r < 0 || r >= S.H) return { k: 'edge' }; const i = r * S.W + c, g = S.G[i], o = at(S, i); if (g.pit) return { k: 'pit', i }; if (g.water === 2) return { k: 'water', i }; if (g.hot) return { k: 'fire', i }; if (g.full || barred(S, B.i, i)) return { k: 'slam', i }; if (o || i === S.cartAt) return { k: 'crowd', i, o }; if (S.fires[i]) return { k: 'fire', i, move: 1 }; if (B.men.length > g.cap || height(g) > height(b) + 1 || (height(g) > height(b) && ridge(S, B.i, i))) return { k: 'slam', i }; if (height(g) < height(b) && (ridge(S, B.i, i) || height(b) - height(g) > 1)) return { k: 'drop', i, move: 1, deep: height(b) - height(g) > 1 }; return { k: 'back', i, move: 1 }; }
  function shove(S, A, B) { const p = shoveOdds(S, A, B), T = shoveTo(S, A, B); face(S, A, B.i); const br = has(A, 'brute'); if (rnd(S) >= p) { ev(S, 'shove', { a: A.n, b: B.n, ok: false }); say(S, 'They hold!', { i: B.i }); return; }
    for (const m of br) deed(m, 'shove', 1); ev(S, 'shove', { a: A.n, b: B.n, ok: true, into: T.k, i: T.i }); B.brace = B.guard = false; const hurt = (g, pr, d) => { const h = g.men.map(() => rnd(S) < pr ? { a: br[Math.floor(rnd(S) * br.length)], d } : null).filter(Boolean); if (h.length) { const e = ev(S, 'hurt', { g: g.n, why: T.k }); const r = land(S, A, g, h, T.k === 'fire' ? 'fire' : 'shove'); e.hits = r.hits; } };
    const words = { pit: 'Into the pit!', water: 'Into the water!', fire: 'Into the fire!', slam: 'Slammed!', crowd: 'Into their own!', drop: 'Off the ridge!', edge: 'Driven off!' }; if (words[T.k]) say(S, words[T.k], { i: B.i, c: A.s ? 'bad' : 'good' }); shake(S, B, 8);
    if (T.move) { ev(S, 'pushed', { g: B.n, path: [B.i, T.i] }); B.i = T.i; occ(S); if (B.s === 0) spot(S, B); }
    if (T.k === 'pit') hurt(B, .42, 9); else if (T.k === 'water') hurt(B, .4, 1); else if (T.k === 'fire') hurt(B, .45, 1); else if (T.k === 'slam') hurt(B, .32, 1); else if (T.k === 'drop') hurt(B, T.deep ? .6 : .36, T.deep ? 2 : 1); else if (T.k === 'crowd') { hurt(B, .2, 1); if (T.o && T.o.s === B.s) { hurt(T.o, .15, 1); shake(S, T.o, 5); } } else if (T.k === 'edge') shake(S, B, 25); }

  /* ---- what a group may do now: [{ k, t: targets (group letters or hexes) , ... }]. The screen and the AI both read this */
  function options(S, g) { const out = []; if (S.end || S.phase !== 'play' || !steady(g) || g.s !== S.side) return out; const used = g.acts, can = k => g.ap > 0 && !used[k]; const nb = nbs(S, g.i), foe = nb.map(k => at(S, k)).filter(o => o && o.s !== g.s && active(o) && !o.hid && touch(S, g.i, o.i));
    if (!g.mvd) out.push({ k: 'move' });
    if (can('hit')) { const L = foe.slice(); const sh = foe.length ? [] : foesOf(S, g).filter(B => canShoot(S, g, B)); if (L.length || sh.length || has(g, 'archer').length) out.push({ k: 'attack', t: L.concat(sh).map(x => x.n), off: !(L.length || sh.length) }); else out.push({ k: 'attack', t: [], off: true }); }
    if (has(g, 'archer').length && can('pin')) { const sh = foesOf(S, g).filter(B => !B.big && canShoot(S, g, B)); out.push({ k: 'pin', t: sh.map(x => x.n), off: !sh.length }); }
    if (has(g, 'brute').length && can('shove')) { const L = foe.filter(B => !B.big); out.push({ k: 'shove', t: L.map(x => x.n), off: !L.length }); }
    if (has(g, 'knife').length && can('knife')) out.push({ k: 'knife', t: foe.map(x => x.n), off: !foe.length });
    if (has(g, 'guard').length && can('guard')) out.push({ k: 'guard' });
    if (has(g, 'scout').length && can('slip')) out.push({ k: 'slip', off: !g.mvd });
    if (g.s === 0) { const med = has(g, 'medic').length, near = S.bodies.filter(b => b.i === g.i || (nb.includes(b.i) && !barred(S, g.i, b.i))), hurt = med ? g.men.filter(m => m.hp < m.mx).concat(...nb.map(k => { const o = at(S, k); return o && o.s === 0 ? o.men.filter(m => m.hp < m.mx) : []; })) : []; if ((near.length || med) && can('tend')) out.push({ k: 'tend', n: near.length, off: !near.length && !hurt.length, med });
      if (casters(S, g).length && S.spells > 0 && can('spell')) { out.push({ k: 'fire', cells: spellCells(S, g) }); out.push({ k: 'ward' }); if (!FOES[S.cfg.foe.kind].big) out.push({ k: 'dread', off: !foesOf(S, g).some(o => steady(o) && D(S, o.i, g.i) <= 4) }); }
      if ((g.men.some(m => m.cap || m.k === 'oath')) && can('rally')) out.push({ k: 'rally' });
      const ob = [g.i, ...nb.filter(k => !barred(S, g.i, k))]; if (can('take')) { for (const o of S.objs) if (!o.done && ob.includes(o.i)) out.push({ k: 'take', what: o.k, cell: o.i }); }
      if (can('torch')) { const bc = ob.filter(k => S.G[k].burn && !S.fires[k] && k !== g.i && !(at(S, k) && at(S, k).s === 0) && !S.objs.some(o => o.i === k && !o.done)); if (bc.length) out.push({ k: 'torch', cells: bc }); }
      if (S.edge.includes(g.i) && g.ap > 0) out.push({ k: 'leave' }); }
    if (can('brace')) out.push({ k: 'brace' }); return out; }
  /* mages cast; with a firestone and no mage, the captain can */
  const casters = (S, g) => { const L = has(g, 'mage'); return L.length || !S.cfg.stone ? L : g.men.filter(m => m.cap); };
  function spellCells(S, g) { const out = []; for (const c of S.G) { const d = D(S, g.i, c.i); if (d >= 1 && d <= P.spellRange && sees(S, g.i, c.i) && !c.pit) out.push(c.i); } return out; }

  function spend(g, k) { g.ap--; g.acts[k] = 1; }
  /* carry out one thing for a group of either side; false if not allowed */
  function act(S, g, k, t) { const B = t != null && S.groups[t]; const opt = kind => options(S, g).find(o => o.k === kind && !o.off && (kind !== 'take' || o.cell === t));
    if (k === 'move') { if (g.mvd || !steady(g)) return false; const R = reach(S, g); if (!R[t] || t === g.i || !canStop(S, g, t)) return false; const from = { i: g.i, dir: g.dir, pin: g.pin }; const n0 = S.ev.length; g.mvd = true; const r = walk(S, g, pathTo(S, g, t, R)); g.sly = false; S.undo = r.dice || g.s ? null : { g: g.n, ...from, slip: g.slipM }; S.evUndo = n0; if (g.slipM) { for (const m of has(g, 'scout').concat(has(g, 'knife').filter(x => x.path === 'shade'))) deed(m, 'slip'); g.slipM = false; } return true; }
    if (g.ap <= 0) return false; S.undo = null;
    if (k === 'attack') { const o = opt('attack'); if (!o || !o.t.includes(t)) return false; spend(g, 'hit'); const near = touch(S, g.i, B.i); clash(S, g, B, near ? 'strike' : 'shoot'); return true; }
    if (k === 'pin' || k === 'shove' || k === 'knife') { const o = opt(k); if (!o || !o.t.includes(t)) return false; spend(g, k); if (k === 'shove') shove(S, g, B); else clash(S, g, B, k); return true; }
    if (k === 'brace') { if (!opt('brace')) return false; spend(g, 'brace'); g.brace = true; ev(S, 'stance', { g: g.n, w: 'brace' }); return true; }
    if (k === 'guard') { if (!opt('guard')) return false; spend(g, 'guard'); g.guard = true; for (const m of has(g, 'guard')) deed(m, 'stand', .5); ev(S, 'stance', { g: g.n, w: 'guard' }); return true; }
    if (k === 'slip') { if (!opt('slip')) return false; spend(g, 'slip'); g.mvd = false; g.sly = true; g.slipM = true; ev(S, 'stance', { g: g.n, w: 'slip' }); return true; }
    if (k === 'rally') { if (!opt('rally')) return false; spend(g, 'rally'); ev(S, 'rally', { g: g.n, i: g.i }); for (const o of S.groups) if (o.s === g.s && active(o) && D(S, o.i, g.i) <= 2) { o.nv = Math.min(o.nvM, o.nv + 24); if (o.broke && o.nv > 0) { o.broke = false; say(S, 'They turn back!', { i: o.i, c: 'good' }); ev(S, 'rallied', { g: o.n }); } } return true; }
    if (k === 'tend') { if (!opt('tend')) return false; spend(g, 'tend'); const med = has(g, 'medic'), ob = [g.i, ...nbs(S, g.i)]; let n = med.length ? 1 + med.length + med.filter(m => m.path === 'mender').length : 1; const who = med[0] || g.men.find(m => !m.cap) || g.men[0]; const L = S.bodies.filter(b => ob.includes(b.i)).sort((a, b) => a.t - b.t).slice(0, n);
      for (const b of L) { S.bodies = S.bodies.filter(x => x !== b); S.saved.push(b.m); b.m.safe = true; n--; deed(who, 'save'); ev(S, 'saved', { g: g.n, id: b.m.id, i: b.i }); say(S, b.m.cap ? `${who.name} drags you clear` : `${NAME(who)} saved ${b.m.name}`, { i: b.i, c: 'good' }); }
      if (med.length && n > 0) { const hurt = g.men.concat(...nbs(S, g.i).map(j => { const o = at(S, j); return o && o.s === 0 ? o.men : []; })).filter(m => m.hp < m.mx && !m.w0).slice(0, n); for (const m of hurt) { m.hp++; deed(who, 'heal'); ev(S, 'heal', { g: g.n, id: m.id, hp: m.hp }); } if (med.some(m => m.path === 'steadier')) g.nv = Math.min(g.nvM, g.nv + 15); } return true; }
    if (k === 'fire' || k === 'ward' || k === 'dread') { const o = opt(k); if (!o || (k === 'fire' && !o.cells.includes(t))) return false; spend(g, 'spell'); S.spells--; S.cast++; const cs = casters(S, g), mg = cs[0], pw = cs.reduce((s, m) => s + .7 + .3 * Math.min(3, m.at), 0);
      if (k === 'fire') { face(S, g, t); ev(S, 'spell', { g: g.n, what: 'fire', i: t }); say(S, NAME(mg) + ' calls down fire', { i: g.i }); const hot = has(g, 'mage').some(m => m.path === 'firehand') ? 1.25 : 1; S.fells = P.fireFells; for (const j of [t, ...nbs(S, t)]) { const o2 = at(S, j), c = j === t; if (o2) { if (o2.hid) reveal(S, o2); const p0 = clamp((c ? .62 : .26) * pw * hot, .1, .9); const L = o2.big ? Array.from({ length: c ? 5 : 2 }, () => 1) : o2.men; const h = L.map(() => rnd(S) < p0 ? { a: mg, d: c && rnd(S) < .4 ? 2 : 1 } : null).filter(Boolean); const e = ev(S, 'hurt', { g: o2.n, why: 'fire' }); e.hits = land(S, g, o2, h, 'fire').hits; if (active(o2)) shake(S, o2, c ? 14 : 5); } if (c || (S.G[j].burn && rnd(S) < .5)) light(S, j, 2); } S.fells = null; }
      if (k === 'ward') { ev(S, 'spell', { g: g.n, what: 'ward', i: g.i }); say(S, NAME(mg) + ' raises a ward', { i: g.i }); const n = has(g, 'mage').some(m => m.path === 'warder') ? 2 : 1; for (const o2 of S.groups) if (o2.s === g.s && active(o2) && D(S, o2.i, g.i) <= 1) o2.ward = n; deed(mg, 'ward'); }
      if (k === 'dread') { ev(S, 'spell', { g: g.n, what: 'dread', i: g.i }); say(S, NAME(mg) + ' speaks a word of dread', { i: g.i }); deed(mg, 'ward'); for (const o2 of S.groups) if (o2.s !== g.s && active(o2) && !o2.hid && D(S, o2.i, g.i) <= 4) shake(S, o2, 22 * Math.min(1.6, pw)); } return true; }
    if (k === 'take') { const o = opt('take'); if (!o) return false; const ob = S.objs.find(x => x.i === t && !x.done); spend(g, 'take'); ob.done = true; ob.by = g.n; ev(S, 'take', { g: g.n, i: t, what: ob.k });
      if (ob.k === 'relic' || ob.k === 'captive') { g.carry = ob.k; say(S, ob.k === 'relic' ? 'We have it! Back to our edge!' : 'Free! Bring them out!', { i: t, c: 'good' }); for (const f of S.groups) if (f.s === 1) f.mood = 'rush'; } else if (ob.k === 'store') { S.loot += .15; say(S, 'Emptied', { i: t, c: 'good' }); storeDone(S); } else { S.loot += .12; S.chest = (S.chest || 0) + 1; say(S, 'Something worth taking', { i: t, c: 'good' }); } return true; }
    if (k === 'torch') { const o = opt('torch'); if (!o || !o.cells.includes(t)) return false; spend(g, 'torch'); light(S, t, 3); return true; }
    if (k === 'leave') { if (!opt('leave')) return false; leave(S, g); return true; } return false; }
  function storeDone(S) { const L = S.objs.filter(o => o.k === 'store'); for (const o of S.groups) if (o.s === 1) shake(S, o, 14); if (L.every(o => o.done)) { say(S, 'Nothing left for them to guard', { c: 'big' }); finish(S, 'win', 'raid'); } }
  function dropLoad(S, g) { const k = g.carry; g.carry = null; const o = S.objs.find(x => x.k === k); if (o) { o.done = false; o.i = g.i; ev(S, 'drop', { i: g.i, what: k }); } }
  function leave(S, g) { g.out = true; ev(S, 'leave', { g: g.n, i: g.i }); occ(S); if (g.carry) { S.brought = g.carry; g.carry = null; for (const o of S.groups) if (o.s === 0 && active(o)) o.out = true; finish(S, 'win', 'goal'); return; } S.left = (S.left || 0) + g.men.length; }

  /* ---- turns */
  function freshen(S, s) { for (const g of S.groups) { if (g.s !== s || !active(g)) continue; g.acts = {}; g.ap = 2; g.mvd = false; g.sly = false; g.slipM = false; g.brace = g.guard = false; if (g.ward) g.ward--; if (S.fires[g.i]) burnMen(S, g); if (!active(g)) continue;
      const near = nbs(S, g.i).some(k => { const o = at(S, k); return o && o.s !== s && threatens(o); }); if (!near) g.nv = Math.min(g.nvM, g.nv + P.nvRest * (g.broke ? 1.6 : 1)); if (S.groups.some(o => o.s === s && steady(o) && o.men.some(m => m.cap || m.boss) && D(S, o.i, g.i) <= 2)) g.nv = Math.min(g.nvM, g.nv + P.capAura);
      if (g.broke && g.nv >= 22) { g.broke = false; ev(S, 'rallied', { g: g.n }); say(S, 'They steady themselves', { i: g.i, c: s ? 'bad' : 'good' }); } } }
  const edgeOf = (S, s) => s === 0 ? S.edge : S.topEdge;
  /* a broken group runs for its own edge */
  function runAway(S, g) { const E = edgeOf(S, g.s); if (E.includes(g.i)) { g.out = true; g.fled = true; ev(S, 'leave', { g: g.n, i: g.i, fled: true }); occ(S); return; } const R = reach(S, g, moveOf(S, g) + 1), W = field(S, g, E); let b = null, bv = 1e9; for (const k in R) { const i = +k; if (i !== g.i && !canStop(S, g, i)) continue; const v = W[i] * 10 + R[k].blows * 6 + R[k].c * .1; if (v < bv) { bv = v; b = i; } } if (b != null && b !== g.i) walk(S, g, pathTo(S, g, b, R), { run: true }); }
  function endTurn(S) { S.undo = null; for (const g of S.groups) if (g.s === 0 && steady(g) && g.ap > 0 && !g.brace) g.brace = true;   /* whoever has an action left braces of his own accord */ for (const g of S.groups) if (g.s === 0 && g.broke && active(g) && !S.end) runAway(S, g); checkEnd(S); if (S.end) return; cartStep(S); if (S.end) return; for (const g of S.groups) if (g.s === 0) g.pin = 0;
    foeTurn(S); if (S.end) return; startTurn(S); }
  function foeTurn(S) { S.side = 1; ev(S, 'side', { s: 1, turn: S.turn }); freshen(S, 1); if (S.goal.k === 'hold') wave(S); root_AI().foeTurn(S); for (const g of S.groups) if (g.s === 1) { g.pin = 0; if (g.broke && active(g) && !S.end) runAway(S, g); } S.side = 0; checkEnd(S); }
  function startTurn(S) { S.turn++; S.side = 0; for (const k in S.fires) { if (--S.fires[k] <= 0) { delete S.fires[k]; ev(S, 'out', { i: +k }); } else for (const j of nbs(S, +k)) if (S.G[j].burn && !S.fires[j] && !S.burnt[j] && rnd(S) < .16) light(S, j, 2); S.burnt[k] = 1; }
    ev(S, 'side', { s: 0, turn: S.turn }); for (const b of S.bodies.slice()) { if (b.m.cap) continue; const o = at(S, b.i); b.t -= o && o.s === 1 ? 2 : 1; if (b.t <= 0) { S.bodies = S.bodies.filter(x => x !== b); S.dead.push(b.m); ev(S, 'died', { id: b.m.id, i: b.i }); say(S, b.m.name + ' is dead', { i: b.i, c: 'bad' }); for (const g of S.groups) if (g.s === 0) shake(S, g, 4); } else ev(S, 'bleed', { id: b.m.id, i: b.i, t: b.t }); }
    freshen(S, 0); if (S.goal.k === 'hold' && S.turn > S.goal.turns) return finish(S, 'win', 'held'); if (S.turn > P.turns) return timeUp(S); checkEnd(S); }
  function timeUp(S) { const f = strength(S, 1); finish(S, f < .35 ? 'win' : f < .6 ? 'partial' : 'loss', 'dusk'); }
  const strength = (S, s) => { const hp = S.groups.filter(g => g.s === s && steady(g)).reduce((t, g) => t + g.men.reduce((a, m) => a + m.hp, 0), 0) + (s === 1 ? S.waves.reduce((t, w) => t + w.reduce((a, g) => a + g.men.reduce((x, m) => x + m.hp, 0), 0), 0) : 0); return hp / Math.max(1, S.hp0[s]); };
  function wave(S) { if (S.turn !== S.goal.waveAt || !S.waves.length) return; const W = S.waves.shift(), E = S.map.wave.map(k => idx(S, k)).filter(i => !at(S, i)); for (const g of W) { const i = E.splice(Math.floor(rnd(S) * E.length), 1)[0]; if (i == null) continue; g.i = i; g.n = S.groups.length; S.groups.push(g); occ(S); ev(S, 'arrive', { g: g.n, i }); } say(S, 'More of them!', { c: 'bad' }); }
  /* the carters will not go on without the company: a steady group must be near the cart */
  const NEAR_CART = 3, guarded = S => !S.escort || S.groups.some(g => g.s === 0 && steady(g) && D(S, g.i, S.cart.i) <= NEAR_CART);
  function cartStep(S) { const c = S.cart; if (!c || c.lost || c.out) return; if (!guarded(S)) { ev(S, 'cartWait', { i: c.i }); say(S, 'The carters wait for you', { i: c.i }); return; } const p = S.map.road.map(k => idx(S, k)); const path = [c.i]; for (let n = 0; n < c.mv; n++) { const j = p[c.s + 1]; if (j == null) { c.out = true; break; } if (at(S, j) || S.fires[j]) { const h = at(S, j); if (h && h.hid) reveal(S, h); break; } c.s++; c.i = j; path.push(j); if (c.s >= p.length - 1) c.out = true; } if (path.length > 1 || c.out) ev(S, 'cart', { path, out: c.out }); occ(S); if (c.out) { say(S, 'The cart is through!', { c: 'big' }); finish(S, 'win', 'cart'); } }
  function hitCart(S, g) { const c = S.cart; spend(g, 'hit'); let n = 0; for (const a of hands(g, {})) if (rnd(S) < .4 * Math.min(1.5, a.at)) n++; c.hp -= n; face(S, g, c.i); ev(S, 'cartHit', { g: g.n, n, hp: Math.max(0, c.hp) }); if (c.hp <= 0) { c.lost = true; occ(S); ev(S, 'cartLost', { i: c.i }); say(S, 'The cart is lost!', { i: c.i, c: 'bad' }); for (const o of S.groups) if (o.s === 0) shake(S, o, 6); } }
  function checkEnd(S) { if (S.end) return; const F = S.groups.filter(g => g.s === 1 && active(g)), O = S.groups.filter(g => g.s === 0 && active(g)); const fs = F.filter(steady), os = O.filter(steady);
    if (!O.length) return finish(S, S.left ? 'withdrew' : 'loss', S.left ? 'left' : 'down'); if (!os.length) return finish(S, 'loss', 'broken');
    { const hp = L => L.reduce((t, g) => t + g.men.reduce((a, m) => a + m.hp, 0), 0), mine = hp(os), his = hp(fs); if (S.goal.k !== 'hold' && mine < S.hp0[0] * .25 && mine < his * .6 && !os.some(g => g.carry)) { for (const g of os) { g.broke = true; ev(S, 'break', { g: g.n, i: g.i }); } say(S, 'Your line breaks. Run!', { c: 'bad' }); return finish(S, 'loss', 'broken'); } }   /* a beaten company runs; it does not stand until the last man */
    if (!fs.length && !S.waves.length) return finish(S, S.cart && S.cart.lost ? 'partial' : 'win', F.length || S.groups.some(g => g.s === 1 && g.fled) ? 'rout' : 'slain');
    if (S.foe.big) { const b = S.groups.find(g => g.big); if (b && b.out) return finish(S, 'win', 'beastfled'); }
    else if (!S.waves.length && strength(S, 1) < .26 && fs.length < S.nF0 * .5 && !S.foe.fearless) { for (const g of fs) { g.broke = true; ev(S, 'break', { g: g.n, i: g.i }); } say(S, 'Their line breaks. They run!', { c: 'big' }); return finish(S, S.cart && S.cart.lost ? 'partial' : 'win', 'rout'); } }
  function finish(S, how, why) { if (S.end) return; S.end = how; S.why = why; S.phase = 'end'; S.undo = null;
    /* our fallen: carried off the field if we hold it; those left on a lost field are left to the game's own roll */
    if (how === 'win' || how === 'partial') { for (const b of S.bodies) S.saved.push(b.m); S.bodies = []; } ev(S, 'end', { how, why }); }

  /* ---- setting up */
  const idx = (S, k) => { const [q, r] = k.split(',').map(Number); return r * S.W + cOf(q, r); };
  function mkGroup(S, s, i, men, o) { const g = { n: S.groups.length, s, i, men, n0: men.length, nv: 60, nvM: 100, ap: 2, acts: {}, mvd: false, broke: false, brace: false, guard: false, pin: 0, ward: 0, dir: s ? 2 : 5, mv0: 4, ...o }; g.vet = leaderOf(g); g.rough = men.every(m => m.k === 'scout') || (o && o.rough); return g; }
  function sizeOf(n) { return n <= 4 ? 0 : n <= 16 ? 1 : 2; }
  const mapCard = cfg => ({ kind: cfg.kind, ctx: cfg.place || {}, culture: cfg.culture, seed: cfg.seed, foeKind: cfg.foe.kind, goal: cfg.goal, size: cfg.size == null ? sizeOf(Math.max(cfg.men.length, Math.min(24, cfg.foe.n))) : cfg.size });
  function start(cfg) { const n = cfg.men.length, map = cfg.map || M.buildMap(mapCard(cfg));
    const S = { cfg, map, W: map.w, H: map.h, G: M.grid(map), groups: [], occ: {}, cartAt: -1, rs: cfg.seed ^ 0x2f6b1d, turn: 0, side: 0, phase: 'deploy', ev: [], bodies: [], saved: [], dead: [], lost: [], fires: {}, burnt: {}, spells: cfg.spells | 0, cast: 0, loot: 0, objs: [], end: null, undo: null, waves: [], stats: { down: [0, 0], broke: [0, 0] }, log: [] };
    S.bars = {}; for (const p of map.pieces) { const P = M.pieceOf(p); for (const [q, r, d] of (P && P.walls) || []) { const a = [p.q + q, p.r + r], b = [a[0] + DIRS[d][0], a[1] + DIRS[d][1]], id = ([q2, r2]) => { const c = cOf(q2, r2); return c >= 0 && c < S.W && r2 >= 0 && r2 < S.H ? r2 * S.W + c : -1; }, i = id(a), j = id(b); if (i >= 0 && j >= 0) S.bars[i + '|' + j] = S.bars[j + '|' + i] = 1; } }
    for (const c of S.G) if ((map.cells[M.key(c.q, c.r)] || {}).ramp) c.ramp = true;
    S.nb = S.G.map(g => DIRS.map(d => { const r = g.r + d[1], c = cOf(g.q + d[0], r); return c >= 0 && c < S.W && r >= 0 && r < S.H ? r * S.W + c : -1; }).filter(i => i >= 0)); S.starts = map.starts.map(k => idx(S, k)); S.edge = []; S.topEdge = []; for (let c = 0; c < S.W; c++) { const a = (S.H - 1) * S.W + c; if (S.G[a].move && !S.G[a].full) S.edge.push(a); if (S.G[c].move && !S.G[c].full) S.topEdge.push(c); }
    rungs(S, map); S.goal = { k: cfg.goal || 'rout', turns: cfg.turns || 7, waveAt: 3 }; for (const g of map.goals) S.objs.push({ i: g.r * S.W + cOf(g.q, g.r), k: g.k }); for (const p of map.props) S.objs.push({ i: p.r * S.W + cOf(p.q, p.r), k: 'chest' });
    if (cfg.goal !== 'raid') S.objs = S.objs.filter(o => o.k !== 'store'); if (cfg.goal !== 'grab' && cfg.goal !== 'rescue') S.objs = S.objs.filter(o => o.k !== 'relic' && o.k !== 'captive');
    if (cfg.goal === 'cart') { S.cart = { i: idx(S, map.road[1]), s: 1, hp: 6 + Math.round(n * .5), mx: 6 + Math.round(n * .5), mv: 2 }; S.starts = S.starts.filter(i => i !== S.cart.i); }
    S.men = cfg.men.map(m => ({ ...m, hp: m.hp, w0: m.hp < m.mx ? 1 : 0, dd: {}, kills: 0 })); slopes(S); placeFoes(S); occ(S); S.hp0 = [S.men.reduce((s, m) => s + m.hp, 0), S.groups.filter(g => g.s === 1).concat(...S.waves).reduce((s, g) => s + g.men.reduce((a, m) => a + m.hp, 0), 0)]; S.nF0 = S.groups.length; return S; }
  /* steps on foot from every hex to the nearest of these, going round by the slopes (99 = no way) */
  function field(S, g, goals) { const F = new Array(S.G.length).fill(99), Q = []; for (const i of goals) { F[i] = 0; if (!S.G[i].full) Q.push(i); else for (const k of nbs(S, i)) if (!S.G[k].full && S.G[k].move && !barred(S, k, i)) { F[k] = 1; Q.push(k); } } for (let x = 0; x < Q.length; x++) { const i = Q[x]; for (const k of nbs(S, i)) if (F[k] === 99 && !S.G[k].full && stepCost(S, g, k, i) < 90) { F[k] = F[i] + 1; Q.push(k); } } return F; }
  /* every raised piece of ground must have a way up. A map brings its own slopes; where one is missing this adds a ramp */
  function slopes(S) { const g = { rough: false }, need = [...S.starts, ...S.map.enemyStarts.map(k => idx(S, k)), ...S.map.wave.map(k => idx(S, k))], G = S.G; const ramp = i => { G[i].ramp = true; S.map.cells[M.key(G[i].q, G[i].r)].ramp = true; }; const walk = i => !G[i].full && G[i].move > 0;
    const done = {}; for (const c of G) { if (!c.h || done[c.i] || !walk(c.i)) continue; const area = [c.i]; done[c.i] = 1; for (let x = 0; x < area.length; x++) for (const k of S.nb[area[x]]) if (!done[k] && G[k].h === c.h && walk(k)) { done[k] = 1; area.push(k); } const rim = area.filter(i => !G[i].hi && S.nb[i].some(k => G[k].h === c.h - 1 && walk(k) && !G[k].hi)), have = area.some(i => S.nb[i].some(k => walk(k) && G[k].h === c.h - 1 && !ridge(S, i, k))); if (have || !rim.length) continue;
      rim.sort((a, b) => G[b].r - G[a].r || a - b); ramp(rim[0]); if (area.length > 3) { const far = rim.slice().sort((a, b) => D(S, b, rim[0]) - D(S, a, rim[0]) || a - b)[0]; if (D(S, far, rim[0]) >= 2) ramp(far); } }
    /* and nobody may be sealed off */
    for (let n = 0; n < 12; n++) { const F = field(S, g, [S.starts[0]]), out = need.concat(S.objs.map(o => o.i)).filter(i => F[i] === 99 && walk(i)); if (!out.length) break; let b = null; for (const c of G) if (F[c.i] < 99) for (const k of S.nb[c.i]) if (F[k] === 99 && walk(k) && (ridge(S, c.i, k) || barred(S, c.i, k))) { const v = Math.min(...out.map(o => D(S, o, k))); if (!b || v < b.v) b = { v, i: G[k].h > c.h ? k : c.i, a: c.i, k }; } if (!b) break; if (barred(S, b.a, b.k)) { delete S.bars[b.a + '|' + b.k]; delete S.bars[b.k + '|' + b.a]; } if (ridge(S, b.a, b.k)) ramp(b.i); } }
  /* the enemy: cfg.foe = { kind, n, at, df, boss } shared out into groups that suit the kind */
  function placeFoes(S) { const f = S.cfg.foe, F = FOES[f.kind]; S.foe = { big: !!F.big, fearless: f.kind === 'dead', beast: !!F.beast }; let spots = S.map.enemyStarts.map(k => idx(S, k)); if (S.cfg.kind !== 'ambush' && S.cfg.kind !== 'escort') { const far = i => Math.min(...S.starts.map(s => D(S, s, i))); spots = spots.map((i, k) => ({ i, k, d: far(i) })).sort((a, b) => (b.d >= 8) - (a.d >= 8) || (b.d >= 7) - (a.d >= 7) || a.k - b.k).map(x => x.i); } let id = 0; const mk = (k, x) => { const g = k === 'brute' ? { at: 1.2, df: 1 } : k === 'guard' ? { at: .92, df: 1.15 } : { at: 1, df: 1 }; const hp = Math.max(1, x && x.boss ? 3 : 2); return { id: 'f' + id++, k, at: f.at * g.at * (x && x.boss ? 1.2 : 1), df: f.df * g.df * (x && x.boss ? 1.1 : 1), hp, mx: hp, lvl: 1, ...x }; };
    if (F.big) { const hp = Math.max(6, Math.round(f.n * 2)); const m = { id: 'f0', k: 'beast', at: f.at, df: f.df, hp, mx: hp, lvl: 5, boss: true, big: true }; S.groups.push(mkGroup(S, 1, spots[0], [m], { nv: F.nv, nvM: F.nv, mv0: F.mv, big: true, dice: clamp(Math.round(f.n * .62), 3, 12), mood: 'great', rough: true })); return; }
    const n = f.n, kinds = []; for (let i = 0; i < n; i++) kinds.push(F.beast ? 'beast' : 'sword'); const nA = Math.round(n * (F.arch || 0)); let L = []; const base = F.beast ? 3.4 : 5; const nM = n - (nA >= 2 ? nA : 0), gM = clamp(Math.round(nM / base), n >= 3 ? 1 + (nM >= 6 ? 1 : 0) : 1, 7);
    for (let g = 0; g < gM; g++) L.push([]); for (let i = 0; i < nM; i++) { const k = F.beast ? 'beast' : (F.brute && (i % 7) === 3) ? 'brute' : (F.guard && (i % gM) === 0 && i / nM < .75) ? 'guard' : 'sword'; L[i % gM].push(mk(k)); } if (nA >= 2) { const gA = nA > 7 ? 2 : 1; for (let g = 0; g < gA; g++) L.push([]); for (let i = 0; i < nA; i++) L[gM + i % gA].push(mk('archer')); }
    const b = L[0][0]; if (n >= 3) L[0][0] = mk(b.k === 'guard' ? 'guard' : b.k, { boss: true }); const hold2 = S.cfg.goal === 'hold' && L.length >= 3 ? L.splice(Math.ceil(L.length * .6)) : [];
    const amb = S.map.ambush.map(k => idx(S, k)); let nh = S.cfg.kind === 'ambush' || S.cfg.kind === 'escort' ? Math.ceil(L.length / 2) : 0; const op = { nv: F.nv, nvM: Math.max(100, F.nv), mv0: F.mv, mood: F.mood, rough: F.beast };
    L.forEach((men, k) => { let i = null, hid = false; if (nh > 0 && k >= L.length - nh) { const h = amb.findIndex(a => men.length <= S.G[a].cap || S.G[a].cap >= 4); if (h >= 0 && !S.groups.some(g => g.i === amb[h])) { i = amb.splice(h, 1)[0]; hid = true; if (men.length > S.G[i].cap) { const spare = men.splice(S.G[i].cap); L[0].push(...spare); if (S.groups[0]) { S.groups[0].n0 = S.groups[0].men.length; } } } } if (i == null) { do i = spots.shift(); while (i != null && (S.groups.some(g => g.i === i) || S.G[i].cap < Math.min(10, men.length))); if (i == null) { i = S.G.findIndex((g, j) => g.r < S.H / 2 && g.move && g.cap >= men.length && !g.full && !S.groups.some(x => x.i === j)); } }
      S.groups.push(mkGroup(S, 1, i, men, { ...op, hid, spr: hid ? 1 : 0 })); });
    if (hold2.length) S.waves.push(hold2.map(men => mkGroup(S, 1, -1, men, op))); }

  /* a sensible first grouping: like with like, front men first; or the player's own from last time */
  function suggest(S) { const men = S.men, n = men.length, ids = {}; men.forEach((m, i) => { ids[m.id] = i; }); const last = (S.cfg.last || []).map(g => g.map(id => ids[id]).filter(i => i != null)).filter(g => g.length); const known = last.reduce((s, g) => s + g.length, 0); let L;
    if (known >= Math.max(2, n * .6)) { L = last.map(g => g.slice(0, P.maxMen)).slice(0, P.maxGroups); const inn = new Set(L.flat()); men.forEach((m, i) => { if (inn.has(i)) return; const best = L.filter(g => g.length < P.maxMen).sort((a, b) => b.filter(j => men[j].k === m.k).length - a.filter(j => men[j].k === m.k).length || a.length - b.length)[0]; if (best) best.push(i); }); }
    else { const by = k => men.map((m, i) => i).filter(i => k.includes(men[i].k)); const nG = n <= 3 ? 1 : n <= 6 ? 2 : n <= 11 ? 3 : n <= 17 ? 4 : n <= 25 ? 5 : 6; const back = by(['archer', 'mage']), side = by(['scout', 'knife']), front = by(['guard']).concat(by(['brute']), by(['sword', 'oath']), by(['medic'])); L = [];
      if (back.length >= 2 && nG >= 2) L.push(back); else front.push(...back); if (side.length >= 2 && nG >= 3) L.push(side); else front.push(...side); const k = Math.max(1, nG - L.length), F = Array.from({ length: k }, () => []); front.forEach((i, j) => F[j % k].push(i)); L = F.filter(g => g.length).concat(L);
      for (let g = 0; g < L.length; g++) while (L[g].length > P.maxMen) { const x = L.filter(q => q.length < P.maxMen).sort((a, b) => a.length - b.length)[0]; if (!x) break; x.push(L[g].pop()); } for (const g of L) while (g.length > 4 && L.length > 1) { const x = L.slice().sort((a, b) => a.length - b.length)[0]; if (x.length + 1 >= g.length) break; x.push(g.pop()); } }
    /* stand them side by side in the middle, front groups forward */
    const Sx = S.starts.filter(i => S.G[i].cap >= 1), used = new Set(), mid = (S.W - 1) / 2; return L.map((g, k) => { const bow = g.every(i => ['archer', 'mage'].includes(men[i].k)); let b = null, bv = 1e9; for (const i of Sx) { if (used.has(i) || S.G[i].cap < g.length) continue; const c = S.G[i]; const near = [...used].some(j => D(S, i, j) === 1); const v = Math.abs(c.c - mid) + (bow ? (c.r - (S.H - 2)) ** 2 : (c.r - (S.H - 3)) ** 2 * (S.map.place === 'walls' ? .2 : 1)) * 2 + (used.size && !near ? 1.5 : 0) - c.cover * .4 - c.h; if (v < bv) { bv = v; b = i; } } if (b == null) b = Sx.find(i => !used.has(i)); used.add(b); return { i: b, men: g }; }); }
  const deployTok = L => 'D' + L.filter(g => g.men.length).map(g => b36(g.i) + g.men.map(i => A62[i]).join('')).join('-');
  function deploy(S, tok) { const L = tok.slice(1).split('-').map(p => ({ i: un36(p.slice(0, 2)), men: [...p.slice(2)].map(c => A62.indexOf(c)) })); if (!L.length || L.length > P.maxGroups) return false; const seen = new Set(), hex = new Set(); for (const g of L) { if (!S.starts.includes(g.i) || hex.has(g.i) || !g.men.length || g.men.length > P.maxMen || g.men.length > S.G[g.i].cap) return false; hex.add(g.i); for (const i of g.men) { if (i < 0 || i >= S.men.length || seen.has(i)) return false; seen.add(i); } }
    if (S.men.some((m, i) => m.cap && !seen.has(i))) return false; const F = S.groups; S.groups = []; const nv = clamp(58 + ((S.cfg.heart == null ? 60 : S.cfg.heart) - 50) * .55, 30, 92); for (const g of L) S.groups.push(mkGroup(S, 0, g.i, g.men.map(i => S.men[i]), { nv: nv, nvM: Math.max(70, nv + 6), dir: 5 })); for (const g of S.groups) { if (g.vet) g.nv = Math.min(g.nvM, g.nv + 5); } for (const f of F) { f.n = S.groups.length; S.groups.push(f); } S.sat = S.men.filter((m, i) => !seen.has(i)).map(m => m.id); occ(S); S.hp0[0] = S.groups.filter(g => g.s === 0).reduce((s, g) => s + g.men.reduce((a, m) => a + m.hp, 0), 0);
    S.phase = 'play'; ev(S, 'begin', {}); S.turn = 1; for (const g of S.groups) if (g.s === 0) spot(S, g); root_AI().intents(S); if (S.cfg.first) { say(S, 'They come on first!', { c: 'bad' }); foeTurn(S); if (!S.end) startTurn(S); } else ev(S, 'side', { s: 0, turn: 1 }); return true; }

  /* the best hex to strike (or shoot) a given enemy from this turn, walking there first; the screen offers it when an enemy is tapped */
  function strikeFrom(S, g, B) { if (g.mvd || g.ap <= 0 || g.acts.hit) return null; const R = reach(S, g); let b = null; S.moving = g; for (const k in R) { const i = +k; if (i === g.i || !canStop(S, g, i)) continue; const near = touch(S, i, B.i), shot = !near && canShoot(S, g, B, i); if (!near && !shot) continue; const f = forecast(S, g, B, shot ? 'shoot' : 'strike', i), v = f.hits - f.back * .6 - R[k].blows * 1.2 - R[k].c * .01; if (!b || v > b.v) b = { v, i, f, shot, blows: R[k].blows, path: pathTo(S, g, i, R) }; } S.moving = null; return b; }
  const root_AI = () => (root && root.HexAI) || require('./ai.js');
  const KEYS = { m: 'move', a: 'attack', s: 'shove', p: 'pin', k: 'knife', h: 'tend', n: 'guard', b: 'brace', l: 'slip', y: 'rally', f: 'fire', w: 'ward', d: 'dread', o: 'take', t: 'torch', x: 'leave' }, CELL = 'mfot', TARGET = 'aspk', LET = Object.fromEntries(Object.entries(KEYS).map(([a, b]) => [b, a]));
  const tok = (g, k, t) => LET[k] + A62[g.n] + (CELL.includes(LET[k]) ? b36(t) : TARGET.includes(LET[k]) ? A62[t] : '');
  function order(S, t) { t = String(t); if (S.end) return false; let ok = false; const c = t[0]; if (t === 'C') { S.escort = true; S.log.push(t); return true; }   /* carters keep with their guards; fights saved before Dec 31 have no C and replay as they were */
    if (S.phase === 'deploy') ok = c === 'D' ? deploy(S, t) : c === 'z' ? (deploy(S, deployTok(suggest(S))), root_AI().finishFight(S), true) : false;
    else if (c === 'e') { endTurn(S); ok = true; } else if (c === 'z') { root_AI().finishFight(S); ok = true; } else if (c === 'r') { root_AI().retreat(S); ok = true; }
    else if (c === 'u') { const u = S.undo; if (u) { const g = S.groups[u.g]; ev(S, 'undo', { g: g.n, i: u.i }); g.i = u.i; g.dir = u.dir; g.mvd = false; if (u.slip) { g.sly = true; g.slipM = true; for (const m of has(g, 'scout')) m.dd.slip--; } S.undo = null; occ(S); ok = true; } }
    else if (KEYS[c]) { const g = S.groups[A62.indexOf(t[1])]; if (g && g.s === 0) ok = act(S, g, KEYS[c], CELL.includes(c) ? un36(t.slice(2)) : TARGET.includes(c) ? A62.indexOf(t[2]) : null); if (ok) checkEnd(S); }
    if (ok) S.log.push(t); return ok; }
  /* the board as one short line, kept in the save while a fight is going on, so that a new build can never move the ground under it */
  function packMap(m) { const T = [], ch = i => A62[i]; let c = ''; for (let r = 0; r < m.h; r++) for (let k = 0; k < m.w; k++) { const x = m.cells[M.key(M.qOf(k, r), r)]; let t = T.indexOf(x.t); if (t < 0) t = T.push(x.t) - 1; c += ch(t) + ch((x.h || 0) + (x.ramp ? 4 : 0)); } return JSON.stringify({ w: m.w, h: m.h, T, c, p: m.pieces.map(p => [p.id, p.yaw || 0, p.q, p.r]), s: m.starts, e: m.enemyStarts, g: m.goals, o: m.props, a: m.ambush, d: m.road, v: m.wave, l: m.place, ...(m.wear ? { y: m.wear } : {}) }); }
  function unpackMap(s) { const j = JSON.parse(s), cells = {}; for (let r = 0; r < j.h; r++) for (let k = 0; k < j.w; k++) { const n = 2 * (r * j.w + k), h = A62.indexOf(j.c[n + 1]); cells[M.key(M.qOf(k, r), r)] = { t: j.T[A62.indexOf(j.c[n])], h: h % 4, ...(h > 3 ? { ramp: true } : {}) }; } return { w: j.w, h: j.h, cells, pieces: j.p.map(([id, yaw, q, r]) => ({ id, yaw, q, r })), starts: j.s, enemyStarts: j.e, goals: j.g, props: j.o, ambush: j.a, road: j.d, wave: j.v, place: j.l, ...(j.y ? { wear: j.y } : {}) }; }
  /* a log may begin with its map: 'M{..};D..;m..' */
  function begin(cfg, log) { const m = /^M([^;]*);?/.exec(String(log || '')); let map = null; if (m) { try { map = unpackMap(m[1]); } catch (e) { map = null; } } return start(map ? { ...cfg, map } : cfg); }
  function replay(cfg, log) { const S = begin(cfg, log); for (const t of String(log || '').split(';')) if (t && t[0] !== 'M') order(S, t); return S; }

  /* what the game takes away from the fight */
  function outcome(S) { const out = { how: S.end || 'withdrew', why: S.why || '', ef: +clamp(S.end === 'win' ? 0 : strength(S, 1), 0, 1).toFixed(3), loot: +S.loot.toFixed(2), cast: S.cast, turns: S.turn, fled: S.why === 'beastfled' ? 1 : 0, cart: S.cart ? (S.cart.lost ? 0 : 1) : 1, men: {} }; const stat = {}; for (const m of S.dead) stat[m.id] = 'd'; for (const m of S.saved) stat[m.id] = 's'; for (const b of S.bodies) stat[b.m.id] = b.m.cap ? 's' : 'l'; if (S.men.some(m => m.cap && (stat[m.id])) && !S.men.find(m => m.cap).safe && capRoll(S)) out.capDead = 1;
    for (const m of S.men) { if ((S.sat || []).includes(m.id)) continue; const d = {}; for (const k in m.dd) if (m.dd[k] >= .5) d[k] = Math.round(m.dd[k] * 2) / 2; out.men[m.id] = [stat[m.id] || (m.hp < m.mx ? 'h' : 'o'), m.kills || 0, d]; } return out; }
  /* knocked down and nobody came: he is mostly just out of the fight */
  const capRoll = S => M.hash(S.cfg.seed, S.turn, 77) < (S.end === 'win' || S.end === 'partial' ? P.capDeadWon : P.capDeadLost);

  const API = { P, mapCard, NEAR_CART, guarded, TYPE, TYPENAME, PATHS, FOES, strikeFrom, start, begin, packMap, unpackMap, order, replay, barred, options, forecast, reach, canStop, pathTo, moveOf, suggest, deployTok, outcome, act, tok, at, active, steady, has, sees, cover, flanked, nbs, D, height, chance, shoveOdds, shoveTo, rangeOf, canShoot, touch, ridge, slope, field, stepCost, hitCart, runAway, checkEnd, reveal, foesOf, endTurn, strength, clash, land, ev, say, rnd, occ, walk, shake, face, foeTurn, threatens, hands, spellCells, b36, un36, A62 };
  if (root) root.HexEngine = API; if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
