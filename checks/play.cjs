const assert=require('node:assert/strict');
const dir=process.env.WEB||__dirname+'/../site/dist/';
const {levels,core:C}=require(dir+'levels'),R=require(dir+'game'),T=require(dir+'time');
const runs=Number(process.argv[2]||12);
for(const l of levels){
  let wins=0,steps=0,echo=0,goals=0;
  for(let seed=0;seed<runs;seed++){
    const g=R.create(l.id,13+seed*999);
    if(l.id<=6)T.teach(g);
    let n=0,s=seed+131,rand=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
    while((g.movesLeft||g.freeze||g.previous&&g.sand)&&!R.won(g)&&n++<90){
      assert(!C.analyze(g.cells));assert(C.hasMove(g.cells));
      if(g.anchorDone===false){
        if(!g.anchor)R.anchor(g);
        if(g.anchor?.age===2){R.recall(g);continue}
        if(g.anchor){const m=R.options(g)[0];R.turn(g,m.a,m.b,null,false);continue}
      }
      const t=T.step(g);
      const wanted=g.marks.some(m=>(['past','rift'].includes(m.kind)||m.kind==='seal'&&m.hp===1)&&g.record?.includes(m.i));
      if(t?.[0]==='undo'||(!t&&!g.freeze&&g.previous&&g.record?.length&&g.sand&&(wanted||g.echoLeft&&!g.marks.some(m=>m.kind==='past')||!g.movesLeft))){
        assert(R.rewind(g));T.advance(g);continue
      }
      if(!g.movesLeft&&!g.freeze)break;
      const m=R.options(g);
      const {a,b}=t?{a:t[0],b:t[1]}:m[seed%2===0||m[0].value>110?0:Math.floor(rand()*Math.min(5,m.length))];
      assert(R.turn(g,a,b,null,false));T.advance(g);
      assert(g.cells.every(Boolean));assert(g.sand>=0&&g.sand<=6);
      assert(l.holes.every(i=>g.cells[i].hole))
    }
    steps+=l.moves-g.movesLeft;wins+=R.won(g);echo+=!g.echoLeft;goals+=!g.marks.length;
  }
  console.log(l.id,l.diff,l.shape,wins+'/'+runs,Math.round(steps/runs),echo,goals)
}
