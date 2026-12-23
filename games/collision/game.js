/* Collision — match controller, renderer, accessible controls, audio and persistence. */
(() => {
  'use strict';
  const E = window.CollisionEngine;
  if (!E) throw new Error('Physics engine could not load.');
  const $ = id => document.getElementById(id);
  const canvas = $('board'), ctx = canvas.getContext('2d');
  const MINT = '#6de0ac', AMBER = '#f7ba70', WHITE = '#e0eae4';
  const COLORS = {mint:MINT,amber:AMBER};
  const STORAGE='lowkey.collision.v1', SAVE=STORAGE+'.match', PREF=STORAGE+'.prefs';
  const defaults={mode:'ai',difficulty:'normal',arena:'baseline',target:5,sound:true,guides:true};
  const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
  const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}};
  let settings={...defaults,...read(PREF,{})};
  if(!['ai','local','practice'].includes(settings.mode))settings.mode='ai';
  if(!['easy','normal','hard'].includes(settings.difficulty))settings.difficulty='normal';
  if(!E.ARENAS[settings.arena])settings.arena='baseline';
  if(![3,5,7].includes(settings.target))settings.target=5;
  let career={wins:0,losses:0,...read(STORAGE,{})};
  let state,team='mint',shotNumber=0,phase='aim',selected=1,angle=0,power=.72,history=[],shots={mint:0,amber:0},topSpeed=0;
  let winner=null,shotBefore=null,shotTimestamp=0,goalThisShot={mint:0,amber:0},currentShot={},drag=null,paused=false,aiToken=0,aiShot=null,aiAt=0,aiWorker=null,aiFallback=false;
  let toastEnd=0,trails=new Map(),particles=[],goalGlow={mint:0,amber:0},accumulator=0,lastFrame=performance.now(),previewCache=null,previewKey='',audioCtx=null,lastImpactSound=0;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const arenaKeys=Object.keys(E.ARENAS);
  const cap=s=>s[0].toUpperCase()+s.slice(1);
  const isAI=()=>settings.mode==='ai'&&team==='amber';
  const canAim=()=>phase==='aim'&&!paused&&!winner;
  const ally=()=>state.bodies.filter(b=>b.active&&b.team===team&&b.type==='striker');
  const playerName=t=>settings.mode==='local'?cap(t):t==='mint'?'You':settings.mode==='practice'?'Own goal':'Computer';
  const modeName=()=>settings.mode==='local'?'Local duel':settings.mode==='practice'?'Solo practice':'Solo vs computer';
  const formatName=()=>settings.mode==='ai'?cap(settings.difficulty)+' AI':settings.mode==='local'?'2 players':'Practice';
  function storePrefs(){write(PREF,settings);}
  function saveCheckpoint(){
    const ok=write(SAVE,{settings:{...settings},state:E.clone(state),team,shotNumber,shots,history,topSpeed,winner,selected,angle,power});
    $('saveStatus').textContent=ok?'Saved after each turn':'Local save unavailable';
  }
  function restore(){
    const s=read(SAVE,null);
    if(!s||!s.state||!E.ARENAS[s.state.arena]||!Array.isArray(s.state.bodies)||s.state.bodies.length!==9||!s.state.bodies.every(b=>Number.isFinite(b.x)&&Number.isFinite(b.y))||!E.TEAMS.includes(s.team)||!s.shots||!Array.isArray(s.history))return false;
    if(!s.settings||!['ai','local','practice'].includes(s.settings.mode)||!['easy','normal','hard'].includes(s.settings.difficulty)||![3,5,7].includes(s.settings.target))return false;
    const preferences={sound:settings.sound,guides:settings.guides};settings={...defaults,...s.settings,...preferences};state=s.state;state.events=[];E.stop(state);team=s.team;shotNumber=Math.max(0,Number(s.shotNumber)||0);shots=s.shots;history=s.history.slice(0,12);topSpeed=Number(s.topSpeed)||0;winner=E.TEAMS.includes(s.winner)?s.winner:null;selected=E.clamp(Number(s.selected)||0,0,2);angle=Number(s.angle)||0;power=E.clamp(Number(s.power)||.72,.05,1);phase=winner?'result':isAI()?'ai':'aim';return true;
  }
  function toast(text,style=''){const el=$('boardToast');el.textContent=text;el.className='board-toast'+(style?' '+style:'');el.hidden=false;toastEnd=performance.now()+2400;}
  function resetAim(){selected=1;angle=team==='mint'?0:Math.PI;power=.72;previewKey='';drag=null;}
  function startMatch(opts=settings){
    aiToken++;aiShot=null;paused=false;winner=null;drag=null;accumulator=0;settings={...settings,...opts};storePrefs();state=E.createState(settings.arena);team='mint';shotNumber=0;phase='aim';shots={mint:0,amber:0};history=[];topSpeed=0;goalThisShot={mint:0,amber:0};goalGlow={mint:0,amber:0};trails.clear();particles=[];resetAim();$('boardToast').hidden=true;$('boardState').hidden=true;saveCheckpoint();renderHUD();toast('OPENING SHOT · '+playerName(team).toUpperCase());
  }
  function turnMessage(){
    if(winner)return [playerName(winner).toUpperCase()+' WIN'+(winner==='mint'&&settings.mode==='ai'?'':'S'),'Match complete. Review or play again.'];
    if(phase==='rolling')return ['DISCS IN MOTION','Wait for the arena to settle.'];
    if(phase==='ai')return [aiShot?'COMPUTER AIMING':'COMPUTER THINKING',aiShot?'Preparing the selected shot.':'Evaluating possible collisions.'];
    if(settings.mode==='practice')return ['PRACTICE SHOT','Experiment with angles and power.'];
    return [settings.mode==='ai'?'YOUR TURN':cap(team).toUpperCase()+' TURN','Select a striker and aim.'];
  }
  function renderHUD(){
    $('mintScore').textContent=state.score.mint;$('amberScore').textContent=state.score.amber;
    $('mintName').textContent=playerName('mint').toUpperCase();$('amberName').textContent=playerName('amber').toUpperCase();
    $('mintScoreBox').classList.toggle('active',team==='mint'&&!winner);$('amberScoreBox').classList.toggle('active',team==='amber'&&!winner);
    $('targetLabel').textContent=settings.mode==='practice'?'FREE PLAY':'FIRST TO '+settings.target;
    const displayTurn=phase==='rolling'||phase==='ended'?Math.max(1,shotNumber):shotNumber+1;
    $('roundLabel').textContent=settings.mode==='practice'?'SHOT '+String(displayTurn).padStart(2,'0'):displayTurn>24?'SUDDEN DEATH':'TURN '+String(Math.min(displayTurn,24)).padStart(2,'0')+' / 24';
    $('matchFormat').textContent=modeName()+' · '+E.ARENAS[settings.arena].name;
    $('arenaName').textContent=E.ARENAS[settings.arena].name;$('arenaNumber').textContent=String(arenaKeys.indexOf(settings.arena)+1).padStart(2,'0');$('arenaDescription').textContent=({baseline:'Open lanes',relay:'Two reflectors',orbit:'Four reflectors'})[settings.arena];
    const [label,hint]=turnMessage();$('turnLabel').textContent=label;$('turnHint').textContent=hint;$('turnLabel').style.color=winner?COLORS[winner]:phase==='rolling'?'#dce7dc':COLORS[team];
    $('turnLamp').className='turn-lamp'+(phase==='rolling'?' neutral':team==='amber'?' amber':'');
    $('sideTurn').textContent=team.toUpperCase();$('sideTurn').className='team-tag '+(team==='mint'?'mint-tag':'amber-tag');
    $('strikerButtons').classList.toggle('amber-select',team==='amber');$('controlHint').textContent=canAim()?'Choose one of your three strikers.':winner?'Match complete.':phase==='ai'?'Computer is choosing a shot.':'The arena is settling.';
    $('shotStat').textContent=shots.mint+' / '+shots.amber;$('goalStat').textContent=shotNumber===0&&phase==='aim'?'—':goalThisShot.mint+' / '+goalThisShot.amber;$('speedStat').textContent=Math.round(topSpeed)+' px/s';$('formatStat').textContent=formatName();
    $('boardState').hidden=phase!=='ai';$('boardStateText').textContent=aiShot?'COMPUTER AIMING':'COMPUTER ANALYSING';$('pauseButton').disabled=!!winner;
    $('soundButton').setAttribute('aria-pressed',String(settings.sound));$('soundGlyph').textContent=settings.sound?'◖))':'◖×';$('guideToggle').checked=settings.guides;updateControls();renderHistory();
  }
  function updateControls(){
    const enabled=canAim();document.querySelectorAll('.striker-btn').forEach((b,i)=>{b.classList.toggle('active',i===selected);b.setAttribute('aria-pressed',String(i===selected));b.disabled=!enabled;});
    $('launchButton').disabled=!enabled;$('powerRange').disabled=!enabled;$('angleRange').disabled=!enabled;
    $('powerRange').value=Math.round(power*100);$('powerValue').textContent=Math.round(power*100)+'%';const degrees=(angle*180/Math.PI%360+360)%360;$('angleRange').value=Math.min(359,Math.round(degrees));$('angleValue').textContent=(Math.round(degrees)%360)+'°';
    document.querySelectorAll('.power-meter i').forEach((bar,i)=>bar.classList.toggle('on',(i+.5)/10<=power));
  }
  function renderHistory(){
    const list=$('historyList');list.replaceChildren();if(!history.length){const p=document.createElement('p');p.className='empty-log';p.textContent='The arena is ready. Make the opening shot.';list.append(p);return;}
    for(const entry of history.slice(0,8)){const article=document.createElement('article');article.className='history-item '+entry.team;const num=document.createElement('span');num.className='hist-turn';num.textContent=String(entry.turn).padStart(2,'0');const dot=document.createElement('i');dot.className='hist-icon';const box=document.createElement('div'), label=document.createElement('strong'),meta=document.createElement('small');label.textContent=playerName(entry.team).toUpperCase();meta.textContent=entry.mint||entry.amber?'Mint +'+entry.mint+' · Amber +'+entry.amber:'No goal';box.append(label,meta);article.append(num,dot,box);list.append(article);}
  }
  function select(index,announce=false){if(!canAim())return;selected=E.clamp(index,0,2);previewKey='';updateControls();if(announce)toast('STRIKER '+(selected+1));}
  function setAngle(value){angle=(value%(Math.PI*2)+Math.PI*2)%(Math.PI*2);previewKey='';updateControls();}
  function setPower(value){power=E.clamp(value,.05,1);previewKey='';updateControls();}
  function ensureAudio(){if(!settings.sound)return;try{audioCtx ??= new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});}catch{}}
  function sound(freq=400,length=.07,gain=.035,type='sine',offset=0){if(!settings.sound||!audioCtx||audioCtx.state!=='running')return;try{const t=audioCtx.currentTime+offset;const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(45,freq*.55),t+length);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+length);o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+length+.01);}catch{}}
  function goalSound(){sound(550,.14,.05,'triangle');sound(730,.14,.04,'triangle',.08);sound(970,.2,.04,'sine',.16);}
  function launch(id,shotAngle,shotPower){
    if(paused||winner||!['aim','ai'].includes(phase))return false;const before={...state.score};if(!E.shoot(state,id,shotAngle,shotPower,team))return false;
    ensureAudio();sound(180+shotPower*250,.12,.045,'triangle');phase='rolling';shotBefore=before;goalThisShot={mint:0,amber:0};shotTimestamp=performance.now();currentShot={team,power:shotPower};shotNumber++;shots[team]++;drag=null;previewKey='';aiShot=null;topSpeed=Math.max(topSpeed,shotPower*E.MAX_SPEED);accumulator=0;renderHUD();return true;
  }
  function launchSelected(){if(!canAim())return;const b=ally()[selected];if(b)launch(b.id,angle,power);}
  function matchWinner(){
    if(settings.mode==='practice')return null;const a=state.score.mint,b=state.score.amber;
    if((a>=settings.target||b>=settings.target)&&a!==b)return a>b?'mint':'amber';
    if(shotNumber>=24&&shotNumber%2===0&&a!==b)return a>b?'mint':'amber';return null;
  }
  function finishShot(){
    if(phase!=='rolling')return;E.stop(state);const entry={turn:shotNumber,team,mint:state.score.mint-(shotBefore?.mint??state.score.mint),amber:state.score.amber-(shotBefore?.amber??state.score.amber),power:currentShot.power};history.unshift(entry);history=history.slice(0,12);
    winner=matchWinner();E.respawn(state);trails.clear();previewKey='';
    if(winner){phase='result';if(settings.mode==='ai'){if(winner==='mint')career.wins++;else career.losses++;write(STORAGE,career);}saveCheckpoint();renderHUD();showResult();return;}
    if(settings.mode!=='practice')team=E.other(team);phase=isAI()?'ai':'aim';resetAim();saveCheckpoint();renderHUD();if(phase==='ai')requestAI();else toast(settings.mode==='ai'?'YOUR TURN':settings.mode==='local'?team.toUpperCase()+' TURN':'NEXT PRACTICE SHOT');
  }
  function fallbackPlan(token){setTimeout(()=>{if(token!==aiToken||phase!=='ai')return;const shot=E.planShot(state,team,settings.difficulty,shotNumber*317+1221);receiveAI(token,shot);},25);}
  function receiveAI(token,shot){if(token!==aiToken||phase!=='ai')return;if(!shot){const b=ally()[0];if(!b)return;shot={id:b.id,angle:Math.PI,power:.5};}aiShot=shot;const index=ally().findIndex(b=>b.id===shot.id);selected=index<0?0:index;angle=shot.angle;power=shot.power;previewKey='';aiAt=performance.now()+650;renderHUD();}
  function requestAI(){
    if(phase!=='ai'||winner)return;const token=++aiToken;aiShot=null;renderHUD();
    if(!aiFallback&&typeof Worker!=='undefined'){
      try{if(!aiWorker){aiWorker=new Worker('ai-worker.js');aiWorker.onmessage=e=>{if(e.data.error){aiFallback=true;fallbackPlan(e.data.token);}else receiveAI(e.data.token,e.data.shot);};aiWorker.onerror=()=>{aiWorker?.terminate();aiWorker=null;aiFallback=true;fallbackPlan(aiToken);};}aiWorker.postMessage({token,state:E.clone(state),team,difficulty:settings.difficulty,seed:shotNumber*317+1221});return;}catch{aiFallback=true;}
    }fallbackPlan(token);
  }
  function eventEffects(events){
    for(const e of events){if(e.kind==='goal'){goalThisShot[e.team]++;goalGlow[e.team]=1;toast(cap(e.team).toUpperCase()+' SCORES +1',e.team+'-goal');goalSound();if(!reduced){for(let i=0;i<32;i++){const a=Math.random()*Math.PI*2,v=40+Math.random()*180;particles.push({x:e.x,y:e.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.65+Math.random()*.4,color:COLORS[e.team],r:2+Math.random()*3});}}renderHUD();}
      else if(e.kind==='hit'||e.kind==='bumper'||e.kind==='wall'){const now=performance.now();if(now-lastImpactSound>60){sound(130+Math.min(e.force,900)*.48,.055,.012+Math.min(.035,e.force*.000045),'triangle');lastImpactSound=now;}if(!reduced&&e.force>240){for(let i=0;i<4;i++){const a=Math.random()*Math.PI*2,v=35+Math.random()*75;particles.push({x:e.x,y:e.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.22+Math.random()*.2,color:'#e6efd9',r:1.5});}}}
    }
    if(particles.length>220)particles=particles.slice(-220);
  }
  function tick(now){
    let delta=Math.min(.09,Math.max(0,(now-lastFrame)/1000));lastFrame=now;
    if(!paused){
      if(phase==='ai'&&aiShot&&now>=aiAt)launch(aiShot.id,aiShot.angle,aiShot.power);
      if(phase==='rolling'){
        accumulator+=delta;let steps=0;while(accumulator>=E.DT&&steps++<14){E.step(state,E.DT,true);accumulator-=E.DT;if(state.events.length){eventEffects(state.events);state.events=[];}if(E.isSettled(state)&&state.time>.08)break;}
        if(!reduced){for(const b of state.bodies){if(!b.active||E.speed(b)<60){trails.delete(b.id);continue;}let pts=trails.get(b.id)||[];if(!pts.length||Math.hypot(b.x-pts.at(-1).x,b.y-pts.at(-1).y)>8)pts.push({x:b.x,y:b.y});trails.set(b.id,pts.slice(-12));}}
        const max=Math.max(...state.bodies.map(E.speed));if(max>topSpeed){topSpeed=max;$('speedStat').textContent=Math.round(topSpeed)+' px/s';}
        if(E.isSettled(state)&&state.time>.08)finishShot();
      }
      for(const p of particles){p.x+=p.vx*delta;p.y+=p.vy*delta;p.vx*=Math.exp(-2*delta);p.vy*=Math.exp(-2*delta);p.life-=delta;}particles=particles.filter(p=>p.life>0);for(const t of E.TEAMS)goalGlow[t]=Math.max(0,goalGlow[t]-delta*1.35);
    }
    if(now>toastEnd)$('boardToast').hidden=true;draw(now);requestAnimationFrame(tick);
  }
  function resize(){const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2.5),w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}draw(performance.now());}
  function roundRect(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
  function line(x1,y1,x2,y2,color,width=1){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
  function circle(x,y,r,fill,stroke,width=1){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}}
  function drawField(){
    const {W,H,LEFT:L,RIGHT:R,TOP:T,BOTTOM:B,CY}=E;const ar=E.ARENAS[state.arena];ctx.fillStyle='#0c1610';ctx.fillRect(0,0,W,H);
    roundRect(12,9,W-24,H-18,23);ctx.fillStyle='#27372c';ctx.fill();ctx.strokeStyle='#46584b';ctx.lineWidth=2;ctx.stroke();
    const g=ctx.createRadialGradient(W/2,H/2,80,W/2,H/2,W*.62);g.addColorStop(0,'#2c4938');g.addColorStop(1,'#13271c');roundRect(L,T,R-L,B-T,13);ctx.fillStyle=g;ctx.fill();
    ctx.save();roundRect(L,T,R-L,B-T,13);ctx.clip();ctx.strokeStyle='#9cbd9e12';ctx.lineWidth=1;for(let x=L+20;x<R;x+=24)line(x,T,x,B,'#9cbd9e11');for(let y=T+20;y<B;y+=24)line(L,y,R,y,'#9cbd9e11');
    ctx.setLineDash([6,8]);line(W/2,T+12,W/2,B-12,'#b7ceb86b',1.8);ctx.setLineDash([]);circle(W/2,CY,93,null,'#b7ceb824',2);circle(W/2,CY,9,'#93b8982e');
    const zones=[{x:L,y:CY,color:AMBER},{x:R,y:CY,color:MINT}];for(const z of zones){const left=z.x===L;ctx.strokeStyle=z.color+'46';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(z.x,CY,130,left?-Math.PI/2:Math.PI/2,left?Math.PI/2:Math.PI*1.5);ctx.stroke();ctx.fillStyle=z.color+'0c';ctx.fillRect(left?L:R-95,CY-ar.gate,95,ar.gate*2);}
    ctx.fillStyle='#9fbba314';ctx.font='800 44px system-ui';ctx.textAlign='center';ctx.fillText('COLLISION',W/2,H/2+14);ctx.restore();
    // Rails leave open goal sections; strikers still bounce at the scoring gates.
    const rail='#899c88',outer='#516859';line(L,T,R,T,outer,9);line(L,B,R,B,outer,9);line(L,T,R,T,rail,2.3);line(L,B,R,B,rail,2.3);
    for(const x of [L,R]){line(x,T,x,CY-ar.gate,outer,9);line(x,CY+ar.gate,x,B,outer,9);line(x,T,x,CY-ar.gate,rail,2.3);line(x,CY+ar.gate,x,B,rail,2.3);}
    for(const [x,t] of [[L,'amber'],[R,'mint']]){const color=COLORS[t];const left=x===L;const gx=left?x-7:x;ctx.fillStyle=color+'28';ctx.fillRect(gx,CY-ar.gate,7,2*ar.gate);line(x,CY-ar.gate,x,CY+ar.gate,color,goalGlow[t]>0?5+goalGlow[t]*8:3);circle(x,CY-ar.gate,5,color);circle(x,CY+ar.gate,5,color);ctx.save();ctx.translate(left?16:944,CY);ctx.rotate(left?-Math.PI/2:Math.PI/2);ctx.textAlign='center';ctx.fillStyle=color;ctx.font='700 10px '+getMono();ctx.fillText(t.toUpperCase()+' GATE',0,3);ctx.restore();}
    for(const p of ar.bumpers){circle(p.x+2,p.y+5,p.r+2,'#0b150daf');const bg=ctx.createRadialGradient(p.x-8,p.y-10,2,p.x,p.y,p.r);bg.addColorStop(0,'#a8b8a7');bg.addColorStop(1,'#516c5b');circle(p.x,p.y,p.r,bg,'#a4bca7',2);circle(p.x,p.y,p.r-6,'#293c30','#d3e2d145',1);circle(p.x,p.y,5,'#adc4ae');for(let i=0;i<4;i++){const a=i*Math.PI/2;line(p.x+Math.cos(a)*10,p.y+Math.sin(a)*10,p.x+Math.cos(a)*(p.r-7),p.y+Math.sin(a)*(p.r-7),'#aac2ad55',2);}}
  }
  function getMono(){return 'ui-monospace, Consolas, monospace';}
  function drawDisc(b,now){
    const x=b.x,y=b.y,r=b.r,col=b.type==='core'?WHITE:COLORS[b.team];const selectedBody=(phase==='aim'||(phase==='ai'&&aiShot))&&ally()[selected]?.id===b.id;
    const trail=trails.get(b.id);if(trail?.length>1){ctx.save();ctx.lineCap='round';for(let i=1;i<trail.length;i++){ctx.globalAlpha=(i/trail.length)*.22;line(trail[i-1].x,trail[i-1].y,trail[i].x,trail[i].y,col,r*.8*i/trail.length);}ctx.restore();}
    if(selectedBody){const pulse=reduced?0:Math.sin(now*.004)*2;circle(x,y,r+8+pulse,null,col+'df',1.75);circle(x,y,r+13,null,col+'42',1);}
    circle(x+1.5,y+5,r+1,'#09100b9e');const gradient=ctx.createRadialGradient(x-r*.35,y-r*.4,2,x,y,r);gradient.addColorStop(0,b.type==='core'?'#fbfff7':col);gradient.addColorStop(.8,b.type==='core'?'#b8c6bd':col);gradient.addColorStop(1,b.type==='core'?'#88998f':b.team==='mint'?'#39a475':'#c68143');circle(x,y,r,gradient,b.type==='core'?'#f7fff0':col,1.7);
    if(b.type==='core'){circle(x,y,r*.54,'#dae5d9','#ffffff',1.3);circle(x-r*.28,y-r*.31,2.2,'#fff');}
    else{circle(x,y,r-5,'#15281ed9',col+'a0',1.5);ctx.fillStyle=col;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='800 15px '+getMono();ctx.fillText(b.id.slice(1),x,y+1);ctx.textBaseline='alphabetic';}
  }
  function drawAim(now){
    if(!settings.guides||!(phase==='aim'||phase==='ai'&&aiShot)||winner)return;
    const b=ally()[selected];if(!b)return;const color=COLORS[team],dx=Math.cos(angle),dy=Math.sin(angle);const key=[b.id,angle.toFixed(3),power.toFixed(3),shotNumber,phase].join('/');
    if(previewKey!==key){previewCache=E.preview(state,b.id,angle,power);previewKey=key;}
    if(previewCache?.length){ctx.save();for(let i=0;i<previewCache.length;i++){const p=previewCache[i];if(Math.hypot(p.x-b.x,p.y-b.y)<b.r+14)continue;ctx.globalAlpha=Math.max(.16,.88-i*.06);circle(p.x,p.y,2.5,color);}ctx.restore();}
    ctx.save();ctx.lineCap='round';line(b.x+dx*(b.r+5),b.y+dy*(b.r+5),b.x+dx*(b.r+32),b.y+dy*(b.r+32),color,2);
    const ax=b.x+dx*(b.r+32),ay=b.y+dy*(b.r+32);line(ax,ay,ax-Math.cos(angle-.6)*9,ay-Math.sin(angle-.6)*9,color,2);line(ax,ay,ax-Math.cos(angle+.6)*9,ay-Math.sin(angle+.6)*9,color,2);
    if(drag){const px=b.x-dx*Math.min(128,power*128),py=b.y-dy*Math.min(128,power*128);line(b.x,b.y,px,py,color+'87',2);circle(px,py,8,null,color,2);circle(b.x,b.y,b.r+4,null,'#fff',1);ctx.font='bold 11px '+getMono();ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(Math.round(power*100)+'%',px,py-15);}
    ctx.restore();
  }
  function draw(now){
    if(!state||!ctx)return;ctx.setTransform(canvas.width/E.W,0,0,canvas.height/E.H,0,0);drawField();drawAim(now);for(const b of state.bodies)if(b.active)drawDisc(b,now);
    ctx.save();for(const p of particles){ctx.globalAlpha=Math.min(1,p.life*2);circle(p.x,p.y,p.r,p.color);}ctx.restore();
  }
  function position(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*E.W/r.width,y:(e.clientY-r.top)*E.H/r.height};}
  canvas.addEventListener('pointerdown',e=>{
    if(!canAim()||e.button!==0&&e.pointerType==='mouse')return;const p=position(e),all=ally();let i=-1,d=Infinity;all.forEach((b,j)=>{const nd=Math.hypot(b.x-p.x,b.y-p.y);if(nd<b.r+25&&nd<d){i=j;d=nd;}});if(i<0)return;ensureAudio();select(i);const b=all[i];drag={pointer:e.pointerId,x:p.x,y:p.y,originalAngle:angle,originalPower:power,moved:false};try{canvas.setPointerCapture(e.pointerId);}catch{}e.preventDefault();
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag.pointer!==e.pointerId||!canAim())return;const p=position(e),dx=drag.x-p.x,dy=drag.y-p.y,d=Math.hypot(dx,dy);if(d>4){drag.moved=true;angle=Math.atan2(dy,dx);power=E.clamp(d/128,.05,1);previewKey='';updateControls();}e.preventDefault();
  });
  function endDrag(e,cancel=false){if(!drag||drag.pointer!==e.pointerId)return;const p=position(e),d=Math.hypot(p.x-drag.x,p.y-drag.y),prior=drag;drag=null;try{canvas.releasePointerCapture(e.pointerId);}catch{}if(!cancel&&canAim()&&d>=9){angle=Math.atan2(prior.y-p.y,prior.x-p.x);power=E.clamp(d/128,.05,1);previewKey='';updateControls();launchSelected();}else{angle=prior.originalAngle;power=prior.originalPower;previewKey='';updateControls();}e.preventDefault();}
  canvas.addEventListener('pointerup',e=>endDrag(e));canvas.addEventListener('pointercancel',e=>endDrag(e,true));
  document.querySelectorAll('.striker-btn').forEach(b=>b.addEventListener('click',()=>select(Number(b.dataset.slot),true)));
  $('powerRange').addEventListener('input',e=>setPower(Number(e.target.value)/100));$('angleRange').addEventListener('input',e=>setAngle(Number(e.target.value)*Math.PI/180));$('launchButton').addEventListener('click',launchSelected);
  $('guideToggle').addEventListener('change',()=>{settings.guides=$('guideToggle').checked;previewKey='';storePrefs();});$('soundButton').addEventListener('click',()=>{settings.sound=!settings.sound;storePrefs();if(settings.sound){ensureAudio();sound(500,.1,.025);}renderHUD();});
  function pauseFor(dialog){if(dialog.open)return;paused=true;drag=null;updateControls();dialog.showModal();}
  function resumeFrom(dialog){if(dialog.open)dialog.close();paused=false;lastFrame=performance.now();if(aiShot)aiAt=Math.max(aiAt,performance.now()+160);renderHUD();}
  const setup=$('setupDialog'),help=$('helpDialog'),pause=$('pauseDialog'),end=$('endDialog');
  function updateSetup(){const mode=$('setupForm').elements.mode.value;$('difficultyField').hidden=mode!=='ai';$('targetField').hidden=mode==='practice';}
  function openSetup(){if(end.open)end.close();if(pause.open)pause.close();const f=$('setupForm');for(const [k,v] of Object.entries(settings)){if(['mode','difficulty','arena','target'].includes(k))f.elements[k].value=String(v);}updateSetup();pauseFor(setup);}
  $('setupForm').addEventListener('change',updateSetup);$('newButton').addEventListener('click',openSetup);$('setupClose').addEventListener('click',()=>resumeFrom(setup));$('setupCancel').addEventListener('click',()=>resumeFrom(setup));
  $('setupForm').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target);setup.close();startMatch({mode:f.get('mode'),difficulty:f.get('difficulty'),arena:f.get('arena'),target:Number(f.get('target'))});ensureAudio();});
  $('helpButton').addEventListener('click',()=>pauseFor(help));$('helpClose').addEventListener('click',()=>resumeFrom(help));$('helpDone').addEventListener('click',()=>resumeFrom(help));
  $('pauseButton').addEventListener('click',()=>pauseFor(pause));$('resumeButton').addEventListener('click',()=>resumeFrom(pause));$('pauseNew').addEventListener('click',openSetup);
  for(const d of [setup,help,pause])d.addEventListener('cancel',e=>{e.preventDefault();resumeFrom(d);});
  function showResult(){paused=true;const name=playerName(winner);$('endTitle').textContent=settings.mode==='ai'?(winner==='mint'?'You win!':'Computer wins.'):(cap(winner)+' wins!');$('endMint').textContent=state.score.mint;$('endAmber').textContent=state.score.amber;$('endMessage').textContent=name+' finished ahead after '+shotNumber+' shot'+(shotNumber===1?'':'s')+'. '+(state.score[winner]>=settings.target?'Target score reached.':'The turn limit was reached.');$('endShots').textContent=shotNumber;$('endMode').textContent=formatName();$('careerWins').textContent=career.wins;end.showModal();if(winner==='mint')goalSound();}
  $('resultReview').addEventListener('click',()=>resumeFrom(end));$('rematchButton').addEventListener('click',()=>{end.close();startMatch();});end.addEventListener('cancel',e=>{e.preventDefault();resumeFrom(end);});
  window.addEventListener('keydown',e=>{if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||['INPUT','SELECT','TEXTAREA','BUTTON'].includes(document.activeElement?.tagName))return;if(e.key==='Escape'&&!winner){if(!paused)pauseFor(pause);e.preventDefault();return;}if(!canAim())return;if(['1','2','3'].includes(e.key)){select(Number(e.key)-1,true);e.preventDefault();}else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setAngle(angle+(e.key==='ArrowLeft'?-1:1)*Math.PI/36);e.preventDefault();}else if(e.key==='ArrowUp'||e.key==='ArrowDown'){setPower(power+(e.key==='ArrowUp'?.05:-.05));e.preventDefault();}else if(e.code==='Space'){launchSelected();e.preventDefault();}});
  if(!restore())startMatch(settings);else{renderHUD();if(phase==='ai')requestAI();else if(winner)toast(playerName(winner).toUpperCase()+' WON · NEW MATCH TO PLAY');else toast('RESUMED SAVED MATCH');}
  new ResizeObserver(resize).observe(canvas);resize();requestAnimationFrame(tick);
})();
