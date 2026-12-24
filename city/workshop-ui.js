// Physical workshop furniture, placement, supplies, and the customer outside your own building.
let workshopEl = null, drugSaleEl = null, workshopPlacement = null, workshopRun = null, drugBuyer = null;
const workshopHome = () => mode === 'room' ? homeRecord(room) : null; // (not at a friend's place: net.js)
// Keep the original placement/collision envelope; the fan has a real open
// front, rear plate, supported shaft and separate blades behind its guard.
function workshopFan(p,w,running){
  const c=Math.cos(p.a),s=Math.sin(p.a),metal=solid(GRAY),blade=solid(CYAN);
  metal.workshopRole='fan-frame';blade.workshopRole='fan-blade';
  const shaft=solid(GRAY);shaft.workshopRole='fan-shaft';
  return {x:p.x,y:p.y,radius:.25,box:boxAt(p.x,p.y,c,s,.15,.12,1.06,1.52),draw(vx,vy){
    const at=(u,v,z)=>[vx+c*u-s*v,vy+s*u+c*v,z],part=(u,v,hl,hw,z0,z1,role)=>{
      const q=at(u,v,0),b=boxAt(q[0],q[1],c,s,hl,hw,z0,z1);b.workshopRole=role;drawBox(b,metal);
    },rod=(a,b,r,shade)=>drawRod(...at(...a),...at(...b),r,shade);
    part(0,0,.15,.12,1.06,1.17,'fan-bottom');part(0,0,.15,.12,1.43,1.52,'fan-top');
    for(const side of [-1,1])part(side*.135,0,.015,.12,1.17,1.43,'fan-side');
    part(0,-.105,.12,.015,1.17,1.43,'fan-back');part(0,-.05,.06,.04,1.24,1.36,'fan-motor');
    rod([0,-.01,1.30],[0,.06,1.30],.018,shaft);
    const angle=w.powered&&running()?T*8:0;
    for(let k=0;k<3;k++){
      const a=angle+k*TAU/3;
      rod([Math.cos(a)*.025,.04,1.30+Math.sin(a)*.025],[Math.cos(a)*.088,.04,1.30+Math.sin(a)*.088],.018,blade);
    }
    for(let k=0;k<16;k++){
      const a=k*TAU/16,b=(k+1)*TAU/16;
      rod([Math.cos(a)*.116,.105,1.30+Math.sin(a)*.116],[Math.cos(b)*.116,.105,1.30+Math.sin(b)*.116],.006,metal);
    }
    for(const u of [-.06,0,.06]){
      const dz=Math.sqrt(.116**2-u*u);rod([u,.11,1.30-dz],[u,.11,1.30+dz],.0024,metal);
    }
  }};
}
function workshopProcessorShade(p,w,running){
  const c=Math.cos(p.a),s=Math.sin(p.a);
  return(i,t,L)=>{
    const f=HIT.face,u=HIT.u,z=HIT.w,on=w.powered,active=on&&running();
    BG[i]=C(GRAY,(2+L*.3)*shadeFace(f));set(i,' ',0);
    if(f!==3)return true;
    if(Math.abs(u)<.16&&z>1.20&&z<1.36){
      BG[i]=C(GRAY,1);const word=!on?'OFF':active?'RUN':'IDLE',letterW=.075,band=.075,zc=1.28;
      const along=dx*c+dy*s,tc=Math.max(.05,t-along*u),far=tc+Math.abs(along)*.24;
      set(i,signLine(word,u/letterW+word.length/2,(zc+band/2-z)/band,i,zc,tc,t,letterW,0,far,c,s)||' ',C(on?active?YEL:GREEN:GRAY,on?14:8+L*.3));
    }
    if(Math.hypot(u-.16,z-1.51)<.012){BG[i]=C(on?GREEN:RED,on?14:4);set(i,' ',0);}
    return true;
  };
}
function workshopProps(r, parts = null) { // (parts: draw these instead, as the placement preview does)
  const home = homeRecord(r); if (!home) return [];
  const w = workshopState(home), props = [];
  for (const p of parts || w.parts) {
    const ca = Math.cos(p.a), sa = Math.sin(p.a), box = (ox, oy, hl, hw, z0, z1, shade) =>
      BX(p.x + ox * ca - oy * sa, p.y + ox * sa + oy * ca, hl, hw, z0, z1, shade, ca, sa);
    if (p.id === 'bench') {
      props.push(box(0, 0, .95, .48, .83, .93, solid(BRICK, { panel: .3, top: '=' })));
      for (const x of [-.82, .82]) for (const y of [-.35, .35]) props.push(box(x, y, .035, .035, 0, .83, solid(GRAY)));
      continue;
    }
    if (p.id === 'growrack') {
      props.push(box(0,0,.75,.48,.55,.68,solid(GRAY,{top:'='})));
      for (const x of [-.62,.62]) for (const y of [-.35,.35]) props.push(box(x,y,.035,.035,0,.55,solid(GRAY)));
      for (const x of [-.4,0,.4]) {
        props.push(box(x,0,.12,.16,.68,.85,solid(BRICK,{top:':'})));
        if (p.crop) props.push(box(x,0,.19,.2,.85,1.7,(i,t,L)=>{
          const height=.2+(1-p.crop.left/WEED_GROW_TIME)*.65, z=HIT.w-.85;
          if (z>height) return false;
          const u=HIT.face<=2?HIT.v:HIT.u, width=Math.min(.19,.04+(height-z)*.45);
          const stem=Math.abs(u)<.018, branch=Math.abs(mod(z+Math.abs(u)*.85,.18)-.09)<.032;
          if (!stem && (!branch || Math.abs(u)>width)) return false;
          const bud=p.crop.left===0 && z>height-.08;
          BG[i]=C(bud?WARM:GREEN,L+4);set(i,' ',0);
          return true;
        }));
      }
      // The rail is always there; bought lamps visibly attach above the plants.
      props.push(box(0,-.4,.72,.035,1.82,1.9,(i,t,L)=>{
        const glow=w.upgrades.lamp&&w.powered&&HIT.face===6;BG[i]=C(glow?WARM:GRAY,glow?15:1+L*.35);set(i,' ',0);
        return true;
      }));
      for (const x of [-.68,.68]) props.push(box(x,-.4,.025,.025,.68,1.82,solid(GRAY)));
      continue;
    }
    const running = () => workshopRun?.home === home && workshopRun.bench.key === p.bench && game?.kind === 'workshop' || netWorkshopRunning(home,p.bench);
    if(p.id==='processor')props.push(box(0,0,.24,.27,.93,1.6,workshopProcessorShade(p,w,running)));
    if (p.id === 'packer') props.push(box(0, 0, .23, .27, .93, 1.23, solid(GRAY, { panel: .2, top: '=' })),
      box(0, 0, .06, .22, 1.23, 1.5, solid(MAG, { top: '_' })));
    if(p.id==='fan')props.push(box(0,0,.15,.12,.93,1.06,solid(GRAY)),workshopFan(p,w,running));
  }
  for(const p of props)p.here=true; // (it grows, spins and lights up by itself: render-furniture.js)
  return props;
}
function refreshWorkshopRoom() {
  if (!workshopHome()) return;
  refreshFurnishedRoom();
}
function nearWorkshopBench() {
  const home = workshopHome(); if (!home) return null;
  return workshopState(home).parts.filter(p => WORKSHOP_PARTS[p.id].halfX && Math.hypot(p.x - px, p.y - py) < 1.9 &&
    (p.x - px) * Math.cos(a) + (p.y - py) * Math.sin(a) > .15).sort((p,q) => Math.hypot(p.x-px,p.y-py)-Math.hypot(q.x-px,q.y-py))[0] || null;
}
// The workbench menu, in three tabs so it isn't one long list: Workshop (what you've set up and what to do with it),
// Buy (Mara's supplies and upgrades), How it works. It opens on Workshop once you have anything, on Buy before.
let workshopTab = null;
function openWorkshop(tab) {
  if(room?.guestHome)return openGuestWorkshop();
  const home = workshopHome(); if (!home) return;
  const w = workshopState(home);
  workshopEl ||= panel('workshop');
  const hasAny = w.parts.length || Object.keys(WORKSHOP_PARTS).some(id => w.owned[id] > 0);
  if (tab) workshopTab = tab; else if (workshopEl.style.display !== 'flex' || !workshopTab) workshopTab = hasAny ? 'work' : 'buy';
  const row = (...buttons) => `<div class="wsrow">${buttons.join('')}</div>`;
  const btn = (attrs, label, off = false) => `<button class="item" ${attrs} ${off ? 'disabled' : ''}>${label}</button>`;
  const priced = (attrs, label, price, off, note = '') => `<button class="item" ${attrs} ${off ? 'disabled' : ''}><span>${label}${note ? `<br><small>${note}</small>` : ''}</span><span class="lead"></span><span class="v">${price}</span></button>`;
  let body = '';
  if (workshopTab === 'work') {
    const place = Object.entries(WORKSHOP_PARTS).map(([id, d]) => {
      const left = w.owned[id] - w.parts.filter(p => p.id === id).length;
      return left > 0 ? btn(`data-place="${id}"`, `${cap(d.name)}${left > 1 ? ` &times;${left}` : ''}`) : '';
    }).join('');
    const powered = w.parts.some(p => p.id === 'processor' || p.id === 'growrack');
    const stations = [
      ...w.parts.filter(p => p.id === 'bench').map((b, n) => {
        const kit = w.parts.filter(p => p.bench === b.key).map(p => WORKSHOP_PARTS[p.id].name).join(', ') || 'empty';
        const why = workshopCanRun(home, b);
        return `<div class="wsst"><b>Bench ${n + 1}</b> <small>${kit}${why ? ` &middot; ${why}` : ''}</small>${row(btn(`data-run="${b.key}"`, 'Run a batch', !!why), btn(`data-pack="${b.key}"`, 'Pack up'))}</div>`;
      }),
      ...w.parts.filter(p => p.id === 'growrack').map((p, n) => {
        const c = p.crop, status = !c ? 'empty' : c.left === 0 ? 'ready to harvest' : `${Math.ceil(c.left / (w.upgrades.lamp ? 1.5 : 1))}s left${w.powered ? '' : ' (no power)'}${c.tended ? ' &middot; tended' : ''}`;
        const act = !c ? btn(`data-plant="${p.key}"`, 'Plant a seed', !w.powered || !w.seeds) : c.left === 0 ? btn(`data-harvest="${p.key}"`, 'Harvest') : btn(`data-tend="${p.key}"`, 'Tend', c.left > 50 || c.tended);
        return `<div class="wsst"><b>Grow rack ${n + 1}</b> <small>${status}</small>${row(act, btn(`data-pack="${p.key}"`, 'Pack up', !!c))}</div>`;
      })].join('');
    body = `${stations || '<p class="sub">Nothing set up yet. Place something from the crate below, or buy a starter crate.</p>'}
      ${place ? `<h2>to place</h2>${row(place)}` : ''}
      ${powered ? `<h2>power</h2>${btn('data-power', w.powered ? 'Unplug everything' : 'Plug everything in')}` : ''}`;
  } else if (workshopTab === 'buy') {
    const ups = Object.entries(WORKSHOP_UPGRADES).map(([id, u]) => priced(`data-upgrade="${id}"`, cap(u.name), w.upgrades[id] ? 'installed' : fmt$(u.price), w.upgrades[id] || money < u.price, u.description)).join('');
    body = `<h2>neon</h2>
      ${priced('data-kit', 'Starter crate', fmt$(WORKSHOP_KIT_PRICE), w.owned.bench >= 3 || money < WORKSHOP_KIT_PRICE, 'A bench, processor and press, plus 3 batches')}
      ${priced('data-refill', 'Refill cartridges &times;5', fmt$(WORKSHOP_REFILL_PRICE), money < WORKSHOP_REFILL_PRICE)}
      ${priced('data-fan', 'Cooling fan', fmt$(WORKSHOP_FAN_PRICE), money < WORKSHOP_FAN_PRICE || w.owned.fan >= 3, 'A wider safe range while cooking')}
      <h2>weed</h2>
      ${priced('data-rack', 'Grow rack', fmt$(WEED_RACK_PRICE), money < WEED_RACK_PRICE || w.owned.growrack >= 3, 'Comes with 3 seed pods')}
      ${priced('data-seeds', 'Seed pods &times;5', fmt$(WEED_SEEDS_PRICE), money < WEED_SEEDS_PRICE)}
      <h2>upgrades</h2>${ups}
      ${btn('data-call-supplier', 'Meet Mara outside instead')}`;
  } else {
    body = `<p class="sub"><b>Neon:</b> place a bench with a processor and a press on it, plug in, and run a batch. Hold SPACE for power, UP to vent, DOWN to seal; keep the heat in the safe band.</p>
      <p class="sub"><b>Weed:</b> plant a seed pod on a powered rack. It grows in 75 seconds (50 with grow lamps); tend it once it sprouts for premium quality, then harvest. Unplugging pauses it.</p>
      <p class="sub"><b>Selling:</b> carry packs out and a buyer finds you; stock kept in the closet sometimes draws one too. Q / left click uses a pack yourself.</p>`;
  }
  const tabs = [['work', 'Workshop'], ['buy', 'Buy'], ['help', 'How it works']].map(([k, l]) => `<button class="tab ${workshopTab === k ? 'on' : ''}" data-wstab="${k}" aria-pressed="${workshopTab===k}">${l}</button>`).join('');
  showPanel(workshopEl, `<style>#workshop .tabs{display:flex;gap:4px 14px;margin:4px 0 10px;flex-wrap:wrap}#workshop .tab{background:#13191b;border:1px solid #465452;color:#b7c4bb;opacity:1;font:inherit;cursor:pointer;padding:8px 10px;min-height:44px}#workshop .tab.on{opacity:1;text-decoration:none;background:#253732;border-color:#a9d9ca;color:#edf0df}
    #workshop .wsst{margin:8px 0 12px}#workshop .wsrow{display:flex;gap:8px;flex-wrap:wrap}#workshop .wsrow .item{width:auto;flex:1 1 auto}</style>
    <h1>Workshop</h1><p class="sub">${fmt$(money)} &middot; ${w.supplies} refills &middot; ${w.seeds} seed pods &middot; power ${w.powered ? 'on' : 'off'}</p>
    <div class="tabs">${tabs}</div>${body}<p class="hint">E / Esc close</p>`);
  workshopEl.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    let result;
    if (b.dataset.wstab) return openWorkshop(b.dataset.wstab);
    if (b.hasAttribute('data-call-supplier')) return callWorkshopSupplier();
    if (b.hasAttribute('data-kit')) result = orderWorkshopSupply(home,'kit');
    if (b.hasAttribute('data-refill')) result = orderWorkshopSupply(home,'refill');
    if (b.hasAttribute('data-rack')) result=orderWorkshopSupply(home,'rack');
    if (b.hasAttribute('data-seeds')) result=orderWorkshopSupply(home,'seeds');
    if (b.dataset.upgrade) result=orderWorkshopSupply(home,b.dataset.upgrade);
    if (b.dataset.plant) result=plantWeed(home,w.parts.find(p=>p.key===+b.dataset.plant));
    if (b.dataset.tend) result=tendWeed(w.parts.find(p=>p.key===+b.dataset.tend));
    if (b.dataset.harvest) result=harvestWeed(home,w.parts.find(p=>p.key===+b.dataset.harvest));
    if (b.hasAttribute('data-fan')) result=orderWorkshopSupply(home,'fan');
    if (b.hasAttribute('data-power')) w.powered = !w.powered;
    if (b.dataset.place) return beginWorkshopPlacement(b.dataset.place);
    if (b.dataset.run) return startWorkshopBatch(w.parts.find(p=>p.key===+b.dataset.run));
    if (b.dataset.pack) {
      const key = +b.dataset.pack,part=w.parts.find(p=>p.key===key);
      if(netHomeBenchBusy(home,{key:part?.bench??key}))return say('Someone is using this equipment.',3);
      if (w.parts.find(p=>p.key===key)?.crop) return say('Harvest the plant first.',3);
      w.parts = w.parts.filter(p=>p.key!==key && p.bench!==key); refreshWorkshopRoom();
    }
    if (result) say(result[1], 5);
    if (result?.[0] && (b.hasAttribute('data-kit') || b.hasAttribute('data-rack') || b.hasAttribute('data-fan'))) workshopTab = 'work'; // (bought something to set up: over to where you place it)
    refreshWorkshopRoom();updateDrugBuyer();saveGame(); openWorkshop(workshopTab);
  };
}
function beginWorkshopPlacement(id) {
  if(room?.guestHome)return say('Only the homeowner can move equipment.',3);
  const home = workshopHome(), w = home && workshopState(home);
  if (!w || !WORKSHOP_PARTS[id] || w.owned[id] <= w.parts.filter(p=>p.id===id).length) return;
  hidePanel(workshopEl); workshopPlacement = { id, home, a: 0, held }; held = -1;
  lockMouse();
  say('E: place   Q / click: rotate   Esc: cancel', 5);
}
function workshopCandidate() {
  const placement = workshopPlacement;
  if (!placement || workshopHome() !== placement.home) return { ok:false, reason:'Return to your apartment.' };
  const { id, home } = placement, w = workshopState(home);
  if (!WORKSHOP_PARTS[id].halfX) {
    const b = w.parts.filter(p=>p.id==='bench' && !w.parts.some(q=>q.bench===p.key && q.id===id))
      .sort((p,q)=>Math.hypot(p.x-px,p.y-py)-Math.hypot(q.x-px,q.y-py))[0];
    if (!b || Math.hypot(b.x-px,b.y-py)>3) return {ok:false, reason:'Stand near a bench with a free spot for this piece.'};
    return {ok:true, ...workshopAttachment(id,b), a:mod(b.a+placement.a,Math.PI*2)};
  }
  let x = Math.round((px+Math.cos(a)*1.8)*4)/4, y = Math.round((py+Math.sin(a)*1.8)*4)/4; const angle=placement.a;
  const d=WORKSHOP_PARTS[id];
  const hx = Math.abs(Math.cos(angle))*d.halfX+Math.abs(Math.sin(angle))*d.halfY, hy=Math.abs(Math.sin(angle))*d.halfX+Math.abs(Math.cos(angle))*d.halfY;
  // Quarter-grid positioning snaps the actual footprint to a nearby inner wall.
  if(Math.abs(x-hx-1)<.35)x=1+hx;
  if(Math.abs(x+hx-(room.W-1))<.35)x=room.W-1-hx;
  if(Math.abs(y+hy-(room.H-1))<.35)y=room.H-1-hy;
  const p = {id,x,y,a:angle}, bad = reason => ({...p,ok:false,reason});
  if (y-hy < room.H-6 || y+hy > room.H-1+1e-6 || x-hx < 1-1e-6 || x+hx > room.W-1+1e-6) return bad('Use the open workshop area near the entrance.');
  if (Math.abs(x-room.def.entry[0]) < hx+1) return bad('Keep the center aisle to the door clear.');
  for (let yy=y-hy-.15;yy<=y+hy+.15;yy+=.2) for(let xx=x-hx-.15;xx<=x+hx+.15;xx+=.2) {
    if (roomAt(clamp(xx,1.0001,room.W-1.0001),clamp(yy,1.0001,room.H-1.0001))!=='.' || room.props.some(o=>o.box && !o.walk && o.box.z0<1.3 && inBox(o.box,xx,yy,.1))) return bad('Leave space around the furniture.');
  }
  return {...p,ok:true};
}
function endWorkshopPlacement() {
  if (!workshopPlacement) return;
  held = workshopPlacement.held < inv.length ? workshopPlacement.held : -1; workshopPlacement = null;
}
function placeWorkshopPart() {
  const p = workshopCandidate();
  if (!p.ok) return say(p.reason, 3);
  const w = workshopState(workshopPlacement.home), {ok,...part}=p;
  w.parts.push({...part,key:w.next++});
  endWorkshopPlacement(); refreshWorkshopRoom(); saveGame();
  say(`${cap(WORKSHOP_PARTS[p.id].name)} placed. Next piece: E at the cupboard.`,4);
}
function workshopKey(e) {
  if (e.repeat || !workshopPlacement) return false;
  if (e.code==='Escape'||e.code==='KeyX') {endWorkshopPlacement(); return true;}
  if (e.code==='KeyQ'||e.code==='KeyR') {workshopPlacement.a=mod(workshopPlacement.a+Math.PI/2,Math.PI*2);return true;}
  if (e.code==='KeyE') {placeWorkshopPart();return true;}
  return /^Digit/.test(e.code);
}
function drawWorkshopPreview() {
  if (!workshopPlacement) return;
  const p=workshopCandidate(); if (!Number.isFinite(p.x)) return;
  const {ok,reason,...part}=p;
  drawGhostProps(workshopProps(room,[{...part,key:-1}]),p.ok); // (the piece itself, see-through: home-furnishing-ui.js)
}
// ---- the batch, heard: the rotor humming up and down with the power you give it, the hiss of a vent, the press
// coming down on a seal (a miss and the end: the arcade's own blips, minigame-ui.js)
let workshopHumVoice = null;
function sfxWorkshop(e) {
  const at = actx.currentTime;
  if (e === 'vent') { burst(at, 0.55, [filt('highpass', 2500, 0.7)], 0.09); return true; }
  if (e === 'seal') { tone(at, 85, 0.16, 0.14); burst(at, 0.08, [filt('lowpass', 500)], 0.12); tone(at + 0.05, 1800, 0.02, 0.04, 'square'); return true; }
  return false;
}
function tickWorkshopHum() {
  const now = actx.currentTime;
  if (!(game?.kind === 'workshop' && !game.g.over && gameplayAudioAllowed())) {
    if (workshopHumVoice) { workshopHumVoice.g.gain.setTargetAtTime(0, now, 0.05); workshopHumVoice.o.stop(now + 0.3); workshopHumVoice = null; }
    return;
  }
  if (!workshopHumVoice) {
    const o = actx.createOscillator(), lp = filt('lowpass', 500), g = actx.createGain();
    o.type = 'sawtooth'; g.gain.value = 0; shot(o, lp, g, sfxBus); o.start(); workshopHumVoice = { o, lp, g };
  }
  const heat = game.g.state().heat, v = workshopHumVoice;
  v.o.frequency.setTargetAtTime(55 + heat * 140, now, 0.08); v.lp.frequency.setTargetAtTime(400 + heat * 1400, now, 0.1); v.g.gain.setTargetAtTime(0.035, now, 0.1);
}
function startWorkshopBatch(bench) {
  if(room?.guestHome)return startGuestWorkshopBatch(bench);
  if(netHomeBenchBusy(workshopHome(),bench))return say('Someone is already using this bench.',3);
  const home=workshopHome(), problem=home && workshopCanRun(home,bench);
  if (!home || problem) return say(problem || 'Use your own workshop.',4);
  hidePanel(workshopEl); workshopRun={home,bench};
  const w=workshopState(home);
  startGame('workshop','workshop','',{fan:w.parts.some(p=>p.id==='fan'&&p.bench===bench.key),controller:w.upgrades.controller});
  game.onDone=quality=>{say(finishWorkshopBatch(home,bench,quality)[1],6);updateDrugBuyer();saveGame();};
}
function buyerDoor(home) {
  if(home.kind==='home_island')return [...FERN_HOUSE.door];
  const clear=(x,y)=>!map[idx(Math.floor(x),Math.floor(y))]&&!isWater(x,y);
  if (home.door) for(const offset of [.24,-.24,.4,-.4,0]) {
    const [x,y]=home.door;
    for(const [dx,dy] of [[offset,0],[0,offset]]) if(clear(worldCoord(x+dx),worldCoord(y+dy))) return [worldCoord(x+dx),worldCoord(y+dy)];
  }
  const cx=home.cell%N,cy=Math.floor(home.cell/N),sh=SHOP[home.cell];
  for(let r=1;r<9;r++) for(let dy=-r;dy<=r;dy++) for(let dx=-r;dx<=r;dx++) {
    const x=worldCoord(cx+dx),y=worldCoord(cy+dy);
    if(clear(x+.5,y+.5)&&[[1,0],[-1,0],[0,1],[0,-1]].some(([ox,oy])=>SHOP[idx(worldCoord(x+ox),worldCoord(y+oy))]===sh)) return [x+.5,y+.5];
  }
  return null;
}
function updateDrugBuyer() {
  if (T<buyerAwayUntil || !owned.homes.length || !drugBuyerInterested()) {drugBuyer=null;return;}
  const inside=room?.guestHome?null:workshopHome(), home=inside || (drugBuyer && owned.homes.find(h=>h.cell===drugBuyer.home)) ||
    owned.homes.reduce((b,h)=>near(h.cell%N,Math.floor(h.cell/N),px,py)<near(b.cell%N,Math.floor(b.cell/N),px,py)?h:b);
  const doorKey = home.door?.join(',') || '';
  if (drugBuyer?.home===home.cell && drugBuyer.doorKey===doorKey) return;
  const point=buyerDoor(home); if(!point)return;
  const visit=drugBuyer?.home===home.cell?drugBuyer.visit:newDrugVisit();
  drugBuyer={home:home.cell,doorKey,x:point[0],y:point[1],visit,look:streetContactLook(drugBuyerProfile(visit.id))};
}
function nearDrugBuyer() {
  updateDrugBuyer();
  if(mode!=='walk'||!drugBuyer||drugBuyer.dead||drugBuyer.hidden)return null;
  const ex=rel(drugBuyer.x-px),ey=rel(drugBuyer.y-py),d=Math.hypot(ex,ey);
  return d<.5&&(d<.12||(ex*Math.cos(a)+ey*Math.sin(a))/d>.4) ? drugBuyer : null;
}
function drawDrugBuyer() {
  updateDrugBuyer();if(drugBuyer)drawStreetContact(drugBuyer,'$',MAG);
}
function openDrugSale() {
  beginDrugNegotiation();
}
function completeDrugSale() {
  offerDrugSale();
}
function workshopPanelKey(e) {
  const el=[workshopEl,drugSaleEl,supplierEl].find(el=>el?.style.display==='flex');if(!el)return false;
  if(el===drugSaleEl && /^(INPUT|SELECT)$/.test(e.target?.tagName) && e.code!=='Escape' && e.code!=='KeyE')return true;
  if(e.code==='Escape'||e.code==='KeyE')hidePanel(el);
  else if(el===drugSaleEl&&e.code==='Digit1')completeDrugSale();
  return true;
}
function workshopPrompt() {
  if(workshopPlacement) {const p=workshopCandidate();return p.ok?'E: place equipment   Q: rotate   X: cancel':p.reason+'   X: cancel';}
  if(nearWorkshopSupplier())return 'E: Mara · supplies and equipment';
  if(nearDrugBuyer()) {
    const b=drugBuyerProfile(drugBuyer.visit.id), product=b.product==='any'?'weed or Neon':ITEMS[b.product].name;
    return `E: ${b.name} · ${product}${b.premium?' (premium)':''} · up to ${drugBuyer.visit.remaining} packs`;
  }
  const b=nearWorkshopBench();
  if(b?.id==='growrack') return b.crop?.left===0?'E: harvest weed':'E: check grow rack';
  if(b)return workshopCanRun(workshopHome(),b)?'E: set up workshop equipment':'E: run a Neon batch';
  return '';
}
function workshopUse() {
  if(workshopPlacement){placeWorkshopPart();return true;}
  if(nearWorkshopSupplier()){openWorkshopSupplier();return true;}
  if(nearDrugBuyer()){openDrugSale();return true;}
  const b=nearWorkshopBench();
  if(b&&room?.guestHome){if(b.id==='bench')startGuestWorkshopBatch(b);else if(b.crop?.left===0)netHomeRequest('harvest',{bench:b.key});else openGuestWorkshop();return true;}
  if(b?.id==='growrack') {
    if (b.crop?.left===0) {say(harvestWeed(workshopHome(),b)[1],5);refreshWorkshopRoom();updateDrugBuyer();saveGame();}
    else openWorkshop();
    return true;
  }
  if(b){if(workshopCanRun(workshopHome(),b))openWorkshop();else startWorkshopBatch(b);return true;}
  return false;
}
