// The Indian settings and people that Detective Duo mixes into random cases (the crimes and the clues: detective-crimes.js).
// It should always sound like something that could really happen. Every text needs a twin in detective-hinglish.js.
// scene: what was going on, and why the power went ({m} = for how many minutes). A place is [short name, where they were, icon].
const P = (...list) => list.map((q) => q.split('|')).map(([n, at, i]) => ({ n, at, i }));

const SETTINGS = [
  { id: 'wedding', at: 'at the Jaipur Wedding', i: '💍', title: 'the Jaipur Wedding', scene: 'It was the night of the sangeet at a wedding hotel in Jaipur. Around 10 pm the transformer outside blew, and the whole place was dark for {m} minutes.',
    victims: ['a relative of the bride, who was paying for the wedding', 'the owner of the catering company', 'the groom’s business partner'], loot: ['the bride’s gold jewellery', 'the cash gifts from the guests', 'the hotel’s cash collection', 'a diamond ring worth nine lakh'],
    places: P('terrace|on the terrace|🌇', 'kitchen|in the kitchen|🍛', 'lawn|on the lawn|🌿', 'lobby|in the lobby|🛎️', 'store room|in the store room|🗄️', 'bride’s room|in the bride’s room|👗', 'backstage|behind the stage|🎤', 'car park|in the car park|🚗'),
    roles: ['wedding planner', 'photographer', 'caterer', 'mehendi artist', 'DJ', 'bride’s cousin', 'groom’s cousin', 'make-up artist', 'hotel manager'] },
  { id: 'puja', at: 'at the Puja Pandal', i: '🪔', title: 'the Puja Pandal', scene: 'It was Ashtami night at a Durga Puja pandal in south Kolkata. Just after midnight the overloaded generator gave up, and it took {m} minutes to bring the lights back.',
    victims: ['the treasurer of the puja committee', 'a local builder who sponsored the pandal', 'the contractor who built the pandal'], loot: ['the donation box', 'the gold ornaments of the idol', 'the sponsors’ cash', 'the committee’s laptop with all the accounts'],
    places: P('bhog kitchen|in the bhog kitchen|🍲', 'club room|in the club room|🎱', 'food stalls|by the food stalls|🍢', 'pond|by the pond|🪷', 'backstage|behind the stage|🎭', 'generator|by the generator|⚙️', 'main gate|at the main gate|💡', 'office|in the committee office|🗂️'),
    roles: ['club secretary', 'electrician', 'food stall owner', 'dhaaki', 'decorator', 'committee member', 'security guard', 'priest', 'local shopkeeper'] },
  { id: 'train', at: 'on the Night Train', i: '🚆', title: 'the Night Train', scene: 'The night train from Howrah to Delhi stopped near Gaya with an electrical fault. The coaches were dark for {m} minutes.',
    victims: ['a jewellery trader from Kolkata', 'a property dealer travelling to a court hearing', 'a contractor carrying tender papers'], loot: ['a trader’s bag of gold chains', 'a passenger’s bag with six lakh in cash', 'a businessman’s laptop', 'a bride’s wedding jewellery'],
    places: P('pantry car|in the pantry car|🍳', 'coach A1|in coach A1|🛏️', 'coach B2|in coach B2|💺', 'coach B3|in coach B3|🪟', 'vestibule|in the vestibule|🚪', 'luggage van|in the luggage van|📦', 'guard’s cabin|in the guard’s cabin|🚩', 'washroom|by the washroom|🚿'),
    roles: ['ticket examiner', 'pantry worker', 'coach attendant', 'retired bank officer', 'medical student', 'saree trader', 'insurance agent', 'soldier on leave', 'railway technician'] },
  { id: 'tea', at: 'at the Tea Estate', i: '🍃', title: 'the Darjeeling Tea Estate', scene: 'Heavy rain had brought down a power line at a tea estate near Darjeeling. In the evening the factory and the bungalow were dark for {m} minutes.',
    victims: ['the owner of the estate', 'the estate’s accountant', 'a buyer who had come for the auction'], loot: ['the workers’ wages for the month', 'the owner’s gold watch', 'the auction advance in cash', 'the land papers of the estate'],
    places: P('tasting room|in the tasting room|🍵', 'factory|in the factory|🏭', 'godown|in the godown|📦', 'verandah|on the bungalow verandah|🏡', 'office|in the office|🗂️', 'guest room|in the guest room|🛏️', 'garage|in the garage|🚙', 'staff quarters|in the staff quarters|🏘️'),
    roles: ['estate manager', 'tea taster', 'factory supervisor', 'bungalow cook', 'driver', 'union leader', 'tea buyer', 'field supervisor', 'owner’s relative'] },
  { id: 'goa', at: 'at the Goa Guest House', i: '🏖️', title: 'the Goa Guest House', scene: 'It was a Saturday night in the monsoon at a guest house in north Goa. A storm cut the power for {m} minutes.',
    victims: ['the owner of the guest house', 'a real estate agent from Delhi', 'a guest who had been staying for a month'], loot: ['the week’s cash from the bar', 'a guest’s camera kit', 'a tourist’s passport and dollars', 'the owner’s gold chain'],
    places: P('beach shack|in the beach shack|🏖️', 'balcony|on the balcony|🌅', 'reception|at the reception|🛎️', 'bar|in the bar|🍹', 'garden|in the garden|🌴', 'pool|by the pool|🏊', 'kitchen|in the kitchen|🐟', 'scooter parking|in the scooter parking|🛵'),
    roles: ['guest house manager', 'bartender', 'cook', 'scooter renter', 'tourist from Pune', 'musician', 'cleaner', 'property broker', 'taxi driver'] },
  { id: 'film', at: 'on the Film Set', i: '🎬', title: 'the Film Set', scene: 'A night shoot was running late at a studio in Goregaon, Mumbai. A short circuit tripped the main supply for {m} minutes.',
    victims: ['the producer of the film', 'the lead actor’s manager', 'the film’s financier'], loot: ['the crew’s payment in cash', 'a camera lens worth twelve lakh', 'the hard disk with the footage', 'an actor’s rented jewellery'],
    places: P('make-up van|in the make-up van|💄', 'main set|on the main set|🎥', 'edit room|in the edit room|🎞️', 'canteen|in the canteen|🍽️', 'costume room|in the costume room|👘', 'production office|in the production office|🗂️', 'parking|in the parking|🚐', 'light store|in the light store|💡'),
    roles: ['director', 'assistant director', 'spot crew member', 'make-up artist', 'camera operator', 'costume designer', 'script writer', 'light technician', 'junior artist'] },
  { id: 'society', at: 'at the Housing Society', i: '🏢', title: 'the Housing Society', scene: 'It was a Sunday evening during Ganpati at a housing society in Pune. The power went, the backup didn’t start, and it stayed dark for {m} minutes.',
    victims: ['the head of the society', 'the builder of the society', 'a flat owner who lived alone'], loot: ['the maintenance fund', 'the Ganpati donation money', 'a family’s gold jewellery', 'the original property papers of a flat'],
    places: P('clubhouse|in the clubhouse|🏓', 'rooftop|on the rooftop|🌃', 'staircase|on the staircase|🪜', 'parking|in the basement parking|🅿️', 'garden|in the garden|🌳', 'gym|in the gym|🏋️', 'pump room|in the pump room|💧', 'society office|in the society office|🗂️'),
    roles: ['society secretary', 'night guard', 'IT engineer', 'tuition teacher', 'plumber', 'retired bank manager', 'property broker', 'neighbour from B wing', 'gym trainer'] },
  { id: 'palace', at: 'at the Lake Hotel', i: '🏨', title: 'the Lake Hotel', scene: 'A company was holding its annual dinner at a lakeside hotel in Udaipur. At about 9:30 pm a fault in the main panel left the hotel dark for {m} minutes.',
    victims: ['the managing director of the company', 'the owner of the hotel', 'the company’s finance head'], loot: ['a guest’s diamond necklace', 'the cash from the hotel safe', 'the director’s laptop', 'an antique silver box from the lobby'],
    places: P('boat jetty|on the boat jetty|🛶', 'banquet hall|in the banquet hall|🥂', 'lobby|in the lobby|🛎️', 'kitchen|in the kitchen|🍲', 'rose garden|in the rose garden|🌹', 'laundry|in the laundry|👕', 'rooftop bar|in the rooftop bar|🍸', 'spa|in the spa|🛁'),
    roles: ['hotel manager', 'sales head', 'chef', 'boat operator', 'HR manager', 'receptionist', 'event organiser', 'company lawyer', 'housekeeping supervisor'] },
  { id: 'cricket', at: 'at the Stadium', i: '🏏', title: 'the Stadium', scene: 'A league match had just ended at a stadium in Chennai. While the crowd was leaving, a cable fault put the pavilion in the dark for {m} minutes.',
    victims: ['the manager of the home team', 'a bookie the police had been watching', 'a member of the selection committee'], loot: ['the day’s ticket money', 'a player’s luxury watch', 'the prize money cheque', 'the team’s laptop with contracts'],
    places: P('dressing room|in the dressing room|👕', 'press box|in the press box|🎙️', 'ticket office|in the ticket office|🎫', 'practice nets|in the practice nets|🥅', 'canteen|in the canteen|☕', 'equipment room|in the equipment room|🚜', 'VIP stand|in the VIP stand|🎩', 'medical room|in the medical room|🚑'),
    roles: ['team physio', 'ground staff member', 'assistant coach', 'sports reporter', 'ticket clerk', 'player’s agent', 'canteen contractor', 'security supervisor', 'scorer'] },
  { id: 'biryani', at: 'at the Biryani Restaurant', i: '🍚', title: 'the Biryani Restaurant', scene: 'It was closing time at a well-known biryani restaurant in Hyderabad. The area had a power cut that lasted {m} minutes.',
    victims: ['the owner of the restaurant', 'the owner’s cousin and business partner', 'a moneylender who came to collect a payment'], loot: ['the day’s cash', 'the staff’s salary money', 'the owner’s gold bracelet', 'the lease papers of the restaurant'],
    places: P('store room|in the store room|🌶️', 'kitchen|in the kitchen|🍲', 'family hall|in the family hall|🪑', 'cash counter|at the cash counter|💰', 'office|in the upstairs office|🗂️', 'cold store|in the cold store|🥶', 'roof|on the roof|🌙', 'back lane|in the back lane|🛵'),
    roles: ['head cook', 'cashier', 'waiter', 'delivery rider', 'meat supplier', 'manager', 'owner’s relative', 'kitchen helper', 'regular customer'] },
  { id: 'mango', at: 'at the Mango Farm', i: '🥭', title: 'the Mango Farm', scene: 'Buyers and family had gathered at a mango farm near Ratnagiri for the harvest sale. In the evening the village feeder tripped, and there was no light for {m} minutes.',
    victims: ['the owner of the farm', 'an exporter who had not paid his bills', 'a land agent who wanted to buy the farm'], loot: ['the advance paid by the buyers', 'the family’s gold', 'the land papers of the farm', 'the workers’ wages'],
    places: P('packing shed|in the packing shed|📦', 'well|by the well|🪣', 'farmhouse|in the farmhouse|🏠', 'kitchen|in the kitchen|🫙', 'tractor shed|in the tractor shed|🚜', 'pump house|in the pump house|💧', 'orchard|in the orchard|🌳', 'gate|at the farm gate|🚧'),
    roles: ['farm manager', 'truck driver', 'exporter', 'owner’s cousin', 'village sarpanch', 'seasonal worker', 'fertiliser dealer', 'neighbouring farmer', 'bank loan officer'] },
  { id: 'kerala', at: 'at the Backwater Resort', i: '🛶', title: 'the Backwater Resort', scene: 'It was the evening before the boat race, and a resort in Alleppey was fully booked. Lightning hit the supply line, and the resort was dark for {m} minutes.',
    victims: ['the owner of the resort', 'a spice exporter from Kochi', 'the sponsor of the boat race'], loot: ['the race sponsorship cash', 'a guest’s gold jewellery', 'the resort’s cash box', 'an outboard engine worth three lakh'],
    places: P('houseboat|on the houseboat|⛵', 'kitchen|in the kitchen|🐟', 'reception|at the reception|🛎️', 'jetty|on the jetty|🛶', 'ayurveda room|in the ayurveda room|💆', 'boat shed|in the boat shed|🚣', 'restaurant|in the restaurant|🍽️', 'garden|in the garden|🌴'),
    roles: ['resort manager', 'boat driver', 'ayurveda doctor', 'cook', 'rowing team captain', 'spice trader', 'tour operator', 'nurse on holiday', 'maintenance worker'] },
  { id: 'ghat', at: 'at the Varanasi Lodge', i: '🛕', title: 'the Varanasi Lodge', scene: 'The evening aarti was over, and guests were returning to a lodge near the ghats in Varanasi. The power went out in the whole lane for {m} minutes.',
    victims: ['the owner of the lodge', 'a silk trader with many unpaid weavers', 'a property dealer who was buying up old houses'], loot: ['a pilgrim group’s travel money', 'a shipment of silk sarees', 'the lodge’s cash box', 'an old idol from the family temple'],
    places: P('reception|at the reception|🛎️', 'silk shop|in the silk shop|🧵', 'ghat steps|on the ghat steps|🛕', 'tea stall|at the tea stall|🍵', 'rooftop|on the rooftop|🌃', 'dining room|in the dining room|🍽️', 'back lane|in the back lane|🐄', 'store room|in the store room|🗄️'),
    roles: ['lodge manager', 'boat operator', 'priest', 'silk weaver', 'tea stall owner', 'tour guide', 'research student', 'shop assistant', 'cook'] },
  { id: 'hospital', at: 'at the Hospital', i: '🏥', title: 'the Hospital', scene: 'The night shift had just started at a private hospital in Delhi. The supply failed, and one wing had no backup for {m} minutes.',
    victims: ['the medical director of the hospital', 'a senior surgeon facing a complaint', 'the hospital’s purchase manager'], loot: ['a box of expensive cancer medicine', 'the cash from the billing counter', 'a patient’s jewellery', 'a hard disk with patient records'],
    places: P('general ward|in the general ward|🛌', 'X-ray room|in the X-ray room|🩻', 'pharmacy|in the pharmacy|⚕️', 'canteen|in the canteen|🍽️', 'ambulance bay|in the ambulance bay|🚑', 'laundry|in the laundry|👕', 'billing office|in the billing office|🧾', 'staff room|in the staff room|🪑'),
    roles: ['head nurse', 'surgeon', 'ward attendant', 'pharmacist', 'ambulance driver', 'junior doctor', 'medicine supplier', 'lab technician', 'patient’s relative'] },
  { id: 'snow', at: 'at the Manali Hotel', i: '🏔️', title: 'the Manali Hotel', scene: 'Snow had blocked the road to a small hotel above Manali, so nobody could come or go. In the evening the power line snapped, and it took {m} minutes to start the generator.',
    victims: ['the owner of the hotel', 'a businessman hiding from his creditors', 'a trek organiser accused of cheating clients'], loot: ['the season’s cash from the hotel safe', 'a guest’s laptop and phone', 'a tourist’s diamond ring', 'the trekking company’s money'],
    places: P('dining room|in the dining room|🍽️', 'ski room|in the ski room|🎿', 'attic|in the attic|🕸️', 'reception|at the reception|🛎️', 'boiler room|in the boiler room|♨️', 'wood shed|in the wood shed|🪵', 'terrace|on the terrace|🌨️', 'kitchen|in the kitchen|🍲'),
    roles: ['hotel manager', 'cook', 'trek guide', 'ski instructor', 'newly married guest', 'taxi driver', 'college student', 'shawl seller', 'retired army officer'] },
  { id: 'tech', at: 'at the Tech Park', i: '💻', title: 'the Tech Park', scene: 'A start-up in Bengaluru was working late before a launch. The grid failed and the backup tripped, and the floor was dark for {m} minutes.',
    victims: ['the founder of the start-up', 'the finance head of the company', 'an investor who wanted to pull out'], loot: ['a laptop with the source code', 'a hard disk with customer data', 'the petty cash and company cards', 'eight new test phones'],
    places: P('server room|in the server room|🖥️', 'pantry|in the pantry|☕', 'game room|in the game room|🎮', 'basement|in the basement parking|🅿️', 'meeting room|in the meeting room|📊', 'fire stairs|on the fire stairs|🪜', 'terrace|on the terrace|🪴', 'reception|at the reception|🛎️'),
    roles: ['programmer', 'HR manager', 'security guard', 'intern', 'co-founder', 'office assistant', 'cab driver', 'designer', 'sacked employee'] },
  { id: 'diamond', at: 'at the Diamond Market', i: '💎', title: 'the Diamond Market', scene: 'It was the evening before Diwali in a diamond trading building in Surat. The power failed on the third floor for {m} minutes.',
    victims: ['a well-known diamond trader', 'a broker who owed money to half the market', 'the owner of a polishing unit'], loot: ['a packet of polished diamonds', 'the Diwali bonus money', 'an unpaid shipment of rough stones', 'the ledger with all the cash deals'],
    places: P('locker room|in the locker room|🔐', 'cutting room|in the cutting room|💎', 'weighing room|in the weighing room|⚖️', 'canteen|in the canteen|🍽️', 'courier desk|at the courier desk|📮', 'prayer room|in the prayer room|🙏', 'staircase|on the staircase|🪜', 'office|in the corner office|🗂️'),
    roles: ['diamond cutter', 'locker in-charge', 'broker', 'courier', 'accountant', 'trader’s relative', 'canteen owner', 'polisher', 'security guard'] },
  { id: 'news', at: 'at the News Channel', i: '📺', title: 'the News Channel', scene: 'It was the night of the election results at a news channel in Noida. A power failure hit the back half of the building for {m} minutes.',
    victims: ['the editor of the channel', 'the owner of the channel', 'a reporter working on a land scam'], loot: ['a hard disk with an unaired interview', 'a camera kit worth ten lakh', 'the cash from the accounts office', 'a reporter’s laptop'],
    places: P('studio|in the studio|🎥', 'control room|in the control room|🎛️', 'make-up room|in the make-up room|💄', 'archive|in the archive|📼', 'broadcast van|in the broadcast van|🛰️', 'canteen|in the canteen|🍛', 'accounts office|in the accounts office|🧾', 'back stairs|on the back stairs|🪜'),
    roles: ['news anchor', 'camera operator', 'news editor', 'make-up artist', 'junior reporter', 'sound engineer', 'party spokesperson', 'van driver', 'accounts officer'] },
];

