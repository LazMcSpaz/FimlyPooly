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
const SP = require('./setpieces.js'), SUP = require('./support.js'), supUsed = new Map(), wArg = process.argv.indexOf('--world'), WORLD = wArg > 0 ? require(process.argv[wArg + 1]) : { sites: [], places: [] };
const siteKey = x => `${x.type}/${(x.occupant || {}).kind}`;
const near = (town, classes) => WORLD.sites.filter(x => x.nearTown === town && (SP.BY_SITE[siteKey(x)] || []).some(c => classes.includes(c)));
const P = Object.fromEntries(S.persons.map(p => [p.id, p])), live = id => P[id] && !P[id].died ? P[id] : null;
const F = id => LOG[id] || LOG.find(f => f.id === id);
const nm = id => { if (!id) return 'someone'; if (P[id]) return P[id].full; for (const f of LOG) { if (f.actor === id && f.snap && f.snap.actor) return f.snap.actor.name; if (f.target === id && f.snap && f.snap.target) return f.snap.target.name; } return 'someone'; };
const fam = id => { const p = P[id]; return p ? [p.spouse, ...(p.parents || []), ...(p.children || [])].filter(Boolean) : []; };
function tie(a, b) { const A = P[a], B = P[b]; if (!A || !B || a === b) return null;
  const par = x => (P[x] || {}).parents || [], kids = x => (P[x] || {}).children || [];
  if (A.spouse === b) return 'spouse'; if (par(a).includes(b)) return 'parent'; if (kids(a).includes(b)) return 'child';
  if (par(a).some(x => par(b).includes(x))) return 'sibling'; if (par(a).some(x => par(x).includes(b))) return 'grandparent'; if (kids(a).some(x => kids(x).includes(b))) return 'grandchild';
  if (par(a).some(x => par(x).some(y => kids(y).includes(b) && !par(a).includes(b)))) return 'aunt or uncle'; if (par(b).some(x => par(x).some(y => kids(y).includes(a) && !par(b).includes(a)))) return 'niece or nephew';
  return null; }
const facOf = n => S.factions.find(f => f.name === n);
const leaderOf = n => { const f = facOf(n); return f && f.leader && f.leader.alive ? live(f.leader.id) : null; };
const isLeader = p => p && S.factions.some(f => f.leader && f.leader.id === p.id && f.leader.alive);
const lordOf = p => p && S.places.find(pl => pl.lord && pl.lord.id === p.id && pl.lord.alive);
const weight = p => !p ? 0 : isLeader(p) ? 3 : lordOf(p) ? 2 : p.role === 'head' ? 1.2 : .6;
const hostility = (a, b) => (S.wrongs || []).filter(w => ((w.by === a && w.to === b) || (w.by === b && w.to === a)) && w.y >= NOW - 30).reduce((s, w) => s + w.size, 0);
const factsAbout = ids => LOG.filter(f => ids.includes(f.actor) || ids.includes(f.target));

// a plain sentence for an event: the timeline's own sentence when there is one, else a short one built here
const rootOf = f => { let r = f, n = 0; while (r && r.verb === 'blameSpread' && r.about != null && F(r.about) && n++ < 20) r = F(r.about); return r; };
const DESC0 = { hushThreat: f => `${nmF(f, 'actor')} threatened ${nmF(f, 'target')} into keeping quiet`, debtCalled: f => `${f.fac || nmF(f, 'actor')} called in a debt from ${f.tfac || nmF(f, 'target')}`, objectNotSold: f => `${f.what || 'a treasure'} was offered for sale and not sold`, claimRefused: f => `${f.tfac || nmF(f, 'target')} refused a claim from ${f.fac || nmF(f, 'actor')}`, helpRefused: f => `${(f.snap && f.snap.actor && f.snap.actor.faction) || f.fac} refused help to ${(f.snap && f.snap.target && f.snap.target.faction) || f.tfac || 'them'}`, siegeFailed: f => `${f.fac} besieged ${f.place} and failed`, famine: f => `famine struck ${f.fac}`, badHarvest: f => `the harvest failed for ${f.fac}`, raid: f => `${f.fac} raided ${f.tfac}` };
const DESC = { ...DESC0, blameSpread: f => { const r = rootOf(f); const rs = r && r !== f ? (r.say || (r.verb !== 'blameSpread' && DESC0[r.verb] ? DESC0[r.verb](r) : 'an older wrong')).replace(/\.$/, '') : null; return r && r !== f && r.actor === f.actor ? `${nmF(f, 'actor')} quietly spread word blaming ${nmF(f, 'target')}, to cover their own part in this: ${rs}` : `${nmF(f, 'actor')} quietly spread word that ${nmF(f, 'target')} was to blame${rs ? ` for this: ${rs}` : ''}`; },
  orderHides: f => `${f.order || 'a secret order'} hid ${f.what} away${f.fromFac ? ` from ${f.fromFac}` : ''}`, joinedOrder: f => `${nm(f.actor)} secretly joined ${f.order || 'a secret order'}`,
  objectStolen: f => `${nm(f.actor)} secretly stole ${f.what}${f.tfac ? ` from ${f.tfac}` : ''}`, killHidden: f => `${nm(f.target)} was killed in secret by ${nm(f.actor)}${f.shown && f.shown !== f.actor ? `, and ${nm(f.shown)} was blamed` : ''}`,
  blackmail: f => `${nm(f.actor)} blackmailed ${nm(f.target)}`, forgery: f => `${nm(f.actor)} forged ${f.what || 'a document'}`, hushPaid: f => `${nm(f.actor)} paid to keep something quiet`, buriedEvidence: f => `${nm(f.actor)} buried the evidence` };
const nmF = (f, role) => { const id = f[role === 'actor' ? 'actor' : role === 'target' ? 'target' : 'shown']; return (id && P[id] && P[id].full) || (f.snap && f.snap[role] && f.snap[role].name) || nm(id); };
const readable = f => f && (f.say || DESC[f.verb]);
const say = f => f.say || (DESC[f.verb] ? DESC[f.verb](f) + '.' : `${nmF(f, 'actor')} and ${nmF(f, 'target')}: an event of ${f.y}.`);

// ---------- the whole character card: wants, values, standing, wealth ----------
const GOALW = { avenge: g => `to see ${nm(g.target)} pay`, remove: g => `${nm(g.target)} out of the way`, truth: g => `to learn the truth behind this: ${F(g.target) ? say(F(g.target)).replace(/\.$/, '') : 'an old wrong'}`, seat: () => 'to lead their people', succession: () => 'an heir they can trust', wealth: () => 'to be rich', marry: () => 'to marry', standing: () => 'to win back their good name', returnHome: () => 'to go home', faith: () => 'to see their faith honoured', patron: () => 'a powerful patron', orderRecruit: () => 'to bring others into their order', orderSteer: () => 'to steer their order', leverage: () => 'a hold over someone' };
const VALW = { honour: ['proud of their word', 'careless of their word'], order: ['set on the old ways', 'impatient with custom'], mercy: ['quick to forgive', 'slow to forgive'], fair: ['fair-minded', 'willing to bend a rule'], piety: ['devout', 'scornful of the shrines'], kin: ['puts family above everything', 'cool towards their own family'], outsiders: ['open to strangers', 'wary of outsiders'] };
const OLDAGE = (() => { const a = S.persons.filter(p => !p.died).map(p => p.age).sort((x, y) => y - x); return a[Math.floor(a.length / 10)] || 80; })();
const VMEAN = (() => { const m = {}, n = {}; for (const p of S.persons) if (!p.died) for (const [k, x] of Object.entries(p.vals || {})) { m[k] = (m[k] || 0) + x; n[k] = (n[k] || 0) + 1; } for (const k in m) m[k] /= n[k]; return m; })();
function card(p) { if (!p) return null; const v = Object.entries(p.vals || {}).map(([k, x]) => [k, x - (VMEAN[k] || 1)]).sort((a, b) => b[1] - a[1]);
  const high = v.filter(([, x]) => x >= 0.2).slice(0, 2).map(([k]) => k), low = v.filter(([, x]) => x <= -0.2).slice(-1).map(([k]) => k);
  const rep = Object.entries(p.rep || {}), bad = rep.filter(([, x]) => x <= -3).sort((a, b) => a[1] - b[1]), good = rep.filter(([, x]) => x >= 3);
  return { wants: (p.goals || []).map(g => (GOALW[g.type] || (() => null))(g)).filter(Boolean).filter((w, i, a) => a.indexOf(w) === i),
    values: [...high.map(k => VALW[k] && VALW[k][0]), ...low.map(k => VALW[k] && VALW[k][1])].filter(Boolean), high, low,
    distrusted: bad.length >= 3 ? 'distrusted by most of the island' : bad.length ? `distrusted by ${bad.map(([f]) => f).slice(0, 2).join(' and ')}` : null,
    friends: rep.filter(([, x]) => x >= 5).map(([f]) => f).slice(0, 3), wealth: p.coin == null ? null : p.coin < 300 ? 'poor' : p.coin > 6000 ? 'rich' : 'comfortable', coin: p.coin, age: p.age, temper: p.temper }; }

// ---------- 1. WATCH: loose ends ----------
const ends = [];
const add = e => ends.push(e);
for (const p of S.persons) if (!p.died) for (const g of p.goals || []) {
  const why = (g.why || [])[0] || '';
  const anchorY = +((/^(\d{3})/.exec(why) || [])[1] || NOW);
  if (g.type === 'avenge' || g.type === 'remove') { const t = live(g.target); const causeF = g.causeId != null ? F(g.causeId) : null; const helped = LOG.some(f => f.y >= NOW - 5 && ['sentAway', 'sheltered', 'helpGiven', 'forgiven'].includes(f.verb) && ((f.actor === p.id && f.target === g.target) || (f.actor === g.target && f.target === p.id))); if (t && !tie(p.id, t.id) && !helped) add({ kind: 'grudge', seeker: p.id, other: t.id, fact: causeF ? causeF.id : undefined, why: causeF ? `${causeF.y}: ${say(causeF)}` : why, y: causeF ? causeF.y : anchorY, watcher: !!g.hold }); }
  if (g.type === 'truth') { const f = F(g.target); if (f) add({ kind: f.verb === 'killHidden' ? 'unsolved killing' : 'secret', seeker: p.id, other: live(f.actor) ? f.actor : null, fact: f.id, why, y: f.y, watcher: !!g.hold }); }
  if (g.type === 'returnHome') add({ kind: 'exile', seeker: p.id, fac: g.target, why, y: anchorY, watcher: !!g.hold });
  if (g.type === 'seat') add({ kind: 'ambition', seeker: p.id, other: (leaderOf(p.faction) || {}).id, why, y: NOW, watcher: !!g.hold });
  if (g.type === 'succession') add({ kind: 'no heir', seeker: p.id, why, y: NOW });
  if (g.type === 'standing') add({ kind: 'disgrace', seeker: p.id, why, y: NOW });
}
for (const f of LOG.filter(f => f.verb === 'killHidden' && live(f.actor) && !LOG.some(r => r.about === f.id && /reveal|truthFound/.test(r.verb)))) {
  if (ends.some(e => e.fact === f.id)) continue; const k = fam(f.target).map(live).filter(Boolean)[0]; if (k) add({ kind: 'unsolved killing', seeker: k.id, other: f.actor, fact: f.id, y: f.y }); }
