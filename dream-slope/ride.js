// How the board rides. Plain numbers in, plain numbers out, so it can be tested without a screen.
// It is meant to flow: the board turns first and your weight follows, small bumps are soaked up, jumps hang, landings
// are taken the way you were pointing (backwards too), and whatever you hit goes flying: it costs you speed and never your line.
// Only what is part of the mountain, cliffs, streets, a cathedral, stands its ground, and you slide along that.
import { MALL_X, plazaAt, plazaFloor, plazaLine, APPROACH, plazaRail, sideRail, ground as height, below, hill, tram, aside, siding, vault, WIDE, FORK, centre, heading, halfWidth, kicker, base, railAt, rail, railTop, flume, PIPE, powder, CELL, slides, nave, indoors, yarn, streetAt, FRONT, BACK, WALL, SPLAY, lump } from './path.js';
import { clamp, damp, smooth } from './util.js';
import { STREET, COLUMN } from './room.js';
import { CUP, along, ARC, RIM, EDGE, rimAt } from './ways.js';
import { outOf } from './doors.js';
import { byway, leap, mid, wayTurn, wayX, within } from './byways.js';
import { banked, edge, landing, lipOf, PIPE as HALF } from './forms.js';
import { top, half, verge, FIN, LONG_, RAIL_ } from './tramway.js';
import { FALL } from './ways.js';
import { stoop } from './stoop.js';
import { Log, HARD, NEAR, EXTRAS } from './tricks.js';
import { Spill, spills, SLIGHT } from './tumble.js';

const PI = Math.PI, near = (a, q) => a - Math.round(a / q) * q; // how far a is from a whole number of q
const STEP = .35; // how much higher than you the edge of a roof can be for you still to get your board on to it from beside it
const STEEP = 1.5; // a hill is for riding up, however slowly; only something steeper than this is a wall
export const TOP = 50, GRAVITY = 9.8;
const TOSS = 2.5; // how much faster you come down than usual when it was only a dip that threw you
const CLOSE = 3.2; // seconds between two dips of a slide for them to be one after another
const PULL = 7; // the most that the help on to a slide adds to that
// Turning round on the brakes. Angles of the board to the way you are going, left of it more than nothing, in radians
export const BRAKE = {
  across: 1.32, // how far across the hill the brakes put it
  over: 1.68, // past here you have turned round: let go and it comes the rest of the way. Before it, it goes back
  rest: .87, // how far short of all the way round it waits, still braking, while you hold on
  push: .3, // how far over the stick, the phone or your finger has to be to mean it
  pace: 3.1, // how fast you bring it round, and
  back: 2.2, // how many times that when you change your mind, or start from the other edge: either way round is as quick from wherever the board is
  look: 4.5, // how fast you come round after it
  line: .25, grip: .5, // how much you still steer, and still slow down, while it is coming round
};
const DOWN = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, pitch: 0, boost: 0 }; // what your hands do while you are on your back
const aloft = t => { const f = flume(t); if (f) return f; const r = rail(t); return r?.wide ? r : null; }; // a slide or a duct: something you jump up on to

// what things are made of, for running into: half sizes across and through, rounding, height, all times the thing's own size.
// soft ones get out of the way
const SHAPE = { pine: [0, 0, .32, 8], rock: [0, 0, .80, 1.05], crag: [4.3, 1.9, .5, 13], gate: [2.1, .8, .15, 12], torii: [0, 0, .3, 9], lamp: [0, 0, .16, 5], flood: [0, 0, .62, 18], neon: [.62, .07, .05, 4.5], vending: [.52, .37, .02, 1.9], phone: [.5, .5, .02, 2.4], stake: [.02, .02, .04, 2.2], plank: [.9, .02, .03, .56], who: [0, 0, .3, 1.75, 1], chair: [.2, .2, .03, .95, 1] };
// what gives way when you ride into it, and how much of your speed is left afterwards if you hit it square on
const GIVES = { who: .82, chair: .9, pine: .5, rock: .5, gate: .42, lamp: .72, flood: .62, flag: .8, neon: .72, stake: .74, plank: .74, vending: .58, phone: .6, torii: .6 };
const BODY = .32, TALL = 1.7; // you
export function touching(o, x, t, y) { // how far into it you are and which way is out, or null
  const [hx, hz, r, h] = o.shape || SHAPE[o.kind] || SHAPE[o.kind.replace(/\d+$/, '')] || [0, 0, o.rad, 2.2], s = o.s, dx = x - o.x, dt = t - o.t, R = r * s + BODY, far = Math.hypot(hx, hz) * s + R; if (dx * dx + dt * dt > far * far || y > o.y + h * (o.sy ?? s) || y + 1.6 < o.y) return null;
  if (o.away) { const [u, v] = o.away, d = hz * s + R - dx * u - dt * v; return d > 0 && d < 6 && Math.abs(dx * v - dt * u) < hx * s + R ? { depth: Math.min(d, .5), nx: u, nt: v } : null; } // the foot of the ledge: whatever part of it you are in, out is towards the run
  const c = Math.cos(o.ry || 0), n = Math.sin(o.ry || 0), a = dx * c + dt * n, b = dx * n - dt * c, ex = Math.abs(a) - hx * s, ez = Math.abs(b) - hz * s; let na, nb, d;
  if (ex > 0 || ez > 0) { const u = Math.max(ex, 0), v = Math.max(ez, 0); d = Math.hypot(u, v); na = u / d * Math.sign(a); nb = v / d * Math.sign(b); } else if (ex > ez) { d = ex; na = Math.sign(a) || 1; nb = 0; } else { d = ez; na = 0; nb = Math.sign(b) || 1; }
  return d < R ? { depth: R - d, nx: na * c + nb * n, nt: na * n - nb * c } : null;
}

export const inside = (b, x, t, y, more = 0) => { const e = b.e, q = b.s * b.s, H = b.kind === 'v' ? COLUMN : STREET, dx = x - b.x, dy = y - b.y, dt = t - b.t; return [0, 1, 2].every(a => Math.abs(dx * e[a * 4] + dy * e[a * 4 + 1] - dt * e[a * 4 + 2]) / q < H[a] + more / b.s); };

