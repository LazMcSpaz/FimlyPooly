// Heroes and villains v2 (Laz, 2026-12-09): what legends aim for, now that people can bend the whole world.
// Villains: seize the seat of a dying realm; declare themselves god-king where a god has answered; sell protection as a
// warlord while a cataclysm lasts. (Their cataclysm workings, and the binding of a cataclysm's beast, are in goals_workings.js.)
// Heroes: raise a league to break a theocracy or a god-king, or to drive an invading fleet off the island; lead their people
// out of the lost lands to new land; and, rarely, unite two or more sides into a new small realm in a
// world whose old realm fell, if none stands (no date gate since 2026-12-18). (Their workings against a cataclysm are in goals_workings.js.)
// The fates match them: those a cataclysm or a villain's working harmed are marked for a hero's rising (goals_legends.js reads
// the marks), those a hero harmed for a villain's; and a hero and a villain sworn against each other come to a showdown.
// Own dice. Every sentence is about something that happens now, or repeats what the log holds.
(() => {
  let hs = ((SEED * 48271 + 977) % 2147483646) + 1; const hr = () => ((hs = (hs * 16807) % 2147483647) / 2147483647); const hp = a => a.length ? a[Math.floor(hr() * a.length)] : null;
  for (let i = 0; i < 5; i++) hr();
  const legends = () => (W.legends || []).map(l => P(l.id)).filter(p => p && !p.died);
  const free = p => !!p && !p.died && !p.captive && !p.away;
  const grown = q => free(q) && age(q) >= PEOPLES[q.people].adult;
  const facs = () => EXT.facs();
  const renown = (p, n, why) => EXT.addRenown && EXT.addRenown(p, n, why || 'war');
  const dread = (p, n, why) => EXT.addDread && EXT.addDread(p, n, why || 'cruelty');
  const okPlace = pn => !!pn && !!W.places[pn] && !W.places[pn].swallowed;
  const near = (a, b, d) => !!a && !!b && EXT.placeDist(a, b) <= d;
  const party = p => [p, ...(EXT.bondOf ? EXT.bondOf(p, 'companion') : []).filter(c => free(c) && near(c.place, p.place, 1))];
  const might = p => party(p).reduce((s, m) => s + m.retainers + (m.renown || 0) + (m.dread || 0), 0);
  const fate = (ps, kind, against) => EXT.fate && EXT.fate(ps, kind, against);
  const allied = (a, b) => W.allies.some(x => x.active && ((x.a === a && x.b === b) || (x.a === b && x.b === a)));
  const isLeader = p => !!W.factions[p.faction] && W.factions[p.faction].leader === p.id;
  WRONG.hvCrownSeized = f => 'the murder of ' + nameOf(f.target) + ' and the taking of the seat at ' + f.place;
  WRONG.hvShowdown = f => 'the killing of ' + nameOf(f.winner === f.actor ? f.target : f.actor);

  // ---------------- the fates: marks for a rising, read by goals_legends.js ----------------
  let idx = 0;
  HOOKS.economy.push(() => {
    for (; idx < W.facts.length; idx++) {
      const f = W.facts[idx]; const X = W.cata;
      const maker = X && X.byVillain && P(X.byVillain) && !P(X.byVillain).died ? P(X.byVillain) : null;
      switch (f.verb) {
        case 'cataclysm': fate(alive().filter(q => grown(q) && near(q.place, f.place, 1)), 'hero', maker); break;
        case 'cataLost': if (f.fac) fate(alive().filter(q => grown(q) && (q.faction === f.fac || q.place === f.fled)), 'hero', maker); break;
        case 'workingKnown': if (f.cata && P(f.actor)) { const v = P(f.actor); const w = W.workings.find(w => w.by === v.id && !w.end); const tf = w && w.tfac;
          fate(alive().filter(q => grown(q) && (q.faction === tf || near(q.place, v.place, 2))), 'hero', v); } break;
        case 'componentGot': if (f.cata && f.target && P(f.target)) fate([P(f.target), ...kin(P(f.target))], 'hero', P(f.actor)); break;
        case 'cataCult': if (P(f.actor)) dread(P(f.actor), 4, 'zeal'); break;
        case 'warlordBand': if (P(f.actor)) dread(P(f.actor), 3, 'bandit'); break;
        case 'workingStopped': if (f.win && f.byHero && P(f.target)) fate([P(f.target), ...(EXT.bondOf ? EXT.bondOf(P(f.target), 'companion') : [])].filter(q => !q.legend), 'villain',
          P(f.actor)); break;
        case 'cataEnded': if (f.actor && P(f.actor) && X && X.cult && P(X.cult.lead)) fate([P(X.cult.lead)], 'villain', P(f.actor)); break;
        case 'hvLeague': { const t = W.factions[f.tfac]; if (t) fate([HELP.leaderOf(t), ...t.council.map(P)].filter(Boolean), 'villain', P(f.actor)); break; }
      }
    }
  });

  // ---------------- villains ----------------
  const threatenedBy = X => Object.values(W.places).filter(pl => pl.holder && !pl.swallowed && pl.holder !== X.invader && pl.holder !== X.changedFac && pl.holder !== X.theocracy &&
    (((X.edge || {})[pl.name] || 0) >= 3 || (X.kind === 'waking' && X.beastAt && near(pl.name, X.beastAt,
      1)) || (X.kind === 'fleet' && pl.coast) || (X.kind === 'plague' && (X.changed || []).some(c => near(pl.name, c, 1)))));
  W.warlords = [];
  HOOKS.economy.push(() => {
    if (W.season !== 1) return;
    const X = W.cata;
    for (const v of legends().filter(p => p.legend === 'villain' && free(p))) {
      // the seat of a dying realm
      if (!v.hvCrownY && !v.hostY && !(v.offices || []).includes('leader') && (v.dread || 0) >= 6) {
        const r = (W.realms || []).find(r => !r.ended && !r.restored && (r.blows || []).length >= 1 && W.factions[r.overlord] && !W.factions[r.overlord].gone && okPlace(r.capital)
          && W.places[r.capital].holder === r.overlord && near(v.place, r.capital, 3));
        if (r && hr() < .25) { v.hvCrownY = W.year; seizeCrown(v, r); if (v.died) continue; }
      }
      // a god-king where a god has answered
      if (X && X.kind === 'god' && !W.hvGodKing && W.year - X.y >= 2 && W.year - X.y <= 40 && (v.dread || 0) >= 5) {
        const f = W.factions[v.faction]; if (f && !f.gone && f.leader === v.id && hr() < .3) godKing(v, f, X);
      }
      // a warlord in the years of a cataclysm
      if (X && X.active && !v.hvWarlordY && W.year - X.y >= 1 && (v.dread || 0) >= 4 && hr() < .25) warlord(v, X);
    }
    // the warlords collect, and their spears hold the edge a little
    for (const wl of W.warlords.filter(wl => wl.active)) { const v = P(wl.by);
      if (!free(v) || W.year > wl.until || !W.cata || !W.cata.active) { wl.active = false; continue; }
      for (const fn of wl.payers) { const f = W.factions[fn]; if (!f || f.gone) continue; const due = Math.min(f.coin, DAY * 300); f.coin -= due; v.coin += due;
        for (const pn of f.places) if (W.cata.edge && W.cata.edge[pn]) W.cata.edge[pn] = Math.max(0, W.cata.edge[pn] - .8); }
    }
  });
  function seizeCrown(v, r) {
    const o = W.factions[r.overlord]; const cur = HELP.leaderOf(o); const pt = party(v);
    const s = (might(v) + (v.dread || 0)) * (.5 + hr()), d = ((cur ? cur.retainers : 0) + 10 + (o.size || 0) / 400) * (.5 + hr());
    for (const m of pt) m.place = r.capital;
    if (s > d) {
      if (cur && !cur.died) kill(cur, v.id);
      fact({ verb: 'hvCrownSeized', actor: v.id, target: cur ? cur.id : null, place: r.capital, size: 6, what: r.name, title: r.title, fac: o.name, men: v.retainers, harm: cur ? 6 : 0,
        wrongKind: cur ? 'death' : undefined, tags: 'seize' });
      endOffices(v); v.prevFaction = v.faction; v.faction = o.name; ALIVE = null; o.leader = v.id; o.vacant = false; v.offices.push('leader'); v.legit = .4;
      dread(v, 5, 'usurp'); for (const f of facs()) if (f !== o) L(f.name, o.name).fear = (peek(f.name, o.name).fear || 0) + 2;
      if (cur) fate([...kin(cur)].filter(q => grown(q)), 'hero', v);
    } else {
      const dies = hr() < .3; fact({ verb: 'hvCrownFailed', actor: v.id, target: cur ? cur.id : null, place: r.capital, size: 5, what: r.name, title: r.title, fac: o.name, dies });
      if (cur) L(cur.id, v.id).griev = 10; L(o.name, v.id).griev = 10; if (dies) kill(v, cur ? cur.id : null);
    }
  }
  function godKing(v, f, X) {
    W.hvGodKing = { y: W.year, by: v.id, fac: f.name }; f.godKing = v.id; dread(v, 6, 'zeal');
    const th = W.factions[X.theocracy]; const same = th === f; const pl = okPlace(f.places[0]) ? f.places[0] : v.place;
    fact({ verb: 'hvGodKing', actor: v.id, place: pl, size: 6, fac: f.name, prophet: X.by, self: X.by === v.id, at: X.at, y0: X.y, theo: same ? null : X.theocracy });
    if (!same && th && !th.gone) { f.wars.add(th.name); th.wars.add(f.name); L(th.name, f.name).griev = Math.max(peek(th.name, f.name).griev, 6); }
    for (const o of facs()) if (o !== f) { L(o.name, f.name).fear = (peek(o.name, f.name).fear || 0) + 2; L(o.name, f.name).griev = Math.max(peek(o.name, f.name).griev, 2); }
  }
  function warlord(v, X) {
    const tp = threatenedBy(X).filter(pl => pl.holder !== v.faction); const tf = [...new Set(tp.map(pl => pl.holder))].map(n => W.factions[n]).filter(f => f && !f.gone && f.leader).slice(0, 3);
    if (!tf.length) return; v.hvWarlordY = W.year;
    const payers = [], refusers = []; for (const f of tf) (hr() < Math.min(.75, Math.max(.2, .35 + (v.dread || 0) * .01 + (X.edge ? .1 : 0))) ? payers : refusers).push(f.name);
    fact({ verb: 'hvWarlord', actor: v.id, place: v.place, size: 4, what: X.name, creature: X.creature || null, kind: X.kind, payers, refusers });
    W.warlords.push({ by: v.id, payers, until: W.year + 8 + Math.floor(hr() * 6), active: payers.length > 0 });
    dread(v, 2, 'bandit');
    const rf = refusers[0] && W.factions[refusers[0]]; const pn = rf && (tp.find(pl => pl.holder === rf.name) || {}).name;
    if (pn) { const pl = W.places[pn]; const lost = Math.round((pl.size || 0) * .03); pl.size = Math.max(50, (pl.size || 0) - lost);
      L(rf.name, v.id).griev = Math.min(10, peek(rf.name, v.id).griev + 4); fact({ verb: 'hvWarlordRaid', actor: v.id, place: pn, size: 3, fac: rf.name, what: X.name, tags: 'raid' });
      dread(v, 2, 'burn'); }
  }

  // ---------------- heroes ----------------
  HOOKS.economy.push(() => {
    if (W.season !== 1) return;
    const X = W.cata;
    for (const h of legends().filter(p => p.legend === 'hero' && free(p))) {
      const Hf = W.factions[h.faction]; if (!Hf || Hf.gone) continue;
      // a league against a theocracy, a god-king, or an invading fleet
      const gk = W.hvGodKing && W.factions[W.hvGodKing.fac]; const gkOk = gk && !gk.gone && gk.godKing && P(gk.godKing) && !P(gk.godKing).died && gk.leader === gk.godKing;
      const T = X && X.active && X.kind === 'fleet' && W.factions[X.invader] && !W.factions[X.invader].gone ? W.factions[X.invader]
        : X && X.active && X.kind === 'god' && W.factions[X.theocracy] && !W.factions[X.theocracy].gone ? W.factions[X.theocracy] : gkOk ? gk : null;
      if (T && T !== Hf && !allied(Hf.name, T.name) && EXT.facDist(Hf,
        T) <= 3 && !W.coalitions.some(c => c.against === T.name && (c.active || W.year - (c.endY || 0) < 8 || (c.hv && c.hero === h.id))) && hr() < .25) league(h, Hf, T, X);
      // leading their people out of the lost lands
      if (X && !W.hvExodus && (X.lost || []).length && W.year - X.y >= 2 && W.year - X.y <= 40 && hr() < .1 && (Hf.homeless || W.facts.some(f => f.verb === 'cataLost'
        && f.fac === Hf.name))) exodus(h, Hf, X);
      // a new realm, rare: only where an old one fell and none stands now
      if (!(W.realms || []).some(r => !r.ended) && (isLeader(h) || (h.offices || []).includes('council') || (HELP.leaderOf(Hf) && kin(HELP.leaderOf(Hf)).some(k => k.id === h.id)))
        && Hf.places.length && (h.renown || 0) >= 7 && !(W.realms || []).some(r => r.restored) && (W.realms || []).some(r => r.ended) && hr() < .025) restoreRealm(h, Hf);
    }
  });
  function league(h, Hf, T, X) {
    const others = facs().filter(o => o !== T && o !== Hf && !o.boundTo && !allied(o.name, T.name) && EXT.facDist(o, T) <= 2 && peek(o.name, T.name).fear + peek(o.name, T.name).griev >= 2);
    if (!others.length) return;
    const join = [Hf, ...others.slice(0, 3)]; const kind = X && T.name === X.invader ? 'fleet' : X && T.name === X.theocracy ? 'theocracy' : 'godking';
    const c = { id: W.coalitions.length, against: T.name, members: join.map(o => o.name), y: W.year, active: true, why: 'a league raised by ' + full(h), hv: true, hero: h.id };
    W.coalitions.push(c); W.warY = W.warY || {};
    for (let i = 0; i < join.length; i++) { for (let j = i + 1; j < join.length;
      j++) W.allies.push({ a: join[i].name, b: join[j].name, kind: 'coalition', active: true, since: W.year, against: T.name, coalition: c.id }); join[i].wars.add(T.name);
      T.wars.add(join[i].name); W.warY[[join[i].name, T.name].sort().join('|')] = W.year; }
    const lead = T.leader && HELP.leaderOf(T);
    fact({ verb: 'hvLeague', actor: h.id, place: h.place, size: 6, fac: Hf.name, tfac: T.name, members: c.members, kind, what: X ? X.name : null, ruler: lead ? lead.id : null });
    renown(h, 3, 'war');
  }
  function exodus(h, Hf, X) {
    const land = Object.values(W.places).filter(pl => !pl.holder && !pl.swallowed && (pl.land0 || pl.land || 0) >= .5 && ((W.zone.creepAt || {})[pl.name] || 0) < 5 && !((X.edge
      || {})[pl.name] >= 3) && near(pl.name, h.place, 3)).sort((a, b) => EXT.placeDist(a.name, h.place) - EXT.placeDist(b.name, h.place))[0];
    const from = (W.facts.filter(f => f.verb === 'cataLost' && f.fac === Hf.name).pop() || {}).place || X.lost[X.lost.length - 1];
    const comps = party(h).slice(1);
    if (land) {
      const n = Math.max(150, Math.min(Math.round((Hf.size || 0) * .25), 400 + Math.round((h.renown || 0) * 20)));
      W.hvExodus = { y: W.year, by: h.id, to: land.name };
      if (land.holder && land.holder !== Hf.name) (land.held = land.held || []).push({ fac: land.holder, until: W.year, how: 'granted' }); land.holder = Hf.name; land.people = Hf.people;
        land.size = n; land.lord = h.id; land.changedY = W.year; Hf.places.push(land.name); Hf.homeless = false;
      for (const pl of Hf.places) if (pl !== land.name && W.places[pl]) W.places[pl].size = Math.max(50, (W.places[pl].size || 0) - Math.round(n / Math.max(1, Hf.places.length - 1)));
      for (const m of [h, ...comps]) { m.place = land.name; m.home = land.name; } ALIVE = null;
      fact({ verb: 'hvExodus', actor: h.id, place: land.name, size: 6, fac: Hf.name, from, count: n, what: X.name, companions: comps.map(c => full(c)) });
      renown(h, 6, 'rescue');
    } else if (hr() < .4 && W.year - X.y >= 5) {
      const port = Object.values(W.places).filter(pl => !pl.swallowed && pl.coast && pl.holder).sort((a, b) => EXT.placeDist(a.name, h.place) - EXT.placeDist(b.name, h.place))[0]; if (!port) return;
      const n = Math.max(100, Math.round((Hf.size || 0) * .15)); W.hvExodus = { y: W.year, by: h.id, sea: true };
      Hf.size = Math.max(0, (Hf.size || 0) - n);
        for (const pn of Hf.places) if (W.places[pn]) W.places[pn].size = Math.max(50, (W.places[pn].size || 0) - Math.round(n / Math.max(1, Hf.places.length)));
      fact({ verb: 'hvExodusSea', actor: h.id, place: port.name, size: 6, fac: Hf.name, from, count: n, what: X.name, companions: comps.map(c => full(c)) });
      if (isLeader(h)) endOffices(h); for (const m of [h, ...comps]) { if (m !== h && isLeader(m)) endOffices(m); m.away = true; m.place = port.name; } ALIVE = null;
    }
  }
  function restoreRealm(h, Hf) {
    const ended = W.realms.filter(r => r.ended && !r.restored); const old = ended.find(r => r.overlord === Hf.name) || ended.sort((a, b) => b.ended - a.ended)[0]; if (!old) return;
    const cands = facs().filter(o => o !== Hf && o.places.length && !o.host && !o.godKing && o.leader && EXT.facDist(o,
      Hf) <= 2 && !o.wars.has(Hf.name) && !Hf.wars.has(o.name) && peek(o.name, Hf.name).griev < 2 && !(W.realms || []).some(r => !r.ended && r.overlord === o.name));
    const yes = cands.filter(() => hr() < .35 + (h.renown || 0) * .015).slice(0, 3); if (!yes.length) return;
    const base = old.name.replace(/^the /, ''); const name = ['the New ' + base, 'the Second ' + base].find(n => !W.realms.some(r => r.name === n)) || 'the New ' + base + ' of ' + W.year;
    const capital = Hf.places.slice().sort((a, b) => (W.places[b].size || 0) - (W.places[a].size || 0))[0];
    const r = { name, form: old.form, title: old.title, how: 'restored', overlord: Hf.name, capital, y: W.year, since: W.year, founder: full(h), rival: null, lastLeader: h.id, blows: [],
      restored: true, from: old.name, shield: W.year + 30 };
    W.realms.push(r);
    for (const o of yes) { W.tribute.push({ from: o.name, to: Hf.name, share: .05, since: W.year, active: true, kind: 'fealty' });
      L(o.name, Hf.name).trust = Math.max(peek(o.name, Hf.name).trust || 0, 3); }
    fact({ verb: 'hvRealmRestored', actor: h.id, place: capital, size: 7, fac: Hf.name, what: name, old: old.name, oldY: old.ended, title: old.title, members: yes.map(o => o.name) });
    renown(h, 8, 'war');
  }

  // ---------------- the showdown: a hero and a villain sworn against each other meet at last ----------------
  W.hvShow = {};
  HOOKS.economy.push(() => {
    if (W.season !== 3) return;
    for (const h of legends().filter(p => p.legend === 'hero' && free(p))) {
      for (const v of (EXT.bondOf ? EXT.bondOf(h, 'rival') : []).filter(v => v.legend === 'villain' && free(v))) {
        const key = [h.id, v.id].join('|'); if (W.hvShow[key] || W.year - Math.max(h.legendY || 0, v.legendY || 0) < 2 || hr() > .2) continue;
        const place = okPlace(v.place) ? v.place : okPlace(h.place) ? h.place : null; if (!place) continue;
        W.hvShow[key] = W.year; h.clashY = v.clashY = W.year;
        const ph = party(h), pv = party(v); for (const m of ph.concat(pv)) m.place = place;
        const sh = might(h) * (.5 + hr()), sv = might(v) * (.5 + hr()); const win = sh >= sv ? h : v, lose = win === h ? v : h;
        const dead = hr() < .55; const fled = !dead && lose === v;
        const why = W.cata && W.cata.byVillain === v.id ? 'cata' : (W.workings || []).some(w => w.by === v.id && w.side === 'villain' && w.known) ? 'working' : W.hvGodKing
          && W.hvGodKing.by === v.id ? 'godking' : W.facts.some(f => f.verb === 'hvCrownSeized' && f.actor === v.id && f.target) ? 'crown' : null;
        const fallen = [...ph.slice(1), ...pv.slice(1)].filter(() => hr() < .15).slice(0, 2);
        fact({ verb: 'hvShowdown', actor: h.id, target: v.id, winner: win.id, place, size: 7, dead, fled, cause: why, what: W.cata ? W.cata.name : null, party: ph.slice(1).map(m => full(m)),
          vparty: pv.slice(1).map(m => full(m)), fallen: fallen.map(m => full(m)), tags: dead ? 'killOpen' : 'attackOpen', harm: dead ? 6 : 0, wrongKind: dead ? 'death' : undefined });
        for (const m of fallen) kill(m, ph.includes(m) ? v.id : h.id);
        if (win === h) renown(h, dead ? 10 : 6, 'duel'); else dread(v, dead ? 8 : 4, 'kill');
        if (dead) kill(lose, win.id); else L(lose.id, win.id).griev = 10;
        if (h.died || v.died) break;
      }
    }
  });
})();
