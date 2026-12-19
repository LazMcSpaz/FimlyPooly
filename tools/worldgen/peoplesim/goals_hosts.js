const rnd = HELP.dice(10093, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// Hosts, map changes and coalitions (epic tier, step 4).
// A feared villain legend can raise a host: followers drawn out of several sides, who become a new faction with no land
// and set out to take some. A hero legend can lead people onto empty land (a place turned back from the zone, or left
// empty when a people scattered) and found a new realm there. When one power grows too strong (a host, a bound realm, a
// side holding too many towns), the others band together against it and march on its towns until it is cut back.
(() => {
  const legends = () => (W.legends || []).map(l => P(l.id)).filter(p => p && !p.died);
  let hostN = 0;
  function newFaction(name, leader, size, followers, place, opts) {
    for (const m of [leader, ...followers]) endOffices(m); /* before the faction exists, so its new seat isn't cleared */
    const f = { name, people: (opts && opts.people) || leader.people, gov: 'sole', places: [], tax: 8, food: 3, grain: size * 14, coin: DAY * 3000, goals: [], leader: leader.id, council: [],
      size, wars: new Set(), withheld: {}, host: true, foundedY: W.year };
    W.factions[f.name] = f;
    for (const m of [leader, ...followers]) { m.prevFaction = m.faction; m.faction = f.name; m.exiledFrom = null; m.outlaw = false; }
    leader.offices.push('leader'); f.council = followers.slice(0, 3).map(m => m.id); ALIVE = null;
    if (place) { const pl = W.places[place]; if (pl.holder && pl.holder !== f.name) (pl.held = pl.held || []).push({ fac: pl.holder, until: W.year, how: 'taken' }); pl.holder = f.name;
      pl.people = f.people; pl.size = size; pl.lord = leader.id; pl.changedY = W.year; f.places.push(place); for (const m of [leader, ...followers]) m.place = place; }
    for (const o of EXT.facs()) if (o !== f) { L(o.name, f.name).trust = 1; L(f.name, o.name).trust = 1; }
    return f;
  }
  // draw people out of the sides near the legend
  function draw(p, n) { let got = 0; const near = EXT.facs().filter(f => !f.host && f.places.some(pn => EXT.placeDist(pn, p.place) <= 1)).sort((x, y) => y.size - x.size);
    for (const f of near) { const take = Math.min(Math.round(f.size * .08), n - got); if (take <= 0) continue; f.size -= take; got += take;
    if (W.places[f.places[0]]) W.places[f.places[0]].size = Math.max(0, W.places[f.places[0]].size - take); } return got; }

  HOOKS.economy.push(() => {
    if (W.season !== 1) return;
    for (const p of legends()) {
      if (p.captive || p.offices.includes('leader') || p.hostY) continue;
      const comps = EXT.bondOf ? EXT.bondOf(p, 'companion').filter(c => !c.captive && !c.offices.includes('leader')) : [];
      // a villain raises a host
      if (p.legend === 'villain' && (p.dread || 0) >= 7 && W.year - (p.legendY || W.year) >= 2 && rnd() < .2) {
        const n = draw(p, 300 + Math.round((p.dread || 0) * 40)); if (n < 150) continue;
        p.hostY = W.year; hostN++; const from = p.faction;
        fact({ verb: 'hostRaised', actor: p.id, fac: 'the Host of ' + p.name, place: p.place, size: 6, count: n, from, companions: comps.map(c => full(c)) });
        const f = newFaction(W.factions['the Host of ' + p.name] ? 'the Host of ' + full(p) : 'the Host of ' + p.name, p, n, comps);
        for (const o of EXT.facs()) if (o !== f) { L(o.name, f.name).fear += 3; L(o.name, f.name).griev = Math.max(peek(o.name, f.name).griev, 3); }
        continue;
      }
      // a hero leads people onto empty land and founds a realm
      const empty = Object.values(W.places).filter(pl => !pl.holder && !pl.swallowed && (pl.land0 || pl.land) >= .65 && (W.zone.creepAt[pl.name] || 0) < 5 && EXT.placeDist(pl.name,
        p.place) <= 2 && W.year - (pl.changedY || -99) >= 1);
      if (p.legend === 'hero' && empty.length && (p.renown || 0) >= 6 && rnd() < .2) {
        const pl = empty[0]; const n = draw(p, 600 + Math.round((p.renown || 0) * 30)); if (n < 200) continue;
        p.hostY = W.year; const from = p.faction; const rname = W.factions['the Free Folk of ' + pl.name] ? 'the Folk of ' + p.name + ' at ' + pl.name : 'the Free Folk of ' + pl.name;
        fact({ verb: 'realmFounded', actor: p.id, fac: rname, place: pl.name, size: 6, count: n, from, companions: comps.map(c => full(c)) });
        const f = newFaction(rname, p, n, comps, pl.name, { people: (W.factions[from] || {}).people }); f.host = false; f.tax = 5;
      }
    }
  });

  // ---- coalitions against a power grown too strong
  W.coalitions = [];
  // members don't make a separate peace with the target in a coalition's first four years
  const locked = (a, t) => W.coalitions.some(c => c.active && W.year - c.y < 4 && c.against === t && c.members.includes(a));
  for (const r of R.filter(r => r.goal === 'peace')) { const ok0 = r.ok;
    r.ok = (a, g) => !(a.name && (locked(a.name, g.target) || (W.factions[g.target] && locked(g.target, a.name)))) && (!ok0 || ok0(a, g)); }
  const allied = (a, b) => W.allies.some(x => x.active && ((x.a === a && x.b === b) || (x.a === b && x.b === a)));
  function threatOf(f, all) {
    if (f.host && HELP.leaderOf(f) && HELP.leaderOf(f).legend === 'villain') return 'the host of a feared villain';
    if (f.boundTo) return 'a realm ruled through a binding';
    const others = all.filter(o => o !== f).map(o => strength(o)).sort((x, y) => y - x);
    if (f.places.length >= 4 && strength(f) > (others[0] || 0) * 1.3) return 'which held ' + f.places.length + ' towns';
    // a side that keeps taking its neighbours' towns frightens everyone, even if it never holds many at once
    const grabs = W.facts.slice(-900).filter(x => x.verb === 'placeTaken' && x.fac === f.name && W.year - x.y <= 25 && x.retakeY == null);
    const victims = new Set(grabs.map(x => x.harmFaction));
    if (grabs.length >= 3 && victims.size >= 2) return 'after it had taken ' + grabs.length + ' towns by force in ' + (W.year - grabs[0].y + 1) + ' years';
    return null;
  }
  HOOKS.economy.push(() => {
    if (W.season !== 1) return;
    const all = EXT.facs();
    for (const t of all) {
      if (W.coalitions.some(c => c.against === t.name && (c.active || W.year - (c.endY || 0) < 15))) continue;
      const why = threatOf(t, all); if (!why) continue;
      const join = all.filter(o => o !== t && !allied(o.name, t.name) && !o.boundTo && (peek(o.name, t.name).fear + peek(o.name, t.name).griev >= 3 || t.host) && EXT.facDist(o, t) <= 2 && rnd() < .7);
      if (join.length < 2) continue;
      const c = { id: W.coalitions.length, against: t.name, members: join.map(o => o.name), y: W.year, active: true, why };
      W.coalitions.push(c);
      for (let i = 0; i < join.length; i++) { for (let j = i + 1; j < join.length;
        j++) W.allies.push({ a: join[i].name, b: join[j].name, kind: 'coalition', active: true, since: W.year, against: t.name, coalition: c.id }); join[i].wars.add(t.name);
        t.wars.add(join[i].name); }
      W.warY = W.warY || {}; for (const o of join) W.warY[[o.name, t.name].sort().join('|')] = W.year;
      const heroes = legends().filter(h => h.legend === 'hero' && c.members.includes(h.faction));
      fact({ verb: 'coalitionFormed', fac: join[0].name, tfac: t.name, place: null, size: 6, members: c.members, reason: why, hero: heroes[0] ? full(heroes[0]) : null });
    }
    // each coalition marches once a year; it ends when the threat is cut back, gone, or after twelve years
    for (const c of W.coalitions.filter(c => c.active)) {
      const t = W.factions[c.against]; const mem = c.members.map(n => W.factions[n]).filter(f => f && !f.gone && t && f.wars.has(t.name));
      const done = !t || t.gone || mem.length < 2 || W.year - c.y > 12 || (!c.hv && !threatOf(t, EXT.facs()) && t.places.length <= 2); /* a hero's league (c.hv) fights on until the foe is gone */
      if (done) { c.active = false; c.endY = W.year; for (const x of W.allies) if (x.coalition === c.id) x.active = false;
        fact({ verb: 'coalitionEnded', tfac: c.against, place: null, size: 4, members: c.members, how: !t || t.gone ? 'gone' : W.year - c.y > 12 ? 'tired' : 'cut back' }); continue; }
      const lead = mem.sort((x, y) => strength(y) - strength(x))[0];
      if (t.places.length) {
        const pl = t.places.map(n => W.places[n]).filter(pl => pl.holder === t.name && mem.some(m => EXT.reachMult(m, pl.name) > 0)).sort((x, y) => x.walls - y.walls)[0]; if (!pl) continue;
        const hero = legends().find(h => h.legend === 'hero' && c.members.includes(h.faction) && !h.captive);
        const won = siege(lead, pl, ['the coalition against ' + t.name + (hero ? ', with ' + full(hero) : '')]);
        if (won && hero && EXT.addRenown) EXT.addRenown(hero, 3, 'war');
      } else {
        // a host with no land is brought to battle
        const s = mem.reduce((x, m) => x + baseStrength(m) * .3, 0), d = baseStrength(t) + t.size * .05; const win = rnd() < s / (s + d);
        const v = HELP.leaderOf(t); const vDies = win && v && rnd() < .4;
        fact({ verb: 'hostBattle', fac: lead.name, tfac: t.name, actor: lead.leader, target: t.leader, place: v ? v.place : null, size: 6, win, members: c.members, vDies });
        if (win) { t.size = Math.round(t.size * .4); if (vDies) kill(v, lead.leader);
          // a broken host scatters: its people go home, its leader (if alive) is an outlaw again
          t.gone = true; const home = mem[0]; for (const m of members(t)) { m.offices = []; /* the host's seat and council end with it */ const back = W.factions[m.prevFaction];
            m.faction = back && !back.gone ? back.name : home.name; if (m === v && !v.died) { v.outlaw = true; } } for (const o of EXT.facs()) { o.wars.delete(t.name); } t.wars.clear();
            t.size = 0; t.coin = 0; t.goals = []; ALIVE = null;
          t.leader = null; t.council = [];
          fact({ verb: 'hostScattered', tfac: t.name, place: v ? v.place : null, size: 5, leaderAlive: !!(v && !v.died) }); }
        else for (const m of mem) m.size = Math.max(0, Math.round(m.size * .97));
      }
    }
  });
})();
