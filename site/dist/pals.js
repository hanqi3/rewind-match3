'use strict';
// All partner choices are persistent, but an in-progress board retains its starting companion.
const pals8=[
 ['雪鸮 · 露露','Lulu · Owl','两手交叉，在交点炸开 3×3。','Cross trails for a 3×3 burst.','圆心花园','Clock garden'],
 ['赤狐 · 菲克','Finn · Fox','共鸣改成十字，向四方各延伸两格。','Burst in a cross, two tiles each way.','红枫小径','Maple trail'],
 ['月兔 · 米娅','Mia · Bunny','每局一次，点头像将回响平移一格。','Tap to shift a trail one tile, once per game.','月光花圃','Moon garden'],
 ['古钟龟 · 托克','Tock · Turtle','倒带后点头像，让回响晚一手到达。','Tap after rewinding to delay the echo a turn.','滴答池塘','Ticking pond'],
 ['蓝蝶 · 伊芙','Eve · Butterfly','倒带后点头像，左右镜像回响。','Tap after rewinding to mirror the trail.','倒影湖','Mirror lake'],
 ['夜猫 · 暮影','Dusk · Cat','三步内清掉猫爪，漏掉的位置会结冰。','Clear paw marks in 3 moves or they freeze.']
];
const pet8=(i,k=0)=>L79(pals8[i][k],pals8[i][k+1]);
const pic8=i=>'<i class="pet8 p8'+i+'" aria-hidden="true"></i>';
const active8=()=>T.unlocked(P,P.pal)?P.pal:0;
function roster8(id=0,focus=active8()){
 const open=T.unlocked(P,focus),p=active8();
 const items=T.gates.map((gate,i)=>'<button class="palCard '+(focus===i?'cur8 ':'')+(T.unlocked(P,i)?'':'locked8')+'" data-act="see8-'+i+'-'+id+'" aria-label="'+pet8(i)+'">'+pic8(i)+'<b>'+(T.unlocked(P,i)?p===i?'✓':pet8(i).split(' · ')[RWI18n.lang==='en'?0:1]:L79('第'+gate+'关','Lv '+gate))+'</b></button>').join('');
 const next=T.gates.findIndex((n,i)=>!T.unlocked(P,i));
 show('crew',L79('时光伙伴','Time friends'),'<div class="stage8">'+pic8(focus)+'<b>'+pet8(focus)+'</b><small>'+pet8(focus,4)+'</small></div><div class="squad8">'+items+'</div><p class="info8">'+pet8(focus,2)+'</p>'+
 (open?btn('pick8-'+focus+'-'+id,p===focus?L79('正在同行 · 返回','Together · Back'):L79('带上伙伴','Travel together')):'<div class="loot">'+L79('通过第 '+T.gates[focus]+' 关解救','Rescue after level '+T.gates[focus])+'</div>')+
 ((open||Object.values(P.repairs).some(r=>r[focus]))?btn('train8-'+focus,L79('试试技能','Try skill'),true):'')+
 (P.match?'<p>'+L79('切换将在新开局生效。','Changes apply to new games.')+'</p>':'')+
 (next>0?'<p>'+L79('下一位伙伴 · 第 '+T.gates[next]+' 关','Next rescue · Level '+T.gates[next])+'</p>':'')+
 '<div class="bond8">'+T.gates.map((_,i)=>T.unlocked(P,i)?'<span>'+pic8(i)+' '+(Number(P.bonds?.[i])||0)+' ⚡</span>':'').join('')+'</div><small>'+L79('⚡ 一起通关的不同关卡数','⚡ Unique levels cleared together')+'</small>',id?'level-'+id:'close')
}
function intro8(id){
 const i=active8(),at=T.gates.indexOf(id);
 return (id%10===0?'<div class="quest8 dark8">'+pic8(5)+pet8(5,2)+'</div>':'')+
 '<button class="quest8" data-act="crew-'+id+'">'+pic8(i)+'<span><b>'+pet8(i)+'</b><br>'+pet8(i,2)+'</span> ›</button>'+
 (at>0&&!T.unlocked(P,at)?'<div class="quest8">'+pic8(at)+L79('本关救援 · ','Rescue · ')+pet8(at)+'</div>':'')
}
function finish8(id,stamp){
 const i=T.gates.indexOf(id),p=g.pal||0;
 const visits=(P.visits??={})[p]??=[];
 if(!visits.includes(id))visits.push(id);
 (P.bonds??={})[p]=visits.length;
 const rescued=stamp&&i>0;
 if(rescued)P.newPal=i;
 return (rescued?'<div class="quest8">'+pic8(i)+'<span><b>'+L79('伙伴获救！','Rescued!')+pet8(i)+'</b><br>'+pet8(i,2)+'</span></div>'+btn('join8-'+i,L79('一起回庭院','Go home together')):'<div class="quest8">'+pic8(p)+'<span>'+pet8(p)+' · '+visits.length+' ⚡<br>'+L79('共鸣 '+(g.bursts||0)+' 次 · 融合 '+(g.shadows||0)+' 次','Bursts '+(g.bursts||0)+' · Fusions '+(g.shadows||0))+'</span></div>')
}
function skill8(){
 const i=g.pal||0,can=g.echo&&!g.altered&&!T.step(g);
 const delay=can&&(i===3||g.delayGift)&&g.movesLeft>1;
 const shift=can&&i===2&&!g.shifted;
 const mirror=can&&i===4;
 show('skill',pet8(i),'<div class="quest8">'+pic8(i)+pet8(i,2)+'</div><p>'+L79('长按倒带看上一手。拖动穿过金边，松手触发共鸣。撤销会收回那一手赚的砂。','Hold Rewind to peek. Drag across gold, release to burst. Sand earned on an undone move is lost.')+'</p>'+
 (shift?'<p>'+L79('移出棋盘或落入空洞的部分会消失。','Tiles outside the board or over gaps are lost.')+'</p><div class="squad8">'+[-1,-8,8,1].map((d,n)=>'<button class="palCard" data-act="cast8:'+d+'">'+['←','↑','↓','→'][n]+'</button>').join('')+'</div>':'')+
 (mirror?btn('cast8:mirror',L79('镜像回响','Mirror trail')):'')+
 (delay?btn('cast8:wait',L79('延迟一手','Delay echo')):'')+
 (g.foe?'<div class="quest8 dark8">'+pic8(5)+pet8(5,2)+'</div>':'')+btn('close',L79('继续游戏','Resume'),true))
}
function handle8(k){
 const [cmd,n,id]=k.split('-');
 if(cmd==='train8')drill8(+n);
 else if(g?.drill&&['restart','retry'].includes(k))drill8(g.pal);
 else if(g?.drill&&['pin','ice'].includes(k))toast(L79('练习中仅使用伙伴能力','Only friend skills in practice'));
 else if(cmd==='crew'){const fresh=P.newPal;delete P.newPal;save();roster8(+n||0,T.unlocked(P,fresh)?fresh:active8())}
 else if(cmd==='see8')roster8(+id,+n);
 else if(cmd==='join8'||cmd==='pick8'){
  if(T.unlocked(P,+n))P.pal=+n;
  delete P.newPal;save();home();if(+id)stageIntro(+id);else toast(pet8(active8())+L79(' 正在同行',' joined you'))
 }else if(k==='skill8')skill8();
 else if(k.startsWith('cast8:')){
  const ok=R.alter(g,k.split(':')[1]);close();draw();hud();hintLater();checkpoint();
  if(ok){tune('echo');buzz();toast(g.waiting?L79('下一手后再回响','Echo delayed'):L79('回响已改变','Trail changed'))}
  else toast(L79('无法移到这里','No trail left there'))
 }else if(k.startsWith('gift8:')){
  if(P.nextGift&&!P.future){P.future=k.split(':')[1];delete P.nextGift;save();home();toast(L79('来信已寄出','Letter sent'))}
 }else return false;
 return true
}
function letter8(){
 if(P.future)return '<p class="success">'+L79('下局来信 · ','Next run · ')+(P.future==='wait'?L79('延迟回响','Delayed echo'):L79('开局炸弹','Opening bomb'))+'</p>';
 return !P.nextGift?'':'<div class="mailItem"><b>'+L79('伙伴来信 · 选一份带进新对局','Friend mail · Pick one for a new run')+'</b><p>'+L79('每章第9关首通赠送，不用邮票。','Free on the first clear of each chapter’s ninth level.')+'</p>'+btn('gift8:wait',L79('一次延迟回响','Delay one echo'),true)+btn('gift8:bomb',L79('开局炸弹','Opening bomb'),true)+'</div>'
}
function prep8(){
 if(!P.future||g.level.id<6)return;
 if(P.future==='wait')g.delayGift=true;
 else{
  const c=g.cells.find((v,i)=>i<16&&RWCore.isColor(v)&&!g.marks.some(m=>m.i===i));
  if(!c)return;c.special='tnt'
 }
 g.parcel=P.future;delete P.future
}
function peek8(){
 const u=$('[data-act="undo"]');if(!u||!g.story)return;
 let hold,seen=false;
 function reset(){clearTimeout(hold);if(seen&&g&&!busy){draw();hintLater()}}
 u.addEventListener('pointerdown',e=>{
   if(busy||modal||!R.canUndo(g))return;
   seen=false;u.setPointerCapture(e.pointerId);
   hold=setTimeout(()=>{
     if(busy||modal||!g?.previous)return;
     seen=true;stopHint();draw(R.frame({...g,...g.previous,echo:g.record}));
     $('#guide').textContent=L79('过去 · 松手返回，轻点倒带','Past · Release to return, tap to rewind')
   },320)
 });
 u.addEventListener('contextmenu',e=>e.preventDefault());
 u.addEventListener('pointerup',reset);u.addEventListener('pointercancel',reset);
 u.addEventListener('click',e=>{if(seen){e.stopPropagation();seen=false}})
}
function hint8(a,b){
 document.querySelectorAll('.area8').forEach(t=>t.classList.remove('area8'));
 const v=R.preview(g,a,b);
 if(v?.burst)for(const i of v.burst.tiles)tile(i).classList.add('area8');
 $('#guide').textContent=v?.burst?L79('松手共鸣！','Release to resonate!'):v?.repeat?L79('同一手会失去回响','Same move loses echo'):v?.resonance?L79('跨时融合！','Time fusion!'):tip()
}
async function pop8(b){
 tune('echo');sfx('combo');buzz(true);callout(L79('时空共鸣！','Resonance!'));
 for(const i of b.tiles)tile(i).classList.add('area8');
 fx('ring8',b.i,'✦',[{scale:.2,opacity:1},{scale:3.1,opacity:1,offset:.65},{scale:3.7,opacity:0}],420);
 await sleep(duration(235))
}
// The lab starts on a real rewound board. No progress, inventory or mail is consumed.
function drill8(i){
 if(!Number.isInteger(i)||i<0||i>4)return;
 if(!T.unlocked(P,i)&&!Object.values(P.repairs).some(r=>r[i]))return;
 const s=R.create(2,3);
 T.adventure(s,{level:100,pal:i},false);
 s.drill=true;s.tools={row:0,col:0,hammer:0,shuffle:0};s.movesLeft=3;
 R.turn(s,28,27);R.rewind(s);
 s.crystalMask=new Set([[18,20,34,36],[11,25,29,43],[26,27,28],[25,26,27],[28,29,30]][i]);
 boot(2,s);
}
function trialEnd8(win){
 const i=g.pal;
 show('drillEnd',win?L79('配合成功！','In sync!'):L79('再试一次','Try again'),'<div class="quest8">'+pic8(i)+pet8(i,2)+'</div><p>'+L79('练习不消耗道具，也不改变主线存档。','Practice keeps your story and inventory intact.')+'</p>'+btn('train8-'+i,L79('再练一次','Replay'))+btn('home',L79('回到庭院','Home'),true),null)
}
