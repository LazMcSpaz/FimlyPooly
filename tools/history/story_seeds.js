// Story seeds: everything in a finished world that could start a quest, tangled into clusters and scored in quest points.
// usage: node story_seeds.js <seed> <world.json> [--json out.json]
// Sources: people's pending goals (revenge, truth, a seat, silence), unsolved secret killings, living exiles, overdue
// debts, relics away from their makers, old sites whose past names a living people, and old feuds between factions.
// Seeds that share a person, a family, or an event are merged into one cluster (one bigger story).
// Points: base by kind, more if old, more for every tangle; split across every place by the part it plays (Laz, 2026-12-09):
// where the story starts (a double share), where each living key person lives (a town, or a small place if they live in
// one), where a needed item lies, and where its events happened. Towns have a budget that scales with their size; small
// places and sites have none (they mostly host parts of stories that start elsewhere), so they are reported by how many play a part.
const fs = require('fs'), SUP = require('./support.js'), supUsed = new Map();
const [seed, worldPath] = process.argv.slice(2);
const S = require(`/home/claude/peoplesim/out/state_${seed}.json`), LOG = require(`/home/claude/peoplesim/out/log_${seed}.json`), W = require(worldPath);
const NOW = S.year, P = Object.fromEntries(S.persons.map(p => [p.id, p])), live = id => P[id] && !P[id].died ? P[id] : null;
const TOWN = new Map(W.places.filter(p => p.detail).map(p => [p.name, p]));
const facTown = f => (S.places.find(p => p.holder === f && TOWN.has(p.name)) || {}).name;
const famOf = id => { const p = P[id]; if (!p) return []; return [p.spouse, ...(p.parents || []), ...(p.children || [])].filter(Boolean); };
const yr = why => +((/^(\d{3})/.exec((why || [])[0] || '') || [])[1] || NOW);
const seeds = [], seedKeys = new Set(); const add = s => { const k = s.note ? s.kind + '|' + s.note : s.kind + '|' + (s.cast || []).slice().sort().join(',') + '|' + (s.places || []).join(',') + '|' + (s.site || ''); if (seedKeys.has(k)) return; seedKeys.add(k); s.places = [...new Set(s.places.filter(t => TOWN.has(t)))]; if (s.places.length || s.site || s.item || s.stead) seeds.push(s); }; // a site or an item is a place to start from even with no living town nearby

for (const p of S.persons) if (!p.died) for (const g of p.goals || []) {
  const kind = { avenge: 'revenge', remove: 'revenge', truth: 'hidden truth', seat: 'usurper', hush: 'silence' }[g.type]; if (!kind) continue;
  const t = g.type === 'truth' ? LOG.find(f => f.id === g.target) : null, tp = g.type === 'truth' ? (t && live(t.actor)) : live(g.target);
  if (g.type !== 'seat' && g.type !== 'truth' && !tp) continue;
  const y = g.type === 'truth' && t ? t.y : yr(g.why), old = NOW - y >= 20;
  add({ kind, old, watcher: !!g.hold, cast: [p.id, tp && tp.id].filter(Boolean), facts: t ? [t.id] : [], places: [p.place, tp && tp.place], base: 3 + (old ? 2 : 0), note: `${p.name}: ${g.why && g.why[0]}` }); }
for (const f of LOG.filter(f => f.verb === 'killHidden' && live(f.actor) && !LOG.some(r => r.about === f.id && /reveal/.test(r.verb)))) {
  if (seeds.some(s => s.facts.includes(f.id))) continue; const fam = famOf(f.target).map(live).filter(Boolean); if (!fam.length) continue;
  add({ kind: 'hidden truth', old: NOW - f.y >= 20, cast: [fam[0].id, f.actor], facts: [f.id], places: [fam[0].place, live(f.actor).place, f.place], base: 3 + (NOW - f.y >= 20 ? 2 : 0), note: `secret killing of ${(f.snap && f.snap.target && f.snap.target.name) || f.target}, ${f.y}` }); }
for (const f of LOG.filter(f => f.verb === 'exiled' && live(f.target)))
  add({ kind: 'return', old: NOW - f.y >= 20, cast: [f.target, f.actor].filter(id => live(id)), facts: [f.id], places: [live(f.target).place, facTown(f.fac)], base: 2, note: `exile of ${live(f.target).name}, ${f.y}` });
