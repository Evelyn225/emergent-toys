// ---- minigames: the arcade cabinets (snake, breakout, street crosser) and the work shifts (waiting tables,
// stocking shelves), plus what a taxi fare pays. Pure: each game is a small state machine on its own W x H grid,
// stepped with the keys held and pressed this frame; minigame-ui.js draws it into the character grid and plays its
// sounds. The node tests play them too.
//
// make(rnd) -> game: { id, title, W, H, score, over, step(dt, keys) -> events[], draw(put), status() -> string,
//                     reward() -> tickets (arcade) or dollars (shifts) }
// keys: left / right / up / down / act held, and leftP / rightP / upP / downP / actP pressed this frame.
// put(x, y, ch, col, bg?) paints one game cell; text(x, y, s, col) writes a label at a cell, at normal size.
const GAMES = {};

// opts.tall: a phone held upright. The games on a plain grid lay themselves out tall and narrow, so a cell is big
// enough to see. g.at, where a game sets it, is the cell the last score came from (minigame-ui.js floats a +N off it).

// snake: eat the apples, don't hit the walls or yourself; it speeds up as it grows. Every fifth apple brings out a
// gold one, worth three, that doesn't hang about. Two turns can be queued, so a quick up-and-left is both.
GAMES.snake = (rnd = Math.random, word = '', o = {}) => {
  const W = o.tall ? 17 : 28, H = o.tall ? 23 : 16, g = { id: 'snake', title: 'SNAKE', W, H, score: 0, over: false };
  let body = [[8, 8], [7, 8], [6, 8]], dir = [1, 0], turns = [], food = null, gold = null, apples = 0, acc = 0;
  const spot = () => { let p; do p = [rnd() * W | 0, rnd() * H | 0]; while ([...body, food, gold].some(b => b && b[0] === p[0] && b[1] === p[1])); return p; };
  food = spot();
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    for (const [key, d] of [['leftP', [-1, 0]], ['rightP', [1, 0]], ['upP', [0, -1]], ['downP', [0, 1]]]) {
      const from = turns.at(-1) || dir;
      if (k[key] && turns.length < 2 && d[0] * from[0] + d[1] * from[1] === 0) turns.push(d); // only ever a turn: no doubling back on yourself
    }
    if (gold && (gold.t -= dt) <= 0) gold = null;
    acc += dt;
    const period = Math.max(0.055, 0.14 - apples * 0.004);
    while (acc >= period) {
      acc -= period; dir = turns.shift() || dir;
      const h = [body[0][0] + dir[0], body[0][1] + dir[1]], on = f => f && h[0] === f[0] && h[1] === f[1], eats = on(food) || on(gold);
      const hitSelf = body.some((b, i) => (eats || i < body.length - 1) && b[0] === h[0] && b[1] === h[1]);
      if (h[0] < 0 || h[1] < 0 || h[0] >= W || h[1] >= H || hitSelf) { g.over = true; ev.push('die'); break; }
      body.unshift(h);
      if (!eats) { body.pop(); continue; }
      g.at = h; apples++;
      if (on(gold)) { g.score += 3; gold = null; ev.push('eat', 'clear'); continue; }
      g.score++; ev.push('eat'); food = spot();
      if (apples % 5 === 0) { gold = spot(); gold.t = 7; }
    }
    return ev;
  };
  g.draw = put => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(x, y, ' ', 0, C(GREEN, (x + y) & 1 ? 0.7 : 1.2)); // the lawn
    put(food[0], food[1], '@', C(RED, 15), C(RED, 4));
    if (gold && (gold.t > 2 || gold.t % 0.4 > 0.15)) put(gold[0], gold[1], '$', C(YEL, 15), C(YEL, 6)); // (blinking when it's about to go)
    body.forEach((b, i) => put(b[0], b[1], i ? 'o' : 'O', C(GREEN, i ? 12 : 15), i ? C(GREEN, i & 1 ? 5 : 4) : g.over ? C(RED, 7) : C(GREEN, 8)));
  };
  g.status = () => `APPLES ${g.score}${gold ? `   GOLD ${Math.ceil(gold.t)}s` : ''}   ARROWS turn`;
  g.reward = () => g.score * 2;
  g.body = () => body;
  return g;
};

// breakout: knock out the bricks with the ball, keep it off the floor with the paddle; three balls. The ball quickens
// with every return and each wall is a new pattern. Some bricks drop a letter to catch: W a wider paddle, M two more
// balls, S slows it down. Clear a wall and you get a ball back.
const BREAKOUT_WALLS = [() => 1, (r, c) => (r + c) % 4 === 3 ? 0 : 1, (r, c, n) => r === 0 ? 2 : c === 0 || c === n - 1 || r % 2 === 0 ? 1 : 0, (r, c) => (r + c) % 2 ? 1 : 2, (r, c, n) => Math.abs(c - (n - 1) / 2) <= r + 0.5 ? 2 : 1];
GAMES.breakout = (rnd = Math.random, word = '', o = {}) => {
  const N_ = o.tall ? 6 : 10, W = N_ * 3, H = o.tall ? 25 : 20, g = { id: 'breakout', title: 'BREAKOUT', W, H, score: 0, over: false };
  let paddle = W / 2, balls = [], lives = 3, level = 0, speed = 13, wide = 0, bricks, drops = [];
  const base = () => 13 * 1.12 ** level, pw = () => wide > 0 ? 8 : 5;
  const fill = () => { bricks = []; for (let r = 0; r < 5; r++) for (let c = 0; c < N_; c++) { const hp = BREAKOUT_WALLS[level % BREAKOUT_WALLS.length](r, c, N_); if (hp) bricks.push({ r, c, hp, on: true }); } };
  const stick = () => { speed = base(); drops = []; balls = [{ x: paddle, y: H - 2, vx: 0, vy: 0, stuck: true }]; };
  const aim = (b, a_) => { b.vx = Math.cos(a_) * speed; b.vy = Math.sin(a_) * speed; };
  const pace = v => { speed = v; for (const b of balls) if (!b.stuck) aim(b, Math.atan2(b.vy, b.vx)); };
  fill(); stick();
  const brickAt = (x, y) => bricks.find(b => b.on && y >= 2 + b.r && y < 3 + b.r && x >= b.c * 3 && x < b.c * 3 + 3);
  const move = (ball, dt, ev) => { // one ball's go; true if the wall's down
    const n = Math.ceil(dt * speed * 4); // small steps so it never skips through a brick
    for (let s = 0; s < n; s++) {
      const h = dt / n, px_ = ball.x, py_ = ball.y;
      ball.x += ball.vx * h; ball.y += ball.vy * h;
      if (ball.x < 0 || ball.x >= W) { ball.vx = -ball.vx; ball.x = clamp(ball.x, 0, W - 1e-3); ev.push('wall'); }
      if (ball.y < 0) { ball.vy = Math.abs(ball.vy); ball.y = 0; ev.push('wall'); }
      const b = brickAt(ball.x, ball.y);
      if (b) { // knock it out (a hard one takes two); bounce off whichever side we came in through
        if (Math.floor(py_) !== Math.floor(ball.y)) ball.vy = -ball.vy; else ball.vx = -ball.vx;
        ball.x = px_; ball.y = py_;
        if (--b.hp > 0) { ev.push('bump'); continue; }
        b.on = false; g.score++; g.at = [b.c * 3 + 1, 2 + b.r]; ev.push('brick');
        if (drops.length < 2 && rnd() < 0.14) drops.push({ x: b.c * 3 + 1, y: 2 + b.r, what: 'WMS'[rnd() * 3 | 0] });
        if (!bricks.some(q => q.on)) return true;
      }
      if (ball.vy > 0 && ball.y >= H - 1 && ball.y < H && Math.abs(ball.x - paddle) <= pw() / 2 + 0.5) { // off the paddle: where it hits steers it
        speed = Math.min(base() + 14, speed + 0.3);
        aim(ball, -Math.PI / 2 + clamp((ball.x - paddle) / (pw() / 2 + 0.5), -1, 1) * 1.05); ball.y = H - 1 - 1e-3; ev.push('paddle');
      }
      if (ball.y >= H + 0.5) { ball.lost = true; return false; }
    }
    return false;
  };
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    paddle = clamp(paddle + ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * 24 * dt, pw() / 2, W - pw() / 2);
    if (balls[0].stuck) {
      balls[0].x = paddle;
      if (k.actP || k.upP) { balls[0].stuck = false; aim(balls[0], -Math.PI / 2 + (rnd() - 0.5) * 0.8); ev.push('launch'); }
      return ev;
    }
    wide = Math.max(0, wide - dt);
    for (const d of drops) {
      d.y += dt * 5;
      if (d.y >= H - 1.5 && Math.abs(d.x + 0.5 - paddle) <= pw() / 2 + 0.7) {
        d.y = H + 9; g.at = [Math.round(paddle), H - 2]; ev.push('place');
        if (d.what === 'W') wide = 14;
        else if (d.what === 'S') pace(Math.max(11, speed * 0.7));
        else for (const t of [-0.5, 0.5]) { const b = { x: balls[0].x, y: Math.min(balls[0].y, H - 2), vx: 0, vy: 0 }; aim(b, -Math.PI / 2 + t); balls.push(b); }
      }
    }
    drops = drops.filter(d => d.y < H);
    for (const b of balls) if (move(b, dt, ev)) { level++; lives = Math.min(4, lives + 1); fill(); stick(); ev.push('clear'); return ev; }
    const left = balls.filter(b => !b.lost);
    if (left.length) balls = left;
    else { lives--; wide = 0; ev.push('miss'); if (!lives) { g.over = true; ev.push('die'); } else stick(); }
    return ev;
  };
  g.draw = put => {
    const BCOL = [RED, ORANGE, YEL, GREEN, CYAN];
    for (const b of bricks) if (b.on) for (let k = 0; k < 3; k++) put(b.c * 3 + k, 2 + b.r, k < 2 ? b.hp > 1 ? 'H' : '#' : ' ', C(BCOL[b.r], 15), k < 2 ? C(b.hp > 1 ? GRAY : BCOL[b.r], b.hp > 1 ? 7 : 5) : NONE); // and a gap
    for (const d of drops) put(d.x, Math.floor(d.y), d.what, C(WHITE, 15), C({ W: BLUE, M: MAG, S: GREEN }[d.what], 6));
    const p = pw();
    for (let x = Math.round(paddle - p / 2); x < Math.round(paddle + p / 2); x++) put(x, H - 1, '=', C(WHITE, 15), wide > 0 ? C(BLUE, wide > 3 || wide % 0.5 > 0.25 ? 8 : 4) : C(GRAY, 5));
    for (const b of balls) if (!b.lost) put(Math.floor(b.x), Math.floor(b.y), 'o', C(WHITE, 15), C(GRAY, 6));
  };
  g.status = () => `BRICKS ${g.score}   WALL ${level + 1}   BALLS ${'o'.repeat(lives)}   LEFT/RIGHT paddle${balls[0].stuck ? '   SPACE launch' : ''}`;
  g.reward = () => Math.floor(g.score / 2);
  g.state = () => ({ ball: balls[0], balls, paddle, lives, bricks, level, speed, drops });
  return g;
};

// street crosser: get across two carriageways of traffic to the far sidewalk, one hop at a time; faster each
// crossing. There's a coin lying in one of the lanes each time, if you fancy the detour.
GAMES.crosser = (rnd = Math.random, word = '', o = {}) => {
  const W = o.tall ? 17 : 25, H = 13, home = W >> 1, g = { id: 'crosser', title: 'STREET CROSSER', W, H, score: 0, over: false };
  let you = [home, 12], lives = 4, splat = 0, lanes, coin = null, coins = 0;
  const make = () => {
    lanes = [];
    for (let y = 1; y < H - 1; y++) { // row 6 is the median, 0 and 12 the sidewalks
      if (y === 6) continue;
      const dir = y < 6 ? -1 : 1, len = 2 + (rnd() * 3 | 0), gap = len + 4 + (rnd() * 5 | 0); // (room to slip through)
      lanes.push({ y, dir, len, gap, sp: (1.6 + rnd() * 2.2) * (1 + g.score * 0.08), off: rnd() * gap, col: [RED, BLUE, TAXI, WHITE, GREEN][rnd() * 5 | 0] });
    }
    coin = [2 + rnd() * (W - 4) | 0, lanes[rnd() * lanes.length | 0].y];
  };
  make();
  const carOn = (l, x) => mod(x - l.off * l.dir, l.gap) < l.len; // is column x under a car in lane l
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    for (const l of lanes) l.off = mod(l.off + l.sp * dt, l.gap);
    if (splat > 0) { splat -= dt; if (splat <= 0) you = [home, 12]; return ev; }
    const mv = k.leftP ? [-1, 0] : k.rightP ? [1, 0] : k.upP ? [0, -1] : k.downP ? [0, 1] : null;
    if (mv) { you = [clamp(you[0] + mv[0], 0, W - 1), clamp(you[1] + mv[1], 0, H - 1)]; ev.push('hop'); }
    const l = lanes.find(q => q.y === you[1]);
    if (l && carOn(l, you[0])) { lives--; splat = 0.8; ev.push('miss'); if (!lives) { g.over = true; ev.push('die'); } return ev; }
    if (coin && you[0] === coin[0] && you[1] === coin[1]) { coin = null; coins++; ev.push('eat'); }
    if (you[1] === 0) { g.score++; g.at = [you[0], 1]; ev.push('score'); you = [home, 12]; make(); }
    return ev;
  };
  g.draw = put => {
    for (let x = 0; x < W; x++) for (const y of [0, 6, H - 1]) put(x, y, y ? ',' : '=', C(y ? GRAY : GREEN, y ? 6 : 12), C(y ? GRAY : GREEN, y ? 2 : 3)); // (green: where you're going)
    for (const l of lanes) for (let x = 0; x < W; x++) {
      if (carOn(l, x)) { const head = l.dir > 0 ? !carOn(l, x + 1) : !carOn(l, x - 1); put(x, l.y, head ? 'o' : '#', C(l.col, 15), C(l.col, head ? 7 : 5)); }
      else if (x % 4 === 0 && l.y !== 5 && l.y !== 11) put(x, l.y, '-', C(YEL, 5));
    }
    if (coin && !carOn(lanes.find(l => l.y === coin[1]), coin[0])) put(coin[0], coin[1], '$', C(YEL, 15), C(YEL, 4));
    put(you[0], you[1], splat > 0 ? '*' : '@', splat > 0 ? C(RED, 15) : C(WHITE, 15), splat > 0 ? C(RED, 5) : C(BLUE, 6));
  };
  g.status = () => `CROSSINGS ${g.score}   COINS ${coins}   LIVES ${'@'.repeat(lives)}   ARROWS hop`;
  g.reward = () => g.score * 3 + coins * 2;
  g.lanes = () => lanes; g.you = () => you;
  return g;
};

// pong: you on the left, the machine on the right (a little slow to react, so it can be beaten); first to 7. The
// ball speeds up every rally hit and leaves your paddle at an angle set by where it hit. opts.level: beat it and the
// next one along is quicker and steadier, and worth more (minigame-records.js remembers who's next).
GAMES.pong = (rnd = Math.random, word = '', o = {}) => {
  const level = clamp(o.level | 0, 1, 9), quick = 5.5 + (level - 1) * 1.6, wobble = 1.6 * 0.8 ** (level - 1);
  const W = o.tall ? 21 : 32, H = o.tall ? 23 : 18, PH = 4, WIN = 7, V = o.tall ? 11 : 13, g = { id: 'pong', title: 'PONG', W, H, score: 0, over: false };
  let you = H / 2, cpu = H / 2, them = 0, ball, wait = 1, rally = 0;
  const serve = dir => { rally = 0; const a_ = (rnd() - 0.5) * 0.9; ball = { x: W / 2, y: H / 2, vx: Math.cos(a_) * V * dir, vy: Math.sin(a_) * V }; wait = 0.8; };
  serve(rnd() < 0.5 ? 1 : -1);
  const bounce = (py, dir) => { // off a paddle at py: faster, and angled by where on the paddle it hit
    const off = clamp((ball.y - py) / (PH / 2 + 0.5), -1, 1), sp = Math.min(26, Math.hypot(ball.vx, ball.vy) * 1.1), a_ = off * 1.0;
    rally++; ball.vx = Math.cos(a_) * sp * dir; ball.vy = Math.sin(a_) * sp;
  };
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    you = clamp(you + ((k.down ? 1 : 0) - (k.up ? 1 : 0)) * 16 * dt, PH / 2, H - PH / 2);
    // the machine: chases the ball when it's coming (a little slow, and misjudging it by a wobbling bit), drifts home when not
    const aim = ball.vx > 0 ? ball.y + Math.sin(ball.x * 0.7 + them) * (wobble + rally * 0.11) : H / 2; // (it tires: a long rally always ends)
    cpu = clamp(cpu + clamp(aim - cpu, -quick * dt, quick * dt), PH / 2, H - PH / 2);
    if (wait > 0) { wait -= dt; return ev; }
    const n = Math.ceil(dt * 40);
    for (let s = 0; s < n; s++) {
      const h = dt / n;
      ball.x += ball.vx * h; ball.y += ball.vy * h;
      if (ball.y < 0 || ball.y > H - 1e-3) { ball.vy = -ball.vy; ball.y = clamp(ball.y, 0, H - 1e-3); ev.push('wall'); }
      if (ball.vx < 0 && ball.x < 1.5 && ball.x > 0.5 && Math.abs(ball.y - you) <= PH / 2 + 0.5) { bounce(you, 1); ball.x = 1.5; ev.push('paddle'); }
      if (ball.vx > 0 && ball.x > W - 1.5 && ball.x < W - 0.5 && Math.abs(ball.y - cpu) <= PH / 2 + 0.5) { bounce(cpu, -1); ball.x = W - 1.5; ev.push('paddle'); }
      if (ball.x < 0 || ball.x > W) {
        if (ball.x > W) { g.score++; ev.push('score'); } else { them++; ev.push('miss'); }
        if (g.score >= WIN || them >= WIN) { g.over = true; ev.push(g.score >= WIN ? 'clear' : 'die'); }
        else serve(ball.x > W ? -1 : 1);
        return ev;
      }
    }
    return ev;
  };
  g.draw = put => {
    for (let y = 0; y < H; y += 2) put(W / 2, y, ':', C(GRAY, 7)); // the net
    for (let y = Math.round(you - PH / 2); y < Math.round(you + PH / 2); y++) put(0, y, '#', C(WHITE, 15), C(GRAY, 5));
    for (let y = Math.round(cpu - PH / 2); y < Math.round(cpu + PH / 2); y++) put(W - 1, y, '#', C(RED, 14), C(RED, 4));
    if (wait <= 0 || fract(wait * 4) < 0.5) put(Math.floor(ball.x), Math.floor(ball.y), 'o', C(WHITE, 15), C(GRAY, 6));
  };
  g.level = level;
  g.status = () => `YOU ${g.score} - ${them} CPU   LEVEL ${level}   FIRST TO ${WIN}   UP/DOWN move`;
  g.outcome = () => g.score >= WIN ? { win: true, title: 'YOU WIN', text: `${g.score} - ${them} against level ${level}.${level < 9 ? ` Level ${level + 1} is next.` : ''}` } : { title: 'THE MACHINE WINS', text: `${g.score} - ${them} against level ${level}.` };
  g.reward = () => g.score * 2 + (g.score >= WIN ? 10 + (level - 1) * 6 : 0);
  g.state = () => ({ you, cpu, ball, them });
  return g;
};

// a customer at a counter: a face that sours as they get near your end, green to amber to red behind it
const counterFace = (put, text, x, y, wait, vip) => {
  put(x, y, ' ', 0, vip ? C(YEL, 8) : C(wait > 0.55 ? GREEN : wait > 0.28 ? ORANGE : RED, wait > 0.28 ? 5 : 7));
  text(x, y, vip ? '$)' : wait > 0.55 ? ':)' : wait > 0.28 ? ':|' : ':(', C(WHITE, 15));
};

