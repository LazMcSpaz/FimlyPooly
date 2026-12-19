const rnd = HELP.dice(10103, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// New relics (epic tier, step 6). Rare: a few in a whole history.
// Made by the great deeds of the age: a dead legend's weapon or mask, the hide or heart of a slain legend beast (rarely a
// great beast's teeth), what a finished working leaves behind, and things found inside the zone (sometimes a relic lost
// when a town was swallowed). Each new relic has one modest power and a pull: its makers' side wants it back, cursed ones
// cost their holders, and each keeps a history of who made it and who held it.
(() => {
  const ZR = !!W.zone.rate;
  const POWER = {
    ward: ZR ? 'the zone grows slower where it is kept' : 'the walls it is kept behind are said to hold',
    beastbane: 'beasts shun the land where it is kept',
    working: 'it can stand in for the rarest thing a great working needs',
    claim: 'whoever holds it is listened to when they claim a seat or land',
    fear: 'those who hold it are feared, and it is said to bring its holders to a bad end',
  };
  const made = new Set(); /* one relic per source */
  function make(key, name, power, holder, fac, place, how) {
    if (made.has(key) || (W.objects || []).some(o => o.name === name)) return null; made.add(key);
    const f = W.factions[fac] || (holder && W.factions[holder.faction]);
    const o = { id: W.objects.length, name, kind: 'relic', people: holder ? holder.people : f ? f.people : 'Roduro', origin: f ? f.name : fac,
      holder: holder ? holder.id : f ? f.leader : null, holderFac: holder ? holder.faction : f ? f.name : null, place, hidden: false, real: true, made: W.year, power, how, newRelic: true,
      history: [{ y: W.year, t: how }] };
    W.objects.push(o);
    fact({ verb: 'relicMade', actor: o.holder, place, size: 5, relic: name, how, power: POWER[power], holderFac: o.holderFac });
    return o;
  }
  EXT.makeRelic = make;
  const WEAPON = { war: ['the Shield of', 'claim'], duel: ['the Blade of', 'claim'], rescue: ['the Blade of', 'claim'], beast: ['the Spear of', 'beastbane'], faith: ['the Staff of', 'ward'],
    rite: ['the Staff of', 'ward'], relic: ['the Cup of', 'claim'] };
  const PART = ['the Hide of', 'the Heart of', 'the Skull of'];
  const ZONEFIND = [['the Court Mage\'s Ring', 'working'], ['a Ward-Stone of the Old College', 'ward'], ['the Lost Seal of the Throne', 'claim']];

  let idx = 0;
  HOOKS.economy.push(() => {
    for (; idx < W.facts.length; idx++) {
      const f = W.facts[idx];
      switch (f.verb) {
        case 'legendDied': { const p = P(f.target); if (!p) break; const by = p.renownBy || {}; const src = (Object.entries(by).sort((a, b) => b[1] - a[1])[0] || ['war'])[0];
          if (p.legend === 'hero' && rnd() < .2) { const [w, pw] = WEAPON[src] || WEAPON.war; const k = kin(p).find(k => !k.died && !k.captive);
            make('legend' + p.id, w + ' ' + p.name, pw, k || null, p.faction, f.place, 'left by ' + full(p) + ' at their death'); }
          if (p.legend === 'villain' && rnd() < .15) { make('legend' + p.id, (rnd() < .5 ? 'the Mask of ' : 'the Knife of ') + p.name, 'fear', null, p.faction, f.place,
            'taken from the body of ' + full(p)); }
          break; }
        case 'legendHunt': case 'beastHunted': case 'beastSlain': case 'beastChampion': case 'greatHunt': {
          if ((f.verb === 'legendHunt' || f.verb === 'greatHunt' || f.verb === 'beastChampion') && !f.win) break;
          const b = W.beasts && W.beasts[f.beastId]; if (!b || b.tier === 'lesser') break;
          const slayer = P(f.actor); const chance = b.tier === 'legend' ? .5 : .02;
          if (rnd() < chance) make('beast' + b.id, (b.def && b.def.machine ? (b.tier === 'legend' ? pick(['the Heart-Gear of', 'the Iron Eye of',
            'the Mainspring of']) : 'the Gears of') : b.tier === 'legend' ? pick(PART) : 'the Teeth of') + ' ' + (b.name || b.kind).replace(/^an? /, 'the '),
            b.def && b.def.machine ? 'working' : 'beastbane', slayer && !slayer.died ? slayer : null, slayer ? slayer.faction : f.fac, f.place,
            (b.def && b.def.machine ? 'pried out of ' : 'cut from ') + (b.name || b.kind) + ' when it was killed');
          break; }
        case 'workingDone': { const p = P(f.actor); if (rnd() > .4) break;
          const M = { crownBinding: ['the Binding-Stone of ' + (p ? p.name : 'the binder'), 'claim'], longNight: ['the Grave-Bell of ' + f.place, 'fear'],
            greatWard: ['the Ward-Stone of ' + f.place, 'ward'], turning: ['the Turning-Stone of ' + f.place, 'ward'], tremor: ['the Tremor-Drum', 'fear'], callWinter: ['the Frost-Crown',
            'fear'], bindLegend: ['the Beast-Chain', 'beastbane'], unbinding: ['the Broken Chain', 'working'] }[f.kind];
          if (M) { const holder = p && !p.died ? p : null;
            make('working' + f.id, M[0], M[1], holder, p ? p.faction : null, f.place, 'left where ' + (p ? full(p) + ' worked ' : 'someone worked ') + f.name); }
          break; }
        case 'vesselHunt': if (f.ok && rnd() < .7) { const v = P(f.target); const h = P(f.actor);
          make('vessel' + f.target, 'the Broken Vessel of ' + (v ? full(v) : 'a villain'), 'working', h && !h.died ? h : null, h ? h.faction : null, f.place,
          'the vessel that held the death of ' + (v ? full(v) : 'a villain') + ', broken'); } break;
        case 'componentGot': if (f.comp === 'barrow') { const p = P(f.actor); if (!p) break;
          const lost = (W.objects || []).filter(o => o.lostIn && !o.found)[0];
          if (lost && rnd() < .15) { lost.found = W.year; lost.lostIn = null; lost.holder = p.id; lost.holderFac = p.faction;
            (lost.history = lost.history || []).push({ y: W.year, t: 'found in the zone by ' + full(p) });
            fact({ verb: 'relicFound', actor: p.id, place: f.place, size: 5, relic: lost.name, lost: true }); }
          else if (rnd() < .06) { const z = ZONEFIND.filter(x => !(W.objects || []).some(o => o.name === x[0])); if (z.length) { const [nm, pw] = pick(z);
            make('zone' + nm, nm, pw, p, p.faction, f.place, 'found inside ' + W.zone.zone + ' by ' + full(p)); } }
        } break;
      }
    }
  });

  // ---- a relic held by a side that no longer exists goes to its makers, or to whoever holds the place it was kept
  HOOKS.economy.push(() => {
    for (const o of (W.objects || [])) {
      const hf = W.factions[o.holderFac]; if (!hf || !hf.gone || o.lostIn) continue;
      const origin = W.factions[o.origin]; const placeHolder = o.place && W.places[o.place] && W.factions[W.places[o.place].holder];
      const to = origin && !origin.gone ? origin : placeHolder && !placeHolder.gone ? placeHolder : EXT.facs()[0]; if (!to) continue;
      o.holderFac = to.name; o.holder = to.leader; if (o.history) o.history.push({ y: W.year, t: 'went to ' + to.name + ' when ' + hf.name + ' came to an end' });
    }
  });
  // ---- powers and pulls (new relics only)
  const holderFacOf = o => (P(o.holder) && !P(o.holder).died ? P(o.holder).faction : o.holderFac);
  const keptAt = o => { const f = W.factions[holderFacOf(o)]; if (!f || !f.places.length) return null; return f.places.includes(o.place) ? o.place : f.places[0]; };
  EXT.beastbane = facName => (W.objects || []).some(o => o.newRelic && o.power === 'beastbane' && holderFacOf(o) === facName && !o.lostIn) ? .5 : 1;
  EXT.relicFor = (p, power) => (W.objects || []).find(o => o.newRelic && o.power === power && o.holder === p.id && !o.lostIn);
  HOOKS.economy.push(() => {
    if (W.season !== 1) return;
    for (const o of (W.objects || []).filter(o => o.newRelic && !o.lostIn && !o.sealed)) {
      // history: note each change of hands
      const hf = holderFacOf(o); if (hf && hf !== o.lastFac) { if (o.lastFac) o.history.push({ y: W.year, t: 'had passed to ' + hf, move: true }); o.lastFac = hf; }
      const pn = keptAt(o); const h = P(o.holder);
      if (o.power === 'ward' && pn) { if (ZR && W.zone.creepAt[pn] != null) W.zone.creepAt[pn] = Math.max(0, W.zone.creepAt[pn] - .15); }
      if (o.power === 'claim' && h && !h.died) h.legit = Math.min(1.4, (h.legit || 1) + .03);
      if (o.power === 'fear' && h && !h.died) {
        for (const f of EXT.facs()) if (f.name !== h.faction) L(f.name, h.faction).fear = Math.min(10, peek(f.name, h.faction).fear + .2);
        if (EXT.addDread) EXT.addDread(h, .5, 'dark');
        if (rnd() < .015) { const seal = rnd() < .6; o.history.push({ y: W.year, t: 'its holder ' + full(h) + ' came to a bad end' + (seal ? ', and it was sealed away' : '') });
          fact({ verb: 'relicCurse', target: h.id, place: h.place, size: 4, relic: o.name, seal, fac: h.faction }); kill(h, 'curse'); if (seal) { o.sealed = true; o.hidden = true;
          o.hiddenBy = 'sealed away after a curse'; o.hiddenY = W.year; } }
      }
    }
  });
  // a working relic stands in for one component when its holder starts a great working
  HOOKS.economy.push(() => {
    for (const w of (W.workings || []).filter(w => !w.end && w.stage === 'gather' && !w.relicHelp)) {
      const p = P(w.by); const o = p && EXT.relicFor(p, 'working'); if (!o) continue;
      const k = w.needs.find(n => !w.have.includes(n) && n !== 'life'); if (!k) continue;
      w.relicHelp = true; w.have.push(k); o.history.push({ y: W.year, t: 'used by ' + full(p) + ' in a great working' });
      fact({ verb: 'relicUsed', actor: p.id, place: p.place, size: 3, relic: o.name, quiet: !w.known && p.legend === 'villain' });
    }
  });
})();
