/* wants_words_trade.js: the sentences for debts and rivals (wants_trade.js) and for secrets (wants_secret.js).
   Read by wants_words.js, which hands over its own small helpers, so both files speak with one voice. */
module.exports = ({ CAP, any, num, led }) => {
/* ---- debts and rivals (wants_trade.js), secrets (wants_secret.js) ---- */
const AFTERD = { Work: () => `no nearer to it,`, Kin: () => `with no help from family,`, Time: () => `with the day named,`, Dice: n => `owing more than before,`,
  Match: () => `with that door shut,`, Run: () => '' };
const AFTERC = { Learn: n => `refused,`, Watch: n => `shamed but not cured of it,`, Bench: () => `with nothing to show for it,`, Far: n => `home again and no wiser,`,
  Stuff: () => `with the coin spent,` };
const AFTERQ = { Pay: n => `with coin no use,`, Swear: n => `not trusting to that,`, Threat: () => '', Leave: () => '', Own: () => '' };
const OWED = {
  venture: (c, n) => `More than that was gone: ${c} coin of it had been borrowed from ${n.T}, with ${n.A}'s house to stand for it`, dice: (c,
    n) => `The stake had been borrowed from ${n.T}, ${c} coin, with ${n.A}'s house to stand for it`,
  carts: (c, n) => `${n.A} had filled the carts with ${c} coin borrowed from ${n.T}, with the house to stand for it`, boat: (c,
    n) => `${n.A} had fitted out the boat with ${c} coin borrowed from ${n.T}, with the house to stand for it` };
const made = f => (f.piece ? f.piece.replace(/^an? /, 'the ').replace(/^the (piece|masterwork) of .*/, 'the piece') : 'the piece');
return {
  clearDebtWanted: (f, n) => (f.reason === 'bread' ? `${n.A} borrowed ${num(f.owed)} coin from ${n.T} for bread and seed, with the house to stand for it`
    : OWED[f.reason](num(f.owed), n))
    + any(n, [`. ${CAP(n.a.he)} wanted to be clear of it before the day came.`, `. ${CAP(n.a.he)} had put a thumb to a paper that said so, and wanted it back.`]),
  clearDebtWorkOk: (f, n) => `${led(AFTERD, f, n)}${n.A} ${any(n, [`hired out at the quarry, and brought ${n.T} half of it in a sack`,
    `worked ${n.T}'s own fields through the summer, and half of it was struck off`, `carried other people's loads over the pass until half of it was paid`])}.`,
  clearDebtWorkNo: (f, n) => `${led(AFTERD, f, n)}${n.A} ${any(n, [`hired out at the quarry, and was carried home from it in the second month`,
    `took work on the boats, and was paid off short at the end of the season`])}.`,
  clearDebtKinOk: (f, n) => `${led(AFTERD, f, n)}${n.A} went to ${n.a.his} ${n.akin || 'kin'} ${n.o} at ${n.to}, who lent what ${n.ob.he} had and asked for nothing in writing.`,
  clearDebtKinNo: (f, n) => `${led(AFTERD, f, n)}${n.A} went to ${n.a.his} ${n.akin || 'kin'} ${n.o} at ${n.to}, who ${any(n, ['gave a meal and a great deal of advice',
    'said there was nothing to lend, in front of a full barn', `had lent to ${n.a.him} before, and said so`, 'wept, and had less than anyone'])}.`,
  clearDebtTimeOk: (f, n) => `${led(AFTERD, f, n)}${n.A} asked ${n.T} for another year, and was given it.`,
  clearDebtTimeNo: (f, n) => `${led(AFTERD, f, n)}${n.A} asked ${n.T} for another year. ${any(n, [`${n.T} named the day instead.`, `${n.T} said that everyone asked for another year.`])}`,
  clearDebtDiceOk: (f, n) => `${led(AFTERD, f, n)}${n.A} put what was left on the dice, and got up from the table with all of it.`,
  clearDebtDiceNo: (f, n) => `${led(AFTERD, f, n)}${n.A} put what was left on the dice, and lost it.`,
  clearDebtMatchOk: (f, n) => `${led(AFTERD, f, n)}${n.T} offered to call it settled if ${n.A}'s ${n.akin || 'child'} ${n.o} would marry ${n.s(f.match)}. ${n.o} said yes, and never said ` +
    `whether it was for the debt.`,
  clearDebtMatchNo: (f, n) => `${led(AFTERD, f, n)}${n.T} offered to call it settled if ${n.A}'s ${n.akin || 'child'} ${n.o} would marry ${n.s(f.match)}. ${n.o} asked ${n.A} what ${n.ob.he} ` +
    `was worth by the pound, and would not.`,
  clearDebtRunOk: (f, n) => `${led(AFTERD, f, n)}${n.A} ${f.house ? 'and the household were' : 'was'} gone one morning, with the fire still warm. ${f.house ? 'They'
    : CAP(n.a.he)} got as far as ${n.to}, and stayed. ${n.T} was left with an empty house.`,
  clearDebtRunNo: (f, n) => `${led(AFTERD, f, n)}${n.A} tried to slip away to ${n.to} by night. ${n.T} was waiting at the bridge.`,
  clearDebtPaid: (f, n) => any(n, [`${n.T} burned the paper in front of ${n.a.him}, and ${n.a.he} walked home and barred ${n.a.his} own door.`,
    `${n.A} had the paper back, and nailed it up over the door.`,
    `that was the last of it. ${n.T} shook ${n.a.his} hand, and ${n.a.he} went home and slept for two days.`]),
  clearDebtSeized: (f, n) => `the day came, and ${n.T} took the house. ${n.had ? `${n.A} and the ${n.many ? 'children' : 'child'} moved into two rooms behind the tannery.` : any(n,
    [`${n.A} slept that winter in a neighbour's loft, in sight of ${n.a.his} own chimney.`, `${n.A} handed over the key and would not look back at it.`])}`,
  clearDebtForgotten: (f, n) => `${n.T} died, and nobody came asking for the coin. ${n.A} waited a long time for the knock.`,
  clearDebtCutShort: (f, n) => `${n.A} died still owing it.`, clearDebtGaveUp: (f, n) => `${n.A} could think of nothing more to try.`,

  beBestWanted: (f, n) => ({ seen: any(n, [`${n.A} went back three times to look at ${made(f)} ${n.T} had made, and wanted to make something nobody would look past to see ${n.T}'s`,
    `${n.A} had thought well of ${n.a.his} own ${f.craft} until then, and wanted to make something better than ${n.T} had`]),
    kin: `${n.A} had grown up hearing how good ${n.T} was, and wanted, once, to make something better`, outdone: any(n,
      [`${n.T}'s work was spoken of now where ${n.A}'s had been, and ${n.A} wanted that back`, `${n.A} smiled and said it was fine work, and lay awake. ${CAP(n.a.he)} wanted to make ` +
        `something finer`]),
    again: `${n.A} could not leave it there, and wanted one more try at ${n.T}`, robbed: `${n.A} had made it, and had to hear ${n.T} praised for it. ${CAP(n.a.he)} wanted to make another so ` +
      `good that nobody could mistake whose it was` }[f.reason] + '.'),
  beBestLearnOk: (f, n) => `${led(AFTERC, f, n)}${n.A} ${any(n, [`swallowed ${n.a.his} pride and asked ${n.T} to teach ${n.a.him}`,
    `went to ${n.T}'s door with ${n.a.his} sleeves already rolled up`, `offered to sweep ${n.T}'s floor for a year`])}. ${n.T} taught ${n.a.him} everything but the last step, and said so.`,
  beBestLearnNo: (f, n) => `${led(AFTERC, f, n)}${n.A} swallowed ${n.a.his} pride and asked ${n.T} to teach ${n.a.him}. ${any(n,
    [`${n.T} said there was nothing to teach, it was only practice.`, `${n.T} closed the shutters.`])}`,
  beBestWatchOk: (f, n) => `${led(AFTERC, f, n)}${n.A} ${any(n, [`stood in the lane behind ${n.T}'s workshop for eleven nights with an eye to a crack in the boards`,
    `bought a piece of ${n.T}'s through a cousin and took it apart on the kitchen table`, `got ${n.T}'s boy talking over a jug`])}, and learned what ${n.a.he} had come for.`,
  beBestWatchNo: (f, n) => `${led(AFTERC, f, n)}${n.A} put an eye to a crack in the boards of ${n.T}'s workshop, and found ${n.T} looking back.`,
  beBestBenchOk: (f, n) => `${led(AFTERC, f, n)}${n.A} ${any(n, ['shut the door and worked through the winter, and broke more than was kept',
    `worked until the lamp oil cost more than the food, and ${n.a.his} hands began to know it`])}.`,
  beBestBenchNo: (f, n) => `${led(AFTERC, f, n)}${n.A} shut the door and worked through the winter, and ${any(n, ['threw all of it in the river', 'had nothing that was not a copy'])}.`,
  beBestFarOk: (f, n) => `${led(AFTERC, f, n)}${n.A} went to ${n.to}, where it was done another way, and came back with a notebook nobody else could read.`,
  beBestFarNo: (f, n) => `${led(AFTERC, f, n)}${n.A} went to ${n.to}, where it was done another way, and found that it was done worse.`,
  beBestStuffOk: (f, n) => `${led(AFTERC, f, n)}${n.A} spent ${num(f.amount)} coin on the best stuff there was to work with, and it made a difference.`,
  beBestStuffNo: (f, n) => `${led(AFTERC, f, n)}${n.A} spent ${num(f.amount)} coin on the best stuff there was to work with, and spoiled it.`,
  beBestWon: (f, n) => `${any(n, [`the two pieces were laid side by side on market day, and ${n.o} was asked to choose`,
    `${n.A} set the finished piece down in front of ${n.o}, next to ${n.T}'s, and said nothing`, `${n.o} had sent ${n.T}'s work back twice that year, and asked to see what ${n.A} ` +
      `had`])}. ${CAP(n.ob.he)} chose ${n.A}'s. ${f.near
    ? `${n.T} asked to see how it was done, and by spring they were sharing a workshop.` : `${n.T} went home without a word.`}`,
  beBestLost: (f, n) => `${any(n, [`the two pieces were laid side by side on market day, and ${n.o} was asked to choose. ${CAP(n.ob.he)} took a long time over it, and chose ${n.T}'s`,
    `${n.A} brought the finished piece to ${n.o}, who turned it over, praised it, and put it on the shelf behind ${n.T}'s`])}.`,
  beBestGaveUp: (f, n) => any(n, [`${n.A} went back to making plain things that sold.`, `${n.A} put the tools away, and was easier to live with.`]),
  beBestAlone: (f, n) => `${n.T} died. ${n.A} found that there was nobody left to show it to.`, beBestCutShort: (f, n) => `${n.A} died with the thing half made on the bench.`,

  keepQuietWanted: (f, n) => `${{ kill: `it was ${n.A} who had done it${f.passed ? `, having been passed over for ${n.s(f.victim)}` : ''}`, theft: `it was ${n.A} who had taken it`,
    affair: `they had not been as careful as they thought` }[f.deed]}, and ${n.T} ${{ kill: ['had seen ' + n.a.him + ' washing at the trough',
      'had passed ' + n.a.him + ' in the lane that night', 'had found the knife'],
    theft: ['had seen the sack', 'had passed ' + n.a.him + ' in the lane that night', 'knew what ' + n.a.he + ' earned, and what ' + n.a.he + ' had been spending'],
      affair: ['had seen them', 'had carried one letter too many', 'had the room below'] }[f.deed][f.seen]}. ${n.A} wanted it kept from ${f.orel ? `${n.a.his} ${f.orel} ${n.o}` : n.o}.`,
  keepQuietPayOk: (f, n) => `${led(AFTERQ, f, n)}${n.A} gave ${n.T} ${num(f.amount)} coin, and nothing was said about what it was for.`,
  keepQuietPayNo: (f, n) => `${led(AFTERQ, f, n)}${n.A} held out ${num(f.amount)} coin. ${n.T} ${any(n, ['looked at it and walked on', 'asked whether that was the price of it, and laughed',
    `said ${n.t.he} would sooner have the truth told than be paid`])}.`,
  keepQuietThreatOk: (f, n) => `${led(AFTERQ, f, n)}${n.A} ${any(n, [`told ${n.T} what happened to people who talked, and ${n.T} did not talk, then or ever`,
    `walked home beside ${n.T} one evening without a word, as far as the door. ${n.T} understood, and never told it`])}.`,
  keepQuietThreatNo: (f, n) => `${led(AFTERQ, f, n)}${n.A} told ${n.T} what happened to people who talked. It was the wrong thing to say to ${n.T}.`,
  keepQuietSwearOk: (f, n) => `${led(AFTERQ, f, n)}${n.A} told ${n.T} all of it, and why. ${n.T} was quiet for a while, and then said that nobody would hear it from ${n.t.him}. Nobody did.`,
  keepQuietSwearNo: (f, n) => `${led(AFTERQ, f, n)}${n.A} ${any(n, [`told ${n.T} all of it, and why. ${n.T} said ${n.t.he} would have to think`,
    `asked ${n.T}, as one neighbour to another, to have seen nothing. ${n.T} asked how ${n.a.he} would feel in ${n.o}'s place`,
      `began to explain to ${n.T}, and ${n.T} put up a hand and did not want to hear it`])}.`,
  keepQuietLeaveOk: (f, n) => `${led(AFTERQ, f, n)}${n.A} sold up and moved to ${n.to}, where nobody knew any of them.`,
  keepQuietLeaveNo: (f, n) => `${led(AFTERQ, f, n)}${n.A} packed to leave for ${n.to}, and could not think of a reason to give.`,
  keepQuietOwnOk: (f, n) => `${led(AFTERQ, f, n)}${n.A} went to ${n.o} and said it, before anyone else could. ${f.forgiven
    ? `${n.o} did not speak for a long time, and then asked ${n.a.him} to sit down.` : `${n.o} told ${n.a.him} to get out.`}`,
  keepQuietOwnNo: (f, n) => `${led(AFTERQ, f, n)}${n.A} went to ${n.o} to say it, and talked about the weather.`,
  keepQuietOut: (f, n) => `${f.paid ? `${n.T} came back for more, and was refused, and told it` : `${n.T} told it`}${any(n, [' at the well', ' over a cup too many',
    ''])}. By evening ${n.o} knew, and so did everyone at ${n.P}.${f.back > 0 ? ` ${n.A} had to hand back ${num(f.back)} coin of it in the open street.` : f.driven
      ? ` ${n.A} was put out of the gate with what ${n.a.he} could carry, and went to ${f.driven}.` : ''}`,
  keepQuietSafe: (f, n) => `${n.T} died, and it died with ${n.t.him}. ${n.A} stood at the back at the burial.`, keepQuietElse: (f, n) => `${f.teller && f.teller !== f.actor
    && f.teller !== f.target ? `it was not ${n.T} who told it in the end, but ${n.s(f.teller)}` : f.teller === f.target ? `${n.T} told it after all`
      : `it came out without ${n.T}'s help`}. ${n.o} came to the door that evening, and ${n.A} did not pretend.`,
  keepQuietGaveUp: (f, n) => `${n.A} stopped asking, and waited for it to come out. Every knock at the door was ${n.T}.`, keepQuietCutShort: (f, n) => `${n.A} died with it still untold.`,
};
};
