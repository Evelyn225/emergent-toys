// A readable interface around the original character-grid games. The playfield
// remains pixel/ASCII art; interface type no longer shrinks with its cells.
let MINIGAME_UI=null;
function hideMinigamePresentation(){if(MINIGAME_UI&&!MINIGAME_UI.el.hidden){MINIGAME_UI.el.hidden=true;MINIGAME_UI.key=null;if(TOUCH&&touchEl)showTouch();}}
function minigameInterfaceText(text,g){
 if(CONTROLLER.active)return text.replace(/HOLD SPACE/g,'HOLD A').replace(/SPACE/g,'A').replace(/UP\/DOWN|LEFT\/RIGHT|ARROWS/g,'D-PAD').replace(/\bUP\b/g,'D-PAD UP / X').replace(/\bDOWN\b/g,'D-PAD DOWN').replace(/E leave/g,'B leave');
 const translated=gameText(text,g);return TOUCH?translated.replace(/\s+E leave\b/g,''):translated;
}
// A status line is facts and controls run together, three spaces apart: "SERVED 4   12s   SPACE slide a plate". On
// screen they're two rows: what's happening, and what to press, each control as a key.
const GAME_CONTROL=/^(?:HOLD |MASH )?(?:SPACE|ARROWS|LEFT\/RIGHT|UP\/DOWN|LEFT|RIGHT|UP|DOWN|E)\b/;
const GAME_CAP=/^((?:HOLD |MASH )?(?:D-PAD(?: UP \/ X| DOWN)?|SPACE|ARROWS|LEFT\/RIGHT|UP\/DOWN|LEFT|RIGHT|UP|DOWN|[ABE])\b)\s*(.*)$/;
const GAME_CAP_NAMES={ARROWS:'← ↑ ↓ →','LEFT/RIGHT':'← →','UP/DOWN':'↑ ↓',LEFT:'←',RIGHT:'→',UP:'↑',DOWN:'↓'};
const gameKeyHtml=cap=>`<kbd>${mapEscape(cap.replace(/ARROWS|LEFT\/RIGHT|UP\/DOWN|LEFT|RIGHT|\bUP\b(?! \/)|(?<!-PAD )\bDOWN\b/g,m=>CONTROLLER.active&&/D-PAD/.test(cap)?m:GAME_CAP_NAMES[m]))}</kbd>`;
function gameControlHtml(seg,g){const s=minigameInterfaceText(seg,g),m=GAME_CAP.exec(s);return `<span>${m?gameKeyHtml(m[1])+mapEscape(m[2]):mapEscape(s)}</span>`;}
function gameStatusHtml(g){
 const segs=g.status().split(/ {3,}/).filter(s=>s&&!/^E (leave|cash out)/.test(s)),facts=[],keys=[];
 for(const s of segs)(GAME_CONTROL.test(s)?keys:facts).push(s);
 if(TOUCH&&!facts.length)facts.push(...keys);
 return [facts.map(s=>{const time=/^(\d+)s$/.exec(s);return `<span${time?` class="game-clock${+time[1]<=10?' low':''}"`:''}>${mapEscape(minigameInterfaceText(s,g))}</span>`;}).join(''),
  TOUCH?'':keys.map(s=>gameControlHtml(s,g)).join('')]; // (a phone's buttons say what they do themselves)
}
// The controls on a card, one to a line. On a phone each is named after the button that does it.
function gameGuideKeys(g){
 const guide=GAME_GUIDE[g.id];if(!guide)return '';
 return `<dl class="game-keys-list">${guide.keys.map(([key,what])=>{
  const touch=TOUCH&&/^(HOLD )?SPACE$/.test(key)&&guide.act?guide.act:TOUCH&&key==='E'?'Leave':TOUCH&&key==='ARROWS'?'arrows':null;
  return `<div><dt>${touch?`<kbd>${mapEscape(touch)}</kbd>`:gameKeyHtml(minigameInterfaceText(key,g))}</dt><dd>${mapEscape(what)}</dd></div>`;}).join('')}</dl>`;
}
function gameBoardHtml(id){
 const rows=scoreBoard(id);if(!rows.length)return '';
 return `<ol class="game-board" aria-label="High scores">${rows.map(([n,v,you])=>`<li${you?' class="you"':''}><b>${n}</b><span>${gameMarkText(id,'arcade',v)}</span></li>`).join('')}</ol>`;
}
// Everything a card says: before a game, paused, or at the end of one.
function gameCardModel(g){
 const guide=GAME_GUIDE[g.id]||{},go=CONTROLLER.active?'A':'Space',line=(k,s)=>s?`<p class="game-note"><b>${k}</b> ${mapEscape(s)}</p>`:'';
 if(game.card==='pause')return{title:'PAUSED',text:gameLeaveCost(g),reward:'',extra:gameGuideKeys(g),start:`Keep playing · ${go}`,leave:game.kind==='shift'?'Clock off':'Leave',menu:true};
 if(game.card){
  const best=gameRecords.best[g.id],shift=game.kind==='shift';
  if(game.card==='ready')return{title:'READY?',text:guide.goal||'',reward:shift&&best?`Best shift: ${fmt$(best)}`:'',extra:gameGuideKeys(g)+(shift?'':gameBoardHtml(g.id)),start:`Start · ${go}`,leave:shift?'Not now':'Leave'};
  return{title:'HOW TO PLAY',text:guide.goal||'',reward:'',extra:gameGuideKeys(g)+line('Pays',guide.pays)+line('Tip',guide.tip)+(shift?'':gameBoardHtml(g.id)),start:`Start · ${go}`,leave:shift?'Not now':'Leave'};
 }
 const r=gameResult(g),fee=gameFee(game.kind,g.id);
 return{...r,again:fee?`${game.kind==='table'?'Another hand':'Play again'} · ${fmt$(fee)}`:'',leave:fee?'Leave':'Finish'};
}
// How a go went: { title, text, reward, extra, win }
function gameResult(g){
 const r=g.reward(),res=g.result,out=g.outcome?.()||{},rec=game.record;
 if(game.kind==='table')return{win:res?.winner===0,title:res?.winner===0?'MAHJONG!':'HAND OVER',text:!res?'You left the table.':res.winner===0?`You win ${res.how}.`:res.winner<0?'The wall ran out.':`${MJ_NAMES[res.winner]} wins ${res.how}.`,reward:r>MJ_BUYIN?`+${fmt$(r)}`:r?'Stakes returned':`-${fmt$(MJ_BUYIN)}`,extra:''};
 if(game.kind==='bout')return{win:res.win,title:res.win?'YOU WIN':'YOU LOSE',text:`${{KO:'Knockout',TKO:'Stoppage',decision:'On points',towel:'The towel'}[res.how]||''} vs ${g.name}`,reward:res.win?`Purse ${fmt$(g.purse)}`:'No purse',extra:res.win?'':'<p class="game-note"><b>Tip</b> Slip as the flashing glove comes, then throw three.</p>'};
 if(game.kind==='cook')return{win:res==='perfect',title:{perfect:'PERFECT',fine:'NOT BAD',burnt:'BURNT'}[res]||'DONE',text:g.title.toLowerCase(),reward:res==='perfect'?'Fills you right up. Well fed: hungry slower a while':res==='burnt'?'Less in it than there should be':'A decent meal',extra:''};
 if(game.kind==='workshop')return{win:true,title:'BATCH SEALED',text:`${DRUG_QUALITY[res]} Neon`,reward:'A buyer waits outside with cash',extra:''};
 const best=!rec||!rec.best?'':rec.isNew?`<p class="game-best new">NEW BEST${game.kind==='shift'?' SHIFT':''}!</p>`:`<p class="game-best">Best: ${gameMarkText(g.id,game.kind,rec.best)}</p>`;
 if(game.kind==='shift')return{win:!out.title,title:out.title||'SHIFT OVER',text:out.text||'',reward:`Paid ${fmt$(r)}${game.rank?.note||''}`,extra:best};
 if(g.prize&&g.id==='crane')return{win:true,title:'YOU WON ONE!',text:`${ITEMS[g.prize].name[0].toUpperCase()}${ITEMS[g.prize].name.slice(1)}.`,reward:game.bagFull?'Your bag is full, so it stays behind.':'It\'s in your bag.',extra:''};
 if(g.id==='crane')return{title:out.title,text:out.text,reward:'',extra:''};
 const next=nextPrize(),facts=g.status().split(/ {3,}/)[0];
 return{win:out.win||rec?.isNew,title:out.title||(rec?.isNew&&!rec.first?'NEW BEST!':'GAME OVER'),text:out.text||facts+(g.prize==='goldfish'?game.bagFull?'. No room in your bag for a fish.':'. You take one home in a bag.':''),reward:r?`+${r} TICKETS`:'No tickets this time',
  extra:(rec?.isNew&&!rec.first&&!out.title?'':best)+gameBoardHtml(g.id)+`<p class="game-note">You have ${tickets} tickets.${next?` ${next.need} more for: ${ITEMS[next.id].name}.`:''}</p>`};
}
function minigamePresentation(g){
 if(!MINIGAME_UI){
  menuStyle();const style=document.createElement('style');style.textContent=`
   #minigame-hud{position:fixed;inset:0;z-index:350;pointer-events:none;font:16px/1.4 W95,monospace;color:#e6eae0;--game-accent:#a9d9ca;}
   #minigame-hud[hidden],#minigame-hud [hidden]{display:none!important;}
   #minigame-hud header,#minigame-hud footer,#minigame-hud .game-result{position:absolute;box-sizing:border-box;background:#13191b;border:1px solid #465452;padding:12px 16px;}
   #minigame-hud header{border-top:3px solid var(--game-accent);}
   #minigame-hud .game-kind{margin:0 0 3px;font-size:12px;letter-spacing:1px;color:#b9c9c0;}
   #minigame-hud h1{margin:0;font:24px/1.15 W95,monospace;color:#f2f2e7;overflow-wrap:anywhere;}
   #minigame-hud footer{display:flex;gap:16px;align-items:center;}
   #minigame-hud .game-readout{flex:1;min-width:0;}
   #minigame-hud .game-status{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:16px;}
   #minigame-hud .game-summary{margin:0 0 6px;color:#edda94;overflow-wrap:anywhere;}
   #minigame-hud .game-earned{margin:6px 0 0;color:#a6b5ad;font-size:14px;}
   #minigame-hud button{pointer-events:auto;cursor:pointer;font:16px/1.3 W95,monospace;color:#e6eae0;border:1px solid #64756e;background:#1d2925;padding:9px 14px;min-height:44px;min-width:44px;}
   #minigame-hud button:hover,#minigame-hud button:focus-visible{background:#30483e;outline:2px solid #b9e7d5;outline-offset:2px;}
   #minigame-hud .game-result-space{position:absolute;display:flex;align-items:center;justify-content:center;background:#090d10cc;padding:12px;box-sizing:border-box;}
   #minigame-hud .game-result{position:relative;width:min(460px,100%);max-height:100%;overflow:auto;pointer-events:auto;border-top:3px solid var(--game-accent);padding:24px;}
   #minigame-hud .game-result h2{font:28px/1.1 W95,monospace;margin:0 0 12px;color:#f2f2e7;overflow-wrap:anywhere;}
   #minigame-hud .game-result p{margin:8px 0;overflow-wrap:anywhere;}
   #minigame-hud .game-reward{color:#edda94;font-size:20px;}
   #minigame-hud .game-result-space[data-kind=cook] .game-reward,#minigame-hud .game-result-space[data-kind=workshop] .game-reward{font-size:16px;color:#b3c0b7;}
   #minigame-hud .game-status{display:flex;flex-wrap:wrap;gap:2px 20px;}
   #minigame-hud .game-controls{margin:6px 0 0;display:flex;flex-wrap:wrap;gap:6px 18px;color:#b9c9c0;font-size:15px;align-items:center;}
   #minigame-hud kbd{display:inline-block;font:inherit;font-size:14px;line-height:1.3;color:#f2f2e7;background:#24322e;border:1px solid #64756e;border-bottom-width:3px;padding:1px 8px;margin-right:8px;white-space:nowrap;text-transform:capitalize;}
   #minigame-hud .game-clock.low{color:#ffb35c;}
   #minigame-hud .game-message{position:absolute;margin:0;left:50%;transform:translateX(-50%);max-width:min(720px,calc(100vw - 32px));width:max-content;box-sizing:border-box;padding:6px 14px;background:#0b1012f2;border:1px solid #64756e;color:#f2f2e7;text-align:center;overflow-wrap:anywhere;z-index:1;}
   #minigame-hud .game-keys-list{margin:14px 0;display:grid;gap:8px;}#minigame-hud .game-keys-list div{display:grid;grid-template-columns:minmax(92px,max-content) 1fr;gap:12px;align-items:center;}#minigame-hud .game-keys-list dt,#minigame-hud .game-keys-list dd{margin:0;}#minigame-hud .game-keys-list kbd{margin:0;}
   #minigame-hud .game-note{color:#b3c0b7;font-size:15px;}#minigame-hud .game-note b{font-weight:normal;color:#edda94;margin-right:4px;}
   #minigame-hud .game-best{color:#b3c0b7;}#minigame-hud .game-best.new{color:#a7f0c4;font-size:20px;}
   #minigame-hud .game-board{list-style:none;margin:14px 0 0;padding:8px 0 0;border-top:1px solid #35423f;counter-reset:n;}#minigame-hud .game-board li{display:flex;justify-content:space-between;padding:2px 0;color:#a6b5ad;counter-increment:n;}#minigame-hud .game-board b{font-weight:normal;}#minigame-hud .game-board b::before{content:counter(n) '. ';}#minigame-hud .game-board .you{color:#a7f0c4;}
   #minigame-hud .game-result.win h2{color:#ffe27a;}
   #minigame-hud .game-actions button.primary{background:#b8d9ca;color:#14231c;border-color:#b8d9ca;}#minigame-hud .game-actions button.primary:hover,#minigame-hud .game-actions button.primary:focus-visible{background:#d6efe3;}
   #minigame-hud .game-result-space.over .game-result{animation:game-card-in .22s .28s backwards;}#minigame-hud .game-result-space.over{animation:game-scrim-in .2s .28s backwards;}
   @keyframes game-card-in{from{opacity:0;transform:translateY(10px);}}@keyframes game-scrim-in{from{background:#090d1000;}}
   @media(prefers-reduced-motion:reduce){#minigame-hud .game-result-space.over,#minigame-hud .game-result-space.over .game-result{animation:none;}}
   #minigame-hud .game-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px;}
   #minigame-hud .game-actions button{flex:1;white-space:normal;}
   #touch.minigame .pad button{border-radius:0;}
   @media(orientation:portrait){#touch.minigame .pad{left:12px;right:12px;align-items:stretch;}#touch.minigame .pops{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;}#touch.minigame .pops button{width:100%;min-width:0;white-space:normal;padding:0 6px;}#touch.minigame .row{justify-content:flex-end;}#touch.minigame .main{height:60px;}#touch.minigame.has-dpad .pad{left:184px;}#touch.minigame.has-dpad .pops{grid-template-columns:minmax(0,1fr);}#touch.minigame.has-dpad .main{width:100%;padding:0 6px;}}
   @media(max-height:500px){#minigame-hud header{padding:8px 12px;}#minigame-hud .game-kind{display:none;}#minigame-hud h1{font-size:20px;}}
   @media(max-width:520px){#minigame-hud header,#minigame-hud footer{padding:10px 12px;}#minigame-hud .game-result{padding:18px;}#minigame-hud h1{font-size:22px;}}
  `;document.head.appendChild(style);
  const el=document.createElement('div');el.id='minigame-hud';el.hidden=true;
  el.innerHTML='<header><p class="game-kind"></p><h1></h1></header><footer><div class="game-readout"><p class="game-summary" hidden></p><p class="game-status"></p><p class="game-controls"></p><p class="game-earned"></p></div><button data-game-action="leave">Leave</button></footer><p class="game-message" role="status" hidden></p><div class="game-result-space" hidden><section class="game-result" role="status"><h2></h2><p class="game-outcome"></p><p class="game-reward"></p><div class="game-extra"></div><div class="game-actions"><button class="primary" data-game-action="start"></button><button class="primary" data-game-action="again"></button><button data-game-action="finish">Finish</button><button data-game-action="menu">Settings</button></div></section></div>';
  document.body.appendChild(el);
  el.addEventListener('click',e=>{const b=e.target.closest('[data-game-action]');if(!b||!game)return;const what=b.dataset.gameAction;if(what==='menu')return openPause();gameKey({code:what==='again'||what==='start'?'Space':'KeyE',preventDefault(){}},true);if(game)game.mute.clear();if(game)minigamePresentation(game.g);else hideMinigamePresentation();});
  el.addEventListener('keydown',e=>{if(e.target.closest('button')&&(e.code==='Enter'||e.code==='Space')){e.preventDefault();e.stopPropagation();e.target.click();}});
  MINIGAME_UI={el,header:el.querySelector('header'),footer:el.querySelector('footer'),result:el.querySelector('.game-result-space'),key:null,layout:null};
  document.fonts.ready.then(()=>{if(MINIGAME_UI)MINIGAME_UI.key=null;});
 }
 const ui=MINIGAME_UI;if(TOUCH){const touchState=[g.over,game.card,['casino','table'].includes(game.kind)?g.state?.():'',game.kind==='market'?g.lot():''].join('/');if(ui.touchGame!==game||ui.touchState!==touchState){showTouch();ui.touchGame=game;ui.touchState=touchState;}}
 const [right,touchBottom,clearLeft]=gameClear(),controllerHintEl=document.getElementById('controller-hint'),bottom=Math.max(touchBottom,CONTROLLER.active?(controllerHintEl?.offsetHeight||32)+16:0),available=innerWidth-right-clearLeft,width=Math.min(1120,available-24),left=clearLeft+(available-width)/2;
 const over=g.over&&!['crime','show'].includes(game.kind),result=over||!!game.card,[status,controls]=gameStatusHtml(g),summary=g.readout?.()||'';
 const message=msgT>0&&msgText&&msgText!==game.startedAt&&!(over&&msgText===game.lastWord)&&!game.card?msgText:'';
 const pending=game.kind==='arcade'&&!game.paid&&!g.prize?g.reward():0,earning=game.kind==='shift'&&!game.paid?g.reward():0;
 const earned=game.kind==='arcade'?`TICKETS ${tickets+pending}${pending?` (+${pending} this game)`:''}  ·  ${fmt$(money)}`:game.kind==='shift'?`${fmt$(money+earning)}  ·  ${fmt$(earning)} earned this shift`:game.kind==='crime'?'':game.kind==='casino'?`BALANCE ${fmt$(money)} · BET ${fmt$(g.bet)}`:fmt$(money);
 const card=result?gameCardModel(g):null,key=JSON.stringify([innerWidth,innerHeight,right,bottom,width,g.title,game.kind,status,controls,message,summary,earned,over,card,TOUCH,CONTROLLER.active]);
 if(ui.key!==key||ui.game!==game){
  ui.el.hidden=false;ui.key=key;ui.game=game;ui.el.style.setProperty('--game-accent',PAL[C(gameFrameColor(g),12)]);
  const setText=(sel,text)=>{const el=ui.el.querySelector(sel);if(el.textContent!==text)el.textContent=text;};
  setText('.game-kind',({arcade:'ARCADE',shift:'WORK SHIFT',table:'MAHJONG',casino:'CASINO',crime:'CRIME',cook:'COOKING',workshop:'WORKSHOP',bout:'BOXING',market:'MARKET',show:'SHOW'}[game.kind]||'ASCII CITY'));
  setText('h1',g.title);setText('.game-summary',summary);ui.el.querySelector('.game-summary').hidden=!summary;{const set=(sel,html)=>{const el=ui.el.querySelector(sel);if(el.dataset.html!==html){el.dataset.html=html;el.innerHTML=html;}};set('.game-status',status);set('.game-controls',controls);set('.game-extra',card?.extra||'');}
  ui.el.querySelector('.game-controls').hidden=!controls;setText('.game-message',message);ui.el.querySelector('.game-message').hidden=!message;setText('.game-earned',earned);
  ui.footer.hidden=over;ui.footer.style.visibility=result?'hidden':'';ui.result.hidden=!result;ui.result.dataset.kind=game.kind;ui.el.querySelector('footer button').hidden=TOUCH;setText('footer button',({cook:'Stop cooking',workshop:'Stop machine',shift:'Clock off',crime:'Back off',bout:'Towel'}[game.kind]||'Leave')+(CONTROLLER.active?' · B':' · E'));ui.el.querySelector('.game-actions').hidden=TOUCH;
  for(const el of [ui.header,ui.footer,ui.result]){el.style.left=left+'px';el.style.width=width+'px';}
  ui.footer.style.top='';ui.header.style.top='calc(12px + env(safe-area-inset-top))';ui.footer.style.bottom=(bottom+12)+'px';
  ui.result.classList.toggle('over',over);
  if(result){
   setText('.game-result h2',card.title);setText('.game-outcome',card.text||'');setText('.game-reward',card.reward||'');ui.el.querySelector('.game-result').classList.toggle('win',!!card.win);
   for(const [action,text] of [['start',card.start],['again',card.again],['finish',card.leave+(CONTROLLER.active?' · B':' · E')],['menu',card.menu?'Settings':'']]){const b=ui.el.querySelector(`[data-game-action=${action}]`);b.hidden=!text;if(b.textContent!==(text||''))b.textContent=text||'';}
   for(const sel of ['.game-outcome','.game-reward'])ui.el.querySelector(sel).hidden=!ui.el.querySelector(sel).textContent;
  }
  ui.el.querySelector('.game-message').style.top=(ui.header.getBoundingClientRect().bottom+4)+'px';
  const top=ui.header.getBoundingClientRect().bottom+10,foot=over?0:ui.footer.getBoundingClientRect().height+20;
  ui.result.style.top=top+'px';ui.result.style.bottom=(bottom+12)+'px';
  ui.layout={top,foot,bottom,right,width,left};
 }
 return ui.layout;
}

// In portrait the status belongs beside the playfield, leaving the lower gap for thumbs.
function placeMinigameFooter(top){if(!TOUCH||innerWidth>innerHeight||game.g.over)return;const footer=MINIGAME_UI.footer,value=top+'px';if(footer.style.top!==value){footer.style.top=value;footer.style.bottom='auto';}}
