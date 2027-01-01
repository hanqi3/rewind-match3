const assert=require('node:assert/strict');
const L=require('../site/dist/levels.js'),R=require('../site/dist/game.js'),T=require('../site/dist/time.js');
const paths=[[[27,19],[27,35]],[[36,37],[36,35]],[[28,27],[28,29]],[[18,10],[45,46]],[[35,27],[35,43]],[[18,19],[45,53]],[[27,28],[28,29]]];
for(let i=0;i<28;i++){
 const g=T.daily(new Date(2027,0,i+1)),a=paths[g.daily.day%7];
 assert.equal(T.checkDaily(g,R.turn(g,...a[0])),'undo',g.daily.name);
 assert(R.rewind(g));assert.equal(g.movesLeft,1);
 assert.equal(T.checkDaily(g,R.turn(g,...a[1])),'won',g.daily.name);
}
// Finish every guided gesture in order. Round-trip a checkpoint between every input.
const roundtrip=g=>JSON.parse(JSON.stringify(g,(k,v)=>v instanceof Set?[...v]:v),(k,v)=>k==='crystalMask'?new Set(v):v);
for(let id=1;id<=6;id++){
 let g=R.create(id,1);T.teach(g);assert(!L.core.analyze(g.cells));
 while(T.step(g)){
   const [a,b]=T.step(g);
   assert(T.accept(g,a,b));assert(!T.accept(g,55,63));
   if(a==='undo'){
     const {sand,record,movesLeft}=g;
     assert(R.rewind(g));assert.equal(g.movesLeft,movesLeft+1);
     assert.equal(g.sand,sand-1);assert.deepEqual(g.echo,record);
     assert(!R.turn(g,7,8));assert.deepEqual(g.echo,record);
   }else{
     const old=g.echo;
     const res=R.turn(g,a,b);assert(res);
     if(old){
       assert.equal(g.echo,null);assert(!R.rewind(g));
       const echo=res.waves.find(w=>w.replay);
       assert.deepEqual(old,echo.replay);assert(old.every(i=>echo.out.removable.includes(i)));
       assert.equal(g.echoLeft,0);
     }
   }
   T.advance(g);g=roundtrip(g);
 }
 if([1,2,4].includes(id))assert(R.won(g));
 if(id===6)assert.equal(g.freeze,3000);
}
const p={coins:60,stars:{},stats:{},level:1};
T.init(p);
const finish=id=>T.win(p,R.create(id,1),L);
assert(!T.claim(p));assert(!T.send(p,'sand'));
assert.equal(finish(1).stamp,1);assert.equal(p.coins,60);
assert(T.claim(p));assert.equal(p.coins,180);assert(!T.claim(p));
assert.equal(p.post.stamps,1);assert(T.send(p,'double'));assert(!T.send(p,'sand'));
let g=R.create(1);T.deliver(p,g);assert(!g.doubleEcho);
assert.equal(finish(1).stamp,0);T.deliver(p,g);assert(!g.doubleEcho);
finish(2);g=R.create(3);T.deliver(p,g);assert(g.doubleEcho);T.teach(g);
R.turn(g,35,27);R.turn(g,27,27);assert(R.rewind(g));
assert.equal(R.turn(g,27,27).waves.filter(w=>w.replay).length,2);
assert.equal(g.echoTotal,20);assert(!g.doubleEcho);
T.win(p,g,L);assert(!p.post.flight);assert(T.claim(p));assert.equal(p.post.stamps,2);
assert(T.send(p,'sand'));g=R.create(4);T.deliver(p,g);T.deliver(p,g);assert.equal(g.sand,5);
assert(T.payDaily(p,22500));assert(!T.payDaily(p,22500));assert(!T.payDaily(p,22499));assert(T.payDaily(p,22501));
console.log('Passed 6 tutorials with saves, rewind footprints, 28 daily boards, claims and both future letters');
