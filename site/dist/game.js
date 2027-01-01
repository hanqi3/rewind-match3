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
    crystalMask:new Set(level.crystals.map(p=>p.r*8+p.c)),stats:{maxChain:0},tools:{...level.tools,hammer:1},
    rewinds:0,freeze:0,echoLeft:level.echoGoal,echo:null,refill:0,echoTotal:0};
  g.cells=C.generateCells(level,()=>random(g));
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
function snapshot(g){
  return {refill:g.refill,score:g.score,movesLeft:g.movesLeft,need:{...g.need},sand:g.sand,seed:g.seed,
    cells:g.cells.map(c=>({...c})),crystalMask:new Set(g.crystalMask),tools:{...g.tools}};
}
function rewind(g){
  if(!g.previous||!g.sand||g.freeze>0)return false;
  const sand=Math.min(g.sand-1,g.previous.sand);
  // Only the first wave is recorded. The second timeline keeps coordinates, never object references.
  g.echo=g.record?.length?[...g.record]:null;
  g.record=null;
  Object.assign(g,g.previous,{previous:null,sand});
  const cracks=g.cells.filter(C.isColor);
  for(let k=0;k<Math.min(3,++g.rewinds)&&cracks.length;k++)
    cracks.splice(Math.floor(random(g)*cracks.length),1)[0].cracked=true;
  return true;
}
const locks=g=>g.cells.filter(c=>c.lockHP>0).length;
const won=g=>!g.echoLeft&&g.score>=g.level.target&&!locks(g)&&!g.crystalMask.size&&!Object.values(g.need).some(Boolean);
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
    if(!c||c.lockHP)return;
    if(c.special) results.push({a,b:a,value:35});
    for(const b of [a+1,a+8]){
      const d=cells[b];if(!d||d.lockHP||!adjacent(a,b))continue;
      if(c.special&&d.special){results.push({a,b,value:100});continue}
      if(c.special||d.special)continue;
      if(c.type===d.type)continue;
      flip(cells,a,b);const info=C.analyze(cells,b);
      if(info){
        let value=info.all.size+info.specials.length*26;
        for(const i of info.all){
          if(g.need[cells[i].type])value+=2;
          if(g.crystalMask.has(i))value+=16;
          for(const j of [i+1,i-1,i+8,i-8])if(cells[j]?.lockHP&&adjacent(i,j))value+=6;
        }
        results.push({a,b,value});
      }
      flip(cells,a,b);
    }
  });
  return results.sort((a,b)=>b.value-a.value);
}
// Each frame keeps cell identity. The renderer animates only actual displacements.
function frame(g){
  return {echo:g.echo,echoLeft:g.echoLeft,cells:[...g.cells],ice:[...g.crystalMask],need:{...g.need},locks:locks(g),score:g.score,movesLeft:g.movesLeft,sand:g.sand};
}
function turn(g,a,b=a,tool=null,animate=true){
  const cells=g.cells,ca=cells[a],cb=cells[b],rand=()=>random(g);
  if(!ca||!cb||won(g)||(!g.movesLeft&&!g.freeze&&!tool))return;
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
  const playback=g.echo;
  // An echo cannot re-record itself. Invalid moves leave a pending echo intact.
  g.previous=frozen||playback?null:snap;
  g.record=null;
  let replays=playback?(g.doubleEcho?2:1):0;
  if(playback)g.doubleEcho=false;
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
    const res=C.expandBlast(g,info?[...info.clearSet]:seeds,opts,rand);
    if([...res.toClear].some(i=>cells[i].cracked))freeze=true;
    const out=C.applyWave(g,info,res,++chain,chain===1?label:null,rand);
    if(chain===1&&g.previous)g.record=out.removable;
    if(echoWave){
      g.echoLeft=Math.max(0,(g.echoLeft||0)-playback.length);
      g.echoTotal=(g.echoTotal||0)+playback.length;
    }
    if(animate)waves.push({replay:echoWave?playback:null,out,effects:res.effects,after:frame(g),chain,damaged:[...res.lockDamage.keys()]});
    info=C.analyze(cells);seeds=[];opts={};
    if(chain>100)throw Error('Cascade limit');
  }
  // Recover even on boards with no four-of-a-kind. No credit for a shuffle.
  if(g.sand)g.refill=0;
  else if(!tool && (g.refill=(g.refill||0)+1)>=3){g.sand=1;g.refill=0}
  if(freeze)g.freeze=3000;
  const shuffled=!won(g)&&!C.hasMove(cells);
  if(shuffled)shuffle(g);
  return {waves,initial,expired,shuffled,freeze,label:label?.title,chain};
}
// Resolve only the first blast on a private random stream. A preview must never spend a move.
function aim(g,i){
  if(!g.cells[i]?.special)return [];
  const copy={...g};
  const hit=C.expandBlast(copy,[i],{},()=>random(copy));
  return [...hit.toClear,...hit.lockDamage.keys()];
}
root.Rewind={aim,create,turn,options,won,locks,rewind,adjacent,frame,random};
if(typeof module!=='undefined')module.exports=root.Rewind;
})(globalThis);