// waiting tables (a shift at a diner, cafe or noodle bar): customers come down the four counters toward you; slide
// each a plate before they reach the end. A plate with nobody to catch it breaks; a customer who gets to you walks
// out. Twice a shift there's a rush. A big tipper (gold) is in a hurry; five in a row without a mistake and the
// tips start. 75 seconds, or five mistakes. Pays per customer served.
GAMES.serve = (rnd = Math.random, word = '', o = {}) => {
  const W = o.tall ? 21 : 34, H = 12, LANES = [1, 4, 7, 10], pace = W / 34, g = { id: 'serve', title: 'LUNCH RUSH', W, H, score: 0, over: false, shift: true };
  let lane = 0, cust = [], plates = [], misses = 0, t = 0, spawn = 1, streak = 0, tips = 0;
  const rush = () => t > 25 && t < 33 || t > 54 && t < 62, slip = () => { misses++; streak = 0; };
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    const was = rush(); t += dt; if (rush() && !was) ev.push('end'); // (the bell on the door)
    if (k.upP) lane = Math.max(0, lane - 1);
    if (k.downP) lane = Math.min(3, lane + 1);
    if (k.actP) { plates.push({ lane, x: 2 }); ev.push('slide'); }
    if ((spawn -= dt) <= 0) {
      const vip = rnd() < 0.09;
      cust.push({ lane: rnd() * 4 | 0, x: W - 1, vip, sp: (1.1 + rnd() * 0.8 + t * 0.02) * (vip ? 1.5 : 1) * pace });
      spawn = Math.max(0.7, 2.2 - t * 0.022) * (0.7 + rnd() * 0.6) * (rush() ? 0.6 : 1);
    }
    for (const c of cust) c.x -= c.sp * dt;
    for (const p of plates) {
      p.x += 14 * dt * pace;
      const c = cust.filter(q => q.lane === p.lane && q.x <= p.x + 0.5).sort((a_, b) => a_.x - b.x)[0];
      if (c) {
        cust.splice(cust.indexOf(c), 1); p.done = true; g.score++; streak++; g.at = [Math.round(c.x), LANES[c.lane] - 1];
        const tip = (c.vip ? 2.5 : 0) + (streak % 5 === 0 ? 1 : 0); tips += tip;
        g.pop = tip ? `+$${tip.toFixed(2)} TIP` : 'YUM'; ev.push(c.vip ? 'score' : 'serve');
      } else if (p.x >= W - 1) { p.done = true; slip(); ev.push('break'); }
    }
    plates = plates.filter(p => !p.done);
    for (const c of cust) if (c.x <= 2) { c.gone = true; slip(); ev.push('angry'); }
    cust = cust.filter(c => !c.gone);
    if (misses >= 5 || t >= 75) { g.over = true; ev.push('end'); }
    return ev;
  };
  g.draw = (put, text) => {
    LANES.forEach((y, k) => {
      const on = k === lane;
      for (let x = 1; x < W; x++) { put(x, y, ' ', 0, C(WARM, on ? 1.6 : 0.8)); put(x, y + 1, '=', C(BRICK, on ? 12 : 8), C(BRICK, on ? 3.2 : 2)); } // the counter, yours lit
      put(0, y, on ? '@' : ' ', C(WHITE, 15), on ? C(BLUE, 6) : NONE); put(0, y + 1, on ? 'A' : '|', C(on ? WHITE : GRAY, on ? 13 : 5));
    });
    for (const c of cust) counterFace(put, text, Math.round(c.x), LANES[c.lane], (c.x - 2) / (W - 3), c.vip);
    for (const p of plates) { put(Math.round(p.x), LANES[p.lane], ' ', 0, C(WHITE, 9)); text(Math.round(p.x), LANES[p.lane], '()', C(ORANGE, 5)); }
    if (rush() && t % 0.6 < 0.4) text(W / 2, 0, '* * RUSH! * *', C(RED, 15), 'center');
  };
  g.status = () => `SERVED ${g.score}   IN A ROW ${streak}   TIPS $${tips.toFixed(2)}   MISTAKES ${misses}/5   ${Math.max(0, 75 - t) | 0}s   UP/DOWN counter   SPACE slide a plate`;
  g.outcome = () => ({ title: misses >= 5 ? 'SENT HOME EARLY' : null, text: `${g.score} served, ${misses} mistake${misses === 1 ? '' : 's'}, $${tips.toFixed(2)} in tips` });
  g.reward = () => Math.max(0, Math.round((4 * Math.min(1, t / 75) + g.score * 1.1 + tips - misses * 0.8) * 100) / 100); // the base pay is for the hours worked
  g.misses = () => misses; g.cust = () => cust; g.lane = () => lane; g.plates = () => plates;
  return g;
};

// tending bar (a shift at a bar): the classic. Four bars, a tap at the end of each, thirsty customers walking up
// them. Hold SPACE to pour, let go when the mug's full (too soon and you keep pouring next time, too long and it
// spills) and it slides down the bar. A customer who catches one is pushed back toward the door while they drink,
// and may slide the empty back: be at that bar to catch it. A mug nobody catches, an empty you miss, a spill, or a
// customer reaching your end: a mistake. Five and you're done; 75 seconds otherwise. Every proper pint served gets
// you a little tip on top of the pay; let go early and a short pour still slides, and they drink it, but they don't tip
GAMES.tapper = (rnd = Math.random, word = '', o = {}) => {
  const W = o.tall ? 21 : 34, H = 12, LANES = [1, 4, 7, 10], pace = W / 34, g = { id: 'tapper', title: 'LAST ORDERS', W, H, score: 0, over: false, shift: true };
  let lane = 0, cust = [], mugs = [], empties = [], misses = 0, t = 0, spawn = 1, fill = 0, pouring = false, tips = 0, pops = [];
  const FULL = [0.85, 1.15], SHORT = 0.3; // a full pint; less than this and it's barely wet, so you keep pouring
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    t += dt;
    if (k.upP && lane > 0) { lane--; fill = 0; pouring = false; } // (a different tap: start a fresh mug)
    if (k.downP && lane < 3) { lane++; fill = 0; pouring = false; }
    if (k.act) {
      pouring = true; fill += dt / 0.9;
      if (fill > 1.35) { fill = 0; pouring = false; misses++; ev.push('wrong'); } // all over the floor
    } else if (pouring) { // let go
      pouring = false;
      if (fill >= FULL[0] && fill <= FULL[1]) { mugs.push({ lane, x: 2 }); fill = 0; ev.push('slide'); }
      else if (fill >= SHORT && fill < FULL[0]) { mugs.push({ lane, x: 2, short: true }); fill = 0; ev.push('slide'); } // (an underpour)
      else if (fill > FULL[1]) { fill = 0; misses++; ev.push('wrong'); }
    }
    if ((spawn -= dt) <= 0) { cust.push({ lane: rnd() * 4 | 0, x: W - 1, sp: (0.9 + rnd() * 0.6 + t * 0.015) * pace, drink: 0 }); spawn = Math.max(0.9, 2.6 - t * 0.022) * (0.7 + rnd() * 0.6); }
    for (const c of cust) {
      if (c.drink > 0) { c.drink -= dt; if (c.drink <= 0 && rnd() < 0.55) empties.push({ lane: c.lane, x: c.x - 1 }); continue; }
      c.x -= c.sp * dt;
    }
    for (const m of mugs) {
      m.x += 12 * dt * pace;
      const c = cust.filter(o => o.lane === m.lane && o.drink <= 0 && o.x <= m.x + 0.5).sort((a_, b) => a_.x - b.x)[0];
      if (c) {
        m.done = true; g.score++; ev.push('serve');
        const tip = m.short ? 0 : Math.round((0.25 + rnd() * 0.5) * 20) / 20; // 25 to 75 cents for a proper pint
        tips += tip; pops.push({ lane: m.lane, x: c.x, t: 1.2, txt: tip ? '+$' + tip.toFixed(2) : 'NO TIP' });
        c.x += 7 * pace; c.drink = 1.6; if (c.x >= W - 1) c.gone = true; } // shoved back (out of the door, if far enough)
      else if (m.x >= W - 1) { m.done = true; misses++; ev.push('break'); }
    }
    for (const e of empties) {
      e.x -= 9 * dt * pace;
      if (e.x <= 1.5) { e.done = true; if (e.lane === lane) { ev.push('place'); g.score += 0.5; } else { misses++; ev.push('break'); } }
    }
    for (const q of pops) q.t -= dt;
    pops = pops.filter(q => q.t > 0);
    mugs = mugs.filter(m => !m.done); empties = empties.filter(e => !e.done);
    for (const c of cust) if (c.x <= 2) { c.gone = true; misses++; ev.push('angry'); }
    cust = cust.filter(c => !c.gone);
    if (misses >= 5 || t >= 75) { g.over = true; ev.push('end'); }
    return ev;
  };
  g.draw = (put, text) => {
    LANES.forEach((y, k) => {
      for (let x = 2; x < W; x++) { put(x, y, ' ', 0, C(WARM, k === lane ? 1.6 : 0.8)); put(x, y + 1, '=', C(BRICK, k === lane ? 12 : 8), C(BRICK, k === lane ? 3.2 : 2)); } // the bar, yours lit
      put(1, y, '}', C(GRAY, 12)); put(1, y + 1, '|', C(GRAY, 9)); // the tap
      put(0, y, k === lane ? '@' : ' ', C(WHITE, 15), k === lane ? C(BLUE, 6) : NONE); put(0, y + 1, k === lane ? 'A' : ' ', C(WHITE, 13));
    });
    // the mug under the tap, filling: froth on top once it's full, red past full
    const y = LANES[lane], lvl = Math.min(3, Math.floor(fill * 3));
    if (fill > 0) text(4, y, fill > FULL[1] ? 'SPILLING!' : fill >= FULL[0] ? 'LET GO!' : '#'.repeat(Math.ceil(fill * 6)).padEnd(6, '.'), fill > FULL[1] ? C(RED, 15) : fill >= FULL[0] ? C(GREEN, 15) : C(YEL, 13));
    if (fill > 0) put(2, y, fill > FULL[1] ? '%' : lvl >= 3 ? '@' : lvl >= 2 ? 'U' : lvl >= 1 ? 'u' : '_', fill > FULL[1] ? C(RED, 15) : fill >= FULL[0] ? C(WHITE, 15) : C(YEL, 13), C(YEL, 2 + lvl));
    for (const c of cust) if (c.drink > 0) put(Math.round(c.x), LANES[c.lane], 'Q', C(YEL, 15), C(MAG, 5)); else counterFace(put, text, Math.round(c.x), LANES[c.lane], (c.x - 2) / (W - 3));
    for (const m of mugs) put(Math.round(m.x), LANES[m.lane], m.short ? 'u' : 'U', C(YEL, m.short ? 11 : 15), C(ORANGE, 3)); // (a short one: no head on it)
    for (const q of pops) for (let k = 0; k < q.txt.length; k++) { // the tip, floating up off the customer
      const x = Math.round(q.x) - (q.txt.length >> 1) + k;
      if (x > 1 && x < W) put(x, LANES[q.lane] - 1, q.txt[k], q.txt[0] === '+' ? C(GREEN, 15) : C(GRAY, 11));
    }
    for (const e of empties) put(Math.round(e.x), LANES[e.lane], 'u', C(GRAY, 13), C(GRAY, 3));
  };
  g.status = () => `SERVED ${Math.floor(g.score)}   TIPS $${tips.toFixed(2)}   MISTAKES ${misses}/5   ${Math.max(0, 75 - t) | 0}s   UP/DOWN bar   HOLD SPACE pour, let go when it's full`;
  g.outcome = () => ({ title: misses >= 5 ? 'SENT HOME EARLY' : null, text: `${Math.floor(g.score)} served, ${misses} mistake${misses === 1 ? '' : 's'}, $${tips.toFixed(2)} in tips` });
  g.reward = () => Math.max(0, Math.round((4 * Math.min(1, t / 75) + g.score * 1.3 - misses * 0.8) * 100) / 100) + Math.round(tips * 100) / 100; // (tips are yours whatever)
  g.state = () => ({ lane, fill, cust, mugs, empties, misses, tips, pops });
  return g;
};

// stocking shelves (a shift at a store): each shelf holds one kind of thing, and what they are depends on the shop
// (STOCK_THEMES, by its sign); shoppers keep taking them. Put each box that comes off the truck in an empty slot on
// its own shelf. 60 seconds. Pays for every box shelved right, less for the ones put in the wrong place.
const STOCK_THEMES = {
  DEFAULT: [['CANS', 'c', RED], ['CEREAL', '#', YEL], ['BOTTLES', 'i', CYAN], ['SOAP', 'o', MAG]],
  VIDEO: [['NEW', '=', RED], ['COMEDY', '=', YEL], ['HORROR', '=', MAG], ['KIDS', '=', CYAN]],
  TOYS: [['YO-YOS', 'o', RED], ['DUCKS', '@', YEL], ['BALLS', 'O', WHITE], ['KITES', '&', CYAN]],
  THRIFT: [['COATS', '#', BRICK], ['SHOES', 'b', GRAY], ['LAMPS', 'T', YEL], ['RECORDS', 'o', MAG]],
  TOBACCO: [['CIGARS', '=', BRICK], ['PAPERS', '#', WHITE], ['LIGHTERS', 'i', RED], ['PIPES', 'J', WARM]],
  RECORDS: [['VINYL', 'o', MAG], ['CDS', '@', CYAN], ['TAPES', '=', YEL], ['POSTERS', '#', RED]],
  BOOKS: [['FICTION', '|', BLUE], ['COMICS', '%', RED], ['COOKBOOKS', '#', YEL], ['MAPS', '=', GREEN]],
  PHARMACY: [['PILLS', 'o', WHITE], ['BANDAGES', '+', RED], ['SHAMPOO', 'i', CYAN], ['VITAMINS', ':', ORANGE]],
  HARDWARE: [['NAILS', ':', GRAY], ['TOOLS', 'T', RED], ['PAINT', 'U', BLUE], ['ROPE', '@', BRICK]],
  LIQUOR: [['WINE', 'i', RED], ['BEER', '#', YEL], ['SPIRITS', 'I', ORANGE], ['MIXERS', 'o', CYAN]],
  PHONES: [['PHONES', '#', GRAY], ['CASES', '[', MAG], ['CHARGERS', '~', WHITE], ['CABLES', '=', CYAN]],
  SPORTS: [['BALLS', 'o', ORANGE], ['SHOES', 'U', WHITE], ['BATS', '/', BRICK], ['JERSEYS', '#', BLUE]],
  SKATE: [['DECKS', '=', RED], ['WHEELS', 'o', YEL], ['TEES', '#', CYAN], ['STICKERS', '*', MAG]],
  GROCERY: [['FRUIT', 'o', RED], ['VEG', '%', GREEN], ['BREAD', '#', WARM], ['MILK', 'i', WHITE]],
  HERBS: [['ROOTS', '%', WARM], ['TEAS', '#', GREEN], ['JARS', 'U', ORANGE], ['DRIED', ':', YEL]],
  JADE: [['BANGLES', 'o', GREEN], ['FIGURES', '&', CYAN], ['BEADS', ':', RED], ['CHARMS', '*', YEL]],
  PAWN: [['WATCHES', 'o', YEL], ['GUITARS', '%', BRICK], ['CAMERAS', '#', GRAY], ['JEWELRY', '*', CYAN]],
};
STOCK_THEMES.MARKET = STOCK_THEMES.FRUIT = STOCK_THEMES.GROCERY;
const stockKinds = word => STOCK_THEMES[word] || STOCK_THEMES.DEFAULT;
GAMES.stock = (rnd = Math.random, word = '') => {
  const STOCK_KINDS = stockKinds(word);
  const W = 34, H = 13, SLOTS = 10, g = { id: 'stock', title: 'RESTOCK', W, H, score: 0, over: false, shift: true };
  const shelf = STOCK_KINDS.map(() => Array.from({ length: SLOTS }, () => rnd() < 0.6));
  // the next box off the truck: always for a shelf with a gap on it; none (-1) while every shelf is full
  const nextBox = () => { const open = [0, 1, 2, 3].filter(i => shelf[i].includes(false)); return open.length ? open[rnd() * open.length | 0] : -1; };
  let cur = [0, 0], box = nextBox(), wrong = 0, t = 0, take = 0.8;
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    t += dt;
    if (k.leftP) cur[1] = Math.max(0, cur[1] - 1);
    if (k.rightP) cur[1] = Math.min(SLOTS - 1, cur[1] + 1);
    if (k.upP) cur[0] = Math.max(0, cur[0] - 1);
    if (k.downP) cur[0] = Math.min(3, cur[0] + 1);
    if (box < 0 || !shelf[box].includes(false)) box = nextBox(); // nothing to shelve, or its shelf filled: a box that fits
    if (k.actP && box >= 0) {
      if (shelf[cur[0]][cur[1]]) ev.push('bump'); // already full
      else if (cur[0] === box) { shelf[cur[0]][cur[1]] = true; g.score++; g.at = [10 + cur[1] * 2, 1 + cur[0] * 3]; g.pop = '+$0.70'; box = nextBox(); ev.push('place'); }
      else { wrong++; box = nextBox(); ev.push('wrong'); }
    }
    if ((take -= dt) <= 0) { // a shopper takes something
      const full = [];
      shelf.forEach((r, i) => r.forEach((f, j) => f && full.push([i, j])));
      if (full.length) { const [i, j] = full[rnd() * full.length | 0]; shelf[i][j] = false; }
      take = 0.6 + rnd() * 0.9;
    }
    if (box < 0 || !shelf[box].includes(false)) box = nextBox(); // (again, now the shoppers have been)
    if (t >= 60) { g.over = true; ev.push('end'); }
    return ev;
  };
  g.draw = (put, text) => {
    STOCK_KINDS.forEach(([name, ch, col], i) => {
      const y = 1 + i * 3;
      if (i === box) text(1, y, '>', C(YEL, 15));
      text(2, y, name, C(i === box ? WHITE : col, i === box ? 15 : 12)); // (an arrow at the shelf this box is for)
      for (let j = 0; j < SLOTS; j++) {
        const x = 10 + j * 2, here = cur[0] === i && cur[1] === j;
        put(x, y, shelf[i][j] ? ch : '.', shelf[i][j] ? C(col, 15) : C(GRAY, 6), here ? C(WHITE, 6) : shelf[i][j] ? C(col, 3) : NONE);
        put(x, y + 1, '=', C(GRAY, 8)); put(x + 1, y + 1, '=', C(GRAY, 8));
      }
    });
    if (box < 0) { text(10, H - 1, 'shelves full: waiting for the next box off the truck...', C(GRAY, 10)); return; }
    const [name, ch, col] = STOCK_KINDS[box];
    put(10, H - 1, ch, C(col, 15), C(col, 4)); text(13, H - 1, `the box in your arms: ${name}`, C(col, 15));
  };
  g.status = () => `SHELVED ${g.score}   WRONG ${wrong}   ${Math.max(0, 60 - t) | 0}s   ARROWS move   SPACE shelve the box`;
  g.outcome = () => ({ text: `${g.score} shelved, ${wrong} in the wrong place` });
  g.reward = () => Math.max(0, Math.round((3 * Math.min(1, t / 60) + g.score * 0.7 - wrong * 0.6) * 100) / 100); // the base pay is for the hours worked
  g.shelf = () => shelf; g.box = () => box; g.cur = () => cur; g.wrong = () => wrong;
  return g;
};

