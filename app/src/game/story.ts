// Story data for «إيجار قديم» / The Last Tenant. All characters are fictional.
// Lines that depend on who the thief is are functions of the thief id.
export type Suspect = 'nadia' | 'saber' | 'karim';
export const SUSPECTS: Record<Suspect, { name: string; role: string; via: string }> = {
  nadia: { name: 'Mrs. Nadia', role: 'neighbour, flat 9 upstairs', via: 'phone' },
  saber: { name: 'Am Saber', role: 'the bawab', via: 'intercom' },
  karim: { name: 'Karim', role: "the landlord's nephew", via: 'phone' },
};

export const TELLS: Record<Suspect, { print: string; item: string; itemName: string; itemBack: string; smell: string; profile: string; slip: string }> = {
  nadia: {
    print: 'Small, soft-soled prints. Grey cat hair is caught in the dust of each one.',
    item: 'hairclip', itemName: 'Cat-shaped hair clip', itemBack: 'A tiny "N" is scratched into the back of the clip.',
    smell: 'jasmine, sweet and old-fashioned',
    profile: 'Mrs. Nadia keeps four cats. She says the grey one "sheds like a carpet".',
    slip: '"I was asleep, habibi. And it can\'t be easy, your lights dying at twenty to three like that." I never told her my power went out.',
  },
  saber: {
    print: 'Flat, ridged plastic-slipper prints in pale cement dust.',
    item: 'bead', itemName: 'Amber prayer bead', itemBack: 'Pale cement dust is packed into the bead\'s drill hole.',
    smell: 'mint tea and cheap tobacco',
    profile: 'Am Saber is re-plastering the stairwell this week. He tracks cement dust everywhere.',
    slip: '"Sleeping, ya beh, sleeping! I only woke when your power cut out, about 2:40. I heard nothing else." How would he know that from the ground floor?',
  },
  karim: {
    print: 'Narrow heel prints of a leather shoe, each with a dark smear of engine oil.',
    item: 'ticket', itemName: 'Valet parking ticket', itemBack: 'Stamped on the back: "IN 02:22". The club is ten minutes away.',
    smell: 'expensive oud cologne',
    profile: 'Karim parks in the building garage, which leaks oil. He complains about it constantly.',
    slip: '"Bro, I was home all night. Anyway, your power went at like 2:40, right? These old buildings." Nobody told him that.',
  },
};

/** Witness lines: what an innocent suspect saw, depending on the thief. */
export function witness(speaker: Suspect, thief: Suspect): string {
  if (speaker === thief) return {
    nadia: '"I saw nothing. I was grading my granddaughter\'s homework, then I slept."',
    saber: '"Nobody came in, ya beh. I lock the gate at one. Nobody."',
    karim: '"I wasn\'t even in Dokki tonight, bro."',
  }[speaker];
  const lines: Record<Suspect, Record<Suspect, string>> = {
    nadia: { nadia: '', saber: '"At half past two I heard slippers on the stairs, slap, slap, going up past my door. Only one person wears those."', karim: '"A car door slammed downstairs around two-twenty. That young man and his music. Nobody else parks like that."' },
    saber: { nadia: '"Sitt Nadia came down at half two looking for a cat, she said. In her coat. Cats don\'t need coats."', saber: '', karim: '"Mr. Karim\'s car came in at about two-thirty. He gave me fifty pounds to forget it. I am forgetting it now, see?"' },
    karim: { nadia: '"The old lady upstairs was on your landing when I left my uncle\'s at two. Creepy, honestly."', saber: '"The bawab had your flat\'s spare key on his ring last week. Just saying."', karim: '' },
  };
  return lines[speaker][thief];
}

export interface Topic { id: string; label: string; needs?: string; reply: (thief: Suspect, s: Suspect, st: { trust: number; cornered: boolean; daughterKnown: boolean }) => string; flag?: string; note?: string; trust?: number; }

