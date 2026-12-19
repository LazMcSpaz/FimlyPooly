// Life goals: what people want for themselves, as data. Read by goals_lives.js (the engine) and words_more.js (the sentences).
// Each goal:
//   key, theme      name and theme (for the variety report)
//   who(p, c)       may this person take it up (c = helpers)
//   rate            chance per season of taking it up unprompted (most goals have none: they come from something that happened)
//   from            { verb: (fact, c) => ({ p, target, other, what }) }  what happened that makes someone want this
//   stages          in order; each stage picks one outcome (weight w(c) or p) and writes one fact
//     out: { id, p | w(c), text, size, then: 'next' | 'done' | <stage index>, fx(c) }
//   text: {a} the doer with their people, {A} the doer, {t} the target, {o} the other, {p} the place, {w} the what
// Rule: nothing here invents the past; goals start from facts in the log, and their own steps are new events.
const V = (p, k) => (p && p.vals ? p.vals[k] || 1 : 1);
const L = [];
const goal = d => L.push(d);

// ---------------- family and home ----------------
goal({ key: 'restoreHouse', theme: 'family & home', who: (p, c) => c.grown(p),
  from: { estateSold: (f, c) => { const a = c.P(f.actor); const k = a && a.children.map(c.P).filter(x => x && !x.died && c.grown(x))[0];
    return k && { p: k, target: a.id, what: 'the land ' + c.P(f.actor).name + ' sold' }; } },
  stages: [
    { out: [{ id: 'Vow', p: 1, text: '{a} swore to buy back {w}.', then: 'next' }] },
    { cool: 8, out: [
      { id: 'Saved', w: c => V(c.a, 'order'), text: '{A} put by enough over the years to buy back {w}.', size: 3, then: 'next', fx: c => c.rep(c.a, 2) },
      { id: 'Gambled', w: c => 2 - V(c.a, 'order'), text: '{A} tried to win the money for {w} at dice and lost what little there was.', then: 'next', fx: c => c.coin(c.a, -.8) },
      { id: 'Borrowed', p: .6, text: '{A} borrowed against the future to buy back {w}.', then: 'next', fx: c => c.debt(c.a) }] },
    { cool: 4, out: [
      { id: 'Restored', w: c => c.prev === 'Saved' ? 3 : .5, text: '{A} held a feast on the land {t} had lost, and the house was whole again.', size: 3, then: 'done', fx: c => c.rep(c.a, 2) },
      { id: 'Refused', p: 1, text: 'The family holding {w} would not sell it back to {A} at any price.', then: 'done', fx: c => c.grudge(c.a, c.holder()) },
      { id: 'Ruined', w: c => c.prev === 'Saved' ? .2 : 2, text: '{A} lost everything chasing {w}.', size: 3, then: 'done', fx: c => c.coin(c.a, -.9) }] }] });

goal({ key: 'findKin', theme: 'family & home', who: (p, c) => c.grown(p) || c.age(p) >= 12,
  from: { wentAway: (f, c) => { const kid = c.P(f.actor);
    const sib = kid && kid.parents.map(c.P).filter(Boolean).flatMap(x => x.children).map(c.P).find(s => s && s.id !== kid.id && !s.died && c.age(s) >= 14);
    return sib && { p: sib, target: kid.id, what: f.where }; },
    vanished: (f, c) => { const v = c.P(f.actor); const k = v && [...v.children, v.spouse].map(c.P).find(x => x && !x.died && c.grown(x));
      return k && { p: k, target: v.id, what: 'near the Overgrowth' }; } },
  stages: [
    { cool: 6, out: [{ id: 'Set', p: 1, text: '{a} set out to find {t}, last heard of {w}.', then: 'next' }] },
    { cool: 4, out: [
      { id: 'Found', w: c => c.t && !c.t.died ? 2 : 0, text: '{A} found {t} alive, and brought word home.', size: 3, then: 'next', fx: c => { if (c.t) { c.t.away = false; c.solve(c.t.id); } } },
      { id: 'Grave', w: c => c.t && c.t.died ? 3 : 0, text: '{A} found where {t} was buried.', size: 3, then: 'done' },
      { id: 'Lost', w: c => c.t && !c.t.died ? .5 : 0, text: '{A} looked for {t} for two years and came home without word.', then: 'done' }] },
    { out: [
      { id: 'Home', p: 1, text: '{t} came home with {A}.', size: 3, then: 'done', fx: c => { if (c.t) { c.t.place = c.home(c.a); c.t.away = false; } } },
      { id: 'Stayed', w: c => c.leaderish(c.t) ? 0 : .8, leaves: true, alt: '{t} came home with {A}, though they had not wanted to.',
        text: '{t} would not come home with {A}; they had a life where they were now.', then: 'done', fx: c => { c.t.away = false; return c.leave(c.t); } }] }] });

goal({ key: 'reconcile', theme: 'family & home', who: (p, c) => c.grown(p),
  from: { siblingsQuarrel: (f, c) => ({ p: c.P(f.target), target: f.actor }) },
  stages: [
    { cool: 10, out: [
      { id: 'Tried', w: c => V(c.a, 'kin') + V(c.a, 'mercy') - 1, text: '{a} went to {t} to make peace.', then: 'next' },
      { id: 'Waited', p: .6, text: '{a} waited for {t} to come to them first, and waited years.', then: 'done' }] },
    { out: [
      { id: 'Made', w: c => V(c.t, 'kin'), text: '{A} and {t} made up their quarrel.', size: 2, then: 'done', fx: c => c.calm(c.a, c.t) },
      { id: 'Spurned', p: .7, text: '{t} turned {A} away at the door.', then: 'next', fx: c => c.grudge(c.a, c.t, 1) }] },
    { cool: 12, out: [
      { id: 'Deathbed', w: c => c.t && c.age(c.t) > 60 ? 2 : .5, text: '{t}, near the end, sent for {A}, and they made peace at last.', size: 3, then: 'done', fx: c => c.calm(c.a, c.t) },
      { id: 'Never', p: 1, text: '{A} and {t} never spoke again.', then: 'done' }] }] });

goal({ key: 'raiseOrphans', theme: 'family & home', who: (p, c) => c.grown(p),
  from: { orphansTaken: (f, c) => ({ p: c.P(f.actor), target: f.target, other: f.other }) },
  stages: [
    { cool: 16, out: [
      { id: 'Grown', p: 2, text: '{t}, raised by {A} after {o} died, grew up a credit to the house.', size: 2, then: 'next', fx: c => c.rep(c.a, 1) },
      { id: 'Wild', p: 1, text: '{t}, raised by {A} after {o} died, grew up wild and would not be taught.', then: 'next' }] },
    { out: [
      { id: 'Heir', w: c => c.prev === 'Grown' ? 1.5 : .2, text: '{A} named {t} among their heirs, as if born to the house.', size: 3, then: 'done' },
      { id: 'Left', p: 1, text: '{t} left the house of {A} to make their own way.', then: 'done' }] }] });

