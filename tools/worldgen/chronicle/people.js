const { danger } = require('./danger.js');
// Phase 2: people. Every lived-in place keeps its crowd as counts by job (automata: they work, eat, sleep, and fill the
// streets) and gets a handful of named people a player can talk to: whoever rules, the keepers of the places a visitor
// needs (inn, smithy, market, healer, shrine), the faction's people at a seat, and the people caught up in the feuds
// that touch the town (each with something they want done). Names come from Laz's naming lists (canon/names.json,
// copied from Gahturiyu-Sim assets/lang/names), shaped by each people's custom: Roduro add their house, Qotiro their
// latest deed (or a rank before their first), Horaro their mother's line, Ṭaḍoro their road.
// Sources: claude/society-economy.md (rulers by culture, eligibility), claude/naming.md, claude/leaders.md,
// claude/authored-world.md (named characters vs the crowd), claude/emergent-dialogue.md (people know only what they've heard).
// people(world) adds p.detail.named to every lived-in place and o.peopleIndex, and returns a list of problems.
const NAMES = require('./canon/names.json');
const LIFE = { Roduro: 150, Horaro: 100, Tadoro: 90, Qotiro: 60 }; /* rough lifespans (Laz, 2026-12-03) */
const TEMPER = { Roduro: ['patient', 'stubborn', 'careful', 'dry', 'proud', 'kind'], Qotiro: ['bold', 'fierce', 'devout', 'proud', 'restless', 'blunt'], Horaro: ['warm', 'easygoing',
  'guarded', 'generous', 'teasing', 'sad'], Tadoro: ['curious', 'quick', 'chatty', 'solitary', 'sly', 'cheerful'] };
const HOUSE = [['First', 'Long', 'Grey', 'Low', 'Ninth', 'Old', 'Deep', 'Moss', 'Ash', 'Broad', 'Still', 'High', 'Cold', 'Root', 'Seventh', 'Lichen'], ['Stone', 'Ring', 'Wall', 'Hearth',
  'Root', 'Door', 'Cairn', 'Roof', 'Arch', 'Step', 'Well']];
