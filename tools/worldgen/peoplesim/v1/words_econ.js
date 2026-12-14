// Word table: turns coded facts into plain timeline lines. One line per verb; no prose devices.
const SEASON = ['', 'spring', 'summer', 'autumn', 'winter'];

function render(W, h) {
  const { P, full, age } = h;
  let CUR = null;
  const nm = (id, role) => { const sn = CUR && CUR.snap && CUR.snap[role || 'actor']; if (sn) return `${sn.name} (${sn.faction.replace(/^the /, '')}${sn.leader ? ', leader' : ''})`; const p = P(id); return p ? `${full(p)} (${p.faction.replace(/^the /, '')})` : ({ actor: CUR && CUR.fac, target: CUR && CUR.tfac, other: CUR && CUR.ofac }[role || 'actor'] || 'someone'); };
  const rel = (a, b) => { const x = P(a), y = P(b); if (!x || !y) return null; const m = y.sex === 'F'; let r = null; if (x.parents.includes(b)) r = m ? 'mother' : 'father'; else if (x.children.includes(b)) r = m ? 'daughter' : 'son'; else if (x.spouse === b) r = m ? 'wife' : 'husband'; else if (x.parents.some(p => y.parents.includes(p))) r = m ? 'sister' : 'brother'; return r && x.name + "'s " + r; };
  const FN = id => (CUR && id === CUR.target && CUR.tfac) || (CUR && id === CUR.other && CUR.ofac) || (CUR && id === CUR.actor && CUR.fac) || (P(id) ? P(id).faction : 'another party');
  const short = id => { const p = P(id); return p ? full(p) : '?'; };
  const FA = f => (f.fac || FN(f.actor)).replace(/^t/, 'T');
  const L = f => {
    CUR = f; const a = nm(f.actor, 'actor'), t = nm(f.target, 'target'), at = f.place ? ` at ${f.place}` : '';
    switch (f.verb) {
      case 'seat': if (f.how === 'rotating') return null; return `${a} took the leading seat of ${f.faction} (${f.how === 'council' ? 'eldest house head' : f.how === 'rotating' ? 'speaker for the year' : f.how === 'sole' ? 'chosen by custom' : f.how}).`;
      case 'arrive': return `${f.faction} landed${at}: about ${f.count} Qotiro with no land of their own, led by ${a}.`;
      case 'killOpen': return `${a} killed ${t} openly${at}.`;
      case 'killHidden': return `${t} was killed in secret${at}.`;
      case 'attackFail': return `${a} tried to kill ${t}${at} and failed.`;
      case 'duelRefused': return `${a} refused a duel offered by ${t}${at}.`;
      case 'duel': return `${a} challenged ${t} to a duel${at}; ${f.winner === f.actor ? f.snap.actor.name : f.snap.target.name} won.`;
      case 'duelDeath': return `${a} challenged ${t} to a duel to the death${at}; ${f.winner === f.actor ? f.snap.actor.name + ' killed ' + f.snap.target.name : f.snap.target.name + ' killed ' + f.snap.actor.name}.`;
      case 'rise': return `With the old families of ${f.fac} gone, ${a} rose to head it.`;
      case 'withdrawSupport': return `${a} refused to back ${f.fac}'s decision on ${f.what}, and kept their retainers at home.`;
      case 'bloodPrice': return `${a} paid a blood-price of ${(+f.amount).toLocaleString('en-US')} to ${t}.`;
      case 'bloodPriceRefused': return `${a} refused to pay the ${(+f.amount).toLocaleString('en-US')} blood-price demanded by ${t}.`;
      case 'arbiter': { const aw = f.award ? (f.award.amount ? f.award.what + ' of ' + (+f.award.amount).toLocaleString('en-US') + ' coin' : f.award.what) : 'payment of 30'; return `The arbiter ${short(f.actor)} heard ${f.tfac} against ${f.ofac} and ruled that ${f.ofac} ${f.ruling === 'guilty' ? 'was at fault' : 'was not at fault'}${f.ruling === 'guilty' ? (f.accepted ? `; ${f.ofac} accepted and owed ${aw}` : `; ${f.ofac} would not accept it`) : ''}.`; }
      case 'withhold': return `${FA(f)} ${/s$/.test(f.fac) ? f.what.replace(' its ', ' their ') : f.what} ${f.tfac}.`;
      case 'badHarvest': return `A poor harvest across the island.`;
      case 'famine': return `Famine among ${f.fac}: the stores ran out.`;
      case 'famineEnd': return `The famine among ${f.fac} ended; about ${(+f.amount).toLocaleString('en-US')} people had died or left.`;
      case 'guardsDismissed': return `${f.tfac.replace(/^t/, 'T')} let the ${f.fac.replace(/^the /, '')} guards go.`;
      case 'guardsHired': return `${f.tfac.replace(/^t/, 'T')} hired warriors of ${f.fac} to guard their fields.`;
      case 'tradeGrain': return `${FA(f)} bought grain from ${f.tfac || FN(f.target)} for ${(+f.amount || 0).toLocaleString('en-US')} coin.`;
      case 'helpGiven': return `${a} sent grain to ${FN(f.target)} in a hungry season.`;
      case 'helpRefused': return `${a} refused grain to ${FN(f.target)}.`;
      case 'raid': return `${FA(f)} raided the stores${at} (held by ${f.tfac}).`;
      case 'raidFail': return `${FA(f)} raided${at} (held by ${f.tfac}) and was driven off.`;
      case 'landGranted': return `${a} granted land${at} to ${FN(f.target)}.`;
      case 'landRefused': return `${a} refused to grant land to ${FN(f.target)}.`;
      case 'settled': return `${FA(f)} settled the empty land${at}.`;
      case 'placeTaken': return `${FA(f)} took ${f.place} from ${FN(f.target)} by force (about ${f.dead} dead).`;
      case 'siegeFailed': return `${FA(f)} attacked ${f.place} and failed (about ${f.dead} dead).`;
      case 'placeSold': return `${FN(f.actor).replace(/^t/, 'T')} sold ${f.place} to ${FN(f.target)} for ${(+f.amount).toLocaleString('en-US')}.`;
      case 'placeNotSold': return null;
      case 'peaceMade': return `${FA(f)} and ${f.tfac || FN(f.target)} made peace.`;
      case 'peaceRefused': return `${(f.tfac || FN(f.target)).replace(/^t/, 'T')} refused peace terms from ${f.fac || FN(f.actor)}.`;
      case 'peaceArbiter': return `The arbiter ${short(f.actor)} brought ${FN(f.target)} and ${FN(f.other)} to terms.`;
      case 'arbiterSpurned': return `${FN(f.other).replace(/^t/, 'T')} refused to come before the arbiter ${short(f.actor)}.`;
      case 'matchRefused': return null;
      case 'marry': return f.size >= 3 || (f.why && f.why.length) ? `${a} married ${t}${f.why && f.why[0] ? ' ' + f.why[0] : ''}.` : null;
      case 'elope': return `${a} ran off with ${t} against her family's wishes.`.replace('her family', P(f.target).sex === 'F' ? 'her family' : 'his family');
      case 'feast': return null;
      case 'shrine': return `${a} built a shrine to ${f.faith}${at}.`;
      case 'urgeSeat': return null;
      case 'usurp': return `${a} killed ${t} and seized the leading seat.`;
      case 'usurpFail': return `${a} tried to seize the seat from ${t} and failed.`;
      case 'blameSpread': return null;
      case 'truthFound': return null;
      case 'revealed': { const o = h.W_facts[f.about]; const k = o.snap.actor, v = o.snap.target; const r = rel(f.actor, o.target); return `${a} revealed who really killed ${v ? v.name : 'the victim'}${r ? ' (' + r + ')' : ''} in ${o.y}: ${k ? k.name + ' (' + k.faction.replace(/^the /, '') + ')' : 'unknown'}${o.snap.shown && k && o.snap.shown.name !== k.name ? ', not ' + o.snap.shown.name + ' as people had believed' : ''}.`; }
      case 'hushPaid': case 'hushThreat': return null;
      case 'claimPaid': return (f.kind === 'insult' ? `${a} gave ${f.tfac} a public apology` : f.kind === 'land' ? `${f.fac.replace(/^t/, 'T')} gave ${f.what.replace('the return of ', '')} back to ${f.tfac}` : `${f.fac.replace(/^t/, 'T')} paid ${f.tfac} ${f.what} of ${(+f.amount).toLocaleString('en-US')} coin`) + ` for ${f.for.replace(/^(\d+): /, '$1, ')}.`;
      case 'claimRefused': return `${f.tfac.replace(/^t/, 'T')} demanded ${f.what}${f.amount ? ' of ' + (+f.amount).toLocaleString('en-US') + ' coin' : ''} from ${f.fac} for ${f.for.replace(/^(\d+): /, '$1, ')}; ${f.fac} refused.`;
      case 'claimDenied': return `${f.tfac.replace(/^t/, 'T')} demanded ${f.what}${f.amount ? ' of ' + (+f.amount).toLocaleString('en-US') + ' coin' : ''} from ${f.fac} for ${f.for.replace(/^(\d+): /, '$1, ')}; ${f.fac} denied having done it.`;
      case 'rulingIgnored': return `${f.fac.replace(/^t/, 'T')} defied the arbiter's ruling.`;
      case 'shamed': return `${f.fac.replace(/^t/, 'T')} shamed ${t} in public${at}.`;
      case 'forgiven': return `${f.fac.replace(/^t/, 'T')} let it go when ${f.what.replace(/^\d+: /, '')}, and asked nothing of ${f.tfac}.`;
      case 'incident': return `At ${f.place}, ${f.text}.`;
      case 'gone': return `${f.fac.replace(/^t/, 'T')} came to an end: no one was left.`;
      default: return null;
    }
  };
  h.W_facts = W.facts;
  const lines = [];
  let year = null;
  const md = [`# Generated history, seed ${h.SEED}, years ${h.START}–${h.END}`, '', 'Plain lines from the coded log. **Public story** is what people believed; *[truth: …]* marks where the log knows better. *Why* lists the top reasons the sim recorded.', ''];
  const TW = { tenders: 'lend Stone Tenders to', boats: 'run the morning boats to', exchange: 'keep exchange houses open to', trade: 'trade with', guards: 'guard the fields of' };
  md.push('**Standing ties in ' + h.START + '** (what one side gives another; these are what can later be cut):');
  const sing = { 'lend': 'lends', 'run': 'runs', 'keep': 'keeps', 'trade': 'trades', 'guard': 'guards' };
  for (const t of W.ties.filter(t => t.since === h.START)) { const v = TW[t.kind] || t.kind; md.push(`- ${t.from.replace(/^t/, 'T')} ${/s$/.test(t.from) ? v : v.replace(/^\w+/, w => sing[w] || w)} ${t.to}.`); }
  md.push('');
  for (const f of W.facts) {
    if (f.quiet) continue; // routine repeats (the same grain deal within ten years) stay in the log, not the timeline
    let s = L(f); if (!s) continue;
    if (f.y !== year) { year = f.y; md.push(`\n**${year}**`); }
    let extra = '';
    if (f.verb === 'killHidden') { const blamed = f.snap.shown && f.snap.actor && f.snap.shown.name !== f.snap.actor.name; extra = blamed ? ` Blamed on ${nm(f.shown, 'shown')}.` : ' No one was blamed.'; extra += ` *[truth: ${nm(f.actor, 'actor')}${f.helpers && f.helpers.length && f.snap.helper ? ', through a hired hand, ' + f.snap.helper.name + ' (' + f.snap.helper.faction.replace(/^the /, '') + ')' : ''}${f.revealed ? '; later revealed' : '; who did it is known to ' + f.truthKnowers.size}]*`; }
    if (f.why && f.why.length) extra += ` *Why: ${f.why.join('; ')}.*`;
    md.push(`- ${SEASON[f.s]}: ${s}${extra}`); lines.push(s);
  }
  // story threads: chains of acts where each was done because of the one before (from the log's cause links)
  md.push('', '## Story threads (chains of cause and answer)', '');
  const shown = new Set(W.facts.filter(f => L(f)).map(f => f.id));
  const kids = {}; for (const f of W.facts) if (f.cause != null && shown.has(f.id)) (kids[f.cause] = kids[f.cause] || []).push(f.id);
  const depth = id => 1 + Math.max(0, ...(kids[id] || []).map(depth));
  const verbsIn = id => [W.facts[id].verb, ...(kids[id] || []).flatMap(verbsIn)];
  const variety = id => new Set(verbsIn(id)).size * 2 + depth(id);
  const roots = W.facts.filter(f => shown.has(f.id) && (f.cause == null || !shown.has(f.cause)) && kids[f.id]).sort((a, b) => variety(b.id) - variety(a.id)).slice(0, 5);
  for (const r of roots) { const out = []; const walk = (id, d) => { const f = W.facts[id]; out.push('  '.repeat(d) + `- ${f.y}: ${L(f)}`); for (const k of (kids[id] || []).slice(0, 4)) walk(k, d + 1); }; walk(r.id, 0); md.push(...out.slice(0, 14), ''); }
  // hidden truths still standing
  md.push('', '## Secrets in ' + h.END, '');
  for (const f of W.facts.filter(f => f.vis === 'hidden' && !f.revealed && (f.verb === 'killHidden'))) { CUR = f; md.push(`- ${f.y}: ${f.snap.target ? f.snap.target.name : short(f.target)} was killed by ${nm(f.actor, 'actor')}. ${f.shown && f.shown !== f.actor ? 'The public blames ' + nm(f.shown, 'shown') + '. ' : 'No one was blamed. '}The killer is known to ${f.truthKnowers.size} ${f.truthKnowers.size === 1 ? 'person (the killer)' : 'people'}.`); }
  // standing grudges between factions
  md.push('', '## Factions in ' + h.END, '');
  for (const f of Object.values(W.factions)) { const lead = P(f.leader); md.push(`- **${f.name}** (${f.people === 'Tadoro' ? 'Ṭaḍoro' : f.people}, ${f.gov}): holds ${f.places.join(', ') || 'no land'}; about ${f.size} people; coin ${Math.round(f.coin)}; led by ${lead && !lead.died ? full(lead) + ', aged ' + age(lead) : 'no one (no notable family left)'}${f.gone ? '; ended' : ''}.`); }
  md.push('', '## Strongest grudges in ' + h.END, '');
  const gr = Object.entries(W.links).filter(([k, l]) => l.griev >= 3).map(([k, l]) => { const [x, y] = k.split('|'); const ok = s => (P(s) ? !P(s).died : !!W.factions[s]); return ok(x) && ok(y) ? { x, y, g: l.griev } : null; }).filter(Boolean).sort((a, b) => b.g - a.g).slice(0, 12);
  for (const g of gr) md.push(`- ${P(g.x) ? nm(g.x) : g.x} → ${P(g.y) ? nm(g.y) : g.y}: ${g.g.toFixed(1)} of 10`);
  return { md: md.join('\n'), lines: lines.length };
}
module.exports = { render };
