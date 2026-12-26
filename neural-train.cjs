// Run with Node.js as a standalone script. No dependencies.
// Simulation from the browser edition. Each generation plays 12 trials per candidate.
// Reproduce the shipped model with: node neural-train.cjs
const assert=require('node:assert/strict')

'use strict'
const W=17,H=11,N=W*H,T=96,mid=93,xy=i=>[i%W,Math.floor(i/W)],dist=(a,b)=>Math.abs(a%W-b%W)+Math.abs((a/W|0)-(b/W|0)),cells=Array.from({length:N},(_,i)=>i),adj=cells.map(i=>[i-1,i+1,i-W,i+W].filter(j=>j>=0&&j<N&&dist(i,j)==1)),area=cells.map(i=>[i,...adj[i]])
function rng(s){return ()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)}
function board(m,seed){
 let walls=new Set(),add=i=>{walls.add(i);walls.add(N-1-i)},rand=rng(seed),nodes=[mid,38,148,46,140]
 for(let i=0;i<mid;i++){let [x,y]=xy(i)
 if(m===0&&((x===5||x===11)&&y>=3&&y<=5||y===1&&x>=7&&x<=9||x===2&&y===2))add(i)
 if(m===1&&(x===3&&y>0&&y<5||x===7&&y>2&&y<6||y===3&&x>9&&x<15||x===14&&y===4))add(i)
 if(m===2&&(y===3&&x>=3&&x<8||x===10&&y<=3||x===13&&y===4||y===1&&x<4))add(i)}
 let free=cells.filter(i=>!walls.has(i)),links=adj.map(a=>a.filter(i=>!walls.has(i)))
 let paths=free.reduce((p,i)=>{let d=new Int16Array(N).fill(-1),f=new Int16Array(N),q=[i];d[i]=0;for(let k=0;k<q.length;k++){let j=q[k];for(let n of links[j])if(d[n]<0){d[n]=d[j]+1;f[n]=j===i?n:f[j];q.push(n)}}p[i]={d,f};return p},[])
 let bonus=cells.map(i=>nodes.includes(i)?7:0), paint=area.map(a=>a.filter(i=>!walls.has(i))),wave=cells.map(i=>free.filter(j=>dist(i,j)<=2))
 return {walls,free,paths,bonus,nodes,paint,wave,rand}
}
// Linear policies use [neutral, steal, nodes, pursuit, novelty, distance penalty].
const presets=[[1,1.4,1,0.25,1,1],[1,.3,.1,0,1.5,1.8],[.35,2,.35,1.4,.5,1],[.6,.7,2.2,-.7,.9,.75]]
// 5 hidden units × (6 inputs + bias), then 5 output weights. Softsign activation.
const neural=[1.20731,0.11774,-0.13952,-0.75962,0.89403,-0.14531,0.7181,0.55512,-1.20544,0.77738,1.39018,-0.19072,-0.41967,0.02333,-1.0802,0.7884,0.87,0.37752,0.6449,-0.90494,1.3276,-0.54372,0.07715,-0.90278,-1.09042,0.51435,0.79305,0.08212,1.2725,0.03483,-1.02589,-0.70296,-0.8333,-0.29098,0.17919,0.4429,-0.53182,1.70976,-0.84814,-1.47671]
function net(x,w){let a=0;for(let j=0;j<5;j++){let z=w[j*7+6];for(let k=0;k<6;k++)z+=w[j*7+k]*x[k];a+=z/(1+Math.abs(z))*w[35+j]}return a}
function match(B,types,custom,seed,record=true,weights=neural){
 let {free,paths,bonus,nodes,paint,wave}=B,r=rng(seed),own=new Int8Array(N).fill(-1),pos=[86,100],last=[new Int16Array(N).fill(-15),new Int16Array(N).fill(-15)],frames=[],scores
 for(let t=0;t<=T;t++){
 let pulse=t>0&&t%12===0,targets=pos.slice()
 if(t>0)pos=pos.map((from,s)=>{
 let type=types[s],w=type===0?custom:presets[type],{d,f}=paths[from],opp=paths[pos[1-s]].d,high=-Infinity,step=from
 for(let i of free){
 let len=d[i];if(len<1||len>8)continue
 let neutral=0,steal=0,relay=0
 for(let j of (pulse&&len===1?wave:paint)[i])if(own[j]!==s){if(own[j]===-1)neutral++;else steal++;relay+=bonus[j]}
 let x=[neutral/4,steal/4,relay/7,1-Math.min(opp[i],10)/10,Math.min(12,t-last[s][f[i]])/12,len/8]
 let value=type===4?net(x,weights):x[0]*w[0]+x[1]*w[1]+x[2]*w[2]+x[3]*w[3]+x[4]*w[4]-x[5]*w[5]
 value+=r()*.09
 if(value>high){high=value;step=f[i];targets[s]=i}
 }
 return step})
 let marks=pos.map(i=>(pulse?wave:paint)[i])
 for(let s=0;s<2;s++){last[s][pos[s]]=t;for(let j of marks[s])if(!marks[1-s].includes(j))own[j]=s}
 if(record||t===T){scores=[0,0];for(let j of free)if(own[j]>=0)scores[own[j]]+=1+bonus[j]
 if(record)frames.push({pos,own:own.slice(),scores,targets,pulse})}
 }
 return record?frames:scores[0]-scores[1]
}
const maps=[0,1,2].map(m=>board(m,1)),rr=rng(519)
for(let b of maps){if(b.nodes.some(n=>b.walls.has(n))||b.free.some(i=>b.paths[mid].d[i]<0))throw Error('layout')}
function fitness(w,n){let sum=0;for(let i=0;i<12;i++){let flip=i%2,foe=(i+Math.floor(i/3))%4;sum+=(flip?-1:1)*match(maps[i%3],flip?[foe,4]:[4,foe],presets[0],n+i,false,w)}return sum/12}
let pop=Array.from({length:12},()=>Array.from({length:40},()=>rr()*2-1))
for(let g=0;g<22;g++){let ranked=pop.map(w=>[fitness(w,g*45),w]).sort((a,b)=>b[0]-a[0]);console.log(g,ranked[0][0]);if(g===21)assert.equal(JSON.stringify(ranked[0][1].map(v=>+v.toFixed(5))),JSON.stringify(neural));pop=ranked.slice(0,3).map(a=>a[1]);while(pop.length<12)pop.push(pop[rr()*3|0].map(v=>v+(rr()<.45?(rr()-.5)*.8:0)))}
console.log('Verified all 40 weights.')
