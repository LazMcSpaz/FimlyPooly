/* made_life.js: how it was to live with a magical thing or place, a year or two after it was made (goals_made.js tells it once, as getMadeLife). USE: by what it does. PAYS: by what it costs, and
   always
   somebody near with a name, n.T. A is whoever keeps it. */
const { lead } = require('./magic_kit.js');
const BY = { flood: [n => `${n.A} slept through the next storm`, n => `${n.A} moved the bed back down to the ground floor`], sickness: [n => `${n.A} let the children play with whoever they liked`,
  n => `${n.A} went in and out of sick houses without a thought`],
  beast: [n => `${n.A} left the herd out at night`, n => `${n.A} took the long way home through the trees, because it was prettier`], raid: [n => `${n.A} stopped barring the door at night`,
    n => `${n.A} sold the spears`, n => `${n.A} was the only one on the street who slept`],
  siege: [n => `${n.A} planted fruit trees, which take years`, n => `${n.A} unpacked the bag that had stood by the door since the war`], kill: [n => `${n.A} went out alone again after dark`,
    n => `${n.A} sat with ${n.a.his} back to the window`], theft: [n => `${n.A} gave the second lock to a neighbour`,
    n => `${n.A} told people where the coin was kept, and enjoyed their faces`] };
const USE = {
  warns: [n => `${n.A} learned to sleep with one ear open for it`, n => `${n.A} looked at it first thing every morning, before looking at anything else`], turnsAway: BY,
  heals: [n => `people began to come to ${n.A} with their sick, at all hours`, n => `${n.A} used it for everything, down to splinters`], feeds: [n => `${n.A} always had something to put on the ` +
    `table, and the neighbours noticed`, n => `${n.A} stopped counting the sacks`],
  strikes: [n => `${n.A} took to carrying it on market days, where everyone could see`, n => `people began to agree with ${n.A} about things`], hides: [n => `${n.A} walked through the whole ` +
    `market one morning and nobody said a word to ${n.a.him}`,
    n => `${n.A} stood in a room where people were talking about ${n.a.him}, and heard all of it`], holds: [n => `${n.A} left the door open all that summer, to see what would happen, and nothing ` +
      `did`, n => `neighbours began to ask ${n.A} to look after things for them`],
  reveals: [n => `${n.A} brought it out when there were guests. After a while there were fewer guests`, n => `${n.A} took it along to the market, and learned a good deal about the price of ` +
    `cloth`], compels: [n => `${n.A} used it once on ${n.a.his} own family, over a small thing, and was sorry to have asked`,
    n => `${n.A} got the truth out of four people with it, and none of it was about what ${n.a.he} had wanted to know`], remembers: [n => `${n.A} sat down with it every evening, as soon as the ` +
      `lamps were lit`, n => `${n.A} stopped going to the grave, since there was no need`],
  luck: [n => `${n.A} won a field at dice, and did not quite like the way it had been won`, n => `${n.A} could not lose at anything, and people stopped playing`] };
