// Story builder v0. usage: node builder.js <seed> [N=3]
// 1) WATCH: list every loose end in the finished history (many kinds, not just grudges).
// 2) RANK: by how long the chain of causes behind it is, how many living people it touches, how important they are,
//    and whether anyone alive still cares. Keep the top ones, never two of the same kind.
// 3) BUILD: cast it (giver = someone alive who wants an outcome they can't reach alone; obstacle = whoever stands in
//    the way and why), add today's pressures (hunger, debts, feuds), any secret near the cast, and possible endings.
// 4) REVIEW: score the draft on things we can count (turns, parties with a stake, a reveal, endings that cost someone,
//    a shape not already used). If it's thin, add layers from a pool of twists the world actually supports.
// Rule: anything said about the past comes from the log/state. Present-day detail the builder invents is marked "invented".
const S = require(`/home/claude/peoplesim/out/state_${process.argv[2]}.json`), LOG = require(`/home/claude/peoplesim/out/log_${process.argv[2]}.json`);
const N = +(process.argv[3] || 3), NOW = S.year;
const P = Object.fromEntries(S.persons.map(p => [p.id, p])), live = id => P[id] && !P[id].died ? P[id] : null;
const F = id => LOG[id] || LOG.find(f => f.id === id);
const nm = id => { if (!id) return 'someone'; if (P[id]) return P[id].full; for (const f of LOG) { if (f.actor === id && f.snap && f.snap.actor) return f.snap.actor.name; if (f.target === id && f.snap && f.snap.target) return f.snap.target.name; } return 'someone'; };
const fam = id => { const p = P[id]; return p ? [p.spouse, ...(p.parents || []), ...(p.children || [])].filter(Boolean) : []; };
const facOf = n => S.factions.find(f => f.name === n);
const leaderOf = n => { const f = facOf(n); return f && f.leader && f.leader.alive ? live(f.leader.id) : null; };
const isLeader = p => p && S.factions.some(f => f.leader && f.leader.id === p.id && f.leader.alive);
const lordOf = p => p && S.places.find(pl => pl.lord && pl.lord.id === p.id && pl.lord.alive);
const weight = p => !p ? 0 : isLeader(p) ? 3 : lordOf(p) ? 2 : p.role === 'head' ? 1.2 : .6;
const hostility = (a, b) => (S.wrongs || []).filter(w => ((w.by === a && w.to === b) || (w.by === b && w.to === a)) && w.y >= NOW - 30).reduce((s, w) => s + w.size, 0);
const factsAbout = ids => LOG.filter(f => ids.includes(f.actor) || ids.includes(f.target));

// ---------- 1. WATCH: loose ends ----------
const ends = [];
const add = e => ends.push(e);
for (const p of S.persons) if (!p.died) for (const g of p.goals || []) {
  const why = (g.why || [])[0] || '';
  const anchorY = +((/^(\d{3})/.exec(why) || [])[1] || NOW);
  if (g.type === 'avenge' || g.type === 'remove') { const t = live(g.target); if (t) add({ kind: 'grudge', seeker: p.id, other: t.id, why, y: anchorY, watcher: !!g.hold }); }
  if (g.type === 'truth') { const f = F(g.target); if (f) add({ kind: f.verb === 'killHidden' ? 'unsolved killing' : 'secret', seeker: p.id, other: live(f.actor) ? f.actor : null, fact: f.id, why, y: f.y, watcher: !!g.hold }); }
  if (g.type === 'returnHome') add({ kind: 'exile', seeker: p.id, fac: g.target, why, y: anchorY, watcher: !!g.hold });
  if (g.type === 'seat') add({ kind: 'ambition', seeker: p.id, other: (leaderOf(p.faction) || {}).id, why, y: NOW, watcher: !!g.hold });
  if (g.type === 'succession') add({ kind: 'no heir', seeker: p.id, why, y: NOW });
  if (g.type === 'standing') add({ kind: 'disgrace', seeker: p.id, why, y: NOW });
}
for (const f of LOG.filter(f => f.verb === 'killHidden' && live(f.actor) && !LOG.some(r => r.about === f.id && /reveal|truthFound/.test(r.verb)))) {
  if (ends.some(e => e.fact === f.id)) continue; const k = fam(f.target).map(live).filter(Boolean)[0]; if (k) add({ kind: 'unsolved killing', seeker: k.id, other: f.actor, fact: f.id, y: f.y }); }
