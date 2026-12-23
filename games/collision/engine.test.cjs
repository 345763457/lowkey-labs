'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./engine.js');
const core = (s,id='c2') => s.bodies.find(b=>b.id===id);
const near = (a,b,tolerance=.01) => assert.ok(Math.abs(a-b)<=tolerance, `${a} should be near ${b}`);
const settle = s => { for(let i=0;i<Math.ceil(E.MAX_TIME/E.DT)&&!E.isSettled(s);i++)E.step(s,E.DT,false); return s; };
const only = (s,ids) => {s.bodies.forEach(b=>b.active=ids.includes(b.id));return s;};
test('all three arenas start with nine finite and non-overlapping discs',()=>{
  for(const arena of Object.keys(E.ARENAS)){
    const s=E.createState(arena);assert.equal(s.bodies.length,9);assert.equal(s.bodies.filter(b=>b.type==='core').length,3);assert.ok(E.isSettled(s));
    s.bodies.forEach((a,i)=>{assert.ok(a.x-a.r>=E.LEFT&&a.x+a.r<=E.RIGHT&&a.y-a.r>=E.TOP&&a.y+a.r<=E.BOTTOM);for(const b of s.bodies.slice(i+1))assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>a.r+b.r);for(const p of E.ARENAS[arena].bumpers)assert.ok(Math.hypot(a.x-p.x,a.y-p.y)>a.r+p.r);});
  }
});
test('invalid strikers, wrong team, non-finite angles, and second moving shot are rejected',()=>{const s=E.createState();assert.equal(E.shoot(s,'c2',0,.8,'mint'),false);assert.equal(E.shoot(s,'a1',0,.8,'mint'),false);assert.equal(E.shoot(s,'m1',NaN,.8,'mint'),false);assert.equal(E.shoot(s,'m2',0,.02,'mint'),false);assert.equal(E.shoot(s,'m2',0,.8,'mint'),true);assert.equal(E.shoot(s,'m1',0,.7,'mint'),false);});
test('shot speed is proportional to power and decay eventually stops motion',()=>{const s=only(E.createState(),['m2']);assert.ok(E.shoot(s,'m2',0,.5,'mint'));near(E.speed(core(s,'m2')),E.MAX_SPEED*.5);E.step(s);assert.ok(E.speed(core(s,'m2'))<E.MAX_SPEED*.5);settle(s);assert.ok(E.isSettled(s));});
test('heavy striker transfers motion to lighter neutral core',()=>{const s=only(E.createState(),['m2','c2']);const a=core(s,'m2'),b=core(s);a.x=400;a.y=b.y=270;b.x=440;assert.ok(E.shoot(s,a.id,0,.5,'mint'));for(let i=0;i<15;i++)E.step(s);assert.ok(b.vx>0);assert.ok(b.vx>a.vx);assert.ok(s.events.some(e=>e.kind==='hit'));});
test('walls reflect a striker, even at the middle of a scoring gate',()=>{const s=only(E.createState(),['m2']);const b=core(s,'m2');b.x=E.RIGHT-b.r-1;b.y=E.CY;b.vx=500;E.step(s);assert.ok(b.active);assert.ok(b.vx<0);assert.equal(s.score.mint,0);});
test('core crossing right gate scores exactly once and respawns safely',()=>{const s=E.createState();const b=core(s);b.x=E.RIGHT-b.r-1;b.y=E.CY;b.vx=600;E.step(s);assert.equal(s.score.mint,1);assert.equal(b.active,false);for(let i=0;i<30;i++)E.step(s);assert.equal(s.score.mint,1);assert.equal(E.respawn(s),1);assert.ok(b.active);assert.equal(b.vx,0);for(const p of s.bodies)if(p!==b&&p.active)assert.ok(Math.hypot(p.x-b.x,p.y-b.y)>p.r+b.r);});
test('left gate credits amber; a core outside the gate bounces',()=>{const a=E.createState();const b=core(a);b.x=E.LEFT+b.r+1;b.y=E.CY;b.vx=-600;E.step(a);assert.equal(a.score.amber,1);const s=E.createState();const c=core(s);c.x=E.RIGHT-c.r-1;c.y=E.TOP+40;c.vx=600;E.step(s);assert.equal(s.score.mint,0);assert.ok(c.active&&c.vx<0);});
test('static bumpers reflect moving discs',()=>{const s=only(E.createState('relay'),['c2']);const b=core(s),p=E.ARENAS.relay.bumpers[0];b.x=p.x-p.r-b.r-1;b.y=p.y;b.vx=600;E.step(s);assert.ok(b.vx<0);assert.ok(s.events.some(e=>e.kind==='bumper'));});
test('simulation is deterministic and does not mutate live state',()=>{const s=E.createState('orbit'),before=JSON.stringify(s);const a=E.simulate(s,'m1',.22,.95,'mint'),b=E.simulate(s,'m1',.22,.95,'mint');assert.deepEqual(a,b);assert.equal(JSON.stringify(s),before);});
test('exactly overlapping discs resolve without NaN',()=>{const s=only(E.createState(),['m2','c2']);const a=core(s,'m2'),b=core(s);a.x=b.x=480;a.y=b.y=270;E.step(s);assert.ok(s.bodies.every(b=>[b.x,b.y,b.vx,b.vy].every(Number.isFinite)));assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=a.r+b.r-.04);});
test('AI creates repeatable legal candidate shots using the real physics',()=>{const s=E.createState('baseline');const a=E.planShot(s,'amber','normal',93),b=E.planShot(s,'amber','normal',93);assert.deepEqual(a,b);assert.ok(a.id.startsWith('a'));assert.ok(a.power>=.28&&a.power<=1);const q=E.simulate(s,a.id,a.angle,a.power,'amber');assert.ok(E.isSettled(q));assert.ok(q.score.amber>=1,'Bot should find a scoring opening in baseline');});
test('seeded randomized shots keep active discs bounded and finite in all arenas',()=>{for(const ar of Object.keys(E.ARENAS)){const s=E.createState(ar),r=E.rng(722);let t='mint';for(let i=0;i<12;i++){const a=s.bodies.filter(b=>b.team===t);assert.ok(E.shoot(s,a[Math.floor(r()*a.length)].id,r()*Math.PI*2,.25+r()*.75,t));settle(s);E.stop(s);E.respawn(s);assert.ok(s.bodies.every(b=>Number.isFinite(b.x)&&Number.isFinite(b.y)&&(!b.active||(b.x-b.r>=E.LEFT-.1&&b.x+b.r<=E.RIGHT+.1&&b.y-b.r>=E.TOP-.1&&b.y+b.r<=E.BOTTOM+.1))));t=E.other(t);}}});
