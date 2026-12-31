// The Indian settings, people and things that Detective Duo mixes into random cases.
// A place is [short name, where they were, icon]; everything else is plain text.
const P = (...list) => list.map((q) => q.split('|')).map(([n, at, i]) => ({ n, at, i }));

const SETTINGS = [
  { id: 'wedding', at: 'at the Jaipur Wedding', victims: ['the richest uncle in the family', 'the matchmaker who knew everybody’s secrets', 'the astrologer who had warned against this wedding'], i: '💍', title: 'the Jaipur Wedding', city: 'a haveli in Jaipur', scene: 'The baraat had just arrived and the dhol was at its loudest',
    loot: ['the bride’s kundan necklace', 'the groom’s emerald kalgi', 'the envelope box with all the shagun', 'the family’s hundred-year-old nath'],
    places: P('terrace|on the terrace|🌇', 'kitchen|in the kitchen|🍛', 'mehendi tent|in the mehendi tent|🌿', 'stable|in the ghodi’s stable|🐎', 'courtyard|in the courtyard|⛲', 'bride’s room|in the bride’s room|👗', 'stage|behind the stage|🎤', 'car park|in the car park|🚗'),
    roles: ['wedding planner', 'photographer', 'caterer', 'mehendi artist', 'dhol player', 'bride’s cousin', 'groom’s chachaji', 'make-up artist', 'tent-house owner'] },
  { id: 'puja', at: 'at the Puja Pandal', victims: ['the club’s feared treasurer', 'a builder who wanted the club’s land', 'the star drummer'], i: '🪔', title: 'the Puja Pandal', city: 'a Durga Puja pandal in Kolkata', scene: 'It was Ashtami night and the queue went round the block',
    loot: ['the goddess’s gold crown', 'the donation box', 'the Best Pandal trophy', 'the silver conch'],
    places: P('bhog kitchen|in the bhog kitchen|🍲', 'club room|in the club room|🎱', 'food stalls|by the food stalls|🍢', 'pond|by the pond|🪷', 'backstage|backstage|🎭', 'idol shed|in the idol maker’s shed|🏺', 'gate|at the lighted gate|💡', 'bookstall|at the bookstall|📚'),
    roles: ['dhaaki', 'club secretary', 'idol maker', 'phuchka seller', 'Rabindrasangeet singer', 'sweet maker', 'light designer', 'drama director', 'schoolteacher'] },
  { id: 'train', at: 'on the Night Train', victims: ['a diamond dealer from Surat', 'a politician travelling under a false name', 'a famous thriller writer'], i: '🚆', title: 'the Night Train', city: 'the night train from Howrah to Delhi', scene: 'Dinner trays were being collected somewhere after Gaya',
    loot: ['a jeweller’s pouch of rubies', 'a scientist’s secret formula', 'a singer’s golden ghungroos', 'a collector’s rarest stamp'],
    places: P('engine|up in the engine cab|🚂', 'pantry car|in the pantry car|🍳', 'coach A1|in coach A1|🛏️', 'coach B2|in coach B2|💺', 'corridor|in the corridor by the door|🚪', 'luggage van|in the luggage van|📦', 'guard’s cabin|in the guard’s cabin|🚩', 'washroom|by the washroom|🚿'),
    roles: ['ticket examiner', 'pantry cook', 'retired colonel', 'travelling magician', 'medical student', 'saree trader', 'news reporter', 'chess champion', 'railway engineer'] },
  { id: 'tea', at: 'at the Tea Estate', victims: ['the owner of the estate', 'a visiting tea baron', 'the estate’s old accountant'], i: '🍃', title: 'the Darjeeling Tea Estate', city: 'a tea estate in Darjeeling', scene: 'Fog had rolled in over the hills just before the big auction',
    loot: ['the season’s most expensive tea', 'the silver teapot', 'the secret blending book', 'the auction money'],
    places: P('tasting room|in the tasting room|🍵', 'drying loft|in the drying loft|🌬️', 'glasshouse|in the glasshouse|🌱', 'verandah|on the bungalow verandah|🏡', 'toy train halt|at the toy train halt|🚞', 'library|in the library|📖', 'store room|in the store room|🗝️', 'viewpoint|at the viewpoint|⛰️'),
    roles: ['tea taster', 'estate manager', 'bungalow cook', 'mountain guide', 'auctioneer', 'botanist', 'toy train driver', 'novelist', 'schoolteacher'] },
  { id: 'goa', at: 'at the Goa Guest House', victims: ['a guest who had paid for everything in gold', 'the landlord who wanted to sell the house', 'a retired smuggler'], i: '🏖️', title: 'the Goa Guest House', city: 'an old Portuguese guest house in Goa', scene: 'The band had just started its last song of the evening',
    loot: ['an old Portuguese treasure map', 'the grandmother’s pearl rosary', 'the bebinca recipe', 'a sea captain’s gold compass'],
    places: P('beach shack|in the beach shack|🏖️', 'balcony|on the balcony|🌅', 'chapel|in the little chapel|⛪', 'jetty|on the jetty|⛵', 'garden|in the cashew garden|🌴', 'music room|in the music room|🎹', 'wine cellar|in the cellar|🍷', 'scooter shed|in the scooter shed|🛵'),
    roles: ['guest house owner', 'trumpet player', 'fisherman', 'yoga teacher', 'baker', 'scooter mechanic', 'history professor', 'surfer', 'painter'] },
  { id: 'film', at: 'on the Film Set', victims: ['the film’s ruthless producer', 'the superstar nobody could stand', 'a gossip journalist'], i: '🎬', title: 'the Film Set', city: 'a film studio in Mumbai', scene: 'It was the forty-second retake of the rain song',
    loot: ['the hero’s lucky sunglasses', 'the only copy of the script', 'the lifetime achievement trophy', 'the heroine’s diamond maang tikka'],
    places: P('make-up van|in the make-up van|💄', 'rain set|on the rain set|🌧️', 'edit room|in the edit room|🎞️', 'canteen|in the canteen|🍽️', 'costume room|in the costume room|👘', 'dance floor|on the dance floor|💃', 'fake palace|in the cardboard palace|🏰', 'sound booth|in the sound booth|🎧'),
    roles: ['director', 'stunt double', 'spot dada', 'playback singer', 'choreographer', 'villain', 'costume designer', 'script writer', 'producer’s nephew'] },
  { id: 'society', at: 'at the Housing Society', victims: ['the richest flat owner in the building', 'the builder of the society', 'the aunty who filmed everybody'], i: '🏢', title: 'the Housing Society', city: 'a housing society in Pune', scene: 'The Ganpati aarti was about to begin',
    loot: ['Bappa’s silver modak', 'the maintenance fund', 'the antakshari trophy', 'the secretary’s golden pen'],
    places: P('clubhouse|in the clubhouse|🏓', 'rooftop|on the rooftop|🌃', 'lift|in the lift|🛗', 'parking|in the parking|🅿️', 'garden|in the garden|🌳', 'gym|in the gym|🏋️', 'pump room|in the pump room|💧', 'gate|at the security gate|🚧'),
    roles: ['society secretary', 'yoga aunty', 'IT engineer', 'watchman', 'tuition teacher', 'retired judge', 'food vlogger', 'plumber', 'cricket coach'] },
  { id: 'palace', at: 'at the Lake Palace', victims: ['the last maharaja of the palace', 'an art collector from Delhi', 'the hotel’s new owner'], i: '🦚', title: 'the Lake Palace', city: 'a palace hotel in Udaipur', scene: 'The puppet show had the whole hall laughing',
    loot: ['the peacock emerald', 'the maharani’s hand mirror', 'the royal sword’s ruby', 'a tiny gold elephant'],
    places: P('boat jetty|on the boat jetty|🛶', 'mirror hall|in the hall of mirrors|🪞', 'elephant gate|at the elephant gate|🐘', 'royal kitchen|in the royal kitchen|🫕', 'rose garden|in the rose garden|🌹', 'puppet stage|behind the puppet stage|🎎', 'tower|up in the tower|🗼', 'spa|in the spa|🛁'),
    roles: ['puppeteer', 'hotel manager', 'royal cousin', 'boatman', 'sitar player', 'chef', 'antique dealer', 'tour guide', 'miniature painter'] },
  { id: 'cricket', at: 'at the Stadium', victims: ['a bookie in a white suit', 'the hated team selector', 'the star batsman’s agent'], i: '🏏', title: 'the Last Over', city: 'a cricket stadium in Chennai', scene: 'Six runs were needed from the last over',
    loot: ['the winners’ trophy', 'the captain’s lucky bat', 'the World Cup signed ball', 'the toss coin from 1983'],
    places: P('dressing room|in the dressing room|👕', 'press box|in the press box|🎙️', 'scoreboard|behind the scoreboard|🔢', 'nets|in the practice nets|🥅', 'filter coffee stall|at the filter coffee stall|☕', 'roller shed|in the roller shed|🚜', 'VIP stand|in the VIP stand|🎩', 'physio room|in the physio room|🩹'),
    roles: ['wicketkeeper', 'umpire', 'commentator', 'groundskeeper', 'team physio', 'superfan', 'coffee seller', 'scorer', 'team owner'] },
  { id: 'biryani', at: 'at the Biryani House', victims: ['the owner of the biryani house', 'a restaurant chain boss who wanted the recipe', 'the city’s cruellest food critic'], i: '🍚', title: 'the Secret Biryani', city: 'a famous biryani house in Hyderabad', scene: 'The first deg of the night was about to be opened',
    loot: ['the hundred-year-old masala recipe', 'the Nizam’s silver spoon', 'the box of finest saffron', 'the day’s cash box'],
    places: P('spice room|in the spice room|🌶️', 'charcoal yard|in the charcoal yard|🔥', 'family hall|in the family hall|👨‍👩‍👧', 'cash counter|at the cash counter|💰', 'paan shop|at the paan shop next door|🍃', 'cold store|in the cold store|🧊', 'roof|on the roof|🌙', 'back lane|in the back lane|🐈'),
    roles: ['head cook', 'cashier', 'food critic', 'pearl merchant', 'waiter', 'delivery rider', 'rival cook', 'shayar', 'spice trader'] },
  { id: 'mango', at: 'at the Mango Festival', victims: ['the biggest landlord in the village', 'the chief judge of the festival', 'a mango exporter with many enemies'], i: '🥭', title: 'the Mango Festival', city: 'a mango orchard in Ratnagiri', scene: 'The judges were licking their fingers over the final round',
    loot: ['the prize-winning Alphonso', 'the golden mango trophy', 'the grandfather’s grafting diary', 'the auction cheque'],
    places: P('treehouse|in the treehouse|🌳', 'packing shed|in the packing shed|📦', 'well|by the old well|🪣', 'pickle kitchen|in the pickle kitchen|🫙', 'bullock cart|on the bullock cart|🐂', 'judges’ tent|in the judges’ tent|⛺', 'juice stall|at the juice stall|🧃', 'farmhouse|in the farmhouse|🏠'),
    roles: ['orchard owner', 'pickle maker', 'festival judge', 'truck driver', 'juice seller', 'village sarpanch', 'bird watcher', 'exporter', 'kabaddi champion'] },
  { id: 'kerala', at: 'on the Houseboat', victims: ['the owner of the houseboats', 'a spice merchant with three passports', 'the boat race’s sponsor'], i: '🛶', title: 'the Houseboat', city: 'a houseboat party in Alleppey', scene: 'The snake boats were lining up for the big race',
    loot: ['the snake boat race cup', 'a temple elephant’s gold nettipattam', 'a chest of old black pepper', 'the Kathakali king’s crown'],
    places: P('upper deck|on the upper deck|🌞', 'galley|in the galley|🐟', 'engine room|in the engine room|⚙️', 'coir hut|in the coir hut|🧶', 'toddy shop|at the toddy shop|🥥', 'paddy field|by the paddy field|🌾', 'boat shed|in the snake boat shed|🚣', 'green room|in the Kathakali green room|🎭'),
    roles: ['boat captain', 'Kathakali dancer', 'ayurveda doctor', 'coir maker', 'rowing champion', 'fish curry cook', 'spice farmer', 'wildlife photographer', 'nurse on holiday'] },
];

