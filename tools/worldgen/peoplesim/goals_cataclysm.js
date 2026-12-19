// Cataclysms (Laz, 2026-12-09): about one world in six (the cataclysm slider) suffers one great event that changes the rules
// for the rest of its history, and may still be going on when the player arrives. Twelve kinds: the Rift, the Risen, the
// Sundering, the Wild Magic, the Long Dark, the Silence, the Drowning, the Waking, the Changing Plague, the Engines, a God
// Answers, and the Fleet. Each has a cause in the history (a grand working that slips out of the mages' hands, a broken seal,
// a sect whose god answers, a foundry's engines, a mountain that splits), the event itself, and a lasting condition: a
// spreading land of horrors, years without sun, magic gone, a changed coast, a beast nothing can kill, a new people of the
// changed, an invader. People adapt: walls, wardens, cults, scavengers, laws, exoduses; some try to end it, and some do.
// Own dice. Everything that happens is a fact; nothing is said about the past that the log does not hold.
(() => {
  let ks = (() => { let h = (SEED * 374761393 + 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13;
    return ((h >>> 0) % 2147483646) + 1; })(); const kr = () => ((ks = (ks * 16807) % 2147483647) / 2147483647); const kp = a => a.length ? a[Math.floor(kr() * a.length)] : null;
  const KC = K.cataclysm == null ? 1 : K.cataclysm;
  for (let i = 0; i < 7; i++) kr(); /* stir the dice so nearby seeds don't fall into step */
  const facs = () => Object.values(W.factions).filter(f => !f.gone);
  const places = () => Object.values(W.places).filter(pl => !pl.swallowed);
  const held = () => HELP.liveTowns();
  const grownUp = q => q && !q.died && !q.captive && !q.away && age(q) >= PEOPLES[q.people].adult;
  const nbrs = pn => NEIGHBOURS.flatMap(([x, y]) => x === pn ? [y] : y === pn ? [x] : []).filter(n => W.places[n] && !W.places[n].swallowed);
  const mages = () => alive().filter(q => grownUp(q) && q.guild && (W.guilds || []).some(g => g.name === q.guild && g.kind === 'magic'));
  const isHead = q => facs().some(f => f.leader === q.id || f.heir === q.id);
  const recent = (verbs, yrs) => HELP.recent(verbs, yrs);
  const hab = pl => pl.hab || ['plains'];
  const zoneName = () => (W.zone && W.zone.zone) || 'the Overgrowth';

  // ---------------- the kinds ----------------
  // cause(): who or what brings it about now (or null); fire(c): the event; then the lasting condition is run by the engine.
  const grandWorking = what => { const ms = mages().filter(q => !q.died); const liveW = (W.workings || []).find(w => !w.end && P(w.by) && !P(w.by).died);
    if (ms.length < 2 && !liveW) return null; const lead = ms.sort((a, b) => (b.renown || 0) - (a.renown || 0))[0] || (liveW && P(liveW.by)); if (!lead) return null;
    return { actor: lead, place: lead.place, helpers: ms.filter(m => m !== lead).slice(0, 3), why: what }; };
  const KINDS = {
    rift: { w: 1.3 * K.magic, name: 'the Rift', zone: 'the Riftlands', creature: 'riftspawn', rate: .9, order: 'the Wardens of the Rift', cult: 'the Open Door',
      cause: () => grandWorking(kp(['to end ' + zoneName() + ' for good', 'to open a door to the place the old stories say magic comes from', 'to call down a power no rival could stand against'])),
      text: c => `${full(c.actor)} and ${c.helpers.length ? c.helpers.length + ' other mages' : 'their followers'} attempted a grand working at ${c.place}, ${c.why}; it slipped out of their hands and tore the world open. Things came through that no weapon could kill.` },
    risen: { w: 1.1 * Math.sqrt(K.sickness * K.faith), name: 'the Rising', zone: 'the Dead Lands', creature: 'the risen dead', rate: .8, order: 'the Ash-Burners', cult: 'the Pale Congregation',
      cause: () => { const w = (W.works || []).find(w => w.dead && ['sealed', 'left'].includes(w.state));
        const nec = alive().find(q => q.legend === 'villain' && grownUp(q)) || mages().find(m => (m.vals.mercy || 1) < .8 && W.facts.some(f => f.verb === 'workingFound' && f.actor === m.id));
        if (w && W.places[w.town]) return { actor: nec || null, place: w.town, why: `the dead walled up in ${w.what.split(/,| cut | near | under /)[0]} would not stay walled up`, work: w };
        if (nec) return { actor: nec, place: nec.place, why: 'to raise a host that would never tire' }; const s = recent(['sicknessCame'], 10)[0];
          return s ? { actor: null, place: s.place, why: `the dead of the sickness of ${s.y} did not stay buried` } : null; },
      text: c => c.actor ? `${full(c.actor)} worked a great rite of the dead at ${c.place}, ${c.why}. The dead rose, and kept rising.` : `At ${c.place} ${c.why}. The dead rose, and kept rising.` },
    sundering: { w: .8, name: 'the Sundering', map: 'sunder',
      cause: () => { const coastal = held().filter(pl => pl.coast); if (!coastal.length) return null; const g = grandWorking('to split the hills open for the riches under them');
        if (g && W.places[g.place] && kr() < .5) return { ...g, place: kp(coastal.filter(pl => EXT.placeDist(pl.name, g.place) <= 2).map(p => p.name)) || g.place };
        const hill = kp(coastal.filter(pl => hab(pl).some(h => ['hills', 'high'].includes(h)))) || kp(coastal); return { actor: null, place: hill.name, why: 'the mountain by the sea split open' }; },
      text: c => c.actor ? `${full(c.actor)} attempted a grand working near ${c.place}, ${c.why}; the working broke the land itself, and the coast around ${c.place} tore away into the sea.` : `Near ${c.place} ${c.why}, and the land around it tore away into the sea.` },
    wildmagic: { w: 1 * K.magic, name: 'the Unbinding', zone: 'the Wild Lands', creature: 'warped things', rate: .6, order: 'the Quiet Order', cult: 'the Unbound',
      cause: () => { const w = recent(['workingWentWrong'], 15)[0];
        if (w && W.places[w.place] && !W.places[w.place].swallowed && P(w.actor) && !P(w.actor).died) return { actor: P(w.actor), place: w.place,
        why: `after a working ${w.what ? '(' + String(w.what).replace(/^to /, 'meant to ') + ') ' : ''}had gone wrong there in ${w.y}`, again: true };
        return grandWorking('to make magic answer to anyone'); },
      text: c => `${c.actor ? full(c.actor) + (c.again ? ' tried again at ' : ' attempted a grand working at ') + c.place : 'At ' + c.place + ' magic slipped loose'}, ${c.why}; magic itself broke loose across the land around it. Stone ran like water and the sky turned the wrong colour.` },
    longdark: { w: .9, name: 'the Long Dark', years: [4, 9],
      cause: () => { const g = kr() < .35 ? grandWorking('to darken the sky over an enemy') : null; if (g) return g;
        const hill = kp(places().filter(pl => hab(pl).some(h => ['high', 'hills'].includes(h))));
        return hill ? { actor: null, place: hill.name, why: 'the mountain above it burst and filled the sky with ash' } : null; },
      text: c => c.actor ? `${full(c.actor)} worked a great rite at ${c.place}, ${c.why}; the dark did not stay over the enemy. Ash and cloud hid the sun from the whole island.` : `Near ${c.place} ${c.why}. The sun did not come out again for years.` },
    silence: { w: .7 * K.magic,
      name: 'the Silence', cause: () => grandWorking('to take magic away from their rivals'),
      text: c => `${full(c.actor)} attempted a grand working at ${c.place}, ${c.why}; it took magic from everyone. Wards failed, guardians stopped where they stood, and no spell has answered since.` },
    drowning: { w: .8, name: 'the Drowning', map: 'drown',
      cause: () => { const foe = facs().find(f => f.wars && f.wars.size && f.places.some(pn => W.places[pn] && W.places[pn].coast));
        const g = foe && kr() < .3 ? grandWorking(`to call the sea down on ${foe.name}, with whom they were at war`) : null; if (g) return g; const c = kp(held().filter(pl => pl.coast));
        if (!c) return null; const st = (W.calamities || []).filter(x => x.kind === 'storm' && W.year - x.y <= 30).pop();
        return { actor: null, place: c.name, why: st ? `the sea-banks ${st.name} had cracked gave way in a spring tide` : kp(['a winter of great tides wore through the dunes',
        'the land along the shore sank in a single night', 'three storms in one autumn broke the shingle banks']) }; },
      text: c => c.actor ? `${full(c.actor)} called the sea at ${c.place}, ${c.why}; it came, and did not go back. The low coast drowned.` : `At ${c.place} ${c.why}. The low coast drowned.` },
    waking: { w: .9 * K.beasts, name: 'the Waking', creature: 'the Hill That Walks', years: [15, 40],
      cause: () => { const w = (W.works || []).find(w => ['foundry', 'fortress', 'pit', 'vault'].includes(w.kind) && W.places[w.town] && !W.places[w.town].swallowed);
        const m = recent(['mineOpened', 'mineDeep', 'workBegun'], 30)[0];
        if (w) return { actor: P(w.by) && !P(w.by).died ? P(w.by) : null, place: w.town,
          why: `the diggers of ${w.what.split(/,| cut | near | under /)[0]} broke into the hollow where it slept` };
          const hill = kp(held().filter(pl => hab(pl).some(h => ['hills', 'high'].includes(h))));
          return hill ? { actor: null, place: hill.name, why: 'the hill itself stood up' } : (m ? { actor: P(m.actor), place: m.place, why: 'the digging woke it' } : null); },
      text: c => `At ${c.place} ${c.why}. Something the size of a hill woke under the ground and began to walk, and nothing anyone threw at it left a mark.` },
    plague: { w: 1 * Math.sqrt(K.sickness), name: 'the Changing', creature: 'the Changed',
      cause: () => { const s = recent(['sicknessCame'], 15)[0]; const m = mages().find(m => (m.vals.mercy || 1) > 1.1);
        if (s && W.places[s.place]) return { actor: m || null, place: s.place, why: m ? `trying to cure the sickness of ${s.y} with a working` : `the sickness of ${s.y} came back changed` };
        return null; },
      text: c => c.actor ? `${full(c.actor)} worked at ${c.place}, ${c.why}; the sick did not die. They changed, into something with claws and eyes that see in the dark, and the change spread.` : `At ${c.place} ${c.why}: the sick did not die but changed, and the change spread.` },
    engines: { w: 1 * K.craft, name: 'the Engines', zone: 'the Iron March', creature: 'the engines', rate: .7, order: 'the Breakers', cult: 'the Wheel',
      cause: () => { const w = (W.works || []).find(w => w.guardians && W.places[w.town] && !W.places[w.town].swallowed) || (W.works || []).find(w => w.kind === 'foundry'
        && W.places[w.town]); if (!w) return null; const maker = w.builder || 'their maker';
        const purpose = { foundry: `to finish the work ${maker} had begun, whatever it costs and whoever is in the way`,
          vault: `to keep ${maker}'s wealth from thieves, and to them every living thing is a thief`,
          archive: `to keep the archive's doors shut, and they have decided the whole country is a door`,
          sanctum: `to keep anyone from the chamber ${maker} sealed, and they keep pushing the edge of 'near'`,
          fortress: `to hold the hold for ${maker} against all comers, long after the war it was built for`, pit: `to keep the prisoners in, and they have begun taking new ones`,
          temple: `to guard the faithful, and to them no one is faithful enough`,
          records: `to keep the realm's records, and they gather people as if they were records` }[w.kind] || `to keep the orders ${maker} gave them, taken further than ${maker} ever meant`;
        return { actor: P(w.by) && !P(w.by).died ? P(w.by) : null, place: w.town, why: `the guardians of ${w.what.split(/,| cut | near | under /)[0]} began to build more of themselves`,
          work: w, purpose }; },
      text: c => `Near ${c.place} ${c.why}. They marched out, and they did not stop: they were made ${c.purpose}.` },
    god: { w: .9 * K.faith, name: 'the Answer',
      cause: () => { const e = recent(['sectFounded'], 40).find(f => P(f.actor) && !P(f.actor).died) || null; const pr = e ? P(e.actor) : alive().find(q => q.prophet && grownUp(q));
        return pr ? { actor: pr, place: pr.place, why: 'when the faithful prayed for a sign' } : null; },
      text: c => `At ${c.place}, ${c.why}, a god answered ${full(c.actor)} in front of thousands. No one could deny it any more, and those who had mocked the faithful were afraid.` },
    fleet: { w: .9 * K.war * K.strangers, name: 'the Coming of the Fleet',
      cause: () => { const c = kp(held().filter(pl => pl.coast)); return c ? { actor: null, place: c.name, why: 'a fleet of hundreds of ships came over the sea' } : null; },
      text: c => `At ${c.place} ${c.why}, under the banners of a Qotiro war-house from over the sea that no one on the island had heard of. They had not come to trade.` },
  };

  // ---------------- the creatures of each cataclysm ----------------
  // lesser: everyday packs; great: named, rare; legend: one, unique. 'unkillable' ones cannot be slain while it lasts.
  const CB = {
    rift: { lesser: { kind: 'a riftling pack', str: 5, banished: true }, great: { kind: 'a Hollow Strider', str: 15, unkillable: true, names: ['the Tall Absence', 'the Walker Between',
      'Many-Knees'] },
      legend: { name: 'the Thing Behind the Door', str: 60, unkillable: true, roams: false, text: 'the vast thing that first came through the Rift; it cannot be hurt while the door stands open' } },
    risen: { lesser: { kind: 'a band of the risen dead', str: 4 }, great: 'graveLord', legend: { name: 'the First Dead', str: 45, raises: true,
      text: 'the first to rise, who calls the others; what it kills gets up again' } },
    wildmagic: { lesser: { kind: 'a warped Ridgehound pack', str: 5, magic: true }, great: { kind: 'a Glass Weaver', str: 14, magic: true, names: ['the Glass Weaver',
      'the Mother Who Isn\'t There'] }, legend: 'the Shimmer' },
    engines: { lesser: { kind: 'a crawling engine', str: 5, machine: true }, great: { kind: 'a walking siege engine', str: 16, machine: true, names: ['the Ram That Walks', 'Old Iron',
      'the Wall-Eater'] }, legend: 'forgeHeart' },
    waking: { legend: { name: 'the Hill That Walks', str: 80, unkillable: true, walls: true, machine: true, stone: true,
      text: 'a beast the size of a hill that eats stone; walls draw it, nothing can hurt it, and only great song can lead it away or sing it back to sleep' } },
    sundering: { great: { kind: 'a Trench-Eel', str: 13, sea: true, hab: ['coast'], names: ['the Black Rope', 'Gulper'] }, legend: { name: 'the Thing in the Trench', str: 50, sea: true,
      deep: true, hab: ['coast'], text: 'woken when the land tore away; it lives in the new deep and no boat crosses above it; only on storm tides does it rise into the shallows, and only then can it be fought' } },
    longdark: { lesser: { kind: 'an ashwing flock', str: 4 }, legend: 'the Long Shadow' },
    drowning: { lesser: { kind: 'a Reefclaw swarm', str: 4, hab: ['coast'] }, legend: 'the Mother of Coils' },
  };
  const legendDef = d => typeof d === 'string' ? BEASTS_REF().legend.find(x => x.name === d) : d;
  const BEASTS_REF = () => require('./data').BEASTS;
  const cataBeasts = () => (EXT.beasts ? EXT.beasts() : []).filter(b => b.def && b.def.cata === (W.cata && W.cata.kind));
  function spawnCata(tier) { const X = W.cata, cb = CB[X.kind]; if (!cb || !cb[tier] || !EXT.spawnBeast) return null;
    let def = tier === 'legend' ? (cb.legend === 'forgeHeart' ? 'forgeHeart' : legendDef(cb.legend)) : cb[tier]; if (!def) return null;
    if (def === 'forgeHeart') def = { name: 'the Forge-Heart', str: 50, walls: true, machine: true,
      text: `the first guardian, grown huge on what it has built of itself; it leads the others, made ${X.purpose || 'to keep its orders'}; walls fall where it walks` };
    if (def === 'graveLord') { X.risenUsed = X.risenUsed || [];
      const dead = [...W.facts.filter(f => f.verb === 'legendDied').map(f => P(f.target)),
      ...[...W.persons.values()].filter(q => q.died && ((q.renown || 0) >= 2 || q.epithet))].filter(q => q && !X.risenUsed.includes(q.id)); const hero = dead[0]; if (hero) X.risenUsed.push(hero.id);
      def = { kind: 'a Grave-Lord', str: 14, names: hero ? [`${hero.name} the Unburied`] : ['the Grave-Lord'],
        text: hero ? `${full(hero)}, dead since ${hero.died}, risen wrong: a sorcerer of bone that floats above the dead it commands` : 'a sorcerer of bone that floats above the dead it commands' }; }
    def = { ...def, cata: X.kind, zoneName: X.zone || ('the lands of ' + X.name) };
      if (X.kind === 'wildmagic' && tier === 'legend') def.lured = true; /* the Shimmer steps away from any fight; only a lure of raw magic holds it */
    const edge = Object.keys(X.edge || {}).filter(pn => W.places[pn] && !W.places[pn].swallowed);
    const pn = X.kind === 'waking' ? X.beastAt : (def.sea || (def.hab || []).includes('coast')) ? (kp(held().filter(pl => pl.coast).map(p => p.name)) || X.at) : (kp(edge) || (W.places[X.at]
      && !W.places[X.at].swallowed ? X.at : kp(held().map(p => p.name))));
    if (!pn) return null; const b = EXT.spawnBeast(tier, def, pn, true); if (tier === 'legend') b.until = W.year + 999; return b; }
  function creatures() { const X = W.cata, cb = CB[X.kind];
    // the Shimmer can be lured: a people it has hurt sets a lure of raw magic (their mages pour a working into a ring of stones and leave it open), and when it lands they fall on it
    for (const b of cataBeasts().filter(b => b.def.lured && !b.dead)) {
      const hasMage = f => alive().some(q => q.faction === f.name && q.guild && (W.guilds || []).some(g => g.name === q.guild && g.kind === 'magic' && !g.gone));
      const hurt = facs().filter(f => f.places.length && ((f.beastHarm || {})[b.id] || 0) >= 2 && f.coin >= DAY * 800 && hasMage(f) && W.year - (f.lureY ?? -99) >= 15
        && W.year - (W.cata.lureY ?? -99) >= 8);
      if (!hurt.length || kr() > .15) continue; const f = kp(hurt); f.lureY = W.cata.lureY = W.year; f.coin -= DAY * 800;
        const pn = kp(f.places.filter(n => W.places[n] && !W.places[n].swallowed)) || f.places[0];
      b.surfacedY = W.year; b.ground = pn;
        const lure = kp(['charged a ring of standing stones with an open working', 'left a half-done working humming in the old circle',
        'piled every charm and charged stone they owned in the square']);
      const win = kr() < clamp(.18 + .08 * Math.sqrt(baseStrength(f) / 250) + (b.lureTries || 0) * .07, .18, .55); b.lureTries = (b.lureTries || 0) + 1; const lead = HELP.leaderOf(f);
      if (win) { fact({ verb: 'cataLured', fac: f.name, actor: f.leader, place: pn, size: 6, beast: b.name, lure, won: true }); EXT.slainBeast(b, lead && !lead.died ? lead : null); }
      else { const n = Math.max(5, Math.round(f.size * .008)); f.size = Math.max(0, f.size - n);
        fact({ verb: 'cataLured', fac: f.name, actor: f.leader, place: pn, size: 4, beast: b.name, lure, won: false, dead: n }); }
    }
    // the Thing in the Trench can be baited up: by a coast it has hurt, to fight it; or by a villain, against an enemy's harbour
    for (const b of cataBeasts().filter(b => b.def.deep && !b.dead)) {
      const coastOf = f => f.places.find(pn => W.places[pn] && W.places[pn].coast && !W.places[pn].swallowed);
      const hurt = facs().filter(f => coastOf(f) && ((f.beastHarm || {})[b.id] || 0) >= 2 && f.coin >= DAY * 800 && W.year - (f.baitY ?? -99) >= 15 && W.year - (W.cata.baitY ?? -99) >= 8);
      if (hurt.length && kr() < .15) { W.cata.baitY = W.year; const f = kp(hurt); f.baitY = W.year; f.coin -= DAY * 800; const pn = coastOf(f); b.surfacedY = W.year; b.ground = pn;
        const bait = kp(['the carcass of a great whale', 'an old hull packed with offal', 'a raft of slaughtered herd-beasts']);
        const win = kr() < clamp(.12 + .1 * Math.sqrt(baseStrength(f) / 250) + (f.baitTries || 0) * .08, .12, .5); f.baitTries = (f.baitTries || 0) + 1; const lead = HELP.leaderOf(f);
        if (win) { fact({ verb: 'cataBaited', fac: f.name, actor: f.leader, place: pn, size: 6, beast: b.name, bait, won: true }); EXT.slainBeast(b, lead && !lead.died ? lead : null); }
        else { const n = Math.max(5, Math.round(f.size * .01)); f.size = Math.max(0, f.size - n);
          fact({ verb: 'cataBaited', fac: f.name, actor: f.leader, place: pn, size: 4, beast: b.name, bait, won: false, dead: n }); }
        continue; }
      const vil = alive().filter(p => (p.legend === 'villain' || (p.villainTier || 0) >= 2) && !p.captive && W.factions[p.faction] && W.year - (p.baitY ?? -99) >= 10);
      for (const v of vil) { const vf = W.factions[v.faction]; const foe = facs().find(f => f !== vf && coastOf(f) && (vf.wars.has(f.name) || peek(v.id, f.name).griev >= 5));
        if (!foe || kr() > .06) continue;
        v.baitY = W.year; const pn = coastOf(foe); b.surfacedY = W.year; b.ground = pn; const cap = (W.captives || []).map(P).find(c => c && !c.died && c.captive && c.captive.by === vf.name);
        if (cap) kill(cap, v.id); wreck(pn, `${b.name} rose into the harbour`); L(foe.name, v.id).griev = 10; if (EXT.addDread) EXT.addDread(v, 4, 'dark');
        fact({ verb: 'cataBaitedOn', actor: v.id, target: cap ? cap.id : null, tfac: foe.name, place: pn, size: 5, beast: b.name,
          what: cap ? 'a captive' : 'a boatload of slaughtered beasts' }); break; }
    }
    for (const b of cataBeasts().filter(b => b.def.deep && !b.dead && b.surfacedY !== W.year)) if (kr() < .12) { b.surfacedY = W.year; const pl = kp(held().filter(pl => pl.coast));
      if (pl) { b.ground = pl.name; fact({ verb: 'cataSurfaced', place: pl.name, size: 3, beast: b.name, what: X.name }); } }
    if (X.kind === 'engines' && X.active) { const fh = (W.beasts || []).find(b => b.def && b.def.cata === 'engines' && b.tier === 'legend' && b.dead); if (fh) { X.active = false;
      X.ended = W.year; X.endHow = 'the Forge-Heart fell';
      fact({ verb: 'cataEnded', actor: fh.slainBy || undefined, place: fh.ground || X.at, size: 6, what: X.name,
      how: `${fh.slainBy && P(fh.slainBy) ? full(P(fh.slainBy)) + ' brought down the Forge-Heart' : 'the Forge-Heart fell'}, and every engine on the island stopped where it stood` });
      return; } } if (!cb || !(X.active || (X.lingering && ['sundering', 'drowning'].includes(X.kind) && W.year - X.y <= 40))) return; const live = cataBeasts();
    if (!X.legendY && W.year - X.y >= (X.kind === 'waking' ? 0 : 2 + Math.floor(kr() * 6)) && cb.legend) { X.legendY = W.year; spawnCata('legend'); }
    if (cb.lesser && live.filter(b => b.tier === 'lesser').length < 2 && kr() < .35) spawnCata('lesser');
    if (cb.great && !live.some(b => b.tier === 'great') && W.year - (X.greatY || X.y) >= 15 && kr() < .2) { X.greatY = W.year; spawnCata('great'); }
    if (X.kind === 'waking') for (const b of live.filter(b => b.tier === 'legend')) b.lair = b.ground = X.beastAt; }
  // when it ends, its creatures go with it (the risen fall still, the engines stop, the things go back through the door)
  function creaturesEnd(how) { const X = W.cata; const bs = cataBeasts(); if (!bs.length) return; for (const b of bs) { if (X.kind === 'waking' && b.tier === 'legend') { b.asleep = W.year;
    continue; } b.dead = W.year; }
    fact({ verb: 'cataBeastsGone', place: X.at, size: 4, what: X.name, kind: X.kind, count: bs.length }); }
  EXT.cataCreaturesEnd = creaturesEnd;
  // ---------------- will this world have one, and which ----------------
  const C = W.cata = null; let plan = null;
  if (kr() < Math.min(.95, (1 / 6) * KC)) { const ks2 = Object.entries(KINDS).map(([k, d]) => [k, Math.max(.05, d.w)]);
    let t = ks2.reduce((s, x) => s + x[1], 0), r = kr() * t, kind = ks2[0][0]; for (const [k, w] of ks2) { if ((r -= w) < 0) { kind = k; break; } }
    plan = { kind, from: 310 + Math.floor(kr() * 120), alt: Object.keys(KINDS) }; }
  if (process.env.CATACLYSM) plan = { kind: process.env.CATACLYSM, from: +(process.env.CATA_Y || 330), alt: Object.keys(KINDS) };
  EXT.cata = () => W.cata;

  // ---------------- the event ----------------
  function newFaction(name, lead, place, people) {
    if (lead) endOffices(lead); /* before the faction exists, so its own seat isn't cleared */
    const f = { name, people: people || (lead && lead.people) || 'Roduro', gov: 'sole', places: [], tax: 8, food: 3, grain: 2000, coin: DAY * 2000, goals: [], leader: lead ? lead.id : null,
      council: [], size: 0, wars: new Set(), withheld: {}, foundedY: W.year };
    W.factions[name] = f; if (lead) { lead.prevFaction = lead.faction; lead.faction = name; lead.offices.push('leader'); }
    if (place) take(f, place); ALIVE = null; for (const x of facs()) if (x !== f) { L(x.name, name).trust = 0; } return f; }
  function take(f, pn) { const pl = W.places[pn]; const o = W.factions[pl.holder]; if (o) { o.places = o.places.filter(x => x !== pn);
    for (const q of alive().filter(q => q.faction === o.name && q.place === pn && !isHead(q))) { q.prevFaction = o.name; q.faction = f.name; } } pl.holder = f.name; pl.changedY = W.year;
    f.places.push(pn); f.size += pl.size || 0; ALIVE = null; }
  function lose(pn, how, doomed) { const pl = W.places[pn]; if (!pl || pl.swallowed) return; const f = W.factions[pl.holder]; pl.lastHolder = pl.holder || pl.lastHolder;
    pl.swallowedY = W.year; pl.swallowed = true; pl.swallowedBy = W.cata.name; pl.changedY = W.year; if (W.zone && W.zone.border) W.zone.border.delete(pn);
    const lost = Math.round((pl.size || 0) * .4); let fled = null; if (f) { f.places = f.places.filter(x => x !== pn); f.size = Math.max(0, f.size - lost);
      fled = f.places.find(x => !(doomed || []).includes(x)) || nbrs(pn).find(n => W.places[n].holder && !(doomed || []).includes(n)) || (held().filter(x => x.name !== pn && !(doomed
      || []).includes(x.name)).sort((x, y) => EXT.placeDist(x.name, pn) - EXT.placeDist(y.name, pn))[0] || {}).name || null;
      for (const q of alive().filter(q => q.place === pn || q.home === pn)) { if (fled) { q.place = fled; if (q.home === pn) q.home = fled;
      } for (const g of q.goals || []) if (g.where === pn && fled) g.where = fled; } if (!f.places.length) f.homeless = true; }
    fact({ verb: 'cataLost', place: pn, fac: f ? f.name : null, size: 5, what: W.cata.name, how, lost, fled });
    for (const g of W.guilds || []) { g.halls = g.halls.filter(h => h !== pn); if (g.hq === pn) g.hq = g.halls[0] || null; }
    for (const x of Object.values(W.factions)) if (x.places && x.places.includes(pn)) x.places = x.places.filter(y => y !== pn);
    for (const b of (W.beasts || []).filter(b => !b.dead && (b.lair === pn || b.ground === pn))) { const to = fled || nbrs(pn).find(n => !W.places[n].swallowed);
      if (b.tier === 'lesser' || !to) b.dead = W.year; else b.lair = b.ground = to; }
    for (const o of (W.objects || []).filter(o => o.place === pn && !P(o.holder))) o.lostIn = W.cata.name;
    for (const w of (W.works || []).filter(w => w.town === pn && !['swallowed'].includes(w.state))) { w.state = 'swallowed'; w.lostTo = W.cata.name;
      w.layers.push({ y: W.year, t: `lost with ${pn} to ${W.cata.name}` }); }
    pl.holder = null; pl.size = 0; pl.land = 0; pl.lord = null; W.cata.lost.push(pn); W.cata.lastLostY = W.year; }
  function fire(kind, c) {
    const d = KINDS[kind]; const nm = d.name;
    W.cata = { kind, name: nm, zone: d.zone || null, creature: d.creature || null, y: W.year, at: c.place, by: c.actor ? c.actor.id : null, active: true, lost: [], edge: {}, order: null,
      cult: null, ended: null, endHow: null };
    const f = fact({ verb: 'cataclysm', kind, actor: c.actor ? c.actor.id : undefined, helpers: (c.helpers || []).map(h => h.id), place: c.place, size: 7, what: nm, text: d.text(c), why: c.why });
    W.cata.cause = f.id; if (c.purpose) W.cata.purpose = c.purpose;
    if (c.actor && !['god', 'engines', 'waking', 'plague'].includes(kind) && !c.again && kr() < (c.deliberate ? .1 : .6)) { kill(c.actor, null);
      fact({ verb: 'cataMakerDied', actor: c.actor.id, place: c.place, size: 3, what: nm }); }
    for (const h of c.helpers || []) if (kr() < .5) kill(h, null);
    // the first blow
    if (d.zone) { lose(c.place, 'first'); for (const n of nbrs(c.place)) W.cata.edge[n] = 4 + kr() * 3; }
    if (kind === 'sundering' || kind === 'drowning') { mapChange(kind, c); W.cata.active = false; W.cata.lingering = true; W.cata.endHow = 'the land never came back'; }
    if (kind === 'longdark') { W.cata.until = W.year + d.years[0] + Math.floor(kr() * (d.years[1] - d.years[0])); }
    if (kind === 'silence') { const mb = (EXT.beasts ? EXT.beasts() : []).filter(b => b.def && (b.def.magic || b.def.song || b.def.cal === 'wildmagic' || b.def.name === 'the Shimmer'));
      for (const b of mb) b.dead = W.year; if (mb.length) fact({ verb: 'cataMagicBeastsDied', place: null, size: 4, what: nm, beasts: mb.map(b => b.name || b.kind) }); K.magic = 0;
      for (const q of mages()) q.guild = null; for (const g of (W.guilds || []).filter(g => g.kind === 'magic' && !g.gone)) { g.members = []; g.gone = true;
      fact({ verb: 'cataGuildFell', place: g.hq, size: 4, what: nm, guild: g.name }); } if (W.zone && W.zone.rate) { W.zone.rate *= 1.8;
      } for (const pl of Object.values(W.places)) if (pl.warded) pl.warded = 0; for (const w of (W.works || []).filter(w => w.guardians)) { w.guardians = null;
      w.layers.push({ y: W.year, t: `its guardians stopped where they stood in ${nm}`, fact: f.id }); } }
    if (kind === 'waking') { W.cata.beastAt = c.place; W.cata.until = W.year + d.years[0] + Math.floor(kr() * (d.years[1] - d.years[0]));
      wreck(c.place, 'the Hill That Walks rose out of the ground beneath the town'); }
    if (kind === 'plague') { W.cata.changed = [c.place]; const lead = alive().find(q => grownUp(q) && q.place === c.place && !isHead(q));
      const fx = newFaction(`the Changed of ${c.place}`, lead, c.place, (W.places[c.place] || {}).people); fx.host = true; fx.outcast = true; W.cata.changedFac = fx.name;
      for (const o of facs()) if (o !== fx) { L(o.name, fx.name).griev = 4; L(o.name, fx.name).fear = 3; } }
    if (kind === 'god') { const pr = c.actor; const sect = (W.facts.find(x => x.verb === 'sectFounded' && x.actor === pr.id) || {}).what;
      const fx = newFaction(`the Chosen of ${c.place}`, pr, c.place); fx.size = Math.max(fx.size, 2500); fx.grain = 20000; fx.coin = DAY * 8000; W.cata.theocracy = fx.name;
      for (const q of alive().filter(q => grownUp(q) && q.place === c.place && !isHead(q) && (q.vals.piety || 1) > 1).slice(0, 12)) { q.prevFaction = q.faction; q.faction = fx.name;
      } for (const o of facs()) if (o !== fx) { L(o.name, fx.name).fear = 4; } fact({ verb: 'cataTheocracy', actor: pr.id, fac: fx.name, place: c.place, size: 5, what: nm }); }
    if (kind === 'fleet') { const nm2 = kp(['the Sea Host', 'the Iron Sails', 'the Host from Over the Sea']);
      const adm = makePerson({ people: 'Qotiro', born: W.year - 40, faction: nm2, place: c.place, coin: DAY * 800, retainers: 80, house: kp(PEOPLES.Qotiro.houses), role: 'admiral' });
      const nf = newFaction(nm2, adm, null, 'Qotiro'); W.cata.admiral = adm.id; nf.host = true; nf.size = 6000; nf.coin = DAY * 20000; nf.grain = 30000; nf.host = true;
      W.cata.invader = nf.name; siege(nf, W.places[c.place], ['they had come to take land']); if (W.places[c.place].holder !== nf.name) take(nf, c.place);
      for (const o of facs()) if (o !== nf) { L(o.name, nf.name).griev = 5; L(o.name, nf.name).fear = 4; } }
    if (d.order) { W.cata.order = { name: d.order, str: 4, y: W.year + 2 }; }
    if (d.cult) W.cata.cultName = d.cult;
  }
  // a town broken by the walking beast
  // the Hill That Walks eats stone: walls first, and the rock of the hills; walls draw it
  function hillMove(pn, stay, quiet) { const X = W.cata; if (!X || X.kind !== 'waking' || !W.places[pn]) return; X.beastAt = pn; X.ledUntil = stay ? W.year + stay : 0;
    for (const b of cataBeasts().filter(b => b.tier === 'legend')) b.lair = b.ground = pn;
    const pl = W.places[pn]; if (quiet) return; if (pl.walls > 0) { const n = pl.walls; pl.walls = 0;
      fact({ verb: 'cataHillAte', place: pn, size: 4, walls: n, what: X.name, fac: pl.holder || null }); } else if (pl.holder) wreck(pn, 'the Hill That Walks walked through the town'); }
  EXT.hillMove = hillMove;
  EXT.hillFarPlace = () => { const held = HELP.liveTowns().map(pl => pl.name); const far = n => held.reduce((m, h) => Math.min(m, EXT.placeDist(n, h)), 99);
    const c = Object.values(W.places).filter(pl => !pl.swallowed && !pl.holder).map(pl => [pl.name,
      far(pl.name) + ((pl.hab || []).some(h => h === 'hills' || h === 'high') ? .5 : 0)]).sort((a, b) => b[1] - a[1]); return c.length ? c[0][0] : W.cata.beastAt; };
  function wreck(pn, how) { const pl = W.places[pn]; if (!pl || pl.swallowed) return; const lost = Math.round((pl.size || 0) * (.2 + kr() * .3));
    pl.size = Math.max(100, (pl.size || 0) - lost); if (pl.walls) pl.walls = 0; const f = W.factions[pl.holder]; if (f) f.grain = Math.round((f.grain || 0) * .6);
    for (const q of alive().filter(q => q.place === pn && grownUp(q) && kr() < .02).slice(0, 2)) { kill(q, null); fact({ verb: 'cataDied', actor: q.id, place: pn, size: 2, what: W.cata.name }); }
    fact({ verb: 'cataWrecked', place: pn, size: 4, what: W.cata.name, how, lost, fac: pl.holder }); }
  // the coast changes: the sundered or drowned places are lost, and the map is told how to redraw this world's coast
  function mapChange(kind, c) { const at = W.places[c.place]; W.cata.map = { kind, at: c.place, x: at.x, y: at.y };
    const victims = kind === 'sundering' ? [c.place, ...nbrs(c.place).filter(n => W.places[n].coast).slice(0,
      1 + Math.floor(kr() * 3))] : held().filter(pl => pl.coast && kr() < .45).map(p => p.name).concat([c.place]);
    const doomed = [...new Set(victims)]; for (const pn of doomed) lose(pn, kind === 'sundering' ? 'torn away into the sea' : 'drowned under the risen sea', doomed);
    W.cata.map.lost = W.cata.lost.map(pn => ({ name: pn, x: W.places[pn].x, y: W.places[pn].y })); }

  // ---------------- the condition, year after year ----------------
  function spread() { const X = W.cata, d = KINDS[X.kind]; if (!d.zone || !X.active) return;
    // how much it can take: about a third of the towns in an ordinary world, more as the slider rises; three always survive
    X.total = X.total || Object.values(W.places).filter(pl => !pl.swallowed || pl.swallowedBy === X.name).length;
    const cap = Math.min(X.total - 3, Math.round(X.total * Math.min(.8, .33 * Math.sqrt(KC))));
    if (X.lost.length >= cap) { if (!X.held) { X.held = W.year; const front = Object.keys(X.edge).filter(pn => W.places[pn] && !W.places[pn].swallowed);
      fact({ verb: 'cataHeld', place: front[0] || null, places: front, size: 5, what: X.name, zone: X.zone, order: X.order && X.order.name }); }
      for (const pn of Object.keys(X.edge)) X.edge[pn] = Math.min(X.edge[pn], 9); }
    const o = X.order; if (o && W.year >= o.y) o.str = Math.min(10, o.str + .2);
    for (const [pn, v] of Object.entries(X.edge)) { const pl = W.places[pn]; if (!pl || pl.swallowed) { delete X.edge[pn]; continue; }
      const walls = (pl.walls || 0) * .12; const nv = v + d.rate * .45 * KC ** .5 * (.5 + kr()) * (1 - walls) * (1 - (o ? o.str : 0) / 16) * (X.weak && W.year < X.weak ? .3 : 1); X.edge[pn] = nv;
      // its creatures come out of it: the towns at its edge bleed
      if (pl.holder && kr() < .25) { const lost = Math.round((pl.size || 0) * (.02 + kr() * .05)); pl.size = Math.max(50, (pl.size || 0) - lost);
        const v2 = alive().filter(q => q.place === pn && grownUp(q) && kr() < .01)[0]; if (v2) kill(v2, null);
        X.strY = X.strY || {}; if ((v2 || kr() < .3) && W.year - (X.strY[pn] || -99) >= 6) { X.strY[pn] = W.year;
          fact({ verb: 'cataStrike', place: pn, size: 3, what: X.name, creature: X.creature, lost, victim: v2 ? v2.id : undefined, fac: pl.holder, v: Math.floor(kr() * 4) }); } }
      if (nv >= 10 && X.lost.length < cap) { lose(pn, 'overrun'); for (const n of nbrs(pn)) if (!X.edge[n]) X.edge[n] = 2 + kr() * 2; } }
  }
  function responses() { const X = W.cata; if (!X.active && !X.lingering) return;
    const threatened = held().filter(pl => (X.edge[pl.name] || 0) >= 4 || (X.kind === 'waking' && EXT.placeDist(pl.name,
      X.beastAt) <= 1) || (X.kind === 'fleet' && pl.coast) || (X.kind === 'plague' && (X.changed || []).some(c => EXT.placeDist(pl.name, c) <= 1)));
    for (const pl of threatened) { const f = W.factions[pl.holder]; if (!f || f.name === X.invader || f.name === X.changedFac) continue;
      if (W.year - (f.wallY || -99) >= 15 && W.year - (X.wallY || -99) >= 4 && (X.walls || 0) < 10 && kr() < .2 && (pl.walls || 0) < 3) { X.wallY = W.year; X.walls = (X.walls || 0) + 1;
        f.wallY = W.year; pl.walls = (pl.walls || 0) + 1; f.coin = Math.max(0, f.coin - DAY * 600); fact({ verb: 'cataWalls', fac: f.name, actor: f.leader, place: pl.name, size: 3, what: X.name }); }
      if (W.year - (f.lawY || -99) >= 60 && W.year - (X.lawY || -99) >= 5 && (X.laws || 0) < 6 && kr() < .1) { f.lawY = W.year; X.lawY = W.year; X.laws = (X.laws || 0) + 1;
        const LAW = { rift: 'no one may go within sight of the Riftlands after dark', risen: 'every dead body is burned before sundown', wildmagic: 'no one may work magic without a licence',
        silence: 'old wards and charms must be handed in to be broken', plague: 'the changed may not enter the town', engines: 'no one may build an engine of any kind',
        god: 'every household keeps the new rites', fleet: 'every grown man keeps a spear by the door', longdark: 'grain is shared out by the council, not sold',
        waking: 'no one may dig deeper than a well', sundering: 'no one may build on the cliffs', drowning: 'no one may build below the high-water stones' }[X.kind];
        fact({ verb: 'cataLaw', fac: f.name, actor: f.leader, place: pl.name, size: 3, what: X.name, law: LAW }); (W.changes = W.changes || []).push({ y: W.year, fac: f.name, what: LAW }); } }
    // refugees from what was lost: taken in, or turned away
    if (X.lost.length && W.year - (X.lastLostY || X.y) <= 5 && W.year - (X.refY || -99) >= 4 && kr() < .3) { X.refY = W.year; const pl = kp(held().filter(pl => !threatened.includes(pl)));
      const f = pl && W.factions[pl.holder]; if (f) { const yes = kr() < .6 * (leaderOf(f) ? leaderOf(f).vals.mercy || 1 : 1);
      fact({ verb: yes ? 'cataRefugeesTaken' : 'cataRefugeesTurned', fac: f.name, actor: f.leader, place: pl.name, size: 3, what: X.name, from: X.lost[X.lost.length - 1] });
      if (yes) pl.size = (pl.size || 0) + 150; } }
    // the order of wardens is founded, begs, and holds
    if (X.order && W.year === X.order.y) fact({ verb: 'cataOrder', place: kp(threatened.map(p => p.name)) || null, size: 4, what: X.name, order: X.order.name });
    // a cult embraces it
    if (X.cultName && !X.cult && W.year - X.y >= 4 && kr() < .3) { const lead = kp(alive().filter(q => grownUp(q) && !isHead(q) && (q.vals.piety || 1) > 1.1));
      if (lead) { X.cult = { name: X.cultName, lead: lead.id }; fact({ verb: 'cataCult', actor: lead.id, place: lead.place, size: 4, what: X.name, cult: X.cultName }); } }
    // raiders prey on the survivors
    if (['rift', 'risen', 'wildmagic', 'engines', 'longdark', 'waking', 'sundering', 'drowning',
      'plague'].includes(X.kind) && W.year - X.y <= 40 && W.year - (X.raidY || -99) >= 12 && kr() < .25 * K.crime) { X.raidY = W.year; const pl = kp(held());
      if (pl) { const lost = Math.round((pl.size || 0) * .03); pl.size -= lost; fact({ verb: 'cataRaiders', place: pl.name, size: 3, what: X.name, fac: pl.holder }); } }
    // some leave the island altogether
    if (X.lost.length >= 3 && W.year - (X.exodusY || -99) >= 20 && kr() < .2) { X.exodusY = W.year; const f = kp(facs().filter(f => f.places.length && f.name !== X.invader));
      if (f) { const n = Math.round(f.size * .15); f.size -= n; fact({ verb: 'cataExodus', fac: f.name, actor: f.leader, place: f.places[0], size: 4, what: X.name, count: n }); } }
  }
  function kindYear() { const X = W.cata;
    if (X.kind === 'longdark') { for (const f of facs()) f.grain = Math.round((f.grain || 0) * .8); if (kr() < .25) fact({ verb: 'cataDarkYear', place: null, size: 3, what: X.name });
      if (W.year >= X.until) { X.active = false; X.ended = W.year; X.endHow = 'cleared'; fact({ verb: 'cataEnded', place: null, size: 6, what: X.name, how: 'the sun came back' }); } }
    if (X.kind === 'waking') { if (!(X.ledUntil > W.year) && kr() < .5) { const ns = nbrs(X.beastAt); const wt = n => { const pl = W.places[n];
      return (pl.holder ? 1 : .3) + (pl.walls || 0) * 1.5 + ((pl.hab || []).some(h => h === 'hills' || h === 'high') ? .8 : 0); };
        let r = kr() * ns.reduce((t, n) => t + wt(n), 0), next = null; for (const n of ns) { if ((r -= wt(n)) < 0) { next = n; break; } } if (next) hillMove(next, 0, false); }
      if (W.year >= X.until) { X.active = false; X.ended = W.year; X.endHow = 'slept';
        fact({ verb: 'cataEnded', place: X.beastAt, size: 6, what: X.name, how: `it lay down near ${X.beastAt} and slept again; no one knows for how long` }); } }
    if (X.kind === 'plague' && (X.changed || []).length < Math.max(2, Math.round(Object.keys(W.places).length * Math.min(.8,
      .4 * Math.sqrt(KC)))) && kr() < .12) { const cand = kp(held().filter(pl => pl.holder !== X.changedFac && !(X.changed || []).includes(pl.name) && (X.changed
      || []).some(c => EXT.placeDist(pl.name, c) <= 1))); if (cand) { X.changed.push(cand.name);
      fact({ verb: 'cataChangedSpread', place: cand.name, size: 4, what: X.name, fac: cand.holder, v: Math.floor(kr() * 3) });
      if (kr() < .35 && W.factions[X.changedFac] && !W.factions[X.changedFac].gone) take(W.factions[X.changedFac], cand.name); } }
    if (X.kind === 'god' && X.by && P(X.by) && P(X.by).died) { X.active = false; X.ended = W.year; X.endHow = 'the prophet died';
      fact({ verb: 'cataEnded', place: X.at, size: 5, what: X.name, how: `after ${full(P(X.by))} died, the god was not heard from again, and ${X.theocracy} were only a sect among others` }); return; }
    if (X.kind === 'god' && W.factions[X.theocracy] && !W.factions[X.theocracy].places.length) { X.homeless = X.homeless || W.year; if (W.year - X.homeless >= 10) { X.active = false;
      X.ended = W.year; X.endHow = 'the Chosen lost their last town';
      fact({ verb: 'cataEnded', place: X.at, size: 5, what: X.name, how: `${X.theocracy} had lost their last town, and the god was not heard from again` }); return;
      } } else if (X.kind === 'god') X.homeless = null;
    if (X.kind === 'god' && (!W.factions[X.theocracy] || W.factions[X.theocracy].gone)) { X.active = false; X.ended = W.year; X.endHow = 'the Chosen scattered';
      fact({ verb: 'cataEnded', place: X.at, size: 5, what: X.name, how: `${X.theocracy} broke apart, and the god was not heard from again` }); return; }
    if (X.kind === 'god' && kr() < .25) { const th = W.factions[X.theocracy]; const t = th && kp(facs().filter(f => f !== th && f.places.length));
      if (t) { if (kr() < .5) { const pn = kp(t.places); siege(th, W.places[pn], ['the god had spoken']);
      } else fact({ verb: 'cataHeresy', fac: t.name, tfac: th.name, place: t.places[0], size: 3, what: X.name }); } }
    if (X.kind === 'fleet' && kr() < .3) { const inv = W.factions[X.invader];
      if (inv && !inv.gone) { const tgt = held().filter(pl => pl.holder !== inv.name && inv.places.some(p => EXT.placeDist(p, pl.name) <= 1)).sort(() => kr() - .5)[0];
      if (tgt) siege(inv, tgt, ['they had come to take land']); if (W.year - X.y >= 40 && kr() < .1) { X.active = false; X.ended = W.year; X.endHow = 'settled';
      fact({ verb: 'cataEnded', place: inv.places[0] || null, size: 5, what: X.name, how: `${inv.name} stopped calling themselves strangers, and stayed` }); } } else { X.active = false;
      X.ended = W.year; X.endHow = 'broken';
      fact({ verb: 'cataEnded', place: X.at, size: 6, what: X.name, how: `${X.invader} was broken, and what was left of the host melted into the island's towns` }); } }
    if (X.kind === 'silence' && W.year - X.y <= 40 && W.year - (X.silY || -99) >= 10 && kr() < .3) { X.silY = W.year; X.silN = (X.silN || 0) + 1;
      fact({ verb: 'cataSilenceYear', place: kp(held()).name, size: 2, what: X.name, v: X.silN % 4 }); }
  }
  // ending it: someone tries (the life goal 'sealIt' asks EXT.cataSeal); a working at the site, or a great ward
  EXT.cataSeal = (p, success) => { const X = W.cata; if (!X || !X.active) return false; if (success) { X.active = false; X.ended = W.year; X.endHow = 'sealed'; X.sealedBy = p.id;
    fact({ verb: 'cataEnded', actor: p.id, place: X.at, size: 7, what: X.name, how: `${full(p)} sealed it` }); if (X.zone) X.lingering = true; return true; } X.weak = W.year + 5; return false; };
  // a villain's great working can bring one about on purpose (one at a time: never while another is in the world)
  EXT.cataPossible = kind => !W.cata && !!KINDS[kind];
  EXT.cataTrigger = (kind, actor, place, why, text) => { if (W.cata || !KINDS[kind] || !W.places[place] || W.places[place].swallowed) return false; const d = KINDS[kind];
    const keep = d.text; if (text) d.text = () => text; fire(kind, { actor, place, why, helpers: [], deliberate: true }); d.text = keep; W.cata.byVillain = actor ? actor.id : null; return true; };
  EXT.cataSealable = () => { const X = W.cata; return !!(X && X.active && ['rift', 'risen', 'wildmagic'].includes(X.kind)); };

  HOOKS.economy.push(() => {
    if (W.season !== 2) return;
    if (!W.cata && plan && W.year >= plan.from) {
      let kind = plan.kind, c = KINDS[kind].cause();
      if (!c && W.year >= Math.max(plan.from + 25, 440)) { for (const k of plan.alt.sort(() => kr() - .5)) { const cc = KINDS[k].cause(); if (cc) { kind = k; c = cc; break; } } }
      if (c && W.places[c.place] && kr() < .25 + (W.year - plan.from) * .02) fire(kind, c);
      return; }
    if (!W.cata) return;
    if (W.cata.active) { spread(); kindYear(); }
    creatures();
    if (!W.cata.active && !W.cata.beastsEnded && W.cata.ended && W.cata.endHow !== 'the land never came back') { W.cata.beastsEnded = true; creaturesEnd(W.cata.endHow); }
    responses();
  });
})();
