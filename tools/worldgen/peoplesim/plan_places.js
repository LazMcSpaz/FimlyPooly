/* plan_places.js: what stands where: every building of note in the town's record, each set as near as it fits to where such a thing belongs.
   Reads: T, listed, great, greatAt, inbound, market, heart, fronts and the plot tools. Writes: P.buildings, rank, unplaced, hideouts, onSquare.
   Dice: P.R. May use: plan_tools.js, plan_plots.js. */
const { TAU, hyp, dist } = require('./plan_tools.js');
const { BUILT } = require('./plan_plots.js');
const NOT_PLACED = ['bridge', 'walls', 'settlement', 'road', 'cisterns', 'quarter', 'work', 'orchard', 'market']; /* drawn some other way, or not at all */
const HALL_FROM = 60; /* homes: any town this large has a hall and a shrine, even if its record never mentions them */
const SMITHY_PER = 250; /* homes that keep one more smithy busy */
const FAR_BANK = 400; /* metres: how much further off the wrong side of the river counts */
const RIM = { from: 1.04, to: 1.6 }; /* in town radii: where things that stand outside a town are looked for */
const SMALLER = [1, 0.85, 0.7]; /* a crowded town gives a building less ground before it gives it none */
const SECOND_INN_FROM = 500, A_SMITHY_FROM = 150; /* homes */
const FORM = x =>
  /school|college|library/i.test(x.kind + x.name) ? 'cloister' : /hall|lodge|guild/i.test(x.kind + x.name) ? 'hall' : /granar/.test(x.kind) ? 'barn' : null;

/* the list of what must stand, each with the spot it would like, its front and depth in metres */
function wishes(P) {
  const { T, R, RAD, want, at, listed, great, greatAt, inbound, market, heart } = P;
  const specials = [],
    hideouts = [];
  const square = listed.filter(x => x.kind === 'memorial' || (x.kind === 'landmark' && /lamp/i.test(x.name)));
  const add = (x, spot, w, d, more) => specials.push({ ...x, spot, w, d, ...more });
  if (greatAt) add(great, greatAt, 22, 24, { yard: 4 });
  let turn = R() * TAU;
  const about = r => {
    turn += 2.4 + (R() - 0.5);
    return [heart[0] + Math.cos(turn) * r, heart[1] + Math.sin(turn) * r];
  };
  const mr = i => (market.length ? market[Math.min(market.length - 1, i)] : heart);
  const gateway = k => {
    const e = inbound[k % inbound.length],
      line = e && e.cells ? e.cells.map(at) : [heart];
    return line.find(p => dist(p, heart) < RAD * 0.62) || heart;
  };
  let roads = 0;
  const onRoad = k => { const e = inbound[k % inbound.length], line = e && e.cells ? e.cells.map(at) : [heart]; return line.find(p => dist(p, heart) < RAD * 1.2) || heart; };
  /* the spot nearest the heart where the town meets open water */
  const byWater = () => {
    const edge = T.stilts ? P.DEEP * 0.85 : -14;
    for (let r = 10; r < RAD * 2; r += 4) { const p = [heart[0] + Math.cos(T.sea) * r, heart[1] + Math.sin(T.sea) * r]; if (P.seaD(...p) > edge) return p; }
    return heart;
  };
  for (const x of listed) {
    const n = x.name || '';
    if ((x === great && greatAt) || square.includes(x) || NOT_PLACED.includes(x.kind)) continue;
    if (x.kind === 'hall' && /^a hall/.test(n)) add({ ...x, name: 'the town hall' }, mr(2), 23, 17, { form: 'hall' });
    else if (x.kind === 'shrine') add(x, about(38), 15, 19, { yard: 4, form: 'shrine' });
    else if (x.kind === 'granary') add(x, about(RAD * 0.6), 26, 11, { form: 'barn' });
    else if (x.kind === 'road shrine') add(x, onRoad(roads++), 6, 6, { outside: 1, form: 'shrine' });
    else if (/watch-tower|on the ridge/.test(n)) add(x, about(RAD * 1.2), 8, 8, { outside: 1 });
    else if (['harbour', 'boatyard'].includes(x.kind) && T.sea != null) add(x, byWater(), x.kind === 'harbour' ? 30 : 22, x.kind === 'harbour' ? 7 : 16, {});
    else if (x.kind === 'building') add(x, about(RAD * 0.8), 26, 26, { open: 1 });
    else if (x.kind === 'inn') add(x, mr(market.length - 2), 18, 20, { form: 'court' });
    else if (x.kind === 'smithy') add(x, gateway(2), 11, 11, {});
    else if (x.kind === 'healer') add(x, about(56), 17, 15, { form: 'cloister' });
    else if (x.hidden) hideouts.push(x); /* a syndicate has no sign over its door: it gets a plain house (plan_fields.js) */
    else if (x.kind === 'guild hall') add(x, about(46), 17, 26, { form: 'guild' });
    else add(x, about(x.kind === 'landmark' ? 50 : 62), 19, 18, { form: FORM(x) });
  }
  if (want >= HALL_FROM && !listed.some(x => x.kind === 'hall')) add({ kind: 'hall', name: 'the town hall', plain: 1 }, mr(2), 20, 15, { form: 'hall' });
  if (want >= HALL_FROM && !listed.some(x => x.kind === 'shrine')) {
    const faith = Object.entries(T.faithShares || {}).sort((a, b) => b[1] - a[1])[0];
    add({ kind: 'shrine', name: faith ? `a shrine to ${faith[0]}` : 'the shrine', plain: 1 }, about(38), 13, 16, { yard: 3, form: 'shrine' });
  }
  /* a town whose record names no inn or smithy still has them (worlds made before goals_keepers.js) */
  if (!listed.some(x => x.kind === 'inn')) add({ kind: 'inn', name: 'the inn', plain: 1 }, mr(market.length - 2), 18, 20, { form: 'court' });
  if (want > SECOND_INN_FROM) add({ kind: 'inn', name: 'a second inn', plain: 1 }, gateway(1), 15, 17, {});
  for (let k = listed.some(x => x.kind === 'smithy') ? 1 : 0; k < Math.max(want > A_SMITHY_FROM ? 1 : 0, Math.min(3, 1 + Math.floor(want / SMITHY_PER), (T.crafts || {}).smith || 0)); k++)
    add({ kind: 'smithy', name: ['the smithy', 'a second smithy', 'a third smithy'][k], plain: 1 }, gateway(k + 2), 11, 11, {});
  const isLord = w => /\(lord\)/.test(w);
  const fams = Object.entries(T.families)
    .filter(f => f[0] !== '?')
    .sort((a, b) => b[1].some(isLord) - a[1].some(isLord) || b[1].length - a[1].length); /* the lord's house first, nearest the heart */
  fams.forEach(([h, who], k) => {
    const lord = who.some(isLord);
    add({ kind: 'family', name: h, who, lord }, about(34 + k * 13), lord ? 25 : 19, lord ? 23 : 18, { yard: 2, cls: 'manor', form: 'court' });
  });
  Object.assign(P, { hideouts, onSquare: square.map(x => ({ kind: x.kind, name: x.name })) });
  return specials;
}

