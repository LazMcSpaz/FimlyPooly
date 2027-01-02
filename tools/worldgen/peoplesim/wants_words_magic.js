/* wants_words_magic.js: the sentences for workings (wants_magic.js) and for the marks they leave (goals_marks.js). What each working says of itself is in its row in workings_*.js;
   here is what is common to all of them. Read by wants_words.js, which hands over its own small helpers. */
module.exports = ({ CAP, any, num }) => {
const { ACCOUNTS } = require('./wonders_data.js'), { ROWS } = require('./wants_magic.js'), { kinWord } = require('./chains.js');
/* a few more words for who people are to each other */
const more = (f, n, x) => { const word = (p, q) => kinWord(x.P, p, q) || 'kin'; return { ...n, wordOf: word, wordFor: q => word(f.actor, q), tkin2: f.target ? word(f.actor, f.target) : 'kin',
  M: f.mage ? n.s(f.mage)
  : 'the mage' }; };
const R = (key, end = '.') => (f, n, x) => { const t = ROWS[f.row][key](f, more(f, n, x)); return t && t + (/[.?!]$/.test(t) ? '' : end); };
const AFTER = { Plain: () => '', Mage: n => any(n, [`with the coin gone and nothing to show for it, `, `after that, `]), Self: () => `with a burnt hand and nothing else to show for it, ` };
const led = (f, n) => (f.after && AFTER[f.after] ? AFTER[f.after](n) : f.lack === 'Mage' ? any(n, [`no mage would come for what ${n.A} could pay, so `, `there was no mage in reach who could be ` +
  `paid, so `]) : '');
const warned = (f, n, x) => { const m = more(f, n, x); return f.warned ? ` ${m.M} warned ${n.a.him} ${ROWS[f.row].tell(m)}.` : f.ok ? any(n, [` ${m.M} did not say what else it would cost.`,
  ` ${m.M} said there would be something else to pay, and would not say what.`, ` Nothing was said about any other price.`]) : ''; };
const FAIL = (f, n) => any(n, ['Nothing happened', `There was a smell like rain, and nothing else`, `It was nearly morning before they stopped trying`, `The lamps went out, and that was all`,
  `It took all night, and in the morning everything was as it had been`, `Something began, and then stopped`]);
/* setting it right, by what there is to set right */
const BACK = { mute: (f, n) => `${n.o} spoke that evening, hoarsely, and asked for water`, sleepless: (f, n) => `${f.other && f.other !== f.actor ? n.o : n.A} slept for two days`, soured: (f,
  n) => `The next bargain ${n.A} made held`,
  fields: f => `The fields at ${f.hit} came up green that spring`, field: (f, n) => `It was made good, as far as it could be`, drowned: () => `There was no undoing it, but something was paid to ` +
    `every house that had lost somebody`,
  beast: f => `It never came near ${f.hit} again`, metal: () => `The knives were knives again by the morning`, charmed: (f, n) => `${n.o} woke up and looked about, and asked what ${n.ob.he} was ` +
    `doing there`, aged: (f, n) => `${n.o} got up without a stick`, wrongFace: (f, n) => `${n.A} looked in the water and was the only one there with that face`,
  owed: (f, n) => `It was counted as paid`, handless: (f, n) => `${n.o} picked up a tool, and ${n.ob.his} hands knew it`, unlucky: (f, n) => `${n.A} found a coin in the road, and sat down and ` +
    `laughed`, barren: (f, n) => `The cradle came down from the loft the next year`, craftless: (f, n) => `${n.A} lit a lamp from across the room, and then lit it again`,
  named: (f, n) => `It was given out that there had been a mistake`, held: (f, n) => `${n.o} let out the breath, and was buried`, forgets: (f, n) => `${n.T} looked up, and knew ${n.a.him}` };
const TOOK = { mute: 'never spoke again', sleepless: 'lay awake from then on', soured: 'couldn\'t make a bargain hold for years', unlucky: 'had no luck at all for years',
  cold: 'seemed to care about nobody afterwards', charmed: 'sat at a window for years, looking at nobody', aged: 'was old by the end of the week', handless: 'never held a tool again' };
const WANT = { mute: (f, n, x) => `the house was very quiet. ${n.A} wanted ${n.ob.his} voice back for ${n.o}, and did not care how`,
  sleepless: (f, n) => (f.other === f.actor ? `${n.A} had not slept since, and could think of nothing else. ${CAP(n.a.he)} wanted it lifted` : `${n.o} sat up every night with all the lamps lit. ` +
    `${n.A} wanted whatever it was to stop, and to know who had sent it`),
  soured: (f, n) => any(n, [`${n.A} had sold everything that would sell, and wanted to know whose doing it was`, `by then nobody would so much as lend ${n.A} a cart. ${CAP(n.a.he)} wanted to know ` +
    `who had done it`]),  fields: (f, n) => !f.secret ? `${n.A}, at ${f.hit}, could see the dust blowing off the fields from the door. ${CAP(n.a.he)} wanted ${n.T} to put it back as it had ` +
      `been` : `${n.A}, at ${f.hit},walked the fields from one end to the other, and knew that it was not the weather. ${CAP(n.a.he)} wanted to know who had done it`,
  field: (f, n) => `${n.T} was the head of things, and it had been done for everyone's good, and ${n.A} had paid for it alone. ${CAP(n.a.he)} wanted that put right`, drowned: (f,
    n) => `${n.A} had helped carry them up from the beach at ${f.hit}. ${CAP(n.a.he)} knew weather, and that had not been weather, and ${n.a.he} wanted to know whose it was`,
  beast: (f, n) => `a Cragmaw does not come through a gate in the snow for no reason. ${n.A}, at ${f.hit}, wanted to know who had sent it`, metal: (f, n) => `${n.A} laid everything that had bent ` +
    `out on the table, and wanted to know who had done it`,
  charmed: (f, n) => `${n.A} did not believe in it for a moment. ${n.o} had not chosen this, and ${n.A} wanted ${n.ob.him} back`, aged: (f, n) => (f.other === f.actor ? `${n.A} wanted ${n.a.his} ` +
    `years back from ${n.T}` : `${n.A} wanted ${n.T} to give ${n.o} back what had been taken`),
  wrongFace: (f, n) => `${n.A} had been struck in the street for something ${n.a.he} had never said, and wanted ${n.a.his} own face to be nobody else's`, owed: (f,
    n) => `${n.A} knew what was owed for a life, and it was not coin`, handless: (f, n) => `${n.A} had no other trade, and wanted to know what had become of the one ${n.a.he} had`,
  unlucky: (f, n) => `the third time the roof fell in, ${n.A} stopped calling it bad luck, and wanted to know what to call it`, barren: (f, n) => `${n.A} had been to the healer, and to the ` +
    `shrine, and there was nothing the matter. ${CAP(n.a.he)} wanted to know who it was, then`,
  craftless: (f, n) => `${n.A} had been a mage since before ${n.T} could walk, and wanted it back`, named: (f, n) => `${n.A} knew what had and had not been in that chest, and wanted ${n.a.his} ` +
    `name cleared`, held: (f, n) => `${n.A} wanted ${n.o} either well or buried, and it was ${n.T} who had done this`,
  forgets: (f, n, x) => `${n.A} could have borne it from anyone else. ${CAP(n.a.he)} wanted ${n.T} to know ${n.a.him} again` };
/* how it is to live with, when nothing could be done */
const STUCK = {
  held: (f, n) => `one night ${n.A} went out there alone with a lamp, and came back without it, and said that ${n.o} could be buried now. Nobody asked`,
  mute: (f, n) => `${n.A} and ${n.o} worked out signs for most things, with their hands. There was one for ${n.T}, and it was not polite`,
  sleepless: (f, n) => (f.other === f.actor || !f.other ? `${n.A} took work as a night watchman, since ${n.a.he} would be up` : `${n.A} moved a chair into the room, and sat up as well, so that ` +
    `${n.o} would not be alone with it`),
  soured: (f, n) => `${n.A} shut up shop and worked for other people, and never again put ${n.a.his} name to anything`, fields: (f, n) => `${n.A} sowed the high ground instead, where nobody had ` +
    `ever thought it worth the climb. It was enough for half of them`,
  aged: (f, n) => (f.other === f.actor ? `${n.A} went to ${n.T}'s table every feast day and sat down across from ${n.T}, so that ${n.T} would have to look` : `${n.A} was still young when ` +
    `${n.a.he} buried ${n.o} of old age`),
  handless: (f, n) => `${n.A} swept the floor of another workshop, and could not look at the benches`, charmed: (f, n) => `${n.A} left a bag with ${n.o}'s clothes in it at ${n.T}'s gate, and did ` +
    `not go that way again`,
  drowned: (f, n) => `${n.A} went down to the beach at ${f.hit} on the same day every year, and threw a stone at the sea`, barren: (f, n) => `${n.A} gave the cradle to a neighbour, and would not ` +
    `go in to see it used`,
  any: (f, n) => any(n, [`${n.A} learned to live with it, and told the children never to buy anything from ${n.T}`, `${n.A} gave it up, and crossed the street whenever ${n.T} came by`]) };
const LED2 = { Who: () => '', Again: () => 'since that had not helped, ', Ask: n => `sent away from ${n.T}'s door, `, Break: () => 'when that did not work either, ',
  Tell: () => 'since nobody had listened, ', Blade: () => '' };
const lead = (f, n) => (f.after && LED2[f.after] ? LED2[f.after](n) : '');
return {
  magicWanted: R('want'), magicPlainOk: R('yes'), magicPlainNo: R('no'),
  magicMageOk: (f, n, x) => `${led(f, n)}${n.A} ${f.from ? `went to ${f.from} and ` : ''}paid the mage ${more(f, n, x).M} ${num(f.amount2)} coin ${R('ask', '')(f, n, x)}.${warned(f, n,
    x)} ${CAP(R(f.wrong ? 'wrongText' : 'didText')(f, n, x))}`,
  magicMageNo: (f, n, x) => `${led(f, n)}${n.A} ${f.from ? `went to ${f.from} and ` : ''}paid the mage ${more(f, n, x).M} half of ${num(f.amount2)} coin ${R('ask', '')(f, n, x)}. ${FAIL(f, n)}.`,
  magicSelfOk: (f, n, x) => `${led(f, n)}${n.A} ${any(n, [`found somebody who knew how it was done, and did it ${n.a.self}`, `heard from somebody how it was done, and tried it alone`])}. ` +
    `${CAP(R(f.wrong ?
    'wrongText' : 'didText')(f, n, x))}`,
  magicSelfNo: (f, n) => `${led(f, n)}${n.A} ${any(n, [`heard from somebody how it was done, and tried it alone`, `tried it alone, at night, from what people said about such things`])}. ${FAIL(f,
    n)}.`,
  magicPrice: (f, n, x) => (f.late ? `${n.T} died before the rest of the price fell due, and so it fell on ${n.A}. Nothing ${n.a.he} put a hand to went right after that.` : R('priceText')(f, n, x)),
  magicGaveUp: (f, n) => any(n, [`${n.A} let it be.`, `${n.A} tried to stop thinking about it.`, `${n.A} did not try again.`]), magicCutShort: (f, n) => `${n.A} died before anything more came of it.`,
  magicSetAside: (f, n) => `${n.A} had other things to think about by then.`,

  setRightWanted: (f, n, x) => `${WANT[f.reason](f, n, x)}.`,
  setRightWhoOk: (f, n) => `${n.A} asked ${any(n, ['every mage within two days\' walk', 'in every tavern on the road', `everyone who had been near ${n.P} that year`])}, and found out that it was ` +
    `${n.T} who had paid for it.${f.feud ? ' The two houses had hated each other for years.' : ''}`,
  setRightWhoNo: (f, n) => `${n.A} asked everyone, and the ones who knew said they did not.`,
  setRightAskOk: (f, n, x) => `${lead(f, n)}${n.A} went to ${n.T} and asked for it to be undone. ${n.T} had not slept well over it either, and had it undone, and paid ${num(f.amount)} coin ` +
    `besides. ${BACK[f.mark](f, n, x)}.`,
  setRightAskNo: (f, n) => `${lead(f, n)}${n.A} went to ${n.T} and asked for it to be undone. ${any(n, [`${n.T} said that it had been paid for.`, `${n.T} said there was nothing to undo.`,
    `${n.T} would not open the door.`])}`,
  setRightAgainOk: (f, n) => `${n.A} began again with ${n.T} from the beginning, as a stranger would. ${f.wed ? `They were married that year, for the second time, and only one of them knew ` +
    `it.` : `${n.T} came to be fond of ${n.a.him}, and never knew why it made ${n.a.him} cry.`}`,
  setRightAgainNo: (f, n) => `${n.A} began again with ${n.T} from the beginning, as a stranger would. ${n.T} was polite, and asked ${n.a.him} after a while not to come so often.`,
  setRightBreakOk: (f, n, x) => `${lead(f, n)}${n.A} paid the mage ${n.s(f.mage)} ${num(f.amount)} coin to break it. ${BACK[f.mark](f, n, x)}. But it had to go somewhere. It went ${f.back ?
    `back to ${n.T}` : `into ${n.s(f.mage)}`}, who ${TOOK[f.took]}.`,
  setRightBreakNo: (f, n) => `${lead(f, n)}${n.A} asked the mage ${n.s(f.mage)} to break it. ${any(n, ['It would not break.', `${n.s(f.mage)} looked at it for a long time, and gave the coin ` +
    `back.`])}`,
  setRightTellOk: (f, n) => `${lead(f, n)}${n.A} stood up in the market at ${n.P} and told everyone what ${n.T} had paid for. ${f.went ? `${n.T} went to live at ${f.went} before the month was ` +
    `out.` : `After that nobody would sit down at a table with ${n.T}.`}`,
  setRightTellNo: (f, n) => `${lead(f, n)}${n.A} stood up in the market at ${n.P} and told everyone what ${n.T} had paid for. People asked what proof ${n.a.he} had, and ${n.a.he} had none.`,
  setRightBladeOk: (f, n) => `${lead(f, n)}${n.A} went to ${n.T}'s house after dark with a knife. ${n.T} was found in the morning.`,
  setRightBladeNo: (f, n) => `${lead(f, n)}${n.A} went to ${n.T}'s house after dark with a knife. ${n.T} was awake, and got away over the roof.`,  setRightGaveUp: (f, n) => `${(STUCK[f.mark] ||
    STUCK.any)(f, n)}.`,setRightCutShort: (f, n) => `${n.A} died without seeing it put right.`,
  setRightDead: (f, n) => `${n.o} did not live to see it put right.`, setRightElse: (f, n) => `after that it no longer mattered.`, setRightSetAside: (f, n) => `${n.A} had other things to think ` +
    `about by then.`,

  wonderWanted: (f, n) => any(n, [`most people got used to it. ${n.A} did not, and wanted to know what had caused it.`, `${n.A} could not sleep for wondering about it, and wanted it explained.`,
    `people stopped talking about it after the first month. ${n.A} went on, and wanted somebody to say what it meant.`]),
  wonderSeekOk: (f, n, x) => `${n.A} walked ${f.to ? `to ${f.to} and back, ` : 'from town to town, '}asking everyone who was said to be wise. ${CAP(n.a.he)} came home with four answers, all ` +
    `different. ${CAP(n.a.his)} own people said that ${ACCOUNTS[(x.P(f.actor) || {}).people] || 'nobody would ever know'}, and ${n.A} decided that it would have to do.`,
  wonderSeekNo: (f, n) => `${n.A} ${any(n, ['measured it, and wrote down the measurements, and they did not add up', 'sat up with it for a season, and it did nothing that could be learned from',
    'dug where it was strongest, and found a great deal of earth'])}.`,
  wonderShrineOk: (f, n) => any(n, [`${n.A} set up a stone for it at ${n.P}, without a name on it, since nobody knew what to put. People began to leave bread there.`,
    `${n.A} lit a lamp for it at ${n.P}, and kept it filled. By the end of the year there were forty lamps, and an argument about who was in charge of them.`,
    `${n.A} began to speak to it in the evenings, politely, as if it could hear. Other people at ${n.P} came and stood behind ${n.a.him}, and after a time somebody built a roof over the place.`]),
  wonderShrineNo: (f, n) => `${n.A} tried to set up a stone for it at ${n.P}. The priests asked whose it was, and ${n.A} could not tell them, and it was taken down.`,  wonderShowOk: (f,
    n) => any(n, [`people came from other towns to see it, and ${n.A} let out beds to them, and then sold them cups with the name of the town on. ${CAP(n.a.he)} never did find out what it was, ` +
      `and stopped ` +
      `minding.`,
    `${n.A} charged strangers a coin to be taken round and shown it. ${CAP(n.a.he)} told each of them a different reason for it, and they all went home satisfied.`]),
  wonderShowNo: (f, n) => `${n.A} tried to charge strangers a coin to be shown it. They could see it perfectly well from the road.`,
  wonderLeaveOk: (f, n) => `${n.A} did not like it, whatever it was. ${CAP(n.a.he)} locked the house and went to live at ${f.to}, and would not be told how it ended.`,
  wonderLeaveNo: (f, n) => `${n.A} packed to leave, and stood in the street with the cart loaded, and could not do it.`,  wonderOver: (f, n) => `it was gone before ${n.A} had made anything of it, ` +
    `and ${n.a.he} went on asking people about it for the rest of ${n.a.his} life.`,
  wonderGaveUp: (f, n) => `${n.A} stopped asking.`, wonderCutShort: (f, n) => `${n.A} died without finding out.`, wonderSetAside: (f, n) => `${n.A} had other things to think about by then.`,
    wonderElse: (f, n) => `${n.A} stopped asking.`,

  payBackWanted: (f, n) => `${n.A} was grown before anyone told ${n.a.him} why ${n.a.he} had lived. ${CAP(n.a.he)} wanted to do something for the family of ${n.o}.`,
  payBackWorkOk: (f, n) => `${n.A} went to ${n.T}'s door and offered to work. ${n.T} gave ${n.a.him} ${n.o}'s old coat and ${n.o}'s old tools, and ${n.a.he} stayed.`,
  payBackWorkNo: (f, n) => `${n.A} went to ${n.T}'s door and offered to work. ${n.T} looked at ${n.a.him} for a while and shut it.`,
  payBackCoinOk: (f, n) => `${n.A} gave ${n.T} ${num(f.amount)} coin, half of everything ${n.a.he} had. ${n.T} took it, and after that they nodded to each other in the street.`,
  payBackCoinNo: (f, n) => `${n.A} took ${n.T} half of everything ${n.a.he} had. ${n.T} said that ${n.o} had been paid for once already.`,
  payBackGaveUp: (f, n) => `${n.A} put a stone on ${n.o}'s grave every year, and that was all there was to do.`, payBackDead: (f, n) => `${n.T} died, and there was nobody left to pay.`,
  payBackCutShort: (f, n) => `${n.A} died still owing.`, payBackSetAside: (f, n) => `${n.A} had other things to think about by then.`, payBackElse: () => `after that it no longer mattered.`,

  magicGuarded: (f, n) => `${f.target ? n.T : 'somebody'} came ${f.trouble === 'kill' ? `to kill ${n.A}` : `to rob ${n.A}`}, and met ${f.beast} at the door.${f.hurt ? ` It took the blade meant ` +
    `for ${n.a.him}, and ${n.A} bled in the next room, and limped afterwards.` : ` They left by the way they had come, faster.`}`,
  magicTurned: (f, n) => `somebody came at ${n.A} with a knife, and it turned aside. It was ${n.T}, in another room, who fell down with the wound.${f.again ? ` By the end of the week nobody would ` +
    `live under the same roof as ${n.A}.` : ''}`,
  magicBeastDied: (f, n) => `${f.target ? `${n.T} had seen them limp on the same side, and worked it out. ${CAP(n.t.he)} did not go near ${n.A}. ${CAP(n.t.he)} poisoned ${f.beast}` : `${f.beast} ` +
    `died of old age, in the sun`}, and ${n.A} fell down dead ${f.target ? 'at supper' : 'on the same afternoon'}.`,
  magicWorn: (f, n) => (f.how === 'sleep' ? `${n.A} died of it. Nobody can go without sleep for ever.` : `${n.A} died, in the end, of a sickness that had been somebody else's.`),
};
};
