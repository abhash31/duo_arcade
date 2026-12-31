// The kinds of crime in Detective Duo, and how the clues are worded. It should sound like a police report, not like a cartoon.
// {v} = the victim, {c} = what the culprit is called, {loot} = what was stolen or smuggled, {found} = where the victim was found.
const T = (...list) => list.map((q) => q.split('|')).map(([n, i, how]) => ({ n, i, how }));

// Ordinary things that anybody could have had with them. how = what the doctor or the lab can tell. Several things share one, so it narrows things down.
const WEAPONS = T('hammer|🔨|hit on the head', 'iron rod|🔩|hit on the head', 'heavy torch|🔦|hit on the head', 'walking stick|🦯|hit on the head', 'cricket bat|🏏|hit on the head', 'glass bottle|🍾|hit on the head', 'kitchen knife|🔪|stabbed', 'pair of scissors|✂️|stabbed', 'screwdriver|🪛|stabbed', 'rope|🪢|strangled', 'charger cable|🔌|strangled', 'dupatta|🧣|strangled', 'leather belt|👖|strangled');
const KIDNAP = T('rope|🪢|tied up', 'roll of packing tape|🩹|tied up', 'bunch of cable ties|🔗|tied up', 'dupatta|🧣|tied up', 'box of sleeping pills|💊|drugged', 'bottle of cough syrup|🍯|drugged', 'strip of allergy tablets|🤧|drugged', 'courier jacket|🧥|tricked', 'visitor ID card|🪪|tricked', 'spare SIM card|📱|tricked');
const FIRE = T('petrol can|⛽|a liquid fuel', 'kerosene bottle|🛢️|a liquid fuel', 'tin of paint thinner|🎨|a liquid fuel', 'bottle of spirit|🧪|a liquid fuel', 'matchbox|🔥|an open flame', 'cigarette lighter|🚬|an open flame', 'candle|🕯️|an open flame', 'room heater|🌡️|an overloaded wire', 'extension board|🔌|an overloaded wire', 'electric hot plate|🍳|an overloaded wire');
const POISON = T('packet of rat poison|🐀|pest poison', 'pesticide bottle|🧴|pest poison', 'tin of termite powder|🐜|pest poison', 'can of cockroach spray|🪳|pest poison', 'box of sleeping pills|💊|an overdose of medicine', 'strip of BP tablets|🩸|an overdose of medicine', 'strip of painkillers|🤕|an overdose of medicine', 'bottle of toilet cleaner|🚽|a cleaning chemical', 'can of drain cleaner|🪠|a cleaning chemical', 'bottle of bleach|🧪|a cleaning chemical');
const ROBBERY = T('hammer|🔨|knocked down', 'iron rod|🔩|knocked down', 'heavy torch|🔦|knocked down', 'cricket bat|🏏|knocked down', 'kitchen knife|🔪|held at knifepoint', 'box cutter|🪒|held at knifepoint', 'rope|🪢|tied up', 'roll of packing tape|🩹|tied up', 'packet of chilli powder|🌶️|blinded', 'can of pepper spray|🧴|blinded');
const BAGS = T('suitcase|🧳', 'backpack|🎒', 'laptop bag|💼', 'tiffin bag|🍱', 'camera bag|📷', 'toolbox|🧰', 'cardboard box|📦', 'guitar case|🎸', 'gift box|🎁', 'laundry bag|🧺', 'shopping bag|🛍️', 'cool box|🧊');

const GREED = ['My mother’s operation was on Monday. I saw the money, the lights went out, and I didn’t think.', 'I have been passed over for five years. I told myself they owed me.', 'I lost everything in online betting. I was going to pay it back after one good day.', 'The bank was taking our house. What would you have done?'];
const SMUGGLE = ['They pay more for one trip than I earn in a year. After the first time you can’t say no.', 'I never asked what was inside. I knew, but I never asked.', 'I’ll give you the names. But you have to keep my family safe first.'];
const SERIAL = ['After the first one I waited for the police every day. Nobody came. So I didn’t stop.', 'They were all alone, and nobody was looking for them. That’s how I chose them.', 'You found the phones, didn’t you? I should have thrown them away.'];
const POISONER = ['They were going to close us down and hand it all to somebody else. I wanted to ruin their big night.', 'It was meant for one person. I never thought they would share the food.', 'I only wanted them to fall ill, so the event would fail. I didn’t know how strong it was.'];

