// Deep history: an authored spine with levers. Code assembles it; no model is used.
// Calendar: year 0 = the earliest remembered age; the present is year 450.
// The fixed familiarity set: the four peoples, magic, the gods, the empire (the Great House) and
// its capital Highcrossing, the five eras and their rough dates, and the empire's split into
// the Throne, the loyal lords and the free lords.
const Deep = (() => {
  const PRESENT = 450;
  const ERAS = [
    { id: 'E1', name: 'The Scattered Age', from: 0, to: 100 },
    { id: 'E2', name: 'The Rise of the Great House', from: 100, to: 180 },
    { id: 'E3', name: 'The High Empire', from: 180, to: 240 },
    { id: 'E4', name: 'The Breaking', from: 240, to: 280 },
    { id: 'E5', name: 'The Long Aftermath', from: 280, to: 450 },
  ];

  // ---- levers ----
  // Each option: text (inserted into its era), and ripples: what it leaves in the modern world.
  // Ripple kinds: grudge (between peoples or groups), ruin, custom, relic, faction (a seed that
  // fills a role slot), landmark, memory (how a people remembers it), weight (tilts later drives).
  const LEVERS = {
    unify: { era: 'E2', label: 'How the empire was made', options: {
      conquest: { text: 'The house of {founder} broke the hill-houses one by one in the Stone Wars, and made the island one realm by the sword. Highcrossing was raised on the ashes of the last free hill-fort at the great river crossing.',
        ripples: [
          { kind: 'grudge', between: ['old houses', 'the Throne'], text: 'The old hill-houses descend from the conquered, and have never forgotten the Stone Wars.' },
          { kind: 'ruin', text: 'Broken hill-forts of the Stone Wars, their grown stone split by siege-fire.' },
          { kind: 'custom', text: 'Breaking Day: loyalists feast on the anniversary of the last siege; old houses keep it as a day of silence.' },
          { kind: 'relic', id: 'warbanner', text: 'the War-Banner of {founder}, carried in every Stone War battle' },
          { kind: 'memory', who: 'Roduro old houses', text: 'The empire was a theft dressed as peace.' } ] },
      marriage: { text: 'The house of {founder} bound the island together through the Nine Weddings, marrying its children into every great house of the Roduro and the Horaro until there was no one left to fight. Highcrossing was built as a wedding gift at the great river crossing.',
        ripples: [
          { kind: 'grudge', between: ['passed-over houses', 'the wedded houses'], text: 'Houses left out of the Nine Weddings still call themselves cheated.' },
          { kind: 'landmark', text: 'The Wedding Hall at Highcrossing, its nine doors each carved for one house.' },
          { kind: 'custom', text: 'Betrothals are sealed with a gift of grown stone; breaking one is a blood insult.' },
          { kind: 'weight', drive: 'heir', text: 'Every great house has a claim through the Nine Weddings, so successions are always contested.' },
          { kind: 'memory', who: 'Horaro', text: 'We were wed into the empire and taught to forget we had a choice.' } ] },
      mandate: { text: 'The high priests crowned {founder} at the Founding Shrine and named the house the gods\' chosen; the hill-houses knelt to the shrine before they knelt to the crown. Highcrossing grew around the shrine at the great river crossing.',
        ripples: [
          { kind: 'faction', slot: 'religion', archetype: 'church', strength: 3, text: 'The church that crowned the first emperor still claims the right to crown, or uncrown, the next.' },
          { kind: 'landmark', text: 'The Founding Shrine, where every emperor was anointed, now half the size of its old courtyard.' },
          { kind: 'grudge', between: ['the church', 'the Throne'], text: 'Church and Throne each say the other owes it everything.' },
          { kind: 'relic', id: 'vessel', text: 'the Anointing Vessel, a bowl of living stone said to hold the gods\' assent' },
          { kind: 'memory', who: 'the faithful', text: 'The empire fell because it forgot who crowned it.' } ] },
      common_foe: { text: 'Raiders from beyond the reef burned the coasts for a generation, until the house of {founder} united the hill-houses and the Horaro sea-towns against them and drove them back into the sea. Highcrossing began as the muster-camp at the great river crossing.',
        ripples: [
          { kind: 'ruin', text: 'A chain of beacon towers along the coast, most of them now roofless.' },
          { kind: 'custom', text: 'Beacon Night: every coastal town lights a fire on the cliffs once a year, though few remember why.' },
          { kind: 'memory', who: 'Horaro', text: 'We bled first on the shore, and the Roduro took the crown.' },
          { kind: 'grudge', between: ['Horaro sea-towns', 'Roduro houses'], text: 'The sea-towns say their dead were never thanked.' },
          { kind: 'relic', id: 'reefhorn', text: 'the Reef Horn, blown to call the fleets against the raiders' } ] },
    } },
    favour: { era: 'E3', label: 'Who the High Empire favoured', options: {
      horaro: { text: 'The High Empire ruled through a Roduro throne and Horaro harbours; Horaro admirals and envoys sat at court, and the Horaro grew rich on imperial sea-lanes.',
        ripples: [
          { kind: 'faction', slot: 'old_power', archetype: 'old_houses', strength: 3,
            text: 'The old Roduro and Horaro houses stand together, proud of the age when they ruled the island side by side.' },
          { kind: 'grudge', between: ['Tadoro', 'the old houses'], text: 'The Tadoro were kept out of every office of the High Empire.' },
          { kind: 'memory', who: 'Horaro', text: 'We were the empire\'s right hand.' },
          { kind: 'landmark', text: 'Imperial harbours with Horaro stilt-quarters, now half-empty.' } ] },
      tadoro: { text: 'The High Empire ran on Tadoro scribes, surveyors and court mages; their colleges in Highcrossing kept the tax-rolls, the roads and the spells of the realm.',
        ripples: [
          { kind: 'faction', slot: 'scholarly', archetype: 'scholars', strength: 3, text: 'The Tadoro scholars\' colleges outlived the empire, and still hold its records and its secrets.' },
          { kind: 'grudge', between: ['Roduro old houses', 'Tadoro'], text: 'The old houses say Tadoro clerks bled them dry{tadoro_blame}.' },
          { kind: 'ruin', text: 'The burned college towers of Highcrossing, where imperial mages once studied.' },
          { kind: 'memory', who: 'Tadoro', text: 'We kept the empire running, and we were blamed when it stopped.' } ] },
      qotiro: { text: 'The High Empire bought its armies from across the sea: the first Qotiro came as imperial soldiers, and were paid in land and the right to take captives in the emperor\'s wars.',
        ripples: [
          { kind: 'faction', slot: 'underworld', archetype: 'slavers', strength: 2, text: 'The old imperial captive-takers became slavers who sell to any lord who pays.' },
          { kind: 'grudge', between: ['settled Qotiro', 'newer Qotiro'], text: 'Old Qotiro families earned their land in the emperor\'s wars, and resent newcomers who did not.' },
          { kind: 'ruin', text: 'Imperial legion forts with Qotiro shrines built into their walls.' },
          { kind: 'memory', who: 'Qotiro', text: 'We held the empire\'s shield, and were paid in other people\'s land.' } ] },
      none: { text: 'The High Empire was Roduro and nothing else: other peoples could trade and serve, but never sit at court or own the land they worked.',
        ripples: [
          { kind: 'faction', slot: 'old_power', archetype: 'old_houses', strength: 2, text: 'Roduro old houses still speak of the High Empire as the time when everyone knew their place.' },
          { kind: 'grudge', between: ['Horaro, Tadoro and Qotiro', 'Roduro old houses'], text: 'Three peoples share one old grievance: they built the empire and owned none of it.' },
          { kind: 'weight', drive: 'ambition', text: 'Outsiders who rise are resented; ambitious outsiders are everywhere.' },
          { kind: 'memory', who: 'Horaro', text: 'We were tenants on our own coast.' } ] },
    } },
    rule: { era: 'E3', label: 'How the empire ruled its provinces', options: {
      governors: { text: 'Each province was ruled by a governor sent from Highcrossing, with a staff of clerks and a garrison; the local houses kept their land but lost their courts.',
        seat: { kind: 'hall', what: 'the old governor\'s palace, its courtroom now the lord\'s hall' },
        ripples: [
          { kind: 'custom', text: 'Lords still sit in judgement from a raised imperial chair and call it "hearing the governor\'s bench".' },
          { kind: 'grudge', between: ['old houses', 'the lords'], text: 'The old houses say the lords are only governors\' grandchildren who forgot to go home.' },
          { kind: 'faction', slot: 'scholarly', archetype: 'scholars', strength: 2, text: 'The clerks who ran the governors\' offices became a guild that still keeps the old records, for a fee.' },
          { kind: 'landmark', text: 'Governors\' palaces in every old province capital, each with a courtroom and a cell block.' } ] },
      vassals: { text: 'The empire ruled through the great local houses: each swore fealty at an oath-stone and kept its own court, so long as tribute and soldiers came when called.',
        seat: { kind: 'hall', what: 'an old vassal house\'s hall, its oath-stone still in the floor' },
        ripples: [
          { kind: 'custom', text: 'Fealty is still sworn kneeling at an oath-stone; an oath sworn anywhere else does not count.' },
          { kind: 'weight', drive: 'ambition', text: 'Every old house remembers being half a king.' },
          { kind: 'faction', slot: 'old_power', archetype: 'old_houses', strength: 3, text: 'The old vassal houses never lost their courts, and still act like the empire\'s rightful heirs.' },
          { kind: 'landmark', text: 'Oath-stones set into the floors of the great halls, worn hollow by knees.' } ] },
      legions: { text: 'Each province was held by a legion fortress; the legate was the law, and towns grew up around the fortress gates to sell to the soldiers.',
        seat: { kind: 'fort', what: 'a legion fortress the town grew around, its parade ground now the market' },
        ripples: [
          { kind: 'custom', text: 'Titles are still military: the lord is "legate", the reeve is "centurion", and taxes are "the ration".' },
          { kind: 'ruin', text: 'Legion fortresses on every old border, some still garrisoned, most robbed for stone.' },
          { kind: 'faction', slot: 'mercenaries', archetype: 'mercenaries', strength: 3,
            text: 'When the legions went unpaid, whole cohorts became free companies that still keep their old standards.' },
          { kind: 'grudge', between: ['veterans\' villages', 'the old houses'], text: 'The old houses never accepted the veterans settled on their land.' } ] },
      abbots: { text: 'The emperors left the provinces to the church: abbots collected the tribute, judged the courts and kept the roads, in the emperor\'s name and the gods\'.',
        seat: { kind: 'shrine', what: 'an old abbey whose cloister is now the lord\'s house' },
        ripples: [
          { kind: 'custom', text: 'Every harvest a tithe-sheaf is still carried to the abbey door, even where the abbey is a ruin.' },
          { kind: 'faction', slot: 'religion', archetype: 'church', strength: 3,
            text: 'The church that once governed the provinces still owns land in every valley and says the lords are its tenants.' },
          { kind: 'ruin', text: 'Abbey-towns with roofless cloisters and tithe-barns bigger than the churches.' },
          { kind: 'grudge', between: ['the lords', 'the church'], text: 'Lords and abbots both claim the land the abbeys held.' } ] },
    } },
    build: { era: 'E3', label: 'What the empire built', options: {
      roads: { text: 'The High Empire built roads: straight, paved, measured from Highcrossing, with a waystation every day\'s ride.',
        place: { kind: 'ruin', name: 'the old waystation', what: 'An imperial waystation: stables for riding-beasts, a well, a strongroom, a milestone counting the days to Highcrossing.' },
        ripples: [ { kind: 'landmark', text: 'Imperial milestones on every old road, their distances to Highcrossing chiselled off in the Breaking.' }, { kind: 'custom',
          text: 'Travellers touch a milestone for luck and swear on the road.' }, { kind: 'ruin',
          text: 'Waystations every day\'s ride along the old roads, most of them bandit holds or shrines now.' } ] },
      stonework: { text: 'The High Empire grew fortresses: Roduro stone-tenders raised living walls along every border and coaxed them to grow a little every year.',
        place: { kind: 'fort', name: 'the grown wall', what: 'A stretch of imperial living wall, still growing untended, its gates sealed over by new stone.' },
        ripples: [ { kind: 'ruin', text: 'Imperial living walls still growing wild, swallowing gates and the roads that ran through them.' }, { kind: 'custom',
          text: 'Stone-tenders are honoured guests; a town without one fears its walls.' }, { kind: 'landmark',
          text: 'A grown-stone gatehouse that has sealed itself shut and must be cut open each spring.' } ] },
      waterworks: { text: 'The High Empire dug canals and raised stilt-harbours with Horaro engineers, so barges could carry the tribute from every valley to Highcrossing.',
        place: { kind: 'ruin', name: 'the old canal lock', what: 'An imperial canal lock, its gates rotted open, the cut silted and reeded.' },
        ripples: [ { kind: 'ruin', text: 'Silted imperial canals and drowned locks across the lowlands.' }, { kind: 'custom',
          text: 'Lock-keepers\' families still own the water rights the empire granted them.' }, { kind: 'grudge', between: ['canal families', 'upland villages'],
          text: 'The uplands say the canal families stole the rivers.' } ] },
      wardtowers: { text: 'The High Empire raised ward-towers, mage-lit beacons that kept spirits, storms and summoned things from the roads; the colleges kept them burning.',
        place: { kind: 'ruin', name: 'the dead ward-tower', what: 'An imperial ward-tower, its beacon cold, its warding still half-alive and dangerous to touch.' },
        ripples: [ { kind: 'ruin', text: 'Dead ward-towers on hilltops, some still humming, avoided after dark.' }, { kind: 'custom',
          text: 'No one builds within sight of a dead ward-tower.' }, { kind: 'weight', drive: 'mystery', text: 'Some towers wake on their own.' } ] },
    } },
    law: { era: 'E3', label: 'What imperial law demanded', options: {
      census: { text: 'Imperial law counted everyone: every household was numbered, every field measured, and every tax set by the census-rolls kept at Highcrossing.',
        ripples: [ { kind: 'custom', text: 'Old house numbers are still carved over doorways, and people give them with their names.' }, { kind: 'grudge', between: ['numbered families',
          'unnumbered newcomers'], text: 'Families with an imperial number look down on those without one.' }, { kind: 'landmark',
          text: 'Census-stones in village squares, listing households that no longer exist.' } ] },
      bondage: { text: 'Imperial law let debts be paid in labour: bonded workers built the roads and walls, wearing the bond-mark until the debt was worked off.',
        ripples: [ { kind: 'faction', slot: 'underworld', archetype: 'slavers', strength: 2,
          text: 'The old bond-brokers never stopped trading in people; they only lost the emperor\'s seal.' }, { kind: 'custom',
          text: 'A bond-mark on the wrist still shames a family for three generations.' }, { kind: 'grudge', between: ['bond-marked families', 'the lords'],
          text: 'The bond-marked remember who held their debts.' } ] },
      licensing: { text: 'Imperial law licensed every caster: mages wore the college ring, and unlicensed magic was a hanging crime.',
        ripples: [ { kind: 'custom', text: 'Mages still wear a ring or a cord to show they are sworn; a bare-handed caster is feared.' }, { kind: 'faction', slot: 'arcane',
          archetype: 'mage_guild', strength: 2, text: 'The licensing colleges survive as a guild that sells rings and the right to cast.' }, { kind: 'weight', drive: 'faith',
          text: 'Hedge-mages who never had a licence are both needed and hunted.' } ] },
      peace: { text: 'Imperial law forbade blood-feuds: every quarrel went to the emperor\'s courts, and a killing for honour was punished as murder.',
        ripples: [ { kind: 'custom', text: 'Quarrels are still brought to a duel-court, though no emperor stands behind its verdicts.' }, { kind: 'weight', drive: 'vengeance',
          text: 'Feuds frozen for two centuries were thawed by the Breaking.' }, { kind: 'grudge', between: ['old feuding families', 'one another'],
          text: 'Families have revived blood-feuds the empire stopped two hundred years ago.' } ] },
    } },
    champion: { era: 'E3', label: 'The great figure of the High Empire', options: {
      sealed: { text: 'At the empire\'s height {champion}, the court mage, reached too far; the emperor\'s order sealed {champion_them} alive beneath the capital, and the court spoke of {champion_them} no more.',
        ripples: [ { kind: 'ruin', text: 'A sealed vault under Highcrossing that no one admits exists.' }, { kind: 'memory', who: 'common folk',
          text: 'A tale of a mage who still whispers under the city.' }, { kind: 'weight', drive: 'mystery', text: 'Things are sometimes heard knocking under Highcrossing.' } ] },
      slain: { text: 'At the empire\'s height {champion}, the Shield of the Throne, won every war the emperor fought, and fell in the last of them; {champion_their} tomb became a place of pilgrimage.',
        ripples: [ { kind: 'ruin', text: 'The Shield\'s tomb, looted more than once and still visited by soldiers.' }, { kind: 'custom',
          text: 'Soldiers leave a broken blade at a shrine before their first battle.' }, { kind: 'relic', id: 'shieldblade',
          text: 'the Shield\'s sword, taken from the tomb by robbers long ago' } ] },
      vanished: { text: 'At the empire\'s height {champion}, the emperor\'s envoy and champion, rode out on a last errand and never returned; songs say {champion_they} will come back when the empire needs {champion_them} most.',
        ripples: [ { kind: 'memory', who: 'loyalists', text: 'The Returning One will come back and restore the empire.' }, { kind: 'weight', drive: 'faith',
          text: 'Every generation has a pretender claiming to be the Returning One.' }, { kind: 'landmark',
          text: 'The Last Milestone, where the champion was last seen, hung with ribbons by the hopeful.' }, { kind: 'faction', slot: 'cult', archetype: 'the_waiting', strength: 1,
          text: 'The Waiting keep the roads ready for the Returning One, and sometimes crown a pretender.' } ] },
      turned: { text: 'At the empire\'s height {champion}, the court mage and the emperor\'s closest friend, turned against the crown when refused what {champion_they} wanted; the wound {champion_they} dealt the empire never healed.',
        ripples: [ { kind: 'memory', who: 'loyalists', text: 'The empire was betrayed from within, by the one it trusted most.' }, { kind: 'weight', drive: 'betrayal',
          text: 'Trusted advisers are always suspected.' }, { kind: 'ruin', text: 'The traitor\'s tower, burned by the Throne and left standing as a warning.' }, { kind: 'faction',
          slot: 'cult', archetype: 'traitors_heirs', strength: 1, text: 'A secret circle keeps the turned champion\'s teachings and says the crown betrayed {champion_them} first.' } ] },
    } },
    calamity: { era: 'E4', label: 'What broke the empire (one threat that remains, plus 1-2 more blows)', multi: true },
    capital: { era: 'E4', label: 'What became of Highcrossing', options: {
      holds: { text: 'Highcrossing held through the Breaking, but its treasury was spent and its provinces gone; in the Gallery of Provinces the statues were taken down one by one as each province was lost.',
        ripples: [ { kind: 'landmark', text: 'The Empty Gallery at Highcrossing: rows of bare plinths, one for every lost province.' }, { kind: 'faction', slot: 'law', archetype: 'throne',
          strength: 2, text: 'The Throne still holds the capital and the old offices, and little else.' }, { kind: 'memory', who: 'Highcrossing folk',
          text: 'The city never fell, and its people say so to anyone who will listen.' } ] },
      sacked: { text: 'Highcrossing was sacked in the Breaking by {sacker} and burned for nine days; it was rebuilt smaller inside its old walls, and the scorched outer city was left to the weeds.',
        ripples: [ { kind: 'ruin', text: 'The Burnt City: the scorched outer quarters of Highcrossing, never rebuilt.' }, { kind: 'faction', slot: 'law', archetype: 'throne', strength: 1,
          text: 'The Throne rebuilt in a smaller city and never recovered its old reach.' }, { kind: 'custom', text: 'Highcrossing keeps no fires lit on the night of the sack.' } ] },
      fled: { text: 'In the Breaking the Throne fled Highcrossing for the hill-seat of {second_seat}, and the old capital was left to its own guilds and mobs; the emperors have ruled from exile ever since, claiming a city they do not hold.',
        ripples: [ { kind: 'faction', slot: 'law', archetype: 'throne', strength: 1,
          text: 'The Throne rules from {second_seat} and calls Highcrossing its capital, though it does not hold it.' }, { kind: 'grudge', between: ['Highcrossing folk', 'the Throne'],
          text: 'Highcrossing remembers being abandoned.' }, { kind: 'weight', drive: 'ambition', text: 'Whoever holds Highcrossing could claim the crown.' }, { kind: 'faction',
          slot: 'trade', archetype: 'city_guilds', strength: 2, text: 'The guilds of abandoned Highcrossing govern the old capital themselves, and answer to no emperor.' } ] },
    } },
    lost: { era: 'E4', label: 'What was lost in the Breaking', options: {
      crown: { text: 'The Stone Crown of the Great House was lost in the Breaking; every emperor since has been crowned with a copy.', ripples: [ { kind: 'relic', id: 'crown',
        text: 'the Stone Crown of the Great House, lost in the Breaking' }, { kind: 'weight', drive: 'covet', text: 'Pretenders hunt the true crown.' }, { kind: 'memory', who: 'loyalists',
        text: 'A copy on the emperor\'s head is why nothing goes right.' } ] },
      archive: { text: 'The Imperial Archive, with every land-grant, bloodline and treaty of the empire, vanished in the Breaking; the old houses have argued over their rights ever since.',
        ripples: [ { kind: 'relic', id: 'archive', text: 'the Imperial Archive, hidden or carried off in the Breaking' }, { kind: 'weight', drive: 'rival',
        text: 'Without the archive, any claim can be contested.' }, { kind: 'grudge', between: ['rival old houses', 'one another'],
        text: 'Every boundary between great houses is disputed now that the grants are gone.' } ] },
      grimoire: { text: 'The court mage\'s great book of rites was lost in the Breaking; the scholars say it holds the spell that began it, and perhaps the one that could end it.',
        ripples: [ { kind: 'relic', id: 'grimoire', text: 'the Court Mage\'s grimoire, lost in the Breaking' }, { kind: 'weight', drive: 'mystery',
        text: 'Scholars and cultists alike search for the lost rites.' }, { kind: 'memory', who: 'scholars', text: 'Whoever finds the book will either end the Breaking or finish it.' } ] },
      heir: { text: 'The emperor\'s youngest heir was smuggled out of the palace in the chaos of the Breaking and never seen again; the line may still live in some village that does not know what it is.', ripples: [ { kind: 'relic', id: 'heir', text: 'the hidden imperial bloodline, and the signet that would prove it' }, { kind: 'weight', drive: 'heir', text: 'Claimants to the lost line appear every few decades.' }, { kind: 'memory', who: 'common folk', text: 'Half the villages on the island swear the lost heir\'s grandchildren live among them.' } ] },
    } },
    rise: { era: 'E5', label: 'Who rose from the fall (two)', multi: true },
  };

  // ---- the calamities: exactly one THREAT (it persists to the present), plus 1-2 BLOWS ----
  const THREATS = {
    overgrowth: { text: 'The court mage\'s last great ritual went wrong, and a living forest burst from its heart: the Overgrowth, which has crept across the island ever since, swallowing roads, fields and towns.',
      threat: 'the Overgrowth, a creeping living forest', border: { archetype: 'wardens',
        text: 'An order of wardens holds the walls against the Overgrowth, underfunded and always begging the lords for help.' },
      cult: { archetype: 'rooted', text: 'Some worship the green and say the dead speak through its roots.' },
      ruins: ['Towns half-swallowed by the Overgrowth, roofs bursting with roots.'], custom: 'Every door has a sprig of burnt thorn nailed above it against the green.' },
    blight: { text: 'A rot crept through the fields and herds that no rite could stop: the Blight. Whole provinces starved, and where it lingers nothing grows and the dead do not stay still.',
      threat: 'the Blightlands, rotting country where the dead walk', border: { archetype: 'ashkeepers',
        text: 'The ashkeepers burn the Blight back each season, and burn whatever it has touched, people included.' },
      cult: { archetype: 'blightborn', text: 'Some say the Blight is a cleansing and walk into it willingly.' },
      ruins: ['Abandoned farmsteads with salted fields and burned granaries.', 'Mass pits from the Blight years, sealed with lime.'], custom: 'Salt is thrown over the threshold after a death.' },
    wildmagic: { text: 'A rite at the imperial colleges tore something open; magic itself turned wild across whole provinces, where spells misfire, stone flows like water and the sky is the wrong colour.',
      threat: 'the Wild Lands, where magic runs loose', border: { archetype: 'quiet_order',
        text: 'The Quiet Order hunts loose magic and unlicensed mages, and is feared nearly as much as what it fights.' },
      cult: { archetype: 'unbound', text: 'Some mages go into the Wild Lands to drink raw power, and come back changed, or not at all.' },
      ruins: ['Towns frozen mid-collapse where the wild magic struck, stone hanging in the air.'], custom: 'Casters must be named and sworn in most towns; an unnamed mage is a criminal.' },
    invasion: { text: 'A great Qotiro war-host crossed the sea, not as hired soldiers but as conquerors, and took the southern provinces for themselves.',
      threat: 'the war-host of the south, which still holds the lands it took', border: { archetype: 'march_lords',
        text: 'The march-lords hold the line against the southern host, and charge the rest of the island for the privilege.' },
      cult: { archetype: 'host_priests', text: 'The host\'s priestesses preach that the island was promised to them.' },
      ruins: ['Burned border towns along the old southern march.', 'The host\'s war-camps, now grown into walled towns.'],
        custom: 'Northern towns ring a bell at dusk, the old warning for the host.' },
  };
  const BLOWS = {
    civil_war: { text: 'Two heirs claimed the throne at once, and the War of Two Crowns set lord against lord for a generation; when it ended, the lords no longer needed an emperor\'s leave for anything.',
      ripples: [ { kind: 'grudge', between: ['the loyal lords', 'the free lords'], text: 'The lords who backed the losing crown never forgave the winners.' }, { kind: 'ruin',
        text: 'Battlefields of the War of Two Crowns, with burial mounds of both sides.' }, { kind: 'faction', slot: 'underworld', archetype: 'deserters', strength: 2,
        text: 'Deserters from the War of Two Crowns became a brotherhood of smugglers and cutthroats.' }, { kind: 'faction', slot: 'mercenaries', archetype: 'mercenaries', strength: 3,
        text: 'Free companies hired by both crowns outlived the war, and sell their swords to anyone, bound by their own code.' } ] },
    long_winter: { text: 'The Long Winter followed: three years without a summer. Towns emptied, peoples migrated, and the imperial roads filled with the starving.',
      ripples: [ { kind: 'ruin', text: 'Northern towns abandoned in the Long Winter, still empty.' }, { kind: 'custom',
        text: 'The First Thaw feast: no one may be turned from a door on the first warm day.' }, { kind: 'faction', slot: 'underworld', archetype: 'grain_ring', strength: 2,
        text: 'A black market grew out of the Long Winter\'s grain hoards, and never went away.' } ] },
    invasion_raids: { text: 'Raiders from across the sea came with the chaos, burning the coasts the empire could no longer guard.',
      ripples: [ { kind: 'ruin', text: 'Burned coastal towns the raiders left.' }, { kind: 'grudge', between: ['coastal folk', 'Qotiro'], text: 'The coasts blame every Qotiro for the raids.' } ] },
  };
  const FORBID_BLOWS = { invasion: ['invasion_raids'] }; /* the host already is the invasion */

  // ---- who rose after the fall (pick two) ----
  const RISES = {
    merchants: { ripples: [ { kind: 'landmark', text: 'Toll-free market crosses on the old imperial roads, each stamped with the league\'s mark.' }, { kind: 'grudge',
      between: ['the free lords', 'the merchant league'], text: 'Lords whose tolls the merchants undercut call them thieves with ledgers.' } ], slot: 'trade', archetype: 'merchant_league',
      text: 'Merchants filled the gap the empire left: a league of traders opened the old roads, bought out failing lords and spread coin to people who had never held it.' },
    church: { ripples: [ { kind: 'custom', text: 'The tithe-bread: shrine bakers feed anyone who kneels, and remember who does not.' }, { kind: 'grudge', between: ['the lords',
      'the church'], text: 'Lords resent the church\'s guards on their roads.' } ], slot: 'religion', archetype: 'church',
      text: 'The shrines took up what the Throne let fall: the church fed the hungry, armed its own guards and grew into a power that answers to no lord.' },
    newcomers: { ripples: [ { kind: 'grudge', between: ['older peoples', 'the newcomer enclaves'], text: 'Every theft and raid is blamed on the enclaves first.' }, { kind: 'custom',
      text: 'Enclave smoke-halls, where a stranger who stands their ground is offered a seat.' } ], slot: 'outsiders', archetype: 'newcomer_enclaves',
      text: 'A new wave of Qotiro came across the sea{newcomer_contrast}, and founded enclaves that the older peoples fear.' },
    old_houses: { ripples: [ { kind: 'landmark', text: 'Walled house-towns of grown stone, their gates opened only to kin.' }, { kind: 'memory', who: 'the old houses',
      text: 'We were here first, and we will be here last.' } ], slot: 'old_power', archetype: 'old_houses',
      text: 'The old houses closed ranks behind their walls, kept their wealth and records, and called themselves the true first peoples of the island.' },
    free_cities: { ripples: [ { kind: 'custom', text: 'Charter Day: each free town reads its charter aloud in the square, and anyone may challenge a councillor.' }, { kind: 'grudge',
      between: ['the lords', 'the free towns'], text: 'Lords call the chartered towns runaway serfs with walls.' } ], slot: 'trade', archetype: 'free_cities',
      text: 'Towns that the lords could not hold governed themselves by council and charter, and banded together for trade and defence.' },
    sea_league: { ripples: [ { kind: 'landmark', text: 'Ferry-towers on every crossing, flying the captains\' pennants.' }, { kind: 'grudge', between: ['the old houses', 'the sea captains'],
      text: 'The old houses call the captains deserters; the captains call them anchors.' } ], slot: 'trade', archetype: 'sea_league',
      text: 'Horaro captains who refused to serve any lord took to the sea, and their fleets now control the coasts and the ferries.' },
  };

  // ---- role slots: every finished world must fill them all ----
  const SLOTS = ['law', 'pirates', 'religion', 'trade', 'scholarly', 'arcane', 'threat', 'border', 'outsiders', 'underworld', 'mercenaries', 'old_power', 'cult', 'secret',
    'other']; /* tags, not limits: a faction can be any of these, several, or none of the usual molds */
  // Fallbacks when no lever filled a slot. These are minor, so the levers decide what is big.
  const FALLBACK = {
    religion: { archetype: 'church', strength: 1, text: 'The old shrines still stand, poorer and quieter than in the empire\'s day.' },
    trade: { archetype: 'merchant_guild', strength: 1, text: 'A guild of merchants keeps the roads and markets open where it can.' },
    outsiders: { archetype: 'newcomer_enclaves', strength: 1, text: 'Qotiro newcomers, the latest of several waves, live apart in their own enclaves.' },
  };

  const KIND = { /* [main people, origin]: origin is 'empire' (the fixed imperial order), 'remnant' (a pre-imperial identity that came back), 'fall' (born of the Breaking) or 'weak' (grew where imperial control was thin) */
    throne: ['Roduro', 'empire'], banner_lords: ['Roduro', 'empire'], free_lords: ['mixed', 'empire'], church: ['Roduro', 'empire'], march_lords: ['Roduro', 'fall'],
    old_houses: ['Roduro', 'remnant'], reef_clans: ['Horaro', 'remnant'], mountain_clans: ['Roduro', 'remnant'], scholars: ['Tadoro', 'weak'],
    merchant_guild: ['mixed', 'weak'], merchant_league: ['Tadoro', 'fall'], free_cities: ['mixed', 'fall'], city_guilds: ['mixed', 'fall'], sea_league: ['Horaro', 'fall'],
    newcomer_enclaves: ['Qotiro', 'fall'], host_priests: ['Qotiro', 'fall'], slavers: ['mixed', 'weak'], smugglers: ['mixed', 'weak'], grain_ring: ['mixed', 'fall'], deserters: ['mixed', 'fall'],
    thieves: ['mixed', 'weak'], river_pirates: ['Horaro', 'weak'], mercenaries: ['mixed', 'fall'], wardens: ['mixed', 'fall'], ashkeepers: ['Roduro', 'fall'], quiet_order: ['Tadoro', 'fall'],
    rooted: ['mixed', 'fall'], pirate_coalition: ['mixed', 'fall'], mage_guild: ['Tadoro', 'weak'], roduro_order: ['Roduro', 'remnant'], secret_circle: ['mixed', 'weak'],
      syndicate: ['mixed', 'weak'], bandits: ['mixed', 'fall'],
    sea_shrine: ['Horaro', 'remnant'], ember_temple: ['Qotiro', 'fall'], heretics: ['Roduro', 'fall'], pilgrims: ['mixed', 'fall'], peasant_league: ['mixed', 'fall'], miners: ['Roduro',
      'weak'], hunters: ['mixed', 'fall'], ferrymen: ['Horaro', 'weak'], blightborn: ['mixed', 'fall'], unbound: ['Tadoro', 'fall'], traitors_heirs: ['mixed', 'fall'], the_waiting: ['mixed', 'fall'],
  };
  // ---- names: placeholder generator; to be replaced by the naming module (First Speech roots) ----
  const SYL = {
    Roduro: { a: ['Od', 'Mau', 'Kel', 'Var', 'Dor', 'Tu', 'Gar', 'Ru', 'Hal', 'Bro'], b: ['ran', 'drin', 'row', 'el', 'uk', 'aqa', 'ith', 'ow', 'rem', 'ed'] },
    Horaro: { a: ['Se', 'Ni', 'Wa', 'Le', 'Ho', 'Ma', 'Ilo', 'Ea', 'Ra', 'Lua'], b: ['la', 'ralea', 'le', 'ia', 'mo', 'nai', 'wen', 'ea', 'hi', 'lo'] },
    Qotiro: { a: ['Hat', 'Qe', 'Tak', 'Ki', 'Mur', 'Des', 'Rhu', 'Ka', 'Tor', 'Ve'], b: ['hra', 'th', 'ra', 'tim', 'ek', 'sa', 'l', 'ak', 'ga', 'sk'] },
    Tadoro: { a: ['I', 'Ve', 'Fa', 'Sha', 'Yi', 'Wei', 'Ar', 'Lin', 'Fe', 'Sui'], b: ['vo', 'sh', 'ua', 'fei', 'wa', 'rin', 'sel', 'yan', 'thu', 'ma'] },
  };
  const NAMEWORDS = {
    church: ['the Holy House', 'the Shrine Conclave', 'the House of Stone and Ash', 'the Keepers of the Rite'],
    merchant_league: ['the Open Hand', 'the Coin Road League', 'the Free Exchange', 'the Lantern Road Company'],
    merchant_guild: ['the Merchants\' Guild', 'the Road Guild'],
    free_cities: ['the Chartered Towns', 'the Council League', 'the Bell Towns'],
    sea_league: ['the Far Sails', 'the Reef Captains', 'the Tide League'],
    newcomer_enclaves: ['the Last Wave', 'the Ninth Landing', 'the Sea-Born'],
    old_houses: ['the First Peoples', 'the Seated Houses', 'the Old Stone Houses'],
    scholars: ['the Writers', 'the Colleges', 'the Archivists'],
    slavers: ['the Binders', 'the Chain Brokers'],
    deserters: ['the Broken Crowns', 'the Deserters\' Brotherhood'],
    grain_ring: ['the Winter Market', 'the Granary Ring'],
    smugglers: ['the Night Market', 'the Old Hands'],
    mercenaries: ['the Lantern Company', 'the Iron Oath', 'the Grey Lanterns', 'the Free Blades', 'the Black Pennons', 'the Salt Company'],
    wardens: ['the Wardens', 'the Thornwall'], ashkeepers: ['the Ashkeepers'], quiet_order: ['the Quiet Order'], march_lords: ['the March Lords'],
    rooted: ['the Rooted'], blightborn: ['the Blightborn'], unbound: ['the Unbound'], host_priests: ['the Promised'],
    pirate_coalition: ['the Brethren of the Skerries', 'the Red Tide', 'the Wreckers\' Compact', 'the Black Banner Fleet', 'the Shoal Kings'],
    mage_guild: ['the Ringed College', 'the Circle of the Cord', 'the Lamp College', 'the Sworn Hands', 'the Tower Conclave', 'the Brass Circle'],
    roduro_order: ['the Keepers of the Stone', 'the Silent Hearth', 'the Rootbound', 'the Under-House', 'the Barrow Oath'],
    secret_circle: ['the Grey Ledger'],
    syndicate: ['the Gilded Hand', 'the Weighmasters', 'the Copper Table', 'the Black Ledger', 'the Bellmen'], bandits: ['the Thorn Riders', 'the Roadwolves', 'the Red Hoods', 'the Gallows Band'],
    sea_shrine: ['the Tide Shrines', 'the Keepers of the Shallows'], ember_temple: ['the Ember Temple', 'the Keepers of the Fire'], heretics: ['the Unkneeling', 'the Second Rite',
      'the Bare Altar'], pilgrims: ['the Road Hospitallers', 'the Pilgrims of the Lamp'],
    peasant_league: ['the Plough Moots', 'the Valley Leagues'], miners: ['the Deep Brotherhood', 'the Hammer Guild'], hunters: ['the Antler Lodge', 'the Greenwardens'],
      ferrymen: ['the Ferry Brotherhood', 'the Pole-and-Rope'],
    reef_clans: ['the Reef Clans', 'the Tide Houses', 'the Shallows Kin'], mountain_clans: ['the Highfolk', 'the Snow Clans', 'the Crag Houses'], thieves: ['the Ash Courts',
      'the Quiet Knives', 'the Cutpurse Kings'], river_pirates: ['the Reed Knives', 'the Ferry Thieves'],
        throne: ['the Throne'], the_waiting: ['the Waiting'], traitors_heirs: ['the Unforgiven'], city_guilds: ['the Highcrossing Guilds'], banner_lords: ['the Banner Lords',
          'the Loyal Lords'], free_lords: ['the Free Lords', 'the Far Holders'],
  };
  const SEATS = ['Hollowmere', 'Greystair', 'Aldrath', 'Kestrow'];

  function rng(seed) { /* mulberry32 with a scrambled seed, so neighbouring seeds give unrelated worlds */
    let a = (Math.imul((seed >>> 0) ^ 0x9e3779b9, 0x85ebca6b) ^ 0xc2b2ae35) >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // ---- compatibility rules (code-enforced) ----
  function allowed(L) {
    const t = L.calamity.threat;
    if ((FORBID_BLOWS[t] || []).some(b => L.calamity.blows.includes(b))) return false;
    const magic = t === 'overgrowth' || t === 'wildmagic';
    if (L.lost === 'grimoire' && !magic) return false; /* the lost book holds the spell that began it, so magic must have broken the world */
    if (L.rise.includes('newcomers') && t === 'invasion') return false; /* the host is already the newcomers */
    if (L.unify === 'marriage' && L.favour === 'none') return false;
    if (L.rule === 'vassals' && L.unify === 'conquest'
      && L.favour === 'none') return false; /* conquered houses kept as trusted vassals contradicts Roduro-only rule by the sword // the Horaro were wed into the dynasty, so they cannot be shut out entirely */
    return true;
  }

  function rollLevers(R) {
    const pick = a => a[Math.floor(R() * a.length)];
    for (let tries = 0; tries < 200; tries++) {
      const threat = pick(Object.keys(THREATS));
      const blowPool = Object.keys(BLOWS).filter(b => !(FORBID_BLOWS[threat] || []).includes(b));
      const nBlows = R() < .5 ? 1 : 2;
      const blows = [];
      while (blows.length < nBlows) { const b = pick(blowPool); if (!blows.includes(b)) blows.push(b); }
      const order = R() < .5 ? 'threat_first' : 'blow_first';
      const L = {
        unify: pick(Object.keys(LEVERS.unify.options)), favour: pick(Object.keys(LEVERS.favour.options)),
        champion: pick(Object.keys(LEVERS.champion.options)), rule: pick(Object.keys(LEVERS.rule.options)), build: pick(Object.keys(LEVERS.build.options)),
          law: pick(Object.keys(LEVERS.law.options)), capital: pick(Object.keys(LEVERS.capital.options)),
        lost: pick(Object.keys(LEVERS.lost.options)), calamity: { threat, blows, order }, rise: [],
      };
      const rp = Object.keys(RISES);
      while (L.rise.length < 2) { const x = pick(rp); if (!L.rise.includes(x)) L.rise.push(x); }
      if (allowed(L)) return L;
    }
    throw new Error('no allowed lever set');
  }

  function nameFor(R, people) { const s = SYL[people]; return s.a[Math.floor(R() * 10)] + s.b[Math.floor(R() * 10)]; }
  const fill = (t, V) => t.replace(/\{(\w+)\}/g, (m, k) => V[k] ?? m);

  // ---- build one world's deep history and its inheritance ----
  function build(seed) {
    const R = rng(seed);
    const L = rollLevers(R);
    const pron = R() < .5 ? { they: 'she', them: 'her', their: 'her' } : { they: 'he', them: 'him', their: 'his' };
    const V = { founder: nameFor(R, 'Roduro'), champion: nameFor(R, L.favour === 'tadoro' ? 'Tadoro' : 'Roduro'), champion_they: pron.they, champion_them: pron.them,
      champion_their: pron.their, second_seat: SEATS[Math.floor(R() * SEATS.length)] };
    while (V.champion === V.founder) V.champion = nameFor(R, 'Roduro');
    const magicThreat = L.calamity.threat === 'overgrowth' || L.calamity.threat === 'wildmagic';
    V.tadoro_blame = magicThreat ? ', and that their mages broke the world' : '';
    V.newcomer_contrast = L.favour === 'qotiro' ? ', not as the emperor\'s hired soldiers this time but as settlers' : ' as settlers';
    V.sacker = L.calamity.threat === 'invasion' ? 'the southern host' : L.calamity.blows.includes('civil_war') ? 'the army of the losing crown' : 'its own starving mobs';
    const ripples = [], eras = {};
    const add = (era, text, rs, cause) => { (eras[era] = eras[era] || []).push(fill(text, V)); for (const r of rs || []) ripples.push({ ...r, text: fill(r.text, V), cause }); };

    add('E1', 'Before the empire the island belonged to no one people: Roduro hill-houses grew their stone towns and fought over boundary stones; Horaro stilt-towns held the coasts and the reefs; Tadoro scholars wandered between them, selling letters and spells; the Qotiro were a rumour from across the sea.', [], 'spine');
    add('E1', 'Each people kept its own gods\' shrines and its own law, and the old stories of a First Speech shared by all four were already only stories.', [], 'spine');
    const u = LEVERS.unify.options[L.unify]; add('E2', u.text, u.ripples, 'unify:' + L.unify);
    add('E2', 'The Great House made provinces, laid the imperial roads and built the Gallery of Provinces at Highcrossing, with one statue for every province that swore to the Throne.', [], 'spine');
    const f = LEVERS.favour.options[L.favour]; add('E3', f.text, f.ripples, 'favour:' + L.favour);
    for (const k of ['rule', 'build', 'law']) { const o = LEVERS[k].options[L[k]]; add('E3', o.text, o.ripples, k + ':' + L[k]); }
    add('E3', 'For sixty years the High Empire kept the peace of the island: the roads were safe, the Gallery was full, and magic was put to work.', [], 'spine');
    const c = LEVERS.champion.options[L.champion]; add('E3', c.text, c.ripples, 'champion:' + L.champion);
    // the Breaking: overlapping calamities, in order
    const th = THREATS[L.calamity.threat];
    const blowsText = L.calamity.blows.map(b => BLOWS[b]);
    const seq = L.calamity.order === 'threat_first' ? [['threat', th], ...blowsText.map(b => ['blow', b])] : [...blowsText.map(b => ['blow', b]), ['threat', th]];
    add('E4', 'The empire did not fall to one blow.', [], 'spine');
    const CONNECT = ['First, ', 'While the realm was still reeling, ', 'And before anyone could recover, '];
    const lc = t => t.charAt(0).toLowerCase() + t.slice(1);
    let i = 0;
    for (const [kind, x0] of seq) {
      const x = { ...x0, text: CONNECT[Math.min(i++, 2)] + lc(x0.text) };
      if (kind === 'threat') add('E4', x.text, [ { kind: 'threat', text: x.threat }, { kind: 'faction', slot: 'border', archetype: x.border.archetype, strength: 2, text: x.border.text },
        { kind: 'faction', slot: 'cult', archetype: x.cult.archetype, strength: 1, text: x.cult.text }, ...x.ruins.map(r => ({ kind: 'ruin', text: r })), { kind: 'custom',
        text: x.custom } ], 'calamity:' + L.calamity.threat);
      else add('E4', x.text, x.ripples, 'calamity:' + Object.keys(BLOWS).find(k => BLOWS[k] === x0));
    }
    // links that make the overlapping blows feed each other
    const B = L.calamity.blows, T = L.calamity.threat;
    if (B.includes('civil_war')) add('E4',
      T === 'invasion' ? 'The host found the lords too busy fighting each other to stand together.' : `The two crowns spent their armies on each other while ${th.threat.split(',')[0]} spread unchecked.`, [], 'link');
    if (B.includes('long_winter') && T === 'blight') add('E4', 'The winter finished what the Blight had started, and the granaries of the old provinces stood empty.', [], 'link');
    else if (B.includes('long_winter')) add('E4', 'With the granaries empty no province could feed an army, and the ones that might have held fell apart.', [], 'link');
    if (B.includes('invasion_raids') && B.includes('civil_war')) add('E4', 'The raiders came where the warring lords had stripped the coasts of soldiers.', [], 'link');
    if ((T === 'overgrowth' || T === 'wildmagic') && (L.champion === 'sealed' || L.champion === 'turned')) add('E4',
      `Many said it was ${V.champion}'s work, reaching out from ${L.champion === 'sealed' ? V.champion_their + ' prison beneath the city' : 'the wound ' + V.champion_they + ' had dealt the crown'}.`, [], 'link');
    if (L.calamity.threat === 'invasion') ripples.push({ kind: 'faction', slot: 'outsiders', archetype: 'newcomer_enclaves', strength: 3,
      text: 'The descendants of the southern host rule the lands they took, and their kin keep coming.', cause: 'calamity:invasion' });
    const cap = LEVERS.capital.options[L.capital]; add('E4', cap.text, cap.ripples, 'capital:' + L.capital);
    const lo = LEVERS.lost.options[L.lost]; add('E4', lo.text, lo.ripples, 'lost:' + L.lost);
    add('E5', 'After the Breaking the Great House remained one realm in name: the Throne kept its titles, the loyal lords flew its banner, and the free lords ruled their valleys as they pleased.', [ { kind: 'faction', slot: 'law', archetype: 'banner_lords', strength: 2, text: 'Lords who still fly the Throne\'s banner, for favour and titles.' }, { kind: 'faction', slot: 'law', archetype: 'free_lords', strength: 2, text: 'Lords who ignore the Throne and rule their own holdings.' } ], 'spine');
    for (const r of L.rise) { const x = RISES[r]; add('E5', x.text, [ { kind: 'faction', slot: x.slot, archetype: x.archetype, strength: 3, text: x.text }, ...(x.ripples || []) ], 'rise:' + r); }

    // ---- factions: merge ripples by archetype, fill every slot ----
    const factions = [];
    const named = new Set();
    function mkFaction(slot, archetype, strength, text, cause, fresh) { /* fresh: a second faction of the same kind (a rival company, a second guild) */
      let f = fresh ? null : factions.find(x => x.archetype === archetype);
      if (f) { f.strength = Math.max(f.strength, strength); f.slots.includes(slot) || f.slots.push(slot); if (!f.origins.some(o => o.text === text)) f.origins.push({ text, cause }); return f; }
      const opts = (NAMEWORDS[archetype] || ['the ' + archetype]).filter(n => !named.has(n));
      const name = opts[Math.floor(R() * opts.length)] || 'the ' + archetype; named.add(name);
      f = { id: 'F' + (factions.length + 1), name, archetype, slots: [slot], strength, origins: [{ text, cause }] };
      factions.push(f); return f;
    }
    mkFaction('law', 'throne', 1, 'The Throne of the Great House.', 'spine');
    for (const r of ripples.filter(r => r.kind === 'faction')) mkFaction(r.slot, r.archetype, r.strength, r.text, r.cause);
    mkFaction('threat', 'threat:' + L.calamity.threat, 3, th.threat, 'calamity:' + L.calamity.threat).name = th.threat.split(',')[0];
    for (const s of SLOTS) if (!factions.some(f => f.slots.includes(s)) && FALLBACK[s]) { const fb = FALLBACK[s]; mkFaction(s, fb.archetype, fb.strength, fb.text, 'fallback'); }
    // ---- Laz's rulings (2026-12-03): factions are not limited to roles. Fixed: the Throne, its loyal lords, the free lords,
    // a religious order, a Roduro secret order and a pirate coalition. Required: a mainly-Horaro faction, a Qotiro faction, 1-2 mercenary
    // companies, 1-2 mage guilds, 2-3 criminal organizations (some lawless worlds have many more). Anything else may appear.
    const has = a => factions.some(f => f.archetype === a);
    const P = a => a[Math.floor(R() * a.length)];
    const magicBroke = T === 'overgrowth' || T === 'wildmagic';
    if (!factions.some(f => ['sea_league', 'reef_clans', 'river_pirates'].includes(f.archetype))) mkFaction('outsiders', 'reef_clans', 1,
      L.favour === 'horaro' ? 'The Horaro reef families the empire honoured never forgot it owed them; when the fleets stopped coming they took their old clan names back.' : 'The Horaro reef families were folded into the empire as coast provinces; when it broke they took their old clan names back and closed their lagoons.', 'remnant');
    if (!factions.some(f => ['newcomer_enclaves', 'host_priests'].includes(f.archetype))) mkFaction('outsiders', 'newcomer_enclaves', 1,
      'Qotiro newcomers, the latest of several waves, live apart in their own enclaves.', 'required');
    // the Roduro secret order: always; what it guards follows from what the world lost or hid
    const ORDER = { crown: 'A Roduro order sworn before the empire existed says it took the Stone Crown out of the palace in the chaos of the Breaking, and keeps it until a worthy house can wear it.',
      heir: 'A Roduro order hid the emperor\'s youngest heir in the Breaking, and has watched over the line in secret ever since, choosing when it will be revealed.',
      archive: 'A Roduro order of imperial stewards carried part of the Imperial Archive into hiding; it decides which claims are ever allowed to be proved.',
      grimoire: 'A Roduro order of oath-keepers hunts the court mage\'s lost book, sworn to bury it deeper than the empire did.' };
    const orderText = L.champion === 'sealed' && R() < .5 ? 'A Roduro order keeps the seals on the vault beneath Highcrossing, as its founders did for the emperor, and kills those who come looking.'
      : ORDER[L.lost] && R() < .7 ? ORDER[L.lost] : has('old_houses') ? 'A Roduro order older than the empire keeps the First Speech and the true bloodlines of the old houses, and quietly decides which lords rise.' : 'A Roduro order older than the empire keeps the First Speech and the true bloodlines of the Roduro families, and quietly decides which lords rise.';
    mkFaction('secret', 'roduro_order', 1, orderText, 'required:' + (L.lost || 'old'));
    // the pirate coalition: always (Laz, 2026-12-03); several crews under one compact, so it is its own role, not one of the 2-3 gangs
    const PIRATE = B.includes('invasion_raids') ? 'The raiders who burned the coasts in the Breaking never went home; their crews and the island\'s own outlaws swore a compact and now share the sea between them.'
      : has('sea_league') ? 'Captains the sea league threw out, and crews who would not take its pennant, swore a compact of their own and prey on its ships.'
      : T === 'invasion' ? 'Qotiro crews who left the host, and Horaro and Roduro outlaws who had nowhere else to go, keep a pirate compact on the outer skerries.'
      : 'When the imperial fleet rotted at its moorings, its sailors and every coast\'s outlaws formed a compact of pirate crews that answers to a council of captains.';
    mkFaction('pirates', 'pirate_coalition', 2, PIRATE, 'required');
    // mercenaries: one company, sometimes two rivals
    if (!has('mercenaries')) mkFaction('mercenaries', 'mercenaries', 2, P(['A company of swords for hire works for anyone who pays, bound by its own code.',
      'Soldiers paid off when the legions broke kept their banners and sell their service to any lord with silver.']), 'required');
    if (R() < .45) { const sea = R() < .5;
      mkFaction('mercenaries', 'mercenaries', 1,
      sea ? 'A sea-going company of marines hires out to the ports and the reef captains.' : 'A younger company undercuts the old one, and the two have fought on opposite sides more than once.', 'rival', true).sea = sea; }
    // mage guilds: one, sometimes two
    if (!has('mage_guild')) mkFaction('arcane', 'mage_guild', magicBroke ? 1 : 2,
      magicBroke ? 'The mages\' college survived the Breaking it is blamed for; it keeps its towers shut and sells its services through go-betweens.' : 'A guild of mages licenses casters, sells spells to lords, and hunts anyone who works magic without its ring.', 'required');
    if (R() < .45) mkFaction('arcane', 'mage_guild', 1, P(['A rival circle of hedge-mages refuses the guild\'s ring and teaches anyone who can pay.',
      'Tadoro wandering magicians formed their own guild and say the old college\'s ring is a leash.',
      'A circle of court mages from the Throne\'s household keeps its own tower and its own secrets.']), 'rival', true);
    // crime: 2-3 organizations; in lawless worlds many more
    const CRIME = { smugglers: ['Smugglers move whatever the lords tax or forbid, through coves and back roads the empire once patrolled.',
      'A smuggling ring runs salt, silver and people past every toll on the island, and pays the right harbour-men to look away.',
      'Smugglers who were once imperial customs men know every cove the patrols used to watch.'],
      thieves: ['A thieves\' guild runs a lower town, and sells protection from itself.',
        'A guild of burglars and cutpurses keeps its own law in the back streets, and hangs those who steal without leave.',
        'Thieves who learned their trade in the Breaking\'s looting never stopped, and now they have a guildhall.'],
      river_pirates: ['River thieves prey on the ferries and barges where no lord keeps the banks.',
        'Reed-boat raiders tax every barge on the great river, and vanish into the marshes when the lords send men.'],
      syndicate: ['A syndicate of moneylenders and fixers owns half the debts in the market towns, and collects them with knives.',
        'A ring of fixers sells offices, charters and verdicts to whoever pays, and keeps a ledger of every favour.',
        'Gamblers and loan-sharks grew into a syndicate that owns more of the market towns than any lord does.'],
      bandits: ['A bandit lord\'s riders tax the roads no lord patrols, and call it a toll.',
        'Outlaw riders rob the caravans on the old imperial roads and sell the goods back to their owners.',
        'A bandit captain who was once a legion officer holds the hill roads, and runs his band like a garrison.'],
      slavers: ['The old bond-brokers never stopped trading in people; they only lost the emperor\'s seal.',
        'Slave-takers buy debtors and captives and sell them to anyone who needs hands that cannot leave.'],
      deserters: ['Deserters from the broken legions hold the hills and take what they want.',
        'Soldiers who were never paid for the last war keep their arms and their ranks, and take their pay from the villages.'],
      grain_ring: ['A ring of hoarders who cornered the grain in the bad years still sets the price of bread.',
        'Granary-masters who sold bread at famine prices in the hard winters still own the storehouses, and the towns still owe them.'] };
    const RIVAL = { smugglers: ['A younger crew of smugglers works the same coves, and the two gangs sink each other\'s boats.',
      'A smuggling family from the far coast moves salt and silver past the lords\' tollmen.'],
      thieves: ['A second guild of thieves runs the harbour\'s lower town and is at war with the first.',
        'Pickpockets and burglars who would not pay the old guild formed their own, and both claim the same streets.'],
      syndicate: ['A rival ring of lenders buys up the debts the first one will not touch, and the two fight over every market town.',
        'A syndicate of fences and forgers sells stolen goods and false charters to anyone with coin.'],
      bandits: ['A second bandit band holds the hill roads, and fights the first for the richer stretches.', 'Outlaws driven from the lowlands have become a band of their own in the forests.'] };
    const crimeN = () => factions.filter(f => f.slots.includes('underworld')).length;
    const lawless = L.capital !== 'holds' || B.includes('civil_war') ? .3 : .12;
    const want = R() < lawless ? 4 + Math.floor(R() * 3) : 2 + (R() < .5 ? 1 : 0);
    const crimeOk = a => a === 'slavers' ? L.law === 'bondage' || R() < .3 : a === 'grain_ring' ? B.includes('long_winter') || T === 'blight' : a === 'deserters' ? B.includes('civil_war')
      || T === 'invasion' : true;
    for (let tries = 0; crimeN() < want && tries < 40; tries++) { const a = P(Object.keys(CRIME)); if (!crimeOk(a)) continue;
      if (!has(a)) mkFaction('underworld', a, 1, P(CRIME[a]), 'crime');
      else if (RIVAL[a] && factions.filter(f => f.archetype === a).length < 2) mkFaction('underworld', a, 1, P(RIVAL[a]), 'rival', true);
      } /* rival gangs of the same trade can coexist; one slave market, one hoard ring, one deserter band */
    // anything else history might throw up: these fit no required mold, and any number (or none) may appear
    const EXTRA = [
      [.35, 'religion', 'sea_shrine', 'The Horaro tide-shrines never bowed to the imperial church; their priests keep the reefs\' gods and bless the boats.'],
      [.3, 'religion', 'heretics', 'A splinter of the church says the old rite was corrupted by the Throne, and worships in barns and caves.'],
      [.25, 'religion', 'pilgrims', 'An order of road-hospitallers keeps hospices on the old imperial roads and answers to no bishop.'],
      [.3, 'old_power', 'old_houses', 'The old houses keep their walls and their pride.'],
      [.35, 'scholarly', 'scholars', 'A guild of scholars keeps what records survived, and sells what it knows.'],
      [.25, 'other', 'peasant_league', 'Farming valleys no lord protects have sworn to defend each other, and their moots answer to no one.'],
      [.2, 'other', 'miners', 'The miners of the high seams formed a brotherhood when the imperial overseers left, and sell ore to whoever pays.'],
      [.2, 'other', 'hunters', 'A lodge of hunters and trappers knows the wild lands better than anyone, and guides for a price.'],
      [.2, 'other', 'ferrymen', 'Horaro ferry families hold every crossing of the great rivers, and no army crosses without their leave.'],
    ];
    if (has('newcomer_enclaves') || has('host_priests')) EXTRA.push([.35, 'religion', 'ember_temple',
      'The Qotiro brought their fire-temples with them, and the temples have grown richer than the enclaves.']);
    let extras = 0; for (const [p, slot, a, text] of EXTRA) if (!has(a) && !(a === 'ferrymen' && has('sea_league')) && extras < 3 && R() < p) { mkFaction(slot, a, 1, text, 'extra'); extras++; }
    // smaller secret orders
    const CIRCLES = [['Horaro', 'the Tide Whisper', 'A Horaro tide-cult meets on the reefs at the lowest tides and trades in drowned secrets.'], ['Tadoro', 'the Ninth Letter',
      'A Tadoro society of letter-writers passes coded news between the courts and sells it to the highest bidder.'],
      ['Qotiro', 'the Ember Brotherhood',
        T === 'invasion' ? 'A Qotiro brotherhood of the ember keeps the old war-host\'s oaths alive, waiting for a sign.' : 'A Qotiro brotherhood of the ember keeps the rites of the homeland across the sea, and answers to elders no one here has met.'],
      ['Roduro', 'the Velvet Court', 'A cabal of the old imperial court still meets in masks, and still thinks it rules.'], ['mixed', 'the Mirror Society',
        'A society of the rich and bored dabbles in forbidden rites, and someone is always found dead after its meetings.']];
    for (const [people, nm, t] of CIRCLES) if (R() < .1 && !named.has(nm)) { const f = mkFaction('secret', 'secret_circle', 1, t, 'extra', true); named.delete(f.name); f.name = nm;
      named.add(nm); f.peopleHint = people; }
    for (const f of factions) { const k = KIND[f.archetype] || (f.archetype === 'threat:invasion' ? ['Qotiro', 'threat'] : ['mixed', 'fall']); f.people = f.peopleHint || k[0];
      delete f.peopleHint; f.origin = f.archetype.startsWith('threat') ? 'threat' : k[1]; }
    // power balance: at most 4 strong powers besides the threat; the ones with the fewest roots are demoted
    const rooted = f => f.origins.length * 10 + (f.origins.some(o => o.cause.startsWith('rise:')) ? 5 : 0) + (f.archetype === 'church' || f.archetype === 'throne' ? 3 : 0);
    const strong = factions.filter(f => f.strength >= 3 && !f.archetype.startsWith('threat')).sort((a, b) => rooted(a) - rooted(b));
    while (strong.length > 4) strong.shift().strength = 2;
    // ---- relics, ruins, customs, grudges, memories ----
    const pick = k => ripples.filter(r => r.kind === k);
    return {
      seed, levers: L, names: V, seat: LEVERS.rule.options[L.rule].seat, imperialPlace: LEVERS.build.options[L.build].place,
      eras: ERAS.map(e => ({ ...e, text: (eras[e.id] || []).join(' ') })),
      factions, threat: th.threat, relics: pick('relic'), ruins: pick('ruin'), customs: pick('custom'), grudges: pick('grudge'),
      memories: pick('memory'), landmarks: pick('landmark'), weights: pick('weight'),
    };
  }

  // ---- checks the harness runs on every world ----
  function check(W) {
    const problems = [];
    const n = a => W.factions.filter(f => f.archetype === a).length, crime = W.factions.filter(f => f.slots.includes('underworld')).length;
    for (const a of ['throne', 'banner_lords', 'free_lords', 'church', 'roduro_order', 'pirate_coalition']) if (n(a) !== 1) problems.push('fixed faction count wrong: ' + a);
    if (n('mercenaries') < 1 || n('mercenaries') > 2) problems.push('mercenaries not 1-2'); if (n('mage_guild') < 1 || n('mage_guild') > 2) problems.push('mage guilds not 1-2');
    if (crime < 2) problems.push('fewer than 2 criminal organizations');
    if (!W.factions.some(f => f.people === 'Horaro')) problems.push('no Horaro faction'); if (!W.factions.some(f => f.people === 'Qotiro')) problems.push('no Qotiro faction');
    if (new Set(W.factions.map(f => f.name)).size !== W.factions.length) problems.push('duplicate faction name');
    if (W.factions.filter(f => f.strength >= 3 && !f.archetype.startsWith('threat')).length < 2) problems.push('fewer than 2 strong powers');
    if (W.factions.filter(f => f.strength >= 3 && !f.archetype.startsWith('threat')).length > 4) problems.push('too many strong powers');
    for (const e of W.eras) if (!e.text) problems.push('empty era ' + e.id);
    if (/\{\w+\}/.test(JSON.stringify(W))) problems.push('unfilled placeholder');
    const all = W.eras.map(e => e.text).join(' ');
    if (/[:;,] (A|An|The|Then|In|It|Two|Raiders|Cold|Many) /.test(all)) problems.push('capital after a mid-sentence join');
    if (/\b(\w+) \1\b/i.test(all)) problems.push('doubled word');
    if (!allowed(W.levers)) problems.push('forbidden combination');
    if (W.levers.capital === 'holds' && /burning palace|sacked/.test(W.eras[3].text)) problems.push('capital held but described as burned');
    if (W.levers.calamity.threat !== 'overgrowth' && W.levers.calamity.threat !== 'wildmagic'
      && /mages broke the world|spell that began it/.test(JSON.stringify(W))) problems.push('magic blamed without a magic collapse');
    const visible = (prefix) => [...W.relics, ...W.ruins, ...W.customs, ...W.grudges, ...W.memories, ...W.landmarks, ...W.weights].filter(r => (r.cause || '').startsWith(prefix)).length
      + W.factions.reduce((a, f) => a + f.origins.filter(o => o.cause.startsWith(prefix)).length, 0);
    for (const k of ['unify', 'favour', 'rule', 'build', 'law', 'champion', 'capital', 'lost', 'calamity', 'rise']) if (visible(k + ':') < 3) problems.push('lever leaves nothing visible: ' + k);
    return problems;
  }

  return { build, check, rollLevers, allowed, LEVERS, THREATS, BLOWS, RISES, SLOTS, ERAS, PRESENT, rng };
})();
if (typeof module !== 'undefined') module.exports = Deep;
