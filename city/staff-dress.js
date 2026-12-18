// ---- what the staff wear: whoever's behind the counter (a room's keeper, rooms.js makeRoom) dressed for the trade, so
// you can tell them from the customers. Food and the counter trades: an apron over their shirt, in the shop's own
// colour where it has one. The bank, the hotels, the showrooms: a suit and tie. The garage: coveralls and a cap. The
// pharmacy and the hospital: a white coat, or scrubs. Anywhere else: a shirt in the shop's colour and a name badge.
// apron: [base, level] (null: the room's neon); top, bot: what's under it; hat; col: colours over theirs
const STAFF_APRON = (apron, o = {}) => ({ apron, ...o });
const STAFF_SUIT = (top, tie) => ({ suit: true, col: { top, bot: top, inner: [WHITE, 12], tie } });
const STAFF_DRESS = {
  // coffee and tea: brown or dark aprons
  cafe: STAFF_APRON([BRICK, 5]), roastery: STAFF_APRON([BRICK, 4]), kissaten: STAFF_APRON([BRICK, 4], { top: 'long', col: { top: [WHITE, 12] } }),
  tea: STAFF_APRON([GREEN, 4]),
  // bakers, delis, the kitchen in white
  bakery: STAFF_APRON([WHITE, 12], { top: 'long', col: { top: [WHITE, 11] } }), deli: STAFF_APRON([WHITE, 12]), delicatessen: STAFF_APRON([WHITE, 12]),
  diner: STAFF_APRON([WHITE, 12], { hat: 'cap', col: { hat: [WHITE, 12], hatD: [WHITE, 9] } }), pizzeria: STAFF_APRON([WHITE, 12], { col: { top: [RED, 7] } }),
  dumplings: STAFF_APRON([WHITE, 12], { top: 'long', col: { top: [WHITE, 11] } }), dimsum: STAFF_APRON([WHITE, 12], { top: 'long', col: { top: [WHITE, 11] } }),
  pho: STAFF_APRON([WHITE, 12]), kebabshop: STAFF_APRON([WHITE, 12]), thai: STAFF_APRON([BRICK, 5]),
  // fast food: a cap and an apron in the brand's colour
  burgerjoint: STAFF_APRON([RED, 7], { hat: 'cap', col: { hat: [RED, 7], hatD: [RED, 4] } }), chickenshop: STAFF_APRON([RED, 7], { hat: 'cap', col: { hat: [RED, 7], hatD: [RED, 4] } }),
  taqueria: STAFF_APRON([ORANGE, 10]), icecream: STAFF_APRON([MAG, 9]), donutshop: STAFF_APRON([MAG, 9]), juicebar: STAFF_APRON([ORANGE, 11]), bagelshop: STAFF_APRON([STONE, 10]),
  // Japanese counters: indigo
  sushibar: STAFF_APRON([BLUE, 3], { top: 'long', col: { top: [WHITE, 12] } }), izakaya: STAFF_APRON([BLUE, 3]), noodle: STAFF_APRON([BLUE, 3]), noodlehouse: STAFF_APRON([BLUE, 3]),
  bento: STAFF_APRON([BLUE, 4]), takoyaki: STAFF_APRON([BLUE, 4]), yakitori: STAFF_APRON([BLUE, 3]),
  // the bar: black on black
  bar: STAFF_APRON([GRAY, 1], { top: 'long', col: { top: [GRAY, 2] } }),
  // greens and goods
  grocer: STAFF_APRON([GREEN, 6]), fruitshop: STAFF_APRON([GREEN, 6]), markethall: STAFF_APRON([GREEN, 5]), florist: STAFF_APRON([GREEN, 5]),
  petshop: STAFF_APRON([BLUE, 6]), hardware: STAFF_APRON([ORANGE, 11]), barber: STAFF_APRON([GRAY, 1], { top: 'long', col: { top: [GRAY, 2] } }),
  welding: STAFF_APRON([BRICK, 4], { top: 'long', col: { top: [GRAY, 4] } }), // (leather)
  // suits
  bank: STAFF_SUIT([BLUE, 3], [RED, 5]), hotel: STAFF_SUIT([GRAY, 2], [RED, 5]), grandhotel: STAFF_SUIT([RED, 4], [YEL, 10]), motel: STAFF_SUIT([BRICK, 4], [GRAY, 1]),
  realty: STAFF_SUIT([GRAY, 3], [BLUE, 6]), showroom: STAFF_SUIT([GRAY, 2], [RED, 6]), jeweler: STAFF_SUIT([GRAY, 1], [GRAY, 6]), casino: STAFF_SUIT([GRAY, 1], [RED, 6]),
  exchange: STAFF_SUIT([BLUE, 3], [YEL, 10]), museum: STAFF_SUIT([GRAY, 3], [BRICK, 5]), tailor: STAFF_SUIT([GRAY, 3], [MAG, 6]),
  // coveralls and a cap
  garage: { coveralls: [BLUE, 5] }, tireshop: { coveralls: [GRAY, 4] },
  // white coats and scrubs
  pharmacy: { top: 'coat', col: { top: [WHITE, 13], bot: [GRAY, 4] } }, drugstore: { top: 'coat', col: { top: [WHITE, 13], bot: [GRAY, 4] } },
  hospital: { top: 'tee', bot: 'pants', col: { top: [CYAN, 7], bot: [CYAN, 6] } },
  // no shop shirt: the lighthouse keeper's navy jumper and beanie, the verger in black
  lighthouse: { top: 'long', hat: 'beanie', badge: false, col: { top: [BLUE, 3], bot: [GRAY, 3], hat: [GRAY, 3], hatD: [GRAY, 1] } },
  cathedral: { top: 'long', badge: false, col: { top: [GRAY, 1], bot: [GRAY, 1] } },
};
// someone behind the counter, re-dressed for the room: their face, hair and build kept
function staffLook(r, look) {
  const d = STAFF_DRESS[r.kind] || {}, neon = r.neon ?? GRAY, base = look.col;
  const o = { hair: look.hair, bw: look.bw, ink: look.ink, top: 'tee', bot: 'pants', hat: null, badge: true }; // (a name badge, unless something below says otherwise)
  const col = { ...base, top: [neon, 9], bot: [GRAY, 3], shoe: [GRAY, 1] };
  if (d.apron) Object.assign(o, { apron: true, top: d.top || 'tee', hat: d.hat || null, badge: false }), Object.assign(col, { apron: d.apron }, d.col);
  else if (d.suit) Object.assign(o, { top: 'suit', badge: true }), Object.assign(col, d.col);
  else if (d.coveralls) Object.assign(o, { top: 'long', hat: 'cap', badge: false }), Object.assign(col, { top: d.coveralls, bot: d.coveralls, hat: d.coveralls, hatD: [GRAY, 1] });
  else if (d.top) Object.assign(o, { top: d.top, bot: d.bot || 'pants', hat: d.hat || null, badge: d.badge ?? true }), Object.assign(col, d.col);
  if (o.hat && o.hair === 'afro') o.hair = 'short'; // (an afro won't go under a cap)
  return figLook({ ...o, col });
}
// dress the room's keeper (the figure standing at def.keeper), if it has one
function dressStaff(r) {
  const k = r.def?.keeper;
  if (!k || r.def.home) return;
  const p = r.props.find(p => p.fig && !p.still && Math.hypot(p.x - k[0], p.y - k[1]) < 0.5);
  if (p) { p.fig = staffLook(r, p.fig); p.staff = true; }
}
