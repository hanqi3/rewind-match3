// Synchronous turn resolution, shared by the app, the browser and balance tests.
(function(root){
'use strict';
const C=root.RWCore, L=root.RWLevels;
const adjacent=(a,b)=>Math.abs(a%8-b%8)+Math.abs((a>>3)-(b>>3))===1;
function random(g){
  g.seed=(Math.imul(1664525,g.seed)+1013904223)>>>0;
  return g.seed/4294967296;
}
const flip=(arr,a,b)=>{[arr[a],arr[b]]=[arr[b],arr[a]]};
function create(id,seed=Date.now()){
  const level=L[id-1];
  const g={level,seed,need:{...level.need},score:0,sand:level.sand,movesLeft:level.moves,
    crystalMask:new Set(level.crystals.map(p=>p.r*8+p.c)),vineMask:new Set((level.vines||[]).map(p=>p.r*8+p.c)),stats:{maxChain:0},tools:{...level.tools,hammer:1},
    revision:80,regrowth:{},anchorDone:!level.anchorGoal,schema:6,marks:level.marks.map(m=>({...m})),beats:0,bestEcho:0,toolsUsed:0,rewinds:0,freeze:0,echoLeft:level.echoGoal,echo:null,refill:0,echoTotal:0};
  g.cells=C.generateCells(level,()=>random(g));
  for(const {i,kind,dir} of level.boosts)Object.assign(g.cells[i],{special:kind,dir});
  // Leave a horizontal four in reach of the first swipe.
  if(id===1){
    do {
      g.cells=C.generateCells(level,()=>random(g));
      [26,27,29,36].forEach(i=>g.cells[i].type=0);g.cells[28].type=1;
      flip(g.cells,28,36);const info=C.analyze(g.cells,28);flip(g.cells,28,36);
      if(info?.specials.some(p=>p.idx===28&&p.special==='rocket')&&!C.analyze(g.cells))break;
    }while(true)
  }
  return g;
}
function active(g){return g.revision>=80&&!g.practice&&!g.study&&!g.daily&&!g.blitz&&!g.infinite}
function canUndo(g){return !!(g.previous&&!g.freeze&&(active(g)?g.previous.sand:g.sand)>0)}
function range8(g,k){
 const cross=g.pal===1, out=[];
 for(let i=0;i<64;i++){
  const x=Math.abs(i%8-k%8),y=Math.abs((i>>3)-(k>>3));
  if(!g.cells[i].hole&&(cross?(!x||!y)&&x+y<=2:x<=1&&y<=1))out.push(i)
 }
 return out
}
function alter(g,mode){
 if(!active(g)||!g.echo||g.altered||g.lesson!=null)return false;
 if(mode==='wait'&&(g.pal===3||g.delayGift)&&g.movesLeft>1){
  g.waiting=true;if(g.pal!==3)g.delayGift=false
 }else{
  const d=Number(mode),mirror=mode==='mirror';
  if(mirror?g.pal!==4:g.pal!==2||g.shifted||![1,-1,8,-8].includes(d))return false;
  const map=i=>mirror?(i^7):i+d;
  const inside=i=>map(i)>=0&&map(i)<64&&(mirror||adjacent(i,map(i)))&&!g.cells[map(i)].hole;
  const next=g.echo.filter(inside).map(map);
  if(!next.length)return false;
  g.echo=next;
  if(g.shade)g.shade=inside(g.shade.i)?{...g.shade,i:map(g.shade.i)}:null;
  if(!mirror)g.shifted=true;
 }
 g.altered=true;return true
}
function forecast(g){
 const candidates=options(g).flatMap(m=>m.hits||[]).filter(i=>C.isColor(g.cells[i])&&!g.crystalMask.has(i));
 const list=[...new Set(candidates)];
 g.foe={left:3,tiles:list.slice(0,2),waves:0}
}
function bossTurn(g,hits,echoed){
 const f=g.foe;if(!f||!f.tiles.length||won(g))return '';
 const count=f.tiles.length;
 f.tiles=f.tiles.filter(i=>!hits.has(i));
 if(!f.tiles.length){g.foe=null;return echoed&&count>1?'counter':'block'}
 if(--f.left)return '';
 for(const i of f.tiles)g.crystalMask.add(i);
 g.foe=null;return 'ice'
}
// Pure preview. A short-lived copy keeps the original seed, lock timers and masks intact.
function preview(g,a,b){
 if(!g.echo||g.waiting||!active(g))return null;
 const c={...g,...snapshot(g),anchor:g.anchor?{...g.anchor}:null,stats:{...g.stats}};
 return turn(c,a,b,null,false,true)
}

function snapshot(g){
 const {score,movesLeft,refill,sand,seed,freeze,echoLeft,echoTotal,rewinds,bestEcho,synced,beats,doubleEcho,toolsUsed,freeAnchor}=g;
 return {shifted:g.shifted,delayGift:g.delayGift,bursts:g.bursts,foe:g.foe?{...g.foe,tiles:[...g.foe.tiles]}:null,regrowth:{...g.regrowth},anchorDone:g.anchorDone,score,movesLeft,refill,sand,seed,freeze,echoLeft,echoTotal,rewinds,bestEcho,synced,beats,doubleEcho,toolsUsed,freeAnchor,
  marks:g.marks.map(m=>({...m})),need:{...g.need},cells:g.cells.map(c=>({...c})),crystalMask:new Set(g.crystalMask),vineMask:new Set(g.vineMask||[]),tools:{...g.tools}};
}
function anchor(g){
 if(g.anchor||g.freeze||g.echo||(!g.freeAnchor&&g.sand<2)||!g.movesLeft)return false;
 if(!g.freeAnchor)g.sand-=2;
 g.freeAnchor=false;g.previous=g.record=null;
 g.anchor={state:snapshot(g),age:0};return true
}
function recall(g){
 if(!g.anchor?.age)return false;
 g.waiting=g.altered=false;
 const age=g.anchor.age;
 Object.assign(g,g.anchor.state,{previous:null,anchor:null,record:null,echo:null,lastKey:null,shade:null});if(age>=2)g.anchorDone=true;return true
}
function stasis(g){
 if(g.sand<3||g.freeze||!g.movesLeft||g.echo)return false;
 g.sand-=3;g.freeze=2;g.previous=g.record=null;return true;
}
const key=(a,b,t)=>t?t+':'+(t==='row'?a>>3:t==='col'?a%8:a):Math.min(a,b)+'/'+Math.max(a,b);
function rewind(g){
 if(!canUndo(g))return false;
 const sand=(active(g)?g.previous.sand:g.sand)-1,echo=g.record?.length?[...g.record]:null;
 const age=g.previous.anchorAge;
 g.shade=echo?g.trace:null;g.trace=null;
 Object.assign(g,g.previous,{previous:null,sand,echo,record:null});
 if(g.anchor)g.anchor.age=age;
 g.waiting=g.altered=false;g.rewinds++;
 return true;
}
function tickMarks(g,removed,echo,first){
 const hits=new Set(removed),pair=g.marks.find(m=>m.kind==='past'),now=g.marks.find(m=>m.kind==='now');
 if(first&&now&&g.echo?.includes(pair.i)&&hits.has(now.i)&&(!g.level.paradox||(!g.echo.includes(now.i)&&!hits.has(pair.i)))){
  pair.hp=now.hp=0;g.synced=true;
 }
 for(const m of g.marks){
  if(!hits.has(m.i))continue;
  if(m.kind==='rift'&&echo)m.hp=0;
  if(m.kind==='seal'&&((!echo&&m.hp===2)||(echo&&m.hp===1)))m.hp--;
  if(m.kind==='pump')m.hp--;
 }
 g.marks=g.marks.filter(m=>m.hp>0);
}
const locks=g=>g.cells.filter(c=>c.lockHP>0).length;
const won=g=>g.anchorDone!==false&&!g.marks.length&&!g.echoLeft&&g.score>=g.level.target&&!locks(g)&&!g.crystalMask.size&&!(g.vineMask&&g.vineMask.size)&&!Object.values(g.need).some(Boolean);
function shuffle(g){
  const slots=g.cells.map((c,i)=>C.isColor(c)?i:-1).filter(i=>i>=0);
  for(let n=0;n<160;n++){
    for(let i=slots.length-1;i>0;i--) flip(g.cells,slots[i],slots[Math.floor(random(g)*(i+1))]);
    if(!C.analyze(g.cells)&&C.hasMove(g.cells))return;
  }
  // Highly skewed colors can make a permutation impossible.
  const fresh=C.generateCells({locks:g.cells.flatMap((c,i)=>c.lockHP?[{r:i>>3,c:i%8,hp:1}]:[])},()=>random(g));
  slots.forEach(i=>g.cells[i].type=fresh[i].type);
}
function options(g){
  const cells=g.cells,results=[];
  cells.forEach((c,a)=>{
    if(!c||c.hole||c.lockHP)return;
    if(c.special){
      results.push({a,b:a,value:35,hits:aim(g,a)});
      for(const b of [a-1,a+1,a-8,a+8]){
        if(!adjacent(a,b)||!C.isColor(cells[b]))continue;
        flip(cells,a,b);
        const q=C.expandBlast(g,[b],{lightColor:cells[a].type},()=>.45);
        results.push({a,b,value:28,hits:[...q.toClear]});flip(cells,a,b)
      }
    }
    for(const b of [a+1,a+8]){
      const d=cells[b];if(!d||d.hole||d.lockHP||!adjacent(a,b))continue;
      if(c.special&&d.special){results.push({a,b,value:100});continue}
      if(c.special||d.special)continue;
      if(c.type===d.type)continue;
      flip(cells,a,b);const info=C.analyze(cells,b);
      if(info){
        let value=info.all.size+info.specials.length*26;
        for(const i of info.all){
          if(g.need[cells[i].type])value+=2;
          if(g.crystalMask.has(i))value+=16;
          if(g.vineMask instanceof Set&&g.vineMask.has(i))value+=8;
          for(const j of [i+1,i-1,i+8,i-8])if(cells[j]?.lockHP&&adjacent(i,j))value+=6;
        }
        results.push({a,b,value,hits:[...info.all]});
      }
      flip(cells,a,b);
    }
  });
  for(const m of results){
    if(g.story&&g.echo&&!g.waiting&&m.hits?.some(i=>g.echo.includes(i)))m.value+=24;
    if(g.echo&&key(m.a,m.b)===g.lastKey)m.value-=500;
    for(const i of m.hits||[]){
      if(g.crystalMask.has(i))m.value+=9;
      if(g.vineMask instanceof Set&&g.vineMask.has(i))m.value+=8;
      for(const target of g.marks)if(i===target.i){
        if(target.kind==='now'&&g.echo?.includes(g.marks.find(o=>o.kind==='past')?.i))m.value+=600;
        else if(!g.echo&&['rift','past'].includes(target.kind)||target.kind==='pump'||target.kind==='seal')m.value+=125;
      }
    }
  }
  if(g.level.paradox){
    const a=g.marks.find(m=>m.kind==='past'),b=g.marks.find(m=>m.kind==='now');
    if(a&&b)for(const m of results)if(m.hits?.includes(a.i)&&m.hits.includes(b.i))m.value-=900
  }
  return results.sort((a,b)=>b.value-a.value);
}
// Each frame keeps cell identity. The renderer animates only actual displacements.
function frame(g){
  return {anchorDone:g.anchorDone,marks:g.marks.map(m=>({...m})),echo:g.echo,echoLeft:g.echoLeft,cells:g.cells.map(c=>c.lockHP?{...c}:c),ice:[...g.crystalMask],vines:[...(g.vineMask||[])],need:{...g.need},locks:locks(g),score:g.score,movesLeft:g.movesLeft,sand:g.sand};
}
function turn(g,a,b=a,tool=null,animate=true,peek=false){
  const cells=g.cells,ca=cells[a],cb=cells[b],rand=()=>random(g);
  if(!ca||!cb||ca.hole||cb.hole||won(g)||(!g.movesLeft&&!g.freeze&&!tool))return;
  const snap=snapshot(g), waves=[],frozen=g.freeze>0;
  let info=null,seeds=[],opts={},label=null,freeze=false;
  if(tool){
    if(!g.tools[tool])return;
    g.tools[tool]--;
    if(tool==='shuffle')shuffle(g);
    else if(tool==='hammer')seeds=[a];
    else {
      const dir=tool==='row'?'h':'v';
      seeds=Array.from({length:8},(_,k)=>dir==='h'?a-a%8+k:a%8+8*k);
      opts.fx=[{idx:a,kind:'rocket',dir}];
    }
  }else{
    if(ca.lockHP||cb.lockHP)return;
    if(a===b){
      if(!ca.special)return;
      seeds=[a];
    }else{
      if(!adjacent(a,b))return;
      flip(cells,a,b);
      if(ca.special&&cb.special){
        label=C.comboPlan(g,a,b,rand);seeds=label.seeds;opts=label.opts;
      }else if(ca.special||cb.special){
        seeds=[ca.special?b:a];opts.lightColor=(ca.special?cb:ca).type;
      }else{
        info=C.analyze(cells,b);
        if(!info){flip(cells,a,b);return}
      }
    }
    if(!frozen)g.movesLeft--;
  }
  const held=g.waiting?g.echo:null,oldShade=g.shade;
  const action=key(a,b,tool),repeat=!held&&!!g.echo&&action===g.lastKey;
  const hadEcho=!!g.echo,playback=repeat||held?null:g.echo;
  g.lastKey=action;if(repeat||held)g.echo=null;
  if(tool)g.toolsUsed++;
  if(!tool){g.beats++;if(frozen)g.freeze--}
  snap.anchorAge=g.anchor?.age||0;
  if(g.anchor&&++g.anchor.age>3)g.anchor=null;
  let totalMade=0,clears=0;
  const born=[];
  // An echo cannot re-record itself. Invalid moves leave a pending echo intact.
  g.previous=frozen||hadEcho||tool==='shuffle'?null:snap;
  g.record=null;
  let replays=playback?(g.doubleEcho?2:1):0;
  if(playback)g.doubleEcho=false;
  g.trace=null;
  const shadow=playback&&g.shade;
  g.shade=null;
  let resonance=false,burst=null;const contact=new Set();
  const initial=animate?frame(g):null;
  let chain=0,expired=[],ticked=!!tool||frozen;
  while(true){
    let echoWave=false;
    if(!info&&!seeds.length&&replays>0){
      echoWave=true;seeds=playback;replays--;
      g.echo=replays?playback:null;
    }
    if(!info&&!seeds.length){
      if(ticked)break;
      ticked=true;expired=C.tickTimedLocks(g);
      info=C.analyze(cells);
      if(!info)break;
    }
    let res=C.expandBlast(g,info?[...info.clearSet]:seeds,opts,rand);
    if(!chain&&g.previous&&!g.daily&&!g.study&&g.level.id>=4){
      const i=[...res.activated].find(i=>cells[i]?.special);
      if(i!=null)g.trace={i,kind:cells[i].special,dir:cells[i].dir}
    }
    if(!chain&&shadow&&!label&&res.toClear.has(shadow.i)){
      const j=[...res.activated].find(i=>i!==shadow.i&&cells[i]?.special);
      if(j!=null){
        const k=shadow.i,old=cells[k];
        cells[k]={...old,special:shadow.kind,dir:shadow.dir};
        label=C.comboPlan(g,k,j,rand);
        res=C.expandBlast(g,[...res.toClear,...label.seeds],label.opts,rand);
        cells[k]=old;resonance=true;
      }
    }
    if(!chain&&g.story&&active(g)&&playback&&!tool&&!resonance&&g.level.id>1){
      const dist=i=>Math.abs(i%8-b%8)+Math.abs((i>>3)-(b>>3));
      const k=playback.filter(i=>res.toClear.has(i)).sort((i,j)=>dist(i)-dist(j)||i-j)[0];
      if(k!=null){
        burst={i:k,tiles:range8(g,k)};
        if(!peek){
          g.bursts=(g.bursts||0)+1;
          // The first wave has already fired its specials. Do not reroll their targets.
          const extra=C.expandBlast(g,burst.tiles,{merged:[...res.activated]},rand);
          for(const i of extra.toClear)res.toClear.add(i);
          for(const i of extra.activated)res.activated.add(i);
          for(const [i,d] of extra.lockDamage)res.lockDamage.set(i,Math.max(d,res.lockDamage.get(i)||0));
          res.effects.push(...extra.effects)
        }
      }
    }
    if(peek)return {burst,resonance,repeat};
    if([...res.toClear].some(i=>cells[i].cracked))freeze=true;
    const out=C.applyWave(g,info,res,++chain,chain===1?label:null,rand);
    if(active(g)){
      const previous=g.sand-out.sandGain;
      g.sand=Math.min(g.sand,snap.sand+2);
      out.sandGain=g.sand-previous;
      if(g.foe)for(const i of out.removable)contact.add(i)
    }
    if(chain===1&&g.previous)g.record=out.removable;
    totalMade+=out.spawns.length;clears+=out.removable.length;
    for(const sp of out.spawns)born.push(sp.special);
    tickMarks(g,out.removable,echoWave,chain===1);
    for(const i of out.removable){
      if(g.vineMask?.delete(i)&&g.revision>=79&&!echoWave&&!tool&&!res.activated.size)g.regrowth[i]=g.beats+3;
      if(echoWave||tool||res.activated.size)delete g.regrowth?.[i]
    }
    if(echoWave){
      g.bestEcho=Math.max(g.bestEcho||0,playback.length);
      g.echoLeft=Math.max(0,(g.echoLeft||0)-playback.length);
      g.echoTotal=(g.echoTotal||0)+playback.length;
    }
    if(animate)waves.push({replay:echoWave?playback:null,out,effects:res.effects,after:frame(g),chain,damaged:[...res.lockDamage.keys()]});
    info=C.analyze(cells);seeds=[];opts={};
    if(chain>100)throw Error('Cascade limit');
  }
  // Recover even on boards with no four-of-a-kind. No credit for a shuffle.
  for(const [i,n] of Object.entries(g.regrowth||{}))if(g.beats>=n){g.vineMask.add(+i);delete g.regrowth[i]}
  if(g.blitz&&playback)g.score+=Math.round((g.score-snap.score)*.5);
  if(g.sand)g.refill=0;
  else if(!tool && (g.refill=(g.refill||0)+1)>=3){g.sand=1;g.refill=0}
  if(freeze&&!g.daily)g.freeze=Math.max(2,g.freeze);
  if(!tool&&g.beats%3===0)for(const m of g.marks)if(m.kind==='pump')m.hp=Math.min(2,m.hp+1);
  if(frozen||g.freeze){g.previous=null;g.record=null}
  if(held){g.waiting=false;g.echo=held;g.shade=oldShade;g.lastKey=null}
  const attack=tool?'':bossTurn(g,contact,playback);
  const shuffled=!won(g)&&!C.hasMove(cells);
  if(shuffled){
    shuffle(g);
    if(g.echo){g.echo=g.shade=null;g.sand=Math.min(6,g.sand+1)}
  }
  return {attack,burst,resonance,waves,initial,repeat,clears,totalMade,born,echoed:playback?.length||0,expired,shuffled,freeze,label:label?.title,chain};
}
// Resolve only the first blast on a private random stream. A preview must never spend a move.
function aim(g,i){
  if(!g.cells[i]?.special)return [];
  const copy={...g};
  const hit=C.expandBlast(copy,[i],{},()=>random(copy));
  return [...hit.toClear,...hit.lockDamage.keys()];
}

// 无尽/竞速共用一个状态工厂：need 用不可满足的有限大数，保证 won() 恒为 false。
// features.js 的 run()/startBlitz() 与 checks/regress.cjs 共同调用，避免状态定义漂移。
function makeModeState(kind,seed=Date.now()){
  const g=create(2,seed);
  if(kind==='endless')Object.assign(g,{infinite:true,movesLeft:20,need:{0:9e9},echoLeft:0,next:5000,stage:1,sand:3});
  else if(kind==='blitz')Object.assign(g,{blitz:{left:120,total:120},movesLeft:9e9,need:{0:9e9},echoLeft:0,sand:4,score:0});
  g.crystalMask.clear();
  return g;
}
root.Rewind={preview,canUndo,range8,alter,forecast,anchor,recall,stasis,key,aim,create,turn,options,won,locks,rewind,adjacent,frame,random,makeModeState};
if(typeof module!=='undefined')module.exports=root.Rewind;
})(globalThis);
