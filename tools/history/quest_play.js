// Print every history job in a world as a player would meet it, in order: the giver's scene, each lead as it
// unlocks, the checks and promises, the confrontation and bribe, and what each report says back.
const W = require(require('path').resolve(process.argv[2]));
const who = id => { for (const p of W.places) { const n = p.detail.named.find(n => n.id === id); if (n) return n; } return { full: id, role: '?', place: '?' }; };
const fill = (t, c) => (t || '').replace('{pay}', `${c.reward} coin`);
const out = [];
for (const c of W.quests.filter(c => /^h\d+$/.test(c.id))) {
  const g = who(c.giver), B = c.scenes.giver.beats;
  out.push(`\n==================== ${c.id}: ${c.title}\nGiver: ${g.full} (${g.people}, ${g.age}, ${g.role}) in ${c.town}. Pay ${c.reward}.`);
  out.push(`[first meeting] ${B.open || '(their usual greeting)'}`);
  for (const [k, q] of [['trouble', "What's the matter?"], ['aside', 'Tell me about it.'], ['ask', 'What do you need from me?'], ['why', 'Why me?'], ['where', 'Where do I start?'], ['accept', "I'll do it."]]) if (B[k]) out.push(`  YOU: ${q}\n  ${g.name}: ${fill(B[k], c)}`);
  const clues = new Set(), known = [...c.inq.start], asked = new Set(); let guard = 0;
  while (guard++ < 12) { const id = known.find(id => !asked.has(id) && (c.inq.leads[id].needs || []).every(k => clues.has(k))); if (!id) break; asked.add(id); const l = c.inq.leads[id], n = who(id);
    out.push(`\n--- Lead: ${n.full} (${n.people}, ${n.age}, ${n.role}) in ${n.place}`);
    if (n.greet) out.push(`  [greeting] ${n.greet}`);
    out.push(`  YOU: ${l.ask}`); for (const t of l.open || []) out.push(`  ${n.name}: ${t}`);
    if (l.gate) out.push(`  [check: ${l.gate.stat} ${l.gate.dc}${l.gate.alt ? ` or ${l.gate.alt.stat} ${l.gate.alt.dc}` : ''}${l.gate.promise ? ` or promise ${l.gate.promise}` : ''}; on failure: "${(l.gate.fail || []).join(' ')}"]`);
    for (const t of l.tell || []) out.push(`  ${n.name}: ${t}`);
    if (l.clue) clues.add(l.clue); for (const p of l.points || []) if (p && !known.includes(p)) known.push(p);
    if (l.confront && clues.has('truth') && l.confrontUnless) out.push(`  [only if the player has not got the '${l.confrontUnless}' yet, e.g. failed the check above:]`);
    if (l.confront && clues.has('truth')) { out.push(`  YOU: I know what you did.`); for (const t of l.confront) out.push(`  ${n.name}: ${t}`); out.push(`  [take ${l.bribe} coin] ${l.takeLine}\n  [refuse] ${l.refuseLine}`); } }
  const unreached = Object.keys(c.inq.leads).filter(id => !asked.has(id)); if (unreached.length) out.push(`  !! leads never reached: ${unreached.map(id => who(id).full).join(', ')}`);
  out.push(`\n--- Back to ${g.full}`);
  for (const r of c.inq.report) { const slug = r.ending.replace(/\W+/g, '_'); out.push(`  YOU: ${r.label}\n  ${g.name}: ${B['done.' + slug] || '(no line)'}`); }
  out.push(`  [Truth recorded by the generator: ${c.truth}]`); }
console.log(out.join('\n') || '(no history jobs in this world)');