/* w = how often it comes up · traces: which wording of the traces fits (1 theft, 2 a victim was found, 3 any scene) · motive: the notes can be about motives
   lab: who can tell what kind of thing was used, and what they say · why: how the suspects and the things go together · end: the solution in one line */
const USE = 'Ordinary things, but that evening each suspect had one of them. One was used in the crime.';
const KINDS = {
  murder: { w: 22, c: 'killer', helper: 'accomplice', things: WEAPONS, traces: 2, motive: true, victim: 'The victim', dead: true, title: 'Murder {at}', head: 'Possible weapons', why: USE,
    where: 'Where did it happen?', what: 'What was the murder weapon?', ask: 'Find out **who** did it, **where** it really happened, and with **what** weapon.',
    intro: '{v}, {about}, was found dead {found}. Drag marks show that the body was moved there after the murder.', lab: ['🩺 Post-mortem report', 'Cause of death: {v} was {how}.'], end: '{v} was {how} with the {t} {p}, and the body was dragged away before the lights came back.' },
  serial: { w: 8, c: 'killer', helper: 'accomplice', things: WEAPONS, traces: 2, confess: SERIAL, victim: 'The third victim', dead: true, title: 'The Third Murder {at}', head: 'Possible weapons', why: USE,
    where: 'Where did it happen?', what: 'What was the murder weapon?', ask: 'Find out **who** the serial killer is, **where** this murder really happened, and with **what** weapon.',
    intro: '{v}, {about}, was found dead {found}. The body had been moved, and only the phone was missing. Police have two unsolved murders from this year with exactly the same pattern. They believe it’s one killer.', lab: ['🩺 Post-mortem report', 'Cause of death: {v} was {how}.'], end: '{v} was {how} with the {t} {p}. The phones of all three victims were found at the killer’s home.' },
  attempt: { w: 12, c: 'attacker', helper: 'accomplice', things: WEAPONS, traces: 2, motive: true, victim: 'The victim, in intensive care', title: 'Attempted Murder {at}', head: 'Possible weapons', why: USE,
    where: 'Where did it happen?', what: 'What was the weapon?', ask: 'Find out **who** did it, **where** it really happened, and with **what** weapon.',
    intro: '{v}, {about}, was found unconscious {found}. Drag marks show that the attack happened somewhere else. {v} is in intensive care and can’t speak yet.', lab: ['🩺 The doctor', '“The injuries are clear. {v} was {how}.”'], end: '{v} was {how} with the {t} {p}. After two operations {v} is out of danger.' },
  kidnap: { w: 13, c: 'kidnapper', helper: 'accomplice', things: KIDNAP, traces: 3, motive: true, victim: 'Missing', title: 'Kidnapping {at}', head: 'What may have been used', why: USE,
    where: 'Where was the victim taken from?', what: 'What was used?', ask: 'Find out **who** the kidnapper is, **where** the victim was taken from, and **what** was used to do it.',
    intro: '{v}, {about}, was missing. An hour later the family got a message from an unknown number: fifty lakh, and no police.', lab: ['👮 Police report', 'First findings: {v} was {how}.'], end: '{v} was {how} with the {t} {p}, and driven away. Police traced the ransom call and found {v} alive in a rented room the next morning.' },
  arson: { w: 11, c: 'arsonist', helper: 'accomplice', things: FIRE, traces: 3, motive: true, victim: 'In hospital with burns', title: 'Arson {at}', head: 'What may have started the fire', why: USE,
    where: 'Where did the fire start?', what: 'What started the fire?', ask: 'Find out **who** set the fire, **where** it started, and **what** it was started with.',
    intro: 'there was thick smoke everywhere, and the fire brigade needed two hours to put the fire out. {v}, {about}, was trapped inside and is in hospital with burns. The fire brigade is sure that it was set on purpose.', lab: ['🧯 Fire brigade report', 'The fire was started with {how}.'], end: 'The fire was started {p} with the {t}. {v} survived, and gave a statement from the hospital bed.' },
  poison: { w: 11, c: 'poisoner', helper: 'accomplice', things: POISON, traces: 3, confess: POISONER, title: 'Poisoned Food {at}', head: 'Possible poisons', why: USE,
    where: 'Where was the poison prepared?', what: 'What was the poison?', ask: 'Find out **who** the poisoner is, **where** the poison was prepared, and **what** it was.',
    intro: 'the food was served. Within an hour {num} people were taken to hospital, and one of them is critical. Tests show that it wasn’t bad food: somebody put something in it.', lab: ['🩺 Blood test', 'The patients’ blood shows {how}.'], end: 'The poison came from the {t}. It was prepared {p}, and mixed into the food just before it was served. Because the doctors knew what it was, all the patients survived.' },
  robbery: { w: 10, c: 'robber', helper: 'accomplice', things: ROBBERY, traces: 3, confess: GREED, victim: 'The guard, injured', guard: true, title: 'Robbery {at}', head: 'What the robber may have used', why: USE,
    where: 'Where was the guard attacked?', what: 'What did the robber use?', ask: 'Find out **who** the robber is, **where** the guard was attacked, and **what** the robber used.',
    intro: '{v}, {about}, was found injured {found}, and {loot} {was} gone. {v} has a concussion and doesn’t remember where it happened.', lab: ['🩺 The doctor', '“From the injuries I can say that the guard was {how}.”'], end: 'The guard was {how} with the {t} {p}. Police found {loot} in the robber’s vehicle.' },
  smuggling: { w: 6, c: 'smuggler', helper: 'partner', things: BAGS, traces: 3, confess: SMUGGLE, goods: ['two kilos of smuggled gold', 'a stolen temple idol', 'a stack of fake 500-rupee notes', 'a packet of illegal drugs', 'a set of forged passports'], title: 'Smuggling {at}', head: 'Where it may be hidden', why: 'That evening each suspect had one of these with them. The goods are in one of them.',
    where: 'Where was the handover?', what: 'What is it hidden in?', ask: 'Find out **who** the smuggler is, **where** the handover was, and **what** the goods are hidden in.',
    intro: 'police sealed the building. They had a tip that {loot} would change hands there during the evening, and the power cut was the perfect moment.', end: 'Police found {loot} in the {t}. The handover had been {p}. Two more people were arrested the next day.' },
  theft: { w: 7, c: 'thief', helper: 'accomplice', things: BAGS, traces: 1, confess: GREED, title: 'Theft {at}', head: 'Where it may be hidden', why: 'That evening each suspect had one of these with them. The stolen goods are in one of them.',
    where: 'Where was the thief?', what: 'What is it hidden in?', ask: 'Find out **who** took it, **where** the thief was during the power cut, and **what** it is hidden in.',
    intro: '{loot} {was} gone. Nobody had left the building, so it had to be still there.', end: 'The thief hid {loot} in the {t} {p}. Everything was returned to its owner.' },
};

