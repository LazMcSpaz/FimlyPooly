# Sellswords of Gahturiyu: rules 29

Published 17 December 2026. New games only. Saves from rules 28 and earlier replay exactly as before.

## What changed

### Heart (morale)

Before, heart climbed to 100 on a winning streak and stayed there. A death cost 4 heart whoever it was, so burials and feasts rarely mattered, and the game never said what heart did.

- **What heart does.** It sets how hard the company fights (stronger above 60, weaker below), how long the men hold when a fight goes badly, and below 25 men start to desert.
- **Good heart fades.** Above 60 it drifts back toward 60 as the days pass. A streak no longer holds it at 100.
- **Wins lift less when heart is already high.** A win at 90 heart is worth about a third of a win at 40.
- **Deaths cost more.** 5 heart for each man lost, plus 2 if he was level 3 or higher, plus 2 if he had fought 8 battles or more, plus 2 if he was close to others in the company. A veteran with friends costs 11.
- **Burials, feasts and rites give more**, so there is a reason to choose them.
- **Tap the heart number** to see what heart does, how much stronger or weaker the company is right now, and what moved it lately.
- **The mourning box** says how much heart the death cost.

Measured over a four-year test run: heart averaged 77 to 89 depending on the world, and sat at 95 or more between 9% and 42% of the time. Under rules 28 it sat near 100 almost always.

### Three new large stories

- **The pardon.** An outlaw chief sends word that he wants to come in. You carry his offer to the lord of the nearest town, and bring the two together. The chief may mean it, or may be planning to seize the lord at the table, or the lord may mean to hang him under truce. You can hold either side to its word, sell the chief, or warn him. Uses real outlaw bands and real lords.
- **The young heir.** The head of a house asks you to take a young kinsman on the road and make something of him. He may be brave and foolish, or may not want the life laid out for him, or someone in the hall may have paid for him to have a fall. Ends with the house's succession changed, kept, or a scandal hushed up.
- **The border watch.** A lord pays you to sit at a border keep and say whether its captain can be trusted. The captain may be loyal and starved of pay by the hall, or may be selling the keep, or his unpaid garrison may be selling it. A keep can change hands because of what you report.

### People remember earlier stories

When someone from a finished story turns up in a new one, his first words now refer to what you did before: the man you dug out of a hill, the groom you sent away, the reeve you took a bribe from.

### Five small one-off stories

Short, strange, and each happens once per game. They begin in the town you are in.

- A wager at a real landmark near the town.
- A town law that catches the company out (a thatch law, or a law about blades). Uses the town's real laws.
- A goose that has to be escorted.
- A child who hires the company for three coins to find a goat.
- A poet who wants the company in a song, and what the song says depends on the month.

Small stories do not count toward the limit of two stories at once.

### Places on the map answer when you arrive

Before, walking up to a keep, a village, an outlaw hideout or a villain's camp gave the same screen as empty country. Now each has a panel on the map and a scene of its own.

| Place | Helpful | Hostile |
|---|---|---|
| Keep or castle | Ask for an audience with the lord (work, news) | Waylay the carts that bring its dues. Count its garrison and stores for a rival house (a cunning check; the rival pays) |
| Village | Ask what troubles them. Buy bread and ale for the men (heart). Lend the men for an afternoon in the fields (standing in the town it feeds). Take a purse to break a nearby outlaw band | Take what they have (coin, and the house they tithe to hears of it) |
| Outlaw hideout | Talk. Do work for them. After two jobs, hire men from them | Send word to the town of where they are (reward). Fall on them |
| Villain's camp | Talk. Do work for him. After two jobs, swear to him | Send word to the town. Fall on him |
| Beast lair | | Hunt it |

A keep cannot be stormed. The text says so.

### Joining outlaws and villains

- They want proof first. There are three proving jobs: rob the tithe carts, burn a toll-house, or free one of their men from the town watch. Each pays a share.
- After **two** jobs they count you as theirs. An outlaw band will then hire out men to you. A villain will let you swear to him.
- While sworn, a rider brings a share each season, but only if you did work for him that season. Two idle seasons and he stops sending for you.
- Every job is known. The town's house holds it against you, and your name for mercy drops.
- You can turn on them: send word to the town, or attack. Attacking a band that trusts you costs your standing with every other band that hears of it.

### Bug fixes (apply to rules 29 games)

- Jobs to enforce a ruling said "0 coins". They now say the loser was told to make amends, and name a real sum.
- "Bribe a servant (0 coins)" on unpaid jobs now has a real cost.
- "Paid 0 coins and owe you 7,253 more" now reads "had nothing to pay with, and owe you 7,253".
- Several lines used "them" for one person, started a sentence in lower case, or read "burn a the mill".
- A lord who is held captive no longer receives you in his hall.

## What was checked

- Old saves: rules 23, 25, 26, 27 and 28 test games replay to the same result as before this work (six reference runs, all identical).
- Rules 29: four-year automated games on two worlds and three-year games on all eight worlds. No crashes, every game replays identically from its save, no broken state found by the automatic checks.
- About 200 forced play-throughs of the story shapes with random choices: no crashes, no broken text.
- Every place type walked up to and every action taken once.
- Screens photographed on a phone-sized window; 250 random taps with no page errors.
- A separate reviewer read the work before release and raised 17 points. All were fixed.

## Known gaps

- Heart does not yet affect wages, skill checks or who will join. Waiting on a ruling.
- About 30 history lines written by the world generator still use "them" or "their" for one person. They are in the generator, not the game, and need a separate pass.
- Being sworn to a villain is a first step: jobs, a seasonal share, and the cost to your name. He does not yet give orders, protect you, or draw you into his own story.
- No small stories yet for beasts or festivals.