function places(P) {
  const { R, RAD, fronts, edgeOf, shape, fits, middleOf } = P;
  const specials = wishes(P),
    buildings = [],
    unplaced = [];
  let rank = 1;
  const { heart, river, riverWidth } = P;
  const across = p => {
    for (let k = 0; river && k <= 12; k++) {
      const q = [p[0] + ((heart[0] - p[0]) * k) / 12, p[1] + ((heart[1] - p[1]) * k) / 12];
      if (river.some(r => dist(r, q) < riverWidth)) return true;
    }
    return false;
  };
  /* the hall and the lord's house stand on the market's side of the river, where the inner wall can guard them */
  const guarded = x => x.kind === 'hall' || x.lord;
  for (const x of specials) {
    const F = fronts.map(f => [dist(f.p, x.spot) + (guarded(x) && across(f.p) ? FAR_BANK : 0), f]).sort((a, b) => a[0] - b[0]);
    let done = false;
    for (const small of SMALLER) {
      if (done) break;
      for (const [, f] of F) {
        const e = edgeOf(f);
        if (!e || (x.outside ? hyp(...e.at) < RAD * RIM.from || hyp(...e.at) > RAD * RIM.to : hyp(...e.at) > RAD * 1.02)) continue;
        if (x.outside && P.seaD(...e.at) > -14) continue;
        if (x.open && P.seaD(...e.at) > -14) continue; /* worked land: never on the boards over the water */
        const y = x.yard || 0,
          big = shape(e.at, e.a, x.w * small + 2 * y, x.d * small + 2 * y, 0);
        if (!fits(big, BUILT)) continue;
        const p = [e.at[0] + Math.cos(e.a) * y, e.at[1] + Math.sin(e.a) * y],
          q = shape(p, e.a, x.w * small, x.d * small, (R() - 0.5) * 1.5);
        const { spot, w, d, history, yard, ...rest } = x;
        done = true;
        buildings.push({ ...rest, rank: rank++, lot: big, shape: q, at: middleOf(q), face: e.a });
        break;
      }
    }
    /* a tower on a ridge needs no road: any clear ground beyond the houses will do */
    for (let k = 0; x.outside && !done && k < 60; k++) {
      const a = k * 2.4, r = RAD * (RIM.from + 0.1 + k * 0.008), c = [Math.cos(a) * r, Math.sin(a) * r];
      if (P.seaD(...c) > -14) continue;
      const q = shape(c, a, x.w, x.d, 0);
      if (!fits(q, BUILT)) continue;
      const { spot, w, d, history, yard, ...rest } = x;
      done = true;
      buildings.push({ ...rest, rank: rank++, lot: q, shape: q, at: middleOf(q), face: a });
    }
    if (!done) unplaced.push(x.name || x.kind);
  }
  Object.assign(P, { buildings, rank, unplaced });
}
module.exports = { places };
