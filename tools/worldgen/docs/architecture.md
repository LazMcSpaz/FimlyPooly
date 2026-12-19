# Architecture

## Today
- `worldmap/`: the island and its first 300 years.
  - `mapgen.js` builds the island; `sites.js` marks useful ground and writes `map.json` and `sites.json` (always seed 3).
  - `broad.js` writes the history for years 1–300 (`out/world300_N.json`). It reads `../peoplesim/knobs.js` for the sliders.
  - `maprender.py` and `overlay.py` draw pictures.
- `peoplesim/`: years 300–450, person by person.
  - Engine: `sim.js` (world, people, the record, plans, the season loop, file output). `broad_world.js` turns year-300 into the starting world. `data.js` holds the tables, `knobs.js` the sliders, `detsort.js` a stable sort.
  - Layers: 48 `goals_*.js` modules, run inside the engine in the order `peoplesim/order.js` lists (decision 0002), after `helpers.js`.
  - Words: `words.js`, `words_more.js`, `routine.js`, `stories.js`, `ledger.js`. Life goals: `lives_data.js`, `lives_cata.js`.
  - Checks and reports: `coherence.js`, `audit.js`, `variety.js`, `worldstats.js`, `watch_report.js`, `run_recipe.js`.
- Outside this folder:
- `chronicle/`: the exporters and quest tools (export_history.js joins the histories into one world; export_game.js cuts a province for Gahturiyu Roads). Reads output files only.
- Outside this folder: `tools/history/game/`, the Sellswords source, which builds its bundles from this folder.

## Target
- `worldmap/`: unchanged in role.
- `peoplesim/`
  - `sim.js`: the engine only (world, people, the record, plans, the season loop). File output moves to a small run script.
  - `helpers.js`: the shared answers (decision 0008). Loaded before any module.
  - `modules.json` (or a list in sim.js): the order modules run in, with a reason per entry. Module files get plain names.
  - `goals_*.js` → modules: each uses helpers and its own dice, scans new facts with a cursor, and states what it reads and writes in its header.
  - words, life goals, checks: as today.
- `chronicle/`: as today, with one shared file for its dice and name helpers.
- `tools/history/`: the Sellswords game only. Its build reads the generator from `tools/worldgen/peoplesim`.

## Who may talk to whom
```
worldmap ──writes world300_N.json──▶ peoplesim ──writes out/*.json──▶ chronicle, games
             (reads knobs.js only)       ▲
                                   Sellswords bundles peoplesim's files
```
- `peoplesim` never requires anything from `chronicle`, the games, or `tools/history`.
- `worldmap` requires nothing from `peoplesim` except `knobs.js`.
- `chronicle` and the games read output files; they never require module code.
- Inside `peoplesim`, modules talk through `helpers.js`, `HOOKS`, `EXT` and the record; a module never reads another module's private variables.

## Reserved
- Feeding more games (likely): the export format games read is documented in `docs/` once a second game reads it. No game code goes in the generator.
