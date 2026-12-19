'use strict';
// Street food (props.js vendors, city-sprites.js drawCart / drawKiosk): carts on real wheels with their kit on top and
// cupboard doors on the vendor's side; the taco kiosk a booth the vendor stands inside, seen through its hatch.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium, firefox } = require('playwright');

const PAGE = pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href;
let browser;
test.before(async () => { browser = await (process.env.CITY_TEST_BROWSER === 'firefox' ? firefox : chromium).launch(); });
test.after(async () => { await browser?.close(); });

async function withPage(fn) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(PAGE);
    await page.evaluate(() => {
      paused = true; tod = 13; env(0); cars.length = 0; people.length = 0;
      // stand `dist` off a vendor's cart, `ang` round from its street side (0: facing it from the street, PI: from behind)
      window.viewCart = (name, ang, dist = 0.5, z = 0.13) => {
        const v = vendors.find(o => o.type.name === name), c = v.oy ? 1 : 0, s = v.oy ? 0 : 1, fs = Math.sign(s * v.ox - c * v.oy) || 1;
        const nx = -s * fs, ny = c * fs, dx = nx * Math.cos(ang) - ny * Math.sin(ang), dy = nx * Math.sin(ang) + ny * Math.cos(ang);
        mode = 'walk'; room = me = null; px = v.x + dx * dist; py = v.y + dy * dist; a = Math.atan2(-dy, -dx); pitch = -0.05;
        freecam = { x: px, y: py, z, yaw: a, pitch }; return v;
      };
      window.cartShot = () => { render(0); return BG.slice(); };
      window.cellDiff = (p, q) => { let n = 0; for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) n++; return n; };
    });
    return await fn(page);
  } finally {
    await page.close();
    assert.deepEqual(errors, []);
  }
}

test('the taco vendor stands inside the kiosk: seen through the hatch from the street, hidden by its back wall from behind', async () => {
  await withPage(async page => {
    const r = await page.evaluate(() => {
      const v = viewCart('TACOS', 0), inside = Math.hypot(v.ox, v.oy) < CART_KIOSK.hw - 0.02;
      const others = vendors.filter(o => !o.type.tall).every(o => Math.hypot(o.ox, o.oy) > 0.1);
      const seen = () => { v.hidden = false; const a = cartShot(); v.hidden = true; const b = cartShot(); v.hidden = false; return cellDiff(a, b); };
      const front = seen(); viewCart('TACOS', Math.PI, 0.5, 0.12); const back = seen();
      return { inside, others, front, back };
    });
    assert.ok(r.inside, 'inside the booth');
    assert.ok(r.others, 'at the other carts, behind them');
    assert.ok(r.front > 40, `seen through the hatch (${r.front} cells)`);
    assert.equal(r.back, 0, 'hidden from behind');
  });
});

test('carts roll on real wheels and carry their kit; the kiosk has none', async () => {
  await withPage(async page => {
    const r = await page.evaluate(() => {
      const count = name => {
        viewCart(name, 0.7, 0.6, 0.16); let wheels = 0, things = 0; const keep = vehicleDrawBox, keepThing = cartThing;
        vehicleDrawBox = (b, shade, isect) => { if (isect === rayWheel && Math.hypot(b.x, b.y) < 1) wheels++; return keep(b, shade, isect); }; // (this cart's wheels: others are in view down the street)
        cartThing = (...args) => { things++; return keepThing(...args); };
        try { render(0); } finally { vehicleDrawBox = keep; cartThing = keepThing; }
        return { wheels, things };
      };
      return { hot: count('HOT DOGS'), coffee: count('COFFEE'), taco: count('TACOS') };
    });
    assert.equal(r.hot.wheels, 4); assert.equal(r.coffee.wheels, 4); // (two axles, a wheel each side)
    assert.ok(r.hot.things >= 2 && r.coffee.things >= 2, 'bottles, an urn and cups on top');
    assert.equal(r.taco.wheels, 0, 'a booth stands on the ground');
    assert.ok(r.taco.things >= 3, 'sauces and cups on its counter');
  });
});

test('the vendor\'s side of a cart is cupboard doors, the street side its name', async () => {
  await withPage(async page => {
    const r = await page.evaluate(() => {
      const count = ang => {
        const v = viewCart('NOODLES', ang, 0.45, 0.07); v.hidden = true; let doors = 0; const keep = cartDoors;
        cartDoors = (...args) => { doors++; return keep(...args); };
        try { render(0); } finally { cartDoors = keep; v.hidden = false; }
        return doors;
      };
      return { back: count(Math.PI), front: count(0) };
    });
    assert.ok(r.back > 50, `doors from behind (${r.back} cells)`);
    assert.equal(r.front, 0, 'none on the street side');
  });
});
