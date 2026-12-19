// The storyteller, part 1 (scripts only): find chains of linked events in a finished world, build a dossier for each,
// pick a shape, and write lore fragments from templates. The readable chronicle is written from these dossiers.
// usage: node storyteller.js <seed> [outDir]
const fs = require('fs');
const SEED = +process.argv[2] || 3, OUT = process.argv[3] || `/tmp/st`;
const L = require(`${__dirname}/../peoplesim/out/log_${SEED}.json`), S = require(`${__dirname}/../peoplesim/out/state_${SEED}.json`);
fs.mkdirSync(OUT, { recursive: true });
const NOW = S.year, P = Object.fromEntries(S.persons.map(p => [p.id, p])), F = L;
const strip = t => String(t || '').replace(/\s\((?:the |[A-Z])[^)]*\)/g, '').replace(/\s+/g, ' ').trim();
const nm = id => (P[id] ? P[id].full : null);
const told = f => (f.verb === 'objectShown' && f.fake ? `${f.fac} showed what they said was ${f.what} at ${f.place}. It was a copy.` : null)
  || (f.verb === 'released' ? `${nm(f.actor)} was ${f.how || 'released'}.` : null) || strip(f.say || f.text || '') || ({
  blameSpread: () => `${nm(f.actor)} quietly spread word blaming ${nm(f.framed || f.target)}${f.victim ? ` for what happened to ${nm(f.victim)}` : ''}.`,
  objectNotSold: () => `${nm(f.actor) || f.fac} offered to sell ${f.what} to ${f.tfac}${f.amount ? ' for ' + f.amount.toLocaleString() + ' coin' : ''}; no deal was made.`,
  objectShown: () => `${f.fac} showed ${f.what} in public at ${f.place}.`,
  cattleRaid: () => `${nm(f.actor)} led a raid on the herds of ${f.tfac} at ${f.place}${f.lootCoin ? ` and came home with ${f.lootCoin.toLocaleString()} coin of Mossbacks` : ''}.`,
})[f.verb]?.() || (f.actor ? `${nm(f.actor)}: ${f.verb.replace(/([A-Z])/g, ' $1').toLowerCase()}${f.target ? ' — ' + nm(f.target) : ''}${f.place ? ' at ' + f.place : ''}.` : '');
const first = id => (P[id] ? P[id].name : '?');
const KEEP = new Set(['released', 'forgery']);
const NOISE = new Set(['seat', 'joinedGuild', 'tradeGrain', 'died', 'feast', 'rationing', 'grainOnCredit', 'famineEnd', 'componentMissed', 'incident', 'taxRaised', 'ventureWon',
  'ventureLost', 'buildHall', 'heirNamed', 'oldThread']);
const HARM = new Set(['killHidden', 'killOpen', 'duelKill', 'attackFail', 'raid', 'raidFail', 'cattleRaid', 'theft', 'objectStolen', 'blameSpread', 'exiled', 'capture', 'burned',
  'placeTaken', 'usurp', 'forgery', 'hushThreat', 'siegeFailed', 'withhold', 'guildCrime', 'guildClash', 'guildChallenge', 'guildSplit', 'castOut', 'convertedByForce']);
const WEIGHT = { killHidden: 6, killOpen: 6, duelKill: 5, usurp: 6, blameSpread: 4, exiled: 4, capture: 4, burned: 4, placeTaken: 4, marry: 2, forgiven: 3, helpGiven: 2, guildSplit: 5,
  guildChallenge: 5, objectStolen: 4, forgery: 3, risen: 3 };
const who = f => [f.actor, f.target, f.other, ...(f.helpers || [])].filter(id => id && P[id]);
const kinOf = id => { const p = P[id]; if (!p) return []; const sib = (p.parents || []).flatMap(pid => (P[pid] || {}).children || []);
  return [p.spouse, ...(p.parents || []), ...(p.children || []), ...sib].filter(x => x && x !== id); };
const tie = (a, b) => { const p = P[a]; if (!p || !P[b]) return null; if (p.spouse === b) return 'spouse'; if ((p.parents || []).includes(b)) return P[b].sex === 'F' ? 'mother' : 'father';
  if ((p.children || []).includes(b)) return P[b].sex === 'F' ? 'daughter' : 'son';
  if ((p.parents || []).some(x => (P[b].parents || []).includes(x))) return P[b].sex === 'F' ? 'sister' : 'brother'; return null; };

