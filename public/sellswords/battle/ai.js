/* Sellswords hex battles: who does what. The enemy's turns and the sergeant (who can fight for the player, and whose play
   the difficulty is measured with) choose through the same small set of values. Pure: only the battle's own dice. */
(function (root) {
  const E = (root && root.HexEngine) || require('./engine.js');
  const { P, FOES, options, forecast, reach, canStop, moveOf, at, active, steady, has, cover, nbs, D, height, act, canShoot, shoveOdds, shoveTo, ev, say, rnd, touch, ridge, field, clash, land, occ, walk, shake, face } = E;
  const hpOf = g => g.men.reduce((s, m) => s + m.hp, 0);
  const seen = (S, g) => S.groups.filter(x => x.s !== g.s && active(x) && !x.hid);

  /* how much harm could come to a group standing on hex i before it acts again */
  function danger(S, g, i) { let t = 0; for (const e of seen(S, g)) { if (e.broke) continue; const d = D(S, i, e.i), mv = e.s === 1 ? e.mv0 : 4, ar = has(e, 'archer').length, n = e.big ? e.dice : Math.min(P.front, e.men.length); if (ar && d <= P.range + 1) t += ar * .3 / P.coverShot[S.G[i].cover]; if (d <= mv + 1 && !(ar > e.men.length / 2)) t += (n - ar) * .33 * (d === 1 ? 1 : .8) / P.cover[S.G[i].cover]; }
    if (S.fires[i]) t += g.men.length * .5; for (const e of S.groups) if (e.tele && e.s !== g.s && active(e) && e.tele.includes(i)) t += 6; return t; }
  const nearestFoe = (S, g, i) => { let b = 99; for (const e of seen(S, g)) if (!e.broke) b = Math.min(b, D(S, i, e.i)); return b; };

  /* best blow from hex i: { v, k, t } */
  function blow(S, g, i, W) { let b = null; const L = seen(S, g); for (const B of L) { let what = touch(S, i, B.i) ? 'strike' : null; if (!what && has(g, 'archer').length && canShoot(S, g, B, i)) what = 'shoot'; if (!what) continue; const f = forecast(S, g, B, what, i); let v = f.hits * W.hit - f.back * W.back + (f.kills ? 1.6 : 0) + (B.nv < 40 && !B.broke ? .5 : 0) + (f.flank ? .5 : 0); if (B.broke) v *= .35; if (has(B, 'archer').length * 2 > B.men.length && what === 'strike') v += .7; if (B.carry) v += 3; if (B.men.some(m => m.boss) && !B.big) v += .4;
      if (g.s === 1 && B.men.some(m => m.cap)) v += .2; if (!b || v > b.v) b = { v, k: 'attack', t: B.n, what, f }; } return b; }

  /* what the player's side is trying to reach: { i, w } */
  function aim(S, g) { const k = S.goal.k, open = S.objs.filter(o => !o.done && o.k !== 'chest'); if (g.carry) { const L = S.edge; let b = L[0]; for (const i of L) if (D(S, i, g.i) < D(S, b, g.i)) b = i; return { i: b, w: 1.4, must: 1 }; }
    if ((k === 'grab' || k === 'rescue') && open.length) { const run = runner(S); if (run === g) return { i: open[0].i, w: .9 }; return { i: open[0].i, w: .22 }; }
    if (k === 'raid' && open.length) { const b = open.slice().sort((a, c) => D(S, a.i, g.i) - D(S, c.i, g.i))[0]; return { i: b.i, w: .4 }; } if (S.cart && !S.cart.lost && !S.cart.out) return { i: S.cart.i, w: .3 }; return null; }
  function runner(S) { const L = S.groups.filter(x => x.s === 0 && steady(x)); const o = S.objs.find(x => !x.done && x.k !== 'chest'); if (!o) return null; return L.sort((a, b) => D(S, a.i, o.i) - moveOf(S, a) - (D(S, b.i, o.i) - moveOf(S, b)))[0]; }

  /* the next thing for a group: { k, t } or null when it is done */
  function next(S, g) { if (S.end || !steady(g) || g.s !== S.side || g.out) return null; const foe = g.s === 1, F = foe ? FOES[S.cfg.foe.kind] : null, mood = foe ? g.mood : 'serg', late = S.turn > 6 ? Math.max(.15, 1 - (S.turn - 6) * .2) : 1, W = foe ? { hit: 1, back: .55 * late, danger: .1 * late } : { hit: 1, back: .8 * late, danger: .24 * late };   /* nobody waits for ever */
    const opts = options(S, g), can = k => opts.find(o => o.k === k && !o.off), archers = has(g, 'archer').length, bow = archers * 2 >= g.men.length && archers > 0;
    if (!foe) { const t = can('tend'); if (t && t.n && S.bodies.some(b => !b.m.cap && b.t <= 2 && (b.i === g.i || nbs(S, g.i).includes(b.i)))) return { k: 'tend' }; const tk = opts.find(o => o.k === 'take'); if (tk && (tk.what !== 'chest' || g.ap === 2 && nearestFoe(S, g, g.i) > 3)) return { k: 'take', t: tk.cell };
      if (g.carry && can('leave')) return { k: 'leave' }; const sp = spell(S, g, opts); if (sp) return sp; const ry = can('rally'); if (ry && S.groups.some(o => o.s === 0 && active(o) && D(S, o.i, g.i) <= 2 && (o.broke || o.nv < 24))) return { k: 'rally' }; }
    if (!g.mvd && can('move')) { const m = pickHex(S, g, W, mood, bow); if (m != null && m !== g.i) return { k: 'move', t: m }; g.held = 1; }
    const sh = can('shove'); if (sh) { let b = null; for (const t of sh.t) { const B = S.groups[t], T = shoveTo(S, g, B), v = shoveOdds(S, g, B) * ({ pit: 5, water: 2, fire: 2.4, slam: 1.5, drop: 1.4, crowd: .9, edge: .6, back: .25 }[T.k] || 0); if (v > .75 && (!b || v > b.v)) b = { v, t }; } if (b) return { k: 'shove', t: b.t }; }
    const kn = can('knife'); if (kn) { let b = null; for (const t of kn.t) { const f = forecast(S, g, S.groups[t], 'knife'); if (f.hits > .5 && (!b || f.hits > b.v)) b = { v: f.hits, t }; } if (b) return { k: 'knife', t: b.t }; }
    const a = can('attack'); if (a) { S.moving = g; const b = blow(S, g, g.i, W); S.moving = null; if (b && (b.v > -.6 || foe)) return { k: 'attack', t: b.t }; }
    if (foe && S.cart && !S.cart.lost && !S.cart.out && !g.acts.hit && g.ap > 0 && D(S, g.i, S.cart.i) === 1) return { k: 'cart' };
    const pn = can('pin'); if (pn && pn.t.length) { let b = null; for (const t of pn.t) { const f = forecast(S, g, S.groups[t], 'pin'); const v = f.hits + (S.groups[t].pin ? 0 : .5); if (!b || v > b.v) b = { v, t }; } return { k: 'pin', t: b.t }; }
    if (!foe) { const t = can('tend'); if (t && (t.n || t.med)) return { k: 'tend' }; }
    const near = nearestFoe(S, g, g.i); if (near <= 6 || S.goal.k === 'hold') { if (can('guard') && S.groups.some(o => o !== g && o.s === g.s && active(o) && D(S, o.i, g.i) === 1)) return { k: 'guard' }; if (can('brace') && !(foe && F && F.beast)) return { k: 'brace' }; if (can('guard')) return { k: 'guard' }; } return null; }

  function spell(S, g, opts) { if (S.spells <= 0) return null; const f = opts.find(o => o.k === 'fire'); if (f) { let b = null; for (const c of f.cells) { let v = 0; for (const j of [c, ...nbs(S, c)]) { const o = at(S, j); if (!o || o.hid) continue; const n = o.big ? 4 : o.men.length; v += (o.s === g.s ? -1.6 : 1) * n * (j === c ? .6 : .25); } if (v > 2.6 && (!b || v > b.v)) b = { v, c }; } if (b) return { k: 'fire', t: b.c }; } return null; }

  function pickHex(S, g, W, mood, bow) { const R = reach(S, g), G = S.G, cur = g.i; let best = cur, bv = -1e9; const A = g.s === 0 ? aim(S, g) : null, near0 = nearestFoe(S, g, cur), eng = near0 === 1; S.moving = g;
    const friends = S.groups.filter(o => o !== g && o.s === g.s && steady(o) && !o.hid), foes = seen(S, g).filter(e => !e.broke), bodies = g.s === 0 ? S.bodies.filter(b => !b.m.cap) : [];
    const hold = mood === 'hold' && !S.alarm && near0 > 5, away = foes.length && foes.every(e => e.s === 1 && (e.mood === 'hold' || has(e, 'archer').length * 2 > e.men.length)); if (hold) { S.moving = null; return cur; }
    const walk = field(S, g, foes.map(e => e.i)), toAim = A ? field(S, g, [A.i]) : null, brutes = has(g, 'brute').length; const edge = i => G[i].h > 0 && nbs(S, i).some(k => ridge(S, i, k) && height(G[k]) < height(G[i])), gate = i => G[i].h > 0 && nbs(S, i).some(k => G[k].h < G[i].h && !G[k].full && !ridge(S, i, k));   /* a ridge edge to shoot from, a slope top to hold */
    const calm = g.s === 0 && !A && !away && S.turn < 5; const range = P.range;
    for (const k in R) { const i = +k; if (i !== cur && !canStop(S, g, i)) continue; const r = R[k], c = G[i]; let v = 0; const b = blow(S, g, i, W), d = nearestFoe(S, g, i);
      if (b) v += Math.max(-.2, b.v) * 1.5; v -= r.blows * (g.s ? .8 : 1.3) * Math.min(3, g.men.length * .4); v += (bow ? Math.min(3, height(c)) : Math.min(1, height(c))) * .25; if (S.fires[i]) v -= 4; if (c.water) v -= .4; if (bow && edge(i)) v += .5; if (!bow && mood !== 'rush' && gate(i)) v += .35;
      if (brutes && !g.acts.shove) { const was = g.i; g.i = i; for (const B of foes) if (!B.big && touch(S, i, B.i)) { const T = shoveTo(S, g, B).k; if (T === 'drop' || T === 'pit' || T === 'fire' || T === 'water') { v += .9 * shoveOdds(S, g, B); break; } } g.i = was; }
      const dn = danger(S, g, i); v -= dn * W.danger * (b ? .6 : g.s ? .5 : 1);
      if (bow) { if (d === 1) v -= 2.2; else if (d <= range) v += .6; else v -= (d - range) * (g.s === 0 && calm ? .2 : .5); if (friends.some(o => D(S, o.i, i) <= 1)) v += .3; v += cover(S, i, cur) * .15; }
      else if (mood === 'rush') { if (!b) v -= Math.min(30, walk[i]) * .6; } else if (mood === 'line') { if (!b) v -= Math.min(30, walk[i]) * .45; v += friends.filter(o => D(S, o.i, i) === 1).length * .3; if (!b && d <= 3 && S.turn < 6) v -= .4; }
      else if (mood === 'hold') { if (!b) v -= Math.min(30, walk[i]) * .3; v -= D(S, i, g.post == null ? cur : g.post) * .22; v += c.cover * .3; }
      else if (mood === 'circle') { if (b) { v += b.f.flank ? 1.2 : 0; const pals = friends.filter(o => D(S, o.i, S.groups[b.t].i) <= 4).length; if (!pals && friends.length && S.turn < 6) v -= 1.6; } else { v -= Math.abs(d - (S.turn > 5 ? 1 : 3)) * .5; const side = foes[0] ? Math.abs(c.c - G[foes[0].i].c) : 0; v += Math.min(3, side) * .15; } }
      else { /* the sergeant: keep the line together, let them come onto braced men, take a good blow when it is there */
        v += Math.min(2, friends.filter(o => D(S, o.i, i) === 1).length) * .35 + c.cover * .22; if (!b && !A) v -= calm ? (d > 5 ? (d - 5) * .22 : 0) : Math.min(30, walk[i]) * .4; for (const x of bodies) { const dd = D(S, i, x.i); if (dd <= 1) v += 1.7 - x.t * .25; } if (g.nv < 26 && eng && d > 2) v += 1; }
      if (A) { v -= Math.min(toAim[i], 30) * A.w * (1 + Math.max(0, S.turn - 2) * .3);   /* the longer it takes, the less he waits on a safe wall */ if (A.must && b) v -= 1; } if (S.goal.k === 'hold' && g.s === 0) { const wr = S.H - 5; v -= Math.max(0, wr - c.r) * 1.2 + Math.abs(c.r - wr) * .2; if (S.gaps && S.gaps.includes(i)) v += .7; }
      if (g.s === 1 && g.s && S.cart && !S.cart.lost && !S.cart.out) { const dc = D(S, i, S.cart.i); if (dc === 1) v += .8; else v -= dc * .12; }
      for (const o of S.groups) if (o.s === 0 && o.carry && g.s === 1) v -= D(S, i, o.i) * .3; v -= r.c * .02; if (i === cur) v += .15; if (v > bv + 1e-9) { bv = v; best = i; } }
    S.moving = null; return best; }

  /* ---- the great beast: bites, and every few turns winds up a blow you can see coming */
  function great(S, g) { const m = g.men[0]; g.tired = false; if (g.tele) { const T = g.tele; g.tele = null; ev(S, 'slam', { g: g.n, cells: T }); let any = 0; for (const i of T) { const o = at(S, i); if (!o || o.s === g.s) continue; any++; const h = o.men.map(() => rnd(S) < .5 / (o.ward ? 2 : 1) ? { a: m, d: rnd(S) < .3 ? 2 : 1 } : null).filter(Boolean), e = ev(S, 'hurt', { g: o.n, why: 'slam' }); e.hits = land(S, g, o, h, 'slam').hits; if (active(o)) shake(S, o, 12); } say(S, any ? 'The great blow lands!' : 'It strikes empty ground!', { i: g.i, c: any ? 'bad' : 'good' }); g.tired = true; g.cd = 2; return; }
    if (m.hp <= m.mx * .2 && S.turn > 2 && E.rnd && (g.flees == null ? (g.flees = rnd(S) < .4) : g.flees)) { say(S, 'It is trying to get away!', { i: g.i, c: 'good' }); E.runAway(S, g); return; }
    const near0 = Math.min(99, ...seen(S, g).map(o => D(S, o.i, g.i))); if (near0 > 6 && S.turn < 4 && m.hp === m.mx) { return; }
    const b = pickHex(S, g, { hit: 1, back: .3, danger: 0 }, 'rush', false); if (b !== g.i) { const R = reach(S, g); act(S, g, 'move', b); void R; } if (!active(g)) return; const bl = blow(S, g, g.i, { hit: 1, back: .2 }); if (bl) act(S, g, 'attack', bl.t); if (!active(g) || S.end) return;
    g.cd = (g.cd || 1) - 1; if (g.cd <= 0) { const L = seen(S, g).filter(o => D(S, o.i, g.i) <= 2 && !o.broke); let best = null, bv = 0; for (const o of L) { const cells = [o.i, ...nbs(S, o.i).filter(j => j !== g.i && D(S, j, g.i) <= 2)].slice(0, 5); const v = cells.reduce((s, i) => { const x = at(S, i); return s + (x && x.s !== g.s ? x.men.length : 0); }, 0); if (v > bv) { bv = v; best = cells; } } if (best) { g.tele = best; face(S, g, best[0]); ev(S, 'tele', { g: g.n, cells: best }); say(S, 'It rears up! Get clear!', { i: g.i, c: 'bad' }); } } }

  function foeTurn(S) { if (S.turn > 1 && S.stats.down[0] + S.stats.down[1] > 0) S.alarm = true; const L = S.groups.filter(g => g.s === 1 && active(g)); for (const g of L) if (g.post == null) g.post = g.i;
    /* those lying in wait spring when someone comes near, or when the fight has begun */
    for (const g of L) if (g.hid) { const d = Math.min(...S.groups.filter(o => o.s === 0 && active(o)).map(o => D(S, o.i, g.i)), S.cart && !S.cart.lost ? D(S, S.cart.i, g.i) : 99); if (d <= 4 || S.turn >= 3) { E.reveal(S, g, 'spring'); say(S, 'Ambush!', { i: g.i, c: 'bad' }); g.hidStrike = 1; } }
    L.sort((a, b) => nearestFoe(S, a, a.i) - nearestFoe(S, b, b.i)); for (const g of L) { if (S.end) return; if (g.big) { if (active(g)) great(S, g); E.checkEnd(S); continue; } if (g.hid || g.broke) continue; for (let n = 0; n < 6; n++) { const a = next(S, g); if (!a) break; if (a.k === 'cart') { E.hitCart(S, g); continue; } if (!act(S, g, a.k, a.t)) break; if (S.end) return; } E.checkEnd(S); } intents(S); }
  /* a sign over each enemy group of what it means to do next */
  function intents(S) { for (const g of S.groups) { if (g.s !== 1 || !active(g)) continue; const d = nearestFoe(S, g, g.i), arch = has(g, 'archer').length * 2 > g.men.length; g.intent = g.broke ? 'run' : g.big ? (g.tele ? 'big' : g.tired ? 'tired' : d <= 6 ? 'charge' : 'hold') : arch ? 'shoot' : g.mood === 'hold' && !S.alarm && d > 5 ? 'hold' : g.mood === 'circle' && d > 2 ? 'circle' : 'charge'; } }

  /* ---- the sergeant: the same orders a player could give */
  function plan(S) { if (S.end) return null; if (S.phase === 'deploy') return E.deployTok(E.suggest(S)); const L = S.groups.filter(g => g.s === 0 && steady(g)); const near = g => nearestFoe(S, g, g.i) - (has(g, 'archer').length * 2 > g.men.length ? 5 : 0); L.sort((a, b) => near(a) - near(b)); for (const g of L) { const a = next(S, g); if (a) return E.tok(g, a.k, a.t); } return 'e'; }
  function finishFight(S) { let n = 0; while (!S.end && n++ < 900) { const t = plan(S); if (t === 'e') { E.endTurn(S); continue; } const g = S.groups[E.A62.indexOf(t[1])], a = next(S, g); if (!a || !act(S, g, a.k, a.t)) { g.ap = 0; g.mvd = true; } else E.checkEnd(S); } }
  /* everyone still standing makes for our edge; it can take a few turns, and the enemy does not wait */
  function retreat(S) { for (let n = 0; n < 9 && !S.end; n++) { for (const g of S.groups.filter(x => x.s === 0 && steady(x))) { if (S.edge.includes(g.i)) { act(S, g, 'leave'); continue; } if (g.mvd) continue; const R = reach(S, g), home = field(S, g, S.edge); let b = g.i, bv = 1e9; for (const k in R) { const i = +k; if (i !== g.i && !canStop(S, g, i)) continue; const v = home[i] * 10 + R[k].blows * 5; if (v < bv) { bv = v; b = i; } } if (b !== g.i) act(S, g, 'move', b); if (steady(g) && S.edge.includes(g.i) && g.ap > 0) act(S, g, 'leave'); else if (steady(g) && g.ap > 0) act(S, g, 'brace'); } E.checkEnd(S); if (!S.end) E.endTurn(S); } if (!S.end && !S.groups.some(g => g.s === 0 && steady(g))) E.checkEnd(S); }

  const API = { foeTurn, intents, plan, next, finishFight, retreat, danger, blow };
  if (root) root.HexAI = API; if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
