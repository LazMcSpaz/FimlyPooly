/* chains.js: tells a chain of linked events so that someone who has read nothing else can follow it.
   One name per person, who they are to each other when they first appear, the reason where the record holds one,
   nothing said about a hidden cause except that nobody knew, repeats folded together, and how it stands at the end.
   Reads the world; changes nothing and rolls no dice. Used by sim.js (out/chains_N.md) and, later, by the games.
   Everything said here comes from the record. Where the record is silent, this is silent too. */
const { namesOf } = require('./names.js'), { called } = require('./causes.js');
const MARK = /\u0001([^\u0002]+)\u0002/g, CAP = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const MOST = 9; /* steps told from one chain; the rest are the smaller side branches */
const WORDNUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const num = n => WORDNUM[n] || String(n);
const times = n => n === 1 ? 'again' : (n === 2 ? 'twice' : num(n) + ' times') + ' more';
const list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0] || '';
/* openings that lose their capital when something is put in front; anything else may be a name */
const LOWER = new RegExp('^(Because|The|A|An|At|In|On|By|From|For|After|Since|When|With|Once|Through|Among|About|People|Families|Settlers|Farmers|Travellers|Diggers|Children|Ploughs|'
  + 'There|Folk|Beasts|Cast|Over|Out|Nobody|No|Every|Everyone|Most|Many|Some|Half|One|Two|Three|Several|'
  + 'Other|Fire|Winter|Sickness|Lights|Strange|Word|Raiders|Herders|Riders|Hungry|Neighbours|Work|Famine|Boats|Thieves|Soldiers|They|Nothing|Something)\\b');
const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isP = id => /^p\d/.test(id || '');
const peopleOf = f => [f.actor, f.target, f.other, ...(f.helpers || [])].filter(isP);
const hidden = f => f.vis === 'hidden' && !f.revealed;

/* how b is related to a, as a word for b ("son"), or null. wedBy(a, b): were they married by then? A later marriage is no tie yet */
function kinWord(P, a, b, wedBy = () => true) {
  const x = P(a), y = P(b); if (!x || !y) return null; const w = (f, m) => y.sex === 'F' ? f : m;
  const par = p => (p && p.parents || []), share = (p, q) => par(p).some(i => par(q).includes(i));
  if (par(x).includes(b)) return w('mother', 'father');
  if (par(y).includes(a)) return w('daughter', 'son');
  if (wedBy(a, b) && (wedBy(a, b) === 'yes' || x.spouse === b || y.spouse === a)) return w('wife', 'husband');
  if (share(x, y)) return w('sister', 'brother');
  if (par(x).some(i => par(P(i)).includes(b))) return w('grandmother', 'grandfather');
  if (par(y).some(i => par(P(i)).includes(a))) return w('granddaughter', 'grandson');
  if (par(x).some(i => P(i) && share(P(i), y))) return w('aunt', 'uncle');
  if (par(y).some(i => P(i) && share(P(i), x))) return w('niece', 'nephew');
  if (par(x).some(i => par(y).some(j => P(i) && P(j) && share(P(i), P(j))))) return 'cousin';
  const sx = wedBy(a, x.spouse) && P(x.spouse), sy = wedBy(b, y.spouse) && P(y.spouse);
  if (sx && par(sx).includes(b)) return w('mother-in-law', 'father-in-law');
  if (sy && par(sy).includes(a)) return w('daughter-in-law', 'son-in-law');
  if ((sx && share(sx, y)) || (sy && share(sy, x))) return w('sister-in-law', 'brother-in-law');
  return null;
}