// ---------------- craft, trade, wealth ----------------
goal({ key: 'workshop', theme: 'craft & great works', who: (p, c) => c.grown(p) && !!p.craft,
  from: { mastered: (f, c) => ({ p: c.P(f.actor), what: f.craft }), craftPatron: (f, c) => { const x = c.P(f.target); if (x && !x.craft) x.craft = f.craft;
    return x && { p: x, what: f.craft }; }, studentSurpassed: (f, c) => !/reading|song|writing|old ways/.test(f.art || '') && ({ p: c.P(f.actor), what: f.art }), craftOutdone: (f,
    c) => ({ p: c.P(f.actor), what: f.craft }) },
  stages: [
    { out: [{ id: 'Opened', p: 1, text: '{a} opened a workshop of {w} at {p}.', then: 'next' }] },
    { cool: 8, out: [
      { id: 'Thrived', w: c => V(c.a, 'order'), text: '{A}\'s workshop at {p} took on hands, and its work was sold in other towns.', size: 2, then: 'next', fx: c => c.coin(c.a, .6) },
      { id: 'Failed', p: .6, text: '{A}\'s workshop at {p} failed for want of buyers.', then: 'done', fx: c => c.coin(c.a, -.5) },
      { id: 'Burned', p: .2, text: '{A}\'s workshop at {p} burned in the night.', size: 3, then: 4 }] },
    { cool: 10, out: [
      { id: 'Famous', p: 1, text: 'Work from {A}\'s workshop was asked for by name across the island.', size: 3, then: 'done', fx: c => c.rep(c.a, 3) },
      { id: 'Passed', p: 1.5, text: '{A} handed the workshop at {p} to an apprentice.', then: 'done' }] },
    { out: [{ id: 'none', p: 1, text: '', then: 'done' }] },
    { out: [
      { id: 'Rebuilt', w: c => V(c.a, 'order'), text: '{A} rebuilt the workshop with what could be saved.', then: 2 },
      { id: 'Arson', p: .7, who: c => c.rival(), text: '{A} said the fire was set by {o}, though no one could prove it.', size: 3, then: 'done', fx: c => c.grudge(c.a, c.o) }] }] });

goal({ key: 'tradeRoute', theme: 'trade & wealth', who: (p, c) => c.grown(p) && p.coin > 20 * c.DAY * 10,
  from: { tradePact: (f, c) => ({ p: c.P(f.actor), what: f.tfac }), strangersStayed: (f, c) => { const l = c.P(f.actor); return l && { p: l, what: f.who }; } },
  stages: [
    { out: [{ id: 'Plan', p: 1, text: '{a} sent the first carts on a new trade with {w}.', then: 'next', fx: c => c.coin(c.a, -.3) }] },
    { cool: 6, out: [
      { id: 'Rich', p: 1.2, text: '{A}\'s trade with {w} made {A} rich.', size: 3, then: 'next', fx: c => c.coin(c.a, 1.5) },
      { id: 'Robbed', p: .7, text: '{A}\'s carts were robbed on the road, and the trade with {w} came to nothing.', size: 2, then: 'done', fx: c => c.coin(c.a, -.6) },
      { id: 'Cheated', p: .5, text: '{A} was cheated by the partners in the trade with {w}.', then: 'done', fx: c => c.coin(c.a, -.5) }] },
    { cool: 8, out: [
      { id: 'Hall', p: 1, text: '{A} built a merchants\' hall at {p} from the profits.', size: 2, then: 'done' },
      { id: 'Envy', p: .8, text: 'Other houses at {p} began to say {A} had grown too rich for the town\'s good.', size: 2, then: 'done', fx: c => c.rep(c.a, -2) }] }] });

goal({ key: 'fleet', theme: 'trade & wealth', who: (p, c) => c.grown(p),
  from: { seaStorm: (f, c) => { const x = c.pick(c.alive().filter(p => c.near(p, f.place) && c.grown(p) && (p.people === 'Horaro' || V(p, 'order') > 1.2))); return x && { p: x, what: f.place }; } },
  stages: [
    { out: [{ id: 'Vow', p: 1, text: '{a} swore to build boats that could ride out any storm.', then: 'next' }] },
    { cool: 8, out: [
      { id: 'Built', p: 1.5, text: '{A} launched a new kind of boat at {p}, deeper in the keel.', size: 3, then: 'next' },
      { id: 'Sank', p: .5, text: '{A}\'s first new boat sank on its first voyage.', size: 3, then: 1 }] },
    { cool: 10, out: [
      { id: 'Spread', p: 1, text: 'Every boat family at {p} built to {A}\'s pattern.', size: 3, then: 'done', fx: c => c.change(c.a.faction, 'deep-keeled boats') },
      { id: 'Kept', p: .7, text: '{A} kept the pattern of the new boats to the house, and grew rich on it.', then: 'done', fx: c => c.coin(c.a, 1) }] }] });

goal({ key: 'invent', theme: 'new ways & change', who: (p, c) => c.grown(p) && c.age(p) < c.life(p) * .75 && V(p, 'order') > 1.15, rate: .00012,
  what: c => c.pick(['tide-turned mill', 'plough with an iron share', 'smokeless fish-oil lamp', 'lock no picker could open', 'saw that cuts stone with water',
    'cart with a turning front axle', 'loom worked by the feet', 'kiln that fires twice as hot']),
  stages: [
    { out: [{ id: 'Begun', p: 1, text: '{a} set to work on a new {w}.', then: 'next' }] },
    { cool: 8, out: [
      { id: 'Works', p: 1, text: 'The {w} that {A} built worked.', size: 3, then: 'next' },
      { id: 'Mocked', w: c => c.g.mocked ? 0 : 1, text: 'People at {p} laughed at the {w} {A} was building, and they went back to the work.', then: 1, fx: c => { c.g.mocked = 1; } },
      { id: 'Hurt', p: .2, text: '{A} lost a hand to the {w} and gave it up.', size: 2, then: 'done' }] },
    { cool: 6, out: [
      { id: 'Taken', p: 1.2, text: 'The {w} that {A} made was taken up all over {p}.', size: 3, then: 'done', fx: c => c.change(c.a.faction, 'the ' + c.g.what) },
      { id: 'Stolen', p: .8, who: c => c.rival(), text: '{o} claimed the {w} as their own work, and was believed over {A}.', size: 3, then: 'done', fx: c => c.grudge(c.a, c.o, 4) }] }] });

goal({ key: 'payDebt', theme: 'trade & wealth', who: (p, c) => c.grown(p),
  from: { followedVentureLost: (f, c) => ({ p: c.P(f.actor) }), gambled: null },
  stages: [
    { cool: 6, out: [
      { id: 'Worked', w: c => V(c.a, 'honour'), text: '{a} hired out as a labourer to pay off what was owed.', then: 'next' },
      { id: 'Fled', w: c => (2 - V(c.a, 'honour')) * (c.leaderish(c.a) ? 0 : 1), leaves: true, alt: '{a} meant to run from the debt, and could not.',
        text: '{a} ran from the debt and left {p} by night with the household.', size: 2, then: 'done', fx: c => c.leave(c.a, true) }] },
    { cool: 10, out: [
      { id: 'Paid', p: 1.5, text: '{A} paid back the last of the debt, and people at {p} thought better of the house for it.', size: 2, then: 'done', fx: c => c.rep(c.a, 2) },
      { id: 'Bonded', p: .6, text: '{A} could not pay, and was bound to work for the lender.', size: 2, then: 'done' }] }] });