export const TOPICS: Topic[] = [
  { id: 'where', label: 'Where were you around 2:40?', reply: (t, s) => s === t ? TELLS[s].slip : ({ nadia: '"Asleep. The building is dead quiet after one, except for the cats."', saber: '"In my room by the gate. The building had power all night. Yours went out? Strange."', karim: '"At my uncle\'s, then home. Power cut? Not in my flat."' } as Record<Suspect, string>)[s], flag: 'asked-where' },
  { id: 'seen', label: 'Did you see anyone tonight?', reply: (t, s) => witness(s, t), flag: 'asked-seen' },
  { id: 'about', label: 'Tell me about yourself.', reply: (_t, s) => ({ nadia: '"Forty years teaching Arabic. Four cats now, since my husband. The grey one sheds like a carpet."', saber: '"Thirty years at this gate. This week I\'m re-plastering the stairs myself. My knees!"', karim: '"I handle my uncle\'s buildings. I park downstairs, the garage leaks oil on everything I own."' } as Record<Suspect, string>)[s], flag: 'profile' },
  { id: 'box', label: 'What do you know about a brass box?', reply: (t, s, st) => {
      if (s === 'nadia' && st.daughterKnown) return '"…So you found his letters. Yes. Fathy Mansour was my father. He rented your flat in 1987 and never told the family where he hid anything. I only wanted to know."';
      if (s === t && st.cornered) return ({ nadia: '"It was my father\'s! You had no right to it. I took back what was mine."', saber: '"I— I owe money, ya beh. Bad people. I thought there was gold. Forgive me."', karim: '"Fine. There was a contract in it. If it exists, my uncle can never sell. I needed it gone."' } as Record<Suspect, string>)[s];
      return ({ nadia: '"A box? Old Mr. Fathy, who lived in your flat before, used to polish a brass box on the balcony. Before your time."', saber: '"The old tenant, Ustaz Fathy, always said he left \'his rent\' in the walls. Old men\'s jokes."', karim: '"My uncle says the 1987 tenant left papers somewhere. Probably rotted."' } as Record<Suspect, string>)[s];
    }, flag: 'asked-box' },
  { id: 'power', label: 'How did you know when my power went out?', needs: 'concl-power', reply: (t, s) => s === t ? ({ nadia: '"I… heard it. Your fridge stopped humming. Through the floor."', saber: '"Ya beh, I guessed! Everyone\'s power cuts at 2:40!"', karim: '"Lucky guess? Bro, why are you recording me?"' } as Record<Suspect, string>)[s] + ' (They\'re rattled.)' : '"I didn\'t. I still don\'t know what you\'re talking about."', flag: 'pressed-power' },
  { id: 'daughter', label: "You're Fathy Mansour's daughter.", needs: 'concl-daughter', reply: (t, s) => s !== 'nadia' ? '"Who?"' : t === 'nadia' ? '"…Yes. And that box was all he left me. I\'m not sorry."' : '"Yes. I\'d never steal from you. But I watched the stairs tonight, because I knew someone wanted it. ' + witness('nadia', t).replace(/^"|"$/g, '') + '"', trust: 1, flag: 'daughter-talked' },
  { id: 'contract', label: 'The box held the 1987 rent contract.', needs: 'concl-motive', reply: (t, s) => s === 'karim' ? (t === 'karim' ? '"A piece of paper from 1987 shouldn\'t decide my family\'s future. …That\'s all I\'ll say."' : '"If that contract exists, my uncle loses. But I didn\'t take it. Ask who has the keys."') : '"Contracts are between you and the landlord, habibi."' },
];

export const LETTERS = {
  letter1: { title: 'Letter, dated 3 March 1987', text: 'To whoever lives here after me,\n\nI signed for these rooms today: twelve pounds a month, for as long as I live and my heirs after me. The landlord laughed. Old rent, he said, will outlive us all.\n\nI keep what matters in brass. If you find my box, know that it is not treasure. It is a promise.\n\nThe mirror where I shaved remembers my numbers when the water runs hot.\n\n— F. Mansour, watch-repairer' },
  letter2: { title: 'Letter, undated', text: 'My evenings belong to the radio. I keep my station at the year I came to this flat, and the set keeps my last secret for whoever finds that station by ear.\n\nThe box holds three things: the contract that makes these rooms ours forever, my wife\'s gold pounds, and letters for my daughter, N., who does not know I am her father. The landlord\'s family would burn the contract. Others would melt the gold.\n\n— F.M.' },
  letter3: { title: 'Letter, sealed in wax', text: 'N.,\n\nI watched you grow from the window above my rooms. I could never say it. The box is yours and these rooms are yours, by the paper inside.\n\nUnder the box, in the wall, I left the key I was given in 1987. Locks in this building are never changed. Use a blade to lift the false floor.\n\n— Your father, Fathy' },
};

