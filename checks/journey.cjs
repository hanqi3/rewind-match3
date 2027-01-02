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
for(const file of ['save','levels','game','time','powers','garden','art','jewels','features','i18n','app'])vm.runInContext(fs.readFileSync(__dirname+'/../site/dist/'+file+'.js','utf8'),ctx,{filename:file});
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
