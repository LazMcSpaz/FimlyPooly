// How dangerous a site's occupant is, and so what clearing it should be worth.
// Three bands, set against wages (a labourer earns about 7 coin a day): an easy job is worth a few days' pay,
// a band of fighters a week or two, a great beast or a necromancer about a month.
const EASY = /squatters|scavengers|robbers|wards|cache|zone|empty|hermit|keeper|pilgrims|hunters|mage/;
const HARDK = /necromancer|sealed/;
const BIGBEAST = /Thornstalker|Wallowback|Deepcoil|Silk Mother|broodmother|Cragmaw/i;
const SMALLBEAST = /Nibbler|Duskwing|Lanternmoth/i;
function danger(x) { const k = (x.occupant || {}).kind || 'empty', who = (x.occupant || {}).who || '';
  if (k === 'creature') return BIGBEAST.test(who) ? { band: 'hard', value: 160 } : SMALLBEAST.test(who) ? { band: 'easy', value: 30 } : { band: 'medium', value: 80 };
  if (HARDK.test(k)) return { band: 'hard', value: 170 };
  if (k === 'deserters') return { band: 'hard', value: 130 };
  if (EASY.test(k)) return { band: 'easy', value: 30 };
  return { band: 'medium', value: 80 }; }
module.exports = { danger };
