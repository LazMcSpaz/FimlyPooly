// Sellsword Company: the game layer on top of the people sim (game mode).
// The sim keeps running the island; the player leads a landless company of swords, takes contracts drawn from what is
// actually happening (beasts, villains, grudges, stolen relics), and can rise to a house with land and heirs.
// Every player input goes through act(), which logs it, so a save is just the seed plus the list of inputs.
(function (root) {
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const SEASON = ['', 'Spring', 'Summer', 'Autumn', 'Winter'];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const PEOPLE_TRAIT = { Roduro: 'steady', Horaro: 'brute', Qotiro: 'scout', Tadoro: 'medic' };
  const TRAITS = {
    steady: 'keeps their nerve (never deserts)', brute: 'hits hard (+25% in a fight)', scout: 'sees ambushes coming',
    medic: 'patches the wounded (faster healing)', archer: 'opens every fight with a volley',
  };
  const PEOPLE_NAME = { Roduro: 'Roduro', Horaro: 'Horaro', Qotiro: 'Qotiro', Tadoro: 'Ṭaḍoro' };
  const fmt = n => Math.round(n).toLocaleString('en-US');

  function Game(A, opts) {
    const W = A.W, P = A.P;
    const R = opts.render; // one-fact renderer from words.js
    const rng = mulberry((opts.seed * 7919 + 17) >>> 0);
    const r = () => rng();
    const pick = a => a[Math.floor(r() * a.length)];
    const G = {
      seed: opts.seed, turn: 0, actions: [], state: 'camp', feed: [], events: [], board: [], pool: [], job: null, battle: null,
      renown: 0, morale: 60, men: [], gear: { armour: 0, weapons: 0, horses: 0, surgeon: 0, scouts: 0, banner: 0 }, sites: [], trove: [], known: {}, vets: [], builds: {}, used: {}, gifts: {}, nid: 1, deeds: 0, at: null, startYear: W.year, lastFact: W.facts.length, milestones: {}, over: false,
    };
    const cname = opts.company || 'the Red Lantern Company';
    const short = cname.replace(/^the /, '').replace(/ Company$/, '');
    const when = () => `${SEASON[W.season]} ${W.year}`;
    const feed = (text, kind) => { G.feed.unshift({ when: when(), text, kind: kind || 'company' }); if (G.feed.length > 160) G.feed.length = 160; };
    const deed = (text, size) => { A.fact({ verb: 'companyDeed', text, fac: FN, actor: G.cap, place: G.at, size: size || 3 }); };
    const live = () => Object.values(W.places).filter(p => p.holder && W.factions[p.holder] && !W.factions[p.holder].gone);
    const dist = (a, b) => { const x = W.places[a], y = W.places[b]; return Math.hypot(x.x - y.x, x.y - y.y); };
    const hm = () => 1 + .3 * ((G.gear && G.gear.horses) || 0); // horses carry the company further in a season
    const seasonsTo = (a, b) => a === b ? 0 : dist(a, b) <= 55 * hm() ? 1 : dist(a, b) <= 110 * hm() ? 2 : 3;
    const facOf = pn => W.factions[W.places[pn].holder];

    // ---- the company and its captain
    const FN = cname;
    const towns = live().sort((a, b) => b.size - a.size);
    G.at = (towns.find(t => t.people === opts.people) || towns[0]).name;
    const PP = A.PEOPLES[opts.people];
    const cap = A.makePerson({ people: opts.people, faction: FN, place: G.at, house: 'of the ' + short, sex: opts.sex || 'M', born: W.year - PP.adult - 4 - Math.floor(r() * 6), role: 'head', name: opts.name || undefined, coin: 0, estate: 0, retainers: 8 });
    G.cap = cap.id; G.founder = cap.id;
    const pf = { name: FN, people: opts.people, gov: 'sole', places: [], tax: 8, food: 3, grain: 100, coin: 8000, goals: [], leader: cap.id, council: [], size: 9, wars: new Set(), withheld: {}, player: true, foundedY: W.year };
    W.factions[FN] = pf; cap.offices.push('leader');
    const pf$ = () => W.factions[FN];
    const capP = () => P(G.cap);

    function newMan(people, lvl) {
      const tr = r() < .45 ? PEOPLE_TRAIT[people] : r() < .5 ? 'archer' : null;
      const m = { id: 'm' + G.nid++, name: A.newName(people), people, lvl, xp: 0, wound: 0, trait: tr, joined: W.year, battles: 0 };
      m.wage = wageOf(m); return m;
    }
    const wageOf = m => 100 + 80 * m.lvl;
    for (let i = 0; i < 8; i++) G.men.push(newMan(r() < .6 ? opts.people : pick(Object.keys(A.PEOPLES)), r() < .3 ? 2 : 1));

    const fighters = () => G.men.filter(m => m.wound < 2);
    const manPow = m => (1 + .5 * (m.lvl - 1)) * (m.wound === 1 ? .5 : 1) * (m.trait === 'brute' ? 1.25 : 1);
    const capLvl = () => 1 + Math.min(4, Math.floor(G.renown / 20));
    function power() { return fighters().reduce((s, m) => s + manPow(m), 0) * (.7 + G.morale / 200) * (1 + .05 * capLvl()) * (1 + .15 * G.gear.weapons); }
    function fame(n) { G.renown += Math.round(n * (n > 0 ? 1 + .2 * G.gear.banner : 1)); }
    const gearUp = () => G.men.length * (G.gear.armour + G.gear.weapons + G.gear.horses) * 12 + (G.gear.surgeon + G.gear.scouts + G.gear.banner) * 150;
    const wages = () => G.men.reduce((s, m) => s + m.wage, 0);
    const has = t => G.men.some(m => m.trait === t && m.wound < 2) || (t === 'scout' && G.gear.scouts > 0) || (t === 'medic' && G.gear.surgeon > 0);
    const syncSim = () => { const c0 = capP(); if (c0 && !c0.died) { const fam = [c0, P(c0.spouse), ...c0.children.map(P)].filter(q => q && !q.died && !q.captive);
        for (const q of fam) if (q.faction !== FN && !q.menace) { if (q !== c0) feed(`${A.full(q)} came home to the house from ${q.faction}.`, 'ours'); q.faction = FN; }
        if (pf$().leader !== c0.id) { pf$().leader = c0.id; if (!c0.offices.includes('leader')) c0.offices.push('leader'); } }
      const p = capP(); if (p && !p.died) p.retainers = fighters().length; pf$().size = Math.max(pf$().size, 1); if (!pf$().places.length) pf$().size = G.men.length + 1; };

    // ---- the board: contracts drawn from the live world
    function risk(E) { const p = power(); const q = E / Math.max(1, p); return q < .6 ? 'easy' : q < 1 ? 'fair' : q < 1.6 ? 'hard' : 'deadly'; }
    const notHostile = fn => fn !== FN && W.factions[fn] && !W.factions[fn].gone && (A.peek(fn, FN).griev || 0) < 3;
    function genBoard() {
      const out = []; const here = G.at; const near = pn => seasonsTo(here, pn) <= (G.gear.scouts >= 2 ? 3 : 2);
      const add = c => { if (!c.own && c.employer !== FN && fighters().length < 4) return; if (c.employer === FN) { c.own = true; c.pay = 0; c.title = c.title.replace(/^Slay /, 'Rid your land of ').replace(/^Break /, 'Put down ').replace(/^Bring in /, 'Hunt down '); const esc = cap1(FN).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); c.desc = c.desc.replace(new RegExp(' ?' + esc + '[^.]*\\.'), '') + ' It is your land: no one will pay you, but your farms will thank you.'; }
        else { if (c.employer && !notHostile(c.employer)) return; if (c.employer && W.factions[c.employer].coin < c.pay) return; } if (G.renown < (c.min || 0)) return; c.id = 'c' + G.turn + '_' + out.length; c.travel = seasonsTo(here, c.place); c.risk = risk(c.E); out.push(c); };
      // beasts with a lair near
      for (const b of W.beasts.filter(b => !b.dead && b.lair && W.places[b.lair] && (near(b.lair) || G.known['b' + b.id]))) {
        const emp = facOf(b.lair); if (!emp) continue;
        const E = b.tier === 'legend' ? 160 + b.str * 4 : b.tier === 'great' ? b.str * 6 : b.str * 3;
        const nm = b.name || b.kind;
        add({ kind: 'beast', beast: b.id, enemy: 'beast', E, place: b.lair, employer: emp.name, pay: Math.round(E * 700), min: b.tier === 'legend' ? 60 : b.tier === 'great' ? 20 : 0,
          title: `Slay ${nm}`, desc: `${cap1(nm)} has made its lair near ${b.lair}. ${cap1(emp.name)} will pay to be rid of it.` });
      }
      // villains and their bands
      for (const m of (W.menaces || []).filter(m => !m.end)) {
        const p = P(m.id); if (!p || p.died || p.captive || !m.home || !W.places[m.home] || !near(m.home) || m.kind === 'reeve') continue;
        const emp = facOf(m.home); if (!emp || emp.name === p.faction && m.kind !== 'bandit') continue;
        const E = 4 + (p.retainers || 0) * 1.2 + (m.tier || 1) * 6;
        const what = { bandit: 'robs the roads', smuggler: 'runs goods past the tolls and knifes anyone who talks', cult: 'gathers a cult in the hills', necro: 'digs up the dead for workings', beasts: 'keeps beasts and sets them on the farms' }[m.kind] || 'preys on the farms';
        add({ kind: 'menace', menace: m.id, enemy: 'men', E, place: m.home, employer: emp.name, pay: Math.round(E * 800), min: (m.tier || 1) >= 3 ? 15 : 0,
          title: `Break ${A.full(p)}`, desc: `${A.full(p)} ${what} around ${m.home}, with ${p.retainers || 'a few'} followers. ${cap1(emp.name)} wants it ended.` });
      }
      // outlaws with a price on them
      for (const p of A.alive().filter(p => p.outlaw && !(W.menaces || []).some(m => m.id === p.id && !m.end) && p.place && W.places[p.place] && near(p.place))) {
        const emp = facOf(p.place); if (!emp || emp.name === p.faction) continue;
        const E = 3 + (p.retainers || 0);
        add({ kind: 'bounty', target: p.id, enemy: 'men', E, place: p.place, employer: emp.name, pay: Math.round(E * 900 + 1500), title: `Bring in ${A.full(p)}`, desc: `An outlaw hiding near ${p.place}. ${cap1(emp.name)} has put a price on them.` });
      }
      // old grudges: someone wants a raid on a rival's town
      const grudges = Object.entries(W.links).filter(([k, l]) => l.griev >= 4).map(([k, l]) => { const [a, b] = k.split('|'); return { a, b, g: l.griev }; })
        .filter(x => W.factions[x.a] && W.factions[x.b] && !W.factions[x.a].gone && !W.factions[x.b].gone && x.a !== FN && x.b !== FN && W.factions[x.b].places.length).sort((x, y) => y.g - x.g);
      let nraid = 0;
      for (const g of grudges) { if (nraid >= 1) break;
        const tf = W.factions[g.b]; const tp = tf.places.filter(near).sort((x, y) => dist(here, x) - dist(here, y))[0]; if (!tp) continue;
        const recent = (G.raided || {})[tp] || -99; const E = (6 + A.strength(tf) * .03) * (W.year - recent <= 2 ? 1.5 : 1); const loot = Math.round(E * 150);
        add({ kind: 'raid', target: g.b, enemy: 'men', E, place: tp, employer: g.a, pay: Math.round(E * 400), loot, min: 5,
          title: `Raid ${tp} for ${g.a.replace(/^the /, '')}`, desc: `${cap1(g.a)} have an old grudge against ${g.b}. Burn the outlying farms of ${tp} and carry off what you can. ${cap1(g.b)} will not forget who did it.` });
        nraid++; }
      // a relic held by the wrong hands
      for (const o of (W.objects || []).filter(o => o.kind === 'relic' && (!o.hidden || G.known['o' + o.id]) && o.origin && o.holderFac && o.origin !== o.holderFac && W.factions[o.origin] && !W.factions[o.origin].gone && W.factions[o.holderFac] && !W.factions[o.holderFac].gone && o.place && W.places[o.place] && near(o.place))) {
        const E = 10 + A.strength(W.factions[o.holderFac]) * .01;
        add({ kind: 'relic', relic: o.id, target: o.holderFac, enemy: 'men', E, place: o.place, employer: o.origin, pay: Math.round(E * 1100), min: 10,
          title: `Take back ${o.name}`, desc: `${cap1(o.holderFac)} keep ${o.name} at ${o.place}. ${cap1(o.origin)} want it home and will pay well. Its keepers will hold it against you.` });
      }
      // places the company has found for itself
      for (const st of G.sites.filter(x => !x.cleared && seasonsTo(here, x.town) <= 2)) {
        out.push({ id: 'c' + G.turn + '_s' + st.id, kind: 'delve', site: st.id, self: true, enemy: st.beasty ? 'beast' : 'men', E: st.E, place: st.town, pay: 0, travel: seasonsTo(here, st.town), risk: risk(st.E), title: `Delve into ${st.name}`, desc: `${cap1(st.what)}. ${st.who}. No one pays for this; whatever is down there is yours.` }); }
      // ordinary work: caravans and road trouble, so the board is never empty
      const hf = facOf(here);
      const dests = shuffle(live().filter(p => p.name !== here && seasonsTo(here, p.name) <= 2)).slice(0, 2);
      for (const d of dests) { const E = 4 + r() * 8;
        add({ kind: 'escort', enemy: 'men', E, place: d.name, employer: hf && hf.coin > 12000 ? hf.name : d.holder, pay: Math.round(1600 + seasonsTo(here, d.name) * 1300 + E * 150 + r() * 600), ambush: .4,
          title: `Guard a grain train to ${d.name}`, desc: `Carts of ${here} bound for ${d.name}. Pay on arrival. Bandits are known on that road.` }); }
      if (hf && hf.name !== FN) { const foes = Object.entries(W.links).filter(([k, l]) => l.griev >= 3 && k.endsWith('|' + hf.name)).map(([k]) => k.split('|')[0]).filter(n => W.factions[n] && !W.factions[n].gone && n !== FN);
        if (foes.length) { const foe = pick(foes); const E = 8 + A.strength(W.factions[foe]) * .012;
          add({ kind: 'garrison', enemy: 'men', E, place: here, employer: hf.name, foeFac: foe, pay: Math.round(2500 + E * 150), attack: .35, title: `Hold the walls of ${here}`, desc: `${cap1(hf.name)} fear a blow from ${foe} and want swords on the walls of ${here} for a season. Paid whether or not anyone comes.` }); } }
      if (out.filter(c => c.kind !== 'escort').length < 3 && hf) { const E = 6 + r() * 8; const kind = pick(['a Ridgehound pack', 'a band of deserters', 'reivers off the boats']);
        add({ kind: 'trouble', enemy: kind.startsWith('a R') ? 'beast' : 'men', E, place: here, employer: hf.name, pay: Math.round(E * 450), title: `Drive off ${kind}`, desc: `${cap1(kind)} has been troubling the farms around ${here}.` }); }
      return out.slice(0, 7);
    }
    function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    const cap1 = s => s ? s[0].toUpperCase() + s.slice(1) : s;

    function genPool() {
      const pl = W.places[G.at]; const bar = (G.builds[G.at] || {}).barracks && pf$().places.includes(G.at); const n = 2 + Math.floor(r() * 3) + (bar ? 2 : 0); const out = [];
      const now = W.year * 4 + W.season; G.vets = G.vets.filter(v => now - v.metT <= 4);
      for (let i = 0; i < n; i++) { const pe = r() < .7 && pl.people && A.PEOPLES[pl.people] ? pl.people : pick(Object.keys(A.PEOPLES)); const x = r(); const m = newMan(pe, (x < .65 ? 1 : x < .93 ? 2 : 3) + (bar && r() < .5 ? 1 : 0)); m.fee = 400 * m.lvl; out.push(m); }
      return out.concat(G.vets); // veterans met on the road wait about a year
    }

    // ---- the season turning over
    function endSeason(o) {
      o = o || {};
      // pay
      const due = wages() + gearUp() + holdUp(); const f = pf$();
      if (f.coin >= due) { f.coin -= due; G.morale = clamp(G.morale + 2, 0, 100); G.unpaid = 0; }
      else { const share = Math.max(0, f.coin); f.coin = 0; const short = 1 - share / due; G.unpaid = (G.unpaid || 0) + 1; G.morale = clamp(G.morale - Math.round(20 * short), 0, 100);
        feed(`You could not pay the company in full (${fmt(share)} of ${fmt(due)} silver). They grumble.`, 'bad');
        const leave = G.men.filter(() => r() < short * (.3 + .1 * G.unpaid) * (G.gear.banner ? .5 : 1)); for (const m of leave) quit(m, 'left over unpaid wages'); }
      G.morale = Math.max(G.morale, 10 * G.gear.banner);
      if (G.morale < 25 && G.gear.banner < 3) for (const m of G.men.filter(m => m.trait !== 'steady' && r() < .08)) quit(m, 'deserted; the company has lost heart');
      // heal
      const medic = (has('medic') ? .2 : 0) + .12 * G.gear.surgeon, rest = o.rest ? .4 : 0;
      for (const m of G.men) { if (m.wound === 1 && r() < .5 + rest + medic) m.wound = 0; else if (m.wound === 2 && r() < .3 + rest + medic) m.wound = 1; }
      if (o.rest) G.morale = clamp(G.morale + 6, 0, 100);
      holdSeason(); syncSim();
      // the world moves
      A.tick(); G.turn++;
      collectNews();
      checkCaptain();
      if (G.over) return;
      maybeEvents();
      G.board = genBoard(); G.pool = genPool();
      milestones();
    }
    function quit(m, why) { G.men = G.men.filter(x => x !== m); feed(`${m.name} ${why}.`, 'bad'); }

    function collectNews() {
      const fresh = W.facts.slice(G.lastFact); G.lastFact = W.facts.length;
      const ours = f => f.fac === FN || f.tfac === FN || f.actor === G.cap || f.target === G.cap || (P(f.target) && P(f.target).faction === FN);
      const shown = [];
      for (const f of fresh) { if (f.verb === 'companyDeed') continue; if (!ours(f) && ((f.size || 0) < 4 || f.quiet)) continue;
        const s = R(f); if (s) shown.push({ s, ours: ours(f) }); }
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
      if (!choices.length) { G.over = true; G.state = 'over'; feed('No one is left to lead the company. It breaks up.', 'bad'); return; }
      G.events.push({ kind: 'heir', title: 'Who leads now?', text: `The company needs a captain. ${kids.length ? 'Your house has grown children; the company also has its veterans.' : 'There is no grown heir of the house. A veteran must take the command.'}`, choices });
    }
    function takeHeir(ch) {
      const f = pf$(); let n;
      const okHeir = ch.heir && P(ch.heir) && !P(ch.heir).died && !P(ch.heir).captive && !P(ch.heir).menace;
      const okLt = ch.lt && G.men.some(x => x.id === ch.lt);
      if (!okHeir && !okLt) { feed('That choice is gone; the company must choose again.', 'bad'); checkCaptain(true); return; }
      if (ch.heir) { n = P(ch.heir); n.faction = FN; n.outlaw = false; }
      else { const m = G.men.find(x => x.id === ch.lt); G.men = G.men.filter(x => x !== m);
        n = A.makePerson({ people: m.people, faction: FN, place: G.at, house: 'of the ' + short, sex: r() < .5 ? 'F' : 'M', born: W.year - A.PEOPLES[m.people].adult - 6 - Math.floor(r() * 10), name: m.name, role: 'head', coin: 0, estate: 0, retainers: 0 }); }
      const old = capP(); if (old) old.offices = old.offices.filter(o => o !== 'leader');
      G.cap = n.id; f.leader = n.id; n.offices.push('leader'); n.role = 'head'; n.place = G.at;
      G.renown = Math.round(G.renown * (ch.heir ? .8 : .6)); G.generation = (G.generation || 1) + (ch.heir ? 1 : 0);
      if (ch.heir) G.milestones.heir = G.milestones.heir || when();
      feed(`${A.full(n)} takes command of ${cname}.`, 'good'); deed(`${A.full(n)} took command of ${cname}.`, 3);
    }

    // ---- offers that come to the company: marriage, land
    function maybeEvents() {
      const c = capP(); const f = pf$();
      const queued = k => G.events.some(e => e.kind === k);
      if (!c.spouse && !queued('marry') && G.renown >= 15 && A.age(c) < A.PEOPLES[c.people].life * .45 && r() < .18) {
        const cands = [];
        for (const fac of Object.values(W.factions).filter(x => !x.gone && x.name !== FN && x.places.length && (A.peek(x.name, FN).trust ?? 3) >= 4)) {
          for (const q of A.alive().filter(q => q.faction === fac.name && !q.spouse && q.sex !== c.sex && !q.offices.includes('leader') && !q.captive && !q.menace && !q.outlaw && A.age(q) >= A.PEOPLES[q.people].adult && A.age(q) < A.PEOPLES[q.people].life * .4)) cands.push({ q, fac });
        }
        if (cands.length) { const { q, fac } = pick(cands); const lead = P(fac.leader);
          G.events.push({ kind: 'marry', title: 'An offer of marriage', text: `${lead ? A.full(lead) + ' of ' + fac.name : cap1(fac.name)} offers ${A.full(q)} (${PEOPLE_NAME[q.people]}, ${A.age(q)}) in marriage to the captain, with a dowry of ${fmt(2000 + G.renown * 60)} silver. It would bind your house to theirs.`,
            choices: [{ label: 'Accept', marry: q.id, fac: fac.name }, { label: 'Decline politely', no: true }] }); }
      }
      if (!f.places.length && !queued('land') && G.renown >= 30) {
        const pats = Object.values(W.factions).filter(x => !x.gone && x.name !== FN && x.places.length >= 2 && (A.peek(x.name, FN).trust ?? 3) >= 6);
        if (pats.length && r() < .3) { const pat = pick(pats); const srt = [...pat.places].filter(x => x !== pat.places[0]).sort((a, b) => W.places[a].size - W.places[b].size); const pn = (G.renown >= 80 && srt.length > 1 ? srt[1] : srt[0]) || pat.places[pat.places.length - 1];
          G.events.push({ kind: 'land', title: 'A grant of land', text: `${cap1(pat.name)} have watched your company's work. They offer you ${pn} to hold in their name: its farms and taxes yours, your swords theirs when they call.`,
            choices: [{ label: `Take ${pn}`, land: pn, from: pat.name }, { label: 'Stay free', no: true }] }); }
      }
      if (!G.events.length && G.state === 'camp') { const foes = Object.values(W.factions).filter(x => !x.gone && x.name !== FN && x.places.length && (A.peek(x.name, FN).griev || 0) >= 6);
        if (foes.length && r() < .12) { const foe = pick(foes); const E = 6 + A.strength(foe) * .02;
          G.events.push({ kind: 'revenge', title: 'Old debts', text: `Men of ${foe.name} have come looking for ${cname}. They remember what you did. They will be on you by nightfall.`, choices: [{ label: 'Stand and fight', fight: foe.name, E }, { label: `Pay them off (${fmt(E * 300)} silver)`, pay: foe.name, E }, { label: 'Break camp and run', run: foe.name }] }); } }
      if (G.unpaid >= 2 && G.men.length) G.events.push({ kind: 'note', title: 'Trouble in the ranks', text: 'Two seasons without full pay. Take paying work soon or the company will melt away.', choices: [{ label: 'Understood', no: true }] });
    }
    function resolveEvent(ev, ch) {
      if (ev.kind === 'heir') return takeHeir(ch);
      if (ch.no) return;
      const c = capP(), f = pf$();
      if (ch.fight) { startBattle({ kind: 'revenge', title: `Revenge of ${ch.fight.replace(/^the /, '')}`, enemy: 'men', E: ch.E, place: G.at, foeFac: ch.fight, pay: 0 }, ch.E, `the men of ${ch.fight}`, false); return; }
      if (ch.pay) { const amt = Math.round(ch.E * 300); if (f.coin >= amt) { f.coin -= amt; W.factions[ch.pay].coin += amt; A.L(ch.pay, FN).griev = Math.max(0, A.L(ch.pay, FN).griev - 3); feed(`You paid ${ch.pay} ${fmt(amt)} silver to settle the grudge.`, 'company'); return; }
        feed(`You could not raise the silver. They attack.`, 'bad'); return startBattle({ kind: 'revenge', title: `Revenge of ${ch.pay.replace(/^the /, '')}`, enemy: 'men', E: ch.E, place: G.at, foeFac: ch.pay, pay: 0 }, ch.E, `the men of ${ch.pay}`, false); }
      if (ch.run) { G.morale = clamp(G.morale - 10, 0, 100); G.renown = Math.max(0, G.renown - 3); for (const m of G.men.filter(() => r() < .15)) if (m.wound < 2) m.wound++; feed(`The company slipped away from the men of ${ch.run} in the dark, leaving some kit behind.`, 'bad'); return; }
      if (ch.marry) { const q = P(ch.marry); if (!q || q.died || q.spouse || c.spouse || q.sex === c.sex || q.faction !== ch.fac) { feed('The match fell through before the wedding.', 'bad'); return; }
        c.spouse = q.id; q.spouse = c.id; q.faction = FN; q.place = G.at; A.L(ch.fac, FN).trust += 1.5; A.L(FN, ch.fac).trust += 1.5;
        const dowry = 2000 + G.renown * 60; const from = W.factions[ch.fac]; const d = Math.min(dowry, from.coin); from.coin -= d; f.coin += d; fame(5);
        feed(`${A.full(c)} married ${A.full(q)} of ${ch.fac}. The dowry: ${fmt(d)} silver.`, 'good'); deed(`${A.full(c)} of ${cname} married ${A.full(q)} of ${ch.fac}.`, 4);
        G.milestones.married = G.milestones.married || when(); }
      if (ch.land) { const from = W.factions[ch.from]; if (!from || !from.places.includes(ch.land) || f.places.length) { feed('The grant came to nothing; the town changed hands first.', 'bad'); return; }
        A.giveLand(from, f, ch.land, 'grant'); f.grain = Math.max(f.grain, W.places[ch.land].size * 9); f.liege = from.name; G.at = ch.land; fame(10); A.L(from.name, FN).trust += 1;
        feed(`${cap1(from.name)} granted ${ch.land} to ${A.full(c)} and ${cname}. You hold land now.`, 'good'); deed(`${cap1(from.name)} granted ${ch.land} to ${A.full(c)} of ${cname}, to hold in their name.`, 5);
        G.milestones.land = G.milestones.land || when(); }
    }

    function milestones() {
      if (G.men.length >= 20) G.milestones.twenty = G.milestones.twenty || when();
      const c = capP(); if (c && c.children.some(k => P(k) && !P(k).died)) G.milestones.child = G.milestones.child || when();
    }

    // ---- battle
    const STANCE = { charge: { get out() { return 1.35 + .15 * G.gear.horses; }, inn: 1.2, label: 'Charge' }, hold: { out: .85, inn: .7, label: 'Hold the line' }, parley: { out: 1, inn: 1, label: 'Parley' } };
    function startBattle(c, E, foe, ambush) {
      G.battle = { c, E, EH: E * 2.5, EH0: E * 2.5, foe, beast: c.enemy === 'beast' && !ambush, ambush, P0: power(), round: 0, log: [], mods: { out: 1, inn: 1 }, dead: [], wounded: [] };
      G.state = 'prebattle';
    }
    function foeName(c) { if (c.kind === 'beast') { const b = W.beasts.find(b => b.id === c.beast); return b ? (b.name || b.kind) : 'the beast'; }
      if (c.kind === 'menace' || c.kind === 'bounty') { const p = P(c.menace || c.target); return p ? A.full(p) + "'s band" : 'the band'; }
      if (c.kind === 'delve') { const st = G.sites.find(x => x.id === c.site); return st && st.beasty ? 'what dens there' : 'those holding it'; }
      if (c.kind === 'raid' || c.kind === 'relic') return `the guards of ${c.place}`; return c.title.replace(/^Drive off /, ''); }
    function round(st) {
      const B = G.battle; B.round++;
      const P0 = power(); const out = (STANCE[st] || STANCE.hold).out * B.mods.out * (B.round === 1 && has('archer') ? 1.25 : 1); const inn = (STANCE[st] || STANCE.hold).inn * B.mods.inn * (B.round === 1 && B.ambush && !has('scout') ? 1.4 : 1);
      const hit = P0 * out * (.75 + r() * .5); const take = B.E * inn * (.75 + r() * .5) * (B.EH / B.EH0 * .6 + .4) * (1 - .08 * G.gear.weapons);
      B.EH -= hit; B.mods = { out: 1, inn: 1 };
      let pts = take / 5.5 * (B.beast ? 1.25 : 1) * (1 - .15 * G.gear.armour); let hurt = 0, died = 0;
      while (pts > 0) { if (pts < 1 && r() > pts) break; pts -= 1; const pool = fighters(); if (!pool.length) break; const m = pick(pool);
        if (m.wound === 0) { m.wound = 1; hurt++; } else if (r() < .45 - .1 * G.gear.surgeon) { G.men = G.men.filter(x => x !== m); B.dead.push(m.name); died++; } else { m.wound = 2; hurt++; } }
      const left = Math.max(0, B.EH / B.EH0);
      B.log.push(`Round ${B.round}: you ${hit > take ? 'gave more than you took' : 'took more than you gave'}. ${hurt ? hurt + ' wounded. ' : ''}${died ? died + ' killed. ' : ''}The enemy is ${left <= 0 ? 'broken' : left < .35 ? 'reeling' : left < .7 ? 'bloodied' : 'still strong'}.`);
      return { hit, take };
    }
    const lost = () => fighters().length === 0 || power() < G.battle.P0 * .3;
    function turning() {
      const B = G.battle;
      const T = B.beast ? [
        { text: `${cap1(B.foe)} turns on your flank.`, a: { label: 'Close ranks', eff: 'safe' }, b: { label: 'Go for its eyes', eff: 'gamble' } },
        { text: `${cap1(B.foe)} falls back toward its lair.`, a: { label: 'Follow it in', eff: 'press' }, b: { label: 'Smoke it out and wait', eff: 'safe' } },
        { text: `${cap1(B.foe)} is wounded and frenzied.`, a: { label: 'Finish it now', eff: 'press' }, b: { label: 'Spears up, let it come', eff: 'safe' } },
      ] : [
        { text: `Their leader pushes to the front of ${B.foe}.`, a: { label: 'Go for their leader yourself', eff: 'duel' }, b: { label: 'Hold the line', eff: 'safe' } },
        { text: 'Your left buckles under the press.', a: { label: 'Throw in the reserve', eff: 'press' }, b: { label: 'Pull back behind the hedge', eff: 'safe' } },
        { text: 'They fall back behind their carts.', a: { label: 'Chase them down', eff: 'press' }, b: { label: 'Let them go and hold the field', eff: 'letgo' } },
      ];
      B.turn = pick(T); G.state = 'turning';
    }
    function choose(which) {
      const B = G.battle; const opt = B.turn[which]; let instant = null;
      B.log.push(`You chose: ${opt.label}.`);
      if (opt.eff === 'safe') B.mods = { out: .8, inn: .6 };
      if (opt.eff === 'press') B.mods = { out: 1.4, inn: 1.3 };
      if (opt.eff === 'gamble') { if (r() < .5) { B.EH -= B.EH0 * .35; B.log.push('A spear finds its eye. It screams.'); } else { B.mods = { out: 1, inn: 1.6 }; B.log.push('It shakes the spears off and comes on.'); } }
      if (opt.eff === 'duel') { const odds = clamp(.4 + .08 * capLvl() + (power() / B.E - 1) * .2, .15, .85);
        if (r() < odds) { instant = 'win'; B.log.push('You cut down their leader; the rest throw down their weapons or run.'); if (r() < .25) { G.capWound = 2; B.log.push('You took a wound doing it.'); } }
        else { B.mods = { out: .8, inn: 1.3 }; B.log.push('Their leader beats you back.'); if (r() < .4) G.capWound = 2; if (r() < .07) { B.capDied = true; B.log.push('The captain fell in the fighting.'); } } }
      if (opt.eff === 'letgo') instant = 'partial';
      if (!instant) { for (let i = 0; i < 2 && !instant; i++) { round(B.stance === 'parley' ? 'hold' : B.stance); if (B.EH <= 0) instant = 'win'; else if (lost()) instant = 'loss'; }
        if (!instant) instant = B.EH < B.EH0 * .35 ? 'win' : B.EH < B.EH0 * .6 ? 'partial' : 'loss'; }
      finish(instant);
    }
    function fight(stance) {
      const B = G.battle; B.stance = stance;
      if (stance === 'withdraw') { B.log.push('You pull the company out before it comes to blows.'); return finish('withdrew'); }
      if (stance === 'parley') {
        const odds = clamp(.2 + (power() / B.E - 1) * .3 + G.renown / 200, .05, .85);
        if (B.c.kind !== 'raid' && B.c.kind !== 'relic' && r() < odds) { B.log.push('They hear your terms and lay down their weapons.'); return finish('yield'); }
        if ((B.c.kind === 'raid' || B.c.kind === 'relic') && r() < odds * .7) { B.log.push(B.c.kind === 'raid' ? 'The headmen of the farms buy you off with silver rather than see the fields burn.' : 'Its keepers decide it is not worth dying for, and hand it over.'); return finish('yield'); }
        B.log.push('They answer your herald with arrows.'); B.mods = { out: .9, inn: 1.3 };
      }
      round(stance === 'parley' ? 'hold' : stance);
      if (B.EH <= 0) return finish('win'); if (lost()) return finish('loss');
      turning();
    }
    function finish(res) {
      const B = G.battle, c = B.c, f = pf$(), cp = capP(); const emp = c.employer && W.factions[c.employer];
      B.result = res; G.state = 'result';
      for (const m of fighters()) { m.battles++; if (res !== 'withdrew' && res !== 'yield') { m.xp += 1 + (res === 'win' && B.E / Math.max(1, B.P0) > .8 ? 1 : 0); if (m.xp >= m.lvl * 3 && m.lvl < 5) { m.xp = 0; m.lvl++; m.wage = wageOf(m); B.log.push(`${m.name} has grown into a better soldier (level ${m.lvl}).`); } } }
      const payF = { win: 1, yield: 1, partial: .4, loss: 0, withdrew: 0 }[res];
      if (c.explore) {
        if (res === 'win' || res === 'yield' || res === 'partial') { const c2 = Math.round(B.E * 200); f.coin += c2; fame(1); G.morale = clamp(G.morale + 4, 0, 100); B.log.push(`You beat them off and took ${fmt(c2)} silver from their packs.`); }
        else if (res === 'loss') { G.morale = clamp(G.morale - 8, 0, 100); B.log.push('Your scouts ran for it.'); }
      } else if (c.kind === 'revenge') {
        if (res === 'win' || res === 'yield' || res === 'partial') { fame(Math.round(2 + B.E / 8)); G.morale = clamp(G.morale + 6, 0, 100); A.L(c.foeFac, FN).griev = Math.max(0, A.L(c.foeFac, FN).griev - 2); B.log.push(`The men of ${c.foeFac} are beaten off.`); deed(`${cname} beat off men sent by ${c.foeFac} to punish them.`, 3); }
        else { const lose = Math.round(f.coin * .3); f.coin -= lose; W.factions[c.foeFac] && (W.factions[c.foeFac].coin += lose); G.morale = clamp(G.morale - 12, 0, 100); G.renown = Math.max(0, G.renown - 3); B.log.push(`They take ${fmt(lose)} silver from your camp before they go.`); A.L(c.foeFac, FN).griev = Math.max(0, A.L(c.foeFac, FN).griev - 3); }
      } else if (B.ambush) { // an ambush on the road: the escort still pays if you beat them off
        if (res === 'win' || res === 'yield' || res === 'partial') { B.log.push('The carts roll on.'); payOut(c, emp, 1); fame(2); G.at = c.place; }
        else { B.log.push('The carts are lost. No one pays for lost carts.'); G.renown = Math.max(0, G.renown - 2); G.at = c.place; }
      } else if (payF > 0) {
        payOut(c, emp, payF); G.morale = clamp(G.morale + (res === 'partial' ? 2 : 8), 0, 100); fame(Math.round((2 + Math.sqrt(B.E)) * payF * (c.kind === 'raid' ? .5 : 1))); if (res === 'win' || res === 'yield') consequences(c, res);
        if (res === 'partial') B.log.push(c.kind === 'menace' || c.kind === 'bounty' ? 'Your quarry got away. You are paid for the men you broke, not for the job.' : 'A half-done job; you are paid part.');
      } else if (res === 'loss') { G.morale = clamp(G.morale - 12, 0, 100); G.renown = Math.max(0, G.renown - 3); B.log.push('The company breaks and falls back. No pay.'); if (emp) A.L(emp.name, FN).trust -= .5; if (c.kind === 'menace') { const m = W.menaces.find(m => m.id === c.menace); if (m) m.wins = (m.wins || 0) + 1; } }
      else { G.renown = Math.max(0, G.renown - 2); if (emp) A.L(emp.name, FN).trust -= .3; }
      G.morale = Math.max(clamp(G.morale - 4 * B.dead.length, 0, 100), 10 * G.gear.banner);
      if (B.dead.length) B.log.push(`Fallen: ${B.dead.join(', ')}.`);
      if (B.capDied && cp) A.kill(cp, 'battle');
      else if (G.capWound) { B.log.push('The captain will carry the scar.'); G.capWound = 0; }
      B.payF = payF; G.job = null;
      if (!B.ambush) G.at = c.place;
      const pre = { win: 'won', yield: 'won without a fight', partial: 'half-won', loss: 'lost', withdrew: 'walked away from' }[res];
      feed(`${c.title}: ${pre}.${B.dead.length ? ' ' + B.dead.length + ' fell.' : ''}`, res === 'win' || res === 'yield' ? 'good' : res === 'loss' ? 'bad' : 'company');
    }
    function payOut(c, emp, k) { const f = pf$(); if (c.own || c.self) { if (c.own) G.battle.log.push('Your own people cheer you home.'); G.deeds++; return; } let pay = Math.round(c.pay * k); if (emp) { pay = Math.min(pay, Math.max(0, emp.coin)); emp.coin -= pay; A.L(emp.name, FN).trust += .6 * k; } f.coin += pay; G.battle.log.push(pay > 0 ? `Paid ${fmt(pay)} silver.` : 'They had nothing left to pay you with.'); G.deeds++; }
    function consequences(c, res) {
      const cp = capP(), B = G.battle; const cn = A.full(cp) + ' of ' + cname;
      if (c.kind === 'beast') { const b = W.beasts.find(b => b.id === c.beast); if (b && !b.dead) { if (A.EXT.slainBeast) A.EXT.slainBeast(b, cp); else b.dead = W.year; }
        deed(`${cn} slew ${b ? (b.name || b.kind) : 'a beast'} near ${c.place}, paid by ${c.employer}.`, b && b.tier !== 'lesser' ? 5 : 3);
        if (b && b.tier !== 'lesser') G.milestones.greatBeast = G.milestones.greatBeast || when(); }
      if (c.kind === 'menace' || c.kind === 'bounty') { const p = P(c.menace || c.target); const m = c.menace && W.menaces.find(m => m.id === c.menace);
        if (p && !p.died) { if (res === 'yield') { if (m && A.EXT.menaceEnd) A.EXT.menaceEnd(m, 'caught', p, false); p.outlaw = false; deed(`${cn} took ${A.full(p)} alive near ${c.place} and handed them to ${c.employer}.`, 4); }
          else { A.kill(p, cp.id); if (m && A.EXT.menaceEnd) A.EXT.menaceEnd(m, 'killed', p, false); deed(`${cn} broke the band of ${A.full(p)} near ${c.place} and killed them, paid by ${c.employer}.`, 4); } } }
      if (c.kind === 'raid') { const t = W.factions[c.target]; const loot = Math.min(c.loot, Math.max(0, t.coin)); t.coin -= loot; pf$().coin += loot; B.log.push(`Plunder: ${fmt(loot)} silver.`);
        (G.raided = G.raided || {})[c.place] = W.year; A.L(c.target, FN).griev += 3; A.L(c.target, c.employer).griev += 1.5; deed(`${cname}, hired by ${c.employer}, raided the farms of ${c.place} (${c.target}).`, 4); }
      if (c.kind === 'delve') { const st = G.sites.find(x => x.id === c.site); if (st) { st.cleared = when(); lootSite(st); deed(`${cname} went down into ${st.name} and came back up with what was there.`, 3); G.milestones.delve = G.milestones.delve || when(); } }
      if (c.kind === 'garrison') { A.L(c.foeFac, FN).griev += 1; deed(`${cname} beat raiders of ${c.foeFac} off the walls of ${c.place}.`, 3); }
      if (c.kind === 'relic') { const o = W.objects.find(o => o.id === c.relic); const e = W.factions[c.employer];
        if (o && e) { const old = o.holderFac; o.holderFac = e.name; o.holder = e.leader; o.place = e.places[0] || o.place; A.L(old, FN).griev += 4; deed(`${cname} took ${o.name} from ${old} at ${c.place} and brought it home to ${e.name}.`, 5); G.milestones.relic = G.milestones.relic || when(); } }
    }

    // ---- spending: gear, services, gifts, holdings
    const GEAR = {
      armour: { name: 'Armour', cost: [6000, 14000, 30000], per: true, what: ['Padded jacks', 'Mail shirts', 'Plate and mail'], eff: 'fewer wounds in a fight (-15% a level)' },
      weapons: { name: 'Weapons', cost: [6000, 14000, 30000], per: true, what: ['Good steel', 'Smith-made blades', 'Master-forged arms'], eff: '+15% fighting strength and their blows land less, each level' },
      horses: { name: 'Horses', cost: [8000, 18000, 36000], per: true, what: ['Pack mules', 'Riding horses', 'Warhorses'], eff: 'march further each season; harder charges' },
      surgeon: { name: 'Surgeon', cost: [4000, 10000, 22000], what: ['A bonesetter', 'A trained surgeon', 'A field hospital'], eff: 'faster healing, fewer deaths from wounds' },
      scouts: { name: 'Scouts', cost: [3000, 8000, 18000], what: ['Outriders', 'A scout troop', 'Eyes in every town'], eff: 'no ambush surprise; from level 2, work further off and more finds when exploring' },
      banner: { name: 'Banner', cost: [5000, 12000, 26000], what: ['A painted banner', 'A standard-bearer', 'A war-band with its own song'], eff: '+20% renown a level; heart never falls below 10 a level; fewer leave unpaid; at level 3 no one deserts' },
    };
    const HOLD = {
      walls: { name: 'Walls', cost: 20000, max: 3, eff: 'harder for the island to raid or take', up: 100 },
      granary: { name: 'Granary', cost: 12000, max: 2, eff: 'bigger harvests, fewer famines', up: 60 },
      market: { name: 'Market', cost: 25000, max: 2, eff: 'silver from trade every season', up: 0 },
      barracks: { name: 'Barracks', cost: 15000, max: 1, eff: 'more and better recruits here; drilling counts double', up: 100 },
      hall: { name: 'Great hall', cost: 30000, max: 1, eff: 'renown every season', up: 150 },
    };
    function holdUp() { let t = 0; for (const [pn, b] of Object.entries(G.builds)) if (pf$().places.includes(pn)) for (const [k, n] of Object.entries(b)) t += (HOLD[k].up || 0) * n; return t; }
    function holdSeason() { const f = pf$(); for (const pn of f.places) { const b = G.builds[pn] || {}; if (G.builds[pn]) b.walls = Math.min(3, W.places[pn].walls || 0); if (b.market) f.coin += Math.round((600 + W.places[pn].size * 1.2) * b.market); if (b.hall) fame(1); }
      const gb = Math.max(0, ...f.places.map(pn => (G.builds[pn] || {}).granary || 0)); f.grainBonus = .12 * gb; }
    function buyGear(k) { const g = GEAR[k]; if (!g) return; const lv = G.gear[k]; if (lv >= 3) return; const cost = g.cost[lv]; if (pf$().coin < cost) return; pf$().coin -= cost; G.gear[k]++; feed(`Bought: ${g.what[lv]} (${g.name.toLowerCase()} ${lv + 1}) for ${fmt(cost)} silver.`, 'company'); }
    function service(k) { const f = pf$(); const n = G.men.length; if (G.used[k] === G.turn) return;
      if (k === 'feast') { const c = 40 * n + 200; if (!n || f.coin < c) return; f.coin -= c; G.morale = clamp(G.morale + 15, 0, 100); feed(`You stood the company a feast in ${G.at} (${fmt(c)} silver). Spirits rose.`); }
      else if (k === 'healer') { const w = G.men.filter(m => m.wound); const c = 150 * w.length; if (!w.length || f.coin < c) return; f.coin -= c; for (const m of w) m.wound = Math.max(0, m.wound - 1); feed(`Healers of ${G.at} saw to ${w.length} wounded (${fmt(c)} silver).`); }
      else if (k === 'rumours') { const c = 300; if (f.coin < c) return; f.coin -= c; feed(`You bought drinks in ${G.at} and listened (${fmt(c)} silver).`); rumour(false); G.board = genBoard(); }
      else return;
      G.used[k] = G.turn; }
    function drill() { const f = pf$(); const c = 100 * G.men.length; if (f.coin < c || !G.men.length) return; f.coin -= c;
      const yard = (W.landmarks || []).some(l => l.place === G.at && ['arena', 'college'].includes(l.kind) && l.state !== 'ruined') || !!((G.builds[G.at] || {}).barracks && f.places.includes(G.at));
      for (const m of G.men) { m.xp += yard ? 2 : 1; if (m.xp >= m.lvl * 3 && m.lvl < 5) { m.xp = 0; m.lvl++; m.wage = wageOf(m); feed(`${m.name} came out of the drilling a better soldier (level ${m.lvl}).`); } }
      feed(`The company spent the season drilling${yard ? ', with a good yard and masters to hand' : ''} (${fmt(c)} silver).`); endSeason(); }
    function gift(fn, size) { const f = pf$(), t = W.factions[fn]; if (!t || t.gone || fn === FN) return; const c = size === 'big' ? 6000 : 2000; if (f.coin < c) return;
      const now = W.year * 4 + W.season; const past = (G.gifts[fn] && G.gifts[fn].t ? G.gifts[fn].t : []).filter(t => now - t < 4); const n = past.length; const gain = (size === 'big' ? 1.2 : .5) / (1 + n);
      f.coin -= c; t.coin += c; A.L(fn, FN).trust += gain; A.L(fn, FN).griev = Math.max(0, (A.L(fn, FN).griev || 0) - gain); G.gifts[fn] = { t: [...past, now] };
      feed(`You sent ${fn} a gift of ${fmt(c)} silver.${n ? ' They have had gifts from you within the year; it counts for less.' : ''}`); }
    function build(k) { const f = pf$(); const pn = G.at; const h = HOLD[k]; if (!h || !f.places.includes(pn)) return; const b = G.builds[pn] = G.builds[pn] || {};
      if (k === 'walls') b.walls = Math.min(h.max, W.places[pn].walls || 0);
      if ((b[k] || 0) >= h.max) return;
      const cost = h.cost * (1 + (b[k] || 0)); if (f.coin < cost) return; f.coin -= cost; b[k] = (b[k] || 0) + 1;
      if (k === 'walls') W.places[pn].walls = b[k];
      const what = k === 'walls' ? (b[k] > 1 ? 'stronger walls' : 'walls') : 'a ' + h.name.toLowerCase();
      feed(`You built ${what} at ${pn} (${fmt(cost)} silver).`, 'good'); deed(`${A.full(capP())} of ${cname} built ${what} at ${pn}.`, 3); }

    // ---- exploring: old works in the hills, caches, wanderers, and what people know
    const WORKNAME = { offering: 'the old offering-hollow', refuge: 'the old refuge', realmfort: 'the realm fort', royaltomb: 'the royal tomb', tidevault: 'the tide vault', earthfort: 'the earth-fort', gravehall: 'the grave hall', waystation: 'the waystation', archive: 'the archive', pens: 'the old pens', vault: 'the vault', tomb: 'the tomb', mine: 'the old mine', temple: 'the old temple' };
    function siteFrom(w) { const nm = (w.name || WORKNAME[w.kind] || 'the old ' + w.kind) + ' near ' + w.town; const beasty = r() < .35; const E = Math.round(6 + r() * 18 + (w.crude ? 0 : 6));
      return { id: 's' + G.nid++, work: w.id, town: w.town, name: nm, what: w.what || 'an old work, long left', who: beasty ? 'Something has made a den of it' : pick(['Robbers use it as a hideout', 'Squatters with blades hold it', 'Its old guardians are still at their posts', 'A cult meets there by night']), beasty, E }; }
    function lootSite(st) { const f = pf$(); const coin = Math.round(st.E * (300 + r() * 500)); f.coin += coin; G.battle.log.push(`You carried out ${fmt(coin)} silver in coin and plate.`);
      if (r() < .4) { const w = (W.works || []).find(x => x.id === st.work); const fac = w && Object.values(W.factions).find(x => !x.gone && x.name !== FN && x.people === w.people);
        const item = { id: 't' + G.nid++, name: pick(['a carved stone of the first days', 'a bronze crown, green with age', 'a book in the old lamp-writing', 'a sealed reliquary', 'a sword with a name cut in it', 'a cup of black glass']) + ' from ' + st.name.replace(/ near .*/, ''), value: Math.round(3000 + r() * 9000), fac: fac ? fac.name : null };
        G.trove.push(item); G.battle.log.push(`And something worth keeping: ${item.name}. (In your house's keeping.)`); }
      if (G.gear.weapons === 0 && r() < .2) { G.gear.weapons = 1; G.battle.log.push('Among the rust, a store of good arms. The company is better armed (weapons 1).'); } }
    function rumour(field) { // field: out exploring in person (finds things); otherwise only listening in a tavern
      const opts = [];
      const works = (W.works || []).filter(w => w.state !== 'inUse' && w.town && W.places[w.town] && seasonsTo(G.at, w.town) <= (field ? 1 : 2) && !G.sites.some(s => s.work === w.id));
      if (works.length) opts.push({ w: field ? 4 : 2, go: () => { const st = siteFrom(pick(works)); G.sites.push(st); feed(`${field ? 'Your scouts found' : 'A drinker told you of'} ${st.name}: ${st.what}. ${st.who}. (It is on your board now.)`, 'good'); } });
      const relics = (W.objects || []).filter(o => o.kind === 'relic' && o.hidden && !G.known['o' + o.id] && o.origin && o.holderFac && o.origin !== o.holderFac && W.factions[o.origin] && !W.factions[o.origin].gone);
      if (relics.length) opts.push({ w: 2, go: () => { const o = pick(relics); G.known['o' + o.id] = 1; feed(`Word is that ${o.name} is kept hidden by ${o.holderFac} at ${o.place}. ${cap1(o.origin)} would give a great deal to have it back.`, 'good'); } });
      const beasts = W.beasts.filter(b => !b.dead && b.lair && W.places[b.lair] && !G.known['b' + b.id] && seasonsTo(G.at, b.lair) > 2);
      if (beasts.length) opts.push({ w: 1.5, go: () => { const b = pick(beasts); G.known['b' + b.id] = 1; feed(`Travellers speak of ${b.name || b.kind} laired near ${b.lair}, far from here.`); } });
      if (field) { opts.push({ w: 2, go: () => { const c = Math.round(800 + r() * 3000 * (1 + .3 * G.gear.scouts)); pf$().coin += c; feed(`In a burned farmstead, a buried pot: ${fmt(c)} silver.`, 'good'); } });
        opts.push({ w: 1.5, go: () => { const pe = pick(Object.keys(A.PEOPLES)); const m = newMan(pe, 3 + (r() < .3 ? 1 : 0)); m.fee = 300; m.metT = W.year * 4 + W.season; G.vets.push(m); G.pool.push(m); feed(`On the road you met ${m.name}, a ${PEOPLE_NAME[pe]} sword of some years, looking for a company. (On your hiring list.)`, 'good'); } });
        opts.push({ w: G.gear.scouts ? .6 : 1.5, go: () => { const E = 5 + r() * 10; startBattle({ kind: 'trouble', title: 'Ambushed in the hills', enemy: 'men', E, place: G.at, employer: null, pay: 0, own: true, explore: true }, E, 'hill bandits', true); feed('Bandits fell on your scouting party.', 'bad'); } }); }
      opts.push({ w: field ? 1.5 : 2, go: () => feed(field ? 'Wet boots and sore feet; nothing worth the season.' : 'Nothing but old songs and complaints about the harvest.') });
      let x = r() * opts.reduce((a, o) => a + o.w, 0); for (const o of opts) { x -= o.w; if (x <= 0) return o.go(); } opts[opts.length - 1].go();
    }
    function explore() { feed(`The company ranged through the country around ${G.at}.`); rumour(true); if (G.state === 'prebattle') return; if (G.gear.scouts >= 2 && r() < .4) rumour(true); if (G.state === 'prebattle') return; endSeason(); }
    function trove(id, how) { const it = G.trove.find(t => t.id === id); if (!it) return; G.trove = G.trove.filter(t => t !== it);
      if (how === 'sell') { pf$().coin += it.value; feed(`Sold ${it.name} for ${fmt(it.value)} silver.`); return; }
      const fc = it.fac && W.factions[it.fac]; if (fc && !fc.gone) { A.L(it.fac, FN).trust += 2; fame(6); feed(`You gave ${it.name} to ${it.fac}, whose forebears made it. They will remember.`, 'good'); deed(`${cname} gave ${it.name} to ${it.fac}.`, 4); }
      else { pf$().coin += it.value; feed(`No one is left to give it to; you sold ${it.name}.`); } }

    // ---- player inputs
    function act(type, arg) {
      if (G.over && type !== 'noop') return;
      G.actions.push([type, arg]);
      if (G.events.length) { if (type !== 'event') return; const ev = G.events.shift(); const ch = ev.choices[arg] || ev.choices[0]; resolveEvent(ev, ch); return; }
      switch (type) {
        case 'take': { if (G.state !== 'camp') return; const c = G.board.find(x => x.id === arg); if (!c) return; G.job = c;
          const t = c.kind === 'escort' ? seasonsTo(G.at, c.place) : c.travel;
          G.state = 'travel'; for (let i = 0; i < t - 1 && !G.over; i++) endSeason(); G.state = 'camp';
          if (G.over) return;
          if (c.kind === 'garrison') { if (r() < c.attack) { startBattle(c, c.E, `raiders of ${c.foeFac}`, false); feed(`Raiders of ${c.foeFac} come against ${c.place} while you hold the walls.`, 'bad'); }
            else { G.battle = { c, log: ['No one came. A quiet season on the walls.'], dead: [] }; payOutQuiet(c); G.state = 'result'; G.battle.result = 'quiet'; G.job = null; feed(`${c.title}: a quiet season.`, 'good'); } }
          else if (c.kind === 'escort') { if (r() < c.ambush) { startBattle(c, c.E, 'bandits on the road', true); feed(`Bandits fall on the grain train on the road to ${c.place}.`, 'bad'); }
            else { G.battle = { c, log: ['The road was quiet. The carts arrived whole.'], dead: [] }; payOutQuiet(c); G.state = 'result'; G.battle.result = 'quiet'; G.at = c.place; G.job = null; feed(`${c.title}: done without trouble.`, 'good'); } }
          else startBattle(c, c.E, foeName(c), false);
          return; }
        case 'stance': if (G.state === 'prebattle') fight(arg); return;
        case 'turn': if (G.state === 'turning') choose(arg); return;
        case 'done': if (G.state === 'result') { G.battle = null; G.state = 'camp'; endSeason(); } return;
        case 'travel': { if (G.state !== 'camp' || !W.places[arg] || arg === G.at) return; const t = seasonsTo(G.at, arg); G.state = 'travel'; for (let i = 0; i < t && !G.over; i++) endSeason(); G.state = G.over ? 'over' : 'camp'; if (G.over) return; G.at = arg; feed(`The company marched to ${arg}.`); G.board = genBoard(); G.pool = genPool(); return; }
        case 'rest': if (G.state === 'camp') { feed('The company rested and mended.'); endSeason({ rest: true }); } return;
        case 'hire': { if (G.state !== 'camp') return; const m = G.pool.find(x => x.id === arg); if (!m || pf$().coin < m.fee) return; pf$().coin -= m.fee; G.pool = G.pool.filter(x => x !== m); G.vets = G.vets.filter(x => x !== m); delete m.fee; delete m.metT; m.joined = W.year; G.men.push(m); feed(`${m.name} (${PEOPLE_NAME[m.people]}, level ${m.lvl}) signed on.`); syncSim(); return; }
        case 'gear': if (G.state === 'camp') buyGear(arg); return;
        case 'service': if (G.state === 'camp') service(arg); return;
        case 'drill': if (G.state === 'camp') drill(); return;
        case 'explore': if (G.state === 'camp') explore(); return;
        case 'gift': if (G.state === 'camp' && Array.isArray(arg)) gift(arg[0], arg[1]); return;
        case 'build': if (G.state === 'camp') build(arg); return;
        case 'trove': if (G.state === 'camp' && Array.isArray(arg)) trove(arg[0], arg[1]); return;
        case 'dismiss': { const m = G.men.find(x => x.id === arg); if (m) { G.men = G.men.filter(x => x !== m); feed(`${m.name} was paid off and let go.`); syncSim(); } return; }
      }
    }
    function payOutQuiet(c) { const emp = W.factions[c.employer]; const f = pf$(); let pay = c.pay; if (emp) { pay = Math.min(pay, Math.max(0, emp.coin)); emp.coin -= pay; A.L(emp.name, FN).trust += .4; } f.coin += pay; G.battle.log.push(`Paid ${fmt(pay)} silver.`); fame(1); G.deeds++; G.morale = clamp(G.morale + 3, 0, 100); }

    // ---- what the screen shows
    function view() {
      const f = pf$(), c = capP();
      const town = W.places[G.at]; const hf = W.factions[town.holder];
      const kids = c ? c.children.map(P).filter(k => k && !k.died) : [];
      return {
        when: when(), year: W.year, season: W.season, coin: f.coin, men: G.men.length, fit: fighters().length, morale: G.morale, renown: G.renown, power: power(), wages: wages(), state: G.state, over: G.over,
        company: cname, cap: c && { name: A.full(c), age: A.age(c), people: PEOPLE_NAME[c.people], sex: c.sex, lvl: capLvl(), spouse: c.spouse && P(c.spouse) ? { name: A.full(P(c.spouse)), age: A.age(P(c.spouse)), died: !!P(c.spouse).died } : null },
        kids: kids.map(k => ({ name: A.full(k), age: A.age(k), sex: k.sex, adult: A.age(k) >= A.PEOPLES[k.people].adult })), generation: G.generation || 1,
        land: f.places.map(pn => ({ name: pn, size: W.places[pn].size })), liege: f.liege || null,
        at: { name: G.at, holder: town.holder || 'no one', size: town.size, people: town.people, leader: hf && P(hf.leader) ? A.full(P(hf.leader)) : null, landmarks: (W.landmarks || []).filter(l => l.place === G.at && l.state !== 'ruined').map(l => l.name) },
        board: G.board.map(b => ({ ...b, foe: undefined })), pool: G.pool, roster: G.men, traits: TRAITS, peoples: PEOPLE_NAME,
        battle: G.battle && { title: G.battle.c.title, foe: G.battle.foe, E: G.battle.E, P0: G.battle.P0, log: G.battle.log, result: G.battle.result, turn: G.battle.turn, beast: G.battle.beast, ambush: G.battle.ambush, risk: G.battle.E ? risk(G.battle.E) : null },
        gear: Object.entries(GEAR).map(([k, g]) => ({ k, name: g.name, lvl: G.gear[k], next: G.gear[k] < 3 ? g.cost[G.gear[k]] : null, now: G.gear[k] ? g.what[G.gear[k] - 1] : 'none', nextName: G.gear[k] < 3 ? g.what[G.gear[k]] : null, eff: g.eff, per: !!g.per })),
        upkeep: gearUp() + holdUp(), used: Object.fromEntries(Object.entries(G.used).map(([k, t]) => [k, t === G.turn])), wounded: G.men.filter(m => m.wound).length,
        holds: pf$().places.includes(G.at) ? Object.entries(HOLD).map(([k, h]) => { const n = k === 'walls' ? Math.min(3, W.places[G.at].walls || 0) : (G.builds[G.at] || {})[k] || 0; return { k, name: h.name, n, max: h.max, cost: n < h.max ? h.cost * (1 + n) : null, eff: h.eff, up: h.up }; }) : null,
        trove: G.trove, sites: G.sites.map(s => ({ name: s.name, town: s.town, cleared: s.cleared })),
        drillHall: (W.landmarks || []).some(l => l.place === G.at && ['arena', 'college'].includes(l.kind) && l.state !== 'ruined') || !!((G.builds[G.at] || {}).barracks && pf$().places.includes(G.at)),
        event: G.events[0] || null, feed: G.feed, milestones: G.milestones, deeds: G.deeds,
        map: live().map(p => ({ name: p.name, x: p.x, y: p.y, holder: p.holder, size: p.size, travel: seasonsTo(G.at, p.name), ours: p.holder === FN })),
        threats: { beasts: W.beasts.filter(b => !b.dead && b.lair && W.places[b.lair]).map(b => ({ name: b.name || b.kind, at: b.lair, tier: b.tier })), menaces: (W.menaces || []).filter(m => !m.end && P(m.id) && !P(m.id).died && m.home).map(m => ({ name: A.full(P(m.id)), at: m.home, kind: m.kind })) },
        factions: Object.values(W.factions).filter(x => !x.gone && x.name !== FN).map(x => ({ name: x.name, people: PEOPLE_NAME[x.people] || x.people, towns: x.places.length, trust: +(A.peek(x.name, FN).trust ?? 3).toFixed(1), griev: +(A.peek(x.name, FN).griev || 0).toFixed(1) })),
      };
    }

    G.board = genBoard(); G.pool = genPool();
    feed(`${A.full(cap)} raised ${cname} at ${G.at}: eight swords, ${fmt(pf.coin)} silver, and no name yet.`, 'good');
    deed(`${A.full(cap)} raised a company of swords at ${G.at}, ${cname}.`, 3);
    return { act, view, G, W };
  }
  root.SellswordGame = Game;
  if (typeof module !== 'undefined') module.exports = Game;
})(typeof window !== 'undefined' ? window : globalThis);
