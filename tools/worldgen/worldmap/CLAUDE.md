# worldmap/
The island map and the history of years 1–300.

## May use
- `../peoplesim/knobs.js` for the sliders. Nothing else from peoplesim.

## Must not
- Change the canon island: `sites.js` always uses seed 3. Every world shares this map.

## Key files
- `mapgen.js`: builds the island. `sites.js`: marks useful ground, writes map.json and sites.json.
- `broad.js`: years 1–300; writes out/broad_N.md and out/world300_N.json, which peoplesim reads.
- `maprender.py`, `overlay.py`: pictures only.
- `broad_v2.js`, `arcs*.js`: dead experiments (cleanup task 1).

## Lessons
- Name lists here follow the island canon (docs/canon-names.md).
