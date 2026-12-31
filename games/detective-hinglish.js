// Everything Detective Duo says, in Hinglish. The lists have the same order as the English ones in detective-stories.js and detective-crimes.js.
// {A?tha/thi} = the first word for a man (or a masculine thing), the second for a woman (or a feminine thing).
const SETTINGS = {
  wedding: { scene: 'Jaipur ke ek wedding hotel mein sangeet ki raat thi. Raat 10 baje ke aas-paas bahar ka transformer phat gaya, aur poore hotel mein {m} minute tak andhera raha.', victims: ['dulhan ke rishtedaar, jo shaadi ka kharcha utha rahe the', 'catering company ke maalik', 'dulhe ke business partner'], loot: ['dulhan ke sone ke gehne', 'mehmaanon ka diya hua shagun ka cash', 'hotel ka cash collection', 'nau lakh ki diamond ring'] },
  puja: { scene: 'South Kolkata ke ek Durga Puja pandal mein Ashtami ki raat thi. Aadhi raat ke baad overload ki wajah se generator band ho gaya, aur light wapas aane mein {m} minute lage.', victims: ['puja committee ke treasurer', 'pandal sponsor karne wale local builder', 'pandal banane wale contractor'], loot: ['donation box', 'murti ke sone ke gehne', 'sponsors ka cash', 'committee ka laptop, jisme saare accounts the'] },
  train: { scene: 'Howrah se Delhi ki night train Gaya ke paas bijli ki kharaabi se ruk gayi. Coaches mein {m} minute tak andhera raha.', victims: ['Kolkata ke jewellery trader', 'court ki hearing ke liye jaa rahe property dealer', 'tender ke papers le jaa rahe contractor'], loot: ['trader ka sone ki chains wala bag', 'passenger ka chhe lakh cash wala bag', 'businessman ka laptop', 'dulhan ke shaadi ke gehne'] },
  tea: { scene: 'Darjeeling ke paas ek tea estate mein tez baarish se power line gir gayi thi. Shaam ko factory aur bungalow mein {m} minute tak andhera raha.', victims: ['estate ke maalik', 'estate ke accountant', 'auction ke liye aaye buyer'], loot: ['workers ki mahine ki salary', 'maalik ki sone ki ghadi', 'auction ka advance cash', 'estate ke zameen ke papers'] },
  goa: { scene: 'North Goa ke ek guest house mein monsoon ki Saturday night thi. Toofan ki wajah se {m} minute ke liye light chali gayi.', victims: ['guest house ke maalik', 'Delhi ke real estate agent', 'ek mahine se ruke hue guest'], loot: ['bar ka hafte bhar ka cash', 'guest ka camera kit', 'tourist ka passport aur dollars', 'maalik ki sone ki chain'] },
  film: { scene: 'Mumbai ke Goregaon mein ek studio mein night shoot chal raha tha. Short circuit se main supply {m} minute ke liye band ho gayi.', victims: ['film ke producer', 'lead actor ke manager', 'film ke financier'], loot: ['crew ki payment ka cash', 'baarah lakh ka camera lens', 'footage wali hard disk', 'actor ke kiraye ke gehne'] },
  society: { scene: 'Pune ki ek housing society mein Ganpati ke dinon ki Sunday shaam thi. Light gayi, backup chalu nahi hua, aur {m} minute tak andhera raha.', victims: ['society ke head', 'society ke builder', 'akele rehne wale flat owner'], loot: ['maintenance fund', 'Ganpati ke chande ka paisa', 'ek family ke sone ke gehne', 'ek flat ke original property papers'] },
  palace: { scene: 'Udaipur mein jheel ke kinare ek hotel mein ek company ka annual dinner chal raha tha. Raat saadhe nau baje main panel kharab hua, aur hotel mein {m} minute tak andhera raha.', victims: ['company ke managing director', 'hotel ke maalik', 'company ke finance head'], loot: ['guest ka diamond necklace', 'hotel ke safe ka cash', 'director ka laptop', 'lobby ka purana chaandi ka box'] },
  cricket: { scene: 'Chennai ke ek stadium mein league match abhi khatam hua tha. Log bahar nikal rahe the, tabhi cable kharab hui aur pavilion mein {m} minute tak andhera raha.', victims: ['home team ke manager', 'bookie, jin par police ki nazar thi', 'selection committee ke member'], loot: ['din bhar ke tickets ka cash', 'player ki mehngi ghadi', 'prize money ka cheque', 'contracts wala team ka laptop'] },
  biryani: { scene: 'Hyderabad ke ek jaane-maane biryani restaurant ke band hone ka time tha. Poore area mein {m} minute ke liye light chali gayi.', victims: ['restaurant ke maalik', 'maalik ke rishtedaar aur business partner', 'vasooli ke liye aaye moneylender'], loot: ['din bhar ka cash', 'staff ki salary ka paisa', 'maalik ka sone ka kada', 'restaurant ke lease papers'] },
  mango: { scene: 'Ratnagiri ke paas ek aam ke farm par harvest sale ke liye buyers aur family jama the. Shaam ko gaon ka feeder trip hua, aur {m} minute tak light nahi thi.', victims: ['farm ke maalik', 'bills na bharne wale exporter', 'farm khareedna chaah rahe land agent'], loot: ['buyers ka diya hua advance', 'family ka sona', 'farm ke zameen ke papers', 'workers ki salary'] },
  kerala: { scene: 'Boat race se ek din pehle ki shaam thi, aur Alleppey ka ek resort poora booked tha. Bijli girne se supply line kharab hui, aur resort mein {m} minute tak andhera raha.', victims: ['resort ke maalik', 'Kochi ke masala exporter', 'boat race ke sponsor'], loot: ['race ki sponsorship ka cash', 'guest ke sone ke gehne', 'resort ka cash box', 'teen lakh ka boat engine'] },
  ghat: { scene: 'Varanasi mein shaam ki aarti khatam ho chuki thi, aur guests ghat ke paas ke ek lodge mein laut rahe the. Poori gali mein {m} minute ke liye light chali gayi.', victims: ['lodge ke maalik', 'bunkaron ka paisa na dene wale silk trader', 'purane ghar khareedne wale property dealer'], loot: ['pilgrim group ka travel ka paisa', 'silk sarees ka shipment', 'lodge ka cash box', 'family mandir ki purani murti'] },
  hospital: { scene: 'Delhi ke ek private hospital mein night shift abhi shuru hui thi. Supply band hui, aur ek wing mein {m} minute tak backup nahi tha.', victims: ['hospital ke medical director', 'complaint jhel rahe senior surgeon', 'hospital ke purchase manager'], loot: ['cancer ki mehngi dawaiyon ka box', 'billing counter ka cash', 'patient ke gehne', 'patients ke records wali hard disk'] },
  snow: { scene: 'Manali ke upar ek chhote hotel ka raasta barf se band tha, toh na koi aa sakta tha na jaa sakta tha. Shaam ko power line toot gayi, aur generator chalu hone mein {m} minute lage.', victims: ['hotel ke maalik', 'udhaar walon se chhup rahe businessman', 'clients ko thagne ke aarop wale trek organiser'], loot: ['hotel ke safe ka season ka cash', 'guest ka laptop aur phone', 'tourist ki diamond ring', 'trekking company ka paisa'] },
  tech: { scene: 'Bengaluru ka ek start-up launch se pehle raat tak kaam kar raha tha. Grid fail hui, backup bhi trip ho gaya, aur floor par {m} minute tak andhera raha.', victims: ['start-up ke founder', 'company ke finance head', 'paisa wapas nikaalna chaah rahe investor'], loot: ['source code wala laptop', 'customer data wali hard disk', 'petty cash aur company ke cards', 'aath naye test phones'] },
  diamond: { scene: 'Surat ki ek diamond trading building mein Diwali se pehle ki shaam thi. Teesre floor par {m} minute ke liye light chali gayi.', victims: ['jaane-maane diamond trader', 'aadhe market se udhaar lene wale broker', 'polishing unit ke maalik'], loot: ['polished diamonds ka packet', 'Diwali bonus ka paisa', 'rough stones ka shipment', 'cash deals wali ledger'] },
  news: { scene: 'Noida ke ek news channel mein election results ki raat thi. Building ke pichhle hisse mein {m} minute ke liye light chali gayi.', victims: ['channel ke editor', 'channel ke maalik', 'land scam par kaam kar rahe reporter'], loot: ['bina dikhaye interview wali hard disk', 'das lakh ka camera kit', 'accounts office ka cash', 'reporter ka laptop'] },
};

