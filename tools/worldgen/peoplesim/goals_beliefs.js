// Root 9, faiths, sects and schools (2026-12-18; weak spots 9.1, 9.2, 9.3; 9.4 is in goals_faith.js).
// 9.1 Each town keeps the share of its people who follow each faith, starting from the peoples who live there. A shrine that
//     feeds the town in a famine wins followers; a faith whose prayers visibly fail in a disaster loses some; a ruler's faith
//     gains a little in his towns each year; a faith strong next door seeps across. Children born in a town take a faith in
//     proportion to the town's shares.
// 9.2 A new teaching (sectFounded) becomes a sect with followers in its town and an issue it takes a side on. It grows while its
//     issue is live nearby (the Overgrowth taking towns, workings going wrong, hunger, a cataclysm) and fades when it is not;
//     a sect that grows large enough splits from its faith in that town.
// 9.3 A school (schoolFounded) trains clerks, healers and mage-hands. Houses within two days of a working school collect taxes
//     better and lose fewer to sickness; a school whose town is sacked or swallowed closes and its learning scatters. Own dice.
(() => {
  let fs_ = SEED * 7001 + 53; const fr = () => ((fs_ = (fs_ * 16807) % 2147483647) / 2147483647);
  const faithOfPeople = p => (PEOPLES[p] || {}).faith || 'the Old Stones';
  const sharesOf = pl => { if (!pl.faithShares) { const m = EXT.mixOf ? EXT.mixOf(pl) : { [pl.people || 'Roduro']: 1 }; pl.faithShares = {};
    for (const [p, s] of Object.entries(m)) { const fa = faithOfPeople(p); pl.faithShares[fa] = (pl.faithShares[fa] || 0) + s; } } return pl.faithShares; };
  const move = (pl, fa, amt) => { const s = sharesOf(pl); for (const k of Object.keys(s)) s[k] *= 1 - amt; s[fa] = (s[fa] || 0) + amt; for (const k of Object.keys(s)) if (s[k] < .01) delete s[k]; };
  EXT.faithSharesOf = pl => sharesOf(pl);
  EXT.faithFor = (people, pn) => { const pl = pn && W.places[pn]; if (!pl) return null; const s = sharesOf(pl); let r = fr() * Object.values(s).reduce((a, b) => a + b, 0);
    for (const [k, v] of Object.entries(s)) { r -= v; if (r <= 0) return k; } return null; };
  // schools
  W.schools = W.schools || [];
  const schoolNear = pl => W.schools.some(s => !s.closed && W.places[s.place] && (s.place === pl.name || (EXT.placeDist && EXT.placeDist(s.place, pl.name) <= 2)));
  EXT.schoolMult = f => (f.places || []).some(n => W.places[n] && schoolNear(W.places[n])) ? 1.06 : 1;
  EXT.healMult = pl => schoolNear(pl) ? .8 : 1;
  W.sects = W.sects || [];
  const issueOf = v => /green|forest|overgrowth|thorn/i.test(v || '') ? 'overgrowth' : /magic|working|mage/i.test(v || '') ? 'magic' : /hunger|bread|harvest/i.test(v
    || '') ? 'hunger' : ['overgrowth', 'magic', 'hunger', 'wealth'][Math.floor(fr() * 4)];
  let idx = 0;
  HOOKS.economy.push(() => {
    for (; idx < W.facts.length; idx++) { const x = W.facts[idx]; const pl = x.place && W.places[x.place];
      if (x.verb === 'sectFounded' && pl) { const a = P(x.actor);
        W.sects.push({ id: W.sects.length, founder: x.actor, faith: a ? a.faiths[0].faith : null, place: x.place, issue: issueOf(x.vision), followers: x.followers || 20, y: W.year, ended: null }); }
      if (x.verb === 'schoolFounded' && pl) W.schools.push({ place: x.place, art: x.art || null, by: x.actor, y: W.year, closed: null });
      if ((x.verb === 'townSacked' || x.verb === 'swallowed' || x.verb === 'placeSwallowed') && pl) for (const s of W.schools) if (!s.closed && s.place === x.place) { s.closed = W.year;
        fact({ verb: 'schoolClosed', place: x.place, size: 2, art: s.art }); }
      if (x.verb === 'famine' && pl) { const top = Object.entries(sharesOf(pl)).sort((a, b) => b[1] - a[1])[0]; if (top && fr() < .3) { move(pl, top[0], .05);
        fact({ verb: 'shrineFed', place: x.place, size: 2, faith: top[0] }); } }
      if (['townFire', 'flood', 'sicknessCame'].includes(x.verb) && pl) { const h = pl.holder && W.factions[pl.holder]; const fa = h && faithOfPeople(h.people);
        if (fa && fr() < .25) { const s = sharesOf(pl); const other = Object.keys(s).find(k => k !== fa); if (other) move(pl, other, .03); } } }
    if (W.season !== 4) return;
    for (const pl of Object.values(W.places)) { if (pl.swallowed) continue; sharesOf(pl); const h = pl.holder && W.factions[pl.holder]; const lead = h && HELP.leaderOf(h);
      if (lead && !lead.died && lead.faiths && lead.faiths[0]) move(pl, lead.faiths[0].faith, .01);
      const nb = (NEIGHBOURS || []).filter(e => e.includes(pl.name)).map(e => W.places[e[0] === pl.name ? e[1] : e[0]]).filter(o => o && !o.swallowed);
      for (const o of nb) for (const [k, v] of Object.entries(sharesOf(o))) if (v > .6 && (sharesOf(pl)[k] || 0) < .5 && fr() < .1) move(pl, k, .01); }
    // sects grow on live issues and fade on dead ones
    for (const s of W.sects) { if (s.ended) continue; const pl = W.places[s.place]; if (!pl || pl.swallowed) { s.ended = W.year; continue; }
      let live = 0; for (let i = W.facts.length - 1; i >= 0 && W.facts[i].y >= W.year - 3; i--) { const v = W.facts[i].verb;
        if ((s.issue === 'overgrowth' && /swallow|creep/i.test(v)) || (s.issue === 'magic' && /working|cata/i.test(v)) || (s.issue === 'hunger' && /famine|badHarvest/.test(v))
        || (s.issue === 'wealth' && /taxRaised|taxFlight|townSacked/.test(v))) live++; }
      s.followers = Math.max(0, Math.round(s.followers * (live ? 1.12 : .93)));
      if (s.followers < 10) { s.ended = W.year; fact({ verb: 'sectFaded', place: s.place, size: 1, issue: s.issue, founder: s.founder }); }
      else if (s.followers > (pl.size || 1000) * .15 && !s.split) { s.split = W.year; const name = 'the Followers of ' + (P(s.founder) ? P(s.founder).name : 'the Teaching');
        move(pl, name, .12); fact({ verb: 'sectSplit', place: s.place, size: 3, faith: s.faith, sect: name, issue: s.issue, founder: s.founder }); } }
  });
})();
