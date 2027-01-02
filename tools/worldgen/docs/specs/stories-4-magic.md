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
1. **The maker**: things and places put together from parts (`made.js`, `made_data.js`), and getting one (`wants_made.js`), what it does (`goals_made.js`), how it was to live with (`made_life.js`).
2. **Marks** (`goals_marks.js`): one list, each with its cause, its end and what it does.
3. **Workings** (`workings_private/rivals/kin/flight/lords/towns/trade.js`): a row each, read by one want (`wants_magic.js`). Breaking a curse, and what else people do about what was done to them, is the want `setRight`. Barring those who mean harm is the maker's "turns away" and the guild's ward.
4. **Odds**: never less than one in twelve goes wrong; practice and ground that suits the work help.
5. **Town jobs** (`workings_jobs.js`) and **what one house hires the mages to do to another** (`contracts_data.js`): every one has a price that falls on somebody with a name.
6. **Places that suit one kind of magic**: `EXT.groundSuits`. The old general bonus is gone from everyday workings.
7. **Wonders** (`wonders_data.js`): once or twice in a history, no cause given. Each people's account of it is different and none is marked as right.
## Done when
Each step passes docs/grading/stories.md with a fresh blind reviewer before it goes to main. Laz gets three stories to read and isn't waited on.
## Same-world or world-changing?
Step 1 changes nothing. The rest change worlds and reach Sellswords only as a new bundle.
## Standards and decisions that apply
Causes, not targets. No gameplay rules. What would let a bound person go comes from Laz's culture sheets: laid under the family house (Roduro), burned on a temple summit (Qotiro), given to the sea (Horaro), written down truthfully (Tadoro).
## Out of scope
What the things do in a game.
## How a working runs
want -> an ordinary try (most, not all) -> a mage, or alone -> it works or goes wrong -> the price, always -> what those it fell on want about it. The same row is less likely each time in one world (strange ones much less). Whether the mage said what it would cost is on the fact (`warned`).
## Not done
Qualities of made things not read yet: finds, calls, opens (so they aren't made in histories).
## Grading (blind, docs/grading/stories.md)
| Round | Magic | Old | Stories | Gate fails | Variety |
|---|---|---|---|---|---|
| 9, magic only | 5.8 | 3.5 | 4 of 12 | 4 of 12 | 2 |
| 10, magic only | 7.5 | 3.1 | 5 of 12 | 2 of 12 | 2 |
| 11, magic only | 8.0 | 2.3 | 8 of 12 | 2 of 12 | 1 |
| 12, with ordinary stories beside them | 8.9 | 2.1 | 6 of 9 | 1 of 9 | 2 |

Round 12 passed, just: one in nine against a bar of one in ten, and that fault (a spell done alone said to have been "paid for") was fixed afterwards, ungraded. What changed the result after round 10 was structure, not wording: a wonder now touches one person, and a made thing is kept or given up.
In round 12 the ordinary stories from stage 3 did worse than in their own round (6.1; 3 of 9 failed the gate): money handed back that was never taken, a wife "free" with nothing said, a gift spoken of as bought. Those three are fixed, ungraded.
