# chronicle/
Turns a finished world into the files Gahturiyu Roads and the quest work read: export_history.js joins the broad history, the people sim and the authored deep history into one world; export_game.js cuts out one province; the quest tools build jobs and stories from it.

## May use
- The generator's output files: `../peoplesim/out/{log,state}_N.json`, `../worldmap/out/world300_N.json`, and `canon/` here.
- The namebridge program beside the repo for native place names (`PLACENAMES` overrides its path). Without it, placeholder names are kept.

## Must not
- Require peoplesim or worldmap code. Read their output files only.
- Change the history. These tools describe the world; they don't decide it.

## Key files
- `export_history.js` (+ towns, people, economy, quests, ruins, steadings, cataexport, domains_export, deephistory): the world export.
- `export_game.js`: one province for Gahturiyu Roads.
- `history_quests.js` (+ narrative_quests, story_quests, builder, setpieces): history jobs. `batch_quests.sh <seed>`: one seed start to finish.
- `story_seeds.js`, `storyteller.js`, `favours.js`: standalone readouts. `job_scenes.js`, `add_steads.js`: one-off patches. `quest_play.js`, `audit_steads.js`: checks.

## Lessons
- `shared.js` holds the slugs, hashes and keyed pick. Use it; don't paste new copies. Its three slugs make different keys on purpose (place ids, keep and village ids, quest line keys): changing one changes what the games look up.
- Each file's seeded dice (`R`) is its own stream with its own seed; leave them separate, or exports change.
- canon/island.json and ../worldmap/map.json are two copies of the same seed-3 island; keep them in step until one is retired.
