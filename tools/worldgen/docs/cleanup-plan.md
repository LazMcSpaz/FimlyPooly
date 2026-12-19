# Cleanup plan

Take the top unfinished task. One task per session; the project must work at the end of each. Mark a task done by adding "Done: <date>, <commit>" under it.

Commit each finished task to the FimlyPooly repo (tools/worldgen lives inside it) with the task number in the message.

Two kinds of task:
- **Same-world tasks** change how the code is written, not what it does. Verify: run `harness/same-worlds.sh --save` before you start and `harness/same-worlds.sh` after; seeds 1–8 must be byte-identical.
- **World-changing tasks** fix behaviour. Verify: `node audit.js 1 24 --noexport` in peoplesim shows no new coherence problems, read the new lines in two timelines, and add a line under "Waiting for the next Sellswords bundle" at the bottom of this file (decision 0006).
- docs/still-works.md part 1 (seeds 3, 4, 8) is the quick check for every change; the 24-seed audit is the fuller one for world-changing tasks.

Since task 2 there is one copy of the generator: this folder. In the cloud workspace, /home/claude/peoplesim and /home/claude/worldmap are links to it; /home/claude/chronicle is a link to chronicle/ since task 3.

## 1. Delete dead experiments (world-changing, text only)
Why (plain English): old drafts sit next to live files and confuse anyone reading the folder.
Risk: low
Touches: peoplesim/v1/, worldmap/arcs*.js, worldmap/broad_v2.js, HOW-TO-RUN.md notes; also the two real-world words left in broad.js text (a quarrel "over cattle", "the bones of a gull")
Done when: the files are gone (git keeps them), broad.js uses island words, and nothing breaks.
Verify: harness/check.py + still-works steps 1–4
Done: 2026-12-18, f87f492

## 2. One working copy
Why (plain English): five copies of the generator exist and already differ (decision 0007).
Risk: medium
Touches: tools/history (generator files), tools/history/game/build.js and its bot/sweep scripts, the outside working folders, HOW-TO-RUN.md
Done when: tools/history holds no generator files; the game's build reads tools/worldgen/peoplesim; agents work in the repo.
Verify: still-works steps 1–7; the game's bundle builds and the bot sweep replays identically
Done: 2026-12-18, 53254c2. The flat copy was deleted; the game builds from here and its bundle matches one built the old way apart from file-path labels; a bot sweep on that bundle replays identically. The game itself still has two copies (tools/history/game and a working folder outside the repo); that is the game's own cleanup, not this plan's.

## 3. Move the chronicle exporters in
Why (plain English): the exporters' paths only work from a folder outside the repo, and three scripts point at fixed folders on one machine.
Risk: medium
Touches: new tools/worldgen/chronicle/, tools/history exporters, export_history.js, audit_steads.js, batch_quests.sh
Done when: `node chronicle/export_history.js 3` works from a fresh clone; no /home/claude paths remain.
Verify: harness/check.py; export seed 3 and compare with the last export
Done: 2026-12-18, b3ade11. Exporters moved to chronicle/; seed 3's world export, province export and history quests are byte-identical to the run from the old layout.

## 4. Fix the known small bugs that don't change worlds
Why (plain English): the end-state file reports every person as alive and without a house; kill() queues the dead twice.
Risk: low
Touches: sim.js (state export p.fac/p.dead, kill)
Done when: state_N.json shows correct faction and alive fields.
Verify: same-worlds (timelines identical)
Done: 2026-12-18, c017d50. The state file now lists each person's faction (`fac` was missing); `alive` was already right for the people it lists. kill() queues the dead once. kill() still skips noteDeath on purpose: adding it would add a second 'died' line for every killing and change worlds, so it stays a decision for task 6/7.

## 5. Add helpers.js (no behaviour change)
Why (plain English): the place every shared question gets answered (decision 0008).
Risk: low
Touches: new peoplesim/helpers.js, sim.js (load it before modules), the browser bundle's file list
Done when: helpers exist and are loaded; nothing uses them yet.
Verify: same-worlds
Done: 2026-12-18, 289dd5b. peoplesim/helpers.js answers married, alive, spouse, leader, standing, town holder, a house's towns, region, facts at a place, new-fact cursor and module dice; sim.js keeps it as HELP before the modules; Sellswords' build.js bundles it. Checked against reference answers on seeds 3 and 8 (about 50 living widowed per world, whom task 6 frees). Lesson: a name declared inside eval stays inside it, so helpers.js is one expression.

