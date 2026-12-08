// Set pieces: the adventure shape of a quest, separate from what the story is about.
// A story says why (a grudge, a lie, a debt); a set piece says what you actually do at the climax (break in, break out,
// survive a trial, free something bound, seal it again...). Any story can be told through several set pieces, and a
// place in the world can start one by itself.
module.exports = {
  CLASSES: {
    rescue:   { name: 'Rescue from peril',   does: 'get people out of a dangerous place before it kills them', e: 'a dig team trapped in a collapsed working; pilgrims lost in the Overgrowth; survivors on a wreck' },
    trial:    { name: 'Trial or ordeal',     does: 'pass a sacred or traditional test to earn a boon, a right, or a name', e: "a faith's old rite; a champion's proving; an order's initiation" },
    release:  { name: 'Release the bound',   does: 'free something held by magic, oath or seal, and live with what comes out', e: 'a sealed barrow; things bound to a tower\'s wards; the dead held where they fell' },
    seal:     { name: 'Seal or restore',     does: 'mend what kept something out: a ward, a shrine, a rest for the dead', e: 'a stone circle taken by the thing it was built against; a failing ward; a haunted field' },
    breakin:  { name: 'Break-in (heist)',    does: 'get something out of a guarded place', e: "a mage's tower; a lord's treasury; a smugglers' cave" },
    breakout: { name: 'Break-out',           does: 'get someone out of where they are held', e: 'a captive in a hall; a prisoner of bandits; a hostage' },
    delve:    { name: 'Delve or expedition', does: 'reach a forgotten or dangerous place and come back with what it holds', e: 'the older caves under a mine; an unopened cache; a lost route' },
    hold:     { name: 'Hold the line',       does: 'protect a place or people through a night or a season', e: 'the night the battle dead rise; a raid known to be coming' },
    hunt:     { name: 'Hunt',                does: 'track and kill or drive off a creature', e: 'a beast at the herds; a den near a road' },
    journey:  { name: 'Journey or escort',   does: 'get someone or something across dangerous ground', e: 'pilgrims to a shrine; grain to a hungry town; a body to its grave' },
    infiltrate:{ name: 'Infiltrate',         does: 'get inside a group under false colours and learn or take something', e: 'a cult at its meeting; smugglers at a landing; a rival\'s feast' },
    ambush:   { name: 'Ambush or intercept', does: 'catch someone or something on the road before it arrives', e: 'a messenger with a sealed letter; a raiding party coming home; a tax cart' },
    sabotage: { name: 'Sabotage',            does: 'quietly ruin something the other side depends on', e: 'the stores of a besieging camp; a bridge; a rival\'s working' },
    storm:    { name: 'Storm the walls',     does: 'take a held place by open force, with others at your back', e: 'a town taken from its old holders; a bandit hold; a fortified hall' },
    cure:     { name: 'Lift a curse',        does: 'end a curse or sickness by finding its cause and what undoes it', e: 'a relic that kills its holders; a witch\'s curse; a cursed field' },
    ghost:    { name: 'Lay a ghost',         does: 'give the restless dead what they need to rest: a truth told, a wrong righted, a proper burial', e: 'miners still walking a collapsed delve; a murdered leader; the battle dead' },
    embassy:  { name: 'Embassy',             does: 'carry terms between enemies and come back with an answer', e: 'peace offered after a feud; a ransom demand; an alliance asked for' },
    plead:    { name: 'Plead the case',      does: 'stand for someone before a judgment and win it with proof and words', e: 'a man wrongly blamed; a forged deed before the council; an exile asking pardon' },
    bounty:   { name: 'Bounty',              does: 'bring a particular person in, alive if you can', e: 'a turncoat; a would-be killer; an outlaw' },
    gather:   { name: 'Gather the pieces',   does: 'collect the scattered things a great working or a rite needs, before someone else does', e: 'components of a working; the parts of a broken relic; offerings for a rite' },
    smuggle:  { name: 'Smuggle',             does: 'get goods or a person past people who mean to stop them', e: 'grain past a blockade; an exile home; a relic out of a hall' },
    tame:     { name: 'Tame or befriend',    does: 'win over a creature instead of killing it', e: 'a sacred beast; a creature someone has been feeding; a guardian' },
    rally:    { name: 'Rally support',       does: 'win enough people over before a decision is made', e: 'the heads of a house before a succession; allies before a war; a town before a vote' },
    exchange: { name: 'Exchange',            does: 'handle a trade of hostages, captives or goods where either side might break faith', e: 'a prisoner swap at a ford; a ransom handed over; a relic for a captive' },
    rite:     { name: 'Perform the rite',    does: 'see an old rite done properly, at the right time and place, against whatever would spoil it', e: 'a young keeper unsure of the rites; a funeral by the old custom; a festival' },
    survive:  { name: 'Survive and return',  does: 'get yourself and others home from somewhere that wants to keep you', e: 'stranded on a wreck; lost in the Overgrowth; cut off behind enemy lines' },
    contest:  { name: 'Contest',             does: 'settle it by winning: a duel, a race, a test of skill in front of witnesses', e: 'a refused duel taken up; games at a feast' },
  },
  // what a place in the world can start, by site type / occupant kind
  BY_SITE: {
    'delve/dead': ['ghost', 'release', 'seal'], 'delve/creature': ['rescue', 'hunt'], 'barrow/sealed': ['release', 'delve'], 'barrow/robbers': ['breakin', 'delve'], 'barrow/dead': ['ghost', 'seal', 'delve'], 'barrow/necromancer': ['breakin', 'seal'],
    'ward/wards': ['breakin', 'release'], 'ward/creature': ['hunt', 'seal'], 'hermitage/mage': ['breakin', 'breakout'], 'hermitage/witch': ['breakin'], 'hermitage/hermit': ['trial'],
    'shrine/keeper': ['rite', 'trial'], 'shrine/cult': ['infiltrate', 'seal'], 'shrine/pilgrims': ['journey'], 'shrine/empty': ['seal', 'trial'], 'battlefield/dead': ['ghost', 'hold', 'seal'], 
    'cave/necromancer': ['breakin', 'breakout'], 'cave/bandits': ['breakout', 'breakin'], 'camp/bandits': ['storm', 'breakout', 'breakin'], 'camp/pilgrims': ['journey', 'rescue'], 'camp/deserters': ['infiltrate', 'bounty'],
    'landmark/cache': ['delve'], 'wreck/smugglers': ['infiltrate', 'breakin'], 'seacave/smugglers': ['infiltrate', 'breakin'], 'wreck/creature': ['survive', 'rescue', 'hunt'], 'zone/zone': ['survive', 'rescue', 'delve'], 'den/creature': ['hunt', 'tame'], 'cave/creature': ['hunt', 'tame'], 'homestead/creature': ['hunt'], 'wreck/scavengers': ['delve'], 'homestead/squatters': ['embassy'], 'homestead/bandits': ['storm'], 'camp/hunters': ['journey'], 'cave/hermit': ['trial'], 'landmark/hermit': ['trial'], 'homestead/witch': ['breakin'],
  },
  // how each kind of story most naturally comes to a head
  // a reason the giver wants it, for stories that start from a place (all invented, so marked so)
  WHY: { rescue: 'people they are responsible for went in and have not come out', trial: 'the old trial there is the only way to win what they need', release: 'something they want is behind that seal, or someone they owe asked for it opened', seal: 'what is coming out of it is reaching their fields and people', breakin: 'what is in there belongs to them, or should', breakout: 'someone of theirs is held there', delve: 'they believe something of value is still down there', hold: 'their people live close enough to be in the way', hunt: 'it is killing their herds', journey: 'they have people who must get there and back', infiltrate: 'they need to know what is being planned there', contest: 'it can only be settled in front of witnesses', ghost: 'their people will not go near it while the dead walk, and some of the dead are their own', rite: 'the rite there must be done properly this year, and the keeper does not know how', storm: 'the people there have been bleeding the roads, and talk has failed', survive: 'people of theirs are out there and cannot get back', tame: 'killing it would bring worse luck than living with it', bounty: 'someone there must answer for what they did', embassy: 'the people there will not talk to them, but might talk to a stranger', ambush: 'something they cannot allow to arrive will pass that way', sabotage: 'the people there are building toward something that would ruin them', cure: 'whatever lies on that place has started to lie on their people too', plead: 'someone of theirs is to be judged, and they cannot speak for them', gather: 'a working needs what is scattered there, and others are looking too', smuggle: 'what they need is on the far side of people who will not let it through', rally: 'a decision is coming, and they do not have the numbers', exchange: 'they have something the people there want, and the people there have someone of theirs' },
  BY_STORY: {
    grudge: ['contest', 'hold', 'embassy'], 'unsolved killing': ['infiltrate', 'ghost', 'plead'], secret: ['infiltrate', 'breakin', 'plead'], exile: ['journey', 'plead', 'smuggle'], ambition: ['rally', 'contest', 'trial'],
    'no heir': ['journey', 'rally', 'trial'], disgrace: ['plead', 'trial', 'contest'], 'guest of an enemy': ['smuggle', 'breakout', 'embassy'], 'forbidden match': ['smuggle', 'embassy', 'journey'], captive: ['exchange', 'breakout'],
    relic: ['breakin', 'delve', 'smuggle'], 'relic claim': ['breakin', 'delve'], 'hidden relic': ['delve', 'infiltrate'], 'broken oath': ['embassy', 'trial', 'journey'], beast: ['hunt', 'tame'], hunger: ['smuggle', 'journey', 'embassy'],
    raided: ['ambush', 'storm', 'hold'], 'lost town': ['storm', 'sabotage', 'breakin'], 'young heir': ['rally', 'trial', 'contest'], 'debt due': ['embassy', 'journey', 'breakin'], turncoat: ['bounty', 'breakout', 'journey'], wardens: ['seal', 'gather', 'rescue'],
    theft: ['breakin', 'ambush', 'infiltrate'], clash: ['embassy', 'contest', 'hold'], attempt: ['hold', 'bounty', 'infiltrate'], forgery: ['plead', 'breakin', 'infiltrate'], insult: ['contest', 'embassy'], treasure: ['breakin'], match: ['embassy', 'smuggle', 'journey'],
    'swallowed town': ['delve', 'survive', 'rescue'], 'sleeping legend': ['seal', 'hunt', 'tame'], hostage: ['exchange', 'breakout'], 'defied ruling': ['plead', 'embassy', 'rally'], affair: ['smuggle', 'plead', 'embassy'], rivalry: ['contest', 'rally'], 'new faith': ['infiltrate', 'plead', 'rally'], abandoned: ['delve', 'hunt'], 'new settlement': ['hold', 'journey', 'embassy'], 'the green comes': ['seal', 'hold', 'survive'],
  },
};