// Where: "in the kitchen" → "kitchen mein". Only the odd ones need their own line.
const AT = { 'in the upstairs office': 'upar wale office mein', 'in the back lane': 'peeche wali gali mein', 'in the corner office': 'corner office mein', 'on the back stairs': 'peeche wali seedhiyon par', 'on the fire stairs': 'fire stairs par' };
const at = (t) => {
  if (AT[t]) return AT[t];
  const m = t.match(/^(in|on|at|by|behind) (?:the )?(.+)$/); if (!m) return null;
  const spot = m[2].replace(/s’ /, 's ke ').replace(/’s /, ' ke '); return `${spot} ${{ in: 'mein', on: 'par', at: 'par', by: 'ke paas', behind: 'ke peeche' }[m[1]]}`;
};
const role = (t) => t.replace(/’s /, ' ke ').replace(/^neighbour from B wing$/, 'B wing ke padosi').replace(/^soldier on leave$/, 'chhutti par fauji').replace(/^tourist from Pune$/, 'Pune ke tourist').replace(/^nurse on holiday$/, 'chhutti par nurse');

// Things: name|m or f
const ITEMS = Object.fromEntries(`hammer=hathoda|m;iron rod=lohe ki rod|f;heavy torch=bhaari torch|f;walking stick=chhadi|f;cricket bat=cricket bat|m;glass bottle=kaanch ki bottle|f;kitchen knife=kitchen ka chaaku|m;pair of scissors=kainchi|f;screwdriver=screwdriver|m;rope=rassi|f;charger cable=charger ki cable|f;dupatta=dupatta|m;leather belt=leather belt|f
roll of packing tape=packing tape|m;bunch of cable ties=cable ties ka packet|m;box of sleeping pills=neend ki goliyon ka dabba|m;bottle of cough syrup=cough syrup ki bottle|f;strip of allergy tablets=allergy ki dawa|f;courier jacket=courier wali jacket|f;visitor ID card=visitor ID card|m;spare SIM card=extra SIM card|m
petrol can=petrol ka can|m;kerosene bottle=kerosene ki bottle|f;tin of paint thinner=thinner ka dabba|m;bottle of spirit=spirit ki bottle|f;matchbox=maachis|f;cigarette lighter=lighter|m;candle=mombatti|f;room heater=room heater|m;extension board=extension board|m;electric hot plate=electric hot plate|f
packet of rat poison=chuhe maarne ki dawa|f;pesticide bottle=pesticide ki bottle|f;tin of termite powder=deemak ka powder|m;can of cockroach spray=cockroach spray|m;strip of BP tablets=BP ki dawa|f;strip of painkillers=painkillers ka patta|m;bottle of toilet cleaner=toilet cleaner ki bottle|f;can of drain cleaner=drain cleaner ka dabba|m;bottle of bleach=bleach ki bottle|f
box cutter=box cutter|m;packet of chilli powder=laal mirch ka packet|m;can of pepper spray=pepper spray|m
suitcase=suitcase|m;backpack=backpack|m;laptop bag=laptop bag|m;tiffin bag=tiffin bag|m;camera bag=camera bag|m;toolbox=toolbox|m;cardboard box=cardboard box|m;guitar case=guitar case|m;gift box=gift box|m;laundry bag=laundry bag|m;shopping bag=shopping bag|m;cool box=cool box|m`
  .split(/[;\n]/).map((q) => { const [en, hi] = q.split('='); const [n, g] = hi.split('|'); return [en, { n, g }]; }));

