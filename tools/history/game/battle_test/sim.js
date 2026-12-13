// Sellswords battle test: "captain's calls". One fight, worked out step by step from a seed.
// The field is 30 wide and 24 deep. The enemy starts at the top, your company at the bottom,
// so "left" and "right" in the text are the left and right of the screen.
(function (root) {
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
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.BattleSim = API;
})(typeof window !== 'undefined' ? window : globalThis);
