// ===== getting better at a job. Every job in the city counts what you've done in it: a trip, a tow, a delivery, a call,
// a shift. Do enough and you go up a rank, and every pay packet in that job is bigger from then on. Nothing's lost by
// stopping. The jobs themselves are where they always were (taxi-job.js, tow-job.js, courier.js, emergency-jobs.js,
// minigame-ui.js, odd-jobs.js): each hands its pay to careerPaid.
const RANK_AT = [0, 4, 12, 25, 45], RANK_PAY = [0, .1, .2, .3, .45];
const CAREERS = {
  taxi: { name: 'Taxi', unit: 'trip', ranks: ['New driver', 'Cabbie', 'Old hand', 'Knows every street', 'City legend'], perk: ['', 'Odder fares, better tips.', '', 'The good fares ask for you.', ''] },
  tow: { name: 'Towing', unit: 'tow', ranks: ['Trainee', 'Driver', 'Hook hand', 'Recovery lead', 'Runs the yard'] },
  courier: { name: 'Roof courier', unit: 'delivery', ranks: ['Runner', 'Courier', 'Roofhopper', 'Express', 'Never seen a street'] },
  amb: { name: 'Paramedic', unit: 'call', ranks: ['Trainee', 'Paramedic', 'Senior paramedic', 'Crew chief', 'Shift captain'] },
  fire: { name: 'Fire service', unit: 'call', ranks: ['Probationer', 'Firefighter', 'Engine driver', 'Lieutenant', 'Captain'] },
  serve: { name: 'Waiting tables', unit: 'shift', ranks: ['New here', 'Server', 'Head server', 'Floor manager', 'Runs the place'], min: 5 },
  tapper: { name: 'Bar work', unit: 'shift', ranks: ['New here', 'Bartender', 'Head bartender', 'Bar manager', 'Runs the place'], min: 5 },
  stock: { name: 'Stockroom', unit: 'shift', ranks: ['New here', 'Stocker', 'Night lead', 'Stock manager', 'Runs the place'], min: 5 },
  odd: { name: 'Errands for Priya', unit: 'errand', ranks: ['Extra pair of hands', 'Reliable', 'First call', 'Right hand', 'Partner'] },
};
const careers = {}; // id -> how many you've done
const careersReset = () => { for (const id in CAREERS) careers[id] = 0; };
careersReset();
const rankFor = n => { let k = 0; while (k + 1 < RANK_AT.length && n >= RANK_AT[k + 1]) k++; return k; };
function careerOf(id) { const n = careers[id] || 0, k = rankFor(n); return { n, rank: k, title: CAREERS[id].ranks[k], bonus: RANK_PAY[k], next: RANK_AT[k + 1] ?? null }; }
let careerNews = ''; // (a promotion, said once whatever the job itself had to say is off the screen)
// a job's been paid `amount`: count it, and pay the rank's extra on top. -> { extra, note } (the note goes on the end of the job's own line)
function careerPaid(id, amount) {
  if (!CAREERS[id] || !(amount >= (CAREERS[id].min || .01))) return { extra: 0, note: '' };
  const was = careerOf(id), extra = Math.round(amount * was.bonus * 100) / 100;
  if (extra) earn(extra);
  careers[id]++;
  const now = careerOf(id);
  if (now.rank > was.rank) careerNews = `${CAREERS[id].name.toUpperCase()}: you're ${now.title === 'New here' ? 'in' : `now "${now.title}"`}. ${Math.round(now.bonus * 100)}% on top of everything you earn at it.${CAREERS[id].perk?.[now.rank] ? ' ' + CAREERS[id].perk[now.rank] : ''}`;
  return { extra, note: extra ? ` +${fmt$(extra)} (${was.title})` : '' };
}
const careerLine = id => { const c = careerOf(id); return `${c.n} ${CAREERS[id].unit}${c.n === 1 ? '' : 's'}${c.next ? `, ${c.next - c.n} to the next rank` : ''}`; };
function stepCareers() {
  if (!careerNews || msgT > 0 || sleep || dream || game || wanted.stars) return;
  say(careerNews, 6); careerNews = '';
  if (actx) [523, 659, 784].forEach((f, k) => tone(actx.currentTime + k * .11, f, .16, .05));
}
const careersSave = () => { const o = {}; for (const id in CAREERS) if (careers[id]) o[id] = careers[id]; return Object.keys(o).length ? o : undefined; };
function careersLoad(d) { careersReset(); careerNews = ''; if (d && typeof d === 'object') for (const id in CAREERS) if (Number.isInteger(d[id]) && d[id] > 0) careers[id] = Math.min(d[id], 1e6); }
