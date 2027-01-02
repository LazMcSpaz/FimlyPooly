/* goals_marks.js: lasting marks (stage 4, magic). "Has lost her voice", "no bargain of his holds", "shares every wound with a Cragmaw": one list for people, towns and things.
   EXT.mark(id, key, o) puts one on: o { cause: fact id, until: year or null, by: who brought it about, want, root, with: what it is tied to }. EXT.marked(id, key) gives the live one or null.
   EXT.liftMark(m, factId) ends it. What a mark does is here, in one place; what it is called is MARKS. Reads and writes people, coin, harvests. Writes W.marks, W.blights and facts magicGuarded,
   magicBeastDied, magicWorn (told as part of the story the mark came from). Its own dice. Runs before: goals_wants.js, goals_made.js. */
(() => {
  const kr = HELP.dice(10247, 5), LIST = W.marks = [], BL = W.blights = {};
  /* text: for the people's pages. lost: what they would want back. seals: no voice, no seat */
  const MARKS = { mute: { text: 'has lost the power of speech', lost: 'voice' }, sleepless: { text: 'can\'t sleep', lost: 'sleep' }, soured: { text: 'can\'t make a bargain that holds',
    lost: 'good name' },
    forgotten: { text: 'isn\'t known to somebody who loved them', lost: 'place' }, forgets: { text: 'has forgotten somebody they loved', lost: 'memory' },
      tied: { text: 'shares every wound with a beast', lost: '' },
    lame: { text: 'limps', lost: 'leg' }, blackHands: { text: 'has hands black to the wrist', lost: 'hands' }, rooted: { text: 'can\'t leave the town', lost: 'way out' }, foretold: {
      text: 'knows how they will die', lost: '' },
    haunted: { text: 'has an ancestor in the house who won\'t leave', lost: 'peace' }, ill: { text: 'carries somebody else\'s sickness', lost: 'health' }, lostWay: {
      text: 'can\'t find the way anywhere alone', lost: 'way' },
    barren: { text: 'will have no more children', lost: 'children' }, secretless: { text: 'can\'t keep a secret', lost: 'secrets' }, borrowed: { text: 'speaks with somebody else\'s voice', lost: '' },
    wrongFace: { text: 'isn\'t known by their own kin', lost: 'face' }, hungry: { text: 'is never full', lost: 'ease' }, aged: { text: 'is older than their years', lost: 'years' }, unlucky: {
      text: 'has no luck at all', lost: 'luck' },
    guarded: { text: 'can\'t be hurt until they are grown', lost: '' }, small: { text: 'doesn\'t grow', lost: 'years' }, held: { text: 'is held at the last breath', lost: 'death' }, charmed: {
      text: 'loves somebody they didn\'t choose', lost: 'heart' },
    twinned: { text: 'feels every hurt of somebody else', lost: '' }, unhurt: { text: 'can\'t be touched by a blade', lost: '' }, handless: { text: 'has lost the use of their hands',
      lost: 'hands' }, craftless: { text: 'was a mage once', lost: 'craft' },
    cold: { text: 'doesn\'t grieve, or care', lost: 'heart' }, oathbound: { text: 'is bound by an oath that takes the voice of whoever breaks it', lost: 'freedom' } };
  EXT.MARKS = MARKS;
  EXT.mark = (id, key, o = {}) => { const m = { id: LIST.length, on: id, key, text: MARKS[key].text, y: W.year, until: o.until || null, cause: o.cause, by: o.by || null, want: o.want,
    root: o.root, with: o.with || null,
    row: o.row || null, ended: null }; LIST.push(m); return m; };
  const live = m => !m.ended && (m.until == null || m.until > W.year);
  EXT.marked = (id, key) => LIST.find(m => m.on === id && m.key === key && live(m)) || null;
  EXT.liftMark = (m, f) => { m.ended = W.year; m.endedBy = f; };
  /* a town's fields go bad: for how many years, and the best harvest they can have (1 is an ordinary year) */
  EXT.blight = (place, years, best, cause) => { BL[place] = { from: W.year + (W.season > 2 ? 1 : 0), until: W.year + years, best, cause }; };
  EXT.blightAt = (pl, v) => { const b = BL[pl.name]; return b && b.until >= W.year && b.from <= W.year ? Math.min(v, b.best) : v; };
  const tell = (m, verb, more) => fact({ verb, place: (P(m.on) || {}).place, size: 3, life: 'magic', want: m.want, wantOf: m.root, because: m.cause, cause: m.cause, actor: m.on, row: m.row,
    beast: m.with, ...more });

  /* a tied beast stands between its person and whoever comes for them */
  EXT.markStops = (kind, x) => { const v = x.victim, pl = W.places[x.place];
    if (/^(raid|siege)$/.test(kind) && pl && (pl.dreadUntil || 0) > W.year && kr() < .7) return { dread: pl.name }; /* nobody will come down that road */
    if (v && kind === 'kill' && EXT.marked(v.id, 'unhurt')) { const q = [v.spouse, ...v.children, ...v.parents].map(P).find(k => k && !k.died); if (q && kr() < .5) {
      q.diedOf = 'a blow meant for somebody else'; const m = EXT.marked(v.id, 'unhurt'); m.told = (m.told || 0) + 1; tell(m, 'magicTurned', { target: q.id, again: m.told > 1 || undefined,
        quiet: m.told > 2 || undefined });kill(q, null); }
      return EXT.marked(v.id, 'unhurt'); }
    if (v && /^(kill|sickness)$/.test(kind) && EXT.marked(v.id, 'guarded')) return EXT.marked(v.id, 'guarded'); if (!v || (kind !== 'kill' && kind !== 'theft')) return null;
      const m = EXT.marked(v.id, 'tied'); if (!m || kr() > .65) return null;
    const hurt = kind === 'kill' && kr() < .4 && !EXT.marked(v.id, 'lame'); const f = tell(m, 'magicGuarded', { target: x.actor, trouble: kind, hurt, quiet: m.told > 1 || undefined });
      m.told = (m.told || 0) + 1;
    if (hurt) EXT.mark(v.id, 'lame', { cause: f.id, want: m.want, root: m.root }); return m; };

  HOOKS.economy.push(() => {
    if (W.season !== 2) return;
    for (const m of LIST) { if (!live(m)) continue; const p = P(m.on); if (!p) continue; if (p.died) { m.ended = p.died; if (m.key === 'twinned' && HELP.alive(P(m.with))) EXT.mark(m.with, 'ill',
      { cause: m.cause, want: m.want, root: m.root, row: m.row }); continue; }
      if (m.key === 'soured' || m.key === 'unlucky') p.coin *= .88;
      if (m.key === 'sleepless' && W.year - m.y > 1 && kr() < .07) { p.diedOf = 'want of sleep'; tell(m, 'magicWorn', { how: 'sleep' }); kill(p, null); }
      if (m.key === 'ill' && kr() < .15) { p.diedOf = 'somebody else\'s sickness'; tell(m, 'magicWorn', { how: 'ill' }); kill(p, null); }
      /* whoever can't reach the person can reach the beast */
      if (m.key === 'tied' && W.year > m.y) { const foe = alive().filter(q => q.place === p.place && q.id !== p.id && !q.captive && peek(q.id, p.id).griev > 3)[0];
        if (kr() < (foe ? .12 : .015)) { p.diedOf = 'the death of ' + m.with; tell(m, 'magicBeastDied', { target: foe ? foe.id : undefined, vis: foe ? 'hidden' : 'public' }); kill(p,
          foe ? foe.id : null); } } }
  });
  const births = EXT.birthMult; EXT.birthMult = p => (EXT.marked(p.id, 'barren') || (HELP.spouseOf(p) && EXT.marked(p.spouse, 'barren')) ? 0 : births ? births(p) : 1);
})();
