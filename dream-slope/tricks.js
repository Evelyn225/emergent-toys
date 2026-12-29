// What you did, and what it is called. The ride (ride.js) says when you leave the ground, turn, take hold of the board, get on to
// something and land; this keeps count, and at the end puts a name to it. Everything that has a name is in the tables here, so a new
// trick is a new entry. Plain numbers in, words out: nothing here moves you.
//
// You ride regular: left foot first, facing right. So a turn to the left opens your chest to the way down (frontside), and one to the
// right turns your back to it (backside). Riding backwards (switch) it is the other way about.
const PI = Math.PI, EDGE = .150;

// what you hold the board by. hand: 0 the one in front, 1 the one behind. at: where, from the middle of the board: toes, up, tail.
// Which one it is goes by the way you are pushing when you take hold of it. still: what it is called when it is all
// you are doing. square: how far your chest comes round from the way you are going to do it
export const GRABS = {
  indy: { hand: 1, at: [EDGE, .085, .02] },
  melon: { hand: 0, at: [-EDGE, .085, -.12], still: 'method' }, // turning frontside
  mute: { hand: 0, at: [EDGE, .085, -.06], still: 'japan', square: 1 }, // turning backside
  nose: { hand: 0, at: [.02, .17, -.60], name: 'nose grab' }, // pushing forward
  tail: { hand: 1, at: [.02, .17, .60], name: 'tail grab', square: 1.3 }, // pulling back
};
export const grabFor = (s, f, face) => Math.abs(f) > .3 ? f > 0 ? 'nose' : 'tail' : Math.abs(s) > .3 ? s < 0 !== !!face ? 'melon' : 'mute' : 'indy';

// things you ride that are not snow, and what it is called when that is the best of what you did
export const SLIDES = {
  rail: { name: 'boardslide' }, duct: { name: 'duct slide' }, tube: { name: 'tube slide' },
  park: { name: 'water slide', pipe: true }, mill: { name: 'mill race', pipe: true }, fair: { name: 'coaster', pipe: true }, // pipe: you ride up the walls of it
  train: { name: 'train ride' }, edge: { name: 'edge grind' }, // the lip along the side of a chute
};

// Turning over and round. a: half (half turns), over (whole flips), back (flipping backwards), front (turning frontside), face (you set
// off backwards), pipe (out of a chute). The first one that fits is the one it is. pts is on top of what the turns are worth
const times = n => ['', '', 'double ', 'triple ', 'quad '][n] ?? `${n}x `, sw = a => a.face ? 'switch ' : '', deg = a => a.half * 180;
const way = a => a.front ? a.face ? 'cab ' : 'frontside ' : `${sw(a)}backside `; // switch frontside has a name of its own
export const TURNS = [
  { is: a => a.pipe && a.over === 1 && a.half === 3 && !a.back && !a.front && !a.face, name: () => 'McTwist', pts: 300 },
  { is: a => a.pipe && a.over === 1 && a.half === 3 && a.back && a.front && !a.face, name: () => 'crippler', pts: 300 },
  { is: a => a.pipe && a.over === 1 && a.half === 4 && a.front && a.face, name: () => 'Haakon flip', pts: 400 },
  { is: a => a.over === 1 && a.half === 1 && a.back, name: a => sw(a) + (a.front ? 'underflip' : '90 roll') },
  { is: a => a.over && a.half >= (a.over > 1 ? a.over * 2 : 4), name: a => `${way(a)}${times(a.over)}cork ${deg(a)}` }, // more round than over
  { is: a => a.over && a.half, name: a => `${way(a)}${times(a.over)}${a.back ? 'rodeo' : 'misty'} ${deg(a)}` },
  { is: a => a.over, name: a => `${sw(a)}${times(a.over)}${a.back ? 'back' : 'front'}flip` },
  { is: a => a.half === 1 && a.front && a.face, name: () => 'half cab' },
  { is: a => a.half, name: a => way(a) + deg(a) },
];
const turn = a => TURNS.find(q => q.is(a));

// and what there is to say about how it went
export const EXTRAS = { late: 100, shifty: 150, regrab: 100, pretzel: 200, transfer: 200, side: 150, close: 100 };
export const NEAR = .7, HARD = /^(pine|rock|crag|gate|torii|lamp|flood|neon|vending|phone)/; // how close you have to pass, in metres, and what it is no joke to hit

export class Log {
  constructor() { this.passed = -1e9; this.clear(); }
  clear() { this.from = this.surface = 'snow'; this.way = null; this.line(); }
  line() { this.first = this.mid = this.slide = null; this.hops = this.close = 0; this.up(); } // from snow to snow, whatever is in between
  up() { this.grabs = []; this.grab = null; this.asked = this.peak = this.began = this.spin = this.flip = this.time = 0; } // one time in the air

