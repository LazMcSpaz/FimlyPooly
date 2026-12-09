// Supporting parts in small places (Laz, 2026-12-09; claude/small-locations.md, step 3).
// A story starts in a town, but its supporting parts can sit in the small places around: a ferry-keeper who sees who
// crosses, a farmstead sheltering someone who does not want to be found, a landing where something taken is now kept,
// a manor whose family has not said whom it backs. Every line here is present-day and marked "invented": it says
// nothing new about the past (the past comes only from the history's log). Used by builder.js (route beats) and
// story_seeds.js (quest points), so both pick the same places. Deterministic: the same story always gets the same place.
const VN = new Map(); // a few ways of saying each; the least-used one wins, so lines don't repeat on one island
const V = (key, arr) => { const h = hash(key); let best = null, bn = 1e9; for (let i = 0; i < arr.length; i++) { const t = arr[(h + i) % arr.length], n = VN.get(t) || 0; if (n < bn) { best = t; bn = n; } } VN.set(best, bn + 1); return best; };
const GROUPS = [
  // [test on the story's kinds, part, small-place kinds in order of fit, the line] (opts.itemTown: where the history keeps an item)
  [/captive|hostage/, 'held', ['holdfast'], (p, s) => `${s.name} is where they are being held now; ${p.full} (${p.role}) can be got at`],
  [/reclaim.*land|land .* sold|estate/, 'land', ['farmstead', 'manor', 'orchard'], (p, s, k) => `${p.full} (${p.role}) at ${s.name} ${V(k, ['farms that land now, and will not give it up lightly', 'works that land now, and has heard who wants it back'])}`, 'own'],
  [/relic|item|heirloom|forg|deed|theft|stolen|taken from/, 'word', ['smugglers', 'market', 'waystation', 'landing', 'toll'], (p, s, k) => `${p.full} (${p.role}) at ${s.name} ${V(k, ['has heard talk of who holds it now', 'was once offered it, or something like it, and said no', 'knows a face that has been asking after it'])}`, 'item'],
  [/exile|return|outlaw|turncoat|bounty|fugitive|affair|forbidden|elope|deserter/, 'hidden', ['outlaws', 'woodcut', 'hunters', 'pasture', 'farmstead'], (p, s, k) => `${p.full} (${p.role}) at ${s.name} ${V(k, ['has been giving shelter to someone who does not want to be found', 'carries messages for someone who cannot come into town', 'leaves food out for someone, and does not say who'])}`],
  [/seat|usurp|heir|succession|council|overthrow|rally/, 'backers', ['manor'], (p, s, k) => `${p.full} (${p.role}) at ${s.name} has not yet said whom the family will back`, 'start'],
  [/outbreak|sick|cure|famine|hunger|plague|healer|hospice/, 'sign', ['sickhouse', 'mill', 'landing', 'farmstead'], (p, s, k) => `${s.kind === 'sickhouse' ? `${p.full} (${p.role}) at ${s.name} takes in the worst of them` : `it showed early at ${s.name}; ${p.full} (${p.role}) ${V(k, ['has been counting the sick', 'has kin down with it'])}`}`],
  [/beast|hunt|lair|tame|wake/, 'sign', ['hunters', 'pasture', 'woodcut', 'farmstead'], (p, s, k) => `${p.full} (${p.role}) at ${s.name} ${['pasture', 'farmstead'].includes(s.kind) ? V(k, ['has lost beasts this season', 'has found a carcass in the far field']) : V(k, ['has seen its tracks this season', 'knows where it drinks'])}`],
  [/myster|omen|lights|vanish|ancient|site|legend|reattempt|working|magic|chronicle/, 'lore', ['hermit', 'shrine', 'tower', 'hunters', 'secthouse'], (p, s, k) => `${p.full} (${p.role}) at ${s.name} ${V(k, ['remembers what the old people said about it', 'keeps a story about it that the town has forgotten', 'has been there, and will say what they saw'])}`],
  [/faith|sect|prophet|pilgrim|heresy|convert|vigil|rite/, 'lore', ['secthouse', 'shrine', 'hermit'], (p, s, k) => `${p.full} (${p.role}) at ${s.name} ${V(k, ['hears what the faithful say', 'has turned away people who came asking about it'])}`],
  [/invent|workshop|yard|craft|masterwork|great work/, 'trade', ['yard', 'mill', 'mine', 'tower'], (p, s, k) => `${p.full} (${p.role}) at ${s.name} ${V(k, ['works the same trade and has an opinion about it', 'supplied the stuff for it, and has not been paid'])}`],
  [/trade|venture|fortune|guild|patron|market|debt/, 'witness', ['waystation', 'market', 'landing', 'toll'], (p, s, k) => `${see(p, s)}${V(k, ['', ', and knows who is owed'])}`],
  [/kill|truth|secret|silence|revenge|grudge|blame|attempt|raid|clash|feud|insult|standoff/, 'witness', ['ferry', 'waystation', 'toll', 'mill', 'market'], (p, s, k) => `${see(p, s)}, and ${V(k, ['will say who has been coming and going since', 'has heard the talk about it on the road', 'knows who left town in a hurry this season'])}`],
];
// what a witness at each kind of place is placed to notice (present-day)
const SEES = { mill: 'hears the talk of everyone who brings grain to be ground', ferry: 'remembers who crosses the river, and when', waystation: 'hears what passes on the road', toll: 'knows every cart that pays the toll, and the ones that try not to',
  market: 'sees who buys and sells at the fair, and who comes only to talk', landing: 'sees every boat that comes in, and what it carries', farmstead: 'sees who uses the back paths past the fields' };
const see = (p, s) => `${p.full} (${p.role}) at ${s.name} ${SEES[s.kind] || 'hears what passes'}`;
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0); };
// supports(world, kinds, towns, key, n): up to n supporting parts, each { part, stead, person, line, invented: true }
// facs: the peoples in the story. Where something is kept, or whose backing is sought, must belong to one of them.
// used: how many stories each small place already carries (at most 2, so the same inn is not in every story).
const OWN = new Set(['held']);
function supports(world, kinds, towns, key, n = 1, used = new Map(), facs = [], opts = {}) {
  const text = kinds.join(' '), steads = (world.steads || []).filter(s => towns.includes(s.nearTown) && s.named.length && (used.get(s.name) || 0) < 2), out = [];
  for (const [test, part, fit, line, need] of GROUPS) { if (out.length >= n) break; if (!test.test(text)) continue; // only parts that fit the story; none is better than an unrelated one
    const ok = st => need === 'item' ? (!opts.itemTown || st.nearTown === opts.itemTown) : need === 'start' ? (opts.startFac && st.faction === opts.startFac) : need === 'own' ? (facs.length && facs.includes(st.faction)) : true;
    for (const k of fit) { const c = steads.filter(s => s.kind === k && !out.some(o => o.stead === s.name) && (!OWN.has(part) || (facs.length && facs.includes(s.faction))) && ok(s)); if (!c.length) continue;
      const s = c[hash(key + k) % c.length], gen = s.named.filter(x => !x.sim), p = gen.length ? gen[0] : s.named[0]; // invented present-day parts go to the families the generator made, not to people with a known history
      out.push({ part, stead: s.name, kind: s.kind, near: s.nearTown, person: p.full, personId: p.id, sim: p.sim || null, line: line(p, s, key + s.name), invented: true }); used.set(s.name, (used.get(s.name) || 0) + 1); break; } }
  return out; }
module.exports = { supports, GROUPS };
