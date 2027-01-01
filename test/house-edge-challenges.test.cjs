'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = name => fs.readFileSync(path.join(__dirname, '../' + name), 'utf8');
function screens(ids, reduced = false) {
  const element = () => ({ style: {}, children: [], textContent: '', append(...nodes) { this.children.push(...nodes); }, replaceChildren(...nodes) { this.children = nodes; }, setAttribute() {}, addEventListener() {} });
  const dom = { say: element(), pockets: element(), do: element() };
  const quiet = () => {};
  const c = vm.createContext({
    W: 393, HH: 852, now: 0, PACK: 32, DECK_CELL: 100, BACK: 200, myBack: 201,
    mode: 'over', leave: null, shown: [], pack: null, pile: null, hover: [-999, -999],
    calm: { matches: reduced }, SHINE: ['gold','blue','green','red','white'],
    document: { createElement: element }, $: id => dom[id],
    clamp: (x, a, b) => Math.max(a, Math.min(b, x)), underSign: () => 190,
    title: x => x.toLowerCase(), qx: x => x, qy: x => x, qm: (x, y) => [x, y],
    tone: quiet, hiss: quiet, buzz: quiet, screenBurst: () => { c.bursts++; }, bursts: 0,
    say: (...words) => { c.words = words; dom.say.replaceChildren(); },
    buttons: (...list) => { c.actions = list; },
    layButtons: list => { dom.pockets.replaceChildren(...list); },
    keep: fn => fn(c.book), end: () => { c.mode = 'over'; c.resultActions(false); }, basement: quiet,
    charmOf: id => c.H.CHARMS.find(it => it.id === id),
    charmCell: id => 60 + c.H.CHARMS.findIndex(it => it.id === id)
  });
  dom.do.getBoundingClientRect = () => ({ top: c.HH - (c.actions.length > 3 ? 110 : 58) });      // a fourth button starts a second row on a phone
  vm.runInContext(src('house-edge.js'), c);
  c.H = vm.runInContext('HouseEdge', c);
  c.book = c.H.book(JSON.stringify({ v: 1, met: ids, tickets: 10, shown: true }));
  c.g = c.H.create(); c.g.earned = 0; c.g.news = [];
  for (const name of ['house-edge-board.js', 'house-edge-dares.js', 'house-edge-end.js']) vm.runInContext(src(name), c);
  return { c, dom, click: label => { const item = c.actions.find(it => it[0].startsWith(label)); assert.ok(item, label); item[1](); }, labels: () => c.actions.map(it => it[0]) };
}

test('results point to the challenge board and never claim rewards directly', () => {
  const { c, dom, click, labels } = screens(['MERGE', 'BET', 'ROLL', 'THREAD', 'CLEAN', 'WIN']);
  c.resultActions(false);
  assert.deepEqual(labels(), ['Challenges (6 ready)', 'Main menu']);
  c.collectAll(); assert.equal(c.book.met.length, 6, 'cannot claim away from the board');
  click('Challenges'); assert.equal(c.mode, 'dares'); assert.equal(c.book.met.length, 6);
  click('Collect all'); assert.equal(c.mode, 'board'); assert.equal(c.book.met.length, 0);
  assert.equal(c.book.tickets, 25); assert.ok(c.book.deckNews.includes('GLASS'));
  const items = vm.runInContext('board.items', c);
  assert.equal(items.length, 4, 'all non-ticket unlocks appear together');
  assert.deepEqual(Array.from(items, item => item.note), ['Card', 'Charm', 'Deck', 'Card back']);
  assert.ok(items.every((it, i) => it.reward && it.in > 0 && (!i || it.in > items[i - 1].in)), 'stagger the reveals');
  assert.match(c.words[1], /\+15 tickets/);
  c.boardCards((x, y, depth, card) => assert.equal(card.back, c.myBack, 'hide charms until their flip'), 0);
  for (let i = 0; i < 100; i++) c.boardCards(() => {}, 1 / 60);
  assert.ok(items.every(it => it.in === 0));
  assert.equal(c.bursts, 5, 'one celebration, then one burst for each reveal');
  c.collectAll(); assert.equal(c.book.tickets, 25, 'one payout only');
  click('Done'); assert.equal(c.mode, 'over'); assert.equal(dom.pockets.children.length, 0);
  assert.deepEqual(labels(), ['Main menu'], 'the notice disappears after claiming');
});

test('ticket-only rewards are collected on the board, and reduced motion skips the flips', () => {
  const tickets = screens(['MERGE'], true);
  tickets.c.resultActions(false); tickets.click('Challenges'); tickets.click('Collect all');
  assert.equal(tickets.c.mode, 'dares'); assert.equal(tickets.c.book.tickets, 15);
  assert.match(tickets.c.words[1], /\+5 tickets/);
  assert.deepEqual(tickets.labels(), ['Done']);
  tickets.click('Done'); assert.deepEqual(tickets.labels(), ['Main menu']);

  const cards = screens(['ROLL', 'CLEAN'], true);
  cards.c.resultActions(false); cards.click('Challenges'); cards.click('Collect all');
  assert.ok(vm.runInContext('board.items.every(it => it.in === 0)', cards.c));
  assert.equal(cards.c.bursts, 0);
});

test('a large collection still shows every unlock with a bounded reveal time', () => {
  const { c, click } = screens([]);
  c.book.met = Array.from(c.H.DARES, d => d.id);
  const unlockCount = c.H.DARES.filter(d => !d.tickets).length;
  const tickets = c.H.DARES.reduce((sum, d) => sum + (d.tickets || 0), 0);
  c.resultActions(false); click('Challenges'); click('Collect all');
  const items = vm.runInContext('board.items', c);
  assert.equal(items.length, unlockCount);
  assert.equal(c.book.tickets, 10 + tickets);
  assert.ok(Math.max(...items.map(it => it.in)) <= 1.34, 'no long reveal chain');
  for (const [W, HH] of [[320, 568], [667, 375], [1280, 720]]) {
    Object.assign(c, { W, HH });
    for (let i = 0; i < items.length; i++) {
      const [x, y, h] = c.boardAt(i);
      assert.ok(h > 0 && x - h * 0.36 >= 0 && x + h * 0.36 <= W && y - h / 2 >= 0 && y + h / 2 <= HH, 'all rewards fit');
    }
  }
});

test('challenges stay clear of the buttons on every page, with or without one to collect', () => {
  for (const ids of [['MERGE'], []]) for (const [W, HH] of [[320, 568], [375, 667], [393, 852]]) {
    const { c, dom, click } = screens(ids); Object.assign(c, { W, HH }); c.openDares(() => {});
    const pages = vm.runInContext('dareGrid().pages', c); assert.ok(pages > 1);
    for (let i = 0; i < pages; i++, click('More')) for (const slip of dom.pockets.children) { const top = parseFloat(slip.style.cssText.match(/top:([\d.]+)px/)[1]), tall = parseFloat(slip.style.cssText.match(/height:([\d.]+)px/)[1]); assert.ok(top + tall <= dom.do.getBoundingClientRect().top, `${W}x${HH} page ${i + 1}`); }
  }
});
