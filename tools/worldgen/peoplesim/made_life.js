/* made_life.js: how it was to live with a magical thing or place, a year or two after it was made (goals_made.js tells it once, as getMadeLife). USE: by what it does. PAYS: by what it costs, and
   always
   somebody near with a name, n.T. A is whoever keeps it. */
const { lead } = require('./magic_kit.js');
const BY = { flood: [n => `${n.A} slept through the next storm`, n => `${n.A} moved the bed back down to the ground floor`], sickness: [n => `${n.A} let the children play with whoever they liked`,
  n => `${n.A} went in and out of sick houses without a thought`],
  beast: [n => `${n.A} left the herd out at night`, n => `${n.A} took the long way home through the trees, because it was prettier`], raid: [n => `${n.A} stopped barring the door at night`,
    n => `${n.A} let the children use the spears to prop up the washing`, n => `${n.A} was the only one on the street who slept`],
  siege: [n => `${n.A} planted fruit trees, which take years`, n => `${n.A} unpacked the bag that had stood by the door since the war`], kill: [n => `${n.A} went out alone again after dark`,
    n => `${n.A} sat with ${n.a.his} back to the window`], theft: [n => `${n.A} gave the second lock to a neighbour`,
    n => `${n.A} told people where the coin was kept, and enjoyed their faces`] };
const USE = {
  warns: [n => (n.price === 'sleep' ? `${n.A} moved a chair next to it` : `${n.A} learned to sleep with one ear open for it`), n => `${n.A} looked at it first thing every morning, before looking ` +
    `at anything else`], turnsAway: BY,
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
  finds: [n => `people began to come to ${n.A} about lost keys and lost brothers, and to sit in the kitchen until they were seen`, n => `${n.A} knew where everything was, and everybody, ` +
    `and it was not always welcome`],
  calls: [n => `cousins began to turn up at ${n.A}'s door, pleased to be there and not sure why they had come`, n => `${n.A} laid two more places at table, and by winter they were filled`],
  opens: [n => `${n.A} gave up using doors, and was forever being found in rooms where nobody had let ${n.a.him} in`, n => `${n.A} bought bread in one town and ate it, still warm, in another`],
  claims: [n => `${n.A} noticed that people stood up now when ${n.a.he} came in, even those who had sworn that they never would`, n => `nobody asked ${n.A} any more how ${n.a.he} had come by it`],
  dreads: [n => `people crossed the street for ${n.A}`, n => `${n.A} was let win every argument`],
  luck: [n => `${n.A} won a field at dice, and did not quite like the way it had been won`, n => `${n.A} could not lose at anything, and people stopped playing`] };
