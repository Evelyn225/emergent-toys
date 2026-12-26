// name, stars, lure, moon, flame 1-9, stay seconds
const S=[['ACTIAS',2,'UV','FULL',7,16],['EMBER',1,'WARM','ANY',6,20],['DUSK',1,'SUGAR','ANY',2,30],['ASH',1,'UV','ANY',4,24],
['HONEY',2,'SUGAR','HALF',3,24],['LANTERN',2,'WARM','HALF',8,14],['PINE',1,'WARM','NEW',4,26],['FROST',2,'UV','NEW',5,18],
['SILK',3,'SUGAR','FULL',2,18],['COMET',3,'UV','HALF',9,8],['VEIL',3,'WARM','NEW',6,10],['ECLIPSE',4,'SUGAR','NEW',9,6]];
const W=[0,10,5,2.2,.9],R=(()=>{let s=7;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/2**32}})();
const phase=d=>{const p=d%29.53/29.53;return p<.125||p>=.875?'NEW':p>=.375&&p<.625?'FULL':'HALF'};
const lures=['WARM','UV','SUGAR'];
const w=(s,l,m)=>W[s[1]]*(s[2]===l?3:1)*(s[3]==='ANY'?1:s[3]===m?3:.15);
function night(l,m,load){let f=0,st=0;for(const s of load){const k=s[3]===m?2:1;f+=s[4]*k;st+=s[5]*k}
 const n=Math.min(10,5+Math.floor(f/7)),stay=1+Math.min(1,st/150);const ws=S.map(s=>w(s,l,m)),T=ws.reduce((a,b)=>a+b);
 return Array.from({length:n},(_,i)=>{let r=R()*T,k=0;while((r-=ws[k])>0)k++;const t=i*50/(n-1)+2;return{s:S[k],t,end:i===n-1?60:Math.min(60,t+S[k][5]*stay)}})}
function run(policy,gear,days=400){const own=new Map(),at={};const start=R()*29.53;
 for(let d=1;d<=days;d++){const m=phase(start+d),miss=S.filter(s=>!own.has(s));
  const l=policy==='random'?lures[R()*3|0]:lures.map(l=>[miss.reduce((a,s)=>a+w(s,l,m)/s[1],0),l]).sort((a,b)=>b[0]-a[0])[0][1];
  const load=gear?[...own.keys()].sort((a,b)=>(gear==='flame'?b[4]*(b[3]===m?2:1)-a[4]*(a[3]===m?2:1):b[5]*(b[3]===m?2:1)-a[5]*(a[3]===m?2:1))).slice(0,3):[];
  const v=night(l,m,load);let got;const val=x=>(own.has(x.s)?0:10)+x.s[1];
  if(policy==='random')got=v[R()*v.length|0];
  else{ // waits: at each departure of the best present moth, keep it if new; otherwise go on
   got=v[v.length-1];const ev=v.map(x=>x.end-.1).sort((a,b)=>a-b);
   for(const t of ev){const here=v.filter(x=>x.t<=t&&x.end>=t).sort((a,b)=>val(b)-val(a));const b=here[0];if(b&&b.end-.2<=t&&!own.has(b.s)){got=b;break}
    if(t>=59){got=b||got;break}}}
  own.set(got.s,(own.get(got.s)||0)+1);if(!at[own.size])at[own.size]=d;if(own.size===12)break}
 return at}
const med=(a,p=.5)=>a.sort((x,y)=>x-y)[a.length*p|0];
for(const [p,g] of [['random',null],['wait',null],['wait','flame'],['wait','stay']]){const rs=Array.from({length:1500},()=>run(p,g));
 console.log(p,g||'no gear',[4,6,8,10,12].map(k=>k+' species: day '+med(rs.map(r=>r[k]||999))).join(' | '),'| slowest 10%: day',med(rs.map(r=>r[12]||999),.9))}
