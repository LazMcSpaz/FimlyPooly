# How to run the world generator

The code lives in the FimlyPooly GitHub repo at `tools/worldgen/`. It has two folders that must sit side by side:

- `worldmap/` holds the island map and the broad history (years 0–300).
- `peoplesim/` holds the detailed, people-first history (years 300–450).

You need Node.js. Python is only needed to draw map pictures.

## Current best world: seed 3

- The canon island map is always made from seed 3. `sites.js` fixes the seed and where the Overgrowth starts.
- Seed 3 is the world in the chronicle (second edition) and the one exported into Gahturiyu Roads.

## Run one world

```
cd worldmap
node sites.js        # only once: writes map.json (4 MB) and sites.json from seed 3
node broad.js 3      # broad history, years 0-300 -> worldmap/out/broad_3.md, world300_3.json
cd ../peoplesim
BROAD=1 WATCH=1 node sim.js 3      # detailed history, years 300-450
```

- **What `sim.js` writes, in `peoplesim/out/`:**
  - `timeline_3.md`: the readable history, with a front page of eras, legends and beasts.
  - `chains_3.md`: every chain of linked events told as a short story (chains.js).
  - `log_3.json`: the coded event log.
  - `state_3.json`: the end state, with people, factions, places, ruins and the settlement ledger.
- **Time:** about 5 seconds per world.
- **Other worlds:** use another seed number in place of 3 for both `broad.js` and `sim.js`.
- **Check your copy:** from a clean copy (Dec 14 2026), seed 3 prints a line like "seed 3: … alive, … ever lived" (worlds got bigger on Dec 14 2026: about 20 towns, 15 keeps, 60 villages, 250 living named people; 35-60 seconds a world).

## Switches

These go before the command, for example `PRESET=overgrown BROAD=1 WATCH=1 node sim.js 3`.

- `BROAD=1` starts from the broad history. Always use it.
- `WATCH=1` turns on the fates (watchers): nudges, hooks and quest supply.
- `PRESET=normal | overgrown | goldenAge | plagueYears | intrigue | ageOfMages | worldOfRuins | quiet` picks a ready-made set of slider values.
- `KNOBS='{"magic":1.5,...}'` sets individual sliders (see `knobs.js`). `KNOBS_FILE=path.json` reads them from a file.
- `CALAMITY=...` forces the island's calamity.
- `DIAG=1` writes diagnostic files to `out/`.

## Reports and checks

All of these run from `peoplesim/` after a world has been made.

- `node worldstats.js 3`: a few numbers showing what kind of world came out.
- `node variety.js 3`: the kinds of history, and which grew into chains.
- `node ../harness/words_free.js out/log_3.json`: a fingerprint of the world without its wording, for changes that touch only how things are said.
- `node ../harness/same_events.js out/log_3.json`: the same, also leaving out causes and quiet marks, for changes that only link events which happened anyway.
- `node coherence.js 3`: things that should never happen. Add `--list` for details.
- `node watch_report.js 3`: how varied the quest supply is.
- `./bench.sh 1 2 3 4`: runs several seeds in parallel and averages the variety numbers.
- `node audit.js 1 24`: a many-world audit with targets and red flags. It also runs the island export in `chronicle/`; add `--noexport` to skip it.
- `node run_recipe.js recipe.json --seeds 1,2,3`: runs a slider recipe from the World Dials page.

## Notes

- This folder is the only copy of the generator. `chronicle/` holds the exporters and quest tools (`node chronicle/export_history.js 3 out.json`; `chronicle/batch_quests.sh 3`). `tools/history/` now holds only the Sellswords game.
- The Sellswords game runs the sim in the browser from bundles it builds from this folder (`tools/history/game/build.js`, which finds the generator with `genpath.js`). Run `node sites.js` in `worldmap/` once first; `map.json` isn't kept in the repo.