/* "a stone bridge over the river" the first time, "the stone bridge over the river" after that */
const LINK = new Set(['of', 'the', 'that', 'a', 'an', 'in', 'to', 'on', 'for', 'at', 'from', 'who', 'and', 'with', 'by']);
function second(s, seen) {
  const out = s.replace(/(?<![\p{L}ʻ])([Aa]n?) ((?:[\wʻḍṭḌṬ-]+ ?){2,6})/gu, (m, art, rest) => { const w = rest.trim().split(' ');
    for (let k = w.length; k >= 2; k--) if (!LINK.has(w[k - 1]) && seen.has(w.slice(0, k).join(' '))) return (art[0] === 'A' ? 'The ' : 'the ') + rest;
    return m; });
  for (const m of s.matchAll(/(?<![\p{L}ʻ])[Aa]n? ((?:[\wʻḍṭḌṬ-]+ ?){2,6})/gu)) { const w = m[1].trim().split(' ');
    for (let k = 2; k <= w.length; k++) if (!/^(few|common|place|poor|handful)$/.test(w[0])) seen.add(w.slice(0, k).join(' ')); }
  return out;
}

/* houses named in the plural take plural words: "the Hearths of Ironden were at fault" */
const MANY = '(the (?:[\\w-]+ )?[\\w-]*(?:s|Folk|Kin)(?: of [A-Z][\\wʻ-]+)?)';
const number = s => s.replace(new RegExp(MANY + ' was\\b', 'gi'), (m, a) => (/(ss|flux)$/.test(a) ?
  m : a + ' were')).replace(new RegExp(MANY + ' (withdrew|sent|kept|lost|held|called|took) its\\b', 'gi'), '$1 $2 their')
  .replace(new RegExp('((?:land|waters) ' + MANY + ') claims\\b', 'gi'), '$1 claim')
  .replace(/\bTadoro\b/g, 'Ṭaḍoro');