for (const o of S.objects || []) if (o.lost || o.hidden || (o.holderFac && o.origin && o.holderFac !== o.origin)) {
  const hist = LOG.filter(f => f.relic === o.name || f.what === o.name), losers = hist.filter(f => /objectStolen|objectTaken/.test(f.verb)).map(f => f.tfac || (P[f.target] || {}).faction).filter(x => x && x !== o.holderFac && facOf(x) && !facOf(x).gone);
  add({ kind: 'relic', object: o, relicFacts: hist.map(f => f.id), y: hist[0] ? hist[0].y : 300, fac: losers.pop() || o.origin, holderFac: o.holderFac }); }
for (const f of LOG.filter(f => (f.verb === 'sentAway' || f.verb === 'sheltered') && f.y >= NOW - 6 && live(f.target))) {
  const guest = live(f.target), hostFac = f.tfac || (live(f.actor) || {}).faction, host = leaderOf(hostFac);
  if (host && host.goals.some(g => g.target === guest.id)) add({ kind: 'guest of an enemy', seeker: guest.id, other: host.id, fact: f.id, y: f.y }); }
for (const f of LOG.filter(f => (f.verb === 'bondSworn' || f.verb === 'swore') && f.fac && f.tfac && hostility(f.fac, f.tfac) >= 6)) add({ kind: 'broken oath', fact: f.id, y: f.y, fac: f.fac, holderFac: f.tfac });
for (const f of LOG.filter(f => ['elope', 'matchRefused'].includes(f.verb) && live(f.actor) && live(f.target) && f.y >= NOW - 15)) add({ kind: 'forbidden match', seeker: f.actor, other: f.target, fact: f.id, y: f.y });
for (const f of LOG.filter(f => f.verb === 'capture' && live(f.target) && P[f.target].captive)) add({ kind: 'captive', seeker: fam(f.target).find(id => live(id)), other: f.target, fact: f.id, y: f.y });

// ---------- 2. RANK ----------
function chain(e) { // how much history stands behind it: the cause links, plus earlier dealings between the same people or houses
  const seen = new Set(); const walk = id => { const f = F(id); if (!f || seen.has(id) || seen.size > 40) return; seen.add(id); if (f.cause != null) walk(f.cause); if (f.about != null) walk(f.about); };
  if (e.fact != null) walk(e.fact); for (const id of e.relicFacts || []) walk(id);
  const ids = [e.seeker, e.other].filter(Boolean);
  for (const f of factsAbout(ids)) if (ids.includes(f.actor) && ids.includes(f.target)) seen.add(f.id);
  if (e.fac && e.holderFac && e.kind !== 'relic') for (const f of LOG) if ((f.fac === e.fac && f.tfac === e.holderFac) || (f.fac === e.holderFac && f.tfac === e.fac)) seen.add(f.id);
  return seen; }
for (const e of ends) {
  const ch = chain(e); e.chain = [...ch].map(F).filter(Boolean).sort((a, b) => a.y - b.y);
  const ppl = new Set([e.seeker, e.other, ...e.chain.flatMap(f => [f.actor, f.target])].filter(id => live(id)));
  e.people = [...ppl];
  e.weight = e.people.reduce((s, id) => s + weight(live(id)), 0);
  e.cares = S.persons.filter(p => !p.died && (p.goals || []).some(g => [e.seeker, e.other, e.fact].includes(g.target))).length + (e.seeker ? 1 : 0);
  e.span = NOW - (e.chain[0] ? e.chain[0].y : e.y);
  e.score = +(Math.min(e.chain.length, 15) * 1.2 + Math.min(e.people.length, 8) + e.weight + e.cares * 1.5 + Math.min(e.span, 120) / 20).toFixed(1); }
