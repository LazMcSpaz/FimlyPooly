/* wants_words_makers.js: the sentences for what rulers, priests and mages have made, for what made things do besides stopping trouble, for what is left from before the record, and for letting
   somebody go who is inside one (wants_makers.js, goals_made_use.js, goals_made_old.js, wants_soul.js). Read by wants_words_made.js. */
const { REST } = require('./made_data.js');
module.exports = ({ MOVED, CAP, any, num, past, made, soul, led }) => {
/* what it was to somebody who had to answer for a town, or pray for one, or who made things for everyone else */
const WHY = { ruler: {
  raid: n => `had read out the names from the steps of the hall, and did not mean to do it again`, townSacked: n => `had watched the gate come down, and had been the one who said that it would hold`,
  flood: n => `had been rowed down the middle of ${n.P}, over the market, looking for people on roofs`, badHarvest: n => any(n, [`had shut the granary with people still standing in line`,
    `had eaten in front of people that winter, because it would have frightened them more if ${n.a.he} had not`,
    `had been asked, by a child, where the food was kept`]),
  sicknessCame: n => `had been asked where to dig the pits, and had chosen the place`, beastKill: n => `had promised the family of ${n.o} that it would not happen again, and did not know how`,
  seat: n => `had the seat, and knew what people said about how ${n.a.he} had come by it` },
  priest: { sicknessCame: n => `had prayed over the sick all that year, and buried most of them`, flood: n => `had kept the lamps lit while the water went by below`,
    drowned: n => `had said the words for ${n.o}, with nothing to bury`, badHarvest: n => any(n, [`had given out the offerings as food, until there were no offerings`,
      `had been asked what the gods were waiting for, and had not had an answer`]) },
  mage: { masterwork: n => `had mended other people's troubles for years, and had been paid, and could not point to any of it` } };
const WISH = { claims: n => `something that nobody could argue with`, finds: (n, f) => (f && f.reason === 'theft' ? `back what was taken, and to know where to look the next time` : `something ` +
  `that could find whatever was lost`), opens: () => `something that no door could be shut against`,
  calls: n => `something that would bring people home to ${n.P}` };
const wanted = (f, n) => `${n.A} ${WHY[f.role][f.reason](n)}. ${CAP(n.a.he)} wanted ${f.role === 'mage' ? `to make one thing that would still be there when ${n.a.he} was ` +
  `not` : n.wish}.${f.role === 'mage'
  ? '' : ' ' + any(n, ['It was not a thing that a mason could build.', `The council called it a waste, and ${n.a.he} let them.`, `${CAP(n.a.he)} did not care what it took.`])}`;

/* how the last one wanted to be laid to rest: by people, and whether it is a thing that can be carried */
const RITE = { Roduro: [(f, n) => `It was laid under the house of ${n.who}'s own family, and the stone was closed over it`, (f, n) => `A stone from it was carried to the house of ${n.who}'s own ` +
  `family, and ` +
  `laid in the chamber underneath with the rest of the dead`],
  Qotiro: [(f, n) => `It was burned on a temple summit, and it burned for a long time`, (f, n) => `A fire was kept there for nine nights, and the ashes were carried up to a temple summit`],
  Horaro: [(f, n) => `They rowed out with it until they could not see land, and let it go over the side`, (f, n) => `They filled a jar there, and rowed out with it, and emptied it into the sea`],
  Tadoro: [(f, n) => `${n.A} sat down and wrote out the life of ${n.who}, with nothing left out, and read it aloud there`, (f, n) => `${n.A} sat down and wrote out the life of ${n.who}, with ` +
    `nothing ` +
    `left out, and read it aloud there`] };
const gone = f => `${CAP(f.thing)} was only ${f.isPlace || f.people === 'Tadoro' ? `${/^[aeiou]/.test(f.form) ? 'an' : 'a'} ${f.form}` : 'a gap on the shelf'} after that.`;
const who = (f, n) => (f.other ? n.o : f.soulName), rite = (f, n) => { const z = (RITE[f.people] || RITE.Roduro)[f.isPlace ? 1 : 0](f, { ...n, who: who(f, n) }); return `${z}. ${gone(f)}`; };
const kinOf = n => (n.akin ? `${n.a.his} ${n.akin} ` : ''), WHAT = { kin: 'the next child of the family was born', order: 'the town was quiet' };
const CAME = { kin: (f, n) => `${n.T} was born to the family, and somebody carried the child in to show ${n.ob.him}`, honour: (f, n) => `${n.T} kept an old promise that year, which the family had ` +
  `owed for ` +
  `longer than anyone liked to say`, order: (f, n) => `${n.T} had kept ${n.P} quiet for ten years, and the market opened on time`, mercy: (f, n) => `it had spared others what had been done to ` +
  `${n.ob.him}, more than once by then`, fair: (f, n) => `an old wrong at ${n.P} was put right that year${f.target ? `, through ${n.T}` : ''}`, piety: (f, n) => `people at ${n.P} began to pray ` +
    `again in the ` +
  `old way, out loud`, outsiders: (f, n) => `it had come by then from ${f.from} to ${n.P}, which ${n.ob.he} had never seen` };

return { wanted, WISH, lines: {
  getMadeOrderOk: (f, n) => `${led(f, n)}${n.A} had ${n.o} make it, and paid ${num(f.amount)} coin out of the taxes. ${made(f, n)}`,
  getMadeOrderNo: (f, n) => `${led(f, n)}${n.A} paid ${n.o} half of ${num(f.amount)} coin out of the taxes to make it. ${any(n, ['It fell in on itself in the first week, with half the town watching.',
    `${n.o} worked at it until spring and then said that it could not be done.`, 'Nothing came of it but smoke, and a bad smell in the hall.'])}`,
  getMadeCaptiveOk: (f, n) => `${led(f, n)}${n.A} had been told that a life would do it, and ${n.a.he} had ${n.o} in a cell, a prisoner out of ${f.of}. ${n.o} was killed for it. ${made(f,
    n)}${soul(f)} ` +
    `They heard about it at home, among ${f.of}.`,
  getMadeCaptiveNo: (f, n) => `${led(f, n)}${n.A} had been told that a life would do it, and had ${n.o}, a prisoner out of ${f.of}, brought up from the cells. ${any(n,
    ['The mage would not go through with it.',
    `${n.o} broke loose on the stairs, and was put back in the cell, and knew what it had been for.`])}`,
  getMadeRiteOk: (f, n) => `${led(f, n)}${n.A} had everyone at ${n.P} stand in the square for three nights with their hands joined, and would not let them go home. On the last morning it was ` +
    `there. ` +
    `${made(f, n)}`,
  getMadeRiteNo: (f, n) => `${led(f, n)}${n.A} asked everyone at ${n.P} to stand in the square for three nights with their hands joined. ${any(n, ['On the second night it rained, and they went home.',
    'They stood the three nights. In the morning there was nothing there but their own footprints.'])}`,
  getMadeKnown: (f, n) => (f.relic ? `like everything of its kind, ${f.thing} had a price: ${past(f.costs[0].toLowerCase() + f.costs.slice(1))}`
    : `${f.thing} was already at ${n.P} when the record begins${/^and /.test(f.old.why) ? ', ' + f.old.why.replace(' have gone', ' had gone') : `. It had been made ${f.old.why}`}. ` +
    `${past(f.does)} But there was a price: ${past(f.costs[0].toLowerCase() + f.costs.slice(1))}${f.soulName ? ` ${f.soulName}${f.soulTie ? `, ${f.soulTie},` : ''} was said to be in it ` +
      `still.${soul(f)}` : ''}`),
  getMadeFound: (f, n) => (f.found === 'person' ? any(n, [`${n.T} had been missing so long that people had stopped saying the name. ${CAP(f.thing)} led ${n.A} out of the town and across two ` +
    `valleys, and ` +
    `there ${n.t.he} was, alive, mending a stranger's fence.`, `${n.T} had been given up for dead. ${n.A} followed where ${f.thing} led, and came back three days later with ${n.t.him} walking ` +
      `behind.`]) : `${n.A} let ${f.thing} lead, and it led straight to ${n.T}'s door. ${num(f.amount)} coin went back to ${f.other ?
        n.o : n.a.him}, counted out in the ` +
    `street.`),
  getMadeCalled: (f, n) => any(n, [`${n.T} left ${f.from} without locking the door, and was at ${n.to} two days later, asking whose turn it was to fetch the water. It was ${f.thing} again, people ` +
    `said.`,
    `a cart came into ${n.to} from ${f.from} with ${n.T} on it, and everything ${n.t.he} owned. ${CAP(n.t.he)} had dreamed of ${f.thing} nine nights running.`,`${n.T} had lived at ${f.from} for ` +
      `years. One morning ${n.t.he} packed, and could not tell anyone why, and walked home to ${n.to}. ${CAP(f.thing)} had called ` +
    `${n.t.him}.`,
    `${n.T} got up from the table at ${f.from}, in the middle of a meal, and went home to ${n.to}. It was ${f.thing}. ${CAP(n.t.he)} said that it had been like hearing ${n.t.his} name from ` +
      `another room.`]),
  getMadeOpened: (f, n) => `${n.T} was a prisoner of ${f.by}, behind three doors. ${f.isPlace ? `${n.A} went in by ${f.thing}` : `${n.A} took ${f.thing} and went in by ${n.a.his} own front ` +
    `door`}, and came ` +
    `out in the cell, and they were both home by supper.`,
  getMadeWish: (f, n) => `${CAME[f.wish](f, n)}. That was what ${n.o} had been waiting for. ${f.rests ? `In the morning ${f.thing} was only ${/^[aeiou]/.test(f.form) ? 'an' : 'a'} ${f.form}, and ` +
    `${n.A} could not have said how ${n.a.he} knew`
    : `After that ${f.thing} worked as if it were glad to`}.`,
  getMadeVoice: (f, n) => MOVED(f, n) + (f.again ? f.heard ? any(n, [`the voice in ${f.thing} began again, as if it had only stopped to think.`,
      `${n.A} heard it again. The voice in ${f.thing} had not given up. It had only been polite.`]) : any(n, [`the voice in ${f.thing} began again, as if nobody had ` +
    `heard it the first time.`, `${n.A} heard the voice in ${f.thing}. ${CAP(n.a.he)} had been told about it, and had thought that it was a story.`]) : `at night ${n.A} began to hear somebody in ` +
      `${f.thing}. It was ${who(f,
    n)}, and ${any(n, ['it asked for one thing, politely, over and over:', 'it did not complain. It only wanted, it said,', ...(f.long ? [
      'it had been saying the same thing for years to people who would not listen. It wanted'] : [])])} ${(REST[f.people] || REST.Roduro)()}.`),
  getMadeSealed: (f, n) => `${f.fac || 'the family'} had ${f.thing} walled up in the dark, and the masons swore not to say where.`,
  freeSoulWanted: (f, n) => (f.reason === 'kin' ? any(n, [`${n.A} could not eat for thinking of ${kinOf(n)}${n.o}, who was still in there. ${CAP(n.a.he)} wanted ${n.ob.him} let go.`,
    `${n.A} went to see it once, and put a hand on it, and came home. ${CAP(n.a.he)} wanted ${kinOf(n)}${n.o} let go, whatever it was good for.`])
    : `${n.A} had begun to answer it, and found that ${n.a.he} did not like what ${n.a.he} was saying. ${CAP(n.a.he)} wanted to let ${who(f, n)} go.`),
  freeSoulRestOk: (f, n) => `${n.A} did what had been asked. ${rite(f, n)}`, freeSoulRestNo: (f, n) => any(n, [`${n.A} set out to do what had been asked, and got as far as the end of the street.`,
    `${n.A} took it out to do what had been asked, and brought it home again, and would not say why.`.replace(f.isPlace ? /^.*$/ : /$^/,
    `${n.A} went there to do what had been asked, and sat there until dark, and came home.`)]),
  freeSoulAskOk: (f, n) => `${n.A} asked ${n.T} to let ${who(f, n)} go. ${any(n, [`${n.T} said no, and then came to the door an hour later and said yes.`,
    `${n.T} asked what ${n.t.he} was supposed to do ` +
    `without it, and did not wait for an answer.`])} ${rite(f, n)}`,
  freeSoulAskNo: (f, n) => `${n.A} asked ${n.T} to let ${who(f, n)} go. ${any(n, [`${n.T} said that it was only ${/^[aeiou]/.test(f.form) ? 'an' : 'a'} ${f.form}.`,
    `${n.T} asked whether ${n.A} would say the same if it were ${n.a.his} own ` +
    `house that needed it.`])}`,
  freeSoulBuyOk: (f, n) => `${n.A} paid ${n.T} ${num(f.amount)} coin for ${f.thing}, and did not haggle. ${rite(f, n)}`,
  freeSoulBuyNo: (f, n) => `${n.A} offered ${n.T} ${num(f.amount)} coin for ${f.thing}. ${n.T} said that there were some things one didn't sell, and seemed to hear it as ${n.t.he} said it.`,
  freeSoulStealOk: (f, n) => `${n.A} went by night${f.isPlace ? '' : ` and took ${f.thing} off its shelf`}. ${rite(f, n)}`,
  freeSoulStealNo: (f, n) => `${n.A} went for it by night, and found ${n.T} sitting beside it in the dark, wide awake.`,
  freeSoulGaveUp: (f, n) => `${n.A} gave it up. ${any(n, [f.reason === 'kin' ? `${CAP(n.a.he)} used to walk round by another street.` : `${CAP(n.a.he)} learned to hum, and to sleep with ` +
    `the shutters open.`, f.reason === 'kin' ? `${CAP(n.a.he)} told the family that ${who(f, n)} had gone quiet, which was not true.` : `${CAP(n.a.he)} ` +
    `slept in another room from then on, and then in another house.`])}`,
  freeSoulCutShort: (f, n) => `${n.A} died with it still undone.`, freeSoulSetAside: (f, n) => `it had to wait, and then it was too late to ask.`,
  freeSoulElse: (f, n) => `before ${n.A} could do any more about it, ${f.thing} was gone.` } }; };
