const {core:C,levels}=require('../site/dist/levels.js');
const R=require('../site/dist/game.js'),assert=require('node:assert/strict');
for (const [kind,tiles,dir] of [
 ['rocket',[1,2,3,4],'h'],['rocket',[2,10,18,26],'v'],['light',[9,10,11,12,13]],
 ['propeller',[0,1,8,9]],['tnt',[2,3,4,11,19]],['tnt',[2,10,18,19,20]]
]){
 const cells=new Array(64).fill(null);tiles.forEach(i=>cells[i]=C.makeCell(0));
 const sp=C.analyze(cells).specials;
 assert.equal(sp.length,1);assert.equal(sp[0].special,kind);
 if(dir)assert.equal(sp[0].dir,dir);
}
const types=['light','propeller','tnt','rocket'];
let pairs=new Set();
for(let a of types)for(let b of types){
 const g=R.create(2,145);
 g.cells[27].special=a;g.cells[28].special=b;
 const res=R.turn(g,27,28);assert(res.label);assert.equal(g.movesLeft,11);
 const cleared=res.waves[0].out.removable;
 if(a==='rocket'&&b==='rocket')assert.equal(cleared.length,15);
 if(a==='light'&&b==='light')assert.equal(cleared.length,64);
 if(a==='tnt'&&b==='tnt')assert.equal(cleared.length,49);
 if(a==='rocket'&&b==='tnt')assert.equal(cleared.length,39);
 assert(!C.analyze(g.cells));assert(R.rewind(g));assert.equal(g.cells[27].special,a);assert.equal(g.cells[28].special,b);assert.equal(g.score,0);
 pairs.add(res.label)
}
assert.equal(pairs.size,10);
for(let seed=1;seed<101;seed++){
 const g=R.create(1,seed);assert(!R.turn(g,7,8));assert(!R.turn(g,0,0));assert.equal(g.movesLeft,11);
 assert(R.turn(g,36,28).waves[0].out.spawns.some(t=>t.special==='rocket'));
 assert(R.rewind(g));assert(!R.rewind(g));assert.equal(g.movesLeft,11);assert.equal(g.need[0],6);
 g.cells[12].cracked=true;const i=g.cells.findIndex(c=>c.cracked);assert(i>=0);R.turn(g,i,i,'hammer');assert.equal(g.freeze,2);
 let {a,b}=R.options(g)[0];R.turn(g,a,b);assert.equal(g.movesLeft,11);
}
for(let mode of ['row','col','shuffle','hammer']){
 const g=R.create(12,18);const oldIce=[...g.crystalMask];
 assert(R.turn(g,19,19,mode));assert(!R.turn(g,19,19,mode));assert.equal(g.movesLeft,g.level.moves);
 if(mode==='shuffle'){assert(!R.rewind(g));assert.equal(g.tools.shuffle,0);continue}
 assert(R.rewind(g));
 assert.deepEqual([...g.crystalMask],oldIce);assert.equal(g.tools[mode],1)
}
console.log('Passed formation, all 10 pairs, invalid swaps, 100 tutorial seeds, freeze, rewind, four tools');
const V=require('../site/dist/powers.js');
function checkEffects(res){
 let f=res.initial;
 for (const wave of res.waves){
  const p=V.plan(wave,f);
  assert(Number.isFinite(p.wait)&&p.wait>0);
  for(const i of [...wave.out.removable,...wave.damaged])assert(Number.isFinite(p.at.get(i)));
  for(const sp of wave.out.spawns){
   assert(sp.sources.length>=4);
   assert.equal(wave.after.cells[sp.landed].special,sp.special);
  }
  f=wave.after;
 }
}
for(const kind of types)for(let n=1;n<=100;n++){
 const g=R.create(n,n*47+11), i=g.cells.findIndex((c,j)=>j>=25&&!c.lockHP&&!c.hole);
 g.cells[i].special=kind;
 if(kind==='rocket')g.cells[i].dir=n%2?'h':'v';
 const seed=g.seed, expected=R.aim(g,i);
 assert.equal(seed,g.seed);
 const res=R.turn(g,i,i),w=res.waves[0];
 assert.deepEqual(new Set(expected),new Set([...w.out.removable,...w.damaged]));
 checkEffects(res);
}
for(const a of types)for(const b of types){
 const g=R.create(2,145);
 g.cells[27].special=a;g.cells[28].special=b;
 checkEffects(R.turn(g,27,28));
}
console.log('Passed 400 power previews and animation timelines for all ordered pairs');
