/* wants_words_covet.js: the sentences for wanting what somebody else has had made (wants_covet.js), and for what the heirs do with it (goals_made.js, getMadeLeft). Read by wants_words_made.js. */
const { ruin } = require('./made_data.js');
module.exports = ({ CAP, any, num }) => {
const ago = f => { const d = f.y - f.lostY; return d <= 0 ? 'that same year' : d === 1 ? 'the year before' : `${['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven',
  'twelve'][d] || d} years before`; };
/* w: who was lost, as "his brother X"; t: how long ago */
const HAD = { flood: (w, t) => `had lost ${w} to the water ${t}`, sickness: (w, t) => `had buried ${w} ${t}, and knew what the first cough sounded like`, kill: (w,
  t) => `had buried ${w} ${t}, with a knife wound ` +
  `that nobody had answered for`, beast: (w, t) => `had gone out with a lamp ${t} to look for ${w}, and had been the one who found what the beasts left`, siege: (w,
    t) => `had lost ${w} at the walls ${t}`,
  theft: (w, t) => `had been robbed ${t}` };
const led = f => ({ Ask: 'having asked once already, ', Buy: 'with the coin still in hand, ' }[f.after] || ''), asked = f => (f.isPlace ? 'to be let in' : 'for the use of it');
return {
  covetWanted: (f, n) => { const left = f.dear ? `${f.dearIs ? `${n.a.his} ${f.dearIs} ` : ''}${n.s(f.dear)}` : null, who = f.other ? `${n.akin ? `${n.a.his} ${n.akin} ` : ''}${n.o}` : '';
    return `${n.A} ${HAD[f.reason](who, ago(f))}${left ? `. ${CAP(n.a.he)} had ${left} left` : ''}. Word of ${f.thing} got as far as ${n.a.him}. ${f.isPlace ? `${CAP(n.a.he)} wanted to be let in ` +
      `there`
      : any(n, [`${CAP(n.a.he)} wanted it more than ${n.T} could possibly need it`, `${CAP(n.a.he)} wanted it, and did not think of it as ${n.T}'s`])}.`; },
  covetAskOk: (f, n) => `${led(f)}${n.A} went to ${n.T}'s door and asked ${asked(f)}. ${f.isPlace ? any(n, [`${n.T} looked at who was standing there, and moved aside.`,
    `${n.T} said to come at night, when there ` +
    `was nobody to see and ask for the same.`]) : any(n, [`${n.T} lent it for the winter. In the spring ${n.A} did not bring it back, and ${n.T} did not ask.`,
      `${n.T} put it into ${n.a.his} hands, price and ` +
    `all, and looked ten years younger.`])}`,
  covetAskNo: (f, n) => `${n.A} went to ${n.T}'s door and asked ${asked(f)}. ${any(n, [`${n.T} said that after the first one there would be a hundred.`, `${n.T} asked who would look after ` +
    `${n.t.his} own in the ` +
    `meantime.`, `${n.T} was sorry, and said so, and shut the door.`])}`,
  covetBuyOk: (f, n) => `${led(f)}${n.A} put ${num(f.amount)} coin on the table, which was half of everything ${n.a.he} had. ${f.isPlace ? `${n.T} counted it, and let ${n.a.him} in.` : `${n.T} ` +
    `took it, and ` +
    `${f.thing} changed hands, with what it cost.`}`,
  covetBuyNo: (f, n) => `${led(f)}${n.A} put ${num(f.amount)} coin on the table, which was half of everything ${n.a.he} had. ${any(n, [`${n.T} pushed it back across.`,
    `${n.T} said that ${n.t.he} had not been able ` +
    `to put a price on it either.`])}`,
  covetStealOk: (f, n) => `${led(f)}${n.A} went in through ${n.T}'s window and took it, and left the coin for it on the sill.`.replace(', and left the coin for it on the sill', any(n, ['',
    ', and closed the ' +
    'window again so that the rain would not get in'])),
  covetStealNo: (f, n) => `${led(f)}${n.A} went in through ${n.T}'s window, and was still holding ${f.thing} when ${n.T} came in with a light.`,
  covetGaveUp: (f, n) => any(n, [`${n.A} let it be, and after that could not pass ${n.T}'s house without counting who was inside.`, `${n.A} let it be.`]),
  covetLate: (f, n) => `before ${n.A} could try again ${n.T} was dead, and ${f.thing} had gone to somebody else.`,
  covetCutShort: (f, n) => `${n.A} died without it.`, covetSetAside: (f, n) => `it had to wait, and by then nobody spoke of it.`, covetElse: (f, n) => `by the time ${n.A} could try again, ${n.T} ` +
    `no longer had it.`,
  getMadeLeft: (f, n) => { const H = f.fell ? `with ${n.o} gone, ` : `${n.o} died still keeping it. After that `, rid = `${ruin(f.form, 'it')}`;
    return H + (f.broke ? any(n, [`${f.thing} came to ${n.A}, who ${f.isPlace ? rid + ' before the year was out' : `put it in the ground with ${n.ob.him}`}, and told the rest of the family ` +
      `afterwards.`,
      `${f.thing} came to ${n.A}. ${CAP(n.a.he)} had seen what it cost, and ${f.isPlace ? rid : 'took an axe to it'}, and slept well.`])
      : any(n, [f.fell ? `${f.thing} came to ${n.A}, who knew exactly what it was, and took it.` : `${f.thing} came to ${n.A}. Nobody had told ${n.a.him} what it cost, and now there was nobody to ` +
        `ask.`, `${f.thing} came to ${n.A}, who said that ${n.a.he} would be rid of it by ` +
        `the spring, and in the ` +
        `spring ${f.isPlace ? 'put up a fence round it' : 'moved it nearer to the bed'}.`, `${n.A} kept ${f.thing}. It was not because of what it did. It was because ${n.ob.he} had been so proud ` +
          `of it.`,
      `${n.A} found ${f.thing} just as it had been left, and sat with it for a while, and then did everything that ${n.ob.he} used to do.`,
      f.young ? `${f.thing} came to ${n.A}, who had wanted it since childhood, and was sorry to have got it.` : `${f.thing} came to ${n.A}, who had asked for anything but that.`])); },
}; };
