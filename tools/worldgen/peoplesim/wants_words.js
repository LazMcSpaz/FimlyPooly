/* wants_words.js: the sentences for wants (goals_wants.js, wants_data.js). One sentence or two per fact, saying why this way was tried:
   what had just failed (f.after) or what they had no means for (f.lack). Says only what the fact holds, plus how it felt. Used by words_more.js. */
const { TRADE } = require('./wants_data.js');
const CAP = s => s[0].toUpperCase() + s.slice(1), an = w => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;
const list = a => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0] || '');
const num = n => Number(n).toLocaleString('en-US');

/* which wording: counted through, so that the same one doesn't come round again until the others have been used. A fact keeps the one it was first given */
const TURN = new Map(), HAS = new Map();
const turn = (f, n) => { const at = f.id + '|' + n; if (!HAS.has(at)) { const k = f.verb + (f.reason || '') + n, t = TURN.has(k) ? TURN.get(k) + 1 : f.id; TURN.set(k, t); HAS.set(at, t);
  } return HAS.get(at) % n; };
/* what a sentence needs: names as A and T, pronouns for each, the other person, the children */
function bits(f, x) {
  const a = x.P(f.actor) || {}, t = x.P(f.target) || {}, pro = p => (p.sex === 'F' ? { he: 'she', him: 'her', his: 'her', self: 'herself' } : { he: 'he', him: 'him', his: 'his', self: 'himself' });
  const kin = (p, q) => { const Q = x.P(q); if (!Q || !p) return null; const w = (k, m) => (Q.sex === 'F' ? k : m);
    return (p.parents || []).includes(q) ? w('mother', 'father') : (p.children || []).includes(q) ? w('daughter', 'son') : (p.parents || []).some(i => (Q.parents || []).includes(i))
      ? w('sister', 'brother') : null; };
  const o = f.other ? x.short(f.other) : 'someone', ids = f.kids || [];
  return { ob: pro(x.P(f.other) || {}), chain: /^\u0001/.test(x.short(f.actor)), s: id => x.short(id), kinOf: (p, q) => kin(x.P(p), q), A: x.short(f.actor), T: x.short(f.target), o,
    a: pro(a), t: pro(t), wife: a.sex === 'F' ? 'wife' : 'husband', P: f.place, to: f.to, v: n => turn(f, n),
    kids: ids.length > 3 ? 'the children' : list(ids.map(i => x.short(i))), many: ids.length !== 1, crowd: ids.length > 3 ? ['four', 'five', 'six', 'seven', 'eight', 'nine'][ids.length - 4]
      || 'ten' : null, had: ids.length > 0,
    akin: f.other ? kin(a, f.other) || (a.spouse === f.other ? ((x.P(f.other) || {}).sex === 'F' ? 'wife' : 'husband') : null) : null, akinOr: 'kin', tk: kin(a, f.target) || 'parent',
      tkin: f.other ? kin(t, f.other) : null, ofkids: ids.length === 1 ? kin(a, ids[0]) : 'children' };
}
const say = fn => (f, x) => { const n = bits(f, x), t = fn(f, n, x), s = t && f.since && /^(leaveM|getCh|winB|findP)\w*(Elders|Night|Ask|Leader|Letter)/.test(f.verb)
  ? `${n.A} had moved to ${f.since} by then. ${CAP(t)}`
  : t; return s && CAP(s.replace(/\s+/g, ' ').trim()); };

/* what the last failure, or the lack of means, has to do with what they do now */
const AFTER = { Street: n => `with ${n.T} back in the house and angrier,`, Tell: n => `with ${n.T} warned and watching ${n.a.him},`, Mend: n => `talking had changed nothing, so`,
  Elders: n => `with the elders against ${n.a.him},`,
  Kin: n => `turned away by ${n.a.his} own family,`,
  Price: n => `since ${n.T} would not be paid off,`,
  Love: n => `left to manage it alone,`, Night: n => `watched more closely now,`, Ask: n => `refused to ${n.a.his} face,`,
    Leader: n => `with no help to be had from the house that sheltered ${n.T},`, Letter: n => `when no answer came,`, Wait: n => `after waiting in vain,` };
const LACK = { Elders: n => `no elder of ${n.P} would hear a case against the head of the house, so`, Kin: n => `with no family in another town to run to,`,
  Price: n => `without the coin to pay back a bride-price,` };
const lead = (f, n) => (f.after && AFTER[f.after] ? AFTER[f.after](n) + ' ' : f.lack && LACK[f.lack] ? LACK[f.lack](n) + ' ' : '');
const went = (f, n0) => went2(f, f.extra ? { ...n0, kids: 'the children' } : n0);
const went2 = (f, n) => (f.taken && f.taken.length ? ` ${CAP(n.a.he)} took ${n.kids} along.` : f.left && f.left.length ? ` ${CAP(n.kids)} stayed behind with ${n.T}.` : '') + (f.cooled
  ? ` The two houses were cooler with each other for it.` : '')
  + (f.nowGrown && f.nowGrown.length && !n.had ? ` By then ${f.nowGrown.length > 3 ? 'the children' : list(f.nowGrown.map(i => n.s(i)))} ${f.nowGrown.length > 1 ? 'were'
    : 'was'} old enough to choose, and nobody had to be fought over.` : '')
  + (f.stayed && f.way !== 'Love' ? ` ${n.A} stayed on at ${n.P}, ${['at the far end of the town', 'in two rented rooms', 'a few streets away'][n.v(3)]}.` : '');

