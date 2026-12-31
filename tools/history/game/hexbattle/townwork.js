/* townwork.js: a second thread that works out a town's plan and fits a corner of it to the battle, so the game never freezes while it thinks.
   in: { id, key, rec, o }   key + rec = a town record (townrec.js), kept once planned; o = the fight as buildMap takes it, or null to plan ahead
   out: { id, map } map null if no corner of the town will do */
self.window = self; importScripts('pieces.js', 'pieces_town.js', 'maps.js', 'townplan.js', 'townmap.js'); const kept = {};
self.onmessage = e => { const { id, key, rec, o } = e.data; let map = null; try { let P = kept[key]; if (!P && rec) { P = kept[key] = TownPlan.plan(rec); P.people = rec.people; } if (P && o) map = o.place === 'gate' && P.gates.length ? TownMap.gateMap(o, P, HexMaps, BKTownPieces) : TownMap.quarterMap(o, P, HexMaps, BKTownPieces); /* a town with no gate stands on stilts: it is fought for on its docks */ } catch (x) { console.warn('town quarter', x); map = null; } self.postMessage({ id, map }); };
