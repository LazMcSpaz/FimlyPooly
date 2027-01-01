# Spec: magic (stage 4 of "Histories that read as stories")
## What it does (plain English, for the owner)
People who want something can go after it by magic. Each working has a price somebody pays and can go wrong. Some magic leaves a lasting thing or place behind.
Brief: "Gahturiyu magic for the history generator" (claude.ai artifact 1MSe7eFcXd4hdtakvJ8yK1).
## Laz's rulings, 2027-01-01
- Workings come in two groups. Everyday ones can happen several times in a world. Strange ones (taking a voice, trading faces) have no hard cap, but each time one happens that same one becomes much less likely in that world.
- Magic can make lasting things and places. No list of premade ones: they are put together from forms, qualities, strength and costs.
- Each gets a worth. A minor one draws little attention; a powerful one makes people seek it for themselves.
- Some hold the essence of a person: an ancestor, willing or not, or somebody killed for it. That gives the thing or place a character.
## Steps
1. **The maker** (`peoplesim/made.js`, `made_data.js`, `harness/made_sample.js`): done, in no history yet.
2. Lasting marks on people, places and things, each with its cause, its end and what it changes.
3. The workings as a data table, first four: question the dead, make a deed forgotten, trade an illness, kill a rival's fields.
4. The maker in the histories: a want leads to it, the price is really paid by a named person, a killing for it is a real killing, and word of it spreads. Worth and who has heard decide who comes for it. A bound person's wish can become somebody's want.
5. The rest of the brief: the other workings, the town jobs, the odds, the places.
## Done when
Each step passes docs/grading/stories.md with a fresh blind reviewer before it goes to main. Laz gets three stories to read and isn't waited on.
## Same-world or world-changing?
Step 1 changes nothing. The rest change worlds and reach Sellswords only as a new bundle.
## Standards and decisions that apply
Causes, not targets. No gameplay rules. What would let a bound person go comes from Laz's culture sheets: laid under the family house (Roduro), burned on a temple summit (Qotiro), given to the sea (Horaro), written down truthfully (Tadoro).
## Out of scope
What the things do in a game.
## State, 2027-01-01 (paused)
Step 4 is half built on the branch, not graded, not on main: a want gets a thing made (`wants_made.js`: pay a mage, alone, a willing elder, an ancestor called back, a killing); `goals_made.js` lets it act. Everything else asks one question, `EXT.madeStops(kind, ...)`: raids, sieges, killings, theft, floods, sickness, beasts; harvests ask `EXT.madeHarvest`. What each quality does is data in `made_acts.js`; a quality not listed there can't be made in a history. Not read yet: finds, calls, opens.
To fix before grading: the fact "a wounded description in the present tense", "his father his father", a cause without its own sentence (banditRaid), a thing that never does anything.
