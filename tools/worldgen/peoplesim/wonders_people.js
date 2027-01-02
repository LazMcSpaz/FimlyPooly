/* wonders_people.js: what a wonder (wonders_data.js) is to one person. By key: who it touches (needs), what they want of it, the one thing they try that is their own idea, and how it is when it
   stops.
   needs: 'dead' somebody near them who has died, 'spouse', 'child' (a small one), 'old' the oldest in the town, 'work' nothing but a living. Read by wants_wonder.js, goals_wonders.js,
      wants_words_magic.js.
   n.A is the person, n.o the other one, f.ago how many years dead. */
const C = s => s[0].toUpperCase() + s.slice(1), ago = f => (f.ago < 2 ? 'not long dead' : `${f.ago} years dead`);
module.exports = {
  noDeath: { needs: 'old', want: (f, n) => `${n.o} had been dying when it began. ${C(n.ob.he)} did not die, and did not mend, and asked every morning whether it was over. ${n.A} wanted to know ` +
    `how to let ${n.ob.him} go`,
    tried: (f, n) => `${n.A} carried ${n.o} out past the last house, to where people still died. ${n.o} asked to be taken home`, close: (f, n) => `${n.A} had gone out for water, and was gone for ` +
      `about as long as that takes` },
  sameDream: { needs: 'dead', want: (f, n) => `${n.A} knew the one with the lamp. It was ${n.o}, ${ago(f)}, and the stair was too long to get down before morning. ${n.A} wanted to get to the bottom`,
    tried: (f, n) => `${n.A} went to bed at noon, to have longer at it, and got as far as the last turning`, close: (f, n) => `On the last night ${n.A} had been near enough to see that ${n.o} was ` +
      `holding up the lamp to look at who was coming` },
  noShadow: { needs: 'child', want: (f, n) => `${n.o}, who was small, wanted to know where everybody's had gone, and would not sleep. ${n.A} wanted something to tell ${n.ob.him}`,
    tried: (f, n) => `${n.A} drew one for ${n.o} on the floor, in chalk. It did for an afternoon`, close: (f, n) => `${n.o} saw it first, and stood very still so as not to frighten it` },
  lostThings: { needs: 'dead', want: (f, n) => `what came to ${n.A}'s step was the knife that ${n.o} had been carrying on the day ${n.ob.he} died. Nobody had ever found it. ${n.A} wanted to know ` +
    `who had put it there`,
    tried: (f, n) => `${n.A} sat up behind the door with a lamp for three nights. On the third morning there was a button, off the same coat`, close: (f, n) => `${n.A} went on putting the knife ` +
      `out on the step at night, and it was still there every morning` },
  newSong: { needs: 'dead', want: (f, n) => `it was the tune that ${n.o} used to hum over the washing. ${n.A} had never heard it from anyone else, and ${n.o} was ${ago(f)}. ${n.A} wanted to know ` +
    `where the children had it from`,
    tried: (f, n) => `${n.A} asked the mothers, one after another. Each of them had thought that it was her own child's`, close: (f, n) => `${n.A} hummed it at work from then on, so that there ` +
      `would be somebody who did` },
  uphill: { needs: 'work', want: (f, n) => `${n.A} lived from the mill at the bottom of the town, and the wheel had stopped. ${C(n.a.he)} wanted the water back`,
    tried: (f, n) => `${n.A} tried to move the millstones to the top of the town, with eleven people and a rope. They had to be left halfway, in the middle of the street`, close: (f,
      n) => `The wheel turned by itself all that night. ${n.A} had sold the millstones by then` },
  quietBeasts: { needs: 'child', want: (f, n) => `${n.o}, who was small, had begun to go out to them in the evenings and sit against the largest. ${n.A} wanted to know when it would stop, because ` +
    `it would`,
    tried: (f, n) => `${n.A} went out with a spear and stood behind ${n.o} all one evening. None of them so much as looked round`, close: (f, n) => `${n.A} had kept ${n.o} in that evening. ` +
      `${C(n.a.he)} never could say why` },
  warmSnow: { needs: 'dead', want: (f, n) => `it lay on ${n.o}'s grave as deep as on everything else, and ${n.A}, who had not been able to get warm since the burial, went and sat in it. ` +
    `${C(n.a.he)} wanted to know whether ${n.o} had sent it`,
    tried: (f, n) => `${n.A} swept the grave clear, and in the morning it was covered again, and there were no footprints`, close: (f, n) => `${n.A} went up to the grave to see. The grass was the ` +
      `same there as anywhere else` },
  wrongDoors: { needs: 'dead', want: (f, n) => `${n.A} opened the door of the loft and was in a room with ${n.o} in it, ${ago(f)}, mending a shoe. ${n.o} looked up. ${n.A} shut the door, out of ` +
    `surprise, and wanted nothing after that but to find it again`,
    tried: (f, n) => `${n.A} opened every door in the street, by arrangement with the neighbours, and then every door in the next one`, close: (f, n) => `${n.A} went on trying the loft, morning ` +
      `and evening. It was the loft` },
  oneVoice: { needs: 'spouse', want: (f, n) => `${n.o} said to ${n.A} what ${n.ob.he} said every night before the lamp was put out, and there was no sound. ${n.A} wanted to be told that it meant ` +
    `something else`,
    tried: (f, n) => `${n.A} asked ${n.o} to say something else, something small. It could be heard from the street`, close: (f, n) => `${n.o} said it again that night, and it could be heard. ` +
      `${n.A} turned over, and did not answer` },
  extraGuest: { needs: 'dead', want: (f, n) => `${n.A} thought that it was ${n.o}, ${ago(f)}, and laid a place. ${C(n.a.he)} wanted to be sure`,
    tried: (f, n) => `${n.A} counted them all aloud, by name. Everybody had a name, and there was one too many`, close: (f, n) => `${n.A} had laid the extra place that night, and it was not used` },
  tideLights: { needs: 'dead', want: (f, n) => `${n.A} rowed out and looked down, and there was a window with somebody standing at it the way that ${n.o} used to stand. ${n.o} was ${ago(f)}. ` +
    `${n.A} wanted to be seen`,
    tried: (f, n) => `${n.A} let a lamp down on a rope beside the window. Somebody took hold of it, and then let go`, close: (f, n) => `${n.A} sat in the boat and watched. The window was one of ` +
      `the last` },
};