// "hathoda" but "hathode se": the form before ko, se, ka, mein…
const bend = (it) => (it.g === 'f' ? it.n : it.n.replace(/ ka /, ' ke ').replace(/\b(hathod|dabb|patt|dupatt)a\b/g, '$1e'));

const TRAITS = {
  Clothes: ['Kapde', [['kaale', 'Kaale'], ['neele', 'Neele'], ['safed', 'Safed']].map(([c, C]) => [`${c} kapdon mein {n?tha/thi}`, `Toote hue taale mein ${c} dhaage atke hue the.`, `{v} ke naakhunon mein ${c} dhaage mile.`, `Police ko mauke par phate hue kapde ka tukda mila. ${C} rang ka.`])],
  Shoes: ['Joote', [['sandals', 'sandal'], ['sports shoes', 'sports shoe'], ['leather shoes', 'leather shoe']].map(([a, b]) => [`${a} pehne hue {n?tha/thi}`, `Dhool mein chor ke ${b} ka saaf nishaan mila.`, `{v} ke paas ${b} ka saaf nishaan mila. Ye {v} ka nahi hai.`, `Mauke par {c} ke ${b} ka saaf nishaan mila.`])],
  Smell: ['Smell', ['cigarette', 'tez perfume', 'hair oil'].map((a) => [`${a} ki smell aati hai`, `Jo sabse pehle room mein gaya, use ${a} ki smell aayi.`, `{v} ke kapdon se ${a} ki smell aa rahi thi. {v} se aisi smell kabhi nahi aati thi.`, `Andhere mein ek gawaah {c} ke paas se guzra, aur use ${a} ki smell aayi.`])],
  Height: ['Height', [['{n?lamba/lambi} hai', 'CCTV ki dhundhli photo mein chor peeche se dikhta hai: height zyada hai.', ...Array(2).fill('CCTV ki dhundhli photo mein {c} peeche se dikhta hai: height zyada hai.')], ['height kam hai', 'CCTV ki dhundhli photo mein chor peeche se dikhta hai: height kam hai.', ...Array(2).fill('CCTV ki dhundhli photo mein {c} peeche se dikhta hai: height kam hai.')]]],
  Phone: ['Phone', [['iPhone', 'iPhone'], ['Samsung phone', 'Samsung'], ['Redmi phone', 'Redmi']].map(([a, b]) => [`${a} use {n?karta/karti} hai`, `Chor ke phone ne ek baar Wi-Fi se judne ki koshish ki. Phone: ${b}.`, `Hamle ke time {v} ke phone ke bilkul paas ek unknown phone tha: ${b}.`, `{c} ke phone ne ek baar Wi-Fi se judne ki koshish ki. Phone: ${b}.`])],
  'Blood group': ['Blood group', ['O positive', 'B positive', 'A positive'].map((b) => [`blood group ${b} hai`, `Toote hue taale se chor ko chot lagi. Khoon ka group: ${b}.`, `{v} ki sleeve par kisi aur ke khoon ki boond mili: ${b}.`, `Kisi nukeeli cheez se {c} ko chot lagi. Khoon ka group: ${b}.`])],
  Motives: ['Wajah', [
    ['{v} ke phone mein ek na chukayi payment ke baare mein gusse wale messages hain. Wajah: paisa.', [
      ['{v} ko aath lakh lautane the', 'Maine {v} se bas teen mahine aur maange the. {v} ne kaha ki recovery agents mere bachchon ke school jaayenge.'],
      ['{v} ne iske paanch lakh kabhi nahi lautaye', 'Woh meri maa ke operation ka paisa tha. {v} hans kar {v?bola/boli} ki likha hua kuch hai hi nahi.'],
      ['{v} ki batayi scheme mein saari savings doob gayi', 'Unnees saal ki savings. {v} ko commission mila, aur mujhe kuch wapas nahi mila.'],
      ['{v} ne chhe mahine ke kaam ka paisa nahi diya', 'Chhe mahine ka kaam, aur har hafte naya bahaana. Us shaam maine {v} ki nayi gaadi dekhi.'],
      ['ise {v} ke insurance ka paisa milta', 'Insurance se mera saara karza utar jaata. Main khud se {me?kehta raha/kehti rahi} ki kisi ko pata nahi chalega.']]],
    ['{v} ke bag mein property papers ki copies mili, aur us par ek naam kaata hua hai. Wajah: property.', [
      ['{v} ke saath zameen ka court case tha', 'Woh zameen mere pita ki thi. {v} ne papers badalwa diye, aur case bees saal chalta.'],
      ['{v} ne naqli papers se family ka flat le liya', 'Mere maa-baap kiraye ke kamre mein chal base. Aur {v} poore time hamare flat mein {v?reh raha tha/reh rahi thi}.'],
      ['{v} ise ghar se nikaalne {v?wala tha/wali thi}', 'Hamare paas mahine ke end tak ka time tha. Main {v} se thoda aur time maangne {me?gaya/gayi}, aur {v} ne sar tak nahi uthaya.'],
      ['{v} ke saath shared dukaan bechna {n?chahta tha/chahti thi}', 'Mujhe apne hisse ki sakht zaroorat thi. {v} ne sign nahi kiya, bas mujhe barbaad hote dekhne ke liye.'],
      ['{v} ne ise zameen ki deal se bahar kar diya', 'Zameen maine dhoondhi, buyers bhi maine dhoondhe. {v} ne mere bina sign kiya aur sab rakh liya.']]],
    ['{v} ne kisi ke kaam ke baare mein gusse wale messages delete kiye the. Wajah: naukri.', [
      ['{v} ki wajah se naukri gayi', 'Us naukri mein gyaarah saal. {v} ka ek phone call, aur mujhe sabke saamne nikaal diya.'],
      ['{v} ne kaam par chori ka ilzaam lagaya tha', 'Maine kabhi kuch nahi churaya. {v} ko pata tha, phir bhi sabko bataya.'],
      ['{v} ki wajah se promotion nahi mila', 'Teen baar mujhse waada kiya gaya. Teesri baar {v} ne woh post apne dost ko de di.'],
      ['{v} ki failayi baaton se kahin kaam nahi milta', 'Har interview ek jaisa khatam hota tha. Sabne pehle {v} se baat kar li thi.'],
      ['{v} ki wajah se bada contract gaya', 'Us contract ke liye maine loan liya tha. {v} ne ek email se cancel karwa diya.']]],
    ['{v} ke phone mein kisi ki private chats save thi. Wajah: ek raaz.', [
      ['ise {v} blackmail kar {v?raha tha/rahi thi}', '{v} ke paas meri photos thi. Main har mahine paisa {me?deta tha/deti thi}, aur har mahine amount badh jaata tha.'],
      ['{v} ko iske affair ka pata chal gaya tha', '{v} us raat meri family ko sab batane {v?wala tha/wali thi}. Mujhe sirf baat karni thi. Phir mera control chala gaya.'],
      ['degree naqli hai, aur {v} ko pata tha', 'Mera licence, meri naukri, sab chala jaata. Aur {v} ne ye muskura kar kaha.'],
      ['police record hai, aur {v} ko pata tha', 'Maine apni saza saalon pehle kaat li thi. {v} {v?chahta tha/chahti thi} ki koi use kabhi na bhoole.'],
      ['jue ki aadat chhupayi thi, aur {v} ko pata tha', 'Maine chhod diya tha. Sach mein chhod diya tha. Lekin {v} meri family ko purane bank statements dikhane {v?wala tha/wali thi}.']]],
  ].map(([trace, own]) => [own.map((q) => q[0]), trace, trace, trace, own.map((q) => q[1])])],
};