// ---- crimes. Each ends with g.success true or false; the caller (crime-ui.js) decides what that means.
// pickpocketing: a marker sweeps across a bar; stop it in the green three times running, the zone shrinking each time
GAMES.pickpocket = (rnd = Math.random) => {
  const W = 30, H = 7, g = { id: 'pickpocket', title: 'PICKPOCKET', W, H, score: 0, over: false, success: false, crime: true };
  let pos = 0, dir = 1, speed = 16, zone = [11, 17];
  const newZone = () => { const w = [6, 4, 3][g.score] || 3, a_ = 2 + rnd() * (W - 4 - w) | 0; zone = [a_, a_ + w]; };
  newZone();
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    pos += dir * speed * dt;
    if (pos < 0 || pos > W - 1) { dir = -dir; pos = clamp(pos, 0, W - 1); }
    if (k.actP) {
      if (Math.round(pos) >= zone[0] && Math.round(pos) <= zone[1]) { // (judged on where it's drawn)
        g.score++; ev.push('eat'); speed *= 1.25; if (g.score >= 3) { g.over = g.success = true; ev.push('clear'); } else newZone(); }
      else { g.over = true; ev.push('die'); } // they felt that
    }
    return ev;
  };
  g.draw = (put, text) => {
    for (let x = 0; x < W; x++) put(x, 3, x >= zone[0] && x <= zone[1] ? '=' : '-', x >= zone[0] && x <= zone[1] ? C(GREEN, 14) : C(GRAY, 7), x >= zone[0] && x <= zone[1] ? C(GREEN, 3) : NONE);
    put(Math.round(pos), 2, 'v', C(YEL, 15)); put(Math.round(pos), 4, '^', C(YEL, 15));
    text(0, 0, `fingers in the pocket: ${'*'.repeat(g.score)}${'.'.repeat(3 - g.score)}`, C(WHITE, 13));
  };
  g.status = () => 'Miss once and they notice   SPACE stop it in the green';
  g.reward = () => 0;
  return g;
};
// shoplifting: hold SPACE to slip something into your coat, but only while the clerk's looking away; they glance
// round now and then, with a moment's warning (they start to turn). Caught holding it and they call the cops.
GAMES.shoplift = (rnd = Math.random) => {
  const W = 30, H = 10, g = { id: 'shoplift', title: 'FIVE FINGER DISCOUNT', W, H, score: 0, over: false, success: false, crime: true };
  let state = 'away', left = 0.8 + rnd() * 0.8, grab = 0;
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    if ((left -= dt) <= 0) {
      if (state === 'away') { state = 'turning'; left = 0.6; ev.push('bump'); }
      else if (state === 'turning') { state = 'looking'; left = 1.2 + rnd() * 1.5; }
      else { state = 'away'; left = 1.5 + rnd() * 2.5; }
    }
    if (k.act) {
      if (state === 'looking') { g.over = true; ev.push('die'); return ev; } // seen
      grab += dt / 2.6; // longer than they ever look away: you'll have to let go at least once
      if (grab >= 1) { g.over = g.success = true; ev.push('clear'); }
    }
    return ev;
  };
  g.draw = (put, text) => {
    const face = state === 'looking' ? ['  ____  ', ' (O  O) ', '  \\__/  ', '   ||   '] : state === 'turning' ? ['  ____  ', ' (  o o)', '   \\_/  ', '   ||   '] : ['  ____  ', ' (     )', '  (___) ', '   ||   '];
    face.forEach((l, r) => text(11, 1 + r, l, state === 'looking' ? C(RED, 15) : state === 'turning' ? C(YEL, 15) : C(WHITE, 12)));
    text(2, 6, state === 'looking' ? 'THE CLERK IS WATCHING YOU' : state === 'turning' ? 'they\'re turning round...' : 'the clerk\'s looking away', state === 'looking' ? C(RED, 15) : C(GRAY, 11));
    for (let x = 0; x < W; x++) put(x, 8, x / W < grab ? '#' : '.', x / W < grab ? C(GREEN, 14) : C(GRAY, 6));
  };
  g.status = () => 'HOLD SPACE while they look away, let go when they turn';
  g.reward = () => 0;
  return g;
};
// lockpicking: four pins, each sprung down. Hold UP to push the current one up and SPACE to set it while it's at
// the shear line; push it past the top and the pick slips. Three slips (or the clock) and the lock jams.
GAMES.lockpick = (rnd = Math.random) => {
  const W = 26, H = 14, PINS = 4, g = { id: 'lockpick', title: 'LOCKPICK', W, H, score: 0, over: false, success: false, crime: true };
  const shear = Array.from({ length: PINS }, () => 0.5 + rnd() * 0.3), h = Array(PINS).fill(0);
  let cur = 0, slips = 0, t = 0;
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    t += dt;
    h[cur] = k.up ? h[cur] + dt * 0.9 : Math.max(0, h[cur] - dt * 0.6); // pushed up, or springing back
    if (h[cur] > 1) { slips++; h[cur] = 0; ev.push('wrong'); if (slips >= 3) { g.over = true; ev.push('die'); return ev; } }
    if (k.actP) {
      if (Math.abs(h[cur] - shear[cur]) < 0.07) { cur++; g.score++; ev.push('place'); if (cur >= PINS) { g.over = g.success = true; ev.push('clear'); } }
      else { slips++; h[cur] = 0; ev.push('wrong'); if (slips >= 3) { g.over = true; ev.push('die'); } }
    }
    if (t > 40 && !g.over) { g.over = true; ev.push('die'); }
    return ev;
  };
  g.draw = (put, text) => {
    for (let p = 0; p < PINS; p++) {
      const x = 4 + p * 5, top = 2, bot = 11, sy = Math.round(bot - shear[p] * (bot - top)), py = Math.round(bot - (p < cur ? shear[p] : h[p]) * (bot - top));
      for (let y = top; y <= bot; y++) put(x, y, y === sy ? '=' : '|', y === sy ? C(YEL, 13) : C(GRAY, 6));
      put(x, py, p < cur ? '#' : p === cur ? '@' : 'o', p < cur ? C(GREEN, 15) : p === cur ? C(WHITE, 15) : C(GRAY, 10), p === cur ? C(GRAY, 4) : NONE);
    }
    text(0, 13, `slips ${'x'.repeat(slips)}${'.'.repeat(3 - slips)}   ${Math.max(0, 40 - t) | 0}s`, C(slips ? RED : GRAY, 12));
  };
  g.status = () => 'HOLD UP push the pin   SPACE set it on the line';
  g.reward = () => 0;
  g.state = () => ({ h, shear, cur, slips });
  return g;
};

// breaking out of jail: sneak from your cell (bottom left) to the door (top right) while two guards with flashlights
// wander the block, never the same way twice: on at each crossing, mostly straight on, now and then stopping to
// look about. The new one keeps to the middle. Crates block the beams. Step into the light, or bump into either of
// them, and they've got you. Up top, the evidence locker: step on it on your way and you take back what they took off
// you (only if you get out). One cell per arrow press (held, it repeats). 40 seconds before the shift changes.
GAMES.jailbreak = (rnd = Math.random) => {
  const W = 30, H = 13, LIMIT = 40, g = { id: 'jailbreak', title: 'JAILBREAK', W, H, score: 0, over: false, success: false, crime: true, hasItems: false };
  const cell = (x, y) => y * W + x, solid = new Set();
  for (let x = 0; x < W; x++) solid.add(cell(x, 0)).add(cell(x, 10));
  for (let y = 0; y <= 10; y++) solid.add(cell(0, y)).add(cell(W - 1, y));
  const CRATES = [[[7, 4], [8, 4], [7, 5]], [[13, 6], [14, 6], [14, 5]], [[19, 3], [19, 4]], [[22, 7], [23, 7], [23, 6]], [[10, 7], [11, 7]], [[17, 7]], [[25, 4], [25, 5]], [[4, 5], [4, 6]]];
  for (const grp of CRATES) for (const [x, y] of grp) solid.add(cell(x, y));
  const door = [W - 2, 1], you = [2, 9], stash = [15, 1];
  // the guards: where each may walk (never your cell's corner: you'd be caught before you'd moved), how fast, how
  // long they stop to look about
  const guards = [
    { x: 26, y: 2, tx: 26, ty: 2, fx: -1, fy: 0, wait: 0.4, speed: 3.2, pause: [0.5, 1.2], x0: 1, x1: W - 2 },
    { x: 16, y: 8, tx: 16, ty: 8, fx: 0, fy: -1, wait: 0.8, speed: 2.2, pause: [0.8, 1.8], x0: 10, x1: 21 },
  ];
  const walkable = (gd, x, y) => x >= gd.x0 && x <= gd.x1 && !solid.has(cell(x, y)) && !(x <= 4 && y >= 7);
  const turn = gd => { // at a crossing: mostly straight on, never straight back unless it's a dead end
    const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => walkable(gd, gd.x + dx, gd.y + dy));
    const fwd = opts.filter(([dx, dy]) => dx === gd.fx && dy === gd.fy), side = opts.filter(([dx, dy]) => !(dx === -gd.fx && dy === -gd.fy) && !(dx === gd.fx && dy === gd.fy));
    const pool = fwd.length && rnd() < 0.7 ? fwd : side.length ? side : opts;
    return pool.length ? pool[Math.floor(rnd() * pool.length) % pool.length] : [0, 0];
  };
  let t = 0, rep = 0;
  const lit = new Set();
  const clear = (x0, y0, x1, y1) => { // nothing solid on the way from (x0, y0) to (x1, y1)
    for (let s = 1; s < 8; s++) { const x = Math.round(x0 + (x1 - x0) * s / 8), y = Math.round(y0 + (y1 - y0) * s / 8); if (solid.has(cell(x, y)) && !(x === x1 && y === y1)) return false; }
    return true;
  };
  const shine = () => { // each cone: eight cells ahead, widening as it goes
    lit.clear();
    for (const gd of guards) {
      const ox = Math.round(gd.x), oy = Math.round(gd.y);
      for (let d = 1; d <= 8; d++) for (let o = -((d + 1) >> 1); o <= (d + 1) >> 1; o++) {
        const x = ox + gd.fx * d - gd.fy * o, y = oy + gd.fy * d + gd.fx * o;
        if (x < 0 || y < 0 || x >= W || y > 10 || solid.has(cell(x, y)) || !clear(ox, oy, x, y)) continue;
        lit.add(cell(x, y));
      }
    }
  };
  shine();
  const near = (x, y) => guards.some(gd => Math.abs(gd.x - x) + Math.abs(gd.y - y) < 1.2);
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    t += dt;
    // you: a cell per press, repeating while held
    const dir = k.leftP || k.left ? [-1, 0] : k.rightP || k.right ? [1, 0] : k.upP || k.up ? [0, -1] : k.downP || k.down ? [0, 1] : null;
    if (k.leftP || k.rightP || k.upP || k.downP) rep = 0;
    if (dir && (rep -= dt) <= 0) {
      rep = 0.16;
      const nx = you[0] + dir[0], ny = you[1] + dir[1];
      if (!solid.has(cell(nx, ny))) { you[0] = nx; you[1] = ny; ev.push('hop'); } else ev.push('bump');
    }
    // the guards: cell to cell, choosing at each one; now and then a stop to look round
    for (const gd of guards) {
      if (gd.wait > 0) { gd.wait -= dt; continue; }
      const ex = gd.tx - gd.x, ey = gd.ty - gd.y, d = Math.abs(ex) + Math.abs(ey), s = Math.min(d, gd.speed * dt);
      if (d > 1e-6) { gd.x += Math.sign(ex) * s; gd.y += Math.sign(ey) * s; continue; }
      gd.x = gd.tx; gd.y = gd.ty;
      if (rnd() < 0.12) { // stop, and swing the light round to a way it could go
        const [dx, dy] = turn(gd); if (dx || dy) { gd.fx = dx; gd.fy = dy; }
        gd.wait = gd.pause[0] + rnd() * (gd.pause[1] - gd.pause[0]); continue;
      }
      const [dx, dy] = turn(gd);
      if (dx || dy) { gd.fx = dx; gd.fy = dy; gd.tx = gd.x + dx; gd.ty = gd.y + dy; }
    }
    shine();
    if (!g.hasItems && you[0] === stash[0] && you[1] === stash[1]) { g.hasItems = true; ev.push('eat'); }
    if (you[0] === door[0] && you[1] === door[1]) { g.over = g.success = true; g.score = 1; ev.push('clear'); return ev; }
    if (lit.has(cell(you[0], you[1])) || near(you[0], you[1]) || t > LIMIT) { g.over = true; ev.push('die'); }
    return ev;
  };
  g.draw = (put, text) => {
    for (let y = 0; y <= 10; y++) for (let x = 0; x < W; x++) {
      const i = cell(x, y);
      if (solid.has(i)) { const wall = x === 0 || y === 0 || x === W - 1 || y === 10; put(x, y, wall ? '#' : '=', wall ? C(GRAY, 8) : C(BRICK, 12), wall ? C(GRAY, 2) : C(BRICK, 3)); }
      else if (lit.has(i)) put(x, y, '.', C(YEL, 12), C(YEL, 3));
    }
    put(door[0], door[1], 'D', C(GREEN, 15), C(GREEN, 4));
    if (!g.hasItems) { put(stash[0], stash[1], '$', C(YEL, 15), C(YEL, 5)); text(stash[0] + 0.5, 0, 'YOUR ITEMS', C(YEL, 15), 'center'); } // (the evidence locker, labelled in the wall over it)
    else text(stash[0] + 0.5, 0, 'GOT EM', C(GREEN, 14), 'center');
    for (const gd of guards) put(Math.round(gd.x), Math.round(gd.y), 'G', C(BLUE, 15), C(BLUE, 4));
    put(you[0], you[1], '@', C(WHITE, 15), lit.has(cell(you[0], you[1])) ? C(RED, 6) : NONE);
    text(0, 12, `${Math.max(0, LIMIT - t) | 0}s till the head count`, C(t > LIMIT - 10 ? RED : GRAY, 12));
  };
  g.status = () => g.hasItems ? 'Got your things. Now the door (D).' : 'Stay out of the light   ARROWS sneak to the door (D)';
  g.reward = () => 0;
  g.state = () => ({ you, gx: guards[0].x, gy: guards[0].y, guards: guards.map(gd => [gd.x, gd.y]), lit, door, stash, solid, t, limit: LIMIT });
  return g;
};