// ---------------- standing and fame ----------------
goal({ key: 'councilSeat', theme: 'power & office', who: (p,
  c) => c.grown(p) && c.age(p) > c.life(p) * .25 && c.age(p) < c.life(p) * .8 && p.role !== 'head' && !p.offices.length && c.fac(p) && c.fac(p).gov === 'council' && c.fac(p).leader !== p.id,
  rate: .00015,
  stages: [
    { out: [{ id: 'Seek', p: 1, text: '{a} began working for a seat on the council at {p}.', then: 'next' }] },
    { cool: 6, out: [
      { id: 'Friends', w: c => c.a.charisma || 1, text: '{A} won friends among the heads of houses with gifts and help.', then: 'next', fx: c => c.coin(c.a, -.3) },
      { id: 'Scandal', p: .4, text: 'An old scandal of {A}\'s house was raked up to keep them off the council.', size: 2, then: 'done', fx: c => c.rep(c.a, -2) }] },
    { out: [
      { id: 'Seated', w: c => c.a.charisma || 1, text: '{A} took a seat on the council at {p}.', size: 3, then: 'done', fx: c => c.office(c.a) },
      { id: 'Passed', p: .8, text: 'The council at {p} passed over {A} for an older house.', then: 'done' }] }] });

goal({ key: 'champion', theme: 'culture & custom', who: (p, c) => c.grown(p) && c.age(p) < 40,
  from: { festivalChampion: (f, c) => ({ p: c.P(f.actor), what: f.fest }) },
  stages: [
    { cool: 4, out: [
      { id: 'Won', p: 1, text: '{a} won again at {w}.', size: 2, then: 'next', fx: c => c.rep(c.a, 1) },
      { id: 'Beaten', p: 1, who: c => c.rival(), text: '{a} was beaten at {w} by {o}, and took it hard.', then: 'next' }] },
    { cool: 4, out: [
      { id: 'Legend', w: c => c.prev === 'Won' ? 2 : .3, text: '{A} won {w} for the third time, and no one has done it since.', size: 3, then: 'done', fx: c => c.rep(c.a, 2) },
      { id: 'Hurt', p: .4, text: '{A} was hurt at {w} and never competed again.', size: 2, then: 'done' },
      { id: 'Rival', w: c => c.prev === 'Beaten' && c.o ? 1.5 : 0, text: '{A} and {o} were rivals at {w} for the rest of their lives.', then: 'done', fx: c => c.grudge(c.a, c.o, 1) }] }] });

goal({ key: 'greatFeast', theme: 'culture & custom', who: (p, c) => c.grown(p) && p.coin > 30 * c.DAY * 10 && p.role === 'head',
  from: { craftOutdone: (f, c) => ({ p: c.P(f.target) }), councilSeatPassed: (f, c) => ({ p: c.P(f.actor) }) },
  rate: .0003,
  stages: [
    { out: [{ id: 'Called', p: 1, text: '{a} called a feast at {p} meant to outshine any the town had seen.', then: 'next', fx: c => c.coin(c.a, -.5) }] },
    { out: [
      { id: 'Glory', p: 1, text: 'People spoke of {A}\'s feast at {p} for a generation.', size: 3, then: 'done', fx: c => c.rep(c.a, 3) },
      { id: 'Brawl', p: .5, text: '{A}\'s feast at {p} ended in a brawl between two houses.', size: 3, then: 'done', fx: c => c.rep(c.a, -1) },
      { id: 'Snub', p: .5, text: 'The leading houses stayed away from {A}\'s feast, and everyone noticed.', size: 2, then: 'done', fx: c => c.rep(c.a, -2) }] }] });

goal({ key: 'earnName', theme: 'travel & fortune', who: (p, c) => c.grown(p) && c.age(p) < c.life(p) * .35 && V(p, 'honour') > 1.05, rate: .0002,
  from: { songMade: (f, c) => { const y = c.pick(c.alive().filter(p => p.place === f.place && c.grown(p) && c.age(p) < 35 && p.id !== f.target)); return y && { p: y };
    }, fameWon: (f, c) => { const y = c.pick(c.alive().filter(p => p.place === f.place && c.grown(p) && c.age(p) < 35 && p.id !== f.actor)); return y && { p: y }; } },
  what: c => c.pick(['swimming the strait in winter', 'walking the bounds of the whole island alone', 'carrying the leader\'s word through the Overgrowth',
    'spending a winter on the high peak', 'guarding the pass for a season alone']),
  stages: [
    { out: [{ id: 'Swore', p: 1, text: '{a} swore to make a name by {w}.', then: 'next' }] },
    { cool: 4, out: [
      { id: 'Did', p: 1, text: '{A} did it: {w}. People gave them a new name for it.', size: 3, then: 'done', fx: c => c.rep(c.a, 3) },
      { id: 'Failed', p: .8, text: '{A} turned back from {w}, and the town did not let them forget it.', then: 'done', fx: c => c.rep(c.a, -1) },
      { id: 'Died', p: .3, text: '{A} died trying it: {w}.', size: 3, then: 'done', fx: c => c.kill(c.a) }] }] });

// ---------------- faith ----------------
goal({ key: 'pilgrim', theme: 'faith & prophecy', who: (p, c) => c.grown(p),
  from: { faithDeepened: (f, c) => ({ p: c.P(f.actor), what: 'the holy places of the island' }), pilgrimsCame: (f, c) => { const x = c.pick(c.alive().filter(p => c.grown(p) && V(p,
    'piety') > 1.1 && p.place !== f.place)); return x && { p: x, what: f.what }; } },
  stages: [
    { out: [{ id: 'Left', p: 1, text: '{a} set out on foot to {w}.', then: 'next' }] },
    { cool: 4, out: [
      { id: 'Changed', p: 1, text: '{A} came back from {w} changed, and gave away half of what they owned.', size: 2, then: 'next', fx: c => c.coin(c.a, -.5) },
      { id: 'Met', p: .7, text: 'On the road to {w}, {A} met a stranger who became their closest friend.', then: 'next', fx: c => c.friend(c.a) },
      { id: 'Robbed', p: .4, text: '{A} was robbed on the road to {w} and came home with nothing.', then: 'done' }] },
    { cool: 6, out: [
      { id: 'Shrine', p: 1, text: '{A} raised a road shrine at {p} for others making the same journey.', size: 2, then: 'done' },
      { id: 'Order', p: .7, text: '{A} gave up their house and joined the keepers of the shrines.', then: 'done' }] }] });

goal({ key: 'convert', theme: 'faith & prophecy', who: (p, c) => c.grown(p) && V(p, 'piety') > 1.1,
  from: { sectFounded: (f, c) => { const x = c.pick(c.alive().filter(p => p.place === f.place && c.grown(p) && p.id !== f.actor && V(p, 'piety') > 1.1));
    return x && { p: x, target: f.actor, what: c.pick(c.otherPeoples(x)) }; } },
  stages: [
    { out: [{ id: 'Went', p: 1, text: '{a}, a follower of {t}, went to preach among the {w}.', then: 'next' }] },
    { cool: 6, out: [
      { id: 'Heard', p: 1, text: 'Some of the {w} listened to {A}, and a few took up the teaching.', size: 2, then: 'next' },
      { id: 'Driven', p: .8, text: 'The {w} drove {A} out.', size: 2, then: 'done' },
      { id: 'Killed', p: .2, text: '{A} was killed preaching among the {w}.', size: 3, then: 'done', fx: c => c.kill(c.a) }] },
    { cool: 8, out: [
      { id: 'Shared', p: 1, text: 'The {w} and the people of {p} began to keep one feast day together, because of {A}.', size: 3, then: 'done', fx: c => c.change(c.a.faction,
        'a shared feast day with the ' + c.g.what) },
      { id: 'Split', p: .6, text: 'The converts {A} made among the {w} quarrelled with their own kin, and some were cast out.', size: 2, then: 'done' }] }] });

