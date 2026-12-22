// ---- what the minigames remember, and how each one introduces itself. Pure: your best at each game and which ones
// you've been shown the ropes of (saved: save.js), the names already on the high-score boards, and the how-to-play
// cards minigame-presentation.js puts up before the first go.
let gameRecords = { seen: {}, best: {}, plays: {}, pong: 1 };
function loadGameRecords(d) {
  const nums = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([id, v]) => GAMES[id] && Number.isFinite(v) && v > 0));
  gameRecords = { seen: nums(d?.seen), best: nums(d?.best), plays: nums(d?.plays), pong: clamp(d?.pong | 0, 1, 9) };
}
// what a go is measured by: a shift by its pay, the pachinko by its tickets, Pong by the level you beat, the rest by
// score. The crane is all or nothing, and the tables are about money: no best for those
const SCORE_UNIT = { snake: 'points', breakout: 'bricks', crosser: 'crossings', pong: 'level', ringtoss: 'points', strength: 'points', ducks: 'tickets', darts: 'tickets', goldfish: 'tickets', pachinko: 'tickets' };
const gameMark = (g, kind) => kind === 'shift' ? g.reward() : kind !== 'arcade' || !SCORE_UNIT[g.id] ? 0 : g.id === 'pong' ? g.score >= 7 ? g.level : 0 : g.id === 'pachinko' ? g.reward() : g.score;
const gameMarkText = (id, kind, v) => kind === 'shift' ? fmt$(v) : id === 'pong' ? `LEVEL ${v}` : `${v}`;
// a go's over: note it, and say how it compares. { best, isNew, first } (null for a game that keeps no score)
function recordGame(g, kind, quit = false) { // (quit: walked out partway. The score counts; it isn't a loss at Pong)
  const id = g.id;
  gameRecords.plays[id] = (gameRecords.plays[id] || 0) + 1;
  if (id === 'pong' && !quit) gameRecords.pong = g.score >= 7 ? Math.min(9, g.level + 1) : Math.max(1, g.level - 1);
  if (kind !== 'shift' && (kind !== 'arcade' || !SCORE_UNIT[id])) return null;
  const v = gameMark(g, kind), was = gameRecords.best[id] || 0;
  if (v > was) gameRecords.best[id] = v;
  return { best: Math.max(v, was), isNew: v > was, first: !was };
}
// who's on the board already
const HOUSE_SCORES = {
  snake: [['EVE', 45], ['MOX', 26], ['LEO', 12]], breakout: [['ZIG', 160], ['EVE', 90], ['BUN', 40]], crosser: [['MOX', 14], ['ADA', 8], ['LEO', 4]], pong: [['ACE', 6], ['EVE', 4], ['BUN', 2]],
  ringtoss: [['SAL', 15], ['ADA', 11], ['LEO', 7]], strength: [['GUS', 30], ['MOX', 20], ['BUN', 9]], ducks: [['JOY', 60], ['LEO', 25], ['ADA', 12]], darts: [['ACE', 45], ['SAL', 24], ['JOY', 9]],
  goldfish: [['MEI', 24], ['JOY', 13], ['KEN', 6]], pachinko: [['KEN', 60], ['MEI', 28], ['OTO', 12]],
};
// the top three with you among them, wherever your best puts you: [name, score, you?]
function scoreBoard(id) {
  const house = HOUSE_SCORES[id]; if (!house) return [];
  const best = gameRecords.best[id];
  return [...house.map(([n, v]) => [n, v, false]), ...best ? [['YOU', best, true]] : []].sort((a_, b) => b[1] - a_[1] || (b[2] ? 1 : -1)).slice(0, 3);
}
// the next thing on the prize counter your tickets don't cover yet
function nextPrize(have = tickets) {
  const p = PRIZES.find(([, cost]) => cost > have);
  return p ? { id: p[0], cost: p[1], need: p[1] - have } : null;
}