/* Every kind of clue has its own witnesses, and each says how they know it. {A} {B} = people, {p} {q} = in the kitchen, {t} {u} = the rope.
   First list: it was so. Second list: it was not. (Nobody may say that they were at the scene themselves, or they'd have seen the crime.) */
const EVIDENCE = {
  at: [[['📹 CCTV', 'The camera on battery backup shows {A} {p} during the whole power cut.'], ['📱 Phone location', '{A}’s phone was {p} during the whole power cut, and {A} was on a call.'], ['🤳 A selfie', '{A} took a photo in the dark. The time and place are saved in it: {A} was {p}.'], ['💂 Security guard', '“I did my round with a torch. {A} was {p} the whole time.”']],
    [['📹 CCTV', 'The camera only covers one side, but it’s clear that {A} was not {p}.'], ['📱 Phone location', 'The Wi-Fi log shows that {A}’s phone was never {p}.'], ['💂 Security guard', '“I know where I saw {A}, and it was not {p}.”']]],
  has: [[['🧤 Fingerprints', 'The only fresh fingerprints on the {t} belong to {A}.'], ['📷 A phone photo', 'In a photo from that evening {A} has the {t}. The time matches the power cut.'], ['🗣️ A witness', '“I used my phone as a torch. {A} had the {t}.”']],
    [['🧤 Fingerprints', 'There are fingerprints on the {t}, but none of them belong to {A}.'], ['🗣️ A witness', '“I talked to {A} in the dark. {A} did not have the {t}.”']]],
  in: [[['👮 Police report', 'The {t} was found {p}, and nobody had moved it since the power cut.'], ['📷 A phone photo', 'A photo from during the power cut shows the {t}. It was {p}.'], ['🔬 Forensic lab', 'Marks in the dust show that the {t} was {p} during the power cut.']],
    [['👮 Police report', 'The {t} was not {p} during the power cut. Police checked twice.'], ['🔬 Forensic lab', 'There’s no trace of the {t} {p}. It was never there.']]],
  or: [[['📱 Phone location', 'The signal is weak: {A}’s phone was either {p} or {q}.'], ['💂 Security guard', '“It was too dark to be sure. {A} was either {p} or {q}.”'], ['📹 CCTV', 'The camera shows which way {A} went. {A} was either {p} or {q}.']]],
  orHas: [[['📹 CCTV', 'The picture is blurred. {A} is holding either the {t} or the {u}.'], ['🗣️ A witness', '“{A} had something in one hand. The {t} or the {u}, I couldn’t see properly.”']]],
  next: [[['📱 Bluetooth log', 'The phones of {A} and {B} were in range of each other. They were right next to each other on the map.'], ['🗣️ A witness', '“{A} and {B} were calling out to each other.” So they were right next to each other on the map.']]],
  nextTo: [[['🗣️ A witness', '“The person right next to {A} had the {t}.” (Next to each other on the map.)'], ['👮 Police report', 'The {t} was in the spot right next to {A} on the map.']]],
  tAt: [null, [['🔬 Forensic lab', 'The team found nothing {p}. The {c} was not there.'], ['👮 Police report', 'Police have ruled one place out: the {c} was not {p}.']]],
  tHas: [null, [['🔬 Forensic lab', 'The {t} was tested and ruled out. The {c} didn’t have it.'], ['👮 Police report', 'The {t} has nothing to do with the crime. The {c} didn’t have it.']]],
  tIn: [[['🔬 Forensic lab', 'Dust from the {c}’s shoes matches only two places. The {c} was either {p} or {q}.'], ['📱 Phone location', 'An unknown phone, almost certainly the {c}’s, was either {p} or {q}.']]],
};
// What suspects say: about themselves, about somebody else, and about a thing. First list: it was so. Second list: it was not.
const SAID = {
  atMe: [['I was {p} the whole time.', 'When the lights went out I was {p}. I stayed there.', 'I was {p}. You can check.', 'I waited {p} until the power was back.'], ['I wasn’t {p}.', 'I was never {p} during the power cut.']],
  hasMe: [['I had the {t} with me. That’s all.', 'Yes, I had the {t}. I needed it for something else.', 'The {t} was with me that evening.'], ['I didn’t have the {t}.', 'I never touched the {t}.']],
  at: [['{A} was {p}. I heard {A} talking there.', 'I know that {A} was {p}.'], ['{A} wasn’t {p}. I’m sure of it.', 'Somebody was {p}, but it wasn’t {A}.']],
  has: [['I saw {A} with the {t}.', '{A} had the {t}.'], ['{A} didn’t have the {t}.', 'Somebody else had the {t}, not {A}.']],
  in: [['The {t} was {p}. I saw it there.', 'I remember the {t}. It was {p}.'], ['The {t} wasn’t {p}.', 'There was no {t} {p}.']],
};
module.exports = { KINDS, EVIDENCE, SAID };