goal({ key: 'vigil', theme: 'faith & prophecy', who: (p, c) => c.grown(p) && V(p, 'piety') > 1.2,
  from: { diedOfSickness: (f, c) => { const d = c.P(f.actor); const k = d && [d.spouse, ...d.children].map(c.P).find(x => x && !x.died && c.grown(x) && V(x, 'piety') > 1.1);
    return k && { p: k, target: d.id }; }, omenSeen: (f, c) => { const x = c.pick(c.alive().filter(p => p.place === f.place && V(p, 'piety') > 1.3 && c.grown(p)));
    return x && { p: x, what: f.what }; } },
  stages: [
    { out: [{ id: 'Began', p: 1, text: '{a} began a vigil at the shrine at {p}, and swore to keep it for a year.', then: 'next' }] },
    { cool: 4, out: [
      { id: 'Kept', p: 1, text: '{A} kept the vigil for the whole year, and people came to them for blessings after.', size: 2, then: 'done', fx: c => c.rep(c.a, 2) },
      { id: 'Broke', p: .6, text: '{A} broke the vigil before the year was out.', then: 'done', fx: c => c.rep(c.a, -1) },
      { id: 'Vision', p: .4, text: 'At the end of the vigil {A} said they had been told a thing they would not repeat.', size: 2, then: 'done' }] }] });

// ---------------- knowledge and magic ----------------
goal({ key: 'learnMagic', theme: 'magic', who: (p, c) => c.age(p) >= 12 && !p.guild,
  from: { workingWorked: (f, c) => { const y = c.pick(c.alive().filter(p => p.place === f.place && c.age(p) >= 12 && c.age(p) < 25 && !p.guild)); return y && { p: y, target: f.actor };
    }, mageFamed: (f, c) => { const y = c.pick(c.alive().filter(p => c.near(p, f.place) && c.age(p) >= 12 && c.age(p) < 25 && !p.guild)); return y && { p: y, target: f.actor }; } },
  stages: [
    { out: [
      { id: 'Asked', p: 1, text: '{a} went to {t} and asked to be taught the workings.', then: 'next' },
      { id: 'Refused', w: c => c.fac(c.a) && V(c.a, 'kin') > 1.3 ? 1 : .2, text: 'The family of {a} forbade them to go to the mages.', then: 'done' }] },
    { cool: 10, out: [
      { id: 'First', p: 1, text: '{A} did their first working alone.', size: 2, then: 'next', fx: c => c.joinMages(c.a) },
      { id: 'Sent', p: .5, text: '{t} sent {A} home: they had no gift for it.', then: 'done' }] },
    { cool: 6, out: [
      { id: 'Gifted', p: 1, text: '{A} became known as a mage of real gift.', size: 3, then: 'done', fx: c => c.rep(c.a, 2) },
      { id: 'Mark', p: .4, text: 'A working went into {A} instead of out, and left a mark on them that never faded.', size: 3, then: 'done' }] }] });

goal({ key: 'studyZone', theme: 'mystery', who: (p, c) => c.grown(p) && (p.guild || p.people === 'Tadoro' || V(p, 'order') > 1.2),
  trigP: .15,
  from: { vanished: (f, c) => { const x = c.pick(c.alive().filter(p => c.near(p, f.place) && c.grown(p) && (p.guild || p.people === 'Tadoro' || V(p, 'order') > 1.3)));
    return x && { p: x, what: 'the Overgrowth' };
    }, zoneSurge: (f, c) => { const x = c.pick(c.alive().filter(p => c.grown(p) && (p.guild || p.people === 'Tadoro') && c.W.zone && c.W.zone.border
    && (c.W.zone.border.has ? c.W.zone.border.has(p.place) : false))); return x && { p: x, what: 'the Overgrowth' }; } },
  stages: [
    { out: [{ id: 'Began', p: 1, text: '{a} began going to the edge of the Overgrowth to study it.', then: 'next' }] },
    { cool: 6, out: [
      { id: 'Notes', p: 1, text: '{A} wrote down how the Overgrowth moved with the seasons, and found it was not at random.', size: 3, then: 'next' },
      { id: 'Changed', p: .4, text: '{A} came back from the Overgrowth changed: they slept little and spoke of voices.', size: 3, then: 'next' },
      { id: 'Taken', p: .3, text: '{A} went into the Overgrowth one autumn and did not come out.', size: 3, then: 'done', fx: c => c.kill(c.a) }] },
    { cool: 8, out: [
      { id: 'Warning', w: c => c.prev === 'Notes' ? 2 : .5, text: '{A} warned the towns which way the Overgrowth would move next, and was believed.', size: 3, then: 'done', fx: c => c.rep(c.a, 2) },
      { id: 'Ignored', p: 1, text: '{A} warned the towns which way the Overgrowth would move next, and no one listened.', size: 2, then: 'done' },
      { id: 'Burned', p: .3, text: '{A}\'s notes on the Overgrowth were burned by people who said such things should not be written.', size: 2, then: 'done' }] }] });

goal({ key: 'chronicle', theme: 'learning', who: (p, c) => c.age(p) > c.life(p) * .45 && c.age(p) < c.life(p) * .85 && (p.people === 'Tadoro' || V(p, 'order') > 1.2), rate: .00015,
  stages: [
    { out: [{ id: 'Began', p: 1, text: '{a} began writing down the history of {p} from the oldest people living.', then: 'next' }] },
    { cool: 10, out: [
      { id: 'Done', p: 1, text: '{A} finished a history of {p}, and copies were made.', size: 3, then: 'next' },
      { id: 'Died', p: .5, text: '{A} died with the history of {p} half written.', size: 2, then: 'done', fx: c => c.kill(c.a) }] },
    { cool: 4, out: [
      { id: 'Quarrel', p: .8, who: c => c.rival(), text: '{o} was angered by what the history said of their house, and demanded {A} change it.', size: 2, then: 'done', fx: c => c.grudge(c.o,
        c.a, 2) },
      { id: 'Kept', p: 1, text: '{A}\'s history of {p} was kept at the shrine and read from at feasts.', then: 'done' }] }] });

// ---------------- justice and the town ----------------
goal({ key: 'clearName', theme: 'crime & secrets', who: (p, c) => c.grown(p),
  from: { sicknessBlamed: (f, c) => ({ p: c.P(f.target), what: f.what }), fireBlamed: (f, c) => ({ p: c.P(f.target), what: 'the fire' }), workshopArson: (f,
    c) => f.other && ({ p: c.P(f.other), target: f.actor, what: 'the fire at the workshop' }) },
  stages: [
    { out: [{ id: 'Swore', p: 1, text: '{a}, blamed for {w}, swore to clear their name.', then: 'next' }] },
    { cool: 4, out: [
      { id: 'Witness', w: c => c.a.charisma || 1, text: '{A} found a witness to speak for them over {w}.', size: 2, then: 'next' },
      { id: 'Nothing', p: .8, text: '{A} could find no one to speak for them about {w}.', then: 'next' }] },
    { out: [
      { id: 'Cleared', w: c => c.prev === 'Witness' ? 2 : .3, text: 'The council at {p} cleared {A} of {w}.', size: 3, then: 'done', fx: c => c.rep(c.a, 3) },
      { id: 'Left', w: c => c.prev === 'Nothing' && !c.leaderish(c.a) ? .8 : 0, leaves: true, alt: '{A} meant to leave {p}, and stayed.',
        text: '{A} left {p} for good with the household, still blamed for {w}.', size: 2, then: 'done', fx: c => c.leave(c.a, true) },
      { id: 'Lived', w: c => c.prev === 'Nothing' ? .6 : .1, text: '{A} stayed at {p}, and lived the rest of their life with people crossing the street.', then: 'done' }] }] });