export interface ClueDef { id: string; title: string; text: (thief: Suspect) => string; kind: 'clue' | 'herring' | 'letter' | 'profile' | 'item'; }
export const CLUES: ClueDef[] = [
  { id: 'cavity', title: 'Empty cavity', kind: 'clue', text: () => 'Behind the torn wallpaper: a hollow in the wall with a clean rectangle in the dust, 20 × 12 cm. The brass box sat here until tonight.' },
  { id: 'oven-clock', title: 'Oven clock: 02:41', kind: 'clue', text: () => 'The gas range\'s little electric clock froze when the breaker tripped. It reads 02:41. The building had power; only this flat went dark.' },
  { id: 'breaker', title: 'Breaker forced', kind: 'clue', text: () => 'The main breaker was switched off by hand. There are fresh scratch marks around the lever. Someone cut the lights on purpose.' },
  { id: 'prints', title: 'Footprints on the runner', kind: 'clue', text: t => TELLS[t].print },
  { id: 'smell', title: 'Smell at the key bowl', kind: 'clue', text: t => `The key bowl on the console is empty. The air around it still smells of ${TELLS[t].smell}.` },
  { id: 'item', title: 'Something dropped', kind: 'item', text: t => TELLS[t].itemName + '. ' + TELLS[t].itemBack },
  { id: 'slip', title: 'A slip of the tongue', kind: 'clue', text: t => TELLS[t].slip },
  { id: 'profile-nadia', title: 'Mrs. Nadia', kind: 'profile', text: () => TELLS.nadia.profile },
  { id: 'profile-saber', title: 'Am Saber', kind: 'profile', text: () => TELLS.saber.profile },
  { id: 'profile-karim', title: 'Karim', kind: 'profile', text: () => TELLS.karim.profile },
  { id: 'receipt', title: '1987 rent receipt', kind: 'clue', text: () => 'Twelve pounds, March 1987. Tenant: Fathy Mansour, watch-repairer. Witness: "N.M., age 10", in a child\'s hand.' },
  { id: 'letter1', title: 'Letter 1', kind: 'letter', text: () => LETTERS.letter1.text },
  { id: 'letter2', title: 'Letter 2', kind: 'letter', text: () => LETTERS.letter2.text },
  { id: 'letter3', title: 'Letter 3', kind: 'letter', text: () => LETTERS.letter3.text },
  { id: 'cigarette', title: 'Cigarette butt', kind: 'herring', text: () => 'A cheap Cleopatra cigarette butt in the kitchen bin. Am Saber smokes these… but so did Uncle Hamdy, who visited on Thursday. His receipt is under it.' },
  { id: 'rug-drag', title: 'Dragged rug', kind: 'herring', text: () => 'The rolled rug left a scrape mark across the tiles as if it was dragged recently. A dry-cleaning tag dated two days ago hangs off it.' },
  { id: 'scooter', title: 'Red scooter', kind: 'herring', text: () => 'A kid\'s red scooter by the cupboards, one wheel wet. It was raining on Tuesday. The wheel is still damp from the balcony downstairs?' },
];

