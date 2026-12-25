// Searchable places are data; the map, list, contacts and waypoints share the same records.
const MAP_CATEGORIES={all:'All',players:'Players',contacts:'Contacts',homes:'Homes',food:'Food',transport:'Transport',essentials:'Services',activities:'Things to do',shops:'Shops'};
const MAP_COLORS={players:'#a9ffb0',contacts:'#ffd575',homes:'#ffe960',food:'#f9a67b',transport:'#8ecbff',essentials:'#9bdfbb',activities:'#d9b6ff',shops:'#c8cbd4',area:'#b2b9c7'};
const MAP_NAV={path:null,next:0,lastT:-99,routeFrom:null,nearby:false};
let mapPlaceCache=null,mapRenderPosition=null;
function mapPlayerLocation() {
  if(mapRenderPosition)return {...mapRenderPosition};
  if(mode==='room') {
    const ret=room?.ret||room?.lobby?.ret||room?.below?.ret;
    if(ret?.length>=2)return {x:ret[0],y:ret[1]};
    if(['station','train'].includes(room?.kind)&&stations[room.st]){const s=stations[room.st];return {x:s.x,y:s.y};}
    if(streetSpot)return {x:streetSpot.x,y:streetSpot.y};
  }
  if((mode==='drive'||mode==='taxi')&&me)return {x:mode==='taxi'?(me.ex??me.x):me.x,y:mode==='taxi'?(me.ey??me.y):me.y};
  return {x:px,y:py};
}
const mapMetres = distance => distance>=1000?`${(distance/1000).toFixed(1)} km`:`${Math.round(distance/10)*10} m`;
const mapEscape = text => String(text).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
function nearestWorkshopHome() {
  const p=mapPlayerLocation();
  return owned.homes.reduce((best,h)=>!best||mapDistance(p,{x:h.cell%N,y:Math.floor(h.cell/N)})<mapDistance(p,{x:best.cell%N,y:Math.floor(best.cell/N)})?h:best,null);
}
function mapShopCategory(sh) {
  if(sh.word==='REALTY')return 'homes';
  if(/^(PHARMACY|DRUGSTORE|HOSPITAL|FIRE DEPT|POLICE|BANK|LAUNDRY|STORAGE|AUTO REPAIR)$/.test(sh.word))return 'essentials';
  if(/^(GAS|CARS)$/.test(sh.word))return 'transport';
  if(/^(ARCADE|GYM|CINEMA|KARAOKE|PACHINKO|CRANE GAME|GACHA|CASINO|MUSEUM|AQUARIUM|VELVET|MAHJONG)$/.test(sh.word))return 'activities';
  if(stockFor('',sh.word).some(id=>['food','drink'].includes(ITEMS[id]?.kind)))return 'food';
  return 'shops';
}
function mapDirectory() {
  const out=[],seen=new Set(),add=p=>{out.push({...p,color:MAP_COLORS[p.category]||'#ccc'});};
  for(const [x,y,name,color,kind] of bigMapLabels()) {
    if(kind==='shop'||worldReady&&WILD_ISLANDS.some(i=>i.name===name))continue;
    let category=kind==='area'?'area':'activities';
    if(stations.some(s=>s.name===name)||EL_STATIONS.some(s=>s.name===name)||name==='Airport'||name==='Fern airstrip'||name==='Fern boat landing')category='transport';
    if(name==='Fern House')category='homes';
    if(['Police','Fire station','Hospital'].includes(name))category='essentials';
    add({id:`place:${name}:${x}:${y}`,name,x,y,category,kind,description:name==='Fern House'?`A secluded house with sea-view terrace, workshop and storage. For sale: ${fmt$(ITEMS.home_island.price)}. Visit the front door to view the listing.`:name==='Fern airstrip'?'Rough 660 m strip, east-west. Light planes only; clear approaches at both ends. Boat landing on the west coast.':name==='Fern boat landing'?'Long timber landing on the west coast. Tie up alongside; your rental waits for the return trip.':name==='Fern Falls'?'A small waterfall and woodland trail. Follow the path east from Fern House.':category==='transport'?'Station or transport connection.':'City landmark.',color});
  }
  for(let k=0;k<SHOP.length;k++) {
    const sh=SHOP[k];if(!sh?.word||sh.kind===SHOP_APTS||sh.kind===SHOP_SHUT||seen.has(sh))continue;
    seen.add(sh);const x=k%N+.5,y=Math.floor(k/N)+.5;
    if(sh.islandCabin) {
      const cabin=ISLAND_CABINS.find(c=>c.id===sh.islandCabin);
      if(cabin?.room)add({id:cabin.id,name:cabin.name,x:cabin.door[0],y:cabin.door[1],category:'activities',kind:'shelter',
        description:'An unlocked public fishing shelter. Sit on a bench, look through the old tackle and read the visitors\' log.',status:'Open shelter'});
      continue;
    }
    const stock=stockFor('',sh.word).slice(0,6).map(id=>ITEMS[id]?.name).filter(Boolean);
    add({id:cityPlaceAtCell(k)?.id||`shop:${k}`,name:sh.word,x,y,category:mapShopCategory(sh),kind:'shop',shop:sh,
      description:sh.base==='fire'?'Firefighter shifts at the dispatch terminal inside. Engine, hose and paid emergency calls.':sh.base==='amb'?'Paramedic shifts at the dispatch terminal inside. Treat patients and drive them to hospital.':stock.length?`Sells ${stock.join(', ')}.`:'Visit the counter to see what is available.',
      status:openAt(sh,tod)?'Open now':'Closed now',hours:sh.hours,fee:sh.fee||0});
  }
  if(worldReady)for(const island of WILD_ISLANDS)add({id:`island:${island.id}`,name:island.name,x:island.landing[0],y:island.landing[1],category:'activities',kind:'island',description:island.note+' Island ferry calls at the west-shore jetty.',status:'Ferry / boat landing on west shore'});
  for(const stop of FERRY_STOPS)add({id:`ferry:${stop.id}`,name:`Island ferry · ${stop.name}`,x:stop.land[0],y:stop.land[1],category:'transport',kind:'ferry',description:'Island Belle ferry loop: City Marina, Cabin Cove, Cormorant Rock, Juniper Isle, Crescent Sands and Fern Island. Walk aboard, sit by a real sea-view window, visit the café or use the open deck. $4 per boarding. Press E at the terminal to wait and board.',status:'Ferries run all day'});
  if(STADIUM_SITE?.sh){const b=stadiumBounds();add({id:'stadium',name:'The Yards Ground',x:(b.x0+b.x1)/2,y:b.y1+.5,category:'activities',kind:'sight',description:'Soccer: the city league, Wednesdays 19:30 and Saturdays 15:00. Tickets at the turnstiles on the south side, $15 to $40.'});}
  if(SKATEPARK)add({id:'skatepark',name:'Skatepark',x:SKATEPARK.bx*8+(SKATEPARK.x0+SKATEPARK.x1)/2,y:SKATEPARK.by*8+(SKATEPARK.y0+SKATEPARK.y1)/2,category:'activities',kind:'sight',description:'Flat bars, ledges, a manual pad, mini ramp, bowl and vert ramp on smooth concrete. Ollie onto an edge going along it to grind; A and D keep your balance, Space pops you off.',status:'Free · open all hours'});
  for(const sight of QUIET_PLACES)add({id:sight.id,name:sight.name,...sight.entry,category:'activities',kind:'sight',description:sight.description,status:'Quiet place · free'});
  if(typeof SKATE_SPOTS!=='undefined')for(const spot of SKATE_SPOTS)add({...spot,category:'activities',kind:'sight',status:'Skate spot · free · open all hours'});
  if(worldReady)for(const sight of ISLAND_SIGHTS)add({...sight,category:'activities',kind:'sight',description:sight.text,status:'Outdoor sight · free'});
  for(const [kind,site] of Object.entries(STREET_SCENES))if(site&&kind!=='boxes') {
    const along=kind==='moving'?(movingPhase()==='leftovers'?.46:-.35):0;
    const p=kind==='chalk'?{x:site.x,y:site.y+1.1}:scenePoint(site,along,kind==='moving'?.28:.22);
    add({id:`street-scene:${kind}`,name:site.name||'Moving day',...p,category:'activities',kind:'sight',
      description:kind==='railway'?'A working miniature behind a toy shop window: station, river bridge and hillside tunnel. Press the brass button for a demonstration.':kind==='chalk'?'Stand on the white footprints to see a chalk whale carrying a golden skyline. Drawing starts at nine, develops through the afternoon, and washes away in rain.':'Friday moving day, 9am to 5pm. A van, boxes and an uncooperative sofa; a free lamp is left after five.',
      status:kind==='moving'?(movingPhase()==='loading'?'Moving today':movingPhase()==='leftovers'?'Van has left':'Quiet today'):'Outdoor sight · free'});
  }
  for(const h of owned.homes) {
    const point=h.door||buyerDoor(h)||[h.cell%N+.5,Math.floor(h.cell/N)+.5];
    add({id:cityHomeId(h),name:`Your ${ITEMS[h.kind].name}`,x:point[0],y:point[1],category:'homes',kind:'home',home:h,
      description:h.kind==='home_island'?'Your island house: workshop, sea-view terrace, bed and shared 120-item closet.':h.kind==='home_room'?`Your room, ${fmt$(RENT)} a week: a bed, a cooker and a shared 120-item closet.`:'Your apartment: workshop, bed and a shared 120-item closet.',status:h.kind==='home_room'?'Rented':'Owned'});
  }
  const fernListing=out.find(p=>p.name==='Fern House');
  if(fernListing&&owned.homes.some(h=>h.kind==='home_island')) {
    fernListing.description='Your secluded island house. Workshop, storage and a sea-view terrace.';
    fernListing.status='Owned';
  }
  add({id:'friday-fish-off',name:'Friday Fish-off · Bait & Tackle',x:FISH_HUT.x+FISH_HUT.hatch,y:FISH_HUT.y-FISH_HUT.hw-.2,category:'activities',kind:'sight',
    description:'Weekly biggest-fish competition. Join any time Friday for your own five-minute round. Free entry; cash prizes. Entry and results stay open when the tackle shop is shut.',
    status:fishingCompetitionStatus()||(fishingCompetitionOpen()?'Friday entries open all day':'Next entry: Friday')});
  const home=nearestWorkshopHome(),meeting=home&&(home.door||buyerDoor(home));
  add({id:'supplier',name:'Mara · workshop supplier',x:supplierVisit?.x??meeting?.[0]??null,y:supplierVisit?.y??meeting?.[1]??null,
    category:'contacts',kind:'supplier',virtual:!supplierVisit,description:'Yellow cap, teal jacket. Equipment, seed pods, refills and upgrades. Call her to your apartment from here.',
    status:supplierVisit?'Waiting outside your apartment':home?'Available to call':'Buy an apartment to set up a workshop'});
  regularPlaces(add); bizPlaces(add); rarePlaces(add); // (regulars-ui.js, business-ui.js)
  if(drugBuyer) {
    const b=drugBuyerProfile(drugBuyer.visit.id);
    add({id:`buyer:${b.id}`,name:`${b.name} · buyer`,x:drugBuyer.x,y:drugBuyer.y,category:'contacts',kind:'buyer',description:b.description,status:'Waiting outside your apartment'});
  }
  for(const [index,c] of owned.cars.entries())add({id:`car:${index}`,name:`Your ${ITEMS[c.model]?.name||'car'}`,x:c.x,y:c.y,category:'transport',kind:'car',
    description:c.impound?`Clamped in the police impound outside the station. Press E at the car to pay the ${fmt$(c.impound.fee)} release fee.`:'Your parked vehicle.',status:c.wrecked?'Wrecked':c.impound?`Impounded · ${fmt$(c.impound.fee)}`:'Owned'});
  // street races (street-races.js) and the speed cameras (speed-cameras.js): on the map, as GTA marks its races
  for(const s of raceSpots())add({id:`race:${s.id}`,name:s.name||(s.kind==='drag'?'Drag strip':'Drift pad'),x:s.x,y:s.y,category:'activities',kind:'race',
    description:s.kind==='sprint'?`Night street race: a checkpoint sprint across town against three. ${fmt$(RACE.sprint.entry)} in, ${fmt$(RACE.sprint.prize[0])} to win. Pull up in a car, stopped, and press E.`:s.kind==='drag'?`Night drag race: 402 m, one rival, a light tree. ${fmt$(RACE.drag.entry)} in, ${fmt$(RACE.drag.prize)} to win. Pull up in a car, stopped, and press E.`:`Drift pad: a minute to score as much as you can sideways. Pull up in a car, stopped, and press E.`,
    status:`21:00 to 05:00 · ${raceNight()?'on now':'not yet'}`});
  for(const c of speedCams())add({id:`speedcam:${c.id}`,name:`Speed camera · ${titleCase(streetName(c.x,c.y)||'street')}`,x:c.post[0],y:c.post[1],category:'transport',kind:'speedcam',
    description:`Flashes anything over 60 km/h in the 50 here, both ways: ${fmt$(SPEEDCAM.fine[0])} and ${fmt$(SPEEDCAM.fine[1])} a km/h over.`,status:'Speed camera'});
  for(const z of avgCams())add({id:`avgcam:${z.id}`,name:`Average speed check · ${titleCase(z.street)}`,x:z.gates[0].posts[0][0],y:z.gates[0].posts[0][1],category:'transport',kind:'speedcam',
    description:`Cameras at both ends of ${z.len*10} m of ${titleCase(z.street)} time you between them: an average over 60 km/h is a fine, either way along.`,status:'Average speed check'});
  for(const b of fleet)if(b.deal==='mine'||b.hired)add({id:`boat:${b.id}`,name:`${b.hired?'Your rental':'Your boat'} · ${b.name}`,x:b.x,y:b.y,category:'transport',kind:'boat',description:b.hired?'Waiting for your return trip. Bring it back to the marina to end the rental.':'Your boat stays where you tie it up.',status:b.hired?'Hired':'Owned'});
  for(const [index,v] of vendors.entries())add({id:`vendor:${index}`,name:v.type.name,x:v.x,y:v.y,category:'food',kind:'vendor',description:`Street vendor: ${v.type.item}.`});
  for(const f of emergencyIncidents())if(!f.out)add({id:f.id,name:f.kind==='medical'?'Medical call':f.kind==='car'?'Vehicle fire':'Building fire',x:f.x,y:f.y,category:'activities',kind:'incident',description:f.assigned?'Emergency crew assigned.':'Emergency call awaiting a crew.'});
  const incident=emergencyTarget();if(incident)add({id:'emergency-call',name:incident.what,x:incident.x,y:incident.y,category:'activities',kind:'objective',description:'Your emergency dispatch destination.'});
  const task=taskTarget(),job=jobTarget(),delivery=courierRoute();
  for(const [id,p,name] of [['task',task,'Current favor'],['job',job,'Current job'],['courier',delivery?.recipient,'Courier delivery']]) {
    if(p)add({id,name,x:p.x,y:p.y,category:'activities',kind:'objective',description:id==='courier'?'Rooftop destination. The route marks a street approach; use the stairs or roof route.':'Your current objective.'});
  }
  return out.concat(netPlayerPlaces());
}
function mapFilteredPlaces() {
  if(net.on||BIGMAP.places.some(p=>p.kind==='player'))netRefreshMapPlaces();
  const q=BIGMAP.query.trim().toLowerCase(),origin=mapPlayerLocation();
  const key=`${q}|${BIGMAP.category}|${origin.x}|${origin.y}|${Math.floor(tod*4)}`; // (what is open changes the order)
  if(mapPlaceCache?.places===BIGMAP.places&&mapPlaceCache.key===key)return mapPlaceCache.results;
  const results=BIGMAP.places.filter(p=>(BIGMAP.category==='all'?(p.category!=='area'||q):p.category===BIGMAP.category)&&
    (!q||`${p.name} ${p.description} ${p.category}`.toLowerCase().includes(q)))
    .sort((a,b)=>{
      const av=a.virtual||a.x===null,bv=b.virtual||b.x===null;
      if(av!==bv)return av?1:-1;if(av)return a.name.localeCompare(b.name);
      const ac=a.shop&&!openAt(a.shop,tod),bc=b.shop&&!openAt(b.shop,tod);if(BIGMAP.category!=='all'&&!q&&ac!==bc)return ac?1:-1; // (somewhere you can go now, before somewhere shut)
      return mapDistance(origin,a)-mapDistance(origin,b)||a.name.localeCompare(b.name);
    });
  mapPlaceCache={places:BIGMAP.places,key,results};return results;
}
function mapPlaceDistance(p) {return p.virtual?'On call':p.x===null?'Contact':mapMetres(mapDistance(mapPlayerLocation(),p)*10);}
function mapPlaceStreet(p) {
  if(p.x===null||p.virtual)return '';
  const island=wildIslandAt(p.x,p.y,12);if(island)return island.name;
  const street=streetName(p.x,p.y);if(street)return street;
  for(let r=1;r<=8;r++)for(let oy=-r;oy<=r;oy++)for(let ox=-r;ox<=r;ox++) {
    if(Math.abs(ox)!==r&&Math.abs(oy)!==r)continue;
    const x=mapCoordinate(Math.floor(p.x)+ox,MAP_WORLD.width),y=mapCoordinate(Math.floor(p.y)+oy,MAP_WORLD.height);
    if(ROAD[idx(x,y)]){const name=streetName(x+.5,y+.5);if(name)return name;}
  }
  return '';
}
function mapRouteLabel() {
  if(MAP_NAV.path)return 'walking route';
  if(!mapWaypoint)return 'direction only';
  const p=mapPlayerLocation(),island=wildIslandAt(mapWaypoint.x,mapWaypoint.y,12)||wildIslandAt(p.x,p.y,12);
  if(!island)return 'direction only';
  return island.id==='fern'?'ferry / boat / light aircraft access':'ferry / boat access';
}
function mapDirectoryUI() {
  const list=bigMapEl.querySelector('.places'),details=bigMapEl.querySelector('.place-detail'),hits=mapFilteredPlaces();
  const route=bigMapEl.querySelector('.route-status');route.hidden=!mapWaypoint;
  if(mapWaypoint)route.innerHTML=`<span>${mapEscape(mapWaypoint.name)}<br>${mapMetres(mapRouteDistance())} · ${mapRouteLabel()}</span><button data-map="clear-route">Clear</button>`;
  const selected=BIGMAP.places.find(p=>p.id===BIGMAP.selected);
  bigMapEl.querySelector('.directory').classList.toggle('has-selection',!!selected);
  bigMapEl.querySelector('.results-count').textContent=`${hits.length} places · nearest first`;
  list.innerHTML=hits.slice(0,BIGMAP.limit).map(p=>`<button class="place-row ${BIGMAP.selected===p.id?'selected':''}" data-place="${mapEscape(p.id)}"><span><b style="color:${p.color}">${mapEscape(p.name)}</b><small>${mapEscape([p.status||MAP_CATEGORIES[p.category]||'District',mapPlaceStreet(p)].filter(Boolean).join(' · '))}</small></span><span class="distance">${mapPlaceDistance(p)}</span></button>`).join('')||'<p class="empty">No places match. Try another name or category.</p>';
  if(hits.length>BIGMAP.limit)list.innerHTML+='<button class="more-places" data-map="more">Show more places</button>';
  for(const b of bigMapEl.querySelectorAll('[data-category]'))b.setAttribute('aria-pressed',String(b.dataset.category===BIGMAP.category));
  details.hidden=!selected;
  if(!selected)return;
  const p=selected,hours=p.hours?`${String(p.hours[0]).padStart(2,'0')}:00–${String(p.hours[1]).padStart(2,'0')}:00`:'';
  const address=p.x===null?'':[mapPlaceStreet(p),DISTRICT_TITLE[districtAt(p.x,p.y)]].filter(Boolean).join(' · ');
  const supplierWaiting=p.kind==='supplier'&&supplierVisit&&supplierVisit.home===nearestWorkshopHome()?.cell;
  const actions=[];
  const island=wildIslandAt(p.x,p.y,12),origin=mapPlayerLocation();
  if(island&&!wildIslandAt(origin.x,origin.y,12)) {
    actions.push('<button data-map="island-marina">Find a boat at the marina</button>');
    if(island.id==='fern')actions.push('<button data-map="island-airport">Find a light plane at the airport</button>');
  }
  if(p.kind==='supplier'&&!supplierWaiting)actions.push(`<button data-map="call-supplier" ${owned.homes.length?'':'disabled'}>${supplierVisit?'Call Mara to nearest home':'Call Mara to my apartment'}</button>`);
  if(p.x!==null&&!p.virtual) {
    if(mapWaypoint?.id===p.id)actions.push('<button data-map="go">Follow waypoint</button>');
    else actions.push('<button data-map="waypoint">Set waypoint</button>');
  }
  if(p.kind==='supplier'&&!owned.homes.length)actions.push('<button data-map="find-housing">Find a realty office</button>');
  details.innerHTML=`<div class="detail-head"><small>${mapEscape(MAP_CATEGORIES[p.category]||'District')} · ${mapPlaceDistance(p)}</small><button data-map="unselect" aria-label="Close place details">×</button></div><h2>${mapEscape(p.name)}</h2><p>${mapEscape(p.description)}</p>
    <p>${mapEscape(address)}</p><p class="place-status">${mapEscape([p.status,hours,p.fee?`Entry ${fmt$(p.fee)}`:''].filter(Boolean).join(' · '))}</p>
    <div class="detail-actions">${actions.join('')}</div>`;
}
function selectMapPlace(id,centre=true) {
  const p=BIGMAP.places.find(p=>p.id===id);if(!p)return;
  BIGMAP.selected=id;
  bigMapEl.querySelector('.directory').hidden=false;
  if(centre&&p.x!==null) {BIGMAP.cx=p.x;BIGMAP.cy=p.y;BIGMAP.z=Math.max(BIGMAP.z,12);}
  BIGMAP.found=p.x!==null?{x:p.x,y:p.y,t:performance.now()/1000}:null;
  mapDirectoryUI();bigMapDraw();
}
function setMapWaypoint(p) {
  if(!p||p.x===null||p.virtual)return;
  mapWaypoint={id:p.id,name:p.name,x:p.x,y:p.y};MAP_NAV.path=null;MAP_NAV.routeFrom=null;MAP_NAV.next=0;
  updateMapNavigation(true);showMap=true;saveGame();
  if(bigMapOpen()){mapDirectoryUI();bigMapDraw();}
  say(`${wildIslandAt(p.x,p.y,12)?'Boat or aircraft only':'Waypoint'}: ${p.name}`,4);
}
function clearMapWaypoint() {
  mapWaypoint=null;MAP_NAV.path=null;MAP_NAV.routeFrom=null;MAP_NAV.next=0;
  saveGame();if(bigMapOpen()){mapDirectoryUI();bigMapDraw();}
}
function updateMapNavigation(force=false) {
  if(!mapWaypoint)return;
  if(mapWaypoint.id.startsWith('player:')&&(!net.on||!net.peers.has(mapWaypoint.id.slice(7)))){mapWaypoint=null;MAP_NAV.path=null;return;}
  if(mapWaypoint.id==='supplier'&&!supplierVisit){mapWaypoint=null;MAP_NAV.path=null;return;}
  if(mapWaypoint.id.startsWith('buyer:')&&!drugBuyer){mapWaypoint=null;MAP_NAV.path=null;return;}
  if(!force&&T-MAP_NAV.lastT<.3)return;MAP_NAV.lastT=T;
  const p=mapPlayerLocation(),path=MAP_NAV.path;
  let nearest=Infinity,index=MAP_NAV.next;
  if(path)for(let n=MAP_NAV.next;n<path.length;n++){const d=mapDistance(p,path[n]);if(d<nearest){nearest=d;index=n;}}
  MAP_NAV.next=index;
  if(force||!MAP_NAV.routeFrom||nearest>1.6&&mapDistance(p,MAP_NAV.routeFrom)>1) {
    const destination=wildIslandAt(mapWaypoint.x,mapWaypoint.y,12),origin=wildIslandAt(p.x,p.y,12);
    MAP_NAV.path=destination!==origin&&(destination||origin)?null:findMapRoute(p,mapWaypoint);MAP_NAV.next=0;MAP_NAV.routeFrom={...p};
  }
  const end=MAP_NAV.path?.at(-1);MAP_NAV.nearby=!!end&&mapDistance(p,end)<.65;
}
function mapRouteDistance() {
  const path=MAP_NAV.path,p=mapPlayerLocation();
  return path?Math.max(0,path.length-1-MAP_NAV.next)*10+mapDistance(p,path[MAP_NAV.next])*10:mapDistance(p,mapWaypoint)*10;
}
// Bearings use world space even on a boat or in a moving train. Interior positions
// are local, so an indoor destination is labelled outside rather than given a false bearing.
function navigationTargets() {
  const targets=[],p=mapPlayerLocation();
  const add=(t,name,color,radius=0,stop='',routed=false)=>{
    if(!t||!Number.isFinite(t.x)||!Number.isFinite(t.y))return;
    targets.push({...t,name,color,radius,stop,routed,distance:mapDistance(p,t)*10});
  };
  const emergency=emergencyTarget();if(emergency)add(emergency,emergency.what,'#ff9977',emergency.radius,emergency.stop);
  if(mapWaypoint)add(mapWaypoint,mapWaypoint.name,'#8de5df',0,'',true);
  if(job&&mode==='drive') {const t=jobTarget();add(t,job.ride?'DROP OFF':'PICK UP','#ffd575',DROP_R,'STOP');}
  if(courierRoute()) {const [t,guide]=courierGuide();add(t,guide.label,'#ffd575',guide.radius,guide.stop);}
  {const t=towTarget();if(t)add(t,t.what,'#ffb347',t.radius,t.stop);} // (a tow call, or the yard: tow-job.js)
  add(taskTarget(),'CURRENT FAVOR','#4ff');
  if(mode==='taxi'&&me?.dest)add({x:me.dest[0],y:me.dest[1]},me.destName||'TAXI DESTINATION','#ffd575');
  return targets;
}
function navigationBearing(t) {
  const p=mapPlayerLocation(),yaw=Math.atan2(mapDifference(t.y-p.y,MAP_WORLD.height),mapDifference(t.x-p.x,MAP_WORLD.width));
  return mod(yaw-(chaseOn?camYaw:a)+Math.PI,Math.PI*2)-Math.PI;
}
// the tracker along the top: at `high` (the top of the screen) if the HUD's text block, which ends at clearOf px from
// the left, doesn't reach it; else under the text, at `top`. Returns the height it takes there (0 up top: the text
// block's height is unchanged); navCompassBottom is where it ends either way, for the wanted stars to go under it
let navCompassBottom=0;
function drawNavigationCompass(top,high=top,clearOf=Infinity) {
  navCompassBottom=0;
  const targets=navigationTargets(),pips=netPipTargets();if(!targets.length&&!pips.length)return 0; // (pips: the other players, net-pips.js)
  const indoor=mode==='room',row=pips.length?readFS()+6:0,lines=indoor?targets.length?FS+12:6:FS*(targets.length?3:2)+(targets.length?20:14),height=lines+row;
  const barAt=t=>{const bar=TOUCH?touchBarBox():null;return bar&&t<bar.bottom&&bar.left>cv.width*.55?bar.left-12:cv.width;};
  const width_=r=>Math.min(420*uiScale(),r-16);
  // up top: centred, or nudged right of centre to clear the text, as long as it stays left of the minimap
  const map=typeof minimapCorner==='function'?minimapCorner():null,wide=barAt(high),w=width_(wide);
  const limit=Math.min(wide-8,map&&map[1]<high+height+8?map[0]-8:Infinity),upLeft=Math.max((wide-w)/2,clearOf+8),up=upLeft+w<=limit;
  if(up)top=high;
  const right=barAt(top),width=up?w:width_(right),left=up?upLeft:(right-width)/2,cx=left+width/2,y=top+4;
  const range=Math.PI/2,scale=(width/2-14)/range;
  const first=targets.find(t=>t.radius&&t.distance<t.radius*10)||targets[0];
  g.save();g.font=FS+'px monospace';g.textBaseline='top';
  g.fillStyle='rgba(0,0,0,.72)';g.fillRect(left,y,width,height);
  g.beginPath();g.rect(left+4,y,width-8,height);g.clip();
  if(!indoor) {
    const heading=chaseOn?camYaw:a,step=Math.PI/12;
    for(let n=Math.floor((heading-range)/step);n<=Math.ceil((heading+range)/step);n++) {
      const angle=n*step,delta=angle-heading,x=cx+delta*scale,cardinal=mod(n,6)===0;
      g.fillStyle=cardinal?'#d2d6df':'#68717f';g.fillRect(x,y+FS+4,1,cardinal?6:3);
      if(cardinal) {const text=['E','S','W','N'][mod(n/6,4)];g.fillText(text,x-g.measureText(text).width/2,y+2);}
    }
    // Side chevrons keep destinations behind you visible without wrapping them onto the forward tape.
    for(const target of [...targets].reverse()) {
      const turn=navigationBearing(target),edge=Math.abs(turn)>range,x=cx+clamp(turn,-range,range)*scale;
      g.fillStyle=target.color;g.beginPath();
      if(edge) {const sign=Math.sign(turn);g.moveTo(x+sign*4,y+FS+12);g.lineTo(x-sign*3,y+FS+8);g.lineTo(x-sign*3,y+FS+16);}
      else {g.moveTo(x,y+FS+7);g.lineTo(x-4,y+FS+12);g.lineTo(x,y+FS+17);g.lineTo(x+4,y+FS+12);}
      g.closePath();g.fill();
    }
    for(const pip of [...pips].reverse()) { // round, so they don't read as somewhere you've been told to go
      const turn=navigationBearing(pip),x=cx+clamp(turn,-range,range)*scale,r=Math.max(3,FS*.24);
      g.globalAlpha=pip.gone?.45:Math.abs(turn)>range?.7:1;
      g.fillStyle='#000';g.beginPath();g.arc(x,y+FS+12,r+1.5,0,Math.PI*2);g.fill();
      g.fillStyle=pip.color;g.beginPath();g.arc(x,y+FS+12,r,0,Math.PI*2);g.fill();
    }
    g.globalAlpha=1;
    g.fillStyle='#fff';g.fillRect(cx-1,y+FS+1,2,5);
  }
  if(row)drawNetPipRow(pips,cx,y+lines,width-16);
  if(!first){g.restore();navCompassBottom=y+height;return up?0:height+8;}
  g.font=FS+'px monospace';
  const distance=first.routed?mapRouteDistance():first.distance;
  const prefix=indoor?'OUTSIDE · ':first.radius&&first.distance<first.radius*10?first.stop+' · ':'';
  const suffix=` · ${mapMetres(distance)}`;let name=first.name;
  while(name.length>1&&g.measureText(prefix+name+suffix).width>width-20)name=name.slice(0,-2).trimEnd()+'…';
  const label=prefix+name+suffix;
  g.fillStyle=first.color;g.fillText(label,cx-g.measureText(label).width/2,y+(indoor?6:FS*2+14));g.restore();
  navCompassBottom=y+height;
  return up?0:height+8;
}
