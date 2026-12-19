// Domains (Laz, Dec 2026: fuller worlds). What a lord's land is made of beyond the towns, each part with a reason in the history:
//  - keeps: raised on high ground by a house when a border, a crossing, a mine or raids give it cause; held by a lesser house
//    sworn to a power (often a new house, raised up for it); kept, turned, taken, besieged or burned as the towns around change hands
//  - villages: the farms and hamlets that feed a town (begun in the broad history); new ones are cleared as a town grows,
//    raids and sieges burn them, and burned ones are often settled again
//  - outlaw bands: the island's bandits, smugglers, slavers and cults keep a hideout in the wild (or the ruin they made a lair)
//  - the island's powers: when a large power holds far towns and the island has few powers left, a sworn house or a far
//    town's leading family breaks away (never more than one every few years)
// Own dice, so nothing else in the history shifts because of it.
(() => {
  let ds = (SEED * 48271 + 977) % 2147483647 || 1; const R = () => ((ds = (ds * 16807) % 2147483647) / 2147483647);
  const rp = a => a.length ? a[Math.floor(R() * a.length)] : null; const cap = s => s.replace(/^./, c => c.toUpperCase());
  const fs = require('fs'); const SJ = (() => { for (const f of [__dirname + '/../worldmap/sites.json', __dirname + '/sites.json']) if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f,
    'utf8')); return { cell: .875, sites: [] }; })(); const MI = SJ.cell;
  const HEIGHTS = SJ.sites.filter(s => s.kind === 'height'), FARMS = SJ.sites.filter(s => s.kind === 'farm'), WILD = SJ.sites.filter(s => ['height', 'timber', 'stone', 'salt',
    'ore'].includes(s.kind));
  const CROSS = SJ.sites.filter(s => ['crossing', 'falls'].includes(s.kind)), ORE = SJ.sites.filter(s => ['ore', 'stone'].includes(s.kind));
  const facs = () => Object.values(W.factions).filter(f => !f.gone && f.places.length);
  const dmi = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * MI;
  const town = n => W.places[n];
  const livePl = () => Object.values(W.places).filter(p => p.holder && !p.swallowed && p.x != null);
  const grown = q => q && !q.died && !q.captive && !q.away && age(q) >= PEOPLES[q.people].adult;
  const recent = (verbs, yrs, pn) => HELP.recent(verbs, yrs, pn);
  W.keeps = W.keeps || []; W.bands = W.bands || []; W.villages = W.villages || [];
  const usedN = new Set([...Object.keys(W.places), ...W.villages.map(v => v.name)]);
  const siteFree = (s, gap) => !livePl().some(p => dmi(p, s) < gap) && !W.keeps.some(k => k.state !== 'ruin' && dmi(k, s) < gap) && !W.villages.some(v => !v.gone && dmi(v,
    s) < 3) && !W.bands.some(b => !b.end && b.x != null && dmi(b, s) < 3);

  // ---- names
  const KPRE = ['Grey', 'Moon', 'Spear', 'Thorn', 'Ember', 'Cairn', 'Crag', 'Wind', 'Iron', 'Bramble', 'Lantern', 'Ridge', 'Cloud', 'Barrow', 'Stark', 'High', 'Old', 'Watch', 'Black',
    'Hollow', 'Red', 'Ash', 'Slate', 'Reed', 'Storm', 'Shell', 'Spur', 'Cinder', 'Flint', 'Holly'];
  const KSUF = ['watch', 'hold', 'keep', 'tower', 'mote', 'ward', 'burh', 'gard', 'crest', 'scar'];
  const taken = n => usedN.has(n) || !!W.places[n] || W.keeps.some(k => k.name === n) || W.villages.some(v => v.name === n);
  const keepName = people => { for (let i = 0; i < 200; i++) { const n = rp(KPRE) + rp(KSUF);
    if (!taken(n) && !taken(n.replace(/(watch|ward)$/, 'light')) && !/(.)\1\1/.test(n) && !/^(watch|ward|hold|keep|tower|crest|scar)/i.test(n.slice(0,
    n.length - 4)) && !/^Watch/.test(n) && !/^Duskwing.*light$/.test(n)) { usedN.add(n); return people === 'Horaro' ? n.replace(/(watch|ward)$/, 'light') : n; } } return 'the Keep of ' + W.year; };
  const VPRE = ['Ash', 'Birch', 'Bram', 'Chitter', 'Dun', 'Elm', 'Fern', 'Slink', 'Heath', 'Hazel', 'Shell', 'Kettle', 'Lamp', 'Lea', 'Mill', 'Moss', 'Nether', 'Bean', 'Pen', 'Rock',
    'Sedge', 'Sorrel', 'Thorn', 'Wick', 'Yarrow', 'Clay', 'Cress', 'Dock', 'Blue', 'Gorse', 'Hay', 'Marl', 'Nut', 'Pod', 'Rush', 'Sallow', 'Tansy', 'Whin', 'Barrow', 'Bent', 'Brook',
    'Ditch', 'Glow', 'Hollin', 'Kiln', 'Linden', 'Mallow', 'Orchard', 'Pool', 'Quern', 'Ridge', 'Sweet', 'Teasel', 'Withy', 'Bracken', 'Cowl', 'Ember', 'Furrow', 'Gleaning', 'Harrow'];
  const VSUF = ['ley', 'by', 'thorpe', 'ton', 'cote', 'hope', 'low', 'worth', 'hay', 'stoke', 'den', 'well', 'bury', 'croft', 'hithe', 'more', 'side', 'end', 'stow', 'wold'];
  const villageName = people => { if (people === 'Horaro') { for (let i = 0; i < 60; i++) { const n = oldName('Horaro') + rp(['ne', 'we', 'lo', 'hi']); if (!taken(n)) { usedN.add(n); return n; } } }
    for (let i = 0; i < 300; i++) { const n = rp(VPRE) + rp(VSUF); if (!taken(n)) { usedN.add(n); return n; } } return rp(VPRE) + rp(VSUF) + ' Green'; };
  const BA = ['Hollow', 'Red', 'Grey', 'Marsh', 'Hill', 'Black', 'Thorn', 'Night', 'Ash', 'Cut', 'Lean', 'Broken', 'Last', 'Low', 'Salt', 'Smoke'], BN = { bandit: ['Knives', 'Ridgehounds',
    'Hands', 'Rags', 'Brothers', 'Spears'] /* no real-world animals (Laz) */, smuggler: ['Keels', 'Lanterns', 'Oars', 'Nets'], slaver: ['Chains', 'Hooks', 'Ropes'], cult: ['Choir', 'Circle',
    'Watchers', 'Faithful'], raider: ['Riders', 'Blades', 'Torches'] };
  const bandName = kind => { const nouns = BN[kind] || BN.bandit; for (let i = 0; i < 80; i++) { const n = `the ${rp(BA)} ${rp(nouns)}`; if (!usedN.has(n)) { usedN.add(n); return n;
    } } return `the ${rp(BA)} ${rp(nouns)} of ${W.year}`; };
  const hl = h => /^of the /.test(h) ? 'the house ' + h : / Line$/.test(h) ? 'the ' + h : 'the ' + h + ' house';
  const freeHouse = people => { const used = new Set(alive().map(p => p.house)); for (const k of W.keeps) used.add(k.house);
    return PEOPLES[people].houses.find(h => !used.has(h) && R() < .35) || PEOPLES[people].houses.find(h => !used.has(h)) || null; };

  // ---- a lesser house raised up to hold a keep: a head, a spouse, grown and young children
  function swornHouse(f, home) {
    const people = f.people, pp = PEOPLES[people], house = freeHouse(people); if (!house) return null;
    const sex = pp.leaderSex || (R() < .5 ? 'M' : 'F');
    const head = makePerson({ people, faction: f.name, place: home, house, sex, born: W.year - Math.floor(pp.life * (.35 + R() * .25)), coin: DAY * 400, estate: 20 + R() * 30,
      retainers: 6 + Math.floor(R() * 8), role: 'head' });
    const sp = makePerson({ people, faction: f.name, place: home, house, sex: sex === 'F' ? 'M' : 'F', born: head.born + Math.floor(R() * 10 - 5) }); head.spouse = sp.id; sp.spouse = head.id;
    const n = 1 + Math.floor(R() * 3), span = Math.max(0, Math.min(pp.adult * 1.6, W.year - head.born - pp.adult)); for (let i = 0; i < n;
      i++) { const c = makePerson({ people, faction: f.name, place: home, house, born: W.year - Math.floor(R() * span), /* no child within an adult's age of the parent */ parents: [head.id,
      sp.id], coin: DAY * 20, estate: 3 }); head.children.push(c.id); sp.children.push(c.id); }
    head.sworn = f.name; return head;
  }

  // ---- keeps
  const KEEP_TARGET = 18; /* across the island by the present, so wars, gifts of land and loss keep it moving */
  function raiseKeeps() {
    if (W.season !== 1) return; const standing = W.keeps.filter(k => k.state !== 'ruin').length;
    const rate = .05 * (W.year < 330 ? .7 : 1) * (standing < KEEP_TARGET * (W.year - 280) / 170 ? 1.6 : standing > KEEP_TARGET ? .25 : 1);
    for (const f of facs().sort((a, b) => a.name < b.name ? -1 : 1)) {
      if (R() >= rate * (1 + Math.min(4, f.places.length) / 3)) continue;
      const cost = Math.round(taxYear(f) * .5); if (f.coin < cost * 1.3) continue;
      const mine = f.places.map(town).filter(p => p && p.x != null); if (!mine.length) continue;
      let best = null;
      for (const s of HEIGHTS) { if (s.taken || !siteFree(s, 5)) continue; const near = mine.filter(p => dmi(p, s) <= 22).sort((a, b) => dmi(a, s) - dmi(b, s))[0]; if (!near) continue;
        const foes = livePl().filter(p => p.holder !== f.name && dmi(p, s) <= 32);
          const foeT = foes.sort((a, b) => (peek(f.name, b.holder).griev - peek(f.name, a.holder).griev) || dmi(a, s) - dmi(b, s))[0];
        const raids = recent(['raid', 'cattleRaid', 'menaceRaid', 'placeTaken', 'hvWarlordRaid', 'cataRaiders', 'siege'], 12, near.name);
        const cross = CROSS.find(c => dmi(c, s) <= 9), ore = ORE.find(c => dmi(c, s) <= 9);
        const why = foeT && (f.wars.has(foeT.holder) || peek(f.name, foeT.holder).griev >= 2) ? { k: 'border', t: `to watch the border with ${foeT.holder}`, w: 3 + peek(f.name,
          foeT.holder).griev * .3 }
          : raids.length ? { k: 'raids', t: `after the raids on ${near.name}`, w: 2.5, cause: raids[raids.length - 1].id }
          : cross ? { k: 'crossing', t: `to hold the ${cross.kind === 'falls' ? 'road by the falls' : 'river crossing'} near ${near.name}`, w: 1.6 }
          : ore ? { k: 'mine', t: `to guard the ${ore.kind === 'ore' ? 'mines' : 'quarries'} above ${near.name}`, w: 1.4 }
          : foeT ? { k: 'edge', t: `on the edge of ${f.name}'s land, facing ${foeT.name}`, w: 1.1 } : { k: 'seat', t: `as the seat of a house of ${f.name}`, w: .6 };
        const sc = why.w * (1 + R() * .5) / (1 + dmi(near, s) / 15); if (!best || sc > best.sc) best = { s, near, why, sc }; }
      if (!best) continue;
      // who holds it: usually a new lesser house raised up for it; sometimes a house already sworn that holds no town
      const idle = alive().filter(q => q.faction === f.name && q.role === 'head' && grown(q) && !q.keep && f.leader !== q.id && !f.places.some(pn => town(pn).lord === q.id));
      const old = idle.length && R() < .3 ? rp(idle) : null; const lord = old || swornHouse(f, best.near.name); if (!lord) continue;
      f.coin -= cost; best.s.taken = true;
      const k = { id: 'k' + W.keeps.length, name: keepName(f.people), x: best.s.x, y: best.s.y, what: best.s.what, near: best.near.name, holder: f.name, house: lord.house, lord: lord.id,
        built: W.year, by: lord.id, why: best.why.t, reason: best.why.k, state: 'standing', history: [`raised in ${W.year} by ${full(lord)}, ${best.why.t}`] };
      W.keeps.push(k); lord.keep = k.id;
      fact({ verb: 'keepRaised', actor: lord.id, fac: f.name, place: best.near.name, size: 3, cause: best.why.cause, keep: k.name,
        text: `${full(lord)} raised a keep, ${k.name}, on ${best.s.what} near ${best.near.name}, ${best.why.t}.${old ? '' : ` ${cap(hl(lord.house))} was raised up to hold it, sworn to ${f.name}.`}` });
    }
  }
  function keepFates() {
    if (W.season !== 3) return;
    for (const k of W.keeps) { if (k.state === 'ruin') { if (W.year - k.ruinY >= 25 && R() < .03) { const f = W.factions[town(k.near) && town(k.near).holder];
      if (f && !f.gone && f.coin > taxYear(f) * .4) { const lord = swornHouse(f, k.near); if (lord) { f.coin -= Math.round(taxYear(f) * .3); k.state = 'standing'; k.holder = f.name;
      k.house = lord.house; k.lord = lord.id; lord.keep = k.id; k.history.push(`rebuilt in ${W.year} by ${full(lord)}`);
      fact({ verb: 'keepRebuilt', actor: lord.id, fac: f.name, place: k.near, size: 2, text: `${full(lord)} rebuilt the burned keep of ${k.name} near ${k.near}.` }); } } } continue; }
      // the lord dies: the house's next grown member holds it, or the power gives it to another house
      const lord = P(k.lord); if (!lord || lord.died || lord.faction !== k.holder) { const heir = alive().filter(q => q.house === k.house && q.faction === k.holder && grown(q)).sort((a,
        b) => a.born - b.born)[0];
        if (heir) { k.lord = heir.id; heir.keep = k.id; k.history.push(`passed to ${full(heir)} in ${W.year}`); }
        else { const f = W.factions[k.holder]; const other = f && !f.gone && alive().filter(q => q.faction === f.name && q.role === 'head' && grown(q) && !q.keep && f.leader !== q.id)[0];
          if (other) { k.lord = other.id; k.house = other.house; other.keep = k.id;
          k.history.push(`given to ${hl(other.house)} in ${W.year}, when ${lord && lord.house ? hl(lord.house) : 'the old line'} ran out`); } else { k.lord = null;
          k.history.push(`had no lord after ${W.year}, when ${lord && lord.house ? hl(lord.house) : 'its house'} died out`); } } }
      const t = town(k.near), f = W.factions[k.holder];
      if (k.state === 'empty') { if (t && t.holder && W.factions[t.holder] && R() < .15) { const nf = W.factions[t.holder], nl = swornHouse(nf, t.name); if (nl) { k.state = 'standing';
        k.holder = nf.name; k.house = nl.house; k.lord = nl.id; nl.keep = k.id; k.history.push(`taken over by ${nf.name} in ${W.year} and given to ${hl(nl.house)}`); } } continue; }
      if (!t || t.swallowed || !t.holder) { const n2 = livePl().filter(p => dmi(p, k) <= 24).sort((a, b) => (b.holder === k.holder) - (a.holder === k.holder) || dmi(a, k) - dmi(b, k))[0];
        if (n2) { k.history.push(`watched over ${n2.name} from ${W.year}, after ${k.near} ${t && t.swallowed ? 'was lost' : 'was emptied'}`); k.near = n2.name;
          } else { k.history.push(`left empty in ${W.year}, when ${k.near} was gone`); k.state = 'empty'; k.holder = null; k.lord = null; } continue; }
      if (f && !f.gone && !f.places.length && !(t.holder === f.name)) { k.history.push(`given up by ${f.name} in ${W.year}, when they held no town`); k.state = 'empty'; k.holder = null;
        k.lord = null; continue; }
      if (!k.lord) { k.lordlessY = k.lordlessY || W.year; if (W.year - k.lordlessY >= 6) { k.history.push(`left without a lord, and empty, by ${W.year}`); k.state = 'empty'; k.holder = null;
        continue; } } else k.lordlessY = null;
      if ((!f || f.gone) && !(t && t.holder && W.factions[t.holder])) { k.history.push(`left empty in ${W.year}, when ${k.holder || 'its holders'} were gone`); k.state = 'empty';
        k.holder = null; k.lord = null; continue; }
      // the town it guards has changed hands
      if (t && t.holder && t.holder !== k.holder && W.factions[t.holder] && (!f || f.gone || !f.places.some(pn => town(pn) && dmi(town(pn), k) <= 22))) {
        const nf = W.factions[t.holder], L0 = P(k.lord), r = R();
        if (r < .4 && L0 && !L0.died && !L0.captive) { for (const q of alive().filter(q => q.house === k.house && q.faction === k.holder)) { q.prevFaction = q.faction; q.faction = nf.name;
          } ALIVE = null; k.history.push(`${hl(k.house)} swore to ${nf.name} in ${W.year}, after ${t.name} fell`);
          fact({ verb: 'keepTurned', actor: L0.id, fac: nf.name, tfac: k.holder, place: t.name, size: 3,
          text: `With ${t.name} lost, ${full(L0)} swore ${k.name} to ${nf.name} rather than hold out alone.` }); k.holder = nf.name; }
        else if (r < .75 || (t.termsY || -9) >= W.year - 1) { /* a town given up on terms is not burned */ k.history.push(`taken by ${nf.name} in ${W.year}`);
          if (L0 && !L0.died && R() < .4) kill(L0, null); const nl = swornHouse(nf, t.name);
          fact({ verb: 'keepTaken', actor: nl ? nl.id : nf.leader, fac: nf.name, tfac: k.holder, place: t.name, size: 4,
          text: `${cap(nf.name)} took ${k.name}, the keep above ${t.name}${L0 && L0.died ? `; ${full(L0)} died in its defence` : ''}.${nl ? ` It was given to ${hl(nl.house)}.` : ''}` });
          k.holder = nf.name; if (nl) { k.house = nl.house; k.lord = nl.id; nl.keep = k.id; } else k.lord = null; }
        else { k.state = 'ruin'; k.ruinY = W.year; k.history.push(`burned in ${W.year} when ${t.name} fell to ${nf.name}`);
          fact({ verb: 'keepBurned', actor: nf.leader, fac: nf.name, tfac: k.holder, place: t.name, size: 3,
          text: `${k.name}, the keep above ${t.name}, was burned when the town fell to ${nf.name}.` }); }
        continue; }
      // war: an enemy close by may try it
      if (f && !f.gone) for (const e of [...f.wars]) { const ef = W.factions[e]; if (!ef || ef.gone || !ef.places.some(pn => town(pn) && dmi(town(pn), k) <= 28) || R() >= .1) continue;
        const hold = R() < .62; const L0 = P(k.lord);
        if (hold) { k.history.push(`held against ${ef.name} in ${W.year}`);
          fact({ verb: 'keepHeld', actor: L0 ? L0.id : f.leader, fac: f.name, tfac: ef.name, place: k.near, size: 3,
          text: `${cap(ef.name)} laid siege to ${k.name}, but ${L0 ? full(L0) : 'its garrison'} held it.` }); }
        else { const nl = swornHouse(ef, ef.places[0]); k.history.push(`taken by ${ef.name} in ${W.year}`);
          fact({ verb: 'keepTaken', actor: nl ? nl.id : ef.leader, fac: ef.name, tfac: f.name, place: k.near, size: 4,
          text: `${cap(ef.name)} took ${k.name} from ${f.name} by siege.${nl ? ` It was given to ${hl(nl.house)}.` : ''}` }); if (L0 && !L0.died && R() < .5) kill(L0, null);
          k.holder = ef.name; if (nl) { k.house = nl.house; k.lord = nl.id; nl.keep = k.id; } else k.lord = null; }
        break; }
    }
  }

  // ---- villages
  function villages() {
    if (W.season !== 2) return;
    for (const v of W.villages) { if (v.gone) continue; const t = town(v.town);
      if (!t || t.swallowed || !t.holder) { const n = livePl().filter(p => p.holder === v.holder && dmi(p, v) <= 16).sort((a, b) => dmi(a, v) - dmi(b, v))[0];
        if (n) { v.notes.push(`fed ${n.name} from ${W.year}, after ${v.town} ${t && t.swallowed ? 'was lost' : 'was emptied'}`); v.town = n.name; } else { v.gone = true;
          v.notes.push(`left empty in ${W.year} with ${v.town}`); } continue; }
      const kp = v.keep && W.keeps.find(k => k.id === v.keep); if (kp) { if (kp.state !== 'standing' && !v.burned && R() < .5) { v.burned = W.year;
        v.notes.push(`burned with ${kp.name} in ${W.year}`); } if (kp.state !== 'ruin' && v.holder !== kp.holder) { v.notes.push(`went with ${kp.name} to ${kp.holder} in ${W.year}`);
        v.holder = kp.holder; } }
      else if (v.holder !== t.holder) { v.notes.push(`went with ${t.name} to ${t.holder} in ${W.year}`); v.holder = t.holder; }
      if (v.burned && W.year - v.burned >= 8 && R() < .15) { v.burned = null; v.notes.push(`settled again in ${W.year}`); } }
    // raids, sieges and hosts burn villages
    for (const x of recent(['raid', 'cattleRaid', 'menaceRaid', 'placeTaken', 'hvWarlordRaid', 'cataRaiders', 'hostBattle', 'siegeFailed'], 0)) { if (!x.place || x.y !== W.year) continue;
      const v = rp(W.villages.filter(v => v.town === x.place && !v.gone && !v.burned)); if (!v || R() >= .35) continue;
      v.burned = W.year; v.notes.push(`burned in ${W.year}`);
        fact({ verb: 'villageBurned', fac: v.holder, place: x.place, size: 2, cause: x.id, text: `The village of ${v.name}, which fed ${x.place}, was burned in the fighting.` }); }
    // a growing town clears new land
    for (const t of livePl()) { const mine = W.villages.filter(v => v.town === t.name && !v.gone && !v.keep); const want = Math.min(5, Math.floor((t.size || 0) / 800) + 1);
      if (mine.length >= want || R() >= .12) continue;
      const s = rp(FARMS.filter(s => !s.taken && dmi(s, t) <= 15 && dmi(s, t) >= 3 && siteFree(s, 4))); if (!s) continue; s.taken = true;
      const v = { id: 'v' + W.villages.length + 's', name: villageName(t.people), x: s.x, y: s.y, what: s.what, town: t.name, holder: t.holder, founded: W.year, notes: [], gone: false,
        burned: null }; W.villages.push(v);
      if (R() < .4) fact({ verb: 'villageFounded', fac: t.holder, place: t.name, size: 1, text: `Families from ${t.name} cleared ${s.what} and founded the village of ${v.name}.` }); }
    // a keep's lands: one or two villages of its own, held with the keep
    for (const k of W.keeps) { if (k.state !== 'standing') continue; const mine = W.villages.filter(v => v.keep === k.id && !v.gone); if (mine.length >= (k.built % 2 ? 2 : 1) || R() >= .2) continue;
      const s = rp(FARMS.filter(s => !s.taken && dmi(s, k) <= 10 && siteFree(s, 4))); if (!s) continue; s.taken = true; const t = town(k.near);
      W.villages.push({ id: 'v' + W.villages.length + 'k', name: villageName((W.factions[k.holder] || {}).people), x: s.x, y: s.y, what: s.what, town: k.near, keep: k.id, keepName: k.name,
        holder: k.holder, founded: W.year, notes: [`settled under ${k.name}`], gone: false, burned: null }); }
  }
  // farm sites already used by the broad history's villages
  for (const v of W.villages) { const s = FARMS.find(s => s.x === v.x && s.y === v.y); if (s) s.taken = true; }

  // ---- outlaw bands and their hideouts
  const BANDKIND = { bandit: 'bandit', smuggler: 'smuggler', slaver: 'slaver', cult: 'cult', raider: 'raider' };
  function bands() {
    if (W.season !== 4) return;
    const leaders = [...(W.menaces || []).filter(m => !m.end && BANDKIND[m.kind]).map(m => ({ p: P(m.id), kind: m.kind, lair: m.lair })),
      ...alive().filter(q => q.risen === 'bandit').map(q => ({ p: q, kind: 'bandit' }))];
    for (const { p, kind, lair } of leaders) { if (!p || p.died || p.captive || W.bands.some(b => b.founder === p.id)) continue;
      const home = town(p.place) || town((W.factions[p.faction] || { places: [] }).places[0]); if (!home || home.x == null) continue;
      const w = lair && (W.works || []).find(x => x.id === lair);
      const ruin = !w && R() < .35 ? rp((W.works || []).filter(x => (x.state === 'left' || x.state === 'sealed') && !/under the town/.test(x.what) && x.x != null && town(x.town)
        && dmi(town(x.town), home) <= 30 && !W.bands.some(b => !b.end && b.lair === x.id))) : null; const w2 = w || ruin;
      const s = w2 ? null : rp(WILD.filter(s => !s.taken && dmi(s, home) <= 35 && siteFree(s, 5))); if (!w2 && !s) continue; if (s) s.taken = true;
      const b = { id: 'b' + W.bands.length, name: bandName(kind), kind, leader: p.id, founder: p.id, founded: W.year, site: s ? SJ.sites.indexOf(s) : null,
        x: s ? s.x : w2.x != null ? w2.x : (town(w2.town) || home).x, y: s ? s.y : w2.ty != null ? w2.ty : (town(w2.town) || home).y,
        hideout: w2 ? (w2.what.includes(w2.town) ? w2.what.split(',')[0] : `${w2.what.split(',')[0]} near ${w2.town}`) : `${/^a /.test(s.what) ? 'on ' : /flank/.test(s.what) ? 'on the ' : 'in the '}${s.what}, ${Math.round(dmi(s, home))} miles from ${home.name}`, lair: w2 ? w2.id : null, near: home.name, history: [`gathered in ${W.year} by ${full(p)}`] };
      W.bands.push(b); fact({ verb: 'bandFormed', actor: p.id, place: home.name, size: 2,
        text: `${full(p)} gathered ${b.name}, ${kind === 'cult' ? 'a secret circle' : 'a band'} that kept a hideout ${b.lair ? 'in ' : ''}${b.hideout}.` }); }
    const live_b = W.bands.filter(b => !b.end).length;
    if (live_b < 12 && EXT.rise && R() < (live_b < 6 ? .55 : .3)) { const burned = W.villages.filter(v => v.burned && W.year - v.burned <= 6 && W.factions[v.holder]);
      const exiles = alive().filter(q => q.exiledFrom && !q.outlaw && grown(q) && !(q.offices || []).length);
      const bv = rp(burned); const src = bv && R() < .5 ? { f: W.factions[bv.holder],
        why: 'had been burned out of ' + bv.name } : exiles.length ? (q => ({ f: W.factions[q.faction] || W.factions[q.exiledFrom],
        why: `had nothing to go back to after ${full(q)} was exiled` }))(rp(exiles)) : { f: rp(facs()), why: rp(['had gone hungry through a bad year',
        'had come home from the last war with nothing but a spear', 'had been a younger child the hill farms could not feed']) };
      if (src.f && !src.f.gone) { const rr = EXT.rise(src.f, "bandit", src.why); } }
    for (const b of W.bands) { if (b.end) continue; const p = HELP.leaderOf(b);
      if (b.leader && p && !p.died) continue; /* a captive leader's band waits for them */
      if (b.leader) { b.leader = null; if (R() < .6) { b.leaderless = W.year; b.history.push(`went on under a new hand after ${W.year}`); continue; } }
      else if (R() >= .03) continue;
      b.end = W.year; b.history.push(`broke up in ${W.year}`); if (b.site != null) SJ.sites[b.site].taken = false; }
  }

  // ---- the island's powers: a far town or a sworn house breaks away when few powers are left
  let lastBreak = -99;
  function breakaway() {
    if (W.season !== 2 || W.year < 320 || W.year - lastBreak < 6 || !EXT.carve) return;
    const n = facs().length; if (n >= 8 || R() >= (n < 6 ? .35 : .15)) return;
    const big = facs().filter(f => f.places.length >= 3 && !f.player).sort((a, b) => b.places.length - a.places.length)[0]; if (!big) return;
    const seat = town(big.places[0]);
    const far = big.places.slice(1).map(town).filter(p => p && p.x != null && !p.swallowed).sort((a, b) => dmi(b, seat) - dmi(a, seat))[0]; if (!far) return;
    const keepL = W.keeps.filter(k => k.state === 'standing' && k.holder === big.name && P(k.lord) && grown(P(k.lord)) && big.leader !== k.lord && big.heir !== k.lord
      && P(k.lord).faction === big.name && dmi(k, far) <= 20).map(k => P(k.lord))[0];
    const lead = keepL || alive().filter(q => q.faction === big.name && grown(q) && q.place === far.name && big.leader !== q.id && big.heir !== q.id).sort((a, b) => b.coin - a.coin)[0];
      if (!lead) return;
    const nm = EXT.nameFor(lead.people, far.name);
      const why = big.leader && peek(lead.id, big.leader).griev > 3 ? `of an old grudge against ${full(HELP.leaderOf(big))}` : dmi(far,
      seat) > 40 ? `${far.name} lay far from ${seat.name}, and its people saw no reason to keep paying` : rp([`${full(lead)} had more friends in ${far.name} than ${big.name}'s ruler had`,
      `${far.name} had grown rich enough to stand alone`, `${hl(lead.house)} would no longer take orders from ${seat.name}`]);
    EXT.carve(big, [far.name], lead, nm); lastBreak = W.year;
    for (const k of W.keeps) if (k.lord === lead.id) k.holder = nm;
    fact({ verb: 'brokeAway', actor: lead.id, fac: nm, tfac: big.name, place: far.name, size: 5, byFac: nm, harmFaction: big.name,
      text: `${full(lead)} broke ${far.name} away from ${big.name} and founded ${nm}, because ${why}.` });
  }

  HOOKS.economy.push(() => { raiseKeeps(); keepFates(); villages(); bands(); breakaway(); });
})();
