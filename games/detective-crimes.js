// The kinds of crime in Detective Duo, and how the clues are worded.
// {v} = the victim, {c} = what the culprit is called, {loot} = what was stolen or smuggled, {found} = where it was found.
const T = (...list) => list.map((q) => q.split('|')).map(([n, i, how]) => ({ n, i, how }));

// how = what the doctor (or fire officer…) can tell about it. Several things share the same one, so it narrows things down.
const WEAPONS = T('belan|🪵|hit', 'iron tawa|🍳|hit', 'cricket bat|🏏|hit', 'walking stick|🦯|hit', 'brass lamp|🪔|hit', 'marble elephant|🐘|hit', 'dumbbell|🏋️|hit', 'hammer|🔨|hit', 'kitchen knife|🔪|stabbed', 'antique sword|🗡️|stabbed', 'pair of scissors|✂️|stabbed', 'silk dupatta|🧣|strangled', 'rope|🪢|strangled', 'telephone wire|☎️|strangled',
  'poisoned laddoo|🟠|poisoned', 'poisoned chai|🫖|poisoned', 'poisoned paan|🌿|poisoned', 'cobra basket|🐍|poisoned', 'old pistol|🔫|shot', 'hunting rifle|🎯|shot');
const KIDNAP = T('rope|🪢|tied up', 'roll of tape|🩹|tied up', 'bedsheet|🛏️|tied up', 'bicycle chain|⛓️|tied up', 'drugged lassi|🥛|drugged', 'drugged paan|🌿|drugged', 'drugged laddoo|🟠|drugged', 'big trunk|🧳|carried off in something big', 'laundry basket|🧺|carried off in something big', 'gunny sack|💰|carried off in something big', 'fake police badge|👮|tricked', 'forged letter|✉️|tricked', 'toy pistol|🔫|tricked');
const FIRE = T('petrol can|⛽|fuel', 'kerosene bottle|🍾|fuel', 'tin of paint thinner|🪣|fuel', 'matchbox|📦|an open flame', 'candle|🕯️|an open flame', 'brass diya|🪔|an open flame', 'mosquito coil|🌀|an open flame', 'firecracker packet|🧨|sparks', 'old room heater|♨️|sparks', 'car battery|🔋|sparks', 'broken iron|🔌|sparks');
const POISON = T('rat poison|🐀|bitter', 'datura flower|🌺|bitter', 'pesticide bottle|🧴|bitter', 'neem tonic|🌿|bitter', 'fake sugar|🧂|sweet', 'cough syrup|🍯|sweet', 'old mithai|🍬|sweet', 'snake venom|🐍|of nothing at all', 'sleeping pill box|💊|of nothing at all', 'white powder|⚪|of nothing at all');
const ROBBERY = T('country pistol|🔫|threatened', 'sword|🗡️|threatened', 'butcher’s knife|🔪|threatened', 'lathi|🦯|knocked down', 'iron rod|🪈|knocked down', 'hammer|🔨|knocked down', 'cricket bat|🏏|knocked down', 'rope|🪢|tied up', 'roll of tape|🩹|tied up', 'chilli powder|🌶️|blinded', 'pepper spray|🧴|blinded');
const BAGS = T('steel tiffin|🍱', 'dhol|🥁', 'umbrella|☂️', 'harmonium|🪗', 'matka|🏺', 'pressure cooker|🍲', 'suitcase|🧳', 'cricket kit bag|🏏', 'mithai box|🍬', 'backpack|🎒', 'laundry basket|🧺', 'guitar case|🎸', 'bedding roll|🛏️', 'flower basket|💐', 'toolbox|🧰', 'bucket|🪣');