// ---- 1. links
// three families of links, each grouped separately so a treasure's travels don't swallow a blood feud
const UF = {}; const uf = k => UF[k] || (UF[k] = { parent: F.map((_, i) => i) });
const find = (k, i) => { const p = uf(k).parent; while (p[i] !== i) { p[i] = p[p[i]]; i = p[i]; } return i; };
const join = (k, a, b) => { if (a == null || b == null || !F[a] || !F[b]) return; uf(k).parent[find(k, a)] = find(k, b); };
const why = new Map(); /* fact -> list of [linked fact, reason] */
const FAM = { 'caused by': 'deeds', answering: 'deeds', 'because of': 'deeds', 'the same two houses': 'deeds', 'the same object': 'object', 'the same rivalry': 'guild' };
const link = (a, b, r) => { if (a == null || b == null || a === b) return; join(FAM[r], a, b); (why.get(a) || why.set(a, []).get(a)).push([b, r]); };
for (const f of F) { if (f.cause != null) link(f.id, f.cause, 'caused by'); if (f.answersFact != null) link(f.id, f.answersFact, 'answering'); }
// "answering 311: ..." and "358: the killing of X" in the reasons: find the fact they name
const byYear = {}; for (const f of F) (byYear[f.y] = byYear[f.y] || []).push(f);
const words = t => new Set(strip(t).toLowerCase().match(/[a-zʻḍṭ]{4,}/g) || []);
for (const f of F) for (const w of f.why || []) { const m = /(?:answering )?(\d{3}): (.+?)(?: \(\d+ of \d+\))?$/.exec(w); if (!m) continue; const ws = words(m[2]);
  const best = (byYear[+m[1]] || []).filter(g => g.id !== f.id).map(g => ({ g, n: [...words(g.say || g.text || '')].filter(x => ws.has(x)).length })).sort((a, b) => b.n - a.n)[0];
  if (best && best.n >= 2) link(f.id, best.g.id, /^answering/.test(w) ? 'answering' : 'because of'); }
// feuds that outlive the people: harm between the same two houses within a generation
const houseOf = id => P[id] ? `${P[id].house}|${P[id].faction}` : null; const lastHarm = {};
for (const f of F) { if (!HARM.has(f.verb) || !f.actor || !f.target) continue; const k = [houseOf(f.actor), houseOf(f.target)].sort().join('~');
  if (!houseOf(f.actor) || !houseOf(f.target) || houseOf(f.actor) === houseOf(f.target)) continue;
  const prev = lastHarm[k]; if (prev && f.y - F[prev].y <= 30) link(f.id, prev, 'the same two houses'); lastHarm[k] = f.id; }
// the same object
const lastObj = {}; for (const f of F) { const o = f.obj || (/^object/.test(f.verb) && f.what); if (!o) continue;
  if (lastObj[o] != null && f.y - F[lastObj[o]].y <= 60) link(f.id, lastObj[o], 'the same object'); lastObj[o] = f.id; }
// a revealed secret belongs with the secret
for (const f of F) if (f.about != null && F[f.about] && /reveal|exposed|confess|known/i.test(f.verb)) link(f.id, f.about, 'caused by');
// a capture and its release; a forged copy and its showing
for (const f of F) { if (/^(released|ransomPaid|ransomed|freed)$/.test(f.verb)) { const c = [...F].reverse().find(c => c.verb === 'capture' && c.target === f.actor && c.id < f.id);
  if (c) link(f.id, c.id, 'caused by'); }
  if (f.verb === 'objectShown' && f.fake) { const fg = [...F].reverse().find(g => g.verb === 'forgery' && g.obj === f.obj && g.id < f.id); if (fg) link(f.id, fg.id, 'the same object'); } }
// a guild's rivalry
const lastG = {}; for (const f of F) { if (!/^guild(Clash|Split|Challenge|HallLost)/.test(f.verb) && !(f.verb === 'guildFell' && f.brawl)) continue;
  const k = [f.guild, f.rival].sort().join('~'); if (lastG[k] != null) link(f.id, lastG[k], 'the same rivalry'); lastG[k] = f.id; }

// ---- 2. chains
const groups = {}; for (const k of Object.keys(UF)) { const cnt = {}; for (const f of F) { const r = find(k, f.id); cnt[r] = (cnt[r] || 0) + 1; }
  for (const f of F) { const r = find(k, f.id); if (cnt[r] < 2) continue; if (NOISE.has(f.verb) && !why.has(f.id)) continue; (groups[k + r] = groups[k + r] || []).push(f); } }
