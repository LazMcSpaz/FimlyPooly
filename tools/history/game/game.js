// Sellswords of Gahturiyu, v2: the game layer on top of the people sim (game mode).
// Time runs in days; the island's history ticks once a season (every 91 days) whatever the company is doing.
// The company moves freely over the island (paths found over the real terrain), takes contracts drawn from what is
// actually happening, and fights battles in rounds whose choices depend on where and what the fight is.
// Money follows the generator's scale: a labourer earns about 7 coins a day (10 bits to a coin).
// Every player input goes through act(), which logs it, so a save is the seed plus the list of inputs.
(function (root) {
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const SEASON = ['', 'Spring', 'Summer', 'Autumn', 'Winter'];
  const SEASON_DAYS = 91, MILES_PER_CELL = 1.25;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const PEOPLE_TRAIT = { Roduro: 'steady', Horaro: 'brute', Qotiro: 'scout', Tadoro: 'medic' };
  const TRAITS = { steady: 'keeps their nerve (never deserts)', brute: 'hits hard (+25% in a fight)', scout: 'sees ambushes coming', medic: 'patches the wounded (faster healing)', archer: 'a good bow (+ when archers loose)', mage: 'a hedge-mage: one working a fight', knife: 'a syndicate knife: quiet work, break-ins, ambushes', oath: 'a sword-company veteran' };
  const PEOPLE_NAME = { Roduro: 'Roduro', Horaro: 'Horaro', Qotiro: 'Qotiro', Tadoro: 'Ṭaḍoro' };
  const money = n => { n = Math.max(0, n); if (n > 0 && n < 1) return Math.round(n * 10) + ' bits'; const c = Math.round(n); return c.toLocaleString('en-US') + (c === 1 ? ' coin' : ' coins'); };
  // terrain cost per cell (land letters from the island map; capitals carry a river)
  const COST = { p: 1, f: 1.5, h: 1.6, b: 2.2, r: 1.7, m: 3.5, s: 5, i: 2, v: 4, w: Infinity, l: Infinity };

  function Game(A, opts) {
    const W = A.W, P = A.P;
    const R = opts.render;
    const LAND = opts.land; const NC = LAND.rows[0].length, NR = LAND.rows.length, CELL = LAND.cell || .875;
    const rng = mulberry((opts.seed * 7919 + 17) >>> 0);
    const r = () => rng();
    const pick = a => a[Math.floor(r() * a.length)];
    const G = {
      seed: opts.seed, T: 0, day: 0, actions: [], state: 'camp', feed: [], events: [], boards: {}, pools: {}, job: null, battle: null,
      renown: 0, morale: 60, men: [], nid: 1, deeds: 0, pos: null, at: null, dest: null, startYear: W.year, lastFact: W.facts.length, milestones: {}, over: false,
      gear: { armour: 0, weapons: 0, pack: 0, surgeon: 0, scouts: 0, banner: 0 }, sites: [], trove: [], known: {}, builds: {}, used: {}, gifts: {}, vets: [], owed: 0, lastTrip: null, letters: [], bands: [], halted: false,
    };
    const cname = opts.company || 'the Red Lantern Company';
    const short = cname.replace(/^the /, '').replace(/ Company$/, '');
    const FN = cname;
    const when = () => `day ${Math.min(G.day, SEASON_DAYS - 1) + 1} of ${SEASON[W.season]}, ${W.year}`;
    const feed = (text, kind) => { G.feedSeq = (G.feedSeq || 0) + 1; G.feed.unshift({ when: when(), text, kind: kind || 'company' }); if (G.feed.length > 200) G.feed.length = 200; };
    const deed = (text, size) => { A.fact({ verb: 'companyDeed', text, fac: FN, actor: G.cap, place: G.at || nearestTown(G.pos).name, size: size || 3 }); };
    const live = () => Object.values(W.places).filter(p => p.holder && W.factions[p.holder] && !W.factions[p.holder].gone && isFinite(p.x));
    const facOf = pn => W.places[pn] && W.factions[W.places[pn].holder];
    const cap1 = s => s ? s[0].toUpperCase() + s.slice(1) : s;
    const du = (a, b) => Math.hypot(a.x - b.x, a.y - b.y); // map units
    const nearestTown = q => live().sort((a, b) => du(a, q) - du(b, q))[0];
    const placeAt = q => { const t = live().filter(p => du(p, q) <= 2.2).sort((a, b) => du(a, q) - du(b, q))[0]; return t ? t.name : null; };
    function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    const h01 = (s, k) => { let h = 2166136261; for (const ch of String(s) + k) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };

    // ---- people: opinions of the company live on the sim's own people; families are the sim's houses
    const opinion = p => p && p.rep ? (p.rep[FN] || 0) : 0;
    const warm = (p, n) => { if (!p || p.died) return; p.rep = p.rep || {}; p.rep[FN] = clamp((p.rep[FN] || 0) + n, -10, 10); };
    const housemates = p => A.alive().filter(q => q !== p && q.faction === p.faction && q.house === p.house);
    function warmHouse(p, n) { if (!p) return; warm(p, n); for (const q of housemates(p)) warm(q, n * .4); }
    function warmFaction(fn, n) { const f = W.factions[fn]; if (!f) return; warm(P(f.leader), n); for (const q of A.alive().filter(q => q.faction === fn)) warm(q, n * .3); }
    function giverOf(f) { // who in a house actually hands you work: the leader, or one of the family heads who sits on its council
      if (!f) return null; const pool = [P(f.leader), ...(f.council || []).map(P)].filter(q => q && !q.died && !q.captive); return pool.length ? pool[Math.floor(h01(f.name + G.T, 'g') * pool.length)] : null; }
    function temperament(p) { const v = p.vals || {}; const t = [];
      if ((v.honour || 1) > 1.3) t.push('keeps their word'); else if ((v.honour || 1) < .8) t.push('slippery with promises');
      if ((v.mercy || 1) > 1.3) t.push('merciful'); else if ((v.mercy || 1) < .8) t.push('hard');
      if ((v.kin || 1) > 1.4) t.push('family first'); if ((v.outsiders || 1) < .8) t.push('wary of outsiders'); else if ((v.outsiders || 1) > 1.3) t.push('open to strangers');
      if ((v.piety || 1) > 1.35) t.push('devout'); if ((v.order || 1) > 1.4) t.push('a stickler for law'); if ((v.fair || 1) > 1.4) t.push('fair-minded');
      if (p.temper) t.push(p.temper === 'soft' ? 'mild-tempered' : p.temper === 'hot' ? 'quick to anger' : p.temper === 'cold' ? 'cold' : p.temper);
      return t.slice(0, 3); }
    const feeling = n => n >= 6 ? 'trusts you' : n >= 3 ? 'thinks well of you' : n > -2 ? 'has no strong view of you' : n > -6 ? 'dislikes you' : 'hates you';
    function personView(p) { if (!p) return null; const hf = W.factions[p.faction];
      return { id: p.id, name: A.full(p), age: A.age(p), people: PEOPLE_NAME[p.people] || p.people, sex: p.sex, house: p.house, role: hf && hf.leader === p.id ? 'head of ' + p.faction.replace(/^the /, 'the ') : (hf && hf.heir === p.id ? 'heir' : (hf && (hf.council || []).includes(p.id) ? 'on the council' : (p.role === 'head' ? 'head of the family' : ''))),
        traits: temperament(p), opinion: +opinion(p).toFixed(1), feeling: feeling(opinion(p)), married: !!p.spouse, menace: !!p.menace }; }
    function familiesOf(f) { const ms = A.alive().filter(q => q.faction === f.name && !q.captive); const by = {};
      for (const q of ms) (by[q.house || '—'] = by[q.house || '—'] || []).push(q);
      const fam = Object.entries(by).map(([h, a]) => { const head = a.find(q => q.id === f.leader) || a.filter(q => A.age(q) >= A.PEOPLES[q.people].adult).sort((x, y) => (y.renown || 0) - (x.renown || 0) || A.age(y) - A.age(x))[0] || a[0];
        const rivals = new Set(); for (const q of a) for (const b of q.bonds || []) if (b.kind === 'rival' && P(b.id) && P(b.id).faction === f.name && P(b.id).house !== h) rivals.add(P(b.id).house);
        return { house: h, n: a.length, head: personView(head), leads: a.some(q => q.id === f.leader), council: a.filter(q => (f.council || []).includes(q.id)).length, heir: a.some(q => q.id === f.heir), opinion: +(a.reduce((s, q) => s + opinion(q), 0) / a.length).toFixed(1), rivals: [...rivals] }; });
      return fam.sort((x, y) => (y.leads - x.leads) || y.council - x.council || y.n - x.n); }
    function factionNews(f) { const out = []; for (let i = W.facts.length - 1; i >= 0 && out.length < 4; i--) { const x = W.facts[i]; if (x.y < W.year - 6) break; if ((x.fac === f.name || x.tfac === f.name) && (x.size || 0) >= 2 && x.verb !== 'companyDeed') { const t = R(x); if (t) out.push(`${x.y}: ${t}`); } } return out; }

    // ---- the minor powers: guilds (sword companies, mages' circles, syndicates), the Ṭaḍoro exchange houses, landless peoples
    const guilds = () => (W.guilds || []).filter(g => !g.gone && g.halls && g.halls.some(h => W.places[h]));
    const gpurse = g => { if (g.coin === undefined) g.coin = Math.max(3000, (g.members || []).length * 1500); return g.coin; };
    function guildSeason() { for (const g of guilds()) { gpurse(g); g.coin = Math.min(g.coin + (g.members || []).length * 150 + 300, Math.max(6000, (g.members || []).length * 4000)); } }
    const grep = g => (g.rep && g.rep[FN]) || 0;
    const gwarm = (g, n) => { if (!g) return; g.rep = g.rep || {}; g.rep[FN] = clamp((g.rep[FN] || 0) + n, -10, 10); };
    const GKIND = { swords: 'sword company', magic: "mages' circle", crime: 'syndicate' };
    const landless = () => Object.values(W.factions).filter(f => !f.gone && !f.player && !f.places.length && (f.size || 0) > 20);

    // ---- terrain and paths
    const cellOf = q => [clamp(Math.round(q.x / CELL), 0, NC - 1), clamp(Math.round(q.y / CELL), 0, NR - 1)];
    const ch = (cx, cy) => LAND.rows[cy] ? LAND.rows[cy][cx] || 'w' : 'w';
    const costAt = (cx, cy) => { const c = ch(cx, cy); const b = COST[c.toLowerCase()] ?? 2; return /[A-Z]/.test(c) ? b + .6 : b; };
    const isLand = q => { const [cx, cy] = cellOf(q); return isFinite(costAt(cx, cy)); };
    const terrainName = q => { const [cx, cy] = cellOf(q); return { p: 'open plains', f: 'forest', h: 'hills', b: 'bog', r: 'rocky ground', m: 'mountains', s: 'snowfields', i: 'an islet', v: 'the shallows' }[ch(cx, cy).toLowerCase()] || 'the wilds'; };
    function findPath(a, b) { // A* over the island grid; returns { cells:[[x,y]...], miles } or null
      const [sx, sy] = cellOf(a), [tx, ty] = cellOf(b); if (!isFinite(costAt(tx, ty))) return null;
      const N = NC * NR, g = new Float64Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), done = new Uint8Array(N);
      const heap = []; const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
      const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, rr = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (rr < heap.length && heap[rr][0] < heap[m][0]) m = rr; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
      const s = sy * NC + sx, t = ty * NC + tx; g[s] = 0; push(s, 0);
      const H = i => Math.hypot(i % NC - tx, (i / NC | 0) - ty);
      while (heap.length) { const [, u] = pop(); if (done[u]) continue; done[u] = 1; if (u === t) break; const ux = u % NC, uy = u / NC | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const vx = ux + dx, vy = uy + dy; if (vx < 0 || vy < 0 || vx >= NC || vy >= NR) continue;
          const c = costAt(vx, vy); if (!isFinite(c)) continue; const v = vy * NC + vx; const nd = g[u] + c * (dx && dy ? 1.414 : 1); if (nd < g[v]) { g[v] = nd; from[v] = u; push(v, nd + H(v)); } } }
      if (!isFinite(g[t])) return null; const cells = []; for (let u = t; u >= 0; u = from[u]) cells.push([u % NC, u / NC | 0]); cells.reverse();
      let flat = 0; for (let i = 1; i < cells.length; i++) flat += Math.hypot(cells[i][0] - cells[i - 1][0], cells[i][1] - cells[i - 1][1]);
      return { cells, miles: g[t] * MILES_PER_CELL, dist: flat * MILES_PER_CELL }; // miles = effort (rough ground counts more); dist = ground covered
    }
    const speed = (escort) => Math.min(escort ? 12 : 99, 12 + 3 * G.gear.pack); // miles a day
    const daysFor = (miles, escort) => Math.max(1, Math.ceil(miles / speed(escort)));
    const estDays = (a, b) => daysFor(du(a, b) / CELL * MILES_PER_CELL * 1.3); // quick guess for the board

    // ---- the company and its captain
    const towns = live().sort((a, b) => b.size - a.size);
    const home = towns.find(t => t.people === opts.people) || towns[0];
    G.pos = { x: home.x, y: home.y }; G.at = home.name;
    const PP = A.PEOPLES[opts.people];
    const cap = A.makePerson({ people: opts.people, faction: FN, place: G.at, house: 'of the ' + short, sex: opts.sex || 'M', born: W.year - PP.adult - 4 - Math.floor(r() * 6), role: 'head', name: opts.name || undefined, coin: 0, estate: 0, retainers: 8 });
    G.cap = cap.id; G.founder = cap.id;
    const pf = { name: FN, people: opts.people, gov: 'sole', places: [], tax: 8, food: 3, grain: 100, coin: 5000, goals: [], leader: cap.id, council: [], size: 9, wars: new Set(), withheld: {}, player: true, foundedY: W.year };
    W.factions[FN] = pf; cap.offices.push('leader');
    const pf$ = () => W.factions[FN];
    const capP = () => P(G.cap);

    // ---- gear, priced from the generator's goods (per sword for kit; wages per day for people)
    const GEAR = {
      armour: { name: 'Armour', what: ['Padded coats, caps, wooden shields', 'Hide armour, bronze caps, bucklers', 'Forgeiron mail, helms, Ringstone shields'], kit: [57, 130, 630], eff: 'fewer wounds in a fight (-15% a level)' },
      weapons: { name: 'Weapons', what: ['Spears and dirks', 'Cutlasses, short swords, javelins', 'Forgeiron swords and crossbows'], kit: [34, 70, 240], eff: '+15% fighting strength a level, and their blows land less' },
      pack: { name: 'Pack beasts', what: ['A string of pack mules', 'Plodder carts', 'Plodder wagons with drovers'], buy: [360, 900, 2400], day: [6, 14, 30], eff: '+3 miles a day each level (escorts still go at cart pace)' },
      surgeon: { name: 'Surgeon', what: ['A bonesetter', 'A Ṭaḍoro surgeon with written medicine', 'A field hospital'], buy: [120, 200, 500], day: [12, 20, 45], eff: 'faster healing, fewer deaths from wounds' },
      scouts: { name: 'Scouts', what: ['Two outriders', 'A scout troop', 'Paid eyes in every town'], buy: [100, 250, 500], day: [20, 50, 90], eff: 'fewer ambushes on the road; from level 2, work further off and more finds when exploring' },
      banner: { name: 'Banner', what: ['A painted banner', 'A standard-bearer', 'A standard, drummer and piper'], buy: [60, 150, 300], day: [0, 12, 30], eff: '+20% renown a level; heart never falls below 10 a level; at level 3 no one deserts' },
    };
    const kitValue = (lv = G.gear) => (lv.armour ? GEAR.armour.kit.slice(0, lv.armour).reduce((a, b) => a + b, 0) : 0) + (lv.weapons ? GEAR.weapons.kit.slice(0, lv.weapons).reduce((a, b) => a + b, 0) : 0);
    const gearCost = k => { const g = GEAR[k], lv = G.gear[k]; if (lv >= 3) return null; return g.kit ? g.kit[lv] * Math.max(1, G.men.length) : g.buy[lv]; };
    const fameMul = () => 1 + Math.min(.25, Math.max(0, (G.renown || 0) - 200) / 3200); // men ask more of a name that is known
    const wageDay = m => (7 + 3 * m.lvl) * (m.trait === 'mage' ? 2.2 : m.trait === 'knife' ? 1.3 : 1) * fameMul();
    const wagesDay = () => [...G.men, ...(G.bands || []).flatMap(b => [b.capt, ...b.men]), ...(G.away || []).map(a => a.m), ...(G.stewMen || [])].reduce((s, m) => s + wageDay(m), 0);
    const campUpDay = () => G.men.length * kitValue() * .02 / SEASON_DAYS + ['pack', 'surgeon', 'scouts', 'banner'].reduce((s, k) => s + (G.gear[k] ? GEAR[k].day[G.gear[k] - 1] : 0), 0); // the men here and their staff, not bands or towns
    const upkeepDay = () => (G.men.length + (G.bands || []).reduce((s, b) => s + 1 + b.men.length, 0)) * kitValue() * .02 / SEASON_DAYS + ['pack', 'surgeon', 'scouts', 'banner'].reduce((s, k) => s + (G.gear[k] ? GEAR[k].day[G.gear[k] - 1] : 0), 0) + holdUpDay();

    function newMan(people, lvl) {
      const tr = r() < .45 ? PEOPLE_TRAIT[people] : r() < .5 ? 'archer' : null;
      return { id: 'm' + G.nid++, name: A.newName(people), people, lvl, xp: 0, wound: 0, trait: tr, joined: W.year, battles: 0 };
    }
    for (let i = 0; i < 8; i++) G.men.push(newMan(r() < .6 ? opts.people : pick(Object.keys(A.PEOPLES)), r() < .3 ? 2 : 1));
    const fighters = () => G.men.filter(m => m.wound < 2);
    const manPow = m => (1 + .5 * (m.lvl - 1)) * (m.wound === 1 ? .5 : 1) * (m.trait === 'brute' ? 1.25 : 1);
    const capLvl = () => 1 + Math.min(4, Math.floor(G.renown / 20));
    function power() { return fighters().reduce((s, m) => s + manPow(m), 0) * (.7 + G.morale / 200) * (1 + .05 * capLvl()) * (1 + .15 * G.gear.weapons); }
    function fame(n) { G.renown += Math.round(n * (n > 0 ? 1 + .2 * G.gear.banner : 1)); if (G.renown < 0) G.renown = 0; }
    const has = t => G.men.some(m => m.trait === t && m.wound < 2) || (t === 'scout' && (G.gear.scouts > 0 || G.men.some(m => m.trait === 'knife' && m.wound < 2))) || (t === 'medic' && G.gear.surgeon > 0);
    const signOn = m => Math.round((m.trait === 'oath' ? 20 : 10) * wageDay(m) + kitValue());

    // ---- holdings on your own land (priced by the town's size, like the island's own public works)
    const HOLD = {
      walls: { name: 'Walls', per: 25, max: 3, eff: 'harder for the island to raid or take; your men fight from them', up: 8 },
      granary: { name: 'Granary', per: 10, max: 2, eff: 'bigger harvests, fewer famines', up: 3 },
      market: { name: 'Market', per: 15, max: 2, eff: 'tolls and stalls bring coin every season', up: 0 },
      barracks: { name: 'Barracks', flat: 8000, max: 1, eff: 'more and better recruits here; drilling counts double', up: 6 },
      hall: { name: 'Great hall', flat: 20000, per: 5, max: 1, eff: 'renown every season', up: 10 },
    };
    const holdCost = (k, pn, n) => Math.round(((HOLD[k].flat || 0) + (HOLD[k].per || 0) * W.places[pn].size) * (1 + n));
    function townUpDay() { return pf$().places.reduce((s2, pn) => s2 + (W.places[pn] ? W.places[pn].size * .025 : 0), 0); } // guards, court, roads: about 2.5 bits a head a day
    function holdUpDay() { let t = townUpDay(); for (const [pn, b] of Object.entries(G.builds)) if (pf$().places.includes(pn)) for (const [k, n] of Object.entries(b)) t += (HOLD[k].up || 0) * n; return t; }
    function holdSeason() { const f = pf$(); for (const pn of f.places) { const b = G.builds[pn] || {}; if (G.builds[pn]) b.walls = Math.min(3, W.places[pn].walls || 0); if (b.market) f.coin += Math.round(W.places[pn].size * 1.5 * b.market); if (b.hall) fame(2); }
      const gb = Math.max(0, ...f.places.map(pn => (G.builds[pn] || {}).granary || 0)); f.grainBonus = .12 * gb; }

    const syncSim = () => {
      const c0 = capP(); if (c0 && !c0.died) { const fam = [c0, P(c0.spouse), ...c0.children.map(P)].filter(q => q && !q.died && !q.captive);
        for (const q of fam) if (q.faction !== FN && !q.menace) { if (q !== c0) feed(`${A.full(q)} came home to the house from ${q.faction}.`, 'ours'); q.faction = FN; }
        if (pf$().leader !== c0.id) { pf$().leader = c0.id; if (!c0.offices.includes('leader')) c0.offices.push('leader'); }
        c0.place = G.at || nearestTown(G.pos).name; c0.retainers = fighters().length; }
      if (!pf$().places.length) pf$().size = G.men.length + 1;
    };

    // ---- time
    function payDays(d) {
      const due = (wagesDay() + upkeepDay()) * d; const f = pf$();
      if (f.coin >= due + G.owed) { f.coin -= due + G.owed; if (G.owed > 0) feed(`The back pay of ${money(G.owed)} is paid. The men stop muttering.`, 'good'); G.morale = clamp(G.morale + d / 15, 0, 100); G.owed = 0; return; }
      if (f.coin >= due) { f.coin -= due; const part = Math.min(G.owed, Math.round(f.coin * .5)); f.coin -= part; G.owed -= part; return; }
      const paid = Math.max(0, f.coin); f.coin = 0; const short = 1 - paid / due; G.owed = Math.min(G.owed + due - paid, Math.round(wagesDay() * 60)); // past two months unpaid, men walk rather than wait
      G.morale = clamp(G.morale - 20 * short * Math.min(1, d / 30), 10 * G.gear.banner, 100);
      if (!G.warnedT || G.T - G.warnedT > 20) { feed(`The purse ran dry: the company is owed ${money(G.owed)}. They grumble.`, 'bad'); G.warnedT = G.T; }
      for (const m of G.men.filter(() => r() < short * Math.min(1, d / 91) * .6 * (G.gear.banner ? .5 : 1))) quit(m, 'left over unpaid wages');
    }
    function heal(d, resting) {
      const pm = (1 / 10) * (1 + (has('medic') ? .3 : 0) + .25 * G.gear.surgeon + (resting ? .8 : 0)), pb = pm / 1.8; // a cut mends in a week or two; a bad wound in a few weeks
      for (const m of G.men) { if (m.wound === 2 && r() < 1 - Math.pow(1 - pb, d)) m.wound = 1; else if (m.wound === 1 && r() < 1 - Math.pow(1 - pm, d)) m.wound = 0; }
    }
    const crosses = d => G.day + d >= SEASON_DAYS;
    function lettersDue() { if (!G.letters.length) return false; G.halted = true; if (!G.events.some(e => e.kind === 'due')) G.events.push({ kind: 'due', title: 'The season is turning', text: `You have ${G.letters.length} letter${G.letters.length > 1 ? 's' : ''} to answer before the season turns. Read ${G.letters.length > 1 ? 'them' : 'it'} under House; look around first if you like.`, choices: [{ label: 'Read the letters', no: true }] }); return true; }
    function tlPush(extra) { if (!G.tl) return; G.tl.push(Object.assign({ T: G.T, when: when(), coin: Math.round(pf$().coin), x: G.pos.x, y: G.pos.y, wounded: G.men.filter(m => m.wound).length }, extra || {})); }
    function advance(d, o) { // let days pass; the island ticks at each season's end
      o = o || {};
      while (d > 0 && !G.over) {
        if (G.letters.length && crosses(d) && G.day >= SEASON_DAYS - 1) { lettersDue(); return; }
        const step = Math.min(d, SEASON_DAYS - G.day - (G.letters.length ? 1 : 0)); if (step <= 0) { lettersDue(); return; }
        payDays(step); heal(step, o.rest);
        if (G.morale < 25 && G.gear.banner < 3) for (const m of G.men.filter(m => m.trait !== 'steady' && r() < .08 * step / 30)) quit(m, 'deserted; the company has lost heart');
        G.day += step; G.T += step; d -= step; bandsStep(); tlPush({ days: step });
        if (G.away && G.away.length) { const back = G.away.filter(a => a.back <= G.T); if (back.length) { G.away = G.away.filter(a => a.back > G.T); let lost = 0; for (const a of back) { if (r() < .12) { lost++; continue; } if (r() < .3) a.m.wound = 1; a.m.xp += 2; G.men.push(a.m); } feed(`${back.length - lost} of the swords you lent your liege came back${lost ? `; ${lost} did not` : ''}.`, lost ? 'bad' : 'company'); } }
        if (G.day >= SEASON_DAYS) { G.day = 0; const n0 = G.feedSeq || 0; seasonTick();
          const lines = G.feed.slice(0, Math.min(G.feed.length, (G.feedSeq || 0) - n0)).reverse().filter(f => f.kind !== 'company').slice(0, 5).map(f => ({ text: f.text, kind: f.kind }));
          tlPush({ season: `${cap1(SEASON[W.season])}, ${W.year}`, lines }); }
      }
    }
    function liegeSeason() { const f = pf$(); if (!f.places.length) { f.liege = null; G.host = null; return; } if (!f.liege) { G.host = null; return; } const lg = W.factions[f.liege]; if (!lg || lg.gone) { f.liege = null; return; }
      const dues = Math.round(A.taxYear(f) / 4 * .28); const paid = Math.min(dues, Math.max(0, f.coin)); f.coin -= paid; lg.coin += paid; if (paid < dues) { A.L(lg.name, FN).trust -= .5; feed(`You could not pay ${lg.name} their full dues this season.`, 'bad'); }
      if (!G.letters.some(L => L.kind === 'call') && r() < .3) { const foe = Object.entries(W.links).filter(([k, l]) => l.griev >= 3 && k.startsWith(lg.name + '|')).map(([k]) => k.split('|')[1]).find(n => W.factions[n] && !W.factions[n].gone && n !== FN);
        const n = Math.max(3, Math.round(G.men.length * .4)); const scut = Math.round(A.taxYear(f) * .2);
        letter({ kind: 'call', who: lg.leader, title: `${P(lg.leader) ? A.full(P(lg.leader)) : cap1(lg.name)} calls on your swords`, text: `${cap1(lg.name)}, in whose name you hold ${f.places.join(', ')}, call on you for ${n} swords for a season${foe ? ` against ${foe}` : ' to guard their lands'}. Send them, pay ${money(scut)} in their place, or refuse and answer for it.`,
          choices: [...(foe ? [{ label: `Lead the whole company to the host`, host: foe, liege: lg.name }] : []), { label: `Send ${n} swords`, send: n, liege: lg.name }, { label: `Pay ${money(scut)} instead`, scutage: scut, liege: lg.name }, { label: 'Refuse', refuse: lg.name }] }); }
      if (G.host && G.T > G.host.until) { feed(`You never came to ${G.host.liege}'s host against ${G.host.foe}. They count it as a refusal.`, 'bad'); const lq = G.host.liege; G.host = null; resolveEvent({}, { refuse: lq }); } }
    function famHeads(f) { return familiesOf(f).filter(fm => fm.head && fm.n >= 2); }
    function stirSeason() {
      const live2 = Object.values(W.factions).filter(x => !x.gone && !x.player && x.places.length);
      // a quarrel between two families of one house: over the seat, the heir, a slight
      G.feuds = (G.feuds || []).filter(fd => W.factions[fd.fac] && !W.factions[fd.fac].gone && G.T - fd.since < 91 * 12);
      if (G.feuds.length < 4 && r() < .35) { const f = pick(live2.filter(x => famHeads(x).length >= 2 && !G.feuds.some(fd => fd.fac === x.name)));
        if (f) { const fs = famHeads(f); const a = fs[0], b = fs[1]; const why = pick(['the seat', 'the heir', 'a broken betrothal', 'a death at a feast', 'the council seats']);
          const pa = P(a.head.id), pb = P(b.head.id); if (pa && pb) { (pa.bonds = pa.bonds || []).push({ kind: 'rival', id: pb.id }); (pb.bonds = pb.bonds || []).push({ kind: 'rival', id: pa.id });
            G.feuds.push({ fac: f.name, a: a.house, b: b.house, why, since: G.T }); feed(`In ${f.name}, the ${a.house} and ${b.house} families have fallen out over ${why}.`, 'news'); } } }
      for (const cid of [...(W.captives || [])]) { const v = P(cid); if (!v || v.died || !v.captive) { W.captives = W.captives.filter(x => x !== cid); continue; } if (v.captive.fam && (W.year - (v.captive.y || W.year) >= 2 || !G.feuds.some(fd => fd.fac === v.faction)) && r() < .5) { const f0 = W.factions[v.faction]; const paid = Math.min(v.captive.ransom || 0, Math.max(0, f0 ? f0.coin : 0)); v.captive = null; W.captives = W.captives.filter(x => x !== cid); feed(`${A.full(v)} came home${paid ? ' after a ransom was paid' : ''}.`, 'news'); } }
      // a family in a feud seizes one of the other family's people
      for (const fd of G.feuds) { if (r() > .2) continue; const f = W.factions[fd.fac]; const vics = A.alive().filter(q => q.faction === f.name && q.house === fd.b && !q.captive && q.id !== f.leader); const v = pick(vics); if (!v) continue;
        v.captive = { by: f.name, fam: fd.a, ransom: Math.round(A.taxYear(f) * .15), y: W.year }; (W.captives = W.captives || []).push(v.id); feed(`The ${fd.a} family of ${f.name} have seized ${A.full(v)}, of the ${fd.b} family.`.replace(`${fd.b}, of the ${fd.b} family`, `${fd.b}`), 'news'); }
      // houses at odds take hostages from each other
      if (r() < .25) { const pr = Object.entries(W.links).filter(([k, l]) => l.griev >= 5).map(([k]) => k.split('|')).filter(([x, y]) => W.factions[x] && W.factions[y] && !W.factions[x].gone && !W.factions[y].gone && !W.factions[x].player && !W.factions[y].player && W.factions[x].places.length);
        const two = pick(pr); if (two) { const [x, y] = two; const v = pick(A.alive().filter(q => q.faction === y && !q.captive && q.id !== W.factions[y].leader && A.age(q) >= 12));
          if (v) { v.captive = { by: x, ransom: Math.round(A.taxYear(W.factions[y]) * .2), y: W.year }; (W.captives = W.captives || []).push(v.id); feed(`${cap1(x)} took ${A.full(v)} of ${y} hostage.`, 'news'); } } }
      // a dispute goes to an arbiter, and the loser refuses the ruling
      if (r() < .2) { const pr = Object.entries(W.links).filter(([k, l]) => l.griev >= 3).map(([k]) => k.split('|')).filter(([x, y]) => W.factions[x] && W.factions[y] && !W.factions[x].gone && !W.factions[y].gone && !W.factions[x].player && !W.factions[y].player && W.factions[y].places.length);
        const two = pick(pr); if (two) { const [cl, lo] = two; const lf = W.factions[lo]; const town = lf.places.length > 1 && r() < .4; const place = town ? lf.places[lf.places.length - 1] : null;
          (W.defiances = W.defiances || []).push({ id: W.defiances.length, y: W.year, loser: lo, claimant: cl, stakes: town ? 'town' : 'coin', place, amount: town ? 0 : Math.round(A.taxYear(lf) * .3), open: true });
          feed(`An arbiter ruled for ${cl} against ${lo}${town ? `: ${place} should go to ${cl}` : ''}. ${cap1(lo)} refuse to abide by it.`, 'news'); } }
    }
    function seasonTick() {
      liegeSeason(); realmSeason(); stirSeason(); guildSeason(); holdSeason(); holdMatters(); syncSim();
      A.tick();
      collectNews(); checkCaptain(); if (G.over) return;
      maybeEvents();
      G.boards = {}; G.pools = {};
      if (G.men.length >= 20) G.milestones.twenty = G.milestones.twenty || when();
      const c = capP(); if (c && c.children.some(k => P(k) && !P(k).died)) G.milestones.child = G.milestones.child || when();
      if (G.job && G.T > G.job.until && G.state === 'camp') { const emp = W.factions[G.job.employer]; if (emp && !G.job.own && !G.job.self) A.L(emp.name, FN).trust -= .4; feed(`You let the contract lapse: ${G.job.title}.`, 'bad'); G.job = null; G.dest = null; }
    }
    function quit(m, why) { G.men = G.men.filter(x => x !== m); feed(`${m.name} ${why}.`, 'bad'); }

    function collectNews() {
      const fresh = W.facts.slice(G.lastFact); G.lastFact = W.facts.length;
      const ours = f => f.fac === FN || f.tfac === FN || f.actor === G.cap || f.target === G.cap || (P(f.target) && P(f.target).faction === FN);
      const shown = [];
      for (const f of fresh) { if (f.verb === 'companyDeed') continue; if (!ours(f) && ((f.size || 0) < 4 || f.quiet)) continue; const s = R(f); if (s) shown.push({ s, ours: ours(f) }); }
      for (const x of shown.slice(-7)) feed(x.s, x.ours ? 'ours' : 'world');
    }

    // ---- captain death and succession
    function checkCaptain(again) {
      const c = capP(); if (c && !c.died && !again) return;
      if (G.events.some(e => e.kind === 'heir')) return;
      if (!again) feed(`${c ? A.full(c) : 'The captain'} is dead.`, 'bad');
      const adult = p => p && !p.died && A.age(p) >= A.PEOPLES[p.people].adult;
      const kids = c ? c.children.map(P).filter(k => adult(k) && !k.captive && !k.menace) : [];
      const choices = kids.map(k => ({ label: `${A.full(k)}, ${A.age(k)}, ${k.sex === 'F' ? 'daughter' : 'son'}`, heir: k.id }));
      const lt = [...G.men].sort((a, b) => b.lvl - a.lvl || b.battles - a.battles)[0];
      if (lt) choices.push({ label: `${lt.name}, the company's best sword (level ${lt.lvl})`, lt: lt.id });
      for (const b of G.bands || []) choices.push({ label: `${b.capt.name}, captain of the band out in the field (level ${b.capt.lvl}); the band comes home`, bandlt: b.id });
      if (!choices.length) { G.over = true; G.state = 'over'; feed('No one is left to lead the company. It breaks up.', 'bad'); return; }
      G.events.push({ kind: 'heir', title: 'Who leads now?', text: `The company needs a captain. ${kids.length ? 'Your house has grown children; the company also has its veterans.' : 'There is no grown heir of the house. A veteran must take the command.'}`, choices });
    }
    function takeHeir(ch) {
      const f = pf$(); let n;
      if (ch.bandlt) { const b = (G.bands || []).find(x => x.id === ch.bandlt); if (b) { G.men.push(b.capt, ...b.men); G.bands = G.bands.filter(x => x !== b); ch = { lt: b.capt.id }; } }
      const okHeir = ch.heir && P(ch.heir) && !P(ch.heir).died && !P(ch.heir).captive && !P(ch.heir).menace;
      const okLt = ch.lt && G.men.some(x => x.id === ch.lt);
      if (!okHeir && !okLt) { feed('That choice is gone; the company must choose again.', 'bad'); checkCaptain(true); return; }
      if (ch.heir) { n = P(ch.heir); n.faction = FN; n.outlaw = false; }
      else { const m = G.men.find(x => x.id === ch.lt); G.men = G.men.filter(x => x !== m);
        n = A.makePerson({ people: m.people, faction: FN, place: G.at || nearestTown(G.pos).name, house: 'of the ' + short, sex: r() < .5 ? 'F' : 'M', born: W.year - A.PEOPLES[m.people].adult - 6 - Math.floor(r() * 10), name: m.name, role: 'head', coin: 0, estate: 0, retainers: 0 }); }
      const old = capP(); if (old) old.offices = old.offices.filter(o => o !== 'leader');
      G.cap = n.id; f.leader = n.id; n.offices.push('leader'); n.role = 'head';
      G.renown = Math.round(G.renown * (ch.heir ? .8 : .6)); G.generation = (G.generation || 1) + (ch.heir ? 1 : 0);
      if (ch.heir) G.milestones.heir = G.milestones.heir || when();
      feed(`${A.full(n)} takes command of ${cname}.`, 'good'); deed(`${A.full(n)} took command of ${cname}.`, 3);
    }

    // ---- offers that come to the company: marriage, land, revenge
    function maybeEvents() {
      const c = capP(); const f = pf$(); const queued = k => G.events.some(e => e.kind === k) || G.letters.some(e => e.kind === k);
      if (c && !c.spouse && !queued('marry') && G.renown >= 15 && A.age(c) < A.PEOPLES[c.people].life * .45 && r() < .18) {
        const cands = [];
        for (const fac of Object.values(W.factions).filter(x => !x.gone && x.name !== FN && x.places.length && (A.peek(x.name, FN).trust ?? 3) >= 4))
          for (const q of A.alive().filter(q => q.faction === fac.name && !q.spouse && q.sex !== c.sex && !q.offices.includes('leader') && !q.captive && !q.menace && !q.outlaw && A.age(q) >= A.PEOPLES[q.people].adult && A.age(q) < A.PEOPLES[q.people].life * .4)) cands.push({ q, fac });
        if (cands.length) { cands.sort((x, y) => opinion(y.q) - opinion(x.q)); const { q, fac } = cands[Math.floor(r() * Math.min(3, cands.length))];
          const head = familiesOf(fac).find(h => h.house === q.house); const hp = head && head.head && head.head.id !== q.id ? P(head.head.id) : P(fac.leader); const dowry = 1000 + G.renown * 30;
          letter({ kind: 'marry', who: hp && hp.id, title: `A letter from ${hp ? A.full(hp) : fac.name}`, text: `${hp ? A.full(hp) : cap1(fac.name)}${hp && hp.id === fac.leader ? `, head of ${fac.name},` : `, of ${fac.name},`} offers ${A.full(q)} (${PEOPLE_NAME[q.people]}, ${A.age(q)}; ${temperament(q).join(', ') || 'no great name yet'}) in marriage to the captain, with a dowry of ${money(dowry)}. It would bind your house to the ${q.house} family${hp && hp.house !== q.house ? '' : ''}.`,
            choices: [{ label: 'Accept', marry: q.id, fac: fac.name, dowry }, { label: 'Decline politely', no: true, cool: hp && hp.id }] }); }
      }
      if (!f.places.length && !queued('land') && G.renown >= 30) {
        const pats = Object.values(W.factions).filter(x => !x.gone && x.name !== FN && x.places.length >= 2 && (A.peek(x.name, FN).trust ?? 3) >= 6);
        if (pats.length && r() < .3) { const pat = pick(pats); const srt = [...pat.places].filter(x => x !== pat.places[0] && W.places[x] && isFinite(W.places[x].x)).sort((a, b) => W.places[a].size - W.places[b].size); const pn = (G.renown >= 80 && srt.length > 1 ? srt[1] : srt[0]); if (pn) letter({ kind: 'land', who: pat.leader, title: `A letter from ${P(pat.leader) ? A.full(P(pat.leader)) : pat.name}`, text: `${cap1(pat.name)} have watched your company's work. They offer you ${pn} (about ${W.places[pn].size.toLocaleString('en-US')} people) to hold in their name: its farms and taxes yours, your swords theirs when they call.`,
            choices: [{ label: `Take ${pn}`, land: pn, from: pat.name }, { label: 'Stay free', no: true }] }); }
      }
      if (!queued('revenge') && G.state === 'camp') { const foes = Object.values(W.factions).filter(x => !x.gone && x.name !== FN && x.places.length && (A.peek(x.name, FN).griev || 0) >= 6);
        if (foes.length && r() < .12) { const foe = pick(foes); const E = 6 + A.strength(foe) * .02; const bribe = Math.round(E * 150);
          G.events.push({ kind: 'revenge', title: 'Old debts', text: `Men of ${foe.name} have come looking for ${cname}. They remember what you did. They will be on you by nightfall.`, choices: [{ label: 'Stand and fight', fight: foe.name, E }, { label: `Pay them off (${money(bribe)})`, pay: foe.name, E, bribe }, { label: 'Break camp and run', run: foe.name }] }); } }
      for (const sw of guilds().filter(x => x.kind === 'swords' && (x.members || []).length > 4)) {
        if (!queued('poach') && G.men.length > 6 && r() < .06) { const m = [...G.men].sort((a, b) => b.lvl - a.lvl)[0]; if (m && m.lvl >= 2) { const bribe = Math.round(wageDay(m) * 30);
          G.events.push({ kind: 'poach', title: `${cap1(sw.name)} want ${m.name}`, text: `${cap1(sw.name)} have offered ${m.name} (level ${m.lvl}) better pay to leave you. Match it with a purse of ${money(bribe)}, or let them go.`, choices: [{ label: `Pay ${m.name} ${money(bribe)} to stay`, keep: m.id, bribe }, { label: `Let ${m.name} go`, lose: m.id, to: sw.name }] }); } }
        if (!queued('duel') && G.renown >= 20 && r() < .04) { const champ = sw.head && P(sw.head) ? A.full(P(sw.head)) : `the captain of ${sw.name}`;
          G.events.push({ kind: 'duel', title: 'A challenge', text: `${champ} of ${sw.name} says your company is all name and no steel, and challenges your captain to fight it out before witnesses. Refuse, and the story goes round the taverns.`, choices: [{ label: 'Accept the challenge', duel: sw.name }, { label: 'Refuse', noduel: sw.name }] }); }
      }
      if (G.owed > 0 && G.men.length) feed(`The company is owed ${money(G.owed)} in back pay. Take paying work soon or it will melt away.`, 'bad');
    }
    function letter(L) { L.id = 'L' + G.nid++; L.came = when(); G.letters.push(L); feed(`${L.title}. (Read it under House.)`, 'ours'); }
    function answer(id, i) { const L = G.letters.find(x => x.id === id); if (!L) return; const ch = L.choices[i]; if (!ch) return; G.letters = G.letters.filter(x => x !== L); if (ch.cool) warm(P(ch.cool), -1); resolveEvent(L, ch); }
    function resolveEvent(ev, ch) {
      if (ev.kind === 'heir') return takeHeir(ch);
      if (ev.kind === 'due') return;
      if (ch.no) return;
      const c = capP(), f = pf$();
      if (ch.fight) { if (G.state !== 'camp') { feed(`The men of ${ch.fight} find you busy and slink off; they will be back.`, 'company'); return; } startBattle({ kind: 'revenge', title: `Revenge of ${ch.fight.replace(/^the /, '')}`, enemy: 'men', E: ch.E, place: G.at, foeFac: ch.fight, pay: 0 }, `the men of ${ch.fight}`); return; }
      if (ch.pay) { if (f.coin >= ch.bribe) { f.coin -= ch.bribe; W.factions[ch.pay].coin += ch.bribe; A.L(ch.pay, FN).griev = Math.max(0, A.L(ch.pay, FN).griev - 3); feed(`You paid ${ch.pay} ${money(ch.bribe)} to settle the grudge.`, 'company'); return; }
        if (G.state !== 'camp') { feed('You could not raise the coin, but they find you busy and slink off for now.', 'bad'); return; } feed('You could not raise the coin. They attack.', 'bad'); return startBattle({ kind: 'revenge', title: `Revenge of ${ch.pay.replace(/^the /, '')}`, enemy: 'men', E: ch.E, place: G.at, foeFac: ch.pay, pay: 0 }, `the men of ${ch.pay}`); }
      if (ch.run) { G.morale = clamp(G.morale - 10, 0, 100); fame(-3); for (const m of G.men.filter(() => r() < .15)) if (m.wound < 2) m.wound++; feed(`The company slipped away from the men of ${ch.run} in the dark, leaving some kit behind.`, 'bad'); return; }
      if (ch.hold) { const { pn, kind, o } = ch.hold; if (pf$().places.includes(pn)) runMatter(pn, { title: ev.title || kind, opts: [o] }, o, capP()); return; }
      if (ch.marshal) { G.realmRank = 'marshal'; fame(10); feed(`You took the marshal's staff of ${ch.marshal}.`, 'good'); deed(`${A.full(capP())} of ${cname} became Marshal of ${ch.marshal}.`, 5); return; }
      if (ch.host) { G.host = { foe: ch.host, liege: ch.liege, until: G.T + 91 }; if (G.at) delete G.boards[G.at]; feed(`You will march to ${ch.liege}'s host against ${ch.host}. It is on the board; it pays half wages, and they will remember it.`, 'company'); return; }
      if (ch.send) { const n = Math.min(ch.send, Math.max(0, G.men.length - 2)); const away = [...G.men].filter(m => m.wound === 0).sort((a, b) => a.lvl - b.lvl).slice(0, n); G.men = G.men.filter(m => !away.includes(m)); G.away = (G.away || []).concat(away.map(m => ({ m, back: G.T + SEASON_DAYS }))); A.L(ch.liege, FN).trust += 1; warm(P(W.factions[ch.liege].leader), 2); feed(`${n} swords marched off to serve ${ch.liege} for a season.`, 'company'); return; }
      if (ch.scutage) { if (f.coin >= ch.scutage) { f.coin -= ch.scutage; W.factions[ch.liege].coin += ch.scutage; feed(`You paid ${ch.liege} ${money(ch.scutage)} instead of swords.`); } else { A.L(ch.liege, FN).trust -= 1.5; feed(`You could not raise the coin; ${ch.liege} take it as a refusal.`, 'bad'); } return; }
      if (ch.refuse) { G.refusals = (G.refusals || []).filter(t => G.T - t < 728).concat([G.T]); if (G.refusals.length >= 2 && f.places.length) { const lg = W.factions[ch.refuse]; const pn = f.places[0]; A.giveLand(f, lg, pn, 'revoked'); f.liege = null; G.refusals = []; feed(`${cap1(ch.refuse)} took ${pn} back from you. Twice refused is once too often.`, 'bad'); deed(`${cap1(ch.refuse)} took ${pn} back from ${cname} after the company twice refused their call.`, 4); return; }
        A.L(ch.refuse, FN).trust -= 2; A.L(ch.refuse, FN).griev += 1.5; warm(P(W.factions[ch.refuse].leader), -3); feed(`You refused ${ch.refuse}. They will not forget it.`, 'bad'); return; }
      if (ch.keep) { if (f.coin >= ch.bribe) { f.coin -= ch.bribe; feed(`You paid to keep ${(G.men.find(m => m.id === ch.keep) || {}).name || 'your sword'}.`); } else { const m = G.men.find(x => x.id === ch.keep); if (m) quit(m, 'left for better pay; you could not match it'); } return; }
      if (ch.lose) { const m = G.men.find(x => x.id === ch.lose); if (m) quit(m, `went over to ${ch.to}`); return; }
      if (ch.duel) { const sw = guilds().find(x => x.name === ch.duel); const odds = clamp(.35 + .07 * capLvl() + (has('brute') ? .05 : 0), .2, .8);
        if (r() < odds) { fame(8); if (sw) gwarm(sw, -2); feed(`Your captain beat the champion of ${ch.duel} before half the town. The story goes round in your favour.`, 'good'); deed(`${A.full(capP())} of ${cname} beat the champion of ${ch.duel} in a fight before witnesses.`, 3); }
        else { fame(-4); G.morale = clamp(G.morale - 8, 0, 100); feed(`Your captain lost to the champion of ${ch.duel}, and took a beating. It will be a story for a while.`, 'bad'); if (r() < .04) A.kill(capP(), 'duel'); }
        return; }
      if (ch.noduel) { fame(-3); feed(`You refused ${ch.noduel}'s challenge. The taverns say what taverns say.`, 'company'); return; }
      if (ch.marry) { const q = P(ch.marry); if (!q || q.died || q.spouse || !c || c.spouse || q.sex === c.sex || q.faction !== ch.fac) { feed('The match fell through before the wedding.', 'bad'); return; }
        c.spouse = q.id; q.spouse = c.id; q.faction = FN; q.place = c.place; A.L(ch.fac, FN).trust += 1.5; A.L(FN, ch.fac).trust += 1.5; for (const x of A.alive().filter(x => x.faction === ch.fac && x.house === q.house)) warm(x, 3);
        const from = W.factions[ch.fac]; const d = Math.min(ch.dowry, Math.max(0, from.coin)); from.coin -= d; f.coin += d; fame(5);
        feed(`${A.full(c)} married ${A.full(q)} of ${ch.fac}. The dowry: ${money(d)}.`, 'good'); deed(`${A.full(c)} of ${cname} married ${A.full(q)} of ${ch.fac}.`, 4);
        G.milestones.married = G.milestones.married || when(); }
      if (ch.land) { const from = W.factions[ch.from]; if (!from || !from.places.includes(ch.land) || f.places.length) { feed('The grant came to nothing; the town changed hands first.', 'bad'); return; }
        A.giveLand(from, f, ch.land, 'grant'); f.grain = Math.max(f.grain, W.places[ch.land].size * 3); f.liege = from.name; fame(10); A.L(from.name, FN).trust += 1;
        feed(`${cap1(from.name)} granted ${ch.land} to ${A.full(c)} and ${cname}. You hold land now; its taxes come to you each season.`, 'good'); deed(`${cap1(from.name)} granted ${ch.land} to ${A.full(c)} of ${cname}, to hold in their name.`, 5);
        G.milestones.land = G.milestones.land || when(); }
    }

    // ---- the board: contracts drawn from the live world
    function risk(E, ally) { const q = E / Math.max(1, power() + (ally || 0)); return q < .6 ? 'easy' : q < 1 ? 'fair' : q < 1.6 ? 'hard' : 'deadly'; }
    const notHostile = fn => fn !== FN && W.factions[fn] && !W.factions[fn].gone && (A.peek(fn, FN).griev || 0) < 3;
    const reach = () => G.gear.scouts >= 2 ? 9 : 6; // days' march the board looks
    function genBoard(here) {
      const H = W.places[here]; const out = []; const near = pn => W.places[pn] && estDays(H, W.places[pn]) <= reach();
      const add = c => {
        if (c.place && !(W.places[c.place] && isFinite(W.places[c.place].x) && isFinite(W.places[c.place].y))) return;
        if (!c.own && c.employer !== FN && fighters().length < 4 && !['escort', 'trouble', 'smuggle'].includes(c.kind)) return;
        if (c.employer === FN) { c.own = true; c.pay = 0; c.title = c.title.replace(/^Slay /, 'Rid your land of ').replace(/^Break /, 'Put down ').replace(/^Bring in /, 'Hunt down '); }
        else if (c.employer) { if (!notHostile(c.employer)) return; if (W.factions[c.employer].coin < c.pay) return; }
        if (G.renown < (c.min || 0)) return;
        const tp = W.places[c.place]; if (!tp) return; c.x = tp.x; c.y = tp.y; c.days = estDays(H, tp);
        c.id = 'c' + G.T + '_' + out.length; c.risk = c.E ? risk(c.E, c.ally) : 'easy'; c.until = G.T + c.days * 2 + 30; if (!c.own && c.employer) { const gv = c.giverId ? P(c.giverId) : giverOf(W.factions[c.employer]); if (gv) { c.giver = gv.id; c.giverName = A.full(gv); } } out.push(c); };
      const payFor = (E, days, k) => Math.round(E * 20 * (days + 10) * k); // a sword's danger pay is about twice a wage
      for (const b of W.beasts.filter(b => !b.dead && b.lair && W.places[b.lair] && (near(b.lair) || G.known['b' + b.id]))) {
        const emp = facOf(b.lair); if (!emp) continue; const E = b.tier === 'legend' ? 160 + b.str * 4 : b.tier === 'great' ? b.str * 6 : b.str * 3; const nm = b.name || b.kind; const days = estDays(H, W.places[b.lair]);
        add({ kind: 'beast', beast: b.id, enemy: 'beast', E, place: b.lair, employer: emp.name, pay: payFor(E, days, b.tier === 'legend' ? 3 : 1.5), min: b.tier === 'legend' ? 60 : b.tier === 'great' ? 20 : 0,
          title: `Slay ${nm}`, desc: `${cap1(nm)} has made its lair near ${b.lair}. ${emp.name === FN ? 'It is your land: no one will pay you, but your farms will thank you.' : cap1(emp.name) + ' will pay to be rid of it.'}` }); }
      for (const m of (W.menaces || []).filter(m => !m.end)) {
        const p = P(m.id); if (!p || p.died || p.captive || !m.home || !W.places[m.home] || !near(m.home) || m.kind === 'reeve') continue;
        const emp = facOf(m.home); if (!emp || (emp.name === p.faction && m.kind !== 'bandit')) continue; const E = 4 + (p.retainers || 0) * 1.2 + (m.tier || 1) * 6; const days = estDays(H, W.places[m.home]);
        const what = { bandit: 'robs the roads', smuggler: 'runs goods past the tolls and knifes anyone who talks', cult: 'gathers a cult in the hills', necro: 'digs up the dead for workings', beasts: 'keeps beasts and sets them on the farms' }[m.kind] || 'preys on the farms';
        add({ kind: 'menace', menace: m.id, enemy: 'men', E, place: m.home, employer: emp.name, pay: payFor(E, days, 1.3), min: (m.tier || 1) >= 3 ? 15 : 0, title: `Break ${A.full(p)}`, desc: `${A.full(p)} ${what} around ${m.home}, with ${p.retainers || 'a few'} followers. ${emp.name === FN ? 'It is your land: no one will pay you, but your farms will thank you.' : cap1(emp.name) + ' wants it ended.'}` }); }
      for (const p of A.alive().filter(p => p.outlaw && !(W.menaces || []).some(m => m.id === p.id && !m.end) && p.place && W.places[p.place] && near(p.place))) {
        const emp = facOf(p.place); if (!emp || emp.name === p.faction) continue; const E = 3 + (p.retainers || 0);
        add({ kind: 'bounty', target: p.id, enemy: 'men', E, place: p.place, employer: emp.name, pay: payFor(E, estDays(H, W.places[p.place]), 1) + 300, title: `Bring in ${A.full(p)}`, desc: `An outlaw hiding near ${p.place}. ${emp.name === FN ? 'Your own land.' : cap1(emp.name) + ' has put a price on them.'}` }); }
      const grudges = Object.entries(W.links).filter(([k, l]) => l.griev >= 4).map(([k, l]) => { const [a, b] = k.split('|'); return { a, b, g: l.griev }; })
        .filter(x => W.factions[x.a] && W.factions[x.b] && !W.factions[x.a].gone && !W.factions[x.b].gone && x.a !== FN && x.b !== FN && W.factions[x.b].places.length).sort((x, y) => y.g - x.g);
      for (const g of grudges) { const tf = W.factions[g.b]; const tp = tf.places.filter(near).sort((x, y) => du(H, W.places[x]) - du(H, W.places[y]))[0]; if (!tp) continue;
        const recent = (G.raided || {})[tp] ?? -999; const E = (6 + A.strength(tf) * .03) * (G.T - recent <= 240 ? 1.5 : 1); const days = estDays(H, W.places[tp]);
        add({ kind: 'raid', target: g.b, enemy: 'men', E, place: tp, employer: g.a, pay: payFor(E, days, .85), loot: Math.round(E * 40), min: 5,
          title: `Raid ${tp} for ${g.a.replace(/^the /, '')}`, desc: `${cap1(g.a)} have an old grudge against ${g.b}. Burn the outlying farms of ${tp} and carry off what you can. ${cap1(g.b)} will not forget who did it.` }); break; }
      const ov = G.realm && standing().find(x => x.name === G.realm); const realmGrudges = ov ? Object.entries(W.links).filter(([k, l]) => l.griev >= 3 && k.startsWith(ov.overlord + '|')).map(([k, l]) => ({ a: ov.overlord, b: k.split('|')[1], g: Math.max(5, l.griev) })).filter(x => W.factions[x.b] && !W.factions[x.b].gone && x.b !== FN && W.factions[x.b].places.length) : [];
      if (G.host && W.factions[G.host.foe] && !W.factions[G.host.foe].gone && W.factions[G.host.foe].places.some(pn => W.places[pn] && isFinite(W.places[pn].x))) { const tf = W.factions[G.host.foe]; const tp = tf.places.find(pn => near(pn) && isFinite(W.places[pn].x)) || tf.places.find(pn => W.places[pn] && isFinite(W.places[pn].x)); const E = 14 + A.strength(tf) * .05; const days = estDays(H, W.places[tp]);
        add({ kind: 'war', host: true, target: tf.name, enemy: 'men', E, ally: Math.round(E * .9), place: tp, employer: G.host.liege, pay: Math.round(payFor(E * .6, days, 1) * .5), min: 0, title: `Join ${G.host.liege.replace(/^the /, '')}'s host against ${tf.name.replace(/^the /, '')}`, desc: `Your liege called; you said you would come. The host musters against ${tf.name} near ${tp}. Half wages, and the gratitude of the people who let you hold your land.` }); }
      for (const g of [...realmGrudges, ...grudges.filter(g => g.g >= 5 && W.factions[g.a].places.length)]) { const tf = W.factions[g.b], ef = W.factions[g.a];
        const tp = tf.places.filter(near).sort((x, y) => du(H, W.places[x]) - du(H, W.places[y]))[0]; if (!tp) continue;
        const E = 20 + A.strength(tf) * .06; const days = estDays(H, W.places[tp]);
        const realmWar = ov && g.a === ov.overlord; add({ kind: 'war', realmWar, target: g.b, enemy: 'men', E, ally: Math.round(E * .75), place: tp, employer: g.a, pay: Math.round(payFor(E * .6, days, 1.2) * (realmWar ? (G.realmRank === 'marshal' ? 1.5 : 1.25) : 1)), min: realmWar ? 0 : 20,
          title: `Stand in the line for ${g.a.replace(/^the /, '')}`, desc: `${cap1(g.a)} are mustering against ${g.b} near ${tp}. Bring your company to their battle line; their own levies stand beside you. A pitched battle, not a skirmish.` }); break; }
      for (const o of (W.objects || []).filter(o => o.kind === 'relic' && (!o.hidden || G.known['o' + o.id]) && o.origin && o.holderFac && o.origin !== o.holderFac && W.factions[o.origin] && !W.factions[o.origin].gone && W.factions[o.holderFac] && !W.factions[o.holderFac].gone && o.place && W.places[o.place] && near(o.place))) {
        const E = 10 + A.strength(W.factions[o.holderFac]) * .01;
        add({ kind: 'relic', relic: o.id, target: o.holderFac, enemy: 'men', E, place: o.place, employer: o.origin, pay: payFor(E, estDays(H, W.places[o.place]), 2), min: 10,
          title: `Take back ${o.name}`, desc: `${cap1(o.holderFac)} keep ${o.name} at ${o.place}. ${cap1(o.origin)} want it home and will pay well. Its keepers will hold it against you.` }); }
      for (const st of G.sites.filter(x => !x.cleared && estDays(H, x) <= reach()))
        out.push({ id: 'c' + G.T + '_s' + st.id, kind: 'delve', site: st.id, self: true, enemy: st.beasty ? 'beast' : 'men', E: st.E, x: st.x, y: st.y, place: st.town, pay: 0, days: estDays(H, st), risk: risk(st.E), until: G.T + 999, title: `Delve into ${st.name}`, desc: `${cap1(st.what)}. ${st.who}. No one pays for this; whatever is down there is yours.` });
      // guild work, at towns with a hall
      for (const gd of guilds().filter(x => x.halls.includes(here) && grep(x) > -3)) {
        if (gd.kind === 'magic') { const E = 8 + r() * 14; const spot = live().filter(p => p.name !== here && estDays(H, p) <= 5)[0] || H;
          add({ kind: 'working', guild: gd.name, enemy: r() < .5 ? 'beast' : 'men', E, place: spot.name, employer: null, gpay: Math.round(E * 14 * 14), pay: Math.round(E * 14 * 14),
            title: `Guard a working for ${gd.name.replace(/^the /, '')}`, desc: `${cap1(gd.name)} mean to open a working near ${spot.name} and want swords around the circle. Workings draw things; something will come. They pay, and they remember who stood by them.` }); }
        if (gd.kind === 'crime') { const d = shuffle(live().filter(p => p.name !== here && estDays(H, p) <= 7 && estDays(H, p) >= 2))[0];
          if (d) { const days = daysFor(du(H, d) / CELL * MILES_PER_CELL * 1.3, true);
            add({ kind: 'smuggle', guild: gd.name, enemy: 'men', E: 6 + r() * 8, place: d.name, employer: null, gpay: Math.round(200 + days * Math.min(Math.max(3, G.men.length), 10) * 22), pay: Math.round(200 + days * Math.min(Math.max(3, G.men.length), 10) * 22), ambush: .05, caught: .25, holder: d.holder,
              title: `Run untaxed goods to ${d.name}`, desc: `${cap1(gd.name)} have crates that must not meet a toll-keeper. Get them to ${d.name}. Pays well; if ${d.holder} catch you at it, they will not forget.` }); }
          const rival = guilds().find(o => o !== gd && o.kind === 'crime' && o.halls.some(h => estDays(H, W.places[h]) <= 5));
          if (rival) { const at = rival.halls.filter(h => estDays(H, W.places[h]) <= 5)[0]; const E = 8 + (rival.members || []).length * .6;
            add({ kind: 'warehouse', guild: gd.name, rival: rival.name, enemy: 'men', E, place: at, employer: null, gpay: Math.round(E * 14 * 12), pay: Math.round(E * 14 * 12),
              title: `Break ${rival.name.replace(/^the /, '')}'s warehouse at ${at}`, desc: `${cap1(gd.name)} want their rivals ${rival.name} hurt where it costs: the store they keep at ${at}. A break-in, by night or by force.` }); } }
      }
      // family feuds inside a house: one family head hires you against a rival family
      for (const fd of (G.feuds || []).filter(fd => W.factions[fd.fac].places.some(near))) { const f = W.factions[fd.fac];
        const fl = familiesOf(f); const side = r() < .5; const fm = fl.find(x => x.house === (side ? fd.a : fd.b)); const rival = side ? fd.b : fd.a;
        const hp = fm && fm.head && P(fm.head.id), rv = fl.find(x => x.house === rival); if (!hp || !rv || !rv.head) continue; if (opinion(hp) < -2) continue; /* a family you broke won't hire you */ const seat = f.places.find(near) || f.places[0];
        const E = 5 + rv.n * 1.5 + r() * 4;
        add({ kind: 'feud', employer: f.name, giverId: hp.id, house: fm.house, rivalHouse: rival, rivalHead: rv.head.id, enemy: 'men', E, place: seat, pay: Math.round(Math.min(Math.max(400, (hp.coin || 0) * .5 + f.coin * .02), payFor(E, estDays(H, W.places[seat]), 1))),
          title: `Settle the ${fm.house} family's quarrel with the ${rival}`, desc: `${A.full(hp)}, head of the ${fm.house} family of ${f.name}, is at odds with the ${rival} family over ${fd.why}, and wants their hired swords at ${seat} broken and their pride with them. Quietly done, the house never has to choose a side. The ${rival} will know who did it.` }); break; }
      // captives held by one house that their own kin want back
      for (const cid of (W.captives || []).filter(id => P(id) && !P(id).died && P(id).captive).slice(-6)) { const v = P(cid); if (!v || v.died || !v.captive) continue; const holder = W.factions[v.captive.by], kin = W.factions[v.faction];
        if (!holder || holder.gone || !kin || kin.gone || kin.player || !holder.places.length || holder.name === FN) continue; if (v.captive.fam && v.captive.fam === v.house) continue; const seat = holder.places.find(near); if (!seat) continue;
        const E = 8 + A.strength(holder) * .01;
        add({ kind: 'rescue', captive: v.id, target: holder.name, employer: kin.name, enemy: 'men', E, place: seat, pay: Math.round(payFor(E, estDays(H, W.places[seat]), 1.2) + (v.captive.ransom || 0) * .08),
          title: `Free ${A.full(v)}`, desc: v.captive.fam ? `The ${v.captive.fam} family of ${holder.name} hold ${A.full(v)} at ${seat}, asking ${money(v.captive.ransom || 0)}. The ${v.house} family would rather pay you to bring them home, and quietly.` : `${A.full(v)} of ${kin.name} is held by ${holder.name} at ${seat}${v.captive.ransom ? `, for a ransom of ${money(v.captive.ransom)}` : ''}. ${cap1(kin.name)} would rather pay you to bring them home.` }); break; }
      // rulings defied: the side that won at the arbiter hires swords to make it so
      for (const d of (W.defiances || []).filter(d => d.open && W.factions[d.claimant] && !W.factions[d.claimant].gone && W.factions[d.loser] && !W.factions[d.loser].gone && d.claimant !== FN && d.loser !== FN)) {
        const lf = W.factions[d.loser]; const place = d.place && W.places[d.place] && W.places[d.place].holder === d.loser ? d.place : lf.places[0]; if (!place || !near(place)) continue;
        const town = !!(d.place && place === d.place); const E = 8 + A.strength(lf) * (town ? .03 : .015);
        add({ kind: 'enforce', ruling: d.id, target: d.loser, employer: d.claimant, enemy: 'men', E, place, town, amount: d.amount, pay: town ? payFor(E, estDays(H, W.places[place]), 1.2) : Math.round(Math.max(400, Math.min((d.amount || 0) * .2, Math.max(0, W.factions[d.claimant].coin) * .2))),
          title: town ? `Take ${place} for ${d.claimant.replace(/^the /, '')}` : `Make ${d.loser.replace(/^the /, '')} pay`, desc: `An arbiter ruled for ${d.claimant} against ${d.loser} in ${d.y}${town ? `, and ${place} should be theirs` : `: ${money(d.amount || 0)} owed`}. ${cap1(d.loser)} defied it. ${cap1(d.claimant)} want it enforced${town ? '' : ', and will pay you a fifth of the sum for it'}.` }); break; }
      // rival sword companies working for your employers' enemies
      for (const sw of guilds().filter(x => x.kind === 'swords' && x.halls.some(near) && (x.members || []).length > 3)) { const foe = Object.entries(sw.rep || {}).sort((a, b) => b[1] - a[1])[0]; if (!foe || foe[1] < 3) continue;
        const hirer = Object.entries(W.links).filter(([k, l]) => l.griev >= 4 && k.endsWith('|' + foe[0])).map(([k]) => k.split('|')[0]).find(n => W.factions[n] && !W.factions[n].gone && n !== FN && W.factions[n].places.length); if (!hirer) continue;
        const at = sw.halls.find(near); const E = 6 + (sw.members || []).length * .9;
        add({ kind: 'rivalco', guildRival: sw.name, employer: hirer, enemy: 'men', E, place: at, pay: payFor(E, estDays(H, W.places[at]), 1.1),
          title: `Break ${sw.name.replace(/^the /, '')}`, desc: `${cap1(sw.name)} sell their swords to ${foe[0]}, and ${hirer} want them off the board. Company against company, at their hall in ${at}.` }); break; }
      // the Ṭaḍoro exchange houses: debts long overdue
      for (const l of (W.loans || []).filter(l => l.open && l.due < W.year - 1 && W.factions[l.to] && !W.factions[l.to].gone && W.factions[l.to].places.length && W.factions[l.to].name !== FN).slice(0, 3)) {
        const debtor = W.factions[l.to]; const seat = debtor.places.filter(near)[0]; if (!seat) continue; const lender = P(l.from) ? A.full(P(l.from)) : W.factions[l.from] ? l.from : 'a Ṭaḍoro exchange house';
        const E = 6 + A.strength(debtor) * .008; const cut = Math.round(Math.min(l.amount, debtor.coin) * .15); if (cut < 300) continue;
        add({ kind: 'debt', loan: l.id, enemy: 'men', E, place: seat, employer: null, gpay: cut, pay: cut, debtor: debtor.name, lender,
          title: `Collect ${debtor.name.replace(/^the /, '')}'s debt`, desc: `${cap1(debtor.name)} owe ${lender} ${money(l.amount)}, years overdue. Go to ${seat} and make them pay; your cut is fifteen in the hundred. They may pay to be rid of you, or set their guards on you.` }); break; }
      // landless peoples: refugees, hosts, the cast-out
      for (const lf of landless()) { const lp = P(lf.leader); const spot = lp && W.places[lp.place] ? W.places[lp.place] : null; if (!spot || !near(spot.name) || lf.coin < 800) continue;
        const foe = Object.entries(W.links).filter(([k, l]) => l.griev >= 3 && k.startsWith(lf.name + '|')).map(([k]) => k.split('|')[1]).find(n => W.factions[n] && !W.factions[n].gone && n !== FN);
        const E = 6 + r() * 10 + (foe ? 6 : 0);
        add({ kind: 'camp', target: foe || null, enemy: foe ? 'men' : (r() < .5 ? 'beast' : 'men'), E, place: spot.name, employer: lf.name, pay: Math.round(Math.min(lf.coin * .3, E * 14 * 12)),
          title: `Guard the camp of ${lf.name.replace(/^the /, '')}`, desc: `${cap1(lf.name)} have no walls and no lord to call on. ${foe ? `${cap1(foe)} have been coming at them` : 'Things come at night'}, and they will pay what they can for swords at the fire.` }); }
      const hf = facOf(here);
      if (hf && hf.name !== FN) { const foes = Object.entries(W.links).filter(([k, l]) => l.griev >= 3 && k.endsWith('|' + hf.name)).map(([k]) => k.split('|')[0]).filter(n => W.factions[n] && !W.factions[n].gone && n !== FN);
        if (foes.length) { const foe = pick(foes); const E = 8 + A.strength(W.factions[foe]) * .012;
          add({ kind: 'garrison', enemy: 'men', E, place: here, employer: hf.name, foeFac: foe, pay: Math.round(30 * Math.min(Math.max(4, G.men.length), 20) * 16 + E * 40), attack: .35, title: `Hold the walls of ${here} for a month`, desc: `${cap1(hf.name)} fear a blow from ${foe} and want swords on the walls of ${here} for thirty days. Paid whether or not anyone comes.` }); } }
      const dests = shuffle(live().filter(p => p.name !== here && estDays(H, p) <= 8 && estDays(H, p) >= 2)).slice(0, 2);
      for (const d of dests) { const E = 4 + r() * 8; const days = daysFor(du(H, d) / CELL * MILES_PER_CELL * 1.3, true);
        add({ kind: 'escort', enemy: 'men', E, place: d.name, employer: hf && hf.coin > 12000 && hf.name !== FN ? hf.name : d.holder, pay: Math.round(250 + days * Math.min(Math.max(4, G.men.length), 12) * 20 + E * 15), ambush: .04,
          title: `Guard a grain train to ${d.name}`, desc: `Carts of ${here} bound for ${d.name}, about ${days} days at cart pace. Paid on arrival. Bandits are known on that road.` }); }
      if (hf) { const E = 5 + r() * 8 + (out.filter(c => c.kind !== 'escort').length < 3 ? 0 : 3); const kind = pick(['a Ridgehound pack', 'a band of deserters', 'reivers from the boats']);
        add({ kind: 'trouble', enemy: kind.startsWith('a R') ? 'beast' : 'men', E, place: here, employer: hf.name, pay: Math.round(E * 20 * 12), title: `Drive off ${kind}`, desc: `${cap1(kind)} has been troubling the farms around ${here}.` }); }
      return out.slice(0, 8);
    }
    function stillThere(c) { if (c.kind === 'beast') { const b = W.beasts.find(b => b.id === c.beast); return b && !b.dead; }
      if (c.kind === 'menace') { const m = (W.menaces || []).find(m => m.id === c.menace); const p = P(c.menace); return m && !m.end && p && !p.died && !p.captive; }
      if (c.kind === 'bounty') { const p = P(c.target); return p && !p.died && p.outlaw; }
      if (c.kind === 'relic') { const o = (W.objects || []).find(o => o.id === c.relic); return o && o.holderFac === c.target; }
      if (c.kind === 'delve') { const st = G.sites.find(x => x.id === c.site); return st && !st.cleared; }
      if (c.kind === 'rescue') { const v = P(c.captive); return v && !v.died && v.captive && v.captive.by === c.target; }
      if (c.kind === 'enforce') { const d = (W.defiances || []).find(x => x.id === c.ruling); return d && d.open && (!c.town || (W.places[c.place] && W.places[c.place].holder === c.target)); }
      if (c.kind === 'rivalco') { const sw = guilds().find(x => x.name === c.guildRival); return sw && (sw.members || []).length > 2; }
      if (c.kind === 'debt') { const l = (W.loans || []).find(x => x.id === c.loan); return l && l.open; }
      return true; }
    function purge() { for (const k of Object.keys(G.boards)) G.boards[k] = G.boards[k].filter(stillThere); }
    function board() { if (!G.at) return []; if (!G.boards[G.at]) G.boards[G.at] = genBoard(G.at); return G.boards[G.at]; }
    function pool() { if (!G.at) return []; if (!G.pools[G.at]) { const pl = W.places[G.at]; const bar = (G.builds[G.at] || {}).barracks && pf$().places.includes(G.at); const n = 2 + Math.floor(r() * 3) + (bar ? 2 : 0); const out = [];
        for (let i = 0; i < n; i++) { const pe = r() < .7 && pl.people && A.PEOPLES[pl.people] ? pl.people : pick(Object.keys(A.PEOPLES)); const x = r(); out.push(newMan(pe, (x < .65 ? 1 : x < .93 ? 2 : 3) + (bar && r() < .5 ? 1 : 0))); }
        out.push(...guildRecruits(G.at)); G.pools[G.at] = out; }
      G.vets = G.vets.filter(v => G.T - v.metT <= 120); return G.pools[G.at].concat(G.vets); }
    function guildRecruits(pn) { const out = []; for (const gd of guilds().filter(x => x.halls.includes(pn))) { const ok = grep(gd) >= (gd.kind === 'swords' ? -1 : 2); if (!ok) continue;
        const pe = gd.kind === 'magic' ? (r() < .6 ? 'Tadoro' : pick(Object.keys(A.PEOPLES))) : pick(Object.keys(A.PEOPLES)); const m = newMan(pe, gd.kind === 'swords' ? 3 + (r() < .3 ? 1 : 0) : 2);
        m.trait = gd.kind === 'magic' ? 'mage' : gd.kind === 'crime' ? 'knife' : 'oath'; m.guild = gd.name; out.push(m); } return out; }

    // ---- moving over the island
    function threatNear(q) { let t = 0; for (const b of W.beasts) if (!b.dead && b.lair && W.places[b.lair] && du(W.places[b.lair], q) < 12) t += b.tier === 'lesser' ? 1 : 2;
      for (const m of W.menaces || []) if (!m.end && m.home && W.places[m.home] && du(W.places[m.home], q) < 12) t += 1; return t; }
    function march(x, y, o) {
      o = o || {}; const to = { x, y }; if (!isLand(to)) { feed('There is no marching over open water.', 'bad'); return false; }
      const path = findPath(G.pos, to); if (!path) { feed('No way over land from here to there.', 'bad'); return false; }
      const escort = G.job && (G.job.kind === 'escort' || G.job.kind === 'smuggle'); const days = daysFor(path.miles, escort);
      G.lastTrip = { miles: Math.round(path.dist), days }; G.dest = { x, y, name: o.name || placeAt(to) || null };
      const per = (path.cells.length - 1) / days; let d;
      G.state = 'march';
      for (d = 1; d <= days && !G.over; d++) {
        advance(1); if (G.over) { G.state = 'over'; return true; }
        if (G.halted) { const c0 = path.cells[Math.min(path.cells.length - 1, Math.round((d - 1) * per))]; G.pos = { x: c0[0] * CELL, y: c0[1] * CELL }; G.state = 'camp'; G.at = placeAt(G.pos); feed('The company halted to deal with its letters before the season turned.', 'company'); return true; }
        const c = path.cells[Math.min(path.cells.length - 1, Math.round(d * per))]; G.pos = { x: c[0] * CELL, y: c[1] * CELL }; if (G.tl) for (let k = G.tl.length - 1; k >= 0 && G.tl[k].T === G.T; k--) { G.tl[k].x = G.pos.x; G.tl[k].y = G.pos.y; }
        if (G.events.length && G.events[0].kind === 'heir') { d++; break; }
        const odds = (escort ? G.job.ambush : .012) + threatNear(G.pos) * .006; const scout = G.gear.scouts ? 1 - .25 * G.gear.scouts : 1;
        if (d < days && r() < odds * scout) { G.state = 'camp'; G.at = placeAt(G.pos); G.lastTrip.cut = d; encounter(escort); return true; }
      }
      G.state = 'camp';
      if (d > days) G.pos = { x, y };
      G.at = placeAt(G.pos); if (G.at) G.pos = { x: W.places[G.at].x, y: W.places[G.at].y };
      if (d > days) G.dest = null;
      arrive();
      return true;
    }
    function encounter(escort) {
      const E = 3 + r() * 7 + threatNear(G.pos) * 2 + power() * .25 * r(); // bandits choose prey they think they can take
      const beastNear = W.beasts.find(b => !b.dead && b.lair && W.places[b.lair] && du(W.places[b.lair], G.pos) < 10 && b.tier === 'lesser');
      if (!escort && beastNear && r() < .4) { feed(`On the road in ${terrainName(G.pos)}, ${beastNear.name || beastNear.kind} came out at the company.`, 'bad'); return startBattle({ kind: 'trouble', title: `${cap1(beastNear.name || beastNear.kind)} on the road`, enemy: 'beast', E: beastNear.str * 3, road: true, beastId: beastNear.id, pay: 0, own: true }, beastNear.name || beastNear.kind, 'beast'); }
      feed(`Bandits fell on the company in ${terrainName(G.pos)}.`, 'bad');
      startBattle({ kind: escort ? 'escort' : 'trouble', title: escort ? `Ambush on the road to ${G.job.place}` : 'Ambushed on the road', enemy: 'men', E, road: true, pay: 0, own: !escort }, 'bandits', 'ambush');
    }
    function arrive() {
      if (G.at) feed(`The company came to ${G.at}${G.lastTrip ? ` (${G.lastTrip.days} day${G.lastTrip.days === 1 ? '' : 's'}, ${G.lastTrip.miles} miles)` : ''}.`);
      else feed(`The company made camp in ${terrainName(G.pos)}${G.lastTrip ? ` after ${G.lastTrip.days} day${G.lastTrip.days === 1 ? '' : 's'} on the march` : ''}.`);
      const j = G.job; if (!j) return;
      if (j.kind === 'escort' || j.kind === 'smuggle') { if (G.at === j.place) { if (j.kind === 'smuggle' && r() < j.caught) { A.L(j.holder, FN).griev += 2; warmFaction(j.holder, -2); feed(`Toll-keepers of ${j.holder} caught the crates at ${j.place}. ${cap1(j.holder)} will remember; ${j.guild} still pay half.`, 'bad'); guildPay(j, .5); }
        else { const pay = j.kind === 'smuggle' ? guildPay(j, 1) : payOutQuiet(j); feed(`${j.title}: delivered. Paid ${money(pay)}.`, 'good'); } G.job = null; } return; }
      if (!stillThere(j)) { feed(`${j.title}: someone else got there first. No one owes you for it.`, 'company'); G.job = null; G.dest = null; return; }
      if (!j.own && !j.self && j.kind !== 'war' && G.lastTrip && G.lastTrip.days > 6) { const sw = guilds().find(x => x.kind === 'swords' && x.halls.some(h => W.places[h] && du(W.places[h], j) < 25) && (x.members || []).length > 3); if (sw && r() < .12) { feed(`${cap1(sw.name)} got to ${j.title.toLowerCase().replace(/^./, c => c)} before you, and took the pay. Slow roads cost work.`, 'bad'); G.job = null; G.dest = null; return; } }
      if (du(G.pos, j) <= 2.5 && j.kind !== 'garrison') { if (j.kind === 'debt' && r() < .4) { settleDebt(j, true); return; } if (!startEnc(j)) startBattle(j, foeName(j)); }
    }

    // ---- battle: rounds whose choices depend on where and what the fight is
    const CTX_OF = c => c.kind === 'war' ? 'battle' : c.kind === 'warehouse' || c.kind === 'rescue' ? 'relic' : c.kind === 'enforce' && c.town ? 'siege' : c.kind === 'debt' ? 'field' : c.kind === 'working' && c.enemy === 'beast' ? 'beast' : c.kind === 'beast' || (c.enemy === 'beast' && c.kind !== 'delve') ? 'beast' : c.kind === 'garrison' ? 'walls' : c.kind === 'raid' ? 'raid' : c.kind === 'delve' ? 'delve' : c.kind === 'relic' ? 'relic' : 'field';
    function startBattle(c, foe, ctx) {
      ctx = ctx || CTX_OF(c);
      if (ctx === 'field' && c.kind === 'revenge' && G.at && (W.places[G.at].walls || 0) > 0 && pf$().places.includes(G.at)) ctx = 'walls';
      const E = c.E; const rounds = clamp(3 + (E >= 18) + (E >= 35) + (E >= 70), 3, 6);
      G.battle = { c, ctx, E, EH: E * 2.5, EH0: E * 2.5, foe, beast: c.enemy === 'beast', rounds, round: 0, ally: c.ally || 0, P0: power() + (c.ally || 0), log: [], mods: { out: 1, inn: 1 }, dead: [], loot: 1, griev: 0, hurt: 0, walls: G.at ? (W.places[G.at].walls || 0) : 0 };
      G.state = 'prebattle'; G.battle.opts = OPEN[ctx](G.battle).filter(o => !(c.road && o.k === 'trap')).map(o => ({ k: o.k, t: o.t, d: o.d }));
    }
    function foeName(c) { if (c.kind === 'beast') { const b = W.beasts.find(b => b.id === c.beast); return b ? (b.name || b.kind) : 'the beast'; }
      if (c.kind === 'menace' || c.kind === 'bounty') { const p = P(c.menace || c.target); return p ? A.full(p) + "'s band" : 'the band'; }
      if (c.kind === 'delve') { const st = G.sites.find(x => x.id === c.site); return st && st.beasty ? 'what dens there' : 'those holding it'; }
      if (c.kind === 'war') return `the host of ${c.target}`;
      if (c.kind === 'feud') return `the ${c.rivalHouse} family's hired swords`; if (c.kind === 'rescue') return `the gaolers of ${c.target}`; if (c.kind === 'enforce') return c.town ? `the garrison of ${c.place}` : `the guards of ${c.target}`; if (c.kind === 'rivalco') return c.guildRival;
      if (c.kind === 'working') return c.enemy === 'beast' ? 'what the working drew' : 'zealots come to break the circle';
      if (c.kind === 'warehouse') return `${c.rival}'s guards`; if (c.kind === 'debt') return `the guards of ${c.debtor}`; if (c.kind === 'camp') return c.target ? `men of ${c.target}` : 'what comes in the night';
      if (c.kind === 'raid' || c.kind === 'relic') return `the guards of ${c.place}`; if (c.kind === 'garrison') return `raiders of ${c.foeFac}`; return c.title.replace(/^Drive off /, ''); }
    const set = (B, out, inn) => { B.mods = { out, inn }; };
    const gamble = p => r() < p;
    // openings: the first choice, by context
    const OPEN = {
      field: B => [
        { k: 'charge', t: 'Charge', d: 'Hit hard and fast. You take more hurt.', go: () => set(B, 1.35, 1.2) },
        { k: 'hold', t: 'Hold a line', d: 'Fewer losses, slower to win.', go: () => set(B, .85, .7) },
        { k: 'parley', t: 'Parley', d: 'Talk first. They may yield. If not, they strike first.', go: () => parley(B) },
        { k: 'walk', t: 'Walk away', d: 'No fight, no pay, a little shame.', go: () => { B.end = 'withdrew'; B.log.push('You pull the company out before it comes to blows.'); } }],
      beast: B => [
        { k: 'nets', t: 'Spears and nets on open ground', d: 'Steady work; it comes to you.', go: () => set(B, .95, .65) },
        { k: 'trap', t: 'Bait a trap', d: 'If it springs, it starts badly hurt; if not, it finds you first.', go: () => { if (gamble(.55 + .05 * G.gear.scouts)) { B.EH -= B.EH0 * .3; B.log.push('It took the bait. The pit-stakes went deep.'); set(B, 1, .8); } else { B.log.push('It smelled the trap and came round behind you.'); set(B, .9, 1.4); } } },
        { k: 'fire', t: 'Drive it with fire and noise', d: 'Panic it into the open. Hard on both sides.', go: () => set(B, 1.25, 1.1) },
        { k: 'walk', t: 'Walk away', d: 'Leave it be. No pay.', go: () => { B.end = 'withdrew'; B.log.push('You leave it be.'); } }],
      walls: B => [
        { k: 'man', t: B.walls ? 'Man the walls' : 'Hold the barricades', d: B.walls ? `Fight from behind stone (walls ${B.walls}). They pay dearly to climb.` : 'This town has no real walls; carts and fences will have to do.', go: () => set(B, .9, B.walls ? .5 - .07 * B.walls : .8) },
        { k: 'sally', t: 'Sally out to meet them', d: 'Catch them before the ladders go up. Open-field risk.', go: () => set(B, 1.35, 1.15) },
        { k: 'parley', t: 'Parley from the gate', d: 'Remind them what a siege costs. They may turn back.', go: () => parley(B) },
        { k: 'walk', t: 'Slip out by the postern', d: 'Abandon the walls. Your name will suffer.', go: () => { B.end = 'withdrew'; B.shame = 4; B.log.push('You slip out by the postern and leave the town to it.'); } }],
      raid: B => [
        { k: 'dawn', t: 'Strike at dawn', d: 'Catch them asleep. A good first blow.', go: () => { set(B, 1.2, .5); B.log.push('You come over the fields in the grey light.'); } },
        { k: 'burn', t: 'Burn the outlying farms first', d: 'Fire draws the guards out and breaks spirits. More plunder, more hatred.', go: () => { B.EH -= B.EH0 * .12; B.loot *= 1.3; B.griev += 1.5; set(B, 1, 1); B.log.push('Smoke goes up from the farmsteads.'); } },
        { k: 'store', t: 'Go straight for the granary and the hall', d: 'The best plunder is where the guards are thickest.', go: () => { B.loot *= 1.6; set(B, 1.15, 1.35); } },
        { k: 'walk', t: 'Turn back', d: 'Not today. No pay.', go: () => { B.end = 'withdrew'; B.log.push('You turn the company round on the road.'); } }],
      delve: B => [
        { k: 'quiet', t: 'Go in quietly', d: `Torches low, one rank at a time.${G.gear.scouts ? ' Your scouts lead.' : ''}`, go: () => { if (gamble(.45 + .15 * G.gear.scouts + (has('scout') ? .1 : 0))) { B.log.push('You are among them before they know it.'); set(B, 1.3, .4); } else { B.log.push('A loose stone. They are waiting.'); set(B, .9, 1.25); } } },
        { k: 'smoke', t: 'Smoke them out', d: 'Whatever comes out is half-blind; some of the goods inside will burn.', go: () => { B.EH -= B.EH0 * .18; B.loot *= .75; set(B, 1, .8); B.log.push('Choking smoke rolls down the passage.'); } },
        { k: 'storm', t: 'Storm the entrance', d: 'Straight in with shields up.', go: () => set(B, 1.35, 1.25) },
        { k: 'walk', t: 'Leave it', d: 'Another day, perhaps.', go: () => { B.end = 'withdrew'; B.log.push('You leave the dark to itself.'); } }],
      relic: B => [
        { k: 'night', t: 'Slip in by night', d: 'A few of you, over the wall, no noise.', go: () => { if (gamble(.3 + .15 * G.gear.scouts + (has('scout') ? .1 : 0))) { B.end = 'yield'; B.log.push('You are over the wall and out again with it before the dogs wake.'); } else { B.log.push('A dog barks; then a bell. The whole hall is up.'); set(B, .9, 1.3); } } },
        { k: 'storm', t: 'Storm the hall', d: 'Break the doors and take it.', go: () => set(B, 1.3, 1.2) },
        { k: 'bribe', t: `Bribe a servant (${money(Math.round(B.c.pay * .08))})`, d: 'Coin opens doors; or someone takes the coin and rings the bell.', go: () => { const c = Math.round(B.c.pay * .08); if (pf$().coin >= c) { pf$().coin -= c; if (gamble(.45)) { B.end = 'yield'; B.log.push('A side door left open, as promised.'); } else { B.log.push('The servant took the coin and raised the alarm.'); set(B, .9, 1.25); } } else { B.log.push('You have not the coin. You go in the hard way.'); set(B, 1.2, 1.2); } } },
        { k: 'walk', t: 'Walk away', d: 'Not worth the blood. No pay.', go: () => { B.end = 'withdrew'; B.log.push('You leave it where it is.'); } }],
      battle: B => [
        { k: 'van', t: 'Take the van', d: 'Lead the first charge. Glory and the worst of the fighting.', go: () => { set(B, 1.4, 1.35); B.glory = 1.5; } },
        { k: 'flankpos', t: 'Hold the flank', d: 'Guard the wing so the line cannot be turned.', go: () => set(B, .95, .7) },
        { k: 'reserve0', t: 'Wait in reserve', d: 'Let the levies take the first shock; come in when it counts.', go: () => { set(B, .6, .4); B.reserved = true; } },
        { k: 'walk', t: 'March off before it starts', d: 'Break your word on the eve of battle. They will not forget.', go: () => { B.end = 'withdrew'; B.shame = 6; B.log.push('You march your company off the field before the lines close.'); } }],
      siege: B => [
        { k: 'ladders', t: 'Storm the walls with ladders', d: `Straight at the walls${B.walls ? ` (walls ${B.walls})` : ''}. Costly, and quick if it works.`, go: () => set(B, 1.3, 1.2 + .1 * B.walls) },
        { k: 'gatecrash', t: 'Rush the gate at dawn', d: 'If it is open for the carts, you are in.', go: () => { if (gamble(.35 + .1 * G.gear.scouts - .08 * B.walls)) { B.EH -= B.EH0 * .3; B.log.push('The gate is still open for the morning carts. You are in before it shuts.'); set(B, 1.2, .8); } else { B.log.push('The gate slams in your faces.'); set(B, .8, 1.2); } } },
        { k: 'parley', t: 'Read them the ruling', d: 'An arbiter spoke; their own people may not want to bleed for this.', go: () => parley(B) },
        { k: 'walk', t: 'Withdraw', d: 'Not today. No pay.', go: () => { B.end = 'withdrew'; B.log.push('You pull back from the walls.'); } }],
      ambush: B => [
        ...(has('scout') ? [{ k: 'turn', t: 'Turn the ambush', d: 'Your scouts saw them first. Hit them before they spring it.', go: () => { set(B, 1.5, .6); B.log.push('You come at them from the flank they were watching.'); } }] : []),
        { k: 'form', t: B.c.kind === 'escort' ? 'Circle the carts' : 'Form up where you stand', d: 'Shields out, backs together.', go: () => set(B, .85, .65) },
        { k: 'charge', t: 'Charge into them', d: 'Break them before they set.', go: () => set(B, 1.4, 1.3) },
        { k: 'walk', t: B.c.kind === 'escort' ? 'Drop the cargo and run' : 'Run for it', d: B.c.kind === 'escort' ? 'Save yourselves; lose the carts and the pay.' : 'Leave some kit behind and get clear.', go: () => { B.end = 'withdrew'; B.log.push('You get clear and leave them what you dropped.'); } }],
    };
    function parley(B) {
      const q = (power() + (B.ally || 0)) / B.E; const odds = clamp((q >= 1 ? .08 + (q - 1) * .16 : .08 * q * q) + Math.min(G.renown, 300) / 3000 + (B.ctx === 'walls' ? .05 : 0), .02, .5);
      if (!B.beast && r() < odds) { B.end = 'yield'; B.talked = true; B.log.push(B.ctx === 'walls' ? 'They look at the walls, then at your banner, and turn for home.' : 'They hear your terms and lay down their weapons.'); }
      else { B.log.push('They answer your herald with arrows, and come on while you are still forming up.'); set(B, .6, 1.7); }
    }
    // choices between rounds, by context; each shown only when it fits the moment
    const MID = [
      { ctx: 'siege', k: 'mine', t: 'Undermine a stretch of wall', d: 'Slow, but when it falls the breach is yours.', go: B => { set(B, .6, .5); B.mined = (B.mined || 0) + 1; if (B.mined >= 2 && gamble(.6)) { B.EH -= B.EH0 * .3; B.log.push('A length of wall slumps into the mine.'); } } },
      { ctx: 'siege', k: 'breach', t: 'Pour into the breach', d: 'Everything at the weak point.', go: B => set(B, 1.5, 1.35) },
      { ctx: 'siege', k: 'starve', t: 'Cut the roads and wait', d: 'Hold the roads; hunger is on your side, slowly.', go: B => { B.EH -= B.EH0 * .1; set(B, .5, .4); B.log.push('Nothing goes in or out. Inside, the bread runs short.'); } },
      { ctx: 'siege', k: 'townsfolk', t: 'Call on the townsfolk to open the gate', d: 'Promise them their homes are safe.', go: B => { if (gamble(.25 + (1 - B.EH / B.EH0) * .4 + Math.min(G.renown, 200) / 1000)) { B.end = 'yield'; B.log.push('Someone lifts the bar from inside. The gate swings open.'); } else { B.log.push('No one dares.'); set(B, 1, 1); } } },
      { ctx: 'all', k: 'working', t: 'Call on your mage', d: 'A working tears through them, or shields your line. Once a fight.', when: B => has('mage') && !B.worked, go: B => { B.worked = true; if (B.EH > B.EH0 * .5) { B.EH -= B.EH0 * .25; B.log.push('The air cracks; your mage\'s working tears through their ranks.'); set(B, 1, .8); } else { set(B, 1.1, .35); B.log.push('Your mage raises a ward over the line; their blows turn aside.'); } } },
      { ctx: 'men', k: 'knives', t: 'Send the knives round', d: 'Your syndicate men slip behind their line to cut throats.', when: B => has('knife') && !B.knived, go: B => { B.knived = true; if (gamble(.6)) { B.EH -= B.EH0 * .18; B.log.push('Their rear ranks fall silent one by one.'); } else { B.log.push('The knives are spotted and driven off.'); hurt(B, 1); } set(B, 1, .9); } },
      { ctx: 'battle', k: 'gap', t: 'Plug the gap in the levies', d: 'The line is thin where the levies wavered. Hold it and the battle holds.', go: B => { set(B, .9, .8); B.allyMul = Math.min(1.2, (B.allyMul ?? 1) + .15); B.log.push('Your company steadies the wavering levies.'); } },
      { ctx: 'battle', k: 'banner', t: 'Strike for their standard', d: 'Cut through to their banner; if it falls, their host breaks.', go: B => { if (gamble(.35 + .05 * capLvl() + (B.EH0 - B.EH) / B.EH0 * .4)) { B.EH -= B.EH0 * .3; B.glory = (B.glory || 1) + .5; B.log.push('Their standard goes down. A groan runs through their host.'); set(B, 1.1, .9); } else { B.log.push('The standard guard throws you back.'); hurt(B, 2); set(B, .9, 1.2); } } },
      { ctx: 'battle', k: 'chargereserve', t: 'Lead the reserve in', d: 'Now is the moment: everything into the fight.', when: B => B.reserved, go: B => { B.reserved = false; set(B, 1.8, 1); B.log.push('Fresh, you come down on their tired line.'); } },
      { ctx: 'battle', k: 'cover', t: 'Cover the levies\' retreat', d: 'The line is going. Save what you can.', when: B => B.EH > B.EH0 * .55 && (power() + B.ally * (B.allyMul ?? 1)) < B.P0 * .65, go: B => { B.end = 'partial'; B.log.push('You hold the ford while the levies get away.'); } },
      { ctx: 'men', k: 'leader', t: 'Go for their leader yourself', d: 'End it fast if you win the fight; you might not.', when: B => capP() && !B.dueled, go: B => duel(B) },
      { ctx: 'men', k: 'reserve', t: 'Commit the reserve', d: 'Everything forward. Big swing, more hurt.', go: B => set(B, 1.4, 1.3) },
      { ctx: 'men', k: 'shields', t: 'Shield wall', d: 'Lock up and let them break on you.', go: B => set(B, .8, .55) },
      { ctx: 'men', k: 'archers', t: 'Archers loose', d: 'Your bows thin them from behind the line.', when: () => has('archer'), go: B => set(B, 1.3, .9) },
      { ctx: 'men', k: 'flank', t: 'Send a party round their flank', d: 'If it lands, they break; if it is seen, the party is cut up.', when: B => !['walls', 'delve', 'relic', 'siege'].includes(B.ctx), go: B => { if (gamble(.45 + .1 * G.gear.scouts + .03 * capLvl())) { B.EH -= B.EH0 * .25; B.log.push('The flanking party hits them from behind. Their line folds.'); set(B, 1.1, .8); } else { B.log.push('They see the flankers coming and cut them up.'); hurt(B, 2); set(B, .9, 1.2); } } },
      { ctx: 'men', k: 'feint', t: 'Feigned retreat', d: 'Fall back to draw them onto ground of your choosing.', when: B => B.ctx === 'field' || B.ctx === 'ambush', go: B => { if (gamble(.5 + (G.morale - 50) / 200)) { set(B, 1.6, .8); B.log.push('They chase, and run onto your spears.'); } else { G.morale = clamp(G.morale - 8, 0, 100); set(B, .9, 1.2); B.log.push('The feint turns into a real retreat for a few bad minutes.'); } } },
      { ctx: 'all', k: 'rally', t: 'Rally the company', d: 'Steady them, close the gaps, catch your breath.', when: B => B.dead.length || B.hurt > 2 || G.morale < 50, go: B => { G.morale = clamp(G.morale + 10, 0, 100); set(B, .85, .75); B.log.push('You walk the line and they stand straighter.'); } },
      { ctx: 'walls', k: 'pitch', t: 'Pour pitch on the ladders', d: 'Burning pitch on the climbers. Best once they are on the walls.', go: B => set(B, B.round >= 2 ? 1.6 : 1.1, .7) },
      { ctx: 'walls', k: 'gate', t: 'Shore up the gate', d: 'Beams and carts behind it. Little damage done, little taken.', go: B => set(B, .7, .4) },
      { ctx: 'walls', k: 'rams', t: 'Sally against their ram', d: 'Burn it before it breaks the gate. A gamble outside the walls.', go: B => { if (gamble(.5)) { B.EH -= B.EH0 * .3; B.log.push('The ram burns; they lose heart.'); set(B, 1, .7); } else { B.log.push('The sally is caught outside the gate.'); hurt(B, 2); set(B, .9, 1.1); } } },
      { ctx: 'walls', k: 'towers', t: 'Archers to the towers', d: 'Shoot down into them from height.', go: B => set(B, 1.3, .75) },
      { ctx: 'raid', k: 'barns', t: 'Fire the barns', d: 'They lose heart watching the harvest burn. Less to carry home, more hatred.', go: B => { B.EH -= B.EH0 * .15; B.loot *= .8; B.griev += 1; set(B, 1, .9); B.log.push('The barns go up.'); } },
      { ctx: 'raid', k: 'headman', t: 'Seize the headman', d: 'Hold their elder and they may give up the rest.', go: B => { if (gamble(.35 + (1 - B.EH / B.EH0) * .5)) { B.end = 'yield'; B.log.push('With the headman held, they bring out what you ask for.'); } else { B.log.push('The headman slips away in the smoke.'); set(B, 1, 1.1); } } },
      { ctx: 'raid', k: 'carry', t: 'Take what you can carry and go', d: 'Leave now with the plunder in hand. Part pay from your employer.', go: B => { B.end = 'partial'; B.keepLoot = true; B.log.push('You load what you have and pull out.'); } },
      { ctx: 'beast', k: 'close', t: 'Close ranks', d: 'Spears out, no gaps.', go: B => set(B, .8, .55) },
      { ctx: 'beast', k: 'eyes', t: 'Go for its eyes', d: 'One good thrust ends it; a miss and it is among you.', go: B => { if (gamble(.5)) { B.EH -= B.EH0 * .35; B.log.push('A spear finds its eye. It screams.'); set(B, 1, .9); } else { B.log.push('It shakes the spears off and comes on.'); set(B, 1, 1.5); } } },
      { ctx: 'beast', k: 'trees', t: 'Fall back to the trees', d: 'Make it come through the trunks to you.', go: B => set(B, .6, .45) },
      { ctx: 'beast', k: 'finish', t: 'Finish it', d: 'It is bleeding out; press in.', when: B => B.EH < B.EH0 * .45, go: B => set(B, 1.6, 1.3) },
      { ctx: 'beast', k: 'flee', t: 'Let it flee', d: 'Drive it off rather than kill it. Part pay.', when: B => B.EH < B.EH0 * .6, go: B => { B.end = 'partial'; B.log.push('It turns and crashes away.'); } },
      { ctx: 'delve', k: 'narrow', t: 'Hold the narrow passage', d: 'One at a time is all they can send at you.', go: B => set(B, .8, .45) },
      { ctx: 'delve', k: 'torches', t: 'Bring up the torches', d: 'Light the dark and fight with your eyes open.', go: B => set(B, 1.2, .85) },
      { ctx: 'delve', k: 'collapse', t: 'Bring down the side tunnel', d: 'Bury the ones behind it. Old stone does not always fall where you want.', go: B => { if (gamble(.5)) { B.EH -= B.EH0 * .3; B.log.push('The roof comes down on them.'); } else { B.log.push('The roof comes down on your own.'); hurt(B, 1, true); } set(B, 1, .9); } },
      { ctx: 'delve', k: 'deeper', t: 'Push deeper', d: 'Into the heart of it, where the best things are.', go: B => { B.loot *= 1.25; set(B, 1.3, 1.25); } },
      { ctx: 'delve', k: 'grab', t: 'Grab what is close and get out', d: 'Leave with part of the hoard.', go: B => { B.end = 'partial'; B.keepLoot = true; B.loot *= .5; B.log.push('You fill your packs with what lies near and climb out.'); } },
      { ctx: 'relic', k: 'strongroom', t: 'Make for the strongroom', d: 'Leave the guards to the rest; a few of you go for the thing itself.', go: B => { if (gamble(.3 + (1 - B.EH / B.EH0) * .5 + (has('knife') ? .1 : 0))) { B.end = 'yield'; B.log.push('You have it. Out, now.'); } else { B.log.push('The strongroom door holds.'); set(B, .9, 1.1); } } },
      { ctx: 'relic', k: 'bar', t: 'Bar the doors behind you', d: 'Keep their reinforcements out while you fight the ones inside.', go: B => set(B, .85, .55) },
      { ctx: 'relic', k: 'fire', t: 'Set a fire for a diversion', d: 'Half the guards run to the blaze.', go: B => { B.EH -= B.EH0 * .15; set(B, 1.05, .9); B.log.push('Smoke pours from the stables; guards run for buckets.'); } },
      { ctx: 'men', k: 'letgo', t: 'Let them go and hold the field', d: 'They are breaking. Let them run.', when: B => B.EH < B.EH0 * .5 && !['raid', 'relic'].includes(B.ctx), go: B => { B.end = 'partial'; B.log.push('You let them run.'); } },
    ];
    function hurt(B, n, kill) { for (let i = 0; i < n; i++) { const pool = fighters(); if (!pool.length) return; const m = pick(pool); if (kill || (m.wound >= 1 && r() < .45 - .1 * G.gear.surgeon)) { G.men = G.men.filter(x => x !== m); B.dead.push(m.name); } else { m.wound++; B.hurt++; } } }
    function duel(B) { B.dueled = true; const odds = clamp(.4 + .08 * capLvl() + (power() / B.E - 1) * .2, .15, .85);
      if (r() < odds) { B.end = 'win'; B.log.push('You cut down their leader; the rest throw down their weapons or run.'); }
      else { set(B, .8, 1.3); B.log.push('Their leader beats you back.'); if (r() < .07) { B.capDied = true; B.log.push('The captain fell in the fighting.'); } } }
    function midChoices(B) {
      const tags = B.ctx === 'siege' ? ['siege', 'men', 'all'] : B.ctx === 'delve' ? ['delve', 'all', B.beast ? 'beast' : 'men'] : B.beast ? ['beast', 'all'] : B.ctx === 'battle' ? ['battle', 'men', 'all'] : [B.ctx, 'men', 'all'];
      const fit = MID.filter(m => tags.includes(m.ctx) && (!m.when || m.when(B)) && !(B.beast && m.ctx === 'men') && !(B.ctx === 'delve' && ['flank', 'feint', 'trees'].includes(m.k)));
      const own = fit.filter(m => m.ctx === (B.ctx === 'delve' ? 'delve' : B.beast ? 'beast' : B.ctx)), rest = fit.filter(m => !own.includes(m));
      const picked = shuffle(own).slice(0, 2); for (const m of shuffle(rest)) { if (picked.length >= 3) break; picked.push(m); }
      for (const m of shuffle(own)) { if (picked.length >= 3) break; if (!picked.includes(m)) picked.push(m); }
      return picked.map(m => ({ k: m.k, t: m.t, d: m.d }));
    }
    const ROUNDLINE = {
      siege: ['You close on the walls.', 'Ladders and arrows.', 'They throw back another rush.', 'The walls hold, for now.', 'A last assault.', 'One more try at the walls.'],
      battle: ['The two lines close with a roar.', 'The press of the battle line.', 'Spears and shields all along the line.', 'The battle hangs in the balance.', 'The lines heave back and forth.', 'One side must break.'],
      field: ['The lines meet with a crash.', 'They press in again.', 'The fight grinds on.', 'Both sides are tiring.', 'Last blood on the field.', 'One more push.'],
      walls: ['Ladders go up against the walls.', 'They come at the gate.', 'A second assault on the walls.', 'They try the wall at its weakest.', 'A last try at the walls.', 'They gather for one more rush.'],
      raid: ['Into the farmsteads.', 'The militia come running.', 'Fighting among the barns.', 'They try to hold the hall.', 'The last of them gather.', 'One last stand at the granary.'],
      beast: ['It comes at you.', 'It circles and charges again.', 'It is wounded and wild.', 'It tries to break away.', 'It turns at bay.', 'It makes its last rush.'],
      delve: ['Into the dark.', 'Deeper; something moves ahead.', 'A fight in the passages.', 'They hold a chamber.', 'At the heart of the place.', 'Last of them in the deep.'],
      relic: ['Into the keepers\' hall.', 'The guards come in force.', 'Fighting through the rooms.', 'At the door where it is kept.', 'They make a last stand.', 'One more door.'],
      ambush: ['They spring out of cover.', 'They come again.', 'A wild fight on the road.', 'They try to break you.', 'The last of them.', 'One more rush.'],
    };
    function round() {
      const B = G.battle; B.round++;
      const sc = 3 / B.rounds; const P0 = power() + B.ally * (B.allyMul ?? 1);
      const out = B.mods.out * (B.round === 1 && has('archer') ? 1.15 : 1), inn = B.mods.inn;
      const hit = P0 * out * (.75 + r() * .5) * sc; const take = B.E * inn * (.75 + r() * .5) * (B.EH / B.EH0 * .6 + .4) * (1 - .08 * G.gear.weapons) * sc;
      B.EH -= hit; if (B.round === 1 && P0 < B.E * 2.5) B.EH = Math.max(B.EH, B.EH0 * .3); B.mods = { out: 1, inn: 1 }; // no one is broken by the first clash unless badly outmatched
      let pts = take / 5 * (B.beast ? 1.25 : 1) * (1 - .15 * G.gear.armour); let h = 0, died = 0;
      while (pts > 0) { if (pts < 1 && r() > pts) break; pts -= 1; const pool = fighters(); if (!pool.length) break; const m = pick(pool);
        if (m.wound === 0) { m.wound = 1; h++; } else if (r() < .45 - .1 * G.gear.surgeon) { G.men = G.men.filter(x => x !== m); B.dead.push(m.name); died++; } else { m.wound = 2; h++; } }
      B.hurt += h;
      const left = Math.max(0, B.EH / B.EH0);
      B.log.push(`${ROUNDLINE[B.ctx][Math.min(5, B.round - 1)]} You ${hit > take ? 'gave more than you took' : 'took more than you gave'}. ${h ? h + ' hurt. ' : ''}${died ? died + ' killed. ' : ''}${cap1(B.foe)}: ${left <= 0 ? 'broken' : left < .35 ? 'reeling' : left < .7 ? 'bloodied' : 'still strong'}.`);
    }
    const lost = () => fighters().length === 0 || power() + G.battle.ally * (G.battle.allyMul ?? 1) < G.battle.P0 * .4;
    function stepBattle() {
      const B = G.battle; if (B.end) return finish(B.end);
      round();
      if (B.EH <= 0) return finish('win'); if (lost()) return finish('loss');
      if (B.round >= B.rounds) return finish(B.EH < B.EH0 * .35 ? 'win' : B.EH < B.EH0 * .6 ? 'partial' : 'loss');
      B.opts = midChoices(B); G.state = 'turning';
    }
    function choose(k) {
      const B = G.battle;
      if (G.state === 'prebattle') { const o = OPEN[B.ctx](B).find(x => x.k === k && B.opts.some(y => y.k === k)); if (!o) return; B.log.push(`You chose: ${o.t}.`); o.go(); return stepBattle(); }
      if (k === 'pull') { B.log.push('You pull the company back out of the fight.'); return finish(B.EH < B.EH0 * .5 ? 'partial' : 'withdrew'); }
      const m = MID.find(x => x.k === k && B.opts.some(o => o.k === k)); if (!m) return; B.log.push(`You chose: ${m.t}.`); m.go(B); stepBattle();
    }
    function finish(res) {
      if (res === 'win' || res === 'yield') { if (!stillThere(G.battle.c)) { G.battle.log.push('Someone had already finished it before you; no one pays twice.'); res = 'withdrew'; G.battle.shame = 0; } }
      const B = G.battle, c = B.c, f = pf$(), cp = capP(); const emp = c.employer && W.factions[c.employer];
      B.result = res; G.state = 'result'; B.opts = null;
      for (const m of fighters()) { m.battles++; if (res !== 'withdrew' && res !== 'yield') { m.xp += 1 + (res === 'win' && B.E / Math.max(1, B.P0) > .8 ? 1 : 0); if (m.xp >= m.lvl * 3 && m.lvl < 5) { m.xp = 0; m.lvl++; B.log.push(`${m.name} has grown into a better soldier (level ${m.lvl}).`); } } }
      const payF = { win: 1, yield: 1, partial: .5, loss: 0, withdrew: 0 }[res];
      if (c.encMid) { purge(); G.morale = Math.max(clamp(G.morale - 4 * B.dead.length + (payF ? 2 : -6), 0, 100), 10 * G.gear.banner); if (B.dead.length) B.log.push(`Fallen: ${B.dead.join(', ')}.`); if (B.capDied && cp) A.kill(cp, 'battle'); return; }
      if (c.road && c.kind !== 'escort') {
        if (payF) { const c2 = Math.round(B.E * 20); f.coin += c2; fame(1); G.morale = clamp(G.morale + 4, 0, 100); B.log.push(c.enemy === 'beast' ? `You drove it off; its hide and teeth fetch ${money(c2)}.` : `You beat them off and took ${money(c2)} from them.`); if (c.beastId != null && res === 'win') { const b = W.beasts.find(b => b.id === c.beastId); if (b && !b.dead && A.EXT.slainBeast) A.EXT.slainBeast(b, cp); } }
        else if (res === 'loss') { G.morale = clamp(G.morale - 8, 0, 100); B.log.push('You got clear, battered.'); }
        else { for (const m of G.men.filter(() => r() < .15)) if (m.wound < 2) m.wound++; }
      } else if (c.kind === 'revenge') {
        if (payF) { fame((1 + Math.sqrt(B.E)) * clamp(B.E / Math.max(1, B.P0), .3, 1.5)); G.morale = clamp(G.morale + 6, 0, 100); A.L(c.foeFac, FN).griev = Math.max(0, A.L(c.foeFac, FN).griev - 2); B.log.push(`The men of ${c.foeFac} are beaten off.`); deed(`${cname} beat off men sent by ${c.foeFac} to punish them.`, 3); }
        else { const lose = Math.round(f.coin * .3); f.coin -= lose; if (W.factions[c.foeFac]) W.factions[c.foeFac].coin += lose; G.morale = clamp(G.morale - 12, 0, 100); fame(-3); B.log.push(`They take ${money(lose)} from your camp before they go.`); A.L(c.foeFac, FN).griev = Math.max(0, A.L(c.foeFac, FN).griev - 3); }
      } else if (c.kind === 'escort') {
        if (payF) { B.log.push('The carts roll on.'); fame(2); }
        else { B.log.push('The carts are lost. No one pays for lost carts.'); fame(-2); if (emp) A.L(emp.name, FN).trust -= .3; G.job = null; G.dest = null; }
      } else if (c.kind === 'garrison') {
        if (payF) { G.morale = clamp(G.morale + 6, 0, 100); fame(2 + Math.sqrt(B.E)); if (res === 'win' || res === 'yield') consequences(c, res); B.log.push('The walls held. You will be paid when the month is out.'); }
        else { fame(-(B.shame || 3)); if (emp) A.L(emp.name, FN).trust -= .6; B.log.push(res === 'loss' ? 'They broke in and plundered the town. No pay for that.' : 'No pay for walls you left.'); }
      } else if (payF > 0) {
        payOut(c, emp, B.talked ? payF * .8 : payF); if (B.talked) B.log.push('They gave in without a fight, so there is nothing to strip from the field.'); G.morale = clamp(G.morale + (res === 'partial' ? 2 : 8), 0, 100); fame((1 + Math.sqrt(B.E)) * payF * (c.kind === 'raid' ? .5 : 1) * clamp(B.E / Math.max(1, B.P0), .2, 1.5)); // easy work earns little name
        if (res === 'win' || res === 'yield') consequences(c, res);
        else if (c.kind === 'raid' && B.keepLoot) consequences(c, 'partial');
        else if (c.kind === 'delve' && B.keepLoot) lootSite(G.sites.find(x => x.id === c.site), true);
        if (res === 'partial' && (c.kind === 'menace' || c.kind === 'bounty')) B.log.push('Your quarry got away. You are paid for the men you broke, not for the job.');
        if (G.job === c) { G.job = null; G.dest = null; }
      } else if (res === 'loss') { G.morale = clamp(G.morale - 12, 0, 100); fame(-3); B.log.push('The company breaks and falls back. No pay.'); if (emp && !c.own) A.L(emp.name, FN).trust -= .5; if (c.kind === 'menace') { const m = W.menaces.find(m => m.id === c.menace); if (m) m.wins = (m.wins || 0) + 1; } if (G.job === c) { G.job = null; G.dest = null; } }
      else { fame(-(B.shame || 2)); if (emp && !c.own) A.L(emp.name, FN).trust -= .3; if (G.job === c) { G.job = null; G.dest = null; } }
      purge(); G.morale = Math.max(clamp(G.morale - 4 * B.dead.length, 0, 100), 10 * G.gear.banner);
      if (B.dead.length) B.log.push(`Fallen: ${B.dead.join(', ')}.`);
      if (B.capDied && cp) A.kill(cp, 'battle');
      const pre = { win: 'won', yield: 'won without much of a fight', partial: 'half-won', loss: 'lost', withdrew: c.road ? 'got clear' : 'walked away from' }[res];
      feed(`${c.title}: ${pre}.${B.dead.length ? ' ' + B.dead.length + ' fell.' : ''}`, res === 'win' || res === 'yield' ? 'good' : res === 'loss' ? 'bad' : 'company');
    }
    function payOut(c, emp, k) { const f = pf$(); if (c.guild) { const pay = guildPay(c, k); G.battle.log.push(`${c.guild} paid ${money(pay)}.`); return; } if (c.kind === 'debt') { G.deeds++; return; } if (c.own || c.self) { if (c.own) G.battle.log.push('Your own people cheer you home.'); G.deeds++; return; }
      let pay = Math.round(c.pay * k); if (emp) { pay = Math.min(pay, Math.max(0, emp.coin)); emp.coin -= pay; A.L(emp.name, FN).trust += .6 * k; warmHouse(P(c.giver) || P(emp.leader), 1.5 * k); } f.coin += pay; G.battle.log.push(pay > 0 ? `Paid ${money(pay)}.` : 'They had nothing left to pay you with.'); G.deeds++; }
    function guildPay(c, k) { const gd = guilds().find(x => x.name === c.guild); let pay = Math.round(c.gpay * k); if (gd) { pay = Math.min(pay, Math.max(0, gpurse(gd))); gd.coin -= pay; } pf$().coin += pay; gwarm(gd, 1.5 * k); fame(k * 1); G.deeds++; return pay; }
    function settleDebt(c, quiet) { const d = W.factions[c.debtor]; const l = (W.loans || []).find(x => x.id === c.loan); const paid = Math.round(Math.min(l ? l.amount : 0, Math.max(0, d.coin)));
      if (l) { l.amount -= paid; if (l.amount <= 0) l.open = false; } d.coin -= paid; const cut = Math.round(paid * .15); pf$().coin += cut; A.L(c.debtor, FN).griev += quiet ? 1 : 2; warmFaction(c.debtor, quiet ? -1 : -2); G.deeds++; fame(1);
      const msg = `${cap1(c.debtor)} paid ${money(paid)} of what they owed ${c.lender}${quiet ? ' rather than fight' : ''}. Your cut: ${money(cut)}.`; if (G.battle) G.battle.log.push(msg); else feed(msg, 'good'); G.job = null; G.dest = null; }
    function payOutQuiet(c) { const emp = W.factions[c.employer]; const f = pf$(); let pay = c.pay; if (emp) { pay = Math.min(pay, Math.max(0, emp.coin)); emp.coin -= pay; A.L(emp.name, FN).trust += .4; warmHouse(P(c.giver) || P(emp.leader), 1); } f.coin += pay; if (r() < .5) fame(1); G.deeds++; G.morale = clamp(G.morale + 3, 0, 100); return pay; }
    function consequences(c, res) {
      const cp = capP(), B = G.battle; const cn = A.full(cp) + ' of ' + cname;
      if (c.kind === 'beast') { const b = W.beasts.find(b => b.id === c.beast); if (b && !b.dead) { if (A.EXT.slainBeast) A.EXT.slainBeast(b, cp); else b.dead = W.year; }
        deed(`${cn} slew ${b ? (b.name || b.kind) : 'a beast'} near ${c.place}${c.own ? '' : ', paid by ' + c.employer}.`, b && b.tier !== 'lesser' ? 5 : 3); if (b && b.tier !== 'lesser') G.milestones.greatBeast = G.milestones.greatBeast || when(); }
      if (c.kind === 'menace' || c.kind === 'bounty') { const p = P(c.menace || c.target); const m = c.menace && W.menaces.find(m => m.id === c.menace);
        if (p && !p.died) { if (res === 'yield') { if (m && A.EXT.menaceEnd) A.EXT.menaceEnd(m, 'caught', p, false); p.outlaw = false; if (c.employer && W.factions[c.employer]) { p.captive = { forId: null, by: c.employer, holder: null, since: W.year * 4 + W.season, ransom: Math.round(7 * 300) }; if (W.captives && !W.captives.includes(p.id)) W.captives.push(p.id); } deed(`${cn} took ${A.full(p)} alive near ${c.place}${c.own ? '' : ' and handed them to ' + c.employer}.`, 4); }
          else { A.kill(p, cp.id); if (m && A.EXT.menaceEnd) A.EXT.menaceEnd(m, 'killed', p, false); deed(`${cn} broke the band of ${A.full(p)} near ${c.place} and killed them${c.own ? '' : ', paid by ' + c.employer}.`, 4); } } }
      if (c.kind === 'raid') { const t = W.factions[c.target]; const loot = Math.min(Math.round(c.loot * B.loot), Math.max(0, t.coin)); t.coin -= loot; pf$().coin += loot; B.log.push(`Plunder: ${money(loot)}.`);
        (G.raided = G.raided || {})[c.place] = G.T; A.L(c.target, FN).griev += 3 + B.griev; warmFaction(c.target, -2.5); A.L(c.target, c.employer).griev += 1.5; deed(`${cname}, hired by ${c.employer}, raided the farms of ${c.place} (${c.target}).`, 4); }
      if (c.kind === 'relic') { const o = W.objects.find(o => o.id === c.relic); const e = W.factions[c.employer];
        if (o && e) { const old = o.holderFac; o.holderFac = e.name; o.holder = e.leader; o.place = e.places[0] || o.place; A.L(old, FN).griev += 4; warmFaction(old, -3); warmFaction(e.name, 1.5); deed(`${cname} took ${o.name} from ${old} at ${c.place} and brought it home to ${e.name}.`, 5); G.milestones.relic = G.milestones.relic || when(); } }
      if (c.kind === 'war') { const t = W.factions[c.target]; const e = W.factions[c.employer]; if (t) { const hit = Math.round(Math.min(t.coin * .1, B.E * 300)); t.coin -= hit; if (e) e.coin += Math.round(hit / 2); t.size = Math.max(50, Math.round(t.size * .97)); A.L(c.target, FN).griev += 2; A.L(c.target, c.employer).griev += 1; }
        if (c.host) { A.L(c.employer, FN).trust += 2; warmFaction(c.employer, 3); G.host = null; G.refusals = (G.refusals || []).slice(1); feed(`${cap1(c.employer)} will not forget that you came when called.`, 'good'); }
        if (c.realmWar) G.realmWins = (G.realmWins || 0) + 1; if (B.glory) fame(B.glory * 3); deed(`${cname} stood in the battle line of ${c.employer} against ${c.target} near ${c.place}, and the day was won.`, 4); G.milestones.battle = G.milestones.battle || when(); }
      if (c.kind === 'debt') settleDebt(c, false);
      if (c.kind === 'feud') { const rh = P(c.rivalHead); warmHouse(rh, -4); warmHouse(P(c.giverId), 2.5); if (rh) rh.renown = Math.max(0, (rh.renown || 0) - 1); const gh = P(c.giverId); if (gh) gh.renown = (gh.renown || 0) + 1; B.log.push(`The ${c.rivalHouse} family will know whose swords did it.`); deed(`${cname} broke the hired swords of the ${c.rivalHouse} family at ${c.place}, in the pay of the ${c.house} family.`, 3); }
      if (c.kind === 'rescue') { const v = P(c.captive); if (v && v.captive) { const fam = v.captive.fam; v.captive = null; if (W.captives) W.captives = W.captives.filter(id => id !== v.id); const home = W.factions[v.faction]; if (home && home.places[0]) v.place = home.places[0]; if (fam) { const fh = familiesOf(home).find(x => x.house === fam); if (fh && fh.head) warmHouse(P(fh.head.id), -3); } else A.L(c.target, FN).griev += 2; warmHouse(v, 4); B.log.push(`${A.full(v)} walks free.`); deed(`${cname} freed ${A.full(v)} from ${c.target} at ${c.place}.`, 4); } }
      if (c.kind === 'enforce') { const d = (W.defiances || []).find(x => x.id === c.ruling); const lf = W.factions[c.target], cf = W.factions[c.employer];
        if (d && lf && cf) { d.open = false; if (c.town && W.places[c.place].holder === lf.name) { A.giveLand(lf, cf, c.place, 'enforced'); B.log.push(`${c.place} is ${cf.name}'s now, as the arbiter said.`); deed(`${cname} took ${c.place} from ${lf.name} for ${cf.name}, as an arbiter had ruled.`, 5); }
          else { const amt = Math.min(c.amount || 0, Math.max(0, lf.coin)); lf.coin -= amt; cf.coin += amt; B.log.push(`${cap1(lf.name)} handed over ${money(amt)} to ${cf.name}.`); deed(`${cname} made ${lf.name} pay what an arbiter had ruled they owed ${cf.name}.`, 4); }
          A.L(lf.name, FN).griev += 3; warmFaction(lf.name, -2); } }
      if (c.kind === 'rivalco') { const sw = guilds().find(x => x.name === c.guildRival); if (sw) { const k = Math.min(sw.members.length - 2, 2 + Math.floor(r() * 3)); sw.members.splice(0, Math.max(0, k)); gwarm(sw, -5); sw.rep[c.employer] = (sw.rep[c.employer] || 0) - 3; B.log.push(`${cap1(sw.name)} lose ${k} swords and their name with them.`); deed(`${cname} broke ${sw.name} at ${c.place}, hired by ${c.employer}.`, 4); G.milestones.rival = G.milestones.rival || when(); } }
      if (c.kind === 'warehouse') { const rv = guilds().find(x => x.name === c.rival); gwarm(rv, -4); if (rv && rv.members && rv.members.length > 3 && r() < .5) rv.members.pop(); B.log.push(`${cap1(c.rival)} will know whose work it was.`); deed(`${cname} broke ${c.rival}'s store at ${c.place} for ${c.guild}.`, 3); }
      if (c.kind === 'working') { deed(`${cname} stood guard while ${c.guild} opened a working near ${c.place}.`, 3); }
      if (c.kind === 'camp' && c.target) { A.L(c.target, FN).griev += 1; warmFaction(c.employer, 2); }
      if (c.kind === 'garrison') { A.L(c.foeFac, FN).griev += 1; deed(`${cname} beat raiders of ${c.foeFac} off the walls of ${c.place}.`, 3); }
      if (c.kind === 'delve') { const st = G.sites.find(x => x.id === c.site); if (st) { lootSite(st); deed(`${cname} went down into ${st.name} and came back up with what was there.`, 3); G.milestones.delve = G.milestones.delve || when(); } }
    }

    // ---- exploring: old works, caches, wanderers, and what people know
    const WORKNAME = { offering: 'the old offering-hollow', refuge: 'the old refuge', realmfort: 'the realm fort', royaltomb: 'the royal tomb', tidevault: 'the tide vault', earthfort: 'the earth-fort', gravehall: 'the grave hall', waystation: 'the waystation', archive: 'the archive', pens: 'the old pens', vault: 'the vault', tomb: 'the tomb', mine: 'the old mine', temple: 'the old temple' };
    function sitePos(w) { const t = W.places[w.town]; for (let k = 0; k < 12; k++) { const a = h01(w.id, 'a' + k) * Math.PI * 2, d = 4 + h01(w.id, 'd' + k) * 7; const q = { x: t.x + Math.cos(a) * d, y: t.y + Math.sin(a) * d }; if (isLand(q)) return q; } return { x: t.x, y: t.y }; }
    function siteFrom(w) { const nm = (w.name || WORKNAME[w.kind] || 'the old ' + w.kind) + ' near ' + w.town; const beasty = r() < .35; const E = Math.round(6 + r() * 18 + (w.crude ? 0 : 6)); const q = sitePos(w);
      return { id: 's' + G.nid++, work: w.id, town: w.town, x: q.x, y: q.y, name: nm, what: w.what || 'an old work, long left', who: beasty ? 'Something has made a den of it' : pick(['Robbers use it as a hideout', 'Squatters with blades hold it', 'Its old guardians are still at their posts', 'A cult meets there by night']), beasty, E }; }
    function lootSite(st, part) { if (!st) return; st.cleared = when(); const f = pf$(); const coin = Math.round(st.E * (40 + r() * 80) * G.battle.loot); f.coin += coin; G.battle.log.push(`You carried out ${money(coin)} in coin and goods.`);
      if (!part && r() < .4) { const w = (W.works || []).find(x => x.id === st.work); const fac = w && Object.values(W.factions).find(x => !x.gone && x.name !== FN && x.people === w.people);
        const item = { id: 't' + G.nid++, name: pick(['a carved stone of the first days', 'a bronze crown, green with age', 'a book in the old lamp-writing', 'a sealed reliquary', 'a sword with a name cut in it', 'a cup of black glass']) + ' from ' + st.name.replace(/ near .*/, ''), value: Math.round(200 + r() * 1300), fac: fac ? fac.name : null };
        G.trove.push(item); G.battle.log.push(`And something worth keeping: ${item.name}. (In your house's keeping.)`); }
      if (!part && G.gear.weapons === 0 && r() < .2) { G.gear.weapons = 1; G.battle.log.push('Among the rust, a store of good arms. The company is better armed (weapons 1).'); } }
    function rumour(field) {
      const here = G.pos; const opts = []; const near = p => p && isFinite(p.x) && du(p, here);
      // old works nearby (scouts) or anywhere on the island (tavern talk), nearest first
      const works = (W.works || []).filter(w => w.state !== 'inUse' && w.town && W.places[w.town] && near(W.places[w.town]) <= (field ? 18 : 90) && !G.sites.some(s => s.work === w.id))
        .sort((a, b) => near(W.places[a.town]) - near(W.places[b.town])).slice(0, 4);
      if (works.length) opts.push({ w: field ? 4 : 2.5, go: () => { const st = siteFrom(pick(works)); G.sites.push(st); if (G.at) delete G.boards[G.at]; feed(`${field ? 'Your scouts found' : 'A drinker told you of'} ${st.name}: ${st.what}. ${st.who}. (Marked on your map.)`, 'good'); } });
      const relics = (W.objects || []).filter(o => o.kind === 'relic' && o.hidden && !G.known['o' + o.id] && o.origin && o.holderFac && o.origin !== o.holderFac && W.factions[o.origin] && !W.factions[o.origin].gone && W.factions[o.holderFac] && !W.factions[o.holderFac].gone && o.place && W.places[o.place]);
      if (relics.length) opts.push({ w: field ? .5 : 2, go: () => { const o = pick(relics); G.known['o' + o.id] = 1; if (G.at) delete G.boards[G.at];         feed(`Word is that ${o.name} is kept hidden by ${o.holderFac} at ${o.place}. ${cap1(o.origin)} would give a great deal to have it back.`, 'good'); } });
      const beasts = W.beasts.filter(b => !b.dead && b.lair && W.places[b.lair] && !G.known['b' + b.id]);
      if (beasts.length) opts.push({ w: field ? .8 : 1.5, go: () => { const b = pick(beasts); G.known['b' + b.id] = 1; const d = near(W.places[b.lair]); feed(`Travellers speak of ${b.name || b.kind} laired near ${b.lair}${d > 30 ? ', far from here' : ', not far from here'}.`); } });
      if (!field) {
        // what people are talking about: the island's recent history, near here first
        const yr = W.year; const told = G.toldFacts || (G.toldFacts = {}); const fkey = f => [f.verb, f.actor || f.fac || '', f.target || f.tfac || '', f.y].join('|'); const isTold = f => told[f.id] || told[fkey(f)]; const markTold = f => { told[f.id] = 1; told[fkey(f)] = 1; };
        const recent = []; for (let i = W.facts.length - 1; i >= 0 && recent.length < 80; i--) { const f = W.facts[i]; if (f.y < yr - 12) break; if (isTold(f) || !f.place || !R(f)) continue; recent.push(f); }
        const local = recent.filter(f => f.vis !== 'hidden' && W.places[f.place] && near(W.places[f.place]) <= 30);
        const talk = local.length ? local : recent.filter(f => f.vis !== 'hidden');
        if (talk.length) opts.push({ w: 3, go: () => { const f = pick(talk); const t = R(f); markTold(f); feed(t ? `The talk in ${G.at}: ${t}` : 'Nothing but old songs and complaints about the harvest.', 'news'); } });
        const secrets = recent.filter(f => f.vis === 'hidden' && !/never (found|learned|knew)/i.test(R(f) || ''));
        if (secrets.length) opts.push({ w: 1.2, go: () => { const f = pick(secrets); const t = R(f); markTold(f); feed(t ? `A drinker leaned close and lowered his voice: ${t} Few know it.` : 'A drinker started a secret, then thought better of it.', 'good'); } });
        const fd = (G.feuds || []).filter(x => !told['feud' + x.fac + x.a]);
        if (fd.length) opts.push({ w: 1, go: () => { const x = pick(fd); told['feud' + x.fac + x.a] = 1; feed(`They say the ${x.a} and ${x.b} families of ${x.fac} are at each other's throats over ${x.why}. A quarrel like that can need swords.`, 'news'); } });
      }
      if (field) { opts.push({ w: 2, go: () => { const c = Math.round(80 + r() * 300 * (1 + .3 * G.gear.scouts)); pf$().coin += c; feed(`In a burned farmstead, a buried pot: ${money(c)}.`, 'good'); } });
        opts.push({ w: 1.5, go: () => { const pe = pick(Object.keys(A.PEOPLES)); const m = newMan(pe, 3 + (r() < .3 ? 1 : 0)); m.metT = G.T; m.vet = true; G.vets.push(m); feed(`In the hills you met ${m.name}, a ${PEOPLE_NAME[pe]} sword of some years, looking for a company. (They will wait a few months on any town's hiring list.)`, 'good'); } });
        opts.push({ w: G.gear.scouts ? .6 : 1.5, go: () => { const E = 3 + r() * 8 + power() * .2 * r(); startBattle({ kind: 'trouble', title: 'Ambushed in the hills', enemy: 'men', E, road: true, pay: 0, own: true }, 'hill bandits', 'ambush'); feed('Bandits fell on your scouting party.', 'bad'); } }); }
      opts.push({ w: field ? 1.5 : .5, go: () => feed(field ? 'Wet boots and sore feet; nothing worth the days.' : 'Nothing but old songs and complaints about the harvest.') });
      let x = r() * opts.reduce((a, o) => a + o.w, 0); for (const o of opts) { x -= o.w; if (x <= 0) return o.go(); } opts[opts.length - 1].go();
    }
    // a pop-up of what an action turned up, so the player need not go to the news
    function noticeFrom(n0, title) { const fresh = G.feed.slice(0, Math.min(G.feed.length, (G.feedSeq || 0) - n0)).reverse().map(f => ({ text: f.text, kind: f.kind })); if (!fresh.length) return; G.noticeN = (G.noticeN || 0) + 1; G.notice = { id: G.noticeN, title, lines: fresh }; }
    function explore() { const n0 = G.feedSeq || 0; exploreInner(); noticeFrom(n0, 'Five days of scouting'); }
    function exploreInner() { feed(`The company ranged through ${terrainName(G.pos)}${G.at ? ' around ' + G.at : ''} for five days.`); advance(5); if (G.over) return; rumour(true); if (G.state !== 'camp') return; if (G.gear.scouts >= 2 && r() < .4) rumour(true); }
    function troveDo(id, how) { const it = G.trove.find(t => t.id === id); if (!it) return; G.trove = G.trove.filter(t => t !== it);
      if (how === 'sell') { const v = G.at ? it.value : Math.round(it.value * .6); pf$().coin += v; feed(`Sold ${it.name} for ${money(v)}${G.at ? '' : ' to a passing pedlar'}.`); return; }
      const fc = it.fac && W.factions[it.fac]; if (fc && !fc.gone) { A.L(it.fac, FN).trust += 2; warmFaction(it.fac, 2); fame(6); feed(`You sent ${it.name} to ${it.fac}, whose forebears made it. They will remember.`, 'good'); deed(`${cname} gave ${it.name} to ${it.fac}.`, 4); }
      else { pf$().coin += it.value; feed(`No one is left to give it to; you sold ${it.name}.`); } }

    // ---- spending
    function dropGear(k) { const g = GEAR[k]; if (!g || g.kit || !G.gear[k]) return; const back = k === 'pack' ? Math.round(g.buy[G.gear[k] - 1] * .4) : 0; G.gear[k]--; pf$().coin += back; feed(`Let go: ${g.what[G.gear[k]]}${back ? ` (sold for ${money(back)})` : ''}.`, 'company'); }
    function buyGear(k) { const g = GEAR[k]; if (!g) return; const lv = G.gear[k]; if (lv >= 3) return; const cost = gearCost(k); if (pf$().coin < cost) return; pf$().coin -= cost; G.gear[k]++;
      feed(`Bought: ${g.what[lv]} (${g.name.toLowerCase()} ${lv + 1}) for ${money(cost)}${g.day && g.day[lv] ? `; ${money(g.day[lv])} a day to keep` : ''}.`, 'company'); }
    function service(k) { const f = pf$(); const n = G.men.length; if (!G.at || (G.used[k] != null && G.T - G.used[k] < 7)) return;
      if (k === 'feast') { const c = 3 * n + 5; if (!n || f.coin < c) return; f.coin -= c; G.morale = clamp(G.morale + 12, 0, 100); feed(`You stood the company a feast in ${G.at} (${money(c)}). Spirits rose.`); }
      else if (k === 'healer') { const w = G.men.filter(m => m.wound); const c = 25 * w.length; if (!w.length || f.coin < c) return; f.coin -= c; for (const m of w) m.wound = Math.max(0, m.wound - 1); feed(`Healers of ${G.at} saw to ${w.length} wounded (${money(c)}).`); }
      else if (k === 'rumours') { const c = 6; if (f.coin < c) return; f.coin -= c; const n0 = G.feedSeq || 0; feed(`You bought drinks in ${G.at} and listened (${money(c)}).`); rumour(false); noticeFrom(n0, `Drinks in ${G.at}`); }
      else return;
      G.used[k] = G.T; }
    function drill() { const f = pf$(); const c = 17 * 30 + 2 * G.men.length * 30; if (!G.at || f.coin < c || !G.men.length) return; f.coin -= c;
      const yard = (W.landmarks || []).some(l => l.place === G.at && ['arena', 'college'].includes(l.kind) && l.state !== 'ruined') || !!((G.builds[G.at] || {}).barracks && f.places.includes(G.at));
      feed(`The company spent a month drilling in ${G.at}${yard ? ', with a good yard and masters to hand' : ''} (${money(c)} for the arms-master and practice kit).`);
      advance(30); for (const m of G.men) { m.xp += yard ? 2 : 1; if (m.xp >= m.lvl * 3 && m.lvl < 5) { m.xp = 0; m.lvl++; feed(`${m.name} came out of the drilling a better soldier (level ${m.lvl}).`); } } }
    function gift(fn, size) { const f = pf$(), t = W.factions[fn]; if (!t || t.gone || fn === FN) return; const c = size === 'big' ? 5000 : 1000; if (f.coin < c) return;
      const past = (G.gifts[fn] && G.gifts[fn].t ? G.gifts[fn].t : []).filter(t => G.T - t < 364); const n = past.length; const gain = (size === 'big' ? 1.2 : .4) / (1 + n);
      f.coin -= c; t.coin += c; A.L(fn, FN).trust += gain; warm(P(t.leader), gain * 2); A.L(fn, FN).griev = Math.max(0, (A.L(fn, FN).griev || 0) - gain); G.gifts[fn] = { t: [...past, G.T] };
      feed(`You sent ${fn} a gift of ${money(c)}.${n ? ' They have had gifts from you within the year; it counts for less.' : ''}`); }
    function build(k) { const f = pf$(); const pn = G.at; const h = HOLD[k]; if (!h || !pn || !f.places.includes(pn)) return; const b = G.builds[pn] = G.builds[pn] || {};
      if (k === 'walls') b.walls = Math.min(h.max, W.places[pn].walls || 0); if ((b[k] || 0) >= h.max) return;
      const cost = holdCost(k, pn, b[k] || 0); if (f.coin < cost) return; f.coin -= cost; b[k] = (b[k] || 0) + 1; if (k === 'walls') W.places[pn].walls = b[k];
      const what = k === 'walls' ? (b[k] > 1 ? 'stronger walls' : 'walls') : 'a ' + h.name.toLowerCase();
      feed(`You built ${what} at ${pn} (${money(cost)}).`, 'good'); deed(`${A.full(capP())} of ${cname} built ${what} at ${pn}.`, 3); }
    function garrison(c) { // thirty days on the walls; maybe an attack
      G.job = c; const atk = r() < c.attack ? 3 + Math.floor(r() * 25) : null;
      G.state = 'march'; if (atk) { advance(atk); G.state = G.over ? 'over' : 'camp'; if (G.over) return; feed(`Raiders of ${c.foeFac} come against ${c.place} while you hold the walls.`, 'bad'); c.restDays = 30 - atk; startBattle(c, foeName(c), 'walls'); return; }
      advance(30); G.state = G.over ? 'over' : 'camp'; if (G.over) return; const pay = payOutQuiet(c); feed(`${c.title}: a quiet month. Paid ${money(pay)}.`, 'good'); G.job = null;
    }

    // ---- realms: swear to one that stands, or raise one that fell
    const realms = () => (W.realms || []);
    const standing = () => realms().filter(r => !r.ended && W.factions[r.overlord] && !W.factions[r.overlord].gone);
    const fallen = () => realms().filter(r => r.ended && !r.restored);
    function realmState() { return { standing: standing().map(r => ({ name: r.name, title: r.title, overlord: r.overlord, capital: r.capital })), fallen: fallen().map(r => ({ name: r.name, title: r.title, ended: r.ended, capital: r.capital })),
      sworn: G.realm || null, rank: G.realmRank || null, ours: G.ownRealm ? { ...G.ownRealm, vassals: G.ownRealm.vassals.filter(v => W.factions[v] && !W.factions[v].gone) } : null,
      canRaise: !G.ownRealm && pf$().places.length > 0 && G.renown >= 400 && fallen().length > 0 && backers().length >= 3 && pf$().coin >= RAISE_COST, raiseCost: RAISE_COST, backers: backers() }; }
    const RAISE_COST = 20000;
    function backers() { return Object.values(W.factions).filter(x => !x.gone && !x.player && x.places.length && opinion(P(x.leader)) >= 8 && A.L(x.name, FN).trust >= 2).map(x => x.name); }
    function swear(name) { const r = standing().find(x => x.name === name); if (!r || G.realm || G.ownRealm) return; G.realm = r.name; G.realmWins = 0; G.realmRank = 'sworn sword'; A.L(r.overlord, FN).trust += 1; warm(P(W.factions[r.overlord].leader), 2); feed(`You swore ${cname} to ${r.name}. Its ${r.title} has your swords when called, and the realm's wars pay better.`, 'good'); deed(`${cname} swore to ${r.name}.`, 4); }
    function raise(name) { const r = fallen().find(x => x.name === name); const bk = backers(); if (!r || G.ownRealm || !pf$().places.length || G.renown < 400 || bk.length < 3 || pf$().coin < RAISE_COST) return;
      pf$().coin -= RAISE_COST; r.restored = W.year; if (pf$().liege) { feed(`Raising a realm, you owe no liege now: ${pf$().liege} will not forget it.`, 'company'); A.L(pf$().liege, FN).griev += 3; pf$().liege = null; G.host = null; } r.restoredBy = FN; G.ownRealm = { name: r.name, title: r.title, since: W.year, vassals: bk.slice(0, 3) }; G.realm = null; fame(25);
      for (const v of G.ownRealm.vassals) warm(P(W.factions[v].leader), 1);
      feed(`${A.full(capP())} raised ${r.name} again, and took the title of ${r.title}. ${G.ownRealm.vassals.join(', ')} swore to the restored realm.`, 'good'); deed(`${A.full(capP())} of ${cname} raised ${r.name} again, as ${r.title}; ${G.ownRealm.vassals.join(', ')} swore to it.`, 6); G.milestones.realm = G.milestones.realm || when(); }
    function realmSeason() {
      if (G.realm) { const r = standing().find(x => x.name === G.realm); if (!r) { feed(`${G.realm} is no more; your oath to it ends with it.`, 'company'); G.realm = null; G.realmRank = null; return; }
        if (G.realmRank === 'sworn sword' && (G.realmWins || 0) >= 3 && G.renown >= 80 && !G.letters.some(L => L.kind === 'marshal')) letter({ kind: 'marshal', who: W.factions[r.overlord].leader, title: `The ${r.title} of ${r.name} writes`, text: `Your company has won three fields for ${r.name}. The ${r.title} offers you the title of Marshal of the realm: first call on its wars and a better share of their pay, and the realm's enemies will name you among its lords.`, choices: [{ label: 'Accept the marshal\'s staff', marshal: r.name }, { label: 'Decline; stay a sworn sword', no: true }] }); }
      if (G.ownRealm) { const kept = []; for (const v of G.ownRealm.vassals) { const vf = W.factions[v]; if (!vf || vf.gone) continue; const lp = P(vf.leader);
          if (opinion(lp) < 2) { feed(`${cap1(v)} renounced their oath to ${G.ownRealm.name}.`, 'bad'); deed(`${cap1(v)} renounced their oath to ${G.ownRealm.name}.`, 4); continue; }
          const t = Math.round(A.taxYear(vf) / 4 * .04); const paid = Math.min(t, Math.max(0, vf.coin)); vf.coin -= paid; pf$().coin += paid; warm(lp, -.3); kept.push(v); }
        G.ownRealm.vassals = kept; if (kept.length) feed(`Tribute came in to ${G.ownRealm.name} from ${kept.length} sworn house${kept.length > 1 ? 's' : ''}.`, 'company');
        const join = backers().filter(n => !kept.includes(n))[0]; if (join && r() < .1) { kept.push(join); feed(`${cap1(join)} swore to ${G.ownRealm.name}.`, 'good'); } }
    }

    // ==== ENCOUNTERS: work in several steps, built from what the world remembers ====
    // A delve, a hunt, a manhunt, a raid, a rescue or a heist is a chain of stages. The spine depends on the kind;
    // more stages come from the place's own history (every layer of a ruin, a beast's toll, an outlaw's deeds);
    // complications come only from things already true in the world. Checks that aren't fighting use the leader's
    // skills; fights use the whole company. Bands run the same chains by their captain's strategy.
    const SKILLS = ['scouting', 'cunning', 'lore', 'command', 'nerve', 'speech', 'fieldcraft', 'stewardship'];
    const SKN = { scouting: 'Scouting', cunning: 'Cunning', lore: 'Lore', command: 'Command', nerve: 'Nerve', speech: 'Speech', fieldcraft: 'Fieldcraft', stewardship: 'Stewardship' };
    const TRAIT_SKILL = { scout: 'scouting', knife: 'cunning', mage: 'lore', oath: 'command', medic: 'fieldcraft', steady: 'nerve', archer: 'scouting', brute: 'nerve' };
    const STRATS = { risky: 'Risky: the quick way and the big prize, whatever it costs', balanced: 'Balanced: weigh the odds at each step', careful: 'Careful: the safest way through, even for less' };
    const SXP = id => (G.skillXp = G.skillXp || {})[id] = G.skillXp[id] || {};
    function personSkills(p) { // from the sim's person: values, temper, deeds, guild, role, age
      if (!p) return Object.fromEntries(SKILLS.map(k => [k, 1]));
      const v = p.vals || {}, rb = p.renownBy || {}, age = A.age(p), adult = A.PEOPLES[p.people] ? A.PEOPLES[p.people].adult : 16;
      const yrs = clamp((age - adult) / 20, 0, 1.2); const gk = p.guild && (W.guilds || []).find(g => g.name === p.guild); const gkind = gk ? gk.kind : null;
      const s = {
        scouting: 1 + yrs * .6 + (v.outsiders || 1) * .6 + (p.people === 'Horaro' ? .4 : 0) + (rb.war || 0) * .05,
        cunning: 1 + (2 - (v.honour || 1)) * 1.1 + (2 - (v.fair || 1)) * .5 + (gkind === 'crime' ? 1.2 : 0) - 1,
        lore: .6 + (v.piety || 1) * .5 + ((p.faiths && p.faiths[0] && p.faiths[0].dev) || .5) * .6 + (gkind === 'magic' ? 1.6 : 0) + (p.people === 'Tadoro' ? .8 : 0) + ((p.livedKeys || []).some(k => /study|lore|record/i.test(k)) ? .6 : 0) + yrs * .4,
        command: .6 + (v.order || 1) * .6 + (rb.war || 0) * .25 + Math.min(1, (p.retainers || 0) / 15) + (p.role === 'head' ? .5 : 0) + yrs * .4,
        nerve: .8 + (p.defiance || 1) * 1.1 + (p.temper === 'hard' ? .4 : 0) + (rb.war || 0) * .12 + (gkind === 'swords' ? .6 : 0),
        speech: .4 + (p.charisma || 1) * 1.6 + (p.temper === 'warm' ? .3 : 0) + (v.fair || 1) * .2,
        fieldcraft: 1 + yrs * .8 + (p.people === 'Roduro' ? .5 : 0) + ((p.livedKeys || []).some(k => /farm|build|craft|tend/i.test(k)) ? .5 : 0),
        stewardship: .4 + (v.order || 1) * .6 + (v.fair || 1) * .4 + (v.kin || 1) * .2 + Math.min(1, (p.estate || 0) / 80) + (p.built || []).length * .3 + yrs * .5,
      };
      for (const k of SKILLS) s[k] = clamp(+s[k].toFixed(1), 0, 5); return s; }
    function manSkills(m) { const s = Object.fromEntries(SKILLS.map(k => [k, 1 + (m.lvl - 1) * .35])); s.command += (m.lvl - 1) * .2; s.nerve += (m.lvl - 1) * .2;
      if (TRAIT_SKILL[m.trait]) s[TRAIT_SKILL[m.trait]] += 1.6; if (m.trait === 'oath') s.nerve += .8; s.stewardship = .6 + (m.lvl - 1) * .15;
      for (const k of SKILLS) s[k] = clamp(+s[k].toFixed(1), 0, 5); return s; }
    function skillsOf(who) { if (!who) return personSkills(null); const base = who.vals ? personSkills(who) : manSkills(who); const xp = SXP(who.id);
      const out = {}; for (const k of SKILLS) out[k] = clamp(+(base[k] + Math.min(1.5, (xp[k] || 0) / 8)).toFixed(1), 0, 5); return out; }
    function useSkill(who, k, ok) { if (!who) return; if (G.enc && G.enc.xp && G.enc.leader === who.id) { G.enc.xp.push([k, ok ? 1 : .5]); return; } const xp = SXP(who.id); xp[k] = (xp[k] || 0) + (ok ? 1 : .5); }
    function encXp(e) { const L = P(e.leader) || encLeader(); if (!L || !e.xp) return; const xp = SXP(L.id); for (const [k, n] of e.xp) xp[k] = (xp[k] || 0) + n; e.xp = []; }
    const helpFrom = (men, k) => men.some(m => m.wound < 2 && TRAIT_SKILL[m.trait] === k) ? .6 : 0; // a sword in the party who knows the trade
    const odds = (skill, diff) => clamp(.56 + .15 * (skill - diff), .1, .94);

    const factsBy = pred => { const out = []; for (let i = W.facts.length - 1; i >= 0 && out.length < 6; i--) { const f = W.facts[i]; if (pred(f)) { const t = R(f); if (t) out.push({ y: f.y, t }); } } return out.reverse(); };
    const yrsAgo = y => { const n = W.year - y; return n <= 1 ? 'last year' : n < 12 ? `${n} years ago` : n < 60 ? `in ${y}, ${n} years back` : `in ${y}, long before anyone now living`; };
    const lc = s => s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
    const stage = (t, text, opts) => ({ t, text, opts });
    // an option: k, label, skill+diff (a check), or fight {mult, ctx, foe}; ok/bad texts; win/fail effects
    const chk = (k, label, skill, diff, ok, bad, win = {}, fail = {}) => ({ k, label, skill, diff, ok, bad, win, fail });
    const fgt = (k, label, mult, ctx, foe, ok, win = {}) => ({ k, label, fight: { mult, ctx, foe }, ok, win });

    // ---- builders: one per kind; each reads the world's record for its target
    function buildDelve(c) { const st = G.sites.find(x => x.id === c.site); const w = st && (W.works || []).find(x => x.id === st.work); if (!st || !w) return null;
      const L = w.layers || []; const nm = st.name.replace(/ near .*/, ''); const lore = [`${cap1(w.what)}. ${w.builder ? cap1(w.builder) : 'Its makers'} made it ${yrsAgo(w.y)}${w.why ? ', ' + lc(w.why) : ''}.`];
      for (const l of L.slice(1)) lore.push(`${cap1(l.t)}${l.y ? ` (${l.y})` : ''}.`);
      const S = [];
      const sealed = L.some(l => /sealed/.test(l.t)); const robbed = L.filter(l => /broke into|carried off|robbed/.test(l.t)); const lairs = L.filter(l => /lair/.test(l.t)); const big = ['fortress', 'realmfort', 'royaltomb', 'sanctum', 'tidevault', 'records', 'vault'].includes(w.kind);
      S.push(stage('The approach', `${cap1(nm)} lies above ${w.town}. ${w.crude ? 'It is old work, rough and close, dug by hands that had no masons.' : 'The stonework is good, better than anything built now.'} ${st.who}.`, [
        chk('scout', 'Circle it first and watch who comes and goes', 'scouting', 2, 'You watch for a day and learn their comings and goings.', 'You see nothing useful, and lose a day in the gorse.', { edge: 1, days: 1 }, { days: 1 }),
        chk('ask', `Ask the old folk of ${w.town} what they know of it`, 'speech', 1.5, `An old woman in ${w.town} remembers her grandmother's tale of it, and where the way in was.`, `${cap1(w.town)} folk will not talk of the place to strangers.`, { edge: 1, lore: `The old folk of ${w.town} still tell of it.` }, {}),
        chk('straight', 'Go straight in while the light is good', 'nerve', 1, 'You go in hard and fast.', 'You go in fast and loud; whatever is inside knows you are coming.', {}, { alert: 1 })]));
      if (sealed) { const sl = L.find(l => /sealed/.test(l.t));
        S.push(stage('The sealed way', `${cap1(sl.t)}${sl.y ? ' in ' + sl.y : ''}. The seal is still there: fitted stone, and marks cut into it.`, [
          chk('read', 'Read the marks cut in the seal', 'lore', 2.5, 'The marks are a warning and a key: they say which stone to lift.', 'The marks mean nothing to anyone here.', { edge: 1, lore: `The seal's marks were a warning as much as a lock.` }, { days: 1 }),
          chk('break', 'Break the seal with bars and mauls', 'fieldcraft', 2, 'The seal gives way in an afternoon.', 'The seal gives, but the roof behind it comes down on two of your men.', { days: 1 }, { wound: 2, alert: 1, days: 1 }),
          chk('around', 'Look for another way in', 'scouting', 3, 'A fox-hole in the bank opens into the old drain. You are in without a sound.', 'Two days of hunting for another way, and none.', { edge: 1 }, { days: 2 })])); }
      if (robbed.length) { const rb = robbed[robbed.length - 1];
        S.push(stage("Robbers' leavings", `Someone has been here before you: ${lc(rb.t)}${rb.y ? ' in ' + rb.y : ''}. Their tunnel is still open, and their spoil-heap.`, [
          chk('follow', "Follow the robbers' tunnel", 'scouting', 1.5, 'The tunnel takes you past the outer rooms. What the robbers missed lies deeper.', 'The tunnel is half fallen in. You dig.', { edge: 1, loot: -.1 }, { days: 1, wound: 1 }),
          chk('search', 'Search the spoil-heap and the rooms they stripped', 'fieldcraft', 2, 'Robbers are careless: a ring in the dirt, coins in a crack.', 'Nothing left but broken pots.', { coin: 60 + Math.round(r() * 200) }, { days: 1 })])); }
      for (const lr of lairs.slice(-1)) {
        S.push(stage('Old camp', `${cap1(lr.t)}${lr.y ? ' in ' + lr.y : ''}. Their fire-rings are still in the first hall, and their mark scratched on the wall.`, [
          chk('sneak', 'Slip past whatever still keeps the camp', 'cunning', 2.5, 'You get past the camp unseen.', 'A sentry shouts.', { edge: 1 }, { alert: 1 }),
          fgt('clear', 'Clear the camp out', .5, 'delve', 'what keeps the camp', 'The camp is cleared.', { loot: .15 })])); }
      if (big || L.length >= 4) {
        S.push(stage('The deep rooms', w.kind === 'royaltomb' || w.kind === 'gravehall' ? 'Niche after niche of the old dead, each with its name cut above it. The air is cold and very still.' : w.kind === 'tidevault' ? 'Water stands in the lower passages; the sea comes in twice a day and fills them to the roof.' : w.kind === 'records' ? 'Shelves of clay and bark, crumbling, in the old lamp-writing.' : 'Rooms beyond rooms, some fallen in, some untouched since they were left.', [
          chk('ward', w.kind === 'tidevault' ? 'Time the tide and go down between waters' : 'Go carefully, room by room, reading what is written', w.kind === 'tidevault' ? 'fieldcraft' : 'lore', 2.5, w.kind === 'records' ? 'You carry out what can still be read; someone will pay for it.' : 'You find the way through without disturbing what sleeps there.', w.kind === 'tidevault' ? 'The water comes back early. Men are dragged out half drowned.' : 'You disturb something you should not have.', { loot: .25, lore: w.kind === 'records' ? `The records in ${nm} still hold the names of the first houses.` : null }, { wound: w.kind === 'tidevault' ? 2 : 1, alert: 1 }),
          chk('push', 'Push on fast, take what is near and keep moving', 'nerve', 2, 'You move quickly and get through.', 'Men balk in the dark; it takes time and shouting.', { days: 0 }, { days: 1, morale: -4 })])); }
      if (W.season === 4) S.push(stage('Winter', 'Snow drifts into the mouth of the place and the cold gets into everything.', [
        chk('camp', 'Make a proper camp and fires before going deeper', 'fieldcraft', 1.5, 'Warm and dry, the men go on in good heart.', 'Wet wood, a smoky fire, a miserable night.', { morale: 4, days: 1 }, { morale: -6, days: 1 })]));
      const menace = (W.menaces || []).find(m => !m.end && m.lair === w.id && P(m.id)); const rival = guilds().find(x => x.kind === 'swords' && x.halls.includes(w.town) && (x.members || []).length > 3);
      if (rival && r() < .35) S.push(stage('Another company', `Men of ${rival.name} are already inside, after the same thing.`, [
        chk('talk', 'Talk terms: split what is found', 'speech', 2.5, `${cap1(rival.name)} agree to split it and leave you the deep rooms.`, 'They want it all. Swords come out.', { loot: -.3 }, { fightNext: .5 }),
        fgt('drive', 'Drive them out', .6, 'field', rival.name, `${cap1(rival.name)} are driven off.`, { griev: rival.name })]));
      const foe = menace ? `${A.full(P(menace.id)) || 'the outlaw'}'s band` : st.beasty ? 'what dens there' : 'those holding it';
      S.push(stage('The heart of it', menace ? `${A.full(P(menace.id))} keeps a band here: this is their lair.` : st.beasty ? 'Something lives in the deepest room. Bones around the door, gnawed.' : `${st.who.replace(/ hold it| use it as a hideout| meet there by night| are still at their posts/, '')} are waiting in the last hall.`, [
        fgt('fight', 'Fight for it', menace ? 1.3 : 1, 'delve', foe, 'The place is yours.', {}),
        ...(st.beasty ? [] : [chk('quiet', 'Take what you came for while they sleep', 'cunning', 3, 'You are in and out with the best of it before anyone wakes.', 'A pot falls. Every one of them is awake.', { quietWin: true, loot: -.2 }, { alert: 1, fightNext: 1 })])]));
      return { kind: 'delve', title: `Delve into ${st.name}`, lore, stages: S, place: w.town, prize: 'what is down there' }; }

    function buildHunt(c) { const b = W.beasts.find(x => x.id === c.beast); if (!b) return null; const nm = b.name || b.kind; const def = b.def || {};
      const tales = factsBy(f => f.beastId === b.id); const lore = [`${cap1(def.text || nm)}.`, `It has been known around ${b.lair} since ${b.knownY || b.born}${b.toll ? `, and has taken about ${b.toll} lives` : ''}.`, ...tales.slice(-3).map(x => `${x.t}`)];
      const S = []; const great = b.tier !== 'lesser'; const hab = (def.hab || [])[0] || 'wild';
      S.push(stage('Picking up the trail', `The farms around ${b.lair} show where it has been: broken fences, a byre door torn off.`, [
        chk('track', 'Track it from the last kill', 'scouting', great ? 2.5 : 2, 'You find its path and how it goes.', 'The trail runs out on stony ground. Days lost casting about.', { edge: 1 }, { days: 2 }),
        chk('herders', 'Ask the herders where it drinks and where it sleeps', 'speech', 1.5, 'A herd-boy knows its water and its hour.', 'They are too frightened to say much.', { edge: 1 }, { days: 1 })]));
      if (tales.length || b.named) S.push(stage('What it is', `Everyone has a story of it. Most are wrong.`, [
        chk('lore', 'Sift the stories for what is true: what it fears, where it is weak', 'lore', great ? 3 : 2, `You learn what it is: where its hide is thin, what makes it turn.`, 'The stories contradict each other. You go in knowing little.', { edge: 1, lore: `How to fight ${nm}: what the company learned at ${b.lair}.` }, {})]));
      S.push(stage('The lair', `Its lair is in the ${hab} above ${b.lair}.`, [
        chk('trap', 'Dig a pit and bait it, and wait', 'fieldcraft', 2.5, 'It comes to the bait at dusk and the pit holds it long enough.', 'It smells the men and circles. It knows you now.', { edge: 2, days: 2 }, { alert: 1, days: 2 }),
        chk('wait', 'Lie up downwind and let it come to you', 'nerve', 2, 'The men hold still and silent as it comes.', 'Someone breaks and runs. It sees you.', { edge: 1 }, { alert: 1, morale: -4 })]));
      if (great) S.push(stage('Its brood', 'It is not alone. Smaller ones, its get, are about the lair.', [
        fgt('brood', 'Kill the brood first', .45, 'beast', 'its brood', 'The brood is dead.', {}),
        chk('slip', 'Leave them be and go for the beast', 'cunning', 3, 'You pass them by.', 'They scream, and it comes to them.', { edge: 0 }, { alert: 1 })]));
      S.push(stage('The kill', `${cap1(nm)} comes out of the ${hab}.`, [fgt('kill', 'Fight it', 1, 'beast', nm, `${cap1(nm)} is dead.`, {})]));
      return { kind: 'hunt', title: c.title, lore, stages: S, place: b.lair, prize: 'its head' }; }

    function buildManhunt(c) { const pid = c.menace || c.target; const p = P(pid); if (!p) return null; const m = (W.menaces || []).find(x => x.id === pid);
      const deeds = factsBy(f => f.actor === p.id && (f.size || 0) >= 2); const lore = [`${A.full(p)}, ${A.age(p)} years old, of ${p.faction || 'no house now'}.`, ...(m ? [`${m.origin === 'exiled' ? 'Driven out' : m.origin === 'tax' ? 'Made hard by a tax-gatherer’s work' : 'Gone outlaw'} ${yrsAgo(m.y)}; ${m.wins || 0} times they have got away with it.`] : []), ...deeds.slice(-3).map(x => x.t)];
      const S = []; const home = (m && m.home) || p.place;
      S.push(stage('Picking up the trail', `${A.full(p)} was last seen around ${home}.`, [
        chk('ask', 'Ask in the taverns and the market', 'speech', 2, 'A carter saw them two days ago and says which way.', 'Nobody saw anything. Nobody ever does.', { edge: 1 }, { days: 2 }),
        chk('buy', `Pay an informer (${money(150)})`, 'cunning', 1.5, 'The informer earns his coin.', 'The informer takes the coin and warns them.', { edge: 1, coin: -150 }, { coin: -150, alert: 1 }),
        chk('track', 'Find their camp from the signs on the roads', 'scouting', 2.5, 'Cold fires and a trodden path lead to them.', 'The signs lead nowhere.', { edge: 1 }, { days: 2 })]));
      if (p.retainers > 6 || (m && m.tier >= 2)) S.push(stage('Their followers', `${A.full(p)} does not travel alone: ${p.retainers || 'a dozen'} followers, some of them sworn.`, [
        chk('split', 'Buy off or frighten off the weaker ones', 'speech', 2.5, 'Half of them slip away in the night, paid or scared.', 'They stay loyal, and now they know you are coming.', { thin: .3 }, { alert: 1 }),
        chk('cut', 'Cut off their water and supplies first', 'fieldcraft', 2, 'Hungry men fight badly.', 'They had stores laid by.', { thin: .2, days: 1 }, { days: 1 })]));
      S.push(stage('Cornering them', 'You have them in a fold of the hills with one way out.', [
        chk('ambush', 'Wait for them at the way out', 'cunning', 2, 'They walk into it.', 'They smell it and come out fighting.', { edge: 1 }, { alert: 1 }),
        chk('rush', 'Go in at once, before they can scatter', 'command', 2, 'Your line closes before they can run.', 'Some slip through.', { edge: 1 }, { thin: -.1 })]));
      S.push(stage('The taking', `${A.full(p)} stands with what is left of their band.`, [fgt('take', 'Take them', 1, 'field', `${A.full(p)}'s band`, `${A.full(p)} is taken.`, {}),
        chk('yield', 'Call on them to yield, alive', 'nerve', 3, `${A.full(p)} throws down their blade.`, 'They laugh, and come on.', { quietWin: true, yieldWin: true }, { fightNext: 1 })]));
      return { kind: 'manhunt', title: c.title, lore, stages: S, place: home, prize: A.full(p) }; }

    function buildRaid(c) { const tf = W.factions[c.target]; const pl = W.places[c.place]; if (!tf || !pl) return null;
      const lms = (W.landmarks || []).filter(l => l.place === c.place && l.state !== 'ruined'); const laws = (W.changes || []).filter(x => x.fac === tf.name).slice(-1);
      const lore = [`${c.place}: about ${pl.size.toLocaleString('en-US')} souls${pl.walls ? ', walled' : ''}, held by ${tf.name}${(pl.held || []).length ? `, who took it from ${pl.held[pl.held.length - 1].fac} in ${pl.held[pl.held.length - 1].until}` : ''}.`, ...lms.filter(l => l.text).slice(0, 2).map(l => `${cap1(l.name)}: ${l.text}.`), ...laws.map(x => `Their law there: ${x.what.replace(/^law: /, '')}.`)];
      const S = [];
      S.push(stage('Scouting the fields', `${cap1(c.place)}'s outlying farms, granaries and herds.`, [
        chk('scout', 'Watch the watch: when the riders go out, where the herds graze', 'scouting', 2, 'You know where the herds are and when the riders change.', 'A herd-boy sees you and runs for the town.', { edge: 1 }, { alert: 1 }),
        chk('spy', 'Send a man in as a pedlar', 'cunning', 2, 'Your pedlar comes back with the lie of the place.', 'Your pedlar does not come back.', { edge: 1 }, { wound: 1, alert: 1 })]));
      const fd = (G.feuds || []).find(x => x.fac === tf.name);
      if (fd) S.push(stage('A house divided', `The ${fd.a} and ${fd.b} families of ${tf.name} are at odds over ${fd.why}.`, [
        chk('use', `Let the ${fd.b} family know their rivals' herds are undefended`, 'speech', 2.5, `The ${fd.b} family look the other way while you work.`, 'They tell the town instead.', { thin: .3 }, { alert: 1 })]));
      S.push(stage('What to take', 'There is more than you can carry away.', [
        chk('herds', 'Drive off the herds', 'fieldcraft', 2, 'You drive the herds off into the hills.', 'The beasts scatter everywhere.', { loot: .2 }, { loot: -.2, days: 1 }),
        chk('granary', 'Burn the granary and take the seed-corn', 'command', 2, 'The granary burns; the seed-corn is yours.', 'The townsfolk turn out to save it.', { loot: .1, griev: tf.name }, { fightNext: .6 })]));
      S.push(stage('The strike', `The ${pl.walls ? 'gate guard' : 'farm levies'} of ${c.place} turn out.`, [fgt('strike', 'Hit them before they form up', 1, 'raid', `the guards of ${c.place}`, 'The guard is broken.', {})]));
      S.push(stage('Getting away', 'Laden, the company is slow, and riders will come.', [
        chk('cover', 'Leave a rearguard and cover the tracks', 'fieldcraft', 2, 'The riders lose you in the night.', 'Riders catch the rearguard.', {}, { wound: 2 }),
        chk('ford', 'Take the old ford nobody uses', 'scouting', 2.5, 'You are over the river before they know which way you went.', 'The ford is in spate. You lose some of the spoil.', {}, { loot: -.25 })]));
      return { kind: 'raid', title: c.title, lore, stages: S, place: c.place, prize: 'the spoil' }; }

    function buildRescue(c) { const v = P(c.captive); if (!v || !v.captive) return null; const holder = W.factions[c.target];
      const lore = [`${A.full(v)}, ${A.age(v)}, of ${v.faction}${v.house ? ', the ' + v.house + ' family' : ''}.`, v.captive.fam ? `Seized by the ${v.captive.fam} family in their quarrel with the ${v.house}.` : `Held by ${c.target}${v.captive.y ? ' since ' + v.captive.y : ''}.`, ...placeLore(c.place), ...factsBy(f => f.target === v.id).slice(-2).map(x => x.t)];
      const S = [];
      S.push(stage('Where they keep them', `${cap1(c.target)} hold ${A.full(v)} somewhere in ${c.place}.`, [
        chk('ask', 'Find a servant who will talk', 'speech', 2, 'A kitchen girl knows the room, and the hour the guard eats.', 'The servant goes straight to the steward.', { edge: 1 }, { alert: 1 }),
        chk('watch', 'Watch the house and count the guards', 'scouting', 2, 'You know the guard and where the prisoner sleeps.', 'You learn little, and lose two nights.', { edge: 1 }, { days: 2 })]));
      S.push(stage('Getting in', holder && W.places[c.place] && W.places[c.place].walls ? 'Walls, a gate, a yard, then the house.' : 'A yard and a house with barred windows.', [
        chk('sneak', 'Over the back wall at the dead of night', 'cunning', 2.5, 'You are inside without a sound.', 'A dog. Then shouting.', { quiet: 1 }, { alert: 1 }),
        chk('bluff', 'Walk in by the front as hired guards of the house', 'speech', 3, 'The gate-man waves you through.', 'The gate-man knows every guard by name.', { quiet: 1 }, { alert: 1, fightNext: .6 })]));
      S.push(stage('The cell', `${A.full(v)} is behind a locked door, with one guard asleep in the passage.`, [
        chk('lock', 'Work the lock', 'fieldcraft', 2, 'The lock gives.', 'The lock will not give; you break the door, loudly.', { quietWin: true }, { alert: 1, fightNext: 1 }),
        fgt('force', 'Take the guard and the keys by force', .5, 'relic', 'the gaolers', 'The guard is down and the door open.', { quietWin: true })]));
      return { kind: 'rescue', title: c.title, lore, stages: S, place: c.place, prize: A.full(v) }; }

    function buildHeist(c) { const o = c.relic != null ? (W.objects || []).find(x => x.id === c.relic) : null; const nm = o ? o.name : 'the goods';
      const lore = o ? [`${cap1(o.name)}, a relic of the ${o.people || 'old'} folk, made by ${o.origin}.`, ...(o.lastMove ? [`It was ${o.lastMove.how} in ${o.lastMove.y}.`] : []), ...factsBy(f => f.obj === o.id).slice(-3).map(x => x.t), ...placeLore(c.place)] : [`${cap1(c.rival || c.target || 'they')} keep their stores at ${c.place}.`];
      const S = [];
      S.push(stage('Casing the place', `${o ? cap1(o.holderFac || c.target) + ' keep it' : 'The stores are'} at ${c.place}${o && o.guarded ? ', under guard' : ''}.`, [
        chk('case', 'Watch it for three days', 'scouting', 2, 'You know the guard, the hours and the doors.', 'You learn nothing new, and someone noticed you watching.', { edge: 1, days: 3 }, { alert: 1, days: 3 }),
        chk('inside', 'Find someone inside who can be bought', 'cunning', 2.5, 'A clerk will leave a door unbarred, for a price.', 'The clerk takes your coin and talks.', { edge: 1, coin: -120 }, { coin: -120, alert: 1 })]));
      S.push(stage('Getting in', 'A strongroom behind a yard.', [
        chk('night', 'Go in by night, a few of you', 'cunning', 2.5, 'In without a sound.', 'A guard was awake.', { quiet: 1 }, { alert: 1 }),
        fgt('storm', 'Storm the yard', .6, 'relic', 'the yard guard', 'The yard is yours.', {})]));
      if (o && o.real) S.push(stage('The strongroom', `${cap1(nm)} lies in a chest, and the chest has marks on it in the old writing.`, [
        chk('ward', 'Read the marks before you touch it', 'lore', 2.5, 'The marks are a ward; you know how to lift it without harm.', 'You lift it anyway. Something goes through the men like cold.', { quietWin: true }, { wound: 1, morale: -6, quietWin: true }),
        chk('grab', 'Take the chest and go', 'nerve', 1.5, 'You have it.', 'You have it, but men will not carry it.', { quietWin: true }, { morale: -4, quietWin: true })]));
      else S.push(stage('The strongroom', 'Locks, bars and a sleeping clerk.', [
        chk('lock', 'Work the locks', 'fieldcraft', 2, 'The locks give.', 'The locks fight you; the noise brings the guard.', { quietWin: true }, { alert: 1, fightNext: 1 })]));
      return { kind: 'heist', title: c.title, lore, stages: S, place: c.place, prize: nm }; }

    function placeLore(pn) { const pl = W.places[pn]; if (!pl) return []; const out = []; const h = (pl.held || []).slice(-2);
      if (h.length) out.push(`${cap1(pn)} has changed hands: ${h.map(x => `${x.fac} held it until ${x.until}${x.how ? ' (' + x.how + ')' : ''}`).join('; ')}.`);
      const lm = (W.landmarks || []).find(l => l.place === pn && l.text && l.state !== 'ruined'); if (lm) out.push(`${cap1(lm.name)}: ${lm.text}.`);
      const sc = (W.scars || []).find(x => x.place === pn); if (sc) out.push(`In ${sc.y}, ${sc.how}.`); return out; }
    function buildFeud(c) { const f = W.factions[c.employer]; if (!f) return null; const fd = (G.feuds || []).find(x => x.fac === f.name && (x.a === c.house || x.b === c.house)); const hp = P(c.giverId), rh = P(c.rivalHead);
      const fams = familiesOf(f); const mine = fams.find(x => x.house === c.house), theirs = fams.find(x => x.house === c.rivalHouse);
      const lore = [`${cap1(f.name)}: the ${c.house} family${mine ? ` (${mine.n} of them${mine.leads ? ', who lead the house' : ''})` : ''} and the ${c.rivalHouse} family${theirs ? ` (${theirs.n}${theirs.council ? ', ' + theirs.council + ' on the council' : ''})` : ''}.`, fd ? `They fell out over ${fd.why}.` : '', ...(rh ? factsBy(f2 => f2.actor === rh.id && (f2.size || 0) >= 3 && f2.fac === f.name).slice(-2).map(x => x.t) : []), ...placeLore(c.place)];
      const S = [];
      S.push(stage('Hearing both sides', `${hp ? A.full(hp) : 'Your employer'} tells it one way. The ${c.rivalHouse} family would tell it another.`, [
        chk('listen', `Hear the ${c.rivalHouse} side too, quietly`, 'speech', 2, `You learn what the ${c.rivalHouse} family fear, and where their swords drink.`, 'They will not talk to a hired blade.', { edge: 1, lore: `The ${c.rivalHouse} family's side of it: it began as a matter of pride, and became one of blood.` }, {}),
        chk('read', 'Read the house: who stands with whom', 'cunning', 2, 'You know who would stay out of it.', 'You misjudge it; a cousin warns them.', { thin: .2 }, { alert: 1 })]));
      S.push(stage('Their hired swords', `The ${c.rivalHouse} family keep hired swords in ${c.place}, in a yard by the river.`, [
        chk('watch', 'Watch the yard and count them', 'scouting', 2, 'You know their number and their watch.', 'They see you watching.', { edge: 1 }, { alert: 1 }),
        chk('scare', 'Let them know who is coming, and see who stays', 'nerve', 2.5, 'Half of them find other work by morning.', 'They stay, and they are ready.', { thin: .3 }, { alert: 1 })]));
      S.push(stage('Settling it', `The ${c.rivalHouse} family's swords are in the yard.`, [fgt('break', 'Break them', 1, 'field', `the ${c.rivalHouse} family's hired swords`, 'They are broken.', {}),
        chk('terms', 'Offer them a way out: leave the town and live', 'speech', 3, 'They take the road out of town.', 'They take it as an insult.', { quietWin: true }, { fightNext: 1 })]));
      return { kind: 'feud', title: c.title, lore, stages: S, place: c.place, prize: `the ${c.rivalHouse} family's pride` }; }
    function buildEnforce(c) { if (c.town) return null; const d = (W.defiances || []).find(x => x.id === c.ruling); const lf = W.factions[c.target], cf = W.factions[c.employer]; if (!d || !lf || !cf) return null;
      const lore = [`In ${d.y} an arbiter ruled for ${d.claimant} against ${d.loser}${d.amount ? `: ${money(d.amount)} owed` : ''}. ${cap1(d.loser)} refused.`, ...factsBy(f => f.verb === 'arbiter' && f.ofac === lf.name).slice(-2).map(x => x.t), ...placeLore(c.place)];
      const S = [];
      S.push(stage('Carrying the ruling', `You come to ${c.place} with the arbiter's words and ${cf.name}'s seal.`, [
        chk('read', 'Read the ruling aloud in the market, before everyone', 'speech', 2.5, `The townsfolk hear it; ${lf.name} lose face if they refuse.`, 'The crowd jeers you down.', { thin: .3 }, { alert: 1 }),
        chk('steward', `Go straight to ${lf.name}'s steward`, 'nerve', 2, 'The steward is frightened, and talks of paying.', 'The steward calls the guard.', { edge: 1 }, { alert: 1 })]));
      S.push(stage('What can be taken', `${cap1(lf.name)}'s stores and tolls in ${c.place}.`, [
        chk('seize', 'Seize the toll-house and its chest', 'command', 2, 'You hold the toll-house.', 'The toll-men fight back.', { edge: 1 }, { fightNext: .5 }),
        chk('count', 'Find where the coin is really kept', 'cunning', 2.5, 'It is under the shrine floor, of course.', 'Nothing where you looked.', { edge: 1 }, { days: 1 })]));
      S.push(stage('Payment', `${cap1(lf.name)}'s guard stand between you and the coin.`, [fgt('take', 'Take it by force', 1, 'field', `the guards of ${lf.name}`, 'The guard gives way.', {}),
        chk('pay', 'Tell them a war with the arbiter behind it costs more than the debt', 'speech', 3, `${cap1(lf.name)} pay.`, 'They would rather fight.', { quietWin: true, yieldWin: true }, { fightNext: 1 })]));
      return { kind: 'enforce', title: c.title, lore, stages: S, place: c.place, prize: 'the sum owed' }; }
    const ENC_BUILD = { feud: buildFeud, enforce: buildEnforce, delve: buildDelve, beast: buildHunt, menace: buildManhunt, bounty: buildManhunt, raid: buildRaid, rescue: buildRescue, relic: buildHeist, warehouse: buildHeist };
    function makeEnc(c) { const f = ENC_BUILD[c.kind]; if (!f) return null; let e = null; try { e = f(c); } catch (err) { e = null; } if (!e || !e.stages.length) return null;
      return { ...e, c, i: 0, log: [], edge: 0, alert: 0, loot: 1, thin: 0, days: 0, food: 6 + 5 * G.gear.pack, fightNext: 0, quiet: 0, done: false, last: null }; }

    // ---- running an encounter with the main company
    function encLeader() { return capP(); }
    function startEnc(c) { const e = makeEnc(c); if (!e) return false; const L = encLeader(); e.leader = L && L.id; e.xp = []; const mem = (G.encTries = G.encTries || {})[c.id] || 0; if (mem) { e.alert += Math.min(2, mem); e.log.push('They know someone came before, and are watching for you.'); }
      e.coinOnce = !!(G.encCoin = G.encCoin || {})[c.id]; G.enc = e; G.state = 'encounter'; e.log.push(`${e.title}.`); return true; }
    function encView(e) { const st = e.stages[e.i]; const L = encLeader(); const sk = skillsOf(L);
      return { title: e.title, kind: e.kind, lore: e.lore, step: e.i + 1, steps: e.stages.length, log: e.log.slice(-6), edge: e.edge, alert: e.alert, days: e.days, food: e.food, last: e.last,
        stage: st ? { t: st.t, text: st.text, opts: st.opts.map(o => o.fight ? { k: o.k, label: o.label, fight: true, risk: risk(e.c.E * o.fight.mult * (1 + .25 * e.alert) * (1 - .1 * e.edge) * (1 - e.thin)) } : { k: o.k, label: o.label, skill: SKN[o.skill], chance: Math.round(odds(sk[o.skill] + helpFrom(G.men, o.skill), o.diff) * 100) }) } : null,
        leader: L ? A.full(L) : null, skills: sk }; }
    function applyEff(e, eff, men, who) { if (!eff) return; if (eff.edge) e.edge += eff.edge; if (eff.alert) e.alert += eff.alert; if (eff.loot) e.loot = Math.max(.2, e.loot + eff.loot); if (eff.thin) e.thin = clamp(e.thin + eff.thin, -.2, .5); if (eff.days) e.days += eff.days;
      if (eff.coin) { if (eff.coin > 0 && men === G.men && e.coinOnce) { e.log.push('(Picked over already.)'); } else { pf$().coin = Math.max(0, pf$().coin + eff.coin); if (eff.coin > 0) { e.log.push(`(${money(eff.coin)} found.)`); if (men === G.men) { G.encCoin = G.encCoin || {}; G.encCoin[e.c.id] = 1; e.coinOnce = true; } } } }
      if (eff.morale) { if (men === G.men) G.morale = clamp(G.morale + eff.morale, 0, 100); }
      if (eff.wound) for (let i = 0; i < eff.wound; i++) { const pool = men.filter(m => m.wound < 2); if (pool.length) pick(pool).wound++; }
      if (eff.griev && W.factions[eff.griev]) A.L(eff.griev, FN).griev += 1; if (eff.griev && guilds().find(g => g.name === eff.griev)) gwarm(guilds().find(g => g.name === eff.griev), -2);
      if (eff.lore) e.lore.push(eff.lore); if (eff.fightNext) e.fightNext = Math.max(e.fightNext, eff.fightNext); if (eff.quietWin) e.quietWin = true; if (eff.yieldWin) e.yieldWin = true; if (eff.quiet) e.quiet += eff.quiet; }
    function encChoose(k) { const e = G.enc; if (!e || G.state !== 'encounter') return; const st = e.stages[e.i]; const o = st && st.opts.find(x => x.k === k); if (!o) return;
      if (o.fight) return encFight(e, o);
      const L = encLeader(); const sk = skillsOf(L); const p = odds(sk[o.skill] + helpFrom(G.men, o.skill), o.diff); const ok = r() < p; useSkill(L, o.skill, ok);
      e.log.push(`${st.t}: ${o.label}. ${ok ? o.ok : o.bad}`); e.last = { ok, text: ok ? o.ok : o.bad, skill: SKN[o.skill] }; applyEff(e, ok ? o.win : o.fail, G.men, L);
      if (e.fightNext && !e.quietWin) { const mult = e.fightNext; e.fightNext = 0; const lastSt = e.i >= e.stages.length - 1; const fo = lastSt && st.opts.find(x => x.fight); return encFight(e, { k: lastSt ? 'lastforced' : 'forced', label: 'Fight', fight: lastSt ? { mult: Math.max(1, fo ? fo.fight.mult : 1), ctx: (fo && fo.fight.ctx) || CTX_OF(e.c), foe: (fo && fo.fight.foe) || foeName(e.c) } : { mult: mult * .5, ctx: CTX_OF(e.c), foe: foeName(e.c) }, ok: 'You fight your way through.', win: {} }); }
      if (e.quietWin) return encEnd(e, e.yieldWin ? 'yield' : 'win', true);
      encNext(e); }
    function encNext(e) { e.i++; if (e.i >= e.stages.length) return encEnd(e, 'win', true); }
    function encFight(e, o) { const last = (e.i >= e.stages.length - 1 && o.k !== 'forced') || o.k === 'lastforced';
      const E = Math.max(2, e.c.E * o.fight.mult * (1 + .15 * e.alert) * (1 - .12 * Math.min(e.edge, 4)) * (1 - e.thin));
      const cc = last ? { ...e.c, E } : { kind: 'trouble', encMid: true, title: `${e.title}: ${e.stages[e.i] ? e.stages[e.i].t.toLowerCase() : 'a fight'}`, enemy: e.c.enemy, E, pay: 0, own: true, place: e.c.place, x: e.c.x, y: e.c.y };
      if (last) { cc.encFinal = true; G.job = cc; } e.fighting = { last, okText: o.ok, win: o.win };
      startBattle(cc, o.fight.foe || foeName(e.c), o.fight.ctx || CTX_OF(e.c)); if (G.battle) { G.battle.loot = e.loot; if (e.edge >= 2) { G.battle.EH *= .85; G.battle.log.push('You know the ground; they do not see you until you are on them.'); } } }
    function encAfterFight(B) { const e = G.enc; if (!e || !e.fighting) return false; const fx = e.fighting; e.fighting = null; const ok = B.result === 'win' || B.result === 'yield' || (B.result === 'partial' && !fx.last);
      if (fx.last) { encHunger(e); if (ok) encXp(e); encChronicle(e, ok); G.enc = null; return false; } // the last fight paid out like any contract
      if (!ok) { e.log.push('Beaten back, the company gives up the attempt.'); encXp(e); encHunger(e); const emp = e.c.employer && W.factions[e.c.employer]; if (emp && !e.c.own && !e.c.self) A.L(emp.name, FN).trust -= .5; fame(-2); G.morale = clamp(G.morale - 8, 0, 100); encChronicle(e, false); G.enc = null; G.state = 'camp'; if (G.job === e.c) { G.job = null; G.dest = null; } feed(`${e.title}: driven back.`, 'bad'); return true; }
      e.log.push(fx.okText); applyEff(e, fx.win, G.men, encLeader()); G.state = 'encounter'; encNext(e); return true; }
    function encEnd(e, res, quiet) { // finished without a last battle: pay and consequences as a quiet win
      if (quiet) { encHunger(e); encXp(e);
        G.state = 'camp'; const cc = { ...e.c, encFinal: true }; G.job = cc; startBattle(cc, foeName(e.c)); const B = G.battle; B.loot = e.loot; B.log = [...e.log]; B.log.push(e.yieldWin ? `${cap1(e.prize)} gives up without a fight.` : 'Done, and not a blade drawn at the end.');
        finish(res); encChronicle(e, true); G.enc = null; } }
    function encHunger(e) { if (!e.days || e.hungerDone) return; e.hungerDone = true; const d = Math.max(1, Math.min(e.days, 20)); const short = Math.max(0, d - e.food); if (short > 0) { G.morale = clamp(G.morale - short * 3, 0, 100); e.log.push(`The food ran out ${short} day${short > 1 ? 's' : ''} before the end; the men went hungry.`); } }
    function encChronicle(e, ok) { (G.chron = G.chron || []).unshift({ when: when(), title: e.title, ok, lore: e.lore.filter(Boolean).slice(0, 8) }); if (G.chron.length > 40) G.chron.length = 40;
      if (e.days > 0) G.encDays = (G.encDays || 0) + Math.min(e.days, 20); }

    // ---- bands run the same chains, deciding by their captain's strategy
    function bandEnc(b, c) { const e = makeEnc(c); if (!e) return null; const sk = skillsOf(b.capt); const strat = b.strat || 'balanced'; const notes = [];
      let guard = 0; while (e.i < e.stages.length && guard++ < 12) { const st = e.stages[e.i];
        const scored = st.opts.map(o => { if (o.fight) { const E = e.c.E * o.fight.mult * (1 + .25 * e.alert) * (1 - .1 * e.edge) * (1 - e.thin); const q = bandPow(b) / Math.max(1, E); return { o, p: clamp(.5 + (q - 1) * .55, .05, .96), fight: true, E }; }
          return { o, p: odds(sk[o.skill] + helpFrom(b.men, o.skill), o.diff) }; });
        const pickO = strat === 'risky' ? (scored.find(s => s.fight) || scored.sort((x, y) => (y.o.win.loot || 0) - (x.o.win.loot || 0))[0]) : strat === 'careful' ? scored.sort((x, y) => y.p - x.p)[0] : scored.sort((x, y) => (y.p * (1 + (y.o.win && y.o.win.loot || 0))) - (x.p * (1 + (x.o.win && x.o.win.loot || 0))))[0];
        const ok = r() < pickO.p; if (!pickO.fight) useSkill(b.capt, pickO.o.skill, ok);
        if (pickO.fight) { const pts = Math.round(pickO.E / Math.max(1, bandPow(b)) * (ok ? 1.2 : 3) * (1 - .15 * G.gear.armour) + r()); for (let i = 0; i < pts; i++) { const pool = b.men.filter(m => m.wound < 2); if (!pool.length) break; const m = pick(pool); if (m.wound && r() < .4 - .1 * G.gear.surgeon) { b.men = b.men.filter(x => x !== m); notes.push(`${m.name} fell`); } else m.wound++; }
          if (!ok) { notes.push(`beaten at "${lc(st.t)}"`); return { win: false, notes, e }; } notes.push(`${lc(st.t)}: fought through`); }
        else { notes.push(`${lc(st.t)}: ${ok ? 'done' : 'went badly'}`); applyEff(e, ok ? pickO.o.win : pickO.o.fail, b.men, b.capt); if (e.quietWin) break; if (e.fightNext) { const q = bandPow(b) / Math.max(1, e.c.E * e.fightNext * .6 * (1 + .25 * e.alert)); e.fightNext = 0; if (r() > clamp(.5 + (q - 1) * .55, .05, .96)) { notes.push('caught and beaten off'); return { win: false, notes, e }; } } }
        e.i++; }
      (G.chron = G.chron || []).unshift({ when: when(), title: `${b.capt.name}'s band: ${e.title}`, ok: true, lore: e.lore.slice(0, 6) }); if (G.chron.length > 40) G.chron.length = 40;
      return { win: true, notes, e }; }

    // ==== GOVERNING: each town you hold has a mood, a steward when you are away, and a strategy ====
    const HSTRATS = { thrifty: 'Thrifty: spend little; the town grumbles a little', builder: 'Builder: put spare coin into works, a building a year if the purse allows', stern: 'Stern: strict justice and full taxes; the town fears more than it loves', generous: 'Generous: alms, feasts and soft judgements; the town warms, the purse thins' };
    const holdOf = pn => { const h = (G.holds = G.holds || {})[pn] = (G.holds || {})[pn] || { mood: 55, steward: null, strat: 'thrifty', log: [], built: -9 }; return h; };
    function stewardP(h) { if (!h.steward) return null; const p = P(h.steward); if (p) return p.died || p.captive ? null : p; return (G.stewMen || []).find(m => m.id === h.steward) || null; }
    function stewardName(h) { const s = stewardP(h); return s ? (s.vals ? A.full(s) : s.name) : null; }
    function stewardCands(pn) { const c = capP(); const out = []; const sp = c && P(c.spouse); if (sp && !sp.died && !sp.captive) out.push({ id: sp.id, name: A.full(sp), who: sp.sex === 'F' ? 'your wife' : 'your husband' });
      for (const k of (c ? c.children : []).map(P)) if (k && !k.died && !k.captive && A.age(k) >= A.PEOPLES[k.people].adult) out.push({ id: k.id, name: A.full(k), who: k.sex === 'F' ? 'your daughter' : 'your son' });
      for (const m of G.men.filter(m => m.lvl >= 2)) out.push({ id: m.id, name: m.name, who: `a level ${m.lvl} sword (stays home to govern, still paid)` });
      for (const m of (G.stewMen || [])) out.push({ id: m.id, name: m.name, who: 'governing now' });
      return out.map(o => ({ ...o, skills: skillsOf(P(o.id) || G.men.find(m => m.id === o.id) || (G.stewMen || []).find(m => m.id === o.id)) })); }
    function setSteward(pn, id) { if (!pf$().places.includes(pn) || G.state !== 'camp') return; if (id && !stewardCands(pn).some(c => c.id === id)) return; const h = holdOf(pn);
      const old = (G.stewMen || []).find(m => m.id === h.steward); if (old && !Object.entries(G.holds).some(([q, x]) => q !== pn && x.steward === old.id)) { G.stewMen = G.stewMen.filter(m => m !== old); G.men.push(old); }
      if (!id) { h.steward = null; feed(`No one governs ${pn} for you now.`, 'company'); return; }
      const m = G.men.find(x => x.id === id); if (m) { G.men = G.men.filter(x => x !== m); (G.stewMen = G.stewMen || []).push(m); }
      h.steward = id; feed(`${stewardName(h)} will govern ${pn} while you are away.`, 'company'); }
    const holdMoodTax = h => (.88 + h.mood / 400) * (h.strat === 'stern' ? 1.22 : 1);
    function holdLog(pn, text, kind) { const h = holdOf(pn); h.log.unshift({ when: when(), text }); if (h.log.length > 20) h.log.length = 20; feed(`${pn}: ${text}`, kind || 'ours'); }
    // a hold matter: present, you answer it as a letter; away, your steward decides by strategy and skill
    const MATTERS = {
      petition: (pn, h) => { const fam = pick(['a mason’s family', 'the river ferrymen', 'the widows of the last war', 'the young men of the lower town', 'the shrine-keepers']); const want = pick(['a new well', 'a feast for the saint’s day', 'their debts forgiven', 'a bridge over the brook', 'grain from your stores']); const cost = Math.round(W.places[pn].size * (.4 + r() * .5));
        return { title: `A petition in ${pn}`, text: `${cap1(fam)} of ${pn} ask for ${want}. It would cost about ${money(cost)}.`, opts: [{ k: 'grant', label: `Grant it (${money(cost)})`, coin: -cost, mood: 8 }, { k: 'refuse', label: 'Refuse', mood: -3 }, { k: 'half', label: 'Grant half, kindly', coin: -Math.round(cost / 2), mood: 2, skill: 'speech', diff: 2, okMood: 5, badMood: -3 }],
          pickBy: { generous: 'grant', builder: 'grant', thrifty: 'refuse', stern: 'refuse' } }; },
      unrest: (pn, h) => ({ title: `Trouble in ${pn}`, text: `${cap1(pn)} is restless: ${pick(['a crowd at the hall door over the price of bread', 'a tax-gatherer beaten in the market', 'talk in the taverns that you are no lord of theirs', 'a brawl between your swords and the townsmen'])}.`, opts: [{ k: 'talk', label: 'Go out and speak to them', skill: 'speech', diff: 2.5, okMood: 8, badMood: -6 }, { k: 'crush', label: 'Put it down hard', skill: 'command', diff: 2, okMood: -4, badMood: -10, wound: 1 }, { k: 'pay', label: `Buy peace with bread (${money(W.places[pn].size)})`, coin: -W.places[pn].size, mood: 5 }],
        pickBy: { generous: 'pay', builder: 'talk', thrifty: 'talk', stern: 'crush' } }),
      dispute: (pn, h) => { const a = pick(['two farming families', 'the tanners and the brewers', 'a widow and her husband’s brother', 'the fishers and the mill']); return { title: `A dispute in ${pn}`, text: `${cap1(a)} bring their quarrel over ${pick(['a boundary stone', 'water rights', 'an inheritance', 'a broken betrothal'])} to be judged.`, opts: [{ k: 'judge', label: 'Hear both and judge fairly', skill: 'stewardship', diff: 2.5, okMood: 6, badMood: -4 }, { k: 'favour', label: 'Favour the stronger family', mood: -2, coin: Math.round(W.places[pn].size * .2) }, { k: 'leave', label: 'Let them settle it themselves', mood: -3 }], pickBy: { generous: 'judge', builder: 'judge', thrifty: 'leave', stern: 'judge' } }; },
      lean: (pn, h) => { const cost = Math.round(W.places[pn].size * 1.5); return { title: `A lean season in ${pn}`, text: `The stores in ${pn} are low and prices are climbing.`, opts: [{ k: 'buy', label: `Buy grain in (${money(cost)})`, coin: -cost, mood: 6 }, { k: 'ration', label: 'Ration what there is', skill: 'stewardship', diff: 2, okMood: -1, badMood: -8 }], pickBy: { generous: 'buy', builder: 'ration', thrifty: 'ration', stern: 'ration' } }; },
      raided: (pn, h, foe) => ({ title: `Raiders at ${pn}`, text: `Men of ${foe} have come to burn ${pn}'s outlying farms while your company is away.`, opts: [{ k: 'defend', label: 'Call out the townsmen and hold the walls', skill: 'command', diff: 3 - (W.places[pn].walls || 0) * .6, okMood: 4, badMood: -10, badCoin: -Math.round(pf$().coin * .08) }, { k: 'pay', label: `Pay them to go (${money(Math.round(W.places[pn].size * 2))})`, coin: -Math.round(W.places[pn].size * 2), mood: -4 }], pickBy: { generous: 'pay', builder: 'defend', thrifty: 'defend', stern: 'defend' }, foe }),
    };
    function runMatter(pn, m, o, who) { const h = holdOf(pn); const f = pf$(); let ok = true, txt = '';
      if (o.coin && f.coin + o.coin < 0) { const alt = m.opts.find(x => !x.coin || x.coin > 0); txt = 'There was no coin for it. '; if (alt) o = alt; else { h.mood = clamp(h.mood - 3, 0, 100); holdLog(pn, `${m.title}: there was no coin for it, and nothing was done. (Mood ${Math.round(h.mood)}.)`, 'bad'); return; } }
      if (o.skill) { const sk = skillsOf(who)[o.skill]; ok = r() < odds(sk, o.diff); useSkill(who, o.skill, ok); h.mood = clamp(h.mood + (ok ? o.okMood || 0 : o.badMood || 0), 0, 100); if (!ok && o.badCoin) f.coin = Math.max(0, f.coin + o.badCoin); if (!ok && o.wound) { const pool = G.men.filter(x => x.wound < 2); if (pool.length && G.at === pn) pick(pool).wound++; } }
      if (o.mood) h.mood = clamp(h.mood + o.mood, 0, 100); if (o.coin) f.coin = Math.max(0, f.coin + o.coin);
      const by = who ? (who.vals ? A.full(who) : who.name) : 'No one';
      holdLog(pn, `${m.title}: ${txt}${by} chose to ${lc(o.label.replace(/ \(.*\)$/, ''))}${o.skill ? (ok ? ', and it went well' : ', and it went badly') : ''}. (Mood ${Math.round(h.mood)}.)`, ok ? 'ours' : 'bad'); }
    function holdMatters() { const f = pf$();
      for (const pn of f.places) { const h = holdOf(pn); const away = G.at !== pn; const who = away ? stewardP(h) : capP();
        // drift, strategy and steward each season
        h.mood = clamp(h.mood + (55 - h.mood) * .12 + ({ generous: 4, stern: -2, thrifty: 0, builder: 1 }[h.strat] || 0) + (away && !who ? -4 : 0), 0, 100);
        if (h.strat === 'generous') { const alms = Math.round(A.taxYear(f) / 4 * .1); f.coin = Math.max(0, f.coin - alms); }
        if (h.strat === 'builder' && away && who && G.T - h.built > 360) { const k = ['granary', 'market', 'walls', 'hall', 'barracks'].find(k => { const b = G.builds[pn] || {}; return (b[k] || 0) < HOLD[k].max && f.coin > holdCost(k, pn, b[k] || 0) * 2.5; });
          if (k) { const b = G.builds[pn] = G.builds[pn] || {}; if (k === 'walls') b.walls = Math.min(3, W.places[pn].walls || 0); const cost = holdCost(k, pn, b[k] || 0); f.coin -= cost; b[k] = (b[k] || 0) + 1; if (k === 'walls') W.places[pn].walls = b[k]; h.built = G.T; holdLog(pn, `${stewardName(h)} built ${k === 'walls' ? 'stronger walls' : 'a ' + HOLD[k].name.toLowerCase()} (${money(cost)}).`, 'good'); } }
        // what comes up
        const foe = Object.entries(W.links).filter(([k, l]) => l.griev >= 5 && k.endsWith('|' + FN)).map(([k]) => k.split('|')[0]).find(n => W.factions[n] && !W.factions[n].gone && !W.factions[n].player);
        const pool = [['petition', 3], ['dispute', 2], ...(h.mood < 40 ? [['unrest', 4]] : []), ...(f.grain < f.size * 3 ? [['lean', 3]] : []), ...(away && foe ? [['raided', 2]] : [])];
        if (r() > .55) continue; let x = r() * pool.reduce((s2, p) => s2 + p[1], 0); let kind = pool[0][0]; for (const [k, w] of pool) { x -= w; if (x <= 0) { kind = k; break; } }
        const m = MATTERS[kind](pn, h, foe);
        if (!away) { letter({ kind: 'hold', who: null, title: m.title, text: m.text, choices: m.opts.map(o => ({ label: o.label, hold: { pn, kind, o } })) }); continue; }
        if (!who) { h.mood = clamp(h.mood - 5, 0, 100); holdLog(pn, `${m.title}, and no one there to deal with it. (Mood ${Math.round(h.mood)}.)`, 'bad'); continue; }
        const o = m.opts.find(o => o.k === m.pickBy[h.strat]) || m.opts[0]; runMatter(pn, m, o, who); }
      if (f.places.length) f.taxBonus = f.places.reduce((s2, pn) => s2 + holdMoodTax(holdOf(pn)), 0) / f.places.length; else f.taxBonus = 1; // the sim's taxes follow the towns' mood
      for (const pn of Object.keys(G.holds || {})) if (!f.places.includes(pn)) { const h = G.holds[pn]; const m = (G.stewMen || []).find(x => x.id === h.steward); if (m && !Object.entries(G.holds).some(([q, x]) => q !== pn && f.places.includes(q) && x.steward === m.id)) { G.stewMen = G.stewMen.filter(x => x !== m); G.men.push(m); feed(`${m.name} comes back to the company: ${pn} is no longer yours to govern.`, 'company'); } delete G.holds[pn]; } }
    function holdView() { const f = pf$(); return f.places.map(pn => { const h = holdOf(pn); const pl = W.places[pn]; const b = G.builds[pn] || {};
      return { name: pn, size: pl.size, people: pl.people, walls: pl.walls || 0, mood: Math.round(h.mood), moodWord: h.mood >= 70 ? 'content' : h.mood >= 50 ? 'settled' : h.mood >= 35 ? 'restless' : 'angry',
        taxSeason: Math.round(A.taxYear(f) / 4 * .9), upkeepSeason: Math.round(townUpDay() * 91), duesSeason: f.liege ? Math.round(A.taxYear(f) / 4 * .28) : 0, grain: Math.round(f.grain || 0), grainNeed: Math.round(f.size * 3),
        steward: stewardName(h), stewardId: h.steward, stewardSkills: stewardP(h) ? skillsOf(stewardP(h)) : null, strat: h.strat, strats: HSTRATS, cands: stewardCands(pn), builds: b, log: h.log.slice(0, 8), here: G.at === pn }; }); }

    // ---- bands sent out under their own captain: hands-off, their captain's call
    const canSplit = () => pf$().places.length > 0 && G.men.length > 12 && G.men.some(m => m.lvl >= 3);
    const bandPow = b => b.men.filter(m => m.wound < 2).reduce((s, m) => s + manPow(m), 0) * (.75 + b.morale / 250) * (1 + .15 * G.gear.weapons) * (1 + .04 * b.capt.lvl);
    function bandPos(b) { if (!b.leg) return b.pos; const k = clamp((G.T - b.leg.t0) / Math.max(1, b.leg.t1 - b.leg.t0), 0, 1); return { x: b.leg.from.x + (b.leg.to.x - b.leg.from.x) * k, y: b.leg.from.y + (b.leg.to.y - b.leg.from.y) * k }; }
    function bandReport(b, text, kind) { b.log.unshift({ when: when(), text }); if (b.log.length > 30) b.log.length = 30; feed(`From ${b.capt.name}'s band: ${text}`, kind || 'company'); }
    function formBand(capId, ids) { if (!canSplit()) return; const capt = G.men.find(m => m.id === capId && m.lvl >= 3); if (!capt) return;
      const men = G.men.filter(m => ids.includes(m.id) && m !== capt); if (men.length < 3 || G.men.length - men.length - 1 < 4) return;
      G.men = G.men.filter(m => m !== capt && !men.includes(m));
      const caution = { steady: .7, brute: 1.05, scout: .8, medic: .75, archer: .85 }[capt.trait] || .85;
      const b = { id: 'b' + G.nid++, name: `${capt.name}'s band`, capt, men, pos: { ...G.pos }, town: G.at, morale: 60, caution, strat: caution < .8 ? 'careful' : caution > 1 ? 'risky' : 'balanced', task: null, leg: null, until: G.T, log: [], earned: 0, formed: when() };
      G.bands.push(b); bandReport(b, `${capt.name} takes ${men.length} swords out under the company's banner. Their work is theirs to choose now.`, 'good'); }
    function recall(id) { const b = G.bands.find(x => x.id === id); if (!b || b.task === 'home') return; const from = bandPos(b); const days = daysFor(du(from, G.pos) / CELL * MILES_PER_CELL * 1.3);
      b.task = 'home'; b.job = null; b.leg = { from, to: { ...G.pos }, t0: G.T, t1: G.T + days }; b.until = G.T + days; bandReport(b, `Called back. Marching to rejoin the company (${days} days).`); }
    function bandsStep() { // run each band's captain up to today
      for (const b of [...G.bands]) { let guard = 0;
        while (b.until <= G.T && guard++ < 8) {
          if (b.task) settleBand(b); if (!G.bands.includes(b)) break;
          if (b.task === null) chooseBand(b);
        }
        const d = Math.max(0, G.T - (b.healT ?? G.T)); b.healT = G.T; for (const m of b.men) { if (m.wound && r() < 1 - Math.pow(1 - 1 / 12, d)) m.wound--; } }
    }
    function chooseBand(b) {
      const here = b.leg ? b.leg.to : b.pos; b.pos = here; b.leg = null; const t = nearestTown(here); b.town = t.name;
      if (b.men.length < 3) { bandReport(b, 'Too few left to go on; the band comes home.', 'bad'); recall(b.id); return; }
      if (b.men.filter(m => m.wound < 2).length < 3) { if (b.lastTask !== 'rest') bandReport(b, `Too many hurt; resting at ${t.name}.`); b.task = 'rest'; b.lastTask = 'rest'; b.until = G.T + 14; return; }
      b.lastTask = null;
      const bp = bandPow(b); const list = (G.boards[t.name] = G.boards[t.name] || genBoard(t.name)).filter(c => !c.own && !c.self && c.kind !== 'war' && c.kind !== 'garrison' && c.E <= bp * b.caution * 1.1);
      const pick = list.sort((x, y) => y.pay / (y.days + 4) - x.pay / (x.days + 4))[0];
      if (pick) { G.boards[t.name] = G.boards[t.name].filter(c => c !== pick); const days = pick.kind === 'escort' ? daysFor(du(here, pick) / CELL * MILES_PER_CELL * 1.3, true) : Math.max(1, estDays(here, pick));
        b.task = 'job'; b.job = pick; b.leg = { from: here, to: { x: pick.x, y: pick.y }, t0: G.T, t1: G.T + days }; b.until = G.T + days + (pick.kind === 'escort' ? 0 : 1); bandReport(b, `Took work from ${pick.guild || pick.employer || 'a town'}: ${pick.title} (${money(pick.pay)}).`); return; }
      let towns = live().filter(p => p.name !== t.name && estDays(here, p) <= 6); if (!towns.length) towns = live().filter(p => p.name !== t.name && estDays(here, p) <= 14);
      if (!towns.length) { if (b.lastTask !== 'idle') bandReport(b, `No work at ${t.name} and nowhere near to look; the band waits there.`); b.task = 'rest'; b.lastTask = 'idle'; b.until = G.T + 20; return; }
      const to = towns[Math.floor(r() * towns.length)]; const days = Math.max(1, estDays(here, to));
      b.task = 'roam'; b.leg = { from: here, to: { x: to.x, y: to.y }, t0: G.T, t1: G.T + days }; b.until = G.T + days; bandReport(b, `Nothing worth taking at ${t.name}; marching to ${to.name} to look for work.`);
    }
    function settleBand(b) {
      const task = b.task, c = b.job; b.task = null; b.job = null; if (b.leg) { b.pos = b.leg.to; b.leg = null; }
      if (task === 'home') { if (G.state === 'camp' || true) { for (const m of [b.capt, ...b.men]) G.men.push(m); G.bands = G.bands.filter(x => x !== b); feed(`${b.capt.name}'s band rejoined the company${b.earned ? `, having earned ${money(b.earned)} for the house` : ''}.`, 'good'); } return; }
      if (task !== 'job' || !c) return;
      if (!stillThere(c)) { bandReport(b, `${c.title}: someone else had finished it before ${b.capt.name}'s band got there. No pay.`); return; }
      const emp = W.factions[c.employer]; const be = ENC_BUILD[c.kind] && !(c.kind === 'enforce' && c.town) ? bandEnc(b, c) : null; const ambushed = be ? false : c.kind === 'escort' || c.kind === 'smuggle' ? r() < .2 : c.kind === 'debt' ? r() < .6 : true; const E = c.E; const bp = bandPow(b);
      let win = true; if (be) { win = be.win && b.men.length > 0; bandReport(b, `${c.title} (${STRATS[b.strat || 'balanced'].split(':')[0].toLowerCase()}): ${be.notes.join('; ')}.`, win ? 'company' : 'bad'); if (!b.men.length) { bandReport(b, 'None of the band is left standing.', 'bad'); } }
      if (ambushed) { const q = bp / Math.max(1, E); win = r() < clamp(.5 + (q - 1) * .55, .05, .96);
        let pts = Math.round(E / Math.max(1, bp) * (win ? 1.5 : 3.5) * (1 - .15 * G.gear.armour) + r() * 1.5); const dead = [];
        while (pts-- > 0) { const pool = b.men.filter(m => m.wound < 2); if (!pool.length) break; const m = pool[Math.floor(r() * pool.length)]; if (m.wound && r() < .45 - .1 * G.gear.surgeon) { b.men = b.men.filter(x => x !== m); dead.push(m.name); } else m.wound++; }
        if (!win && r() < .08) { bandReport(b, `${b.capt.name} fell at ${c.place}. What is left of the band makes its way home.`, 'bad'); for (const m of b.men) G.men.push(m); G.bands = G.bands.filter(x => x !== b); return; }
        for (const m of b.men.filter(m => m.wound < 2)) { m.battles++; m.xp += win ? 1 : 0; if (m.xp >= m.lvl * 3 && m.lvl < 5) { m.xp = 0; m.lvl++; } }
        if (dead.length) bandReport(b, `Lost at ${c.place}: ${dead.join(', ')}.`, 'bad'); }
      if (win && c.kind === 'debt') { const d = W.factions[c.debtor]; const l = (W.loans || []).find(x => x.id === c.loan); const paid = d && l && l.open ? Math.round(Math.min(l.amount, Math.max(0, d.coin))) : 0; if (l) { l.amount -= paid; if (l.amount <= 0) l.open = false; } if (d) { d.coin -= paid; A.L(d.name, FN).griev += 1.5; }
        const cut = Math.round(paid * .15); pf$().coin += cut; b.earned += cut; bandReport(b, `${c.title}: ${cap1(c.debtor)} paid ${money(paid)}. The house's cut, ${money(cut)}, sent home.`, 'good'); return; }
      if (win && c.kind === 'smuggle' && r() < c.caught) { A.L(c.holder, FN).griev += 2; warmFaction(c.holder, -2); bandReport(b, `Toll-keepers of ${c.holder} caught the band's crates at ${c.place}. No pay, and ${c.holder} know whose men they were.`, 'bad'); return; }
      if (win) { let pay = c.kind === 'escort' ? Math.round(150 + (c.days || 3) * Math.min(Math.max(3, b.men.length + 1), 12) * 16 + E * 15) : c.pay; if (c.guild) { const gd = guilds().find(x => x.name === c.guild); if (gd) { gwarm(gd, 1); pay = Math.min(pay, Math.max(0, gpurse(gd))); gd.coin -= pay; } } if (emp) { pay = Math.min(pay, Math.max(0, emp.coin)); emp.coin -= pay; A.L(emp.name, FN).trust += .4; warmHouse(P(c.giver) || P(emp.leader), 1); }
        pf$().coin += pay; b.earned += pay; b.morale = clamp(b.morale + 6, 0, 100); fame(Math.max(0, Math.sqrt(E) * .4));
        const keep = G.battle; G.battle = { loot: 1, griev: 0, log: [] }; try { if (['beast', 'menace', 'bounty', 'raid', 'relic', 'feud', 'rescue', 'enforce', 'rivalco', 'warehouse'].includes(c.kind)) consequences(c, 'win'); } finally { G.battle = keep; }
        bandReport(b, `${c.title}: done. ${money(pay)} sent home.`, 'good'); }
      else { b.morale = clamp(b.morale - 12, 0, 100); if (emp) A.L(emp.name, FN).trust -= .3; bandReport(b, `${c.title}: beaten off. No pay.`, 'bad'); }

    }

    // ---- player inputs
    function act(type, arg) { G.halted = false; G.tl = []; tlPush(); act0(type, arg); tlPush({ end: true }); { const c0 = capP(); if (!G.over && (!c0 || c0.died)) checkCaptain(); } if (!G.over && G.state === 'camp' && !G.men.length && !G.bands.length && !(G.away || []).length && !pf$().places.length && pf$().coin < 100) { G.over = true; G.state = 'over'; feed('No swords left and no coin to hire more. The company is finished.', 'bad'); } if (!G.over && G.at && G.state === 'camp' && !G.events.length) { board(); pool(); } }
    function act0(type, arg) {
      if (G.over) return;
      G.actions.push([type, arg]);
      if (G.events.length) { if (type !== 'event') return; const ev = G.events.shift(); const ch = ev.choices[arg] || ev.choices[0]; resolveEvent(ev, ch); return; }
      switch (type) {
        case 'take': { if (G.state !== 'camp' || G.job) return; const c = board().find(x => x.id === arg); if (!c) return; if (!stillThere(c)) { G.boards[G.at] = G.boards[G.at].filter(x => x !== c); feed('Too late: someone has already seen to that.', 'company'); return; }
          G.boards[G.at] = G.boards[G.at].filter(x => x !== c);
          if (c.kind === 'garrison') { if (G.letters.length && crosses(30)) { G.boards[G.at].push(c); lettersDue(); return; } return garrison(c); }
          G.job = c; G.dest = { x: c.x, y: c.y, name: c.kind === 'delve' ? null : c.place };
          if (du(G.pos, c) <= 2.5 && c.kind !== 'escort' && c.kind !== 'smuggle') { if (!startEnc(c)) startBattle(c, foeName(c)); }
          else feed(`Took the contract: ${c.title}. ${c.kind === 'escort' ? 'The carts set out with you when you march.' : 'It is marked on your map.'}`);
          return; }
        case 'drop': if (G.job && G.state === 'camp') { const emp = W.factions[G.job.employer]; if (emp && !G.job.own && !G.job.self) A.L(emp.name, FN).trust -= .4; feed(`You gave up the contract: ${G.job.title}.`, 'bad'); G.job = null; G.dest = null; } return;
        case 'march': { if (G.state !== 'camp' || !Array.isArray(arg)) return; const [x, y, name] = arg; if (!isFinite(x) || !isFinite(y)) return; march(+x, +y, { name }); return; }
        case 'strike': { if (G.state !== 'camp' || !G.job || ['escort', 'smuggle', 'garrison'].includes(G.job.kind)) return; if (du(G.pos, G.job) > 2.5) return; if (!startEnc(G.job)) startBattle(G.job, foeName(G.job)); return; }
        case 'choose': if (G.state === 'prebattle' || G.state === 'turning') choose(arg); return;
        case 'done': if (G.state === 'result') { const B = G.battle; G.battle = null; G.state = 'camp';
          const encHandled = B && encAfterFight(B);
          if (G.encDays && G.state !== 'encounter') { const d = G.encDays; G.encDays = 0; advance(d); if (G.over) return; }
          if (encHandled) return;
          if (B && B.c.kind === 'garrison') { if (B.result !== 'withdrew' && B.result !== 'loss') { if (B.c.restDays) advance(B.c.restDays); if (G.over) return; if (B.result === 'partial') B.c.pay = Math.round(B.c.pay * .5); const pay = payOutQuiet(B.c); feed(`${B.c.title}: the month is out. Paid ${money(pay)}.`, 'good'); } G.job = null; }
          else advance(1); }
          return;
        case 'enc': if (G.state === 'encounter') encChoose(arg); return;
        case 'encleave': if (G.state === 'encounter' && G.enc) { const e = G.enc; G.encTries = G.encTries || {}; G.encTries[e.c.id] = (G.encTries[e.c.id] || 0) + 1; e.xp = []; encChronicle(e, false); G.enc = null; G.state = 'camp'; fame(-1); const emp = e.c.employer && W.factions[e.c.employer]; if (emp && !e.c.own && !e.c.self) A.L(emp.name, FN).trust -= .2; feed(`${e.title}: you turned back. Word gets about.`, 'company'); if (G.encDays) { const d = G.encDays; G.encDays = 0; advance(d); } } return;
        case 'steward': if (Array.isArray(arg)) setSteward(arg[0], arg[1]); return;
        case 'holdstrat': if (Array.isArray(arg) && HSTRATS[arg[1]] && pf$().places.includes(arg[0])) { holdOf(arg[0]).strat = arg[1]; feed(`${arg[0]} will be run the ${arg[1]} way.`, 'company'); } return;
        case 'bandstrat': if (Array.isArray(arg) && STRATS[arg[1]]) { const b = G.bands.find(x => x.id === arg[0]); if (b) { b.strat = arg[1]; bandReport(b, `Orders: ${STRATS[arg[1]].split(':')[0].toLowerCase()}.`); } } return;
        case 'swear': if (G.state === 'camp') swear(arg); return;
        case 'raise': if (G.state === 'camp') raise(arg); return;
        case 'letter': if (G.state !== 'camp' || G.battle) return; if (Array.isArray(arg)) { answer(arg[0], +arg[1]); if (!G.letters.length) G.halted = false; } return;
        case 'band': if (G.state === 'camp' && Array.isArray(arg)) formBand(arg[0], arg[1] || []); return;
        case 'recall': recall(arg); return;
        case 'rest': if (G.state === 'camp') { const dd0 = arg === 'heal' ? Math.min(40, Math.max(7, ...G.men.map(m => m.wound * 9))) : 7; if (G.letters.length && crosses(dd0)) { lettersDue(); return; } const d = arg === 'heal' ? Math.min(40, Math.max(7, ...G.men.map(m => m.wound * 9))) : 7; feed(`The company rested ${d} days and mended.`); advance(d, { rest: true }); } return;
        case 'labour': if (G.state === 'camp' && G.at && G.men.length) { if (G.letters.length && crosses(14)) { lettersDue(); return; } const earn = Math.round((G.men.reduce((s2, m) => s2 + wageDay(m), 0) + campUpDay()) * 14); pf$().coin += earn; feed(`The company hired out as watchmen and porters in ${G.at} for a fortnight: ${money(earn)}. Honest work: it pays the men's wages, and nothing more.`); advance(14, { rest: true }); } return;
        case 'explore': if (G.state === 'camp') { if (G.letters.length && crosses(5)) { lettersDue(); return; } explore(); } return;
        case 'hire': { if (G.state !== 'camp' || !G.at) return; const m = pool().find(x => x.id === arg); if (!m) return; const fee = signOn(m); if (pf$().coin < fee) return; pf$().coin -= fee;
          if (G.pools[G.at]) G.pools[G.at] = G.pools[G.at].filter(x => x !== m); G.vets = G.vets.filter(x => x !== m); delete m.metT; delete m.vet; m.joined = W.year; G.men.push(m);
          feed(`${m.name} (${PEOPLE_NAME[m.people]}, level ${m.lvl}) signed on for ${money(fee)} with kit.`); syncSim(); return; }
        case 'dismiss': { const m = G.men.find(x => x.id === arg); if (m && G.state === 'camp') { G.men = G.men.filter(x => x !== m); feed(`${m.name} was paid off and let go.`); syncSim(); } return; }
        case 'gear': if (G.state === 'camp' && G.at) buyGear(arg); return;
        case 'ungear': if (G.state === 'camp') dropGear(arg); return;
        case 'service': if (G.state === 'camp') service(arg); return;
        case 'drill': if (G.state === 'camp') { if (G.letters.length && crosses(30)) { lettersDue(); return; } drill(); } return;
        case 'gift': if (G.state === 'camp' && Array.isArray(arg)) gift(arg[0], arg[1]); return;
        case 'build': if (G.state === 'camp') build(arg); return;
        case 'trove': if (G.state === 'camp' && Array.isArray(arg)) troveDo(arg[0], arg[1]); return;
      }
    }

    // ---- what the screen shows
    function view() {
      const f = pf$(), c = capP(); const town = G.at && W.places[G.at]; const hf = town && W.factions[town.holder];
      const kids = c ? c.children.map(P).filter(k => k && !k.died) : [];
      const B = G.battle;
      return {
        when: when(), year: W.year, season: SEASON[W.season].toLowerCase(), day: Math.min(G.day, SEASON_DAYS - 1) + 1, T: G.T, coin: f.coin, men: G.men.length, fit: fighters().length, morale: Math.round(G.morale), renown: G.renown, power: power(),
        wagesDay: Math.round(wagesDay()), upkeepDay: Math.round(upkeepDay()), state: G.state, over: G.over, owed: G.owed, speed: speed(G.job && G.job.kind === 'escort'),
        company: cname, cap: c && { name: A.full(c), age: A.age(c), people: PEOPLE_NAME[c.people], sex: c.sex, lvl: capLvl(), spouse: c.spouse && P(c.spouse) ? { name: A.full(P(c.spouse)), age: A.age(P(c.spouse)), died: !!P(c.spouse).died } : null },
        kids: kids.map(k => ({ name: A.full(k), age: A.age(k), sex: k.sex, adult: A.age(k) >= A.PEOPLES[k.people].adult })), generation: G.generation || 1,
        land: f.places.map(pn => ({ name: pn, size: W.places[pn].size })), liege: f.liege || null,
        pos: G.pos, terrain: terrainName(G.pos), dest: G.dest, lastTrip: G.lastTrip,
        at: town ? { name: G.at, holder: town.holder || 'no one', size: town.size, people: town.people, walls: town.walls || 0, leader: hf && P(hf.leader) ? A.full(P(hf.leader)) : null, landmarks: (W.landmarks || []).filter(l => l.place === G.at && l.state !== 'ruined').map(l => l.name), ours: f.places.includes(G.at) } : null,
        board: G.at && G.state === 'camp' ? (G.boards[G.at] || []).map(c => ({ ...c, risk: c.E ? risk(c.E, c.ally) : 'easy', giverFeel: c.giver ? feeling(opinion(P(c.giver))) : null })) : [], job: G.job && { ...G.job, daysLeft: G.job.until - G.T, here: du(G.pos, G.job) <= 2.5 },
        pool: G.at && G.state === 'camp' ? (G.pools[G.at] || []).concat(G.vets.filter(v => G.T - v.metT <= 120)).map(m => ({ ...m, wage: wageDay(m), fee: signOn(m) })) : [], roster: G.men.map(m => ({ ...m, wage: wageDay(m) })), traits: TRAITS, peoples: PEOPLE_NAME,
        battle: B && { title: B.c.title, foe: B.foe, E: B.E, P0: B.P0, ctx: B.ctx, round: B.round, rounds: B.rounds, log: B.log, result: B.result, opts: B.opts, risk: risk(B.E, B.ally), now: Math.round(power() + (B.ally || 0) * (B.allyMul ?? 1)), enemyLeft: Math.max(0, B.EH / B.EH0) },
        letters: G.letters.map(L => ({ id: L.id, kind: L.kind, title: L.title, text: L.text, came: L.came, who: L.who && personView(P(L.who)), choices: L.choices.map(c => c.label) })), seasonLeft: SEASON_DAYS - G.day - 1,
        enc: G.state === 'encounter' && G.enc ? encView(G.enc) : null, govern: holdView(), chron: (G.chron || []).slice(0, 20), capSkills: capP() ? skillsOf(capP()) : null, strats: STRATS, skillNames: SKN,
        canSplit: canSplit(), bands: G.bands.map(b => ({ id: b.id, name: b.name, strat: b.strat || 'balanced', captSkills: skillsOf(b.capt), capt: b.capt, men: b.men.map(m => ({ name: m.name, lvl: m.lvl, wound: m.wound })), pos: bandPos(b), task: b.task, job: b.job && b.job.title, power: bandPow(b), log: b.log.slice(0, 6), earned: b.earned, morale: Math.round(b.morale), caution: b.caution < .8 ? 'careful' : b.caution > 1 ? 'bold' : 'steady' })),
        minor: [...guilds().map(gd => ({ name: gd.name, kind: GKIND[gd.kind] || gd.kind, halls: gd.halls.filter(h => W.places[h]), members: (gd.members || []).length, head: gd.head && P(gd.head) ? personView(P(gd.head)) : null, opinion: +grep(gd).toFixed(1), rival: gd.rivalOf || null, why: gd.why || null })),
          ...landless().map(lf => ({ name: lf.name, kind: 'landless people', halls: [], members: lf.size, head: personView(P(lf.leader)), opinion: +opinion(P(lf.leader)).toFixed(1) }))],
        realm: realmState(), fameMul: +fameMul().toFixed(2), labourEarn: G.at && G.men.length ? Math.round((G.men.reduce((s2, m) => s2 + wageDay(m), 0) + campUpDay()) * 14) : 0, feuds: (G.feuds || []).map(fd => ({ ...fd })), host: G.host ? { ...G.host } : null, refusals: (G.refusals || []).length, townUpkeep: Math.round(townUpDay()), duesShare: 28,
        powers: Object.values(W.factions).filter(x => !x.gone && x.name !== FN && x.places.length).map(x => ({ name: x.name, leader: personView(P(x.leader)), families: familiesOf(x), news: factionNews(x) })),
        event: G.events[0] || null, notice: G.notice || null, tl: G.tl || [], feed: G.feed, milestones: G.milestones, deeds: G.deeds,
        gear: Object.entries(GEAR).map(([k, g]) => ({ k, name: g.name, lvl: G.gear[k], cost: gearCost(k), day: g.day ? g.day[G.gear[k]] || 0 : 0, now: G.gear[k] ? g.what[G.gear[k] - 1] : 'none', nextName: G.gear[k] < 3 ? g.what[G.gear[k]] : null, eff: g.eff, kit: !!g.kit })),
        used: Object.fromEntries(['feast', 'healer', 'rumours'].map(k => [k, G.used[k] != null && G.T - G.used[k] < 7])), wounded: G.men.filter(m => m.wound).length,
        prices: { feast: 3 * G.men.length + 5, healer: 25 * G.men.filter(m => m.wound).length, rumours: 6, drill: 17 * 30 + 2 * G.men.length * 30 },
        holds: town && f.places.includes(G.at) ? Object.entries(HOLD).map(([k, h]) => { const n = k === 'walls' ? Math.min(3, town.walls || 0) : (G.builds[G.at] || {})[k] || 0; return { k, name: h.name, n, max: h.max, cost: n < h.max ? holdCost(k, G.at, n) : null, eff: h.eff, up: h.up }; }) : null,
        trove: G.trove, drillHall: !!town && ((W.landmarks || []).some(l => l.place === G.at && ['arena', 'college'].includes(l.kind) && l.state !== 'ruined') || !!((G.builds[G.at] || {}).barracks && f.places.includes(G.at))),
        places: live().map(p => ({ name: p.name, x: p.x, y: p.y, holder: p.holder, size: p.size, people: p.people, coast: !!p.coast, tier: p.size >= 6000 ? 'great' : p.size >= 3000 ? 'large' : p.size >= 900 ? 'town' : 'village', ours: p.holder === FN })),
        sites: [
          ...G.bands.map(b => { const q = bandPos(b); return { name: b.name, x: q.x, y: q.y, type: 'camp', hostile: false, band: true }; }),
          ...G.sites.map(s => ({ name: s.name, x: s.x, y: s.y, type: s.beasty ? 'den' : 'delve', cleared: !!s.cleared, hostile: !s.cleared, ours: true })),
          ...W.beasts.filter(b => !b.dead && b.lair && W.places[b.lair]).map(b => { const t = W.places[b.lair], a = h01(b.id, 'b') * 6.28; return { name: (b.name || b.kind), x: t.x + Math.cos(a) * 1.8, y: t.y + Math.sin(a) * 1.8, type: 'den', hostile: true, beast: b.tier, lair: b.lair }; }),
          ...(W.menaces || []).filter(m => !m.end && P(m.id) && !P(m.id).died && m.home && W.places[m.home]).map(m => { const t = W.places[m.home], a = h01(m.id, 'm') * 6.28; return { name: A.full(P(m.id)) + "'s band", x: t.x + Math.cos(a) * 1.6, y: t.y + Math.sin(a) * 1.6, type: 'camp', hostile: true, menace: m.kind, home: m.home }; }),
        ],
        factions: Object.values(W.factions).filter(x => !x.gone && x.name !== FN).map(x => ({ name: x.name, people: PEOPLE_NAME[x.people] || x.people, towns: x.places.length, trust: +(A.peek(x.name, FN).trust ?? 3).toFixed(1), griev: +(A.peek(x.name, FN).griev || 0).toFixed(1) })),
      };
    }
    function plan(x, y) { // how far and how long, before marching
      const to = { x, y }; if (!isLand(to)) return { water: true }; const p = findPath(G.pos, to); if (!p) return { none: true };
      const escort = G.job && G.job.kind === 'escort'; return { miles: Math.round(p.dist), days: daysFor(p.miles, escort), terrain: terrainName(to), place: placeAt(to), threat: threatNear(to) };
    }

    board(); pool();
    feed(`${A.full(cap)} raised ${cname} at ${G.at}: eight swords, ${money(pf.coin)}, and no name yet.`, 'good');
    deed(`${A.full(cap)} raised a company of swords at ${G.at}, ${cname}.`, 3);
    return { act, view, plan, G, W, money };
  }
  root.SellswordGame = Game;
  root.sellMoney = n => { n = Math.max(0, n); if (n > 0 && n < 1) return Math.round(n * 10) + ' bits'; const c = Math.round(n); return c.toLocaleString('en-US') + (c === 1 ? ' coin' : ' coins'); };
  if (typeof module !== 'undefined') module.exports = Game;
})(typeof window !== 'undefined' ? window : globalThis);