const PAYS = {
  sleep: (n, k) => [`${n.A} walked about half the night because of it, and ${n.T}, who had to be up before dawn, went to sleep somewhere else`, `${n.A} was awake at every hour, and heard ` +
    `everything, and ${n.T} had not known until then how much ${n.t.he} ` +
    `talked in ${n.t.his} sleep`, `${n.A} fell asleep at the reins in the autumn, and ` +
    `it was ${n.T} who was thrown out of the cart. ${n.T} lived, and was never again quite steady on ${n.t.his} feet`][k % 3], hearing: (n, k) => [`${n.A} was going deaf from it. ${n.T} called ` +
      `from the yard with one leg ` +
    `under a cart, and ${n.A} did not hear`, `${n.A} was going deaf from it, and had begun to shout. ${n.T} could hear ${n.a.his} half of every private thing from the far side of the yard, and so ` +
      `could the neighbours`, `${n.A} was going deaf from ` +
      `it. ${n.T} told ${n.a.him} something, once, in a low voice, that had taken a year to get up the courage for, and ${n.A} ` +
      `said, what was that`][k % 3],
  sight: (n, k) => [`${n.A} saw less every month. ${lead(n.a.he)} passed ${n.T} in the street, close enough to touch, and did not know ${n.t.him}. ${n.T} took it badly`,
    `${n.A} saw less every month. ${lead(n.a.he)} poured lamp oil on the stew, and ${n.T} ate it sooner ` +
    `than say so`][k % 2], ownLies: n => n.nextDoor ? `${n.T} sang in the mornings, and asked ${n.A}, one day, whether it carried, and ${n.A} had to say` : `${n.T} asked ${n.A} whether ${n.t.he} ` +
      `had been missed, ` +
    `and ${n.A} had to say`,
  forgotten: n => `${n.T} had to be told twice who ${n.A} was`, years: n => n.child ? `strangers began to take ${n.A} for ${n.T}'s ${n.a.he === 'she' ? 'grandmother' : 'grandfather'}, and ${n.T} ` +
    `stopped putting them right` : `strangers began to take ${n.A} for somebody of an age to have raised ${n.T}, and to say so`,
    passes: n => `the ache of it went into ${n.T}, who used to sit nearest, and who stopped sitting there`,
  dry: n => `the well that ${n.T} used ran low. ${n.T} had to walk past ${n.A}'s door for water, twice a day, and did it without a word`, barren: n => `the field next to it, which was all that ` +
    `${n.T} had, bore nothing. ${n.T} used to stand at the wall and look over`,
  hunger: (n, k) => [`${n.A} got up at night and ate what had been put by for the winter, and it was ${n.T} who went short`, `${n.T} noticed that ${n.A} looked at other people's plates, and began ` +
    `to eat standing up, in the yard`][k % 2], blows: (n, k) => !n.heavy ? [`${n.A} bruised at a touch, and it was ${n.T} who was looked at in the market for it`,
      `${n.A} came out in bruises, and told ${n.T} that it was nothing, and ${n.T} did not believe ` +
    `it, and began to watch the door`, `${n.A} could not carry anything heavy after that, and ${n.T} did it all, and said so`][k % 3] : [`${n.T} woke with bruises that nobody had given ` +
    `${n.t.him}`, `${n.T} came in from the yard with a split lip, and had been alone out there`, `${n.T} broke two fingers that winter, asleep`][k % 3],
  stay: (n, k) => [`it could not be left for a night. ${n.T} broke a leg on the far side of the bridge, and called. ${n.A} got as far as the bridge, and stood there, and went for somebody else`,
    n.wed || n.nextDoor ? null : `it could not be left for a night. The whole family went to see ${n.T} married in the next valley, and ${n.A} said that somebody had to stay with the house`,
    `it could not be left for a night. ${n.T} went to the spring fair alone, and came back with a good deal to tell, and told it to somebody else`,
    `it could not be left for a night. Word came that ${n.T} was ill at the far end of the valley, and ${n.A} sent soup`,
    n.nextDoor ? null : `it could not be left for a night. ${n.T} asked ${n.A} to come away and live by the sea, as they had always said they would, and ${n.A} found one reason after ` +
      `another`].filter(Boolean)[k % (n.nextDoor ? 3 : n.wed ? 4 : 5)],
      lostWay: n => `it had begun to cost ${n.a.him} the way home. ${n.A} went out to meet ` +
    `${n.T} on the road, and was found two days later in the wrong ` +
    `valley, still going`,
  othersCome: n => `a stranger came to the door, quite sure that he lived there. ${n.T} gave him supper to be rid of him, and he came every week after that`, noOther: n => `${n.A} would not put ` +
    `it down, even at table, and ${n.T} stopped coming to eat`,
  childless: n => `a child was born to the family that winter, and did not thrive. ${n.T} asked ${n.A} to throw the thing in the river, and ${n.A} did not`, temper: n => `${n.A} shouted at ${n.T} ` +
    `over a spoon, and the two of them did not speak for a year`,
  badEnd: n => `${n.T} had dreams about it, always the same one, and would not tell ${n.A} who was in it`,
  promise: n => n.nextDoor ? `${n.A} had once told ${n.T}, over the wall, that ${n.t.he} could have the garden. ${n.A} bought vegetables from then on` : `${n.A} had once told ${n.T}, as a joke, ` +
    `that ${n.t.he} could have the good bed. ${n.A} slept on the floor from then on`, fortune: n => `${n.T} had a barn burn down, and then a ` +
    `cart go over, and then a tooth go bad, all in one season. ${n.T} was the best friend that ${n.A} had` };
