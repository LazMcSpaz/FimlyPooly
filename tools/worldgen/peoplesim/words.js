// Word table: turns coded facts into plain timeline lines. One line per verb; no prose devices.
const SEASON = ['', 'spring', 'summer', 'autumn', 'winter'];

function render(W, h) {
  let IN_SUMMARY = false; /* on the front page a line stands alone, so it can't say "for it" */
  let PREV = null; /* the fact printed just before, in the year-by-year */
  const nearCause = f => { const c = W.facts[f.cause]; return !!c && !IN_SUMMARY && PREV === c.id && (f.y * 4 + f.s) - (c.y * 4 + c.s) <= 4; };

  const { P, full, age } = h;
  let CUR = null;
  const names = require('./names.js').namesOf(W, id => P(id) ? full(P(id)) : '?');
  const nm = (id, role) => { if (h.REF && P(id)) return h.REF(id); /* chains.js names people itself */
    const sn = CUR && CUR.snap && CUR.snap[role || 'actor']; if (sn) return `${sn.name} (${sn.faction.replace(/^the /, '')}${sn.leader ? ', leader' : ''})`;
    const p = P(id); return p ? `${full(p)} (${p.faction.replace(/^the /, '')})` : ({ actor: CUR && CUR.fac, target: CUR && CUR.tfac, other: CUR && CUR.ofac }[role || 'actor'] || 'someone'); };
  const rel = (a, b) => { const x = P(a), y = P(b); if (!x || !y) return null; const m = y.sex === 'F'; let r = null; if (x.parents.includes(b)) r = m ? 'mother' : 'father';
    else if (x.children.includes(b)) r = m ? 'daughter' : 'son'; else if (x.spouse === b) r = m ? 'wife' : 'husband';
    else if (x.parents.some(p => y.parents.includes(p))) r = m ? 'sister' : 'brother'; return r && x.name + "'s " + r; };
  const FN = id => (CUR && id === CUR.target && CUR.tfac) || (CUR && id === CUR.other && CUR.ofac) || (CUR && id === CUR.actor && CUR.fac) || (P(id) ? P(id).faction : 'another party');
  const short = id => h.REF && P(id) ? h.REF(id) : P(id) ? names.at(id, CUR) : '?'; /* the name they had then */
  const FA = f => (f.fac || FN(f.actor)).replace(/^t/, 'T');
  // every sentence starts with a capital, even when it opens with 'someone'
  const L = f => { let s = L0(f); if (typeof s === 'string' && f.choice && f.verb === 'claimPaid') s = s.replace(/\.$/, ', ' + f.choice + '.');
    return typeof s === 'string' && s ? s[0].toUpperCase() + s.slice(1) : s; };
  const L0 = f => {
    CUR = f; const a = nm(f.actor, 'actor'), t = nm(f.target, 'target'), at = f.place ? ` at ${f.place}` : '';
    // a person with no town yet (a newly landed people): drop the missing place rather than print 'null'
    const noPlace = s => typeof s === 'string' ? s.replace(/ (at|in|of|from|to|near) (null|undefined)\b/g, '') : s;
    if (h.EXTRA && h.EXTRA[f.verb]) return noPlace(h.EXTRA[f.verb](f, { a, t, at, FN, short, nm, FA, rel, P, facts: W.facts }));
    switch (f.verb) {
      case 'seat': if (f.how === 'rotating') return null;
        return `${a} took the leading seat of ${f.faction} (${f.how === 'council' ? 'eldest house head' : f.how === 'rotating' ? 'speaker for the year' : f.how === 'sole' ? 'chosen by custom' : f.how}).`;
      case 'arrive': return `${f.faction.replace(/^t/, 'T')} landed${at}: about ${f.count} Qotiro with no land of their own, led by ${a}.`;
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
      case 'arbiter': { const aw = f.award ? (f.award.amount ? f.award.what + ' of ' + (+f.award.amount).toLocaleString('en-US') + ' coin' : f.award.what) : 'payment of 30';
        return `The arbiter ${short(f.actor)} heard ${f.tfac} against ${f.ofac}${f.matter ? (f.matterClause ? ' over what happened in ' + f.matter.replace(/^(\d+): /,
        '$1, when ') + ',' : ' over ' + f.matter.replace(/^\d+: /,
        '')) : ''} and ruled that ${f.ofac} ${f.ruling === 'guilty' ? 'was at fault' + (f.basis ? ', since ' + f.basis : '') : f.justified ? 'was not at fault, since it answered ' + f.justified.replace(/^\d+: /, '') : 'was not at fault' + (f.basis ? ', since ' + f.basis : '')}${f.ruling === 'guilty' ? (f.accepted ? `; ${f.ofac} accepted and owed ${aw}${f.choice ? ', ' + f.choice : ''}` : `; ${f.ofac} would not accept it${f.choice ? ': ' + f.choice : ''}`) : ''}.`; }
      case 'withhold': return `${FA(f)} ${/s$/.test(f.fac) ? f.what.replace(' its ', ' their ') : f.what} ${f.tfac}.`;
      case 'goodsRefused': return `${FA(f)} needed ${f.what} and ${f.tfac} would not sell it to them.`;
      case 'goodsShort': return `${FA(f)} were short of ${f.what} and could find none to buy.`;
      case 'goodsBought': return `${FA(f)} bought ${f.what} from ${f.tfac} for ${Number(f.amount).toLocaleString()} coin.`;
      case 'wallsDecayed': return `The walls of ${f.place} fell into disrepair: there was no timber to mend them.`;
      case 'blight': return f.what === 'stoneapple' ? `A blight struck the Stoneapple orchards in the ${f.region} of the island; around ${f.place} the fruit rotted on the branch.` : `A blight struck the ${f.what[0].toUpperCase() + f.what.slice(1)} in the ${f.region} of the island; the fields around ${f.place} were black by midsummer.`;
      case 'orchardsBurned': return `The orchards of ${f.place} were cut and burned when it changed hands; it will be years before they bear again.`;
      case 'hoardLeft': return f.how === 'siege' ? `As ${f.place} fell, ${short(f.about)} buried coin somewhere in the town and told no one where.` : f.how === 'outlaw' ? `${short(f.about)} died with a fortune hidden somewhere near ${f.place}; nobody they trusted lived to dig it up.` : f.how === 'miser' ? `${short(f.about)} died, and the coin everyone knew they had was nowhere in the house at ${f.place}.` : `What was left of the treasury of ${f.fac} was buried near ${f.place} before the end.`;
      case 'hoardFound': return `${FA(f)} dug up a hoard near ${f.place}: ${Number(f.amount).toLocaleString()} coin, hidden there in ${f.since}${/^p\d/.test(f.owner || '')
        && f.how !== 'treasury' ? ' by ' + short(f.owner) : f.how === 'outlaw' ? ' by an outlaw' : f.how === 'miser' ? ' by a miser' : f.how === 'treasury' ? ' when a house fell' : ''}.`;
      case 'swordsHired': return `${FA(f)} hired ${f.count} swords for the war.`;
      case 'swordsLetGo': return `${FA(f)} let ${f.count} hired swords go now the fighting was over.`;
      case 'swordsDeserted': return `${FA(f)} could not pay their hired swords, and ${f.count} of them walked away.`;
      case 'swordsTurned': return `${short(f.actor)}, a captain of ${f.fac}, took some of the unpaid swords to the roads.`;
      case 'townSacked': return `${FA(f)} sacked ${f.place}${f.amount > 0 ? `, carrying off ${Number(f.amount).toLocaleString()} coin from the treasury of ${f.tfac}` : ''}${f.head > 50 ? ` and driving off ${f.head} head of its herds` : ''}.`;
      case 'siegeTale': { const T = f.tfac, A0 = f.fac; switch (f.how) {
        case 'stormed': return f.walls ? [`${f.place} was taken by storm: ${A0} came over the walls in the end, whatever ${T} threw down at them.`,
          `${A0} put up ladders against ${f.place} three times; the third time they held the wall.`, `${A0} broke a gate of ${f.place} with a ram and fought their way in street by street.`,
          `${f.place} was stormed at dawn, after ${A0} had battered one stretch of wall for days.`][f.v
          || 0] : [`${f.place} had no walls to speak of, and ${A0} fought their way in through the lanes.`,
          `${A0} drove ${T}'s fighters back through the fields and into ${f.place}, and took it house by house.`,
          `${T} met ${A0} in the open before ${f.place} and were beaten, and the town was taken.`,
          `${A0} came into unwalled ${f.place} from three sides at once, and ${T} could not hold it.`][f.v || 0];
        case 'starved': return `${f.place} fell to hunger: ${T}'s granaries were empty, and the town opened its gates rather than starve.`;
        case 'betrayed': return `${f.place} fell by treachery: ${a} opened a gate to ${A0} in the night, and went over to them.`;
        case 'terms': return `${f.place} gave up on terms: ${T} let the town go to ${A0} rather than see it sacked.`;
        case 'walls': return `${f.place}'s walls held, and ${A0} gave up the siege.`;
        case 'outnumbered': return `${A0} came against ${f.place} with too few, and ${T} beat them off.`;
        case 'hungry': return `${A0} ran short of food outside ${f.place} and had to give up the siege.`;
        case 'sally': return f.actor ? `${a} led a sally out of ${f.place} that burned ${A0}'s siege works, and the siege was broken.` : `The people of ${f.place} sallied out and burned ${A0}'s siege works, and the siege was broken.`;
        case 'relief': return `${f.ofac} marched to lift the siege of ${f.place}, and ${A0} drew off rather than fight them both.`;
        case 'sickness': return `Sickness went through ${A0}'s camp outside ${f.place}, and they broke off the siege.`;
        case 'winter': return `Winter broke ${A0}'s siege of ${f.place}: they could not keep the camp fed and went home.`; } return null; }
      case 'diedInSiege': return f.side === 'hunger'
        || f.side === 'sickness' ? `${a} died at ${f.place}, ${f.side === 'hunger' ? 'of hunger, before the gates were opened' : 'of the sickness in the camp'}.` : `${a} fell at ${f.place}, ${f.side === 'hunger' ? 'of hunger, before the gates were opened' : f.side === 'sickness' ? 'of the sickness in the camp' : f.side === 'wall' ? (f.walls === 0 ? 'defending the town' : 'on the walls') : 'in the assault'}.`;
      case 'takenAtSiege': return `${a} was taken when ${f.place} fell, and carried off by ${f.tfac} to be held for ransom.`;
      case 'fieldNamed': return f.battle ? `The dead of the battle near ${f.place} were buried where they fell, a place people came to call ${f.field}.` : `The dead of ${f.place} were laid in the ground outside the town, a place people came to call ${f.field} (about ${f.dead} dead).`;
      case 'fieldFinds': if (f.n === 2) return `Diggers at ${f.field}, outside ${f.place}, broke into a pit of the dead of ${f.since}, ${f.what === 'bones' ? 'laid in rows' : 'still in their rusted mail'}.`; if (f.n === 3) return `Children at ${f.place} found ${f.what === 'bones' ? 'a skull' : 'a sword hilt'} at ${f.field}, the field of ${f.since}, and the old people told them who had died there.`; return `Ploughs at ${f.field}, outside ${f.place}, turned up ${f.what === 'bones' ? 'bones' : 'rusted iron and broken blades'} from the fighting of ${f.since}.`;
      case 'fieldHaunted': return `People at ${f.place} began to say that ${f.field}, where the dead of ${f.since} lie, is haunted, and no one will cross it after dark.`;
      case 'warWeary': return `${FA(f)}, worn down by ${f.years > 1 ? f.years + ' years of' : 'a year of'} war and the loss of ${f.dead} people, sued ${f.tfac} for peace.`;
      case 'fieldsCleared': return `${FA(f)} cleared new fields around ${f.place}.`;
      case 'boundaryQuarrel': return `${FA(f)} and ${f.tfac} quarrelled over the fields between ${f.place} and ${f.other}.`;
      case 'mineCollapse': return `A deep gallery collapsed in the workings at ${f.place}; ${f.dead} diggers were buried.`;
      case 'veinFound': return `Prospectors found a new vein in the hills above ${f.place}.`;
      case 'veinFailing': return `The vein at ${f.place} was nearly worked out; the diggers had to go deeper for less.`;
      case 'wildHungry': return `The wild grazers were thin in the ${f.region} of the island that year, and hungry predators came down out of the wild ground on the herds around ${f.place}.`;
      case 'wildGlut': return `A year of plenty in the wild ground of the ${f.region}: Brushleapers in every field edge, and the predators fat and many.`;
      case 'beastReturned': return `${f.beast[0].toUpperCase() + f.beast.slice(1)} was seen again near ${f.place}, in the hills where ${f.by} had driven one off in ${f.y0}.`;
      case 'shipCame': return `A ship from over the sea put in at ${f.place} with ${f.what} to sell, and went away with tuft-wool in its hold.`;
      case 'craftFamed': return `The ${({ smith: 'smiths', boatwright: 'boatwrights', mason: 'masons', weaver: 'weavers' })[f.craft]} of ${f.place} were known across the island now.`;
      case 'mastersLured': return `${FA(f)} lured ${f.n} master ${({ smith: 'smiths', boatwright: 'boatwrights', mason: 'masons',
        weaver: 'weavers' })[f.craft]} away from ${f.place} to ${f.to}, and ${f.tfac} did not forgive it.`;
      case 'peoplesUneasy': return `The ${f.people} of ${f.place} grumbled at being ruled by ${f.fac}, who were not their own.`;
      case 'townMixed': return `${f.place} had become a town of ${f.peoples.join(' and ')} together, with their own streets and their own shrines.`;
      case 'matchMade': return `${short(f.actor)} and ${short(f.target)} were married, joining ${f.fac} and ${f.tfac}${f.gift > 0 ? `; ${Number(f.gift).toLocaleString()} coin went with the match` : ''}.`;
      case 'taxFlight': return `In a bad year ${f.fac} still taxed hard, and ${f.n} people left their fields for the lands of ${f.tfac}.`;
      case 'lawCopied': return `${short(f.actor)} of ${f.fac} made the law of ${f.tfac} their own: ${f.law}.`;
      case 'lawLapsed': return `Nobody in the lands of ${f.fac} kept the law any more, and nobody made them: ${f.law}.`;
      case 'schoolClosed': return `The school at ${f.place} closed after the town was lost; its teachers scattered across the island.`;
      case 'shrineFed': return `In the famine the shrine of ${f.faith} at ${f.place} fed the hungry from its stores, and won many to it.`;
      case 'sectFaded': return `The teaching that began at ${f.place} faded; few now remembered ${short(f.founder)}'s words.`;
      case 'sectSplit': return `At ${f.place} ${f.sect} broke from ${f.faith}, and kept their own rites from then on.`;
      case 'strainSign': return `Strange things at ${f.place}, where too much had been worked: ${f.sign}.`;
      case 'siegecraftLearned': return `${FA(f)} had taken enough towns to know how it was done: siege towers, mining under walls, starving a gate.`;
      case 'craftSpread': return `${f.craft === 'smith' ? 'A smith' : f.craft === 'boatwright' ? 'A boatwright' : 'A mason'} from ${f.from} settled at ${f.place} and took on apprentices.`;
      case 'landmarkDecayed': return `${f.what[0].toUpperCase() + f.what.slice(1)} at ${f.place} fell into disrepair; nobody had the coin to keep it.`;
      case 'landmarkFell': return `${f.what[0].toUpperCase() + f.what.slice(1)} at ${f.place} was left to fall.`;
      case 'landmarkMended': return `${FA(f)} paid to mend ${f.what} at ${f.place}.`;
      case 'songTravelled': return `The song about ${short(f.target)} that began at ${f.from} was being sung as far as ${f.place} now.`;
      case 'oldWrongTakenUp': return `${short(f.actor)} came of age having grown up on the story of what ${f.tfac} did to their grandparent ${short(f.other)} in ${f.since}, and took the grudge up again.`;
      case 'murrain': return `A murrain ran through the herds in the ${f.region
        || 'island'}, worst around ${f.place}; ${f.count >= 1000 ? 'thousands' : f.count >= 200 ? 'hundreds' : 'many'} of beasts died.`;
      case 'herdsEaten': return `${FA(f)} slaughtered their herds to get through the famine.`;
      case 'badHarvest': return f.region && f.region !== 'island' ? `There was a poor harvest in the ${f.region} of the island, worst around ${f.place}.`
        : `There was a poor harvest across the island.`;
      case 'famine': return f.ended && (f.lasted || 0) < 1 && (f.dead
        || 0) < 400 ? `There was a hungry season among ${f.fac}: the stores ran out before the harvest.`
        : `There was famine among ${f.fac}: the stores ran out.`;
      case 'famineEnd': return `The famine among ${f.fac} ended${(f.lasted || 0) >= 2 ? ' after ' + f.lasted + ' years' : ''}; about ${(+f.amount).toLocaleString('en-US')} people had died or left.`;
      case 'guardsDismissed': return `${f.tfac.replace(/^t/, 'T')} let the ${f.fac.replace(/^the /, '')} guards go.`;
      case 'guardsHired': return `${f.tfac.replace(/^t/, 'T')} hired warriors of ${f.fac} to guard their fields.`;
      case 'tradeGrain': return `${FA(f)} bought grain from ${f.tfac || FN(f.target)} for ${(+f.amount || 0).toLocaleString('en-US')} coin.`;
      case 'helpGiven': return `${a} sent grain to ${FN(f.target)} in a hungry season.`;
      case 'helpRefused': return `${a.charAt(0).toUpperCase() + a.slice(1)} refused grain to ${FN(f.target)}.`;
      case 'raid': return `${FA(f)} raided the stores${at} (held by ${f.tfac}).`;
      case 'raidFail': return `${FA(f)} raided${at} (held by ${f.tfac}) and was driven off.`;
      case 'landGranted': return `${a} gave the town of ${f.place} to ${FN(f.target)}; the folk who had lived there moved in with their kin in the other towns.`;
      case 'landRefused': return `${a} refused to grant land to ${FN(f.target)}.`;
      case 'settled': return `${FA(f)} claimed the empty land${at} as their own.`;
      case 'placeTaken': return f.retakeY == null && f.fac
        && f.fac.endsWith(' of ' + f.place) ? `${FA(f)} won back ${f.place}, the town they were named for, from ${FN(f.target)} by force (about ${f.dead} dead).` : f.retakeY != null ? `${FA(f)} won back ${f.place}, ${f.retakeY === f.y ? 'lost to them earlier that year' : 'theirs until ' + f.retakeY}, from ${FN(f.target)} by force (about ${f.dead} dead).` : `${FA(f)} took ${f.place} from ${FN(f.target)} by force (about ${f.dead} dead).`;
      case 'siegeFailed': return f.retakeY != null ? `${FA(f)} tried to win back ${f.place}, theirs until ${f.retakeY}, from ${FN(f.target)}, and failed (about ${f.dead} dead).` : f.fac
        && f.fac.endsWith(' of ' + f.place) ? `${FA(f)} tried to win back ${f.place}, the town they were named for, from ${FN(f.target)}, and failed (about ${f.dead} dead).` : `${FA(f)} attacked ${f.place} and failed (about ${f.dead} dead).`;
      case 'placeSold': return `${FN(f.actor).replace(/^t/, 'T')} sold ${f.place} to ${FN(f.target)} for ${(+f.amount).toLocaleString('en-US')} coin.`;
      case 'placeNotSold': return null;
      case 'peaceMade': return `${FA(f)} and ${f.tfac || FN(f.target)} made peace.`;
      case 'peaceRefused': return `${FA(f)} offered peace to ${f.tfac || FN(f.target)}; ${f.tfac || FN(f.target)} refused.`;
      case 'peaceArbiter': return `The arbiter ${short(f.actor)} brought ${FN(f.target)} and ${FN(f.other)} to terms.`;
      case 'arbiterSpurned': return `${FN(f.other).replace(/^t/, 'T')} refused to come before the arbiter ${short(f.actor)}.`;
      case 'matchRefused': return null;
      case 'marry': return f.size >= 3 || (f.why && f.why.length) ? `${a} married ${t}${f.why && f.why[0] ? (/^a /.test(f.why[0]) ? ', ' : ' ') + f.why[0] : ''}.` : null;
      case 'elope': return `${a} ran off with ${t} against her family's wishes.`.replace('her family', P(f.target).sex === 'F' ? 'her family' : 'his family');
      case 'feast': return null;
      case 'shrine': return `${a} built a shrine to ${f.faith}${at}.`;
      case 'urgeSeat': return null;
      case 'usurp': return `${a}${f.men ? `, with about ${f.men} armed retainers,` : ''} cut down ${t}${at} and seized the leading seat.`;
      case 'usurpFail': return `${a} tried to seize the seat from ${t} and failed.`;
      case 'blameSpread': return null;
      case 'truthFound': return null;
      case 'revealed': { const o = h.W_facts[f.about]; const k = o.snap.actor, v = o.snap.target; const r = rel(f.actor, o.target);
        return `${a} revealed who really killed ${v ? v.name : 'the victim'}${r ? ' (' + r + ')' : ''} in ${o.y}: ${k ? k.name + ' (' + k.faction.replace(/^the /,
        '') + ')' : 'unknown'}${o.snap.shown && k && o.snap.shown.name !== k.name ? ', not ' + o.snap.shown.name + ' as people had believed' : ''}.`; }
      case 'hushPaid': case 'hushThreat': return null;
      case 'claimPaid': if (nearCause(f)) return (f.kind === 'insult' ? `${a} gave ${f.tfac} a public apology for it.` : f.kind === 'land' ? `${f.fac.replace(/^t/,
        'T')} gave ${f.what.replace('the return of ', '')} back to ${f.tfac}.` : `${f.fac.replace(/^t/,
        'T')} paid ${f.tfac} ${f.what} of ${(+f.amount).toLocaleString('en-US')} coin${f.what === 'repayment' ? ' (what was taken and half as much again)' : ''} for it.`);
        return (f.kind === 'insult' ? `${a} gave ${f.tfac} a public apology` : f.kind === 'land' ? `${f.fac.replace(/^t/, 'T')} gave ${f.what.replace('the return of ',
        '')} back to ${f.tfac}` : `${f.fac.replace(/^t/,
        'T')} paid ${f.tfac} ${f.what} of ${(+f.amount).toLocaleString('en-US')} coin${f.what === 'repayment' ? ' (what was taken and half as much again)' : ''}`) + ` for ${f.for.replace(/^(\d+): (.*)$/, (m, y, t) => /\b(laughed|took|moved|refused|raided|stole|drove|burned|broke|killed|cut|seized|gave|insulted|mocked|cheated|swore|denied|claimed|kept|turned|left|married|shamed|struck|attacked|failed|lost|won|walked|sold|bought|hid|fled|fished|grazed|built|closed|tried|was|were|had|ended|began|went|came|died|fell|rose|caught|found|lay)\b/.test(t) ? `the time in ${y} when ${t}` : `${t} in ${y}`)}.`;
      case 'claimRefused': return `${f.tfac.replace(/^t/,
        'T')} demanded ${f.what}${f.amount ? ' of ' + (+f.amount).toLocaleString('en-US') + ' coin' : ''} from ${f.fac} for ${nearCause(f) ? 'it' : f.for.replace(/^(\d+): (.*)$/, (m, y,
        t) => /\b(laughed|took|moved|refused|raided|stole|drove|burned|broke|killed|cut|seized|gave|insulted|mocked|cheated|swore|denied|claimed|kept|turned|left|married|shamed|struck|attacked|failed|lost|won|walked|sold|bought|hid|fled|fished|grazed|built|closed|tried|was|were|had|ended|began|went|came|died|fell|rose|caught|found|lay)\b/.test(t) ? `the time in ${y} when ${t}` : `${t} in ${y}`)}; ${f.fac} refused${f.answered ? (f.ansClause ? ', saying it had only answered ' + f.answered.replace(/^(\d+): /, 'what happened in $1, when ') : ', saying it had only answered ' + f.answered.replace(/^\d+: /, '')) : ''}.`;
      case 'claimDenied': return `${f.tfac.replace(/^t/,
        'T')} demanded ${f.what}${f.amount ? ' of ' + (+f.amount).toLocaleString('en-US') + ' coin' : ''} from ${f.fac} for ${nearCause(f) ? 'it' : f.for.replace(/^(\d+): (.*)$/, (m, y,
        t) => /\b(laughed|took|moved|refused|raided|stole|drove|burned|broke|killed|cut|seized|gave|insulted|mocked|cheated|swore|denied|claimed|kept|turned|left|married|shamed|struck|attacked|failed|lost|won|walked|sold|bought|hid|fled|fished|grazed|built|closed|tried|was|were|had|ended|began|went|came|died|fell|rose|caught|found|lay)\b/.test(t) ? `the time in ${y} when ${t}` : `${t} in ${y}`)}; ${f.fac} denied having done it.`;
      case 'rulingIgnored': return `${f.fac.replace(/^t/, 'T')} defied the arbiter's ruling.`;
      case 'shamed': return `${f.fac.replace(/^t/, 'T')} shamed ${t} in public${at}.`;
      case 'forgiven': { const LG = [`let it go, and asked nothing of ${f.tfac}`, `did not press ${f.tfac} for it`, `let the matter drop with ${f.tfac}`][f.id % 3];
        if (nearCause(f)) return `${f.fac.replace(/^t/, 'T')} ${LG}.`; const w = f.what.replace(/^\d+: /, '');
        const LG2 = [`and asked nothing of ${f.tfac}`, `and did not press ${f.tfac} for it`, `and let the matter drop`][f.id % 3];
        return !f.clause ? `${f.fac.replace(/^t/, 'T')} let ${w} go, ${LG2}.` : `${f.fac.replace(/^t/, 'T')} let it go when ${w}, ${LG2}.`; }
      case 'incident': return `At ${f.place}, ${f.text}.`;
      case 'gone': return `${f.fac.replace(/^t/, 'T')} came to an end: no one was left.`;
      default: return null;
    }
  };
  h.W_facts = W.facts;
  const lines = [];
  // layer 2: a council's share becomes who carried it and who wanted something else
  const WANT = { peace: t => 'peace' + (t ? ' with ' + t : ''), wait: () => 'to wait', food: () => 'the stores seen to first', answer: () => 'to answer an older wrong first',
    takePlace: t => 'to take ' + t + ' instead', beast: () => 'to deal with the beast first', home: () => 'to find land first' };
  const voiced = (x, v) => {
    if (typeof x !== 'string') return x; v = v || {};
    if (/overruled/.test(x)) return v.pro ? 'the advisors, led by ' + v.pro + ', overruled the leader' : x;
    const m = x.match(/(\d+)% (?:of the (council|gathering) agreed|support)/); if (!m) return x;
    const body = m[2] || (/gathering/.test(x) ? 'gathering' : 'council'); const sh = +m[1] / 100;
    const how = /anger/.test(x) ? 'anger carried a divided ' + body : sh >= .8 ? 'nearly the whole ' + body + ' agreed' : sh >= .6 ? 'most of the ' + body + ' agreed' : 'a narrow majority of the ' + body + ' agreed';
    const con = v.con && v.want && WANT[v.want] ? '; ' + v.con + ' wanted ' + WANT[v.want](v.wantT) : '';
    return (v.pro ? v.pro + ' spoke for it and ' : '') + how + con;
  };
  if (h.lineOnly) return { line: (f, prev) => { PREV = prev == null ? null : prev; try { return L(f); } catch (e) { return null; } } }; /* the game asks for one fact at a time */
  const VSHOWN = new Set();
  let year = null;
  const md = [`# Generated history, seed ${h.SEED}, years ${h.START}–${h.END}`, '',
    'Plain lines from the coded log. **Public story** is what people believed; *[truth: …]* marks where the log knows better. *Why* lists the top reasons the sim recorded.', ''];
  if (h.PREHISTORY) md.push(...h.PREHISTORY);
  if (h.SUMMARY) { IN_SUMMARY = true; md.push(...h.SUMMARY(W, h, L)); IN_SUMMARY = false; }
  const TW = { tenders: 'lend Stone Tenders to', boats: 'run the morning boats to', exchange: 'keep exchange houses open to', trade: 'trade with', guards: 'guard the fields of' };
  md.push('**Standing ties in ' + h.START + '** (what one side gives another; these are what can later be cut):');
  const sing = { 'lend': 'lends', 'run': 'runs', 'keep': 'keeps', 'trade': 'trades', 'guard': 'guards' };
  for (const t of W.ties.filter(t => t.since === h.START)) { const v = TW[t.kind] || t.kind;
    md.push(`- ${t.from.replace(/^t/, 'T')} ${/^the [\w-]*(s|Folk|Kin)\b/.test(t.from) ? v : v.replace(/^\w+/, w => sing[w] || w)} ${t.to}.`); }
  md.push('');
  const SEEN = new Set(); let SEENY = null; const LASTSAID = {};
  for (const f of W.facts) {
    if (f.quiet) continue; /* routine repeats (the same grain deal within ten years) stay in the log, not the timeline */
    let s = L(f); if (!s) continue;
    if (f.y !== year) { year = f.y; md.push(`\n**${year}**`); PREV = null; s = L(f); } /* after a year heading, say it in full */
    f.say = s; /* the plain sentence, kept in the log for the story builder */
    { const k = s.replace(/^Again, /, ''); if ((f.size || 0) < 5 && LASTSAID[k] != null && f.y - LASTSAID[k] <= ((f.size || 0) <= 3 ? 30 : 10)) continue;
      if (LASTSAID[k] != null && /^The /.test(s)) s = `Once more, as in ${LASTSAID[k]}, t` + s.slice(1); LASTSAID[k] = f.y;
      } /* the same everyday sentence within ten years says nothing new (the log keeps it) */
    if (f.y !== SEENY) { SEENY = f.y; SEEN.clear(); } if (SEEN.has(s)) { s = 'Again, ' + s.replace(/^The /, 'the '); } else SEEN.add(s);
    let extra = '';
    if (f.verb === 'killHidden') { const blamed = f.snap.shown && f.snap.actor && f.snap.shown.name !== f.snap.actor.name;
      extra = blamed ? ` Blamed on ${nm(f.shown, 'shown')}.` : ' No one was blamed.';
      extra += ` *[truth: ${nm(f.actor, 'actor')}${f.helpers && f.helpers.length
      && f.snap.helper ? ', through a hired hand, ' + f.snap.helper.name + ' (' + f.snap.helper.faction.replace(/^the /,
      '') + ')' : ''}${f.revealed ? '; later revealed' : '; who did it is known to ' + f.truthKnowers.size}]*`; }
    if (f.r2 && !/warned|on guard|saying/.test(s) && !((f.verb === 'siegeFailed' || f.verb === 'placeTaken') && W.facts.slice(f.id + 1,
      f.id + 12).some(x => x.verb === 'risen' && !x.quiet && x.place === f.place))) { const rt = f.r2.text; s = s.replace(/\.$/, '') + ': ' + rt + '.'; }
    if (f.why && f.why.length && !['marry', 'elope', 'risen'].includes(f.verb)) { const ws = [].concat(f.why).map(x => voiced(x,
      f.voice && !VSHOWN.has(f.voice) && f.vis !== 'hidden' ? f.voice : null)).map(x => f.vis === 'hidden' ? String(x).replace(/;?[^;]*\b(council|spoke for it|agreed)\b[^;]*/g,
      '') : x).filter(Boolean); if (ws.length) extra += ` *Why: ${ws.join('; ')}.*`; }
    if (f.again && /^At /.test(s)) s = 'Again at ' + s.slice(3);
    if (f.voice) VSHOWN.add(f.voice); /* name the speakers once per decision */
    const out = `- ${SEASON[f.s]}: ${s}${extra}`; if (out === md[md.length - 1]) continue; /* the same thing twice in one season reads as one */
    md.push(out); lines.push(s); PREV = f.id;
  }
  PREV = null;
  // story threads: chains of acts where each was done because of the one before (from the log's cause links)
  md.push('', '## Story threads (chains of cause and answer)', '');
  const shown = new Set(W.facts.filter(f => L(f)).map(f => f.id));
  const kids = {}; for (const f of W.facts) if (f.cause != null && shown.has(f.id)) (kids[f.cause] = kids[f.cause] || []).push(f.id);
  const depth = id => 1 + Math.max(0, ...(kids[id] || []).map(depth));
  const verbsIn = id => [W.facts[id].verb, ...(kids[id] || []).flatMap(verbsIn)];
  const variety = id => new Set(verbsIn(id)).size * 2 + depth(id);
  const roots = W.facts.filter(f => shown.has(f.id) && (f.cause == null || !shown.has(f.cause)) && kids[f.id]).sort((a, b) => variety(b.id) - variety(a.id)).slice(0, 5);
  for (const r of roots) { const out = []; const walk = (id, d) => { const f = W.facts[id]; out.push('  '.repeat(d) + `- ${f.y}: ${L(f)}`);
    for (const k of (kids[id] || []).slice(0, 4)) walk(k, d + 1); }; walk(r.id, 0); md.push(...out.slice(0, 14), ''); }
  // hidden truths still standing
  md.push('', '## Secrets in ' + h.END, '');
  for (const f of W.facts.filter(f => f.vis === 'hidden' && !f.revealed && (f.verb === 'killHidden'))) { CUR = f;
    md.push(`- ${f.y}: ${f.snap.target ? f.snap.target.name : short(f.target)} was killed by ${nm(f.actor, 'actor')}. ${f.shown && f.shown !== f.actor ? 'The public blames ' + nm(f.shown,
    'shown') + '. ' : 'No one was blamed. '}${(() => { const liv = [...f.truthKnowers].filter(id => P(id) && !P(id).died); const an = P(f.actor) ? full(P(f.actor)) : '';
    const others = [...new Map(liv.filter(id => id !== f.actor && (!P(id) || full(P(id)) !== an)).map(id => [full(P(id)), id])).values()]; const kd = !P(f.actor) || P(f.actor).died;
    return others.length ? `Besides ${kd ? 'the dead killer' : 'the killer'}, ${others.length === 1 ? 'one person alive knows' : others.length + ' people alive know'}: ${others.map(id => full(P(id)) + ' (' + P(id).faction.replace(/^the /, '') + ')').join(', ')}.` : kd ? 'The killer is dead, and no one living knows.' : 'Only the killer knows.'; })()}`); }
  for (const f of W.facts.filter(f => f.vis === 'hidden' && f.revealed && f.verb === 'killHidden' && f.helpers && f.helpers.length
    && f.snap.helper)) md.push(`- ${f.y}: when the killing of ${f.snap.target ? f.snap.target.name : short(f.target)} came out, no one learned that the hired hand was ${f.snap.helper.name}.`);
  // standing grudges between factions
  md.push('', '## Factions in ' + h.END, '', '*(The Roduro live to about 150, the Horaro to about 100, the Ṭaḍoro to about 90, the Qotiro to about 60.)*', '');
  for (const f of Object.values(W.factions)) { const lead = P(f.leader);
    md.push(`- **${f.name}** (${f.people === 'Tadoro' ? 'Ṭaḍoro' : f.people}, ${f.gov}): holds ${f.places.join(', ')
    || 'no land'}; about ${Math.round(f.size).toLocaleString('en-US')} people; coin ${Math.round(f.coin).toLocaleString('en-US')}; led by ${lead
    && !lead.died ? full(lead) + ', aged ' + age(lead) : 'no one (no notable family left)'}${f.gone ? '; ended' : ''}.`); }
  CUR = null; /* the grudge list names people by id, not by the last fact's snapshot */
  md.push('', '## Strongest grudges in ' + h.END, '');
  const gr = Object.entries(W.links).filter(([k, l]) => l.griev >= 3).map(([k, l]) => { const [x, y] = k.split('|'); const ok = s => (P(s) ? !P(s).died : !!W.factions[s]);
    return ok(x) && ok(y) ? { x, y, g: l.griev } : null; }).filter(Boolean).sort((a, b) => b.g - a.g).slice(0, 12);
  const PEACE = new Set(['peaceMade', 'alliance', 'feudEnded', 'peaceArbiter', 'tradePact', 'forgiven']);
  const madePeace = (x, y) => { let yr = null; for (const f of W.facts) if (PEACE.has(f.verb) && ((f.fac === x && f.tfac === y) || (f.fac === y && f.tfac === x))) yr = f.y; return yr; };
  for (const g of gr) { const py = !P(g.x) && !P(g.y) ? madePeace(g.x, g.y) : null;
    md.push(`- ${P(g.x) ? nm(g.x) : g.x} against ${P(g.y) ? nm(g.y) : g.y}: ${py ? (g.g >= 7 ? 'still bitter underneath, though they made peace in ' + py : 'an old grudge, set aside by the peace of ' + py) : g.g >= 9 ? 'blood-deep, past talking' : g.g >= 7 ? 'bitter' : g.g >= 5 ? 'hot' : 'a standing grudge'}`); }
  const ZN = (W.zone && W.zone.zone) || 'the wild country';
  const roundBig = v => { const p = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; }; /* large sums to two figures: 994,572 reads as 990,000 */
  const tidy = t => t.replace(/\babout (\d{4,})\b/g, (m0, d) => 'about ' + (+d).toLocaleString('en-US')).replace(/\babout (\d{1,3}(?:,\d{3})+)\b/g, (m0,
    d) => 'about ' + roundBig(+d.replace(/,/g, '')).toLocaleString('en-US')).replace(/\b\d{1,3}(?:,\d{3})+\b/g, m0 => { const v = +m0.replace(/,/g, '');
    return v >= 10000 ? roundBig(v).toLocaleString('en-US') : m0;
    }).replace(/\binside the zone\b/g, 'inside ' + ZN).replace(/\bout of the zone\b/g, 'out of ' + ZN).replace(/\bthe zone\b/g, ZN).replace(/\. the Overgrowth/g,
    '. The Overgrowth').replace(/ \(\d+ of 10\)/g, '').replace(/; influence [\d.]+/g, ', and the standing to try it').replace(/\binside the zone\b/g,
    'inside the wild country').replace(/\bout of the zone\b/g, 'out of the wild country').replace(/\ba slow settling of ([A-Z][\w'-]+)/g, 'settlers moving into $1 a few families at a time');
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const agree = t => { for (const fn of Object.keys(W.factions)) { const nm0 = fn.replace(/^the /, ''); const F = '([Tt]he ' + esc(nm0) + ')';
    const head = nm0.split(' of ')[0], pl = /(s|Folk|Kin)$/.test(head);
      if (pl) { const V = { lends: 'lend', sends: 'send', says: 'say', holds: 'hold', keeps: 'keep', has: 'have', was: 'were', is: 'are', does: 'do', owes: 'owe', wants: 'want',
        calls: 'call', claims: 'claim', takes: 'take', gives: 'give', pays: 'pay', refuses: 'refuse', agrees: 'agree' };
        t = t.replace(new RegExp(F + ' (lends|sends|says|holds|keeps|has|was|does|owes|wants|calls|claims|takes|gives|pays|refuses|agrees)\\b', 'g'), (m, a1,
          v) => a1 + ' ' + V[v]).replace(new RegExp('(: |^- )' + F + '([^.;:*()]{0,90}?) and was\\b', 'gm'),
          '$1$2$3 and were').replace(new RegExp('(: |^- )' + F + '([^.;:*()]{0,60}?)\\bwas at fault', 'gm'), '$1$2$3were at fault').replace(new RegExp(F + ' (\\w+) its\\b', 'g'), '$1 $2 their'); }
      else t = t.replace(new RegExp(F + ' were\\b', 'g'), '$1 was').replace(new RegExp(F + ' (call|say|hold|keep|claim|want|owe) their own\\b', 'g'),
        '$1 $2s its own').replace(new RegExp(F + ' (\\w+) their own\\b', 'g'), '$1 $2 its own'); }
    return t; };
  return { md: agree(tidy(md.join('\n'))), lines: lines.length };
}
module.exports = { render };
