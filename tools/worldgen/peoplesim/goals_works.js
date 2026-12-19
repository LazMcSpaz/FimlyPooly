// Great works under the ground (Laz, 2026-12-09): people and factions dig and build delvings for reasons the history gives
// them: a hold half sunk into a hill when war is feared, a sealed chamber for a mage's workings, a vault, a prison pit, cisterns
// after a siege, an archive for forbidden workings, an inventor's deep forge, catacombs after a sickness, a refuge warren against
// the Overgrowth, beast pens, a syndicate's tunnels, a sunken temple for a new teaching. Later events leave them, hand them
// to someone else, seal them with the dead inside, flood them, or let the Overgrowth in. Makers and mages may set guardians
// to keep them. These become the island's ruins to delve. The crude works of the first centuries (worldmap/broad.js) carry on here.
// How many of each kind comes from the history and the sliders (magic, crime, war, faith, craft, beasts...), never a fixed number.
// Own dice, so the rest of the history comes out the same as before.
(() => {
  let ds = SEED * 48271 + 7; const dr = () => ((ds = (ds * 16807) % 2147483647) / 2147483647); const dp = a => a.length ? a[Math.floor(dr() * a.length)] : null;
  W.works = [];
  const poss = n => /s$/.test(n) ? n + "'" : n + "'s";
  const live = q => q && !q.died && !q.captive && !q.away;
  const grownUp = q => age(q) >= PEOPLES[q.people].adult;
  const facs = () => Object.values(W.factions).filter(f => !f.gone);
  const ldr = f => f && HELP.leaderOf(f);
  const recent = (verbs, yrs, place) => HELP.recent(verbs, yrs, place);
  const mgs = () => (W.guilds || []).filter(g => g.kind === 'magic' && !g.gone);
  const crime = () => (W.guilds || []).filter(g => g.kind === 'crime' && !g.gone);
  const members = g => g.members.map(P).filter(q => live(q) && grownUp(q));
  const has = (kind, place) => W.works.some(w => w.kind === kind && w.town === place && ['building', 'inUse'].includes(w.state));
  // carry on the crude works of the first centuries
  if (typeof BROAD !== 'undefined' && BROAD && BROAD.WORKS) for (const b of BROAD.WORKS) W.works.push({ ...b, layers: b.layers.slice(),
    holder: b.state === 'inUse' && W.factions[b.group] ? b.group : null, by: null, builder: b.realm || b.group });

  // ---- the kinds, each with who builds it and why (all reasons are real facts or the builder's own situation now)
  const T = {
    fortress: { k: () => K.war * Math.sqrt(K.craft), find: () => { const ps = [];
      for (const f of facs()) for (const o of facs()) if (f !== o && peek(f.name, o.name).griev >= 4 && live(ldr(f)) && f.places && f.places.length) ps.push([f, o]); const pr = dp(ps);
      if (!pr) return null; const [f, o] = pr; const pl = dp(f.places);
      return { p: ldr(f), fac: f.name, place: pl, what: `a hold half sunk into the hill above ${pl}: a tower and walls above, stores, wells and barracks cut below`, why: `fearing ${o.name}` }; } },
    sanctum: { k: () => K.magic, find: () => { const q = dp(mgs().flatMap(members)); if (!q) return null; const wf = recent(['workingFound'], 30).filter(f => f.actor === q.id).pop();
      return { p: q, place: q.place, what: `a sealed chamber cut deep under the hill near ${q.place}, ringed with wards`,
        why: wf ? `to carry on the work on ${wf.what}, out of sight of ${q.guild}` : `for workings, where no one in ${q.place} would be harmed if one went wrong`, mage: true }; } },
    vault: { k: () => K.trade, find: () => { const q = alive().filter(q => live(q) && grownUp(q) && q.coin > 0).sort((a, b) => b.coin - a.coin)[Math.floor(dr() * 4)]; if (!q) return null;
      return { p: q, place: q.place, what: `a vault cut under the hill near ${q.place}, behind doors of iron and false passages`,
        why: 'to keep their wealth beyond the reach of thieves and the tax-takers' }; } },
    pit: { k: () => K.ambition * K.secrecy, vis: 'hidden', find: () => { const f = dp(facs().filter(f => live(ldr(f)) && (ldr(f).vals.fair || 1) < 1 && f.places && f.places.length));
      if (!f) return null; const pl = f.places[0];
      return { p: ldr(f), fac: f.name, place: pl, what: `a prison pit under ${pl}, cells off a shaft with no stair`, why: `where enemies of ${f.name} could vanish` }; } },
    cistern: { k: () => K.craft, find: () => { const e = dp(recent(['famine', 'siegeFailed', 'placeTaken', 'badHarvest'],
      6).filter(f => f.place && W.places[f.place] && W.places[f.place].holder)); if (!e) return null; const f = W.factions[W.places[e.place].holder]; if (!live(ldr(f))) return null;
      return { p: ldr(f), fac: f.name, place: e.place, what: `great cisterns cut under ${e.place}, halls of pillars standing in the water`,
        why: `so ${e.place} would never thirst or starve again after ${e.verb === 'famine'
        || e.verb === 'badHarvest' ? 'the hunger' : e.verb === 'placeTaken' ? 'its taking' : 'the siege'} of ${e.y}`, cause: e.id }; } },
    archive: { k: () => K.magic * Math.sqrt(K.secrecy), find: () => { const e = dp(recent(['workingForbidden'], 20)); const g = mgs()[0];
      const q = e && live(P(e.actor)) ? P(e.actor) : g && P(g.head); if (!e || !live(q)) return null;
      return { p: q, place: q.place, what: `a sealed archive cut under the hill near ${q.place}, its shelves behind warded doors`,
        why: `to keep ${e.what}, forbidden by ${e.fac} in ${e.y}, from being lost`, cause: e.id, mage: true }; } },
    foundry: { k: () => K.craft, find: () => { const e = dp(recent(['inventWorks', 'inventBegun', 'inventTaken'], 20).filter(f => live(P(f.actor)))); if (!e) return null; const q = P(e.actor);
      return { p: q, place: q.place, what: `a deep forge dug into the hill near ${q.place}, its engines turned by water from a cut channel`,
        why: `to build the work begun in ${(recent(['inventBegun'], 40).find(f => f.actor === q.id) || e).y} at full size`, cause: e.id, maker: true }; } },
    catacomb: { k: () => K.faith * Math.sqrt(K.sickness), find: () => { const e = dp(recent(['sicknessCame'], 6).filter(f => W.places[f.place] && W.places[f.place].holder));
      if (!e) return null; const f = W.factions[W.places[e.place].holder]; if (!live(ldr(f))) return null;
      return { p: ldr(f), fac: f.name, place: e.place, what: `catacombs cut under ${e.place}, galleries of niches stacked to the roof`,
        why: `for the dead of the ${(e.what || 'sickness').replace(/^(a|an|the) /, '')} of ${e.y}`, cause: e.id }; } },
    warren: { k: () => Math.max(K.overgrowth, K.war), find: () => { const edge = EXT.zoneEdge ? EXT.zoneEdge() : []; const r = recent(['raid'], 6).filter(f => W.places[f.place]);
      const pl = dp([...edge.filter(n => W.places[n] && W.places[n].holder && !W.places[n].swallowed), ...r.map(f => f.place)]); if (!pl) return null;
      const f = W.factions[W.places[pl].holder]; if (!live(ldr(f))) return null; const raid = r.find(x => x.place === pl);
      return { p: ldr(f), fac: f.name, place: pl, what: `a refuge warren under ${pl}, tunnels, wells and store-rooms to hide in`,
        why: raid ? `after the raid of ${raid.y}` : `against ${W.zone ? W.zone.zone : 'the wild'} at its edge`, cause: raid && raid.id }; } },
    pens: { k: () => K.beasts, find: () => { const e = dp(W.facts.filter(f => (/^tameBeast/.test(f.verb) || f.verb === 'beastFed') && W.year - f.y <= 15 && live(P(f.actor))));
      if (!e) return null; const q = P(e.actor);
      return { p: q, place: q.place, what: `beast pens cut into the hill near ${q.place}, cages and a pit behind a gate of bars`,
        why: e.verb === 'beastFed' ? `to keep the beasts they had been feeding since ${e.y}` : 'to keep and breed the beasts they had learned to handle', cause: e.id }; } },
    undercroft: { k: () => K.crime, vis: 'hidden', find: () => { const g = dp(crime()); const q = g && P(g.head); if (!live(q)) return null;
      const pl = g.hq && W.places[g.hq] && !W.places[g.hq].swallowed ? g.hq : q.place; if (!W.places[pl] || W.places[pl].swallowed) return null;
      return { p: q, place: pl, what: `tunnels under ${pl}, from the cellars of ${poss(g.name)} houses out past the walls`,
        why: `so ${poss(g.name)} goods and people could come and go unseen`, guild: g.name, syn: true }; } },
    temple: { k: () => K.faith, find: () => { const e = dp(recent(['sectFounded'], 20).filter(f => live(P(f.actor)))); if (!e) return null; const q = P(e.actor);
      return { p: q, place: q.place, what: `a sunken temple cut into the rock near ${q.place}, a stair down to a hall of carved pillars`,
        why: 'for the new teaching, away from those who mocked it', cause: e.id }; } },
  };
  const BASE = .0068, RARE = { archive: 2.5, foundry: 2.5, pens: 2.5, temple: 2 }; /* chance a year per kind that can be built; about 8-12 works in 150 years on a normal island */

  const say = (w, f, t) => { w.layers.push({ y: W.year, t, fact: f.id }); return f; };
  const shortOf = w => { const n = w.what.split(/,| with | cut | where | ringed | behind | from the /)[0].trim(); return n.includes(w.town) ? n : `${n} at ${w.town}`; };
  const wfact = (w, verb, o = {}) => fact({ verb, actor: w.by || undefined, place: w.town, what: verb === 'delveBegun' ? w.what : shortOf(w), why: verb === 'delveBegun' ? w.why : undefined,
    work: w.id, fac: w.holder || undefined, size: 2, ...o });

  HOOKS.economy.push(() => {
    if (W.season !== 2) return;
    // ---- new works
    for (const [kind, d] of Object.entries(T)) { if (dr() > BASE * (RARE[kind] || 1) * d.k()) continue; const r = d.find();
      if (!r || !r.p || !r.place || !W.places[r.place] || W.places[r.place].swallowed || has(kind, r.place)) continue;
      const w = { id: 'w' + W.works.length, y: W.year, kind, crude: false, by: r.p.id, builderId: r.p.id, builder: full(r.p), people: r.p.people, town: r.place, x: W.places[r.place].x,
        ty: W.places[r.place].y, holder: r.syn ? null : r.fac || r.p.faction, syndicate: r.syn ? r.guild : null, what: r.what, why: r.why, state: 'building',
        doneAt: W.year + 2 + Math.floor(dr() * 4), layers: [], maker: !!(r.maker || r.p.craft), mage: !!(r.mage || (r.p.guild && mgs().some(g => g.name === r.p.guild))),
        guild: r.guild || null, vis: d.vis || 'public' };
      W.works.push(w); say(w, wfact(w, 'delveBegun', { cause: r.cause, size: 3, vis: w.vis }), `${w.builder} began ${w.what}, ${w.why}`); }
    // ---- works being built: finished, fallen in, or left half-done when the builder dies
    for (const w of W.works.filter(w => w.state === 'building')) { const q = P(w.by);
      if (!q || q.died) { w.state = 'left'; w.unfinished = true; say(w, wfact(w, 'delveUnfinished'), `left half-dug when ${w.builder} died`); continue; }
      if (W.year < w.doneAt) continue;
      if (dr() < .06) { w.state = 'left'; w.collapsed = true; const dead = 2 + Math.floor(dr() * 9);
        say(w, wfact(w, 'delveCollapsed', { dead, size: 3, harm: 2 }), `the diggings fell in on the workers, and ${dead} died; it was left`); continue; }
      w.state = 'inUse'; say(w, wfact(w, 'delveDone', { size: 3, vis: w.vis }), `finished by ${w.builder}`);
      // guardians: a maker builds engines, a mage binds stone; more often in worlds rich in magic and craft
      const own = w.maker || w.mage, hireable = ['vault', 'fortress', 'pit', 'archive', 'temple'].includes(w.kind) && (mgs().length || alive().some(m => m.craft && live(m) && m.place === w.town));
      if ((own || hireable) && dr() < Math.min(.9, (own ? .35 : .22) * Math.sqrt(K.magic * K.craft) * (['vault', 'sanctum', 'archive', 'foundry', 'fortress'].includes(w.kind) ? 1.5 : 1))) {
        const hm = !own && mgs().length && dr() < .5 ? mgs()[0] : null, hc = !own && !hm ? alive().find(m => m.craft && live(m) && m.place === w.town && m.id !== w.by) : null;
        const how = (own ? w.mage && (!w.maker || dr() < .5) : !!hm) ? 'bound' : 'engines';
        const who = own ? w.builder : hm ? `mages of ${hm.name}, paid by ${w.builder},` : hc ? `${full(hc)}, paid by ${w.builder},` : null; if (!who) continue; w.guardians = how;
        say(w, wfact(w, 'guardiansMade', { how: w.guardians, maker: hc ? hc.id : undefined, guild: hm ? hm.name : undefined }),
          w.guardians === 'bound' ? `${who} bound guardians of stone to keep it` : `${who} built guardian engines of bronze to keep it`); } }
    // ---- works in use: what later years do to them
    for (const w of W.works.filter(w => w.state === 'inUse' && !w.syndicate)) { const pl = W.places[w.town]; const q = P(w.by); const hf = w.holder && W.factions[w.holder];
      const end = (state, verb, t, o) => { w.state = state; say(w, wfact(w, verb, o), t); };
      if (pl && pl.swallowed) { end('swallowed', 'delveSwallowed', `${W.zone ? W.zone.zone : 'the wild'} took ${w.town}, and it took this too`); continue; }
      if (w.kind === 'sanctum' && dr() < .025 * K.magic) { const died = q && !q.died && dr() < .4; if (died) kill(q, null);
        end('sealed', 'delveWrong', `a working inside went wrong${died ? ` and killed ${w.builder}` : ''}; the doors were sealed on what it left`, { size: 3 }); w.residue = true; continue; }
      if (w.holder && recent(['sicknessCame'], 0, w.town).length && ['catacomb', 'warren', 'cistern', 'gravehall', 'refuge'].includes(w.kind) && dr() < .3) { end('sealed', 'delveSealedDead',
        `the sick of ${w.town} were carried down and the way was walled up behind them`, { size: 3 }); w.dead = true; continue; }
      if (recent(['flood'], 0, w.town).length && ['cistern', 'warren', 'undercroft', 'tidevault', 'refuge', 'pit'].includes(w.kind) && dr() < .4) { w.flooded = true;
        say(w, wfact(w, 'delveFlooded'), `the flood of ${W.year} filled the lower halls, and they were never drained`); }
      if (w.holder && (!hf || hf.gone || (pl && pl.holder !== w.holder))) { const nh = pl && pl.holder && W.factions[pl.holder] && !W.factions[pl.holder].gone ? pl.holder : null;
        if (nh && dr() < .5) { w.holder = nh; w.by = null; say(w, wfact(w, 'delveTaken', { fac: nh }), `taken over by ${nh} with ${w.town}`); }
        else end('left', 'delveLeft', `left when ${w.holder} lost ${w.town}`); continue; }
      if (w.by && (!q || q.died)) { const kid = q && q.children.map(P).find(k => live(k) && grownUp(k) && k.place === q.place);
        if (kid && dr() < .4) { w.by = kid.id; say(w, wfact(w, 'delveKept'), `kept by ${full(kid)} after ${w.builder2 || w.builder} died`); w.builder2 = full(kid); }
        else if (!w.holder || ['sanctum', 'vault', 'archive', 'foundry', 'pens', 'temple', 'pit'].includes(w.kind)) { end(w.guardians ? 'sealed' : 'left', 'delveLeft',
          `after ${w.builder2 || w.builder} died no one kept it up${w.guardians ? ', and the guardians were left to keep the door' : ''}`); } continue; }
      if (!(q && !q.died) && hf && !hf.gone && !(w.realm && (W.realms || []).some(r => r.name === w.realm && !r.ended)) && W.year - w.y > 30 && dr() < .004) end('sealed', 'delveSealed',
        `sealed by ${w.holder}, and no one went down again`); }
    // ---- empty works: a syndicate may move in (more in lawless worlds)
    for (const w of W.works.filter(w => w.syndicate && w.state === 'inUse' && !crime().some(g => g.name === w.syndicate))) { w.state = 'left';
      say(w, wfact(w, 'delveLeft'), `left when ${w.syndicate} broke up`); }
    for (const w of W.works.filter(w => w.state === 'left' && !w.syndicate)) { const g = crime().find(g => g.halls.includes(w.town) || g.hq === w.town);
      if (g && dr() < .03 * K.crime) { w.syndicate = g.name; w.state = 'inUse'; w.holder = null; w.by = null;
      say(w, wfact(w, 'delveSyndicate', { guild: g.name, vis: 'hidden' }), `${g.name} quietly moved in`); } }
  });
})();