const GREED = ['I only wanted to look at it. Then the lights went out, and my hands were faster than my head.', 'Do you know what they pay me here? Do you?', 'I would have got away with it, if you two didn’t talk so much.', 'It belonged to my grandmother before it was ever theirs!', 'I was going to put it back. Tomorrow. Maybe.', 'Fine. But admit it, the plan was brilliant.'];
const SMUGGLE = ['One last trip, they promised me. It’s always one last trip.', 'I’m only the small fish. The big one will never sit in this chair.', 'Eleven borders, nine years, not one mistake. And then you two.', 'Everybody buys it. Everybody. But only I get the handcuffs.'];
const SERIAL = ['You want a reason? There is no reason. That’s what frightens you.', 'I wanted to see if anybody was clever enough. Took you long enough.', 'Three names, three cities. You would have found the fourth one tomorrow.', 'They all laughed at me once, at the same school, in the same year. Look it up.'];
const POISONER = ['Forty years I cooked for them. Not one of them ever said thank you.', 'It was only meant to make them sick, so the feast would be cancelled!', 'They were going to throw my family out in the morning. And they were celebrating it.', 'I wanted one person to eat it. Then they started sharing plates.'];

/* w = how often it comes up · traces: which wording of the traces fits (1 theft, 2 a body was found, 3 any scene) · motive: the notes can be about motives
   lab: who can tell what kind of thing was used, and what they say · end: the solution in one line */
const KINDS = {
  murder: { w: 20, c: 'killer', helper: 'accomplice', things: WEAPONS, traces: 2, motive: true, victim: 'The victim', dead: true, title: 'Murder {at}', head: 'Possible weapons',
    where: 'Where did it happen?', what: 'What was the murder weapon?', ask: 'Find out **who** did it, **where** it really happened, and with **what** weapon.',
    intro: '{v}, {about}, was found dead {found}. The body had been moved there, so nobody knows where it really happened.', lab: ['🩺 The doctor', '“No doubt about it: {v} was {how}.”'], end: '{v} was {how} with the {t} {p}, and carried away in the dark.' },
  serial: { w: 10, c: 'killer', helper: 'accomplice', things: WEAPONS, traces: 2, confess: SERIAL, victim: 'The third victim', dead: true, title: 'The Serial Killer {at}', head: 'Possible weapons',
    where: 'Where did it happen?', what: 'What was the murder weapon?', ask: 'Stop the serial killer: find out **who** it is, **where** this murder really happened, and with **what** weapon.',
    intro: '{v}, {about}, was found dead {found}, with a {card} on the chest. It’s the third murder this month with the same calling card. The body had been moved.', lab: ['🩺 The doctor', '“Same killer, new weapon. This time {v} was {how}.”'], end: '{v} was {how} with the {t} {p}, and carried away in the dark. There won’t be a fourth.' },
  attempt: { w: 11, c: 'attacker', helper: 'accomplice', things: WEAPONS, traces: 2, motive: true, victim: 'The victim, alive', title: 'Attempted Murder {at}', head: 'Possible weapons',
    where: 'Where did it happen?', what: 'What was the weapon?', ask: 'Find out **who** did it, **where** it really happened, and with **what** weapon.',
    intro: '{v}, {about}, was found unconscious {found}. {v} will live, but remembers nothing, and was carried there from somewhere else.', lab: ['🩺 The doctor', '“{v} was lucky. I can tell you this much: {v} was {how}.”'], end: '{v} was {how} with the {t} {p}, but pulled through thanks to the doctor.' },
  kidnap: { w: 14, c: 'kidnapper', helper: 'accomplice', things: KIDNAP, traces: 3, motive: true, victim: 'Kidnapped', title: 'Kidnapping {at}', head: 'What the kidnapper may have used',
    where: 'Where was the victim grabbed?', what: 'What did the kidnapper use?', ask: 'Find out **who** the kidnapper is, **where** the victim was grabbed, and **what** was used to do it.',
    intro: '{v}, {about}, had disappeared. A ransom note was lying {found}: “Five crore, or you will never see {v} again.”', lab: ['👁️ Somebody at a window', '“I only saw shadows. But {v} was {how}, I’m sure of it.”'], end: '{v} was {how} with the {t} {p}. The police found {v} in a locked shed that same night: hungry, angry and safe.' },
  arson: { w: 12, c: 'arsonist', helper: 'accomplice', things: FIRE, traces: 3, motive: true, victim: 'The target, badly burnt', title: 'Arson {at}', head: 'What may have started the fire',
    where: 'Where was the arsonist when the lights were off?', what: 'What started the fire?', ask: 'Find out **who** set the fire, **where** they prepared it, and **what** they started it with.',
    intro: 'a door was in flames, and {v}, {about}, was trapped behind it. {v} was pulled out just in time and is in hospital. This was no accident: somebody prepared the fire while it was dark.', lab: ['🧯 The fire officer', '“This fire was started with {how}. I’d bet my helmet on it.”'], end: 'The fire was prepared {p} and started with the {t}. {v} will recover.' },
  poison: { w: 11, c: 'poisoner', helper: 'accomplice', things: POISON, traces: 3, confess: POISONER, title: 'The Poisoned Feast {at}', head: 'Possible poisons',
    where: 'Where was the poison mixed in?', what: 'What was the poison?', ask: 'Find out **who** the poisoner is, **where** the poison was mixed in, and **what** it was.',
    intro: 'dinner was served. An hour later {num} guests were in hospital, two of them fighting for their lives. Somebody had poisoned the food.', lab: ['🤢 A sick guest', '“I noticed it too late. The food tasted {how}.”'], end: 'The {t} was mixed into the food {p}. Thanks to you the doctors knew what to give, and everybody survived.' },
  robbery: { w: 9, c: 'robber', helper: 'accomplice', things: ROBBERY, traces: 3, confess: GREED, victim: 'The guard, hurt', guard: true, title: 'Armed Robbery {at}', head: 'Possible weapons',
    where: 'Where was the guard attacked?', what: 'What was the weapon?', ask: 'Find out **who** the robber is, **where** the guard was attacked, and with **what** weapon.',
    intro: '{v}, {about}, was lying hurt {found}, and {loot} {was} gone. The guard saw nobody’s face, and doesn’t know where it happened.', lab: ['🩺 The doctor', '“The guard was {how}, that much is clear.”'], end: 'The guard was {how} with the {t} {p}. {Loot} {was} back in the safe by morning.' },
  smuggling: { w: 7, c: 'smuggler', helper: 'partner', things: BAGS, traces: 3, confess: SMUGGLE, goods: ['twelve gold biscuits', 'a stolen Chola idol', 'a bundle of fake notes', 'a tiger skin', 'a packet of blood diamonds', 'forty forged passports'], title: 'The Smuggler {at}', head: 'What it may be hidden in',
    where: 'Where was the handover?', what: 'What is it hidden in?', ask: 'Find out **who** the smuggler is, **where** the handover was, and **what** the goods are hidden in.',
    intro: 'the police got a call: {loot} had just changed hands here, in the dark. The smuggler is still among the guests.', end: '{Loot}, hidden in the {t}, changed hands {p}. The whole ring was arrested by sunrise.' },
  theft: { w: 6, c: 'thief', helper: 'helper', things: BAGS, traces: 1, confess: GREED, title: 'The Case of {title}', head: 'The things',
    where: 'Where was the thief?', what: 'What is the loot hidden in?', ask: 'Find out **who** took it, **where** the thief was, and **what** the loot is hidden in.',
    intro: '{loot} {was} gone!', end: '{Loot} had been hidden in the {t} {p}.' },
};
const CARDS = ['black rose', 'torn playing card', 'burnt photograph', 'broken chess king', 'red paper boat', 'single white glove'];

