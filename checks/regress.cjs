// Regression guards for v72/v73/v74 fixes. Run: node checks/regress.cjs
// Covers the shared production code paths directly:
//   - game.js makeModeState('endless'|'blitz'): turn gates (the v72 endless fix)
//   - game.js vineMask lifecycle + level data integrity (Time Moss, v72)
//   - save.js migrateMatch: pre-v72 checkpoint migration contract (the v73 fix)
//   - wiring: features.js/app.js must keep calling the shared factories
// Pure Node, no DOM. Deterministic via fixed seeds.
'use strict';
const fs=require('fs'),path=require('path');
require('../site/dist/levels.js');
const R=require('../site/dist/game.js');
const RWSave=require('../site/dist/save.js');
const RWLevels=globalThis.RWLevels;
let failed=0;
const check=(name,ok)=>{console.log((ok?'ok   ':'FAIL ')+name);if(!ok)failed++};

const SEED=0x5EED;
const dist=p=>fs.readFileSync(path.join(__dirname,'../site/dist',p),'utf8');

/* ---- 1) Mode state factory: unsatisfiable need keeps won() false, turns resolve ---- */
const runs=[
  ['endless',()=>R.makeModeState('endless',SEED)],
  ['blitz',()=>R.makeModeState('blitz',SEED)]
];
for(const [name,make] of runs){
  const g=make();
  check(name+': factory state has won() false at start',R.won(g)===false);
  let ok=false;
  for(const o of R.options(g)){if(R.turn(g,o.a,o.b)){ok=true;break}}
  check(name+': a legal turn resolves (first viable option taken)',ok);
}
/* Documenting the pre-v72 bug shape: empty need flips won() and freezes turns.
   This asserts engine semantics of won(), independent of any caller. */
{
  const g=R.makeModeState('endless',SEED);
  g.need={};
  check('regression shape: empty need makes won() true (engine semantics)',R.won(g)===true);
}

/* ---- 2) vineMask lifecycle on the four Time Moss levels ---- */
const vineLevels=[52,59,89,93];
for(const id of vineLevels){
  const level=RWLevels[id-1];
  check('level '+id+': level.vines matches vineCount',Array.isArray(level.vines)&&level.vines.length===level.vineCount&&level.vineCount>0);
  const g=R.create(id,SEED+id);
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

/* ---- 4) save.js migrateMatch: serialization round-trip and pre-v72 migration ---- */
{
  const g=R.create(52,SEED);
  const cp=JSON.parse(JSON.stringify({...g,level:g.level.id},(k,v)=>v instanceof Set?[...v]:v));
  check('checkpoint: vineMask serializes to an index array',Array.isArray(cp.vineMask)&&cp.vineMask.length===g.vineMask.size);
  const revived=RWSave.migrateMatch(JSON.parse(JSON.stringify(cp)),RWLevels[cp.level-1]);
  check('checkpoint: migrateMatch round-trips vineMask',revived.vineMask instanceof Set&&revived.vineMask.size===g.vineMask.size&&[...revived.vineMask].every(i=>g.vineMask.has(i)));
  check('checkpoint: migrateMatch round-trips crystalMask',revived.crystalMask instanceof Set&&revived.crystalMask.size===g.crystalMask.size);
  delete cp.vineMask;
  const migrated=RWSave.migrateMatch(JSON.parse(JSON.stringify(cp)),RWLevels[cp.level-1]);
  check('migration: pre-v72 checkpoint rebuilds the identical vineMask',migrated.vineMask instanceof Set&&migrated.vineMask.size===g.vineMask.size&&[...migrated.vineMask].every(i=>g.vineMask.has(i)));
  check('migration: migrateMatch is idempotent',RWSave.migrateMatch(migrated,RWLevels[cp.level-1]).vineMask===migrated.vineMask);
}

/* ---- 5) Wiring: business code must keep using the shared factories ---- */
{
  // 剥注释后按函数体断言，防止“注释假装调用 / 只引用不调用 / 空参调用”绕过接线检查。
  const strip=s=>s.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,'');
  const fnBody=(src,name)=>{
    const i=src.indexOf('function '+name+'(');
    if(i<0)return '';
    let depth=0;const j=src.indexOf('{',i);
    for(let k=j;k<src.length;k++){
      if(src[k]==='{')depth++;
      else if(src[k]==='}'){depth--;if(!depth)return src.slice(j,k+1)}
    }
    return '';
  };
  const feat=strip(dist('features.js')),app=strip(dist('app.js'));
  const runBody=fnBody(feat,'run'),blitzBody=fnBody(feat,'startBlitz');
  check('wiring: features.js run() really calls makeModeState("endless")',runBody.includes("makeModeState('endless')"));
  check('wiring: features.js startBlitz() really calls makeModeState("blitz")',blitzBody.includes("makeModeState('blitz')"));
  check('wiring: features.js no longer hand-rolls an empty need',!/need:\{\}/.test(feat));
  check('wiring: app.js restores via RWSave.migrateMatch(g,g.level) inside if(restored)',
    /if\(restored\)\s*RWSave\.migrateMatch\(\s*\w+(?:\.\w+)?\s*,\s*\w+(?:\.\w+)?\s*\)/.test(app));
  check('wiring: app.js no longer inlines the vineMask rebuild',/new Set\(\(g\.level\.vines/.test(app)===false);
}

if(failed){console.log('regress: '+failed+' FAILED');process.exit(1)}
console.log('Passed mode factories, vineMask lifecycle, level data integrity, migration contract and wiring');
