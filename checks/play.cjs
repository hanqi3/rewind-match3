const {levels,core:C}=require('../site/dist/levels.js'),R=require('../site/dist/game.js'),assert=require('node:assert/strict');
const T=require('../site/dist/time.js');
const runs=Number(process.argv[2])||12;
for(const l of levels){
  let wins=0,steps=0;
  for(let seed=0;seed<runs;seed++){
    let g=R.create(l.id,13+seed*999);
    if(l.id<=6)T.teach(g);
    while(g.movesLeft&&!R.won(g)){
      assert(!C.analyze(g.cells));assert(C.hasMove(g.cells));
      const t=T.step(g);
      if(t?.[0]==="undo"||(!t&&g.echoLeft&&g.previous&&g.record?.length&&g.sand)){
        assert(R.rewind(g));T.advance(g);continue
      }
      const m=R.options(g);
      const {a,b}=t?{a:t[0],b:t[1]}:m[seed%2===0?0:Math.floor(R.random(g)*Math.min(5,m.length))];
      assert(R.turn(g,a,b,null,false));g.freeze=0;T.advance(g);
      assert(g.cells.every(Boolean));
      g.cells.forEach((c,i)=>{if(c.lockHP)assert(l.locks.some(k=>k.r*8+k.c===i))})
    }
    steps+=l.moves-g.movesLeft;wins+=R.won(g);
  }
  console.log(l.id,wins+'/'+runs,Math.round(steps/runs));
}
