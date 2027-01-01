/* names.js: what a person was called when something happened.
   People take a new name when they marry into a house or earn a byname, so a line about 306 must not use the name of 450.
   Each fact keeps the names of its people at the time (f.snap); this reads them back. Reads the log only; changes nothing. */
const ROLES = [['actor', f => f.actor], ['target', f => f.target], ['other', f => f.other], ['shown', f => f.shown], ['helper', f => (f.helpers || [])[0]]];

/* namesOf(W, nowName): at(id, f) gives the name `id` had at fact `f`; all(id) every name on record, oldest first.
   nowName(id) is the fallback for someone no fact has named. */
function namesOf(W, nowName) {
  const H = new Map(); let read = 0;
  const catchUp = () => { /* the game adds facts as it goes, so read only the new ones */
    for (; read < W.facts.length; read++) { const f = W.facts[read]; if (!f.snap) continue;
      for (const [role, get] of ROLES) { const sn = f.snap[role], id = get(f); if (!sn || !id) continue;
        const list = H.get(id) || []; if (!list.length) H.set(id, list);
        if (!list.length || list[list.length - 1].name !== sn.name) list.push({ from: read, name: sn.name }); } } };
  const at = (id, f) => { catchUp(); const list = H.get(id); if (!list || !list.length) return nowName(id);
    let name = list[0].name; if (!f) return list[list.length - 1].name;
    for (const e of list) { if (e.from > f.id) break; name = e.name; } return name; };
  return { at, all: id => { catchUp(); return (H.get(id) || []).map(e => e.name); } };
}
module.exports = { namesOf, ROLES };