export interface LinkDef { a: string; b: string; result: string; title: string; text: (t: Suspect) => string; pointsTo?: (t: Suspect) => Suspect | null; correct: boolean; }
/** Valid deductions and plausible wrong theories. Order of a/b doesn't matter. */
export const LINKS: LinkDef[] = [
  { a: 'oven-clock', b: 'slip', result: 'concl-power', title: 'Only the intruder knew', correct: true, text: t => `The power died at 02:41 inside this flat only. ${['Mrs. Nadia', 'Am Saber', 'Karim'][['nadia', 'saber', 'karim'].indexOf(t)]} knew the exact time anyway.`, pointsTo: t => t },
  { a: 'breaker', b: 'cavity', result: 'concl-planned', title: 'A planned theft', correct: true, text: () => 'Lights cut by hand, box taken from its hiding place: the thief knew exactly where to look and wanted the dark.' },
  { a: 'letter3', b: 'receipt', result: 'concl-daughter', title: 'The daughter upstairs', correct: true, text: () => 'Fathy\'s daughter "N." was ten in 1987 and lived above his rooms. Mrs. Nadia lives in flat 9, directly upstairs.' },
  { a: 'letter2', b: 'profile-karim', result: 'concl-motive', title: 'The contract motive', correct: true, text: () => 'The 1987 contract makes the old-rent tenancy permanent. Karim\'s family can\'t sell the building while it exists.' },
  ...(['nadia', 'saber', 'karim'] as Suspect[]).flatMap(s => [
    { a: 'prints', b: 'profile-' + s, result: 'concl-prints-' + s, title: 'Footprints match?', correct: true, text: (t: Suspect) => t === s ? `The prints fit ${SUSPECTS[s].name} exactly.` : `The prints don't fit ${SUSPECTS[s].name}. Wrong person.`, pointsTo: (t: Suspect) => (t === s ? s : null) },
    { a: 'item', b: 'profile-' + s, result: 'concl-item-' + s, title: 'Dropped item matches?', correct: true, text: (t: Suspect) => t === s ? `The dropped ${TELLS[s].itemName.toLowerCase()} belongs to ${SUSPECTS[s].name}.` : `Nothing ties it to ${SUSPECTS[s].name}.`, pointsTo: (t: Suspect) => (t === s ? s : null) },
    { a: 'smell', b: 'profile-' + s, result: 'concl-smell-' + s, title: 'Scent matches?', correct: true, text: (t: Suspect) => t === s ? `That smell is ${SUSPECTS[s].name}'s.` : `${SUSPECTS[s].name} doesn't smell like that.`, pointsTo: (t: Suspect) => (t === s ? s : null) },
  ]),
  { a: 'cigarette', b: 'profile-saber', result: 'theory-cig', title: 'Theory: the bawab smoked here', correct: false, text: () => 'Am Saber smokes Cleopatras. He must have stood in the kitchen tonight. (Is that receipt really nothing?)' },
  { a: 'rug-drag', b: 'cavity', result: 'theory-rug', title: 'Theory: box carried in the rug', correct: false, text: () => 'The thief rolled the box inside the rug to sneak it out. (But the rug is still here…)' },
  { a: 'scooter', b: 'profile-karim', result: 'theory-scooter', title: 'Theory: Karim rode in', correct: false, text: () => 'A wet scooter wheel: someone came in from the rain. Karim? (It hasn\'t rained tonight.)' },
];