const chains = Object.values(groups).filter(g => g.length >= 3).map(evs => {
  evs.sort((a, b) => a.id - b.id);
  const ppl = {}; for (const f of evs) for (const id of who(f)) ppl[id] = (ppl[id] || 0) + (f.actor === id ? 2 : 1) * (WEIGHT[f.verb] || 1);
  const cast = Object.entries(ppl).sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const span = evs[evs.length - 1].y - evs[0].y, hidden = evs.filter(f => f.vis === 'hidden').length, open = evs[evs.length - 1].y >= NOW - 5;
  const verbs = evs.map(f => f.verb); const has = v => verbs.some(x => v.test(x));
  const shape = has(/^guild(Split|Challenge|Clash)/) ? 'a guild war' : has(/killHidden|blameSpread|buriedEvidence/)
    && hidden >= 2 ? 'a hidden truth' : verbs.filter(v => /kill|raid|attack|burned|duel/.test(v)).length >= 3 ? 'a feud' : has(/usurp|claimRefused|placeTaken/) ? 'a fight for land or a seat' : has(/marry/) && has(/kill|raid|exiled/) ? 'love across the lines' : has(/object/) ? 'a contested treasure' : 'a chain of consequences';
  const score = evs.reduce((s, f) => s + (WEIGHT[f.verb] || 1) * Math.max(1, f.size || 1) / 2, 0) + Math.min(12, cast.length) * 1.5 + span / 8 + hidden * 2 + (open ? 8 : 0);
  return { id: 'c' + evs[0].id, shape, score: Math.round(score), from: evs[0].y, to: evs[evs.length - 1].y, open, evs, cast };
}).sort((a, b) => b.score - a.score);

{ const kept = []; for (const c of chains) { const ids = new Set(c.evs.map(f => f.id)); if (kept.some(k => { const kid = new Set(k.evs.map(f => f.id)); let n = 0;
  for (const i of ids) if (kid.has(i)) n++; return n / ids.size > .6; })) continue; kept.push(c); } chains.length = 0; chains.push(...kept); }
// ---- 3. dossiers
const HI = .15; const VWORD = { honour: ['proud and honour-bound', 'careless of honour'], order: ['a stickler for custom', 'impatient with custom'], mercy: ['merciful', 'unforgiving'],
  fair: ['fair-minded', 'grasping'], piety: ['devout', 'scornful of the gods'], kin: ['devoted to family', 'cold to family'], outsiders: ['open to strangers', 'wary of strangers'] };
const card = id => { const p = P[id]; const vs = Object.entries(p.vals || {});
  const traits = vs.filter(([k, v]) => v >= 1 + HI).map(([k]) => VWORD[k][0]).concat(vs.filter(([k, v]) => v <= 1 - HI).map(([k]) => VWORD[k][1]));
  return { id, name: p.full, people: p.people, sex: p.sex, born: p.born, died: p.died || null, killedBy: null, faction: p.faction, house: p.house, guild: p.guild || null, role: p.role,
    epithet: p.epithet || null, temper: p.temper, traits,
    goalsNow: p.died ? [] : (p.goals || []).map(g => typeof g === 'string' ? g : `${g.type || g.kind}${g.target && P[g.target] ? ' against ' + P[g.target].full : ''}${(g.why
      || []).length ? ' (because ' + strip(g.why[0]) + ')' : ''}${g.causeId != null ? ' [fact ' + g.causeId + ']' : ''}`).filter(Boolean) }; };
const dossiers = chains.slice(0, 15).map(c => {
  const cast = c.cast.slice(0, 10).map(card);
  for (const k of cast) { const d = F.find(f => /kill/.test(f.verb) && f.target === k.id); if (d) k.killedBy = d.vis === 'hidden' ? `${nm(d.actor)} (secretly)` : nm(d.actor); }
  const kin = []; for (const a of cast) for (const b of cast) if (a.id < b.id) { const t = tie(a.id, b.id); if (t) kin.push(`${b.name} is ${a.name}'s ${t}`); }
  const timeline = c.evs.map(f => ({ fact: f.id, y: f.y, verb: f.verb, said: told(f), vis: f.vis, place: f.place || null, actor: nm(f.actor), target: nm(f.target),
    truth: f.vis === 'hidden' ? `really done by ${nm(f.actor) || 'unknown'}; ${f.truthKnowers} knew the truth` : null, reason: (f.why || []).filter(w => !/% of the/.test(w)).map(strip),
      linkedTo: (why.get(f.id) || []).map(([b, r]) => `${r} ${b}`) }));
  const runs = []; for (const t of timeline) { const last = runs[runs.length - 1];
    if (last && last.verb === t.verb && !/kill|usurp|split|challenge|exiled|capture/i.test(t.verb) && t.y - last.y2 <= 12) { last.n++; last.y2 = t.y; last.facts.push(t.fact);
    last.examples.length < 2 && last.examples.push(t.said); } else runs.push({ ...t, y2: t.y, n: 1, facts: [t.fact], examples: [t.said] }); }
  const compact = runs.map(r => r.n === 1 ? { y: r.y, said: r.said, vis: r.vis, truth: r.truth, reason: r.reason, fact: r.fact } : { y: `${r.y}-${r.y2}`,
    said: `${r.n} times (${r.verb}), e.g. ${r.examples.join(' / ')}`, vis: r.vis, facts: r.facts });
  const beliefs = c.evs.filter(f => f.verb === 'blameSpread').map(told);
  const living = cast.filter(k => !k.died).map(k => `${k.name}${k.goalsNow.length ? ' (wants now: ' + k.goalsNow.join(', ') + ')' : ''}`);
  const prelude = c.shape === 'a guild war' ? (S.guilds || []).filter(g => c.evs.some(f => f.guild === g.name
    || f.rival === g.name)).map(g => `${g.name} (${g.kind}) founded ${g.y}: ${g.why}. Halls: ${g.halls.join(', ')}.`) : [];
  return { id: c.id, shape: c.shape, score: c.score, years: `${c.from}-${c.to}`, stillOpen: c.open, prelude, cast, kin, timeline: compact, fullTimeline: timeline, beliefs, livingNow: living };
});
fs.writeFileSync(`${OUT}/dossiers_${SEED}.json`, JSON.stringify(dossiers, null, 1));

