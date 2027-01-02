# peoplesim/
Years 300–450, person by person: the engine (sim.js), the goal modules that add each layer of the world, the word tables, and the checks.

## May use
- `../worldmap/out/world300_N.json` (through broad_world.js), its own files.

## Must not
- Require anything from chronicle exporters, the games or tools/history.
- Read or write files or start programs from inside a module (the browser runs this code).

## Key files
- `sim.js`: engine. New behaviour goes in a module, not here (decision 0002).
- `goals_*.js`: modules, run inside sim.js in the order `order.js` lists. A new module must be added to order.js (the check script fails otherwise).
- `helpers.js`: one shared answer per shared question (decision 0008).
- `words.js`, `words_more.js`: one plain line per verb. `data.js`: everything that differs between peoples. `knobs.js`: sliders, multipliers where 1 = normal.
- `names.js`: the name a person had at the time of a fact. `chains.js`: tells a chain of linked facts as a story; says only what the record holds.
- `causes.js`: runs once the history is over and links events to the earlier event the record already ties them to (`cause`, `linked`: because or after). No match, no link.
- `goals_wants.js`: runs wants: a reason from someone's own life, several ways to get it, a failed try changes the next. The wants are data (`wants_*.js`), their sentences are in `wants_words.js`.
- `made.js`: puts one magical thing or place together from parts (`made_data.js`: forms, qualities, strength, costs, whose essence is in it); samples with `harness/made_sample.js`. In histories: `wants_made.js` (getting one), `goals_made.js` (what it does). The rest is listed in docs/specs/stories-4-magic.md. After any change here run `node ../harness/made_check.js <seed>`: it finds things that break the rules they state.
- Workings (magic people ask for): one row each in `workings_*.js`, read by `wants_magic.js`. A new working is a new row there: who would want it, the ordinary way they try first, what it changes, how it goes wrong, who pays, and its sentences. What a row may ask of the world is in `magic_kit.js`; if it needs something new, add it there.
- `goals_marks.js`: lasting marks on people ("can't sleep"). The name and the effect of each mark live there and nowhere else. `workings_jobs.js`: what towns hire mages for. `contracts_data.js`: what one house hires them to do to another. `wonders_data.js`: rare things with no cause; never give one.
- `coherence.js`: things that must never happen. `audit.js`: many worlds, with targets Laz set.

## Writing a module
- Header comment: what it does, what it reads and writes, its dice, and "Runs after: <module>" if order matters.
- Own dice: `const xr = HELP.dice(<prime>, <n>);` (or the older `let xs = SEED * <prime> + <n>; const xr = () => ((xs = (xs * 16807) % 2147483647) / 2147483647);`) with a prime no other module uses.
- Find new facts with a cursor kept on the world, not by filtering the whole history each season.
- Need another module's result? Read it through `EXT` or the record, never its private variables.
- Wrapping `fact()` is allowed only to add fields or follow-on facts; say so in the header.

- Every module has its own dice; only sim.js uses the engine's `rnd`. A module may name its dice `rnd` locally (`const rnd = HELP.dice(<prime>, 1)`).

## Lessons
- A `//` comment after code on a joined line cut the rest of the line silently, more than once. Use `/* */`.
- Float32 arrays in path-finding skipped nodes; use Float64.
- Facts' `publicIn` is a Set during the run.
- A `const` or `let` inside an eval'd module stays inside it; share through `EXT` or `HELP`, never a top-level name.
- Death doesn't clear `spouse` today; "married" means the spouse is alive (cleanup task 6).