const seenObj = new Set(); for (const o of (S.objects || []).slice().reverse()) if (!seenObj.has(o.name) && seenObj.add(o.name)) if (o.lost || o.hidden || (o.holderFac && o.origin && o.holderFac !== o.origin)) {
  const hidF = LOG.find(f => f.verb === 'orderHides' && f.what === o.name);
  const movedSince = hidF && LOG.some(f => f.y >= hidF.y && f.id !== hidF.id && (f.what === o.name || f.relic === o.name) && /objectStolen|objectTaken|objectShown|objectSold|componentGot/.test(f.verb));
  if (movedSince) continue; // the state's hidden flag is stale: it has moved since
  if ((o.hiddenBy || (o.hiddenBy === undefined && o.hidden)) && hidF && hidF.order === (o.hiddenBy || hidF.order) && facOf(o.origin) && !facOf(o.origin).gone) {
    const hider = [hidF.actor, ...(hidF.helpers || [])], mem = S.persons.filter(p => !p.died && (hider.some(h => h === p.id || tie(h, p.id))) && LOG.some(f => f.verb === 'joinedOrder' && f.actor === p.id && f.order === hidF.order)).sort((a, b) => (b.place === o.place) - (a.place === o.place) || weight(b) - weight(a))[0];
    if (mem && leaderOf(o.origin) && leaderOf(o.origin).id !== mem.id) { add({ kind: 'hidden relic', object: o, order: hidF.order, seeker: leaderOf(o.origin).id, other: mem.id, fact: hidF.id, relicFacts: LOG.filter(f => f.relic === o.name || f.what === o.name).map(f => f.id), y: hidF.y, fac: o.origin }); continue; } }
  const hist = LOG.filter(f => f.relic === o.name || f.what === o.name), losers = hist.filter(f => /objectStolen|objectTaken/.test(f.verb)).map(f => f.tfac || (P[f.target] || {}).faction).filter(x => x && x !== o.holderFac && facOf(x) && !facOf(x).gone);
  const giverFac = o.holderFac !== o.origin ? o.origin : null; if (!giverFac || !facOf(giverFac) || facOf(giverFac).gone) continue;
  add({ kind: o.holderFac !== o.origin ? 'relic' : 'relic claim', object: o, relicFacts: hist.map(f => f.id), y: hist[0] ? hist[0].y : 300, fac: giverFac, holderFac: o.holderFac }); }
for (const f of LOG.filter(f => (f.verb === 'sentAway' || f.verb === 'sheltered') && f.y >= NOW - 6 && live(f.target))) {
  const guest = live(f.target), hostFac = f.tfac || (live(f.actor) || {}).faction, host = leaderOf(hostFac);
  if (host && host.goals.some(g => g.target === guest.id)) add({ kind: 'guest of an enemy', seeker: guest.id, other: host.id, fact: f.id, y: f.y }); }
for (const f of LOG.filter(f => (f.verb === 'bondSworn' || f.verb === 'swore') && f.fac && f.tfac && hostility(f.fac, f.tfac) >= 6)) add({ kind: 'broken oath', fact: f.id, y: f.y, fac: f.fac, holderFac: f.tfac });
for (const f of LOG.filter(f => ['elope', 'matchRefused'].includes(f.verb) && live(f.actor) && live(f.target) && f.y >= NOW - 15 && live(f.actor).spouse !== f.target)) add({ kind: 'forbidden match', seeker: f.actor, other: f.target, fact: f.id, y: f.y });
for (const f of LOG.filter(f => f.verb === 'capture' && live(f.target) && P[f.target].captive)) add({ kind: 'captive', seeker: fam(f.target).find(id => live(id)), other: f.target, fact: f.id, y: f.y });

