// Easy, everyday words for the word games. Add or remove freely.

// Word Duel: common 5-letter words.
const FIVE = `
apple beach bread brush candy chair cheer chess chick child clock cloud couch cream dance dream
drink eagle earth fairy field flame float floor flute fruit ghost glass globe grape grass green
happy heart honey horse house juice kites knife laugh lemon light lucky magic mango maple melon
money month mouse music night ocean olive onion paint panda party peach pearl phone piano pizza
plane plant plate queen quiet radio rainy river robot rocky roses round salad sauce scarf shade
sheep shell shirt shoes skirt sleep smile snack snake socks space spoon sport stamp stars storm
story sugar sunny sweet table teeth tiger toast tooth towel tower train treat truck uncle water
whale wheel white world write young zebra bacon bagel berry bunny cabin camel candle cocoa coral
daisy dress fence flags frost giant grill heavy hello jelly jewel kitty koala lunch movie nurse
otter pasta petal pilot puppy rainbow ruler shark sheet shiny smell snowy spicy straw sunset tulip
vegan video voice watch wings sweater
`.split(/\s+/).filter((w) => /^[a-z]{5}$/.test(w)).map((w) => w.toUpperCase());

// Word Scramble: short words with a category hint.
const SCRAMBLE = [
  ['Food', 'apple bread mango pizza pasta cheese butter cookie banana orange tomato potato carrot noodle burger samosa biryani'],
  ['Animal', 'tiger zebra horse mouse rabbit monkey turtle donkey parrot camel puppy kitten panda koala dolphin'],
  ['Home', 'table chair pillow blanket mirror window kitchen carpet sofa lamp clock towel bucket'],
  ['Nature', 'river ocean flower garden forest cloud rainbow sunset island planet desert valley'],
  ['Feelings', 'happy smile laugh hug kiss dream love sweet cuddle'],
  ['Things', 'phone camera guitar pencil wallet ticket button candle basket bottle jacket bridge rocket'],
  ['Places', 'beach school market temple hotel office cinema airport station library'],
].flatMap(([cat, list]) => list.split(' ').map((w) => ({ word: w.toUpperCase(), cat })));

// Doodle & Guess: easy things to draw.
const DOODLE = `
apple banana sun moon star house tree flower cat dog fish bird car bus boat train plane rocket
cake pizza ice-cream cup chair bed book phone clock glasses hat shoe sock key umbrella balloon
heart smile rainbow cloud rain snowman fire candle guitar drum ball kite bicycle ladder door window
mountain island beach spider snake turtle butterfly elephant giraffe rabbit pig cow duck egg
carrot mushroom tent castle crown ring gift camera television laptop toothbrush scissors pencil
`.split(/\s+/).filter(Boolean).map((w) => w.replace('-', ' ').toUpperCase());

module.exports = { FIVE, SCRAMBLE, DOODLE };