const DEED = ['Sea-crosser', 'Wall-breaker', 'Fire-keeper', 'Oath-holder', 'Gate-holder', 'Spear-breaker', 'Storm-walker', 'Brand-bearer', 'Hill-taker', 'Duel-ender', 'Ash-walker', 'Shield-splitter'];
const LINE = ['Reef', 'Kelp', 'Pearl', 'Shell', 'Tide', 'Foam', 'Long Swell', 'Grey Shoal', 'Low Water', 'Skreel Rock', 'Deep Lagoon', 'Wrack'];
function people(o) {
  let seed = (o.world || 1) * 104729 + 17; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pk = a => a[Math.floor(R() * a.length)];
  const usedNames = new Set(), problems = [], index = [];
  const live = o.places.filter(p => p.detail);
  const grudges = (o.hooks && o.hooks.grudges) || [];
  const fac = n => o.factions.find(f => f.name === n) || null;
  const cap = s => s[0].toUpperCase() + s.slice(1);
  function name(peo, g) { const L = NAMES[peo] || NAMES.Roduro; const pool = L.filter(x => x.g === g || x.g === 'Either');
    for (let i = 0; i < 40; i++) { const x = pk(pool); if (!usedNames.has(peo + x.n) || i > 30) { usedNames.add(peo + x.n); return x; } } return pk(pool); }
  function full(given, peo, g, p, role) { const G = cap(given.n);
    if (peo === 'Roduro') return `${G} of the ${pk(HOUSE[0])}-${pk(HOUSE[1])} House`;
    if (peo === 'Qotiro') return /priestess|war-chief|champion|captain|warrior/.test(role) || R() < .5 ? `${G} ${pk(DEED.filter(x => g === 'Female'
      || x !== 'Fire-keeper'))}` : `${G}, ${pk(['Third', 'Fourth', 'Fifth'])} Rung`;
    if (peo === 'Horaro') return `${G}, ${g === 'Female' ? 'daughter' : 'son'} of the ${pk(LINE)} Line`;
    const roads = o.places.filter(q => q.tier === 'great' || q.tier === 'large').map(q => q.name); return `${G} of the ${pk(roads.length ? roads : [p.name])} Road`; }
  function person(p, role, opt = {}) { const d = p.detail; const mix = Object.entries(d.mix);
    const majority = mix.find(([k]) => k !== 'Tadoro')[0]; const fp = opt.faction && fac(opt.faction);
      const facPeo = fp && ['Roduro', 'Qotiro', 'Horaro', 'Tadoro'].includes(fp.people) ? fp.people : null;
    let peo = opt.people || (opt.office ? (facPeo && facPeo !== 'Tadoro' ? facPeo : majority) : facPeo) || (() => { let r = R() * 100; for (const [k, v] of mix) { if ((r -= v) < 0) return k;
      } return mix[0][0]; })();
    if (/Ṭaḍoro|arbiter|exchanger/.test(role)) peo = 'Tadoro'; if (/^priest$|keeper of the Roduro/.test(role)) peo = 'Roduro';
    if (opt.minAge && opt.minAge > LIFE[peo] * .9) { const alt = Object.keys(LIFE).filter(k => LIFE[k] * .9 >= opt.minAge && mix.some(([m]) => m === k)).sort((a, b) => LIFE[a] - LIFE[b])[0];
      if (alt) peo = alt; else { role = role.replace('someone who saw it happen', 'someone whose grandmother saw it happen'); opt = { ...opt, minAge: null }; } }
    let g = opt.gender || (R() < .5 ? 'Female' : 'Male'); if (peo === 'Qotiro' && /priestess/.test(role)) g = 'Female'; /* Qotiro priestesses are always women (canon) */
    if (peo === 'Qotiro' && /ruler|high priestess/.test(role) && /priestess/.test(d.ruler)) g = 'Female';
    const given = name(peo, g), life = LIFE[peo];
      const band = opt.old || /eldest|elder|old |abbot|head of|retired/.test(role) ? [.62, .86] : /young|apprentice/.test(role) ? [.2, .32] : peo === 'Qotiro' ? [.32, .78] : [.2, .6];
    const age = Math.max(18, opt.minAge ? Math.min(Math.round(life * .9), opt.minAge + Math.round(R() * 10)) : 0, Math.round(life * (band[0] + R() * (band[1] - band[0]))));
    const x = { id: `${p.id}-n${(d.named || []).length}`, name: cap(given.n), full: full(given, peo, g, p, role), meaning: given.m, people: peo, gender: g, age, role, place: p.name,
      at: opt.at || null, faction: opt.faction || null, temper: pk(TEMPER[peo]),
      honour: (() => { const lo = /priest|shrine|eldest|elder|healer|arbiter|abbot/.test(role) ? 3 : /pirate|bandit|chief|quartermaster|sergeant|raider|slave/.test(role) || (fp
      && /underworld|pirates/.test((fp.slots || []).join())) ? 1 : 2, hi = lo === 1 ? 3 : 5; return lo + Math.floor(R() * (hi - lo + 1));
      })(), stance: null, ties: [], wants: opt.wants || null, knows: opt.knows || [], offers: opt.offers || ['talk'] };
    x.stance = STANCE(x, p); if (x.wants && !x.offers.includes('quest')) x.offers.push('quest'); (d.named = d.named || []).push(x); index.push(x); return x; }

  // what a town's ruler wants done, from the town's own trouble first: a dangerous site nearby, a claim on it, a costly supply, then its faction's need
  const HOSTILE = /necromancer|creature|bandits|robbers|deserters|witch|cult|smugglers|scavengers/;
  function townWant(p, seatF) { const d = p.detail, tier = { great: 4, large: 3, town: 2, village: 1 }[p.tier] || 1;
    const site = (o.sites || []).find(x => x.nearTown === p.name && HOSTILE.test(x.occupant.kind) && x.occupant.faction !== p.faction && !(seatF && x.occupant.faction === seatF.name)
      && !/underworld|pirates/.test(((seatF || {}).slots || []).join()));
    if (site && R() < .5) return { kind: site.occupant.kind === 'creature' ? 'clear' : 'drive out',
      text: `${site.occupant.kind === 'creature' ? 'kill or drive off' : 'drive out'} ${site.occupant.whoA || site.occupant.who} at ${site.name}, before someone else is taken`,
      where: site.name, reward: Math.round(danger(site).value * (.5 + .05 * tier) + R() * 10) };
    const disp = ((o.hooks && o.hooks.disputes) || []).find(x => x.place === p.name);
      if (disp) return { kind: 'find proof', text: `find proof that ${p.name} is theirs, not ${disp.claimant}'s`, where: p.name, reward: 25 * tier };
    const hard = d.sourced.find(x => x.risk || x.haul);
      if (hard) return { kind: 'escort', text: `see the next load of ${({ smithy: 'ironwork', market: 'market goods',
      milling: 'flour' })[hard.what] || hard.what} from ${hard.from} arrive safely in ${p.name}${hard.risk ? ', ' + hard.risk.replace('the route runs', 'since the route runs') : ''}`,
      where: hard.from, reward: 12 * tier + Math.round(hard.miles / 2) };
    const pres = seatF && ((o.hooks && o.hooks.pressures) || []).find(x => x.faction === seatF.name); const named = pres && [...o.places, ...(o.sites || [])].find(q => pres.needs.includes(q.name));
    if (pres && named) return { kind: 'faction', text: pres.needs, where: named.name,
      reward: named.occupant ? Math.round(danger(named).value * (.5 + .05 * tier) + 10 * (seatF.strength || 1)) : Math.round(25 * tier * (seatF.strength || 1) * .7) };
    if (site && !/underworld|pirates/.test(((seatF || {}).slots || []).join())) return { kind: 'drive out', text: `deal with ${site.occupant.whoA || site.occupant.who} at ${site.name}`,
      where: site.name, reward: Math.round(danger(site).value * (.45 + .05 * tier)) };
    return null; }
  const STANCE = (x, p) => { const t = x.temper, sell = /innkeeper|trader|smith|healer/.test(x.role), enclave = p.detail.site === 'stepped bowl';
    if (x.people === 'Roduro') return sell ? pk(['polite to anyone with coin, slower with anyone without',
      'treats a paying stranger like a neighbour']) : t === 'kind' ? 'polite to outsiders, and means it' : t === 'proud' ? 'courteous, and makes sure outsiders know their place' : t === 'stubborn' ? 'will not change an answer for any outsider' : t === 'patient' ? 'hears an outsider out, then decides slowly' : t === 'dry' ? 'answers outsiders in as few words as will do' : 'polite to outsiders, and slow to trust them';
    if (x.people === 'Qotiro') return enclave ? (/fierce|proud|blunt/.test(t) ? 'tests outsiders before speaking plainly' : 'speaks with outsiders only at the gate, unless they have proved themselves') : /fierce|proud|blunt/.test(t) ? 'expects to be looked down on, and answers it before it comes' : 'keeps to the Qotiro row, and is surprised to be spoken to'; if (x.people === 'Horaro') return t === 'guarded' ? 'warm to everyone, but tells outsiders nothing' : t === 'sad' ? 'kind to outsiders in a tired way' : t === 'teasing' ? 'teases outsiders until they laugh' : 'warm to everyone, outsiders included'; return 'curious about any outsider with news from the road'; };
  for (const p of live) { const d = p.detail; d.named = [];
    const f = fac(p.faction), seatF = p.seat ? f : null;
    // 1. who rules
    const qRule = /priestess/.test(d.ruler), hor = /speaker/.test(d.ruler), council = /council|elders|circle/.test(d.ruler);
    const rp = qRule ? 'Qotiro' : hor ? 'Horaro' : /arbiter/.test(d.ruler) && R() < .3 ? 'Tadoro' : null;
    const rl = d.ruler.split(/[,;]/)[0]; const rrole = /^the Throne itself/.test(rl) ? 'chancellor of the Throne, who rules here in its name' : qRule ? 'high priestess, who rules here' : hor ? 'the speaker this season' : /^(a circle|the elders|an elder council|the eldest house|the head of the eldest|a headwoman|the two eldest)/.test(rl) ? 'the eldest of the elders' : /^(the |an? )?(council|elected|moot|shared)/.test(rl) ? `head of ${rl.replace(/^the |^a |^an /, 'the ')}` : `${rl.replace(/^the |^a /, '')}, who rules here`;
    const ruler = person(p, rrole, { old: !hor && !/captain|chief|admiral|sergeant/.test(rrole), people: rp || undefined, office: true, gender: /headwoman/.test(rl) ? 'Female' : undefined,
      faction: seatF ? seatF.name : null, at: d.services.find(s => /hall|palace|keep|fire-hall|long-hall|naming-deck|temple|stockade/.test(s)) || 'hall', wants: townWant(p, seatF) });
    if (/arbiter/.test(d.ruler)) person(p, 'the Ṭaḍoro arbiter who breaks the council\'s deadlocks', { offers: ['talk', 'judge a dispute'] });
    if (qRule && /war-chief|champions/.test(d.ruler)) person(p, 'the war-chief', { people: 'Qotiro', gender: 'Male', faction: seatF ? seatF.name : null, offers: ['talk', 'duel'] });
    // 2. the keepers a visitor needs: they barter, heal, house, and hear things
    const K = [['inn', 'innkeeper', ['talk', 'room', 'rumours']], ['smithy', 'smith', ['talk', 'barter', 'repair']], ['market', 'trader', ['talk', 'barter']], ['healer', 'healer', ['talk',
      'heal', 'barter']], ['temple', 'priest', ['talk', 'blessing']]];
    for (const [b, role, offers] of K) if (d.services.some(s => s.startsWith(b))) person(p, role, { at: b, offers, knows: role === 'innkeeper' ? d.troubles.slice(0, 4) : [] });
    const shrine = d.services.find(s => /shrine$/.test(s));
      if (shrine && !d.services.includes('temple') && p.tier !== 'village') person(p, `keeper of the ${shrine.replace(/^a /, '')}`,
      { people: /fire/.test(shrine) ? 'Qotiro' : /sea/.test(shrine) ? 'Horaro' : 'Roduro', gender: /fire/.test(shrine) ? 'Female' : undefined, at: shrine, offers: ['talk', 'blessing'] });
    const hidden = d.services.find(s => /hidden Qotiro/.test(s));
      if (hidden) person(p, 'priestess of the hidden fire-shrine, who trusts few', { people: 'Qotiro', gender: 'Female', at: 'a back room', offers: ['talk'] });
    // 3. the faction's people at its seat, and hired swords
    if (seatF) { const lt = { pirate_coalition: 'quartermaster of the compact', bandits: 'the chief\'s second', deserters: 'sergeant', wardens: 'warden of the night watch',
      mage_guild: 'the mage who teaches the apprentices', church: 'the sincere young priest', newcomer_enclaves: 'champion', march_lords: 'captain of the march',
      free_lords: 'the lord\'s steward' }[(seatF.archetype || '').replace(/:.*/, '')] || `steward of ${seatF.name}`; person(p, lt, { faction: seatF.name, offers: ['talk'] }); }
    for (const h of p.has || []) if (/mercenary/.test(h)) { const co = h.replace(/'s hall.*| hall.*/, '');
      person(p, `captain of ${co}`, { faction: co, at: h.replace(/ \(.*/, ''), offers: ['talk', 'hire'] }); }
    // 4. people caught up in the feuds that touch this town: each wants something done (the ways in)
    for (const g of grudges) { if (!g.arc) continue; const beat = [...g.arc.beats].reverse().find(b => b.text.includes(p.name)); if (!beat) continue;
      const hurtName = /work for ([^:]+):/.exec(g.arc.waysIn[0]); const side = hurtName ? fac(hurtName[1]) : null;
        const ask = g.arc.waysIn[0].replace(/^work for [^:]+: /, '').replace(/^they (want|need) /, '');
      let shameAt = null; const who = side ? person(p, `agent of ${side.name} here`, { faction: side.name,
        wants: { kind: /blow|handed over|guards/.test(ask) ? 'strike back' : /found|know|watcher/.test(ask) ? 'find out' : /returned|taken back|traced/.test(ask) ? 'recover' : /answered|shame|eat their words|look small/.test(ask) ? 'shame' : 'help', text: /answered|shame|eat their words/.test(ask) ? (() => { const doer = fac(g.a === side.name ? g.b : g.a); const ds = doer && o.places.find(q => q.seat && q.faction === doer.name); shameAt = ds ? ds.name : null; return `make ${doer ? doer.name : 'them'} look small ${ds ? 'in ' + ds.name : 'in front of the town'}: ${pk(['catch their steward in a lie before witnesses at the market', 'win a public wager against their best man', 'bring back proof of what they did and read it out in the square'])}`; })() : ask, where: shameAt || (beat.text.includes(p.name) ? p.name : null), reward: Math.round((30 + R() * 30) * (side.strength || 1) * .8), feud: `${g.a} vs ${g.b}` }, knows: [`${beat.year}: ${beat.text}`, `next, if no one acts: ${g.arc.next}`], offers: ['talk'] }) : null;
      if (who && !/secret/.test((side.slots || []).join())) person(p, 'someone who saw it happen', { knows: [`${beat.year}: ${beat.text}`], offers: ['talk'], minAge: 450 - beat.year + 12 }); }
    // 5. the poor edge has someone who knows the country round about
    for (const [k, v] of Object.entries(d.mix)) if (v >= 6 && k !== Object.keys(d.mix)[0] && !d.named.some(n => n.people === k)
      && p.tier !== 'village') { const decks = /Horaro decks/.test(d.districts.join()), onWater = ['skerry haven', 'stilt town'].includes(d.site),
      qRow = /Qotiro (row|quarter)/.test(d.districts.join());
      person(p, { Horaro: decks ? pk(['Horaro net-mender from the decks', 'Horaro boat-hand between seasons']) : pk(['Horaro carter, a long way from the sea',
        'Horaro cook at the long-house']), Qotiro: qRow ? pk(['Qotiro bronzecaster who keeps to the Qotiro row',
        'Qotiro widow who came with the host']) : pk(['Qotiro sell-sword between contracts', 'Qotiro drifter with no one of her own here']),
        Tadoro: pk(['Ṭaḍoro letter-carrier resting between roads', 'Ṭaḍoro mapmaker passing through']),
        Roduro: onWater ? 'Roduro boatwright who misses solid stone' : d.mix.Qotiro >= 40 ? 'Roduro Stone Tender kept to tend the old walls' : pk(['Roduro Stone Tender who walks the rounds',
        'old Roduro claygrower']) }[k], { people: k, offers: k === 'Tadoro' ? ['talk', 'carry a letter'] : ['talk'] }); }
    const nk = (o.sites || []).filter(x => d.nearby.includes(x.name));
      const guideRole = nk.some(x => ['cave', 'delve', 'barrow'].includes(x.type)) ? pk(['old delver who lost a hand underground',
      'grave-warden of the barrows']) : nk.some(x => x.type === 'den') ? 'old hunter' : nk.some(x => ['wreck', 'seacave'].includes(x.type)) ? 'beachcomber' : pk(['drifter who sleeps rough',
      'charcoal burner in town for the market', 'retired guide']);
    if (d.nearby.length && p.tier !== 'village') person(p, guideRole, { knows: d.nearby.map(n => `the way to ${n}, and what people say is there`), offers: ['talk', 'guide'] });
    // ties: kin by shared house or line, the hurt side's agent and whoever serves the other side, and who owes whom
    const N = d.named; for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) { const a = N[i], b = N[j];
      const house = x => (/of the ([\w-]+ (House|Line))/.exec(x.full) || [])[1]; if (house(a) && house(a) === house(b) && R() < .9) { a.ties.push(`kin to ${b.name}`);
        b.ties.push(`kin to ${a.name}`); continue; }
      if (a.faction && b.faction && a.faction !== b.faction && grudges.some(g => [g.a, g.b].includes(a.faction) && [g.a, g.b].includes(b.faction))) { a.ties.push(`enemy of ${b.name}`);
        b.ties.push(`enemy of ${a.name}`); continue; }
      if (a.ties.length || b.ties.length) continue; const r = R() * N.length; if (r < .5) { a.ties.push(`owes ${b.name} money`); b.ties.push(`is owed money by ${a.name}`);
        } else if (r < .9) { a.ties.push(`old rival of ${b.name}`); b.ties.push(`old rival of ${a.name}`);
        } else if (r < 1.1 && a.gender !== b.gender) { a.ties.push(`secretly courting ${b.name}`); b.ties.push(`secretly courting ${a.name}`); } }
    if (N.length >= 4 && R() < .6) { const [a, b] = [pk(N.slice(1)), N[0]]; if (a !== b && !a.ties.length) { const h = /of the ([\w-]+ House)/.exec(b.full);
      if (h && a.people === 'Roduro') { a.full = a.full.replace(/of the [\w-]+ House/, `of the ${h[1]}`); a.ties.push(`kin to ${b.name}`); b.ties.push(`kin to ${a.name}`); } } }
    // the crowd: everyone else, by count, from the jobs table
    d.crowd = Object.entries(d.jobs).reduce((a, [, v]) => a + v, 0) - d.named.length; }

  // ---- checks ----
  for (const x of index) { if (x.people === 'Qotiro' && /priestess/.test(x.role) && x.gender !== 'Female') problems.push(`${x.full} at ${x.place} is a male priestess`);
    if (!NAMES[x.people] || !NAMES[x.people].some(n => n.n.toLowerCase() === x.name.toLowerCase())) problems.push(`${x.full} has a name not from the ${x.people} list`);
    if (x.age > LIFE[x.people] * .9 || x.age < 14) problems.push(`${x.full} is ${x.age}`); }
  for (const p of live) { const r = p.detail.named[0];
    if (r && r.people === 'Tadoro' && !/Ṭaḍoro|waystop/.test(p.detail.ruler) && p.people !== 'Tadoro') problems.push(`${p.name} is ruled by a Ṭaḍoro`); }
  for (const x of index) { if (x.offers.includes('quest') && !x.wants) problems.push(`${x.full} offers a quest with nothing behind it`);
    if (x.wants && !x.wants.where && !/ in [A-Z]/.test(x.wants.text)) problems.push(`${x.full} wants something with no place: ${x.wants.text}`); }
  for (const p of live) { if (!p.detail.named.length) problems.push(`${p.name} has no one to talk to`); if (p.detail.crowd < 0) problems.push(`${p.name} has more named people than workers`); }
  const dup = {}; for (const x of index) dup[x.full] = (dup[x.full] || 0) + 1; const d2 = Object.entries(dup).filter(([, n]) => n > 1);
    if (d2.length > index.length * .02) problems.push(`${d2.length} full names repeat`);
  // never-happen rules (methodology H4): a witness is old enough to have seen what they saw
  for (const x of index) for (const k of x.knows || []) { const y = +(/^(\d{3}):/.exec(k) || [])[1];
    if (y && /saw it happen/.test(x.role) && x.age < 450 - y + 10) problems.push(`${x.full} (${x.age}) is too young to have seen ${y}`); }
  o.peopleCount = { named: index.length, crowd: live.reduce((a, p) => a + p.detail.crowd, 0) };
  return problems;
}
module.exports = { people };