// ---- the Sunset Pier's booths. Like the cabinets: a credit a go, tickets for how you did.
// ring toss: rows of bottles; the ring swings back and forth in front of you, GO throws it straight up the board.
// It lands on a bottle neck only if it's dead on (the far rows count double). Six rings.
GAMES.ringtoss = (rnd = Math.random) => {
  // the ring flies straight up from where you throw it and drops over the first bottle in its path (the front rows
  // first: ring those and the ones behind open up). A dotted line shows which bottle that is. Dead on, it rings it;
  // a column off, it might clip the neck and drop on anyway. The back row's worth most.
  const W = 29, H = 12, ROWS = [2, 4, 6], PTS = { 2: 3, 4: 2, 6: 1 }, g = { id: 'ringtoss', title: 'RING TOSS', W, H, score: 0, over: false };
  const necks = [];
  for (const y of ROWS) for (let x = 2 + (y >> 1 & 1) * 2; x < W - 1; x += 4) necks.push({ x, y, ringed: false });
  let rings = 6, aim = 1, dir = 1, speed = 12, fly = null, hits = 0, last = null;
  const target = x => { // the bottle a ring thrown up column x comes down on: dead on, or one beside it it'll clip
    for (const y of [...ROWS].reverse()) { const n = necks.find(q => q.y === y && q.x === x && !q.ringed); if (n) return { n, exact: true }; }
    for (const y of [...ROWS].reverse()) { const n = necks.find(q => q.y === y && Math.abs(q.x - x) === 1 && !q.ringed); if (n) return { n, exact: false }; }
    return null;
  };
  g.target = () => fly ? null : target(Math.round(aim)); // (for the tests)
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    if (last && (last.t -= dt) <= 0) last = null;
    if (fly) { // up the board to where it'll come down
      fly.y -= dt * 22;
      if (fly.y <= fly.to) {
        if (fly.n && (fly.exact || rnd() < 0.3)) { fly.n.ringed = true; hits++; g.score += PTS[fly.n.y]; ev.push('score'); last = { text: `RINGED! +${PTS[fly.n.y]}`, col: GREEN, t: 1.2 }; }
        else { ev.push('miss'); last = { text: fly.n ? 'clink... off the rim' : 'nothing there', col: GRAY, t: 1.2 }; }
        fly = null;
        if (rings === 0) { g.over = true; ev.push('end'); }
      }
      return ev;
    }
    aim += dir * speed * dt;
    if (aim < 1 || aim > W - 2) { dir = -dir; aim = clamp(aim, 1, W - 2); }
    if (k.actP && rings > 0) {
      rings--; const x = Math.round(aim), tg = target(x);
      fly = { x, y: H - 2, to: tg ? tg.n.y : 0, n: tg && tg.n, exact: tg && tg.exact }; speed *= 1.08; ev.push('launch');
    }
    return ev;
  };
  g.draw = (put, text) => {
    for (let x = 0; x < W; x++) put(x, H - 3, '-', C(BRICK, 6)); // the line you throw from
    const tg = g.target();
    if (tg && rings) for (let y = tg.n.y + 2; y < H - 3; y++) put(Math.round(aim), y, ':', C(tg.exact ? YEL : GRAY, tg.exact ? 9 : 6)); // where it'll go
    for (const n of necks) {
      const aimed = tg && tg.n === n;
      put(n.x, n.y, n.ringed ? 'O' : 'i', n.ringed ? C(YEL, 15) : aimed ? C(tg.exact ? YEL : WHITE, 15) : C(GREEN, 12)); put(n.x, n.y + 1, 'U', C(GREEN, 8));
    }
    if (fly) put(fly.x, Math.round(fly.y), 'o', C(YEL, 15));
    else if (rings) { put(Math.round(aim), H - 2, 'O', C(YEL, 15)); put(Math.round(aim), H - 1, '^', C(WHITE, 10)); }
    text(0, 0, `rings: ${'O'.repeat(rings)}${'.'.repeat(6 - rings)}`, C(WHITE, 13));
    if (last) text(9, 0, last.text, C(last.col, 15));
  };
  g.status = () => `RINGED ${hits}   POINTS ${g.score}   SPACE throw when the line turns yellow`;
  g.reward = () => g.score * 4;
  return g;
};
// high striker: the power meter swings up and down; GO brings the mallet down at whatever it's at, and the puck
// flies that high up the tower. The meter lingers low and flashes past the top. Ring the bell (the very top) for the big prize. Three swings.
const STRIKER_MARKS = [[0.95, 'DING!'], [0.8, 'HERCULES'], [0.6, 'STRONGMAN'], [0.4, 'NOT BAD'], [0.2, 'TICKLE'], [0, 'WEAKLING']];
GAMES.strength = (rnd = Math.random) => {
  const W = 26, H = 14, TOP = 1, BOT = H - 2, g = { id: 'strength', title: 'HIGH STRIKER', W, H, score: 0, over: false };
  let swings = 3, power = 0, t = rnd() * 3, puck = null, best = 0, last = '';
  const meter = g.meter = () => (0.5 - 0.5 * Math.cos(t * (5 + (3 - swings) * 1.2))) ** 3; // faster each swing, and only a moment at the top
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    t += dt;
    if (puck) {
      puck.h += (puck.up ? 1 : -1) * dt * 2.2;
      if (puck.up && puck.h >= puck.to) {
        puck.up = false; puck.h = puck.to; last = STRIKER_MARKS.find(m => puck.to >= m[0])[1];
        g.score += puck.to >= 0.95 ? 10 : puck.to >= 0.8 ? 5 : puck.to >= 0.6 ? 3 : puck.to >= 0.4 ? 1 : 0;
        ev.push(puck.to >= 0.95 ? 'clear' : 'bump');
      }
      if (!puck.up && puck.h <= 0) { puck = null; if (swings === 0) { g.over = true; ev.push('end'); } }
      return ev;
    }
    power = meter();
    if (k.actP && swings > 0) { swings--; puck = { h: 0, to: power, up: true }; best = Math.max(best, power); ev.push('brick'); }
    return ev;
  };
  g.draw = (put, text) => {
    const row = h => Math.round(BOT - h * (BOT - TOP));
    for (let y = TOP; y <= BOT; y++) put(13, y, '|', C(GRAY, 9)); // the tower
    put(13, TOP, '@', puck && !puck.up && puck.to >= 0.95 ? C(YEL, 15) : C(YEL, 9)); // the bell
    for (const [h, name] of STRIKER_MARKS.slice(1)) text(15, row(h), name, C([RED, ORANGE, YEL, GREEN, CYAN][STRIKER_MARKS.findIndex(m => m[1] === name) - 1], 11));
    put(13, row(puck ? puck.h : 0), '#', C(RED, 15));
    put(12, BOT + 1, '=', C(BRICK, 12)); put(13, BOT + 1, '=', C(BRICK, 12)); put(14, BOT + 1, '=', C(BRICK, 12));
    const m = puck ? 0 : power; // the meter, left
    for (let y = TOP; y <= BOT; y++) { const on = y >= row(m); put(4, y, on ? '#' : ':', on ? C(y < row(0.8) ? RED : y < row(0.5) ? YEL : GREEN, 14) : C(GRAY, 5)); }
    text(0, 0, `swings ${'*'.repeat(swings)}${'.'.repeat(3 - swings)}`, C(WHITE, 13));
    if (last) text(0, BOT + 1, last, C(YEL, 15));
  };
  g.status = () => `POINTS ${g.score}   BEST ${Math.round(best * 100)}%   SPACE swing at the top`;
  g.reward = () => g.score * 2;
  return g;
};
// a carnival booth's striped awning across the top two rows: its colour and white, a scalloped edge, bulbs chasing
const awning = (put, text, W, t, col) => {
  for (let x = 0; x < W; x++) {
    const c = (x >> 1) % 2 === 0;
    put(x, 0, ' ', 0, C(c ? col : WHITE, c ? 5 : 7));
    put(x, 1, ' ', 0, x % 2 ? C(GRAY, 0.4) : C(c ? col : WHITE, c ? 4 : 6)); // the scallops
  }
  for (let x = 1; x < W; x += 3) text(x, 1, 'o', C((Math.floor(t * 4) + x) % 3 ? YEL : WHITE, 15));
};
// the duck pond: rubber ducks bob round a trough on the current; slide the hook along the near side and dip it to
// pick one out. Each duck has its tickets written on the bottom, and you don't see which until you turn it over.
// Three ducks a go. Now and then there's a gold one, a bit quicker than the rest, always worth a lot.
const DUCK_TIERS = [[1, 0.28], [2, 0.26], [3, 0.18], [5, 0.14], [10, 0.1], [25, 0.04]];
const DIGIT5 = { 0: 31599, 1: 11415, 2: 25255, 3: 25230, 4: 23497, 5: 31118, 6: 14831, 7: 29330, 8: 31727, 9: 31694 }; // 3x5 bitmaps, as on the signs
GAMES.ducks = (rnd = Math.random) => {
  const W = 36, H = 16, g = { id: 'ducks', title: 'DUCK POND', W, H, score: 0, over: false };
  // the loop the ducks swim (a duck's left cell, its head row): along the near side to the right, up the far end,
  // back along the far side to the left, down the near end
  const LEGS = [[3, 10, 29, 10], [29, 10, 29, 4], [29, 4, 3, 4], [3, 4, 3, 10]], LAP = 64, SPEED = 3.2;
  const at = s => { s = mod(s, LAP); for (const [x0, y0, x1, y1] of LEGS) { const len = Math.abs(x1 - x0) + Math.abs(y1 - y0); if (s <= len) { const f = s / len; return { x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f, dir: x1 > x0 ? 1 : x1 < x0 ? -1 : y1 < y0 ? 1 : -1, near: y0 === 10 && y1 === 10 }; } s -= len; } return at(0); };
  const tier = () => { let r = rnd(); for (const [v, p] of DUCK_TIERS) if ((r -= p) < 0) return v; return 1; };
  const gold = goldenDuckDue || rnd() < 0.5 ? rnd() * 12 | 0 : -1; goldenDuckDue = false; // (a fortune teller's promise comes good)
  const ducks = Array.from({ length: 12 }, (_, k) => ({ s: k * LAP / 12 + rnd() * 1.5, worth: k === gold ? (rnd() < 0.7 ? 25 : 50) : tier(), gold: k === gold, ph: rnd() * 6 }));
  let hooks = 3, hx = 16, dip = 0, dipOn = null, held = null, card = null, splash = null, t = 0;
  g.ducks = ducks; // (for the tests)
  const under = () => ducks.find(d => { const p = at(d.s); return p.near && hx >= p.x - 0.3 && hx <= p.x + 3.3; });
  g.under = under;
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    t += dt;
    for (const d of ducks) if (d !== held) d.s += dt * SPEED * (d.gold ? 1.35 : 1);
    if (splash && (splash.t -= dt) <= 0) splash = null;
    if (card) { // turned over: the number on the bottom
      if ((card.t -= dt) <= 0) { card = null; if (hooks === 0) { g.over = true; ev.push('end'); } }
      return ev;
    }
    if (held) { // coming up out of the water
      if ((held.up += dt * 1.8) >= 1) {
        const d = held.d; let v = d.worth;
        if (!d.gold && rnd() < luck() * 3) v = (DUCK_TIERS.find(([w]) => w > v) || [v])[0]; // (lucky: a better one than it looked)
        g.score += v; ducks.splice(ducks.indexOf(d), 1);
        card = { v, gold: d.gold, t: 1.8 }; held = null; ev.push(v >= 10 ? 'clear' : 'score');
      }
      return ev;
    }
    if (dip > 0) { // the hook's in the water
      if ((dip -= dt) <= 0) {
        const d = dipOn; // (the duck that was under the hook when you dipped it: it doesn't get to swim off)
        if (d) { held = { d, up: 0, from: at(d.s) }; hooks--; ev.push('eat'); } else { splash = { x: hx, t: 0.6 }; ev.push('miss'); }
        dip = 0;
      }
      return ev;
    }
    if (k.left) hx = Math.max(2, hx - dt * 12); if (k.right) hx = Math.min(33, hx + dt * 12);
    if (k.actP && hooks > 0) { dip = 0.22; dipOn = under(); ev.push('launch'); }
    return ev;
  };
  g.draw = (put, text) => {
    const wood = (x, y) => put(x, y, ' ', 0, C(BRICK, (x * 7 + y * 3) % 5 ? 2.4 : 2.9)); // planks
    awning(put, text, W, t, RED);
    text(Math.max(0, (W - 17) >> 1), 2, 'EVERY DUCK WINS!', C(YEL, 15));
    // the trough: a wooden rim round the water, a prize island in the middle
    for (let x = 1; x <= 34; x++) { wood(x, 3); wood(x, 12); }
    for (let y = 3; y <= 12; y++) { wood(1, y); wood(34, y); }
    for (let y = 4; y <= 11; y++) for (let x = 2; x <= 33; x++) {
      if (x >= 8 && x <= 27 && y >= 6 && y <= 9) continue;
      const flow = y >= 9 ? -1 : y <= 6 ? 1 : 0, w = Math.sin((x + flow * t * SPEED) * 1.3 + y * 2.1) + Math.sin((x - t * 1.1) * 0.7 + y);
      put(x, y, ' ', 0, C(BLUE, 2.6 + (y === 4 || y === 11 ? -0.5 : 0) + Math.max(0, w) * 0.9)); // (darker under the rim)
      if (w > 1.4) text(x, y, '~', C(CYAN, 11)); // a glint
    }
    for (let y = 6; y <= 9; y++) for (let x = 8; x <= 27; x++) put(x, y, ' ', 0, C(y === 6 ? BRICK : WARM, y === 6 ? 2.8 : 1.5));
    // what's on the island: plushies on the shelf, a hand-painted sign
    const PLUSH = [[YEL, '@'], [MAG, '&'], [CYAN, '@'], [GREEN, '%'], [RED, '@'], [ORANGE, '&'], [BLUE, '@'], [WHITE, '%']];
    PLUSH.forEach(([c, ch], k) => { const x = 9 + k * 2 + (k > 3 ? 2 : 0); put(x, 7, ' ', 0, C(c, 4)); text(x, 7, ch, C(c, 15)); });
    text(10, 9, 'TICKETS ON THE BOTTOM', C(WHITE, 13));
    // a duck: pixels of yellow (gold: brighter, and it sparkles), an orange beak, an eye, a little wake behind it
    const duck = (x, y, dir, gold, bob, wake) => {
      const X = Math.round(x), Y = Math.round(y), body = C(YEL, gold ? 15 : 13), headC = C(YEL, 15);
      const tail = dir >= 0 ? X : X + 3, head = dir >= 0 ? [X + 2, X + 3] : [X, X + 1], beak = dir >= 0 ? X + 4 : X - 1, eye = dir >= 0 ? X + 3 : X;
      for (let c = 0; c < 4; c++) put(X + c, Y + 1, ' ', 0, c === (dir >= 0 ? 0 : 3) ? C(YEL, gold ? 13 : 11) : body);
      if (bob) put(tail, Y, ' ', 0, C(YEL, gold ? 13 : 11)); // the tail flicks up
      for (const hx_ of head) put(hx_, Y, ' ', 0, headC);
      put(beak, Y, ' ', 0, C(ORANGE, 13));
      text(eye, Y, 'o', C(GRAY, 0.5));
      if (gold) text(X + (Math.floor(t * 6) & 3), Y + 1, '*', C(WHITE, 15));
      if (wake) text(dir >= 0 ? X - 1 : X + 4, Y + 1, '=', C(WHITE, 9));
    };
    for (const d of ducks) if (!(held && d === held.d)) { const p = at(d.s); duck(p.x, p.y, p.dir, d.gold, Math.sin(t * 5 + d.ph) > 0, true); }
    // the counter you lean over, and the hook on its pole
    for (let x = 0; x < W; x++) { put(x, 13, ' ', 0, C(BRICK, 3)); put(x, 14, ' ', 0, C(BRICK, x % 4 ? 1.6 : 1.1)); put(x, 15, ' ', 0, C(GRAY, 0.4)); }
    if (held) { // up it comes, dripping
      const f = held.up, x = held.from.x + (15 - held.from.x) * f, y = held.from.y + (6 - held.from.y) * f;
      text(Math.round(x + 2), Math.round(y) - 1, 'J', C(WHITE, 15));
      duck(x, y, 1, held.d.gold, false, false);
      if (f < 0.6) text(Math.round(x + 1), Math.round(y) + 2, "'", C(CYAN, 13));
    } else if (!card && hooks > 0) {
      const X = Math.round(hx), tip = dip > 0 ? 10 : 9, aim = under();
      for (let y = tip + 1; y <= 12; y++) text(X, y, '|', C(WHITE, 12));
      text(X, tip, 'J', C(aim ? YEL : WHITE, 15));
      for (let x = X; x < W; x++) text(x, 13, '=', C(WHITE, 11)); // the pole, along the counter to your hand
    }
    if (splash) text(Math.round(splash.x), 10, '*', C(WHITE, 15));
    // turned over: a card with the number off the duck's bottom, in big figures
    if (card) {
      const s_ = String(card.v), bw = s_.length * 4 + 3, x0 = (W - bw) >> 1, hot = card.v >= 10;
      const col = card.gold || card.v >= 25 ? NEON[Math.floor(t * 8) & 3] : card.v >= 10 ? CYAN : card.v >= 5 ? GREEN : WHITE;
      for (let y = 3; y <= 11; y++) for (let x = x0; x < x0 + bw; x++) { const rim = y === 3 || y === 11 || x === x0 || x === x0 + bw - 1; put(x, y, ' ', 0, C(rim ? (hot ? MAG : YEL) : GRAY, rim ? 6 : 1)); }
      [...s_].forEach((ch, k) => { for (let gy = 0; gy < 5; gy++) for (let gx = 0; gx < 3; gx++) if (DIGIT5[ch] >> (14 - gy * 3 - gx) & 1) put(x0 + 2 + k * 4 + gx, 4 + gy, ' ', 0, C(col, 14)); });
      const word = card.gold ? 'GOLDEN DUCK!' : card.v >= 25 ? 'JACKPOT!' : card.v >= 10 ? 'BIG ONE!' : card.v >= 5 ? 'NICE' : 'TICKETS';
      text(x0 + ((bw - Math.ceil(word.length / 4)) >> 1), 10, word, C(col, 15));
    }
    text(1, 15, `hooks: ${'J'.repeat(hooks)}${'.'.repeat(3 - hooks)}`, C(WHITE, 13));
    text(24, 15, `won ${g.score} tickets`, C(YEL, 14));
  };
  g.status = () => `TICKETS ${g.score}   DUCKS ${hooks} left   LEFT/RIGHT slide the hook   SPACE dip when it glows`;
  g.reward = () => g.score;
  return g;
};
// balloon darts: three rows of balloons on a corkboard, a reticle that won't keep still (your hand isn't as steady
// as you'd like), three darts. Every balloon you pop pays; a few have a gold star card behind them that pays a lot
// more; pop three of one colour and that's a sweep.
const DART_COLS = [RED, BLUE, GREEN, YEL, MAG, CYAN, ORANGE], DART_PAY = 3, STAR_PAY = 15, SWEEP_PAY = 6;
GAMES.darts = (rnd = Math.random) => {
  const W = 36, H = 19, g = { id: 'darts', title: 'BALLOON DARTS', W, H, score: 0, over: false };
  const balloons = [];
  for (const y of [3, 7, 11]) for (let k = 0; k < 8; k++) balloons.push({ x: 2 + k * 4, y, col: DART_COLS[rnd() * DART_COLS.length | 0], star: false, popped: 0, ph: rnd() * 6 });
  for (let n = 0; n < 4; n++) { const b = balloons[rnd() * balloons.length | 0]; b.star = true; } // (two can land on one: then it's three)
  let darts = 3, bx = 17, by = 8, t = rnd() * 9, fly = null, stuck = [], last = null, popCols = [], burst = null;
  g.balloons = balloons; // (for the tests)
  const sway = () => [1.3 * Math.sin(t * 1.7) + 0.6 * Math.sin(t * 3.1 + 2), 0.9 * Math.sin(t * 2.3 + 1) + 0.4 * Math.sin(t * 4.1)];
  const aim = g.aim = () => { const [sx, sy] = sway(); return [clamp(bx + sx, 2, 33), clamp(by + sy, 3, 14)]; };
  const hitAt = (x, y) => balloons.find(b => !b.popped && x >= b.x && x <= b.x + 2 && y >= b.y && y <= b.y + 2 && !((x === b.x || x === b.x + 2) && y === b.y + 2)); // (round: not the bottom corners)
  g.hitAt = hitAt;
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    t += dt;
    if (last && (last.t -= dt) <= 0) last = null;
    if (burst && (burst.t -= dt) <= 0) burst = null;
    if (fly) { // the dart, on its way up the board
      if ((fly.f += dt / 0.32) >= 1) {
        const x = Math.round(fly.x), y = Math.round(fly.y);
        let b = hitAt(x, y);
        if (!b && rnd() < luck() * 3) b = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([ox, oy]) => hitAt(x + ox, y + oy)).find(Boolean); // (lucky: it just catches the edge)
        if (b) {
          b.popped = 1; popCols.push(b.col); burst = { x: b.x, y: b.y, col: b.col, t: 0.45 };
          let won = DART_PAY, why = 'POP! +' + DART_PAY;
          if (b.star) { won += STAR_PAY; why = `A STAR! +${DART_PAY + STAR_PAY}`; }
          if (popCols.length === 3 && popCols.every(c => c === popCols[0])) { won += SWEEP_PAY; why += `  SWEEP +${SWEEP_PAY}`; }
          g.score += won; last = { text: why, col: b.star ? YEL : GREEN, t: 1.4 }; ev.push(b.star ? 'clear' : 'score');
        } else { stuck.push({ x, y }); last = { text: 'thunk. into the cork', col: GRAY, t: 1.2 }; ev.push('miss'); }
        fly = null;
        if (darts === 0) { g.over = true; ev.push('end'); }
      }
      return ev;
    }
    if (k.left) bx -= dt * 9; if (k.right) bx += dt * 9; if (k.up) by -= dt * 6; if (k.down) by += dt * 6;
    bx = clamp(bx, 2, 33); by = clamp(by, 3, 14);
    if (k.actP && darts > 0) { const [x, y] = aim(); darts--; fly = { x, y, f: 0 }; ev.push('launch'); }
    return ev;
  };
  g.draw = (put, text) => {
    awning(put, text, W, t, BLUE);
    text(Math.max(0, (W - 23) >> 1), 2, 'POP A STAR  -  WIN BIG!', C(YEL, 15));
    // the board: a wooden frame round a speckled corkboard
    for (let y = 3; y <= 15; y++) for (let x = 1; x <= 34; x++) {
      const rim = y === 15 || x === 1 || x === 34;
      put(x, y, ' ', 0, rim ? C(BRICK, (x * 7 + y * 3) % 5 ? 2.4 : 2.9) : C(WARM, 1.35 + hash(x, y, 71) * 0.45));
      if (!rim && hash(x, y, 72) > 0.82) text(x, y, '.', C(BRICK, 6));
    }
    for (const d of stuck) { text(d.x, d.y, '+', C(WHITE, 13)); }
    // the balloons: a round body with a shine on it, a knot, a string that waves about
    for (const b of balloons) {
      if (b.popped) { // what was behind it: a gold-rimmed star card, or the last of the rubber
        if (b.star) { for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) put(b.x + x, b.y + y, ' ', 0, x === 1 && y === 1 ? C(WHITE, 9) : C(YEL, 9)); text(b.x + 1, b.y + 1, '*', C(YEL, 15)); }
        else { text(b.x + 1, b.y + 2, ',', C(b.col, 10)); text(b.x, b.y + 1, "'", C(b.col, 8)); }
        continue;
      }
      // round-ish: a 3x3 of pixels lit from the top left, the corners only half there, the bottom corners gone
      const px_ = [[1, 0, 13], [0, 1, 12], [1, 1, 11], [2, 1, 8], [1, 2, 8]], half = [[0, 0, 15], [2, 0, 11]];
      for (const [x, y, l] of px_) put(b.x + x, b.y + y, ' ', 0, C(b.col, l));
      for (const [x, y, l] of half) put(b.x + x, b.y + y, ' ', 0, C(b.col, l * 0.7));
      text(b.x + 1, b.y, "'", C(WHITE, 15)); // the shine
      text(b.x + 1, b.y + 3, '(|)'[1 + Math.round(Math.sin(t * 3 + b.ph))], C(GRAY, 9)); // the knot and string, waving
    }
    if (burst) { // a pop: shreds flying out
      const f = 1 - burst.t / 0.45, r = 1.2 + f * 1.8;
      for (let k = 0; k < 8; k++) { const an = k * Math.PI / 4 + 0.3; text(Math.round(burst.x + 1 + Math.cos(an) * r), Math.round(burst.y + 1 + Math.sin(an) * r * 0.7), k & 1 ? '*' : "'", C(burst.col, 15)); }
      text(burst.x + 1, burst.y + 1, 'POP!', C(WHITE, 15));
    }
    // the counter, and your darts on it
    for (let x = 0; x < W; x++) { put(x, 16, ' ', 0, C(BRICK, 3)); put(x, 17, ' ', 0, C(BRICK, x % 4 ? 1.6 : 1.1)); put(x, 18, ' ', 0, C(GRAY, 0.4)); }
    for (let k = 0; k < darts; k++) { text(2 + k * 3, 16, '<', C(RED, 13)); text(3 + k * 3, 16, '=', C(WHITE, 12)); text(4 + k * 3, 16, '-', C(YEL, 12)); } // flights, shaft, point
    if (fly) { // up it goes, shrinking toward the board
      const sx = fly.x, sy = 17 + (fly.y - 17) * fly.f;
      text(Math.round(sx), Math.round(sy), fly.f < 0.5 ? '^' : "'", C(WHITE, 15));
      if (fly.f < 0.7) text(Math.round(sx), Math.round(sy) + 1, '|', C(RED, 12));
    } else if (darts > 0) { // the reticle, wandering about
      const [ax, ay] = aim(), X = Math.round(ax), Y = Math.round(ay), on = hitAt(X, Y);
      const rc = on ? (on.star ? YEL : WHITE) : GRAY;
      text(X, Y, 'X', C(on ? YEL : WHITE, 15));
      text(X - 1, Y, '-', C(rc, 12)); text(X + 1, Y, '-', C(rc, 12)); text(X, Y - 1, '|', C(rc, 12)); text(X, Y + 1, '|', C(rc, 12));
    }
    if (last) text(Math.max(1, (W - Math.ceil(last.text.length / 2)) >> 1), 17, last.text, C(last.col, 15));
    text(24, 18, `won ${g.score} tickets`, C(YEL, 14));
  };
  g.status = () => `TICKETS ${g.score}   DARTS ${darts}   ARROWS aim   SPACE throw`;
  g.reward = () => g.score;
  return g;
};
// goldfish scooping: a round tub of fish, a paper net (a poi). Steer it, hold GO to dip it in, let go to lift. Whatever's over
// the paper as it comes up is yours, two at most, but the paper wears through in the water (faster if you wave it
// about) and every fish weighs on it: once it tears, that's your go. Each fish is worth tickets (the gold one most),
// and you take one home in a bag.
const FISH_KINDS = [['orange', ORANGE, 2, 0.6], ['calico', RED, 3, 0.25], ['black', GRAY, 5, 0.12], ['gold', YEL, 10, 0.03]]; // name, colour, tickets, how common
GAMES.goldfish = (rnd = Math.random) => {
  const W = 36, H = 16, g = { id: 'goldfish', title: 'GOLDFISH', W, H, score: 0, over: false, prize: null };
  const CX = 17.5, CY = 9.2, RX = 15, RY = 5.6, inTub = (x, y, m = 0) => ((x - CX) / (RX - m)) ** 2 + ((y - CY) / (RY - m * 0.45)) ** 2 < 1;
  const kindOf = () => { let r = rnd(); for (const k of FISH_KINDS) if ((r -= k[3]) < 0) return k; return FISH_KINDS[0]; };
  const fish = Array.from({ length: 11 }, () => { const an = rnd() * 6.28, rr = rnd() * 0.8; return { x: CX + Math.cos(an) * RX * rr, y: CY + Math.sin(an) * RY * rr, a: rnd() * 6.28, k: kindOf(), ph: rnd() * 6 }; });
  let nx = CX, ny = CY, down = false, paper = 1, t = 0, last = null, tear = 0, caught = [];
  g.fish = fish; g.net = () => [nx, ny, down, paper]; // (for the tests)
  const under = () => fish.filter(f => Math.hypot((f.x - nx) * 0.55, f.y - ny) < 1.1);
  g.under = under;
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    t += dt;
    if (last && (last.t -= dt) <= 0) last = null;
    if (tear > 0) { if ((tear -= dt) <= 0) { g.over = true; ev.push('end'); } return ev; }
    for (const f of fish) { // they wander, turning now and then; with the net in the water close by, they dart off
      const fear = down && Math.hypot((f.x - nx) * 0.55, f.y - ny) < 2.6;
      if (fear) f.a = Math.atan2(f.y - ny, f.x - nx) + (rnd() - 0.5) * 0.6;
      else if (rnd() < dt * 0.6) f.a += (rnd() - 0.5) * 2.4;
      const sp = (fear ? 5 : 1.6) * (f.k[0] === 'gold' ? 1.4 : 1);
      let x = f.x + Math.cos(f.a) * sp * dt, y = f.y + Math.sin(f.a) * sp * dt * 0.55;
      if (!inTub(x, y, 1.2)) { f.a = Math.atan2(CY - f.y, CX - f.x) + (rnd() - 0.5); x = f.x; y = f.y; }
      f.x = x; f.y = y;
    }
    const mv = (k.left ? -1 : 0) + (k.right ? 1 : 0), mvy = (k.up ? -1 : 0) + (k.down ? 1 : 0);
    nx = clamp(nx + mv * dt * (down ? 6 : 10), CX - RX + 2, CX + RX - 2); ny = clamp(ny + mvy * dt * (down ? 3 : 5), CY - RY + 1.4, CY + RY - 1.4);
    if (k.act && !down) { down = true; ev.push('launch'); }
    if (down) paper -= dt * (0.09 + (mv || mvy ? 0.22 : 0));
    if (!k.act && down) { // up it comes
      down = false;
      const got = under().slice(0, 2);
      for (const f of got) { paper -= 0.14 + (f.k[0] === 'gold' ? 0.1 : 0); fish.splice(fish.indexOf(f), 1); caught.push(f.k); g.score += f.k[2]; }
      if (got.length) { last = { text: got.map(f => `${f.k[0]} +${f.k[2]}`).join('  '), col: got.some(f => f.k[0] === 'gold') ? YEL : GREEN, t: 1.4 }; ev.push(got.some(f => f.k[0] === 'gold') ? 'clear' : 'score'); g.prize = 'goldfish'; }
      else { last = { text: 'nothing but water', col: GRAY, t: 1 }; ev.push('miss'); }
    }
    if (paper <= 0 || !fish.length) { tear = 1.2; last = { text: fish.length ? 'RRRIP. The paper\'s gone.' : 'You caught every one!', col: fish.length ? RED : YEL, t: 1.2 }; ev.push('miss'); }
    return ev;
  };
  g.draw = (put, text) => {
    awning(put, text, W, t, MAG);
    text((W - 13) >> 1, 2, 'SCOOP A FISH, TAKE IT HOME', C(YEL, 15));
    for (let y = 3; y < H - 1; y++) for (let x = 0; x < W; x++) { // the tub: a wide blue bowl, its rim, the water rippling
      if (!inTub(x + 0.5, y + 0.5, -0.9)) continue;
      if (!inTub(x + 0.5, y + 0.5)) { put(x, y, ' ', 0, C(BLUE, 5.5)); continue; }
      const w = Math.sin(x * 0.9 + t * 1.3 + y * 1.7) + Math.sin(y * 1.1 - t * 0.8);
      put(x, y, ' ', 0, C(BLUE, 2.4 + Math.max(0, w) * 0.5));
      if (w > 1.5) text(x, y, '~', C(CYAN, 10));
    }
    for (const f of fish) { // a fish: a body and a tail flicking behind it
      const X = Math.round(f.x), Y = Math.round(f.y), dir = Math.cos(f.a) >= 0 ? 1 : -1, col = f.k[1];
      put(X, Y, ' ', 0, C(col, f.k[0] === 'gold' ? 15 : 12));
      if (f.k[0] === 'calico') text(X, Y, ':', C(WHITE, 15));
      put(X - dir, Y, ' ', 0, C(col, 8 + Math.sin(t * 9 + f.ph) * 2));
      text(X, Y, dir > 0 ? 'o' : 'o', C(GRAY, 1));
    }
    // the net: a white paper circle on a little frame and handle; wet and grey where it's wearing through
    const R = 1.1, wet = down ? 1 : 0;
    for (let y = -1; y <= 1; y++) for (let x = -2; x <= 2; x++) {
      const d = Math.hypot(x * 0.55, y);
      if (d > R + 0.15) continue;
      const X = Math.round(nx) + x, Y = Math.round(ny) + y;
      if (d > R - 0.45) text(X, Y, 'o', C(MAG, 15)); // the frame
      else put(X, Y, ' ', 0, C(paper > 0.35 ? WHITE : GRAY, (down ? 4 : 8) * (0.4 + paper * 0.6)));
    }
    for (let k = 1; k <= 3; k++) text(Math.round(nx) + 2 + k, Math.round(ny) + 1 + (k >> 1), '\\', C(MAG, 13)); // the handle
    if (wet && paper < 0.4) text(Math.round(nx), Math.round(ny), 'x', C(GRAY, 6));
    // the bowl of what you've caught, and how much paper's left
    text(1, 15, `paper ${'#'.repeat(Math.max(0, Math.ceil(paper * 8)))}${'.'.repeat(8 - Math.max(0, Math.ceil(paper * 8)))}`, C(paper > 0.35 ? WHITE : RED, 13));
    text(22, 15, `caught ${caught.length}: ${g.score} tickets`, C(YEL, 14));
    if (last) text(Math.max(1, (W - Math.ceil(last.text.length / 2)) >> 1), 3, last.text, C(last.col, 15));
  };
  g.status = () => `CAUGHT ${caught.length}   TICKETS ${g.score}   ARROWS steer the net   HOLD SPACE dip, let go to scoop`;
  g.reward = () => g.score;
  return g;
};
const FAIR_GAMES = ['ringtoss', 'strength', 'ducks', 'darts'];

