// What kind of world came out: a few numbers that show at a glance whether the sliders did what they should.
//   node worldstats.js <seed> [--json]
const fs = require('fs'); const seed = process.argv[2] || 3;
let L = JSON.parse(fs.readFileSync(`${__dirname}/out/log_${seed}.json`)); L = Array.isArray(L) ? L : L.log;
const S = JSON.parse(fs.readFileSync(`${__dirname}/out/state_${seed}.json`));
const T = fs.readFileSync(`${__dirname}/out/timeline_${seed}.md`, 'utf8');
const n = re => L.filter(e => re.test(e.verb)).length;
const places = Array.isArray(S.places) ? S.places : Object.values(S.places);
const persons = Array.isArray(S.persons) ? S.persons : Object.values(S.persons);
const facs = Array.isArray(S.factions) ? S.factions : Object.values(S.factions);
const towns = places.filter(p => p.holder || p.swallowed);
const st = {
  seed,
  overgrown: `${places.filter(p => p.swallowed).length} of ${towns.length} towns swallowed`,
  people: persons.filter(p => !p.died).length,
  sides: facs.filter(f => !f.gone).length + ' of ' + facs.length + ' sides left',
  killings: n(/^kill(Open|Hidden)$/), warsWon: n(/^placeTaken$/), raids: n(/raid|plunder/i), heldBack: n(/^(holdPaid|holdBurn|riteHeld)$/),
  outbreaks: n(/^sicknessCame$/), sickDead: L.filter(e => e.verb === 'sicknessEnded').reduce((s, e) => s + (e.toll || 0), 0), famines: n(/^famine$/), disasters: n(/^(flood|townFire|seaStorm)$/),
  beasts: n(/^beastCame$/), trade: n(/venture|tradePact|tradeRoute/), works: n(/greatWorkDone|masterworkGift/), faith: n(/visionSeen|sectFounded|pilgrim/),
    magic: n(/^working(Hired|Found)$/), mysteries: n(/^(omenSeen|vanished|strangeLights)$/),
  eras: (T.match(/^\*\*(.+?) \(\d+–\d+\)\*\*$/gm) || []).map(s => s.replace(/\*\*/g, '').replace(/ \(.*/, '')),
};
if (process.argv.includes('--json')) console.log(JSON.stringify(st));
else { console.log(`seed ${seed}: ${st.overgrown}; ${st.people} people alive; ${st.sides}`);
  console.log(`  killings ${st.killings}, towns taken ${st.warsWon}, raids ${st.raids}, times the Overgrowth was held back ${st.heldBack}`);
  console.log(`  outbreaks ${st.outbreaks} (${st.sickDead} dead), famines ${st.famines}, fires/floods/storms ${st.disasters}, beasts ${st.beasts}`);
  console.log(`  trade ${st.trade}, works ${st.works}, faith ${st.faith}, magic ${st.magic}, mysteries ${st.mysteries}`);
  console.log(`  eras: ${st.eras.join(' / ')}`); }
