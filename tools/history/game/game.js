// Sellswords of Gahturiyu, v2: the game layer on top of the people sim (game mode).
// Time runs in days; the island's history ticks once a season (every 91 days) whatever the company is doing.
// The company moves freely over the island (paths found over the real terrain), takes contracts drawn from what is
// actually happening, and fights battles in rounds whose choices depend on where and what the fight is.
// Money follows the generator's scale: a labourer earns about 7 coins a day (10 bits to a coin).
// Every player input goes through act(), which logs it, so a save is the seed plus the list of inputs.
(function (root) {
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const SEASON = ['', 'Spring', 'Summer', 'Autumn', 'Winter'];
  const SEASON_DAYS = 91, MILES_PER_CELL = 1.25;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const PEOPLE_TRAIT = { Roduro: 'steady', Horaro: 'brute', Qotiro: 'scout', Tadoro: 'medic' };
  const TRAITS = { steady: 'keeps their nerve (never deserts)', brute: 'hits hard (+25% in a fight)', scout: 'sees ambushes coming (lets you turn an ambush)', medic: 'patches the wounded (faster healing)', archer: 'a good archer (adds the "Archers loose" order in fights)', mage: 'a hedge-mage: can cast one working (a spell) each fight', knife: 'a syndicate knife: good at break-ins and quiet killing', oath: 'a sword-company veteran (helps with command)' };
  const PEOPLE_NAME = { Roduro: 'Roduro', Horaro: 'Horaro', Qotiro: 'Qotiro', Tadoro: 'Ṭaḍoro' };
  const money = n => { n = Math.max(0, n); if (n > 0 && n < 1) return Math.round(n * 10) + ' bits'; const c = Math.round(n); return c.toLocaleString('en-US') + (c === 1 ? ' coin' : ' coins'); };
  // terrain cost per cell (land letters from the island map; capitals carry a river)
  const COST = { p: 1, f: 1.5, h: 1.6, b: 2.2, r: 1.7, m: 3.5, s: 5, i: 2, v: 4, w: Infinity, l: Infinity };

  /* CALLS-BEGIN: captain's calls battle rules, copied from battle_test/sim.js by embed_calls.py; edit there */
  const CALLS = (function () {
'use strict';
const W = 30, H = 24, TPS = 5;
const P = {
  hit: 0.07, hitImpact: 0.2, cd: 10, reach: 1.3, engage: 3.6, wallForm: 5,
  sp: { adv: 0.17, fight: 0.26, charge: 0.42, wall: 0, hold: 0, wait: 0, back: 0.3, swing: 0.38, loose: 0, follow: 0.4 }, spWallAdv: 0.11, spSlot: 0.3, spFlee: 0.5,
  wallCut: 0.6, wallAt: 0.7, wallArrow: 0.3, heavyArrow: 0.5, flankMul: 2, softMul: 1.6, backMul: 1.6, recklessMul: 1.5, freeMul: 2.5, breakCounter: 0.45, chargeLen: 30, heavyImpact: 0.5,
  arrowHit: 0.07, arrowCd: 11, arrowRange: 10.5,
  nvHit: 0.03, nvFlank: 0.06, nvImpact: 0.06, nvFall: 0.12, nvFled: 0.04, nvRest: 0.004, nvCap: 0.0008, nvWall: 0.0006, nvHeart: 0.012, nvChief: 0.3, chiefAt: 1.15, nvOut: 0.003, nvTired: 0.001,
  fleeAt: 0.2, groupBreakNv: 0.3, groupBreakN: 0.67, rout: [{ left: 0.6, soft: 0.85, nv: 0.45 }, { left: 0.45, soft: 0.8, nv: 0.38 }], nvBreak: 0.08, nvBreakNear: 0.14,
  stMelee: 0.0035, stCharge: 0.011, stRest: 0.008,
  deadChance: 0.33, packN: 1.3, climb: 0.006, callGap: 40, maxCalls: 4, maxT: 600,
  foeAt: 1, foeN: 1, ourDf: 1.15, level: { easy: 0.75, even: 1, hard: 1.2 }, planN: { rush: 1, wing: 1, shoot: 1, reserve: 1, chief: 1, storm: 1.45, ram: 1.5, volley: 1.8, wallhold: 0.75, sally: 0.8, rampart: 0.8, tunnel: 1.25, barricade: 0.95, sidepass: 2.1 }, planN13: { barricade: 1.03, packrush: 1.1 },   /* rules 13: the barricade was too safe */
};
const KIND = {
  m: { hp: 2, at: 1.0, df: 1.0 },            // your foot
  a: { hp: 2, at: 0.55, df: 0.8 },           // archers, either side
  c: { hp: 3, at: 1.6, df: 1.5 },            // your captain
  f: { hp: 2, at: 0.9, df: 0.9 },            // their foot
  h: { hp: 3, at: 1.2, df: 1.35 },           // their heavy men
  l: { hp: 3, at: 1.5, df: 1.45 },           // their chief (or a pack's leader)
  w: { hp: 2, at: 1.05, df: 0.85, spd: 1.35, nv: 0.72 }, // a pack beast: quick, lightly built
  B: { hp: 18, at: 3.1, df: 2.5 },           // a great beast: one body that takes a lot of killing and hits all round it
};
const BEASTPLANS = { pack: ['packrush', 'circle'], great: ['brute', 'lair'] }, BEASTPLANS_UNDER = { pack: ['packrush'], great: ['brute', 'lair'] };
const COMPANY = { L: [['Kinazo', 2], ['Save', 1], ['Nedura', 1], ['Roworiro', 2]], C: [['Zonazo', 3], ['Wahilo', 2], ['Lahilo', 1], ['Mehimelo', 2], ['Dogeo', 1]], R: [['Pemelona', 2], ['Teworo', 1], ['Menehiwe', 2], ['Wehinehi', 1]],
  A: [['Xetlizo', 2], ['Kaʻeha', 1], ['Nedushura', 1], ['Rurishuqa', 2]], V: [['Duraʻu', 2], ['Maʻeduke', 2], ['Hekano', 1]] };
const SIDEW = { L: 'left', C: 'centre', R: 'right' };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const clone = S => JSON.parse(JSON.stringify(S));
const standing = u => u.hp > 0 && !u.fled && !u.out;
function rnd(S) { S.seed = (S.seed + 0x6D2B79F5) | 0; let t = S.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
function say(S, text, w, key) { if (S.quiet) return; if (key) { if (S.said[key]) return; S.said[key] = 1; } S.log.push({ t: S.t, s: text, w: w || 1 }); }

function addGroup(S, id, side, role, label, x, y, spec, stance, tgt, extra) {
  const g = { id, side, role, label, stance, tgt: tgt || null, ax: x, ay: y, fx: 0, fy: side === 0 ? -1 : 1, since: -99, n: 0, n0: 0, nv: 1, st: 1, cx: x, cy: y, eng: false, main: null, broke: false, cols: 5, pl: /bandits|archers|men|guard/.test(label) };
  if (extra) Object.assign(g, extra);
  S.groups[id] = g; S.gids.push(id); let rank = 0;
  for (const sp of spec) { const kind = sp[0], n = sp[1];
    for (let k = 0; k < n; k++) { const K = KIND[kind]; const raw = sp[2] ? sp[2][k] : null, real = raw && !Array.isArray(raw); const nm = real ? [raw.name, 1] : raw; const lvl = nm ? nm[1] : 1;
      const u = { i: S.units.length, s: side, k: kind, g: id, x, y, hp: K.hp, mx: K.hp, at: K.at * (side === 0 ? (real ? raw.at : 1 + 0.12 * (lvl - 1)) * S.outMul : P.foeAt * S.foeAt), df: K.df * (side === 0 ? P.ourDf * (real ? raw.df : 1 + 0.08 * (lvl - 1)) : 1), nv: 0, st: 1, cd: Math.floor(rnd(S) * P.cd), rank: rank++, name: nm ? nm[0] : null, lvl, id: real ? raw.id : null,
        fled: false, out: false, eng: false, ne: -1, nd: 99, lf: 1, le: 0, hit1: false, dis: false, mom: -9, atkT: -9, atkI: -1, hitT: -9, sx: x, sy: y };
      u.nv = kind === 'l' || kind === 'c' ? 1 : side === 0 ? 0.68 + 0.05 * (lvl - 1) + rnd(S) * 0.1 : (kind === 'h' ? 0.74 : kind === 'a' ? 0.56 : KIND[kind].nv || 0.62) + rnd(S) * 0.12;
      if (real && raw.w) u.hp = Math.max(1, K.hp - raw.w);
      u.nv0 = u.nv; S.units.push(u); g.n0++; } }
  g.n = g.n0; g.cols = Math.max(1, g.n0 <= 6 ? g.n0 : Math.ceil(g.n0 / 2)); return g;
}

function beastSetup(S, e, N, Nk, mult) { const pl = S.plan, xs = { L: 6.5, C: 15, R: 23.5 };
  if (S.beast.kind === 'great') { const g = e('eG', 'beast', S.beast.name, xs.C, pl === 'lair' ? 3.4 : 4.6, [['B', 1]], pl === 'lair' ? 'hold' : 'adv', 'C');
    for (const u of S.units) if (u.k === 'B') { u.hp = u.mx = clamp(Math.round(KIND.B.hp * (S.rv >= 13 ? 1.3 : 1) * mult), 4, 40); u.hp = Math.max(2, Math.round(u.mx * clamp(S.beast.hpMul, 0.3, 1))); } return; }
  const fast = { fast: true };
  if (pl === 'circle') { e('eC', 'centre', 'the ' + S.beast.noun + ' in the centre', xs.C, 5.5, [['l', 1], ['w', Nk(3 * P.packN)]], 'adv', 'C', fast);
    e('eL', 'left', 'the ' + S.beast.noun + ' on the left', 3.5, 4.2, [['w', N(5 * P.packN)]], 'hold', null, fast); e('eR', 'right', 'the ' + S.beast.noun + ' on the right', W - 3.5, 4.2, [['w', N(5 * P.packN)]], 'hold', null, fast); return; }
  e('eL', 'left', 'the ' + S.beast.noun + ' on the left', xs.L, 5.5, [['w', N(4 * P.packN)]], 'adv', 'L', fast); e('eC', 'centre', 'the ' + S.beast.noun + ' in the centre', xs.C, 5.5, [['l', 1], ['w', Nk(5 * P.packN)]], 'adv', 'C', fast); e('eR', 'right', 'the ' + S.beast.noun + ' on the right', xs.R, 5.5, [['w', N(4 * P.packN)]], 'adv', 'R', fast); }
const beastUnit = S => S.units.find(u => u.k === 'B');
/* ground: walls you hold, walls you storm, or a narrow passage underground */
function groundOf(g) { if (!g || !g.kind) return null; const lv = clamp(g.level | 0, 0, 3);
  if (g.kind === 'walls') return { kind: 'walls', level: lv, wy: 14, holder: 0, gx0: 13.6, gx1: 16.4, gate: 16 + 8 * lv, gate0: 16 + 8 * lv, open: false };
  if (g.kind === 'siege') return { kind: 'siege', level: lv, wy: 9.5, holder: 1, gx0: 13.6, gx1: 16.4, gate: 16 + 8 * lv, gate0: 16 + 8 * lv, open: false };
  if (g.kind === 'delve') return { kind: 'delve', level: 0, band: [9.5, 20.5] };
  return null; }
const GROUNDPLANS = { walls: ['storm', 'ram', 'volley'], siege: ['wallhold', 'sally', 'rampart'], delve: ['tunnel', 'barricade', 'sidepass'] };
const inGate = (Gd, u) => Gd.gx0 != null && u.x >= Gd.gx0 && u.x <= Gd.gx1;
const across = (S, a, d) => { const Gd = S.ground; if (!Gd || Gd.wy == null) return false; if ((a.y - Gd.wy) * (d.y - Gd.wy) >= 0) return false; return !(Gd.open && inGate(Gd, a) && inGate(Gd, d)); };
function groundClamp(S, u) { const Gd = S.ground; if (!Gd) return;
  if (Gd.band) u.x = clamp(u.x, Gd.band[0] + 0.35, Gd.band[1] - 0.35);
  if (Gd.wy == null || u.over || !standing(u)) return;
  if (u.wn == null) u.wn = u.s === Gd.holder ? Gd.holder === 1 : Gd.holder === 0;   /* which side of the wall this unit is on: north or not */
  if (Gd.open && inGate(Gd, u)) { u.wn = u.y < Gd.wy; return; }   /* in the gateway: free to pass, and on whichever side it ends up */
  const y0 = u.y; if (u.wn) u.y = Math.min(u.y, Gd.wy - 0.45); else u.y = Math.max(u.y, Gd.wy + 0.45);
  if (Gd.open && Math.abs(u.y - y0) > 0.05) u.x += clamp(15 - u.x, -0.22, 0.22); }   /* held at the wall with the gate open: work along it toward the gate */
function groundTick(S, C) { const Gd = S.ground; if (!Gd || Gd.wy == null) return; const atk = 1 - Gd.holder;
  for (const u of C.st[atk]) { if (u.over || !standing(u) || u.k === 'a') continue; const atWall = Math.abs(u.y - Gd.wy) < 0.7, g = S.groups[u.g];
    if (!atWall) continue;
    if (Gd.gate != null && !Gd.open && Gd.gx0 != null && Math.abs(u.x - 15) < 1.8) { if (g.ram && !Gd.ramAt) { Gd.ramAt = S.t; say(S, atk === 1 ? 'The ram reaches the gate. It starts to pound.' : 'Your ram reaches their gate. It starts to pound.', 3, 'ramat'); } Gd.gate -= g.ram ? 0.08 : 0.015; if (!Gd.half && Gd.gate < Gd.gate0 * 0.5) { Gd.half = true; say(S, 'The gate is splitting under the blows.', 3, 'ramhalf'); } if (Gd.gate <= 0) { Gd.open = true; Gd.openT = S.t; for (const id of S.gids) S.groups[id].ram = false; say(S, atk === 1 ? 'The gate gives way! They are coming through.' : 'The gate gives way! The way in is open.', 5, 'gate'); } continue; }
    if (!['charge', 'fight', 'adv'].includes(g.stance)) continue;
    const pc = P.climb * (Gd.barricade ? 3 : 1) * (1 - 0.2 * Gd.level) * (g.ladders ? 1.8 : 1) * (atk === 1 && S.pushLadders ? 0.4 : 1);
    if (rnd(S) < pc) { u.over = true; say(S, atk === 1 ? (Gd.barricade ? 'They are over the barricade.' : 'Ladders go up. Their men are coming over the wall.') : (Gd.barricade ? 'Your men are over the barricade.' : 'Your men are up the ladders and over the wall.'), 3, 'over' + atk); } } }
function groundSetup(S, e, N, Nk) { const pl = S.plan, Gd = S.ground;
  if (Gd.kind === 'walls') { const ty = 5.5;
    if (pl === 'storm') { e('eL', 'left', 'their left', 6.5, ty, [['f', N(5)]], 'adv', 'L'); e('eC', 'centre', 'their centre', 15, ty, [['h', N(1)], ['f', N(4)]], 'adv', 'C'); e('eR', 'right', 'their right', 23.5, ty, [['f', N(5)]], 'adv', 'R'); for (const id of ['eL', 'eC', 'eR']) S.groups[id].ladders = true; }
    else if (pl === 'ram') { e('eG', 'ram', 'the ram crew', 15, ty, [['h', Nk(3)], ['f', N(3)]], 'adv', 'C', { ram: true }); e('eL', 'left', 'their left', 6.5, 4.5, [['f', N(4)]], 'hold', null); e('eR', 'right', 'their right', 23.5, 4.5, [['f', N(4)]], 'hold', null); }
    else { e('eL', 'left', 'their left', 6.5, 4.2, [['f', N(4)]], 'hold', null); e('eC', 'centre', 'their centre', 15, 4.2, [['f', N(4)]], 'hold', null); e('eR', 'right', 'their right', 23.5, 4.2, [['f', N(4)]], 'hold', null); }
    e('eA', 'archers', 'their archers', 15, pl === 'volley' ? 5.4 : 3, [['a', pl === 'volley' ? Nk(7) : N(3)]], 'loose', null, pl === 'volley' ? { cols: 8 } : undefined); e('eK', 'chief', 'their chief', 15, 1.6, [['l', 1]], 'wait', null); return; }
  if (Gd.kind === 'siege') { const ty = 8.4;
    e('eL', 'left', 'their left', 6.5, ty, [['f', N(pl === 'rampart' ? 3 : 4)]], 'hold', null); e('eR', 'right', 'their right', 23.5, ty, [['f', N(pl === 'rampart' ? 3 : 4)]], 'hold', null);
    e('eC', 'centre', 'their centre', 15, ty, pl === 'sally' ? [['h', Nk(3)], ['f', N(3)]] : [['h', N(1)], ['f', N(3)]], 'hold', null);
    e('eA', 'archers', 'their archers', 15, 6.2, [['a', pl === 'rampart' ? Nk(7) : N(4)]], 'loose', null, pl === 'rampart' ? { cols: 8 } : undefined); e('eK', 'chief', 'their chief', 15, 3.4, [['l', 1]], 'wait', null); return; }
  /* delve: men in a passage */
  const xs = { L: 11.8, C: 15, R: 18.2 };
  if (pl === 'barricade') { Gd.wy = 8; Gd.holder = 1; Gd.barricade = true; Gd.level = 0; e('eL', 'left', 'their left', xs.L, 7.3, [['f', N(3)]], 'hold', null); e('eC', 'centre', 'their centre', xs.C, 7.3, [['h', N(1)], ['f', N(3)]], 'hold', null); e('eR', 'right', 'their right', xs.R, 7.3, [['f', N(3)]], 'hold', null); e('eA', 'archers', 'their archers', 15, 5, [['a', N(3)]], 'loose', null); }
  else if (pl === 'sidepass') { e('eC', 'centre', 'their centre', xs.C, 5.5, [['h', N(1)], ['f', Nk(4)]], 'adv', 'C'); e('eS', 'side', 'their men from the side passage', 19.6, 23.2, [['f', N(4)]], 'wait', null); }
  else { e('eL', 'left', 'their left', xs.L, 5.5, [['f', N(3)]], 'adv', 'L'); e('eC', 'centre', 'their centre', xs.C, 5.5, [['h', Nk(3)], ['f', N(2)]], 'adv', 'C'); e('eR', 'right', 'their right', xs.R, 5.5, [['f', N(3)]], 'adv', 'R'); }
  e('eK', 'chief', 'their chief', 15, 2, [['l', 1]], 'wait', null); }
function makeFight(cfg) {
  cfg = cfg || {};
  const S = { seed: ((cfg.seed | 0) ^ 0x9E3779B9) | 0, seed0: cfg.seed | 0, t: 0, units: [], groups: {}, gids: [], log: [], fx: [], call: null, hist: [], ncalls: 0, mid: 0, lastCall: -99, used: {}, said: {}, end: null, endT: 0,
    level: cfg.level || 'even', quiet: !!cfg.quiet, outMul: cfg.out || 1, foeAt: cfg.foeAt || 1, noCalls: !!cfg.noCalls, resvUsed: false, pull: 0, react: {}, capIn: false, capHarm: !!cfg.capHarm, rv: cfg.rv | 0, spells: cfg.spells | 0, cast: 0, mageWord: cfg.mageWord || null, ground: groundOf(cfg.ground), beast: cfg.beast ? { kind: cfg.beast.kind === 'great' ? 'great' : 'pack', name: cfg.beast.name || (cfg.beast.kind === 'great' ? 'the beast' : 'the pack'), noun: cfg.beast.noun || 'pack', hpMul: cfg.beast.hpMul || 1 } : null,
    stats: { ourDead: [], ourHurt: [], ourSaved: [], theirDown: 0, chargeBrokeOnUs: 0, chargeBrokeOnThem: 0, flankUs: 0, flankThem: 0, chiefDown: 0, firstBreak: null } };
  for (let i = 0; i < 4; i++) rnd(S);
  const plans = S.beast ? (S.ground && S.ground.kind === 'delve' ? BEASTPLANS_UNDER : BEASTPLANS)[S.beast.kind] : S.ground && GROUNDPLANS[S.ground.kind] ? GROUNDPLANS[S.ground.kind] : ['rush', 'wing', 'shoot', 'reserve', 'chief'];
  S.plan = cfg.plan && cfg.plan !== 'random' && ((!S.beast && !S.ground) || plans.includes(cfg.plan)) ? cfg.plan : plans[Math.floor(rnd(S) * plans.length)];
  S.wing = cfg.wing || (rnd(S) < 0.5 ? 'L' : 'R');
  const noV = cfg.company && !(cfg.company.V || []).length;   /* without a reserve the answers that use it are gone, so these two plans would be harder than the rest */
  const mult = (cfg.mult || (P.level[S.level] || 1) * P.foeN) * ((S.rv >= 13 && P.planN13[S.plan]) || P.planN[S.plan] || 1) * (noV ? ({ reserve: 0.85, shoot: 0.92 }[S.plan] || 1) : 1);
  let carry = 0; const N = n => { const x = n * mult + carry, r = Math.max(cfg.mult ? 0 : 1, Math.round(x)); carry = x - r; return r; }, Nk = n => { const x = n * mult + carry, r = Math.max(1, Math.round(x)); carry = x - r; return r; };   // in a real company's fight a minor group may come out empty; the group the plan rests on never does   // the rounding error is carried on, so the total comes out right
  // your company: the same men every time
  const CO = cfg.company || COMPANY, men = id => [['m', (CO[id] || []).length, CO[id] || []]];
  const GK = S.ground ? S.ground.kind : null, ox = GK === 'delve' ? { L: 11.8, C: 15, R: 18.2 } : { L: 6.5, C: 15, R: 23.5 }, oy = GK === 'walls' ? 15.2 : 17.5, ost = GK === 'walls' ? 'hold' : 'adv';
  addGroup(S, 'L', 0, 'left', 'your left', ox.L, oy, men('L'), ost, 'eL');
  addGroup(S, 'C', 0, 'centre', 'your centre', ox.C, oy, men('C'), ost, 'eC');
  addGroup(S, 'R', 0, 'right', 'your right', ox.R, oy, men('R'), ost, 'eR');
  addGroup(S, 'A', 0, 'archers', 'your archers', 15, GK === 'walls' ? 17.4 : 19.6, [['a', (CO.A || []).length, CO.A || []]], 'loose', null, { cols: Math.min(6, Math.max(4, Math.ceil((CO.A || []).length / 2))) });
  addGroup(S, 'V', 0, 'reserve', 'your reserve', 15, 22.9, men('V'), 'wait', null);
  addGroup(S, 'K', 0, 'cap', 'your captain', 15, 21.2, [['c', cfg.cap === false ? 0 : 1, [cfg.capUnit || [cfg.capName || 'The captain', 3]]]], 'follow', null, { follow: 'C', gap: 3.7, side2: 0 });
  // the enemy, by the plan they have chosen
  const e = (id, role, label, x, y, spec, stance, tgt, extra) => addGroup(S, id, 1, role, label, x, y, spec, stance, tgt, extra);
  const pl = S.plan, strong = S.wing, weak = strong === 'L' ? 'R' : 'L';
  const xs = { L: 6.5, C: 15, R: 23.5 };
  if (S.beast) beastSetup(S, e, N, Nk, mult);
  else if (S.ground) groundSetup(S, e, N, Nk);
  else if (pl === 'rush') {
    e('eL', 'left', 'their left', xs.L, 5.5, [['f', N(4)]], 'adv', 'L'); e('eC', 'centre', 'their centre', xs.C, 5.5, [['h', Nk(4)], ['f', N(4)]], 'adv', 'C'); e('eR', 'right', 'their right', xs.R, 5.5, [['f', N(4)]], 'adv', 'R');
    e('eA', 'archers', 'their archers', 15, 3, [['a', N(3)]], 'loose', null); e('eK', 'chief', 'their chief', 15, 1.6, [['l', 1]], 'wait', null);
  } else if (pl === 'wing') {
    e('e' + strong, strong === 'L' ? 'left' : 'right', 'their ' + SIDEW[strong], xs[strong], 5.5, [['h', Nk(3)], ['f', N(6)]], 'adv', strong);
    e('eC', 'centre', 'their centre', xs.C, 5.5, [['f', N(5)]], 'adv', 'C');
    e('e' + weak, weak === 'L' ? 'left' : 'right', 'their ' + SIDEW[weak], xs[weak], 4.5, [['f', N(3)]], 'hold', weak);
    e('eA', 'archers', 'their archers', 15, 3, [['a', N(3)]], 'loose', null); e('eK', 'chief', 'their chief', 15, 1.6, [['l', 1]], 'wait', null);
  } else if (pl === 'shoot') {
    e('eL', 'left', 'their left', xs.L + 1, 5.5, [['f', N(4)]], 'wall', 'L'); e('eC', 'centre', 'their centre', xs.C, 5.5, [['h', N(1)], ['f', N(4)]], 'wall', 'C'); e('eR', 'right', 'their right', xs.R - 1, 5.5, [['f', N(4)]], 'wall', 'R');
    e('eA', 'archers', 'their archers', 15, 3.2, [['a', Nk(7)]], 'loose', null, { cols: 8 }); e('eK', 'chief', 'their chief', 15, 1.6, [['l', 1]], 'wait', null);
  } else if (pl === 'reserve') {
    e('eL', 'left', 'their left', xs.L, 5.5, [['f', N(5)]], 'adv', 'L'); e('eC', 'centre', 'their centre', xs.C, 5.5, [['f', N(4)]], 'adv', 'C'); e('eR', 'right', 'their right', xs.R, 5.5, [['f', N(5)]], 'adv', 'R');
    e('eV', 'reserve', 'their fresh men', strong === 'L' ? 4.5 : W - 4.5, 2.8, [['h', N(1)], ['f', Nk(5)]], 'wait', null); e('eK', 'chief', 'their chief', 15, 1.6, [['l', 1]], 'wait', null); S.evSide = strong;
  } else { // chief: he leads from the front
    e('eG', 'guard', 'their chief and his guard', xs.C, 6.2, [['l', 1], ['h', N(4)]], 'adv', 'C'); e('eC', 'centre', 'their centre', xs.C, 4.4, [['f', N(3)]], 'adv', 'C');
    e('eL', 'left', 'their left', xs.L, 5.5, [['f', N(4)]], 'adv', 'L'); e('eR', 'right', 'their right', xs.R, 5.5, [['f', N(4)]], 'adv', 'R');
    e('eA', 'archers', 'their archers', 15, 2.6, [['a', N(3)]], 'loose', null);
    S.groups.C.tgt = 'eG';
  }
  S.n0 = [0, 0]; for (const u of S.units) if (u.k !== 'c') S.n0[u.s]++;
  const C = ctx(S); for (const id of S.gids) { slots(S, S.groups[id], C.mem[id]); for (const u of C.mem[id]) { u.x = u.sx; u.y = u.sy; } }
  groupStats(S, C);
  return S;
}

function ctx(S) { const C = { st: [[], []], mem: {} }; for (const id of S.gids) C.mem[id] = [];
  for (const u of S.units) if (standing(u)) { C.st[u.s].push(u); C.mem[u.g].push(u); }
  for (const id of S.gids) C.mem[id].sort((a, b) => a.rank - b.rank); return C; }
function slots(S, g, mem) { const n = mem.length; if (!n) return; const tight = g.stance === 'wall';
  const sx = tight ? 0.95 : 1.25, sy = 1.1, cols = Math.max(1, Math.min(n, g.cols || 5, tight ? 7 : 6)), px = -g.fy, py = g.fx;
  for (let k = 0; k < n; k++) { const r = Math.floor(k / cols), inRow = Math.min(cols, n - r * cols), c = k - r * cols, ox = (c - (inRow - 1) / 2) * sx, back = r * sy;
    mem[k].sx = g.ax + px * ox - g.fx * back; mem[k].sy = g.ay + py * ox - g.fy * back; } }
function set(S, id, stance, o) { const g = S.groups[id]; if (!g || g.broke || !g.n) return false; g.stance = stance; g.since = S.t; g.wallAdv = false; g.wp = null; g.roll = false; g.chgT = null; g.spd = 0; g.post = null; if (o) Object.assign(g, o);
  for (const u of S.units) if (u.g === id) { u.hit1 = false; u.dis = false; } return true; }
function groupStats(S, C) { for (const id of S.gids) { const g = S.groups[id], mem = C.mem[id]; g.n = mem.length; if (!g.n) { g.nv = 0; g.eng = false; continue; }
    let cx = 0, cy = 0, nv = 0, st = 0; for (const u of mem) { cx += u.x; cy += u.y; nv += u.nv; st += u.st; } g.cx = cx / g.n; g.cy = cy / g.n; g.nv = nv / g.n; g.st = st / g.n; } }
const oppo = (S, id) => { const m = { L: 'eL', C: 'eC', R: 'eR', eL: 'L', eC: 'C', eR: 'R', eG: 'C', eV: 'C' }[id]; if (id === 'C' && S.groups.eG && S.groups.eG.n) return 'eG'; return m; };
const alive = (S, id) => S.groups[id] && S.groups[id].n > 0;
const resvReady = S => alive(S, 'V') && S.groups.V.stance === 'wait';
const capUnit = S => S.units.find(u => u.k === 'c');
const chiefUnit = S => S.units.find(u => u.k === 'l');

// ---- one step of the fight ----
function step(S) {
  if (S.call || (S.end && S.t >= S.endT)) return;
  S.t++; S.fx = [];
  let C = ctx(S); groupStats(S, C);
  if (!S.end) { planTick(S, C); autoTick(S, C); }
  groupTick(S, C); unitTick(S, C); groundTick(S, C); nerveTick(S, C);
  C = ctx(S); groupStats(S, C); endTick(S, C);
  if (!S.end) checkMoments(S, C);
}

// the enemy follows the plan it came with
function planTick(S, C) { const G = S.groups, pl = S.plan, t = S.t;
  if (pl === 'rush' && t === 6) set(S, 'eC', 'charge', { tgt: 'C' });
  if (pl === 'wing' && t === 6) set(S, 'e' + S.wing, 'charge', { tgt: S.wing });
  if (pl === 'chief' && t === 6) set(S, 'eG', 'charge', { tgt: 'C' });
  if (pl === 'storm' && t === 8) for (const id of ['eL', 'eC', 'eR']) set(S, id, 'charge', { tgt: oppo(S, id), ladders: true });
  if (pl === 'ram' && t === 6) { set(S, 'eG', 'adv', { tgt: 'C', ram: true }); say(S, 'They bring a ram up the road toward the gate.', 3, 'ramup'); }
  if (pl === 'ram' && t === 70) for (const id of ['eL', 'eR']) set(S, id, 'charge', { tgt: oppo(S, id), ladders: true });
  if (pl === 'volley' && t === 110) { for (const id of ['eL', 'eC', 'eR']) set(S, id, 'charge', { tgt: oppo(S, id), ladders: true }); say(S, 'Their arrows stop. Now they come for the wall.', 3, 'vstorm'); }
  if (pl === 'sally' && t === 40 && S.ground && !S.ground.open) { S.ground.open = true; S.ground.openT = t; S.ground.sallied = true; set(S, 'eC', 'swing', { wp: [[15, 9.2], [15, 11.4]], swingTgt: 'C', tgt: 'C', swingThen: 'charge', spd: 0.45 }); say(S, 'They throw open the gate and come out at you!', 4, 'sally'); }
  if (pl === 'tunnel' && t === 6) for (const id of ['eL', 'eC', 'eR']) set(S, id, 'charge', { tgt: oppo(S, id) });
  if (pl === 'sidepass' && t === 6) set(S, 'eC', 'adv', { tgt: 'C' });
  if (pl === 'sidepass' && t === 30) { set(S, 'eS', 'charge', { tgt: alive(S, 'A') ? 'A' : alive(S, 'V') ? 'V' : 'C' }); say(S, 'Men burst out of a side passage behind you!', 4, 'side'); }
  if (pl === 'packrush' && t === 6) for (const id of ['eL', 'eC', 'eR']) set(S, id, 'charge', { tgt: oppo(S, id) });
  if (pl === 'brute' && t === 6) set(S, 'eG', 'charge', { tgt: 'C' });
  if (pl === 'circle' && t === 8) { for (const [id, x] of [['eL', 1.4], ['eR', W - 1.4]]) { const side = id === 'eL' ? 'L' : 'R', tg = alive(S, 'A') ? 'A' : alive(S, side) ? side : 'C'; set(S, id, 'swing', { wp: [[x, 11], [x, 18.5]], swingTgt: tg, tgt: tg, spd: 0.5, swingThen: 'charge', fast: true }); }
    set(S, 'eC', 'adv', { tgt: 'C', fast: true }); say(S, 'The ' + S.beast.noun + ' splits and runs wide, round both your sides.', 3, 'circ'); }
  if (S.archHold && t - S.archHold >= 60) { S.archHold = 0; for (const id of ['L', 'C', 'R']) if (G[id].n && G[id].stance === 'hold') set(S, id, 'fight', { tgt: 'eG' }); }
  if (S.siegeWait && t - S.siegeWait >= 55) { S.siegeWait = 0; for (const id of ['L', 'C', 'R']) if (G[id].n && G[id].stance === 'hold') set(S, id, 'charge', { tgt: oppo(S, id), ladders: true }); say(S, 'Now your men go in.', 3, 'goin'); }
  if (S.down && !S.upT && S.gids.some(id => G[id].side === 1 && G[id].stance === 'charge')) { S.upT = t; for (const u of S.units) if (u.s === 0 && u.k === 'm') u.at *= 0.85; say(S, 'Your men are slow to rise from behind the wall.', 2, 'rise'); }   /* slow to rise */
  if (S.upT && t - S.upT === 25) { for (const u of S.units) if (u.s === 0 && u.k === 'm') u.at /= 0.85; S.down = false; }
  if (S.sallyT && t - S.sallyT === 40) { if (G.eG && G.eG.n) { G.eG.ram = false; say(S, 'Your men smash the ram to pieces.', 4, 'ramgone'); } if (G.C.n) set(S, 'C', 'swing', { wp: [[15, 12.6], [15, 15.2]], swingThen: 'hold', spd: 0.45 }); }
  if (S.sallyT && t - S.sallyT >= 62 && S.ground.open && S.ground.gate > 0) { const inGap = S.units.some(u => standing(u) && inGate(S.ground, u) && Math.abs(u.y - S.ground.wy) < 1.2); if (!inGap) { S.ground.open = false; S.sallyT = 0; for (const u of S.units) if (!u.over && standing(u)) u.wn = u.y < S.ground.wy; say(S, 'The gate swings shut behind them.', 3, 'shut'); } }
  if (S.baitT && t >= S.baitT) { S.baitT = 0; for (const id of ['L', 'R']) if (G[id].n) set(S, id, 'charge', { tgt: 'eG' }); }
  if (pl === 'lair' && G.eG && G.eG.n && G.eG.stance === 'hold' && !G.eG.eng && t < 110) { const b = beastUnit(S); if (b && b.hp < b.mx - 1) { set(S, 'eG', 'charge', { tgt: alive(S, 'A') && S.archHold ? 'A' : nearestGroup(S, G.eG, 0) || 'C' }); S.archHold = 0; for (const id of ['L', 'C', 'R']) if (G[id].n && G[id].stance === 'hold') set(S, id, 'fight', { tgt: 'eG' }); say(S, 'Stung, it comes out of its lair at you.', 3, 'lairout'); } }
  if (pl === 'lair' && G.eG && G.eG.n && G.eG.stance === 'hold' && !G.eG.eng && t >= 110) { set(S, 'eG', 'charge', { tgt: nearestGroup(S, G.eG, 0) || 'C' }); say(S, 'It loses patience and comes out at you.', 3, 'lairout'); }
  if (pl === 'shoot' && !S.cameOut) { let near = false; for (const u of C.st[0]) if (u.k !== 'c' && u.y < 5.5 + 10.8) { near = true; break; }
    if (near) S.lastNear = t; const arch = G.eA;
    if ((t > 60 && t - (S.lastNear || 0) > 45) || (arch && (arch.eng || arch.n <= arch.n0 / 2)) || (t > 40 && ['eL', 'eC', 'eR'].some(id => G[id].n && G[id].n <= G[id].n0 * 0.5))) { S.cameOut = t;
      for (const id of ['eL', 'eC', 'eR']) if (G[id].n && !G[id].eng) set(S, id, 'adv', { tgt: oppo(S, id) });
      say(S, arch && arch.eng ? 'Their line turns to save its archers.' : 'They lose patience and come out from behind their shields.', 3, 'cameout'); } }
  if (pl === 'reserve' && G.eV && G.eV.n && G.eV.stance === 'wait') { const L = G.L, R = G.R; const hurt = t > 40 && [L, R].some(g => g.n0 && g.n <= g.n0 * 0.6);
    const pressed = t >= 20 && ((S.resvUsed && !S.guarding) || ['L', 'C', 'R'].some(id => G[id].n && G[id].stance === 'charge' && G[id].eng));
    if (t >= 50 || hurt || pressed) { const side = S.evSide; const ex = side === 'L' ? 1.6 : W - 1.6; const tg = alive(S, side) ? side : alive(S, 'C') ? 'C' : 'A';
      set(S, 'eV', 'swing', { wp: [[ex, 8], [ex, Math.min(H - 5, (G[tg].cy || 17) + 0.5)]], swingTgt: tg, tgt: tg }); S.evSide = side; say(S, 'Their fresh men are moving, round the ' + SIDEW[side] + '.', 3, 'evgo'); } }
  // idle enemy groups turn on anyone who comes round at them
  for (const id of S.gids) { const g = G[id]; if (g.side !== 1 || !g.n || g.eng || !['hold', 'wait', 'wall'].includes(g.stance) || g.role === 'chief' || g.role === 'archers') continue; if (id === 'eV' && pl === 'reserve') continue;
    let th = null, bd = 7.5; for (const jd of ['L', 'C', 'R', 'V']) { const h = G[jd]; if (!h.n || !['swing', 'charge', 'fight'].includes(h.stance)) continue; const flanking = h.stance === 'swing' || (h.tgt && h.tgt !== id && G[h.tgt] && (G[h.tgt].role === 'archers' || G[h.tgt].role === 'chief')); if (!flanking) continue;
      const d = Math.hypot(h.cx - g.cx, h.cy - g.cy); if (d < bd) { bd = d; th = jd; } }
    if (th) { S.react[id] = S.react[id] || t; if (t - S.react[id] >= 14) set(S, id, 'fight', { tgt: th }); } }
}

// what your own groups do without being told
function autoTick(S, C) { const G = S.groups;
  for (const id of S.gids) { const g = G[id]; if (!g.n || g.role === 'archers' || g.role === 'chief' || g.role === 'cap') continue;
    if (['wait', 'swing', 'back', 'follow'].includes(g.stance)) continue; if (S.pull && g.side === 0) continue;
    const t = g.tgt && G[g.tgt]; if (t && t.n > 0) continue;
    let best = null, bd = 1e9; for (const jd of S.gids) { const h = G[jd]; if (h.side === g.side || !h.n) continue; const d = Math.hypot(h.cx - g.cx, h.cy - g.cy) - (h.eng ? 3 : 0) + (h.role === 'archers' || h.role === 'chief' || h.role === 'cap' ? 3 : 0); if (d < bd) { bd = d; best = jd; } }
    if (!best) continue; const roll = g.roll; set(S, id, roll || g.stance === 'charge' ? 'charge' : 'fight', { tgt: best });
    if (g.side === 0 && g.role !== 'reserve') say(S, cap1(g.label) + ' turns on ' + G[best].label + '.', 2); }
  // a guarding reserve goes to meet theirs; any reserve goes in by itself when half the company is down
  const V = G.V; if (V.n && V.stance === 'wait') { const eV = G.eV;
    if ((S.used.giving || S.mid >= 2 || S.ncalls >= P.maxCalls) && S.t - (S.givingT == null ? -999 : S.givingT) > 60) { for (const id of ['C', 'L', 'R']) { const g = G[id]; const o = g.main && G[g.main] && G[g.main].n ? g.main : alive(S, oppo(S, id)) ? oppo(S, id) : null; if (!o) continue; if ((g.n && g.eng && g.n <= g.n0 * 0.5) || (!g.n && G[o].n)) { set(S, 'V', 'fight', { tgt: o }); S.resvUsed = true; say(S, 'Your reserve goes in on the ' + SIDEW[id] + ' without waiting for the word.', 3); break; } } } }
  { const A = G.A; if (A.n && A.stance === 'loose' && !S.archHold && !(S.archUp && S.t - S.archUp < 80)) { let fy = 0, k = 0; for (const id of ['L', 'C', 'R']) if (G[id].n && G[id].stance !== 'swing') { fy += G[id].ay; k++; } if (k) { const want = Math.max(6, Math.min(20, fy / k + 5.5)); A.ay += clamp(want - A.ay, -0.15, 0.15); } } }
  if (S.after && G[S.after.g].stance !== 'swing') { for (const id of S.after.gs) if (G[id].n && G[id].stance === 'hold') set(S, id, 'wall', { wallAdv: true, tgt: oppo(S, id) }); S.after = null; say(S, 'The rest of your line walks in behind its shields.', 2); }
  // a man being dragged out of the press
  if (S.save) { const w = S.units[S.save.i]; if (!standing(w)) S.save = null; else if (S.t >= S.save.t) { w.out = true; w.saved = true; S.stats.ourSaved.push(w.name); for (const u of C.mem[w.g]) u.nv = Math.min(u.nv0 + 0.1, u.nv + 0.06); say(S, w.name + ' is dragged clear of the fighting.', 3); for (const u of S.units) if (u.saveI === w.i) u.saveI = -1; S.save = null; } }
  if (S.pull && S.t - S.pull >= 26 && !S.end) { S.end = 'withdrew'; S.endT = S.t + 4; say(S, S.ground && S.ground.kind === 'delve' ? 'The company is back out of the passage.' : S.ground && S.ground.kind === 'walls' ? 'The company is off the wall.' : 'The company is clear of the field.', 4); }
}
function postOf(S, side) { const G = S.groups, X = G[side] && G[side].n ? G[side] : G.C.n ? G.C : null, out = side === 'L' ? -1 : 1; return [clamp((X ? X.cx : (side === 'L' ? 6.5 : 23.5)) + out * 3.6, 1.8, W - 1.8), clamp((X ? X.cy : 16) + 0.2, 3, H - 3)]; }
function guardFlank(S, side) { const G = S.groups, p = postOf(S, side);
  set(S, 'V', 'swing', { wp: [p], swingTgt: 'eV', tgt: 'eV', swingThen: 'wall', spd: 0.5, post: side }); S.resvUsed = true; G.V.guard = false; S.guarding = true; }
function nearestGroup(S, g, side) { let best = null, bd = 1e9; for (const jd of S.gids) { const h = S.groups[jd]; if (h.side !== side || !h.n || h.role === 'cap') continue; const d = Math.hypot(h.cx - g.cx, h.cy - g.cy); if (d < bd) { bd = d; best = jd; } } return best; }

function groupTick(S, C) { const G = S.groups;
  // which enemy group each group is mostly fighting
  const cnt = {}; for (const id of S.gids) { cnt[id] = {}; }
  for (const s of [0, 1]) for (const u of C.st[s]) { if (u.ne < 0 || u.nd > P.reach + 0.2) continue; const e = S.units[u.ne]; cnt[u.g][e.g] = (cnt[u.g][e.g] || 0) + 1; cnt[e.g][u.g] = (cnt[e.g][u.g] || 0) + 0.01; }
  for (const id of S.gids) { const g = G[id], mem = C.mem[id]; if (!g.n) continue;
    let main = null, mc = 0; for (const k in cnt[id]) if (cnt[id][k] > mc) { mc = cnt[id][k]; main = k; } g.eng = mc >= 1; g.main = main;
    if (g.eng && g.engT == null) g.engT = S.t;
    if (g.stance === 'wall' && g.wallAdv && g.eng) set(S, id, 'fight', {});
    if (g.stance === 'charge') { if (g.eng && g.chgT == null) g.chgT = S.t; if (g.chgT != null && S.t - g.chgT >= P.chargeLen) { const roll = g.roll; set(S, id, 'fight', {}); g.roll = roll; } } else g.chgT = null;
    // facing
    let dxF = 0, dyF = g.side === 0 ? -1 : 1; const look = main && G[main].n ? G[main] : g.tgt && G[g.tgt] && G[g.tgt].n ? G[g.tgt] : null;
    if (g.stance === 'swing' && g.wp && g.wp.length) { dxF = g.wp[0][0] - g.ax; dyF = g.wp[0][1] - g.ay; }
    else if (g.post && !g.eng && !(look && look.stance !== 'wait')) { dxF = g.post === 'L' ? -0.7 : 0.7; dyF = -0.7; }
    else if (look && g.stance !== 'wait' && g.stance !== 'loose' && g.stance !== 'follow') { dxF = look.cx - g.cx; dyF = look.cy - g.cy; }
    let l = Math.hypot(dxF, dyF) || 1; dxF /= l; dyF /= l; let fx = g.fx + (dxF - g.fx) * 0.35, fy = g.fy + (dyF - g.fy) * 0.35; l = Math.hypot(fx, fy); if (l < 0.05) { fx = dxF; fy = dyF; l = 1; } g.fx = fx / l; g.fy = fy / l;
    // where the group is going
    const st = g.stance;
    if (st === 'follow') { const f = G[g.follow] && G[g.follow].n ? G[g.follow] : G.C.n ? G.C : G.A.n ? G.A : null; if (f) { const tx = f.cx + (g.side2 || 0), ty = Math.min(H - 1.2, f.cy + g.gap); const dx = tx - g.ax, dy = ty - g.ay, d = Math.hypot(dx, dy); if (d > 0.3) { const m = Math.min(P.sp.follow, d); g.ax += dx / d * m; g.ay += dy / d * m; } } }
    else if (st === 'swing') { const wp = g.wp && g.wp[0]; if (!wp) { const then = g.swingThen || 'charge', post = g.post; set(S, id, then, { tgt: g.swingTgt && alive(S, g.swingTgt) ? g.swingTgt : nearestGroup(S, g, 1 - g.side), post }); g.swingThen = null; }
      else { const dx = wp[0] - g.ax, dy = wp[1] - g.ay, d = Math.hypot(dx, dy), sp = g.spd || P.sp.swing; if (d < 0.7) g.wp.shift(); else { g.ax += dx / d * sp; g.ay += dy / d * sp; } } }
    else if (st === 'back') { const dir = g.side === 0 ? 1 : -1; g.ay += dir * P.sp.back; g.backLeft = (g.backLeft == null ? 4 : g.backLeft) - P.sp.back; g.fx = 0; g.fy = -dir;
      if (g.ay < 1.5 || g.ay > H - 1.5 || g.backLeft <= 0) { g.ay = clamp(g.ay, 1.5, H - 1.5); if (!(S.pull && g.side === 0)) { const then = g.then || 'wall'; g.backLeft = null; set(S, id, then, {}); } } }
    else if (st === 'wall' && g.post && !g.eng) { const p = postOf(S, g.post), dx = p[0] - g.ax, dy = p[1] - g.ay, d = Math.hypot(dx, dy); if (d > 0.4) { const m = Math.min(0.28, d); g.ax += dx / d * m; g.ay += dy / d * m; } }
    else if (!g.eng) { const sp = (st === 'wall' ? (g.wallAdv ? P.spWallAdv : 0) : P.sp[st] || 0) * (g.fast ? 1.35 : 1); const t = g.tgt && G[g.tgt] && G[g.tgt].n ? G[g.tgt] : null;
      if (sp > 0 && t) { let nd = 1e9; for (const u of C.mem[g.tgt]) { const d = Math.hypot(u.x - g.ax, u.y - g.ay); if (d < nd) nd = d; } if (nd > 1.2) { const dx = t.cx - g.ax, dy = t.cy - g.ay, d = Math.hypot(dx, dy) || 1, m = Math.min(sp, nd - 1.1); g.ax += dx / d * m; g.ay += dy / d * m; } } }
    else if (st !== 'wall' && st !== 'hold') { g.ax += (g.cx + g.fx * 0.4 - g.ax) * 0.2; g.ay += (g.cy + g.fy * 0.4 - g.ay) * 0.2; }
    g.ax = clamp(g.ax, 1, W - 1); g.ay = clamp(g.ay, 1, H - 1);
    slots(S, g, mem); }
}

function unitTick(S, C) { const U = S.units, G = S.groups, all = C.st[0].concat(C.st[1]);
  for (const u of all) { let e = null, d2 = 1e9, f = 1, en = 0;
    for (const o of all) { if (o === u) continue; const dx = o.x - u.x, dy = o.y - u.y, q = dx * dx + dy * dy; if (o.s === u.s) { if (q < 4.84) f++; } else { if (q < 4.84) en++; if (q < d2) { d2 = q; e = o; } } }
    u.ne = e ? e.i : -1; u.nd = e ? Math.sqrt(d2) : 99; u.lf = f; u.le = en; u.eng = u.nd <= P.reach + 0.15; }
  for (const u of U) if (u.fled && !u.out && u.hp > 0) { u.y += (u.s === 0 ? 1 : -1) * P.spFlee; if (u.y < -1 || u.y > H + 1) u.out = true; }
  for (const u of all) { if (!standing(u)) continue; const g = G[u.g], st = g.stance; let e = u.ne >= 0 ? U[u.ne] : null, d = u.nd; if (e && !standing(e)) { e = null; d = 99; }
    if (u.cd > 0) u.cd--;
    // a man told to go for someone in particular
    if (u.pref != null && u.pref >= 0) { const p = U[u.pref]; if (standing(p)) { const dp = Math.hypot(p.x - u.x, p.y - u.y); if (dp <= 9 && !(e && d <= P.reach && dp > P.reach)) { e = p; d = dp; } } else u.pref = -1; }
    if (u.saveI != null && u.saveI >= 0) { const w = U[u.saveI]; if (standing(w)) { const dw = Math.hypot(w.x - u.x, w.y - u.y); if (!(e && d <= P.reach)) { if (dw > 0.9) { u.x += (w.x - u.x) / dw * P.sp.charge; u.y += (w.y - u.y) / dw * P.sp.charge; } continue; } } else u.saveI = -1; }
    const tired = st === 'charge' ? P.stCharge : u.eng ? P.stMelee : 0;
    if (u.k === 'a' && st === 'loose' && !(e && d < 2.6)) { shoot(S, C, u, g); u.st = Math.min(1, u.st + P.stRest * 0.5); moveTo(u, u.sx, u.sy, P.spSlot); continue; }
    if (e && d <= P.reach) {
      if (st === 'back') { if (!u.dis) { u.dis = true; if (e.cd <= 2) strike(S, C, e, u, { free: true }); } }
      else { if (u.cd <= 0) strike(S, C, u, e, {}); u.st = Math.max(0.2, u.st - P.stMelee); continue; } }
    const R = st === 'wall' || st === 'back' || st === 'swing' || st === 'follow' ? 0 : st === 'hold' ? 2.4 : st === 'wait' || st === 'loose' ? 2.2 : P.engage;
    const x0 = u.x, y0 = u.y;
    const qk = KIND[u.k].spd || 1;
    if (e && d <= Math.max(R, u.pref >= 0 ? 9 : 0)) moveTo(u, e.x, e.y, (st === 'charge' ? P.sp.charge : P.sp.fight) * qk, P.reach - 0.25, d);
    else moveTo(u, u.sx, u.sy, (st === 'charge' ? P.sp.charge + 0.04 : st === 'swing' ? (g.spd || P.sp.swing) + 0.05 : P.spSlot) * qk);
    const mv = Math.hypot(u.x - x0, u.y - y0); if (st === 'charge' && mv > 0.25) { u.mom = S.t; u.st = Math.max(0.2, u.st - P.stCharge); } else if (!u.eng && mv < 0.2) u.st = Math.min(1, u.st + P.stRest); else if (tired) u.st = Math.max(0.2, u.st - tired * 0.5);
  }
  // keep men from standing on each other
  for (let a = 0; a < all.length; a++) { const u = all[a]; if (!standing(u)) continue; for (let b = a + 1; b < all.length; b++) { const o = all[b]; if (!standing(o)) continue; const dx = o.x - u.x, dy = o.y - u.y; if (dx > 1 || dx < -1 || dy > 1 || dy < -1) continue; const min = o.s === u.s ? 0.8 : 0.72; let d = Math.hypot(dx, dy); if (d >= min) continue;
      let nx, ny; if (d < 0.01) { const a2 = rnd(S) * 6.283; nx = Math.cos(a2); ny = Math.sin(a2); d = 0; } else { nx = dx / d; ny = dy / d; } const p = (min - d) / 2; u.x -= nx * p; u.y -= ny * p; o.x += nx * p; o.y += ny * p; } }
  for (const u of all) { u.x = clamp(u.x, 0.5, W - 0.5); u.y = clamp(u.y, 0.5, H - 0.5); groundClamp(S, u); }
}
function moveTo(u, tx, ty, sp, stop, d) { const dx = tx - u.x, dy = ty - u.y; const l = d != null ? d : Math.hypot(dx, dy); if (l < 0.02) return; const m = Math.min(sp, stop != null ? Math.max(0, l - stop) : l); if (m <= 0) return; u.x += dx / l * m; u.y += dy / l * m; }

function strike(S, C, a, d, opt) { const ga = S.groups[a.g], gd = S.groups[d.g];
  const vx = a.x - d.x, vy = a.y - d.y, vl = Math.hypot(vx, vy) || 1, dot = (vx * gd.fx + vy * gd.fy) / vl, frontal = dot > 0.35;
  const wallOn = gd.stance === 'wall' && S.t - gd.since >= P.wallForm;
  const impact = ga.stance === 'charge' && !a.hit1 && S.t - a.mom <= 3;
  a.hit1 = true; a.cd = (a.k === 'B' ? 6 : P.cd) + Math.floor(rnd(S) * 4) - 1; a.atkT = S.t; a.atkI = d.i;
  if (impact && wallOn && frontal && a.k === 'B' && gd.brace && !gd.braced) { gd.braced = true; for (let k = 0; k < (S.rv >= 13 ? 9 : 6); k++) if (rnd(S) < 0.7 && standing(a)) hurt(S, C, a, d, {}); say(S, 'It runs onto the braced spears.', 4, 'brace'); }   /* braced spears: it pays once, hard */
  if (impact && wallOn && frontal && a.k !== 'l' && a.k !== 'B') { // a charge that meets a formed shield wall from the front breaks on it (their chief cuts his own way in)
    ga.brokeOn = (ga.brokeOn || 0) + 1; const nar = S.rv >= 13 && ((S.ground && S.ground.kind === 'delve') || a.k === 'w') ? 0.25 : 1;   /* rules 13: wolves dodge back off shields rather than breaking on them */ a.nv -= (a.k === 'w' ? 0.04 : gd.post ? 0.22 : 0.1) * nar; a.cd += Math.round((a.k === 'w' ? 3 : gd.post ? 10 : 6) * nar);   /* rules 13: in a passage they come on one at a time, so a broken charge costs them less */ /* a flank attack that meets shields where it expected an open side is shaken worse */ if (a.s === 1) S.stats.chargeBrokeOnUs++; else S.stats.chargeBrokeOnThem++;
    if (ga.brokeOn === 2) say(S, a.s === 1 ? 'Their charge breaks on your shields.' : 'Your charge breaks on their shields.', 4, 'brk' + a.g + gd.id);
    if (!S.quiet) S.fx.push({ k: 'block', a: a.i, d: d.i }); if (rnd(S) < (a.k === 'w' ? 0.2 * nar : P.breakCounter * nar)) hurt(S, C, a, d, {}); return; }
  const boss = a.s === 1 && a.k !== 'l' && S.plan === 'chief' ? chiefUnit(S) : null; const bossOn = boss && standing(boss) && Math.abs(boss.x - a.x) < 5.5 && Math.abs(boss.y - a.y) < 5.5;
  const A = a.at * (bossOn ? P.chiefAt : 1) * (0.8 + 0.2 * a.st) * (a.hp < a.mx ? 0.88 : 1) * (ga.stance === 'wall' ? P.wallAt : 1) * clamp(0.8 + 0.2 * a.lf / Math.max(1, a.le), 0.75, 1.25);
  const D = d.df * (0.5 + 0.5 * d.st); const flank = !frontal && d.k !== 'l' && d.k !== 'c' && (d.k !== 'B' || !opt.sweep);
  const soft = d.k === 'a' || (gd.stance === 'back' && !gd.room) || gd.stance === 'loose' || gd.stance === 'wait' || gd.stance === 'swing';
  let p = (impact ? P.hitImpact : P.hit) * 2 * A / (A + D);
  if (wallOn && frontal) p *= 1 - (1 - (S.rv >= 13 && ((S.ground && S.ground.kind === 'delve') || a.k === 'w') ? 0.8 : P.wallCut)) * clamp(gd.st, 0, 1);   /* rules 13: a passage wall is narrower, so it saves less */   // a wall loosens as the men tire
  if (flank) p *= P.flankMul; if (impact && soft) p *= P.softMul; if (impact && d.k === 'h' && frontal) p *= P.heavyImpact; if (gd.stance === 'back' && !gd.room) p *= P.backMul; if (gd.stance === 'charge') p *= P.recklessMul;
  if (opt.sweep) p *= 0.6; if (across(S, a, d)) p *= d.s === S.ground.holder ? (S.ground.barricade ? 0.6 : 0.44 - 0.05 * S.ground.level) : 1.15;   /* behind a wall */ if (d.saveT) p *= 0.6; if (a.saveI >= 0) p *= 1.3; if (opt.free) p *= P.freeMul;
  if (impact && !S.said['imp' + a.g + d.g]) say(S, a.s === 1 ? (a.k === 'B' ? cap1(S.beast.name) + ' crashes into ' + gd.label + '.' : 'Their charge goes into ' + gd.label + '.') : cap1(ga.label) + (ga.pl ? ' charge into ' : ' charges into ') + gd.label + '.', 3, 'imp' + a.g + d.g);
  if (flank) { if (a.s === 0) S.stats.flankUs++; else S.stats.flankThem++; ga.flN = (ga.flN || 0) + 1; if (ga.flN === 3 && ga.id !== gd.main) say(S, cap1(ga.label) + (ga.pl ? ' come in on the side of ' : ' comes in on the side of ') + gd.label + '.', 4, 'fl' + a.g + d.g); }
  if (rnd(S) < clamp(p, 0.01, 0.9)) hurt(S, C, d, a, { flank, impact }); else if (!S.quiet) S.fx.push({ k: 'miss', a: a.i, d: d.i });
  if (a.k === 'B' && !opt.sweep && standing(a)) { let k = 0; for (const o of C.st[d.s]) { if (o === d || !standing(o) || k >= 2) continue; if (Math.hypot(o.x - a.x, o.y - a.y) <= P.reach + 0.5) { k++; strike(S, C, a, o, { sweep: true }); } } }   /* a great beast lays into everyone round it */
}
function hurt(S, C, d, by, o) { d.hp -= 1; d.hitT = S.t; d.nv -= P.nvHit + (o.flank ? P.nvFlank : 0) + (o.impact ? P.nvImpact : 0);
  if (!S.quiet) S.fx.push({ k: o.arrow ? 'ahit' : 'hit', a: by ? by.i : -1, d: d.i });
  if (d.k === 'B' && d.hp > 0) { d.nv = 1; if (d.hp <= d.mx * 0.3) { if (!S.beastLow) { S.beastLow = S.t; say(S, cap1(S.beast.name) + ' is bleeding badly and slowing.', 3, 'blood'); } else if (!S.end && rnd(S) < 0.18) { d.fled = true; S.end = 'win'; S.endWhy = 'fled'; S.endT = S.t + 14; say(S, cap1(S.beast.name) + ' turns and flees, bleeding.', 5); } } return; }
  if (d.hp > 0) { if (d.s === 0 && d.name && d.k !== 'c' && d.hp === d.mx - 1) say(S, d.name + ' is wounded.', 1); if (d.k === 'c') say(S, 'Your captain is hurt, and fights on.', 3); return; }
  // down
  const G = S.groups, g = G[d.g]; for (const u of C.st[d.s]) { if (u === d || !standing(u)) continue; const q = Math.hypot(u.x - d.x, u.y - d.y); if (q <= 3.5) u.nv -= P.nvFall * (u.g === d.g ? 1 : 0.6); }
  for (const u of C.st[1 - d.s]) if (standing(u) && Math.hypot(u.x - d.x, u.y - d.y) <= 3.5) u.nv = Math.min(u.nv0 + 0.1, u.nv + P.nvHeart);
  if (d.s === 1) { S.stats.theirDown++; if (d.k === 'l') { S.stats.chiefDown = S.t; for (const u of C.st[1]) u.nv -= P.nvChief; say(S, S.beast ? 'Their leader is down! The ' + S.beast.noun + ' loses heart.' : 'Their chief is down! The fight goes out of his men.', 5, 'chief'); } }
  else if (d.k === 'c') { for (const u of C.st[0]) u.nv -= 0.15; S.stats.capDown = true;
    if (!S.capHarm) say(S, 'Your captain is down! He is carried out of the fight.', 5, 'capdown');
    else { d.dead = rnd(S) < P.deadChance * 0.75; if (d.dead) { for (const u of C.st[0]) u.nv -= 0.1; say(S, 'Your captain is cut down and killed!', 6, 'capdown'); } else say(S, 'Your captain is down, badly hurt, and is carried out of the fight.', 5, 'capdown'); } }
  else { const dead = rnd(S) < P.deadChance; d.dead = dead; (dead ? S.stats.ourDead : S.stats.ourHurt).push(d.name); say(S, dead ? d.name + ' is killed.' : d.name + ' goes down, badly hurt.', 2); }
}
function shoot(S, C, u, g) { if (u.cd > 0) return; const AR = S.ground && S.ground.kind === 'delve' ? 7.5 : P.arrowRange; const foes = C.st[1 - u.s]; let pool = [], fg = null;
  const fo = g.focus;
  if (fo === 'chief') { const c = chiefUnit(S); if (c && standing(c) && Math.hypot(c.x - u.x, c.y - u.y) <= AR) pool = [c]; }
  else if (fo && S.groups[fo] && S.groups[fo].n) { for (const e of foes) if (e.g === fo && standing(e) && Math.hypot(e.x - u.x, e.y - u.y) <= AR) pool.push(e); fg = fo; }
  if (!pool.length) { fg = null; let bd = 1e9, bg = null; for (const e of foes) { if (!standing(e) || e.eng) continue; const d = Math.hypot(e.x - u.x, e.y - u.y); if (d > AR) continue; if (d < bd) { bd = d; bg = e.g; } } if (bg) { for (const e of foes) if (e.g === bg && standing(e) && !e.eng && Math.hypot(e.x - u.x, e.y - u.y) <= AR) pool.push(e); }
    else { for (const e of foes) if (standing(e) && Math.hypot(e.x - u.x, e.y - u.y) <= AR * 0.8) pool.push(e); } }
  if (!pool.length) return; const t = pool[Math.floor(rnd(S) * pool.length)], gt = S.groups[t.g], d = Math.hypot(t.x - u.x, t.y - u.y);
  u.cd = P.arrowCd + Math.floor(rnd(S) * 5); u.atkT = S.t; u.atkI = t.i;
  const wallOn = gt.stance === 'wall' && S.t - gt.since >= P.wallForm;
  const p = P.arrowHit * (wallOn ? P.wallArrow : 1) * (t.k === 'h' ? P.heavyArrow : t.k === 'B' ? 0.7 : t.k === 'l' ? 0.8 : t.k === 'c' ? 0.5 : 1) * (fo === 'chief' && t.k === 'l' ? 4 : 1) * (fo === 'eG' && t.k === 'B' ? 1.6 : 1) * (t.eng ? 0.5 : 1) * (gt.stance === 'swing' ? 0.6 : 1) * (1.1 - 0.3 * d / AR) * (0.9 + 0.1 * u.lvl) * (S.ground && S.ground.wy != null && t.s === S.ground.holder && !t.over && across(S, u, t) ? (0.5 - 0.06 * S.ground.level) * (S.down && t.s === 0 ? 0.6 : 1) : 1);
  const hit = rnd(S) < p; if (!S.quiet) S.fx.push({ k: 'arrow', a: u.i, d: t.i, hit });
  say(S, u.s === 0 ? 'Your archers are shooting into ' + gt.label + '.' : 'Their arrows are falling on ' + gt.label + '.', 1, 'vol' + u.s + t.g);
  if (wallOn && !hit) say(S, u.s === 1 ? 'Your shields take most of the arrows.' : 'Their shields take most of your arrows.', 2, 'shld' + u.s);
  if (hit) hurt(S, C, t, u, { arrow: true });
}

function nerveTick(S, C) { const G = S.groups; const cap = capUnit(S), chief = chiefUnit(S);
  for (const s of [0, 1]) for (const u of C.st[s]) { if (!standing(u) || u.k === 'c' || u.k === 'l' || u.k === 'B') continue; const g = G[u.g]; let d = 0;
    if (!u.eng) d += P.nvRest; if (g.stance === 'wall') d += P.nvWall;
    const lead = s === 0 ? cap : chief; if (lead && standing(lead) && Math.abs(lead.x - u.x) < 5.5 && Math.abs(lead.y - u.y) < 5.5) d += P.nvCap;
    if (u.le >= 2 * u.lf) d -= P.nvOut; else if (u.le > u.lf) d -= P.nvOut * 0.4; if (u.st < 0.3) d -= P.nvTired;
    u.nv = d > 0 ? Math.min(Math.max(u.nv, u.nv0), u.nv + d) : Math.max(0, u.nv + d);
    if (u.nv < P.fleeAt && rnd(S) < (P.fleeAt + 0.03 - u.nv) * 0.6) flee(S, C, u); }
  for (const id of S.gids) { const g = G[id]; if (!g.n || g.broke || g.role === 'chief' || g.role === 'cap') continue; let n = 0, nv = 0; for (const u of C.mem[id]) if (standing(u) && u.k !== 'l') { n++; nv += u.nv; } if (!n) continue; nv /= n;
    if (nv < 0.34 && g.eng) say(S, cap1(g.label) + (g.pl ? ' are wavering.' : ' is wavering.'), 2, 'wav' + id);
    if (nv < P.groupBreakNv && n <= g.n0 * P.groupBreakN) { g.broke = true; for (const u of C.mem[id]) if (standing(u) && u.k !== 'l') flee(S, C, u, true); if (!S.stats.firstBreak) S.stats.firstBreak = { id, t: S.t, side: g.side };
      for (const u of C.st[g.side]) if (standing(u) && u.k !== 'l' && u.k !== 'c') u.nv -= Math.hypot(u.x - g.cx, u.y - g.cy) <= 8 ? P.nvBreakNear : P.nvBreak;
      say(S, cap1(g.label) + (g.pl ? ' break and run!' : ' breaks and runs!'), 4, 'brk' + id); } }
}
function flee(S, C, u, quiet) { if (u.fled) return; u.fled = true; for (const o of C.st[u.s]) if (o !== u && standing(o) && Math.hypot(o.x - u.x, o.y - u.y) <= 3) o.nv -= P.nvFled; }

function sideCount(S, C, s) { let n = 0, nv = 0, k = 0; for (const u of C.st[s]) if (u.k !== 'c') { n++; const g = S.groups[u.g]; if (u.k !== 'a' && u.k !== 'l' && g.stance !== 'wait') { nv += u.nv; k++; } } return { n, nv: k ? nv / k : 0, f: n / Math.max(1, S.n0[s]) }; }
function endTick(S, C) { if (S.end) return; const us = sideCount(S, C, 0), them = sideCount(S, C, 1);
  if (!S.said.met) for (const u of C.st[0]) if (u.eng) { say(S, S.beast ? 'They are on you.' : 'The lines meet.', 2, 'met'); S.metT = S.t; break; }
  const r0 = P.rout[0], r1 = P.rout[1]; const routThem = them.n === 0 || them.f <= r1.left || (them.f <= r1.soft && them.nv < r1.nv), routUs = us.n === 0 || us.f <= r0.left || (us.f <= r0.soft && us.nv < r0.nv);
  if (routThem) { S.endWhy = them.f <= r1.left ? 'hard' : 'soft'; for (const u of C.st[1]) u.fled = true; S.end = 'win'; S.endT = S.t + 14; say(S, !S.beast ? 'Their line breaks. They run!' : S.beast.kind === 'great' ? cap1(S.beast.name) + ' is dead.' : 'The ' + S.beast.noun + ' breaks and scatters!', 5); }
  else if (routUs && !S.pull) { S.endWhy = us.f <= r0.left ? 'hard' : 'soft'; for (const u of C.st[0]) if (u.k !== 'c') u.fled = true; S.end = 'loss'; S.endT = S.t + 14; say(S, 'Your line breaks. The men run!', 5); }
  else if (S.t >= P.maxT) { S.end = 'partial'; S.endT = S.t; say(S, 'Both sides draw apart, bloodied. Neither will go on.', 5); }
}

// ---- the captain's calls ----
const optList = (...o) => o.filter(Boolean);
const MOM = [
  { id: 'plan', when: (S, C) => S.t >= (S.plan === 'sidepass' ? 32 : S.plan === 'volley' ? 20 : 12), build: (S) => { const pl = S.plan, X = S.wing, Y = X === 'L' ? 'R' : 'L', G = S.groups, BN = S.beast ? cap1(S.beast.name) : '';
      if (pl === 'storm') return { v: 'storm', title: 'They come at the wall with ladders all along it.', focus: ['eL', 'eC', 'eR'], arrow: ['eC', 'C'], opts: [
        { k: 'even', t: 'Man the wall evenly', d: 'Every stretch held. No stretch held hard.' },
        { k: 'push', t: 'Push the ladders down as they go up', d: 'Fewer of them get over. Your men lean out over the wall to do it.' },
        { need: 'V', k: 'resv', t: 'Keep the reserve back for whoever gets over', d: 'Those who climb over meet fresh men. The wall itself is thinner.' }] };
      if (pl === 'ram') return { v: 'ram', title: 'They bring a ram up to the gate.', focus: ['eG'], arrow: ['eG', 'C'], opts: [
        { k: 'shore', t: 'Shore up the gate', d: 'Beams and carts behind it. It holds longer.' },
        { need: 'A', k: 'arch', t: 'Archers on the ram crew', d: 'Kill the men on the ram and it stops.' },
        { need: 'C', k: 'sally', t: 'Open the gate and smash the ram', d: 'Your centre goes out at them. The gate stands open while you do.' }] };
      if (pl === 'volley') return { v: 'volley', title: 'Their arrows sweep the top of the wall.', focus: ['eA'], arrow: ['eA', 'C'], opts: [
        { k: 'down', t: 'Get down behind the wall', d: 'Few arrows find anyone. The men are slow to rise when they come.' },
        { need: 'A', k: 'shootback', t: 'Shoot back at their archers', d: 'Your archers are on the wall too. Arrows both ways.' },
        { need: 'L', k: 'out', t: 'Send your left out at their archers', d: 'Bold. Out through the gate and across open ground.' }] };
      if (pl === 'wallhold' || pl === 'sally' || pl === 'rampart') return { v: 'siege', title: pl === 'rampart' ? 'Their wall is lined with archers.' : 'They hold the wall and wait for you.', focus: ['eC'], arrow: ['C', 'eC'], opts: [
        { k: 'ladders', t: 'Ladders all along the wall', d: 'Every man climbs. Many fall, some get over.' },
        { k: 'ram', t: 'Ram the gate', d: 'Your centre takes the ram in. The rest wait out of arrow range.' },
        { need: 'A', k: 'clear', t: 'Archers clear the wall top first', d: 'Slow. The wall is thinner when you go in.' }] };
      if (pl === 'tunnel') return { v: 'tunnel', title: 'They come at you down the passage.', focus: ['eL', 'eC', 'eR'], arrow: ['eC', 'C'], opts: [
        { k: 'wall', t: 'Shields across the passage', d: 'Nothing gets past. They break on you or not at all.' },
        { k: 'charge', t: 'Charge them in the dark', d: 'Quick and close. Nobody can go round anybody here.' },
        { need: 'A', k: 'arch', t: 'Archers shoot down the passage', d: 'They have nowhere to go. The light is poor.' }] };
      if (pl === 'barricade') return { v: 'barricade', title: 'They hold a barricade across the chamber ahead.', focus: ['eC'], arrow: ['C', 'eC'], opts: [
        { k: 'rush', t: 'Over the barricade, everyone', d: 'Hard and fast. They have the better footing.' },
        { k: 'smoke', t: 'Smoke them out with torches and oil', d: 'They choke and lose heart. It takes a while.' },
        { need: 'A', k: 'arch', t: 'Archers first, then go over', d: 'Thins them out. They shoot back.' }] };
      if (pl === 'sidepass') return { v: 'sidepass', title: 'Men burst out of a side passage behind you!', focus: ['eS'], arrow: ['eS', 'A'], opts: [
        { need: 'V', k: 'resv', t: 'The reserve turns on them', d: 'Fresh men meet them. The front is on its own.' },
        { k: 'turn', t: 'Your right turns round', d: 'They are caught between. Your right leaves the front.' },
        { need: 'A', k: 'fall', t: 'Archers back into the line', d: 'The archers get out of the way. Nobody stops the men behind.' }] };
      if (pl === 'packrush') return { v: 'packrush', title: 'The ' + S.beast.noun + ' comes straight at you, fast and low.', focus: ['eL', 'eC', 'eR'], arrow: ['eC', 'C'], opts: [
        { k: 'wall', t: 'Lock shields all along the line', d: 'They run onto a shield wall and break on it. Slow work after that.' },
        { k: 'fire', t: 'Torches out, and stand close', d: 'They fear fire. Fewer of them come on hard, but the men fight with one hand.' },
        { k: 'charge', t: 'Charge to meet them', d: 'Quick and bloody. They are quicker.' }] };
      if (pl === 'circle') return { v: 'circle', title: 'The ' + S.beast.noun + ' splits and runs wide, round both your sides.', focus: ['eL', 'eR'], arrow: null, opts: [
        { k: 'ring', t: 'Close into a ring round the archers', d: 'Shields face out on every side. Nothing gets to the archers.' },
        { need: 'A', k: 'arch', t: 'Archers shoot them as they come round', d: 'In the open they are easy marks. Those that get through reach the archers.' },
        { k: 'leader', t: 'Go for the leader in the centre', d: 'Kill the leader and the rest lose heart. Your sides are left open.' }] };
      if (pl === 'brute') return { v: 'brute', title: BN + ' charges straight at your centre.', focus: ['eG', 'C'], arrow: ['eG', 'C'], opts: [
        { k: 'brace', t: 'Brace spears in the centre', d: 'Spears set against the charge hurt it. Some of the men in front will be hurt too.' },
        { k: 'side', t: 'Give it room, hit it from both sides', d: 'The centre steps back. The left and right come in on its flanks.' },
        { need: 'A', k: 'arch', t: 'Every archer on it', d: 'Arrows from close range. It is a big mark, and a tough one.' }] };
      if (pl === 'lair') return { v: 'lair', title: BN + ' will not come out. It waits in its lair.', focus: ['eG'], arrow: null, opts: [
        { k: 'ring', t: 'Close in from three sides', d: 'The left and right go round to its flanks while the centre holds its front.' },
        { k: 'bait', t: 'Send the centre in to draw it, then the wings', d: 'The centre takes the first blows. The wings come in while it is busy.' },
        { need: 'A', k: 'arch', t: 'Shoot it from the edge first', d: 'Slow and safe while it stays put. It may come out at you angry.' }] };
      if (pl === 'rush') return { v: 'rush', title: 'Their heaviest men are running straight at your centre.', focus: ['eC', 'C'], arrow: ['eC', 'C'], opts: [
        { k: 'wall', t: 'Lock shields in the centre', d: 'A shield wall stops a charge that comes from the front.' },
        { k: 'charge', t: 'Charge to meet them', d: 'The two charges meet head on. The stronger men win it.' },
        { need: 'V', k: 'resv', t: 'Send the reserve into the centre', d: 'More men where the blow lands. You will have no reserve later.' }] };
      if (pl === 'wing') return { v: 'wing', title: 'They have put most of their men on the ' + SIDEW[X] + '. Their ' + SIDEW[Y] + ' is thin and hangs back.', focus: ['e' + X, X, 'e' + Y], arrow: ['e' + X, X], opts: [
        { need: 'LR', k: 'strike', t: 'Shields on the ' + SIDEW[X] + ', send the ' + SIDEW[Y] + ' round', d: 'Your ' + SIDEW[X] + ' only has to last. Your ' + SIDEW[Y] + ' breaks their thin wing and comes in on their side.' },
        { need: 'V', k: 'resv', t: 'Reserve to the ' + SIDEW[X], d: 'More men to meet their main blow. You will have no reserve later.' },
        { k: 'asis', t: 'Fight it as it stands', d: 'Every group meets what is in front of it.' }] };
      if (pl === 'shoot') return { v: 'shoot', title: 'They stand behind their shields and shoot. They want you to come to them.', focus: ['eL', 'eC', 'eR', 'eA'], arrow: null, opts: [
        { k: 'walk', t: 'Shields up and walk in', d: 'Slow. The shields take most of the arrows on the way.' },
        { need: 'Y', k: 'round', t: 'Send the ' + SIDEW[Y] + ' and the reserve round', d: 'They go for the archers. The rest walk in behind shields. Archers cannot stand against men at close quarters.' },
        { k: 'charge', t: 'Charge them now', d: 'Over quickly. But a charge breaks on a shield wall.' }] };
      if (pl === 'reserve') return { v: 'reserve', title: 'They come on in a line. A second body of fresh men hangs back on the ' + SIDEW[X] + '.', focus: ['eV'], arrow: null, opts: [
        { need: 'V', k: 'keep', t: 'Reserve to the ' + SIDEW[X] + ' flank, shields locked', d: 'Their fresh men will come round that side. A shield wall facing them stops a charge.' },
        { need: 'V', k: 'allin', t: 'Everyone in now, reserve too', d: 'Break their line before their fresh men arrive. If you are too slow, they come in on an open flank.' },
        { need: '!V', k: 'allin', t: 'Everyone in now', d: 'Break their line before their fresh men arrive. If you are too slow, they come in on an open flank.' },
        { need: '!V', k: 'refuse', t: 'Bend your ' + SIDEW[X] + ' back to face them', d: 'Your ' + SIDEW[X] + ' turns its shields toward the side they will come from. It no longer helps the line in front.' },
        { k: 'wall', t: 'Shield wall, and let them come', d: 'Strong from the front. Fresh men can still come round the side.' }] };
      return { v: 'chief', title: 'Their chief is out in front, with his best men round him.', focus: ['eG', 'C'], arrow: ['eG', 'C'], opts: [
        { need: 'A', k: 'arch', t: 'Every archer on the chief', d: 'If he falls, the fight goes out of his men. He is well armoured.' },
        { k: 'wall', t: 'Lock shields in the centre', d: 'A shield wall stops a charge that comes from the front.' },
        { k: 'duel', t: 'Go out and meet him yourself', d: 'Your captain leads the centre at him. A great deal rides on one fight.' }] }; } },
  { id: 'resvin', mid: true, when: (S, C) => { const g = S.groups.eV; return g && g.n && g.stance === 'swing' ? { side: S.evSide } : null; }, build: (S, c) => ({ v: resvReady(S) ? 'a' : 'b', title: 'Their fresh men are coming round your ' + SIDEW[c.side] + '.', focus: ['eV', c.side], arrow: ['eV', c.side], opts: optList(
        resvReady(S) ? { k: 'meet', t: 'Reserve to that flank, shields locked', d: 'Their charge comes in from the side. A shield wall facing it stops it.' } : { k: 'back', t: 'Pull the ' + SIDEW[c.side] + ' back to face them', d: 'It gives ground and locks shields. Men are lost breaking away.' },
        { need: 'A', k: 'arch', t: 'Turn the archers on them', d: 'Arrows thin them before they arrive. They still arrive.' },
        { k: 'push', t: 'Leave them. Break their line first', d: 'Everyone charges what is in front of them. It is a race.' }) }) },
  { id: 'chiefopen', mid: true, when: (S, C) => { const c = chiefUnit(S); if (!c || !standing(c) || S.t < 45) return null; const g = S.groups[c.g]; if (S.plan === 'chief' && g.role === 'guard' && g.n > 2) return null; return c.eng ? {} : null; }, build: (S) => ({ v: 'a', title: S.beast ? 'Their leader is in the thick of it now, with few of the ' + S.beast.noun + ' left round it.' : 'Their chief is in the front rank now, with few of his men left round him.', focus: [chiefUnit(S).g], arrow: null, opts: optList(
        capUp(S) && { k: 'duel', t: S.beast ? 'Go for it yourself' : 'Go for him yourself', d: (S.beast ? 'If it falls, the rest lose heart. ' : 'If he falls, the fight goes out of his men. ') + (S.capHarm ? 'Your captain could be wounded, or killed.' : 'If your captain goes down, he is carried out and the men lose heart.') },
        { need: 'A', k: 'arch', t: S.beast ? 'Every archer on their leader' : 'Every archer on the chief', d: S.beast ? 'Safer, and slower. It moves fast.' : 'Safer, and slower. He is well armoured.' },
        { k: 'leave', t: S.beast ? 'Leave it. Keep the line' : 'Leave him. Keep the line', d: 'Nothing changes.' }) }) },
  { id: 'giving', mid: true, when: (S, C) => { for (const id of ['L', 'C', 'R']) { const g = S.groups[id]; if (!g.n || !g.eng || g.broke || S.t - (g.engT || S.t) < 12) continue; const o = S.groups[g.main]; if (!o || o.n < Math.max(2, g.n)) continue; if (g.n <= g.n0 * 0.5 || g.nv < 0.38) return { g: id }; } return null; },
    build: (S, c) => { const nm = SIDEW[c.g]; return { v: resvReady(S) ? 'a' : 'b', title: 'Your ' + nm + ' is giving way.', focus: [c.g, S.groups[c.g].main], arrow: null, opts: optList(
        resvReady(S) ? { k: 'resv', t: 'Send the reserve to the ' + nm, d: 'Fresh men steady a line.' } : { need: 'A', k: 'arch', t: S.beast ? 'Archers shoot into what is pressing them' : 'Archers shoot into the men pressing them', d: 'Some arrows find their mark, even into a press.' },
        capUp(S) && { k: 'cap', t: S.ground ? 'Go and steady them yourself' : 'Ride over and steady them yourself', d: 'Men stand longer with the captain beside them. The rest of the line loses you.' },
        { k: 'back', t: 'Pull the ' + nm + ' back', d: 'It gives ground and locks shields. Men are lost breaking away.' }) }; } },
  { id: 'thin', mid: true, when: (S, C) => { if (S.ground && S.ground.wy != null && !S.ground.open) return null; let all = 0; for (const u of C.st[1]) all++; if (all < S.n0[1] * 0.5) return null; for (const id of ['L', 'R']) { const g = S.groups[id], o = S.groups['e' + id]; if (!g.n || !o || !o.n || !g.eng || g.main !== 'e' + id || g.stance === 'charge') continue; if (g.n >= g.n0 * 0.6 && (o.n <= o.n0 * 0.5 || o.nv < 0.36) && !o.broke) return { g: id }; } return null; },
    build: (S, c) => { const nm = SIDEW[c.g]; return { v: 'a', title: cap1(S.groups['e' + c.g].label) + ' is nearly done.', focus: ['e' + c.g, c.g], arrow: null, opts: [
        { k: 'roll', t: 'Break them and turn in on their centre', d: 'Your ' + nm + ' charges. When they run, it comes in on the side of their centre.' },
        { k: 'all', t: 'Everyone forward', d: 'The whole line charges. Tired men charge badly.' },
        { k: 'hold', t: 'Keep the line as it is', d: 'Nothing changes.' }] }; } },
  { id: 'man', mid: true, when: (S, C) => { if (S.t < 60 || (S.seed0 >>> 0) % 3 !== 0) return null; for (const u of C.st[0]) { if (u.k !== 'm' || u.hp !== 1 || !u.eng) continue; if (u.le >= 3 || (u.le >= 2 && u.lf === 1)) return { i: u.i }; } return null; },
    build: (S, c) => ({ v: 'a', title: S.units[c.i].name + ' is hurt and cut off in the press.', focus: [], mark: c.i, arrow: null, opts: [
        { k: 'save', t: 'Send two men in to drag him out', d: 'They leave a gap in the line while they do it.' },
        { k: 'leave', t: 'Hold the line', d: 'He must get out by himself, or not at all.' }] }) },
  { id: 'losing', end: true, gap: 20, when: (S, C) => { const us = sideCount(S, C, 0), them = sideCount(S, C, 1); return S.metT && us.f <= 0.8 && them.f >= 0.5 && (them.f - us.f >= 0.12 || us.nv < 0.5) ? {} : null; }, build: (S) => ({ v: 'a', title: 'The fight is going against you.', focus: [], arrow: null, opts: optList(
        { k: 'out', t: 'Pull the company out', d: 'The fight is lost, but most of the men walk away.' },
        capUp(S) && { k: 'cap', t: 'Go into the line yourself', d: 'The men take heart. ' + (S.capHarm ? 'Your captain could be wounded, or killed.' : 'If your captain goes down, he is carried out and the men lose heart.') },
        { k: 'stand', t: 'Stand and fight on', d: 'It may still turn.' }) }) },
  { id: 'waver', end: true, when: (S, C) => { if (S.ground && S.ground.wy != null && !S.ground.open) return null; const them = sideCount(S, C, 1), us = sideCount(S, C, 0); return S.metT && them.f <= 0.72 && them.nv < 0.5 && us.f > them.f ? {} : null; }, build: (S) => S.beast ? { v: 'b', title: 'The ' + S.beast.noun + ' is close to breaking.', focus: [], arrow: null, opts: [
        { k: 'press', t: 'Everyone forward, now', d: 'A hard push may scatter them at once. Tired men charge badly.' },
        { k: 'steady', t: 'Keep the line and let them break on it', d: 'Slower. Fewer of your men are hurt.' },
        { k: 'fire', t: 'Torches and shouting', d: 'They may run from fire. If not, nothing is lost.' }] } : ({ v: 'a', title: 'They are close to breaking.', focus: [], arrow: null, opts: [
        { k: 'press', t: 'Everyone forward, now', d: 'A hard push may break them at once. Tired men charge badly.' },
        { k: 'steady', t: 'Keep the line and let them break on it', d: 'Slower. Fewer of your men are hurt.' },
        { k: 'quarter', t: 'Call on them to throw down their arms', d: 'If they yield, it ends now. If they do not, they take heart.' }] }) },
  { id: 'breach', when: (S, C) => S.ground && S.ground.open && S.ground.openT != null && S.t - S.ground.openT >= 2 && !S.ground.sallied && S.ground.kind !== 'delve' ? {} : null, build: (S) => S.ground.holder === 0 ? { v: 'in', title: 'The gate is down! They are pouring in.', focus: ['C'], arrow: null, opts: optList(
        alive(S, 'V') && { k: 'resv', t: 'Reserve into the gap', d: 'Fresh men in the gateway. The best place to hold them.' },
        { k: 'wall', t: 'Fall back and make a shield wall', d: 'Give up the gate and hold behind it.' },
        { k: 'all', t: 'Everyone to the gate', d: 'Throw them back out. The wall is left empty.' }) } : { v: 'out', title: 'The gate is down! The way in is open.', focus: [], arrow: null, opts: optList(
        { k: 'pour', t: 'Everyone through the gate, now', d: 'Into the gap before they close it. Crowded and bloody.' },
        { k: 'hold', t: 'Take the gateway and wait', d: 'Your centre holds the gate. The rest come in steady.' },
        alive(S, 'V') && { k: 'resv', t: 'Send the reserve through', d: 'Fresh men into the gap. The rest keep at the wall.' }) } },
  { id: 'bleed', end: true, when: (S, C) => { const b = beastUnit(S); return S.beastLow && b && standing(b) && S.t - S.beastLow >= 4 ? {} : null; }, build: (S) => ({ v: 'a', title: cap1(S.beast.name) + ' is bleeding badly and slowing.', focus: ['eG'], arrow: null, opts: optList(
        { k: 'finish', t: 'Everyone in, finish it', d: 'It is weak, not dead. It can still kill.' },
        { need: 'A', k: 'arch', t: 'Stand back and shoot it', d: 'Safer. It may run before it falls.' },
        { k: 'let', t: 'Let it limp away', d: 'No more of your men are hurt. It is driven off, not killed.' }) }) },
];
function okNeed(S, nd) { if (!nd) return true; if (nd[0] === '!') return !okNeed(S, nd.slice(1)); for (const ch of nd) { const id = ch === 'Y' ? (S.wing === 'L' ? 'R' : 'L') : ch; if (!alive(S, id)) return false; } return true; }
function checkMoments(S, C) { if (S.noCalls || S.call || S.end || S.pull || S.ncalls >= P.maxCalls) return;
  for (const m of MOM) { if (S.used[m.id]) continue; if (m.mid && S.mid >= 2) continue; if (S.ncalls && S.t - S.lastCall < (m.gap || P.callGap)) continue; const c = m.when(S, C); if (!c) continue; const b = m.build(S, c === true ? {} : c);
    { let h = (S.seed0 ^ (S.t * 2654435761)) >>> 0; const o = b.opts; for (let i = o.length - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; const j = h % (i + 1); [o[i], o[j]] = [o[j], o[i]]; } }
    S.used[m.id] = 1; b.opts = b.opts.filter(o => okNeed(S, o.need)); if (b.opts.length < 2) continue;
    if (S.spells > 0 && m.id !== 'plan' && !m.end && b.focus && b.focus.some(id => id[0] === 'e' && alive(S, id))) b.opts.push({ k: 'spell', t: `Fire from the ${S.mageWord || 'mage'} (${S.spells} left)`, d: S.mageWord === 'firestone' ? 'A sheet of fire on the enemy where it matters most. You give no other order now.' : 'A sheet of fire on the enemy where it matters most. You give no other order now, and it may wear your mage down.' });
    S.call = { id: m.id, v: b.v, ctx: c === true ? {} : c, title: b.title, focus: b.focus || [], arrow: b.arrow || null, mark: b.mark == null ? -1 : b.mark, opts: b.opts, t: S.t }; return; } }

const GO = {
  'plan.storm.even': S => { for (const id of ['L', 'C', 'R']) set(S, id, 'hold', { tgt: oppo(S, id) }); },
  'plan.storm.push': S => { S.pushLadders = true; for (const u of S.units) if (u.s === 0 && u.k === 'm') u.df *= 0.9; },
  'plan.storm.resv': S => { set(S, 'V', 'swing', { wp: [[15, 18.2]], swingThen: 'hold', spd: 0.4 }); S.resvUsed = true; for (const u of S.units) if (u.s === 0 && u.k === 'm' && (u.g === 'L' || u.g === 'R')) u.df *= 0.92; },
  'plan.ram.shore': S => { S.ground.gate += 14; S.ground.half = S.ground.gate < S.ground.gate0 * 0.5; say(S, 'Beams and carts go up behind the gate.', 3); },
  'plan.ram.arch': S => { S.groups.A.focus = 'eG'; },
  'plan.ram.sally': S => { S.sallyT = S.t; for (const u of S.units) if (u.g === 'eG') { u.nv -= 0.25; u.at *= 0.7; u.df *= 0.8; } S.ground.open = true;   /* the crew is caught bunched at the ram, hands on the beam */ S.ground.openT = S.t; S.ground.sallied = true; set(S, 'C', 'swing', { wp: [[15, 14.8], [15, 12.4]], swingTgt: 'eG', tgt: 'eG', swingThen: 'charge', spd: 0.45 }); },
  'plan.volley.down': S => { S.down = true; S.downT = S.t; },
  'plan.volley.shootback': S => { S.groups.A.focus = 'eA'; },
  'plan.volley.out': S => { S.ground.open = true; S.ground.openT = S.t; S.ground.sallied = true; set(S, 'L', 'swing', { wp: [[15, 14.8], [15, 12.4], [11, 9]], swingTgt: 'eA', tgt: 'eA', swingThen: 'charge', spd: 0.45 }); },
  'plan.siege.ladders': S => { for (const id of ['L', 'C', 'R']) set(S, id, 'charge', { tgt: oppo(S, id), ladders: true }); },
  'plan.siege.ram': S => { set(S, 'C', 'adv', { tgt: 'eC', ram: true }); say(S, 'Your centre brings up the ram.', 3, 'ramup'); for (const id of ['L', 'R']) set(S, id, 'hold', {}); S.siegeWait = S.t; },
  'plan.siege.clear': S => { S.groups.A.focus = null; S.groups.A.ay = 13; S.archHold = 0; S.archUp = S.t; for (const id of ['L', 'C', 'R']) set(S, id, 'hold', {}); S.siegeWait = S.t; },
  'plan.tunnel.wall': S => { for (const id of ['L', 'C', 'R']) set(S, id, 'wall', { tgt: oppo(S, id) }); if (S.rv >= 13) { for (const u of S.units) if (u.s === 0 && u.g !== 'A') u.at *= 0.85; for (const id of ['L', 'C', 'R']) if (S.groups[id]) S.groups[id].since = S.t + 5; } },   /* rules 13: behind shields, fewer blows land */
  'plan.tunnel.charge': S => { for (const id of ['L', 'C', 'R']) set(S, id, 'charge', { tgt: oppo(S, id) }); },
  'plan.tunnel.arch': S => { S.groups.A.focus = 'eC'; for (const id of ['L', 'C', 'R']) set(S, id, 'hold', {}); },
  'plan.barricade.rush': S => { for (const id of ['L', 'C', 'R']) set(S, id, 'charge', { tgt: oppo(S, id), ladders: true }); },
  'plan.barricade.smoke': S => { for (const u of S.units) if (u.s === 1 && u.k !== 'l') { u.nv -= 0.18; u.at *= 0.88; } for (const id of ['L', 'C', 'R']) set(S, id, 'hold', {}); S.siegeWait = S.t; say(S, 'Smoke rolls over the barricade. They are coughing behind it.', 3); },
  'plan.barricade.arch': S => { S.groups.A.focus = 'eC'; for (const id of ['L', 'C', 'R']) set(S, id, 'hold', {}); S.siegeWait = S.t; },
  'plan.sidepass.resv': S => { set(S, 'V', 'charge', { tgt: 'eS' }); S.resvUsed = true; },
  'plan.sidepass.turn': S => { set(S, 'R', 'charge', { tgt: 'eS' }); },
  'plan.sidepass.fall': S => { S.groups.A.ay = Math.min(S.groups.A.ay, 18.6); S.archUp = S.t; },
  'breach.in.resv': S => { set(S, 'V', 'charge', { tgt: nearestGroup(S, S.groups.V, 1) || 'eC' }); S.resvUsed = true; },
  'breach.in.wall': S => { for (const id of ['L', 'C', 'R']) if (S.groups[id].n) set(S, id, 'swing', { wp: [[S.groups[id].cx, clamp(S.groups[id].cy + 2.6, 3, H - 2)]], swingThen: 'wall', spd: 0.4 }); },
  'breach.in.all': S => { for (const id of ['L', 'C', 'R']) set(S, id, 'charge', { tgt: nearestGroup(S, S.groups[id], 1) || 'eC' }); },
  'breach.out.pour': S => { for (const id of ['L', 'C', 'R']) set(S, id, 'swing', { wp: [[15, 10.4], [15, 8.2]], swingTgt: oppo(S, id), tgt: oppo(S, id), swingThen: 'charge', spd: 0.45 }); },
  'breach.out.hold': S => { set(S, 'C', 'swing', { wp: [[15, 9.6]], swingThen: 'wall', spd: 0.4 }); for (const id of ['L', 'R']) set(S, id, 'adv', { tgt: oppo(S, id) }); },
  'breach.out.resv': S => { set(S, 'V', 'swing', { wp: [[15, 10.4], [15, 8.2]], swingTgt: 'eC', tgt: 'eC', swingThen: 'charge', spd: 0.5 }); S.resvUsed = true; },
  'plan.packrush.wall': S => { for (const id of ['L', 'C', 'R']) set(S, id, 'wall', { tgt: oppo(S, id) }); },
  'plan.packrush.fire': S => { for (const u of S.units) if (u.s === 1 && u.k !== 'l') { u.nv -= 0.22; u.at *= 0.85; } for (const u of S.units) if (u.s === 0 && u.k === 'm') u.at *= 0.92; for (const id of ['L', 'C', 'R']) set(S, id, 'hold', { tgt: oppo(S, id) }); },
  'plan.packrush.charge': S => { for (const id of ['L', 'C', 'R']) set(S, id, 'charge', { tgt: oppo(S, id) }); },
  'plan.circle.ring': S => { const A = S.groups.A, cx = A.n ? A.cx : 15, cy = A.n ? A.cy : 19; for (const [id, dx, dy] of [['L', -2.8, 0.2], ['R', 2.8, 0.2], ['C', 0, -2.4]]) if (S.groups[id].n) set(S, id, 'swing', { wp: [[clamp(cx + dx, 2, W - 2), clamp(cy + dy, 3, H - 2)]], swingThen: 'wall', spd: 0.45 }); if (alive(S, 'V')) set(S, 'V', 'swing', { wp: [[cx, clamp(cy + 2.4, 3, H - 1.5)]], swingThen: 'wall', spd: 0.45 }); },
  'plan.circle.arch': S => { S.groups.A.focus = null; },
  'plan.circle.leader': S => { set(S, 'C', 'charge', { tgt: 'eC' }); const c = chiefUnit(S); if (c) for (const u of S.units) if (u.g === 'C') u.pref = c.i; },
  'plan.brute.brace': S => { set(S, 'C', 'wall', { tgt: 'eG', brace: true }); },
  'plan.brute.side': S => { set(S, 'C', 'back', { then: 'hold', room: true }); S.groups.C.backLeft = 3.5; for (const id of ['L', 'R']) set(S, id, 'charge', { tgt: 'eG' }); if (S.rv >= 13) for (const u of S.units) if (u.s === 0 && (u.g === 'L' || u.g === 'R')) u.at *= 1.6; },   /* rules 13: blows from the flank land where the hide is thin */
  'plan.brute.arch': S => { S.groups.A.focus = 'eG'; },
  'plan.lair.ring': S => { const b = S.groups.eG; for (const [id, x] of [['L', b.cx - 3.2], ['R', b.cx + 3.2]]) if (S.groups[id].n) set(S, id, 'swing', { wp: [[clamp(x, 1.5, W - 1.5), b.cy + 1.2]], swingTgt: 'eG', tgt: 'eG', swingThen: 'charge', spd: 0.4 }); set(S, 'C', 'wall', { tgt: 'eG', wallAdv: true }); },
  'plan.lair.bait': S => { set(S, 'C', 'charge', { tgt: 'eG' }); S.baitT = S.t + 14; },
  'plan.lair.arch': S => { S.groups.A.focus = 'eG'; S.groups.A.ay = Math.min(S.groups.A.ay, 12.5); for (const id of ['L', 'C', 'R']) set(S, id, 'hold', {}); S.archHold = S.t; },
  'bleed.a.finish': S => { for (const id of ['L', 'C', 'R', 'V']) if (S.groups[id].n && S.groups[id].stance !== 'wait') set(S, id, 'charge', { tgt: 'eG' }); },
  'bleed.a.arch': S => { S.groups.A.focus = 'eG'; for (const id of ['L', 'C', 'R']) if (S.groups[id].n) set(S, id, 'back', { then: 'wall' }); },
  'bleed.a.let': S => { const b = beastUnit(S); if (b) b.fled = true; S.end = 'partial'; S.endWhy = 'let'; S.endT = S.t + 10; for (const id of ['L', 'C', 'R', 'V']) if (S.groups[id].n) set(S, id, 'hold', {}); say(S, S.ground && S.ground.kind === 'delve' ? 'You let it go. It limps away into the dark.' : 'You let it go. It limps away into the wild.', 5); },
  'waver.b.press': S => GO['waver.a.press'](S),
  'waver.b.steady': S => GO['waver.a.steady'](S),
  'waver.b.fire': S => { let n = 0; for (const u of S.units) if (u.s === 1 && standing(u)) { u.nv -= 0.14; n++; } say(S, 'The torches go up, and the shouting.', 3); },
  'plan.rush.wall': S => { set(S, 'C', 'wall', { tgt: 'eC' }); },
  'plan.rush.charge': S => { set(S, 'C', 'charge', { tgt: 'eC' }); },
  'plan.rush.resv': S => { set(S, 'V', 'fight', { tgt: 'eC' }); S.resvUsed = true; },
  'plan.wing.strike': S => { const X = S.wing, Y = X === 'L' ? 'R' : 'L'; set(S, X, 'wall', { tgt: 'e' + X }); set(S, Y, 'charge', { tgt: 'e' + Y, roll: true }); },
  'plan.wing.resv': S => { const X = S.wing; set(S, 'V', 'fight', { tgt: 'e' + X }); S.resvUsed = true; },
  'plan.wing.asis': S => {},
  'plan.shoot.walk': S => { for (const id of ['L', 'C', 'R']) set(S, id, 'wall', { wallAdv: true, tgt: oppo(S, id) }); },
  'plan.shoot.round': S => { const Y = S.wing === 'L' ? 'R' : 'L', X = S.wing, ex = Y === 'L' ? 1.6 : W - 1.6; const tg = alive(S, 'eA') ? 'eA' : 'eC';
    set(S, Y, 'swing', { wp: [[ex, S.groups[Y].ay - 2], [ex, 3.4]], swingTgt: tg, tgt: tg, roll: true }); if (resvReady(S)) { set(S, 'V', 'swing', { wp: [[ex + (Y === 'L' ? 1.4 : -1.4), S.groups[Y].ay], [ex + (Y === 'L' ? 1.4 : -1.4), 4.6]], swingTgt: tg, tgt: tg, roll: true }); S.resvUsed = true; }
    set(S, X, 'wall', { wallAdv: true, tgt: 'e' + X }); set(S, 'C', 'wall', { wallAdv: true, tgt: 'eC' }); },
  'plan.shoot.charge': S => { for (const id of ['L', 'C', 'R']) set(S, id, 'charge', { tgt: oppo(S, id) }); },
  'plan.reserve.keep': S => { guardFlank(S, S.evSide || 'L'); S.used.resvin = 1; },
  'plan.reserve.allin': S => { for (const id of ['L', 'C', 'R']) set(S, id, 'charge', { tgt: oppo(S, id) }); set(S, 'V', 'charge', { tgt: 'eC' }); S.resvUsed = true; },
  'plan.reserve.refuse': S => { const X = S.evSide || 'L'; set(S, X, 'swing', { wp: [postOf(S, X)], swingTgt: 'eV', tgt: 'eV', swingThen: 'wall', spd: 0.4, post: X }); },
  'plan.reserve.wall': S => { for (const id of ['L', 'C', 'R']) set(S, id, 'wall', { tgt: oppo(S, id) }); },
  'plan.chief.arch': S => { S.groups.A.focus = 'chief'; },
  'plan.chief.wall': S => { set(S, 'C', 'wall', { tgt: 'eG' }); },
  'plan.chief.duel': S => { capIn(S, 'C'); for (const u of S.units) if (u.g === 'C' && standing(u)) u.nv = Math.min(u.nv0 + 0.15, u.nv + 0.1); set(S, 'C', 'charge', { tgt: 'eG' }); const c = chiefUnit(S), k = capUnit(S); if (c && k) k.pref = c.i; },
  'resvin.a.meet': S => { guardFlank(S, S.evSide || 'L'); },
  'resvin.b.back': (S, c) => { set(S, c.side, 'back', { backLeft: 3.5, then: 'wall', tgt: 'eV' }); },
  'resvin.a.arch': S => { S.groups.A.focus = 'eV'; }, 'resvin.b.arch': S => { S.groups.A.focus = 'eV'; },
  'resvin.a.push': S => { for (const id of ['L', 'C', 'R']) if (S.groups[id].tgt) set(S, id, 'charge', {}); }, 'resvin.b.push': S => { for (const id of ['L', 'C', 'R']) if (S.groups[id].tgt) set(S, id, 'charge', {}); },
  'chiefopen.a.duel': S => { const c = chiefUnit(S), k = capUnit(S); if (!c || !k) return; const near = nearestOur(S, c); capIn(S, near || 'C'); k.pref = c.i; },
  'chiefopen.a.arch': S => { S.groups.A.focus = 'chief'; },
  'chiefopen.a.leave': S => {},
  'giving.a.resv': (S, c) => { set(S, 'V', 'charge', { tgt: S.groups[c.g].main || oppo(S, c.g) }); S.resvUsed = true; },
  'giving.b.arch': (S, c) => { S.groups.A.focus = S.groups[c.g].main || oppo(S, c.g); },
  'giving.a.cap': (S, c) => capTo(S, c.g), 'giving.b.cap': (S, c) => capTo(S, c.g),
  'giving.a.back': (S, c) => { set(S, c.g, 'back', { backLeft: 3.5, then: 'wall' }); }, 'giving.b.back': (S, c) => { set(S, c.g, 'back', { backLeft: 3.5, then: 'wall' }); },
  'thin.a.roll': (S, c) => { set(S, c.g, 'charge', { roll: true }); for (const u of S.units) if (u.g === 'e' + c.g && standing(u)) u.nv -= 0.08; },
  'thin.a.all': S => { for (const id of ['L', 'C', 'R']) if (S.groups[id].tgt) set(S, id, 'charge', {}); },
  'thin.a.hold': S => {},
  'man.a.save': (S, c) => { const w = S.units[c.i]; if (!standing(w)) return; const fr = S.units.filter(u => u.s === 0 && standing(u) && u !== w && u.k === 'm').sort((a, b) => Math.hypot(a.x - w.x, a.y - w.y) - Math.hypot(b.x - w.x, b.y - w.y)).slice(0, 2); for (const u of fr) u.saveI = w.i; w.saveT = S.t + 9; S.save = { i: w.i, t: S.t + 9 }; },
  'man.a.leave': S => {},
  'losing.a.out': S => pullOut(S),
  'losing.a.cap': S => { const g = ['C', 'L', 'R'].map(id => S.groups[id]).filter(g => g.n).sort((a, b) => b.n - a.n)[0]; if (g) capIn(S, g.id); for (const u of S.units) if (u.s === 0 && standing(u)) u.nv = Math.min(u.nv0 + 0.15, u.nv + 0.15); },
  'losing.a.stand': S => {},
  'waver.a.press': S => { for (const id of ['L', 'C', 'R', 'V']) if (S.groups[id].n && S.groups[id].stance !== 'wait') set(S, id, 'charge', {}); for (const u of S.units) if (u.s === 1 && standing(u)) u.nv -= 0.03; },
  'waver.a.steady': S => { for (const id of ['L', 'C', 'R']) if (S.groups[id].n && S.groups[id].eng) set(S, id, 'wall', {}); },
  'waver.a.quarter': S => { let n = 0, nv = 0; for (const u of S.units) if (u.s === 1 && standing(u)) { n++; nv += u.nv; } nv = n ? nv / n : 0; const p = clamp(0.95 - nv * 1.5 + (1 - n / S.n0[1]) * 0.2, 0.08, 0.85);
    if (rnd(S) < p) { S.end = 'yield'; S.endT = S.t + 6; say(S, 'They throw down their arms.', 5); } else { for (const u of S.units) if (u.s === 1 && standing(u)) u.nv = Math.min(u.nv0 + 0.1, u.nv + 0.12); say(S, S.rv >= 6 ? 'They refuse your offer of quarter, and come on.' : 'They take it for weakness, and come on.', 4); } },
};
function nearestOur(S, c) { let b = null, bd = 1e9; for (const id of ['L', 'C', 'R']) { const g = S.groups[id]; if (!g.n) continue; const d = Math.hypot(g.cx - c.x, g.cy - c.y); if (d < bd) { bd = d; b = id; } } return b; }
function capUp(S) { const k = capUnit(S); return !!(k && standing(k)); }
function capIn(S, gid) { const k = capUnit(S); if (!k || !standing(k) || !S.groups[gid] || !S.groups[gid].n) return; k.g = gid; k.rank = -1; S.capIn = true; }
function capTo(S, gid) { const K = S.groups.K, k = capUnit(S); if (!k || !standing(k)) return; if (!K.n || k.g !== 'K') { capIn(S, gid); } else { K.follow = gid; K.gap = 1.7; K.side2 = 0; } for (const u of S.units) if (u.g === gid && standing(u)) u.nv = Math.min(u.nv0 + 0.15, u.nv + 0.2); }
function pullOut(S) { if (S.pull || S.end) return; S.pull = S.t; S.call = null; for (const id of ['L', 'C', 'R', 'V', 'A']) set(S, id, 'back', { backLeft: 99, then: 'back' }); say(S, 'You pull the company back out of the fight.', 4); }
function answer(S, k) { const c = S.call; if (!c) return false; const o = c.opts.find(x => x.k === k); if (!o) return false; S.call = null; S.ncalls++; S.lastCall = S.t; const m = MOM.find(x => x.id === c.id); if (m.mid) S.mid++;
  S.hist.push({ id: c.id, v: c.v, t: S.t, k, title: c.title, pick: o.t, opts: c.opts.map(x => ({ k: x.k, t: x.t })) });
  if (c.id === 'giving') S.givingT = S.t; say(S, 'Your order: ' + o.t.charAt(0).toLowerCase() + o.t.slice(1).replace(/ \(\d+ left\)$/, '') + '.', 3); if (k === 'spell') { castFire(S, c); return true; } const f = GO[c.id + '.' + c.v + '.' + k]; if (f) f(S, c.ctx); return true; }
function castFire(S, c) { S.spells--; S.cast++; const tg = (c.focus || []).find(id => id[0] === 'e' && alive(S, id)) || S.gids.filter(id => id[0] === 'e' && alive(S, id)).sort((a, b) => S.groups[b].n - S.groups[a].n)[0]; if (!tg) return;
  for (const u of S.units) if (u.s === 1 && u.g === tg && standing(u)) { const big = u.k === 'B'; u.hp = Math.max(1, Math.round(u.hp - u.mx * (big ? 0.18 : 0.35))); if (!big) u.nv = Math.max(0, u.nv - 0.2); }
  say(S, S.beast ? (tg === 'eG' ? 'Fire breaks over ' + S.beast.name + '. It screams and thrashes.' : 'Fire rolls over ' + (S.groups[tg].label || 'the pack') + '. The beasts yelp and scatter back.') : 'Fire rolls over ' + (S.groups[tg].label || 'their line') + '. Men burn and stagger back.', 4, 'blood'); }

function run(S, policy) { let guard = 0; while (!(S.end && S.t >= S.endT) && guard++ < 5000) { if (S.call) { answer(S, policy ? policy(S) : S.call.opts[0].k); continue; } step(S); } return S; }
const score = S => S.end === 'win' || S.end === 'yield' ? 1 : S.end === 'partial' ? 0.5 : S.end === 'withdrew' ? 0.2 : 0;
// how each answer to a call would have gone, from that moment on, over several sets of dice (no later calls)
function evalCall(snap, K, one, off) { const out = {}; off = off || 0; for (const o of snap.call.opts) { if (one && o.k !== one) continue; let s = 0, w = 0, dn = 0; for (let i = off; i < off + K; i++) { const T = clone(snap); T.quiet = true; T.noCalls = true; T.seed = (snap.seed + Math.imul(0x51ED27, i + 1)) | 0; answer(T, o.k); run(T); s += score(T); w += T.end === 'win' || T.end === 'yield' ? 1 : 0; dn += T.stats.ourDead.length + T.stats.ourHurt.length; } out[o.k] = { s: s / K, win: w / K, down: dn / K }; } return out; }
function summary(S) { let us = 0, them = 0; for (const u of S.units) { if (u.k === 'c') continue; if (standing(u)) { if (u.s === 0) us++; else them++; } } return { end: S.end, t: S.t, secs: Math.round(S.t / TPS), us, them, theirDown: S.stats.theirDown, ourRan: S.units.filter(u => u.s === 0 && u.fled && u.hp > 0 && u.k !== 'c').length, n0: S.n0, dead: S.stats.ourDead.slice(), hurt: S.stats.ourHurt.slice(), saved: S.stats.ourSaved.slice(), wounded: S.units.filter(u => u.s === 0 && u.k === 'm' || u.s === 0 && u.k === 'a').filter(u => u.hp === 1).map(u => u.name), calls: S.hist.length }; }

const API = { W, H, TPS, P, KIND, makeFight, step, answer, run, clone, evalCall, score, summary, pullOut, standing, SIDEW, capUnit, chiefUnit };
return API;
})();
  /* CALLS-END */
  function Game(A, opts) {
    const W = A.W, P = A.P;
    const R0 = opts.render, R = !opts.render ? opts.render : x => { const t = R0(x); return RV >= 26 && !LEGACY && typeof t === 'string' ? t.replace(/of the ([A-Z][^,.;()]*?) of the \1 Company/g, 'of the $1 Company') : t; };   /* a captain whose house shares the company's name read "of the Red Lantern of the Red Lantern Company" */
    const LAND = opts.land; const NC = LAND.rows[0].length, NR = LAND.rows.length, CELL = LAND.cell || .875;
    const rng = mulberry((opts.seed * 7919 + 17) >>> 0);
    const r = () => rng();
    const pick = a => a[Math.floor(r() * a.length)];
    const G = {
      seed: opts.seed, T: 0, day: 0, actions: [], state: 'camp', feed: [], events: [], boards: {}, pools: {}, job: null, battle: null,
      renown: 0, morale: 60, men: [], nid: 1, deeds: 0, pos: null, at: null, dest: null, startYear: W.year, lastFact: W.facts.length, milestones: {}, over: false,
      gear: { armour: 0, weapons: 0, pack: 0, surgeon: 0, scouts: 0, banner: 0 }, sites: [], trove: [], known: {}, builds: {}, used: {}, gifts: {}, vets: [], owed: 0, lastTrip: null, letters: [], bands: [], halted: false,
    };
    const cname = opts.company || 'the Red Lantern Company';
    const short = cname.replace(/^the /, '').replace(/ Company$/, '');
    const FN = cname;
    const when = () => `day ${Math.min(G.day, SEASON_DAYS - 1) + 1} of ${SEASON[W.season]}, ${W.year}`;
    // family names stored as 'of the Saltpans' would read 'the of the Saltpans family'
    const tidy = t => typeof t !== 'string' ? t : t.replace(/\b([Tt]he (?:[A-Z][\w-]* )*[A-Z][\w-]*s(?: of [A-Z][\w-]+)?) ((?:raided|attacked)[^.]*?) and was driven off/g, '$1 $2 and were driven off').replace(/\b([Tt])he of the ([^\s,.]+) and of the ([^\s,.]+) families/g, '$1he $2 and $3 families').replace(/\b([Tt])he of the ([^,.]+?) (family|families)\b/g, '$1he $2 $3');
    // ==== FINAL WORDING PASS (display only). Nothing below touches the dice or the saved state: these helpers only
    // change how a line reads. tidy2 runs on every piece of prose on its way out of view().
    const numW = n => Number.isInteger(n) && n >= 0 && n <= 12 ? NUMW[n] : String(n);
    const timesW = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${numW(n)} times`;
    const pro = p => p && (p.sex === 'F' || p.sex === 'f') ? { he: 'she', him: 'her', his: 'her', He: 'She', is: 'is' } : { he: 'he', him: 'him', his: 'his', He: 'He', is: 'is' };
    const PRO_THEY = { he: 'they', him: 'them', his: 'their', He: 'They', is: 'are' };
    // a foe label as it reads inside a sentence: 'bandits' -> 'the bandits'; names and 'a pack of wolves' are left alone
    const theFoe = f => { f = String(f || 'the enemy'); if (f === 'whoever uses the camp') return 'the squatters in the old camp'; return /^(the|a|an|some|those|what|whatever|whoever|his|her|their|your) /i.test(f) || !/^[a-z]/.test(f) ? f : 'the ' + f; };
    const foeMany = f => /pack|dogs|wolves|swarm|dead|risen|things|spawn|husks|brood|band|host|hounds|rats|crows|engines|warped|changed/i.test(f || '') || /\b\w+s (that|who|from|of|in)\b/.test(f || '');
    const lossLine = (dead, hurtN) => { const w = n => n === 1 ? 'was' : 'were', big = dead > 12 || hurtN > 12, nw = n => big ? String(n) : numW(n); return dead && hurtN ? `${cap1(nw(dead))} of your men ${w(dead)} killed and ${nw(hurtN)} ${w(hurtN)} hurt. ` : dead ? `${cap1(nw(dead))} of your men ${w(dead)} killed. ` : hurtN ? `${cap1(nw(hurtN))} of your men ${w(hurtN)} hurt. ` : ''; };
    const foeState = (foe, left) => { const f = theFoe(foe); return left <= 0 ? `You have broken ${f}.` : left < .35 ? `You have ${f} reeling.` : left < .7 ? `You have bloodied ${f}.` : `There is plenty of fight left in ${f}.`; };
    const prisW = p => `${numW(p.n)} prisoner${p.n === 1 ? '' : 's'} taken from ${theFoe(p.from)}`;
    const wallW = n => n >= 3 ? 'high stone walls' : n === 2 ? 'a good stone wall' : 'a low wall';
    // a job-step choice as a sentence: 'Watch when the riders go out (risk: you are seen)' -> 'you chose to watch when the riders go out'
    const stepW = l => { const t = String(l).replace(/ \([^)]*\)$/, ''); const low = t.charAt(0).toLowerCase() + t.slice(1); return /^Over /.test(t) ? `you went ${low}` : `you chose to ${low}`; };
    // a stored deed read back later: older saves hold 'broke bandits at X'; 'here' stops a town being named twice in one line
    const deedFix = (d, here, sub = ' here') => { let t = String(d || '').replace(/^(broke|killed|made) (?!(?:the|a|an|some|those|what|whatever|whoever) )(?=[a-z])/, '$1 the ').replace(/ with what they came for$/, ' with the job done').replace('whoever uses the camp', 'the squatters in the old camp'); if (here) t = t.replace(new RegExp(` (?:at|near) ${reEsc(here)}$`), sub).replace(new RegExp(`^raided ${reEsc(here)}$`), `raided the farms${sub}`); return t; };
    const lmLine = l => { const bare = String(l.name).replace(/^the /, '').toLowerCase(); return String(l.text).toLowerCase().startsWith(bare) ? `${cap1(l.text)}.` : `${cap1(l.name)}: ${l.text}.`; };
    const HOWW = { taken: 'when it was taken from them by force', rose: 'when the town rose against them', turned: 'when the town went over to another house', sold: 'when they sold it', returned: 'when they gave it back', granted: 'when it was granted to another house' };
    const lcG = t => /^(Forgeiron|Plodder)/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1);
    // split a speech into sentences (no regex lookbehind: old iPhones cannot read one)
    const sents = t => { const out = []; let a = 0; for (let i = 1; i < t.length; i++) if (/\s/.test(t[i]) && /[.!?]/.test(t[i - 1])) { let j = i; while (j < t.length && /\s/.test(t[j])) j++; out.push(t.slice(a, i)); a = j; i = j; } out.push(t.slice(a)); return out; };
    const reEsc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let grpRe = null, grpN = -1; const tidyMemo = new Map();
    // every house, guild and company name without its 'the', longest first: job titles drop the 'the' ("Raid X for Long-Wall Kin")
    function groupRe() { const names = Object.keys(W.factions).concat((W.guilds || []).map(g => g.name || '')); if (names.length === grpN) return grpRe; grpN = names.length; tidyMemo.clear();
      const L = [...new Set(names.filter(n => /^the ./.test(n)).map(n => n.slice(4)))].sort((a, b) => b.length - a.length).map(reEsc);
      grpRe = L.length ? new RegExp(`\\b(for|against|of|Break|Make|Join|Collect|from|with|by) (${L.join('|')})(?![\\w-])`, 'g') : null; return grpRe; }
    const SING1 = { prisoners: 'prisoner', times: 'time', days: 'day', men: 'man', coins: 'coin', swords: 'sword', miles: 'mile', years: 'year', fights: 'fight', towns: 'town', seasons: 'season', followers: 'follower', people: 'person', carts: 'cart', months: 'month', bouts: 'bout' };
    const NAMEW = `[A-ZṬḌ][^\\s,.;:!?()']*`, NAMES = `${NAMEW}(?: ${NAMEW})*`;
    const RE_OF0 = new RegExp(`\\b([Tt])he of the (${NAMES}) and (?:of the )?(${NAMES}) families\\b`, 'g'), RE_OF1 = new RegExp(`\\b([Tt])he of the (${NAMES}) (family|families|side)\\b`, 'g'), RE_OF2 = new RegExp(`\\b([Tt])he of the (${NAMES})`, 'g'), RE_OF3 = new RegExp(`\\band of the (${NAMES}) families\\b`, 'g');
    function tidy2(t0, prose) { let t = tidy(t0);
      if (t.includes('of the ')) t = t.replace(RE_OF0, '$1he $2 and $3 families').replace(RE_OF1, '$1he $2 $3').replace(RE_OF2, '$1he $2 family').replace(RE_OF3, 'and $1 families');
      if (t.includes('whoever uses the camp')) t = t.split('whoever uses the camp').join('the squatters in the old camp');
      if (grpRe) t = t.replace(grpRe, '$1 the $2');
      if (t.includes("s's")) t = t.replace(/\b([Tt]he (?:[A-Z][\w-]* )*[A-Z][\w-]*s)'s(?![\w])/g, "$1'");
      if (t.includes('1 ')) t = t.replace(/\b1 (prisoners|times|days|men|coins|swords|miles|years|fights|towns|seasons|followers|people|carts|months|bouts)\b(?! (?:were|are|have)\b)/g, (m, w, off, str) => /(level|lvl|\d) $/.test(str.slice(Math.max(0, off - 6), off)) || /[\d,.]$/.test(str.slice(0, off)) ? m : '1 ' + SING1[w]);
      if (t.includes('amine among ' + cname)) t = t.split('amine among ' + cname).join(`amine on ${cname}${/s$/.test(cname) ? "'" : "'s"} lands`);
      t = t.replace(/([a-z]{3}[.!?] )([a-z])/g, (m, a, b) => a + b.toUpperCase());
      if (t.includes('check, about ')) t = t.replace(/\bcheck, about (\d+)%(?! chance)/g, 'check, about $1% chance');
      if (prose) t = t.replace(/(^|[.!?] )(\d{1,2}) (?=[a-z])(?!in \d)/g, (m, a, n) => +n >= 1 && +n <= 12 ? a + cap1(NUMW[+n]) + ' ' : m);
      return t; }
    const TIDY_KEYS = new Set(['text', 'story', 'desc', 'say', 'aside', 'log', 'news', 'title', 'lore', 'lines', 'label', 'd', 'foe', 'warn', 'sub', 'job', 't', 'calls', 'about', 'notes', 'twist', 'ours', 'from', 'choices', 'pastFoe']);
    const PROSE_KEYS = new Set(['text', 'story', 'desc', 'say', 'aside', 'log', 'lore', 'lines', 'calls', 'about', 'notes', 'twist']);
    const SKIP_KEYS = new Set(['map', 'tiles', 'land', 'fog', 'portrait', 'face', 'img', 'crest', 'fr', 'ev', 'efT', 'ourT', 'units', 'grp', 'base']);
    function tidyStr(t, key) { const pk = PROSE_KEYS.has(key), mk = (pk ? 'P' : 'L') + t; let o = tidyMemo.get(mk); if (o === undefined) { o = tidy2(t, pk); if (tidyMemo.size > 6000) tidyMemo.clear(); tidyMemo.set(mk, o); } return o; }
    // copy-on-write walk: the live game objects are never changed, only the copy handed to the screen
    function tidyWalk(v, key, depth) {
      if (typeof v === 'string') return TIDY_KEYS.has(key) ? tidyStr(v, key) : v;
      if (!v || typeof v !== 'object' || depth > 9) return v;
      if (Array.isArray(v)) { let out = null; for (let i = 0; i < v.length; i++) { const x = v[i]; if (x === null || (typeof x !== 'string' && typeof x !== 'object')) continue; const n = tidyWalk(x, key, depth + 1); if (n !== x) { if (!out) out = v.slice(); out[i] = n; } } return out || v; }
      const pr = Object.getPrototypeOf(v); if (pr !== Object.prototype && pr !== null) return v;
      let out = null; for (const k in v) { if (SKIP_KEYS.has(k)) continue; const x = v[k]; if (x === null || (typeof x !== 'string' && typeof x !== 'object')) continue; const n = tidyWalk(x, k, depth + 1); if (n !== x) { if (!out) out = Object.assign({}, v); out[k] = n; } } return out || v; }
    function tidyView(v) { groupRe(); return tidyWalk(v, '', 0); }
    const feed = (text, kind) => { text = tidy(text); G.feedSeq = (G.feedSeq || 0) + 1; const base = String(text).replace(/[\d,]+/g, '#'), top = G.feed[0];
      if ((opts.rv || 1) >= 3 && top && top.base === base && top.kind === (kind || 'company')) { top.n = (top.n || 1) + 1; top.text = `${text} (${top.n} times)`; top.when = when(); return; }
      G.feed.unshift({ when: when(), text, kind: kind || 'company', base }); if (G.feed.length > 200) G.feed.length = 200; noteDeals(text, kind); };
    const deed = (text, size) => { A.fact({ verb: 'companyDeed', text, fac: FN, actor: G.cap, place: G.at || nearestTown(G.pos).name, size: size || 3 }); };
    const live = () => Object.values(W.places).filter(p => p.holder && W.factions[p.holder] && !W.factions[p.holder].gone && isFinite(p.x));
    const facOf = pn => W.places[pn] && W.factions[W.places[pn].holder];
    const cap1 = s => s ? s[0].toUpperCase() + s.slice(1) : s;
    const du = (a, b) => Math.hypot(a.x - b.x, a.y - b.y); // map units
    const nearestTown = q => live().sort((a, b) => du(a, q) - du(b, q))[0];
    const placeAt = q => { const t = live().filter(p => du(p, q) <= 2.2).sort((a, b) => du(a, q) - du(b, q))[0]; return t ? t.name : null; };
    function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    const h01 = (s, k) => { let h = 2166136261; for (const ch of String(s) + k) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };
    // a person is never named after one of the island's peoples (a Ṭaḍoro called "Roḍuro" reads as a mistake); new games only
    const PEOPLE_WORDS = ['roduro', 'qotiro', 'horaro', 'tadoro'], nfold = s => String(s).normalize('NFD').replace(/[\u0300-\u036f\u02bb']/g, '').toLowerCase();
    const fixNm = s => (opts.rv || 1) < 3 ? s : String(s).split(/(\s+)/).map(w => PEOPLE_WORDS.includes(nfold(w)) ? w.slice(0, -2) + ['wo', 'ne', 'ki', 'ra'][Math.floor(h01(w, 'nm') * 4)] : w).join('');
    const newN = p => fixNm(A.newName(p)), fullN = c => fixNm(A.full(c));

    // ---- people: opinions of the company live on the sim's own people; families are the sim's houses
    const opinion = p => p && p.rep ? (p.rep[FN] || 0) : 0;
    const warm = (p, n) => { if (!p || p.died) return; p.rep = p.rep || {}; p.rep[FN] = clamp((p.rep[FN] || 0) + n, -10, 10); };
    const housemates = p => A.alive().filter(q => q !== p && q.faction === p.faction && q.house === p.house);
    function warmHouse(p, n) { if (!p) return; warm(p, n); for (const q of housemates(p)) warm(q, n * .4); }
    function warmFaction(fn, n) { const f = W.factions[fn]; if (!f) return; warm(P(f.leader), n); for (const q of A.alive().filter(q => q.faction === fn)) warm(q, n * .3); }
    function giverOf(f) { // who in a house actually hands you work: the leader, or one of the family heads who sits on its council
      if (!f) return null; const pool = [P(f.leader), ...(f.council || []).map(P)].filter(q => q && !q.died && !q.captive); return pool.length ? pool[Math.floor(h01(f.name + G.T, 'g') * pool.length)] : null; }
    function temperament(p) { const v = p.vals || {}; const t = [];
      if ((v.honour || 1) > 1.3) t.push('keeps their word'); else if ((v.honour || 1) < .8) t.push('slippery with promises');
      if ((v.mercy || 1) > 1.3) t.push('merciful'); else if ((v.mercy || 1) < .8) t.push('hard');
      if ((v.kin || 1) > 1.4) t.push('family first'); if ((v.outsiders || 1) < .8) t.push('wary of outsiders'); else if ((v.outsiders || 1) > 1.3) t.push('open to strangers');
      if ((v.piety || 1) > 1.35) t.push('devout'); if ((v.order || 1) > 1.4) t.push('a stickler for law'); if ((v.fair || 1) > 1.4) t.push('fair-minded');
      if (p.temper) t.push(p.temper === 'soft' ? 'mild-tempered' : p.temper === 'hot' ? 'quick to anger' : p.temper === 'cold' ? 'cold' : p.temper);
      return t.slice(0, 3); }
    const feeling = n => n >= 6 ? 'trusts you' : n >= 3 ? 'thinks well of you' : n > -2 ? 'has no strong view of you' : n > -6 ? 'dislikes you' : 'hates you';
    // each house keeps one backdrop colour for its portraits, handed out in the order the houses were founded
    let FCOLS = null; function facCols() { if (!FCOLS) { FCOLS = {}; let i = 0; for (const k of Object.keys(W.factions)) if (k !== FN) FCOLS[k] = i++; } else { let i = Object.keys(FCOLS).length; for (const k of Object.keys(W.factions)) if (k !== FN && !(k in FCOLS)) FCOLS[k] = i++; } return FCOLS; }
    // how a house stands with the company, for crests and warnings on the board
    // ---- who's who (Dec 2026, Laz): names in news and talk open a card on that person, power, place or guild, with what the
    // company has had to do with them. Built from the news as it is written, so it is rebuilt exactly when a save replays and
    // never touches game state.
    const DEAL = new Map(); let ENTI = null, ENTK = '';
    function entIndex() {
      const k = W.year + '|' + W.season + '|' + W.persons.size + '|' + Object.keys(W.factions).length + '|' + Object.keys(W.places).length + '|' + ((G && G.uqs) || []).filter(u => u.known || u.state !== 'free').length; if (ENTI && ENTK === k) return ENTI; ENTK = k;
      const m = new Map(), put = (n, e) => { if (n && n.length >= 4 && !m.has(n)) m.set(n, e); };
      for (const u of (G && G.uqs) || []) if (u.known || u.state !== 'free') put(cap1(u.name), { kind: 'unique', key: u.id });
      for (const p of W.persons.values()) { if (p.faction === FN && !p.risen) continue; const n = fullN(p); if (n && / /.test(n)) put(n, { kind: 'person', key: p.id }); }
      for (const f of Object.values(W.factions)) if (f.name !== FN) put(f.name.replace(/^the /, ''), { kind: 'faction', key: f.name });
      for (const x of W.guilds || []) if (x.name) put(x.name.replace(/^the /, ''), { kind: 'guild', key: x.name });
      for (const p of Object.values(W.places)) put(p.name, { kind: 'place', key: p.name });
      const names = [...m.keys()].sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      ENTI = { m, re: null, src: names.length ? `(?<![\\p{L}ʻ'-])(${names.join('|')})(?![\\p{L}ʻ-])` : null }; return ENTI;
    }
    function noteDeals(text, kind) { const ix = entIndex(); if (!ix.src) return; ix.re = ix.re || new RegExp(ix.src, 'gu'); ix.re.lastIndex = 0; const seen = new Set(); for (const mt of String(text).matchAll(ix.re)) { const e = ix.m.get(mt[1]); if (!e || seen.has(e.key)) continue; seen.add(e.key);
      const L = DEAL.get(e.key) || DEAL.set(e.key, []).get(e.key); L.push({ when: when(), y: W.year, text: String(text), kind: kind || 'company' }); if (L.length > 40) L.shift(); } }
    function who(name) {
      const ix = entIndex(), e = ix.m.get(String(name).replace(/^the /, '')) || ix.m.get(String(name)); if (!e) return null;
      const all = DEAL.get(e.key) || [], good = all.filter(d => d.kind === 'good').length, bad = all.filter(d => d.kind === 'bad').length;
      const dealt = all.length ? `${all.length === 1 ? 'Once' : all.length + ' times'} in your news${all.length > 1 ? ` since ${all[0].y}` : `, in ${all[0].y}`}${bad ? (all.length === 1 ? ' (bad news)' : `; ${bad} of them bad news`) : ''}` : 'not yet in your news';
      const out = { kind: e.kind, name, lines: [], feel: null, why: [], deals: all.slice(-5).reverse().map(d => ({ when: d.when, text: d.text, kind: d.kind })), dealt };
      const feelOf = fn => { const r = relTo(fn); return r ? { friend: 'a friend', friendly: 'friendly', neutral: 'neither friend nor foe', wary: 'wary of you', enemy: 'they hold a grudge against you' }[r] : null; }; const standing = fn => { const fe = feelOf(fn); return fe ? `Standing with ${fn}: ${fe}.` : null; };
      const payNote = fn => { const P0 = (G.payers || {})[fn]; return P0 && P0.jobs ? `${P0.jobs} job${P0.jobs > 1 ? 's' : ''} for them; paid ${money(Math.round(P0.paid))} of ${money(Math.round(P0.promised))} promised` : null; };
      const owes = fn => (G.dues || []).filter(d => !d.how && d.who === fn).reduce((a, d) => a + (d.amt || 0), 0);
      if (e.kind === 'person') { const p = A.P(e.key); if (!p) return null; const f = W.factions[p.faction]; out.name = fullN(p);
        out.lines.push(p.died ? `Died in ${p.died}.` : `${A.PEOPLES[p.people] ? PEOPLE_NAME[p.people] || p.people : p.people}, ${A.age(p)} years old.`);
        const roles = []; if (f && f.leader === p.id) roles.push(`rules ${f.name}`); else if (f && f.heir === p.id) roles.push(`heir of ${f.name}`); else if (f && (f.council || []).includes(p.id)) roles.push(`sits on the council of ${f.name}`); else if (f && f.name !== FN) roles.push(`of ${f.name}`);
        const lordOf = Object.values(W.places).filter(pl => pl.lord === p.id).map(pl => pl.name); if (lordOf.length) roles.push(`lord of ${lordOf.join(', ')}`);
        const sp = p.spouse && A.P(p.spouse); if (sp && !sp.died) roles.push(`married to ${fullN(sp)}`); if (p.risen || (W.menaces || []).some(m => m.id === p.id && !m.end)) roles.push('an outlaw the roads talk about');
        if (roles.length && !p.died) out.lines.push(cap1(roles.join('; ')) + '.');
        if (p.place && !p.died && W.places[p.place]) out.lines.push(`Last heard of in ${p.place}.`);
        out.known = W.facts.filter(x => x.actor === p.id || x.target === p.id).slice(-3).map(x => { try { return R(x); } catch (err) { return null; } }).filter(Boolean);
        if (f && f.name !== FN) { out.feel = standing(f.name); const pn = payNote(f.name); if (pn) out.why.push(cap1(pn) + '.'); } }
      else if (e.kind === 'faction') { const f = W.factions[e.key]; if (!f) return null; out.name = f.name; const L0 = f.leader && A.P(f.leader);
        out.lines.push(f.gone ? 'No longer a power on the island.' : `${PEOPLE_NAME[f.people] || f.people}. ${f.places.length ? `Holds ${f.places.length > 3 ? f.places.length + ' towns, ' + f.places.slice(0, 3).join(', ') + ' among them' : f.places.join(', ')}.` : 'Holds no town.'}`);
        if (L0 && !L0.died) out.lines.push(`Ruled by ${fullN(L0)}.`); if (f.wars && f.wars.size) { const ow = [...f.wars].filter(x => x !== FN).slice(0, 3); out.lines.push(ow.length ? `At war with ${ow.join(', ')}${f.wars.has(FN) ? ', and with you' : ''}.` : 'At war with you.'); }
        out.feel = standing(f.name); const pn = payNote(f.name); if (pn) out.why.push(cap1(pn) + '.'); const ow = owes(f.name); if (ow) out.why.push(`They still owe you ${money(ow)}.`);
        const l = A.peek(f.name, FN) || {}; if ((l.griev || 0) >= 1) out.why.push(`Grievances against you: ${Math.round(l.griev)}.`); }
      else if (e.kind === 'place') { const pl = W.places[e.key]; if (!pl) return null; out.lines.push(pl.holder ? `${pl.size >= 6000 ? 'A city' : pl.size >= 2500 ? 'A town' : 'A small town'} held by ${pl.holder === FN ? 'you' : pl.holder}.` : 'Empty now.');
        const lord = pl.lord && A.P(pl.lord); if (lord && !lord.died) out.lines.push(`Its lord is ${fullN(lord)}.`); const hs = (W.guilds || []).filter(x => !x.gone && (x.halls || []).includes(pl.name)).map(x => x.name); if (hs.length) out.lines.push(`Halls here: ${hs.join(', ')}.`);
        if (shutTo(pl.name)) out.feel = 'Its gates are shut to you.'; else if (pl.holder && pl.holder !== FN) out.feel = standing(pl.holder); }
      else if (e.kind === 'guild') { const x = (W.guilds || []).find(y => y.name === e.key); if (!x) return null; out.lines.push(`${cap1(x.kind === 'swords' ? 'a sword company' : x.kind === 'magic' ? 'a guild of mages' : x.kind === 'crime' ? 'a criminal guild' : 'a guild')}${x.hq ? `, based in ${x.hq}` : ''}.${x.gone ? ' Gone now.' : ''}`); const pn = payNote(x.name); if (pn) out.why.push(cap1(pn) + '.'); }
      else if (e.kind === 'unique') { const u = (G.uqs || []).find(y => y.id === e.key); if (!u) return null; out.name = cap1(u.name); try { out.lines.push((RV >= 24 && !LEGACY ? cap1(UQ[u.i].look) : uqStory(u)).split('. ')[0].replace(/\.?$/, '.')); } catch (err) {} out.lines.push(u.state === 'joined' ? 'Rides with your company.' : u.state === 'taken' ? 'Rides with another company now.' : u.at ? `Last heard of around ${u.at}.` : 'Whereabouts unknown.'); }
      return out;
    }
    function relTo(fn) { if (!fn || !W.factions[fn] || fn === FN) return null; const l = A.peek(fn, FN) || {}; const t = l.trust == null ? 3 : l.trust; return (l.griev || 0) >= 3 ? 'enemy' : t >= 5 ? 'friend' : t >= 3.8 ? 'friendly' : t < 2.2 ? 'wary' : 'neutral'; } // everyone starts at trust 3
    // what the payer could hand over today. Read only: it never touches a purse (the screen may ask at any time)
    const purseNow = gd => gd.coin === undefined ? Math.max(3000, (gd.members || []).length * 1500) : gd.coin;
    const payWant = c => c.guild ? (c.gpay || c.pay) : c.pay;
    const payCan = c => { if (c.own || c.self || c.kind === 'debt' || !payWant(c)) return null; if (c.guild) { const gd = guilds().find(x => x.name === c.guild); return gd ? Math.max(0, Math.round(Math.min(payWant(c), purseNow(gd)))) : null; } const e = c.employer && W.factions[c.employer]; return e ? Math.max(0, Math.round(Math.min(payWant(c), e.coin))) : null; };
    function jobFacs(c) { const emp = c.self || c.own ? null : c.employer && W.factions[c.employer] ? c.employer : null;
      const against = [c.target, c.foeFac, c.rival, c.holder && c.kind === 'smuggle' ? c.holder : null, c.debtor].find(x => x && W.factions[x] && x !== emp && x !== FN) || null;
      const friends = Object.keys(W.factions).filter(f => relTo(f) === 'friend'); const warn = [];
      if (against && friends.includes(against)) warn.push(`This job is against ${against}, who count you a friend. They will take it badly.`);
      if (emp) { const foes = friends.filter(f => (A.peek(emp, f).griev || 0) >= 3 || (A.peek(f, emp).griev || 0) >= 3); if (foes.length) warn.push(`${cap1(emp)} are at odds with your friends, ${foes.join(' and ')}.`); }
      if (emp && relTo(emp) === 'enemy') warn.push(`${cap1(emp)} hold a grudge against the company, even as they hire you.`);
      const can = payCan(c), payer = c.guild || emp; if (can != null && payer && can < payWant(c) - 1) warn.push(can <= 0 ? `${cap1(payer)} have no coin to pay with right now. ${RV >= 4 && c.guild ? 'They would owe you all of it.' : 'You would be working for nothing.'}` : `${cap1(payer)} can pay only ${money(can)} of the ${money(payWant(c))} right now.${RV >= 4 && c.guild ? ' They would owe you the rest.' : ''}`);
      return { emp, empRel: relTo(emp), against, againstRel: relTo(against), warn, can: can != null && can < payWant(c) - 1 ? can : null }; }
    function personView(p) { if (!p) return null; const hf = W.factions[p.faction];
      return { id: p.id, name: fullN(p), age: A.age(p), people: PEOPLE_NAME[p.people] || p.people, sex: p.sex, fac: p.faction === FN ? '__company' : p.faction, house: p.house, role: hf && hf.leader === p.id ? 'head of ' + p.faction.replace(/^the /, 'the ') : (hf && hf.heir === p.id ? 'heir' : (hf && (hf.council || []).includes(p.id) ? 'on the council' : (p.role === 'head' ? 'head of the family' : ''))),
        traits: temperament(p), opinion: +opinion(p).toFixed(1), feeling: feeling(opinion(p)), married: !!p.spouse, menace: !!p.menace }; }
    function familiesOf(f) { const ms = A.alive().filter(q => q.faction === f.name && !q.captive); const by = {};
      for (const q of ms) (by[q.house || '—'] = by[q.house || '—'] || []).push(q);
      const fam = Object.entries(by).map(([h, a]) => { const head = a.find(q => q.id === f.leader) || a.filter(q => A.age(q) >= A.PEOPLES[q.people].adult).sort((x, y) => (y.renown || 0) - (x.renown || 0) || A.age(y) - A.age(x))[0] || a[0];
        const rivals = new Set(); for (const q of a) for (const b of q.bonds || []) if (b.kind === 'rival' && P(b.id) && P(b.id).faction === f.name && P(b.id).house !== h) rivals.add(P(b.id).house);
        return { house: h, n: a.length, head: personView(head), leads: a.some(q => q.id === f.leader), council: a.filter(q => (f.council || []).includes(q.id)).length, heir: a.some(q => q.id === f.heir), opinion: +(a.reduce((s, q) => s + opinion(q), 0) / a.length).toFixed(1), rivals: [...rivals] }; });
      return fam.sort((x, y) => (y.leads - x.leads) || y.council - x.council || y.n - x.n); }
    function factionNews(f) { const out = []; for (let i = W.facts.length - 1; i >= 0 && out.length < 4; i--) { const x = W.facts[i]; if (x.y < W.year - 6) break; if ((x.fac === f.name || x.tfac === f.name) && (x.size || 0) >= 2 && x.verb !== 'companyDeed') { const t = R(x); if (t) out.push(`${x.y}: ${t}`); } } return out; }

    // ---- the minor powers: guilds (sword companies, mages' circles, syndicates), the Ṭaḍoro exchange houses, landless peoples
    const guilds = () => (W.guilds || []).filter(g => !g.gone && g.halls && g.halls.some(h => W.places[h]));
    const gpurse = g => { if (g.coin === undefined) g.coin = Math.max(3000, (g.members || []).length * 1500); return g.coin; };
    function guildSeason() { for (const g of guilds()) { gpurse(g); g.coin = Math.min(g.coin + (g.members || []).length * 150 + 300, Math.max(6000, (g.members || []).length * 4000));
        if (RV >= 4 && g.owes > 0 && !g.gone) { const p = Math.round(Math.min(g.owes, Math.max(0, g.coin))); if (p > 0 && (p >= 20 || p >= g.owes)) { g.coin -= p; g.owes -= p; pf$().coin += p; feed(`${cap1(g.name)} sent ${money(p)} that they owed the company.${g.owes > 1 ? ` They still owe ${money(Math.round(g.owes))}.` : ' That debt is settled.'}`, 'good'); } } } }
    const grep = g => (g.rep && g.rep[FN]) || 0;
    const gwarm = (g, n) => { if (!g) return; g.rep = g.rep || {}; g.rep[FN] = clamp((g.rep[FN] || 0) + n, -10, 10); };
    const GKIND = { swords: 'sword company', magic: "mages' circle", crime: 'syndicate' };
    const landless = () => Object.values(W.factions).filter(f => !f.gone && !f.player && !f.places.length && (f.size || 0) > 20);

    // ---- terrain and paths
    const cellOf = q => [clamp(Math.round(q.x / CELL), 0, NC - 1), clamp(Math.round(q.y / CELL), 0, NR - 1)];
    const ch = (cx, cy) => LAND.rows[cy] ? LAND.rows[cy][cx] || 'w' : 'w';
    let ROADMASK = null, ROADLINES = null, TRACKMASK = null, TRACKLINES = null;   /* rules 17: tracks, smaller roads between near towns the main roads go round */   /* rules 14: roads between towns; marching on them is quicker */
    const costAt0 = (cx, cy) => { const c = ch(cx, cy); const b = COST[c.toLowerCase()] ?? 2; return /[A-Z]/.test(c) ? b + .6 : b; };
    const costAt = (cx, cy) => { const b = costAt0(cx, cy); if (!(ROADMASK && ROADMASK[cy * NC + cx] && isFinite(b))) return TRACKMASK && TRACKMASK[cy * NC + cx] && isFinite(b) && !/v/i.test(ch(cx, cy)) ? Math.max(.85, b * .75) : b; if (RV < 15) return Math.min(b, .75); return /v/i.test(ch(cx, cy)) ? b : Math.max(.75, b * .55); };   /* rules 15: a road eases rough ground but does not flatten it, and does not bridge the shallows */
    function buildRoads(names) { ROADMASK = null; TRACKMASK = null; TRACKLINES = null; const T = names.map(n => W.places[n]).filter(p => p && isFinite(p.x)); const mask = new Uint8Array(NC * NR), lines = [];
      const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2, far = (60 * CELL) ** 2;
      for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const dij = d2(T[i], T[j]); if (dij > far) continue;
        if (T.some((k, m) => m !== i && m !== j && d2(T[i], k) < dij && d2(T[j], k) < dij)) continue;   // a nearer town sits between them: the road goes through it instead
        const pth = findPath(T[i], T[j]); if (!pth || pth.cells.length > 110) continue; for (const [x, y] of pth.cells) mask[y * NC + x] = 1; lines.push(pth.cells.map(([x, y]) => [x * CELL, y * CELL])); }
      const par = T.map((_, i) => i), fd = i => par[i] === i ? i : (par[i] = fd(par[i])); const key = p => T.indexOf(p);
      for (const L of lines) { const a = T.findIndex(t => Math.abs(t.x - L[0][0]) <= CELL && Math.abs(t.y - L[0][1]) <= CELL), b = T.findIndex(t => Math.abs(t.x - L[L.length - 1][0]) <= CELL && Math.abs(t.y - L[L.length - 1][1]) <= CELL); if (a >= 0 && b >= 0) par[fd(a)] = fd(b); }
      for (let pass = 0; pass < (RV >= 15 ? 40 : 6); pass++) { let best = null; for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) if (fd(i) !== fd(j)) { const d = d2(T[i], T[j]); if ((RV >= 15 || d <= (95 * CELL) ** 2) && (!best || d < best.d)) best = { i, j, d }; }
        if (!best) break; const pth = findPath(T[best.i], T[best.j]); par[fd(best.i)] = fd(best.j); if (!pth || pth.cells.length > (RV >= 15 ? 400 : 160)) continue; for (const [x, y] of pth.cells) mask[y * NC + x] = 1; lines.push(pth.cells.map(([x, y]) => [x * CELL, y * CELL])); }   // one long road joins otherwise separate road networks
      if (RV >= 17 && !LEGACY) { const n = T.length, D = []; for (let i = 0; i < n; i++) { D.push(new Float64Array(n).fill(Infinity)); D[i][i] = 0; }   // rules 17: tracks where the roads go far round between near towns
        const endAt = q => T.findIndex(t => Math.abs(t.x - q[0]) <= CELL && Math.abs(t.y - q[1]) <= CELL);
        const link = (L, w) => { const a = endAt(L[0]), b = endAt(L[L.length - 1]); if (a >= 0 && b >= 0 && w < D[a][b]) { D[a][b] = D[b][a] = w; } };
        const floyd = () => { for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (D[i][k] + D[k][j] < D[i][j]) D[i][j] = D[i][k] + D[k][j]; };
        for (const L of lines) link(L, L.length); floyd();
        const cand = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const d = Math.sqrt(d2(T[i], T[j])) / CELL; if (d > 60 || d < 6) continue; const ratio = D[i][j] / d; if (ratio > 1.6) cand.push({ i, j, d, ratio }); }
        cand.sort((a, b) => b.ratio - a.ratio || a.i - b.i || a.j - b.j); const tmask = new Uint8Array(NC * NR), tl = [];
        for (const c of cand) { if (tl.length >= Math.ceil(n / 3)) break; if (D[c.i][c.j] / c.d <= 1.6) continue; const pth = findPath(T[c.i], T[c.j]); if (!pth || pth.cells.length > c.d * 1.35 + 4) continue;
          let on = 0; for (const [x, y] of pth.cells) if (mask[y * NC + x]) on++; if (on > pth.cells.length * .5) continue;
          for (const [x, y] of pth.cells) if (!mask[y * NC + x]) tmask[y * NC + x] = 1; const L = pth.cells.map(([x, y]) => [x * CELL, y * CELL]); tl.push(L); link(L, L.length); floyd(); }
        TRACKMASK = tmask; TRACKLINES = tl; }
      ROADMASK = mask; ROADLINES = lines; }
    const isLand = q => { const [cx, cy] = cellOf(q); return isFinite(costAt(cx, cy)); };
    const RV = opts.rv || 1; // rules version saved with the game (2 = live battles; 3 = night writing pass; 4 = play-test rules; 5 = captain's calls battles; 6 = the captain's own kit and wounds; 7 = captain's calls against beasts; 8 = calls on walls, in sieges and underground; 9 = debts, loans, trip pay, foraging and the account book; 10 = odd work on the road, errands, deeper delves and scouting parties; 11 = slower skill growth and capped odds, spells in captain's calls fights, more charms and kit; 12 = unique characters made with the world; 13 = balance pass: tougher great beasts, flank and spear answers, passages and packs, opening choices carry into calls, easier first months; 14 = roads between towns, quicker to march on; 15 = roads ease rough ground by half rather than flattening it, and no road fords the shallows; 16 = caravans keep to the roads, and the planned line on the map is the path the company will take; 25 = lords at keeps (audiences and work), houses' raids as war parties on the map you can meet, sworn houses' loyalty (going over, being stripped), raids burn villages, hideout jobs at the hideout; 24 = new games run on the fuller-worlds generator: keeps, villages, outlaw hideouts on the map, hideout jobs, real recruit backstories; 23 = lieges may ask for a man, renouncing a feared liege is no shame, a falling liege drags its vassals, villains hold broken towns and make pacts, neglected towns go over to a neighbour; 22 = one set of rules: houses and villains raid, take and burn towns like the company; every actor earns a name; feared ones draw a league, where enemies truce; villains grow, heroes rise; villains send men after an admired company; a liege states its terms and answers broken ones; 21 = towns wear down (guard, stores), can be taken, sacked or burned to a ruin; 20 = stories: chains of chapters (jobs, letters, waits) cast from people you have worked for, which go on without you if you let them; 19 = hunts and manhunts are a search: signs rule out places, you choose where to strike, the right bait matters, deadlines on manhunts too; 18 = a rank ladder, ambitions with lasting perks, land only after a hard job for the patron, deadlines on urgent jobs, prep that only helps where it fits; 17 = caravans with several stops paid by the day, and tracks between near towns the roads go round; all Dec 2026)
    // towns swallowed by a cataclysm before the map was drawn have no spot on it: give each one, near a living town and on land
    if (RV >= 2) for (const p of Object.values(W.places).filter(p => p.swallowed && !isFinite(p.x))) { const towns = live().sort((a, b) => a.name < b.name ? -1 : 1); if (!towns.length) break;
      const pref = towns.filter(t => (t.hab || []).some(h => (p.hab || []).includes(h))); const pool = pref.length ? pref : towns;
      for (let k = 0; k < 80; k++) { const t = pool[Math.floor(h01(p.name, 't' + k) * pool.length)], a = h01(p.name, 'a' + k) * 6.283, d = (5 + h01(p.name, 'd' + k) * 6) * CELL; const q = { x: t.x + Math.cos(a) * d, y: t.y + Math.sin(a) * d };
        if (isLand(q) && towns.every(o => du(o, q) > 3.5 * CELL) && Object.values(W.places).every(o => o === p || !o.swallowed || !isFinite(o.x) || du(o, q) > 3 * CELL)) { p.x = q.x; p.y = q.y; break; } } }
    const terrainName = q => { const [cx, cy] = cellOf(q); return { p: 'open plains', f: 'forest', h: 'hills', b: 'bog', r: 'rocky ground', m: 'mountains', s: 'snowfields', i: 'an islet', v: 'the shallows' }[ch(cx, cy).toLowerCase()] || 'the wilds'; };
    const inTerrain = q => { const [cx, cy] = cellOf(q); return { p: 'on the open plains', f: 'in the forest', h: 'in the hills', b: 'in the bog', r: 'on rocky ground', m: 'in the mountains', s: 'on the snowfields', i: 'on an islet', v: 'in the shallows' }[ch(cx, cy).toLowerCase()] || 'in the wilds'; };
    const theTerrain = q => { const [cx, cy] = cellOf(q); return { p: 'the open plains', f: 'the forest', h: 'the hills', b: 'the bog', r: 'the rocky ground', m: 'the mountains', s: 'the snowfields', i: 'the islet', v: 'the shallows' }[ch(cx, cy).toLowerCase()] || 'the wilds'; };
    function findPath(a, b, road) { // A* over the island grid; returns { cells:[[x,y]...], miles } or null. road: carts keep to the roads (rules 16)
      const [sx, sy] = cellOf(a), [tx, ty] = cellOf(b); if (!isFinite(costAt(tx, ty))) return null;
      const N = NC * NR, g = new Float64Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), done = new Uint8Array(N);
      const heap = []; const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
      const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, rr = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (rr < heap.length && heap[rr][0] < heap[m][0]) m = rr; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
      const s = sy * NC + sx, t = ty * NC + tx; g[s] = 0; push(s, 0);
      const H = i => Math.hypot(i % NC - tx, (i / NC | 0) - ty);
      while (heap.length) { const [, u] = pop(); if (done[u]) continue; done[u] = 1; if (u === t) break; const ux = u % NC, uy = u / NC | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const vx = ux + dx, vy = uy + dy; if (vx < 0 || vy < 0 || vx >= NC || vy >= NR) continue;
          const c0 = costAt(vx, vy); if (!isFinite(c0)) continue; const v = vy * NC + vx; const c = road && ROADMASK && !ROADMASK[v] && !(TRACKMASK && TRACKMASK[v]) ? c0 * 4 : c0; const nd = g[u] + c * (dx && dy ? 1.414 : 1); if (nd < g[v]) { g[v] = nd; from[v] = u; push(v, nd + H(v)); } } }
      if (!isFinite(g[t])) return null; const cells = []; for (let u = t; u >= 0; u = from[u]) cells.push([u % NC, u / NC | 0]); cells.reverse();
      let flat = 0; for (let i = 1; i < cells.length; i++) flat += Math.hypot(cells[i][0] - cells[i - 1][0], cells[i][1] - cells[i - 1][1]);
      if (road) { let m = 0; for (let i = 1; i < cells.length; i++) m += costAt(cells[i][0], cells[i][1]) * (cells[i][0] !== cells[i - 1][0] && cells[i][1] !== cells[i - 1][1] ? 1.414 : 1); return { cells, miles: m * MILES_PER_CELL, dist: flat * MILES_PER_CELL, road: true }; }   // carts are slowed by the ground they cross, not by the detour penalty
      return { cells, miles: g[t] * MILES_PER_CELL, dist: flat * MILES_PER_CELL }; // miles = effort (rough ground counts more); dist = ground covered
    }
    const carts = () => RV >= 16 && !LEGACY && G.job && G.job.kind === 'escort';   /* rules 16: a caravan keeps to the roads */
    const pathLine = p => p.cells.filter((c, i) => i % 2 === 0 || i === p.cells.length - 1).map(([x, y]) => [x * CELL, y * CELL]);
    const speed = (escort) => Math.min(escort ? 12 : 99, (12 + 3 * G.gear.pack) * (RV >= 11 && !LEGACY && charm('swift') ? 1.15 : 1)); // miles a day
    const daysFor = (miles, escort) => Math.max(1, Math.ceil(miles / speed(escort)));
    const estDays = (a, b) => daysFor(du(a, b) / CELL * MILES_PER_CELL * 1.3); // quick guess for the board

    // ---- the company and its captain
    const towns = live().sort((a, b) => b.size - a.size);
    const home = towns.find(t => t.people === opts.people) || towns[0];
    G.pos = { x: home.x, y: home.y }; G.at = home.name;
    const PP = A.PEOPLES[opts.people];
    const cap = A.makePerson({ people: opts.people, faction: FN, place: G.at, house: 'of the ' + short, sex: opts.sex || 'M', born: W.year - PP.adult - 4 - Math.floor(r() * 6), role: 'head', name: opts.name || undefined, coin: 0, estate: 0, retainers: 8 });
    G.cap = cap.id; G.founder = cap.id;
    const pf = { name: FN, people: opts.people, gov: 'sole', places: [], tax: 8, food: 3, grain: 100, coin: 5000, goals: [], leader: cap.id, council: [], size: 9, wars: new Set(), withheld: {}, player: true, foundedY: W.year };
    if (RV >= 27 && opts.world) W.askPlayerNot = true;   /* rules 27: the sim no longer answers other houses' pleas for grain on the company's behalf (it said 'refused' for you) */
    W.factions[FN] = pf; cap.offices.push('leader');
    const pf$ = () => W.factions[FN];
    const capP = () => P(G.cap);

    // ---- gear, priced from the generator's goods (per sword for kit; wages per day for people)
    const GEAR = {
      armour: { name: 'Armour', what: ['Padded coats, caps, wooden shields', 'Hide armour, bronze caps, bucklers', 'Forgeiron mail, helms, Ringstone shields'], kit: [57, 130, 630], eff: 'fewer wounds in a fight (-15% a level)' },
      weapons: { name: 'Weapons', what: ['Spears and dirks', 'Cutlasses, short swords, javelins', 'Forgeiron swords and crossbows'], kit: [34, 70, 240], eff: '+15% fighting strength a level, and 8% less harm taken a level' },
      pack: { name: 'Pack beasts', what: ['A string of pack mules', 'Plodder carts', 'Plodder wagons with drovers'], buy: [360, 900, 2400], day: [6, 14, 30], eff: '+3 miles a day each level (escorts still go at cart pace)' },
      surgeon: { name: 'Surgeon', what: ['A bonesetter', 'A Ṭaḍoro surgeon with written medicine', 'A field hospital'], buy: [120, 200, 500], day: [12, 20, 45], eff: 'faster healing, fewer deaths from wounds' },
      scouts: { name: 'Scouts', what: ['Two outriders', 'A scout troop', 'Paid eyes in every town'], buy: [100, 250, 500], day: [20, 50, 90], eff: RV >= 9 ? 'fewer ambushes on the road; they forage and hunt for the company out in the country; from level 2, jobs from further away and more finds when exploring' : 'fewer ambushes on the road; from level 2, jobs from further away and more finds when exploring' },
      banner: { name: 'Banner', what: ['A painted banner', 'A standard-bearer', 'A standard, drummer and piper'], buy: [60, 150, 300], day: [0, 12, 30], eff: '+20% renown a level; heart (morale) never drops below 10 per level; at level 3 no one deserts' },
    };
    const kitValue = (lv = G.gear) => (lv.armour ? GEAR.armour.kit.slice(0, lv.armour).reduce((a, b) => a + b, 0) : 0) + (lv.weapons ? GEAR.weapons.kit.slice(0, lv.weapons).reduce((a, b) => a + b, 0) : 0);
    const gearCost = k => { const g = GEAR[k], lv = G.gear[k]; if (lv >= 3) return null; return g.kit ? g.kit[lv] * Math.max(1, G.men.length) : g.buy[lv]; };
    const fameMul = () => 1 + Math.min(.25, Math.max(0, (G.renown || 0) - 200) / 3200); // men ask more of a name that is known
    const wageDay = m => RV >= 12 && m.uq != null ? uqWage(m) : (7 + 3 * m.lvl) * (m.trait === 'mage' ? 2.2 : m.trait === 'knife' ? 1.3 : 1) * fameMul();
    const wagesDay = () => [...G.men, ...(G.bands || []).flatMap(b => [b.capt, ...b.men]), ...(G.away || []).map(a => a.m), ...(G.stewMen || [])].reduce((s, m) => s + wageDay(m), 0) * (RV >= 18 && !LEGACY && (G.perks || []).includes('thrift') ? .95 : 1);
    const campUpDay = () => G.men.length * kitValue() * .02 / SEASON_DAYS + ['pack', 'surgeon', 'scouts', 'banner'].reduce((s, k) => s + (G.gear[k] ? GEAR[k].day[G.gear[k] - 1] : 0), 0); // the men here and their staff, not bands or towns
    const upkeepDay = () => (G.men.length + (G.bands || []).reduce((s, b) => s + 1 + b.men.length, 0)) * kitValue() * .02 / SEASON_DAYS + ['pack', 'surgeon', 'scouts', 'banner'].reduce((s, k) => s + (G.gear[k] ? GEAR[k].day[G.gear[k] - 1] : 0), 0) + holdUpDay();

    function newMan(people, lvl) {
      const tr = r() < .45 ? PEOPLE_TRAIT[people] : r() < .5 ? 'archer' : null;
      return { id: 'm' + G.nid++, name: newN(people), people, lvl, xp: 0, wound: 0, trait: tr, joined: W.year, battles: 0 };
    }
    for (let i = 0; i < 8; i++) G.men.push(newMan(r() < .6 ? opts.people : pick(Object.keys(A.PEOPLES)), r() < .3 ? 2 : 1));
    const fighters = () => G.men.filter(m => m.wound < 2 && !(m.trainT > G.T) && (!m.atCamp || G.campDefNow));
    function gearOf(m) { return m.gear || (m.gear = { w: 0, a: 0, k: null }); }
    const harmOf = m => opts.world && m && m.gear ? (1 - .12 * m.gear.a) * (1 - .05 * m.gear.w) * (m.gear.k === 'shield' ? .8 : 1) : 1;
    const manPow = m => (1 + .5 * (m.lvl - 1)) * (m.wound === 1 ? .5 : 1) * (m.trait === 'brute' ? 1.25 : 1) * (opts.world && m.gear ? 1 + .15 * m.gear.w : 1);
    const capLvl = () => 1 + Math.min(4, Math.floor(G.renown / 20));
    function power() { return fighters().reduce((s, m) => s + manPow(m), 0) * (.7 + G.morale / 200) * (1 + .05 * capLvl()) * (1 + .15 * G.gear.weapons); }
    function fame(n) { G.renown += Math.round(n * (n > 0 ? 1 + .2 * G.gear.banner : 1) * (n > 0 && RV >= 18 && perk('feared') ? 1.1 : 1)); if (G.renown < 0) G.renown = 0; }
    // ---- rules 18 (Dec 2026, Laz: long goals): a rank ladder, ambitions you choose one at a time, lasting perks, and tallies of deeds
    const perk = k => (G.perks || []).includes(k);
    const RANKS = [{ n: 'a free company' }, { n: 'a known company', need: 'renown 40 and eight jobs done' }, { n: 'landed', need: 'a grant of land: renown 120, a patron who trusts you, and a hard job done for that patron' }, { n: 'lords of the land', need: 'two towns (or a city), and renown 250' }, { n: 'a great house', need: 'three towns and renown 400' }, { n: 'a crown', need: 'raise a fallen realm with you at its head' }];
    function rankNow() { const f = pf$(), T0 = G.tally || {}, towns = f.places.length, city = f.places.some(pn => W.places[pn] && W.places[pn].size >= 6000);
      if (G.ownRealm) return 5; if (towns >= 3 && G.renown >= 400) return 4; if ((towns >= 2 || city) && G.renown >= 250) return 3; if (towns >= 1) return 2; if (G.renown >= 40 && (T0.jobs || 0) >= 8) return 1; return 0; }
    function rankTick() { if (RV < 18 || LEGACY) return; const k = rankNow(); if (k > (G.rank || 0)) { G.rank = k; fame(5 * k); feed(`The company is now counted ${RANKS[k].n}.${k === 1 ? ' Houses send for you by name.' : k === 2 ? ' You hold land, and answer to a liege for it.' : k === 3 ? ' Lesser houses send their sons to serve with you.' : k === 4 ? ' Your house sits at the high table.' : ' Your banner flies over a realm.'}`, 'good'); } else if (k < (G.rank || 0) && k < 2) G.rank = k; }
    const AMB = {
      clean: { t: 'Win five fights against men without losing a sword', need: 5, from: 'clean', perk: 'steady', pt: 'Steady: enemies are 5% weaker against your line' },
      beast: { t: 'Kill a great beast', need: 1, from: 'great', perk: 'hunters', pt: 'Beast-hunters: beasts are 10% weaker against you' },
      delve: { t: 'Clear three delves', need: 3, from: 'delves', perk: 'delvers', pt: 'Delvers: whatever waits underground is 10% weaker' },
      villain: { t: 'Break a villain', need: 1, from: 'villains', perk: 'feared', pt: 'Feared: 10% more renown from every deed' },
      friends: { t: 'Be a friend of three powers', need: 3, now: () => Object.values(W.factions).filter(x => !x.gone && x.name !== FN && relTo(x.name) === 'friend').length, perk: 'connected', pt: 'Well connected: jobs pay 5% more' },
      swords: { t: 'Lead twenty swords', need: 20, now: () => G.men.length, perk: 'muster', pt: 'Muster: new swords sign on for 15% less' },
      steel: { t: 'Arm every sword with good steel', need: 1, now: () => G.men.length >= 6 && G.men.every(m => (gearOf(m).w || 0) >= 2) ? 1 : 0, perk: 'armed', pt: 'Well armed: enemies are 5% weaker against you' },
      towns: { t: 'Hold three towns', need: 3, min: 2, now: () => pf$().places.length, perk: 'thrift', pt: 'Thrift: wages cost 5% less' },
      hard: { t: 'Win three hard or deadly fights', need: 3, from: 'hard', perk: 'veterans', pt: 'Veterans: stronger foes are 5% weaker against you' }
    };
    const ambNow = a => { const A0 = AMB[a.k]; return A0.from ? ((G.tally || {})[A0.from] || 0) - (a.base || 0) : A0.now(); };
    function ambOffer() { if (RV < 18 || LEGACY) return []; const done = G.ambDone || []; return Object.keys(AMB).filter(k => !done.includes(k) && (AMB[k].min || 0) <= (G.rank || 0)).sort((a, b) => h01(a + (G.ambSeed || 0), 'amb') - h01(b + (G.ambSeed || 0), 'amb')).slice(0, 3); }
    function ambTick() { if (RV < 18 || LEGACY || !G.amb) return; const a = G.amb, A0 = AMB[a.k]; if (ambNow(a) < A0.need) return;
      (G.ambDone = G.ambDone || []).push(a.k); (G.perks = G.perks || []).push(A0.perk); G.amb = null; G.ambSeed = (G.ambSeed || 0) + 1; fame(15 + 10 * (G.rank || 0)); G.morale = clamp(G.morale + 10, 0, 100);
      feed(`Ambition fulfilled: ${A0.t.toLowerCase()}. The tale goes round the taverns. (${A0.pt}.)`, 'good'); }
    function tally18(B, c, res) { if (RV < 18 || LEGACY || c.encMid) return; const T0 = G.tally = G.tally || {}; const won = res === 'win' || res === 'yield'; if (!won) return;
      const q = B.E / Math.max(1, B.P0); if (q >= 1) T0.hard = (T0.hard || 0) + 1; if (!B.beast && !B.dead.length && !c.road) T0.clean = (T0.clean || 0) + 1;
      if (c.kind === 'beast' && (c.min || 0) >= 20) T0.great = (T0.great || 0) + 1; if (c.kind === 'delve') T0.delves = (T0.delves || 0) + 1; if (c.kind === 'menace') T0.villains = (T0.villains || 0) + 1;
      if (!c.own && !c.self && c.employer && W.factions[c.employer] && (q >= 1 || c.risk === 'hard' || c.risk === 'deadly')) { const D = G.deeds18 = G.deeds18 || {}; D[c.employer] = (D[c.employer] || 0) + 1; } }
    const jobDone18 = () => { if (RV >= 18 && !LEGACY) { const T0 = G.tally = G.tally || {}; T0.jobs = (T0.jobs || 0) + 1; } };
    // ==== TOWNS WEAR DOWN, CHANGE HANDS, BURN (rules 21, Dec 2026) ====
    // Laz: raiding a place again and again should tell on it, and towns should be able to change hands or be wiped out.
    // Rulings 15 Dec: a town taken for a house goes to that house, but you may keep it and break with them; razing is
    // possible but rare and costly; houses take and lose towns on their own (the sim already does); recovery takes years.
    // Each town has a guard and a wealth (0 to 100) kept by the game; people and walls stay in the world sim.
    const TC_ON = () => RV >= 21 && !LEGACY;
    function tcCalc(pn, T0) { const pl = W.places[pn]; const T = (G.towns || {})[pn]; const base = T ? { ...T } : { guard: 100, wealth: 100, t: G.T, holder: pl && pl.holder };
      if (pl && base.holder !== pl.holder) { base.guard = Math.min(base.guard, 40); base.wealth = Math.min(base.wealth, 70); base.holder = pl.holder; }
      const d = Math.max(0, G.T - base.t) / 30; base.guard = Math.min(100, base.guard + d * 7); base.wealth = Math.min(100, base.wealth + d * 3); base.t = G.T; return base; }
    const tcPeek = pn => tcCalc(pn);
    function tcGet(pn) { const T = G.towns = G.towns || {}; return T[pn] = tcCalc(pn); }
    const tcWord = t => `its guard ${t.guard >= 80 ? 'at full strength' : t.guard >= 55 ? 'thinned' : t.guard >= 30 ? 'badly weakened' : 'all but broken'}, its stores ${t.wealth >= 80 ? 'full' : t.wealth >= 50 ? 'lighter than they were' : t.wealth >= 25 ? 'stripped' : 'bare'}`;
    function tcHit(pn, guard, wealth) { if (!TC_ON() || !W.places[pn]) return null; const t = tcGet(pn); t.guard = Math.max(0, t.guard - guard); t.wealth = Math.max(0, t.wealth - wealth); return t; }
    // shared by the company and by houses (rules 22): people flee a sacked town, and a burned town becomes a ruin
    function townFlee(pn, k) { const pl = W.places[pn]; if (!pl) return 0; const from = W.factions[pl.holder]; const nb = isFinite(pl.x) ? live().filter(q => q.name !== pn && isFinite(q.x)).sort((a, b) => du(a, pl) - du(b, pl)).slice(0, 3).map(q => q.name) : [];
      const n = Math.round(pl.size * k); pl.size = Math.max(100, pl.size - n); if (from) from.size = Math.max(0, from.size - n); if (nb.length) for (const q of nb) W.places[q].size += Math.round(n * .6 / nb.length); return n; }
    function townRaze(pn, byName, forName) { const pl = W.places[pn]; const from = W.factions[pl.holder]; const nb = isFinite(pl.x) ? live().filter(q => q.name !== pn && isFinite(q.x)).sort((a, b) => du(a, pl) - du(b, pl)).slice(0, 3).map(q => q.name) : [];
      if (from) { from.places = from.places.filter(x => x !== pn); if (!from.places.length) from.homeless = true; } pl.lastHolder = from ? from.name : null; pl.holder = null; pl.lord = null; pl.swallowed = true; pl.swallowedY = W.year; pl.land = 0; pl.razed = { by: byName, y: W.year, for: forName }; pl.changedY = W.year; pl.size = 0;
      const fled = (from && from.places[0]) || nb[0] || (live().find(q => q.name !== pn) || {}).name; if (fled) for (const q of A.alive()) { if (q.place === pn) q.place = fled; if (q.home === pn) q.home = fled; for (const gl of q.goals || []) if (gl.where === pn) gl.where = fled; }
      for (const o of W.objects || []) if (o.place === pn && !o.lostIn) o.lostIn = `the ruins of ${pn}`;
      if (G.at === pn) { G.at = null; if (OW()) feed(`${pn} burns around the company. You get the men out and make camp in the open.`, 'bad'); } delete G.boards[pn]; delete G.pools[pn]; for (const fn of Object.keys(G.boards)) G.boards[fn] = G.boards[fn].filter(c => c.place !== pn); }
    // after a town is taken: hand it over, keep it, sack it, or burn it
    function takenEvent(c) { const pl = W.places[c.place]; if (!pl) return; const t = tcGet(c.place); const sackLoot = Math.round(t.wealth / 100 * Math.min(pl.size, 12000) * .35 + 400);
      G.events.push({ kind: 'taken', place: c.place, emp: c.employer, from: c.target, sid: c.sid, loot: sackLoot, title: `${c.place} is yours to give`, text: `The gate of ${c.place} is open and ${c.target} are beaten. You took it for ${c.employer}. What happens to it now is your choice, and every house on the island will hear what you chose.`,
        choices: [{ label: `Hand ${c.place} to ${c.employer}, as agreed`, k: 'give' }, ...(pf$().liege === c.employer ? [] : [{ label: `Keep ${c.place} for the company (${c.employer} will call it theft)`, k: 'keep' }]),
          { label: `Sack it first, then hand it over (about ${money(sackLoot)}; its people flee)`, k: 'sack' }, { label: `Burn it to the ground (it will be a ruin, and the company will be hated)`, k: 'raze' }] }); }
    function takenResolve(ev, ch) { const pl = W.places[ev.place]; const from = W.factions[ev.from], emp = W.factions[ev.emp], f = pf$();
      if (!pl || !from || pl.holder !== from.name) { feed(`${ev.place} changed hands before you could settle it. There is nothing left for you to decide.`, 'company'); return; }
      const t = tcGet(ev.place); const nb = isFinite(pl.x) ? live().filter(q => q.name !== ev.place && isFinite(q.x)).sort((a, b) => du(a, pl) - du(b, pl)).slice(0, 3).map(q => q.name) : [];
      const flee = k => townFlee(ev.place, k); r26Taken(ev, ch);
      if (ch.k === 'keep' && pf$().liege === ev.emp) ch = { k: 'give' };
      if (ch.k === 'give' || ch.k === 'sack') { if (emp) A.giveLand(from, emp, ev.place, 'taken'); A.L(ev.emp, FN).trust += 1.5; warmFaction(ev.emp, 2); A.L(ev.from, FN).griev += 5;
        if (ch.k === 'give') { t.guard = 35; deed(`${cname} took ${ev.place} from ${ev.from} and handed it to ${ev.emp}.`, 6); feed(`${ev.place} belongs to ${ev.emp} now.`, 'good'); }
        else { const n = flee(.4); const fromC = Math.min(Math.round(ev.loot * .5), Math.max(0, from.coin)); from.coin -= fromC; f.coin += ev.loot; book(ev.loot, 'Sack of ' + ev.place); t.guard = 10; t.wealth = 0; G.morale = clamp(G.morale + 6, 0, 100); repAdd('raider', 6, `sacking ${ev.place}`); repAdd('hero', -4); A.L(ev.from, FN).griev += 4; for (const fn of Object.keys(W.factions)) if (fn !== FN && fn !== ev.emp && !W.factions[fn].gone) A.L(fn, FN).trust -= .2;
          notoAdd(FN, 12, 0); breach(null, `sacked ${ev.place}`); deed(`${cname} took ${ev.place} for ${ev.emp} and sacked it. About ${Math.round(n / 100) * 100} people fled.`, 6); feed(`You sacked ${ev.place}: ${money(ev.loot)} in plunder. Its people flee to the towns nearby, and they will tell everyone who did it.`, 'bad'); } }
      else if (ch.k === 'keep') { A.giveLand(from, f, ev.place, 'taken'); f.grain = Math.max(f.grain || 0, pl.size * 3); t.guard = 30; A.L(ev.emp, FN).trust -= 3; A.L(ev.emp, FN).griev += 6; warmFaction(ev.emp, -4); A.L(ev.from, FN).griev += 6; fame(8);
        notoAdd(FN, 3, 0); breach(null, `kept ${ev.place}, which you took for ${ev.emp}`); deed(`${cname} took ${ev.place} from ${ev.from}, then kept it for themselves instead of handing it to ${ev.emp}.`, 6); feed(`You hold ${ev.place} now. ${cap1(ev.emp)} paid for that town, and they will not forget whose it should have been.`, 'bad'); }
      else if (ch.k === 'raze') { const n = flee(.7); const loot = Math.round(ev.loot * .5); const fromC = Math.min(Math.round(loot * .5), Math.max(0, from.coin)); from.coin -= fromC; f.coin += loot; book(loot, 'Spoil of ' + ev.place);
        townRaze(ev.place, cname, ev.emp); notoAdd(FN, 25, 0); breach(null, `burned ${ev.place}`);
        A.L(ev.from, FN).griev += 12; A.L(ev.emp, FN).trust += .5; for (const fn of Object.keys(W.factions)) if (fn !== FN && !W.factions[fn].gone) { A.L(fn, FN).trust -= .6; } repAdd('raider', 10, `burning ${ev.place}`); repAdd('hero', -10); fame(6); G.morale = clamp(G.morale - 6, 0, 100);
        A.fact({ verb: 'companyDeed', text: `${cname} burned ${ev.place} to the ground in ${W.year}, in the quarrel of ${ev.emp} and ${ev.from}. About ${Math.round(n / 100) * 100} people fled; the rest died in the fire.`, fac: FN, actor: G.cap, place: ev.place, size: 7 });
        feed(`${ev.place} burns. By morning nothing stands but blackened stone. Its people scatter to the nearby towns, and every house on the island hears who did it.`, 'bad'); } }
    // ==== FULLER WORLDS (rules 24, Dec 2026) ====
    // New games run on the newer generator: more towns, keeps held by sworn houses, villages that feed the towns,
    // outlaw bands with hideouts. They show on the map once seen; towns list their keeps and villages; hideouts draw jobs.
    const FUW = () => RV >= 24 && !LEGACY && !!W.keeps;
    const keepLord = k => { const p = P(k.lord); return p && !p.died ? p : null; };
    function keepAbout(k) { const lp = keepLord(k); const L = [`${cap1(k.what)}${k.near ? ` near ${k.near}` : ''}.`];
      if (k.state === 'standing') L.push(`${k.house ? `The ${k.house} hold it, sworn to ${k.holder}` : `${cap1(k.holder)} hold it`}${lp ? `. Its lord is ${fullN(lp)}` : ''}.`); else L.push(`It stands empty now.`);
      if (k.why) L.push(`It was raised ${k.why}.`); const h = (k.history || []).slice(-2); if (h.length) L.push(cap1(h.join('; ')) + '.'); return L.join(' '); }
    const bandWord = b => b.kind === 'smuggler' ? 'smugglers' : b.kind === 'cult' ? 'a hidden cult' : 'outlaws';
    function fwSites() { const out = [];
      for (const k of W.keeps || []) if (isFinite(k.x)) out.push({ name: k.name, x: k.x, y: k.y, type: 'ward', hostile: false, keep: k.id, cleared: k.state !== 'standing', near: R25() && du(G.pos, k) <= 2.5, about: keepAbout(k) + (R25() && k.state === 'standing' && k.house ? ` ${loyal(k) < .4 ? 'Word is they are restless under their liege.' : loyal(k) > .8 ? 'They are known to be loyal.' : ''}` : '') });
      for (const v of W.villages || []) if (!v.gone && isFinite(v.x)) out.push({ name: v.name, x: v.x, y: v.y, type: 'homestead', hostile: false, village: v.id, cleared: !!v.burned, about: `A village, ${v.what}, that feeds ${v.town || 'a keep nearby'}${v.holder ? `, under ${v.holder}` : ''}.${v.burned ? ` It was burned in ${v.burned}.` : ''}` });
      for (const b of W.bands || []) if (!b.end && isFinite(b.x) && !(G.bandsBroken || {})[b.id]) out.push({ name: cap1(b.name), x: b.x, y: b.y, type: 'camp', hostile: true, outlaws: b.id, about: `The hideout of ${b.name}, ${bandWord(b)}, ${b.hideout}.${(b.history || []).length ? ` ${cap1(b.history[b.history.length - 1])}.` : ''}` });
      return out; }
    // jobs: root out a band from its hideout, for the house whose town it preys on
    function fwJobs(H, add) { if (!FUW()) return; for (const b of (W.bands || []).filter(b => !b.end && b.kind !== 'cult' && isFinite(b.x) && !(G.bandsBroken || {})[b.id] && W.places[b.near] && W.places[b.near].holder && W.places[b.near].holder !== FN)) {
        if (estDays(H, b) > reach() || h01(b.id, 'bj' + Math.floor(G.T / 45)) > .5) continue; const pl = W.places[b.near]; const E = 5 + (W.year - (b.founded || W.year)) * .04 + (b.kind === 'smuggler' ? 1 : 3);
        add({ kind: 'trouble', outlaws: b.id, ...(R25() ? { at: { x: b.x, y: b.y } } : {}), enemy: 'men', foe: cap1(b.name), E, place: b.near, employer: pl.holder, pay: Math.round(E * 20 * 13), title: `Root out ${b.name}`,
          desc: `${cap1(b.name)} are ${bandWord(b)} who have kept a hideout ${b.hideout} since ${b.founded}. ${cap1(pl.holder)} want them gone from around ${b.near} for good: find the hideout and break them.` }); } }
    function fwDone(c, res) { if (!FUW() || !c.outlaws || !(res === 'win' || res === 'yield')) return; const b = (W.bands || []).find(x => x.id === c.outlaws); if (!b) return; (G.bandsBroken = G.bandsBroken || {})[b.id] = G.T; b.end = W.year; (b.history = b.history || []).push(`broken by ${cname} in ${W.year}`);
      notoAdd(FN, 0, 4); feed(`${cap1(b.name)} are finished. Their hideout ${b.hideout} stands empty.`, 'good'); }
    // ==== KEEPS, LORDS, WAR PARTIES, SWORN HOUSES (rules 25, Dec 2026) ====
    // Laz: "Finish what's not done". Lords can be visited at their keeps and have work of their own; a house's raid is now a
    // war party you can see on the map and meet on the road; sworn houses grow loyal or restless and are dealt with by
    // their lieges by the same rules as the company; raids burn villages; hideout jobs send you to the hideout itself.
    const R25 = () => RV >= 25 && !LEGACY && !!W.keeps;
    const keepById = id => (W.keeps || []).find(k => k.id === id);
    function burnVillage(tn, by) { const v = (W.villages || []).filter(v => v.town === tn && !v.gone && !v.burned); if (!v.length || r() > .4) return; const x = v[0]; x.burned = W.year; (x.notes = x.notes || []).push(`burned by ${by} in ${W.year}`); if (nearMe(tn)) feed(`${cap1(by)} burned ${x.name}, a village of ${tn}.`, 'news'); }
    // war parties: leave from the raider's nearest town, ride to the target, and raid when they get there
    function partySend(a, b, tn) { const to = W.places[tn]; const from = a.places.map(q => W.places[q]).filter(q => q && isFinite(q.x)).sort((p, q) => du(p, to) - du(q, to))[0]; if (!from) return; const days = Math.max(4, Math.round(estDays(from, to)));
      (G.parties = G.parties || []).push({ id: 'wp' + G.nid++, fac: a.name, foe: b.name, town: tn, fx: from.x, fy: from.y, from: from.name, t0: G.T, t1: G.T + days, men: Math.round(20 + A.strength(a) * .04) });
      if (b.name === FN) feed(`Scouts bring word: a war party of ${a.name} has left ${from.name}, riding for ${tn}, your town. They will be there in about ${days} days.`, 'bad'); }
    const partyPos = w => { const to = W.places[w.town]; const f = Math.max(0, Math.min(1, (G.T - w.t0) / Math.max(1, w.t1 - w.t0))); return to ? { x: w.fx + (to.x - w.fx) * f, y: w.fy + (to.y - w.fy) * f } : { x: w.fx, y: w.fy }; };
    function partiesTick() { if (!R25()) return; for (const w of (G.parties || []).filter(w => !w.done && G.T >= w.t1)) { w.done = true; const a = W.factions[w.fac], b = W.factions[w.foe], pl = W.places[w.town]; if (!a || a.gone || !b || b.gone || !pl || pl.swallowed || pl.holder !== b.name) continue; houseRaid(a, b, w.town); } G.parties = (G.parties || []).filter(w => !w.done); }
    function partySites() { return (G.parties || []).filter(w => !w.done).map(w => { const q = partyPos(w); return { name: `War party of ${w.fac.replace(/^the /, '')}`, x: q.x, y: q.y, type: 'camp', hostile: true, party: w.id, small: w.foe === FN, near: du(G.pos, q) <= 3, about: `About ${w.men} riders of ${w.fac}, out of ${w.from} and riding for ${w.town}, a town of ${w.foe}. They will be there in about ${Math.max(0, w.t1 - G.T)} days.` }; }); }
    function hitParty(id) { const w = (G.parties || []).find(x => x.id === id && !x.done); if (!w || G.state !== 'camp' || G.job) return; const q = partyPos(w); if (du(G.pos, q) > 3) return;
      startBattle({ kind: 'revenge', title: `The war party of ${w.fac.replace(/^the /, '')}`, enemy: 'men', E: Math.max(6, w.men * .45), place: G.at, party: w.id, foeFac: w.fac, pay: 0, ...(R26() ? { ptown: w.town } : {}) }, `the riders of ${w.fac}`); }
    // lords at their keeps: an audience, and work of their own
    function keepJobs(k) { const J = G.keepJobs = G.keepJobs || {}; const key = k.id + ':' + Math.floor(G.T / 45); if (J[key]) return J[key]; for (const kk of Object.keys(J)) if (kk.startsWith(k.id + ':')) delete J[kk];
      const lp = keepLord(k); const hf = W.factions[k.holder]; const out = []; if (!lp || !hf || k.state !== 'standing') return J[key] = out; const here = { x: k.x, y: k.y }; const mk = (j, at) => { const days = estDays(G.pos, at); Object.assign(j, { id: 'kj' + k.id + '_' + G.T + '_' + out.length, x: at.x, y: at.y, days, giver: lp.id, employer: hf.name, keepJob: k.id }); j.pay = Math.round(j.E * 20 * (days + 8) * 1.15); j.risk = risk(j.E, j.ally); out.push(j); };
      const near = W.places[k.near] && isFinite(W.places[k.near].x) ? k.near : null; if (near) mk({ kind: 'trouble', enemy: h01(k.id, 'kt' + key) < .5 ? 'men' : 'beast', E: 5 + h01(k.id, 'ke' + key) * 5, place: near, title: `Clear the road under ${k.name}`, foe: null, desc: `${fullN(lp)}, lord of ${k.name}, says ${h01(k.id, 'kt' + key) < .5 ? 'men have been robbing' : 'something has been killing'} travellers on the road under the keep. The ${k.house || 'lord'}'s own riders are stretched thin. Clear it.` }, here);
      const m = /border with (the [^,.]+)/.exec(k.why || ''); const foe = m && W.factions[m[1]] && !W.factions[m[1]].gone && m[1] !== FN && m[1] !== hf.name ? W.factions[m[1]] : null;
      if (foe) { const tn = foe.places.filter(q => W.places[q] && isFinite(W.places[q].x)).sort((p, q) => du(W.places[p], k) - du(W.places[q], k))[0]; if (tn && notHostile(hf.name)) { const t = tcPeek(tn); mk({ kind: 'raid', target: foe.name, enemy: 'men', E: (6 + A.strength(foe) * .03) * (.45 + .55 * t.guard / 100), place: tn, loot: Math.round(300 * (.3 + .7 * t.wealth / 100)), title: `Raid ${tn} for the lord of ${k.name}`, desc: `${fullN(lp)} keeps ${k.name} against ${foe.name}, and ${tn} is the town they ride out from. Hit it hard enough that they think twice.` }, W.places[tn]); } }
      return J[key] = out; }
    function lordScene(id) { const k = keepById(id); if (!k || G.state !== 'camp' || du(G.pos, k) > 2.5) return; const lp = keepLord(k); if (!lp || k.state !== 'standing') { feed(`Nobody holds ${k.name} now. The gate hangs open.`, 'company'); return; }
      if ((A.peek(k.holder, FN).griev || 0) >= 6) { feed(`The gate of ${k.name} stays shut. ${cap1(k.holder)} have no welcome for ${cname}.`, 'bad'); return; }
      const loy = loyal(k); const opts = keepJobs(k).filter(j => !G.job).map((j, i) => opt('kjob' + i, `Take the work: ${j.title}`, `${j.risk}; ${money(j.pay)}`, { job: j.id }));
      opts.push(opt('khist', `Ask about ${k.name}`, 'Its history and its house')); opts.push(opt('leave', 'Take your leave', ''));
      scene({ kind: 'lord', keep: k.id, title: k.name, text: `${cap1(k.what)}. ${k.house ? `The ${k.house} hold it, sworn to ${k.holder}.` : ''}`, say: loy < .4 ? `${k.holder.replace(/^the /, 'The ')} take our dues and give us nothing back. Do not repeat that.` : (A.peek(k.holder, FN).trust || 0) >= 2 ? `${cname}. ${cap1(k.holder)} speak well of you. Sit, and tell me what brings you up the hill.` : `We do not get many sword companies up here. Say what you want.`, speaker: { id: 'lord' + lp.id, name: fullN(lp), people: PEOPLE_NAME[lp.people] || '', sex: lp.sex, tag: `lord of ${k.name}` }, opts }); }
    function lordAct(S, k, end) { const kp = keepById(S.keep); if (!kp) return; if (k === 'khist') return end(keepAbout(kp));
      const o = (S.opts || []).find(x => x.k === k); if (!o || !o.job || G.job) return; const j = keepJobs(kp).find(x => x.id === o.job); if (!j) return; G.keepJobs[kp.id + ':' + Math.floor(G.T / 45)] = keepJobs(kp).filter(x => x !== j); G.scene = null; G.state = 'camp'; return openBrief(j); }
    // sworn houses: loyalty drifts with how their liege fares and behaves; the restless go over, and lieges strip the disloyal
    const loyal = k => ((G.keepLoy || {})[k.id] ?? .7);
    function world25() { if (!R25()) return; const L = G.keepLoy = G.keepLoy || {}; const PC = G.facPlaces = G.facPlaces || {};
      for (const f of Object.values(W.factions)) { const n = f.places.length; f.__lost = (PC[f.name] ?? n) > n; PC[f.name] = n; }
      for (const k of (W.keeps || []).filter(k => k.state === 'standing' && k.house && W.factions[k.holder] && isFinite(k.x))) { const hf = W.factions[k.holder]; let l = loyal(k);
        l += (hf.__lost ? -.08 : 0) + (notoPeek(hf.name).fear >= 40 ? -.1 : 0) + (notoPeek(hf.name).adm >= 30 ? .05 : 0) + (hf.gone || !hf.places.length ? -.3 : 0) + (r() - .5) * .06 + (l < .7 ? .02 : 0); l = Math.max(0, Math.min(1, l)); L[k.id] = l;
        const nb = Object.values(W.factions).filter(x => !x.gone && x.name !== hf.name && x.name !== FN && x.places.length && A.strength(x) > A.strength(hf) && x.places.some(q => W.places[q] && isFinite(W.places[q].x) && du(W.places[q], k) < 45)).sort((a, b) => A.strength(b) - A.strength(a))[0];
        if (l < .3 && nb && r() < .5) { const old = hf.name; k.holder = nb.name; (k.history = k.history || []).push(`went over to ${nb.name} in ${W.year}`); L[k.id] = .6; A.L(old, nb.name).griev += 2; feed(`The ${k.house} at ${k.name} have gone over from ${old} to ${nb.name}.`, 'news'); continue; }
        if (l < .45 && !hf.gone && A.strength(hf) > 300 && r() < .25) { const ld = P(hf.leader); const lords = new Set((W.keeps || []).map(x => x.lord)); const cand = A.alive().filter(q => q.faction === hf.name && q.id !== hf.leader && !q.captive && A.age(q) >= 20 && !lords.has(q.id)); const nl = cand.sort((a, b) => (b.charisma || 0) - (a.charisma || 0))[0]; if (!nl) continue;
          const oldHouse = k.house, oldLord = P(k.lord); k.house = nl.house || (ld && ld.house) || k.house; k.lord = nl.id; (k.history = k.history || []).push(`taken from the ${oldHouse} by ${hf.name} in ${W.year}, and given to ${fullN(nl)}`); L[k.id] = .8; notoAdd(hf.name, 3, 0);
          feed(`${cap1(hf.name)} have stripped the ${oldHouse} of ${k.name}${oldLord ? ` and turned ${fullN(oldLord)} out` : ''}. ${fullN(nl)} holds it now.`, 'news'); } } }
    // ==== ROADS, TOWNS AND PEOPLE (rules 26, Dec 2026) ====
    // Laz picked six: people on the roads, lords who own their roads, a town's mood, towns that remember you,
    // talking to people, and relationships that grow. Each reads what the world already tracks (facts, goals,
    // festivals, town wear, keeps, grudges) rather than inventing it. New games only.
    function R27() { return RV >= 27 && !LEGACY && !!W.keeps; }
    function R26() { return RV >= 26 && !LEGACY && !!W.keeps; }
    function lrepOf(pn) { return (G.lrep || {})[pn] || 0; }
    function lrepAdd(pn, n) { if (!R26() || !pn || !W.places[pn]) return; const L = G.lrep = G.lrep || {}; L[pn] = Math.max(-10, Math.min(10, Math.round(((L[pn] || 0) + n) * 10) / 10)); }
    function lrepWord(n) { return n >= 6 ? 'people here speak of the company warmly, and doors open for you' : n >= 3 ? 'people here think well of the company' : n <= -6 ? 'people here hate the company; doors shut when your men pass' : n <= -3 ? 'people here are wary of the company and remember what you did' : Math.abs(n) >= 1 ? 'people here have heard of the company, no more' : 'nobody here knows much about the company'; }
    function localShut(pn) { return R26() && lrepOf(pn) <= -7 && !!W.places[pn] && W.places[pn].holder !== FN; }
    const amendsCost = pn => Math.round(40 + (W.places[pn] ? W.places[pn].size * .03 : 0));
    // a town's mood, read from its wear, the last year of its history and the calendar
    let _mc = null;
    function moodFacts() { const key = W.year + ':' + W.facts.length; if (_mc && _mc.key === key) return _mc.m; const m = {};
      for (let i = W.facts.length - 1; i >= 0; i--) { const f = W.facts[i]; if (f.y < W.year - 1) break; if (!f.place) continue; const o = m[f.place] = m[f.place] || {};
        if (/^(rationing|helpRefused|squeezed|taxRaised)$/.test(f.verb)) o.hungry = 1; else if (/raid|attack|plunder|^menaceBeasts$|^beastCame$|^killOpen$/i.test(f.verb || '')) o.uneasy = 1; else if (/^(reliefPaid|helpGiven|tradeGrain|marketFounded)$/.test(f.verb)) o.eased = 1; }
      _mc = { key, m }; return m; }
    function moodOf(pn) { const pl = W.places[pn]; if (!pl || pl.swallowed) return null; const t = tcPeek(pn), mf = moodFacts()[pn] || {};
      if (OW2() && (G.vheld || {})[pn]) return { k: 'cowed', line: 'cowed: a villain\'s band holds the town, and people keep their heads down' };
      if (t.wealth < 45 || (mf.hungry && !mf.eased) || (W.dear && t.wealth < 75)) return { k: 'hungry', line: `hungry: bread is dear${W.dear ? ' all over the island' : ''} and the stores are low` };
      if (t.guard < 50 || mf.uneasy) return { k: 'uneasy', line: 'uneasy: there has been trouble lately, and the gates close early' };
      const fest = (W.festivals || []).find(f => f.place === pn && festSeason(f) === W.season); if (fest) return { k: 'festive', line: `festive: it is the time of ${fest.fest}`, fest: fest.fest };
      return t.wealth >= 95 && (mf.eased || pl.size >= 5000) ? { k: 'thriving', line: 'thriving: full markets and busy streets' } : { k: 'quiet', line: 'quiet' }; }
    function townMul(pn) { if (!R26() || !pn) return 1; const m = moodOf(pn); return (1 - .025 * lrepOf(pn)) * (({ hungry: .8, uneasy: .9, festive: 1.1 })[m && m.k] || 1); }
    function poolExtra(pn) { if (!R26() || !pn) return 0; const m = moodOf(pn), n = lrepOf(pn); return (m && m.k === 'hungry' ? 2 : m && m.k === 'festive' ? 1 : 0) + (n >= 4 ? 1 : 0) - (n <= -4 ? 1 : 0); }
    function r26Arrive(pn) { if (!R26() || !pn) return; const S = G.r26seen = G.r26seen || {}; const n = lrepOf(pn); if (Math.abs(n) >= 3 && G.T - (S['s' + pn] ?? -999) > 90) { S['s' + pn] = G.T; feed(`In ${pn}, ${lrepWord(n)}.`, n > 0 ? 'good' : 'bad'); }
      const m = moodOf(pn); if (!m || G.T - (S['m' + pn] ?? -999) < 90) return; const pl = W.places[pn];
      if (m.k === 'hungry' && pl.holder !== FN && !G.events.length) { S['m' + pn] = G.T; const c = amendsCost(pn), g = Math.round(c * .8);
        G.events.push({ kind: 'r26', title: `Bread in ${pn}`, text: `${pn} is hungry. When word gets round that the company has coin, a crowd gathers at your camp: mothers with children, old men, a few who look ready to take what they cannot buy.`, choices: [{ label: `Buy bread for them (${money(c)})`, r26: 'bread', pn, cost: c }, { label: `Buy grain in the villages and sell it on here at hungry-time prices (+${money(g)})`, r26: 'sellbread', pn, gain: g }, { label: 'Keep your coin and your distance', no: true }] }); }
      else if (m.k === 'festive') { S['m' + pn] = G.T; feed(`${pn} is keeping ${m.fest}. The taverns are full, and more men than usual are looking for work.`, 'company'); }
      else if (m.k === 'uneasy' || m.k === 'cowed') { S['m' + pn] = G.T; feed(`${pn} is ${m.line.split(':')[0]}. ${cap1(m.line.split(': ')[1])}.`, 'company'); } }
    // people the company has dealt with, and how they feel about it
    function folkOf(id) { const F = G.folk = G.folk || {}; return F[id] = F[id] || { w: 0, T: G.T }; }
    const folkPeek = id => (G.folk || {})[id] || { w: 0 };
    function folkW(id, n) { if (!R26() || !id || !P(id)) return; const F = folkOf(id); F.w = Math.max(-6, Math.min(6, F.w + n)); }
    function folkTown(pn, n) { for (const [id, F] of Object.entries(G.folk || {})) { const q = P(id); if (q && !q.died && q.place === pn) F.w = Math.max(-6, Math.min(6, F.w + n)); } }
    // what happens to a town's opinion when the company does things there
    function r26Deed(c, res) { if (!R26()) return; const win = res === 'win' || res === 'yield' || res === 'partial'; const pn = c.place && W.places[c.place] ? c.place : null;
      if (c.folkJob) { const F = folkOf(c.folkJob); F.ask = null; if (win) { folkW(c.folkJob, 3); if (c.folkFoe) folkW(c.folkFoe, -4); } else folkW(c.folkJob, -1); }
      if (c.kind === 'raid') { if (win && pn) { lrepAdd(pn, -3); folkTown(pn, -2); } return; }
      if (c.ptown) { if (win && W.places[c.ptown]) { lrepAdd(c.ptown, 3); feed(`Word goes round ${c.ptown} that ${cname} broke the riders who were coming for it.`, 'good'); } return; }
      if (pn && !c.self && !c.own && ['trouble', 'beast', 'menace', 'bounty', 'defend', 'rescue', 'hunt', 'manhunt', 'garrison', 'escort'].includes(c.kind)) lrepAdd(pn, win ? 1 : -.5); }
    function r26Taken(ev, ch) { if (!R26()) return; const pn = ev.place, pl = W.places[pn]; if (!pl) return; const nb = isFinite(pl.x) ? live().filter(q => q.name !== pn && isFinite(q.x)).sort((a, b) => du(a, pl) - du(b, pl)).slice(0, 3).map(q => q.name) : [];
      if (ch.k === 'give' || ch.k === 'keep') lrepAdd(pn, -3); if (ch.k === 'sack') { lrepAdd(pn, -8); for (const n of nb) lrepAdd(n, -2); } if (ch.k === 'raze') for (const n of nb) lrepAdd(n, -4); folkTown(pn, -3); }
    // ---- the road: travellers, and the lords whose land it crosses
    function tollPick(pts) { if (!R26()) return null; pts = pts || [G.pos]; const f = pf$(), sea = Math.floor(G.T / 90), seen = G.tolls = G.tolls || {};
      const k = (W.keeps || []).find(k => k.state === 'standing' && isFinite(k.x) && pts.some(q => du(q, k) <= 6) && seen[k.id] !== sea && k.holder !== FN && k.holder !== f.liege && W.factions[k.holder] && !W.factions[k.holder].gone && keepLord(k)); if (!k) return null; seen[k.id] = sea;
      const L = A.peek(k.holder, FN); if ((L.griev || 0) < 3 && (L.trust || 0) >= 5) { feed(`Riders of ${k.house ? `the ${k.house}` : k.holder} came down from ${k.name}, knew the company's banner and waved it on.`, 'company'); return null; } return k; }
    function tollMeet(k) { const lp = keepLord(k), hf = W.factions[k.holder], L = A.peek(k.holder, FN), who = k.house ? `the ${k.house}` : k.holder;
      if ((L.griev || 0) >= 3) { feed(`Riders of ${who} came down from ${k.name} to run the company off the land of ${k.holder}.`, 'bad'); return startBattle({ kind: 'trouble', title: `Riders of ${k.name}`, enemy: 'men', E: 5 + Math.min(8, A.strength(hf) * .02), road: true, pay: 0, own: true, foeFac: k.holder }, `the riders of ${who}`, 'ambush'); }
      const toll = Math.round((4 + 2 * G.men.length) * (notoPeek(FN).fear >= 40 ? 1.5 : 1));
      scene({ kind: 'toll', keep: k.id, toll, title: `The road under ${k.name}`, text: `Riders of ${who} block the road where it passes under ${k.name}. This is the land of ${k.holder}, and ${lp ? fullN(lp) : 'its lord'} takes a toll from armed men crossing it.`, say: notoPeek(FN).fear >= 40 ? `We know your banner. ${money(toll)}, and you keep to the road until you are off our land.` : `How many swords, and where are you bound? It is ${money(toll)} for a company your size.`,
        opts: [opt('pay', `Pay the toll (${money(toll)})`, 'and ride on', { cost: toll }), opt('talk', 'Talk your way through (Speech check)', 'free if it works; dearer if not'), opt('refuse', 'Refuse and ride on', `${k.holder} will hold it against you`)] }); }
    function refugeeScene(pn, why, gone) { const pl = W.places[pn], to = gone ? (live().filter(q => isFinite(q.x)).sort((a, b) => du(a, pl) - du(b, pl))[0] || {}).name : pn; const n = 10 + 2 * G.men.length;
      const opts = [opt('rfeed', `Buy them food (${money(n)})`, `${to} will hear of it`, { cost: n, pn: to })]; if (G.men.length < 30) opts.push(opt('rtake', 'Take on the able-bodied', 'a couple of raw recruits, for nothing', { pn: to, pe: pl.people }));
      opts.push(opt('on', 'Send them on their way', '', { t: 'You point them down the road. Nobody looks back.' }));
      scene({ kind: 'way', title: 'People on the road', text: `A long file of people with handcarts and bundles, from ${pn}. ${cap1(why)}, and they are going ${gone ? `to ${to || 'wherever will take them'}` : 'to kin in the villages until it is safe'}. The children look hungry.`, opts }); }
    function roadPick() { if (!R26() || G.T - (G.rdT ?? -99) < 5 || r() > .07) return null; const pos = G.pos, c = [];
      for (const v of (W.villages || []).filter(v => v.burned && v.burned >= W.year - 1 && W.places[v.town] && isFinite(W.places[v.town].x) && du(W.places[v.town], pos) < 40)) c.push(() => refugeeScene(v.town, `${v.name} was burned`));
      for (const p of Object.values(W.places).filter(p => isFinite(p.x) && du(p, pos) < 40)) { if (p.swallowed && (p.swallowedY || 0) >= W.year - 2) c.push(() => refugeeScene(p.name, `${p.name} is gone`, true)); else if (!p.swallowed && W.factions[p.holder] && tcPeek(p.name).wealth < 40) c.push(() => refugeeScene(p.name, `${p.name} has been stripped bare`)); }
      const t = nearestTown(pos); const tf = t && W.factions[t.holder]; if (t && tf && t.holder !== FN && du(t, pos) < 30 && (A.peek(t.holder, FN).griev || 0) < 3) { const dest = tf.places.filter(q => q !== t.name && W.places[q] && isFinite(W.places[q].x)).sort((a, b) => du(W.places[a], t) - du(W.places[b], t))[0];
        if (dest) c.push(() => { const m = moodOf(dest); hear(dest); const pay = 15 + G.men.length; scene({ kind: 'way', title: 'A grain train', text: `Ox-carts of ${t.holder} roll past, bound from ${t.name} to ${dest}. The drovers say ${dest} is ${m ? m.line.split(':')[0] : 'quiet'}${m && m.k === 'hungry' ? ', and every sack on these carts is spoken for' : ''}.`, say: `The road ahead is not safe. Ride with us a stretch and we will pay you.`, opts: [opt('guard', `Ride with them a stretch (+${money(pay)})`, `${t.holder} will think better of you`, { gain: pay, fac: t.holder }), opt('on', 'Let them pass', '', { t: 'The carts creak on out of sight.' })] }); }); }
      const fe = (W.festivals || []).find(f => W.places[f.place] && !W.places[f.place].swallowed && isFinite(W.places[f.place].x) && du(W.places[f.place], pos) < 60 && [W.season, W.season % 4 + 1].includes(festSeason(f)));
      if (fe) c.push(() => { hear(fe.place); scene({ kind: 'way', title: 'Pilgrims', text: `A band of pilgrims in clean clothes and dusty boots, walking to ${fe.place} for ${fe.fest}. They sing as they go, and they stop singing when they see your swords.`, opts: [opt('alms', 'Give them alms (5 bits)', `the men like it; ${fe.place} will hear`, { cost: 5, pn: fe.place }), opt('on', 'Nod and pass', '', { t: 'They start singing again once you are past.' })] }); });
      const nf = W.facts.slice(-200).filter(f => f.vis === 'public' && f.y >= W.year - 1 && f.place && W.places[f.place] && isFinite(W.places[f.place].x) && du(W.places[f.place], pos) < 40 && R && R(f)).slice(-6);
      if (nf.length) c.push(() => { const f = nf[Math.floor(r() * nf.length)]; hear(f.place); const ours = [f.actor, f.target].some(id => id === FN || (P(id) && P(id).faction === FN));
        if (ours) { const N = notoPeek(FN); return scene({ kind: 'way', title: 'A rider with news', text: `A rider going the other way stops to water his horse and trade news. He has no idea who he is talking to.`, say: `Have you heard? ${cap1(R(f))} ${N.fear >= 40 ? 'Hard men, they say. I would not want them on my road.' : N.adm >= 30 ? 'Good men, by all accounts. We could use more like them.' : 'Sell-swords, but they did the job, by all accounts.'}`, opts: [opt('tell', 'Tell him who he is talking to', 'and watch his face'), opt('on', 'Let him tell it', '', { t: 'You let him tell it, and he gets half of it wrong. Two of the men can barely keep their faces straight.' })] }); }
        scene({ kind: 'way', title: 'A rider with news', text: `A rider going the other way stops to water his horse and trade news. ${cap1(R(f))}`, opts: [opt('on', 'Thank him and ride on', '', { t: 'He touches his hat and rides off.' })] }); });
      if (!c.length) return null; return c[Math.floor(r() * c.length)]; }
    // ---- talking to people in town
    function chatOk(pn) { if (!R26() || !pn || G.state !== 'camp' || G.at !== pn) return false; const c = (G.chats || {})[pn]; return !c || G.T - c.T >= 30 || c.n < 3; }
    const whyShort = w => String(w || '').replace(/^\d+:\s*/, '').replace(/\s*\(\d+ of \d+\)\s*$/, '');
    function chatFavour(q, pn) { const av = (q.goals || []).find(g => g.type === 'avenge' && P(g.target) && !P(g.target).died && W.places[P(g.target).place] && !W.places[P(g.target).place].swallowed && isFinite(W.places[P(g.target).place].x));
      if (av) return { k: 'avenge', foe: av.target, why: whyShort((av.why || [])[0]) };
      if ((q.goals || []).some(g => g.type === 'wealth')) return { k: 'lend', amt: 60 };
      const to = live().filter(t => t.name !== pn && isFinite(t.x) && estDays(G.pos, t) <= reach() + 2).sort((a, b) => h01(q.id + a.name, 'cf') - h01(q.id + b.name, 'cf'))[0]; return to && (G.errands || []).length < 3 ? { k: 'word', to: to.name } : null; }
    function mindOf(q, pn) { const m = moodOf(pn), F = folkPeek(q.id), v = q.vals || {}, L = [], N = notoPeek(FN), lr = lrepOf(pn), fv = chatFavour(q, pn);
      if (fv && fv.k === 'avenge') L.push(`I have not forgotten ${fv.why || 'what was done to us'}. ${fullN(P(fv.foe))} will answer for it, one day.`);
      else if (fv && fv.k === 'lend') L.push('Money is short. I have plans, and they need coin I do not have.');
      else if ((q.goals || []).some(g => g.type === 'marry' || g.type === 'love')) L.push('My family will not stop asking when I am going to marry.');
      else if (m && m.k === 'hungry') L.push(`Bread costs twice what it did. ${W.dear ? 'It is the same everywhere, they say.' : 'My neighbours are eating their seed corn.'}`);
      else if (m && (m.k === 'uneasy' || m.k === 'cowed')) L.push(m.k === 'cowed' ? 'We do as we are told now. You can see why.' : 'Nobody goes out after dark since the trouble. We need more spears on the walls.');
      else if (m && m.k === 'festive') L.push(`Have you come for ${m.fest}? It is the best time of the year here.`);
      else { const foe = Object.values(W.factions).filter(x => !x.gone && x.name !== q.faction && x.name !== FN && (A.peek(q.faction, x.name).griev || 0) >= 2).sort((a, b) => (A.peek(q.faction, b.name).griev || 0) - (A.peek(q.faction, a.name).griev || 0))[0];
        if (foe) L.push(`${cap1(foe.name)} have done us harm, and nobody makes them pay.`); else if ((v.piety || 1) > 1.15 && (q.faiths || [])[0]) L.push(`I keep to ${q.faiths[0].faith}. In times like these it is what holds.`); else L.push(W.weather > .6 ? 'A good year for the fields, for once.' : 'The weather has been against us all year.'); }
      if (F.w >= 3) L.push('You did right by me before. I have not forgotten.'); else if (F.w <= -3) L.push('I know what you are. Say what you want and go.');
      else if (lr >= 3) L.push('People here say your company does right by them.'); else if (lr <= -3) L.push('People here have not forgotten what your company did.');
      else if (N.fear >= 40 && (v.mercy || 1) > 1.05) L.push('They say your company burns towns. Is that true?'); else if (N.adm >= 30) L.push('They say you stand up for small folk.'); else if ((v.outsiders || 1) < .8) L.push('We do not see many sell-swords here, and we do not want to.');
      return { say: L.join(' '), fv }; }
    function chatStart() { const pn = G.at; if (!chatOk(pn)) return; const C = G.chats = G.chats || {}; if (!C[pn] || G.T - C[pn].T >= 30) C[pn] = { T: G.T, n: 0, ids: [] }; const c = C[pn];
      const ps = A.alive().filter(q => q.place === pn && q.faction !== FN && A.age(q) >= 16 && !q.captive); if (!ps.length) { feed('Nobody in the taverns wants to talk today.'); return; }
      const fresh = ps.filter(q => !c.ids.includes(q.id)), pool = fresh.length ? fresh : ps; const q = pool[Math.floor(r() * pool.length)]; c.n++; c.ids.push(q.id); const F = folkOf(q.id); F.T = G.T;
      const md = mindOf(q, pn), fv = md.fv; const opts = [], F2 = q.sex === 'F', hm = F2 ? 'her' : 'him', he = F2 ? 'she' : 'he';
      if (fv && (!F.ask || G.T - (F.askT || 0) > 120) && F.w > -3) opts.push(opt('ask', `Ask what you can do for ${hm}`, fv.k === 'avenge' ? `${he} wants ${fullN(P(fv.foe))} taught a lesson` : fv.k === 'lend' ? `a loan of ${money(fv.amt)}; ${he} says ${he} will pay it back` : `carry a letter to ${fv.to}`, { fv }));
      opts.push(opt('drink', `Stand ${hm} a drink (2 bits)`, `${he} may tell you something`, { cost: 2 })); opts.push(opt('leave', `Leave ${hm} to it`, ''));
      scene({ kind: 'chat', who: q.id, title: `Talking in ${pn}`, text: `In a tavern in ${pn} you fall into talk with ${fullN(q)}.`, say: md.say, speaker: spk(q), opts }); }
    function r26Act(S, k, end) { const o = (S.opts || []).find(x => x.k === k); if (!o) return; const f = pf$();
      if (S.kind === 'toll') { const kp = keepById(S.keep); if (!kp) return end('The riders have gone.');
        if (k === 'pay') { A.L(kp.holder, FN).trust += .1; return end('You pay. The riders count it twice and wave the company on.'); }
        if (k === 'talk') { if (beatChk('speech', 2.5)) return end('A few words about whose road this really is, and who you are riding for, and they let you through for nothing.', 'good'); const t2 = S.toll * 2; if (f.coin >= t2) { f.coin -= t2; return end(`They do not like your tone. It costs ${money(t2)} now.`, 'bad'); } A.L(kp.holder, FN).griev += 1; return end(`They do not like your tone, and you cannot pay what they ask now. You ride on anyway, and ${kp.holder} will hear of it.`, 'bad'); }
        if (k === 'refuse') { A.L(kp.holder, FN).griev += 1; return end(`You ride through them. Nobody draws, but they watch you go, and ${kp.holder} will hear of it.`, 'bad'); } return; }
      if (S.kind === 'way') {
        if (k === 'rfeed') { lrepAdd(o.pn, 2); notoAdd(FN, 0, 1); G.morale = clamp(G.morale + 2, 0, 100); return end(`You buy what the nearest farm will sell and hand it out. Someone asks the company's name, and repeats it to the others.`, 'good'); }
        if (k === 'rtake') { const got = []; for (let i = 0; i < 2; i++) { const m = newMan(A.PEOPLES[o.pe] ? o.pe : pick(Object.keys(A.PEOPLES)), 1); m.joined = W.year; G.men.push(m); got.push(m.name); } lrepAdd(o.pn, 1); syncSim(); return end(`${andList(got)} step out of the line. They have nothing but the clothes they stand in, and they say they will fight for food.`, 'good'); }
        if (k === 'guard') { f.coin += o.gain; A.L(o.fac, FN).trust += .3; warmFaction(o.fac, .5); return end(`You ride beside the carts for a day. Nothing comes at them, and the drovers pay up (${money(o.gain)}).`, 'good'); }
        if (k === 'tell') { const N = notoPeek(FN); G.morale = clamp(G.morale + 2, 0, 100); return end(N.fear >= 40 ? 'He goes white, mumbles something about urgent business, and is gone at a gallop. The men laugh about it for the rest of the day.' : N.adm >= 30 ? 'He stares, then grins and insists on shaking every hand he can reach. He will be telling this one for years.' : 'He looks you up and down and decides you are joking. Then he looks at the swords and is not so sure. He wishes you luck and rides on.', 'good'); }
        if (k === 'alms') { lrepAdd(o.pn, 1); G.morale = clamp(G.morale + 2, 0, 100); return end('They bless the company, loudly. The men pretend not to like it.', 'good'); } return; }
      if (S.kind === 'chat') { const q = P(S.who); if (!q) return end('Nobody is there now.'); const F = folkOf(q.id);
        if (k === 'drink') { F.w = Math.min(6, F.w + 1); const kn = Object.keys(q.knows || {}).map(id => W.facts.find(x => String(x.id) === String(id))).filter(x => x && R && R(x)); const fx = kn.length ? kn[kn.length - 1] : W.facts.slice(-120).filter(x => x.vis === 'public' && x.place && x.place !== G.at && R && R(x)).pop();
          if (!fx) return end('You talk about nothing much. It is a pleasant hour.'); if (fx.place) hear(fx.place); note('p', q.id, `Told you over a drink: ${R(fx)}`); return end(`${kn.length ? `Lowering ${q.sex === 'F' ? 'her' : 'his'} voice` : 'Over the drink'}, ${fullN(q)} tells you: "${cap1(R(fx))}"`, kn.length ? 'good' : ''); }
        if (k === 'ask') { const fv = o.fv; F.ask = fv.k; F.askT = G.T;
          if (fv.k === 'lend') { if (f.coin < fv.amt) { F.ask = null; return end('You do not have the coin to spare.'); } f.coin -= fv.amt; F.loan = { amt: fv.amt, T: G.T }; F.w = Math.min(6, F.w + 2); F.ask = null; return end(`You count out ${money(fv.amt)}. ${fullN(q)} swears to pay it back before the year is out.`, 'good'); }
          if (fv.k === 'word') { const t = W.places[fv.to]; (G.errands = G.errands || []).push({ what: `a letter from ${fullN(q)}`, to: fv.to, pay: Math.round(8 + estDays(G.pos, t) * 4), until: G.T + 60, folk: q.id }); feed(`You carry a letter from ${fullN(q)} to ${fv.to}. It will be paid for when it gets there.`, 'company'); return end(`${fullN(q)} presses a sealed letter on you. "For ${fv.to}. They will pay the carrier."`, 'good'); }
          if (fv.k === 'avenge') { const foe = P(fv.foe), tp = W.places[foe.place], days = estDays(G.pos, tp), E = 4 + h01(q.id + fv.foe, 'av') * 4;
            const j = { id: 'fj' + q.id + '_' + G.T, kind: 'trouble', enemy: 'men', E, place: foe.place, x: tp.x, y: tp.y, days, giver: q.id, employer: q.faction, folkJob: q.id, folkFoe: fv.foe, title: `Teach ${fullN(foe)} a lesson`, desc: `${fullN(q)} wants ${fullN(foe)} made to answer for ${fv.why || 'an old wrong'}. ${fullN(foe)} keeps hard men about the place in ${foe.place}. Beat them, and make sure ${fullN(foe)} knows who sent you.` };
            j.pay = Math.round(Math.min(260, 40 + (q.coin || 0) * .08)); j.risk = risk(j.E); G.scene = null; G.state = 'camp'; return openBrief(j); } }
        return; } }
    function world26() { if (!R26()) return; const L = G.lrep || {}; for (const [pn, n] of Object.entries(L)) L[pn] = Math.abs(n) < .3 ? 0 : Math.round(n * .92 * 10) / 10;
      for (const h of (G.helped || []).filter(h => !h.f26)) { h.f26 = 1; folkW(h.gid, h.good ? 2 : -2); }
      const Fo = G.folk || {}; const liveF = Object.entries(Fo).map(([id, F]) => ({ id, F, q: P(id) })).filter(o => o.q && !o.q.died);
      for (const o of liveF.filter(o => o.F.loan && G.T - o.F.loan.T >= 120)) { const back = Math.round(o.F.loan.amt * 1.3); if ((o.q.vals || {}).honour >= .9 || r() < .5) { pf$().coin += back; book(back, 'Loans repaid'); feed(`${fullN(o.q)} sent back the ${money(o.F.loan.amt)} you lent, with something on top: ${money(back)} in all.`, 'good'); o.F.w = Math.min(6, o.F.w + 1); } else { feed(`${fullN(o.q)} never paid back the ${money(o.F.loan.amt)} you lent. You will not see it now.`, 'bad'); } o.F.loan = null; }
      for (const [id, F] of Object.entries(Fo).filter(([id, F]) => F.loan && (!P(id) || P(id).died))) { const q = P(id); feed(`${q ? fullN(q) : 'Someone you lent to'} died owing you ${money(F.loan.amt)}. You will not see it now.`, 'bad'); F.loan = null; }
      const fr = liveF.filter(o => o.F.w >= 3 && G.T - (o.F.lt ?? -999) >= 120 && W.places[o.q.place]);
      if (fr.length && r() < .35) { const o = fr[Math.floor(r() * fr.length)], pn = o.q.place, m = moodOf(pn); o.F.lt = G.T;
        const w = (G.parties || []).find(x => !x.done && (pf$().places.includes(x.town) || x.town === pn));
        if (w) feed(`${fullN(o.q)} sends word from ${pn}: riders of ${w.fac} are gathering, and they mean to fall on ${w.town}.`, 'news');
        else if (m && ['hungry', 'uneasy', 'cowed'].includes(m.k) && pn !== G.at) { const c = amendsCost(pn); letter({ kind: 'r26', title: `A letter from ${fullN(o.q)}`, text: `${fullN(o.q)} writes from ${pn}, which is ${m.line.split(':')[0]}. "${m.k === 'hungry' ? 'We are short of bread, and the lord does nothing. Anything you can send will be shared out.' : 'Things are bad here. If you can spare something for the watch, it would be remembered.'}"`, choices: [{ label: `Send ${money(c)}`, r26: 'plea', pn, cost: c, folk: o.id }, { label: 'Send your regrets', no: true, folk: o.id }] }); }
        else { const g = Math.round(Math.min(80, 10 + (o.q.coin || 0) * .03)); pf$().coin += g; book(g, 'Gifts'); feed(`${fullN(o.q)} sent ${money(g)} from ${pn}, with a note: "For what you did. I do not forget my friends."`, 'good'); } }
      for (const o of liveF.filter(o => o.F.w <= -3 && W.places[o.q.place] && !W.places[o.q.place].swallowed)) if (r() < .4) { lrepAdd(o.q.place, -1); if (nearMe(o.q.place)) feed(`${fullN(o.q)} has been talking against the company in ${o.q.place}.`, 'news'); } }
    function r26Resolve(ev, ch) { if (ch.no) { if (ch.folk) folkW(ch.folk, -1); return; } const f = pf$();
      if (ch.cost) { if (f.coin < ch.cost) { feed('You could not spare the coin.', 'bad'); if (ch.folk) folkW(ch.folk, -1); return; } f.coin -= ch.cost; }
      if (ch.r26 === 'bread') { lrepAdd(ch.pn, 3); fame(2); notoAdd(FN, 0, 2); feed(`The company bought bread for the hungry in ${ch.pn}. People there will remember it.`, 'good'); }
      else if (ch.r26 === 'sellbread') { f.coin += ch.gain; lrepAdd(ch.pn, -2); feed(`You bought grain in the villages and sold it in ${ch.pn} at hungry-time prices (${money(ch.gain)}). It filled the chest and emptied some goodwill.`, 'company'); }
      else if (ch.r26 === 'plea') { lrepAdd(ch.pn, 2); folkW(ch.folk, 1); feed(`You sent ${money(ch.cost)} to ${ch.pn}. It will be shared out, and remembered.`, 'good'); } }
    function amends(pn) { const c = amendsCost(pn); if (pf$().coin < c) return; pf$().coin -= c; lrepAdd(pn, 4); feed(`You sent ${money(c)} to the people of ${pn} to make amends. ${localShut(pn) ? 'They take it, but the gates stay shut for now.' : `They open the gates of ${pn} to you again.`}`, localShut(pn) ? 'company' : 'good'); if (!localShut(pn) && !shutTo(pn)) { G.at = pn; G.shut = null; } }
    function folkView() { if (!R26()) return null; return Object.entries(G.folk || {}).filter(([, F]) => Math.abs(F.w) >= 2).map(([id, F]) => { const q = P(id); return q && !q.died ? { name: fullN(q), place: q.place, w: F.w, word: F.w >= 4 ? 'a friend' : F.w >= 2 ? 'well disposed' : F.w <= -4 ? 'an enemy' : 'cold towards you', loan: F.loan ? F.loan.amt : 0 } : null; }).filter(Boolean).sort((a, b) => b.w - a.w).slice(0, 14); }
    // ==== ONE WORLD (rules 22, Dec 2026) ====
    // Laz: the company is one actor among others. What happens to it should come from what the world already does,
    // and the same rules hold for houses, villains and heroes: towns wear down and change hands whoever raids them;
    // every actor earns a name (feared, admired); a feared actor draws a coalition, where even old enemies truce;
    // villains left alone grow, heroes rise against them, and villains send men after a company that is admired.
    // A liege states its terms when you swear, and answers a vassal who breaks them: warning, demand, a town taken back, expulsion.
    const OW = () => RV >= 22 && !LEGACY; const OWS = k => { const S = G.owStats = G.owStats || {}; S[k] = (S[k] || 0) + 1; };
    function noto(k) { const N = G.noto = G.noto || {}; return N[k] = N[k] || { fear: 0, adm: 0 }; }
    const notoPeek = k => (G.noto || {})[k] || { fear: 0, adm: 0 };
    function notoAdd(k, fear, adm) { if (!OW() || !k) return; const n = noto(k); n.fear = Math.max(0, n.fear + (fear || 0)); n.adm = Math.max(0, n.adm + (adm || 0));
      if (k === FN) { const lg = pf$().liege; if (lg && W.factions[lg]) { const m = noto(lg); m.fear += (fear || 0) * .3; m.adm += Math.max(0, adm || 0) * .3; } } }
    const notoName = k => k === FN ? cname : k.startsWith('v:') ? (P(k.slice(2)) ? fullN(P(k.slice(2))) : 'an outlaw') : k;
    const fearWord = f => f >= 70 ? 'a terror' : f >= 40 ? 'feared' : f >= 15 ? 'talked about' : 'little known';
    const admWord = f => f >= 70 ? 'a byword for good' : f >= 40 ? 'admired' : f >= 15 ? 'well spoken of' : 'not known for good deeds';
    const nearMe = pn => W.places[pn] && isFinite(W.places[pn].x) && estDays(G.pos, W.places[pn]) <= reach() + 3;
    // what a deed of the company does to its name, and to its liege's patience
    function owDeed(c, res) { if (!OW() || !(res === 'win' || res === 'yield' || res === 'partial')) return;
      if (c.kind === 'menace' || c.kind === 'bounty') { notoAdd(FN, 0, 8); if (c.menace) (G.mHit = G.mHit || {})[c.menace] = G.T; }
      if (c.kind === 'rescue') notoAdd(FN, 0, 3); if (c.kind === 'beast' && (c.min || 0) >= 20) notoAdd(FN, 0, 3);
      if (c.kind === 'raid') { notoAdd(FN, 4, 0); breach(c.target, `raided ${c.place}, a town of ${c.target}`); if (R25()) burnVillage(c.place, cname); }
      if (c.kind === 'take') { notoAdd(FN, 5, 0); breach(c.target, `took ${c.place} from ${c.target}`); }
      if (c.kind === 'war') notoAdd(FN, 1, 0); }
    // a liege's terms, set when the land is granted, from the character of its ruler
    function liegeTerms(lg) { const ld = P(lg.leader); const v = (ld && ld.vals) || {}; const friends = Object.values(W.factions).filter(x => !x.gone && x.name !== lg.name && x.name !== FN && x.places.length && (A.peek(lg.name, x.name).trust || 0) >= 1).sort((a, b) => (A.peek(lg.name, b.name).trust || 0) - (A.peek(lg.name, a.name).trust || 0)).slice(0, 3).map(x => x.name);
      return { liege: lg.name, friends, noSack: (v.mercy ?? 1) >= .95, word: (v.honour ?? 1) >= 1, ruler: ld ? fullN(ld) : null, ruthless: (v.mercy ?? 1) < .85 }; }
    function termsText(t) { const L = []; if (t.friends.length) L.push(`do not raise a hand against our friends: ${andList(t.friends)}`); L.push(t.noSack ? 'no sacking and no burning of towns, ever' : 'what you do to our enemies\' towns is your own affair'); if (t.word) L.push('keep your word to whoever hires you'); return L; }
    function breach(target, what) { if (!OW()) return; const f = pf$(); const t = G.terms; if (!f.liege || !t || t.liege !== f.liege) return; let why = null;
      if (target && t.friends.includes(target)) why = `You ${what}, and ${target} are friends of ${f.liege}.`; if (R25() && target === f.liege && /war party/.test(what)) why = `You ${what}, ${f.liege}.`;
      if (/sacked|burned/.test(what) && t.noSack) why = `You ${what}. ${cap1(f.liege)} swore you to no sacking and no burning.`;
      if (/kept/.test(what) && t.word) why = `You ${what}. ${cap1(f.liege)} swore you to keep your word.`;
      if (why) { (G.breaches = G.breaches || []).push({ T: G.T, why }); feed(`${why} Your liege will hear of it.`, 'bad'); } }
    // the liege answers broken terms, a step at a time; a clean year eases it back
    function liegeLadder() { const f = pf$(); if (!f.liege || !G.terms) return; const lg = W.factions[f.liege]; if (!lg || lg.gone) return; const fresh = (G.breaches || []).filter(b => b.T > (G.ladderT || -1)); G.ladderT = G.T;
      if (!fresh.length) { if (G.T - (G.lastBreachT || -999) > 360 && (G.lstep || 0) > 0) { G.lstep--; feed(`${cap1(f.liege)} seem to have let the matter of your broken terms rest.`, 'company'); } return; } G.lastBreachT = G.T; G.lstep = (G.lstep || 0) + 1; const st = G.lstep;
      if (st === 1) letter({ kind: 'liegeWarn', title: `A warning from ${f.liege}`, text: `${G.terms.ruler || cap1(f.liege)} writes: "${fresh[0].why} You swore to our terms when we gave you land. This is the only warning you will have."`, choices: [{ label: 'Promise it will not happen again' }] });
      else if (st === 2) { const fine = Math.round(500 + A.strength(lg) * 3); const sg = OW2() ? scapegoat() : null; letter({ kind: 'liegeDemand', title: `${cap1(f.liege)} demand amends`, text: `${G.terms.ruler || cap1(f.liege)} writes: "You were warned. Pay ${money(fine)} to the people you wronged, through us${sg ? `, or send us ${sg.name}, who led your men that day, to answer for it` : ''}. Otherwise we will take back what we gave."`, choices: [{ label: `Pay ${money(fine)}`, owPay: fine }, ...(sg ? [{ label: `Hand over ${sg.name} (the men will not forget it)`, owMan: sg.id }] : []), { label: 'Refuse', owRefuse: 1 }] }); }
      else if (st === 3) liegeTakeBack(lg);
      else liegeExpel(lg); }
    function liegeTakeBack(lg) { const f = pf$(); if (!f.places.length) return; const pn = [...f.places].sort((a, b) => W.places[a].size - W.places[b].size)[0]; if (f.places.length === 1) return liegeExpel(lg);
      A.giveLand(f, lg, pn, 'taken back'); A.L(lg.name, FN).griev += 2; feed(`${cap1(lg.name)} took ${pn} back from you, for breaking the terms you swore to. "Break them again and you will lose the rest."`, 'bad'); deed(`${cap1(lg.name)} took ${pn} back from ${cname} for breaking their sworn terms.`, 4); }
    function liegeExpel(lg) { const f = pf$(); f.liege = null; G.terms = null; G.lstep = 0; A.L(lg.name, FN).griev += 8; A.L(lg.name, FN).trust -= 3; notoAdd(lg.name, 0, 0);
      feed(`${cap1(lg.name)} have cast the company out. You no longer hold your land in their name, and they mean to take it back by force.`, 'bad'); deed(`${cap1(lg.name)} cast ${cname} out for breaking their sworn terms.`, 6); }
    // a house's raid on a town (rules 22), shared by the season loop and, from rules 25, by war parties when they arrive
    function houseRaid(a, b, tn) {
        OWS('houseRaid'); const t = tcHit(tn, 25, 25); notoAdd(a.name, 3, 0); A.L(b.name, a.name).griev += 1; if (b.name === FN) feed(`Riders of ${a.name} raided ${tn}, your town. It is left with ${tcWord(t)}.`, 'bad'); else if (nearMe(tn)) feed(`${cap1(a.name)} raided ${tn}, a town of ${b.name}. It is left with ${tcWord(t)}.`, 'news');
        if (t.guard <= 40 && A.strength(a) > A.strength(b) * 1.1 && r() < .35) { OWS('houseTake'); A.giveLand(b, a, tn, 'taken'); t.guard = 35; t.holder = a.name; notoAdd(a.name, 4, 0); const ld = P(a.leader); const ruthless = ld && ld.vals && ld.vals.mercy < .85;
          if (ruthless && noto(a.name).fear >= 50 && r() < .08) { OWS('houseBurn'); townFlee(tn, .7); townRaze(tn, a.name, a.name); notoAdd(a.name, 22, 0); for (const fn of Object.keys(W.factions)) if (fn !== a.name) A.L(fn, a.name).griev += .5; feed(`${cap1(a.name)} took ${tn} from ${b.name} and burned it to the ground. Its people scatter to the towns nearby.`, 'bad'); A.fact({ verb: 'companyDeed', text: `${cap1(a.name)} burned ${tn} to the ground in ${W.year}.`, fac: a.name, place: tn, size: 7 }); }
          else if (ruthless && r() < .35) { OWS('houseSack'); const n = townFlee(tn, .4); const loot = Math.round(t.wealth / 100 * Math.min(W.places[tn].size + n, 12000) * .3); a.coin += loot; t.wealth = 0; t.guard = 10; notoAdd(a.name, 10, 0); feed(`${cap1(a.name)} took ${tn} from ${b.name} and sacked it. Its people flee to the towns nearby.`, b.name === FN ? 'bad' : 'news'); }
          else feed(`${cap1(a.name)} took ${tn} from ${b.name}.`, b.name === FN ? 'bad' : 'news'); }
      if (R25()) burnVillage(tn, a.name); }
    // every season: the world's own actors act under the same rules
    function worldSeason() { if (!OW()) return; const f = pf$(); const fresh = W.facts.slice(G.owFact ?? G.lastFact); G.owFact = W.facts.length;
      for (const n of Object.values(G.noto || {})) { n.fear *= .85; n.adm *= .88; }
      // what the sim's villains did this season wears towns and their names
      for (const x of fresh) { const pn = x.place; if (!pn || !W.places[pn] || !W.places[pn].holder) continue;
        if ((x.verb === 'menaceRaid' || x.verb === 'banditRaid' || x.verb === 'cattleRaid') && x.ok !== false) { tcHit(pn, 12, 18); if (x.actor) notoAdd('v:' + x.actor, 4, 0); }
        if ((x.verb === 'menaceCruelty' || x.verb === 'menaceKidnap') && x.actor) notoAdd('v:' + x.actor, 3, 0); }
      const facs = Object.values(W.factions).filter(x => !x.gone && x.places.length);
      const C = G.coals = G.coals || []; const allied = (a, b) => C.some(c => c.live && c.members.includes(a) && c.members.includes(b));
      // houses that hate each other raid each other's towns, and take or burn the weak ones, by the same rules as the company
      for (const a of facs) { if (a.name === FN || !a.places.some(q => W.places[q] && isFinite(W.places[q].x))) continue;
        const foes = facs.filter(b => b !== a && (A.peek(a.name, b.name).griev || 0) >= 4 && !allied(a.name, b.name) && b.places.some(q => W.places[q] && isFinite(W.places[q].x)));
        for (const c of C.filter(c => c.live && c.members.includes(a.name) && W.factions[c.target] && W.factions[c.target].places.length)) if (!foes.includes(W.factions[c.target])) foes.push(W.factions[c.target]);
        if (!foes.length || r() > .35) continue; const b = pick(foes); if (A.strength(a) < A.strength(b) * .6) continue;
        const mine = a.places.filter(q => W.places[q] && isFinite(W.places[q].x)).map(q => W.places[q]); const tn = b.places.filter(q => W.places[q] && isFinite(W.places[q].x)).sort((p, q) => Math.min(...mine.map(m => du(m, W.places[p]))) - Math.min(...mine.map(m => du(m, W.places[q]))))[0]; if (!tn) continue;
        if (R25()) { partySend(a, b, tn); continue; } houseRaid(a, b, tn); }
      // villains left alone grow; heroes rise against the feared ones
      const H = G.heroes = G.heroes || {};
      for (const m of (W.menaces || []).filter(m => !m.end)) { const p = P(m.id); if (!p || p.died || p.captive) continue; const k = 'v:' + m.id;
        notoAdd(k, (m.tier || 1) * 1.5, 0); if (G.T - ((G.mHit || {})[m.id] ?? -999) > 360 && r() < .5) { p.retainers = Math.min(15 * (m.tier || 1), (p.retainers || 0) + 1 + Math.floor(r() * 3)); notoAdd(k, 2, 0); OWS('grew');
          if (p.retainers >= 12 * (m.tier || 1) && (m.tier || 1) < 3 && r() < .3) { m.tier = (m.tier || 1) + 1; if (m.home && nearMe(m.home)) feed(`Nobody has stood up to ${fullN(p)}, and ${pro(p).he} has grown: ${p.retainers} men follow ${pro(p).him} now.`, 'news'); } }
        const n = notoPeek(k);
        if (!H[m.id] && n.fear >= 22 && r() < .4) { const home = W.places[m.home]; const fac = home && W.factions[home.holder]; const cands = fac && fac.name !== FN ? A.alive().filter(q => q.faction === fac.name && q.id !== fac.leader && !q.legend && !q.captive && A.age(q) >= 18 && A.age(q) <= 45) : [];
          if (cands.length) { const h = cands.sort((x, y) => (y.charisma || 0) - (x.charisma || 0))[0]; OWS('heroRose'); h.legend = 'hero'; H[m.id] = h.id; feed(`${fullN(h)} of ${fac.name} has sworn to put an end to ${fullN(p)}.`, 'news'); } }
        else if (H[m.id] && r() < .3) { const h = P(H[m.id]); if (!h || h.died) { delete H[m.id]; continue; }
          if (r() < .5 + Math.min(.25, notoPeek('h:' + h.id).adm / 100) - (m.tier || 1) * .08) { OWS('heroWon'); A.kill(p, h.id); m.end = 'slain'; m.endY = W.year; m.by = h.id; delete H[m.id]; notoAdd('h:' + h.id, 0, 15); feed(`${fullN(h)} has killed ${fullN(p)}. The farms around ${m.home} can breathe again.`, 'good'); }
          else { OWS('heroLost'); A.kill(h, p.id); delete H[m.id]; notoAdd(k, 6, 0); feed(`${fullN(h)} went after ${fullN(p)} and did not come back. ${cap1(pro(p).he)} is more feared than ever.`, 'news'); } } }
      // a feared actor draws a coalition; even old enemies set their quarrels aside
      for (const [k, n] of Object.entries(G.noto || {})) { if (n.fear < 70 || C.some(c => c.live && c.target === k)) continue; if (k.startsWith('h:')) continue;
        let mem; if (k.startsWith('v:')) { const m = (W.menaces || []).find(m => 'v:' + m.id === k && !m.end); const home = m && W.places[m.home]; if (!home || !isFinite(home.x)) continue; mem = facs.filter(x => x.name !== FN && x.places.some(q => W.places[q] && isFinite(W.places[q].x) && du(W.places[q], home) < (OW2() ? 45 : 25))); }
        else mem = facs.filter(x => x.name !== FN && x.name !== k && !(k === FN && x.name === pf$().liege) && (A.peek(x.name, k).griev || 0) >= 3);
        mem = mem.sort((a, b) => A.strength(b) - A.strength(a)).slice(0, 4).map(x => x.name); if (mem.length < 2) continue;
        const quarrels = []; for (let i = 0; i < mem.length; i++) for (let j = i + 1; j < mem.length; j++) if ((A.peek(mem[i], mem[j]).griev || 0) >= 4 || (A.peek(mem[j], mem[i]).griev || 0) >= 4) quarrels.push([mem[i], mem[j]]);
        OWS('league'); C.push({ id: G.nid++, target: k, members: mem, live: true, since: G.T, coh: 1, quarrels: quarrels.length });
        feed(`${cap1(andList(mem))} have sworn to stand together against ${notoName(k)}${quarrels.length ? `. Even ${quarrels[0][0]} and ${quarrels[0][1]} have set their quarrel aside for it` : ''}.`, k === FN ? 'bad' : 'news'); }
      for (const c of C.filter(c => c.live)) { c.members = c.members.filter(m => W.factions[m] && !W.factions[m].gone); const n = notoPeek(c.target); c.coh -= .1 + .06 * (c.quarrels || 0);
        const end = why => { c.live = false; c.ended = G.T; feed(`The league against ${notoName(c.target)} has broken up: ${why}.`, c.target === FN ? 'good' : 'news'); };
        if (n.fear < 30) { end('the fear that held it together has faded'); continue; } if (c.coh <= 0 || c.members.length < 2) { end('old quarrels came back'); continue; }
        const lead = W.factions[c.members.sort((a, b) => A.strength(W.factions[b]) - A.strength(W.factions[a]))[0]];
        if (c.target.startsWith('v:')) { const m = (W.menaces || []).find(m => 'v:' + m.id === c.target); const p = m && P(m.id); if (!m || m.end || !p || p.died) { end('there is no one left to stand against'); continue; } if (r() < .45) { A.kill(p, lead.leader); m.end = 'slain'; m.endY = W.year; m.by = lead.leader; for (const mm of c.members) notoAdd(mm, 0, 4); feed(`The league's riders ran down ${fullN(p)} and killed ${pro(p).him}.`, 'news'); end('it did what it was sworn to do'); } continue; }
        if (c.target === FN) { for (const mm of c.members) A.L(mm, FN).griev = Math.max(A.L(mm, FN).griev, 6);
          if (f.places.length && r() < .5) { const tn = [...f.places].sort((a, b) => W.places[a].size - W.places[b].size)[0]; const t = tcHit(tn, 25, 20); if (t && t.guard <= 30 && f.places.length > 0 && r() < .5) { A.giveLand(f, lead, tn, 'taken'); t.guard = 35; feed(`The league against you took ${tn}. ${cap1(lead.name)} hold it now.`, 'bad'); } else if (t) feed(`The league's riders raided ${tn}. It is left with ${tcWord(t)}.`, 'bad'); } } } }
    // ---- rules 23 (Dec 2026): the rest of the one-world plan
    const OW2 = () => RV >= 23 && !LEGACY;
    // a liege may ask for the man responsible instead of coin
    function scapegoat() { const c = G.men.filter(m => m.lvl >= 2 && m.uq == null).sort((a, b) => b.lvl - a.lvl); return c[0] || G.men.find(m => m.uq == null) || null; }
    // renouncing a liege: free of shame if the liege is feared for its own deeds
    function renounce() { const f = pf$(); const lg = f.liege && W.factions[f.liege]; if (!lg) return; const tyrant = notoPeek(lg.name).fear >= 40;
      f.liege = null; G.terms = null; G.lstep = 0; G.breaches = []; G.refusals = [];
      if (tyrant) { A.L(lg.name, FN).griev += 4; notoAdd(FN, 0, 6); feed(`You renounced your oath to ${lg.name}. Their name is black across the island, and most people think you were right to.`, 'good'); deed(`${cname} renounced their oath to ${lg.name}, who were feared for their cruelty.`, 5); }
      else { A.L(lg.name, FN).griev += 8; A.L(lg.name, FN).trust -= 3; notoAdd(FN, 3, 0); for (const fn of Object.keys(W.factions)) if (fn !== FN && fn !== lg.name && !W.factions[fn].gone) A.L(fn, FN).trust -= .3; feed(`You renounced your oath to ${lg.name}. They had done nothing to deserve it, and every house has noted how easily your oath was broken.`, 'bad'); deed(`${cname} broke their oath to ${lg.name}.`, 5); } }
    function world23() { if (!OW2()) return; const f = pf$(); const T = G.towns = G.towns || {};
      // a falling or feared liege drags its vassals down with it: its enemies count the company among them
      if (f.liege && W.factions[f.liege]) { const lg = W.factions[f.liege]; for (const x of Object.values(W.factions)) if (!x.gone && x.name !== FN && x.name !== lg.name && (A.peek(x.name, lg.name).griev || 0) >= 6) { const g0 = A.L(x.name, FN).griev; A.L(x.name, FN).griev = Math.max(g0, Math.min(g0 + .5, 7)); }
        if ((G.coals || []).some(c => c.live && c.target === lg.name) && r() < .5) feed(`The league against ${lg.name} counts their sworn swords among its enemies. That includes ${cname}.`, 'bad'); }
      // villains seize broken towns and bleed them; a pact between villains near each other
      const VH = G.vheld = G.vheld || {};
      for (const [pn, id] of Object.entries(VH)) { const m = (W.menaces || []).find(x => x.id === id); const p = P(id); const pl = W.places[pn]; if (!m || m.end || !p || p.died || p.captive || !pl || pl.swallowed) { delete VH[pn]; if (pl && !pl.swallowed) feed(`${pn} is free of the outlaws who held it.`, 'good'); continue; } tcHit(pn, 0, 12); notoAdd('v:' + id, 3, 0); }
      for (const m of (W.menaces || []).filter(m => !m.end && (m.tier || 1) >= 3)) { const p = P(m.id); if (!p || p.died || p.captive || Object.values(VH).includes(m.id)) continue; const pl = W.places[m.home]; if (!pl || pl.swallowed || !pl.holder) continue; const t = tcPeek(m.home);
        if (t.guard <= 25 && r() < .3) { VH[m.home] = m.id; notoAdd('v:' + m.id, 10, 0); feed(`${fullN(p)} and ${pro(p).his} band hold ${m.home} now. ${cap1(pl.holder)} still claim it, but nobody there dares cross ${pro(p).him}.`, nearMe(m.home) || pl.holder === FN ? 'bad' : 'news'); } }
      const PA = G.pacts = G.pacts || []; for (const pa of PA.filter(x => x.live)) { if (pa.ids.some(id => { const m = (W.menaces || []).find(x => x.id === id); return !m || m.end || !P(id) || P(id).died; })) { pa.live = false; feed(`The pact between ${pa.names.join(' and ')} is over.`, 'news'); } }
      const big = (W.menaces || []).filter(m => !m.end && P(m.id) && !P(m.id).died && notoPeek('v:' + m.id).fear >= 25 && m.home && W.places[m.home] && isFinite(W.places[m.home].x) && !PA.some(x => x.live && x.ids.includes(m.id)));
      for (let i = 0; i < big.length; i++) for (let j = i + 1; j < big.length; j++) { const a = big[i], b = big[j]; if (du(W.places[a.home], W.places[b.home]) > 50 || r() > .25) continue; const na = fullN(P(a.id)), nb = fullN(P(b.id)); PA.push({ ids: [a.id, b.id], names: [na, nb], live: true, since: G.T }); feed(`${na} and ${nb} have made a pact: they will not raid each other's ground, and they will stand together against anyone who comes for either of them.`, 'news'); big.splice(j, 1); big.splice(i, 1); i = -1; break; }
      for (const pa of PA.filter(x => x.live)) for (const id of pa.ids) { const p = P(id); if (p && (p.retainers || 0) < 45) p.retainers = (p.retainers || 0) + 1; }
      // towns left broken by their holders go over to a neighbour that can protect them
      for (const pl of live()) { if (!pl.holder || !isFinite(pl.x)) continue; const t = tcPeek(pl.name); const S = T[pl.name]; if (!S) continue; S.bad = t.guard <= 30 && t.wealth <= 35 ? (S.bad || 0) + 1 : 0;
        if (S.bad >= 3 && r() < .2) { const from = W.factions[pl.holder]; if (!from || from.places.length < 2) continue; const nb = Object.values(W.factions).filter(x => !x.gone && x.name !== from.name && x.places.length && x.name !== FN && A.strength(x) > A.strength(from) * .8 && x.places.some(q => W.places[q] && isFinite(W.places[q].x) && du(W.places[q], pl) < 45)).sort((a, b) => notoPeek(b.name).adm - notoPeek(a.name).adm || A.strength(b) - A.strength(a))[0]; if (!nb) continue;
          A.giveLand(from, nb, pl.name, 'went over'); S.bad = 0; S.guard = Math.max(S.guard, 30); if (!(from.name === FN && pf$().liege === nb.name)) A.L(from.name, nb.name).griev += 3; feed(`${pl.name} has gone over to ${nb.name}. Its people say ${from.name === FN ? 'you' : from.name} left them to burn.`, from.name === FN ? 'bad' : 'news'); } } }
    // the league sends its host against the company; an admired company draws a villain's men
    function owEvents(queued) { if (!OW() || G.state !== 'camp') return; const C = (G.coals || []).filter(c => c.live && c.target === FN);
      if (C.length && !queued('revenge') && r() < .35) { const c = C[0]; const lead = W.factions[c.members[0]]; if (lead) { const E = 10 + c.members.reduce((s, m) => s + A.strength(W.factions[m] || {}) * .015, 0); const bribe = Math.round(E * 260);
        G.events.push({ kind: 'revenge', title: 'The league\'s host', text: `A host raised by ${andList(c.members)} is coming for ${cname}. Scouts count banners from every house in the league. They will be on you within a day.`, choices: [{ label: 'Stand and fight', fight: lead.name, E, coal: c.id }, { label: `Offer amends to the whole league (${money(bribe)}; it breaks up)`, pay: lead.name, E, bribe, coal: c.id }, { label: 'Break camp and run (heart and renown fall)', run: lead.name }] }); return; } }
      const adm = notoPeek(FN).adm; if (adm >= 40 && !queued('agents') && r() < .1 + (adm - 40) / 300) { const ms = (W.menaces || []).filter(m => !m.end && P(m.id) && !P(m.id).died && !P(m.id).captive && m.home && W.places[m.home]).sort((a, b) => (b.tier || 1) - (a.tier || 1) || du(W.places[a.home], G.pos) - du(W.places[b.home], G.pos)); const m = ms[0]; if (!m) return; const p = P(m.id); const E = 5 + (p.retainers || 0) * 1.1 + (m.tier || 1) * 4;
        G.events.push({ kind: 'agents', title: `Men of ${fullN(p)}`, text: `Word of what ${cname} has done has reached ${fullN(p)}, and ${pro(p).he} does not like it. ${cap1(pro(p).his)} men are in the hills above your camp, waiting for dark.`, choices: [{ label: 'Stand and fight', agents: m.id, E }, { label: 'Break camp and slip away (heart falls)', agentsRun: m.id }] }); } }
    function coalGift(id, mem) { const c = (G.coals || []).find(c => c.id === id && c.live && c.target === FN); const f = pf$(); if (!c || !c.members.includes(mem) || !W.factions[mem]) return; const cost = Math.round(400 + A.strength(W.factions[mem]) * 4); if (f.coin < cost) { feed('You cannot raise the coin.', 'bad'); return; }
      f.coin -= cost; W.factions[mem].coin += cost; book(-cost, 'Gifts to ' + mem); c.members = c.members.filter(m => m !== mem); A.L(mem, FN).griev = Math.max(0, A.L(mem, FN).griev - 4); A.L(mem, FN).trust += .5; c.coh -= .25; feed(`${cap1(mem)} took your gifts and left the league against you.`, 'good'); }
    // ==== STORIES (rules 20, Dec 2026, Laz: multi-turn quests; a framework, not set quests) ====
    // A story is a chain of chapters cast from real people in the world. A chapter is a job (any contract kind),
    // a letter with choices, or a wait while the world moves. Each result picks the next chapter or an ending.
    // A chapter has a window: miss it and the story goes on without you (rulings 14 Dec: world moves on; world threads
    // plus invented present-day stories, no invented past; only offered once you have worked for two of its people; two at once).
    const STORY_MAX = 2;
    const dealt = pid => ((G.dealt || {})[pid] || 0);
    const noteDealt = c => { if (RV < 20 || LEGACY || !c || c.own || c.self) return; const g = jobGiver(c); if (g) { const D = G.dealt = G.dealt || {}; D[g.id] = (D[g.id] || 0) + 1; } };
    const storyOf = id => (G.stories || []).find(S => S.id === id);
    const sName = (S, role) => { const p = P(S.cast[role]); return p ? fullN(p) : (S.names || {})[role] || 'someone'; };
    function storyLog(S, text) { S.log.push({ when: when(), text }); }
    function storyKnow(S, text) { if (text && !S.known.includes(text)) S.known.push(text); }
    // effects a chapter or ending can have on the world and the company
    function storyFx(S, fx) { if (!fx) return; const f = pf$();
      if (fx.fame) fame(fx.fame); if (fx.morale) G.morale = clamp(G.morale + fx.morale, 0, 100); if (fx.coin) { const from = fx.coinFrom && W.factions[fx.coinFrom]; const n = from ? Math.min(fx.coin, Math.max(0, from.coin)) : fx.coin; if (from) from.coin -= n; f.coin += n; if (n > 0) book(n, 'Story rewards', fx.coinFrom || S.title); }
      for (const [fn, n] of fx.trust || []) if (W.factions[fn]) A.L(fn, FN).trust += n;
      for (const [fn, n] of fx.griev || []) if (W.factions[fn]) A.L(fn, FN).griev += n;
      for (const [pid, n] of fx.warm || []) if (P(pid)) warm(P(pid), n);
      for (const [a, b, n] of fx.feud || []) if (W.factions[a] && W.factions[b]) A.L(a, b).griev = Math.max(0, (A.L(a, b).griev || 0) + n);
      if (fx.shift) { const [w, l, n] = fx.shift; if (W.factions[w] && W.factions[l]) { const k = Math.min(n, Math.max(0, W.factions[l].coin)); W.factions[l].coin -= k; W.factions[w].coin += k; } }
      if (fx.news) { feed(fx.news, fx.newsKind || 'news'); storyLog(S, fx.news); } }
    function storyEnd(S, key) { const sh = STORY_SHAPES[S.shape]; const E0 = sh.ends[key] ? sh.ends[key](S) : { text: 'The story ends.', ok: false };
      S.state = E0.ok ? 'done' : 'lost'; S.ending = key; S.ch = null; S.until = null; G.storyJobs = (G.storyJobs || []).filter(c => c.sid !== S.id);
      storyLog(S, E0.text); storyFx(S, E0.fx); feed(`${S.title}: ${E0.text}`, E0.ok ? 'good' : 'bad'); chronAdd(S.title, !!E0.ok, S.log.map(x => x.text), S.known); }
    // enter a chapter: make its job, send its letter, or start its wait
    function storyGo(S, id) { const sh = STORY_SHAPES[S.shape]; if (id && id.end) return storyEnd(S, id.end); const ch = sh.ch[id]; if (!ch) return storyEnd(S, 'lost');
      S.ch = id; S.step = (S.step || 0) + 1; S.until = G.T + (ch.days || 30); G.storyJobs = (G.storyJobs || []).filter(c => c.sid !== S.id);
      if (ch.know) for (const k of [].concat(ch.know(S) || [])) storyKnow(S, k);
      if (ch.kind === 'job') { const j = ch.job(S); if (!j) return storyGo(S, ch.next.gone || { end: 'lost' }); const tp = W.places[j.place]; if (!tp) return storyGo(S, ch.next.gone || { end: 'lost' });
        const here = W.places[G.at] || G.pos; Object.assign(j, { id: 's' + S.id + '_' + S.step, sid: S.id, storyCh: id, x: tp.x, y: tp.y, days: estDays(here, tp), until: S.until + 40 });
        if (!j.pay && !j.own) j.pay = Math.round(j.E * 20 * (j.days + 10) * (j.payK || 1.2)); j.risk = risk(j.E, j.ally); if (RV >= 3) { j.title = tidy(j.title); j.desc = tidy(j.desc); }
        G.storyJobs.push(j); storyLog(S, `${ch.t}: ${j.title}.`); feed(`${S.title}: ${j.title}. (See Stories under House.)`, 'ours'); }
      else if (ch.kind === 'letter') { const L = ch.letter(S); storyLog(S, `${ch.t}: ${L.title}.`); letter({ kind: 'story', story: S.id, title: L.title, text: L.text, from: L.from, choices: L.choices.map(c => ({ label: c.label, storyGo: c.go, fx: c.fx })) }); }
      else if (ch.kind === 'wait') { S.until = G.T + (ch.days || 7); storyLog(S, `${ch.t}.`); } }
    // a story job has ended, one way or another
    function storyJobEnd(c, res) { if (RV < 20 || LEGACY || !c || !c.sid) return; const S = storyOf(c.sid); if (!S || S.ch !== c.storyCh || S.state !== 'live') return; const ch = STORY_SHAPES[S.shape].ch[S.ch];
      const k = res === 'win' || res === 'yield' ? 'win' : res === 'partial' ? (ch.next.partial ? 'partial' : 'win') : res === 'loss' ? 'loss' : res === 'gone' ? 'gone' : 'dropped';
      G.storyJobs = (G.storyJobs || []).filter(x => x.sid !== S.id); if (ch.after) ch.after(S, k); storyLog(S, k === 'win' ? `${ch.t}: done.` : k === 'loss' ? `${ch.t}: beaten.` : `${ch.t}: given up.`);
      storyGo(S, ch.next[k] || ch.next.dropped || { end: 'lost' }); }
    function storyLetter(ev, ch) { const S = storyOf(ev.story); if (!S || S.state !== 'live') return; storyLog(S, `You chose: ${lc(ch.label)}.`); storyFx(S, ch.fx); storyGo(S, ch.storyGo); }
    // every day in camp: windows that have closed, waits that are over, and new stories
    function storyTick() { if (RV < 20 || LEGACY || !opts.world) return; if (G.storyT === G.T) return; G.storyT = G.T; G.stories = G.stories || [];
      for (const S of G.stories.filter(S => S.state === 'live' && S.ch)) { const ch = STORY_SHAPES[S.shape].ch[S.ch]; if (G.T <= S.until) continue;
        if (ch.kind === 'wait') { if (ch.after) ch.after(S); storyGo(S, ch.next.go); continue; }
        if (ch.kind === 'job' && G.job && G.job.sid === S.id) continue;
        if (ch.kind === 'letter' && G.letters.some(L => L.story === S.id)) continue;
        const m = ch.missed ? ch.missed(S) : null; storyLog(S, `${ch.t}: the time passed, and it went on without you.`); if (m) storyFx(S, m.fx); storyGo(S, (m && m.go) || ch.next.missed || { end: 'missed' }); }
      if (G.stories.filter(S => S.state === 'live').length >= STORY_MAX || G.T < (G.storyNext || 0)) return; G.storyNext = G.T + 7;
      const busy = G.stories.filter(S => S.state === 'live').flatMap(S => [S.flags.a, S.flags.b, ...(S.facs || [])]);
      for (const key of Object.keys(STORY_SHAPES)) { const sh = STORY_SHAPES[key]; const c0 = sh.cast(busy); if (!c0) continue;
        const S = { id: G.nid++, shape: key, title: c0.title, cast: c0.cast, names: c0.names || {}, places: c0.places || {}, flags: c0.flags || {}, known: [], log: [], state: 'live', ch: null, step: 0, t0: G.T, used: c0.used || [] };
        S.facs = c0.facs || []; G.stories.push(S); (G.storyUsed = G.storyUsed || []).push(...S.used); G.storyNext = G.T + 120; storyLog(S, c0.opening); storyGo(S, sh.start); return; } }

    // ---- story shapes: each casts itself from the world and lays out its chapters. Add new shapes here.
    const STORY_SHAPES = {
      // Two houses with a grudge, and you have worked for people on both sides (or two of one side).
      // A job for the patron, a wait while the other house answers, a letter from the other house (with a twist sometimes:
      // the patron started it, and the first job turns up the proof), then a last job for whichever side you chose.
      quarrel: {
        start: 'ask',
        cast(busy) { const used = G.storyUsed || [];
          const pairs = Object.entries(W.links).filter(([k, l]) => l.griev >= 4).map(([k, l]) => { const [a, b] = k.split('|'); return { a, b, g: l.griev }; })
            .filter(x => x.a !== FN && x.b !== FN && W.factions[x.a] && W.factions[x.b] && !W.factions[x.a].gone && !W.factions[x.b].gone && W.factions[x.a].places.length && W.factions[x.b].places.length && !used.includes('q' + x.a + '|' + x.b) && !used.includes('q' + x.b + '|' + x.a) && !busy.includes(x.a) && !busy.includes(x.b)).sort((x, y) => y.g - x.g);
          for (const x of pairs) { const Fa = W.factions[x.a], Fb = W.factions[x.b]; const pa = P(Fa.leader), pb = P(Fb.leader); if (!pa || pa.died || !pb || pb.died) continue;
            const ppl = A.alive().filter(q => (q.faction === x.a || q.faction === x.b) && dealt(q.id) > 0); if (ppl.length < 2 || !ppl.some(q => q.faction === x.a)) continue;
            if (A.peek(x.a, FN).trust < 0 || (A.peek(x.a, FN).griev || 0) >= 3) continue;
            const heart = ppl.find(q => q.id !== pa.id && q.id !== pb.id) || null; const towns = Fb.places.filter(q => W.places[q] && isFinite(W.places[q].x)); if (!towns.length) continue;
            const seat = W.places[Fb.seat] && towns.includes(Fb.seat) ? Fb.seat : [...towns].sort((q, w) => W.places[w].size - W.places[q].size)[0]; const first = towns.length > 1 ? [...towns].filter(q => q !== seat).sort((q, w) => W.places[q].size - W.places[w].size)[0] : seat;
            const home = Fa.places.find(q => W.places[q] && isFinite(W.places[q].x)); if (!home) continue;
            return { title: `The quarrel of ${x.a} and ${x.b}`, cast: { patron: pa.id, rival: pb.id, heart: heart && heart.id }, places: { first, seat, home }, flags: { a: x.a, b: x.b, twist: h01(x.a + x.b + G.T, 'tw') < .35 }, used: ['q' + x.a + '|' + x.b],
              opening: `${cap1(x.a)} and ${x.b} have hated each other for years. You have worked for people on ${heart && heart.faction === x.b || dealt(pb.id) ? 'both sides' : `the side of ${x.a}`}.` }; }
          return null; },
        ch: {
          ask: { t: 'The ask', kind: 'letter', days: 40,
            letter: S => { const a = S.flags.a, b = S.flags.b, pn = sName(S, 'patron'), hn = S.cast.heart && P(S.cast.heart) ? fullN(P(S.cast.heart)) : null;
              return { title: `${pn} asks for the company`, from: S.cast.patron, text: `${pn} of ${a} writes to you. ${cap1(a)} and ${b} have been at odds for years, and ${pn} believes ${b} will strike first this season. ${pn} wants the company to hit ${S.places.first}, a town of ${b}, before they can. "You have done good work for us before.${hn ? ` ${hn} speaks well of you.` : ''} This will not be one job. Stand with us until it is settled, and ${a} will not forget it."`,
                choices: [{ label: `Stand with ${a}`, go: 'first' }, { label: 'Stay out of it', go: { end: 'declined' } }] }; },
            next: {}, missed: S => ({ go: { end: 'declined' } }) },
          first: { t: 'The first blow', kind: 'job', days: 45,
            job: S => ({ kind: 'raid', target: S.flags.b, enemy: 'men', E: 7 + A.strength(W.factions[S.flags.b]) * .03, place: S.places.first, employer: S.flags.a, giver: S.cast.patron, loot: 300, payK: 1.1,
              title: `Strike at ${S.places.first} for ${S.flags.a}`, desc: `The first job of ${sName(S, 'patron')}'s quarrel: raid ${S.places.first}, a town of ${S.flags.b}, and break its guard before ${S.flags.b} can strike at ${S.flags.a}.` }),
            after: (S, k) => { if (k !== 'win') return; storyKnow(S, S.flags.twist ? `Among the spoil at ${S.places.first} was a letter sealed by ${S.flags.a}. It pays men to burn a ${S.flags.b} mill, a year before this quarrel began. ${cap1(S.flags.a)} struck first, not ${S.flags.b}.` : `The guards at ${S.places.first} fought hard and cursed ${S.flags.a} as thieves. They believe ${S.flags.a} wronged them first.`); },
            next: { win: 'answer', loss: 'answer', dropped: { end: 'failed' }, gone: { end: 'failed' } },
            missed: S => ({ fx: { trust: [[S.flags.a, -.6]], news: `${cap1(S.flags.a)} waited for the company, then struck at ${S.places.first} with their own men.` }, go: { end: 'failed' } }) },
          answer: { t: `The answer`, kind: 'wait', days: 8,
            after: S => storyFx(S, { feud: [[S.flags.b, S.flags.a, 1]], shift: [S.flags.b, S.flags.a, 400], news: `${cap1(S.flags.b)} answer the raid: their riders burn farms outside ${S.places.home}, a town of ${S.flags.a}.` }), next: { go: 'offer' } },
          offer: { t: 'A letter from the other side', kind: 'letter', days: 30,
            letter: S => { const a = S.flags.a, b = S.flags.b, rn = sName(S, 'rival'); const bribe = Math.round(800 + A.strength(W.factions[b]) * 4);
              return { title: `${rn} of ${b} writes to you`, from: S.cast.rival, text: S.flags.twist && S.known.some(k => /sealed by/.test(k)) ? `${rn} writes: "You were paid with ${a}'s coin to burn ${S.places.first}. Did they tell you they began this? You hold their own letter. Stand with us instead and we will pay you ${money(bribe)}. Honest folk will know you chose the right side."` : `${rn} writes: "${cap1(a)} will use you and drop you when it suits them. Step aside, or come over to us, and we will pay you ${money(bribe)}. Fight on for them and no ${b} town will open its gates to you."`,
                choices: [{ label: `Keep your word to ${a}`, go: 'last' }, { label: `Change sides: take ${b}'s offer (${money(bribe)})`, go: 'turn', fx: { coin: bribe, coinFrom: b, griev: [[a, 3]], trust: [[b, 1]] } }, { label: 'Step out of the quarrel now', go: { end: 'walked' } }] }; },
            next: {}, missed: S => ({ go: 'last' }) },
          last: { t: 'The last blow', kind: 'job', days: 50,
            job: S => TC_ON() && W.places[S.places.seat] && W.places[S.places.seat].holder === S.flags.b && tcPeek(S.places.seat).guard <= 60 ? (() => { const pl = W.places[S.places.seat], tc = tcPeek(S.places.seat); const E = (7 + A.strength(W.factions[S.flags.b]) * .03) * (.3 + .7 * tc.guard / 100) * (1 + (pl.walls || 0) * .08);
              return { kind: 'take', target: S.flags.b, enemy: 'men', E, town: true, place: S.places.seat, employer: S.flags.a, giver: S.cast.patron, payK: 1.4, title: `Take ${S.places.seat} for ${S.flags.a}`, desc: `${S.places.seat}, the heart of ${S.flags.b}, is left with ${tcWord(tc)}. ${sName(S, 'patron')} wants it taken and the quarrel ended for good.` }; })() : ({ kind: 'raid', target: S.flags.b, enemy: 'men', E: 10 + A.strength(W.factions[S.flags.b]) * .045, place: S.places.seat, employer: S.flags.a, giver: S.cast.patron, loot: 600, payK: 1.3,
              title: `Break ${S.flags.b} at ${S.places.seat}`, desc: `${sName(S, 'patron')} wants it finished: strike at ${S.places.seat}, the heart of ${S.flags.b}, and break them so they sue for peace.` }),
            next: { win: { end: 'won' }, loss: { end: 'lost' }, dropped: { end: 'failed' }, gone: { end: 'failed' } },
            missed: S => ({ fx: { news: `The quarrel of ${S.flags.a} and ${S.flags.b} went on without the company.` }, go: { end: 'failed' } }) },
          turn: { t: 'The turn', kind: 'job', days: 50,
            job: S => ({ kind: 'raid', target: S.flags.a, enemy: 'men', E: 9 + A.strength(W.factions[S.flags.a]) * .04, place: S.places.home, employer: S.flags.b, giver: S.cast.rival, loot: 500, payK: 1.2,
              title: `Strike at ${S.places.home} for ${S.flags.b}`, desc: `${sName(S, 'rival')} wants the company to turn on ${S.flags.a}: raid ${S.places.home} and end the quarrel in ${S.flags.b}'s favour.` }),
            next: { win: { end: 'turned' }, loss: { end: 'lost' }, dropped: { end: 'failed' }, gone: { end: 'failed' } },
            missed: S => ({ go: { end: 'failed' } }) } },
        ends: {
          declined: S => ({ ok: false, text: `You stayed out of it. ${cap1(S.flags.a)} hired other swords.`, fx: { trust: [[S.flags.a, -.3]] } }),
          failed: S => ({ ok: false, text: `The company did not see it through. ${cap1(S.flags.a)} and ${S.flags.b} fight on, and both remember that you left.`, fx: { trust: [[S.flags.a, -1]], fame: -2 } }),
          walked: S => ({ ok: false, text: `You stepped out of the quarrel. ${cap1(S.flags.a)} call it desertion; ${S.flags.b} are glad of it.`, fx: { trust: [[S.flags.a, -1.5], [S.flags.b, .5]] } }),
          lost: S => ({ ok: false, text: `The last blow failed. The quarrel goes on, and the company is blamed for it.`, fx: { fame: -4 } }),
          won: S => ({ ok: true, text: `${cap1(S.flags.b)} sue for peace and pay ${S.flags.a} for it. ${sName(S, 'patron')} remembers who stood with them.`, fx: { trust: [[S.flags.a, 2.5]], griev: [[S.flags.b, 2]], fame: 12, coin: 800, coinFrom: S.flags.a, feud: [[S.flags.a, S.flags.b, -3], [S.flags.b, S.flags.a, -2]], shift: [S.flags.a, S.flags.b, 1500], warm: [[S.cast.patron, 2]], news: `${cap1(S.flags.b)} have sued for peace with ${S.flags.a}.`, newsKind: 'news' } }),
          turned: S => ({ ok: true, text: `${cap1(S.flags.a)} are beaten and sue for peace. ${sName(S, 'rival')} pays well; ${S.flags.a} will call the company turncoats for a generation.`, fx: { trust: [[S.flags.b, 2.5]], griev: [[S.flags.a, 3]], fame: 6, coin: 600, coinFrom: S.flags.b, feud: [[S.flags.a, S.flags.b, -2], [S.flags.b, S.flags.a, -3]], shift: [S.flags.b, S.flags.a, 1500], warm: [[S.cast.rival, 2]], news: `${cap1(S.flags.a)} have sued for peace with ${S.flags.b}.` } }),
          missed: S => ({ ok: false, text: 'It went on without you.', fx: {} }) } } };
    const URGENT = ['rescue', 'manhunt', 'beast']; const URG = k => URGENT.includes(k) || (RV >= 19 && !LEGACY && (k === 'menace' || k === 'bounty'));
    const has = t => G.men.some(m => m.trait === t && m.wound < 2) || (t === 'scout' && (G.gear.scouts > 0 || G.men.some(m => m.trait === 'knife' && m.wound < 2))) || (t === 'medic' && G.gear.surgeon > 0);
    const signOn = m => Math.round(((m.trait === 'oath' ? 20 : 10) * wageDay(m) + kitValue()) * (RV >= 18 && perk('muster') ? .85 : 1) * (G.at && R26() ? townMul(G.at) : 1));

    // ---- holdings on your own land (priced by the town's size, like the island's own public works)
    const HOLD = {
      walls: { name: 'Walls', per: 25, max: 3, eff: 'harder for enemies to raid or take; your men fight from them', up: 8 },
      granary: { name: 'Granary', per: 10, max: 2, eff: 'bigger harvests, fewer famines', up: 3 },
      market: { name: 'Market', per: 15, max: 2, eff: 'tolls and stalls bring coin every season', up: 0 },
      barracks: { name: 'Barracks', flat: 8000, max: 1, eff: 'more and better recruits here; drilling here gives double experience', up: 6 },
      hall: { name: 'Great hall', flat: 20000, per: 5, max: 1, eff: 'renown every season', up: 10 },
    };
    const holdCost = (k, pn, n) => Math.round(((HOLD[k].flat || 0) + (HOLD[k].per || 0) * W.places[pn].size) * (1 + n));
    function townUpDay() { return pf$().places.reduce((s2, pn) => s2 + (W.places[pn] ? W.places[pn].size * .025 : 0), 0); } // guards, court, roads: about 2.5 bits a head a day
    function holdUpDay() { let t = townUpDay(); for (const [pn, b] of Object.entries(G.builds)) if (pf$().places.includes(pn)) for (const [k, n] of Object.entries(b)) t += ((HOLD[k] || {}).up || 0) * n; return t; }
    function holdSeason() { const f = pf$(); for (const pn of f.places) { const b = G.builds[pn] || {}; if (G.builds[pn]) b.walls = Math.min(3, W.places[pn].walls || 0); if (b.market) f.coin += Math.round(W.places[pn].size * 1.5 * b.market); if (b.hall) fame(2); }
      const gb = Math.max(0, ...f.places.map(pn => (G.builds[pn] || {}).granary || 0)); f.grainBonus = .12 * gb; }

    const syncSim = () => {
      const c0 = capP(); if (c0 && !c0.died) { const fam = [c0, P(c0.spouse), ...c0.children.map(P)].filter(q => q && !q.died && !q.captive);
        for (const q of fam) if (q.faction !== FN && !q.menace) { if (q !== c0) feed(`${fullN(q)} came home to the house from ${q.faction}.`, 'ours'); q.faction = FN; }
        if (pf$().leader !== c0.id) { pf$().leader = c0.id; if (!c0.offices.includes('leader')) c0.offices.push('leader'); }
        c0.place = G.at || nearestTown(G.pos).name; c0.retainers = fighters().length; }
      if (!pf$().places.length) pf$().size = G.men.length + 1;
    };

    // ---- time
    function forageDay(o) { if (RV < 9 || LEGACY || !(G.gear.scouts > 0 || (RV >= 11 && kitCount('snares')))) return 0; if (G.at && !(o && o.wild) && !G._wild) return 0;   /* rules 9: out in the country, scouts bring in game and forage */
      const n = G.men.length + (G.bands || []).reduce((s, b) => s + 1 + b.men.length, 0); return (n * [0, 3, 5, 7][G.gear.scouts] + (RV >= 11 && !LEGACY ? 6 * Math.min(4, kitCount('snares')) : 0)) * (G.season === 3 ? .5 : 1); }
    function payDays(d, o) {
      const idle = RV >= 10 && !LEGACY && o && o.lodge, wd = wagesDay() * (idle ? .7 : 1), ud = upkeepDay() * (idle ? .4 : 1);
      const fg = Math.min(forageDay(o) * d, (wd + ud) * d * .6), due = (wd + ud) * d - fg; const f = pf$();
      if (RV >= 9 && !LEGACY) { book(-(wd * d), idle ? 'Wages (idle pay)' : 'Wages'); book(-(ud * d), 'Upkeep'); if (fg) book(fg, 'Food your scouts foraged'); }
      if (f.coin >= due + G.owed) { f.coin -= due + G.owed; if (G.owed > 0) feed(`The back pay of ${money(G.owed)} is paid. The men stop muttering.`, 'good'); G.morale = clamp(G.morale + d / 15, 0, 100); G.owed = 0; return; }
      if (f.coin >= due) { f.coin -= due; const part = Math.min(G.owed, Math.round(f.coin * .5)); f.coin -= part; G.owed -= part; return; }
      const paid = Math.max(0, f.coin); f.coin = 0; const short = 1 - paid / due; G.owed = Math.min(G.owed + due - paid, Math.round(wagesDay() * 60)); // past two months unpaid, men walk rather than wait
      G.morale = clamp(G.morale - 20 * short * Math.min(1, d / 30), 10 * G.gear.banner, 100);
      if (!G.warnedT || G.T - G.warnedT > 20) { feed(vpick('dry' + G.T, [`The purse ran dry: the company is owed ${money(G.owed)}. The men grumble, and some talk of leaving.`, `There is no coin left for wages. The company is owed ${money(G.owed)}, and the men are not happy about it.`]), 'bad'); G.warnedT = G.T; }
      for (const m of G.men.filter(() => r() < short * Math.min(1, d / 91) * .6 * (G.gear.banner ? .5 : 1))) quit(m, 'left over unpaid wages');
    }
    function heal(d, resting) {
      const pm = (1 / 10) * (1 + (has('medic') ? .3 : 0) + .25 * G.gear.surgeon + (resting ? .8 : 0) + (charm('mend') ? .5 : 0) + (LEGACY ? 0 : .1 * Math.min(3, kitCount('medkit')))), pb = pm / 1.8; // a cut mends in a week or two; a bad wound in a few weeks
      for (const m of G.men) { const k = m.atCamp && G.camp && G.camp.b.infirmary ? 3 : 1; if (m.wound === 2 && r() < 1 - Math.pow(1 - Math.min(.9, pb * k), d)) m.wound = 1; else if (m.wound === 1 && r() < 1 - Math.pow(1 - Math.min(.9, pm * k), d)) m.wound = 0; }
      if (RV >= 6 && G.capWound) { const was = G.capWound; if (G.capWound === 2 && r() < 1 - Math.pow(1 - Math.min(.9, pb), d)) G.capWound = 1; else if (G.capWound === 1 && r() < 1 - Math.pow(1 - Math.min(.9, pm), d)) G.capWound = 0; if (!G.capWound && was) feed('Your captain\'s wounds have healed.', 'company'); }
    }
    const crosses = d => G.day + d >= SEASON_DAYS;
    function lettersDue() { if (!G.letters.length) return false; G.halted = true; if (!G.events.some(e => e.kind === 'due')) G.events.push({ kind: 'due', title: 'The season is turning', text: `You have ${G.letters.length} letter${G.letters.length > 1 ? 's' : ''} to answer before the season turns. Read ${G.letters.length > 1 ? 'them' : 'it'} under House; look around first if you like.`, choices: [{ label: 'Read the letters', no: true }] }); return true; }
    function tlPush(extra) { if (!G.tl) return; G.tl.push(Object.assign({ T: G.T, when: when(), coin: Math.round(pf$().coin), x: G.pos.x, y: G.pos.y, wounded: G.men.filter(m => m.wound).length }, extra || {})); }
    function advance(d, o) { // let days pass; the island ticks at each season's end
      o = o || {};
      while (d > 0 && !G.over) {
        if (G.letters.length && crosses(d) && G.day >= SEASON_DAYS - 1) { lettersDue(); return; }
        const step = Math.min(d, SEASON_DAYS - G.day - (G.letters.length ? 1 : 0)); if (step <= 0) { lettersDue(); return; }
        payDays(step, o); heal(step, o.rest); if (RV >= 11 && !LEGACY && o.rest && kitCount('dice')) G.morale = clamp(G.morale + .3 * Math.min(3, kitCount('dice')) * step, 0, 100); if (RV >= 3) prisDays(step);
        if (G.morale < 25 && G.gear.banner < 3) for (const m of G.men.filter(m => m.trait !== 'steady' && (LEGACY || (m.bond || 0) < 3) && r() < .08 * step / 30 * (!LEGACY && (m.bond || 0) <= -2 ? 2 : 1))) quit(m, 'deserted; the company has lost heart');
        G.day += step; G.T += step; d -= step; if (RV >= 9 && !LEGACY && G.day !== 0) { const dd = G.dues && G.dues.some(x => x.how === 'arb' && x.at && G.T >= x.at); if (dd) duesTick(); else if (RV >= 10) for (const L of [...(G.loans || [])]) loanDue(L); } bandsStep(); if (!LEGACY) trainStep(); tlPush({ days: step });
        if (G.away && G.away.length) { const back = G.away.filter(a => a.back <= G.T); if (back.length) { G.away = G.away.filter(a => a.back > G.T); let lost = 0; for (const a of back) { if (r() < .12) { lost++; continue; } if (r() < .3) a.m.wound = 1; a.m.xp += 2; G.men.push(a.m); } feed(`${back.length - lost} of the swords you lent your liege came back${lost ? `; ${lost} did not` : ''}.`, lost ? 'bad' : 'company'); } }
        if (G.day >= SEASON_DAYS) { G.day = 0; const n0 = G.feedSeq || 0; seasonTick();
          const lines = G.feed.slice(0, Math.min(G.feed.length, (G.feedSeq || 0) - n0)).reverse().filter(f => f.kind !== 'company').slice(0, 5).map(f => ({ text: f.text, kind: f.kind }));
          tlPush({ season: `${cap1(SEASON[W.season])}, ${W.year}`, lines }); }
      }
    }
    function liegeSeason() { const f = pf$(); if (!f.places.length) { f.liege = null; G.host = null; return; } if (!f.liege) { G.host = null; return; } const lg = W.factions[f.liege]; if (!lg || lg.gone) { f.liege = null; return; }
      const dues = Math.round(A.taxYear(f) / 4 * .28); const paid = Math.min(dues, Math.max(0, f.coin)); f.coin -= paid; lg.coin += paid; if (paid < dues) { A.L(lg.name, FN).trust -= .5; feed(`You could not pay ${lg.name} their full dues this season.`, 'bad'); }
      if (!G.letters.some(L => L.kind === 'call') && r() < .3) { const foe = Object.entries(W.links).filter(([k, l]) => l.griev >= 3 && k.startsWith(lg.name + '|')).map(([k]) => k.split('|')[1]).find(n => W.factions[n] && !W.factions[n].gone && n !== FN);
        const n = Math.max(3, Math.round(G.men.length * .4)); const scut = Math.round(A.taxYear(f) * .2);
        letter({ kind: 'call', who: lg.leader, title: `${P(lg.leader) ? fullN(P(lg.leader)) : cap1(lg.name)} calls on your swords`, text: `${cap1(lg.name)}, in whose name you hold ${f.places.join(', ')}, call on you for ${n} swords for a season${foe ? ` against ${foe}` : ' to guard their lands'}. Send them, pay ${money(scut)} in their place, or refuse and answer for it.`,
          choices: [...(foe ? [{ label: `Lead the whole company to the host (half wages; a pitched battle)`, host: foe, liege: lg.name }] : []), { label: `Send ${n} swords for the season`, send: n, liege: lg.name }, { label: `Pay ${money(scut)} instead`, scutage: scut, liege: lg.name }, { label: 'Refuse (two refusals in two years and they take your land)', refuse: lg.name }] }); }
      if (G.host && G.T > G.host.until) { feed(`You never came to ${G.host.liege}'s host against ${G.host.foe}. They count it as a refusal.`, 'bad'); const lq = G.host.liege; G.host = null; resolveEvent({}, { refuse: lq }); } }
    function famHeads(f) { return familiesOf(f).filter(fm => fm.head && fm.n >= 2); }
    function stirSeason() {
      const live2 = Object.values(W.factions).filter(x => !x.gone && !x.player && x.places.length);
      // a quarrel between two families of one house: over the seat, the heir, a slight
      G.feuds = (G.feuds || []).filter(fd => W.factions[fd.fac] && !W.factions[fd.fac].gone && G.T - fd.since < 91 * 12);
      if (G.feuds.length < 4 && r() < .35) { const f = pick(live2.filter(x => famHeads(x).length >= 2 && !G.feuds.some(fd => fd.fac === x.name)));
        if (f) { const fs = famHeads(f); const a = fs[0], b = fs[1]; const why = pick(['the seat', 'the heir', 'a broken betrothal', 'a death at a feast', 'the council seats']);
          const pa = P(a.head.id), pb = P(b.head.id); if (pa && pb) { (pa.bonds = pa.bonds || []).push({ kind: 'rival', id: pb.id }); (pb.bonds = pb.bonds || []).push({ kind: 'rival', id: pa.id });
            G.feuds.push({ fac: f.name, a: a.house, b: b.house, why, since: G.T }); feed(vpick('fd' + f.name + G.T, [`In ${f.name}, the ${a.house} and ${b.house} families have fallen out over ${whyPlain(why)}. A quarrel inside a house can turn to bloodshed, and either family may hire swords.`, `The ${a.house} and ${b.house} families of ${f.name} have fallen out over ${whyPlain(why)}. They share one house and one council, and now they will not sit at the same table.`]), 'news'); } } }
      for (const cid of [...(W.captives || [])]) { const v = P(cid); if (!v || v.died || !v.captive) { W.captives = W.captives.filter(x => x !== cid); continue; } if (v.captive.fam && (W.year - (v.captive.y || W.year) >= 2 || !G.feuds.some(fd => fd.fac === v.faction)) && r() < .5) { const f0 = W.factions[v.faction]; const paid = Math.min(v.captive.ransom || 0, Math.max(0, f0 ? f0.coin : 0)); v.captive = null; W.captives = W.captives.filter(x => x !== cid); feed(paid ? `${fullN(v)} came home after ${f0 ? f0.name : 'their family'} paid a ransom of ${money(paid)}.` : `${fullN(v)} came home; the family that held them let them go without a ransom.`, 'news'); } }
      // a family in a feud seizes one of the other family's people
      for (const fd of G.feuds) { if (r() > .2) continue; const f = W.factions[fd.fac]; const vics = A.alive().filter(q => q.faction === f.name && q.house === fd.b && !q.captive && q.id !== f.leader); const v = pick(vics); if (!v) continue;
        v.captive = { by: f.name, fam: fd.a, ransom: Math.round(A.taxYear(f) * .15), y: W.year }; (W.captives = W.captives || []).push(v.id); feed(`In ${f.name}, the ${fd.a} family have seized ${fullN(v)} in their quarrel with the ${fd.b} family, and are holding ${pro(v).him} for a ransom of ${money(v.captive.ransom)}. The ${fd.b} family want ${pro(v).him} back.`, 'news'); }
      // houses at odds take hostages from each other
      if (r() < .25) { const pr = Object.entries(W.links).filter(([k, l]) => l.griev >= 5).map(([k]) => k.split('|')).filter(([x, y]) => W.factions[x] && W.factions[y] && !W.factions[x].gone && !W.factions[y].gone && !W.factions[x].player && !W.factions[y].player && W.factions[x].places.length);
        const two = pick(pr); if (two) { const [x, y] = two; const v = pick(A.alive().filter(q => q.faction === y && !q.captive && q.id !== W.factions[y].leader && A.age(q) >= 12));
          if (v) { v.captive = { by: x, ransom: Math.round(A.taxYear(W.factions[y]) * .2), y: W.year }; (W.captives = W.captives || []).push(v.id); feed(`${cap1(x)} took ${fullN(v)} of ${y} hostage. The two houses have a long grudge between them, and ${y} will want ${fname(v)} back.`, 'news'); } } }
      // a dispute goes to an arbiter, and the loser refuses the ruling
      if (r() < .2) { const pr = Object.entries(W.links).filter(([k, l]) => l.griev >= 3).map(([k]) => k.split('|')).filter(([x, y]) => W.factions[x] && W.factions[y] && !W.factions[x].gone && !W.factions[y].gone && !W.factions[x].player && !W.factions[y].player && W.factions[y].places.length);
        const two = pick(pr); if (two) { const [cl, lo] = two; const lf = W.factions[lo]; const town = lf.places.length > 1 && r() < .4; const place = town ? lf.places[lf.places.length - 1] : null;
          (W.defiances = W.defiances || []).push({ id: W.defiances.length, y: W.year, loser: lo, claimant: cl, stakes: town ? 'town' : 'coin', place, amount: town ? 0 : Math.round(A.taxYear(lf) * .3), open: true });
          feed(`An arbiter ruled for ${cl} against ${lo}${town ? `: ${place} should go to ${cl}` : `: ${lo} owe ${cl} ${money(W.defiances[W.defiances.length - 1].amount || 0)}`}. ${cap1(lo)} refuse to abide by it. If no one makes them, ${cl} may hire swords to do it.`, 'news'); } }
    }
    function seasonTick() { duesTick(); errandsTick(); uqSeason();
      // grudges against the company cool slowly: a raid keeps a town's gates shut for about a year
      for (const fn of Object.keys(W.factions)) { if (fn === FN) continue; const l = A.peek(fn, FN); if (l && l.griev > 0) A.L(fn, FN).griev = Math.max(0, l.griev - .5); } repSeason();
      if (!LEGACY) for (const wd of wounds().filter(w => !w.ended && w.threat)) { const edge = live().filter(t => woundDist(wd, t) < NEAR_W); if (edge.length && r() < .5) { const t = pick(edge); const n = 1 + Math.floor(r() * 9); feed(`News from ${t.name}: ${wd.threat} came at the town in the night. ${n === 1 ? 'One person was' : n + ' people were'} killed before ${wd.order ? wd.order + ' and the watch' : 'the watch'} drove ${wd.P.many ? 'them' : 'it'} back.`); } }
      liegeSeason(); if (OW()) liegeLadder(); realmSeason(); stirSeason(); guildSeason(); holdSeason(); holdMatters(); if (!LEGACY) campSeason(); if (RV >= 3) { nemSeason(); callbackSeason(); } syncSim();
      A.tick(); worldSeason(); world23(); world25(); world26();
      collectNews(); checkCaptain(); if (G.over) return;
      maybeEvents();
      G.boards = {}; G.pools = {};
      if (G.men.length >= 20) G.milestones.twenty = G.milestones.twenty || when();
      const c = capP(); if (c && c.children.some(k => P(k) && !P(k).died)) G.milestones.child = G.milestones.child || when();
      if (G.job && G.T > G.job.until && G.state === 'camp') { storyJobEnd(G.job, 'dropped'); refundAdv(G.job, 'The contract lapsed.'); const emp = W.factions[G.job.employer]; if (emp && !G.job.own && !G.job.self) A.L(emp.name, FN).trust -= .4; feed(`You let the contract lapse: ${G.job.title}.`, 'bad'); G.job = null; G.dest = null; }
    }
    function quit(m, why) { G.men = G.men.filter(x => x !== m); const top = G.feed[0], Q = G.quitLine; if (RV >= 3 && Q && Q.e === top && Q.why === why && Q.T === G.T) { Q.names.push(m.name); top.text = `${Q.names.slice(0, -1).join(', ')} and ${Q.names[Q.names.length - 1]} ${why}.`; return; } feed(`${m.name} ${why}.`, 'bad'); if (RV >= 3) G.quitLine = { e: G.feed[0], why, T: G.T, names: [m.name] }; }

    function collectNews() {
      const fresh = W.facts.slice(G.lastFact); G.lastFact = W.facts.length;
      const ours = f => f.fac === FN || f.tfac === FN || f.actor === G.cap || f.target === G.cap || (P(f.target) && P(f.target).faction === FN);
      const shown = [];
      for (const f of fresh) { if (f.verb === 'companyDeed') continue; if (!ours(f) && ((f.size || 0) < 4 || f.quiet)) continue; const s = R(f); if (s) shown.push({ s, ours: ours(f) }); }
      for (const x of shown.slice(-7)) feed(x.s, x.ours ? 'ours' : 'world');
    }

    // ---- captain death and succession
    function checkCaptain(again) {
      const c = capP(); if (c && !c.died && !again) return;
      if (G.events.some(e => e.kind === 'heir')) return;
      if (!again) feed(`${c ? fullN(c) : 'The captain'} is dead.`, 'bad');
      const adult = p => p && !p.died && A.age(p) >= A.PEOPLES[p.people].adult;
      const kids = c ? c.children.map(P).filter(k => adult(k) && !k.captive && !k.menace) : [];
      const choices = kids.map(k => ({ label: `${fullN(k)}, ${A.age(k)}, ${k.sex === 'F' ? 'daughter' : 'son'}`, heir: k.id }));
      const lt = [...G.men].sort((a, b) => b.lvl - a.lvl || b.battles - a.battles)[0];
      if (lt) choices.push({ label: `${lt.name}, the company's best sword (level ${lt.lvl})`, lt: lt.id });
      for (const b of G.bands || []) choices.push({ label: `${b.capt.name}, captain of the band out in the field (level ${b.capt.lvl}); the band comes home`, bandlt: b.id });
      if (!choices.length) { G.over = true; G.state = 'over'; feed('No one is left to lead the company. It breaks up.', 'bad'); return; }
      G.events.push({ kind: 'heir', title: 'Who leads now?', text: `The company needs a captain. ${kids.length ? 'Your house has grown children; the company also has its veterans.' : 'There is no grown heir of the house. A veteran must take the command.'}`, choices });
    }
    function takeHeir(ch) {
      const f = pf$(); let n;
      if (ch.bandlt) { const b = (G.bands || []).find(x => x.id === ch.bandlt); if (b) { G.men.push(b.capt, ...b.men); G.bands = G.bands.filter(x => x !== b); ch = { lt: b.capt.id }; } }
      const okHeir = ch.heir && P(ch.heir) && !P(ch.heir).died && !P(ch.heir).captive && !P(ch.heir).menace;
      const okLt = ch.lt && G.men.some(x => x.id === ch.lt);
      if (!okHeir && !okLt) { feed('That choice is gone; the company must choose again.', 'bad'); checkCaptain(true); return; }
      if (ch.heir) { n = P(ch.heir); n.faction = FN; n.outlaw = false; }
      else { const m = G.men.find(x => x.id === ch.lt); G.men = G.men.filter(x => x !== m);
        n = A.makePerson({ people: m.people, faction: FN, place: G.at || nearestTown(G.pos).name, house: 'of the ' + short, sex: r() < .5 ? 'F' : 'M', born: W.year - A.PEOPLES[m.people].adult - 6 - Math.floor(r() * 10), name: m.name, role: 'head', coin: 0, estate: 0, retainers: 0 }); }
      const old = capP(); if (old) old.offices = old.offices.filter(o => o !== 'leader'); if (RV >= 6) capKitOff('new');
      G.cap = n.id; f.leader = n.id; n.offices.push('leader'); n.role = 'head';
      G.renown = Math.round(G.renown * (ch.heir ? .8 : .6)); G.generation = (G.generation || 1) + (ch.heir ? 1 : 0);
      if (ch.heir) G.milestones.heir = G.milestones.heir || when();
      feed(`${fullN(n)} takes command of ${cname}.`, 'good'); deed(`${fullN(n)} took command of ${cname}.`, 3);
    }

    // ---- offers that come to the company: marriage, land, revenge
    function maybeEvents() {
      const c = capP(); const f = pf$(); const queued = k => G.events.some(e => e.kind === k) || G.letters.some(e => e.kind === k);
      if (c && !c.spouse && !queued('marry') && G.renown >= 15 && A.age(c) < A.PEOPLES[c.people].life * .45 && r() < .18) {
        const cands = [];
        for (const fac of Object.values(W.factions).filter(x => !x.gone && x.name !== FN && x.places.length && (A.peek(x.name, FN).trust ?? 3) >= 4))
          for (const q of A.alive().filter(q => q.faction === fac.name && !q.spouse && q.sex !== c.sex && !q.offices.includes('leader') && !q.captive && !q.menace && !q.outlaw && A.age(q) >= A.PEOPLES[q.people].adult && A.age(q) < A.PEOPLES[q.people].life * .4)) cands.push({ q, fac });
        if (cands.length) { cands.sort((x, y) => opinion(y.q) - opinion(x.q)); const { q, fac } = cands[Math.floor(r() * Math.min(3, cands.length))];
          const head = familiesOf(fac).find(h => h.house === q.house); const hp = head && head.head && head.head.id !== q.id ? P(head.head.id) : P(fac.leader); const dowry = 1000 + G.renown * 30;
          letter({ kind: 'marry', who: hp && hp.id, title: `A letter from ${hp ? fullN(hp) : fac.name}`, text: `${hp ? fullN(hp) : cap1(fac.name)}${hp && hp.id === fac.leader ? `, head of ${fac.name},` : `, of ${fac.name},`} offers ${fullN(q)} (${PEOPLE_NAME[q.people]}, ${A.age(q)}; ${temperament(q).join(', ') || 'little known of them'}) in marriage to the captain, with a dowry of ${money(dowry)}. It would bind your house to the ${q.house} family${hp && hp.house !== q.house ? '' : ''}.`,
            choices: [{ label: 'Accept', marry: q.id, fac: fac.name, dowry }, { label: 'Decline politely', no: true, cool: hp && hp.id }] }); }
      }
      if (!f.places.length && !queued('land') && (RV >= 18 && !LEGACY ? G.renown >= 120 && (G.rank || 0) >= 1 : G.renown >= 30)) {
        const pats = Object.values(W.factions).filter(x => !x.gone && x.name !== FN && x.places.length >= 2 && (A.peek(x.name, FN).trust ?? 3) >= 6 && (RV < 18 || LEGACY || ((G.deeds18 || {})[x.name] || 0) >= 1));
        if (pats.length && r() < .3) { const pat = pick(pats); const srt = [...pat.places].filter(x => x !== pat.places[0] && W.places[x] && isFinite(W.places[x].x)).sort((a, b) => W.places[a].size - W.places[b].size); const pn = (RV < 18 && G.renown >= 80 && srt.length > 1 ? srt[1] : srt[0]); if (pn) letter({ kind: 'land', who: pat.leader, title: `A letter from ${P(pat.leader) ? fullN(P(pat.leader)) : pat.name}`, text: `${cap1(pat.name)} have watched your company's work. They offer you ${pn} (about ${W.places[pn].size.toLocaleString('en-US')} people) to hold in their name. You would get its farms and taxes; they could call on your swords.`,
            choices: [{ label: `Take ${pn}`, land: pn, from: pat.name }, { label: 'Stay free (no land, no liege)', no: true }] }); }
      }
      owEvents(queued);
      if (!queued('revenge') && G.state === 'camp') { const foes = Object.values(W.factions).filter(x => !x.gone && x.name !== FN && x.places.length && (A.peek(x.name, FN).griev || 0) >= 6);
        if (foes.length && r() < .12) { const foe = pick(foes); const E = 6 + A.strength(foe) * .02; const bribe = Math.round(E * 150);
          G.events.push({ kind: 'revenge', title: 'Old debts', text: `Men of ${foe.name} have come looking for ${cname}. They hold a grudge over your past work against them. They will be on you by nightfall.`, choices: [{ label: 'Stand and fight', fight: foe.name, E }, { label: `Pay them off (${money(bribe)})`, pay: foe.name, E, bribe }, { label: 'Break camp and run (heart and renown fall)', run: foe.name }] }); } }
      for (const sw of guilds().filter(x => x.kind === 'swords' && (x.members || []).length > 4)) {
        if (!queued('poach') && G.men.length > 6 && r() < .06) { const m = [...G.men].sort((a, b) => b.lvl - a.lvl)[0]; if (m && m.lvl >= 2) { const bribe = Math.round(wageDay(m) * 30);
          G.events.push({ kind: 'poach', title: `${cap1(sw.name)} want ${m.name}`, text: `${cap1(sw.name)} have offered ${m.name} (level ${m.lvl}) better pay to leave you. Match it with a purse of ${money(bribe)}, or let him go.`, choices: [{ label: `Pay ${m.name} ${money(bribe)} to stay`, keep: m.id, bribe }, { label: `Let ${m.name} go`, lose: m.id, to: sw.name }] }); } }
        if (!queued('duel') && G.renown >= 20 && r() < .04) { const champ = sw.head && P(sw.head) ? fullN(P(sw.head)) : `the captain of ${sw.name}`;
          G.events.push({ kind: 'duel', title: 'A challenge', text: `${champ} of ${sw.name} says your company is all name and no steel, and challenges your captain to fight it out before witnesses. If you refuse, the story goes round the taverns.`, choices: [{ label: 'Accept the challenge (win or lose renown)', duel: sw.name }, { label: 'Refuse (renown falls a little)', noduel: sw.name }] }); }
      }
      if (G.owed > 0 && G.men.length) feed(`The company is owed ${money(G.owed)} in back pay. The men have families to send money to. Take paying work soon, or some will start to leave.`, 'bad');
    }
    function letter(L) { L.id = 'L' + G.nid++; L.came = when(); G.letters.push(L); feed(`${L.title}. (Read it under House.)`, 'ours'); }
    function answer(id, i) { const L = G.letters.find(x => x.id === id); if (!L) return; const ch = L.choices[i]; if (!ch) return; G.letters = G.letters.filter(x => x !== L); if (ch.cool) warm(P(ch.cool), -1); resolveEvent(L, ch); }
    function resolveEvent(ev, ch) {
      if (ev.kind === 'heir') return takeHeir(ch);
      if (ev.kind === 'due') return;
      if (ev.kind === 'story') return storyLetter(ev, ch);
      if (ev.kind === 'taken') return takenResolve(ev, ch);
      if (ev.kind === 'r26') return r26Resolve(ev, ch);
      if (ch.no) return;
      if (ch.due) return dueChoose(ch.due, ch.how);
      if (ch.loan) return loanChoose(ch.loan, ch.how);
      const c = capP(), f = pf$();
      if (ch.agents) { const m = (W.menaces || []).find(x => x.id === ch.agents); const p = P(ch.agents); if (G.state !== 'camp' || !m || !p) return; return startBattle({ kind: 'revenge', title: `Men of ${fullN(p)}`, enemy: 'men', E: ch.E, place: G.at, agents: ch.agents, pay: 0 }, `the men of ${fullN(p)}`); }
      if (ch.agentsRun) { G.morale = clamp(G.morale - 6, 0, 100); feed('The company slipped away in the dark. They will try again.', 'company'); return; }
      if (ch.owPay) { if (!f.liege || !W.factions[f.liege] || W.factions[f.liege].gone) return; if (f.coin < ch.owPay) { feed('You could not raise the coin. Your liege takes it as a refusal.', 'bad'); G.lstep = 2; const lg = W.factions[f.liege]; if (lg) liegeTakeBack(lg); G.lstep = 3; return; } f.coin -= ch.owPay; book(-ch.owPay, 'Amends to ' + f.liege); if (W.factions[f.liege]) W.factions[f.liege].coin += ch.owPay; feed(`You paid the amends. ${cap1(f.liege)} are satisfied, for now.`, 'company'); return; }
      if (ch.owMan) { if (!f.liege) return; const m = G.men.find(x => x.id === ch.owMan) || scapegoat(); if (!m) { const lg = W.factions[f.liege]; if (lg && !lg.gone) { G.lstep = 3; liegeTakeBack(lg); } return; } quit(m, `was handed over to ${f.liege} to answer for the company's broken terms`); G.morale = clamp(G.morale - 15, 0, 100); for (const x of G.men) if (r() < .1 && x.uq == null) { quit(x, 'left the company, sickened that it gave up one of its own'); break; } feed(`${cap1(f.liege)} accept ${m.name}. The men speak of little else for days.`, 'bad'); return; }
      if (ch.owRefuse) { const lg = f.liege && W.factions[f.liege]; if (lg && !lg.gone) { G.lstep = 3; liegeTakeBack(lg); } return; }
      if (ch.fight) { if (G.state !== 'camp') { feed(`Men sent by ${ch.fight} came looking for the company, found it busy and left. They will be back.`, 'company'); return; } startBattle({ kind: 'revenge', title: ch.coal ? 'The league\'s host' : `Revenge of ${ch.fight.replace(/^the /, '')}`, enemy: 'men', E: ch.E, place: G.at, foeFac: ch.fight, coal: ch.coal, pay: 0 }, ch.coal ? 'the league\'s host' : `the men of ${ch.fight}`); return; }
      if (ch.pay) { if (f.coin >= ch.bribe) { f.coin -= ch.bribe; W.factions[ch.pay].coin += ch.bribe; A.L(ch.pay, FN).griev = Math.max(0, A.L(ch.pay, FN).griev - 3); if (ch.coal) { const c = (G.coals || []).find(x => x.id === ch.coal); if (c && c.live) { c.live = false; c.ended = G.T; for (const mm of c.members) A.L(mm, FN).griev = Math.max(0, A.L(mm, FN).griev - 4); noto(FN).fear *= .6; feed(`You paid ${money(ch.bribe)} in amends, and the league against you broke up.`, 'company'); return; } } feed(`You paid ${ch.pay} ${money(ch.bribe)} to settle the grudge.`, 'company'); return; }
        if (G.state !== 'camp') { feed(`You could not raise the coin for ${ch.pay}. Their men found the company busy and left, for now.`, 'bad'); return; } feed('You could not raise the coin. They attack.', 'bad'); return startBattle({ kind: 'revenge', title: `Revenge of ${ch.pay.replace(/^the /, '')}`, enemy: 'men', E: ch.E, place: G.at, foeFac: ch.pay, pay: 0 }, `the men of ${ch.pay}`); }
      if (ch.run) { G.morale = clamp(G.morale - 10, 0, 100); fame(-3); for (const m of G.men.filter(() => r() < .15)) if (m.wound < 2) m.wound++; feed(`The company slipped away from the men of ${ch.run} in the dark, leaving some kit behind.`, 'bad'); return; }
      if (ch.hold) { const { pn, kind, o } = ch.hold; if (pf$().places.includes(pn)) runMatter(pn, { title: ev.title || kind, opts: [o] }, o, capP()); return; }
      if (ch.marshal) { G.realmRank = 'marshal'; fame(10); feed(`You took the marshal's staff of ${ch.marshal}.`, 'good'); deed(`${fullN(capP())} of ${cname} became Marshal of ${ch.marshal}.`, 5); return; }
      if (ch.host) { G.host = { foe: ch.host, liege: ch.liege, until: G.T + 91 }; if (G.at) delete G.boards[G.at]; feed(`You will march to ${ch.liege}'s host against ${ch.host}. The muster is on the job board. It pays half wages, and your liege will remember that you came.`, 'company'); return; }
      if (ch.send) { const n = Math.min(ch.send, Math.max(0, G.men.length - 2)); const away = [...G.men].filter(m => m.wound === 0).sort((a, b) => a.lvl - b.lvl).slice(0, n); G.men = G.men.filter(m => !away.includes(m)); G.away = (G.away || []).concat(away.map(m => ({ m, back: G.T + SEASON_DAYS }))); A.L(ch.liege, FN).trust += 1; warm(P(W.factions[ch.liege].leader), 2); feed(`${n} swords marched off to serve ${ch.liege} for a season.`, 'company'); return; }
      if (ch.scutage) { if (f.coin >= ch.scutage) { f.coin -= ch.scutage; W.factions[ch.liege].coin += ch.scutage; feed(`You paid ${ch.liege} ${money(ch.scutage)} instead of swords.`); } else { A.L(ch.liege, FN).trust -= 1.5; feed(`You could not raise the coin; ${ch.liege} take it as a refusal.`, 'bad'); } return; }
      if (ch.refuse) { G.refusals = (G.refusals || []).filter(t => G.T - t < 728).concat([G.T]); if (G.refusals.length >= 2 && f.places.length) { const lg = W.factions[ch.refuse]; const pn = f.places[0]; A.giveLand(f, lg, pn, 'revoked'); f.liege = null; G.refusals = []; feed(`${cap1(ch.refuse)} took ${pn} back from you, because you refused their call twice.`, 'bad'); deed(`${cap1(ch.refuse)} took ${pn} back from ${cname} after the company twice refused their call.`, 4); return; }
        A.L(ch.refuse, FN).trust -= 2; A.L(ch.refuse, FN).griev += 1.5; warm(P(W.factions[ch.refuse].leader), -3); feed(`You refused ${ch.refuse}. They will not forget it.`, 'bad'); return; }
      if (ch.keep) { if (f.coin >= ch.bribe) { f.coin -= ch.bribe; feed(`You paid to keep ${(G.men.find(m => m.id === ch.keep) || {}).name || 'your sword'}.`); } else { const m = G.men.find(x => x.id === ch.keep); if (m) quit(m, 'left for better pay; you could not match it'); } return; }
      if (ch.lose) { const m = G.men.find(x => x.id === ch.lose); if (m) quit(m, `went over to ${ch.to}`); return; }
      if (ch.duel) { const sw = guilds().find(x => x.name === ch.duel); const odds = clamp(.35 + .07 * capLvl() + (has('brute') ? .05 : 0), .2, .8);
        if (r() < odds) { fame(8); if (sw) gwarm(sw, -2); feed(`Your captain beat the champion of ${ch.duel} before half the town. The story goes round in your favour.`, 'good'); deed(`${fullN(capP())} of ${cname} beat the champion of ${ch.duel} in a fight before witnesses.`, 3); }
        else { fame(-4); G.morale = clamp(G.morale - 8, 0, 100); feed(`Your captain lost to the champion of ${ch.duel}, and took a beating. People will talk about it for a while.`, 'bad'); if (r() < .04) A.kill(capP(), 'duel'); }
        return; }
      if (ch.noduel) { fame(-3); feed(`You refused ${ch.noduel}'s challenge. In the taverns they say your captain was afraid.`, 'company'); return; }
      if (ch.marry) { const q = P(ch.marry); if (!q || q.died || q.spouse || !c || c.spouse || q.sex === c.sex || q.faction !== ch.fac) { feed('The match fell through before the wedding.', 'bad'); return; }
        c.spouse = q.id; q.spouse = c.id; q.faction = FN; q.place = c.place; A.L(ch.fac, FN).trust += 1.5; A.L(FN, ch.fac).trust += 1.5; for (const x of A.alive().filter(x => x.faction === ch.fac && x.house === q.house)) warm(x, 3);
        const from = W.factions[ch.fac]; const d = Math.min(ch.dowry, Math.max(0, from.coin)); from.coin -= d; f.coin += d; fame(5);
        feed(`${fullN(c)} married ${fullN(q)} of ${ch.fac}. The dowry: ${money(d)}.`, 'good'); deed(`${fullN(c)} of ${cname} married ${fullN(q)} of ${ch.fac}.`, 4);
        G.milestones.married = G.milestones.married || when(); }
      if (ch.land) { const from = W.factions[ch.from]; if (!from || !from.places.includes(ch.land) || f.places.length) { feed('The grant came to nothing; the town changed hands first.', 'bad'); return; }
        A.giveLand(from, f, ch.land, 'grant'); f.grain = Math.max(f.grain, W.places[ch.land].size * 3); f.liege = from.name; fame(10); A.L(from.name, FN).trust += 1;
        if (OW()) { G.terms = liegeTerms(from); G.lstep = 0; G.breaches = []; feed(`${G.terms.ruler || cap1(from.name)} set out the terms you swore to: ${termsText(G.terms).join('; ')}. Break them and ${from.name} will answer.`, 'company'); }
        feed(`${cap1(from.name)} granted ${ch.land} to ${fullN(c)} and ${cname}. You hold land now; its taxes come to you each season.`, 'good'); deed(`${cap1(from.name)} granted ${ch.land} to ${fullN(c)} of ${cname}, to hold in their name.`, 5);
        G.milestones.land = G.milestones.land || when(); }
    }

    // ==== WRITING: plain sentences built from the world's own record ====
    // Variants are chosen by a hash of the job, place or speaker, never by the game's dice, so the
    // words can change without changing what the dice roll (saves still replay the same).
    const NUMW = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
    function vpick(key, arr, off) { if (!arr || !arr.length) return ''; return arr[(Math.floor(h01(key, 'v') * arr.length) + (off || 0)) % arr.length]; }
    const sname = fn => String(fn || '').replace(/^the /, '');
    const fname = p => p ? String(p.name || '').split(' ')[0] : 'They';
    const sent = s => { s = String(s || '').trim(); return !s ? '' : /[.!?”"]$/.test(s) ? s : s + '.'; };
    const joinS = (...a) => a.map(sent).filter(Boolean).join(' ');
    // "this spring", "last autumn", "two years ago", "in 391"
    function agoText(y, s) { const sn = s && SEASON[s] ? SEASON[s].toLowerCase() : null; const d = (W.year * 4 + W.season) - (y * 4 + (s || 0));
      if (sn && d === 0) return `this ${sn}`; if (sn && d > 0 && d < 4) return `last ${sn}`;
      const n = W.year - y; return n <= 0 ? 'earlier this year' : n === 1 ? 'last year' : n <= 6 ? `${NUMW[n]} years ago` : `in ${y}`; }
    // put the time on a sentence from the history: "Last autumn, the Lines of Honelo drove off..."
    function withWhen(t, y, s) { t = sent(t); if (!t) return ''; const w = agoText(y, s);
      if (/^(The|At|In|A|An|On|Near) /.test(t) && !/^In \d/.test(t) && !(/^in /.test(w) && /^In /.test(t))) return `${cap1(w)}, ${t.charAt(0).toLowerCase()}${t.slice(1)}`;
      return `${t} That was ${w}.`; }
    const recentFact = (pred, yrs) => { for (let i = W.facts.length - 1; i >= 0; i--) { const f = W.facts[i]; if (f.y < W.year - (yrs || 8)) break; if (f.verb !== 'companyDeed' && pred(f) && R(f)) return f; } return null; };
    const HARMV = /^(raid|raided|raidFail|plunder|plunderFail|cattleRaid|cattleRaidFail|theft|incident|holdBurn|capture|captureFail|attackFail|killOpen|placeTaken|siegeFailed|withhold|menaceRaid|menaceBeasts|menaceSmuggle|menaceKidnap|menaceCruelty|menaceBarrow|guildCrime|sacredSlain|banditRaid|objectStolen|objectTheftFailed|palaceBlow|customsQuarrel)$/;
    const harmedBy = (victim, culprit) => f => f.vis !== 'hidden' && HARMV.test(f.verb) && (f.tfac === victim || f.harmFaction === victim) && (!culprit || f.fac === culprit || f.byFac === culprit);
    function causeLine(victim, culprit, yrs) { if (!culprit) return ''; const f = recentFact(harmedBy(victim, culprit), yrs || 8); return f ? withWhen(R(f), f.y, f.s) : ''; }
    function foesOf(fn) { const out = {}; for (const [k, l] of Object.entries(W.links)) { if ((l.griev || 0) < 3) continue; const [a, b] = k.split('|'); const o = a === fn ? b : b === fn ? a : null;
        if (!o || o === FN || !W.factions[o] || W.factions[o].gone) continue; out[o] = Math.max(out[o] || 0, l.griev); }
      return Object.entries(out).sort((x, y) => y[1] - x[1]).map(x => x[0]); }
    // who a house is, in two plain sentences: people, land, leader, quarrels
    function houseIntro(fn) { const f = W.factions[fn]; if (!f || f.gone || fn === FN) return '';
      const pe = PEOPLE_NAME[f.people] || f.people; const pl = (f.places || []).filter(pn => W.places[pn]); const extra = pl.length - 3;
      const land = pl.length ? `hold ${pl.length === 1 ? 'the town of ' : ''}${andList(pl.slice(0, 3))}${extra > 0 ? ` and ${NUMW[Math.min(12, extra)]} other town${extra > 1 ? 's' : ''}` : ''}` : 'hold no land of their own';
      const foes = foesOf(fn).slice(0, 2); const lead = P(f.leader);
      return `${cap1(fn)} are a ${pe} house. They ${land}${lead && !lead.died ? `, and ${fullN(lead)} leads them` : ''}. ${foes.length ? `They are at odds with ${andList(foes)}.` : 'They have no open quarrel with anyone just now.'}`; }
    const TRAIT_PH = { 'keeps their word': 'keeps their word', 'slippery with promises': 'is slippery with promises', merciful: 'is merciful', hard: 'is hard on people', 'family first': 'puts family first', 'wary of outsiders': 'is wary of outsiders', 'open to strangers': 'is open with strangers', devout: 'is devout', 'a stickler for law': 'is a stickler for the law', 'fair-minded': 'is fair-minded', 'mild-tempered': 'is mild-tempered', 'quick to anger': 'is quick to anger', cold: 'is cold', wary: 'is cautious', sharp: 'has a sharp tongue' };
    // who the person giving the job is
    function personIntro(p) { if (!p) return ''; const f = W.factions[p.faction]; const fn = p.faction;
      const role = f && f.leader === p.id ? `the head of ${fn}` : f && f.heir === p.id ? `the heir of ${fn}` : f && (f.council || []).includes(p.id) ? `head of the ${p.house} family and sits on the council of ${fn}` : p.role === 'head' && p.house ? `head of the ${p.house} family of ${fn}` : `one of ${fn}`;
      const tr = [...new Set(temperament(p))].map(t => TRAIT_PH[t] || (/^(is|keeps|puts) /.test(t) ? t : 'is ' + t));
      return `${fullN(p)} is ${role}.${tr.length ? ` People say ${fname(p)} ${andList(tr)}.` : ''}`; }

    // ---- voices: how a speaker's people, standing and temper shape what they say
    // Roduro: slow and measured, think in land and long memory. Qotiro: short, loud, honour first.
    // Horaro: calm and indirect, would rather not push. Ṭaḍoro: talkative, think in reputation and reasons.
    const PE4 = pe => ({ Roduro: 0, Qotiro: 1, Horaro: 2, Tadoro: 3, 'Ṭaḍoro': 3 })[pe] ?? 0;
    function voiceOf(p) { if (!p) return { i: 0, rank: 'common', tr: [] }; const f = W.factions[p.faction];
      const rank = f && f.leader === p.id ? 'lord' : f && ((f.council || []).includes(p.id) || p.role === 'head') ? 'family' : 'common';
      return { i: PE4(p.people), rank, tr: temperament(p) }; }
    const US = { lord: 'my house', family: 'my family', common: 'my people' };
    const SAY = { // [Roduro, Qotiro, Horaro, Ṭaḍoro]; u = "my house" etc., x = the other side
      raid: (u, x) => [[`${cap1(u)} has not forgotten what ${x} did to us. Burn their outlying farms, carry off what you can, and let them feel it for a season.`, `We have asked ${x} for redress, and asked again. They would not give it. Take it from their farms instead.`, `${cap1(x)} have taken from us for years. For one season, I want them to know how that feels.`], `They wronged us and laughed about it. Hit them hard, take what you can carry, and be gone before help comes.`, `We would rather not be seen doing this ourselves. Take what you can from their farms and leave before their riders come.`, `When people hear that ${x} lost their stores, they will think twice before crossing us again. Take what you can carry, and don't linger.`],
      war: (u, x) => [[`Stand where you are put, and hold. Our own levies will be beside you, and I would not have them watch hired swords run.`, `This war with ${x} has gone on too long. One good battle could end it. Help us win it.`], `This is a real battle against ${x}. Stand in the line and do not run. That is all I ask of you.`, `We do not go to war often. When we do, we pay for people who will stand. Please stand.`, `A battle won is worth more than the ground it is fought on, because people talk about it for years. Help us win this one.`],
      beast: () => [[`It has been taking from us for too long. Kill it, or drive it so far off that it forgets the way back.`, `My people are afraid to go out to the fields. I cannot ask them to keep living like that.`], `Kill it. Bring me something to prove it.`, `We hoped it would move on by itself. It has not. Please deal with it.`, `Every week it stays, fewer carts come to our market and more people leave. Kill it, and I will make sure everyone knows who did.`],
      outlaw: (u, x) => [`${x} has done harm here for long enough. ${cap1(u)} wants it stopped, one way or another.`, `I want ${x} brought down. Alive if they yield, dead if they don't.`, `${x} will not stop on their own. We asked. Now we are paying you.`, `As long as ${x} goes free, people say we cannot keep order in our own country. Bring them in and that talk stops.`],
      rescue: (u, x, h = PRO_THEY) => [`${h.He} ${h.is} one of ours, and strangers are holding ${h.him}. Bring ${h.him} home.`, `They took one of ours. That shames all of us. Get ${h.him} back.`, `We could pay what they ask, but then they would only do it again. Bring ${h.him} home quietly.`, `If we pay, everyone learns that taking our people is good business. Bring ${h.him} home instead, and quietly.`],
      stealth: (u) => [`It belongs to ${u}, and it has been in the wrong hands for too long. Do this quietly.`, `Get in, get it done, get out. If you are caught, you do not know me.`, `Do it quietly. If it is done well, no one has to be hurt.`, `Quietly, please. If my name comes up, I never met you, and I will say so to anyone who asks.`],
      feud: () => [`My family has been wronged, and the house will not settle it for us. Break their hired swords.`, `They insulted my family in front of the whole house. Break their swords and they will think again.`, `I would rather the rest of the house never hears of this. Break their hired swords quietly, and it ends there.`, `This is about whose word the house listens to. Take away their swords and they lose that argument.`],
      enforce: (u, x) => [`The arbiter ruled for us. A ruling that no one enforces is worth nothing.`, `They defied the ruling. Make them obey it.`, `We went to the arbiter so that no one would have to fight. ${cap1(x)} have left us no other way.`, `Everyone knows the ruling went our way. If ${x} get away with ignoring it, no ruling means anything any more.`],
      road: () => [[`Get the carts there whole. That is all I am paying for.`, `People there are counting on what is in those carts. Get it to them.`], `Get them there. Don't lose a single cart.`, `The carts matter more than speed. Look after them, please.`, `What is in those carts is already promised to buyers. Get it there and I keep my good name.`],
      camp: () => [`We have no walls and no lord to call on. Keep watch tonight, and stop whatever comes before it reaches the tents.`, `They come at night. Stand with us and stop them.`, `We have nowhere else to go. Please keep watch with us.`, `We can't pay much. But we will remember who helped us when no one else would, and we will tell people.`],
      rivalco: (u, x) => [`${x} sell their swords to people who wish us harm. Break them.`, `${x} fight for our enemies. Beat them and they stop.`, `If ${x} lose a fight, they will lose their buyers. We only need them to lose.`, `A sword company that loses is a company nobody hires. Make them lose.`],
      men: () => [[`They think no one will come for them. Show them they are wrong.`, `This has gone on long enough. My people should not have to live with it.`], `They think we are weak. Prove them wrong.`, `We would like it to stop. We are paying you so that it does.`, `People are watching to see what we do about this. Do it well.`],
    };
    const GUILD_SAY = { // guilds and lenders have no single face here; they speak as an organisation
      working: c => c.enemy === 'beast' ? [`Keep whatever comes out of the dark away from the circle until the working is done.`, `The working will draw things out of the wild. Keep them off the circle until we finish.`] : [`Some people want this working stopped. Keep them away from the circle until it is done.`, `There are people who would break the circle if they could. Do not let them near it.`],
      smuggle: () => [`Keep the crates out of sight and your mouths shut. That is the job.`, `Nobody opens the crates and nobody talks to toll-men. Get them there.`],
      warehouse: () => [`Hurt them where they keep their goods. Take what you like, break the rest.`, `We want them to wake up and find the store empty. How you do it is your business.`],
      debt: () => [`They have owed this for years, and they have stopped pretending they will pay. Collect it.`, `The debt is years late. Get what you can out of them; your cut is fair.`],
    };
    const TEMPER_SAY = { // one short sentence from the speaker's character, if they have one that fits (a few wordings each)
      'keeps their word': () => ['You will be paid in full. I keep my word.', 'What I promise, I pay.'],
      'slippery with promises': () => ['We can talk about the rest of the money when it is done.', 'The pay we can settle afterwards.'],
      merciful: fam => ['men', 'war', 'stealth'].includes(fam) ? ['Kill no more of them than you have to.', 'I want it stopped, not a slaughter.'] : null,
      hard: fam => ['men', 'war'].includes(fam) ? ['Do not spare them.', 'I want them to remember it.'] : null,
      'wary of outsiders': () => ['I do not like hiring strangers. Do not make me sorry I did.', 'I do not know you, and I am trusting you anyway.', 'You are not from here, so I will be watching how this goes.'],
      'quick to anger': () => ['And I want it done soon.', 'Do not keep me waiting.'],
      cold: () => ['Report to me when it is finished. Nothing else.', 'Come back when it is done.'],
      sharp: () => ['And do not waste my time with excuses.', null],
      wary: fam => fam === 'war' ? ['Go carefully. A slow win is better than a quick loss.', null, null] : null,
      'family first': (fam, k) => k === 'rescue' || k === 'feud' ? ['Family comes before everything else.'] : null,
      'fair-minded': fam => fam === 'men' || fam === 'stealth' ? ['They brought this on themselves.'] : null,
    };
    const ROAD_CARGO = { // what the giver says when the load is not ordinary trade goods
      'a family moving house': [`Everything that family owns is in those carts. Get them and their things there whole.`, `They cannot afford to lose even one cart. See them safely to their new house.`],
      "the pilgrims' carts": [`They are old and sick, and they cannot defend themselves. See that they reach the shrines.`, `Nobody should rob pilgrims, but people do. Stay close to their carts the whole way.`],
      'a strongbox of tax coin': [`Every robber on the road will know what is in that box. Do not let it out of your sight.`, `If that box goes missing, I am the one who answers for it. Get it there.`],
      'a bride and her wedding chest': [`Get her there safe, and the chest with her. Her family will not forgive anything less.`, `She is to be married when she arrives. I want her there unharmed, and her dowry with her.`] };
    const SAYKEY = c => c.kind === 'raid' ? 'raid' : c.kind === 'war' ? 'war' : c.kind === 'beast' || c.kind === 'hunt' ? 'beast' : ['menace', 'bounty', 'manhunt'].includes(c.kind) ? 'outlaw' : c.kind === 'rescue' ? 'rescue' : ['relic', 'heist'].includes(c.kind) ? 'stealth' : c.kind === 'feud' ? 'feud' : c.kind === 'enforce' ? 'enforce' : c.kind === 'escort' ? 'road' : c.kind === 'camp' ? 'camp' : c.kind === 'rivalco' ? 'rivalco' : c.enemy === 'beast' ? 'beast' : 'men';
    function briefSay(c, g) { const fam = FAMILY(c);
      if (!g) { const gs = GUILD_SAY[c.kind]; if (gs) return vpick(c.id, gs(c)); const ef = c.employer && W.factions[c.employer]; if (!ef || !SAY[SAYKEY(c)]) return null; const cp0 = c.kind === 'rescue' && P(c.captive); const a = SAY[SAYKEY(c)]('our house', c.target || 'them', cp0 ? pro(cp0) : undefined)[PE4(ef.people)]; const rc0 = SAYKEY(c) === 'road' && ROAD_CARGO[c.cargo]; return rc0 ? vpick(c.id + 'cg', rc0) : Array.isArray(a) ? vpick(c.id, a) : a; }
      const v = voiceOf(g); const k = SAYKEY(c); const x = c.kind === 'feud' ? `the ${c.rivalHouse} family` : c.kind === 'rivalco' ? cap1(c.guildRival) : ['menace', 'bounty'].includes(c.kind) && P(c.menace || c.target) ? fullN(P(c.menace || c.target)) : c.target || c.foeFac || 'them';
      const cap = c.kind === 'rescue' && P(c.captive); let s = SAY[k](US[v.rank], x, cap ? pro(cap) : undefined)[v.i]; const rel = cap && relOf(cap, g);
      if (k === 'road' && ROAD_CARGO[c.cargo]) s = vpick(g.id + c.id + 'cg', ROAD_CARGO[c.cargo]);
      if (rel) s = `${cap1(fname(cap))} is my ${rel}. ` + (Array.isArray(s) ? vpick(g.id + c.id, s) : s);
      if (Array.isArray(s)) s = vpick(g.id + c.id, s);
      const ts = v.tr.map(tr => TEMPER_SAY[tr] && TEMPER_SAY[tr](fam, c.kind)).find(Boolean); const t = ts && vpick(g.id + 't' + c.id, ts); if (t) s += ' ' + t;
      return s; }
    const NOMORE = [`I have told you everything my house knows. I will not guess at the rest.`, `That is all. I don't know any more.`, `I am sorry. I don't know more than that.`, `If I knew more I would tell you; it would be in my interest. I don't.`];
    const THANKS = [['I will not forget this, and neither will my house.', 'You did what you said you would. That is rarer than it should be.', 'Come to me first the next time there is work.', 'Good. Now my people can sleep at night.'],
      ['Well fought. I will tell everyone.', 'They said you were worth the coin. They were right.', 'Next time there is work, you come to me first.', 'Good. That is answered, then.'],
      ['Thank you. That is a weight off all of us.', 'That went better than I hoped. Thank you.', 'If there is more work, I will send for you.', 'Good. Now my people can sleep at night.'],
      ['People will hear about this, and they will hear it from me.', 'They said you were worth the coin. They were right, and I will say so.', 'Come to me first next time. I like dealing with people who deliver.', 'Good. That will change what people say about us.']];
    const HALF = ['Half a job gets half the trust. Remember that.', 'Half a job. I expected better of you.', 'It is not what we hoped for. We will pay what is fair.', 'Half a job, half the pay. People will ask me why, and I will have to tell them.'];
    const FEUD_WHY = { 'the seat': 'who should lead the house', 'the heir': 'who should be the next heir', 'a broken betrothal': 'a broken promise of marriage', 'a death at a feast': 'a death at a feast', 'the council seats': 'seats on the house council' };
    const whyPlain = w => FEUD_WHY[w] || w;
    // a stranger met on the road, a sword of the company: lines in four voices [Roduro, Qotiro, Horaro, Ṭaḍoro]
    const ROAD_SAY = {
      croft: [`It came at dusk, down from the hill. I have kept herds here all my life and never seen anything that size.`, `It came at dusk, from the hill. Huge. I couldn't stop it.`, `It came at dusk, from the hill side. There was nothing I could do, so I hid.`, `It came at dusk, from the hill. I have heard stories about it for years, and none of them said it was this big.`],
      news: [`It took a whole herd two nights back. It has never come this close to the road before.`, `Two nights back it took a whole herd, right by the road. Watch yourselves.`, `It took a herd two nights ago, near here. You may want to be careful.`, `Two nights back it took a whole herd, and everyone at the inn is talking about it. It has never come this near the road.`],
      fled: [`They took the grain, the herd and the cart. Our family worked that farm for a long time. We are walking to my sister's.`, `They took everything: grain, herd, cart. If I had a sword I would go back.`, `They took the grain and the cart. We did not argue with them. We are going to my sister's.`, `They took the grain, the herd and the cart. Tell people what they did, will you? Someone should.`],
      deserter: [`I was with them a year. Pay me, and I will tell you how many there are and where they sleep.`, `I rode with them a year and I'm done with them. Pay me and I'll tell you everything.`, `I left them. I would like some coin for what I know, if you will pay it.`, `A year with them, and I kept count of everything: how many, where they sleep, who matters. It is yours for a price.`],
      servant: [`The watch at my master's house? Lazy, most nights. Buy me another and I will tell you more.`, `The watch? Lazy. Another drink and I'll tell you.`, `The guards are not careful. I could tell you more, if you bought me another.`, `I could tell you a great deal about the watch at my master's house. It is thirsty work, telling.`],
      straggler: [`Their left side is all new levies. They broke the last time anyone pushed them hard.`, `Their left is new levies. Push them and they run. I've seen it.`, `Their left side is young levies. They gave way the last time.`, `Ask anyone in the host: their left is all new levies, and they broke the last time they were pushed.`],
      axle: [`The axle has split clean through. I can mend it, but not quickly.`, `Axle's split. I can fix it. Not fast.`, `The axle is broken. I can mend it, if we stop for the day.`, `Split clean through. I can mend it, but it will take the rest of the day, and I will want a hand.`],
    };
    const SWORD_SAY = { // night-before lines by trait, in the sword's own people's voice
      steady: [[`Sleep. Tomorrow comes whether you worry or not.`, `I have stood in worse places than this. We hold, and it ends.`, `Check your straps, eat something, and sleep. That is all there is to do tonight.`], `Sleep. We will be ready.`, `Rest if you can. Worrying will not change the morning.`, `I have seen a lot of nights like this, and most ended well. Sleep.`],
      brute: [`It will be short tomorrow. I will see to that.`, [`Tomorrow I break the first one who stands in front of me.`, `Put me at the front. I want to be first in.`], `I will go in first. It will be over quickly.`, `Tomorrow night you can tell everyone how short the fight was. I will give you the story.`],
      scout: [`I walked the ground before dark. There is a dip on the left where we can come in unseen.`, [`There's a dip on the left. We go in there and they never see us.`, `I counted their fires. Fewer than they want us to think.`], [`I went and looked. There is low ground on the left. We could use it.`, `They have one path out. I would put someone on it.`], `I went over the ground before dark: a dip on the left, a bad slope on the right. Keep to the left.`],
      medic: [`I have the bandages ready. Try not to need them.`, `Bleed if you must. I will stitch you.`, `I have laid everything out for the wounded. I hope I won't need it.`, [`Bandages, needles and spirits, all counted. Bring me small cuts, if you can.`, `If someone goes down tomorrow, shout for me and keep them still until I get there.`]],
      archer: [`Give me a clear line and I will thin them before you close.`, `Give me a clear shot. I will drop three before they reach us.`, `If I have a clear line, I can thin them out before you close with them.`, `Twenty arrows. With a clear line, most of them will find someone.`],
      mage: [`Something is listening out there. I will keep it off us.`, `Something is out there. Let it come. My ward will hold.`, `There is something out there. I will keep a ward over the camp tonight.`, `I can feel something out there, watching. The ward will keep it off us; I have done this before.`],
      knife: [`The best fights are the ones the other side never knew they were in.`, `Let me go in first. Most of them will never wake.`, `If we are quiet enough, there may not need to be much of a fight.`, `The best fights are the ones the other side never knew they were in. I can arrange that for you.`],
      oath: [`I have done this thirty times. The night before is always the worst part.`, `Thirty fights, and I never ran once. Nobody runs tomorrow.`, `I have done this many times. The night before is the hardest part. It passes.`, `Thirty fights, and I remember every one. The night before is the worst. Tomorrow will be easier.`],
    };

    // ---- job descriptions: what is happening, who is hurt or at risk, why it matters now
    const KILLV = /beastKill|beastOnRoad|beastFed|beastTurned|sacredSlain/;
    function beastText(b, emp, own, key) { const nm = b.name || b.kind; const Nm = cap1(nm); const def = b.def || {};
      const f = recentFact(x => x.beastId === b.id || (x.beast && x.beast === b.name && KILLV.test(x.verb)), 6); const cause = f ? withWhen(R(f), f.y, f.s) : '';
      const toll = !b.toll ? '' : b.toll <= 12 ? `It has killed ${NUMW[Math.round(b.toll)]} ${Math.round(b.toll) === 1 ? 'person' : 'people'} since it first came.` : `People say it has killed about ${Math.round(b.toll).toLocaleString('en-US')} people since it first came.`;
      const pay = own ? 'It is your own land, so no one will pay you, but your people need it gone.' : vpick(key + 'p', [`${cap1(emp)} will pay to be rid of it.`, `${cap1(emp)} have had enough, and will pay whoever kills it.`, `${cap1(emp)} are offering good coin to anyone who can end it.`]);
      return vpick(key, [joinS(`${Nm} has made its lair near ${b.lair}`, cause || toll, pay),
        joinS(def.text ? `${Nm} is ${def.text}` : `${Nm} has its lair near ${b.lair}`, def.text ? `It lairs near ${b.lair}, and the farms there live in fear` : '', cause, pay),
        joinS(`The farms around ${b.lair} live in fear of ${nm}`, cause || toll, pay)]); }
    function menaceText(p, m, what, emp, own, key) { const nm = fullN(p); const n = p.retainers || 0; const fol = n ? `${n} follower${n === 1 ? '' : 's'}` : 'a few followers';
      const f = recentFact(x => x.actor === p.id && (x.size || 0) >= 2 && x.vis !== 'hidden', 6); const cause = f ? withWhen(R(f), f.y, f.s) : '';
      const pay = own ? 'It is your own land, so no one will pay you, but your people need it stopped.' : vpick(key + 'p', [`${cap1(emp)} want it ended.`, `${cap1(emp)} will pay to see them stopped.`, `${cap1(emp)} have put up the coin to have it finished.`]);
      return vpick(key, [joinS(`${nm} ${what} around ${m.home}, with ${fol}`, cause, pay),
        joinS(`People around ${m.home} are afraid of ${nm}, who ${what}`, cause ? cause : `${cap1(fname(p))} has ${fol}`, pay),
        cause ? joinS(cause, `${nm} and ${fol} are still at it around ${m.home}`, pay) : joinS(`${nm} ${what} around ${m.home}, and nobody there has been able to stop it. ${pro(p).He} has ${fol}`, pay)]); }
    function bountyText(p, emp, own, key) { const nm = fullN(p); const f = recentFact(x => x.actor === p.id && (x.size || 0) >= 1 && x.vis !== 'hidden', 10);
      const why = f ? `The last thing anyone heard of ${fname(p)} was this: ${withWhen(R(f), f.y, f.s)}` : '';
      const pay = own ? 'It is your own land, so no one will pay you.' : `${cap1(emp)} have put a price on ${fname(p)}'s head.`;
      return vpick(key, [joinS(`${nm} is an outlaw hiding near ${p.place}`, why, pay), joinS(`An outlaw, ${nm}, has gone to ground near ${p.place}`, why, pay)]); }
    function raidText(a, b, tp, key) { const cause = causeLine(a, b, 10); const A1 = cap1(a), B1 = cap1(b);
      return vpick(key, [joinS(`${A1} have an old grudge against ${b}`, cause, `${A1} want the outlying farms of ${tp} burned and their stores carried off. ${B1} will not forget who did it`),
        joinS(cause || `${A1} and ${b} have hated each other for years`, `Now ${a} want ${b} to pay for it: burn the farms around ${tp} and take what you can. The farm families there will lose their winter stores, and ${b} will remember the company's part`),
        joinS(`${A1} want to hurt ${b} where it costs them most, in the farms and granaries around ${tp}`, cause, `It is plain robbery, and ${b} will hold it against you`)]); }
    function warText(a, b, tp, realm, key) { const cause = causeLine(a, b, 6); const A1 = cap1(a); const lead = realm ? `Your overlords, ${a}, are calling their sworn swords` : '';
      return vpick(key, [joinS(lead, `${A1} are mustering against ${b} near ${tp}`, cause, `Bring your company to their battle line; their own levies will stand beside you. This is a pitched battle, not a skirmish`),
        joinS(lead, cause || `${A1} and ${b} are at war`, `${A1} are calling in hired swords for a battle near ${tp}, and their levies will fight beside you. Many will die on both sides`),
        joinS(lead, `War between ${a} and ${b}: a battle is coming near ${tp}`, cause, `${A1} want your company in their line. Win, and they will remember it`)]); }
    function sitePlain(w, st) { // what the place was built as, by whom, what happened to it, who is in it now (3-4 sentences)
      if (!w) return st ? (/walk where its streets were/.test(st.what) && /walk its streets/.test(st.who) ? cap1(st.what) : joinS(cap1(st.what), st.who)) : ''; const nm = st ? cap1(st.name.replace(/ near .*/, '')) : cap1(WORKNAME[w.kind] || 'the place');
      const kw = nm.split(' ').pop().toLowerCase(); const out = [w.what.split(' ').slice(0, 3).join(' ').toLowerCase().includes(kw.replace(/-.*/, '')) ? `It was built as ${w.what}.` : `${nm} is ${w.what}.`, `${w.builder ? cap1(w.builder) : 'Its makers'} ${/\bbegan\b/.test((w.layers || [])[0] && w.layers[0].t || '') ? 'began' : 'made'} it ${W.year - w.y < 60 ? yrsAgo(w.y) : vpick(w.id + 'age', [`in ${w.y}, long before anyone now living`, `in ${w.y}`, `in ${w.y}, about ${Math.round((W.year - w.y) / 10) * 10} years ago`])}${w.why ? ', ' + lc(w.why) : ''}.`];
      const menace = (W.menaces || []).find(m => !m.end && m.lair === w.id && P(m.id) && !P(m.id).died);
      const later = (w.layers || []).slice(1).filter(l => !/^finished by/.test(l.t) && !(menace && l.t.includes(P(menace.id).name))); const keep = later.length ? [later.find(l => /sealed|broke into|robbed|taken over|left/.test(l.t)) || later[later.length - 1]] : [];
      for (const l0 of keep) { const l = { y: l0.y, t: l0.t.replace(/^after (.+?) died no one/, 'after $1 died, no one') }; out.push(/^(sealed|left|taken|finished|kept|abandoned|begun|built|burned|flooded|opened|robbed|emptied|walled|dug|given|lost|claimed|turned|broken|used|made)\b/.test(l.t) ? `In ${l.y} it was ${l.t}.` : `In ${l.y}, ${l.t}.`); }
      if (menace) out.push(`Now ${fullN(P(menace.id))} keeps a band there.`); else if (st) out.push(/\bstill\b|^Nobody/.test(st.who) ? `${st.who}.` : `Now ${lc(st.who)}.`);
      return out.join(' '); }
    const siteWork = st => st && (W.works || []).find(x => x.id === st.work);
    const relOf = (p, q) => { if (!p || !q) return ''; if (q.spouse === p.id) return p.sex === 'F' ? 'wife' : 'husband'; if ((q.children || []).includes(p.id)) return p.sex === 'F' ? 'daughter' : 'son'; if ((p.children || []).includes(q.id)) return p.sex === 'F' ? 'mother' : 'father'; if ((q.parents || []).some(x => (P(x) && (P(x).children || []).includes(p.id))) && p.id !== q.id) return p.sex === 'F' ? 'sister' : 'brother'; return ''; };

    // ---- "Press them for more": something concrete the giver knows, which you can use
    function pressDetail(c, g) { const tf = c.target && W.factions[c.target];
      const fam = v => (G.feuds || []).find(x => x.fac === v);
      const tempUse = (p, who) => { const t = temperament(p); if (t.includes('quick to anger')) return { say: `${who} has a bad temper. Shame them in front of their own people and they will come straight at you, without waiting to form up.`, use: 'An angry enemy who charges is easier to beat than one who waits.' };
        if (t.includes('wary of outsiders')) return { say: `${who} trusts nobody from outside, so every order has to come from them. Take them first, and the rest will not know what to do.`, use: 'Go for the leader and the rest may fold.' }; return null; };
      if (c.kind === 'beast') { const b = W.beasts.find(x => x.id === c.beast); if (b) { const def = b.def || {}; const hab = (def.hab || [])[0];
          if (def.feed) return { say: `Some farmers here have taken to ${def.feed} it, and it leaves their land alone while they do.`, use: 'If it can be fed, it can be baited, and a baited beast comes where you want it.' };
          if (hab) return { say: `It always comes down out of the ${hab} and goes back the same way before it gets light.`, use: 'You could be waiting on that path when it goes back, tired and full.' }; } }
      if (['menace', 'bounty'].includes(c.kind)) { const p = P(c.menace || c.target); if (p) { const sp = p.spouse && P(p.spouse);
          if (sp && !sp.died && sp.place && W.places[sp.place]) return { say: `${cap1(fname(p))}'s ${p.sex === 'F' ? 'husband' : 'wife'}, ${fullN(sp)}, lives at ${sp.place}, and ${fname(p)} goes there more often than is safe.`, use: 'You could choose where to meet them, instead of letting them choose.' };
          const tu = tempUse(p, fname(p)); if (tu) return tu;
          const lost = recentFact(x => x.actor === p.id && /Fail|Repulsed|Escaped|Fought/.test(x.verb), 8); if (lost) return { say: `${withWhen(R(lost), lost.y, lost.s)} They are not as hard to beat as people think.`, use: 'They have been beaten before, and their followers know it.' }; } }
      if (c.kind === 'feud') { const rh = P(c.rivalHead); const f = W.factions[c.employer]; const theirs = f && familiesOf(f).find(x => x.house === c.rivalHouse);
        if (rh) { const tu = tempUse(rh, fname(rh)); if (tu) return tu; }
        if (theirs) return { say: `The ${c.rivalHouse} family are only ${theirs.n} grown people. The swords in that yard are hired, not family, and hired swords leave when the fight looks bad.`, use: 'Make it look bad for them early, and some will walk away.' }; }
      if (c.kind === 'escort' || c.kind === 'smuggle') { const d = W.places[c.place]; const m = d && (W.menaces || []).filter(m => !m.end && m.home && W.places[m.home] && P(m.id) && !P(m.id).died).sort((x, y) => du(W.places[x.home], d) - du(W.places[y.home], d))[0];
        if (m && du(W.places[m.home], d) < 14) return { say: `If anyone comes at you on that road, it will be ${fullN(P(m.id))}'s band. They work the country around ${m.home}.`, use: 'You will know which stretch of road to watch, and when to close up the carts.' }; }
      const tfac = tf || (c.foeFac && W.factions[c.foeFac]) || (c.kind === 'relic' && W.factions[c.target]);
      if (tfac) { const fd = fam(tfac.name); if (fd) return { say: `The ${fd.a} and ${fd.b} families of ${tfac.name} are quarrelling over ${whyPlain(fd.why)}. Neither family will hurry to help the other.`, use: 'Strike where the one family stands, and the other may stay home.' };
        const ld = P(tfac.leader); if (ld && !ld.died) { const tu = tempUse(ld, `${fullN(ld)}, who leads ${tfac.name},`); if (tu) return tu; }
        const hurt = recentFact(x => (x.tfac === tfac.name || x.harmFaction === tfac.name) && (x.size || 0) >= 3 && x.vis !== 'hidden', 3); if (hurt) return { say: `${withWhen(R(hurt), hurt.y, hurt.s)} They have not made good those losses yet.`, use: 'They have fewer men and less heart than they had.' };
        const pl = W.places[c.place]; if (pl && !pl.walls && ['raid', 'enforce', 'relic', 'rescue', 'garrison'].includes(c.kind)) return { say: `${cap1(c.place)} has no proper walls. They rely on their levies turning out in time.`, use: 'Move fast, and you can be done before the levies gather.' }; }
      if (c.kind === 'escort' || c.kind === 'smuggle') { const d = W.places[c.place]; if (d && /plains|forest|hills|bog|rocky|mountains|snow/.test(terrainName(d))) return { say: `Most of the road to ${c.place} runs through ${terrainName(d)}. If anyone comes at you, it will be where the carts cannot spread out.`, use: 'You will know where to close up the carts and keep the swords near them.' }; }
      if (c.kind === 'trouble' && !c.lead) { const k = c.title.replace(/^Drive off /, '');
        if (/Ridgehound/.test(k)) return { say: `They come for the herds at dusk, when the herders bring them in. Wait by the folds then, and they will come to you.`, use: 'You can choose where the fight happens.' };
        if (/deserters/.test(k)) return { say: `They ran from one fight already. Show them a proper line of swords and some of them will run again.`, use: 'A firm line may break them before the fighting starts.' };
        if (/reivers/.test(k)) return { say: `They never go far from their boats. Find the beach where they land, and they will have to come through you to get home.`, use: 'If you hold their boats, they have to fight on your ground.' }; }
      if (c.kind === 'rescue') { const v = P(c.captive); if (v) return { say: `${cap1(fname(v))} is held in the house of ${v.captive && v.captive.fam ? `the ${v.captive.fam} family` : sname(c.target)} at ${c.place}, not in a gaol. Houses have back doors and servants.`, use: 'A house is easier to get into than a gaol.' }; }
      return null; }


    function rescueText(v, holder, kin, seat) { const nm = fullN(v); const lead = P(kin.leader); const rel = lead && lead.id !== v.id ? relOf(v, lead) : '';
      const nmR = rel ? `${nm}, the ${rel} of ${fullN(lead)},` : nm; const fn = cap1(fname(v)); const ran = v.captive.ransom ? money(v.captive.ransom) : null; const key = 'q' + v.id + G.T;
      const f = recentFact(x => x.target === v.id && /capture|kidnap|hostage|seiz/i.test(x.verb), 6); const cause = f ? withWhen(R(f), f.y, f.s) : '';
      if (v.captive.fam) return vpick(key, [`The ${v.captive.fam} family of ${holder.name} are holding ${nmR} at ${seat}, and asking ${ran || 'a ransom'}. The ${v.house} family would rather pay you to bring ${fn} home quietly than pay their own kin a ransom.`,
        `${nmR.replace(/,$/, '')} is a prisoner of their own house. The ${v.captive.fam} family of ${holder.name} took ${fn} in a family quarrel and keep them at ${seat}. The ${v.house} family want ${fn} back without paying ${ran || 'anything'}, and without the whole house hearing of it.`]);
      const nmK = `${nm} of ${kin.name}${rel ? `, the ${rel} of ${fullN(lead)},` : ''}`;
      return vpick(key, [joinS(`${nmK} is held by ${holder.name} at ${seat}${ran ? `, for a ransom of ${ran}` : ''}`, cause, `${cap1(kin.name)} would rather pay you to bring ${fn} home than pay it`),
        joinS(`${cap1(holder.name)} have held ${nmR} at ${seat}${v.captive.y ? ` since ${v.captive.y}` : ''}`, cause, `${cap1(kin.name)} want ${fn} home, and would rather pay swords than ${ran ? `pay a ransom of ${ran}` : 'beg for it'}`)]); }
    function troubleText(kind, here, emp) { const key = 'tr' + here + G.T;
      const T = { 'a Ridgehound pack': [`A Ridgehound pack has been killing stock on the farms around ${here}, and the herders are afraid it will start on people next.`, `Herders near ${here} have stopped taking their herds out to graze, because a Ridgehound pack is hunting the hills.`],
        'a band of deserters': [`A band of deserters is living off the farms around ${here}, taking food and whatever else they want.`, `Deserters from some lord's levy have turned to robbery near ${here}, and the farmers there cannot fight them off.`],
        'cattle thieves': [`Someone is taking cattle from the farms around ${here} at night, a few head at a time. The trail always leads into the hills.`, `Cattle thieves have taken half the herds around ${here}. Without them, some families there will not get through the winter.`],
        'the men who have chained off the road': [`Armed men have put a chain across the road outside ${here} and make every traveller pay to pass. Those who will not pay are beaten.`, `A gang has closed the road outside ${here} with a chain and charges a toll. Traders have started going the long way round, and ${here} is going short.`],
        'a gang that has taken over the mill': [`A gang has taken over the mill at ${here}. They grind grain only for people who pay them twice.`, `The miller at ${here} was thrown out of his own mill by armed men, who now sell the flour back to the town.`],
        'a pack of wolves': [`Wolves have come down from the high ground near ${here}. Two shepherds have been found dead this month.`, `A pack of wolves is taking sheep from the folds around ${here}, and last week they went for a boy who was out after dark.`],
        'grave-robbers': [`Grave-robbers have been digging up the burial ground at ${here}. Families are sitting up at night with their dead.`, `Someone has been opening fresh graves near ${here} and taking what was buried with the dead. The town wants them caught.`],
        'reivers from the boats': [`Reivers from the boats have been landing near ${here} to rob the farms along the shore.`, `Boats have been landing raiders on the shore near ${here}. They take what they can carry and are gone before the levy turns out.`] };
      const pay = emp ? vpick(key + 'p', [`${cap1(emp)} will pay to have them driven off.`, `${cap1(emp)} want them gone, and will pay for it.`]) : 'It is your own land, so no one will pay you, but your people need them gone.';
      return `${vpick(key, T[kind] || [`${cap1(kind)} has been troubling the farms around ${here}.`])} ${pay}`; }

    // people who ask a company known for doing right (new games): different troubles, said plainly
    const PLEAS = [{ t: h => `Help the farms outside ${h}`, foe: 'a pack of wolves', enemy: 'beast', d: (h, f) => `Farmers from outside ${h} walked in to find you by name. A wolf pack has been taking their animals, and lately it has started on the people. They have scraped together what they can, and ${f} add a little.` },
      { t: h => `Protect the shepherds above ${h}`, foe: 'a Ridgehound pack', enemy: 'beast', d: (h, f) => `Shepherds from the hills above ${h} have lost three men to a Ridgehound pack this season. They came down to ask for the company, because they heard you help people who cannot pay much.` },
      { t: h => `Stand with the villagers near ${h}`, foe: 'the raiders', enemy: 'men', d: (h, f) => `A village a few miles from ${h} has been raided twice. The headwoman walked here herself to ask for you. ${cap1(f)} have promised a little coin.` },
      { t: h => `Clear the road for the market at ${h}`, foe: 'the robbers on the market road', enemy: 'men', d: (h, f) => `Nobody from the hamlets around ${h} will walk to market any more, because robbers wait for them on the road. The stallholders have put together a purse for the company.` }];
    // what a guarded convoy carries (new games): the job reads differently, and dearer loads draw bigger bands
    const CARGO = [{ t: 'a grain train', why: (a, b) => `${cap1(b)} is waiting on grain from ${a}.` },
      { t: 'the salt carts', why: (a, b) => `Salt from ${a} is going to ${b}, where they need it to put meat by for the winter.` },
      { t: 'a wool train', why: (a, b) => `The season's wool from ${a} is going to the weavers in ${b}.` },
      { t: 'a family moving house', why: (a, b) => `A merchant family from ${a} is moving everything they own to ${b}, and they are afraid of losing it on the road.` },
      { t: "the pilgrims' carts", why: (a, b) => `A party of pilgrims from ${a} is going to the shrines at ${b}, with their old and sick in carts. They have no weapons and very little money.` },
      { t: 'a strongbox of tax coin', rich: true, why: (a, b) => `This season's taxes from ${a} have to reach ${b}. Everyone on the road will know what is in the box.` },
      { t: 'a bride and her wedding chest', rich: true, why: (a, b) => `A bride from ${a} is going to her husband's family in ${b}, with her dowry. Her family wants her there safe, and the chest with her.` }];
    function caravanRoute(H, here) { const n = 2 + Math.floor(h01(here + G.T, 'cvn') * 3), route = [], legs = [], used = new Set([here]); let at = H;
      for (let k = 0; k < n; k++) { const c = live().filter(p => !used.has(p.name) && isFinite(p.x) && !shutTo(p.name) && estDays(at, p) >= 2 && estDays(at, p) <= 6).sort((a, b) => du(a, at) - du(b, at) || (a.name < b.name ? -1 : 1)).slice(0, 3);
        if (!c.length) break; const nx = c[Math.floor(h01(here + G.T + k, 'cvp') * c.length)], pth = findPath(at, nx, true); if (!pth) break; route.push(nx.name); legs.push(daysFor(pth.miles, true)); used.add(nx.name); at = nx; }
      return route.length >= 2 ? { route, legs, days: legs.reduce((a, b) => a + b, 0) } : null; }
    function caravanDue(j) { const leg = j.legs[j.leg] || 3; return Math.round(j.wage * clamp(G.T - (j.paidT ?? G.T), 0, Math.ceil(leg * 1.5) + 2)); }   // wages for this leg, capped so idling on the road does not pay
    function caravanStop(j) { const emp = W.factions[j.employer], f = pf$(), want = caravanDue(j) + j.wage; let pay = want; if (emp) { pay = Math.min(pay, Math.max(0, emp.coin)); emp.coin -= pay; } f.coin += pay; book(pay, 'Pay for jobs', j.employer); j.wantSoFar = (j.wantSoFar || 0) + want; const short = emp && pay < want - 1 ? want - pay : 0;
      if (short) shortPaid(j, emp, short);
      j.paidSoFar = (j.paidSoFar || 0) + pay; const at = j.place; j.leg++; const nx = W.places[j.route[j.leg]]; j.place = nx.name; j.x = nx.x; j.y = nx.y;
      feed(`The carts stop a day at ${at} to trade. ${short ? `${cap1(j.employer)} could pay only ${money(pay)} of the ${money(want)} owed for the road so far, and owe you the rest.` : `You are paid ${money(pay)} for the road so far.`} Next stop: ${j.place}.`, short ? 'bad' : 'good'); advance(1); j.paidT = null; if (G.over || G.job !== j) return; G.dest = { x: nx.x, y: nx.y, name: nx.name }; }
    function cargoJob(a, d, days, di) { const k = Math.floor(h01(a + d.name + G.T, 'cg' + di) * CARGO.length), C = CARGO[k];
      return { title: `Guard ${C.t} to ${d.name}`, cargo: C.t, ...(C.rich ? { rich: true } : {}), desc: `${C.why(a, d.name)} The road takes about ${days} days at cart pace, and there have been robberies on it. You are paid when you arrive.` }; }
    // ---- the board: contracts drawn from the live world
    function risk(E, ally) { const q = E / Math.max(1, power() + (ally || 0)); return q < .6 ? 'easy' : q < 1 ? 'fair' : q < 1.6 ? 'hard' : 'deadly'; }
    // a house that holds a grudge against the company (grievance 3 or more) shuts its town's gates to you
    const shutTo = pn => { const h = W.places[pn] && W.places[pn].holder; return (!!h && h !== FN && W.factions[h] && !W.factions[h].gone && (A.peek(h, FN).griev || 0) >= 3) || localShut(pn); };
    function shutReason(h) { return G.raidedBy && G.raidedBy[h] && G.T - G.raidedBy[h] < 400 ? 'They have not forgiven the raids.' : 'They hold a grudge against the company.'; }
    function enterAt(pos) { const pn = placeAt(pos); if (!pn || !shutTo(pn)) { if (pn) G.shut = null; return pn; }
      const h = W.places[pn].holder; if (G.shut !== pn && (RV < 3 || G.T - ((G.shutSaid || (G.shutSaid = {}))[pn + '|' + h] ?? -999) > 90) && (RV < 3 || (G.shutSaid[pn + '|' + h] = G.T, true))) feed(localShut(pn) && (A.peek(h, FN).griev || 0) < 3 ? `The people of ${pn} will not open their gates to ${cname}, not after what you did there. You camp outside the walls, with no work, market or beds.` : `The gates of ${pn} are shut against you. The town belongs to ${h}. ${shutReason(h)} You camp outside the walls, with no work, market or beds.`, 'bad');
      G.shut = pn; return null; }
    function pushOut(type) { if (!G.at || !shutTo(G.at)) return; const pn = G.at, h = W.places[pn].holder; G.shut = pn; G.at = null;
      feed(type === 'done' ? `After the fight there is no staying in ${pn}. ${cap1(h)} want the company gone, so you pull back out of the town and camp in the country nearby.` : `${cap1(h)} have turned against the company, and you are no longer welcome in ${pn}. You leave the town and camp in the country nearby.`, 'bad'); }
    const notHostile = fn => fn !== FN && W.factions[fn] && !W.factions[fn].gone && (A.peek(fn, FN).griev || 0) < 3;
    const reach = () => G.gear.scouts >= 2 ? 9 : 6; // days' march the board looks
    function genBoard(here) {
      const H = W.places[here]; const out = []; const near = pn => W.places[pn] && estDays(H, W.places[pn]) <= reach();
      const add = c => {
        if (c.place && !(W.places[c.place] && isFinite(W.places[c.place].x) && isFinite(W.places[c.place].y))) return;
        if (c.place && shutTo(c.place) && ['escort', 'smuggle'].includes(c.kind)) return;
        if (!c.own && c.employer !== FN && fighters().length < 4 && !['escort', 'trouble', 'smuggle'].includes(c.kind)) return;
        if (c.employer === FN) { c.own = true; c.pay = 0; c.title = c.title.replace(/^Slay /, 'Rid your land of ').replace(/^Break /, 'Put down ').replace(/^Bring in /, 'Hunt down '); }
        else if (c.employer) { if (!notHostile(c.employer)) return; if (W.factions[c.employer].coin < (c.caravan ? c.wage * c.cdays + c.bonus : c.pay)) return; }
        if (RV >= 4 && c.guild && c.gpay) { const gd = guilds().find(x => x.name === c.guild); if (gd) { const pu = gpurse(gd) - (gd.owes || 0); if (pu < Math.min(600, c.gpay)) return; if (c.gpay > pu) c.gpay = c.pay = Math.round(pu); } }
        if (G.renown < (c.min || 0)) return;
        if (RV >= 3) { c.title = tidy(c.title); c.desc = tidy(c.desc); } const tp = W.places[c.place]; if (!tp) return; c.x = tp.x; c.y = tp.y; c.days = estDays(H, tp); if (c.at) { c.x = c.at.x; c.y = c.at.y; c.days = estDays(H, c.at); }
        c.id = 'c' + G.T + '_' + out.length;
        // what you are told is an estimate: the real strength can be quite different (employers sometimes play it down)
        if (c.E && !c.own) { const u = h01(c.id + c.title, 'true'); const f = u < .1 ? .55 + u * 2 : u < .72 ? .82 + (u - .1) * .6 : 1.2 + (u - .72) * 2.1; c.Est = c.E; c.E = Math.max(1, c.E * f); c.lied = f > 1.35 && h01(c.id, 'lie') < .5; }
        if (RV >= 13 && !LEGACY && c.E && !c.own && !c.self && G.T < 150 && !c.eased) { c.E = Math.round(c.E * .85 * 10) / 10; if (c.Est) c.Est = Math.round(c.Est * .85 * 10) / 10; c.eased = true; }   /* rules 13: a new company is offered smaller fights at first */
        if (c.risk == null || c.Est) c.risk = c.Est ? risk(c.Est, c.ally) : c.E ? risk(c.E, c.ally) : 'easy'; if (c.risk === 'easy' && c.pay) c.pay = Math.round(c.pay * .7); if (RV >= 18 && !LEGACY && c.pay && !c.own && !c.self) c.pay = Math.round(c.pay * (1 + .04 * (G.rank || 0)) * (perk('connected') ? 1.05 : 1)); if (RV >= 9 && !LEGACY && c.pay && !c.own && !c.guild && c.kind !== 'war' && c.kind !== 'debt') { const fl = Math.round((wagesDay() + upkeepDay()) * (c.days * 1.6 + 3) * 1.15); if (c.pay < fl) { c.pay = fl; c.floor = true; } c.adv = c.kind !== 'garrison' && h01(c.id, 'adv') < .35 ? Math.round(c.pay * .25) : 0; }   /* rules 9: an offer covers the trip there and back; some pay a share up front */ c.until = G.T + c.days * 2 + 30; if (c.caravan) { c.days = c.cdays; c.pay = c.wage * c.cdays + c.bonus; c.adv = 0; c.floor = false; c.until = G.T + Math.round(c.cdays * 1.7) + 20; } if (!c.own && c.employer) { const gv = c.giverId ? P(c.giverId) : giverOf(W.factions[c.employer]); if (gv) { c.giver = gv.id; c.giverName = fullN(gv); } } out.push(c); };
      const payFor = (E, days, k) => Math.round(E * 20 * (days + 10) * k); // a sword's danger pay is about twice a wage
      for (const b of W.beasts.filter(b => !b.dead && b.lair && W.places[b.lair] && (near(b.lair) || G.known['b' + b.id]))) {
        const emp = facOf(b.lair); if (!emp) continue; const E = b.tier === 'legend' ? 160 + b.str * 4 : b.tier === 'great' ? b.str * 6 : b.str * 3; const nm = b.name || b.kind; const days = estDays(H, W.places[b.lair]);
        add({ kind: 'beast', beast: b.id, enemy: 'beast', E, place: b.lair, employer: emp.name, pay: payFor(E, days, b.tier === 'legend' ? 3 : 1.5), min: b.tier === 'legend' ? 60 : b.tier === 'great' ? 20 : 0,
          title: `Slay ${nm}`, desc: beastText(b, emp.name, emp.name === FN, 'b' + b.id + '|' + G.T) }); }
      for (const m of (W.menaces || []).filter(m => !m.end)) {
        const p = P(m.id); if (!p || p.died || p.captive || !m.home || !W.places[m.home] || !near(m.home) || m.kind === 'reeve') continue;
        const emp = facOf(m.home); if (!emp || (emp.name === p.faction && m.kind !== 'bandit')) continue; const E = 4 + (p.retainers || 0) * 1.2 + (m.tier || 1) * 6; const days = estDays(H, W.places[m.home]);
        const what = { bandit: 'robs the roads', smuggler: 'runs goods past the tolls and knifes anyone who talks', cult: 'gathers a cult in the hills', necro: 'digs up the dead for workings', beasts: 'keeps beasts and sets them on the farms' }[m.kind] || 'preys on the farms';
        add({ kind: 'menace', menace: m.id, enemy: 'men', E, place: m.home, employer: emp.name, pay: payFor(E, days, 1.3), min: (m.tier || 1) >= 3 ? 15 : 0, title: `Break ${fullN(p)}`, desc: menaceText(p, m, what, emp.name, emp.name === FN, 'm' + m.id + '|' + G.T) }); }
      for (const p of A.alive().filter(p => p.outlaw && !(W.menaces || []).some(m => m.id === p.id && !m.end) && p.place && W.places[p.place] && near(p.place))) {
        const emp = facOf(p.place); if (!emp || emp.name === p.faction) continue; const E = 3 + (p.retainers || 0);
        add({ kind: 'bounty', target: p.id, enemy: 'men', E, place: p.place, employer: emp.name, pay: payFor(E, estDays(H, W.places[p.place]), 1) + 300, title: `Bring in ${fullN(p)}`, desc: bountyText(p, emp.name, emp.name === FN, 'o' + p.id + '|' + G.T) }); }
      const grudges = Object.entries(W.links).filter(([k, l]) => l.griev >= 4).map(([k, l]) => { const [a, b] = k.split('|'); return { a, b, g: l.griev }; })
        .filter(x => W.factions[x.a] && W.factions[x.b] && !W.factions[x.a].gone && !W.factions[x.b].gone && x.a !== FN && x.b !== FN && W.factions[x.b].places.length).sort((x, y) => y.g - x.g);
      for (const g of grudges) { const tf = W.factions[g.b]; const tp = tf.places.filter(near).sort((x, y) => du(H, W.places[x]) - du(H, W.places[y]))[0]; if (!tp) continue;
        const recent = (G.raided || {})[tp] ?? -999; const tc = TC_ON() ? tcPeek(tp) : null; const E = (6 + A.strength(tf) * .03) * (tc ? (.45 + .55 * tc.guard / 100) * (G.T - recent <= 240 ? 1.2 : 1) : (G.T - recent <= 240 ? 1.5 : 1)); const days = estDays(H, W.places[tp]);
        if (tc && tc.guard <= 50 && W.factions[g.a].places.length) { const pl = W.places[tp]; const E2 = (7 + A.strength(tf) * .03) * (.3 + .7 * tc.guard / 100) * (1 + (pl.walls || 0) * .08);
          add({ kind: 'take', target: g.b, enemy: 'men', E: E2, town: true, place: tp, employer: g.a, pay: payFor(E2, days, 1.4), min: 15, title: `Take ${tp} for ${g.a.replace(/^the /, '')}`,
            desc: `${tp}, a town of ${g.b}, is left with ${tcWord(tc)}. ${cap1(g.a)} want it taken while it is weak: storm it, break what is left of its guard, and hold the gate until their own people come. What happens to the town after that will be yours to decide.` }); }
        add({ kind: 'raid', target: g.b, enemy: 'men', E, place: tp, employer: g.a, pay: payFor(E, days, .85), loot: Math.round(E * 40 * (tc ? .3 + .7 * tc.wealth / 100 : 1)), min: 5,
          title: `Raid ${tp} for ${g.a.replace(/^the /, '')}`, desc: raidText(g.a, g.b, tp, 'r' + tp + '|' + G.T) }); break; }
      const ov = G.realm && standing().find(x => x.name === G.realm); const realmGrudges = ov ? Object.entries(W.links).filter(([k, l]) => l.griev >= 3 && k.startsWith(ov.overlord + '|')).map(([k, l]) => ({ a: ov.overlord, b: k.split('|')[1], g: Math.max(5, l.griev) })).filter(x => W.factions[x.b] && !W.factions[x.b].gone && x.b !== FN && W.factions[x.b].places.length) : [];
      if (G.host && W.factions[G.host.foe] && !W.factions[G.host.foe].gone && W.factions[G.host.foe].places.some(pn => W.places[pn] && isFinite(W.places[pn].x))) { const tf = W.factions[G.host.foe]; const tp = tf.places.find(pn => near(pn) && isFinite(W.places[pn].x)) || tf.places.find(pn => W.places[pn] && isFinite(W.places[pn].x)); const E = 14 + A.strength(tf) * .05; const days = estDays(H, W.places[tp]);
        add({ kind: 'war', host: true, target: tf.name, enemy: 'men', E, ally: Math.round(E * .9), place: tp, employer: G.host.liege, pay: Math.round(payFor(E * .6, days, 1) * .5), min: 0, title: `Join ${G.host.liege.replace(/^the /, '')}'s host against ${tf.name.replace(/^the /, '')}`, desc: vpick('h' + tp + G.T, [`Your liege called, and you said you would come. The host musters against ${tf.name} near ${tp}. It pays half wages, but it pleases ${G.host.liege}, who let you hold your land.`, `${cap1(G.host.liege)} are going to war with ${tf.name}, and you promised them your company. The host gathers near ${tp}. The pay is half wages; the real reward is keeping your liege's good will, and your land with it.`]) }); }
      for (const g of [...realmGrudges, ...grudges.filter(g => g.g >= 5 && W.factions[g.a].places.length)]) { const tf = W.factions[g.b], ef = W.factions[g.a];
        const tp = tf.places.filter(near).sort((x, y) => du(H, W.places[x]) - du(H, W.places[y]))[0]; if (!tp) continue;
        const E = 20 + A.strength(tf) * .06; const days = estDays(H, W.places[tp]);
        const realmWar = ov && g.a === ov.overlord; add({ kind: 'war', realmWar, target: g.b, enemy: 'men', E, ally: Math.round(E * .75), place: tp, employer: g.a, pay: Math.round(payFor(E * .6, days, 1.2) * (realmWar ? (G.realmRank === 'marshal' ? 1.5 : 1.25) : 1)), min: realmWar ? 0 : 20,
          title: `Stand in the line for ${g.a.replace(/^the /, '')}`, desc: warText(g.a, g.b, tp, realmWar, 'w' + tp + '|' + G.T) }); break; }
      for (const o of (W.objects || []).filter(o => o.kind === 'relic' && (!o.hidden || G.known['o' + o.id]) && o.origin && o.holderFac && o.origin !== o.holderFac && W.factions[o.origin] && !W.factions[o.origin].gone && W.factions[o.holderFac] && !W.factions[o.holderFac].gone && o.place && W.places[o.place] && near(o.place))) {
        const E = 10 + A.strength(W.factions[o.holderFac]) * .01;
        add({ kind: 'relic', relic: o.id, target: o.holderFac, enemy: 'men', E, place: o.place, employer: o.origin, pay: payFor(E, estDays(H, W.places[o.place]), 2), min: 10,
          title: `Take back ${o.name}`, desc: vpick('o' + o.id + G.T, [joinS(`${cap1(o.holderFac)} keep ${o.name} at ${o.place}`, o.lastMove ? `It was ${o.lastMove.how} in ${o.lastMove.y}` : '', `${cap1(o.origin)} want it home and will pay well for it. Its keepers will fight to hold on to it`),
            joinS(`${cap1(o.name)} belongs to ${o.origin}, but ${o.holderFac} have it now, at ${o.place}`, o.lastMove ? `It was ${o.lastMove.how} in ${o.lastMove.y}` : '', `Getting it back would mean a great deal to ${o.origin}, and they will pay well. ${cap1(o.holderFac)} will not give it up without a fight`)]) }); }
      for (const st of G.sites.filter(x => !x.cleared && estDays(H, x) <= reach())) out.push(siteJob(st, H));
      fwJobs(H, add);
      leadJobs(H, add, payFor);
      // guild work, at towns with a hall
      const rtG = LEGACY ? null : repTitle(); for (const gd of guilds().filter(x => (x.halls.includes(here) || (((THEME === 'syndicate' || rtG === 'outlaw') && x.kind === 'crime') || rtG === 'guild') && x.halls.some(h => W.places[h] && estDays(H, W.places[h]) <= reach())) && grep(x) > -3)) {
        if (gd.kind === 'magic') { const E = 8 + r() * 14; const spot = live().filter(p => p.name !== here && estDays(H, p) <= 5)[0] || H;
          add({ kind: 'working', guild: gd.name, enemy: r() < .5 ? 'beast' : 'men', E, place: spot.name, employer: null, gpay: Math.round(E * 14 * 14), pay: Math.round(E * 14 * 14),
            title: `Guard a working for ${gd.name.replace(/^the /, '')}`, desc: vpick('k' + here + G.T, [`${cap1(gd.name)} mean to open a working (a great rite of magic) near ${spot.name} and want swords to guard the circle. A working draws dangerous things, so something will come. They pay, and they remember who stood by them.`, `A working is a great rite of magic, and it draws trouble to it. ${cap1(gd.name)} are going to open one near ${spot.name}, and they want hired swords around the circle until it is done. Expect a fight before morning.`, `${cap1(gd.name)} need guards for a working, a great rite of magic, near ${spot.name}. If the circle is broken partway through, the people inside it can be hurt or killed. Something will come for it; your job is to stop it.`]) }); }
        if (gd.kind === 'crime') { const d = shuffle(live().filter(p => p.name !== here && estDays(H, p) <= 7 && estDays(H, p) >= 2))[0];
          if (d) { const days = daysFor(du(H, d) / CELL * MILES_PER_CELL * 1.3, true);
            add({ kind: 'smuggle', guild: gd.name, enemy: 'men', E: 6 + r() * 8, place: d.name, employer: null, gpay: Math.round(200 + days * Math.min(Math.max(3, G.men.length), 10) * 22), pay: Math.round(200 + days * Math.min(Math.max(3, G.men.length), 10) * 22), ambush: .05, caught: .25, holder: d.holder,
              title: `Run untaxed goods to ${d.name}`, desc: vpick('u' + d.name + G.T, [`${cap1(gd.name)} have crates that must get past the toll-keepers unseen. Get them to ${d.name}. It pays well, but if ${d.holder} catch you smuggling, they will hold it against you.`, `${cap1(gd.name)} need crates carried to ${d.name} without ${d.holder}'s toll-keepers seeing them. The pay is good because the risk is real: if you are caught, ${d.holder} will count the company as smugglers.`, `Untaxed goods for ${d.name}. ${cap1(gd.name)} pay well for carriers who keep their mouths shut. If ${d.holder}'s toll-men find the crates, you lose their goodwill, and ${gd.name} pay only half.`]) }); }
          const rival = guilds().find(o => o !== gd && o.kind === 'crime' && o.halls.some(h => estDays(H, W.places[h]) <= 5));
          if (rival) { const at = rival.halls.filter(h => estDays(H, W.places[h]) <= 5)[0]; const E = 8 + (rival.members || []).length * .6;
            add({ kind: 'warehouse', guild: gd.name, rival: rival.name, enemy: 'men', E, place: at, employer: null, gpay: Math.round(E * 14 * 12), pay: Math.round(E * 14 * 12),
              title: `Break the ${rival.name.replace(/^the /, '')} warehouse at ${at}`, desc: vpick('x' + at + G.T, [`${cap1(gd.name)} want to hurt their rivals, ${rival.name}, by hitting the store they keep at ${at}. It is a break-in, by stealth or by force.`, `${cap1(gd.name)} and ${rival.name} are fighting over the same trade. ${cap1(gd.name)} will pay you to break into ${rival.name}'s store at ${at} and leave it empty. Their guards will fight if they catch you.`]) }); } }
      }
      // family feuds inside a house: one family head hires you against a rival family
      for (const fd of (G.feuds || []).filter(fd => W.factions[fd.fac].places.some(near))) { const f = W.factions[fd.fac];
        const fl = familiesOf(f); const side = r() < .5; const fm = fl.find(x => x.house === (side ? fd.a : fd.b)); const rival = side ? fd.b : fd.a;
        const hp = fm && fm.head && P(fm.head.id), rv = fl.find(x => x.house === rival); if (!hp || !rv || !rv.head) continue; if (opinion(hp) < -2) continue; /* a family you broke won't hire you */ const seat = f.places.find(near) || f.places[0];
        const E = 5 + rv.n * 1.5 + r() * 4;
        add({ kind: 'feud', employer: f.name, giverId: hp.id, house: fm.house, rivalHouse: rival, rivalHead: rv.head.id, enemy: 'men', E, place: seat, pay: Math.round(Math.min(Math.max(400, (hp.coin || 0) * .5 + f.coin * .02), payFor(E, estDays(H, W.places[seat]), 1))),
          title: `Settle the quarrel between the ${fm.house.replace(/^of the /, '')} and ${String(rival).replace(/^of the /, '')} families`, desc: vpick('f' + fm.house + G.T, [`${cap1(fname(hp))}, head of the ${fm.house} family of ${f.name}, has fallen out with the ${rival} family over ${whyPlain(fd.why)}. ${cap1(fname(hp))} wants the ${rival} family's hired swords at ${seat} broken. Done quietly, the rest of the house never has to take sides, but the ${rival} family will know who did it.`,
            `${cap1(f.name)} are split. The ${fm.house} and ${rival} families are quarrelling over ${whyPlain(fd.why)}, and ${cap1(fname(hp))}, head of the ${fm.house} family, wants to end it by breaking the swords the ${rival} family keep at ${seat}. One family will thank you for it; the other will not forget.`,
            `Inside ${f.name}, two families are close to open bloodshed over ${whyPlain(fd.why)}. ${cap1(fname(hp))}, who heads the ${fm.house} family, will pay you to break the ${rival} family's hired swords at ${seat} before it comes to that.`]) }); break; }
      // captives held by one house that their own kin want back
      for (const cid of (W.captives || []).filter(id => P(id) && !P(id).died && P(id).captive).slice(-6)) { const v = P(cid); if (!v || v.died || !v.captive) continue; const holder = W.factions[v.captive.by], kin = W.factions[v.faction];
        if (!holder || holder.gone || !kin || kin.gone || kin.player || !holder.places.length || holder.name === FN) continue; if (v.captive.fam && v.captive.fam === v.house) continue; const seat = holder.places.find(near); if (!seat) continue;
        const E = 8 + A.strength(holder) * .01;
        add({ kind: 'rescue', captive: v.id, target: holder.name, employer: kin.name, enemy: 'men', E, place: seat, pay: Math.round(payFor(E, estDays(H, W.places[seat]), 1.2) + (v.captive.ransom || 0) * .08),
          title: `Free ${fullN(v)}`, desc: rescueText(v, holder, kin, seat) }); break; }
      // rulings defied: the side that won at the arbiter hires swords to make it so
      for (const d of (W.defiances || []).filter(d => d.open && W.factions[d.claimant] && !W.factions[d.claimant].gone && W.factions[d.loser] && !W.factions[d.loser].gone && d.claimant !== FN && d.loser !== FN)) {
        const lf = W.factions[d.loser]; const place = d.place && W.places[d.place] && W.places[d.place].holder === d.loser ? d.place : lf.places[0]; if (!place || !near(place)) continue;
        const town = !!(d.place && place === d.place); const E = 8 + A.strength(lf) * (town ? .03 : .015);
        add({ kind: 'enforce', ruling: d.id, target: d.loser, employer: d.claimant, enemy: 'men', E, place, town, amount: d.amount, pay: town ? payFor(E, estDays(H, W.places[place]), 1.2) : Math.round(Math.max(400, Math.min((d.amount || 0) * .2, Math.max(0, W.factions[d.claimant].coin) * .2))),
          title: town ? `Take ${place} for ${d.claimant.replace(/^the /, '')}` : `Make ${d.loser.replace(/^the /, '')} pay`, desc: vpick('e' + d.id + G.T, [`In ${d.y} an arbiter ruled for ${d.claimant} against ${d.loser}${town ? `, saying ${place} should be theirs` : `, and set ${money(d.amount || 0)} as owed`}. ${cap1(d.loser)} refused to obey. ${cap1(d.claimant)} want the ruling enforced${town ? '' : ', and will pay you a fifth of the sum for it'}.`,
            `${cap1(d.loser)} were judged in the wrong by an arbiter in ${d.y}${town ? `, and told to give ${place} to ${d.claimant}` : `, and told to pay ${d.claimant} ${money(d.amount || 0)}`}. They have done nothing about it. ${cap1(d.claimant)} are tired of waiting and will pay you to ${town ? `make them give up ${place}` : 'collect it; your share is a fifth of the sum'}.`]) }); break; }
      // rival sword companies working for your employers' enemies
      for (const sw of guilds().filter(x => x.kind === 'swords' && x.halls.some(near) && (x.members || []).length > 3)) { const foe = Object.entries(sw.rep || {}).sort((a, b) => b[1] - a[1])[0]; if (!foe || foe[1] < 3) continue;
        const hirer = Object.entries(W.links).filter(([k, l]) => l.griev >= 4 && k.endsWith('|' + foe[0])).map(([k]) => k.split('|')[0]).find(n => W.factions[n] && !W.factions[n].gone && n !== FN && W.factions[n].places.length); if (!hirer) continue;
        const at = sw.halls.find(near); const E = 6 + (sw.members || []).length * .9;
        add({ kind: 'rivalco', guildRival: sw.name, employer: hirer, enemy: 'men', E, place: at, pay: payFor(E, estDays(H, W.places[at]), 1.1),
          title: `Break ${sw.name.replace(/^the /, '')}`, desc: joinS(vpick('s' + at + G.T, [`${cap1(sw.name)} are a sword company that sells its swords to ${foe[0]}, and ${hirer} want them broken`, `${cap1(hirer)} are tired of meeting ${sw.name} on the other side of every fight. That company works for ${foe[0]}, and ${hirer} will pay to see it broken`]), causeLine(hirer, foe[0], 4), `It will be a fight between two sword companies, at their hall in ${at}`) }); break; }
      // the Ṭaḍoro exchange houses: debts long overdue
      for (const l of (W.loans || []).filter(l => l.open && l.due < W.year - 1 && W.factions[l.to] && !W.factions[l.to].gone && W.factions[l.to].places.length && W.factions[l.to].name !== FN).slice(0, 3)) {
        const debtor = W.factions[l.to]; const seat = debtor.places.filter(near)[0]; if (!seat) continue; const lender = P(l.from) ? fullN(P(l.from)) : W.factions[l.from] ? l.from : 'a Ṭaḍoro exchange house';
        const E = 6 + A.strength(debtor) * .008; const cut = Math.round(Math.min(l.amount, debtor.coin) * .15); if (cut < 300) continue;
        add({ kind: 'debt', loan: l.id, enemy: 'men', E, place: seat, employer: null, gpay: cut, pay: cut, debtor: debtor.name, lender,
          title: `Collect ${debtor.name.replace(/^the /, '')}'s debt`, desc: vpick('d' + l.id + G.T, [`${cap1(debtor.name)} owe ${lender} ${money(l.amount)}, and the debt is years overdue. Go to ${seat} and make them pay; your cut is 15% of what you collect. They may pay to be rid of you, or set their guards on you.`, `${cap1(lender)} lent ${debtor.name} ${money(l.amount)} and ${/^the /.test(lender) ? 'have' : 'has'} not seen it back in years. Collect it at ${seat} and keep 15%. ${cap1(debtor.name)} will not enjoy being made to pay, and they may fight rather than hand it over.`]) }); break; }
      // landless peoples: refugees, hosts, the cast-out
      for (const lf of landless()) { const lp = P(lf.leader); const spot = lp && W.places[lp.place] ? W.places[lp.place] : null; if (!spot || !near(spot.name) || lf.coin < 800) continue;
        const foe = Object.entries(W.links).filter(([k, l]) => l.griev >= 3 && k.startsWith(lf.name + '|')).map(([k]) => k.split('|')[1]).find(n => W.factions[n] && !W.factions[n].gone && n !== FN);
        const E = 6 + r() * 10 + (foe ? 6 : 0);
        add({ kind: 'camp', target: foe || null, enemy: foe ? 'men' : (r() < .5 ? 'beast' : 'men'), E, place: spot.name, employer: lf.name, pay: Math.round(Math.min(lf.coin * .3, E * 14 * 12)),
          title: `Guard the camp of ${lf.name.replace(/^the /, '')}`, desc: joinS(vpick('a' + lf.name + G.T, [`${cap1(lf.name)} have no walls and no lord to call on. ${foe ? `${cap1(foe)} have been coming at them` : 'Things come out of the dark at night'}, and they will pay what they can for swords to guard their camp`, `${cap1(lf.name)} are a people without land, camped near ${spot.name} with their families. ${foe ? `${cap1(foe)} keep coming at them` : 'Something has been coming at the camp by night'}, and they have no one else to ask for help`]), foe ? causeLine(lf.name, foe, 4) : '') }); }
      const hf = facOf(here);
      if (hf && hf.name !== FN) { const foes = Object.entries(W.links).filter(([k, l]) => l.griev >= 3 && k.endsWith('|' + hf.name)).map(([k]) => k.split('|')[0]).filter(n => W.factions[n] && !W.factions[n].gone && n !== FN);
        if (foes.length) { const foe = pick(foes); const E = 8 + A.strength(W.factions[foe]) * .012;
          add({ kind: 'garrison', enemy: 'men', E, place: here, employer: hf.name, foeFac: foe, pay: Math.round(30 * Math.min(Math.max(4, G.men.length), 20) * 16 + E * 40), attack: .35, title: `Hold the walls of ${here} for a month`, desc: joinS(vpick('g' + here + G.T, [`${cap1(hf.name)} fear an attack from ${foe} and want swords on the walls of ${here} for thirty days`, `${cap1(hf.name)} and ${foe} are close to war, and ${here} is where a blow would land first. They want your company on the walls for a month`, `People in ${here} are afraid ${foe} will come for the town. ${cap1(hf.name)} will pay for extra swords on the walls for thirty days`]), causeLine(hf.name, foe, 5), vpick('gp' + here + G.T, ['You are paid whether or not anyone comes', 'The pay is the same whether they attack or not', 'If no one comes, you are paid all the same'])) }); } }
      const dests = shuffle(live().filter(p => p.name !== here && estDays(H, p) <= 8 && estDays(H, p) >= 2)).slice(0, 2);
      for (const [di, d] of dests.entries()) { const E = 4 + r() * 8; const rp = RV >= 16 && !LEGACY && ROADMASK ? findPath(H, d, true) : null; const days = rp ? daysFor(rp.miles, true) : daysFor(du(H, d) / CELL * MILES_PER_CELL * 1.3, true);
        add({ kind: 'escort', enemy: 'men', E, place: d.name, employer: hf && hf.coin > 12000 && hf.name !== FN ? hf.name : d.holder, pay: Math.round(250 + days * Math.min(Math.max(4, G.men.length), 12) * 20 + E * 15), ambush: .04,
          ...(RV >= 3 ? cargoJob(here, d, days, di) : {}), ...(RV >= 3 && cargoJob(here, d, days, di).rich ? { E: E * 1.3 } : {}), title: RV >= 3 ? cargoJob(here, d, days, di).title : `Guard a grain train to ${d.name}`, desc: RV >= 3 ? cargoJob(here, d, days, di).desc : vpick('t' + here + G.T, [`Carts from ${here} are going to ${d.name}, about ${days} days away at cart pace. Bandits are known on that road, and the carters will not go without guards. You are paid on arrival.`, `A grain train leaves ${here} for ${d.name}. The road takes about ${days} days at cart pace, and bandits have robbed carts on it before. Get the carts there and you are paid when they arrive.`, `${cap1(d.name)} is waiting on grain from ${here}. The carts need guards for the ${days} days on the road, because there are bandits on the way. The pay comes when the carts arrive.`], di) }); }
      if (RV >= 17 && !LEGACY && ROADMASK && hf && hf.name !== FN && r() < .6) { const cv = caravanRoute(H, here); if (cv) { const E = 4 + r() * 8, fin = cv.route[cv.route.length - 1];   /* rules 17: a caravan with several stops, paid by the day */
          const wage = Math.round(Math.max(Math.min(Math.max(4, G.men.length), 12) * 20, (wagesDay() + upkeepDay()) * 1.3)), bonus = Math.round(200 + E * 15 + 80 * cv.route.length), cdays = cv.days + cv.route.length - 1;
          const what = vpick('cv' + here + G.T, ['a trader', 'a cloth merchant', 'a salt dealer', 'a family of chandlers', 'a wine merchant']);
          add({ kind: 'escort', caravan: true, enemy: 'men', E, place: cv.route[0], route: cv.route, legs: cv.legs, leg: 0, cdays, wage, bonus, employer: hf.name, ambush: .04, pay: 0, title: `Guard a trader's caravan to ${fin}`,
            desc: `${cap1(what)} from ${here} is taking carts round ${andList(cv.route)} and wants swords the whole way. The trip runs about ${cdays} days at cart pace, with a day's stop at each town to trade. You are paid ${money(wage)} a day, paid out at each stop, and ${money(bonus)} more when the carts reach ${fin}. If the carts are lost, you keep what was paid at the stops.` }); } }
      if (hf) { const E = 5 + r() * 8 + (out.filter(c => c.kind !== 'escort').length < 3 ? 0 : 3); const kind = RV >= 3 ? pick(['a Ridgehound pack', 'a band of deserters', 'reivers from the boats', 'cattle thieves', 'the men who have chained off the road', 'a gang that has taken over the mill', 'a pack of wolves', 'grave-robbers']) : pick(['a Ridgehound pack', 'a band of deserters', 'reivers from the boats']);
        add({ kind: 'trouble', enemy: /^a (R|pack)/.test(kind) ? 'beast' : 'men', E, place: here, employer: hf.name, pay: Math.round(E * 20 * 12), title: `Drive off ${kind}`, desc: troubleText(kind, here, hf.name === FN ? null : hf.name) }); }
      woundJobs(H, add, payFor, hf, here); nemJobs(H, add, here, hf);
      if (!LEGACY && magicOn()) for (const c of out) { const st = c.kind === 'delve' && G.sites.find(x => x.id === c.site); if (!c.arcane && (c.kind === 'working' || (st && /guardians/.test(st.who || '')) || (c.wound && WOUND[c.wound] && WOUND[c.wound].arcane))) { c.arcane = true; c.desc = (c.desc || '') + ARCANE_TXT; } }
      const rt = LEGACY ? null : repTitle(), tk = THEME_KINDS[THEME] || [];
      if (rt === 'hero' && hf && hf.name !== FN && !out.some(c => c.plea) && (RV < 3 || h01(here, 'pl' + Math.floor(G.T / 30)) < .55)) { const E = 4 + r() * 6; const PL = RV >= 3 ? PLEAS[Math.floor(h01(here + G.T, 'plk') * PLEAS.length)] : null; add({ kind: 'trouble', plea: true, enemy: r() < .5 ? 'beast' : 'men', E, place: here, employer: hf.name, pay: Math.round(payFor(E, 1, 1) * .7), title: PL ? PL.t(here) : `Help the farms outside ${here}`, ...(PL ? { foe: PL.foe, enemy: PL.enemy } : {}), desc: PL ? PL.d(here, hf.name) + ' The pay is small.' : vpick('pl' + here + G.T, [`Farmers from outside ${here} walked in to find you by name. Something has been taking their animals and lately it has started on the people. They have scraped together what they can, and ${hf.name} add a little. It is not much money.`, `A family from the farms near ${here} asks for the company by name: the people who help. Raiders have been at the outlying farms, and nobody else will go. The pay is small.`]) }); }
      const wt = c => (c.lead ? 100 : 0) + (tk.includes(c.kind) ? 3 : 0) + (rt && jobAx(c) === rt ? 4 : 0) + (c.plea ? 2 : 0) + (c.wound ? 3 : 0);
      const seenT = new Set(); return out.map((c, i) => [c, i]).filter(([c]) => { if (LEGACY) return true; if (seenT.has(c.title)) return false; seenT.add(c.title); return true; }).sort((a, b) => wt(b[0]) - wt(a[0]) || a[1] - b[1]).map(x => x[0]).slice(0, 8);
    }
    function siteJob(st, H) { return { id: 'c' + G.T + '_s' + st.id, kind: 'delve', site: st.id, self: true, enemy: st.beasty ? 'beast' : 'men', E: st.E, x: st.x, y: st.y, place: st.town, pay: 0, days: estDays(H, st), risk: risk(st.E), until: G.T + 999, title: `Delve into ${st.name}`, desc: `${RV >= 10 && !LEGACY && (st.depth || 1) > 1 ? `You are going into ${LVLNAME[st.lvl || 0]}${(st.lvl || 0) + 1 < st.depth ? '; there is more below' : ', the bottom of it'}. ` : ''}${sitePlain(siteWork(st), st)} ${vpick('dv' + st.id + G.T, ['No one pays for this. Whatever you carry out is yours to keep.', 'There is no pay, only what you can carry out.', 'Nobody is hiring you for this; the gain is whatever is still down there.'])}` }; }
    const siteAt = q => G.sites.find(x => !x.cleared && du(q, x) <= 2.5);
    // ---- leads: tavern news about one house wronging another becomes work for the wronged house
    const HOSTILE = ['menaceSmuggle', 'guildCrime', 'theft', 'incident', 'sacredSlain', 'withhold', 'menaceBeasts', 'holdBurn', 'raid', 'raided', 'plunder'];
    function leadFrom(f) { if (!HOSTILE.includes(f.verb) || !f.tfac || !notHostile(f.tfac) || f.tfac === f.fac || W.factions[f.tfac].coin < 300 || !W.places[f.place] || !isFinite(W.places[f.place].x)) return null;
      const actorFac = f.fac && W.factions[f.fac] && !W.factions[f.fac].gone ? f.fac : null; if (actorFac === FN) return null;
      if ((G.leads = G.leads || []).some(l => l.f === f.id)) return null;
      const ld = { id: 'ld' + f.id, f: f.id, verb: f.verb, actor: f.actor || null, actorFac, victim: f.tfac, place: f.place, heard: R(f) || '', until: G.T + 240 }; G.leads.push(ld); return ld; }
    function leadOnBoard(ld) { if (!ld || !G.at) return null; delete G.boards[G.at]; const b = board(); if ((b || []).some(c => c.lead === ld.id)) return ld; G.leads = G.leads.filter(l => l !== ld); return null; }
    function leadJobs(H, add, payFor) {
      G.leads = (G.leads || []).filter(l => l.until > G.T && W.factions[l.victim] && !W.factions[l.victim].gone);
      const seen = {};
      for (const l of G.leads) { const pl = W.places[l.place]; if (!pl || !isFinite(pl.x)) continue; const days = estDays(H, pl); if (days > reach()) continue;
        const p = l.actor && P(l.actor); const m = p && (W.menaces || []).find(x => x.id === p.id && !x.end);
        const named = p && !p.died && l.heard.includes(p.name.split(' ')[0]); // only name a culprit the rumour itself named
        const facNamed = l.actorFac && l.heard.includes(l.actorFac.replace(/^the /, ''));
        const key = named ? 'p' + p.id : l.victim + '|' + l.place; if (seen[key]) continue; seen[key] = 1;
        const who = named ? fullN(p) : facNamed ? `the men of ${l.actorFac}` : 'whoever did it';
        const vic = cap1(l.victim); const base = { lead: l.id, employer: l.victim, place: m && named && m.home && W.places[m.home] ? m.home : l.place, heard: l.heard, foe: named ? `${fullN(p)} and their followers` : facNamed ? `men of ${l.actorFac}` : 'the culprits' };
        const intro = vpick('l' + l.id, [`In a tavern you heard this: ${l.heard}`, `The talk in the taverns: ${l.heard}`, `People are saying this: ${l.heard}`]);
        const cap = Math.floor(W.factions[l.victim].coin * .8);
        if (m && named && !p.captive) { const E = 4 + (p.retainers || 0) * 1.2 + (m.tier || 1) * 6;
          add({ ...base, kind: 'menace', menace: m.id, enemy: 'men', E, pay: Math.min(payFor(E, days, 1.5), cap), title: `Hunt down ${who}`, desc: `${intro} ${vic} have not had justice for it, and will pay you to bring ${who} to account.` }); }
        else { const E = 6 + (l.actorFac ? Math.min(30, A.strength(W.factions[l.actorFac]) * .006) : 4);
          add({ ...base, kind: 'trouble', enemy: 'men', E, pay: Math.min(payFor(E, days, 1.3), cap), title: `Settle the wrong done at ${l.place}`, desc: `${intro} ${vic} want it answered, and will pay you to track down ${who} near ${l.place} and make them pay for it.` }); } } }
    function stillThere(c) { if (c.place && W.places[c.place] && W.places[c.place].razed) return false; if (c.outlaws) { const b = (W.bands || []).find(x => x.id === c.outlaws); if (!b || b.end) return false; } if (c.kind === 'take') { const pl = W.places[c.place]; if (!pl || pl.swallowed || pl.holder !== c.target) return false; } if (c.nem) { const n = (G.nems || []).find(x => x.id === c.nem); if (!n || n.dead || n.gone) return false; } if (c.kind === 'beast') { const b = W.beasts.find(b => b.id === c.beast); return b && !b.dead; }
      if (c.kind === 'menace') { const m = (W.menaces || []).find(m => m.id === c.menace); const p = P(c.menace); return m && !m.end && p && !p.died && !p.captive; }
      if (c.kind === 'bounty') { const p = P(c.target); return p && !p.died && p.outlaw; }
      if (c.kind === 'relic') { const o = (W.objects || []).find(o => o.id === c.relic); return o && o.holderFac === c.target; }
      if (c.kind === 'delve') { const st = G.sites.find(x => x.id === c.site); return st && !st.cleared; }
      if (c.kind === 'rescue') { const v = P(c.captive); return v && !v.died && v.captive && v.captive.by === c.target; }
      if (c.kind === 'enforce') { const d = (W.defiances || []).find(x => x.id === c.ruling); return d && d.open && (!c.town || (W.places[c.place] && W.places[c.place].holder === c.target)); }
      if (c.kind === 'rivalco') { const sw = guilds().find(x => x.name === c.guildRival); return sw && (sw.members || []).length > 2; }
      if (c.kind === 'debt') { const l = (W.loans || []).find(x => x.id === c.loan); return l && l.open; }
      return true; }
    function purge() { for (const k of Object.keys(G.boards)) G.boards[k] = G.boards[k].filter(stillThere); }
    function board() { if (!G.at) return []; if (!G.boards[G.at]) { G.boards[G.at] = genBoard(G.at); for (const c of G.boards[G.at]) hear(c.place); } return G.boards[G.at]; }
    function pool() { if (!G.at) return []; if (!G.pools[G.at]) { const pl = W.places[G.at]; const bar = (G.builds[G.at] || {}).barracks && pf$().places.includes(G.at); const n = Math.max(1, 2 + Math.floor(r() * 3) + (bar ? 2 : 0) + poolExtra(G.at)); const out = [];
        for (let i = 0; i < n; i++) { const pe = r() < .7 && pl.people && A.PEOPLES[pl.people] ? pl.people : pick(Object.keys(A.PEOPLES)); const x = r(); out.push(newMan(pe, (x < .65 ? 1 : x < .93 ? 2 : 3) + (bar && r() < .5 ? 1 : 0))); }
        out.push(...guildRecruits(G.at)); G.pools[G.at] = out; }
      G.vets = G.vets.filter(v => G.T - v.metT <= 120); return G.pools[G.at].concat(G.vets); }
    function guildRecruits(pn) { const out = []; for (const gd of guilds().filter(x => x.halls.includes(pn))) { const ok = grep(gd) >= (gd.kind === 'swords' ? -1 : 2); if (!ok) continue;
        const pe = gd.kind === 'magic' ? (r() < .6 ? 'Tadoro' : pick(Object.keys(A.PEOPLES))) : pick(Object.keys(A.PEOPLES)); const m = newMan(pe, gd.kind === 'swords' ? 3 + (r() < .3 ? 1 : 0) : 2);
        m.trait = gd.kind === 'magic' ? 'mage' : gd.kind === 'crime' ? 'knife' : 'oath'; m.guild = gd.name; out.push(m); } return out; }

    // ---- moving over the island
    function threatNear(q) { let t = 0; for (const b of W.beasts) if (!b.dead && b.lair && W.places[b.lair] && du(W.places[b.lair], q) < 12) t += b.tier === 'lesser' ? 1 : 2;
      for (const m of W.menaces || []) if (!m.end && m.home && W.places[m.home] && du(W.places[m.home], q) < 12) t += 1; return t; }
    function march(x, y, o) {
      o = o || {}; const to = { x, y }; if (!isLand(to)) { feed('There is no marching over open water.', 'bad'); return false; }
      const path = findPath(G.pos, to, carts()); if (!path) { feed('No way over land from here to there.', 'bad'); return false; }
      const escort = G.job && (G.job.kind === 'escort' || G.job.kind === 'smuggle'); const days = daysFor(path.miles, escort); if (G.job && G.job.caravan && G.job.paidT == null) G.job.paidT = G.T;   // rules 17: caravan wages run from when the carts set out
      const pl16 = RV >= 16 && !LEGACY ? pathLine(path) : null; G.lastTrip = { miles: Math.round(path.dist), days, ...(pl16 ? { path: pl16 } : {}) }; G.dest = { x, y, name: o.name || placeAt(to) || null, ...(pl16 ? { path: pl16 } : {}) };
      const per = (path.cells.length - 1) / days; let d;
      G.state = 'march';
      for (d = 1; d <= days && !G.over; d++) {
        advance(1); if (G.over) { G.state = 'over'; return true; }
        if (G.halted) { const c0 = path.cells[Math.min(path.cells.length - 1, Math.round((d - 1) * per))]; G.pos = { x: c0[0] * CELL, y: c0[1] * CELL }; G.state = 'camp'; G.at = enterAt(G.pos); feed('The company halted to deal with its letters before the season turned.', 'company'); return true; }
        const c = path.cells[Math.min(path.cells.length - 1, Math.round(d * per))]; G.pos = { x: c[0] * CELL, y: c[1] * CELL }; if (R25()) { const i0 = Math.min(path.cells.length - 1, Math.round((d - 1) * per)), i1 = Math.min(path.cells.length - 1, Math.round(d * per)), st = Math.max(1, Math.floor(sightRad() / 2)); for (let ii = i0; ii < i1; ii += st) reveal({ x: path.cells[ii][0] * CELL, y: path.cells[ii][1] * CELL }, sightRad()); } reveal(G.pos, sightRad()); for (const g of GRP()) if (!gst(g).found && du(g, G.pos) < 1.6) findGroup(g); if (G.tl) for (let k = G.tl.length - 1; k >= 0 && G.tl[k].T === G.T; k--) { G.tl[k].x = G.pos.x; G.tl[k].y = G.pos.y; }
        if (G.events.length && G.events[0].kind === 'heir') { d++; break; }
        if (d < days && !escort && G.T - (G.wildT || -99) > 6 && !placeAt(G.pos) && du(nearestTown(G.pos), G.pos) > 4 && r() < .06) { G.wildT = G.T; G.state = 'camp'; G.at = null; G.lastTrip.cut = d; G.resume = { x, y, name: o.name }; wildScene(); return true; }
        if (d < days && G.job && G.job.jobBeats && du(to, G.job) <= 3 && roadBeatDue(G.job)) { G.state = 'camp'; G.at = enterAt(G.pos); G.lastTrip.cut = d; G.resume = { x, y, name: o.name }; roadScene(G.job); return true; }
        if (R26() && d < days && !escort && !G.events.length) { const i0 = Math.min(path.cells.length - 1, Math.round((d - 1) * per)), i1 = Math.min(path.cells.length - 1, Math.round(d * per)), pts = []; for (let ii = i0; ii <= i1; ii += 2) pts.push({ x: path.cells[ii][0] * CELL, y: path.cells[ii][1] * CELL }); const tk = tollPick(pts); const rm = tk ? null : roadPick(); if (tk || rm) { G.state = 'camp'; G.at = enterAt(G.pos); G.lastTrip.cut = d; G.resume = { x, y, name: o.name }; G.rdT = G.T; if (tk) tollMeet(tk); else rm(); if (G.state !== 'scene') G.resume = null; return true; } }
        const nmb = d < days && !escort ? nemPick() : null; if (nmb) { G.state = 'camp'; G.at = enterAt(G.pos); G.lastTrip.cut = d; nemAmbush(nmb); return true; }
        const odds = ((escort ? G.job.ambush : .012) * (THEME === 'outlaws' ? 1.8 : 1) + threatNear(G.pos) * .006) * (charm('luck') ? .5 : 1) * (G.job && G.job.prep && G.job.prep.guide ? .6 : 1); const scout = G.gear.scouts ? 1 - .25 * G.gear.scouts : 1;
        if (d < days && r() < odds * scout) { G.state = 'camp'; G.at = enterAt(G.pos); G.lastTrip.cut = d; encounter(escort); return true; }
      }
      G.state = 'camp';
      if (d > days) G.pos = { x, y };
      G.at = enterAt(G.pos); if (G.at) G.pos = { x: W.places[G.at].x, y: W.places[G.at].y };
      if (d > days) G.dest = null;
      arrive();
      return true;
    }
    function encounter(escort) {
      const E = 3 + r() * 7 + threatNear(G.pos) * 2 + power() * .25 * r(); // bandits choose prey they think they can take
      const beastNear = W.beasts.find(b => !b.dead && b.lair && W.places[b.lair] && du(W.places[b.lair], G.pos) < 10 && b.tier === 'lesser');
      if (!escort && beastNear && r() < .4) { feed(`On the road in ${terrainName(G.pos)}, ${beastNear.name || beastNear.kind} came out at the company.`, 'bad'); return startBattle({ kind: 'trouble', title: `${cap1(beastNear.name || beastNear.kind)} on the road`, enemy: 'beast', E: beastNear.str * 3, road: true, beastId: beastNear.id, pay: 0, own: true }, beastNear.name || beastNear.kind, 'beast'); }
      feed(`Bandits fell on the company ${inTerrain(G.pos)}.`, 'bad');
      startBattle({ kind: escort ? 'escort' : 'trouble', title: escort ? `Ambush on the road to ${G.job.place}` : 'Ambushed on the road', enemy: 'men', E, road: true, pay: 0, own: !escort }, 'bandits', 'ambush');
    }
    function arrive() {
      errandsTick();
      if (G.at) { repArrive(G.at); woundArrive(G.at); if (RV >= 3) { const ts = G.taleSeen || (G.taleSeen = {}); if (G.T - (ts[G.at] ?? -999) > 150) { const tl = talesAbout(G.at); if (tl) { ts[G.at] = G.T; feed(tl, 'company'); } } lawArrive(G.at); } if (R26()) r26Arrive(G.at); }
      if (G.at) { const lt = G.lastTrip, dd = lt ? `${lt.days} day${lt.days === 1 ? '' : 's'}` : ''; const hf = facOf(G.at);
        feed(!lt ? `The company came to ${G.at}.` : vpick('arr' + G.T + G.at, [`The company came to ${G.at} (${dd}, ${lt.miles} miles).`, `After ${dd} on the road (${lt.miles} miles), the company came to ${G.at}${hf && hf.name !== FN ? `, a town of ${hf.name}` : ''}.`, `The company reached ${G.at}: ${lt.miles} miles in ${dd}.`])); }
      else if (!(G.shut && W.places[G.shut] && du(G.pos, W.places[G.shut]) < 1)) feed(`The company made camp ${inTerrain(G.pos)}${G.lastTrip ? ` after ${G.lastTrip.days} day${G.lastTrip.days === 1 ? '' : 's'} on the march` : ''}.`);
      const j = G.job; if (!j) return;
      if (j.caravan && j.leg < j.route.length - 1 && (G.at === j.place || (G.shut === j.place && W.places[j.place] && du(G.pos, W.places[j.place]) <= 2.5))) { caravanStop(j); return; }
      if (j.kind === 'escort' || j.kind === 'smuggle') { if (G.at === j.place || (G.shut === j.place && W.places[j.place] && du(G.pos, W.places[j.place]) <= 2.5)) { if (j.caravan) j.pay = caravanDue(j) + j.bonus; if (j.kind === 'smuggle' && r() < j.caught) { A.L(j.holder, FN).griev += 2; warmFaction(j.holder, -2); feed(`Toll-keepers of ${j.holder} caught the crates at ${j.place}. ${cap1(j.holder)} will remember; ${j.guild} still pay half.`, 'bad'); guildPay(j, .5); }
        else { storyJobEnd(j, 'win'); const pay = j.kind === 'smuggle' ? guildPay(j, 1) : payOutQuiet(j); feed(j.kind === 'smuggle' && pay < Math.round(j.gpay) - 1 ? `${j.title}: delivered. ${guildPaidLine(j, pay, Math.round(j.gpay))}` : `${j.title}: delivered. Paid ${money(pay)}.`, 'good'); repJob(j, true); } if (j.jobBeats) chronAdd(j.title, true, (j.story || []).concat([`The company reached ${j.place} with the ${j.kind === 'smuggle' ? 'goods' : 'carts'}.`]), []); G.job = null; } return; }
      if (!stillThere(j)) { storyJobEnd(j, 'gone'); feed(`${j.title}: someone else got there first. No one owes you for it.`, 'company'); refundAdv(j, 'The job is gone.'); G.job = null; G.dest = null; return; }
      if (!j.own && !j.self && j.kind !== 'war' && G.lastTrip && G.lastTrip.days > 6) { const sw = guilds().find(x => x.kind === 'swords' && x.halls.some(h => W.places[h] && du(W.places[h], j) < 25) && (x.members || []).length > 3); if (sw && r() < .12) { feed(`${cap1(sw.name)} got to ${j.title.toLowerCase().replace(/^./, c => c)} before you and took the pay.`, 'bad'); G.job = null; G.dest = null; return; } }
      if (du(G.pos, j) <= 2.5 && j.kind !== 'garrison') { if (j.kind === 'debt' && r() < .4) { settleDebt(j, true); return; } engage(j); }
    }

    // ==== JOB BEATS: briefing, preparation, the road, the night before, the standoff, the return ====
    // A contract is no longer taken and fought in one tap. Each beat is a "scene": a short page with
    // choices. Scenes put advantage (edge) or warning (alert) on the job, which the encounter or the
    // battle then uses. Everything rolls on the game's own seeded dice, so saves still replay.
    const FAMILY = c => c.kind === 'beast' || c.enemy === 'beast' ? 'beast'
      : ['relic', 'rescue', 'warehouse', 'heist'].includes(c.kind) ? 'stealth'
      : c.kind === 'war' ? 'war' : ['escort', 'smuggle'].includes(c.kind) ? 'road' : 'men';
    const DEFJOB = c => ['camp', 'working', 'garrison'].includes(c.kind) || (c.kind === 'trouble' && /^(Hold|Guard|Defend) /.test(c.title || ''));
    const foeKind = c => { const beast = FAMILY(c) === 'beast', many = !beast || foeMany(foeName(c)); return { beast, def: DEFJOB(c), noun: beast ? (many ? 'the beasts' : 'the beast') : 'the enemy', nounP: beast ? (many ? "the beasts'" : "the beast's") : 'their', it: beast && !many ? 'it' : 'they', its: beast && !many ? 'its' : 'their', s: beast && !many ? 's' : '', are: beast && !many ? 'is' : 'are', have: beast && !many ? 'has' : 'have' }; };
    const jp = c => (c.prep = c.prep || { edge: 0, alert: 0, food: 0, lore: [], done: {} });
    function jobGiver(c) { const g = c.giver && P(c.giver); if (g && !g.died) return g; const emp = c.employer && W.factions[c.employer]; const l = emp && P(emp.leader); return l && !l.died ? l : null; }
    function encLore(c) { try { const f = ENC_BUILD[c.kind]; const e = f && f(c); return (e && e.lore || []).filter(Boolean); } catch (err) { return []; } }
    function beatChk(skill, diff) { const L = capP(); const p = odds(skillsOf(L)[skill] + helpFrom(G.men, skill), diff); const ok = r() < p; useSkill(L, skill, ok); return ok; }
    function chance(skill, diff) { const L = capP(); return Math.round(odds(skillsOf(L)[skill] + helpFrom(G.men, skill), diff) * 100); }
    function opt(k, label, sub, extra) { return Object.assign({ k, label, sub }, extra || {}); }
    const andList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
    const tell = (c, t) => { if (c && t) (c.story = c.story || []).push(t); };
    const FOUGHTW = { win: 'won', yield: 'the other side gave in', partial: 'came away with half a win', loss: 'lost', withdrew: 'pulled back' }, LASTFW = { win: 'was won', yield: 'ended when the other side gave in', partial: 'was half won', loss: 'was lost', withdrew: 'ended when the company pulled back' };
    function chronAdd(title, ok, story, lore) { (G.chron = G.chron || []).unshift({ when: when(), title, ok, story: (story || []).slice(0, 24), lore: (lore || []).filter(Boolean).slice(0, 8) }); if (G.chron.length > 40) G.chron.length = 40; }
    function scene(s) { s.text = tidy(s.text); s.say = tidy(s.say); if (s.lines) s.lines = s.lines.map(tidy); if (s.opts) for (const o of s.opts) { o.label = tidy(o.label); o.sub = tidy(o.sub); } G.scene = Object.assign({ lines: [], result: null }, s); G.state = 'scene'; if (s.speaker) meetPerson(s.speaker); if (s.c && s.kind === 'brief') { const f = jobFacs(s.c); if (f.emp) note('f', f.emp); if (f.against) note('f', f.against); } }
    // who is talking: a real person from the world, one of your swords, or a named stranger met on the road
    function spk(p, tag) { return p ? { id: p.id, name: fullN(p), people: PEOPLE_NAME[p.people] || p.people, sex: p.sex, fac: p.faction === FN ? '__company' : p.faction, tag: tag || '' } : null; }
    function swordSpk(m) { return m ? { id: m.id, name: m.name, people: PEOPLE_NAME[m.people] || m.people, sex: 'm', sword: true, fac: '__company', tag: `one of your swords, level ${m.lvl}${m.trait ? ', ' + m.trait : ''}` } : null; }
    function stranger(role, sex) { const t = nearestTown(G.pos); const pe = (t && t.people) || (capP() && capP().people) || 'Roduro'; const name = newN(pe); return { id: 'x' + name + role, name, people: PEOPLE_NAME[pe] || pe, sex, fac: t && t.holder, tag: `a ${role} from near ${t ? t.name : 'here'}` }; }
    function giverTag(g, c) { const v = personView(g); return v && v.role ? `${v.role}` : `of ${g.faction || c.employer}`; }
    function sceneLine(t, kind) { G.scene.result = { text: t, kind: kind || '' }; }

    // ---- 1. briefing
    function openBrief(c) {
      c.jobBeats = true; const g = jobGiver(c); const fam = FAMILY(c); const lore = encLore(c);
      const who = c.self ? 'your own venture' : c.own ? 'your own people' : g ? `${fullN(g)}` : c.guild ? cap1(c.guild) : c.kind === 'debt' && c.lender ? cap1(c.lender) : cap1(c.employer || 'the employer');
      const wq = W.places[c.place] || G.pos; const wsay = c.self || c.own || !g ? null : (() => { const ws = woundSay(g, wq, c.id); return ws && (c.wound || woundDist(ws.wd, wq) < NEAR_W || h01(c.id, 'wq') < .3) ? ws.text : null; })(); const gr0 = c.self || c.own ? null : (wsay || repGreet(c)); const aside = wsay && !c.wound ? wsay : null; const say = c.self ? null : c.own ? 'Your people look to you to deal with it.' : (gr0 && !aside ? gr0 + ' ' : '') + briefSay(c, g);
      const full = l => typeof l === 'string' && l.length > 40 && / [a-z]+ /.test(l); const dupe = l => c.desc.includes(l.slice(0, 30));
      // the first time a house or a person gives you work, say plainly who they are
      const met = G.met || (G.met = {}); const intro = [];
      if (g && !c.self && !c.own) { if (!met['p' + g.id]) { intro.push(personIntro(g)); met['p' + g.id] = 1; }
        if (c.employer && W.factions[c.employer] && !met['f' + c.employer]) { intro.push(houseIntro(c.employer)); met['f' + c.employer] = 1; } }
      const site = c.kind === 'delve' ? G.sites.find(x => x.id === c.site) : null;
      const facts = intro.filter(Boolean).concat(site ? [] : lore.filter(l => full(l) && !dupe(l))).slice(0, intro.length ? 3 : 2);
      jp(c).lore = lore.filter(full).slice(2); c.hiredBy = c.self ? null : c.own ? 'your own people' : who;
      scene({ kind: 'brief', c, title: c.title, who: g ? null : who, speaker: g && !c.self && !c.own ? spk(g, giverTag(g, c)) : null, text: `${c.desc}`, say: RV >= 3 && g && !c.self && !c.own ? withPast(say, c, g) : say, aside, lines: facts,
        opts: [opt('go', 'Take it on', 'Accept and get ready to set out'),
          ...(c.self || c.own || !g ? [] : [opt('press', 'Press them for more', `Speech check, about ${chance('speech', 2 - Math.min(2, Math.floor((A.L(c.employer, FN).trust || 0) / 3)))}%: more facts and an edge in the fight if it works`)]),
          ...(c.lead && c.employer && W.factions[c.employer] ? [opt('sell', 'Sell them what you heard instead', `About ${money(sellPrice(c))}, and some goodwill. The job goes to someone else.`)] : []),
          opt('decline', c.self && c.kind === 'delve' ? 'Not now' : 'Leave it on the board', 'Turn it down for now; no harm done')] });
    }
    // ---- 2. preparation (at a town)
    // rules 18: the sergeant does the sensible thing for this job and no more (dry: just say what he would do)
    function sergeant(c, dry) { const p = jp(c), n = G.men.length, food = 15 + 4 * n, guide = 40 + 6 * n, out = []; let coin = pf$().coin; const beast = foeKind(c).beast, road = ['escort', 'smuggle'].includes(c.kind);
      const far = (c.days || 0) >= 4, rough = /forest|hills|bog|rocky|mountain|snow|marsh/.test(terrainName(c)), urgent = !!c.by || URG(c.kind), atSite = du(G.pos, c) <= 2.5;
      if (G.at && !p.done.food && far && coin >= food * 3) { out.push('buy extra food'); coin -= food; if (!dry) { p.done.food = 1; p.food += 6; G.morale = clamp(G.morale + 2, 0, 100); pf$().coin -= food; book(-food, 'Getting ready for jobs'); } }
      if (G.at && !p.done.guide && rough && coin >= guide * 3) { out.push('hire a guide'); coin -= guide; if (!dry) { p.done.guide = 1; p.edge++; p.guide = 1; pf$().coin -= guide; book(-guide, 'Getting ready for jobs'); } }
      if (G.at && !road && !p.done.ask && !beast && coin >= 6) { out.push('ask in the taverns'); if (!dry) { p.done.ask = 1; pf$().coin -= 6; const l = p.lore.shift(); if (l) { p.lore.unshift(l); if (r() < .5) p.edge++; } } }
      if (!road && !p.done.scout && !urgent && !atSite && !beast) { out.push('send scouts ahead'); if (!dry) { p.done.scout = 1; advance(2); if (G.over) return out; if (beatChk('scouting', 2)) { p.edge++; c.known = true; } else p.alert++; } }
      return out; }
    function prepOpts(c) { const p = jp(c), n = G.men.length; const opts = []; const road = ['escort', 'smuggle'].includes(c.kind); const enc = !!ENC_BUILD[c.kind] && !road;
      const food = 15 + 4 * n, guide = 40 + 6 * n;
      const wild = !G.at; const atSite = du(G.pos, c) <= 2.5;
      if (!wild && !p.done.food) opts.push(opt('food', `Buy extra provisions (${money(food)})`, enc ? 'Food for six more days on a long job, and a little more heart' : 'The men eat better: a little more heart', { cost: food }));
      const rough = RV >= 18 && !LEGACY ? /forest|hills|bog|rocky|mountain|snow|marsh/.test(terrainName(c)) : true, men18 = RV < 18 || !foeKind(c).beast, left = RV >= 18 && c.by ? c.by - G.T : null;
      if (!wild && !p.done.guide) opts.push(opt('guide', `Hire a local guide (${money(guide)})`, rough ? 'Knows the ground: an edge in the fight, and safer roads' : `Safer roads; the ground at ${c.place || 'the job'} is open, so no edge in the fight`, { cost: guide }));
      if (!road && !p.done.ask && G.at) opts.push(opt('ask', 'Ask around the taverns (6 coins)', men18 ? 'May turn up facts about the job, sometimes an edge' : 'May turn up facts about the beast; no edge, since a beast keeps no friends in taverns', { cost: 6 }));
      if (RV >= 18 && !LEGACY && !wild) { const plan18 = sergeant(c, true); if (plan18.length) opts.unshift(opt('auto', 'Leave it to the sergeant', `He will ${plan18.join(', ')}, then set out`)); }
      if (!road && !atSite && !p.done.scout) opts.push(opt('scout', `Send scouts ahead (2 days${left != null ? ` of the ${Math.max(0, left)} you have` : ''})`, `Scouting check, about ${chance('scouting', 2)}%: an edge if it works; if they are seen, ${foeKind(c).beast ? `${foeKind(c).noun} will be wary` : 'the enemy expects you'}`, { days: 2 }));
      opts.push(opt('set', 'Set out', p.edge || p.alert ? `${p.edge ? `edge in the fight +${p.edge}` : ''}${p.edge && p.alert ? ', ' : ''}${p.alert ? (foeKind(c).beast ? `${foeKind(c).noun} ${foeKind(c).are} wary +${p.alert}` : `they expect you +${p.alert}`) : ''}` : 'Go now, with no edge'));
      return opts; }
    const sellPrice = c => Math.max(20, Math.round(Math.min(c.pay * .05, 400, W.factions[c.employer].coin * .05)));
    const dropLead = c => { if (!c.lead) return; G.leads = (G.leads || []).filter(l => l.id !== c.lead); for (const k in G.boards) G.boards[k] = (G.boards[k] || []).filter(x => x.lead !== c.lead); };
    function openPrep(c, line) { const p = jp(c); const ready = p.edge || p.alert || p.food; scene({ kind: 'prep', c, title: 'Making ready', text: RV >= 3 ? `${c.title}. ${RV >= 18 && c.by ? `Time matters: ${c.kind === 'rescue' ? 'every day costs the ones you were sent for' : c.kind === 'beast' ? 'the beast will strike again' : 'the trail goes cold'}. Strike within ${Math.max(0, c.by - G.T)} days or the pay drops. ` : ''}${c.place && c.days && c.place !== G.at ? `${c.place} is about ${c.days} day${c.days === 1 ? '' : 's'} away. ` : ''}${ready ? 'What you have readied so far is noted above.' : useLeast('prep', ['Before you set out there is time to buy food, hire a guide or ask around the taverns.', 'The men are packing. If you want anything done first, now is the time.', 'A day spent getting ready now can save men later.'])}` : `${c.title}. ${ready ? 'What you have readied so far is noted above.' : 'A little time and coin now can save blood later.'}`, lines: p.lore.length && p.done.ask ? p.lore.slice(0, 1) : [], opts: prepOpts(c) }); if (line) sceneLine(line.text, line.kind); }

    // ---- 3. the road: one or two beats on the way to the job
    function planRoad(c) { const pl = plan(c.x, c.y); const days = pl && pl.days || 0; c.roadT = 0; c.beats = days >= 7 ? [Math.ceil(days * .4), Math.ceil(days * .8)] : days >= 3 ? [Math.ceil(days * .5)] : days >= 2 ? [1] : []; c.beatsDone = []; }
    function roadBeatDue(c) { if (!c || !c.beats || G.job !== c) return false; c.roadT = (c.roadT || 0) + 1; const due = c.beats.find(b => b === c.roadT && !c.beatsDone.includes(b)); if (!due) return false; c.beatsDone.push(due); return true; }
    function roadScene(c) { const fam = FAMILY(c); const foe = foeName(c); const near = nearestTown(G.pos); const p = jp(c);
      const T = {
        beast: [
          () => ({ title: 'Tracks', text: `Tracks as wide as a cart wheel cross the road near ${near.name}, pressed deep into the mud. They are not old.`, opts: [opt('track', 'Follow them a while', `Scouting check, about ${chance('scouting', 2)}%: an edge if it works; a day lost if not`, { skill: 'scouting', diff: 2, win: { edge: 1, lore: `The company followed the tracks to water, and knows where the thing lies up by day.` }, lose: { days: 1 }, okT: 'The trail tells you where it lies up by day.', badT: 'The tracks vanish in the rocks; a day wasted.' }), opt('on', 'Press on', 'Keep to the road; no change', { t: 'You leave the tracks and keep to the road.' })] }),
          () => ({ title: 'A torn croft', who: ['herder', 'f'], say: ROAD_SAY.croft, text: `A croft near ${near.name} has been torn open: the door is off and the pen is empty. The herder who lives there sits on the step with her arm wrapped in a rag.`, opts: [opt('help', 'Bind her arm and ask what she saw', `Speech check, about ${chance('speech', 1)}%: an edge and a little heart if it works`, { skill: 'speech', diff: 1, win: { edge: 1, morale: 3, lore: 'A herder near the road said fire and shouting drove it off her pen.' }, lose: {}, okT: 'She tells you which way it came, and that shouting and torches drove it off.', badT: 'She is too shaken to say more. You leave her some bread.' }), opt('pass', 'Leave her', 'The men think less of you: heart falls', { eff: { morale: -3 }, t: 'You leave her there. Nobody in the company speaks for an hour.' })] }),
          () => ({ title: 'Fresh news', who: ['carter', 'm'], say: ROAD_SAY.news, text: `A carter coming the other way stops to warn you about ${foe}.`, opts: [opt('push', 'Push the pace', 'Catch it while it is full-fed and slow: an edge, but heart falls', { eff: { edge: 1, morale: -4 }, t: 'You march hard and close the distance. The men grumble about their feet.' }), opt('steady', 'Keep your pace', 'No change', { t: 'You thank the carter and march on at the same pace.' })] }),
        ],
        men: [
          () => ({ title: 'Lookouts', text: `Two lookouts sit on a ridge above the road, watching who comes. They work for ${foe}.`, opts: [opt('quiet', 'Take them quietly', `Cunning check, about ${chance('cunning', 2)}%: an edge if it works; if not, a man is hurt and the enemy is warned`, { skill: 'cunning', diff: 2, win: { edge: 1, lore: 'The lookouts talked: you know how many wait for you.' }, lose: { alert: 1, wound: 1 }, okT: 'Two less to warn them, and they talked before the end.', badT: 'One got away over the ridge, and a sword took a cut.' }), opt('round', 'Go round them (a day)', 'Costs a day, but they never see you', { eff: { days: 1 }, t: 'You lose a day going round, but the lookouts never see you.' }), opt('ignore', 'Ignore them', 'They will warn the enemy you are coming', { eff: { alert: 1 }, t: 'You march past. One of the lookouts runs off ahead of you.' })] }),
          () => ({ title: 'On the road', who: ['farmer', 'f'], say: ROAD_SAY.fled, text: `Families are walking away from the country ahead, carrying what they could save. ${cap1(foe)} robbed them. A woman with two children stops to talk.`, opts: [opt('share', 'Share your provisions with them', 'Two days of the food bought for this job; heart and renown rise, and they may help', { eff: { food: -2, morale: 5, fame: 1, edge: 1, lore: 'A farmer\'s boy showed you the path the raiders use.' }, t: 'Her boy shows you the path the raiders use.' }), opt('away', 'Send them on their way', 'Keeps your provisions, but heart falls a little', { eff: { morale: -3 }, t: 'They curse you as they go. Some of the men look away.' })] }),
          () => ({ title: 'A deserter', who: ['deserter', 'm'], say: ROAD_SAY.deserter, text: `A man steps out of the trees with his hands up. He says he has left ${foe} and wants coin for what he knows.`, opts: [opt('pay', 'Pay him (40 coins)', 'He tells you how many and where: an edge in the fight', { cost: 40, eff: { edge: 1, lore: 'The deserter drew their camp in the dirt for you.' }, t: 'He talks fast and draws their camp in the dirt for you.' }), opt('scare', 'Frighten it out of him', `Nerve check, about ${chance('nerve', 2)}%: an edge if it works; if he runs, the enemy is warned`, { skill: 'nerve', diff: 2, win: { edge: 1, lore: 'He told you everything, shaking.' }, lose: { alert: 1 }, okT: 'He talked.', badT: 'He bolted, likely back to them.' }), opt('send', 'Send him off', 'No gain, no risk', { t: 'You send him off. He walks away without looking back.' })] }),
        ],
        stealth: [
          () => ({ title: 'A servant', who: ['servant', 'm'], say: ROAD_SAY.servant, text: `At a waystation you meet a servant from the house at ${c.place}. He has been drinking and likes to talk.`, opts: [opt('drink', 'Buy him drinks', `Speech check, about ${chance('speech', 2)}%: an edge if it works; if not, he may warn them`, { skill: 'speech', diff: 2, win: { edge: 1, lore: 'You know the guard changes and the doors.' }, lose: { alert: 1 }, okT: 'He tells you the hours of the watch.', badT: 'He grows suspicious and leaves early.' }), opt('let', 'Let him be', 'No gain, no risk', { t: 'You leave him to his drink.' })] }),
          () => ({ title: 'A patrol', text: `A patrol in the colours of ${c.target || c.rival || 'the house'} is on the road ahead.`, opts: [opt('hide', 'Get off the road', `Fieldcraft check, about ${chance('fieldcraft', 2)}%: if they spot you, the enemy is warned`, { skill: 'fieldcraft', diff: 2, win: {}, lose: { alert: 1 }, okT: 'They pass without a look.', badT: 'One of them saw the glint of a helm.' }), opt('bluff', 'Bluff your way past', `Speech check, about ${chance('speech', 2)}%: an edge if it works; if not, the enemy is warned`, { skill: 'speech', diff: 2, win: { edge: 1 }, lose: { alert: 1 }, okT: 'They wave you through, and you learn the password.', badT: 'They take your names.' })] }),
        ],
        war: [
          () => ({ title: 'Burned country', text: `Burned farms along the road near ${near.name}. The war is close.`, opts: [opt('steel', 'Steady the men', `Command check, about ${chance('command', 1)}%: heart rises if it works, falls if not`, { skill: 'command', diff: 1, win: { morale: 5 }, lose: { morale: -4 }, okT: 'They march on grim but steady.', badT: 'Talk in the ranks turns sour.' }), opt('on', 'March on in silence', 'No change', { t: 'You march past the burned farms without stopping.' })] }),
          () => ({ title: 'Stragglers', who: ['spearman', 'm'], say: ROAD_SAY.straggler, text: 'Wounded men from the host are limping back along the road. One of them, a spearman with a bandaged head, has news of the enemy.', opts: [opt('ask', 'Ask them about the enemy', 'They know where the enemy is weak: an edge in the fight', { eff: { edge: 1, lore: 'The stragglers told you where the enemy is weakest.' }, t: 'The spearman tells you where the enemy line is weakest.' }), opt('on', 'March on', 'No change', { t: 'You leave the wounded men to their road.' })] }),
        ],
        road: [
          () => ({ title: 'A broken axle', who: ['carter', 'm'], say: ROAD_SAY.axle, text: 'One of the carts you are guarding has broken an axle on the stony road.', opts: [opt('fix', 'Mend it here (a day)', 'Costs a day; nothing is lost', { eff: { days: 1 }, t: 'The carter mends the axle. It takes the rest of the day.' }), opt('load', 'Shift the load to the others', `Fieldcraft check, about ${chance('fieldcraft', 1)}%: if it fails, goods spoil and heart falls`, { skill: 'fieldcraft', diff: 1, win: {}, lose: { morale: -3 }, okT: 'You lose nothing.', badT: 'Some of the goods are spoiled; the carters grumble.' })] }),
        ],
        any: [
          () => ({ title: 'The river is up', text: `The ford near ${near.name} is running high after rain.`, opts: [opt('wait', 'Wait a day for it to drop', 'Costs a day; safe', { eff: { days: 1 }, t: 'By the next morning the water has dropped, and you cross safely.' }), opt('cross', 'Cross now', `Fieldcraft check, about ${chance('fieldcraft', 2)}%: if it fails, a man is hurt and food is lost`, { skill: 'fieldcraft', diff: 2, win: {}, lose: { wound: 1, food: -2 }, okT: 'You get across wet but whole.', badT: 'A man went under and came up hurt, and food was lost.' })] }),
          () => ({ title: 'A storm', text: 'A storm comes in hard from the sea.', opts: [opt('shelter', 'Shelter in a barn (a day)', 'Costs a day; heart rises a little', { eff: { days: 1, morale: 2 }, t: 'You sit out the storm in a barn. The men are glad of it.' }), opt('push', 'March through it', 'No delay, but heart falls', { eff: { morale: -4 }, t: 'You march on through the rain. Everyone is soaked and miserable by nightfall.' })] }),
        ] };
      const victims = ['menace', 'bounty', 'trouble', 'camp', 'rivalco'].includes(c.kind); const pool = (T[fam] || []).filter(f => victims || !String(f).includes("'On the road'")).concat(T.any); const used = c.beatKinds = c.beatKinds || [];
      const choices = pool.map((f, i) => i).filter(i => !used.includes(fam + i)); const i = choices.length ? pick(choices) : 0; used.push(fam + i);
      const s = pool[i](); const sp = s.who ? stranger(s.who[0], s.who[1]) : null; const say = Array.isArray(s.say) ? s.say[PE4(sp && sp.people)] : s.say || null;
      scene({ kind: 'road', c, title: s.title, text: s.text, say, speaker: sp, opts: s.opts.concat([]) });
    }

    // ==== NIGHT TALK AND THE COMPANY'S OWN NEWS (new games)
    // Lines are picked so the least-used one that fits wins; every line names who and where in full.
    function useLeast(key, arr) { if (!arr.length) return null; const U = G.lineUse || (G.lineUse = {}); let best = 0, bn = 1e9;
      arr.forEach((x, i) => { const n = (U[key + ':' + i] || 0) + h01(key + i, 'u' + G.T) * .5; if (n < bn) { bn = n; best = i; } }); U[key + ':' + best] = (U[key + ':' + best] || 0) + 1; return arr[best]; }
    const first = m => m.name.split(' ')[0];
    const placeOf = c => c.kind === 'delve' ? c.title.replace(/^Delve into /, '') : c.place;
    // what is on the men's minds the night before: the most specific thing wins
    function eveNotes(c, U = useLeast) { const N = [], men = G.men.filter(m => m.wound < 2 && !(m.trainT > G.T) && !m.atCamp), pl = placeOf(c), fam = FAMILY(c);
      const vets = men.filter(m => m.battles >= 3).sort((a, b) => b.battles - a.battles), hh = k => h01(c.id + ':' + G.T, k);
      const lf = G.lastFallen; if (lf && !lf.eve && G.T - lf.T < 45 && men.length) { const fr = (G.lastFriend && G.lastFriend.dead === lf.name && men.find(m => m.id === G.lastFriend.id)) || men.filter(m => (m.bond || 0) >= 0).sort((a, b) => h01(a.id, lf.name) - h01(b.id, lf.name))[0];
        if (fr) N.push({ w: 5, key: 'dead', m: fr, text: U('ev-dead', [`Nobody sits in ${lf.name}'s old place by the fire.`, `${fr.name} has ${lf.name}'s whetstone, and keeps turning it over in his hands.`, `Someone has scratched ${lf.name}'s name on the cook-pot.`]),
          say: U('ev-dead-s', [`${lf.name} would have liked this one. A fight you can see coming.`, `I keep looking round for ${lf.name}. Then I remember.`, `If it goes wrong tomorrow, captain, put me next to ${lf.name}.`]) }); }
      const green = men.filter(m => !m.battles && m.joined >= W.year - 1 && !m.eveGreen && h01(m.id, 'gr') < .5); if (green.length) { const n = green[Math.floor(hh('gr') * green.length)], v = vets[0];
        N.push(v && v !== n ? { w: 4, key: 'green', who: n, m: v, text: `${n.name} has never been in a real fight. He keeps asking ${v.name} what it is like.`, say: U('ev-green-v', [`Stand ${first(n)} next to me tomorrow, captain. I will keep him alive.`, `I told ${first(n)} the truth: you don't remember most of it afterwards.`, `He will be fine. They all shake the first time.`]) }
          : { w: 4, key: 'green', who: n, m: n, text: `${n.name} has never been in a real fight. He cannot sit still.`, say: U('ev-green', ['What do I do if my hands shake, captain?', 'Do you ever stop being afraid before a fight?', 'I will not let you down tomorrow. I keep saying it, so I will believe it.']) }); }
      const hurt = men.find(m => m.wound === 1); if (hurt && G.T - (G.eveHurt ?? -999) > 60) N.push({ w: 3, key: 'hurt', m: hurt, text: `${hurt.name} is still bandaged from the last fight, and will not hear of staying behind.`, say: U('ev-hurt', ['It is a scratch. I am not missing this one.', 'Leave me with the baggage and I will follow on my own.', 'I can still hold a shield, captain. That is all you need from me.']) });
      if (pl) { const local = men.find(m => { const b = bioOf(m); return !(G.eveHome || {})[m.id + '|' + pl] && (b.home === pl || (b.home && W.places[b.home] && W.places[pl] && du(W.places[b.home], W.places[pl]) < 4)); }); if (local) { const b = bioOf(local);
        N.push({ w: 4, key: 'home', m: local, text: b.home === pl ? `${local.name} was born in ${pl}.` : `${local.name} grew up in ${b.home}, a short walk from ${pl}.`, say: b.home === pl ? U('ev-home', [`I know every lane in ${pl}, captain. Ask me anything.`, `I never thought I would come back to ${pl} with a sword.`]) : U('ev-near', [`My people are in ${b.home}. I would rather they did not hear about tomorrow from someone else.`, `If this goes well, the folk in ${b.home} will hear about it. If it goes badly, they will hear about that too.`]) }); } }
      if (G.owed > 0 && G.T - (G.eveOwed ?? -999) > 60) N.push({ w: 2, key: 'owed', text: U('ev-owed', ['The men talk quietly about the pay they are owed. They stop when you come near.', 'Someone asks, not quite to you, whether dead men get their back pay.']) });
      const beast = c.beast && W.beasts.find(x => x.id === c.beast);
      N.push({ w: 1, text: fam === 'beast' ? U('ev-beast', [`Somewhere ahead, ${beast ? beast.name || beast.kind : foeName(c)} is hunting too. Nobody sleeps much.`, 'Every noise in the dark brings a man to his feet.', 'The horses will not settle. They can smell something the men cannot.'])
        : fam === 'war' ? U('ev-war', ["Across the valley, the other host's fires go on and on. Someone tries to count them and gives up.", 'Drums carry from the far camp until late.', 'Riders come and go between the lords\' tents all night.'])
        : c.kind === 'delve' ? U('ev-delve', [`The way into ${pl} is a black opening in the hillside. The men sit with their backs to it.`, `${pl} is very quiet. Nobody likes how quiet.`])
        : c.kind === 'garrison' || c.kind === 'walls' ? U('ev-walls', [`Lamps burn along the walls of ${pl} all night.`, `The town of ${pl} goes to bed early and locks its doors.`])
        : U('ev-men', [...(['trouble', 'raid', 'menace', 'bounty', 'rivalco'].includes(c.kind) ? ['From the rise you can see the glow of the enemy\'s fires.'] : []), 'A dog barks somewhere ahead, then stops.', 'Nobody lights a fire bigger than it needs to be.', 'The sentries are changed every hour tonight.']) });
      const sea = W.season; if (sea === 4) N.push({ w: 1, text: 'It is bitterly cold. The men sleep in pairs under their cloaks.' }); else if (sea === 2) N.push({ w: 1, text: 'It is too warm to sleep, and the midges are bad.' });
      return N; }
    const TRAIT_SAY = { steady: ['Sleep. Tomorrow comes whether you worry or not.', 'Check your straps, eat something, and sleep. That is all there is to do tonight.', 'I have seen worse odds than these, captain.'],
      brute: ['It will be short tomorrow. I will make sure of it.', 'Put me at the front. I am wasted anywhere else.', 'They are only men. Men fall over.'],
      scout: ['I walked the ground before dark. There is a dip on the left where we can come in unseen.', 'Their sentries are lazy. Two of them were asleep at dusk.', 'The ground is soft on the right. Keep the line off it.'],
      medic: ['I have the bandages ready. Try not to need them.', 'Drink water tonight, not ale. I will be the one sewing you up.', 'If a man goes down, shout for me. Do not try to carry him yourselves.'],
      archer: ['Give me a clear line and I will thin them before you close.', 'Twenty arrows each. Most of them will find someone.', 'Keep the shields low on the left, so we can shoot over them.'],
      mage: ['Something is listening out there. I will keep it off us.', 'The working is ready. It will cost me, but it is ready.', 'Do not look straight at the light when I call it down.'],
      knife: ['The best fights are the ones they never knew they were in.', 'I could be in their camp and out again before the moon sets. Say the word.', 'Watch the man with the good boots. He will be the one giving orders.'],
      oath: ['I have done this thirty times. The night before is always the worst part.', 'Thirty fights, and I never ran once. Nobody runs tomorrow.', 'Get some sleep, captain. We need you sharp more than we need you worried.'],
      none: ['We are ready, captain. Say the word.', 'Whatever happens tomorrow, it was good to ride with this lot.', 'I will be glad when it is done.'] };
    function eveScene(c) { const N = eveNotes(c).sort((a, b) => b.w - a.w || h01(String(a.text), 'e') - h01(String(b.text), 'e')); const top = N[0], amb = N.find(n => n.w === 1 && n !== top);
      const men = G.men.filter(m => m.wound < 2 && !(m.trainT > G.T) && !m.atCamp); let m = top && top.m, say = top && top.say;
      if (!m && men.length) { m = men.slice().sort((a, b) => (a.heard || 0) - (b.heard || 0) || h01(a.id, c.id) - h01(b.id, c.id))[0]; say = useLeast('tr-' + (m.trait || 'none'), TRAIT_SAY[m.trait] || TRAIT_SAY.none); }
      if (m) m.heard = (m.heard || 0) + 1; const pl = placeOf(c);
      if (top && top.key === 'dead' && G.lastFallen) G.lastFallen.eve = true; if (top && top.key === 'green') top.who.eveGreen = true; if (top && top.key === 'hurt') G.eveHurt = G.T; if (top && top.key === 'owed') G.eveOwed = G.T; if (top && top.key === 'home') (G.eveHome = G.eveHome || {})[top.m.id + '|' + pl] = 1;
      const where = du(G.pos, c) <= .5 ? `You make camp right beside ${pl}.` : `You make camp within a morning's march of ${pl}.`;
      const mood = G.morale >= 70 ? '' : G.morale >= 40 ? ' The men are quiet tonight.' : ' The men are sullen, and some of them keep looking at the road home.';
      return { speaker: m ? swordSpk(m) : null, say, text: `${where}${mood} ${top ? top.text : ''}${amb && top.w > 1 ? ' ' + amb.text : ''}`.replace(/\s+/g, ' ').trim() }; }
    // is tonight worth a scene? the hard jobs, and the nights when something is on someone's mind
    function eveWorth(c) { if (['hard', 'deadly'].includes(c.risk) || ['war', 'beast', 'menace'].includes(FAMILY(c)) || c.kind === 'menace') return true; return eveNotes(c, (k, a) => a[0]).some(n => n.w >= 3) || h01(c.id, 'eve') < .3; }
    // the company's arrival: the town reacts to who you are
    const ARRIVE = { hero: pn => [`People in ${pn} come out to see the company pass. Children run after the banner.`, `A woman in ${pn} presses a loaf on the first of your men she reaches, and will not take a coin for it.`, `An old soldier in ${pn} salutes the banner from his doorstep.`, `The innkeeper in ${pn} has kept the long table free, in case the company came this way.`],
      raider: pn => [`Doors shut as the company comes into ${pn}. People here have heard about the raids.`, `In ${pn}, mothers call their children indoors when they see the banner.`, `The market in ${pn} packs up early when the company arrives. Nobody says why.`, `The price of bread in ${pn} goes up the moment you arrive. Nobody will meet your eye.`],
      outlaw: pn => [`The watch at ${pn} looks the company over twice and keeps a hand near their weapons.`, `A man in ${pn} asks, very quietly, whether the company buys goods without asking where they came from.`, `The reeve of ${pn} counts your men as they come in, and writes the number down.`],
      guild: pn => [`Guild men nod to you in the streets of ${pn}.`, `A clerk in ${pn} runs up with a list of work the guild halls have posted.`, `In ${pn} the guild masters' servants step aside for the company.`],
      sword: pn => [`Traders in ${pn} greet the company by name.`, `The gate-wardens at ${pn} wave the company through without a word. They know you.`, `In ${pn} a merchant asks whether the company is for hire, before you are even through the gate.`] };
    // the return, new games: what the giver does, and what the taverns already say
    function deedOf(c, d) { const fam = FAMILY(c), foe = d.foe || foeName(c), pl = placeOf(c);
      if (d.talked) return `made ${theFoe(foe)} give in without a fight${pl ? ` at ${pl}` : ''}`;
      if (fam === 'beast') return G.battle && G.battle.beastFled && G.battle.c === c ? `drove off ${theFoe(foe)}${pl ? ` near ${pl}` : ''}, but it got away` : `killed ${theFoe(foe)}${pl ? ` near ${pl}` : ''}`; if (fam === 'war') return `stood in the line at ${pl}`; if (c.kind === 'delve') return `went down into ${pl} and came back out`;
      if (c.kind === 'raid') return `raided ${pl}`; if (fam === 'stealth') return `got in and out of ${pl} with the job done`; return `broke ${theFoe(foe)}${pl ? ` at ${pl}` : ''}`; }
    function debrief2(d, c, g, good, quote) { const gn = g ? fullN(g) : null, dead = d.dead || []; if (g && !c.self && !c.own) (G.helped = G.helped || []).unshift({ gid: g.id, T: G.T, good, band: !!(c.road || ['trouble', 'escort', 'beast', 'menace', 'bounty'].includes(c.kind)), deed: deedOf(c, d), place: placeOf(c) || G.at, dead: dead.slice(0, 3) }); if ((G.helped || []).length > 20) G.helped.length = 20;
      const deadL = dead.length ? `You give the names of the dead: ${dead.length > 1 ? dead.slice(0, -1).join(', ') + ' and ' + dead[dead.length - 1] : dead[0]}.` : '';
      const line = c.self ? useLeast('db-self', ['Back at camp, you count what you carried out.', 'Back at camp, the men tip out their packs and count what they carried out.'])
        : c.own ? useLeast('db-own', ['Your own people turn out to cheer the company home.', 'Your own people are at the gate when the company comes home.'])
        : gn ? (good ? (d.talked ? `${gn} is surprised it ended without a fight, and pays what was promised.` : useLeast('db-good', [`${gn} hears your report and pays what was promised.`, `${gn} counts the coin out in front of you, all of it.`, `${gn} has the money ready before you have finished telling it.`])) + (deadL ? ' ' + deadL : '')
          : useLeast('db-half', [`${gn} hears your report and pays part of what was promised.`, `${gn} pays for what was done, and not a bit more.`]) + (deadL ? ' ' + deadL : ''))
        : `Word reaches ${c.guild || c.employer || 'the people who wanted it done'} that the job is done.`;
      { const ch = G.chron && G.chron[0]; if (ch && ch.title === c.title && ch.story) { ch.story.push(line); if (quote) ch.story.push(`${gn} said: “${quote}”`); } }
      const town = G.at || nearTown(c); const tav = good ? useLeast('db-tav', [`In the taverns${town ? ` of ${town}` : ''} they are already telling how the company ${deedOf(c, d)}.`, `By evening a fiddler${town ? ` in ${town}` : ''} is singing about how the company ${deedOf(c, d)}.`, `People${town ? ` in ${town}` : ''} who were not there are already telling how the company ${deedOf(c, d)}.`])
        : `In the taverns they say the company only half finished the job${c.employer && !c.own && !c.self ? ` ${c.employer} paid for` : ''}.`;
      scene({ kind: 'debrief', c, title: good ? 'Back with the news' : 'Half the job', speaker: quote ? spk(g, giverTag(g, c)) : null, say: quote, text: line, lines: [tav], opts: [opt('ok', 'On to the next', '')] }); }
    const nearTown = q => { const L = live(); let b = null, bd = 1e9; for (const p of L) { const d = du(p, q); if (d < bd) { bd = d; b = p; } } return b ? b.name : null; };
    // people the company worked for come back into the story: thanks, news of what changed, or a grudge for a job half done
    function callbackSeason() { if (RV < 3) return; const L = (G.helped || []).filter(h => !h.cb && G.T - h.T > 40 && G.T - h.T < 400); if (!L.length || r() > .45) return; const h = L[Math.floor(r() * L.length)]; h.cb = true; const g = P(h.gid); if (!g || g.died) return; const gn = fullN(g);
      if (h.good) { const k = useLeast('cb-good', h.band ? ['gift', 'news', 'dead', 'word'] : ['gift', 'dead']); if (k === 'dead' && !h.dead.length) return feed(`${gn} sent a cask of ale to the company, with thanks for ${h.place ? `the work at ${h.place}` : 'the last job'}.`, 'good');
        if (k === 'gift') { G.morale = clamp(G.morale + 3, 0, 100); return feed(`${gn} sent a cask of ale and a side of bacon to the company, with thanks for ${h.place ? `the work at ${h.place}` : 'the last job'}.`, 'good'); }
        if (k === 'news' && h.place) return feed(`A letter from ${gn}: things have been quiet around ${h.place} since the company ${deedFix(h.deed, h.place, '')}. Families are back on the outlying farms.`, 'good');
        if (k === 'dead' && h.place) { G.morale = clamp(G.morale + 2, 0, 100); return feed(`${gn} has paid for a stone at ${h.place} with the names of the company's dead on it: ${h.dead.join(', ')}.`, 'good'); }
        fame(2); return feed(`${gn} has been telling anyone who will listen that the company ${deedFix(h.deed)}. People in other towns are starting to ask for you.`, 'good'); }
      fame(-2); feed(useLeast('cb-bad', [`${gn} has been telling people the company takes the coin and leaves the job half done.`, `${gn} will not forget ${h.place ? `the work at ${h.place}` : 'the last job'}, and not in a good way. Other employers have heard.`]), 'bad'); }
    // a giver who has dealt with the company before says so: the world remembers what you did for it, and to it
    function withPast(say, c, g) { const h = (G.helped || []).find(x => x.gid === g.id); const h0 = (G.helped || []).find(x => x.gid === g.id); const fresh = !h0 || G.T - (h0.saidT ?? -999) >= 120; const raided = c.employer && G.raidedBy && G.raidedBy[c.employer] && G.T - G.raidedBy[c.employer] < 720;
      const past = raided ? useLeast('past-r', [`You raided our lands not long ago. I have not forgotten it. But I need swords more than I need to be proud.`, `My people still talk about what your company did on our land. This is business, and only business.`])
        : !fresh ? null : h && h.good ? useLeast('past-g', [`Last time you ${deedFix(h.deed)}. That is why I asked for you.`, `You did good work for me${h.place ? ` at ${h.place}` : ''}. I hope this goes the same way.`])
        : h ? useLeast('past-b', [`Last time you left the job half done. I am giving you one more chance.`, `I have not forgotten ${h.place ? `${h.place}` : 'the last job'}. Do better this time.`]) : null;
      if (!past) return say; if (h && fresh) h.saidT = G.T; const rest = sents(String(say || '')).filter(x => !/I have heard of you|People say you|They say you|not from here|do not know you|don't know you|stranger(?!s are holding)|sorry I did|hope (that|it) is true/i.test(x)).join(' '); return `${past} ${rest}`.trim(); }
    // tales: what the company did, where, against whom; the world remembers and repeats them
    function tellTale(c, res, B) { if (!['win', 'yield'].includes(res)) return; (G.tales = G.tales || []).unshift({ T: G.T, y: W.year, x: c.x, y0: c.y, band: c.road || ['trouble', 'escort', 'beast', 'menace', 'bounty', 'smuggle'].includes(c.kind), place: placeOf(c) || nearTown(c), kind: c.kind, fam: FAMILY(c), res, foe: B.foe, emp: c.self || c.own ? null : c.employer || c.guild || null, dead: (B.dead || []).length, talked: !!B.talked, deed: deedOf(c, { foe: B.foe, talked: B.talked }) }); if (G.tales.length > 40) G.tales.length = 40; }
    // ==== OLD ENEMIES (new games): a band's leader who gets away remembers the company, comes back stronger, and is talked about
    const EPITHETS = ['the Scarred', 'One-Ear', 'the Lame', 'Twice-Beaten', 'the Burned', 'Half-Hand'];
    const nemL = () => (G.nems || (G.nems = [])).filter(n => !n.dead && !n.gone);
    const nemName = n => n.name + (n.ep ? ' ' + n.ep : '');
    const nemPro = n => n.sex === 'f' ? { he: 'she', him: 'her', his: 'her' } : { he: 'he', him: 'him', his: 'his' };
    // after a fight against men: did their leader get away, and will they hold it against you?
    function nemAfter(B, c, res) { if (RV < 3 || B.beast || !B.c) return; const n0 = c.nem && (G.nems || []).find(n => n.id === c.nem);
      if (n0) return n0.dead || n0.gone ? null : nemSettle(n0, B, c, res);
      if (B.talked || !(c.road || ['trouble', 'escort', 'smuggle'].includes(c.kind)) || W.factions[B.foe] || /guards of|host of|\bhall\b|levy|garrison/i.test(B.foe || '') || nemL().length >= 2) return;
      const odds = res === 'win' ? .22 : res === 'partial' ? .5 : res === 'loss' ? .45 : 0; if (r() >= odds) return;
      const at = nearTown(c.x != null ? c : G.pos) || G.at, pe = (at && W.places[at] && W.places[at].people) || 'Roduro', sex = r() < .25 ? 'f' : 'm';
      const n = { id: 'n' + G.T + (G.nems || []).length, name: cap1(newN(pe)), sex, band: ({ 'a gang that has taken over the mill': 'the gang at the mill', 'the men who have chained off the road': 'the toll-men on the road', 'cattle thieves': 'the cattle thieves', 'grave-robbers': 'the grave-robbers' })[B.foe] || B.foe || 'bandits', first: at, x: c.x || G.pos.x, y: c.y || G.pos.y, T0: G.T, last: G.T, E: Math.max(4, B.E * (res === 'loss' ? 1.1 : .7)), grudge: res === 'loss' ? 1 : 2, met: [{ T: G.T, place: at, res }], won: res === 'loss' ? 1 : 0 };
      (G.nems = G.nems || []).push(n); const P2 = nemPro(n);
      const line = res === 'loss' ? `${n.name}, who led ${n.band}${at ? ` near ${at}` : ''}, beat the company and knows it. People will hear ${P2.his} side of the story first.`
        : `${n.name}, who led ${n.band}${at ? ` near ${at}` : ''}, got away from the fight with a few of ${P2.his} men. People like that do not forget.`;
      B.log.push(line); feed(line, 'bad'); }
    function nemSettle(n, B, c, res) { const P2 = nemPro(n), at = nearTown(c) || G.at; n.met.push({ T: G.T, place: at, res }); n.last = G.T;
      if (res === 'win' && r() < .55 || res === 'yield') { n.dead = true; n.endT = G.T; const how = res === 'yield' ? 'gave up to the company' : 'was killed'; const l = `${nemName(n)} ${how}${at ? ` near ${at}` : ''}. It is over, after ${n.met.length} fights.`;
        B.log.push(l); feed(l, 'good'); fame(6 + 3 * n.met.length); G.morale = clamp(G.morale + 6, 0, 100); chronAdd(`The end of ${nemName(n)}`, true, n.met.map(m => `${m.place ? `Near ${m.place}` : 'On the road'}, ${m.res === 'loss' ? `${nemName(n)} beat the company` : m.res === 'win' ? 'the company won' : 'neither side won'}.`)); return; }
      if (res === 'win' || res === 'partial') { n.grudge++; n.E = Math.max(4, n.E * .6); const had = !!n.ep; if (!n.ep) n.ep = EPITHETS[Math.floor(h01(n.id, 'ep') * EPITHETS.length)]; const l = had ? `${nemName(n)} got away again. That makes ${n.met.length} fights between ${P2.him} and the company.` : `${n.name} got away again, hurt this time. People have started calling ${P2.him} ${n.name} ${n.ep}.`; B.log.push(l); feed(l, 'bad'); return; }
      if (res === 'loss') { n.won++; n.E *= 1.15; const l = `${nemName(n)} has beaten the company${n.won > 1 ? ' ' : ''}${n.won > 1 ? 'again, ' + n.won + ' times now' : ''}. More men will want to ride with ${P2.him}.`; B.log.push(l); feed(l, 'bad'); } }
    // each season old enemies gather men and move; travellers carry the news
    function nemSeason() { if (RV < 3) return; for (const n of nemL()) { if (G.T - n.last > 900) { n.gone = true; feed(`Nobody has seen ${nemName(n)} for a long time. Some say ${nemPro(n).he} went over the sea; some say ${nemPro(n).he} is dead.`, 'company'); continue; }
      n.E *= 1.12; const towns = live(); if (!towns.length) continue; const t = towns.slice().sort((a, b) => du(a, n) - du(b, n))[Math.floor(h01(n.id, 'mv' + G.T) * Math.min(5, towns.length))]; n.x = t.x + (h01(n.id, 'x' + G.T) - .5) * 4; n.y = t.y + (h01(n.id, 'y' + G.T) - .5) * 4; n.near = t.name;
      if (h01(n.id, 'say' + G.T) < .6) feed(useLeast('nem-rum', [`Travellers say ${nemName(n)} has been seen near ${t.name} with more men than before.`, `Near ${t.name}, ${nemName(n)} has been robbing carts and asking about the company.`, `A carter in ${t.name} swears ${nemName(n)} stopped him on the road and asked where the company was heading.`, `${nemName(n)} is near ${t.name}, people say, and still talks about the fight${n.first ? ` at ${n.first}` : ''}.`]), 'bad'); } }
    // the board: a town near an old enemy will pay to be rid of them
    function nemJobs(H, add, here, hf) { if (RV < 3 || !hf) return; for (const n of nemL()) { if (du(H, n) > 14 || n.T0 === G.T) continue; const P2 = nemPro(n); const E = n.E;
      add({ kind: 'trouble', nem: n.id, enemy: 'men', foe: `${nemName(n)}'s band`, E, place: n.near && W.places[n.near] ? n.near : here, employer: hf.name, pay: Math.round(E * 20 * 14 + 300 * n.met.length), title: `Hunt down ${nemName(n)}`,
        desc: `${nemName(n)} led ${theFoe(n.band)} against the company${n.first ? ` near ${n.first}` : ''} and got away. Since then ${P2.he} has gathered a band of ${P2.his} own. It camps near ${n.near || here} and robs travellers on the road. ${hf.name === FN ? 'It is your own land; no one will pay, but your people want it ended.' : `${cap1(hf.name)} will pay to see ${P2.him} finished.`}` }); } }
    // on the road: an old enemy may come looking for the company
    function nemPick() { if (RV < 3 || G.job) return null; const n = nemL().find(n => du(n, G.pos) < 10 && G.T - n.last > 40); if (!n || r() > .025 * (G.gear.scouts ? 1 - .25 * G.gear.scouts : 1)) return null; return n; }
    function nemAmbush(n) { n.last = G.T; const P2 = nemPro(n);
      feed(`${nemName(n)} and ${P2.his} band were waiting for the company in ${terrainName(G.pos)}.`, 'bad');
      startBattle({ kind: 'trouble', nem: n.id, title: `${nemName(n)} on the road`, enemy: 'men', E: n.E, road: true, pay: 0, own: true, foe: `${nemName(n)}'s band` }, `${nemName(n)}'s band`, 'ambush');
      nemTaunt(n); return true; }
    function nemTaunt(n) { const B = G.battle; if (!B) return; const last = n.met[n.met.length - 1]; const P2 = nemPro(n);
      const say = n.won && last.res === 'loss' ? useLeast('nem-t1', [`Back for another beating?`, `I hoped it would be you. My men like easy work.`]) : useLeast('nem-t2', [`You remember ${last.place || 'the last time'}? I think about it every day.`, `I lost good men because of you. Today you pay for them.`, `Everyone told me to go far away from you. I did not listen.`]);
      B.standoff = { foe: `${nemName(n)} rides out in front of ${P2.his} men. "${say}"`, ours: `The men know who this is. They close up without being told.` }; }
    // what towns say about the company: tales of what it did, told less exactly the further they travel
    function talesAbout(pn) { const p = W.places[pn]; if (!p || !(G.tales || []).length) return null; const near = G.tales.filter(t => G.T - t.T < 540 && t.res !== 'loss' && isFinite(t.x)).map(t => ({ t, d: du(p, { x: t.x, y: t.y0 }) })).filter(o => o.d < 26).sort((a, b) => a.d - b.d || b.t.T - a.t.T)[0]; if (!near) return null; const t = near.t;
      if (near.d < 5) return useLeast('tale-n', [`In ${pn} people still talk about how the company ${deedFix(t.deed, pn, '')}.`, `A man in ${pn} lost a cousin to ${theFoe(t.foe)}. He buys your men a drink for what the company did.`].slice(0, t.band && !t.talked ? 2 : 1));
      if (near.d < 14) return t.band && !t.talked ? useLeast('tale-m', [`The story of how the company ${deedFix(t.deed, pn, '')} has reached ${pn}. Here they say there were twice as many of ${t.fam === 'beast' ? 'the beasts' : 'the enemy'}.`, `In ${pn} they have heard how the company ${deedFix(t.deed, pn, '')}. In this telling, your captain fought ${t.fam === 'beast' ? 'the beast' : 'their leader'} alone.`]) : `The story of how the company ${deedFix(t.deed, pn, '')} has reached ${pn}.`;
      return `Even in ${pn} people have heard that a sellsword company ${deedFix(t.deed)}, though nobody here can say which company.`; }
    // ==== PRISONERS (new games): men taken after a fight can be ransomed, handed to a town's justice, taken on, sold, or let go
    const prisL = () => G.pris || (G.pris = []);
    const facOwner = (B, c) => { const n = c.target || c.foeFac || (c.kind === 'raid' ? (W.places[c.place] || {}).holder : null); return n && W.factions[n] && !W.factions[n].gone ? n : null; };
    function takePris(B, c, res) { if (RV < 3 || B.beast || !['win', 'yield'].includes(res) || c.kind === 'delve') return;
      const n = Math.round(clamp(B.E, 2, 40) * (res === 'yield' ? .45 : .12 + r() * .2)); if (n < 1) return;
      const owner = facOwner(B, c), nem = c.nem && (G.nems || []).find(x => x.id === c.nem);
      const p = { id: 'p' + G.T + '_' + prisL().length, n, from: B.foe || 'bandits', owner, T: G.T, place: nearTown(c) || G.at, lead: nem && nem.dead && res === 'yield' ? nemName(nem) : null };
      prisL().push(p); B.log.push(`You take ${numW(n)} prisoner${n > 1 ? 's' : ''} from ${theFoe(p.from)}${p.lead ? `, ${p.lead} among them` : ''}.`); }
    // they eat, and they try to slip away
    function prisDays(d) { if (RV < 3) return; const L = prisL(); if (!L.length) return; for (const p of L) { const eat = p.n * .1 * d; pf$().coin = Math.max(0, pf$().coin - eat);
      if (r() < .004 * d * (G.men.length < p.n ? 3 : 1)) { const k = Math.max(1, Math.round(p.n * (.2 + r() * .3))); p.n -= k; feed(`${cap1(numW(k))} of the prisoners taken from ${theFoe(p.from)} slipped away in the night.`, 'bad'); } }
      G.pris = L.filter(p => p.n > 0); }
    // what can be done with them here
    function prisOpts(p) { const here = G.at && W.places[G.at], hold = here && here.holder, O = [];
      if (p.owner && hold === p.owner && !shutTo(G.at)) O.push({ k: 'ransom', t: `Ransom them to ${p.owner}`, d: `${money(p.n * 60)}. ${cap1(p.owner)} want their own people back, and will remember who sent them home.` });
      if (!p.owner && here && hold && hold !== FN) O.push({ k: 'justice', t: `Hand them to the justice of ${G.at}`, d: `${money(p.n * 18)} in bounty. Good for your name as people who stand for order.` });
      O.push({ k: 'recruit', t: 'Offer them a place in the company', d: `Some will take it, and join as level 1 swords. They fought you not long ago, and it will take a while before they trust you.` });
      if (G.at) O.push({ k: 'sell', t: 'Sell them to the galley-masters', d: `${money(p.n * 45)}. Nobody asks where they go. Outlaws will think better of you; decent people will not.` });
      O.push({ k: 'free', t: 'Let them go', d: p.owner ? `${cap1(p.owner)} will hear of it, and think a little better of you.` : 'They swear they will not fight you again. Some of them may even mean it.' }); return O; }
    function prisAct(arg) { const [id, how] = String(arg).split('|'); const p = prisL().find(x => x.id === id); if (!p || G.state !== 'camp') return; const o = prisOpts(p).find(x => x.k === how); if (!o) return; const f = pf$();
      if (how === 'ransom') { f.coin += p.n * 60; W.factions[p.owner].coin = Math.max(0, W.factions[p.owner].coin - p.n * 60); const L = A.L(p.owner, FN); L.griev = Math.max(0, (L.griev || 0) - 1); repAdd('sword', 2); feed(`You sent ${numW(p.n)} of their people home to ${p.owner}, for ${money(p.n * 60)}. ${cap1(p.owner)} take it as fair dealing.`, 'good'); }
      if (how === 'justice') { f.coin += p.n * 18; repAdd('hero', 2); fame(2); feed(`You handed ${prisW(p)} to the justice of ${G.at}, and took the bounty of ${money(p.n * 18)}.`, 'good'); }
      if (how === 'recruit') { const k = Math.min(p.n, Math.max(0, 30 - G.men.length), Math.max(1, Math.round(p.n * (.3 + r() * .3)))); const pe = (W.places[p.place] || {}).people || (capP() || {}).people || 'Roduro'; const got = [];
        for (let i = 0; i < k; i++) { const m = newMan(pe, 1); m.bond = -2; m.joined = W.year; m.pastFoe = p.from; G.men.push(m); got.push(m.name); }
        feed(k ? `${cap1(numW(k))} of the prisoners taken from ${theFoe(p.from)} took your offer: ${got.join(', ')}.${k < p.n ? ' The rest you let go.' : ''}` : `None of the prisoners taken from ${theFoe(p.from)} would take your offer. You let them go.`, 'company'); }
      if (how === 'sell') { f.coin += p.n * 45; repAdd('outlaw', 3); repAdd('hero', -3); G.morale = clamp(G.morale - 3, 0, 100); feed(`You sold ${prisW(p)} to the galley-masters for ${money(p.n * 45)}. Some of the men will not look at you for a day or two.`, 'bad'); }
      if (how === 'free') { repAdd('hero', 1); feed(`You let ${prisW(p)} go, with a warning.`, 'company'); }
      if (p.owner && W.factions[p.owner] && how !== 'ransom') { const L = A.L(p.owner, FN); if (how === 'sell') { L.griev = (L.griev || 0) + 2; feed(`${cap1(p.owner)} will hear that their people were sold to the galleys, and they will not forget it.`, 'bad'); } else if (how === 'free') { L.griev = Math.max(0, (L.griev || 0) - 1); feed(`${cap1(p.owner)} hear that you let their people walk home. It softens them a little.`, 'good'); } else if (how === 'recruit') L.griev = (L.griev || 0) + .5; }
      G.pris = prisL().filter(x => x !== p); }
    function prisView() { if (RV < 3) return null; return prisL().map(p => ({ id: p.id, n: p.n, from: theFoe(p.from), owner: p.owner, lead: p.lead, days: G.T - p.T, opts: G.state === 'camp' ? prisOpts(p) : [] })); }
    // ==== TOURNAMENTS (new games): big towns hold a tournament each season; your champion fights three bouts
    // Each opponent has a way of fighting, described plainly; the right answer to it improves the odds.
    const TSTYLE = { heavy: { d: 'swings hard and often. He is strong, but he is breathing hard already', best: 'guard', why: 'a man who swings that hard soon tires' }, quick: { d: 'is fast on his feet and never stays where you expect him', best: 'press', why: 'a quick man needs room to move' }, careful: { d: 'waits behind his shield and lets the other man make the mistakes', best: 'feint', why: 'a man who waits for mistakes will go for one that is offered' },
      // rules version 4 adds three more ways of fighting, so a tournament does not repeat itself
      showy: { d: 'plays to the crowd with wide, sweeping cuts, and grins when they cheer', best: 'guard', why: 'wide cuts wear a man out and leave him open when they miss' }, reach: { d: 'keeps every opponent at the far end of a long spear and backs away when they come close', best: 'press', why: 'a long spear is no use once you are inside its reach' }, old: { d: 'has fought in rings like this for twenty years. He does very little, and waits for younger men to get impatient', best: 'feint', why: 'a man who waits for you to slip will go for a slip that is offered' } };
    const TSTYLE3 = ['heavy', 'quick', 'careful'];
    const TLOOK = { heavy: ['a big man with a long axe', 'a broad man with a two-handed maul'], quick: ['a lean man with a short sword and no shield', 'a small, wiry man with a light axe'], careful: ['a knight in good mail with a round shield', 'a heavy-set man in a coat of plates, behind a tall shield'], showy: ['a young man in bright colours with a long sword', 'a tall man with ribbons tied to his sword arm'], reach: ['a lanky spearman in a padded coat', 'a long-armed man with a boar spear'], old: ['a grey-bearded man in old, well-mended mail', 'a scarred old soldier with a notched sword'] };
    const TMOVE = { press: { t: 'Press him hard', d: 'Crowd him and give him no room to move.', ing: 'Pressing him' }, guard: { t: 'Stand and guard', d: 'Let him come, take the blows on the shield, wait for him to tire.', ing: 'Standing and guarding' }, feint: { t: 'Feint and draw him out', d: 'Show an opening and punish him when he goes for it.', ing: 'Feinting' } };
    const tourTown = pn => { const p = W.places[pn]; return RV >= 3 && p && (p.size || 0) >= 1200 && !shutTo(pn) && h01(pn, 'tour' + (W.year + ':' + W.season)) < .55; };
    function tourInfo() { const pn = G.at; if (G.state !== 'camp' || !pn || !tourTown(pn)) return null; const done = (G.tourDone || {})[pn] === (W.year + ':' + W.season); const sz = W.places[pn].size;
      return { town: pn, fee: 30, prize: Math.round(200 + sz / 12), done, champs: [...(capP() ? [{ id: 'cap', name: fullN(capP()), lvl: (capP().lvl || 3), cap: true }] : []), ...G.men.filter(m => !m.wound && !(m.trainT > G.T) && !m.atCamp).map(m => ({ id: m.id, name: m.name, lvl: m.lvl, trait: m.trait }))] }; }
    const champPow = id => { if (id === 'cap') { const sk = skillsOf(capP()) || {}; return 1.4 + .25 * ((sk.command || 1) + (sk.fieldcraft || 1)) / 2; } const m = G.men.find(x => x.id === id); return m ? manPow(m) * (1 + .08 * m.lvl) * (m.trait === 'brute' ? 1.1 : 1) : 0; };
    function tourOpp(i) { const T = G.tour, pe = pick(Object.keys(A.PEOPLES)), st = RV >= 4 ? T.styles[i] : pick(TSTYLE3); const what = RV >= 4 ? pick(TLOOK[st]) : { heavy: 'a big man with a long axe', quick: 'a lean spearman', careful: 'a knight in good mail with a round shield' }[st];
      return { name: cap1(newN(pe)), people: PEOPLE_NAME[pe] || pe, st, what, pow: Math.max((1 + .3 * i) * (W.places[T.town].size > 3000 ? 1.15 : 1), champPow(T.id) * (.75 + .15 * i)) }; }
    function tourStart(arg) { const [id, bet0] = String(arg).split('|'); const I = tourInfo(); if (!I || I.done || !I.champs.some(c => c.id === id)) return; const bet = clamp(Math.floor(+bet0 || 0), 0, Math.min(500, I.prize)); const f = pf$(); if (f.coin < I.fee + bet) return;
      f.coin -= I.fee + bet; (G.tourDone = G.tourDone || {})[I.town] = (W.year + ':' + W.season); G.tour = { town: I.town, id, bet, prize: I.prize, round: 0, name: (I.champs.find(c => c.id === id) || {}).name };
      if (RV >= 4) { const ks = Object.keys(TSTYLE); for (let i = ks.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ks[i], ks[j]] = [ks[j], ks[i]]; } G.tour.styles = ks.slice(0, 3); }
      G.tour.opp = tourOpp(0); tourScene(); }
    function tourScene(line) { const T = G.tour, o = T.opp, R = ['the first bout', 'the second bout', 'the final'][T.round];
      const cp0 = champPow(T.id), q = cp0 / (cp0 + o.pow), match = q >= .56 ? `${T.name} looks the stronger of the two.` : q <= .46 ? `${o.name} looks the stronger of the two.` : 'They look evenly matched.';
      scene({ kind: 'tour', title: `Tournament at ${T.town}`, text: `${R === 'the final' ? 'The final.' : `This is ${R}.`} ${T.name} faces ${o.name}, ${o.what}. ${o.name} ${TSTYLE[o.st].d}. ${match}${T.round === 0 ? ' The way a man fights tells you how to beat him: one of the three answers below suits this man, and the other two make the bout harder.' : ''}`, lines: line ? [line] : [], opts: Object.keys(TMOVE).map(k => opt(k, TMOVE[k].t, TMOVE[k].d)) }); }
    function tourAct(k) { const T = G.tour; if (!T || !TMOVE[k]) return; const o = T.opp, p = champPow(T.id), fit = TSTYLE[o.st].best === k ? .22 : -.08;
      const odds = clamp(p / (p + o.pow) + fit, .08, .92); const won = r() < odds; const f = pf$(); const n0 = G.feedSeq || 0, right = TSTYLE[o.st].best === k, ST = TSTYLE[o.st];
      const said = won ? (right ? `${TMOVE[k].ing} was the right answer: ${ST.why}.` : `${TMOVE[k].ing} was not the best answer to him, but ${T.name} won all the same.`) : (right ? `${TMOVE[k].ing} was the right way to fight him. ${o.name} was simply the better man today.` : `${TMOVE[k].ing} was the wrong way to fight him: ${ST.why}. ${TMOVE[ST.best].ing} would have served better.`);
      if (won) { T.round++; if (T.round >= 3) { f.coin += T.prize + T.bet * 3; fame(8); G.morale = clamp(G.morale + 6, 0, 100); const m = G.men.find(x => x.id === T.id); if (m) { m.xp += 3; bondAdd(m, 2); }
          const l = `${T.name} beat ${o.name} in the final and won the tournament at ${T.town}. ${said} Prize: ${money(T.prize)}${T.bet ? `, and ${money(T.bet * 3)} from your bet` : ''}.`; feed(l, 'good'); noticeFrom(n0, `Tournament at ${T.town}`); (G.tales = G.tales || []).unshift({ T: G.T, x: W.places[T.town].x, y0: W.places[T.town].y, place: T.town, kind: 'tour', fam: 'tour', res: 'win', deed: `won the tournament at ${T.town}` });
          G.tour = null; G.scene = null; G.state = 'camp'; return; }
        const beat = o; T.opp = tourOpp(T.round); return tourScene(`${T.name} beat ${beat.name}. ${said} ${useLeast('tour-w', ['The crowd roars.', 'Coins change hands all round the ring.', 'Your men are shouting themselves hoarse.'])}`); }
      const m = G.men.find(x => x.id === T.id); let hurt = ''; if (m && r() < .25) { m.wound = 1; hurt = ` ${m.name} is hurt and will need rest.`; }
      feed(`${T.name} lost to ${o.name} in ${['the first bout', 'the second bout', 'the final'][T.round]} of the tournament at ${T.town}. ${said}${hurt}${T.bet ? ` Your bet of ${money(T.bet)} is lost.` : ''}`, T.round >= 2 ? 'company' : 'bad'); if (T.round >= 1) fame(2 * T.round);
      noticeFrom(n0, `Tournament at ${T.town}`); G.tour = null; G.scene = null; G.state = 'camp'; }
    // ==== THE MEN AMONG THEMSELVES (new games): men who fight side by side become friends; some just rub each other wrong
    const pk = (a, b) => a < b ? a + '|' + b : b + '|' + a;
    const chem = (a, b) => h01(pk(a, b), 'chem'); // how two men get on before anything happens: a few are natural rivals
    const aff = (a, b) => ((G.pairs || {})[pk(a, b)] || 0);
    function pairsAfterFight(B) { if (RV < 3) return; const P0 = G.pairs || (G.pairs = {}); const men = fighters();
      const grp = {}; if (B.L) for (const m of B.L.men) grp[m.id] = m.g;
      for (let i = 0; i < men.length; i++) for (let j = i + 1; j < men.length; j++) { const a = men[i], b = men[j], k = pk(a.id, b.id), c = chem(a.id, b.id), was = P0[k] || 0;
        const d = c < (RV >= 4 ? .03 : .08) ? -1 : c < (RV >= 4 ? .8 : .7) ? 0 : (grp[a.id] && grp[a.id] === grp[b.id] ? .5 : .25) * (c > .85 ? 2 : 1); /* version 4: far fewer natural rivals, somewhat fewer sworn friends */ const nf = x => x.friendN || 0; P0[k] = clamp(was + d, -6, was < 4 && (nf(a) >= 2 || nf(b) >= 2) ? 3.5 : 8);
        if (was < 4 && P0[k] >= 4 && !(G.friendSaid || {})[k]) { (G.friendSaid = G.friendSaid || {})[k] = 1; a.friendN = nf(a) + 1; b.friendN = nf(b) + 1; feed(useLeast('fr-new', [`${a.name} and ${b.name} have become fast friends. They share a fire and watch each other's backs.`, `${a.name} and ${b.name} have fought side by side long enough to trust each other with their lives.`, `${a.name} has started saving the best of his rations for ${b.name}, and ${b.name} pretends not to notice.`]), 'company'); } } }
    const friendsOf = m => G.men.filter(x => x !== m && aff(m.id, x.id) >= 4).sort((x, y) => aff(m.id, y.id) - aff(m.id, x.id));
    const rivalsOf = m => G.men.filter(x => x !== m && aff(m.id, x.id) <= -3);
    // a death hits the dead man's friends hardest
    function friendGrief(dead) { if (RV < 3) return; const fr = G.men.filter(x => aff(dead.id, x.id) >= 4); for (const f of fr) { bondAdd(f, -1); f.friendN = Math.max(0, (f.friendN || 1) - 1); f.grief = { name: dead.name, T: G.T }; }
      if (fr.length) { G.lastFriend = { dead: dead.name, id: fr[0].id }; feed(fr.length === 1 ? `${fr[0].name} takes ${dead.name}'s death hard. They were close.` : `${fr.slice(0, -1).map(f => f.name).join(', ')} and ${fr[fr.length - 1].name} take ${dead.name}'s death hard. They were close.`, 'bad'); G.morale = clamp(G.morale - fr.length, 0, 100); } }
    // two men who cannot stand each other: sooner or later it comes to blows, and you have to judge it
    function quarrelDue() { if (RV < 3 || G.T - (G.lastQuarrel ?? -999) < (RV >= 4 ? 360 : 90)) return null; const men = G.men.filter(m => m.wound < 2 && !m.atCamp && !(m.trainT > G.T));
      for (let i = 0; i < men.length; i++) for (let j = i + 1; j < men.length; j++) if (aff(men[i].id, men[j].id) <= -3) return [men[i], men[j]]; return null; }
    function quarrelScene(a, b) { G.lastQuarrel = G.T; G.lastTalk = G.T; const why = useLeast('qr-why', [`over a debt from a game of dice`, `over who took the last of the bread`, `over something ${a.name} said about ${b.name}'s home town`, `over a woman in the last town`, `over whose turn it was on watch`]);
      const big = a.lvl >= b.lvl ? a : b, small = big === a ? b : a;
      scene({ kind: 'talk', man: a.id, title: 'A quarrel in camp', text: `${a.name} and ${b.name} have never got on. Tonight it came to blows, ${why}. The others pulled them apart, and now everyone is watching to see what you do.`, speaker: swordSpk(a), say: useLeast('qr-say', [`He started it, captain. Ask anyone.`, `I am done sharing a fire with ${b.name.split(' ')[0]}. Him or me.`]),
        opts: [opt('punish', 'Punish them both', 'The worst duties for a week, for each of them; nobody is happy, but it ends here', { t: 'They dig the latrines together for a week, in silence. For now the camp is quiet.', eff: { pair: [a.id, b.id, 3], bondOf2: [[a.id, -1], [b.id, -1]] } }),
          opt('fight', 'Let them settle it with fists', 'Someone may get hurt; men often respect each other after', { t: `They go at it in a ring of shouting men. ${big.name} wins, but ${small.name} gets up every time he is knocked down. Afterwards they share a drink.`, eff: { pair: [a.id, b.id, 6], hurtOne: small.id, morale: 2 } }),
          opt('split', 'Put them in different battle groups', 'They will not stand in the same line again', { t: 'You move them apart. They grumble, but they stop glaring at each other.', eff: { pair: [a.id, b.id, 2], split: [a.id, b.id] } }),
          opt('side', `Take ${a.name.split(' ')[0]}'s side`, `${b.name.split(' ')[0]} will not forget it`, { t: `${b.name} walks off without a word.`, eff: { bondOf2: [[a.id, 2], [b.id, -3]], pair: [a.id, b.id, -1] } })] }); }
    function pairEff(e) { if (e.fame) fame(e.fame); if (e.pair) { const k = pk(e.pair[0], e.pair[1]); (G.pairs = G.pairs || {})[k] = clamp((G.pairs[k] || 0) + e.pair[2], -6, 8); }
      if (e.bondOf2) for (const [id, n] of e.bondOf2) bondAdd(G.men.find(x => x.id === id), n);
      if (e.hurtOne) { const m = G.men.find(x => x.id === e.hurtOne); if (m && !m.wound) m.wound = 1; }
      if (e.split) { const [a, b] = e.split.map(id => G.men.find(x => x.id === id)); if (a && b && grpOf(a) === grpOf(b)) { const opts2 = ['left', 'centre', 'right'].filter(g => g !== grpOf(a)); b.grp = opts2[0]; } } }
    // ==== FESTIVALS AND LOCAL LAWS (new games): towns keep their own yearly days and their own rules, drawn from their history
    const factById = id => W.facts.find(x => x && x.id === id);
    const plainFact = f => { if (!f) return ''; const t = String(R(f) || '').replace(/ \([^)]*\)/g, '').trim(); return t && !/[.!?]$/.test(t) ? t + '.' : t; };
    const SEASON_N = { 1: 'spring', 2: 'summer', 3: 'autumn', 4: 'winter' };
    const festSeason = F => 1 + Math.floor(h01(F.place + F.fest, 'fs') * 4);
    function lawArrive(pn) { const p = W.places[pn]; if (!p) return; const seen = G.lawSeen || (G.lawSeen = {}); if (seen[pn]) return; const L = (W.laws || []).find(l => l.fac === p.holder); if (!L) return; seen[pn] = 1; const lk = L.fac + '|' + L.law; if (seen[lk]) return; seen[lk] = 1;
      feed(`${pn} lives under a law ${L.fac} made in ${L.y}: ${L.law}. The watch at the gate makes sure the company knows it.`, 'company'); }
    function festDue() { if (RV < 3 || !G.at) return null; const F = (W.festivals || []).find(f => f.place === G.at && festSeason(f) === W.season); if (!F) return null; const k = F.place + '|' + F.fest; if ((G.festSeen || {})[k] === W.year) return null; return F; }
    function festScene(F) { (G.festSeen = G.festSeen || {})[F.place + '|' + F.fest] = W.year; G.lastTalk = G.T; const pn = F.place, start = factById(F.cause), why = start && factById(start.cause);
      const best = G.men.filter(m => !m.wound).sort((a, b) => b.lvl + (b.trait === 'brute' ? 2 : 0) - a.lvl - (a.trait === 'brute' ? 2 : 0))[0];
      const won = best && r() < .35 + .08 * best.lvl + (best.trait === 'brute' ? .15 : 0); const cost = Math.max(10, G.men.length * 4), joins = r() < .5;
      scene({ kind: 'talk', man: best ? best.id : null, title: `${cap1(F.fest)} in ${pn}`, text: `The company has arrived in ${pn} for ${F.fest}, which the town holds every ${SEASON_N[W.season] || 'year'}. It started in ${F.y}. ${why ? `${plainFact(why)} After that, ` : ''}${(why && start && why.actor === start.actor && start.snap && start.snap.actor ? plainFact(start).replace(start.snap.actor.name, start.snap.actor.name.split(' ')[0]) : plainFact(start)).replace(/, held every year since\./, '.')} The streets are full of people.`,
        opts: [opt('join', 'Let the men join in', `${money(cost)} for food and drink`, { t: 'The men eat, drink and dance until late. For one night nobody talks about the next job.', eff: { coin: -cost, morale: 6, bondAll: 1 } }),
          ...(best ? [opt('games', `Put ${best.name.split(' ')[0]} in the wrestling`, 'The town holds games; a win makes your name here', won ? { t: `${best.name} throws three men in a row and wins the purse. The crowd chants the company's name.`, eff: { bondOf: [best.id, 2], coin: 40, fame: 3, morale: 3 } } : { t: `${best.name} is thrown in the second bout and laughs about it all night.`, eff: { morale: 1 } })] : []),
          opt('recruit', 'Look for recruits in the crowd', 'Young men at a festival are easy to talk round', joins ? { t: 'A farmer\'s son who has had enough of farming signs on.', eff: { recruit: (W.places[pn] || {}).people || 'Roduro' } } : { t: 'Nobody signs on. They are here to enjoy themselves, not to join a war.', eff: {} }),
          opt('pass', 'Keep the men in camp', '', { t: 'The men watch the lights from outside the town. Nobody is happy about it.', eff: { morale: -2 } })] }); }
    // ---- 4. the night before
    const VOICE = { steady: (n, k) => h01(k, 'vo') < .5 ? `${n} checks every strap twice, then sleeps like a stone.` : `${n} sits by the fire mending a strap, and says little.`, brute: (n, k) => h01(k, 'vo') < .5 ? `${n} sharpens an axe and says, loud enough for all, that tomorrow will be short.` : `${n} wrestles two of the younger swords by the fire and beats them both.`, scout: (n, k) => h01(k, 'vo') < .5 ? `${n} slips off before dark and comes back knowing the ground ahead.` : `${n} goes up the nearest rise at dusk and stays there until it is too dark to see.`, medic: (n, k) => h01(k, 'vo') < .5 ? `${n} lays out bandages and needles for tomorrow's wounded.` : `${n} goes round the camp looking at old cuts and makes two men change their wrappings.`, archer: n => `${n} waxes a bowstring by the fire and counts arrows twice.`, mage: n => `${n} sits apart, murmuring a ward over the camp.`, knife: n => `${n} says the best fights are the ones the other side never knew they were in.`, oath: n => `${n} tells an old company story, and the young ones laugh too loudly.` };
    const SAYS = { steady: 'Sleep. Tomorrow comes whether you worry or not.', brute: 'It will be short tomorrow. I will make sure of it.', scout: 'I walked the ground before dark. There is a dip on the left where we can come in unseen.', medic: 'I have the bandages ready. Try not to need them.', archer: 'Give me a clear line and I will thin them before you close.', mage: 'Something is listening out there. I will keep it off us.', knife: 'The best fights are the ones they never knew they were in.', oath: 'I have done this thirty times. The night before is the worst part.' };
    function openEve(c) { const fam = FAMILY(c); const men = G.men.filter(m => !m.wound); const tr = men.filter(x => x.trait && VOICE[x.trait]); const h = String(c.id).split('').reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7); const m = tr.length ? tr[h % tr.length] : [...men].sort((a, b) => b.lvl - a.lvl)[0];
      const mood = G.morale >= 70 ? 'The men are in good heart.' : G.morale >= 40 ? 'The men are quiet.' : 'The men are sullen, and some watch the road home.';
      const p = jp(c);
      const E2 = RV >= 3 ? eveScene(c) : null; scene({ kind: 'eve', c, title: 'The night before', speaker: E2 ? E2.speaker :  m ? swordSpk(m) : null, say: E2 ? E2.say : m ? (SWORD_SAY[m.trait] ? [].concat(SWORD_SAY[m.trait][PE4(m.people)]).find((x, i, a) => i === Math.floor(h01(m.id + '|' + c.id, 'sw') * a.length)) : SAYS[m.trait] || ['We are ready, captain. Say the word.', 'Ready, captain. Say the word.', 'We are ready when you are, captain.', 'We are ready, captain. Say the word and we go.'][PE4(m.people)]) : null, text: E2 ? E2.text : `${du(G.pos, c) <= .5 ? `You make camp right beside ${c.kind === 'delve' ? c.title.replace(/^Delve into /, '') : c.place}.` : `You make camp within a morning of ${c.kind === 'delve' ? c.title.replace(/^Delve into /, '') : c.place}.`} ${mood} ${m ? (m.trait && VOICE[m.trait] ? VOICE[m.trait](m.name, m.id + '|' + c.id) : `${m.name} keeps the first watch, staring into the dark.`) : ''}`,
        lines: p.lore.length ? [p.lore[0]] : [],
        opts: (() => { const K = foeKind(c), nd = 2 + (fam === 'beast' ? 1 : 0), pc = chance('fieldcraft', nd), nightE = { skill: 'fieldcraft', diff: nd, win: { edge: 1 }, lose: { alert: 1 } }, waitE = { days: 1, morale: 3, heal: 1, alert: 1 };
          if (K.def) return [opt('dawn', 'Let the men sleep', 'Rested men and a little more heart; no risk', { eff: { morale: 2 }, t: 'The men sleep, with a watch set. You are up before first light.' }),
            opt('night', 'Put watchers out in the dark', `Fieldcraft check, about ${pc}%: an edge if they see how the attack will come; if they are caught, the attackers know what to expect`, { ...nightE, okT: 'Your watchers come back before dawn. You know which way the attack will come.', badT: 'One of your watchers is caught out in the dark. Whatever is coming now knows where you stand.' }),
            opt('wait', 'Spend a day on the defences', 'Costs a day; the wounded mend, but the work can be seen from far off', { eff: waitE, t: 'You spend a day digging and stacking. The wounded rest. Anyone watching now knows the place is defended.' })];
          if (K.beast) return [opt('dawn', 'Go in at first light', 'Rested men and good light to hunt by; no risk', { eff: { morale: 2 }, t: 'You sleep, and wake before first light.' }),
            opt('night', `Creep up on ${K.nounP} lair in the dark`, `Fieldcraft check, about ${pc}%: an edge if you get close unheard; if not, ${K.noun} know${K.s} you are coming`, { ...nightE, okT: `You get close unheard. ${cap1(K.noun)} ${K.have} not stirred.`, badT: `The wind turns and carries your smell ahead of you. ${cap1(K.noun)} know${K.s} you are there.` }),
            opt('wait', 'Wait a day and watch the lair', `Costs a day; the wounded mend, but ${K.noun} will catch your scent`, { eff: waitE, t: `You watch for a day. The wounded rest, but the wind was against you: ${K.noun} ${K.have} your scent and will be wary.` })];
          return [opt('dawn', 'Go in at first light', 'Rested men and a little more heart; no risk', { eff: { morale: 2 }, t: 'You sleep, and wake before first light.' }),
            opt('night', 'Go in by night', `Fieldcraft check, about ${pc}%: an edge if it works; if not, they expect you`, { ...nightE, okT: 'You come on them unready.', badT: 'A dog barks, or something wakes. They know.' }),
            opt('wait', 'Wait a day and watch', 'Costs a day; the wounded mend, but they will expect you', { eff: waitE, t: 'You watch for a day. The wounded rest, but you were seen: they will expect you.' })]; })() });
    }
    // ---- 5. the standoff (set on the battle when it is the job's last fight)
    function standoff(B) { const c = B.c; if (RV >= 3 && c && c.nem) { const n = (G.nems || []).find(x => x.id === c.nem); if (n) { nemTaunt(n); return; } } if (!c || c !== G.job || !c.jobBeats) return; if (G.enc && G.enc.i < G.enc.stages.length - 1) return;
      const cp = capP(); const capN = cp ? cp.name.split(' ')[0] : 'Your captain';
      let foe;
      if (c.kind === 'beast') { const b = W.beasts.find(x => x.id === c.beast); foe = b ? `${cap1(b.name || b.kind)} comes out of the dark towards you.` : 'Something huge comes out of the dark.'; }
      else if ((c.kind === 'menace' || c.kind === 'bounty' || c.kind === 'manhunt') && P(c.menace || c.target)) { const p = P(c.menace || c.target); foe = `${fullN(p)} steps out in front of the band. "${pick(['Sellswords. Someone paid you to die here.', 'You came a long way to bleed.', `Whoever hired you, I will visit them next.`, 'Turn round now and I will let you keep your boots.'])}"`; }
      else if (c.kind === 'rivalco') foe = `${cap1(c.guildRival)} form up across the field, shields locked. Their captain spits and raises a hand.`;
      else if (c.kind === 'war') foe = `The host of ${c.target} fills the far side of the field, banners and spears without end.`;
      else foe = `Ahead of you, ready to fight: ${theFoe(foeName(c))}.`;
      const ours = G.morale >= 60 ? `${capN} draws, and the company roars behind ${pro(cp).him}.` : G.morale >= 30 ? `${capN} draws. The company closes up, grim.` : `${capN} draws. Behind ${pro(cp).him}, some of the company look at each other.`;
      B.standoff = { foe, ours }; }
    // ---- 6. the return
    function openDebrief(d) { const c = d.c; const g = jobGiver(c); const good = d.res === 'win' || d.res === 'yield';
      const where = null;
      const line = c.self ? 'Back at camp, you count what you carried out.' : c.own ? 'Your own people turn out to cheer the company home.'
        : g ? (good ? `${fullN(g)} hears your report${where ? ` at ${where}` : ''} and pays what was promised.` : `${fullN(g)} hears your report and pays part of what was promised.`)
        : `Word reaches ${c.guild || c.employer || 'the people who wanted it done'} that the job is done.`;
      if (good && !c.self && !c.own && c.employer && W.factions[c.employer]) { A.L(c.employer, FN).trust += .3; if (g) warmHouse(g, 1); }
      const gv = g ? voiceOf(g) : null; const quote = c.self || c.own || !g ? null : (good ? (RV >= 3 ? useLeast('thx' + gv.i, THANKS[gv.i]) : pick(THANKS[gv.i])) : HALF[gv.i]).replace('my house', US[gv.rank]);
      if (RV >= 3) return debrief2(d, c, g, good, quote);
      { const ch = G.chron && G.chron[0]; if (ch && ch.title === c.title && ch.story) { ch.story.push(line); if (quote) ch.story.push(`${fullN(g)} said: “${quote}”`); } }
      scene({ kind: 'debrief', c, title: good ? 'Back with the news' : 'Half the job', speaker: quote ? spk(g, giverTag(g, c)) : null, say: quote, text: line, lines: [good ? `In the taverns people are already telling the story: ${cname} ${pick(['did what was asked', 'got the job done', 'came back with the proof'])}${c.employer && W.factions[c.employer] && !c.own ? ` for ${c.employer}` : ''}.` : c.self || c.own || (!c.employer && !c.guild) ? 'In the taverns they say the company only managed half of it.' : `In the taverns they say the company did half of what ${c.employer || c.guild} paid for.`], opts: [opt('ok', 'On to the next', '')] });
    }

    // ---- applying a choice
    function effApply(c, eff) { if (!eff) return; const p = jp(c);
      if (eff.edge) p.edge += eff.edge; if (eff.alert) p.alert += eff.alert; if (eff.food) p.food += eff.food; if (eff.lore) p.lore.unshift(eff.lore);
      if (eff.morale) G.morale = clamp(G.morale + eff.morale, 0, 100); if (eff.fame) fame(eff.fame);
      if (eff.wound) for (let i = 0; i < eff.wound; i++) { const pool = G.men.filter(m => m.wound < 2); if (pool.length) pick(pool).wound++; }
      if (eff.heal) for (const m of G.men) if (m.wound) m.wound--;
      if (eff.days) advance(eff.days); }
    function gone(c) { if (stillThere(c)) return false; storyJobEnd(c, 'gone'); feed(`${c.title}: someone else got there first. No one owes you for it.`, 'company'); refundAdv(c, 'The job is gone.'); if (G.job === c) { G.job = null; G.dest = null; } G.scene = null; G.state = 'camp'; return true; }
    function engage(c) { // the moment of contact: night-before scene first, then the encounter or the fight
      if (gone(c)) return;
      if (c.jobBeats && !c.eveDone && !['escort', 'smuggle', 'garrison'].includes(c.kind)) { c.eveDone = true; if (RV < 3 || eveWorth(c)) { openEve(c); return; } }
      if (!startEnc(c)) startBattle(c, foeName(c)); }
    const lateFor = o => { const d = o.days || (o.eff && o.eff.days) || 0; return d > 0 && G.letters.length > 0 && crosses(d); };
    function sceneAct(k) { const S = G.scene; if (!S || G.state !== 'scene') return; if (S.kind === 'tour') return tourAct(k); if (['sp', 'grp', 'wild', 'talk', 'uq'].includes(S.kind) || (S.kind === 'lord' && R25()) || (['way', 'toll', 'chat'].includes(S.kind) && R26())) return xSceneAct(S, k); const c = S.c;
      if (S.result && k === 'next') { G.scene.result = null; return sceneNext(S); }
      const o = (S.opts || []).find(x => x.k === k); if (!o || lateFor(o)) return;
      if (o.cost) { if (pf$().coin < o.cost) { sceneLine("You can't afford it.", 'bad'); return; } pf$().coin -= o.cost; }
      if (S.kind === 'brief') {
        if (k === 'sell') { const amt = sellPrice(c); const emp = W.factions[c.employer]; emp.coin -= amt; pf$().coin += amt; A.L(c.employer, FN).trust += .15; dropLead(c); feed(`You sold what you heard to ${c.employer} for ${money(amt)}.`, 'good'); G.scene = null; G.state = 'camp'; return; }
        if (k === 'decline') { if (c.sid) { G.storyJobs = (G.storyJobs || []).concat([c]); G.scene = null; G.state = 'camp'; delete c.jobBeats; delete c.prep; return; } if (G.at && !(c.self && c.kind === 'delve')) (G.boards[G.at] = G.boards[G.at] || []).push(c); G.scene = null; G.state = 'camp'; delete c.jobBeats; delete c.prep; return; }
        if (k === 'press') { S.opts = S.opts.filter(x => x.k !== 'press'); const t = Math.min(2, Math.floor((A.L(c.employer, FN).trust || 0) / 3)); const g = jobGiver(c); const gn = g ? fname(g) : 'They';
          if (beatChk('speech', 2 - t)) { const p = jp(c); p.edge++; const l0 = p.lore.shift(); const d = pressDetail(c, g);
            const said = d ? d.say : l0 ? sent(l0) : `${cap1(foeName(c) === c.title ? 'the ones you are after' : foeName(c))} keep their best fighters together and leave the edges thin.`; const use = d ? d.use : 'You see how you could use that.';
            S.lines.push(said); tell(c, `When you asked for more, ${gn} told you this: ${said}`); sceneLine(`${gn} thinks for a moment, then tells you: “${said}” ${use === 'You see how you could use that.' ? use : `You see how you could use that. ${use}`} (You have an edge in the coming fight.)${c.lied ? ` Then, a little reluctantly, ${gn} admits there are more of them than ${g ? 'they' : 'anyone'} first said: strength about ${Math.round(c.E)}, not ${Math.round(c.Est)}.` : ''}`, 'good'); if (c.lied) c.known = true; }
          else sceneLine(`“${g ? NOMORE[voiceOf(g).i].replace('my house', US[voiceOf(g).rank]) : 'That is all I know.'}” ${gn} has nothing more to tell you.`, ''); return; }
        if (k === 'go') { if (RV >= 18 && !LEGACY && URG(c.kind) && !c.by) { const pl0 = plan(c.x, c.y); c.by = G.T + (pl0 && pl0.days || 0) + 5; } tell(c, c.self ? `The company decided to go into ${c.title.replace(/^Delve into /, '')}. ${c.desc}` : `${c.hiredBy ? cap1(c.hiredBy) : 'Someone'} hired the company. ${c.desc}`); if (c.kind === 'garrison') { G.scene = null; G.state = 'camp'; return garrison(c); } return openPrep(c); } return; }
      if (S.kind === 'prep') { const p = jp(c);
        if (k === 'auto' && RV >= 18 && !LEGACY) { const did = sergeant(c, false); if (G.over) return; tell(c, did.length ? `The sergeant saw to it: he ${did.map(x => x.replace(/^buy/, 'bought').replace(/^hire/, 'hired').replace(/^ask/, 'asked').replace(/^send/, 'sent')).join(', ')}.` : 'The sergeant had nothing to add.'); k = 'set'; }
        if (k === 'food') { tell(c, 'Before setting out, you bought extra food.'); p.done.food = 1; p.food += 6; G.morale = clamp(G.morale + 2, 0, 100); return openPrep(c, { text: 'Sacks of meal, smoked meat, a cask. The men eat well tonight.', kind: 'good' }); }
        if (k === 'guide') { tell(c, 'You hired a local guide who knew the ground.'); p.done.guide = 1; if (RV < 18 || LEGACY || /forest|hills|bog|rocky|mountain|snow|marsh/.test(terrainName(c))) p.edge++; p.guide = 1; return openPrep(c, { text: 'A local who knows every track. (An edge in the fight, and safer roads.)', kind: 'good' }); }
        if (k === 'ask') { p.done.ask = 1; const l = p.lore.shift(); tell(c, l ? `In the taverns you learned this: ${l}` : 'You asked around the taverns and learned nothing.'); if (l) { p.lore.unshift(l); if (r() < .5 && (RV < 18 || LEGACY || !foeKind(c).beast)) p.edge++; } return openPrep(c, { text: l ? `In a tavern: ${l}` : 'Nobody here knows anything worth the drink.', kind: l ? 'good' : '' }); }
        if (k === 'scout') { p.done.scout = 1; advance(2); if (G.over) return; const ok = beatChk('scouting', 2); if (ok) { p.edge++; c.known = true; } else p.alert++; const truth = ok && c.Est ? (Math.abs(c.E / c.Est - 1) > .15 ? ` They counted the enemy: ${c.E > c.Est ? 'stronger' : 'weaker'} than you were told, strength about ${Math.round(c.E)} rather than ${Math.round(c.Est)}.` : ' Their numbers match what you were told.') : ''; tell(c, ok ? 'Your scouts went ahead and came back knowing the ground.' : 'Your scouts went ahead but were seen, so the enemy was warned.'); return openPrep(c, ok ? { text: 'Your scouts come back knowing the ground. (An edge in the fight.)' + truth, kind: 'good' } : { text: foeKind(c).beast ? `Your scouts got too close. (${cap1(foeKind(c).noun)} will be wary.)` : 'Your scouts were seen. (The enemy will expect you.)', kind: 'bad' }); }
        if (k === 'set') { G.scene = null; G.state = 'camp'; G.job = c; dropLead(c); if (c.caravan) c.until = G.T + Math.round(c.cdays * 1.7) + 20;   /* rules 17: a caravan's time runs from when you take it */ if (RV >= 9 && c.adv && !c.advPaid) { const emp = W.factions[c.employer]; const a = Math.min(c.adv, emp ? Math.max(0, emp.coin) : c.adv); if (emp) emp.coin -= a; pf$().coin += a; c.adv = a; c.advPaid = true; book(a, 'Pay up front', c.employer); feed(`${cap1(c.employer)} pay ${money(a)} up front.`, 'good'); } G.dest = { x: c.x, y: c.y, name: c.kind === 'delve' ? null : c.place }; planRoad(c);
          if (du(G.pos, c) <= 2.5 && c.kind !== 'escort' && c.kind !== 'smuggle') return engage(c);
          feed(`Took the contract: ${c.title}. ${c.kind === 'escort' ? 'The carts set out with you when you march.' : 'It is marked on your map.'}`); return; } return; }
      // road and night-before choices: a check or a plain effect, then a result line, then carry on
      if (S.kind === 'road' || S.kind === 'eve') { let txt = '', kind = '';
        if (o.skill) { const ok = beatChk(o.skill, o.diff); effApply(c, ok ? o.win : o.lose); txt = ok ? o.okT : o.badT; kind = ok ? 'good' : 'bad'; }
        else { effApply(c, o.eff); txt = o.t || (o.eff ? 'Done.' : 'You carry on.'); }
        if (G.over) return; tell(c, `${S.kind === 'eve' ? 'The night before the fight' : `On the road (${S.title.toLowerCase()})`}, you chose to ${(o.label.charAt(0).toLowerCase() + o.label.slice(1)).replace(/\s*\([^)]*\)\s*$/, '')}. ${txt}`); G.scene.result = { text: txt, kind }; G.scene.opts = [opt('next', S.kind === 'eve' ? 'To it, then' : 'Carry on', '')]; return; }
      if (S.kind === 'debrief') { G.scene = null; G.state = 'camp'; return; } }
    function sceneNext(S) { const c = S.c; G.scene = null; G.state = 'camp';
      if (S.kind === 'road') { if (G.job === c && G.resume) { const rs = G.resume; G.resume = null; march(rs.x, rs.y, { name: rs.name, cont: true }); } return; }
      if (S.kind === 'eve') { if (G.job === c && !gone(c)) { if (!startEnc(c)) startBattle(c, foeName(c)); } return; } }
    function sceneView() { const S = G.scene; if (!S) return null; return { kind: S.kind, title: S.title, who: S.who || null, text: S.text, say: S.say || null, aside: S.aside || null, lines: S.lines || [], speaker: S.speaker || null, est: S.c && S.c.Est && ['brief', 'prep'].includes(S.kind) ? { told: Math.round(S.c.Est), counted: S.c.known ? Math.round(S.c.E) : null } : null, facs: S.c && S.kind === 'brief' ? jobFacs(S.c) : null, result: S.result, prep: S.c && S.c.prep ? { edge: S.c.prep.edge, alert: S.c.prep.alert, food: S.c.prep.food } : null, opts: (S.opts || []).map(o => { const late = lateFor(o); return { k: o.k, label: o.label, sub: late ? 'Your letters must be answered before the season turns. Do something quicker first.' : o.sub || '', cost: o.cost || 0, can: (!o.cost || pf$().coin >= o.cost) && !late }; }) }; }

    // ==== EXPLORATION: a map you uncover, small places, things in the wild, the book, hidden groups ====
    // Everything here is made once from the world seed (its own dice, XR) or rolled on the game's dice r()
    // inside actions, so saves still replay exactly.
    const XR = (() => { let s = ((opts.seed || 1) * 48271 + 11) % 2147483647; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    const xpick = a => a[Math.floor(XR() * a.length)];
    // ---- 1. fog: cells the company has seen
    function seenInit() { if (!G.seen) { G.seen = new Uint8Array(NC * NR); G.seenN = 0; G.soldN = 0; G.kp = G.kp || {}; G.fogVer = 0; } }
    const sightRad = () => 3 + (G.gear.scouts || 0);
    const seenAt = q => { seenInit(); const [x, y] = cellOf(q); return !!G.seen[y * NC + x]; };
    function hear(name) { seenInit(); if (name && W.places[name] && !G.kp[name]) G.kp[name] = 'heard'; }
    function reveal(q, rad) { seenInit(); const [cx, cy] = cellOf(q); let n = 0;
      for (let y = Math.max(0, cy - rad); y <= Math.min(NR - 1, cy + rad); y++) for (let x = Math.max(0, cx - rad); x <= Math.min(NC - 1, cx + rad); x++) {
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) > rad * rad) continue; const i = y * NC + x; if (!G.seen[i]) { G.seen[i] = 1; n++; } }
      if (!n) return 0; G.seenN += n; G.fogVer++;
      for (const p of live()) if (G.kp[p.name] !== 'seen' && seenAt(p)) G.kp[p.name] = 'seen';
      for (const s of SP()) if (!G.spSeen[s.id] && seenAt(s)) G.spSeen[s.id] = 1;
      return n; }
    const mapsWorth = () => Math.max(0, Math.round((G.seenN - G.soldN - 0) * .7));

    // ---- 2. small places around the towns (made once per world)
    const SP_KINDS = {
      shrine: { type: 'shrine', what: 'a small roadside shrine', keep: 'keeper', act: ['pray', 'Pray and rest (half a day)', 'The men rest and feel better: heart rises'] },
      mill: { type: 'homestead', what: 'a water mill', keep: 'miller', act: ['buy', 'Buy meal and bread (about 20 coins)', 'The men eat well tonight: heart rises'] },
      farm: { type: 'homestead', what: 'a farmstead with a few fields', keep: 'farmer', act: ['buy', 'Buy food from the farm (about 20 coins)', 'The men eat well tonight: heart rises'] },
      inn: { type: 'homestead', what: 'a roadside inn', keep: 'innkeeper', act: ['rest', 'Take beds for the wounded (about 40 coins)', 'Wounded men heal a step'] },
      tower: { type: 'tower', what: 'an old watchtower', keep: 'watchman', act: ['look', 'Climb the tower and look out', 'You see far across the country around it'] },
      hermit: { type: 'shrine', what: 'a hermit\'s hut', keep: 'hermit', act: ['ask', 'Ask the hermit about the old days', 'The hermit remembers things the towns have forgotten'] },
      smithy: { type: 'homestead', what: 'a country smithy', keep: 'smith', act: ['mend', 'Have blades and mail mended (about 30 coins)', 'The men feel readier: heart rises'] },
      tomb: { type: 'barrow', what: 'an old family tomb', keep: 'tomb-warden', act: ['honour', 'Pay your respects', 'Word gets round that the company honours the dead: renown'] },
      quarry: { type: 'cave', what: 'a stone quarry', keep: 'quarry master', act: ['hire', 'Ask for strong hands to join you', 'Sometimes a quarryman will sign on'] },
      charcoal: { type: 'camp', what: 'a charcoal-burners\' camp in the woods', keep: 'charcoal-burner', act: ['buy', 'Buy food and firewood (about 20 coins)', 'The men eat well tonight: heart rises'] },
    };
    let _sp = null;
    function SP() { if (_sp) return _sp; _sp = []; seenInit(); G.spSeen = G.spSeen || {}; let id = 0;
      const towns = live().slice().sort((a, b) => a.name < b.name ? -1 : 1);
      for (const t of towns) { const n = t.size >= 6000 ? 4 : t.size >= 3000 ? 3 : t.size >= 900 ? 2 : 1;
        for (let k = 0; k < n; k++) { let q = null;
          for (let tries = 0; tries < 30 && !q; tries++) { const a = XR() * 6.283, d = (2.5 + XR() * 5) * CELL; const c = { x: t.x + Math.cos(a) * d, y: t.y + Math.sin(a) * d };
            if (isLand(c) && (RV < 27 || ch(...cellOf(c)) !== 'v') && live().every(p => du(p, c) > 1.8) && _sp.every(s => du(s, c) > 1.6)) q = c; }
          if (!q) continue; const terr = terrainName(q); const pool = Object.keys(SP_KINDS).filter(k2 => k2 !== 'charcoal' || /forest/.test(terr)).filter(k2 => k2 !== 'quarry' || /hills|rocky|mountain/.test(terr) || XR() < .3);
          const kind = xpick(pool); const pe = t.people || 'Roduro'; const name = cap1(newN(pe)); const sex = XR() < .5 ? 'F' : 'M';
          const state = xpick(['busy', 'busy', 'quiet', 'quiet', 'troubled', 'abandoned']);
          const label = kind === 'shrine' ? `the shrine near ${t.name}` : kind === 'tower' ? `the old tower above ${t.name}` : kind === 'hermit' ? `${name.split(' ')[0]}'s hut` : kind === 'tomb' ? `the ${name.split(' ').slice(-2).join(' ')} tomb` : `${name.split(' ')[0]}'s ${kind === 'farm' ? 'farm' : kind === 'charcoal' ? 'charcoal camp' : kind}`;
          _sp.push({ id: 'sp' + (id++), kind, town: t.name, x: q.x, y: q.y, keeper: { id: 'k' + id + name, name, people: PEOPLE_NAME[pe] || pe, sex, fac: t.holder }, state, label: cap1(label) }); } }
      return _sp; }
    const spAt = q => SP().find(s => du(s, q) <= 1.2);

    // ---- 7. hidden groups out in the wild (made once per world)
    const GRP_KINDS = {
      outlaws: { what: 'an outlaw camp', men: 'outlaws', say: ['Turn round, or pay the road toll.', 'You are a long way from any town to be asking questions.'] },
      cult: { what: 'a cult\'s hidden gathering place', men: 'cultists', say: ['You have walked onto holy ground. Speak softly.', 'The old powers listen out here, where the towns do not.'] },
      refugees: { what: 'a camp of refugees', men: 'refugees', say: ['We have nothing worth taking. Please, let us be.', 'We lost our homes. Have you food to spare?'] },
      smugglers: { what: 'a smugglers\' hideout', men: 'smugglers', say: ['Nobody comes here by chance. What do you want?', 'If you are not toll-men, we can talk business.'] },
      deserters: { what: 'a deserters\' camp', men: 'deserters', say: ['We are done with lords and their wars.', 'If you have come to drag us back, you will have to fight for it.'] },
    };
    let _grp = null;
    const lcThe = t => /^(The|A|An) /.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;
    function GRP() { if (_grp) return _grp; _grp = []; G.grp = G.grp || {}; const kinds = Object.keys(GRP_KINDS); const towns = live();
      for (let i = 0; i < 6; i++) { let q = null;
        for (let tries = 0; tries < 60 && !q; tries++) { const t = xpick(towns), a = XR() * 6.283, d = (7 + XR() * 9) * CELL; const c = { x: t.x + Math.cos(a) * d, y: t.y + Math.sin(a) * d };
          if (isLand(c) && towns.every(p => du(p, c) > 5) && _grp.every(g => du(g, c) > 8)) q = c; }
        if (!q) continue; const kind = kinds[i % kinds.length]; const near = towns.slice().sort((a, b) => du(a, q) - du(b, q))[0]; const pe = near.people || 'Roduro';
        const lead = cap1(newN(pe)); const PL = ['Ash Hollow', 'the Split Oak', 'Grey Ford', 'the Old Quarry', 'Crow Hill', 'the Sunken Road', 'Thorn Dell', 'the Burnt Mill', 'Cold Spring', 'Fox Gully'].filter(n => !_grp.some(g => g.place === cap1(n))); const place = cap1(xpick(PL));
        _grp.push({ id: 'g' + i, kind, x: q.x, y: q.y, near: near.name, nearFac: near.holder, name: `the ${GRP_KINDS[kind].men} at ${lcThe(place)}`, place, E: kind === 'refugees' ? 3 : 6 + XR() * 10, lead: { id: 'gl' + i + lead, name: lead, people: PEOPLE_NAME[pe] || pe, sex: XR() < .5 ? 'F' : 'M', fac: null } }); }
      return _grp; }
    const gst = g => (G.grp = G.grp || {})[g.id] = (G.grp[g.id] || { found: false, clues: 0, stance: 'unknown', last: -999 });
    const grpAt = q => GRP().find(g => gst(g).found && gst(g).stance !== 'gone' && du(g, q) <= 1.5);
    function clue(g, how) { const s = gst(g); if (s.found) return; s.clues++; note('pl', g.name, how); if (s.clues >= 2) { s.found = true; reveal(g, 2); feed(`You have pieced it together: ${g.name}, out in the wild ${dirFrom(W.places[g.near], g)} of ${g.near}. It is marked on your map.`, 'good'); } }
    function findGroup(g) { const s = gst(g); if (s.found) return; s.found = true; feed(`The company came upon ${GRP_KINDS[g.kind].what}: ${g.name}. It is marked on your map.`, 'good'); note('pl', g.name, `${cap1(GRP_KINDS[g.kind].what)} ${dirFrom(W.places[g.near], g)} of ${g.near}, led by ${g.lead.name}.`); }
    const dirFrom = (a, b) => { if (!a) return 'somewhere'; const dx = b.x - a.x, dy = b.y - a.y; const ang = Math.atan2(-dy, dx) * 180 / Math.PI; return ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'][Math.round(((ang + 360) % 360) / 45) % 8]; };

    // ---- 6. the book: what you have learned about houses, people and places
    function note(sec, key, text) { if (!key) return; const C = G.codex = G.codex || { f: {}, p: {}, pl: {} }; const e = C[sec][key] = C[sec][key] || { T: G.T, notes: [] }; if (text && !e.notes.includes(text)) { e.notes.push(text); if (e.notes.length > 12) e.notes.shift(); } return e; }
    function meetPerson(p) { if (!p || !p.id) return; const C = G.codex = G.codex || { f: {}, p: {}, pl: {} }; if (!C.p[p.id]) C.p[p.id] = { T: G.T, notes: [], name: p.name, people: p.people, sex: p.sex, fac: p.fac, tag: p.tag || '' }; if (p.fac && p.fac !== '__company') note('f', p.fac); }
    function codexView() { const C = G.codex || { f: {}, p: {}, pl: {} };
      const houses = Object.keys(C.f).filter(n => W.factions[n]).map(n => { const f = W.factions[n], ld = P(f.leader);
        const foes = Object.keys(W.factions).filter(o => o !== n && o !== FN && !W.factions[o].gone && ((A.peek(n, o).griev || 0) >= 3 || (A.peek(o, n).griev || 0) >= 3));
        return { name: n, gone: !!f.gone, people: PEOPLE_NAME[f.people] || f.people || '', towns: (f.places || []).filter(p => W.places[p]), leader: ld && !ld.died ? fullN(ld) : null, foes, rel: relTo(n), notes: C.f[n].notes }; });
      const people = Object.entries(C.p).map(([id, e]) => ({ id, ...e })).reverse().slice(0, 60);
      const places = Object.entries(C.pl).map(([n, e]) => ({ name: n, notes: e.notes })).reverse().slice(0, 60);
      return { houses, people, places }; }

    // ---- rules 10: odd work at small places and from people met in the country; errands paid on delivery; scouting parties
    const dayCost = () => wagesDay() + upkeepDay();
    const SP_JOBS = { farm: ['harvest', 'flock', 'carry', 'watch'], mill: ['carry', 'toll', 'haul'], inn: ['guest', 'rowdies', 'watch'], smithy: ['blades', 'thieves', 'haul'], quarry: ['haul', 'deepcut', 'carry'], charcoal: ['cut', 'woodbeast', 'outlaws'], shrine: ['pilgrims', 'offerings', 'vigil'], hermit: ['lost', 'highbeast'], tower: ['dispatch', 'roadmen', 'watch'], tomb: ['robbers', 'vigil'] };
    const CARRY_GOODS = { farm: 'cheese and salt pork', mill: 'sacks of flour', quarry: 'a cart of dressed stone', smithy: 'a load of finished blades', inn: 'a merchant and his mules', shrine: 'a party of pilgrims', tower: 'the watchman\'s report', any: 'a sealed letter' };
    function beastFoe(q) { const t = terrainName(q); if (/forest/.test(t)) return pick(['a pack of wolves', 'a great boar']); if (/hills|rocky|mountain/.test(t)) return pick(['a cave bear', 'wild dogs']); if (/bog/.test(t)) return pick(['marsh wolves', 'a great boar']); return pick(['wild dogs', 'a pack of wolves']); }
    function errandTo(q, not) { const all = live().filter(p => p.name !== not && W.places[p.name]).map(p => ({ p, d: estDays(q, p) })).filter(x => x.d >= 1 && x.d <= 8).sort((a, b) => a.d - b.d || (a.p.name < b.p.name ? -1 : 1)).slice(0, 4);
      if (all.length) return pick(all).p; const home = not && W.places[not]; return home && isFinite(home.x) && estDays(q, home) >= 1 ? home : null; }
    function jobDef(key, s) { const q = s || G.pos, D = dayCost(), K = s ? SP_KINDS[s.kind] : null, keep = K ? K.keep : 'traveller', town = s ? s.town : (nearestTown(G.pos) || {}).name;
      const E = Math.round((3 + r() * 5 + (s && s.state === 'troubled' ? 2 : 0)) * 10) / 10, fpay = Math.round(Math.max(80 + E * 25, D * 3));
      const labour = (days, label, say) => ({ key, type: 'labour', days, pay: Math.round(D * days * 1.15), label, say });
      const errand = (goods, say, mul) => { if ((G.errands || []).length >= 3) return null; const t = errandTo(q, s && /blades|guest|pilgrims|dispatch/.test(key) ? null : town); if (!t || (G.errands || []).some(e => e.to === t.name)) return null; const d = estDays(q, t);
        return { key, type: 'errand', to: t.name, days: d, pay: Math.round((40 + 30 * d) * (mul || 1)), what: goods, label: `Take ${goods} to ${t.name} (about ${d} day${d === 1 ? '' : 's'} ${dirFrom(q, t)})`, say }; };
      const fight = (enemy, foe, title, say) => ({ key, type: 'fight', enemy, foe, E, pay: fpay, title, label: title, say });
      const watch = (enemy, foe, p, label, say) => ({ key, type: 'watch', enemy, foe, p, E: Math.max(2, E - 1.5), pay: Math.round(D + 20), fpay, label, say });
      switch (key) {
        case 'harvest': return W.season === 2 || W.season === 3 ? labour(5, 'Help bring in the harvest (5 days)', 'The crop will spoil if it stays in the field. I can pay for strong backs.') : labour(3, 'Mend fences and clear the ditches (3 days)', 'The fences are down and the ditches are full. I will pay for the work.');
        case 'haul': return labour(s && s.kind === 'quarry' ? 4 : 3, s && s.kind === 'quarry' ? 'Haul stone to the carts (4 days)' : s && s.kind === 'smithy' ? 'Work the bellows and carry ore (3 days)' : 'Carry sacks and clear the mill-race (3 days)', 'It is heavy work and my own men are worn out. I can pay a fair rate.');
        case 'cut': return labour(4, 'Cut and stack wood for the kilns (4 days)', 'We are behind with the cutting. Many hands would help.');
        case 'carry': return errand(CARRY_GOODS[s ? s.kind : 'any'] || CARRY_GOODS.any, 'The carter has not come. Take this to market and they will pay you there.');
        case 'blades': return errand(CARRY_GOODS.smithy, 'These are owed to a garrison. Get them there and you will be paid well.', 1.4);
        case 'guest': return errand(CARRY_GOODS.inn, 'A merchant under my roof is afraid of the road. He will pay you when he gets there.', 1.2);
        case 'pilgrims': return errand(CARRY_GOODS.shrine, 'These people walk to the holy places. They have little, but they will pay to be safe on the road.', 1.1);
        case 'dispatch': return errand(CARRY_GOODS.tower, 'They must hear what I have seen. The reeve there pays for news.');
        case 'flock': { const f = beastFoe(q); return fight('beast', f, `Hunt down ${f} taking the flock`, 'Something comes down at night and takes the sheep. I have lost six this month.'); }
        case 'woodbeast': case 'highbeast': { const f = beastFoe(q); return fight('beast', f, `Kill ${f} hunting near here`, 'Nobody goes out after dark any more. If you kill it, I will pay what I can.'); }
        case 'deepcut': return fight('beast', 'a cave bear', 'Drive out the bear in the deep cut', 'There is a bear in the deep cut. We cannot work the good stone while it is there.');
        case 'toll': return fight('men', 'toll-men on the bridge', 'Clear the toll-men off the bridge', 'Hard men sit on the bridge and take a toll from everyone. Nobody gave them the right.');
        case 'rowdies': return fight('men', 'drunk deserters', 'Throw out the drunk deserters', 'There are deserters in my common room. They will not pay and they will not leave.');
        case 'thieves': return fight('men', 'charcoal thieves', 'Catch the men stealing iron and charcoal', 'Someone steals my iron and charcoal. I know where they camp.');
        case 'outlaws': return fight('men', 'outlaws in the woods', 'Drive off the outlaws who rob the kilns', 'Outlaws come and take our charcoal and anything else they want.');
        case 'offerings': return fight('men', 'robbers', 'Get back the stolen offerings', 'Robbers took the offerings. They are camped not far off and laughing about it.');
        case 'roadmen': return fight('men', 'robbers on the road', 'Clear the robbers off the road below the tower', 'Robbers wait on the road below. I watch them and can do nothing.');
        case 'robbers': return fight('men', 'grave-robbers', 'Catch the grave-robbers at the tomb', 'Grave-robbers have been digging at the tomb. I know when they come.');
        case 'watch': return s && s.kind === 'inn' ? watch('men', 'deserters', .4, 'Keep the yard tonight (one night)', 'Deserters were seen on the road. I would sleep better with you in the yard.') : s && s.kind === 'tower' ? watch('men', 'robbers', .35, 'Stand the night watch with him (one night)', 'There are lights in the hills at night. Stand the watch with me and I will pay.') : watch('beast', beastFoe(q), .4, 'Guard the barn tonight (one night)', 'Something has been at the stores at night. Keep watch for me.');
        case 'vigil': return s && s.kind === 'tomb' ? watch('men', 'grave-robbers', .55, 'Watch the tomb tonight (one night)', 'They come back on dark nights. Watch with me.') : watch('men', 'robbers', .3, 'Keep vigil at the shrine tonight (one night)', 'Thieves have been at the offering-box. Sit up with me tonight.');
        case 'lost': return { key, type: 'search', pay: Math.round(40 + D), label: 'Find a pilgrim lost in the hills (a day)', say: 'A pilgrim went up into the hills three days ago and has not come down.' };
        case 'keeper': { const t = W.places[town]; if (!t || estDays(q, t) < 1 || (G.errands || []).length >= 3) return null; if ((G.errands || []).some(e => e.to === town)) return null; const d = estDays(q, t); return { key, type: 'errand', to: town, days: d, pay: Math.round(50 + 30 * d), what: `the ${keep} and the cart`, label: `Walk the ${keep} and the cart to ${town} (about ${d} day${d === 1 ? '' : 's'})`, say: 'I would feel safer with you on the road. My sister will pay you when we get there.' }; }
      } return null; }
    function spJobs(s) { if (s.state === 'abandoned') return [jobDef('keeper', s)].filter(Boolean);
      const keys = (SP_JOBS[s.kind] || []).slice(); for (let i = keys.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [keys[i], keys[j]] = [keys[j], keys[i]]; }
      if (s.state === 'troubled') keys.sort((a, b) => (FIGHTJOB.has(b) ? 1 : 0) - (FIGHTJOB.has(a) ? 1 : 0));
      const n = s.state === 'busy' ? 3 : 2, out = []; for (const k of keys) { if (out.length >= n) break; const j = jobDef(k, s); if (j) out.push(j); } return out; }
    const FIGHTJOB = new Set(['flock', 'toll', 'rowdies', 'thieves', 'deepcut', 'woodbeast', 'outlaws', 'offerings', 'highbeast', 'roadmen', 'robbers']);
    function jobSub(j) { if (j.type === 'labour') return `About ${money(j.pay)} for the work; it covers the company's keep and a little more`; if (j.type === 'errand') return `${money(j.pay)} on delivery. You march there yourself`; if (j.type === 'fight') return `A fight (${risk(j.E)}), for ${money(j.pay)}`; if (j.type === 'watch') return `${money(j.pay)} for the night; maybe a fight`; return `${money(j.pay)} if you find them (scouting)`; }
    function doJob(s, j, end) { const q = s || G.pos, town = s ? s.town : (nearestTown(G.pos) || {}).name, emp = s && s.keeper.fac && W.factions[s.keeper.fac] ? s.keeper.fac : town && W.places[town] && W.factions[W.places[town].holder] && W.places[town].holder !== FN ? W.places[town].holder : null;
      const fightNow = (enemy, foe, E, pay, title) => { G.scene = null; G.state = 'camp'; G.resume = null; return startBattle({ id: 'c' + G.T + 'oj' + (s ? s.id : 'w'), kind: 'trouble', enemy, E, x: q.x, y: q.y, place: town, employer: emp, pay, title, desc: s ? `The ${SP_KINDS[s.kind].keep} asked for help.` : 'Folk on the road asked for help.', foe }, null); };
      if (j.type === 'fight') return fightNow(j.enemy, j.foe, j.E, j.pay, j.title);
      if (j.type === 'errand') { (G.errands = G.errands || []).push({ id: 'e' + G.nid++, to: j.to, pay: j.pay, what: j.what, from: s ? s.label : 'a traveller', until: G.T + j.days * 3 + 15 }); const t = W.places[j.to]; if (t) reveal(t, 2);
        return end(`${j.key === 'keeper' ? `The ${s ? SP_KINDS[s.kind].keep : 'keeper'} loads the cart and walks beside you.` : `You take ${j.what}.`} ${j.to} lies ${dirFrom(q, t)}, about ${j.days} day${j.days === 1 ? '' : 's'} away; it is marked on your map. You will be paid ${money(j.pay)} when you get there.`, 'good'); }
      if (j.type === 'labour') { if (G.letters.length && crosses(j.days)) { G.scene = null; G.state = 'camp'; lettersDue(); return; } advance(j.days); if (G.over) return; pf$().coin += j.pay; book(j.pay, 'Odd work'); G.morale = clamp(G.morale - 2, 0, 100);
        return end(`The company works for ${j.days} days and is paid ${money(j.pay)}. It is not soldiering, and the men say so, but the purse is fuller.`, 'good'); }
      if (j.type === 'watch') { advance(1); if (G.over) return; if (r() < j.p) return fightNow(j.enemy, j.foe, j.E, j.fpay, `Night watch: ${j.foe}`); pf$().coin += j.pay; book(j.pay, 'Odd work'); return end(`The night passes quietly. In the morning you are paid ${money(j.pay)}.`, 'good'); }
      if (j.type === 'search') { advance(1); if (G.over) return; if (beatChk('scouting', 2)) { pf$().coin += j.pay; book(j.pay, 'Odd work'); fame(1); return end(`Your scouts find the pilgrim in a gully with a broken ankle, and the men carry them down. You are paid ${money(j.pay)}, and the story gets round.`, 'good'); } return end('You search all day and find nothing. The hermit thanks you anyway.', 'bad'); } }
    function errandsTick() { if (RV < 10 || LEGACY || !(G.errands || []).length) return;
      if (G.at) for (const e of G.errands.filter(e => e.to === G.at)) { pf$().coin += e.pay; book(e.pay, 'Deliveries'); feed(`You delivered ${e.what} in ${G.at} and were paid ${money(e.pay)}.`, 'good'); if (e.folk) { folkW(e.folk, 2); if ((G.folk || {})[e.folk]) G.folk[e.folk].ask = null; } G.errands = G.errands.filter(x => x !== e); }
      for (const e of G.errands.filter(e => G.T > e.until)) { feed(`You were too slow taking ${e.what} to ${e.to}. The deal is off.`, 'bad'); if (e.folk) { folkW(e.folk, -1); if ((G.folk || {})[e.folk]) G.folk[e.folk].ask = null; } G.errands = G.errands.filter(x => x !== e); } }
    const WILDWORK = [
      q => { const t = errandTo(q, null); if (!t || (G.errands || []).length >= 3) return null; const j = jobDef('guest', null); if (!j) return null; return { title: 'A merchant on the road', who: ['merchant', 'M'], say: 'I am afraid of the road ahead. Walk me there and I will pay you when we arrive.', text: 'A merchant with two loaded mules is resting by the road. He looks at your swords with some hope.', j }; },
      q => { const j = jobDef('flock', null); return /forest/.test(terrainName(q)) ? null : { title: 'Herders', who: ['herder', 'F'], say: 'Something takes our beasts at night. We will pay what we have if you kill it.', text: 'Herders are moving their animals to new grazing. They are tired and frightened.', j }; },
      q => { const t = nearestTown(q); if (!t || !W.factions[t.holder] || t.holder === FN) return null; const j = jobDef('roadmen', null); j.title = j.label = `Break the outlaws camped near ${t.name}`; j.foe = 'outlaws'; return { title: `The reeve's men`, who: ['reeve\'s man', 'M'], say: `The reeve of ${t.name} pays for outlaws. There is a camp of them not far from here.`, text: `Three riders wearing the colours of ${t.holder} stop you on the road.`, j }; },
      q => { const j = jobDef('woodbeast', null); return /forest/.test(terrainName(q)) ? { title: 'Woodsmen', who: ['woodsman', 'M'], say: j.say, text: 'A group of woodsmen are working together, axes close at hand.', j } : null; },
      q => { if ((G.errands || []).length >= 3) return null; const j = jobDef('dispatch', null); if (!j) return null; j.what = 'the courier\'s satchel'; j.label = j.label.replace('the watchman\'s report', j.what); return { title: 'A courier with a lame horse', who: ['courier', 'F'], say: 'My horse is lame and this must get through. Carry it for me and they will pay you at the other end.', text: 'A courier is walking beside a limping horse.', j }; }];
    function wildWork() { if (RV < 10 || LEGACY) return false; const pool = WILDWORK.map(f => f(G.pos)).filter(Boolean); if (!pool.length) return false; const s = pick(pool); const near = nearestTown(G.pos);
      const pe = (near && near.people) || 'Roduro', nm = cap1(newN(pe)), speaker = { id: 'w' + nm, name: nm, people: PEOPLE_NAME[pe] || pe, sex: s.who[1], fac: near && near.holder, tag: `a ${s.who[0]}` }; meetPerson(speaker);
      scene({ kind: 'wild', title: s.title, text: s.text, say: s.say, speaker, opts: [opt('job', s.j.label, jobSub(s.j), { job: s.j }), opt('on', 'Wish them luck and go on', '', { t: 'You leave them to it.' })] }); return true; }
    function scoutParty() { if (RV < 10 || LEGACY || G.state !== 'camp' || !G.at || G.job || G.men.filter(m => !m.wound).length < 4) return; if (G.letters.length && crosses(5)) { lettersDue(); return; }
      const n0 = G.feedSeq || 0, sc = G.gear.scouts || 0, base = W.places[G.at] || G.pos, crew = G.men.filter(m => !m.wound).slice(-(3 + Math.min(2, sc)));
      reveal(base, 11 + 2 * sc); for (const g of GRP()) if (!gst(g).found && du(g, base) < (8 + 2 * sc) * CELL && r() < .6 + .1 * sc) findGroup(g);
      for (const s of SP()) if (!G.spSeen[s.id] && du(s, base) < 11 * CELL) G.spSeen[s.id] = 1;
      feed(`A scouting party of ${crew.length} rode out from ${G.at} for five days. The rest of the company waited in town on idle pay.`); advance(5, { rest: true, lodge: true }); if (G.over) return;
      if (r() < .12) { const m = pick(crew); if (G.men.includes(m)) { m.wound = Math.max(m.wound, 1); feed(`${m.name} came back from scouting with a wound.`, 'bad'); } }
      rumour(true); if (sc >= 2 && r() < .4) rumour(true); noticeFrom(n0, 'The scouting party'); }
    // ---- rules 12: unique characters. Each world holds 6 to 10 of the 24, made from its own towns, houses and history
    const UQ = [
      { k: 'rod_wiz', pe: 'Roduro', role: 'wizard', sex: 'F', look: 'an old woman with long white braids' }, { k: 'rod_hunt', pe: 'Roduro', role: 'hunter', sex: 'M', look: 'a big man under a wolf-skin hood' },
      { k: 'rod_heavy', pe: 'Roduro', role: 'heavy', sex: 'M', look: 'a broad man in a dented steel helm' }, { k: 'rod_rogue', pe: 'Roduro', role: 'rogue', sex: 'F', look: 'a woman in a dark hood who smiles too easily' },
      { k: 'qot_wiz', pe: 'Qotiro', role: 'wizard', sex: 'F', look: 'a woman with braided hair and eyes that glow like coals' }, { k: 'qot_hunt', pe: 'Qotiro', role: 'hunter', sex: 'M', look: 'a man with a falcon on his shoulder' },
      { k: 'qot_heavy', pe: 'Qotiro', role: 'heavy', sex: 'M', look: 'a man in brass armour with a gold mask over his mouth' }, { k: 'qot_rogue', pe: 'Qotiro', role: 'rogue', sex: 'F', look: 'a lean woman with a scar across her cheek' },
      { k: 'hor_wiz', pe: 'Horaro', role: 'wizard', sex: 'F', look: 'an old woman wearing a circlet of shells' }, { k: 'hor_hunt', pe: 'Horaro', role: 'hunter', sex: 'F', look: 'a quiet woman in a green hood' },
      { k: 'hor_heavy', pe: 'Horaro', role: 'heavy', sex: 'M', look: 'a man in green scale armour with a crested helm' }, { k: 'hor_rogue', pe: 'Horaro', role: 'rogue', sex: 'F', look: 'a woman behind a veil of net, one eye covered' },
      { k: 'tad_wiz', pe: 'Tadoro', role: 'wizard', sex: 'F', look: 'a slender woman in blue robes, with paper charms tied in her pale hair' }, { k: 'tad_hunt', pe: 'Tadoro', role: 'hunter', sex: 'F', look: 'a pale woman with antlers bound into her hair and a bow on her back' },
      { k: 'tad_heavy', pe: 'Tadoro', role: 'heavy', sex: 'F', look: 'a woman in black steel with a winged helm' }, { k: 'tad_rogue', pe: 'Tadoro', role: 'rogue', sex: 'M', look: 'a man in a purple hood who watches every door' },
      { k: 'automaton', pe: null, role: 'automaton', sex: 'M', look: 'a figure of brass and glass with a winding key in its head' }, { k: 'golem', pe: null, role: 'golem', sex: 'M', look: 'a figure of mossy stone with eyes like embers' },
      { k: 'witch', pe: null, role: 'witch', sex: 'F', look: 'an old woman in furs with a bird skull in her hair' }, { k: 'mask_pale', pe: null, role: 'mask_pale', sex: 'M', look: 'a hooded figure in a white mask crowned with gold spikes' },
      { k: 'mask_dark', pe: null, role: 'mask_dark', sex: 'M', look: 'a hooded figure in a mask of black iron' }, { k: 'knight', pe: null, role: 'knight', sex: 'M', look: 'a knight in brass armour who never lifts the visor' },
      { k: 'zombie', pe: null, role: 'zombie', sex: 'M', look: 'a dead man in a rusted helm who walks and speaks' }, { k: 'mystic', pe: null, role: 'mystic', sex: 'F', look: 'a woman in a purple headscarf hung with coins' }];
    const UQ_ROLE = { wizard: { trait: 'mage', w: 1, a: 1, lvl: 3, skill: 'lore', can: 'I know the old workings, and fire comes when I call it.' }, hunter: { trait: 'scout', w: 2, a: 1, lvl: 3, skill: 'scouting', can: 'I can find a trail a day old and feed a company off the land.' },
      heavy: { trait: 'steady', w: 2, a: 3, lvl: 4, skill: 'nerve', can: 'Put me in the front rank. I do not give ground.' }, rogue: { trait: 'knife', w: 2, a: 1, lvl: 3, skill: 'cunning', can: 'Locks, lies and knives in the dark. I am good at all three.' },
      automaton: { trait: 'steady', w: 2, a: 3, lvl: 4, free: 1, motive: 'vow' }, golem: { trait: 'brute', w: 2, a: 3, lvl: 4, free: 1, motive: 'curiosity' }, witch: { trait: 'mage', w: 1, a: 1, lvl: 4, motive: 'curiosity' },
      mask_pale: { trait: 'oath', w: 2, a: 2, lvl: 4, motive: 'vow' }, mask_dark: { trait: 'knife', w: 2, a: 2, lvl: 4, motive: 'revenge' }, knight: { trait: 'oath', w: 3, a: 3, lvl: 4, motive: 'vow' },
      zombie: { trait: 'brute', w: 2, a: 1, lvl: 3, free: 1, motive: 'hunted' }, mystic: { trait: 'medic', w: 1, a: 1, lvl: 3, motive: 'curiosity' } };
    const UQ_MOTIVES = ['debt', 'vow', 'revenge', 'exile', 'hunted', 'curiosity'];
    const UQ_TITLE = { raid: ['the Undying', 'Ashborn', 'Last-Standing'], famine: ['the Lean', 'Hungerborn'], beast: ['Beastbane', 'the Scarred'], cult: ['the Unbeliever', 'Doubt-Eye'], villain: ['the Defiant', 'Never-Kneel'],
      debt: ['Twice-Sold', 'Coinbound'], vow: ['Oathkeeper', 'the Sworn', 'Truevow'], revenge: ['the Unforgiving', 'Grudgebearer', 'Long-Memory'], exile: ['the Exile', 'Far-Walker', 'the Unhoused'], hunted: ['the Hunted', 'Never-Caught'], curiosity: ['the Seeker', 'Lamp-in-Hand'],
      wizard: ['the Grey', 'Spellwright'], hunter: ['Wolfskin', 'Far-Eye'], heavy: ['Ironwall', 'the Unbroken'], rogue: ['Quickhand', 'the Quiet'] };
    const UQ_FIXED = { automaton: n => `${n}, the Brass Warden`, golem: () => 'Old Stone', witch: n => `${n} Bird-Skull`, mask_pale: () => 'the Pale Mask', mask_dark: () => 'the Black Mask', knight: n => `Ser ${n}, the Brass Knight`, zombie: n => `${n} the Unburied`, mystic: n => `${n} Star-Reader` };
    const UQ_CAT = v => /raid|attack|placeTaken|capture|siege|sack|burn/i.test(v) ? 'raid' : /famine|ration|relief/i.test(v) ? 'famine' : /^menaceLair$/.test(v) ? 'villain' : /beast|lair/i.test(v) ? 'beast' : /cult|rite|vision/i.test(v) ? 'cult' : /villain|menace/i.test(v) ? 'villain' : 'other';

    // strange ones get their own kind of past, taken from the world's old works, cults, villains, orders and visions
    function uqTale(a, u, facts) { const nmOf = id => { const p = P(id); return p ? fullN(p) : null; }, at = W.places;
      const works = (W.works || []).filter(w => w.town && at[w.town]), vill = (W.menaces || []).filter(m => m.home && at[m.home] && nmOf(m.id)).sort((p, q) => (q.end ? 1 : 0) - (p.end ? 1 : 0) || (q.tier || 0) - (p.tier || 0));
      const whatAt = w => `${WORKNAME[w.kind] || 'the old ' + w.kind} near ${w.town}`, byWho = w => w.group || `the ${PEOPLE_NAME[w.people] || 'old'} folk of the time`;
      if (a.role === 'automaton') { const old = works.filter(w => !w.crude && w.y < W.year - 60); const w = pick(old.length ? old : works); if (!w) return null; u.home = w.town;
        return `It was made to guard ${whatAt(w)}, which ${byWho(w)} built in ${w.y}. ${w.state === 'inUse' ? 'The place is still used, but no one there remembers the words that command it.' : 'The place has long been empty.'} It has been waiting for new orders ever since.`; }
      if (a.role === 'golem') { const w = pick(works.filter(w => w.crude).length ? works.filter(w => w.crude) : works); if (!w) return null; u.home = w.town;
        return `It is made of the same stone as ${whatAt(w)}, cut by ${byWho(w)} in ${w.y}. One spring it walked down out of the hills, and a farmer near ${u.at} has fed it the old words ever since. It follows whoever speaks them.`; }
      if (a.role === 'witch') { const c = vill.find(m => m.kind === 'cult'); if (c) { u.home = c.home; u.fy = c.y; return `She lived near ${c.home} when ${nmOf(c.id)} began to gather a cult there in ${c.y}. She would not join them, and they drove her out. She has kept to the edges of towns since, selling cures.`; } return null; }
      if (/^mask/.test(a.role)) { const v = vill[0]; if (!v) return null; u.home = v.home; u.fy = v.y; const vn = nmOf(v.id);
        return a.role === 'mask_dark' ? `It served ${vn}, who rose at ${v.home} in ${v.y}. ${v.end ? `When ${vn}'s time ended, the mask kept something of that power.` : `It left ${vn}'s service, and took something of that power with it.`} It sells its strength to whoever pays.` : `It has hunted the Black Mask since ${v.y}, when ${vn} rose at ${v.home}. Wherever the black mask does harm, the pale one comes after to undo it.`; }
      if (a.role === 'knight') { const o = (W.orders || [])[0], rl = (W.realms || [])[0]; if (o) return `He is the last sworn knight of ${o.name}, an order of ${o.faith}${(o.secrecy || 0) > .5 ? ' that keeps its purpose to itself' : ` pledged ${o.cause}`}. The others are scattered or dead. He keeps the oath alone.`; if (rl) { u.home = rl.capital; return `He swore his oath to ${rl.name}, ruled from ${rl.capital} since ${rl.y}. He has kept it through everything that came after.`; } return null; }
      if (a.role === 'zombie') { const f = pick(facts.filter(f => /^(raid|banditRaid|menaceRaid|placeTaken|cattleRaid)$/.test(f.verb))); if (!f) return null; u.home = f.place; u.fy = f.y; u.fact = R(f); return `He died at ${f.place} in ${f.y}, in the fighting. ${R(f)} A few days later he got up again. He does not know why.`; }
      if (a.role === 'mystic') { const f = pick(facts.filter(f => /vision/i.test(f.verb))) || pick(facts); if (!f) return null; u.home = f.place; u.fy = f.y; return `She was reading the stars over ${f.place} in ${f.y}, the year this happened there. ${R(f)} She says the stars had warned of it, and she has wandered since, looking for what else they meant.`; }
      return null; }
    function makeCast() { const out = [], towns = live().slice().sort((a, b) => a.name < b.name ? -1 : 1); if (!towns.length) return out;
      let pool = UQ.map((u, i) => i); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      const want = 6 + Math.floor(r() * 5); const pick1 = []; for (const i of pool) { if (pick1.length >= want) break; const k = UQ[i].k; if (/^mask/.test(k)) { if (pick1.some(j => /^mask/.test(UQ[j].k)) || pick1.length + 2 > want) continue; pick1.push(UQ.findIndex(u => u.k === 'mask_pale'), UQ.findIndex(u => u.k === 'mask_dark')); continue; } pick1.push(i); }
      const uniq = [...new Set(pick1)], usedT = new Set();
      const DULL = /^(tradeGrain|grainOnCredit|publicWorks|feast|marry|heirNamed|spreadWord|claimPaid|claimRefused|objectNotSold|componentMissed|workBegun|guardsHired|ventureWon|placeStayed)$/; const facts = W.facts.filter(f => f.place && W.places[f.place] && f.s >= 3 && f.vis !== 'hidden' && f.y <= W.year - 3 && !DULL.test(f.verb) && R(f));
      for (const i of uniq) { const a = UQ[i], ro = UQ_ROLE[a.role]; const mine = a.pe ? towns.filter(t => W.factions[t.holder] && W.factions[t.holder].people === a.pe) : []; const home = pick(mine.length ? mine : towns);
        const fs = facts.filter(f => f.place === home.name), fsk = fs.filter(f => UQ_CAT(f.verb) !== 'other'), f = fsk.length ? pick(fsk) : fs.length ? pick(fs) : facts.length ? pick(facts) : null, cat = f ? UQ_CAT(f.verb) : 'other';
        const motive = ro.motive || pick(UQ_MOTIVES); const foes = Object.values(W.factions).filter(x => !x.gone && x.name !== FN && x.name !== home.holder && x.places.length); const enemy = foes.length ? pick(foes).name : 'the old enemy';
        const pe = a.pe || home.people || (W.factions[home.holder] || {}).people || 'Roduro'; const nm = cap1(newN(pe));
        const tpool = [...(UQ_TITLE[cat] || []), ...UQ_TITLE[motive], ...(UQ_TITLE[a.role] || [])].filter(t => !usedT.has(t)); const tt = (UQ_TITLE[cat] || []).find(t => !usedT.has(t) && r() < .5) || UQ_TITLE[motive].find(t => !usedT.has(t) && r() < .6) || tpool[0] || pick(UQ_TITLE[motive]); usedT.add(tt);
        const title = UQ_FIXED[a.role] ? UQ_FIXED[a.role](nm) : `${nm} ${tt}`;
        const at = r() < .55 ? home : pick(towns);
        out.push({ id: 'U' + i, i, name: title, first: UQ_FIXED[a.role] && /Mask|Old Stone/.test(title) ? title : nm, pe, home: home.name, house: home.holder, at: at.name, fact: f ? R(f) : null, fy: f ? f.y : null, cat, motive, enemy, creditor: home.holder,
          lvl: ro.lvl, known: false, since: G.T, state: 'free', tale: null, fee: Math.round((ro.free ? 0 : 120) * ro.lvl + (motive === 'debt' ? 250 + 100 * ro.lvl : 0)) }); }
      for (const u of out) { const a = UQ[u.i]; if (!a.pe) u.tale = uqTale(a, u, facts); }
      return out; }
    const uqOf = id => (G.uqs || []).find(u => u.id === id);
    function uqSay(u) { const a = UQ[u.i], y = u.fy, t = u.home;
      if (a.role === 'automaton') return 'I was built to guard a place for masters who are gone. I am still waiting for new orders.';
      if (a.role === 'golem') return null;
      if (a.role === 'mask_pale') return 'Where the black mask goes, I follow, and I undo what it does.';
      if (a.role === 'mask_dark') return 'The pale one hunts me. Let it come. Pay me, and your enemies will learn to be afraid.';
      if (a.role === 'knight') return 'The order I served is gone. The oath I swore to it is not.';
      if (a.role === 'zombie') return `I died at ${t}${y ? ` in ${y}` : ''}. I did not stay dead, and I do not know why.`;
      return { debt: `I owe ${u.creditor} more than I can pay. Whoever clears it can have my sword for as long as they want it.`, vow: `I made a promise in ${t}${y ? ` in ${y}` : ''}. I keep it by fighting for people who keep theirs.`,
        revenge: `${cap1(u.enemy)} took something from me. I will go with anyone who is going their way.`, exile: `I cannot go back to ${t}. ${cap1(u.house)} made sure of that. I need somewhere to belong.`,
        hunted: `Men sent by ${u.enemy} are looking for me. If you hire me, you hire that trouble too.`, curiosity: 'I want to see what lies under the old places. I will fight for a company that goes down into them.' }[u.motive]; }
    const uqHe = u => /automaton|golem|mask/.test(UQ[u.i].role) ? 'it' : UQ[u.i].sex === 'F' ? 'she' : 'he';
    // rules 24: a race recruit's own past (trade, the year that changed things, why it still matters), not a town's history
    const UQ_TRADE = { heavy: ['hauled stone at the quarries', 'stood watch on the walls', 'worked a forge', 'drove ox teams on the roads'], hunter: ['hunted meat for the hall', 'set traps in the hills', 'tracked strays for the herders', 'guided travellers over the passes'],
      wizard: ['kept the old songs for the elders', 'read weather and stars for the farms', 'set bones and eased fevers in the lanes', 'kept the shrine lamps'], rogue: ['ran messages for whoever paid', 'kept the books for a smuggler', 'opened other people\'s locks for a living', 'sold what fell off the carts'] };
    function uqBack(u) { const a = UQ[u.i]; const he = uqHe(u), He = cap1(he), him = he === 'she' ? 'her' : 'him', his = he === 'she' ? 'her' : 'his'; const tr = (UQ_TRADE[a.role] || UQ_TRADE.heavy); const trade = tr[Math.floor(h01(u.id, 'tr') * tr.length)];
      const L = [`${He} grew up in ${u.home}, under ${u.house}, and ${trade}.`]; if (u.fact) L.push(`${He} was there in ${u.fy}, when this happened. ${u.fact}`);
      L.push({ debt: `${He} came out of that time owing ${u.creditor} more than ${he} could pay, and the debt has followed ${him} ever since.`, vow: `${He} made a promise then to someone who did not live to see it kept, and ${he} has been keeping it since.`,
        revenge: `${He} lost family in those years, and ${he} blames ${u.enemy} for it.`, exile: `${He} took the wrong side then, and ${u.house} have not let ${him} come home since.`,
        hunted: `${He} saw something ${he} should not have, and ${u.enemy} have had men looking for ${him} ever since.`, curiosity: `Afterwards ${he} went poking through the old places nearby, and ${he} has wanted to know what lies under them ever since.` }[u.motive] || '');
      return L.filter(Boolean).join(' '); }
    function uqStory(u) { const a = UQ[u.i]; const look = cap1(a.look) + '.'; if (u.tale) return RV >= 24 && !LEGACY ? u.tale : `${look} ${u.tale}`; if (RV >= 24 && !LEGACY && a.pe) return uqBack(u); const from = a.pe ? `${a.sex === 'F' ? 'She' : 'He'} comes from ${u.home}, under ${u.house}.` : a.role === 'golem' ? `A farmer near ${u.at} says it walked out of the hills one spring and has stood by his gate ever since. It follows whoever speaks the old words to it.` : `People in ${u.at} say ${uqHe(u)} came from somewhere near ${u.home}.`;
      const ev = u.fact ? ` ${cap1(uqHe(u))} was at ${u.home} in ${u.fy}, and remembers it well. ${u.fact}` : ''; return `${look} ${from}${ev}`; }
    function uqTerms(u) { const a = UQ[u.i], ro = UQ_ROLE[a.role];
      if (u.motive === 'debt') return { t: `Pay the debt to ${u.creditor}: ${money(u.fee)}`, coin: u.fee };
      if (u.motive === 'vow') return { t: `Have a name worth following (renown ${40 + 10 * u.lvl})${u.fee ? ` and pay ${money(u.fee)}` : ''}`, coin: u.fee, renown: 40 + 10 * u.lvl };
      if (u.motive === 'exile') return { t: `Pay ${money(u.fee)}, and not be friends with ${u.house}, who cast ${UQ[u.i].sex === 'F' ? 'her' : 'him'} out`, coin: u.fee, notFriend: u.house };
      if (u.motive === 'revenge' || u.motive === 'hunted') return { t: u.motive === 'revenge' ? `Fight beside ${u.first} against men of ${u.enemy}` : `Deal with the hunters ${u.enemy} sent`, fight: true };
      if (u.motive === 'curiosity') return { t: UQ[u.i].role === 'golem' ? 'Take it down into a ruin; it follows whoever goes where the old words are cut' : `Pay ${money(u.fee)} and go down into a ruin together`, coin: u.fee, delve: true };
      return { t: ro.free ? 'Give it a place in the company' : `Pay ${money(u.fee)}`, coin: u.fee }; }
    function uqMeet(id) { if (RV < 12 || LEGACY || G.state !== 'camp') return; const u = uqOf(id); if (!u || u.state !== 'free' || u.at !== G.at || (u.cool || 0) > G.T) return; u.known = true; const a = UQ[u.i], tm = uqTerms(u);
      const sp = { id: 'uq' + u.id, name: cap1(u.name), people: a.pe ? PEOPLE_NAME[a.pe] : '', sex: a.sex, uq: u.i, tag: UQ_ROLE[a.role].can ? a.role === 'hunter' ? 'a huntsman' : a.role === 'heavy' ? 'a heavy fighter' : `a ${a.role}` : 'a stranger' };
      const opts = []; const hm = uqHe(u) === 'she' ? 'her' : uqHe(u) === 'he' ? 'him' : 'it', hs = uqHe(u) === 'she' ? 'her' : uqHe(u) === 'he' ? 'his' : 'its'; if (!u.told) opts.push(opt('ustory', `Ask about ${hs} past`, `Hear where ${uqHe(u)} comes from`));
      if (u.pend) opts.push(opt('uwait', u.pend === 'delve' ? 'Waiting for a ruin to go down into' : 'Not yet', 'Come back when the terms are met', { dis: true }));
      else opts.push(opt('uhire', `Ask ${hm} to join: ${tm.t}`, u.lvl >= 4 ? 'A strong fighter, harder to kill than most' : 'Stronger than a new sword, harder to kill than most'));
      opts.push(opt('leave', `Leave ${hm} be`, ''));
      scene({ kind: 'uq', uq: u.id, title: cap1(u.name), text: RV >= 24 && !LEGACY ? cap1(a.look) + '.' : uqStory(u).split('. ')[0] + '.', say: uqSay(u) || '(It does not speak. Its eyes follow you.)', speaker: sp, opts }); }
    function uqJoin(u, why) { const a = UQ[u.i], ro = UQ_ROLE[a.role]; u.state = 'joined'; u.pend = null;
      const m = { id: 'mU' + u.i, name: u.name, people: a.pe || u.pe, lvl: u.lvl, xp: 0, wound: 0, trait: ro.trait, joined: W.year, battles: 0, uq: u.i, sex: a.sex, gear: { w: ro.w, a: ro.a, k: null }, uqid: u.id };
      G.men.push(m); feed(`${cap1(u.name)} joined the company${why ? ` ${why}` : ''}.`, 'good'); deed(`${cap1(u.name)} joined ${cname}.`, 2);
      if (/^mask/.test(a.role)) { const o = (G.uqs || []).find(x => x !== u && /^mask/.test(UQ[x.i].role)); if (o && o.state === 'free') { const foes = Object.values(W.factions).filter(x => !x.gone && x.name !== FN && x.places.length).sort((p, q) => relTo0(p.name) - relTo0(q.name)); const h = foes[0]; o.state = 'taken'; o.by = h ? h.name : 'a rival company'; o.known = true; feed(`Word comes within days: ${o.name} has gone to ${o.by}. Wherever one mask goes, the other is never far away.`, 'bad'); } } }
    const relTo0 = n => (A.peek(n, FN).trust || 0) - (A.peek(n, FN).griev || 0);
    function uqScene(S, k, end) { const u = uqOf(S.uq); if (!u) return; const tm = uqTerms(u);
      if (k === 'ustory') { u.told = true; return end(uqStory(u)); }
      if (k === 'uwait') return end(u.pend === 'delve' ? `${u.first} is waiting for you to go down into a ruin.` : 'Not yet.');
      if (k !== 'uhire') return;
      if (tm.renown && G.renown < tm.renown) return end(`${cap1(u.first)} looks at you for a long time. "Come back when people know your name." (Renown ${tm.renown} needed; you have ${Math.round(G.renown)}.)`, 'bad');
      if (tm.notFriend && (A.peek(tm.notFriend, FN).trust || 0) >= 5) return end(`${cap1(u.first)} shakes ${UQ[u.i].sex === 'F' ? 'her' : 'his'} head. "You are too close to ${tm.notFriend}. They would hear where I went."`, 'bad');
      if (tm.coin && pf$().coin < tm.coin) return end(`You do not have ${money(tm.coin)}.`, 'bad');
      if (tm.coin) { pf$().coin -= tm.coin; book(-tm.coin, u.motive === 'debt' ? 'Debts paid for a recruit' : 'Recruits hired', u.name); if (u.motive === 'debt' && W.factions[u.creditor]) W.factions[u.creditor].coin += tm.coin; }
      if (tm.fight) { G.scene = null; G.state = 'camp'; u.pend = 'fight'; return startBattle({ id: 'cU' + u.id + G.T, kind: 'trouble', enemy: 'men', E: 6 + u.lvl, x: G.pos.x, y: G.pos.y, place: G.at, employer: null, pay: 0, self: true, uqFight: u.id, title: u.motive === 'revenge' ? `With ${u.first} against men of ${u.enemy}` : `The hunters who came for ${u.first}`, foe: u.motive === 'revenge' ? `men of ${u.enemy}` : `hunters sent by ${u.enemy}`, desc: `${u.name} asked for your help.` }, null); }
      if (tm.delve) { u.pend = 'delve'; return end(UQ[u.i].role === 'golem' ? `Old Stone turns its head towards the hills. (Clear any level of a ruin and it joins.)` : `${cap1(u.first)} takes the coin. "Show me the inside of an old place, and I am yours." (Clear any level of a ruin and ${u.first} joins.)`, 'good'); }
      uqJoin(u, `in ${G.at}`); return end(/automaton|golem/.test(UQ[u.i].role) ? `${cap1(u.first)} turns and falls in behind the company without a word.` : uqHe(u) === 'it' ? `${cap1(u.first)} takes its place among the company without a word.` : `${cap1(u.first)} gathers ${uqHe(u) === 'she' ? 'her' : 'his'} things and falls in with the company.`, 'good'); }
    function uqAfterFight(B, res) { const id = B.c && B.c.uqFight; const u = id && uqOf(id); if (!u) return; if (res === 'win' || res === 'yield') { uqJoin(u, 'after the fight'); B.log.push(`${cap1(u.first)} wipes the blade and says, "I am with you now."`); } else { u.pend = null; u.cool = G.T + SEASON_DAYS; B.log.push(`${cap1(u.first)} will not follow a company that loses that fight. Perhaps another season.`); } }
    function uqAfterDelve() { for (const u of (G.uqs || []).filter(x => x.state === 'free' && x.pend === 'delve')) uqJoin(u, 'after the delve'); }
    function uqSeason() { if (RV < 12 || LEGACY || !G.uqs) return; const cos = guilds().filter(x => x.kind === 'swords' && !x.gone);
      for (const u of G.uqs.filter(x => x.state === 'free' && !x.pend && G.T - x.since > SEASON_DAYS)) if (r() < .08) { const by = cos.length && r() < .6 ? pick(cos).name : (pick(Object.values(W.factions).filter(x => !x.gone && x.name !== FN && x.places.length)) || {}).name; if (!by) continue; u.state = 'taken'; u.by = by; if (u.known || r() < .5) { u.known = true; feed(`Tavern talk: ${u.name} has taken service with ${by}.`, 'company'); } }
      for (const m of G.men.filter(x => x.uq != null)) { const u = uqOf(m.uqid); if (!u || r() > .35) continue; const n = cap1(u.first), t = u.home, y = u.fy, hs = uqHe(u) === 'she' ? 'her' : uqHe(u) === 'he' ? 'his' : 'its';
        const lines = { raid: `${n} watches the road at dusk. The raiders who came to ${t}${y ? ` in ${y}` : ''} came at dusk.`, famine: `${n} will not let any food go to waste. ${n} lived through the hungry years at ${t}.`, beast: `${n} checks the horse lines every night, remembering what the beast did at ${t}.`, cult: `${n} walks away whenever the men talk about signs and visions, because of what the believers did at ${t}.`,
          debt: `${n} says the debt to ${u.creditor} is paid, but still dreams about it some nights.`, vow: `${n} goes off alone each morning to say the words of an oath.`, revenge: `${n} asks every traveller where ${u.enemy} are fighting this season.`, exile: `${n} asks for news of ${t}, and goes quiet when it comes.`, hunted: `${n} always sits with ${hs} back to a wall.`, curiosity: `${n} keeps asking when the company will go underground again.` };
        feed(lines[r() < .5 && lines[u.cat] ? u.cat : u.motive], 'company'); } }
    const uqWage = m => { const ro = UQ_ROLE[UQ[m.uq].role]; return ro.free ? 0 : (7 + 3 * m.lvl) * 1.5 * (m.trait === 'mage' ? 1.6 : 1) * fameMul(); };
    // ---- scenes at small places, hidden groups and in the wild
    function visitSP(s) { const K = SP_KINDS[s.kind]; meetPerson({ ...s.keeper, tag: `${K.keep}, near ${s.town}` }); note('pl', s.label, `${cap1(K.what)} near ${s.town}, kept by ${s.keeper.name}.`);
      const spoke = (G.spTalk = G.spTalk || {})[s.id] != null && G.T - G.spTalk[s.id] < SEASON_DAYS; const used = (G.spUse = G.spUse || {})[s.id] != null && G.T - G.spUse[s.id] < SEASON_DAYS;
      const stateLine = { busy: K.type === 'shrine' || /tomb|tower/.test(K.what) ? 'A few people are about, and they look up as the company arrives.' : 'People are at work here, and they look up as the company arrives.', quiet: 'It is quiet. Only the keeper is about.', troubled: 'Something is wrong here: the keeper looks worried and keeps glancing at the road.', abandoned: 'The place has been left. The keeper is the only one still here, packing what is left.' }[s.state];
      const opts = [];
      if (!spoke) opts.push(opt('talk', `Sit and talk with the ${K.keep}`, 'Learn about the country, its people and its houses'));
      if (!used && s.state !== 'abandoned') opts.push(opt(K.act[0], K.act[1], K.act[2], { cost: { buy: 20, rest: 40, mend: 30 }[K.act[0]] || 0 }));
      if (s.state === 'troubled' && !(G.spHelped || {})[s.id] && !(RV >= 10 && !LEGACY)) opts.push(opt('help', 'Ask what is wrong and offer to help', 'Likely a fight, for a small reward and their goodwill'));
      if (RV >= 10 && !LEGACY && !((G.spWork || {})[s.id] != null && G.T - G.spWork[s.id] < SEASON_DAYS)) opts.push(opt('work', s.state === 'troubled' ? 'Ask what is wrong and offer to help' : s.state === 'abandoned' ? 'Offer to see the keeper safe to town' : `Ask the ${K.keep} if there is paid work`, 'Odd jobs pay little, but they keep the purse from emptying'));
      opts.push(opt('leave', 'Go on your way', ''));
      scene({ kind: 'sp', sp: s.id, title: s.label, text: `${cap1(K.what)} near ${s.town}. ${stateLine}`, speaker: { ...s.keeper, tag: `the ${K.keep}` }, say: s.state === 'troubled' ? 'You look like you can handle yourselves. We could use that.' : s.state === 'abandoned' ? 'There is nothing left for me here. I am going to my sister in town.' : pick(['Come in off the road. Not many come out this way.', 'Sellswords? Well, you are welcome if you pay.', 'You will want water for the horses. The well is round the back.']), opts }); }
    function talkSP(s) { const out = []; const t = W.places[s.town]; const f = t && W.factions[t.holder];
      if (f) { const ld = P(f.leader); out.push(`${s.town} belongs to ${f.name}${ld && !ld.died ? `, led by ${fullN(ld)}` : ''}.`); const foes = Object.keys(W.factions).filter(o => o !== f.name && o !== FN && !W.factions[o].gone && (A.peek(f.name, o).griev || 0) >= 3);
        if (foes.length) out.push(`They have quarrelled with ${foes.slice(0, 2).join(' and ')}.`); note('f', f.name, out.join(' ')); }
      const fact = (W.facts || []).filter(x => x.place === s.town && x.y >= W.year - 15 && R(x)).slice(-6); if (fact.length) { const x = pick(fact), line = R(x); out.push(`The ${SP_KINDS[s.kind].keep} also tells you about something that happened: ${line}`); if (f) note('f', f.name, line); }
      const near = GRP().filter(g => !gst(g).found && du(g, s) < 16 * CELL); if (near.length && r() < .6) { const g = pick(near); clue(g, `A ${SP_KINDS[s.kind].keep} near ${s.town} spoke of ${GRP_KINDS[g.kind].what} out ${dirFrom(s, g)} of there.`); out.push(`They have heard of ${GRP_KINDS[g.kind].what} somewhere ${dirFrom(s, g)} of here.`); }
      else { const other = SP().filter(o => o !== s && !G.spSeen[o.id] && du(o, s) < 12 * CELL); if (other.length) { const o = pick(other); reveal(o, 1); G.spSeen[o.id] = 1; out.push(`They point you towards ${lcThe(o.label)}, ${dirFrom(s, o)} of here. It is now on your map.`); } }
      const kw = woundSay({ id: s.id, vals: {} }, s, 'sp'); if (kw && woundDist(kw.wd, s) < NEAR_W * 1.5) out.push(`Talk turns to ${kw.wd.name}: "${kw.text}"`);
      return out.join(' '); }
    function visitGrp(g) { const st = gst(g), K = GRP_KINDS[g.kind]; meetPerson({ ...g.lead, tag: `leads ${g.name}` }); const recent = G.T - st.last < SEASON_DAYS; const opts = [];
      if (st.stance === 'friend') {
        if (!recent) { if (g.kind === 'outlaws' || g.kind === 'smugglers') opts.push(opt('fence', 'Sell them your treasure at a good price', 'They pay full value, no questions asked'));
          if (g.kind === 'deserters' || g.kind === 'refugees') opts.push(opt('recruit', 'Ask if anyone will join the company', 'One or two may sign on'));
          if (g.kind === 'cult') opts.push(opt('listen', 'Listen to their stories of the old powers', 'They know where old things lie buried')); }
      } else if (st.stance !== 'foe') {
        if (g.kind === 'outlaws') opts.push(opt('pay', 'Pay their toll and talk (60 coins)', 'They will count you as friends', { cost: 60 }));
        if (g.kind === 'smugglers') opts.push(opt('deal', 'Talk business with them', 'They will count you as friends; the toll-keepers would not like it'));
        if (g.kind === 'refugees') opts.push(opt('feed', 'Buy them food (40 coins)', 'They will count you as friends, and people will hear of it', { cost: 40 }));
        if (g.kind === 'deserters') opts.push(opt('parley', 'Promise not to turn them in', 'They will count you as friends'));
        if (g.kind === 'cult') opts.push(opt('listen', 'Sit and listen to them', 'They may tell you where old things lie buried'));
        if (g.kind !== 'refugees' && !st.reported) opts.push(opt('report', `Report them to ${g.nearFac || 'the nearest town'}`, 'A reward and goodwill from the town; they will not forgive it'));
      }
      if (g.kind !== 'refugees') opts.push(opt('attack', `Attack ${g.name}`, `A fight. ${g.nearFac ? `${cap1(g.nearFac)} will pay you for it.` : ''}`));
      opts.push(opt('leave', 'Leave them be', ''));
      scene({ kind: 'grp', grp: g.id, title: cap1(g.name), text: `${cap1(K.what)} in the wild ${dirFrom(W.places[g.near], g)} of ${g.near}. ${st.stance === 'friend' ? 'They know you here and wave the company in.' : st.stance === 'foe' ? 'They have not forgotten you. Weapons come out as you approach.' : 'Lookouts call out as you come near, and armed people gather.'}`, speaker: { ...g.lead, tag: `leads ${g.name}` }, say: st.stance === 'friend' ? 'Good to see you again. Sit, eat.' : pick(K.say), opts }); }
    const WILD = {
      forest: [() => ({ title: 'Woodcutters', who: ['woodcutter', 'M'], say: 'Watch yourselves deeper in. Something has been taking our dogs.', text: 'A family of woodcutters is working a clearing. The father puts down his axe as you come near.', opts: [opt('ask', 'Ask what they have seen', 'They may know the woods', { t: 'He tells you about the woods, and where the paths go.', eff: { reveal: 6, clue: 1 } }), opt('on', 'Nod and march on', '', { t: 'You leave them to their work.' })] }),
        () => ({ title: 'A hunters\' camp', text: 'You find a hunters\' camp, a few days old. There is a cold fire, bones and a broken arrow.', opts: [opt('search', 'Search the camp', 'Scouting check', { skill: 'scouting', diff: 2, win: { coin: 25, clue: 1 }, lose: {}, okT: 'Under a skin you find a few coins and a scrap of a map.', badT: 'There is nothing of use.' }), opt('on', 'March on', '', { t: 'You leave the camp as it is.' })] })],
      hills: [() => ({ title: 'A shepherd', who: ['shepherd', 'F'], say: 'Up on the tops you can see half the country on a clear day.', text: 'A shepherd is moving her flock along the hillside.', opts: [opt('climb', 'Climb to the top with her (half a day)', 'You see far around', { t: 'From the top you see the country for miles.', eff: { reveal: 10 } }), opt('on', 'March on', '', { t: 'You wave and march on.' })] }),
        () => ({ title: 'A cave mouth', text: 'A cave opens in the hillside. Cold air comes out of it, and there are marks on the stones by the entrance.', opts: [opt('look', 'Look inside with torches', 'Fieldcraft check: something may live there', { skill: 'fieldcraft', diff: 2, win: { coin: 40 }, lose: { wound: 1 }, okT: 'Inside you find an old cache of coins wrapped in rotten cloth.', badT: 'Something in the dark bites a man before you get out.' }), opt('on', 'Leave it', '', { t: 'You leave the cave alone.' })] })],
      bog: [() => ({ title: 'A stuck cart', who: ['carter', 'M'], say: 'Help me get her out and I will tell you a short way through this mire.', text: 'A carter has sunk his cart to the axles in the mud.', opts: [opt('help', 'Help him dig it out', 'Hard work for an hour', { t: 'You get the cart out. He shows you a firm path through the bog.', eff: { morale: 2, reveal: 5 } }), opt('on', 'Leave him', '', { t: 'You leave him to it. He shouts after you.', eff: { morale: -2 } })] })],
      plains: [() => ({ title: 'A travelling family', who: ['traveller', 'F'], say: 'We left our village after the raids. Is the road ahead safe?', text: 'A family is walking the road with everything they own on a handcart.', opts: [opt('share', 'Give them some food', 'Kindness costs a little', { t: 'They thank you. The woman tells you what she saw on the way.', eff: { coin: -10, morale: 3, clue: 1 } }), opt('on', 'Let them pass', '', { t: 'They hurry past without a word.' })] }),
        () => ({ title: 'An abandoned camp', text: 'You find a camp that was left in a hurry: tents still up, a pot on a cold fire, and a satchel with letters in it.', opts: [opt('read', 'Read the letters', 'They may tell you who was here', { t: 'The letters speak of a group hiding out in the wild nearby.', eff: { clue: 2 } }), opt('on', 'Leave it untouched', '', { t: 'You leave the camp as you found it.' })] })],
      any: [() => ({ title: 'A wayside shrine', text: 'A small shrine stands by the path, with old offerings at its foot.', opts: [opt('rest', 'Rest here for an hour', 'The men take heart', { t: 'The men rest. Some leave small offerings of their own.', eff: { morale: 4 } }), opt('on', 'March on', '', { t: 'You march on past the shrine.' })] }),
        () => ({ title: 'Bad weather', text: 'Rain comes in hard and does not stop.', opts: [opt('camp', 'Make camp and wait (a day)', 'Dry and slow', { t: 'You wait out the rain under canvas.', eff: { days: 1, morale: 1 } }), opt('push', 'March on through it', 'Wet and miserable', { t: 'You march on, soaked.', eff: { morale: -3 } })] })],
    };
    function wildScene() { if (RV >= 10 && !LEGACY && r() < .3 && wildWork()) return; const t = terrainName(G.pos); const fam = /forest/.test(t) ? 'forest' : /hills|rocky|mountain/.test(t) ? 'hills' : /bog/.test(t) ? 'bog' : 'plains';
      const pool = WILD[fam].concat(WILD.any); const s = woundWild() || pick(pool)(); const near = nearestTown(G.pos);
      const speaker = s.who ? (() => { const pe = (near && near.people) || 'Roduro'; const nm = cap1(newN(pe)); return { id: 'w' + nm, name: nm, people: PEOPLE_NAME[pe] || pe, sex: s.who[1], fac: near && near.holder, tag: `a ${s.who[0]}` }; })() : null;
      if (speaker) meetPerson(speaker);
      scene({ kind: 'wild', title: s.title, text: s.text, say: s.say || null, speaker, opts: s.opts }); }
    function wildEff(e) { if (!e) return; if (e.morale) G.morale = clamp(G.morale + e.morale, 0, 100); if (e.coin) pf$().coin = Math.max(0, pf$().coin + e.coin);
      if (e.wound) { const pool = G.men.filter(m => m.wound < 2); if (pool.length) pick(pool).wound++; } if (e.reveal) reveal(G.pos, e.reveal);
      if (e.clue) { const near = GRP().filter(g => !gst(g).found).sort((a, b) => du(a, G.pos) - du(b, G.pos)); for (let i = 0; i < e.clue && near.length; i++) clue(near[0], `Something the company found ${inTerrain(G.pos)} pointed to ${GRP_KINDS[near[0].kind].what} ${dirFrom(G.pos, near[0])} of there.`); }
      if (e.days) advance(e.days); }
    function xSceneAct(S, k) { const o = (S.opts || []).find(x => x.k === k); const RS = S.kind === 'wild' || ((S.kind === 'way' || S.kind === 'toll') && R26()); if (S.result && k === 'next') { G.scene = null; G.state = 'camp'; if (RS && G.resume) { const rs = G.resume; G.resume = null; march(rs.x, rs.y, { name: rs.name, cont: true }); } return; }
      if (!o) return; const end = (txt, kind) => { G.scene.result = { text: txt, kind: kind || '' }; G.scene.opts = [opt('next', RS ? 'Carry on' : 'Done', '')]; };
      if (k === 'leave' || k === 'on') { if (RS && o.t) return end(o.t); G.scene = null; G.state = 'camp'; if (RS && G.resume) { const rs = G.resume; G.resume = null; march(rs.x, rs.y, { name: rs.name, cont: true }); } return; }
      if (o.cost) { if (pf$().coin < o.cost) return; pf$().coin -= o.cost; }
      if (S.kind === 'talk' && o.eff && o.eff.campfight) { const e = o.eff.campfight; G.scene = null; G.state = 'camp'; G.campDefNow = true; startBattle({ id: 'cd' + G.T, kind: 'camp', road: true, enemy: /dead|things|pack|riftspawn|warped|rot|Changed/i.test(e.foe) ? 'beast' : 'men', E: e.E, title: `Defend ${G.camp.name}`, x: G.camp.x, y: G.camp.y, own: true, campDef: true, foeName: e.foe }, e.foe, G.camp.b.walls ? 'walls' : 'field'); return; }
      if (S.kind === 'talk') { if (o.eff && o.eff.cost && pf$().coin < o.eff.cost) return; if (o.skill) { const ok = beatChk(o.skill, o.diff); talkEff(S, ok ? o.win : o.lose); return end(ok ? o.okT : o.badT, ok ? 'good' : 'bad'); } talkEff(S, o.eff); return end(o.t || 'Done.'); }
      if (S.kind === 'wild' && o.job && RV >= 10 && !LEGACY) return doJob(null, o.job, end);
      if (S.kind === 'wild') { if (o.skill) { const ok = beatChk(o.skill, o.diff); wildEff(ok ? o.win : o.lose); return end(ok ? o.okT : o.badT, ok ? 'good' : 'bad'); } wildEff(o.eff); return end(o.t || 'Done.'); }
      if (S.kind === 'lord' && R25()) return lordAct(S, k, end);
      if (['way', 'toll', 'chat'].includes(S.kind) && R26()) return r26Act(S, k, end);
      if (S.kind === 'uq' && RV >= 12 && !LEGACY) return uqScene(S, k, end);
      if (S.kind === 'sp') { const s = SP().find(x => x.id === S.sp); if (!s) return;
        if (k === 'talk') { G.spTalk[s.id] = G.T; return end(talkSP(s)); }
        if (k === 'help') { (G.spHelped = G.spHelped || {})[s.id] = G.T; G.scene = null; G.state = 'camp'; const E = 4 + r() * 5; const emp = s.keeper.fac && W.factions[s.keeper.fac] ? s.keeper.fac : null;
          return startBattle({ id: 'c' + G.T + 'sp' + s.id, kind: 'trouble', enemy: pick(['men', 'beast']), E, x: s.x, y: s.y, place: s.town, employer: emp, pay: Math.round(80 + E * 25), title: `Help ${lcThe(s.label)}`, desc: `The ${SP_KINDS[s.kind].keep} asked for help.`, foe: pick(['thieves from the road', 'a pack of wild dogs', 'men who want the place for themselves']) }, null); }
        if (RV >= 10 && !LEGACY && k === 'work') { (G.spWork = G.spWork || {})[s.id] = G.T; const jobs = spJobs(s); if (!jobs.length) return end(`The ${SP_KINDS[s.kind].keep} shakes their head. There is nothing this season.`);
          G.scene.jobs = jobs; G.scene.say = tidy(jobs[0].say); G.scene.text = tidy(`${cap1(SP_KINDS[s.kind].what)} near ${s.town}. The ${SP_KINDS[s.kind].keep} thinks for a moment.`); G.scene.opts = jobs.map((j, i) => opt('wk' + i, tidy(j.label), tidy(jobSub(j)))).concat([opt('leave', 'Thank them and go on', '')]); return; }
        if (RV >= 10 && !LEGACY && /^wk\d$/.test(k)) { const j = (S.jobs || [])[+k.slice(2)]; if (!j) return; return doJob(s, j, end); }
        G.spUse[s.id] = G.T;
        if (k === 'pray') { advance(.5); G.morale = clamp(G.morale + 6, 0, 100); return end('The men rest by the shrine and leave small offerings. Their spirits lift.', 'good'); }
        if (k === 'buy') { G.morale = clamp(G.morale + 5, 0, 100); return end('You buy food for everyone. The men eat well that night.', 'good'); }
        if (k === 'rest') { for (const m of G.men) if (m.wound) m.wound--; return end('The wounded sleep in real beds for a night. They are better for it.', 'good'); }
        if (k === 'mend') { G.morale = clamp(G.morale + 4, 0, 100); return end('The smith mends what can be mended. The men feel readier.', 'good'); }
        if (k === 'look') { reveal(s, 12); return end('From the top of the tower you can see far across the country. You mark what you see on your map.', 'good'); }
        if (k === 'honour') { fame(2); return end('You stand in silence at the tomb. The warden thanks you, and the story will get round.', 'good'); }
        if (k === 'ask') { const old = (W.facts || []).filter(x => x.y < W.year - 30 && R(x)).slice(-40); const line = old.length ? R(pick(old)) : ''; if (line && W.places[s.town]) note('pl', s.town, line); return end(line ? `The hermit talks for a long time about the old days. One story stays with you: ${line}` : 'The hermit talks for a long time, but little of it makes sense.', 'good'); }
        if (k === 'hire') { if (r() < .5 && G.men.length < 30) { const m = newMan(W.places[s.town].people || 'Roduro', 1); G.men.push(m); return end(`${m.name}, a quarryman with strong arms, signs on with the company.`, 'good'); } return end('No one here wants to leave the quarry.'); }
        return end('Done.'); }
      if (S.kind === 'grp') { const g = GRP().find(x => x.id === S.grp); if (!g) return; const st = gst(g); st.last = G.T;
        if (k === 'attack') { G.scene = null; G.state = 'camp'; st.stance = 'foe';
          return startBattle({ id: 'c' + G.T + g.id, kind: 'trouble', grp: g.id, enemy: 'men', E: g.E, x: g.x, y: g.y, place: g.near, employer: g.nearFac && W.factions[g.nearFac] && !W.factions[g.nearFac].gone ? g.nearFac : null, pay: Math.round(150 + g.E * 40), title: `Attack ${g.name}`, desc: `${cap1(GRP_KINDS[g.kind].what)} in the wild.`, foe: g.name }, null); }
        if (k === 'report') { if (st.reported || st.stance === 'foe') return; st.stance = 'foe'; st.reported = true; repAdd('sword', 1, `reporting ${g.name}`); const f = W.factions[g.nearFac]; if (f && !f.gone) { const amt = Math.min(Math.round(80 + g.E * 15), Math.floor(f.coin * .05)); f.coin -= amt; pf$().coin += amt; A.L(g.nearFac, FN).trust += .3; return end(`${cap1(g.nearFac)} pay you ${money(amt)} for telling them where ${g.name} hide.`, 'good'); } return end('There is no one to report them to.'); }
        if (k === 'pay' || k === 'deal' || k === 'feed' || k === 'parley') { if (st.stance === 'foe') return; st.stance = 'friend'; if (k === 'feed') repAdd('hero', 2, `feeding ${g.name}`); else if (k === 'deal' || k === 'pay') repAdd('outlaw', 1.5, `making friends with ${g.name}`); if (k === 'feed') fame(3); if (k === 'deal' && g.nearFac && W.factions[g.nearFac]) A.L(g.nearFac, FN).trust -= .2; note('pl', g.name, `You are on good terms with ${g.name}.`); return end(`${g.lead.name} agrees. From now on the company is welcome at ${lcThe(g.place)}.`, 'good'); }
        if (k === 'fence') { const val = G.trove.reduce((a, t) => a + t.value, 0); if (!G.trove.length) return end('You have nothing to sell them.'); pf$().coin += val; feed(`Sold ${G.trove.length} treasure${G.trove.length > 1 ? 's' : ''} to ${g.name} for ${money(val)}.`); G.trove = []; return end(`They pay ${money(val)} for everything you carry.`, 'good'); }
        if (k === 'recruit') { const n = 1 + (r() < .4 ? 1 : 0); const pe = W.places[g.near] && W.places[g.near].people || 'Roduro'; const got = []; for (let i = 0; i < n && G.men.length < 30; i++) { const m = newMan(pe, g.kind === 'deserters' ? 2 : 1); G.men.push(m); got.push(m.name); } return end(got.length ? `${got.join(' and ')} join${got.length > 1 ? '' : 's'} the company.` : 'No one wants to come.', 'good'); }
        if (k === 'listen') { st.stance = st.stance === 'unknown' ? 'friend' : st.stance; const t = W.facts.filter(x => x.y < W.year - 30 && R(x)).slice(-40); const line = t.length ? R(pick(t)) : ''; if (line) note('pl', g.name, line);
          const hidden = (W.works || []).find(w => w.town && W.places[w.town] && w.state !== 'inUse' && !G.sites.some(s => s.work === w.id) && du(W.places[w.town], g) < 25 * CELL); if (hidden && typeof siteFrom === 'function') { siteFrom(hidden); return end(`They tell old stories through the night. One is about ${hidden.name || 'an old work'} not far from here. You mark it on your map.`, 'good'); }
          return end(`They tell old stories through the night. ${line}`, 'good'); }
        return end('Done.'); } }

    // ==== YOUR OWN CAMP, GROWING INTO A SETTLEMENT
    // New games only. Pitch a camp in open country (or on a house's land with their leave). It grows from camp to stockade
    // to village to town as settlers come and you build. Every building opens something to do. At village size it becomes
    // a real place on the island, held by the company. The same buildings can also be raised in towns you hold.
    const CB = {
      hall: { name: 'Hall', cost: [1200], held: 'hall', what: 'Hold feasts: for your own men, for a house\'s envoy, or for two rivals at one table.' },
      yard: { name: 'Training yard', cost: [800], held: 'barracks', what: 'Watch your men spar; training costs a third less here.' },
      shrine: { name: 'Shrine', cost: [600], what: 'A memorial to your dead, cheaper rites, and a blessing before a job.' },
      smithy: { name: 'Smithy', cost: [1000], what: 'Melt down two spare pieces of kit into one better one.' },
      tower: { name: 'Watchtower', cost: [500], what: 'See the country around the camp, and warning before raiders come.' },
      store: { name: 'Storehouse', cost: [900], held: 'market', what: 'Traders call by with goods; settlers\' work brings in coin each season.' },
      houses: { name: 'Houses', cost: [700, 1600, 3500], what: 'Room for more settlers, and for your swords\' families.' },
      infirmary: { name: 'Infirmary', cost: [800], what: 'Leave wounded men here to heal while the company marches.' },
      walls: { name: 'Palisade', cost: [1000, 3000], what: 'Fight raiders from behind a wall.' },
    };
    const TIERN = ['camp', 'stockade', 'village', 'town'];
    const CAMPNAMES = ['Lanternhold', 'Ashrest', 'Red Ford', 'Wolfs Rest', 'Stonefold', 'Highwatch', 'Emberhill', 'Lastlight'];
    const atCamp = () => !LEGACY && G.camp && !G.at && du(G.pos, G.camp) < 1.6;
    const campHere = () => G.camp && (atCamp() || (G.camp.real && G.at === G.camp.name));
    // the building level where you stand: your camp, or a town you hold (its old holdings count where they match)
    function bld(k) { if (LEGACY) return 0; if (campHere()) return G.camp.b[k] || 0; if (G.at && pf$().places.includes(G.at)) { const b = G.builds[G.at] || {}; return ((G.cbuilds || {})[G.at] || {})[k] || (CB[k] && CB[k].held ? b[CB[k].held] || 0 : 0); } return 0; }
    const campTier = c => (c.pop >= 60 && Object.keys(c.b).length >= 6) ? 3 : (c.pop >= 25 && Object.keys(c.b).length >= 4) ? 2 : ((c.b.walls || 0) >= 1 && c.pop >= 10) ? 1 : 0;
    const campCap = c => 8 + 20 * (c.b.houses || 0);
    function campSpot() { if (LEGACY || G.at || G.camp) return null; const near = live().slice().sort((a, b) => du(a, G.pos) - du(b, G.pos))[0]; const wd = woundFor(G.pos);
      if (!isLand(G.pos) || /shallows|islet/.test(terrainName(G.pos))) return { ok: false, why: 'You cannot build on water.' };
      if (near && du(near, G.pos) < 6) return { ok: false, why: 'Too close to a town. Move further into open country.' };
      if (wd && !wd.P.soft && woundDist(wd, G.pos) < 8) return { ok: false, why: `Too close to ${wd.zone}.` };
      const owner = near && du(near, G.pos) < 18 && W.factions[near.holder] && near.holder !== FN ? near.holder : null;
      return { ok: true, owner, leave: owner ? !!(G.leave || {})[owner] : true, cost: 1500 }; }
    function askLeave() { const sp = campSpot(); if (!sp || !sp.ok || !sp.owner || sp.leave) return; const f = pf$(); const gift = 300; if (f.coin < gift || ((G.leaveNo || {})[sp.owner] ?? -999) > G.T - 90) return; const rel = relTo(sp.owner);
      if (rel === 'friend' || rel === 'friendly' || (rel === 'neutral' && h01(sp.owner + G.T, 'leave') < .45)) { f.coin -= gift; (G.leave = G.leave || {})[sp.owner] = true; feed(`${cap1(sp.owner)} accept your gift (${money(gift)}) and give you leave to settle on their land.`, 'good'); }
      else { (G.leaveNo = G.leaveNo || {})[sp.owner] = G.T; feed(`${cap1(sp.owner)} refuse you leave to settle on their land. Ask again in a season or two.`, 'bad'); } }
    function foundCamp() { const sp = campSpot(); if (!sp || !sp.ok || !sp.leave) return; const f = pf$(); if (f.coin < sp.cost) return; f.coin -= sp.cost;
      G.camp = { name: CAMPNAMES[Math.floor(h01(cname + G.T, 'cn') * CAMPNAMES.length)], x: G.pos.x, y: G.pos.y, T: G.T, pop: 4, mood: 60, b: {}, ev: [], trader: [], memorial: (G.camp0 || []), lastT: G.T, owner: sp.owner || null };
      feed(`The company pitched a camp and called it ${G.camp.name} (${money(sp.cost)}). A few camp followers settle there with you.`, 'good'); reveal(G.pos, 6); }
    function campBuild(k) { if (!CB[k]) return; const f = pf$(); const inCamp = atCamp() || (G.camp && G.camp.real && G.at === G.camp.name); const held = !inCamp && G.at && pf$().places.includes(G.at);
      if (!inCamp && !held) return; const lvlNow = inCamp ? (G.camp.b[k] || 0) : (((G.cbuilds || {})[G.at] || {})[k] || 0); if (held && (CB[k].held || k === 'walls' || k === 'houses')) return; if (lvlNow >= CB[k].cost.length) return; const c = CB[k].cost[lvlNow]; if (f.coin < c) return; f.coin -= c;
      if (inCamp) { G.camp.b[k] = lvlNow + 1; G.camp.mood = clamp(G.camp.mood + 3, 0, 100); if (k === 'tower') reveal(G.camp, 12); } else { G.cbuilds = G.cbuilds || {}; const b = G.cbuilds[G.at] = G.cbuilds[G.at] || {}; b[k] = lvlNow + 1; }
      feed(`Built: ${CB[k].name.toLowerCase()}${lvlNow ? ' (enlarged)' : ''} at ${inCamp ? G.camp.name : G.at} (${money(c)}).`, 'company'); campGrow(); }
    function campGrow() { const c = G.camp; if (!c) return; const t = campTier(c); if (t > (c.tier || 0)) { c.tier = t; feed(`${c.name} has grown into a ${TIERN[t]}.`, 'good'); fame(3); if (t >= 2 && !c.real) campMakeReal(); } }
    // at village size the camp becomes a real place on the island, held by the company
    function campMakeReal() { const c = G.camp; if (c.real || W.places[c.name]) return; const near = live().slice().sort((a, b) => du(a, c) - du(b, c))[0];
      const cp = capP(); W.places[c.name] = { name: c.name, land: near ? near.land : .6, walls: Math.min(3, c.b.walls || 0), coast: false, hab: near ? (near.hab || ['plains']).slice() : ['plains'], size: c.pop * 20, x: c.x, y: c.y, kind: 'village', holder: FN, lord: FN, food: 3, base: c.pop * 20, people: cp ? cp.people : 'Roduro', land0: near ? near.land0 : .6, founded: W.year };
      pf$().places.push(c.name); c.real = true; G.known = G.known || {}; feed(`${c.name} is a village now, and a real place: travellers name it, and the houses of the island take note of it.`, 'good'); }
    function campSeason() { const c = G.camp; if (!c || LEGACY) return; const away = G.T - c.lastT;
      const grow = Math.min(campCap(c) - c.pop, 2 + (c.b.houses || 0) + (c.b.store ? 1 : 0) + (c.mood > 60 ? 1 : 0) + (wounds().some(w => !w.ended && w.threat) ? 2 : 0)); if (grow > 0) c.pop += grow;
      const up = Math.round(c.pop * 2 + Object.values(c.b).reduce((s, n) => s + n, 0) * 8), inc = c.b.store ? Math.round(c.pop * 6) : Math.round(c.pop * 2.5); const f = pf$(); const net = inc - up;
      if (net < 0 && f.coin < -net) { c.mood = clamp(c.mood - 10, 0, 100); feed(`${c.name} could not be paid for this season. The settlers grumble.`, 'bad'); } else f.coin += net;
      if (away > 180) c.mood = clamp(c.mood - 5, 0, 100); else c.mood = clamp(c.mood + 2, 0, 100);
      if (c.mood < 20 && c.pop > 4) { const lost = Math.min(c.pop - 4, 3); c.pop -= lost; feed(`${lost} settlers left ${c.name}. They say the company has forgotten them.`, 'bad'); }
      if (c.real && W.places[c.name]) { W.places[c.name].size = c.pop * 20; W.places[c.name].walls = Math.min(3, c.b.walls || 0); }
      // raiders
      const near = wounds().some(w => !w.ended && w.threat && woundDist(w, c) < NEAR_W * 1.5); if (r() < .1 + (near ? .12 : 0) + (c.pop > 30 ? .05 : 0)) { const E = Math.round(5 + c.pop * .25 + r() * 8); const foe = near ? (woundFor(c).P.foe || 'raiders') : pick(['a band of reivers', 'deserters from the last war', 'hill bandits']);
        if (c.b.tower) { c.ev.push({ k: 'raid', E, foe }); feed(`Your watchtower at ${c.name} sends word: ${foe} are gathering nearby.`, 'bad'); } else campRaid(E, foe, false); }
      // things that happen while you are away
      if (r() < .5) c.ev.push({ k: pick(['settlers', 'dispute', 'stranger'].concat(c.b.houses ? ['wedding'] : [])) });
      c.trader = c.b.store ? [0, 1, 2].map(i => { const t = ['w', 'a', 'k'][Math.floor(r() * 3)]; return t === 'k' ? { t, v: pick(Object.keys(KITS)) } : { t, v: 1 + Math.floor(r() * 3) }; }) : [];
      campGrow(); }
    function campRaid(E, foe, present) { const c = G.camp; const def = (c.b.walls || 0) * 8 + c.pop * .3 + G.men.filter(m => m.atCamp && m.wound < 2).length * 1.5;
      if (def + r() * 6 > E) { c.mood = clamp(c.mood + 4, 0, 100); feed(`${cap1(foe)} came at ${c.name} and were driven off from behind the ${c.b.walls ? 'palisade' : 'carts'}.`, 'good'); return; }
      const lost = Math.max(1, Math.round(c.pop * (c.b.walls ? .1 : .25))); c.pop = Math.max(2, c.pop - lost); c.mood = clamp(c.mood - 12, 0, 100); const ks = Object.keys(c.b).filter(k => k !== 'walls'); if (ks.length && r() < .5) { const k = pick(ks); c.b[k]--; if (!c.b[k]) delete c.b[k]; feed(`${cap1(foe)} burned the ${CB[k].name.toLowerCase()} at ${c.name}.`, 'bad'); }
      feed(`${cap1(foe)} fell on ${c.name}. ${lost} settler${lost > 1 ? 's were' : ' was'} killed or carried off.`, 'bad'); }
    // arriving at the camp: what has been waiting for you
    function campEvent() { const c = G.camp; c.lastT = G.T; const e = c.ev.shift(); if (!e) return false;
      const spk0 = { id: 'settler' + G.T, name: cap1(newN((capP() || {}).people || 'Roduro')), people: '', sex: 'f', tag: 'a settler' };
      if (e.k === 'raid') { scene({ kind: 'talk', title: `Raiders near ${c.name}`, text: `Your lookouts point to the treeline. ${cap1(e.foe)} are there, about ${Math.round(e.E)} strong by their count.`, say: null, speaker: null,
        opts: [opt('fight', 'Man the walls and fight', 'A battle at the camp', { t: 'The company takes its place.', eff: { campfight: e } }), ].concat(pf$().coin >= Math.round(e.E * 40) ? [opt('pay', `Pay them to go (${Math.round(e.E * 40)} bits)`, '', { t: 'They take the coin and go. They may come back.', eff: { coin: -Math.round(e.E * 40), cost: Math.round(e.E * 40) } })] : []).concat([opt('walls', 'Leave it to the settlers', '', { t: 'You watch from the hill.', eff: { campraid: e } })]) }); return true; }
      if (e.k === 'settlers') { const n = 3 + Math.floor(r() * 6); scene({ kind: 'talk', title: 'Newcomers at the gate', text: `${n} people have come to ${c.name} with all they own: a family from the edge, two brothers looking for work, an old woman with a goat.`, say: 'We heard there was a place here. We can work. We only want somewhere safe to sleep.', speaker: spk0,
        opts: [opt('yes', 'Let them in', `+${n} settlers`, { t: 'They find a corner to make their own.', eff: { pop: n, mood: 2 } }), opt('no', 'There is no room', '', { t: 'They walk on down the road.', eff: { mood: -2 } })] }); return true; }
      if (e.k === 'dispute') { const a = cap1(newN((capP() || {}).people || 'Roduro')), b = cap1(newN((capP() || {}).people || 'Roduro')); scene({ kind: 'talk', title: 'A dispute to judge', text: `${a} and ${b} both claim the same strip of field by the stream. Half the camp has taken a side.`, say: 'You are the captain. You decide.', speaker: spk0,
        opts: [opt('a', `Give it to ${a}`, '', { t: `${a} is pleased. ${b} sulks for a week.`, eff: { mood: 1 } }), opt('b', `Give it to ${b}`, '', { t: `${b} is pleased. ${a} sulks for a week.`, eff: { mood: 1 } }), opt('split', 'Split it between them', 'Fair, and nobody is happy', { t: 'Neither of them likes it, but the camp thinks it fair.', eff: { mood: 3 } })] }); return true; }
      if (e.k === 'wedding') { const m = G.men.filter(x => !x.family && (x.bond || 0) >= 0).sort((p, q) => (q.bond || 0) - (p.bond || 0))[0]; if (!m) return campEvent(); scene({ kind: 'talk', man: m.id, title: 'A wedding', text: `${m.name} has been courting a settler at ${c.name}. He wants to marry her, and he wants your blessing.`, say: 'I know a sword is no husband, captain. But she does not seem to mind.', speaker: swordSpk(m),
        opts: [opt('bless', 'Give your blessing, and pay for the feast', '60 bits', { t: 'The whole camp turns out. Somebody finds a fiddle.', eff: { bond: 2, morale: 3, coin: -60, cost: 60, family: 1, mood: 3 } }), opt('no', 'Tell him to wait', '', { t: 'He takes it badly.', eff: { bond: -2 } })] }); return true; }
      if (e.k === 'stranger') { const dz = h01(c.name + G.T, 'str') < .5; scene({ kind: 'talk', title: 'A stranger at the gate', text: dz ? 'A man in a torn soldier\'s coat asks for food. He says he deserted a lord\'s host and has nowhere to go.' : 'A well-dressed traveller asks to stay the night. He asks a lot of questions about the walls.', say: dz ? 'I can fight. I would rather fight for someone who pays.' : 'Just passing through. Lovely spot.', speaker: null,
        opts: dz ? [opt('take', 'Take him into the company', 'A new sword, no fee', { t: 'He signs on.', eff: { recruit: (capP() || {}).people || 'Roduro' } }), opt('feed', 'Feed him and send him on', '', { t: 'He eats and goes.', eff: {} })] : [opt('watch', 'Let him stay, but watch him', 'Cunning check', { skill: 'cunning', diff: 2, win: { mood: 3 }, lose: { mood: -4 }, okT: 'Before dawn your men catch him counting the guards. He was scouting for raiders. You send him off with a message for his friends.', badT: 'He is gone before dawn, and so is the camp\'s best horse.' }), opt('away', 'Send him away', '', { t: 'He shrugs and rides off.', eff: {} })] }); return true; }
      return false; }
    // the hall: a feast
    const FEASTS = { plain: { t: 'A plain feast', per: 6, heart: 6 }, good: { t: 'A good feast', per: 12, heart: 10 }, grand: { t: 'A grand feast', per: 25, heart: 15 } };
    function feast(arg) { if (!bld('hall') || G.state !== 'camp') return; const [lv, guest] = String(arg).split('|'); const F = FEASTS[lv]; if (!F) return; const f = pf$(); const n = G.men.length + 4;
      const g2 = (guest || '').split(':'); const gk = g2[0], gv = g2.slice(1).join(':'); if (gk === 'house' && (!W.factions[gv] || relTo(gv) === 'enemy')) return; if (gk === 'rivals') { const [a, b] = gv.split('~'); const l = W.links && (W.links[a + '|' + b] || W.links[b + '|' + a]); if (!l || l.griev < 3) return; } const extra = gk === 'house' ? 200 : gk === 'rivals' ? 400 : 0; const cost = F.per * n + extra; if (f.coin < cost) return; if ((G.feastT ?? -99) > G.T - 30) return; G.feastT = G.T; f.coin -= cost;
      G.morale = clamp(G.morale + F.heart, 0, 100); let txt = `${F.t} in the hall (${money(cost)}). The company eats until it cannot move.`;
      if (gk === 'house' && W.factions[gv]) { const t0 = A.L(gv, FN).trust; A.L(gv, FN).trust = Math.min(9, t0 + (lv === 'grand' ? 1.6 : lv === 'good' ? 1 : .6)); txt += ` The envoy of ${gv} leaves well fed and in good humour.`; note('f', gv, 'You feasted their envoy in your hall.'); }
      let pairNote = ''; if (gk === 'rivals') { const [a, b] = gv.split('~'); if (W.factions[a] && W.factions[b]) { if (r() < .4 + (lv === 'grand' ? .2 : 0)) { A.L(a, b).griev = Math.max(0, (A.L(a, b).griev || 0) - 2); A.L(b, a).griev = Math.max(0, (A.L(b, a).griev || 0) - 2); fame(4); pairNote = ` By the end of the night the envoys of ${a} and ${b} are drinking from the same cup. The quarrel between them cools.`; } else { pairNote = ` The envoys of ${a} and ${b} trade insults, then blows. You throw them both out.`; A.L(a, FN).trust -= .5; A.L(b, FN).trust -= .5; } } }
      const best = G.men.slice().sort((p, q) => q.battles + q.lvl * 3 - (p.battles + p.lvl * 3)).slice(0, 3); const inc = r();
      const incident = inc < .25 && G.men.length > 2 ? (() => { const m = pick(G.men); return { t: ` Late in the night ${m.name} picks a fight with a settler over a girl.`, m }; })() : inc < .45 ? { t: ' A travelling singer turns up and sings about the company. Badly, but loudly.', heart: 2 } : null;
      if (incident && incident.heart) G.morale = clamp(G.morale + incident.heart, 0, 100);
      scene({ kind: 'talk', title: F.t, text: txt + pairNote + (incident ? incident.t : ''), say: 'The cups are full. The company waits for you to stand and give a toast.', speaker: null,
        opts: best.map(m => opt('toast:' + m.id, `Toast ${m.name}`, `${m.battles} fights with the company`, { t: `"To ${m.name.split(' ')[0]}!" The hall roars. ${m.name.split(' ')[0]} goes red to the ears.`, eff: { bondOf: [m.id, 2] } }))
          .concat([opt('fallen', 'Toast the fallen', (G.camp0 || []).length ? `${(G.camp0 || []).length} names` : 'No one yet', { t: 'The hall goes quiet. Someone starts to sing the old song for the dead, and everyone joins in.', eff: { morale: 3, bondAll: 1 } })]) }); }
    // the yard: two men spar
    function spar(arg) { if (!bld('yard') || G.state !== 'camp') return; const [a, b] = String(arg).split('|').map(id => G.men.find(m => m.id === id)); if (!a || !b || a === b || a.wound || b.wound || a.trainT > G.T || b.trainT > G.T || a.atCamp || b.atCamp) return; if (G.sparDay === G.T) return; G.sparDay = G.T;
      const lines = []; let sa = 0, sb = 0; const na = a.name.split(' ')[0], nb = b.name.split(' ')[0];
      for (let i = 0; i < 3; i++) { const pa = manPow(a) * (.6 + r()), pb = manPow(b) * (.6 + r()); if (pa >= pb) { sa++; lines.push(vpick('sp' + i + G.T, [`${na} slips a blow and taps ${nb} on the ribs.`, `${na} drives ${nb} back across the yard.`, `${na} feints high and sweeps ${nb}'s legs.`])); } else { sb++; lines.push(vpick('sq' + i + G.T, [`${nb} catches ${na}'s blade and twists it away.`, `${nb} gets inside ${na}'s guard.`, `${nb} lands a hard one on ${na}'s shoulder.`])); } }
      const w = sa > sb ? a : b, l = w === a ? b : a; for (const [m, g] of [[w, 2], [l, 1]]) if (m.lvl < 3) m.xp = (m.xp || 0) + g; for (const m of [w, l]) if (m.lvl < 3 && m.xp >= m.lvl * 3) { m.xp = 0; m.lvl++; lines.push(`${m.name} has grown into a better fighter (level ${m.lvl}).`); }
      if (r() < .12) { l.wound = 1; lines.push(`${l.name.split(' ')[0]} takes a real cut. It is only a scratch, mostly.`); }
      scene({ kind: 'talk', title: `${na} against ${nb}`, text: lines.join(' '), say: `${w.name.split(' ')[0]} wins, ${Math.max(sa, sb)} touches to ${Math.min(sa, sb)}. The watching men cheer and settle their bets.`, speaker: null, opts: [opt('done', 'Back to work', '', { t: 'The yard empties.', eff: { morale: 1 } })] }); }
    function pray() { if (!bld('shrine') || G.state !== 'camp') return; const f = pf$(); if (f.coin < 30 || (G.blessT || 0) > G.T) return; f.coin -= 30; G.blessT = G.T + 30; feed('The company prayed at the shrine (30 bits). The men march with a blessing on them for the next month.', 'company'); }
    function forge(arg) { if (!bld('smithy') || G.state !== 'camp') return; const [i1, i2] = String(arg).split('|'); const S = G.stores || []; const a = S.find(x => x.id === i1), b = S.find(x => x.id === i2); if (!a || !b || a === b || a.t !== b.t || a.v !== b.v || a.t === 'k' || a.v >= 3) return;
      const c = 60 * a.v; if (pf$().coin < c) return; pf$().coin -= c; G.stores = S.filter(x => x !== a && x !== b); toStores({ t: a.t, v: a.v + 1 }, 'your smithy'); feed(`Your smith melted down two pieces of ${itemName(a)} and made ${itemName({ t: a.t, v: a.v + 1 })} (${money(c)}).`, 'company'); }
    function ctrade(i) { if (!bld('store') || !campHere()) return; const it = (G.camp.trader || [])[+i]; if (!it) return; const c = Math.round(itemPrice(it) * 1.1); if (pf$().coin < c) return; pf$().coin -= c; G.camp.trader.splice(+i, 1); toStores(it, 'a trader'); feed(`Bought ${itemName(it)} from a trader at ${G.camp.name} (${money(c)}).`, 'company'); }
    function cleave(id) { if (!bld('infirmary') || !campHere()) return; const m = G.men.find(x => x.id === id); if (!m || m.atCamp || !m.wound) return; m.atCamp = true; feed(`${m.name} stays at ${G.camp.name} to heal.`, 'company'); }
    function crecall(id) { if (!campHere()) return; const m = G.men.find(x => x.id === id); if (!m || !m.atCamp) return; delete m.atCamp; feed(`${m.name} rejoins the company.`, 'company'); }
    function campView() { if (LEGACY) return null; const c = G.camp; const sp = !c ? campSpot() : null;
      return { spot: sp, here: !!campHere(), seatName: campHere() ? G.camp.name : G.at && pf$().places.includes(G.at) ? G.at : null, CB, bld: Object.fromEntries(Object.keys(CB).map(k => [k, bld(k)])), heldBuild: !campHere() && G.at && pf$().places.includes(G.at),
        camp: c ? { name: c.name, tier: TIERN[c.tier || 0], pop: c.pop, cap: campCap(c), mood: c.mood, b: c.b, real: !!c.real, waiting: c.ev.length, trader: (c.trader || []).map(it => ({ name: itemName(it), price: Math.round(itemPrice(it) * 1.1) })), atCamp: G.men.filter(m => m.atCamp).map(m => ({ id: m.id, name: m.name, wound: m.wound })), dist: Math.round(du(G.pos, c)) } : null,
        memorial: (G.camp0 || []).slice(-40), sparToday: G.sparDay === G.T, feasts: FEASTS, feastReady: (G.feastT ?? -99) <= G.T - 30, blessed: (G.blessT || 0) > G.T, guests: Object.values(W.factions).filter(f => !f.gone && f.name !== FN && (f.places || []).length && relTo(f.name) !== 'enemy').slice(0, 8).map(f => f.name),
        rivals: Object.entries(W.links || {}).filter(([k, l]) => l.griev >= 3).map(([k]) => k.split('|')).filter(([a, b]) => a < b && W.factions[a] && W.factions[b] && !W.factions[a].gone && !W.factions[b].gone && a !== FN && b !== FN).slice(0, 4).map(p => p.join('~')) }; }

    // ==== YOUR OWN PEOPLE: who each sword is, what they say to you, and what they ask of you
    // Every man has a short life (home, why he took up the sword, family) built from a hash of his id, so it costs no dice.
    // In new games swords stop to talk now and then, ask small things of you, and sometimes a favour; how you answer builds loyalty.
    const WHY = ['lost the family farm to debt and needed coin', 'was a watchman until the lord stopped paying', 'ran from a marriage his father arranged', 'wanted to see more of the island than one valley', 'killed a man in a fight and could not stay home', 'followed an older brother into the trade', 'was a hunter until the game ran out', 'grew up in a garrison town and never knew anything else', 'is saving to buy a boat', 'owes money to the wrong people', 'swore to find the men who burned his village', 'was a novice at a temple and lost his faith'];
    const KINF = ['a mother', 'a sister', 'a younger brother', 'a wife and two small children', 'an old father', 'a twin brother', 'nobody left'];
    const LIKES = ['dice', 'singing on the march', 'old stories', 'fishing', 'carving little animals', 'arguing about the gods', 'cooking for the others', 'betting on anything'];
    const ALLTOWNS = Object.values(W.places).filter(p => isFinite(p.x)).sort((a, b) => a.name < b.name ? -1 : 1);
    function bioOf(m) { const hh = k => h01(m.id + (m.name || ''), k); const towns = ALLTOWNS.filter(t => t.people === m.people); const all = towns.length ? towns : ALLTOWNS;
      const home = m.homeFix || (all.length ? all[Math.floor(hh('home') * all.length)].name : null); if (m.kinFix) return { home, why: WHY[Math.floor(hh('why') * WHY.length)], kin: m.kinFix, likes: LIKES[Math.floor(hh('like') * LIKES.length)] }; return { home, why: WHY[Math.floor(hh('why') * WHY.length)], kin: KINF[Math.floor(hh('kin') * KINF.length)], likes: LIKES[Math.floor(hh('like') * LIKES.length)] }; }
    const bondTxt = b => b >= 5 ? 'devoted to you' : b >= 3 ? 'loyal' : b >= 1 ? 'warming to you' : b > -1 ? 'steady' : b > -3 ? 'unhappy with you' : 'resentful';
    function bondAdd(m, n) { if (!m) return; m.bond = clamp((m.bond || 0) + n, -5, 6); }
    function introLine(m) { const b = bioOf(m); return `${m.name} comes from ${b.home || 'far away'}. He ${b.why}, and has ${b.kin} at home. He likes ${b.likes}.`; }
    // talk: one sword, one topic, a choice of answers
    const TOPICS = {
      intro: m => { const b = bioOf(m); return { say: `I don't think we've properly spoken, captain. I'm ${m.name.split(' ')[0]}, from ${b.home || 'a long way off'}. I ${b.why.replace(/^is /, 'am ').replace(/^owes /, 'owe ').replace(/ his /g, ' my ')}.`,
        opts: [opt('warm', 'Glad to have you with us', '', { t: 'He grins and goes back to the fire.', eff: { bond: 1 } }), opt('cool', 'Just do your job', '', { t: 'He nods and says nothing more.', eff: {} })] }; },
      home: m => { const b = bioOf(m); const my = b.kin.replace('a wife and two small children', 'my wife and children').replace(/^an? /, 'my '); return { say: `That's the road to ${b.home}. ${/nobody/.test(b.kin) ? 'There is nobody left there for me, but I would like to see the place' : cap1(my) + (/and/.test(b.kin) ? ' still live there' : ' still lives there')}. Could I have a day, captain?`,
        opts: [opt('yes', 'Take a day. We will wait', 'Costs a day', { t: 'He comes back the next morning, quiet and happier, with a bag of bread for the others.', eff: { bond: 2, morale: 1, days: 1 } }), opt('no', 'Not now. We have work', '', { t: 'He nods. He does not ask again.', eff: { bond: -1 } })] }; },
      grief: (m, x) => ({ say: `I keep thinking about ${x.dead}. ${x.n > 1 ? 'We were in the same fights for a long time.' : 'We had only just started to get on.'} ${vpick('gr' + m.id + x.dead, ['He owed me three bits. I would let him keep them.', 'He snored like a bear. I miss it, if you can believe that.', 'He always took the first watch so I could sleep. I never thanked him.'])}`,
        opts: [opt('drink', 'Share a drink to him', '5 bits', { t: 'You drink to the dead. A few others join you.', eff: { bond: 1, morale: 2, coin: -5 } }), opt('risk', 'We all knew the risk', '', { t: '"Aye," he says. "We did."', eff: {} })] }),
      pride: (m, x) => ({ say: vpick('pr' + m.id + G.T, [`Did you see us at the end there, in the fight at ${x.job}? I thought we were finished, and then we weren't.`, `My hands are still shaking from ${x.job}. Is that normal, captain? It does not feel like winning yet.`, `They will be singing about ${x.job} in the taverns. Badly, but they will be singing.`]),
        opts: [opt('praise', 'You fought well. I saw it', '', { t: 'He stands a little taller for the rest of the day.', eff: { bond: 1 } }), opt('luck', 'We were lucky', '', { t: '"Lucky," he says, and laughs. "I\'ll take it."', eff: {} })] }),
      kit: m => ({ say: `This blade was my father's. It's more rust than edge now. If I ever have the coin, I'll get something that won't snap.`,
        opts: [opt('promise', 'I will see you get a better one', 'He will remember it', { t: 'He looks surprised, then pleased.', eff: { bond: 1, promise: 'kit' } }), opt('fine', 'It will do', '', { t: 'He shrugs and goes back to sharpening it.', eff: {} })] }),
      why: m => { const want = ['coin', 'name', 'men'][Math.floor(h01(m.id, 'want') * 3)]; return { say: 'Can I ask you something, captain? Why do you do this? You could have been a lord\'s man, or a merchant.',
        opts: [opt('coin', 'For the coin, same as you', '', { t: want === 'coin' ? 'He laughs. "Honest, at least."' : '"Fair enough," he says, but he looks a little let down.', eff: { bond: want === 'coin' ? 1 : 0 } }),
          opt('name', 'To make a name that lasts', '', { t: want === 'name' ? '"Then I want to be there when you do," he says.' : 'He nods slowly.', eff: { bond: want === 'name' ? 1 : 0 } }),
          opt('men', 'For all of you', '', { t: want === 'men' ? 'He does not say anything, but he does not forget it.' : '"Kind of you," he says, and means it, mostly.', eff: { bond: want === 'men' ? 2 : 0 } })] }; },
      tired: m => ({ say: 'The lads are worn thin, captain. A few nights in a proper bed and a hot meal would do more than any speech.',
        opts: [opt('promise', 'You will have it soon', '', { t: 'He passes the word around. Spirits lift a little.', eff: { bond: 1, morale: 2 } }), opt('hard', 'Tell them to harden up', '', { t: 'He says nothing. The word goes round anyway.', eff: { bond: -1, morale: -2 } })] }),
      wound: (m, x) => ({ say: x.text, opts: [opt('listen', 'Listen', '', { t: 'You let him talk. It seems to help.', eff: { bond: 1 } }), opt('move', 'We should move on', '', { t: 'He falls quiet.', eff: {} })] }),
      likes: m => { const b = bioOf(m); return { say: { 'dice': 'Fancy a game of dice, captain? I promise I will only take a little of your money.', 'singing on the march': 'You never sing with us on the march, captain. Not even the one about the miller\'s daughter.', 'old stories': 'My grandmother used to say the old towers were built by giants. Do you think there is any truth in it?', 'fishing': 'There is good water near here. If we stop tonight I can have fish for everyone by morning.', 'carving little animals': 'I made this for you, captain. It is meant to be a hound. Mostly.', 'arguing about the gods': 'Settle something for us, captain. Do the gods care what happens to people like us, or not?', 'cooking for the others': 'I found some wild garlic. Tonight the stew will taste of something, for once.', 'betting on anything': 'I have a bet with the others that you cannot hit that post from here. Will you try?' }[b.likes],
        opts: [opt('join', 'Join in', '', { t: 'For an evening, the company is just a group of friends round a fire.', eff: { bond: 1, morale: 1 } }), opt('busy', 'Not tonight', '', { t: 'He shrugs and goes back to the others.', eff: {} })] }; },
      nem: m => { const n = nemL()[0]; if (!n) return null; const P2 = nemPro(n); return { say: useLeast('t-nem', [`Do you think ${nemName(n)} will come for us again, captain? I would rather we went looking for ${P2.him} first.`, `People say ${nemName(n)} has more men now. I keep thinking about the fight${n.first ? ` near ${n.first}` : ''}.`]),
        opts: [opt('hunt', 'We will find them first', '', { t: 'He nods. "Good. I want to be there when we do."', eff: { bond: 1 } }), opt('wait', 'Let them come to us', '', { t: '"Then I will sleep with my sword," he says.', eff: {} })] }; },
      friend: m => { const f = friendsOf(m)[0]; if (!f) return null; return { say: useLeast('t-fr', [`${f.name} and I have been through a lot together, captain. If anything happens to me, see that he gets my things.`, `${f.name.split(' ')[0]} is always on my left in a fight, captain. If he falls, I do not know what I will do.`]),
        opts: [opt('promise', 'I will see to it', '', { t: 'He nods, and some worry goes out of his face.', eff: { bond: 1 } }), opt('none', 'Nothing will happen to you', '', { t: '"You cannot promise that," he says, but he smiles.', eff: {} })] }; },
      rival: m => { const x = rivalsOf(m)[0]; if (!x) return null; return { say: useLeast('t-rv', [`Keep ${x.name.split(' ')[0]} away from me, captain. One of these nights I will forget myself.`, `${x.name} has been telling the others I ran at the last fight. I did not run.`]),
        opts: [opt('calm', 'Leave it alone. That is an order', '', { t: 'He grits his teeth and nods.', eff: { pair: [m.id, x.id, 1] } }), opt('talk', 'I will speak to him', '', { t: 'He looks surprised, then grateful.', eff: { bond: 1, pair: [m.id, x.id, 1.5] } })] }; },
      cold: m => ({ say: useLeast('t-cold', ['My feet have not been dry for a month, captain. Will we see a roof before spring?', ...(G.men.some(x => x.joined >= W.year) ? ['The new lads have never wintered in the field. Half of them are coughing already.'] : [])]),
        opts: [opt('town', 'We will find a roof soon', '', { t: '"I will hold you to that," he says.', eff: { bond: 1 } }), opt('hard', 'Sellswords get cold', '', { t: 'He pulls his cloak tighter and says nothing.', eff: {} })] }),
      pris: m => { const p = prisL()[0]; if (!p) return null; return { say: useLeast('t-pris', [`What are we doing with the prisoners from ${theFoe(p.from)}, captain? They eat our food, and they watch everything we do.`, `One of the prisoners from ${theFoe(p.from)} tried the ropes again last night. How long do we keep them, captain?`, `The men are tired of guarding the prisoners taken from ${theFoe(p.from)}. Sell them, free them, anything.`]),
        opts: [opt('soon', 'I will deal with them soon', '', { t: 'He nods and goes back to the fire.', eff: {} }), opt('mine', 'That is my business', '', { t: 'He shrugs. "Your business, captain."', eff: { bond: -1 } })] }; },
    };
    // favours: rare, personal, and tied to a real place on the island
    function favourAsk(m) { const b = bioOf(m); const towns = live().filter(t => t.name !== G.at && estDays(G.pos, t) <= reach() + 2 && W.factions[t.holder]); if (!towns.length) return null; const kind = /owes money/.test(b.why) ? 'debt' : /burned his village/.test(b.why) ? 'revenge' : /brother/.test(b.kin) ? pick(['debt', 'kin']) : 'debt';
      const t = kind === 'kin' && b.home && W.places[b.home] && !W.places[b.home].swallowed ? W.places[b.home] : pick(towns); if (!t) return null;
      if (kind === 'debt') { const crime = guilds().find(x => x.kind === 'crime' && x.halls.includes(t.name)); const who = crime ? crime.name : 'a moneylender'; const amt = Math.round((150 + r() * 450) / 10) * 10;
        return { kind, place: t.name, who, amt, say: `I need to tell you something, captain. I owe ${amt} bits to ${who}. They have started asking my family for it. If we pass through ${t.name}, could you help me settle it? I will pay you back, somehow.` }; }
      if (kind === 'revenge') { const mn = (W.menaces || []).filter(x => !x.end && W.places[x.home] && P(x.id) && !P(x.id).died); const foe = mn.length ? fullN(P(pick(mn).id)) : null; if (!foe) return null; const at = mn.find(x => fullN(P(x.id)) === foe).home;
        return { kind, place: at, who: foe, say: `The men who burned my village rode for ${foe}. I have heard ${foe} has been seen near ${at}. I am not asking you to start a war, captain. I am asking for one night, and my sword.` }; }
      return { kind: 'kin', place: t.name, who: m.name.split(' ')[0] + '\'s brother', say: `My ${/younger/.test(b.kin) ? 'little ' : /twin/.test(b.kin) ? 'twin ' : ''}brother in ${t.name} wants to join the company. I said I would ask. He is tougher than I am, honestly.` }; }
    function talkScene(m, topic, x) { const T0 = topic === 'favour' ? null : TOPICS[topic](m, x); if (topic !== 'favour' && !T0) return; G.lastTalk = G.T; m.talks = (m.talks || 0) + 1;
      if (topic === 'favour') { const f = x; scene({ kind: 'talk', man: m.id, title: `${m.name.split(' ')[0]} asks a favour`, text: 'He waits until the others are asleep before he comes to find you.', say: f.say, speaker: swordSpk(m),
        opts: [opt('accept', 'I will help', `It will be waiting for you in ${f.place}`, { t: `He looks at you for a long moment. "Thank you, captain."`, eff: { bond: 2, favour: f } }), opt('refuse', 'I cannot', '', { t: 'He nods and walks back to his blanket without a word.', eff: { bond: -1 } })] }); return; }
      scene({ kind: 'talk', man: m.id, title: `A word with ${m.name.split(' ')[0]}`, text: vpick('tt' + m.id + G.T, ['At the evening fire, one of the men comes to sit by you.', 'On the march, one of the men falls into step beside you.', 'While the others make camp, one of the men comes over.']), say: T0.say, speaker: swordSpk(m), opts: T0.opts }); }
    function talkTick() { if (LEGACY || G.state !== 'camp' || G.scene || G.job || (!G.men.length && !atCamp())) return;
      if (atCamp()) { G.camp.lastT = G.T; if (G.camp.ev.length && campEvent()) return; }
      // a favour waiting in this town comes first
      const f = (G.favours || []).find(x => x.place === G.at && G.men.some(m => m.id === x.man)); if (f) return favourScene(f);
      if (RV >= 3) { const F = festDue(); if (F) return festScene(F); }
      if (G.T - (G.lastTalk ?? -99) < 5 || r() > .3) return;
      if (RV >= 3) { const q = quarrelDue(); if (q && r() < .35) return quarrelScene(q[0], q[1]); }
      const men = G.men.filter(m => m.wound < 2 && !(m.trainT > G.T)); if (!men.length) return; const m = men.slice().sort((a, b) => (a.talks || 0) - (b.talks || 0) + (h01(a.id + G.T, 'o') - h01(b.id + G.T, 'o')) * 1.5)[0];
      const opts0 = []; const b = bioOf(m);
      if (!m.talks) opts0.push(['intro', 5]);
      if (b.home && G.at && G.at !== b.home && W.places[b.home] && !W.places[b.home].swallowed && du(W.places[b.home], W.places[G.at]) < 18 && !m.wentHome) opts0.push(['home', 3]);
      if (G.lastFallen && G.T - G.lastFallen.T < 30 && !G.lastFallen.talked) opts0.push(['grief', 3]);
      if (G.lastWin && G.T - G.lastWin.T < 6) opts0.push(['pride', 2]);
      if (m.gear && !m.gear.w && !m.promise) opts0.push(['kit', 1.5]);
      if (G.morale < 40) opts0.push(['tired', 2.5]);
      const ws = woundSay({ id: m.id, vals: {}, sword: true }, G.at ? W.places[G.at] : G.pos, 'talk'); if (ws) opts0.push(['wound', 1]);
      opts0.push(['why', m.askedWhy ? 0 : 1], ['likes', 1.5]); if (RV >= 3) { if (friendsOf(m).length) opts0.push(['friend', 1]); if (rivalsOf(m).length) opts0.push(['rival', 1.5]); if (W.season === 4 && !G.at) opts0.push(['cold', 1]); if (nemL().length) opts0.push(['nem', 1.2]); if (prisL().some(p => G.T - p.T > 10)) opts0.push(['pris', 1.5]); } if (m.talks >= 1 && !m.favourAsked && r() < .15) opts0.push(['favour', 2]);
      const tot = opts0.reduce((s, o) => s + o[1], 0); let u = r() * tot; let topic = 'likes'; for (const [k, w] of opts0) { if ((u -= w) <= 0) { topic = k; break; } }
      if (topic === 'favour') { m.favourAsked = true; const fv = favourAsk(m); if (!fv) return; fv.man = m.id; fv.id = 'fv' + G.nid++; return talkScene(m, 'favour', fv); }
      if (topic === 'home') m.wentHome = true; if (topic === 'why') m.askedWhy = true; if (topic === 'grief') G.lastFallen.talked = true;
      talkScene(m, topic, topic === 'grief' ? { dead: G.lastFallen.name, n: G.lastFallen.battles } : topic === 'pride' ? { job: G.lastWin.title } : topic === 'wound' ? ws : null); }
    function favourScene(f) { const m = G.men.find(x => x.id === f.man); if (!m) { G.favours = G.favours.filter(x => x !== f); return; } const first = m.name.split(' ')[0]; G.favours = G.favours.filter(x => x !== f);
      if (f.kind === 'debt') return scene({ kind: 'talk', man: m.id, title: `${first}'s debt`, text: `In ${f.place}, ${f.who} ${/^a /.test(f.who) ? 'sends' : 'send'} a man to find ${first}. He is polite, and he has friends waiting outside.`, say: `${first} owes ${f.amt} bits. We would like them today.`, speaker: null,
        opts: [opt('pay', `Pay the debt (${f.amt} bits)`, '', { t: `You count out the coin. ${first} does not say much, but he will not forget it.`, eff: { bond: 3, coin: -f.amt, cost: f.amt } }),
          opt('lean', 'Lean on them until they forget it', 'Cunning check', { skill: 'cunning', diff: 2.2, win: { bond: 3 }, lose: { wound: 1, bond: 1 }, okT: `By the end of the night ${f.who} have decided the debt was a misunderstanding.`, badT: `It turns into a brawl in the street. You win, barely, and one of your men takes a knife in the arm. The debt is not mentioned again.` }),
          opt('drop', 'This is between him and them', '', { t: `${first} pays what he can from his wages, and does not look at you for a week.`, eff: { bond: -2 } })] });
      if (f.kind === 'revenge' && !A.alive().some(q => fullN(q) === f.who)) { feed(`Word reaches ${first} that ${f.who} is already dead. He does not know what to feel.`, 'company'); return; }
      if (f.kind === 'revenge') return scene({ kind: 'talk', man: m.id, title: `${first}'s reckoning`, text: `Near ${f.place}, your scouts find the camp of ${f.who}. ${first} stands very still when he hears.`, say: 'This is the one, captain. I am sure of it.', speaker: swordSpk(m),
        opts: [opt('strike', 'Strike the camp tonight', 'Command check: a hard fight', { skill: 'command', diff: 2.6, win: { bond: 4, morale: 3, coin: 60 }, lose: { wound: 2, bond: 2 }, okT: `You hit the camp before dawn. When it is over, ${first} sits alone for a long time. Then he thanks you.`, badT: `They were ready. You get out with two men hurt. ${first} thanks you anyway, for trying.` }),
          opt('later', 'Not now. Another day', '', { t: `${first} says nothing. He looks at the hills for a long time.`, eff: { bond: -2 } })] });
      return scene({ kind: 'talk', man: m.id, title: `${first}'s family`, text: `In ${f.place}, ${first}'s brother is waiting at the gate with a pack on his back.`, say: `This is the one I told you about, captain. Will you take him?`, speaker: swordSpk(m),
        opts: [opt('take', 'Welcome to the company', 'A new sword, no fee', { t: `${first} cannot stop grinning for the rest of the day.`, eff: { bond: 2, recruit: m.people, home: bioOf(m).home, sib: m.name } }), opt('no', 'We cannot take anyone else', '', { t: 'There are quiet goodbyes at the gate.', eff: { bond: -1 } })] }); }
    function talkEff(S, e) { if (!e) return; const m = G.men.find(x => x.id === S.man); if (e.bond) bondAdd(m, e.bond); if (e.bondOf) bondAdd(G.men.find(x => x.id === e.bondOf[0]), e.bondOf[1]); if (e.bondAll) for (const x of G.men) bondAdd(x, e.bondAll);
      if (G.camp) { if (e.pop) G.camp.pop = Math.min(campCap(G.camp) + 6, G.camp.pop + e.pop); if (e.mood) G.camp.mood = clamp(G.camp.mood + e.mood, 0, 100); if (e.campraid) campRaid(e.campraid.E, e.campraid.foe, true); campGrow(); } if (e.family && m) m.family = 'camp'; if (e.promise && m) m.promise = e.promise; if (e.favour) (G.favours = G.favours || []).push(e.favour);
      if (e.recruit) { const n = newMan(e.recruit, 1); n.joined = W.year; n.talks = 1; if (e.home) n.homeFix = e.home; if (e.sib) n.kinFix = `a brother in the company, ${e.sib}`; G.men.push(n); feed(`${n.name} joins the company. ${introLine(n)}`, 'company'); syncSim(); }
      if (RV >= 3) pairEff(e); wildEff({ morale: e.morale, coin: e.coin, wound: e.wound, days: e.days }); }

    // ==== EACH SWORD'S OWN KIT, TRAINING, AND THE DEAD
    // In new games every man carries his own weapon, armour and one piece of kit, bought in towns or handed down;
    // men can be sent away to train; and when one falls you decide what is buried with him and how he is mourned.
    const WPN = ['his own old blade', 'a spear and a dirk', 'a cutlass and javelins', 'a Forgeiron sword'];
    const ARM = ['his own clothes', 'a padded coat and a cap', 'hide armour and a bronze cap', 'Forgeiron mail and a helm'];
    const WPN_P = [0, 45, 140, 420], ARM_P = [0, 70, 230, 900];
    const KITS = { shield: { name: 'a Ringstone shield', what: 'he takes a fifth less harm', price: 90 }, bow: { name: 'a hunting bow', what: 'he fights as an archer, shooting from behind the line', price: 75 },
      medkit: { name: 'a healer\'s satchel', what: 'the company\'s wounded mend faster', price: 120 }, horn: { name: 'a war-horn', what: 'the company\'s heart lifts after each fight', price: 60 },
      ...(RV >= 11 && opts.world ? { snares: { name: 'a trapper\'s snares', what: 'out in the country he brings in game: food for the company', price: 50 }, tools: { name: 'a sapper\'s tools', what: 'the company fights better at walls and in sieges', price: 110 },
        lantern: { name: 'a hooded lantern', what: 'the company fights better underground', price: 70 }, mapcase: { name: 'a map case', what: 'the company\'s scouting checks go better', price: 80 }, dice: { name: 'dice and a deck of cards', what: 'the company\'s heart holds up on long days of waiting', price: 30 } } : {}) };
    function shopAt(pn) { const t = W.places[pn]; if (!t || LEGACY) return null; const forge = (W.landmarks || []).some(l => l.place === pn && /forge|smith|foundry|mine/.test(l.kind) && l.state !== 'ruined');
      const top = Math.min(3, 1 + ((t.size || 0) > 1200 ? 1 : 0) + ((t.size || 0) > 3000 || forge ? 1 : 0)); const kits = Object.keys(KITS).filter((k, i) => i === 0 || h01(pn + k, 'kit') < .6); return { top, kits }; }
    const itemName = it => it.t === 'w' ? WPN[it.v] : it.t === 'a' ? ARM[it.v] : KITS[it.v].name;
    const itemPrice = it => it.t === 'w' ? WPN_P[it.v] : it.t === 'a' ? ARM_P[it.v] : KITS[it.v].price;
    const kitCount = k => fighters().filter(m => m.gear && m.gear.k === k && !(m.trainT > G.T)).length + (RV >= 6 && G.capKit && G.capKit.k === k ? 1 : 0);
    /* rules 9: the account book. book() records a sum with its reason; anything an action moves that nothing booked is filed under the action */
    function book(amt, what, who) { if (RV < 9 || LEGACY) return; amt = Math.round(amt); if (!amt) return; const L = G.ledger = G.ledger || [], last = L[L.length - 1]; G._booked = (G._booked || 0) + amt;
      if (last && last.T === G.T && last.what === what && (last.who || '') === (who || '')) last.amt += amt; else L.push({ T: G.T, amt, what, who: who || null }); if (L.length > 400) L.splice(0, L.length - 400); }
    const ACT_BOOK = { service: 'Town services', gear: 'Quartermaster', ungear: 'Quartermaster', labour: 'Hired out', tourney: 'Tournament', found: 'Camp', dismiss: 'Men let go', take: 'Pay for jobs', brief: 'Pay for jobs', scene: 'Pay for jobs', enc: 'Pay for jobs', encleave: 'Pay for jobs', delvehere: 'Pay for jobs', visit: 'Visits', done: 'Pay for jobs', bdone: 'Pay for jobs', bend: 'Pay for jobs', envoy: 'Envoys', pris: 'Prisoners', mourn: 'Burials', cbuild: 'Camp', spar: 'Camp', pray: 'Camp', forge: 'Camp', ctrade: 'Camp', cleave: 'Camp', crecall: 'Camp', band: 'Bands', recall: 'Bands', bandstrat: 'Bands', steward: 'Your lands', holdstrat: 'Your lands', sellmaps: 'Maps sold', raise: 'Realm', swear: 'Realm', askleave: 'Camp', buy: 'Kit bought', sell: 'Kit sold', equip: 'Kit bought or sold', hire: 'Men hired', recruit: 'Men hired', feast: 'Feasts', heal: 'Healers', healer: 'Healers', train: 'Training', drill: 'Drilling', gift: 'Gifts', build: 'Building', camp: 'Camp', gear: 'Quartermaster', trove: 'Finds sold', drink: 'Tavern', tavern: 'Tavern', bribe: 'Bribes', borrow: 'Loans', repay: 'Loans', choose: 'Fighting', event: 'Choices', letter: 'Letters', march: 'On the road', go: 'On the road', explore: 'Exploring', rest: 'Resting', scoutparty: 'Exploring' };
    function toStores(it, from) { if (!it || (it.t !== 'k' && !it.v)) return; (G.stores = G.stores || []).push({ id: 'it' + G.nid++, t: it.t, v: it.v, from }); }
    const capGear = () => G.capKit || (G.capKit = { w: 0, a: 0, k: null });   /* rules 6: the captain carries kit like any sword */
    const capMan = () => { const c = capP(); return c ? { id: 'cap', name: first(c), gear: capGear() } : null; };
    function capKitOff(why) { const k = G.capKit, c = capP(); if (!k) return; const nm = c ? first(c) : 'the captain'; if (k.w) toStores({ t: 'w', v: k.w }, nm); if (k.a) toStores({ t: 'a', v: k.a }, nm); if (k.k) toStores({ t: 'k', v: k.k }, nm); G.capKit = null; G.capWound = 0; }
    function equip(arg) { if (LEGACY || G.state !== 'camp') return; const [id, slot, how, val] = String(arg).split('|'); if (id === 'cap' && (RV < 6 || (how === 'buy' && val === 'bow') || (how === 'store' && (G.stores || []).some(x => x.id === val && x.v === 'bow')))) return; const m = id === 'cap' ? capMan() : G.men.find(x => x.id === id); if (!m || !['w', 'a', 'k'].includes(slot)) return; const gr = gearOf(m);
      const cur = slot === 'k' ? (gr.k ? { t: 'k', v: gr.k } : null) : { t: slot, v: gr[slot] }; const set = it => { if (slot === 'k') gr.k = it ? it.v : null; else gr[slot] = it ? it.v : 0; };
      if (how === 'off') { if (!cur || (slot !== 'k' && !cur.v)) return; toStores(cur, m.name); set(null); feed(`${m.name} handed in ${itemName(cur)}. It goes into the company's stores.`, 'company'); return; }
      if (how === 'store') { const i = (G.stores || []).findIndex(x => x.id === val && x.t === slot); if (i < 0) return; const it = G.stores.splice(i, 1)[0]; toStores(cur, m.name); set(it); feed(`${m.name} now carries ${itemName(it)}${it.from ? `, that once belonged to ${it.from}` : ''}.`, 'company'); return; }
      if (how === 'sell') { if (!G.at) return; const i = (G.stores || []).findIndex(x => x.id === val); if (i < 0) return; const it = G.stores.splice(i, 1)[0]; const c = Math.round(itemPrice(it) * .4); pf$().coin += c; feed(`Sold ${itemName(it)} from the stores (${money(c)}).`, 'company'); return; }
      if (how === 'buy') { const sh = G.at && shopAt(G.at); if (!sh) return; const it = slot === 'k' ? { t: 'k', v: val } : { t: slot, v: +val }; if (slot === 'k' ? !sh.kits.includes(val) || gr.k === val : !(it.v >= 1 && it.v <= sh.top && it.v > gr[slot])) return;
        const price = itemPrice(it); if (pf$().coin < price) return; pf$().coin -= price; toStores(cur, m.name); set(it); if (RV >= 3) { const L = G.buyLine, bit = `${itemName(it)} for ${first(m)}`, who = first(m); // one line per shopping trip; a man who is sold two blades in a row is listed with the one he kept
        const buyText = B => { const ns = Object.keys(B.per); if (ns.length > 3) { const sl = new Set(ns.flatMap(n => Object.keys(B.per[n]))); return `Bought in ${B.at}: new ${andList([sl.has('w') && 'weapons', sl.has('a') && 'armour', sl.has('k') && 'other kit'].filter(Boolean))} for ${numW(ns.length)} of your men (${money(B.cost)}).`; } return ns.length === 1 ? `Bought in ${B.at} for ${ns[0]}: ${Object.values(B.per[ns[0]]).join(', ')} (${money(B.cost)}).` : `Bought in ${B.at}: ${ns.map(n => `for ${n}, ${Object.values(B.per[n]).join(', ')}`).join('; ')} (${money(B.cost)}).`; };
        if (L && L.per && L.T === G.T && L.at === G.at && G.feed[0] === L.e) { L.items.push(bit); L.cost += price; (L.per[who] = L.per[who] || {})[slot] = itemName(it); L.e.text = buyText(L); } else { feed(`Bought in ${G.at} for ${who}: ${itemName(it)} (${money(price)}).`, 'company'); G.buyLine = { T: G.T, at: G.at, items: [bit], cost: price, per: { [who]: { [slot]: itemName(it) } }, e: G.feed[0] }; } } else feed(`You bought ${itemName(it)} for ${m.name} in ${G.at} (${money(price)}).`, 'company'); if (m.promise === 'kit' && slot === 'w') { delete m.promise; bondAdd(m, 1); feed(`${m.name} remembers that you promised him a better blade, and kept your word.`, 'company'); } } }
    function train(id) { if (LEGACY || G.state !== 'camp' || (!G.at && !(atCamp() && bld('yard')))) return; const m = G.men.find(x => x.id === id); if (!m || m.lvl >= 5 || m.wound || m.trainT > G.T) return; const c = trainCost(m); if (pf$().coin < c) return;
      pf$().coin -= c; m.trainT = G.T + 21; feed(`${m.name} stays behind in ${G.at || G.camp.name} to train with the arms-masters for three weeks (${money(c)}). He will catch up with the company.`, 'company'); }
    function trainCost(m) { return Math.round((200 * m.lvl + 100 * m.lvl * m.lvl) * (bld('yard') ? 2 / 3 : 1)); }
    function trainStep() { for (const m of G.men) if (m.trainT && m.trainT <= G.T) { delete m.trainT; m.lvl = Math.min(5, m.lvl + 1); feed(`${m.name} is back from training, a better fighter for it (now level ${m.lvl}).`, 'company'); } }
    // the dead: what goes into the ground with him, and how he is mourned
    const RITES = { leave: { t: 'Leave him where he fell', d: 'No time to stop. The men will not forget it.', cost: () => 0, heart: m => -4 - (m.lvl >= 3 ? 2 : 0) },
      road: { t: 'Bury him by the road', d: 'A shallow grave and a few words from his friends.', cost: () => 0, heart: () => 0 },
      temple: { t: 'Pay the temple for rites', d: 'Priests say the proper words over him and keep his name.', cost: m => Math.round((40 + 30 * m.lvl) * (G.camp && G.camp.b.shrine ? .5 : 1)), heart: m => 2 + Math.floor(m.lvl / 2) },
      funeral: { t: 'Hold a funeral for the company', d: 'Rites, a pyre or a proper grave, and a night of drinking to his name.', cost: m => 90 + 45 * m.lvl + 3 * G.men.length, heart: m => 4 + m.lvl } };
    function mournStart(B, m) { if (LEGACY) return; (G.mourn = G.mourn || []).push({ id: m.id, name: m.name, lvl: m.lvl, battles: m.battles, bond: m.bond || 0, gear: m.gear ? { ...m.gear } : { w: 0, a: 0, k: null }, bid: B.n }); }
    function mourn(arg) { if (LEGACY) return; const [id, keep, rite] = String(arg).split('|'); const q = (G.mourn || []).find(x => x.id === id); if (!q || !RITES[rite]) return; const R = RITES[rite]; const cost = R.cost(q); if (pf$().coin < cost) return;
      pf$().coin -= cost; G.mourn = G.mourn.filter(x => x !== q); let heart = R.heart(q) + ((q.bond || 0) >= 3 ? (rite === 'temple' || rite === 'funeral' ? 1 : rite === 'leave' ? -2 : 0) : 0); const g0 = q.gear; const has = g0.w || g0.a || g0.k;
      if (has && keep === 'keep') { toStores({ t: 'w', v: g0.w }, q.name); toStores({ t: 'a', v: g0.a }, q.name); if (g0.k) toStores({ t: 'k', v: g0.k }, q.name); if (q.lvl >= 3 || q.battles >= 8) heart -= 1; }
      else if (has) heart += 2;
      G.morale = clamp(G.morale + heart, 0, 100); const kitWith = has && keep !== 'keep';
      const line = rite === 'leave' ? `${q.name} was left where he fell${kitWith ? ', with his weapons and armour' : ''}.` : rite === 'road' ? `${q.name} was buried by the road${kitWith ? ', with his weapons and armour' : ''}.` : rite === 'temple' ? `${q.name} was given rites at the temple${kitWith ? ' and buried with his weapons and armour' : ''}, for ${money(cost)}.` : `The company held a funeral for ${q.name}${kitWith ? ' and buried him with his weapons and armour' : ''}, for ${money(cost)}.`;
      feed(`${line}${has && !kitWith ? ' His kit was taken back for the living.' : ''}${heart ? ` The company's heart ${heart > 0 ? 'rose' : 'fell'} by ${Math.abs(heart)}.` : ''}`, 'company'); }
    function mournDefaults() { for (const q of (G.mourn || []).slice()) mourn(`${q.id}|bury|road`); }
    function kitView() { return LEGACY ? null : { cap: RV >= 6 && capP() ? { id: 'cap', name: first(capP()), gear: { ...(G.capKit || { w: 0, a: 0, k: null }) }, wound: G.capWound || 0 } : null, WPN, ARM, WPN_P, ARM_P, KITS, shop: G.at ? shopAt(G.at) : null, stores: (G.stores || []).map(x => ({ id: x.id, t: x.t, v: x.v, name: itemName(x), from: x.from })),
      mourn: (G.mourn || []).map(q => ({ ...q, rites: Object.fromEntries(Object.entries(RITES).map(([k, R]) => [k, { t: R.t, d: R.d, cost: R.cost(q), heart: R.heart(q) + ((q.bond || 0) >= 3 ? (k === 'temple' || k === 'funeral' ? 1 : k === 'leave' ? -2 : 0) : 0) }])), hasGear: !!(q.gear.w || q.gear.a || q.gear.k), gearText: [q.gear.w ? WPN[q.gear.w] : null, q.gear.a ? ARM[q.gear.a] : null, q.gear.k ? KITS[q.gear.k].name : null].filter(Boolean).join(', ') })) }; }

    // ==== THE WORLD'S WOUND: cataclysms and spreading lands, in talk and in work
    // Each kind of disaster has a short profile. People's lines and jobs are built from a stance (how it touched them)
    // + the profile's words + the island's real facts (which towns were lost, who caused it, who fights it).
    const WOUND = {
      risen: { threat: 'the dead', foe: 'a band of the risen dead', act: 'burn back the dead lands', takes: 'their homes and their dead', short: 'oil and salt for the pyres', sign: 'The smell of the pyres hangs over everything.', many: true },
      rift: { threat: 'riftspawn', foe: 'a swarm of riftspawn', act: 'seal the edge of the Rift', takes: 'the ground under their feet', short: 'iron for wards', sign: 'A low hum comes from the direction of the Rift.', many: true },
      wildmagic: { threat: 'warped things', foe: 'a pack of warped things', act: 'quiet the wild magic at the edge', takes: 'the plain shape of things', short: 'stone that stays stone', sign: 'The sky to one side is the wrong colour.', many: true, arcane: true },
      engines: { threat: 'the engines', foe: 'a grinding engine', act: 'break the engines that stray', takes: 'their fields and forges', short: 'smiths willing to work near them', sign: 'At night you can hear grinding far off.', many: false },
      plague: { threat: 'the Changed', foe: 'a pack of the Changed', takes: 'their sick and their neighbours', short: 'healers and clean water', sign: 'Doors here carry scratch marks.', many: true },
      waking: { threat: 'the Hill That Walks', foe: 'the Hill That Walks', takes: 'whole valleys', short: 'stone for walls', sign: 'Now and then the ground shivers.', many: false, nohunt: true },
      longdark: { threat: null, takes: 'the sun', short: 'grain', sign: 'Noon here is grey.', soft: true },
      silence: { threat: null, takes: 'magic', short: 'healing herbs', sign: 'The old ward-stones by the gate are just stones now.', soft: true },
      drowning: { threat: null, takes: 'the low coast', short: 'dry farmland', sign: 'The wells taste of salt.' },
      sundering: { threat: null, takes: 'the coast', short: 'safe harbours', sign: 'The broken cliffs are still raw.' },
      god: { threat: 'the god\'s sworn', foe: 'a warband of the god\'s sworn', men: true, takes: 'the old faiths', short: 'priests who will speak freely', sign: 'Bells ring at every hour.', many: true },
      fleet: { threat: 'the Fleet', foe: 'a band of Fleet raiders', men: true, takes: 'the harbours', short: 'ships', sign: 'People here keep looking out to sea.', many: true },
      overgrowth: { threat: 'the things in the green', foe: 'a pack of things from the green', act: 'burn back the green', takes: 'their roads and fields', short: 'axes and fire-oil', sign: 'Roots are pushing up through the road.', many: true },
      blight: { threat: 'the rot-walkers', foe: 'a band of rot-walkers', act: 'salt the edge of the rot', takes: 'their fields', short: 'clean seed', sign: 'The grass at the edge of town is grey.', many: true },
    };
    const CKIND = { rift: { order: 'the Wardens of the Rift', cult: 'the Open Door' }, risen: { order: 'the Ash-Burners', cult: 'the Pale Congregation' }, wildmagic: { order: 'the Quiet Order', cult: 'the Unbound' }, engines: { order: 'the Breakers', cult: 'the Wheel' } };
    const MAGIC_GONE = !!(W.cata && W.cata.kind === 'silence');
    function wounds() { const out = []; const C = W.cata, Z = W.zone;
      if (C && WOUND[C.kind]) { const P = WOUND[C.kind]; out.push({ key: C.kind, P, name: C.name, zone: C.zone || C.name, lost: (C.lost || []).filter(n => W.places[n]), at: C.at, y: C.y,
        order: (C.order && C.order.name) || (CKIND[C.kind] || {}).order || null, cult: C.cultName || (C.cult && C.cult.name) || null, threat: P.threat ? (C.creature || P.threat) : null, ended: !!C.ended, by: C.by }); }
      if (Z && Z.creep && WOUND[Z.kind === 'wildmagic' ? 'wildmagic' : Z.kind]) { const P = WOUND[Z.kind]; const cl = out[0] ? out[0].lost : [];
        const lost = Object.values(W.places).filter(p => p.swallowed && !cl.includes(p.name)).map(p => p.name);
        if (lost.length || !out.length) out.push({ key: Z.kind, P, name: Z.zone, zone: Z.zone, lost, at: null, y: null, order: Z.order && Z.order.name, cult: null, threat: P.threat, ended: false, zoneDesc: Z.desc }); }
      return out; }
    const woundPts = wd => wd.lost.map(n => W.places[n]).concat(wd.at && W.places[wd.at] ? [W.places[wd.at]] : []).filter(p => p && isFinite(p.x));
    function woundDist(wd, q) { const pts = woundPts(wd); if (!q || !pts.length) return wd.lost.length || wd.at ? 999 : 0; return Math.min(...pts.map(p => du(p, q))); }
    function woundFor(q) { const ws = wounds(); if (!ws.length) return null; return ws.slice().sort((a, b) => woundDist(a, q) - woundDist(b, q))[0]; }
    const NEAR_W = 30;
    // how a person stands towards it, from what the history knows of them (deterministic, no dice)
    const STANCE_W = { grief: [3, .6], displaced: [2, .3], bitter: [1.4, 1], haunted: [1.6, .4], profit: [.8, 1.6], scavenger: [1.2, .4], climber: [.6, 1], landgrab: [.8, .6], judgment: [1, 1], worship: [.3, .2], doom: [1.4, .8], scholar: [.4, 1.2], defender: [2, .2], zealot: [.8, .6], carer: [1, .8], hunter: [1.2, .4], denier: [.2, 2], hardened: [1.6, .8], escapist: [.8, 1.2], planner: [1, 1] };
    function stanceOf(p, wd, near) { const v = (p && p.vals) || {}; const w = {}; for (const [k, [a, b]] of Object.entries(STANCE_W)) w[k] = near ? a : b; if (p && p.sword) { w.profit = w.landgrab = w.climber = w.carer = w.scholar = w.worship = 0; } if (wd.P.soft) { w.defender = w.hunter = w.scavenger = w.displaced = w.zealot = w.worship = 0; w.landgrab *= .5; w.profit *= .5; }
      if (!wd.threat) { w.defender = w.hunter = w.scavenger = 0; w.haunted *= .5; } if (!wd.lost.length && !wd.at) { w.grief *= .5; w.displaced = 0; w.scavenger = 0; } if (!wd.cult) w.worship = 0; if (!wd.order) w.zealot *= .4;
      if ((v.piety || 1) > 1.15) { w.judgment *= 3; w.zealot *= 2; w.worship *= 2; } if ((v.piety || 1) < .85) { w.judgment *= .3; w.scholar *= 2; }
      if ((v.mercy || 1) > 1.15) { w.carer *= 3; w.hunter *= .5; } if ((v.mercy || 1) < .85) { w.hunter *= 2; w.scavenger *= 2; w.profit *= 1.5; w.carer *= .3; }
      if ((v.kin || 1) > 1.3) { w.grief *= 1.6; w.planner *= 1.5; } if ((v.order || 1) > 1.25) { w.defender *= 1.6; w.bitter *= 1.4; } if ((p && p.coin || 0) > 400) { w.profit *= 2; w.landgrab *= 2; w.climber *= 1.5; }
      if (p && p.temper === 'hard') { w.hardened *= 2; w.hunter *= 1.5; } if (p && p.temper === 'warm') { w.carer *= 1.5; w.escapist *= 1.3; }
      if (p && (p.offices || []).includes('leader')) { w.defender *= 1.5; w.landgrab *= 1.5; w.escapist = 0; w.denier *= .3; }
      const tot = Object.values(w).reduce((s, x) => s + x, 0); let u = h01((p && p.id || 'x') + wd.key, 'stance') * tot; for (const [k, x] of Object.entries(w)) { if ((u -= x) <= 0) return k; } return 'hardened'; }
    const WSAY = {
      grief: ['My {kin} was in {lost} when {threat} came. Nobody ever went back for them.', 'I still set a place for my {kin}. {Lost} was {ago} ago, and I still do it.', '^We buried what we could find of my {kin}. With {name}, you do not always find much.'],
      displaced: ['Our house is still standing in {lost}. I can see the roof from the hill, and I cannot go home.', 'I was born in {lost}. Now I sleep on my cousin\'s floor and get looked at like a beggar.', 'We left {lost} with what we could carry. I think about the rest every day.'],
      bitter: ['{House} took our taxes for walls they never built. Then {threat} came, and where were they?', '^The lords knew {name} was coming and did nothing. Ask {house} what they spent the money on.', '^When {name} came, {house} saved their own and shut the gate on the rest of us.'],
      haunted: ['^I was there when {name} began. I do not sleep near open windows any more.', 'I saw {lost} go. Some nights I still hear it.', 'Ask me about anything else. Not {name}.'],
      profit: ['The price of {short} has tripled. Bless {threat}, I suppose.', 'Half my rivals were in {lost}. I am sorry for them. I am not sorry for my ledgers.', 'Everyone needs {short} now, and I have a cellar full of it. Hard times are good to some.'],
      scavenger: ['There are whole houses out in {lost} with the plate still on the table. Somebody ought to fetch it.', 'People who go into {lost} come back rich or not at all. I like those odds better than farming.', 'The dead do not need their coin. The living do.'],
      climber: ['^Five years ago I swept floors. Then {name} took the ones above me, and now I give the orders.', 'Every grave makes a gap, and somebody fills it. This time it was me.', '{Name} was a disaster. It was also the best thing that ever happened to me, and I will not pretend otherwise.'],
      landgrab: ['There are good fields near {lost} with no one on them. Someone will hold them when this ends.', '^When {name} is over, the land will go to whoever already stands on it. I mean to be standing.', '^Empty land does not stay empty. I am buying up the deeds while they are cheap.'],
      judgment: ['{Lost} earned what it got. Ask anyone what went on there.', 'The gods sent {name}. We stopped listening, and this is what it costs.', 'You call it a disaster. I call it a judgment, and it is not finished.'],
      worship: ['It is not an ending. {Cult} understand that, even if you do not.', 'You are afraid of {threat}. You should be grateful to them.', 'Everyone runs from {name}. One day you will all walk towards it.'],
      doom: ['^It moved a mile last year. Do the sums.', 'You think the walls will hold. So did {lost}.', '^Mark my words, in ten years there will be nothing left but {zone}.'],
      scholar: ['Nobody asks why {name} started at {source}. I do, and I do not like the answers.', 'There are records from before {name}. If I could read the ones they burned, I might know how to end it.', 'Everyone talks about {threat}. I want to know what woke them.'],
      defender: ['We lost four on the wall last month. We will lose four more this month.', 'I stand the night watch facing {zone}. You learn to tell a fox from {threat} by the sound.', 'Every season {threat} come a little closer, and every season we push them back. For now.'],
      zealot: ['{Order} burn so the rest of you can sleep. Remember that when they ask for bread.', '^Everyone wants {name} to end, and almost no one will pick up a torch. {Order} do.', 'If you are not helping {order}, you are helping {threat}.'],
      carer: ['^I have more mouths than bread, and more come in from the edge every week.', 'Half the children I look after came out of {lost}. Some still do not speak.', '^People forget that the ones who got away from {name} still need feeding.'],
      hunter: ['A good season. {Threat} have been busy, and the bounties are fat.', 'I get paid for every one of {threat} I put down. Business has never been better.', 'You want to know about {threat}? Go for the legs first. Trust me.'],
      denier: ['^Rumours. My cousin says {name} is half the size they claim.', '^It will never reach us here. It is a long way off.', '^People love a scare. {Name} will burn itself out, you will see.'],
      hardened: ['You stop counting after the first winter.', '{Name}? It is just how things are now.', 'It is bad. Everything is bad. Pass the bread.'],
      escapist: ['Drink up. {Threat} do not, and look how they turned out.', 'If the world is ending, I will not spend it sober.', 'We have a song about {name}. It is very rude. Want to hear it?'],
      planner: ['^Two more seasons, then I take my family across the water, away from {zone}.', 'I keep a cart packed by the door. When {threat} come over that hill, I will not wait to see what happens.', '^Everyone says it will not reach us. I am not betting my children on it.'],
    };
    const WSOFT = { profit: ['Since {name} took {takes}, people pay anything for {short}. I am happy to sell it to them.', 'My father lost everything when {name} came. I have made it back twice over, selling {short}.'], grief: ['My {kin} did not live through the years after {name}. They would have, before.'], haunted: ['I remember the day {name} came. Everyone does.'], carer: ['Since {name} took {takes}, I look after the ones who would once have been helped.'], doom: ['Things have got worse every year since {name}, and they will keep getting worse.'], bitter: ['The lords swore they would set things right after {name}. They have not lifted a finger.'], denier: ['{Name} changed less than people say. Life goes on.'], planner: ['I am saving to leave the island. Maybe {takes} is not gone everywhere.'] };
    const KIN = ['brother', 'sister', 'father', 'mother', 'son', 'daughter', 'wife', 'husband', 'uncle', 'friend'];
    function woundFill(t, wd, p, q) { const lostN = wd.lost.slice().sort((a, b) => (q ? du(W.places[a], q) - du(W.places[b], q) : 0))[0] || wd.at || wd.zone;
      const src = W.places[wd.at || lostN] || q; const holdT = src && live().slice().sort((a, b) => du(a, src) - du(b, src))[0]; const house = (holdT && W.factions[holdT.holder] && holdT.holder !== FN) ? holdT.holder : 'the lords';
      const map = { lost: lostN, threat: wd.threat || wd.name, name: wd.name, zone: wd.zone, source: wd.at || wd.zone, order: wd.order || 'the few who still fight it', cult: wd.cult || 'some fools', short: wd.P.short, takes: wd.P.takes,
        ago: wd.y ? `${Math.max(1, W.year - wd.y)} years` : 'years', house, kin: KIN[Math.floor(h01((p && p.id) || 'k', 'kin') * KIN.length)] };
      return t.replace(/\{([A-Za-z]+)\}/g, (m, k) => { const v = map[k.toLowerCase()]; if (v == null) return m; return k[0] === k[0].toUpperCase() ? cap1(String(v)) : String(v); }); }
    function woundSay(p, q, salt) { const wd = woundFor(q); if (!wd) return null; const near = woundDist(wd, q) < NEAR_W; const st = stanceOf(p, wd, near);
      const soft = !!wd.P.soft; const L = WSAY[st].concat(soft ? WSOFT[st] || [] : []).filter(t => !(soft && t[0] === '^') && (wd.threat || !/\{threat\}/i.test(t)) && ((!soft && (wd.lost.length || wd.at)) || !/\{lost\}/i.test(t)) && (wd.cult || !/\{cult\}/i.test(t)) && (wd.at || !/\{source\}/i.test(t))); if (!L.length) return null;
      return { stance: st, text: woundFill(vpick('ws' + ((p && p.id) || '') + (salt || ''), L).replace(/^\^/, ''), wd, p, q), wd }; }
    // a town near the wound, when you walk in
    function woundArrive(pn) { const t = W.places[pn]; const wd = t && woundFor(t); if (!wd || wd.P.soft || woundDist(wd, t) >= NEAR_W || wd.ended) return; const seen = G.woundSeen || (G.woundSeen = {}); if (G.T - (seen[pn] ?? -999) < 120) return; seen[pn] = G.T;
      feed(vpick('wa' + pn + G.T, [`${cap1(pn)} is close to ${wd.zone}. ${wd.P.sign} People here watch the road and do not stay out after dark.`, `${wd.P.sign} In ${pn} the talk is all of ${wd.name}: who has left, who is leaving, who did not come back.`, `${cap1(pn)} has the look of a town at the edge of ${wd.zone}: shuttered houses, a new ditch, and few children in the street. ${wd.P.sign}`]), 'company'); }
    // work the wound makes: hold the edge, hunt what wanders, lead people out, go into a lost town, guard the order, break the cult, run what is short
    function woundJobs(H, add, payFor, hf, here) { if (LEGACY) return; const ws = wounds().filter(w => !w.ended); if (!ws.length) return; let n = 0; const cap = 4;
      for (const wd of ws) { if (wd.P.soft) continue; const pts = woundPts(wd); const edge = live().filter(t => pts.length && woundDist(wd, t) < NEAR_W && W.factions[t.holder] && t.holder !== FN).sort((a, b) => woundDist(wd, a) - woundDist(wd, b));
        const reachable = edge.filter(t => estDays(H, t) <= reach()); const hereNear = pts.length && woundDist(wd, H) < NEAR_W; const P = wd.P; const foe = P.foe || wd.threat;
        if (wd.threat && !P.nohunt) for (const t of reachable.slice(0, 2)) { if (n >= cap) break; const f = W.factions[t.holder]; const E = 8 + r() * 9; n++;
          add({ kind: 'trouble', wound: wd.key, enemy: P.men ? 'men' : 'beast', foe, E, place: t.name, employer: f.name, pay: payFor(E, estDays(H, t), 1.15), title: `Hold ${t.name} against ${wd.threat}`,
            desc: !P.many ? `${cap1(wd.threat)} has been seen from the walls of ${t.name}, and people there are packing what they can carry. ${cap1(f.name)} will pay you to stand with the town if it comes.` : vpick('wh' + t.name + G.T, [`${cap1(wd.zone)} is close to ${t.name} now. Every few nights ${wd.threat} come at the fences, and each time a few more people do not get up in the morning. ${cap1(f.name)} will pay you to break the next attack before the town breaks.`, `${cap1(t.name)} is one of the last towns before ${wd.zone}. The people there have already buried more neighbours than they can count, and they have nowhere else to go. ${cap1(f.name)} want swords on the walls when ${wd.threat} come again.`]) }); }
        if (wd.threat && P.many && reachable.length && n < cap && r() < .7) { const t = pick(reachable.slice(0, 4)); const f = W.factions[t.holder]; const E = 6 + r() * 10; n++;
          add({ kind: 'trouble', wound: wd.key, enemy: P.men ? 'men' : 'beast', foe, E, place: t.name, employer: f.name, pay: payFor(E, estDays(H, t), 1.05), title: `Hunt down ${foe} on the roads near ${t.name}`,
            desc: `${cap1(foe)} has come out of ${wd.zone} onto the roads near ${t.name}. Carters have stopped coming, and a farm was found empty last week. ${cap1(f.name)} will pay to have it hunted down before it reaches the town.` }); }
        if (hereNear && hf && hf.name !== FN && n < cap) { const safe = live().filter(d => d.name !== here && woundDist(wd, d) > NEAR_W * 1.6 && estDays(H, d) >= 2 && estDays(H, d) <= 8).sort((a, b) => estDays(H, a) - estDays(H, b))[0];
          if (safe) { const rp16 = RV >= 16 && !LEGACY && ROADMASK ? findPath(H, safe, true) : null; const days = rp16 ? daysFor(rp16.miles, true) : estDays(H, safe); const E = 4 + r() * 7; n++; add({ kind: 'escort', wound: wd.key, enemy: wd.threat ? 'beast' : 'men', foe: wd.threat ? foe : 'robbers', E, place: safe.name, employer: hf.name, pay: Math.round(220 + days * 160 + E * 15), ambush: .05,
            title: `Lead people from ${here} to safety in ${safe.name}`, desc: vpick('we' + here + G.T, [`Families in ${here} have decided they cannot wait for ${wd.name} to reach them. They are walking to ${safe.name}, about ${days} days away, with their children and everything they own on carts. ${cap1(hf.name)} will pay you to see them there alive.`, `A column of people is leaving ${here} for ${safe.name}: old people, children, carts piled with furniture. They are slow and they are frightened, and ${wd.threat ? wd.threat + ' have been seen on the roads' : 'robbers prey on people like them'}. Get them there and ${hf.name} will pay you.`]) }); } }
        const lostNear = wd.lost.map(nm => W.places[nm]).filter(p => p && isFinite(p.x) && estDays(H, p) <= reach()).sort((a, b) => du(a, H) - du(b, H))[0];
        if (lostNear && n < cap) { let st = G.sites.find(s => s.lostTown === lostNear.name); if (!st) { st = { id: 's' + G.nid++, work: null, lostTown: lostNear.name, town: lostNear.name, x: lostNear.x, y: lostNear.y, name: `the ruins of ${lostNear.name}`, what: lostWhy(lostNear), who: wd.threat ? `${cap1(wd.threat)} walk its streets` : 'Nobody has been back in years', beasty: !!wd.threat, E: Math.round(14 + r() * 12) }; G.sites.push(st); }
          if (!st.cleared) { n++; const j = siteJob(st, H); j.wound = wd.key; j.desc = `${lostWhy(lostNear)} People left in a hurry, and most of what they owned is still there. Going in means going past ${wd.threat || 'whatever is left'}. Whatever you carry out is yours.`; add(j); } }
        if (wd.order && wd.threat && P.many && reachable.length && n < cap && r() < .5) { const t = reachable[0]; const f = W.factions[t.holder]; const E = 7 + r() * 9; n++; const act = P.act || 'push back ' + wd.zone;
          add({ kind: 'trouble', wound: wd.key, enemy: P.men ? 'men' : 'beast', foe, E, place: t.name, employer: f.name, pay: payFor(E, estDays(H, t), 1.1), title: `Guard ${wd.order} at the edge near ${t.name}`,
            desc: `${cap1(wd.order)} are going out past ${t.name} to ${act}. They are brave and badly outnumbered, and when they start ${wd.threat} always come. ${cap1(f.name)} will pay you to stand with them.` }); }
        if (wd.cult && n < cap && r() < .45) { const t = pick(live().filter(p => estDays(H, p) <= reach() && W.factions[p.holder] && p.holder !== FN).slice(0, 6)); if (t) { const f = W.factions[t.holder]; const E = 5 + r() * 8; n++;
          add({ kind: 'trouble', wound: wd.key, enemy: 'men', foe: `the ${wd.cult.replace(/^the /, '')} faithful`, E, place: t.name, employer: f.name, pay: payFor(E, estDays(H, t), 1), title: `Break up a cell of ${wd.cult} in ${t.name}`,
            desc: `${cap1(wd.cult)} meet in a cellar in ${t.name}. They welcome ${wd.name}, and lately people who spoke against them have gone missing. ${cap1(f.name)} want the cell broken before it grows.` }); } }
        if (!hereNear && reachable.length && n < cap && r() < .6) { const t = reachable[0]; const rp16 = RV >= 16 && !LEGACY && ROADMASK ? findPath(H, t, true) : null; const days = rp16 ? daysFor(rp16.miles, true) : estDays(H, t); const E = 4 + r() * 7; n++;
          add({ kind: 'escort', wound: wd.key, enemy: wd.threat ? 'beast' : 'men', foe: wd.threat ? foe : 'robbers', E, place: t.name, employer: W.factions[t.holder].name, pay: Math.round(260 + days * 170 + E * 15), ambush: .05,
            title: `Bring ${P.short} to ${t.name}`, desc: `${cap1(t.name)} is short of ${P.short}, and the price there has tripled. A trader in ${here} has a load ready, if someone will guard it on the road towards ${wd.zone}. You are paid when it arrives.` }); } } }
    // on the road near the wound
    function woundWild() { if (LEGACY) return null; const wd = woundFor(G.pos); if (!wd || wd.ended || !wd.threat || woundDist(wd, G.pos) > NEAR_W * 1.2 || r() > .45) return null; const foe = wd.P.foe || wd.threat;
      return { title: `${cap1(foe)} on the road`, text: `${wd.P.sign} Ahead, ${foe} is moving across the road towards the farms.`, opts: [
        opt('fight', 'Attack it before it reaches the farms', 'Fieldcraft check: a hard fight', { skill: 'fieldcraft', diff: 2.5, win: { coin: 40, morale: 4 }, lose: { wound: 1 }, okT: `You catch it in the open and cut it down. The farmers come out to thank you, and press a few coins on you.`, badT: `It turns on you before you are ready. You drive it off, but one of your men is hurt.` }),
        opt('round', 'Go round it (half a day)', 'Safe and slow', { t: 'You give it a wide berth and come back to the road further on.', eff: { days: 1 } })] }; }
    // a person in town, for tavern talk
    function townsfolk(pn, salt) { const ps = A.alive().filter(q => q.place === pn && q.faction !== FN); if (!ps.length) return null; return ps[Math.floor(h01(pn + salt, 'tf') * ps.length)]; }
    // ---- magic
    const magicOn = () => !MAGIC_GONE;
    const mages = () => fighters().filter(m => m.trait === 'mage');
    const CHARMS = { ward: { what: 'softens the blows your men take (15% less harm in battle)' }, sight: { what: 'shows the true strength of every job you are offered' }, fire: { what: 'gives one extra spell of fire in every battle, even without a mage' }, mend: { what: 'makes wounds heal faster' }, luck: { what: 'makes ambushes on the road half as likely' },
      ...(RV >= 11 && opts.world ? { eye: { what: 'sharpens your scouting (better scouting checks)' }, tongue: { what: 'smooths your speech (better speech checks)' }, shadow: { what: 'hides your tricks (better cunning checks)' }, crown: { what: 'makes men obey (better command checks)' },
        root: { what: 'ties you to the land (better fieldcraft checks)' }, lamp: { what: 'opens old writing to you (better lore checks)' }, stone: { what: 'steadies the heart (better nerve checks)' }, swift: { what: 'makes the company march faster' }, bane: { what: 'bites deep into beasts (more harm against beasts)' } } : {}) };
    const CHARM_NAMES = { ward: ['a ward-stone on a cord', 'an iron ring cut with signs', 'a shield-charm of bone'], sight: ['a seeing-glass of smoky crystal', 'a bowl that shows far places', 'a blind man\'s eye-stone'], fire: ['a firestone that never cools', 'a cinder in a glass phial', 'a wand of burnt oak'], mend: ['a healer\'s knotted cord', 'a jar of salve that never empties', 'a silver needle'], luck: ['a lucky coin with no face', 'a hare\'s foot bound in wire', 'a dice-bone that always rolls high'],
      eye: ['a hawk\'s eye set in amber', 'a pathfinder\'s knotted cord', 'a far-seeing stone'], tongue: ['a honey-tongue amulet', 'a silver bell that calms', 'a speaker\'s ring'], shadow: ['a cloak-pin of black iron', 'a thief\'s thumb-bone', 'a glass that shows no reflection'], crown: ['a captain\'s seal of red stone', 'a ring of an old war-lord', 'a banner-pin of gold'],
      root: ['a hunter\'s tooth necklace', 'a root-charm wrapped in hair', 'a bundle of marsh herbs that never dries'], lamp: ['a reading-stone of clear quartz', 'a lamp that burns without oil', 'a scholar\'s copper stylus'], stone: ['a heart-stone worn smooth', 'a soldier\'s iron token', 'a bead of old blood-amber'], swift: ['a pair of wind-feathers', 'a road-saint\'s medal', 'a horseshoe of white metal'], bane: ['a wolf-bane knot', 'a beast-killer\'s spear-tip', 'a ring of cold iron'] };
    const charm = k => magicOn() && (G.charms || []).some(c => c.eff === k);
    const hasMagic = () => magicOn() && (mages().length > 0 || charm('fire') || charm('ward'));
    function giveCharm(where, prefer) { if (!magicOn()) return null; G.charms = G.charms || []; const have = new Set(G.charms.map(c => c.eff)); const left = Object.keys(CHARMS).filter(k => !have.has(k)); if (!left.length) return null;
      const k = prefer && left.includes(prefer) ? prefer : pick(left); const c = { id: 'ch' + G.nid++, eff: k, name: pick(CHARM_NAMES[k]), from: where }; G.charms.push(c); return c; }
    function magesHall() { if (LEGACY || !G.at || !magicOn()) return null; const gd = guilds().find(x => x.kind === 'magic' && x.halls.includes(G.at) && grep(x) > -3); return gd || null; }
    const ARCANE_TXT = ' Old wards and workings guard it: without a mage or a charm, it will be a harder and bloodier fight.';
    const arcM = c => (!LEGACY && c.arcane && magicOn() && !hasMagic()) ? 1.5 : 1;

    // ==== WORLDS AND THE COMPANY'S NAME
    // The world chosen at the start tilts what the island throws at you; what the company does builds a name
    // (raiders, outlaws, guild men, heroes, honest swords) that shapes the work offered and how people greet you.
    const THEME = opts.theme || 'standard';
    const LEGACY = !opts.world; // saves from before named worlds: the name is tracked but does not change the work offered (keeps old saves replaying the same)
    const THEME_KINDS = { syndicate: ['smuggle', 'warehouse', 'debt', 'heist'], outlaws: ['menace', 'bounty', 'escort', 'trouble'], overgrown: ['trouble', 'beast', 'garrison'], cataclysm: ['trouble', 'beast', 'garrison'] };
    const REP_AX = {
      raider: { name: 'raiders', long: 'raiders: hard men who burn farms and take what they are paid to take', from: 'raids and plunder', brings: 'more raids offered; farmers shut their doors' },
      outlaw: { name: 'outlaws', long: 'outlaws: the people the syndicates call when the toll-men must not see', from: 'smuggling, break-ins and syndicate work', brings: 'syndicates seek you out; the watch eyes you' },
      guild: { name: 'guild men', long: 'guild men: the swords the guilds trust with their business', from: 'work for the guilds', brings: 'guilds in nearby towns offer you work' },
      hero: { name: 'heroes', long: 'heroes: the ones who stand between ordinary people and whatever comes for them', from: 'beasts slain, bandits broken, people rescued and guarded', brings: 'villages ask you for help; people come out to greet you' },
      sword: { name: 'honest swords', long: 'honest swords: a company that keeps its word and finishes what it is paid for', from: 'garrisons, wars, feuds and rulings', brings: 'houses trust you with soldiers\' work' },
    };
    const JOB_AX = { raid: 'raider', smuggle: 'outlaw', warehouse: 'outlaw', debt: 'outlaw', heist: 'outlaw', working: 'guild', beast: 'hero', menace: 'hero', bounty: 'hero', rescue: 'hero', trouble: 'hero', escort: 'hero', garrison: 'sword', war: 'sword', feud: 'sword', enforce: 'sword', rivalco: 'sword', relic: 'sword' };
    const REP = () => G.rep || (G.rep = { raider: 0, outlaw: 0, guild: 0, hero: 0, sword: 0 });
    const jobAx = c => c.kind === 'working' ? 'guild' : JOB_AX[c.kind] || null;
    function repTitle() { const R = REP(), e = Object.entries(R).sort((a, b) => b[1] - a[1]); const cur = G.repT && R[G.repT] != null ? G.repT : null;
      // a name, once earned, sticks until it fades or another clearly overtakes it
      if (cur && R[cur] >= 4 && !e.some(([k, v]) => k !== cur && v > R[cur] * 1.25)) return cur;
      return e[0][1] >= 6 && e[1][1] < e[0][1] * .8 ? e[0][0] : null; }
    function repAdd(ax, n, why) { if (!REP_AX[ax]) return; const before = repTitle(); const R = REP(); R[ax] = Math.min(60, R[ax] + n); const after = repTitle(); G.repT = after;
      const said = G.repSaid || (G.repSaid = {}); if (after && after !== before && !said[after]) { said[after] = 1; feed(`People across the island have started to call ${cname} ${REP_AX[after].name}${why ? `, after ${why}` : ''}.`, 'company'); } }
    function repJob(c, ok) { if (!ok || c.self) return; const ax = jobAx(c); if (!ax) return; const what = `"${c.title}"`;
      repAdd(ax, ax === 'raider' ? 3 : 2.5, what); if (c.guild && ax !== 'guild') repAdd('guild', 1.2, what); if (c.own && ax !== 'hero') repAdd('hero', 1, what); }
    function repSeason() { const R = REP(); for (const k of Object.keys(R)) R[k] = +(R[k] * .93).toFixed(2); G.repT = repTitle(); }
    function repGreet(c) { const t = repTitle(); if (!t || c.guild) return null; const k = 'rg' + c.id;
      const L = { hero: ['I have heard of you. They say you stand between the farms and whatever comes at them.', 'People say you help those who cannot pay much. I hope that is true.'],
        raider: ['I know what you are. Burned farms follow your company around. Still, I need hard people.', 'They say you would raid your own mother\'s farm for the right price. This needs that kind of nerve.'],
        outlaw: ['You are the ones who run crates for the syndicates. Keep that quiet while you work for me.', 'I hear the toll-men know your faces. Try not to bring them to my door.'],
        guild: ['The guilds speak well of you, and that counts for something with me.', 'You are the guilds\' swords, aren\'t you? Fine, as long as you are mine this month.'],
        sword: ['They say you keep your word and finish what you are paid for. That is all I want.', 'People say you are straight dealers. I hope it is true.'] }[t];
      const off = jobAx(c) && jobAx(c) !== t ? ' This is not the work you are known for, I know.' : '';
      return vpick(k, L) + off; }
    function repArrive(pn) { const t = repTitle(); if (!t || !pn) return; const seen = G.repSeen || (G.repSeen = {}); if (G.T - (seen[pn] ?? -999) < 120) return; seen[pn] = G.T;
      const line = { hero: `People in ${pn} come out to see the company pass. Children run after the banner.`, raider: `Doors shut as the company comes into ${pn}. People here have heard about the raids.`,
        outlaw: `The watch at ${pn} looks the company over twice and keeps a hand near their weapons.`, guild: `Guild men nod to you in the streets of ${pn}.`, sword: `Traders in ${pn} greet the company by name.` }[t];
      feed(RV >= 3 ? useLeast('arr-' + t, ARRIVE[t](pn)) : line, 'company'); if (t === 'hero' && !LEGACY) G.morale = clamp(G.morale + 2, 0, 100); }
    function repView() { const R = REP(), t = repTitle(); return { title: t, label: t ? REP_AX[t].long : null, axes: Object.keys(REP_AX).map(k => ({ k, name: REP_AX[k].name, v: Math.round(R[k]), from: REP_AX[k].from, brings: REP_AX[k].brings })) }; }
    // the theme's own work: towns at the edge of a spreading land must be held
    function edgeTowns() { const lost = Object.values(W.places).filter(p => p.swallowed && isFinite(p.x)); if (!lost.length) return [];
      const L = live(), set = new Set(); for (const q of lost) L.slice().sort((a, b) => du(a, q) - du(b, q)).slice(0, 2).forEach(p => set.add(p)); return L.filter(p => set.has(p)); }
    function lostWhy(p) { const C = W.cata; if (C && (C.lost || []).includes(p.name)) return `${p.name} was lost to ${C.zone || C.name}.${C.creature ? ` ${cap1(C.creature)} walk where its streets were.` : ''}`;
      if (p.razed) return `${p.name} was burned to the ground by ${p.razed.by} in ${p.razed.y}.`; return W.zone ? `${p.name} was swallowed by ${W.zone.zone}, ${W.zone.desc}.` : `${p.name} is gone.`; }
    // set up the chosen world once, at the start
    function applyTheme() { if (G.themeSet) return; G.themeSet = THEME;
      if (THEME === 'outlaws') { const kinds = ['bandit', 'bandit', 'smuggler', 'slaver', 'cult', 'poisoner', 'bandit', 'smuggler']; const towns = live();
        const pool = A.alive().filter(p => !p.died && !p.villainTier && !p.legend && !(p.offices || []).includes('leader') && W.factions[p.faction] && !W.factions[p.faction].gone && p.place && W.places[p.place] && towns.includes(W.places[p.place]) && A.age(p) >= 22 && A.age(p) <= 55);
        const used = new Set(); for (let i = 0; i < kinds.length && pool.length; i++) { const p = pool.splice(Math.floor(r() * pool.length), 1)[0]; used.add(p.place);
          const src = W.facts.length - 1 - Math.floor(r() * Math.min(200, W.facts.length)); const kind = kinds[i];
          W.menaces.push({ id: p.id, kind, tier: i < 2 ? 2 : 1, y: W.year - Math.floor(r() * 6), src, origin: 'theme', wins: 2 + Math.floor(r() * 5), fac: p.faction, lord: null, home: p.place });
          p.villainTier = i < 2 ? 2 : 1; p.menace = kind; p.retainers = Math.max(p.retainers || 0, kind === 'bandit' ? 8 : 4); if (kind === 'bandit') p.outlaw = true; } }
      if (THEME === 'syndicate') for (const gd of guilds().filter(x => x.kind === 'crime')) { const hq = W.places[gd.halls[0]]; if (!hq) continue;
        for (const t of live().filter(p => !gd.halls.includes(p.name)).sort((a, b) => du(a, hq) - du(b, hq)).slice(0, 2)) gd.halls.push(t.name); } }

    // ---- battle: rounds whose choices depend on where and what the fight is
    const CTX_OF = c => c.kind === 'war' ? 'battle' : c.kind === 'warehouse' || c.kind === 'rescue' ? 'relic' : (c.kind === 'enforce' && c.town) || c.kind === 'take' ? 'siege' : c.kind === 'debt' ? 'field' : c.kind === 'working' && c.enemy === 'beast' ? 'beast' : c.kind === 'beast' || (c.enemy === 'beast' && c.kind !== 'delve') ? 'beast' : c.kind === 'garrison' ? 'walls' : c.kind === 'raid' ? 'raid' : c.kind === 'delve' ? 'delve' : c.kind === 'relic' ? 'relic' : 'field';
    function startBattle(c, foe, ctx) {
      if (!foe && RV >= 13 && !LEGACY && c.foe) foe = c.foe;
      ctx = ctx || CTX_OF(c);
      if (ctx === 'field' && c.kind === 'revenge' && G.at && (W.places[G.at].walls || 0) > 0 && pf$().places.includes(G.at)) ctx = 'walls';
      let E = c.E; if (c.prep && !G.enc && !c.encFinal && !c.encMid) E = Math.max(1, E * (1 - .08 * Math.min(3, c.prep.edge) + .1 * c.prep.alert)); if (RV >= 18 && !LEGACY) E *= (perk('steady') && c.enemy !== 'beast' ? .95 : 1) * (perk('armed') ? .95 : 1) * (perk('hunters') && c.enemy === 'beast' ? .9 : 1) * (perk('delvers') && c.kind === 'delve' ? .9 : 1) * (perk('veterans') && c.E >= power() ? .95 : 1); const rounds = clamp(3 + (E >= 18) + (E >= 35) + (E >= 70), 3, 6);
      let arcanePen = false; if (!LEGACY && c.arcane && magicOn() && !hasMagic()) { E *= 1.5; arcanePen = true; }
      G.bn = (G.bn || 0) + 1; G.battle = { n: G.bn, c, ctx, E, EH: E * 2.5, EH0: E * 2.5, foe, beast: c.enemy === 'beast', rounds, round: 0, ally: c.ally || 0, P0: power() + (c.ally || 0), log: [], mods: { out: 1, inn: 1 }, dead: [], loot: 1, griev: 0, hurt: 0, walls: G.at ? (W.places[G.at].walls || 0) : 0 };
      const B0 = G.battle; if (!LEGACY && (G.blessT || 0) > G.T) B0.blessed = true; B0.spells = !LEGACY && magicOn() ? mages().length + (charm('fire') ? 1 : 0) : 0; if (arcanePen) B0.log.push('Old wards wake as you come near. Without a mage or a charm, every step costs more.');
      if (c === G.job && c.jobBeats && !c.encMid && !c.twisted && (!G.enc || G.enc.i >= G.enc.stages.length - 1) && G.T > 30 && G.T - (G.lastTwist || -999) > 45 && h01(c.id, 'twist') < 1 / 6) {
        c.twisted = true; G.lastTwist = G.T; const opts2 = ['more']; if (B0.beast) opts2.push('bigger'); else opts2.push('champion'); if (B0.ally > 0) opts2.push('turncoat');
        const tw = opts2[Math.floor(h01(c.id, 'tw2') * opts2.length)];
        if (tw === 'more') { B0.E *= 1.45; B0.twist = `There are more of them than anyone said. Another band comes up behind the first.`; }
        if (tw === 'bigger') { B0.E *= 1.5; B0.twist = `It is bigger than the stories made it, and it is not alone.`; }
        if (tw === 'champion') { B0.E *= 1.3; B0.twist = `They have a champion with them, a big fighter in good mail who walks out ahead of their line.`; }
        if (tw === 'turncoat') { B0.ally = 0; B0.twist = `The levies who were meant to fight beside you turn and walk off the field. You are on your own.`; }
        B0.EH = B0.E * 2.5; B0.EH0 = B0.EH; B0.P0 = power() + B0.ally; B0.rounds = clamp(3 + (B0.E >= 18) + (B0.E >= 35) + (B0.E >= 70), 3, 6); }
      standoff(G.battle); if (!LEGACY) fieldInit(G.battle); G.state = 'prebattle'; G.battle.opts = OPEN[ctx](G.battle).filter(o => !(c.road && o.k === 'trap')).map(o => ({ k: o.k, t: o.t, d: o.d }));
    }
    function foeName(c) { if (c.foe) return c.foe; if (c.kind === 'beast') { const b = W.beasts.find(b => b.id === c.beast); return b ? (b.name || b.kind) : 'the beast'; }
      if (c.kind === 'menace' || c.kind === 'bounty') { const p = P(c.menace || c.target); return p ? fullN(p) + "'s band" : 'the band'; }
      if (c.kind === 'delve') { const st = G.sites.find(x => x.id === c.site); return st && st.beasty ? 'the beasts that den there' : 'those holding it'; }
      if (c.kind === 'war') return `the host of ${c.target}`;
      if (c.kind === 'feud') return `the ${c.rivalHouse} family's hired swords`; if (c.kind === 'rescue') return `the gaolers of ${c.target}`; if (c.kind === 'enforce') return c.town ? `the garrison of ${c.place}` : `the guards of ${c.target}`; if (c.kind === 'rivalco') return c.guildRival;
      if (c.kind === 'working') return c.enemy === 'beast' ? 'whatever the working draws out' : 'the zealots who want the circle broken';
      if (c.kind === 'warehouse') return `${c.rival}'s guards`; if (c.kind === 'debt') return `the guards of ${c.debtor}`; if (c.kind === 'camp') return c.target ? `men of ${c.target}` : 'what comes in the night';
      if (c.kind === 'raid' || c.kind === 'relic') return `the guards of ${c.place}`; if (c.kind === 'take') return `the garrison of ${c.place}`; if (c.kind === 'garrison') return `raiders of ${c.foeFac}`; return c.title.replace(/^Drive off /, ''); }
    const set = (B, out, inn) => { B.mods = { out, inn }; };
    const gamble = p => r() < p;
    // openings: the first choice, by context
    const OPEN = {
      field: B => [
        { k: 'charge', t: 'Charge', d: 'Deal much more harm, but take more too.', go: () => set(B, 1.35, 1.2) },
        { k: 'hold', t: 'Hold a line', d: 'Take much less harm, deal a little less. Slower to win.', go: () => set(B, .85, .7) },
        { k: 'parley', t: 'Parley', d: 'They may give in without a fight. If not, they strike first and hard.', go: () => parley(B) },
        { k: 'walk', t: 'Walk away', d: 'No fight and no pay; your name suffers a little.', go: () => { B.end = 'withdrew'; B.log.push('You pull the company out before it comes to blows.'); } }],
      beast: B => [
        { k: 'nets', t: 'Spears and nets on open ground', d: 'Steady: it comes onto your spears. You take less harm.', go: () => set(B, .95, .65) },
        { k: 'trap', t: 'Bait a trap', d: 'If it works, the beast starts badly hurt; if not, it comes at you from behind.', go: () => { if (gamble(.55 + .05 * G.gear.scouts)) { B.EH -= B.EH0 * .3; B.log.push('It took the bait. The pit-stakes went deep.'); set(B, 1, .8); } else { B.log.push('It smelled the trap and came round behind you.'); set(B, .9, 1.4); } } },
        { k: 'fire', t: 'Drive it with fire and noise', d: 'Panic it into the open: more harm dealt, a little more taken.', go: () => set(B, 1.25, 1.1) },
        { k: 'walk', t: 'Walk away', d: 'Leave it be. No pay.', go: () => { B.end = 'withdrew'; B.log.push('You leave it be.'); } }],
      walls: B => [
        { k: 'man', t: B.walls ? 'Man the walls' : 'Hold the barricades', d: B.walls ? `Fight from behind ${wallW(B.walls)}: you take far less harm.` : 'No real walls here; carts and fences give a little cover.', go: () => set(B, .9, B.walls ? .5 - .07 * B.walls : .8) },
        { k: 'sally', t: 'Sally out to meet them', d: 'Hit them before the ladders go up: more harm dealt, but you fight in the open.', go: () => set(B, 1.35, 1.15) },
        { k: 'parley', t: 'Parley from the gate', d: 'Remind them what a siege costs. They may turn back; if not, they attack hard.', go: () => parley(B) },
        { k: 'walk', t: 'Slip out by the postern', d: 'Abandon the town: no pay, and your name suffers badly.', go: () => { B.end = 'withdrew'; B.shame = 4; B.log.push('You slip out by the postern and leave the town to it.'); } }],
      raid: B => [
        { k: 'dawn', t: 'Strike at dawn', d: 'Catch them asleep: more harm dealt, much less taken.', go: () => { set(B, 1.2, .5); B.log.push('You come over the fields in the grey light.'); } },
        { k: 'burn', t: 'Burn the outlying farms first', d: 'Weakens the guards and adds plunder, but the town will hate you more.', go: () => { B.EH -= B.EH0 * .12; B.loot *= 1.3; B.griev += 1.5; set(B, 1, 1); B.log.push('Smoke goes up from the farmsteads.'); } },
        { k: 'store', t: 'Go straight for the granary and the hall', d: 'Much more plunder, but the guards are thickest there.', go: () => { B.loot *= 1.6; set(B, 1.15, 1.35); } },
        { k: 'walk', t: 'Turn back', d: 'Not today. No pay.', go: () => { B.end = 'withdrew'; B.log.push('You turn the company round on the road.'); } }],
      delve: B => [
        { k: 'quiet', t: 'Go in quietly', d: `Torches low. Unheard, you strike first and hard; heard, they are waiting.${G.gear.scouts ? ' Your scouts lead.' : ''}`, go: () => { if (gamble(.45 + .15 * G.gear.scouts + (has('scout') ? .1 : 0))) { B.log.push('You are among them before they know it.'); set(B, 1.3, .4); } else { B.log.push('A loose stone. They are waiting.'); set(B, .9, 1.25); } } },
        { k: 'smoke', t: 'Smoke them out', d: 'Weakens what is inside, but some of the loot burns.', go: () => { B.EH -= B.EH0 * .18; B.loot *= .75; set(B, 1, .8); B.log.push('Choking smoke rolls down the passage.'); } },
        { k: 'storm', t: 'Storm the entrance', d: 'Straight in: more harm dealt, more taken.', go: () => set(B, 1.35, 1.25) },
        { k: 'walk', t: 'Leave it', d: 'Come back another day. Nothing gained.', go: () => { B.end = 'withdrew'; B.log.push('You leave the dark to itself.'); } }],
      relic: B => [
        { k: 'night', t: 'Slip in by night', d: 'A few of you go over the wall. If unseen, you take it with no fight.', go: () => { if (gamble(.3 + .15 * G.gear.scouts + (has('scout') ? .1 : 0))) { B.end = 'yield'; B.log.push('You are over the wall and out again with it before the dogs wake.'); } else { B.log.push('A dog barks; then a bell. The whole hall is up.'); set(B, .9, 1.3); } } },
        { k: 'storm', t: 'Storm the hall', d: 'Break the doors: a straight, hard fight.', go: () => set(B, 1.3, 1.2) },
        { k: 'bribe', t: `Bribe a servant (${money(Math.round(B.c.pay * .08))})`, d: 'He may leave a door open and end it with no fight, or take the coin and raise the alarm.', go: () => { const c = Math.round(B.c.pay * .08); if (pf$().coin >= c) { pf$().coin -= c; if (gamble(.45)) { B.end = 'yield'; B.log.push('A side door left open, as promised.'); } else { B.log.push('The servant took the coin and raised the alarm.'); set(B, .9, 1.25); } } else { B.log.push('You have not the coin. You go in the hard way.'); set(B, 1.2, 1.2); } } },
        { k: 'walk', t: 'Walk away', d: 'Not worth the blood. No pay.', go: () => { B.end = 'withdrew'; B.log.push('You leave it where it is.'); } }],
      battle: B => [
        { k: 'van', t: 'Take the van', d: 'Lead the first charge: more renown, and the worst of the fighting.', go: () => { set(B, 1.4, 1.35); B.glory = 1.5; } },
        { k: 'flankpos', t: 'Hold the flank', d: 'Guard the side of the line: you take much less harm.', go: () => set(B, .95, .7) },
        { k: 'reserve0', t: 'Wait in reserve', d: 'Let the levies take the first blow; you can lead the reserve in later.', go: () => { set(B, .6, .4); B.reserved = true; } },
        { k: 'walk', t: 'March off before it starts', d: 'Break your word before the battle: no pay, and your name suffers badly.', go: () => { B.end = 'withdrew'; B.shame = 6; B.log.push('You march your company off the field before the lines close.'); } }],
      siege: B => [
        { k: 'ladders', t: 'Storm the walls with ladders', d: `Straight at ${B.walls ? wallW(B.walls) : 'the walls'}. Quick if it works, but costly.`, go: () => set(B, 1.3, 1.2 + .1 * B.walls) },
        { k: 'gatecrash', t: 'Rush the gate at dawn', d: 'If the gate is still open for the morning carts, you are in. If not, a bad start.', go: () => { if (gamble(.35 + .1 * G.gear.scouts - .08 * B.walls)) { B.EH -= B.EH0 * .3; B.log.push('The gate is still open for the morning carts. You are in before it shuts.'); set(B, 1.2, .8); } else { B.log.push('The gate slams in your faces.'); set(B, .8, 1.2); } } },
        { k: 'parley', t: 'Read them the ruling', d: 'An arbiter ruled against them; they may give in rather than bleed. If not, they strike first.', go: () => parley(B) },
        { k: 'walk', t: 'Withdraw', d: 'Not today. No pay.', go: () => { B.end = 'withdrew'; B.log.push('You pull back from the walls.'); } }],
      ambush: B => [
        ...(has('scout') ? [{ k: 'turn', t: 'Turn the ambush', d: 'Your scouts saw them first. Hit them first: much more harm dealt, less taken.', go: () => { set(B, 1.5, .6); B.log.push('You come at them from the flank they were watching.'); } }] : []),
        { k: 'form', t: B.c.kind === 'escort' ? 'Circle the carts' : 'Form up where you stand', d: 'Shields out, backs together: you take less harm.', go: () => set(B, .85, .65) },
        { k: 'charge', t: 'Charge into them', d: 'Hit them before they are ready: more harm both ways.', go: () => set(B, 1.4, 1.3) },
        { k: 'walk', t: B.c.kind === 'escort' ? 'Drop the cargo and run' : 'Run for it', d: B.c.kind === 'escort' ? 'Save yourselves; lose the carts and the pay.' : 'Get clear and leave some kit behind. No pay.', go: () => { B.end = 'withdrew'; B.log.push('You get clear and leave them what you dropped.'); } }],
    };
    function parley(B) {
      const q = (power() + (B.ally || 0)) / B.E; const odds = clamp((q >= 1 ? .08 + (q - 1) * .16 : .08 * q * q) + Math.min(G.renown, 300) / 3000 + (B.ctx === 'walls' ? .05 : 0), .02, .5);
      if (!B.beast && r() < odds) { B.end = 'yield'; B.talked = true; B.log.push(B.ctx === 'walls' ? 'They look at the walls, then at your banner, and turn for home.' : 'They hear your terms and lay down their weapons.'); }
      else { B.log.push('They answer your herald with arrows, and come on while you are still forming up.'); set(B, .6, 1.7); }
    }
    // choices between rounds, by context; each shown only when it fits the moment
    const MID = [
      { ctx: 'siege', k: 'mine', t: 'Undermine a stretch of wall', d: 'Little harm now; after two tries, a stretch of wall may fall.', go: B => { set(B, .6, .5); B.mined = (B.mined || 0) + 1; if (B.mined >= 2 && gamble(.6)) { B.EH -= B.EH0 * .3; B.log.push('A length of wall slumps into the mine.'); } } },
      { ctx: 'siege', k: 'breach', t: 'Pour into the breach', d: 'Everything at the weak point: much more harm both ways.', go: B => set(B, 1.5, 1.35) },
      { ctx: 'siege', k: 'starve', t: 'Cut the roads and wait', d: 'Little fighting; hunger slowly weakens them.', go: B => { B.EH -= B.EH0 * .1; set(B, .5, .4); B.log.push('Nothing goes in or out. Inside, the bread runs short.'); } },
      { ctx: 'siege', k: 'townsfolk', t: 'Call on the townsfolk to open the gate', d: 'Promise them their homes are safe. If they open the gate, it is over.', go: B => { if (gamble(.25 + (1 - B.EH / B.EH0) * .4 + Math.min(G.renown, 200) / 1000)) { B.end = 'yield'; B.log.push('Someone lifts the bar from inside. The gate swings open.'); } else { B.log.push('No one dares.'); set(B, 1, 1); } } },
      { ctx: 'all', k: 'working', t: 'Call on your mage', d: 'A spell that hits them hard, or shields your line once they are weak. Once per fight.', when: B => LEGACY && has('mage') && !B.worked, go: B => { B.worked = true; if (B.EH > B.EH0 * .5) { B.EH -= B.EH0 * .25; B.log.push('The air cracks; your mage\'s working tears through their ranks.'); set(B, 1, .8); } else { set(B, 1.1, .35); B.log.push('Your mage raises a ward over the line; their blows turn aside.'); } } },
      { ctx: 'all', k: 'spfire', t: 'Fire from the mage', d: 'A sheet of fire on the thickest part of their line. The spell may wear your mage down.', when: B => (B.spells || 0) > 0 && !B.castR, go: B => cast(B, 'fire') },
      { ctx: 'all', k: 'spward', t: 'A ward over the line', d: 'For a short while, blows slide off your men. The spell may wear your mage down.', when: B => (B.spells || 0) > 0 && !B.castR, go: B => { cast(B, 'ward'); set(B, 1, .6); } },
      { ctx: 'all', k: 'spfear', t: 'Send dread into them', d: 'If they are badly hurt, they may break and run. The spell may wear your mage down.', when: B => (B.spells || 0) > 0 && !B.castR && !B.beast, go: B => { cast(B, 'fear'); set(B, 1.1, .85); } },
      { ctx: 'men', k: 'knives', t: 'Send the knives round', d: 'Your syndicate knives slip behind their line to kill. If caught, a man is hurt.', when: B => has('knife') && !B.knived, go: B => { B.knived = true; if (gamble(.6)) { B.EH -= B.EH0 * .18; B.log.push('Their rear ranks fall silent one by one.'); } else { B.log.push('The knives are spotted and driven off.'); hurt(B, 1); } set(B, 1, .9); } },
      { ctx: 'battle', k: 'gap', t: 'Plug the gap in the levies', d: 'Shore up the wavering levies so they fight harder.', go: B => { set(B, .9, .8); B.allyMul = Math.min(1.2, (B.allyMul ?? 1) + .15); B.log.push('Your company steadies the wavering levies.'); } },
      { ctx: 'battle', k: 'banner', t: 'Strike for their standard', d: 'If their banner falls, their host is badly shaken; if not, men get hurt.', go: B => { if (gamble(.35 + .05 * capLvl() + (B.EH0 - B.EH) / B.EH0 * .4)) { B.EH -= B.EH0 * .3; B.glory = (B.glory || 1) + .5; B.log.push('Their standard goes down. A groan runs through their host.'); set(B, 1.1, .9); } else { B.log.push('The standard guard throws you back.'); hurt(B, 2); set(B, .9, 1.2); } } },
      { ctx: 'battle', k: 'chargereserve', t: 'Lead the reserve in', d: 'Fresh men into the fight: much more harm dealt.', when: B => B.reserved, go: B => { B.reserved = false; set(B, 1.8, 1); B.log.push('Fresh, you come down on their tired line.'); } },
      { ctx: 'battle', k: 'cover', t: 'Cover the levies\' retreat', d: 'The line is breaking. End the fight now for part pay.', when: B => B.EH > B.EH0 * .55 && (power() + B.ally * (B.allyMul ?? 1)) < B.P0 * .65, go: B => { B.end = 'partial'; B.log.push('You hold the ford while the levies get away.'); } },
      { ctx: 'men', k: 'leader', t: 'Go for their leader yourself', d: 'Your captain fights their leader: win and it is over; lose and you take a beating.', when: B => capP() && !B.dueled, go: B => duel(B) },
      { ctx: 'men', k: 'reserve', t: 'Commit the reserve', d: 'Everything forward: more harm both ways.', go: B => set(B, 1.4, 1.3) },
      { ctx: 'men', k: 'shields', t: 'Shield wall', d: 'Take much less harm; deal less.', go: B => set(B, .8, .55) },
      { ctx: 'men', k: 'archers', t: 'Archers loose', d: 'Your archers shoot from behind the line: more harm dealt, a little less taken.', when: () => has('archer'), go: B => set(B, 1.3, .9) },
      { ctx: 'men', k: 'flank', t: 'Send a party round their flank', d: 'If it lands, their line folds; if it is seen, the party is cut up.', when: B => !['walls', 'delve', 'relic', 'siege'].includes(B.ctx), go: B => { if (gamble(.45 + .1 * G.gear.scouts + .03 * capLvl())) { B.EH -= B.EH0 * .25; B.log.push('The flanking party hits them from behind. Their line folds.'); set(B, 1.1, .8); } else { B.log.push('They see the flankers coming and cut them up.'); hurt(B, 2); set(B, .9, 1.2); } } },
      { ctx: 'men', k: 'feint', t: 'Feigned retreat', d: 'Fall back to draw them onto your spears. If it goes wrong, heart falls.', when: B => B.ctx === 'field' || B.ctx === 'ambush', go: B => { if (gamble(.5 + (G.morale - 50) / 200)) { set(B, 1.6, .8); B.log.push('They chase, and run onto your spears.'); } else { G.morale = clamp(G.morale - 8, 0, 100); set(B, .9, 1.2); B.log.push('The feint turns into a real retreat for a few bad minutes.'); } } },
      { ctx: 'all', k: 'rally', t: 'Rally the company', d: 'Heart rises. For a short while your men take less harm, and deal a little less.', when: B => B.dead.length || B.hurt > 2 || G.morale < 50, go: B => { G.morale = clamp(G.morale + 10, 0, 100); set(B, .85, .75); B.log.push('You walk the line and they stand straighter.'); } },
      { ctx: 'walls', k: 'pitch', t: 'Pour pitch on the ladders', d: 'Burning pitch on the climbers. It works best once the fight is well under way.', go: B => set(B, B.round >= 2 ? 1.6 : 1.1, .7) },
      { ctx: 'walls', k: 'gate', t: 'Shore up the gate', d: 'Brace it with beams and carts: little harm dealt or taken.', go: B => set(B, .7, .4) },
      { ctx: 'walls', k: 'rams', t: 'Sally against their ram', d: 'Burn it before it breaks the gate. If the sally fails, men get hurt outside.', go: B => { if (gamble(.5)) { B.EH -= B.EH0 * .3; B.log.push('The ram burns; they lose heart.'); set(B, 1, .7); } else { B.log.push('The sally is caught outside the gate.'); hurt(B, 2); set(B, .9, 1.1); } } },
      { ctx: 'walls', k: 'towers', t: 'Archers to the towers', d: 'Shoot down on them: more harm dealt, less taken.', go: B => set(B, 1.3, .75) },
      { ctx: 'raid', k: 'barns', t: 'Fire the barns', d: 'Weakens them, but less plunder and more hatred.', go: B => { B.EH -= B.EH0 * .15; B.loot *= .8; B.griev += 1; set(B, 1, .9); B.log.push('The barns go up.'); } },
      { ctx: 'raid', k: 'headman', t: 'Seize the headman', d: 'If you catch their headman, they may give in without more fighting.', go: B => { if (gamble(.35 + (1 - B.EH / B.EH0) * .5)) { B.end = 'yield'; B.log.push('With the headman held, they bring out what you ask for.'); } else { B.log.push('The headman slips away in the smoke.'); set(B, 1, 1.1); } } },
      { ctx: 'raid', k: 'carry', t: 'Take what you can carry and go', d: 'Leave now with the plunder in hand. Part pay from your employer.', go: B => { B.end = 'partial'; B.keepLoot = true; B.log.push('You load what you have and pull out.'); } },
      { ctx: 'beast', k: 'close', t: 'Close ranks', d: 'Spears out, no gaps: you take much less harm.', go: B => set(B, .8, .55) },
      { ctx: 'beast', k: 'eyes', t: 'Go for its eyes', d: 'A hit badly wounds it; a miss and it tears into your ranks.', go: B => { if (gamble(.5)) { B.EH -= B.EH0 * .35; B.log.push('A spear finds its eye. It screams.'); set(B, 1, .9); } else { B.log.push('It shakes the spears off and comes on.'); set(B, 1, 1.5); } } },
      { ctx: 'beast', k: 'trees', t: 'Fall back to the trees', d: 'Make it come through the trunks: take far less harm, deal less.', go: B => set(B, .6, .45) },
      { ctx: 'beast', k: 'finish', t: 'Finish it', d: 'It is badly hurt; press in. More harm both ways.', when: B => B.EH < B.EH0 * .45, go: B => set(B, 1.6, 1.3) },
      { ctx: 'beast', k: 'flee', t: 'Let it flee', d: 'Drive it off rather than kill it. Part pay.', when: B => B.EH < B.EH0 * .6, go: B => { B.end = 'partial'; B.log.push('It turns and crashes away.'); } },
      { ctx: 'delve', k: 'narrow', t: 'Hold the narrow passage', d: 'They can only come at you one at a time: you take far less harm.', go: B => set(B, .8, .45) },
      { ctx: 'delve', k: 'torches', t: 'Bring up the torches', d: 'Light the dark: deal more harm, take a little less.', go: B => set(B, 1.2, .85) },
      { ctx: 'delve', k: 'collapse', t: 'Bring down the side tunnel', d: 'Bury some of them, or the roof falls on your own men instead.', go: B => { if (gamble(.5)) { B.EH -= B.EH0 * .3; B.log.push('The roof comes down on them.'); } else { B.log.push('The roof comes down on your own.'); hurt(B, 1, true); } set(B, 1, .9); } },
      { ctx: 'delve', k: 'deeper', t: 'Push deeper', d: 'More loot, but harder fighting.', go: B => { B.loot *= 1.25; set(B, 1.3, 1.25); } },
      { ctx: 'delve', k: 'grab', t: 'Grab what is close and get out', d: 'Leave now with half the loot.', go: B => { B.end = 'partial'; B.keepLoot = true; B.loot *= .5; B.log.push('You fill your packs with what lies near and climb out.'); } },
      { ctx: 'relic', k: 'strongroom', t: 'Make for the strongroom', d: 'A few of you go for the prize while the rest hold the guards. If it works, you are done.', go: B => { if (gamble(.3 + (1 - B.EH / B.EH0) * .5 + (has('knife') ? .1 : 0))) { B.end = 'yield'; B.log.push('You have it. Out, now.'); } else { B.log.push('The strongroom door holds.'); set(B, .9, 1.1); } } },
      { ctx: 'relic', k: 'bar', t: 'Bar the doors behind you', d: 'Keep their reinforcements out while you fight the ones inside.', go: B => set(B, .85, .55) },
      { ctx: 'relic', k: 'fire', t: 'Set a fire for a diversion', d: 'Draws some of the guards away to the blaze.', go: B => { B.EH -= B.EH0 * .15; set(B, 1.05, .9); B.log.push('Smoke pours from the stables; guards run for buckets.'); } },
      { ctx: 'men', k: 'letgo', t: 'Let them go and hold the field', d: 'They are breaking. Let them run and end it for part pay.', when: B => B.EH < B.EH0 * .5 && !['raid', 'relic'].includes(B.ctx), go: B => { B.end = 'partial'; B.log.push('You let them run.'); } },
    ];
    function hurt(B, n, kill) { if (B.L && B.L.capturing) { B.L.hurtN += n; if (kill) B.L.kill = true; return; } for (let i = 0; i < n; i++) { const pool = fighters(); if (!pool.length) return; const m = pick(pool); if (kill || (m.wound >= 1 && r() < .45 - .1 * G.gear.surgeon)) { G.men = G.men.filter(x => x !== m); B.dead.push(m.name); markFallen(B, m); } else { m.wound++; B.hurt++; } } }
    function markFallen(B, m) { if (RV >= 3) friendGrief(m); (B.fallen = B.fallen || []).push({ id: m.id, name: m.name, people: m.people, uq: m.uq ?? null, lvl: m.lvl, trait: m.trait || null, battles: m.battles, joined: m.joined, bond: m.bond || 0, bio: LEGACY ? null : introLine(m) }); mournStart(B, m); if (!LEGACY) { G.lastFallen = { T: G.T, name: m.name, battles: m.battles }; (G.camp0 = G.camp0 || []).push({ name: m.name, lvl: m.lvl, battles: m.battles, y: W.year, job: B.title || (B.c && B.c.title) || '', bio: introLine(m) }); } }
    function duel(B) { B.dueled = true; const odds = clamp(.4 + .08 * capLvl() + (power() / B.E - 1) * .2, .15, .85);
      if (r() < odds) { B.end = 'win'; B.log.push('You cut down their leader; the rest throw down their weapons or run.'); }
      else { set(B, .8, 1.3); B.log.push('Their leader beats you back.'); if (r() < .07) { B.capDied = true; B.log.push('The captain fell in the fighting.'); } } }
    function midChoices(B) {
      const tags = B.ctx === 'siege' ? ['siege', 'men', 'all'] : B.ctx === 'delve' ? ['delve', 'all', B.beast ? 'beast' : 'men'] : B.beast ? ['beast', 'all'] : B.ctx === 'battle' ? ['battle', 'men', 'all'] : [B.ctx, 'men', 'all'];
      const fit = MID.filter(m => tags.includes(m.ctx) && (!m.when || m.when(B)) && !(B.beast && m.ctx === 'men') && !(B.ctx === 'delve' && ['flank', 'feint', 'trees'].includes(m.k)));
      const spells = fit.filter(m => /^sp/.test(m.k)); const fit0 = fit.filter(m => !spells.includes(m));
      const own = fit0.filter(m => m.ctx === (B.ctx === 'delve' ? 'delve' : B.beast ? 'beast' : B.ctx)), rest = fit0.filter(m => !own.includes(m));
      const picked = shuffle(own).slice(0, 2); for (const m of shuffle(rest)) { if (picked.length >= 3) break; picked.push(m); }
      for (const m of shuffle(own)) { if (picked.length >= 3) break; if (!picked.includes(m)) picked.push(m); }
      return picked.concat(spells).map(m => ({ k: m.k, t: m.t, d: m.d }));
    }
    const ROUNDLINE = {
      siege: ['You close on the walls.', 'Ladders and arrows.', 'They throw back another rush.', 'The walls hold, for now.', 'A last assault.', 'One more try at the walls.'],
      battle: ['The two lines close with a roar.', 'The press of the battle line.', 'Spears and shields all along the line.', 'The battle hangs in the balance.', 'The lines heave back and forth.', 'One side must break.'],
      field: ['The lines meet with a crash.', 'They press in again.', 'The fight grinds on.', 'Both sides are tiring.', 'Last blood on the field.', 'One more push.'],
      walls: ['Ladders go up against the walls.', 'They come at the gate.', 'A second assault on the walls.', 'They try the wall at its weakest.', 'A last try at the walls.', 'They gather for one more rush.'],
      raid: ['Into the farmsteads.', 'The militia come running.', 'Fighting among the barns.', 'They try to hold the hall.', 'The last of them gather.', 'One last stand at the granary.'],
      beast: ['It comes at you.', 'It circles and charges again.', 'It is wounded and wild.', 'It tries to break away.', 'It turns at bay.', 'It makes its last rush.'],
      delve: ['Into the dark.', 'Deeper; something moves ahead.', 'A fight in the passages.', 'They hold a chamber.', 'At the heart of the place.', 'Last of them in the deep.'],
      relic: ['Into the keepers\' hall.', 'The guards come in force.', 'Fighting through the rooms.', 'At the door where it is kept.', 'They make a last stand.', 'One more door.'],
      ambush: ['They spring out of cover.', 'They come again.', 'A wild fight on the road.', 'They try to break you.', 'The last of them.', 'One more rush.'],
    };
    // ==== THE FIELD: every sword and every foe is one pixel that moves, meets the enemy and rolls its own fights
    // Each round of a battle is played out tick by tick on a small field. Your men keep their own wounds: the pixel
    // that falls is a real man. Orders change how your side moves (hold a line, charge, swing round a flank, loose arrows).
    const FW = 64, FH = 29, TICKS = 24; let KF1 = +(globalThis.KF1 || 1.5), KF2 = +(globalThis.KF2 || .85), BIGF = +(globalThis.BIGF || .1), HARMF = +(globalThis.HARMF || .7);
    const FORMOF = k => /^(archers|towers|pitch)$/.test(k) ? 'loose' : /^(flank|knives)$/.test(k) ? 'flank' : k === 'feint' ? 'feint'
      : /^(charge|sally|van|storm|breach|gatecrash|ladders|dawn|store|barns|fire|eyes|finish|chargereserve|reserve|deeper|banner|leader|turn|torches|rams|collapse|smoke|burn)$/.test(k) ? 'charge'
      : /^(hold|form|man|nets|close|shields|narrow|gate|bar|trees|flankpos|cover|rally|mine|starve|reserve0|quiet|night|bribe|townsfolk|headman|strongroom|letgo|flee|carry|grab|gap|parley)$/.test(k) ? 'wall' : 'adv';
    const MANY = /pack|dogs|wolves|swarm|dead|risen|things|spawn|husks|brood|band|host|hounds|rats|crows|engines|warped|changed/i;
    function fieldInit(B) {
      const S = { units: [], wall: null, wallSide: 0, band: null, seg: 0, fr: [], ev: [] }; const U = S.units;
      if (B.ctx === 'walls') { S.wall = 22; S.wallSide = 0; } if (B.ctx === 'siege') { S.wall = 42; S.wallSide = 1; } if (B.ctx === 'delve') S.band = [9, 19];
      const yLo = S.band ? S.band[0] : 1, yHi = S.band ? S.band[1] : FH - 2, rows = Math.max(3, Math.floor((yHi - yLo) / 2) + 1);
      const place = (list, x0, dir) => { const used = Math.min(list.length, rows), top = Math.round((yLo + yHi) / 2 - used + 1); list.forEach((u, i) => { const col = Math.floor(i / rows), row = i % rows; u.x = x0 - dir * col * 2; u.y = clamp(top + row * 2 + (col % 2), yLo, yHi); }); };
      const tot = fighters().reduce((s, m) => s + manPow(m), 0) || 1, mul = power() / tot;
      const front = [], back = [];
      for (const m of fighters()) { const u = { s: 0, k: m.trait === 'archer' || (m.gear && m.gear.k === 'bow') ? 'a' : 'm', id: m.id, hp: 1, mx: 1, at: manPow(m) * mul }; (u.k === 'a' ? back : front).push(u); }
      const nAl = Math.round(clamp((B.ally || 0) / 1.2, 0, 40)), al = []; for (let i = 0; i < nAl; i++) al.push({ s: 0, k: 'l', hp: 1, mx: 1, at: (B.ally || 0) / Math.max(1, nAl), ally: true });
      const ox = S.wall && !S.wallSide ? 20 : S.wall ? 34 : 25; place(front, ox, 1); place(al, ox - 2 * Math.ceil(front.length / rows) - 1, 1); place(back, ox - 2 * Math.ceil((front.length + al.length) / rows) - 3, 1);
      const cp = capP(); const cap = cp ? [{ s: 0, k: 'c', hp: 1, mx: 1, at: 0, cap: true, x: Math.max(1, ox - 2 * Math.ceil((front.length + al.length + back.length) / rows) - 5), y: (yLo + yHi) >> 1 }] : [];
      const beasty = B.beast, many = beasty && MANY.test(B.foe || '');
      const nE = beasty ? (many ? Math.round(clamp(B.E / 1.3, 3, 24)) : 1) : Math.round(clamp(B.E / 1.1, 3, 70)); const hpE = B.EH0 / nE, atE = B.E / nE;
      const foes = []; for (let i = 0; i < nE; i++) foes.push({ s: 1, k: beasty ? 'b' : 'f', hp: hpE, mx: hpE, at: atE, big: beasty && !many });
      const ex = S.wall && S.wallSide ? 44 : S.wall ? 30 : 39; place(foes, ex, -1); if (foes.length === 1) foes[0].y = (yLo + yHi) >> 1;
      U.push(...front, ...al, ...back, ...cap, ...foes); for (const u of U) { u.x = clamp(u.x, 1, FW - 2); u.y = clamp(u.y, yLo, yHi); }
      S.fr = [snap(S)]; B.sim = S; return S; }
    const snap = S => S.units.flatMap(u => [Math.round(u.x), Math.round(u.y), u.gone ? 0 : u.fl ? 3 : u.s === 0 && u.id && (G.men.find(m => m.id === u.id) || {}).wound === 1 ? 2 : 1]);
    const ddu = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    // bring the field into line with the fight's numbers after an order changes them (a trap, a flank attack, a fallen leader)
    function fieldSync(B, S) { const foes = S.units.filter(u => u.s === 1 && !u.gone); let tot = foes.reduce((s, u) => s + u.hp, 0);
      while (tot > Math.max(0, B.EH) + 1e-6 && foes.length) { const u = foes[Math.floor(r() * foes.length)]; const cut = Math.min(u.hp, tot - B.EH); u.hp -= cut; tot -= cut; if (u.hp <= 1e-6) { u.gone = true; foes.splice(foes.indexOf(u), 1); } }
      const men = new Set(fighters().map(m => m.id)); for (const u of S.units) if (u.s === 0 && u.id && !men.has(u.id)) u.gone = true;
      const al = S.units.filter(u => u.ally && !u.gone), want = Math.round(clamp((B.ally || 0) * (B.allyMul ?? 1) / 1.2, 0, 40)); for (let i = want; i < al.length; i++) al[i].gone = true; }
    function fieldRound(B, out, inn, sc) {
      const S = B.sim || fieldInit(B); S.seg++; fieldSync(B, S); if (S.seg > 1) S.fr0 = S.fr[S.fr.length - 1]; const U = S.units, form = FORMOF(B.order || 'hold');
      const yLo = S.band ? S.band[0] : 1, yHi = S.band ? S.band[1] : FH - 2; const reach = S.wall ? 2.6 : 1.6;
      const armour = (1 - .15 * G.gear.armour) * (charm('ward') ? .85 : 1) * HARMF * (B.ctx === 'siege' ? .45 : 1), beastM = B.beast ? (MANY.test(B.foe || '') ? .8 : 1.25) : 1, K1 = sc / 1.1 * KF1, K2 = sc / 2.4 * KF2;
      const fr = [snap(S)], ev = [], calls = []; let met = false; let dealt = 0, h = 0, died = 0, rout = null; const startFoe = U.filter(u => u.s === 1 && !u.gone).length, n0f = fighters().length;
      const flankers = form === 'flank' ? new Set(U.filter(u => u.s === 0 && u.k === 'm' && !u.gone).sort((a, b) => a.y - b.y).filter((u, i, a) => i < a.length / 3)) : new Set();
      const blocked = (u, nx) => S.wall && (S.wallSide === 0 ? (u.s === 1 ? nx < S.wall + .7 : nx > S.wall - .7) : (u.s === 0 ? nx > S.wall - .7 : nx < S.wall + .7));
      const hitMan = (u, steps, ti, by) => { const m = G.men.find(x => x.id === u.id); if (!m) { u.gone = true; return; }
        for (let k = 0; k < steps && !u.gone; k++) { if (m.wound === 0) { m.wound = 1; h++; calls.push([ti, `${m.name} is wounded.`]); } else if (r() < .45 - .1 * G.gear.surgeon) { G.men = G.men.filter(x => x !== m); B.dead.push(m.name); markFallen(B, m); died++; u.gone = true; ev.push([ti, by, U.indexOf(u), 1]); calls.push([ti, `${m.name} is killed.`]); } else { m.wound = 2; h++; u.gone = true; ev.push([ti, by, U.indexOf(u), 1]); calls.push([ti, `${m.name} goes down, badly hurt.`]); } } };
      for (let t = 1; t <= TICKS; t++) {
        const live = U.filter(u => !u.gone && !u.fl), ours = live.filter(u => u.s === 0 && !u.cap), theirs = live.filter(u => u.s === 1);
        if (!ours.length || !theirs.length) { fr.push(snap(S)); continue; }
        const loc = new Map(); for (const u of live) { let f = 0, e = 0; for (const o of live) { if (o.cap || Math.abs(o.x - u.x) > 4 || Math.abs(o.y - u.y) > 4) continue; if (o.s === u.s) f++; else e++; } loc.set(u, f / Math.max(1, e)); }
        const press = new Map(); for (const o of ours) press.set(o, theirs.reduce((n, e) => n + (ddu(o, e) <= reach + .4 ? 1 : 0), 0));
        for (const u of live) { if (u.gone || u.cap) continue; const foesOf = u.s === 0 ? theirs : ours; let tg = null, td = 1e9; for (const o of foesOf) { if (o.gone) continue; const d = ddu(u, o); if (d < td) { td = d; tg = o; } } if (!tg) continue;
          // the many go round the few: a foe with no one in reach heads for whoever has the fewest on them
          if (u.s === 1 && td > reach && (press.get(tg) || 0) >= 2) { let best = null, bs = 1e9; for (const o of ours) { if (o.gone) continue; const sc0 = (press.get(o) || 0) * 6 + ddu(u, o); if (sc0 < bs) { bs = sc0; best = o; } } if (best) { tg = best; td = ddu(u, best); } }
          const mod = u.s === 0 ? out : inn;
          if (td <= reach * (u.big || tg.big ? 1.6 : 1)) { // in contact: roll against the one in front of you
            if (!met) { met = true; calls.push([t, B.beast ? (foeMany(B.foe) ? 'They are in among you.' : 'It is in among you.') : S.wall ? 'They reach the wall.' : 'The lines meet.']); }
            const capA = x => Math.min(x, 2.5); // a beast's size shows in its blows and its hide, not in landing every strike
            if (r() < .22 * (u.big ? 1.5 : 1)) { const a = capA(u.at) * (u.s === 1 ? u.hp / u.mx * .6 + .4 : 1) * mod * clamp(loc.get(u) || 1, .33, 3), d0 = capA(tg.at) * (tg.s === 1 ? tg.hp / tg.mx * .6 + .4 : 1) * (tg.s === 0 ? out : inn);
              if (r() < clamp(.9 * a / (a + d0 + 1e-9), .08, .85)) { const ti = t, ai = U.indexOf(u), di = U.indexOf(tg);
                if (u.s === 0) { const dmg = u.at * K1 * (tg.big ? 1.7 : 1); tg.hp -= dmg; dealt += dmg; if (tg.hp <= 1e-6) { tg.gone = true; ev.push([ti, ai, di, 1]); } else ev.push([ti, ai, di, 0]); }
                else if (tg.ally) { if (r() < Math.min(1, u.at * K2 * 2)) { tg.gone = true; B.ally = Math.max(0, (B.ally || 0) - tg.at); ev.push([ti, ai, di, 1]); } else ev.push([ti, ai, di, 0]); }
                else { const p = u.at * (u.hp / u.mx * .6 + .4) * K2 * armour * beastM * (1 - .08 * G.gear.weapons) * 2 * harmOf(G.men.find(x => x.id === tg.id)); const p2 = u.big ? Math.min(p * BIGF, 2) : p; let steps = Math.floor(p2) + (r() < p2 - Math.floor(p2) ? 1 : 0); if (steps) hitMan(tg, steps, ti, ai); if (!tg.gone) ev.push([ti, ai, di, 0]); } } }
            continue; }
          // archers shoot from behind the line
          if (u.k === 'a' && td < 19 && r() < (form === 'loose' ? .2 : .1)) { const a = u.at * out; if (r() < clamp(.55 * a / (a + tg.at * inn + 1e-9) + .1, .05, .6)) { const dmg = u.at * K1 * .8; tg.hp -= dmg; dealt += dmg; if (tg.hp <= 1e-6) { tg.gone = true; ev.push([t, U.indexOf(u), U.indexOf(tg), 3]); } else ev.push([t, U.indexOf(u), U.indexOf(tg), 2]); } continue; }
          // move
          let sp = u.s === 1 ? (u.k === 'b' ? .75 : .6) : form === 'charge' ? .85 : form === 'wall' ? (td < 5 ? 0 : .25) : form === 'loose' ? (td < 8 ? 0 : .25) : form === 'feint' ? (t <= 6 ? -.35 : .85) : .5;
          if (u.k === 'a') sp = Math.min(sp, td < 11 ? 0 : .3); if (u.ally && form === 'wall') sp = td < 6 ? 0 : .2;
          let dx = (tg.x - u.x) / (td || 1), dy = (tg.y - u.y) / (td || 1);
          if (flankers.has(u) && t <= 10) { dx = .35; dy = (u.y < FH / 2 ? -1 : 1) * .9; sp = .8; } else if (flankers.has(u)) sp = .8;
          const nx = clamp(u.x + dx * sp, 1, FW - 2), ny = clamp(u.y + dy * sp, yLo, yHi);
          if (blocked(u, nx)) { u.y = clamp(u.y + dy * sp, yLo, yHi); continue; }
          if (!live.some(o => o !== u && !o.gone && o.s === u.s && Math.abs(o.x - nx) < .9 && Math.abs(o.y - ny) < .9)) { u.x = nx; u.y = ny; }
          else { const sy = clamp(u.y + (r() < .5 ? -1 : 1), yLo, yHi); if (!live.some(o => o !== u && !o.gone && o.s === u.s && Math.abs(o.x - u.x) < .9 && Math.abs(o.y - sy) < .9)) u.y = sy; } }
        if (t === 4 && B.cast === 'fire') { const fo = U.filter(u => u.s === 1 && !u.gone && !u.fl); let c0 = null, cn = -1; for (const u of fo) { const k = fo.filter(o => ddu(o, u) <= 3).length; if (k > cn) { cn = k; c0 = u; } }
          if (c0) { const mp = mages().reduce((s, m) => s + manPow(m), 0) || 1.5; let burn = 0; for (const u of fo) if (ddu(u, c0) <= 3) { const dm = Math.min(u.hp, mp * K1 * 1.5 * out * (u.big ? .6 : 1)); u.hp -= dm; dealt += dm; burn++; if (u.hp <= 1e-6) { u.gone = true; ev.push([t, U.indexOf(c0), U.indexOf(u), 1]); } }
            ev.push([t, U.indexOf(c0), U.indexOf(c0), 4]); calls.push([t, `Fire falls on them. ${burn} caught in it.`]); } }
        if (t === 1 && B.cast === 'ward') { ev.push([1, -1, -1, 5]); calls.push([1, 'A ward shimmers over your line.']); }
        if (t === 10 && B.cast === 'fear' && !rout) { const fl = U.filter(u => u.s === 1 && !u.gone); const left = fl.reduce((s, u) => s + u.hp, 0) / B.EH0;
          if (fl.length && left < .6 && r() < .15 + (.6 - left) * 1.2) { rout = 'them'; fl.forEach(u => u.fl = true); calls.push([t, 'Dread takes them. They break and run!']); } else calls.push([t, 'Dread runs through their ranks, but they hold.']); }
        // halfway through, a side that is being cut to pieces may break and run
        if (t === 16 && !rout && (B.round > 1 || B.P0 * 2.5 < B.E || B.E * 2.5 < B.P0)) { const fl = U.filter(u => u.s === 1 && !u.gone), left = fl.reduce((s, u) => s + u.hp, 0) / B.EH0;
          const ourLeft = fighters().length / Math.max(1, n0f); if (fl.length && left < .5 && left < ourLeft * .7 && dealt > 0 && r() < .3 + (startFoe - fl.length) / Math.max(1, startFoe) * .3) { rout = 'them'; fl.forEach(u => u.fl = true); calls.push([t, 'Their line breaks. They run!']); }
          else if (fighters().length && (died + h) >= Math.max(2, n0f * .35) && ourLeft < left * .8 && r() < .3) { rout = 'us'; B.routed = true; U.filter(u => u.s === 0 && !u.gone).forEach(u => u.fl = true); calls.push([t, 'Your line breaks. The men run!']); } }
        for (const u of U) if (u.fl && !u.gone) { u.x += u.s === 1 ? 1 : -1; if (u.x < 0 || u.x > FW - 1) u.gone = true; }
        fr.push(snap(S)); }
      if (rout === 'them') { B.EH = 0; U.filter(u => u.s === 1).forEach(u => { u.gone = true; }); }
      else B.EH = U.filter(u => u.s === 1 && !u.gone).reduce((s, u) => s + u.hp, 0);
      if (!rout && r() < .05 && !B.beast && B.EH > 0) { B.EH *= .75; rout = 'leader'; fieldSync(B, S); calls.push([TICKS, 'Their leader goes down!']); }
      const downF = startFoe - U.filter(u => u.s === 1 && !u.gone && !u.fl).length; if (downF > 0 && rout !== 'them') calls.push([TICKS, `${downF} of them down this round.`]); B.cast = null; B.castR = false; S.fr = fr; S.ev = ev; S.calls = calls; return { hit: dealt, h, died, rout, take: h + died * 2 }; }
    function fieldView(B) { if (B.field0) return B.field0; const S = B.sim; if (!S) return null; return { W: FW, H: FH, wall: S.wall, wallSide: S.wallSide, band: S.band, seg: S.seg, units: S.units.map(u => u.cap ? 'c' : u.k), fr: S.fr, ev: S.ev, calls: S.calls || [] }; }

    // ==== THE LIVE BATTLE (games started from Dec 12, 2026): one unbroken fight from first step to the last man running.
    // Orders go to groups (left, centre, right, archers, reserve) at any moment and reach the men after a short delay.
    // Every soldier has his own nerve and wind. The whole fight is worked out from the battle's own dice and the list of
    // orders, so an order given at a moment changes only what comes after it, and a save replays exactly.
    const LT = 48, DT = .5; // ticks that stand for one old round; each tick is half the old one
    const GRPS = ['left', 'centre', 'right', 'archers', 'reserve'];
    const GRPNAME = { left: 'Left', centre: 'Centre', right: 'Right', archers: 'Archers', reserve: 'Reserve', all: 'Everyone' };
    const ORD = {
      hold: { t: 'Hold', d: 'Stand and fight whatever comes.' },
      adv: { t: 'Advance', d: 'Walk forward and engage.' },
      charge: { t: 'Charge', d: 'Run in: hit harder, take more, tire fast.' },
      wall: { t: 'Shield wall', d: 'Lock shields: take far less harm, deal less, stand firm.' },
      swing: { t: 'Swing round', d: 'Go wide round their side and hit them from the flank.' },
      loose: { t: 'Loose', d: 'Shoot as fast as they can.' },
      back: { t: 'Fall back', d: 'Give ground and get out of the press.' },
      rally: { t: 'Rally', d: 'Steady them. Runners near the captain come back.' },
    };
    const ORDOK = g => g === 'archers' ? ['loose', 'hold', 'adv', 'back', 'rally'] : g === 'left' || g === 'right' ? ['hold', 'adv', 'charge', 'wall', 'swing', 'back', 'rally'] : g === 'all' ? ['hold', 'adv', 'charge', 'wall', 'back', 'rally'] : ['hold', 'adv', 'charge', 'wall', 'back', 'rally'];
    // the moves from the old between-rounds menu that are more than a stance; each can be used once
    const SPECIAL = ['starve', 'townsfolk', 'spfire', 'spward', 'spfear', 'knives', 'banner', 'cover', 'leader', 'pitch', 'rams', 'barns', 'headman', 'carry', 'eyes', 'flee', 'collapse', 'deeper', 'grab', 'strongroom', 'fire', 'letgo'];
    const SPLIM = { letgo: { maxEf: .5 }, flee: { maxEf: .6 }, cover: { minEf: .55, maxOur: .65 } };
    const archerMan = m => m.trait === 'archer' || (m.gear && m.gear.k === 'bow');
    function grpOf(m) { if (m.grp && GRPS.includes(m.grp)) return m.grp; if (archerMan(m)) return 'archers'; const foot = G.men.filter(x => !archerMan(x) && !(x.grp && GRPS.includes(x.grp))); const i = foot.indexOf(m); return ['centre', 'left', 'right'][(i < 0 ? 0 : i) % 3]; }
    function setGrp(arg) { const [id, g] = String(arg).split('|'); const m = G.men.find(x => x.id === id); if (!m || !GRPS.includes(g)) return; m.grp = g; if (G.state === 'prebattle' && G.battle && G.battle.L) G.battle.L = null; }
    const orderDelay = () => { const sk = skillsOf(capP()); const cmd = sk && isFinite(sk.command) ? sk.command : 1; return clamp(Math.round((7 - cmd - (kitCount('horn') ? 2 : 0)) / DT), 3, 16); };
    function mkRng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    // what the battle starts from: taken once, when the fight begins, so working it out again later gives the same start
    function liveStart(B, k) {
      const form = FORMOF(k); const g0 = form === 'charge' ? 'charge' : /^(form|man|nets|close|shields|flankpos)$/.test(k) ? 'wall' : form === 'wall' ? 'hold' : form === 'feint' ? 'adv' : form === 'loose' ? 'hold' : 'adv';
      const tot = fighters().reduce((s, m) => s + manPow(m), 0) || 1, mul = power() / tot;
      B.L = { seed: Math.floor(h01(B.n + ':' + G.T + ':' + B.c.id, 'live') * 4294967295), T: B.rounds * LT, delay: orderDelay(), orders: [], specials: [], used: {}, lastCast: -99,
        start: { left: form === 'flank' ? 'swing' : g0, centre: g0, right: form === 'flank' ? 'swing' : g0, archers: fighters().some(m => grpOf(m) === 'archers' && archerMan(m)) ? 'loose' : g0, reserve: fighters().some(m => ['left', 'centre', 'right'].includes(grpOf(m))) ? 'wait' : g0 },
        men: fighters().map(m => ({ id: m.id, name: m.name, g: grpOf(m), at: manPow(m) * mul, w: m.wound, lvl: m.lvl, harm: harmOf(m), bond: m.bond || 0, archer: archerMan(m) })),
        mods: { out: B.mods.out * (B.blessed ? 1.1 : 1) * (has('archer') ? 1.05 : 1), inn: B.mods.inn }, mages: mages().map(m => m.id), EH: B.EH, EH0: B.EH0, E: B.E, ally: B.ally || 0, P0: B.P0 };
      B.mods = { out: 1, inn: 1 }; B.L.res = liveSim(B); G.state = 'live'; }
    function liveSim(B) {
      const L = B.L, R = mkRng(L.seed), S = { units: [], wall: null, wallSide: 0, band: null }, U = S.units;
      if (B.ctx === 'walls') { S.wall = 22; S.wallSide = 0; } if (B.ctx === 'siege') { S.wall = 42; S.wallSide = 1; } if (B.ctx === 'delve') S.band = [9, 19];
      const yLo = S.band ? S.band[0] : 1, yHi = S.band ? S.band[1] : FH - 2, span = yHi - yLo + 1;
      const ox = S.wall && !S.wallSide ? S.wall - 1 : S.wall ? 34 : 25;
      const block = (list, x0, y0, y1) => { const rows = Math.max(1, Math.floor((y1 - y0) / 2) + 1); list.forEach((u, i) => { const col = Math.floor(i / rows), row = i % rows; u.x = x0 - col * 2; u.y = clamp(y0 + row * 2 + (col % 2), yLo, yHi); }); };
      const nerve0 = m => clamp(.55 + G.morale / 250 + .04 * (m.lvl - 1) + (m.bond >= 3 ? .05 : 0), .3, .95);
      const byG = {}; for (const g of GRPS) byG[g] = [];
      for (const m of L.men) { const u = { s: 0, k: m.archer && m.g === 'archers' ? 'a' : 'm', id: m.id, g: m.g, hp: 1, mx: 1, at: m.at, w: m.w, harm: m.harm, nv: nerve0(m), st: 1, name: m.name, bond: m.bond }; byG[m.g].push(u); }
      const third = span / 3, rowsOf = { left: [yLo, yLo + third - 1], centre: [yLo + third, yLo + 2 * third - 1], right: [yLo + 2 * third, yHi] };
      for (const g of ['left', 'centre', 'right']) block(byG[g], ox, Math.round(rowsOf[g][0]), Math.round(rowsOf[g][1]));
      const nAl = Math.round(clamp(L.ally / 1.2, 0, 40)), al = []; for (let i = 0; i < nAl; i++) al.push({ s: 0, k: 'l', g: 'allies', hp: 1, mx: 1, at: L.ally / Math.max(1, nAl), ally: true, nv: .5, st: 1 });
      block(al, ox - 4, yLo, yHi); block(byG.archers, ox - 7, yLo + 1, yHi - 1); block(byG.reserve, ox - 10, Math.round(rowsOf.centre[0]) - 2, Math.round(rowsOf.centre[1]) + 2);
      const cap = capP() ? { s: 0, k: 'c', g: 'cap', hp: 1, mx: 1, at: 0, cap: true, x: Math.max(1, ox - 13), y: (yLo + yHi) >> 1, nv: 1, st: 1 } : null;
      const beasty = B.beast, many = beasty && MANY.test(B.foe || '');
      const nE = beasty ? (many ? Math.round(clamp(L.E / 1.3, 3, 24)) : 1) : Math.round(clamp(L.E / 1.1, 3, 70)); const hpE = L.EH0 / nE, atE = L.E / nE, hp0 = L.EH / nE;
      const foes = []; for (let i = 0; i < nE; i++) foes.push({ s: 1, k: beasty ? 'b' : 'f', g: 'foe', hp: hp0, mx: hpE, at: atE, big: beasty && !many, nv: beasty && !many ? 9 : .66 + R() * .16, st: 1 });
      const ex = S.wall && S.wallSide ? 44 : S.wall ? 30 : 39; { const rows = Math.max(3, Math.floor(span / 2)); foes.forEach((u, i) => { const col = Math.floor(i / rows), row = i % rows, used = Math.min(foes.length, rows), top = Math.round((yLo + yHi) / 2 - used + 1); u.x = ex + col * 2; u.y = clamp(top + row * 2 + (col % 2), yLo, yHi); }); if (foes.length === 1) foes[0].y = (yLo + yHi) >> 1; }
      for (const g of GRPS) U.push(...byG[g]); U.push(...al); if (cap) U.push(cap); U.push(...foes); for (const u of U) { u.x = clamp(u.x, 1, FW - 2); u.y = clamp(u.y, yLo, yHi); u.x0 = u.x; u.y0 = u.y; }
      const n0us = U.filter(u => u.s === 0 && !u.cap).length, n0foe = foes.length;
      const reach = S.wall ? 2.6 : 1.6, sc = 3 / B.rounds, K1 = sc / 1.1 * KF1, K2 = sc / 2.4 * KF2 * .8;
      const armour = (1 - .15 * G.gear.armour) * (charm('ward') ? .85 : 1) * HARMF * (B.ctx === 'siege' ? .45 : 1), beastM = beasty ? (many ? .8 : 1.25) : 1;
      const wallCover = u => B.ctx === 'walls' && S.wall != null && u.x <= S.wall + .5 ? .75 - .05 * Math.min(3, B.walls || 0) : 1;
      const blocked = (u, nx) => S.wall && (S.wallSide === 0 ? (u.s === 1 ? nx < S.wall + .7 : nx > S.wall - .7) : (u.s === 0 ? nx > S.wall - .7 : nx < S.wall + .7));
      const form = { ...L.start }, since = {}; for (const g of GRPS) since[g] = 0;
      const snapL = () => U.flatMap(u => [Math.round(u.x * 2) / 2, Math.round(u.y * 2) / 2, u.gone ? 0 : u.fl ? 3 : u.s === 0 && u.w >= 1 ? 2 : 1]);
      const fr = [snapL()], ev = [], calls = [], efT = [], ourT = [], dead = [], said = {};
      const say = (t, s, key) => { if (key) { if (said[key]) return; said[key] = 1; } calls.push([t, s]); };
      const ords = L.orders.slice().sort((a, b) => a.at - b.at || a.i - b.i), sps = L.specials.slice().sort((a, b) => a.at - b.at || a.i - b.i);
      const base = { out: B.blessed ? 1.1 : 1, inn: 1 }; let mods = { ...L.mods }, modsTo = LT, wardTo = -1, end = null, endT = null, rout = null, allyLost = 0;
      const standing = s => U.filter(u => u.s === s && !u.gone && !u.fl && !u.cap);
      const foeHp = () => U.filter(u => u.s === 1 && !u.gone && !u.fl).reduce((s, u) => s + u.hp, 0);
      const wound = (u, ti, by) => { // a blow lands on one of your men
        if (u.w === 0) { u.w = 1; say(ti, u.bond >= 2 ? `${u.name} is hurt, but stays on his feet.` : `${u.name} is wounded.`); return; }
        if (R() < .45 - .1 * G.gear.surgeon) { u.dead = true; u.gone = true; dead.push(u.id); ev.push([ti, by, U.indexOf(u), 1]); say(ti, `${u.name} is killed.`); }
        else { u.w = 2; u.gone = true; ev.push([ti, by, U.indexOf(u), 1]); say(ti, `${u.name} goes down, badly hurt.`); } };
      const flee = (u, t) => { if (u.fl || u.gone || u.cap) return; u.fl = true; for (const o of U) if (o !== u && o.s === u.s && !o.gone && !o.fl && ddu(o, u) <= 4) o.nv -= .05;
        const g = u.g; if (u.s === 0 && GRPS.includes(g)) { const grp = U.filter(o => o.g === g && !o.gone); if (grp.filter(o => o.fl).length >= Math.max(2, grp.length * .4)) say(t, `The ${GRPNAME[g].toLowerCase()} is breaking!`, 'brk' + g + Math.floor(t / 60)); } };
      for (let t = 1; t <= L.T + 16; t++) {
        // orders that reach the men now
        for (const o of ords) if (o.at === t) { const gs = o.g === 'all' ? GRPS.filter(g => g !== 'archers' || o.o === 'rally' || o.o === 'hold' || o.o === 'back') : [o.g];
          for (const g of gs) { if (o.o === 'rally') { for (const u of U) if (u.g === g && !u.gone) { u.nv = Math.min(1, u.nv + .3); if (u.fl && cap && ddu(u, cap) < 16 && u.x > 0) { u.fl = false; u.nv = Math.max(u.nv, .45); } } if (form[g] === 'wait' || form[g] === 'back') form[g] = 'hold'; }
            else form[g] = o.o === 'loose' && g !== 'archers' ? 'hold' : o.o; since[g] = t; }
          if (o.o === 'rally') say(t, cap ? 'You ride along the line, shouting. Men steady.' : 'The sergeants bellow. Men steady.'); else if (o.g === 'reserve' && o.o !== 'back' && o.o !== 'hold') say(t, 'The reserve goes in, fresh.', 'resv'); }
        for (const sp of sps) if (sp.at === t && !end) { const e = sp.eff;
          if (e.dEH > 0) { let left = e.dEH; const fo = U.filter(u => u.s === 1 && !u.gone && !u.fl); while (left > 1e-6 && fo.length) { const u = fo[Math.floor(R() * fo.length)]; const c = Math.min(u.hp, left); u.hp -= c; left -= c; if (u.hp <= 1e-6) { u.gone = true; ev.push([t, U.indexOf(u), U.indexOf(u), 1]); fo.splice(fo.indexOf(u), 1); } } }
          if (e.mods) { mods = { out: e.mods.out * base.out, inn: e.mods.inn }; modsTo = t + LT; }
          if (e.hurt) for (let i = 0; i < e.hurt; i++) { const pool = standing(0).filter(u => !u.ally); if (!pool.length) break; const u = pool[Math.floor(R() * pool.length)]; if (e.kill) { u.dead = true; u.gone = true; dead.push(u.id); ev.push([t, -1, U.indexOf(u), 1]); say(t, `${u.name} is killed.`); } else wound(u, t, U.indexOf(u)); }
          if (e.hurtId) { const u = U.find(x => x.id === e.hurtId && !x.gone); if (u) wound(u, t, U.indexOf(u)); }
          if (e.cast === 'fire') { const fo = U.filter(u => u.s === 1 && !u.gone && !u.fl); let c0 = null, cn = -1; for (const u of fo) { const k = fo.filter(o => ddu(o, u) <= 3).length; if (k > cn) { cn = k; c0 = u; } }
            if (c0) { const mp = L.men.filter(m => L.mages.includes(m.id)).reduce((s, m) => s + m.at, 0) || 1.5; let burn = 0; for (const u of fo) if (ddu(u, c0) <= 3) { const dm = Math.min(u.hp, mp * K1 * 1.5 * mods.out * (u.big ? .6 : 1)); u.hp -= dm; burn++; if (u.hp <= 1e-6) { u.gone = true; ev.push([t, U.indexOf(c0), U.indexOf(u), 1]); } else u.nv -= .1; }
              ev.push([t, U.indexOf(c0), U.indexOf(c0), 4]); say(t, `Fire falls on them. ${burn} caught in it.`); } }
          if (e.cast === 'ward') { wardTo = t + LT; ev.push([t, -1, -1, 5]); say(t, 'A ward shimmers over your line.'); }
          if (e.cast === 'fear') { const fo = U.filter(u => u.s === 1 && !u.gone && !u.fl), left = fo.reduce((s, u) => s + u.hp, 0) / L.EH0; if (fo.length && left < .6 && R() < .15 + (.6 - left) * 1.2) { for (const u of fo) u.nv -= .6; say(t, 'Dread takes them!'); } else { for (const u of fo) u.nv -= .12; say(t, 'Dread runs through their ranks, but they hold.'); } }
          if (e.line) say(t, e.line);
          if (e.end) { end = e.end; endT = t + 8; } }
        if (t === modsTo) mods = { ...base };
        if (end && t > endT) break;
        const live = U.filter(u => !u.gone && !u.fl), ours = live.filter(u => u.s === 0 && !u.cap), theirs = live.filter(u => u.s === 1);
        if (!end && t <= L.T) {
          if (!ours.length) { end = 'loss'; endT = t + 12; rout = U.some(u => u.s === 0 && u.fl && !u.gone) ? 'us' : null; }
          else if (!theirs.length) { end = 'win'; endT = t + 12; }
        }
        if (!end && t > L.T) { const ef = foeHp() / L.EH0; end = ef < .35 ? 'win' : ef < .6 ? 'partial' : 'loss'; endT = t; say(t, end === 'win' ? 'The last of them give up the field.' : end === 'partial' ? 'Both sides draw apart, bloodied. Neither will go on.' : 'Dusk falls. You pull back, and they still hold the field.'); break; }
        const died = [];
        if (ours.length && theirs.length && !(end && endT && t > endT)) {
          const loc = new Map(); for (const u of live) { let f = 0, e = 0; for (const o of live) { if (o.cap || Math.abs(o.x - u.x) > 4 || Math.abs(o.y - u.y) > 4) continue; if (o.s === u.s) f++; else e++; } loc.set(u, f / Math.max(1, e)); }
          const press = new Map(); for (const o of live) press.set(o, (o.s === 0 ? theirs : ours).reduce((n, e) => n + (ddu(o, e) <= reach + .4 ? 1 : 0), 0));
          const cx = (() => { const c = U.filter(u => u.g === 'centre' && !u.gone && !u.fl); return c.length ? c.reduce((s, u) => s + u.x, 0) / c.length : ox; })();
          if (cap && !cap.gone) { const want = Math.max(1, cx - 7); cap.x += clamp(want - cap.x, -.4 * DT, .4 * DT); }
          for (const u of live) { if (u.gone || u.cap || u.fl) continue;
            const f = u.s === 1 ? 'adv' : u.ally ? ({ wall: 'wall', back: 'back', charge: 'charge', hold: 'hold', wait: 'hold' }[form.centre] || 'adv') : form[u.g] || 'hold';
            const foesOf = u.s === 0 ? theirs : ours; let tg = null, td = 1e9; for (const o of foesOf) { if (o.gone || o.fl) continue; const d = ddu(u, o); if (d < td) { td = d; tg = o; } } if (!tg) continue;
            if (u.s === 1 && td > reach && (press.get(tg) || 0) >= 2) { let best = null, bs = 1e9; for (const o of ours) { if (o.gone || o.fl) continue; const s0 = (press.get(o) || 0) * 6 + ddu(u, o); if (s0 < bs) { bs = s0; best = o; } } if (best) { tg = best; td = ddu(u, best); } }
            const fo = f === 'charge' ? 1.15 : f === 'wall' ? .9 : f === 'back' ? .6 : 1;
            const inC = td <= reach * (u.big || tg.big ? 1.6 : 1);
            u.st = clamp(u.st + (inC ? -.006 : f === 'charge' ? -.005 : f === 'adv' || f === 'swing' ? -.0015 : .01) * DT, .35, 1);
            if (inC) {
              if (!said.met) say(t, beasty ? (foeMany(B.foe) ? 'They are in among you.' : 'It is in among you.') : S.wall ? 'They reach the wall.' : 'The lines meet.', 'met');
              const capA = x => Math.min(x, 2.5);
              if (R() < .22 * DT * (u.big ? 1.5 : 1)) {
                const wind = .55 + .45 * u.st, twind = .55 + .45 * tg.st;
                const a = capA(u.at) * (u.s === 1 ? u.hp / u.mx * .6 + .4 : 1) * (u.s === 0 ? mods.out * fo : 1) * clamp(loc.get(u) || 1, .33, 3) * wind;
                const tfo = tg.s === 0 ? (tg.ally ? 1 : ({ charge: 1.15, wall: .9, back: .6 }[form[tg.g]] || 1)) : 1;
                const d0 = capA(tg.at) * (tg.s === 1 ? tg.hp / tg.mx * .6 + .4 : 1) * (tg.s === 0 ? mods.out * tfo : 1) * twind;
                if (R() < clamp(.9 * a / (a + d0 + 1e-9), .08, .85)) { const ai = U.indexOf(u), di = U.indexOf(tg);
                  if (u.s === 0) { const dmg = u.at * K1 * (tg.big ? 1.7 : 1) * fo; tg.hp -= dmg; if (tg.hp <= 1e-6) { tg.gone = true; died.push(tg); ev.push([t, ai, di, 1]); } else { ev.push([t, ai, di, 0]); tg.nv -= .015; } }
                  else if (tg.ally) { if (R() < Math.min(1, u.at * K2 * 2)) { tg.gone = true; died.push(tg); allyLost += tg.at; ev.push([t, ai, di, 1]); } else ev.push([t, ai, di, 0]); }
                  else { const tfi = { charge: 1.1, wall: .7, back: .9 }[form[tg.g]] || 1; const p = u.at * (u.hp / u.mx * .6 + .4) * K2 * armour * beastM * (1 - .08 * G.gear.weapons) * 2 * (tg.harm ?? 1) * mods.inn * tfi * wallCover(tg);
                    const p2 = u.big ? Math.min(p * BIGF, 2) : p; let steps = Math.floor(p2) + (R() < p2 - Math.floor(p2) ? 1 : 0); for (let k = 0; k < steps && !tg.gone; k++) wound(tg, t, ai); if (tg.gone) died.push(tg); else { ev.push([t, ai, di, 0]); tg.nv -= .02; } } } }
              if (f !== 'back') continue; }
            // archers shoot from behind the line
            if (u.k === 'a' && td < 19 && td > 3 && f !== 'back' && R() < (f === 'loose' ? .2 : .1) * DT) { const a = u.at * mods.out; if (R() < clamp(.55 * a / (a + tg.at + 1e-9) + .1, .05, .6)) { const dmg = u.at * K1 * .8; tg.hp -= dmg; tg.nv -= .02; if (tg.hp <= 1e-6) { tg.gone = true; died.push(tg); ev.push([t, U.indexOf(u), U.indexOf(tg), 3]); } else ev.push([t, U.indexOf(u), U.indexOf(tg), 2]); } if (f === 'loose' || f === 'hold') continue; }
            // move
            let sp = u.s === 1 ? (u.k === 'b' ? .75 : .6) : f === 'charge' ? .85 : f === 'adv' ? .5 : f === 'swing' ? .8 : f === 'back' ? .4 : 0;
            if (u.k === 'a' && f !== 'back') sp = f === 'adv' ? (td < 9 ? 0 : .4) : td < 12 ? 0 : 0;
            let dx = (tg.x - u.x) / (td || 1), dy = (tg.y - u.y) / (td || 1);
            if (f === 'back') { dx = -dx; dy = -dy * .3; }
            if (f === 'swing') { const age = t - since[u.g], edge = u.g === 'left' ? yLo : yHi; if (age < 28 && Math.abs(u.y - edge) > 1.5) { dx = .45; dy = (u.g === 'left' ? -1 : 1) * .9; } else if (age < 28) { dx = 1; dy = 0; } }
            if (sp <= 0 && B.ctx === 'walls' && u.s === 0 && u.k !== 'a' && ['hold', 'wall', 'loose'].includes(f) && u.x < S.wall - 1.2) { sp = .4; dx = 1; dy = 0; } // defenders take their place on the wall
            if (sp <= 0) continue; sp *= DT;
            const nx = clamp(u.x + dx * sp, 1, FW - 2), ny = clamp(u.y + dy * sp, yLo, yHi);
            if (blocked(u, nx)) { u.y = clamp(u.y + dy * sp, yLo, yHi); continue; }
            if (!live.some(o => o !== u && !o.gone && o.s === u.s && Math.abs(o.x - nx) < .9 && Math.abs(o.y - ny) < .9)) { u.x = nx; u.y = ny; }
            else { const sy = clamp(u.y + (R() < .5 ? -1 : 1), yLo, yHi); if (!live.some(o => o !== u && !o.gone && o.s === u.s && Math.abs(o.x - u.x) < .9 && Math.abs(o.y - sy) < .9)) u.y = sy; } }
          // nerve: each man's own, shaken by friends falling and by being outnumbered, steadied by the captain and the line
          const lostUs = 1 - standing(0).length / Math.max(1, n0us), lostThem = 1 - standing(1).length / Math.max(1, n0foe);
          for (const u of U) { if (u.gone || u.fl || u.cap || u.nv > 5) continue; const pr = press.get(u) || 0, lc = loc.get(u) || 1;
            let d = pr ? 0 : .002; if (pr >= 2) d -= .012; if (lc < .6) d -= .006; if (u.s === 0) { if (cap && !cap.gone && ddu(u, cap) <= 7) d += .006; d += .002 * G.gear.banner; if (form[u.g] === 'wall') d += .004; d -= .004 * lostUs; } else d -= .005 * lostThem;
            for (const o of died) if (o.s === u.s && ddu(o, u) <= 5) d -= u.s === 0 ? .1 : .08;
            u.nv += d * DT; if (u.nv < .2 && R() < (.2 - u.nv) * 1.5 * DT) { if (pr && R() < .3) { if (u.s === 0 && !u.ally) wound(u, t, U.indexOf(u)); else if (u.s === 1) { u.hp -= u.mx * .3; if (u.hp <= 1e-6) { u.gone = true; } } } flee(u, t); } }
          // a whole side can go: when most of what is left of it is running
          if (!rout && !end) { const sf = standing(1), ff = U.filter(u => u.s === 1 && u.fl && !u.gone);
            if (sf.length && foeHp() < L.EH0 * .45 && ff.length >= sf.length) { rout = 'them'; for (const u of sf) u.fl = true; say(t, 'Their line breaks. They run!'); end = 'win'; endT = t + 16; }
            const so = standing(0).filter(u => !u.ally), fo2 = U.filter(u => u.s === 0 && !u.ally && u.fl && !u.gone);
            if (!rout && so.length && so.length <= n0us * .4 && fo2.length >= so.length) { rout = 'us'; for (const u of U) if (u.s === 0 && !u.gone && !u.cap) u.fl = true; say(t, 'Your line breaks. The men run!'); end = 'loss'; endT = t + 16; } }
          // a few things worth shouting about
          const fl = standing(1); if (fl.length && fl.reduce((s, u) => s + u.nv, 0) / fl.length < .35) say(t, 'Their line is wavering.', 'waver');
          for (const g of ['left', 'centre', 'right']) { const gg = U.filter(u => u.g === g && !u.gone && !u.fl); if (gg.length >= 2 && gg.reduce((s, u) => s + u.nv, 0) / gg.length < .3) say(t, `The ${g} is giving way!`, 'give' + g + Math.floor(t / 80)); if (gg.length && gg.reduce((s, u) => s + u.st, 0) / gg.length < .4) say(t, `The ${g} is tiring.`, 'tire' + g); }
          if (R() < .01) { const hurtU = U.find(u => u.s === 0 && u.w === 1 && !u.gone && !u.fl && (press.get(u) || 0) === 0); const helper = hurtU && U.find(u => u !== hurtU && u.s === 0 && u.id && !u.gone && !u.fl && ddu(u, hurtU) < 3 && (press.get(u) || 0) === 0); if (helper) say(t, `${helper.name} drags ${hurtU.name} back out of the press.`, 'drag' + hurtU.id); }
        }
        for (const u of U) if (u.fl && !u.gone) { u.x += (u.s === 1 ? 1 : -1) * .7; if (u.x < 0 || u.x > FW - 1) u.gone = true; }
        fr.push(snapL()); efT.push(+(foeHp() / L.EH0).toFixed(3)); ourT.push(+(standing(0).filter(u => !u.ally).length / Math.max(1, n0us)).toFixed(3));
        if (end && t >= endT) break; }
      if (!end) { const ef = foeHp() / L.EH0; end = ef < .35 ? 'win' : ef < .6 ? 'partial' : 'loss'; }
      const men = U.filter(u => u.s === 0 && u.id).map(u => ({ id: u.id, w: u.w, dead: !!u.dead }));
      return { fr, ev, calls, efT, ourT, end, rout, dead, men, EH: foeHp(), allyLost, units: U.map(u => u.cap ? 'c' : u.k), grp: U.map(u => u.g), W: FW, H: FH, wall: S.wall, wallSide: S.wallSide, band: S.band, endT: fr.length - 1 }; }
    // an order given at a moment of the fight; the battle is worked out again from the start with it
    function liveOrder(arg) { const B = G.battle; if (G.state !== 'live' || !B || !B.L) return; const [ts, g, o] = String(arg).split('|'); const t = Math.max(0, Math.floor(+ts)); const L = B.L;
      if (!isFinite(t) || t > L.res.endT || t < (L.lastT || 0)) return; if (g !== 'all' && !GRPS.includes(g)) return; if (!ORDOK(g).includes(o)) return;
      L.orders.push({ t, at: t + L.delay, g, o, i: L.orders.length + L.specials.length }); L.lastT = t; L.res = liveSim(B); }
    function liveSpecials(B) { const L = B.L; const tags = B.ctx === 'siege' ? ['siege', 'men', 'all'] : B.ctx === 'delve' ? ['delve', 'all', B.beast ? 'beast' : 'men'] : B.beast ? ['beast', 'all'] : B.ctx === 'battle' ? ['battle', 'men', 'all'] : [B.ctx, 'men', 'all'];
      const okWhen = m => { if (!m.when) return true; if (m.k === 'letgo') return !['raid', 'relic'].includes(B.ctx); if (SPLIM[m.k]) return true; const c0 = B.castR; B.castR = false; try { return !!m.when(B); } finally { B.castR = c0; } };
      return MID.filter(m => SPECIAL.includes(m.k) && tags.includes(m.ctx) && !(B.beast && m.ctx === 'men') && !L.used[m.k] && (/^sp/.test(m.k) ? (B.spells || 0) > 0 : true) && (m.k !== 'leader' || (capP() && !B.dueled)) && okWhen(m)); }
    function liveSpecial(arg) { const B = G.battle; if (G.state !== 'live' || !B || !B.L) return; const [ts, k] = String(arg).split('|'); const t = Math.max(0, Math.floor(+ts)); const L = B.L;
      if (!isFinite(t) || t > L.res.endT || t < (L.lastT || 0)) return;
      if (k === 'pull') { if (L.specials.some(s => s.k === 'pull') || t + L.delay >= L.res.endT) return; L.specials.push({ t, at: t + L.delay, k, eff: { end: 'withdrew', line: 'You pull the company back out of the fight.' }, i: L.orders.length + L.specials.length }); L.lastT = t; L.res = liveSim(B); return; }
      const m = liveSpecials(B).find(x => x.k === k); if (!m) return;
      const ef = L.res.efT[Math.max(0, Math.min(L.res.efT.length - 1, t - 1))] ?? (L.EH / L.EH0), our = L.res.ourT[Math.max(0, Math.min(L.res.ourT.length - 1, t - 1))] ?? 1; const lim = SPLIM[k] || {};
      if ((lim.maxEf != null && ef >= lim.maxEf) || (lim.minEf != null && ef <= lim.minEf) || (lim.maxOur != null && our >= lim.maxOur)) return;
      if (/^sp/.test(k) && t - L.lastCast < LT) return; if (t + (/^sp/.test(k) ? 1 : L.delay) >= L.res.endT) return;
      // play the move against the fight as it stands at that moment, and keep only what it changed
      const keep = { EH: B.EH, end: B.end, mods: B.mods, round: B.round, cast: B.cast, castR: B.castR }; B.EH = ef * L.EH0; B.end = null; B.mods = { out: 1, inn: 1 }; B.round = Math.floor(t / LT) + 1; B.castR = false; B.cast = null;
      const logN = B.log.length; L.hurtN = 0; L.kill = false; L.toll = null; L.capturing = true; m.go(B); L.capturing = false;
      const eff = { dEH: Math.max(0, ef * L.EH0 - B.EH), end: B.end, mods: B.mods.out !== 1 || B.mods.inn !== 1 ? { ...B.mods } : null, hurt: L.hurtN, kill: L.kill, hurtId: L.toll, cast: B.cast, line: B.log.slice(logN).join(' ') || null }; B.log.length = logN;
      B.EH = keep.EH; B.end = keep.end; B.mods = keep.mods; B.round = keep.round; B.cast = keep.cast; B.castR = keep.castR;
      L.used[k] = true; if (/^sp/.test(k)) { L.used[k] = false; L.lastCast = t; } L.specials.push({ t, at: t + (/^sp/.test(k) ? 1 : L.delay), k, eff, i: L.orders.length + L.specials.length }); L.lastT = t; L.res = liveSim(B); }
    // the fight is over (the player watched it out, or skipped to the end): the men take what the field gave them
    function liveEnd() { const B = G.battle; if (G.state !== 'live' || !B || !B.L) return; const R0 = B.L.res;
      for (const u of R0.men) { const m = G.men.find(x => x.id === u.id); if (!m || u.dead) continue; if (u.w > m.wound) { m.wound = u.w; B.hurt++; } }
      for (const id of R0.dead) { const m = G.men.find(x => x.id === id); if (!m) continue; G.men = G.men.filter(x => x !== m); B.dead.push(m.name); markFallen(B, m); }
      B.EH = R0.EH; B.ally = Math.max(0, (B.ally || 0) - R0.allyLost); B.routed = R0.rout === 'us'; B.round = Math.max(1, Math.ceil(R0.endT / LT));
      B.field0 = { units: R0.units, fr: [R0.fr[R0.fr.length - 1]], ev: [], calls: [], W: FW, H: FH, wall: R0.wall, wallSide: R0.wallSide, band: R0.band, seg: 1 };
      const hurtN = R0.men.filter(u => u.w >= 1 && !u.dead).length; (B.rlog = B.rlog || []).push({ r: 1, order: 'live', hurt: hurtN, died: R0.dead.length, ef: +(Math.max(0, B.EH / B.EH0)).toFixed(2), rout: R0.rout, P: Math.round(power() + B.ally) });
      for (const sp of B.L.specials) if (sp.at <= R0.endT && sp.eff.line) B.log.push(sp.eff.line);
      for (const c of R0.calls.filter(c => /breaks|run!|wavering|reserve/i.test(c[1])).slice(0, 3)) B.log.push(c[1]);
      B.logAt = B.log.length; B.log.push(`${lossLine(R0.dead.length, hurtN)}${foeState(B.foe, B.EH <= 0 ? 0 : B.EH / B.EH0)}`);
      if (R0.end === 'withdrew') return finish(B.EH < B.EH0 * .5 ? 'partial' : 'withdrew');
      finish(R0.end); }
    function liveView(B) { const L = B.L; if (!L || !L.res) return null; const R0 = L.res;
      const groups = {}; for (const g of GRPS) { const n = L.men.filter(m => m.g === g).length; if (!n) continue; const os = L.orders.filter(o => o.g === g || (o.g === 'all' && (g !== 'archers' || ['rally', 'hold', 'back'].includes(o.o)))); groups[g] = { n, name: GRPNAME[g], start: L.start[g], orders: os.map(o => ({ t: o.t, at: o.at, o: o.o })), ok: ORDOK(g) }; }
      return { fr: R0.fr, ev: R0.ev, calls: R0.calls, efT: R0.efT, ourT: R0.ourT, units: R0.units, grp: R0.grp, W: FW, H: FH, wall: R0.wall, wallSide: R0.wallSide, band: R0.band, endT: R0.endT, T: L.T, delay: L.delay, lastT: L.lastT || 0, groups, ORD, okAll: ORDOK('all'), names: GRPNAME,
        specials: liveSpecials(B).map(m => ({ k: m.k, t: m.t, d: m.d, lim: SPLIM[m.k] || null, spell: /^sp/.test(m.k) })), lastCast: L.lastCast, LT, end: R0.end }; }


    // ---- captain's calls (rules version 5, new games): the fight runs by itself and stops at turning points for the captain's call.
    // A fight is its start (seed, company, enemy) plus the answers given and the moment of a pull-out, so it is worked out again from those.
    const callsFits = B => RV >= 5 && !LEGACY && (B.beast ? RV >= 7 && (['beast', 'field', 'ambush', 'raid', 'relic'].includes(B.ctx) || (RV >= 8 && B.ctx === 'delve')) : ['field', 'ambush', 'battle', 'raid', 'relic'].includes(B.ctx) || (RV >= 8 && ['walls', 'siege', 'delve'].includes(B.ctx))) && fighters().length >= 3;   /* rules 7: beasts too; rules 8: walls, sieges, delves */
    const CALLPLANS = { field: ['rush', 'wing', 'shoot', 'reserve', 'chief'], ambush: ['rush', 'wing', 'chief', 'rush'], battle: ['wing', 'reserve', 'shoot', 'chief', 'rush'], raid: ['shoot', 'reserve', 'wing', 'shoot'], relic: ['shoot', 'rush', 'chief', 'wing'] };
    const callsCache = new WeakMap();
    function callsCfg(B) {   /* the fight's starting picture; pure, so the screen can show it before the fight too */
      const fs = fighters(), mean = fs.reduce((t, m) => t + manPow(m), 0) / fs.length, hmean = fs.reduce((t, m) => t + harmOf(m), 0) / fs.length;
      const co = { L: [], C: [], R: [], A: [], V: [] }, KEY = { left: 'L', centre: 'C', right: 'R', archers: 'A', reserve: 'V' };
      for (const m of fs) { let k = KEY[grpOf(m)] || 'C'; if (k === 'A' && !archerMan(m)) k = 'C'; const rel = manPow(m) / Math.max(.1, mean) / (m.wound ? .5 : 1);
        co[k].push({ id: m.id, name: m.name.split(' ')[0], at: +(1.07 * Math.sqrt(rel)).toFixed(3), df: +(1.05 * Math.sqrt(rel) * Math.sqrt(hmean / Math.max(.2, harmOf(m))) * (RV >= 12 && m.uq != null ? 1.15 : 1)).toFixed(3), w: m.wound ? 1 : 0 }); }
      const n = fs.length, q = B.E * (RV >= 13 && !LEGACY && !(B.beast && !MANY.test(String(B.foe || ''))) ? clamp(B.EH / Math.max(1, B.EH0), .4, 1.2) : 1) / Math.max(1, power() + (B.ally || 0));   /* rules 13: what the opening choice did to them (smoke, fire, a thinned guard) carries into the fight */ let mult = n / 20 * (q <= 1 ? Math.pow(Math.max(.05, q), .7) : Math.pow(q, .55)) * Math.pow(Math.min(1, n / 12), .6), foeAt = B.mods.inn;   /* a small fight is swingier, and their chief counts for more in it, so the numbers are eased */
      if (mult > 2.3) { foeAt *= mult / 2.3; mult = 2.3; }
      const fo = String(B.foe || ''), bk = B.beast ? (MANY.test(fo) ? 'pack' : 'great') : null;
      const bn = !B.beast ? null : !fo || /^(what|whatever|something|whoever|it)\b/i.test(fo) ? 'the beast' : /^(a|an) /i.test(fo) ? fo.replace(/^(a|an) /i, 'the ') : /^the /i.test(fo) || /^[A-Z]/.test(fo) ? fo : 'the ' + fo;
      const noun = /dead|risen|husk|spawn|changed|warped|engine|things/i.test(fo) ? 'host' : /crows|swarm|rats/i.test(fo) ? 'swarm' : 'pack';
      const gk = RV >= 8 && ['walls', 'siege', 'delve'].includes(B.ctx) ? B.ctx : null;
      const pl = bk ? (bk === 'pack' ? (gk === 'delve' ? ['packrush'] : ['packrush', 'circle']) : ['brute', 'lair']) : gk ? { walls: ['storm', 'ram', 'volley'], siege: ['wallhold', 'sally', 'rampart'], delve: ['tunnel', 'barricade', 'sidepass'] }[gk] : CALLPLANS[B.ctx] || CALLPLANS.field, cap = capP();
      return { seed: Math.floor(h01(B.n + ':' + G.T + ':' + B.c.id, 'calls') * 2147483647), plan: pl[Math.floor(h01(B.n + ':' + B.c.id, 'cplan') * pl.length)], company: co, mult: +mult.toFixed(4), foeAt: +foeAt.toFixed(4),
        out: +(B.mods.out * (B.blessed ? 1.1 : 1) * (has('archer') ? 1.05 : 1) * gearOut(B)).toFixed(4), cap: !!(cap && !cap.died && !(RV >= 7 && (G.capWound || 0) >= 2)), capName: cap ? 'Your captain' : null, ...(gk ? { ground: { kind: gk, level: gk === 'siege' ? Math.max(1, B.walls || 1) : B.walls || 0 } } : {}), ...(bk ? { beast: { kind: bk, name: bn, noun, hpMul: bk === 'great' ? +Math.max(.3, Math.min(1, B.EH / Math.max(1, B.EH0))).toFixed(3) : 1 } } : {}), ...(RV >= 6 && cap && !cap.died && !(RV >= 7 && (G.capWound || 0) >= 2) ? capCfg() : {}), ...(RV >= 13 ? { rv: RV } : {}), ...(RV >= 11 && !LEGACY && (B.spells || 0) > 0 ? { spells: B.spells, mageWord: mages().length ? 'mage' : 'firestone' } : {}) }; }
    function gearOut(B) { if (!(RV >= 11 && !LEGACY)) return 1; return (B.beast && charm('bane') ? 1.15 : 1) * (['walls', 'siege'].includes(B.ctx) ? 1 + .04 * Math.min(3, kitCount('tools')) : 1) * (B.ctx === 'delve' ? 1 + .04 * Math.min(3, kitCount('lantern')) : 1); }
    function capCfg() { const k = G.capKit || { w: 0, a: 0, k: null }, wd = G.capWound || 0;   /* level-3 captain as before, plus his own weapon, armour and shield */
      return { rv: RV, capHarm: true, capUnit: { id: 'cap', name: 'Your captain', at: +(1.24 * (1 + .15 * k.w)).toFixed(3), df: +(1.16 / (1 - .12 * k.a) * (k.k === 'shield' ? 1.25 : 1)).toFixed(3), w: wd ? 1 : 0 } }; }
    function callsStart(B) { B.K = { cfg: callsCfg(B), ans: [], pullT: null }; B.mods = { out: 1, inn: 1 }; G.state = 'calls'; }
    function callsSim(B) { const K = B.K, key = K.ans.join(',') + '|' + K.pullT, hit = callsCache.get(K); if (hit && hit.key === key) return hit.S;
      const S = CALLS.makeFight(K.cfg); let i = 0, guard = 0;
      while (!(S.end && S.t >= S.endT) && guard++ < 6000) { if (S.call && i < K.ans.length) { CALLS.answer(S, K.ans[i++]); continue; } if (K.pullT != null && S.t >= K.pullT && !S.pull && !S.end) CALLS.pullOut(S); if (S.call) break; CALLS.step(S); }
      callsCache.set(K, { key, S }); return S; }
    function callsAnswer(k) { const B = G.battle; if (G.state !== 'calls' || !B || !B.K) return; const S = callsSim(B); if (!S.call || !S.call.opts.some(o => o.k === k)) return; B.K.ans.push(String(k)); }
    function callsPull(ts) { const B = G.battle; if (G.state !== 'calls' || !B || !B.K || B.K.pullT != null) return; const S = callsSim(B); if (S.end) return; const lastT = S.hist.length ? S.hist[S.hist.length - 1].t : 0;
      B.K.pullT = clamp(Math.floor(+ts) || 0, lastT, S.t); }
    function callsEnd() { const B = G.battle; if (G.state !== 'calls' || !B || !B.K) return; const S = callsSim(B); if (!(S.end && S.t >= S.endT)) return;
      let hurt = 0; const dead = [];
      for (const u of S.units) { if (!u.id) continue; const m = G.men.find(x => x.id === u.id); if (!m) continue;
        if (u.hp <= 0 && u.dead && !(RV >= 12 && m.uq != null && r() < .5)) dead.push(m); else if (u.hp <= 0) { if (m.wound < 2) { m.wound = 2; hurt++; } } else if (u.hp < u.mx && m.wound < 1) { m.wound = 1; hurt++; } }
      B.hurt += hurt; for (const m of dead) { G.men = G.men.filter(x => x !== m); B.dead.push(m.name); markFallen(B, m); }
      if (RV >= 6) { const cu = S.units.find(u => u.id === 'cap'); if (cu) { if (cu.dead) { B.capDied = true; capKitOff('fell'); } else if (cu.hp <= 0) G.capWound = 2; else if (cu.hp < cu.mx) G.capWound = Math.max(1, G.capWound || 0); } }
      let th = 0; for (const u of S.units) if (u.s === 1 && CALLS.standing(u)) th++; B.EH = S.end === 'win' || S.end === 'yield' ? 0 : B.EH0 * th / Math.max(1, S.n0[1]); B.routed = S.end === 'loss'; B.round = 1;
      const bu = RV >= 7 && S.beast && S.beast.kind === 'great' ? S.units.find(u => u.k === 'B') : null, gone = !!(bu && bu.fled && bu.hp > 0);   /* driven off, not killed */
      if (gone) { B.EH = B.EH0 * bu.hp / Math.max(1, bu.mx); B.beastFled = true; }
      for (const l of S.log.filter(l => l.w >= 4 && !/^Your order/.test(l.s)).slice(-3)) B.log.push(l.s);
      B.logAt = B.log.length; B.log.push(gone ? `${lossLine(dead.length, hurt)}It got away, badly hurt.` : `${lossLine(dead.length, hurt)}${foeState(B.foe, B.EH <= 0 ? 0 : B.EH / B.EH0)}`);
      if (RV >= 11 && !LEGACY && S.cast) { B.spells = Math.max(0, (B.spells || 0) - S.cast); const ms = mages(); for (let i = 0; i < S.cast; i++) { const m = ms.length ? ms[Math.floor(r() * ms.length)] : null; if (m && r() < .25 && m.wound < 2) { m.wound++; B.log.push(`The fire takes its toll: ${m.name} is ${m.wound === 2 ? 'badly hurt' : 'hurt'} by it.`); } } }
      B.callsDone = { cfg: B.K.cfg, ans: B.K.ans.slice(), pullT: B.K.pullT };
      (B.rlog = B.rlog || []).push({ r: 1, order: 'calls', hurt, died: dead.length, ef: +(B.EH / B.EH0).toFixed(2), rout: S.end === 'loss' ? 'us' : S.end === 'win' ? 'them' : null, P: Math.round(power() + B.ally) });
      if (S.end === 'withdrew') return finish(B.EH < B.EH0 * .5 ? 'partial' : 'withdrew'); finish(gone && S.end === 'win' && R27() ? 'partial' : S.end); }   /* rules 27: a beast that got away is half a job, like letting it flee */
    function callsView(B) { const S = callsSim(B), K = B.K; return { cfg: K.cfg, ans: K.ans.slice(), pullT: K.pullT, t: S.t, ended: !!(S.end && S.t >= S.endT), call: S.call ? { title: S.call.title, opts: S.call.opts.map(o => ({ k: o.k, t: o.t, d: o.d })) } : null }; }

    function roundOld() { // the battle rules before the pixel field, kept so saves from before it replay the same
      const B = G.battle; B.round++;
      const sc = 3 / B.rounds; const P0 = power() + B.ally * (B.allyMul ?? 1);
      const out = B.mods.out * (B.round === 1 && has('archer') ? 1.15 : 1), inn = B.mods.inn;
      // the fight is many small clashes along the line (7 places), plus a swing in who has the upper hand this round
      const NL = 7, swing = .72 + r() * .56, ef = B.EH / B.EH0 * .6 + .4, lanes = [];
      let hit = 0, take = 0;
      for (let i = 0; i < NL; i++) { const a = P0 * out / NL * (.3 + r() * 1.4) * swing, b = B.E * inn / NL * (.3 + r() * 1.4) * ef / swing * (1 - .08 * G.gear.weapons); hit += a * sc; take += b * sc; lanes.push({ w: a >= b ? 1 : 0, a: +a.toFixed(2), b: +b.toFixed(2) }); }
      B.EH -= hit; if (B.round === 1 && P0 < B.E * 2.5) B.EH = Math.max(B.EH, B.EH0 * .3); B.mods = { out: 1, inn: 1 }; // no one is broken by the first clash unless badly outmatched
      let pts = take / 5 * (B.beast ? 1.25 : 1) * (1 - .15 * G.gear.armour); let h = 0, died = 0;
      while (pts > 0) { if (pts < 1 && r() > pts) break; pts -= 1; const pool = fighters(); if (!pool.length) break; const m = pick(pool);
        if (m.wound === 0) { m.wound = 1; h++; } else if (r() < .45 - .1 * G.gear.surgeon) { G.men = G.men.filter(x => x !== m); B.dead.push(m.name); markFallen(B, m); died++; } else { m.wound = 2; h++; } }
      B.hurt += h;
      // a line can break all at once: theirs when they are losing badly, yours when this round cost you dearly
      const won = lanes.filter(l => l.w).length; let rout = null;
      if (B.EH > 0 && B.EH / B.EH0 < .5 && won >= 5 && r() < .3) { B.EH = 0; rout = 'them'; }
      else if (fighters().length && (died + h) >= Math.max(2, fighters().length * .35) && won <= 2 && r() < .3) { B.routed = true; rout = 'us'; }
      if (!rout && r() < .05 && !B.beast) { B.EH *= .75; rout = 'leader'; }
      (B.rlog = B.rlog || []).push({ r: B.round, order: B.order || 'hold', lanes, hurt: h, died, ef: +(Math.max(0, B.EH / B.EH0)).toFixed(2), rout, P: Math.round(power() + B.ally) });
      const left = Math.max(0, B.EH / B.EH0);
      B.log.push(`${ROUNDLINE[B.ctx][Math.min(5, B.round - 1)]} You ${hit > take ? 'gave more than you took' : 'took more than you gave'}. ${lossLine(died, h)}${foeState(B.foe, left)}${rout === 'them' ? ' Their line breaks, and they run.' : rout === 'us' ? ' Your line breaks. The men turn and run.' : rout === 'leader' ? ' Their leader goes down, and their line wavers.' : ''}`);
    }
    function cast(B, what) { B.spells--; B.cast = what; B.castR = true; const ms = mages(); const m = ms.length ? ms[Math.floor(r() * ms.length)] : null;
      B.log.push(what === 'fire' ? `${m ? m.name : 'The firestone'} calls down fire.` : what === 'ward' ? `${m ? m.name : 'Someone'} raises a ward over the line.` : `${m ? m.name : 'Someone'} speaks a word of dread.`);
      if (m && r() < .25) { if (B.L && B.L.capturing) { B.L.toll = m.id; B.log.push(`The working takes its toll on ${m.name}.`); return; } m.wound = Math.min(2, m.wound + 1); B.log.push(`The working takes its toll: ${m.name} is ${m.wound === 2 ? 'badly hurt' : 'hurt'} by it.`); } }
    function round() {
      if (LEGACY) return roundOld();
      const B = G.battle; B.round++;
      const sc = 3 / B.rounds; const out = B.mods.out * (B.round === 1 && has('archer') ? 1.15 : 1) * (B.blessed ? 1.1 : 1), inn = B.mods.inn;
      const n0 = fighters().length; const res = fieldRound(B, out, inn, sc); B.mods = { out: 1, inn: 1 };
      const h = res.h, died = res.died, rout = res.rout; B.hurt += h;
      (B.rlog = B.rlog || []).push({ r: B.round, order: B.order || 'hold', hurt: h, died, ef: +(Math.max(0, B.EH / B.EH0)).toFixed(2), rout, P: Math.round(power() + B.ally) });
      const left = Math.max(0, B.EH / B.EH0), gave = res.hit / B.EH0, took = (h + died * 2) / Math.max(1, n0 * 2);
      B.log.push(`${ROUNDLINE[B.ctx][Math.min(5, B.round - 1)]} You ${gave >= took ? 'gave more than you took' : 'took more than you gave'}. ${lossLine(died, h)}${foeState(B.foe, left)}${rout === 'them' ? ' Their line breaks, and they run.' : rout === 'us' ? ' Your line breaks. The men turn and run.' : rout === 'leader' ? ' Their leader goes down, and their line wavers.' : ''}`);
    }
    const lost = () => fighters().length === 0 || power() + G.battle.ally * (G.battle.allyMul ?? 1) < G.battle.P0 * .4;
    function stepBattle() {
      const B = G.battle; if (B.end) return finish(B.end);
      round();
      if (B.EH <= 0) return finish('win'); if (B.routed || lost()) return finish('loss');
      if (B.round >= B.rounds) return finish(B.EH < B.EH0 * .35 ? 'win' : B.EH < B.EH0 * .6 ? 'partial' : 'loss');
      B.opts = midChoices(B); G.state = 'turning';
    }
    function choose(k) {
      const B = G.battle;
      if (G.state === 'prebattle') { const o = OPEN[B.ctx](B).find(x => x.k === k && B.opts.some(y => y.k === k)); if (!o) return; B.order = k; B.log.push(`Your order: ${o.t}.`); o.go(); if (callsFits(B) && !B.end) return callsStart(B); if (RV >= 2 && !LEGACY && !B.end) return liveStart(B, k); return stepBattle(); }
      if (k === 'pull') { B.log.push('You pull the company back out of the fight.'); return finish(B.EH < B.EH0 * .5 ? 'partial' : 'withdrew'); }
      const m = MID.find(x => x.k === k && B.opts.some(o => o.k === k)); if (!m) return; B.order = k; B.log.push(`Your order: ${m.t}.`); m.go(B); stepBattle();
    }
    const payF0 = res => ({ win: 1, yield: 1, partial: .5, loss: 0, withdrew: 0 })[res] || 0;
    function finish(res) {
      if (G.battle.logAt == null || G.battle.logAt > G.battle.log.length) G.battle.logAt = G.battle.log.length;   /* what comes after this is the outcome, shown on the result screens; before it, the fight */
      if (res === 'win' || res === 'yield') { if (!stillThere(G.battle.c)) { G.battle.log.push('Someone had already finished it before you; no one pays twice.'); res = 'withdrew'; G.battle.shame = 0; } }
      const B = G.battle, c = B.c, f = pf$(), cp = capP(); const emp = c.employer && W.factions[c.employer]; const coin0 = f.coin; /* to say in the news what the job brought in */
      B.result = res; G.state = 'result'; B.opts = null; if (!c.encMid && (!['garrison', 'escort', 'smuggle'].includes(c.kind) || res === 'loss')) storyJobEnd(c, res);
      if (RV >= 3) { nemAfter(B, c, res); takePris(B, c, res); pairsAfterFight(B); }
      if (!c.encMid && !c.road && !['revenge', 'escort', 'smuggle'].includes(c.kind)) repJob(c, payF0(res) > 0);
      const rout0 = B.dead.length;
      if (res === 'loss') for (const m of G.men.filter(x => x.wound >= 2)) if (r() < (RV >= 12 && m.uq != null ? .15 : .3)) { G.men = G.men.filter(x => x !== m); B.dead.push(m.name); markFallen(B, m); }
      if (RV >= 26 && !LEGACY && B.dead.length > rout0) { const lost = B.dead.slice(rout0); B.log.push(`In the rout, ${andList(lost)} ${lost.length === 1 ? 'was too badly hurt to get away and was' : 'were too badly hurt to get away and were'} left behind.`); }   /* the tally line counts only the fighting, so these deaths need saying */
      const upN = []; for (const m of fighters()) { m.battles++; if (res !== 'withdrew' && res !== 'yield') { m.xp += 1 + (res === 'win' && B.E / Math.max(1, B.P0) > .8 ? 1 : 0); if (m.xp >= m.lvl * 3 && m.lvl < 5) { m.xp = 0; m.lvl++; if (RV >= 3) upN.push(`${m.name} (level ${m.lvl})`); else B.log.push(`${m.name} has grown into a better soldier (level ${m.lvl}).`); } } } if (upN.length) B.log.push(upN.length === 1 ? `${upN[0].replace(' (', ' has grown into a better soldier (')}.` : `Grown into better soldiers: ${upN.join(', ')}.`);
      const payF = { win: 1, yield: 1, partial: .5, loss: 0, withdrew: 0 }[res]; tally18(B, c, res); if (RV >= 10 && !LEGACY && res === 'withdrew' && !c.own && !c.self) refundAdv(c, 'You turned back.'); if (RV >= 12 && !LEGACY && c.uqFight) uqAfterFight(B, res);
      if (c.encMid) { purge(); G.morale = Math.max(clamp(G.morale - 4 * B.dead.length + (payF ? 2 : -6), 0, 100), 10 * G.gear.banner); if (B.dead.length) B.log.push(`Fallen: ${B.dead.join(', ')}.`); if (B.capDied && cp) A.kill(cp, 'battle'); return; }
      if (c.road && c.kind !== 'escort') {
        if (payF) { const c2 = Math.round(B.E * 20); f.coin += c2; fame(1); G.morale = clamp(G.morale + 4, 0, 100); B.log.push(c.enemy === 'beast' ? `You drove it off; its hide and teeth fetch ${money(c2)}.` : `You beat them off and took ${money(c2)} from them.`); if (c.beastId != null && res === 'win') { const b = W.beasts.find(b => b.id === c.beastId); if (b && !b.dead && A.EXT.slainBeast) A.EXT.slainBeast(b, cp); } }
        else if (res === 'loss') { G.morale = clamp(G.morale - 8, 0, 100); B.log.push('You got clear, battered.'); }
        else { for (const m of G.men.filter(() => r() < .15)) if (m.wound < 2) m.wound++; }
      } else if (c.kind === 'collect') { const d = (G.dues || []).find(x => x.id === c.due), fc = W.factions[c.foeFac];
        if (payF && d && fc) { const take = Math.round(Math.min(d.amt * 1.2 * payF, Math.max(0, fc.coin))); fc.coin -= take; f.coin += take; book(take, 'Debts taken by force', d.who); const wasLawful = RV >= 10 ? !!d.lawful : true; if (take < d.amt - 1) { d.amt -= take; d.how = null; d.lawful = true; d.pend = 'later'; d.askT = G.T + Math.round(SEASON_DAYS / 2); B.log.push(take ? `You took ${money(take)} from ${d.who}; they have no more. They still owe ${money(d.amt)}.` : `${cap1(d.who)} have nothing left to take. They still owe ${money(d.amt)}.`); } else { G.dues = G.dues.filter(x => x !== d); B.log.push(`You took ${money(take)} from ${d.who}.`); } if (!wasLawful) { fame(-2); for (const o of Object.values(W.factions)) if (o !== fc && !o.gone && r() < .15) A.L(o.name, FN).trust -= .3; } else fame(2); deed(`${cname} took what ${d.who} owed them by force.`, 2); }
        else if (d) { d.how = null; d.pend = 'later'; d.askT = G.T + Math.round(SEASON_DAYS / 2); fame(-2); B.log.push(`${cap1(d.who)} keep their coin, and laugh about it.`); }
      } else if (c.kind === 'collectors') { const L = (G.loans || []).find(x => x.id === c.loan);
        if (payF) { if (L) { L.beaten = (L.beaten || 0) + 1; if (L.beaten >= 2) { G.loans = G.loans.filter(x => x !== L); B.log.push(`The collectors are beaten off again. The moneylender at ${L.from} writes the debt off, and no moneylender will lend to you again.`); } else { L.collectT = G.T + SEASON_DAYS; B.log.push('The collectors are beaten off. They will be back.'); } } }
        else if (L) { const take = Math.round(Math.min(f.coin, L.amt)); f.coin -= take; L.amt -= take; book(-take, 'Taken by debt collectors', L.from); if (L.amt <= 0) G.loans = G.loans.filter(x => x !== L); else L.collectT = G.T + SEASON_DAYS; B.log.push(`The collectors take ${money(take)} from your camp.`); }
      } else if (c.kind === 'revenge' && c.party) { const w = (G.parties || []).find(x => x.id === c.party);
        if (payF) { if (w) w.done = true; G.parties = (G.parties || []).filter(x => !x.done); fame(3); notoAdd(FN, 0, 3); if (w) { A.L(w.fac, FN).griev += 3; if (w.foe !== FN) { A.L(w.foe, FN).trust += 1.5; warmFaction(w.foe, 3); B.log.push(`The war party is broken before it reaches ${w.town}. ${cap1(w.foe)} will hear who saved their town.`); } else B.log.push(`The war party is broken before it reaches ${w.town}. Your town is safe.`); if (pf$().liege === w.fac) breach(w.fac, `fell on a war party of your own liege`); } }
        else { if (w) A.L(w.fac, FN).griev += 1; B.log.push('The riders beat you off and ride on.'); }
      } else if (c.kind === 'revenge' && c.agents) { const m = (W.menaces || []).find(x => x.id === c.agents); const p = P(c.agents);
        if (payF) { fame(2); G.morale = clamp(G.morale + 6, 0, 100); notoAdd(FN, 0, 4); if (p) p.retainers = Math.max(0, (p.retainers || 0) - 4); (G.mHit = G.mHit || {})[c.agents] = G.T; B.log.push(`The men of ${p ? fullN(p) : 'the outlaw'} are beaten off. Fewer of them will come next time.`); }
        else { const lose = Math.round(f.coin * .2); f.coin -= lose; G.morale = clamp(G.morale - 10, 0, 100); B.log.push(`They take ${money(lose)} from your camp before they go.`); }
      } else if (c.kind === 'revenge') {
        if (c.coal) { const cl = (G.coals || []).find(x => x.id === c.coal); if (cl && cl.live) { if (payF) { cl.coh -= .5; B.log.push('The league\'s host is broken. Its houses blame each other for it.'); } else B.log.push('The league\'s host has beaten you. Its houses grow bolder.'); } }
        if (payF) { fame((1 + Math.sqrt(B.E)) * clamp(B.E / Math.max(1, B.P0), .3, 1.5)); G.morale = clamp(G.morale + 6, 0, 100); A.L(c.foeFac, FN).griev = Math.max(0, A.L(c.foeFac, FN).griev - 2); B.log.push(`The men of ${c.foeFac} are beaten off.`); deed(`${cname} beat off men sent by ${c.foeFac} to punish them.`, 3); }
        else { const lose = Math.round(f.coin * .3); f.coin -= lose; if (W.factions[c.foeFac]) W.factions[c.foeFac].coin += lose; G.morale = clamp(G.morale - 12, 0, 100); fame(-3); B.log.push(`They take ${money(lose)} from your camp before they go.`); A.L(c.foeFac, FN).griev = Math.max(0, A.L(c.foeFac, FN).griev - 3); }
      } else if (c.kind === 'escort') {
        if (payF) { B.log.push('The carts roll on.'); fame(2); }
        else { const cj = RV >= 17 && G.job && G.job.caravan ? G.job : null; B.log.push(cj && cj.paidSoFar ? `The carts are lost. You keep the ${money(cj.paidSoFar)} paid at the stops, but there is no bonus.` : 'The carts are lost. No one pays for lost carts.'); fame(-2); if (emp) A.L(emp.name, FN).trust -= .3; else if (cj && W.factions[cj.employer]) A.L(cj.employer, FN).trust -= .3; G.job = null; G.dest = null; }
      } else if (c.kind === 'garrison') {
        if (payF) { G.morale = clamp(G.morale + 6, 0, 100); fame(2 + Math.sqrt(B.E)); if (res === 'win' || res === 'yield') consequences(c, res); B.log.push('The walls held. You will be paid when the month is out.'); }
        else { fame(-(B.shame || 3)); if (emp) A.L(emp.name, FN).trust -= .6; B.log.push(res === 'loss' ? 'They broke in and plundered the town. No pay for that.' : 'No pay for walls you left.'); }
      } else if (payF > 0) {
        payOut(c, emp, B.talked ? payF * .8 : payF); if (B.talked) B.log.push('They gave in without a fight, so there is nothing to strip from the field.'); G.morale = clamp(G.morale + (res === 'partial' ? 2 : 8), 0, 100); fame((1 + Math.sqrt(B.E)) * payF * (c.kind === 'raid' ? .5 : 1) * clamp(B.E / Math.max(1, B.P0), .2, 1.5)); // easy work earns little name
        if (res === 'win' || res === 'yield') consequences(c, res);
        else if (c.kind === 'raid' && B.keepLoot) consequences(c, 'partial');
        else if (c.kind === 'delve' && B.keepLoot) lootSite(G.sites.find(x => x.id === c.site), true);
        if (res === 'partial' && (c.kind === 'menace' || c.kind === 'bounty')) B.log.push('Your quarry got away. You are paid for the men you broke, not for the job.');
        if (c.jobBeats && !c.encMid) G.debrief = { c, res, dead: (B.dead || []).slice(), talked: !!B.talked, foe: B.foe };
        if (RV >= 3 && !c.encMid) tellTale(c, res, B);
        if (G.job === c) { G.job = null; G.dest = null; }
      } else if (res === 'loss') { G.morale = clamp(G.morale - 12, 0, 100); fame(-3); B.log.push('The company breaks and falls back. No pay.'); if (emp && !c.own) A.L(emp.name, FN).trust -= .5; if (c.kind === 'menace') { const m = W.menaces.find(m => m.id === c.menace); if (m) m.wins = (m.wins || 0) + 1; } if (G.job === c) { G.job = null; G.dest = null; } }
      else { fame(-(B.shame || 2)); if (emp && !c.own) A.L(emp.name, FN).trust -= .3; if (G.job === c) { G.job = null; G.dest = null; } }
      purge(); G.morale = Math.max(clamp(G.morale - 4 * B.dead.length, 0, 100), 10 * G.gear.banner);
      if (B.dead.length) B.log.push(`Fallen: ${B.dead.join(', ')}.`);
      if (B.capDied && cp) A.kill(cp, 'battle');
      const pre = { win: 'the company won', yield: 'the other side gave in without much of a fight', partial: 'the job was half done', loss: 'the company lost', withdrew: c.road ? 'the company got clear' : 'the company walked away from the fight' }[res];
      if (c.jobBeats && !G.enc) chronAdd(c.title, !!payF, (c.story || []).concat([`The company fought ${theFoe(B.foe)} and ${FOUGHTW[res] || 'saw it through'}.${B.dead.length ? ` ${andList(B.dead)} fell.` : ''}`]), []);
      const gain = Math.round(pf$().coin - coin0), paidJob = payWant(c) > 0 && !c.own && !c.self && !c.road && !['garrison', 'escort', 'smuggle', 'revenge'].includes(c.kind);
      const gainT = gain > 0 ? ` The company came away with ${money(gain)}.` : gain < 0 ? ` It cost the company ${money(-gain)}.` : paidJob && (res === 'win' || res === 'yield' || res === 'partial') ? ' No coin came of it.' : '';
      feed(`${c.title}: ${pre}.${gainT}${B.dead.length ? ` ${cap1(numW(B.dead.length))} of your men fell.` : ''}`, res === 'win' || res === 'yield' ? 'good' : res === 'loss' ? 'bad' : 'company');
    }
    function payOut(c, emp, k) { const f = pf$(); jobDone18(); noteDealt(c); if (c.guild) { const want = Math.round(c.gpay * k), pay = guildPay(c, k); G.battle.log.push(guildPaidLine(c, pay, want)); return; } if (c.kind === 'debt') { G.deeds++; return; } late18(c); if (c.own || c.self) { if (c.own) G.battle.log.push('Your own people cheer you home.'); G.deeds++; return; }
      const adv = RV >= 9 && c.advPaid ? (c.adv || 0) : 0, want = Math.max(0, Math.round(c.pay * k) - adv); let pay = want; if (emp) { pay = Math.min(pay, Math.max(0, emp.coin)); emp.coin -= pay; A.L(emp.name, FN).trust += .6 * k; warmHouse(P(c.giver) || P(emp.leader), 1.5 * k); } f.coin += pay;
      if (RV >= 9 && !LEGACY) { book(pay, 'Pay for jobs', emp ? emp.name : c.employer); payer(emp ? emp.name : c.employer, want + adv + (c.wantSoFar || 0), pay + adv + (c.paidSoFar || 0)); if (emp && pay < want - 1) { shortPaid(c, emp, want - pay); G.battle.log.push(`${cap1(emp.name)} paid ${money(pay)}${adv ? ` on top of the ${money(adv)} paid up front` : ''}. They owe you ${money(want - pay)} more.`); G.deeds++; return; } }
      G.battle.log.push(pay > 0 ? `Paid ${money(pay)}.${adv ? ` (${money(adv)} was paid up front.)` : ''}` : 'They had nothing left to pay you with.'); G.deeds++; }
    function late18(c) { if (RV >= 18 && !LEGACY && c.by && G.T + (RV >= 19 ? c.lateDays || 0 : 0) > c.by && !c.lateDone) { c.lateDone = 1; c.pay = Math.round(c.pay * .6); fame(-2); feed(c.kind === 'rescue' ? `You came late. The ones you were sent for paid for every day of it, and ${c.employer || 'the employer'} pays less.` : c.kind === 'beast' ? `You came late. The beast had struck again before you found it, and ${c.employer || 'the employer'} pays less.` : `You came late. The trail had gone cold and ${c.employer || 'the employer'} pays less for the long wait.`, 'bad'); } }
    function payOutQuiet9(c, emp, f) { jobDone18(); noteDealt(c); late18(c);
      const adv = c.advPaid ? (c.adv || 0) : 0, want = Math.max(0, Math.round(c.pay) - adv); let pay = want; if (emp) { pay = Math.min(pay, Math.max(0, emp.coin)); emp.coin -= pay; A.L(emp.name, FN).trust += .4; warmHouse(P(c.giver) || P(emp.leader), 1); } f.coin += pay; if (r() < .5) fame(1); G.deeds++; G.morale = clamp(G.morale + 3, 0, 100);
      book(pay, 'Pay for jobs', emp ? emp.name : c.employer); payer(emp ? emp.name : c.employer, want + adv + (c.wantSoFar || 0), pay + adv + (c.paidSoFar || 0)); if (emp && pay < want - 1) { shortPaid(c, emp, want - pay); feed(`${cap1(emp.name)} paid ${money(pay)} and owe you ${money(want - pay)} more.`, 'bad'); } return pay; }
    function refundAdv(c, why) { if (RV < 9 || LEGACY || !c || !c.advPaid || !c.adv) return; const emp = W.factions[c.employer], f = pf$(), a = Math.min(c.adv, Math.max(0, f.coin)); f.coin -= a; if (emp) emp.coin += a; book(-a, 'Pay up front, given back', c.employer); c.advPaid = false;
      if (a < c.adv - 1 && emp) { A.L(emp.name, FN).trust -= 1; feed(`${why} You could give back only ${money(a)} of the ${money(c.adv)} paid up front. ${cap1(emp.name)} will remember.`, 'bad'); } else feed(`${why} You hand back to ${c.employer} the ${money(a)} they paid up front.`, 'company'); }
    function payer(name, promised, paid) { if (!name) return; const P0 = G.payers = G.payers || {}; const e = P0[name] = P0[name] || { jobs: 0, promised: 0, paid: 0 }; e.jobs++; e.promised += Math.round(promised); e.paid += Math.round(paid); }
    /* rules 9: an employer who pays short owes the rest; the captain chooses what to do about it */
    function shortPaid(c, emp, amt) { if (c.caravan) { const d0 = (G.dues || []).find(d => d.cv === c.id && !d.how); if (d0) { d0.amt += Math.round(amt); return; } }   // rules 17: one debt per caravan, however many stops fall short
      const d = { ...(c.caravan ? { cv: c.id } : {}), id: 'D' + G.nid++, who: emp.name, amt: Math.round(amt), job: c.title, T: G.T, how: null, miss: 0 }; (G.dues = G.dues || []).push(d);
      d.pend = 'first'; }   /* asked about once the company is back in camp */
    function dueChoose(id, how) { const d = (G.dues || []).find(x => x.id === id); if (!d) return; const fc = W.factions[d.who], f = pf$(), nm = cap1(d.who);
      const close = () => { G.dues = G.dues.filter(x => x !== d); };
      if (!fc || fc.gone) { close(); feed(`${nm} are no more. What they owed you is lost.`, 'bad'); return; }
      if (how === 'plan') { d.how = 'plan'; d.per = Math.max(50, Math.round(d.amt / 4)); feed(`${nm} will pay ${money(d.per)} each season until the ${money(d.amt)} is paid.`, 'company'); return; }
      if (how === 'goods') { const v = Math.round(Math.min(d.amt * .7, Math.max(0, fc.coin) + d.amt * .2)); fc.coin -= Math.min(Math.max(0, fc.coin), v); f.coin += v; book(v, 'Goods taken for a debt', d.who); if (d.amt >= 600) toStores({ t: 'w', v: Math.min(3, 1 + Math.floor(d.amt / 1500)) }, d.who); feed(`${nm} hand over cloth, grain and gear${d.amt >= 600 ? ', and a good weapon for the stores' : ''}. It fetches ${money(v)}.`, 'company'); A.L(d.who, FN).trust += .3; close(); return; }
      if (how === 'forgive') { warmHouse(P(fc.leader), 3); A.L(d.who, FN).trust += 1.5; fame(2); feed(`You let ${d.who} keep the ${money(d.amt)}. Word goes round that ${cname} deal fairly.`, 'good'); close(); return; }
      if (how === 'arb') { const fee = Math.max(20, Math.round(d.amt * .05)); if (f.coin < fee) { feed(`You cannot pay the arbiter's fee of ${money(fee)}. You will have to settle this another way.`, 'bad'); d.how = null; d.pend = 'later'; d.askT = G.T + 7; return; } f.coin -= fee; book(-fee, 'Arbiter fees', d.who); d.how = 'arb'; d.at = G.T + 10 + Math.floor(r() * 10); feed(`You put the matter of the ${money(d.amt)} before an arbiter. A ruling will come in a week or two.`, 'company'); return; }
      if (how === 'force') { if (G.state !== 'camp') { d.pend = 'later'; d.askT = G.T; return; } d.how = 'force'; const E = Math.max(4, Math.round(Math.sqrt(fc.str || 40) * 1.4)); A.L(d.who, FN).griev += 2; warmHouse(P(fc.leader), -4); feed(`You go to take what ${d.who} owe you. Their men are waiting.`, 'bad');
        return startBattle({ kind: 'collect', title: `Collect what ${d.who.replace(/^the /, '')} owe`, enemy: 'men', E, place: G.at, foeFac: d.who, due: d.id, pay: 0 }, `the men of ${d.who}`); } }
    const dueEvent = d => ({ kind: 'short', title: d.pend === 'first' ? `${cap1(d.who)} paid short` : `${cap1(d.who)} still owe you`, text: `${cap1(d.who)} owe you ${money(d.amt)} for the job “${d.job || 'past work'}”. What do you do?`, choices: [
      { label: 'Agree a payment plan', due: d.id, how: 'plan' }, { label: `Take goods instead (about ${money(Math.round(d.amt * .7))})`, due: d.id, how: 'goods' }, { label: 'Take it to an arbiter', due: d.id, how: 'arb' }, { label: 'Forgive it', due: d.id, how: 'forgive' }, { label: 'Take it by force', due: d.id, how: 'force' }] });
    /* each season: plans are paid or missed; arbiters rule; loans grow */
    function duesTick() { if (RV < 9 || LEGACY) return; const f = pf$();
      for (const d of [...(G.dues || [])]) { const fc = W.factions[d.who]; if (!fc || fc.gone) { G.dues = G.dues.filter(x => x !== d); continue; }
        if (d.how === 'plan' && G.day === 0) { const pay = Math.min(d.amt, d.per, Math.max(0, Math.round(fc.coin * .4))); if (pay >= Math.min(d.amt, d.per) * .99) { fc.coin -= pay; f.coin += pay; d.amt -= pay; book(pay, 'Debts paid to you', d.who); payer(d.who, 0, pay); if (d.amt <= 0) { G.dues = G.dues.filter(x => x !== d); feed(`${cap1(d.who)} have paid off what they owed you.`, 'good'); A.L(d.who, FN).trust += .5; } else feed(`${cap1(d.who)} paid ${money(pay)} of what they owe. ${money(d.amt)} left.`, 'company'); }
          else { d.miss++; feed(`${cap1(d.who)} missed a payment. They still owe ${money(d.amt)}.`, 'bad'); if (d.miss >= 2) { d.how = null; d.miss = 0; d.pend = 'later'; d.askT = G.T; } } }
        if (d.how === 'arb' && d.at && G.T >= d.at) { const odds = clamp(.72 + Math.min(G.renown, 300) / 1500 - (A.L(d.who, FN).griev || 0) * .02, .45, .92);
          if (r() < odds) { const comply = fc.coin >= d.amt ? 1 : fc.coin >= d.amt * .5 ? .5 : 0;
            if (comply >= 1) { fc.coin -= d.amt; f.coin += d.amt; book(d.amt, 'Debts paid to you', d.who); payer(d.who, 0, d.amt); feed(`The arbiter ruled for you. ${cap1(d.who)} paid the ${money(d.amt)} in full.`, 'good'); G.dues = G.dues.filter(x => x !== d); }
            else if (comply > 0) { const h = Math.round(d.amt / 2); fc.coin -= h; f.coin += h; d.amt -= h; book(h, 'Debts paid to you', d.who); d.how = 'plan'; d.per = Math.max(50, Math.round(d.amt / 3)); feed(`The arbiter ruled for you. ${cap1(d.who)} paid half now, ${money(h)}, and the rest in seasons.`, 'good'); }
            else { d.how = null; d.lawful = true; feed(`The arbiter ruled for you, but ${d.who} will not or cannot pay. No one will blame you now for taking it.`, 'company'); d.pend = 'later'; d.askT = G.T; } }
          else { feed(`The arbiter ruled against you: the work was not done as agreed. ${cap1(d.who)} owe you nothing.`, 'bad'); G.dues = G.dues.filter(x => x !== d); } } }
      for (const L of [...(G.loans || [])]) { if (G.day === 0 && (RV < 10 || G.T > L.due)) { L.amt = Math.round(L.amt * (1 + L.rate)); }
        loanDue(L); } }
    function loanDue(L) { {
        if (G.T >= L.due && !L.late) { L.late = true; G.events.push({ kind: 'loan', title: `The ${L.from} moneylender wants paying`, text: `Your loan from the moneylender at ${L.from} has come due: ${money(L.amt)}${RV >= 10 ? '' : ' with interest'}.`, choices: [
          { label: `Pay it (${money(L.amt)})`, loan: L.id, how: 'pay' }, { label: `Pay a third and beg a season more (${money(Math.round(L.amt / 3))})`, loan: L.id, how: 'part' }, { label: 'Refuse (they will send men)', loan: L.id, how: 'refuse' }] }); } } }
    /* rules 9: moneylenders lend at interest; they want it back */
    const lenderAt = pn => RV >= 9 && !LEGACY && pn && W.places[pn] && (W.places[pn].size || 0) >= 2;
    const loanCap = () => Math.round((600 + Math.min(G.renown || 0, 400) * 12) * (G.badDebtor ? 0 : 1));
    function borrow(amt) { if (!lenderAt(G.at) || G.state !== 'camp') return; amt = Math.round(+amt || 0); const owing = (G.loans || []).reduce((s, L) => s + L.amt, 0); if (amt <= 0 || owing + amt > loanCap()) return;
      (G.loans = G.loans || []).push({ id: 'Ln' + G.nid++, from: G.at, amt: Math.round(amt * (RV >= 10 ? 1.2 : 1.1)), lent: amt, rate: .1, due: G.T + SEASON_DAYS * 2, late: false }); pf$().coin += amt; book(amt, 'Loans taken', G.at); feed(`The moneylender at ${G.at} lends you ${money(amt)}. You owe ${money(Math.round(amt * (RV >= 10 ? 1.2 : 1.1)))}${RV >= 10 ? ', due in two seasons. Late, it grows by a tenth each season.' : ', and a tenth more each season. It is due in two seasons.'}`, 'company'); }
    function repay(id, amt) { const L = (G.loans || []).find(x => x.id === id); if (!L || G.state !== 'camp') return; const f = pf$(); amt = Math.min(L.amt, Math.round(+amt || L.amt), Math.max(0, Math.floor(f.coin))); if (amt <= 0) return; f.coin -= amt; L.amt -= amt; book(-amt, 'Loans repaid', L.from);
      if (L.amt <= 0) { G.loans = G.loans.filter(x => x !== L); feed(`You paid off the moneylender at ${L.from}.`, 'good'); } else feed(`You paid the moneylender at ${L.from} ${money(amt)}. ${money(L.amt)} still owed.`, 'company'); }
    function loanChoose(id, how) { const L = (G.loans || []).find(x => x.id === id); if (!L) return; const f = pf$();
      if (RV >= 10 && ((how === 'pay' && f.coin < L.amt) || (how === 'part' && f.coin < Math.round(L.amt / 3)))) { feed(`You do not have ${money(how === 'pay' ? L.amt : Math.round(L.amt / 3))}. Choose again.`, 'bad'); L.late = false; L.due = G.T; loanDue(L); return; }
      if (how === 'pay') { if (f.coin >= L.amt) { f.coin -= L.amt; book(-L.amt, 'Loans repaid', L.from); G.loans = G.loans.filter(x => x !== L); feed(`You paid off the moneylender at ${L.from}.`, 'good'); return; } how = 'part'; }
      if (how === 'part') { const p = Math.round(L.amt / 3); if (f.coin >= p) { f.coin -= p; L.amt -= p; book(-p, 'Loans repaid', L.from); L.due = G.T + SEASON_DAYS; L.late = false; L.rate = .15; feed(`The moneylender takes ${money(p)} and gives you one more season, at a harder rate.`, 'company'); return; } how = 'refuse'; }
      G.badDebtor = true; fame(-4); feed(`You did not pay the moneylender at ${L.from}. Word goes round the moneylenders. They will send men.`, 'bad'); L.collectT = G.T + 5 + Math.floor(r() * 15); }
    function collectorsTick() { if (RV < 9 || LEGACY || G.state !== 'camp' || G.battle) return; const L = (G.loans || []).find(x => x.collectT && G.T >= x.collectT); if (!L) return; L.collectT = null;
      startBattle({ kind: 'collectors', title: `Debt collectors from ${L.from}`, enemy: 'men', E: Math.max(5, Math.round(L.amt / 180)), place: G.at, loan: L.id, pay: 0 }, 'hired debt collectors'); }

    const guildPaidLine = (c, pay, want) => pay >= want - 1 ? `${cap1(c.guild)} paid ${money(pay)}.` : `${pay > 0 ? `${cap1(c.guild)} paid ${money(pay)} of the ${money(want)} they promised. That was all the coin they had.` : `${cap1(c.guild)} had no coin left to pay the ${money(want)} they promised.`}${RV >= 4 ? (pay > 0 ? ' They will send the rest when their purse fills.' : ' They will send it when their purse fills.') : ''}`;
    function guildPay(c, k) { const gd = guilds().find(x => x.name === c.guild); const want = Math.round(c.gpay * k); let pay = want; if (gd) { pay = Math.min(pay, Math.max(0, gpurse(gd))); gd.coin -= pay; if (RV >= 4 && pay < want) gd.owes = (gd.owes || 0) + (want - pay); } pf$().coin += pay; if (RV >= 9 && !LEGACY) { book(pay, 'Pay for jobs', c.guild); payer(c.guild, want, pay); } gwarm(gd, 1.5 * k); fame(k * 1); G.deeds++; return pay; }
    function settleDebt(c, quiet) { const d = W.factions[c.debtor]; const l = (W.loans || []).find(x => x.id === c.loan); const paid = Math.round(Math.min(l ? l.amount : 0, Math.max(0, d.coin)));
      if (l) { l.amount -= paid; if (l.amount <= 0) l.open = false; } d.coin -= paid; const cut = Math.round(paid * .15); pf$().coin += cut; A.L(c.debtor, FN).griev += quiet ? 1 : 2; warmFaction(c.debtor, quiet ? -1 : -2); G.deeds++; fame(1);
      const msg = `${cap1(c.debtor)} paid ${money(paid)} of what they owed ${c.lender}${quiet ? ' rather than fight' : ''}. Your cut: ${money(cut)}.`; if (G.battle) G.battle.log.push(msg); else feed(msg, 'good'); G.job = null; G.dest = null; }
    function payOutQuiet(c) { const emp = W.factions[c.employer]; const f = pf$(); if (RV >= 9 && !LEGACY) return payOutQuiet9(c, emp, f); let pay = c.pay; if (emp) { pay = Math.min(pay, Math.max(0, emp.coin)); emp.coin -= pay; A.L(emp.name, FN).trust += .4; warmHouse(P(c.giver) || P(emp.leader), 1); } f.coin += pay; if (r() < .5) fame(1); G.deeds++; G.morale = clamp(G.morale + 3, 0, 100); return pay; }
    function consequences(c, res) { owDeed(c, res); r26Deed(c, res); fwDone(c, res); if (c.grp && (res === 'win' || res === 'yield')) { const g = GRP().find(x => x.id === c.grp); if (g) { gst(g).stance = 'gone'; fame(3); note('pl', g.name, `The company broke ${g.name}.`); } }
      const cp = capP(), B = G.battle; const cn = fullN(cp) + ' of ' + cname;
      if (c.kind === 'beast' && B && B.beastFled) { const b = W.beasts.find(b => b.id === c.beast); deed(`${cn} drove off ${b ? (b.name || b.kind) : 'a beast'} near ${c.place}${c.own ? '' : ', paid by ' + c.employer}. It got away, wounded.`, 3); }
      else if (c.kind === 'beast') { const b = W.beasts.find(b => b.id === c.beast); if (b && !b.dead) { if (A.EXT.slainBeast) A.EXT.slainBeast(b, cp); else b.dead = W.year; }
        deed(`${cn} slew ${b ? (b.name || b.kind) : 'a beast'} near ${c.place}${c.own ? '' : ', paid by ' + c.employer}.`, b && b.tier !== 'lesser' ? 5 : 3); if (b && b.tier !== 'lesser') G.milestones.greatBeast = G.milestones.greatBeast || when(); }
      if (c.kind === 'menace' || c.kind === 'bounty') { const p = P(c.menace || c.target); const m = c.menace && W.menaces.find(m => m.id === c.menace);
        if (p && !p.died) { if (res === 'yield') { if (m && A.EXT.menaceEnd) A.EXT.menaceEnd(m, 'caught', p, false); p.outlaw = false; if (c.employer && W.factions[c.employer]) { p.captive = { forId: null, by: c.employer, holder: null, since: W.year * 4 + W.season, ransom: Math.round(7 * 300) }; if (W.captives && !W.captives.includes(p.id)) W.captives.push(p.id); } deed(`${cn} took ${fullN(p)} alive near ${c.place}${c.own ? '' : ' and handed them to ' + c.employer}.`, 4); }
          else { A.kill(p, cp.id); if (m && A.EXT.menaceEnd) A.EXT.menaceEnd(m, 'killed', p, false); deed(`${cn} broke the band of ${fullN(p)} near ${c.place} and killed them${c.own ? '' : ', paid by ' + c.employer}.`, 4); } } }
      if (c.kind === 'raid') { const t = W.factions[c.target]; const loot = Math.min(Math.round(c.loot * B.loot * (RV >= 10 && !LEGACY ? .55 : 1)), Math.max(0, t.coin)); t.coin -= loot; pf$().coin += loot; B.log.push(`Plunder: ${money(loot)}.`);
        if (RV >= 10 && !LEGACY) { const g = Math.round(c.loot * B.loot * .45 * (.8 + r() * .4)); pf$().coin += g; book(loot + g, 'Plunder'); B.log.push(`${pick(['Cattle and sheep driven off and sold', 'Grain, salt and seed-corn from the farm stores', 'Cloth, tools and a few good horses'])} fetch ${money(g)} more at the next market.`); if (r() < .3) { toStores({ t: r() < .5 ? 'w' : 'a', v: 1 }, c.place); B.log.push('Kit taken from the levies goes into the company stores.'); } }
        if (TC_ON()) { const t = tcHit(c.place, res === 'partial' ? 12 : 25, 30); if (t) B.log.push(`${c.place} is left with ${tcWord(t)}.`); }
        (G.raided = G.raided || {})[c.place] = G.T; (G.raidedBy = G.raidedBy || {})[c.target] = G.T; A.L(c.target, FN).griev += 3 + B.griev; warmFaction(c.target, -2.5); A.L(c.target, c.employer).griev += 1.5; deed(`${cname}, hired by ${c.employer}, raided the farms of ${c.place} (${c.target}).`, 4); }
      if (c.kind === 'relic') { const o = W.objects.find(o => o.id === c.relic); const e = W.factions[c.employer];
        if (o && e) { const old = o.holderFac; o.holderFac = e.name; o.holder = e.leader; o.place = e.places[0] || o.place; A.L(old, FN).griev += 4; warmFaction(old, -3); warmFaction(e.name, 1.5); deed(`${cname} took ${o.name} from ${old} at ${c.place} and brought it home to ${e.name}.`, 5); G.milestones.relic = G.milestones.relic || when(); } }
      if (c.kind === 'war' && W.factions[c.target]) { A.L(c.target, FN).griev += 1.2; warmFaction(c.target, -1); }
      if (c.kind === 'war' && TC_ON() && W.places[c.place] && W.places[c.place].holder === c.target) { const tt = tcHit(c.place, 30, 10); if (tt) B.log.push(`${c.place} is left with ${tcWord(tt)}.`); }
      if (c.kind === 'take' && (res === 'win' || res === 'yield')) takenEvent(c);
      if (c.kind === 'war') { const t = W.factions[c.target]; const e = W.factions[c.employer]; if (t) { const hit = Math.round(Math.min(t.coin * .1, B.E * 300)); t.coin -= hit; if (e) e.coin += Math.round(hit / 2); t.size = Math.max(50, Math.round(t.size * .97)); A.L(c.target, FN).griev += 2; A.L(c.target, c.employer).griev += 1; }
        if (c.host) { A.L(c.employer, FN).trust += 2; warmFaction(c.employer, 3); G.host = null; G.refusals = (G.refusals || []).slice(1); feed(`${cap1(c.employer)} will not forget that you came when called.`, 'good'); }
        if (c.realmWar) G.realmWins = (G.realmWins || 0) + 1; if (B.glory) fame(B.glory * 3); deed(`${cname} stood in the battle line of ${c.employer} against ${c.target} near ${c.place}, and the day was won.`, 4); G.milestones.battle = G.milestones.battle || when(); }
      if (c.kind === 'debt') settleDebt(c, false);
      if (c.kind === 'feud') { const rh = P(c.rivalHead); warmHouse(rh, -4); warmHouse(P(c.giverId), 2.5); if (rh) rh.renown = Math.max(0, (rh.renown || 0) - 1); const gh = P(c.giverId); if (gh) gh.renown = (gh.renown || 0) + 1; B.log.push(`The ${c.rivalHouse} family will know whose swords did it.`); deed(`${cname} broke the hired swords of the ${c.rivalHouse} family at ${c.place}, in the pay of the ${c.house} family.`, 3); }
      if (c.kind === 'rescue') { const v = P(c.captive); if (v && v.captive) { const fam = v.captive.fam; v.captive = null; if (W.captives) W.captives = W.captives.filter(id => id !== v.id); const home = W.factions[v.faction]; if (home && home.places[0]) v.place = home.places[0]; if (fam) { const fh = familiesOf(home).find(x => x.house === fam); if (fh && fh.head) warmHouse(P(fh.head.id), -3); } else A.L(c.target, FN).griev += 2; warmHouse(v, 4); B.log.push(`${fullN(v)} walks free.`); deed(`${cname} freed ${fullN(v)} from ${c.target} at ${c.place}.`, 4); } }
      if (c.kind === 'enforce') { const d = (W.defiances || []).find(x => x.id === c.ruling); const lf = W.factions[c.target], cf = W.factions[c.employer];
        if (d && lf && cf) { d.open = false; if (c.town && W.places[c.place].holder === lf.name) { A.giveLand(lf, cf, c.place, 'enforced'); B.log.push(`${c.place} is ${cf.name}'s now, as the arbiter said.`); deed(`${cname} took ${c.place} from ${lf.name} for ${cf.name}, as an arbiter had ruled.`, 5); }
          else { const amt = Math.min(c.amount || 0, Math.max(0, lf.coin)); lf.coin -= amt; cf.coin += amt; B.log.push(`${cap1(lf.name)} handed over ${money(amt)} to ${cf.name}.`); deed(`${cname} made ${lf.name} pay what an arbiter had ruled they owed ${cf.name}.`, 4); }
          A.L(lf.name, FN).griev += 3; warmFaction(lf.name, -2); } }
      if (c.kind === 'rivalco') { const sw = guilds().find(x => x.name === c.guildRival); if (sw) { const k = Math.min(sw.members.length - 2, 2 + Math.floor(r() * 3)); sw.members.splice(0, Math.max(0, k)); gwarm(sw, -5); sw.rep[c.employer] = (sw.rep[c.employer] || 0) - 3; B.log.push(`${cap1(sw.name)} lose ${k} swords and their name with them.`); deed(`${cname} broke ${sw.name} at ${c.place}, hired by ${c.employer}.`, 4); G.milestones.rival = G.milestones.rival || when(); } }
      if (c.kind === 'warehouse') { const rv = guilds().find(x => x.name === c.rival); gwarm(rv, -4); if (rv && rv.members && rv.members.length > 3 && r() < .5) rv.members.pop(); B.log.push(`${cap1(c.rival)} will know whose work it was.`); deed(`${cname} broke ${c.rival}'s store at ${c.place} for ${c.guild}.`, 3); }
      if (c.kind === 'working') { deed(`${cname} stood guard while ${c.guild} opened a working near ${c.place}.`, 3); }
      if (c.kind === 'camp' && c.target) { A.L(c.target, FN).griev += 1; warmFaction(c.employer, 2); }
      if (c.kind === 'garrison') { A.L(c.foeFac, FN).griev += 1; deed(`${cname} beat raiders of ${c.foeFac} off the walls of ${c.place}.`, 3); }
      if (c.kind === 'delve') { const st = G.sites.find(x => x.id === c.site); if (st) { lootSite(st); deed(`${cname} went down into ${st.name} and came back up with what was there.`, 3); G.milestones.delve = G.milestones.delve || when(); } }
    }

    // ---- exploring: old works, caches, wanderers, and what people know
    const WORKNAME = { offering: 'the old offering-hollow', refuge: 'the old refuge', realmfort: 'the realm fort', royaltomb: 'the royal tomb', tidevault: 'the tide vault', earthfort: 'the earth-fort', gravehall: 'the grave hall', waystation: 'the waystation', archive: 'the archive', pens: 'the old pens', vault: 'the vault', tomb: 'the tomb', mine: 'the old mine', temple: 'the old temple' };
    function sitePos(w) { const t = W.places[w.town]; for (let k = 0; k < 12; k++) { const a = h01(w.id, 'a' + k) * Math.PI * 2, d = 4 + h01(w.id, 'd' + k) * 7; const q = { x: t.x + Math.cos(a) * d, y: t.y + Math.sin(a) * d }; if (isLand(q)) return q; } return { x: t.x, y: t.y }; }
    function siteFrom(w) { const st = siteFrom0(w); if (RV >= 10 && !LEGACY) { st.depth = 1 + (r() < .55 ? 1 : 0) + (r() < .25 ? 1 : 0); st.lvl = 0; st.kind = w.kind; } return st; }
    function siteFrom0(w) { const nm = (w.name || WORKNAME[w.kind] || 'the old ' + w.kind) + ' near ' + w.town; const beasty = r() < .35; const E = Math.round(6 + r() * 18 + (w.crude ? 0 : 6)); const q = sitePos(w);
      return { id: 's' + G.nid++, work: w.id, town: w.town, x: q.x, y: q.y, name: nm, what: w.what || 'an old work, long left', who: beasty ? 'Something has made a den of it' : pick(['Robbers use it as a hideout', 'Squatters with blades hold it', 'Its old guardians are still at their posts', 'A cult meets there by night']), beasty, E }; }
    function lootSite(st, part) { if (!st) return; if (RV >= 10 && !LEGACY) return lootSite10(st, part); st.cleared = when(); const f = pf$(); const coin = Math.round(st.E * (40 + r() * 80) * G.battle.loot * (st.lostTown ? 1.6 : 1)); f.coin += coin; G.battle.log.push(`You carried out ${money(coin)} in coin and goods.`);
      if (!LEGACY && !part && magicOn() && r() < .25) { const ch = giveCharm(st.name); if (ch) G.battle.log.push(`Among it: ${ch.name}. It ${CHARMS[ch.eff].what}.`); }
      if (!part && r() < .4) { const w = (W.works || []).find(x => x.id === st.work); const fac = w && Object.values(W.factions).find(x => !x.gone && x.name !== FN && x.people === w.people);
        const item = { id: 't' + G.nid++, name: pick(['a carved stone of the first days', 'a bronze crown, green with age', 'a book in the old lamp-writing', 'a sealed reliquary', 'a sword with a name cut in it', 'a cup of black glass']) + ' from ' + st.name.replace(/ near .*/, ''), value: Math.round(200 + r() * 1300), fac: fac ? fac.name : null };
        G.trove.push(item); G.battle.log.push(`You also found ${item.name}. Your house keeps it now.`); }
      if (!part && G.gear.weapons === 0 && r() < .2) { if (LEGACY) { G.gear.weapons = 1; G.battle.log.push('Among the rust, a store of good arms. The company is better armed (weapons now level 1).'); } else { for (let i = 0; i < 3; i++) toStores({ t: 'w', v: 2 }, st.name); G.battle.log.push('Among the rust, a rack of good arms: three cutlasses go into the company stores.'); } } }

    const LVLNAME = ['the upper halls', 'the lower halls', 'the deep places'];
    const SITE_FIND = { mine: 'silver ore and good tools', realmfort: 'old arms and armour', earthfort: 'old arms and armour', tomb: 'grave goods', royaltomb: 'grave goods', gravehall: 'grave goods', undercroft: 'grave goods', temple: 'offerings', offering: 'offerings', sanctum: 'offerings', fortress: 'old arms and armour', pit: 'ore and good tools', records: 'old books', vault: 'a strongroom', tidevault: 'a strongroom', archive: 'old books', waystation: 'a waystation\'s stores', refuge: 'what the refugees left' };
    function lootSite10(st, part) { const f = pf$(), B = G.battle, kind = st.kind || '', lvl = st.lvl || 0, who = st.who || '', mul = (1 + .5 * lvl) * (st.lostTown ? 1.6 : 1) * B.loot;
      const km = /vault/.test(kind) ? 1.6 : /mine|pit/.test(kind) ? 1.3 : /pens|refuge|waystation|warren/.test(kind) ? .6 : 1, wm = st.beasty ? .5 : /Robbers/.test(who) ? 1.4 : /Squatters/.test(who) ? .7 : 1;
      const coin = Math.round(st.E * (40 + r() * 80) * mul * km * wm); f.coin += coin; B.log.push(`From ${(st.depth || 1) > 1 ? LVLNAME[lvl] : 'inside'} you carried out ${money(coin)} in coin and goods${SITE_FIND[kind] && !part ? ` (${SITE_FIND[kind]} among it)` : ''}.`);
      if (!part) {
        if (st.beasty && r() < .6) { toStores({ t: r() < .5 ? 'w' : 'a', v: 1 + Math.min(2, lvl) }, st.name); B.log.push('Among the bones of those who came before lies kit still worth having. It goes into the company stores.'); }
        if (/Robbers/.test(who) && r() < .5) { const hf = facOf(st.town); if (hf && hf.name !== FN) { const item = { id: 't' + G.nid++, name: `bales of stolen goods marked for ${hf.name}`, value: Math.round(150 + r() * 400 * (1 + lvl)), fac: hf.name }; G.trove.push(item); B.log.push(`You also found ${item.name}. Sell them, or send them back to their owners for goodwill.`); } }
        if (/Squatters/.test(who)) { G.morale = clamp(G.morale + 3, 0, 100); B.log.push('Their food stores feed the company well for a few days.'); }
        if (/realmfort|earthfort|fortress/.test(kind) && r() < .7) { toStores({ t: r() < .5 ? 'w' : 'a', v: 2 + Math.min(1, lvl) }, st.name); B.log.push('A rack of old but sound kit goes into the company stores.'); }
        if (/mine|pit/.test(kind) && r() < .5) { const v = Math.round(60 + r() * 120 * (1 + lvl)); f.coin += v; B.log.push(`The ore sells for ${money(v)} more at the nearest smithy.`); }
        if (/archive|records/.test(kind) || /cult/i.test(who)) { const w = (W.works || []).find(x => x.id === st.work); const fac = w && Object.values(W.factions).find(x => !x.gone && x.name !== FN && x.people === w.people); if (r() < .6) { const item = { id: 't' + G.nid++, name: `${pick(['a book in the old lamp-writing', 'a chest of letters and deeds', 'a book of rites bound in black leather'])} from ${st.name.replace(/ near .*/, '')}`, value: Math.round(200 + r() * 900), fac: fac ? fac.name : null }; G.trove.push(item); B.log.push(`You also found ${item.name}. Your house keeps it now.`); } }
        const charmP = (/temple|offering|sanctum/.test(kind) || /cult|guardians/i.test(who) ? .45 : .2) + .1 * lvl; if (magicOn() && r() < charmP) { const ch = giveCharm(st.name); if (ch) B.log.push(`Among it: ${ch.name}. It ${CHARMS[ch.eff].what}.`); }
        const graveP = (/tomb|gravehall|undercroft/.test(kind) ? .65 : /guardians/i.test(who) ? .5 : .3) + .1 * lvl; if (r() < graveP) { const w = (W.works || []).find(x => x.id === st.work); const fac = w && Object.values(W.factions).find(x => !x.gone && x.name !== FN && x.people === w.people);
          const item = { id: 't' + G.nid++, name: pick(['a carved stone of the first days', 'a bronze crown, green with age', 'a sealed reliquary', 'a sword with a name cut in it', 'a cup of black glass']) + ' from ' + st.name.replace(/ near .*/, ''), value: Math.round((200 + r() * 1300) * (1 + .4 * lvl)), fac: fac ? fac.name : null }; G.trove.push(item); B.log.push(`You also found ${item.name}. Your house keeps it now.`); }
        if (RV >= 11 && r() < .3) { const k = pick(['snares', 'tools', 'lantern', 'mapcase', 'dice', 'shield', 'medkit']); toStores({ t: 'k', v: k }, st.name); B.log.push(`You also found ${KITS[k].name}. It goes into the company stores.`); }
        if (/waystation|pens|refuge|warren/.test(kind) && r() < .5) { reveal(st, 10); B.log.push('Old way-marks scratched on the walls show the country round about. You copy them onto your map.'); }
      }
      if (part) { st.E = Math.round(st.E * 1.1 * 10) / 10; B.log.push(`The rest of ${(st.depth || 1) > 1 ? LVLNAME[lvl] : 'the place'} is still down there. Those who hold it will be readier next time.`); return; }
      if (RV >= 12) uqAfterDelve();
      if (lvl + 1 < (st.depth || 1)) { st.lvl = lvl + 1; st.E = Math.round(st.E * 1.3 * 10) / 10; B.log.push(`Below, a stair goes on down into ${LVLNAME[lvl + 1]}. Something still moves down there. You can come back for it.`); return; }
      st.cleared = when(); }
    function rumour(field) {
      const here = G.pos; const opts = []; const near = p => p && isFinite(p.x) && du(p, here);
      // old works nearby (scouts) or anywhere on the island (tavern talk), nearest first
      const works = (W.works || []).filter(w => w.state !== 'inUse' && w.town && W.places[w.town] && near(W.places[w.town]) <= (field ? 18 : 90) && !G.sites.some(s => s.work === w.id))
        .sort((a, b) => near(W.places[a.town]) - near(W.places[b.town])).slice(0, 4);
      if (works.length) opts.push({ w: field ? 4 : 2.5, go: () => { const st = siteFrom(pick(works)); G.sites.push(st); if (G.at) delete G.boards[G.at]; feed(`${field ? 'Your scouts found' : 'A drinker told you of'} ${st.name}. ${sitePlain(siteWork(st), st)} (Marked on your map.)`, 'good'); } });
      const relics = (W.objects || []).filter(o => o.kind === 'relic' && o.hidden && !G.known['o' + o.id] && o.origin && o.holderFac && o.origin !== o.holderFac && W.factions[o.origin] && !W.factions[o.origin].gone && W.factions[o.holderFac] && !W.factions[o.holderFac].gone && o.place && W.places[o.place]);
      if (relics.length) opts.push({ w: field ? .5 : 2, go: () => { const o = pick(relics); G.known['o' + o.id] = 1; if (G.at) delete G.boards[G.at];         feed(`Word is that ${o.name} is kept hidden by ${o.holderFac} at ${o.place}. ${cap1(o.origin)} would give a great deal to have it back.`, 'good'); } });
      const beasts = W.beasts.filter(b => !b.dead && b.lair && W.places[b.lair] && !G.known['b' + b.id]);
      if (beasts.length) opts.push({ w: field ? .8 : 1.5, go: () => { const b = pick(beasts); G.known['b' + b.id] = 1; const d = near(W.places[b.lair]); feed(`Travellers speak of ${b.name || b.kind} laired near ${b.lair}${d > 30 ? ', far from here' : ', not far from here'}.`); } });
      if (!field && RV >= 12 && !LEGACY) { const un = (G.uqs || []).filter(u => u.state === 'free' && !u.known); if (un.length) opts.push({ w: 2, go: () => { const u = pick(un); u.known = true; feed(`A drinker talks about ${u.name}: ${UQ[u.i].look}, who can be found in ${u.at}. (Marked in your book of strangers.)`, 'good'); } }); }
      if (!field) {
        // what people are talking about: the island's recent history, near here first
        const yr = W.year; const told = G.toldFacts || (G.toldFacts = {}); const fkey = f => [f.verb, f.actor || f.fac || '', f.target || f.tfac || '', f.y].join('|'); const isTold = f => told[f.id] || told[fkey(f)]; const markTold = f => { told[f.id] = 1; told[fkey(f)] = 1; };
        const recent = []; for (let i = W.facts.length - 1; i >= 0 && recent.length < 80; i--) { const f = W.facts[i]; if (f.y < yr - 12) break; if (isTold(f) || !f.place || !R(f)) continue; recent.push(f); }
        const local = recent.filter(f => f.vis !== 'hidden' && W.places[f.place] && near(W.places[f.place]) <= 30);
        const talk = local.length ? local : recent.filter(f => f.vis !== 'hidden');
        if (talk.length) opts.push({ w: 3, go: () => { const f = pick(talk); const t = R(f); markTold(f); const ld = t && leadOnBoard(leadFrom(f)); feed(t ? `The talk in ${G.at}: ${t}${ld ? ` (${cap1(ld.victim)} would pay to have this dealt with. It is on the job board now.)` : ''}` : 'Nothing but old songs and complaints about the harvest.', ld ? 'good' : 'news'); } });
        const secrets = recent.filter(f => f.vis === 'hidden' && !/never (found|learned|knew)/i.test(R(f) || ''));
        if (secrets.length) opts.push({ w: 1.2, go: () => { const f = pick(secrets); const t = R(f); markTold(f); const ld = t && leadOnBoard(leadFrom(f)); feed(t ? `A drinker leaned close and lowered his voice: ${t} Few people know this.${ld ? ` (${cap1(ld.victim)} would pay to have it dealt with. It is on the job board now.)` : ''}` : 'A drinker started to tell you a secret, then thought better of it.', 'good'); } });
        const fd = (G.feuds || []).filter(x => !told['feud' + x.fac + x.a]);
        if (fd.length) opts.push({ w: 1, go: () => { const x = pick(fd); told['feud' + x.fac + x.a] = 1; feed(`They say the ${x.a} and ${x.b} families of ${x.fac} are at each other's throats over ${x.why}. A quarrel like that can need swords.`, 'news'); } });
      }
      if (!field && !LEGACY && wounds().length) opts.push({ w: 2.5, go: () => { const q = townsfolk(G.at, G.T); const ws = q && woundSay(q, W.places[G.at], G.T); if (!ws) { feed('The talk is of the weather and the price of bread.'); return; } meetPerson(spk(q)); feed(`${fullN(q)} talks about ${ws.wd.name}: "${ws.text}"`); } });
      if (field) { opts.push({ w: 2, go: () => { const c = Math.round(80 + r() * 300 * (1 + .3 * G.gear.scouts)); pf$().coin += c; feed(vpick('pot' + G.T, [`In a burned farmstead, a buried pot: ${money(c)}.`, `Under the floor of an empty farmhouse, someone had hidden ${money(c)} and never come back for it.`, `In the ashes of a burned farm, your scouts dug up a pot of coins: ${money(c)}.`]), 'good'); } });
        opts.push({ w: 1.5, go: () => { const pe = pick(Object.keys(A.PEOPLES)); const m = newMan(pe, 3 + (r() < .3 ? 1 : 0)); m.metT = G.T; m.vet = true; G.vets.push(m); feed(`${cap1(inTerrain(G.pos))} you met ${m.name}, a ${PEOPLE_NAME[pe]} sword of some years who is looking for a company. He will wait a few months on any town's hiring list.`, 'good'); } });
        opts.push({ w: G.gear.scouts ? .6 : 1.5, go: () => { const E = 3 + r() * 8 + power() * .2 * r(); startBattle({ kind: 'trouble', title: 'Ambushed in the hills', enemy: 'men', E, road: true, pay: 0, own: true }, 'hill bandits', 'ambush'); feed('Bandits fell on your scouting party.', 'bad'); } }); }
      opts.push({ w: field ? 1.5 : .5, go: () => feed(field ? 'Wet boots and sore feet, and nothing found.' : 'Nothing but old songs and complaints about the harvest.') });
      let x = r() * opts.reduce((a, o) => a + o.w, 0); for (const o of opts) { x -= o.w; if (x <= 0) return o.go(); } opts[opts.length - 1].go();
    }
    // a pop-up of what an action turned up, so the player need not go to the news
    function noticeFrom(n0, title) { const fresh = G.feed.slice(0, Math.min(G.feed.length, (G.feedSeq || 0) - n0)).reverse().map(f => ({ text: f.text, kind: f.kind })); if (!fresh.length) return; G.noticeN = (G.noticeN || 0) + 1; G.notice = { id: G.noticeN, title, lines: fresh }; }
    function explore() { const n0 = G.feedSeq || 0; if (RV >= 9) G._wild = true; exploreInner(); if (RV >= 9) G._wild = false; noticeFrom(n0, 'Five days of scouting'); if (RV >= 10 && !LEGACY && !G.over && G.state === 'camp' && !G.scene && !G.events.length && r() < .35 + .1 * (G.gear.scouts || 0)) wildWork(); }
    function exploreInner() { reveal(G.pos, 8 + 2 * (G.gear.scouts || 0)); for (const g of GRP()) if (!gst(g).found && du(g, G.pos) < (6 + 2 * (G.gear.scouts || 0)) * CELL && r() < .7) findGroup(g);
      for (const s of SP()) if (!G.spSeen[s.id] && du(s, G.pos) < 9 * CELL) G.spSeen[s.id] = 1; feed(vpick('rg' + G.T, [`The company ranged through ${theTerrain(G.pos)}${G.at ? ' around ' + G.at : ''} for five days.`, `For five days the company searched ${theTerrain(G.pos)}${G.at ? ' around ' + G.at : ''}, looking for anything worth finding.`])); advance(5); if (G.over) return; rumour(true); if (G.state !== 'camp') return; if (G.gear.scouts >= 2 && r() < .4) rumour(true); }
    function troveDo(id, how) { const it = G.trove.find(t => t.id === id); if (!it) return; G.trove = G.trove.filter(t => t !== it);
      if (how === 'sell') { const v = G.at ? it.value : Math.round(it.value * .6); pf$().coin += v; feed(`Sold ${it.name} for ${money(v)}${G.at ? '' : ' to a passing pedlar'}.`); return; }
      const fc = it.fac && W.factions[it.fac]; if (fc && !fc.gone) { A.L(it.fac, FN).trust += 2; warmFaction(it.fac, 2); fame(6); feed(`You sent ${it.name} to ${it.fac}, whose forebears made it. They will remember.`, 'good'); deed(`${cname} gave ${it.name} to ${it.fac}.`, 4); }
      else { pf$().coin += it.value; feed(`No one is left to give it to; you sold ${it.name}.`); } }

    // ---- spending
    function dropGear(k) { const g = GEAR[k]; if (!g || g.kit || !G.gear[k]) return; const back = k === 'pack' ? Math.round(g.buy[G.gear[k] - 1] * .4) : 0; G.gear[k]--; pf$().coin += back; feed(`The company no longer keeps ${lcG(g.what[G.gear[k]])}${back ? `. The sale brought in ${money(back)}` : ''}.`, 'company'); }
    function buyGear(k) { const g = GEAR[k]; if (!g) return; const lv = G.gear[k]; if (lv >= 3) return; const cost = gearCost(k); if (pf$().coin < cost) return; pf$().coin -= cost; G.gear[k]++;
      feed(`The company ${k === 'surgeon' || k === 'scouts' || (k === 'banner' && lv >= 1) ? 'took on' : 'bought'} ${lcG(g.what[lv])} for ${money(cost)}${g.day && g.day[lv] ? `, plus ${money(g.day[lv])} a day in upkeep` : ''}.`, 'company'); }
    function service(k) { const f = pf$(); const n = G.men.length; if (!G.at || (G.used[k] != null && G.T - G.used[k] < 7)) return;
      if (k === 'feast') { const c = 3 * n + 5; if (!n || f.coin < c) return; f.coin -= c; G.morale = clamp(G.morale + 12, 0, 100); feed(`You stood the company a feast in ${G.at} (${money(c)}). Spirits rose.`); }
      else if (k === 'mheal' || k === 'mscry' || k === 'mcharm') { const gd = magesHall(); if (!gd) return;
        if (k === 'mheal') { const w = G.men.filter(m => m.wound); const c = 90 * w.length; if (!w.length || f.coin < c) return; f.coin -= c; for (const m of w) m.wound = 0; feed(`The mages of ${gd.name} healed ${w.length} of your wounded in a night (${money(c)}).`, 'company'); }
        else if (k === 'mscry') { const c = 240; const b = G.boards[G.at] || []; if (f.coin < c || !b.length) return; f.coin -= c; for (const j of b) j.known = true; feed(`A seer of ${gd.name} looked into the jobs on the board (${money(c)}). You now know the true strength of each.`, 'company'); }
        else { const c = 1800; if (f.coin < c) return; const ch = giveCharm(`${gd.name} in ${G.at}`); if (!ch) return; f.coin -= c; feed(`You bought ${ch.name} from ${gd.name} (${money(c)}). It ${CHARMS[ch.eff].what}.`, 'company'); } }
      else if (k === 'healer') { const w = G.men.filter(m => m.wound); const c = 25 * w.length; if (!w.length || f.coin < c) return; f.coin -= c; for (const m of w) m.wound = Math.max(0, m.wound - 1); feed(`Healers of ${G.at} saw to ${w.length} wounded (${money(c)}).`); }
      else if (k === 'rumours') { const c = 6; if (f.coin < c) return; f.coin -= c; const n0 = G.feedSeq || 0; feed(vpick('dr' + G.T, [`You bought drinks in ${G.at} and listened (${money(c)}).`, `You spent ${money(c)} on drinks in ${G.at} and listened to what people were saying.`, `In a tavern in ${G.at}, you stood a round (${money(c)}) and let people talk.`])); rumour(false); noticeFrom(n0, `Drinks in ${G.at}`); }
      else return;
      G.used[k] = G.T; }
    function drill() { const f = pf$(); const c = 17 * 30 + 2 * G.men.length * 30; if (!G.at || f.coin < c || !G.men.length) return; f.coin -= c;
      const yard = (W.landmarks || []).some(l => l.place === G.at && ['arena', 'college'].includes(l.kind) && l.state !== 'ruined') || !!((G.builds[G.at] || {}).barracks && f.places.includes(G.at));
      feed(`The company spent a month drilling in ${G.at}${yard ? ', with a good yard and masters to hand' : ''} (${money(c)} for the arms-master and practice kit).`);
      advance(30); for (const m of G.men) { m.xp += yard ? 2 : 1; if (m.xp >= m.lvl * 3 && m.lvl < 5) { m.xp = 0; m.lvl++; feed(`${m.name} came out of the drilling a better soldier (level ${m.lvl}).`); } } }
    function gift(fn, size) { const f = pf$(), t = W.factions[fn]; if (!t || t.gone || fn === FN) return; const c = size === 'big' ? 5000 : 1000; if (f.coin < c) return;
      const past = (G.gifts[fn] && G.gifts[fn].t ? G.gifts[fn].t : []).filter(t => G.T - t < 364); const n = past.length; const gain = (size === 'big' ? 1.2 : .4) / (1 + n);
      f.coin -= c; t.coin += c; A.L(fn, FN).trust += gain; warm(P(t.leader), gain * 2); A.L(fn, FN).griev = Math.max(0, (A.L(fn, FN).griev || 0) - gain); G.gifts[fn] = { t: [...past, G.T] };
      feed(`You sent ${fn} a gift of ${money(c)}.${n ? ' They have had gifts from you within the year; it counts for less.' : ''}`); }
    function build(k) { const f = pf$(); const pn = G.at; const h = HOLD[k]; if (!h || !pn || !f.places.includes(pn) || (G.camp && G.camp.name === pn)) return; const b = G.builds[pn] = G.builds[pn] || {};
      if (k === 'walls') b.walls = Math.min(h.max, W.places[pn].walls || 0); if ((b[k] || 0) >= h.max) return;
      const cost = holdCost(k, pn, b[k] || 0); if (f.coin < cost) return; f.coin -= cost; b[k] = (b[k] || 0) + 1; if (k === 'walls') W.places[pn].walls = b[k];
      const what = k === 'walls' ? (b[k] > 1 ? 'stronger walls' : 'walls') : 'a ' + h.name.toLowerCase();
      feed(`You built ${what} at ${pn} (${money(cost)}).`, 'good'); deed(`${fullN(capP())} of ${cname} built ${what} at ${pn}.`, 3); }
    function garrison(c) { // thirty days on the walls; maybe an attack
      G.job = c; const atk = r() < c.attack ? 3 + Math.floor(r() * 25) : null;
      G.state = 'march'; if (atk) { advance(atk); G.state = G.over ? 'over' : 'camp'; if (G.over) return; feed(`Raiders of ${c.foeFac} come against ${c.place} while you hold the walls.`, 'bad'); c.restDays = 30 - atk; startBattle(c, foeName(c), 'walls'); return; }
      advance(30); G.state = G.over ? 'over' : 'camp'; if (G.over) return; storyJobEnd(c, 'win'); const pay = payOutQuiet(c); feed(`${c.title}: a quiet month. Paid ${money(pay)}.`, 'good'); G.job = null;
    }

    // ---- realms: swear to one that stands, or raise one that fell
    const realms = () => (W.realms || []);
    const standing = () => realms().filter(r => !r.ended && W.factions[r.overlord] && !W.factions[r.overlord].gone);
    const fallen = () => realms().filter(r => r.ended && !r.restored);
    function realmState() { return { standing: standing().map(r => ({ name: r.name, title: r.title, overlord: r.overlord, capital: r.capital })), fallen: fallen().map(r => ({ name: r.name, title: r.title, ended: r.ended, capital: r.capital })),
      sworn: G.realm || null, rank: G.realmRank || null, ours: G.ownRealm ? { ...G.ownRealm, vassals: G.ownRealm.vassals.filter(v => W.factions[v] && !W.factions[v].gone) } : null,
      canRaise: !G.ownRealm && pf$().places.length > 0 && G.renown >= 400 && fallen().length > 0 && backers().length >= 3 && pf$().coin >= RAISE_COST, raiseCost: RAISE_COST, backers: backers() }; }
    const RAISE_COST = 20000;
    function backers() { return Object.values(W.factions).filter(x => !x.gone && !x.player && x.places.length && opinion(P(x.leader)) >= 8 && A.L(x.name, FN).trust >= 2).map(x => x.name); }
    function swear(name) { const r = standing().find(x => x.name === name); if (!r || G.realm || G.ownRealm) return; G.realm = r.name; G.realmWins = 0; G.realmRank = 'sworn sword'; A.L(r.overlord, FN).trust += 1; warm(P(W.factions[r.overlord].leader), 2); feed(`You swore ${cname} to ${r.name}. Its ${r.title} can call on your swords, and the realm's wars pay better.`, 'good'); deed(`${cname} swore to ${r.name}.`, 4); }
    function raise(name) { const r = fallen().find(x => x.name === name); const bk = backers(); if (!r || G.ownRealm || !pf$().places.length || G.renown < 400 || bk.length < 3 || pf$().coin < RAISE_COST) return;
      pf$().coin -= RAISE_COST; r.restored = W.year; if (pf$().liege) { feed(`You raised a realm, so you no longer owe a liege. ${cap1(pf$().liege)} will not forget it.`, 'company'); A.L(pf$().liege, FN).griev += 3; pf$().liege = null; G.host = null; } r.restoredBy = FN; G.ownRealm = { name: r.name, title: r.title, since: W.year, vassals: bk.slice(0, 3) }; G.realm = null; fame(25);
      for (const v of G.ownRealm.vassals) warm(P(W.factions[v].leader), 1);
      feed(`${fullN(capP())} raised ${r.name} again, and took the title of ${r.title}. ${G.ownRealm.vassals.join(', ')} swore to the restored realm.`, 'good'); deed(`${fullN(capP())} of ${cname} raised ${r.name} again, as ${r.title}; ${G.ownRealm.vassals.join(', ')} swore to it.`, 6); G.milestones.realm = G.milestones.realm || when(); }
    function realmSeason() {
      if (G.realm) { const r = standing().find(x => x.name === G.realm); if (!r) { feed(`${G.realm} is no more; your oath to it ends with it.`, 'company'); G.realm = null; G.realmRank = null; return; }
        if (G.realmRank === 'sworn sword' && (G.realmWins || 0) >= 3 && G.renown >= 80 && !G.letters.some(L => L.kind === 'marshal')) letter({ kind: 'marshal', who: W.factions[r.overlord].leader, title: `The ${r.title} of ${r.name} writes`, text: `Your company has won three fields for ${r.name}. The ${r.title} offers you the title of Marshal of the realm: first call on its wars and a better share of their pay, and the realm's enemies will name you among its lords.`, choices: [{ label: 'Accept the marshal\'s staff', marshal: r.name }, { label: 'Decline; stay a sworn sword', no: true }] }); }
      if (G.ownRealm) { const kept = []; for (const v of G.ownRealm.vassals) { const vf = W.factions[v]; if (!vf || vf.gone) continue; const lp = P(vf.leader);
          if (opinion(lp) < 2) { feed(`${cap1(v)} renounced their oath to ${G.ownRealm.name}.`, 'bad'); deed(`${cap1(v)} renounced their oath to ${G.ownRealm.name}.`, 4); continue; }
          const t = Math.round(A.taxYear(vf) / 4 * .04); const paid = Math.min(t, Math.max(0, vf.coin)); vf.coin -= paid; pf$().coin += paid; warm(lp, -.3); kept.push(v); }
        G.ownRealm.vassals = kept; if (kept.length) feed(`Tribute came in to ${G.ownRealm.name} from ${kept.length} sworn house${kept.length > 1 ? 's' : ''}.`, 'company');
        const join = backers().filter(n => !kept.includes(n))[0]; if (join && r() < .1) { kept.push(join); feed(`${cap1(join)} swore to ${G.ownRealm.name}.`, 'good'); } }
    }

    // ==== ENCOUNTERS: work in several steps, built from what the world remembers ====
    // A delve, a hunt, a manhunt, a raid, a rescue or a heist is a chain of stages. The spine depends on the kind;
    // more stages come from the place's own history (every layer of a ruin, a beast's toll, an outlaw's deeds);
    // complications come only from things already true in the world. Checks that aren't fighting use the leader's
    // skills; fights use the whole company. Bands run the same chains by their captain's strategy.
    const SKILLS = ['scouting', 'cunning', 'lore', 'command', 'nerve', 'speech', 'fieldcraft', 'stewardship'];
    const SKN = { scouting: 'Scouting', cunning: 'Cunning', lore: 'Lore', command: 'Command', nerve: 'Nerve', speech: 'Speech', fieldcraft: 'Fieldcraft', stewardship: 'Stewardship' };
    const TRAIT_SKILL = { scout: 'scouting', knife: 'cunning', mage: 'lore', oath: 'command', medic: 'fieldcraft', steady: 'nerve', archer: 'scouting', brute: 'nerve' };
    const STRATS = { risky: 'Risky: the quick way and the big prize, whatever it costs', balanced: 'Balanced: weigh the odds at each step', careful: 'Careful: the safest way through, even for less' };
    const SXP = id => (G.skillXp = G.skillXp || {})[id] = G.skillXp[id] || {};
    function personSkills(p) { // from the sim's person: values, temper, deeds, guild, role, age
      if (!p) return Object.fromEntries(SKILLS.map(k => [k, 1]));
      const v = p.vals || {}, rb = p.renownBy || {}, age = A.age(p), adult = A.PEOPLES[p.people] ? A.PEOPLES[p.people].adult : 16;
      const yrs = clamp((age - adult) / 20, 0, 1.2); const gk = p.guild && (W.guilds || []).find(g => g.name === p.guild); const gkind = gk ? gk.kind : null;
      const s = {
        scouting: 1 + yrs * .6 + (v.outsiders || 1) * .6 + (p.people === 'Horaro' ? .4 : 0) + (rb.war || 0) * .05,
        cunning: 1 + (2 - (v.honour || 1)) * 1.1 + (2 - (v.fair || 1)) * .5 + (gkind === 'crime' ? 1.2 : 0) - 1,
        lore: .6 + (v.piety || 1) * .5 + ((p.faiths && p.faiths[0] && p.faiths[0].dev) || .5) * .6 + (gkind === 'magic' ? 1.6 : 0) + (p.people === 'Tadoro' ? .8 : 0) + ((p.livedKeys || []).some(k => /study|lore|record/i.test(k)) ? .6 : 0) + yrs * .4,
        command: .6 + (v.order || 1) * .6 + (rb.war || 0) * .25 + Math.min(1, (p.retainers || 0) / 15) + (p.role === 'head' ? .5 : 0) + yrs * .4,
        nerve: .8 + (p.defiance || 1) * 1.1 + (p.temper === 'hard' ? .4 : 0) + (rb.war || 0) * .12 + (gkind === 'swords' ? .6 : 0),
        speech: .4 + (p.charisma || 1) * 1.6 + (p.temper === 'warm' ? .3 : 0) + (v.fair || 1) * .2,
        fieldcraft: 1 + yrs * .8 + (p.people === 'Roduro' ? .5 : 0) + ((p.livedKeys || []).some(k => /farm|build|craft|tend/i.test(k)) ? .5 : 0),
        stewardship: .4 + (v.order || 1) * .6 + (v.fair || 1) * .4 + (v.kin || 1) * .2 + Math.min(1, (p.estate || 0) / 80) + (p.built || []).length * .3 + yrs * .5,
      };
      for (const k of SKILLS) s[k] = clamp(+s[k].toFixed(1), 0, 5); return s; }
    function manSkills(m) { const s = Object.fromEntries(SKILLS.map(k => [k, 1 + (m.lvl - 1) * .35])); s.command += (m.lvl - 1) * .2; s.nerve += (m.lvl - 1) * .2;
      if (TRAIT_SKILL[m.trait]) s[TRAIT_SKILL[m.trait]] += 1.6; if (m.trait === 'oath') s.nerve += .8; s.stewardship = .6 + (m.lvl - 1) * .15;
      for (const k of SKILLS) s[k] = clamp(+s[k].toFixed(1), 0, 5); return s; }
    // a captain the player shaped at the start: every skill begins at 1, plus the points the player spent
    const pickedSkills = () => { let left = 8; return Object.fromEntries(SKILLS.map(k => { const v = Math.max(0, Math.min(3, +(opts.capPick[k] || 0), left)); left -= v; return [k, 1 + v]; })); };
    function skillsOf(who) { if (!who) return personSkills(null); const base = who.vals ? (opts.capPick && who.id === G.founder ? pickedSkills() : personSkills(who)) : manSkills(who); const xp = SXP(who.id);
      const out = {}; for (const k of SKILLS) out[k] = clamp(+(base[k] + (RV >= 11 && !LEGACY ? 2 * (xp[k] || 0) / ((xp[k] || 0) + 16) : Math.min(1.5, (xp[k] || 0) / 8))).toFixed(1), 0, 5); return out; }
    function useSkill(who, k, ok) { if (!who) return; if (G.enc && G.enc.xp && G.enc.leader === who.id) { G.enc.xp.push([k, ok ? 1 : .5]); return; } const xp = SXP(who.id); xp[k] = (xp[k] || 0) + (ok ? 1 : .5); }
    function encXp(e) { const L = P(e.leader) || encLeader(); if (!L || !e.xp) return; const xp = SXP(L.id); for (const [k, n] of e.xp) xp[k] = (xp[k] || 0) + n; e.xp = []; }
    const SKILL_CHARM = { scouting: 'eye', speech: 'tongue', cunning: 'shadow', command: 'crown', fieldcraft: 'root', lore: 'lamp', nerve: 'stone' };
    const helpFrom = (men, k) => RV >= 11 && !LEGACY ? (men.some(m => m.wound < 2 && TRAIT_SKILL[m.trait] === k) ? .4 : 0) + (charm(SKILL_CHARM[k]) ? .5 : 0) + (k === 'scouting' ? Math.min(.3, .15 * kitCount('mapcase')) : 0) : men.some(m => m.wound < 2 && TRAIT_SKILL[m.trait] === k) ? .6 : 0; // a sword in the party who knows the trade
    const odds = (skill, diff) => { if (!(RV >= 11 && !LEGACY)) return clamp(.56 + .15 * (skill - diff), .1, .94); let p = .55 + .12 * (skill - diff); if (p > .75) p = .75 + (p - .75) * .6; return clamp(p, .08, .9); };   /* rules 11: high odds come slowly; 90 in 100 is the ceiling */

    const factsBy = pred => { const out = []; for (let i = W.facts.length - 1; i >= 0 && out.length < 6; i--) { const f = W.facts[i]; if (pred(f)) { const t = R(f); if (t) out.push({ y: f.y, t }); } } return out.reverse(); };
    const yrsAgo = y => { const n = W.year - y; return n <= 1 ? 'last year' : n < 12 ? `${n} years ago` : n < 60 ? `in ${y}, ${n} years back` : `in ${y}, long before anyone now living`; };
    const lc = s => s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
    const stage = (t, text, opts) => ({ t, text, opts });
    // an option: k, label, skill+diff (a check), or fight {mult, ctx, foe}; ok/bad texts; win/fail effects
    const chk = (k, label, skill, diff, ok, bad, win = {}, fail = {}) => ({ k, label, skill, diff, ok, bad, win, fail });
    const fgt = (k, label, mult, ctx, foe, ok, win = {}) => ({ k, label, fight: { mult, ctx, foe }, ok, win });

    // ---- builders: one per kind; each reads the world's record for its target
    function buildDelve(c) { const st = G.sites.find(x => x.id === c.site); const w = st && (W.works || []).find(x => x.id === st.work); if (!st || !w) return null;
      const L = w.layers || []; const nm = st.name.replace(/ near .*/, ''); const lore = [`${cap1(w.what)}. ${w.builder ? cap1(w.builder) : 'Its makers'} made it ${yrsAgo(w.y)}${w.why ? ', ' + lc(w.why) : ''}.`];
      for (const l of L.slice(1)) lore.push(`${cap1(l.t)}${l.y ? ` (${l.y})` : ''}.`);
      const S = [];
      const sealed = L.some(l => /sealed/.test(l.t)); const robbed = L.filter(l => /broke into|carried off|robbed/.test(l.t)); const lairs = L.filter(l => /lair/.test(l.t)); const big = ['fortress', 'realmfort', 'royaltomb', 'sanctum', 'tidevault', 'records', 'vault'].includes(w.kind);
      S.push(stage('The approach', `${cap1(nm)} lies above ${w.town}. ${w.crude ? 'It is old work, rough and cramped, dug by people who had no masons.' : 'The stonework is good, better than anything built now.'} ${st.who}.`, [
        chk('scout', 'Circle it and watch who comes and goes (takes a day)', 'scouting', 2, 'You watch for a day and learn their comings and goings.', 'You see nothing useful, and lose a day in the gorse.', { edge: 1, days: 1 }, { days: 1 }),
        chk('ask', `Ask the old folk of ${w.town} what they know of it`, 'speech', 1.5, `An old woman in ${w.town} remembers her grandmother's tale of it, and where the way in was.`, `${cap1(w.town)} folk will not talk of the place to strangers.`, { edge: 1, lore: `The old folk of ${w.town} still tell of it.` }, {}),
        chk('straight', 'Go straight in (risk: they hear you coming)', 'nerve', 1, 'You go in hard and fast.', 'You go in fast and loud; whatever is inside knows you are coming.', {}, { alert: 1 })]));
      if (sealed) { const sl = L.find(l => /sealed/.test(l.t));
        S.push(stage('The sealed way', `${cap1(sl.t)}${sl.y ? ' in ' + sl.y : ''}. The seal is still there: fitted stone, and marks cut into it.`, [
          chk('read', 'Read the marks cut in the seal (a day lost if no one can)', 'lore', 2.5, 'The marks are a warning and a key: they say which stone to lift.', 'The marks mean nothing to anyone here.', { edge: 1, lore: `The seal's marks were a warning as much as a lock.` }, { days: 1 }),
          chk('break', 'Break the seal with bars and mauls (a day; the roof may fall on your men)', 'fieldcraft', 2, 'The seal gives way in an afternoon.', 'The seal gives, but the roof behind it comes down on two of your men.', { days: 1 }, { wound: 2, alert: 1, days: 1 }),
          chk('around', 'Look for another way in (two days lost if there is none)', 'scouting', 3, 'A fox-hole in the bank opens into the old drain. You are in without a sound.', 'Two days of hunting for another way, and none.', { edge: 1 }, { days: 2 })])); }
      if (robbed.length) { const rb = robbed[robbed.length - 1];
        S.push(stage("Robbers' leavings", `Someone has been here before you: ${lcThe(rb.t)}${rb.y ? ' in ' + rb.y : ''}. Their tunnel is still open, and their spoil-heap.`, [
          chk('follow', "Follow the robbers' tunnel (less loot left; it may cave in)", 'scouting', 1.5, 'The tunnel takes you past the outer rooms. What the robbers missed lies deeper.', 'The tunnel is half fallen in. You dig.', { edge: 1, loot: -.1 }, { days: 1, wound: 1 }),
          chk('search', 'Search the spoil-heap for coin (a day lost if there is none)', 'fieldcraft', 2, 'Robbers are careless: a ring in the dirt, coins in a crack.', 'Nothing left but broken pots.', { coin: 60 + Math.round(r() * 200) }, { days: 1 })])); }
      for (const lr of lairs.slice(-1)) {
        S.push(stage('Old camp', `${cap1(lr.t)}${lr.y ? ' in ' + lr.y : ''}. Their fire-rings are still in the first hall, and their mark scratched on the wall.`, [
          chk('sneak', 'Slip past whoever still uses the camp (risk: they hear you)', 'cunning', 2.5, 'You get past the camp unseen.', 'A sentry shouts.', { edge: 1 }, { alert: 1 }),
          fgt('clear', 'Clear the camp out', .5, 'delve', 'whoever uses the camp', 'The camp is cleared.', { loot: .15 })])); }
      if (big || L.length >= 4) {
        S.push(stage('The deep rooms', w.kind === 'royaltomb' || w.kind === 'gravehall' ? 'Niche after niche of the old dead, each with its name cut above it. The air is cold and very still.' : w.kind === 'tidevault' ? 'Water stands in the lower passages; the sea comes in twice a day and fills them to the roof.' : w.kind === 'records' ? 'Shelves of crumbling clay and bark tablets, written in the old lamp-writing.' : 'Rooms beyond rooms, some fallen in, some untouched since they were left.', [
          chk('ward', w.kind === 'tidevault' ? 'Time the tide and go down between waters (more loot; risk: men hurt)' : 'Go carefully, room by room, reading what is written (more loot; risk: men hurt)', w.kind === 'tidevault' ? 'fieldcraft' : 'lore', 2.5, w.kind === 'records' ? 'You carry out what can still be read; someone will pay for it.' : 'You find the way through without disturbing what sleeps there.', w.kind === 'tidevault' ? 'The water comes back early. Men are dragged out half drowned.' : 'You disturb something you should not have.', { loot: .25, lore: w.kind === 'records' ? `The records in ${nm} still hold the names of the first houses.` : null }, { wound: w.kind === 'tidevault' ? 2 : 1, alert: 1 }),
          chk('push', 'Push on fast and take only what is near (risk: a day lost)', 'nerve', 2, 'You move quickly and get through.', 'Men balk in the dark; it takes time and shouting.', { days: 0 }, { days: 1, morale: -4 })])); }
      if (W.season === 4) S.push(stage('Winter', 'Snow drifts into the mouth of the place and the cold gets into everything.', [
        chk('camp', 'Make a proper camp and fires before going deeper (takes a day)', 'fieldcraft', 1.5, 'Warm and dry, the men go on in good heart.', 'Wet wood, a smoky fire, a miserable night.', { morale: 4, days: 1 }, { morale: -6, days: 1 })]));
      const menace = (W.menaces || []).find(m => !m.end && m.lair === w.id && P(m.id)); const rival = guilds().find(x => x.kind === 'swords' && x.halls.includes(w.town) && (x.members || []).length > 3);
      if (rival && r() < .35) S.push(stage('Another company', `Men of ${rival.name} are already inside, after the same thing.`, [
        chk('talk', 'Talk terms: split what is found (less loot; a fight if they refuse)', 'speech', 2.5, `${cap1(rival.name)} agree to split it and leave you the deep rooms.`, 'They want it all. Swords come out.', { loot: -.3 }, { fightNext: .5 }),
        fgt('drive', 'Drive them out', .6, 'field', rival.name, `${cap1(rival.name)} are driven off.`, { griev: rival.name })]));
      const foe = menace ? `${fullN(P(menace.id)) || 'the outlaw'}'s band` : st.beasty ? 'the beasts that den there' : 'those holding it';
      S.push(stage('The heart of it', menace ? `${fullN(P(menace.id))} keeps a band here: this is their lair.` : st.beasty ? 'Something lives in the deepest room: gnawed bones lie around the door.' : `${st.who.replace(/ hold it| use it as a hideout| meet there by night| are still at their posts/, '')} are waiting in the last hall.`, [
        fgt('fight', 'Fight for it', menace ? 1.3 : 1, 'delve', foe, 'The place is yours.', {}),
        ...(st.beasty ? [] : [chk('quiet', 'Take what you came for while they sleep (less loot; a hard fight if they wake)', 'cunning', 3, 'You are in and out with the best of it before anyone wakes.', 'A pot falls. Every one of them is awake.', { quietWin: true, loot: -.2 }, { alert: 1, fightNext: 1 })])]));
      return { kind: 'delve', title: `Delve into ${st.name}`, lore, stages: S, place: w.town, prize: 'what is down there' }; }

    // ---- rules 19 (Dec 2026, Laz: contracts feel samey): hunts and manhunts become a search.
    // Three places it could be; signs rule the false ones out; you choose where to strike, and a wrong guess costs days (and, for a manhunt, an innocent door kicked in).
    const SPOTS_B = [['the reed beds along the brook', ['water', 'low', 'cover']], ['the old quarry above the farms', ['rock', 'high', 'open']], ['the beech hanger on the ridge', ['cover', 'high']], ['the caves under the scarp', ['rock', 'dark']],
      ['the bracken on the common', ['open', 'low']], ['the alder thicket by the mere', ['water', 'cover', 'low']], ["the fallen barn at the wood's edge", ['ruin', 'cover']], ['the screes under the crag', ['rock', 'high', 'open']]];
    const FACT_B = { water: 'its tracks go down to water every night', cover: 'it never crosses open ground by day', high: 'its trail climbs every morning', low: 'its trail runs down into the bottoms at dawn', rock: 'there is stone dust in its claw marks', dark: 'it goes to ground somewhere black and closed', open: 'it lies up where it can see what comes', ruin: 'old roof slates lie broken along its trail' };
    const SPOTS_M = (home, near) => [[`a cousin's farm outside ${home}`, ['kin', 'low', 'open']], ["the charcoal burners' camp in the woods", ['woods', 'cover', 'smoke']], [`an inn's back room in ${near}`, ['town', 'roof']], ['an old shieling high up the valley', ['high', 'roof', 'lonely']],
      ["the ferryman's hut on the river", ['water', 'roof', 'low']], ['a ruined chapel on the moor', ['ruin', 'lonely', 'high']], ['a cave above the drove road', ['rock', 'high', 'cover']]];
    const FACT_M = { kin: 'has family near here and trusts no one else', woods: 'came into the market with woods mud on the boots', cover: 'keeps well out of sight of the roads', smoke: 'smelled of woodsmoke the last time anyone stood close', town: 'has been paying for ale and bread with good coin, like someone with a town roof', roof: 'has been sleeping dry, under a roof', high: 'was seen climbing toward the high ground', water: 'has paid a boatman more than once', lonely: 'keeps far from anyone who might talk', rock: 'was seen heading up toward the crags', ruin: 'is hiding where no one has lived for years', low: 'was seen down in the valley bottom', open: 'likes to see riders coming from far off' };
    function spots19(list) { const T = pick(list); const W2 = list.filter(x => x !== T && T[1].some(t => !x[1].includes(t))); const wr = []; while (wr.length < 2 && W2.length) { const x = pick(W2); W2.splice(W2.indexOf(x), 1); wr.push(x); }
      const all = [T, ...wr].map((x, i) => ({ i, name: x[0], tags: x[1], right: x === T, why: x === T ? null : T[1].find(t => !x[1].includes(t)), out: false })); const order = []; while (all.length) order.push(all.splice(Math.floor(r() * all.length), 1)[0]); return order; }
    function clue19(e) { const S = e.spots; if (!S) return; const w = S.find(x => !x.right && !x.out); const T = S.find(x => x.right); e.clues = e.clues || [];
      if (!w) { if (!e.sure) { e.sure = 1; e.clues.push(e.man ? `Everything you hear points one way: ${e.man} is at ${T.name}.` : `Every sign points one way: ${T.name}.`); } return; }
      w.out = true; const used = e.usedTags = e.usedTags || []; const tag = T.tags.find(t => !w.tags.includes(t) && !used.includes(t)) || w.why; used.push(tag); e.clues.push(e.man ? `${cap1(e.man)} ${FACT_M[tag]}, so not ${w.name}.` : `${cap1(FACT_B[tag])}, so not ${w.name}.`); }
    function lie19(e) { const S = e.spots; if (!S) return; const T = S.find(x => x.right); if (T.out) return; const w = S.find(x => !x.right); const tag = w.tags.find(t => !T.tags.includes(t)) || w.tags[0]; T.out = true; e.clues = e.clues || [];
      e.clues.push(`${cap1(e.man)} ${FACT_M[tag] || FACT_M.lonely}, so not ${T.name}. (The informer said so.)`); }
    function pickStage19(t, text, right, wrong) { const st = stage(t, text, []); st.dyn = e => { const live = e.spots.filter(x => !x.out); const show = live.length ? live : e.spots;
      st.opts = show.map(x => ({ k: 'at' + x.i, label: `Strike at ${x.name}`, pick: true, right: x.right, note: live.length === 1 ? 'Where the signs point' : live.length ? 'Not ruled out' : 'A guess: the signs disagree', ok: right.ok, bad: wrong.bad(x), win: right.win, fail: wrong.fail })); }; return st; }
    function buildHunt19(c, b, nm, def, lore) { const great = b.tier !== 'lesser'; const S = []; const sp = spots19(SPOTS_B); const BAITS = [['goat', 'Stake out a live goat over a pit', 'will only take live prey'], ['blood', 'Hang a fresh carcass over a pit', 'comes to the smell of blood from miles off'], ['din', 'Make a din of pots and drums at the pit', 'goes for anything that makes a noise in its ground']]; const bait = pick(BAITS);
      S.push(stage('Reading the signs', `The farms around ${b.lair} show where it has been: broken fences, a byre door torn off. There are three places it could lie up: ${andList(sp.map(x => x.name))}.`, [
        chk('track', 'Track it from the last kill (two days lost if the trail runs out)', 'scouting', great ? 2.5 : 2, 'You find its path, and it tells you something.', 'The trail runs out on stony ground. Days lost casting about.', { clue: 1 }, { days: 2 }),
        chk('herders', 'Ask the herders where it drinks and sleeps (a day lost if they will not say)', 'speech', 1.5, 'A herd-boy knows its water and its hour.', 'They are too frightened to say much.', { clue: 1 }, { days: 1 })]));
      S.push(stage('What it is', 'Everyone nearby has a story about it, and the stories disagree.', [
        chk('lore', 'Sift the stories for what is true: how it hunts, what draws it', 'lore', great ? 2.5 : 2, `You sort the true from the tall. The stories agree on one thing: it ${bait[2]}.`, 'The stories contradict each other. You learn nothing you trust.', { clue: 1, bait: 1, lore: `How to hunt ${nm}: it ${bait[2]}.` }, {}),
        chk('cast', 'Walk the ground again with fresh eyes (a day lost if nothing turns up)', 'fieldcraft', 2.5, 'A second look turns up what the first missed.', 'Nothing new, and a day gone.', { clue: 1 }, { days: 1 })]));
      S.push(pickStage19('Where it lies up', 'You have what you have. Choose where to go in.', { ok: 'It is there. You come on it lying up, and it does not see you first.', win: { edge: 2 } },
        { bad: x => `Nothing at ${x.name} but old sign. Two days go by finding the right place, and it takes another beast from a farm meanwhile.`, fail: { days: 2, alert: 1 } }));
      const waitO = chk('wait', 'Lie up downwind and let it come to you (risk: it sees you)', 'nerve', 2, 'The men hold still and silent as it comes.', 'Someone breaks and runs. It sees you.', { edge: 1 }, { alert: 1, morale: -4 });
      const st = stage('The bait', 'Now to draw it out where you want it.', [waitO]);
      st.dyn = e => { st.opts = [...BAITS.map(x => ({ k: x[0], label: `${x[1]} (two days)`, pick: true, right: x === bait, note: e.baitKnown ? (x === bait ? 'What the stories say draws it' : 'Not what the stories say') : 'A guess: you do not know what draws it', ok: 'It comes to the bait at dusk, and the pit holds it long enough.', bad: 'It will not come to that. It circles the camp all night instead, and knows your smell now.', win: { edge: 2, days: 2 }, fail: { days: 2, alert: 1 } })), waitO]; };
      S.push(st);
      if (great) S.push(stage('Its brood', 'It is not alone: its young are around the lair.', [
        fgt('brood', 'Kill the brood first', .45, 'beast', 'its brood', 'The brood is dead.', {}),
        chk('slip', 'Leave them be and go for the beast (risk: they call it to them)', 'cunning', 3, 'You pass them by.', 'They scream, and it comes to them.', { edge: 0 }, { alert: 1 })]));
      S.push(stage('The kill', `${cap1(nm)} comes out of cover.`, [fgt('kill', 'Fight it', 1, 'beast', nm, `${cap1(nm)} is dead.`, {})]));
      return { kind: 'hunt', title: c.title, lore, stages: S, place: b.lair, prize: 'its head', spots: sp }; }
    function buildHunt(c) { const b = W.beasts.find(x => x.id === c.beast); if (!b) return null; const nm = b.name || b.kind; const def = b.def || {};
      const tales = factsBy(f => f.beastId === b.id); const lore = [`${cap1(def.text || nm)}.`, `It has been known around ${b.lair} since ${b.knownY || b.born}${b.toll ? `, and has taken about ${b.toll} lives` : ''}.`, ...tales.slice(-3).map(x => `${x.t}`)];
      if (RV >= 19 && !LEGACY) return buildHunt19(c, b, nm, def, lore);
      const S = []; const great = b.tier !== 'lesser'; const hab = (def.hab || [])[0] || 'wild';
      S.push(stage('Picking up the trail', `The farms around ${b.lair} show where it has been: broken fences, a byre door torn off.`, [
        chk('track', 'Track it from the last kill (two days lost if the trail runs out)', 'scouting', great ? 2.5 : 2, 'You find its path and how it goes.', 'The trail runs out on stony ground. Days lost casting about.', { edge: 1 }, { days: 2 }),
        chk('herders', 'Ask the herders where it drinks and sleeps (a day lost if they will not say)', 'speech', 1.5, 'A herd-boy knows its water and its hour.', 'They are too frightened to say much.', { edge: 1 }, { days: 1 })]));
      if (tales.length || b.named) S.push(stage('What it is', `Everyone nearby has a story about it, and the stories disagree.`, [
        chk('lore', 'Sift the stories for what is true: what it fears, where it is weak', 'lore', great ? 3 : 2, `You learn what it is: where its hide is thin, what makes it turn.`, 'The stories contradict each other. You go in knowing little.', { edge: 1, lore: `How to fight ${nm}: what the company learned at ${b.lair}.` }, {})]));
      S.push(stage('The lair', `Its lair is in the ${hab} above ${b.lair}.`, [
        chk('trap', 'Dig a pit, bait it and wait (two days; a big edge if it works)', 'fieldcraft', 2.5, 'It comes to the bait at dusk and the pit holds it long enough.', 'It smells the men and circles. It knows you now.', { edge: 2, days: 2 }, { alert: 1, days: 2 }),
        chk('wait', 'Lie up downwind and let it come to you (risk: it sees you)', 'nerve', 2, 'The men hold still and silent as it comes.', 'Someone breaks and runs. It sees you.', { edge: 1 }, { alert: 1, morale: -4 })]));
      if (great) S.push(stage('Its brood', 'It is not alone: its young are around the lair.', [
        fgt('brood', 'Kill the brood first', .45, 'beast', 'its brood', 'The brood is dead.', {}),
        chk('slip', 'Leave them be and go for the beast (risk: they call it to them)', 'cunning', 3, 'You pass them by.', 'They scream, and it comes to them.', { edge: 0 }, { alert: 1 })]));
      S.push(stage('The kill', `${cap1(nm)} comes out of the ${hab}.`, [fgt('kill', 'Fight it', 1, 'beast', nm, `${cap1(nm)} is dead.`, {})]));
      return { kind: 'hunt', title: c.title, lore, stages: S, place: b.lair, prize: 'its head' }; }

    function buildManhunt(c) { const pid = c.menace || c.target; const p = P(pid); if (!p) return null; const m = (W.menaces || []).find(x => x.id === pid);
      const deeds = factsBy(f => f.actor === p.id && (f.size || 0) >= 2); const lore = [`${fullN(p)}, ${A.age(p)} years old, of ${p.faction || 'no house now'}.`, ...(m ? [`${m.origin === 'exiled' ? 'Driven out' : m.origin === 'tax' ? 'Turned hard collecting taxes as a reeve' : 'Gone outlaw'} ${yrsAgo(m.y)}${m.wins ? `, and ${timesW(m.wins)} since then ${pro(p).he} has got away with it` : ''}.`] : []), ...deeds.slice(-3).map(x => x.t)];
      const S = []; const home = (m && m.home) || p.place;
      if (RV >= 19 && !LEGACY) return buildManhunt19(c, p, m, home, lore);
      S.push(stage('Picking up the trail', `${fullN(p)} was last seen around ${home}.`, [
        chk('ask', 'Ask in the taverns and the market (two days lost if no one talks)', 'speech', 2, 'A carter saw them two days ago and says which way.', 'Nobody will say they saw anything.', { edge: 1 }, { days: 2 }),
        chk('buy', `Pay an informer (${money(150)}; he may warn them)`, 'cunning', 1.5, 'The informer earns his coin.', 'The informer takes the coin and warns them.', { edge: 1, coin: -150 }, { coin: -150, alert: 1 }),
        chk('track', 'Find their camp from the signs on the roads (two days lost if not)', 'scouting', 2.5, 'Cold fires and a trodden path lead to them.', 'The signs lead nowhere.', { edge: 1 }, { days: 2 })]));
      if (p.retainers > 6 || (m && m.tier >= 2)) S.push(stage('Their followers', `${fullN(p)} does not travel alone: ${p.retainers || 'a dozen'} followers, some of them sworn.`, [
        chk('split', 'Buy off or frighten off the weaker ones (fewer to fight; risk: they are warned)', 'speech', 2.5, 'Half of them slip away in the night, paid or scared.', 'They stay loyal, and now they know you are coming.', { thin: .3 }, { alert: 1 }),
        chk('cut', 'Cut off their water and supplies first (takes a day; fewer fit to fight)', 'fieldcraft', 2, 'Their men go hungry and will fight worse.', 'They had stores laid by.', { thin: .2, days: 1 }, { days: 1 })]));
      S.push(stage('Cornering them', 'You have them in a fold of the hills with one way out.', [
        chk('ambush', 'Wait for them at the way out (risk: they come out ready)', 'cunning', 2, 'They walk into it.', 'They smell it and come out fighting.', { edge: 1 }, { alert: 1 }),
        chk('rush', 'Go in at once, before they can scatter (risk: a harder fight)', 'command', 2, 'Your line closes before they can run.', 'Some slip through.', { edge: 1 }, { thin: -.1 })]));
      S.push(stage('The taking', `${fullN(p)} stands with what is left of ${pro(p).his} band.`, [fgt('take', 'Take them', 1, 'field', `${fullN(p)}'s band`, `${fullN(p)} is taken.`, {}),
        chk('yield', 'Call on them to yield, alive (a hard fight if they refuse)', 'nerve', 3, `${fullN(p)} throws down ${pro(p).his} blade.`, 'They laugh, and come on.', { quietWin: true, yieldWin: true }, { fightNext: 1 })]));
      return { kind: 'manhunt', title: c.title, lore, stages: S, place: home, prize: fullN(p) }; }

    function buildManhunt19(c, p, m, home, lore) { const S = []; const N = fullN(p), he = pro(p).he; const H0 = W.places[home] || {}; const dd = q => ((W.places[q].x || 0) - (H0.x || 0)) ** 2 + ((W.places[q].y || 0) - (H0.y || 0)) ** 2; const near = (Object.keys(W.places).filter(q => q !== home && !W.places[q].swallowed).sort((a, b2) => dd(a) - dd(b2))[0]) || home;
      const sp = spots19(SPOTS_M(home, near)); const lord = W.places[home] && W.places[home].holder;
      S.push(stage('Asking after them', `${N} was last seen around ${home}. Word is ${he} is lying low in one of three places: ${sp[0].name}, ${sp[1].name} or ${sp[2].name}.`, [
        chk('ask', 'Ask in the taverns and the market (two days lost if no one talks)', 'speech', 2, 'A carter saw them two days ago, and lets something slip.', 'Nobody will say they saw anything.', { clue: 1 }, { days: 2 }),
        chk('buy', `Pay an informer (${money(150)}; he may lie, or warn them)`, 'cunning', 1.5, 'The informer earns his coin.', 'The informer takes the coin, tells you what you want to hear, and warns them.', { clue: 1, coin: -150 }, { coin: -150, alert: 1, lie: 1 }),
        chk('track', 'Read the signs on the roads (two days lost if not)', 'scouting', 2.5, 'Cold fires and a trodden path tell you something.', 'The signs lead nowhere.', { clue: 1 }, { days: 2 })]));
      S.push(stage('A second lead', `One lead is not enough to kick in a door on.`, [
        chk('watch', 'Watch the roads at night for anyone carrying food out (a day lost if not)', 'scouting', 2, 'A boy with a covered basket takes a path he should not.', 'Nobody moves at night.', { clue: 1 }, { days: 1 }),
        chk('lean', `Lean on someone known to drink with ${N} (risk: ${he} is warned)`, 'nerve', 2, 'He talks, once he understands you mean it.', `He says nothing, and runs to warn ${N}.`, { clue: 1 }, { alert: 1 })]));
      S.push(pickStage19('Where they hide', `Choose where to go in. Going in at the wrong place will cost you, and not only in days.`, { ok: `${N} is there. You have the place ringed before ${he} knows it.`, win: { edge: 2 } },
        { bad: x => `You break in at ${x.name}. Honest folk, frightened, and ${N} is not there. Word of it runs ahead of you${lord ? `, and ${lord} will hear how you treated their people` : ''}.`, fail: { days: 2, alert: 1, morale: -4, fame: -1, ...(lord && lord !== FN ? { griev: lord } : {}) } }));
      if (p.retainers > 6 || (m && m.tier >= 2)) S.push(stage('Their followers', `${N} does not travel alone: ${p.retainers || 'a dozen'} followers, some of them sworn.`, [
        chk('split', 'Buy off or frighten off the weaker ones (fewer to fight; risk: they are warned)', 'speech', 2.5, 'Half of them slip away in the night, paid or scared.', 'They stay loyal, and now they know you are coming.', { thin: .3 }, { alert: 1 }),
        chk('cut', 'Cut off their water and supplies first (takes a day; fewer fit to fight)', 'fieldcraft', 2, 'Their men go hungry and will fight worse.', 'They had stores laid by.', { thin: .2, days: 1 }, { days: 1 })]));
      S.push(stage('The taking', `${N} stands with what is left of ${pro(p).his} band.`, [fgt('take', 'Take them', 1, 'field', `${N}'s band`, `${N} is taken.`, {}),
        chk('yield', 'Call on them to yield, alive (a hard fight if they refuse)', 'nerve', 3, `${N} throws down ${pro(p).his} blade.`, 'They laugh, and come on.', { quietWin: true, yieldWin: true }, { fightNext: 1 })]));
      return { kind: 'manhunt', title: c.title, lore, stages: S, place: home, prize: N, spots: sp, man: N }; }

    function buildRaid(c) { const tf = W.factions[c.target]; const pl = W.places[c.place]; if (!tf || !pl) return null;
      const lms = (W.landmarks || []).filter(l => l.place === c.place && l.state !== 'ruined'); const laws = (W.changes || []).filter(x => x.fac === tf.name).slice(-1);
      const lore = [`${c.place}: about ${pl.size.toLocaleString('en-US')} souls${pl.walls ? ', walled' : ''}, held by ${tf.name}${(pl.held || []).length ? `, who took it from ${pl.held[pl.held.length - 1].fac} in ${pl.held[pl.held.length - 1].until}` : ''}.`, ...lms.filter(l => l.text).slice(0, 2).map(l => lmLine(l)), ...laws.map(x => /^law: /.test(x.what) ? `Their law there: ${x.what.replace(/^law: /, '')}.` : /^a sect: that /.test(x.what) ? `A sect has spread among ${tf.name}. It teaches ${x.what.replace(/^a sect: /, '')}.` : `New among ${tf.name}: ${x.what}.`)];
      const S = [];
      S.push(stage('Scouting the fields', `${cap1(c.place)}'s outlying farms, granaries and herds.`, [
        chk('scout', 'Watch when the riders go out and where the herds graze (risk: you are seen)', 'scouting', 2, 'You know where the herds are and when the riders change.', 'A herd-boy sees you and runs for the town.', { edge: 1 }, { alert: 1 }),
        chk('spy', 'Send a man in as a pedlar (risk: he is caught and hurt)', 'cunning', 2, 'Your pedlar comes back with the lie of the place.', 'Your pedlar does not come back.', { edge: 1 }, { wound: 1, alert: 1 })]));
      const fd = (G.feuds || []).find(x => x.fac === tf.name);
      if (fd) S.push(stage('A house divided', `The ${fd.a} and ${fd.b} families of ${tf.name} are at odds over ${fd.why}.`, [
        chk('use', `Tell the ${fd.b} family their rivals' herds are unguarded (fewer will fight you)`, 'speech', 2.5, `The ${fd.b} family look the other way while you work.`, 'They tell the town instead.', { thin: .3 }, { alert: 1 })]));
      S.push(stage('What to take', 'There is more than you can carry away.', [
        chk('herds', 'Drive off the herds (more spoil; a day lost if they scatter)', 'fieldcraft', 2, 'You drive the herds off into the hills.', 'The beasts scatter everywhere.', { loot: .2 }, { loot: -.2, days: 1 }),
        chk('granary', 'Burn the granary and take the seed-corn (more spoil and hatred; risk: a fight)', 'command', 2, 'The granary burns; the seed-corn is yours.', 'The townsfolk turn out to save it.', { loot: .1, griev: tf.name }, { fightNext: .6 })]));
      S.push(stage('The strike', `The ${pl.walls ? 'gate guard' : 'farm levies'} of ${c.place} turn out.`, [fgt('strike', 'Hit them before they form up', 1, 'raid', `the guards of ${c.place}`, 'The guard is broken.', {})]));
      S.push(stage('Getting away', 'Loaded with spoil, the company is slow, and riders will come after you.', [
        chk('cover', 'Leave a rearguard and cover the tracks (risk: two men hurt)', 'fieldcraft', 2, 'The riders lose you in the night.', 'Riders catch the rearguard.', {}, { wound: 2 }),
        chk('ford', 'Take the old ford nobody uses (risk: you lose some spoil)', 'scouting', 2.5, 'You are over the river before they know which way you went.', 'The ford is in spate. You lose some of the spoil.', {}, { loot: -.25 })]));
      return { kind: 'raid', title: c.title, lore, stages: S, place: c.place, prize: 'the spoil' }; }

    function buildRescue(c) { const v = P(c.captive); if (!v || !v.captive) return null; const holder = W.factions[c.target];
      const lore = [`${fullN(v)}, ${A.age(v)}, of ${v.faction}${v.house ? ', the ' + v.house + ' family' : ''}.`, v.captive.fam ? `Seized by the ${v.captive.fam} family in their quarrel with the ${v.house} family.` : `Held by ${c.target}${v.captive.y ? ' since ' + v.captive.y : ''}.`, ...placeLore(c.place), ...factsBy(f => f.target === v.id).slice(-2).map(x => x.t)];
      const S = [];
      S.push(stage('Where they keep them', `${cap1(c.target)} hold ${fullN(v)} somewhere in ${c.place}.`, [
        chk('ask', 'Find a servant who will talk (risk: they are warned)', 'speech', 2, 'A kitchen girl knows the room, and the hour the guard eats.', 'The servant goes straight to the steward.', { edge: 1 }, { alert: 1 }),
        chk('watch', 'Watch the house and count the guards (two nights lost if it fails)', 'scouting', 2, 'You know the guard and where the prisoner sleeps.', 'You learn little, and lose two nights.', { edge: 1 }, { days: 2 })]));
      S.push(stage('Getting in', holder && W.places[c.place] && W.places[c.place].walls ? 'Walls, a gate, a yard, then the house.' : 'A yard and a house with barred windows.', [
        chk('sneak', 'Over the back wall at the dead of night (risk: they hear you)', 'cunning', 2.5, 'You are inside without a sound.', 'A dog. Then shouting.', { quiet: 1 }, { alert: 1 }),
        chk('bluff', 'Walk in by the front, posing as guards of the house (risk: a fight at the gate)', 'speech', 3, 'The gate-man waves you through.', 'The gate-man knows every guard by name.', { quiet: 1 }, { alert: 1, fightNext: .6 })]));
      S.push(stage('The cell', `${fullN(v)} is behind a locked door, with one guard asleep in the passage.`, [
        chk('lock', 'Work the lock (risk: noise and a fight)', 'fieldcraft', 2, 'The lock gives.', 'The lock will not give; you break the door, loudly.', { quietWin: true }, { alert: 1, fightNext: 1 }),
        fgt('force', 'Take the guard and the keys by force', .5, 'relic', 'the gaolers', 'The guard is down and the door open.', { quietWin: true })]));
      return { kind: 'rescue', title: c.title, lore, stages: S, place: c.place, prize: fullN(v) }; }

    function buildHeist(c) { const o = c.relic != null ? (W.objects || []).find(x => x.id === c.relic) : null; const nm = o ? o.name : 'the goods';
      const lore = o ? [`${cap1(o.name)}, a relic of the ${o.people || 'old'} folk, made by ${o.origin}.`, ...(o.lastMove ? [`It was ${o.lastMove.how} in ${o.lastMove.y}.`] : []), ...factsBy(f => f.obj === o.id).slice(-3).map(x => x.t), ...placeLore(c.place)] : [`${cap1(c.rival || c.target || 'they')} keep their stores at ${c.place}.`];
      const S = [];
      S.push(stage('Casing the place', `${o ? cap1(o.holderFac || c.target) + ' keep it' : 'The stores are'} at ${c.place}${o && o.guarded ? ', under guard' : ''}.`, [
        chk('case', 'Watch it for three days (risk: you are noticed)', 'scouting', 2, 'You know the guard, the hours and the doors.', 'You learn nothing new, and someone noticed you watching.', { edge: 1, days: 3 }, { alert: 1, days: 3 }),
        chk('inside', 'Bribe someone inside (120 coins; they may talk)', 'cunning', 2.5, 'A clerk will leave a door unbarred, for a price.', 'The clerk takes your coin and talks.', { edge: 1, coin: -120 }, { coin: -120, alert: 1 })]));
      S.push(stage('Getting in', 'A strongroom behind a yard.', [
        chk('night', 'Go in by night, a few of you (risk: a guard wakes)', 'cunning', 2.5, 'In without a sound.', 'A guard was awake.', { quiet: 1 }, { alert: 1 }),
        fgt('storm', 'Storm the yard', .6, 'relic', 'the yard guard', 'The yard is yours.', {})]));
      if (o && o.real) S.push(stage('The strongroom', `${cap1(nm)} lies in a chest, and the chest has marks on it in the old writing.`, [
        chk('ward', 'Read the marks before you touch it (risk: the ward hurts your men)', 'lore', 2.5, 'The marks are a ward; you know how to lift it without harm.', 'You cannot read them and lift it anyway. The ward strikes: a cold shock goes through the men.', { quietWin: true }, { wound: 1, morale: -6, quietWin: true }),
        chk('grab', 'Take the chest and go (the men may balk)', 'nerve', 1.5, 'You have it.', 'You have it, but the men are afraid to carry it.', { quietWin: true }, { morale: -4, quietWin: true })]));
      else S.push(stage('The strongroom', 'Locks, bars and a sleeping clerk.', [
        chk('lock', 'Work the locks (risk: noise and a fight)', 'fieldcraft', 2, 'The locks give.', 'The locks fight you; the noise brings the guard.', { quietWin: true }, { alert: 1, fightNext: 1 })]));
      return { kind: 'heist', title: c.title, lore, stages: S, place: c.place, prize: nm }; }

    function placeLore(pn) { const pl = W.places[pn]; if (!pl) return []; const out = []; const h = (pl.held || []).slice(-2);
      if (h.length) out.push(`${cap1(pn)} has changed hands. ${h.map(x => `${cap1(x.fac)} held it until ${x.until}${HOWW[x.how] ? ', ' + HOWW[x.how] : ''}`).join('. ')}.`);
      const lm = (W.landmarks || []).find(l => l.place === pn && l.text && l.state !== 'ruined'); if (lm) out.push(lmLine(lm));
      const sc = (W.scars || []).find(x => x.place === pn); if (sc) out.push(`In ${sc.y}, ${sc.how}.`); return out; }
    function buildFeud(c) { const f = W.factions[c.employer]; if (!f) return null; const fd = (G.feuds || []).find(x => x.fac === f.name && (x.a === c.house || x.b === c.house)); const hp = P(c.giverId), rh = P(c.rivalHead);
      const fams = familiesOf(f); const mine = fams.find(x => x.house === c.house), theirs = fams.find(x => x.house === c.rivalHouse);
      const lore = [`${cap1(f.name)}: the ${c.house} family${mine ? ` (${mine.n} of them${mine.leads ? ', who lead the house' : ''})` : ''} and the ${c.rivalHouse} family${theirs ? ` (${theirs.n}${theirs.council ? ', ' + theirs.council + ' on the council' : ''})` : ''}.`, fd ? `They fell out over ${fd.why}.` : '', ...(rh ? factsBy(f2 => f2.actor === rh.id && (f2.size || 0) >= 3 && f2.fac === f.name).slice(-2).map(x => x.t) : []), ...placeLore(c.place)];
      const S = [];
      S.push(stage('Hearing both sides', `${hp ? fullN(hp) : 'Your employer'} tells it one way. The ${c.rivalHouse} family would tell it another.`, [
        chk('listen', `Hear the ${c.rivalHouse} side too, quietly`, 'speech', 2, `You learn what the ${c.rivalHouse} family fear, and where their swords drink.`, 'They will not talk to a hired blade.', { edge: 1, lore: `The ${c.rivalHouse} family's side of it: it began as a matter of pride, and became one of blood.` }, {}),
        chk('read', 'Find out who in the house would stay out of it (risk: they are warned)', 'cunning', 2, 'You know who would stay out of it.', 'You misjudge it; a cousin warns them.', { thin: .2 }, { alert: 1 })]));
      S.push(stage('Their hired swords', `The ${c.rivalHouse} family keep hired swords in ${c.place}, in a yard by the river.`, [
        chk('watch', 'Watch the yard and count them (risk: they see you)', 'scouting', 2, 'You know their number and their watch.', 'They see you watching.', { edge: 1 }, { alert: 1 }),
        chk('scare', 'Warn them you are coming so some leave (risk: the rest are ready)', 'nerve', 2.5, 'Half of them find other work by morning.', 'They stay, and they are ready.', { thin: .3 }, { alert: 1 })]));
      S.push(stage('Settling it', `The ${c.rivalHouse} family's swords are in the yard.`, [fgt('break', 'Break them', 1, 'field', `the ${c.rivalHouse} family's hired swords`, 'They are broken.', {}),
        chk('terms', 'Offer them a way out: leave the town and live (a fight if they refuse)', 'speech', 3, 'They take the road out of town.', 'They take it as an insult.', { quietWin: true }, { fightNext: 1 })]));
      return { kind: 'feud', title: c.title, lore, stages: S, place: c.place, prize: `the ${c.rivalHouse} family's pride` }; }
    function buildEnforce(c) { if (c.town) return null; const d = (W.defiances || []).find(x => x.id === c.ruling); const lf = W.factions[c.target], cf = W.factions[c.employer]; if (!d || !lf || !cf) return null;
      const lore = [`In ${d.y} an arbiter ruled for ${d.claimant} against ${d.loser}${d.amount ? `: ${money(d.amount)} owed` : ''}. ${cap1(d.loser)} refused.`, ...factsBy(f => f.verb === 'arbiter' && f.ofac === lf.name).slice(-2).map(x => x.t), ...placeLore(c.place)];
      const S = [];
      S.push(stage('Carrying the ruling', `You come to ${c.place} with the arbiter's words and ${cf.name}'s seal.`, [
        chk('read', 'Read the ruling aloud in the market (fewer will fight; risk: they are warned)', 'speech', 2.5, `The townsfolk hear it; ${lf.name} lose face if they refuse.`, 'The crowd jeers you down.', { thin: .3 }, { alert: 1 }),
        chk('steward', `Go straight to ${lf.name}'s steward (risk: he calls the guard)`, 'nerve', 2, 'The steward is frightened, and talks of paying.', 'The steward calls the guard.', { edge: 1 }, { alert: 1 })]));
      S.push(stage('What can be taken', `${cap1(lf.name)}'s stores and tolls in ${c.place}.`, [
        chk('seize', 'Seize the toll-house and its chest (risk: a fight)', 'command', 2, 'You hold the toll-house.', 'The toll-men fight back.', { edge: 1 }, { fightNext: .5 }),
        chk('count', 'Find where the coin is really kept (a day lost if not)', 'cunning', 2.5, 'You find it hidden under the shrine floor.', 'Nothing where you looked.', { edge: 1 }, { days: 1 })]));
      S.push(stage('Payment', `${cap1(lf.name)}'s guard stand between you and the coin.`, [fgt('take', 'Take it by force', 1, 'field', `the guards of ${lf.name}`, 'The guard gives way.', {}),
        chk('pay', 'Warn them that defying the ruling will cost more than paying (a fight if they refuse)', 'speech', 3, `${cap1(lf.name)} pay.`, 'They would rather fight.', { quietWin: true, yieldWin: true }, { fightNext: 1 })]));
      return { kind: 'enforce', title: c.title, lore, stages: S, place: c.place, prize: 'the sum owed' }; }
    const ENC_BUILD = { feud: buildFeud, enforce: buildEnforce, delve: buildDelve, beast: buildHunt, menace: buildManhunt, bounty: buildManhunt, raid: buildRaid, rescue: buildRescue, relic: buildHeist, warehouse: buildHeist };
    function makeEnc(c) { const f = ENC_BUILD[c.kind]; if (!f) return null; let e = null; try { e = f(c); } catch (err) { e = null; } if (!e || !e.stages.length) return null;
      return { ...e, c, i: 0, log: [], edge: 0, alert: 0, loot: 1, thin: 0, days: 0, food: 6 + 5 * G.gear.pack, fightNext: 0, quiet: 0, done: false, last: null }; }

    // ---- running an encounter with the main company
    function encLeader() { return capP(); }
    function startEnc(c) { const e = makeEnc(c); if (!e) return false; if (RV >= 19 && !LEGACY) c.lateDays = 0; const L = encLeader(); e.leader = L && L.id; e.xp = []; const mem = (G.encTries = G.encTries || {})[c.id] || 0; if (mem) { e.alert += Math.min(2, mem); e.log.push('They know someone tried before, and are watching for you.'); }
      if (c.prep) { e.edge += Math.min(3, c.prep.edge); e.alert += c.prep.alert; e.food = Math.max(1, e.food + c.prep.food); if (c.prep.edge || c.prep.alert) e.log.push(c.prep.edge && c.prep.alert ? (foeKind(c).beast ? `You arrive well readied, though ${foeKind(c).noun} may already know you are near.` : 'You arrive well readied, though they may be expecting you.') : c.prep.edge ? 'You arrive well readied.' : foeKind(c).beast ? `You arrive, and ${foeKind(c).noun} may already know you are near.` : 'You arrive, and they may be expecting you.'); } e.coinOnce = !!(G.encCoin = G.encCoin || {})[c.id]; G.enc = e; G.state = 'encounter'; e.log.push(`${e.title}.`); return true; }
    function encView(e) { const st = e.stages[e.i]; const L = encLeader(); const sk = skillsOf(L);
      return { title: e.title, kind: e.kind, lore: e.lore, step: e.i + 1, steps: e.stages.length, log: e.log.slice(-6), edge: e.edge, alert: e.alert, days: e.days, food: e.food, last: e.last,
        clues: e.clues || [], stage: st ? { t: st.t, text: st.text, opts: st.opts.map(o => o.pick ? { k: o.k, label: o.label, pick: true, note: o.note } : o.fight ? { k: o.k, label: o.label, fight: true, risk: risk(e.c.E * o.fight.mult * (1 + .25 * e.alert) * (1 - .1 * e.edge) * (1 - e.thin)) } : { k: o.k, label: o.label, skill: SKN[o.skill], chance: Math.round(odds(sk[o.skill] + helpFrom(G.men, o.skill), o.diff) * 100) }) } : null,
        leader: L ? fullN(L) : null, skills: sk }; }
    function applyEff(e, eff, men, who) { if (!eff) return; if (eff.edge) e.edge += eff.edge; if (eff.alert) e.alert += eff.alert; if (eff.loot) e.loot = Math.max(.2, e.loot + eff.loot); if (eff.thin) e.thin = clamp(e.thin + eff.thin, -.2, .5); if (eff.days) e.days += eff.days;
      if (eff.coin) { if (eff.coin > 0 && men === G.men && e.coinOnce) { e.log.push('(Picked over already.)'); } else { pf$().coin = Math.max(0, pf$().coin + eff.coin); if (eff.coin > 0) { e.log.push(`(${money(eff.coin)} found.)`); if (men === G.men) { G.encCoin = G.encCoin || {}; G.encCoin[e.c.id] = 1; e.coinOnce = true; } } } }
      if (eff.morale) { if (men === G.men) G.morale = clamp(G.morale + eff.morale, 0, 100); }
      if (eff.wound) for (let i = 0; i < eff.wound; i++) { const pool = men.filter(m => m.wound < 2); if (pool.length) pick(pool).wound++; }
      if (eff.griev && W.factions[eff.griev] && (men === G.men || RV < 19 || LEGACY)) A.L(eff.griev, FN).griev += 1; if (eff.griev && guilds().find(g => g.name === eff.griev)) gwarm(guilds().find(g => g.name === eff.griev), -2);
      if (eff.lore) e.lore.push(eff.lore); if (eff.fightNext) e.fightNext = Math.max(e.fightNext, eff.fightNext); if (eff.quietWin) e.quietWin = true; if (eff.yieldWin) e.yieldWin = true; if (eff.quiet) e.quiet += eff.quiet;
      if (eff.clue) for (let i = 0; i < eff.clue; i++) clue19(e); if (eff.lie) lie19(e); if (eff.bait) e.baitKnown = true; if (eff.fame && men === G.men) fame(eff.fame); if (RV >= 19 && !LEGACY && e.days && e.c && men === G.men) e.c.lateDays = e.days; }
    function encChoose(k) { const e = G.enc; if (!e || G.state !== 'encounter') return; const st = e.stages[e.i]; const o = st && st.opts.find(x => x.k === k); if (!o) return;
      if (o.fight) return encFight(e, o);
      if (o.pick) { const t = o.right ? o.ok : o.bad; e.log.push(`${st.t}: ${stepW(o.label)}. ${t}`); e.last = { ok: !!o.right, text: t }; applyEff(e, o.right ? o.win : o.fail, G.men, encLeader()); return encNext(e); }
      const L = encLeader(); const sk = skillsOf(L); const p = odds(sk[o.skill] + helpFrom(G.men, o.skill), o.diff); const ok = r() < p; useSkill(L, o.skill, ok);
      e.log.push(`${st.t}: ${stepW(o.label)}. ${ok ? o.ok : o.bad}`); e.last = { ok, text: ok ? o.ok : o.bad, skill: SKN[o.skill] }; applyEff(e, ok ? o.win : o.fail, G.men, L);
      if (e.fightNext && !e.quietWin) { const mult = e.fightNext; e.fightNext = 0; const lastSt = e.i >= e.stages.length - 1; const fo = lastSt && st.opts.find(x => x.fight); return encFight(e, { k: lastSt ? 'lastforced' : 'forced', label: 'Fight', fight: lastSt ? { mult: Math.max(1, fo ? fo.fight.mult : 1), ctx: (fo && fo.fight.ctx) || CTX_OF(e.c), foe: (fo && fo.fight.foe) || foeName(e.c) } : { mult: mult * .5, ctx: CTX_OF(e.c), foe: foeName(e.c) }, ok: 'You fight your way through.', win: {} }); }
      if (e.quietWin) return encEnd(e, e.yieldWin ? 'yield' : 'win', true);
      encNext(e); }
    function encNext(e) { e.i++; const ns = e.stages[e.i]; if (ns && ns.dyn) ns.dyn(e); if (e.i >= e.stages.length) return encEnd(e, 'win', true); }
    function encFight(e, o) { const last = (e.i >= e.stages.length - 1 && o.k !== 'forced') || o.k === 'lastforced';
      const E = Math.max(2, e.c.E * o.fight.mult * (1 + .15 * e.alert) * (1 - .12 * Math.min(e.edge, 4)) * (1 - e.thin));
      const cc = last ? { ...e.c, E } : { kind: 'trouble', encMid: true, title: `${e.title}: ${e.stages[e.i] ? e.stages[e.i].t.toLowerCase() : 'a fight'}`, enemy: e.c.enemy, E, pay: 0, own: true, place: e.c.place, x: e.c.x, y: e.c.y };
      if (last) { cc.encFinal = true; G.job = cc; } e.fighting = { last, okText: o.ok, win: o.win };
      startBattle(cc, o.fight.foe || foeName(e.c), o.fight.ctx || CTX_OF(e.c)); if (G.battle) { G.battle.loot = e.loot; if (e.edge >= 2) { G.battle.EH *= .85; G.battle.log.push('You know the ground; they do not see you until you are on them.'); } } }
    function encAfterFight(B) { const e = G.enc; if (!e || !e.fighting) return false; const fx = e.fighting; e.fighting = null; const ok = B.result === 'win' || B.result === 'yield' || (B.result === 'partial' && !fx.last);
      if (fx.last) { encHunger(e); if (ok) encXp(e); e.log.push(`The last fight, against ${theFoe(B.foe)}, ${LASTFW[B.result] || 'is over'}.${B.dead.length ? ` ${andList(B.dead)} fell.` : ''}`); encChronicle(e, ok); G.enc = null; return false; } // the last fight paid out like any contract
      if (!ok) { storyJobEnd(e.c, 'loss'); e.log.push('Beaten back, the company gives up the attempt.'); encXp(e); encHunger(e); const emp = e.c.employer && W.factions[e.c.employer]; if (emp && !e.c.own && !e.c.self) A.L(emp.name, FN).trust -= .5; fame(-2); G.morale = clamp(G.morale - 8, 0, 100); encChronicle(e, false); G.enc = null; G.state = 'camp'; if (G.job === e.c) { G.job = null; G.dest = null; } feed(`${e.title}: driven back.`, 'bad'); return true; }
      e.log.push(fx.okText); applyEff(e, fx.win, G.men, encLeader()); G.state = 'encounter'; encNext(e); return true; }
    function encEnd(e, res, quiet) { // finished without a last battle: pay and consequences as a quiet win
      if (quiet) { encHunger(e); encXp(e);
        G.state = 'camp'; const cc = { ...e.c, encFinal: true }; G.job = cc; startBattle(cc, foeName(e.c)); const B = G.battle; B.loot = e.loot; B.log = [...e.log]; B.log.push(e.yieldWin ? `${cap1(e.prize)} gives up without a fight.` : 'Done, and not a blade drawn at the end.');
        finish(res); encChronicle(e, true); G.enc = null; } }
    function encHunger(e) { if (!e.days || e.hungerDone) return; e.hungerDone = true; const d = Math.max(1, Math.min(e.days, 20)); const short = Math.max(0, d - e.food); if (short > 0) { G.morale = clamp(G.morale - short * 3, 0, 100); e.log.push(`The food ran out ${short} day${short > 1 ? 's' : ''} before the end; the men went hungry.`); } }
    function encChronicle(e, ok) { chronAdd(e.title, ok, (e.c.story || []).concat(e.log.slice(1).filter(l => !/^\(/.test(l))).concat([ok ? 'The job was done.' : 'The company turned back without finishing it.']), e.lore);
      if (e.days > 0) G.encDays = (G.encDays || 0) + Math.min(e.days, 20); }

    // ---- bands run the same chains, deciding by their captain's strategy
    function bandEnc(b, c) { const e = makeEnc(c); if (!e) return null; const sk = skillsOf(b.capt); const strat = b.strat || 'balanced'; const notes = [];
      let guard = 0; while (e.i < e.stages.length && guard++ < 12) { const st = e.stages[e.i];
        if (st.dyn) st.dyn(e); const scored = st.opts.map(o => { if (o.pick) return { o, p: .4 }; if (o.fight) { const E = e.c.E * o.fight.mult * (1 + .25 * e.alert) * (1 - .1 * e.edge) * (1 - e.thin); const q = bandPow(b) / Math.max(1, E); return { o, p: clamp(.5 + (q - 1) * .55, .05, .96), fight: true, E }; }
          return { o, p: odds(sk[o.skill] + helpFrom(b.men, o.skill), o.diff) }; });
        const pickO = strat === 'risky' ? (scored.find(s => s.fight) || scored.sort((x, y) => (y.o.win.loot || 0) - (x.o.win.loot || 0))[0]) : strat === 'careful' ? scored.sort((x, y) => y.p - x.p)[0] : scored.sort((x, y) => (y.p * (1 + (y.o.win && y.o.win.loot || 0))) - (x.p * (1 + (x.o.win && x.o.win.loot || 0))))[0];
        if (pickO.o.pick) { notes.push(`${lc(st.t)}: ${pickO.o.right ? 'guessed right' : 'guessed wrong'}`); applyEff(e, pickO.o.right ? pickO.o.win : pickO.o.fail, b.men, b.capt); e.i++; continue; }
        const ok = r() < pickO.p; if (!pickO.fight) useSkill(b.capt, pickO.o.skill, ok);
        if (pickO.fight) { const pts = Math.round(pickO.E / Math.max(1, bandPow(b)) * (ok ? 1.2 : 3) * (1 - .15 * G.gear.armour) + r()); for (let i = 0; i < pts; i++) { const pool = b.men.filter(m => m.wound < 2); if (!pool.length) break; const m = pick(pool); if (m.wound && r() < .4 - .1 * G.gear.surgeon) { b.men = b.men.filter(x => x !== m); notes.push(`${m.name} fell`); } else m.wound++; }
          if (!ok) { notes.push(`beaten at "${lc(st.t)}"`); return { win: false, notes, e }; } notes.push(`${lc(st.t)}: fought through`); }
        else { notes.push(`${lc(st.t)}: ${ok ? 'done' : 'went badly'}`); applyEff(e, ok ? pickO.o.win : pickO.o.fail, b.men, b.capt); if (e.quietWin) break; if (e.fightNext) { const q = bandPow(b) / Math.max(1, e.c.E * e.fightNext * .6 * (1 + .25 * e.alert)); e.fightNext = 0; if (r() > clamp(.5 + (q - 1) * .55, .05, .96)) { notes.push('caught and beaten off'); return { win: false, notes, e }; } } }
        e.i++; }
      (G.chron = G.chron || []).unshift({ when: when(), title: `${b.capt.name}'s band: ${e.title}`, ok: true, lore: e.lore.slice(0, 6) }); if (G.chron.length > 40) G.chron.length = 40;
      return { win: true, notes, e }; }

    // ==== GOVERNING: each town you hold has a mood, a steward when you are away, and a strategy ====
    const HSTRATS = { thrifty: 'Thrifty: spend little; the town grumbles a little', builder: 'Builder: put spare coin into works, a building a year if the purse allows', stern: 'Stern: strict justice and full taxes; the town fears more than it loves', generous: 'Generous: alms, feasts and soft judgements; the town warms, the purse thins' };
    const holdOf = pn => { const h = (G.holds = G.holds || {})[pn] = (G.holds || {})[pn] || { mood: 55, steward: null, strat: 'thrifty', log: [], built: -9 }; return h; };
    function stewardP(h) { if (!h.steward) return null; const p = P(h.steward); if (p) return p.died || p.captive ? null : p; return (G.stewMen || []).find(m => m.id === h.steward) || null; }
    function stewardName(h) { const s = stewardP(h); return s ? (s.vals ? fullN(s) : s.name) : null; }
    function stewardCands(pn) { const c = capP(); const out = []; const sp = c && P(c.spouse); if (sp && !sp.died && !sp.captive) out.push({ id: sp.id, name: fullN(sp), who: sp.sex === 'F' ? 'your wife' : 'your husband' });
      for (const k of (c ? c.children : []).map(P)) if (k && !k.died && !k.captive && A.age(k) >= A.PEOPLES[k.people].adult) out.push({ id: k.id, name: fullN(k), who: k.sex === 'F' ? 'your daughter' : 'your son' });
      for (const m of G.men.filter(m => m.lvl >= 2)) out.push({ id: m.id, name: m.name, who: `a level ${m.lvl} sword (stays home to govern, still paid)` });
      for (const m of (G.stewMen || [])) out.push({ id: m.id, name: m.name, who: 'governing now' });
      return out.map(o => ({ ...o, skills: skillsOf(P(o.id) || G.men.find(m => m.id === o.id) || (G.stewMen || []).find(m => m.id === o.id)) })); }
    function setSteward(pn, id) { if (!pf$().places.includes(pn) || G.state !== 'camp') return; if (id && !stewardCands(pn).some(c => c.id === id)) return; const h = holdOf(pn);
      const old = (G.stewMen || []).find(m => m.id === h.steward); if (old && !Object.entries(G.holds).some(([q, x]) => q !== pn && x.steward === old.id)) { G.stewMen = G.stewMen.filter(m => m !== old); G.men.push(old); }
      if (!id) { h.steward = null; feed(`No one governs ${pn} for you now.`, 'company'); return; }
      const m = G.men.find(x => x.id === id); if (m) { G.men = G.men.filter(x => x !== m); (G.stewMen = G.stewMen || []).push(m); }
      h.steward = id; feed(`${stewardName(h)} will govern ${pn} while you are away.`, 'company'); }
    const holdMoodTax = h => (.88 + h.mood / 400) * (h.strat === 'stern' ? 1.22 : 1);
    function holdLog(pn, text, kind) { const h = holdOf(pn); h.log.unshift({ when: when(), text }); if (h.log.length > 20) h.log.length = 20; feed(text.includes(pn) ? text : `${pn}: ${text}`, kind || 'ours'); }
    // a hold matter: present, you answer it as a letter; away, your steward decides by strategy and skill
    const MATTERS = {
      petition: (pn, h) => { const fam = pick(['a mason’s family', 'the river ferrymen', 'the widows of the last war', 'the young men of the lower town', 'the shrine-keepers']); const want = pick(['a new well', 'a feast for the saint’s day', 'their debts forgiven', 'a bridge over the brook', 'grain from your stores']); const cost = Math.round(W.places[pn].size * (.4 + r() * .5));
        return { title: `A petition in ${pn}`, text: `${cap1(fam)} of ${pn} ask for ${want}. It would cost about ${money(cost)}.`, opts: [{ k: 'grant', label: `Grant it (${money(cost)}; mood rises)`, coin: -cost, mood: 8 }, { k: 'refuse', label: 'Refuse (mood falls a little)', mood: -3 }, { k: 'half', label: 'Grant half and explain kindly (half the cost; Speech check)', coin: -Math.round(cost / 2), mood: 2, skill: 'speech', diff: 2, okMood: 5, badMood: -3 }],
          pickBy: { generous: 'grant', builder: 'grant', thrifty: 'refuse', stern: 'refuse' } }; },
      unrest: (pn, h) => ({ title: `Trouble in ${pn}`, text: `${cap1(pn)} is restless: ${pick(['a crowd at the hall door over the price of bread', 'a tax-gatherer beaten in the market', 'talk in the taverns that you are no lord of theirs', 'a brawl between your swords and the townsmen'])}.`, opts: [{ k: 'talk', label: 'Go out and speak to them (Speech check: mood rises or falls)', skill: 'speech', diff: 2.5, okMood: 8, badMood: -6 }, { k: 'crush', label: 'Put it down hard (Command check: mood falls either way; a sword may be hurt)', skill: 'command', diff: 2, okMood: -4, badMood: -10, wound: 1 }, { k: 'pay', label: `Buy peace with bread (${money(W.places[pn].size)}; mood rises)`, coin: -W.places[pn].size, mood: 5 }],
        pickBy: { generous: 'pay', builder: 'talk', thrifty: 'talk', stern: 'crush' } }),
      dispute: (pn, h) => { const a = pick(['two farming families', 'the tanners and the brewers', 'a widow and her husband’s brother', 'the fishers and the mill']); return { title: `A dispute in ${pn}`, text: `${cap1(a)} bring their quarrel over ${pick(['a boundary stone', 'water rights', 'an inheritance', 'a broken betrothal'])} to be judged.`, opts: [{ k: 'judge', label: 'Hear both and judge fairly (Stewardship check: mood rises or falls)', skill: 'stewardship', diff: 2.5, okMood: 6, badMood: -4 }, { k: 'favour', label: 'Favour the stronger family (they pay you; mood falls a little)', mood: -2, coin: Math.round(W.places[pn].size * .2) }, { k: 'leave', label: 'Let them settle it themselves (mood falls a little)', mood: -3 }], pickBy: { generous: 'judge', builder: 'judge', thrifty: 'leave', stern: 'judge' } }; },
      lean: (pn, h) => { const cost = Math.round(W.places[pn].size * 1.5); return { title: `A lean season in ${pn}`, text: `The stores in ${pn} are low and prices are climbing.`, opts: [{ k: 'buy', label: `Buy grain in (${money(cost)}; mood rises)`, coin: -cost, mood: 6 }, { k: 'ration', label: 'Ration what there is (Stewardship check: mood may fall hard)', skill: 'stewardship', diff: 2, okMood: -1, badMood: -8 }], pickBy: { generous: 'buy', builder: 'ration', thrifty: 'ration', stern: 'ration' } }; },
      raided: (pn, h, foe) => ({ title: `Raiders at ${pn}`, text: `Men of ${foe} have come to burn ${pn}'s outlying farms while your company is away.`, opts: [{ k: 'defend', label: 'Call out the townsmen and hold the walls (Command check: if it fails, mood and coin are lost)', skill: 'command', diff: 3 - (W.places[pn].walls || 0) * .6, okMood: 4, badMood: -10, badCoin: -Math.round(pf$().coin * .08) }, { k: 'pay', label: `Pay them to go (${money(Math.round(W.places[pn].size * 2))}; mood falls a little)`, coin: -Math.round(W.places[pn].size * 2), mood: -4 }], pickBy: { generous: 'pay', builder: 'defend', thrifty: 'defend', stern: 'defend' }, foe }),
    };
    function runMatter(pn, m, o, who) { const h = holdOf(pn); const f = pf$(); let ok = true, txt = '';
      if (o.coin && f.coin + o.coin < 0) { const alt = m.opts.find(x => !x.coin || x.coin > 0); txt = 'There was no coin for it. '; if (alt) o = alt; else { h.mood = clamp(h.mood - 3, 0, 100); holdLog(pn, `${m.title}: there was no coin for it, and nothing was done. The town's mood is now ${Math.round(h.mood)} out of 100.`, 'bad'); return; } }
      if (o.skill) { const sk = skillsOf(who)[o.skill]; ok = r() < odds(sk, o.diff); useSkill(who, o.skill, ok); h.mood = clamp(h.mood + (ok ? o.okMood || 0 : o.badMood || 0), 0, 100); if (!ok && o.badCoin) f.coin = Math.max(0, f.coin + o.badCoin); if (!ok && o.wound) { const pool = G.men.filter(x => x.wound < 2); if (pool.length && G.at === pn) pick(pool).wound++; } }
      if (o.mood) h.mood = clamp(h.mood + o.mood, 0, 100); if (o.coin) f.coin = Math.max(0, f.coin + o.coin);
      const by = who ? (who.vals ? fullN(who) : who.name) : 'No one';
      holdLog(pn, `${m.title}: ${txt}${by} chose to ${lc(o.label.replace(/ \(.*\)$/, ''))}${o.skill ? (ok ? ', and it went well' : ', and it went badly') : ''}. The town's mood is now ${Math.round(h.mood)} out of 100.`, ok ? 'ours' : 'bad'); }
    function holdMatters() { const f = pf$();
      for (const pn of f.places) { const h = holdOf(pn); const away = G.at !== pn; const who = away ? stewardP(h) : capP();
        // drift, strategy and steward each season
        h.mood = clamp(h.mood + (55 - h.mood) * .12 + ({ generous: 4, stern: -2, thrifty: 0, builder: 1 }[h.strat] || 0) + (away && !who ? -4 : 0), 0, 100);
        if (h.strat === 'generous') { const alms = Math.round(A.taxYear(f) / 4 * .1); f.coin = Math.max(0, f.coin - alms); }
        if (h.strat === 'builder' && away && who && G.T - h.built > 360 && !(G.camp && G.camp.name === pn)) { const k = ['granary', 'market', 'walls', 'hall', 'barracks'].find(k => { const b = G.builds[pn] || {}; return (b[k] || 0) < HOLD[k].max && f.coin > holdCost(k, pn, b[k] || 0) * 2.5; });
          if (k) { const b = G.builds[pn] = G.builds[pn] || {}; if (k === 'walls') b.walls = Math.min(3, W.places[pn].walls || 0); const cost = holdCost(k, pn, b[k] || 0); f.coin -= cost; b[k] = (b[k] || 0) + 1; if (k === 'walls') W.places[pn].walls = b[k]; h.built = G.T; holdLog(pn, `${stewardName(h)} built ${k === 'walls' ? 'stronger walls' : 'a ' + HOLD[k].name.toLowerCase()} (${money(cost)}).`, 'good'); } }
        // what comes up
        const foe = Object.entries(W.links).filter(([k, l]) => l.griev >= 5 && k.endsWith('|' + FN)).map(([k]) => k.split('|')[0]).find(n => W.factions[n] && !W.factions[n].gone && !W.factions[n].player);
        const pool = [['petition', 3], ['dispute', 2], ...(h.mood < 40 ? [['unrest', 4]] : []), ...(f.grain < f.size * 3 ? [['lean', 3]] : []), ...(away && foe ? [['raided', 2]] : [])];
        if (r() > .55) continue; let x = r() * pool.reduce((s2, p) => s2 + p[1], 0); let kind = pool[0][0]; for (const [k, w] of pool) { x -= w; if (x <= 0) { kind = k; break; } }
        const m = MATTERS[kind](pn, h, foe);
        if (!away) { letter({ kind: 'hold', who: null, title: m.title, text: m.text, choices: m.opts.map(o => ({ label: o.label, hold: { pn, kind, o } })) }); continue; }
        if (!who) { h.mood = clamp(h.mood - 5, 0, 100); holdLog(pn, `${m.title}, and there was no one there to deal with it. The town's mood is now ${Math.round(h.mood)} out of 100.`, 'bad'); continue; }
        const o = m.opts.find(o => o.k === m.pickBy[h.strat]) || m.opts[0]; runMatter(pn, m, o, who); }
      if (f.places.length) f.taxBonus = f.places.reduce((s2, pn) => s2 + holdMoodTax(holdOf(pn)), 0) / f.places.length; else f.taxBonus = 1; // the sim's taxes follow the towns' mood
      for (const pn of Object.keys(G.holds || {})) if (!f.places.includes(pn)) { const h = G.holds[pn]; const m = (G.stewMen || []).find(x => x.id === h.steward); if (m && !Object.entries(G.holds).some(([q, x]) => q !== pn && f.places.includes(q) && x.steward === m.id)) { G.stewMen = G.stewMen.filter(x => x !== m); G.men.push(m); feed(`${m.name} comes back to the company: ${pn} is no longer yours to govern.`, 'company'); } delete G.holds[pn]; } }
    function holdView() { const f = pf$(); return f.places.map(pn => { const h = holdOf(pn); const pl = W.places[pn]; const b = G.builds[pn] || {};
      return { name: pn, size: pl.size, people: pl.people, walls: pl.walls || 0, mood: Math.round(h.mood), moodWord: h.mood >= 70 ? 'content' : h.mood >= 50 ? 'settled' : h.mood >= 35 ? 'restless' : 'angry',
        taxSeason: Math.round(A.taxYear(f) / 4 * .9), upkeepSeason: Math.round(townUpDay() * 91), duesSeason: f.liege ? Math.round(A.taxYear(f) / 4 * .28) : 0, grain: Math.round(f.grain || 0), grainNeed: Math.round(f.size * 3),
        steward: stewardName(h), stewardId: h.steward, stewardSkills: stewardP(h) ? skillsOf(stewardP(h)) : null, strat: h.strat, strats: HSTRATS, cands: stewardCands(pn), builds: b, log: h.log.slice(0, 8), here: G.at === pn }; }); }

    // ---- bands sent out under their own captain: hands-off, their captain's call
    const canSplit = () => pf$().places.length > 0 && G.men.length > 12 && G.men.some(m => m.lvl >= 3);
    const bandPow = b => b.men.filter(m => m.wound < 2).reduce((s, m) => s + manPow(m), 0) * (.75 + b.morale / 250) * (1 + .15 * G.gear.weapons) * (1 + .04 * b.capt.lvl);
    function bandPos(b) { if (!b.leg) return b.pos; const k = clamp((G.T - b.leg.t0) / Math.max(1, b.leg.t1 - b.leg.t0), 0, 1); return { x: b.leg.from.x + (b.leg.to.x - b.leg.from.x) * k, y: b.leg.from.y + (b.leg.to.y - b.leg.from.y) * k }; }
    function bandReport(b, text, kind, quiet) { b.log.unshift({ when: when(), text }); if (quiet) { if (b.log.length > 30) b.log.length = 30; return; } if (b.log.length > 30) b.log.length = 30; feed(`From ${b.capt.name}'s band: ${text}`, kind || 'company'); }
    function formBand(capId, ids) { if (!canSplit()) return; const capt = G.men.find(m => m.id === capId && m.lvl >= 3); if (!capt) return;
      const men = G.men.filter(m => ids.includes(m.id) && m !== capt); if (men.length < 3 || G.men.length - men.length - 1 < 4) return;
      G.men = G.men.filter(m => m !== capt && !men.includes(m));
      const caution = { steady: .7, brute: 1.05, scout: .8, medic: .75, archer: .85 }[capt.trait] || .85;
      const b = { id: 'b' + G.nid++, name: `${capt.name}'s band`, capt, men, pos: { ...G.pos }, town: G.at, morale: 60, caution, strat: caution < .8 ? 'careful' : caution > 1 ? 'risky' : 'balanced', task: null, leg: null, until: G.T, log: [], earned: 0, formed: when() };
      G.bands.push(b); bandReport(b, `${capt.name} takes ${men.length} swords out under the company's banner and will choose their own work.`, 'good'); }
    function recall(id) { const b = G.bands.find(x => x.id === id); if (!b || b.task === 'home') return; const from = bandPos(b); const days = daysFor(du(from, G.pos) / CELL * MILES_PER_CELL * 1.3);
      b.task = 'home'; b.job = null; b.leg = { from, to: { ...G.pos }, t0: G.T, t1: G.T + days }; b.until = G.T + days; bandReport(b, `Called back. Marching to rejoin the company (${days} days).`); }
    function bandsStep() { // run each band's captain up to today
      for (const b of [...G.bands]) { let guard = 0;
        while (b.until <= G.T && guard++ < 8) {
          if (b.task) settleBand(b); if (!G.bands.includes(b)) break;
          if (b.task === null) chooseBand(b);
        }
        const d = Math.max(0, G.T - (b.healT ?? G.T)); b.healT = G.T; for (const m of b.men) { if (m.wound && r() < 1 - Math.pow(1 - 1 / 12, d)) m.wound--; } }
    }
    function chooseBand(b) {
      const here = b.leg ? b.leg.to : b.pos; b.pos = here; b.leg = null; const t = nearestTown(here); b.town = t.name;
      if (b.men.length < 3) { bandReport(b, 'Too few left to go on; the band comes home.', 'bad'); recall(b.id); return; }
      if (b.men.filter(m => m.wound < 2).length < 3) { if (b.lastTask !== 'rest') bandReport(b, `Too many hurt; resting at ${t.name}.`); b.task = 'rest'; b.lastTask = 'rest'; b.until = G.T + 14; return; }
      b.lastTask = null;
      const bp = bandPow(b); const list = (G.boards[t.name] = G.boards[t.name] || genBoard(t.name)).filter(c => !c.own && !c.self && !c.nem && !c.caravan && c.kind !== 'war' && c.kind !== 'garrison' && c.E <= bp * b.caution * 1.1);
      const pick = list.sort((x, y) => y.pay / (y.days + 4) - x.pay / (x.days + 4))[0];
      if (pick) { G.boards[t.name] = G.boards[t.name].filter(c => c !== pick); const days = pick.kind === 'escort' ? daysFor(du(here, pick) / CELL * MILES_PER_CELL * 1.3, true) : Math.max(1, estDays(here, pick));
        b.task = 'job'; b.job = pick; b.leg = { from: here, to: { x: pick.x, y: pick.y }, t0: G.T, t1: G.T + days }; b.until = G.T + days + (pick.kind === 'escort' ? 0 : 1); bandReport(b, `Took work from ${pick.guild || pick.employer || 'a town'}: ${pick.title} (${money(pick.pay)}).`); return; }
      let towns = live().filter(p => p.name !== t.name && estDays(here, p) <= 6); if (!towns.length) towns = live().filter(p => p.name !== t.name && estDays(here, p) <= 14);
      if (!towns.length) { if (b.lastTask !== 'idle') bandReport(b, `No work at ${t.name} and nowhere near to look; the band waits there.`); b.task = 'rest'; b.lastTask = 'idle'; b.until = G.T + 20; return; }
      const to = towns[Math.floor(r() * towns.length)]; const days = Math.max(1, estDays(here, to));
      b.task = 'roam'; b.leg = { from: here, to: { x: to.x, y: to.y }, t0: G.T, t1: G.T + days }; b.until = G.T + days; bandReport(b, `Nothing worth taking at ${t.name}; marching to ${to.name} to look for work.`, null, RV >= 3);
    }
    function settleBand(b) {
      const task = b.task, c = b.job; b.task = null; b.job = null; if (b.leg) { b.pos = b.leg.to; b.leg = null; }
      if (task === 'home') { if (G.state === 'camp' || true) { for (const m of [b.capt, ...b.men]) G.men.push(m); G.bands = G.bands.filter(x => x !== b); feed(`${b.capt.name}'s band rejoined the company${b.earned ? `, having earned ${money(b.earned)} for the house` : ''}.`, 'good'); } return; }
      if (task !== 'job' || !c) return;
      if (!stillThere(c)) { bandReport(b, `${c.title}: someone else had finished it before ${b.capt.name}'s band got there. No pay.`); return; }
      const emp = W.factions[c.employer]; const be = ENC_BUILD[c.kind] && !(c.kind === 'enforce' && c.town) ? bandEnc(b, c) : null; const ambushed = be ? false : c.kind === 'escort' || c.kind === 'smuggle' ? r() < .2 : c.kind === 'debt' ? r() < .6 : true; const E = c.E; const bp = bandPow(b);
      let win = true; if (be) { win = be.win && b.men.length > 0; bandReport(b, `${c.title} (${STRATS[b.strat || 'balanced'].split(':')[0].toLowerCase()}): ${be.notes.join('; ')}.`, win ? 'company' : 'bad'); if (!b.men.length) { bandReport(b, 'None of the band is left standing.', 'bad'); } }
      if (ambushed) { const q = bp / Math.max(1, E); win = r() < clamp(.5 + (q - 1) * .55, .05, .96);
        let pts = Math.round(E / Math.max(1, bp) * (win ? 1.5 : 3.5) * (1 - .15 * G.gear.armour) + r() * 1.5); const dead = [];
        while (pts-- > 0) { const pool = b.men.filter(m => m.wound < 2); if (!pool.length) break; const m = pool[Math.floor(r() * pool.length)]; if (RV >= 2 && h01(m.id + G.T, 'barm' + pts) > harmOf(m)) continue; if (m.wound && r() < .45 - .1 * G.gear.surgeon) { b.men = b.men.filter(x => x !== m); dead.push(m.name); } else m.wound++; }
        if (!win && r() < .08) { bandReport(b, `${b.capt.name} fell at ${c.place}. What is left of the band makes its way home.`, 'bad'); for (const m of b.men) G.men.push(m); G.bands = G.bands.filter(x => x !== b); return; }
        for (const m of b.men.filter(m => m.wound < 2)) { m.battles++; m.xp += win ? 1 : 0; if (m.xp >= m.lvl * 3 && m.lvl < 5) { m.xp = 0; m.lvl++; } }
        if (dead.length) bandReport(b, `Lost at ${c.place}: ${dead.join(', ')}.`, 'bad'); }
      if (win && c.kind === 'debt') { const d = W.factions[c.debtor]; const l = (W.loans || []).find(x => x.id === c.loan); const paid = d && l && l.open ? Math.round(Math.min(l.amount, Math.max(0, d.coin))) : 0; if (l) { l.amount -= paid; if (l.amount <= 0) l.open = false; } if (d) { d.coin -= paid; A.L(d.name, FN).griev += 1.5; }
        const cut = Math.round(paid * .15); pf$().coin += cut; b.earned += cut; bandReport(b, `${c.title}: ${cap1(c.debtor)} paid ${money(paid)}. The house's cut, ${money(cut)}, sent home.`, 'good'); return; }
      if (win && c.kind === 'smuggle' && r() < c.caught) { A.L(c.holder, FN).griev += 2; warmFaction(c.holder, -2); bandReport(b, `Toll-keepers of ${c.holder} caught the band's crates at ${c.place}. No pay, and ${c.holder} know whose men they were.`, 'bad'); return; }
      if (win) { let pay = c.kind === 'escort' ? Math.round(150 + (c.days || 3) * Math.min(Math.max(3, b.men.length + 1), 12) * 16 + E * 15) : c.pay; if (c.guild) { const gd = guilds().find(x => x.name === c.guild); if (gd) { gwarm(gd, 1); pay = Math.min(pay, Math.max(0, gpurse(gd))); gd.coin -= pay; } } if (emp) { pay = Math.min(pay, Math.max(0, emp.coin)); emp.coin -= pay; A.L(emp.name, FN).trust += .4; warmHouse(P(c.giver) || P(emp.leader), 1); }
        pf$().coin += pay; b.earned += pay; b.morale = clamp(b.morale + 6, 0, 100); fame(Math.max(0, Math.sqrt(E) * .4));
        const keep = G.battle; G.battle = { loot: 1, griev: 0, log: [] }; try { if (['beast', 'menace', 'bounty', 'raid', 'relic', 'feud', 'rescue', 'enforce', 'rivalco', 'warehouse'].includes(c.kind)) consequences(c, 'win'); } finally { G.battle = keep; }
        if (c.kind === 'take') { const pl = W.places[c.place], from = W.factions[c.target]; if (pl && from && emp && pl.holder === from.name) { A.giveLand(from, emp, c.place, 'taken'); tcGet(c.place).guard = 35; A.L(c.target, FN).griev += 5; deed(`${b.capt ? b.capt.name : 'A captain'} of ${cname} took ${c.place} from ${c.target} and handed it to ${emp.name}.`, 5); bandReport(b, `${c.place} belongs to ${emp.name} now; the captain handed it over as agreed.`, 'good'); } }
        bandReport(b, `${c.title}: done. ${money(pay)} sent home.`, 'good'); }
      else { b.morale = clamp(b.morale - 12, 0, 100); if (emp) A.L(emp.name, FN).trust -= .3; bandReport(b, `${c.title}: beaten off. No pay.`, 'bad'); }

    }

    // ---- player inputs
    function act(type, arg) { if (RV >= 12 && opts.world && !G.uqs) G.uqs = makeCast(); if (RV >= 18 && !LEGACY && G.state === 'camp') { rankTick(); ambTick(); storyTick(); partiesTick(); } if (RV >= 14 && opts.world) { if (!G.roadT) G.roadT = live().map(p => p.name).sort(); if (!ROADLINES) buildRoads(G.roadT); } G.halted = false; G.tl = []; tlPush(); const T0act = G.T; const c0act = RV >= 9 && !LEGACY ? pf$().coin : null; if (c0act != null) G._booked = 0; act0(type, arg); if (c0act != null && !G.over) { const rest = pf$().coin - c0act - (G._booked || 0); if (Math.abs(rest) >= 1) book(rest, ACT_BOOK[type] || 'Other', null); G._booked = 0; } if (RV >= 9 && !LEGACY && G.state === 'camp' && !G.over && !G.events.length) { const d = (G.dues || []).find(x => x.pend && G.T >= (x.askT || 0)); if (d) { G.events.push(dueEvent(d)); d.pend = null; } else collectorsTick(); } if (G.state === 'camp' && !G.over) pushOut(type); if (!LEGACY && G.state === 'camp' && !G.over && (G.T > T0act || type === 'done')) talkTick(); if (G.debrief && G.state === 'camp' && !G.over) { const d = G.debrief; G.debrief = null; openDebrief(d); } tlPush({ end: true }); { const c0 = capP(); if (!G.over && (!c0 || c0.died)) checkCaptain(); } if (!G.over && G.state === 'camp' && !G.men.length && !G.bands.length && !(G.away || []).length && !pf$().places.length && pf$().coin < 100) { G.over = true; G.state = 'over'; feed('No swords left and no coin to hire more. The company is finished.', 'bad'); } if (!G.over && G.at && G.state === 'camp' && !G.events.length) { board(); pool(); } }
    function act0(type, arg) {
      if (G.over) return;
      G.actions.push([type, arg]);
      if (G.events.length) { if (type !== 'event') return; const ev = G.events.shift(); const ch = ev.choices[arg] || ev.choices[0]; resolveEvent(ev, ch); return; }
      switch (type) {
        case 'chat': chatStart(); return;
        case 'renounce': if (OW2() && G.state === 'camp') renounce(); return;
        case 'lord': if (R25()) lordScene(arg); return;
        case 'hitParty': if (R25()) hitParty(arg); return;
        case 'coalGift': if (OW() && Array.isArray(arg)) coalGift(arg[0], arg[1]); return;
        case 'ambition': { if (RV < 18 || LEGACY || G.amb || !ambOffer().includes(arg)) return; const A0 = AMB[arg]; G.amb = { k: arg, base: A0.from ? ((G.tally || {})[A0.from] || 0) : 0, since: G.T }; feed(`You set the company a goal: ${A0.t.toLowerCase()}.`, 'company'); break; }
        case 'take': { if (G.state !== 'camp' || G.job) return; const sj = RV >= 20 && !LEGACY ? (G.storyJobs || []).find(x => x.id === arg) : null; if (sj) { if (!stillThere(sj)) { gone(sj); return; } if (sj.kind === 'garrison' && G.letters.length && crosses(30)) { lettersDue(); return; } G.storyJobs = G.storyJobs.filter(x => x !== sj); return sj.kind === 'garrison' ? garrison(sj) : openBrief(sj); } const c = board().find(x => x.id === arg); if (!c) return; if (!stillThere(c)) { G.boards[G.at] = G.boards[G.at].filter(x => x !== c); feed('Too late: someone has already seen to that.', 'company'); return; }
          G.boards[G.at] = G.boards[G.at].filter(x => x !== c);
          if (c.kind === 'garrison') { if (G.letters.length && crosses(30)) { G.boards[G.at].push(c); lettersDue(); return; } return garrison(c); }
          return openBrief(c); }
        case 'drop': if (G.job && G.state === 'camp') { storyJobEnd(G.job, 'dropped'); refundAdv(G.job, 'You gave the contract up.'); const emp = W.factions[G.job.employer]; if (emp && !G.job.own && !G.job.self) A.L(emp.name, FN).trust -= .4; feed(`You gave up the contract: ${G.job.title}.`, 'bad'); G.job = null; G.dest = null; } return;
        case 'march': { if (G.state !== 'camp' || !Array.isArray(arg)) return; const [x, y, name] = arg; if (!isFinite(x) || !isFinite(y)) return; march(+x, +y, { name }); return; }
        case 'strike': { if (G.state !== 'camp' || !G.job || ['escort', 'smuggle', 'garrison'].includes(G.job.kind)) return; if (du(G.pos, G.job) > 2.5) return; engage(G.job); return; }
        case 'choose': if (G.state === 'prebattle' || G.state === 'turning') choose(arg); return;
        case 'border': liveOrder(arg); return;
        case 'bspecial': liveSpecial(arg); return;
        case 'bend': liveEnd(); return;
        case 'bcall': callsAnswer(arg); return;
        case 'bpull': callsPull(arg); return;
        case 'bdone': callsEnd(); return;
        case 'grp': if (G.state === 'camp' || G.state === 'prebattle') setGrp(arg); return;
        case 'done': if (G.state === 'result') { const B = G.battle; if (!LEGACY) { if (B.c.campDef && G.camp) { G.campDefNow = false; if (B.result === 'win' || B.result === 'yield') { G.camp.mood = clamp(G.camp.mood + 8, 0, 100); feed(`${G.camp.name} is safe. The settlers bring out what food they have for the company.`, 'good'); } else campRaid(B.E * 2, B.c.foeName || 'the raiders', true); }
        if (B.result === 'win' || B.result === 'yield') G.lastWin = { T: G.T, title: B.c.place || 'the last job' }; mournDefaults(); const hn = kitCount('horn'); if (hn && B.result !== 'loss') { G.morale = clamp(G.morale + Math.min(4, 2 * hn), 0, 100); } } G.battle = null; G.state = 'camp';
          const encHandled = B && encAfterFight(B);
          if (G.encDays && G.state !== 'encounter') { const d = G.encDays; G.encDays = 0; advance(d); if (G.over) return; }
          if (encHandled) return;
          if (B && B.c.kind === 'garrison') { if (B.result === 'withdrew') storyJobEnd(B.c, 'dropped'); if (B.result !== 'withdrew' && B.result !== 'loss') { storyJobEnd(B.c, 'win'); if (B.c.restDays) advance(B.c.restDays); if (G.over) return; if (B.result === 'partial') B.c.pay = Math.round(B.c.pay * .5); const pay = payOutQuiet(B.c); feed(`${B.c.title}: the month is out. Paid ${money(pay)}.`, 'good'); } G.job = null; }
          else advance(1); }
          return;
        case 'enc': if (G.state === 'encounter') encChoose(arg); return;
        case 'scene': if (G.state === 'scene') sceneAct(arg); return;
        case 'visit': { if (G.state !== 'camp' || G.job) return; const s = spAt(G.pos); if (s) return visitSP(s); const g = grpAt(G.pos); if (g) return visitGrp(g); return; }
        case 'envoy': { if (G.state !== 'camp' || G.at || !G.shut) return; const h = W.places[G.shut] && W.places[G.shut].holder; if (!h || !W.factions[h]) return; if (localShut(G.shut) && (A.peek(h, FN).griev || 0) < 3) return amends(G.shut); const gr = A.peek(h, FN).griev || 0; const cost = Math.round(60 + gr * 60); if (pf$().coin < cost) return; pf$().coin -= cost; W.factions[h].coin += cost; A.L(h, FN).griev = Math.max(0, gr - 1.5); feed(`You sent an envoy with ${money(cost)} to ${h}. ${shutTo(G.shut) ? 'They take the gift, but the gates stay shut for now.' : 'They accept it, and the gates of ' + G.shut + ' open to you again.'}`, shutTo(G.shut) ? 'company' : 'good'); if (!shutTo(G.shut)) { G.at = G.shut; G.shut = null; } return; }
        case 'sellmaps': { if (!G.at || G.state !== 'camp') return; const v = mapsWorth(); if (v < 20) return; pf$().coin += v; G.soldN = G.seenN; feed(`Map-makers in ${G.at} bought your maps of the country for ${money(v)}.`, 'good'); return; }
        case 'delvehere': { if (G.state !== 'camp' || G.job) return; const st = siteAt(G.pos); if (!st) return; return openBrief(siteJob(st, G.pos)); }
        case 'encleave': if (G.state === 'encounter' && G.enc) { const e = G.enc; G.encTries = G.encTries || {}; G.encTries[e.c.id] = (G.encTries[e.c.id] || 0) + 1; e.xp = []; encChronicle(e, false); G.enc = null; G.state = 'camp'; fame(-1); const emp = e.c.employer && W.factions[e.c.employer]; if (emp && !e.c.own && !e.c.self) A.L(emp.name, FN).trust -= .2; feed(`${e.title}: you turned back. Word gets about.`, 'company'); if (G.encDays) { const d = G.encDays; G.encDays = 0; advance(d); } } return;
        case 'steward': if (Array.isArray(arg)) setSteward(arg[0], arg[1]); return;
        case 'holdstrat': if (Array.isArray(arg) && HSTRATS[arg[1]] && pf$().places.includes(arg[0])) { holdOf(arg[0]).strat = arg[1]; feed(`${arg[0]} will be run the ${arg[1]} way.`, 'company'); } return;
        case 'bandstrat': if (Array.isArray(arg) && STRATS[arg[1]]) { const b = G.bands.find(x => x.id === arg[0]); if (b) { b.strat = arg[1]; bandReport(b, `Orders: ${STRATS[arg[1]].split(':')[0].toLowerCase()}.`); } } return;
        case 'swear': if (G.state === 'camp') swear(arg); return;
        case 'raise': if (G.state === 'camp') raise(arg); return;
        case 'borrow': borrow(arg); return;
        case 'repay': if (Array.isArray(arg)) repay(arg[0], arg[1]); return;
        case 'letter': if (G.state !== 'camp' || G.battle) return; if (Array.isArray(arg)) { answer(arg[0], +arg[1]); if (!G.letters.length) G.halted = false; } return;
        case 'band': if (G.state === 'camp' && Array.isArray(arg)) formBand(arg[0], arg[1] || []); return;
        case 'recall': recall(arg); return;
        case 'rest': if (G.state === 'camp') { const dd0 = arg === 'heal' ? Math.min(40, Math.max(7, ...G.men.map(m => m.wound * 9))) : 7; if (G.letters.length && crosses(dd0)) { lettersDue(); return; } const d = arg === 'heal' ? Math.min(40, Math.max(7, ...G.men.map(m => m.wound * 9))) : 7; feed(`The company rested ${d} days and mended.`); advance(d, { rest: true }); } return;
        case 'labour': if (G.state === 'camp' && G.at && G.men.length) { if (G.letters.length && crosses(14)) { lettersDue(); return; } const earn = Math.round((G.men.reduce((s2, m) => s2 + wageDay(m), 0) + campUpDay()) * 14); pf$().coin += earn; feed(`The company hired out as watchmen and porters in ${G.at} for a fortnight: ${money(earn)}. Honest work: it pays the men's wages, and nothing more.`); advance(14, { rest: true }); } return;
        case 'scoutparty': return scoutParty();
        case 'uqmeet': return uqMeet(arg);
        case 'explore': if (G.state === 'camp') { if (G.letters.length && crosses(5)) { lettersDue(); return; } explore(); } return;
        case 'hire': { if (G.state !== 'camp' || !G.at) return; const m = pool().find(x => x.id === arg); if (!m) return; const fee = signOn(m); if (pf$().coin < fee) return; pf$().coin -= fee;
          if (G.pools[G.at]) G.pools[G.at] = G.pools[G.at].filter(x => x !== m); G.vets = G.vets.filter(x => x !== m); delete m.metT; delete m.vet; m.joined = W.year; G.men.push(m);
          feed(`${m.name} (${PEOPLE_NAME[m.people]}, level ${m.lvl}) signed on for ${money(fee)}${LEGACY ? ' with kit' : ''}.${LEGACY ? '' : ' ' + introLine(m)}`); syncSim(); return; }
        case 'equip': equip(arg); return;
        case 'found': if (G.state === 'camp') foundCamp(); return;
        case 'askleave': if (G.state === 'camp') askLeave(); return;
        case 'cbuild': if (G.state === 'camp') campBuild(arg); return;
        case 'feast': feast(arg); return;
        case 'spar': spar(arg); return;
        case 'pray': pray(); return;
        case 'forge': forge(arg); return;
        case 'ctrade': ctrade(arg); return;
        case 'cleave': cleave(arg); return;
        case 'crecall': crecall(arg); return;
        case 'train': train(arg); return;
        case 'mourn': mourn(arg); return;
        case 'pris': prisAct(arg); return;
        case 'tourney': if (G.state === 'camp') tourStart(arg); return;
        case 'dismiss': { const m = G.men.find(x => x.id === arg); if (m && G.state === 'camp') { G.men = G.men.filter(x => x !== m); feed(`${m.name} was paid off and let go.`); syncSim(); } return; }
        case 'gear': if (G.state === 'camp' && G.at && (LEGACY || (arg !== 'armour' && arg !== 'weapons'))) buyGear(arg); return;
        case 'ungear': if (G.state === 'camp') dropGear(arg); return;
        case 'service': if (G.state === 'camp') service(arg); return;
        case 'drill': if (G.state === 'camp') { if (G.letters.length && crosses(30)) { lettersDue(); return; } drill(); } return;
        case 'gift': if (G.state === 'camp' && Array.isArray(arg)) gift(arg[0], arg[1]); return;
        case 'build': if (G.state === 'camp') build(arg); return;
        case 'trove': if (G.state === 'camp' && Array.isArray(arg)) troveDo(arg[0], arg[1]); return;
      }
    }

    // ---- what the screen shows
    function view() {
      const f = pf$(), c = capP(); const town = G.at && W.places[G.at]; const hf = town && W.factions[town.holder];
      const kids = c ? c.children.map(P).filter(k => k && !k.died) : [];
      const B = G.battle;
      return {
        when: when(), year: W.year, season: SEASON[W.season].toLowerCase(), day: Math.min(G.day, SEASON_DAYS - 1) + 1, T: G.T, coin: f.coin, men: G.men.length, fit: fighters().length, morale: Math.round(G.morale), renown: G.renown, power: power(),
        money9: RV >= 9 && !LEGACY ? { errands: RV >= 10 ? (G.errands || []).map(e => { const p = W.places[e.to]; return { ...e, x: p ? p.x : null, y: p ? p.y : null, left: e.until - G.T }; }) : [], ledger: (G.ledger || []).slice(-150).map(e => ({ ...e })), dues: (G.dues || []).map(d => ({ ...d })), guildOwes: guilds().filter(g => g.owes > 0).map(g => ({ who: g.name, amt: Math.round(g.owes) })), loans: (G.loans || []).map(L => ({ ...L })), payers: Object.entries(G.payers || {}).map(([who, e]) => ({ who, ...e })), lender: lenderAt(G.at) && G.state === 'camp' ? { at: G.at, cap: Math.max(0, loanCap() - (G.loans || []).reduce((s, L) => s + L.amt, 0)), bad: !!G.badDebtor } : null, forage: Math.round(forageDay({ wild: 1 })), season: G.season, day: G.day } : null,
        wagesDay: Math.round(wagesDay()), upkeepDay: Math.round(upkeepDay()), state: G.state, over: G.over, owed: G.owed, speed: speed(G.job && G.job.kind === 'escort'),
        company: cname, cap: c && { id: c.id, fac: '__company', name: fullN(c), age: A.age(c), people: PEOPLE_NAME[c.people], sex: c.sex, lvl: capLvl(), spouse: c.spouse && P(c.spouse) ? { name: fullN(P(c.spouse)), age: A.age(P(c.spouse)), died: !!P(c.spouse).died } : null },
        kids: kids.map(k => ({ name: fullN(k), age: A.age(k), sex: k.sex, adult: A.age(k) >= A.PEOPLES[k.people].adult })), generation: G.generation || 1,
        land: f.places.map(pn => ({ name: pn, size: W.places[pn].size })), liege: f.liege || null,
        pos: G.pos, terrain: terrainName(G.pos), terrainIn: inTerrain(G.pos), dest: G.dest, lastTrip: G.lastTrip,
        at: town ? { name: G.at, keeps: FUW() ? (W.keeps || []).filter(k => k.near === G.at && k.state === 'standing').map(k => k.name) : [], villages: FUW() ? (W.villages || []).filter(v => v.town === G.at && !v.gone && !v.burned).length : 0, cond: TC_ON() ? tcWord(tcPeek(G.at)) + (OW2() && (G.vheld || {})[G.at] && P(G.vheld[G.at]) ? `; ${fullN(P(G.vheld[G.at]))}'s band holds the town in fear` : '') : null, holder: town.holder || 'no one', size: town.size, people: town.people, walls: town.walls || 0, leader: hf && P(hf.leader) ? fullN(P(hf.leader)) : null, landmarks: (W.landmarks || []).filter(l => l.place === G.at && l.state !== 'ruined').map(l => l.name), ours: f.places.includes(G.at), ...(R26() ? { mood: (moodOf(G.at) || {}).line || null, standing: lrepWord(lrepOf(G.at)), chat: chatOk(G.at) } : {}) } : null, folk26: folkView(),
        board: G.at && G.state === 'camp' ? (G.boards[G.at] || []).map(c => ({ ...c, facs: jobFacs(c), risk: (c.known || charm('sight') || !c.Est ? (c.E ? risk(c.E * arcM(c), c.ally) : 'easy') : risk(c.Est * arcM(c), c.ally)), told: c.Est ? Math.round(c.Est) : null, counted: c.known ? Math.round(c.E) : null, giverFeel: c.giver ? feeling(opinion(P(c.giver))) : null })) : [], job: G.job && { ...G.job, daysLeft: G.job.until - G.T, here: du(G.pos, G.job) <= 2.5 },
        pool: G.at && G.state === 'camp' ? (G.pools[G.at] || []).concat(G.vets.filter(v => G.T - v.metT <= 120)).map(m => ({ ...m, wage: wageDay(m), fee: signOn(m) })) : [], roster: G.men.map(m => ({ ...m, friends: RV >= 3 ? friendsOf(m).slice(0, 3).map(x => x.name) : null, rivals: RV >= 3 ? rivalsOf(m).map(x => x.name) : null, grp: RV >= 2 ? grpOf(m) : null, bio: LEGACY ? null : bioOf(m), loyal: LEGACY ? null : bondTxt(m.bond || 0), wage: wageDay(m) })), traits: TRAITS, peoples: PEOPLE_NAME,
        pris: prisView(), tour: RV >= 3 ? tourInfo() : null, battle: B && { live: G.state === 'live' ? liveView(B) : null, calls: G.state === 'calls' && B.K ? callsView(B) : null, callsDone: B.callsDone || null, beast: !!B.beast, beastFled: !!B.beastFled, beastEpic: !!(B.beast && B.c && B.c.beast != null && (W.beasts.find(x => x.id === B.c.beast) || {}).tier && (W.beasts.find(x => x.id === B.c.beast) || {}).tier !== 'lesser'), callsNext: G.state === 'prebattle' && callsFits(B) ? callsCfg(B) : null, grps: G.state === 'prebattle' && RV >= 2 ? G.men.filter(m => m.wound < 2).map(m => ({ id: m.id, name: m.name, lvl: m.lvl, g: grpOf(m), archer: archerMan(m) })) : null, field: fieldView(B), ourN: fighters().length + (B.result ? 0 : 0), theirN: clamp(Math.round(B.E / Math.max(.5, power() / Math.max(1, fighters().length))), 1, 40), ef: +(Math.max(0, B.EH / B.EH0)).toFixed(2), bid0: B.n, twist: B.twist || null, rlog: B.rlog || [], order: B.order || null, ctxKind: B.ctx, P: Math.round(power() + B.ally), fallen: B.result ? (B.fallen || []) : [], bid: B.n, standoff: B.round === 0 && B.standoff || null, title: B.c.title, foe: B.foe, E: B.E, P0: B.P0, ctx: B.ctx, round: B.round, rounds: B.rounds, log: B.log, logAt: B.logAt ?? null, result: B.result, opts: B.opts, risk: risk(B.E, B.ally), now: Math.round(power() + (B.ally || 0) * (B.allyMul ?? 1)), enemyLeft: Math.max(0, B.EH / B.EH0) },
        letters: G.letters.map(L => ({ id: L.id, kind: L.kind, title: L.title, text: L.text, came: L.came, who: L.who && personView(P(L.who)), choices: L.choices.map(c => c.label) })), seasonLeft: SEASON_DAYS - G.day - 1,
        enc: G.state === 'encounter' && G.enc ? encView(G.enc) : null, scene: G.state === 'scene' ? sceneView() : null,
        fogVer: G.fogVer || 0, seenN: G.seenN || 0, mapsWorth: G.at ? mapsWorth() : 0, codex: codexView(),
        visitHere: G.state === 'camp' && !G.job ? (() => { const s0 = spAt(G.pos); if (s0) return { kind: 'sp', name: s0.label, what: SP_KINDS[s0.kind].what }; const g0 = grpAt(G.pos); return g0 ? { kind: 'grp', name: cap1(g0.name), what: GRP_KINDS[g0.kind].what } : null; })() : null, shut: !G.at && G.shut && W.places[G.shut] && du(G.pos, W.places[G.shut]) < 4 ? { name: G.shut, holder: W.places[G.shut].holder, why: shutReason(W.places[G.shut].holder), envoy: Math.round(60 + (A.peek(W.places[G.shut].holder, FN).griev || 0) * 60), ...(localShut(G.shut) && (A.peek(W.places[G.shut].holder, FN).griev || 0) < 3 ? { local: true, why: `Its people remember what ${cname} did there.`, envoy: amendsCost(G.shut) } : {}) } : null, fcol: facCols(), siteHere: G.state === 'camp' && !G.job && siteAt(G.pos) ? { name: siteAt(G.pos).name, risk: risk(siteAt(G.pos).E) } : null, govern: holdView(), chron: (G.chron || []).slice(0, 20), capSkills: capP() ? skillsOf(capP()) : null, strats: STRATS, skillNames: SKN,
        canSplit: canSplit(), bands: G.bands.map(b => ({ id: b.id, name: b.name, strat: b.strat || 'balanced', captSkills: skillsOf(b.capt), capt: b.capt, men: b.men.map(m => ({ name: m.name, lvl: m.lvl, wound: m.wound })), pos: bandPos(b), task: b.task, job: b.job && b.job.title, power: bandPow(b), log: b.log.slice(0, 6), earned: b.earned, morale: Math.round(b.morale), caution: b.caution < .8 ? 'careful' : b.caution > 1 ? 'bold' : 'steady' })),
        minor: [...guilds().map(gd => ({ name: gd.name, kind: GKIND[gd.kind] || gd.kind, halls: gd.halls.filter(h => W.places[h]), members: (gd.members || []).length, head: gd.head && P(gd.head) ? personView(P(gd.head)) : null, opinion: +grep(gd).toFixed(1), rival: gd.rivalOf || null, why: gd.why || null })),
          ...landless().map(lf => ({ name: lf.name, kind: 'landless people', halls: [], members: lf.size, head: personView(P(lf.leader)), opinion: +opinion(P(lf.leader)).toFixed(1) }))],
        nobles: (() => { const out = []; for (const f of Object.values(W.factions)) { if (f.gone || f.name === FN || !f.places || !f.places.length) continue; const ld = P(f.leader); for (const id of [f.leader, f.heir, ...(f.council || []), ld && ld.spouse, ...((ld && ld.children) || [])]) if (id && typeof id === 'string') out.push(id); } return out; })(),
        name: OW() ? (() => { const n = notoPeek(FN); const f = pf$(); return { fear: Math.round(n.fear), adm: Math.round(n.adm), fw: fearWord(n.fear), aw: admWord(n.adm), terms: G.terms && f.liege === G.terms.liege ? { liege: G.terms.liege, lines: termsText(G.terms), step: G.lstep || 0, canRenounce: OW2(), tyrant: notoPeek(f.liege).fear >= 40 } : null, held: OW2() ? Object.entries(G.vheld || {}).filter(([pn, id]) => P(id)).map(([pn, id]) => ({ town: pn, by: fullN(P(id)) })) : [], pacts: OW2() ? (G.pacts || []).filter(x => x.live).map(x => x.names) : [],
          leagues: (G.coals || []).filter(c => c.live && c.target === FN).map(c => ({ id: c.id, members: c.members.map(m => ({ name: m, cost: Math.round(400 + A.strength(W.factions[m] || {}) * 4) })), coh: Math.round(c.coh * 100) })),
          others: (G.coals || []).filter(c => c.live && c.target !== FN).map(c => ({ target: notoName(c.target), members: c.members })), heroes: Object.entries(G.heroes || {}).filter(([m, h]) => P(h) && !P(h).died && P(m)).map(([m, h]) => ({ hero: fullN(P(h)), foe: fullN(P(m)) })) }; })() : null,
        ladder: RV >= 18 && !LEGACY ? { rank: G.rank || 0, name: RANKS[G.rank || 0].n, next: RANKS[(G.rank || 0) + 1] ? { n: RANKS[(G.rank || 0) + 1].n, need: RANKS[(G.rank || 0) + 1].need } : null, amb: G.amb ? { k: G.amb.k, t: AMB[G.amb.k].t, have: Math.max(0, Math.min(AMB[G.amb.k].need, ambNow(G.amb))), need: AMB[G.amb.k].need, perk: AMB[G.amb.k].pt } : null, offer: G.amb ? [] : ambOffer().map(k => ({ k, t: AMB[k].t, perk: AMB[k].pt })), perks: (G.perks || []).map(pk => Object.values(AMB).find(a => a.perk === pk).pt), deeds: { ...(G.deeds18 || {}) } } : null,
        realm: realmState(), fameMul: +fameMul().toFixed(2), roads: RV >= 14 && ROADLINES ? ROADLINES : [], tracks: RV >= 17 && TRACKLINES ? TRACKLINES : [], uq: RV >= 12 && !LEGACY && G.uqs ? { here: G.state === 'camp' && G.at ? G.uqs.filter(u => u.state === 'free' && u.at === G.at && !((u.cool || 0) > G.T)).map(u => ({ id: u.id, name: u.name, i: u.i, look: UQ[u.i].look, pend: u.pend || null })) : [], known: G.uqs.filter(u => u.known).map(u => ({ id: u.id, name: u.name, i: u.i, at: u.at, state: u.state === 'joined' && ![...G.men, ...(G.bands || []).flatMap(b => [b.capt, ...b.men]), ...(G.away || []).map(a => a.m), ...(G.stewMen || [])].some(m => m && m.uqid === u.id) ? 'gone' : u.state, by: u.by || null, look: UQ[u.i].look })) } : null, scoutp: RV >= 10 && !LEGACY && G.state === 'camp' && G.at && !G.job ? { ok: G.men.filter(m => !m.wound).length >= 4, n: Math.min(G.men.filter(m => !m.wound).length, 3 + Math.min(2, G.gear.scouts || 0)), cost: Math.round(5 * (wagesDay() * .7 + upkeepDay() * .4)), full: Math.round(5 * (wagesDay() + upkeepDay())) } : null, labourEarn: G.at && G.men.length ? Math.round((G.men.reduce((s2, m) => s2 + wageDay(m), 0) + campUpDay()) * 14) : 0, feuds: (G.feuds || []).map(fd => ({ ...fd })), host: G.host ? { ...G.host } : null, refusals: (G.refusals || []).length, townUpkeep: Math.round(townUpDay()), duesShare: 28,
        powers: Object.values(W.factions).filter(x => !x.gone && x.name !== FN && x.places.length).map(x => ({ name: x.name, leader: personView(P(x.leader)), families: familiesOf(x), news: factionNews(x) })),
        stories: RV >= 20 && !LEGACY ? (G.stories || []).map(S => { const sh = STORY_SHAPES[S.shape]; const ch = S.ch && sh.ch[S.ch]; const j = (G.storyJobs || []).find(c => c.sid === S.id); const held = G.job && G.job.sid === S.id;
          return { id: S.id, title: S.title, state: S.state, step: S.step, now: ch ? ch.t : null, kind: ch ? ch.kind : null, left: S.until != null ? Math.max(0, S.until - G.T) : null, job: j ? { id: j.id, title: j.title, desc: j.desc, risk: j.risk, pay: j.pay, days: j.days, place: j.place } : null, held, letter: G.letters.some(L => L.story === S.id), known: S.known, log: S.log.slice(-12) }; }) : null,
        event: G.events[0] || null, notice: G.notice || null, tl: G.tl || [], feed: G.feed, milestones: G.milestones, deeds: G.deeds,
        kit: kitView(), capPick: !!opts.capPick, campv: campView(),
        gear: Object.entries(GEAR).filter(([k]) => LEGACY || (k !== 'armour' && k !== 'weapons')).map(([k, g]) => ({ k, name: g.name, lvl: G.gear[k], cost: gearCost(k), day: g.day ? g.day[G.gear[k]] || 0 : 0, now: G.gear[k] ? g.what[G.gear[k] - 1] : 'none', nextName: G.gear[k] < 3 ? g.what[G.gear[k]] : null, eff: g.eff, kit: !!g.kit })),
        used: Object.fromEntries(['feast', 'healer', 'rumours'].map(k => [k, G.used[k] != null && G.T - G.used[k] < 7])), wounded: G.men.filter(m => m.wound).length,
        prices: { feast: 3 * G.men.length + 5, healer: 25 * G.men.filter(m => m.wound).length, rumours: 6, drill: 17 * 30 + 2 * G.men.length * 30 },
        holds: town && f.places.includes(G.at) ? Object.entries(HOLD).map(([k, h]) => { const n = k === 'walls' ? Math.min(3, town.walls || 0) : (G.builds[G.at] || {})[k] || 0; return { k, name: h.name, n, max: h.max, cost: n < h.max ? holdCost(k, G.at, n) : null, eff: h.eff, up: h.up }; }) : null,
        trove: G.trove, drillHall: !!town && ((W.landmarks || []).some(l => l.place === G.at && ['arena', 'college'].includes(l.kind) && l.state !== 'ruined') || !!((G.builds[G.at] || {}).barracks && f.places.includes(G.at))),
        places: live().map(p => ({ name: p.name, x: p.x, y: p.y, holder: p.holder, size: p.size, people: p.people, coast: !!p.coast, tier: p.size >= 6000 ? 'great' : p.size >= 3000 ? 'large' : p.size >= 900 ? 'town' : 'village', ours: p.holder === FN, known: (G.kp || {})[p.name] || null })),
        T: G.T,
        rep: repView(), theme: THEME,
        magic: { on: magicOn(), gone: MAGIC_GONE, mages: mages().length, charms: (G.charms || []).map(c => ({ name: c.name, what: CHARMS[c.eff].what, from: c.from, dead: !magicOn() })), hall: magesHall() ? magesHall().name : null, prices: { mheal: 90 * G.men.filter(m => m.wound).length, mscry: 240, mcharm: 1800 }, spells: G.battle ? G.battle.spells || 0 : 0 },
        sites: [
          ...Object.values(W.places).filter(p => p.swallowed && isFinite(p.x)).map(p => ({ name: `${p.name} (lost)`, x: p.x, y: p.y, type: 'barrow', hostile: true, lost: true, about: lostWhy(p) })),
          ...G.bands.map(b => { const q = bandPos(b); return { name: b.name, x: q.x, y: q.y, type: 'camp', hostile: false, band: true }; }),
          ...SP().filter(s0 => (G.spSeen || {})[s0.id]).map(s0 => ({ name: s0.label, x: s0.x, y: s0.y, type: SP_KINDS[s0.kind].type, hostile: false, small: true, about: `${cap1(SP_KINDS[s0.kind].what)} near ${s0.town}, kept by ${s0.keeper.name}.` })),
          ...GRP().filter(g0 => gst(g0).found && gst(g0).stance !== 'gone').map(g0 => ({ name: cap1(g0.name), x: g0.x, y: g0.y, type: 'camp', hostile: gst(g0).stance === 'foe', group: g0.kind, about: `${cap1(GRP_KINDS[g0.kind].what)}, led by ${g0.lead.name}. ${gst(g0).stance === 'friend' ? 'They count you as friends.' : gst(g0).stance === 'foe' ? 'They count you as enemies.' : ''}` })),
          ...(G.camp && !G.camp.real ? [{ name: G.camp.name, x: G.camp.x, y: G.camp.y, type: (G.camp.tier || 0) >= 1 ? 'homestead' : 'camp', ours: true, mine: true, about: `Your ${TIERN[G.camp.tier || 0]}: ${G.camp.pop} people.` }] : []),
          ...G.sites.map(s => ({ name: s.name, x: s.x, y: s.y, type: s.beasty ? 'den' : 'delve', cleared: !!s.cleared, hostile: !s.cleared, ours: true, about: sitePlain(siteWork(s), s) })),
          ...W.beasts.filter(b => !b.dead && b.lair && W.places[b.lair]).map(b => { const t = W.places[b.lair], a = h01(b.id, 'b') * 6.28; return { name: (b.name || b.kind), x: t.x + Math.cos(a) * 1.8, y: t.y + Math.sin(a) * 1.8, type: 'den', hostile: true, beast: b.tier, lair: b.lair }; }),
          ...(FUW() ? fwSites() : []), ...(R25() ? partySites() : []),
          ...(W.menaces || []).filter(m => !m.end && P(m.id) && !P(m.id).died && m.home && W.places[m.home]).map(m => { const t = W.places[m.home], a = h01(m.id, 'm') * 6.28; return { name: fullN(P(m.id)) + "'s band", x: t.x + Math.cos(a) * 1.6, y: t.y + Math.sin(a) * 1.6, type: 'camp', hostile: true, menace: m.kind, home: m.home }; }),
        ],
        factions: Object.values(W.factions).filter(x => !x.gone && x.name !== FN).map(x => ({ name: x.name, rel: relTo(x.name), people: PEOPLE_NAME[x.people] || x.people, towns: x.places.length, trust: +(A.peek(x.name, FN).trust ?? 3).toFixed(1), griev: +(A.peek(x.name, FN).griev || 0).toFixed(1) })),
      };
    }
    function plan(x, y) { // how far and how long, before marching
      const to = { x, y }; if (!isLand(to)) return { water: true }; const p = findPath(G.pos, to, carts()); if (!p) return { none: true };
      const escort = G.job && G.job.kind === 'escort'; return { miles: Math.round(p.dist), days: daysFor(p.miles, escort), terrain: terrainName(to), place: placeAt(to), threat: threatNear(to), ...(RV >= 16 && !LEGACY ? { path: pathLine(p), road: !!p.road } : {}) };
    }

    if (RV >= 16 && opts.world) { G.roadT = live().map(p => p.name).sort(); buildRoads(G.roadT); }   // rules 16: roads first, so the first caravan jobs are priced on the road
    board(); pool();
    feed(`${fullN(cap)} raised ${cname} at ${G.at}: eight swords, ${money(pf.coin)}, and no renown yet.`, 'good');
    deed(`${fullN(cap)} raised a company of swords at ${G.at}, ${cname}.`, 3);
    applyTheme(); seenInit(); GRP(); reveal(G.pos, 7); if (G.at) G.kp[G.at] = 'seen';
    if (RV >= 14 && RV < 16 && opts.world) { if (!G.roadT) G.roadT = live().map(p => p.name).sort(); buildRoads(G.roadT); }
    return { CALLS, act, view: () => tidyView(view()), rawView: view, plan, G, W, money, who, entRe: () => entIndex().src, _t: opts.test ? { SP, chAt: q => { const [cx, cy] = cellOf(q); return ch(cx, cy); }, roadPick, tollPick, tollMeet, chatStart, moodOf, lrepAdd, lrepOf, world26, r26Arrive, folkOf, makeCast, uqMeet, startBattle, choose, power, fighters, woundSay, wounds, stanceOf, SP, spJobs, wildWork, siteFrom, lootSite, payOutQuiet, dueChoose, startEnc, makeEnc, takenEvent, tcGet, liegeTerms, breach, notoAdd, uqStory, partySend, loanChoose, duesTick } : undefined };
  }
  root.SellswordGame = Game; root.SellswordRules = 27; /* newest rules this file knows, shown on the start screen */
  root.sellMoney = n => { n = Math.max(0, n); if (n > 0 && n < 1) return Math.round(n * 10) + ' bits'; const c = Math.round(n); return c.toLocaleString('en-US') + (c === 1 ? ' coin' : ' coins'); };
  if (typeof module !== 'undefined') module.exports = Game;
})(typeof window !== 'undefined' ? window : globalThis);