const WHY = {
  outlaw: (f, n) => { const k = TRADE[f.kind] || 'outlaw'; return { name: n.v(2) ? `people at ${n.P} had begun to cross the street from ${n.A}, for what ${n.T} was. ${CAP(n.a.he)} wanted ` +
    `${n.a.his} own name back` : `${n.A} had not married ${an(k)}, and would not be known as one's ${n.wife}. ${CAP(n.a.he)} wanted out of the marriage`,
    children: `${n.A} did not want children brought up in ${an(k)}'s house, and made up ${n.a.his} mind to leave ${n.T}`,
    coin: [`${n.A} could not touch the coin ${n.T} brought home without thinking whose it had been, and wanted to leave`,
      `${n.A} knew some of the people ${n.T} had taken from, and had to meet them in the market. ${CAP(n.a.he)} wanted to leave`,
      `${n.A} asked ${n.T} to stop, and ${n.T} laughed. ${CAP(n.a.he)} made up ${n.a.his} mind to leave`][n.v(3)],
    door: [`${n.A} lay awake listening for soldiers at the door, and wanted to be gone before they came for ${n.T}`, `${n.A} had seen what was done to ${k === 'outlaw' ? 'outlaws'
      : k + 's'} and to those found under their roof, and wanted to be gone`][n.v(2)] }[f.mood]; },
  blood: (f, n) => `${n.A} could not go on living with the one who had gone for ${n.a.his} own ${n.akin || 'kin'} with a blade, and wanted the marriage ended`,
  table: (f, n, x) => `${n.A} was married to ${n.T}, and ${n.t.his} ${n.kinOf(f.target, f.killer) || 'kin'} ${n.s(f.killer)} had turned a blade on ${n.a.his} ${n.akin
    || 'kin'} ${n.o}. ${n.A} could not sit at that family's table any longer`,
  child: (f, n) => [`with their ${n.akin || 'child'} ${n.o} dead, ${n.A} could not bear to go on living with ${n.T}, and wanted to go`,
    `${n.A} held ${n.T} to blame for not keeping their ${n.akin || 'child'} ${n.o} safe, and no longer wanted to be married to ${n.t.him}`][n.v(2)],
  exile: (f, n) => f.plot ? `it was ${n.a.him} that ${n.T} had plotted against, and ${n.A} was still married to ${n.t.him}. ${CAP(n.a.he)} wanted to be free of the marriage` : any(n,
    [`to go on being married to ${n.T}, ${n.A} would have had to leave ${n.P} and live among ${f.dest
    || 'strangers'}. ${CAP(n.a.he)} wanted to stay, and to be free of the marriage`, `${n.T} sent word for ${n.A} to pack and follow. ${n.A} unpacked what was already packed,
      and wanted to stay at ${n.P}, married or not`, `${n.A} stood at the gate and watched ${n.T} go, and found that ${n.a.he} did not want to go after ${n.t.him}`]),
  ruin: (f, n) => any(n, [`${n.T} had never asked ${n.A} before risking what belonged to them both. ${CAP(n.a.he)} wanted to leave before the house went too`,
    `${n.A} heard of it from a neighbour, and only then from ${n.T}. ${CAP(n.a.he)} wanted to be married to somebody who would have told ${n.a.him}`,
      `${n.A} counted what was left, and it did not take long. ${CAP(n.a.he)} wanted to be done with ${n.T}`]),
  affair: (f, n, x) => `${f.because != null && x.facts[f.because].place !== n.P ? `word of it reached ${n.P}, and everyone there`
    : `everyone at ${n.P}`} knew about ${n.T} and ${n.o}, and ${n.A} did not want to be pitied in ${n.a.his} own street. ${CAP(n.a.he)} wanted the marriage over`,
  love: (f, n) => `${f.heard ? `${n.A} had loved ${n.o} before the match with ${n.T} was made` : `by then ${n.A} was married to ${n.T}, but ${n.a.he} had loved ${n.o} first`}, and had not ` +
    `stopped. ${CAP(n.a.he)} wanted to be free of it`,
};
const STAKE = {
  children: (f, n) => `. But there ${n.crowd ? `were ${n.crowd} children` : `${n.many ? 'were their children' : 'was their child'} ${n.kids}`} to think of${any(n,
    [`, and whoever left might lose ${n.many ? 'them' : 'the child'}`, `, and ${n.T} would never let ${n.many ? 'them' : 'the child'} go`,
      ''])}`, leader: (f, n) => `. But ${n.T} led the house, and few would take ${n.a.his} side`,
  nowhere: (f, n) => any(n, [`. But ${n.a.he} had no family living anywhere else, and nowhere to go`, `. All the family ${n.a.he} had lived under that one roof or near it`,
    `. There was nobody in any other town who would have known ${n.a.his} name`]),
  years: (f, n) => `, after ${f.years} years together`,
  tie: (f, n) => `. But the match had been made to bind ${f.tie} to ${f.tied}, and it would not be ${n.a.his} loss alone`, none: () => '' };