// ---- the Shotengai's parlours
// pachinko: hold GO and balls fly up and rain down through a forest of pins; steer where they come in with the
// stick. Most fall away. The pockets pay balls back; the middle one spins the reels, and three of a kind is FEVER.
// A credit buys 40 balls; walk away (E) whenever you like and what you've won over that is swapped for tickets, 8
// balls a ticket (the tray you paid for isn't yours to cash in: no tickets for walking straight back out). Every ball
// in the red START pocket is a ticket whatever the tray's doing, and a jackpot twenty: aiming always gets you something.
GAMES.pachinko = (rnd = Math.random) => {
  const W = 23, H = 20, g = { id: 'pachinko', title: 'PACHINKO', W, H, score: 40, over: false };
  const pin = (x, y) => y >= 3 && y <= 15 && y % 2 === 1 && (x + (y >> 1)) % 2 === 0 && x > 0 && x < W - 1;
  const POCKETS = { 11: 'start', 4: 'small', 5: 'small', 17: 'small', 18: 'small' }; // which bottom columns catch a ball
  // tuned by simulation: aim for the red START pocket and a tray lasts a good while but the house keeps about 13% of
  // what you play (a jackpot or two and you're up, now and then); spray balls about and it drains faster. Luck (the
  // jade, the lucky cat) tips it back: with the jade dragon a careful player comes out about even
  const PAY = { small: 3, start: 5 }, START = g.score;
  // what just happened, drawn so you can't miss it: a +N where a ball dropped into a pocket, an x where one drained,
  // and the reel's verdict (MISS, or 777 FEVER)
  let aim = 11, bonus = 0, fire = 0, balls = [], tick = 0, reel = null, fever = 0, best = '', pops = [], verdict = null;
  g.pops = () => pops; g.verdict = () => verdict; // (for the tests)
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    if (k.left) aim = Math.max(1, aim - dt * 8); if (k.right) aim = Math.min(W - 2, aim + dt * 8);
    fire -= dt;
    if (k.act && fire <= 0 && g.score > 0) { g.score--; fire = 0.22; balls.push({ x: Math.round(aim), y: 1 }); ev.push('launch'); }
    tick += dt;
    while (tick > 0.06) { // every ball falls a row; a pin bumps it one way or the other
      tick -= 0.06;
      for (const b of balls) {
        if (pin(b.x, b.y + 1) && rnd() < 0.7) { b.x = clamp(b.x + (rnd() < 0.5 ? -1 : 1) * (rnd() < 0.3 ? 2 : 1), 1, W - 2); ev.push('bump'); } // (a ball can slip past a pin)
        b.y++;
      }
      for (const b of balls.filter(b => b.y >= H - 2)) {
        let p = POCKETS[b.x];
        if (!p && rnd() < luck() * 0.4) for (const o of [-1, 1]) if (POCKETS[b.x + o]) { p = POCKETS[b.x + o]; break; } // (lucky: it rolls in after all)
        if (p === 'small') { g.score += PAY.small; ev.push('eat'); }
        if (p === 'start') { g.score += PAY.start; bonus++; ev.push('score'); if (!reel) reel = { t: 1.6, r: [0, 1, 2].map(() => 1 + (rnd() * 7 | 0)), hit: rnd() < 0.09 + luck() * 0.4 }; }
        pops.push(p ? { x: b.x, text: `+${PAY[p]}`, col: p === 'start' ? YEL : GREEN, t: 0.9 } : { x: b.x, text: 'x', col: GRAY, t: 0.5 });
        b.dead = true;
      }
      balls = balls.filter(b => !b.dead);
    }
    if (reel && (reel.t -= dt) <= 0) {
      if (reel.hit) { reel.r = [7, 7, 7]; g.score += 50; bonus += 10; fever = 3; ev.push('clear'); best = 'FEVER! 777'; verdict = { text: '777! 50 BALLS, 10 TICKETS', col: MAG, t: 3 }; }
      else { if (reel.r[0] === reel.r[1] && reel.r[1] === reel.r[2]) reel.r[2] = reel.r[2] % 7 + 1; ev.push('miss'); verdict = { text: 'no match', col: GRAY, t: 1.2 }; } // (three alike that isn't a win would be a lie)
      reel.shown = reel.r; reel = null;
    }
    fever = Math.max(0, fever - dt);
    for (const q of pops) q.t -= dt; pops = pops.filter(q => q.t > 0);
    if (verdict && (verdict.t -= dt) <= 0) verdict = null;
    if (g.score <= 0 && !balls.length && !reel) { g.over = true; ev.push('end'); }
    if (reel) g.lastReel = reel.r.map((v, i) => reel.t > 0.4 + i * 0.4 ? 1 + (rnd() * 9 | 0) : v); // the reels spinning, stopping one by one
    return ev;
  };
  g.draw = (put, text) => {
    for (let y = 0; y < H; y++) { put(0, y, '|', C(GRAY, 9)); put(W - 1, y, '|', C(GRAY, 9)); }
    for (let y = 3; y <= 15; y++) for (let x = 1; x < W - 1; x++) if (pin(x, y)) put(x, y, '.', C(YEL, fever > 0 ? 15 : 10));
    for (let x = 1; x < W - 1; x++) { const p = POCKETS[x]; put(x, H - 1, p ? 'U' : '_', p === 'start' ? C(RED, 15) : p ? C(GREEN, 14) : C(GRAY, 6)); }
    put(Math.round(aim), 0, 'v', C(WHITE, 15));
    for (const b of balls) put(b.x, b.y, 'o', C(WHITE, 15));
    for (const q of pops) text(Math.max(1, q.x - (q.text.length > 1 ? 1 : 0)), H - 2 - (q.text === 'x' ? 0 : Math.round((0.9 - q.t) * 3)), q.text, C(q.col, q.text === 'x' ? 8 : 15));
    const r = g.lastReel || [7, 7, 7];
    text(8, 17, `[ ${r.join(' ')} ]`, reel ? C(YEL, 15) : fever > 0 ? C(NEON[(Math.floor(fever * 8)) & 3], 15) : C(WHITE, 11));
    if (reel) text(6, 16, 'reels spinning...', C(YEL, 12));
    else if (verdict) text(Math.max(1, (W - verdict.text.length) >> 1), 16, verdict.text, C(verdict.col === MAG ? NEON[Math.floor(T * 8) & 3] : verdict.col, 15));
    const up = g.score - START; // how you're doing against the tray you started with
    text(1, 1, `BALLS ${g.score}`, C(WHITE, 14)); text(13, 1, up === 0 ? 'EVEN' : `${up > 0 ? 'UP +' : 'DOWN '}${up}`, C(up > 0 ? GREEN : up < 0 ? RED : GRAY, 15));
    if (best && fever > 0) text(7, 2, best, C(MAG, 15));
  };
  g.status = () => `BALLS ${g.score}   WON ${g.reward()} TICKETS   HOLD SPACE fire   LEFT/RIGHT aim at the red U`;
  g.reward = () => Math.floor(Math.max(0, g.score - START) / 8) + bonus;
  return g;
};
// the crane game: steer the claw over a prize, GO drops it. How well it grips is down to how square you are over
// it, and the big ones are heavier; what it carries to the chute is yours. One try a credit.
const CRANE_PRIZES = ['plushcat', 'plushbear', 'sharkplush', 'duck', 'plushcat', 'yoyo'];
const CRANE_LOOK = { // three characters by two, its colour, and how well the claw holds it
  plushcat: ['^.^', '(_)', WHITE, 0.85, 'LUCKY CAT'], plushbear: ['o.o', '(")', BRICK, 0.8, 'BEAR'], sharkplush: ['_/\\', '<=>', CYAN, 0.65, 'SHARK (heavy)'],
  duck: [' @>', '\\_/', YEL, 1, 'DUCK'], yoyo: [' | ', '(O)', RED, 1, 'YO-YO'],
};
GAMES.crane = (rnd = Math.random) => {
  const W = 22, H = 14, g = { id: 'crane', title: 'CRANE GAME', W, H, score: 0, over: false, prize: null };
  const pile = Array.from({ length: 6 }, (_, k) => ({ x: 5 + k * 3 + (rnd() * 2 | 0), id: CRANE_PRIZES[rnd() * CRANE_PRIZES.length | 0] }));
  let cx = 3, cy = 1, state = 'aim', held = null, t = 0, why = '';
  const under = () => pile.filter(q => Math.abs(q.x - cx) <= 1).sort((a_, b) => Math.abs(a_.x - cx) - Math.abs(b.x - cx))[0];
  const square = p => clamp(1.15 - Math.abs(p.x - cx), 0.15, 1); // 1: dead over it
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    t += dt;
    if (state === 'aim') {
      if (k.left) cx = Math.max(2, cx - dt * 5); if (k.right) cx = Math.min(W - 2, cx + dt * 5);
      if (k.actP || t > 20) { state = 'down'; ev.push('launch'); }
    } else if (state === 'down') {
      cy += dt * 6;
      if (cy >= H - 4) {
        cy = H - 4; state = 'up';
        const p = under();
        if (p && rnd() < square(p) * 0.85 * CRANE_LOOK[p.id][3]) { held = p; pile.splice(pile.indexOf(p), 1); ev.push('place'); }
        else { why = p ? square(p) < 0.7 ? 'Off centre: it slid out of the claw.' : 'Good aim, weak claw. So close.' : 'Nothing under the claw.'; ev.push('bump'); }
      }
    } else if (state === 'up') {
      cy -= dt * 5;
      if (held && cy < 4 && rnd() < dt * 0.12) { pile.push({ ...held, x: Math.round(cx) }); held = null; why = 'It slipped on the way up!'; ev.push('miss'); }
      if (cy <= 1) { cy = 1; state = 'home'; }
    } else if (state === 'home') {
      cx -= dt * 6;
      if (cx <= 1) {
        g.over = true;
        if (held) { g.prize = held.id; g.score = 1; ev.push('clear'); } else ev.push('end');
      }
    }
    return ev;
  };
  g.draw = (put, text) => {
    for (let y = 1; y < H - 1; y++) for (let x = 0; x < W; x++) put(x, y, ' ', 0, C(MAG, y > H - 5 ? 1.4 : 0.8)); // the back of the case
    for (let x = 0; x < W; x++) { put(x, 0, '=', C(GRAY, 10)); put(x, H - 1, x < 2 ? 'v' : '#', x < 2 ? C(YEL, 15) : C(MAG, 6), x < 2 ? C(YEL, 4) : NONE); }
    const x = Math.round(cx), y = Math.round(cy), aim = state === 'aim' && under();
    const toy = (id, tx, ty, on) => CRANE_LOOK[id].slice(0, 2).forEach((l, r) => {
      put(tx, ty + r, ' ', 0, C(CRANE_LOOK[id][2], on ? 6 : 3)); text(tx + 0.5, ty + r, l, C(CRANE_LOOK[id][2], 15), 'center'); });
    for (const p of pile) toy(p.id, p.x, H - 3, p === aim);
    if (state === 'aim') for (let r = y + 2; r < H - 3; r++) put(x, r, ':', C(aim ? square(aim) > 0.85 ? GREEN : YEL : GRAY, 9)); // where it'll come down
    for (let r = 1; r < y; r++) put(x, r, '|', C(GRAY, 12));
    put(x, y, 'T', C(WHITE, 15), C(GRAY, 5)); put(x - 1, y + 1, held ? '[' : '/', C(WHITE, 15)); put(x + 1, y + 1, held ? ']' : '\\', C(WHITE, 15));
    if (held) toy(held.id, x, y + 1, true);
    if (aim) text(W / 2, 1, CRANE_LOOK[aim.id][4] + (square(aim) > 0.85 ? ': LINED UP' : ''), C(square(aim) > 0.85 ? GREEN : YEL, 15), 'center');
  };
  g.status = () => state === 'aim' ? `${Math.max(0, 20 - t) | 0}s   LEFT/RIGHT move the claw   SPACE drop` : state === 'home' && held ? 'Got one... got one...' : held ? 'It has something...' : '...';
  g.outcome = () => g.prize ? { win: true, title: 'YOU WON ONE!', text: '' } : { title: 'NOT THIS TIME', text: why };
  g.reward = () => 0;
  g.state = () => ({ cx, state, pile, held });
  return g;
};