goal({ key: 'militia', theme: 'feud & violence', who: (p, c) => c.grown(p) && V(p, 'honour') > 1.1 && p.role !== 'head' && !(c.fac(p) && c.fac(p).leader === p.id),
  from: { raid: (f, c) => { const x = c.pick(c.alive().filter(p => p.place === f.place && c.grown(p) && V(p, 'honour') > 1.1 && p.faction === f.tfac)); return x && { p: x, what: f.place };
    }, cattleRaid: (f, c) => { const x = c.pick(c.alive().filter(p => p.place === f.place && c.grown(p) && V(p, 'honour') > 1.1)); return x && { p: x, what: f.place }; } },
  stages: [
    { out: [{ id: 'Raised', p: 1, text: '{a} gathered the young of {p} to keep watch on the roads, without the council asking.', then: 'next' }] },
    { cool: 6, out: [
      { id: 'Held', p: 1, text: '{A}\'s watch drove off thieves on the road outside {p}.', size: 2, then: 'next', fx: c => c.rep(c.a, 2) },
      { id: 'Bullies', p: .6, text: '{A}\'s watch at {p} began taking what it liked from travellers.', size: 2, then: 'next', fx: c => c.rep(c.a, -2) }] },
    { out: [
      { id: 'Sworn', w: c => c.prev === 'Held' ? 2 : .2, text: 'The council at {p} took {A}\'s watch into its service.', size: 2, then: 'done' },
      { id: 'Broken', w: c => c.prev === 'Bullies' ? 2 : .3, text: 'The council at {p} broke up {A}\'s watch.', size: 2, then: 'done', fx: c => c.rep(c.a, -1) }] }] });

goal({ key: 'hospice', theme: 'kindness', who: (p, c) => c.grown(p) && V(p, 'mercy') > 1.1,
  from: { sicknessEnded: (f, c) => { const x = c.pick(c.alive().filter(p => p.place === f.place && c.grown(p) && V(p, 'mercy') > 1.15)); return x && { p: x, what: f.what };
    }, cureFound: (f, c) => ({ p: c.P(f.actor), what: f.what }), famineEnd: (f, c) => { const x = c.pick(c.alive().filter(p => c.grown(p) && V(p, 'mercy') > 1.25 && p.faction === f.fac));
    return x && { p: x, what: 'the hunger' }; } },
  stages: [
    { out: [{ id: 'Opened', p: 1, text: '{a} opened a house at {p} for the sick and the poor, after {w}.', then: 'next', fx: c => c.coin(c.a, -.4) }] },
    { cool: 8, out: [
      { id: 'Grew', p: 1, text: '{A}\'s house for the sick at {p} grew; other towns sent people to learn how it was run.', size: 2, then: 'next', fx: c => c.rep(c.a, 2) },
      { id: 'Poor', p: .6, text: '{A} ran out of money for the house at {p} and had to beg the council for help.', then: 'next' }] },
    { out: [
      { id: 'Kept', p: 1, text: 'The council at {p} took on {A}\'s house for the sick, and it outlived them.', size: 2, then: 'done', fx: c => c.change(c.a.faction,
        'a house for the sick at ' + c.home(c.a)) },
      { id: 'Closed', p: .5, text: '{A}\'s house for the sick at {p} closed.', then: 'done' }] }] });

// ---------------- adventure and the wild ----------------
goal({ key: 'tameBeast', theme: 'beasts & the wild', who: (p, c) => c.grown(p) && c.age(p) < 45 && V(p, 'mercy') > 1,
  from: { beastCame: (f, c) => { const x = c.pick(c.alive().filter(p => c.near(p, f.place) && c.grown(p) && c.age(p) < 45 && V(p, 'mercy') > 1.1 && p.people !== 'Qotiro'));
    return x && { p: x, what: f.beast || f.name || 'the beast' }; } },
  stages: [
    { out: [{ id: 'Went', p: 1, text: '{a} said {w} could be calmed, not killed, and went out to it alone.', size: 2, then: 'next' }] },
    { out: [
      { id: 'Calmed', p: .4, text: '{A} came back from {w} unharmed, and the beast left the farms alone that year.', size: 4, then: 'done', fx: c => c.rep(c.a, 4) },
      { id: 'Killed', p: .6, text: '{w} killed {A}.', size: 3, then: 'done', fx: c => c.kill(c.a) },
      { id: 'Fled', p: .5, text: '{A} came back from {w} and would not say what they had seen.', size: 2, then: 'done' }] }] });

goal({ key: 'mapCoast', theme: 'discovery & exploration', who: (p, c) => c.grown(p),
  from: { newLandFound: (f, c) => { const x = c.pick(c.alive().filter(p => c.grown(p) && c.age(p) < 50 && (p.people === 'Horaro' || p.people === 'Tadoro')));
    return x && { p: x, what: f.where }; }, expeditionWonder: (f, c) => { const x = c.pick(c.alive().filter(p => c.grown(p) && p.people === 'Tadoro')); return x && { p: x, what: f.where }; } },
  stages: [
    { out: [{ id: 'Set', p: 1, text: '{a} set out to map the way to {w}.', then: 'next' }] },
    { cool: 6, out: [
      { id: 'Made', p: 1, text: '{A} came back with a map of the way to {w}, the first anyone had.', size: 3, then: 'next' },
      { id: 'Wrecked', p: .4, text: '{A}\'s boat was wrecked on the way to {w}; only {A} came home.', size: 3, then: 'done' }] },
    { cool: 4, out: [
      { id: 'Copied', p: 1, text: 'Copies of {A}\'s map of the way to {w} were sold in every harbour town.', size: 2, then: 'done', fx: c => c.coin(c.a, .8) },
      { id: 'Secret', p: .6, text: '{A}\'s house kept the map of the way to {w} secret, and its boats alone made the voyage.', size: 2, then: 'done', fx: c => c.coin(c.a, 1.2) }] }] });

// ---------------- love and the heart ----------------
goal({ key: 'winBack', theme: 'love & family', who: (p, c) => c.grown(p) && !c.married(p),
  from: { loveForbidden: (f, c) => ({ p: c.P(f.target), target: f.other }), lateLetter: (f, c) => ({ p: c.P(f.target), target: f.actor }) },
  stages: [
    { cool: 24, out: [
      { id: 'Wrote', p: 1, text: '{a} wrote to {t} for the first time in years.', then: 'next' },
      { id: 'Went', p: .6, text: '{a} went to {t}\'s town, and stood outside the house a long time before knocking.', then: 'next' }] },
    { out: [
      { id: 'Wed', w: c => c.t && !c.married(c.t) && !c.t.died && !c.married(c.a) ? 1.5 : 0, marries: true, alt: '{t} would not have {A} after all.', size: 3, then: 'done',
        fx: c => c.wed(c.a, c.t, 'years after they were kept apart') },
      { id: 'Wed2', w: c => c.t && c.married(c.t) ? 1 : 0, text: '{t} was married by then, and sent {A} away kindly.', then: 'done' },
      { id: 'Grave', w: c => c.t && c.t.died ? 2 : 0, text: '{A} came too late: {t} was dead.', size: 2, then: 'done' },
      { id: 'Cold', p: .4, text: '{t} did not answer {A}.', then: 'done' }] }] });