const W = {
  leaveMarriageWanted: (f, n, x) => { const s = WHY[f.reason](f, n, x); return s + STAKE[f.stake || 'none'](f, n) + '.'; },
  leaveMarriageMendOk: (f, n) => `${lead(f, n)}${n.A} had it out with ${n.T}, who ${{ child: 'wept with ' + n.a.him + ' for the first time since the burial',
    ruin: 'swore to risk nothing more without asking ' + n.a.him,
    affair: 'begged ' + n.a.his + ' pardon and gave the other up' }[f.reason]}. ${[`${CAP(n.a.he)} stayed.`, `${CAP(n.a.he)} gave it another year, and then stopped counting.`,
      `It was not what it had been, but ${n.a.he} stayed.`][n.v(3)]}`,
  leaveMarriageMendNo: (f, n) => `${lead(f, n)}${n.A} tried to have it out with ${n.T}, and got ${['only silence', 'shouted at for it', 'a promise that lasted a month'][n.v(3)]}.`,
  leaveMarriageEldersOk: (f, n) => `${lead(f, n)}${n.A} asked the elders of ${n.P} to end the marriage, and they did.${went(f, n)}`,
  leaveMarriageEldersNo: (f, n) => `${lead(f, n)}${n.A} asked the elders of ${n.P} to end the marriage. They sent ${n.a.him} home${{ children: `, for the sake of ${n.kids}`,
    reason: ': others had borne as much, they said', custom: ' to think it over' }[f.no]}.`,
  leaveMarriageKinOk: (f, n) => `${lead(f, n)}${n.A} went to ${n.a.his} ${n.akin || 'kin'} ${n.o} at ${n.to}, who took ${n.a.him} in and saw to it that the marriage was ended.${went(f, n)}`,
  leaveMarriageKinNo: (f, n) => `${lead(f, n)}${n.A} went to ${n.a.his} ${n.akin || 'kin'} ${n.o} at ${n.to}, who wanted no quarrel with ${n.T} and sent ${n.a.him} back.`,
  leaveMarriagePriceOk: (f, n) => `${lead(f, n)}${n.A} ${[`paid ${n.T} ${num(f.amount)} coin to be let go, and was.`,
    `offered ${n.T} ${num(f.amount)} coin for ${n.a.his} freedom, and ${n.T} counted it twice and took it.`, `bought ${n.a.self} out of the marriage for ${num(f.amount)} ` +
      `coin.`][n.v(3)]}${n.to ? ` ${CAP(n.a.he)} went to live at ${n.to}.` : ''}${went(f, n)}`,
  leaveMarriagePriceNo: (f, n) => `${lead(f, n)}${n.A} offered ${n.T} ${num(f.amount)} coin to be let go. ${[`${n.T} took it as an insult.`,
    `${n.T} said ${n.t.he} was not for sale, and neither was ${n.a.he}.`, `${n.T} kept the coin and would not hear of it again.`][n.v(3)]}`,
  leaveMarriageLoveOk: (f, n) => `${lead(f, n)}${n.A} went to ${n.o}, and the two of them left for ${n.to} together.${went(f, n)}`,
  leaveMarriageLoveNo: (f, n) => `${lead(f, n)}${n.A} went to ${n.o} and asked ${n.o} to come away. ${n.o} would not.`,
  leaveMarriageNightOk: (f, n) => `${lead(f, n)}${n.A} left by night and did not stop until ${n.to}${f.other && n.akin ? `, where ${n.a.his} ${n.akin} ${n.o} lived` : ''}.${went(f, n)}`,
  leaveMarriageNightNo: (f, n) => `${lead(f, n)}${n.A} left by night, and was found on the road to ${n.to} and brought back.`,
  leaveMarriageGaveUp: (f, n) => ({ children: `${n.A} stopped trying, and stayed with ${n.T} for the sake of ${n.kids}.`,
    leader: `${n.A} stopped trying. Nobody would stand against the head of a house for ${n.a.him}, and ${n.a.he} stayed.`,
    exile: `${n.A} packed up the house, and followed ${n.T} into exile after all.`,
    tried: f.tries < 2 ? `${n.A} did not ask again, and stayed with ${n.T}. They lived in the one house and hardly spoke.`
      : `${n.A} had run out of ways to leave, and stayed with ${n.T}. They lived in the one house and hardly spoke.` }[f.stays]),
  leaveMarriageWidowed: (f, n) => `${n.T} died before ${n.A} had found a way to leave.`,

  getChildrenWanted: (f, n) => f.reason === 'kept' ? `${n.T} had kept the house and ${n.kids} with it, and ${n.A} wanted ${n.many ? 'them' : 'the child'} back.` : f.reason === 'left'
    ? `${n.A} was free, and could think of nothing but ${n.kids}. ${CAP(n.a.he)} wanted ${n.many ? 'them' : 'the child'} back from ${n.T}.`
    : `${n.T} had gone with ${n.kids}, and ${n.A} wanted ${n.many ? 'them' : 'the child'} back.`,
  getChildrenAskOk: (f, n) => `${lead(f, n)}${n.A} went to ${n.to} and asked ${n.T} for ${n.kids}, and ${n.T} let ${n.a.him} take ${n.many ? 'them' : 'the child'} home.`,
  getChildrenAskNo: (f, n) => `${lead(f, n)}${n.A} went to ${n.to} to ask ${n.T} for ${n.many ? 'the children' : 'the child'}, and was not let past the door.`,
  getChildrenLeaderOk: (f, n) => `${lead(f, n)}${n.A} put the matter to ${n.o}, ${n.chain ? 'on whose side' : 'who led the house where'} ${n.T} now lived, and ${n.o} ruled for ${n.a.him}. ` +
    `${n.A} brought ${n.kids} home.`,
  getChildrenLeaderNo: (f, n) => `${lead(f, n)}${n.A} put the matter to ${n.o}, ${n.chain ? 'on whose side' : 'who led the house where'} ${n.T} now lived. ${n.o} would not part ${n.many
    ? 'the children' : 'the child'} from ${n.T}.`,
  getChildrenNightOk: (f, n) => `${lead(f, n)}${n.A} came to ${n.to}${f.moved ? ', where ' + n.T + ' had moved,' : ''} by night and carried ${n.kids} off home.`,
  getChildrenNightNo: (f, n) => `${lead(f, n)}${n.A} came to ${n.to}${f.moved ? ', where ' + n.T + ' had moved,' : ''} by night for ${n.many ? 'the children' : 'the child'}, and was driven off.`,
  getChildrenGaveUp: (f, n) => `${n.A} went home without ${n.many ? 'them' : 'the child'}, and did not ask again.`,
  getChildrenGrown: (f, n) => `${n.many ? 'the children were' : 'the child was'} of age before ${n.A} could try again, and nobody could be fetched home any more.`,

  winBackSpouseWanted: (f, n) => f.reason === 'exile' ? `${n.A} was alone in a strange town, and wanted ${n.T} to come after all.` : `${n.A} found the house too quiet, and wanted ${n.T} back.`,
  winBackSpouseAskOk: (f, n) => `${lead(f, n)}${n.A} went to ${n.to}${f.moved ? ', where ' + n.T + ' had moved,' : ''} and asked ${n.T} to come back. ${f.reason === 'outlaw'
    ? `${n.T} knew that nothing had changed there, and went back anyway.` : `After a night's thought, ${n.T} did.`}`,
  winBackSpouseAskNo: (f, n) => `${lead(f, n)}${n.A} went to ${n.to}${f.moved ? ', where ' + n.T + ' had moved,' : ''} and asked ${n.T} to come back. ${n.T} said no.`,
  winBackSpouseLetterOk: (f, n) => `${lead(f, n)}${n.A} wrote to ${n.T} at ${n.to}, and the letter did what talking had not: ${n.t.he} came.`,
  winBackSpouseLetterNo: (f, n) => `${lead(f, n)}${n.A} wrote to ${n.T} at ${n.to}, and had no answer.`,
  winBackSpouseWaitOk: (f, n) => `${n.A} left the door unbarred and waited. ${any(n,
    [`${n.T} had been a guest at someone else's table long enough, and one day came back through it.`, `${n.T} had found it no easier to be alone, and one day came back through it.`])}`,
  winBackSpouseWaitNo: (f, n) => `${n.A} waited, and ${n.T} did not come.`,
  winBackSpouseGaveUp: (f, n) => [`${n.A} let ${n.T} go.`, `${n.A} stopped asking.`][n.v(2)],
  winBackSpouseLate: (f, n) => `${n.T} died with nothing settled between them.`,
  winBackSpouseWed: (f, n) => `${n.T} married again, and ${n.A} stopped hoping.`,

  goToLoveWanted: (f, n) => (f.refused ? `nobody came after ${n.A}, and ${n.a.he} called ${n.a.self} free. ${n.T} had said no once. ${n.A} thought that it might have been the marriage that ${n.T} ` +
    `was refusing.` : `nobody came after ${n.A}, and ${n.a.he} called ${n.a.self} free to go to ${n.T}.`),
  goToLoveAskOk: (f, n) => [`${n.A} went to ${n.T} at ${n.to}, and they were married before the season was out.`, f.refused ? `${n.T} opened the door before ${n.A} had knocked, and said that ` +
    `${n.t.he} had been wrong. They were married at ${n.to}.` : `${n.T} had waited. They were married at ${n.to}.`][f.refused ? 1 : n.v(2)],
  goToLoveAskNo: (f, n) => `${n.A} went to ${n.T} at ${n.to}. Too much time had gone by, ${n.T} said, and would not have ${n.a.him}.`,
  goToLoveGaveUp: (f, n) => `${n.A} did not ask twice.`,
  goToLoveTaken: (f, n) => `${n.A} found ${n.T} married to someone else. ${CAP(n.a.he)} had left for nothing.`,
  goToLoveLate: (f, n) => `${n.T} was dead by then, and ${n.A} had left for nothing.`,

  findParentWanted: (f, n) => `${f.visits ? `${n.A} had been told that ${n.a.his} ${n.tk} ${n.T} never came. It was not so, but nobody had said it. Grown now, ${n.a.he} wanted to hear it from ` +
    `${n.T}.` : `${n.A} was grown, and had not forgotten ${n.a.his} ${n.tk}. ${CAP(n.a.he)} wanted to hear from ${n.T} why ${f.reason === 'left' ? n.t.he + ' had gone without ' + n.a.him
      : n.t.he + ' had never come'}.`}`,
  findParentGoOk: (f, n) => `${lead(f, n)}${n.A} went to ${n.to}, and ${n.T} knew ${n.a.him} at the door.${f.stays ? ` ${CAP(n.a.he)} made ${n.a.his} home there.` : ''}`,
  findParentGoNo: (f, n) => `${lead(f, n)}${n.A} went to ${n.to}${f.moved ? ', where ' + n.T + ' had moved' : ''}, and ${n.T} would not see ${n.a.him}.`,
  findParentLetterOk: (f, n) => `${lead(f, n)}${n.A} wrote to ${n.T} at ${n.to}, and had a long letter back. They wrote to each other from then on.`,
  findParentLetterNo: (f, n) => `${lead(f, n)}${n.A} wrote to ${n.T} at ${n.to}, and had no answer.`,
  findParentGaveUp: (f, n) => `${n.A} did not try again.`,
  findParentLate: (f, n) => `${n.A} came too late: ${n.T} was already dead.`,
};
/* ---- building something (wants_build.js) ---- */
const the = w => w.replace(/^an? /, 'the ').replace(/ (over the river|on the ridge|cut in the rock|between the islands|for the games|for watching the stars)$/, '');
const PARTS = { bridge: ['only the footings were in', 'the first arch was up', 'it reached halfway across', 'little was left to do'],
   cistern: ['only the marks were on the rock', 'the first chamber was cut', 'it was half cut', 'little was left to cut'], hillside: ['only the lowest wall was in',
  'the first terrace held', 'half the slope was done', 'little was left to do'],
  stilt: ['only the first posts were in', 'the first span was up', 'it stood half built', 'little was left to do'], other: ['only the footings were in', 'the walls were knee high',
    'it stood half built', 'little was left to do'] };