const ITEMS = [['steel tiffin', '🍱'], ['dhol', '🥁'], ['umbrella', '☂️'], ['harmonium', '🪗'], ['matka', '🏺'], ['pressure cooker', '🍲'], ['suitcase', '🧳'], ['cricket kit bag', '🏏'], ['mithai box', '🍬'], ['backpack', '🎒'], ['laundry basket', '🧺'], ['guitar case', '🎸'], ['bedding roll', '🛏️'], ['flower basket', '💐'], ['toolbox', '🧰'], ['bucket', '🪣']]
  .map(([n, i]) => ({ n, i }));

const PEOPLE = {
  f: ['Aditi', 'Bhavna', 'Charu', 'Deepa', 'Esha', 'Farah', 'Gauri', 'Harleen', 'Ishita', 'Jaya', 'Kavya', 'Lakshmi', 'Meera', 'Nandini', 'Pooja', 'Rukhsar', 'Sushma', 'Tanvi', 'Usha', 'Vidya', 'Zoya'],
  m: ['Arjun', 'Bikram', 'Chetan', 'Debashish', 'Eshan', 'Faisal', 'Gopal', 'Harpreet', 'Imran', 'Joseph', 'Karthik', 'Lalit', 'Manoj', 'Nikhil', 'Omkar', 'Pranav', 'Rohan', 'Suresh', 'Tenzing', 'Utpal', 'Vikram', 'Yusuf'],
  faces: { f: ['👩🏽', '👵🏽', '👩🏽‍🦱', '👩🏾', '👩🏽‍🦳', '👧🏽'], m: ['👨🏽', '👴🏽', '🧔🏽', '👨🏾', '👨🏽‍🦱', '👨🏽‍🦳'] },
};