const GREED = ['Monday ko meri maa ka operation tha. Paisa saamne tha, light gayi, aur maine socha hi nahi.', 'Paanch saal se mera promotion rok rahe the. Maine khud ko samjhaya ki ye mera haq hai.', 'Online betting mein sab kuch chala gaya. Socha tha ek achhe din ke baad lauta {me?dunga/dungi}.', 'Bank hamara ghar le raha tha. Aap hote toh kya karte?'];
const SMUGGLE = ['Ek trip ke itne paise dete hain jitne main saal bhar mein nahi {me?kamaata/kamaati}. Pehli baar ke baad mana nahi kar sakte.', 'Maine kabhi nahi poocha ki andar kya hai. Pata tha, par poocha nahi.', 'Main naam bata {me?dunga/dungi}. Lekin pehle meri family ko safe rakhna hoga.'];
const SERIAL = ['Pehle murder ke baad main roz police ka wait {me?karta tha/karti thi}. Koi nahi aaya. Toh main nahi {me?ruka/ruki}.', 'Sab akele the, aur unhe dhoondhne wala koi nahi tha. Isi liye unhe chuna.', 'Phones mil gaye na? Mujhe unhe phenk dena chahiye tha.'];
const POISONER = ['Woh humein band karke sab kuch kisi aur ko dene wale the. Main unki badi raat kharab karna {me?chahta tha/chahti thi}.', 'Woh sirf ek insaan ke liye tha. Maine nahi socha tha ki sab khaana share karenge.', 'Main bas {me?chahta tha/chahti thi} ki sab beemaar pad jaayein aur event fail ho jaaye. Mujhe nahi pata tha ki ye itna strong hai.'];

