/* goals_contracts.js: the mages' guild does what it was hired to do (stage 4, magic). goals_guilds.js says who hired it against whom; this carries out the row in contracts_data.js and lets its
   price fall.
   Reads and writes people, towns, marks; facts contractDone, contractPrice. Its own dice. Runs after: goals_guilds.js (which calls EXT.contract), goals_marks.js. */
(() => {
  const D = require('./contracts_data.js'), qr = HELP.dice(10271, 31);
  const grownUp = p => age(p) >= PEOPLES[p.people].adult;
  EXT.contract = (job, a, b, mage, f) => {
    const r = D[job], ours = a.places[0], theirs = b.places[0]; if (!r || !ours || !theirs || qr() < .6) return; /* six in ten come to nothing, and nobody writes that down */
    const c = { W, EXT, P, HELP, a, b, mage, ours, theirs, f: f.id, reveal, cross: p => peek(p.id, a.leader).griev > 2,
      one: (place, test) => { const l = alive().filter(q => q.place === place && grownUp(q) && !q.captive && !q.away && q.id !== a.leader && q.id !== mage.id && (!test || test(q)));
        return l[Math.floor(qr() * l.length)] || null; },
      secret: test => W.facts.slice(-1500).reverse().find(x => /^(killHidden|theft|secretAffairBegan)$/.test(x.verb) && x.vis === 'hidden' && !x.revealed && HELP.alive(P(x.actor)) &&
        P(x.target) && test(P(x.actor))) };
    const wrong = qr() < Math.max(1 / 12, .25 - .03 * (mage.workings || 0) - (EXT.groundSuits(W.places[ours], r.ground) ? .08 : 0)); mage.workings = (mage.workings || 0) + 1;
    const got = wrong ? r.wrong(c) : r.did(c); if (!got) return;
    const done = fact({ verb: 'contractDone', actor: mage.id, fac: a.name, tfac: b.name, place: wrong ? ours : theirs, job, wrong: wrong || undefined, size: 3, cause: f.id, payer: a.leader,
      v: Math.floor(qr() * 3), ...got });
    const pr = r.price(c); if (pr) fact({ verb: 'contractPrice', actor: mage.id, fac: a.name, place: ours, job, size: 3, cause: done.id, v: Math.floor(qr() * 3), ...pr });
  };
})();
