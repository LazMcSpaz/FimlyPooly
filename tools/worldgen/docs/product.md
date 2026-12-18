# Gahturiyu world generator

## What it is
A program that makes a whole island's history from a seed number: the map, 450 years of peoples, houses, towns, wars, faiths, beasts and cataclysms, and the state of the world at the end (grudges, motives, who holds what). It records history; it doesn't play the game.

## Who it's for
Laz and his games (Sellswords of Gahturiyu, Gahturiyu Roads, later the Bannerlord mod and the 3D RPG) · Runs on: any computer with Node.js; Sellswords runs it in the phone browser.

## The core loop
People act on their own goals, and what they do is written down as a coded record that becomes readable history. Every outcome has a cause in the world; nothing is set to match an example.

## Version 1 (minimum worth using)
- A believable, varied history for any seed, with no contradictions (the coherence check passes).
- The present-day world that games read: towns, houses, people, grudges, ruins, beasts, guilds.
- Sliders that tilt a world (more crime, more magic, the Overgrowth wins).

## Never
- Gameplay rules inside the generator. Those belong in the games.
- Real-world animals or crops (the island has its own: Ridgehound, Hardgrain and the rest).
- Outcomes forced to fit an example or a target, such as nudging an empire into being. Let the dice fall.
- Invented past beyond small details: a reason may add a small local detail ("their ladders were too short"), but never a person, place or event the record doesn't hold.

## What has gone wrong before
- Fixes felt like duct tape: each new piece wrote its own version of shared jobs (who is married, who holds a town, what happened here lately), so a fix in one place didn't reach the others. The standards in the root CLAUDE.md exist to stop this.

## Inspirations
- Morrowind and Kenshi: a lived-in world with its own history.

## Works with
- Sellswords of Gahturiyu: bundles the sim into the browser game; each new generator ships as a new bundle so old saves still replay.
- Gahturiyu Roads: chronicle exporters read the generator's output files.
- The Project docs (canon names, races, cultures).

## Future directions
| Direction | Status | What it means for the structure |
|---|---|---|
| Feeding more games (Bannerlord mod, 3D RPG) | likely | one documented export format games read; no game code in the generator |
| Bigger worlds (Bannerlord-scale counts) | maybe | no step may scan the whole history every season |
| Other islands or a mainland | maybe | island-specific data stays in data files, not in module code |
| Players editing worlds (mods) | maybe | nothing in the design rules it out |

Revisit this table whenever a feature seems to push the project in a new direction.
