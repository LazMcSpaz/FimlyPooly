/* shared.js: the small pieces several exporters need, in one place (cleanup task 15).
   Each keeps the exact behaviour the files had, so exports don't change. Two slugs and two hashes stay separate on purpose:
   they make different keys, and the files that use them depend on those keys staying as they are. */

/* place ids for the exported world: lower case, letters only, a leading "the " dropped ("the Old Ford" -> "old-ford") */
const slugPlace = s => s.toLowerCase().replace(/^the /, '').replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');

/* ids for keeps, villages and hideouts: accents removed first, digits kept, "the" kept ("Ḍuhu's Keep 2" -> "duhu-s-keep-2") */
const slugKey = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* line keys for written quest text: lower case, words joined by underscores, at most 40 characters */
const slugLine = t => t.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/ +/g, '_').slice(0, 40);

/* a fixed number from a string, for choosing without dice: the quest scenes' version */
const hash31 = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/* the same idea with better spread (FNV-1a), used by the story seeds */
const hashFnv = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0); };

/* the same choice every time for the same key */
const pickBy = (arr, key) => arr[hash31(key) % arr.length];

module.exports = { slugPlace, slugKey, slugLine, hash31, hashFnv, pickBy };
