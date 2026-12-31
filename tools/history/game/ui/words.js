// Words of the island (Laz, Dec 2026): a tap on one says what it is. From the project's creature, craft and people notes.
// [name, what kind of thing, what it is, other spellings]. Nothing here may give away hidden lore.
const WORDS = [
  ['Skreel', 'Sea flyer', 'A loud flyer that nests on sea cliffs and steals fish off the decks. The Horaro climb down on ropes for its eggs, and some households keep a tame one.'],
  ['Tufter', 'Kept animal', 'A waist-high upland grazer. Long mossy fronds hang from its back, and each spring it sheds them as tuft-wool.'],
  ['Tuft-wool', 'Trade good', 'The soft fibre a tufter sheds each spring. It is spun into cloth, and carts of it are worth robbing.'],
  ['Mossback', 'Kept animal', 'A heavy, slow grazer with a small low head, and living moss on its back. Kept for milk, cheese and hide.'],
  ['Swillback', 'Kept animal', 'A fat, slow pen animal that eats scraps, roots and anything else. Kept for meat.'],
  ['Plodder', 'Kept animal', 'A big wrinkled beast with a flat, low head and wide feet. It pulls wagons and carries packs.'],
  ['Lope', 'Riding animal', 'A tall, lean, six-legged runner with a natural hollow for a saddle. Fast, easily scared, and dear to feed.'],
  ['Grumbler', 'House guard', 'A knee-high armoured lump with a wide mouth. It growls at strangers and will not stop, so every house wants one.'],
  ['Slinkit', 'Small hunter', 'A long, thin, six-legged animal that hunts pests in cellars and ships.'],
  ['Duskwing', 'Night flyer', 'A leathery flyer that sleeps in caves by the hundred and leaves in clouds at dusk. Harmless.'],
  ['Wallowback', 'Wild animal', 'A thick-hided herd animal of bogs and coasts. It ignores people, and charges when cornered.'],
  ['Brushleaper', 'Wild animal', 'A quick, shy animal of open country and forest edges. The everyday catch of any hunter.'],
  ['Ridgehound', 'Dangerous beast', 'A pack hunter that runs prey down at dusk and follows herds and caravans. It goes for the weak and the alone.'],
  ['Mirejaw', 'Dangerous beast', 'A big ambusher that lies under the water of a bog and grabs whatever comes to drink.'],
  ['Cragmaw', 'Dangerous beast', 'A huge, rare mountain beast that attacks anything on its ground.'],
  ['Thornstalker', 'Dangerous beast', 'A long, bark-striped climber that drops on travellers from the branches.'],
  ['Silk Mother', 'Dangerous beast', 'The guardian of a silkcrawler colony on the hill cliffs. She attacks anyone who comes for the silk.', 'Silk Mothers'],
  ['Reefclaw', 'Dangerous beast', 'A big armoured ambusher of rock pools and reefs. Horaro divers watch for it every day.'],
  ['Deepcoil', 'Dangerous beast', 'A great beast of the deep water, feared by divers at the pearl beds.'],
  ['Hillback', 'Wild animal', 'A huge, slow grazer of the high country, seen once a season. To kill one is a scandal.'],
  ['Thornhusk', 'Dangerous beast', 'A dead animal hollowed out by briar, which now walks it about. Found where the Overgrowth is.'],
  ['Seedcaller', 'Dangerous beast', 'A tall thing of the Overgrowth that sings, and its song draws living people in.'],
  ['Hardgrain', 'Crop', 'The island\'s bread grain.'],
  ['Stonebean', 'Crop', 'A hard bean that keeps all winter.'],
  ['Bluestem', 'Crop', 'A plant grown for its fibre, which is woven into cloth.'],
  ['Brinekale', 'Crop', 'A leafy crop that does not mind salt, grown near the sea.'],
  ['Forgeiron', 'Metal', 'The tough iron of Qotiro forges. Heavy, and the best there is against armour.'],
  ['Ringstone', 'Grown stone', 'The dark, banded stone the Roduro grow for homes, walls and heavy shields.'],
  ['Edgeglass', 'Grown stone', 'A smoky glass the Roduro grow for blades. Sharper than metal, but it can never be mended.'],
  ['Nacre', 'Shell', 'Hard, light shell from the sea bed. The Horaro make armour scales from it.'],
  ['Roduro', 'A people', 'The stone-folk. They grow their houses out of living stone, bury their dead beneath them, and live to about 150. Their oldest families rule.'],
  ['Horaro', 'A people', 'The sea-folk. They live on stilts over the shallows and share their boats, nets and catch. They call a family a Line.'],
  ['Qotiro', 'A people', 'The fire-folk, who came from over the sea. Quick, proud and drilled for war; they settle quarrels with duels. They live to about 60.'],
  ['Ṭaḍoro', 'A people', 'The youngest people: wanderers, scholars and record-keepers. The others trust them to judge quarrels and to run the island\'s money.', 'Tadoro'],
  ['Stone Tender', 'A calling', 'Someone who grows stone. A Roduro house takes a tender years to raise, and it stops growing when nobody tends it.'],
  ['Stone-raising', 'A custom', 'The day a Roduro town gathers to start or finish a grown-stone building.'],
  ['Reeve', 'An office', 'The lord\'s officer in the villages. The reeve counts the harvest and collects the tithe.'],
  ['Tithe', 'A tax', 'The share of its harvest that a village owes to the lord who holds it.'],
  ['Arbiter', 'An office', 'A judge both sides agree on, often a Ṭaḍoro. An arbiter has no soldiers: a ruling holds only if people honour it.'],
  ['Liege', 'An office', 'The lord or house you have sworn to serve. A liege gives land and protection, and expects you to answer when called.'],
  ['Morning boats', 'A custom', 'The Horaro bring fresh fish to a town at dawn. When a quarrel turns bad, the boats stop coming.'],
  ['Galley-masters', 'Slavers', 'Ship captains who buy prisoners to row for them.', 'galley-master|galleys'],
  ['Syndicate', 'Criminals', 'An organised gang with halls in several towns. Smuggling, stolen goods, bought debts and forged papers.'],
  ['Bits', 'Money', 'Small change. Ten bits make a coin.', '=bits'],
  ['Overgrowth', 'A danger', 'A wild green that spreads over fields, roads and whole towns, and does not stop by itself. Nobody agrees on what is behind it.'],
  ['Wild magic', 'A danger', 'Magic that nobody is holding. It warps the animals, people and ground near it.'],
  ['Wild Lands', 'A danger', 'The country that wild magic has taken. Things there do not keep their shape.', '=Wild Lands'],
  ['Riftlands', 'A danger', 'The country round the Rift, where raiders and worse come out of the dark.', '=Riftlands'],
  ['Dead Lands', 'A danger', 'Country where the dead have got up and walk.', '=Dead Lands'],
  ['Iron March', 'A danger', 'Country held by the old war engines that woke and began to walk.', '=Iron March'],
  ['Blightlands', 'A danger', 'Country where the ground has sickened and little grows.', '=Blightlands'],
];
const WORDBY = new Map(), WORDRE = (() => { const alts = []; const x = s => s;
  for (const w of WORDS) for (let a of [w[0], ...(w[3] ? w[3].split('|') : [])]) { const exact = a[0] === '='; if (exact) a = a.slice(1); if (exact || !w[3] || !w[3].startsWith('=')) { WORDBY.set(a.toLowerCase(), w); alts.push([a, exact]); } }
  alts.sort((p, q) => q[0].length - p[0].length); const any = c => /[a-z]/i.test(c) ? `[${c.toLowerCase()}${c.toUpperCase()}]` : c;   /* only the first letter may change case */
  return new RegExp(`(?<![\\p{L}ʻ'’-])(?:${alts.map(([a, ex]) => ex ? `(?:${x(a)})` : any(a[0]) + x(a.slice(1)) + '(?:s(?![\\p{L}]))?').join('|')})(?![\\p{L}ʻ-])(?! (?:Line|House|Kin|Gully|Company|Choir|Order)\\b)`, 'gu'); })();
