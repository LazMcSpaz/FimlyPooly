// Tidy the older generated jobs so what people say matches the job you're given.
//  1. A small scavenger camp half a day from the starting town, for the scripted first job.
//  2. Retire the older Dispute / Contest / Passage jobs: their dialogue came from a shared pool and
//     did not match their titles or steps (unnamed "other side", "the next town", wrong places).
//  3. Give every remaining fight (Threat) and rescue (Rescue) job its own lines, written from its data.
// usage: node job_scenes.js <world.json>   (rewrites in place; safe to run again)
const fs = require('fs');
const WF = process.argv[2], W = JSON.parse(fs.readFileSync(WF, 'utf8'));
const P = n => W.places.find(p => p.name === n), X = n => W.sites.find(x => x.name === n);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * 1.25;
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
function travel(a, b) { const d = dist(a, b), ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, dir = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north',
  'north-east'][Math.round(((ang + 360) % 360) / 45) % 8];
  const nd = Math.max(2, Math.round(d / 18)); return (d < 4 ? 'a short walk ' : d < 10 ? "half a day's walk " : d < 27 ? "a day's walk " : (NUM[nd] || nd) + " days' walk ") + dir; }
function landAt(x, y) { const L = W.land; const k = L.cell || 1, r = L.rows[Math.floor(y / k) - L.y0]; return (r && r[Math.floor(x / k) - L.x0]) || 'w'; }
const person = id => { for (const p of W.places) { const n = p.detail.named.find(n => n.id === id); if (n) return { n, p }; } return null; };
const { hash31: hash, pickBy: pick } = require('./shared.js');
const cap = s => s[0].toUpperCase() + s.slice(1);

// ---- 1. the first camp ----
W.sites = W.sites.filter(x => x.id !== 'x-first');
{ const c = P(W.center); let best = null;
  for (let a = 0; a < 360; a += 15) for (const r of [6, 7, 5.5]) { const x = c.x + Math.cos(a * Math.PI / 180) * r, y = c.y + Math.sin(a * Math.PI / 180) * r;
    if (landAt(x, y) === 'w' || [0, 1, 2].some(k => landAt(x + Math.cos(a) * k, y + Math.sin(a) * k) === 'w')) continue;
    const near = Math.min(...W.sites.map(s => Math.hypot(s.x - x, s.y - y)), ...W.places.filter(p => p !== c).map(p => Math.hypot(p.x - x, p.y - y)));
    if (near < 3) continue; const road = Math.min(...W.roads.flat().map(([rx, ry]) => Math.hypot(rx - x, ry - y)));
    const score = road + Math.abs(r - 6); if (!best || score < best.score) best = { x: +x.toFixed(1), y: +y.toFixed(1), score }; }
  if (best) { W.sites.push({ id: 'x-first', name: 'Ditch Camp', type: 'camp', kind: 'scavengers\' camp', x: best.x, y: best.y, nearTown: W.center,
    layers: [{ year: 450, text: 'now: a few scavengers have set up under a tarp beside the road and rob whoever walks past alone' }],
    occupant: { kind: 'scavengers', who: 'scavengers', whoA: 'a few scavengers', text: 'a few scavengers have set up under a tarp beside the road and rob whoever walks past alone' },
    vignette: null, loot: [{ item: '12 coin', value: 12 }, { item: 'knife', value: 10 }, { item: 'a carter\'s stolen purse', value: 8 }], trail: null });
    const g = c.detail.named.find(n => /innkeeper/.test(n.role)); const tw = travel(c, best);
    W.firstJob = { site: 'x-first', scenes: { giver: { beats: {
      trouble: `There's a little trouble on the road, and you look like you could handle it. A few scavengers have put up a tarp at the ditch beside the road, ${tw} of here, and they've been robbing anyone who walks past alone. They took a carter's purse two days ago.`,
      aside: `They're not soldiers or anything like that. Three of them, maybe four, hungry and bored. But the carters have started waiting until they have company before they leave, and that's bad for everyone's trade, mine included.`,
      ask: `Go out to the camp and send them on their way. Fight them if they won't listen; there's no one out there worth worrying about. I'll pay you {pay} when you come back.`,
      why: `Because you're the first person through my door this week who's carrying a weapon.`,
      where: `Ditch Camp is ${tw}. Follow the road out of town and you'll see the tarp from the road. Take a look at the map; I've marked it for you.`,
      accept: `Good. Come back and tell me when it's done.`, refuse: `Suit yourself. It'll keep.`, wait: `Have you been out to Ditch Camp yet?`,
      more_yes: `All right, a little more.`, more_no: `That's what it's worth to me.`,
      'done.driven_off': `Gone? Good. The carters will be glad to hear it. Here's your pay.`, 'done.destroyed': `All of them? Well. They brought it on themselves. Here's your pay.`,
      'done.bargained_with': `Talked them into leaving? Better than I'd have done. Here's your pay.`, done: `Thank you. Here's what I promised.` } } } }; } }

// ---- 2. retire the jobs whose words don't fit ----
const RETIRE = new Set(['Dispute', 'Contest', 'Passage']);
for (const c of W.quests) if (/^q\d+$/.test(c.id) && RETIRE.has(c.family)) c.retired = true;
const retired = new Set(W.quests.filter(c => c.retired).map(c => c.id));
W.rumours = W.rumours.filter(r => !retired.has(r.about));