ends.sort((a, b) => b.score - a.score);
const pick = [], usedPeople = new Set();
for (const e of ends) { if (pick.length >= N) break; if (pick.some(x => x.kind === e.kind)) continue; if ([e.seeker, e.other].some(id => id && usedPeople.has(id))) continue; pick.push(e); [e.seeker, e.other].forEach(id => id && usedPeople.add(id)); }

// ---------- 3. BUILD ----------
const recentHard = fac => LOG.filter(f => f.y >= NOW - 3 && (f.fac === fac || f.tfac === fac) && ['famine', 'badHarvest', 'grainDear', 'debtCalled', 'claimRefused', 'raid', 'placeTaken', 'siegeFailed', 'withhold', 'helpRefused'].includes(f.verb)).slice(-3);
const secretsNear = ids => LOG.filter(f => f.vis !== 'public' && f.y >= NOW - 60 && (ids.includes(f.actor) || ids.includes(f.target) || ids.some(id => fam(id).includes(f.target))) && ['killHidden', 'blackmail', 'forgery', 'hushPaid', 'buriedEvidence', 'theft', 'orderHides', 'joinedOrder', 'blameSpread'].includes(f.verb));
function build(e) {
  const seeker = live(e.seeker), other = live(e.other);
  const st = { kind: e.kind, score: e.score, history: e.chain.map(f => `${f.y}: ${f.verb}${f.actor ? ' ' + nm(f.actor) : ''}${f.target ? ' -> ' + nm(f.target) : ''}${f.fac ? ' [' + f.fac + (f.tfac ? ' vs ' + f.tfac : '') + ']' : ''}${f.vis !== 'public' ? ' (' + f.vis + ')' : ''}`).slice(-14), layers: [], endings: [] };
  // giver: someone who wants something they can't get alone
  const G = { grudge: other, 'unsolved killing': seeker, secret: seeker, exile: seeker, ambition: seeker, 'no heir': seeker, disgrace: seeker, 'guest of an enemy': seeker, 'forbidden match': seeker, captive: seeker && live(seeker), relic: leaderOf(e.fac) || null, 'broken oath': leaderOf(e.fac) }[e.kind];
  st.giver = G ? { id: G.id, name: G.full, faction: G.faction, place: G.place, temper: G.temper, rank: isLeader(G) ? 'leader' : lordOf(G) ? 'holds ' + lordOf(G).name : G.role || 'commoner' } : { name: '(invented) someone of ' + e.fac, invented: true };
  const FX = (e.fact != null && F(e.fact)) || {};
  st.wants = { grudge: `to stop ${seeker && seeker.full} before the old grudge is paid in blood (${e.why})`, 'unsolved killing': `to learn who killed ${nm(FX.target)} in ${FX.y}`, secret: `to learn who is behind ${FX.verb} (${e.why})`, exile: `to come home to ${e.fac}`, ambition: `the seat of ${seeker && seeker.faction}`, 'no heir': `an heir for ${seeker && seeker.faction}`, disgrace: `to win back their name`, 'guest of an enemy': `to get out of ${other && other.place} alive`, 'forbidden match': `to be with ${other && other.full}`, captive: `to get ${other && other.full} back`, relic: `${e.object && e.object.name} back from ${e.holderFac}`, 'broken oath': `to hold ${e.holderFac} to the oath of ${FX.y}` }[e.kind];
  // obstacle
  let O = e.kind === 'grudge' ? seeker : e.kind === 'relic' || e.kind === 'broken oath' ? leaderOf(e.holderFac) : e.kind === 'exile' ? leaderOf(e.fac) : other;
  let O2 = O; if (!O2 && FX.actor && !live(FX.actor)) { const h = (P[FX.actor] ? P[FX.actor].children : []).map(live).find(c => c && c.age >= 18); if (h) { O2 = h; st.culpritDead = `${nm(FX.actor)} is dead; ${h.full} is their child`; } }
  if (O2 && !O) st.obstacle = { name: O2.full, faction: O2.faction, place: O2.place, temper: O2.temper, why: 'child of the one who did it; stands to lose the family name' };
  if (O && e.kind === 'relic' && O.faction === (G || {}).faction) O = null;
  if (O) st.obstacle = { name: O.full, faction: O.faction, place: O.place, temper: O.temper, why: e.kind === 'grudge' ? e.why : e.kind === 'unsolved killing' ? 'did it, and is still free' : e.kind === 'exile' ? 'leads the people who threw them out' : e.kind === 'relic' ? 'holds it' : `${O.temper} temper` };
  // today's pressures
  const facs = [...new Set([st.giver.faction, O && O.faction, e.fac, e.holderFac].filter(Boolean))];
  st.pressures = facs.flatMap(f => recentHard(f).map(x => `${x.y}: ${x.verb} [${x.fac}${x.tfac ? ' vs ' + x.tfac : ''}]`));
  if (facs.length >= 2) { const h = hostility(facs[0], facs[1]); if (h) st.pressures.push(`${facs[0]} vs ${facs[1]}: bad blood (${h})`); }
  // secret near the cast
  const sec = secretsNear([e.seeker, e.other, G && G.id].filter(Boolean)).filter(f => f.id !== e.fact).pop();
  if (sec) st.hidden = `${sec.y}: ${sec.verb} by ${nm(sec.actor)}${sec.target ? ' against ' + nm(sec.target) : ''} — known to ${sec.truthKnowers || sec.knowers || '?'}`;
  // endings (each costs someone)
  const E = {
    grudge: [['talk the avenger down', `${seeker && seeker.full} lets the old wrong go, and is shamed for it at home`], ['warn the target', `${O && other && other.full} strikes first`], ['let it happen', `a death, and a new grudge`]],
    'unsolved killing': [['prove it publicly', `${(other || {}).full || 'the killer\'s family'} is ruined, and their house turns on the giver`], ['tell only the giver', 'private revenge'], ['take the killer\'s money', 'the giver never knows']],
    secret: [['expose the one behind it', 'the secret comes out with it'], ['buy the secret', 'the giver owes the player'], ['bury it', 'nothing changes']],
    exile: [['win a pardon', 'the leader loses face'], ['smuggle them home', 'a crime if discovered'], ['bring word they can\'t go home', 'the exile makes a life elsewhere, or turns outlaw']],
    ambition: [['help them take the seat', 'the old leader\'s people never forgive it'], ['warn the leader', 'the ambitious one is broken'], ['broker a promise of succession', 'both are bound']],
    'no heir': [['find and bring the heir', 'someone loses the child'], ['back a rival heir', 'a split house']],
    disgrace: [['clear their name', 'someone else takes the blame'], ['let it stand', 'they leave']],
    'guest of an enemy': [['get the guest home', 'the host is shamed'], ['make the host honour guest-right', 'the grudge is set aside, not ended'], ['look away', 'a killing that starts a war']],
    'forbidden match': [['help them run', 'both houses are shamed'], ['win the families over', 'a price is paid'], ['part them', 'a broken heart, and peace']],
    captive: [['ransom', 'coin to an enemy'], ['rescue', 'blood'], ['trade', 'someone else is handed over']],
    relic: [['buy it back', 'coin to the holders'], ['steal it', 'a new wrong between peoples'], ['argue it home', 'the holders lose face']],
    'broken oath': [['remind them with proof', 'they honour it grudgingly'], ['let it lie', 'the oath is dead']] }[e.kind] || [];
  st.endings = E.map(([how, cost]) => ({ how, cost }));
  return { st, e, O: O || O2, G }; }

