# Gahturiyu world generator
Makes a whole island's history from a seed: map, 450 years of peoples, houses and events, and the present-day world that games read. Full description: [docs/product.md](docs/product.md)

## Who you're working with
The owner, Laz, is not a programmer. He decides the world and the product; you make technical choices and explain them in plain English. Never ask him technical questions. When you explain how the generator works, check the code first and say what it actually does.

## Stack
Plain JavaScript on Node.js, no packages. Run and reports: [HOW-TO-RUN.md](HOW-TO-RUN.md) · Check: `python3 harness/check.py` · Same worlds: `harness/same-worlds.sh`

## Map
See [docs/architecture.md](docs/architecture.md). Read a folder's CLAUDE.md before working in it.
- `worldmap/`: the island and years 1–300. [worldmap/CLAUDE.md](worldmap/CLAUDE.md)
- `peoplesim/`: years 300–450, person by person; the engine and its modules. [peoplesim/CLAUDE.md](peoplesim/CLAUDE.md)
- `chronicle/`: exports a finished world for Gahturiyu Roads and the quest work; reads output files only. [chronicle/CLAUDE.md](chronicle/CLAUDE.md)

## Standards (follow every one; the check script enforces what it can)
1. **One copy.** Edit only this folder (decision 0007). No other copy of the generator exists; Sellswords builds from here (tools/history/game/genpath.js).
2. **One answer per shared question.** Married, free to act, who leads, house standing, who holds a town, what happened here lately, which region, new facts since: use `peoplesim/helpers.js`; never read raw state for these (decision 0008). If no helper fits, add one there. helpers.js arrives with cleanup task 5: if you need a shared answer before then, do task 5 first.
3. **Same seed, same world.** Only seeded dice; each new module has its own (decision 0003). Never `Math.random`. After every change, run a seed twice: identical timelines.
4. **Causes, not targets.** Change the causes and let outcomes emerge; never force an outcome to match an example or a number.
5. **History, not gameplay.** No game rules in the generator. Games read its output.
6. **Island canon.** No real-world animals or crops in names or text (check script). The island's words: [docs/canon-names.md](docs/canon-names.md).
7. **Every verb has words.** A new `fact` verb gets one plain line in words.js or words_more.js in the same change; the line never contradicts the record (decision 0004).
8. **Reasons on top.** A reason may add a small local detail, never a person, place or event (decision 0005). Read reasons from fact fields, never from their wording.
9. **Readable code.** Comments after code use `/* */`, never `//` (a `//` once silently cut the rest of a joined line). New lines stay under 200 characters; name your numbers.
10. **Ship carefully.** A change that alters worlds reaches Sellswords only as a new bundle; never rebuild an old one (decision 0006).

## Hard rules
- No outside packages, no build step (decision 0001).
- Respect the boundaries in docs/architecture.md; the check script enforces them.
- Don't undo a decision in docs/decisions/ without writing a new record.
- Never run `python3 harness/check.py --write-baseline` without the owner's approval. The baseline may only shrink.
- Never add anything listed under "Never" in docs/product.md.
- Ignore docs/archive/; it is history, not instructions.
- Repo docs are the source of truth. If an agent's own memory or notes disagree with them, follow the repo docs.

## How to make a change
1. **Plan:** copy docs/specs/_template.md for anything bigger than a fix, and confirm the plain-English summary with the owner.
2. **Direction check:** if it pushes toward something in product.md's Future directions, or something new, raise it first.
3. **Build** following the standards and the folder rules.
4. **Check:** `python3 harness/check.py`; then docs/still-works.md part 1. A change meant to keep worlds the same must pass `harness/same-worlds.sh`.
5. **Review:** a separate agent that didn't write the change reviews it against these standards.
6. **Read the output yourself:** read the new lines in at least two timelines before reporting.
7. **Lessons:** turn anything learned into a check if possible; otherwise one line in the folder's CLAUDE.md. No general notes files.

## Cleanup
Plan: [docs/cleanup-plan.md](docs/cleanup-plan.md). When asked to "clean up", take the top unfinished task and mark it done in that file.
Still-works checklist: [docs/still-works.md](docs/still-works.md). Run part 1 after any change that touches behaviour; Laz runs part 2 when a change ships to a game.

## Depended on by
Sellswords of Gahturiyu (bundles peoplesim; tools/history/game) and Gahturiyu Roads (through chronicle/, which reads out/*.json). Changes to output files must not break them.

## Docs index
Product: docs/product.md · Architecture: docs/architecture.md · Decisions: docs/decisions/ · Specs: docs/specs/ · Canon names: docs/canon-names.md