export const DESCRIPTIONS: Record<string, string> = {
  plaque: 'Gold calligraphy on black velvet, in a heavy gilt frame. Grandmother hung it the day we moved in and nobody has dared move it since.',
  'folding-chairs': 'Four folding chairs for Eid guests, stacked against the wall with a little white side table. One hinge squeaks like a cat.',
  'curtain-teal': 'Teal velvet drapes over white sheers. Moonlight comes through in soft stripes. The hem is grey with dust.',
  'dining-table': 'The oval walnut table, polished so hard you can see the chandelier in it. Nobody eats here. It holds bags, flowers and someone\'s laptop.',
  laptop: 'A closed laptop with a cracked corner. It\'s dead. Even the charging light is out.',
  tote: 'A white cloth tote bag full of receipts and a scarf. Shopping from days ago.',
  'china-cabinet': 'The carved cherry vitrine: wedding glasses nobody uses, a gilt tea set, and a small locked drawer under the glass doors.',
  cupboard: 'Tall dark cupboard stuffed with winter blankets that smell of naphthalene.',
  'rolled-rug': 'A rug rolled up in plastic, leaning in the corner, waiting for a summer that never ends.',
  scooter: 'A kid\'s red kick-scooter, handlebars taped. One wheel is damp.',
  'coffee-table': 'Glass-top coffee table on gold legs, piled with books, water bottles and three remotes, none for the TV.',
  tv: 'The family TV, mounted above the cabinet. Press E to switch it on.',
  fan: 'A blue pedestal fan, parked for winter. Its cage is furred with dust.',
  'punching-bag': 'A free-standing red punching bag. Somebody\'s New Year resolution, now a coat stand.',
  'gym-ball': 'A light-blue gym ball, slightly soft. It rolls a few centimetres whenever someone walks past.',
  treadmill: 'The folded treadmill, wearing a jacket like a scarecrow.',
  'exercise-bike': 'A black exercise bike. The display still shows yesterday\'s 4 km, in someone\'s optimism.',
  'mountain-bike': 'A green mountain bike leaning on the wall. Flat back tyre.',
  plush: 'A mint-green plush toy, a dragon or an octopus, nobody agrees. It sits on the nightstand like a guard.',
  painting: 'A print of pink roses in a gold frame, a little crooked.',
  slides: 'A pair of black slides, left exactly where someone stepped out of them.',
  clock: 'The salon clock. It keeps Cairo time to the second. Its tick is the loudest thing in the flat.',
  console: 'Black marble console under the round mirror. The brass key bowl here is empty. The house keys always live in it.',
  'round-mirror': 'An oval mirror in dark carved wood. In the dark it shows only the corridor behind me.',
  phone: 'Grandfather\'s cream rotary phone. The dial has both numeral sets: ١ by 1, ٢ by 2, ٣ by 3… up to ٩ and ٠. Press E to make a call.',
  intercom: 'The intercom handset for the building gate. It goes straight to the bawab\'s room. Press E to call.',
  'door-front': 'The front door. Dark hardwood, and the way out to the stairs.',
  breaker: 'The grey distribution board. Press E to open it.',
  'exhaust-fan': 'A small exhaust fan venting into the light-well. A clothes line is strung beside it.',
  microwave: 'Microwave. Its display is blank. Power-cut amnesia.',
  kettle: 'Electric kettle, half full, still faintly warm. Someone made tea before the lights went.',
  'air-fryer': 'The air fryer. The house\'s newest and most respected appliance.',
  'upper-cabinets': 'Upper cabinets with green glass doors: tea boxes, sugar, three kinds of lentils.',
  range: 'The five-burner gas range with a foil splash guard. Its small electric clock is frozen.',
  'tap-kitchen': 'Kitchen tap. Press E to run the water.',
  'under-sink': 'Under the sink: pipes, a bucket and a forest of cleaning bottles.',
  dishwasher: 'The dishwasher, used mostly as a drying rack.',
  fridge: 'The fridge. Press E to open.',
  freezer: 'The freezer compartment. Press E to open.',
  'water-heater-kitchen': 'Kitchen water heater, a white cylinder. Its pilot lamp is off.',
  pipes: 'A brass gas pipe and an old water pipe running along the tiles. They knock when the heater cycles.',
  'gas-box': 'A small grey gas box with a wire running out of it. The meter reader\'s chalk mark: "١٤".',
  bin: 'Red bin, black bag, a broom leaning on it.',
  'bed-gaming': 'My bed. The blanket is still warm and twisted where I woke up.',
  'bedside-gaming': 'Bedside table: a charging cable, a water glass, nothing else.',
  'carved-mirror': 'An ornate white carved mirror frame leaning on the armchair, its glass long gone. Waiting to be "fixed someday".',
  'clothes-chair': 'The armchair. Technically. It\'s a wardrobe now.',
  'console-games': 'A white games console standing upright, two controllers beside it.',
  'tv-gaming': 'A big TV leaning against the wall instead of mounted. The bracket is somewhere in the cupboard.',
  'desk-gaming': 'White desk, two monitors, a lamp and a notebook.',
  notebook: 'My notebook. Last line: "check the wall thing again this weekend."',
  'open-wardrobe': 'Open shelves of folded clothes, a helmet perched on top.',
  'white-wardrobe': 'The tall white wardrobe. The door doesn\'t quite close.',
  socks: 'Socks. Singles. Their partners are in another dimension.',
  'sliding-wardrobe': 'Orange veneer and frosted glass, sliding doors. A suitcase lives on top.',
  suitcase: 'A blue suitcase on top of the wardrobe, full of summer clothes.',
  'bed-study': 'The study bedroom\'s bed, buried in laundry.',
  'nightstand-study': 'Orange two-drawer nightstand. Chargers, a hair tie, a bottle cap.',
  'curtain-leaf': 'The long yellow curtain with brown leaves, glowing orange where the street lamp hits it.',
  'gilt-mirror': 'A tall mirror in a gold frame. It makes the small room feel twice the size.',
  'papers-wall': 'Papers pinned and framed on the wall, too dark to read and none of my business.',
  'desk-study': 'Study desk: monitor, red bottle, a small plant.',
  'jacket-chair': 'A black jacket with gold embroidery hung on the desk chair.',
  'shelf-study': 'A floating shelf with a little plant and some framed odds and ends.',
  'clothes-floor': 'Clothes on the floor and a black bin bag. Someone has been packing or unpacking for a month.',
  'tub-1': 'Bathtub with a magenta mat in it.',
  'tap-bath1': 'Basin tap. Press E to run it. It only runs hot if the water heater is on.',
  'basin-1': 'Pedestal basin. A bar of soap shaped like a pebble.',
  'mirror-bath1': 'The mirror-cabinet over the basin. Fathy said this mirror "remembers his numbers when the water runs hot".',
  'heater-bath1': 'The bathroom water heater. Press E to switch it on.',
  'toilet-1': 'The toilet. A spare roll balances on the cistern.',
  'laundry-basket': 'Green laundry basket, overflowing. A broom in the corner.',
  scale: 'Bathroom scale. It lies, by agreement.',
  'tv-lounge': 'The big lounge TV on the damask wall. Dark.',
  'torn-wallpaper': 'The torn patch in the damask wallpaper, where I found the brass box last week.',
  'dresser-lounge': 'The huge walnut dresser with the giant mirror. One drawer has a small brass padlock.',
  'lounge-mirror': 'The dresser\'s great mirror. It reflects the room and nothing else.',
  'locked-drawer': 'A drawer with a small brass combination padlock: three dials.',
  'coffee-table-lounge': 'Coffee table with snack bags and a tote. Someone\'s movie night.',
  plant: 'A big rubber plant. One leaf is newly snapped.',
  'child-bike': 'A pink kid\'s bicycle with training wheels, parked indoors.',
  'folding-table': 'A folding metal side table with a cardboard box and an old radio on it.',
  radio: 'Fathy\'s old wooden radio, rescued from the storeroom. Press E to turn it on.',
  'floor-lamp': 'Floor lamp with a paper shade. The light switch by the archway controls the lounge.',
  'green-board': 'A sheet of green board on the floor beside a bin bag.',
  'shoe-cabinet': 'A white shoe cabinet in the inner hall. The shoes are lined up like soldiers.',
  'tub-2': 'The second bathroom\'s tub and shower.',
  'basin-2': 'Basin on a white vanity, toothbrushes in a mug.',
  'mirror-bath2': 'A tall plain mirror. Just a mirror.',
  'toilet-2': 'Toilet. Nothing hidden in the cistern. Yes, I checked.',
  washer: 'Top-loading washing machine with a mountain of laundry on it.',
  'big-wardrobe': 'The carved walnut wardrobe, doors open, stuffed with clothes.',
  'bed-master': 'The big bed with the carved headboard, under a mountain of clothes.',
  'bedside-master-n': 'Bedside table: perfume bottles and a jar of hand cream.',
  'bedside-master-s': 'Bedside table: medicine strips and reading glasses.',
  'painting-master': 'A painting of the sea at Alexandria in a gold frame.',
  'dresser-master': 'A dressing table with an enormous mirror, buried in bags and papers.',
  'master-mirror': 'The dressing-table mirror. My flashlight flares in it.',
  'coat-rack': 'A wooden coat rack wearing four coats at once.',
  'craft-desk': 'A black craft desk: glitter, ribbon reels, pens in pots, a half-finished birthday card.',
  'splatter-cabinet': 'A small white cabinet splattered with pink and green paint. Art happened here.',
  'drawer-cart': 'A brown plastic drawer cart with odd socks and hair ties.',
  'clothes-master': 'Clothes and a cardboard box on the floor.',
  'bath-window': 'The frosted window is propped open. A cold draft pulls through the flat.',
};