const beastGone = f => { const names = [f.beast, ...LOG.filter(x => x.verb === 'beastNamed' && x.beast === f.beast && x.y >= f.y).map(x => (/"([^"]+)"/.exec(x.say || '') || [])[1]).filter(Boolean)];
  return LOG.some(x => x.y >= f.y && x.id !== f.id && /beastChampion|beastSlain|legendDied|greatHunt$|beastHunted/.test(x.verb) && names.some(n => n && JSON.stringify(x).includes(n))); };
for (const f of LOG.filter(f => ['beastCame', 'legendCame'].includes(f.verb) && f.y >= NOW - 8 && f.place && !beastGone(f))) {
  const pl = S.places.find(x => x.name === f.place), lord = pl && pl.lord && live(pl.lord.id);
  const folk = S.persons.filter(p => !p.died && p.place === f.place && p.age >= 18).sort((a, b) => weight(b) - weight(a));
  if (lord || folk[0]) add({ kind: 'beast', invented: true, seeker: (lord || folk[0]).id, beast: f.beast, fact: f.id, y: f.y, place: f.place }); }
for (const f of LOG.filter(f => ['famine', 'grainDear', 'rationing', 'badHarvest'].includes(f.verb) && f.y >= NOW - 2 && f.fac && readable(f))) {
  const l = leaderOf(f.fac); if (l && !ends.some(e => e.kind === 'hunger' && e.fac === f.fac)) add({ kind: 'hunger', invented: true, seeker: l.id, fac: f.fac, fact: f.id, y: f.y }); }

// more present-day starters (invented stories): raids, lost towns, new heirs, debts falling due, turncoats, wardens asking for help
for (const f of LOG.filter(f => ['cattleRaid', 'plunder', 'raid'].includes(f.verb) && f.y >= NOW - 3 && readable(f) && live(f.actor))) {
  const v = (f.target && live(f.target)) || leaderOf(f.tfac); if (v && v.faction !== live(f.actor).faction) add({ kind: 'raided', invented: true, seeker: v.id, other: f.actor, fact: f.id, y: f.y }); }
for (const f of LOG.filter(f => f.verb === 'placeTaken' && f.y >= NOW - 15 && f.tfac && facOf(f.tfac) && !facOf(f.tfac).gone)) {
  const pl = S.places.find(x => x.name === f.place); if (!pl || pl.holder === f.tfac) continue;
  const held = (pl.held || []).slice().sort((a, b) => a.until - b.until), ix = held.findIndex(h => h.fac === f.tfac && h.until === f.y), since = ix > 0 ? held[ix - 1].until : 300; if (ix < 0 || f.y - since < 10) continue; const lord = pl.lord && live(pl.lord.id), old = leaderOf(f.tfac);
  if (old && lord && !ends.some(e => e.kind === 'lost town' && e.place === f.place)) add({ kind: 'lost town', invented: true, seeker: old.id, other: lord.id, fact: f.id, y: f.y, place: f.place }); }
for (const f of LOG.filter(f => f.verb === 'heirNamed' && f.y >= NOW - 4 && live(f.target) && live(f.target).age < 40)) {
  const h = live(f.target), rival = S.persons.filter(p => !p.died && p.faction === h.faction && p.id !== h.id && !tie(p.id, h.id) && p.age > h.age + 10).sort((a, b) => ((b.goals || []).some(g => g.type === 'seat') - (a.goals || []).some(g => g.type === 'seat')) || weight(b) - weight(a))[0];
  if (rival) add({ kind: 'young heir', invented: true, seeker: h.id, other: rival.id, fact: f.id, y: f.y }); }
for (const l of S.loans || []) if (l.due <= NOW + 3 && leaderOf(l.from) && leaderOf(l.to)) add({ kind: 'debt due', invented: true, seeker: leaderOf(l.from).id, other: leaderOf(l.to).id, loan: l, y: l.y });
for (const f of LOG.filter(f => f.verb === 'defected' && f.y >= NOW - 15 && live(f.actor) && leaderOf(f.fac))) add({ kind: 'turncoat', invented: true, seeker: leaderOf(f.fac).id, other: f.actor, fact: f.id, y: f.y });
for (const f of LOG.filter(f => f.verb === 'orderBegs' && f.y >= NOW - 5 && readable(f)).slice(-1)) {
  const seg = ((f.say || '').split(/gave;|gave,/)[1] || ''); const refusers = S.factions.filter(x => !x.gone && seg.includes(x.name)); const r0 = refusers.map(x => leaderOf(x.name)).find(Boolean);
  const warden = S.persons.find(p => !p.died && LOG.some(j => j.verb === 'joinedOrder' && j.actor === p.id && (f.say || '').includes(j.order || '@@')));
  if (r0 && warden && warden.faction !== r0.faction) add({ kind: 'wardens', invented: true, seeker: warden.id, other: r0.id, fact: f.id, y: f.y }); }

// recent trouble between two people or sides: each makes its own kind of present-day story
const RECENT = { theft: ['theft', f => live(f.target) || leaderOf(f.tfac), f => live(f.actor)], theftFail: ['theft', f => live(f.target) || leaderOf(f.tfac), f => live(f.actor)],
  incident: ['clash', f => leaderOf(f.tfac) || leaderOf(f.fac), f => leaderOf(f.fac) !== leaderOf(f.tfac) ? leaderOf(f.fac) : null], attackFail: ['attempt', f => live(f.target), f => live(f.actor)],
  forgery: ['forgery', f => leaderOf(f.tfac) || null, f => live(f.actor)], duelRefused: ['insult', f => live(f.target), f => live(f.actor)], objectShown: ['treasure', f => leaderOf(f.tfac) || null, f => live(f.actor)],
  marry: ['match', f => live(f.actor), f => (f.fac !== f.tfac && hostility(f.fac, f.tfac) >= 3) ? leaderOf(f.fac) : null] };
for (const f of LOG.filter(f => RECENT[f.verb] && f.y >= NOW - 3 && readable(f))) { const [kind, g, o] = RECENT[f.verb]; const G0 = g(f), O0 = o(f);
  if (G0 && O0 && G0.id !== O0.id && !tie(G0.id, O0.id) && !ends.some(e => e.fact === f.id)) add({ kind, invented: true, seeker: G0.id, other: O0.id, fact: f.id, y: f.y }); }
for (const f of LOG.filter(f => ['claimRefused', 'peaceRefused', 'withhold', 'apologyRefused', 'tributeRefused', 'helpRefused'].includes(f.verb) && f.y >= NOW - 3 && f.fac && f.tfac && f.fac !== f.tfac && readable(f))) { const a = f.verb === 'helpRefused' ? live(f.target) || leaderOf(f.tfac) : leaderOf(f.fac), b = f.verb === 'helpRefused' ? live(f.actor) || leaderOf(f.fac) : leaderOf(f.tfac); if (a && b && a.id !== b.id && !ends.some(e => e.kind === 'standoff' && e.seeker === a.id)) add({ kind: 'standoff', invented: true, seeker: a.id, other: b.id, fact: f.id, y: f.y, want: `a way past this: ${say(f)}` }); }
for (const f of LOG.filter(f => ['beastFed', 'beastHuntFailed', 'beastSlayFailed'].includes(f.verb) && f.y >= NOW - 4 && f.beast && !beastGone(f))) { const pl = f.place && S.places.find(x => x.name === f.place); const g = (f.place && holderOf(f.place)) || leaderOf(f.fac); if (g && !ends.some(e => e.kind === 'beast' && e.beast === f.beast)) add({ kind: 'beast', invented: true, seeker: g.id, other: f.verb === 'beastFed' && live(f.actor) && live(f.actor).id !== g.id ? f.actor : undefined, beast: f.beast, fact: f.id, y: f.y, place: f.place, want: f.verb === 'beastFed' ? `${f.beast} dealt with, and whoever has been feeding it stopped: ${say(f)}` : `${f.beast} dealt with at last: ${say(f)}` }); }
for (const f of LOG.filter(f => ['guildChallenge', 'guildSplit'].includes(f.verb) && f.y >= NOW - 4 && live(f.actor) && live(f.target))) add({ kind: 'guild rivalry', invented: true, seeker: f.target, other: f.actor, fact: f.id, y: f.y, guild: f.rival, rival: f.guild, want: `${f.rival} still standing as the island's ${/Company|Band|Blades|Oath|Hall|Cord|Nine|Shield/.test(f.rival) ? 'company' : 'guild'}, and ${f.guild} put in its place: ${say(f)}` });
for (const f of LOG.filter(f => f.verb === 'guildCrime' && f.vis === 'public' && f.y >= NOW - 3 && f.tfac && live(f.actor))) { const g = leaderOf(f.tfac); if (g && !ends.some(e => e.kind === 'syndicate' && e.guild === f.guild)) add({ kind: 'syndicate', invented: true, seeker: g.id, other: f.actor, fact: f.id, y: f.y, guild: f.guild, want: `${f.guild} made to pay for what they did, and their people in our towns found: ${say(f)}` }); }
for (const f of LOG.filter(f => f.verb === 'hushThreat' && f.y >= NOW - 4 && live(f.actor) && live(f.target))) add({ kind: 'threatened', invented: true, seeker: f.target, other: f.actor, fact: f.id, y: f.y, want: `to be free of ${nm(f.actor)}'s threat, and to speak if they choose: ${say(f)}` });
for (const f of LOG.filter(f => f.verb === 'lesserNoticed' && f.y >= NOW - 4 && f.place && !beastGone(f))) { const pl = S.places.find(x => x.name === f.place), lord = pl && pl.lord && live(pl.lord.id); if (lord) add({ kind: 'beast', invented: true, seeker: lord.id, beast: f.beast, fact: f.id, y: f.y, place: f.place }); }

// places that start a story by themselves: a sealed barrow, a shrine with an unsure keeper, a tower whose wards still wake
function holderOf(t) { const pl = S.places.find(x => x.name === t); return pl && pl.lord && live(pl.lord.id) && live(pl.lord.id).faction === pl.holder ? live(pl.lord.id) : S.persons.filter(p => !p.died && p.place === t && p.age >= 20).sort((a, b) => weight(b) - weight(a))[0]; };
for (const x of WORLD.sites) { const cls = SP.BY_SITE[siteKey(x)]; if (!cls) continue;
  const town = x.nearTown || (WORLD.places.filter(p => p.detail).sort((a, b) => Math.hypot(a.x - x.x, a.y - x.y) - Math.hypot(b.x - x.x, b.y - x.y))[0] || {}).name;
  const folk = S.persons.filter(p => !p.died && p.place === town && p.age >= 20);
  const fit = p => { let sc = weight(p), why = null, me = null; const v = card(p);
    if (/barrow|shrine|battlefield|delve/.test(x.type) && v.high.includes('piety')) { sc += 3; why = `${p.full.split(' ')[0]} is devout, and cannot leave ${x.name} as it is`; me = `I can't leave ${x.name} as it is. It's not right, before the gods or the dead.`; }
    if (/delve|barrow|landmark|wreck|cave/.test(x.type) && (p.goals || []).some(g => g.type === 'wealth')) { sc += 3; why = `${p.full.split(' ')[0]} wants to be rich, and has heard what is inside`; me = `I've heard what's inside ${x.name}, and I mean to have it.`; }
    const pastF = (x.layers || []).map(l => l.text).join(' '); if (S.factions.some(f => f.name === p.faction && pastF.includes(f.name.replace(/^the /, '')))) { sc += 2; if (!why) { why = `${p.faction}'s own history is in that place`; me = `My people's own history is in ${x.name}.`; } }
    return { p, sc, why, me }; };
  const best = folk.map(fit).sort((a, b) => b.sc - a.sc)[0];
  const g = best && best.why ? best.p : holderOf(town); const cardWhy = best && best.why && best.p === g ? best.why : null, cardMe = cardWhy ? best.me : null; if (!g) continue;
  const past = (x.layers || []).filter(l => !/^now:/.test(l.text)), claim = past.length && S.factions.find(f => !f.gone && f.name !== g.faction && past.some(l => l.text.includes(f.name.replace(/^the /, ''))));
  // who would object: the side whose past is in the place, or the keeper of the place's faith
  const other = claim ? leaderOf(claim.name) : null;
  add({ kind: 'place', invented: true, cardWhy, cardMe, setpiece: cls[0], alt: cls.slice(1), site: x, town, seeker: g.id, other: other && other.id !== g.id ? other.id : null, y: past[0] ? past[0].year : NOW, past }); }

// more loose ends from the rest of the record
const after = (f, re, test) => LOG.some(x => x.y >= f.y && x.id !== f.id && re.test(x.verb) && test(x));
for (const f of LOG.filter(f => f.verb === 'swallowed')) { const pl = S.places.find(x => x.name === f.place); const last = pl && (pl.held || []).slice(-1)[0]; const fac = (last && last.fac) || (LOG.find(x => x.verb === 'foundedSettlement' && x.place === f.place) || {}).fac; const g = fac && leaderOf(fac);
  if (g && !after(f, /reclaim|resettle|founded/, x => x.place === f.place)) add({ kind: 'swallowed town', fact: f.id, seeker: g.id, y: f.y, want: `what was left in ${f.place} when the Overgrowth swallowed it in ${f.y}; ${fac} held it then` }); }
for (const f of LOG.filter(f => f.verb === 'legendSlept' && f.beast && !after(f, /legend(Came|Died|Hunt)|beastSlain|beastChampion/, x => JSON.stringify(x).includes(f.beast)))) { const g = holderOf(f.place); if (g) add({ kind: 'sleeping legend', fact: f.id, seeker: g.id, y: f.y, want: `to be sure of ${f.beast}, which went back to sleep near ${f.place} in ${f.y}: ${say(f)}` }); }
for (const f of LOG.filter(f => f.verb === 'rescueFailed' && live(f.target) && P[f.target].captive)) add({ kind: 'captive', fact: f.id, seeker: (leaderOf(f.fac) || {}).id, other: (leaderOf(f.tfac) || {}).id, y: f.y, want: `${nm(f.target)} home, still held by ${f.tfac} after a failed rescue in ${f.y}` });
for (const f of LOG.filter(f => f.verb === 'hostage' && live(f.target) && P[f.target].captive)) add({ kind: 'hostage', fact: f.id, seeker: (leaderOf(f.tfac) || {}).id, other: live(f.actor) ? f.actor : (leaderOf(f.fac) || {}).id, y: f.y, want: `${nm(f.target)}, held hostage since ${f.y}, back` });
for (const f of LOG.filter(f => ['appealRejected', 'rulingIgnored'].includes(f.verb) && f.y >= NOW - 30 && live(f.actor) && live(f.target))) add({ kind: 'defied ruling', fact: f.id, seeker: f.verb === 'rulingIgnored' ? f.target : f.actor, other: f.verb === 'rulingIgnored' ? f.actor : f.target, y: f.y, want: `justice that was refused: ${say(f)}` });
for (const f of LOG.filter(f => f.verb === 'affairKnown' && f.y >= NOW - 20 && live(f.actor) && live(f.target))) { const sp = [P[f.actor].spouse, P[f.target].spouse].map(live).find(Boolean); add({ kind: 'affair', fact: f.id, seeker: f.actor, other: sp ? sp.id : f.target, y: f.y, want: `a way through what everyone now knows: ${say(f)}` }); }
for (const f of LOG.filter(f => f.verb === 'bondRival' && live(f.actor) && live(f.target))) add({ kind: 'rivalry', fact: f.id, seeker: f.target, other: f.actor, y: f.y, want: `to be rid of a rival's envy: ${say(f)}` });
for (const f of LOG.filter(f => ['prophetPreached', 'converted'].includes(f.verb) && f.y >= NOW - 15 && live(f.actor) && readable(f))) { const o = S.persons.filter(p => !p.died && p.faction === f.fac && p.id !== f.actor && !tie(p.id, f.actor)).sort((a, b) => weight(b) - weight(a))[0]; if (o) add({ kind: 'new faith', fact: f.id, seeker: o.id, other: f.actor, y: f.y, want: `to know what this new teaching will do to their people: ${say(f)}` }); }
for (const f of LOG.filter(f => ['placeAbandoned', 'townEmptying'].includes(f.verb) && f.place && readable(f))) { const g = holderOf(f.place); const gone = f.beast && beastGone({ ...f, beast: f.beast }); const killedY = gone ? (LOG.find(x => x.y >= f.y && /beastChampion|beastSlain|legendDied|greatHunt$|beastHunted/.test(x.verb) && JSON.stringify(x).includes(f.beast)) || {}).y : null; if (g && !ends.some(e => e.kind === 'abandoned' && e.place === f.place)) add({ kind: 'abandoned', fact: f.id, seeker: g.id, place: f.place, y: f.y, want: `the land and what was left behind${killedY ? `, now that ${f.beast} is dead (killed ${killedY})` : ''}: ${say(f).replace(/\.$/, '')}` }); }
for (const f of LOG.filter(f => f.verb === 'greatHuntUnanswered' && f.beast && !after(f, /beastSlain|beastHunted|beastChampion|legendDied|greatHunt$/, x => JSON.stringify(x).includes(f.beast)))) { const g = leaderOf(f.fac); if (g) add({ kind: 'beast', fact: f.id, seeker: g.id, y: f.y, beast: f.beast, place: f.place, want: `${f.beast} dead at last; ${say(f)}` }); }
for (const f of LOG.filter(f => f.verb === 'foundedSettlement' && f.y >= NOW - 25)) { const g = holderOf(f.place) || leaderOf(f.fac); if (g) add({ kind: 'new settlement', invented: true, fact: f.id, seeker: g.id, y: f.y, want: `the new settlement to last its first hard years: ${say(f)}` }); }
for (const f of LOG.filter(f => f.verb === 'zoneNear' && f.y >= NOW - 15 && f.place && !LOG.some(x => x.verb === 'swallowed' && x.place === f.place))) { const g = holderOf(f.place) || leaderOf((S.places.find(x => x.name === f.place) || {}).holder); if (g && !ends.some(e => e.kind === 'the green comes' && e.place === f.place)) add({ kind: 'the green comes', invented: true, fact: f.id, seeker: g.id, place: f.place, y: f.y, want: `the Overgrowth held back from ${f.place}: ${say(f)}` }); }

// ---------- 2. RANK ----------
function chain(e) { // how much history stands behind it: the cause links, plus earlier dealings between the same people or houses
  const seen = new Set(); const walk = id => { const f = F(id); if (!f || seen.has(id) || seen.size > 40) return; seen.add(id); if (f.cause != null) walk(f.cause); if (f.about != null) walk(f.about); };
  if (e.fact != null) walk(e.fact); for (const id of e.relicFacts || []) walk(id);
  const ids = [e.seeker, e.other].filter(Boolean);
  for (const f of factsAbout(ids)) if (ids.includes(f.actor) && ids.includes(f.target)) seen.add(f.id);
  const famA = new Set([e.seeker, ...fam(e.seeker || '')].filter(Boolean)), famB = new Set([e.other, ...fam(e.other || '')].filter(Boolean));
  if (e.seeker && e.other) for (const f of LOG) if (f.y >= NOW - 10 && ((famA.has(f.actor) && famB.has(f.target)) || (famB.has(f.actor) && famA.has(f.target))) && /kill|attack|capture|theft|blame|raid/i.test(f.verb)) seen.add(f.id);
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
const THEME = { blameSpread: 'lies', forgery: 'lies', spreadWord: 'lies', hushThreat: 'lies', blackmail: 'lies', killHidden: 'blood', killOpen: 'blood', attackFail: 'blood', capture: 'blood', objectStolen: 'theft', theft: 'theft', objectTaken: 'theft', placeTaken: 'war', siegeFailed: 'war', raid: 'war', marry: 'family', elope: 'family', heirNamed: 'family', matchRefused: 'family', orderHides: 'faith', joinedOrder: 'faith', shrine: 'faith', exiled: 'exile', pardonRefused: 'exile' };
for (const e of ends) { const c = {}; for (const f of e.chain) if (THEME[f.verb]) c[THEME[f.verb]] = (c[THEME[f.verb]] || 0) + 1; e.theme = Object.entries(c).sort((a, b) => b[1] - a[1]).map(x => x[0])[0] || e.kind;
  if (e.kind === 'relic' && (e.object.hidden || e.object.lost)) e.score += 8; // a hidden or lost relic is a story by itself
}
const RARE = { 'sleeping legend': 10, 'guild rivalry': 18, syndicate: 10, 'swallowed town': 10, affair: 8, hostage: 8, 'forbidden match': 8, exile: 8, 'broken oath': 8, 'guest of an enemy': 8, 'new faith': 6, rivalry: 6, ambition: 4, disgrace: 3, abandoned: 3, grudge: -4, 'unsolved killing': -2 };
for (const e of ends) e.score += RARE[e.kind] || 0;
for (const e of ends) if (e.kind === 'place') e.score = (e.past || []).length * 4 + (e.other ? 6 : 0) + ({ release: 6, trial: 6, breakin: 5, rescue: 5, seal: 5, infiltrate: 4, breakout: 4, delve: 4, hold: 4, journey: 2, hunt: 1, contest: 2 }[e.setpiece] || 0);
ends.sort((a, b) => b.score - a.score);
const pick = [], usedPeople = new Set();
for (const e of ends) { if (pick.length >= N) break; if (pick.some(x => x.kind === e.kind)) continue; if ([e.seeker, e.other].some(id => id && usedPeople.has(id))) continue; pick.push(e); [e.seeker, e.other].forEach(id => id && usedPeople.add(id)); }

// ---------- 3. BUILD ----------
const recentHard = (fac, facs) => LOG.filter(f => f.y >= NOW - 3 && (!f.tfac || !facs || facs.includes(f.tfac) || facs.includes(f.fac)) && (f.fac === fac || f.tfac === fac) && ['famine', 'badHarvest', 'grainDear', 'debtCalled', 'claimRefused', 'raid', 'placeTaken', 'siegeFailed', 'withhold', 'helpRefused'].includes(f.verb)).slice(-3);
const secretsNear = ids => LOG.filter(f => f.vis !== 'public' && f.y >= NOW - 60 && (ids.includes(f.actor) || ids.includes(f.target) || ids.some(id => fam(id).includes(f.target))) && ['killHidden', 'blackmail', 'forgery', 'hushPaid', 'buriedEvidence', 'theft', 'orderHides', 'joinedOrder', 'blameSpread', 'attackFail', 'raid', 'cattleRaid', 'theft'].includes(f.verb));
function build(e) {
  const seeker = live(e.seeker), other = live(e.other);
  const st = { kind: e.kind, theme: e.theme, score: e.score, history: [...new Set(e.chain.filter(f => f.say || DESC[f.verb]).map(f => `${f.y}: ${say(f)}`))].slice(-14), layers: [], endings: [] };
  // giver: someone who wants something they can't get alone
  const G = { grudge: other, 'unsolved killing': seeker, secret: seeker, exile: seeker, ambition: seeker, 'no heir': seeker, disgrace: seeker, 'guest of an enemy': seeker, 'forbidden match': seeker, beast: seeker, hunger: seeker, captive: seeker && live(seeker), place: seeker, theft: seeker, clash: seeker, attempt: seeker, forgery: seeker, insult: seeker, treasure: seeker, match: seeker, 'hidden relic': seeker, raided: seeker, 'lost town': seeker, 'young heir': seeker, 'debt due': seeker, turncoat: seeker, wardens: seeker, relic: leaderOf(e.fac) || null, 'relic claim': leaderOf(e.fac) || null, 'broken oath': leaderOf(e.fac) }[e.kind] || (e.want ? seeker : undefined);
  st.giver = G ? { id: G.id, name: G.full, from: e.town && G.place !== e.town ? `lives at ${G.place}, the nearest seat of power to ${e.town}` : undefined, faction: G.faction, place: G.place, temper: G.temper, rank: isLeader(G) ? 'leader' : lordOf(G) ? 'holds ' + lordOf(G).name : G.role || 'commoner' } : { name: '(invented) someone of ' + e.fac, invented: true };
  const FX = (e.fact != null && F(e.fact)) || {};
  const bloodNow = seeker && other && LOG.some(f => f.y >= NOW - 2 && /kill/.test(f.verb) && [seeker.id, ...fam(seeker.id)].concat([other.id, ...fam(other.id)]).includes(f.target));
  st.wants = { grudge: bloodNow ? `to end the feud with ${seeker && seeker.full} before more of either family die (${e.why})` : (FX.actor && other && (FX.actor === other.id || tie(other.id, FX.actor))) ? `protection from ${seeker && seeker.full}, who has never forgiven ${FX.actor === other.id ? 'me' : `my ${tie(other.id, FX.actor)}`} for what happened in ${FX.y}: ${say(FX)}` : `to stop ${seeker && seeker.full} before the old grudge is paid in blood (${e.why})`, 'unsolved killing': `to learn who killed ${nm(FX.target)} in ${FX.y}`, secret: FX.verb === 'blameSpread' ? `to learn who has been spreading lies about ${nm(FX.target)}, and why` : `to learn who is behind it: ${say(FX)}`, exile: `to come home to ${e.fac}`, ambition: `the seat of ${seeker && seeker.faction}`, 'no heir': `an heir for ${seeker && seeker.faction}`, disgrace: `to win back their name`, 'guest of an enemy': `to get out of ${other && other.place} alive`, 'forbidden match': `to be with ${other && other.full}`, captive: `to get ${other && other.full} back`, relic: `${e.object && e.object.name} back from ${e.holderFac}, who took it`, 'relic claim': `${e.object && e.object.name}. ${e.fac} took it once and lost it again; it was never theirs, and ${e.holderFac} made it. ${e.object && e.object.hidden ? 'it is hidden now, and its keepers would rather nobody knew where' : `it is with ${e.holderFac} now`}`, 'broken oath': `to hold ${e.holderFac} to the oath of ${FX.y}`, beast: `${e.beast} gone from ${e.place}; it has been there since ${e.y}`, hunger: `food for ${e.fac} before the next season: ${say(FX)}`, place: e.site && e.cardWhy ? `${e.cardWhy}. At ${e.site.name}: ${e.site.occupant.text}${e.past && e.past.length ? ` (${e.past.map(l => `${l.year == null ? 'long ago' : l.year}: ${l.text}`).join('; ')})` : ''}` : e.site ? `${({ rescue: `(invented) a party from ${e.town} went into ${e.site.name}. `, breakout: `(invented) someone from ${e.town} is held at ${e.site.name}. `})[e.setpiece] || ''}(invented) ${SP.WHY[e.setpiece]}. At ${e.site.name}: ${e.site.occupant.text}${e.past && e.past.length ? ` (${e.past.map(l => `${l.year == null ? 'long ago' : l.year}: ${l.text}`).join('; ')})` : ''}` : '', theft: FX.verb === 'theftFail' ? `the would-be thief to answer for it: ${say(FX)}` : `what was stolen, back: ${say(FX)}`, clash: (seeker && other && LOG.some(f => f.y >= NOW - 3 && /kill|attackFail/.test(f.verb) && [seeker.faction, other.faction].includes((f.snap && f.snap.actor || {}).faction) && [seeker.faction, other.faction].includes((f.snap && f.snap.target || {}).faction))) ? `to stop the killing between their peoples before it becomes a war: ${say(FX)}` : `to keep this from becoming a feud: ${say(FX)}`, attempt: `to be safe from ${nm(FX.actor)}, who tried to kill them${FX.why && FX.why[0] ? ` (${FX.why[0]})` : ''}`, forgery: `the forgery exposed: ${say(FX)}`, insult: `an answer for the insult: ${say(FX)}`, treasure: `the treasure, now that it has surfaced: ${say(FX)}`, match: `the marriage to hold, though their people are at odds: ${say(FX)}`, 'hidden relic': `to find ${e.object && e.object.name}, which ${e.order} hid away from its makers in ${FX.y}`, raided: `what was taken back, or paid for: ${say(FX)}`, 'lost town': `${e.place} back; ${say(FX)}`, 'young heir': `to hold on to being heir against ${other && other.full}, who is older and has backers`, 'debt due': e.loan ? `the ${e.loan.amount.toLocaleString()} coin ${e.loan.to} owe for ${e.loan.what}, due ${e.loan.due}` : '', turncoat: `${other && other.full} answered for leaving: ${say(FX)}`, wardens: `help holding back the wild country; ${other && other.faction} refused when asked` }[e.kind] || e.want;
  // obstacle
  const keeperAt = o => { const pl = S.places.find(x => x.name === o.place); const l = pl && pl.lord && live(pl.lord.id); return l && l.faction === o.holderFac ? l : S.persons.filter(p => !p.died && p.place === o.place && p.faction === o.holderFac).sort((a, b) => weight(b) - weight(a))[0] || leaderOf(o.holderFac); };
  let O = e.kind === 'grudge' ? seeker : (e.kind === 'relic' || e.kind === 'relic claim') ? keeperAt(e.object) : e.kind === 'broken oath' ? leaderOf(e.holderFac) : e.kind === 'exile' ? leaderOf(e.fac) : other;
  let O2 = O; if (!O2 && ['unsolved killing', 'secret'].includes(e.kind) && FX.actor && !live(FX.actor)) { const h = (P[FX.actor] ? P[FX.actor].children : []).map(live).find(c => c && c.age >= 18); if (h) { O2 = h; st.culpritDead = `${nm(FX.actor)} is dead; ${h.full} is their child`; } }
  if (O2 && !O) st.obstacle = { card: card(O2), name: O2.full, faction: O2.faction, place: O2.place, temper: O2.temper, why: 'child of the one who did it; stands to lose the family name' };
  if (O && e.kind === 'relic' && O.faction === (G || {}).faction) O = null;
  if (G && st.giver) st.giver.card = card(G);
  if (O) st.obstacle = { card: card(O), name: O.full, faction: O.faction, place: O.place, temper: O.temper, why: e.kind === 'grudge' ? e.why : e.kind === 'unsolved killing' ? 'did it, and is still free' : e.kind === 'exile' ? 'leads the people who threw them out' : e.kind === 'relic' ? `keeps it at ${e.object.place}` : e.kind === 'relic claim' ? (e.object.hidden ? `${O.faction} keep it hidden at ${e.object.place}` : `keeps it at ${e.object.place}`) : e.kind === 'place' ? `${O.faction}'s past is in that place, and they would want a say in what is done there` : ['theft', 'clash', 'attempt', 'forgery', 'insult', 'treasure', 'match'].includes(e.kind) ? `${say(FX).includes(O.full) ? 'named in what happened' : 'on the other side of it'}; ${O.faction} stand to lose by it` : e.kind === 'hidden relic' ? `a member of ${e.order}, which keeps it hidden` : e.kind === 'raided' ? 'led the raid' : e.kind === 'lost town' ? `holds ${e.place} now` : e.kind === 'young heir' ? 'wants the seat for themselves' : e.kind === 'debt due' ? `leads ${O.faction}, who can't or won't pay` : e.kind === 'turncoat' ? `left ${FX.fac} for ${FX.tfac} in ${FX.y}` : e.kind === 'wardens' ? `leads ${O.faction}, who refused to help` : e.kind === 'secret' ? `${tie(O.id, FX.actor) ? 'family of the one behind it' : 'behind it'}; the truth would shame ${O.faction}` : `${O.faction} stand to lose by it, and ${O.full.split(' ')[0]} knows it` };
  // today's pressures
  const facs = [...new Set([st.giver.faction, O && O.faction, e.fac, e.holderFac].filter(Boolean))];
  st.pressures = [...new Set(facs.flatMap(f => recentHard(f, facs).map(x => `${x.y}: ${say(x)}`)))];
  if (facs.length >= 2) { const h = hostility(facs[0], facs[1]); if (h) st.pressures.push(`${facs[0]} vs ${facs[1]}: bad blood (${h})`); }
  // secret near the cast
  const learned = new Set(e.chain.map(f => f.verb + '|' + f.actor + '|' + f.target)); const castIds = [e.seeker, e.other, FX.actor, FX.target, FX.shown].filter(Boolean);
  const secs = (!castIds.length || e.kind === 'place') ? [] : LOG.filter(f => f.vis !== 'public' && f.y >= NOW - 60 && (castIds.includes(f.actor) || castIds.includes(f.target)) && !learned.has(f.verb + '|' + f.actor + '|' + f.target) && f.id !== e.fact && ['killHidden', 'blackmail', 'forgery', 'hushPaid', 'buriedEvidence', 'objectStolen', 'orderHides', 'joinedOrder', 'blameSpread'].includes(f.verb));
  const close = f => (f.verb === 'joinedOrder' ? -50 : 0) + ([G && G.id, ...(G ? fam(G.id) : [])].includes(f.target) && /kill|attack|blackmail|blame/.test(f.verb) ? 6 : 0) + ([...(G ? fam(G.id) : []), ...(O ? fam(O.id) : [])].includes(f.actor) ? 3 : 0) + ([G && G.id, O && O.id, FX.target].includes(f.target) ? 3 : 0) + ([G && G.id, O && O.id, FX.actor].includes(f.actor) ? 3 : 0) + (f.verb === 'killHidden' ? 2 : 0);
  const chainIds = new Set(e.chain.map(f => f.id)); const linked = f => (f.about != null && (chainIds.has(f.about) || f.about === e.fact)) || (f.cause != null && chainIds.has(f.cause)) || [FX.actor, FX.target, FX.shown].filter(Boolean).some(id => id === f.actor || id === f.target);
  const sec = secs.filter(f => f.verb !== 'joinedOrder' && (e.fact == null || linked(f))).sort((a, b) => close(b) - close(a) || b.y - a.y)[0];
  if (sec) { const t1 = G && sec.target && (sec.target === G.id ? 'self' : tie(G.id, sec.target)), t2 = G && sec.actor && (sec.actor === G.id ? 'self' : tie(G.id, sec.actor));
    const t3 = null; st.hidden = `${sec.y}: ${say(sec)}${t1 ? (t1 === 'self' ? ' (it was done to the giver)' : ` (that was the giver's ${t1})`) : ''}${t2 ? (t2 === 'self' ? ' (the giver did it)' : ` (done by the giver's ${t2})`) : ''}${t3 ? ` (the victim was the ${t3} of ${nm(FX.shown)}, who was wrongly blamed for ${FX.y})` : sec.target && sec.target === FX.shown ? ` (the victim was ${nm(FX.shown)}, who was wrongly blamed for ${FX.y})` : ''} — ${sec.knowers ? `${sec.knowers} know it happened` : ''}${sec.truthKnowers != null ? `, ${sec.truthKnowers} know who did it` : ''}`; }
  // endings (each costs someone)
  const PEND = { rescue: [['get them all out', 'time, and maybe a life'], ['get some out', 'the ones left behind'], ['seal it with them inside', 'the town never forgives it']], trial: [['pass the trial', 'what it asks of you'], ['cheat it', 'the keeper knows'], ['refuse it', 'no boon']], release: [['open it', 'whatever comes out'], ['leave it sealed', 'whatever it held stays held, and so does its treasure'], ['open it and seal it again', 'a hard fight in between']], seal: [['mend it', 'the rite\'s price'], ['let it fail', 'what it kept out comes through'], ['pay the old keepers to do it', 'they keep a hold on it']], breakin: [['get in and out unseen', 'nothing, if it works'], ['fight through', 'blood, and a known face'], ['bargain at the door', 'a debt']], breakout: [['get them out quietly', 'the jailers hunt you'], ['buy them out', 'coin'], ['leave them', 'a life']], delve: [['bring back what it holds', 'whatever guards it'], ['map it and sell the map', 'others go in after you'], ['turn back', 'nothing gained']], hold: [['hold it', 'wounds, and maybe a death'], ['evacuate', 'the place is lost for a night'], ['end it for good', 'a deeper danger']], hunt: [['kill it', 'blood'], ['drive it off', 'it goes elsewhere'], ['find what drove it here', 'a bigger trouble']], journey: [['bring them through', 'the road\'s dangers'], ['take the long way', 'time'], ['turn back', 'they go alone']], infiltrate: [['learn what they plan', 'a secret to keep or tell'], ['break them up', 'blood'], ['join them', 'your name']], contest: [['win', 'an enemy who lost'], ['lose well', 'pride'], ['refuse', 'shame']], ghost: [['learn what holds them and set it right', 'a truth someone living wanted buried'], ['put them down by force', 'they may rise again'], ['leave them', 'the place stays theirs']], rite: [['see it done right', 'what the rite asks'], ['let it be done wrong', 'the luck of the year'], ['change the rite', 'the old keepers\' anger']], storm: [['take it', 'blood on both sides'], ['starve them out', 'time, and the innocent inside'], ['offer terms', 'they keep something']], survive: [['bring everyone home', 'what you carry for them'], ['come home alone', 'the ones left behind'], ['stay and make a stand', 'maybe everything']], tame: [['win it over', 'a long, risky patience'], ['give up and kill it', 'bad luck, and angry keepers'], ['lead it away', 'someone else\'s problem']], bounty: [['bring them in alive', 'harder, and they talk'], ['bring proof they are dead', 'a killing on your name'], ['let them go', 'the giver\'s trust']], embassy: [['come back with terms', 'both sides give something'], ['come back with a refusal', 'the quarrel goes on'], ['change the terms yourself', 'a lie someone will find']] };
  const E = {
    grudge: [['talk the avenger down', `${seeker && seeker.full} lets the old wrong go, and is shamed for it at home`], ['make amends for the old wrong', `${other && other.full} pays, in coin or in pride`], ['strike first', `${seeker && seeker.full} is hurt or killed, and their kin take up the grudge`]],
    'unsolved killing': [['prove it publicly', `${(other || {}).full || 'the killer\'s family'} is ruined, and their house turns on the giver`], ['tell only the giver', 'private revenge'], ['take the killer\'s money', 'the giver never knows']],
    secret: [['expose the one behind it', 'the secret comes out with it'], ['buy the secret', 'the giver owes the player'], ['bury it', 'nothing changes']],
    exile: [['win a pardon', 'the leader loses face'], ['smuggle them home', 'a crime if discovered'], ['bring word they can\'t go home', 'the exile makes a life elsewhere, or turns outlaw']],
    ambition: [['help them take the seat', 'the old leader\'s people never forgive it'], ['warn the leader', 'the ambitious one is broken'], ['broker a promise of succession', 'both are bound']],
    'no heir': [['find and bring the heir', 'someone loses the child'], ['back a rival heir', 'a split house']],
    disgrace: [['clear their name', 'someone else takes the blame'], ['let it stand', 'they leave']],
    'guest of an enemy': [['get the guest home', 'the host is shamed'], ['make the host honour guest-right', 'the grudge is set aside, not ended'], ['look away', 'a killing that starts a war']],
    'forbidden match': [['help them run', 'both houses are shamed'], ['win the families over', 'a price is paid'], ['part them', 'a broken heart, and peace']],
    captive: [['ransom', 'coin to an enemy'], ['rescue', 'blood'], ['trade', 'someone else is handed over']],
    'relic claim': [['find where it is kept, and claim it openly', `${e.holderFac} lose face, and won't forget it`], ['take it quietly', 'a new wrong between peoples'], ['leave it hidden', 'the claim dies with the giver']],
    relic: [['buy it back', 'coin to the holders'], ['steal it', 'a new wrong between peoples'], ['argue it home', 'the holders lose face']],
    'hidden relic': [['find it and bring it home', `${e.order} learns who exposed them`], ['find it and leave it hidden', 'the makers never know'], ['sell its hiding place', 'a third side gets it']],
    raided: [['take the herds back by force', 'another raid in return'], ['get them to pay for it', 'the raiders lose face and remember it'], ['let it go for a favour', 'the victim side calls it weakness']],
    'lost town': [['help take it back', 'blood, and a new grudge on the other side'], ['win a share by talk', 'neither side is satisfied'], ['tell them it is lost', 'the old holders turn bitter']],
    'young heir': [['shore up the heir', 'the rival becomes an enemy'], ['broker a deal: the rival advises, the heir rules', 'both are bound'], ['side with the rival', 'the heir is set aside']],
    'debt due': [['collect it', 'the debtors go hungry, or turn hostile'], ['arrange new terms', 'the lender takes less'], ['call in someone else\'s debt to cover it', 'a third side is drawn in']],
    turncoat: [['bring them back to answer', 'their new people take offence'], ['broker a pardon', 'the leader looks soft'], ['let them be', 'the old side never forgets']],
    wardens: [['shame them into giving', 'goodwill spent'], ['pay what they refused', 'the player\'s own purse'], ['let the wild country take its share', 'someone loses fields or a village']],
    theft: FX.verb === 'theftFail' ? [['catch them in the act next time', 'a trap that might catch the wrong person'], ['make them answer before witnesses', 'a public quarrel'], ['warn them off quietly', 'they may try again']] : [['find it and take it back', 'the thief\'s kin take offence'], ['buy it back quietly', 'the thief profits'], ['expose the thief publicly', 'a public quarrel']],
    clash: [[/dead|killed/.test(FX.say || '') ? 'pay blood-price' : 'pay to set it right', 'someone feels cheated'], ['find who started it', 'that side is shamed'], ['let it fester', 'the next brawl has knives']],
    attempt: [['settle what drove them to it', 'the giver must give something up'], ['guard the target', 'the attacker tries again elsewhere'], ['strike back', 'blood']],
    forgery: [['prove it false', 'the forger\'s side is shamed'], ['use it as leverage', 'the player keeps a secret'], ['let it stand', 'land changes hands on a lie']],
    insult: [['carry a challenge', 'a duel'], ['broker an apology', 'pride swallowed'], ['spread the story', 'the refuser is mocked']],
    treasure: [['buy it', 'coin'], ['steal it', 'a new theft'], ['prove whose it is', 'the seller loses face']],
    match: [['win the families over', 'gifts and pride'], ['help them leave', 'both sides are shamed'], ['part them', 'a broken heart, and the feud goes on']],
    place: PEND[e.setpiece] || [],
    beast: [['hunt it', 'blood, and maybe a hero'], ['drive it off', 'it goes to someone else\'s fields'], ['learn why it came', 'someone nearby may have woken or fed it']],
    hunger: [['buy grain from a rival', 'a debt to them'], ['shame a neighbour into giving', 'goodwill spent'], ['open a hoard someone is hiding', 'a powerful enemy']],
    'broken oath': [['remind them with proof', 'they honour it grudgingly'], ['let it lie', 'the oath is dead']] }[e.kind] || PEND[(SP.BY_STORY[e.kind] || [])[0]] || [];
  if (FX.why && FX.why[0] && ['unsolved killing', 'secret', 'grudge'].includes(e.kind)) st.motive = `${FX.y}: ${say(FX).replace(/\.$/, '')} — ${FX.why.join('; ')}`;
  st.endings = E.map(([how, cost]) => ({ how, cost }));
  const gc = st.giver && st.giver.card, oc = st.obstacle && st.obstacle.card;
  if (e.kind === 'place' && e.site) st.giverSays = { ...(st.giverSays || {}), want: `${(e.cardMe && (/devout|gods/.test(e.cardMe) ? /seal|release|rite|ghost|cure|trial/.test(e.setpiece) : /rich|inside/.test(e.cardMe) ? /delve|breakin|release|gather/.test(e.setpiece) : true) ? e.cardMe : null) || (SP.WHY_ME[e.setpiece] || '').replace(/^They won't deal with us\./, `The people at ${e.site.name} won't deal with us.`)} ${/^(still|long|half|empty|abandoned|sealed)/i.test(e.site.occupant.text) ? 'It is ' : 'They say '}${e.site.occupant.text.replace(/;/g, ', and').replace(/\bhere\b/g, 'there')}.` };
  if (gc) { const kinInvolved = (st.ties || []).length || [FX.actor, FX.target, O && O.id].filter(Boolean).some(id => G && tie(G.id, id));
    const repO = O && P[G.id].rep ? P[G.id].rep[O.faction] : 0;
    st.needsOutsider = O && repO <= -3 ? `${O.faction} won't talk to ${G.full.split(' ')[0]}; there is bad blood between them` : gc.distrusted && /most/.test(gc.distrusted) ? `${G.full.split(' ')[0]} is ${gc.distrusted}; nobody will tell them anything` : gc.age >= OLDAGE ? `${G.full.split(' ')[0]} is too old to go asking themselves` : gc.wealth === 'poor' ? `${G.full.split(' ')[0]} can't pay anyone they know to do it` : null;
    const second = gc.wants.find(w => w !== st.wants && !/learn the truth/.test(w));
    st.giverSays = { ...(st.giverSays || {}), outsider: O && repO <= -3 ? `${O.faction} won't talk to me. There is bad blood between us.` : gc.distrusted && /most/.test(gc.distrusted) ? `Nobody here will tell me anything. Half the island distrusts me.` : gc.age >= OLDAGE ? `I'm too old to go asking myself.` : st.needsOutsider && /can't pay/.test(st.needsOutsider) ? `I can't pay anyone I know to do it.` : null };
    const g2 = (P[G.id].goals || []).find(g => ['avenge', 'remove', 'seat'].includes(g.type) && g.target && live(g.target) && g.target !== (O || {}).id);
    st.stakes = g2 ? { who: nm(g2.target), id: g2.target, text: `${G.full.split(' ')[0]} also wants ${GOALW[g2.type](g2).replace(/^to /, '')}; ${nm(g2.target)} will hear of what the player does, and act on it` } : null;
    const g0 = G.full.split(' ')[0];
    st.giverSays.torn = gc.high.includes('fair') && (FX.actor && (FX.actor === G.id || tie(G.id, FX.actor))) ? `I want this settled fairly, even if fairness costs my own side.` : gc.low.includes('mercy') && /grudge|killing|attempt/.test(e.kind) ? `I'll be honest: I want blood more than I want the truth.` : gc.friends.includes(O && O.faction) && O.faction !== G.faction ? `I have friends among ${O.faction}, the very people standing in the way. That makes this harder.` : gc.high.includes('piety') && (e.kind !== 'place' || /seal|release|rite|ghost|cure|trial/.test((e.setpiece || '') + (st.setpiece ? st.setpiece.class : ''))) && /relic|place|faith|oath/.test(e.kind) ? `I fear what this does to the holy things.` : gc.high.includes('kin') && kinInvolved ? `My own family is tangled in this, and family comes first with me.` : null;
    st.torn = gc.high.includes('fair') && (FX.actor && (FX.actor === G.id || tie(G.id, FX.actor))) ? `${g0} is fair-minded, and fairness here would cost their own side` : gc.low.includes('mercy') && /grudge|killing|attempt/.test(e.kind) ? `${g0} is slow to forgive, and wants blood more than the truth` : gc.friends.includes(O && O.faction) && O.faction !== G.faction ? `${g0} has friends among ${O.faction}, the very people in the way` : gc.high.includes('piety') && (e.kind !== 'place' || /seal|release|rite|ghost|cure|trial/.test((e.setpiece || '') + (st.setpiece ? st.setpiece.class : ''))) && /relic|place|faith|oath/.test(e.kind) ? `${g0} is devout, and fears what this does to the holy things` : gc.high.includes('kin') && kinInvolved ? `${G.full.split(' ')[0]} puts family above everything, and family is tangled in this` : gc.high.includes('honour') && FX.actor === G.id ? `${G.full.split(' ')[0]} is proud of their name, and the truth would shame it` : gc.high.includes('mercy') && /grudge|killing/.test(e.kind) ? `${G.full.split(' ')[0]} is quick to forgive, and half wants this to end without blood` : null; }
  const OO = O || (st.obstacle && st.obstacle.card ? S.persons.find(p => p.full === st.obstacle.name) : null); const oc2 = st.obstacle && st.obstacle.card;
  if (oc2 && OO) { const O = OO, oc = oc2; const nm0 = O.full.split(' ')[0];
    st.obstacle.heart = [oc.high.includes('honour') ? `${nm0}'s pride won't let them back down in public` : null, oc.high.includes('mercy') ? `${nm0} can be reached through mercy` : null, oc.high.includes('kin') ? `${nm0} will protect family at any cost` : null, oc.high.includes('piety') ? `${nm0} would not lie before a shrine` : null, oc.low.includes('outsiders') ? `${nm0} won't deal with strangers` : null, oc.wealth === 'rich' ? `${nm0} can afford to buy silence` : oc.wealth === 'poor' ? `${nm0} could be bought` : null].filter(Boolean);
    const levers = [oc.high.includes('mercy') && ['appeal to their mercy', `${nm0} yields, and expects the same one day`], oc.wealth === 'poor' && ['pay them to stand aside', 'coin, and a debt of shame'], oc.wealth === 'rich' && ['outbid what they would pay for silence', 'more coin than the job pays'], oc.high.includes('piety') && ['make them swear before a shrine', 'the truth comes out under oath'], oc.high.includes('kin') && ['offer to protect their family', 'a promise you have to keep'], oc.high.includes('honour') && ['give them a way to back down without shame', 'the giver has to let them keep their pride'], oc.low.includes('outsiders') && ['go through someone they trust', 'that person is drawn in too']].filter(Boolean);
    for (const x of levers.slice(0, 2)) if (!st.endings.some(y => y.how === x[0])) st.endings.splice(1, 0, { how: x[0], cost: x[1] });
    // 2. a common enemy: both want the same person to pay
    const gT = G && (P[G.id].goals || []).filter(g => ['avenge', 'remove'].includes(g.type)).map(g => g.target), oT = (O.goals || []).filter(g => ['avenge', 'remove'].includes(g.type)).map(g => g.target);
    const common = (gT || []).find(t => oT.includes(t) && live(t)); if (common) { st.commonEnemy = nm(common); st.endings.splice(1, 0, { how: `turn them both against ${nm(common)}`, cost: `${nm(common)} becomes everyone's target` }); } }
  const roles = [[G, 'the giver'], [O, 'the one in the way'], [FX.actor && P[FX.actor], 'the one who did it'], [FX.target && P[FX.target], 'the one it was done to']].filter(([p]) => p);
  st.ties = []; for (let i = 0; i < roles.length; i++) for (let j = i + 1; j < roles.length; j++) { const [a, la] = roles[i], [b, lb] = roles[j]; if (a.id === b.id) { st.ties.push(`${lb} is ${la} (${a.full})`); continue; } const t = tie(a.id, b.id); if (t) st.ties.push(`${lb} (${b.full}) is ${la}'s ${t}`); }
  let cls = e.kind === 'place' ? [e.setpiece, ...(e.alt || [])] : (SP.BY_STORY[e.kind] || []).slice();
  if (FX.verb === 'theftFail') cls = ['infiltrate', 'contest']; if (e.kind === 'grudge' && O && isLeader(O)) cls = ['hold', 'contest'];
  const placeKinds = ['relic', 'relic claim', 'hidden relic', 'raided', 'theft', 'beast', 'wardens', 'captive', 'treasure'];
  const related = x => (x.layers || []).some(l => [G && G.faction, O && O.faction].filter(Boolean).some(f => l.text.includes(f.replace(/^the /, ''))));
  if (cls.length) { const town = (O || G || {}).place, site = e.site || (town && near(town, cls).filter(related)[0]);
    const c = e.site ? e.setpiece : (site ? cls.find(k => (SP.BY_SITE[siteKey(site)] || []).includes(k)) : (cls.find(k => !spUsed.has(k)) || cls[0])); spUsed.add(c);
    st.setpiece = { class: c, name: SP.CLASSES[c].name, does: SP.CLASSES[c].does, site: site ? `${site.name} (${site.type}, near ${site.nearTown || (WORLD.places.filter(p => p.detail).sort((a, b) => Math.hypot(a.x - site.x, a.y - site.y) - Math.hypot(b.x - site.x, b.y - site.y))[0] || {}).name}): ${site.occupant.text}` : null, also: cls.filter(k => k !== c).map(k => SP.CLASSES[k].name) }; }
  return { st, e, O: O || O2, G }; }

// ---------- 4. REVIEW: count what makes a story full; add layers the world supports ----------
const shapesUsed = new Set(), layerUsed = new Set(), spUsed = new Set();
// the likeliest path through it: ask, follow the trail back through the key events, meet the complications, face the obstacle, choose
function route(b) { const { st, e, O, G } = b; const r = [];
  const at = p => p ? `${p.full} (${p.place})` : null;
  r.push({ beat: 'asked', id: st.giver.id, who: st.giver.name, where: st.giver.place, what: st.wants });
  const anchor = e.fact != null ? F(e.fact) : null;
  const priors = anchor && anchor.actor && ['unsolved killing', 'secret'].includes(e.kind) ? LOG.filter(f => f.actor === anchor.actor && f.y < anchor.y && f.y >= anchor.y - 15 && /attack|threat|blackmail|kill|hush|blame|raid|capture/i.test(f.verb) && readable(f) && (f.vis === 'public' || (f.knowers || 0) >= 2)).slice(-2) : [];
  e.chain = [...new Set([...e.chain, ...priors])].sort((a, b) => a.y - b.y);
  const rest = e.chain.filter(f => f !== anchor && !(anchor && anchor.vis !== 'public' && say(f).includes(nm(anchor.actor))));
  const key = (rest.length <= 3 ? rest : [rest[0], rest[Math.floor(rest.length / 2)], rest[rest.length - 1]]).slice();
  for (const f of key) { if (!f || (!f.say && !DESC[f.verb])) continue;
    const oldEnough = p => p.born != null ? p.born <= f.y - 12 : p.age >= NOW - f.y + 12;
    const knower = S.persons.find(p => !p.died && (p.knows || []).includes(f.id) && oldEnough(p) && ![G && G.id, O && O.id].includes(p.id));
    const local = !knower && f.vis === 'public' && S.persons.filter(p => !p.died && p.place === f.place && oldEnough(p) && ![G && G.id, O && O.id].includes(p.id)).sort((a, b) => b.age - a.age)[0];
    const wh = knower || local; const tg = wh && G && tie(G.id, wh.id);
    r.push({ beat: 'learn', id: wh ? wh.id : undefined, tie: tg ? `the giver's ${tg}` : undefined, who: knower ? knower.full : local ? local.full : '(invented) a record or an old servant', where: knower ? knower.place : local ? local.place : f.place, what: `${f.y}: ${say(f)}`, source: knower ? ((f.knowers || 0) <= 6 ? 'one of few who know it' : 'heard it') : local ? 'remembers it (public)' : 'invented source' });
    if (!knower && !local && f.vis !== 'public') { const sus = [f.shown !== f.actor && f.shown, f.target, ...fam(f.target)].map(live).find(p => p && oldEnough(p) && ![G && G.id, O && O.id].includes(p.id)); if (sus) Object.assign(r[r.length - 1], { id: sus.id, who: sus.full, where: sus.place, source: 'suspected it, never proved it (invented)' }); } }
  if (anchor && ['unsolved killing', 'secret', 'grudge', 'affair', 'hidden relic'].includes(e.kind)) {
    const kn = S.persons.find(p => !p.died && (p.knows || []).includes(anchor.id) && ![G && G.id, O && O.id].includes(p.id) && p.id !== anchor.actor);
    if (anchor.actor && live(anchor.actor) && G && anchor.actor === G.id) { /* the giver did it: no truth step */ } else {
    const heir = !kn && anchor.actor && !live(anchor.actor) && (P[anchor.actor] ? P[anchor.actor].children : []).map(live).find(c => c && c.age >= 16);
    const ghostSite = !kn && !heir && !live(anchor.actor) && WORLD.sites.find(x => /dead/.test(siteKey(x)) && x.nearTown === anchor.place);
    r.push({ beat: 'the truth', id: kn ? kn.id : heir ? heir.id : undefined, who: kn ? kn.full : heir ? heir.full : ghostSite ? ghostSite.name : '(invented) a letter among the dead culprit\'s things', where: kn ? kn.place : heir ? heir.place : ghostSite ? ghostSite.nearTown : anchor.place, what: `${anchor.y}: ${say(anchor)}${anchor.actor && P[anchor.actor] && anchor.vis !== 'public' ? ` It was ${P[anchor.actor].full} who did it${anchor.why && anchor.why[0] && !/% of the/.test(anchor.why[0]) ? ', ' + anchor.why[0].replace(/^answering /, 'answering ').replace(/ \(\d+ of \d+\)$/, '') : ''}.` : anchor.why && anchor.why[0] ? ` (${anchor.why[0]})` : ''}`, source: kn ? 'knows it' : heir ? 'their parent did it, and they have always suspected (invented)' : ghostSite ? 'the restless dead there remember (invented)' : 'invented source' }); } }
  const inv = r.filter(x => x.source === 'invented source'); if (inv.length > 1) { for (const x of inv.slice(1)) r.splice(r.indexOf(x), 1); inv[0].what = inv.map(x => x.what).join(' / '); inv[0].who = '(invented) a record kept in ' + inv[0].where; }
  if (st.stakes && st.stakes.id && live(st.stakes.id)) r.push({ beat: 'turn: the other quarrel', id: st.stakes.id, who: st.stakes.who, where: live(st.stakes.id).place, what: st.stakes.text });
  for (const l of st.layers) { const p = l.id && live(l.id); r.push({ beat: 'turn: ' + l.type, id: p ? p.id : undefined, who: p ? p.full : l.who, where: p ? p.place : '', what: l.text }); }
  if (st.hidden) r.push({ beat: 'reveal', what: st.hidden });
  // supporting parts in the small places round the story's towns (present-day, invented; see support.js)
  { const towns = [...new Set([G && G.place, O && O.place, anchor && anchor.place].filter(Boolean))], kinds = [e.kind, st.kind, anchor && anchor.verb].filter(Boolean);
    st.support = SUP.supports(WORLD, kinds, towns, (st.title || e.kind) + (G ? G.id : ''), st.layers.length >= 2 ? 2 : 1, supUsed, [G && G.faction, O && O.faction, anchor && anchor.fac, anchor && anchor.tfac].filter(Boolean), { startFac: G && G.faction, itemTown: e.kind && /relic/.test(e.kind) ? (e.where || (anchor && anchor.place) || '(nowhere near)') : null });
    for (const x of st.support) r.push({ beat: x.part === 'kept' || x.part === 'held' || x.part === 'hidden' ? 'find' : 'ask', who: x.person, where: `${x.stead} (${x.kind}, near ${x.near})`, what: x.line, source: 'invented present' }); }
  if (st.obstacle && O && G && tie(G.id, O.id)) st.obstacle.tie = `the giver's ${tie(G.id, O.id)}`;
  if (st.obstacle) r.push({ beat: 'face', id: O ? O.id : undefined, tie: st.obstacle.tie, who: st.obstacle.name, where: st.obstacle.place, what: st.obstacle.why });
  if (st.setpiece) r.push({ beat: 'climax: ' + st.setpiece.name, where: st.setpiece.site || '', what: st.setpiece.does });
  r.push({ beat: 'choose', what: st.endings.map(x => `${x.how} (cost: ${x.cost})`).join(' / ') });
  return r; }
function review(b) { const { st, e, O, G } = b;
  const score = () => ({ turns: st.layers.length, stakes: new Set([st.giver.name, st.obstacle && st.obstacle.name, ...st.layers.map(l => l.who)].filter(Boolean)).size, reveal: !!st.hidden || st.layers.some(l => l.reveal), costs: st.endings.length >= 2 && st.endings.every(x => x.cost), fresh: !shapesUsed.has(st.kind + '|' + st.layers.map(l => l.type).join(',')) });
  const pool = [];
  // a rival at home: someone in the giver's own faction with a goal against them or for their seat
  const rival = G && S.persons.find(p => !p.died && p.faction === G.faction && p.id !== G.id && (p.goals || []).some(g => g.target === G.id || g.type === 'seat'));
  if (rival) pool.push({ type: 'rival at home', id: rival.id, who: rival.full, text: `${rival.full} (${rival.faction}) has their own aims against ${G.full} and would use this to get them`, reveal: true });
  // succession: the obstacle is old and has a grown child of a different temper
  if (O && isLeader(O) && O.age > 55) { const h = (O.children || []).map(live).find(c => c && c.age >= 18 && c.temper !== O.temper && c.faction === O.faction); if (h) pool.push({ type: 'the heir', id: h.id, who: h.full, text: `${O.full} is ${O.age}; ${h.full}, ${h.temper} where ${O.full.split(' ')[0]} is ${O.temper}, will decide this when ${O.full.split(' ')[0]} is gone` }); }
  // a third party that gains if this goes badly
  const facs = [...new Set([G && G.faction, O && O.faction].filter(Boolean))];
  const third = facs.length >= 2 && S.factions.filter(f => !f.gone && !facs.includes(f.name)).map(f => ({ f, h: Math.min(...facs.map(x => hostility(f.name, x))) })).sort((a, b) => b.h - a.h)[0];
  if (third && third.h >= 4) pool.push({ type: 'third party', id: third.f.leader && third.f.leader.alive ? third.f.leader.id : null, who: third.f.name, text: `${third.f.name} has bad blood with ${facs.join(' and ')} and gains if this ends in blood` });
  // someone who already knows more than they say
  const knower = e.fact != null && S.persons.find(p => !p.died && (p.knows || []).includes(e.fact) && ![e.seeker, e.other].includes(p.id));
  if (knower) pool.push({ type: 'a witness', id: knower.id, who: knower.full, text: `${knower.full} knows what really happened and has kept quiet`, reveal: true });
  // a debt that binds one side to another
  const debt = (S.loans || []).find(l => facs.includes(l.to) && facs.includes(l.from));
  if (e.kind === 'place' && e.site) { const x = e.site;
    if (/warning|sealed|keep out|built to keep/i.test(x.occupant.text)) pool.push({ type: 'the warning', who: x.name, text: `Someone sealed or marked ${x.name} on purpose: ${x.occupant.text}. Whoever did it knew something the giver doesn't` , reveal: true });
    const rivalT = WORLD.places.filter(pl => pl.detail && pl.name !== e.town).sort((a, b) => Math.hypot(a.x - x.x, a.y - x.y) - Math.hypot(b.x - x.x, b.y - x.y))[0], rv = rivalT && holderOf(rivalT.name);
    if (rv && G && rv.faction !== G.faction) pool.push({ type: 'someone else wants it', id: rv.id, who: rv.full, text: `${rv.full} of ${rv.faction}, at ${rv.place}, is just as close to ${x.name} and has their own idea of what should be done there (invented)` });
    const best = (Array.isArray(x.loot) ? x.loot : []).filter(i => !/coin$/.test(i.item)).sort((a, b) => b.value - a.value)[0];
    if (best && best.value >= 80) pool.push({ type: 'the prize', who: x.name, text: `There is something worth having inside (${best.item}); not everyone who goes in will be thinking of the giver's reason` }); }
  const castP = [G, O].filter(Boolean), FX = (e.fact != null && F(e.fact)) || {};
  // an old kindness between the two sides: someone owes someone, which pulls against the quarrel
  const kind = G && O && LOG.filter(f => ['helpGiven', 'sheltered', 'forgiven', 'healed', 'tradeGrain'].includes(f.verb) && !(f.verb === 'tradeGrain' && !/sent|gave|free/i.test(f.say || '')) && !/bought|sold|paid/i.test(f.say || '') && f.y >= NOW - 40 && readable(f) && ((f.fac === G.faction && f.tfac === O.faction) || (f.fac === O.faction && f.tfac === G.faction) || ([f.actor, f.target].includes(G.id) && [f.actor, f.target].includes(O.id)))).pop();
  if (kind) pool.push({ type: 'an old kindness', id: live(kind.actor) ? kind.actor : ((leaderOf((kind.snap && kind.snap.actor && kind.snap.actor.faction) || kind.fac) || {}).id || null), who: nmF(kind, 'actor'), text: `${kind.y}: ${say(kind).replace(/\.$/, '')}${kind.verb === 'forgiven' && kind.what ? ` (${String(kind.what).replace(/^\d+: /, '')})` : ''}. ${kind.tfac && kind.fac && kind.tfac !== kind.fac ? `${kind.tfac.replace(/^the /, 'The ')} still owe ${kind.fac} for it` : 'That debt was never repaid'}` });
  // a marriage across the line: family on both sides
  // a marriage made across the line between the two sides, both still living (factions as they were at the wedding)
  const sidesOf = f => [f.snap && f.snap.actor && f.snap.actor.faction, f.snap && f.snap.target && f.snap.target.faction];
  const wed = G && O && G.faction !== O.faction && LOG.filter(f => (f.verb === 'marry' || f.verb === 'elope') && live(f.actor) && live(f.target) && (() => { const [a, b] = sidesOf(f); return (a === G.faction && b === O.faction) || (a === O.faction && b === G.faction) || ([f.actor, f.target].some(id => tie(G.id, id) || tie(O.id, id)) && [a, b].some(x => x === G.faction || x === O.faction)); })()).pop();
  if (wed) { const [fa, fb] = sidesOf(wed); const link = [[G, 'the giver'], [O, 'the one in the way']].map(([p, lab]) => [wed.actor, wed.target].map(id => tie(p.id, id) ? `${nm(id)} is ${lab}'s ${tie(p.id, id)}` : null).find(Boolean)).filter(Boolean).join('; ');
    pool.push({ type: 'family on both sides', id: wed.actor, who: nmF(wed, 'actor'), text: `In ${wed.y} ${nmF(wed, 'actor')} (born to ${fa}) married ${nmF(wed, 'target')} (born to ${fb})${link ? ` (${link})` : ''}; whatever happens here lands on their house from both sides` }); }
  // the one who was blamed instead, still alive and still carrying it
  const blamed = FX.shown && FX.shown !== FX.actor && live(FX.shown);
  if (blamed) pool.push({ type: 'the one blamed', id: blamed.id, who: blamed.full, text: `${blamed.full} was blamed for it in ${FX.y} and has carried it since; the truth would clear them and they would want it told`, reveal: true });
  // a secret order touching the cast
  const members = new Map(LOG.filter(f => f.verb === 'joinedOrder').map(f => [f.actor, f.order]));
  const sideIn = p => p && [p.id, ...fam(p.id)].find(id => members.has(id));
  const gm = sideIn(G), om = sideIn(O) || (FX.actor && members.has(FX.actor) ? FX.actor : null);
  const ord = gm && om && live(gm) && live(om) && members.get(gm) === members.get(om) ? { actor: gm, other: om, order: members.get(gm), y: (LOG.find(f => f.verb === 'joinedOrder' && f.actor === gm) || {}).y } : null;
  if (ord) pool.push({ type: 'a secret order', id: live(ord.actor) ? ord.actor : null, who: ord.order, text: `${nm(ord.actor)}${ord.actor === (G || {}).id ? ' (the giver)' : ''} and ${nm(ord.other)}${ord.other === FX.actor ? ' (who did it)' : ord.other === (O || {}).id ? ' (who stands in the way)' : ''} both secretly belong to ${ord.order}; the order has a stake on both sides`, reveal: true });
  // a hard season pressing on one side right now
  const hunger = castP.map(p => LOG.filter(f => ['famine', 'grainDear', 'rationing'].includes(f.verb) && readable(f) && f.fac === p.faction && f.y >= NOW - 3).pop()).find(Boolean);
  if (hunger && e.kind !== 'hunger') pool.push({ type: 'a hungry season', who: hunger.fac, text: `${hunger.y}: ${say(hunger)} Whoever can feed them has a say in how this ends` });
  // a refused match between the two sides, with both still alive
  const match = G && O && LOG.filter(f => f.verb === 'matchRefused' && live(f.actor) && live(f.target) && [G.faction, O.faction].includes(f.fac) && [G.faction, O.faction].includes(f.tfac)).pop();
  if (match) pool.push({ type: 'a refused match', id: match.target, who: nmF(match, 'target'), text: `${match.y}: ${nmF(match, 'actor')} refused a match with ${nmF(match, 'target')}; both are still alive and remember it` });
  if (debt) pool.push({ type: 'a debt', who: debt.from, text: `${debt.to} owe ${debt.from} ${debt.amount.toLocaleString()} coin for ${debt.what}, due ${debt.due}` });
  // the place itself: an old site near the giver's town with something in it now
  pool.sort((a, b) => (layerUsed.has(a.type) ? 1 : 0) - (layerUsed.has(b.type) ? 1 : 0) || (b.reveal ? 1 : 0) - (a.reveal ? 1 : 0));
  st.layers = []; let s = score();
  if (e.kind === 'place' && !st.obstacle) { const rvl = pool.find(l => l.type === 'someone else wants it'); if (rvl && live(rvl.id)) { const q = live(rvl.id); st.obstacle = { name: q.full, faction: q.faction, place: q.place, why: (e.past || []).some(l => l.text.includes(q.faction.replace(/^the /, ''))) ? `${q.faction} are in that place's history: ${(e.past.find(l => l.text.includes(q.faction.replace(/^the /, ''))) || {}).text}` : `${q.faction} hold the nearest land on the other side, and want a say (invented)` }; pool.splice(pool.indexOf(rvl), 1); } } const target = e.score > 50 ? 3 : e.score > 30 ? 2 : 1;
  for (const l of pool) { if (s.turns >= target && s.reveal && s.stakes >= 3) break; if (layerUsed.has(l.type) && pool.some(x => !layerUsed.has(x.type) && !st.layers.includes(x))) continue; st.layers.push(l); layerUsed.add(l.type); s = score(); }
  st.route = route(b); st.size = st.route.length <= 4 ? 'small' : st.route.length <= 7 ? 'medium' : 'large';
  if (!st.layers.length && pool.length) { st.layers.push(pool[0]); layerUsed.add(pool[0].type); s = score(); } // every story gets at least one complication when the world offers any
  st.review = s; shapesUsed.add(st.kind + '|' + st.layers.map(l => l.type).join(','));
  return st; }

const inGame = new Set(WORLD.places.filter(p => p.detail).map(p => p.name)); const onMap = e => !process.argv.includes('--ingame') || !inGame.size || (e.seeker && P[e.seeker] && inGame.has(P[e.seeker].place));
const out = [], castUsed = new Set(); const pickFrom = process.argv.includes('--places') ? ends.filter(e => e.kind === 'place' && onMap(e)) : process.argv.includes('--invented') ? ends.filter(e => e.invented && e.kind !== 'place' && onMap(e)) : ends.filter(e => !e.invented && onMap(e));
for (const e of pickFrom) { if (out.length >= N) break; if (e.kind === 'place' ? out.some(x => x.setpiece && x.setpiece.class === e.setpiece) : out.some(x => x.kind === e.kind || x.theme === e.theme)) continue;
  const b = build(e); if (!b.st.obstacle && !e.invented && !e.want) continue; if (b.st.obstacle && b.st.giver && b.st.obstacle.name === b.st.giver.name) continue; if (!b.st.history.length && !e.invented && e.kind !== 'grudge') continue;
  const cast = [b.st.giver.name, b.st.obstacle && b.st.obstacle.name].filter(Boolean);
  if (cast.some(c => castUsed.has(c))) continue; cast.forEach(c => castUsed.add(c)); out.push(review(b)); }
console.log(JSON.stringify({ seed: S.seed, year: NOW, looseEnds: ends.length, kinds: ends.reduce((m, e) => (m[e.kind] = (m[e.kind] || 0) + 1, m), {}), top: ends.slice(0, 10).map(e => `${e.score} ${e.kind}: ${nm(e.seeker || '')} ${e.other ? '/ ' + nm(e.other) : ''}${e.object ? e.object.name : ''}`), stories: out }, null, 1));
