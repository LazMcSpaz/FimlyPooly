/* Sellswords hex battles: which figure stands for which foe. LOOKS ONLY: the rules and saves never read this.
   One row a body: words in the foe's name or kind (first match wins), its figure in units.js, the closest older figures to use
   until that one is drawn, fig = the figure when it is not the id itself, scale = drawn that many times larger, big = fills a hex alone, pack = the figure may be used for a pack as well.
   To add a beast: draw it in units.js, add a row (or a word to a row) here. */
(function (root) {
  const ROWS = [
    { re: /thorn ?wyrm/i, id: 'thornwyrm', alt: ['silkmother'], big: 1 },
    { re: /carrion ?king/i, id: 'carrionking', alt: ['cragmaw'], big: 1 },
    { re: /pale ?queen/i, id: 'palequeen', alt: ['silkmother'], big: 1 },
    { re: /long ?shadow/i, id: 'longshadow', alt: ['silkmother'], big: 1 },
    { re: /shimmer/i, id: 'shimmer', alt: ['briarback'], big: 1 },
    { re: /seedcaller/i, id: 'seedcaller', alt: ['briarback'], big: 1 },
    { re: /mirejaw broodmother|mirejaw mother|mud queen|reedmother/i, id: 'mirejaw_mother', alt: ['mirejaw', 'cragmaw'], big: 1 },
    { re: /mirejaw/i, id: 'mirejaw', alt: ['cragmaw'], big: 1 },
    { re: /thornstalker/i, id: 'thornstalker', alt: ['briarback'], big: 1 },
    { re: /reefclaw/i, id: 'reefclaw', alt: ['briarback'], big: 1 },
    { re: /deepcoil|bell-breaker|mother of coils/i, id: 'deepcoil', alt: ['silkmother'], big: 1 },
    { re: /old mountain|hill that walks/i, id: 'oldmountain', fig: 'hillback', scale: 2, alt: ['cragmaw'], big: 1 },
    { re: /hillback|stone bull|grandmother hill/i, id: 'hillback', alt: ['cragmaw'], big: 1 },
    { re: /glass weaver|warped silk ?mother/i, id: 'silkmother_glass', alt: ['silkmother'], big: 1 },
    { re: /silk mother|grey widow|ninelegs/i, id: 'silkmother', big: 1 },
    { re: /blighted cragmaw|rot hound/i, id: 'cragmaw_blighted', alt: ['cragmaw'], big: 1 },
    { re: /cragmaw|old red|split-jaw/i, id: 'cragmaw', big: 1 },
    { re: /briarback/i, id: 'briarback', big: 1 },
    { re: /thornhusk|things from the green|in the green/i, id: 'thornhusk', alt: ['ridgehound'], pack: 1 },
    { re: /riftspawn/i, id: 'riftspawn', alt: ['palecrawler'], pack: 1 },
    { re: /\bchanged\b/i, id: 'changed', alt: ['palecrawler'], pack: 1 },
    { re: /warped/i, id: 'ridgehound_warped', alt: ['ridgehound'], pack: 1 },
    { re: /engine|wardbound|machine/i, id: 'machine', pack: 1 },
    { re: /nibbler|vermin/i, id: 'nibbler', pack: 1 },
    { re: /crawler|den there/i, id: 'palecrawler', pack: 1 },
    { re: /ridgehound|wol(f|ves)|hounds?\b/i, id: 'ridgehound', pack: 1 },
  ];
  const DEFAULT = { pack: 'ridgehound', great: 'cragmaw' }, BIG = {}; for (const r of ROWS) if (r.big) BIG[r.id] = 1;
  /* the body a foe has, from its words; kind = pack or great. The same words always give the same body */
  function bodyOf(kind, words) { const r = ROWS.find(x => x.re.test(words) && (kind === 'pack' ? x.pack : x.big)); return r ? r.id : DEFAULT[kind] || null; }
  /* the figure to draw: the body itself if units.js has it, else the nearest that it has */
  const rowOf = id => ROWS.find(x => x.id === id);
  function figure(id, kinds) { const r = rowOf(id), f = (r && r.fig) || id; if (!f || !kinds || kinds[f]) return f; return ((r && r.alt) || []).find(a => kinds[a]) || (r && r.big ? DEFAULT.great : DEFAULT.pack); }
  const API = { ROWS, BIG, bodyOf, figure, isBig: id => !!BIG[id], scaleOf: id => { const r = rowOf(id); return (r && r.scale) || 1; } }; if (root) root.HexBodies = API; if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
