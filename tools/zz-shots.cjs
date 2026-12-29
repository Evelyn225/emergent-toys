const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const book={v:1,xp:6000,runs:30,wins:1,got:Array(160).fill(1),tickets:40,shown:true,seen:99,late:99,table:2,perks:[]};
const http=require('http'),MIME={html:'text/html',js:'text/javascript',webp:'image/webp',woff2:'font/woff2',mp3:'audio/mpeg',png:'image/png'};http.createServer((q,r)=>{const f=path.resolve('.'+decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':MIME[f.split('.').pop()]||'application/octet-stream'});r.end(d);});}).listen(8099);
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});fs.mkdirSync('out',{recursive:true});
for(const [tag,root] of [['before','base'],['after','.']]) for(const [n,viewport] of [['wide',{width:1280,height:720}],['phone',{width:390,height:844}],['ultra',{width:1920,height:800}]]){
 const c=await b.newContext({viewport}),p=await c.newPage();p.on('pageerror',e=>console.log(tag,n,'ERR',String(e)));p.setDefaultTimeout(20000);
 try{
 await p.addInitScript(b=>{if(!localStorage.getItem('house-edge-v1')){localStorage.setItem('house-edge-v1',JSON.stringify(b));localStorage.setItem('house-edge-music','0');}},book);
 await p.goto('http://localhost:8099/'+(root==='.'?'':root+'/')+'house-edge.html');await p.waitForFunction(()=>mode==='lobby'&&last>0&&live9&&denPic);await p.waitForTimeout(1500);
 const s=k=>p.screenshot({path:`out/${tag}-${n}-${k}.png`});await s('rest');
 for(const id of ['corn','stack','juke','tree','radio','dares','room','binder']){const l=p.locator(`[data-prop=${id}],[data-spot=${id}]`).first();if(!await l.count())continue;const r=await l.boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.waitForTimeout(500);await s('hover-'+id);if(['corn','stack','juke'].includes(id)){await p.evaluate(id=>{window.__f=frame;toy9.wob[id]=1;toy9.bits=[];},id);await p.evaluate(id=>{const den=placeTex('den');now+=0.05;toy9.at=now;toy9.wob[id]=1;toy9.lit={};toy9.bits=[];drawProps(den);},id);const d=await p.evaluate(()=>live9.toDataURL());fs.writeFileSync(`out/${tag}-${n}-tap-${id}.png`,Buffer.from(d.split(',')[1],'base64'));await p.waitForTimeout(900);}}
 if(n!=='ultra'){ // the other menus, with the pointer on the first thing in each
  for(const [k,go] of [['tree',()=>openTree(basement)],['dares',()=>openDares(basement)],['binder',()=>openBinder(basement)],['decks',()=>openDecks(basement)],['shop',()=>{begin();g.wave=3;g.chips=300;g.stock();shop();}],['deck',()=>openDeck()]]){try{await p.evaluate(go);await p.mouse.move(5,300);await p.waitForTimeout(900);await s('menu-'+k);const l=p.locator('#pockets button:enabled').nth(1),r=await l.boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.waitForTimeout(500);await s('menu-'+k+'-hover');}catch(e){console.log(tag,n,k,String(e).slice(0,200));}}
  try{await p.evaluate(()=>{g.wave=2;breather();});await p.click('#do .stakes');await p.waitForTimeout(500);const r=await p.locator('#pockets button').nth(1).boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.waitForTimeout(500);await s('menu-bet-hover');}catch(e){console.log(tag,n,'bet',String(e).slice(0,200));}
 }}catch(e){console.log(tag,n,String(e).slice(0,300));}
 await c.close();}
await b.close();process.exit(0);})();