const PAYS = {
  sleep: (n, k) => [`${n.A} walked about half the night because of it, and ${n.T}, who had to be up before dawn, went to sleep somewhere else`, `${n.A} fell asleep at the reins in the autumn, and ` +
    `it was ${n.T} who was thrown out of the cart. ${n.T} lived, and was never again quite steady on ${n.t.his} feet`][k % 2], hearing: (n, k) => [`${n.A} was going deaf from it. ${n.T} called ` +
      `from the yard with one leg ` +
    `under a cart, and ${n.A} did not hear`, `${n.A} was going deaf from it. ${n.T} told ${n.a.him} something, once, in a low voice, that had taken a year to get up the courage for, and ${n.A} ` +
      `said: what?`][k % 2],
  sight: (n, k) => [`${n.A} saw less every month. ${lead(n.a.he)} passed ${n.T} in the street, close enough to touch, and did not know ${n.t.him}. ${n.T} took it badly`,
    `${n.A} saw less every month. ${lead(n.a.he)} poured lamp oil on the stew, and ${n.T} ate it sooner ` +
    `than say so`][k % 2], ownLies: n => `${n.T} asked ${n.A} whether ${n.t.he} had been missed, ` +
    `and ${n.A} had to say`,
  forgotten: n => `${n.T} had to be told twice who ${n.A} was`, years: n => `strangers began to take ${n.A} for somebody of an age to have raised ${n.T}, and to say so`,
    passes: n => `the ache of it went into ${n.T}, who used to sit nearest, and who stopped sitting there`,
  dry: n => `the well that ${n.T} used ran low. ${n.T} had to walk past ${n.A}'s door for water, twice a day, and did it without a word`, barren: n => `the field next to it, which was all that ` +
    `${n.T} had, bore nothing. ${n.T} used to stand at the wall and look over`,
  hunger: (n, k) => [`${n.A} got up at night and ate what had been put by for the winter, and it was ${n.T} who went short`, `${n.T} noticed that ${n.A} looked at other people's plates, and began ` +
    `to eat standing up, in the yard`][k % 2], blows: (n, k) => [`${n.T} woke with bruises that nobody had given ` +
    `${n.t.him}`, `${n.T} came in from the yard with a split lip, and had been alone out there`, `${n.T} broke two fingers that winter, asleep`][k % 3],
  stay: (n, k) => [`it could not be left for a night. ${n.T} broke a leg on the far side of the bridge, and called. ${n.A} got as far as the bridge, and stood there, and went for somebody else`,
    `it could not be left for a night. The whole family went to see ${n.T} married in the next valley, and ${n.A} said that somebody had to stay with the house`,
    `it could not be left for a night. ${n.T} asked ${n.A} to come away and live by the sea, as they had always said they would, and ${n.A} found one reason after another`][k % 3],
      lostWay: n => `it had begun to cost ${n.a.him} the way home. ${n.A} went out to meet ` +
    `${n.T} on the road, and was found two days later in the wrong ` +
    `valley, still going`,
  othersCome: n => `a stranger came to the door, quite sure that he lived there. ${n.T} gave him supper to be rid of him, and he came every week after that`, noOther: n => `${n.A} would not put ` +
    `it down, even at table, and ${n.T} stopped coming to eat`,
  childless: n => `a child was born to the family that winter, and did not thrive. ${n.T} asked ${n.A} to throw the thing in the river, and ${n.A} did not`, temper: n => `${n.A} shouted at ${n.T} ` +
    `over a spoon, and the two of them did not speak for a year`,
  promise: n => `${n.A} had once told ${n.T}, as a joke, that ${n.t.he} could have the good bed. ${n.A} slept on the floor from then on`, fortune: n => `${n.T} had a barn burn down, and then a ` +
    `cart go over, and then a tooth go bad, all in one season. ${n.T} was the best friend that ${n.A} had` };
/* a year or two on: they give it up for the sake of the one it was hard on, or they keep it */
const BACK = { flood: 'lay awake listening to the rain again', sickness: 'went back to counting coughs', beast: 'went back to counting the herd at night', raid: 'barred the door again',
  siege: 'packed the bag again, and stood it by the door', kill: 'sat facing the door again',
  theft: 'bought another lock', hunger: 'went back to counting the sacks' };
const chose = (f, n) => { const k = f.id % 3, rid = f.isPlace ? `pulled ${f.thing} down` : [`threw ${f.thing} in the river`, `buried ${f.thing} under the road`,
  `put ${f.thing} in the fire`][k];
  if (!f.kept) return [`${n.T} did not ask for anything. ${n.A} ${rid} all the same, and ${BACK[f.kind] || 'went back to how things had been'}.`, `${n.T} asked ${n.A}, once, to be rid of it. ` +
    `${n.A} ${rid} that same day. After that ${n.a.he} ${BACK[f.kind] || 'had to manage without'}, and said that it was the better bargain.`,
    `${n.A} ${rid}. ${n.T} asked why, and ${n.A} said that it had stopped working. It had not.`][f.id % 3];
  if (f.to) return `${n.T} asked ${n.A} to choose. ${n.A} thought about it for a week, and kept ${f.thing}, and ${n.T} went to live at ${f.to}.`;
  return [`${n.T} asked ${n.A} to be rid of it. ${n.A} said that ${n.T} had forgotten what it was like before. ${f.kin ? 'They went on eating at the same table, and did not look up' : `They had ` +
    `been neighbours for a long time, and that was the last that they said to each other about anything`}.`,
    `${n.T} told ${n.A} to keep it. They both knew what it was for, and ${n.T} had been there too.`,
    `${n.A} offered to be rid of it. ${n.T} thought about it, and said no, and did not say it kindly.`].filter((x, i) => i !== 1 || f.was)[f.id % (f.was ? 3 : 2)]; };
/* the sentence: n the names, f the fact, k which of the wordings */
const PLACE = [n => `${n.A} took to going there every evening, and stayed longer each time`, n => `${n.A} swept round it every morning, and would let nobody else do it`,
  n => `people began to come from other towns to see it, and ${n.A} had to put up a gate`];
const lived = (f, n, k) => { const u = f.isPlace && !/^(turnsAway|warns|feeds|heals)$/.test(f.quality) ? PLACE : USE[f.quality], l = Array.isArray(u) ? u : u[f.kind] || u.raid;
  return `${l[k % l.length](n)}. But ${PAYS[f.price](n, k)}.`; };
module.exports = { lived, chose };
