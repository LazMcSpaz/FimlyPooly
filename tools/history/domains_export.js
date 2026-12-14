// Domains in the island export (Dec 2026, fuller worlds; made in peoplesim/goals_9zzw3_domains.js and worldmap/broad.js):
// keeps (castles) with their lords, villages and which town or keep each feeds, outlaw hideouts, the noble houses (clans)
// with their living members, and the island's minor powers. domains(out, ST) adds them to the export and returns problems.
const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function domains(out, ST) {
  const MI = out.cellMiles || .875, at = o => ({ x: +(o.x * MI).toFixed(1), y: +(o.y * MI).toFixed(1) });
  const byId = new Map((ST.persons || []).map(p => [p.id, p])), nm = id => (byId.get(id) || {}).full || null;
  const living = (ST.persons || []).filter(p => !p.died);
  const facOK = n => (ST.factions || []).some(f => f.name === n && !f.gone);
  const keeps = (ST.keeps || []).map(k => ({ id: 'keep-' + slug(k.name), name: k.name, ...at(k), what: k.what, near: k.near, faction: k.state === 'standing' ? k.holder : null, house: k.state === 'standing' ? k.house : null, lord: k.state === 'standing' ? nm(k.lord) : null, built: k.built, why: k.why, state: k.state, history: k.history }));
  const villages = (ST.villages || []).filter(v => !v.gone).map(v => ({ id: 'village-' + slug(v.name), name: v.name, ...at(v), what: v.what, feeds: v.keepName || v.keep && ((ST.keeps || []).find(k => k.id === v.keep) || {}).name || v.town, feedsKind: v.keep ? 'keep' : 'town', faction: v.holder, founded: v.founded, burned: !!v.burned, notes: v.notes }));
  const crime = (ST.guilds || []).filter(g => !g.gone && /crime|syndicate|thie/i.test(g.kind || ''));
  const hideouts = [...(ST.bands || []).filter(b => !b.end).map(b => ({ id: 'hideout-' + slug(b.name), name: b.name, kind: b.kind, ...at(b), hideout: b.hideout, near: b.near, leader: nm(b.leader), founded: b.founded, history: b.history })),
    ...crime.map(g => ({ id: 'den-' + slug(g.name), name: g.name, kind: 'syndicate den', town: g.hq, hideout: `a den hidden in ${g.hq}`, near: g.hq, leader: nm(g.head), founded: g.y }))];
  // houses: everyone living who carries a house name, grouped by house and the power they are sworn to
  const H = new Map(); for (const p of living) { if (!p.house) continue; const k = p.house + '|' + (p.faction || ''); if (!H.has(k)) H.set(k, []); H.get(k).push(p); }
  const houses = [...H.entries()].filter(([k, ms]) => ms.some(p => p.age >= 15)).map(([k, ms]) => { const [name, faction] = k.split('|'); const grown = ms.filter(p => p.age >= 15).sort((a, b) => (b.role === 'head') - (a.role === 'head') || b.age - a.age); const head = grown[0] || ms.slice().sort((a, b) => b.age - a.age)[0];
    const keep = (ST.keeps || []).find(x => x.state !== 'ruin' && x.house === name && x.holder === faction); const town = (ST.places || []).find(pl => pl.holder === faction && ms.some(p => p.name && pl.lord === p.full));
    return { name, people: head.people, faction: faction || null, sworn: !!keep, head: head.full, seat: keep ? keep.name : town ? town.name : null, members: ms.sort((a, b) => b.age - a.age).map(p => ({ name: p.full, sex: p.sex, age: p.age, role: p.role || null })) }; }).sort((a, b) => b.members.length - a.members.length);
  const minor = [...(ST.guilds || []).filter(g => !g.gone).map(g => ({ name: g.name, kind: g.kind, seat: g.hq })), ...hideouts.filter(h => h.kind !== 'syndicate den').map(h => ({ name: h.name, kind: h.kind === 'cult' ? 'cult' : 'outlaw band', seat: h.hideout }))];
  Object.assign(out, { keeps, villages, hideouts, houses, minorFactions: minor });
  // checks: what a map maker or a mod would trip over
  const P = [];
  const placeNames = new Set((out.places || []).map(p => p.name)); const keepNames = new Set(keeps.map(k => k.name));
  for (const v of villages) if (!placeNames.has(v.feeds) && !keepNames.has(v.feeds)) P.push(`village ${v.name} feeds ${v.feeds}, which is not on the map`);
  for (const k of keeps) if (k.state === 'standing' && (!k.faction || !facOK(k.faction))) P.push(`keep ${k.name} has no living holder`);
  for (const h of houses) if (!h.members.some(m => m.age >= 15)) P.push(`house ${h.name} has no grown member`);
  const names = new Set(); for (const n of [...keeps.map(k => k.name), ...villages.map(v => v.name), ...(out.places || []).map(p => p.name)]) { if (names.has(n)) P.push(`two places are called ${n}`); names.add(n); }
  return P;
}
module.exports = { domains };
