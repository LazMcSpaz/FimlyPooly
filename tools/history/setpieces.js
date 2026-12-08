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
    contest:  { name: 'Contest',             does: 'settle it by winning: a duel, a race, a test of skill in front of witnesses', e: 'a refused duel taken up; games at a feast' },
  },
  // what a place in the world can start, by site type / occupant kind
  BY_SITE: {
    'delve/dead': ['release', 'seal'], 'delve/creature': ['rescue', 'hunt'], 'barrow/sealed': ['release', 'delve'], 'barrow/robbers': ['breakin', 'delve'], 'barrow/dead': ['seal', 'delve'], 'barrow/necromancer': ['breakin', 'seal'],
    'ward/wards': ['breakin', 'release'], 'ward/creature': ['hunt', 'seal'], 'hermitage/mage': ['breakin', 'breakout'], 'hermitage/witch': ['breakin'], 'hermitage/hermit': ['trial'],
    'shrine/keeper': ['trial'], 'shrine/cult': ['infiltrate', 'seal'], 'shrine/pilgrims': ['journey'], 'shrine/empty': ['seal', 'trial'], 'battlefield/dead': ['hold', 'seal'], 
    'cave/necromancer': ['breakin', 'breakout'], 'cave/bandits': ['breakout', 'breakin'], 'camp/bandits': ['breakout', 'breakin'], 'camp/pilgrims': ['journey', 'rescue'], 'camp/deserters': ['infiltrate'],
    'landmark/cache': ['delve'], 'wreck/smugglers': ['infiltrate', 'breakin'], 'seacave/smugglers': ['infiltrate', 'breakin'], 'wreck/creature': ['rescue', 'hunt'], 'zone/zone': ['rescue', 'delve'], 'den/creature': ['hunt'], 'homestead/witch': ['breakin'],
  },
  // how each kind of story most naturally comes to a head
  // a reason the giver wants it, for stories that start from a place (all invented, so marked so)
  WHY: { rescue: 'people they are responsible for went in and have not come out', trial: 'the old trial there is the only way to win what they need', release: 'something they want is behind that seal, or someone they owe asked for it opened', seal: 'what is coming out of it is reaching their fields and people', breakin: 'what is in there belongs to them, or should', breakout: 'someone of theirs is held there', delve: 'they believe something of value is still down there', hold: 'their people live close enough to be in the way', hunt: 'it is killing their herds', journey: 'they have people who must get there and back', infiltrate: 'they need to know what is being planned there', contest: 'it can only be settled in front of witnesses' },
  BY_STORY: {
    grudge: ['contest', 'hold'], 'unsolved killing': ['infiltrate', 'delve'], secret: ['infiltrate', 'breakin'], exile: ['journey', 'breakout'], ambition: ['contest', 'trial'],
    'no heir': ['journey', 'trial'], disgrace: ['trial', 'contest'], 'guest of an enemy': ['breakout', 'journey'], 'forbidden match': ['journey', 'breakout'], captive: ['breakout'],
    relic: ['breakin', 'delve'], 'relic claim': ['breakin', 'delve'], 'hidden relic': ['delve', 'infiltrate'], 'broken oath': ['trial', 'journey'], beast: ['hunt'], hunger: ['journey'],
    raided: ['breakin', 'hold'], 'lost town': ['breakin', 'hold'], 'young heir': ['trial', 'contest'], 'debt due': ['journey', 'breakin'], turncoat: ['breakout', 'journey'], wardens: ['seal', 'rescue'],
    theft: ['breakin', 'infiltrate'], clash: ['contest', 'hold'], attempt: ['hold', 'infiltrate'], forgery: ['breakin', 'infiltrate'], insult: ['contest'], treasure: ['breakin'], match: ['journey', 'breakout'],
  },
};
