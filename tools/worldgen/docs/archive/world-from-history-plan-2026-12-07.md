# People sim: a new world each seed, made by its history (plan, 2026-12-07)

Laz: the canon island isn't required, and the history should make the places and the factions. At the moment every seed reuses the same five factions, the same eight towns and the same names.

## Laz's decisions (voice, 2026-12-07)
- **The island stays the canon map.** Its useful ground is marked by a script: ore at the mountain foot, fertile valleys, open grain plains, fishing grounds, timber, quarry stone, upland grazing, salt marsh, harbours and river crossings. Settlements are placed by that ground.
- **The Roduro are native.** At the start there are 2 to 5 Roduro groups, each with one main settlement and 1 or 2 minor ones.
- **The Horaro are there from the start too.**
  - Some live bound to a Roduro group, sharing its harbour.
  - 1 or 2 groups are mainly Horaro and hold their own stretch of coast.
- **The start is relative peace, never war.** A few small old quarrels are dealt out at random: a moved boundary stone, a bad marriage, an old debt, a contested fishing ground, a duel death called murder. Each one only sets a grievance.
- **The Qotiro trickle in a little at a time**, as mercenaries, traders, shipwrecked crews or exiles, as households rather than a faction.
  - They can lead to events, such as a Roduro group hiring the newcomers' warriors for a quarrel. That is one possibility among many, never a set step.
- **The Ṭaḍoro arrive in small numbers but matter more.** They organise, teach, keep records and spread learning.
- **The broad history is built from a bank of hand-written events**, each with a likelihood and prerequisites. They form the backbone the detailed sim grows from.
- **Everything the broad history makes carries into the detailed sim:** grudges, customs, holy days, debts, place names, stories.
- **It must feel lived in, not one note.** Fighting is a small share of the bank. The rest:
  - customs born (festivals, mourning rites, taboos);
  - knowledge spreading (writing, stone-growing, boat designs);
  - places changing (markets at crossings, shrines, mines opened and worked out);
  - bonds (marriages between peoples, old friendships, adoptions);
  - losses remembered for generations (plague, sinkings, hard winters).
- **The Ṭaḍoro's arrival brings changes, each as an event:** written records and contracts, shared coin, arbiters, schools in the bigger towns.
- **A light touch of euhemerism (Laz: one part among many, not a focus).**
  - Now and then, a very influential early figure's story grows over generations until they're honoured almost as a demigod.
  - The gods themselves are real. The log keeps who the figure really was.

## Plan
1. **The land comes from the map generator** we already built (mapgen.js). Each seed gives its own island: coasts, rivers, hills, good and poor land, and a calamity zone in some worlds.
2. **The peoples arrive; factions aren't handed out.** The four peoples stay canon (Roduro, Qotiro, Horaro, Ṭaḍoro). The order they come in, where they land and how many come varies by seed.
   - A deep-history pass runs at low detail (decades per step, no named people) before the year-by-year sim starts. Peoples land, settle the best ground they can reach, grow, and found daughter towns along rivers and coasts.
   - Groups split when they grow too far apart or quarrel, and the weaker side moves off and becomes a new faction.
   - That pass ends with the factions, towns and old grudges the detailed sim starts from. Its biggest events become the "before the record" section of the front page.
3. **Places are founded by events.**
   - Towns are founded during the history, and their names come from what happened there: a ford where a battle was fought, a hill where a hero is buried, a well dug in a famine.
   - Towns can be abandoned, burned, swallowed or refounded. A ruin keeps its history, so the dungeon and roads games can use it.
4. **Faction names come from their people's naming customs and their own past.** For example:
   - Roduro councils named for their founding houses or their seat (the Houses of Reedbeck);
   - Qotiro bands named for the priestess who led them or the omen they followed;
   - Horaro Leagues named for their waters;
   - Ṭaḍoro Colleges named for their founding teacher or their records.
   - Names are checked against a list of ones that don't roll off the tongue, and against each other.
5. **The people sim then runs on that world exactly as now.** All goals, legends, beasts, relics and both layers stay; nothing in them depends on the old names.
6. **For the games, the output adds:**
   - every place with its founding, holders, ruins and the events there;
   - every faction with its origin story.

## Checks
- Ten seeds give ten different maps, faction sets and town lists.
- No two factions in one world share a name pattern.
- Every town on the front page has a founding line.
- The independent reviewer reads two worlds before Laz sees them.

## Built (2026-12-07)
- **Broad history** (`worldmap/broad.js`): the first 300 years of the canon island.
  - About 45 everyday events, threads that later events pick up, and 20 lesson stories.
  - Each story runs over generations with named people, a turning point and a cost.
  - People carry across stories.
  - Output: `out/broad_<seed>.md` and `out/world300_<seed>.json`.
- **Bridge** (`peoplesim/broad_world.js`): run `BROAD=1 node sim.js <seed>`.
  - Year 300's groups become factions with their own houses, and towns become places.
    - Land quality comes from each town's resource; walls from seats and halls; coast and habitat from the map.
    - Neighbours are worked out from distance.
  - Grudges and trust carry over. Standing ties form only between neighbours on speaking terms.
  - A Ṭaḍoro college forms where they had schools, and market towns go under the nearest group.
  - The Last Wave lands on an empty shore in 312, and the zone border is the two places nearest the zone.
  - Open threads (unanswered killings, unpaid grain, lent heirlooms, disputed deeds) open year 300 as real wrongs.
  - Old stories return as reasons when the same sides meet, and some customs act (the sharing day, guest-right).
  - The front page opens with "Before the record".
