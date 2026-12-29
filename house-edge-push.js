'use strict';
// House Edge: how the coin pusher moves. Nothing here draws or makes a sound; house-edge-pusher.js does that. Everything lies flat, so a
// chip is a disc with a height: x across, y from the back wall towards you, z up. The sides are walls all the way, so everything that goes in comes out over the front.
const Push = (() => {
    const HALF = 104, EDGE = 184, STEP = 16, MOST = 190, GOLD = 3, BALL = 4, KINDS = 7, BOMB = 9, BLAST = 62, FED = [36, 3, 60, 14], CHAIN = 10, REST_UP = 30;       // half the width, where the bed ends, how high the shelf is, then what is which, how many chips between capsules and between towers, with every third one of yours turning gold, how many in a row bring a shower, and how many drops until it can be shaken again
    const size = k => k >= BALL && k < KINDS ? 12 : 11, tall = k => k >= BALL ? 21 : 5, REST = 1.02, lipAt = (t, more = 0) => 62 + more / 2 - Math.cos(t * 1.9) * (19 + more / 2);        // the fuller the bed, the further it reaches, so it can never jam
    // How a new machine is filled, a third of it gold, or the first visit would never end: which, across, down and up, one after another.
    const FULL = [2, -50, 98, 0, 0, -76, 98, 0, 3, 51, 98, 0, 2, 14, 98, 0, 2, 93, 98, 0, 1, -28, 98, 0, 3, 72, 104, 0, 0, -7, 105, 0, 0, -93, 112, 0, 3, 31, 112, 0, 0, -67, 118, 0, 1, -45, 119, 0, 0, 56, 119, 0, 3, 98, 120, 0, 3, 10, 121, 0, 2, -17, 125, 0, 1, 77, 127, 0, 3, 38, 132, 0, 3, -81, 135, 0, 2, -34, 139, 0, 2, -2, 140, 0, 1, 60, 141, 0, 3, -59, 142, 0, 2, 20, 145, 0, 1, 88, 146, 0, 3, -99, 148, 0, 3, 42, 154, 0, 3, -19, 154, 0, 2, -77, 157, 0, 0, -43, 159, 0, 2, 64, 163, 0, 5, 1, 166, 0, 3, 24, 167, 0, 2, 86, 168, 0, 1, -57, 176, 0, 3, -22, 176, 0, 3, 44, 176, 0, 0, -81, 178, 0, 1, -103, 182, 0, 2, 102, 182, 0, 4, 1, 64, 3, 3, 45, 62, 5, 6, -23, 63, 5, 2, 84, 98, 5, 2, 13, 98, 5, 3, -79, 99, 5, 0, 33, 111, 5, 1, 97, 119, 5, 0, -49, 119, 5, 3, 76, 126, 5, 3, -35, 137, 5, 2, 60, 141, 5, 0, 21, 142, 5, 3, -62, 142, 5, 0, -100, 148, 5, 1, 89, 149, 5, 1, -19, 153, 5, 6, 41, 156, 5, 3, -45, 158, 5, 1, 65, 163, 5, 2, -104, 176, 5, 3, -22, 176, 5, 4, -58, 177, 5, 0, 59, 140, 10, 1, -62, 141, 10, 0, -23, 173, 10, 3, 52, 11, 16, 1, 11, 11, 16, 2, -11, 11, 16, 3, 93, 15, 16, 0, -61, 16, 16, 0, -83, 16, 16, 3, 32, 18, 16, 1, 72, 21, 16, 3, -40, 24, 16, 2, 5, 32, 16, 0, -17, 32, 16, 3, 49, 33, 16, 3, -71, 36, 16, 2, -93, 36, 16, 0, 91, 38, 16, 3, 25, 40, 16, 2, 69, 43, 16, 3, -46, 47, 16, 3, 52, 14, 21, 1, 90, 18, 21, 0, -41, 25, 21, 3, 70, 27, 21, 0, -88, 36, 21, 1, 46, 37, 21, 0, -66, 37, 21, 3, 72, 49, 21, 2, -46, 56, 21, 1, 67, 21, 26, 3, -41, 24, 26, 0, 44, 33, 26, 0, -48, 50, 26, 6, 51, 37, 31];
    function create({ random = Math.random, bed = null, fed = 0 } = {}) {
        const m = { t: 0, lip: lipAt(0), more: 0, items: [], events: [], fed }, tell = (what, i, more) => m.events.push({ what, k: i.k, x: i.x, y: i.y, z: i.z, ...more });
        const add = (k, x, y, z) => { const i = { k, x, y, z, vz: 0, kx: 0, ky: 0, dx: 0, dy: 0, r: size(k), h: tall(k), turn: Math.floor(random() * 4) }; m.items.push(i); return i; };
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
                i.px = i.x; i.py = i.y; if (!i.held) continue; if (on) { i.x += on.dx * 0.96; i.y += on.dy * 0.96; } else if (floor === STEP) i.y += slid;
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
