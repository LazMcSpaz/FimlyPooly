/* magic_kit.js: what a row of the workings tables (workings_*.js) may ask of the world. One set of questions and changes, so that a new working is only a new row.
   kit(c) adds them to the context goals_wants.js hands over. Rolls c.wr(), the wants' own dice. Used by wants_magic.js and goals_magic.js. */
const { kinWord } = require('./chains.js');
const SECRETS = /^(killHidden|theft|secretAffairBegan)$/;
module.exports = c => {
  const P = c.P, here = (p, q) => q.place === p.place, ok = q => c.free(q) && c.grown(q), K = { ...c };
  const info = () => (c.w || { info: {} }).info;
  /* ---- who ---- */
  K.ok = ok;
  K.loves = p => [...new Set([p.spouse, ...p.children, ...p.parents])].map(P).filter(q => q && ok(q) && (q.id !== p.spouse || c.HELP.married(p)));
  K.kin = p => [...new Set([...p.parents, ...p.parents.flatMap(i => (P(i) || { children: [] }).children), ...p.children])].filter(i => i !== p.id).map(P).filter(q => q && ok(q));
  K.near = (id, place) => { const d = P(id); if (!d) return null; const q = [d.spouse, ...d.children, ...d.parents, ...d.parents.flatMap(i => (P(i) || { children: [] }).children)].map(P)
    .find(k => k && k.id !== id && ok(k) && (!place || k.place === place)); return q ? q.id : null; };
  K.poor = (p, test) => c.alive().filter(q => q.id !== p.id && ok(q) && here(p, q) && !c.leaderish(q) && !c.hasMagic(q) && c.stranger(q, p) && (!test || test(q))).sort((x,
    y) => x.coin - y.coin)[0] || null;
  K.other = (p, test) => { const l = c.alive().filter(q => q.id !== p.id && ok(q) && here(p, q) && (!test || test(q))); return l[Math.floor(c.wr() * l.length)] || null; };
  K.ancestor = (p, not) => { const up = (q, n) => (q && n ? q.parents.map(P).filter(Boolean).flatMap(r => [r, ...up(r, n - 1)]) : []); return up(p, 3).find(q => q.died && q.id !== not) || null; };
  K.resident = town => c.alive().filter(q => ok(q) && q.place === town && !c.leaderish(q)).sort((x, y) => y.vals.honour - x.vals.honour)[0] || null;
  K.at = (place, test) => { const l = c.alive().filter(q => ok(q) && q.place === place && (!test || test(q))); return l[Math.floor(c.wr() * l.length)] || null; };
  K.tie = (p, q) => (q ? kinWord(P, p.id, q.id) || undefined : undefined); /* what they are to each other now; some workings end that */
  K.young = p => c.small(p)[0] || null;
  /* ---- where ---- */
  K.townsOf = name => (c.W.factions[name] ? c.HELP.townsOf(c.W.factions[name]).map(t => t.name) : []);
  K.townNear = (town, fac) => c.HELP.liveTowns().filter(t => t.name !== town && t.name !== (c.a || {}).place && t.holder !== fac).sort((x, y) => c.EXT.placeDist(town,
    x.name) - c.EXT.placeDist(town, y.name))[0] || null;
  /* ---- what changes ---- */
  K.mark = (id, key, o = {}) => { c.EXT.mark(id, key, { cause: c.w.last, want: c.w.id, root: c.w.root, row: info().row, by: c.a && c.a.id, ...o }); };
  /* a secret nobody has told yet, kept by somebody still living */
  K.secret = test => { const F = c.W.facts; for (let i = F.length - 1; i >= 0; i--) { const f = F[i]; if (c.W.year - f.y > 60) break;
    if (SECRETS.test(f.verb) && f.vis === 'hidden' && !f.revealed && f.actor && f.target && ok(P(f.actor) || {}) && test(f)) return f; } return null; };
  /* it comes out; the fact that says so is told as part of the working's own sentence */
  K.reveal = (f, by) => { c.reveal(f, by); c.W.facts[c.W.facts.length - 1].quiet = true; };
  K.part2 = (x, y) => { if (x.spouse === y.id) { c.part(x, y); c.cool(x, y, null); } };
  K.pay = (x, y, share) => { const n = Math.max(10, Math.round(x.coin * share / 10) * 10); x.coin -= n; y.coin += n; return n; };
  K.dies = (p, of) => { p.diedOf = of; c.kill(p); };
  K.fame = (p, n) => { p.rep[p.faction] = Math.max(-10, Math.min(10, (p.rep[p.faction] || 0) + n)); };
  K.unbind = p => { if (!p.captive) return; p.captive = null; p.releasedY = c.W.year; c.W.captives = (c.W.captives || []).filter(i => i !== p.id); };
  K.blight = (town, years, best) => c.EXT.blight(town, years, best, c.w.last);
  K.move = (p, town) => { const t = c.W.places[town]; if (t) c.move(p, town, t.holder); };
  /* what it makes somebody else want: another working, or to have this one put right */
  K.wants = (row, p, heat, o = {}) => ({ key: 'magic', p: p.id, about: o.about || null, other: o.other, reason: o.reason || 'after', heat, info: { ...(o.info || {}), row, other: o.other } });
  K.right = (p, about, key, victim, heat, more = {}) => ({ key: 'setRight', p: p.id, about: about.id, other: victim ? victim.id : undefined, reason: key, heat,
    info: { mark: key, other: victim ? victim.id : undefined, hit: more.hit, secret: more.secret || undefined, row: info().row, self: info().self || (info().due && !info().mage) || undefined,
      mage0: info().mage /* they won't go back to the mage who did it */ } });
  return K;};
/* small helpers the rows' sentences share */
Object.assign(module.exports, { V: (p, k) => (p && p.vals && p.vals[k]) || 1, lead: s => s[0].toUpperCase() + s.slice(1), num: n => Number(n).toLocaleString('en-US'), one: (n,
  list) => list[n.v(list.length)] });
