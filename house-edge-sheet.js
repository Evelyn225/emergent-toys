'use strict';
// House Edge: the dust sheets in the back room. Real cloth, worked out in three dimensions and seen from the front: it lies over the
// shape of what is under it, slides when you pull it, and hangs from your fingers. Shares its names with house-edge.html.
// What a sheet lies on: rounded boxes, as middle x, top, half width, height, half depth, corner.
const BODY = {
    BELL: [[0, -56, 28, 56, 20, 16]], LAMP: [[0, -101, 40, 28, 24, 10], [0, -76, 9, 76, 9, 4]], RADIO: [[0, -70, 47, 70, 18, 6]], CRADLE: [[0, -101, 46, 101, 20, 4]],
    BOBBLE: [[0, -92, 21, 48, 19, 18], [0, -42, 23, 42, 15, 8]], PUSHER: [[0, -112, 44, 112, 20, 3]]
};
const LINEN = ['#4a4064', '#6f6489', '#9a8fae', '#c4bacd', '#e6dfe6', '#fbf7f2'], GRID = 9.5, YAW = 0.24, draped = {};
// The coin pusher is far bigger than a toy, so its sheet is worked out small and drawn large: more shades to a square, and a thinner line.
function sheetOver(i, { id = H.TOYS[i].id, fine = 1, line = 2.6, sharp = 2, tug = 34, reveal = () => room.reveal(i) } = {}) {
    const body = BODY[id], top = Math.min(...body.map(b => b[1])), x0 = Math.min(...body.map(b => b[0] - b[2])), x1 = Math.max(...body.map(b => b[0] + b[2])), mid = (x0 + x1) / 2, hw = (x1 - x0) / 2, hd = Math.max(...body.map(b => b[4])), drop = -top * 0.72;
    const C = Math.round((hw + drop) * 2 / GRID) + 1, R = Math.round((hd + drop) * 2 / GRID) + 1, N = C * R, P = new Float32Array(N * 3), Q = new Float32Array(N * 3), home = new Float32Array(N * 3), pairs = [];
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
        const n = r * C + c, a = (c - (C - 1) / 2) * GRID, b = (r - (R - 1) / 2) * GRID, da = Math.max(0, Math.abs(a) - hw), db = Math.max(0, Math.abs(b) - hd); P[n * 3] = mid + Math.sign(a) * (Math.min(Math.abs(a), hw) + da * 0.2); P[n * 3 + 1] = Math.min(-1, top - 1 + Math.max(da, db) * 0.96); P[n * 3 + 2] = Math.sign(b) * (Math.min(Math.abs(b), hd) + db * 0.2) + Math.sin(c * 1.3 + i) * (db ? 2 : 0);
        // Threads run both ways and across. Every other point is held a little apart too, or it would crease like paper.
        for (const [dc, dr, k] of [[1, 0, 1], [0, 1, 1], [1, 1, 0.35], [-1, 1, 0.35], [2, 0, 0.12], [0, 2, 0.12]]) if (c + dc >= 0 && c + dc < C && r + dr < R) pairs.push(n, n + dc + dr * C, GRID * Math.hypot(dc, dr), k);
    }
    Q.set(P); const L = pairs.length / 4, A = new Uint16Array(L), B = new Uint16Array(L), D = new Float32Array(L), K = new Float32Array(L); for (let n = 0; n < L; n++) { A[n] = pairs[n * 4]; B[n] = pairs[n * 4 + 1]; D[n] = pairs[n * 4 + 2]; K[n] = pairs[n * 4 + 3]; }
    let held = -1, still = 0, picture = null, gone = 0, start = null, whisk = -1, body1 = 1, odd = false, swing = [0, 0];
    const push = n => {
        const j = n * 3;
        if (body1 > 0) for (const [bx, by, w, h, d, r] of body) {
            const s = body1, hx = w * s - r * s, hy = h / 2 * s - r * s, hz = d * s - r * s, dx = P[j] - bx, dy = P[j + 1] - by - h / 2, dz = P[j + 2], qx = Math.abs(dx) - hx, qy = Math.abs(dy) - hy, qz = Math.abs(dz) - hz, ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0), l = Math.hypot(ox, oy, oz), out = l + Math.min(Math.max(qx, qy, qz), 0) - r * s - 1; if (out >= 0) continue;
            if (l > 0) { const f = -out / l; P[j] += Math.sign(dx) * ox * f; P[j + 1] += Math.sign(dy) * oy * f; P[j + 2] += Math.sign(dz) * oz * f; } else if (qy > qx && qy > qz) P[j + 1] += Math.sign(dy) * -out; else if (qx > qz) P[j] += Math.sign(dx) * -out; else P[j + 2] += Math.sign(dz) * -out;
            const rub = it.off ? 0.02 : 0.3; Q[j] += (P[j] - Q[j]) * rub; Q[j + 1] += (P[j + 1] - Q[j + 1]) * rub; Q[j + 2] += (P[j + 2] - Q[j + 2]) * rub;
        }
        if (!it.off && P[j + 1] > -0.5) { P[j + 1] = -0.5; Q[j] += (P[j] - Q[j]) * 0.5; Q[j + 2] += (P[j + 2] - Q[j + 2]) * 0.5; }
    };
    function move(dt, rounds) {
        const g = 1000 * dt * dt, air = it.off ? 0.984 : 0.95; if (it.off) { gone += dt; body1 = Math.max(0, 1 - Math.max(0, gone - 0.12) / 0.3); }
        for (let n = 0; n < N * 3; n += 3) { for (let k = 0; k < 3; k++) { const v = clamp((P[n + k] - Q[n + k]) * air, -16, 16); Q[n + k] = P[n + k]; P[n + k] += v; } P[n + 1] += g; if (it.off) P[n + 2] += dt * 40; else if (held < 0) { P[n] += (home[n] - P[n]) * 0.012; P[n + 2] += (home[n + 2] - P[n + 2]) * 0.012; } }
        for (let s = 0; s < rounds; s++) {
            for (let l = 0; l < L; l++) { const a = A[l] * 3, b = B[l] * 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.01, e = (d - D[l]) / d * 0.5 * K[l]; P[a] += dx * e; P[a + 1] += dy * e; P[a + 2] += dz * e; P[b] -= dx * e; P[b + 1] -= dy * e; P[b + 2] -= dz * e; }
            if (held >= 0) { const [x, y, z] = goal(); for (const [n, k] of grip) { const j = n * 3; P[j] += (x + start[n * 3] - start[held * 3] - P[j]) * k; P[j + 1] += (y + start[n * 3 + 1] - start[held * 3 + 1] - P[j + 1]) * k; P[j + 2] += (z + start[n * 3 + 2] - start[held * 3 + 2] - P[j + 2]) * k; } }
            for (let n = 0; n < N; n++) push(n);
        }
    }
    // Your fingers take hold of a small patch, not one thread.
    let grip = []; const take = n => { held = n; start = P.slice(); grip = []; for (let m = 0; m < N; m++) { const d = Math.hypot(P[m * 3] - P[n * 3], P[m * 3 + 1] - P[n * 3 + 1], P[m * 3 + 2] - P[n * 3 + 2]); if (d < GRID * 1.5) grip.push([m, m === n ? 1 : 0.55]); } still = 0; };
    const goal = () => { const sx = start[held * 3], sy = start[held * 3 + 1], sz = start[held * 3 + 2], dx = it.to[0] - swing[0], dy = it.to[1] - swing[1], far = Math.hypot(dx, dy) || 1, k = it.loose ? 1 : 24 * (1 - Math.exp(-far / 24)) / far; return [sx + dx * k, Math.min(sy + dy * k, it.off ? 999 : -1), sz + Math.min(26, far * k * 0.5)]; };
    const seen = n => [P[n * 3], P[n * 3 + 1] + P[n * 3 + 2] * YAW];
    const it = {
        loose: false, off: false, to: [0, 0], done: false,
        step(dt) {
            if (id === 'PUSHER' && this.off) { gone += dt; if (gone > 0.34) this.done = true; return; }
            if (whisk >= 0) { whisk += dt; const e = clamp(whisk / 0.5, 0, 1); this.to = [swing[0] + 150 * e * e, swing[1] - 62 * Math.sin(e * 2.4)]; if (!this.off && whisk > 0.16) this.free(); if (e >= 1) { whisk = -1; held = -1; } }
            if (still > 12 && held < 0 || (odd = !odd)) return; move(dt * 2, 6); let most = 0; for (let n = 0; n < N * 3; n += 7) most = Math.max(most, Math.abs(P[n] - Q[n])); still = most < 0.07 && held < 0 && !this.off ? still + 1 : 0; picture = null;
            if (this.off && held < 0) { let high = 1e9; for (let n = 1; n < N * 3; n += 3) high = Math.min(high, P[n]); if (high > 330 || gone > 6) this.done = true; }
        },
        draw(c) {
            if (id === 'PUSHER' && this.off) { const k = Math.min(1, gone / 0.34); c.save(); c.translate(155 * k * k, -48 * Math.sin(k * Math.PI) + 38 * k * k); c.rotate(k * 0.25); c.globalAlpha = 1 - k; drawCloth(c, 1); c.restore(); return; }
            if (!this.off) under(c, 47); if (still > 12 && !this.off) { if (!picture) { const k = document.createElement('canvas'); k.width = 240 * sharp; k.height = 165 * sharp; const p = k.getContext('2d'); p.scale(sharp, sharp); p.translate(120, 130); drawCloth(p, Math.max(2, fine)); picture = k; } c.drawImage(picture, -120, -130, 240, 165); return; } drawCloth(c, fine);
        },
        down(x, y) { let best = -1, d = 1e9; for (let n = 0; n < N; n++) { const [a, b] = seen(n), e = Math.hypot(a - x, b - y); if (e < 20 && e - P[n * 3 + 2] * 0.25 < d) { d = e - P[n * 3 + 2] * 0.25; best = n; } } if (best < 0) return false; whisk = -1; take(best); this.to = swing = [x, y]; hiss(600, 1100, 0.09, 0.4, 0.7); buzz(4); return true; },
        move(x, y) { this.to = [x, y]; if (often('cloth', 0.09)) hiss(rand(500, 900), 900, 0.08, 0.16, 0.7); if (this.loose && !this.off && Math.hypot(x - swing[0], y - swing[1]) > tug) this.free(); },
        up() { held = -1; still = 0; },
        free() { this.off = true; still = 0; hiss(500, 2600, 0.38, 0.9, 0.6); hiss(300, 900, 0.5, 0.6, 0.5, 'lowpass', 0.05); buzz([20, 10, 30]); reveal(); },
        pull() { if (this.off || whisk >= 0) return; if (id === 'PUSHER') { this.free(); return; } this.loose = true; let best = 0, d = 1e9; for (let n = 0; n < N; n++) { const e = Math.hypot(P[n * 3] - x1 * 0.5, P[n * 3 + 1] - top, P[n * 3 + 2] - hd); if (e < d) { d = e; best = n; } } take(best); swing = [0, 0]; this.to = [0, 0]; whisk = 0; }
    };
    const tone = new Float32Array(N), quads = Array.from({ length: (C - 1) * (R - 1) }, (_, n) => { const r = Math.floor(n / (C - 1)); return r * C + n % (C - 1); }), near = new Float32Array(N);
    function drawCloth(c, fine) {
        for (let r = 0; r < R; r++) for (let k = 0; k < C; k++) {
            const n = r * C + k, a = (r * C + Math.max(0, k - 1)) * 3, b = (r * C + Math.min(C - 1, k + 1)) * 3, d = (Math.max(0, r - 1) * C + k) * 3, e = (Math.min(R - 1, r + 1) * C + k) * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[e] - P[d], vy = P[e + 1] - P[d + 1], vz = P[e + 2] - P[d + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; if (z < 0 || Math.abs(z) < l * 0.05 && y > 0) { x = -x; y = -y; z = -z; }
            tone[n] = clamp(2.55 + (x * -1.5 + y * -1.35 + z * 0.55) / l * 1.35 + P[n * 3 + 1] * -0.004, 0, 5.4); near[n] = P[n * 3 + 2];
        }
        quads.sort((a, b) => near[a] + near[a + 1] + near[a + C] + near[a + C + 1] - near[b] - near[b + 1] - near[b + C] - near[b + C + 1]);
        const path = (...p) => { c.beginPath(); for (let n = 0; n < p.length; n += 2) c.lineTo(p[n], p[n + 1]); c.closePath(); }, sx = n => P[n * 3], sy = n => P[n * 3 + 1] + P[n * 3 + 2] * YAW;
        c.save(); c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = '#1a0d18'; c.lineWidth = line; c.beginPath(); for (const a of quads) { c.moveTo(sx(a), sy(a)); c.lineTo(sx(a + 1), sy(a + 1)); c.lineTo(sx(a + C + 1), sy(a + C + 1)); c.lineTo(sx(a + C), sy(a + C)); c.closePath(); } c.stroke();
        c.lineWidth = 0.7;
        for (const a of quads) {
            const b = a + 1, d = a + C + 1, e = a + C, r = Math.floor(a / C), k = a % C, hem = r === 1 || r === R - 3 || k === 1 || k === C - 3, at = (u, v, f) => (f(a) * (1 - u) + f(b) * u) * (1 - v) + (f(e) * (1 - u) + f(d) * u) * v;
            for (let p = 0; p < fine; p++) for (let q = 0; q < fine; q++) { const u = p / fine, v = q / fine, w = 1 / fine, t = Math.floor(at(u + w / 2, v + w / 2, n => tone[n])); c.fillStyle = c.strokeStyle = hem ? ['#3a3a78', '#4a55a0', '#5f74c0', '#7f98d8', '#a4bcec', '#c4d6f8'][t] : LINEN[t]; path(at(u, v, sx), at(u, v, sy), at(u + w, v, sx), at(u + w, v, sy), at(u + w, v + w, sx), at(u + w, v + w, sy), at(u, v + w, sx), at(u, v + w, sy)); c.fill(); c.stroke(); }
        } c.restore();
    }
    // The first time it is laid out it settles before anyone sees it.
    if (draped[id]) P.set(draped[id]); else { home.set(P); for (let n = 0; n < 44; n++) move(1 / 60, 4); draped[id] = P.slice(); } home.set(P); Q.set(P); still = 99; return it;
}