  leave() { this.from = this.surface; this.up(); }
  // at the end of every step: what is under you now. r: the rail you are on. Something new to ride goes in here and in SLIDES
  see(S, r) {
    if (S.dream > 1) return this.clear(); if (S.way !== this.way) { if (S.way && S.air) this.from = this.surface; this.way = S.way; } // carried on out of a pipe into a chute, without a jump
    if (S.rim || r) { if (!this.on) { if (S.rim) this.catch_('edge', `${S.way.k} ${S.rim}`, S.face); else this.catch_(r.tube ? 'tube' : r.wide ? 'duct' : 'rail', r.from, S.face); } this.on = true; return; } this.on = false; // S.rim: which edge of the chute you are up on, -1 or 1
    if (S.roof && !S.roof.it) this.surface = 'train'; else if (S.way) { if (!S.air) this.surface = S.way.kind; } else if (!S.air && !S.grind) this.clear();
  }
  // every moment in the air. s, f: how hard you are pushing to the side and forward. Returns the grab, when you have just taken one
  air(S, dt, s, f, hold) {
    this.spin = S.spin; this.flip = S.flip; this.time = S.air; this.face = S.face; if (Math.abs(s) > .3) this.asked += dt; this.peak = Math.max(this.peak, Math.abs(S.spin)); if (!this.began && Math.max(Math.abs(S.spin), Math.abs(S.flip)) > .5) this.began = S.air;
    if (!hold) { this.grab = null; return null; }
    const kind = grabFor(s, f, S.face); let g = this.grab, new_ = !g; if (new_) this.grabs.push(g = this.grab = { kind, secs: 0 }); else if (g.secs < .12 && g.kind === 'indy' && kind !== 'indy') { g.kind = kind; new_ = true; } g.secs += dt; // the two keys never go down together
    return new_ ? holding(g.kind, S.face) : null;
  }
  // on to a rail, a duct or a slide. at: where it starts, so that a hop along the same one isn't taken for another
  catch_(kind, at, now) {
    const half = Math.round(Math.abs(this.spin) / PI), over = Math.round(Math.abs(this.flip) / (2 * PI)), did = half || over, face = did ? this.face : now, a = { ...facts(this.spin, this.flip, half, over, face), late: this.late(this.time, half, over) };
    if (this.slide) { if (this.slide.at !== at) this.hops++; else if (did && (!this.mid || half + over * 4 > this.mid.half + this.mid.over * 4)) this.mid = a; } else if (did) this.first = a;
    this.slide = { kind, at, face: this.slide ? this.slide.face : face }; this.surface = kind; this.up();
  }
  late(air, half, over) { return (half || over) && air > 1 && this.began > air * .5; }

  // down again. Returns the name, what the extras are worth, and whether it counts for something by itself
  land({ spin, flip, half, over, face, air, held, out: side }) {
    const pipe = !!SLIDES[this.from]?.pipe, a = { ...facts(spin, flip, half, over, face), pipe }, t = turn(a), out = []; let pts = t?.pts || 0, own = false; const add = k => { pts += EXTRAS[k]; own = true; };
    const slid = this.slide && this.from === this.slide.kind ? this.slide : null, g = held > .3 ? this.held() : [], alone = !t && g.length < 2;
    const back = slid && this.first?.half && half && this.first.turn !== a.turn; /* off the opposite way to how you got on */ let word = !t ? '' : !slid ? t.name(a) : back ? `pretzel ${brief({ ...a, face: 0 })}` : brief(a);
    if (slid) { // on, along, and off again
      if (this.first) out.push(`${brief(this.first)} on`); out.push((slid.face && !this.first ? 'switch ' : '') + SLIDES[slid.kind].name);
      if (this.hops) { out[out.length - 1] += ' transfer'; add('transfer'); } else if (this.mid && !(this.first && t)) out.push(brief(this.mid));
    }
    if (t && this.late(air, half, over)) { add('late'); word = `late ${word}`; }
    if (g.length) { const l = g.map(({ kind }) => alone && GRABS[kind].still || GRABS[kind].name || kind), long = held > 1.3 && g.length < 2 && !(alone && GRABS[g[0].kind].still); word = `${word ? `${word} ` : slid ? '' : sw(a)}${long ? 'tweaked ' : ''}${l.join(' to ')}`; if (l.length > 1) add('regrab'); }
    else if (!t && this.asked > .06 && this.peak > .9 && air > .4) { word = `${slid ? '' : sw(a)}shifty`; add('shifty'); } // out and back again
    if (slid && t) { if (back) add('pretzel'); else word += ' off'; }
    if (word) out.push(word); if (side) { add('side'); if (out.join(' ').split(' ').length < 10) out.push('over the side'); } // it counts either way, but there is only so much room to say it in
    if (!out.length) { const s = SLIDES[this.from]; if (s) out.push(s.name); if (air > 1.2) out.push(air > 3.4 ? 'huge air' : 'big air'); else if (!s && !this.close) out.push('air'); }
    if (this.close) { add('close'); if (out.length < 3) out.push('close call'); }
    this.line();
    return { words: out.join(', ').split(' '), pts, own };
  }
  held() { const l = this.grabs.filter(g => g.secs > .2), n = l.length; return n > 1 && l[n - 1].kind !== l[n - 2].kind ? l.slice(-2) : l.length ? [l.reduce((a, b) => b.secs > a.secs ? b : a)] : this.grabs.slice(-1); }

  // something hard, just missed. True if it is worth saying so now; in the air it waits until you are down
  near(S) { if (Math.abs(S.t - this.passed) < 60) return false; this.passed = S.t; if (S.air) this.close = 1; return !S.air; }
}

const facts = (spin, flip, half, over, face) => ({ half, over, face: face ? 1 : 0, turn: Math.sign(spin), front: spin > 0 !== !!face, back: flip > 0 });
const brief = a => { const n = turn({ ...a, pipe: false }).name(a); return (a.late ? 'late ' : '') + n.replace(/^(switch )?(frontside|backside) /, ''); }; // getting on and off things there is no room for which way
const holding = (kind, face) => { const { hand, at: [x, y, z], square } = GRABS[kind]; return { kind, square, hand: face ? 1 - hand : hand, at: face ? [x, y, -z] : [x, y, z] }; }; // backwards, the hand in front is the other one