// how: [what the lab can tell, how it ends]
const HOW = {
  'hit on the head': ['ke sar par kisi bhaari cheez se maara gaya', 'ke sar par {t} se maara gaya'], stabbed: ['par kisi nukeeli cheez se vaar hua', 'par {t} se vaar hua'], strangled: ['ka gala ghonta gaya', 'ka gala {t} se ghonta gaya'],
  'tied up': ['ko baandha gaya', 'ko {t} se baandha gaya'], drugged: ['ko dawa dekar behosh kiya gaya', 'ko {t} se behosh kiya gaya'], tricked: ['ko dhokhe se bulaya gaya', 'ko {t} ki madad se dhokha diya gaya'],
  'knocked down': ['ko maar kar gira diya gaya', 'ko {t} se maar kar gira diya gaya'], 'held at knifepoint': ['ko dhaardaar cheez dikha kar dhamkaya gaya', 'ko {t} dikha kar dhamkaya gaya'], blinded: ['ki aankhon mein kuch daala gaya', 'ki aankhon par {t} se hamla hua'],
  'a liquid fuel': ['jalne wale liquid se'], 'an open flame': ['khuli aag se'], 'an overloaded wire': ['overload hui wire se'], 'pest poison': ['keede ya chuhe maarne wala zeher'], 'an overdose of medicine': ['dawa ka overdose'], 'a cleaning chemical': ['cleaning wala chemical'],
};
const USE = 'Ye aam cheezein hain, lekin us shaam har suspect ke paas inme se ek thi. Ek ka use crime mein hua.';
const KINDS = {
  murder: { c: 'killer', helper: 'saathi', victim: 'Victim', title: '{title} ka Murder Case', head: 'Hathiyaar kya ho sakta hai', why: USE, where: 'Murder kahan hua?', what: 'Murder kis cheez se hua?', ask: 'Pata lagao: **kisne** kiya, asal mein **kahan** hua, aur **kis hathiyaar** se.',
    intro: '{v} ({about}) ki laash {found} mili. Ghaseetne ke nishaan batate hain ki murder ke baad laash ko wahan laaya gaya tha.', lab: ['🩺 Post-mortem report', 'Maut ki wajah: {v} {hint}.'], end: '{v} {done}, {p}. Light aane se pehle laash ko wahan se hata diya gaya.' },
  serial: { c: 'killer', helper: 'saathi', confess: SERIAL, victim: 'Teesra victim', title: '{title}: Teesra Murder', head: 'Hathiyaar kya ho sakta hai', why: USE, where: 'Murder kahan hua?', what: 'Murder kis cheez se hua?', ask: 'Pata lagao: serial killer **kaun** hai, ye murder asal mein **kahan** hua, aur **kis hathiyaar** se.',
    intro: '{v} ({about}) ki laash {found} mili. Laash ko wahan baad mein laaya gaya tha, aur sirf phone gayab tha. Is saal ke do aur murders mein bilkul yahi pattern tha, aur dono abhi tak solve nahi hue. Police ko lagta hai ki killer ek hi hai.', lab: ['🩺 Post-mortem report', 'Maut ki wajah: {v} {hint}.'], end: '{v} {done}, {p}. Teeno victims ke phone killer ke ghar se mile.' },
  attempt: { c: 'hamlavar', helper: 'saathi', victim: 'Victim, ICU mein', title: '{title}: Jaan Lene ki Koshish', head: 'Hathiyaar kya ho sakta hai', why: USE, where: 'Hamla kahan hua?', what: 'Hathiyaar kya tha?', ask: 'Pata lagao: **kisne** kiya, asal mein **kahan** hua, aur **kis hathiyaar** se.',
    intro: '{v} ({about}) {found} behosh {v?mila/mili}. Ghaseetne ke nishaan batate hain ki hamla kahin aur hua tha. {v} ICU mein hai aur abhi bol nahi {v?sakta/sakti}.', lab: ['🩺 Doctor', '“Chot se saaf pata chalta hai. {v} {hint}.”'], end: '{v} {done}, {p}. Do operations ke baad {v} khatre se bahar hai.' },
  kidnap: { c: 'kidnapper', helper: 'saathi', victim: 'Laapata', title: '{title} ka Kidnapping Case', head: 'Kis cheez ka use hua hoga', why: USE, where: 'Victim ko kahan se uthaya?', what: 'Kis cheez ka use hua?', ask: 'Pata lagao: kidnapper **kaun** hai, victim ko **kahan** se uthaya, aur **kis cheez** ka use hua.',
    intro: '{v} ({about}) laapata. Ek ghante baad family ko unknown number se message aaya: pachaas lakh, aur police ko mat batana.', lab: ['👮 Police report', 'Shuruaati jaanch ke mutaabik {v} {hint}.'], end: '{v} {done}, {p}, aur phir gaadi mein le jaaya gaya. Police ne call trace ki, aur agli subah {v} ek kiraye ke kamre mein zinda {v?mila/mili}.' },
  arson: { c: 'aag lagane wala', helper: 'saathi', victim: 'Jalne ki wajah se hospital mein', title: '{title} ka Aag Case', head: 'Aag kis cheez se lagi hogi', why: USE, where: 'Aag kahan se shuru hui?', what: 'Aag kis cheez se lagi?', ask: 'Pata lagao: aag **kisne** lagayi, **kahan** se shuru hui, aur **kis cheez** se lagi.',
    intro: 'har taraf dhuaan tha, aur fire brigade ko aag bujhane mein do ghante lage. {v} ({about}) andar {v?phansa tha/phansi thi} aur ab hospital mein hai. Fire brigade ko yakeen hai ki aag jaan-boojh kar lagayi gayi.', lab: ['🧯 Fire brigade report', 'Aag {hint} lagi.'], end: 'Aag {p} {t} se lagayi gayi. {v} ki jaan bach gayi, aur hospital se bayaan bhi diya.' },
  poison: { c: 'zeher dene wala', helper: 'saathi', confess: POISONER, title: '{title} ka Zeher Case', head: 'Zeher kya ho sakta hai', why: USE, where: 'Zeher kahan taiyaar kiya?', what: 'Zeher kya tha?', ask: 'Pata lagao: zeher **kisne** diya, **kahan** taiyaar kiya, aur zeher **kya** tha.',
    intro: 'khaana serve hua. Ek ghante ke andar {num} log hospital pahunch gaye, aur ek ki haalat naazuk hai. Tests se pata chala ki khaana kharab nahi tha: kisi ne us mein kuch milaya tha.', lab: ['🩺 Blood test', 'Patients ke khoon mein mila: {hint}.'], end: 'Zeher {t} se aaya. {p} taiyaar kiya gaya, aur serve hone se pehle khaane mein mila diya gaya. Doctors ko pata tha ki zeher kya hai, isliye saare patients bach gaye.' },
  robbery: { c: 'robber', helper: 'saathi', confess: GREED, victim: 'Guard, zakhmi', guard: 'duty par guard', title: '{title} ka Robbery Case', head: 'Robber ne kya use kiya hoga', why: USE, where: 'Guard par hamla kahan hua?', what: 'Robber ne kya use kiya?', ask: 'Pata lagao: robber **kaun** hai, guard par hamla **kahan** hua, aur robber ne **kya** use kiya.',
    intro: '{v} ({about}) {found} zakhmi {v?mila/mili}. Gayab: {loot}. Sar par chot lagi hai, isliye {v} ko yaad nahi ki hamla kahan hua tha.', lab: ['🩺 Doctor', '“Chot se itna saaf hai: guard {hint}.”'], end: 'Guard {done}, {p}. Robber ki gaadi se police ko mila: {loot}.' },
  smuggling: { c: 'smuggler', helper: 'partner', confess: SMUGGLE, goods: ['do kilo smuggled sona', 'mandir se churayi hui murti', 'naqli 500 ke noton ki gaddi', 'illegal drugs ka packet', 'naqli passports ka set'], title: '{title} ka Smuggling Case', head: 'Maal kahan chhupa ho sakta hai', why: 'Us shaam har suspect ke paas inme se ek cheez thi. Maal inhi mein se ek mein hai.', where: 'Maal kahan diya gaya?', what: 'Maal kis cheez mein chhupa hai?', ask: 'Pata lagao: smuggler **kaun** hai, maal **kahan** diya gaya, aur **kis cheez** mein chhupa hai.',
    intro: 'police ne building seal kar di. Unhe tip mili thi ki us shaam yahan maal ek haath se doosre haath jaayega ({loot}), aur andhera iske liye sabse sahi time tha.', end: 'Police ko {t} mein maal mila: {loot}. Maal {p} diya gaya tha. Agle din do aur log arrest hue.' },
  theft: { c: 'chor', helper: 'saathi', confess: GREED, title: '{title} ka Chori Case', head: 'Maal kahan chhupa ho sakta hai', why: 'Us shaam har suspect ke paas inme se ek cheez thi. Chori ka maal inhi mein se ek mein hai.', where: 'Chor kahan tha?', what: 'Maal kis cheez mein chhupa hai?', ask: 'Pata lagao: chori **kisne** ki, light jaane par chor **kahan** tha, aur maal **kis cheez** mein chhupa hai.',
    intro: 'pata chala ki chori hui hai. Gayab: {loot}. Building se koi bahar nahi gaya tha, yaani maal abhi bhi andar hi tha.', end: 'Chor ne maal ({loot}) {p} {t} mein chhupaya tha. Sab kuch maalik ko lauta diya gaya.' },
};