goal({ key: 'secretAffair', theme: 'love & family', who: (p, c) => c.grown(p) && c.married(p) && V(p, 'honour') < 1, rate: .00015,
  target: (p, c) => { const o = c.pick(c.alive().filter(o => o.place === p.place && o.sex !== p.sex && c.grown(o) && o.id !== p.spouse && c.married(o))); return o && o.id; },
  stages: [
    { out: [{ id: 'Began', p: 1, text: '{a} and {t}, both married to others, began meeting in secret.', vis: 'hidden', then: 'next' }] },
    { cool: 6, out: [
      { id: 'Found', p: 1, text: 'The affair between {A} and {t} came out at {p}.', size: 3, then: 'next' },
      { id: 'Ended', p: 1, text: '{A} and {t} ended it, and no one ever knew.', vis: 'hidden', then: 'done' }] },
    { out: [
      { id: 'Shamed', p: 1, text: '{A} was shamed before the whole town for the affair with {t}.', size: 2, then: 'done', fx: c => c.rep(c.a, -3) },
      { id: 'Duel', w: c => c.t && c.married(c.t) ? .5 : 0, who: c => c.t && c.P(c.t.spouse), text: '{o}, married to {t}, struck {A} in the street over the affair.', size: 3, then: 'done',
        fx: c => c.grudge(c.o, c.a, 4) },
      { id: 'Left', w: c => c.leaderish(c.a) || c.leaderish(c.t) ? 0 : .3, leaves: true, alt: '{A} and {t} meant to run away together, and lost their nerve.',
        text: '{A} and {t} left their families and went away together.', size: 3, then: 'done', fx: c => { if (!c.leave(c.a)) return false; c.unwed(c.a); c.unwed(c.t);
        if (c.t) { c.t.place = c.a.place; c.t.faction = c.a.faction; c.t.movedY = c.a.movedY; } return true; } }] }] });

goal({ key: 'matchmaker', theme: 'love & family', who: (p, c) => c.grown(p) && p.role === 'head', rate: .0006,
  target: (p, c) => { const k = p.children.map(c.P).find(k => k && !c.married(k) && !k.died && !k.away && c.grown(k) && c.age(k) < c.life(k) * .4); return k && k.id;
    }, /* a match for a young unmarried child, not a widowed one of 80 */
  stages: [
    { out: [{ id: 'Sought', p: 1, text: '{a} set out to find a great match for {t}.', then: 'next' }] },
    { cool: 4, out: [
      { id: 'Found', p: 1, text: '{A} arranged for {t} to marry into one of the first houses of another people.', size: 2, then: 'next' },
      { id: 'Refused', p: .6, text: '{t} refused the match {A} had made.', size: 2, then: 4 }] },
    { out: [
      { id: 'Wed', w: c => c.t && !c.married(c.t) && !c.t.died ? 1 : 0, marries: true, alt: 'The match {A} arranged for {t} fell through.', size: 2, then: 'done', fx: c => c.wedAny(c.t,
        'a match made by ' + c.a.name, o => o.faction !== c.a.faction) },
      { id: 'Broke', p: .4, text: 'The match {A} made for {t} was broken off at the last, and the other house took it as an insult.', size: 3, then: 'done' }] },
    { out: [{ id: 'none', p: 1, text: '', then: 'done' }] },
    { out: [
      { id: 'Own', w: c => c.t && !c.married(c.t) && !c.t.died ? 1 : 0, marries: true, alt: '{t} would not marry at all, to spite {A}.', size: 2, then: 'done', fx: c => c.wedAny(c.t,
        'for love, against ' + c.a.name + '\'s wishes') },
      { id: 'Gave', p: .7, text: '{A} gave way, and let {t} choose.', then: 'done' }] }] });


// ---------------- more lives ----------------
goal({ key: 'healerPath', theme: 'kindness', who: (p, c) => c.age(p) >= 12 && c.age(p) < 30,
  from: { diedOfSickness: (f, c) => { const d = c.P(f.actor); const k = d && d.children.map(c.P).find(x => x && !x.died && c.age(x) >= 12 && c.age(x) < 30);
    return k && { p: k, target: d.id, what: f.what }; },
    hospiceGrew: (f, c) => { const y = c.pick(c.alive().filter(p => p.place === f.place && c.age(p) >= 12 && c.age(p) < 25)); return y && { p: y, target: f.actor, what: 'the sickness' }; } },
  stages: [
    { out: [{ id: 'Swore', p: 1, text: '{a} swore to learn healing, because of {t} and {w}.', then: 'next' }] },
    { cool: 10, out: [
      { id: 'Learned', p: 1, text: '{A} became a healer, and was sent for from other towns.', size: 2, then: 'next', fx: c => { c.a.craft = 'healing'; c.rep(c.a, 2); } },
      { id: 'Quit', p: .4, text: '{A} gave up learning healing after losing the first patient.', then: 'done' }] },
    { cool: 6, out: [
      { id: 'Saved', p: 1, text: '{A} saved a leader\'s child that everyone had given up on.', size: 3, then: 'done', fx: c => c.rep(c.a, 3) },
      { id: 'Blamed', p: .4, text: 'A patient of {A}\'s died, and the family called it murder.', size: 3, then: 'done', fx: c => c.rep(c.a, -2) }] }] });

goal({ key: 'poet', theme: 'culture & custom', who: (p, c) => c.grown(p),
  from: { vowedAlone: (f, c) => ({ p: c.P(f.actor), target: f.other }), expeditionLost: (f, c) => { const x = c.pick(c.alive().filter(p => p.place === f.place && c.grown(p) && V(p,
    'kin') > 1.2)); return x && { p: x, target: f.actor }; } },
  stages: [
    { cool: 4, out: [{ id: 'Wrote', p: 1, text: '{a} made a song about {t} that people at {p} began to sing.', then: 'next' }] },
    { cool: 8, out: [
      { id: 'Spread', p: 1, text: '{A}\'s song about {t} was sung in every town on the island.', size: 3, then: 'done', fx: c => c.rep(c.a, 2) },
      { id: 'Banned', p: .4, text: 'The council at {p} forbade {A}\'s song about {t}; it named a house that wanted it forgotten.', size: 2, then: 'done' },
      { id: 'Forgot', p: .6, text: '{A}\'s song about {t} was soon forgotten.', then: 'done' }] }] });

