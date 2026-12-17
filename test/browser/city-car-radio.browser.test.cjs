'use strict';
// The car radio (city/car-radio.js): real stations from the Radio Browser directory, B to step through genres, heard only
// in a car. The directory and the audio element are faked here, so it runs with no network and no sound.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const PAGE=pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href;
const station=(name,url,extra={})=>({name,url,url_resolved:url,stationuuid:name.replace(/\W/g,''),codec:'MP3',hls:0,lastcheckok:1,...extra});
const JAZZ=[station('Plain HTTP','http://example.test/a.mp3'),station('A Playlist','https://example.test/live.m3u8'),station('Lossless','https://example.test/b.flac',{codec:'FLAC'}),
  station('Jazz One','https://example.test/jazz1.mp3'),station('Jazz One again','https://example.test/jazz1.mp3'),station('Jazz Two','https://example.test/jazz2.mp3')];
async function withPage(fn,{directory=true}={}){
  const browser=await chromium.launch();
  try{
    const p=await browser.newPage(),errors=[],asked=[];p.on('pageerror',e=>errors.push(e.message));
    await p.route(/radio-browser\.info/,route=>{const u=route.request().url();asked.push(u);
      if(!directory)return route.abort();
      if(/\/json\/url\//.test(u))return route.fulfill({json:{ok:true}});
      const tag=new URL(u).searchParams.get('tag');return route.fulfill({json:tag==='jazz'?JAZZ:[station(tag+' FM','https://example.test/'+tag+'.mp3')]});});
    await p.addInitScript(()=>{requestAnimationFrame=()=>0;}); // (no game loop: the test steps the radio itself)
    await p.addInitScript(()=>{ // an audio element that keeps a record instead of streaming
      window.Audio=class{constructor(){this.paused=true;this.volume=1;this.attrs={};window.__radioEl=this;}
        set src(v){this.attrs.src=v;}get src(){return this.attrs.src||'';}removeAttribute(k){delete this.attrs[k];}load(){}
        play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}};
    });
    await p.goto(PAGE);
    await p.evaluate(()=>{paused=false;soundOn=true;settings.radio=-1;radioTune(-1,true);});
    await fn(p,asked);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}
const settle=p=>p.waitForTimeout(50);
test('B in a car tunes real stations by genre, skipping what a browser cannot play, then off; silent on foot',()=>withPage(async(p,asked)=>{
  await p.evaluate(()=>{const c=cars.find(c=>!c.patrol&&!c.ev);me=c;mode='drive';c.player=true;px=c.x;py=c.y;});
  await p.keyboard.press('KeyB');await settle(p);
  let r=await p.evaluate(()=>({genre:radio.genre,src:__radioEl.src,paused:__radioEl.paused,saved:settings.radio,msg:msgText}));
  assert.equal(r.genre,0);assert.equal(r.src,'https://example.test/jazz1.mp3','the first https mp3 in the list');assert.equal(r.paused,false);assert.equal(r.saved,0);
  assert.match(r.msg,/Jazz - Jazz One/);
  assert.ok(asked.some(u=>/tag=jazz/.test(u)&&/is_https=true/.test(u)),'asked the directory for jazz over https');
  // the stream fails: the next station in the genre (not the duplicate of the failed one)
  await p.evaluate(()=>__radioEl.onerror());
  assert.equal(await p.evaluate(()=>__radioEl.src),'https://example.test/jazz2.mp3');
  // out of the car: still on, heard from the car, quieter; walk away and it fades out; back in: on again, full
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
  for(let k=1;k<n;k++){await p.keyboard.press('KeyB');await settle(p);}
  assert.equal(await p.evaluate(()=>radio.genre),n-1);
  assert.match(await p.evaluate(()=>__radioEl.src),/example\.test\/news\.mp3/);
  await p.keyboard.press('KeyB');await settle(p);
  r=await p.evaluate(()=>({genre:radio.genre,src:__radioEl.src,saved:settings.radio,msg:msgText}));
  assert.deepEqual([r.genre,r.src,r.saved],[-1,'',-1]);assert.match(r.msg,/Radio off/);
}));
test('the station you had on comes back when you get in a car again, even after a reload',()=>withPage(async p=>{
  await p.evaluate(()=>{mode='drive';radioTune(4,true);});await settle(p);
  assert.equal(await p.evaluate(()=>settings.radio),4);
  await p.reload();await p.evaluate(()=>{paused=false;soundOn=true;});
  await p.evaluate(()=>{mode='walk';radioTick();mode='drive';radioTick();});await settle(p);
  const r=await p.evaluate(()=>({genre:radio.genre,src:__radioEl.src,paused:__radioEl.paused}));
  assert.equal(r.genre,4);assert.match(r.src,/lofi\.mp3/);assert.equal(r.paused,false);
}));
test('with the directory unreachable, the stand-in stations play',()=>withPage(async p=>{
  await p.evaluate(()=>{mode='drive';radioTune(0,true);});await p.waitForTimeout(300);
  assert.match(await p.evaluate(()=>__radioEl.src),/^https:\/\/ice2\.somafm\.com\//);
},{directory:false}));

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
  // the recording plays until the stream really starts, then stands down
  const mix=()=>p.evaluate(()=>{const m={bossa:0,coffee:.55};radioCovers(m);return m.coffee;});
  assert.equal(await mix(),.55,'not playing yet: the recording carries on');
  await p.evaluate(()=>__radioEl.onplaying());
  assert.equal(await mix(),0,'live: the station instead');
  const inside=await p.evaluate(()=>__radioEl.volume);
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