// Everything here could have been the weapon: [name, icon, what it did]
const WEAPONS = [['belan', '🪵', 'hit'], ['iron tawa', '🍳', 'hit'], ['cricket bat', '🏏', 'hit'], ['walking stick', '🦯', 'hit'], ['brass lamp', '🪔', 'hit'], ['marble elephant', '🐘', 'hit'], ['dumbbell', '🏋️', 'hit'], ['hammer', '🔨', 'hit'], ['kitchen knife', '🔪', 'stabbed'], ['antique sword', '🗡️', 'stabbed'], ['tailor’s scissors', '✂️', 'stabbed'], ['silk dupatta', '🧣', 'strangled'], ['rope', '🪢', 'strangled'],
  ['poisoned laddoo', '🟠', 'poisoned'], ['poisoned chai', '🫖', 'poisoned'], ['poisoned paan', '🌿', 'poisoned'], ['cobra basket', '🐍', 'poisoned'], ['old pistol', '🔫', 'shot']].map(([n, i, how]) => ({ n, i, how }));

// Things you can find out about a person. Each has values: [in the notes, trace after a theft, trace after an attack].
// {v} = the victim's name, {c} = thief / killer / attacker
const three = (list, f) => list.map(f);
const TRAITS = [
  { n: 'Clothes', i: '👕', v: three(['red', 'blue', 'yellow'], (c) => [`wears ${c}`, `A ${c} thread is caught on the broken lock.`, `A ${c} thread is caught in {v}’s watch strap.`]) },
  { n: 'Shoes', i: '👣', v: three([['chappals', 'dusty chappal'], ['juttis', 'pointed jutti'], ['sneakers', 'muddy sneaker']], ([a, b]) => [`wears ${a}`, `There’s a ${b} print right where the loot was.`, `There’s a ${b} print right next to where {v} was found.`]) },
  { n: 'Smell', i: '👃', v: three([['coconut oil', 'coconut hair oil'], ['sandalwood', 'sandalwood'], ['rose attar', 'rose attar']], ([a, b]) => [`smells of ${a}`, `The empty case smells of ${b}.`, `{v}’s shawl smells of ${b}. It isn’t {v}’s own.`]) },
  { n: 'Snack', i: '😋', v: three([['drinking chai', 'a drop of chai'], ['eating a samosa', 'samosa crumbs'], ['chewing paan', 'a paan stain']], ([a, b]) => [`was ${a}`, `The thief left ${b} on the floor.`, `The {c} left ${b} next to {v}.`]) },
  { n: 'Hands', i: '✋', v: three(['left', 'right'], (h) => [`is ${h}-handed`, `The knot on the rope was tied by a ${h}-handed person.`, `The threatening note in {v}’s pocket was written by a ${h}-handed person.`]) },
  { n: 'Height', i: '📏', v: [['is tall', 'The loot was on a high shelf with no stool nearby: the thief is tall.', 'The fuse box is very high up, and somebody switched it off without a stool: the {c} is tall.'], ['is short', 'The thief squeezed through a tiny window: the thief is short.', 'The {c} got away through a tiny window: the {c} is short.']] },
];
// Only for attacks. The last text is the confession at the end.
const MOTIVE = { n: 'Motives', i: '💢', v: [
  ['owed {v} a lot of money', 'A torn IOU was in {v}’s hand. This was about a debt.', 'I could never have paid it all back. Every month {v} wanted more.'],
  ['was being blackmailed by {v}', 'A page is ripped from {v}’s little book of secrets. This was about blackmail.', '{v} knew my secret, and made me pay for it for eleven years.'],
  ['would inherit from {v}', '{v}’s will was lying open on the table. This was about an inheritance.', 'It should have been mine long ago. And tomorrow {v} was going to change the will.'],
  ['was jealous of {v}', 'Somebody scratched {v}’s face out of every photo. This was about jealousy.', 'All my life it was {v} this and {v} that. Nobody ever clapped for me.'],
  ['was cheated by {v} in business', 'A contract with a forged signature was in {v}’s bag. This was about a crooked deal.', '{v} took my shop, my savings and my name, and then smiled at me tonight.'],
  ['loved the same person as {v}', 'Half a love letter was under {v}’s chair. This was about love.', 'We were going to run away together. Then came {v}, with a ring.'],
].map(([note, trace, why]) => [note, trace, trace, why]) };
const GREED = ['I only wanted to look at it. Then the lights went out, and my hands were faster than my head.', 'Do you know what they pay me here? Do you?', 'I would have got away with it, if you two didn’t talk so much.', 'It belonged to my grandmother before it was ever theirs!', 'I was going to put it back. Tomorrow. Maybe.', 'Fine. But admit it, the plan was brilliant.'];

const SOURCES = ['📹 CCTV', '📒 Watchman’s register', '🤳 A selfie', '👵🏽 The aunty next door', '☕ The chaiwala', '🧒🏽 A little boy', '📞 A phone call', '🧾 A receipt', '🐕 Sheru the dog', '📸 A family photo', '🛺 The auto driver', '📰 The newspaper boy'];

module.exports = { SETTINGS, ITEMS, WEAPONS, PEOPLE, TRAITS, MOTIVE, GREED, SOURCES };