/* a year or two on: they give it up for the sake of the one it was hard on, or they keep it */
const BACK = { flood: 'lay awake listening to the rain again', sickness: 'went back to counting coughs', beast: 'went back to counting the herd at night', raid: 'barred the door again',
  siege: 'packed the bag again, and stood it by the door', kill: 'sat facing the door again',
  theft: 'bought another lock', hunger: 'went back to counting the sacks' };
const { ruin } = require('./made_data.js');
const chose = (f, n) => { const K = n.v(60), any2 = (f, l) => l[Math.floor(K / 2) % l.length], k = K % 3, rid = f.isPlace ? `${ruin(f.form, f.thing)}` : [`threw ${f.thing} in ` +
  `the river`, `buried ${f.thing} under the road`,
  `put ${f.thing} in the fire`][k];
  if (!f.kept) return [`${n.T} did not ask for anything. ${n.A} ${rid} all the same, and ${BACK[f.kind] || 'went back to how things had been'}.`, `${n.T} asked ${n.A}, once, to be rid of it. ` +
    `${n.A} ${rid} that same day. After that ${n.a.he} ${BACK[f.kind] || 'had to manage without'}, and said that it was the better bargain.`,
    `${n.A} lay awake over it, and in the morning ${n.a.he} ${rid}. Nobody had asked ${n.a.him} to. ${n.T} looked for it for two days before ${n.t.he} understood.`,
    `${n.T} said nothing about it, and had begun to look tired. ${n.A} ${rid}, and told people that it had been stolen.`,
    `${n.A} ${rid}. ${n.T} asked why, and ${n.A} said that it had stopped working. It had not.`][K % 5];
  if (f.to) return `${n.T} asked ${n.A} to choose. ${n.A} thought about it for a week, and kept ${f.thing}, and ${n.T} went to live at ${f.to}.`;
  return [`${n.T} asked ${n.A} to be rid of it. ${n.A} said that ${n.T} had forgotten what it was like before. ${f.kin && !/^(noOther|hunger)$/.test(f.price) ? any2(f,
    ['They went on eating at the same table, and did not look up', `${n.T} did not ask again, and ${n.A} noticed that`, `They did not ` +
    `quarrel. It would have been better`]) : f.kin ? `After that they were polite to each other` : `They had ` +
    `been neighbours for a long time, and that was the last that they said to each other about anything`}.`,
    `${n.T} told ${n.A} to keep it. They both knew what it was for, and ${n.T} had been there too.`,
    any2(f, [`${n.A} offered to be rid of it. ${n.T} thought about it, and said no, and did not say it kindly.`, `${n.A} asked ${n.T} whether to be rid of it. ${n.T} said that it was a fine time ` +
      `to ask.`,
      `${n.A} had it half out of the door when ${n.T} said to leave it. Neither of them was happy about it.`.replace(f.isPlace ? /had it half out of the door/ : /$^/, 'had the spade in hand'),
        `${n.T} and ${n.A} talked about ` +
      `it all one night, and in the morning it was still there.`])].filter((x, i) => i !== 1 || f.was)[K % (f.was ? 3 : 2)]; };
/* the sentence: n the names, f the fact, k which of the wordings */
const PLACE = [n => `${n.A} took to going there every evening, and stayed longer each time`, n => `${n.A} swept round it every morning, and would let nobody else do it`,
  n => `people began to come from other towns to see it, and ${n.A} had to put up a gate`];
const lived = (f, n, k) => { const u = f.isPlace && !/^(turnsAway|warns|feeds|heals)$/.test(f.quality) ? PLACE : USE[f.quality], l = Array.isArray(u) ? u : u[f.kind] || u.raid;
  const pays = PAYS[f.price](n, k), next = `${n.T}, who lived next door,`;
  return `${l[k % l.length]({ ...n, price: f.price })}. But ${f.nextDoor ? pays.replace(new RegExp(n.T.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + "(?!['’,])"), next) : pays}.`; };
module.exports = { lived, chose };
