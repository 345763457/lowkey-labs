// Run with node microstate.test.cjs next to the published HTML.
const assert=require('node:assert/strict'),fs=require('node:fs')
const sim=fs.readFileSync(__dirname+'/microstate.html','utf8').split('<script>')[1].split('// Retain the entire city')[0]
const {create,analyse,build,at,ids,X,Y,tick,decision}=new Function(sim+';return {create,analyse,build,at,ids,X,Y,tick,decision}')()
function campaign(m,seed=42,region=0){
 let s=create(m,seed,region),work=(k,x,y)=>{let err=build(s,at(x,y),k);if(err)throw Error(k+' '+x+','+y+' '+err)}
 s.fund[4]=120
 if(m===0){work('office',10,11);work('park',13,10)}
 if(m===2){s.tax=[11,10,10];work('up',9,12);work('up',12,14)}
 if(m===3){work('office',9,12);work('office',12,14);work('up',9,12);work('park',13,10);work('up',6,8);work('up',6,9);work('up',8,12)}
 if(m>=4){
 for(let [x,y] of [[9,12],[12,14],[6,8],[6,9],[14,10],[8,12]])work('up',x,y)
 work('uni',10,11);work('park',13,10);work('park',14,11);work('up',12,12)
 if(m===5){work('up',16,10);work('up',16,12);work('up',16,14)}
 }
 let queue=[]
 if(m===4){
 s.tax=[13,9,10];s.fund[4]=140
 for(let i of ids)if(['office','tower','solar','water','uni','bus'].includes(s.t[i]))for(let j=s.level[i];j<3;j++)queue.push(['up',i])
 for(let y of [7,17,18,11,12,14,15,8,10])for(let x of [6,8,10,12,14,16]){
 let i=at(x,y);if(s.t[i])continue
 let k=['tower','office','office','tower','bus','office','solar','water','tower','office','office','uni','tower','office','office','bus','park'][queue.filter(([k])=>k!=='up').length%17];queue.push([k,i],['up',i],['up',i])}
 }
 for(let i=0;i<180&&!s.end;i++){
 if(m===2&&s.cash>2500&&s.debt){let v=Math.min(1000,s.debt);s.debt-=v;s.cash-=v}
 if(m===3&&i===23){work('up',12,14);work('up',14,10);work('up',12,15);work('up',12,12);work('up',9,12)}
 if(m===3&&i===54){work('uni',10,11);work('up',12,14);work('up',6,8);work('up',6,9);work('office',10,17);work('up',10,17)}
 if(m===3&&i===67){work('up',8,12);work('park',14,11);work('up',16,12)}
 if(m===4&&i===80){s.tax=[10,9,10];s.fund[3]=150;s.fund[4]=150}
 if(m===4&&i===125)for(let [x,y] of [[7,6],[11,6]]){work('tower',x,y);work('up',x,y);work('up',x,y)}
 if(queue.length&&s.cash>2600){let [k,j]=queue.shift();work(k,X(j),Y(j))}
 tick(s);if(s.event===-1)delete s.event;else if(s.event!=null)decision(s,[1,0,1,1,0,1,1,0,0][s.event])
 }
 return s
}
for(const mode of [0,2,3,4,5]){
 const city=campaign(mode)
 assert.equal(city.end,'Mandate fulfilled')
 console.log(mode,city.month,city.people.length*50)
}
for(let region=0;region<3;region++){
 for(let seed of [1,42,88888]){
 const city=create(1,seed,region)
 assert.ok(build(city,at(0,13),'clear'))
 assert.ok(build(city,at(1,13),'clear'))
 assert.ok(build(city,at(8,12),'clear'))
 let copy
 for(let turn=0;turn<240;turn++){
 if(turn===120)copy=JSON.parse(JSON.stringify(city))
 for(let s of [city,copy].filter(Boolean)){
 tick(s)
 if(s.event===-1)delete s.event
 else if(s.event!=null)decision(s,turn%2)
 assert.ok(!s.end&&s.history.at(-1).every(Number.isFinite))
 }
 }
 assert.deepEqual(city,copy)
 assert.equal(city.history.length,180)
 }
}
console.log('Sandbox, saves and road protection OK')
