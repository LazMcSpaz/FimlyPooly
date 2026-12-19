// Life goals for worlds after a cataclysm, and for the end of realms (Laz, 2026-12-09). Read by lives_data.js.
// Each starts from a real fact; each stage writes a new fact. No past is invented.
module.exports = (goal, V) => {
  const isMage = (p, c) => !!(p.guild && (c.W.guilds || []).some(g => g.name === p.guild && g.kind === 'magic'));
  const near = (c, place) => c.alive().filter(q => c.grown(q) && q.place === place && !q.away && !q.captive && !c.leaderish(q));
  const pickIn = (c, place, f) => c.pick(near(c, place).filter(f || (() => true)));
  const cata = c => c.W.cata;

  // ---------------- ending it ----------------
  goal({ key: 'sealIt', once: true, theme: 'magic', trigP: .5, who: (p, c) => c.grown(p),
    from: { cataclysm: (f, c) => c.EXT.cataSealable() && { p: c.pick(c.alive().filter(q => c.grown(q) && !c.leaderish(q) && (isMage(q, c) || q.legend === 'hero') && q.id !== f.actor)), what: f.what },
      cataStrike: (f, c) => c.EXT.cataSealable() && { p: pickIn(c, f.place, q => isMage(q, c) || V(q, 'honour') > 1.3), what: f.what } },
    stages: [
      { out: [{ id: 'Vow', p: 1, text: '{a} swore to end {w}.', size: 3, then: 'next' }] },
      { cool: 6, out: [
        { id: 'Gathered', w: c => 1 + (c.a.renown || 0) * .2, text: '{A} gathered what was needed to try: old books, a relic, and companions who would not run.', then: 'next' },
        { id: 'GaveUp', p: .5, text: '{A} saw what {w} had become, and gave up the attempt.', then: 'done' }] },
      { cool: 4, out: [
        { id: 'Sealed', w: c => c.EXT.cataSealable() ? .35 + (c.a.renown || 0) * .05 : 0, text: '{A} went to the heart of {w} and sealed it.', size: 6, then: 'done',
          fx: c => { c.EXT.cataSeal(c.a, true); c.rep(c.a, 5); } },
        { id: 'Failed', p: .5, text: '{A} went to the heart of {w} and came back broken; it was weakened for a while, no more.', size: 3, then: 'done', fx: c => c.EXT.cataSeal(c.a, false) },
        { id: 'Died', p: .45, text: '{A} went to the heart of {w} and did not come back.', size: 4, then: 'done', fx: c => c.kill(c.a) }] }] });

  // ---------------- surviving ----------------
  goal({ key: 'scavenge', once: true, theme: 'survival', trigP: .35, who: (p, c) => c.grown(p) && c.age(p) < c.life(p) * .45,
    from: { cataLost: (f, c) => f.fled && { p: pickIn(c, f.fled, q => q.coin < 200 * c.DAY), what: f.place } },
    stages: [
      { out: [{ id: 'Went', p: 1, text: '{a} went back into {w}, lost now, to bring out what was left.', then: 'next' }] },
      { cool: 2, out: [
        { id: 'Rich', p: .4, text: '{A} came back from {w} with a sack of silver and would not say where it was found.', then: 'done', fx: c => c.coin(c.a, 2) },
        { id: 'Heirloom', p: .4, text: '{A} brought back a family\'s heirloom from {w}, and the family has owed {A} ever since.', then: 'done', fx: c => c.rep(c.a, 2) },
        { id: 'Died', p: .3, text: '{A} went into {w} again and was not seen after.', then: 'done', fx: c => c.kill(c.a) }] }] });

  goal({ key: 'reclaimHome', once: true, theme: 'survival', trigP: .3, who: (p, c) => c.grown(p),
    from: { cataLost: (f, c) => f.fled && f.how !== 'first' && { p: pickIn(c, f.fled, q => V(q, 'kin') > 1.1 || V(q, 'honour') > 1.2), what: f.place } },
    stages: [
      { out: [{ id: 'Vow', p: 1, text: '{a} swore to see {w} lived in again.', then: 'next' }] },
      { cool: 6, out: [
        { id: 'Camp', p: .45, text: '{A} led a few families back to the edge of {w} and kept a camp there, behind a ditch and stakes.', size: 3, then: 'done', fx: c => c.rep(c.a, 3) },
        { id: 'Driven', p: .4, text: '{A} led a few families back toward {w}; they were driven off, and some did not come back.', size: 3, then: 'done', fx: c => { if (c.pick([0,
          1])) c.kill(c.a); } },
        { id: 'Old', p: .3, text: '{A} grew old still talking about going back to {w}.', then: 'done' }] }] });

  goal({ key: 'caravan', once: true, theme: 'trade & wealth', trigP: .3, who: (p, c) => c.grown(p),
    from: { cataStrike: (f, c) => ({ p: c.pick(c.alive().filter(q => c.grown(q) && q.place !== f.place && q.coin > 150 * c.DAY && V(q, 'order') < 1.2 && !c.leaderish(q))), what: f.place }),
      cataRaiders: (f, c) => ({ p: pickIn(c, f.place, q => q.coin > 150 * c.DAY), what: f.place }) },
    stages: [
      { out: [{ id: 'Set', p: 1, text: '{a} began running armed caravans between the towns still standing, at three times the old prices.', then: 'next' }] },
      { cool: 4, out: [
        { id: 'Fortune', p: .5, text: '{A} made a fortune on the caravans, and bought a house in {p}.', then: 'done', fx: c => c.coin(c.a, 3) },
        { id: 'Lost', p: .35, text: '{A} lost a whole caravan on the road, and everyone who rode with it.', then: 'done', fx: c => c.coin(c.a, -.8) },
        { id: 'Killed', p: .15, text: '{A} was killed on the road with a caravan.', then: 'done', fx: c => c.kill(c.a) }] }] });

  goal({ key: 'blameMages', once: true, theme: 'justice', trigP: .5, who: (p, c) => c.grown(p) && V(p, 'mercy') < 1.1,
    from: { cataclysm: (f, c) => f.actor && ['rift', 'wildmagic', 'silence', 'sundering', 'longdark',
      'drowning'].includes(f.kind) && { p: c.pick(c.alive().filter(q => c.grown(q) && !isMage(q, c) && V(q, 'mercy') < 1 && !c.leaderish(q))), what: f.what } },
    stages: [
      { out: [{ id: 'Rouse', p: 1, text: '{a} said the mages had brought {w} down on everyone, and that they should answer for it.', size: 3, then: 'next' }] },
      { cool: 2, out: [
        { id: 'Mob', p: .5, text: 'A crowd led by {A} burned a mage\'s house in {p}; the mage escaped with nothing.', size: 3, then: 'done' },
        { id: 'Hanged', p: .25, text: 'A crowd led by {A} hanged a mage in {p}, who had had nothing to do with {w}.', size: 4, then: 'done',
          fx: c => { const m = c.pick(c.alive().filter(q => isMage(q, c) && q.place === c.a.place && !c.leaderish(q))); if (m) c.kill(m); } },
        { id: 'TalkedDown', p: .35, text: '{A} was talked down by the elders of {p} before anyone was hurt.', then: 'done' }] }] });

  goal({ key: 'embrace', once: true, theme: 'faith & prophecy', trigP: .45, who: (p, c) => c.grown(p),
    from: { cataCult: (f, c) => ({ p: c.pick(c.alive().filter(q => c.grown(q) && q.id !== f.actor && !c.leaderish(q) && V(q, 'piety') > 1)), target: f.actor, what: f.cult }) },
    stages: [
      { out: [{ id: 'Joined', p: 1, text: '{a} joined {w}, against the pleading of their family.', then: 'next' }] },
      { cool: 3, out: [
        { id: 'Back', p: .35, text: 'The family of {A} brought them home from {w} by force.', then: 'done' },
        { id: 'Deeper', p: .4, text: '{A} rose high in {w}, and their family stopped speaking their name.', then: 'done' },
        { id: 'Gone', p: .25, text: '{A} walked into the lost lands with {w} and did not come out.', then: 'done', fx: c => c.kill(c.a) }] }] });

  goal({ key: 'keepRecords', once: true, theme: 'knowledge', trigP: .35, who: (p, c) => c.grown(p) && (p.people === 'Tadoro' || V(p, 'order') > 1.2),
    from: { cataLost: (f, c) => f.fled && { p: pickIn(c, f.fled, q => q.people === 'Tadoro' || V(q, 'order') > 1.2), what: f.place }, cataGuildFell: (f,
      c) => ({ p: c.pick(c.alive().filter(q => c.grown(q) && q.guild === f.guild)), what: f.guild }) },
    stages: [
      { out: [{ id: 'Saved', p: 1, text: '{a} set out to save the books and records of {w} before they were lost.', then: 'next' }] },
      { cool: 3, out: [
        { id: 'Kept', p: .6, text: '{A} carried the records of {w} to {p}, where they are still kept.', size: 3, then: 'done', fx: c => c.rep(c.a, 2) },
        { id: 'Burned', p: .4, text: 'The records of {w} that {A} had saved were burned in the hard years, for warmth.', then: 'done' }] }] });

  goal({ key: 'seekCure', once: true, theme: 'healing', trigP: .5, who: (p, c) => c.grown(p),
    from: { cataChangedSpread: (f, c) => ({ p: c.pick(c.alive().filter(q => c.grown(q) && !c.leaderish(q) && V(q, 'mercy') > 1.15)), what: f.what }) },
    stages: [
      { out: [{ id: 'Vow', p: 1, text: '{a} set out to find a cure for {w}.', then: 'next' }] },
      { cool: 5, out: [
        { id: 'Slowed', p: .35, text: '{A} found a draught that slowed {w}; it spread more slowly for some years.', size: 4, then: 'done',
          fx: c => { if (c.W.cata) c.W.cata.weak = c.W.year + 8; c.rep(c.a, 3); } },
        { id: 'Changed', p: .3, text: '{A} was changed by {w} while tending the changed.', size: 3, then: 'done' },
        { id: 'Nothing', p: .4, text: '{A} tried every cure in the old books against {w}, and none worked.', then: 'done' }] }] });

  goal({ key: 'rebuild', once: true, theme: 'survival', trigP: .3, who: (p, c) => c.grown(p),
    from: { cataWrecked: (f, c) => ({ p: pickIn(c, f.place, q => V(q, 'order') > 1), what: f.place }), quakeStruck: (f, c) => ({ p: pickIn(c, f.place, q => V(q, 'order') > 1),
      what: f.place }), stormStruck: (f, c) => ({ p: pickIn(c, f.place, q => V(q, 'order') > 1), what: f.place }) },
    stages: [
      { out: [{ id: 'Began', p: 1, text: '{a} set the people of {w} to rebuilding.', then: 'next' }] },
      { cool: 4, out: [
        { id: 'Done', p: .6, text: '{A} saw {w} rebuilt, plainer and stronger than before.', size: 3, then: 'done', fx: c => c.rep(c.a, 3) },
        { id: 'Left', p: .3, text: '{A} gave up on rebuilding {w} and moved away.', then: 'done' }] }] });

  goal({ key: 'warlord', once: true, theme: 'crime & secrets', trigP: .3, who: (p, c) => c.grown(p) && V(p, 'mercy') < .9,
    from: { cataRaiders: (f, c) => ({ p: c.pick(c.alive().filter(q => c.grown(q) && !c.leaderish(q) && V(q, 'mercy') < .9 && V(q, 'honour') < 1)), what: f.what }) },
    stages: [
      { out: [{ id: 'Band', p: 1, text: '{a} gathered desperate men in the years of {w} and began taking tolls on the roads.', size: 3, then: 'next' }] },
      { cool: 4, out: [
        { id: 'Lord', p: .35, text: '{A} became a road-lord the towns paid rather than fought.', size: 3, then: 'done', fx: c => c.coin(c.a, 3) },
        { id: 'Hanged', p: .4, text: '{A} was caught and hanged at the gate of {p}.', size: 3, then: 'done', fx: c => c.kill(c.a) },
        { id: 'Turned', p: .25, text: '{A} turned the band into guards for the caravans, and was paid better for it.', then: 'done' }] }] });

  // ---------------- the end of realms ----------------
  goal({ key: 'restoreRealm', once: true, theme: 'power', trigP: .7, who: (p, c) => c.grown(p),
    from: { realmEnded: (f, c) => ({ p: c.pick(c.alive().filter(q => c.grown(q) && q.faction === f.fac && V(q, 'order') + V(q,
      'honour') > 2.2) ) || c.pick(c.alive().filter(q => c.grown(q) && q.faction === f.fac)), what: f.what }) },
    stages: [
      { out: [{ id: 'Vow', p: 1, text: '{a} swore that {w} would rise again.', size: 3, then: 'next' }] },
      { cool: 6, out: [
        { id: 'Gathered', p: .45, text: '{A} won back the oath of one old sworn house to {w}, though only in secret.', size: 3, then: 'next', fx: c => c.rep(c.a, 2) },
        { id: 'Mocked', p: .35, text: '{A} rode from town to town calling on the old houses of {w}, and was laughed at in most of them.', then: 'next' },
        { id: 'Killed', p: .2, text: '{A} was killed by those who wanted no return of {w}.', size: 3, then: 'done', fx: c => c.kill(c.a) }] },
      { cool: 8, out: [
        { id: 'Passed', w: c => c.age(c.a) >= 60 ? .45 : 0, text: '{A} died old, and passed the claim to {w} to a child who keeps it in a locked box.', then: 'done', fx: c => c.kill(c.a) },
        { id: 'Field', p: .3, text: '{A} raised a banner of {w} and was beaten in the field; the banner was burned.', size: 4, then: 'done', fx: c => { if (c.pick([0, 1])) c.kill(c.a); } },
        { id: 'Settled', p: .3, text: '{A} gave up the claim to {w} for a seat on a town council.', then: 'done', fx: c => c.office(c.a) }] }] });

  goal({ key: 'holdRealm', once: true, theme: 'power', trigP: .25, who: (p, c) => c.grown(p),
    from: { realmVassalBroke: (f, c) => !(c.W.realms || []).some(r => r.name === f.what && !r.ended) ? null : ({ p: c.pick(c.alive().filter(q => c.grown(q) && q.faction === f.tfac
      && !c.leaderish(q) && V(q, 'honour') > 1.1)), what: f.what }), realmProvinceRose: (f,
      c) => !(c.W.realms || []).some(r => r.name === f.what && !r.ended) ? null : ({ p: c.pick(c.alive().filter(q => c.grown(q) && q.faction === f.tfac && !c.leaderish(q) && V(q,
      'honour') > 1.1)), what: f.what }) },
    stages: [
      { out: [{ id: 'Vow', p: 1, text: '{a} swore to hold what was left of {w} together.', then: 'next' }] },
      { cool: 3, out: [
        { id: 'Held', w: c => (c.W.realms || []).some(r => r.name === c.g.what && !r.ended) ? .35 : 0,
          text: '{A} rode from house to house and kept the rest of {w} from breaking away for a few years.', size: 3, then: 'done', fx: c => { c.rep(c.a, 3);
          const r = (c.W.realms || []).find(r => r.name === c.g.what && !r.ended); if (r) r.shield = c.W.year + 5; } },
        { id: 'Fell', w: c => (c.W.realms || []).some(r => r.name === c.g.what && !r.ended) ? .3 : 0, text: '{A} died holding a ford for {w}.', size: 3, then: 'done', fx: c => c.kill(c.a) },
        { id: 'Turned', p: .35, text: '{A} saw how things were going, and made terms with the new masters.', then: 'done' }, { id: 'TooLate',
          w: c => (c.W.realms || []).some(r => r.name === c.g.what && !r.ended) ? 0 : 2, text: 'There was nothing left of {w} for {A} to hold; {a} went home.', then: 'done' }] }] });
};
