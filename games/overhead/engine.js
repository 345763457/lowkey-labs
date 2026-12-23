(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.OverheadEngine=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const W=960,H=560,R=13,STEP=1/60,G=24,TAU=Math.PI*2;
const TEAMS=['mint','amber'];
const MAPS={
  switchyard:{name:'Switchyard',desc:'Twin lanes · central relay',walls:[[220,87,104,75],[220,398,104,75],[636,87,104,75],[636,398,104,75],[385,178,38,95],[537,287,38,95],[385,330,38,68],[537,162,38,68],[60,250,70,60],[830,250,70,60]],nodes:[[480,280],[480,104],[480,456]],spawns:{mint:[[104,114],[150,280],[104,446]],amber:[[856,114],[810,280],[856,446]]}},
  atrium:{name:'Atrium',desc:'Open center · offset pockets',walls:[[188,100,72,152],[188,308,72,152],[700,100,72,152],[700,308,72,152],[350,72,104,74],[506,414,104,74],[350,414,104,74],[506,72,104,74],[392,237,42,86],[526,237,42,86]],nodes:[[480,280],[581,195],[379,365]],spawns:{mint:[[92,115],[92,280],[92,445]],amber:[[868,115],[868,280],[868,445]]}},
  crosslink:{name:'Crosslink',desc:'Interlocking corridors · tight crossings',walls:[[178,140,130,38],[178,382,130,38],[652,140,130,38],[652,382,130,38],[322,70,40,142],[322,348,40,142],[598,70,40,142],[598,348,40,142],[440,175,80,40],[440,345,80,40],[178,252,95,56],[687,252,95,56]],nodes:[[480,280],[480,103],[480,457]],spawns:{mint:[[95,112],[95,280],[95,448]],amber:[[865,112],[865,280],[865,448]]}}
};
const DIFF={easy:{speed:138,think:.45,interval:.78,spread:.24,range:255,damage:19},normal:{speed:159,think:.29,interval:.53,spread:.14,range:305,damage:22},hard:{speed:182,think:.19,interval:.35,spread:.065,range:340,damage:25}};
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),hyp=(x,y)=>Math.hypot(x,y),angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const finite=(v,f=0)=>Number.isFinite(v)?v:f;
function rng(seed){let n=seed>>>0||1;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
function rectHit(x,y,r,w){let qx=clamp(x,w[0],w[0]+w[2]),qy=clamp(y,w[1],w[1]+w[3]);return (x-qx)**2+(y-qy)**2<r*r;}
function valid(map,x,y,r=R){return x>=r+10&&x<=W-r-10&&y>=r+10&&y<=H-r-10&&!map.walls.some(w=>rectHit(x,y,r,w));}
function rayRect(ax,ay,bx,by,w,expand=0){
  let x=w[0]-expand,y=w[1]-expand,ww=w[2]+2*expand,hh=w[3]+2*expand,t0=0,t1=1,dx=bx-ax,dy=by-ay;
  for(let [p,q] of [[-dx,ax-x],[dx,x+ww-ax],[-dy,ay-y],[dy,y+hh-ay]]){if(Math.abs(p)<1e-10){if(q<0)return null;}else{const t=q/p;if(p<0)t0=Math.max(t0,t);else t1=Math.min(t1,t);if(t0>t1)return null;}}
  return t0;
}
function visible(map,a,b,pad=0){return !map.walls.some(w=>rayRect(a.x,a.y,b.x,b.y,w,pad)!==null);}
function rayCircle(ax,ay,bx,by,c,r){const dx=bx-ax,dy=by-ay,ox=ax-c.x,oy=ay-c.y,aa=dx*dx+dy*dy;if(!aa)return null;const bb=2*(ox*dx+oy*dy),cc=ox*ox+oy*oy-r*r;if(cc<=0)return 0;const dd=bb*bb-4*aa*cc;if(dd<0)return null;const t=(-bb-Math.sqrt(dd))/(2*aa);return t>=0&&t<=1?t:null;}
function createGrid(map){const cols=Math.floor(W/G),rows=Math.floor(H/G),pass=new Uint8Array(cols*rows);for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)pass[y*cols+x]=valid(map,(x+.5)*G,(y+.5)*G,R+3)?1:0;return {cols,rows,pass};}
function nearest(grid,x,y){const cx=clamp(Math.floor(x/G),0,grid.cols-1),cy=clamp(Math.floor(y/G),0,grid.rows-1);let best=-1,bd=Infinity;for(let yy=Math.max(0,cy-4);yy<=Math.min(grid.rows-1,cy+4);yy++)for(let xx=Math.max(0,cx-4);xx<=Math.min(grid.cols-1,cx+4);xx++){const i=yy*grid.cols+xx,d=(x-(xx+.5)*G)**2+(y-(yy+.5)*G)**2;if(grid.pass[i]&&d<bd){bd=d;best=i;}}return best;}
function cell(grid,i){return{x:(i%grid.cols+.5)*G,y:(Math.floor(i/grid.cols)+.5)*G};}
function findPath(map,grid,from,to){
  if(visible(map,from,to,R+2)&&valid(map,to.x,to.y,R+1))return [{x:to.x,y:to.y}];
  const start=nearest(grid,from.x,from.y),goal=nearest(grid,to.x,to.y);if(start<0||goal<0)return [];
  const n=grid.pass.length,cost=new Float32Array(n).fill(Infinity),prev=new Int32Array(n).fill(-1),seen=new Uint8Array(n),open=[start];
  const gx=goal%grid.cols,gy=Math.floor(goal/grid.cols),heur=i=>hyp(i%grid.cols-gx,Math.floor(i/grid.cols)-gy);cost[start]=0;
  while(open.length){let k=0,v=Infinity;for(let j=0;j<open.length;j++){let i=open[j],f=cost[i]+heur(i);if(f<v){v=f;k=j;}}const current=open[k];open[k]=open[open.length-1];open.pop();if(seen[current])continue;seen[current]=1;if(current===goal){let ids=[];for(let i=goal;i!==start&&i>=0;i=prev[i])ids.unshift(i);let points=ids.map(i=>cell(grid,i));let route=[],last=from;while(points.length){let next=0;for(let i=points.length-1;i>=0;i--)if(visible(map,last,points[i],R+2)){next=i;break;}route.push(points[next]);last=points[next];points=points.slice(next+1);}if(valid(map,to.x,to.y,R+1)&&visible(map,last,to,R+2))route.push({x:to.x,y:to.y});return route;}
    let x=current%grid.cols,y=Math.floor(current/grid.cols);for(let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){let nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=grid.cols||ny>=grid.rows)continue;let i=ny*grid.cols+nx;if(!grid.pass[i]||seen[i])continue;if(dx&&dy&&(!grid.pass[y*grid.cols+nx]||!grid.pass[ny*grid.cols+x]))continue;let value=cost[current]+(dx&&dy?Math.SQRT2:1);if(value<cost[i]){cost[i]=value;prev[i]=current;open.push(i);}}
  }return [];
}
function createAgent(team,i,map,player,random){const p=map.spawns[team][i];return {id:(team==='mint'?'M':'A')+(i+1),team,role:i===0?'scout':i===1?'anchor':'rover',player,name:player?'YOU':(team==='mint'?['SABLE','VECTOR','KITE']:['EMBER','FLUX','ION'])[i],x:p[0],y:p[1],angle:team==='mint'?0:Math.PI,shield:100,energy:100,alive:true,invuln:1.0,respawn:0,cooldown:0,dash:0,dashCooldown:0,dashX:0,dashY:0,lastHit:-99,think:random()*.2,nextShot:.4+random()*.5,path:[],dest:null,target:null,tagged:0,tags:0,shots:0,hits:0,charge:0};}
function create(options={}){
 const arena=MAPS[options.arena]?options.arena:'switchyard',mode=['control','pulse','practice'].includes(options.mode)?options.mode:'control',difficulty=DIFF[options.difficulty]?options.difficulty:'normal',map=MAPS[arena],random=rng(options.seed||Date.now()),timeLimit=[120,180,240].includes(+options.timeLimit)?+options.timeLimit:180;
 let agents=[];for(const team of TEAMS)for(let i=0;i<3;i++)agents.push(createAgent(team,i,map,team==='mint'&&i===1,random));
 if(mode==='practice')agents=agents.filter(a=>a.player||a.team==='amber');
 return {arena,map,grid:createGrid(map),mode,difficulty,random,time:0,timeLimit,agents,projectiles:[],score:{mint:0,amber:0},nodeIndex:0,nodeClock:0,owner:'neutral',zoneCount:{mint:0,amber:0},events:[],finished:false,winner:null,reason:'',target:mode==='control'?100:mode==='pulse'?12:Infinity,seq:0};
}
function pushEvent(s,type,details={}){s.events.push({id:++s.seq,type,time:s.time,...details});if(s.events.length>80)s.events.shift();}
function move(s,a,dx,dy){if(!dx&&!dy)return;const x=clamp(a.x+dx,R+10,W-R-10),y=clamp(a.y+dy,R+10,H-R-10);if(valid(s.map,x,a.y))a.x=x;if(valid(s.map,a.x,y))a.y=y;}
function dash(s,a,mx,my){if(!a.alive||a.dashCooldown>0)return false;let d=hyp(mx,my);if(d<.05){mx=Math.cos(a.angle);my=Math.sin(a.angle);d=1;}a.dash=.16;a.dashCooldown=3.1;a.dashX=mx/d;a.dashY=my/d;pushEvent(s,'dash',{agent:a.id,x:a.x,y:a.y});return true;}
function shoot(s,a,aim,damage=27){if(!a.alive||a.cooldown>0||a.energy<12||!Number.isFinite(aim))return false;
 a.energy-=12;a.cooldown=.24;a.shots++;a.angle=aim;const x=a.x+Math.cos(aim)*(R+4),y=a.y+Math.sin(aim)*(R+4);
 if(!visible(s.map,a,{x,y},1))return true;
 s.projectiles.push({x,y,px:x,py:y,vx:Math.cos(aim)*600,vy:Math.sin(aim)*600,ttl:.88,team:a.team,owner:a.id,damage});pushEvent(s,'pulse',{agent:a.id,x,y,angle:aim,team:a.team});return true;
}
function respawn(s,a){let sp=s.map.spawns[a.team],best=sp[0],value=-Infinity;for(const p of sp){let d=Infinity;for(const b of s.agents)if(b.alive&&b!==a)d=Math.min(d,hyp(p[0]-b.x,p[1]-b.y));if(d>value){best=p;value=d;}}a.x=best[0];a.y=best[1];a.shield=100;a.energy=100;a.invuln=1.3;a.alive=true;a.angle=a.team==='mint'?0:Math.PI;a.cooldown=.12;a.path=[];a.target=null;a.dest=null;a.think=0;a.nextShot=.65;a.lastHit=s.time;a.dash=0;a.dashCooldown=0;pushEvent(s,'respawn',{agent:a.id,x:a.x,y:a.y,team:a.team});}
function damage(s,a,p){if(!a.alive||a.invuln>0)return;const source=s.agents.find(b=>b.id===p.owner);if(source)source.hits++;a.shield=Math.max(0,a.shield-p.damage);a.lastHit=s.time;pushEvent(s,'hit',{agent:a.id,owner:p.owner,x:a.x,y:a.y,team:a.team});if(a.shield<=0){a.alive=false;a.respawn=3.2;a.tagged++;a.path=[];if(source)source.tags++;if(s.mode==='pulse')s.score[p.team]++;pushEvent(s,'tag',{agent:a.id,owner:p.owner,x:a.x,y:a.y,team:p.team});}}
function projectiles(s,dt){let kept=[];for(const p of s.projectiles){p.ttl-=dt;if(p.ttl<=0)continue;const nx=p.x+p.vx*dt,ny=p.y+p.vy*dt;let t=1,hit=null,wall=false;
 for(const w of s.map.walls){let q=rayRect(p.x,p.y,nx,ny,w,1.7);if(q!==null&&q<t){t=q;wall=true;hit=null;}}
 for(const a of s.agents){if(!a.alive||a.team===p.team||a.invuln>0)continue;const q=rayCircle(p.x,p.y,nx,ny,a,R+2);if(q!==null&&q<t){t=q;hit=a;wall=false;}}
 p.px=p.x;p.py=p.y;p.x+=(nx-p.x)*t;p.y+=(ny-p.y)*t;
 if(hit){damage(s,hit,p);continue;}if(wall||p.x<10||p.y<10||p.x>W-10||p.y>H-10){pushEvent(s,'wall',{x:p.x,y:p.y,team:p.team});continue;}kept.push(p);}
 s.projectiles=kept;
}
function enemies(s,a){return s.agents.filter(b=>b.alive&&b.team!==a.team);}
function decide(s,a,params){
 const es=enemies(s,a),zone={x:s.map.nodes[s.nodeIndex][0],y:s.map.nodes[s.nodeIndex][1]};let closest=null,near=Infinity,seen=null,seenDist=Infinity;
 for(const b of es){const d=dist(a,b);if(d<near){closest=b;near=d;}if(d<params.range+60&&d<seenDist&&visible(s.map,a,b,1)){seen=b;seenDist=d;}}
 a.target=seen?.id||null;
 let dest;
 if(s.mode==='control'){
   const spread=a.role==='anchor'?25:a.role==='scout'?56:44;let theta=a.team==='mint'?Math.PI:0;theta+=a.role==='scout'?-.95:a.role==='rover'?.95:0;
   dest={x:zone.x+Math.cos(theta)*spread,y:zone.y+Math.sin(theta)*spread};
   if(seen&&seenDist<245&&a.role!=='anchor')dest={x:a.x+(seen.y-a.y)*.23,y:a.y-(seen.x-a.x)*.23};
   if(s.zoneCount[a.team]>0&&a.role==='anchor'&&dist(a,zone)<58)dest={x:a.x,y:a.y};
 }else if(closest){const theta=angle(closest,a)+(a.role==='rover'?.35:a.role==='scout'?-.35:0);dest={x:closest.x+Math.cos(theta)*150,y:closest.y+Math.sin(theta)*150};if(seen&&seenDist<155){dest={x:a.x+Math.cos(theta)*65,y:a.y+Math.sin(theta)*65};}else if(seen&&seenDist<260&&a.role==='anchor')dest={x:a.x,y:a.y};}
 else dest={x:W/2,y:H/2};
 dest.x=clamp(dest.x,35,W-35);dest.y=clamp(dest.y,35,H-35);if(!valid(s.map,dest.x,dest.y,R+2)){const i=nearest(s.grid,dest.x,dest.y);if(i>=0)dest=cell(s.grid,i);}
 a.dest=dest;a.path=findPath(s.map,s.grid,a,dest);a.think=params.think+s.random()*.14;
}
function bot(s,a,dt){
 const params=a.team==='mint'?DIFF.normal:DIFF[s.difficulty];a.think-=dt;a.nextShot-=dt;if(a.think<=0)decide(s,a,params);
 let target=s.agents.find(b=>b.id===a.target&&b.alive);if(target&&dist(a,target)<params.range&&visible(s.map,a,target,1)){
  a.angle=angle(a,target);if(a.nextShot<=0){const spread=(s.random()*2-1)*params.spread;shoot(s,a,a.angle+spread,params.damage);a.nextShot=params.interval+s.random()*.22;}
 }else if(a.path.length){a.angle=angle(a,a.path[0]);}
 let walk=a.path[0];while(walk&&dist(a,walk)<12){a.path.shift();walk=a.path[0];}
 if(walk){const d=dist(a,walk),spd=Math.min(params.speed*dt,d);move(s,a,(walk.x-a.x)/Math.max(d,1)*spd,(walk.y-a.y)/Math.max(d,1)*spd);}
}
function separate(s){for(let i=0;i<s.agents.length;i++)for(let j=i+1;j<s.agents.length;j++){const a=s.agents[i],b=s.agents[j];if(!a.alive||!b.alive)continue;let dx=b.x-a.x,dy=b.y-a.y,d=hyp(dx,dy);if(d<R*2+2){if(d<.001){dx=1;dy=0;d=1;}const push=(R*2+2-d)*.5;move(s,a,-dx/d*push,-dy/d*push);move(s,b,dx/d*push,dy/d*push);}}}
function finish(s,winner,reason){if(s.finished)return;s.finished=true;s.winner=winner;s.reason=reason;pushEvent(s,'end',{winner,reason});}
function objectives(s,dt){
 if(s.mode==='control'){s.nodeClock+=dt;let n=s.map.nodes[s.nodeIndex],counts={mint:0,amber:0};for(const a of s.agents)if(a.alive&&hyp(a.x-n[0],a.y-n[1])<61)counts[a.team]++;
 s.zoneCount=counts;const owner=counts.mint&&counts.amber?'contested':counts.mint?'mint':counts.amber?'amber':'neutral';
 if(owner!==s.owner){s.owner=owner;pushEvent(s,'zone',{owner});}
 if(owner==='mint'||owner==='amber'){const gain=dt*2.7;s.score[owner]+=gain;for(const a of s.agents)if(a.alive&&a.team===owner&&hyp(a.x-n[0],a.y-n[1])<61)a.charge+=dt;}
 if(s.nodeClock>=36){s.nodeClock-=36;s.nodeIndex=(s.nodeIndex+1)%s.map.nodes.length;s.owner='neutral';pushEvent(s,'relocate',{node:s.nodeIndex});for(const a of s.agents)a.think=0;}
 }
 if(s.mode==='practice')return;
 if(s.score.mint>=s.target||s.score.amber>=s.target){finish(s,s.score.mint===s.score.amber?'draw':s.score.mint>s.score.amber?'mint':'amber','Target reached');}
 else if(s.time>=s.timeLimit){const a=Math.floor(s.score.mint+1e-7),b=Math.floor(s.score.amber+1e-7);finish(s,a===b?'draw':a>b?'mint':'amber','Time expired');}
}
function step(s,dt=STEP,input={}){
 if(s.finished)return;s.time+=dt;
 for(const a of s.agents){if(!a.alive){a.respawn-=dt;if(a.respawn<=0)respawn(s,a);continue;}a.cooldown=Math.max(0,a.cooldown-dt);a.invuln=Math.max(0,a.invuln-dt);a.energy=clamp(a.energy+24*dt,0,100);a.dashCooldown=Math.max(0,a.dashCooldown-dt);if(s.time-a.lastHit>2.8)a.shield=Math.min(100,a.shield+11*dt);
 if(a.player){let mx=clamp(finite(input.mx),-1,1),my=clamp(finite(input.my),-1,1),len=hyp(mx,my);if(len>1){mx/=len;my/=len;}if(Number.isFinite(input.angle))a.angle=input.angle;if(input.dash)dash(s,a,mx,my);if(input.fire)shoot(s,a,a.angle,27);if(a.dash>0){move(s,a,a.dashX*520*dt,a.dashY*520*dt);a.dash=Math.max(0,a.dash-dt);}else move(s,a,mx*220*dt,my*220*dt);}
 else bot(s,a,dt);
 }
 separate(s);projectiles(s,dt);objectives(s,dt);
}
return {W,H,R,STEP,G,MAPS,DIFF,TEAMS,clamp,dist,valid,rayRect,rayCircle,visible,createGrid,findPath,create,step,shoot,dash,finish,cell};
});