for (const l of S.loans || []) if (l.due <= NOW + 1) add({ kind: 'debt', cast: [], facts: [], places: [facTown(l.from), facTown(l.to)], base: 1, note: `${l.to} owes ${l.from} for ${l.what}` });
for (const o of S.objects || []) if (o.lost || o.hidden || (o.holderFac && o.origin && o.holderFac !== o.origin)) add({ kind: 'lost relic', cast: [], facts: [], item: o.place, holder: o.holderFac, facs: [o.holderFac, o.origin].filter(Boolean), places: [facTown(o.origin), o.place], base: 3, note: `${o.name}${o.lost ? ' (lost)' : o.hidden ? ' (hidden)' : ` (held by ${o.holderFac})`}` });
const FACS = S.factions.filter(f => !f.gone).map(f => f.name), PEOPLES = ['Roduro', 'Horaro', 'Qotiro', 'Tadoro', 'Ṭaḍoro'];
for (const x of W.sites.filter(x => ['barrow', 'shrine', 'battlefield', 'ward', 'hermitage', 'delve', 'wreck'].includes(x.type))) {
  const old = (x.layers || []).filter(l => l.year <= NOW - 40); if (!old.length) continue;
  const txt = old.map(l => l.text).join(' '), claim = FACS.find(f => txt.includes(f.replace(/^the /, ''))) || null;
  add({ kind: 'ancient site', old: true, cast: [], facts: [], site: x.name, claim, places: [x.nearTown, claim && facTown(claim)], base: 2 + (claim ? 2 : 0), note: `${x.name} (${x.type}): ${old[0].year}${claim ? `, tied to ${claim}` : ''}` }); }
for (const w of (S.wrongs || []).filter(w => NOW - w.y >= 20 && ['death', 'land', 'harm'].includes(w.kind) && FACS.includes(w.by) && FACS.includes(w.to) && w.size >= 2))
  add({ kind: 'old grudge', old: true, cast: [], facts: [], facs: [w.by, w.to], places: [w.place, facTown(w.by), facTown(w.to)], base: 2, note: w.text });

// everything else still live at the end (open personal goals, outbreaks, beasts, captives, mysteries, new sects, laws...),
// listed by the sim itself (goals_9zzzzy_hooks.js). A hook the watchers set up counts a little more.
// small places in trouble, or taken over (outlaws, a beast, a cult): small stories that start at the place itself
for (const x of (W.sites || []).filter(x => x.type === 'ruin' && (x.occupant.hostile || x.occupant.guarded || x.occupant.kind === 'traps'))) add({ kind: `ruin: ${x.occupant.kind}`, cast: [], facts: (x.layers || []).map(l => l.fact).filter(v => v != null), site: x.name, places: [x.nearTown], base: x.occupant.hostile ? 2.5 : 1.5, note: `${x.name}: ${x.occupant.text}` });
for (const x of W.steads || []) if (x.offers === 'problem' || x.hostile || x.lawless) add({ kind: x.hostile ? `${x.kind} taken over` : x.lawless ? `lawless ${x.kind}` : `trouble at a ${x.kind}`, cast: [], facts: x.fromEvent != null ? [x.fromEvent] : [], stead: x.name, places: [x.nearTown], base: x.hostile || x.lawless ? 2 : 1.5, note: `${x.name}: ${x.now}` });
for (const h of S.hooks || []) add({ kind: h.kind, theme: h.theme, old: false, watcher: !!h.watcher, cast: h.cast || [], facts: h.facts || [], places: [h.place], base: 2 + (h.watcher ? 1 : 0), note: h.note });

// tangle: same person, same family, same event, same faction pair
const par = seeds.map((_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i]));
let links = 0;
for (let i = 0; i < seeds.length; i++) for (let j = i + 1; j < seeds.length; j++) {
  const a = seeds[i], b = seeds[j];
  const fa = new Set(a.cast), share = b.cast.some(id => fa.has(id)) || a.facts.some(f => b.facts.includes(f)) || (a.facs && b.claim && a.facs.includes(b.claim)) || (b.facs && a.claim && b.facs.includes(a.claim));
  const size = r => seeds.filter((_, k) => find(k) === find(r)).length;
  if (share && find(i) !== find(j) && size(i) + size(j) <= 5) { par[find(i)] = find(j); links++; } }
const clusters = {}; seeds.forEach((s, i) => (clusters[find(i)] = clusters[find(i)] || []).push(s));
const stories = Object.values(clusters).map(ss => { const kinds = [...new Set(ss.map(s => s.kind))]; const pts = ss.reduce((a, s) => a + s.base, 0) + 2 * (ss.length - 1) + (kinds.length > 1 ? 2 : 0);
  ss.sort((a, b) => b.base - a.base); const steps = ss.flatMap(s => s.places), start = ss[0].stead || ss[0].places[0] || ss[0].site || ss[0].item;
  return { seeds: ss, kinds, size: ss.length, pts, start, steps, watcher: ss.some(s => s.watcher), notes: ss.map(s => `[${s.kind}${s.watcher ? ', watcher' : ''}] ${s.note}`) }; }).sort((a, b) => b.pts - a.pts);

