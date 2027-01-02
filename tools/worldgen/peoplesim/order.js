/* order.js: the one list of the engine's modules, in the order they run (decision 0002).
 * sim.js loads them in this order, inside its own scope, after helpers.js. A module that needs another's
 * results must come after it here; say so in its header ("Runs after: goals_x.js"). The order below is the
 * order the modules always ran in (by their old file names), so worlds are unchanged. */
module.exports = [
  'goals_space.js', /* Distance and travel (loaded first). Places are linked by the NEIGHBOURS list; the coast links coasta */
  'goals_wealth.js', /* Batch 1 goals: wealth (24), raise standing (27 extra recipes), secure safety (23), tribute (6), */
  'goals_treasury.js', /* The treasury drains (Laz): running a people is not free. Public works every so often; relief after f */
  'goals_power.js', /* Batch 2 goals: power and seats. Keep the seat (3), secure the succession (4), overthrow a ruler (5), */
  'goals_justice.js', /* Batch 3 goals: justice and secrets. The missing recipes of avenge (8: duel by proxy, ruin them), */
  'goals_faith.js', /* Batch 4 goals: spread or defend the faith (28), get an object (29), recover something lost (30), */
  'goals_risen.js', /* Heroes and villains from the commons: ordinary people step out of the head-count when an event gives */
  'goals_beasts.js', /* Beasts and the world's calamity (epic tier, step 1). */
  'goals_legends.js', /* Legends (epic tier, step 2): renown and dread, rising to legend, and the bonds that tie legends to o */
  'goals_villains.js', /* Villain tiers (Laz, 2026-12-09): "Cataclysms caused by villains should be rare, but villains of vari */
  'goals_workings.js', /* Great workings and the company (epic tier, step 3). */
  'goals_hosts.js', /* Hosts, map changes and coalitions (epic tier, step 4). */
  'goals_guilds.js', /* Guilds (from the broad history): one sword company, one mages' guild, one or more syndicates; someti */
  'goals_relics.js', /* New relics (epic tier, step 6). Rare: a few in a whole history. */
  'goals_customs.js', /* Customs from the broad history that act in the detailed years (BROAD worlds only). */
  'goals_reasons.js', /* Layer 2: reasons. Gives a short, concrete reason to outcomes the sim decided with a dice roll */
  'goals_stocks.js', /* Stocks (2026-12-18, weak spot 4.1): salt, timber and metal are made in the towns that have them and  */
  'goals_crops.js', /* Crops (2026-12-18, weak spot 4.2): a town's fields are planted in a mix, not one "grain". Hardgrain  */
  'goals_hoards.js', /* Inheritance and hoards (2026-12-18, weak spots 6.2 and 7.2). Before this, a head's heir took half th */
  'goals_swords.js', /* Swords for hire (2026-12-18, weak spot 8.5). Before this, coin in a treasury counted as strength by  */
  'goals_war.js', /* War that costs something (2026-12-18, weak spot 8.1, first step). A siege is still decided in one th */
  'goals_sieges.js', /* Sieges and battles leave marks (2026-12-18, root 8 follow-up). Before this a siege was one throw: a  */
  'goals_herds.js', /* Herds (2026-12-18, weak spot 3.2): every town keeps real herds of Mossbacks (milk and meat), Tufters */
  'goals_land.js', /* Root 1, land (2026-12-18; weak spots 1.1, 1.2, 1.3). */
  'goals_wild.js', /* Root 3, the wild (2026-12-18; weak spots 3.1, 3.3, 3.4). */
  'goals_craft.js', /* Root 4, craft and overseas trade (2026-12-18; weak spots 4.3, 4.4). */
  'goals_peoples.js', /* Root 5, peoples (2026-12-18; weak spots 5.1, 5.2, 5.3). */
  'goals_families.js', /* Root 6, families (2026-12-18; weak spots 6.1, 6.3). */
  'goals_coin.js', /* Root 7, coin and taxes (2026-12-18; weak spots 7.1, 7.4). */
  'goals_law.js', /* Root 8, laws and unrest (2026-12-18; weak spots 8.2, 8.4). */
  'goals_beliefs.js', /* Root 9, faiths, sects and schools (2026-12-18; weak spots 9.1, 9.2, 9.3; 9.4 is in goals_faith.js) */
  'goals_magic.js', /* Root 10, magic (2026-12-18; weak spots 10.1, 10.2, 10.3). */
  'goals_cataclysm.js', /* Cataclysms (Laz, 2026-12-09): about one world in six (the cataclysm slider) suffers one great event  */
  'goals_knowhow.js', /* Root 11, know-how, upkeep and works that matter (2026-12-18; weak spots 11.1, 11.2, 11.3). */
  'goals_memory.js', /* Root 12, memory and truth (2026-12-18; weak spots 12.1, 12.2, 12.3, 12.4). */
  'goals_calamity.js', /* Great calamities (Laz, 2026-12-09): a great storm off the sea or a great shaking of the earth. Rare  */
  'goals_landmarks.js', /* Landmarks (Laz): what makes a town unlike the others. Most towns of any size get at least one over t */
  'goals_realms.js', /* Realms in the recorded history (Laz, 2026-12-09). The first centuries (worldmap/broad.js) may leave  */
  'goals_legends2.js', /* Heroes and villains v2 (Laz, 2026-12-09): what legends aim for, now that people can bend the whole w */
  'goals_works.js', /* Great works under the ground (Laz, 2026-12-09): people and factions dig and build delvings for reaso */
  'goals_domains.js', /* Domains (Laz, Dec 2026: fuller worlds). What a lord's land is made of beyond the towns, each part wi */
  'goals_keepers.js', /* Keepers (Laz, Dec 2026): who keeps each town's inn, smithy, healer's house and market, year by year. */
  'goals_world.js', /* World events in the detailed years, and everyday magic. */
  'goals_lives.js', /* Life goals engine: runs the goals defined in lives_data.js. */
  'goals_ambitions.js', /* Personal ambitions: things people want that are not about another faction. */
  'goals_marks.js', /* Lasting marks on people, towns and things (stage 4, magic), and what each one does. */
  'goals_wonders.js', /* Rare wonders: once or twice in a history, something nobody did and nothing explains. */
  'goals_contracts.js', /* What the mages' guild does when one house hires it against another: a row of the workings, with its price. */
  'goals_wants.js', /* Wants (stage 3): what people want because of their own lives, the ways they try, and who that moves next. */
  'goals_made.js', /* Magical things and places (stage 4): what they stop, what they cost, who comes for them. */
  'goals_made_use.js', /* What made things do besides stopping trouble, and what whoever is inside one of them wants. */
  'goals_made_old.js', /* Magical things and places left from before the record, each from something the first 300 years hold. */
  'goals_ripples.js', /* Ripples: things other than wrongs have consequences too. */
  'goals_change.js', /* Change over time, ties between people, and mysteries. */
  'goals_watch.js', /* The fates (also called the watchers). Their job: keep the world interesting and full of rich stories */
  'goals_hooks.js', /* Story hooks: at the end of the history, every live situation a quest could start from, not only grud */
];