const partOf = f => PARTS[(/cistern|hillside|stilt|bridge/.exec(f.what || '') || ['other'])[0]][f.part || 0];
const own = (f, n) => (f.rel ? `${n.a.his} ${f.rel}` : n.o), any = (n, l) => l[n.v(l.length)], far = f => (f.first && f.id % 2 ? `. By the end of that year ${partOf(f)}` : '');
const AFTERB = { Patron: () => `with nobody to pay for it,`, Town: () => `with so few hands,`, Land: () => `with the land out of reach,`, Hands: n => `once ${n.a.he} could walk again,`,
  Coin: () => `with no coin left,`, Cheap: () => '' };
const leadB = (f, n) => (f.after && AFTERB[f.after] ? AFTERB[f.after](n) + ' ' : f.lack === 'Coin' ? `without the coin to do it alone, ` : '');
Object.assign(W, {
  buildWanted: (f, n) => ({
    drowned: f.rel ? any(n, [`${n.A} wanted ${f.what}, so that nobody else would go the way ${own(f, n)} had`, `${n.A} went down to the water every day for a month, and then began to talk ` +
      `of ${f.what}`])
      : `${n.A} had seen what the water did to ${n.P}, and wanted ${f.what}`,
    lostAtSea: any(n, [`${n.A} believed a light would have brought ${own(f, n)} in, and wanted ${f.what} at ${n.P}`,
      `${n.A} had stood on the shore that night with a lantern nobody could see. ${CAP(n.a.he)} wanted ${f.what}`]),
    storm: `${n.A} had stood on the shore and counted the boats. ${CAP(n.a.he)} wanted ${f.what}`,
    siege: f.rel ? any(n, [`${n.A} believed ${own(f, n)} would be living if anyone had seen ${f.foe || 'the enemy'} coming, and wanted ${f.what}`, `${n.A} had buried ${own(f,
      n)}, and wanted ${f.what}, so that ${n.P} would have a day's warning the next time`])
      : `nobody at ${n.P} had seen ${f.foe || 'the enemy'} coming, and ${n.A} wanted ${f.what} before they came again`,
    ill: any(n, [`${n.A} had nursed ${own(f, n)} in a room with four others asleep in it, and wanted ${f.what} at ${n.P}`,
      `${n.A} had carried ${own(f, n)} from door to door, and nobody would open. ${CAP(n.a.he)} wanted ${f.what}`]),
    sick: `${n.A} believed it was the water that had killed ${own(f, n)}, and wanted ${f.what}`, fire: `there had been too little water to fight it with. ${n.A} wanted ${f.what} before the next one`,
    hungry: f.kids && f.kids.length ? `${n.A} had put ${n.kids} to bed hungry that winter, and wanted ${f.what} so as never to do it again`
      : `${n.A} had seen ${n.P} go short, and wanted ${f.what} against the next bad year`,
    childless: any(n, [`${n.A} was alone now, with no child to leave anything to, and wanted ${n.P} to have ${f.what} to remember the two of them by`,
      `they had had no children. ${n.A} wanted something at ${n.P} with ${own(f, n)}'s name on it, and settled on ${f.what}`]),
    left: `${own(f, n)} had died with ${the(f.what)} unfinished, and ${n.A} wanted to see it done`, fell: `${n.A} could not leave it lying there, and wanted ${the(f.what)} built again, and ` +
      `built right` }[f.reason] + '.'),
  buildCoinOk: (f, n) => `${leadB(f, n)}${n.A} ${any(n, [`put ${num(f.amount)} coin of ${n.a.his} own into it, half of what ${n.a.he} had`,
    `paid the masons out of ${n.a.his} own chest until ${num(f.amount)} coin had gone`])}${far(f)}.`,
  buildPatronOk: (f, n) => `${leadB(f, n)}${n.A} ${f.again ? `went back to ${n.o}, gave way on what had divided them,` : `went to ${n.o}, who could afford it,`} and ${any(n,
    [`${n.o} paid for stone and wages`, `came away with the price of the stone`])}${far(f)}.`,
  buildPatronNo: (f, n) => `${leadB(f, n)}${n.A} asked ${n.o} to put money into it. ${f.bad ? `${n.o} had not forgotten an old quarrel between them, and said no.` : any(n,
    [`${n.o} said ${n.P} had managed without one until now.`,
    `${n.o} would pay if it carried ${n.o}'s own name, and ${n.A} would not have that.`, `${n.o} laughed, and then saw that ${n.a.he} meant it, and still said no.`])}`,
  buildTownOk: (f, n) => `${leadB(f, n)}${n.A} ${any(n, [`asked every household at ${n.P} for two days' work, and most of them came`,
    `went from door to door at ${n.P}, and by autumn half the town was carrying ${/stilt|boat/.test(f.what) ? 'timber' : 'stone'}`])}${far(f)}.`,
  buildTownNo: (f, n) => `${leadB(f, n)}${n.A} ${any(n, [`asked every household at ${n.P} for two days' work, and a handful came`,
    `went from door to door at ${n.P} asking for hands. People had their own fields to see to`])}.`,
  buildLandOk: (f, n) => `${leadB(f, n)}${n.A} sold land that should have gone to ${n.a.his} ${n.akin || 'heir'} ${n.o}, who did not forgive it${far(f)}.`,
  buildLandNo: (f, n) => `${leadB(f, n)}${n.A} tried to sell land to pay for it, and ${n.a.his} ${n.akin || 'heir'} ${n.o} stood in the way.`,
  buildHandsOk: (f, n) => `${leadB(f, n)}${n.A} ${f.helped ? 'worked through the winter beside anyone who would come' : `went to work on it alone, ${any(n,
    ['and did what one pair of hands could', 'before light and after dark, around the day\'s own work', 'until the neighbours stopped laughing'])}`}${far(f)}.`,
  buildHandsNo: (f, n) => `${leadB(f, n)}${n.A} went up to work on it${f.helped ? '' : ' alone'}. ${f.fatal ? `A stone slipped, and ${n.A} died there, with ${the(f.what)} unfinished.`
    : `A stone slipped, and ${n.a.he} was months mending.`}`,
  buildCheapOk: (f, n) => `${leadB(f, n)}${n.A} ${/stilt|boat/.test(f.what) ? 'finished it with green timber where there should have been seasoned'
    : 'filled the rest with rubble where there should have been cut stone'}, and told nobody.`,
  buildCoinNo: (f, n) => `${leadB(f, n)}${n.A} put the last of ${n.a.his} coin into it, and was cheated on the stone.`, buildCheapNo: (f, n) => `${leadB(f,
    n)}${n.A} tried to do the rest with rubble, and had to pull it down again.`,
  buildStands: (f, n) => `${any(n, [`${n.A} saw ${the(f.what)} finished`, `${the(f.what)} was finished, and stood`])}.${f.named ? ` People at ${n.P} called it after ${f.named}.` : ''}`,
  buildFell: (f, n) => `${the(f.what)} at ${n.P} came down${f.cheap ? (/stilt|boat/.test(f.what) ? ' where the green timber was' : ' where the rubble was') : ''}, and ${f.dead} people died under it.`,
  buildGaveUp: (f, n) => `${leadB(f, n)}${n.A} gave it up. ${f.part ? any(n, [`${CAP(the(f.what))} was left as it stood, and people took stone from it.`,
    `What there was of it stayed there, half a promise, for anyone to see.`]) : `What there was of it can still be seen at ${n.P}.`}`,
});
/* ---- wanting to be believed (wants_believed.js) ---- */
const SEEN = { water: 'the water coming back', fire: 'the town burning', sick: 'the sick lying in rows', fall: 'strangers in the streets', hungry: 'empty bins and a dry field' };
const AFTERV = { Market: n => `laughed at in the market,`, Leader: () => `turned away there,`, Fast: n => `as soon as ${n.a.he} could stand,`,
  Family: n => `with ${n.a.his} own family against ${n.a.him},` };
const leadV = (f, n) => (f.after && AFTERV[f.after] ? AFTERV[f.after](n) + ' ' : '');
const SURE = ['She was sure it was a warning for HERE, and wanted to be believed', 'It was HERE she had seen, and she wanted HERE to be ready',
  'Nobody at HERE was getting ready for anything, and she wanted them to', 'She wanted HERE told, and wanted to be believed when she told it'];
const sure = n => SURE[n.v(4)].replace(/HERE/g, n.P).replace(/\bshe\b/g, n.a.he).replace(/\bShe\b/g, CAP(n.a.he));
Object.assign(W, {
  believedWanted: (f, n) => `${any(n, [`after that ${n.A} dreamed every night of ${SEEN[f.sight]}`, `${n.A} woke one night having seen ${SEEN[f.sight]}, as plain as day`, `${n.A} ${f.rel
    ? `had not slept since ${own(f, n)} died, and when ${n.a.he} did, ${n.a.he}` : `slept badly after that, and then one night`} saw ${SEEN[f.sight]}`])}. ${sure(n)}.`,
  believedMarketOk: (f, n) => `${leadV(f, n)}${n.A} ${any(n, [`stood up on market day and told it`, `told it at the well, and then in the market`])}, and about ${f.followers} people took it ` +
    `to heart.`,
  believedMarketNo: (f, n) => `${leadV(f, n)}${n.A} stood up on market day and told it. ${any(n, ['Somebody brayed like a mossback, and that was the end of it.',
    'People finished their buying and went home.', `Children followed ${n.a.him} home, calling it after ${n.a.him}.`])}`,
  believedLeaderOk: (f, n) => `${leadV(f, n)}${n.A} went to ${n.o}${n.chain ? '' : ', who led the house,'} and ${n.o} listened to the end. ${any(n,
    [`${CAP(n.P)} was told to make ready.`, `Within the week the people of ${n.P} were laying things by.`])}`,
  believedLeaderNo: (f, n) => `${leadV(f, n)}${n.A} went to ${n.o}${n.chain ? '' : ', who led the house,'} and ${any(n, [`was told to go home and frighten nobody`,
    `${n.o} asked what ${n.a.he} wanted for keeping quiet`, `was heard politely and shown out`])}.`,
  believedFastOk: (f, n) => `${leadV(f, n)}${n.A} sat down in the market and would not eat until people listened. By the ninth day about ${f.followers} were sitting there too.`,
  believedFastNo: (f, n) => `${leadV(f, n)}${n.A} sat down in the market and would not eat until people listened. ${any(n, [`On the sixth day ${n.a.he} was carried home.`,
    `Somebody's grandmother brought soup on the fourth day, and ${n.a.he} ate it.`, `It rained, and after three days there was nobody left to see.`])}`,
  believedFamilyOk: (f, n) => `${leadV(f, n)}${n.A} ${f.again ? `had married again, and begged ${n.a.his} new` : `begged ${n.a.his}`} ${f.orel} ${n.o} to leave with ${n.a.him}, and the two ` +
    `of them shut the house and went to ${n.to}.`,
  believedFamilyNo: (f, n) => `${leadV(f, n)}${n.A} ${f.again ? `had married again, and begged ${n.a.his} new` : `begged ${n.a.his}`} ${f.orel} ${n.o} to leave with ${n.a.him}. ${n.o} ` +
    `${any(n, ['had a house there and a living, and would not',
    'wept, and would not', `said that one of them had to stay sane`])}.`,
  believedSectOk: (f, n) => `those who believed ${n.A}, about ${f.followers} by now, began to meet apart from the rest, and kept a faith of their own.`,  believedSectNo: (f,
    n) => `those who believed ${n.A} met once, quarrelled over what it meant, and did not meet again.`,
  believedGaveUp: (f, n) => `${leadV(f, n)}${n.A} stopped telling it.`,
  believedCame: (f, n) => (f.late ? `${n.A} had said it would come, and had died without being ${f.how === 'Leader' ? 'proved right' : 'believed'}.`
    : { Leader: `it was what ${n.A} had said, ${f.years < 2 ? 'hardly a year' : f.years + ' years'} before, and this time ${n.P} had been told.`,
    Family: `${n.A} heard of it at ${f.lives}, and said nothing at all.`, Sect: `${n.A}'s people had been waiting for it ${f.years < 2 ? 'since the year before'
      : 'for ' + f.years + ' years'}, and their number doubled.`,
    GaveUp: any(n, [`it was what ${n.A} had said, and nobody had listened. Some came to beg ${n.a.his} pardon, and some crossed the street, as if ${n.a.he} had brought it.`,
      `people remembered then what ${n.A} had said. ${CAP(n.a.he)} took no pleasure in it.`]) }[f.how]),  believedNever: (f, n) => f.late ? `it had still not come, and ${n.A} was dead.`
        : ({ Leader: `it had still not come. ${n.A} was not asked for advice again.`, Family: `it had still not come. ${n.A} and ${n.a.his} family had left ${n.P} for ` +
    `nothing, and did not go back.`, Sect: `it had still not come. ${n.A}'s people said that their prayers had held it off.`,
    GaveUp: `it had still not come, and even ${n.A} could laugh about it, a little.` }[f.how]),
});
/* ---- what was taken, and who was sick (wants_lost.js) ---- */
const GOODS = { dowry: 'the coin', keepsake: 'the blade', seed: 'the seed', team: 'the mossbacks' };
const AFTERG = { House: n => `with no help from ${n.a.his} own side,`, Track: n => `once the bruises had gone,`, Ransom: n => `robbed twice over,`, Ask: n => `sent off empty-handed,`, Join: n => `` };
const AFTERS = { Healer: n => `when that did nothing,`, Mage: n => `with the coin gone and no change,`, Shrine: n => `when there was no sign,`, Herb: n => `when it did no good,`, Carry: n => `` };
const led = (T, f, n) => (f.after && T[f.after] && T[f.after](n) ? T[f.after](n) + ' ' : '');
const sick = (f, n) => `${n.a.his} ${f.rel || n.tk}`;
Object.assign(W, {  leaveMarriageElse: (f, n) => `the marriage ended before ${n.A} had found a way to end it. Nobody wrote down how.`,
  leaveMarriageLeft: (f, n) => `it was ${n.T} who left in the end, and married someone else.`, goToLoveElse: (f, n) => `before ${n.a.he} had gone, ${n.A} married someone else.`,
  getChildrenHome: (f, n) => `${n.T} died, and ${n.many ? 'the children were' : 'the child was'} sent home to ${n.A} with a bundle of clothes.`,
  winBackSpouseElse: (f, n) => `${n.A} married someone else, and stopped asking.`,
  findParentElse: (f, n) => `as it fell out, the two of them came to live in the same town, and met in the street.`,  ...Object.fromEntries(['build', 'leaveMarriage', 'getBack', 'believed',
    'getChildren', 'winBackSpouse', 'goToLove', 'findParent', 'saveThem', 'clearDebt', 'beBest', 'keepQuiet']
    .map(k => [k + 'SetAside', (f, n) => `other things took ${n.A} away from it, and it was never settled.`])),  buildLeft: (f,
      n) => `${n.A} had moved to ${f.lives}, and ${the(f.what)} was left as it stood.`,
  buildCutShort: (f, n) => `${n.A} died with ${the(f.what)} unfinished.`, leaveMarriageCutShort: (f, n) => `${n.A} died still married to ${n.T}.`, getBackCutShort: (f,
    n) => `${n.A} died without ever getting ${GOODS[f.thing]} back.`,
  believedMoved: (f, n) => `${n.A}'s household moved away to ${f.lives}, and the warning went with them.`,
  believedCutShort: (f, n) => `${n.A} died still warning people.`, getChildrenCutShort: (f, n) => `${n.A} died without them.`, winBackSpouseCutShort: (f, n) => `${n.A} died alone.`,
  goToLoveCutShort: (f, n) => `${n.A} died before ${n.a.he} could go.`, findParentCutShort: (f, n) => `${n.A} died without having asked.`, saveThemCutShort: (f, n) => `${n.A} died first.`,
  getBackWanted: (f, n) => { const team = f.thing === 'team'; return {
    dowry: `${n.A} lost to the band of ${n.T} the coin ${n.a.he} had been putting by for the wedding of ${n.a.his} ${f.rel} ${n.o}, eleven years of it`,
    keepsake: `${n.A} lost to the band of ${n.T} a blade that ${n.a.his} ${f.rel} ${n.o} had carried, and had nothing else of ${n.ob.his}`,
    seed: `${n.A} lost the seed for the spring to the band of ${n.T}, with a child ${n.o} to feed`,
    team: `${n.A} lost two mossbacks to the band of ${n.T}, and ${any(n, ['without them the field would not be turned', 'had raised both of them by hand', 'had not finished paying for them'])}`,
  }[f.thing] + `. ${CAP(n.a.he)} wanted ${team ? 'them' : 'it'} back.`; },
  getBackHouseOk: (f, n) => `${led(AFTERG, f, n)}${n.A} took the matter to ${n.o}, who sent riders. They came back with ${GOODS[f.thing]}.`,
  getBackHouseNo: (f, n) => `${led(AFTERG, f, n)}${n.A} took the matter to ${n.o}. ${any(n, [`There were bigger thieves to catch, ${n.o} said.`,
    `${n.o} wrote it down, and nothing came of it.`, `${n.o} asked what ${n.a.he} had been doing with no guard at the gate.`, `Riders went out, and rode home again when it rained.`])}`,
  getBackTrackOk: (f, n) => `${led(AFTERG, f, n)}${n.A} followed the tracks into the hills, waited for dark, and stole back ${GOODS[f.thing]} from under ${n.T}'s nose.`,
  getBackTrackNo: (f, n) => `${led(AFTERG, f, n)}${n.A} followed the tracks into the hills, and was caught, beaten, and left in a ditch.`,
  getBackRansomOk: (f, n) => `${led(AFTERG, f, n)}${n.A} sent word offering ${num(f.amount)} coin for ${GOODS[f.thing]}, and ${n.T} took it. ${CAP(GOODS[f.thing])} ${f.thing === 'team'
    ? 'were' : 'was'} at the gate next morning.`,
  getBackRansomNo: (f, n) => `${led(AFTERG, f, n)}${n.A} sent ${num(f.amount)} coin to buy back ${GOODS[f.thing]}. ${any(n,
    [`${n.T} kept that too.`, `The messenger came home on foot, without the coin and without his boots.`, `${n.T} sent back thanks.`])}`,
  getBackAskOk: (f, n) => `${led(AFTERG, f, n)}${n.A} walked into the camp unarmed and asked for ${GOODS[f.thing]}. ${any(n,
    [`${n.T} laughed until ${n.t.he} had to sit down, and gave ${f.thing === 'team' ? 'them' : 'it'} back.`, `${n.T} asked what ${n.a.he} wanted ${f.thing === 'team' ? 'them'
      : 'it'} for, heard the answer, and gave ${f.thing === 'team' ? 'them' : 'it'} back.`])}`,
  getBackAskNo: (f, n) => `${led(AFTERG, f, n)}${n.A} walked into the camp unarmed and asked for ${GOODS[f.thing]}. ${any(n,
    [`${n.T} gave ${n.a.him} supper and sent ${n.a.him} home without ${f.thing === 'team' ? 'them' : 'it'}.`, `The band thought it the best joke of the year, and walked ${n.a.him} back to ` +
      `the road.`, `${n.T} said that everybody had lost something, and would not talk about it.`])}`,
  getBackJoinOk: (f, n) => `${led(AFTERG, f, n)}${n.A} went up to the camp one last time, and did not come down. By winter ${n.a.he} was riding with ${n.T}.`,
  getBackJoinNo: (f, n) => `${led(AFTERG, f, n)}${n.A} offered to ride with ${n.T} for a share. ${n.T} had no use for ${n.a.him}.`,
  getBackGaveUp: (f, n) => `${led(AFTERG, f, n)}${n.A} ${{ dowry: `began putting coin by again, from nothing`, keepsake: `stopped looking. ${CAP(n.a.he)} still touched the place on the wall ` +
    `where it had hung`, seed: `borrowed seed from a neighbour, and owed for it`, team: `turned the field by hand` }[f.thing] || 'let it go'}.`,
  getBackHanged: (f, n) => `${n.T} died, and nobody could say what had become of ${f.thing === 'dowry' ? 'the wedding coin' : GOODS[f.thing]}.`,

  saveThemWanted: (f, n) => `${n.T} fell sick with it. ${n.A} would not sit by and watch ${n.t.him} die.`,
  saveThemHealerOk: (f, n) => `${led(AFTERS, f, n)}${n.A} fetched the healer, who sat up three nights with ${n.T}. On the fourth ${n.t.he} asked for food.`,
  saveThemHealerNo: (f, n) => `${led(AFTERS, f, n)}${n.A} fetched the healer${any(n,
    ['. The healer had forty others to see, and could only leave a powder', ', who listened at the door and would not come in',
      ', who bled the sick all that night and had nothing better to offer'])}.`,
  saveThemMageOk: (f, n) => `${led(AFTERS, f, n)}${n.A} paid the mage ${n.o} ${num(f.amount)} coin to come, and whatever ${n.o} did in that room, ${n.T} got up from it.`,
  saveThemMageNo: (f, n) => `${led(AFTERS, f, n)}${n.A} paid the mage ${n.o} ${num(f.amount)} coin to come. ${n.o} worked all night, took the coin, and ${n.T} was no better.`,
  saveThemShrineOk: (f, n) => `${led(AFTERS, f, n)}${n.A} knelt at the shrine until ${n.a.his} knees bled. When ${n.a.he} came home ${n.T} was sitting up.`,
  saveThemShrineNo: (f, n) => `${led(AFTERS, f, n)}${n.A} knelt at the shrine for a day and a night, and came home to find ${n.T} worse.`,
  saveThemHerbOk: (f, n) => `${led(AFTERS, f, n)}${n.A} went looking for a root that was said to grow on the high ground, and was gone three days. ${n.T} was still breathing, and it worked.`,
  saveThemHerbNo: (f, n) => `${led(AFTERS, f, n)}${n.A} went looking for a root that was said to grow on the high ground, and was gone three days. It was the wrong root, or the wrong sickness.`,
  saveThemCarryOk: (f, n) => `${led(AFTERS, f, n)}${n.A} put ${n.T} on a cart and took ${n.t.him} out of ${n.P}, to ${n.a.his} ${n.akin
    || 'kin'} ${n.o} at ${n.to}, where the air was clean. ${n.T} lived.`,
  saveThemCarryNo: (f, n) => `${led(AFTERS, f, n)}${n.A} put ${n.T} on a cart to take ${n.t.him} to ${n.a.his} ${n.akin
    || 'kin'} ${n.o} at ${n.to}, and was turned back at the gate for fear of the sickness.`,
  saveThemTooLate: (f, n) => `${n.T} died${f.tries > 1 ? any(n, [` with ${n.A} still looking for something else to try`, `, and ${n.A} was holding ${n.t.his} hand`])
    : ` before ${n.A} could try anything more`}.${f.blamed ? ` ${n.A} did not forgive the mage.` : ''}`,
  saveThemLost: (f, n) => `${n.T} did not live.`,
  saveThemGaveUp: (f, n) => `there was nothing left to try but to sit with ${n.T}, and in the end that was enough. ${CAP(n.t.he)} mended by ${n.t.self}.`,
});
Object.assign(W, require('./wants_words_trade.js')({ CAP, any, num, led }), require('./wants_words_made.js')({ CAP, any, num }), require('./wants_words_magic.js')({ CAP, any, num }), {
  leaveMarriageTellOk: (f, n) => `${lead(f, n)}${n.A} went to ${n.o} and told where ${n.T} slept. Riders came before light, and ${n.T} was hanged at ${n.P}. ${CAP(n.a.he)} did not go to ` +
    `watch.`,  leaveMarriageStreetOk: (f, n) => `${lead(f, n)}${n.A} put ${n.T}'s clothes and tools out in the street, and barred the door. ${any(n,
      [`The neighbours watched, and nobody took ${n.T}'s side.`, `${n.T} knocked until dark.`])} ${CAP(n.t.he)} went to live at ${n.to}.`,
  leaveMarriageStreetNo: (f, n) => `${lead(f, n)}${n.A} put ${n.T}'s clothes and tools out in the street, and barred the door. ${any(n,
    [`${n.T} came back with a cousin and an axe, and carried it all in again.`, `${n.T} climbed in at the window.`])}`,
  leaveMarriageTellNo: (f, n) => `${lead(f, n)}${n.A} went to ${n.o} and told where ${n.T} slept. The riders found the bed still warm. ${n.T} knew who had sent them.`,
});
module.exports = Object.fromEntries(Object.entries(W).map(([k, fn]) => [k, say(fn)]));
/* steps that keep an older verb (f.tells names the sentence): the old sentence stays for facts that are not wants */
module.exports = { lines: module.exports, over: base => { for (const v of ['sectFounded', 'workBegun', 'greatWorkDone', 'workCollapsed', 'workStalled']) { const old = base[v];
  base[v] = (f, x) => (f.tells ? module.exports.lines[f.tells](f, x) : old(f, x)); } } };
