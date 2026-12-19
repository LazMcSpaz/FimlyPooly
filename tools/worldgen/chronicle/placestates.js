// States of small places, rare places with reasons, and history in the caves (Laz, 2026-12-09).
// Common places are frequent but come in many states (a mine can be working, troubled, worked out, fallen in, taken by
// outlaws or a beast, or broken through into something older). Rare places (mage's towers, inventors' workshops) are a
// handful per island, spread across it, each with a reason (a working the guild forbade, a rivalry, a breakaway
// circle, a stolen invention), taken from the history when it has one. Caves and barrows can hold a real hero's grave
// or a relic the history says was lost. Rule kept throughout: no invented past. A state either comes from a real event
// (marked with the fact) or is a present-day condition (marked invented) that says nothing new about what happened.

// state: [id, weight, now-text, offers, people: 'stay' | 'gone' | 'few', hostile?, occupant kind for hostile states]
const ST8 = {
  mine: [['working', 3, 'the work goes on, hard and steady', 'person', 'stay'],
    ['trouble', 1.62, () => pickNew(['water is rising in the lower galleries faster than they can bail', 'the air in the new gallery has turned bad and two men fainted there',
      'the diggers broke into a cavern full of old bones and will not go on', 'the owner has not paid the diggers since the spring']), 'problem', 'stay'],
    ['worked out', 1.4, 'the seam is worked out; the huts stand empty and the gear is left to rust', 'item', 'gone'],
    ['fallen in', 1, () => pickNew(['the main shaft has fallen in; no one works it now, and one old digger still keeps watch over it',
      'the shaft is choked with rubble, and only one digger still comes up to look at it']), 'person', 'few'],
    ['outlaws', 1, 'outlaws have taken the empty workings for a hideout', 'nothing', 'gone', true, 'bandits'],
    ['beast', .7, 'something has made its den in the deep galleries, and the diggers will not go down', 'problem', 'few', true, 'creature'],
    ['deeper', .6, 'the diggers broke into a cavern below where something moves, and stopped work until someone goes down first', 'problem', 'stay']],
  farmstead: [['quiet', 4, 'nothing much happens here, and the families like it that way', 'nothing', 'stay'],
    ['trouble', 1.3, () => pickNew(['blight has taken half the crop and the families are quarrelling over what is left', 'a debt-collector from town comes every week now',
      'their eldest has gone missing on the road to town', 'a boundary quarrel with the next farm has come to blows',
      'Ridgehounds have taken three Tufters and the Grumblers will not go out', 'the well has gone foul and they are carrying water from the stream']), 'problem', 'stay'],
    ['abandoned', 1, () => pickNew(['the families have gone; the fields are going back to weed', 'the houses stand empty, doors open to the weather',
      'nobody farms here now; the last family went to town', 'the roof of the long house is in and the fields are thistle', 'the gate is tied shut with rope and the yard is grown over',
      'the hearth is cold and birds nest in the barn']), 'item', 'gone'],
    ['squatters', .7, () => pickNew(['people with nowhere else to go have moved into the empty houses', 'strangers have patched the roofs and planted the near field',
      'a family from away has taken the place and keeps to itself', 'squatters live here now and watch the road']), 'person', 'few']],
  mill: [['grinding', 3, 'the wheel turns and the grain comes in', 'person', 'stay'],
    ['trouble', 1.3, () => pickNew(['the wheel is broken and the harvest is waiting', 'the farmers say the miller cheats them on the measure',
      'the race has silted up and the miller cannot pay to clear it']), 'problem', 'stay'],
    ['idle', .8, () => pickNew(['the mill stands idle; the miller has gone to live in town', 'the wheel is still and the millhouse shut']), 'nothing', 'gone']],
  landing: [['fishing', 3, 'the boats go out and come back', 'person', 'stay'],
    ['trouble', 1.3, () => pickNew(['two boats have not come back this month', 'something is tearing the nets at night', 'the catch has failed and the families are going hungry',
      'a stranger\'s boat is moored here and nobody will say whose it is']), 'problem', 'stay'],
    ['smugglers', .8, 'more comes ashore here at night than fish', 'person', 'stay'],
    ['empty', .6, 'the boats are drawn up and rotting; the families have gone', 'item', 'gone']],
  waystation: [['open', 3, 'carts stop, travellers sleep, news passes', 'person', 'stay'],
    ['trouble', 1.3, () => pickNew(['a guest has stayed a month, paid nothing, and frightens the others', 'travellers have gone missing on the road beyond',
      'the keeper is in debt to the wrong people']), 'problem', 'stay'],
    ['den', .8, 'it is a den of thieves now, and honest travellers go round', 'person', 'stay'],
    ['shut', .6, () => pickNew(['the inn is shut and boarded', 'the inn is dark and the sign taken down', 'the stable door hangs open and nobody answers']), 'nothing', 'gone']],
  shrine: [['kept', 3, 'the keeper tends it and pilgrims stop', 'person', 'stay'],
    ['trouble', 1.04, () => pickNew(['someone has broken the shrine and the keeper wants them found', 'the keeper is ill and no one will take the vigil',
      'pilgrims say a voice answers them here']), 'problem', 'stay'],
    ['cult', .7, 'a cult holds it now and lets no outsider near', 'nothing', 'gone', true, 'cult'],
    ['forgotten', .7, 'no one keeps it any more; moss on the stones', 'item', 'gone']],
  ferry: [['running', 3, 'the raft goes back and forth', 'person', 'stay'],
    ['trouble', 1.04, () => pickNew(['the raft is broken and the river is high', 'the ferry-keeper has doubled the fare and will not say why',
      'the ferry-keeper is too frightened to cross after dark']), 'problem', 'stay'],
    ['sunk', .5, 'the raft is sunk and the house empty', 'nothing', 'gone']],
  hunters: [['hunting', 3, 'the hunters come and go', 'person', 'stay'],
    ['trouble', 1.3, () => pickNew(['something has been taking their Grumblers', 'one of them went out and did not come back', 'they have tracked something too big for them']), 'problem', 'stay'],
    ['empty', .6, 'the lodge is empty and the racks bare', 'item', 'gone']],
  watch: [['manned', 3, 'the watch keeps the beacon ready', 'person', 'stay'],
    ['trouble', 1.04, () => pickNew(['half the watch has deserted', 'the captain has been taking bribes to look away', 'the beacon was lit one night and no one knows who lit it']), 'problem', 'stay'],
    ['abandoned', .6, 'the tower is abandoned and the beacon cold', 'nothing', 'gone']],
  pasture: [['grazing', 3, 'the herds are up for the summer grass', 'person', 'stay'],
    ['trouble', 1.3, () => pickNew(['beasts have been going missing at night', 'a sickness is going through the herd', 'riders from the next valley have been driving off their Mossbacks']),
      'problem', 'stay']],
  woodcut: [['working', 3, 'smoke from the clamps and the sound of axes', 'person', 'stay'],
    ['trouble', 1.3, () => pickNew(['the trees are going strange at the edge of the cut', 'a woodcutter was found dead under a fallen trunk that was not cut',
      'the town will not pay what it promised for the charcoal']), 'problem', 'stay'],
    ['abandoned', .6, 'the camp is empty and the clamps cold', 'item', 'gone']],
};
let pick1 = a => a[0];
let usedTxt = new Set(); const pickNew = a => { const f = a.filter(x => !usedTxt.has(x)); const t = pick1(f.length ? f : a); usedTxt.add(t); return t; };
// a present-day thing to collect at an emptied place, never a claim about the past
const ITEMS = ['a cart with a broken axle, still loaded', 'a locked chest too heavy to carry off', 'tools left behind in a hurry', 'a store of good timber no one has claimed',
  'a strongbox nailed under the floor', 'seed grain still dry in the loft', 'a ledger with names and sums in it'];

