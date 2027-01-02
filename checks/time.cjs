const assert=require('node:assert/strict');
const L=require('../site/dist/levels.js'),R=require('../site/dist/game.js'),T=require('../site/dist/time.js');
const paths=[[[27,19],[27,35]],[[36,37],[36,35]],[[28,27],[28,29]],[[18,10],[45,46]],[[35,27],[35,43]],[[18,19],[45,53]],[[27,28],[28,29]]];
for(let i=0;i<35;i++){
 const g=T.daily(new Date(2027,0,i+1)),v=g.transform,a=paths[g.daily.day%7].map(pair=>pair.map(i=>{const x=i%8,y=i>>3;return [i,y*8+7-x,(7-y)*8+x,63-i,x*8+y][v]}));
 assert.equal(T.checkDaily(g,R.turn(g,...a[0])),'undo',g.daily.name);
 assert(R.rewind(g));assert.equal(g.movesLeft,1);
 assert.equal(T.checkDaily(g,R.turn(g,...a[1])),'won',g.daily.name);
}
// Finish every guided gesture in order. Round-trip a checkpoint between every input.
const roundtrip=g=>JSON.parse(JSON.stringify(g,(k,v)=>v instanceof Set?[...v]:v),(k,v)=>k==='crystalMask'||k==='vineMask'?new Set(v):v);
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
 if([1,2,4].includes(id)){assert(g.bestEcho>0);assert(g.movesLeft>0);assert(!R.won(g))}
 if(id===6)assert.equal(g.freeze,2);
}
const p={coins:60,stars:{},stats:{},level:1};
T.init(p);
const finish=id=>T.win(p,R.create(id,1),L);
assert(!T.claim(p));assert(!T.send(p,'sand'));
assert.equal(finish(1).stamp,1);assert.equal(p.coins,60);
assert(T.claim(p));assert.equal(p.coins,60+L.levels[0].reward+30);assert(!T.claim(p));
assert.equal(p.post.stamps,1);assert(T.send(p,'double'));assert(!T.send(p,'sand'));
let g=R.create(1);T.deliver(p,g);assert(!g.doubleEcho);
assert.equal(finish(1).stamp,0);T.deliver(p,g);assert(!g.doubleEcho);
finish(2);g=R.create(3);T.deliver(p,g);assert(g.doubleEcho);T.teach(g);
R.turn(g,35,27);R.turn(g,27,27);assert(R.rewind(g));
assert.equal(R.turn(g,27,26).waves.filter(w=>w.replay).length,2);
assert.equal(g.echoTotal,g.bestEcho*2);assert(!g.doubleEcho);
T.win(p,g,L);assert(!p.post.flight);assert(T.claim(p));assert.equal(p.post.stamps,2);
assert(T.send(p,'sand'));g=R.create(4);T.deliver(p,g);T.deliver(p,g);assert.equal(g.sand,4);
assert(T.payDaily(p,22500));assert(!T.payDaily(p,22500));assert(!T.payDaily(p,22499));assert(T.payDaily(p,22501));
console.log('Passed 6 tutorials with saves, rewind footprints, 35 daily boards, claims and both future letters');

// Same swap in either direction must not activate a second footprint.
{
 const s=R.create(1,1);T.teach(s);
 R.turn(s,36,28);assert(R.rewind(s));
 const repeat=R.turn(s,28,36);assert(repeat.repeat&&!repeat.echoed&&!s.echoTotal);
}
for(let age=1;age<=4;age++){
 let s=R.create(31,88);s.sand=6;assert(R.anchor(s));assert(!R.anchor(s));assert.equal(s.sand,4);
 const frozen=roundtrip(s);
 for(let j=0;j<age;j++){const {a,b}=R.options(s)[0];assert(R.turn(s,a,b));s=roundtrip(s)}
 assert.equal(R.recall(s),age<=3);
 if(age<=3){assert.equal(s.movesLeft,frozen.movesLeft);assert.equal(s.sand,4);assert.deepEqual(s.cells,frozen.cells);assert.deepEqual(s.marks,frozen.marks);assert(!s.anchor)}
}
{
 const s=R.create(6,124);s.sand=6;assert(R.stasis(s));assert.equal(s.sand,3);
 assert(!R.turn(s,7,8));assert.equal(s.freeze,2);
 for(let j=0;j<2;j++){const {a,b}=R.options(s)[0];R.turn(s,a,b);assert.equal(s.movesLeft,s.level.moves);assert(!R.rewind(s))}
 assert.equal(s.freeze,0)
}
for(const level of L.levels){
 assert(Number.isFinite(level.difficulty)&&level.difficulty>=0&&level.difficulty<=100);
 const s=R.create(level.id,1847);
 assert(level.name&&s.cells.length===64&&L.core.hasMove(s.cells));
 assert(level.marks.every(m=>Number.isInteger(m.i)&&!s.cells[m.i].hole));
 if(level.marks.some(m=>m.kind==='past')){
   const i=level.boosts[0].i,delta={classic:8,cross:1,reverse:-8,split:8}[level.route];
   assert(R.turn(s,i,i-delta));assert(!s.synced);
   assert(R.rewind(s));if(level.route==='split'){
     const j=level.boosts.find(b=>b.dir==='v'&&b.i%8===level.marks.find(m=>m.kind==='now').i%8).i;
     assert(R.turn(s,j,j))
   }else assert(R.turn(s,i,i+delta));assert(s.synced,'clocks '+level.id)
 }
}
{
 const s=R.create(11,46),i=s.level.boosts[0].i;R.turn(s,i,i-8);
 assert(s.marks.some(m=>m.kind==='rift'));assert(R.rewind(s));R.turn(s,i,i+8);
 assert(!s.marks.some(m=>m.kind==='rift'))
}
for(const gift of Object.keys(T.gifts)){
 const profile={stats:{},level:81,stars:{1:3,2:3,3:3,4:3}};T.init(profile);
 profile.post.stamps=5;assert(T.send(profile,gift,81));profile.stats.wins+=3;
 const wrong=R.create(80);T.deliver(profile,wrong);assert(!wrong.delivery);
 const s=R.create(81);T.deliver(profile,s);assert.equal(s.delivery,gift);
 if(gift==='fire'||gift==='box')assert(s.cells.some((c,j)=>c.special===(gift==='box'?'light':'rocket')&&s.cells[j+1]?.special==='tnt'));
 for(let i=0;i<5;i++){assert(T.repair(profile,1,i));assert(!T.repair(profile,1,i))}
 assert.equal(T.available(profile),0);assert(!T.repair(profile,2,1))
}
console.log('Checked 100 layouts, clock pairs, rift, repeat suppression, stasis, anchor expiry, six addressed gifts and restoration');
