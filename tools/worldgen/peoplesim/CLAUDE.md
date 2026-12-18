# peoplesim/
Years 300–450, person by person: the engine (sim.js), the goal modules that add each layer of the world, the word tables, and the checks.

## May use
- `../worldmap/out/world300_N.json` (through broad_world.js), its own files.

## Must not
- Require anything from chronicle exporters, the games or tools/history.
- Read or write files or start programs from inside a module (the browser runs this code).

## Key files
- `sim.js`: engine. New behaviour goes in a module, not here (decision 0002).
- `goals_*.js`: modules, run inside sim.js in file-name order today. Don't rename them until cleanup task 9.
- `words.js`, `words_more.js`: one plain line per verb. `data.js`: everything that differs between peoples. `knobs.js`: sliders, multipliers where 1 = normal.
- `coherence.js`: things that must never happen. `audit.js`: many worlds, with targets Laz set.

## Writing a module
- Header comment: what it does, what it reads and writes, its dice, and "Runs after: <module>" if order matters.
- Own dice: `let xs = SEED * <prime> + <n>; const xr = () => ((xs = (xs * 16807) % 2147483647) / 2147483647);` with a prime no other module uses.
- Find new facts with a cursor kept on the world, not by filtering the whole history each season.
- Need another module's result? Read it through `EXT` or the record, never its private variables.
- Wrapping `fact()` is allowed only to add fields or follow-on facts; say so in the header.

- Modules that still use the engine's shared `rnd` (any change elsewhere reshuffles them): goals_0 to goals_9zy, and the 9zz modules w, x, x2, y, yz. All other 9zz modules have their own dice (cleanup task 11).

## Lessons
- A `//` comment after code on a joined line cut the rest of the line silently, more than once. Use `/* */`.
- Float32 arrays in path-finding skipped nodes; use Float64.
- Facts' `publicIn` is a Set during the run.
- A `const` or `let` inside an eval'd module stays inside it; share through `EXT` or `HELP`, never a top-level name.
- Death doesn't clear `spouse` today; "married" means the spouse is alive (cleanup task 6).