// how to play. goal: the point of it, in one line. keys: what each control does, in the same words the status line
// uses (SPACE, ARROWS...), so they turn into the right buttons for a pad or a phone. pays: what's in it for you.
// tip: the thing you'd otherwise find out the hard way. act: what the big button on a phone says; pad: which arrows
// the phone's direction pad needs ('all', 'lr', 'ud' or none).
const GAME_GUIDE = {
  snake: { goal: 'Eat the apples. Hit a wall or your own tail and it\'s over.', keys: [['ARROWS', 'turn']], pays: '2 tickets a point', tip: 'A gold $ is worth three, and it doesn\'t stay long.', pad: 'all' },
  breakout: { goal: 'Knock out every brick and don\'t let the ball past you.', keys: [['LEFT/RIGHT', 'move the paddle'], ['SPACE', 'launch']], pays: '1 ticket for 2 bricks', tip: 'Catch the falling letters: W wide paddle, M more balls, S slow.', act: 'Launch', pad: 'lr' },
  crosser: { goal: 'Get across the road to the green side. Four lives.', keys: [['ARROWS', 'one hop']], pays: '3 tickets a crossing, 2 a coin', tip: 'The grey strip in the middle is safe. Stop there and look.', pad: 'all' },
  pong: { goal: 'Get the ball past the red paddle. First to seven.', keys: [['UP/DOWN', 'move your paddle']], pays: '2 tickets a point, 10 and up for a win', tip: 'Hit it with the end of your paddle for a steep angle. Win and the next one is harder.', pad: 'ud' },
  ringtoss: { goal: 'Six rings. Drop them over the bottles.', keys: [['SPACE', 'throw']], pays: '4 tickets a point: front row 1, middle 2, back 3', tip: 'Yellow line: it\'ll ring it. Grey line: it\'ll probably clip the rim.', act: 'Throw' },
  strength: { goal: 'Three swings. Send the puck up to the bell.', keys: [['SPACE', 'swing']], pays: 'up to 20 tickets a swing', tip: 'Swing as the meter reaches the top, and it isn\'t there long.', act: 'Swing' },
  ducks: { goal: 'Hook three ducks. The tickets are written underneath.', keys: [['LEFT/RIGHT', 'slide the hook'], ['SPACE', 'dip it']], pays: '1 to 50 tickets a duck', tip: 'A miss costs nothing, so wait for a gold one.', act: 'Dip', pad: 'lr' },
  darts: { goal: 'Three darts. Pop the balloons.', keys: [['ARROWS', 'aim'], ['SPACE', 'throw']], pays: '3 tickets a balloon, 15 more for a star, 6 more for three of a color', tip: 'Your hand wanders. Line it up, then wait for it to drift on.', act: 'Throw', pad: 'all' },
  goldfish: { goal: 'Scoop fish before the paper net tears.', keys: [['ARROWS', 'steer the net'], ['HOLD SPACE', 'dip, let go to scoop']], pays: '2 to 10 tickets a fish, and one to take home', tip: 'The paper only wears in the water. Dip right under a fish and lift at once.', act: 'Dip (hold)', pad: 'all' },
  pachinko: { goal: 'Fire balls into the red pocket and hope the reels match.', keys: [['HOLD SPACE', 'fire'], ['LEFT/RIGHT', 'aim'], ['E', 'cash out']], pays: '1 ticket each time you hit red, 10 for 777, 1 for every 8 balls you\'re up', tip: 'Stop whenever you like. It ends when the balls run out.', act: 'Fire (hold)', pad: 'lr' },
  crane: { goal: 'One drop. Pick a prize up and it\'s yours.', keys: [['LEFT/RIGHT', 'move the claw'], ['SPACE', 'drop it']], pays: 'whatever you pick up', tip: 'Green line: you\'re square over it. The shark is heavy and slips.', act: 'Drop', pad: 'lr' },
  serve: { goal: 'Slide a plate to each customer before they reach your end.', keys: [['UP/DOWN', 'change counter'], ['SPACE', 'slide a plate']], pays: '$1.10 a customer, plus tips and up to $4 for the hours', tip: 'A plate nobody catches breaks. Five in a row earns a tip; gold customers tip big and won\'t wait.', earns: '$20-60', act: 'Slide plate', pad: 'ud' },
  tapper: { goal: 'Pour a full mug and slide it to each customer.', keys: [['UP/DOWN', 'change tap'], ['HOLD SPACE', 'pour, let go when it\'s full']], pays: '$1.30 a customer, plus tips and up to $4 for the hours', tip: 'Be at that bar to catch the empties they slide back.', earns: '$20-60', act: 'Pour (hold)', pad: 'ud' },
  stock: { goal: 'Put each box on its own shelf, in any gap.', keys: [['ARROWS', 'move'], ['SPACE', 'shelve the box']], pays: '70c a box, plus up to $3 for the hours', tip: 'The box you\'re holding is at the bottom; the > shows its shelf.', earns: '$20-50', act: 'Shelve', pad: 'all' },
  garden: { goal: 'Keep the plants alive for a minute.', keys: [['ARROWS', 'move'], ['SPACE', 'water, or pull weeds']], pays: '35c each time you catch a dry or weedy one, 60c for each alive at the end', tip: 'Weeds drink the water twice as fast. Pull those first.', earns: '$20-35', act: 'Water', pad: 'all' },
  pickpocket: { goal: 'Stop the marker in the green three times.', keys: [['SPACE', 'stop it']], pays: 'what\'s in their pocket', tip: 'Miss once and they notice.', act: 'Now', crime: true },
  shoplift: { goal: 'Pocket it while the clerk looks away.', keys: [['HOLD SPACE', 'pocket it']], pays: 'whatever you were looking at', tip: 'Let go the moment they start to turn. The bar keeps.', act: 'Pocket (hold)', crime: true },
  lockpick: { goal: 'Set all four pins on the line.', keys: [['HOLD UP', 'push the pin'], ['SPACE', 'set it']], pays: 'what\'s inside', tip: 'Three slips, or 40 seconds, and it jams.', act: 'Set', pad: 'u', crime: true },
  jailbreak: { goal: 'Get to the door (D) without stepping in the light.', keys: [['ARROWS', 'sneak']], pays: 'your freedom', tip: 'The $ is everything they took off you, if you dare.', pad: 'all', crime: true },
  boxing: { goal: 'Make them miss, then hit back. Three knockdowns wins it.', keys: [['LEFT/RIGHT', 'slip a punch'], ['DOWN', 'block (hold)'], ['UP', 'hit the head'], ['SPACE', 'hit the body']], pays: 'the purse', tip: 'A flashing glove is a punch coming. Hit whichever half their gloves aren\'t covering.', act: 'Body', pad: 'lr' },
  mahjong: { goal: 'Collect four sets of three and a pair, before anyone else.', keys: [['LEFT/RIGHT', 'pick a tile'], ['SPACE', 'throw it away'], ['UP', 'declare a win']], pays: 'the $20 pot, for a $5 seat', tip: 'A set is three the same, or 1-2-3 in one suit. The dots mark a sensible tile to throw.', act: 'Throw', pad: 'lr' },
  blackjack: { goal: 'Get closer to 21 than the dealer without going over.', keys: [['UP', 'hit: another card'], ['SPACE', 'deal, then stand'], ['DOWN', 'double: one card, twice the bet']], pays: 'your bet again, or 3 to 2 on a blackjack', tip: 'The dealer always draws to 17. UP/DOWN changes your bet between hands.' },
  roulette: { goal: 'Pick where the ball will land.', keys: [['LEFT/RIGHT', 'pick a bet'], ['UP/DOWN', 'change the stake'], ['SPACE', 'spin']], pays: 'the odds under each bet', tip: 'Red, black, odd and even come up nearly half the time. A single number pays 35 to 1.' },
  slots: { goal: 'Match three across the middle.', keys: [['SPACE', 'pull'], ['UP/DOWN', 'change the bet']], pays: 'the table under the reels', tip: 'One cherry is half your bet back. Over time the house wins.' },
  cook: { goal: 'Keep the heat in the green till it\'s done.', keys: [['HOLD SPACE', 'heat'], ['UP', 'flip or stir when it says'], ['DOWN', 'add when it says']], pays: 'a hot dish; cooked perfectly, it fills you longer', tip: 'Let go to cool it down. Taking it off early wastes nothing.' },
  workshop: { goal: 'Keep the rotor in the green till the batch is sealed.', keys: [['HOLD SPACE', 'power'], ['UP', 'vent when it says'], ['DOWN', 'seal when it says']], pays: 'better quality sells for more', tip: 'Let go of the power to bring it down.' },
  market: { goal: 'Buy low, sell high.', keys: [['UP/DOWN', 'pick a stock'], ['RIGHT', 'buy'], ['LEFT', 'sell'], ['SPACE', 'how many at a time']], pays: 'whatever you make, less $1 a trade', tip: 'Prices keep moving while you\'re away.' },
};
// what the ones on wages usually come to, for the shop counter
const shiftEarns = id => GAME_GUIDE[id]?.earns || 'paid';