// where everyone and everything is: a person in a small place counts there, not in the town
const STEAD = new Map((W.steads || []).map(x => [x.name, x])), SITE = new Map((W.sites || []).map(x => [x.name, x]));
const homeOf = new Map(); for (const x of W.steads || []) for (const n of x.named) if (n.sim) homeOf.set(n.sim, x.name);
const FACT = Array.isArray(LOG) ? LOG : (LOG.facts || LOG.events || []);
// a story's town stands in for its people; when one of them lives at a small place, that place takes the town's part
const moved = sd => { const m = new Map(); for (const id of sd.cast) { const q = live(id), h = homeOf.get(id); if (q && h && !m.has(q.place)) m.set(q.place, h); } return m; };
const roles = st => { const top = st.seeds[0], mv0 = moved(top), out = [[mv0.get(st.start) || st.start || top.site || top.item, 2, 'start']];
  for (const sd of st.seeds) { const mv = moved(sd); for (const id of new Set(sd.cast)) { const q = live(id); if (q) out.push([homeOf.get(id) || q.place, 1, 'person']); }
    if (sd.item) out.push([sd.item, 1, 'item']);
    if (sd.site) out.push([sd.site, 1, 'scene']);
    for (const fid of sd.facts) { const f = FACT[fid]; if (f && f.place) out.push([f.place, .5, 'scene']); }
    for (const pl of sd.places) if (!mv.has(pl)) out.push([pl, .5, 'scene']); }
  // supporting parts in nearby small places (the same ones the builder uses; see support.js)
  const facs = [...new Set(st.seeds.flatMap(sd => [...(sd.facs || []), sd.claim, sd.holder, ...sd.cast.map(id => (P[id] || {}).faction)]).filter(Boolean))];
  const itemSeed = st.seeds.find(sd => sd.item), startFac = (TOWN.get(st.start) || {}).faction;
  st.support = SUP.supports(W, [...st.kinds, ...st.notes], [...new Set([st.start, ...st.steps, itemSeed && TOWN.has(itemSeed.item) && itemSeed.item].filter(Boolean))], st.notes[0], st.size >= 3 ? 2 : 1, supUsed, facs, { itemTown: itemSeed && TOWN.has(itemSeed.item) ? itemSeed.item : (itemSeed ? '(nowhere near)' : null), startFac }); for (const x of st.support) out.push([x.stead, 1, 'support']);
  return out.filter(([n]) => n && (TOWN.has(n) || STEAD.has(n) || SITE.has(n))); };
const budget = t => { const sp = S.places.find(p => p.name === t); return 3 + Math.min(9, Math.round(((sp && sp.size) || 300) / 400)); };
const fill = Object.fromEntries([...TOWN.keys()].map(t => [t, 0])), part = {}, roleCount = { start: 0, person: 0, item: 0, scene: 0, support: 0 };
for (const st of stories) { const rs = roles(st), tot = rs.reduce((a, r) => a + r[1], 0); for (const [n, w, kind] of rs) { const v = st.pts * w / tot; if (n in fill) fill[n] += v; else part[n] = (part[n] || 0) + v; roleCount[kind]++; } }
const rows = [...TOWN.keys()].map(t => ({ t, have: +fill[t].toFixed(1), need: budget(t) }));
const res = { seed: +seed, towns: rows.length, full: rows.filter(r => r.have >= r.need).length, empty: rows.filter(r => r.have < .5).length, pts: +rows.reduce((a, r) => a + r.have, 0).toFixed(0), need: rows.reduce((a, r) => a + r.need, 0), stories: stories.length, big: stories.filter(s => s.size >= 3).length, watcherStories: stories.filter(s => s.watcher).length, kinds: seeds.reduce((m, s) => (m[s.kind] = (m[s.kind] || 0) + 1, m), {}), rows, top: stories.slice(0, 4) };
res.small = { total: STEAD.size, withPart: Object.keys(part).filter(n => STEAD.has(n)).length, pts: +Object.entries(part).filter(([n]) => STEAD.has(n)).reduce((a, [, v]) => a + v, 0).toFixed(0) };
res.storyList = stories.map(st => ({ kinds: st.kinds, start: st.start, steps: st.steps, pts: st.pts, support: st.support || [], notes: st.notes }));
res.sites = { total: SITE.size, withPart: Object.keys(part).filter(n => SITE.has(n)).length }; res.roles = roleCount;
if (process.argv.includes('--json')) fs.writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify(res, null, 1));
console.log(`seed ${seed}: small places with a part ${res.small.withPart}/${res.small.total} (${res.small.pts} pts), sites ${res.sites.withPart}/${res.sites.total} | roles: ${Object.entries(res.roles).map(([k, v]) => k + ' ' + v).join(', ')}`);
console.log(`seed ${seed}: ${res.stories} stories (${res.big} big, ${res.watcherStories} with watcher seeds) | ${res.full}/${res.towns} towns at budget, ${res.empty} empty | ${res.pts}/${res.need} pts | ${Object.entries(res.kinds).map(([k, v]) => k + ' ' + v).join(', ')}`);