// ---- mahjong, the simple version: three suits (dots o, bamboo |, characters #) numbered 1-9, four of each, 108
// tiles. Four players, 13 tiles each; on your turn you draw one and discard one. 14 tiles that make four sets (three
// the same, or a run of three in one suit) and a pair is mahjong: you win the pot. You can also win off another
// player's discard if it's the tile you were waiting for. No other claiming, no honours, no scoring: just that.
const MJ_SUITS = ['o', '|', '#'], MJ_NAMES = ['YOU', 'WONG', 'MEI', 'LO'];
const mjName = t => `${t % 9 + 1}${MJ_SUITS[t / 9 | 0]}`;
function mjSets(c) { // can these counts be split entirely into sets of three?
  const i = c.findIndex(v => v > 0);
  if (i < 0) return true;
  if (c[i] >= 3) { c[i] -= 3; const ok = mjSets(c); c[i] += 3; if (ok) return true; }
  if (i % 9 <= 6 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; const ok = mjSets(c); c[i]++; c[i + 1]++; c[i + 2]++; if (ok) return true; }
  return false;
}
function mjWins(tiles) { // 14 tiles: four sets and a pair?
  if (tiles.length !== 14) return false;
  const c = new Array(27).fill(0);
  for (const t of tiles) c[t]++;
  for (let p = 0; p < 27; p++) if (c[p] >= 2) { c[p] -= 2; const ok = mjSets(c); c[p] += 2; if (ok) return true; }
  return false;
}
// what a 13-tile hand is waiting for (any tile that would complete it, that isn't all used up in it)
const mjWaits = hand => Array.from({ length: 27 }, (_, t) => t).filter(t => hand.filter(x => x === t).length < 4 && mjWins([...hand, t]));
// which tile an opponent throws away: the one doing least for its hand (alone, far from its neighbours)
function mjDiscard(hand, rnd) {
  let best = 0, bv = Infinity;
  hand.forEach((t, k) => {
    const n = d => hand.some((x, j) => j !== k && x === t + d && (x / 9 | 0) === (t / 9 | 0));
    const v = (hand.filter(x => x === t).length - 1) * 3 + (n(-1) + n(1)) * 2 + (n(-2) + n(2)) + (t % 9 === 0 || t % 9 === 8 ? -0.3 : 0) + rnd() * 0.2;
    if (v < bv) { bv = v; best = k; }
  });
  return best;
}
GAMES.mahjong = (rnd = Math.random) => {
  const W = 32, H = 19, g = { id: 'mahjong', title: 'MAHJONG', W, H, score: 0, over: false, result: null };
  const wall = [];
  for (let t = 0; t < 27; t++) for (let k = 0; k < 4; k++) wall.push(t);
  for (let i = wall.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [wall[i], wall[j]] = [wall[j], wall[i]]; }
  const hands = [0, 1, 2, 3].map(() => wall.splice(0, 13).sort((a, b) => a - b)), rivers = [[], [], [], []];
  let turn = 0, state = 'you', wait = 0, cur = 0, drawn = null, last = null, msg = 'Your turn: pick a tile to throw away.';
  let helpKey='',helpLines=[];
  const wrapHelp=text=>{const lines=[];for(const paragraph of text.split('\n')){let line='';for(const word of paragraph.split(' ')){if(line&&line.length+word.length+1>W*2){lines.push(line);line=word;}else line+=(line?' ':'')+word;}if(line)lines.push(line);}return lines;};
  const sortHand = h => h.sort((a, b) => a - b);
  const end = (winner, how) => { g.over = true; g.result = { winner, how }; g.score = winner === 0 ? 1 : 0; };
  const draw = p => {
    if (!wall.length) { end(-1, 'the wall ran out'); return null; }
    if (p === 0 && hands[0].length === 13 && rnd() < luck()) { // lucky: the tile you're waiting on turns up, if it's near the top of the wall
      const ws = mjWaits(hands[0]), k = wall.slice(0, 6).findIndex(t => ws.includes(t));
      if (k > 0) [wall[0], wall[k]] = [wall[k], wall[0]];
    }
    const t = wall.shift(); hands[p].push(t); return t;
  };
  drawn = draw(0); cur = hands[0].indexOf(drawn); sortHand(hands[0]); cur = hands[0].lastIndexOf(drawn);
  // a discard by p: does anyone want it to win? (you first, then the others in turn order)
  const afterDiscard = (p, t) => {
    last = { p, t };
    if (p !== 0 && mjWins([...hands[0], t])) { state = 'claim'; wait = 3.5; msg = `${MJ_NAMES[p]} throws ${mjName(t)}: that's your winning tile! UP to claim it`; return; }
    for (let q = 1; q <= 3; q++) if (q !== p && mjWins([...hands[q], t])) { hands[q].push(t); end(q, `on ${MJ_NAMES[p] === 'YOU' ? 'your' : MJ_NAMES[p] + "'s"} discard`); return; }
    next(p);
  };
  const next = p => {
    turn = (p + 1) % 4;
    if (turn === 0) { drawn = draw(0); if (g.over) return; sortHand(hands[0]); cur = hands[0].lastIndexOf(drawn); state = 'you'; msg = `You draw ${mjName(drawn)}.`; }
    else { state = 'ai'; wait = 0.7; }
  };
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    if (state === 'you') {
      if (k.leftP) cur = (cur + 13) % 14; if (k.rightP) cur = (cur + 1) % 14;
      if (k.upP && mjWins(hands[0])) { end(0, 'by drawing it yourself'); ev.push('clear'); return ev; }
      if (k.actP) { const t = hands[0].splice(cur, 1)[0]; rivers[0].push(t); cur = Math.min(cur, 12); msg = `You throw ${mjName(t)}.`; ev.push('place'); afterDiscard(0, t); }
    } else if (state === 'claim') {
      wait -= dt;
      if (k.upP) { hands[0].push(last.t); sortHand(hands[0]); end(0, `on ${MJ_NAMES[last.p]}'s discard`); ev.push('clear'); return ev; }
      if (wait <= 0 || k.actP) { msg = 'You let it go.'; next(last.p); }
    } else if (state === 'ai' && (wait -= dt) <= 0) { // an opponent's go: draw, maybe win, discard
      const p = turn, t = draw(p);
      if (g.over) return ev;
      if (mjWins(hands[p])) { end(p, 'by drawing it'); ev.push('die'); return ev; }
      const d = hands[p].splice(mjDiscard(hands[p], rnd), 1)[0];
      rivers[p].push(d); msg = `${MJ_NAMES[p]} throws ${mjName(d)}.`; ev.push('bump');
      afterDiscard(p, d);
      if (g.over) ev.push('die');
    }
    return ev;
  };
  // a nudge: the tile doing least for your hand, the same way the others pick theirs (none if you've already won)
  let hintKey = '', hintAt = -1;
  const hint = g.hint = () => {
    const key = state === 'you' ? hands[0].join() : '';
    if (key !== hintKey) { hintKey = key; hintAt = key && hands[0].length === 14 && !mjWins(hands[0]) ? mjDiscard(hands[0], () => 0.5) : -1; }
    return hintAt;
  };
  g.readout = () => state === 'you' && mjWins(hands[0]) ? 'MAHJONG! That is a winning hand: declare it.' : msg + (hint() >= 0 ? ` Suggested throw: ${mjName(hands[0][hint()])}.` : '');
  const SUIT_COL = [RED, GREEN, BLUE];
  // a tile's face, as big as the patch allows: its number, then its suit as pips the way real tiles show them (dots
  // in rows, bamboo sticks, character marks); too small for that, the number and a row of the suit's mark
  const tileFace = t => (w, h) => {
    const n = t % 9 + 1, s = MJ_SUITS[t / 9 | 0];
    if (h < 3) return h < 2 ? [`${n}${s}`] : [`${n}`, s.repeat(Math.min(w, 3))];
    const per = w >= 7 ? 3 : 2, rows_ = [];
    for (let k = 0; k < n; k += per) rows_.push(Array.from({ length: Math.min(per, n - k) }, () => s).join(' '));
    while (rows_.length > h - 1) { const a = rows_.pop(); rows_[rows_.length - 1] += ' ' + a; } // (squeeze them in)
    return [`${n}`, ...rows_];
  };
  const smallTile = (put, area, text, x, y, t, hi) => { // a discard: one ivory cell, its number and suit
    if (area) { put(x, y, ' ', 0, C(WHITE, hi ? 15 : 10)); area(x, y, 1, 1, (w) => [w >= 2 ? `${t % 9 + 1}${MJ_SUITS[t / 9 | 0]}` : `${t % 9 + 1}`], C(SUIT_COL[t / 9 | 0], 4)); }
    else text(x, y, mjName(t), C(SUIT_COL[t / 9 | 0], hi ? 15 : 12));
  };
  g.draw = (put, text, chars, area) => {
    const tileText = (text_, x, y, t, hi) => smallTile(put, area, text_, x, y, t, hi);
    // the other three: how many tiles, and what they've thrown away (the last discard picked out)
    for (let p = 1; p <= 3; p++) {
      const y = (p - 1) * 2;
      text(0, y, `${turn === p && !g.over ? '>' : ' '}${MJ_NAMES[p]} [${hands[p].length}]`, C(turn === p ? YEL : WHITE, 13));
      const rv = rivers[p].slice(-11);
      rv.forEach((t, k) => tileText(text, 6 + k * 2, y, t, last && last.p === p && k === rv.length - 1));
    }
    text(0, 6, ' YOU', C(GRAY, 12));
    rivers[0].slice(-11).forEach((t, k) => tileText(text, 6 + k * 2, 6, t, false));
    text(0, 8, `WALL ${wall.length}`, C(GRAY, 11));
    text(0, 9, msg.slice(0, 62), C(WHITE, 14));
    // your hand: fourteen (or thirteen) tiles across the bottom, the one you're on raised
    const hand = hands[0];
    hand.forEach((t, k) => { // ivory tiles two cells wide and two high (the one you're on raised), each face filled
      const sel = state === 'you' && k === cur, y = sel ? 10 : 11, x = 2 + k * 2;
      if (!area) { put(x, y + 1, ' ', 0, C(WHITE, sel ? 15 : 11)); text(x, y + 1, mjName(t), C(SUIT_COL[t / 9 | 0], 5)); return; }
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(x + dx, y + dy, ' ', 0, C(WHITE, sel ? 15 : (k & 1 ? 11 : 12))); // (alternate shades: the tiles' edges)
      area(x, y, 2, 2, tileFace(t), C(SUIT_COL[t / 9 | 0], 4));
    });
    if (state === 'you') { text(2 + cur * 2, 13, '^^', C(YEL, 15)); const h = hint(); if (h >= 0 && h !== cur) text(2 + h * 2, 13, '..', C(CYAN, 14)); }
    // the help: what you're waiting for, if you're one tile away
    const h13 = state === 'you' ? hand.filter((_, k) => k !== cur) : hand;
    const w = h13.length === 13 ? mjWaits(h13) : [];
    const help=w.length?`${state==='you'?'Throw that and you':'You'}'re one away! Winning tiles: ${w.map(mjName).join(' ')}`:'Make 4 sets + a pair.\nA set: three alike, or a run of 3 in one suit.';
    if(help!==helpKey){helpKey=help;helpLines=wrapHelp(help);}helpLines.forEach((line,k)=>text(0,15+k,line,C(w.length?YEL:GRAY,w.length?15:10)));
    if (state === 'you' && mjWins(hand)) text(0, 17, 'MAHJONG! You have a winning hand: press UP to declare it', C(MAG, 15));
    if (g.over && g.result) text(0, 18, g.result.winner === 0 ? `MAHJONG! You win ${g.result.how}.` : g.result.winner < 0 ? 'Nobody won: the wall ran out.' : `${MJ_NAMES[g.result.winner]} wins ${g.result.how}.`, C(g.result.winner === 0 ? YEL : WHITE, 15));
  };
  g.status = () => state === 'claim' ? `UP claim it   SPACE let it go (${Math.ceil(wait)}s)` : state === 'you' ? 'LEFT/RIGHT pick   SPACE throw it   UP declare mahjong' : 'Waiting for the others...';
  g.reward = () => g.result ? g.result.winner === 0 ? 20 : g.result.winner < 0 ? MJ_BUYIN : 0 : 0;
  g.hands = hands; g.wallLeft = () => wall.length; g.state = () => state; g.cursor = () => cur; // (for the tests)
  return g;
};
const MJ_BUYIN = 5;

// the gardeners' shift: eighteen beds, each plant drying out at its own pace, weeds creeping in (they drink the water
// twice as fast). Move round with the can: SPACE waters a plant, or pulls the weeds out first if there are any.
// A plant left dry too long wilts for good. Pay for the hours, for every plant that needed you and got you, and for
// what's still standing at the end (so walking off early, with everything still alive, isn't worth much).
GAMES.garden = (rnd = Math.random) => {
  const W = 26, H = 13, g = { id: 'garden', title: 'THE GARDENERS', W, H, score: 0, over: false, shift: true };
  const beds = Array.from({ length: 18 }, (_, k) => ({ x: 2 + (k % 6) * 4, y: 2 + (k / 6 | 0) * 4, w: 0.6 + rnd() * 0.4, rate: 0.035 + rnd() * 0.04, weed: false, dead: false }));
  let cur = 0, t = 0, LEN = 60, tends = 0;
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    t += dt;
    if (k.leftP && cur % 6) cur--; if (k.rightP && cur % 6 < 5) cur++; if (k.upP && cur >= 6) cur -= 6; if (k.downP && cur < 12) cur += 6;
    if (k.actP) {
      const b = beds[cur];
      if (b.dead) ev.push('wrong');
      else if (b.weed) { b.weed = false; tends++; g.at = [b.x, b.y - 1]; g.pop = 'WEEDED'; ev.push('eat'); }
      else { if (b.w < 0.6) { tends++; g.at = [b.x, b.y - 1]; g.pop = 'SPLASH'; } b.w = 1; ev.push('place'); }
    }
    for (const b of beds) {
      if (b.dead) continue;
      b.w -= dt * b.rate * (b.weed ? 2 : 1);
      if (!b.weed && rnd() < dt * 0.025) b.weed = true;
      if (b.w <= 0) { b.dead = true; ev.push('miss'); }
    }
    if (t >= LEN) { g.over = true; ev.push('end'); }
    return ev;
  };
  g.alive = () => beds.filter(b => !b.dead).length;
  g.beds = beds; g.cursor = () => cur; // (for the tests)
  g.draw = (put, text) => {
    for (let x = 0; x < W; x++) { put(x, 0, '"', C(GREEN, 6)); put(x, H - 1, '"', C(GREEN, 6)); }
    beds.forEach((b, k) => {
      if (k === cur) for (let dx = -2; dx <= 2; dx++) for (let dy = -1; dy <= 1; dy++) put(b.x + dx, b.y + dy, ' ', 0, C(BLUE, 3)); // where you are
      for (let dx = -1; dx <= 1; dx++) put(b.x + dx, b.y + 1, '#', C(BRICK, 7), C(BRICK, b.w > 0.5 || b.dead ? 2 : 4)); // the bed
      const ch = b.dead ? 'x' : b.w > 0.5 ? '*' : b.w > 0.2 ? ',' : '.', col = b.dead ? C(BRICK, 8) : b.w > 0.5 ? C([MAG, YEL, RED, WHITE][k & 3], 15) : b.w > 0.2 ? C(YEL, 11) : C(ORANGE, 9);
      put(b.x, b.y - 1, ch, col); put(b.x, b.y, b.dead ? '_' : '|', b.dead ? C(BRICK, 8) : C(GREEN, b.w > 0.2 ? 13 : 7));
      if (b.weed) { put(b.x - 1, b.y, 'w', C(GREEN, 10)); put(b.x + 1, b.y, 'w', C(GREEN, 10)); }
      const lvl = Math.max(0, Math.round(b.w * 3)); // the water gauge under it
      text(b.x + 0.5, b.y + 2, b.dead ? 'DEAD' : b.weed ? 'WEED!' : b.w < 0.25 ? 'DRY!' : '~'.repeat(lvl).padEnd(3, '.'), b.dead ? C(GRAY, 7) : b.weed ? C(GREEN, 15) : b.w < 0.25 ? C(RED, 15) : C(CYAN, 12), 'center');
      if (k === cur) { put(b.x - 2, b.y, '>', C(WHITE, 15)); put(b.x + 2, b.y, '<', C(WHITE, 15)); }
    });
  };
  g.status = () => `PLANTS ${g.alive()}/18   ${Math.max(0, LEN - t) | 0}s   ARROWS move   SPACE water or weed`;
  g.outcome = () => ({ text: `${g.alive()} of 18 plants alive, ${tends} looked after in time` });
  g.reward = () => { const f = Math.min(1, t / LEN); return Math.round((3 * f + g.alive() * 0.6 * f * f + Math.min(60, tends) * 0.35) * 100) / 100; };
  return g;
};