// ---- 3. lines written from each job's own data ----
for (const c of W.quests.filter(c => /^q\d+$/.test(c.id) && !c.retired && ['Threat', 'Rescue'].includes(c.family))) {
  const g = person(c.giver), t = P(c.town), x = X(c.target); if (!g || !t || !x) continue;
  const n = g.n, tw = travel(t, x), who = (x.occupant.whoA || x.occupant.who), occ = x.occupant.text;
  const guide = c.ways.find(w => /knows another way/.test(w.text)), crowd = c.ways.find(w => /go in numbers|go out together/.test(w.text)),
    talkWay = c.ways.find(w => /talk .* into leaving/.test(w.text));
  const taken = /before someone else is taken/.test(c.title);
  const v = hash(n.id) % 3; /* three ways of putting it */
  const pl = !/^an? /i.test(who), same = occ.toLowerCase().startsWith(who.toLowerCase()), what = occ.toLowerCase() === who.toLowerCase() ? '' : same ? ` ${cap(occ)}.` : ` ${cap(occ)}.`;
  const there = same ? `${cap(occ)}, out at ${x.name}.` : `There ${pl ? 'are' : 'is'} ${who} at ${x.name}.${what}`;
  const B = c.family === 'Threat' ? {
    trouble: [`It's ${x.name}, ${tw}. ${same ? cap(occ) + '.' : there}${taken ? ' People from here have gone that way and not come back.' : ''}`,
      `${there} ${taken ? pick([`We've lost people to them this year, and I'd rather not lose more.`, `Two from ${c.town} went out that way after the thaw and haven't come home.`,
        `People who go near it don't always come back.`], c.id) : `Nobody from ${c.town} goes that way any more.`}`,
      `You'll hear about it from anyone here, so you may as well hear it from me. ${cap(who)} ${pl ? 'have' : 'has'} taken over ${x.name}, ${tw}.${same
        && occ.length > who.length + 2 ? ' ' + (pl ? 'They' : 'It') + occ.slice(who.length) + '.' : ''}`][v],
    aside: x.layers.length > 1 ? `${x.name} has a long history. ${cap(x.layers[0].text.replace(/^the ground below [^:]+: /,
      ''))}, in ${x.layers[0].year}. Now it's this.` : `It used to be a quiet place. People went there for wood and water.`,
    ask: `I want them gone from ${x.name}. Fight them, or make them leave; I don't much mind which, as long as it lasts. I'll pay {pay}.`,
    why: [`Because nobody here is a fighter, and you look like you might be.`, `Because the ones who could have gone already tried, or won't.`,
      `Because I can pay and you look as if you could use the coin.`][v],
    where: `${x.name} is ${tw} of ${c.town}.${guide ? ` ${cap(guide.text.replace(/, for a price$/,
      ''))}, if you can pay for it.` : ''}${crowd ? ` If you'd rather not go alone, ${crowd.text.replace(/^raise/, 'you could raise').replace(/^hire/,
      'you could hire')}.` : ''}${talkWay ? ` Some say they could be talked into leaving, with coin or a good enough threat.` : ''}`,
    accept: [`Good. Come back and tell me when it's done.`, `Thank you. Be careful out there.`, `Then go, and come back in one piece.`][v], refuse: `I understand. It isn't your trouble.`,
      wait: `Any news from ${x.name}?`,
    more_yes: `All right. A little more, then.`, more_no: `That's all I can pay.`,
    'done.driven_off': `They've gone from ${x.name}? Good. Here's your pay, and thank you.`, 'done.destroyed': `All of them? Then it's over. Here's your pay.`,
    'done.bargained_with': `You talked them out of it? Good. Better than blood. Here's your pay.`, 'done.gave_up_place': `So we leave ${x.name} to them. I don't like it, but I understand.`,
      done: `It's done, then. Thank you. Here's your pay.` }
  : (() => { const m = /Bring home (.+?)'s (\w+), (.+?), held at/.exec(c.title) || []; const kid = m[3] || 'them', relw = m[2] || 'kin';
    return { trouble: `${cap(who)} took ${kid}, my ${relw}, on the road near ${x.name}. They're holding ${relw === 'daughter' || relw === 'wife' || relw === 'mother'
      || relw === 'sister' ? 'her' : 'him'} there, ${tw}.`,
      aside: `${cap(occ)}. I've sent word asking what they want, and heard nothing back.`,
      ask: `Bring ${kid} home. Break in, sneak in, or pay what they ask, if it comes to that; I'll find the coin. I'll pay you {pay} besides.`,
      why: `Because I'd go myself, and I'd only get us both killed.`, where: `${x.name} is ${tw} of ${c.town}. Go quietly.`,
      accept: `Thank you. Bring ${relw === 'daughter' || relw === 'wife' || relw === 'mother' || relw === 'sister' ? 'her' : 'him'} back to me.`,
        refuse: `Then I'll find someone else. I have to.`, wait: `Is there any word of ${kid}?`,
      more_yes: `Yes. Whatever it takes.`, more_no: `I have nothing more. I'm sorry.`,
      'done.freed': `(${n.name} can't speak for a moment.) Thank you. Here. Take it.`, 'done.ransomed': `You paid them? Then it's done, and ${kid} is home. Thank you.`,
        'done.lost': `Then ${kid} isn't coming home.`, done: `Thank you.` }; })();
  c.scenes = { giver: { beats: B } }; }

fs.writeFileSync(WF, JSON.stringify(W));
console.log('first camp', (W.sites.find(x => x.id === 'x-first') || {}).x, (W.sites.find(x => x.id === 'x-first') || {}).y, '| retired', retired.size, '| rewritten',
  W.quests.filter(c => /^q\d+$/.test(c.id) && c.scenes).length);
