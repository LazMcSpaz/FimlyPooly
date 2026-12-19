const rnd = HELP.dice(10091, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// Great workings and the company (epic tier, step 3).
// A villain legend sets out on a great working: years gathering rare components (each one a deed: a relic stolen, a beast's
// heart, earth from the zone, a ruler's blood, a life given), then months performing it at a site, inside a circle that must
// not break. Word gets out once the gathering is noticed; heroes and the threatened sides try to stop it, the hero with
// their sworn companions travelling as one company. Finished workings change the world; a failed one can scar the map.
// Heroes have workings of their own: a ward that holds the zone back for a century, the turning of a swallowed place,
// the unbinding of what a villain bound.
(() => {
  const C = { /* components: name in the text, and how each is got */
    relic: 'a relic of the old houses', beastHeart: 'the heart of a great beast', barrow: 'earth from inside ' + W.zone.zone, blood: 'the blood of a ruler', life: 'a life given up',
      field: 'the dead of a battlefield', blessing: 'a blessing at the grave of a hero',
    // heroes and villains v2: the rarer things the greatest workings need
    seal: 'the seal-stone of an old sealed place', mage: 'a mage bound to the work', lives: 'a dozen lives taken in one night', envoy: 'a ship sent over the sea and back',
      silver: 'a fortune in silver', high: 'a fire lit on the highest hill', song: 'the old stone-songs', changed: 'the blood of one of the changed',
  };
  Object.defineProperty(C, 'cataHeart', { enumerable: true, get: () => 'earth from the heart of ' + (W.cata ? W.cata.name : 'the cataclysm') });
  // heroes and villains v2: a villain great enough can bring a cataclysm about on purpose; a hero can answer one
  const KC = K.cataclysm == null ? 1 : K.cataclysm;
  const VCATA = .12; /* a villain's own chance a season to set out on a cataclysm, kept apart so more villains don't mean more cataclysms */
  const mageList = () => alive().filter(q => !q.captive && !q.away && !q.legend && !q.workBound && q.guild && (W.guilds || []).some(g => g.name === q.guild && g.kind === 'magic' && !g.gone)
    && age(q) >= PEOPLES[q.people].adult && !(q.offices || []).includes('leader'));
  const greatVillain = p => (p.dread || 0) >= 8 || !!p.hostY || (p.offices || []).includes('leader');
  const cataBusy = () => W.workings.some(w => !w.end && KINDS[w.kind].cata);
  const canCata = k => KC > 0 && !!EXT.cataPossible && EXT.cataPossible(k) && !cataBusy();
  const hills = () => Object.values(W.places).some(pl => !pl.swallowed && (pl.hab || []).some(h => h === 'hills' || h === 'high'));
  const coastOf = fn => Object.values(W.places).filter(pl => !pl.swallowed && pl.coast && pl.holder && pl.holder !== fn);
  const hillAwake = () => !!(W.cata && W.cata.active && W.cata.kind === 'waking');
  const hillName = () => { const b = cataLegend(); return b ? b.name || b.kind : 'the Hill That Walks'; };
  const cataLegend = () => (EXT.beasts ? EXT.beasts() : []).filter(b => b.def && b.def.cata && b.def.cata === (W.cata && W.cata.kind) && b.tier === 'legend' && !b.boundBy)[0];
  const answering = k => W.workings.filter(w => w.kind === k).length < 3 && !W.workings.some(w => w.kind === k && (!w.end
    || W.year - w.y < 20)); /* one try at a time, years between tries, and no more than three in a world */
  const whatOf = w => w.what || (typeof KINDS[w.kind].what === 'function' ? KINDS[w.kind].what() : KINDS[w.kind].what);
  const KINDS = {
    longNight: { side: 'villain', needs: ['field', 'barrow', 'life'], name: 'the Long Night', what: 'raise every grave around it for a season' },
    crownBinding: { side: 'villain', needs: ['blood', 'relic', 'life'], name: 'the Crown-Binding', what: 'rule a realm through its bound leader' },
    deathAside: { side: 'villain', needs: ['relic', 'beastHeart', 'barrow'], name: 'the Death Set Aside', what: 'seal their own death in a vessel' },
    bindLegend: { side: 'villain', needs: ['relic', 'beastHeart'], name: 'the Binding of a Beast', what: 'bind a great beast to their will', ok: () => liveBig().length > 0 },
    callWinter: { side: 'villain', needs: ['barrow', 'relic', 'blood'], name: 'the Calling of Winter', what: 'call down a year without a harvest' },
    tremor: { side: 'villain', needs: ['beastHeart', 'barrow'], name: 'the Great Tremor', what: 'break the walls of a town from afar' },
    greatWard: { side: 'hero', needs: ['relic', 'barrow', 'blessing'], name: 'the Great Ward', what: 'ward a town against ' + W.zone.zone + ' for a hundred years',
      ok: () => !!W.zone.rate && border().some(pn => (W.zone.creepAt[pn] || 0) >= 5) },
    turning: { side: 'hero', needs: ['relic', 'beastHeart', 'barrow', 'blessing'], name: 'the Turning', what: 'turn ' + W.zone.zone + ' back out of a swallowed place',
      ok: () => Object.values(W.places).some(pl => pl.swallowed && !pl.swallowedBy) },
    unbinding: { side: 'hero', needs: ['relic', 'blessing'], name: 'the Unbinding', what: 'break what was bound',
      ok: () => W.workings.some(w => w.done && !w.undone && (w.kind === 'crownBinding' || w.kind === 'bindLegend')) },
    // heroes and villains v2: villain workings that bring a cataclysm about on purpose (one at a time; only the greatest villains)
    openDoor: { side: 'villain', cata: 'rift', w: () => K.magic, needs: ['relic', 'seal', 'mage', 'barrow', 'life'], name: 'the Opening of the Door',
      what: 'open a door into the place magic comes from, and bring through what waits behind it', ok: p => canCata('rift') && K.magic > 0 && mageList().length > 0 && greatVillain(p),
      after: 'The door opened, and things came through it that no weapon could kill.' },
    greatRaising: { side: 'villain', cata: 'risen', w: () => Math.sqrt(K.sickness * K.faith), needs: ['field', 'seal', 'barrow', 'lives', 'life'], name: 'the Great Raising',
      what: 'raise the dead of the whole island as a host that would never tire', ok: p => canCata('risen') && K.magic > 0 && greatVillain(p),
      after: 'The dead rose across the land around it, and kept rising.' },
    wakeSleeper: { side: 'villain', cata: 'waking', w: () => K.beasts, needs: ['seal', 'silver', 'blood', 'lives'], name: 'the Waking of the Sleeper',
      what: 'wake the thing that sleeps under the hills and walk it against their enemies', ok: p => canCata('waking') && K.beasts > 0 && hills() && greatVillain(p),
      after: 'Something the size of a hill woke under the ground and began to walk, and nothing anyone threw at it left a mark.' },
    callFleet: { side: 'villain', cata: 'fleet', mundane: true, w: () => K.war * K.strangers, needs: ['envoy', 'silver', 'relic', 'blood'], name: 'the Pact with the Fleet',
      what: 'bring a war-house from over the sea down on their enemies, for a share of the spoils',
      ok: p => canCata('fleet') && K.war > 0 && K.strangers > 0 && coastOf(p.faction).length > 0 && greatVillain(p),
      after: 'A fleet of hundreds of ships came over the sea under the banners of a Qotiro war-house, as the pact had promised. They had not come to trade.' },
    greatUnbinding: { side: 'villain', cata: 'wildmagic', w: () => K.magic, needs: ['relic', 'mage', 'seal', 'barrow', 'life'], name: 'the Great Unbinding',
      what: 'break magic loose from every binding, so that it would answer to them alone', ok: p => canCata('wildmagic') && K.magic > 0 && mageList().length > 0 && greatVillain(p),
      after: 'Magic broke loose across the land around it and answered to no one. Stone ran like water and the sky turned the wrong colour.' },
    theTaking: { side: 'villain', cata: 'silence', w: () => K.magic * .8, needs: ['relic', 'mage', 'seal', 'blood', 'life'], name: 'the Taking',
      what: 'take all magic into themselves, so that no one else could ever work it', ok: p => canCata('silence') && K.magic > 0 && mageList().length > 0 && greatVillain(p),
      after: 'Magic went out of the world. Wards failed, guardians stopped where they stood, and no spell has answered since.' },
    darkening: { side: 'villain', cata: 'longdark', w: () => K.magic * .8, needs: ['relic', 'barrow', 'blood', 'lives'], name: 'the Darkening',
      what: 'darken the sky over their enemies until they starved', ok: p => canCata('longdark') && K.magic > 0 && hills() && greatVillain(p),
      after: 'The dark did not stay over their enemies. Ash and cloud hid the sun from the whole island.' },
    // heroes and villains v2: hero workings that answer a cataclysm
    sealing: { side: 'hero', answer: true, needs: ['relic', 'blessing', 'cataHeart'], name: 'the Sealing', what: () => 'seal ' + (W.cata ? W.cata.name : 'it') + ' for good',
      ok: () => !!EXT.cataSealable && EXT.cataSealable() && answering('sealing'), still: () => EXT.cataSealable() },
    layToRest: { side: 'hero', answer: true, needs: ['relic', 'blessing', 'cataHeart'], name: 'the Laying to Rest', what: () => { const b = cataLegend();
      return 'lay ' + (b ? b.name || b.kind : 'the great beast') + ' to rest'; }, ok: () => !!cataLegend() && !hillAwake() && answering('layToRest') },
    // the Hill That Walks eats stone and answers only to song: it can be called away, called down on enemies, or sung back to sleep
    callingSong: { side: 'hero', answer: true, needs: ['song', 'mage', 'high'], name: 'the Calling Song', what: () => 'call ' + hillName() + ' away from the towns',
      ok: () => hillAwake() && W.cata.until - W.year >= 4 && answering('callingSong'), still: () => hillAwake() },
    sleepSong: { side: 'hero', answer: true, needs: ['song', 'mage', 'silver', 'high', 'relic'], name: 'the Sleep-Song', what: () => 'sing ' + hillName() + ' back to sleep',
      ok: () => hillAwake() && W.cata.until - W.year >= 3 && answering('sleepSong'), still: () => hillAwake() },
    darkCalling: { side: 'villain', needs: ['song', 'mage', 'blood'], name: 'the Dark Calling', what: () => 'call ' + hillName() + ' down on their enemies',
      ok: p => hillAwake() && W.cata.until - W.year >= 4 && EXT.facs().some(f => f.name !== p.faction && f.places.length) },
    clearSky: { side: 'hero', answer: true, needs: ['relic', 'blessing', 'high'], name: 'the Clearing of the Sky', what: 'burn away the ash that hid the sun',
      ok: () => !!(W.cata && W.cata.active && W.cata.kind === 'longdark' && W.cata.until - W.year >= 3) && answering('clearSky'), still: () => W.cata.active },
    cure: { side: 'hero', answer: true, needs: ['blessing', 'changed', 'relic'], name: 'the Cure', what: () => 'end ' + (W.cata ? W.cata.name : 'the change'),
      ok: () => !!(W.cata && W.cata.active && W.cata.kind === 'plague') && answering('cure'), still: () => W.cata.active },
    kindling: { side: 'hero', answer: true, mundane: true, needs: ['relic', 'seal', 'cataHeart', 'blessing'], name: 'the Kindling', what: 'bring magic back into the world',
      ok: () => !!(W.cata && W.cata.active && W.cata.kind === 'silence') && answering('kindling'), still: () => W.cata.active },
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
      if (p.captive || p.away || active(p) || age(p) > PEOPLES[p.people].life * .7) continue;
      // heroes and villains v2: the great ones first. A villain strong enough may set out to bring a cataclysm about;
      // a hero in a world a cataclysm has struck may set out to answer it. Neither is a matter of course.
      const big = Object.entries(KINDS).filter(([k, d]) => d.side === p.legend && (d.cata || d.answer) && (d.mundane || K.magic > 0) && d.ok(p));
      if (big.length && W.year - (p.workedY || -99) >= (p.legend === 'hero' ? 4 : 8) && (p.legend !== 'hero' || W.year - (p.legendY || W.year) >= 3)
        && rnd() < (p.legend === 'hero' ? .12 : VCATA * Math.min(2, KC))) {
        const ws = big.map(([k, d]) => [k, Math.max(.05, d.w ? d.w() : 1)]); let r = rnd() * ws.reduce((s, x) => s + x[1], 0), k0 = ws[0][0];
          for (const [k, x] of ws) { if ((r -= x) < 0) { k0 = k; break; } }
        start(p, k0); continue; }
      if (W.year - (p.workedY || -99) < (p.legend === 'hero' ? 15 : 8)) continue;
      const opts = Object.entries(KINDS).filter(([k, d]) => d.side === p.legend && !d.cata && !d.answer && (!d.ok || d.ok(p)));
      if (!opts.length || K.magic === 0 || rnd() > (p.legend === 'villain' ? .3 : .1)) continue;
      let pickK = pick(opts)[0];
      if (p.legend === 'hero' && opts.some(o => o[0] === 'unbinding')) pickK = 'unbinding';
      if (opts.some(o => o[0] === 'darkCalling') && rnd() < .5) pickK = 'darkCalling';
      start(p, pickK);
    }
  });
  function start(p, kind) {
    const d = KINDS[kind]; p.workedY = W.year;
    const w = { id: W.workings.length, by: p.id, kind, side: d.side, needs: d.needs.slice(), have: [], stage: 'gather', y: W.year, known: false,
      site: (EXT.bestGround && EXT.bestGround(p)) || p.place || ((W.factions[p.faction] || {}).places || [])[0] || Object.keys(W.places).find(n => !W.places[n].swallowed), tries: 0 };
    // targets chosen up front
    if (kind === 'crownBinding' || kind === 'callWinter' || kind === 'tremor' || kind === 'darkCalling') { const t = EXT.facs().filter(f => f.name !== p.faction && f.leader).sort((x,
      y) => peek(p.id, y.name).griev + (y.coin / 1e5) - peek(p.id, x.name).griev - (x.coin / 1e5))[0]; w.tfac = t && t.name; }
    if (kind === 'greatWard') w.site = border().sort((x, y) => (W.zone.creepAt[y] || 0) - (W.zone.creepAt[x] || 0))[0];
    if (kind === 'turning') w.site = Object.values(W.places).find(pl => pl.swallowed && !pl.swallowedBy).name;
    if (kind === 'unbinding') w.undo = W.workings.find(x => x.done && !x.undone && (x.kind === 'crownBinding' || x.kind === 'bindLegend')).id;
    if (kind === 'bindLegend') { /* heroes and villains v2: the legend a cataclysm brought is the greatest prize, and needs a seal-stone too */
      const cb = cataLegend(); const b = cb && rnd() < .7 ? cb : liveBig().sort((x, y) => y.str - x.str)[0]; w.beast = b.id;
      if (b.def && b.def.cata) { w.needs.push('seal'); w.what = 'bind ' + (b.name || b.kind) + ', the great beast of ' + (W.cata ? W.cata.name : 'the cataclysm') + ', to their will'; } }
    // heroes and villains v2: the cataclysm workings pick their enemy and their ground
    if (d.cata) { const t = EXT.facs().filter(f => f.name !== p.faction && f.leader && f.places.length).sort((x, y) => peek(p.id, y.name).griev + peek(p.faction, y.name).griev - peek(p.id,
      x.name).griev - peek(p.faction, x.name).griev)[0]; w.tfac = t && t.name;
      if (d.cata === 'fleet') { const c = coastOf(p.faction).sort((x, y) => (y.holder === w.tfac) - (x.holder === w.tfac))[0]; w.landAt = c && c.name; } }
    if (d.answer) { const X = W.cata; const edge = X ? Object.keys(X.edge || {}).filter(pn => W.places[pn] && !W.places[pn].swallowed).sort((a, b) => X.edge[b] - X.edge[a]) : [];
      const b = ['layToRest', 'callingSong', 'sleepSong'].includes(kind) ? cataLegend() : null; if (b) { w.beast = b.id; if (kind === 'layToRest') w.what = 'lay ' + (b.name || b.kind) + ' to rest'; }
      if (b && X.kind === 'waking' && W.places[X.beastAt]) b.ground = X.beastAt;
      w.site = (b && W.places[b.ground] && !W.places[b.ground].swallowed ? b.ground : null) || edge[0] || (X && W.places[X.at] && !W.places[X.at].swallowed ? X.at : null) || (X
        && X.kind === 'plague' ? (X.changed || []).find(pn => W.places[pn] && !W.places[pn].swallowed) : null) || w.site; }
    W.workings.push(w);
    fact({ verb: 'workingBegun', actor: p.id, place: p.place, size: d.cata ? 4 : 3, kind, name: d.name, what: whatOf(w), side: d.side, vis: d.side === 'hero' ? 'public' : 'hidden',
      cata: d.cata || null });
  }

  // ---- gathering: one try a season at the next missing component
  function gather(w, p) {
    const k = w.needs.find(n => !w.have.includes(n)); if (!k) return;
    if (rnd() > (KINDS[w.kind].cata ? .5 : .35)) return; /* each component takes seeking out (a villain set on a cataclysm seeks harder) */
    w.tries++;
    let ok = false, cost = null, other = null, place = p.place;
    switch (k) {
      case 'relic': { const o = (W.objects || []).filter(o => o.kind === 'relic' && o.real && !o.lostIn && P(o.holder) !== p && !(p.legend === 'hero' && P(o.holder)
        && P(o.holder).faction === p.faction)).sort(() => rnd() - .5)[0];
        if (!o) { ok = rnd() < .2; break; } ok = rnd() < .25; if (ok) { const old = P(o.holder); other = old ? old.id : null; o.holder = p.id; o.holderFac = p.faction; o.hidden = true;
          o.hiddenBy = null; w.relic = o.name; if (old && p.legend === 'villain') L(old.faction, p.id).griev = Math.min(10, peek(old.faction, p.id).griev + 3); } break; }
      case 'beastHeart': { const b = liveBig().filter(b => b.tier === 'great' && EXT.placeDist(b.ground || b.lair,
        p.place) <= 3)[0] || (p.greatKill || p.legendBeastKill ? { fake: true } : null); if (b && b.fake) { ok = rnd() < .3; if (ok) w.heartOf = null; break; } if (!b) { ok = false; break; }
        const pt = party(p); const win = rnd() < clamp(.2 + pt.length * .05, .1, .45); place = b.ground || b.lair; for (const m of pt) m.place = place;
        if (win) { ok = true; w.heartOf = b.name || b.kind; b.dead = W.year; b.slainBy = p.id; for (const f of EXT.facs()) { if (f.beastHarm) delete f.beastHarm[b.id];
          f.goals = f.goals.filter(x => x.beast !== b.id); } }
        else if (rnd() < .3) { const v = pick(pt); cost = v.id; kill(v, 'beast'); } break; }
      case 'barrow': { const edge = border()[0] || p.place; place = edge; ok = rnd() < .3; if (!ok && rnd() < .12) { const pt = party(p); const v = pt.length > 1 ? pick(pt.slice(1)) : p;
        cost = v.id; kill(v, 'zone'); } break; }
      case 'blood': { const t = W.factions[w.tfac] || EXT.facs().find(f => f.name !== p.faction && f.leader);
        const l = t && HELP.leaderOf(t); if (!l) break; other = l.id; place = l.place; ok = rnd() < .2;
        if (!ok && rnd() < .5) { L(t.name, p.id).griev = Math.min(10, peek(t.name, p.id).griev + 3); l.guarded = W.year + 3; } break; }
      case 'life': { const comp = (EXT.bondOf ? EXT.bondOf(p, 'companion') : []).filter(c => !c.died)[0];
        const cap = (W.captives || []).map(P).find(c => c && !c.died && c.captive && c.captive.by === p.faction);
        const v = cap || comp; if (!v) { ok = false; break; } other = v.id; ok = true; kill(v, p.id); if (v === comp) { p.bonds = p.bonds.filter(b => b.id !== v.id);
          for (const k2 of kin(v)) L(k2.id, p.id).griev = 10; } break; }
      case 'field': { const sg = HELP.recent(['placeTaken', 'siegeFailed'], 3).pop(); if (sg) { ok = true; place = sg.place; w.site = sg.place; } break; }
      case 'blessing': { const mem = memorials(); if (!mem.length) { ok = rnd() < .3; break; } place = pick(mem); ok = rnd() < .4; break; }
      // heroes and villains v2: the rarer components
      case 'seal': { const ws = (W.works || []).filter(x => (x.state === 'sealed' || (x.state === 'left' && ['gravehall', 'sanctum', 'temple', 'offering', 'undercroft', 'tidevault', 'vault',
        'warren'].includes(x.kind))) && W.places[x.town] && !W.places[x.town].swallowed); const x = ws.length ? ws[Math.floor(rnd() * ws.length)] : null;
        if (!x) { ok = rnd() < .08; break; } place = x.town; ok = rnd() < .25; if (ok) { w.sealOf = x.what.split(/,| cut | near | under /)[0]; w.sealState = x.state;
          x.layers.push({ y: W.year, t: `its seal-stone was taken away by ${full(p)}` }); } break; }
      case 'mage': { const ms = mageList(); if (!ms.length) break; const m = ms.sort((x, y) => EXT.placeDist(x.place, p.place) - EXT.placeDist(y.place, p.place))[0]; other = m.id; place = m.place;
        ok = rnd() < (p.legend === 'hero' ? .35 : .22); if (ok) m.workBound = p.id; if (ok && p.legend === 'villain') { m.prevFaction = m.faction; m.faction = p.faction; m.place = p.place;
          ALIVE = null; for (const k2 of kin(m)) L(k2.id, p.id).griev = Math.max(peek(k2.id, p.id).griev, 5); } break; }
      case 'lives': { const t = W.factions[w.tfac] || EXT.facs().find(f => f.name !== p.faction && f.places.length);
        const pn = t && t.places.slice().sort((x, y) => EXT.placeDist(x, p.place) - EXT.placeDist(y, p.place))[0]; if (!pn) break; place = pn; ok = rnd() < .4;
        if (ok) { const pl = W.places[pn]; pl.size = Math.max(50, (pl.size || 0) - 12); t.size = Math.max(0, t.size - 12); L(t.name, p.id).griev = 10; dread(p, 3); w.livesAt = pn;
          w.livesFac = t.name; } break; }
      case 'envoy': { const c = Object.values(W.places).filter(pl => !pl.swallowed && pl.coast && pl.holder === p.faction)[0] || coastOf(null).sort((x, y) => EXT.placeDist(x.name,
        p.place) - EXT.placeDist(y.name, p.place))[0]; if (!c) break; place = c.name; ok = rnd() < .3; break; }
      case 'silver': { const need = DAY * 3000; if (p.coin >= need) { p.coin -= need; ok = true; break; } const t = W.factions[w.tfac]; ok = rnd() < .3 && !!t && t.coin > DAY * 500;
        if (ok) { const got = Math.min(t.coin, need); t.coin -= got; L(t.name, p.id).griev = Math.min(10, peek(t.name, p.id).griev + 3); other = t.leader; w.silverFrom = t.name;
        place = t.places[0] || place; } break; }
      case 'cataHeart': { const X = W.cata; if (!X) break; const pn = Object.keys(X.edge || {}).filter(n => W.places[n] && !W.places[n].swallowed)[0] || w.site; place = pn; ok = rnd() < .3;
        if (!ok && rnd() < .15) { const pt = party(p); const v = pt.length > 1 ? pick(pt.slice(1)) : p; cost = v.id; kill(v, null); } break; }
      case 'high': { const pl = Object.values(W.places).filter(pl => !pl.swallowed && (pl.hab || []).some(h => h === 'high' || h === 'hills')).sort((x, y) => EXT.placeDist(x.name,
        p.place) - EXT.placeDist(y.name, p.place))[0]; place = pl ? pl.name : p.place; ok = rnd() < .4; break; }
      case 'song': { const ws = (W.works || []).filter(x => W.places[x.town] && !W.places[x.town].swallowed).sort((x, y) => (x.y ?? 0) - (y.y ?? 0)).slice(0, 4);
        const x = ws.length ? ws[Math.floor(rnd() * ws.length)] : null; if (!x) { ok = rnd() < .15; break; } place = x.town; ok = rnd() < .3;
        if (ok) w.songAt = x.what.split(/,| cut | near | under /)[0]; break; }
      case 'changed': { const X = W.cata; const pn = X && (X.changed || []).find(n => W.places[n] && !W.places[n].swallowed); if (!pn) { ok = rnd() < .2; break; } place = pn; ok = rnd() < .4; break; }
    }
    if (ok) { w.have.push(k); w.lastGotY = W.year; }
    // only the visible part of each step is public
    fact({ verb: ok ? 'componentGot' : 'componentMissed', actor: p.id, target: other, place, size: ok ? 3 : 2, comp: k, compName: C[k], songAt: k === 'song' ? w.songAt || null : null,
      side: p.legend, relic: k === 'relic' ? w.relic : null, heart: k === 'beastHeart' ? w.heartOf : null, sealOf: k === 'seal' ? w.sealOf || null : null,
      sealState: k === 'seal' ? w.sealState || null : null, silverFrom: k === 'silver' ? w.silverFrom || null : null, cata: KINDS[w.kind].cata || null, cost,
      costName: cost && P(cost) ? full(P(cost)) : null, selfCost: cost === p.id, side: w.side, kind: w.kind, quiet: !ok && !cost, vis: 'public' });
    if (!w.known && (w.have.length >= (KINDS[w.kind].cata ? 3 : 2) || (p.legend === 'villain' && (w.have.includes('life') || w.have.includes('lives'))))) { w.known = true;
      fact({ verb: 'workingKnown', actor: p.id, place: p.place, size: KINDS[w.kind].cata ? 5 : 4, name: KINDS[w.kind].name, what: whatOf(w), have: w.have.map(x => C[x]), side: w.side,
      cata: KINDS[w.kind].cata || null }); }
    if (w.have.length === w.needs.length) { w.stage = 'perform'; w.site = w.site || p.place || Object.keys(W.places).find(n => !W.places[n].swallowed);
      w.left = KINDS[w.kind].cata ? 4 + Math.floor(rnd() * 4) : 2 + Math.floor(rnd() * 3); p.place = w.site;
      fact({ verb: 'workingPerform', actor: p.id, place: w.site, size: 5, name: KINDS[w.kind].name, side: w.side, seasons: w.left, kind: w.kind }); }
    if (w.tries > (KINDS[w.kind].cata ? 45 : 25) && w.stage === 'gather') { w.end = 'abandoned';
      fact({ verb: 'workingAbandoned', actor: p.id, place: p.place, size: 2, name: KINDS[w.kind].name, quiet: !w.known }); }
  }

  // ---- performing: months in a circle; a chance of backlash each season; it ends in the working's effect
  function perform(w, p) {
    if (rnd() < (KINDS[w.kind].cata ? .03 : .07) * (1 + Math.min(2, (EXT.strainAt ? EXT.strainAt(w.site) : 0) / 10))) return backlash(w, p);
    w.left--; if (w.left > 0) return;
    w.stage = 'done'; w.done = W.year; w.end = 'done'; p.workedY = W.year;
    effect(w, p);
  }
  function backlash(w, p) {
    if (KINDS[w.kind].mundane) { w.end = 'backlash'; fact({ verb: 'workingBacklash', actor: p.id, place: w.site, size: 5, name: KINDS[w.kind].name, kind: w.kind, pact: true }); return;
      } /* heroes and villains v2: a pact or a kindling that comes to nothing scars no land */
    w.end = 'backlash'; const dies = rnd() < .6; const pl = W.places[w.site];
    if (W.zone.rate && pl && !pl.swallowed) { pl.warded = 0; W.zone.creepAt[w.site] = (W.zone.creepAt[w.site] || 0) + 5; W.zone.border.add(w.site); }
    else if (pl) { pl.land0 *= .6; pl.land = pl.land0; }
    fact({ verb: 'workingBacklash', actor: p.id, place: w.site, size: 6, name: KINDS[w.kind].name, dies, zone: W.zone.zone, scar: !!W.zone.rate });
    if (dies) kill(p, 'backlash');
  }
  function effect(w, p) {
    const d = KINDS[w.kind]; const site = w.site; const ext = {};
    if (d.cata) return cataEffect(w, p, d);
    if (d.answer) return answerEffect(w, p, d);
    switch (w.kind) {
      case 'longNight': {
        let dead = 0; const hit = [];
        for (const f of EXT.facs()) { const near = f.places.filter(n => EXT.placeDist(n, site) <= 1); if (!near.length || f.name === p.faction) continue;
          const lost = Math.round(f.size * .06); f.size -= lost; dead += lost; hit.push(f.name); L(f.name, p.id).griev = 10;
          const vs = alive().filter(x => near.includes(x.place) && !x.legend && !x.captive); if (vs.length && rnd() < .7) { const v = pick(vs); kill(v, p.id); ext.victim = full(v); } }
        ext.dead = dead; ext.hit = hit; dread(p, 10); break; }
      case 'crownBinding': { const t = W.factions[w.tfac]; if (!t || t.gone) break; t.boundTo = p.id;
        ext.tfac = t.name; ext.ruler = HELP.leaderOf(t) ? full(HELP.leaderOf(t)) : null; dread(p, 6); break; }
      case 'deathAside': { p.vessel = { place: site, broken: false }; dread(p, 4); break; }
      case 'bindLegend': { const b = W.beasts[w.beast]; if (!b || b.dead || b.asleep) break; b.boundBy = p.id; b.boundUntil = W.year + 6 + Math.floor(rnd() * 5);
        ext.beast = b.name || b.kind; dread(p, 6); break; }
      case 'callWinter': { W.forceWeather = { y: W.season >= 3 ? W.year + 1 : W.year, v: .4 }; dread(p, 8); break; }
      case 'tremor': { const t = W.factions[w.tfac]; const pn = t && t.places.slice().sort((x, y) => W.places[y].walls - W.places[x].walls)[0]; if (!pn) break; const pl = W.places[pn];
        ext.place2 = pn; ext.walls = pl.walls; pl.walls = 0; const lost = Math.round(pl.size * .1); pl.size -= lost; t.size = Math.max(0, t.size - lost); L(t.name, p.id).griev = 10;
        dread(p, 6); break; }
      case 'darkCalling': { const X = W.cata, t = W.factions[w.tfac]; if (!hillAwake() || !t || t.gone || !t.places.length) break;
        const pn = t.places.slice().sort((a, b) => EXT.placeDist(a, X.beastAt) - EXT.placeDist(b, X.beastAt))[0]; ext.beast = hillName(); ext.from = X.beastAt; ext.place2 = pn;
        ext.tfac = t.name; EXT.hillMove(pn, 2, false); dread(p, 8); break; }
      case 'greatWard': { const pl = W.places[site]; if (pl) { pl.warded = W.year + 100; W.zone.creepAt[site] = 0; } ext.dies = rnd() < .5; renown(p, 10); break; }
      case 'turning': { const pl = W.places[site]; if (pl && pl.swallowed) { pl.swallowed = false; pl.land0 = (pl.land0 || .7) * .9; pl.land = pl.land0; pl.size = 0; pl.holder = null;
        pl.changedY = W.year; W.zone.border.add(site); W.zone.creepAt[site] = 0; pl.warded = W.year + 30; } ext.dies = rnd() < .4; renown(p, 12); break; }
      case 'unbinding': { const u = W.workings[w.undo]; if (u) { u.undone = W.year; if (u.kind === 'crownBinding') { const t = W.factions[u.tfac]; if (t) t.boundTo = null;
        ext.freed = u.tfac; } if (u.kind === 'bindLegend') { const b = W.beasts[u.beast]; if (b) { b.boundBy = null; ext.freed = b.name || b.kind;
        } } ext.villain = P(u.by) ? full(P(u.by)) : null; } renown(p, 8); break; }
    }
    const wf = fact({ verb: 'workingDone', actor: p.id, place: site, size: 6, kind: w.kind, name: d.name, side: w.side, ...ext });
    if (w.side === 'villain') { const struck = (ext.hit || []).concat(ext.tfac ? [ext.tfac] : []).concat(w.kind === 'tremor'
      && w.tfac ? [w.tfac] : []).concat(w.kind === 'callWinter' ? EXT.facs().map(f => f.name).filter(n => n !== p.faction) : []);
      for (const fn of [...new Set(struck)]) { if (W.factions[fn] && W.factions[p.faction] && fn !== p.faction) addWrongDirect(fn, p.faction, w.kind === 'longNight' ? 'death' : 'harm', 6,
        wf.id); L(fn, p.id).griev = 10; } p.workedY = W.year; }
    if (ext.dies) kill(p, 'working');
  }

  // ---- heroes and villains v2: a villain's working brings the cataclysm about; it says plainly that it was done on purpose
  function cataEffect(w, p, d) {
    const years = W.year - w.y; const at = d.cata === 'fleet' ? (w.landAt && W.places[w.landAt] && !W.places[w.landAt].swallowed
      && W.places[w.landAt].holder ? w.landAt : (coastOf(p.faction)[0] || {}).name) : w.site;
    const text = `${full(p)} finished ${d.name} at ${w.site}, which they had spent ${years} years preparing, and brought ${'{CATA}'} about on purpose, meaning to ${whatOf(w)}. ${d.after}`;
    const nm = { rift: 'the Rift', risen: 'the Rising', waking: 'the Waking', fleet: 'the Coming of the Fleet', wildmagic: 'the Unbinding', silence: 'the Silence', longdark: 'the Long Dark' }[d.cata];
    const ok = at && EXT.cataTrigger(d.cata, p, at, '', text.replace('{CATA}', nm)); /* the text already says why */
    if (!ok) { w.end = 'backlash'; w.done = null; return backlash(w, p); }
    w.cataY = W.year; W.cata.working = w.id; dread(p, 15);
    if (d.cata === 'fleet' && W.cata.invader) { L(W.cata.invader, p.faction).trust = 3; L(W.cata.invader, p.faction).griev = 0; if (W.factions[p.faction]) p.coin += DAY * 2000; }
    for (const f of EXT.facs()) if (f.name !== p.faction && f.name !== W.cata.invader && f.name !== W.cata.changedFac) L(f.name, p.id).griev = 10;
  }
  // ---- heroes and villains v2: a hero's answer to a cataclysm
  function answerEffect(w, p, d) {
    const X = W.cata; const ext = { what: X ? X.name : null }; let after = null;
    switch (w.kind) {
      case 'sealing': ext.ok = rnd() < clamp(.55 + (p.renown || 0) * .01, .5, .85); ext.dies = ext.ok && rnd() < .3; after = () => EXT.cataSeal(p, ext.ok); renown(p, ext.ok ? 15 : 4); break;
      case 'layToRest': { const b = W.beasts[w.beast]; ext.beast = b ? b.name || b.kind : null; ext.ok = !!b && !b.dead && rnd() < .7; ext.dies = ext.ok && rnd() < .25;
        if (ext.ok) { if (X && X.kind === 'waking' && X.active) { ext.sleep = true; X.until = W.year; } else { b.dead = W.year; b.slainBy = p.id; p.legendBeastKill = b.name;
        } } renown(p, ext.ok ? 12 : 3); break; }
      case 'callingSong': { ext.beast = hillName(); ext.ok = hillAwake() && rnd() < .7; if (ext.ok) { const to = EXT.hillFarPlace(); ext.from = X.beastAt; ext.to = to;
        EXT.hillMove(to, 6 + Math.floor(rnd() * 7), true); } renown(p, ext.ok ? 10 : 3); break; }
      case 'sleepSong': { ext.beast = hillName(); ext.ok = hillAwake() && rnd() < .6; ext.dies = ext.ok && rnd() < .2; if (ext.ok) { ext.sleep = true; X.until = W.year;
        } renown(p, ext.ok ? 14 : 3); break; }
      case 'clearSky': ext.ok = rnd() < .7; if (ext.ok) X.until = W.year; renown(p, ext.ok ? 12 : 3); break;
      case 'cure': ext.ok = rnd() < .6; if (ext.ok) { X.active = false; X.ended = W.year; X.endHow = 'cured'; X.curedBy = p.id;
        after = () => fact({ verb: 'cataEnded', actor: p.id, place: w.site, size: 7, what: X.name,
        how: `${full(p)} found the cure; no one else changed after that, though those already changed stayed as they were` }); } renown(p, ext.ok ? 12 : 3); break;
      case 'kindling': ext.ok = rnd() < .6; if (ext.ok) { X.active = false; X.ended = W.year; X.endHow = 'kindled'; X.kindledBy = p.id; K.magic = 1;
        W.magicBack = { y: W.year, by: p.id, place: w.site };
        after = () => fact({ verb: 'cataEnded', actor: p.id, place: w.site, size: 7, what: X.name,
        how: `${full(p)} kindled magic again at ${w.site}, and spells answered once more, weakly at first` }); } renown(p, ext.ok ? 15 : 3); break;
    }
    if (!ext.ok) w.end = 'failed';
    fact({ verb: 'workingDone', actor: p.id, place: w.site, size: 6, kind: w.kind, name: d.name, side: 'hero', ...ext });
    if (after) after();
    if (ext.dies) kill(p, 'working');
  }

  // ---- stopping a working: heroes with their company, and the sides it threatens
  function stop(w, p) {
    if (!w.site) w.site = p.place || Object.keys(W.places).find(n => !W.places[n].swallowed);
    const pl = W.places[w.site] || null;
    // a hero legend near enough comes with their company
    const big = !!KINDS[w.kind].cata; const heroes = legends().filter(h => h.legend !== p.legend && !h.captive && !h.away && EXT.placeDist(h.place, w.site) <= (big ? 9 : 2));
    const threatened = w.tfac ? W.factions[w.tfac] : EXT.facs().filter(f => f.name !== p.faction && f.places.some(n => EXT.placeDist(n, w.site) <= 1)).sort((x,
      y) => baseStrength(y) - baseStrength(x))[0];
    const tryChance = w.stage === 'perform' ? (big ? (heroes.length ? .5 : .3) : .55) : w.known ? (big ? (heroes.length ? .25 : .1) : .2) : 0; if (rnd() > tryChance) return;
    const by = heroes[0] || null; const fside = !by && threatened && threatened.leader ? threatened : null; if (!by && !fside) return;
    const s = by ? might(by) : baseStrength(fside) * .15, d = might(p,
      w.stage === 'perform' ? 1.3 : 1) + (big && W.factions[p.faction]
      && W.factions[p.faction].leader === p.id ? baseStrength(W.factions[p.faction]) * .1 : 0); /* heroes and villains v2: a ruling villain's own people guard the greatest workings */
    const win = rnd() < s / (s + d);
    const fallen = []; const pt = by ? party(by) : [];
    for (const m of pt) { m.place = w.site; if (rnd() < (win ? .1 : .3)) fallen.push(m); }
    let villainDies = false, villainFled = false;
    if (win) { w.end = 'broken'; villainDies = rnd() < .4; villainFled = !villainDies; }
    const sq = !win && !fallen.length && w.failedStop; if (!win) w.failedStop = true;
      fact({ verb: 'workingStopped', quiet: sq, actor: by ? by.id : fside.leader, target: p.id, place: w.site, size: 5, fac: by ? by.faction : fside.name, name: KINDS[w.kind].name,
      stage: w.stage, win, fallen: fallen.map(m => full(m)), villainDies, byHero: !!by, party: pt.slice(1).map(m => full(m)) });
    for (const m of fallen) kill(m, p.id);
    if (win) { if (by) renown(by, 8); for (const m of pt.slice(1)) if (!m.died) renown(m, 3); if (villainDies) kill(p, by ? by.id : fside.leader); }
  }

  HOOKS.economy.push(() => {
    for (const w of W.workings.filter(w => !w.end)) {
      const p = P(w.by); if (!p || p.died) { w.end = 'died'; continue; } if (p.captive) continue;
      { const d = KINDS[w.kind]; /* heroes and villains v2: a cataclysm working the world has overtaken is given up */
        const why = d.cata && !EXT.cataPossible(d.cata) ? 'taken' : d.answer && ((d.still && !d.still()) || (w.kind === 'layToRest' && (!W.beasts[w.beast] || W.beasts[w.beast].dead
          || W.beasts[w.beast].asleep)) || !W.cata) ? 'over' : null;
        if (why) { w.end = 'overtaken'; fact({ verb: 'workingOvertaken', actor: p.id, place: p.place, size: 3, name: d.name, side: w.side, why, what: W.cata ? W.cata.name : null,
          quiet: !w.known && w.side === 'villain' }); continue; } }
      if (w.stage === 'gather') gather(w, p); else if (w.stage === 'perform') perform(w, p);
      if (!w.end && w.side === 'villain') stop(w, p);
    }
    // bound rulers pay tribute to their binder; bound beasts hunt the binder's enemies until the binding breaks
    for (const f of EXT.facs()) if (f.boundTo) { const v = P(f.boundTo); if (!v || v.died) { f.boundTo = null;
      fact({ verb: 'bindingEnded', place: f.places[0] || null, size: 4, tfac: f.name, why: ['the binder died'] }); continue; } if (W.season === 1) { const t = Math.round(f.coin * .1);
      f.coin -= t; v.coin += t; } }
    for (const b of (W.beasts || []).filter(b => b.boundBy && !b.dead && !b.asleep)) {
      const v = P(b.boundBy); if (!v || v.died || W.year >= b.boundUntil) { const turned = v && !v.died && rnd() < .5; b.boundBy = null;
        fact({ verb: 'beastUnbound', actor: v ? v.id : null, place: b.ground || b.lair, size: 5, beast: b.name || b.kind, turned }); if (turned) kill(v, 'beast'); continue; }
      const foes = EXT.facs().filter(f => f.name !== v.faction && peek(f.name, v.id).griev + peek(v.id,
        f.name).griev > 0).flatMap(f => f.places).filter(n => !W.places[n].swallowed && (!b.def.sea || W.places[n].coast));
      if (foes.length && W.season === 2) { b.lair = b.ground = pick(foes); }
    }
  });
  // a death set aside: wounds that should kill do not, until the vessel is found and broken
  const kill0 = kill;
  kill = (v, by) => { if (v && v.vessel && !v.vessel.broken && by !== 'age') { if (W.year - (v.cheatedY || -99) >= 1) { v.cheatedY = W.year;
    fact({ verb: 'deathCheated', target: v.id, place: v.place, size: 5 }); } return; } return kill0(v, by); };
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
  HOOKS.economy.push(() => { if (W.season !== 4) return; for (const v of alive().filter(p => p.vessel && !p.vessel.broken && age(p) > PEOPLES[p.people].life * 1.1)) { v.vessel.broken = true;
    kill0(v, 'age'); v.diedOf = 'age'; } });
})();
