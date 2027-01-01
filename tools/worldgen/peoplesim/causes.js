/* causes.js: the links between events that the record already holds but fact() never stored.
   Reads the finished record; record() stores them only once the history is over, so the engine and its dice cannot be affected.
   A link is only given when the record itself ties the two together: the same person, place or thing, in the right order, and where
   the reason is in words, the event those words name. No match, no link: nothing is guessed.
   kind 'because': the earlier event is why this was done. kind 'after': the same matter going on (a career, a captive, a stolen thing). */
const HARM = new RegExp('^(killOpen|killHidden|attackFail|usurp|usurpFail|captured|shamed|exiled|menaceKidnap|menaceTaken|menacePoison|menaceCruelty|theft|plunder|raid|cattleRaid|'
  + 'placeTaken|siegeFailed|proxyDuel|duelWon|duelDeath|elope|hushThreat|urgeSeat|keepTaken|placeTurned|drivenOut|claimDenied|blamed|framed)$');
/* what an act is called when it is given as a reason; who(id) names a person, and the person acting is never told of themselves by name */
const CALLED = { killOpen: (f, who) => 'the killing of ' + who(f.target), killHidden: (f, who) => 'the killing of ' + who(f.target), attackFail: (f, who) => 'the attempt on ' + who(f.target),
  usurp: (f, who) => 'the murder of ' + who(f.target), usurpFail: () => 'the attempt to seize the seat', captured: (f, who) => 'the seizing of ' + who(f.target),
  shamed: (f, who) => 'the shaming of ' + who(f.target), exiled: (f, who) => 'the exile of ' + who(f.target), menaceKidnap: (f, who) => 'the kidnapping of ' + who(f.target),
  raid: f => 'the raid on ' + f.place, cattleRaid: f => 'the raid on the herds at ' + f.place, placeTaken: f => 'the taking of ' + f.place, siegeFailed: f => 'the attack on ' + f.place,
  placeTurned: f => 'the loss of ' + f.place, drivenOut: f => 'the driving out of the newcomers at ' + f.place, duelDeath: (f, who) => 'the death of ' + who(f.target) + ' in a duel',
  proxyDuel: () => 'the duel', urgeSeat: () => 'the challenge for the seat', hushThreat: () => 'being threatened into silence', elope: (f, who) => 'the elopement of ' + who(f.target) };
const called = (f, who) => CALLED[f.verb] ? CALLED[f.verb](f, who) : null;