export class Ride {
  solid = null; idle = 0; tries = 0; brushed = 0; fifty = false;
  // landing: whether your spins and flips are finished for you, on to the nearest good way to come down. Without it you come down as you are, and badly is a fall (tumble.js).
  // excused: you ran into something on the way, so this one is finished for you whatever you have set. spill: the fall you are in the middle of
  landing = true; excused = 0; spill = null;
  fell = false; // gone over the edge: nothing counts, not even what you do on the way back in, until you are on the snow again
  log = new Log(); // what you are in the middle of doing, so that it can be named
  // side: which way across the brakes have the board, and how far. skew: how far across it is. lag: how far you have yet to come round after it. twist: the board from where you
  // face. came: which way you have just turned round, until you let go. meant: riding backwards because you turned round that way yourself. busy: how much of you is taken up by turning
  side = BRAKE.across; sideV = 0; skew = 0; lag = 0; lagV = 0; twist = 0; came = 0; meant = 0; busy = 0;
  constructor(t) {
    Object.assign(this, { assist: true, bail: null, x: centre(t), t, y: 0, v: 14, vy: 0, th: heading(t), dir: heading(t), lean: 0, air: 0, spin: 0, spinV: 0, flip: 0, flipV: 0, askS: 0, askF: 0, spun: 0, flipped: 0, crouch: 0, load: 0, hit: 0, shake: 0, white: 1, dream: 0, grind: 0, grab: 0, held: 0,
      boost: .35, boosting: 0, score: 0, combo: 0, chain: 0, pending: 0, safe: 0, late: 9, early: 9, armed: 0, face: 0, yaw: 0, wasD: 0, skid: 0, skidV: 0, duck: 0, stoop: 0, loose: 0, off: 0, sink: 0, edge: 0, soft: 0, within: 0, stay: 0, knocks: 0, lost: 0, jolt: 0, joltV: 0, backT: 0, backTo: 0, lately: 0, hops: 0, lofted: 0, across: 0, acrossV: 0, tip: 0, flat: 1, rim: 0, edged: 0, again: 0, reach: 0, steer: 0, help: 1, roof: null, under: null, beside: 0, by: null, gone: null, tram: null, gate: null }); // face: half a turn when you are riding backwards. across: where you are across a slide, as an angle round it; tip: how much of that you lean with; rim: the edge of it you are grinding along, -1 or 1
    this.y = height(this.x, t); this.on = () => {}; this.lip = 0;
  }
  // input: l r u d jump pop axis boost, each 0..1. auto rides by itself. hits are obstacles, arches things to go through, solids lengths of street
  step(dt, input, { auto = false, clock = 0, hits = [], arches = [], solids = [], mirror = false } = {}) {
    const S = this, ox = S.x, ot = S.t, oy = S.y; if (S.spill) { input.pop = 0; input = { ...DOWN, ...S.spill.rising ? { l: input.l, r: input.r, axis: input.axis } : null }; } below(S.under || S.nigh); let s = clamp(input.r - input.l + input.axis, -1, 1);
    if (auto && !S.air) { const w = centre(S.t + 13) + 1.7 * Math.sin(S.t * .052) * smooth(0, 60, S.t); s = clamp((heading(S.t + 7) + Math.atan((w - S.x - (centre(S.t + 13) - centre(S.t))) / 15) - S.th) * 2.6, -1, 1); }
    // Keep the attract-mode rider in the arcade if already on the detour.
    // Manual steering never receives a correction towards either route.
    if (auto && !S.air && S.x > centre(S.t) + 7) {
      const mall = plazaAt(S.t, APPROACH);
      if (mall && S.x > centre(S.t) + plazaLine(mall.q) * .5) {
        const ahead = 13;
        const target = centre(S.t + ahead) + plazaLine(mall.q + ahead);
        s = clamp((Math.atan((target - S.x) / ahead) - S.th) * 4, -1, 1);
      }
    }
    if (auto && !S.air && within(S.x, S.t)) s = clamp((Math.atan((wayX(S.t + 13) - S.x) / 13) - S.th) * 4, -1, 1); // and whoever let go of it in the gorge goes on down the gorge
    if (S.face && !S.air) { if (mirror) s = -s; if (auto) { S.face = 0; S.on('revert'); } }
    { const w = auto ? 11 : 19, d = S.lean - s, q = ((S.leanV || 0) + w * d) * dt, e = Math.exp(-w * dt); S.leanV = (S.leanV - w * q) * e || 0; S.lean = s + (d + q) * e; } /* your weight goes over and arrives; it never starts at once */ S.safe -= dt; if (S.graze > 0) { S.graze -= dt; if (!S.air && Math.abs(s) < .3) S.th += (S.grain - S.th) * (1 - Math.exp(-8 * dt)); } /* off a wall with another across from it, and not steering: you straighten up along them */ S.late += dt; S.early += dt;
    if (!S.air) S.eyeCatchup = damp(S.eyeCatchup, 0, 5, dt); // don't unwind brake-camera compensation mid-jump
    if (input.pop) { S.early = 0; input.pop = 0; S.popLoad = Math.max(S.load, .35); }
    if ((S.chain -= dt) <= 0 && S.combo) { S.combo = 0; S.on('chain'); }
    S.boosting = damp(S.boosting, !auto && input.boost && S.boost > 0 ? 1 : 0, 8, dt); if (!auto && input.boost && S.boost > 0) S.boost = Math.max(0, S.boost - dt * .22);
    S.beside -= dt; if (!S.way && !S.roof) S.rim = S.reach = 0; if (S.way) this.onWay(dt, input, s, auto); else if (S.roof?.it) this.onDeck(dt, input, s); else if (S.roof) this.onRoof(dt, input, s); else if (S.grind) this.onRail(dt, input, auto); else if (S.air) this.inAir(dt, input, s, auto); else this.onSnow(dt, input, s, auto);
    if (S.spill) { const hit = S.spill.step(dt); if (!S.air && !S.grind && (!S.roof || S.roof.it) && !S.spill.rising) S.v = Math.min(S.v, S.spill.pace); if (hit && !S.air) { S.shake = Math.max(S.shake, hit * .5); S.on('knock', hit); } if (S.spill.over) { S.spill = null; S.on('up'); } }
    // The concourse floor is snow. Use the same solid faces for grounded
    // contact as for a jumping rider, including the toes of the escalators.
    if (!S.air && !S.grind && !S.roof && !S.way && S.solid?.list.length &&
        plazaAt(S.t, 76) && S.x > centre(S.t) + 8.5) this.deck(ox, oy, ot, dt);
    if (S.tram?.line && !S.roof && !S.way && !S.grind && !S.dream) this.train(dt, s); else S.by = null;
    if (!S.dream && !S.way) this.tunnel(ox, ot, s, dt); else if (S.under || S.nigh) below(S.under = S.nigh = null);
    S.loose -= dt; { const to = (!auto && input.d || S.spill?.braced) && !S.air && !S.grind && !S.way && !S.roof ? 1 : 0; S.skidV += ((to - S.skid) * 150 - S.skidV * 18) * dt; S.skid = clamp(S.skid + S.skidV * dt, 0, 1.12); } // brakes: the board goes across the hill
    this.swing(dt, clamp(input.r - input.l + input.axis, -1, 1), (!auto && input.d || S.spill?.braced) && !S.air && !S.grind && !S.way && !S.roof);
    { const q = (S.joltV + 3.6 * S.jolt) * dt, e = Math.exp(-3.6 * dt); S.joltV = (S.joltV - 3.6 * q) * e; S.jolt = (S.jolt + q) * e; }
    S.hit = damp(S.hit, 0, 5, dt); if (!S.air) S.spun = S.lag + damp(S.spun - S.lag, S.face, 7, dt); S.flipped = damp(S.flipped, 0, S.spill ? 5 : 9, dt); S.shake = damp(S.shake, 0, 6, dt);
    S.crouch = damp(S.crouch, clamp(.25 + (input.jump && !S.air ? .32 + S.load * .4 : 0) + S.hit + (S.air ? .2 + S.grab * .5 : 0) + (input.u ? .3 : 0) + S.skid * .28 + Math.max(S.duck, S.stoop) * .75 + (S.spill ? S.spill.down * .5 : 0)), input.jump && !S.air ? 20 : S.air && S.air < .2 ? 18 : 11, dt); // down the moment you press, and up off it when you let go
     { const up = S.air ? S.y - height(S.x, S.t) : 0, low = S.spill || S.grind || S.way || S.roof || S.dream || up > .45 || S.vy > 2.5 && S.air ? 0 : stoop(S, input.jump && !auto, up); S.stoop = damp(S.stoop, low, low > S.stoop ? 18 : 9, dt); } // under a rail, off the snow for a moment over a bump or not
     { let low = 0; for (const o of arches) if (o.kind === 'post' && !o.gone) { const c = Math.cos(o.ry), n = Math.sin(o.ry), dx = o.x - S.x, dt_ = o.t - S.t, d = dt_ * c - dx * n, on = Math.cos(S.dir) * c - Math.sin(S.dir) * n, a = d > 0 && on > .2 ? d / on * (Math.sin(S.dir) * c + Math.cos(S.dir) * n) - dx * c - dt_ * n : 0; /* where this line crosses it */ if (d > -1.2 && Math.abs(dx * c + dt_ * n) < 8 && d < 2 + S.v * .32 && Math.abs(a) < (o.wide || 1.15) && Math.min(S.y - o.y, S.y - height(S.x, S.t)) < .6) low = 1; } S.duck = damp(S.duck, low, low ? 13 : 7, dt); }
    if (!auto && (S.roof?.it?.o.mesh.userData.plaza || S.roof?.it?.o.mesh.userData.loose || S.grind && plazaAt(S.t))) for (const o of hits) if (o.gives && !o.gone) { const q = touching(o, S.x, S.t, S.y); if (q) this.meet(o, q); } // upstairs in the mall, and at the fair, there are things to ride through as well
    if (!auto && !S.grind && !S.way && !S.roof) { const far = Math.hypot(S.x - ox, S.t - ot), n = far < 3 ? Math.ceil(far / .3) || 1 : 1; for (const o of hits) if (Math.abs(o.t - S.t) < 9) { if ((o.of || o).gone) continue; let q = null; for (let i = o.gives || GIVES[o.kind.replace(/\d+$/, '')] ? 1 : n; i <= n && !q; i++) { const u = i / n; q = touching(o, ox + (S.x - ox) * u, ot + (S.t - ot) * u, oy + (S.y - oy) * u); } /* all the way along, not only where you end up: a post is thinner than the distance you cover between one look and the next */ if (q) this.meet(o, q); } S.lately -= dt; S.lofted -= dt; if (!S.dream) { this.walls(); S.gate?.meet(S, ox, ot); this.streets(solids, ox, ot, oy); if (!S.dream) this.held_(dt, input.d); } }
    if (!auto && !S.dream && !S.spill && S.v > 16 && S.lately <= 0 && S.safe <= 0) this.near(hits, ot);
    for (const o of arches) if (o.gone) continue; else if (o.kind === 'door') { const c = Math.cos(o.ry), n = Math.sin(o.ry), dx = S.x - o.x, dt_ = S.t - o.t, d = dt_ * c - dx * n, was = d - S.v * dt * (Math.cos(S.dir) * c - Math.sin(S.dir) * n); if (d >= 0 !== was >= 0 && Math.abs(dx * c + dt_ * n) < .75 * o.s && S.y - o.y < 1.6 * o.s && !auto && !S.dream) { S.dream = .001; S.door = o; S.on('door'); } } else if (o.kind === 'post') { if (S.t >= o.t && S.t - Math.cos(S.dir) * S.v * dt < o.t && Math.abs(S.x - o.x) < (o.wide || 1.1) && S.y - o.y < .8 && !auto) { this.earn(150); S.on('under'); } } else if (S.t >= o.t && S.t - Math.cos(S.dir) * S.v * dt < o.t && Math.abs(S.x - o.x) < 5.5) { if (!auto) { S.boost = Math.min(1, S.boost + .10); S.v = Math.min(TOP, S.v + 1); } S.on('arch'); }
    const lockPressed = !!(input.d || input.u);
    const bar = S.grind && !S.way && !S.roof ? sideRail(S.t, S.x, S.y) || railAt(S.t, S.x) : null;
    if (!S.grind || (!S.rim && (!bar || bar.tube || bar.wide))) S.fifty = false;
    else if (!auto && (lockPressed && !S.lockHeld && !S.justCaught) && !S.fifty) { S.fifty = true; S.on('fifty'); }
    S.lockHeld = lockPressed; S.justCaught = false;
    if (S.fell && !S.air) S.log.up();
    S.log.see(S, bar);
    S.pending = S.fell ? 0 : S.pending + S.log.owed; S.log.owed = 0;
    if (!S.air && !S.dream) S.fell = false;
    if (!S.air) S.bail = S.over_t = S.rode = S.decked = null; if (!S.air && !S.roof) S.idle = S.tries = 0; if (!S.dream && !S.way && !S.roof?.it && (S.bail != null ? S.y < base(S.t) - 75 && S.y < S.bail - 60 : S.y < base(S.t) - 75 || Math.abs(S.x - centre(S.t)) > 260)) { S.dream = .001; S.fell = true; S.on('fall'); }
    if (S.dream) { S.dream += dt * (S.door || S.lost ? 5 : 2.2); S.white = smooth(0, 1, S.dream); if (S.dream > 1.1) S.lost ? this.free(hits, solids) : this.exit(); } else S.white = damp(S.white, 0, 2.4, dt);
  }
  // The brakes put the board across the hill, on your heels, facing down it, or on your toes with your back to it. Push left or right and it goes
  // on round that way, chest first or back first; past the middle you are riding the other way about, and letting go brings it into line.
  // Left always swings it to the left and right to the right, from wherever it
  // is, so you can change your mind half way. One push is one turn, however long you hold it, and with no push it only brakes. push: left or right as you see it, -1 to 1
  swing(dt, push, on) {
    const S = this, B = BRAKE, way = on && Math.abs(push) > (S.came ? B.push / 2 : B.push) ? -Math.sign(push) : 0; if (way !== S.came) S.came = 0;
    if (on && !S.wasD && S.skid < .2 && Math.abs(S.skew) < .06) { S.side = B.across * (way || (Math.abs(S.lean) > .35 ? -Math.sign(S.lean) : S.face ? -1 : 1)); S.sideV = 0; } S.wasD = on ? 1 : 0; // on the edge you are already on, or else your heels
    const to = !on ? S.side : !way ? Math.sign(S.side) * B.across : S.came ? -way * B.rest : way * (PI - B.rest), w = way ? B.pace * (.6 + .4 * Math.abs(push)) * (S.side * way < B.across ? B.back : 1) : 8, q = (S.sideV + w * (S.side - to)) * dt, e = Math.exp(-w * dt), d = S.side - to; S.sideV = (S.sideV - w * q) * e; S.side = to + (d + q) * e;
    const going = way && !(S.came && Math.abs(S.side) < B.rest + .3); S.busy = damp(S.busy, going ? 1 : S.came ? .5 : 0, 7, dt);
    if (way && !S.came && S.skid > .9 && S.side * way > B.over) { S.side -= way * PI / S.skid; S.lag -= way * PI; S.face += way * PI; if (Math.abs(S.face) > 4) { S.face -= way * 2 * PI; S.spun -= way * 2 * PI; } S.came = way; S.meant = S.face ? 1 : 0; S.on('revert'); } // the same place, counted from the other end of the board
    { const was = S.lag, ahead = way && !S.came ? .35 * way * clamp((S.side * way - B.across) / (B.over - B.across)) : 0, d = was - ahead, q = (S.lagV + B.look * d) * dt, e = Math.exp(-B.look * dt); S.lagV = (S.lagV - B.look * q) * e; S.lag = ahead + (d + q) * e; S.spun += S.lag - was; }
    S.skew = S.skid * S.side; S.twist = S.skew - S.lag;
  }
  square() { const S = this; S.spun -= S.lag; S.sideV = S.skew = S.lag = S.lagV = S.twist = S.came = S.busy = 0; } // the board in line with you, at once
  // off the side: the towns repeat downwards, so you come out of a cloud above the next stretch of mountain and land on it, still riding.
  // through a door: out of another one, somewhere else, still moving
  exit() { const S = this; S.bail = S.spill = null; S.excused = 0; this.square(); if (!S.door) { let t = S.t + CELL * 4; const q = (t + 170) % CELL; t += q < 250 ? 250 - q : q > 600 ? CELL + 250 - q : 0; { const n = nave(t); if (n && t > n.from - 90 && t < n.to + 60) t = n.to + 60; } /* not on to a roof */ S.x = centre(t) + clamp(S.x - centre(S.t), -14, 14); S.t = t; S.y = height(S.x, t) + 34; S.v = clamp(S.v, 14, 24); S.vy = -9; S.air = .3; S.th = S.dir = heading(t); S.spin = S.spinV = S.flip = S.flipV = S.flipped = S.grind = S.grab = S.held = S.dream = S.skid = S.skidV = 0; S.jolt = S.joltV = S.backT = 0; S.white = 1; S.on('exit', 'cloud'); return; } const o = S.other?.() || { x: centre(S.t + 3000), t: S.t + 3000 }; { const th = o.to ? outOf(o) : heading(o.t + 8); S.t = o.t + 2.2; S.x = o.x + Math.sin(th) * 2.2; S.th = S.dir = th; S.v = clamp(S.v, 13, 22); S.lean = S.leanV = 0; } S.way = null; S.tip = S.across = 0; S.y = height(S.x, S.t); S.vy = S.air = S.spin = S.spinV = S.flip = S.flipV = S.flipped = S.dream = S.grind = S.grab = S.load = 0; S.door = null; S.jolt = S.joltV = S.backT = 0; S.white = 1; S.safe = 1; S.on('exit'); }
  wake() { const S = this; this.square(); S.spill = null; S.t = Math.max(60, S.t - 10); S.way = null; S.tip = S.across = 0; S.x = centre(S.t); S.th = S.dir = heading(S.t); S.y = height(S.x, S.t); S.v = 18; S.vy = S.air = S.spin = S.spinV = S.flip = S.flipV = S.spun = S.flipped = S.lean = S.dream = S.face = S.skid = S.skidV = S.grind = S.grab = S.load = 0; S.jolt = S.joltV = S.backT = 0; S.white = 1; S.safe = 1.2; S.on('wake'); }
  // ride into something and it gives way. The nearer the middle of it, the more it costs; a second one straight after costs less
  meet(o, q) {
    const S = this, kind = o.kind.replace(/\d+$/, ''), left = o.gives || GIVES[kind], k = Math.max(o.gives && S.v > 3 ? .04 : -1, -(Math.sin(S.dir) * q.nx + Math.cos(S.dir) * q.nt)); if (!left) return this.strike(q.nx, q.nt, q.depth, o.kind); if (k <= .03) return;
    const it = o.of || o, v = S.v, light = o.light ?? (kind === 'who' || kind === 'chair'), f = (1 - (1 - left) * smooth(.05, .7, k)) ** (S.lately > 0 ? .4 : 1); it.gone = true; S.excused = 1; S.v = Math.max(Math.min(v, 7), v * f); S.lately = .8; S.hit = Math.max(S.hit, light ? .2 : .42); S.shake = Math.max(S.shake, light ? .12 : .16 + .3 * (1 - f)); if (!light && k > .4) S.combo = S.pending = 0;
    S.on('smash', { o: it, kind, k, v, light });
  }
  // past something hard with nothing to spare. It keeps a chain going, but it isn't a trick, so it doesn't add to one
  near(hits, ot) { const S = this; for (const o of hits) if (o.t > ot && o.t <= S.t && !(o.of || o).gone && HARD.test(o.kind) && (touching(o, S.x - NEAR, S.t, S.y) || touching(o, S.x + NEAR, S.t, S.y)) && S.log.near(S)) { const pts = EXTRAS.close; S.score += pts * Math.max(1, S.combo); S.boost = Math.min(1, S.boost + pts / 3600); if (S.combo) S.chain = Math.max(S.chain, 2.5); S.on('near', { pts }); } }
  // thrown clear, up and back towards the run: off a roof, or out of anywhere you have got wedged
  hop(up) { const S = this; if (S.roof?.it) this.off_(); S.excused = 1; const d = (within(S.x, S.t) ? wayX : centre)(S.t + 26) - S.x, was = S.dir; S.v = Math.max(S.v * .85, 13); S.dir = S.th = clamp(Math.atan2(d, 26), -1.05, 1.05); S.jolt = clamp(S.jolt + S.dir - was, -1.4, 1.4); S.vy = up; S.y += .05; S.air = Math.max(S.air, .001); S.grab = S.held = 0; S.keep = 0; S.loose = .4; S.lofted = 1; S.on('hop', up); }
  // n points out of the thing. A glance slides you along it, square on stops you and throws you off to the side
  strike(nx, nt, depth, kind = 'wall', tight = kind === 'house') { // tight: there is another wall not far across from it, so it must not send you over there
    const S = this, soft = /^(who|chair)/.test(kind), ux = Math.sin(S.dir), ut = Math.cos(S.dir), k = -(ux * nx + ut * nt); S.x += nx * depth; S.t += nt * depth; if (k <= .03) return; S.excused = 1; S.knocks = Math.max(S.knocks, kind === 'wall' ? 1 : 2); // a cliff you are leaning on, or something that has you
    const slick = /^(wall|house|crag)$/.test(kind), hard = !soft && !slick && k > .6, was = S.dir, nudge = tight ? .02 : .15; let tx = ux + nx * k, tt = ut + nt * k; if (Math.hypot(tx, tt) < .35) { const way = Math.sign(nx * .6 + ux * .5) || 1; tx = way * Math.abs(nt) + nx * .3; tt = Math.abs(nx) + .3; }
    S.dir = S.th = clamp(Math.atan2(tx + nx * nudge, Math.max(tt, .05)), -1.4, 1.4); if (kind === 'stake') S.dir = S.th = was + (S.dir - was) * .2; /* a thin post knocks you, it doesn't steer you */ S.v = soft ? S.v * .9 : slick ? S.safe >= 0 ? S.v : /* one knock, not one for every moment you are against it */ Math.max(Math.min(S.v, 12), S.v * (1 - (kind === 'crag' ? .28 * k : tight ? .45 * k * k : .13 * k))) : Math.max(hard ? 4 : 6, S.v * (hard ? 1 - .75 * k : 1 - .4 * k));
    if (slick && Math.abs(nx) > .3 && S.lean * nx > .12) S.dir = S.th = clamp(Math.sign(nx) * Math.max(Math.sign(nx) * S.dir, Math.sign(nx) * was, tight ? Math.sign(nx) * S.dir + .10 * Math.abs(S.lean) : .25 + .5 * Math.abs(S.lean)), -1.4, 1.4); // steer away from it and you leave it, whatever it was going to do with you
    if (tight && kind === 'wall') S.graze = 1.2; S.jolt = clamp(S.jolt + S.dir - was, -1.4, 1.4); /* how far you were thrown round: your eyes and the board come round after it, in their own time */ if (!/^(wall|house)$/.test(kind)) { if (S.backT <= 0) S.backTo = was; S.backT = 1.6; }
    if (S.safe >= 0) return; S.safe = .35; if (kind === 'house') S.on('chips', { nx, nt }); if (slick && k < .35) return; S.shake = Math.max(S.shake, hard ? .3 + .25 * k : k * (slick ? .15 : .4)); if (hard) { S.hit = Math.max(S.hit, .5); S.combo = S.pending = 0; S.spinV = S.flipV = 0; if (S.air && S.lofted <= 0) S.vy = Math.min(S.vy, 1); } S.on(hard ? 'bump' : 'scrape', { k, kind, soft });
  }
  // The streets themselves, however they lie: each length is one box. What matters is which face you came in by. A wall is a
  // wall; a roof bounces you, back towards the snow; and if you are in among it already you are carried out the same way, without a break
  streets(list, ox, ot, oy) {
    const S = this; let within = false;
    for (const b of list) {
      const e = b.e, q = b.s * b.s, m = BODY / b.s, H = b.kind === 'v' ? COLUMN : STREET, dx = S.x - b.x, dy = S.y + .9 - b.y, dt = S.t - b.t, wx = ox - b.x, wy = oy + .9 - b.y, wt = ot - b.t; let c = -1, last = -1, side = 1, deep = 0, out = false;
      for (let a = 0; a < 3 && !out; a++) { const i = a * 4, now = (dx * e[i] + dy * e[i + 1] - dt * e[i + 2]) / q, was = (wx * e[i] + wy * e[i + 1] - wt * e[i + 2]) / q, h = H[a] + m; if (Math.abs(now) >= h) out = true; else if (Math.abs(was) >= h) { const at = (Math.abs(was) - h) / Math.max(1e-9, Math.abs(was - now)); if (at > last) { last = at; c = i; side = Math.sign(was); deep = (h - side * now) * b.s; } } }
      if (out) continue; if (c < 0) { within = true; continue; }
      const nx = e[c] / b.s * side, ny = e[c + 1] / b.s * side, nt = -e[c + 2] / b.s * side, flat = Math.hypot(nx, nt);
      if (flat > .6) { this.strike(nx / flat, nt / flat, deep / flat + .01, 'house'); if (!S.air) S.y = height(S.x, S.t); }
      else if (ny > .3) { S.x = ox; S.t = ot; S.y = Math.max(oy, S.y); this.hop(clamp(-S.vy * .55, 7.5, 13)); S.on('chips', { nx: 0, nt: 0 }); return; } else if (S.air) { S.y = oy; S.vy = Math.min(S.vy, 0); } else within = true;
    }
    if (within) { const d = centre(S.t) - S.x, go = Math.sign(d) || 1; S.x += go * Math.min(Math.abs(d), .28); if (Math.abs(S.dir) > .1 && Math.sign(S.dir) !== go) S.dir = S.th *= .96; if (!S.air) S.y = height(S.x, S.t); } S.within = within ? S.within + 1 : 0;
  }
  // a cathedral: smooth from end to end inside, a doorway that narrows down to it, and the same from outside, if you go round
  walls() {
    { const S = this, n = streetAt(S.t, 1); if (n) { const d = S.x - centre(S.t), a = Math.abs(d), sg = Math.sign(d) || 1, h = heading(S.t), c = Math.cos(h), s = Math.sin(h), e = S.t - n.from, in_ = FRONT - BODY - .3, out = BACK + BODY, hit = (x, t, deep) => { S.grain = h; this.strike(x * c + t * s, -x * s + t * c, deep, 'wall', a < in_ + 2.4); if (!S.air) S.y = height(S.x, S.t); }; // the houses along a street: a front, a back, and the end of the row
      if (S.y < base(S.t) + (n.kind === 'yarn' ? 11 : 22) && a > in_ && a < out) { if (a < in_ + 2.4) hit(-sg, 0, (a - in_) * c); else if (e < 2.5) { if (a > 15) hit(sg * .8, -.6, Math.min(.35, out - a)); else hit(-sg * .78, -.62, Math.min(.6, a - in_)); } else hit(sg, 0, (out - a) * c); } return; } }
    const S = this, n = nave(S.t); if (!n || S.t < n.from - 40) { S.round = 0; return; } const e = S.t - n.from; if (e < -SPLAY || S.t > n.to + 1) return;
    const d = S.x - centre(S.t), a = Math.abs(d), sg = Math.sign(d) || 1, h = heading(S.t), c = Math.cos(h), s = Math.sin(h), hit = (x, t, deep) => { S.grain = h; this.strike(x * c + t * s, -x * s + t * c, deep, 'wall', a < 13); if (!S.air) S.y = height(S.x, S.t); };
    if (e < 0) { const lim = WALL - e * .8 - BODY - .2; /* the slant of the doorway leads you in. If you are making for the outside, or are nearer to it, the front turns you that way instead */ if (a > lim && a < 27 + BODY) { if (a > 19 || a > 12 && (S.dir - h) * sg > .12) { S.round = 1; } else if (a < 13) S.round = 0; if (S.round) hit(sg * .8, -.6, Math.min(.35, (27 + BODY - a) * .8)); else hit(-sg * .78, -.62, Math.min(1.2, (a - lim) * .8)); } } else if (a < 13) { const lim = WALL - BODY - .2; /* clear of the candle brackets */ if (a > lim) hit(-sg, 0, (a - lim) * c); } else { const out = (e < 12 ? 27 : 24) + BODY; if (a < out) { if (e < 3) hit(0, -1, e + .1); else hit(sg, 0, (out - a) * c); } }
  }
  // The railway's tunnels. You can only come in at the upper end of one. Inside there is a wall each side of you and an arch overhead, and on the left,
  // for a bit, no wall, where the train's own way comes in or goes off: that is not for you, and you are kept from following it
  tunnel(ox, ot, s, dt) {
    const S = this, n = tram(S.t), up = n && S.t < n.near, in_ = n && (up ? n.up : n.to), at = n && S.t > in_ && S.t < (up ? n.from : n.down), c = n && centre(S.t) - aside(n, S.t), L = n && c - S.x; // L: how far to the left of the middle of it
    if (!at) { const nigh = n && S.t > in_ - 40 && S.t <= in_ && Math.abs(L) < WIDE + 1.4 && S.y < hill(c, S.t) + 9 ? n : null; if (S.under) S.on('tunnel', false); S.under = null; S.nigh = nigh; below(nigh); if (nigh && S.assist && !S.air && !S.roof && Math.abs(s) < .3) S.x += clamp(L, -2, 2) * .5 * dt;
      const q = n && S.assist && !S.roof && !S.over_t ? in_ - S.t : 0; if (q > 4 && q < 70 && Math.abs(L) < 6 + q * .15) { const to = centre(in_) - aside(n, in_) - S.x; if (s * to > -.3 * Math.abs(to)) S.th = S.dir += clamp(Math.atan(to / q) - S.dir, -.25, .25) * 3 * dt; } return; } // on the way to one, and not steering away from it, you come round to it, in the air too
    S.nigh = null; const y = hill(c, S.t), sep = siding(n, S.t) - aside(n, S.t), lim = WIDE - BODY - .15, a = Math.atan((centre(S.t + 1) - aside(n, S.t + 1) - centre(S.t - 1) + aside(n, S.t - 1)) / 2), cs = Math.cos(a), sn = Math.sin(a), hit = (sg, deep) => { S.grain = a; this.strike(sg * cs, -sg * sn, deep * cs, 'wall', true); if (!S.air) S.y = hill(S.x, S.t); };
    if (!S.under) {
      if (ot > in_ || Math.abs(L) > 9 || S.y > y + 13.2) { below(null); return; } // over the top of it, or round the side
      if (Math.abs(L) > WIDE + 1.2 || S.y > y + vault(L) + .6) { below(null); this.strike(-Math.sign(L) * .3, -.95, S.t - in_ + .1, 'wall'); if (!S.air) S.y = hill(S.x, S.t); return; } // the front of it
      if (Math.abs(L) > lim) S.x = c - Math.sign(L) * lim; S.under = n; S.on('tunnel', true); }
    below(n); if (Math.abs(L) > 24) { below(S.under = null); return; } // you have been put somewhere else
    if (!S.roof) { if (L > lim + clamp(5.8 - sep, 0, Math.max(0, sep))) hit(1, L - lim - clamp(5.8 - sep, 0, Math.max(0, sep))); else if (-L > lim) hit(-1, -L - lim); if (S.assist && !S.air && Math.abs(s) < .3) S.th += (a + clamp(L, -2, 2) * .02 - S.th) * (1 - Math.exp(-2.2 * dt)); }
    const top = y + Math.max(vault(Math.min(Math.abs(c - S.x), lim)), Math.abs(c - S.x - sep) < lim ? vault(c - S.x - sep) : 0) - TALL; if (S.y > top) { S.y = top; if (S.vy > -.25 * S.v) { S.vy = Math.min(S.vy, -.25 * S.v - .5); } } // mind your head
  }
  // held in one place, in a pocket of rocks or inside a wall, or not getting anywhere for being hit: you are thrown clear, a bit harder each time. Only if that keeps failing is there a blink, and you are just past it
  held_(dt, brake) {
    const S = this; if (Math.hypot(S.x - S.spotX, S.t - S.spotT) > 3 || S.spotX === undefined) { if (Math.hypot(S.x - S.spotX, S.t - S.spotT) > 12 || S.spotX === undefined) S.hops = 0; S.spotX = S.x; S.spotT = S.t; S.stay = S.knocks = 0; } else if (!brake) S.stay += dt;
    if (S.within > 200 || S.knocks && S.stay > (S.knocks > 1 ? .7 : 1.4)) { if (++S.hops > 4 || S.within > 200) { S.dream = .001; S.lost = 1; S.hops = 0; } else this.hop(S.knocks > 1 || S.hops > 2 ? 8.5 + S.hops * 2 : 3.5); /* only rocks have to be jumped out of: off a cliff it is enough to be turned round */ S.within = S.stay = S.knocks = 0; }
  }
  free(hits, solids) {
    const S = this, d = S.x - centre(S.t), clear = (x, t) => { const y = height(x, t); if (Math.abs(height(x + 1, t) - height(x - 1, t)) > 1.6 || height(x, t + 3) - y > 1 || y < base(t) - 60) return false; for (const u of [0, 3, 6]) for (const o of hits) if (!(o.of || o).gone && !GIVES[o.kind.replace(/\d+$/, '')] && touching({ ...o, s: o.s * 1.15 }, x, t + u, height(x, t + u))) return false; for (const b of solids) if (inside(b, x, t, y + .9, 2)) return false; return true; };
    let to = null; for (let k = 1; k < 16 && !to; k++) for (const x of [d, d * .75, d * .5, d * .25, 0]) { const t = S.t + k * 4; if (clear(centre(t) + x, t)) { to = [centre(t) + x, t]; break; } } to ||= [centre(S.t + 20), S.t + 20];
    this.square(); [S.x, S.t] = to; S.y = height(S.x, S.t); S.th = S.dir = heading(S.t); S.v = 11; S.vy = S.air = S.spin = S.spinV = S.flip = S.flipV = S.flipped = S.lean = S.dream = S.skid = S.skidV = S.grab = S.load = S.lost = 0; S.jolt = S.joltV = S.backT = 0; S.white = 1; S.safe = .6; S.on('free');
  }
  face_(sx, ct, dt) { // too steep to ride up: a wall. Step back out of it and slide along
    const S = this, hx = height(S.x + .6, S.t) - height(S.x - .6, S.t), ht = height(S.x, S.t + .6) - height(S.x, S.t - .6), q = Math.hypot(hx, ht) || 1; S.x -= sx * S.v * dt; S.t -= ct * S.v * dt; this.strike(-hx / q, -ht / q, .05, 'wall');
  }

