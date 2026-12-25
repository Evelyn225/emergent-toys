'use strict';
// The car radio (city/car-radio.js): real stations from the Radio Browser directory, B to step through genres, heard only
// in a car. The directory and the audio element are faked here, so it runs with no network and no sound.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const PAGE=pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href;
const station=(name,url,extra={})=>({name,url,url_resolved:url,stationuuid:name.replace(/\W/g,''),codec:'MP3',hls:0,lastcheckok:1,...extra});
const JAZZ=[station('Plain HTTP','http://example.test/a.mp3'),station('A Playlist','https://example.test/live.m3u8'),station('Lossless','https://example.test/b.flac',{codec:'FLAC'}),
  station('Jazz One','https://example.test/jazz1.mp3'),station('Jazz One again','https://example.test/jazz1.mp3'),station('Jazz Two','https://example.test/jazz2.mp3')];
async function withPage(fn,{directory=true,realAudio=false,curated=false}={}){
  const browser=await chromium.launch();
  try{
    const p=await browser.newPage(),errors=[],asked=[];p.on('pageerror',e=>errors.push(e.message));
    await p.route(/radio-browser\.info/,route=>{const u=route.request().url();asked.push(u);
      if(!directory)return route.abort();
      if(/\/json\/url\//.test(u))return route.fulfill({json:{ok:true}});
      const tag=new URL(u).searchParams.get('tag');return route.fulfill({json:tag==='jazz'?JAZZ:[station(tag+' FM','https://example.test/'+tag+'.mp3')]});});
    await p.addInitScript(()=>{requestAnimationFrame=()=>0;}); // (no game loop: the test steps the radio itself)
    if(!realAudio)await p.addInitScript(()=>{ // an audio element that keeps a record instead of streaming
      window.Audio=class{constructor(){this.paused=true;this.volume=1;this.attrs={};window.__radioEl=this;}
        set src(v){this.attrs.src=v;}get src(){return this.attrs.src||'';}removeAttribute(k){delete this.attrs[k];}load(){}
        play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}};
    });
    await p.goto(PAGE);
    await p.evaluate(curated=>{paused=false;soundOn=true;settings.radio=-1;radioTune(-1,true);
      if(!curated)for(const k in RADIO_CURATED)delete RADIO_CURATED[k];},curated); // (most tests are of the directory's stations)
    await fn(p,asked);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}
const settle=p=>p.waitForTimeout(50);
test('B in a car tunes real stations by genre, skipping what a browser cannot play, then off; silent on foot',()=>withPage(async(p,asked)=>{
  await p.evaluate(()=>{const c=cars.find(c=>!c.patrol&&!c.ev);me=c;mode='drive';c.player=true;px=c.x;py=c.y;});
  await tap(p);await settle(p);
  let r=await p.evaluate(()=>({genre:radio.genre,src:__radioEl.src,paused:__radioEl.paused,saved:settings.radio,msg:msgText}));
  assert.equal(r.genre,0);assert.equal(r.src,'https://example.test/jazz1.mp3','the first https mp3 in the list');assert.equal(r.paused,false);assert.equal(r.saved,0);
  assert.match(r.msg,/Jazz - Jazz One/);
  assert.ok(asked.some(u=>/tag=jazz/.test(u)&&/is_https=true/.test(u)),'asked the directory for jazz over https');
  // the stream fails: the next station in the genre (not the duplicate of the failed one)
  await p.evaluate(()=>__radioEl.onerror());
  assert.equal(await p.evaluate(()=>__radioEl.src),'https://example.test/jazz2.mp3');
  // out of the car: still on, heard from the car, quieter; walk away and it fades out; back in: on again, full
  await p.evaluate(()=>__radioEl.onplaying());await p.waitForTimeout(300);await p.evaluate(()=>radioTick());
  const full=await p.evaluate(()=>__radioEl.volume);
  await p.evaluate(()=>{mode='walk';radioTick();});
  r=await p.evaluate(()=>({paused:__radioEl.paused,volume:__radioEl.volume}));
  assert.equal(r.paused,false,'stood by the car: you still hear it');assert.ok(r.volume<full,`fainter outside (${r.volume} < ${full})`);
  await p.evaluate(()=>{px=worldCoord(me.x+1.5);radioTick();});
  const further=await p.evaluate(()=>__radioEl.volume);assert.ok(further<r.volume,'fainter still as you walk off');
  await p.evaluate(()=>{px=worldCoord(me.x+5);radioTick();});assert.equal(await p.evaluate(()=>__radioEl.paused),true,'50m off: out of earshot');
  await p.evaluate(()=>{px=me.x;mode='drive';radioTick();});assert.equal(await p.evaluate(()=>__radioEl.paused),false);
  // paused game, sound off: silent
  await p.evaluate(()=>{paused=true;radioTick();});assert.equal(await p.evaluate(()=>__radioEl.paused),true);
  await p.evaluate(()=>{paused=false;soundOn=false;radioTick();});assert.equal(await p.evaluate(()=>__radioEl.paused),true);
  await p.evaluate(()=>{soundOn=true;radioTick();});
  // every genre, then off
  const n=await p.evaluate(()=>RADIO_GENRES.length);
  for(let k=1;k<n;k++){await tap(p);await settle(p);}
  assert.equal(await p.evaluate(()=>radio.genre),n-1);
  assert.match(await p.evaluate(()=>__radioEl.src),/example\.test\/news\.mp3/);
  await tap(p);await settle(p);
  r=await p.evaluate(()=>({genre:radio.genre,src:__radioEl.src,saved:settings.radio,msg:msgText}));
  assert.deepEqual([r.genre,r.src,r.saved],[-1,'',-1]);assert.match(r.msg,/Radio off/);
}));
test('the station you had on comes back when you get in a car again, even after a reload',()=>withPage(async p=>{
  await p.evaluate(()=>{mode='drive';radioTune(4,true);});await settle(p);
  assert.equal(await p.evaluate(()=>settings.radio),4);
  await p.reload();await p.evaluate(()=>{paused=false;soundOn=true;});
  await p.evaluate(()=>{mode='walk';radioTick();mode='drive';radioTick();});await settle(p);
  const r=await p.evaluate(()=>({genre:radio.genre,src:__radioEl.src,paused:__radioEl.paused,want:RADIO_CURATED.lofi[0][1]})); // (after the reload: the curated stations again)
  assert.equal(r.genre,4);assert.equal(r.src,r.want);assert.equal(r.paused,false);
}));
test('with the directory unreachable, the stand-in stations play',()=>withPage(async p=>{
  await p.evaluate(()=>{mode='drive';radioTune(0,true);});await p.waitForTimeout(300);
  assert.match(await p.evaluate(()=>__radioEl.src),/^https:\/\/ice2\.somafm\.com\//);
},{directory:false}));

// (down and up sent together: press() waits for the page in between, which on a slow machine makes it a hold)
const tap=p=>Promise.all([p.keyboard.down('KeyB'),p.keyboard.up('KeyB')]);
test('a genre plays its curated ad-free stations first, then the directory\'s if none of those will',()=>withPage(async(p,asked)=>{
  await p.evaluate(()=>{const c=cars.find(c=>!c.patrol&&!c.ev);me=c;mode='drive';c.player=true;px=c.x;py=c.y;});
  await tap(p);await settle(p);
  const r=await p.evaluate(async()=>{
    const first=__radioEl.src,names=[];
    for(let k=0;k<RADIO_CURATED.jazz.length;k++){names.push(radio.playing.name);__radioEl.onerror();}
    return {first,names,after:__radioEl.src,curated:RADIO_CURATED.jazz.map(s=>s[0]),count:radio.stations.get('jazz').curated,
      all:Object.values(RADIO_CURATED).flat().every(([,u])=>u.startsWith('https://')),
      genres:RADIO_GENRES.every(g=>RADIO_CURATED[g[1]]?.length>=2)};
  });
  assert.equal(r.first,'https://icecast.radiofrance.fr/fipjazz-midfi.mp3','the first curated jazz station, at once');
  assert.deepEqual(r.names,r.curated,'every curated one before any other');assert.equal(r.count,r.curated.length);
  assert.equal(r.after,'https://example.test/jazz1.mp3','then the directory\'s');
  assert.ok(asked.some(u=>/tag=jazz/.test(u)),'the directory was still asked, for after');
  assert.equal(r.all,true);assert.equal(r.genres,true,'every genre, talk too, has at least two');
},{curated:true}));

test('a genre gets stations that are that genre: no tag-stuffers, no holiday stations, no half-word matches; the player\'s language first',()=>withPage(async p=>{
  const got=await p.evaluate(()=>{
    const s=(name,tags,language='')=>({name,url:'https://x.example/'+name,codec:'MP3',hls:0,lastcheckok:1,tags,language});
    const rows=[s('Everything FM','a,b,c,d,e,f,g,h,i,j,rock,k'),s('Xmas Rock','xmas rock,season'),s('Carols','christmas,rock'),
      s('Deutsch Rock','rock,pop','german'),s('Classic Rock','classic rock,rock','english'),s('Hard Rock','hard rock','english')];
    return {rock:radioPickStations(rows,'rock','english').map(x=>x.name),
      hiphop:radioPickStations([s('Rap One','hip hop,rnb'),s('Rap Two','hip-hop'),s('Polka','polka')],'hiphop','').map(x=>x.name),
      untagged:radioPickStations([{name:'Bare',url:'https://x.example/bare'}],'rock','english').map(x=>x.name)};
  });
  assert.deepEqual(got.rock,['Classic Rock','Deutsch Rock']);
  assert.deepEqual(got.hiphop,['Rap One','Rap Two']);
  assert.deepEqual(got.untagged,['Bare']);
}));

test('on a controller, D-pad down is the radio in a car and still opens actions on foot',()=>withPage(async p=>{
  const r=await p.evaluate(async()=>{
    const pad={index:0,id:'Standard test controller',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
    const tap=()=>{pad.buttons[13].value=1;controllerTick(1/60);pad.buttons[13].value=0;controllerTick(1/60);};
    mode='drive';controllerTick(1/60);tap();await new Promise(r=>setTimeout(r,50));
    const inCar={genre:radio.genre,hint:document.getElementById('controller-hint')?.textContent||'',sheet:!!CONTROLLER.sheet&&CONTROLLER.sheet.style.display!=='none'};
    mode='walk';controllerTick(1/60);tap();
    return {inCar,onFootGenre:radio.genre,actions:paused};
  });
  assert.equal(r.inCar.genre,0,'D-pad down in a car tuned the first genre');
  assert.match(r.inCar.hint,/D-pad down radio/);
  assert.equal(r.inCar.sheet,false,'no actions sheet in the car');
  assert.equal(r.onFootGenre,0,'on foot it left the radio alone');
  assert.equal(r.actions,true,'on foot it opened actions');
}));

test('a shop with music on plays a real station to suit it, in place of its recording once it is playing, and it follows you out of the door',()=>withPage(async p=>{
  await p.evaluate(()=>{window.__venueRadioTest=true;mode='room';room={kind:'barber',word:'BARBER',cell:[40,50],ret:[px,py,0],def:{}};radioTick();});await settle(p);
  let r=await p.evaluate(()=>({src:__radioEl.src,paused:__radioEl.paused,who:radio.cur&&radio.cur.who}));
  assert.equal(r.who,'venue');assert.match(r.src,/hiphop\.mp3/,'a barber plays hip hop');assert.equal(r.paused,false);
  // no recording cut off for the stream: the shop's quiet (but for its chatter) while the station comes in, which fades up
  const mix=()=>p.evaluate(()=>{const m={bossa:0,coffee:.55};radioCovers(m);return m.coffee;});
  assert.equal(await mix(),0,'coming in: no recording to cut off');
  assert.equal(await p.evaluate(()=>__radioEl.volume),0,'nothing heard before it plays');
  await p.evaluate(()=>{__radioEl.onplaying();radioTick();});
  assert.equal(await mix(),0,'live: the station instead');
  const first=await p.evaluate(()=>__radioEl.volume);
  await p.waitForTimeout(1600);await p.evaluate(()=>radioTick());
  const inside=await p.evaluate(()=>__radioEl.volume);
  assert.ok(first<inside*0.3,`it fades up as you walk in (${first} then ${inside})`);
  // out of the door: still heard, quieter; down the street: gone
  await p.evaluate(()=>{mode='walk';room=null;radioTick();});
  r=await p.evaluate(()=>({paused:__radioEl.paused,volume:__radioEl.volume}));
  assert.equal(r.paused,false);assert.ok(r.volume<inside,`through the door, quieter (${r.volume} < ${inside})`);
  await p.evaluate(()=>{px=worldCoord(px+4);radioTick();});
  assert.equal(await p.evaluate(()=>__radioEl.src),'','out of earshot: the stream is let go');
  // and with the setting off, shops keep their recordings
  await p.evaluate(()=>{settings.venueRadio=false;mode='room';room={kind:'barber',word:'BARBER',cell:[40,50],ret:[px,py,0],def:{}};radioTick();});await settle(p);
  assert.equal(await p.evaluate(()=>radio.cur),null);
}));

test('walking up to a shop with music on, its station loads and you hear it through the walls; inside, the same stream carries on',()=>withPage(async p=>{
  const r=await p.evaluate(async()=>{
    window.__venueRadioTest=true;mode='walk';room=null;tod=13;
    // a barber's, open, two cells off; nothing else with music about
    for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++)SHOP[idx(worldCoord(Math.floor(px)+x),worldCoord(Math.floor(py)+y))]=null;
    const sx=worldCoord(Math.floor(px)+2),sy=Math.floor(py),sh={word:'BARBER',kind:0,hours:[0,24]};SHOP[idx(sx,sy)]=sh;
    const step=()=>{radioStreet.t=-Infinity;radioTick();};
    px=worldCoord(sx+6.5);step();const far={cur:radio.cur&&radio.cur.key};
    px=worldCoord(sx+4);step();await new Promise(r=>setTimeout(r,50));step();const coming={cur:radio.cur&&radio.cur.key,paused:__radioEl.paused,volume:__radioEl.volume};
    px=worldCoord(sx+1.7);step();await new Promise(r=>setTimeout(r,50));step();
    const near={cur:radio.cur&&radio.cur.key,src:__radioEl.src,paused:__radioEl.paused};
    __radioEl.onplaying();await new Promise(r=>setTimeout(r,1600));step();const outside=__radioEl.volume;
    mode='room';room={kind:'barber',word:'BARBER',cell:[sx,sy],ret:[px,py,0],def:{}};step();await new Promise(r=>setTimeout(r,1600));step();
    const inside={cur:radio.cur&&radio.cur.key,src:__radioEl.src,volume:__radioEl.volume,bed:(()=>{const m={bossa:0,coffee:.55};radioCovers(m);return m.coffee;})()};
    return {far,coming,near,outside,inside,key:`venue:hiphop:${sx},${sy}`};
  });
  assert.equal(r.far.cur,null,'60m off: nothing');
  assert.equal(r.coming.cur,r.key,'35m off: already loading');assert.equal(r.coming.paused,false,'playing, so it buffers');assert.equal(r.coming.volume,0,'but silent');
  assert.equal(r.near.cur,r.key);assert.match(r.near.src,/hiphop\.mp3/);assert.equal(r.near.paused,false,'near: loading, playing');
  assert.ok(r.outside>r.inside.volume*0.25&&r.outside<r.inside.volume*0.7,`at the door, clearly there but quieter (${r.outside} vs ${r.inside.volume})`);
  assert.equal(r.inside.cur,r.key,'inside: the same station');assert.equal(r.inside.src,r.near.src,'not reloaded');assert.equal(r.inside.bed,0);
}));

test('a shop whose station is slow to come in puts its own recording on, and keeps it rather than cut over',()=>withPage(async p=>{
  await p.evaluate(()=>{window.__venueRadioTest=true;mode='room';room={kind:'barber',word:'BARBER',cell:[40,50],ret:[px,py,0],def:{}};radioTick();});await settle(p);
  const mix=()=>p.evaluate(()=>{const m={bossa:0,coffee:.55};radioCovers(m);return m.coffee;});
  assert.equal(await mix(),0);
  await p.evaluate(()=>{radio.cur.t0-=RADIO_VENUE_WAIT+1;radioTick();});
  let r=await p.evaluate(()=>({gaveUp:radio.cur.gaveUp,src:__radioEl.src,paused:__radioEl.paused}));
  assert.equal(r.gaveUp,true);assert.equal(r.src,'','the stream is let go');assert.equal(r.paused,true);
  assert.equal(await mix(),.55,'the recording');
  await p.evaluate(()=>{for(let k=0;k<5;k++)radioTick();});
  assert.equal(await p.evaluate(()=>__radioEl.src),'','and it does not try again this visit');
  // every station failing does the same
  await p.evaluate(()=>{mode='walk';room=null;radio.door=null;radioTick();mode='room';room={kind:'barber',word:'BARBER',cell:[60,70],ret:[px,py,0],def:{}};radioTick();});await settle(p);
  await p.evaluate(()=>{__radioEl.onerror();});
  r=await p.evaluate(()=>({gaveUp:!!radio.cur?.gaveUp,mix:(()=>{const m={bossa:0,coffee:.55};radioCovers(m);return m.coffee;})()}));
  assert.equal(r.gaveUp,true);assert.equal(r.mix,.55);
}));

test('a shop station through Web Audio sounds like ceiling speakers in a room; a car stereo does not',()=>withPage(async p=>{
  await p.route(/example\.test/,route=>route.fulfill({status:200,contentType:'audio/mpeg',body:''})); // (no real stream: it won't decode, so the test puts it back on the wiring)
  await p.mouse.click(5,5);
  const r=await p.evaluate(async()=>{
    audioStart();await actx.resume();window.__venueRadioTest=true;
    mode='room';room={kind:'barber',word:'BARBER',cell:[40,50],ret:[px,py,0],def:{}};radioTick();
    for(let k=0;k<60&&!radio.graph;k++)await new Promise(r=>setTimeout(r,50)); // (its stations come from the directory first: a slow machine takes a while)
    const g=radio.graph;if(!g)return null;
    radio.el=radio.spatialEl;radio.playing||={};radio.want=true;radio.live=true;radio.liveAt=0;radio.cur.gaveUp=false;
    const read=()=>({hp:g.hp.frequency.value,pk:g.pk.gain.value,lp:g.lp.frequency.value,wet:g.wet.gain.value});
    await new Promise(r=>setTimeout(r,800));radioApply();const shop=read();
    mode='walk';room=null;radio.door=null;radioTick();
    const c=cars.find(c=>!c.patrol&&!c.ev);me=c;mode='drive';c.player=true;px=c.x;py=c.y;radioTune(0,true);await new Promise(r=>setTimeout(r,50));
    // (the stand-in stream won't decode, so the car's station may have dropped to plain: put it back on the wiring)
    radio.el=radio.spatialEl;radio.playing||={};radio.want=true;radio.live=true;radio.liveAt=0;for(let k=0;k<3;k++)radioApply();await new Promise(r=>setTimeout(r,800));radioApply();
    return {shop,car:read()};
  });
  assert.ok(r,'wired through Web Audio');
  assert.ok(r.shop.hp>200&&r.shop.pk>3&&r.shop.lp<6000&&r.shop.wet>0.1,JSON.stringify(r.shop));
  assert.ok(r.car.hp<50&&r.car.pk<0.5&&r.car.lp>15000&&r.car.wet<0.02,JSON.stringify(r.car));
},{realAudio:true}));

test('the boombox plays its tapes and then the radio',()=>withPage(async p=>{
  const r=await p.evaluate(async()=>{
    mode='walk';room=null;fx.boombox=true;fx.song='aquarium';
    const next=nextSong();radioTick();await new Promise(r=>setTimeout(r,50));
    const tuned={next,who:radio.cur&&radio.cur.who,src:__radioEl.src,paused:__radioEl.paused};
    const names=[];for(let k=0;k<BOOMBOX_SONGS.length;k++)names.push(nextSong());
    fx.boombox=false;radioTick();
    return {...tuned,names,off:__radioEl.src};
  });
  assert.equal(r.next,'Radio: Jazz');assert.equal(r.who,'box');assert.equal(r.src,'https://example.test/jazz1.mp3');assert.equal(r.paused,false);
  assert.ok(r.names.includes('Arcade chiptunes')&&r.names.includes('Radio: Talk'),'the tapes are all still there, and every genre');
  assert.equal(r.off,'','switched off: the stream is let go');
}));

test('tuning in a car plays static from a random point in the recording, gone the moment the station starts',()=>withPage(async p=>{
  await p.route(/example\.test/,route=>route.fulfill({status:200,contentType:'audio/mpeg',body:''})); // (no real stream: it won't decode, so the test puts it back on the wiring)
  await p.mouse.click(5,5);
  const r=await p.evaluate(async()=>{
    audioStart();await actx.resume();
    const buf=actx.createBuffer(1,actx.sampleRate*4,actx.sampleRate);CLIPS['radio-tuning']=Promise.resolve(buf);
    const offsets=[];const realStart=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(when,off){if(this.buffer===buf)offsets.push(off);return realStart.call(this,when,off);};
    const c=cars.find(c=>!c.patrol&&!c.ev);me=c;mode='drive';c.player=true;px=c.x;py=c.y;
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const tune=async()=>{radioNext();for(let k=0;k<5;k++){radioTick();await wait(10);}};
    await tune();
    const tuning={running:actx.state,static:!!radio.static,gain:radio.static&&radio.static.g.gain.value,live:radio.live};
    await wait(300);radioTick();const level=radio.static&&radio.static.g.gain.value;
    __radioEl.onplaying&&__radioEl.onplaying();for(let k=0;k<25;k++)radioTick();
    const after={live:radio.live,static:radio.static};
    await tune();await wait(50);radioTick();
    return {tuning,level,after,again:!!radio.static,offsets,dur:buf.duration};
  });
  assert.equal(r.tuning.running,'running','headless Chromium runs Web Audio after a click');
  assert.ok(r.tuning.static,'static while it tunes');assert.ok(r.level>0.01,`and you hear it (${r.level})`);
  assert.equal(r.after.live,true);assert.equal(r.after.static,null,'the station is up: static gone');
  assert.ok(r.again,'tuning again: static again');
  assert.equal(r.offsets.length,2);assert.ok(r.offsets.every(o=>o>=0&&o<r.dur),'from somewhere in the recording');
}));
test('a car that goes up takes its radio with it: the stream stops and stays stopped',()=>withPage(async p=>{
  await p.evaluate(()=>{const c=cars.find(c=>!c.patrol&&!c.ev);me=c;mode='drive';c.player=true;px=c.x;py=c.y;radioTune(0,true);});await settle(p);
  await p.evaluate(()=>{__radioEl.onplaying();mode='walk';px=worldCoord(me.x+.8);radioTick();});
  assert.equal(await p.evaluate(()=>__radioEl.paused),false,'stood by it, the radio plays');
  const r=await p.evaluate(()=>{const c=me;me=null;c.fireT=0;carBang(c);c.wrecked=true;radioTick();radioTick();
    return {paused:__radioEl.paused,car:radio.car,cur:radio.cur};});
  assert.deepEqual(r,{paused:true,car:null,cur:null});
}));

test('a shop\'s music carries about 20 m out of its door and is gone by 25 m',()=>withPage(async p=>{
  const r=await p.evaluate(()=>{mode='walk';room=null;const at=audioWorldPosition(mode,room,px,py),g=d=>radioHeard({who:'venue',at:[at[0]+d,at[1]],...RADIO_SHOP_OUT}).gain;return {near:g(1),mid:g(2),edge:g(2.5),past:g(2.7)};});
  assert.ok(r.near>r.mid&&r.mid>0.002,`heard nearby (${r.near}, ${r.mid})`);
  assert.ok(r.edge<=0.002&&r.past<=0.002,`gone by 25 m (${r.edge}, ${r.past})`);
}));
