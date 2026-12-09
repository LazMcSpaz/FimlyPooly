// Great workings and the company (epic tier, step 3).
// A villain legend sets out on a great working: years gathering rare components (each one a deed: a relic stolen, a beast's
// heart, earth from the zone, a ruler's blood, a life given), then months performing it at a site, inside a circle that must
// not break. Word gets out once the gathering is noticed; heroes and the threatened sides try to stop it, the hero with
// their sworn companions travelling as one company. Finished workings change the world; a failed one can scar the map.
// Heroes have workings of their own: a ward that holds the zone back for a century, the turning of a swallowed place,
// the unbinding of what a villain bound.
(() => {
  const C = { // components: name in the text, and how each is got
    relic: 'a relic of the old houses', beastHeart: 'the heart of a great beast', barrow: 'earth from inside ' + W.zone.zone, blood: 'the blood of a ruler', life: 'a life given up', field: 'the dead of a battlefield', blessing: 'a blessing at the grave of a hero',
  };
  const KINDS = {
    longNight: { side: 'villain', needs: ['field', 'barrow', 'life'], name: 'the Long Night', what: 'raise every grave around it for a season' },
    crownBinding: { side: 'villain', needs: ['blood', 'relic', 'life'], name: 'the Crown-Binding', what: 'rule a realm through its bound leader' },
    deathAside: { side: 'villain', needs: ['relic', 'beastHeart', 'barrow'], name: 'the Death Set Aside', what: 'seal their own death in a vessel' },
    bindLegend: { side: 'villain', needs: ['relic', 'beastHeart'], name: 'the Binding of a Beast', what: 'bind a great beast to their will', ok: () => liveBig().length > 0 },
    callWinter: { side: 'villain', needs: ['barrow', 'relic', 'blood'], name: 'the Calling of Winter', what: 'call down a year without a harvest' },
    tremor: { side: 'villain', needs: ['beastHeart', 'barrow'], name: 'the Great Tremor', what: 'break the walls of a town from afar' },
    greatWard: { side: 'hero', needs: ['relic', 'barrow', 'blessing'], name: 'the Great Ward', what: 'ward a town against ' + W.zone.zone + ' for a hundred years', ok: () => !!W.zone.rate && border().some(pn => (W.zone.creepAt[pn] || 0) >= 5) },
    turning: { side: 'hero', needs: ['relic', 'beastHeart', 'barrow', 'blessing'], name: 'the Turning', what: 'turn ' + W.zone.zone + ' back out of a swallowed place', ok: () => Object.values(W.places).some(pl => pl.swallowed && !pl.swallowedBy) },
    unbinding: { side: 'hero', needs: ['relic', 'blessing'], name: 'the Unbinding', what: 'break what was bound', ok: () => W.workings.some(w => w.done && !w.undone && (w.kind === 'crownBinding' || w.kind === 'bindLegend')) },
  };
  W.workings = [];
  WRONG.workingDone = f => f.name.replace(/^t/, 't') + ' worked by ' + nameOf(f.actor);
  const liveBig = () => (EXT.beasts ? EXT.beasts() : []).filter(b => b.tier !== 'lesser');
  const border = () => (EXT.zoneEdge ? EXT.zoneEdge() : []).filter(pn => !W.places[pn].warded);
  const legends = () => (W.legends || []).map(l => P(l.id)).filter(p => p && !p.died);
  const active = p => W.workings.find(w => w.by === p.id && !w.end);
  const party = p => [p, ...(EXT.bondOf ? EXT.bondOf(p, 'companion') : []).filter(c => !c.captive && !c.died && EXT.placeDist(c.place, p.place) <= 1)];
  const might = (p, extra) => party(p).reduce((s, m) => s + m.retainers + (m.renown || 0) + (m.dread || 0), 0) * (extra || 1);
  const renown = (p, n) => EXT.addRenown && EXT.addRenown(p, n, 'deeds');
  const dread = (p, n) => EXT.addDread && EXT.addDread(p, n, 'dark');
  const memorials = () => W.facts.filter(f => f.verb === 'legendDied' && f.kind === 'hero').map(f => f.place);

  // ---- starting a working
  HOOKS.economy.push(() => {
    if (W.season !== 2) return;
    for (const p of legends()) {
      if (p.captive || active(p) || W.year - (p.workedY || -99) < (p.legend === 'hero' ? 15 : 8) || age(p) > PEOPLES[p.people].life * .7) continue;
      const opts = Object.entries(KINDS).filter(([k, d]) => d.side === p.legend && (!d.ok || d.ok()));
      if (!opts.length || K.magic === 0 || rnd() > (p.legend === 'villain' ? .3 : .1)) continue;
      let pickK = pick(opts)[0];
      if (p.legend === 'hero' && opts.some(o => o[0] === 'unbinding')) pickK = 'unbinding';
      start(p, pickK);
    }
  });
  function start(p, kind) {
    const d = KINDS[kind]; p.workedY = W.year;
    const w = { id: W.workings.length, by: p.id, kind, side: d.side, needs: d.needs.slice(), have: [], stage: 'gather', y: W.year, known: false, site: p.place || ((W.factions[p.faction] || {}).places || [])[0] || Object.keys(W.places).find(n => !W.places[n].swallowed), tries: 0 };
    // targets chosen up front
    if (kind === 'crownBinding' || kind === 'callWinter' || kind === 'tremor') { const t = EXT.facs().filter(f => f.name !== p.faction && f.leader).sort((x, y) => peek(p.id, y.name).griev + (y.coin / 1e5) - peek(p.id, x.name).griev - (x.coin / 1e5))[0]; w.tfac = t && t.name; }
    if (kind === 'greatWard') w.site = border().sort((x, y) => (W.zone.creepAt[y] || 0) - (W.zone.creepAt[x] || 0))[0];
    if (kind === 'turning') w.site = Object.values(W.places).find(pl => pl.swallowed && !pl.swallowedBy).name;
    if (kind === 'unbinding') w.undo = W.workings.find(x => x.done && !x.undone && (x.kind === 'crownBinding' || x.kind === 'bindLegend')).id;
    if (kind === 'bindLegend') w.beast = liveBig().sort((x, y) => y.str - x.str)[0].id;
    W.workings.push(w);
    fact({ verb: 'workingBegun', actor: p.id, place: p.place, size: 3, kind, name: d.name, what: d.what, side: d.side, vis: d.side === 'hero' ? 'public' : 'hidden' });
  }

  // ---- gathering: one try a season at the next missing component
  function gather(w, p) {
    const k = w.needs.find(n => !w.have.includes(n)); if (!k) return;
    if (rnd() > .35) return; // each component takes seeking out
    w.tries++;
    let ok = false, cost = null, other = null, place = p.place;
    switch (k) {
      case 'relic': { const o = (W.objects || []).filter(o => o.kind === 'relic' && o.real && !o.lostIn && P(o.holder) !== p).sort(() => rnd() - .5)[0];
        if (!o) { ok = rnd() < .2; break; } ok = rnd() < .25; if (ok) { const old = P(o.holder); other = old ? old.id : null; o.holder = p.id; o.holderFac = p.faction; o.hidden = true; o.hiddenBy = null; w.relic = o.name; if (old && p.legend === 'villain') L(old.faction, p.id).griev = Math.min(10, peek(old.faction, p.id).griev + 3); } break; }
      case 'beastHeart': { const b = liveBig().filter(b => b.tier === 'great' && EXT.placeDist(b.ground || b.lair, p.place) <= 3)[0] || (p.greatKill || p.legendBeastKill ? { fake: true } : null); if (b && b.fake) { ok = rnd() < .3; if (ok) w.heartOf = null; break; } if (!b) { ok = false; break; }
        const pt = party(p); const win = rnd() < clamp(.2 + pt.length * .05, .1, .45); place = b.ground || b.lair; for (const m of pt) m.place = place;
        if (win) { ok = true; w.heartOf = b.name || b.kind; b.dead = W.year; b.slainBy = p.id; for (const f of EXT.facs()) { if (f.beastHarm) delete f.beastHarm[b.id]; f.goals = f.goals.filter(x => x.beast !== b.id); } }
        else if (rnd() < .3) { const v = pick(pt); cost = v.id; kill(v, 'beast'); } break; }
      case 'barrow': { const edge = border()[0] || p.place; place = edge; ok = rnd() < .3; if (!ok && rnd() < .12) { const pt = party(p); const v = pt.length > 1 ? pick(pt.slice(1)) : p; cost = v.id; kill(v, 'zone'); } break; }
      case 'blood': { const t = W.factions[w.tfac] || EXT.facs().find(f => f.name !== p.faction && f.leader); const l = t && P(t.leader); if (!l) break; other = l.id; place = l.place; ok = rnd() < .2;
        if (!ok && rnd() < .5) { L(t.name, p.id).griev = Math.min(10, peek(t.name, p.id).griev + 3); l.guarded = W.year + 3; } break; }
      case 'life': { const comp = (EXT.bondOf ? EXT.bondOf(p, 'companion') : []).filter(c => !c.died)[0]; const cap = (W.captives || []).map(P).find(c => c && !c.died && c.captive && c.captive.by === p.faction);
        const v = cap || comp; if (!v) { ok = false; break; } other = v.id; ok = true; kill(v, p.id); if (v === comp) { p.bonds = p.bonds.filter(b => b.id !== v.id); for (const k2 of kin(v)) L(k2.id, p.id).griev = 10; } break; }
      case 'field': { const sg = W.facts.filter(f => (f.verb === 'placeTaken' || f.verb === 'siegeFailed') && W.year - f.y <= 3).pop(); if (sg) { ok = true; place = sg.place; w.site = sg.place; } break; }
      case 'blessing': { const mem = memorials(); if (!mem.length) { ok = rnd() < .3; break; } place = pick(mem); ok = rnd() < .4; break; }
    }
    if (ok) { w.have.push(k); w.lastGotY = W.year; }
    // only the visible part of each step is public
    fact({ verb: ok ? 'componentGot' : 'componentMissed', actor: p.id, target: other, place, size: ok ? 3 : 2, comp: k, compName: C[k], relic: k === 'relic' ? w.relic : null, heart: k === 'beastHeart' ? w.heartOf : null, cost, costName: cost && P(cost) ? full(P(cost)) : null, selfCost: cost === p.id, side: w.side, kind: w.kind, quiet: !ok && !cost, vis: 'public' });
    if (!w.known && (w.have.length >= 2 || (p.legend === 'villain' && w.have.includes('life')))) { w.known = true; fact({ verb: 'workingKnown', actor: p.id, place: p.place, size: 4, name: KINDS[w.kind].name, what: KINDS[w.kind].what, have: w.have.map(x => C[x]), side: w.side }); }
    if (w.have.length === w.needs.length) { w.stage = 'perform'; w.site = w.site || p.place || Object.keys(W.places).find(n => !W.places[n].swallowed); w.left = 2 + Math.floor(rnd() * 3); p.place = w.site; fact({ verb: 'workingPerform', actor: p.id, place: w.site, size: 5, name: KINDS[w.kind].name, side: w.side, seasons: w.left }); }
    if (w.tries > 25 && w.stage === 'gather') { w.end = 'abandoned'; fact({ verb: 'workingAbandoned', actor: p.id, place: p.place, size: 2, name: KINDS[w.kind].name, quiet: !w.known }); }
  }

  // ---- performing: months in a circle; a chance of backlash each season; it ends in the working's effect
  function perform(w, p) {
    if (rnd() < .07) return backlash(w, p);
    w.left--; if (w.left > 0) return;
    w.stage = 'done'; w.done = W.year; w.end = 'done'; p.workedY = W.year;
    effect(w, p);
  }
  function backlash(w, p) {
    w.end = 'backlash'; const dies = rnd() < .6; const pl = W.places[w.site];
    if (W.zone.rate && pl && !pl.swallowed) { pl.warded = 0; W.zone.creepAt[w.site] = (W.zone.creepAt[w.site] || 0) + 5; W.zone.border.add(w.site); }
    else if (pl) { pl.land0 *= .6; pl.land = pl.land0; }
    fact({ verb: 'workingBacklash', actor: p.id, place: w.site, size: 6, name: KINDS[w.kind].name, dies, zone: W.zone.zone, scar: !!W.zone.rate });
    if (dies) kill(p, 'backlash');
  }
  function effect(w, p) {
    const d = KINDS[w.kind]; const site = w.site; const ext = {};
    switch (w.kind) {
      case 'longNight': {
        let dead = 0; const hit = [];
        for (const f of EXT.facs()) { const near = f.places.filter(n => EXT.placeDist(n, site) <= 1); if (!near.length || f.name === p.faction) continue; const lost = Math.round(f.size * .06); f.size -= lost; dead += lost; hit.push(f.name); L(f.name, p.id).griev = 10; const vs = alive().filter(x => near.includes(x.place) && !x.legend && !x.captive); if (vs.length && rnd() < .7) { const v = pick(vs); kill(v, p.id); ext.victim = full(v); } }
        ext.dead = dead; ext.hit = hit; dread(p, 10); break; }
      case 'crownBinding': { const t = W.factions[w.tfac]; if (!t || t.gone) break; t.boundTo = p.id; ext.tfac = t.name; ext.ruler = P(t.leader) ? full(P(t.leader)) : null; dread(p, 6); break; }
      case 'deathAside': { p.vessel = { place: site, broken: false }; dread(p, 4); break; }
      case 'bindLegend': { const b = W.beasts[w.beast]; if (!b || b.dead || b.asleep) break; b.boundBy = p.id; b.boundUntil = W.year + 6 + Math.floor(rnd() * 5); ext.beast = b.name || b.kind; dread(p, 6); break; }
      case 'callWinter': { W.forceWeather = { y: W.season >= 3 ? W.year + 1 : W.year, v: .4 }; dread(p, 8); break; }
      case 'tremor': { const t = W.factions[w.tfac]; const pn = t && t.places.slice().sort((x, y) => W.places[y].walls - W.places[x].walls)[0]; if (!pn) break; const pl = W.places[pn]; ext.place2 = pn; ext.walls = pl.walls; pl.walls = 0; const lost = Math.round(pl.size * .1); pl.size -= lost; t.size = Math.max(0, t.size - lost); L(t.name, p.id).griev = 10; dread(p, 6); break; }
      case 'greatWard': { const pl = W.places[site]; if (pl) { pl.warded = W.year + 100; W.zone.creepAt[site] = 0; } ext.dies = rnd() < .5; renown(p, 10); break; }
      case 'turning': { const pl = W.places[site]; if (pl && pl.swallowed) { pl.swallowed = false; pl.land0 = (pl.land0 || .7) * .9; pl.land = pl.land0; pl.size = 0; pl.holder = null; pl.changedY = W.year; W.zone.border.add(site); W.zone.creepAt[site] = 0; pl.warded = W.year + 30; } ext.dies = rnd() < .4; renown(p, 12); break; }
      case 'unbinding': { const u = W.workings[w.undo]; if (u) { u.undone = W.year; if (u.kind === 'crownBinding') { const t = W.factions[u.tfac]; if (t) t.boundTo = null; ext.freed = u.tfac; } if (u.kind === 'bindLegend') { const b = W.beasts[u.beast]; if (b) { b.boundBy = null; ext.freed = b.name || b.kind; } } ext.villain = P(u.by) ? full(P(u.by)) : null; } renown(p, 8); break; }
    }
    const wf = fact({ verb: 'workingDone', actor: p.id, place: site, size: 6, kind: w.kind, name: d.name, side: w.side, ...ext });
    if (w.side === 'villain') { const struck = (ext.hit || []).concat(ext.tfac ? [ext.tfac] : []).concat(w.kind === 'tremor' && w.tfac ? [w.tfac] : []).concat(w.kind === 'callWinter' ? EXT.facs().map(f => f.name).filter(n => n !== p.faction) : []);
      for (const fn of [...new Set(struck)]) { if (W.factions[fn] && W.factions[p.faction] && fn !== p.faction) addWrongDirect(fn, p.faction, w.kind === 'longNight' ? 'death' : 'harm', 6, wf.id); L(fn, p.id).griev = 10; } p.workedY = W.year; }
    if (ext.dies) kill(p, 'working');
  }

  // ---- stopping a working: heroes with their company, and the sides it threatens
  function stop(w, p) {
    if (!w.site) w.site = p.place || Object.keys(W.places).find(n => !W.places[n].swallowed);
    const pl = W.places[w.site] || null;
    // a hero legend near enough comes with their company
    const heroes = legends().filter(h => h.legend !== p.legend && !h.captive && EXT.placeDist(h.place, w.site) <= 2);
    const threatened = w.tfac ? W.factions[w.tfac] : EXT.facs().filter(f => f.name !== p.faction && f.places.some(n => EXT.placeDist(n, w.site) <= 1)).sort((x, y) => baseStrength(y) - baseStrength(x))[0];
    const tryChance = w.stage === 'perform' ? .55 : w.known ? .2 : 0; if (rnd() > tryChance) return;
    const by = heroes[0] || null; const fside = !by && threatened && threatened.leader ? threatened : null; if (!by && !fside) return;
    const s = by ? might(by) : baseStrength(fside) * .15, d = might(p, w.stage === 'perform' ? 1.3 : 1);
    const win = rnd() < s / (s + d);
    const fallen = []; const pt = by ? party(by) : [];
    for (const m of pt) { m.place = w.site; if (rnd() < (win ? .1 : .3)) fallen.push(m); }
    let villainDies = false, villainFled = false;
    if (win) { w.end = 'broken'; villainDies = rnd() < .4; villainFled = !villainDies; }
    const sq = !win && !fallen.length && w.failedStop; if (!win) w.failedStop = true; fact({ verb: 'workingStopped', quiet: sq, actor: by ? by.id : fside.leader, target: p.id, place: w.site, size: 5, fac: by ? by.faction : fside.name, name: KINDS[w.kind].name, stage: w.stage, win, fallen: fallen.map(m => full(m)), villainDies, byHero: !!by, party: pt.slice(1).map(m => full(m)) });
    for (const m of fallen) kill(m, p.id);
    if (win) { if (by) renown(by, 8); for (const m of pt.slice(1)) if (!m.died) renown(m, 3); if (villainDies) kill(p, by ? by.id : fside.leader); }
  }

  HOOKS.economy.push(() => {
    for (const w of W.workings.filter(w => !w.end)) {
      const p = P(w.by); if (!p || p.died) { w.end = 'died'; continue; } if (p.captive) continue;
      if (w.stage === 'gather') gather(w, p); else if (w.stage === 'perform') perform(w, p);
      if (!w.end && w.side === 'villain') stop(w, p);
    }
    // bound rulers pay tribute to their binder; bound beasts hunt the binder's enemies until the binding breaks
    for (const f of EXT.facs()) if (f.boundTo) { const v = P(f.boundTo); if (!v || v.died) { f.boundTo = null; fact({ verb: 'bindingEnded', place: f.places[0] || null, size: 4, tfac: f.name, why: ['the binder died'] }); continue; } if (W.season === 1) { const t = Math.round(f.coin * .1); f.coin -= t; v.coin += t; } }
    for (const b of (W.beasts || []).filter(b => b.boundBy && !b.dead && !b.asleep)) {
      const v = P(b.boundBy); if (!v || v.died || W.year >= b.boundUntil) { const turned = v && !v.died && rnd() < .5; b.boundBy = null; fact({ verb: 'beastUnbound', actor: v ? v.id : null, place: b.ground || b.lair, size: 5, beast: b.name || b.kind, turned }); if (turned) kill(v, 'beast'); continue; }
      const foes = EXT.facs().filter(f => f.name !== v.faction && peek(f.name, v.id).griev + peek(v.id, f.name).griev > 0).flatMap(f => f.places).filter(n => !W.places[n].swallowed && (!b.def.sea || W.places[n].coast));
      if (foes.length && W.season === 2) { b.lair = b.ground = pick(foes); }
    }
  });
  // a death set aside: wounds that should kill do not, until the vessel is found and broken
  const kill0 = kill;
  kill = (v, by) => { if (v && v.vessel && !v.vessel.broken && by !== 'age') { if (W.year - (v.cheatedY || -99) >= 1) { v.cheatedY = W.year; fact({ verb: 'deathCheated', target: v.id, place: v.place, size: 5 }); } return; } return kill0(v, by); };
  HOOKS.economy.push(() => {
    if (W.season !== 4) return;
    for (const v of alive().filter(p => p.vessel && !p.vessel.broken)) {
      const h = legends().filter(x => x.legend === 'hero' && !x.captive)[0]; if (!h || rnd() > .3) continue;
      const pt = party(h); for (const m of pt) m.place = v.vessel.place; const ok = rnd() < .35 + pt.length * .05;
      fact({ verb: 'vesselHunt', actor: h.id, target: v.id, place: v.vessel.place, size: ok ? 6 : 3, ok, party: pt.slice(1).map(m => full(m)), quiet: !ok && !!v.vesselTried }); v.vesselTried = true;
      if (ok) { v.vessel.broken = true; renown(h, 8); }
    }
  });
  // old age still comes for the deathless
  HOOKS.economy.push(() => { if (W.season !== 4) return; for (const v of alive().filter(p => p.vessel && !p.vessel.broken && age(p) > PEOPLES[p.people].life * 1.1)) { v.vessel.broken = true; kill0(v, 'age'); v.diedOf = 'age'; } });
})();
