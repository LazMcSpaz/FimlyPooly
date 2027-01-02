const rnd = HELP.dice(10099, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// Guilds (from the broad history): one sword company, one mages' guild, one or more syndicates; sometimes a rival company or guild.
// They hold no land. Members live in the towns where the guild keeps a hall; the guild takes contracts, commits crimes,
// and quarrels with its rival. With WATCH=1, a watcher makes sure the last five years hold a live rivalry for the player.
(() => {
  if (typeof BROAD === 'undefined' || !BROAD || !BROAD.GUILDS) return;
  const byId = Object.fromEntries(BROAD.GUILDS.map(g => [g.id, g.name]));
  W.guilds = BROAD.GUILDS.filter(g => !g.gone).map(g => ({ name: g.name, kind: g.kind, y: g.y, founder: g.founder, why: g.why, origin: g.origin, hq: W.places[g.hq] ? g.hq : null,
    halls: g.halls.filter(h => W.places[h]), rep: { ...g.rep }, how: g.how || 'first', specialty: g.specialty || null,
    feuds: (g.feuds || []).filter(f => byId[f.with] && BROAD.GUILDS.some(x => x.id === f.with && !x.gone)).map(f => ({ with: byId[f.with], y: f.y, cause: f.cause, at: f.at || null })),
      rivalOf: g.rivalOf && byId[g.rivalOf] && BROAD.GUILDS.find(x => x.id === g.rivalOf && !x.gone) ? byId[g.rivalOf] : null, members: [], head: null }));
  for (const g of W.guilds) { if (!g.halls.length) { const pl = Object.values(W.places).filter(p => p.holder && p.size > 0).sort((a, b) => b.size - a.size)[0]; if (pl) g.halls = [pl.name];
    } if (!g.hq) g.hq = g.halls[0]; }
  for (const g of W.guilds) if (g.rivalOf) { const o = W.guilds.find(x => x.name === g.rivalOf); if (o) o.rivalOf = g.name; }
  const GW = { swords: 'company', magic: 'guild', crime: 'syndicate' };
  const TARGET = { swords: 8, magic: 5, crime: 6 };
  const live = g => g.members.map(P).filter(p => p && !p.died);
  const adult = p => age(p) >= PEOPLES[p.people].adult && age(p) < 60;
  const fitFor = (g, p) => g.kind === 'swords' ? p.vals.honour + (p.retainers ? .2 : 0) : g.kind === 'magic' ? p.vals.order + (p.people === 'Tadoro' ? .4 : 0) + rnd() * .4
    : (2 - p.vals.honour) + (2 - p.vals.fair) * .5;
  const join = (g, p) => { if (p.guild) return; p.guild = g.name; g.members.push(p.id);
    fact({ verb: 'joinedGuild', actor: p.id, place: p.place, size: 1, vis: g.kind === 'crime' ? 'hidden' : 'private', guild: g.name }); };
  const recruit = g => { const need = TARGET[g.kind] - live(g).length; if (need <= 0) return;
    const pool = alive().filter(p => !p.guild && !p.captive && adult(p) && g.halls.includes(p.place) && p.role !== 'head' && !(W.factions[p.faction]
      && W.factions[p.faction].leader === p.id)).sort((a, b) => fitFor(g, b) - fitFor(g, a));
    if (!pool.length && !live(g).length && g.halls.length < (g.kind === 'crime' ? 3 : 5)) { const pl = Object.values(W.places).filter(p => p.holder && p.size > 0
      && !g.halls.includes(p.name)).sort((a, b) => b.size - a.size)[0]; if (pl) { g.halls.push(pl.name); if (!g.hq || !W.places[g.hq]) g.hq = pl.name; } return; }
    for (const p of pool.slice(0, Math.min(need, 2))) join(g, p); };
  const headOf = g => { if (!P(g.head) || P(g.head).died) { const ms = live(g).sort((a, b) => age(b) - age(a)); g.head = ms[0] ? ms[0].id : null; } return P(g.head); };
  for (const g of W.guilds) for (let i = 0; i < 5; i++) recruit(g);
  const rep = (g, f, n) => { if (f) g.rep[f] = (g.rep[f] || 0) + n; };
  const facs = () => Object.values(W.factions).filter(f => !f.gone);
  const hallIn = (g, f) => g.halls.find(h => W.places[h] && W.places[h].holder === f.name) || g.halls[0];
  HOOKS.economy.push(() => {
    if (W.season !== 2) return;
    for (const g of W.guilds) { if (g.gone) continue; recruit(g); const h = headOf(g); if (!h) continue;
      // contracts: a house with a grudge hires the company or the guild against the one it blames
      if (g.kind !== 'crime' && rnd() < (g.kind === 'swords' ? .2 : .1)) {
        const pairs = []; for (const a of facs()) for (const b of facs()) if (a !== b && peek(a.name, b.name).griev > 3) pairs.push([a, b, peek(a.name, b.name).griev]);
        const pr = pairs.sort((x, y) => y[2] - x[2])[Math.floor(rnd() * Math.min(3, pairs.length))];
        if (pr) { const [a, b] = pr; const ms = live(g).sort(() => rnd() - .5), m = ms.find(p => p.place === hallIn(g, a)) || ms.find(p => p.place)
          || h; /* someone who lives at that hall, if anyone does */
          /* what the guild is known for (broad history) comes to it twice as often */
          const jobs = g.kind === 'swords' ? ['guard', 'escort', 'hold', 'raid'] : ['ward', 'curse', 'truth', 'haunt'];
          const known = { herds: 'guard', ford: 'hold', escort: 'escort', raid: 'raid', curse: 'curse', ward: 'ward', truth: 'truth', haunt: 'haunt' }[g.specialty];
          const pool = known ? [...jobs, known] : jobs; const job = pool[Math.floor(rnd() * pool.length)];
          if (g.kind === 'swords' && rnd() < (g.rep[b.name] || 0) * .1 && rnd() < .5) { fact({ verb: 'guildRefused', actor: h.id, fac: a.name, tfac: b.name, place: hallIn(g, a), size: 2,
            guild: g.name }); rep(g, b.name, 1); rep(g, a.name, -1); continue; }
          const f = fact({ verb: 'guildHired', actor: m.id, fac: a.name, tfac: b.name, place: hallIn(g, a), size: 2, guild: g.name, job }); if (g.kind === 'magic' &&
            EXT.contract) EXT.contract(job, a, b, m, f);
          rep(g, a.name, 1); rep(g, b.name, -1); L(b.name, a.name).griev += .5;
          if (g.kind === 'swords' && rnd() < .15 && m !== h) { kill(m, null);
            fact({ verb: 'guildFell', target: m.id, actor: h.id, fac: a.name, tfac: b.name, place: hallIn(g, a), size: 2, guild: g.name, cause: f.id }); } } }
      // crime: a syndicate robs, cheats or forges against a house, and the house rarely learns who
      if (g.kind === 'crime' && rnd() < .2 * K.crime) { const v = facs()[Math.floor(rnd() * facs().length)]; if (!v) continue; const m = live(g).sort(() => rnd() - .5)[0] || h;
        const what = { smugglers: 'ran goods past their tolls', ledger: 'bought up their debts and called them in', pens: 'forged their seal on a bill of sale',
          road: 'robbed their carts on the road', fences: 'sold their stolen goods back to them', split: 'robbed their stores' }[g.origin] || 'robbed their stores';
        const seen = rnd() < .3; fact({ verb: 'guildCrime', actor: m.id, tfac: v.name, harmFaction: v.name, place: v.places && v.places[0] || m.place, size: 2,
          vis: seen ? 'public' : 'hidden', guild: g.name, what }); rep(g, v.name, seen ? -1 : 0);
        if (seen) for (const o of W.guilds.filter(o => o.kind === 'swords' && !o.gone)) if (rnd() < .3) { fact({ verb: 'guildHunt', actor: (headOf(o) || {}).id, fac: v.name,
          place: v.places && v.places[0], size: 2, guild: o.name, quarry: g.name }); rep(o, v.name, 1); } }
      // rivals clash over contracts, members and halls
      if (g.rivalOf && rnd() < .08) { const o = W.guilds.find(x => x.name === g.rivalOf && !x.gone); const oh = o && headOf(o); if (!oh) continue;
        const hall = [...g.halls, ...o.halls][Math.floor(rnd() * (g.halls.length + o.halls.length))]; const how = ['poached', 'brawl', 'undercut', 'contest'][Math.floor(rnd() * 4)];
        fact({ verb: 'guildClash', actor: h.id, target: oh.id, place: hall, size: 3, guild: g.name, rival: o.name, how });
        g.clashes = (g.clashes || 0) + 1;
        if (how === 'brawl' && rnd() < .3) { const v = live(o).filter(p => p !== oh)[Math.floor(rnd() * Math.max(1, live(o).length - 1))]; if (v) { kill(v, h.id);
          fact({ verb: 'guildFell', target: v.id, actor: h.id, place: hall, size: 3, guild: o.name, rival: g.name, brawl: true }); } }
        if (how === 'contest' && o.halls.length > 1 && rnd() < .35) { const lost = o.halls.find(x => x !== o.hq) || o.halls[o.halls.length - 1]; o.halls = o.halls.filter(x => x !== lost);
          if (!g.halls.includes(lost)) g.halls.push(lost); fact({ verb: 'guildHallLost', actor: h.id, target: oh.id, place: lost, size: 4, guild: g.name, rival: o.name }); }
        if (how === 'poached') { const t = live(o).find(p => p !== oh); if (t) { o.members = o.members.filter(id => id !== t.id); t.guild = null; join(g, t); } } } }
  });
  // the watcher: the last five years should hold a live rivalry the player can step into
  if (process.env.WATCH) { let ws = SEED * 104729 + 3; const wr = () => ((ws = (ws * 16807) % 2147483647) / 2147483647);
    HOOKS.economy.push(() => {
      if (W.year !== END - 3 || W.season !== 1) return;
      const rivals = W.guilds.filter(g => g.rivalOf && !g.gone);
      if (rivals.length) { const g = rivals[0], o = W.guilds.find(x => x.name === g.rivalOf), a = headOf(g), b = o && headOf(o);
        if (a && b) { fact({ verb: 'guildChallenge', actor: a.id, target: b.id, place: g.hq, size: 4, guild: g.name, rival: o.name });
        (W.watchC = W.watchC || []).push({ y: W.year, kind: 'guildRivalry', guilds: [g.name, o.name] }); } return; }
      // no rival yet: a hall head who has quarrelled with the guild's head breaks away now
      const g = W.guilds.filter(x => x.kind !== 'crime' && !x.gone && x.halls.length >= 2)[Math.floor(wr() * 2)] || W.guilds.find(x => x.kind === 'crime' && !x.gone
        && W.guilds.filter(y => y.kind === 'crime').length >= 2);
      if (!g) return; const h = headOf(g); const hall = g.halls.find(x => x !== g.hq) || g.hq;
        const cand = live(g).filter(p => p.place === hall && p !== h).sort((a, b) => age(b) - age(a))[0] || live(g).find(p => p !== h);
      if (!cand || !h) return;
      const names = g.kind === 'swords' ? ['the Free Blades', 'the Second Oath', 'the Iron Word', 'the Hall Apart'] : g.kind === 'magic' ? ['the Open Page', 'the Second Circle',
        'the Unbound', 'the New Hand'] : ['the Other Door', 'the New Knives'];
      const nn = names.find(n => !W.guilds.some(x => x.name === n)) || names[0];
      const ng = { name: nn, kind: g.kind, y: W.year, founder: full(cand), why: `${full(cand)} broke with ${full(h)} and took the hall at ${hall} with them`, origin: 'split', hq: hall,
        halls: [hall], rep: {}, rivalOf: g.name, members: [], head: cand.id,
        how: 'split', specialty: null, feuds: [{ with: g.name, y: W.year, cause: 'split' }] };
      g.rivalOf = nn; (g.feuds = g.feuds || []).push({ with: nn, y: W.year, cause: 'split' }); g.halls = g.halls.filter(x => x !== hall || hall === g.hq); W.guilds.push(ng);
      const goers = live(g).filter(p => p.place === hall && p !== h); for (const p of [cand, ...goers]) { g.members = g.members.filter(id => id !== p.id); p.guild = null; join(ng, p); }
      fact({ verb: 'guildSplit', actor: cand.id, target: h.id, place: hall, size: 4, guild: nn, rival: g.name });
      (W.watchC = W.watchC || []).push({ y: W.year, kind: 'guildRivalry', guilds: [g.name, nn] });
    }); }
})();
