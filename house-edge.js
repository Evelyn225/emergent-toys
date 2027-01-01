'use strict';
// House Edge, the rough version: throwing cards at a horde of dice. Rules and physics only: no DOM, no drawing.
// Units are about a card's length. x runs across the table, y up, z towards the player. house-edge.html draws it.
const HouseEdge = (() => {
  const KINDS = [
    { name: 'SLICE',  tag: 'PIERCE 3', does: 'Cuts through the first three dice it hits.' },
    { name: 'BLAST',  tag: 'BOOM',    does: 'Explodes on impact.' },
    { name: 'FROST',  tag: 'FREEZE',  does: 'Freezes a group. Frozen dice take double damage.' },
    { name: 'SPARK',  tag: 'CHAINS',  does: 'Lightning jumps to four more dice.' },
    { name: 'SPLIT',  tag: 'X3',      does: 'Splits into three in the air.' },
    { name: 'RETURN', tag: 'RETURNS', does: 'Flies out and back, and hits both ways.' },
    { name: 'WELL',   tag: 'PULLS',   does: 'Pulls dice together, then bursts.' },
    { name: 'ANVIL',  tag: 'HEAVY',   does: 'Knocks dice into the ones behind. Triple damage to big dice and bosses.' },
    { name: 'RICOCHET', tag: 'RATTLES', does: 'Bounces around the table through up to four dice.' },
    { name: 'FUSE',   tag: 'STICKS',  does: 'Sticks to a die and explodes after 0.7 seconds, with a wide blast.' },
    { name: 'WALL',   tag: 'BLOCKS',  does: 'Stands on the table and blocks dice for five seconds.' },
    { name: 'GUST',   tag: 'BLOWS',   does: 'Blows every die back up the table.' },
    { name: 'METEOR', tag: 'CRASHES', does: 'A giant card crashes down where it lands.' },
    { name: 'LOADED', tag: 'PAYS 6', does: 'Anything it kills lands on six and pays 6 chips. Hits harder at 150, 500 and 1,500 chips.' },
    { name: 'PLAGUE', tag: 'SPREADS', does: 'Infects three dice. It hurts them and spreads.' },
    { name: 'MIRROR', tag: 'COPIES',  does: 'Copies the last card you threw.' },
    { name: 'JOKER',  tag: 'ANYTHING', does: 'Turns into a random card when you throw it.' },
    { name: 'JACKPOT', tag: 'ROLLS',  does: 'Rolls a die. Higher rolls explode bigger and pay more. A six hits the whole table.' },
    { name: 'GHOST',  tag: 'THROUGH', does: 'Flies through every die to the back of the table.' },
    { name: 'TRAP',   tag: 'SNAPS',   does: 'Snaps at the next four dice to walk over it.' },
    { name: 'OIL',    tag: 'SLOWS',   does: 'Spills oil that slows dice. Lightning and explosions set it on fire.' },
    { name: 'ECHO',   tag: 'NEXT X2', does: 'Your next card is thrown twice.' },
    { name: 'SAW',    tag: 'GRINDS',  does: 'Rolls up the table and cuts every die in its way.' },
    { name: 'ACE',    tag: 'HUNTS',   does: 'Hunts the three toughest dice. Triple damage to big dice and bosses.' },
    { name: 'SKIP',   tag: 'HOPS',    does: 'Hops up the table three times and explodes at each hop.' },
    { name: 'DRILL',  tag: 'DRILLS',  does: 'Drills one die six times. If the die is killed, it moves to the next.' },
    { name: 'DOVES',  tag: 'FLOCK',   does: 'Bursts into four doves. Each one finds its own die.' },
    { name: 'PICKUP', tag: 'RAINS',   does: 'Eight small cards rain down where it lands.' },
    { name: 'MIDAS',  tag: 'GILDS',   does: 'Turns a group to gold. Gold dice are slow and pay triple.' },
    { name: 'CLOCK',  tag: 'TIME OUT', does: 'Almost stops the dice for three seconds. Each extra Clock in a wave lasts half as long.' },
    { name: 'SNOWBALL', tag: 'GROWS', does: 'Rolls up the table and grows with every hit.' },
    { name: 'CHARMER', tag: '+1 A CHARM', does: 'Hits one die, with +1 damage for every charm you carry.' }
  ];
  const FINISHES = [
    { name: 'Plain', does: '' },
    { name: 'Foil',  does: 'Foil: bounces to two more dice.' },
    { name: 'Holo',  does: 'Holo: throws two extra copies.' },
    { name: 'Gold',  does: 'Gold: kills pay double.' },
    { name: 'Prism', does: 'Prism: much bigger, and goes off twice.' }
  ];
  const SLICE = 0, BLAST = 1, FROST = 2, SPARK = 3, SPLIT = 4, RETURN = 5, WELL = 6, ANVIL = 7, RICOCHET = 8, FUSE = 9, WALL = 10, GUST = 11, METEOR = 12, LOADED = 13, PLAGUE = 14, MIRROR = 15, JOKER = 16, JACKPOT = 17, GHOST = 18, TRAP = 19, OIL = 20, ECHO = 21, SAW = 22, ACE = 23, SKIP = 24, DRILL = 25, DOVES = 26, PICKUP = 27, MIDAS = 28, CLOCK = 29, SNOWBALL = 30, CHARMER = 31;
  // Each finish does everything the ones before it do, and one thing more. So these are asked for with >=, not ===.
  const FOIL = 1, HOLO = 2, GOLD = 3, PRISM = 4;
  // What a finish does on one card. Most are the same on every card, but some cards never stop to bounce, or have nothing to go off.
  // Cards that hurt by hitting somebody. They crack steel, and send whoever they kill flying into the ones behind.
  const AIMED = [SLICE, SPLIT, RETURN, ANVIL, RICOCHET, GHOST, ACE, LOADED, DRILL, DOVES, CHARMER];
  const KEEN = [ANVIL, RETURN, GHOST], BIGGER = {
    [SLICE]: 'huge, goes twice, and cuts through every die.', [ANVIL]: 'huge, goes twice, and hits much harder.', [RETURN]: 'huge, goes twice, and hits much harder.', [GHOST]: 'huge, goes twice, and hits much harder.', [LOADED]: 'huge, goes twice, and hits harder.', [ACE]: 'huge, goes twice, and hits much harder.',
    [SPLIT]: 'huge, goes twice, and turns into five.', [RICOCHET]: 'huge, goes twice, and rattles for longer.', [WALL]: 'a much bigger wall.', [TRAP]: 'much bigger, and snaps at eight.', [OIL]: 'a much bigger slick.', [SAW]: 'much bigger, and cuts deeper.', [ECHO]: 'the next card goes three times.',
    [SKIP]: 'much bigger, and hops five times.', [DRILL]: 'huge, goes twice, and hits harder.', [DOVES]: 'huge, goes twice, and hits harder.', [PICKUP]: 'sixteen of them, and bigger.', [MIDAS]: 'a much bigger group, and they pay 5x.', [CLOCK]: 'lasts twice as long.', [SNOWBALL]: 'starts off huge, and hits harder.', [CHARMER]: 'huge, goes twice, and hits harder.'
  };
  // Foil makes a card bounce, but some never stop to do it. What it does for those, and how to say that a shinier one does it too.
  const FOILED = { [ANVIL]: ['hits harder.', 'hits harder'], [RETURN]: ['hits harder.', 'hits harder'], [GHOST]: ['hits harder.', 'hits harder'], [DRILL]: ['drills three more times.', 'drills for longer'], [DOVES]: ['two more doves.', 'has two more doves'], [SNOWBALL]: ['starts off bigger.', 'starts off bigger'] };
  const finishDoes = (kind, f) => f === FOIL && FOILED[kind] ? 'Foil: ' + FOILED[kind][0] : f === PRISM && BIGGER[kind] ? 'Prism: ' + BIGGER[kind] : FINISHES[f].does;
  // What a card still does from the finishes before the one it has, and what the next one up would bring.
  const keeps = card => { const all = [FOILED[card.kind] ? FOILED[card.kind][1] : 'bounces', 'throws copies', 'pays double'].slice(0, Math.max(0, card.finish - 1)); return all.length ? ' Also ' + (all.length > 1 ? all.slice(0, -1).join(', ') + ' and ' : '') + all[all.length - 1] + '.' : ''; };
  const upgradeDoes = card => card.finish >= PRISM ? '' : finishDoes(card.kind, card.finish + 1) + (card.finish ? ' Keeps everything it does now.' : '');
  // Cards that set each other up. Leave one on the table, then throw the other at it.
  const COMBOS = [
    { id: 'SHATTER', name: 'Shatter',   first: [FROST],  then: [ANVIL, METEOR, DRILL],          does: 'Heavy cards and Drills shatter frozen dice and hurt the ones next to them.' },
    { id: 'CONDUCT', name: 'Conductor', first: [FROST],  then: [SPARK],                         does: 'Lightning hits every frozen die.' },
    { id: 'SKATE',   name: 'Clean cut', first: [FROST],  then: [SLICE],                         does: "Frozen dice don't use up Slice's three hits." },
    { id: 'CARRY',   name: 'Carrier',   first: [PLAGUE], then: [SLICE, RETURN, RICOCHET, GHOST], does: 'A card that goes through a sick die infects everything it hits after.' },
    { id: 'OUTBREAK', name: 'Outbreak', first: [PLAGUE], then: [BLAST, METEOR, FUSE, JACKPOT, SKIP], does: 'Explosions spread the sickness to every die they reach.' },
    { id: 'IMPLODE', name: 'Implosion', first: [WELL],   then: [BLAST, METEOR],                 does: 'An explosion inside a Well makes it burst much bigger.' },
    { id: 'TOPPLE',  name: 'Timber',    first: [WALL],   then: [ANVIL, METEOR],                 does: 'Heavy cards knock a Wall over onto the dice behind it.' },
    { id: 'SWEEP',   name: 'Swept in',  first: [TRAP],   then: [GUST],                          does: "A Trap snaps at every die blown over it, and doesn't wear out." },
    { id: 'SETOFF',  name: 'Short fuse', first: [FUSE],  then: [SPARK, BLAST],                  does: 'Lightning or a Blast sets off nearby Fuses, 50% bigger.' },
    { id: 'WILDFIRE', name: 'Wildfire', first: [OIL],    then: [SPARK, BLAST, METEOR, FUSE, JACKPOT, SKIP], does: 'Lightning and explosions set Oil on fire.' },
    { id: 'AVALANCHE', name: 'Avalanche', first: [FROST], then: [SNOWBALL],                     does: 'A Snowball grows three times as fast on frozen dice.' },
    { id: 'CASHIN',  name: 'Cash in',   first: [MIDAS],  then: [ANVIL, METEOR, ACE, DRILL],     does: 'Heavy cards, Aces and Drills break gold dice open for extra chips.' }
  ];
  // What a charm goes with, so that the store can put one next to a deck that has it: kinds of card, or something about the run.
  const BOOMS = [BLAST, METEOR, FUSE, JACKPOT, SKIP], RICH = [LOADED, MIDAS, JACKPOT];
  const GOES = { COLD: [FROST], ICEBOX: [FROST], APPLE: [PLAGUE], PAPER: [OIL, WALL], BANG: BOOMS, MATCH: BOOMS, WIDE: [...BOOMS, FROST, WELL, OIL], SPUR: [SLICE, SPLIT, LOADED, ACE, DOVES, CHARMER], WALLET: RICH, PIGGY: RICH, DUST: RICH };
  const LEAD = 0.7;      // how often a charm on offer is one that goes with the run so far, if there is one
  const partners = kind => [...new Set(COMBOS.flatMap(c => c.first.includes(kind) ? c.then : c.then.includes(kind) ? c.first : []))];
  // The pace of the game, in seconds. refill: how long a card you throw takes to be replaced. settle: how long the last dice of a wave get to
  // come to rest and pay, and how much longer after a boss, which is full of chips. gap: from then to the next screen.
  const PACE = { refill: 1.8, settle: 0.7, boss: 0.7, gap: 0.2 };
  // Money. upgrade: what plain, foil, holo and gold cards cost to make one step shinier, before the wave is added. rush: every upgrade makes the
  // next one this much dearer, until the store next opens. card: a single card in the store, by finish.
  // out: how many cards you can throw out for nothing after buying a card or a pack, so that a new one need not water down the deck.
  // pack and packBy: a House pack, and how much more it costs for each wave. heat: how fast prices climb each wave after
  // the first store. shinier: how much more often packs and the store have shiny cards, for each wave played. chip: what a chip pays. off: what a die that
  // falls off the table pays, as nobody sees which way up it lands.
  const MONEY = { upgrade: [18, 32, 58, 110], rush: 0.35, card: [8, 16, 28, 40, 80], resale: [3, 5, 8, 12, 20], pack: 20, packBy: 5, heat: 0.7, shinier: 0.12, chip: 3, off: 3, out: 1 };
  // How many chips you have to hold for each step of damage, for what grows with your chips.
  const RICHES = [150, 500, 1500];
  // Waves. first, each and curve: how many dice, as first + each * wave + curve * wave squared. faster: how much speed each wave adds. extra: how much
  // likelier each wave makes it that a die takes an extra hit. late: from this wave on they toughen up for real, by lateBy hits a wave.
  // boss: how many more hits a boss takes for each wave.
  const WAVES = { first: 7, each: 4, curve: 0.68, faster: 0.11, extra: 0.2, late: 5, lateBy: 0.74, boss: 8 };
  const ODDS = [0, 1 / 6, 1 / 10, 1 / 14, 1 / 30], HAND = 3, HEARTS = 5, MIN_DECK = 5, SLOTS = 5, WIN = 15, STORE = 3, HASTE = 0.6, NEAR = 3.1, FAR = -23, BACK_EDGE = FAR - 1, PACK = 5, G = 22;
  const TYPES = { die: { h: 0.42, hp: 1, speed: 1.25, mass: 1 }, chip: { h: 0.42, hp: 1, speed: 1.65, mass: 0.7 }, big: { h: 0.78, hp: 4, speed: 0.75, mass: 4 }, boss: { h: 1.5, hp: 26, speed: 0.42, mass: 18 },
    steel: { h: 0.44, hp: 1, speed: 1.1, mass: 1.8 }, split: { h: 0.6, hp: 2, speed: 1.05, mass: 2.2 }, gold: { h: 0.55, hp: 2, speed: 2.25, mass: 1 }, twin: { h: 1.1, hp: 16, speed: 0.55, mass: 10 }, house: { h: 1.85, hp: 60, speed: 0.36, mass: 26 },
    bomb: { h: 0.46, hp: 1, speed: 1.15, mass: 1.2 }, hop: { h: 0.4, hp: 1, speed: 0.75, mass: 0.9 }, bouncer: { h: 1.45, hp: 22, speed: 0.42, mass: 20 }, magician: { h: 1.2, hp: 26, speed: 0.5, mass: 11 }, shark: { h: 1.35, hp: 30, speed: 0.45, mass: 15 } };
  const BOSSES = { boss: ['boss', 'The Pit Boss', 'Keeps calling in more dice.'], twin: ['twin', 'The Twins', 'Kill one and the other gets twice as fast.'], house: ['house', 'The House', 'Rolls more dice onto the table when it is hurt.'],
    bouncer: ['bouncer', 'The Bouncer', 'Blasts bounce off. Use direct hits.'], magician: ['magician', 'The Magician', 'Teleports, and leaves dice behind.'], shark: ['shark', 'The Loan Shark', 'Steals your chips. Kill it to get double back.'] }, BOSS = Object.keys(BOSSES);
  // Which boss a wave has. A run has a tour, 0 to 5, that says which ones it meets; the House always comes third. Tour 0 is the one to learn on.
  const TOURS = 6, bossOf = (wave, tour = 0) => { if (!wave || wave % 5) return null; const i = wave / 5 - 1, lap = Math.floor(i / 3); return BOSSES[i % 3 === 2 ? 'house' : i % 3 ? ['twin', 'magician', 'shark'][(Math.floor(tour / 2) + lap) % 3] : ['boss', 'bouncer'][(tour + lap) % 2]]; };
  const PAYS = { big: 2, boss: 8, twin: 5, house: 14, steel: 1, split: 1, gold: 6, bomb: 1, hop: 1, bouncer: 10, magician: 10, shark: 8 };
  // What a wave is the first to bring.
  const NEWS = { 2: 'Chips roll faster than dice.', 3: 'Big red dice take a few hits.', 4: 'Steel dice shrug off blasts. Direct hits crack them.', 6: 'Orange dice split in two.', 7: 'Black dice explode and hurt the dice around them.', 9: 'Pink dice jump.' };

  // Charms last the whole run. Some are better the more packs you open, some the fewer.
  const CHARMS = [
    { id: 'POCKET',  name: 'Deep pocket',   cost: 55, does: 'Hold a fourth card.' },
    { id: 'SHOE',    name: 'Horseshoe',     cost: 40, does: 'Every third throw is holo, if the card was plain.' },
    { id: 'SNAKE',   name: 'Snake eyes',    cost: 25, does: 'Dice that land on one pay 10 chips.' },
    { id: 'ROLLER',  name: 'High roller',   cost: 35, does: 'Dice that land on six pay double.' },
    { id: 'HANDS',   name: 'Quick hands',   cost: 40, does: 'Cards come back twice as fast.' },
    { id: 'SHARP',   name: 'Whetstone',     cost: 60, does: '+1 damage on every card.' },
    { id: 'WIDE',    name: 'Wide brim',     cost: 40, does: 'Anything that covers an area reaches 25% further.' },
    { id: 'CAT',     name: 'Black cat',     cost: 35, does: 'Every 13th kill explodes.' },
    { id: 'DOMINO',  name: 'Domino',        cost: 35, does: 'Dice you send flying hit other dice harder.' },
    { id: 'INSURE',  name: 'Insurance',     cost: 45, does: 'The first die to get through each wave is thrown back.' },
    { id: 'PENNY',   name: 'Lucky penny',   cost: 30, does: 'Shiny cards are twice as common in packs.' },
    { id: 'COLD',    name: 'Cold snap',     cost: 35, does: 'Killing a frozen die hurts the dice next to it.' },
    { id: 'PIGGY',   name: 'Piggy bank',    cost: 25, does: 'After each wave, get 1 chip for every 5 you have.' },
    { id: 'RUBBER',  name: 'Rubber band',   cost: 45, does: 'Cards bounce to one more die. Not Anvil, Return, Ghost or Drill.' },
    { id: 'WEIGHT',  name: 'Paperweight',   cost: 40, does: 'Dice walk 18% slower.' },
    { id: 'STREAK',  name: 'Hot streak',    cost: 30, does: 'Every 10 kills in a row pay 8 chips.' },
    { id: 'FEATHER', name: 'Feather',       cost: 35, does: '+1 damage on every card while your deck has 10 or fewer.' },
    { id: 'LONER',   name: 'Lone wolf',     cost: 30, does: 'Leave the store without buying a pack and dice pay 50% more until the next store.' },
    { id: 'HOARD',   name: 'Magpie',        cost: 40, does: 'With 15 or more cards in your deck, one throw in three is doubled.' },
    { id: 'LEECH',   name: 'Red ribbon',    cost: 45, does: 'Every 40 kills heal one heart.' },
    { id: 'CHEM',    name: 'Chemistry set', cost: 35, does: 'Every combo pays 4 chips.' },
    { id: 'ICEBOX',  name: 'Ice box',       cost: 30, does: 'Ice lasts twice as long, and frozen dice take triple damage.' },
    { id: 'BANG',    name: 'Double bang',   cost: 60, does: 'Cards that explode go off again, smaller.' },
    { id: 'SLEIGHT', name: 'Up the sleeve', cost: 45, does: 'A combo refills your hand.' },
    { id: 'GIANT',   name: 'Giant killer',  cost: 50, does: 'Double damage to big dice and bosses.' },
    { id: 'ALLIN',   name: 'All in',        cost: 30, does: '+2 damage on every card while you have one heart left.' },
    { id: 'STOP',    name: 'Hourglass',     cost: 35, does: 'Dice walk at half speed for the first six seconds of a wave.' },
    { id: 'TIP',     name: 'Tip jar',       cost: 30, does: 'A wave where nothing gets through pays 10 chips times the wave number.' },
    { id: 'SPUR',    name: 'Spurs',         cost: 45, does: 'Slice, Split, Loaded, Ace, Doves and Charmer go through one more die.' },
    { id: 'GLASS',   name: 'Magnifying glass', cost: 40, does: 'Your first throw each wave is prism.' },
    { id: 'APPLE',   name: 'Bad apple',     cost: 35, does: 'Sick dice burst when they are killed.' },
    { id: 'MATCH',   name: 'Matchbook',     cost: 50, does: 'Cards that explode leave a fire behind.' },
    { id: 'DUST',    name: 'Gold dust',     cost: 35, does: 'One die in ten is gold: slow, and pays triple.' },
    { id: 'OPENER',  name: 'Can opener',    cost: 30, does: 'Steel dice have no armour and pay double.' },
    { id: 'CACTUS',  name: 'Cactus',        cost: 30, does: 'When a die gets through, every other die takes 2 damage.' },
    { id: 'WALLET',  name: 'Fat wallet',    cost: 45, does: '+1 damage on every card while you hold 150 chips, +2 at 500 and +3 at 1,500.' },
    { id: 'SOCKS',   name: 'Matching socks', cost: 40, does: 'A card does +1 damage for every other card of its kind in your deck, up to 3.' },
    { id: 'ALBUM',   name: 'Stamp album',   cost: 60, does: '+1 damage on every card for every 5 different cards in your deck.' },
    { id: 'SHAKER',  name: 'Cocktail shaker', cost: 45, does: '+1 damage on every card for every 2 different combos you have set off this run, up to 4.' },
    { id: 'PAPER',   name: 'Fly paper',     cost: 35, does: 'Dice slowed by Oil or held by a Wall take double damage.' },
    { id: 'CROWN',   name: 'Crown',         cost: 55, does: '+1 damage on every card for each boss you beat while carrying it.' }
  ];

  // What a pack can have in it. The store sells the ones you have enough kinds of card for.
  const PACKS = [
    { id: 'ANY',   name: 'House pack', pays: 1,    kinds: null, does: 'Five random cards. The last one is shiny.' },
    { id: 'COLD',  name: 'Cold pack',  pays: 1.25, kinds: [FROST, ANVIL, SLICE, SPARK, METEOR, GUST, SNOWBALL] },
    { id: 'HOT',   name: 'Hot pack',   pays: 1.25, kinds: [BLAST, SPARK, METEOR, FUSE, OIL, WELL, JACKPOT, SKIP] },
    { id: 'TRICK', name: 'Trick pack', pays: 1.25, kinds: [SPLIT, RETURN, RICOCHET, GHOST, MIRROR, JOKER, ECHO, ACE, DOVES, PICKUP, CLOCK, CHARMER] },
    { id: 'HEAVY', name: 'Heavy pack', pays: 1.25, kinds: [ANVIL, METEOR, GUST, WALL, TRAP, PLAGUE, SAW, DRILL, SNOWBALL, MIDAS] },
    { id: 'LUCKY', name: 'Lucky pack', pays: 1.6,  kinds: null, does: 'Five random cards. The last two are shiny, and one is at least holo.' }
  ];
  // What a run starts with: a few cards, the pack that is opened before the first wave, and sometimes something else.
  const DECKS = [
    { id: 'HOUSE', name: 'House deck', cards: [SLICE, SLICE, SLICE],   pack: 'ANY',   does: 'Three Slices and a House pack.' },
    { id: 'COLD',  name: 'Cold deck',  cards: [FROST, FROST, SLICE],   pack: 'COLD',  does: 'Two Frosts, a Slice and a Cold pack.' },
    { id: 'HOT',   name: 'Hot deck',   cards: [BLAST, SPARK, OIL],     pack: 'HOT',   does: 'A Blast, a Spark, an Oil and a Hot pack.' },
    { id: 'RICH',  name: 'Rich deck',  cards: [LOADED, LOADED, SLICE], pack: 'LUCKY', chips: 25, does: 'Two Loadeds, a Slice, a Lucky pack and 25 chips.' },
    { id: 'SHORT', name: 'Short deck', cards: [],                      pack: 'ANY',   shiny: true, charms: ['FEATHER'], does: 'Five shiny cards and the Feather: +1 damage while your deck has 10 cards or fewer.' },
    { id: 'BLADE', name: 'Blade deck', cards: [SLICE, SLICE, SLICE, SLICE, SLICE], pack: 'ANY', charms: ['SPUR'], does: 'Five Slices, a House pack and the Spurs: Slice goes through four dice.' },
    { id: 'MAGIC', name: 'Magic deck', cards: [DOVES, RICOCHET, ECHO],   pack: 'TRICK', does: 'Doves, a Ricochet, an Echo and a Trick pack.' },
    { id: 'WILD',  name: 'Wild deck',  cards: [JOKER, JOKER, JOKER],   pack: 'TRICK', does: 'Three Jokers and a Trick pack.' },
    { id: 'GLASS', name: 'Glass deck', cards: [SLICE, BLAST, FROST],   pack: 'ANY',   shine: HOLO, shiny: true, fewer: 3, does: 'A holo Slice, Blast and Frost, and five shiny cards. Three fewer hearts.' },
    { id: 'FULL',  name: 'Full deck',  cards: [SLICE, BLAST, SPARK, FROST, SPLIT], pack: 'ANY', packs: 3, charms: ['HOARD'], does: 'Five cards, three packs and the Magpie: with 15 or more cards, one throw in three is doubled.' }
  ];
  // What the backs of your cards look like. They change nothing else.
  const BACKS = [{ id: 'HOUSE', name: 'House back' }, { id: 'GOLD', name: 'Gold leaf' }, { id: 'PRISM', name: 'Stained glass' }, { id: 'CHIPS', name: 'High roller' }, { id: 'MOON', name: 'Night shift' }, { id: 'MOTH', name: 'Moth' }, { id: 'COMET', name: 'Comet' }, { id: 'BONES', name: 'Bones' }, { id: 'ROYAL', name: 'Royal' }, { id: 'DRAGON', name: 'Dragon' }];
  // Dares, which the player sees as challenges: things to manage once, in any run. Each has something to collect: a card, a charm, a deck, a back for your cards or tickets.
  // far() says how much of it is done, out of `of`. It is given the run and the book.
  const DARES = [
    { id: 'MERGE',  name: 'Three of a kind',  does: 'Merge three cards into one.', of: 1, far: g => g.tally.merged, tickets: 5 },
    { id: 'ROLL',   name: 'On a roll',        does: 'Kill 30 dice in a row.', of: 30, far: g => g.top, kind: PICKUP },
    { id: 'STEEL',  name: 'Can opener',       does: 'Crack 30 steel dice in one run with direct hits.', of: 30, far: g => g.tally.steel, kind: DRILL },
    { id: 'FIVE',   name: 'Fully charmed',    does: 'Carry four charms at once.', of: 4, far: g => g.charms.length, kind: CHARMER },
    { id: 'THREAD', name: 'By a thread',      does: 'Clear a wave after the fifth with one heart left.', of: 1, far: g => g.tally.thread, charm: 'CACTUS' },
    { id: 'BET',    name: 'High stakes',      does: 'Win a side bet at the highest stake.', of: 1, far: g => g.tally.high, tickets: 10 },
    { id: 'WIDE',   name: 'Pack rat',         does: 'Have 25 cards in your deck.', of: 25, far: g => g.deck.length, deck: 'FULL' },
    { id: 'QUICK',  name: 'Quick work',       does: 'Beat a boss within 10 seconds of it showing up.', of: 1, far: g => g.tally.quick, charm: 'CROWN' },
    { id: 'CLEAN',  name: 'Untouched',        does: 'Clear six waves in a row without losing a heart.', of: 6, far: g => g.tally.clean, deck: 'GLASS' },
    { id: 'RICH',   name: 'Rolling in it',    does: 'Hold 2,000 chips at once.', of: 2000, far: g => g.wave ? g.chips : 0, back: 'CHIPS' },
    { id: 'MIX',    name: 'Mixologist',       does: 'Set off four different combos in one run.', of: 4, far: g => Object.keys(g.pulled).length, tickets: 12 },
    { id: 'THROW',  name: 'One good throw',   does: 'Kill 25 dice with one throw.', of: 25, far: g => g.feat.n, back: 'COMET' },
    { id: 'WINDOW', name: 'Window shopping',  does: 'Clear wave nine without spending or betting any chips.', of: 9, far: g => g.tally.bought ? 0 : cleared(g), tickets: 15 },
    { id: 'THIN',   name: 'Travelling light', does: 'Clear wave ten with eight cards or fewer.', of: 10, far: g => g.tally.thin, tickets: 20 },
    { id: 'WIN',    name: 'Beat the house',   does: 'Clear wave 15.', of: 1, far: (g, b) => b.wins, back: 'GOLD' },
    { id: 'RAINBOW', name: 'Both ends of it', does: 'Have two prism cards in your deck.', of: 2, far: g => g.wave ? g.deck.filter(c => c.finish === PRISM).length : 0, back: 'PRISM' },
    { id: 'DAYS',   name: 'Regular',          does: "Play today's run three days in a row.", of: 3, far: (g, b) => b.days, back: 'MOON' },
    { id: 'FOUND',  name: 'Collector',        does: 'Find 60 different cards for the binder.', of: 60, far: (g, b) => found(b), back: 'MOTH' },
    { id: 'BETS',   name: 'The gambler',      does: 'Win four side bets in one run.', of: 4, far: g => g.tally.bets, tickets: 25 },
    { id: 'KILLS',  name: 'Bone collector',   does: 'Kill 5,000 dice in total.', of: 5000, far: (g, b) => b.kills + g.kills - g.counted, back: 'BONES' },
    { id: 'FAR',    name: 'Overtime',         does: 'Clear wave 20.', of: 20, far: cleared, tickets: 40 },
    { id: 'BARE',   name: 'Nothing up my sleeve', does: 'Beat the house without carrying a charm.', of: 15, far: g => g.tally.charmed || g.charms.length ? 0 : cleared(g), tickets: 60 },
    { id: 'DECKS',  name: 'Full set',         does: 'Beat the house with five different decks.', of: 5, far: (g, b) => b.beat.length, back: 'ROYAL' },
    { id: 'TABLE',  name: 'The high table',   does: 'Get to table four.', of: 4, far: (g, b) => b.table, back: 'DRAGON' }
  ];
  function cleared(g) { return g.fighting || g.over ? g.wave - 1 : g.wave; }
  const met = (d, g, b) => d.far(g, b) >= d.of, dareFor = (what, id) => DARES.find(d => d[{ kinds: 'kind', charms: 'charm', decks: 'deck', backs: 'back' }[what]] === id) || null;
  // Dares that have just been managed. They wait in the book until they are collected.
  const daring = (g, b) => DARES.filter(d => !b.dares.includes(d.id) && !b.met.includes(d.id) && met(d, g, b)).map(d => d.id);
  function claim(b, id) { const d = DARES.find(x => x.id === id); if (!d || !b.met.includes(id) || b.dares.includes(id)) return false; b.met = b.met.filter(x => x !== id); b.dares.push(id); if (d.tickets) b.tickets = Math.min(1e6, b.tickets + d.tickets); return true; }
  // Playing earns XP, and each level puts a few new things in the game. Whatever is not listed here, and is not the prize for a dare, is there from the start.
  const LEVELS = [
    { kinds: [FUSE], charms: ['COLD'] }, { kinds: [GUST], decks: ['COLD'] }, { kinds: [RICOCHET, SKIP], charms: ['DOMINO', 'CAT'] }, { kinds: [WELL], charms: ['LEECH'] }, { kinds: [OIL], charms: ['STOP'], decks: ['HOT'] },
    { kinds: [WALL], charms: ['POCKET'] }, { kinds: [PLAGUE, SNOWBALL], charms: ['CHEM'] }, { kinds: [JACKPOT], decks: ['RICH'] }, { kinds: [GHOST], charms: ['ICEBOX', 'FEATHER'] }, { kinds: [TRAP], charms: ['RUBBER'] },
    { kinds: [DOVES], decks: ['SHORT'], charms: ['SLEIGHT', 'LONER'] }, { kinds: [ECHO], charms: ['SHOE', 'HOARD'] }, { kinds: [SAW], charms: ['BANG'] }, { kinds: [MIRROR], charms: ['GIANT'] }, { kinds: [ACE, JOKER], charms: ['ALLIN'] },
    { kinds: [CLOCK], charms: ['SPUR'] }, { decks: ['BLADE'], charms: ['GLASS'] }, { kinds: [MIDAS], charms: ['APPLE'] }, { decks: ['MAGIC'], charms: ['TIP', 'DUST'] }, { decks: ['WILD'], charms: ['OPENER', 'MATCH'] }
  ].map(l => ({ kinds: [], charms: [], decks: [], ...l })), DAILY_LEVEL = 5;
  const stepTo = n => 50 + (n - 1) * 15;             // XP from level n to the next
  function levelOf(xp) { let n = 1; while (n <= LEVELS.length && xp >= stepTo(n)) xp -= stepTo(n++); return { n, into: n > LEVELS.length ? 0 : xp, need: n > LEVELS.length ? 0 : stepTo(n) }; }
  const levelFor = (what, id) => { const i = LEVELS.findIndex(l => l[what].includes(id)); return i < 0 ? 1 : i + 2; };
  // Everything a player has open. `early` is cards they already had before there were levels, `dares` the dares they have collected on.
  function openTo(xp, early = [], dares = []) { const n = levelOf(xp).n, all = (what, ids) => ids.filter(id => { const d = dareFor(what, id); return d ? dares.includes(d.id) : levelFor(what, id) <= n || what === 'kinds' && early.includes(id); }); return { kinds: all('kinds', KINDS.map((_, i) => i)), charms: all('charms', CHARMS.map(c => c.id)), decks: all('decks', DECKS.map(d => d.id)), backs: BACKS.map(b => b.id).filter(id => id === 'HOUSE' || dares.includes(dareFor('backs', id).id)) }; }
  // What was added last, to show to somebody who was already past the levels it came in at.
  const LATEST = { v: 3, kinds: [], charms: ['WALLET', 'SOCKS', 'ALBUM', 'SHAKER', 'PAPER'], decks: [] };

  // Beat the house and the next table opens. Each has the rules of every table before it.
  const TABLES = ['', 'Dice are 10% faster.', 'Big dice take two more hits.', 'You start with one less heart.', 'The store costs 25% more.', 'Bosses have 50% more health.', 'Steel dice from the first wave.', '25% more dice.'];
  // Numbers that always come out the same for the same seed, for the daily run.
  const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  const crowdOn = (k, n) => Math.ceil(Math.min(n, 80) * k);      // capped, or late waves would bury the table
  const tougher = (k, w) => Math.ceil(k) * (1 + Math.floor(w / 8));
  // Side bets on the next wave. A bet makes that wave harder in one way, and the more is put down the harder it gets. It is won by
  // losing no hearts. Three sizes, and does() says exactly what each one changes.
  const BETS = [
    { id: 'FAST',  name: 'Faster dice',   by: [0.25, 0.5, 0.8], does: k => 'Dice move ' + Math.round(k * 100) + '% faster' },
    { id: 'CROWD', name: 'Bigger crowd',  by: [0.5, 1, 1.75],   does: (k, w, n) => crowdOn(k, n) + ' more dice, on top of ' + n },
    { id: 'TOUGH', name: 'Tougher dice',  by: [0.5, 1, 2],      does: (k, w) => { const n = tougher(k, w); return (k < 1 ? 'Every other die takes ' : 'Every die takes ') + n + ' more hit' + (n > 1 ? 's' : ''); } },
    { id: 'CLOSE', name: 'Shorter table', by: [0.15, 0.25, 0.35], does: k => 'Dice start ' + Math.round(k * 100) + '% closer to you' },
    { id: 'SLOW',  name: 'Slow hands',    by: [1, 2, 3],        does: k => 'Cards take ' + ['twice', 'three times', 'four times'][k - 1] + ' as long to come back' }
  ], BET_PAYS = [1.75, 2.25, 3], BET_PART = [0.25, 0.5, 1], OLD_BETS = ['CLEAN', 'FEW', 'STREAK', 'SIXES'];      // the old ones only asked for something

  // Upgrades are bought with tickets and last for good. Four branches; each one needs the one before it in its branch.
  const BRANCHES = ['Hand', 'House', 'Luck', 'Heart'];
  const PERKS = [
    { id: 'BLAST',   cost: 6,   name: 'Better start',  does: 'The first card you throw each wave deals one extra damage.' },
    { id: 'QUICK',   cost: 30,  name: 'Quick fingers', does: 'Cards come back 25% faster.' },
    { id: 'SHINE',   cost: 60,  name: 'Shiny start',   does: 'Your starting cards are foil.' },
    { id: 'FAVE',    cost: 100, name: 'Favourite',     does: 'Start every run with a card from your binder.' },
    { id: 'MONEY',   cost: 6,   name: 'Pocket money',  does: 'Start each run with 20 chips.' },
    { id: 'HAGGLE',  cost: 35,  name: 'Haggling',      does: 'Everything in the store is 10% cheaper.' },
    { id: 'REGULAR', cost: 60,  name: 'Regular',       does: 'The first restock in each store is free.' },
    { id: 'SIXTH',   cost: 110, name: 'Sixth charm',   does: 'Carry six charms.' },
    { id: 'LUCK',    cost: 8,   name: 'Lucky hands',   does: 'Shiny cards turn up 33% more often.' },
    { id: 'SECOND',  cost: 45,  name: 'Second pack',   does: 'Open two packs before the first wave.' },
    { id: 'GIFT',    cost: 75,  name: 'House gift',    does: 'Pick one of three charms before the first wave.' },
    { id: 'BOW',     cost: 120, name: 'Top of the pack', does: 'Two foils in each starting pack; the last card in shop packs is at least holo.' },
    { id: 'MORE',    cost: 8,   name: 'Sixth heart',   does: 'Start with six hearts.' },
    { id: 'LONG',    cost: 35,  name: 'Longer table',  does: 'Dice start further away.' },
    { id: 'AID',     cost: 60,  name: 'First aid',     does: 'Heal one extra heart after each boss wave.' },
    { id: 'WIND',    cost: 100, name: 'Second wind',   does: 'Once a run, losing your last heart blows the dice back and leaves you with one.' }
  ].map((p, i) => ({ ...p, branch: i >> 2, step: i % 4 }));
  const SPARE = [1, 2, 3, 5, 12];              // tickets for a spare card, by finish

  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  function turn(q, v) {             // a vector turned by a quaternion [x, y, z, w]
    const t = cross(q, v).map(n => n * 2), u = cross(q, t);
    return [v[0] + q[3] * t[0] + u[0], v[1] + q[3] * t[1] + u[1], v[2] + q[3] * t[2] + u[2]];
  }
  function spin(q, w, dt) {
    const [x, y, z, s] = q, [a, b, c] = w, k = dt / 2;
    const r = [x + k * (a * s + b * z - c * y), y + k * (b * s + c * x - a * z), z + k * (c * s + a * y - b * x), s - k * (a * x + b * y + c * z)], l = Math.hypot(...r);
    return r.map(n => n / l);
  }
  const FACES = [[0, 1, 0], [0, 0, 1], [1, 0, 0], [-1, 0, 0], [0, 0, -1], [0, -1, 0]];       // where 1 to 6 are; 2 is the face it looks at you with
  const faceUp = q => FACES.map(f => turn(q, f)[1]).reduce((b, y, i, a) => y > a[b] ? i : b, 0) + 1;
  const CUBE = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) CUBE.push([x, y, z]);
  const RIM = []; for (let i = 0; i < 8; i++) for (const z of [-0.2, 0.2]) RIM.push([Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4), z]);

  // ---------- the back room: toys to keep between runs. One of them at a time brings its luck along.
  const TOYS = [
    { id: 'BELL',   name: 'Counter bell', cost: 6,  does: 'Dice walk 5% slower.' },
    { id: 'LAMP',   name: 'Desk lamp',    cost: 10, does: 'Cards come back 10% faster.' },
    { id: 'RADIO',  name: 'Radio',        cost: 14, does: 'Every combo pays 2 chips.' },
    { id: 'CRADLE', name: 'Dice cradle',  cost: 18, does: 'Hits knock dice back 40% further.' },
    { id: 'BOBBLE', name: 'Bobblehead',   cost: 24, does: 'Bosses have 10% less health.' }
  ];
  function buyToy(b, id) { const t = TOYS.find(x => x.id === id); if (!t || b.toys.includes(id) || b.tickets < t.cost) return false; b.tickets -= t.cost; b.toys.push(id); return true; }
  // The coin pusher. Each run you finish leaves chips to play it with, and a capsule won from it holds one of these. They are small, they
  // last for good, and each can be won again until it is full.
  const TOKENS = 99, GIFTED = 15, GILT = 1, OLD_SLOT = 32, FULL = 15;      // most chips it keeps for you, how many you get with it, tickets for a gold one, for the slot machine that used to stand there, and for a capsule once everything is full
  const BOOSTS = [
    { id: 'CHIPS',  name: 'Deep pockets',    most: 10, each: 2, does: n => 'Start each run with ' + n + ' more chips.' },
    { id: 'PRICE',  name: 'Friendly prices', most: 8,  each: 1, does: n => 'Everything in the store is ' + n + '% cheaper.' },
    { id: 'SHINY',  name: 'Extra polish',    most: 10, each: 3, does: n => 'Shiny cards turn up ' + n + '% more often.' },
    { id: 'QUICK',  name: 'Quick feet',    most: 10, each: 1, does: n => 'Cards come back ' + n + '% faster.' },
    { id: 'SLOW',   name: 'Snail pace',      most: 8,  each: 1, does: n => 'Dice walk ' + n + '% slower.' },
    { id: 'BOSS',   name: 'Loose screws',    most: 8,  each: 2, does: n => 'Bosses have ' + n + '% less health.' },
    { id: 'KNOCK',  name: 'Big hammer',      most: 8,  each: 2, does: n => 'Hits knock dice back ' + n + '% further.' },
    { id: 'STUBS',  name: 'Lucky stubs',     most: 10, each: 2, does: n => 'Runs pay ' + n + '% more tickets.' },
    { id: 'STUDY',  name: 'Quick study',     most: 10, each: 2, does: n => 'Runs give ' + n + '% more XP.' }
  ];
  const boosted = d => Object.fromEntries(BOOSTS.map(t => [t.id, d && typeof d === 'object' && Number.isInteger(d[t.id]) && d[t.id] > 0 ? Math.min(t.most, d[t.id]) : 0]));
  const chipsFor = wave => Math.min(12, 2 + Math.round(Math.max(0, wave) * 0.7));
  // What is in a capsule. Whatever is full does not come up again.
  function prize(b, random) { const left = BOOSTS.filter(t => b.boosts[t.id] < t.most); if (!left.length) { b.tickets = Math.min(1e6, b.tickets + FULL); return { id: '', tickets: FULL }; } const t = left[Math.min(left.length - 1, Math.floor(random() * left.length))]; return { id: t.id, n: ++b.boosts[t.id] }; }

  // What a run keeps count of, for the dares.
  const ONCE = [SLICE, ANVIL, WALL, TRAP, OIL, SAW, SKIP, PICKUP, MIDAS, CLOCK, SNOWBALL];      // prism does something else for these than going off twice
  const SPURRED = [SLICE, SPLIT, LOADED, ACE, DOVES, CHARMER];
  const NICE = [FUSE, MIDAS];           // these do nothing to the one they touch
  const TALLY = { merged: 0, steel: 0, thread: 0, high: 0, bets: 0, quick: 0, clean: 0, bought: 0, thin: 0, charmed: 0 };

  function create({ random = Math.random, wide = 4.6, perks = [], favourite = null, table = 1, daily = 0, pool = null, start = 'HOUSE', toy = '', tour = 0, boosts = null } = {}) {
    const small = boosted(boosts), part = Object.fromEntries(BOOSTS.map(t => [t.id, small[t.id] * t.each / 100])), more = id => part[id];      // from the coin pusher
    const kinds = pool ? pool.kinds : KINDS.map((_, i) => i), relics = pool ? CHARMS.filter(c => pool.charms.includes(c.id)) : CHARMS, style = DECKS.find(d => d.id === start) || DECKS[0];
    let luck = random;      // what turns up, as opposed to how things bounce
    const fate = tag => { if (daily) luck = seeded(Math.imul(daily, 31) + tag * 7919); };
    const perk = id => perks.includes(id), heartsFor = s => Math.max(1, HEARTS + (perk('MORE') ? 1 : 0) - (table > 3 ? 1 : 0) - (s.fewer || 0)); let most = heartsFor(style);
    const g = { wide, time: 0, wave: 0, hearts: most, most, chips: (perk('MONEY') ? 20 : 0) + (style.chips || 0) + small.CHIPS * 2, start: style.id, toy: TOYS.some(t => t.id === toy) ? toy : '', feat: { n: 0, kind: 0, finish: 0 }, pulled: {}, xpaid: 0, fed: 0, tour, tally: { ...TALLY }, crowns: 0, counted: 0, clock: 0, ticks: 0, balls: [], bossAt: 0, lost: 0, first: false, packs: (style.packs || 1) + (perk('SECOND') ? 1 : 0), gift: null, wind: false, deck: [], draw: [], hand: [null, null, null], wait: [0, 0, 0], took: [], enemies: [], cards: [], wells: [], fuses: [], walls: [], traps: [], rocks: [], slicks: [], saws: [], echo: 0, last: SLICE, queue: [], later: [], events: [], charms: [], offer: null, bet: null, table, daily, paid: 0, dealt: 0, top: 0, slots: SLOTS + (perk('SIXTH') ? 1 : 0), shelf: [], pairs: {}, cuts: 0, ups: 0, outs: 0, rolls: 0, kills: 0, throws: 0, row: 0, rowAt: -9, packed: false, alone: false, saved: false, fighting: false, over: false, next: 0, id: 1 };
    const say = (what, more) => g.events.push({ what, ...more });
    const pick = a => a[Math.floor(random() * a.length)];
    const own = id => g.charms.includes(id);
    const ring = id => say('charm', { id });
    const harder = () => (own('SHARP') ? 1 : 0) + (own('FEATHER') && g.deck.length <= 10 ? 1 : 0) + (own('ALLIN') && g.hearts === 1 ? 2 : 0) + (own('CROWN') ? g.crowns : 0) + (own('WALLET') ? purse() : 0) + (own('ALBUM') ? Math.floor(variety() / 5) : 0) + (own('SHAKER') ? shaken() : 0) + (who && who.more || 0);
    // Steps of damage from the chips in hand, and how many kinds of card are in the deck.
    const purse = () => RICHES.filter(n => g.chips >= n).length, variety = () => new Set(g.deck.map(c => c.kind)).size, shaken = () => Math.min(4, Math.floor(Object.keys(g.pulled).length / 2)), copies = kind => g.deck.filter(c => c.kind === kind).length;
    const size = () => HAND + (own('POCKET') ? 1 : 0);
    const alive = () => g.enemies.filter(e => !e.dead);

    // ---------- packs and the deck
    const make = (kind, finish = 0) => ({ id: g.id++, kind, finish });
    function finishRoll(least = 0, ripe = 1) {
      let r = luck();
      for (let f = 4; f > 0; f--) if ((r -= ODDS[f] * (own('PENNY') ? 2 : 1) * (perk('LUCK') ? 1.33 : 1) * (1 + more('SHINY')) * ripe) < 0) return Math.max(f, least);
      return least;
    }
    const ripe = () => 1 + g.wave * MONEY.shinier;
    // Five cards, the last always shiny. What turns up is yours for the run.
    const inPack = id => { const p = PACKS.find(x => x.id === id); return p.kinds ? p.kinds.filter(k => kinds.includes(k)) : kinds; }, sells = p => !p.kinds || inPack(p.id).length > 3;
    function openPack(id = g.wave ? 'ANY' : style.pack) {
      fate(g.dealt++); const from = inPack(id), least = i => i === PACK - 1 ? (perk('BOW') || id === 'LUCKY' ? HOLO : FOIL) : (id === 'LUCKY' || perk('BOW') && !g.wave) && i === PACK - 2 || style.shiny && !g.wave ? FOIL : 0;
      const out = [];
      for (let i = 0; i < PACK; i++) { let k; do k = from[Math.floor(luck() * from.length)]; while (out.filter(c => c.kind === k).length > 1); out.push(make(k, Math.min(g.wave ? PRISM : FOIL, finishRoll(least(i), ripe())))); }
      g.deck.push(...out); g.packed = true;
      return out;
    }
    function deal() {
      if (!g.draw.length) {         // everything not in your hand goes back in
        g.draw = g.deck.filter(c => !g.hand.includes(c) && !g.cards.some(f => f.card === c && !f.ghost && !f.down));
        for (let i = g.draw.length - 1; i > 0; i--) { const j = Math.floor(luck() * (i + 1)); [g.draw[i], g.draw[j]] = [g.draw[j], g.draw[i]]; }
      }
      return g.draw.pop() || null;
    }

    // ---------- waves
    const heads = w => Math.round((WAVES.first + w * WAVES.each + w * w * WAVES.curve) * (table > 7 ? 1.25 : 1));
    // How far the side bet pushes one thing in the wave being played. Nothing without a bet.
    const twist = id => g.fighting && g.bet && g.bet.id === id ? BETS.find(b => b.id === id).by[g.bet.level] : 0;
    function startWave() {
      g.wave++; fate(90000 + g.wave); g.fighting = true; g.queue = []; g.draw = []; g.hand = Array(size()).fill(null); g.wait = g.hand.map(() => 0); for (let i = 0; i < g.hand.length; i++) g.hand[i] = deal();
      g.traps = []; g.slicks = []; g.saws = []; g.balls = []; g.clock = 0; g.ticks = 0; g.lost = 0; if (g.bet) g.tally.bought++; g.fresh = true; g.echo = 0; g.pairs = {}; g.alone = own('LONER') && !g.packed; g.saved = false; if (g.alone) ring('LONER');
      fate(120000 + g.wave);          // whatever deck you hold, today's waves are the same
      const n = heads(g.wave), w = g.wide - 0.7; let t = 0.4, left = n;
      while (left > 0) {            // they come in ragged rows
        const row = Math.min(left, 3 + Math.floor(luck() * Math.min(7, 1.5 + g.wave * 0.6)));
        for (let i = 0; i < row; i++) {
          const r = luck(), type = g.wave > 2 && r < 0.05 + g.wave * 0.012 ? 'big' : g.wave > 1 && r < 0.3 ? 'chip' : (g.wave > 3 || table > 6) && r > (table > 6 ? 0.86 : 0.94) - g.wave * 0.01 ? 'steel' : g.wave > 5 && r > 0.87 - g.wave * 0.016 ? 'split' : g.wave > 6 && r < 0.36 ? 'bomb' : g.wave > 8 && r < 0.41 ? 'hop' : 'die';
          g.queue.push({ at: t + luck() * 0.7, type, x: -w + (i + 0.2 + luck() * 0.6) / row * w * 2 });
        }
        left -= row; t += Math.max(0.9, 3.4 - g.wave * 0.24);
      }
      const boss = bossOf(g.wave, g.tour); if (boss) for (const x of boss[0] === 'twin' ? [-0.45, 0.45] : [0]) g.queue.push({ at: 2, type: boss[0], x: x * g.wide });
      if (g.wave > 1 && luck() < 0.4) g.queue.push({ at: 4 + luck() * 8, type: 'gold', x: luck() < 0.5 ? -1 : 1 });
      for (let i = crowdOn(twist('CROWD'), n); i > 0; i--) g.queue.push({ at: 0.4 + luck() * t, type: 'die', x: (luck() * 2 - 1) * w, extra: true });
      g.queue.sort((a, b) => a.at - b.at); g.next = 0;
      say('wave', { n: g.wave });
    }
    const gild = (e, pays = 3) => { if (e.gilt >= pays || e.boss || e.type === 'gold') return; if (!e.gilt) e.speed *= 0.55; e.gilt = pays; };
    const late = () => Math.max(0, Math.floor((g.wave - WAVES.late) * WAVES.lateBy));      // past a certain wave they toughen up for real
    function spawn(type, x, z = Math.max(FAR, -10 - g.wave * 2 - (perk('LONG') ? 3.5 : 0) - (table === TABLES.length ? 2 : 0))) {
      const T = TYPES[type], boss = BOSS.includes(type), hp = boss ? Math.round((T.hp + g.wave * WAVES.boss) * (table > 5 ? 1.5 : 1) * (g.toy === 'BOBBLE' ? 0.9 : 1) * (1 - more('BOSS'))) : type === 'gold' ? T.hp : T.hp + (type === 'big' || type === 'split' ? Math.floor(g.wave / 3) + late() * 2 + (type === 'big' && table > 2 ? 2 : 0) : random() < (g.wave - 2) * WAVES.extra ? Math.ceil(g.wave / 8) + late() : 0);
      const e = { id: g.id++, type, h: T.h, mass: T.mass, hp, full: hp, speed: T.speed * (1 + g.wave * WAVES.faster) * (0.9 + random() * 0.2) * (table > 1 ? 1.1 : 1), p: [x, T.h, z], v: [0, 0, 0], q: [0, 0, 0, 1], w: [0, 0, 0], beat: random() * 7, ice: 0, sick: null, loaded: false, flash: 0, dead: false, rest: 0, age: 0, gone: 0, pays: 1, struck: null };
      if (type !== 'gold') { e.speed *= 1 + twist('FAST'); if (twist('CLOSE')) e.p[2] = NEAR + (z - NEAR) * (1 - twist('CLOSE')); if (twist('TOUGH') && random() < twist('TOUGH')) e.hp = e.full = hp + tougher(twist('TOUGH'), g.wave); }
      if (type === 'steel') { if (own('OPENER')) e.open = true; else e.armour = 2; }
      if (type === 'die' && own('DUST') && random() < 0.1) gild(e);
      if (type === 'hop') { e.leap = 0.6 + random() * 1.4; e.air = 0; }
      if (type === 'gold') { e.dir = -Math.sign(x) || 1; e.p = [-e.dir * (g.wide + 0.4), T.h, -5 - random() * 5]; e.speed = T.speed; say('gold', {}); }
      if (boss) { e.boss = true; e.trick = 4; if (type === 'bouncer') e.armour = 3; if (!g.enemies.some(x => x.boss && !x.dead)) g.bossAt = g.time; }
      g.enemies.push(e); return e;
    }

    // ---------- hurting things
    function hit(e, damage, push, gold, six, shove = 0) {      // shove: hit by something solid, and how far down the line it carries
      if (e.dead) return;
      if (shove && damage < 999 && e.type === 'steel' && !e.cracked && (e.armour > 0 || e.open)) { e.cracked = true; g.tally.steel++; }
      const rung = g.time - (e.rang ?? -1) < 0.3;      // a card and its own blast count as one
      if ((e.armour > 0 || rung) && damage < 999) {
        if (shove) { if (e.armour > 0) say('crack', { p: e.p.slice() }); e.armour = 0; e.rang = -1; }
        else { if (!rung) { e.armour--; e.rang = g.time; e.flash = 0.5; e.v[2] -= 1.5; say('clink', { p: e.p.slice() }); } return; }
      }
      const dmg = damage * (e.ice > 0 ? own('ICEBOX') ? 3 : 2 : 1) * (own('GIANT') && (e.boss || e.type === 'big') ? 2 : 1) * (own('PAPER') && ((e.oil || 0) > g.time || (e.held || 0) > g.time) ? 2 : 1), iced = e.ice > 0;
      const was = e.hp; e.hp -= dmg; e.flash = 1;
      if (e.type === 'house') for (const k of [2 / 3, 1 / 3]) if (was > e.full * k && e.hp <= e.full * k && e.hp > 0) e.roll = 0.9;
      if (e.hp > 0) { const far = (g.toy === 'CRADLE' ? 0.84 : 0.6) * (1 + more('KNOCK')); e.v[0] += push[0] / e.mass * far; e.v[2] += push[2] / e.mass * far; say('hurt', { p: e.p.slice(), size: e.h }); return; }
      e.dead = true; e.shove = shove; e.who = who; if (who && ++who.n > g.feat.n) g.feat = { n: who.n, kind: who.kind, finish: who.finish }; const ill = e.sick || e.ill; e.sick = null; e.loaded = !!six; e.pays = (gold ? 2 : 1) * (e.gilt || 1) * (e.open ? 2 : 1); e.age = 0; e.ice = 0; const m = Math.sqrt(e.mass);
      e.v = [push[0] / m, Math.max(2.6, push[1] / m), push[2] / m];
      const l = len(e.v); e.w = [(e.v[2] / e.h) * 0.8 + (random() - 0.5) * 9, (random() - 0.5) * 12, (-e.v[0] / e.h) * 0.8 + (random() - 0.5) * 9].map(n => Math.max(-22, Math.min(22, n)));
      say('kill', { p: e.p.slice(), type: e.type, hard: l });
      if (e.type === 'split') g.later.push({ who, at: g.time + 0.05, run: () => { for (const s of [-1, 1]) { const x = spawn('die', e.p[0] + s * 0.4, e.p[2]); x.hp = x.full = 1; x.v[0] = s * 5; x.v[2] = -2; x.flash = 1; } say('split', { p: e.p.slice() }); } });
      if (e.type === 'bomb') g.later.push({ who, at: g.time + 0.16, run: () => { burst(e.p, 1.9, 2, 9, gold); say('blast', { p: [e.p[0], 0, e.p[2]], r: 1.9 }); } });
      if (ill && own('APPLE')) { ring('APPLE'); g.later.push({ who, at: g.time + 0.12, run: () => { burst(e.p, 1.5, 1 + harder(), 7, gold); say('pus', { p: [e.p[0], 0, e.p[2]], r: 1.5 }); } }); }
      if (e.boss && !g.enemies.some(x => x.boss && !x.dead)) { if (g.time - g.bossAt < 10) g.tally.quick++; if (own('CROWN')) { g.crowns++; ring('CROWN'); } }
      if (e.took) { g.chips += e.took * 2; say('pay', { p: e.p.slice(), n: e.took * 2, off: true, gold: true }); }
      if (e.boss) g.later.push({ who, at: g.time + 0.3, run: () => {      // it was full of chips
        const n = e.type === 'twin' ? 7 : 12; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + random() * 0.4, f = 3 + random() * 4, x = spawn('chip', e.p[0] + Math.cos(a) * 0.6, e.p[2] + Math.sin(a) * 0.6); x.p[1] = Math.max(0.6, e.p[1]) + random(); x.dead = true; x.pays = e.pays; x.v = [Math.cos(a) * f, 6 + random() * 5, Math.sin(a) * f + 2]; x.w = [random() * 20 - 10, random() * 12 - 6, random() * 20 - 10]; }
        say('spill', { p: e.p.slice() });
      } });
      if (e.type === 'twin') for (const x of alive()) if (x.type === 'twin') { x.speed *= 2; x.angry = true; say('rage', { p: x.p.slice() }); }
      g.kills++; g.row = g.time - g.rowAt > 1.1 ? 1 : g.row + 1; g.rowAt = g.time; g.top = Math.max(g.top, g.row); 
      if (own('CAT') && g.kills % 13 === 0) { ring('CAT'); g.later.push({ who, at: g.time + 0.16, run: () => { burst(e.p, 2.2, 2, 9, gold); say('blast', { p: [e.p[0], 0, e.p[2]], r: 2.2 }); } }); }
      if (own('COLD') && iced) { ring('COLD'); g.later.push({ who, at: g.time + 0.12, run: () => { burst(e.p, 1.5, 1 + harder(), 6, gold); say('frost', { p: [e.p[0], 0, e.p[2]], r: 1.5 }); } }); }
      if (own('STREAK') && g.row % 10 === 0) { ring('STREAK'); g.chips += 8; say('pay', { p: e.p.slice(), n: 8, off: true, gold: true }); }
      if (own('LEECH') && g.kills % 40 === 0 && g.hearts < most) { ring('LEECH'); g.hearts++; say('heal', {}); }
    }
    // A pair coming off is called out once for each throw, however many it catches.
    const paired = (id, p) => { if (g.time - (g.pairs[id] ?? -9) > 0.35) { const fresh = !g.pulled[id], was = shaken(); g.pulled[id] = (g.pulled[id] || 0) + 1; if (fresh && own('SHAKER') && shaken() > was) ring('SHAKER');
      if (g.toy === 'RADIO') { g.chips += 2; say('pay', { p: p.slice(), n: 2, off: true, gold: true }); }
      if (own('CHEM')) { ring('CHEM'); g.chips += 4; say('pay', { p: p.slice(), n: 4, off: true, gold: true }); } if (own('SLEIGHT')) { ring('SLEIGHT'); g.wait = g.wait.map(t => Math.min(t, g.time + 0.05)); }
      say('combo', { id, name: COMBOS.find(c => c.id === id).name, p: p.slice() }); } g.pairs[id] = g.time; };
    const ignite = (p, r) => { for (const s of g.slicks) if (!s.fire && Math.hypot(s.p[0] - p[0], s.p[2] - p[2]) < s.r + r) { s.fire = 0.001; s.life = s.t + 2.6; s.tick = 0; paired('WILDFIRE', s.p); say('fire', { p: s.p, r: s.r }); } };
    const catches = (x, s) => { if (!x.dead && !x.sick) x.sick = { ...s, t: 0.45 + random() * 0.3, left: Math.max(2, s.left - 1) }; };
    function shatter(e, dmg, gold) { const p = e.p.slice(); paired('SHATTER', p); g.later.push({ who, at: g.time + 0.05, run: () => { burst(p, 2.1, dmg, 8, gold); say('shards', { p, r: 2.1 }); } }); }
    // An explosion, and whatever it finds lying about: ice, sickness, a well, a wall, somebody else's fuse.
    function boom(kind, p, r, damage, force, gold) {
      const all = near(p, r), sick = all.find(e => e.sick), s = sick && sick.sick, iced = kind === METEOR ? all.filter(e => e.ice > 0) : [];
      if (kind === BLAST || kind === METEOR) for (const w of g.wells) if (!w.set && Math.hypot(w.p[0] - p[0], w.p[2] - p[2]) < w.r * 0.8) { w.set = true; w.life = w.t + 0.06; w.boom = damage; paired('IMPLODE', w.p); }
      if (kind === METEOR) topple(p, r, damage, gold); if (kind === BLAST) setOff(p, r + 2); ignite(p, r * 0.8);
      if (own('BANG')) { ring('BANG'); g.later.push({ who, at: g.time + 0.28, run: () => { burst(p, r * 0.7, Math.max(1, damage - 1), force * 0.7, gold); say('blast', { p, r: r * 0.7 }); } }); }
      if (own('MATCH') && g.slicks.length < 14) { ring('MATCH'); g.slicks.push({ who, p: [p[0], 0, p[2]], r: r * 0.7, t: 0, life: 1.4, fire: 0.001, tick: 0.45, dmg: 1, gold, seed: random() * 6 }); }
      burst(p, r, damage, force, gold); if (s) { paired('OUTBREAK', p); for (const e of all) catches(e, s); } for (const e of iced.slice(0, 3)) shatter(e, damage, gold);
    }
    // The pair a card would set off if it were thrown now, or null. Things about to run out do not count: the card has to get there.
    function primed(kind) {
      if (kind === MIRROR) kind = g.last; const all = alive(), sick = all.filter(e => e.sick).length, iced = all.filter(e => e.ice > 0.5).length;
      const on = { SHATTER: () => iced, CONDUCT: () => iced > 1, SKATE: () => iced, CARRY: () => sick && all.length > sick, OUTBREAK: () => sick, WILDFIRE: () => g.slicks.some(s => !s.fire && s.life - s.t > 0.4), IMPLODE: () => g.wells.some(w => !w.set && w.life - w.t > 0.4), TOPPLE: () => g.walls.some(w => !w.fall && w.life - w.t > 0.4 && all.some(e => Math.abs(e.p[0] - w.p[0]) < w.w + e.h && e.p[2] < w.p[2] + 0.3 && e.p[2] > w.p[2] - 3.4)), SWEEP: () => g.traps.some(s => s.left > 0 && all.some(e => Math.abs(e.p[0] - s.p[0]) < s.r + e.h && e.p[2] > s.p[2])), SETOFF: () => g.fuses.some(f => !f.set && f.t > 0.4), AVALANCHE: () => iced, CASHIN: () => all.some(e => e.gilt) };
      return COMBOS.find(c => c.then.includes(kind) && on[c.id]()) || null;
    }
    function setOff(p, r) { for (const f of g.fuses) if (!f.set && f.t > 0 && Math.hypot(f.p[0] - p[0], f.p[2] - p[2]) < r) { f.set = true; f.t = 0.02; f.r *= 1.5; f.dmg++; paired('SETOFF', f.p); } }
    function topple(p, r, damage, gold) {
      for (const w of g.walls) if (!w.fall && Math.abs(p[0] - w.p[0]) < w.w + r && p[2] < w.p[2] + 1.2 && p[2] > w.p[2] - r - 1.6) {
        w.fall = 0.001; w.life = w.t + 0.75; paired('TOPPLE', w.p); g.later.push({ who, at: g.time + 0.2, run: () => { for (const e of alive()) if (Math.abs(e.p[0] - w.p[0]) < w.w + e.h && e.p[2] < w.p[2] + 0.3 && e.p[2] > w.p[2] - 3.4) hit(e, damage, [(random() - 0.5) * 4, 5, -6], gold); say('timber', { p: [w.p[0], 0, w.p[2] - 1.6], w: w.w }); } });
      }
    }
    // A gilded one broken open by something hard. One for each throw, or it would pay for everything.
    function cashIn(e, gold) { if (!e.gilt || g.time - (g.pairs.CASHIN ?? -9) < 0.6) return; paired('CASHIN', e.p); const p = e.p.slice(); for (let i = 0; i < 3; i++) { const a = i * 2.1 + random(), x = spawn('chip', p[0] + Math.cos(a) * 0.4, p[2] + Math.sin(a) * 0.4); x.dead = true; x.pays = gold ? 2 : 1; x.p[1] = p[1] + 0.4; x.v = [Math.cos(a) * 3, 6 + random() * 3, Math.sin(a) * 3 + 1]; x.w = [random() * 20 - 10, random() * 12 - 6, random() * 20 - 10]; } }
    let who = null;       // the throw behind whatever is happening now, however long ago it left the hand
    const near = (p, r) => alive().filter(e => Math.hypot(e.p[0] - p[0], e.p[2] - p[2]) < r + e.h).sort((a, b) => Math.hypot(a.p[0] - p[0], a.p[2] - p[2]) - Math.hypot(b.p[0] - p[0], b.p[2] - p[2]));
    function burst(p, r, damage, force, gold) {
      for (const e of near(p, r)) { const dx = e.p[0] - p[0], dz = e.p[2] - p[2], d = Math.hypot(dx, dz) || 0.1, k = force * (1 - d / (r + e.h) * 0.6); hit(e, damage, [dx / d * k, force * 0.8, dz / d * k - 1], gold); }
      for (const e of g.enemies) if (e.dead) { const dx = e.p[0] - p[0], dz = e.p[2] - p[2], d = Math.hypot(dx, dz) || 0.1; if (d < r && e.age > 0.05) { e.v[0] += dx / d * force * 0.5; e.v[1] += force * 0.4; e.v[2] += dz / d * force * 0.5; } }
    }
    function effect(c, p, again = false, e = null) {     // what a card does where it lands or hits
      const prism = c.finish === PRISM, big = (prism ? 1.6 : 1) * (c.ghost ? 0.75 : 1) * (own('WIDE') ? 1.25 : 1), gold = c.finish >= GOLD, dmg = (prism ? 2 : 1) + harder();
      p = [p[0], 0, p[2]];
      if (c.kind === BLAST) { boom(BLAST, p, 1.9 * big, dmg + 1, 8, gold); say('blast', { p, r: 1.9 * big }); }
      if (c.kind === FROST) { for (const e of near(p, 2.1 * big)) { hit(e, dmg, [0, 2, -1], gold); if (!e.dead) e.ice = own('ICEBOX') ? 7 : 3.5; } say('frost', { p, r: 2.1 * big }); }
      if (c.kind === SPARK) {
        let from = p; const done = new Set(), path = [p.slice()]; setOff(p, 4); ignite(p, 0.6);
        for (let i = 0; i < (prism ? 9 : 5); i++) { const e = near(from, 3.4 * big).find(x => !done.has(x)); if (!e) break; done.add(e); from = e.p.slice(); path.push(from); if (e.ice > 0 && done.size < 24) { i--; if (done.size > 1) paired('CONDUCT', e.p); } setOff(e.p, 1.2); ignite(e.p, 0.3); hit(e, dmg, [(random() - 0.5) * 5, 5, -2], gold); }
        say('spark', { path });
      }
      if (c.kind === WELL) { g.wells.push({ who, p, r: 3.6 * big, t: 0, life: 1.5, dmg, gold }); say('well', { p, r: 3.6 * big }); }
      if (c.kind === FUSE) { g.fuses.push({ who, e, p, t: 0.7, r: 2.8 * big, dmg: dmg + 3, gold }); say('fuse', { p }); }
      if (c.kind === WALL) { const w = Math.min(g.wide, 1.9 * big); g.walls.push({ who, p: [Math.max(w - g.wide, Math.min(g.wide - w, p[0])), 0, p[2] + 0.5], w, h: 1.85 * (prism ? 1.3 : 1), finish: c.finish, t: 0, life: 5 }); say('wall', { p }); }
      if (c.kind === TRAP) { g.traps.push({ who, p, r: 0.85 * big, left: prism ? 8 : 4, dmg: dmg + 1, gold, finish: c.finish, size: big, t: 0, snap: 0 }); say('trap', { p }); }
      if (c.kind === OIL) { g.slicks.push({ who, p, r: 2.2 * big, t: 0, life: 8, dmg, gold, seed: random() * 6 }); say('oil', { p, r: 2.2 * big }); }
      if (c.kind === SAW) { g.saws.push({ who, p, r: 0.75 * big, t: 0, dmg, gold }); say('saw', { p }); }
      if (c.kind === JACKPOT) {
        const n = 1 + Math.floor(random() * 6), r = (1.1 + n * 0.3) * big, chips = n * (gold ? 2 : 1); g.chips += chips; boom(JACKPOT, p, r, dmg + Math.floor(n / 2), 5 + n, gold);
        if (n === 6) for (const x of alive()) hit(x, dmg + 1, [(random() - 0.5) * 6, 7, -3], gold); say('jackpot', { p, r, n, chips });
      }
      if (c.kind === GUST) { for (const x of g.enemies) { const k = 17 * big / Math.sqrt(x.mass) * Math.max(0.35, 1 - Math.abs(x.p[0] - p[0]) / 7); x.v[2] -= k; x.blown = g.time + 0.7; if (x.dead) x.v[1] += k * 0.4; } say('gust', { p }); }
      if (c.kind === METEOR) { g.rocks.push({ who, p, t: 0, life: 0.72, r: 1.85 * big, dmg: dmg + 1, gold, finish: c.finish, size: 3 * big }); say('rock', { p }); }
      if (c.kind === PLAGUE) { for (const x of near(p, 2.4 * big).filter(x => !x.sick).slice(0, prism ? 6 : 3)) x.sick = { who, t: 0.8, left: prism ? 6 : 4, dmg, gold }; say('sick', { p }); }
      if (c.kind === SKIP) { boom(SKIP, p, 1.35 * big, dmg, 6, gold); say('skip', { p, r: 1.35 * big, n: c.left }); }
      if (c.kind === PICKUP) { const n = prism ? 16 : 8; for (let i = 0; i < n; i++) { const a = i * 2.4 + random(), d = Math.sqrt((i + 0.3) / n) * 2.7 * big; g.rocks.push({ who, light: true, p: [Math.max(0.3 - g.wide, Math.min(g.wide - 0.3, p[0] + Math.cos(a) * d)), 0, p[2] + Math.sin(a) * d], t: -i * 0.045, life: 0.42, r: 0.42 * big, dmg, gold, finish: c.finish, size: 1.15 * big }); } say('pickup', { p }); }
      if (c.kind === MIDAS) { for (const x of near(p, 2.2 * big)) gild(x, prism ? 5 : 3); say('gild', { p, r: 2.2 * big }); }
      if (c.kind === CLOCK) { const n = (prism ? 6 : 3) / 2 ** g.ticks; if (!c.rang) g.ticks++; g.clock = Math.max(g.time, g.clock) + n; c.rang = true; say('clock', { p, t: g.clock - g.time }); }
      if (c.kind === SNOWBALL) { g.balls.push({ who, p: p.slice(), r: (c.finish >= FOIL ? 0.8 : 0.5) * big, t: 0, turn: 0, dmg, gold, n: 0, hits: new Set() }); say('ball', { p }); }
      if (prism && !again && !ONCE.includes(c.kind)) g.later.push({ who, at: g.time + 0.4, run: () => effect(c, p, true) });
    }

    // ---------- throwing
    // from: where it leaves the hand. to: the place on the table it is heading for. curve: sideways pull, from a bent swipe.
    function launch(card, from, to, speed, curve = 0, more = {}) {
      const kind = more.kind ?? card.kind, finish = more.finish ?? card.finish, d = Math.max(1, Math.hypot(to[0] - from[0], to[2] - from[2])), heavy = kind === ANVIL, s = speed * (heavy ? 0.8 : 1), t = d / s;
      const c = { card, kind, finish, who, p: from.slice(), v: [(to[0] - from[0]) / t - curve * t / 2, (0.45 - from[1]) / t + 3 * t, (to[2] - from[2]) / t], curve, t: 0, reach: t, turn: random() * 6, hits: new Set(), left: kind === SLICE ? (finish === PRISM ? 99 : 3) : heavy || kind === RETURN || kind === GHOST ? 99 : kind === RICOCHET ? (finish === PRISM ? 10 : 4) : kind === LOADED ? 2 : kind === ACE ? 3 : kind === SKIP ? (finish === PRISM ? 5 : 3) : 1, bounce: (finish >= FOIL && !FOILED[kind] ? 2 : 0) + (own('RUBBER') ? 1 : 0), ghost: false, back: false, size: 1, down: 0, ...more };
      if (own('SPUR') && SPURRED.includes(kind)) c.left++;
      if (kind === GHOST) { const l = Math.hypot(c.v[0], c.v[2]) || 1; c.v = [c.v[0] / l * 21, 0, c.v[2] / l * 21]; }
      g.cards.push(c); return c;
    }
    function throwCard(slot, from, to, speed, curve = 0) {
      const card = g.hand[slot];
      if (!card || !g.fighting) return null;
      // Emptying the whole hand at once is slow to come back from: every other gap in it makes this one wait longer.
      g.hand[slot] = null; g.took[slot] = PACE.refill * (own('HANDS') ? 0.5 : 1) * (perk('QUICK') ? 0.75 : 1) * (g.toy === 'LAMP' ? 0.9 : 1) * (1 - more('QUICK')) * (1 + twist('SLOW')) * (1 + HASTE * g.hand.filter((c, i) => !c && i !== slot && g.wait[i] > g.time).length); g.wait[slot] = g.time + g.took[slot]; g.throws++;
      let kind = card.kind === MIRROR ? g.last : card.kind; if (kind === JOKER) do kind = kinds[Math.floor(random() * kinds.length)]; while (kind === JOKER || kind === MIRROR); g.last = kind;
      let finish = card.finish; const firstThrow = g.fresh;
      if (own('SHOE') && !finish && g.throws % 3 === 0) { finish = HOLO; ring('SHOE'); }
      if (own('GLASS') && g.fresh && finish < PRISM) { finish = PRISM; ring('GLASS'); } g.fresh = false;
      who = { n: 0, kind, finish, more: (own('SOCKS') ? Math.min(3, copies(kind) - (card.kind === kind ? 1 : 0)) : 0) + (perk('BLAST') && firstThrow ? 1 : 0) }; if (own('SOCKS') && copies(kind) > 1) ring('SOCKS'); const c = launch(card, from, to, speed, curve, { kind, finish });
      if (own('HOARD') && g.deck.length >= 15 && random() < 1 / 3) { ring('HOARD'); launch(card, from, [to[0] + (random() < 0.5 ? -1 : 1) * 0.9, 0, to[2]], speed * 0.9, curve, { kind, finish, ghost: true }); }
      if (finish >= HOLO) for (const s of [-1, 1]) launch(card, from, [to[0] + s * 1.5, 0, to[2]], speed * 0.96, curve, { kind, finish, ghost: true });
      if (finish === PRISM && AIMED.includes(kind)) g.later.push({ who, at: g.time + 0.16, run: () => { if (g.fighting) { launch(card, from, to, speed, curve, { kind, finish, ghost: true }); say('throw', { finish, kind, speed }); } } });      // nothing to go off twice, so it is thrown twice
      if (kind === ECHO) { g.echo = finish === PRISM ? 2 : 1; say('echo', {}); }
      else if (g.echo) { for (let i = 1; i <= g.echo; i++) g.later.push({ who, at: g.time + i * 0.14, run: () => { if (g.fighting) { launch(card, from, to, speed, curve, { kind, finish, ghost: true }); say('throw', { finish, kind, speed }); } } }); g.echo = 0; }
      say('throw', { finish, kind, speed });
      return c;
    }
    function strike(c, e) {
      const iced = e.ice > 0, clean = iced && c.kind === SLICE; if (clean) paired('SKATE', e.p); c.hits.add(e); if (!clean) c.left--;
      if (c.left > 0 || c.kind === SLICE) { if (e.sick && [SLICE, RETURN, RICOCHET, GHOST].includes(c.kind)) c.sick = { ...e.sick, left: 3 }; else if (c.sick && !e.sick) { paired('CARRY', e.p); catches(e, { ...c.sick, who }); } }
      if (c.kind === ANVIL) { if (iced) shatter(e, 3 + harder(), c.finish >= GOLD); topple(e.p, 0.6, 3 + harder(), c.finish >= GOLD); }
      if (c.kind === ANVIL || c.kind === ACE || c.kind === DRILL) cashIn(e, c.finish >= GOLD); if (c.kind === DRILL && iced) shatter(e, 1 + harder(), c.finish >= GOLD);
      const l = len(c.v) || 1, aimed = AIMED.includes(c.kind), f = c.kind === ANVIL || c.kind === ACE || c.kind === CHARMER ? 17 : c.kind === DRILL ? 4 : aimed ? 11 : 7, dmg = NICE.includes(c.kind) ? 0 : (c.kind === CHARMER ? g.charms.length : c.kind === LOADED ? purse() : 0) + ((c.kind === ANVIL || c.kind === ACE) && (e.boss || e.type === 'big') ? 3 : 1) * (c.kind === ANVIL ? 3 : c.kind === ACE ? 6 : 1) + (c.finish === PRISM ? c.kind === ANVIL ? 5 : c.kind === ACE ? 4 : KEEN.includes(c.kind) ? 2 : 1 : 0) + (c.finish >= FOIL && KEEN.includes(c.kind) ? 1 : 0) + harder();
      say('thock', { p: e.p.slice(), finish: c.finish, heavy: c.kind === ANVIL || c.kind === ACE }); if (c.kind === SLICE) say('pierce', { p: e.p.slice(), v: c.v.slice(), n: c.hits.size, more: c.left > 0 });
      if (!NICE.includes(c.kind)) hit(e, dmg, [c.v[0] / l * f + (random() - 0.5) * 2, c.kind === ANVIL ? 7 : 4.6, c.v[2] / l * f], c.finish >= GOLD, c.kind === LOADED, aimed ? [ANVIL, ACE, SLICE, CHARMER].includes(c.kind) || c.finish === PRISM ? 3 : 2 : 0);
      if (c.kind === DRILL) { c.drill = { e, n: c.finish >= FOIL ? 8 : 5, t: 0.13 }; c.left = 0; return; }
      if (c.kind !== SLICE && c.kind !== ANVIL && c.kind !== RETURN) effect(c, e.p, false, e);
      if (c.kind === RICOCHET && c.left > 0) {       // off in a new direction, mostly sideways
        const a = (random() < 0.5 ? -1 : 1) * (0.7 + random() * 0.7); c.flat = true; c.curve = 0; c.v = [Math.sin(a) * 19, 0, -Math.cos(a) * 19 * (c.p[2] < -13 ? -1 : random() < 0.35 ? -1 : 1)];
      }
      if (c.kind === SKIP && c.left > 0) return hopOn(c);
      if (c.left > 0) return;
      const nextOne = c.bounce > 0 && near(c.p, 7).find(x => !c.hits.has(x));
      if (nextOne) {                // foil skips on to somebody else
        c.bounce--; c.left = c.kind === SLICE ? 3 : 1;
        const dx = nextOne.p[0] - c.p[0], dz = nextOne.p[2] - c.p[2], d = Math.hypot(dx, dz) || 1, t = d / 17; c.v = [dx / t, (0.45 - c.p[1]) / t + 3 * t, dz / t]; c.curve = 0; c.t = 0; c.reach = t; say('bounce', { p: c.p.slice() });
      } else { c.down = 0.01; c.v = [c.v[0] * -0.12 + (random() - 0.5) * 3, 3.6, c.v[2] * -0.1 + 0.6]; }
    }
    // A skipping card comes off the table again, on the way it was going.
    function hopOn(c) { const l = Math.hypot(c.v[0], c.v[2]) || 1; c.v = [c.v[0] / l * 9.5, 3.9, c.v[2] / l * 9.5]; c.curve = 0; c.p[1] = Math.max(0.07, c.p[1]); c.skips = true; }
    // A drill stays in whoever it hit, and goes to the next one along if there is any of it left.
    function drillOn(c, dt) {
      const d = c.drill; d.t -= dt; if (d.e && !d.e.dead && d.e.gone < 1) c.p = [d.e.p[0], d.e.p[1] + d.e.h * 0.4, d.e.p[2] + d.e.h * 0.8]; else { const x = near(c.p, 3.2)[0]; if (!x) { c.down = 0.01; c.v = [0, 3, 0.6]; return; } d.e = x; }
      if (d.t > 0) return; d.t = 0.11; d.n--; const e = d.e; if (e.ice > 0 && !d.cold) { d.cold = true; shatter(e, 1 + harder(), c.finish >= GOLD); } cashIn(e, c.finish >= GOLD);
      hit(e, 1 + (c.finish === PRISM ? 1 : 0) + harder(), [(random() - 0.5) * 5, 5, -3], c.finish >= GOLD, false, 1); say('drill', { p: e.p.slice(), n: d.n }); if (d.n <= 0) { c.down = 0.01; c.v = [(random() - 0.5) * 3, 3.6, 0.6]; }
    }
    function flyCards(dt) {
      for (const c of g.cards) {
        who = c.who; c.t += dt; c.turn += dt * (c.down ? 7 : 24);
        if (c.down) {               // spent: it flutters down and lies there a while
          c.down += dt; const lying = c.p[1] <= 0.03 && Math.abs(c.p[0]) < g.wide;
          if (lying) { c.p[1] = 0.03; c.v = [0, 0, 0]; c.lying = true; } else { c.v[1] -= 13 * dt; for (let i = 0; i < 3; i++) c.p[i] += c.v[i] * dt; }
          continue;
        }
        if (c.drill) { drillOn(c, dt); continue; }
        if (c.kind === DOVES && !c.dove && c.t > Math.min(0.2, c.reach * 0.45)) {
          const n = c.finish >= FOIL ? 6 : 4; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.42; g.cards.push({ ...c, p: c.p.slice(), v: [c.v[0] * Math.cos(a) - c.v[2] * Math.sin(a), 1.5, c.v[0] * Math.sin(a) + c.v[2] * Math.cos(a)], hits: new Set(), dove: true, extra: true, t: 0, flap: random() * 6 }); }
          c.done = true; say('doves', { p: c.p.slice() }); continue;
        }
        if (c.dove) {      // each goes for the closest one that no other dove has its eye on
          if (!c.mark || c.hits.has(c.mark) || c.mark.dead || c.mark.gone) { const taken = new Set(g.cards.filter(x => x !== c && x.dove && !x.down && x.mark).map(x => x.mark)), all = near(c.p, 30).filter(e => !c.hits.has(e)); c.mark = all.find(e => !taken.has(e)) || all[0] || null; }
          if (c.mark) { const d = [c.mark.p[0] - c.p[0], c.mark.p[1] + 0.2 - c.p[1], c.mark.p[2] - c.p[2]], l = len(d) || 1, k = Math.min(1, dt * (5 + c.t * 14)); c.v = c.v.map((n, i) => n + (d[i] / l * 17 - n) * k); c.curve = 0; } else c.v[1] = 1.5;
        }
        if (c.kind === SPLIT && !c.split && c.t > Math.min(0.16, c.reach * 0.4)) {
          c.split = true; const n = c.finish === PRISM ? 2 : 1;
          for (let i = -n; i <= n; i++) if (i) { const a = i * 0.15; g.cards.push({ ...c, p: c.p.slice(), v: [c.v[0] * Math.cos(a) - c.v[2] * Math.sin(a), c.v[1], c.v[0] * Math.sin(a) + c.v[2] * Math.cos(a)], hits: new Set(), ghost: c.ghost, extra: true }); }
          say('split', { p: c.p.slice() });
        }
        if (c.kind === ACE && c.t > 0.12) {      // it picks somebody and does not let go
          if (!c.mark || c.hits.has(c.mark) || c.mark.dead || c.mark.gone) c.mark = alive().filter(e => !c.hits.has(e)).sort((a, b) => b.hp - a.hp || b.p[2] - a.p[2])[0] || null;
          if (c.mark) { const d = [c.mark.p[0] - c.p[0], c.mark.p[1] - c.p[1], c.mark.p[2] - c.p[2]], l = len(d) || 1; c.v = d.map(n => n / l * 24); c.curve = 0; }
        }
        if (c.kind === RETURN && !c.back && c.t > c.reach + 0.12) { c.back = true; c.hits.clear(); say('turn', { p: c.p.slice() }); }
        if (c.back) {
          const dx = 0 - c.p[0], dy = 1.4 - c.p[1], dz = 5 - c.p[2], d = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, dt * 7); c.v = [c.v[0] + (dx / d * 22 - c.v[0]) * k, c.v[1] + (dy / d * 5 - c.v[1]) * k, c.v[2] + (dz / d * 22 - c.v[2]) * k];
          if (c.p[2] > 3.4) { c.done = true; say('caught', {}); }
        } else { c.v[0] += c.curve * dt; if (c.kind === GHOST) c.p[1] += (0.5 - c.p[1]) * Math.min(1, dt * 9); else if (c.flat) { c.p[1] += (0.45 - c.p[1]) * Math.min(1, dt * 9); if (Math.abs(c.p[0]) > g.wide - 0.2 && c.p[0] * c.v[0] > 0) { c.v[0] *= -1; say('bounce', { p: c.p.slice() }); } if (c.p[2] > 2.6 && c.v[2] > 0 || c.p[2] < -19 && c.v[2] < 0) c.v[2] *= -1; if (c.t > 1.9) { c.down = 0.01; c.v = [0, 3, 0]; continue; } } else if (c.dove) c.p[1] = Math.max(0.3, c.p[1]); else if (c.kind !== RETURN || c.t < c.reach) c.v[1] -= (c.skips ? 22 : 6) * dt; else c.v[1] = 0; }
        const from = c.p.slice(); for (let i = 0; i < 3; i++) c.p[i] += c.v[i] * dt;
        if (c.kind === ANVIL && !c.down) for (const w of g.walls) if (!w.fall && from[2] >= w.p[2] && c.p[2] < w.p[2] && c.p[1] < w.h + 0.9) topple([c.p[0], 0, w.p[2]], 0.2, 3 + harder(), c.finish >= GOLD);
        const dx = c.p[0] - from[0], dz = c.p[2] - from[2], dd = dx * dx + dz * dz || 1e-9, reach = c.finish === PRISM ? AIMED.includes(c.kind) ? 1 : 0.72 : 0.5;
        const met = alive().filter(e => !c.hits.has(e) && (!c.mark || c.mark === e) && c.p[1] < e.h * 2 + 0.6).map(e => { const k = Math.max(0, Math.min(1, ((e.p[0] - from[0]) * dx + (e.p[2] - from[2]) * dz) / dd)); return [k, Math.hypot(from[0] + dx * k - e.p[0], from[2] + dz * k - e.p[2]) - e.h, e]; }).filter(m => m[1] < reach).sort((a, b) => a[0] - b[0]);
        for (const [, , e] of met) { if (c.down || e.dead) break; strike(c, e); if (c.t === 0) break; }
        if (!c.down && !c.done && c.p[1] < 0.06 && !c.back) {
          if (Math.abs(c.p[0]) < g.wide && c.p[2] > FAR) { c.p[1] = 0.06; effect(c, c.p); say('land', { p: c.p.slice() }); if (c.kind === SKIP && --c.left > 0) { hopOn(c); continue; } c.down = 0.01; c.v = [c.v[0] * 0.3, 1.6, c.v[2] * 0.3]; } else if (c.p[1] < -5) c.done = true;
        }
        if (c.p[2] < FAR - 14 || c.t > 5) c.done = true;
      }
      g.cards = g.cards.filter(c => !c.done && c.down < 2.6 && c.p[1] > -6);
    }

    // ---------- the horde
    function march(e, dt) {
      e.flash = Math.max(0, e.flash - dt * 5);
      const pace = (own('WEIGHT') ? 0.82 : 1) * (g.toy === 'BELL' ? 0.95 : 1) * (1 - more('SLOW')) * (e.oil > g.time ? 0.35 : 1) * (g.clock > g.time ? 0.1 : 1) * (own('STOP') && g.next < 6 ? 0.5 : 1), tick = g.clock > g.time ? dt * 0.1 : dt;
      if (e.ice > 0) { e.ice -= dt; const k = 0.9 ** (dt * 90); e.v[0] *= k; e.v[2] *= k; }
      else { e.beat += dt * e.speed * (e.type === 'chip' ? 3.2 : 5.2); e.p[2] += e.speed * dt * pace; }
      if (e.type === 'hop' && !(e.ice > 0)) { if (e.air > 0) { e.air = Math.max(0, e.air - dt * pace); e.p[2] += 4.4 * dt * pace; } else if ((e.leap -= dt * pace) <= 0) { e.leap = 1.7; e.air = 0.5; say('hop', { p: e.p.slice() }); } }
      if (e.type === 'gold' && !(e.ice > 0)) { e.p[2] -= e.speed * dt * pace; e.p[0] += e.dir * e.speed * tick; if (e.p[0] * e.dir > g.wide + 0.5) { e.gone = 1; return; } }
      if (e.type === 'boss' && !(e.ice > 0) && (e.trick -= tick) <= 0) { e.trick = 5; for (const s of [-1, 1]) spawn('die', Math.max(0.5 - g.wide, Math.min(g.wide - 0.5, e.p[0] + s * 1.9)), e.p[2] + 0.3).flash = 1; say('stomp', { p: e.p.slice() }); }
      if (e.type === 'bouncer' && !(e.ice > 0) && (e.trick -= tick) <= 0) { e.trick = 6; if (e.armour < 3) { e.armour = 3; e.flash = 0.6; say('guard', { p: e.p.slice() }); } }
      if (e.type === 'magician' && !(e.ice > 0) && (e.trick -= tick) <= 0) { e.trick = 3.6; const from = e.p.slice(); e.p[0] = -Math.sign(e.p[0] || 1) * (0.3 + random() * 0.6) * (g.wide - e.h); e.v = [0, 0, 0]; e.flash = 1; for (const s of [-1, 1]) { const x = spawn('die', from[0] + s * 0.5, from[2]); x.flash = 1; } say('vanish', { from, p: e.p.slice() }); }
      if (e.type === 'shark' && !(e.ice > 0) && (e.trick -= tick) <= 0) { e.trick = 1; if (g.chips > 0) { const n = Math.min(10, Math.ceil(g.chips / 50)); g.chips -= n; e.took = (e.took || 0) + n; say('skim', { p: e.p.slice(), n }); } }
      if (e.roll > 0 && (e.roll -= tick) <= 0) { const n = 1 + Math.floor(random() * 6); for (let i = 0; i < n; i++) g.later.push({ who, at: g.time + i * 0.07, run: () => { if (e.dead || e.gone) return; const x = spawn('die', (i - (n - 1) / 2) * Math.min(1, g.wide * 1.7 / n), e.p[2] + 1.6); x.v[2] = 6; x.flash = 1; } }); say('rolled', { p: e.p.slice(), n }); }
      const drag = Math.exp(-dt * 5); e.p[0] += e.v[0] * dt; e.p[2] += e.v[2] * dt; e.v[0] *= drag; e.v[2] *= drag;
      const edge = g.wide - e.h; if (e.type !== 'gold' && Math.abs(e.p[0]) > edge) e.p[0] += (Math.sign(e.p[0]) * edge - e.p[0]) * Math.min(1, dt * 6);
      e.p[2] = Math.max(BACK_EDGE, e.p[2]);
      for (const w of g.walls) if (!w.fall && !(e.air > 0) && Math.abs(e.p[0] - w.p[0]) < w.w + e.h * 0.5 && e.p[2] < w.p[2] + 0.2 && e.p[2] > w.p[2] - e.h - 0.15) { e.p[2] = w.p[2] - e.h - 0.15; e.v[2] = Math.min(0, e.v[2]); e.held = g.time + 0.3; w.bump = 1; }
      if (e.sick && (e.sick.t -= dt) <= 0) {
        const s = e.sick; e.sick = null; e.ill = true; who = s.who; hit(e, s.dmg, [(random() - 0.5) * 3, 5.5, -1], s.gold); say('plague', { p: e.p.slice() });
        if (s.left > 1) for (const x of near(e.p, 2.2).filter(x => !x.sick && x !== e).slice(0, 2)) x.sick = { ...s, t: 0.55 + random() * 0.3, left: s.left - 1 };
        if (e.dead) return; e.ill = false;
      }
      if (e.type === 'chip') { const a = e.beat, r = Math.SQRT1_2; e.p[1] = e.h; e.q = mul([Math.sin(a / 2), 0, 0, Math.cos(a / 2)], [0, r, 0, r]); }
      else { const a = Math.sin(e.beat) * 0.13, hop = e.ice > 0 ? 0 : Math.abs(Math.cos(e.beat)); e.q = e.roll > 0 ? [Math.sin(e.roll * 7), 0, 0, Math.cos(e.roll * 7)] : [0, 0, Math.sin(a / 2), Math.cos(a / 2)]; e.p[1] = e.h * 1.16 + hop * 0.16 + (e.roll > 0 ? Math.sin(e.roll / 0.9 * Math.PI) * 0.7 : 0) + (e.air > 0 ? Math.sin(e.air / 0.5 * Math.PI) * 1.2 : 0); }
      if (e.p[2] > NEAR && own('INSURE') && !g.saved) { g.saved = true; ring('INSURE'); who = null; hit(e, 999, [0, 9, -16], false); return; }
      if (e.p[2] > NEAR) { e.gone = 1; g.hearts -= e.boss ? 3 : e.type === 'big' ? 2 : 1; g.lost++; say('bite', { p: e.p.slice() }); if (own('CACTUS') && g.hearts > 0) { ring('CACTUS'); who = null; for (const x of alive()) if (x !== e) hit(x, 2, [(random() - 0.5) * 4, 6, -5], false); } if (g.bet) settle(false); for (const x of alive()) if (x !== e && x.p[2] > NEAR - 7) x.v[2] -= 15 / Math.sqrt(Math.min(4, x.mass)); if (g.hearts <= 0 && perk('WIND') && !g.wind) { g.wind = true; g.hearts = 1; for (const x of alive()) if (x !== e) x.v[2] -= 34 / Math.sqrt(x.mass); say('wind', {}); } if (g.hearts <= 0) { g.hearts = 0; g.over = true; g.fighting = false; say('over', {}); } }
    }
    function mul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; }
    // A dead one is a real rigid body. A cube's inertia is the same about every axis, which keeps this short.
    function tumble(e, dt) {
      e.age += dt; e.v[1] -= G * dt;
      for (let i = 0; i < 3; i++) e.p[i] += e.v[i] * dt;
      if (e.loaded && e.age > 0.18 && !e.paid) {     // a loaded die: it turns its heavy side down in the air
        const d = turn(e.q, FACES[5]), a = cross(d, [0, 1, 0]), k = Math.min(1, dt * 9); if (d[1] < -0.98) a[0] = 0.3;
        for (let i = 0; i < 3; i++) e.w[i] += (a[i] * 11 * (d[1] < 0 ? 1 / Math.max(0.3, len(a)) : 1) - e.w[i]) * k;
      }
      e.q = spin(e.q, e.w, dt);
      // The back edge is finite too; dead dice and chips can tumble past it.
      const over = Math.abs(e.p[0]) < g.wide + 0.1 && e.p[2] >= BACK_EDGE && e.p[2] < 6, inertia = e.h * e.h * (e.type === 'chip' ? 0.35 : 0.667); let deep = 0;
      if (over && e.p[1] > -0.4) for (const k of e.type === 'chip' ? RIM : CUBE) {
        const r = turn(e.q, k.map(n => n * e.h)), y = e.p[1] + r[1];
        if (y >= 0) continue;
        deep = Math.max(deep, -y);
        const at = cross(e.w, r).map((n, i) => n + e.v[i]);
        if (at[1] >= 0) continue;
        const arm = r[0] * r[0] + r[2] * r[2], j = -(1 + (at[1] < -1.2 ? 0.38 : 0)) * at[1] / (1 + arm / inertia);
        if (j > 2.2 && g.time - (e.clack || 0) > 0.07) { e.clack = g.time; say('clack', { p: e.p.slice(), hard: j }); }
        const slide = Math.hypot(at[0], at[2]) || 1, f = Math.min(j * 0.42, slide / (1 + (e.h * e.h * 3) / inertia)), jv = [-at[0] / slide * f, j, -at[2] / slide * f], dw = cross(r, jv);
        for (let i = 0; i < 3; i++) { e.v[i] += jv[i]; e.w[i] += dw[i] / inertia; }
      }
      e.p[1] += deep * 0.7;
      if (deep) { const k = Math.exp(-dt * 1.6); e.w = e.w.map(n => n * k); e.v[0] *= k; e.v[2] *= k; }
      e.rest = deep && len(e.v) < 0.5 && len(e.w) < 1.1 && (e.type === 'chip' || FACES.some(f => turn(e.q, f)[1] > 0.93)) ? e.rest + dt : 0;      // still tipping over is not lying still
      const late = hurry();
      // Falling bodies get the off-table payout rather than a face-up roll in midair.
      if (!e.paid && (e.p[1] < -3 || !over && (e.age > 3.5 || late && e.age > 0.25))) pay(e, (e.loaded ? 6 : MONEY.off) * (PAYS[e.type] || 1), true);
      else if (!e.paid && over && (e.rest > 0.12 || e.age > 3.5 || late && e.age > 0.25)) pay(e, e.type === 'chip' ? (e.loaded ? 6 : MONEY.chip) : worth(faceUp(e.q)) * (PAYS[e.type] || 1));
      if (e.paid) { e.gone += dt * (late ? 4 : 1.8); if (e.p[1] < -9) e.gone = 1; }
    }
    // Nobody is left and nobody is coming, so the ones still rolling do not hold up the wave for long.
    const hurry = () => g.fighting && g.emptyAt >= 0 && g.time - g.emptyAt > PACE.settle + (bossOf(g.wave, g.tour) ? PACE.boss : 0);
    function worth(n) { if (n === 1 && own('SNAKE')) { ring('SNAKE'); return 10; } if (n === 6 && own('ROLLER')) { ring('ROLLER'); return 12; } return n; }
    function pay(e, n, off = false) { e.paid = true; n = Math.round(n * e.pays * (g.alone ? 1.5 : 1)); g.chips += n; say('pay', { p: [e.p[0], Math.max(0, e.p[1]), e.p[2]], n, off, gold: e.pays > 1 || !!e.loaded, loaded: !!e.loaded }); }

    function crowd() {              // nobody stands inside anybody, and a flying one knocks down whoever it lands on
      const all = g.enemies;
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j], dx = b.p[0] - a.p[0], dz = b.p[2] - a.p[2], r = (a.h + b.h) * 1.08;
        if (Math.abs(dx) > r || Math.abs(dz) > r) continue;
        const dy = b.p[1] - a.p[1], d = Math.hypot(dx, dy, dz) || 0.01; if (d > r) continue;
        const push = (r - d) * 0.5, nx = dx / d, ny = dy / d, nz = dz / d, sum = a.mass + b.mass, ka = b.mass / sum, kb = a.mass / sum;
        a.p[0] -= nx * push * ka; a.p[2] -= nz * push * ka; b.p[0] += nx * push * kb; b.p[2] += nz * push * kb;
        if (!a.dead && !b.dead) continue;
        const rel = (a.v[0] - b.v[0]) * nx + (a.dead ? a.v[1] - (b.dead ? b.v[1] : 0) : -b.v[1]) * ny + (a.v[2] - b.v[2]) * nz;
        if (rel <= 0) continue;
        if (a.dead && b.dead) { const k = rel * 1.3; for (const [o, s, m] of [[a, -1, ka], [b, 1, kb]]) { o.v[0] += s * nx * k * m; o.v[1] += s * ny * k * m; o.v[2] += s * nz * k * m; } continue; }
        const live = a.dead ? b : a, body = a.dead ? a : b, s = a.dead ? 1 : -1;
        if (rel > (own('DOMINO') || body.shove ? 2.2 : 3.4) && body.struck !== live) { body.struck = live; who = body.who; const v = body.v.slice(); hit(live, (body.boss ? 5 : 1) + (body.shove ? 1 : 0) + (own('DOMINO') ? 1 : 0), [v[0] * 0.8 + s * nx * 2, 4.4, v[2] * 0.8 + s * nz * 2].map(n => n * Math.min(2, body.mass)), body.pays > 1, body.loaded, Math.max(0, (body.shove || 0) - 1)); say('knock', { p: live.p.slice() }); }
        const k = rel * 1.25; body.v[0] -= s * nx * k * 0.7; body.v[2] -= s * nz * k * 0.7;
      }
    }

    function step(dt) {
      g.time += dt;
      for (const l of g.later.filter(l => l.at <= g.time)) { g.later.splice(g.later.indexOf(l), 1); who = l.who; l.run(); }
      if (g.fighting) { g.next += g.clock > g.time ? dt * 0.1 : dt; while (g.queue.length && g.queue[0].at <= g.next) { const s = g.queue.shift(); spawn(s.type, s.x); } }
      // An empty slot keeps asking: with a small deck every card can be in the air at once.
      if (g.fighting) for (let i = 0; i < g.hand.length; i++) if (!g.hand[i] && g.time >= g.wait[i] && (g.hand[i] = deal())) say('deal', { slot: i });
      flyCards(dt);
      for (const w of g.wells) {
        who = w.who; w.t += dt;
        for (const e of g.enemies) { const dx = w.p[0] - e.p[0], dz = w.p[2] - e.p[2], d = Math.hypot(dx, dz); if (d < w.r + e.h && d > 0.15) { const k = 34 * dt / Math.sqrt(e.mass); e.v[0] += (dx / d * k) - dz / d * k * 0.35; e.v[2] += (dz / d * k) + dx / d * k * 0.35; } }
        if (w.t >= w.life) { const r = w.set ? w.r * 0.95 : 1.5; burst(w.p, r, w.dmg + 1 + (w.set ? w.boom : 0), w.set ? 11 : 6, w.gold); say('blast', { p: w.p, r, well: true }); }
      }
      g.wells = g.wells.filter(w => w.t < w.life);
      for (const s of g.slicks) {
        who = s.who; s.t += dt; if (s.fire) { s.fire += dt; if ((s.tick -= dt) <= 0) { s.tick = 0.5; for (const e of near(s.p, s.r * 0.9)) hit(e, s.dmg, [(random() - 0.5) * 4, 6, -2], s.gold); for (const o of g.slicks) if (!o.fire && s.fire > 0.25 && Math.hypot(s.p[0] - o.p[0], s.p[2] - o.p[2]) < s.r + o.r) ignite(o.p, 0); } }
        for (const e of alive()) if (Math.hypot(e.p[0] - s.p[0], e.p[2] - s.p[2]) < s.r + e.h * 0.4) e.oil = g.time + 0.05;
      }
      g.slicks = g.slicks.filter(s => s.t < s.life);
      for (const s of g.saws) { who = s.who; s.t += dt; s.p = [s.p[0], 0, s.p[2] - 6 * dt]; for (const e of near(s.p, s.r)) if (!(e.sawn > g.time)) { e.sawn = g.time + 0.25; say('grind', { p: e.p.slice() }); hit(e, s.dmg, [(random() - 0.5) * 6, 6, -5], s.gold); } }
      g.saws = g.saws.filter(s => s.p[2] > FAR);
      for (const b of g.balls) {      // it bowls them aside, so it counts as a direct hit
        who = b.who; b.t += dt; b.p = [b.p[0], 0, b.p[2] - 7 * dt]; b.turn += 7 * dt / b.r;
        for (const e of near(b.p, b.r)) if (!b.hits.has(e)) { b.hits.add(e); b.n++; const cold = e.ice > 0; if (cold) paired('AVALANCHE', e.p); b.r = Math.min(2.1, b.r + (cold ? 0.3 : 0.1)); say('bowl', { p: e.p.slice(), n: b.n }); hit(e, b.dmg + Math.floor(b.n / 5), [Math.sign(e.p[0] - b.p[0] || 1) * 5, 6, -6], b.gold, false, 2); }
      }
      g.balls = g.balls.filter(b => b.p[2] > FAR);
      for (const f of g.fuses) { who = f.who; f.t -= dt; if (f.e && f.e.gone < 1 && f.e.p[1] > -1) f.p = [f.e.p[0], Math.max(0, f.e.p[1]), f.e.p[2]]; if (f.t <= 0) { boom(FUSE, f.p, f.r, f.dmg, 9, f.gold); say('blast', { p: f.p, r: f.r }); } }
      g.fuses = g.fuses.filter(f => f.t > 0);
      for (const r of g.rocks) { who = r.who; r.t += dt; if (r.light && r.t >= r.life && !r.done) { r.done = true; burst(r.p, r.r, r.dmg, 5, r.gold); say('patter', { p: r.p }); } if (r.t >= r.life && !r.done) { r.done = true; for (const e of near(r.p, r.r)) cashIn(e, r.gold); boom(METEOR, r.p, r.r, r.dmg, 11, r.gold); say('blast', { p: r.p, r: r.r, rock: true }); } }
      g.rocks = g.rocks.filter(r => r.t < r.life + 0.5);
      for (const s of g.traps) { who = s.who; s.t += dt; s.snap = Math.max(0, s.snap - dt * 4); for (const e of near(s.p, s.r)) if (s.left > 0 && s.t > 0.25 && !((e.bitten || 0) > g.time)) { e.bitten = g.time + 0.6; if (e.blown > g.time) paired('SWEEP', s.p); else s.left--; s.snap = 1; say('snap', { p: e.p.slice() }); hit(e, s.dmg, [(random() - 0.5) * 4, 7, -5], s.gold); } }
      g.traps = g.traps.filter(s => s.left > 0 || s.snap > 0);
      for (const w of g.walls) { w.t += dt; if (w.fall) w.fall += dt; w.bump = Math.max(0, (w.bump || 0) - dt * 4); }
      g.walls = g.walls.filter(w => w.t < w.life);
      if (g.queue.length || g.enemies.some(e => !e.dead)) g.emptyAt = -1; else if (!(g.emptyAt >= 0)) g.emptyAt = g.time;
      for (const e of g.enemies) if (e.dead) { tumble(e, dt / 2); tumble(e, dt / 2); } else if (g.fighting) march(e, dt);
      crowd();
      g.enemies = g.enemies.filter(e => e.gone < 1);
      if (g.charms.length) g.tally.charmed = 1;
      if (g.fighting && !g.queue.length && !g.enemies.length) { g.fighting = false; g.clock = 0; g.tally.clean = g.lost ? 0 : g.tally.clean + 1; if (g.hearts === 1 && g.wave > 5) g.tally.thread++; if (g.deck.length <= 8) g.tally.thin = g.wave; if (!g.lost && own('TIP')) { g.chips += 10 * g.wave; ring('TIP'); } g.cards = g.cards.filter(c => c.down); if (own('PIGGY') && g.chips >= 5) { const n = Math.min(Math.round(25 * heat()), Math.floor(g.chips / 5)); g.chips += n; ring('PIGGY'); } if (g.wave % 5 === 0 && g.hearts < most) { g.hearts = Math.min(most, g.hearts + 1 + (perk('AID') ? 1 : 0)); say('heal', {}); } if (g.bet) settle(true); g.rolls = 0; if (storeIn() === 0) { g.packed = false; g.ups = 0; } offer(); say('clear', { n: g.wave, won: g.wave === WIN }); }
    }
    // The crowds get bigger every wave and so does what they pay, so after the first store prices climb to keep up. Small things climb slower.
    const heat = () => 1 + Math.max(0, g.wave - STORE) * MONEY.heat, warm = () => Math.sqrt(heat());
    const price = (id = 'ANY') => Math.round((MONEY.pack + Math.max(0, g.wave - 1) * MONEY.packBy) * heat() * (PACKS.find(p => p.id === id) || PACKS[0]).pays * (perk('HAGGLE') ? 0.9 : 1) * (1 - more('PRICE')) * (table > 4 ? 1.25 : 1));
    // ---------- the store: two charms, two kinds of pack, a single card, and a heart
    // Every wave ends with three things to pick one from. The store itself only opens every third wave, after the pick.
    const storeIn = () => (STORE - g.wave % STORE) % STORE, picking = () => g.shelf.some(s => s.free);
    function offer() {
      fate(7000 + g.wave * 100); const some = kinds.slice(), have = new Set(g.deck.map(c => c.kind)), pair = some.filter(k => !have.has(k) && partners(k).some(p => have.has(p))), one = (f, lead = false) => { const from = lead && pair.length ? pair : some, k = from[Math.floor(luck() * from.length)]; some.splice(some.indexOf(k), 1); return { what: 'card', free: true, card: make(k, f) }; }, left = relics.filter(c => !own(c.id)), roll = luck();
      g.offer = BETS[Math.floor(luck() * BETS.length)].id; g.shelf = [one(finishRoll(), true), one(finishRoll(FOIL))];
      if (left.length && g.charms.length < g.slots && (g.wave === 1 || roll < 0.45)) g.shelf.push({ what: 'charm', free: true, id: someCharms(1, true)[0] });
      else g.shelf.push(g.hearts < most && roll < 0.75 ? { what: 'heart', free: true } : { what: 'chips', free: true, n: Math.round((12 + g.wave * 4) * heat()) });
    }
    // The pick is made, or passed up: on to the store if it is open.
    function settled() { if (storeIn() === 0 && g.wave) stock(); else g.shelf = []; }
    const pass = () => picking() && (settled(), true);
    // Whether a charm would do something for the run as it stands. Most of the time the store leads with one that does, and so does a free pick.
    const pairsHeld = () => { const have = new Set(g.deck.map(c => c.kind)); return COMBOS.filter(c => c.first.some(k => have.has(k)) && c.then.some(k => have.has(k))).length; };
    const goes = id => GOES[id] ? g.deck.filter(c => GOES[id].includes(c.kind)).length >= (GOES[id].length > 3 ? 3 : 1) : id === 'SOCKS' ? g.deck.some(c => copies(c.kind) > 2) : id === 'ALBUM' ? variety() > 7 : id === 'FEATHER' ? g.deck.length < 9 : id === 'HOARD' ? g.deck.length > 11 : ['SHAKER', 'CHEM', 'SLEIGHT'].includes(id) && pairsHeld() > 2;
    const someCharms = (n, lead) => { const left = relics.filter(c => !own(c.id)), out = [], good = lead && luck() < LEAD ? left.filter(c => goes(c.id)) : []; while (out.length < n && left.length) { const from = !out.length && good.length ? good : left, c = from[Math.floor(luck() * from.length)]; left.splice(left.indexOf(c), 1); out.push(c.id); } return out; };
    function stock() {
      fate(5000 + g.wave * 100 + g.rolls); const packs = PACKS.filter(sells), pack = () => ({ what: 'pack', id: packs.splice(Math.floor(luck() * packs.length), 1)[0].id });
      const bet = BETS[Math.floor(luck() * BETS.length)].id; if (!g.bet) g.offer = bet;      // new stock does not change a bet already made
      // The first single card goes with something you have: the same kind, or the other half of a combo.
      const have = new Set(g.deck.map(c => c.kind)), fits = kinds.filter(k => have.has(k) || partners(k).some(p => have.has(p)));
      const single = (_, i) => { const from = i || !fits.length ? kinds : fits; return { what: 'card', card: make(from[Math.floor(luck() * from.length)], finishRoll(FOIL, ripe())) }; };
      const charms = someCharms(g.charms.length < g.slots ? 2 : 1, true).map(id => ({ what: 'charm', id }));      // no room for more of them, so there is a second card instead
      g.shelf = [...charms, pack(), pack(), ...Array.from({ length: 3 - charms.length }, single), { what: 'heart' }];
    }
    // ---------- side bets
    const terms = () => { const b = BETS.find(x => x.id === g.offer), w = g.wave + 1, limit = 20 * Math.round(Math.ceil(Math.max(1, g.wave) / 2) * warm()); return { id: b.id, name: b.name, limit, levels: b.by.map((k, i) => { const stake = limit * BET_PART[i]; return { stake, win: Math.floor(stake * BET_PAYS[i]), text: b.does(k, w, heads(w)) }; }) }; };
    function wager(level) { const l = !g.fighting && !g.over && !g.bet && g.offer && terms().levels[level]; if (!l || l.stake > g.chips) return false; g.chips -= l.stake; g.bet = { id: g.offer, level, ...l }; return true; }
    function unbet() { if (!g.bet || g.fighting) return false; g.chips += g.bet.stake; g.bet = null; return true; }
    // Once it is lost the wave goes back to normal for whatever is still to come.
    function settle(won) { const b = g.bet; if (won) { g.chips += b.win; g.tally.bets++; if (b.level === 2) g.tally.high++; } else g.queue = g.queue.filter(q => !q.extra); g.bet = null; say('bet', { won, n: b.win }); }
    const dear = () => (1 + Math.max(0, g.wave - 1) * 0.12) * heat();
    const cost = item => item.free ? 0 : item.what === 'pack' ? price(item.id) : Math.round(full(item) * (perk('HAGGLE') ? 0.9 : 1) * (1 - more('PRICE')) * (table > 4 ? 1.25 : 1));
    function full(item) {
      if (item.what === 'charm') return Math.round(CHARMS.find(c => c.id === item.id).cost * dear());
      return item.what === 'heart' ? Math.round((10 + g.wave * 6) * warm()) : Math.round(MONEY.card[item.card.finish] * dear());
    }
    const canBuy = item => !!item && !item.sold && !g.fighting && !g.over && g.chips >= cost(item) && !(item.what === 'heart' && g.hearts >= most) && !(item.what === 'charm' && g.charms.length >= g.slots);
    // Buys what is on the shelf, and gives back the cards that came with it.
    function take(item) {
      if (!g.shelf.includes(item) || !canBuy(item)) return null;
      if (item.what === 'pack') { const cards = buy(item.id); if (cards) item.sold = true; return cards; }
      if (!item.free) g.tally.bought++; g.chips -= cost(item); item.sold = true; if (item.free) settled();
      if (item.what === 'card') { g.deck.push(item.card); if (!item.free) g.outs += MONEY.out; return [item.card]; }
      if (item.what === 'chips') g.chips += item.n; else if (item.what === 'heart') g.hearts++; else g.charms.push(item.id);
      return [];
    }
    const worthOf = id => Math.round(CHARMS.find(c => c.id === id).cost * 0.5 * warm());
    function sell(id) { const i = g.charms.indexOf(id); if (i < 0 || g.fighting) return false; g.tally.charmed = 1; g.chips += worthOf(id); g.charms.splice(i, 1); return true; }
    // Work on the deck itself: throw a card out, or make it one step shinier.
    const cutCost = () => 0, cutPay = card => MONEY.resale[card.finish], polishCost = card => Math.round(MONEY.upgrade[card.finish] * dear() * (1 + MONEY.rush * g.ups));
    const canCut = () => !g.fighting && g.deck.length > MIN_DECK, canPolish = card => !g.fighting && card.finish < PRISM && g.chips >= polishCost(card);
    function cut(card) { const i = g.deck.indexOf(card); if (i < 0 || !canCut()) return false; g.tally.bought++; g.deck.splice(i, 1); g.chips += cutPay(card); g.cuts++; return true; }
    function polish(card) { if (!g.deck.includes(card) || !canPolish(card)) return false; g.tally.bought++; g.chips -= polishCost(card); card.finish++; g.ups++; return true; }
    const rerollCost = () => perk('REGULAR') ? (g.rolls ? Math.round((1 + g.rolls * 4) * heat()) : 0) : Math.round((5 + g.rolls * 4) * heat());
    function reroll() { if (g.fighting || picking() || g.chips < rerollCost()) return false; if (rerollCost()) g.tally.bought++; g.chips -= rerollCost(); g.rolls++; stock(); return true; }
    const buy = (id = 'ANY') => { if (g.chips < price(id)) return null; g.tally.bought++; g.chips -= price(id); g.outs += MONEY.out; return openPack(id); };
    // Three the same can be made into one of the next finish up.
    const alike = card => g.deck.filter(c => c.kind === card.kind && c.finish === card.finish), canMerge = card => !g.fighting && card.finish < PRISM && g.deck.length - 2 >= MIN_DECK && alike(card).length > 2;
    const merges = () => { const m = {}; for (const c of g.deck) if (c.finish < PRISM) m[KEY(c.kind, c.finish)] = (m[KEY(c.kind, c.finish)] || 0) + 1; return g.fighting || g.deck.length - 2 < MIN_DECK ? 0 : Object.values(m).filter(n => n > 2).length; };
    function merge(card) { if (!g.deck.includes(card) || !canMerge(card)) return false; const gone = alike(card).filter(c => c !== card).slice(0, 2); g.deck = g.deck.filter(c => !gone.includes(c)); card.finish++; g.tally.merged++; return true; }
    const first = style.cards.slice();
    for (const kind of first) g.deck.push(make(kind, Math.max(style.shine || 0, perk('SHINE') ? FOIL : 0))); g.charms.push(...(style.charms || []));
    if (perk('FAVE') && favourite) g.deck.push(make(favourite.kind, favourite.finish));
    if (perk('GIFT')) { fate(5000); g.gift = someCharms(3); }
    const choose = id => { if (!g.gift || !g.gift.includes(id)) return false; g.gift = null; g.charms.push(id); return true; };
    // What a run is worth when it ends: more for each wave, and a good deal more for winning.
    const change = () => Math.min(10, Math.floor(g.chips / 100));      // chips left over are worth a little too
    const tickets = () => { const n = g.wave - (g.over ? 1 : 0); return Math.max(0, Math.round((Math.max(1, n + Math.floor(n / 5) * 3 + (n >= WIN ? 10 : 0)) + change()) * (1 + (table - 1) * 0.25) * (1 + more('STUBS'))) - g.paid); };

    // XP is the same idea, but winning is worth most of it.
    const xp = () => { const n = g.wave - (g.over ? 1 : 0); return Math.max(0, Math.round((Math.max(5, n * 10) + Math.floor(n / 5) * 30 + (n >= WIN ? 200 : 0)) * (1 + (table - 1) * 0.25) * (1 + more('STUDY'))) - g.xpaid); };

    // ---------- keeping a run. It is only ever saved in the store, so there is no fight to put back.
    const KEEP = ['wave', 'hearts', 'chips', 'cuts', 'rolls', 'kills', 'packed', 'wind', 'charms', 'table', 'daily', 'paid', 'dealt', 'top'];
    function save() { return JSON.stringify({ v: 1, ...Object.fromEntries(KEEP.map(k => [k, g[k]])), start: g.start, toy: g.toy, perks, xpaid: g.xpaid, ups: g.ups, outs: g.outs, fed: g.fed, tour: g.tour, crowns: g.crowns, counted: g.counted, tally: g.tally, feat: [g.feat.n, g.feat.kind, g.feat.finish], pulled: g.pulled, offer: g.offer, stake: g.bet ? g.bet.stake : 0, level: g.bet ? g.bet.level : 0, deck: g.deck.map(c => [c.kind, c.finish]), shelf: g.shelf.map(s => ({ what: s.what, sold: !!s.sold, free: !!s.free, n: s.n, id: s.id, card: s.card && [s.card.kind, s.card.finish] })) }); }
    // Storage is not trusted: anything odd and there is no run to go back to.
    function load(text) {
      let d = null; try { d = JSON.parse(text); } catch (e) {}
      const int = (n, a, b) => Number.isInteger(n) && n >= a && n <= b, card = c => Array.isArray(c) && int(c[0], 0, KINDS.length - 1) && int(c[1], 0, PRISM), charm = id => CHARMS.some(c => c.id === id);
      if (!d || d.v !== 1 || d.table !== table || d.daily !== daily || !int(d.wave, 1, 9999) || !int(d.hearts, 1, HEARTS + 1) || !(BETS.some(b => b.id === d.offer) || OLD_BETS.includes(d.offer)) || !int(d.stake, 0, 1e6) || !['chips', 'cuts', 'rolls', 'kills', 'paid', 'dealt', 'top'].every(k => int(d[k], 0, 1e7))) return false;
      if (!Array.isArray(d.deck) || d.deck.length < 1 || d.deck.length > 2000 || !d.deck.every(card)) return false;
      if (!Array.isArray(d.charms) || d.charms.length > SLOTS + 1 || !d.charms.every(charm) || new Set(d.charms).size !== d.charms.length) return false;
      if (!Array.isArray(d.shelf) || d.shelf.length > 6 || !d.shelf.every(s => s && (s.what === 'charm' ? charm(s.id) : s.what === 'card' ? card(s.card) : s.what === 'chips' ? int(s.n, 1, 9999) && s.free === true : s.what === 'pack' ? !s.free : s.what === 'heart'))) return false;
      for (const k of KEEP) g[k] = k === 'packed' || k === 'wind' ? !!d[k] : d[k];
      g.offer = BETS.some(b => b.id === d.offer) ? d.offer : BETS[0].id; g.bet = null; if (d.stake) { g.chips += d.stake; if (g.offer === d.offer && int(d.level, 0, 2)) wager(d.level); }
      most = g.most = heartsFor(DECKS.find(x => x.id === d.start) || {}); g.hearts = Math.min(g.hearts, most); g.charms = d.charms.slice(0, g.slots); g.packs = 0; g.gift = null; g.deck = d.deck.map(c => make(c[0], c[1]));
      g.shelf = d.shelf.map(s => ({ what: s.what, sold: !!s.sold, ...(s.free === true ? { free: true } : {}), ...(s.what === 'chips' ? { n: s.n } : s.what === 'pack' ? { id: PACKS.some(p => p.id === s.id) ? s.id : 'ANY' } : s.what === 'charm' ? { id: s.id } : s.what === 'card' ? { card: make(s.card[0], s.card[1]) } : {}) }));
      // These came later, so a run without them is still a good run.
      g.start = DECKS.some(x => x.id === d.start) ? d.start : 'HOUSE'; g.xpaid = int(d.xpaid, 0, 1e7) ? d.xpaid : 0; g.fed = int(d.fed, 0, 99) ? d.fed : 0; g.ups = int(d.ups, 0, 9999) ? d.ups : 0; g.outs = int(d.outs, 0, 9999) ? d.outs : 0; const f = d.feat; g.feat = Array.isArray(f) && int(f[0], 0, 1e4) && card([f[1], f[2]]) ? { n: f[0], kind: f[1], finish: f[2] } : { n: 0, kind: 0, finish: 0 };
      g.toy = TOYS.some(t => t.id === d.toy) ? d.toy : ''; g.tour = int(d.tour, 0, TOURS - 1) ? d.tour : 0; g.crowns = int(d.crowns, 0, 999) ? d.crowns : 0; g.counted = int(d.counted, 0, g.kills) ? d.counted : 0;
      // A run from before it was counted may have paid for things, and carried charms.
      const odd = !d.tally || typeof d.tally !== 'object'; g.tally = { ...TALLY, bought: 1, charmed: 1 }; if (!odd) for (const k in TALLY) g.tally[k] = int(d.tally[k], 0, 1e6) ? d.tally[k] : g.tally[k];
      g.pulled = {}; for (const c of COMBOS) if (d.pulled && int(d.pulled[c.id], 1, 1e6)) g.pulled[c.id] = d.pulled[c.id];
      return true;
    }
    return Object.assign(g, { goes, purse, variety, shaken, xp, merge, canMerge, merges, alike, inPack, primed, heads, wager, unbet, terms, save, load, choose, tickets, change, perk, sell, worthOf, cut, polish, cutCost, cutPay, polishCost, canCut, canPolish, own, stock, storeIn, picking, pass, cost, canBuy, take, reroll, rerollCost, openPack, startWave, throwCard, step, price, buy, spawn, make, deal, near, launch });
  }
  // ---------- the binder: how many of each card you have ever found. It comes out of storage, so nothing in it is trusted.
  const KEY = (kind, finish) => kind * FINISHES.length + finish, POCKETS = () => KINDS.length * FINISHES.length;
  const whole = (n, most) => Number.isInteger(n) && n > 0 ? Math.min(n, most) : 0;
  function book(text) {
    let b = null; try { b = JSON.parse(text); } catch (e) {}
    const list = k => b && Array.isArray(b[k]) ? b[k] : [], dares = DARES.map(d => d.id).filter(id => list('dares').includes(id)), got = b && Array.isArray(b.got) ? b.got : [], old = b && !Number.isInteger(b.xp) && whole(b.runs, 1e6) > 0;      // from before there were levels: keep the cards, and count the runs
    // The bell used to come free with the room. Books from then have to buy it like everything else.
    const toys = TOYS.map(t => t.id).filter(id => list('toys').includes(id) && (id !== 'BELL' || b.fair === true));
    const slot = list('toys').includes('SLOT') ? OLD_SLOT : 0;
    return { v: 1, fair: true, fed: true, boosts: boosted(b && b.boosts), xp: old ? Math.min(1e6, whole(b.runs, 1e6) * 50 + whole(b.wins, 1e6) * 250) : whole(b && b.xp, 1e7), early: KINDS.map((_, i) => i).filter(i => old ? FINISHES.some((_, f) => whole(got[KEY(i, f)], 9999)) : b && Array.isArray(b.early) && b.early.includes(i)), deckNews: DECKS.map(d => d.id).filter(id => list('deckNews').includes(id)), deck: b && DECKS.some(d => d.id === b.deck) ? b.deck : 'HOUSE', beat: DECKS.map(d => d.id).filter(id => b && Array.isArray(b.beat) && b.beat.includes(id)), got: Array.from({ length: POCKETS() }, (_, i) => whole(got[i], 9999)), best: whole(b && b.best, 9999), runs: whole(b && b.runs, 1e6), wins: whole(b && b.wins, 1e6), table: Math.max(1, whole(b && b.table, TABLES.length)), day: whole(b && b.day, 99999999), dayBest: whole(b && b.dayBest, 9999), days: whole(b && b.days, 1e5), tickets: Math.min(1e6, whole(b && b.tickets, 1e6) + slot), perks: owned(b && b.perks), toys, toy: b && toys.includes(b.toy) ? b.toy : '', tokens: b && b.fed === true ? whole(b.tokens, TOKENS) : 0, shown: !!b && b.shown === true, bedSaved: !!b && (b.bedSaved === true || Array.isArray(b.bed) && b.bed.length > 0), bed: Array.isArray(b && b.bed) ? b.bed.slice(0, 200).filter(i => Array.isArray(i) && i.length === 4 && i.every(Number.isInteger)) : [], since: whole(b && b.since, 1e6), shook: whole(b && b.shook, 1e6), caps: whole(b && b.caps, 50), dares, met: DARES.map(d => d.id).filter(id => list('met').includes(id) && !dares.includes(id)), back: b && BACKS.some(k => k.id === b.back && k.id !== 'HOUSE' && dares.includes(dareFor('backs', k.id).id)) ? b.back : 'HOUSE', kills: whole(b && b.kills, 1e9), seen: whole(b && b.seen, 99), dark: !!(b && b.dark === true), late: whole(b && b.late, 99), fave: b && Number.isInteger(b.fave) && b.fave >= 0 && b.fave < POCKETS() && got[b.fave] > 0 ? b.fave : -1 };
  }
  // Keeps only upgrades whose branch is unbroken up to them.
  const owned = list => { const has = new Set(Array.isArray(list) ? list : []), out = []; for (const p of PERKS) if (has.has(p.id) && (!p.step || out.includes(PERKS[PERKS.indexOf(p) - 1].id))) out.push(p.id); return out; };
  const nextIn = (b, p) => !b.perks.includes(p.id) && (!p.step || b.perks.includes(PERKS[PERKS.indexOf(p) - 1].id));
  // Which table a kept run was at, which day's run it was, and the upgrades it started with, so that the right one can be made to put it back in.
  function peek(text, open) { let d = null; try { d = JSON.parse(text); } catch (e) {} const whole = (n, a, b) => Number.isInteger(n) && n >= a && n <= b; return { table: d && whole(d.table, 1, open) ? d.table : 1, daily: d && whole(d.daily, 0, 99999999) ? d.daily : 0, ...(d && Array.isArray(d.perks) ? { perks: owned(d.perks) } : {}) }; }
  function upgrade(b, id) { const p = PERKS.find(x => x.id === id); if (!p || !nextIn(b, p) || b.tickets < p.cost) return false; b.tickets -= p.cost; b.perks.push(id); return true; }
  // One of each card always stays in the binder. The rest can be traded in.
  const spares = b => b.got.reduce((n, k, i) => n + Math.max(0, k - 1) * SPARE[i % FINISHES.length], 0);
  function trade(b) { const n = spares(b); b.got = b.got.map(k => Math.min(k, 1)); b.tickets = Math.min(1e6, b.tickets + n); return n; }
  // Puts cards in, and says which ones were new.
  function collect(b, cards) { return cards.filter(c => b.got[KEY(c.kind, c.finish)]++ === 0); }
  const found = b => b.got.filter(Boolean).length;
  return { PACE, RICHES, MONEY, WAVES, BOSS, BOSSES, BACKS, DARES, daring, claim, dareFor, met, LATEST, TOURS, AIMED, finishDoes, keeps, upgradeDoes, TOYS, buyToy, TOKENS, GIFTED, GILT, BOOSTS, prize, chipsFor, PACKS, DECKS, LEVELS, DAILY_LEVEL, levelOf, levelFor, openTo, COMBOS, partners, TABLES, peek, BETS, NEWS, bossOf, PERKS, BRANCHES, SPARE, upgrade, nextIn, spares, trade, book, collect, found, KEY, POCKETS, KINDS, FINISHES, CHARMS, MIN_DECK, WIN, STORE, HAND, HEARTS, PACK, NEAR, FAR, BACK_EDGE, ODDS, TYPES, FACES, faceUp, turn, create };
})();