// which shift each room offers
const SHIFT_FOR = { diner: 'serve', cafe: 'serve', noodle: 'serve', pizzeria: 'serve', burgerjoint: 'serve', taqueria: 'serve', sushibar: 'serve', icecream: 'serve', bakery: 'serve', chickenshop: 'serve', kebabshop: 'serve', bento: 'serve', takoyaki: 'serve', yakitori: 'serve', donutshop: 'serve', juicebar: 'serve', bagelshop: 'serve', thai: 'serve', pho: 'serve', dumplings: 'serve', dimsum: 'serve', kissaten: 'serve', izakaya: 'tapper', bodega: 'stock', drugstore: 'stock', fruitshop: 'stock', markethall: 'stock', delicatessen: 'serve', roastery: 'serve', noodlehouse: 'serve', store: 'stock', books: 'stock', bar: 'tapper', karaoke: 'tapper' };
// the cabinets in an arcade, in order, cycle through these; a credit is a dollar
// ---- the ring at the gym: a bout against the next fighter on the card, seen over your own shoulders (you're a
// wireframe, so they show through you). Read the wind-up and get out of the way: LEFT / RIGHT slip a punch (away
// from a hook; either way from a jab or an uppercut), DOWN held blocks (a jab all of it, a hook most of it, an
// uppercut none). UP throws at the head, SPACE at the body, and whichever their gloves are covering takes it. Make
// them miss and they're wide open for a moment. Three rounds of a minute: knock them down three times and it's over,
// or go down three times yourself; otherwise the judges decide.
// opts: { foe: index into BOXERS, hp: your health going in, max: your most }. After: g.hp (your health),
// g.result { win, how: 'KO' | 'TKO' | 'decision' | 'towel' }.
// wind: seconds of wind-up before a punch; gap: seconds between attacks; open: how long a miss leaves them open;
// guard: seconds between switching it high and low; moves: how often [jab, hook, uppercut]; combo: the chance of
// another punch straight after one that landed; feint: the chance a wind-up is only a fake
const BOXERS = [
  { name: 'Kid Pigeon', short: 'PIGEON', from: 'the Docks', rec: '2-9', hp: 80, dmg: 0.7, wind: 0.85, gap: [1.6, 2.6], open: 1.3, guard: 3,
    moves: [3, 2, 0], combo: 0, feint: 0, purse: 40, skin: [SKIN, 11], hair: [YEL, 10], trunks: [GRAY, 8], gloves: [RED, 11], wide: 0 },
  { name: 'Tommy Two-Tone', short: 'TWO-TONE', from: 'Chinatown', rec: '11-8', hp: 120, dmg: 0.85, wind: 0.66, gap: [1.2, 2.0], open: 1.0, guard: 2.2,
    moves: [3, 3, 1], combo: 0.15, feint: 0, purse: 75, skin: [SKIN, 8], hair: [BRICK, 3], trunks: [GREEN, 9], trunks2: [WHITE, 12], gloves: [RED, 11], wide: 0 },
  { name: 'Big Dumpling', short: 'DUMPLING', from: 'the Night Market', rec: '17-4', hp: 170, dmg: 1.3, wind: 0.8, gap: [1.7, 2.7], open: 1.2, guard: 2.8,
    moves: [1, 3, 2], combo: 0.1, feint: 0, purse: 120, skin: [SKIN, 10], hair: null, trunks: [YEL, 11], gloves: [BLUE, 10], wide: 2 },
  { name: 'Rosa "Rattlesnake" Ruiz', short: 'RUIZ', from: 'the Waterfront', rec: '24-2', hp: 160, dmg: 1.05, wind: 0.45, gap: [0.8, 1.4], open: 0.7, guard: 1.4,
    moves: [3, 3, 2], combo: 0.5, feint: 0.15, purse: 200, skin: [SKIN, 6], hair: [BRICK, 2], trunks: [MAG, 9], gloves: [RED, 11], wide: -1 },
  { name: 'The Ferryman', short: 'FERRYMAN', from: 'Lighthouse Island', rec: '39-0', hp: 220, dmg: 1.3, wind: 0.42, gap: [0.7, 1.3], open: 0.6, guard: 1.1,
    moves: [2, 3, 3], combo: 0.4, feint: 0.3, purse: 350, skin: [SKIN, 4], hair: [GRAY, 13], trunks: [BLUE, 8], gloves: [WHITE, 13], wide: 1 },
];
let boxRank = 0; // who's next on the card: the fighters you've beaten (all five: the champ, for a rematch)
const BOX_ROUND = 60, BOX_MOVES = ['jab', 'hook', 'upper'], BOX_HIT = { jab: 6, hook: 12, upper: 18 }, BOX_COUNT = 0.8;
GAMES.boxing = (rnd = Math.random, word = '', o = {}) => {
  const W = 32, H = 20, fi = clamp(o.foe | 0, 0, BOXERS.length - 1), F = BOXERS[fi], max = o.max || 100, omax = F.hp;
  const g = { id: 'boxing', title: 'BOXING', W, H, score: 0, over: false, foe: fi, name: F.name, purse: F.purse, result: null, hp: clamp(o.hp ?? max, 1, max) };
  let ohp = omax, phase = 'intro', pt = 0, round = 1, clock = BOX_ROUND, t = 0;
  // them: idle | wind | strike | open (missed you) | recover | flinch (just hit) | shell (covering up) | down
  let st = 'idle', stT = 0, guard = rnd() < 0.5 ? 'high' : 'low', guardT = F.guard, gapT = 0, move = 'jab', side = 1, fake = false, missed = false, landed = 0;
  // you: ready | block | dodge | punch | hurt | down
  let me = 'ready', meT = 0, dir = 0, aim = 'head', hand = 1, cool = 0, slipCool = 0;
  let downs = 0, myDowns = 0, who = '', count = 0, countT = 0, mash = 0, getUp = 0, flashT = 0, hurtT = 0, msg = '', msgT = 0;
  const pts = [0, 0];
  const say_ = (s, d = 0.8) => { msg = s; msgT = d; };
  const nextGap = () => F.gap[0] + rnd() * (F.gap[1] - F.gap[0]);
  const pickMove = () => { let r = rnd() * (F.moves[0] + F.moves[1] + F.moves[2]); for (let k = 0; k < 3; k++) if ((r -= F.moves[k]) < 0) return BOX_MOVES[k]; return 'jab'; };
  const windUp = (m, quick = 1) => { move = m; side = rnd() < 0.5 ? -1 : 1; st = 'wind'; stT = F.wind * (m === 'jab' ? 0.75 : m === 'upper' ? 1.15 : 1) * quick; fake = quick === 1 && rnd() < F.feint; };
  const end = (win, how) => {
    g.result = { win, how }; phase = 'end'; pt = 0;
    say_(how === 'decision' ? (win ? 'YOU WIN ON POINTS' : 'THE JUDGES GO THE OTHER WAY') : win ? how + '!' : how === 'KO' ? 'COUNTED OUT' : 'THE REF WAVES IT OFF', 9);
  };
  g.towel = () => { if (!g.result) g.result = { win: false, how: 'towel' }; };
  gapT = nextGap();
  // their punch lands now: slipped, blocked, or in the face
  const strike = ev => {
    // (a slip only gets you out of the way for its first 0.3s: after that you're coming back)
    if (me === 'dodge' && meT > 0.15 && (move !== 'hook' || dir === -side)) { missed = true; say_('SLIPPED IT', 0.6); ev.push('hop'); return; }
    missed = false;
    const full = BOX_HIT[move] * F.dmg, blocked = me === 'block' && move !== 'upper', d = blocked ? (move === 'jab' ? 0 : full * 0.35) : full;
    if (blocked) { say_('BLOCKED', 0.5); ev.push('wall'); }
    else { me = 'hurt'; meT = 0.35; say_(move === 'upper' ? 'UPPERCUT!' : move === 'hook' ? 'HOOK!' : 'JAB', 0.5); }
    if (d > 0) { g.hp = Math.max(0, g.hp - d); pts[1] += d; hurtT = 0.25; if (!blocked) ev.push('miss'); }
    if (g.hp <= 0) { // down you go
      myDowns++; ev.push('score');
      if (myDowns >= 3) return end(false, 'TKO');
      me = 'down'; phase = 'count'; who = 'you'; count = 0; countT = 0; mash = 0; getUp = 4 + myDowns * 5; say_('YOU\'RE DOWN', 9);
    }
  };
  // your punch: lands where they aren't covering, or anywhere when they're open
  const punch = (target, ev) => {
    aim = target; hand = -hand; me = 'punch'; meT = 0.2; cool = 0.34;
    // (staggered from your last one, they cover where it went in: a combo goes head, body, head)
    const lands = st === 'open' || (st === 'idle' || st === 'flinch' || st === 'recover') && (guard === 'high') !== (target === 'head');
    if (!lands) { // off the gloves, and now and then they make you pay for it
      ev.push('wall'); say_('BLOCKED', 0.4);
      if ((st === 'idle' || st === 'recover') && rnd() < 0.35 + fi * 0.1) windUp('jab', 0.55);
      return;
    }
    let d = target === 'head' ? 7 : 5;
    if (st === 'open') { d *= 1.5; say_('COUNTER!', 0.5); }
    ohp -= d; pts[0] += d; flashT = 0.12; ev.push('bump'); landed++;
    if (ohp <= 0) { // down they go
      downs++; ev.push('score'); ohp = 0;
      if (downs >= 3) { st = 'down'; return end(true, 'TKO'); }
      st = 'down'; phase = 'count'; who = 'them'; count = 0; countT = 0; say_('KNOCKDOWN!', 1.5);
      getUp = downs === 1 ? 3 + Math.floor(rnd() * 3) : rnd() < 0.5 ? 10 : 6 + Math.floor(rnd() * 3); // (the second time they might stay down)
      return;
    }
    if (st === 'open') { if (landed >= 3) { st = 'recover'; stT = 0.3; } return; } // (get a few in while it lasts)
    if (landed >= 3) { st = 'shell'; stT = 0.75; } else { st = 'flinch'; stT = 0.4; guard = target === 'head' ? 'high' : 'low'; } // (and they cover where you hit)
  };
  g.step = (dt, k) => {
    const ev = [];
    if (g.over) return ev;
    t += dt; pt += dt; msgT -= dt; flashT -= dt; hurtT -= dt;
    if (phase === 'intro') { if (pt > 2.6) { phase = 'fight'; say_('FIGHT!', 0.8); ev.push('end'); } return ev; }
    if (phase === 'end') { if (pt > 2.4) { g.over = true; ev.push(g.result.win ? 'clear' : 'end'); } return ev; }
    if (phase === 'break') { // between rounds: on the stool, a breather
      if (pt > 3) { phase = 'fight'; round++; clock = BOX_ROUND; st = 'idle'; me = 'ready'; gapT = nextGap(); say_(`ROUND ${round}`, 1); ev.push('end'); }
      return ev;
    }
    if (phase === 'count') {
      if (who === 'you' && (k.actP || k.upP || k.leftP || k.rightP || k.downP)) mash++;
      countT += dt;
      if (countT < BOX_COUNT) return ev;
      countT -= BOX_COUNT; count++; ev.push('brick');
      if (who === 'them') {
        if (count >= getUp && getUp < 10) { phase = 'fight'; st = 'recover'; stT = 0.6; ohp = omax * (downs === 1 ? 0.6 : 0.4); landed = 0; gapT = nextGap(); say_('BACK UP', 0.8); }
        else if (count >= 10) end(true, 'KO');
      } else if (mash >= getUp) { phase = 'fight'; me = 'ready'; g.hp = max * 0.3; say_('BACK ON YOUR FEET', 0.8); }
      else if (count >= 10) end(false, 'KO');
      return ev;
    }
    // the fight: you first (a slip on the very frame their punch arrives still counts), then them
    cool -= dt; slipCool -= dt; meT -= dt;
    if ((me === 'dodge' || me === 'punch' || me === 'hurt') && meT <= 0) { if (me === 'dodge') slipCool = 0.25; me = 'ready'; dir = 0; }
    if (me === 'ready' || me === 'block') {
      me = k.down ? 'block' : 'ready';
      if (me === 'ready' && slipCool <= 0 && (k.leftP || k.rightP)) { me = 'dodge'; dir = k.leftP ? -1 : 1; meT = 0.45; }
      else if (me === 'ready' && cool <= 0 && (k.upP || k.actP)) punch(k.upP ? 'head' : 'body', ev);
    }
    if (phase !== 'fight') return ev;
    stT -= dt;
    if (st === 'idle' || st === 'flinch' || st === 'shell' || st === 'recover') gapT -= dt; // (hitting them doesn't stop them coming back at you)
    if (st === 'idle') {
      if ((guardT -= dt) <= 0) { guard = rnd() < 0.5 ? 'high' : 'low'; guardT = F.guard * (0.6 + rnd() * 0.8); }
      if (gapT <= 0) windUp(pickMove());
    } else if (st === 'wind') {
      if (stT <= 0) { if (fake) { say_('FEINT', 0.5); windUp(pickMove(), 0.5); } else { st = 'strike'; stT = 0.28; strike(ev); } } // (a fake, then the real one, quick)
    } else if (st === 'strike') {
      if (stT <= 0 && phase === 'fight') {
        if (missed) { st = 'open'; stT = F.open; landed = 0; }
        else if (rnd() < F.combo) windUp(pickMove(), 0.6);
        else { st = 'recover'; stT = 0.35; }
      }
    } else if (stT <= 0) { if (st === 'shell') guard = rnd() < 0.5 ? 'high' : 'low'; st = 'idle'; landed = 0; }
    if (phase === 'fight' && (clock -= dt) <= 0) { // the bell
      ev.push('end');
      if (round < 3) { phase = 'break'; pt = 0; g.hp = Math.min(max, g.hp + max * 0.1); ohp = Math.min(omax, ohp + omax * 0.15); say_(`END OF ROUND ${round}`, 3); }
      else end(pts[0] + downs * 20 > pts[1] + myDowns * 20, 'decision');
    }
    g.score = Math.round(pts[0]);
    return ev;
  };
  // where everything is this frame: their body (dx, dy), head (hx, hy) and gloves ([x, y, size, flashing])
  const pose = () => {
    const hw = 4 + F.wide, flash = (Math.floor(t * 10) & 1) === 1;
    const high = [[-4, 4, 3], [2, 4, 3]], low = [[-hw - 1, 8, 3], [hw - 1, 8, 3]], P = { dx: 0, dy: 0, hx: 0, hy: 0, gl: guard === 'high' ? high : low };
    if (phase === 'end' && !g.result.win && st !== 'down') return { ...P, gl: [[-hw - 3, 0, 3], [hw + 1, 0, 3]] }; // arms up
    if (st === 'down') return { ...P, down: true };
    if (phase === 'count' || phase === 'break') return { ...P, gl: high }; // (standing off while you're down, or between rounds)
    if (st === 'wind') { // the tell: the punching glove drawn back and flashing
      const out = move === 'hook' ? [side < 0 ? -hw - 4 : hw + 2, 2, 3, flash] : move === 'upper' ? [side < 0 ? -hw : hw - 2, 11, 3, flash] : [side < 0 ? -hw - 1 : hw - 1, 6, 3, flash];
      const gl = side < 0 ? [out, high[1]] : [high[0], out];
      return { ...P, dx: move === 'hook' ? side : 0, dy: move === 'upper' ? 1 : 0, gl };
    }
    if (st === 'strike') { // coming at you, big
      const at = move === 'jab' ? [-2, 7, 5] : move === 'upper' ? [-2, 2, 5] : [-2 - side, 4, 5];
      return { ...P, gl: side < 0 ? [at, high[1]] : [high[0], at] };
    }
    if (st === 'open') return { ...P, dx: -side * 2, dizzy: true, gl: [[-hw - 1, 10, 3], [hw - 1, 10, 3]] };
    if (st === 'flinch') return aim === 'head' ? { ...P, hx: -hand, hy: -1, gl: [[-hw - 2, 6, 3], [hw, 6, 3]] } : { ...P, dy: 1, gl: [[-hw - 1, 9, 3], [hw - 1, 9, 3]] };
    if (st === 'shell') return { ...P, gl: [[-3, 3, 3], [0, 3, 3]] };
    if (st === 'recover') return { ...P, gl: [[-4, 6, 3], [2, 6, 3]] };
    return { ...P, dy: phase === 'fight' && (Math.floor(t * 2) & 1) ? 1 : 0 }; // (on their toes)
  };
  g.draw = (put, text) => {
    const blk = (x0, y0, w, h, bg, ch = ' ', col = 0) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(x, y, ch, col, bg); };
    // the crowd in the dark (a camera flash now and then), the ropes behind them, the canvas
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (y >= 12) { put(x, y, ' ', 0, C(GRAY, y < 14 ? 5 : 6)); continue; }
      const h = hash(x, y, 77), pop = hash(x, y, Math.floor(t * 3)) > 0.996 && y < 6;
      put(x, y, pop ? '*' : y < 6 && h > 0.78 ? (h > 0.93 ? 'o' : '.') : ' ', pop ? C(WHITE, 15) : C(GRAY, 3), C(GRAY, y < 6 ? 1 : 2));
    }
    for (const [y, c] of [[7, RED], [9, WHITE], [11, BLUE]]) for (let x = 3; x < 29; x++) put(x, y, '=', C(c, 11));
    for (const x of [2, 29]) blk(x, 6, 1, 7, C(GRAY, 7), '|', C(GRAY, 12));
    // them
    const P = pose(), hw = 4 + F.wide, bx = 16 + P.dx, by = P.dy;
    const sk = flashT > 0 ? C(F.skin[0], 15) : C(F.skin[0], F.skin[1]), hr = F.hair && C(F.hair[0], F.hair[1]), gl = C(F.gloves[0], F.gloves[1]);
    if (P.down) { // flat on the canvas
      blk(bx - 9, 14, 4, 3, sk); if (hr) blk(bx - 9, 14, 1, 3, hr);
      blk(bx - 5, 15, 9, 2, sk); blk(bx + 4, 15, 3, 2, C(F.trunks[0], F.trunks[1])); blk(bx + 7, 15, 5, 2, sk);
      blk(bx - 4, 13, 2, 2, gl); blk(bx + 1, 13, 2, 2, gl);
      text(bx - 7, 12, (Math.floor(t * 4) & 1) ? '* . *' : '. * .', C(YEL, 15), 'center');
    } else {
      for (const x0 of [bx - 3, bx + 2]) { blk(x0, 14 + by, 2, 3 - by, sk); blk(x0, 17, 2, 1, C(GRAY, 2)); } // legs, boots
      blk(bx - hw, 11 + by, 2 * hw + 1, 3, C(F.trunks[0], F.trunks[1]));
      if (F.trunks2) blk(bx, 11 + by, hw + 1, 3, C(F.trunks2[0], F.trunks2[1]));
      blk(bx - hw, 11 + by, 2 * hw + 1, 1, C(WHITE, 12)); // the waistband
      const skD = C(F.skin[0], Math.max(1, F.skin[1] - 3));
      blk(bx - hw, 7 + by, 2 * hw + 1, 4, sk); blk(bx - 1, 6 + by, 3, 1, sk); // chest, neck
      blk(bx - hw, 7 + by, 1, 4, skD); blk(bx + hw, 7 + by, 1, 4, skD); // (shaded down the sides)
      for (const e of [-1, 1]) blk(e < 0 ? bx - hw + 1 : bx + 1, 8 + by, hw - 1, 1, skD); // and under the chest
      const hx = bx + P.hx, hy = 1 + by + P.hy;
      blk(hx - 2, hy, 5, 5, sk);
      if (hr) { blk(hx - 2, hy, 5, 1, hr); put(hx - 2, hy + 1, ' ', 0, hr); put(hx + 2, hy + 1, ' ', 0, hr); }
      for (const e of [-1, 1]) put(hx + e, hy + 2, P.dizzy ? 'x' : ' ', C(WHITE, 15), C(GRAY, 1));
      put(hx, hy + 4, ' ', 0, C(RED, st === 'flinch' || st === 'open' ? 6 : 3)); // the mouth
      if (P.dizzy) text(hx, hy - 1, (Math.floor(t * 4) & 1) ? '* . *' : '. * .', C(YEL, 15), 'center');
      const line = (ax, ay, bx_, by_, bg) => { const n = Math.max(1, Math.abs(bx_ - ax), Math.abs(by_ - ay)); for (let q = 0; q <= n; q++) put(Math.round(ax + (bx_ - ax) * q / n), Math.round(ay + (by_ - ay) * q / n), ' ', 0, bg); };
      P.gl.forEach(([gx, gy, s, fl], j) => { // an arm from the shoulder, bent at the elbow, and its glove
        const e = j ? 1 : -1, sx = bx + e * (hw + 1), sy = 7 + by, x1 = bx + gx + (s >> 1), y1 = gy + by + s - 1;
        const ex = y1 < 10 + by ? sx + e * (Math.abs(x1 - sx) < 3 ? 1 : 0) : Math.round((sx + x1) / 2), ey = y1 < 10 + by ? Math.max(sy + 2, y1 + 1) : Math.round((sy + y1) / 2);
        line(sx, sy, ex, ey, skD); line(ex, ey, x1, y1, sk);
        const x0 = bx + gx, y0 = gy + by, base = fl ? [WHITE, 15] : F.gloves;
        blk(x0, y0, s, s - 1, C(base[0], base[1])); blk(x0, y0 + s - 1, s, 1, fl ? C(YEL, 14) : C(WHITE, 12)); // the glove and its laced cuff
        put(x0, y0, ' ', 0, C(base[0], Math.min(15, base[1] + 3))); put(x0 + s - 1, y0 + s - 2, ' ', 0, C(base[0], Math.max(1, base[1] - 4))); // (lit top left)
      });
      if (st === 'wind') text(bx, 0, (Math.floor(t * 8) & 1) ? '!!' : '', C(YEL, 15), 'center');
    }
    // you, from behind: head and shoulders in wire, gloves up
    const col = hurtT > 0 ? C(RED, 15) : C(GREEN, 14), fill = hurtT > 0 ? C(RED, 8) : C(GREEN, 7);
    const pcx = 16 + (me === 'dodge' ? dir * 7 : 0), pdy = me === 'down' || phase === 'end' && !g.result.win && myDowns ? 5 : me === 'hurt' ? 1 : 0;
    const wire = (x0, y0, w, h) => { for (let y = y0; y < Math.min(H, y0 + h); y++) for (let x = x0; x < x0 + w; x++) { const edge = y === y0 || x === x0 || x === x0 + w - 1; if (y === y0 && (x === x0 || x === x0 + w - 1)) continue; put(x, y, edge ? '#' : ':', edge ? col : fill); } }; // (rounded off at the top)
    wire(pcx - 2, 13 + pdy, 5, 4); wire(pcx - 6, 17 + pdy, 13, 3);
    for (const e of [-1, 1]) {
      let gx = pcx + (e < 0 ? -9 : 7), gy = 13 + pdy, s = 3;
      if (me === 'block') { gx = pcx + (e < 0 ? -4 : 2); gy = 11; }
      if (me === 'punch' && e === hand) { gx = bx + (e < 0 ? -2 : 1); gy = (aim === 'head' ? 3 : 8) + by; s = 2; } // out at the target
      const sx = pcx + e * 6, sy = 17 + pdy, x1 = gx + (s >> 1), y1 = gy + (s >> 1), n = Math.max(1, Math.abs(x1 - sx), Math.abs(y1 - sy));
      for (let q = 1; q < n; q++) put(Math.round(sx + (x1 - sx) * q / n), Math.round(sy + (y1 - sy) * q / n), ':', fill);
      blk(gx, gy, s, s, C(GREEN, 4), '@', col);
    }
    // the cards: both of you, the round, what just happened
    const bar = (v, m) => { const n = Math.ceil(clamp(v / m, 0, 1) * 10); return '[' + '#'.repeat(n) + '-'.repeat(10 - n) + ']'; };
    text(6, 0, 'YOU ' + bar(g.hp, max), C(g.hp < max * 0.25 ? RED : GREEN, 15), 'center');
    text(W - 7, 0, bar(ohp, omax) + ' ' + F.short, C(ohp < omax * 0.25 ? RED : YEL, 15), 'center');
    if (fi === 0 && phase === 'fight') { // the first one on the card: your corner talks you through him
      const [tip, tc] = st === 'wind' ? [move === 'hook' ? side < 0 ? 'SLIP RIGHT >>' : '<< SLIP LEFT' : '<< SLIP >>', YEL] : st === 'open' ? ['NOW! HIT HIM!', GREEN]
        : st === 'idle' ? [guard === 'high' ? 'HANDS HIGH: GO BODY' : 'HANDS LOW: GO HEAD', WHITE] : ['', WHITE];
      if (tip) { for (let x = 16 - Math.ceil(tip.length / 4) - 1; x <= 16 + Math.ceil(tip.length / 4); x++) put(x, 12, ' ', 0, C(GRAY, 1)); text(16, 12, tip, C(tc, 15), 'center'); }
    }
    if (phase === 'intro') {
      text(6, 2, F.name.toUpperCase(), C(YEL, 15), 'center');
      text(6, 3, `${F.rec}, out of ${F.from}`, C(WHITE, 13), 'center');
      text(6, 4, `PURSE $${F.purse}`, C(GREEN, 14), 'center');
    } else if (phase === 'count') text(who === 'them' ? W - 7 : 6, 3, count ? String(count) : '', C(WHITE, 15), 'center');
    if (msgT > 0 && msg) text(who === 'you' && phase === 'count' ? 16 : 6, phase === 'count' && who === 'you' ? 9 : 3 + (phase === 'count' ? 2 : 0), msg, C(msg === 'COUNTER!' || msg.endsWith('!') ? YEL : WHITE, 15), 'center');
  };
  g.status = () => {
    if (phase === 'count' && who === 'you') return 'MASH SPACE TO GET UP';
    const c = Math.max(0, Math.ceil(clock)), when = `ROUND ${round}  ${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`;
    return `${when}   LEFT/RIGHT slip   DOWN block   UP head   SPACE body`;
  };
  g.reward = () => g.result && g.result.win ? F.purse : 0;
  g.peek = () => ({ phase, st, stT, move, side, guard, fake, me, ohp, omax, hp: g.hp, round, clock, downs, myDowns, who, count });
  return g;
};

const ARCADE_GAMES = ['snake', 'breakout', 'crosser', 'pong'], CREDIT = 1;

