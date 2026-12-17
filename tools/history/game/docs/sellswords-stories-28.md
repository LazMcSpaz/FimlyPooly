# Sellswords: stories under rules 28

Written 17 Dec 2026. Applies to new games only (rules version 28). Older saves replay exactly as before.

## Why

Under rules 27 every story in a five-year game was the same shape (the quarrel between two houses) with the same text. Laz asked for robust, varied stories that are interesting to read and to play, and suggested breaking dialogue into smaller pieces.

## What a story is made of now

- **Shape.** The skeleton: who is in it, the chapters, the endings. There are eight shapes (below).
- **Variant.** Each shape is rolled one of two or three ways when it is cast. The opening looks the same; what is really going on differs. This is where the turn comes from.
- **Chapters.** Four kinds:
  - letter (as before): someone writes, you pick an answer;
  - job (as before): a contract on the story page;
  - **meeting** (new): someone speaks to you face to face in a town or in camp, and you answer. Some answers are skill checks;
  - wait: time passes and something happens.
- **Tale job** (new). A story job with its own stages: skill checks, free choices and fights. The story remembers what you did there, and later chapters and the ending use it. A tale can end without a fight; the result screen then says "It is done" and shows what happened.
- **Echo** (new). Some endings send something back months later: a recruit, a parcel, a riot, a letter.

## The eight shapes

| Shape | Opening | Ways it can go |
|---|---|---|
| Quarrel | Two houses you know hate each other (rules 20) | unchanged, but the first letter now varies by who writes it and cites a real wrong |
| Missing | Someone you know has lost a son or daughter on a road where outlaws were seen | ransom; the child went willingly; the outlaws already sold the child to a keep |
| The reeve | A lord hires you to guard his tithe collector at a village | the reeve steals from both; the lord ordered the double levy; the village rises |
| The wedding | Two houses end a feud with a marriage and you escort the bride | a third house attacks the carts; the bride has doubts; the dowry is disputed at the gate |
| The old place | A scholar wants a real sealed ruin opened | the roof falls on the scholar and four diggers; the builders' heirs claim what was taken; something sealed in comes out |
| Bread | A hungry town sends you a purse to buy grain from a neighbour | one short journey with three choices (price, the ford, the dealer at the gate) |
| The heirloom | A house wants a real relic back from the house that holds it | its old keeper asks for it back; the other house tells its side and makes an offer; a forger offers to make a second one |
| A man's past | One of your own swords asks for a word | the brothers of a man he killed want a blood-price; he has found the men who burned his village |

All people, places, relics, ruins, bands, keeps and villages in these are real ones from the generated world. The events are present-day; nothing invents a past event.

## Rules

- A story is cast only among people the company knows (as rules 20: paid by 2 of its people), except "A man's past", which needs a sword with at least 3 battles and the right history.
- At most 2 stories at once (unchanged).
- The picker takes the shape used least so far. A shape rests 300 days after use (the quarrel 540).
- The same lord, scholar, town, village, relic or sword is not used twice.
- If someone a story turns on dies, the story ends with a plain line saying so.
- Pay follows the work. Examples: leaving the runaway with the outlaws pays nothing until you face the parent; a bribe from the reeve replaces the lord's pay; the heirloom pays on delivery; a bride who rides off means no fee.
- Promised sums are paid in full.
- World changes are real: a wedding marries the two people in the simulation; a jailed reeve is a captive; a child who stays with outlaws or joins the company leaves home; a returned relic changes holder.

## Speech from pieces

A speaker's temper (soft, hard, wary, sharp) and how well he or she knows the company (friend, known, new, cold) pick each piece of a speech: greeting, the matter itself, what the speaker feels, the ask, thanks or anger. Job-givers outside stories also use this: the remark about your last job and the line about what is at stake are built from pieces (about 30 combinations) in place of a few fixed lines.

## Where it lives

`game/r28a.js` to `r28e.js` (the rules-28 block, put into `game.js` by `ins28.py`). Engine changes outside the block are all gated on rules 28.

## Checks run

- Old saves: rules 25 and 27 reference runs give the same digests as before.
- Rules 28, five-year bot game: replays identically; 14 stories across 8 shapes.
- Every shape and variant played 4 times with random choices on three worlds: no crashes, no broken text, a wide spread of endings.
- Two independent reviews; findings fixed.

## Known limits

- The wedding needs two houses with bad blood, both on fair terms with the company, so it is rarer in games where the company has made enemies.
- The bot picks story answers at random, so its games do not show what a careful player would see.
