globalThis.KF1 = process.env.KF1; globalThis.KF2 = process.env.KF2; globalThis.BIGF = process.env.BIGF;
// v2 bot: plays the day-based game with the browser bundle; REPLAY=1 replays its inputs on a fresh boot and compares
const ENV = { ...process.env }; global.window = global; const vm = require('vm'), fs = require('fs');
vm.runInThisContext(fs.readFileSync(__dirname + '/build/sim.bundle.js', 'utf8')); const Game = require('./game.js');
const seed = +(process.argv[2] || 8), years = +(process.argv[3] || 20), style = process.argv[4] || 'fair';
let a = seed * 13 + 7; const R = () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; };
const WENV = ENV.WENV ? JSON.parse(ENV.WENV) : undefined, THEME = ENV.THEME || undefined;
function boot() { const A = window.bootSim(seed, WENV); while (A.W.year < 400) A.tick(); return Game(A, { seed, people: ENV.PEOPLE || 'Horaro', render: A.line, land: window.ISLAND_LAND, theme: THEME, world: ENV.WORLD || undefined, rv: ENV.RV ? +ENV.RV : undefined }); }
const g = boot(); const st = { jobs: {}, res: {}, dead: 0, ctx: {}, maxMen: 0, minCoin: 1e9, trips: 0, explore: 0, gear: 0, rounds: [], choices: {} };
let guard = 0;
const ALLF = []; let lastTop = null; const pullFeed = () => { const out = []; for (const e of g.G.feed) { if (e === lastTop) break; out.push(e.text); } lastTop = g.G.feed[0]; ALLF.push(...out); };
while (g.W.year < 400 + years && !g.G.over && guard++ < 20000) {
  pullFeed();
  const v = g.view();
  if (ENV.TIDYLOG && g.rawView) { const TD = (globalThis.TDY = globalThis.TDY || {}); const raw = g.rawView(); const norm2 = t => t.replace(/[\d,]+/g, 'N').replace(/\b[A-ZṬḌ][\wʻṭḍḥṣẓ'-]+/g, 'X');
    (function wk(a, b, p, d) { if (typeof a === 'string') { if (a !== b && typeof b === 'string') { const k = p.replace(/\.\d+/g, '[]') + '|' + norm2(b).slice(0, 140); const e = TD[k] || (TD[k] = { n: 0, raw: b, out: a }); e.n++; } return; } if (!a || typeof a !== 'object' || d > 9) return; for (const k in a) { if (/^(map|tiles|land|fog|portrait|face|img|crest|fr|ev|efT|ourT|units|grp)$/.test(k)) continue; wk(a[k], b && b[k], p + '.' + k, d + 1); } })(v, raw, 'v', 0); }
  if (ENV.TEXTALL) { const D = (globalThis.TXA = globalThis.TXA || {}); const norm = t => t.replace(/[\d,]+/g, 'N').replace(/\b[A-ZṬḌ][\wʻṭḍḥṣẓ'-]+/g, 'X');
    const walk = (o, path, depth) => { if (o == null || depth > 7) return; if (typeof o === 'string') { if (o.length < 18 || !/ /.test(o) || /^data:|^M\d|^#|<svg/.test(o)) return; const P = (D[path] = D[path] || {}); const k = norm(o).slice(0, 160); const e = P[k] || (P[k] = { n: 0, s: o }); e.n++; return; }
      if (Array.isArray(o)) { for (let i = 0; i < Math.min(o.length, 60); i++) walk(o[i], path + '[]', depth + 1); return; } if (typeof o === 'object') for (const k in o) { if (/^(map|tiles|land|fog|portrait|face|img|crest|fr|ev|efT|ourT|units|grp)$/.test(k)) continue; walk(o[k], path + '.' + k, depth + 1); } };
    walk(v, 'v', 0); }
  if (ENV.TEXTLOG) { const T = (globalThis.TXT = globalThis.TXT || { scene: [], board: [], battle: [], news: [] }); const key = JSON.stringify([v.state, v.scene && v.scene.title, v.scene && v.scene.say, v.scene && v.scene.result]);
    if (key !== globalThis.TXK) { globalThis.TXK = key; if (v.scene) T.scene.push({ kind: v.scene.kind, title: v.scene.title, text: v.scene.text, say: v.scene.say, who: v.scene.speaker && [v.scene.speaker.name, v.scene.speaker.tag, v.scene.speaker.people], opts: (v.scene.opts || []).map(o => o.t + (o.d ? ' — ' + o.d : '')), result: v.scene.result });
      if (v.enc) T.scene.push({ kind: 'enc', title: v.enc.title, text: v.enc.stage && v.enc.stage.text, opts: ((v.enc.stage || {}).opts || []).map(o => o.t) });
      if (v.state === 'result' && v.battle) T.battle.push({ title: v.battle.title, log: v.battle.log }); if (v.state === 'prebattle' && v.battle) T.battle.push({ pre: v.battle.title, text: v.battle.text, opts: (v.battle.opts || []).map(o => o.t + ' — ' + (o.d || '')) }); }
    if (v.at && v.board) for (const c of v.board) { const k = c.id; if (!(globalThis.TXB = globalThis.TXB || {})[k]) { globalThis.TXB[k] = 1; T.board.push({ title: c.title, brief: c.brief || c.text || c.desc, giver: c.giver && (c.giver.name + ' / ' + c.giver.tag), say: c.say }); } } }
  if (v.event) { g.act('event', 0); continue; }
  if (v.letters.length && v.state === 'camp') { g.act('letter', [v.letters[0].id, 0]); continue; }
  if (v.state === 'camp' && v.realm) { if (v.realm.canRaise && v.realm.backers.length >= 2 && !st.raised) { st.raised = 1; g.act('raise', v.realm.fallen[0].name); continue; } if (!v.realm.sworn && !v.realm.ours && v.realm.standing.length && v.land.length && !st.swore && style !== 'careful') { st.swore = 1; g.act('swear', v.realm.standing[0].name); continue; } }
  if (v.state === 'camp' && v.govern && v.govern.length && !v.govern[0].steward && v.govern[0].cands.length) { g.act('steward', [v.govern[0].name, v.govern[0].cands[0].id]); continue; }
  if (v.state === 'camp' && v.canSplit && !v.bands.length && v.men > 14) { const c = v.roster.filter(m => m.lvl >= 3)[0]; g.act('band', [c.id, v.roster.filter(m => m !== c).slice(0, 5).map(m => m.id)]); continue; }
  if (v.state === 'camp' && !v.at && v.shut && !v.job) { const t = v.places.filter(p => p.name !== v.shut.name && !(st.shutSeen || {})[p.name]).sort((a, b) => Math.hypot(a.x - v.pos.x, a.y - v.pos.y) - Math.hypot(b.x - v.pos.x, b.y - v.pos.y))[0]; if (st.shutYear !== v.year) { st.shutSeen = {}; st.shutYear = v.year; } (st.shutSeen = st.shutSeen || {})[v.shut.name] = 1; st.shuts = (st.shuts || 0) + 1; if (t) { g.act('march', [t.x, t.y, t.name]); continue; } }
  if (v.state === 'scene' && v.scene) { if (ENV.TALKLOG && v.scene.kind === 'talk' && !v.scene.result) console.log('TALK', v.scene.title, '|', v.scene.say); const o = v.scene.opts.find(o => ['go', 'set', 'next', 'ok'].includes(o.k)) || v.scene.opts.find(o => o.can) || v.scene.opts[0]; st.scenes = (st.scenes || 0) + 1; (st.sk = st.sk || {})[v.scene.kind + (v.scene.result ? '+' : '')] = ((st.sk || {})[v.scene.kind + (v.scene.result ? '+' : '')] || 0) + 1; if (/undefined|NaN/.test(JSON.stringify(v.scene))) console.log('BAD', JSON.stringify(v.scene)); g.act('scene', o.k); continue; }
  if (v.state === 'encounter' && v.enc) { const os = v.enc.stage.opts; const ch = style === 'bold' ? (os.find(o => o.fight) || os[0]) : [...os].sort((x, y) => (y.chance || (y.risk === 'easy' ? 80 : y.risk === 'fair' ? 55 : 25)) - (x.chance || (x.risk === 'easy' ? 80 : x.risk === 'fair' ? 55 : 25)))[0]; st.encSteps = (st.encSteps || 0) + 1; g.act('enc', ch.k); continue; }
  if (v.state === 'live') { const L = v.battle.live; st.live = (st.live || 0) + 1; if (L.groups.reserve && !L.groups.reserve.orders.length && L.endT > 10) { g.act('border', `${Math.floor(L.endT * .4)}|reserve|charge`); continue; } g.act('bend', 1); continue; }
  if (v.state === 'prebattle' || v.state === 'turning') { const o = v.battle.opts.filter(o => !/walk|pull/.test(o.k)); const pick = (v.battle.risk === 'deadly' && v.state === 'prebattle') ? v.battle.opts.find(o => o.k === 'walk') || o[0] : o[Math.floor(R() * o.length)];
    st.choices[pick.k] = (st.choices[pick.k] || 0) + 1; g.act('choose', pick.k); continue; }
  if (v.state === 'result') { st.res[v.battle.result] = (st.res[v.battle.result] || 0) + 1; st.ctx[v.battle.ctx] = (st.ctx[v.battle.ctx] || 0) + 1; st.rounds.push(v.battle.round); st.dead += (g.G.battle.dead || []).length; g.act('done'); continue; }
  st.maxMen = Math.max(st.maxMen, v.men); st.minCoin = Math.min(st.minCoin, v.coin);
  const daily = v.wagesDay + v.upkeepDay;
  if (v.job) { if (v.job.here && v.job.kind !== 'escort' && v.job.kind !== 'smuggle') { g.act('strike'); continue; } st.trips++; g.act('march', [v.job.x, v.job.y, v.job.place]); continue; }
  if (!v.at) { const t = v.places.sort((p, q) => Math.hypot(p.x - v.pos.x, p.y - v.pos.y) - Math.hypot(q.x - v.pos.x, q.y - v.pos.y))[0]; st.trips++; g.act('march', [t.x, t.y, t.name]); continue; }
  if (v.state === 'camp' && v.pris && v.pris.length && v.pris[0].opts.length) { const os = v.pris[0].opts; const o = os.find(o => o.k === 'ransom') || os.find(o => o.k === 'justice') || os[Math.floor(R() * os.length)]; st.pris = st.pris || {}; st.pris[o.k] = (st.pris[o.k] || 0) + 1; g.act('pris', v.pris[0].id + '|' + o.k); continue; }
  if (v.trove.length) { g.act('trove', [v.trove[0].id, R() < .5 ? 'sell' : 'give']); continue; }
  if (v.coin < daily * 15) { const dg = ['scouts', 'banner', 'pack', 'surgeon'].find(k => (g.G.gear[k] || 0) > (k === 'surgeon' ? 1 : 0)); if (dg) { g.act('ungear', dg); continue; } }
  if (v.campv && v.state === 'camp' && !v.job) { const CV = v.campv; if (!CV.camp && CV.spot && CV.spot.ok && CV.spot.leave && v.coin > 5000) { st.camp = 'founded'; g.act('found', 1); continue; } if (!CV.camp && CV.spot && CV.spot.ok && !CV.spot.leave && v.coin > 5000 && (st.asked || 0) < 3 && st.askT !== v.T) { st.asked = (st.asked || 0) + 1; st.askT = v.T; g.act('askleave', 1); continue; }
    if (!CV.camp && v.coin > 9000 && v.at && (st.campTry || 0) < 6 && (st.lastTry || -99) < v.T - 60) { st.campTry = (st.campTry || 0) + 1; st.lastTry = v.T; const p0 = g.W.places[v.at.name]; const a = st.campTry * 1.7; g.act('march', [p0.x + Math.cos(a) * 10, p0.y + Math.sin(a) * 10, null]); continue; }
    if (CV.camp && !CV.here && v.coin > 6000 && (st.lastVisit || -99) < v.T - 120) { st.lastVisit = v.T; g.act('march', [g.G.camp.x, g.G.camp.y, null]); continue; }
    if (CV.here) { const k = Object.keys(CV.CB).find(k => CV.bld[k] < CV.CB[k].cost.length && v.coin > CV.CB[k].cost[CV.bld[k]] + 3000); if (k) { st.cb = (st.cb || 0) + 1; g.act('cbuild', k); continue; } } }
  if (v.kit && v.kit.shop) { const K = v.kit; let done = false; for (const slot of ['w', 'a']) { const P = slot === 'w' ? K.WPN_P : K.ARM_P; for (const m of v.roster) { const cur = (m.gear || {})[slot] || 0; const t = Math.min(K.shop.top, cur + 1); if (t > cur && v.coin > P[t] * 3 + daily * 40) { st.kit = (st.kit || 0) + 1; g.act('equip', `${m.id}|${slot}|buy|${t}`); done = true; break; } } if (done) break; } if (done) continue; }
  const gb = v.gear.filter(x => x.cost && v.coin > x.cost + daily * (style === 'careful' ? 150 : 60) && (style !== 'careful' || x.kit || x.k === 'surgeon')).sort((p, q) => p.cost - q.cost)[0]; if (gb) { st.gear++; g.act('gear', gb.k); continue; }
  if (v.holds) { const h = v.holds.find(h => h.cost && v.coin > h.cost + daily * 90); if (h) { g.act('build', h.k); continue; } }
  if (v.pool.length && v.coin > daily * (style === 'careful' ? 90 : 40) + v.pool[0].fee && v.men < (style === 'careful' ? 12 : 35)) { g.act('hire', v.pool[0].id); continue; }
  const wounded = v.roster.filter(m => m.wound).length; if (wounded > v.men * .4 && v.men) { g.act('rest', 'heal'); continue; }
  if (v.morale < 45 && !v.used.feast && v.men && v.coin > v.prices.feast) { g.act('service', 'feast'); continue; }
  const ok = v.board.filter(c => style === 'bold' ? c.risk !== 'deadly' : ['easy', 'fair'].includes(c.risk) || (style === 'careful' && c.risk === 'hard' && c.kind === 'war')).sort((p, q) => (q.pay + (q.kind === 'delve' ? q.E * 80 : 0)) / (q.days + 3) - (p.pay + (p.kind === 'delve' ? p.E * 80 : 0)) / (p.days + 3));
  if (ok.length) { st.jobs[ok[0].kind] = (st.jobs[ok[0].kind] || 0) + 1; g.act('take', ok[0].id); continue; }
  if (v.labourEarn && v.coin < daily * 30 && R() < .9) { st.labour = (st.labour || 0) + 1; g.act('labour', 1); continue; }
  const x = R(); if (x < .35) { st.explore++; g.act('explore'); continue; }
  if (x < .5 && !v.used.rumours && v.coin > 6) { g.act('service', 'rumours'); continue; }
  const towns = v.places.filter(p => p.name !== v.at.name); const t = towns[Math.floor(R() * towns.length)]; st.trips++; g.act('march', [t.x, t.y, t.name]);
}
const v = g.view();
if (ENV.TEXTALL) fs.writeFileSync(ENV.TEXTALL, JSON.stringify(globalThis.TXA));
if (ENV.TIDYLOG) fs.writeFileSync(ENV.TIDYLOG, JSON.stringify(globalThis.TDY || {}));
if (ENV.TEXTLOG) { globalThis.TXT.feed = ALLF; fs.writeFileSync(ENV.TEXTLOG, JSON.stringify(globalThis.TXT)); }
const avg = a => (a.reduce((s, x) => s + x, 0) / Math.max(1, a.length)).toFixed(1);
console.log(`seed ${seed} ${style}: ${v.when} men ${v.men} coin ${Math.round(v.coin)} owed ${Math.round(v.owed)} renown ${v.renown} morale ${v.morale} power ${v.power.toFixed(1)} wages/day ${v.wagesDay} upkeep/day ${v.upkeepDay.toFixed(0)} land ${v.land.map(l => l.name)} over ${v.over} steps ${guard}`);
console.log(' jobs', JSON.stringify(st.jobs), 'res', JSON.stringify(st.res), 'ctx', JSON.stringify(st.ctx), 'avgRounds', avg(st.rounds), 'dead', st.dead, 'maxMen', st.maxMen, 'minCoin', Math.round(st.minCoin), 'trips', st.trips, 'explore', st.explore, 'gear', v.gear.map(x => x.k + x.lvl).join(','), 'sites', v.sites.filter(s => s.ours).length, 'camp', JSON.stringify(v.campv && v.campv.camp && [v.campv.camp.tier, v.campv.camp.pop, Object.keys(v.campv.camp.b).length]), st.cb, 'rep', JSON.stringify(v.rep.axes.map(a=>a.k+a.v)), v.rep.title);
console.log(' choices', JSON.stringify(st.choices));
console.log(" UPK", JSON.stringify({ builds: g.G.builds, places: g.W.factions[g.view().company].places.map(p => [p, g.W.places[p].size]), gear: g.G.gear, stew: (g.G.stewMen||[]).length, kit: g.view().upkeepDay }));
console.log(" enc", st.encSteps || 0, 'scenes', st.scenes || 0, 'shut', st.shuts || 0, JSON.stringify(st.sk || {}), 'chron', (v.chron || []).length, 'govern', JSON.stringify((v.govern || []).map(h => ({ n: h.name, mood: h.mood, st: h.steward, strat: h.strat, log: h.log.length }))));
console.log(' pris', JSON.stringify(st.pris || {}), 'nems', JSON.stringify((g.G.nems || []).map(n => [n.name, n.ep || '', n.met.length, n.dead ? 'dead' : n.gone ? 'gone' : 'alive'])));
console.log(' milestones', JSON.stringify(v.milestones), 'labour', st.labour || 0, 'fameMul', v.fameMul);
console.log(' realm', JSON.stringify({ sworn: v.realm.sworn, rank: v.realm.rank, ours: v.realm.ours, standing: v.realm.standing.length, fallen: v.realm.fallen.length }), 'feuds', v.feuds.length, 'host', JSON.stringify(v.host), 'townUpkeep', v.townUpkeep);
console.log(' feedcount', JSON.stringify(['fallen out','seized','hostage','arbiter ruled','took','want','challenge','beat the champion','lost to the champion','got to','host','Marshal','raised','swore','renounced','revoked','back from you'].map(k=>[k,(pullFeed(), ALLF.filter(t=>t.includes(k)).length)])));
for (const f of v.feed.slice(0, +(ENV.NF || 8))) console.log('  ', f.when, f.kind, '|', f.text.slice(0, 180));
if (ENV.DIGEST) { const crypto = require('crypto'); const hh = t => crypto.createHash('sha1').update(t).digest('hex').slice(0, 12); const G = g.G, W = g.W; const co = (g.rawView ? g.rawView() : g.view()).company;
  const st = [G.T, Math.round(W.factions[co].coin), G.men.map(m => [m.name, m.lvl, m.wound, Math.round((m.xp || 0) * 100), m.bond || 0]), G.renown, G.morale, G.pos, W.year, Object.values(W.factions).map(f => [f.name, Math.round(f.coin || 0), (f.places || []).length]), (W.facts || []).length, (G.nems || []).length, (G.pris || []).map(p => p.n), G.lineUse || null, (G.tales || []).length, (G.helped || []).length];
  console.log(' DIGEST acts', hh(JSON.stringify(G.actions)), 'state', hh(JSON.stringify(st)), G.actions.length); }
if (ENV.REPLAY) { const acts = g.G.actions.slice(); const g2 = boot(); for (const [t, x] of JSON.parse(JSON.stringify(acts))) g2.act(t, x); const k = q => JSON.stringify([q.when, Math.round(q.coin), q.men, q.renown, q.feed[0].text, q.pos]); console.log(' REPLAY', k(g2.view()) === k(v) ? 'IDENTICAL' : 'DIFF ' + k(g2.view()) + ' vs ' + k(v), acts.length); }
if (ENV.ACTS) { const c = {}; for (const [t] of g.G.actions.slice(-3000)) c[t] = (c[t] || 0) + 1; console.log(' last3000', JSON.stringify(c)); console.log(' tail', JSON.stringify(g.G.actions.slice(-12))); const v2 = g.view(); console.log(' state', v2.state, 'job', v2.job && v2.job.title, v2.job && v2.job.kind, 'at', v2.at && v2.at.name, 'event', v2.event && v2.event.kind); }