const SRC = { '📹 CCTV': '📹 CCTV', '📱 Phone location': '📱 Phone location', '🤳 A selfie': '🤳 Ek selfie', '💂 Security guard': '💂 Security guard', '🧤 Fingerprints': '🧤 Fingerprints', '📷 A phone photo': '📷 Phone ki photo', '🗣️ A witness': '🗣️ Ek gawaah', '👮 Police report': '👮 Police report', '🔬 Forensic lab': '🔬 Forensic lab', '📱 Bluetooth log': '📱 Bluetooth log', '🔍 At the scene': '🔍 Mauke par' };
const EVIDENCE = {
  at: [['Battery backup wale camera mein {A} poore time {p} dikh {A?raha hai/rahi hai}.', 'Jab tak light nahi thi, {A} ka phone {p} tha, aur {A} call par {A?tha/thi}.', 'Andhere mein {A} ne ek photo li. Photo mein time aur jagah save hai: {A} {p} {A?tha/thi}.', '“Main torch lekar round par tha. {A} poore time {p} {A?tha/thi}.”'],
    ['Camera sirf ek taraf dikhata hai, lekin itna saaf hai: {A} {p} nahi {A?tha/thi}.', 'Wi-Fi log ke mutaabik {A} ka phone {p} kabhi tha hi nahi.', '“Mujhe pata hai maine {A} ko kahan dekha tha. {A} {p} nahi {A?tha/thi}.”']],
  has: [['{t}: is par taaze fingerprints sirf {A} ke hain.', 'Us shaam ki ek photo mein {A} ke paas {t} hai. Photo ka time wahi hai jab light nahi thi.', '“Main phone ki torch jala kar chal raha tha. {A} ke paas {t} {t?tha/thi}.”'],
    ['{t}: is par fingerprints hain, lekin {A} ka ek bhi nahi.', '“Andhere mein meri {A} se baat hui. {A} ke paas {t} nahi {t?tha/thi}.”']],
  in: [['{t} {p} {t?mila/mili}, aur light jaane ke baad se use kisi ne hilaya nahi tha.', 'Light jaane ke time ki ek photo mein {t} dikh {t?raha hai/rahi hai}. {t} {p} {t?tha/thi}.', 'Dhool ke nishaan batate hain ki light jaane ke time {t} {p} {t?tha/thi}.'],
    ['Light jaane ke time {t} {p} nahi {t?tha/thi}. Police ne do baar check kiya.', '{p} {t} ka koi nishaan nahi mila. {t} wahan kabhi {t?tha/thi} hi nahi.']],
  or: [['Signal kamzor hai: {A} ka phone ya toh {p} tha ya {q}.', '“Andhera tha, pakka nahi keh sakta. {A} ya toh {p} {A?tha/thi} ya {q}.”', 'Camera mein dikhta hai ki {A} kis taraf {A?gaya/gayi}. {A} ya toh {p} {A?tha/thi} ya {q}.']],
  orHas: [['Picture dhundhli hai. {A} ke haath mein ya toh {t} hai ya {u}.', '“{A} ke haath mein kuch tha. Ya toh {t} ya {u}, theek se dikha nahi.”']],
  next: [['{A} aur {B} ke phones ek doosre ki range mein the. Map par dono bilkul bagal bagal mein the.', '“{A} aur {B} ek doosre ko awaaz de rahe the.” Yaani map par dono bilkul bagal bagal mein the.']],
  nextTo: [['“{A} ke theek bagal mein jo tha, uske paas {t} {t?tha/thi}.” (Map par bagal mein.)', 'Map par {t} {A} ke theek bagal wali jagah {t?tha/thi}.']],
  tAt: [null, ['Team ko {p} kuch nahi mila. {c} wahan nahi tha.', 'Police ne ek jagah hata di hai: {c} {p} nahi tha.']],
  tHas: [null, ['{t} ka test hua, sab clean hai. {c} ke paas ye cheez nahi thi.', '{t} ka is crime se koi lena-dena nahi. {c} ke paas ye cheez nahi thi.']],
  tIn: [['{c} ke jooton ki dhool sirf do jagah se match hoti hai. {c} ya toh {p} tha ya {q}.', 'Ek unknown phone, jo lagbhag pakka {c} ka hai, ya toh {p} tha ya {q}.']],
};
const SAID = {
  atMe: [['Main poore time {p} {me?tha/thi}.', 'Jab light gayi main {p} {me?tha/thi}. Main wahin {me?raha/rahi}.', 'Main {p} {me?tha/thi}. Aap check kar lo.', 'Light aane tak main {p} wait kar {me?raha tha/rahi thi}.'], ['Main {p} nahi {me?tha/thi}.', 'Jab light nahi thi, main {p} kabhi {me?gaya/gayi} hi nahi.']],
  hasMe: [['Mere paas {t} {t?tha/thi}. Bas.', 'Haan, mere paas {t} {t?tha/thi}. Mujhe kisi aur kaam ke liye chahiye {t?tha/thi}.', 'Us shaam {t} mere paas {t?tha/thi}.'], ['Mere paas {t} nahi {t?tha/thi}.', 'Maine {t} ko haath bhi nahi lagaya.']],
  at: [['{A} {p} {A?tha/thi}. Maine wahan {A} ki awaaz suni.', 'Mujhe pata hai ki {A} {p} {A?tha/thi}.'], ['{A} {p} nahi {A?tha/thi}. Mujhe pakka pata hai.', '{p} koi toh tha, lekin {A} nahi.']],
  has: [['Maine {A} ke paas {t} {t?dekha/dekhi}.', '{A} ke paas {t} {t?tha/thi}.'], ['{A} ke paas {t} nahi {t?tha/thi}.', '{t} kisi aur ke paas {t?tha/thi}, {A} ke paas nahi.']],
  in: [['{t} {p} {t?tha/thi}. Maine wahan {t?dekha tha/dekhi thi}.', 'Mujhe {t} yaad hai. {t} {p} {t?tha/thi}.'], ['{t} {p} nahi {t?tha/thi}.', '{p} koi {t} nahi {t?tha/thi}.']],
};

