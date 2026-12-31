/* Sellswords hex battles: which figure stands for which foe. LOOKS ONLY: the rules and saves never read this.
   One row a body: words in the foe's name or kind (first match wins), its figure in units.js, the closest older figures to use
   until that one is drawn, fig = the figure when it is not the id itself, scale = drawn that many times larger, big = fills a hex alone, pack = the figure may be used for a pack as well,
   young = in a pack only the leader has this figure and the rest have that one, dead = leads a band of the risen dead.
   When no row for that sort of fight fits, any row that fits the words is used, so a named foe never falls back to a stranger's body.
   To add a beast: draw it in units.js, add a row (or a word to a row) here. */
(function (root) {
  const ROWS = [
    { re: /behind the door/i, id: 'doorthing', alt: ['silkmother'], big: 1 },
    { re: /in the trench/i, id: 'trenchthing', alt: ['deepcoil'], big: 1 },
    { re: /forge-?heart|first guardian/i, id: 'forgeheart', alt: ['cragmaw'], big: 1 },
    { re: /first dead/i, id: 'firstdead', alt: ['risen'], big: 1, pack: 1, dead: 1, young: 'risen' },
    { re: /grave-?lord|unburied/i, id: 'gravelord', alt: ['risen'], big: 1, pack: 1, dead: 1, young: 'risen' },
    { re: /hollow strider|tall absence|walker between|many-knees/i, id: 'hollowstrider', alt: ['riftspawn'], big: 1 },
    { re: /trench-?eel|black rope|gulper/i, id: 'trencheel', alt: ['deepcoil'], big: 1 },
    { re: /siege engine|ram that walks|old iron|wall-eater/i, id: 'siegeengine', alt: ['machine'], big: 1, pack: 1, young: 'crawlingengine' },
    { re: /(crawling|grinding) engine/i, id: 'crawlingengine', alt: ['machine'], big: 1, pack: 1 },
    { re: /ashwing/i, id: 'ashwing', alt: ['bonepicker'], pack: 1 },
    { re: /ashwing/i, id: 'ashwing_flock', alt: ['ashwing'], big: 1 },
    { re: /reefclaw swarm|swarm of reefclaws/i, id: 'reefclaw_small', alt: ['reefclaw'], pack: 1 },
    { re: /thorn ?wyrm/i, id: 'thornwyrm', alt: ['silkmother'], big: 1 },
    { re: /carrion ?king/i, id: 'carrionking', alt: ['cragmaw'], big: 1 },
    { re: /pale ?queen/i, id: 'palequeen', alt: ['silkmother'], big: 1 },
    { re: /long ?shadow/i, id: 'longshadow', alt: ['silkmother'], big: 1 },
    { re: /shimmer/i, id: 'shimmer', alt: ['briarback'], big: 1 },
    { re: /seedcaller|singer in the thorns|green voice/i, id: 'seedcaller', alt: ['briarback'], big: 1 },
    { re: /mirejaw broodmother|mirejaw mother|mud queen|reedmother/i, id: 'mirejaw_mother', alt: ['mirejaw', 'cragmaw'], big: 1, pack: 1, young: 'mirejaw' },
    { re: /mirejaw/i, id: 'mirejaw', alt: ['cragmaw'], big: 1 },
    { re: /thornstalker/i, id: 'thornstalker', alt: ['briarback'], big: 1 },
    { re: /reefclaw/i, id: 'reefclaw', alt: ['briarback'], big: 1 },
    { re: /deepcoil|bell-breaker|long grey|old knot|mother of coils/i, id: 'deepcoil', alt: ['silkmother'], big: 1 },
    { re: /old mountain|hill that walks/i, id: 'oldmountain', fig: 'hillback', scale: 2, alt: ['cragmaw'], big: 1 },
    { re: /hillback|stone bull|grandmother hill/i, id: 'hillback', alt: ['cragmaw'], big: 1 },
    { re: /glass weaver|warped silk ?mother|mother who isn.t there/i, id: 'silkmother_glass', alt: ['silkmother'], big: 1, pack: 1, young: 'ridgehound_warped' },
    { re: /silk ?mother|grey widow|old weaver|ninelegs/i, id: 'silkmother', big: 1 },
    { re: /blighted cragmaw|rot hound|carrionjaw/i, id: 'cragmaw_blighted', alt: ['cragmaw'], big: 1, pack: 1 },
    { re: /cragmaw|old red|split-jaw|quarry maw/i, id: 'cragmaw', big: 1 },
    { re: /briarback/i, id: 'briarback', big: 1 },
    { re: /thornhusk|things from the green|in the green/i, id: 'thornhusk', alt: ['ridgehound'], pack: 1 },
    { re: /riftspawn|riftling/i, id: 'riftspawn', alt: ['palecrawler'], pack: 1 },
    { re: /\bchanged\b/i, id: 'changed', alt: ['palecrawler'], pack: 1 },
    { re: /warped/i, id: 'ridgehound_warped', alt: ['ridgehound'], pack: 1 },
    { re: /engine|wardbound|machine/i, id: 'machine', pack: 1 },
    { re: /nibbler|vermin/i, id: 'nibbler', pack: 1 },
    { re: /crawler|den there/i, id: 'palecrawler', pack: 1 },
    { re: /ridgehound|wol(f|ves)|hounds?\b/i, id: 'ridgehound', pack: 1 },
    { re: /\bdead\b|risen|rot-walker/i, id: 'risen', pack: 1, dead: 1 },
  ];
  const DEFAULT = { pack: 'ridgehound', great: 'cragmaw', dead: 'risen' }, BIG = {}; for (const r of ROWS) if (r.big) BIG[r.id] = 1;
  /* the body a foe has, from its words; kind = pack or great. The same words always give the same body */
  function rowFor(kind, words) { const use = kind === 'pack' ? 'pack' : kind === 'dead' ? 'dead' : 'big', L = ROWS.filter(x => x.re.test(words)); return L.find(x => x[use]) || (kind === 'dead' ? null : L[0]) || null; }
  function bodyOf(kind, words) { const r = rowFor(kind, words); return r ? r.id : DEFAULT[kind] || null; }
  /* the figure to draw: the body itself if units.js has it, else the nearest that it has */
  const rowOf = id => ROWS.find(x => x.id === id);
  function figure(id, kinds) { const r = rowOf(id), f = (r && r.fig) || id; if (!f || !kinds || kinds[f]) return f; return ((r && r.alt) || []).find(a => kinds[a]) || (r && r.big ? DEFAULT.great : DEFAULT.pack); }
  const API = { ROWS, BIG, bodyOf, figure, known: (kind, words) => !!rowFor(kind, words), youngOf: id => { const r = rowOf(id); return (r && r.young) || null; }, isBig: id => !!BIG[id], scaleOf: id => { const r = rowOf(id); return (r && r.scale) || 1; } }; if (root) root.HexBodies = API; if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
