/* townwork.js: a second thread that works out a town's plan and fits a corner of it to the battle, so the game never freezes while it thinks.
   in: { id, key, rec, o }   key + rec = a town record (townrec.js), kept once planned; o = the fight as buildMap takes it, or null to plan ahead
   out: { id, map } map null if no corner of the town will do */
self.window = self; importScripts('pieces.js', 'maps.js', 'pieces_town.js', 'townplan.js', 'townmap.js'); const kept = {};
self.onmessage = e => { const { id, key, rec, o } = e.data; let map = null; try { let P = kept[key]; if (!P && rec) { P = kept[key] = TownPlan.plan(rec); P.people = rec.people; } if (P && o) map = TownMap.quarterMap(o, P, HexMaps, BKTownPieces); } catch (x) { console.warn('town quarter', x); map = null; } self.postMessage({ id, map }); };