function linksOf(W, h) {
  const P = h.P, F = W.facts, OUT = new Map(), byP = new Map(), byPlace = new Map(), byVerb = new Map(), byThing = new Map();
  const put = (m, k, f) => { if (k == null) return; const l = m.get(k); if (l) l.push(f); else m.set(k, [f]); };
  const names = require('./names.js').namesOf(W, id => P(id) ? h.full(P(id)) : '');
  /* the latest fact in `list` that passes, no more than `years` back; lists run oldest to newest and hold only earlier facts */
  const last = (list, f, years, ok) => { for (let i = (list
      || []).length - 1; i >= 0; i--) { const c = list[i]; if (f.y - c.y > years) return null; if (!c.quiet && c.say && ok(c)) return c; } return null; };
  const named = (id, text) => !!id && P(id) && (names.all(id).concat(h.full(P(id)), P(id).name + ' of the ' + String(P(id).house || '').replace(/^of the /, '')).some(n => n && text.includes(n)));
  const sibs = p => (p.parents || []).flatMap(i => P(i) && P(i).children || []);
  const near = p => p ? [p.spouse, ...(p.parents || []), ...(p.children || []), ...sibs(p)].filter(i => i && i !== p.id) : [];
  /* a secret killing is also known to whoever heard it revealed */
  const told = new Map(), knew = (p, c, f) => !p.knows || p.knows.has(c.id) || (told.get(c.id) || []).some(i => i < f.id && p.knows.has(i));

  /* why one person went for another: what that person had done to them, then to their kin */
  function grudge(f) {
    const a = P(f.actor), t = f.target; if (!a || !t) return null; const list = byP.get(t), mine = near(a);
    /* the gravest harm is the one held against them; of equals, the latest */
    const worst = hit => list.filter(c => f.y - c.y <= 30 && !c.quiet && c.say && c.shown === t && HARM.test(c.verb) && hit(c) && knew(a, c, f))
      .reduce((w, c) => !w || (c.harm || c.size) >= (w.harm || w.size) ? c : w, null);
    return list ? worst(c => c.target === a.id || mine.includes(c.target)) : null;
  }

  /* a reason given in words: find the event the words name */
  function worded(f) {
    for (const w of [].concat(f.why || [])) { if (typeof w !== 'string') continue; let m;
      if ((m = w.match(/^passed over for (.+?)(?: \(|$)/))) return last(byVerb.get('heirNamed'), f, 12, c => named(c.actor, m[1]) || named(c.target, m[1]))
        || last(byVerb.get('seat'), f, 12, c => named(c.actor, m[1]));
      if (/^the (open |secret )?killing of |^to silence a witness to the secret killing/.test(w)) { const it = c => /^kill/.test(c.verb) && named(c.target, w);
        return last(byP.get(f.target), f, 30, it) || last(byP.get(f.actor), f, 30, it); }
      if (/^threatened /.test(w)) return last(byP.get(f.target), f, 20, c => c.shown === f.target && HARM.test(c.verb) && named(c.target, w));
      if (/^for plotting against /.test(w)) return last(byP.get(f.target), f, 15, c => c.actor === f.target && /^(attackFail|usurpFail|urgeSeat|killHidden)$/.test(c.verb));
      if (/^for rebellion/.test(w)) return last(byP.get(f.target), f, 5, c => c.actor === f.target && /^(usurpFail|revolt|rebel)/.test(c.verb));
      if (/^a personal grudge/.test(w)) return grudge(f);
      if ((m = w.match(/^the coalition against (.+)$/))) return last(byVerb.get('coalitionFormed'), f, 12, c => c.tfac === m[1]);
      if ((m = w.match(/^had been burned out of (.+)$/))) return last(byPlace.get(m[1]), f, 15, c => /(urned|sacked|fire|Burn|Razed|Sacked)/.test(c.verb));
      if ((m = w.match(/^had nothing to go back to after (.+) was exiled/))) return last(byVerb.get('exiled'), f, 30, c => named(c.target, m[1]));
      if ((m = w.match(/^held the wall at (.+) against /))) return last(byPlace.get(m[1]), f, 3, c => c.verb === 'siegeFailed');
      if ((m = w.match(/^was first over the wall at (.+)$/))) return last(byPlace.get(m[1]), f, 3, c => c.verb === 'placeTaken');
      if (/^had gone hungry through a bad year/.test(w)) return last(byVerb.get('famine'), f, 6, c => c.fac === f.fac); }
    return null;
  }

  const CAREER = /^(risen|villainNotorious|ascended|hostRaised|menace[A-Z]\w*)$/;
  /* the same matter going on: what came before it for this villain, captive, thing, town or league */
  const AFTER = {
    villainNotorious: f => (f.deeds || []).map(i => F[i]).filter(c => c && !c.quiet && c.id < f.id).pop() || career(f, f.actor),
    ascended: f => career(f, f.actor), hostRaised: f => career(f, f.actor),
    menaceHunted: f => hunted(f), menaceFought: f => hunted(f), menaceEscaped: f => hunted(f),
    coalitionFormed: f => last(byVerb.get('hostRaised'), f, 15, c => c.fac === f.tfac || named(c.actor, String(f.tfac))) || last(byVerb.get('placeTaken'), f, 10, c => c.fac === f.tfac),
    coalitionEnded: f => last(byVerb.get('coalitionFormed'), f, 40, c => c.tfac === f.tfac),
    hostBattle: f => last(byVerb.get('coalitionFormed'), f, 10, c => c.tfac === f.tfac),
    released: f => last(byP.get(f.target) || byP.get(f.actor), f, 12, c => c.verb === 'captured' && (c.target === f.target || c.target === f.actor)),
    searchBegun: f => last(byVerb.get('vanished'), f, 12, c => c.actor === f.target || c.actor === f.about || c.actor === f.who),
    revealed: f => typeof f.about === 'number' ? F[f.about] : null,
    /* a forged deed leads back to its forging, a good one only to what the same side did with it before */
    deedRuling: f => (f.forged && thing(f, 25, c => c.verb === 'forgery' && c.fac === f.fac)) || thing(f, 25, c => c.verb !== 'forgery' && c.fac === f.fac),
    objectTheftFailed: f => lost(f), objectStolen: f => lost(f), objectTaken: f => lost(f),
    placeClaimed: f => held(f), claimDenied2: f => held(f),
    placeTurned: f => last(byPlace.get(f.place), f, 40, c => /^(placeTaken|placeSold|placeClaimed|placeTurned)$/.test(c.verb) && (c.verb === 'placeSold' ? c.tfac : c.fac) === f.tfac),
    peaceMade: f => war(f, f.fac, f.tfac), peaceArbiter: f => war(f, f.tfac, f.ofac),
    realmEnded: f => last(byVerb.get('realmVassalBroke'), f, 15, c => c.what === f.what && String(f.reason).includes(c.fac.replace(/^the /, ''))),
    menaceRaid: f => career(f, f.actor, c => c.verb !== 'menaceRaid'), /* raids hang from what set them off, so they fold together when told */
  };
  const career = (f, id, ok = () => true) => last(byP.get(id), f, 60, c => c.actor === id && CAREER.test(c.verb) && ok(c));
  const thing = (f, years, ok = () => true) => f.what ? last(byThing.get(f.what), f, years, ok) : null;
  /* what they did to the side now after them, else what they did lately */
  const hunted = f => career(f, f.target, c => c.tfac === f.fac) || career(f, f.target, c => f.y - c.y <= 5);
  /* they want back what was taken from them, from the side that took it and has it still */
  const lost = f => { const c = thing(f, 120, x => /^(objectTaken|objectStolen)$/.test(x.verb)); return c && c.tfac === f.fac && c.fac === f.tfac ? c : null; };
  /* they claim back what they held before, from the one it went to */
  const held = f => last(byPlace.get(f.place), f, 90, c => (/^(placeTaken|placeTurned|placeClaimed)$/.test(c.verb) && c.tfac === f.fac && c.fac === f.tfac)
    || (c.verb === 'placeSold' && c.fac === f.fac && c.tfac === f.tfac));
  const war = (f, a, b) => last(F.slice(0, f.id), f, 20, c => /^(placeTaken|siegeFailed|raid|keepTaken)$/.test(c.verb) && ((c.fac === a && c.tfac === b) || (c.fac === b && c.tfac === a)));

  for (const f of F) {
    if (f.cause == null && !f.quiet) { let c = worded(f), kind = 'because'; if (!c && AFTER[f.verb]) { c = AFTER[f.verb](f); kind = 'after'; }
      if (!c && f.life === 'leaveMarriage') { c = last(byP.get(f.actor), f, 40, x => /^(marry|matchMade)$/.test(x.verb) && [x.actor, x.target].includes(f.target)); kind = 'after'; }
      if (c && c.id < f.id) OUT.set(f.id, { cause: c.id, kind }); }
    if (f.verb === 'revealed' && typeof f.about === 'number') put(told, f.about, f.id);
    for (const id of new Set([f.actor, f.target, f.shown])) put(byP, id, f); put(byPlace, f.place, f); put(byVerb, f.verb, f); put(byThing, f.what, f);
  }
  return OUT;
}
/* store them, once the history is over: cause, and linked: 'because' | 'after' so a reader knows which kind it is */
function record(W, h) { for (const [id, l] of linksOf(W, h)) { W.facts[id].cause = l.cause; W.facts[id].linked = l.kind; } }
module.exports = { record, linksOf, called };