// ---------- 4. REVIEW: count what makes a story full; add layers the world supports ----------
const shapesUsed = new Set();
function review(b) { const { st, e, O, G } = b;
  const score = () => ({ turns: st.layers.length, stakes: new Set([st.giver.name, st.obstacle && st.obstacle.name, ...st.layers.map(l => l.who)].filter(Boolean)).size, reveal: !!st.hidden || st.layers.some(l => l.reveal), costs: st.endings.length >= 2 && st.endings.every(x => x.cost), fresh: !shapesUsed.has(st.kind + '|' + st.layers.map(l => l.type).join(',')) });
  const pool = [];
  // a rival at home: someone in the giver's own faction with a goal against them or for their seat
  const rival = G && S.persons.find(p => !p.died && p.faction === G.faction && p.id !== G.id && (p.goals || []).some(g => g.target === G.id || g.type === 'seat'));
  if (rival) pool.push({ type: 'rival at home', who: rival.full, text: `${rival.full} (${rival.faction}) has their own aims against ${G.full} and would use this to get them`, reveal: true });
  // succession: the obstacle is old and has a grown child of a different temper
  if (O && O.age > 55) { const h = (O.children || []).map(live).find(c => c && c.age >= 18 && c.temper !== O.temper); if (h) pool.push({ type: 'the heir', who: h.full, text: `${O.full} is ${O.age}; ${h.full}, ${h.temper} where ${O.full.split(' ')[0]} is ${O.temper}, will decide this when ${O.full.split(' ')[0]} is gone` }); }
  // a third party that gains if this goes badly
  const facs = [G && G.faction, O && O.faction].filter(Boolean);
  const third = S.factions.filter(f => !f.gone && !facs.includes(f.name)).map(f => ({ f, h: facs.reduce((s, x) => s + hostility(f.name, x), 0) })).sort((a, b) => b.h - a.h)[0];
  if (third && third.h >= 4) pool.push({ type: 'third party', who: third.f.name, text: `${third.f.name} has bad blood with ${facs.join(' and ')} and gains if this ends in blood` });
  // someone who already knows more than they say
  const knower = e.fact != null && S.persons.find(p => !p.died && (p.knows || []).includes(e.fact) && ![e.seeker, e.other].includes(p.id));
  if (knower) pool.push({ type: 'a witness', who: knower.full, text: `${knower.full} knows what really happened and has kept quiet`, reveal: true });
  // a debt that binds one side to another
  const debt = (S.loans || []).find(l => facs.includes(l.to) || facs.includes(l.from));
  if (debt) pool.push({ type: 'a debt', who: debt.from, text: `${debt.to} owe ${debt.from} ${debt.amount.toLocaleString()} coin for ${debt.what}, due ${debt.due}` });
  // the place itself: an old site near the giver's town with something in it now
  st.layers = []; let s = score(); const target = e.score > 25 ? 3 : e.score > 15 ? 2 : 1;
  for (const l of pool) { if (s.turns >= target && s.reveal && s.stakes >= 3) break; st.layers.push(l); s = score(); }
  st.review = s; shapesUsed.add(st.kind + '|' + st.layers.map(l => l.type).join(','));
  return st; }

const out = [], castUsed = new Set();
for (const e of ends) { if (out.length >= N) break; if (out.some(x => x.kind === e.kind)) continue;
  const b = build(e); const cast = [b.st.giver.name, b.st.obstacle && b.st.obstacle.name].filter(Boolean);
  if (cast.some(c => castUsed.has(c))) continue; cast.forEach(c => castUsed.add(c)); out.push(review(b)); }
console.log(JSON.stringify({ seed: S.seed, year: NOW, looseEnds: ends.length, kinds: ends.reduce((m, e) => (m[e.kind] = (m[e.kind] || 0) + 1, m), {}), top: ends.slice(0, 10).map(e => `${e.score} ${e.kind}: ${nm(e.seeker || '')} ${e.other ? '/ ' + nm(e.other) : ''}${e.object ? e.object.name : ''}`), stories: out }, null, 1));