## 6. Marriage, one answer everywhere
Why (plain English): the widowed count as married in most code, so they never remarry.
Risk: medium (world-changing)
Touches: sim.js, goals_1, 2, 3, 4, 7, m, x, y, zzzz, lives
Done when: every "married?" goes through the helper; no raw spouse checks remain in the baseline.
Verify: coherence 1–24; read remarriages in three timelines
Done: 2026-12-18, d6d0690. 31 single checks and 9 married checks use HELP.married. Seed 3: living widowed at the end 53 → 18, married 102 → 160; no bigamy (checked inside the run, since coherence can't see people dead over 80 years). Uncovered: a landless house left with only small children made a toddler its leader (seed 11, a 2-year-old founded a town); such a house now waits, leaderless and idle, until a child grows up.

## 7. Leaders, standing houses and held towns, one answer each
Why (plain English): about 40 places read a dead leader as still leading; "is this house standing" has four meanings; "who holds this town" eight.
Risk: medium (world-changing)
Touches: goals_1 … 9 and the 9zz modules that define their own versions
Done when: the check script finds no raw leader reads and no local town-held helpers.
Verify: coherence 1–24
Done: 2026-12-18, 322ae79. 89 raw leader reads use HELP.leaderOf; the held-and-not-swallowed town lists use HELP.liveTowns (new check rule raw-live-towns). Worlds identical on seeds 1–8: every death already clears the leader seat, so no module was reading a dead leader. "Is this house standing" stays `!f.gone` everywhere (one meaning in practice).

## 8. Recent facts, regions and new-fact cursors, one answer each
Why (plain English): about twelve copies of "what happened here lately", six of "which region", five ways of finding new facts; some scan the whole history every season, which gets slow as worlds grow.
Risk: medium
Touches: most 9zz modules
Done when: modules use the helpers; no `W.facts.filter` over the whole history inside a season hook.
Verify: same-worlds where the meaning is unchanged; coherence 1–24 otherwise; time seed 44 to year 400
Done: 2026-12-18, 3a4b266. HELP.recent (scans back from the newest fact and stops at the year limit) replaces five local copies and the bounded whole-history scans in workings, watch and risen; HELP.regionOf replaces six local copies (check rule local-region). Coherence now checks the record stays in year order, which recent() relies on. Same worlds on seeds 1–8; seed 44 to year 400 runs 35 s → 31 s. Left alone: modules that already keep a running position in the record (legends, villains, relics, sieges, law, faith, knowhow, memory) and searches over all history by nature (who ever did X).

## 9. Explicit module order
Why (plain English): run order is set by file names nobody can read (9zzzz); some modules secretly depend on others.
Risk: medium
Touches: sim.js loader, the bundle's file list, every goals_ file name
Done when: one list says which module runs when and why; files have plain names; no module depends on another's file name.
Verify: same-worlds
Done: 2026-12-19, 0016a0e. `peoplesim/order.js` lists the 48 modules in run order with a line each; files renamed to plain names (goals_9zzh7_sieges.js → goals_sieges.js; the second faith module is goals_beliefs.js); references and baseline entries renamed with them (same problems, same counts). The check script fails on a module missing from the list. Same worlds on seeds 1–8; the Sellswords bundle builds and boots.

## 10. Fix the behaviour bugs found in the survey
Why (plain English): spawnBeast drops its "from the zone" switch; a scattered host keeps its towns and offices; the siege tale reads the reason's wording instead of its data.
Risk: medium (world-changing)
Touches: goals_beasts.js, goals_hosts.js, goals_reasons.js, goals_sieges.js
Note: the siege module picks how a siege went from the reasons layer's `r2`, so the history now changes if the reasons layer is off. That breaks decision 0005. The siege module must work out its own true causes from the world.
Done when: each bug has a fix and a coherence rule that would catch it; a switch (`NOREASONS=1`) turns the reasons layer off, and seeds 1–8 give the same history with and without it.
Verify: coherence 1–24
Done: 2026-12-18, be90d7f.
- spawnBeast: a second definition in goals_beasts.js replaced the first and dropped "from the zone"; removed. Check script now fails on an EXT hook defined twice in one file. 23 beasts across seeds 1–24 now say they came out of the zone.
- Scattered host (a landless host, so it never had towns to hand over): every member's offices end with it, and its seat and council are emptied. Coherence also checks no town is ever held by a gone house.
- Siege tales: the true cause comes from HELP.siegeCause, which the reasons layer also uses for its text; nothing reads the reasons layer's words any more.
- `NOREASONS=1` turns the reasons layer off; harness/no-reasons.sh shows seeds 1–8 give the same history either way.
- Sieges need big armies (Laz, 2026-12-19: sieges are big deals that need big armies, but shouldn't vanish): a house lays siege only when its army is at least 0.8 of the town's defence and walls (SIEGE_MIN, sim.js); weaker houses don't try. Seeds 1–12: sieges 284 → 174 (failed 143 → 64, taken 141 → 110), about one per world every ten years.
- Siege terms (2026-12-19): the war module sacked every taken town before the tale chose how it fell, and a sacked town ruled out terms, so terms came up in 1 of 335. The war module now decides first whether a town yields on terms (likelier when its lord has other towns and the besiegers far outnumber it); a town that yields pays a small fee and is not sacked, and the tale reads that. Seeds 1–12, towns taken: stormed 94, terms 27, betrayed 17, starved 3.

## 10b. Guilds: independent rivals and an optional specialty (Sellswords plan step 3)
Why (plain English): Laz (2026-12-17): rival sword companies, mages' guilds or syndicates needn't be breakaways; two can spring up in different parts of the island to fill a need. A guild may gain a specialty through its history (for example caravan protection) and feud when it moves into another's work, but needn't. Today every rival is a breakaway (`origin: 'split'`, broad.js) and no guild has a specialty.
Risk: medium (world-changing; ships with tasks 6, 7, 8, 10 so worlds shift once)
Touches: worldmap/broad.js (founding), peoplesim/goals_guilds.js (contracts, clashes), words.js, sim.js state export
Rules: causes, not targets (standard 4): a second guild founds where the first has no hall and there is unmet work; a specialty comes from the work a guild actually took; feuds come from moving into a rival's work. History and state only: no ranks, perks or job rules (standard 5). Record what the games need: each guild's region, origin (split or independent), specialty if any, and its feuds, in the state file.
Done when: across seeds 1–24 some worlds have independent rivals, some have breakaways, some have none; some guilds have a specialty and some don't; every feud has a recorded cause.
Verify: coherence 1–24; read the guild lines in three timelines
Done: 2026-12-18, 0376806.
- broad.js: `guildRegional` founds a second sword company or mages' guild at a big town no hall of the first serves within 50 miles (REACH), when there is work: its holder feuding with a neighbour (a grievance of 2 or more) for swords, a school or neutral town for magic. Breakaways (`guildSchism`) stay.
- Contracts carry a job key; a guild's work is counted and a specialty forms (in the broad history) when one kind of job is at least 3 contracts and half its work; that work then comes to it twice as often, in the broad history and in the sim's contracts. A sim breakaway starts with no specialty.
- `feud(a, b, cause, town)`: split, halls (opened a hall where another already keeps one within reach), work (took the work another is known for, on its ground), streets (syndicates). The first feud becomes the standing rivalry (`rivalOf`).
- State file guilds carry how (first, another, independent, split), origin, specialty and feuds.
- Seeds 1–24: independent rival in 5 worlds, breakaway in 12, neither in 9; 6 guilds with a specialty; feuds by cause: split 14, halls 10, streets 6, work 0 (work feuds need two guilds where one has a specialty; rare).
- Independent review fixed: a leaderless house could crash the watcher's forgiveness step (task 6); the host fix in task 10 was in the landless branch; council offices of a scattered host; NOREASONS=0 no longer counts as on.
- Found while testing: the chronicle export crashed when the place-name program is missing (sites had no name); unnamed sites now get a placeholder.

## 11. Every module rolls its own dice
Why (plain English): older modules share the engine's dice, so any change anywhere reshuffles them (decision 0003).
Risk: medium (world-changing, once)
Touches: goals_1 … 9 that use rnd, w, x, x2, y, yz
Done when: only sim.js calls rnd.
Verify: coherence 1–24; then same-seed-twice
Done: 2026-12-19, 67db2f6. The 18 modules that used the engine's dice each got `const rnd = HELP.dice(<prime>, 1)`; the check script fails on a module that rolls the engine's dice. Coherence 1–24 clean except 2 known 'left but stayed'; same seed twice identical.

## 12. Readable files
Why (plain English): lines up to 1,061 characters, comments after code that have twice silently cut code, and files over 400 lines.
Risk: high (big diffs), but same-world
Touches: sim.js, broad.js, words_more.js, the longest modules
Done when: the check script's line-length and comment rules pass with a smaller baseline.
Verify: same-worlds
Done: 2026-12-19, 968c88b. harness/reflow.py (reads the code as code: strings, templates, regexes and comments are never touched) broke long lines after `; ` or `, ` or before `&&`/`||`, and turned `//` comments after code into `/* */`. Lines over 200 characters: 2,967 → 712 (the rest are long text or data with no safe break); comments after code: 284 → 1. Files that would have grown past 400 lines got only the comment fix. Same worlds on seeds 1–8; all chronicle exports of seeds 3 and 4 byte-identical; the Sellswords bundle builds and boots.

## 13. A check that every verb has words
Why (plain English): a new verb without a line in words.js prints nothing or a raw code.
Risk: low
Touches: harness/check.py or a new check script
Done when: the check fails on a verb with no text.
Verify: harness/check.py
Done: 2026-12-19, 77ca0ee. check.py rule 11 fails on any verb a module writes that has no entry in words.js or words_more.js (shown failing on a test verb). Ten verbs had none (affair, buriedEvidence, forgery, guarded, joinedGuild, joinedOrder, orderHides, orderPlaced, orderSteers, sheltered); each now has a plain line, except joinedGuild, which is kept out of the timeline on purpose (about 100 a world).

## 14. Island words in the chronicle exporters
Why (plain English): the exporters' text (small places, steadings, people, quests) still uses real-world animals and crops: cattle, sheep, wolves, dogs, gulls, foxes, owls, barley, rye, flax, vines.
Risk: low (changes export text for Gahturiyu Roads)
Touches: chronicle/placestates.js, steadings.js, storyteller.js, narrative_quests.js, deephistory.js, people.js, export_history.js
Done when: the check script finds no real-world words in chronicle/ (export_history.js's own replacement code for "gull" can stay, marked as allowed).
Verify: export seed 3; read the changed lines
Done: 2026-12-19, 482f10c. Island words in placestates, steadings, people, storyteller, narrative_quests, deephistory and broad.js (Ridgehounds, Tufters, Grumblers, Mossbacks, Skreel, Slinkit, Duskwing, Hardgrain, Bluestem, Stonebean, Firepod rows); bird and beast names without an island word (lark, wheatear, otter, tern, wildcat) replaced too. Name meanings in both canon name files said "gull" (10 names): now "Skreel". A line marked `canon-ok` (export_history's own replacement code) passes the word check. Seed 3's history and province exports have no real-world animal or crop words.

## 15. One copy of the exporters' shared pieces
Why (plain English): the same dice, `hash`, `slug` and `pick` are pasted into many chronicle files, and the `slug` versions turn names into different keys.
Risk: medium
Touches: chronicle/*.js, a new chronicle/shared.js
Done when: one shared file; exports of seeds 3 and 4 unchanged except where a `slug` disagreement was a bug (note each).
Verify: export seeds 3 and 4 before and after
Done: 2026-12-19, 44bbde8. chronicle/shared.js holds slugPlace, slugKey, slugLine, hash31, hashFnv and pickBy; six files use it. The slugs disagree on purpose (they key different things) and no ids collided in seeds 3 or 4, so none was a bug. World, province, quest, story-seed and job-scene exports of seeds 3 and 4 are byte-identical before and after. Seeded dice stay per file (separate streams).

## Waiting for the next Sellswords bundle
- 2026-12-18 siege tales, named dead, captives, battlefields (commit 79b727c) and the affair/crop fixes.
- 2026-12-18 cleanup batch: widows remarry and child-only houses wait (task 6); host towns, zone beasts, siege causes (task 10); guilds with independent rivals, specialties and feuds (task 10b).