  onSnow(dt, input, s, auto) {
    const S = this, d = S.x - mid(S.x, S.t), a = Math.abs(d), loose = auto ? 0 : powder(S.x, S.t), deep = smooth(0, .3, loose), float = smooth(5, 24, S.v); /* slow, you sink; fast, you ride up on top of it */
    S.soft = damp(S.soft, loose, 8, dt); S.edge = damp(S.edge, clamp(S.lean * smooth(3, 16, S.v), -1, 1), 14, dt); S.sink = damp(S.sink, Math.min(.34, S.soft * (.85 - .58 * float + .28 * Math.abs(S.lean) + .30 * S.skid + .5 * S.hit)) + (S.soft < .03 ? .012 + .018 * Math.abs(S.edge) : 0), 9, dt);
    S.th += S.lean * (auto ? 1.35 * (.55 + 9 / (S.v + 9)) : (2.15 - .95 * smooth(12, 46, S.v)) * (1 - .14 * deep * float - .22 * deep * (1 - float)) * (input.boost ? 1.5 : 1)) * dt; S.th = clamp(S.th, -1.45, 1.45); // anywhere but back up the hill. It goes where you point it and nothing leans you home
    const held = auto ? 0 : banked(S.x, S.t), head = held ? heading(S.t) : 0; if (!auto && Math.abs(s) < .1) S.th = head + (S.th - head) * Math.exp(-.45 * dt); // hands off, a board slowly comes round to point straight down the hill, wherever on it you are
    if (S.backT > 0) { S.backT -= dt; if (auto || Math.abs(s) > .3) S.backT = 0; else if (S.backT < 1.35) S.th += (S.backTo - S.th) * (1 - Math.exp(-2.4 * dt)); } // knocked aside by a tree or a rock, you go round it and carry on the way you were going, unless you steer
    // Pressure builds once weight has crossed onto the new edge. Reward
    // holding an arc, but keep the old slide on brakes and in deep snow.
    const pressure = auto || input.d ? 0 : Math.max(0, S.edge * S.lean) * (1 - deep) * (1 - clamp(S.skid));
    S.dir = damp(S.dir, S.th, auto ? 30 : 9 + pressure * 3 - 4.2 * deep - (input.d ? 4 : 0), dt); const slip = S.th - S.dir, sx = Math.sin(S.dir), ct = Math.cos(S.dir);
    // on the side of a cliff you can carve up as far as your speed takes you. Then the nose drops and you come down again: nothing carries you up it
    const px = (height(S.x + 1.2, S.t) - height(S.x - 1.2, S.t)) / 2.4, pt = (height(S.x, S.t + 1.2) - height(S.x, S.t - 1.2)) / 2.4, sg = Math.sign(d) || 1, wall = auto || a < 9 || held > .2 || Math.max(px * sg, pt) < .3 ? 0 : smooth(.55, 1.25, Math.hypot(Math.max(px * sg, 0), Math.max(pt, 0))); S.wall = Math.max(wall, (S.wall || 0) - dt * 1.4);
    if (wall > 0) { const slow = 1 - smooth(7, 22, S.v), way = -sg * 1.1; S.th += clamp(way - S.th, -1.2, 1.2) * wall * (.25 + 2.6 * slow) * (s * way < -.1 && slow < .6 ? .3 : 1) * dt; S.x -= sg * wall * slow * 5 * dt; } // the way down off it is always back towards the run
    // A bank made for riding carries you round: it turns you down its slope, the more so the steeper it is and the slower you go, and that is all there is to it, so
    // nothing takes hold of you or lets go. Lean with it and it gives you a little speed, as coming out of a good turn does. Left alone you never go over the top of it
    if (held) { const pull = -12 * px / (1 + px * px); S.th += 2.5 * held * pull / Math.max(S.v, 9) * dt; const out = (S.th - head) * sg, top = a - HALF.lip + 4; if (out > 0 && top > 0 && s * sg < .25) S.th -= sg * out * (1 - Math.exp(-3.4 * held * Math.min(1, top / 4) * dt));
      S.v += 3.4 * held * clamp(-S.lean * px * 1.8) * (1 - smooth(33, 42, S.v)) * (1 - clamp(S.skid)) * dt; }
    // the banks of the gorge bring you round before you get to the rock: you carve up one and come down off it along the way you were going
    const up = byway(S.t), lip = !auto && up?.high && up.o > 12 && a > 2.5 && s * sg < .3 && within(S.x, S.t); // and so do the lip of the ledge and the wall behind you there, unless you steer for them
    if (lip || !auto && a > 10 && within(S.x, S.t)) { const turn = wayTurn(S.t), out = (S.th - turn) * sg; if (out > -.12) { const k = 1 - Math.exp(-dt * 11 * (lip ? smooth(2.5, 5.5, a) : smooth(10, 17.5, a)) * Math.min(1, S.v / 14)); S.th += (turn - sg * .12 - S.th) * k; S.dir += (S.th - S.dir) * k; } }
    const g = (height(S.x + sx * 1.5, S.t + ct * 1.5) - height(S.x - sx * 1.5, S.t - ct * 1.5)) / 3, drag = auto ? .0031 : input.u ? .0016 : .0021;
    S.v += (-(auto ? 9.8 : 12) * g / Math.hypot(1, g) - .3 - drag * S.v * S.v - Math.abs(S.lean) * (auto ? 1.1 : .5 - .32 * pressure) - slip * slip * (7 - 4 * deep) + (auto || input.d ? 0 : 5.5 * (1 - smooth(12, 27, S.v)) * (a > 9 ? 1 - smooth(.25, .6, g) : 1)) - S.sink * S.soft * (1.1 - .75 * float) * S.v - S.skid * 11 * (1 + (BRAKE.grip - 1) * S.busy) + S.boosting * Math.max(0, TOP - S.v) * 1.1) * dt; { const was = S.v0 ?? S.v; S.v = Math.max(S.v, input.d && !auto ? .02 : Math.min(6 - (sx * sg > 0 ? 4.5 * S.wall * smooth(0, .35, g) : 0), was + 9 * dt)); S.v0 = S.v; } // brake to a stop, and pull away again gently
    if (g > STEEP && a > 9 && !auto) { this.face_(sx, ct, dt); S.y = height(S.x, S.t); return; }
    S.x += sx * S.v * dt; S.t += ct * S.v * dt; const h = height(S.x, S.t), rate = (h - S.y) / dt; S.load = input.jump ? Math.min(1, S.load + dt * 2.4) : damp(S.load, 0, 10, dt);
    const c = Math.abs(S.x - centre(S.t)), ramp = c < 6 ? kicker(S.t) : c < 20 ? lump(S.x, S.t) : leap(S.x, S.t); if (ramp > .3 || c < 21 && edge(S.x, S.t) > .3) S.lip = .16; else S.lip -= dt;
    if (S.early < .16) { S.vy = Math.max(S.vy, rate); S.y = Math.max(S.y, h); this.leave(3 + S.popLoad * 4 + (S.lip > 0 ? 1.6 : 0)); S.vy = Math.max(S.vy, rate + .8); /* never slower than the ramp is still rising under you */ }
    else if (S.vy - GRAVITY * dt - rate > (auto ? 1.6 : 3 + Math.max(0, S.v - 24) * .16) && S.v > 7 && !(S.wall > .15 && S.v < 17)) { this.leave(0); S.late = 0; if (input.jump) S.popLoad = S.load; const p = this.lined(); if (p?.T > .3) S.vy = Math.min(S.vy, (p.y - S.y) / p.T + .5 * (GRAVITY * .84 + PULL) * p.T); /* ridden off a ramp very fast, your knees take what would carry you right over the slide */ } // the ground has gone; small dips are ridden through
    else { S.vy = damp(S.vy, rate, 26, dt); S.y = h; if (!auto) this.rail(true); }
    if (S.air && !auto) { const lip = lipOf(S.x, S.t), up = (S.dir - heading(S.t)) * sg; if (lip && a > lip - 3.2 && a < lip + 3 && up > .1) { S.vert = { sg, lip, up }; S.keep = 0; S.vy = Math.min(S.vy, (base(S.t + 20) - base(S.t - 20)) / 40 * S.v + 6 + 3 * Math.min(1, up / .7)); } } // up and off the lip of the half pipe
  }
  eyeCatchup = 0;
  get eyeTurn() { return this.spin + this.spun - this.eyeCatchup; }
  leave(up) { const S = this; S.vert = null; S.slideExit = S.excused = 0; S.early = 9; S.vy = Math.min(S.vy + up, Math.min(0, height(S.x + Math.sin(S.dir) * 40, S.t + Math.cos(S.dir) * 40) - height(S.x, S.t)) / 40 * S.v + 15.5, 10); S.y += .03; S.air = .001; S.spin = S.flip = S.held = S.grab = S.flipV = S.askF = 0; S.askS = S.lean * .5; S.spinV = Math.abs(S.lean) > .25 ? -S.lean * 2.6 : 0; /* already turning when you leave: it comes with you */ if (up > 0 && S.skid > 0 && !S.grind) {
      // Move the board angle into the airborne pose without counting a ground turn as a trick.
      S.eyeCatchup += S.skew - S.lag; // offset only the board's new rotation, preserving the view's heading at takeoff
      S.spun += S.skew;
      // Brake rotation belongs to the board pose, not an unsolicited airborne spin.
      this.square();
      S.skid = S.skidV = 0;
    }
    S.load = 0; S.armed = 0; S.grind = 0; S.fifty = false; S.keep = S.assist && Math.abs(S.x - centre(S.t)) < 7 && Math.abs(S.dir - heading(S.t + 6)) < .32; /* going along the path, not leaving it */ S.wind = S.lean; S.log.leave(); S.on('leave', up); }