// ---- driving a taxi: what a trip pays. The meter (taxiFare) by distance, and a tip for getting there quickly and
// smoothly; any crash on the way and there's no tip. took = seconds, harsh = seconds of hard braking or swerving.
// route = how far it is by the streets (defaults to dist); the clock is judged on that, not the meter, so a detour
// pays more on the meter but costs you the tip
function taxiPay(dist, took, harsh, crashed, route = dist) {
  const fare = Math.round(taxiFare(dist) * 100) / 100, expected = 6 + route / 1.4;
  const speed = clamp(expected / Math.max(took, 1), 0, 1), smooth = clamp(1 - harsh / 6, 0, 1);
  const tip = crashed ? 0 : Math.round(fare * (0.05 + 0.25 * speed + 0.2 * smooth) * 100) / 100;
  const stars = crashed ? 1 : 1 + Math.round(4 * (speed + smooth) / 2);
  return { fare, tip, stars, speed, smooth };
}

// ---- the casino: blackjack, roulette and slots. Each keeps going hand after hand until you get up: the game asks for
// your stake with a 'stake' event (minigame-ui.js takes the money, or calls g.refused() if you can't cover it) and
// pays out with 'payout' (g.win, the whole amount handed back). Luck (luck() in goods.js) nudges them your way a bit.
const CASINO_BETS = [5, 10, 25, 50, 100];
const betStep = (bet, dir) => CASINO_BETS[clamp(CASINO_BETS.indexOf(bet) + dir, 0, CASINO_BETS.length - 1)];
// blackjack: get closer to 21 than the dealer without going over. Picture cards are 10, an ace 1 or 11. The dealer
// draws to 17. A win pays 2 to 1 (your stake and as much again), a blackjack (21 in two cards) 3 to 2, a tie gives
// your stake back. Double: twice the stake, one more card, then you stand.
const CARD_RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], CARD_SUITS = '♠♥♦♣'; // spades, hearts, diamonds, clubs
const cardVal = c => Math.min(10, c % 13 + 1);
function bjTotal(hand) { let t = 0, aces = 0; for (const c of hand) { const v = cardVal(c); t += v; if (v === 1) aces++; } if (aces && t + 10 <= 21) t += 10; return t; }
function cardText(text, x, y, c, down) { // a card, three cells by four rows: rank and suit, or the back
  const red = (c / 13 | 0) % 4 === 1 || (c / 13 | 0) % 4 === 2, r = CARD_RANKS[c % 13], s = CARD_SUITS[(c / 13 | 0) % 4];
  const rows = down ? ['.----.', '|////|', '|////|', "'----'"] : ['.----.', `|${r.padEnd(4)}|`, `| ${s}  |`, `'-${r.padStart(2, '-')}-'`];
  rows.forEach((l, k) => text(x, y + k, l, down ? C(BLUE, 12) : red && k > 0 && k < 3 ? C(RED, 14) : C(WHITE, 15)));
}
GAMES.blackjack = (rnd = Math.random) => {
  const W = 32, H = 19, g = { id: 'blackjack', title: 'BLACKJACK', W, H, score: 0, over: false, bet: 10, win: 0 };
  let shoe = [], state = 'bet', you = [], dealer = [], wait = 0, doubled = false, msg = 'Place your bet.', ev = [];
  const fill = () => { shoe = []; for (let d = 0; d < 6; d++) for (let c = 0; c < 52; c++) shoe.push(c); for (let i = shoe.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [shoe[i], shoe[j]] = [shoe[j], shoe[i]]; } };
  fill();
  // a card off the shoe. Lucky: you don't bust if a card near the top would have saved you; the dealer does
  const deal = (hand, who) => {
    if (shoe.length < 20) fill();
    if (who === 'you' && bjTotal([...hand, shoe[0]]) > 21 && rnd() < luck() * 2) { const k = shoe.slice(1, 5).findIndex(c => bjTotal([...hand, c]) <= 21); if (k >= 0) [shoe[0], shoe[k + 1]] = [shoe[k + 1], shoe[0]]; }
    if (who === 'dealer' && rnd() < luck()) { const t = bjTotal([...hand, shoe[0]]); if (t >= 17 && t <= 21 && t >= bjTotal(you)) { const k = shoe.slice(1, 5).findIndex(c => bjTotal([...hand, c]) > 21); if (k >= 0) [shoe[0], shoe[k + 1]] = [shoe[k + 1], shoe[0]]; } }
    hand.push(shoe.shift()); ev.push('place');
  };
  const settle = () => {
    const stake = g.bet * (doubled ? 2 : 1), y = bjTotal(you), d = bjTotal(dealer), natural = you.length === 2 && y === 21, dNatural = dealer.length === 2 && d === 21;
    g.win = y > 21 ? 0 : natural && !dNatural ? g.bet * 2.5 : dNatural && !natural ? 0 : d > 21 || y > d ? stake * 2 : y === d ? stake : 0;
    msg = y > 21 ? `Bust with ${y}. The house takes ${fmt$(stake)}.` : g.win > stake ? `${natural ? 'BLACKJACK!' : d > 21 ? `Dealer busts with ${d}.` : `${y} beats ${d}.`} You win ${fmt$(g.win - stake)}.` : g.win === stake ? `Push at ${y}. Your stake back.` : `Dealer's ${d} beats your ${y}.`;
    state = 'done'; ev.push(g.win > stake ? 'score' : g.win ? 'place' : 'miss'); if (g.win) ev.push('payout');
  };
  g.refused = () => { state = 'bet'; you = []; dealer = []; msg = "You can't cover that bet."; };
  g.inRound = () => state === 'play' || state === 'dealer';
  g.state = () => state; g.hands = () => [you, dealer]; // (for the tests)
  g.step = (dt, k) => {
    ev = [];
    if (state === 'bet' || state === 'done') {
      if (k.upP) g.bet = betStep(g.bet, 1); if (k.downP) g.bet = betStep(g.bet, -1);
      if (k.actP && money < g.bet) msg = "You can't cover that bet.";
      else if (k.actP) {
        you = []; dealer = []; doubled = false; g.win = 0; ev.push('stake');
        deal(you, 'you'); deal(dealer, 'dealer'); deal(you, 'you'); deal(dealer, 'dealer');
        state = 'play'; msg = 'UP hit   SPACE stand   DOWN double';
        if (bjTotal(you) === 21 || bjTotal(dealer) === 21) { state = 'dealer'; wait = 0.6; }
      }
    } else if (state === 'play') {
      if (k.upP) { deal(you, 'you'); if (bjTotal(you) > 21) settle(); else if (bjTotal(you) === 21) { state = 'dealer'; wait = 0.5; } }
      else if (k.downP && you.length === 2 && money < g.bet) msg = "You can't cover doubling. UP hit, SPACE stand.";
      else if (k.downP && you.length === 2) { doubled = true; ev.push('double'); deal(you, 'you'); if (bjTotal(you) > 21) settle(); else { state = 'dealer'; wait = 0.5; } }
      else if (k.actP) { state = 'dealer'; wait = 0.4; }
    } else if (state === 'dealer' && (wait -= dt) <= 0) {
      if (bjTotal(dealer) < 17 && !(you.length === 2 && bjTotal(you) === 21)) { deal(dealer, 'dealer'); wait = 0.6; } else settle();
    }
    return ev;
  };
  g.draw = (put, text) => {
    const hide = state === 'play'; // the dealer's second card stays face down till you stand
    text(0, 0, `DEALER${hide ? '' : '  ' + bjTotal(dealer)}`, C(WHITE, 13));
    dealer.forEach((c, i) => cardText(text, 1 + i * 4, 1, c, hide && i === 1));
    text(0, 6, `YOU  ${you.length ? bjTotal(you) : ''}${doubled ? '   (doubled)' : ''}`, C(YEL, 14));
    you.forEach((c, i) => cardText(text, 1 + i * 4, 7, c, false));
    for (let x = 0; x < W; x++) put(x, 12, '=', C(GREEN, 6));
    text(0, 13, msg.slice(0, 62), C(WHITE, 15));
    text(0, 15, `BET ${fmt$(g.bet)}${state === 'bet' || state === 'done' ? '   UP/DOWN change it' : ''}`, C(YEL, 14));
    text(0, 16, `CASH ${fmt$(money)}`, C(GREEN, 13));
    if (luck() > 0) text(0, 17, 'Your jade feels warm.', C(GREEN, 9));
  };
  g.readout=()=>msg+(you.length?`  YOU ${bjTotal(you)}${doubled?' (doubled)':''} · DEALER ${state==='play'?bjTotal([dealer[0]])+' + ?':bjTotal(dealer)}`:'');
  g.status = () => state === 'play' ? 'UP hit   SPACE stand   DOWN double   E leave' : `SPACE deal (${fmt$(g.bet)})   UP/DOWN bet   E leave`;
  g.reward = () => 0;
  return g;
};
// roulette: a European wheel, 0 to 36. Bet on a colour, odd or even, a half, a dozen, or a single number; the ball
// goes round, slows, drops. Even money for the halves, 2 to 1 for a dozen, 35 to 1 for a number. Lucky: a losing
// spin sometimes gets a second go
const RL_RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const RL_WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const RL_BETS = [['RED', n => RL_RED.has(n), 2], ['BLACK', n => n > 0 && !RL_RED.has(n), 2], ['ODD', n => n % 2 === 1, 2], ['EVEN', n => n > 0 && n % 2 === 0, 2],
  ['1-18', n => n >= 1 && n <= 18, 2], ['19-36', n => n >= 19, 2], ['1ST 12', n => n >= 1 && n <= 12, 3], ['2ND 12', n => n >= 13 && n <= 24, 3], ['3RD 12', n => n >= 25, 3],
  ['7', n => n === 7, 36], ['17', n => n === 17, 36], ['ZERO', n => n === 0, 36]];
const rlCol = n => n === 0 ? GREEN : RL_RED.has(n) ? RED : GRAY;
GAMES.roulette = (rnd = Math.random) => {
  const W = 32, H = 19, g = { id: 'roulette', title: 'ROULETTE', W, H, score: 0, over: false, bet: 10, win: 0 };
  let state = 'bet', pick_ = 0, pos = 0, spinT = 0, spinLen = 0, start = 0, target = 0, result = null, msg = 'Pick a bet, then spin.', ev = [];
  g.refused = () => { state = 'bet'; msg = "You can't cover that bet."; };
  g.inRound = () => state === 'spin';
  g.state = () => state; g.result = () => result; g.choose = k => { pick_ = k; }; // (for the tests)
  g.step = (dt, k) => {
    ev = [];
    if (state === 'bet' || state === 'done') {
      if (k.leftP) pick_ = (pick_ + RL_BETS.length - 1) % RL_BETS.length; if (k.rightP) pick_ = (pick_ + 1) % RL_BETS.length;
      if (k.upP) g.bet = betStep(g.bet, 1); if (k.downP) g.bet = betStep(g.bet, -1);
      if (k.actP && money < g.bet) msg = "You can't cover that bet.";
      else if (k.actP) {
        ev.push('stake'); g.win = 0; result = null;
        let n = RL_WHEEL[rnd() * 37 | 0];
        if (!RL_BETS[pick_][1](n) && rnd() < luck()) n = RL_WHEEL[rnd() * 37 | 0]; // (lucky: another go)
        target = RL_WHEEL.indexOf(n); start = pos; spinLen = 3.2 + rnd() * 0.8; spinT = 0; state = 'spin'; msg = 'No more bets...';
        target = Math.round(start) + ((RL_WHEEL.indexOf(n) - Math.round(start) % 37) + 37) % 37 + 37 * 3; // three times round, then on to it
      }
    } else if (state === 'spin') {
      spinT += dt; const p = Math.min(1, spinT / spinLen), e = 1 - (1 - p) ** 3; // slowing down
      const np = start + (target - start) * e; if (Math.floor(np) !== Math.floor(pos)) ev.push('bump'); pos = np;
      if (p >= 1) {
        result = RL_WHEEL[Math.round(target) % 37]; const [name, wins, pays] = RL_BETS[pick_];
        g.win = wins(result) ? g.bet * pays : 0; state = 'done';
        msg = `${result} ${result === 0 ? 'GREEN' : RL_RED.has(result) ? 'RED' : 'BLACK'}. ${g.win ? `${name} wins! You get ${fmt$(g.win)}.` : `${name} loses.`}`;
        ev.push(g.win ? 'score' : 'miss'); if (g.win) ev.push('payout');
      }
    }
    return ev;
  };
  g.draw = (put, text) => {
    // the wheel, seen as a strip of its pockets going past, the ball over the middle one
    const c = Math.round(pos);
    text(15, 0, 'v', C(WHITE, 15));
    for (let k = -7; k <= 7; k++) {
      const n = RL_WHEEL[((c + k) % 37 + 37) % 37], x = 15 + k * 2;
      put(x, 1, ' ', 0, C(rlCol(n), k === 0 ? 10 : 5)); put(x, 2, ' ', 0, C(rlCol(n), k === 0 ? 10 : 5));
      text(x, 1, String(n).padStart(2), C(WHITE, k === 0 ? 15 : 10));
    }
    text(15, 3, '^', C(WHITE, 15));
    // the bets, the one you're on lit up
    RL_BETS.forEach(([name, , pays], k) => {
      const x = (k % 4) * 8, y = 5 + (k / 4 | 0) * 2, on = k === pick_;
      text(x, y, `${on ? '>' : ' '}${name}`.padEnd(9), C(on ? YEL : WHITE, on ? 15 : 10));
      text(x, y + 1, ` ${pays - 1}:1`, C(GRAY, 9));
    });
    text(0, 12, msg.slice(0, 62), C(WHITE, 15));
    text(0, 14, `BET ${fmt$(g.bet)} on ${RL_BETS[pick_][0]}`, C(YEL, 14));
    text(0, 15, `CASH ${fmt$(money)}`, C(GREEN, 13));
    if (luck() > 0) text(0, 17, 'Your jade feels warm.', C(GREEN, 9));
  };
  g.readout=()=>RL_BETS[pick_][0]+' · '+msg;
  g.status = () => state === 'spin' ? 'Round it goes...' : `LEFT/RIGHT bet   UP/DOWN stake   SPACE spin (${fmt$(g.bet)})   E leave`;
  g.reward = () => 0;
  return g;
};
// slots: three reels. Three alike on the line pays (sevens the most), and any cherries pay something back.
// Lucky: a losing pull sometimes spins again
const SLOT_SYMS = [['7', 1, 120, RED], ['BAR', 2, 40, WHITE], ['$', 3, 20, GREEN], ['BELL', 4, 12, YEL], ['CHERRY', 6, 6, MAG], ['PLUM', 7, 4, BLUE]];
const SLOT_GLYPH = { '7': '7', BAR: '=', $: '$', BELL: 'A', CHERRY: 'o', PLUM: '@' };
// each symbol as a little picture, 5 x 5 blocks: # in the symbol's colour, g a green stem or leaf, . nothing
const SLOT_PIX = {
  '7': ['#####', '...#.', '..#..', '.#...', '.#...'],
  BAR: ['#####', '.....', '#####', '.....', '#####'],
  $: ['.###.', '#.#..', '.###.', '..#.#', '.###.'],
  BELL: ['..#..', '.###.', '.###.', '#####', '..#..'],
  CHERRY: ['...g.', '..g.g', '.g..g', '##.##', '##.##'],
  PLUM: ['..g..', '.###.', '#####', '#####', '.###.'],
};
const SLOT_WEIGHT = SLOT_SYMS.reduce((s, x) => s + x[1], 0);
function slotPull(rnd) { const r = []; for (let k = 0; k < 3; k++) { let w = rnd() * SLOT_WEIGHT, i = 0; while ((w -= SLOT_SYMS[i][1]) > 0) i++; r.push(i); } return r; }
function slotPays(r) { // times the stake
  if (r[0] === r[1] && r[1] === r[2]) return SLOT_SYMS[r[0]][2];
  const ch = r.filter(i => SLOT_SYMS[i][0] === 'CHERRY').length;
  return ch === 2 ? 2 : ch === 1 ? 0.5 : 0;
}
GAMES.slots = (rnd = Math.random) => {
  const W = 26, H = 16, g = { id: 'slots', title: 'SLOTS', W, H, score: 0, over: false, bet: 5, win: 0 };
  let state = 'bet', reels = [0, 1, 2], spinT = 0, msg = 'Pull the lever.', ev = [], shown = [0, 1, 2];
  g.refused = () => { state = 'bet'; msg = "You can't cover that."; };
  g.inRound = () => false; // (a pull's over in a second)
  g.state = () => state; g.reels = () => reels;
  g.step = (dt, k) => {
    ev = [];
    if (state !== 'spin') {
      if (k.upP) g.bet = betStep(g.bet, 1); if (k.downP) g.bet = betStep(g.bet, -1);
      if (k.actP && money < g.bet) msg = "You can't cover that.";
      else if (k.actP) {
        ev.push('stake', 'launch'); g.win = 0; reels = slotPull(rnd);
        if (!slotPays(reels) && rnd() < luck() * 1.5) reels = slotPull(rnd); // (lucky: it spins again)
        spinT = 0; state = 'spin'; msg = '';
      }
    } else {
      spinT += dt;
      for (let k2 = 0; k2 < 3; k2++) shown[k2] = spinT < 0.7 + k2 * 0.35 ? (spinT * 14 + k2 * 2 | 0) % SLOT_SYMS.length : reels[k2]; // stopping left to right
      if (spinT > 0.7 + 2 * 0.35) {
        g.win = Math.round(g.bet * slotPays(reels) * 100) / 100; state = 'done';
        msg = g.win > g.bet ? `${slotPays(reels) >= 12 ? 'JACKPOT! ' : ''}Pays ${fmt$(g.win)}.` : g.win ? `One cherry: half your bet back, ${fmt$(g.win)}.` : 'Nothing.'; ev.push(g.win > g.bet ? 'clear' : g.win ? 'eat' : 'miss'); if (g.win) ev.push('payout');
      }
    }
    return ev;
  };
  g.draw = (put, text, chars) => {
    for (let x = 1; x < W - 1; x++) { put(x, 1, '=', C(YEL, 12)); put(x, 9, '=', C(YEL, 12)); }
    const sym = (k, d) => SLOT_SYMS[((state === 'spin' ? shown[k] : reels[k]) + d + SLOT_SYMS.length) % SLOT_SYMS.length];
    const pix = (s, row, col, dim) => { const c = SLOT_PIX[s[0]][row][col]; return c === '#' ? C(s[3], dim ? 5 : 13) : c === 'g' ? C(GREEN, dim ? 4 : 11) : null; };
    for (let k = 0; k < 3; k++) { // three reels: the symbol in the window as a picture, a glimpse of the ones above and below
      const x = 3 + k * 7, s = sym(k, 0), up = sym(k, -1), dn = sym(k, 1);
      for (let y = 2; y <= 8; y++) for (let dx = 0; dx < 5; dx++) put(x + dx, y, ' ', 0, C(WHITE, y === 2 || y === 8 ? 4 : 13));
      for (let row = 0; row < 5; row++) for (let col = 0; col < 5; col++) { const c = pix(s, row, col, false); if (c !== null) put(x + col, 3 + row, ' ', 0, c); }
      for (let col = 0; col < 5; col++) { const a = pix(up, 4, col, true), b = pix(dn, 0, col, true); if (a !== null) put(x + col, 2, ' ', 0, a); if (b !== null) put(x + col, 8, ' ', 0, b); }
    }
    put(1, 5, '>', C(RED, 15)); put(W - 2, 5, '<', C(RED, 15));
    text(0, 10, msg, C(WHITE, 15));
    const at = chars || ((c, y, str, col) => text(c / 2, y, str, col)); // the pay table, in the symbols' own colours
    [[[0, 3, 'x120'], [1, 3, 'x40'], [2, 3, 'x20'], [3, 3, 'x12']], [[4, 3, 'x6'], [5, 3, 'x4'], [4, 2, 'x2'], [4, 1, 'half']]].forEach((row, r) => {
      let c = 0;
      for (const [n, k, x] of row) { const s = SLOT_SYMS[n]; at(c, 11 + r, SLOT_GLYPH[s[0]].repeat(k), C(s[3], 15)); at(c + k + 1, 11 + r, x, C(GRAY, 10)); c += k + x.length + 4; }
    });
    text(0, 13, `BET ${fmt$(g.bet)}   CASH ${fmt$(money)}`, C(YEL, 14));
    if (luck() > 0) text(0, 14, 'Your jade feels warm.', C(GREEN, 9));
  };
  g.readout=()=>msg;
  g.status = () => `SPACE pull (${fmt$(g.bet)})   UP/DOWN bet   E leave`;
  g.reward = () => 0;
  return g;
};