const wordOf = t => { t = t.toLowerCase(); return WORDBY.get(t) || WORDBY.get(t.replace(/s$/, '')) || null; };
// marks the first use of each word on a screen; headings, buttons and names already linked are left alone
function linkWords(root) { if (!root || root.hidden) return; const seen = new Set(), hits = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  for (const e of root.querySelectorAll('.word')) seen.add(e.dataset.word);
  while ((n = w.nextNode())) if (n.nodeValue.length > 3 && !n.parentElement.closest('button,a,h1,h2,h3,.ent,select,input,textarea,script,style,.nolink')) hits.push(n);
  for (const t of hits) { const s = t.nodeValue; let last = 0, f = null; WORDRE.lastIndex = 0;
    for (const m of s.matchAll(WORDRE)) { const d = wordOf(m[0]); if (!d || seen.has(d[0]) || (d[0] === 'Bits' && !/\d $/.test(s.slice(0, m.index)))) continue; seen.add(d[0]); f = f || document.createDocumentFragment(); f.append(s.slice(last, m.index));
      const e = document.createElement('span'); e.className = 'ent word'; e.dataset.word = d[0]; e.textContent = m[0]; f.append(e); last = m.index + m[0].length; }
    if (f) { f.append(s.slice(last)); t.parentNode.replaceChild(f, t); } } }
