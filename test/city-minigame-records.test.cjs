'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');

test('every minigame says how to play, and what it asks for is really a control', () => {
  const { ev } = loadCity();
  const ids = JSON.parse(ev("JSON.stringify(Object.keys(GAMES).filter(id => id !== 'lapdance'))"));
  const guide = JSON.parse(ev('JSON.stringify(GAME_GUIDE)'));
  for (const id of ids) {
    const g = guide[id];
    assert.ok(g && g.goal && g.pays && g.tip && g.keys.length, id);
    for (const [key] of g.keys) assert.match(key, /^(HOLD )?(SPACE|ARROWS|LEFT\/RIGHT|UP\/DOWN|UP|DOWN|LEFT|RIGHT|E)$/, `${id}: ${key}`);
  }
});

test('snake: two quick turns both happen', () => {
  const { ev } = loadCity();
  ev('var g = GAMES.snake(() => 0.9), h0 = JSON.stringify(g.body()[0]); g.step(0.001, { upP: 1 }); g.step(0.001, { leftP: 1 }); for (let i = 0; i < 40; i++) g.step(1 / 60, {})');
  const [x0, y0] = JSON.parse(ev('h0')), [x, y] = JSON.parse(ev('JSON.stringify(g.body()[0])'));
  assert.ok(x < x0 && y === y0 - 1, `from ${x0},${y0} to ${x},${y}`);
});

test('clocking off the gardens at once pays next to nothing', () => {
  const { ev } = loadCity();
  assert.ok(ev('var g = GAMES.garden(); g.step(1, {}); g.reward()') < 0.5);
});

test('the crane: lining it up matters, and even a good drop is no certainty', () => {
  const { ev } = loadCity();
  const wins = off => ev(`(() => { let n = 0; for (let i = 0; i < 300; i++) { const g = GAMES.crane(), p = g.state().pile[1].x + ${off};
    for (let k = 0; k < 3000 && !g.over; k++) { const s = g.state(), d = p - s.cx; g.step(1 / 60, s.state === 'aim' ? Math.abs(d) < 0.1 ? { actP: 1 } : { right: d > 0, left: d < 0 } : {}); } if (g.prize) n++; } return n / 300; })()`);
  const good = wins(0), bad = wins(1);
  assert.ok(good > 0.5 && good < 0.85, `square: ${good}`); assert.ok(bad < good / 2, `off by one: ${bad}`);
});

test('pong: a rally always ends, even against the best of them', () => {
  const { ev } = loadCity();
  assert.ok(ev(`(() => { const g = GAMES.pong(Math.random, '', { level: 9 }); let t = 0; while (!g.over && t < 900) { const s = g.state(); g.step(1 / 60, { up: s.ball.y < s.you - 0.5, down: s.ball.y > s.you + 0.5 }); t += 1 / 60; } return g.over; })()`));
});

test('records: a shift by its pay, a game by its score; you go on the board where you belong', () => {
  const { ev } = loadCity();
  ev("var g = { id: 'snake', score: 30, reward: () => 60 }; var r1 = recordGame(g, 'arcade'); g.score = 20; var r2 = recordGame(g, 'arcade')");
  assert.deepEqual(JSON.parse(ev('JSON.stringify([r1, r2])')), [{ best: 30, isNew: true, first: true }, { best: 30, isNew: false, first: false }]);
  assert.deepEqual(JSON.parse(ev("JSON.stringify(scoreBoard('snake').map(r => r[0]))")), ['EVE', 'YOU', 'MOX']);
  assert.equal(ev("recordGame({ id: 'serve', score: 3, reward: () => 41.5 }, 'shift').best"), 41.5);
  assert.equal(ev("recordGame({ id: 'slots', score: 0, reward: () => 0 }, 'casino')"), null);
});