const RULES = [
  'Tum dono ek hi case ke detective ho. Light jaane ke dauraan kuch bhayanak hua: murder, kidnapping, aag, khaane mein zeher, robbery… Pata lagao kisne kiya, kahan, aur kis cheez se.',
  'Tum dono ke paas alag alag clues hain, aur partner tumhare clues nahi dekh sakta. Ek doosre ko sab batao! Call sabse best hai, chat bhi chalegi.',
  'Jab light nahi thi, har suspect alag jagah par tha, aur har ek ke paas alag cheez thi. Yaani agar ek suspect kitchen mein tha, toh wahan doosra koi nahi tha.',
  '🤥 Har suspect ek bayaan deta hai. Mujrim ka bayaan jhooth hai. Baaki sab sach bolte hain.',
  'Baaki saare clues hamesha sach hain: CCTV, fingerprints, phone location, doctor, lab…',
  'Yahan se shuru karo: kiski kahaani clues se match nahi karti? Koi bole “main kitchen mein tha” aur clue dikhaye ki woh wahan nahi tha, toh jhootha pakda gaya.',
  '🔍 Mujrim do nishaan chhod gaya: footprint, khoon ki boond, ya wajah. Ek nishaan tumhe pata hai, lekin woh kis par fit hota hai, ye partner ke notes mein hai.',
  'Mushkil cases mein aise socho: “Maan lo Meera ne kiya. Toh usne jhooth bola, aur baaki sab ne sach. Kya sab fit hota hai?” Agar kuch takraye, toh Meera nahi hai.',
  '✏️ Notebook dono ki ek hi hai. Box par ek tap = ✗, dobara tap = ✓. ✓ lagate hi us row aur column ke baaki box apne aap kat jaate hain.',
  'Jagahein ek chhote map par left se right hain. “Bagal mein” ka matlab usi map par bagal mein.',
  '⚖️ Accuse karne ke liye dono ek hi insaan, jagah aur cheez chuno, aur dono “Hum sure hain” dabao.',
  'Tum dono ke paas milkar 5 hearts hain. Galat accuse kiya toh ek heart gaya. 💡 hint ka bhi ek heart lagta hai, aur woh ek begunaah ko clear karta hai. Case solve karne par ek heart wapas.',
  'Har case random hai, sochne se hamesha solve hota hai, aur akele solve nahi ho sakta. Pehle cases aasaan hain, 3 suspects ke saath. Phir dheere dheere mushkil: zyada suspects, tricky clues, aur case 20 se mujrim ka ek saathi bhi jhooth bolta hai.',
  'Dono 🔀 dabao, toh alag case milega.',
  'Case tab tak same rehta hai jab tak tum dono use solve nahi karte.',
];
module.exports = { SETTINGS, KINDS, EVIDENCE, SAID, SRC, ITEMS, TRAITS, HOW, RULES, at, role, bend };
