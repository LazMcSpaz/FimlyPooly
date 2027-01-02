// Bridge: turns the broad history's year 300 (worldmap/out/world300_<seed>.json) into the detailed sim's starting world.
// Groups become factions, towns become places, grudges become starting grievance, and the broad history's stories,
// customs and open threads are carried onto the front page.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const { ground } = require('./ground.js');
const WM = path.join(__dirname, '..', 'worldmap');

const cap = s => s.replace(/^./, c => c.toUpperCase());
function build(seed) {
  const f300 = path.join(WM, 'out', `world300_${seed}.json`);
  if (!fs.existsSync(f300)) execSync(`node ${path.join(WM, 'broad.js')} ${seed}`, { cwd: WM });
  const B = JSON.parse(fs.readFileSync(f300, 'utf8'));
  const md = fs.readFileSync(path.join(WM, 'out', `broad_${seed}.md`), 'utf8');
  const M = JSON.parse(fs.readFileSync(path.join(WM, 'map.json'), 'utf8'));
  const S = JSON.parse(fs.readFileSync(path.join(WM, 'sites.json'), 'utf8'));
  const N = M.N, MI = M.cell;
  const G = id => B.groups.find(g => g.id === id);
  const live = B.groups.filter(g => !g.gone);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * MI;
  const biome = (x, y) => M.B[y * N + x];
  const nearSea = (x, y) => { for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const k = M.B[(y + b) * N + x + a]; if (k === 'sea' || k === 'shallows') return true; } return false; };
  const LAND = { valley: 1.2, grain: 1.1, crossing: 1.1, harbour: .9, fishing: .9, lakefish: 1, ore: .8, stone: .8, pasture: .9, timber: .9, salt: .7 };
  // fields from the map (2026-12-18): how much good farmland lies within about four miles of a town, by the same fertility rule the
  // map generator uses (low, flat, wet enough but not waterlogged, near a river). This, not the town's kind, decides its harvest.
  const fertAt = (() => { const K = 1.75 / MI, fert = new Float32Array(N * N), idx = (x, y) => y * N + x;
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const c = idx(x, y), e = M.elev[c];
      if (e <= 0 || ['snow', 'mountain', 'rocky', 'lake', 'bog', 'sea', 'shallows'].includes(M.B[c]) || M.og[c]) continue;
      let s = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) s = Math.max(s, Math.abs(M.elev[idx(x + a, y + b)] - e)); s *= K;
      let nr = 9; const r2 = Math.round(2 * K); for (let b = -r2; b <= r2; b++) for (let a = -r2; a <= r2; a++) { const X = x + a, Y = y + b;
        if (X >= 0 && Y >= 0 && X < N && Y < N && M.river[idx(X, Y)]) nr = Math.min(nr, Math.hypot(a, b) / K); }
      fert[c] = Math.max(0, (1 - e / .35) * (1 - Math.abs(M.moist[c] - .58) * 1.6) * (1 - s * 8) + (nr < 9 ? .3 / (1 + nr) : 0)); }
    return (x, y) => { const r = Math.round(4 / MI); let t = 0; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (a * a + b * b > r * r) continue; const X = x + a, Y = y + b;
      if (X >= 0 && Y >= 0 && X < N && Y < N) t += fert[idx(X, Y)]; } return t / (Math.PI * r * r); }; })();
  const HAB = { plains: 'plains', forest: 'forest', hills: 'hills', rocky: 'hills', mountain: 'high', snow: 'high', bog: 'bog', lake: 'plains' };

  // ---- the Ṭaḍoro: if they came and taught, they have a college of their own at a town with a school
  const towns = B.towns.filter(t => !t.ruin);
  let college = null;
  if (B.tadoro.length >= 2 && B.island.schools) {
    const home = towns.find(t => t.school && t.neutral) || towns.find(t => t.neutral) || towns.find(t => t.school && !live.some(g => g.seat === t.id));
    if (home) { college = { id: 'college', name: `the College of ${home.name}`, people: 'Tadoro', pop: 2, houses: null }; home.holder = 'college'; home.neutral = false; }
  }
  /* a town that lives off the sea stands on the shore, not a few miles behind it (Laz: Horaro stilts are up against the coastal town) */
  const LIE = ground(M), spotsUsed = new Set(towns.map(t => t.x + ',' + t.y));
  for (const t of towns) if ((['harbour', 'fishing', 'salt'].includes(t.kind) || nearSea(t.x, t.y)) && !LIE.onShore(t.x, t.y)) { const s = LIE.shore(t.x, t.y, spotsUsed);
    if (s) { t.x = s.x; t.y = s.y; spotsUsed.add(s.x + ',' + s.y); } }
  // neutral market towns go under the protection of the nearest group
  for (const t of towns) if (t.neutral || !t.holder || (!G(t.holder) && t.holder !== 'college') || (G(t.holder) && G(t.holder).gone)) {
    const g = live.slice().sort((a, b) => dist(B.towns[a.seat], t) - dist(B.towns[b.seat], t))[0]; t.holder = g.id; t.market = true;
  }
  const holderName = t => t.holder === 'college' ? college.name : G(t.holder).name;

  // ---- places
  const PLACES = towns.map(t => {
    const g = G(t.holder); const isSeat = g && g.seat === t.id; const b = biome(t.x, t.y); const coast = LIE.onShore(t.x, t.y);
    const share = g ? Math.max(1, g.pop) * 900 / Math.max(1, towns.filter(x => x.holder === t.holder).length) : 1800;
    return { name: t.name, land: LAND[t.kind] || 1, walls: t.hall ? 2 : isSeat ? 1 : 0, coast, hab: [...new Set([HAB[b] || 'plains', ...(coast ? ['coast'] : [])])],
      size: Math.round(Math.max(1500, Math.min(6000, share * (isSeat ? 1.4 : .8))) / 100) * 100, x: t.x, y: t.y, kind: t.kind };
  });
  // turn fields into the harvest number the sim uses: the island's average town is about 1.05, the best 1.35, the poorest inland .8
  const fertMean = PLACES.map(p => fertAt(p.x, p.y)).reduce((s, v) => s + v, 0) / PLACES.length || 1;
  const fieldsOf = p => { const v = fertAt(p.x, p.y); p.fields = +v.toFixed(3);
    p.land = +Math.max(p.coast || p.kind === 'lakefish' ? .65 : .8, Math.min(1.35, 1.05 * Math.pow(v / fertMean, .45))).toFixed(2); return p;
    }; /* poor fields mean thin years and little to sell, not hunger every year; towns that fish (sea or lake) can go lower */
  PLACES.forEach(fieldsOf);
  // an empty stretch of shore where the Last Wave will land, and an empty place by the zone if needed
  const free = S.sites.filter(s => ['harbour', 'fishing', 'salt', 'valley', 'grain', 'pasture'].includes(s.kind) && !B.towns.some(t => dist(t, s) < 12));
  const shoreSite = free.filter(s => ['harbour', 'fishing', 'salt'].includes(s.kind) || nearSea(s.x, s.y)).sort((a, b) => b.score - a.score)[0] || free[0];
  const WORD = { harbour: 'Strand', fishing: 'Strand', salt: 'Saltings', valley: 'Lea', grain: 'Lea', pasture: 'Moor' };
  const used = new Set(PLACES.map(p => p.name));
  const emptyName = (s, pre) => { for (const p of [pre, 'Grey', 'Bare', 'Wind', 'Far', 'Lost']) { const n = p + WORD[s.kind].toLowerCase(); if (!used.has(n)) { used.add(n); return n;
    } } return 'the Empty ' + WORD[s.kind]; };
  let landing = null;
  if (shoreSite) { landing = emptyName(shoreSite, 'Cold'); const s = LIE.onShore(shoreSite.x, shoreSite.y) ? null : LIE.shore(shoreSite.x, shoreSite.y, spotsUsed);
    if (s) { shoreSite.x = s.x; shoreSite.y = s.y; }
    PLACES.push(fieldsOf({ name: landing, land: .7, walls: 0, empty: true, coast: true, hab: ['coast', HAB[biome(shoreSite.x, shoreSite.y)] || 'plains'], x: shoreSite.x, y: shoreSite.y })); }

  /* what the town planner needs from the map, and where people from each town could found another (goals_power.js, home.found) */
  const room = []; for (const p of PLACES) { Object.assign(p, LIE.lie(p.x, p.y));
    p.room = LIE.room(p, S.sites, [...PLACES, ...room]).slice(0, 2).map(s => ({ x: s.x, y: s.y, coast: LIE.onShore(s.x, s.y), hab: [HAB[biome(s.x, s.y)] || 'plains'], kind: s.kind,
      fields: +fertAt(s.x, s.y).toFixed(3), ...LIE.lie(s.x, s.y) })); room.push(...p.room); }

  // ---- travel over the land (2026-12-18, weak spot 1.4): the walking cost of every map cell, by ground. Plains and forest are easy,
  // hills slower, bogs and rocky ground slow, mountains very slow, snow nearly closed; lakes and the sea can't be walked. Rivers
  // must be forded (slow) except at the map's crossing places. A day's walk is about 20 easy miles.
  const travel = (() => { const K = MI, cost = new Float32Array(N * N), cross = new Set((M.crossings || []).map(c => c.c));
    const GROUND = { plains: 1, forest: 1.3, hills: 1.8, bog: 3, rocky: 2.4, mountain: 5, snow: 12, islet: 1.5 };
    for (let k = 0; k < N * N; k++) { const g = GROUND[M.B[k]]; cost[k] = g == null ? Infinity : g * K * (M.river[k] && !cross.has(k) ? 2.5 : 1) * (M.og[k] ? 2 : 1); }
    for (const p of PLACES) { const k = Math.round(p.y) * N + Math.round(p.x); if (!isFinite(cost[k])) cost[k] = K; } /* a town's own spot is always walkable (harbour towns sit on the shore cell) */
    const from = (p, max) => { const best = new Float64Array(N * N).fill(Infinity), s = Math.round(p.y) * N + Math.round(p.x); best[s] = 0; const heap = [[0, s]];
      const push = e => { heap.push(e); let i = heap.length - 1; while (i) { const j = (i - 1) >> 1; if (heap[j][0] <= heap[i][0]) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m;
        } } return top; };
      while (heap.length) { const [c, k] = pop(); if (c > best[k] || c > max) continue; const x = k % N, y = (k / N) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= N || Y >= N) continue;
          const n = Y * N + X; const step = (cost[k] + cost[n]) / 2 * (dx && dy ? 1.414 : 1) * (1 + Math.min(1.5, Math.abs(M.elev[n] - M.elev[k]) * 40)); /* climbing costs too */
          if (!isFinite(step)) continue; const nc = c + step; if (nc < best[n]) { best[n] = nc; push([nc, n]); } } }
      return q => best[Math.round(q.y) * N + Math.round(q.x)]; };
    const T = {}; for (const p of PLACES) { const f = from(p, 90); T[p.name] = {}; for (const q of PLACES) if (q !== p) { const v = f(q);
      if (isFinite(v)) T[p.name][q.name] = +(v / 20).toFixed(1); } } /* in days */
    return T; })();
  // ---- neighbours: places within two and a half days' walk of each other; then join any separate clusters
  const NEIGHBOURS = [];
  for (let i = 0; i < PLACES.length; i++) for (let j = i + 1; j < PLACES.length; j++) { const d = travel[PLACES[i].name][PLACES[j].name];
    if (d != null && d <= 2.5) NEIGHBOURS.push([PLACES[i].name, PLACES[j].name]); }
  for (;;) { const comp = {}; let c = 0; const adj = n => NEIGHBOURS.filter(e => e.includes(n)).map(e => e[0] === n ? e[1] : e[0]);
    for (const p of PLACES) if (comp[p.name] == null) { const q = [p.name]; comp[p.name] = c; while (q.length) { const x = q.pop();
      for (const y of adj(x)) if (comp[y] == null) { comp[y] = c; q.push(y); } } c++; }
    if (c <= 1) break; let best = null; for (const a of PLACES) for (const b of PLACES) if (comp[a.name] === 0 && comp[b.name] !== 0) { const d = dist(a, b);
      if (!best || d < best.d) best = { a: a.name, b: b.name, d }; }
    NEIGHBOURS.push([best.a, best.b]); }

  // ---- the zone's border: the two places nearest the zone
  let ox = 0, oy = 0, on = 0; for (let k = 0; k < N * N; k++) if (M.og[k]) { ox += k % N; oy += (k / N) | 0; on++; }
  const zc = { x: ox / on, y: oy / on };
  const ZONE_BORDER = PLACES.slice().sort((a, b) => dist(a, zc) - dist(b, zc)).slice(0, 2).map(p => p.name);

  // ---- factions
  const GOV = { Roduro: 'council', Horaro: 'rotating', Qotiro: 'sole', Tadoro: 'council' };
  const TAX = { Roduro: 10, Horaro: 3, Qotiro: 15, Tadoro: 5 };
  const FACTIONS = live.map(g => ({ name: g.name, people: g.people, gov: GOV[g.people], places: towns.filter(t => t.holder === g.id).map(t => t.name),
    tax: TAX[g.people] + (g.people === 'Roduro' ? Math.round((g.wealth || 0) - 2) : 0), houses: g.houses }));
  if (college) FACTIONS.push({ name: college.name, people: 'Tadoro', gov: 'council', places: towns.filter(t => t.holder === 'college').map(t => t.name), tax: 5 });
  for (const f of FACTIONS) if (!f.places.length) f.drop = true;
  const FACS = FACTIONS.filter(f => !f.drop);
  const ARRIVALS = landing ? [{ year: 312, faction: { name: 'the Last Wave', people: 'Qotiro', gov: 'sole', places: [], tax: 15, refugees: true, size: 3000 }, at: landing }] : [];

  // ---- starting feelings between the groups (old grudges, trust from marriages, oaths and markets)
  const REL = [];
  for (const [k, r] of Object.entries(B.rel)) { const [a, b] = k.split('|'); const ga = G(a), gb = G(b); if (!ga || !gb || ga.gone || gb.gone) continue;
    for (const [byId, v] of Object.entries(r.griev || {})) { if (v < .5) continue; const by = G(byId), at = byId === a ? gb : ga; REL.push({ by: by.name, at: at.name, griev: Math.min(6, v * 1.5) }); }
    if ((r.trust || 0) > 0) REL.push({ by: ga.name, at: gb.name, trust: Math.min(4, r.trust) }, { by: gb.name, at: ga.name, trust: Math.min(4, r.trust) }); }

  // ---- what the front page carries over
  const sec = (from, to) => { const i = md.indexOf(from); if (i < 0) return ''; const j = to ? md.indexOf(to, i + from.length) : -1; return md.slice(i + from.length, j < 0 ? undefined : j).trim(); };
  const stories = sec('## The stories every child knows', '## What year 300 inherits').replace(/^### /gm, '#### ');
  const inherit = sec('## What year 300 inherits');
  const PREHISTORY = ['## Before the record (years 1–300)', '',
    `The Roduro have always lived on the island, with Horaro boat families beside them. Qotiro came a few at a time; the Ṭaḍoro came later and taught. In the middle of the island lay old, ` +
      `trackless country that no group had ever cleared. In year 300 the island's peoples were: ${FACS.map(f => f.name).join(', ')}.`, ''];
  if (stories) PREHISTORY.push('### The stories every child knows', '', stories, '');
  const markets = towns.filter(t => t.market || (college && t.holder === 'college')).map(t => `${t.name} (${holderName(t)})`);
  let inh = inherit.replace(/^\*\*Towns that answer to no group:\*\*.*$/m, markets.length ? `**Market towns, and who protected them in year 300:** ${markets.join(', ')}.` : '');
  if (college) inh = `**${cap(college.name)}** (Ṭaḍoro). Towns: ${towns.filter(t => t.holder === 'college').map(t => t.name).join(', ')}. The Ṭaḍoro teachers, copyists and arbiters of the island, ` +
    `gathered around their school.\n\n` + inh;
  if (inh) PREHISTORY.push('### What the year 300 inherited', '',
    inh.replace(/^\*\*(Old debts|Holy places and days|Sayings|Things kept|Disputed claims|Old arrangements|Island-wide customs|Towns that answer to no group|Ruins|Newcomers|Still unfolding)/gm,
      '**$1'), '');
  // ---- open threads from the broad history: the detailed sim picks them up in its first years
  const gn = id => { const g = G(id); return g && !g.gone ? g.name : null; };
  const OPEN = [];
  for (const t of (B.threads || []).filter(t => t.open)) {
    if (t.kind === 'blood' && gn(t.a) && gn(t.b)) OPEN.push({ by: gn(t.a), to: gn(t.b), kind: 'death', size: 5,
      text: `${cap(gn(t.b))} still wanted blood for ${t.dead}, killed by ${gn(t.a)} in ${t.y}.`, wtext: `the killing of ${t.dead.split(' of the ')[0]} in ${t.y}` });
    if (t.kind === 'debt' && gn(t.debtor) && gn(t.lender)) OPEN.push({ by: gn(t.debtor), to: gn(t.lender), kind: 'theft', size: 2,
      text: `${cap(gn(t.debtor))} had still not repaid ${gn(t.lender)} for ${t.y < 0 ? 'grain lent in the old days' : 'the grain of ' + t.y}.`,
      wtext: `the unpaid grain of ${t.y < 0 ? 'the old days' : 'the year ' + t.y}` });
    if (t.kind === 'loan' && gn(t.a) && gn(t.b)) OPEN.push({ by: gn(t.b), to: gn(t.a), kind: 'theft', size: 2,
      text: `${cap(gn(t.b))} still held ${t.what}, lent to them by ${gn(t.a)} in ${t.y}.`, wtext: `${t.what}, never returned` });
    if (t.kind === 'forgery' && gn(t.a) && gn(t.b)) OPEN.push({ by: gn(t.a), to: gn(t.b), kind: 'insult', size: 2,
      text: `${cap(gn(t.b))} still disputed the deed ${gn(t.a)} had produced in ${t.y}.`, wtext: `the disputed deed of ${t.y}` });
    if (t.kind === 'split' && gn(t.a) && gn(t.b)) OPEN.push({ text: `${cap(gn(t.b))} and ${gn(t.a)}, parted since ${t.y}, had still not made peace.` });
    if (t.kind === 'hostage' && gn(t.a) && gn(t.b)) OPEN.push({ text: `${t.child} of ${gn(t.a)} was still being raised among ${gn(t.b)}.` });
  }
  for (const l of (B.legacy || []).filter(l => l.kind === 'debt' && l.who.length === 2)) { const [d, len] = l.who;
    if (!FACS.some(f => f.name === d) || !FACS.some(f => f.name === len) || OPEN.some(o => o.by === d && o.to === len)) continue; const y = (l.text.match(/(\d+)$/) || [])[1];
    OPEN.push({ by: d, to: len, kind: 'theft', size: 2, text: `${cap(d)} had still not repaid ${len} for the grain of ${y || 'the old days'}.`,
    wtext: `the unpaid grain of ${y ? 'the year ' + y : 'the old days'}` }); }
  const STORIES = (B.stories || []).map(x => ({ ...x, groups: x.groups.filter(n => FACS.some(f => f.name === n)) }));
  const CUSTOMS = Object.fromEntries(live.map(g => [g.name, g.customs || []]));
  const REALMS = (B.realms || []).filter(r => !r.ended && G(r.group) && !G(r.group).gone).map(r => ({ name: r.name, form: r.form, title: r.title, how: r.how, overlord: G(r.group).name,
    capital: r.capital, y: r.y, founder: r.founder, rival: r.rival || null }));
  const FEALTY = live.filter(g => g.lord != null && G(g.lord) && !G(g.lord).gone).map(g => ({ from: g.name, to: G(g.lord).name }));
  /* what the first centuries could have left something magical behind for (goals_made_old.js): each an event the broad history holds, at a town that still stands */
  const OLDEST = [], yr = (t, rx) => +((t.match(rx) || [])[1] || 0), seat = n => { const g = live.find(g => g.name === n); return g && B.towns[g.seat] ? B.towns[g.seat].name : null; };
  for (const t of towns) for (const n of t.notes || []) { let y = yr(n, /^flooded in (\d+)/); if (y) OLDEST.push({ y, place: t.name, verb: 'flood', why: `after the flood of ${y}` });
    y = yr(n, /^taken by .* in (\d+)$/); if (y) OLDEST.push({ y, place: t.name, verb: 'townSacked', why: `after ${n.match(/^taken by (.*) from /)[1]} took the town in ${y}` }); }
  for (const b of B.beastPast || []) OLDEST.push({ y: b.y, place: b.place, verb: 'beastKill', why: `after ${b.kind} hunted there in ${b.y}` });
  for (const l of B.legacy || []) { const at = (l.text.match(/boat families of (\S+) set lamps adrift for the drowned/) || [])[1], w = yr(l.text, /in the hard winter of (\d+)$/),
    s = (l.text.match(/^a spring near (\S+) that people say heals fevers/) || [])[1];
    if (at) OLDEST.push({ y: l.y, place: at, verb: 'drowned', why: `for the people who drowned in ${l.y}` }); if (w) OLDEST.push({ y: w, place: seat(l.who[0]), verb: 'badHarvest',
      why: `after the hard winter of ${w}` });
    if (s) OLDEST.push({ y: l.y, place: s, verb: 'sicknessCame', quality: 'heals', form: 'spring', why: `and the sick have gone there since ${l.y}` }); }
  for (const t of B.threads || []) if (t.kind === 'blood' && t.y > 0 && t.dead && G(t.a) && G(t.b)) OLDEST.push({ y: t.y, place: seat(G(t.b).name) || seat(G(t.a).name), verb: 'killOpen',
    dead: t.dead, foe: gn(t.a) || gn(t.b), why: `after ${t.dead} was killed in ${t.y}` });
  return { OLDEST: OLDEST.filter(o => o.place && o.y > 0), BEASTPAST: B.beastPast || [], TRAVEL: travel, VILLAGES: (B.villages || []).filter(v => !v.gone), GUILDS: B.guilds || [],
    WORKS: B.works || [], REALMS, FEALTY, OPEN, STORIES,
    CUSTOMS, PLACES, FACTIONS: FACS, NEIGHBOURS, ZONE_BORDER, ARRIVALS, REL, PREHISTORY, landing, college: college && college.name };
}
module.exports = { build };
