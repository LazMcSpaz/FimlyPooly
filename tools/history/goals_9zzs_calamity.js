// Great calamities (Laz, 2026-12-09): a great storm off the sea or a great shaking of the earth. Rare on their own (the disasters
// slider), but the fates will force one if a realm is still hanging on near the end, so that it falls, as empires do, to a
// confluence of troubles it cannot meet at once. A calamity is never just a line in the record: towns lose people, walls and
// grain; notable people die; boats are wrecked; works under the ground fall in or are split open; survivors move to towns that
// were spared; the hungry year after brings famine; the ruler is blamed; and for some years after, the realm's sworn houses
// cannot pay and its enemies find its walls down. Own dice.
(() => {
  let cs = SEED * 52361 + 29; const cr = () => ((cs = (cs * 16807) % 2147483647) / 2147483647); const cp = a => a.length ? a[Math.floor(cr() * a.length)] : null;
  W.calamities = []; W.wrecks = [];
  const facs = () => Object.values(W.factions).filter(f => !f.gone);
  const live = () => Object.values(W.places).filter(pl => pl.holder && !pl.swallowed);
  const grownUp = q => q && !q.died && !q.captive && age(q) >= PEOPLES[q.people].adult;
  const hab = pl => pl.hab || ['plains'];
  const NAMES = { storm: ['the Great Storm', 'the Drowning Gale', 'the Black Tide', 'the Long Storm', 'the Grey Gale', 'the Salt Winter', 'the Wind of Nine Days', 'the High Water', 'the Roof-Taker', 'the Storm of Wrecks'], quake: ['the Great Shaking', 'the Breaking of the Hills', 'the Shaking', 'the Day the Ground Split', 'the Groaning', 'the Fall of Stones', 'the Night the Hills Moved', 'the Long Tremor', 'the Cracking', 'the Day of Dust'] };

  function strike(kind, at, forced) {
    const name = cp(NAMES[kind].filter(n => !W.calamities.some(c => c.name.startsWith(n)))) + ' of ' + W.year;
    const near = live().filter(pl => pl.name === at.name || (EXT.placeDist(pl.name, at.name) <= (kind === 'quake' ? 1 : 2) && (kind === 'quake' || pl.coast)));
    const main = fact({ verb: kind === 'storm' ? 'greatStorm' : 'greatQuake', place: at.name, size: 6, what: name, places: near.map(p => p.name), fac: at.holder });
    const c = { name, kind, y: W.year, at: at.name, places: near.map(p => p.name), cause: main.id, dead: [], forced: !!forced };
    W.calamities.push(c);
    for (const pl of near) { const hit = pl.name === at.name ? 1 : .55; const lost = Math.round((pl.size || 0) * (.08 + .17 * hit * cr())); pl.size = Math.max(100, (pl.size || 0) - lost);
      const f = W.factions[pl.holder]; if (f) { f.grain = Math.round((f.grain || 0) * (1 - .35 * hit)); f.size = Math.max(0, (f.size || 0) - lost); f.unrest = (f.unrest || 0) + 1; }
      const wallsFell = kind === 'quake' && pl.walls > 0 && cr() < .7 * hit; if (wallsFell) pl.walls -= 1;
      const boats = kind === 'storm' ? 3 + Math.floor(cr() * 12 * hit) : 0;
      fact({ verb: kind === 'storm' ? 'stormStruck' : 'quakeStruck', place: pl.name, size: 3, what: name, lost, wallsFell, boats, cause: main.id, fac: pl.holder });
      // notable people die in it
      for (const q of alive().filter(q => q.place === pl.name && grownUp(q) && cr() < .03 * hit).slice(0, 2)) { kill(q, null); c.dead.push(q.id); fact({ verb: 'diedInCalamity', actor: q.id, place: pl.name, size: 2, what: name, cause: main.id }); }
      if (kind === 'storm' && boats) W.wrecks.push({ y: W.year, place: pl.name, what: `${boats > 8 ? 'a fleet' : 'boats'} of ${pl.name} lost in ${name}`, boats });
      // works under the ground: some fall in, sealed ones split open, low ones flood
      for (const w of (W.works || []).filter(w => w.town === pl.name)) {
        if (kind === 'quake' && w.state === 'inUse' && cr() < .35 * hit) { w.state = 'left'; w.dead = cr() < .5; w.collapsed = true; w.layers.push({ y: W.year, t: `${name} brought the roof down${w.dead ? ' on those inside' : ''}, and it was left`, fact: main.id }); }
        else if (kind === 'quake' && w.state === 'sealed' && cr() < .5 * hit) { w.state = 'left'; w.opened = true; w.layers.push({ y: W.year, t: `${name} split the old seal open`, fact: main.id }); }
        else if (kind === 'storm' && ['tidevault', 'cistern', 'warren', 'undercroft', 'refuge'].includes(w.kind) && cr() < .6 * hit) { w.flooded = true; w.layers.push({ y: W.year, t: `${name} drowned the lower halls`, fact: main.id }); }
      } }
    // survivors of the worst-hit town go to the nearest town that was spared
    const worst = W.places[at.name], safe = live().filter(pl => !near.includes(pl) && pl.holder).sort((a, b) => EXT.placeDist(a.name, at.name) - EXT.placeDist(b.name, at.name))[0];
    if (safe) { const go = alive().filter(q => q.place === at.name && grownUp(q) && !facs().some(f => f.leader === q.id || f.heir === q.id) && cr() < .15).slice(0, 4); for (const q of go) { q.place = safe.name; q.movedY = W.year; }
      const n = Math.round((worst.size || 0) * .1); worst.size -= n; safe.size = (safe.size || 0) + n; fact({ verb: 'calamityRefugees', place: safe.name, from: at.name, size: 3, what: name, count: n, who: go.map(q => q.id), cause: main.id }); }
    // the ruler is blamed; a prophet says it was a judgement
    for (const f of facs().filter(f => near.some(pl => pl.holder === f.name))) { const l = P(f.leader); if (l) l.legit = Math.max(.2, (l.legit || 1) - .15); }
    const realm = (W.realms || []).find(r => !r.ended && near.some(pl => pl.holder === r.overlord || pl.name === r.capital));
    const prophet = alive().find(q => q.prophet && grownUp(q)) || alive().find(q => grownUp(q) && q.vals && q.vals.piety > 1.3 && near.some(pl => pl.name === q.place));
    if (prophet) fact({ verb: 'calamityBlamed', actor: prophet.id, place: prophet.place, size: 3, what: name, tfac: realm ? realm.overlord : at.holder, realm: realm ? realm.name : null, title: realm ? realm.title : null, cause: main.id });
    // the realm cannot meet it all at once: for some years its sworn houses cannot pay and its walls are down
    for (const r of (W.realms || []).filter(r => !r.ended)) if (near.some(pl => pl.holder === r.overlord || W.tribute.some(t => t.active && t.to === r.overlord && t.from === pl.holder))) r.reeling = { until: W.year + 6 + Math.floor(cr() * 4), name, y: W.year, hit: near.map(pl => pl.name) };
    return c;
  }
  // a great calamity: rare by nature, and forced by the fates on a realm still hanging on near the end
  HOOKS.economy.push(() => {
    if (W.season !== 3) return;
    const standing = r => { const o = W.factions[r.overlord]; return o && !o.gone && (o.places.length >= 2 || W.tribute.some(t => t.active && t.to === r.overlord && t.kind === 'fealty')); };
    const hanging = (W.realms || []).find(r => !r.ended && !r.struck && W.year <= 418 && standing(r) && ((W.year >= 388 && (r.blows || []).length < 2) || W.year >= 404)); // still hanging on near the end, and still something to break
    let kind = null, at = null, forced = false;
    if (hanging && cr() < .2 + Math.max(0, W.year - 388) * .03) { const o = W.factions[hanging.overlord]; const cap = W.places[hanging.capital] || (o && W.places[o.places[0]]); if (!cap) return;
      kind = cap.coast ? (cr() < .7 ? 'storm' : 'quake') : 'quake'; at = kind === 'storm' ? cap : (live().filter(pl => hab(pl).some(h => ['hills', 'high'].includes(h)) && EXT.placeDist(pl.name, cap.name) <= 1)[0] || cap); forced = true; hanging.struck = W.year; }
    else if (!W.calamities.some(c => c.y >= 350) && (W.realms || []).some(r => !r.ended && W.year >= 360 && (r.blows || []).length >= 1) && cr() < .008 * Math.max(.5, K.disasters)) { const r = (W.realms || []).find(r => !r.ended); const o = W.factions[r.overlord]; const pls = live().filter(pl => pl.holder === r.overlord || W.tribute.some(t => t.active && t.to === r.overlord && t.from === pl.holder)); kind = cr() < .5 ? 'storm' : 'quake'; at = cp(kind === 'storm' ? pls.filter(pl => pl.coast) : pls.filter(pl => hab(pl).some(h => ['hills', 'high'].includes(h)))) || cp(pls); if (at) r.struck = W.year; } // nature joins in while a realm is already failing
    else if (W.calamities.length < 2 && W.year - (W.calamities.length ? W.calamities[W.calamities.length - 1].y : 0) > 60 && cr() < .001 * K.disasters) { kind = cr() < .5 ? 'storm' : 'quake'; at = cp(kind === 'storm' ? live().filter(pl => pl.coast) : live().filter(pl => hab(pl).some(h => ['hills', 'high'].includes(h)))) || cp(live()); }
    if (kind && at) strike(kind, at, forced);
  });
  EXT.reeling = r => r.reeling && W.year <= r.reeling.until ? r.reeling : null;
})();
