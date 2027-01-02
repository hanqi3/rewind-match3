const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const noop=()=>{};
const nodes=new Map();
function node(k){
 if(!nodes.has(k))nodes.set(k,{children:[],dataset:{},classList:{toggle:noop,add:noop,remove:noop},style:{setProperty:noop},querySelector:node,addEventListener:noop,replaceChildren:noop,focus:noop,animate:noop,show:noop,close:noop,insertAdjacentHTML:noop,setAttribute:noop,getAttribute:()=>'',querySelectorAll:()=>[]});
 return nodes.get(k)
}
let now=10000;
const ctx={document:{URL:'https://example.org',body:node('body'),documentElement:node('html'),addEventListener:noop,querySelector:s=>s==='base'?null:node(s),querySelectorAll:()=>[]},Date:class extends Date{static now(){return now}},tick:n=>now+=n,localStorage:{getItem:()=>null,setItem:noop},navigator:{language:'zh'},RWAudio:{setSfx:noop,setMusic:noop,stopMusic:noop,sfx:noop},ChronoFX:{sound:noop},setTimeout:noop,clearTimeout:noop,setInterval:()=>1,clearInterval:noop,assert,TextEncoder,TextDecoder,addEventListener:noop,matchMedia:()=>({matches:true}),Image:class{},console};
ctx.window=ctx;vm.createContext(ctx);
for(const file of ['save','levels','game','time','powers','garden','art','jewels','features','i18n','pals','app'])vm.runInContext(fs.readFileSync(__dirname+'/../site/dist/'+file+'.js','utf8'),ctx,{filename:file});
vm.runInContext(`
action('challenges');assert.equal(modal,'challenges');action('blitz');action('runBlitz');
tick(10000);blitzTick();assert.equal(g.blitz.left,110);
guide();practice();tick(5000);leavePractice();assert(blitzTimer);tick(2000);blitzTick();assert.equal(g.blitz.left,108);
useAbility('ice');tick(4000);blitzTick();assert.equal(g.blitz.left,108);
tick(3000);blitzTick();assert.equal(g.blitz.left,106);
guide();study(1);tick(9000);leavePractice();tick(1000);blitzTick();assert.equal(g.blitz.left,105);
busy=true;tick(105000);blitzTick();assert(g.blitz.expired);busy=false;endBlitzWhenSettled();assert.equal(modal,'blitzEnd');home();
P.level=100;
for(let id=1;id<=100;id++){stageIntro(id);boot(id);assert.equal(g.level.id,id);assert(Number.isFinite(sim79(id,0).cost));home()}
boot(7);const pre=R.frame(g);R.turn(g,18,18);assert(R.rewind(g));const res79=R.turn(g,20,20);assert(res79.resonance);historyFrames=[pre,R.frame(g)];trackTurn(res79);assert(P.reels.fusion);end(true);action('home');postal();archive();reels79();metricsPanel();lab79();showRestore();wardrobe(1,0);action('paint-1-0-2');assert.equal(P.looks[1][0],2);
`,ctx);
console.log('Passed controller transitions with mock DOM, clock, 100 intros, simulation, ghost fusion, reels and garden');
vm.runInContext(`
const s79=R.create(59,210);
const move79=R.options(s79)[0];
const patch=move79.hits[0];
s79.vineMask=new Set([patch]);R.turn(s79,move79.a,move79.b);
assert.equal(s79.regrowth[patch],4);
for(let n=0;n<3;n++){
 const t=R.options(s79).find(m=>!m.hits?.includes(patch));
 R.turn(s79,t.a,t.b)
}
assert(s79.vineMask.has(patch));
const testA=R.create(32,24);assert(!testA.anchorDone);assert(R.anchor(testA));
for(let n=0;n<2;n++){const t=R.options(testA)[0];R.turn(testA,t.a,t.b)}
assert(R.recall(testA));assert(testA.anchorDone);
for(const id of [8,62,93])assert(Number.isFinite(sim79(id,2,{delta:2,colors:4,locks:1,ice:1}).cost));
`,ctx);
vm.runInContext(`
home();P.level=1;P.stars={};P.pal=4;
assert.equal(active8(),0);action('crew');assert.equal(modal,'crew');home();
for(let i=1;i<=5;i++){
 boot(i);
 if(i===3){assert(!RWCore.analyze(g.cells));home();continue}
 while(T.step(g)){
  const [a,b]=T.step(g);
  if(a==='undo'){if(i===5){end(false);assert.equal(modal,'lost');close()}assert(R.rewind(g))}
  else assert(R.turn(g,a,b));
  T.advance(g)
 }
 if(i!==1){assert(R.won(g));end(true)}
 if(i===5){action('join8-1');assert.equal(P.pal,1)}
 home()
}
P.level=40;boot(35);const old=JSON.stringify(P.match);home();
for(let i=0;i<5;i++){
 action('crew');action('see8-'+i+'-0');action('train8-'+i);assert(g.drill);assert.equal(g.pal,i);
 if(i>=2)action('cast8:'+['','','1','wait','mirror'][i]);
 const state=JSON.stringify(g);
 const v=R.preview(g,35,27);assert.equal(JSON.stringify(g),state);
 let r=R.turn(g,35,27);if(i<3){assert(r.burst);assert.deepEqual(r.burst,v.burst)}
 if(i===3){assert(!r.echoed);assert(g.echo);r=R.turn(g,26,27)}
 assert(r.echoed);assert.equal(g.crystalMask.size,0);trialEnd8(true);home();
 assert.equal(JSON.stringify(P.match),old)
}
resume();assert.equal(g.level.id,35);home();
boot(10);const paw=g.foe.tiles.join();assert(paw);
const m8=R.options(g)[0];R.turn(g,m8.a,m8.b);assert(R.rewind(g));assert.equal(g.foe.tiles.join(),paw);assert.equal(g.foe.left,3);
home();P.nextGift=true;action('gift8:wait');boot(20);assert(g.delayGift);assert(!P.future);
const sand8=R.create(1,77);sand8.sand=1;R.turn(sand8,36,28);assert(sand8.sand>1);assert(R.rewind(sand8));assert.equal(sand8.sand,0);
const none8=R.create(1,77);none8.sand=0;R.turn(none8,36,28);assert(!R.canUndo(none8));
`,ctx);
console.log('Passed story rescue, all companion trials, peek purity, delayed echo, migrated unlocks, campaign preservation, cat forecast, letters and sand rollback');
