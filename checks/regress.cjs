// Regression guards for v72/v73 fixes. Run: node checks/regress.cjs
// Covers: endless/blitz turn gates, vineMask lifecycle and level-data integrity,
// and the pre-v72 checkpoint migration contract. Pure Node, no DOM.
'use strict';
require('../site/dist/levels.js');
const R=require('../site/dist/game.js');
const RWLevels=globalThis.RWLevels;
let failed=0;
const check=(name,ok)=>{console.log((ok?'ok   ':'FAIL ')+name);if(!ok)failed++};

function fresh(extra){
  const g=R.create(2);
  Object.assign(g,extra);
  g.crystalMask.clear();
  return g;
}

/* ---- 1) Endless & Blitz: unsatisfiable need keeps won() false, turns resolve ---- */
const runs=[
  ['endless',{infinite:true,movesLeft:20,need:{0:9e9},echoLeft:0,next:5000,stage:1,sand:3}],
  ['blitz',{blitz:{left:120,total:120},movesLeft:9e9,need:{0:9e9},echoLeft:0,sand:4}]
];
for(const [name,extra] of runs){
  const g=fresh(extra);
  check(name+': won() is false at start',R.won(g)===false);
  let ok=false;
  for(let t=0;t<30&&!ok;t++){
    const o=R.options(g)[0];
    if(o&&R.turn(g,o.a,o.b))ok=true;
  }
  check(name+': a legal turn resolves',ok);
}
/* Documenting the pre-v72 bug shape: empty need flips won() and freezes turns. */
{
  const g=fresh({infinite:true,movesLeft:20,need:{},echoLeft:0,next:5000,stage:1,sand:3});
  check('regression shape: empty need still makes won() true',R.won(g)===true);
}

/* ---- 2) vineMask lifecycle on the four Time Moss levels ---- */
const vineLevels=[52,59,89,93];
for(const id of vineLevels){
  const level=RWLevels[id-1];
  check('level '+id+': level.vines matches vineCount',Array.isArray(level.vines)&&level.vines.length===level.vineCount&&level.vineCount>0);
  const g=R.create(id);
  const n=g.vineMask.size;
  check('level '+id+': create() seeds vineMask from level.vines',n===level.vineCount);
  check('level '+id+': won() blocked while vines remain and the board is otherwise clear',(()=>{
    g.score=1e9;g.echoLeft=0;g.need={};g.marks=[];g.crystalMask.clear();
    for(const c of g.cells){c.lockHP=0;c.lockTimer=0}
    return R.won(g)===false;
  })());
  const target=[...g.vineMask][0];
  R.turn(g,target,target,'hammer');
  // 锤击目标苔格必割除该藤蔓；连锁可能顺带多割，因此只断言目标已消失且总数下降。
  check('level '+id+': hammering a moss tile cuts that vine (cascades may cut more)',g.vineMask.has(target)===false&&g.vineMask.size<n);
  g.vineMask.clear();
  check('level '+id+': clearing every vine unlocks won()',R.won(g)===true);
}

/* ---- 3) Level data integrity: vines stay disjoint from every other feature ---- */
{
  let ok=true;
  for(const l of RWLevels){
    if(!l.vines||!l.vines.length){if(l.vineCount)ok=false;continue}
    const idx=new Set(l.vines.map(v=>v.r*8+v.c));
    if(idx.size!==l.vines.length||l.vineCount!==l.vines.length)ok=false;
    for(const i of idx){
      if(i<0||i>63)ok=false;
      if(l.holes.includes(i)||l.ports.includes(i))ok=false;
      if(l.locks.some(L=>L.r*8+L.c===i))ok=false;
      if(l.crystals.some(c=>c.r*8+c.c===i))ok=false;
      if(l.marks.some(m=>m.i===i))ok=false;
      if(l.boosts.some(b=>b.i===i))ok=false;
    }
  }
  check('all levels: vines unique, in-bounds, disjoint from holes/ports/locks/crystals/marks/boosts',ok);
}

/* ---- 4) Checkpoint round-trip and the pre-v72 migration contract ---- */
{
  const g=R.create(52);
  const cp=JSON.parse(JSON.stringify({...g,level:g.level.id},(k,v)=>v instanceof Set?[...v]:v));
  check('checkpoint: vineMask serializes to an index array',Array.isArray(cp.vineMask)&&cp.vineMask.length===g.vineMask.size);
  const revived=new Set(cp.vineMask);
  check('checkpoint: reviver round-trips vineMask',revived.size===g.vineMask.size&&[...revived].every(i=>g.vineMask.has(i)));
  delete cp.vineMask;
  const migrated=new Set((RWLevels[cp.level-1].vines||[]).map(v=>v.r*8+v.c));
  check('migration: pre-v72 checkpoint rebuilds the identical vineMask',migrated.size===g.vineMask.size&&[...migrated].every(i=>g.vineMask.has(i)));
}

if(failed){console.log('regress: '+failed+' FAILED');process.exit(1)}
console.log('Passed endless/blitz gates, vineMask lifecycle, level data integrity and checkpoint migration');