// ---- 4. lore fragments from templates (any world, no prose writer)
const frags = [];
const pickT = (arr, i) => arr[i % arr.length];
dossiers.forEach((d, di) => {
  const TL = d.fullTimeline; const pub = TL.filter(t => t.vis === 'public' && t.said && !/showed what they said/.test(t.said));
  const kills = TL.filter(t => /^kill/.test(t.verb) && t.target);
  // a memorial for each killing that people know about
  for (const k of kills.filter(k => k.vis !== 'hidden' || k.target)) frags.push({ chain: d.id, kind: 'memorial', place: k.place, y: k.y, knownBy: 'anyone who reads the stone', bias: 'none',
    facts: [k.fact],
    text: `${k.target} — ${k.vis === 'hidden' ? 'taken from us in ' + k.y + '. The one who did it walks free.' : 'killed in ' + k.y + (k.actor ? ' by ' + k.actor.split(' of ')[0] : '') + '.'}` });
  // a tavern telling: only what was public, in order, in a local's voice
  if (pub.length >= 2) frags.push({ chain: d.id, kind: 'tavern telling', place: pub[pub.length - 1].place || pub.map(t => t.place).filter(Boolean).pop() || null, y: pub[pub.length - 1].y,
    knownBy: 'regulars at the inn', bias: 'knows only what was public', facts: pub.slice(-3).map(t => t.fact),
    text: `${pickT(['You want the story? ', 'Everyone here knows this one. ', 'It starts before my time. '], di)}${pub.slice(-3).map((t, i) => (i === 0 ? '' : pickT(['After that, ', 'Then ',
      'Not long after, '], i)) + t.said.replace(/^The /, i === 0 ? 'The ' : 'the ')).join(' ')} ${d.stillOpen ? "And it isn't over." : "That's how it ended, or so they say."}` });
  // a wrong rumour: a blame that was spread
  for (const b of TL.filter(t => t.verb === 'blameSpread')) { const f = F[b.fact], framed = nm(f.framed || f.target), victim = f.victim && nm(f.victim);
    if (!framed || !victim || framed === victim) continue;
    frags.push({ chain: d.id, kind: 'rumour (false)', place: b.place, y: b.y, knownBy: 'the market', bias: `false: spread by ${nm(f.actor)}`, facts: [b.fact], text: `${pickT(['They say',
      "Word is", 'Everyone knows'], b.fact)} it was ${framed} who did for ${victim}. ${pickT(["Nobody's proved it.", 'Ask around.', "Don't say I told you."], b.fact + 1)}` }); }
  // two families' versions of the same harm
  const h = TL.find(t => /kill|raid|burned|placeTaken|exiled/.test(t.verb) && t.actor && t.target && t.vis === 'public');
  if (h) { const A = d.cast.find(k => k.name === h.actor), B = d.cast.find(k => k.name === h.target);
    if (A && B && A.house !== B.house) frags.push({ chain: d.id, kind: 'two versions', place: h.place, y: h.y, knownBy: `the ${A.house} and ${B.house} families`, bias: 'each side', facts: [h.fact],
      text: `The ${B.house} family: "${h.said}" — The ${A.house} family: "${h.vis === 'hidden' ? 'We had nothing to do with it, and anyone who says otherwise can say it to our faces.' : `What ${A.name.split(' of ')[0]} did, ${A.name.split(' of ')[0]} had cause to do${h.reason.length ? ': ' + h.reason[0].replace(/^answering /, '') : ''}.`}"` }); }
});
fs.writeFileSync(`${OUT}/fragments_${SEED}.json`, JSON.stringify(frags, null, 1));
console.log(`seed ${SEED}: ${chains.length} chains of 3+ events; top 15 written. Fragments: ${frags.length}.`);
for (const d of dossiers) console.log(`${d.id} [${d.score}] ${d.shape}, ${d.years}${d.stillOpen ? ' (open)' : ''}: ${d.timeline.length} events, cast ${d.cast.slice(0,
  3).map(k => k.name).join(' / ')}`);
