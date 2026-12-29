'use strict';
// House Edge: how the coin pusher moves. Nothing here draws or makes a sound; house-edge-pusher.js does that. Everything lies flat, so a
// chip is a disc with a height: x across, y from the back wall towards you, z up. The sides are walls all the way, so everything that goes in comes out over the front.
const Push = (() => {
    const HALF = 104, EDGE = 184, STEP = 16, MOST = 190, GOLD = 3, BALL = 4, KINDS = 7, BOMB = 9, BLAST = 62, FED = [36, 3, 60, 14], CHAIN = 10, REST_UP = 30;       // half the width, where the bed ends, how high the shelf is, then what is which, how many chips between capsules and between towers, with every third one of yours turning gold, how many in a row bring a shower, and how many drops until it can be shaken again
    const size = k => k >= BALL && k < KINDS ? 12 : 11, tall = k => k >= BALL ? 21 : 5, REST = 1.02, lipAt = (t, more = 0) => 62 + more / 2 - Math.cos(t * 1.9) * (19 + more / 2);        // the fuller the bed, the further it reaches, so it can never jam
    // How a new machine is filled: as one looks that has been played for a while, or the first visit would never end. which, across, down and up, one after another.
    const FULL = [1, 85, 12, 16, 0, -33, 12, 16, 0, -59, 12, 16, 3, 22, 12, 16, 1, 46, 12, 16, 3, 91, 17, 21, 3, -77, 23, 16, 0, 1, 24, 21, 0, 5, 26, 16, 3, 93, 32, 16, 0, -40, 32, 16, 1, 64, 33, 21, 3, -18, 36, 16, 3, -62, 36, 21, 5, 38, 38, 16, 1, 61, 38, 16, 0, -93, 39, 16, 0, 93, 39, 21, 3, -60, 42, 16, 2, 57, 92, 0, 2, -93, 92, 0, 3, -9, 92, 0, 2, -31, 92, 0, 0, 13, 92, 0, 0, 35, 92, 0, 2, -11, 92, 5, 3, -64, 92, 0, 5, 93, 92, 0, 0, -55, 93, 5, 3, 69, 96, 10, 1, 63, 96, 5, 1, 75, 105, 0, 3, -79, 105, 5, 2, -81, 108, 10, 0, -79, 109, 0, 0, -19, 112, 0, 3, -41, 112, 0, 1, 47, 112, 0, 2, 3, 112, 0, 2, 25, 112, 0, 3, 93, 117, 0, 1, -61, 122, 0, 0, -93, 125, 0, 3, 73, 127, 0, 3, -90, 127, 5, 3, 5, 130, 5, 0, 32, 133, 10, 3, 51, 133, 0, 1, -15, 133, 0, 3, 7, 134, 0, 3, 29, 134, 0, 1, -38, 134, 0, 4, -18, 134, 5, 1, 27, 137, 5, 0, 93, 139, 0, 3, -53, 143, 5, 3, -81, 144, 0, 3, -59, 144, 0, 3, 67, 148, 0, 1, -26, 152, 0, 2, -4, 153, 0, 1, 18, 153, 0, 0, 42, 153, 0, 4, 41, 155, 5, 2, 93, 161, 0, 1, -93, 162, 0, 3, -46, 162, 0, 6, -70, 163, 0, 2, 93, 165, 5, 1, 73, 169, 0, 3, 29, 172, 0, 2, -15, 172, 0, 1, 7, 172, 0, 1, 51, 173, 0, 0, 5, 175, 5, 1, 50, 179, 5, 3, -54, 182, 0, 3, 93, 183, 0, 3, -91, 184, 0, 3, 88, 187, 5];
    function create({ random = Math.random, bed = null, fed = 0 } = {}) {
        const m = { t: 0, lip: lipAt(0), more: 0, items: [], events: [], fed }, tell = (what, i, more) => m.events.push({ what, k: i.k, x: i.x, y: i.y, z: i.z, ...more });
        const add = (k, x, y, z) => { const i = { k, x, y, z, vz: 0, kx: 0, ky: 0, dx: 0, dy: 0, r: size(k), h: tall(k), turn: Math.floor(random() * 4), slip: 0.3 + random() * 1.4 }; m.items.push(i); return i; };
        const wide = i => HALF - i.r;
        // A bomb goes off when it lands: everything near it is thrown up and away, mostly towards you.
        const bang = b => { tell('bang', b); for (const i of m.items) { const x = i.x - b.x, y = i.y - b.y, d = Math.hypot(x, y), f = 1 - d / BLAST; if (i === b || f <= 0) continue; i.vz = 60 + 130 * f; i.z += 0.5; i.kx = x / (d || 1) * 90 * f; i.ky = 25 + 75 * f + y / (d || 1) * 30 * f; } };
        function step(dt) {
            const was = m.lip, all = m.items; m.t += dt; all.sort((a, b) => a.y - b.y); m.more += (Math.max(0, Math.min(34, (all.length - 88) * 0.7)) - m.more) * Math.min(1, dt * 0.8); m.lip = lipAt(m.t, m.more); const slid = m.lip - was, ys = all.map(i => i.y), first = y => { let a = 0, b = ys.length; while (a < b) { const c = a + b >> 1; if (ys[c] < y) a = c + 1; else b = c; } return a; };
            for (const i of all) {
                let floor = i.y < m.lip ? STEP : i.y < EDGE ? 0 : -1e9, on = null;
                for (let q = first(i.y - 14); q < all.length && all[q].y < i.y + 14; q++) { const j = all[q], top = j.z + j.h; if (j === i || top > i.z + 2.5 || top <= floor) continue; const a = i.x - j.x, b = i.y - j.y, d = j.r * REST; if (a * a + b * b < d * d) { floor = top; on = j; } }
                i.vz -= 620 * dt; i.z += i.vz * dt; i.x += i.kx * dt; i.y += i.ky * dt; i.on = null; i.held = false;
                if (i.z <= floor) { if (i.vz < -70) tell('land', i, { hard: Math.min(1, -i.vz / 320) }); i.z = floor; i.vz = i.kx = i.ky = 0; i.fresh = false; i.held = true; i.on = on; if (i.k === BOMB) i.lit = true; }
                i.px = i.x; i.py = i.y; if (!i.held) continue; if (on) {
                    // Riding on another: the higher up it is, the less it keeps up. What sits off centre goes on sliding the way it leans, and a tall stack leans easily.
                    const base = i.y < m.lip ? STEP : 0, tier = Math.max(1, Math.min(9, (i.z - base) / 5)), grip = i.k >= BALL ? 0.94 : Math.max(0.45, 0.96 - tier * 0.011 * i.slip), a = i.x - on.x, b = i.y - on.y, d = Math.hypot(a, b), lean = d / on.r - Math.max(0.12, 0.88 - tier * 0.05 * i.slip);
                    const jig = tier > 1.5 && i.k < BALL ? Math.hypot(on.dx, on.dy) * tier * 0.45 : 0; i.x += on.dx * grip + (random() - 0.5) * jig; i.y += on.dy * grip + (random() - 0.5) * jig; if (lean > 0 && i.k < BALL) { const go = Math.min(0.9, lean * (0.4 + tier * 0.1)); i.x += a / d * go; i.y += b / d * go; }
                } else if (floor === STEP) i.y += slid;
            }
            for (const i of all) if (i.lit) bang(i);
            const near = []; for (let a = 0; a < all.length; a++) { const i = all[a]; for (let b = a + 1; b < all.length && ys[b] - ys[a] < 27; b++) { const j = all[b]; if (Math.abs(i.x - j.x) < 27 && i.z + i.h > j.z + 1.2 && j.z + j.h > i.z + 1.2) near.push(i, j); } }
            for (let n = 0; n < 6; n++) {
                for (let q = 0; q < near.length; q += 2) {
                    const i = near[q], j = near[q + 1], x = j.x - i.x, y = j.y - i.y, r = i.r + j.r, s = x * x + y * y; if (s >= r * r) continue; const d = Math.sqrt(s) || 0.01;
                    const e = Math.min(1.5, (r - d) * 0.5) / d, w = i.z > j.z + 2 ? 1.5 : j.z > i.z + 2 ? 0.5 : 1; i.x -= x * e * w; i.y -= y * e * w; j.x += x * e * (2 - w); j.y += y * e * (2 - w);
                }
                for (const i of all) {
                    if (i.y < i.r) i.y = i.r; if (i.z < STEP - 1 && i.z > -2 && i.y < m.lip + i.r) i.y = Math.min(m.lip + i.r, i.y + 0.7);
                    if (Math.abs(i.x) > wide(i)) i.x = Math.sign(i.x) * wide(i);
                }
            }
            for (const i of all) { i.dx = i.x - i.px; i.dy = i.y - i.py; const v = Math.hypot(i.dx, i.dy); if (v > 0.5 && !i.moved) tell('nudge', i); i.moved = v > 0.2; }
            m.items = all.filter(i => { if (i.lit) return false; if (i.z > -5) return true; tell('won', i, { turn: i.turn }); return false; });
        }
        // Every fourteenth is a bomb, and of the rest every third one turns gold: it pays a ticket and does not come back as a token, which is what the machine keeps.
        const next = () => (m.fed + 1) % FED[3] === 0 ? BOMB : (m.fed + 1) % FED[1] === 0 ? GOLD : Math.floor(random() * 3);
        // One of yours goes in at the top. Every so often the machine puts something of its own in after it.
        function drop(x, kind = next()) {
            if (m.items.length >= MOST) return false; const c = Math.max(8 - HALF + 5, Math.min(HALF - 13, x)); add(kind, c, 15 + random() * 5, 66).fresh = true; m.fed++; if (m.fed % FED[2] === 0) tower();
            if (m.fed % FED[0] === 0) add(BALL + Math.floor(random() * 3), (random() - 0.5) * 120, 26, 150); return true;
        }
        // A stack of chips set down on the shelf all at once, to be shoved over. A shower is a few for nothing, one after another. A shake throws everything up and a bit forwards.
        const tower = (x = (random() - 0.5) * 120) => { for (let n = 0; n < 8; n++) add(n > 4 ? GOLD : Math.floor(random() * 3), x + random() * 2 - 1, 34, 90 + n * 5.4); tell('tower', { k: 0, x, y: 34, z: STEP }); };
        const shower = n => { for (let i = 0; i < n; i++) add(GOLD, (random() - 0.5) * 170, 14 + random() * 14, 70 + i * 26).fresh = true; };
        const shake = () => { for (const i of m.items) { const up = i.k >= BALL ? 0.8 : 1; i.vz = (55 + random() * 60 + i.z * 1.4) * up; i.kx = (random() - 0.5) * 110; i.ky = 2 + random() * 34; } };
        const save = () => m.items.filter(i => i.z >= 0 && i.k < KINDS).map(i => [i.k, Math.round(i.x), Math.round(i.y), Math.round(Math.min(i.z, 60))]);
        if (bed && bed.length) for (const [k, x, y, z] of bed) add(k, x, y, z);
        else for (let n = 0; n < FULL.length; n += 4) add(...FULL.slice(n, n + 4));
        return Object.assign(m, { step, next, drop, shake, shower, tower, save });
    }
    // A bed out of storage: only what could really be lying there.
    const bedOf = list => Array.isArray(list) && list.length <= MOST + 10 ? list.filter(i => Array.isArray(i) && i.length === 4 && i.every(Number.isInteger) && i[0] >= 0 && i[0] < KINDS && Math.abs(i[1]) <= HALF + 12 && i[2] >= 0 && i[2] <= EDGE + 12 && i[3] >= 0 && i[3] <= 60).map(i => i.slice()) : [];
    return { create, bedOf, CHAIN, REST_UP, HALF, EDGE, STEP, MOST, GOLD, BALL, BOMB, KINDS, size, tall };
})();
