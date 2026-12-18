// Sieges and battles leave marks (2026-12-18, root 8 follow-up). Before this a siege was one throw: a town fell or held,
// about so many died, and that was all. Now each siege also says HOW it went, and leaves people and places behind:
// - how: a town falls by storm, by hunger, by a gate opened from inside, or on terms; a town holds by its walls, by a
//   sally that burned the siege works, by friends who came to lift it, by sickness in the attackers' camp, or by winter.
//   Hunger needs empty granaries; a relief needs a friend; a betrayal needs someone inside with a grudge.
// - named dead: in a bloody siege a few known people fall (never a house's leader or heir), on the walls or in the assault.
// - taken: when a town falls, someone of note inside may be carried off and held for ransom (the ransom rules take over).
// - the traitor who opened the gate goes over to the winners, and the house they betrayed does not forget.
// - hidden coin: when a town falls, a rich defender may bury coin before the end; a later holder may dig it up (hoards).
// - the field: a bloody siege leaves a battlefield with a name (W.fields). Years later, ploughs turn up bones and old
//   iron there; a field soaked in enough blood may come to be called haunted, more so where the ground has power.
// Games read W.fields (place, name, year, dead, sides, how, haunted). Own dice.
(() => {
  let ss = SEED * 7919 + 61; const sr = () => ((ss = (ss * 16807) % 2147483647) / 2147483647);
  const pickW = xs => { const t = xs.reduce((a, x) => a + x.w, 0); let r = sr() * t; for (const x of xs) { if ((r -= x.w) <= 0) return x; } return xs[xs.length - 1]; };
  W.fields = W.fields || [];
  const FIELD = ['the Red Ditch', 'the Carrion Field', 'the Long Grave', 'the Bone Acre', 'the Weeping Wall', 'the Broken Gate', 'the Ash Rows', 'the Quiet Mound', 'the Black Furrow', 'the Widows\' Field', 'the Shield Pit', 'the Cold Ground'];
  const months = f => f && f.size ? (f.grain || 0) / f.size : 9;
  const noted = p => p.role === 'head' || (p.offices || []).length > 0 || (p.retainers || 0) >= 3;
  const safe = (f, p) => p && !p.died && !p.captive && !p.away && p.id !== f.leader && p.id !== f.heir && p.role !== 'head';
  let INSIDE = null; /* the defenders' people in the town when the siege began (sim.js siege) */
  const atTown = (f, pn) => INSIDE ? INSIDE.ids.map(P).filter(p => p && p.faction === f.name && safe(f, p) && age(p) >= PEOPLES[p.people].adult) : adults(f).filter(p => safe(f, p) && p.place === pn);
  let idx = W.facts.length;

  function tell(x) {
    const A = W.factions[x.fac], tl = P(x.target), D = W.factions[x.tfac || (tl && tl.faction) || x.harmFaction], pl = W.places[x.place];
    INSIDE = (W.siegeInside || {})[x.id] || null; if (W.siegeInside) delete W.siegeInside[x.id];
    if (!A || !D || !pl || A === D) return;
    const won = x.verb === 'placeTaken', dead = x.dead || 0, winter = x.s === 4;
    /* a true reason the reasons layer already found decides how it went; an invented one gives way to the tale */
    const r2 = x.r2 && x.r2.real ? x.r2.text : ''; delete x.r2;
    const forced = /starving/.test(r2) ? 'starved' : /walls of .* held/.test(r2) ? 'walls' : /winter came/.test(r2) ? 'winter' : /short of food/.test(r2) ? 'hungry' : /behind them/.test(r2) ? 'relief' : /outnumbered/.test(r2) ? 'outnumbered' : null;
    let how, who = null, other = null;
    if (won) {
      const grudged = atTown(D, pl.name).filter(p => !(p.offices || []).includes('council') && (peek(p.id, D.leader).griev > 2 || (p.vals && p.vals.honour < .75)));
      how = forced || pickW([
        { k: 'stormed', w: 3 },
        { k: 'starved', w: (INSIDE ? INSIDE.months : months(D)) < 4 ? 3 : 0 },
        { k: 'betrayed', w: grudged.length ? 1.5 : 0 },
        { k: 'terms', w: W.facts.slice(-8).some(f => f.verb === 'townSacked' && f.place === pl.name && f.y === W.year) ? 0 : D.places.length > 1 ? 1 : .3 }]).k;
      if (how === 'betrayed') who = grudged[Math.floor(sr() * grudged.length)];
    }
    if (won && how === 'terms') pl.termsY = W.year;
    const turn = () => { if (how !== 'betrayed' || !who) return; endOffices(who); who.faction = A.name; L(D.name, who.id).griev = Math.max(peek(D.name, who.id).griev, 5); if (D.leader) L(D.leader, who.id).griev = Math.max(peek(D.leader, who.id).griev, 4); L(who.id, A.name).trust += 1; };
    if (!won) {
      const friends = Object.values(W.factions).filter(o => o !== A && o !== D && !o.gone && o.places.length && peek(o.name, D.name).trust > 1.5 && !o.wars.has(D.name) && peek(o.name, A.name).griev >= peek(o.name, D.name).griev - 1);
      const named = forced === 'relief' ? Object.values(W.factions).find(o => r2.includes(o.name + ' behind')) : null;
      how = forced === 'relief' && !named ? 'outnumbered' : forced || pickW([
        { k: 'walls', w: pl.walls ? 2 + pl.walls : 0 },
        { k: 'sally', w: 1 },
        { k: 'relief', w: friends.length ? 2 : 0 },
        { k: 'sickness', w: .8 },
        { k: 'winter', w: winter ? 2 : 0 }]).k;
      if (how === 'relief') { other = named || friends.sort((a, b) => peek(b.name, D.name).trust - peek(a.name, D.name).trust)[0]; L(D.name, other.name).trust += 1; L(A.name, other.name).griev += 1; }
      if (how === 'sally') { const h = atTown(D, pl.name).sort((a, b) => (b.retainers || 0) - (a.retainers || 0))[0]; if (h) who = h; }
    }
    fact({ verb: 'siegeTale', fac: A.name, tfac: D.name, place: pl.name, size: 3, how, won, walls: pl.walls || 0, v: Math.floor(sr() * 4), actor: who ? who.id : null, ofac: other ? other.name : undefined, cause: x.id, ...(how === 'betrayed' && who ? { wrongKind: 'harm', shown: who.id, byFac: A.name } : {}) });
    /* the betrayed house holds the turncoat to account */ if (how === 'betrayed' && who) addWrong(W.facts[W.facts.length - 1], D.name, null); turn();
    // named dead: a few known people, more in a bloodier siege
    const n = dead < 25 || how === 'terms' ? 0 : Math.min(3, Math.floor(dead / 45) + (sr() < .5 ? 1 : 0));
    for (let i = 0; i < n; i++) {
      const side = how === 'starved' ? D : how === 'sickness' ? A : sr() < (won ? .6 : .45) ? D : A; const pool = side === D ? atTown(D, pl.name) : adults(A).filter(p => safe(A, p) && (p.retainers || 0) >= 1 && p !== who);
      const v = pool.filter(p => p !== who).sort((a, b) => (b.retainers || 0) - (a.retainers || 0))[Math.floor(sr() * Math.min(4, pool.length))]; if (!v) continue;
      kill(v, side === D ? A.leader : D.leader); fact({ verb: 'diedInSiege', walls: pl.walls || 0, actor: v.id, fac: side.name, tfac: side === D ? A.name : D.name, place: pl.name, size: 2, side: how === 'starved' ? 'hunger' : how === 'sickness' ? 'sickness' : side === D ? 'wall' : 'assault', won, cause: x.id });
    }
    if (won) {
      // someone of note carried off
      const t = atTown(D, pl.name).filter(p => noted(p) && p !== who)[0];
      if (t && sr() < .4) { t.captive = { by: A.name, holder: A.leader || null, since: W.year * 4 + W.season, ransom: Math.round(DAY * (t.role === 'head' ? 900 : 300) * ((t.offices || []).length ? 2 : 1)) }; if (!W.captives.includes(t.id)) W.captives.push(t.id);
        fact({ verb: 'takenAtSiege', actor: t.id, fac: D.name, tfac: A.name, place: pl.name, size: 3, cause: x.id }); }
      // coin buried before the end
      const rich = atTown(D, pl.name).filter(p => (p.coin || 0) > DAY * 150 && !p.captive).sort((a, b) => b.coin - a.coin)[0];
      if (rich && sr() < .35) { const amt = Math.round(rich.coin * (.4 + sr() * .4)); rich.coin -= amt; (W.hoards = W.hoards || []).push({ id: W.hoards.length, owner: rich.id, place: pl.name, amount: amt, how: 'siege', y: W.year, found: null });
        fact({ verb: 'hoardLeft', about: rich.id, place: pl.name, size: 1, amount: amt, how: 'siege', vis: 'secret' }); }
    }
    // the field
    if (dead >= 40) {
      const old = W.fields.find(fl => fl.place === pl.name);
      if (old) { old.dead += dead; old.again = (old.again || 0) + 1; old.lastY = W.year; }
      else { const used = new Set(W.fields.map(fl => fl.name)), free = FIELD.filter(s => !used.has(s)); const nm = (free.length ? free : FIELD)[Math.floor(sr() * (free.length || FIELD.length))];
        const fl = { place: pl.name, name: nm, y: W.year, lastY: W.year, dead, a: A.name, d: D.name, how, won, haunted: null, finds: 0 }; W.fields.push(fl);
        fact({ verb: 'fieldNamed', fac: won ? A.name : D.name, place: pl.name, size: 2, field: nm, dead, cause: x.id }); }
    }
  }

  /* the tale is told the moment the siege is decided, so it stands next to it in the record */
  const fact0 = fact; fact = function (o) { const x = fact0(o); if ((x.verb === 'placeTaken' || x.verb === 'siegeFailed') && !x.told8) { x.told8 = true; try { tell(x); } catch (e) { if (process.env.DEBUG) console.error('siege tale', e); } } return x; };
  HOOKS.economy.push(() => {
    for (; idx < W.facts.length; idx++) { const x = W.facts[idx];
      /* a pitched battle against a landless host leaves a field too */
      if (x.verb === 'hostBattle' && x.place && W.places[x.place] && !W.fields.some(fl => fl.place === x.place)) { const used = new Set(W.fields.map(fl => fl.name)), free = FIELD.filter(s => !used.has(s)); const nm = (free.length ? free : FIELD)[Math.floor(sr() * (free.length || FIELD.length))];
        W.fields.push({ place: x.place, name: nm, y: W.year, lastY: W.year, dead: 120, a: x.fac, d: x.tfac, how: 'battle', won: !!x.win, haunted: null, finds: 0 }); fact({ verb: 'fieldNamed', fac: x.fac, place: x.place, size: 2, field: nm, dead: 120, battle: true, cause: x.id }); } }
    if (W.season !== 3) return;
    for (const fl of W.fields) { const pl = W.places[fl.place]; if (!pl || pl.swallowed || !pl.holder) continue; const age8 = W.year - fl.y;
      if (age8 >= 12 && fl.finds < 3 && sr() < .02 + fl.dead / 8000) { fl.finds++; fact({ verb: 'fieldFinds', fac: pl.holder, place: fl.place, size: 1, field: fl.name, since: fl.y, n: fl.finds, what: sr() < .5 ? 'bones' : 'iron' }); }
      const power = EXT.groundPower ? EXT.groundPower(pl) : 1;
      if (!fl.haunted && age8 >= 5 && fl.dead >= 150 && sr() < .0012 * Math.min(3, fl.dead / 150) * Math.max(.5, Math.min(2, power))) { fl.haunted = W.year; fact({ verb: 'fieldHaunted', place: fl.place, size: 2, field: fl.name, since: fl.y, fac: pl.holder }); }
    }
  });
  EXT.fieldAt = pn => W.fields.find(fl => fl.place === pn) || null;
})();
