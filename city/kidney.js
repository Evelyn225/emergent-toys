// ===== your kidney. After nine the pawnbroker will take one off your hands: $2,000, cash, and you've a quarter less
// health to your name from then on. By the next day it's come up for sale: at the night market's curios stall, and in the
// backrooms, where it's marked as yours. Either puts it back. There's only the one, so once you've bought it from one
// of them the other hasn't got it (and you can sell it again).
// Selling it is wrongness (wrong.js), if yours is awake. Pure: goods.js buy() is what asks.
const KIDNEY_HP = 25, KIDNEY_PAYS = 2000;
Object.assign(ITEMS, {
  kidneysell: { name: 'your kidney', label: 'your kidney (they buy)', price: 0, pays: KIDNEY_PAYS, kind: 'organ' },
  kidney: { name: 'kidney (yours)', price: 2600, kind: 'organ' }, // (never in your bag: it goes back where it was)
});
const kidney = { sold: null }; // the day you sold it, or null: you've got it
const kidneyGone = () => kidney.sold !== null;
const kidneyForSale = () => kidneyGone() && dayNum !== kidney.sold;
function kidneySell() {
  if (kidneyGone()) return [false, '"One each. I\'ve standards."'];
  if (wanted.stars > 0) return [false, '"Not with the police after you."'];
  kidney.sold = dayNum; earn(KIDNEY_PAYS); wrongAdd('kidney');
  needs.health = Math.min(needs.health, maxHealth() * .4); // (sore)
  return [true, `You wake up on a camp bed with ${fmt$(KIDNEY_PAYS)} in your shoe. "Drink plenty of water."`];
}
function kidneyBuy() {
  if (!kidneyForSale()) return [false, '"It\'s gone."'];
  const p = ITEMS.kidney.price, back = mode === 'room' && room?.kind === 'backrooms';
  if (!pay(p)) return [false, back ? `"It's ${fmt$(p)}. We can hold it."` : `"${fmt$(p)}. It's fresh. You'd know."`];
  kidney.sold = null;
  return [true, `${back ? '"Do you need a bag?" It\'s back in before you can answer.' : 'He knows a man round the back. Twenty minutes, and it\'s in.'} (${fmt$(p)})`];
}
// ---- the save: nothing while you've got it
const kidneySave = () => kidneyGone() ? { sold: kidney.sold } : undefined;
function kidneyLoad(d) { kidney.sold = Number.isInteger(d?.sold) ? d.sold : null; }