/* Every kind of clue has its own witnesses, and each says how they know it. {A} {B} = people, {p} {q} = in the kitchen, {t} {u} = the rope.
   First list: it was so. Second list: it was not. */
const EVIDENCE = {
  at: [[['📹 CCTV', 'The battery camera shows {A} {p}, from the moment the lights went out until they came back.'], ['📱 Phone company', '{A} made a long call during the power cut. The phone was {p} all that time.'], ['🤳 A selfie', '{A} got bored in the dark and took a selfie. It was taken {p}.'], ['📒 The watchman', '“My torch works! I saw {A} {p}, and nobody left before the lights came back.”']],
    [['📹 CCTV', 'There’s a battery camera {p}. {A} isn’t on it.'], ['🕯️ The candle boy', '“I took candles to everybody {p}. {A} wasn’t there.”'], ['📒 The watchman', '“I was {p} myself with my torch. {A} never came there.”']]],
  has: [[['🧤 Fingerprints', 'The only fresh fingerprints on the {t} are from {A}.'], ['🧾 A receipt', 'The {t} was handed out that evening, and {A} signed for it.'], ['📸 A photo', 'A flash photo from the power cut shows {A} holding the {t}.'], ['🍵 The chaiwala', '“I bumped into {A} in the dark and nearly dropped my kettle. {A} was carrying the {t}.”']],
    [['🧤 Fingerprints', 'There are fingerprints all over the {t}, but none from {A}.'], ['📸 A photo', 'A flash photo from the power cut shows {A}, but not with the {t}.'], ['🍵 The chaiwala', '“I gave {A} a cup in the dark. {A} didn’t have the {t}.”']]],
  in: [[['🐕 Sheru the police dog', 'Sheru sniffed the {t} and followed the trail. It was {p} when the lights were off.'], ['🔬 The lab', 'Fresh marks {p} were made by the {t}. It was there during the power cut.'], ['📸 A photo', 'A flash photo taken {p} during the power cut shows the {t}.']],
    [['🐕 Sheru the police dog', 'Sheru sniffed the {t}, then searched {p}, and just yawned. It was never there.'], ['📸 A photo', 'A flash photo shows everything {p} during the power cut. The {t} isn’t there.']]],
  or: [[['📱 Phone company', '{A}’s phone was either {p} or {q}. The signal can’t tell which.'], ['👵🏽 The aunty next door', '“I saw {A} from my window, either {p} or {q}. I didn’t have my glasses on.”'], ['👣 Footprints', '{A}’s wet footprints stop at a fork. {A} was either {p} or {q}.']]],
  orHas: [[['🧒🏽 A little boy', '“{A} was hiding something under a cloth! It was the {t} or the {u}.”'], ['📸 A blurry photo', '{A} is carrying either the {t} or the {u}. It’s too blurry to say.'], ['🧾 A torn receipt', '{A} signed for one thing that evening: the {t} or the {u}. The rest is torn off.']]],
  next: [[['👂 Two witnesses', '{A} and {B} heard each other cough in the dark. They were right next to each other on the map.'], ['🔦 A torch', '{A} borrowed a torch from {B}, who was right next door on the map.']]],
  nextTo: [[['👂 A noise', '{A} heard somebody right next door fiddling with the {t}. So it was next to {A} on the map.'], ['👵🏽 The aunty next door', '“Whoever had the {t} was in the spot right beside {A}. I know that sound.”']]],
  tAt: [null, [['👮 The inspector', '“We went over every inch {p}. The {c} was never there.”'], ['🐕 Sheru the police dog', 'Sheru knows the {c}’s smell by now. There’s none of it {p}.']]],
  tHas: [null, [['🔬 The lab', 'The {t} was tested twice and is clean. The {c} didn’t have it.'], ['👮 The inspector', '“You can forget about the {t}. It has nothing to do with the crime.”']]],
  tIn: [[['🔬 The lab', 'The {c} left a little dust behind. It only exists in two spots: the {c} was either {p} or {q}.'], ['🐕 Sheru the police dog', 'Sheru followed the {c}’s smell to two spots. The {c} was either {p} or {q}.']]],
};
// What suspects say: about themselves, about somebody else, and about a thing. First list: it was so. Second list: it was not.
const SAID = {
  atMe: [['I was {p} the whole time.', 'When it went dark I was {p}, and I didn’t move.', 'Me? I was {p}. Ask anybody!', 'I sat {p} and waited for the lights.'], ['I wasn’t {p}, I swear.', 'I was never {p}. Why would I be?']],
  hasMe: [['I had the {t} with me, and nothing else.', 'I was holding the {t} the whole time.', 'Yes, I had the {t}. Is that a crime?'], ['I never touched the {t}.', 'The {t}? I didn’t have it.']],
  at: [['I know {A}’s voice anywhere. {A} was {p}.', 'You should know that {A} was {p}.'], ['{A} wasn’t {p}. I’m sure of it.', 'Whoever was {p}, it wasn’t {A}.']],
  has: [['I saw {A} with the {t}.', 'It was {A} who had the {t}.'], ['{A} didn’t have the {t}, I can promise you that.', 'Somebody had the {t}, but not {A}.']],
  in: [['The {t} was {p}. I noticed it.', 'If you’re looking for the {t}: it was {p}.'], ['The {t} wasn’t {p}, I’m sure.', 'There was no {t} {p}.']],
};
module.exports = { KINDS, CARDS, EVIDENCE, SAID };