goal({ key: 'hermit', theme: 'faith & prophecy', who: (p, c) => c.age(p) > c.life(p) * .45 && V(p, 'piety') > 1.15 && p.role !== 'head' && !c.leaderish(p) && !p.offices.length, rate: .0002,
  what: c => c.pick(['a cave above the river', 'a hut at the edge of the Overgrowth', 'the old watch-tower on the headland', 'a ruined shrine in the hills']),
  stages: [
    { out: [{ id: 'Left', p: 1, text: '{a} gave away everything and went to live alone in {w}.', then: 'next', fx: c => { c.coin(c.a, -1); c.a.hermit = true; } }] },
    { cool: 8, out: [
      { id: 'Sought', p: 1, text: 'People began walking out to {w} to ask {A} for counsel.', size: 2, then: 'next' },
      { id: 'Forgotten', p: .6, text: '{A} lived out their days in {w}, and no one went to see them.', then: 'done' }] },
    { out: [
      { id: 'Counsel', p: 1, text: 'A leader went out to {w} to ask {A}\'s advice, and took it.', size: 3, then: 'done' },
      { id: 'Found', p: .6, text: '{A} was found dead in {w} one spring, sitting as if asleep.', size: 2, then: 'done', fx: c => c.kill(c.a) }] }] });

goal({ key: 'orchard', theme: 'family & home', who: (p, c) => c.grown(p) && c.age(p) > c.life(p) * .3 && c.age(p) < c.life(p) * .75 && V(p, 'kin') > 1.1, rate: .0002,
  what: c => c.pick(['a Stoneapple orchard', 'a grove of nut trees', 'a terrace of Firepod', 'an oak wood for the house\'s grandchildren to build with']),
  stages: [
    { out: [{ id: 'Planted', p: 1, text: '{a} planted {w} at {p} that would take years to grow.', then: 'next' }] },
    { cool: 60, out: [
      { id: 'Grown', p: 1, text: 'The trees {A} had planted at {p} came into bearing.', size: 2, then: 'done' },
      { id: 'Burned', p: .3, text: 'Raiders burned the young trees {A} had planted at {p}.', size: 2, then: 'done' }] }] });

goal({ key: 'newVillage', theme: 'places & settling', who: (p, c) => c.grown(p) && p.role !== 'head',
  from: { familiesMoved: (f, c) => { const x = c.pick(c.alive().filter(p => p.place === f.place && c.grown(p) && p.defiance > 1.05)); return x && { p: x, what: f.place };
    }, settlersLeft: (f, c) => ({ p: c.P(f.actor), what: f.where }) },
  stages: [
    { out: [{ id: 'Led', p: 1, text: '{a} led a few families out from {p} to found a hamlet of their own nearby.', then: 'next' }] },
    { cool: 8, out: [
      { id: 'Rooted', p: 1, text: 'The hamlet {A} had founded took root; its people still say the founder\'s name at every harvest.', size: 3, then: 'next' },
      { id: 'Failed', p: .6, text: 'The hamlet {A} had founded was given up after two hard winters.', size: 2, then: 'done' }] },
    { cool: 10, out: [
      { id: 'Claimed', p: .7, text: 'A leading house claimed the land of {A}\'s hamlet, and {A}\'s people would not pay.', size: 3, then: 'done', fx: c => c.grudge(c.a,
        c.P(c.fac(c.a) && c.fac(c.a).leader), 2) },
      { id: 'Grew', p: 1, text: '{A}\'s hamlet grew into a village with a market day.', size: 2, then: 'done' }] }] });

goal({ key: 'recover', theme: 'crime & secrets', who: (p, c) => c.grown(p),
  from: { objectTaken: (f, c) => { const fv = c.W.factions[f.tfac]; const v = fv && c.P(fv.leader); return v && f.what && { p: v, what: f.what };
    }, objectStolen: (f, c) => { const fv = c.W.factions && (f.harmFaction || f.tfac) && c.W.factions[f.harmFaction || f.tfac]; const v = fv && c.P(fv.leader);
    return v && f.what && { p: v, what: f.what }; } },
  stages: [
    { out: [{ id: 'Swore', p: 1, text: '{a} swore to get back {w}.', then: 'next' }] },
    { cool: 4, out: [
      { id: 'Traced', p: 1, text: '{A} traced {w} to a dealer at another town.', then: 'next' },
      { id: 'Cold', p: .7, text: '{A} could find no trace of {w}.', then: 'done' }] },
    { out: [
      { id: 'Bought', w: c => c.a.coin > 20 * c.DAY * 10 ? 1.2 : .2, text: '{A} bought back {w}, and paid twice what it was worth.', size: 2, then: 'done', fx: c => c.coin(c.a, -.4) },
      { id: 'Took', w: c => 2 - V(c.a, 'fair'), text: '{A} had {w} taken back by night.', size: 3, then: 'done' },
      { id: 'Gone', p: .5, text: '{w} had been sold over the sea before {A} got there.', then: 'done' }] }] });

goal({ key: 'leaveMarriage', theme: 'love & family', who: (p, c) => c.grown(p) && c.married(p), rate: .00012,
  target: (p, c) => p.spouse,
  from: { secretAffairFound: (f, c) => { const a = c.P(f.actor); const sp = a && c.married(a) && c.P(a.spouse); return sp && { p: sp, target: a.id }; } },
  stages: [
    { out: [{ id: 'Unhappy', p: 1, text: '{a} told the elders of {p} that they could no longer live with {t}.', size: 2, then: 'next' }] },
    { out: [
      { id: 'Released', w: c => V(c.a, 'fair'), text: 'The elders of {p} released {A} from the marriage to {t}.', size: 2, then: 'done', fx: c => { if (c.t) { c.t.spouse = null;
        c.a.spouse = null; } } },
      { id: 'Refused', p: 1, text: 'The elders of {p} told {A} to go home to {t}.', then: 'next' }] },
    { cool: 4, out: [
      { id: 'Fled', w: c => c.leaderish(c.a) ? 0 : .6, leaves: true, alt: '{A} meant to leave {t}, and stayed.', text: '{A} left {t} and {p} without leave.', size: 2, then: 'done',
        fx: c => { if (!c.leave(c.a)) return false; c.unwed(c.a); return true; } },
      { id: 'Stayed', p: 1, text: '{A} stayed with {t}, and in time they made a kind of peace.', then: 'done' }] }] });

goal({ key: 'sponsor', theme: 'learning', who: (p, c) => c.grown(p) && p.coin > 15 * c.DAY * 10 && V(p, 'mercy') > 1, rate: .0002,
  from: { schoolGrew: (f, c) => { const x = c.pick(c.alive().filter(p => p.place === f.place && c.grown(p) && p.coin > 15 * c.DAY * 10 && p.id !== f.actor)); return x && { p: x };
    }, studentSurpassed: (f, c) => { const x = c.pick(c.alive().filter(p => p.place === f.place && c.grown(p) && p.coin > 15 * c.DAY * 10)); return x && { p: x }; } },
  target: (p, c) => { const kids = x => (c.P(x) || { children: [] }).children, gps = p.parents.flatMap(x => (c.P(x) || { parents: [] }).parents);
    const fam = new Set([...p.children, ...p.children.flatMap(kids), ...p.parents.flatMap(kids), ...gps.flatMap(kids), ...gps.flatMap(kids).flatMap(kids)]);
    /* children, grandchildren, siblings, aunts/uncles, cousins */ const k = c.pick(c.alive().filter(o => c.age(o) >= 10 && c.age(o) < 16 && o.place === p.place && !fam.has(o.id)
    && !o.parents.some(x => fam.has(x)) && o.parents.every(x => !c.P(x) || c.P(x).coin < p.coin * .5))); return k && k.id; }, /* a poor child, not their own kin */
  stages: [
    { out: [{ id: 'Took', p: 1, text: '{a} paid for {t}, a poor child of {p}, to be taught.', then: 'next', fx: c => c.coin(c.a, -.2) }] },
    { cool: 40, out: [
      { id: 'Rose', w: c => c.t && !c.t.died && c.grown(c.t) ? 1 : 0, text: '{t}, whom {A} had paid to teach, rose to be one of the first people of {p}.', size: 3, then: 'done',
        fx: c => c.t && c.rep(c.t, 3) },
      { id: 'Ungrateful', w: c => c.t && !c.t.died && c.grown(c.t) ? .5 : 0, text: '{t}, whom {A} had paid to teach, turned against their old patron.', size: 2, then: 'done',
        fx: c => c.grudge(c.a, c.t, 2) },
      { id: 'Nothing', p: .6, text: '{t}, whom {A} had paid to teach, came to nothing much.', then: 'done' }] }] });