const PEOPLE = {
  f: ['Aditi', 'Bhavna', 'Charu', 'Deepa', 'Esha', 'Farah', 'Gauri', 'Harleen', 'Ishita', 'Jaya', 'Kavya', 'Lakshmi', 'Meera', 'Nandini', 'Pooja', 'Rukhsar', 'Sushma', 'Tanvi', 'Usha', 'Vidya', 'Zoya'],
  m: ['Arjun', 'Bikram', 'Chetan', 'Debashish', 'Eshan', 'Faisal', 'Gopal', 'Harpreet', 'Imran', 'Joseph', 'Karthik', 'Lalit', 'Manoj', 'Nikhil', 'Omkar', 'Pranav', 'Rohan', 'Suresh', 'Tenzing', 'Utpal', 'Vikram', 'Yusuf'],
  faces: { f: ['👩🏽', '👵🏽', '👩🏽‍🦱', '👩🏾', '👩🏽‍🦳', '👩🏾‍🦱'], m: ['👨🏽', '👴🏽', '🧔🏽', '👨🏾', '👨🏽‍🦱', '👨🏽‍🦳'] },
};

// Things you can find out about a person. Each has values: [in the notes, trace after a theft, trace where a victim was found, trace after any other crime].
// {v} = the victim's name, {c} = thief / killer / kidnapper…
const three = (list, f) => list.map(f);
const TRAITS = [
  { n: 'Clothes', i: '👕', v: three(['black', 'blue', 'white'], (c) => [`was wearing ${c}`, `A few ${c} threads were caught on the broken lock.`, `There were ${c} threads under {v}’s fingernails.`, `Police found a torn bit of ${c} cloth at the scene.`]) },
  { n: 'Shoes', i: '👣', v: three([['sandals', 'a sandal'], ['sports shoes', 'a sports shoe'], ['leather shoes', 'a leather shoe']], ([a, b]) => [`was wearing ${a}`, `The thief left a clear print of ${b} in the dust.`, `Next to {v} there was a clear print of ${b}. It wasn’t {v}’s.`, `The {c} left a clear print of ${b}.`]) },
  { n: 'Smell', i: '👃', v: three([['of cigarettes', 'a smell of cigarettes'], ['of strong perfume', 'a smell of strong perfume'], ['of hair oil', 'a smell of hair oil']], ([a, b]) => [`smells ${a}`, `The first person in the room noticed ${b}.`, `There was ${b} on {v}’s clothes. {v} never had that smell.`, `A witness passed the {c} in the dark and noticed ${b}.`]) },
  { n: 'Height', i: '📏', v: [['is tall', 'A blurred CCTV frame shows the thief from behind: a tall person.', ...Array(2).fill('A blurred CCTV frame shows the {c} from behind: a tall person.')], ['is short', 'A blurred CCTV frame shows the thief from behind: a short person.', ...Array(2).fill('A blurred CCTV frame shows the {c} from behind: a short person.')]] },
  { n: 'Phone', i: '📱', v: three([['an iPhone', 'an iPhone'], ['a Samsung phone', 'a Samsung'], ['a Redmi phone', 'a Redmi']], ([a, b]) => [`uses ${a}`, `The thief’s phone tried to join the Wi-Fi once: ${b}.`, `An unknown phone was very close to {v}’s phone at the time of the attack: ${b}.`, `The {c}’s phone tried to join the Wi-Fi once: ${b}.`]) },
  { n: 'Blood group', i: '🩸', v: three(['O positive', 'B positive', 'A positive'], (b) => [`has blood group ${b}`, `The thief got cut on the broken lock. The blood is ${b}.`, `There was a drop of somebody else’s blood on {v}’s sleeve: ${b}.`, `The {c} got cut on something sharp. The blood is ${b}.`]) },
];
// Only when somebody was the target. Several people can have a motive of the same sort, but each has their own story: [in the notes, the confession].
const MOTIVE = { n: 'Motives', i: '💢', v: [
  ['There are angry messages on {v}’s phone about a payment that was never made. This was about money.', [
    ['owed {v} eight lakh rupees', 'I asked {v} for three more months. {v} said the recovery agents would go to my children’s school.'],
    ['had lent {v} five lakh and never got it back', 'It was the money for my mother’s operation. {v} laughed and said there was nothing in writing.'],
    ['lost all savings in a scheme that {v} recommended', 'Nineteen years of savings. {v} got a commission for it, and I got nothing back.'],
    ['was never paid by {v} for six months of work', 'Six months of work, and every week a new excuse. That evening I saw {v}’s new car.'],
    ['would get {v}’s insurance money', 'The insurance would have cleared all my debts. I kept telling myself that nobody would find out.']]],
  ['There were copies of property papers in {v}’s bag, with one name crossed out. This was about property.', [
    ['had a court case with {v} over land', 'That land was my father’s. {v} had the papers changed, and the case would have taken twenty years.'],
    ['says {v} took the family flat with false papers', 'My parents died in a rented room. {v} was living in our flat the whole time.'],
    ['was about to be evicted by {v}', 'We had until the end of the month. I went to beg {v} for more time, and {v} didn’t even look up.'],
    ['owned a shop with {v} and wanted to sell it', 'I needed my half of that shop to survive. {v} refused to sign, just to watch me go under.'],
    ['was cut out of a land deal by {v}', 'I found that land, and I found the buyers. {v} signed without me and kept everything.']]],
  ['{v} had deleted several angry messages about somebody’s work. This was about a job.', [
    ['lost a job because of {v}', 'Eleven years in that job. One phone call from {v}, and I was out in front of everybody.'],
    ['was accused of stealing at work by {v}', 'I never stole anything. {v} knew that, and still told everybody.'],
    ['was refused a promotion because of {v}', 'It was promised to me three times. The third time {v} gave it to a friend.'],
    ['can’t find work since {v} spread rumours', 'Every interview ended the same way. They had all talked to {v} first.'],
    ['lost a big contract because of {v}', 'I had taken a loan for that contract. {v} had it cancelled with one email.']]],
  ['Somebody’s private chats were saved on {v}’s phone. This was about a secret.', [
    ['was being blackmailed by {v}', '{v} had photos of me. I paid every month, and every month the amount went up.'],
    ['had an affair that {v} found out about', '{v} was going to tell my family that night. I only wanted to talk. Then I lost control.'],
    ['had a fake degree, and {v} knew', 'I would have lost my licence, my job, everything. {v} said it with a smile.'],
    ['had a police record, and {v} knew', 'I served my time years ago. {v} wanted to make sure that nobody ever forgot it.'],
    ['hid a gambling problem, and {v} knew', 'I had stopped. I had really stopped. But {v} wanted to show my family the old bank statements.']]],
].map(([trace, own]) => [own.map((q) => q[0]), trace, trace, trace, own.map((q) => q[1])]) };

module.exports = { SETTINGS, PEOPLE, TRAITS, MOTIVE };
