// Settlement ledger (Laz): for every town and settlement, everything built, damaged, destroyed, rebuilt or changed,
// taken straight from the record (no invented damage): each structure with its history and its state in the last year,
// plus the town-wide events (fires, floods, quakes, sacks, raids, swallowing) a map should show the marks of.
// Each structure carries a placement hint for the map builder (where in or around the town it belongs).
function build(W, { P, full, END }) {
  const L = {}; /* place -> { structures: [], events: [] } */
  const at = pn => pn && W.places[pn] ? (L[pn] = L[pn] || { structures: [], events: [] }) : null;
  const who = f => { const p = f.actor && P(f.actor); return p ? full(p) : f.fac || null; };
  let n = 0;
  const add = (pn, s) => { const t = at(pn); if (!t) return null;
    if (s.built != null && s.kind !== 'quarter') { const same = t.structures.find(x => x.kind === s.kind && x.name === s.name && !['gone', 'ruined', 'burned', 'closed',
    'abandoned'].includes(x.state)); if (same) { same.history.push({ y: s.built, what: `enlarged${s.by ? ' by ' + s.by : ''}`, fact: s.fact ?? null }); return same;
    } } const o = { id: 's' + (++n), state: 'standing', history: [], ...s };
    o.history.push({ y: s.built, what: s.builtText || ('built' + (s.by ? ' by ' + s.by : '')), fact: s.fact ?? null }); t.structures.push(o); return o; };
  const find = (pn, test) => { const t = at(pn); return t ? t.structures.filter(x => !['gone', 'ruined'].includes(x.state) && test(x)).pop() : null; };
  const change = (o, y, state, what, fact) => { if (!o) return; if (state) o.state = state; o.history.push({ y, what, fact: fact ?? null }); };
  const event = (pn, y, kind, what, fact, extra) => { const t = at(pn); if (t) t.events.push({ y, kind, what, fact: fact ?? null, ...(extra || {}) }); };
  const WHERE = { tower: 'at the edge of town', well: 'in the town', mill: 'by the water', granary: 'by the fields', granaries: 'by the fields', road: 'the road out of town',
    bridge: 'over the river', walls: 'around the town', harbour: 'on the shore', cisterns: 'under the square', hall: 'in the centre', shrine: 'in the centre', school: 'in the centre',
    hospice: 'in the centre', market: 'in the centre', workshop: 'at the edge of town', memorial: 'in the square', boatyard: 'on the shore', orchard: 'outside the town',
    'road shrine': 'by the road out of town', 'merchants\' hall': 'by the market', 'guild hall': 'in the centre', house: 'among the houses', quarter: 'a quarter of the town',
    work: 'under or near the town' };
  const kindOfText = t0 => { const t = Object.keys(W.places).reduce((x, n) => x.split(n).join(''), String(t0));
    return /granar/.test(t) ? 'granary' : /bridge/.test(t) ? 'bridge' : /harbour/.test(t) ? 'harbour' : /cistern/.test(t) ? 'cisterns' : /walls/.test(t) ? 'walls'
      : /road shrine/.test(t) ? 'road shrine' : /shrine/.test(t) ? 'shrine' : /school/i.test(t) ? 'school' : /market/.test(t) ? 'market' : /tower/.test(t) ? 'tower'
      : /road/.test(t) ? 'road' : /hall/i.test(t) ? 'hall' : /mill/.test(t) ? 'mill' : /well/.test(t) ? 'well' : /cistern/.test(t) ? 'cisterns'
      : /kiln|mill|forge/.test(t) ? 'workshop' : 'building'; };
  const walls = pn => find(pn, s => s.kind === 'walls') || add(pn, { kind: 'walls', name: 'the town walls', built: null, builtText: 'standing before ' + (W.START || 300), where: WHERE.walls });
  const holderAt = (pl, y) => { for (const h of pl.held || []) if (y < h.until) return h.fac; return pl.holder || pl.lastHolder; };
  for (const f of W.facts) {
    const pn = f.place, y = f.y; if (pn && W.places[pn] && W.places[pn].swallowed && W.places[pn].swallowedY != null && y > W.places[pn].swallowedY) continue;
    switch (f.verb) {
      // --- built
      case 'publicWorks': { const k = kindOfText(f.what || ''); if (k === 'walls') { const w = walls(pn);
        change(w, y, 'standing', `${f.what}${f.how === 'credit' ? ' (on borrowed coin)' : ''}`, f.id); break; }
        add(pn, { kind: k, name: String(f.what || '').replace(/^(built|paved|put|raised|dug|rebuilt) /, '').replace(/ (at|over|out of|under|of) .*$/, '') || k, built: y, by: f.fac,
          how: f.how === 'credit' ? 'on borrowed coin' : 'from the treasury', cost: f.amount, where: WHERE[k] || 'in the town', fact: f.id, builtText: f.what }); break; }
      case 'buildHall': { const k = kindOfText(f.what || '');
        add(pn, { kind: k, name: f.what, built: y, by: who(f), how: 'a gift to the town', where: WHERE[k] || 'in the town', fact: f.id }); break; }
      case 'founded': add(pn, { kind: kindOfText(f.what || 'hall') === 'building' ? 'hall' : kindOfText(f.what || 'hall'), name: f.what, built: y, by: who(f), where: WHERE.hall, fact: f.id }); break;
      case 'tradeRouteHall': add(pn, { kind: 'merchants\' hall', name: 'a merchants\' hall', built: y, by: who(f), where: WHERE['merchants\' hall'], fact: f.id }); break;
      case 'shrine': add(pn, { kind: 'shrine', name: `a shrine to ${f.faith}`, faith: f.faith, built: y, by: who(f), where: WHERE.shrine, fact: f.id }); break;
      case 'pilgrimShrine': add(pn, { kind: 'road shrine', name: 'a road shrine', built: y, by: who(f), where: WHERE['road shrine'], fact: f.id }); break;
      case 'memorialRaised': add(pn, { kind: 'memorial', name: `${f.what} for ${f.snap && f.snap.target ? f.snap.target.name : 'the dead'}`, built: y, by: who(f), where: WHERE.memorial,
        fact: f.id }); break;
      case 'schoolFounded': add(pn, { kind: 'school', name: `a school of ${f.art}`, built: y, by: who(f), where: WHERE.school, fact: f.id }); break;
      case 'schoolGrew': change(find(pn, s => s.kind === 'school' && s.name === `a school of ${f.art}`), y, 'standing', 'grew; students came from other towns', f.id); break;
      case 'marketFounded': { add(pn, { kind: 'market', name: 'the market', built: y, by: null, builtText: `grew up${f.what ? ' where ' + f.what + ' had made the way easier' : ''}`,
        where: WHERE.market, fact: f.id }); break; }
      case 'hospiceOpened': add(pn, { kind: 'hospice', name: 'a house for the sick and the poor', built: y, by: who(f), where: WHERE.hospice, fact: f.id }); break;
      case 'hospiceGrew': change(find(pn, s => s.kind === 'hospice' && s.state !== 'gone'), y, 'standing', 'grew', f.id); break;
      case 'hospicePoor': change(find(pn, s => s.kind === 'hospice' && s.state !== 'gone'), y, 'run down', 'ran short of everything', f.id); break;
      case 'hospiceClosed': change(find(pn, s => s.kind === 'hospice' && s.state !== 'gone'), y, 'closed', 'closed', f.id); break;
      case 'workshopOpened': add(pn, { kind: 'workshop', name: `a workshop of ${f.what}`, built: y, by: who(f), where: WHERE.workshop, fact: f.id, owner: f.actor }); break;
      case 'workshopThrived': case 'workshopFamous': change(find(pn, s => s.kind === 'workshop' && s.owner === f.actor), y, 'standing',
        f.verb === 'workshopFamous' ? 'became famous' : 'thrived', f.id); break;
      case 'workshopPassed': change(find(pn, s => s.kind === 'workshop' && s.owner === f.actor), y, null, 'passed to an heir', f.id); break;
      case 'workshopFailed': change(find(pn, s => s.kind === 'workshop' && s.owner === f.actor), y, 'closed', 'failed and closed', f.id); break;
      case 'workshopBurned': case 'workshopArson': change(find(pn, s => s.kind === 'workshop' && s.owner === f.actor), y, 'burned',
        f.verb === 'workshopArson' ? 'burned; arson was claimed' : 'burned in the night', f.id); break;
      case 'workshopRebuilt': change(find(pn, s => s.kind === 'workshop' && s.owner === f.actor), y, 'rebuilt', 'rebuilt with what could be saved', f.id); break;
      case 'orchardPlanted': add(pn, { kind: 'orchard', name: f.what, built: y, by: who(f), where: WHERE.orchard, fact: f.id, owner: f.actor }); break;
      case 'orchardGrown': change(find(pn, s => s.kind === 'orchard' && s.owner === f.actor), y, 'standing', 'came into bearing', f.id); break;
      case 'orchardBurned': change(find(pn, s => s.kind === 'orchard' && s.owner === f.actor), y, 'burned', 'burned by raiders', f.id); break;
      case 'fleetBuilt': add(pn, { kind: 'boatyard', name: 'a boatyard for a new, deeper-keeled boat', built: y, by: who(f), where: WHERE.boatyard, fact: f.id }); break;
      case 'rebuildHomeDone': add(pn, { kind: 'house', name: 'a rebuilt house', built: y, by: who(f), builtText: `rebuilt after ${f.what}, bigger than before`, where: WHERE.house,
        fact: f.id }); break;
      case 'foundedSettlement': add(pn, { kind: 'settlement', name: pn, built: y, by: f.fac, builtText: `founded by ${f.fac} near ${f.near}`, where: 'the whole settlement', fact: f.id }); break;
      // --- walls
      case 'wallsBuilt': case 'cataWalls': change(walls(pn), y, 'standing', f.verb === 'cataWalls' ? `raised higher against ${f.what}` : 'built higher', f.id); break;
      case 'wallsCracked': change(walls(pn), y, 'damaged', `cracked when ${f.beast} walked past`, f.id); break;
      case 'cataHillAte': change(walls(pn), y, 'gone', `eaten down to the footings by ${f.what === 'the Waking' ? 'the Hill That Walks' : f.what}`, f.id); break;
      case 'stormStruck': case 'quakeStruck': if (f.wallsFell) change(walls(pn), y, 'damaged', `broken in ${f.what}`, f.id);
        event(pn, y, f.verb === 'stormStruck' ? 'storm' : 'quake', `${f.what}: about ${f.lost} lost${f.boats ? ', ' + f.boats + ' boats' : ''}`, f.id, { lost: f.lost }); break;
      // --- shrines closed or lost, guild halls changing hands
      case 'closedShrine': for (const pn2 of Object.keys(L)) for (const s of L[pn2].structures) if (s.kind === 'shrine' && s.faith === f.faith && s.state === 'standing' && W.places[pn2]
        && holderAt(W.places[pn2], y) === f.fac) change(s, y, 'closed', `closed by ${f.fac}`, f.id); break;
      case 'shrineLost': change(find(pn, s => s.kind === 'shrine' && s.faith === f.faith), y, 'closed', 'fighting over it; it stayed shut', f.id); break;
      case 'guildHallLost': { let g = find(pn, s => s.kind === 'guild hall' && s.guild === f.rival);
        if (!g) g = add(pn, { kind: 'guild hall', name: `the hall of ${f.rival}`, guild: f.rival, built: null, builtText: 'already standing', where: WHERE['guild hall'] });
        change(g, y, null, `taken over by ${f.guild}`, f.id); g.guild = f.guild; g.name = `the hall of ${f.guild}`; break; }
      // --- town-wide events: fires, floods, sacks, raids, the end of a town
      case 'townFire': { const q = add(pn, { kind: 'quarter', name: f.street, built: null, builtText: 'already standing', where: WHERE.quarter }); change(q, y, 'burned', 'burned', f.id);
        event(pn, y, 'fire', `fire took ${f.street}`, f.id); break; }
      case 'flood': event(pn, y, 'flood', `${f.coastal ? 'the sea' : 'the river'} came over the town; about ${f.lost} lost`, f.id, { lost: f.lost }); break;
      case 'rebuilt': { const q = f.kind === 'fire' ? find(pn, s => s.kind === 'quarter' && s.state === 'burned') : null;
        if (q) change(q, y, 'rebuilt', `rebuilt${f.better ? ', ' + f.better : ''}`, f.id); event(pn, y, 'rebuilt', `rebuilt after the ${f.kind}${f.better ? ', ' + f.better : ''}`, f.id); break; }
      case 'seaStorm': event(pn, y, 'boats lost', `${f.boats} boats lost at sea`, f.id); break;
      case 'placeTaken': event(pn, y, 'taken', `taken by ${f.fac} by force; about ${f.dead} dead`, f.id, { by: f.fac }); break;
      case 'plunder': event(pn, y, 'raided', `raided by ${f.fac}`, f.id, { by: f.fac }); break;
      case 'placeForDebt': event(pn, y, 'changed hands', `handed to ${f.fac} for a debt`, f.id, { by: f.fac }); break;
      case 'placeSold': event(pn, y, 'changed hands', `sold`, f.id); break;
      case 'placeAbandoned': event(pn, y, 'farms abandoned', `the outlying farms given up to ${f.beast}`, f.id); break;
      case 'cataWrecked': event(pn, y, 'wrecked', `${f.what}: ${f.how}; about ${f.lost} lost`, f.id, { lost: f.lost }); break;
      case 'workBegun': add(pn, { kind: kindOfText(f.what || ''), name: f.what, built: null, by: who(f), builtText: `begun by ${who(f)} in ${y}`,
        where: WHERE[kindOfText(f.what || '')] || 'in the town', fact: f.id, state0: 'building' }); { const o = find(pn, x => x.name === f.what); if (o) o.state = 'being built'; } break;
      case 'greatWorkDone': { const o = find(pn, x => x.name === f.what && x.state === 'being built'); if (o) { change(o, y, 'standing', 'finished', f.id); o.built = y;
        } else add(pn, { kind: kindOfText(f.what || ''), name: f.what, built: y, by: who(f), where: WHERE[kindOfText(f.what || '')] || 'in the town', fact: f.id }); break; }
      case 'workStalled': { const o = find(pn, x => x.name === f.what && x.state === 'being built'); if (o) change(o, y, 'unfinished', 'work stopped; the money ran out', f.id);
        else { const o2 = add(pn, { kind: kindOfText(f.what || ''), name: f.what, built: null, builtText: 'begun', where: WHERE[kindOfText(f.what || '')] || 'in the town' });
        change(o2, y, 'unfinished', 'work stopped; the money ran out', f.id); } break; }
      case 'inventWorks': add(pn, { kind: 'workshop', name: `the ${f.what}`, built: y, by: who(f), where: /mill/.test(f.what) ? 'by the water' : 'at the edge of town', fact: f.id }); break;
      case 'lawMade': if (/house|roof|walls|sick-houses/.test(f.law || '')) event(pn, y, 'building rule', `law: ${f.law}`, f.id, { rule: f.law }); break;
      case 'menaceRaid': if (f.ok) event(pn, y, 'farms burned', `the outlying farms burned by a band`, f.id); break;
      case 'holdBurn': event(pn, y, 'green cut back', `the green cut and burned back from the town`, f.id); break;
      case 'siegeFailed': event(pn, y, 'siege', `besieged by ${f.fac} and held; about ${f.dead} dead`, f.id, { by: f.fac }); break;
      case 'beastCame': event(pn, y, 'beast nearby', `${f.beast} made its lair near the town`, f.id); break;
      case 'realmSeatMoved': event(pn, y, 'became the seat', `became the seat of ${f.what}`, f.id); break;
      case 'routeOpened': event(pn, y, 'way opened', `${f.what} in use again`, f.id); break;
      case 'festivalFounded': event(pn, y, 'festival', `${f.fest} held here every year`, f.id); break;
      case 'townEmptying': event(pn, y, 'emptying', `${Math.round((f.share || 0) * 100)}% of the people fled ${f.beast}; houses stand empty`, f.id); break;
      case 'strangersStayed': event(pn, y, 'newcomers', `${f.who} settled and brought ${f.gift}`, f.id); break;
      case 'swallowed': case 'cataLost': { event(pn, y, 'lost', f.verb === 'swallowed' ? `swallowed by ${f.zone}` : `${f.how} in ${f.what}`, f.id); const t = at(pn);
        if (t) for (const s of t.structures) if (!['gone', 'ruined'].includes(s.state)) change(s, y, 'ruined', f.verb === 'swallowed' ? `lost to ${f.zone}` : `lost in ${f.what}`, f.id); break; }
    }
  }
  // the great works (delvings, holds, realm works) that stand in or under a town, with their own layered histories
  for (const w of W.works || []) { if (!at(w.town)) continue;
    const st = { inUse: 'in use', building: 'unfinished', left: 'abandoned', sealed: 'sealed', taken: 'taken', swallowed: 'ruined', flooded: 'flooded',
    collapsed: 'collapsed' }[w.state] || w.state || 'standing';
    const o = add(w.town, { kind: 'work', workKind: w.kind, name: String(w.what || w.kind).split(/:|,| cut | near | under /)[0].trim(), built: w.y, by: w.builder || w.group || null,
      where: WHERE.work, work: w.id, builtText: w.why ? 'built ' + w.why : 'built' });
    for (const l of w.layers || []) if (l.y !== w.y) change(o, l.y, null, l.t, l.fact); o.state = st; }
  // landmarks: built, strange and natural, with the grand title where it lies
  for (const lm of W.landmarks || []) { if (!at(lm.place)) continue;
    const o = add(lm.place, { kind: 'landmark', landmark: lm.kind, name: lm.name, grand: !!lm.grand, natural: !!lm.natural, strange: !!lm.strange, text: lm.text || null, made: lm.made != null ?
      lm.made : undefined, built: lm.built,
    by: lm.by, invest: Math.round(lm.invest || 0),
    where: lm.natural ? 'the town grew up around it' : lm.kind === 'lighthouse' ? 'on the headland' : lm.kind === 'hole' ? 'in the middle of the town' : 'a landmark of the town',
    builtText: (lm.history[0] || {}).t || 'built' });
    o.history = lm.history.map(h => ({ y: h.y, what: h.t, fact: h.fact })); o.state = lm.state; }
  // guild halls that stand today and weren't already recorded
  for (const g of W.guilds || []) { if (g.gone) continue;
    for (const pn of [...new Set([g.hq, ...(g.halls || [])].filter(Boolean))]) if (at(pn) && !find(pn, s => s.kind === 'guild hall' && s.guild === g.name)) add(pn, { kind: 'guild hall',
    name: `the hall of ${g.name}`, guild: g.name, built: pn === g.hq ? g.y : null, by: pn === g.hq ? g.founder || null : null, where: WHERE['guild hall'],
    builtText: pn === g.hq ? 'founded as its first hall' : 'opened' }); }
  /* a syndicate's hall is a secret: whoever reads this list must not put a sign on it */
  const secretGuild = new Set((W.guilds || []).filter(g => g.kind === 'crime').map(g => g.name));
  for (const t of Object.values(L)) for (const s of t.structures) if (s.guild && secretGuild.has(s.guild)) s.hidden = true;
  /* the everyday buildings, with everyone who kept them (goals_keepers.js) */
  for (const k of W.keepers || []) { if (!at(k.town)) continue; let s = find(k.town, x => x.kept === k.at || (x.kind === 'market' && k.kind === 'market'));
    if (!s) s = add(k.town, { kind: k.kind, name: k.at, kept: k.at, built: k.after || k.since < (W.START || 300) ? null : k.since,
      builtText: 'standing', where: k.kind === 'smithy' ? 'near a gate' : 'in the centre' });
    (s.keepers = s.keepers || []).push({ id: k.id, name: k.name, people: k.people, from: k.since, to: k.until }); if (k.until == null) s.keeper = k.id; }
  // a town emptied in the history: what stands is abandoned
  for (const [pn, t] of Object.entries(L)) { const pl = W.places[pn]; if (!pl) continue; if (pl.swallowed) { const sy = pl.swallowedY ?? W.year;
    for (const x of t.structures) { x.history = x.history.filter(h => h.y == null || h.y <= sy || /lost|swallowed/.test(h.what));
    if (!['gone', 'ruined'].includes(x.state)) change(x, sy, 'ruined', `lost with the town${pl.swallowedBy ? ' to ' + pl.swallowedBy : ''}`, null); } }
    if (pl.emptiedY && !t.events.some(e => e.kind === 'emptied')) event(pn, pl.emptiedY, 'emptied', `left empty when ${pl.lastHolder || 'its people'} scattered`, null); }
  for (const [pn, t] of Object.entries(L)) { const pl = W.places[pn];
    if (pl && !pl.holder && !pl.swallowed && pl.emptiedY) { for (const s of t.structures) if (['standing', 'rebuilt', 'in use'].includes(s.state)) change(s, pl.emptiedY, 'abandoned',
    'abandoned', null); } }
  /* the walls on the list and the town's wall level say the same thing */
  for (const [pn, pl] of Object.entries(W.places)) { if ((pl.walls || 0) > 0 && !pl.swallowed) walls(pn); }
  for (const [pn, t] of Object.entries(L)) { const pl = W.places[pn] || {}, w = t.structures.find(s => s.kind === 'walls'); if (!w) continue; w.level = pl.walls || 0;
    if (!w.level && !['gone', 'ruined', 'abandoned'].includes(w.state)) { w.state = 'gone'; w.history.push({ y: null, what: 'no longer standing', fact: null }); } }
  for (const t of Object.values(L)) { t.events.sort((a, b) => a.y - b.y); for (const s of t.structures) s.history.sort((a, b) => (a.y ?? -1) - (b.y ?? -1)); }
  return L;
}
module.exports = { build };