  inAir(dt, input, s, auto) {
    const S = this, ox = S.x, oy = S.y, ot = S.t; S.air += dt; if (S.air < dt * 1.5) S.help = S.keep ? 1 : 0; S.sink = damp(S.sink, 0, 12, dt); S.soft = damp(S.soft, 0, 2, dt); S.edge = damp(S.edge, 0, 14, dt);
    if (S.early < .16 && S.late < .18) { S.vy += 3 + S.popLoad * 4; S.late = 9; S.early = 9; S.on('leave', 5); } // a moment late off the lip still counts
    const sx = Math.sin(S.dir), ct = Math.cos(S.dir), h0 = height(S.x, S.t), slope = (height(S.x + sx, S.t + ct) - h0) * S.v, up = Math.max(0, S.y - h0), rv = S.vy - slope, left = (rv + Math.sqrt(Math.max(0, rv * rv + 2 * GRAVITY * up))) / GRAVITY; // seconds until the snow
    S.slideExit = Math.max(0, (S.slideExit || 0) - dt); const p = this.lined();
    const target = p?.f || railAt(S.t, S.x) || railAt(S.t + 12, S.x);
    const spinningOverRail = target && !S.slideExit && Math.abs(S.x - centre(S.t) - target.off) < 2;
    if (!auto && !S.vert && !spinningOverRail && Math.abs(s) > .1 && !landing(S.t, S.x)) { const offset = S.x - centre(S.t), out = Math.abs(offset - MALL_X) < 22 && plazaAt(S.t) ? offset - MALL_X : S.x - mid(S.x, S.t), home = out * Math.sin(S.dir) > 0 && out * s < 0 && Math.abs(out) > 9; S.dir = S.th = clamp(S.dir + s * (S.slideExit > 0 ? (s * (S.dir - S.exitHeading) < 0 ? 1.65 : .65) : home ? 1.9 : .22) * dt, -1.45, 1.45); } // you can lean a little in the air, and a good deal if it is to get back to the mountain
    // and so that you come down on the rail a jump is for, and not past the end of it, you drop a little sooner if you would have gone right over it
    { const on = !auto && !S.slideExit && landing(S.t, S.x), T = on ? (on.to - 24 - S.t) / Math.max(1, S.v * ct) : 0; if (T > .1) S.vy -= clamp(2 * (S.y + S.vy * T - railTop(on.to - 24, on)) / (T * T) - GRAVITY * (S.vy > 0 || S.held ? .84 : .95), 0, 6) * dt; }
    // off the lip of a half pipe you go up, not away: what took you out over it turns along it and a little back, and you come down on the wall you left
    if (S.vert) { const o = S.vert, a = (S.x - centre(S.t)) * o.sg, to = heading(S.t) - o.sg * clamp(.10 + (a - o.lip + 2.4) * .075, .04, .5); S.dir = S.th = S.dir + (to - S.dir) * (1 - Math.exp(-4.2 * dt)); }
    // A jump lined up with an escalator can drift off as the mall bends.
    // Ease the heading into the landing zone unless steering away.
    const mall = S.assist && !auto && S.x > centre(S.t)+25 && plazaAt(S.t);
    if (mall) {
      const side = mall.q>=128 && mall.q<224 ? -1 : mall.q>=544 && mall.q<672 ? 1 : 0;
      const across = side*(S.x-centre(S.t)-MALL_X);
      if (across>3 && across<15.5) {
        const correction = clamp(across,6.5,12)-across;
        const aim = Math.atan((centre(S.t+16)-centre(S.t)+side*correction)/16);
        if (s*(aim-S.dir)>=-.025 && Math.abs(aim-S.dir)<.4)
          S.dir = damp(S.dir,aim,4,dt);
      }
    }
    if (!auto) this.tricks(dt, input, s, left);
    const side = S.x - centre(S.t) - (p?.f.off || 0); S.help = damp(S.help, !auto && Math.abs(s) > .3 && s * side > -.6 * Math.abs(s) ? 0 : 1, 9, dt); // steer away from where the help would take you and it lets go, bit by bit but at once. Leave off and it comes back the same way
    if (!auto) {
      if (S.keep && !aloft(S.t + 16)) { const far = Math.max(10, S.v * Math.min(left, 1.6)), aim = Math.atan((centre(S.t + far) + clamp((S.x - centre(S.t)) * .6, -2.5, 2.5) - S.x) / far); S.dir += clamp(aim - S.dir, -.3, .3) * 1.8 * S.help * dt; } // a jump off the path bends a little to come down on it
      if (S.boosting > .1) S.v += Math.max(0, TOP - S.v) * .5 * S.boosting * dt;
    }
    if (p) { // lined up with a slide: you come round over it and follow the bend of it, never sharply, and if you would come down past the end of it you fall a bit faster, by the same amount all the way
      const { f, T, y } = p, far = Math.max(8, S.v * .6); S.dir += clamp(Math.atan((centre(S.t + far) + f.off - S.x) / far) - S.dir, -.14, .14) * 4.5 * S.help * dt; if (T > .04) S.vy -= S.help * clamp(2 * (S.y + S.vy * T - y) / (T * T) - GRAVITY * (S.vy > 0 || S.held ? .84 : .95), 0, PULL) * dt; }
    const q = (S.t + 170) % CELL, over = S.y - Math.max(base(S.t) + 17, h0 + 5); if (q < 240 && over > 0) S.vy -= Math.min(30, over * 5) * dt; // keep your head under the roofs
    if (Math.abs(S.x - centre(S.t)) < FRONT && yarn(S.t)) { const up_ = S.y - base(S.t) - 5.2; if (up_ > 0) { S.vy -= Math.min(34, up_ * 14) * dt; if (!S.caught) { S.caught = 1; S.on('yarn'); } } else S.caught = 0; } // up into the yarn, which gives, and puts you back
    if (indoors(S.t) && Math.abs(S.x - centre(S.t)) < 13) { const up_ = S.y - base(S.t) - (nave(S.t).alley ? 8.5 : 5) - 7 * smooth(0, 60, nave(S.t).to - S.t); if (up_ > 0) S.vy -= Math.min(40, up_ * 8) * dt; } // nor into the vault
    S.vy -= GRAVITY * (S.vy > 0 || S.held ? .84 : .95) * dt; S.x += sx * S.v * dt; S.t += ct * S.v * dt; S.y += S.vy * dt; const h = height(S.x, S.t);
    { const f = flume(S.t); if ((f || !auto) && this.rail(false, ox, oy, ot)) return; if (f) this.pipe(f, dt); } if (this.follow(ox, ot) || this.slide(ox, oy, ot, auto, dt) || S.solid?.list.length && !S.dream && this.deck(ox, oy, ot, dt)) return;
    if (S.y <= h) { if (!auto && slope > (STEEP + .1) * S.v && Math.abs(S.x - mid(S.x, S.t)) > 9) this.face_(sx, ct, dt); else this.land(h, slope, auto); }
  }
  tricks(dt, input, s, left) { // turning over and round, while there is air under you. left: seconds until there isn't
    const S = this; if (S.spill) return; const helped = S.landing || S.excused;
    // Without help the last moment is yours as well: what you have begun you can go on with until you are down. But you can't begin anything then
    const big = left > .18 || S.air < .2 || !helped && Math.abs(S.spinV) > 1.5, f = (input.u ? 1 : 0) - (input.d ? 1 : 0) + (input.pitch || 0); if (!input.u && !input.d) S.armed = 1; // keys held since before the jump don't flip you
    const turn = Math.abs(s) > .1 && big, over = S.armed && Math.abs(f) > .3 && (left > .3 || !helped && Math.abs(S.flipV) > 2), soon = left < .42;
    // Input drives tricks while held. On release, brake rotation; only near landing do we
    // make the shortest correction to a good one: upright, and the board along the hill, whichever end of it is nearer the front.
    S.askS = damp(S.askS, turn ? s : 0, 20, dt); S.askF = damp(S.askF, big && Math.abs(f) > .3 && S.armed ? f : 0, 18, dt); const rate = 12 + 9 * (1 - smooth(.1, .6, left));
    const settle = (at, v, q, on) => clamp((Math.round((at + v * on) / q) * q - at) * rate / 3.6, -7, 7); // on: how many seconds more of this you will turn for, in any case
    S.spinV = damp(S.spinV, turn ? -S.askS * (input.boost ? 7 : 5) : soon && (helped || Math.abs(S.spin) < SLIGHT.spin) ? settle(S.spin + S.spun - S.lag, S.spinV, PI, .05) : 0, turn ? 15 : soon ? rate : 25, dt);
    S.flipV = damp(S.flipV, over ? -S.askF * 6.6 : soon && (helped || Math.abs(S.flip) < SLIGHT.flip) ? settle(S.flip, S.flipV, 2 * PI, .16) : 0, over ? 13 : soon ? rate : 25, dt);
    S.spin += S.spinV * dt; S.flip += S.flipV * dt; const hold = input.jump && S.air > .12; S.grab = damp(S.grab, hold ? 1 : 0, 10, dt); if (hold) S.held += dt;
    { const g = S.log.air(S, dt, s, f, hold); if (g) S.on('grab', g); }
    S.leanV -= 19 * 19 * s * smooth(.2, .5, left) * dt; // there is nothing to lean on up here: what you push with goes into the turn, and you stay upright in it until just before you are down. Leaning over while the board goes round under you is a wobble, twice every turn
  }
  land(h, slope, auto) {
    const S = this, hit = Math.max(0, slope - S.vy), air = S.air; S.vert = null; const half = Math.round(Math.abs(S.spin) / PI), over = Math.round(Math.abs(S.flip) / (2 * PI)), all = S.spin + S.spun - S.lag, off = near(all, PI), was = S.face, pitchError = Math.abs(near(S.flip, 2 * PI)),
      bad = pitchError > 1.1 || Math.abs(off) > 1.15;
    if (!auto && this.botched(all, pitchError, off)) { S.y = h; S.vy = slope; S.air = 0; this.wipe(hit); return; }
    // Let the tail wash out under the rider instead of translating nearly
    // all of a sideways landing into a sharp change of travel direction.
    const deflect = auto ? off * .7 : .38 * Math.tanh(off * .7 / .38);
    S.y = h; S.vy = slope; S.spun = near(all, 2 * PI); S.face = auto ? 0 : S.spun - off; if (half % 2 || !S.face) S.meant = 0; S.flipped = near(S.flip, 2 * PI); const flip = S.flip, spin = S.spin; S.spin = S.flip = S.spinV = S.flipV = S.air = 0; S.hit = Math.min(.9, hit / 13) * (1 - .45 * smooth(.05, .35, auto ? 0 : powder(S.x, S.t))); /* powder takes some of it */ S.th = S.dir - deflect; S.yaw -= deflect; S.spun += S.lag - deflect; S.safe = Math.max(S.safe, .15); // land pointing off to one side and that is where you go
    if (bad && !auto) { const severity = Math.max(smooth(1.1, 2.2, pitchError), smooth(1.15, PI / 2, Math.abs(off)));
      S.v *= .9 - .28 * severity; S.shake = .24 + .56 * severity; S.combo = S.pending = 0; S.log.line(); S.on('land', { hit, air, bad }); return; }
    if (S.fell) { S.pending = S.held = 0; S.log.line(); S.on('land', { hit, air, fell: true }); return; }
    const did = S.log.land({ spin, flip, face: was, air, held: S.held, out: S.bail != null && !S.decked });
    const pts = Math.round(S.pending) + (auto ? 0 : did.half * 250 + (was && did.half ? 150 : 0) + did.over * 900 + Math.round(S.held * 40) * 10 + (air > .9 ? Math.round(air * 15) * 10 : 0) + did.pts); S.pending = 0; const trick = did.half > 0 || did.over > 0 || S.held > .3 || !auto && did.own || pts > 400;
    if (trick) this.earn(pts); S.on('land', { hit, air, half: did.half, over: did.over, flip, tube: S.tube, from: was, held: S.held, pts, trick, auto, words: did.words }); S.held = 0;
  }
  // have you made a mess of it? And then: over you go. You lose the trick and the chain, and get up riding forwards
  botched(all = this.spin + this.spun - this.lag, out = near(this.flip, 2 * PI), off = near(all, PI)) { return !this.landing && !this.excused && !this.spill && spills(out, off, this.spin); }
  wipe(hit = 4) {
    const S = this; S.spill = new Spill({ v: S.v, flip: near(S.flip, 2 * PI), rate: S.flipV, side: Math.sign(S.spin) || 1 }); this.square(); S.spun = near(S.spin + S.spun, 2 * PI); S.flipped = near(S.flip, 2 * PI);
    S.face = S.meant = S.spin = S.flip = S.spinV = S.flipV = S.askS = S.askF = S.skid = S.skidV = S.grab = S.held = S.load = S.combo = S.pending = 0; S.th = S.dir; S.safe = Math.max(S.safe, .15); S.hit = .9; S.shake = .75; S.log.line(); S.on('wipe', hit);
  }
  earn(pts) { const S = this; S.combo++; S.chain = 4.5; S.score += Math.round(pts) * S.combo; S.boost = Math.min(1, S.boost + pts / 3600); S.v = Math.min(TOP, S.v + Math.min(5, pts / 450)); }

