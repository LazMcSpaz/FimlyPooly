/* workings_more.js: other ways of telling the commonest workings (workings_*.js), so that one world doesn't say the same thing twice. Each takes the same facts as the sentence it stands in for.
   By row, then by sentence: want, no, didText, priceText. wants_words_magic.js counts through them. */
const { lead, num } = require('./magic_kit.js');
module.exports = {
  tieBeast: {
    want: [(f, n) => `${n.A} went over it every night: which door, which hand. ${lead(n.a.he)} wanted something in the house that would wake before ${n.a.he} did`, (f,
      n) => `the next one would be better at it. ${n.A} knew that, and wanted to be harder to kill by then`],
    no: [(f, n) => `${n.A} moved the bed against the door, and then could not get out to fetch water`, (f, n) => `${n.A} asked three friends to take turns sitting up. By the second week there was ` +
      `one friend`],
    didText: [(f, n) => `${n.A} sat out on the hillside until ${f.beast} came to see what ${n.a.he} was, and then walked home, and it came too`, (f, n) => `in the morning there was ${f.beast} ` +
      `lying across the step, and it let ${n.A} past, and nobody else`],
    priceText: [(f, n) => `${f.beast} was caught in a snare that autumn, by one leg. ${n.A} was at table, and went over sideways, and never walked straight again${f.target ?
      `. ${n.T} had seen it, and asked what else there was that ${n.t.he} ought to be told` : ''}`,
      (f, n) => `${n.A} woke with a broken foot. Somebody had rolled a stone down on ${f.beast}, for fun${f.target ? `. ${n.T} set the bone, and did not speak to ${n.a.him} while it was being ` +
        `done` : ''}`] },
  questionDead: {
    want: [(f, n) => `${n.o} had told ${n.A} that the house was ${n.a.his}, and had told ${n.T} that it was ${n.t.his}. ${n.A} wanted it said once more, with both of them in the room`],
    didText: [(f, n) => `${n.o} sat down in the old chair as if nothing had happened, and asked what all the noise was about. The house was for ${n.s(f.heir)}. ${lead(n.s(f.loser))} was packed by ` +
      `the end of the week`,
      (f, n) => `a voice came out of the chimney, with a cough in it that they both knew, and said ${n.s(f.heir)}'s name. ${n.s(f.loser)} was gone within the week`] },
  forgetDeed: {
    want: [(f, n) => `children had made a rhyme about what ${n.A} had done. ${lead(n.a.he)} could hear it from the house, and wanted it to stop being known`],
    didText: [(f, n) => `people at ${n.P} went on not liking ${n.A} for about a week, out of habit, and then could not think why`] },
  liftGrief: {
    want: [(f, n) => `${n.A} could not go into the room where ${n.o} had slept, and could not stop standing outside it. ${lead(n.a.he)} wanted it taken away`, (f,
      n) => `${n.A} heard ${n.o} on the stairs every evening at the same time, and every evening it was the wind. ${lead(n.a.he)} wanted not to mind any more`],
    didText: [(f, n) => `${n.A} opened all the windows, and whistled, and had the floors scrubbed`],
    priceText: [(f, n) => (f.cold ? `${n.A} sat with ${f.target ? `${n.a.his} ${f.tie || 'kin'} ${n.T}, who was crying,` : 'a neighbour who was crying,'} and asked after a while whether that ` +
      `would take long` : `${f.target ? `${n.a.his} ${f.tie || 'kin'} ${n.T}` : 'a neighbour'} found ${n.A} burning ${n.o}'s clothes. ${n.A} said that they had been in the way, ` +
      `and did anyone know whose they were`)] },
  killFields: {
    want: [(f, n) => `${n.A} had counted what was gone, twice. ${lead(n.a.he)} wanted them to have to count, at ${f.to}`],
    didText: [(f, n) => `at ${f.to} it came up thick and green, and they danced on the edge of it. It was black by the end of the week, down to the root`] },
  stainGuilty: { want: [(f, n) => `somebody who had come to ${n.o}'s burial, and eaten the bread, had done it. ${n.A} wanted to know which of them`] },
  hideBody: {
    want: [(f, n) => `it was ${n.A} who had done it, and ${n.o} was in the cart, under the hay. ${n.A} wanted there to be nothing for anyone to find`],
    priceText: [(f, n) => (!f.target || f.found ? `people at ${n.P} began to stop talking when ${n.A} came in` : `${n.T} woke ${n.t.his} whole house, shouting. It was ${n.o} again, sitting on the ` +
      `end of the bed, asking to be let in out of the wet`)] },
  findBuried: {
    want: [(f, n) => `${n.o} had laughed, near the end, and said that they would never find it. ${n.A} wanted to find it`],
    no: [(f, n) => `${n.A} took up the floor, board by board, and found a shoe and a good deal of straw`],
    priceText: [(f, n) => (f.sealed ? `${f.target ? `${n.T} was dead by the end of the month, of something like a cough` : `there was a cough at ${n.P} by the end of the month`}, and ${n.A} went ` +
      `back and tried to put the stone on again, and it would not fit` : f.target ? `a voice said a number in ${n.A}'s ear every night, and the number was what ` +
      `${n.o} had cheated ${n.T} out of, a long time ago. ${n.A} paid it, in the end, to the coin` : `a voice said a number in ${n.A}'s ear every night, and would not say what it was for`)] },
  loseHunters: {
    want: [(f, n) => `${n.A} could see their lamps at night, and they were nearer every night. ${lead(n.a.he)} wanted them lost`],
    no: [(f, n) => `${n.A} paid a carter to say that ${n.a.he} had gone north. The carter told them what he had been paid to say`],
    didText: [(f, n) => `a fog came down, and the hunters walked about in it for two days, calling to each other, and found ${n.a.his} last camp four times`] },
  hideHouse: {
    want: [(f, n) => `${n.A} had begun to sit facing the door, even at meals. ${lead(n.a.he)} wanted there not to be a door`],
    priceText: [(f, n) => (f.target ? `${n.a.his} ${f.tie || 'kin'} ${n.T} was married that spring, and had sent word three times. Nobody had been able to deliver it. ${n.T} supposed that ${n.A} ` +
      `had not wanted to come` : `the healer came for ${n.A} that winter, and stood in the street, and went home again`)] },
  learnDeath: {
    want: [(f, n) => `it had come for ${n.o} with no warning at all. ${n.A} looked across the table at ${n.a.his} ${n.tkin2} ${n.T}, and wanted to be warned`] },
  turnBlades: {
    want: [(f, n) => `the healer told ${n.A} that it had missed by the width of a finger. ${lead(n.a.he)} wanted more than a finger`],
    didText: [(f, n) => `${n.A} shut the knife drawer on one hand that week, hard, and looked at the hand, and there was nothing to see`],
    priceText: [(f, n) => (f.bad ? `${n.A} had a splinter that went bad, and the healer's needle bent, and then the healer's knife did` : f.target ? `there was a second try, in the street, and ` +
      `${n.A} felt nothing. ${n.a.his} ${f.tie || 'kin'} ${n.T} was at the other end of the town, buying thread, and sat down on a step and did not get up` : `it had to land somewhere, and it ` +
        `landed on a stranger`)] },
  stillField: { want: [(f, n) => `there was a field outside ${f.to} that nobody ploughed any more, because of what the plough brought up. ${n.A} wanted there to be no more of it`] },
  moveHome: {
    want: [(f, n) => `${n.A} lay and listened to the house settle, and knew that it would not stand there another year. ${lead(n.a.he)} had been born in it, and wanted to take it along`],
    priceText: [(f, n) => `${f.owner ? `${n.s(f.owner)} wanted to be paid for the field. ` : ''}there had been a row of small stones behind the house, and there was only grass behind it now. ` +
      `${f.grave ? `${n.a.his} ${f.tie || 'kin'} ${n.s(f.grave)} was under one of them, back at ${f.old}, and ${n.A} walked there every year, for as long as ${n.a.he} could walk` : `${n.A} set ` +
        `out new ones, with nobody under them`}`] },
  callHome: {
    priceText: [(f, n) => `${n.A} was asked to a wedding in the next valley, and dressed for it, and stood at the last house in the street until it got dark. It was as far as ${n.a.he} ever went ` +
      `again${f.target ? `. ${n.T} was robbed that month of half of what ${n.t.he} had, by people who would not have been there but for ${n.A}` : ''}`] },
  takeSleep: { want: [(f, n) => (f.reason === 'owed' ? `${n.A} had trusted ${n.T}, and lay awake adding it up. ${lead(n.a.he)} wanted ${n.T} to be the one who lay awake` : `${n.A} had to go by ` +
    `${n.T}'s window every evening, and the lamp was always out early. ${lead(n.a.he)} wanted that sleep spoiled until ${n.t.he} owned to it`)] },
  bringStorm: { want: [(f, n) => `from the quay at ${n.P} they could see the boats of ${f.to} go by, low in the water, with other people's goods in them. ${n.A} wanted them lower`] },
};
