/* goals_wonders.js: rare wonders (stage 4, magic). Once or twice in a history something happens at one town that nobody did and nothing explains. It lasts a while, changes what it changes, and stops.
   The record never says why; each people has its own account, and none is marked as right. What people do about it is a want (wants_wonder.js). Writes W.wonders, facts wonderCame, wonderEnded.
   Its own dice. Runs before: goals_wants.js. */
(() => {
  const D = require('./wonders_data.js'), vr = HELP.dice(10267, 29), ALL = W.wonders = [], pick1 = l => l[Math.floor(vr() * l.length)];
  const start = W.year, span = Math.max(1, (typeof END !== 'undefined' ? END : start + 150) - start), when = [.1 + vr() * .8, vr() < .55 ?
    .1 + vr() * .8 : null].filter(x => x != null).map(x => start + Math.floor(x * span));
  const live = (place, key) => ALL.find(o => o.place === place && o.key === key && !o.ended);
  EXT.wonderAt = (place, key) => live(place, key) || null;
  HOOKS.economy.push(() => {
    if (W.season !== 2) return;
    for (const y of when) if (y === W.year) { const ts = HELP.liveTowns().filter(t => (t.size || 0) > 300); if (!ts.length) continue; const t = pick1(ts);
      const left = D.WHAT.filter(w => !ALL.some(o => o.key === w.key) && (!w.coast || t.coast)), w = pick1(left), years = pick1([2, 3, 3, 5, 9]);
      const o = { id: ALL.length, key: w.key, place: t.name, y: W.year, until: W.year + years, years, ended: null }; ALL.push(o);
      o.fact = fact({ verb: 'wonderCame', place: t.name, key: w.key, size: 5, fac: t.holder }).id; if (w.does) w.does({ W, HELP, EXT, P, alive, age, kill, vr }, t, o); }
    for (const o of ALL) if (!o.ended && W.year >= o.until) { o.ended = W.year; const w = D.WHAT.find(z => z.key === o.key), t = W.places[o.place], more = w.stops ? w.stops({ W, story: o.story,
      HELP, EXT, P,
      alive, age, kill, vr }, t, o) || {} : {};
      fact({ verb: 'wonderEnded', place: o.place, key: o.key, years: o.years, size: 4, cause: o.fact, ...more });
      const s = o.story, a = s && P(s.who), q = s && s.other && P(s.other); /* and how it was for the one it had meant something to */
      if (a && !a.died && a.place && (!s.other || q)) {fact({ verb: 'wonderClose', actor: a.id, other: s.other, place: a.place, at0: o.place, moved: a.place !== o.place || undefined, key: o.key,
        size: 3, life: 'wonder', want: s.want,
        wantOf: s.root, because: o.fact, cause: o.fact });
        if (o.key === 'oneVoice' && a.place === o.place) L(a.id, s.other).griev = Math.min(10, L(a.id, s.other).griev + 5); }}
  });
})();