  // a slide you didn't get on top of: it is solid, so your head stops at the bottom of it and your side slips off the side of it
  pipe(f, dt) {
    const S = this, top = railTop(S.t, f), low = top - PIPE * 2 - 1.75, dx = S.x - centre(S.t) - f.off, in_ = PIPE + .35 - Math.abs(dx); if (in_ <= 0 || S.y >= top - .3 || S.y <= low) return;
    if (S.y < low + 1.1) { const fall = (railTop(S.t + 1, f) - railTop(S.t - 1, f)) / 2 * S.v; S.y = damp(S.y, low, 30, dt); if (S.vy > fall - 1) S.vy = fall - 1; } else S.x += (Math.sign(dx) || 1) * Math.min(in_, 7 * dt);
  }
  rail(ground, ox, oy, ot) { // catch it from above, or run straight on at the near end. ox, oy, ot: where you were a moment ago
    const S = this, r = sideRail(S.t, S.x, S.y) || railAt(S.t, S.x) || railAt(S.t + 16, S.x); if (!r) return false; const fell = !ground && this.onto(r, ox, oy, ot); if (!fell && (S.safe > .3 || S.loose > 0)) return false; const x = centre(S.t) + r.off, dx = x - S.x; if (S.t < r.from || r.tube && ground) return false; const y = railTop(S.t, r), up = S.y - y, w = r.tube || r.wide ? 1.25 : 1; /* a pipe is wider than a bar, and can be come at a little low */
    if (!fell) { if (ground ? S.t > r.from + 3 || Math.abs(dx) > .75 : S.vy - (railTop(S.t + 1, r) - railTop(S.t - 1, r)) / 2 * S.v > .8 || Math.abs(dx) > 1.5 * w || up > 1.3 || up < (r.tube || r.wide ? -1.1 : -.5)) return false;
    if (!ground && (up > .25 || Math.abs(dx) > .7 * w)) { S.x += dx * .02 * (r.tube || r.wide ? S.help : 1); return false; } } // the slightest pull
    { const over = this.botched(undefined, undefined, 0), thin = !r.tube && !r.wide; if (thin && (over || S.spill)) { if (over) { S.vy = Math.max(S.vy * -.2, 1.5); S.loose = 1.2; this.wipe(6); } return false; } // on to a bar with your back, and you are off it again
      if (over) { this.wipe(6); } }
    return this.grip(r.tube ? 1 : 0, 0, r.wide ? null : r.ice ? wayTurn(S.t) : heading(S.t));
  }
  grip(tube, again = 0, tangent = heading(this.t), boardHeading = this.th) { // you have hold of something to grind along: a rail, a pipe or the edge of a slide. again: how long you had been on it, if it only threw you off for a moment
    const angle = boardHeading - this.spin - this.spun - this.twist + (this.slid || 0) - tangent;
    this.fifty = !tube && tangent !== null && Math.abs(Math.cos(angle)) >= Math.SQRT1_2;
    this.justCaught = true;
    const S = this, half = Math.round(Math.abs(S.spin) / PI), over = Math.round(Math.abs(S.flip) / (2 * PI)); S.pending += half * 250 + over * 900 + (again ? 0 : 200); S.spun = near(S.spin + S.spun - S.lag, 2 * PI); S.face = Math.round(S.spun / PI) * PI; S.spun += S.lag; S.flipped = near(S.flip, 2 * PI); S.spin = S.flip = S.spinV = S.flipV = S.air = 0; S.grind = again || .001; S.tube = tube; S.hit = .25; S.on('grind'); return true;
  }
  // you were over it and now you are under it: you have landed on it, however fast you were falling, however long it is since the last
  // look, and even if you have only just let go of it
  onto(r, ox, oy, ot) { const S = this; if (S.t < r.from || S.t > r.to) return false; const a = oy - railTop(ot, r), b = S.y - railTop(S.t, r); if (a < -.02 || b > 0 || a <= b) return false; const u = a / (a - b), t = ot + (S.t - ot) * u; return Math.abs(ox + (S.x - ox) * u - centre(t) - r.off) < (r.tube ? PIPE + .15 : .7); }
  // the slide or the duct your jump is lined up with: how long until the last good place to come down on it, and how high that is. T is less than nothing once you are past that. Null if there is none, or you are under it
  lined() { const S = this, f = S.keep && (aloft(S.t) || aloft(S.t + 16)); if (!f) return null; const to = f.to - 28, T = (to - S.t) / Math.max(1, S.v * Math.cos(S.dir)); return S.y > railTop(Math.max(S.t, f.from), f) - (S.t < f.from ? 9 : 1.4) ? { f, T, y: railTop(to, f) } : null; }
  // still in the air when the pipe ends, over the middle of it and going its way: you go on over the open part, and round the bends with it
  follow(ox, ot) {
    const S = this, f = S.assist && S.keep && flume(ot), w = f?.way; if (!w || S.t <= f.to || S.help < .5) return false; const q = w.at(0, {}), l = S.x - centre(S.t), up = S.y - q.y - CUP + Math.sqrt(CUP * CUP - Math.min(4, l * l)); if (Math.abs(l) > 1.8 || up < .1) return false;
    this.settle(); S.way = w; S.along = Math.max(0, S.t - q.t); S.q = w.at(S.along, S.q || {}); /* all of it, now: the camera and your body look at it before the next step does */ S.across = Math.asin(l / CUP); S.acrossV = S.reach = S.off = S.grind = 0; S.over = up; S.vy -= q.g * S.v; S.early = 9; S.on('chute', w); return true;
  }
  // The rest of a slide, out over the drop. The open chute is something to land in, from however high; get to it from below or from
  // the side and it is in your way. The covered pipe that feeds it is round, and you glance off that
  slide(ox, oy, ot, auto, dt) {
    const S = this, OUT = CUP * Math.sin(ARC), LIP = CUP * (1 - Math.cos(ARC)), TALL = 1.7, rim = q => q.y + rimAt(q);
    for (const w of slides(S.t)) {
      const b = w.box ||= [w.P, w.feed].map(P => [0, 1, 2].map(a => [Math.min(...P.map(p => p[a])) - 8, Math.max(...P.map(p => p[a])) + 8])), in_ = b => [S.x, S.y, S.t].every((v, a) => v > b[a][0] && v < b[a][1]);
      if (in_(b[0])) { const at = (x, t) => { const n = along(w.P, x, t); if (!n || n.d > OUT + BODY || n.s < 1 || n.s > w.len - 8) return null; const q = w.at(n.s, {}); return { ...n, q, y: q.y + CUP - Math.sqrt(CUP * CUP - Math.min(n.d, OUT) ** 2) }; }, n = at(S.x, S.t), o = n && at(ox, ot);
        if (o && S.loose <= 0 && S.gone !== w && Math.abs(n.d - RIM) < .35 && oy >= rim(o.q) - .05 && S.y <= rim(n.q)) { this.board(w, n, auto, Math.sign(n.l) || 1); return true; } // on to the edge of it
        if (!n || n.d > OUT) { if (S.gone === w) S.gone = null; } else if (o && oy >= o.y - .05 && S.y <= n.y) { if (S.gone !== w || n.d < 1.7) { this.board(w, n, auto); return true; } S.x += Math.sign(n.l) * Math.cos(n.q.a) * (OUT + BODY + .02 - n.d); S.t -= Math.sign(n.l) * Math.sin(n.q.a) * (OUT + BODY + .02 - n.d); S.gone = null; continue; } // on your way over the side of it, on purpose: over you go
        if (n && S.y < n.q.y + LIP && S.y + TALL > n.q.y - .2) { const c = Math.cos(n.q.a), e = Math.sin(n.q.a), sg = Math.sign(n.l) || 1, rise = n.q.g * S.v; if (n.d < OUT && (!o || oy + TALL <= o.q.y)) { S.y = Math.min(S.y, n.q.y - .2 - TALL); S.vy = Math.min(S.vy, rise - .5); } /* your head, on the bottom of it */ else if (S.y < n.y - .05 && (!o || o.d >= n.d)) this.strike(sg * c, -sg * e, OUT + BODY + .02 - n.d, 'wall'); } }
      if (w.feed && in_(b[1])) { const R = PIPE, n = along(w.feed, S.x, S.t); if (!n || n.d > R + BODY) continue; const o = along(w.feed, ox, ot), over = p => p.y + Math.sqrt(R * R - Math.min(p.d, R) ** 2), sg = Math.sign(n.l) || 1, c = Math.cos(n.a), e = Math.sin(n.a), mouth = S.t > w.from - 14 && S.t < w.from + 2; // the last of it, which comes round over the ramp: that is the way on, and in nobody's way
        if (n.d < R && o && oy >= over(o) - .05 && S.y <= over(n)) { const rate = clamp((over(n) - over(o)) / dt, -20, 9), v = S.vy - rate; S.y = over(n) + .02; if (mouth) { S.vy = Math.max(S.vy, (railTop(w.from + 1, w.pipe_ ||= { tube: true, from: w.from }) - railTop(w.from, w.pipe_)) * S.v); continue; } S.vy = rate + clamp(-v * .3, 2.2, 6); S.dir = S.th = clamp(S.dir + sg * .22, -1.45, 1.45); S.hit = Math.max(S.hit, .3); S.keep = 0; S.excused = 1; S.on('hop', S.vy); }
        else if (!mouth && S.y < over(n) - .05 && S.y + TALL > n.y - R) { if (n.d < R && o && oy + TALL <= o.y - R + .1) { S.y = Math.min(S.y, n.y - R - TALL); S.vy = Math.min(S.vy, n.g * S.v - .5); } else this.strike(sg * c, -sg * e, R + BODY + .02 - n.d, 'wall'); } }
    } return false;
  }
  board(w, n, auto, rim = 0) { // down into a chute part of the way along it, or on to one of its edges
    const S = this, boardHeading = S.th, turn = S.dir - n.q.a, side = S.v * Math.sin(turn); S.v = Math.max(9, S.v * Math.cos(turn)); S.vy -= n.q.g * S.v; if (!rim) { S.pending += 200; this.land(n.y, 0, auto); } this.settle(); S.way = w; S.along = n.s; S.q = w.at(n.s, S.q || {}); S.over = S.vy = S.air = S.grind = S.off = S.loose = 0; S.gone = null; S.across = Math.asin(clamp(n.l / CUP, ...(rim ? [-.8, .8] : [-.62, .62]))); S.acrossV = rim ? 0 : clamp(side / CUP, -1.6, 1.6); S.dir = S.th = n.q.a; S.keep = 0; S.armed = 0; S.early = 9; S.bail = null; S.tube = 1; S.on('chute', w); if (rim) this.perch(rim, n.q, undefined, boardHeading);
  }
  onRail(dt, input, auto) {
    const S = this, s = clamp(input.r - input.l + input.axis, -1, 1); S.grind += dt; const r = sideRail(S.t, S.x, S.y) || railAt(S.t, S.x), turn = r?.ice ? wayTurn : heading, th = turn(S.t); S.dir = damp(S.dir, th, 14, dt); S.th = S.dir; S.v += ((S.v < 26 ? 5 : .6) + S.boosting * Math.max(0, TOP - S.v)) * dt; S.t += Math.cos(S.dir) * S.v * dt; S.x += Math.sin(S.dir) * S.v * dt; if (auto) S.pending = 0; else S.pending += (S.tube ? 260 : S.fifty ? 550 : 500) * dt; S.boost = Math.min(1, S.boost + .12 * dt); S.load = input.jump ? Math.min(1, S.load + dt * 2.4) : damp(S.load, 0, 10, dt);
    const n = r?.plaza || r?.ice || r?.step ? sideRail(S.t, S.x, S.y) : railAt(S.t, S.x); if (r?.way && !n) { this.enter(r.way); return; } if (!r || !n) { S.vy = -.2 * S.v; if (r?.edge?.over) { S.dir = S.th = S.dir + .2 * r.edge.over; S.x += .4 * r.edge.over; } this.leave(r?.edge?.over ? .5 : 3.2); S.loose = .4; return; } S.x = damp(S.x, centre(S.t) + n.off, 14, dt); const y = railTop(S.t, n); S.vy = damp(S.vy, (y - S.y) / dt, 20, dt); S.y = y;
    const out = this.leaning(dt, s, input.d, turn(S.t + S.v * .5) - turn(S.t - S.v * .15)), off = (go, up, loose) => { S.off = 0; S.dir += go * .24; S.th = S.dir; S.x += go * .3; this.leave(up); S.keep = 0; S.loose = loose; }; if (S.early < .16) { if (Math.abs(s) > .5) off(Math.sign(s), 5 + S.popLoad * 4.5, 1.4); else { this.leave(5 + S.popLoad * 4.5); S.loose = .5; } } // let go of jump and you are off, and it doesn't grab you back
    else if (out) off(out, 2.2, 1.4); // or lean, and you are off that side, and nothing brings you back
  }
  // Whatever you are grinding holds you: dips and bends don't throw you off it, and nor does steering round a bend with it, or still holding the way
  // that got you on, unless you go on and on with it. Leaning off it is a lean that is neither, and lasts. bend: how much it turns just here.
  // rim: which edge of a slide it is, if it is one. In is only back into the slide, and out is a long way down.
  // Returns which way you are getting off, or 0
  fresh = 0; // 1 when you have only just got on, and how you were steering as you did is still to be seen. -1 when it has been
  leaning(dt, s, brake, bend, rim = 0) {
    const S = this, go = Math.abs(s) > .45 && !brake ? Math.sign(s) : 0; // on the brakes you are turning the board, not getting off
    if (S.fresh > 0 || !S.fresh && S.grind && S.grind < dt + .002) { S.off = 0; S.same = Math.abs(s) > .3 ? Math.sign(s) : 0; } S.fresh = 0; if (s * S.same < .3) S.same = 0;
    S.off = !go ? 0 : (S.off * go > 0 ? S.off : 0) + go * dt * Math.min(go === S.same ? .25 : 1, bend * go > .05 ? !rim ? .15 : go === rim ? .08 : .5 : go === rim ? .65 : 1); return Math.abs(S.off) > (S.assist ? .4 : .25) ? go : 0;
  }
  // The little train. All of it is solid, from whichever way you come at it, and the sides carry you along; the ramp at the back of
  // it, or a jump, puts you on top. Once you are up there it is a floor like any other, except that it moves.
  // S.by is where you were against it a moment ago: whether you were over it or under it then is what says if you have come down
  // on to a roof or are trying to come up through one. How fast you are falling doesn't: the ramps on it come up to meet you
  train(dt, s) {
    if (this.air && this.over_t > 1) s *= .5; // going from one roof to the next, a touch on the steering doesn't take you off the side
    const S = this, T = S.tram; let { u, l, q } = T.find(S); const was = S.by; S.by = null; if (Math.abs(s) > .6 || !S.air) S.brink = 0; if (u < -14 || u > LONG_ + 3 || Math.abs(l) > 6) return; const W = half(u); let h = top(u, l), up = S.y - q.y - h;
    if (!S.air && S.assist && S.beside <= 0 && u < 3 && Math.abs(l) < 4 && S.lean * l <= .1 + .2 * Math.abs(l)) { S.x -= l * 1.6 * dt; S.th += clamp(q.a - l * .08 - S.th, -.3, .3) * 3 * dt; } // near the foot of the ramp, and not steering away: a little help on to it
    if (S.air && u < LONG_ && (S.brink || S.over_t && Math.abs(s) < .6) && S.t < T.line.to + FORK - 24) { S.x -= (l - S.brink * W) * (S.brink ? 7 : 3) * dt; S.dir += (q.a - S.dir) * (1 - Math.exp(-6 * dt)); S.th = S.dir; } // in the air from one roof to the next you stay over the train, or over the edge of it if you were on that, unless you steer off it
    if (was && Math.abs(was.l) >= FIN && Math.abs(l) < FIN && h > was.h + .4 && up < 0 && was.up > -.05) { const d = Math.sign(was.l) * (FIN + .02) - l; S.x += d / Math.cos(q.a); l += d; h = top(u, l); up = S.y - q.y - h; } // the side of what stands on the roof of the one in front
    const a = Math.abs(l), lip = S.air && Math.abs(a - W) < .36; if (lip) up -= RAIL_ - .03; // the rail along the edge
    S.by = { u, l, h, up }; if (u < 0 || u > LONG_ || S.y < q.y - 3) return; const high = was && was.up > -.05, stood = a < W + (S.beside > 0 ? 0 : .25) || lip && (S.beside <= 0 || S.brink);
    if (high && was.u >= 0 && Math.abs(was.l) < half(was.u) + .25 && h > was.h + .5 && up < -STEP) { u = was.u + .02; h = was.h; S.t = T.place(u); S.v = Math.max(S.v, T.v); up = S.y - q.y - h; S.by = { u, l, h, up }; } // the end wall of the coach behind, coming up on you over the open car
    const over = high && h < was.h + .5, foot = u < 3, step = foot ? 1.6 : u < 9 && !S.air ? .7 : STEP, fromAbove = was && was.up >= (lip ? -.12 : -.05) && was.u >= 0 && Math.abs(was.l) < half(was.u) + (lip ? .6 : .25), on = stood && up <= .05 && (over ? fromAbove && (up < 0 || up < was.up) : S.beside <= 0 && (fromAbove || !S.air && up > -step && foot) && (foot || S.vy - q.g * S.v < 1.5)); // from above, always. From beside it, only as high as you could step, or at the foot of the ramp
    if (on) {
      const flew = S.air, edge = lip && u > 2 && !S.spill && !this.botched(undefined, undefined, 0); S.off = 0; if (lip && u > 2 && !edge && a > W - .3) { const d = Math.sign(l) * (W - .3) - l; S.x += d / Math.cos(q.a); l += d; } // on your back, you don't get hold of the rail: you lie on the roof beside it
      if (flew) {
        // Match a passing roof on first contact. Within the normal 4 m/s braking range let onRoof blend speeds.
        if (!S.rode && S.v * Math.cos(S.dir - q.a) < T.v - 4) { S.v = T.v; S.dir = S.th = q.a; }
        if (!edge) { S.pending += 200; this.land(q.y + h, q.g * S.v, false); }
      } S.y = q.y + h; S.vy = q.g * S.v; S.roof = { u, l, g: q.g, h, free: 0, climb: 0 }; S.sink = S.soft = 0; if (edge) { this.hook(Math.sign(l), q, s); return; } S.brink = 0; if (!flew) S.hit = Math.max(S.hit, .2); S.on('roof'); return; }
    if (a < W + BODY && up < -.05 && !(over && a >= W)) {
      const c = Math.cos(q.a), clear = (W + BODY + .08) / c;
      let sg = Math.sign(was?.l || l) || 1;
      // A passing nose can hit a stationary rider. Check the tunnel wall before choosing a side.
      const n = S.under || S.nigh;
      if (n && q.x - clear < centre(S.t) - aside(n, S.t) - WIDE + BODY + .25) sg = 1;
      S.x = q.x + sg * clear;
      S.by.l = sg * clear * c;
      if (!was || was.u > LONG_ || a < W || sg * Math.sin(S.dir - q.a) < .08) {
        S.dir = S.th = clamp(q.a + sg * Math.atan2(5, Math.max(6, S.v)), -1.4, 1.4);
        S.shake = Math.max(S.shake, .18);
        S.beside = .35;
      }
      if (!S.air) S.y = height(S.x, S.t);
    }
  }
  // off the top of it, whichever way that is. side: you were on the rail along this edge, and are going on along it
  unroof(q, u, l, up, turn, why, side = 0) { const S = this, v = q.g * S.v; S.roof = null; S.rim = S.reach = S.tube = 0; S.beside = 1.1; this.leave(0); S.grind = 0; S.vy = v + up; S.dir = S.th = clamp(S.dir + turn, -1.4, 1.4); S.keep = 0; S.over_t = S.assist && !turn ? 1 : 0; S.rode = 1; S.brink = side; S.air = .001; S.by = { u, l, h: top(u, l), up: S.y - q.y - top(u, l) }; if (why) S.on(why); }
  // what is the same up there, wherever you stand
  aboard(dt, input) { const S = this; S.sink = damp(S.sink, 0, 12, dt); S.soft = S.wall = 0; S.load = input.jump ? Math.min(1, S.load + dt * 2.4) : damp(S.load, 0, 10, dt); const want = S.tram.v + (input.d ? -4 : input.u ? 11 : 7) + S.boosting * 12; S.v = damp(S.v, want, input.d ? 1.6 : 1.1, dt); } // your own way along it, on top of the way it is going
  onRoof(dt, input, s) {
    const S = this, T = S.tram, R = S.roof; if (!T?.line) { S.roof = null; S.rim = S.grind = 0; this.leave(3); return; } if (S.rim) return this.onVerge(dt, input, s); let { u, l, q } = T.find(S); const past = u, was = R.h;
    this.aboard(dt, input); S.edge = damp(S.edge, clamp(S.lean, -1, 1), 14, dt); S.pending += 110 * dt; R.free -= dt;
    S.th += S.lean * 1.35 * dt; const home = q.a - (S.assist ? clamp(l * .16, -.3, .3) : 0); S.th += (home - S.th) * (1 - Math.exp(-(Math.abs(s) > .15 ? .8 : S.assist ? 4 : 1.6) * dt)); S.th = clamp(S.th, q.a - .8, q.a + .8); S.dir = damp(S.dir, S.th, 11, dt);
    S.x += Math.sin(S.dir) * S.v * dt; S.t += Math.cos(S.dir) * S.v * dt; ({ u, l, q } = T.find(S)); let h = top(u, l); if (h > was + .5) { S.t = T.place(past); S.v = T.v; u = past; h = was; } // back against the end wall of a coach: it doesn't lift you on to its roof
    const go = Math.sign(l), a = Math.abs(l), out = s * go > -.3 && Math.sin(S.dir - q.a) * go > -.02;
    if (!S.spill && u > 2.5 && u < LONG_ - .8 && a > verge(u) && (out && R.free <= 0 || a > half(u) - .04)) { if (was > top(u, FIN) + .5) { S.y = q.y + was; l = go * (FIN + .02); S.x = q.x + l / Math.cos(q.a); this.unroof(q, u, l, 1, go * .08, '', go); S.beside = S.onit = 0; return; } /* down the side of it */ S.y = q.y + top(u, go * FIN); S.brink = 0; this.hook(go, q, s); return; } // as far over as you can go: you are up on the rail that runs along the edge
    if (a > half(u) + .2) { S.y = q.y + h; this.unroof(q, u, l, u > 2.5 ? 2.2 : .8, go * .16); return; }
    if (S.t > T.line.to + FORK - 8) { S.y = q.y + h; this.unroof(q, u, l, 6, .05, 'alight'); S.over_t = 0; return; } // here it goes off to the left, in the dark, and you go straight on
    if (u > LONG_ || u < -.5) { S.y = q.y + was; this.unroof(q, u, l, 1.5, .12); return; }
    if (S.early < .16) { S.y = q.y + Math.max(was, h); const n = 4.4 + S.popLoad * 4.2 + clamp(R.climb || 0, 0, 9), side = Math.abs(s) > .6 ? Math.sign(s) * .2 : 0; this.unroof(q, u, l, n, side); if (!side) S.beside = .25; return; }
    if (h < was - .5) { S.y = q.y + was; this.unroof(q, u, l, Math.max(0, Math.min(7, (R.climb || 0))) + .8, 0); S.over_t *= 2; S.beside = .12; return; } // off the end of a roof, or off a ramp
    S.y = q.y + h; S.vy = q.g * S.v; R.climb = damp(R.climb || 0, (h - was) / dt, 30, dt); R.u = u; R.l = l; R.h = h; R.g = q.g + (top(u + .8, l) - top(u - .8, l)) / 1.6 * (Math.abs(top(u + .8, l) - top(u - .8, l)) < 1 ? 1 : 0);
  }
  // There is a rail along each edge of it, from the ramp right up to the front, for anybody to grind. It holds on to you as the lip of a slide does:
  // lean out and you are off over the side, lean in and you are back on the roof. Where a coach ends and an open car begins you drop, and there it is again below you
  hook(side, q, s) { const S = this, board = S.th; S.rim = side; S.edged = 1; S.reach = S.off = S.sink = S.soft = 0; S.same = Math.abs(s) > .3 ? Math.sign(s) : 0; S.dir = S.th = q.a; S.vy = q.g * S.v; this.grip(0, S.brink ? S.onit : 0, q.a, board); S.brink = 0; S.fresh = -1; }
  onVerge(dt, input, s) {
    const S = this, T = S.tram, R = S.roof, sd = S.rim; let { u, l, q } = T.find(S); const was = R.h; S.grind += dt; this.aboard(dt, input); S.edge = damp(S.edge, 0, 14, dt); S.pending += (S.fifty ? 550 : 500) / (1 + S.grind / 3) * dt; S.boost = Math.min(1, S.boost + .12 * dt);
    S.t += Math.cos(q.a) * S.v * dt; q = T.at(S.t, T.q); u = T.along(S.t) - T.along(T.tail); let h = top(u, FIN); if (h > was + .5) { S.t = T.place(R.u); S.v = Math.max(S.v, T.v); u = R.u; h = was; q = T.at(S.t, T.q); } // the end of the coach behind has come up on you: it takes you along, and doesn't lift you on to its roof
    l = damp(l, sd * (half(u) - .02), 16, dt); S.x = q.x + l / Math.cos(q.a); S.dir = S.th = damp(S.dir, q.a, 14, dt); const y = q.y + h + RAIL_ * smooth(0, .12, S.grind), go = this.leaning(dt, s, input.d, 0, sd), on = S.grind; // on: how long
    if (S.t > T.line.to + FORK - 8) { S.y = y; this.unroof(q, u, l, 6, .05, 'alight'); return; } if (u > LONG_ - .8) { S.y = y; this.unroof(q, u, l, 1.5, sd * .05); return; }
    if (S.early < .16) { S.y = y; const n = 4.4 + S.popLoad * 4.2 + clamp(R.climb, 0, 9), side = Math.abs(s) > .6 ? Math.sign(s) : 0; this.unroof(q, u, l, n, side * (side === sd ? .2 : .05), '', side ? 0 : sd); if (side !== sd) S.beside = .1; S.onit = on; return; } // up off it, and down on it again, or over on to the roof, or out into the snow
    if (h < was - .5) { S.y = q.y + was + RAIL_; this.unroof(q, u, l, clamp(R.climb, 0, 7) + .8, 0, '', sd); S.beside = 0; S.onit = on; return; }
    if (go === sd) { S.y = y; this.unroof(q, u, l, 2.2, sd * .16); return; }
    if (go && Math.abs(verge(u) - half(u)) < .2) { S.rim = S.grind = S.off = 0; R.free = .6; l = sd * (half(u) - .42); S.x = q.x + l / Math.cos(q.a); S.dir = S.th = q.a - sd * .06; S.hit = Math.max(S.hit, .15); }
    R.climb = damp(R.climb, (h - was) / dt, 30, dt); S.y = y; S.vy = (q.g + R.climb / Math.max(8, S.v)) * S.v; R.u = u; R.l = l; R.h = h; const e = .8; R.g = q.g + (Math.abs(top(u + e, FIN) - top(u - e, FIN)) < 1 ? (top(u + e, FIN) - top(u - e, FIN)) / (2 * e) : 0); S.climb = R.g * S.v;
  }
  // Whatever hangs out over the drop (solid.js): the water park, the fair, the windmill, anything there that is drawn and is not a street or a slide.
  // You land on the thing itself and ride along it wherever it goes, up a small step, down a stair, round with it if it turns. A wall turns you
  // aside, and a steep roof lets you slide off it. It only ever goes one way in the end: over the edge, and down through the clouds to the run
  deck(ox, oy, ot, dt) { // in the air, a moment later: have you come down on something, or run into it?
    const S = this, W = S.solid; S.brushed -= dt; const far = Math.hypot(S.x - ox, S.y - oy, S.t - ot); if (!W.gather(S.x, S.y + .8, -S.t, 1.6 + far)) return false;
    for (const last of [false, true]) { const f = W.floor(S.x, -S.t, S.y - .02, Math.max(oy, S.y) + .12 + 1.2 * Math.hypot(S.x - ox, S.t - ot), S.deck_ ??= {}), p = f && W.speed(f.it, S.x, f.y, -S.t);
      if (f && S.vy - p[1] - (f.gx * (Math.sin(S.dir) * S.v - p[0]) + f.gt * (Math.cos(S.dir) * S.v - p[2])) < .5) { const air = S.air; this.land(f.y, p[1] + (f.gx * Math.sin(S.dir) + f.gt * Math.cos(S.dir)) * S.v, false); S.roof = { it: f.it, u: 0, l: 0, h: 0, g: 0, slip: [0, 0], climb: f.it.o.mesh.userData.plaza ? S.vy : 0, up: 0, under: 0 }; S.knocks = S.keep = 0; S.sink = S.soft = 0; if (air > .35) S.on('deck', f.it.o.wet); return true; }
      if (last) return false; const up = W.roof(S.x, -S.t, oy + TALL - .3, S.y + TALL); if (up !== null && S.vy > 0) { S.y = up - TALL; S.vy = Math.min(S.vy, -.5); } /* your head, on the bottom of it */ if (!this.beside_(ox, ot, [.5, 1.1, 1.5])) return false; } // put to one side by a wall, there may be something under you there
  }
  beside_(ox, ot, heights) { const S = this, q = S.solid.wall(ox, -ot, S.x, -S.t, heights.map(h => S.y + h), BODY, S.wall_ ??= {}); if (!q) return false; const was = S.dir, mall = q.it.o.mesh.userData.plaza, again = S.brushed > 0, v = S.v; this.strike(q.nx, q.nt, q.depth, 'wall', mall || again); if (mall) S.v += (v - S.v) * .55; /* it turns you along, and doesn't punish you for it */ S.grain = mall && Math.abs(S.x - centre(S.t) - MALL_X) < 22 && S.y < plazaFloor(S.t) + 20 ? heading(S.t) : S.dir; if (again && Math.abs(S.dir - was) > .5) S.v *= .8; /* into a corner, not back and forth across it */ S.brushed = .5; return true; }
  off_(why) { // up and off it, with whatever way it had on it
    const S = this, R = S.roof, p = S.solid.speed(R.it, S.x, S.y, -S.t), x = Math.sin(S.dir) * S.v + p[0] + R.slip[0], t = Math.cos(S.dir) * S.v + p[2] + R.slip[1]; S.roof = null; S.v = Math.max(why ? 0 : 4, Math.hypot(x, t)); S.dir = S.th = clamp(Math.atan2(x, Math.max(t, .05)), -1.45, 1.45); S.vy = clamp(p[1], -6, 6) + R.climb; S.bail = S.y; S.decked = 1;
  }
  go_(up = 0) { const S = this, vy = S.vy; this.leave(up); S.vy = Math.min(vy + up, 13); S.keep = 0; S.loose = .3; }
  onDeck(dt, input, s) {
    const S = this, R = S.roof, W = S.solid, ox = S.x, ot = S.t, oy = S.y; S.brushed -= dt; if (!W.list.includes(R.it)) { this.off_(); this.go_(); return; }
    S.sink = damp(S.sink, 0, 12, dt); S.soft = S.wall = 0; S.edge = damp(S.edge, clamp(S.lean, -1, 1), 14, dt); S.load = input.jump ? Math.min(1, S.load + dt * 2.4) : damp(S.load, 0, 10, dt);
    S.th = clamp(S.th + S.lean * (2.15 - .95 * smooth(12, 46, S.v)) * dt, -1.45, 1.45); S.dir = damp(S.dir, S.th, 9, dt); const sx = Math.sin(S.dir), ct = Math.cos(S.dir), gx = R.gx || 0, gt = R.gt || 0, g = gx * sx + gt * ct, steep = Math.hypot(gx, gt);
    S.v += (-12 * Math.min(0, g) / Math.hypot(1, g) - .3 - .0021 * S.v * S.v - Math.abs(S.lean) * .5 + (input.d ? -11 : 6 * (1 - smooth(11, 25, S.v)) * (1 - smooth(.5, 3, R.up))) + S.boosting * Math.max(0, TOP - S.v) * 1.1) * dt; S.v = Math.max(S.v, input.d ? .02 : 5 * (1 - smooth(.5, 3, R.up)));
    { const k = steep > .75 ? 9.8 / (1 + steep * steep) : 0, w = Math.exp(-(steep > .75 ? .4 : 6) * dt); R.slip[0] = (R.slip[0] - gx * k * dt) * w; R.slip[1] = (R.slip[1] - gt * k * dt) * w; const q = Math.hypot(...R.slip); if (q > 16) { R.slip[0] *= 16 / q; R.slip[1] *= 16 / q; } } // too steep to stand on: down you go, whichever way that is
    S.x += (sx * S.v + R.slip[0]) * dt; S.t += (ct * S.v + R.slip[1]) * dt; const went = Math.hypot(S.x - ox, S.t - ot);
    if (S.early < .16) { const n = 4.4 + S.popLoad * 4.2; this.off_(1); S.vy = Math.max(S.vy, 0); this.go_(n); return; }
    if (!W.gather(S.x, S.y + .8, -S.t, 1.9 + went)) { this.off_(1); this.go_(); return; } if (this.beside_(ox, ot, [.62, 1.1, 1.5])) W.gather(S.x, S.y + .8, -S.t, 1.9 + went);
    let f = W.floor(S.x, -S.t, S.y - .45 - went * (1 + steep), S.y + STEP + .15 + went * clamp(g, 0, 1.2), S.deck_ ??= {}); { const over = W.floor(S.x, -S.t, S.y + .3, S.y + 1.5, S.lid ??= {}); R.under = over ? R.under + dt : 0; if (R.under > .07) f = over; } /* no room for you under that: you are up on it */ const rate = f ? (f.y - oy) / dt : 0;
    if (!f || R.climb - GRAVITY * dt - rate > 3 + Math.max(0, S.v - 24) * .16 && S.v > 7) { this.off_(1); this.go_(); return; }
    if (S.loose <= 0 && !S.spill && R.it.o.mesh.userData.plaza) { const e = plazaRail(S.t, S.x, S.y); /* lean on the edge of a floor in the mall and you are up on it, as you are on the edge of a slide. Come at it any squarer and over you go */ if (e?.edge && S.t > e.from + 1 && S.t < e.to - 4 && Math.abs(S.x - centre(S.t) - e.off) < .42 && Math.abs(S.dir - heading(S.t)) < .55) { S.roof = null; S.y = railTop(S.t, e); this.grip(0); return; } }
    S.y = Math.max(f.y - .10, damp(oy + clamp(f.y - oy, -.6, .6), f.y, 24, dt)); if (f.y > oy && !R.under) S.v = Math.sqrt(Math.max(0, S.v * S.v - 24 * (f.y - oy))); /* going up costs you what it costs a ball */ R.up = damp(R.up, Math.max(0, rate), 5, dt); R.climb = clamp(damp(R.climb, rate, 26, dt), -14, 9); S.vy = R.climb; R.it = f.it; R.gx = damp(gx, f.gx, 30, dt); R.gt = damp(gt, f.gt, 30, dt); R.g = R.gx * sx + R.gt * ct; 
    if (S.t > (S.best ?? -1e9) + 4 || !S.idle) { S.best = S.t; S.idle = 1e-9; } else if (!input.d) S.idle += dt; // not getting anywhere, in a corner or round and round: you are thrown clear, harder each time, and after that you are back on the hill
    if (S.idle > (S.knocks ? 1.6 : 5)) { S.idle = 1e-9; S.best = S.t; if (++S.tries > 4) { S.dream = .001; S.lost = 1; S.tries = 0; S.roof = null; } else { const q = S.knocks && S.wall_; this.hop(5 + S.tries * 2.5); if (q) S.dir = S.th = clamp(Math.atan2(q.nx, Math.max(q.nt, .25)), -1.3, 1.3); /* away from what you were up against */ } S.knocks = 0; }
  }
  // off the end of the pipe and down into the chute that goes through the water park, or the windmill. You are in a half pipe:
  // the bends throw you up the walls, you can carve up them yourself, and jump, and you always come down in it again
  enter(w) { this.settle(); const S = this, q = w.at(0, this.q ||= {}); S.way = w; S.along = 0; S.over = Math.max(0, S.y - q.y); S.vy = 0; S.tip = S.across = S.acrossV = S.reach = 0; S.air = .001; S.grind = 0; S.spin = S.spinV = S.flip = S.flipV = S.held = S.grab = S.askF = S.askS = 0; S.armed = 0; S.early = 9; S.on('chute', w); }
  // Along each side of it is a round lip, and that can be ground like a rail. Jump and steer to get up on to it, or come down on it from
  // anywhere. Then a jump brings you back down on it, leaning in drops you back into the slide, and leaning out, or jumping that way, is over the side
  // aim: the edge you are making for, -1 or 1. same: the way you were holding when you got on to something to grind, while you still are. bent: which side you were leaning, a moment ago.
  // dip: how long since the last one. drop: how far you still are above the next length of a mill race, riding down to it. tossed: a dip threw you, not a jump
  aim = 0; same = 0; bent = 0; bentTo = 0; dip = 9; drop = 0; dropV = 0; tossed = 0;
  settle() { this.aim = this.same = this.bent = this.drop = this.dropV = this.tossed = this.crest = 0; this.dip = 9; }
  perch(rim, q, s, boardHeading = this.th) { // s: how you are steering, if that is known
    const S = this; if (S.spill || this.botched(undefined, undefined, 0)) { if (!S.spill) this.wipe(6); S.across = .6 * rim; S.acrossV = -1.2 * rim; S.over = S.reach = S.aim = S.tossed = S.rim = S.air = 0; S.vy = 0; S.th = S.dir = q.a; return; } // on to the lip with your back: down into the slide with you
    S.rim = rim; S.edged = 1; S.acrossV = S.off = S.reach = S.vy = S.aim = S.tossed = 0; S.over = Math.max(0, S.over); S.th = S.dir = q.a; this.grip(0, S.again, q.a, boardHeading); S.again = 0; if (s !== undefined) { S.fresh = -1; S.same = Math.abs(s) > .3 ? Math.sign(s) : 0; }
  }
  // or go over the side of it. You keep whatever sideways speed you had, or are given a little if you are up on the edge. The assist
  // only ever brings you back while you aren't steering away
  over_(go, up, q, side) { const S = this, flying = S.air > 0, vy = S.vy; S.gone = S.way; S.way = null; S.tube = S.rim = S.reach = 0; S.tip = S.across = S.acrossV = S.off = 0; if (!flying) { this.leave(0); S.vy = 0; } S.vy = (flying ? vy : up) + q.g * S.v; S.air = Math.max(S.air, .001); S.dir = S.th = clamp(q.a + Math.atan2(go * side, S.v), -1.45, 1.45); S.keep = S.help = 0; S.loose = 1.5; S.safe = .5; S.slideExit = 1; S.exitHeading = q.a; S.bail = S.y; S.on('over'); }
  onWay(dt, input, s, auto) {
    const S = this, w = S.way, q = w.at(S.along, S.q); S.sink = damp(S.sink, 0, 12, dt); S.soft = 0; S.wall = 0;
    const pop = S.early < .16 && !auto, cup = a => CUP * (1 - Math.cos(a)), put = () => { const l = Math.sin(S.across) * CUP; S.x = q.x + Math.cos(q.a) * l; S.t = q.t - Math.sin(q.a) * l; S.y = q.y + cup(S.across) + S.over + S.drop; };
    // up off it, by so much. reach: 1 if you mean to; 0 if it threw you; -1 if you are on your way in off one of the edges
    const hop = (up, reach, side = 0) => { const v = S.lean, on = S.grind; this.leave(0); S.again = S.rim && !pop ? on : 0; S.vy = up; S.over = Math.max(S.over + S.drop, .01); S.drop = S.tossed = 0; S.reach = reach; S.aim = reach > 0 ? S.rim || (Math.abs(s) > .3 ? Math.sign(s) : S.bent > 0 ? S.bentTo : 0) : 0; S.acrossV += side; S.rim = S.off = S.keep = 0; S.air = .001; S.steer = reach && Math.abs(s) > .1 ? 1 : 0; if (S.steer) S.spinV = S.askS = 0; return v; }; // steer: the key that sent you across doesn't turn you round as well, until you let go of it
    S.v += (-10 * q.g / Math.hypot(1, q.g) - .0024 * S.v * S.v + (S.v < 25 ? 5 : 0) - (input.d && !auto && S.v > 13 ? 11 : 0) + S.boosting * Math.max(0, TOP - S.v) * .8) * dt; S.v = clamp(S.v, 9, TOP); const steep = q.g * S.v, was = q.a, from = S.along; S.along += S.v * dt; const ledge = w.drops(from, S.along);
    // over the top of a hill faster than you can fall. One by itself lifts you a little; when they come one after another your knees take the rest of them and you stay down. Nor does one throw you off an edge. dip: how long since the last
    S.dip += dt; { const turn = w.climb(from) * S.v, now = w.climb(S.along) * S.v, lift = turn - now - GRAVITY * dt; if (S.air) { S.vy += turn - now; if (lift > .012) S.dip = 0; } else if (lift > .012 && S.along < w.len) { if (S.dip < CLOSE || S.rim) S.dip = S.crest = 0; else if ((S.crest = (S.crest || 0) + lift) > .25) { S.lean = hop(S.crest, 0); S.over = Math.max(S.over, .02); S.tossed = 1; S.crest = S.dip = 0; } } else S.crest = 0; }
    if (S.along >= w.len) { w.at(w.len, q); const vy = q.g * S.v; put(); S.way = null; S.tube = S.rim = S.reach = S.drop = 0; S.dir = S.th = clamp(q.a, -1.4, 1.4); S.tip = S.across = 0; if (S.air) { S.vy += vy; S.keep = S.assist; } else { S.vy = vy; this.leave(5); S.keep = S.assist; } S.loose = .5; S.safe = .5; S.on('out'); return; }
    w.at(S.along, q); S.dir += q.a - was; S.th = S.dir = damp(S.dir, q.a, 14, dt); if (!auto) S.pending += (S.rim ? 500 / (1 + S.grind / 3) : 60) * dt; S.boost = Math.min(1, S.boost + (S.rim ? .12 : .05) * dt); S.load = input.jump && !S.air ? Math.min(1, S.load + dt * 2.4) : damp(S.load, 0, 10, dt); if (!S.air && !S.rim) S.edged = 0; S.tube = S.edged ? 0 : 1; // an edge counts as a rail
    if (ledge && S.along < w.len) { S.on('ledge'); if (S.air) S.over += FALL * ledge; else if (S.early < .3 || S.dip >= CLOSE && !S.rim) { S.lean = hop(S.early < .3 ? 4.6 : 1, S.rim ? 1 : 0); S.over += FALL * ledge; S.tossed = S.early < .3 ? 0 : 1; } else S.drop += FALL * ledge; S.dip = 0; } // off the end of a length of mill race: the same goes for those
    if (S.drop > 0 && (S.drop -= (S.dropV += 26 * dt) * dt) <= 0 || !S.drop) S.drop = S.dropV = 0;
    const high = rimAt(q), go = Math.sign(s), hard = !auto && Math.abs(s) > .45; S.bent = hard ? .25 : S.bent - dt; if (hard) S.bentTo = go; // how high the edge is there; if you are leaning to one side; and which side it was if you have only just let go
    const jump = () => hop(Math.abs(s) > .5 ? 4.6 + S.popLoad * 4.2 : 3.6 + S.popLoad * 4.2, 1, Math.abs(s) > .5 ? go * (S.assist ? clamp((EDGE - go * S.across) * 1.7, 1.2, 2.4) : 1.2) - S.acrossV * (S.assist ? 1 : 0) : 0);
    if (pop && S.air && !S.reach && !S.edged && S.air < .2) { const vy = S.vy; jump(); S.vy = Math.max(S.vy, vy); } // a moment late, off the top of a hill that threw you, still counts
    if (S.air) { // S.over is how far you are off the bottom of it, S.vy how fast that is changing
      const at = Math.sign(S.across) || 1, a = Math.abs(S.across), push = !auto && S.reach >= 0 && s * at > .3; if (s * S.same < .3) S.same = 0;
      if (!auto && S.reach >= 0) { if (S.reach && !S.edged && S.air < .3 && Math.abs(s) > .3) S.aim = go; else if (push && a > .45) S.aim = at; else if (s * S.aim < -.3) S.aim = 0; } // steer to a side as you jump, or when you are nearly there, and it is the edge that you are going for
      S.air += dt; S.edge = damp(S.edge, 0, 14, dt); S.vy -= (GRAVITY * (S.vy > 0 || S.held ? .84 : 1) + (S.tossed ? TOSS : 0)) * dt; S.over += S.vy * dt; S.acrossV = damp(S.acrossV + s * (s * S.acrossV < 0 ? 10 : 2.2) * dt, 0, 1.2, dt);
      if (S.aim) S.acrossV += ((EDGE * S.aim - S.across) * 24 - S.acrossV * 9.6) * (S.assist ? 1 : .6) * dt; else if (S.assist) S.across = damp(S.across, 0, .7, dt); // and then you come down on it. Otherwise back to the middle
      const lim = S.reach < 0 || auto ? Math.max(.6, a) : EDGE + .02; S.across = clamp(S.across + S.acrossV * dt, -lim, lim); if (Math.abs(S.across) === lim) S.acrossV = 0;
      const floor = cup(S.across), left = (S.vy + Math.sqrt(Math.max(0, S.vy * S.vy + 2 * GRAVITY * S.over))) / GRAVITY; if (Math.abs(s) < .1 || S.air > .8 && !S.aim) S.steer = 0; if (!auto) this.tricks(dt, input, S.steer ? 0 : s, left);
      const b = Math.abs(S.across), up = floor + S.over - high, down = up < .02 || S.over <= 0; S.off = S.edged && push && S.same !== at ? S.off + dt : 0; if (S.off > .1) { if (down) { S.over = Math.max(S.over, high - floor); S.vy = Math.max(S.vy, 0); } put(); this.over_(at, 0, q, 3.5); return; } // up off the edge, and then you steer away from it: off you go
      if (S.aim === at && S.vy < 0 && b > EDGE - .3 && down) this.perch(at, q, s);
      else if (S.over <= 0) { const yaw = S.yaw, spun = near(S.spin + S.spun - S.lag, 2 * PI) + S.lag; S.over = S.reach = S.off = S.aim = S.tossed = 0; this.land(S.y, 0, auto); S.vy = 0; S.th = S.dir = q.a; S.yaw = yaw; S.spun = spun; } // the slide turns you to go its way, so neither your head nor the board has to
    } else if (S.rim) {
      S.grind += dt; S.across = damp(S.across, EDGE * S.rim, 11, dt); S.over = damp(S.over, high - cup(S.across), 22, dt); S.edge = damp(S.edge, 0, 14, dt); const out = go === S.rim, off = this.leaning(dt, auto ? 0 : s, input.d, w.at(S.along + S.v * .5, {}).a - w.at(Math.max(0, S.along - S.v * .15), {}).a, S.rim);
      if (pop) { const up = 5 + S.popLoad * 4.5; if (!hard || go === S.same) hop(up, 1); else if (out) { put(); this.over_(go, up, q, 4.5); return; } else hop(up, -1, go * 1.5); }
      else if (off) { if (out) { put(); this.over_(go, 2.2, q, 3.5); return; } hop(1.4, -1, go * 1.8); } // in is only back into the slide. Out is a long way down
    } else {
      S.acrossV += (-GRAVITY / CUP * Math.sin(S.across) * 1.1 - .55 * S.v * S.v * q.k / CUP * Math.cos(S.across) + s * 7.5) * dt; S.acrossV *= Math.exp(-2.3 * dt); S.across += S.acrossV * dt;
      const wall = Math.sign(S.across); S.off = hard && Math.abs(S.across) > .6 && go === wall ? S.off + dt : 0;
      if (Math.abs(S.across) > .68) { S.across = .68 * wall; if (S.acrossV * wall > 0) S.acrossV = 0; } S.edge = damp(S.edge, clamp(S.lean, -1, 1), 14, dt);
      if (pop) jump();
      else if (S.off > .35) this.perch(wall, q, s); // lean on the wall of it and you ride up on to the lip
    }
    S.flat = damp(S.flat, S.rim || S.air && (Math.abs(S.across) > .7 || Math.abs(S.spinV) > 1) ? 0 : 1, 12, dt); if (S.flat > .999) S.flat = 1; S.tip = S.across * S.flat; put(); S.climb = steep;
  }
}