goal({ key: 'rebuildHome', theme: 'family & home', who: (p, c) => c.grown(p),
  from: { townFire: (f, c) => { const x = c.pick(c.alive().filter(p => p.place === f.place && c.grown(p) && p.role === 'head')); return x && { p: x, what: 'the fire in ' + f.street };
    }, flood: (f, c) => { const x = c.pick(c.alive().filter(p => p.place === f.place && c.grown(p) && p.role === 'head')); return x && { p: x, what: 'the flood' }; } },
  stages: [
    { out: [{ id: 'Began', p: 1, text: '{a} began rebuilding the house lost in {w}.', then: 'next', fx: c => c.coin(c.a, -.3) }] },
    { cool: 4, out: [
      { id: 'Done', p: 1, text: '{A} rebuilt the house lost in {w}, bigger than before.', then: 'done' },
      { id: 'Help', p: .7, text: 'Neighbours who had lost nothing came to help {A} rebuild, and that was never forgotten.', size: 2, then: 'done', fx: c => c.friend(c.a) },
      { id: 'Moved', w: c => c.leaderish(c.a) ? 0 : .4, leaves: true, alt: '{A} gave up rebuilding, and lived in a borrowed house.',
        text: '{A} gave up rebuilding and moved the household away from {p}.', then: 'done', fx: c => c.leave(c.a, true) }] }] });

goal({ key: 'foreignWays', theme: 'places & settling', who: (p, c) => c.grown(p) && c.age(p) < 40 && V(p, 'outsiders') > .9,
  from: { strangersStayed: (f, c) => { const x = c.pick(c.alive().filter(p => p.place === f.place && c.grown(p) && c.age(p) < 40 && V(p, 'outsiders') > .9)); return x && { p: x, what: f.who }; } },
  stages: [
    { cool: 2, out: [{ id: 'Took', p: 1, text: '{a} took up the ways of {w}, and dressed and spoke like them.', then: 'next' }] },
    { cool: 6, out: [
      { id: 'Bridge', p: 1, text: '{A} became the one {p} sent to speak with {w}.', size: 2, then: 'done', fx: c => c.rep(c.a, 1) },
      { id: 'Cast', p: .5, text: '{A}\'s family cast them out for living like {w}.', size: 2, then: 'done' },
      { id: 'Wed', w: c => c.married(c.a) ? 0 : .6, marries: true, alt: '{A} hoped to marry among {w}, and was refused.', size: 2, then: 'done', fx: c => c.wedAny(c.a,
        'against the wishes of the family', o => o.people !== c.a.people) }] }] });


// ---- revivals: old matters taken up again by someone new, for reasons of their own (started only by the fates, rarely).
// {w} always names the old matter with its year, so the reader knows how long it lay.
goal({ key: 'reclaim', theme: 'family & home', revival: true, who: (p, c) => c.grown(p),
  stages: [
    { out: [{ id: 'Swore', p: 1, text: '{a}, young and out to make a name, swore to win back {w}.', size: 2, then: 'next' }] },
    { cool: 4, out: [
      { id: 'Bought', w: c => c.a.coin > 20 * c.DAY * 10 ? 1 : .2, text: '{A} paid what was asked and won back {w}; the old people of the family wept.', size: 3, then: 'done',
        fx: c => c.coin(c.a, -.5) },
      { id: 'Claimed', w: c => V(c.a, 'fair'), text: '{A} laid the family\'s claim to {w} before the elders of {p}, and they heard it.', size: 2, then: 'done' },
      { id: 'Refused', p: .8, text: 'Those who held {w} would not give it up, and {A} made enemies trying.', size: 2, then: 'done' }] }] });

goal({ key: 'resettle', theme: 'places & settling', revival: true, who: (p, c) => c.grown(p),
  stages: [
    { out: [{ id: 'Led', p: 1, text: '{a} gathered families with no land of their own to settle {w}.', size: 3, then: 'next' }] },
    { cool: 4, out: [
      { id: 'Rooted', p: 1, text: 'The families {A} led cleared the empty houses of {w} and planted the old fields again.', size: 3, then: 'done' },
      { id: 'Driven', p: .7, text: 'Whatever had emptied {w} was still there; the families {A} led came back within the year.', size: 2, then: 'done' },
      { id: 'Claimed', p: .5, text: 'The heirs of those who once held {w} came to claim it from the families {A} had led there.', size: 3, then: 'done' }] }] });

goal({ key: 'reattempt', theme: 'magic', revival: true, who: (p, c) => c.grown(p),
  stages: [
    { out: [{ id: 'Found', p: 1, text: '{a} found the old notes of {w}, and set out to learn why.', size: 2, then: 'next' }] },
    { cool: 6, out: [
      { id: 'Understood', p: 1, text: '{A} found the mistake in {w}, and wrote it down for the college.', size: 2, then: 'done' },
      { id: 'Tried', p: .6, text: '{A} tried {w} again, and this time it held.', size: 4, then: 'done' },
      { id: 'Again', p: .5, text: '{A} tried {w} again, and it went wrong the same way.', size: 4, then: 'done' }] }] });

goal({ key: 'oldMystery', theme: 'mystery', revival: true, who: (p, c) => c.grown(p),
  stages: [
    { out: [{ id: 'Asked', p: 1, text: '{a} began asking the oldest people of {p} about {w}; no one had ever explained it.', size: 2, then: 'next' }] },
    { cool: 6, out: [
      { id: 'Answer', p: .6, text: '{A} found an answer to {w} in the memories of the old, and not the one anyone expected.', size: 3, then: 'done' },
      { id: 'Nothing', p: 1, text: '{A} gave up on {w}; the old people had told it too many ways.', then: 'done' }] }] });

goal({ key: 'wakeHunt', theme: 'beasts & the wild', revival: true, who: (p, c) => c.grown(p),
  stages: [
    { out: [{ id: 'Sought', p: 1, text: '{a}, eager for a name, set out to find the lair of {w}.', size: 3, then: 'next' }] },
    { cool: 4, out: [
      { id: 'Found', p: .8, text: '{A} found where {w} lies, and came home and told no one but the elders.', size: 3, then: 'done' },
      { id: 'Lost', p: .6, text: '{A} searched the wild country for {w} for a season and came home with nothing but stories.', size: 2, then: 'done' }] }] });

require('./lives_cata.js')(goal, V);
module.exports = { list: L };
