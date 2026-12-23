/* Collision — original deterministic disc physics and AI. No external dependencies. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CollisionEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const W = 960, H = 540, DT = 1 / 120;
  const LEFT = 36, RIGHT = W - 36, TOP = 32, BOTTOM = H - 32;
  const CY = H / 2, MAX_SPEED = 1320, STOP = 8, MAX_TIME = 9;
  const TEAMS = ['mint', 'amber'];
  const ARENAS = {
    baseline: { name: 'Baseline', description: 'Wide open lanes. Pure angles and momentum.', gate: 98, bumpers: [] },
    relay: { name: 'Relay', description: 'Two offset reflectors create alternate routes.', gate: 101, bumpers: [{ x: 368, y: 205, r: 28 }, { x: 592, y: 335, r: 28 }] },
    orbit: { name: 'Orbit', description: 'Four reflectors reward bank shots and patience.', gate: 106, bumpers: [{ x: 350, y: 140, r: 25 }, { x: 350, y: 400, r: 25 }, { x: 610, y: 140, r: 25 }, { x: 610, y: 400, r: 25 }] }
  };
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const other = t => t === 'mint' ? 'amber' : 'mint';
  const speed = b => Math.hypot(b.vx, b.vy);
  function body(id, type, team, x, y) {
    return { id, type, team, x, y, vx: 0, vy: 0, r: type === 'core' ? 16 : 21, inv: type === 'core' ? 1 : 1 / 1.65, active: true };
  }
  function createState(arena = 'baseline') {
    if (!ARENAS[arena]) arena = 'baseline';
    return {
      arena, bodies: [body('m1','striker','mint',185,130),body('m2','striker','mint',155,270),body('m3','striker','mint',185,410),
        body('a1','striker','amber',775,130),body('a2','striker','amber',805,270),body('a3','striker','amber',775,410),
        body('c1','core',null,480,132),body('c2','core',null,480,270),body('c3','core',null,480,408)],
      score: { mint: 0, amber: 0 }, time: 0, events: [], lastShot: null
    };
  }
  function clone(s) { return { arena:s.arena, bodies:s.bodies.map(b=>({...b})), score:{...s.score}, time:s.time, events:[], lastShot:s.lastShot && {...s.lastShot} }; }
  function log(s, event, record) { if (record) s.events.push(event); }
  function shoot(s, id, angle, power, team) {
    const b = s.bodies.find(b=>b.id === id && b.active && b.type === 'striker');
    if (!b || (team && team !== b.team) || !Number.isFinite(angle) || !Number.isFinite(power) || power < .035 || !isSettled(s)) return false;
    power = clamp(power,0,1); b.vx = Math.cos(angle)*MAX_SPEED*power; b.vy = Math.sin(angle)*MAX_SPEED*power;
    s.time = 0; s.events = []; s.lastShot = {id,team:b.team,angle,power}; return true;
  }
  function isSettled(s) { return s.bodies.every(b => !b.active || speed(b) < STOP); }
  function stop(s) { for(const b of s.bodies){b.vx=0;b.vy=0;} }
  function goal(s,b,team,record) { b.active=false; b.vx=b.vy=0; s.score[team]++; log(s,{kind:'goal',team,x:b.x,y:b.y,core:b.id},record); }
  function wall(s,b,record) {
    if (!b.active) return;
    const ar=ARENAS[s.arena], gate = b.type==='core' && Math.abs(b.y-CY) <= ar.gate-b.r;
    if (b.x-b.r < LEFT) {
      if(gate){goal(s,b,'amber',record);return;}
      b.x=LEFT+b.r;if(b.vx<0){const force=-b.vx; b.vx*=-.82;if(force>70)log(s,{kind:'wall',force,x:b.x,y:b.y},record);}
    } else if (b.x+b.r > RIGHT) {
      if(gate){goal(s,b,'mint',record);return;}
      b.x=RIGHT-b.r;if(b.vx>0){const force=b.vx;b.vx*=-.82;if(force>70)log(s,{kind:'wall',force,x:b.x,y:b.y},record);}
    }
    if(b.y-b.r<TOP){b.y=TOP+b.r;if(b.vy<0){const force=-b.vy;b.vy*=-.82;if(force>70)log(s,{kind:'wall',force,x:b.x,y:b.y},record);}}
    else if(b.y+b.r>BOTTOM){b.y=BOTTOM-b.r;if(b.vy>0){const force=b.vy;b.vy*=-.82;if(force>70)log(s,{kind:'wall',force,x:b.x,y:b.y},record);}}
  }
  function collide(s,a,b,record) {
    const dx=b.x-a.x,dy=b.y-a.y,rr=a.r+b.r, d2=dx*dx+dy*dy;
    if(d2>=rr*rr)return;
    const d=Math.sqrt(d2);const nx=d>1e-8?dx/d:1,ny=d>1e-8?dy/d:0;
    const sum=a.inv+b.inv;if(!sum)return;
    const overlap=rr-d+.02; a.x-=nx*overlap*a.inv/sum;a.y-=ny*overlap*a.inv/sum;b.x+=nx*overlap*b.inv/sum;b.y+=ny*overlap*b.inv/sum;
    const rv=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(rv>=0)return;
    const impulse=-(1+.92)*rv/sum;
    a.vx-=impulse*nx*a.inv;a.vy-=impulse*ny*a.inv;b.vx+=impulse*nx*b.inv;b.vy+=impulse*ny*b.inv;
    if(-rv>45)log(s,{kind:'hit',force:-rv,x:(a.x+b.x)/2,y:(a.y+b.y)/2,a:a.id,b:b.id},record);
  }
  function bumper(s,b,p,record){
    const dx=b.x-p.x,dy=b.y-p.y,rr=b.r+p.r,d2=dx*dx+dy*dy;
    if(d2>=rr*rr)return;const d=Math.sqrt(d2),nx=d>1e-8?dx/d:1,ny=d>1e-8?dy/d:0;
    b.x=p.x+nx*(rr+.02);b.y=p.y+ny*(rr+.02);const v=b.vx*nx+b.vy*ny;if(v>=0)return;
    b.vx-=1.88*v*nx;b.vy-=1.88*v*ny;if(-v>55)log(s,{kind:'bumper',force:-v,x:b.x,y:b.y},record);
  }
  function step(s,dt=DT,record=true){
    if(!Number.isFinite(dt)||dt<=0||dt>DT*1.1)throw new RangeError('Physics step must be positive and no larger than the fixed timestep.');
    s.time += dt;const friction=Math.exp(-1.04*dt), ar=ARENAS[s.arena];
    for(const b of s.bodies){if(!b.active)continue;b.vx*=friction;b.vy*=friction;b.x+=b.vx*dt;b.y+=b.vy*dt;wall(s,b,record);}
    for(let iteration=0;iteration<2;iteration++){
      for(const b of s.bodies){if(!b.active)continue;for(const p of ar.bumpers)bumper(s,b,p,record);}
      for(let i=0;i<s.bodies.length;i++){const a=s.bodies[i];if(!a.active)continue;for(let j=i+1;j<s.bodies.length;j++){const b=s.bodies[j];if(b.active)collide(s,a,b,record);}}
      for(const b of s.bodies)wall(s,b,record);
    }
    for(const b of s.bodies){if(speed(b)<STOP){b.vx=0;b.vy=0;}}
    if(s.time>=MAX_TIME)stop(s);return s;
  }
  function free(s,x,y,r){return x-r>=LEFT&&x+r<=RIGHT&&y-r>=TOP&&y+r<=BOTTOM&&s.bodies.every(b=>!b.active||Math.hypot(x-b.x,y-b.y)>r+b.r+8)&&ARENAS[s.arena].bumpers.every(p=>Math.hypot(x-p.x,y-p.y)>r+p.r+8);}
  function respawn(s){
    let count=0;
    for(const b of s.bodies){if(b.active||b.type!=='core')continue;
      const targetY=b.id==='c1'?132:b.id==='c2'?270:408;
      const candidates=[[480,targetY],[480,270],[480,132],[480,408],[420,targetY],[540,targetY]];
      for(let y=TOP+30;y<BOTTOM-25;y+=45)for(let x=390;x<=570;x+=45)candidates.push([x,y]);
      for(let y=TOP+30;y<BOTTOM-25;y+=45)for(let x=LEFT+30;x<RIGHT-25;x+=45)candidates.push([x,y]);
      const pos=candidates.find(([x,y])=>free(s,x,y,b.r));if(pos){b.x=pos[0];b.y=pos[1];b.vx=b.vy=0;b.active=true;count++;}
    }return count;
  }
  function simulate(s,id,angle,power,team,seconds=MAX_TIME){const q=clone(s);if(!shoot(q,id,angle,power,team))return q;const n=Math.min(Math.ceil(seconds/DT),Math.ceil(MAX_TIME/DT));for(let i=0;i<n&&!isSettled(q);i++)step(q,DT,false);return q;}
  function rng(seed){let n=seed>>>0||1;return ()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return(n>>>0)/4294967296;};}
  function aimAt(b,x,y){return Math.atan2(y-b.y,x-b.x);}
  function planShot(s,team,difficulty='normal',seed=123){
    const random=rng(seed), allies=s.bodies.filter(b=>b.active&&b.team===team), cores=s.bodies.filter(b=>b.active&&b.type==='core');
    if(!allies.length||!cores.length||!isSettled(s))return null;
    const direction=team==='mint'?1:-1,targetX=team==='mint'?RIGHT:LEFT,targetY=CY;
    const baseline=s.score[team]-s.score[other(team)];
    const candidates=[];const add=(b,angle,power)=>{candidates.push({id:b.id,angle,power:clamp(power,.28,1)});};
    for(const b of allies){
      for(const c of cores){
        const toGoal=Math.atan2(targetY-c.y,targetX-c.x), contactX=c.x-Math.cos(toGoal)*(b.r+c.r)*.83,contactY=c.y-Math.sin(toGoal)*(b.r+c.r)*.83;
        const contact=aimAt(b,contactX,contactY), direct=aimAt(b,c.x,c.y);
        for(const a of [contact,direct,contact+.09,contact-.09])for(const p of [.66,.84,1]) add(b,a,p);
        if(difficulty==='hard'){for(const a of [contact+.18,contact-.18,direct+.22,direct-.22])for(const p of [.52,.82,1])add(b,a,p);}
      }
      for(let i=0;i<8;i++){const a=random()*Math.PI*2;add(b,a,.52+random()*.48);}
    }
    const limit=difficulty==='easy'?48:difficulty==='hard'?230:126;
    // Shuffle deterministically so candidate reduction does not favour the first striker.
    for(let i=candidates.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]];}
    const ranked=[];
    function positionValue(q){
      let value=0;const cs=q.bodies.filter(b=>b.type==='core'&&b.active), bs=q.bodies.filter(b=>b.active&&b.team===team);
      for(const c of cs){const progress=direction*(c.x-W/2)/W;const lane=(1-Math.abs(c.y-CY)/(H/2));const distance=Math.min(...bs.map(b=>Math.hypot(b.x-c.x,b.y-c.y)));value+=progress*82+lane*15-distance*.055;
        // Prefer leaving a striker behind the core with a direct route toward the scoring side.
        value+=Math.max(...bs.map(b=>{const ahead=direction*(c.x-b.x);return ahead>20?Math.max(0,20-Math.abs(c.y-b.y)*.055-Math.abs(ahead-100)*.018):0;}));
      }return value;
    }
    const oldValue=positionValue(s);
    for(const c of candidates.slice(0,limit)){
      const q=simulate(s,c.id,c.angle,c.power,team,8);const delta=q.score[team]-q.score[other(team)]-baseline;
      const ourGoal=q.score[team]-s.score[team], theirGoal=q.score[other(team)]-s.score[other(team)];
      const rating=delta*1400+ourGoal*120-theirGoal*260+positionValue(q)-oldValue+c.power*2+(random()-.5)*(difficulty==='easy'?28:5);
      ranked.push({...c,rating});
    }
    ranked.sort((a,b)=>b.rating-a.rating);const top=difficulty==='easy'?Math.min(5,ranked.length):1;
    return ranked[Math.floor(random()*top)]||null;
  }
  function preview(s,id,angle,power){const q=clone(s);if(!shoot(q,id,angle,power))return [];const track=[];const b=q.bodies.find(b=>b.id===id);for(let i=0;i<92&&!isSettled(q);i++){step(q,DT,false);if(i%8===0)track.push({x:b.x,y:b.y});}return track;}
  return {W,H,DT,LEFT,RIGHT,TOP,BOTTOM,CY,MAX_SPEED,STOP,MAX_TIME,TEAMS,ARENAS,createState,clone,shoot,step,isSettled,stop,respawn,simulate,planShot,preview,speed,other,rng,clamp};
});