function teller(W, h) {
  const P = h.P, names = namesOf(W, id => P(id) ? h.full(P(id)) : 'someone');
  const words = require('./words.js').render(W, { ...h, lineOnly: true, REF: id => '\u0001' + id + '\u0002' });
  const given = id => P(id) ? P(id).name : 'someone';
  /* who was married to whom, and since which fact: the living record forgets a marriage that ended */
  const WED = new Map(), pair = (a, b) => a < b ? a + b : b + a; let wedRead = 0;
  const wedBy = f => (a, b) => { for (; wedRead < W.facts.length; wedRead++) { const g = W.facts[wedRead];
      if (/^(marry|matchMade|elope)$/.test(g.verb) && g.actor && g.target && !WED.has(pair(g.actor, g.target))) WED.set(pair(g.actor, g.target), g.id);
      if (g.verb === 'leaveMarriageLoveOk' || g.verb === 'goToLoveAskOk') WED.set(pair(g.actor, g.other || g.target), g.id);
      if (g.life === 'leaveMarriage' && g.target && !WED.has(pair(g.actor, g.target))) WED.set(pair(g.actor, g.target), -1); }
    const at = a && b ? WED.get(pair(a, b)) : undefined; return at == null ? true : at < f.id ? 'yes' : false; };

  /* the order the chain is told in: from its start, and of the many things that followed, those that led on or weighed most */
  function steps(root, kids) {
    const weigh = id => (W.facts[id].size || 1) + (kids[id] || []).reduce((s, k) => s + 1 + weigh(k), 0), keep = new Set([root]), edge = [root];
    while (edge.length && keep.size < MOST) { const next = edge.flatMap(i => (kids[i] || []).filter(k => !keep.has(k))); if (!next.length) break;
      const best = next.sort((a, b) => weigh(b) - weigh(a) || a - b)[0]; keep.add(best); edge.push(best); }
    return [...keep].sort((a, b) => a - b).map(i => W.facts[i]);
  }

  /* a want is its own story: what gave rise to it, every step taken over it, whoever it moved next, and the few things that came of it */
  const MOST_AFTER = 3;
  function wantSteps(rootWant, kids) {
    const own = W.facts.filter(f => f.wantOf === rootWant && !f.quiet), first = own[0], ids = new Set(own.map(f => f.id));
    if (first.before != null) ids.add(first.before); if (first.because != null) ids.add(first.because);
    const ours = new Set(own.flatMap(peopleOf)), near = i => !ids.has(i) && !/^(settlersCame|festival\w*|converts?\w*)$/.test(W.facts[i].verb)
      && peopleOf(W.facts[i]).some(p => ours.has(p)) && W.facts[i].y - own[own.length - 1].y <= 30;
      /* only what comes back to the same people, in their own time */
    for (const f of own) if (f.came != null) ids.add(f.came);
    if (first.life === 'wonder') for (const i of kids[first.because] || []) if (W.facts[i].verb === 'wonderEnded') ids.add(i); /* and how it stopped */
    const edge = own.flatMap(f => kids[f.id] || []).filter(near); let n = 0;
    while (edge.length && n < MOST_AFTER) { const i = edge.sort((a, b) => a - b).shift(); ids.add(i); n++; edge.push(...(kids[i] || []).filter(near)); }
    const first1 = i => (W.facts[i].verb === 'getMadeKnown' && W.facts[i].old ? -1 : i); /* what people already knew comes before what happened to it */
    return [...ids].sort((a, b) => first1(a) - first1(b)).map(i => W.facts[i]);
  }
  /* what became of the one who wanted out, from the record of later marriages and deaths */
  function afterwards(F, told) {
    const first = F.find(f => f.want), still = first && (W.wants || []).find(w => w.root === first.wantOf); /* the history ends with someone still trying */
    if (still && P(still.who) && !P(still.who).died) return `In ${W.year}, ${given(still.who)} had still not given up.`;
    const o = first && first.life === 'getMade' && (W.made || []).find(m => m.root === first.wantOf); /* what became of a magical thing */
    if (o) { const more = o.gone ? 0 : o.uses - F.filter(f => /^getMade(Worked|Found|Called|Opened)$/.test(f.verb)).length; /* an ending needs no tally after it */
      const told = F.filter(f => /^object(Stolen|Taken|Sold)$/.test(f.verb)).length, moves = (o.old || o.relic) && !o.gone && !o.sealed ? (o.moves || 0) - told : 0, x = o.object != null &&
        W.objects[o.object];
      const now = moves > 0 && x ? `It changed hands ${moves === 1 ? 'once' : moves === 2 ? 'twice' : num(moves) + ' times'} more after that${o.gone || o.sealed ? '' : `, and in ${W.year} it was ` +
        `with ${x.holderFac}`}. ` : '';
      const k = !o.gone && !o.sealed && !now && W.objects && (P(o.isPlace ? o.keeper : (W.objects[o.object] || {}).holder) || null), rest = k && !k.died && (o.old || o.relic ||
        F[F.length - 1].y < W.year - 8) && (o.old || F.some(f => peopleOf(f).includes(k.id))) ? `In ${W.year} it was ${o.isPlace ?
        'still there' : `at ${k.place}`}${F.some(f => peopleOf(f).includes(k.id)) ? `, and ${given(k.id)} kept it` : ''}. ` : '';
      return now + (more > 0 ? `${{ calls: 'People went on coming home like that', feeds: 'It went on feeding the town in bad years', heals: 'It went on curing people',
        finds: 'It went on finding what was lost' }[o.quality]
        || 'It went on working'}, ${more === 1 ? 'once' : more === 2 ? 'twice' : `${more} times`} more. ` : '') + rest + (o.lostY ? `It was lost with ${o.place} in ${o.lostY}.`
        : '') || null; }
    if (!first || first.life !== 'leaveMarriage') return null;
    const last = F[F.length - 1], out = F.find(f => f.life === 'leaveMarriage' && f.ok && !f.mended);
    if (!out && first.want && F.find(f => f.reason === 'love') && /GaveUp$/.test(last.verb)) { /* what became of the one they gave up */
      const o = P(F.find(f => f.reason === 'love').other), m = o && W.facts.find(g => g.id > last.id && g.verb === 'marry' && [g.actor, g.target].includes(o.id));
      return !o ? null : m ? `${given(o.id)} married someone else in ${m.y}.` : o.died ? `${given(o.id)} never married.` : `${given(o.id)} had still not married in ${W.year}.`; }
    if (!out) return null;
    if (last.life === 'findParent' || F.some(f => /^goToLove/.test(f.verb))) return null;
    const a = P(first.actor), wed = W.facts.find(f => f.id > out.id && f.verb === 'marry' && (f.actor === a.id || f.target === a.id)), he = a.sex === 'F' ? 'She' : 'He';
    if (F.some(f => /^winBackSpouse\w+Ok$/.test(f.verb)) || out.way === 'Love' || (a.died && /Late$/.test(last.verb) && last.target === a.id)) return null;
    if (wed && !told.has(wed.id)) return `${given(a.id)} ${wed.y < last.y ? 'had married' : 'married'} again in ${wed.y}${wed.y < last.y ? '' : `, to ${names.at(wed.actor === a.id
      ? wed.target : wed.actor, wed)}`}.`;
    return a.died && !wed ? `${given(a.id)} never married again. ${he} died in ${a.died}.` : null;
  }

  /* the recorded reason, as the end of a sentence; null when there is none worth saying here */
  function reason(f, told, s) {
    if (/^(marry|elope|matchMade|omen)$/.test(f.verb)) return null; /* the line says it already */
    for (let w of [].concat(f.why || [])) { if (typeof w !== 'string' || w.length < 4) continue;
      if (/%|^the leader decided|council|gathering|advisors|^\w+$|^answering/.test(w)) continue; /* how it was decided, not why */
      w = w.replace(/ \(\d+ of 10\)/g, ''); const why = W.facts[f.cause], known = why && f.linked === 'because' && called(why, id => '\u0001' + id + '\u0002');
      if (/among their own people/.test(w) && why && told.has(why.id)) { const k = called(why, id => '\u0001' + id + '\u0002');
        return k && f.verb === 'exiled' ? ' for ' + k : k && !told.fresh && why.target !== f.actor ? '<over ' + k : null; }
      if (/^a personal grudge/.test(w)) return !f.linked ? '<out of ' + w : known && !told.fresh ? '<over ' + known : null; /* '<': said before the deed */
      if (/^the coalition/.test(w) && why && told.has(why.id)) return null;
      const weak = w.match(/^too little land, and (.*)$/); if (weak) return ', being short of land and seeing that ' + weak[1];
      if (/^passed over for /.test(w)) return f.verb === 'killHidden' ? '' : ', having been ' + w; /* the one who was passed over is the killer, whom nobody saw */
      if (/^threatened /.test(w) && f.target) return ', because \u0001' + f.target + '\u0002 had ' + w;
      if (/^had /.test(w)) continue;
      if (s.includes(w) || /^a slow settling|^the ruling of/.test(w)) continue; const m = w.match(/^(\d{3}): (.*)$/);
      if (m) { const c = W.facts[f.cause]; if (c && told.has(c.id) && c.y === +m[1]) return null; w = m[2] + (+m[1] === f.y ? '' : ' in ' + m[1]); }
      if (/^bad blood/.test(w)) return ', out of ' + w.replace(/^a /, 'a ');
      if (/^(fear of|hatred of|anger)/.test(w)) return ', out of ' + w;
      if (/^(they|he|she) /.test(w)) return ', because ' + w;
      if (/^(after|for|to|with|as) /.test(w)) return ', ' + w;
      if (/^(no|too little) /.test(w)) return ', having ' + w;
      if (/^the .* (were|was) (weak|strong|hungry|poor)/.test(w)) return ', because ' + w;
      if (/^(the|a|an) /.test(w)) return /Fail|Failed$/.test(f.verb) ? '<because of ' + w : ', because of ' + w; } /* the reason for trying, not for failing */
    return null;
  }

  /* put the people into a sentence: in full with their ties the first time, by their own name after that */
  function people(s, f, cast, out) {
    const double = id => [...cast.keys()].some(o => o !== id && given(o) === given(id)); /* two of the same name keep their houses */
    const said = new Set(), here = [];
    s = s.replace(new RegExp(MARK.source + ' \\([^)]*\\)', 'g'), '\u0001$1\u0002'); /* the house in brackets is said in the introduction */
    return s.replace(MARK, (m, id, at, all) => { const r = one(m, id, at, all); if (!here.includes(id)) here.push(id); return r; });
    function one(m, id, at, all) { const after = all.slice(at + m.length), full = names.at(id, f), name = /^['’]s/.test(after) && f.want && P(id) && !double(id) ? given(id) : full; /* "Gure's
       hands", not "Gure of the Deep-Wall House's hands" */
      if (!P(id)) return 'someone';
      const aside = t => /^['’]/.test(after) ? '' : /^[.,;:?!)]/.test(after) || !after ? ', ' + t : ', ' + t + ',';
      if (cast.has(id)) { const was = cast.get(id); cast.set(id, name);
        if (was !== name && !said.has(id) && !f.want && f.actor === id && f.verb !== 'tradePact') { said.add(id); const wed = name.startsWith(given(id) + ' of') || P(id).house
          && name.endsWith(P(id).house);
          return P(id).epithet && name.endsWith(P(id).epithet) ? name : wed && P(id).spouse ? given(id) + aside('now ' + name.slice(given(id).length + 1) + ' by marriage') : name; }
        return double(id) ? name : given(id); }
      const before = all.slice(0, at); /* the sentence may have said who they are already */
      if (/\b(children|child) (\u0001[^\u0002]+\u0002(, | and ))*$/.test(before)) { cast.set(id, name); said.add(id); out.news.push({ id, tie: 'child' }); return given(id); }
      if (/(?:\b(his|her|their|whose)|\u0002['’]s) (?:new )?(mother|father|sister|brother|daughter|son|wife|husband|kin) $|\bmarried to $/i.test(before)) { 
        /* married again since: say so, if the one before is in the story too */
        const w = before.match(/(wife|husband) $/), earlier = w && f.want && [...cast.keys()].some(q => q !== id && q !== f.actor && WED.has(pair(q, f.actor)) && WED.has(pair(id, f.actor)));
        cast.set(id, name); said.add(id); if (earlier) out.again = [w[1] + ' ' + name, 'second ' + w[1] + ' ' + name];
        out.news.push({ id, tie: 'kin' }); return name; }
      let tie = null; /* the closest tie wins: "Lihuna's daughter" before "Liwoa's sister" */
      const near = k => /^(mother|father|daughter|son|wife|husband)$/.test(k) ? 0 : /^(sister|brother)$/.test(k) ? 1 : 2;
      const ties = [...cast.keys()].reverse().map(o => ({ o, k: kinWord(P, o, id, wedBy(f)) })).filter(t => t.k).sort((a, b) => near(a.k) - near(b.k));
      for (const { o, k } of ties) {
        const seg = all.slice(all.slice(0, at).lastIndexOf('. ') + 1, at), ids = new Set([...seg.matchAll(MARK)].map(z => z[1]));
        const alone = (!/\bthey\b/.test(s) && here.length === 1 && here[0] === o) || (f.want && ids.size === 1 && ids.has(o)); /* "her husband" when only she has been named so far in the sentence */
        tie = alone ? (P(o).sex === 'F' ? 'her ' : 'his ') + k : (double(o) ? cast.get(o) : given(o)) + "'s " + k; break; }
      const sn = f.snap && ['actor', 'target', 'other'].map(r => f[r] === id && f.snap[r]).find(Boolean);
      cast.set(id, name); said.add(id); out.news.push({ id, tie });
      if (tie && /\b(duelist|mage|champion) $/.test(all.slice(0, at))) return name + aside(tie);
      if (tie && f.want && sn && sn.leader) return tie + ' ' + name + aside('leader of ' + sn.faction);
      if (tie) return tie + ' ' + name; /* "Ḍuqi's son Leḍe of ..." */
      return sn && sn.leader ? name + aside('leader of ' + sn.faction) : sn && !out.sides.has(sn.faction) && !s.includes(sn.faction)
        ? (out.sides.add(sn.faction), name + aside('of ' + sn.faction)) : name; }
  }

  /* how the matter stands: an open goal, an unpaid wrong, a grudge between living people, or a death */
  function ending(F, cast, kids) {
    const ids = new Set(F.map(f => f.id)), end = W.year, nm = id => given(id);
    const last = F[F.length - 1], main = [...cast.keys()].filter(id => peopleOf(last).includes(id)).concat([...cast.keys()]);
    for (const w of W.wrongs || []) if (ids.has(w.factId) && !w.closedHow && W.factions[w.to] && !W.factions[w.to].gone && W.factions[w.by] && !W.factions[w.by].gone)
      return `In ${end}, ${w.to} still held it against ${w.by}.`;
    for (const a of main) for (const b of main) { if (a === b || !P(a) || !P(b) || P(a).died || P(b).died) continue;
      const l = (W.links || {})[a + '|' + b]; if (l && l.griev >= 5) return `In ${end}, ${nm(a)} had still not forgiven ${nm(b)}.`; }
    const seen = new Set(F.filter(f => /\b(died|dead|killed|buried|drowned|fell)\b/.test(words.line(f) || '')).flatMap(peopleOf));
    const a = peopleOf(last)[0], p = a && P(a); if (!p || seen.has(a) || !cast.has(a)) return null;
    return p.died ? p.died >= last.y && p.died - last.y <= 3 ? `${nm(a)} died ${p.died === last.y ? 'that same year' : 'in ' + p.died}.` : null : null;
  }

  function tell(root, kids, chosen) {
    const F = chosen || steps(root, kids), cast = new Map(), told = new Map(), out = [], ctx = { sides: new Set(), news: [] }; const things = new Set(); let y = null, place = null, turn = 0;
    for (let i = 0; i < F.length; i++) { const f = F[i]; if (told.has(f.id)) continue;
      const fold = F.slice(i).filter(g => !(f.want && g !== f) && g.verb === f.verb && g.cause === f.cause && !told.has(g.id)); /* the same thing following from the same cause */
      let s = null;
      if (fold.length > 1 && f.verb === 'diedInSiege') { ctx.news = []; fold.forEach(g => told.set(g.id, 1));
        s = 'Among the dead ' + (fold.length > 1 ? 'were ' : 'was ') + list(fold.map(g => '\u0001' + g.actor + '\u0002')) + '.'; }
      else { s = words.line(f, i && F[i - 1].id === f.cause ? f.cause : null); told.set(f.id, 1);
        const again = F.slice(i + 1).filter(g => !f.want && g.verb === f.verb && g.actor === f.actor && g.target === f.target && g.place === f.place && g.ok === f.ok && g.actor
          && !(kids[g.id] || []).length);
        if (s && again.length) { again.forEach(g => told.set(g.id, 1)); 
          const more = `${times(again.length)} ${again[again.length - 1].y === f.y ? 'that year' : 'by ' + again[again.length - 1].y}.`;
          s = /;|, and /.test(s) ? s + ' The same happened ' + more : s.replace(/\.$/, '') + ', and ' + more;
        } }
      if (!s) continue; ctx.news = [];
      told.fresh = !!(i && F[i - 1].id === f.cause);
      const why = reason(f, told, s), had = new Set(cast.keys()); if (why) s = why[0] === '<' ? CAP(why.slice(1)) + ', ' + (/^The /.test(s) ? 't' + s.slice(1) : s) : s.replace(/\.$/, '') + why + '.';
      const plainStart = /^wonder(Came|Ended)$/.test(f.verb) || f.want && !/^\u0001/.test(s) && !/^[^ ]*\u0001/.test(s); /* a want's sentence opening on a reason, not on a name */
      ctx.again = null; s = people(s, f, cast, ctx); if (ctx.again) s = s.replace(ctx.again[0], ctx.again[1]);
      if (f.want) s = s.replace(/([.!?] )([a-zʻ])/g, (m, a, b) => a + b.toUpperCase());
      for (const id of cast.keys()) for (const nme of names.all(id)) if (nme !== cast.get(id) || had.has(id)) /* names written inside older words */
        if (had.has(id) && nme !== given(id) && !(f.epithet && nme.endsWith(f.epithet))) s = s.replace(new RegExp(esc(nme) + '(?! House)', 'g'), x => s.includes('now ' + x) ? x : given(id));
      if (f.verb === 'killHidden') s += f.shown && f.shown !== f.actor && P(f.shown)
        ? ` People blamed ${people('\u0001' + f.shown + '\u0002.', f, cast, ctx)}` : hidden(f) ? ' Nobody found out who did it.' : '';
      /* said when they were introduced */
      for (const id of had) s = s.replace(new RegExp(esc(given(id)) + " \\((?:the [^)]*|[^)]*'s (?:mother|father|son|daughter|sister|brother|wife|husband))\\)", 'g'), given(id));
      s = second(number(s).replace(/^By now /, ''), things);
      const c = W.facts[f.cause], sides = c ? [c.fac, c.tfac, c.ofac].filter(Boolean) : [];
      const known = !out.length || (f.want && /Wanted$/.test(f.verb)) || sides.includes(f.fac) || sides.includes(f.tfac) || peopleOf(f).some(id => had.has(id)) || ctx.news.some(x => x.tie) ||
        !peopleOf(f).length;
      if (c && hidden(c) && !told.has(c.id) && !(chosen && !out.length)) s += ' Nobody knew why.';
      const back = y != null && f.want && (/^(clearDebt|beBest|keepQuiet|leaveMarriage|magic|setRight|getMade|wonder|covet|freeSoul)Wanted$/.test(f.verb) || (f.verb === 'magicPrice' &&
        !f.waited)); /* these look
         back at the event just told */
      const long = f.verb === 'getMadeKnown' && f.old && !out.length; /* how things had always been: no year of its own */
      const when = back || long ? '' : y == null ? `In ${f.y}, ` : f.y === y ? '' : f.y === y + 1 ? (turn++ % 2 ? 'A year later, ' : 'The next year, ') : `In ${f.y}, `;
      const where = c && !known && f.place && !s.includes(f.place) ? (f.place === place ? `also at ${f.place}, ` : `over at ${f.place}, `) : '';
      const lead = when + where + (!out.length && f.place && !s.includes(f.place) ? `at ${f.place}, ` : ''), low = (LOWER.test(s) || plainStart) && !((f.thing || f.what) &&
        !/^the /.test(f.thing || f.what) && s.startsWith(f.thing || f.what)) ? s[0].toLowerCase() + s.slice(1) : s;
      out.push(CAP(lead ? lead + low.replace(/^by then /, '') : s)); if (!back && !long) y = f.y; if (f.place) place = f.place; }
    const e = chosen ? afterwards(F, told) : ending(F, cast, kids); if (e) out.push(e);
    return { root, text: out.join(' '), steps: F.map(f => f.id), lines: out };
  }

  const kidsNow = () => { const k = {}; for (const f of W.facts) if (f.cause != null && !f.quiet && !f.want) (k[f.cause] = k[f.cause] || []).push(f.id); return k; };
  /* every chain of at least `least` events, in the order they began */
  const all = (least = 3) => { const kids = kidsNow(), size = i => 1 + (kids[i] || []).reduce((s, k) => s + size(k), 0);
    const plain = W.facts.filter(f => f.cause == null && !f.want && kids[f.id] && size(f.id) >= least).map(f => tell(f.id, kids));
    const roots = [...new Set(W.facts.filter(f => f.want).map(f => f.wantOf))];
    return plain.concat(roots.map(w => wantSteps(w, kids)).filter(F => F.length >= Math.max(least,
      4)) .filter(F => !F.some(f => /^(magic|setRight|getMade)$/.test(f.life)) || F.some(f => f.ok))
      .filter(F => !F.some(f => f.verb === 'getMadeKnown') || F.filter(f => /^(getMade|freeSoul)/.test(f.verb)).length > 2)
      .filter(F => !F.some(f => f.verb === 'getMadeWanted') || F.some(f => /^(getMade(Life|Paid|Worked|Left|Broken|Truth|Voice|Wish|Found|Called|Opened)|covet|freeSoul)/.test(f.verb))) /* made,
         and nothing came of it */ /* a thing that was only bought and sold is no story */ /* a want cut
         off before it got anywhere is a fact, not a story
         */.map(F => ({ ...tell(F[0].id, kids, F), want: F.find(f => f.want).life })))
      .sort((a, b) => a.root - b.root); };
  return { tell: root => tell(root, kidsNow()), all };
}
module.exports = { teller, kinWord };