function placeStates(o, ctx) {
  const { steads, R, pk, rint, person, simPerson, P, LOGF, NOW, live, miles, spot, make, placeName, W, ST } = ctx; pick1 = pk;
  const recent = (town, verbs, yrs) => LOGF.filter(f => verbs.includes(f.verb) && f.place === town && f.y >= NOW - yrs).pop();
  // ---- 1. states for regular places, chosen first, adjusted for variety, then applied ----
  usedTxt = new Set();
  const townOf = n => live.find(t => t.name === n);
  const watches = steads.filter(x => x.kind === 'watch');
  // a hostile or lawless state needs room: not within 3 miles of its town, and smugglers not within 8 of a watch over the same town
  const fits = (s, st) => { if (st[5] || ['smugglers', 'den'].includes(st[0])) { const t = townOf(s.nearTown); if (t && miles(s.cell, t.cell) < 3) return false; }
    if (st[0] === 'smugglers' && watches.some(w => w.nearTown === s.nearTown && miles(w.cell, s.cell) < 8)) return false; return true; };
  const draw = (s, list) => { const ok = list.filter(x => fits(s, x)); const w = ok.map(x => x[1]); let r = R() * w.reduce((a, b) => a + b, 0), i = 0; for (; i < ok.length - 1;
    i++) if ((r -= w[i]) < 0) break; return ok[i]; };
  const mine = steads.filter(s => ST8[s.kind] && !s.from);
  for (const s of mine) s._st = draw(s, ST8[s.kind]);
  const byKind = {}; for (const s of mine) (byKind[s.kind] = byKind[s.kind] || []).push(s);
  for (const [k, ss] of Object.entries(byKind)) { const list = ST8[k];
    // at most a third emptied, and no hostile state twice for one kind on one island
    const cap = Math.max(1, Math.floor(ss.length / 3)); let gone = ss.filter(s => s._st[4] === 'gone');
    while (gone.length > cap) { const s = gone.pop(); s._st = list[0]; }
    const seenH = new Set(); for (const s of ss) if (s._st[5] || ['smugglers', 'den'].includes(s._st[0])) { if (seenH.has(s._st[0])) s._st = list[0]; else seenH.add(s._st[0]); }
    if (ss.length >= 2 && new Set(ss.map(s => s._st[0])).size === 1) ss[0]._st = list.find(x => x[0] !== ss[0]._st[0] && x[4] !== 'gone' && !x[5]) || list[0];
    if (ss.length < 3) continue;
    // at least a third not plain, drawn from the states where people still live and nobody hostile is in charge
    const plain = ss.filter(s => s._st === list[0]); const want = Math.ceil(ss.length / 3);
    const soft = list.slice(1).filter(x => x[4] !== 'gone' && !x[5] && !['smugglers', 'den'].includes(x[0]));
    while (ss.length - plain.length < want && plain.length && soft.length) { const s = plain.splice(Math.floor(R() * plain.length), 1)[0]; s._st = soft[Math.floor(R() * soft.length)]; }
    // never one state for every place of the kind; and never all in trouble
    if (new Set(ss.map(s => s._st[0])).size === 1) ss[0]._st = list.find(x => x[0] !== ss[0]._st[0] && x[4] !== 'gone' && !x[5]) || list[0];
    const tr = ss.filter(s => s._st[0] === 'trouble'); if (tr.length > Math.ceil(ss.length / 2)) for (const s of tr.slice(Math.ceil(ss.length / 2))) s._st = list[0]; }
  for (const s of mine) { setState(s, s._st); delete s._st; }
  function setState(s, st) { const [id, , txt, offers, people, hostile, occ] = st; s.state = id; s.now = typeof txt === 'function' ? txt() : txt; s.offers = offers; s.hostile = !!hostile;
    s.invented = true;
    if (hostile) s.occupant = occ;
    if (offers === 'item') s.find = pickNew(ITEMS);
    // the people: those who left go to the town, a caretaker may stay
    if (people === 'gone' || people === 'few') { const keep = people === 'few' ? s.named.slice(0, 1) : [];
      for (const x of s.named.slice(keep.length)) { x.role = `${x.role}, who used to live at ${s.name}`; x.place = s.nearTown; x.movedToTown = true; }
      s.formerly = s.named.filter(x => x.movedToTown); s.named = keep; s.crowd = people === 'few' ? rint(0, 2) : 0; if (people === 'gone') s.families = 0; }
    if (id === 'squatters') { for (const x of s.named) { x.role = `${x.role}, who used to live at ${s.name}`; x.place = s.nearTown; x.movedToTown = true;
      } s.formerly = (s.formerly || []).concat(s.named); s.named = []; person(s, 'squatter who speaks for the others'); person(s, 'squatter', { young: true }); s.families = rint(1, 3);
      s.crowd = rint(3, 8); }
    if (['smugglers', 'den'].includes(id)) s.lawless = true; }
  // a raid or a fire in the town these last years may have fallen hardest on a farm or a mill near it (a real event)
  for (const s of steads.filter(s => ['farmstead', 'mill'].includes(s.kind) && s.state && !s.hostile)) { const f = recent(s.nearTown, ['raid', 'townFire'], 6);
    if (!f || R() > .35 || steads.some(x => x.fromEvent === f.id)) continue;
    s.state = f.verb === 'raid' ? 'raided' : 'burned'; s.fromEvent = f.id; s.invented = false;
      s.now = f.verb === 'raid' ? `since the raid on ${s.nearTown} in ${f.y} they bar their doors at night and keep the beasts close` : `since the fire in ${s.nearTown} in ${f.y} they have taken in kin who lost their houses, and there is not enough to go round`; s.offers = 'problem'; }
  // ---- 2. rare places: mage's towers and inventors' workshops, 2-4 each, spread across the island, each with a reason ----
  const nRare = Math.max(2, Math.min(4, Math.round(live.length / 5)));
  const spread = (kind, t) => steads.filter(x => x.kind === kind).every(x => miles(x.cell, t.cell) > 14);
  const mgs = ((ST && ST.guilds) || []).filter(g => g.kind === 'magic' && !g.gone).map(g => g.name);
  const mages = Object.values(P).filter(p => !p.died && !p.captive && mgs.includes(p.guild) && (p.age == null || p.age <= 80) && live.some(t => t.name === p.place));
  const used = new Set(steads.flatMap(x => x.named.filter(n => n.sim).map(n => n.sim)));
  const reasons = [];
  // from the history first
  for (const f of LOGF.filter(f => f.verb === 'workingForbidden' && f.y >= NOW - 30)) { const q = P[f.actor];
    if (q && !q.died && mages.includes(q)) reasons.push({ q, why: `works apart since ${f.fac || 'the town'} forbade ${f.what || 'their working'} in ${f.y}`, f, kind: 'forbidden' }); }
  for (const f of LOGF.filter(f => f.verb === 'workingWentWrong' && f.y >= NOW - 30)) { const q = P[f.actor];
    if (q && !q.died && mages.includes(q)) reasons.push({ q,
    why: `went out of town after ${f.what ? (/^to /.test(f.what) ? 'the working ' + f.what : f.what) : 'a working'} went wrong in ${f.y}, to try again where no one else is near`, f,
    kind: 'wrong' }); }
  // two living mages of one guild: a rivalry, each working apart to win it (present-day, invented)
  const free = mages.filter(q => !reasons.some(r => r.q === q) && !used.has(q.id));
  const pair = (() => { for (const a of free) { const b = free.find(b => b !== a && b.guild === a.guild); if (b) return [a, b]; } return null; })();
  if (pair) { const [a, b] = pair; const prize = pk(['the next seat on the guild\'s council', 'a working both claim to have found first', 'the favour of the same patron']);
    reasons.push({ q: a, why: `works out here, away from the guild, to win ${prize} before ${b.name} does`, kind: 'rivalry', rival: b }, { q: b,
    why: `works out here, away from the guild, to win ${prize} before ${a.name} does`, kind: 'rivalry', rival: a }); }
  // a breakaway circle against the guild, with followers (present-day, invented)
  reasons.push({ q: null, why: mgs.length ? `a circle of mages who will not answer to ${mgs[0]}, and teach anyone who comes` : 'a circle of mages owing nothing to any guild', kind: 'circle' });
  let towers = steads.filter(x => x.kind === 'tower').length;
  for (const r of reasons) { if (towers >= nRare) break; if (r.q && used.has(r.q.id)) continue;
    const towns = live.filter(t => spread('tower', t)).sort((a, b) => (r.q && a.name === r.q.place ? -1 : 0) - (r.q && b.name === r.q.place ? -1 : 0) || R() - .5); const t = towns[0]; if (!t) break;
    const c = spot(t, 'shrine', 3, 7, true) || spot(t, 'farmstead', 3, 7, true); if (c == null) continue;
    make(t, 'tower', c, { name: placeName(W.high, pk(['Tower', 'Spire', 'Watchstone'])), people: r.q ? r.q.people : undefined, from: r.f ? { verb: r.f.verb, fact: r.f.id, y: r.f.y,
      sim: r.q.id } : null, build: s => {
      if (r.q) { simPerson(s, r.q.id, 'mage who works apart'); used.add(r.q.id); } else person(s, 'mage who leads the circle');
      if (r.kind === 'circle') { person(s, 'follower of the circle'); person(s, 'follower of the circle', { young: true }); s.crowd = rint(4, 9);
        } else { person(s, 'apprentice', { young: true }); s.crowd = rint(0, 2); }
      s.buildings = ['a tower', 'a warded workroom', r.kind === 'circle' ? 'a hall for the followers' : 'a store of strange stuff']; s.why = r.why; s.reason = r.kind; s.invented = !r.f;
        s.rival = r.rival ? r.rival.name : null; } });
    towers++; }
  // inventors' workshops: real inventions first (stolen, mocked, still being worked), then rivalries and commissions
  // per maker, the story as it stands now: taken or mocked wins over begun; the year is the year of that event
  const yr = []; const inv = LOGF.filter(f => /^invent(Begun|Works|Taken|Mocked|Stolen|Hurt)$/.test(f.verb));
  for (const id of [...new Set(inv.map(f => f.actor))]) { const q = P[id]; if (!q || q.died || used.has(id) || (q.age != null && (q.age < 18 || q.age > 80))) continue;
    const fs = inv.filter(f => f.actor === id); const last = fs[fs.length - 1]; if (last.y < NOW - 25 || last.verb === 'inventHurt') continue;
    const bad = fs.filter(f => /Stolen|Mocked/.test(f.verb)).pop(), won = fs.filter(f => f.verb === 'inventTaken').pop(), begun = fs.find(f => f.verb === 'inventBegun');
    const f = bad || won || begun || last;
    yr.push({ q, f, why: f.verb === 'inventStolen' ? `started again out of town, after the work was stolen from them in ${f.y}` : f.verb === 'inventTaken' ? `works on the next thing, out of town, since the work was taken up far and wide in ${f.y}` : f.verb === 'inventMocked' ? `went where no one would laugh, after the town mocked the work in ${f.y}` : `needed room and quiet for the work begun in ${f.y}` }); }
  const lords = steads.filter(x => x.kind === 'manor');
  for (let i = 0; i < 2; i++) yr.push({ q: null,
    why: i === 0 && lords.length ? `makes something for ${lords[0].named[0] ? lords[0].named[0].full : 'a lord'} of ${lords[0].name}, and is paid not to say what` : pk(['races a rival maker in the next valley to finish first', 'works a craft the town\'s makers had banned']) });
  let shops = steads.filter(x => x.kind === 'yard').length;
  for (const r of yr) { if (shops >= nRare) break;
    const towns = live.filter(t => spread('yard', t)).sort((a, b) => (r.q && a.name === r.q.place ? -1 : 0) - (r.q && b.name === r.q.place ? -1 : 0) || R() - .5); const t = towns[0]; if (!t) break;
    const c = spot(t, 'farmstead', 2, 6); if (c == null) continue;
    make(t, 'yard', c, { name: placeName(W.field, pk(['Workshop', 'Forge', 'Kilnyard'])), people: r.q ? r.q.people : undefined, from: r.f ? { verb: r.f.verb, fact: r.f.id, y: r.f.y,
      sim: r.q.id } : null, build: s => {
      if (r.q) { simPerson(s, r.q.id, 'maker working on something new'); used.add(r.q.id); } else person(s, 'maker');
      person(s, 'apprentice', { young: true }); s.buildings = ['a workshop', 'a kiln', 'a yard full of failed attempts']; s.crowd = rint(1, 3); s.why = r.why; s.invented = !r.f; } });
    shops++; }
  // ---- 3. caves and barrows: a real hero's grave, a relic the history lost ----
  // a tomb only where the history buries someone: a hero's cairn or shrine at a town, set just outside that town
  const graves = LOGF.filter(f => f.verb === 'legendDied' && /buried at|cairn of/.test(f.say || '') && (P[f.target] || (f.snap && f.snap.target)));
  const quiet = (o.sites || []).filter(x => ['cave', 'barrow', 'landmark', 'seacave'].includes(x.type) && x.occupant && ['empty', 'sealed', 'dead',
    'cache'].includes(x.occupant.kind) && !x.fromHistory);
  for (const f of graves) { const g = P[f.target] || { name: f.snap.target.name, full: f.snap.target.name, id: f.target };
    const x = quiet.find(x => x.nearTown === f.place && !x.fromHistory); if (!x) continue;
    const nm = g.full || g.name, offer = /offering/.test(f.say) ? '; people still leave offerings' : /shrine/.test(f.say) ? '; a shrine has grown up around it' : '';
    x.fromHistory = true; x.occupant = { kind: 'tomb', who: nm,
      text: `the grave of ${nm}${g.epithet && !nm.includes(g.epithet) ? ', ' + g.epithet : ''}, who died in ${f.y} and was buried here, outside ${f.place}${offer}`, peaceful: true };
      x.tomb = g.id; x.fromFact = f.id; }
  // a relic the history says was lost (where it lies now is a present-day choice, marked invented)
  for (const ob of ((ST && ST.objects) || []).filter(ob => ob.lost && !live.some(t => t.name === ob.place))) { const x = quiet.find(x => !x.fromHistory); if (!x) break;
    x.fromHistory = true; x.occupant = { kind: 'relic', who: ob.name, text: `${ob.name}, long lost to ${ob.origin || 'its makers'}, lies hidden here`, peaceful: true }; x.relic = ob.name;
      x.invented = true; }
}
module.exports = { placeStates, ST8 };
