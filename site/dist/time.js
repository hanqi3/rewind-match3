// Postmarks, future deliveries and reproducible opening puzzles. No network clock.
(function(root){
'use strict';
const R=root.Rewind;
// Initial board and next drop seed keep every demonstration exactly repeatable.
const lessons=[
 null,
 ['火箭与时之砂','1205241120453205410240300300105305510250320154150514234431431412',1550648303,[
 [36,28,'红心向上滑，四连造火箭并获得 1 粒砂'],
 [28,28,'点火箭清一行，记住它的位置'],
 ['undo',0,'花 1 粒时之砂，倒带并记住这一行'],
 [28,20,'火箭上移一行，金边原位会再清一次']]],
 ['炸弹的两次爆破','1531245041520312431315503351212152301243033110345350245110511304',3250520022,[
 [20,28,'蓝宝石下滑拼成 T 形，合成炸弹'],
 [44,44,'点炸弹，炸开周围 5 × 5 格'],
 ['undo',0,'倒带保留爆区，步数也会退回'],
 [44,43,'炸弹左移，让两次爆炸覆盖不同位置']]],
 ['螺旋桨寻冰','1233441415120411313325424132533105133503235012033502103201040052',1781536417,[
 [35,27,'四叶草上滑，拼成 2 × 2 方块'],
 [27,27,'点螺旋桨，飞向冰晶并炸开 3 × 3 格']]],
 ['光球换色','2401515512100201210020042411031553204352353552155520240343043421',841964327,[
 [12,20,'红心下滑，五连合成彩虹光球'],
 [20,21,'光球向右滑，消掉与右侧同色的棋子'],
 ['undo',0,'倒带，保留刚才清过的位置'],
 [20,19,'这次向左换色，再看金边格回响']]],
 ['组合与回响','2242545231535515445110555113305434104311335452542202231501021310',325229605,[
 [18,19,'把火箭滑向炸弹，清三行三列']]],
 ['时间凝滞','1234024303123515514310010432145124242554554240213105140202420345',224878,[
 [42,34,'裂纹紫钻上滑，接下来两次交换不扣步']]]
];
function teach(g){
 const id=g.level.id,lesson=lessons[id];
 if(!lesson)return;
 g.lesson=0;g.seed=lesson[2];
 g.cells.forEach((c,i)=>c.type=Number(lesson[1][i]));
 if(id===5){Object.assign(g.cells[18],{special:'rocket',dir:'h'});g.cells[19].special='tnt'}
 if(id===6)g.cells[42].cracked=true;
}
// Campaign scenes stay separate from the original six replayable training boards.
const gates=[0,5,10,20,30];
function unlocked(p,n){return Number.isInteger(n)&&n>=0&&n<gates.length&&(!n||p.level>gates[n]||!!p.stars[gates[n]])}
const prologue={
 2:[12,3,[18,19,20,26,27,28,34,35,36],[
 [28,27,'红心向左，留下横向消除','Swipe the heart left to draw a line'],
 ['undo',0,'点倒带，留住这条回响','Rewind to keep the trail'],
 [35,27,'向上穿过金边，交点会爆炸！','Swipe up across gold for a blast!']]],
 3:[12,3,[27,29,43,45,6,57],[]],
 4:[10,8,[2,10,18,26,34,42,50,58,16,23],[
 [18,18,'点竖火箭，留下残影','Tap the vertical rocket'],
 ['undo',0,'倒带，记住火箭的位置','Rewind to keep its shadow'],
 [20,20,'点横火箭，穿过残影合体','Tap the other rocket for fusion']]],
 5:[1,8,[16,23,40,47],[[18,18,'只剩一步，先点上面的火箭','One move left. Tap the top rocket'],
 ['undo',0,'还有机会！倒带救回小狐狸','Rewind to save the fox!'],
 [42,42,'点下方火箭，过去会帮你清上面','Fire below. Your echo clears the top']]]
};
function stage(base){
 const spec=prologue[base.id];if(!spec)return base;
 const [moves,echoGoal,ice]=spec;
 return {...base,moves,echoGoal,crystals:ice.map(i=>({r:i>>3,c:i%8})),crystalCount:ice.length,locks:[],lockCount:0,need:{},target:0,star3:base.id===5?0:2,task:'单次回响至少 '+echoGoal+' 格'}
}
function adventure(g,p,guide=true){
 const id=g.level.id;
 g.story=true;g.pal=unlocked(p,p.pal)?p.pal:0;
 if(id===1||id===6){if(guide)teach(g)}
 if(prologue[id]){
  g.level=stage(g.level);const [moves,echo,ice,steps]=prologue[id];
  Object.assign(g,{movesLeft:moves,echoLeft:echo,need:{},crystalMask:new Set(ice),seed:3});
  g.cells=root.RWCore.generateCells(g.level,()=>R.random(g));
  if(id===2||id===3){
    for(const i of [25,26,28])g.cells[i].type=0;
    for(const i of [11,19,35])g.cells[i].type=1;
    g.cells[27].type=2;
    if(id===3)g.cells.reverse()
  }else{
    Object.assign(g.cells[18],{special:'rocket',dir:id===4?'v':'h'});
    Object.assign(g.cells[id===4?20:42],{special:'rocket',dir:'h'})
  }
  if(guide&&steps.length)g.lesson=0;
 }
 if(id%10===0)R.forecast(g);
}

const step=g=>g&&!g.practice&&g.lesson!=null?(g.story&&prologue[g.level.id]?prologue[g.level.id][3]:lessons[g.level.id]?.[3])[g.lesson]:null;
function accept(g,a,b){
 const t=step(g);
 return !t||t[0]===a&&t[1]===b;
}
function advance(g){
 if(step(g)){g.lesson++;if(!step(g))delete g.lesson}
}
const gifts={
 sand:[1,'沙漏补给','开局增加 2 粒砂','past'],fire:[2,'火力支援','火箭与炸弹相邻开场','gift'],
 anchor:[2,'时间祝福','本关一次免费锚点','anchor'],steps:[3,'幸运来信','增加 3 步','stasis'],
 double:[1,'双重回响','再赢 2 局后，首次回响触发两次','now'],box:[5,'时空包裹','再赢 3 局后，光球与炸弹开场','gift']
};
const projects=[['花圃',1],['喷泉',2],['钟楼灯火',3],['热气球',2],['雪鸮小屋',4]];
const memories=['小雪鸮在第一声晨钟里醒来。','黄昏，停摆的钟楼第一次报时。','你把两颗星的光接在一起，流星雨回来了。','那场凝固的庆典终于放出了烟火。','王庭的旧信还停留在崩塌前一天。','花园开出了逆着时光生长的花。','小雪鸮在倒影里看见了另一座城。','错过的末班车，今天准时进站。','最后一片碎玻璃拼回了天空。','过去和未来，终于在同一个清晨相遇。'];
const stars=p=>Object.values(p.stars).reduce((a,b)=>a+b,0);
const available=p=>stars(p)-p.spent;
const taskList=[['合成 3 枚火箭',3],['一局中不用辅助工具通关',1],['一次回响至少 8 格',1],['完成一次特殊组合',1]];
function mission(p){
 const d=new Date(),day=Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000);
 if(!p.quest||p.quest.day<day)p.quest={day,idx:day%taskList.length,n:0};
 return p.quest
}
function init(p){
 p.post??={coins:0,stamps:0,unread:0,letters:0};
 p.stats.wins??=Object.keys(p.stars).length;
 p.spent??=0;p.repairs??={};p.scene??=1;p.era??=1;p.post.history??=[];p.bag??={};p.log??=[];
 if(p.stars[45]&&p.level===45)p.level=46;
 if(p.post.flight)p.post.flight.to??=0;
 mission(p)
}
function repair(p,ch,k){
 if(!projects[k]||ch<1||ch>Math.ceil(p.level/10)||available(p)<projects[k][1]||p.repairs[ch]?.[k])return false;
 p.spent+=projects[k][1];(p.repairs[ch]??=Array(5).fill(false))[k]=true;
 p.scene=ch;p.era=1;return true;
}
function win(p,g,meta){
 const l=g.level,stars=meta.starsFor(l,g.movesLeft,g),prior=p.stars[l.id]||0;
 const coins=prior?meta.replayReward(stars):l.reward+15*stars;
 const stamp=prior?0:1;
 const box=p.post;
 box.coins+=coins;box.unread+=stamp;box.letters++;
 box.last={id:l.id,echo:g.echoTotal||0};
 const entry={pal:g.pal||0,bursts:g.bursts||0,...box.last,moves:g.movesLeft,peak:g.bestEcho,chain:g.stats.maxChain,synced:!!g.synced,anchors:g.metrics?.recall||0,stars,coins};
 box.history.unshift(entry);
 if(box.history.filter(v=>!v.keep).length>40)box.history.splice(box.history.findLastIndex?box.history.findLastIndex(v=>!v.keep):box.history.map(v=>!!v.keep).lastIndexOf(false),1);
 if(g.delivery)delete box.flight;
 p.level=Math.max(p.level,Math.min(100,l.id+1));p.stars[l.id]=Math.max(stars,prior);
 p.stats.bestScore=Math.max(p.stats.bestScore||0,g.score);p.stats.wins++;
 const q=mission(p);if(q.idx===1&&!g.toolsUsed)q.n=1;
 delete p.match;
 return {coins,stars,stamp};
}
function claim(p){
 const b=p.post;if(!b.letters)return false;
 p.coins+=b.coins;b.stamps+=b.unread;
 b.letters=b.coins=b.unread=0;return true
}
function send(p,type,to=0){
 const b=p.post,cost=gifts[type]?.[0];
 if(!cost||b.flight||b.stamps<cost||!Number.isInteger(to)||to<0||to>100)return false;
 b.stamps-=cost;b.flight={type,to,due:p.stats.wins+(type==='double'?2:type==='box'?3:0)};
 return true
}
function deliver(p,g){
 const f=p.post.flight;
 if(!f||g.delivery||g.practice||g.study||g.daily||g.infinite||p.stats.wins<f.due||f.to&&f.to!==g.level.id)return;
 g.delivery=f.type;f.to=g.level.id;
 if(f.type==='sand')g.sand=Math.min(6,g.sand+2);
 if(f.type==='steps')g.movesLeft+=3;
 if(f.type==='double')g.doubleEcho=true;
 if(f.type==='anchor')g.freeAnchor=true;
 if(['box','fire'].includes(f.type)){
   const i=g.cells.findIndex((c,i)=>i%8<7&&[i,i+1].every(j=>root.RWCore.isColor(g.cells[j])&&!(g.lesson!=null&&j>=8)&&!g.marks.some(m=>m.i===j)&&!g.level.boosts.some(b=>Math.abs(b.i-j)===8)));
   if(i>=0){Object.assign(g.cells[i],{special:f.type==='box'?'light':'rocket',dir:'h'});g.cells[i+1].special='tnt'}
 }
}

const times=[
 [0,'晨光','钟楼的第一声铃响，叫醒了小雪鸮。'],
 [1,'晚霞','那支火箭经过两次的地方，晚霞也亮了两遍。'],
 [3,'星夜','冰晶融化了。小雪鸮把每一滴水都挂上夜空。'],
 [6,'飞雪','停住三秒的雪花里，藏着昨天的钟声。'],
 [9,'春信','第一封春天的来信，落在庭院的花枝上。'],
 [18,'流萤','暮色中的小邮差，沿着萤火找到了回家的路。'],
 [27,'流星','回廊那端的星星，正把愿望寄往明天。'],
 [36,'极光','天空展开一封信，绿色的光是雪鸮的字迹。'],
 [45,'庆典','钟声终于走完一圈。你还可以选择，最想回到哪一刻。']
];
// Each puzzle has two independent footprints on the same board. Only direct hits count.
// The coordinates are also exercised by the solver in checks/time.cjs.
const riddles=[
 ['平行线',[[27,'rocket','h']],[16,23],[32,39],'把火箭上下各移一行'],
 ['双子星',[[36,'rocket','v']],[5,61],[3,59],'试着把火箭左右移动'],
 ['钟摆',[[28,'tnt']],[9,41],[13,45],'让炸弹的边缘刚好碰到目标'],
 ['十字路口',[[18,'rocket','h'],[45,'rocket','v']],[8,15],[6,62],'先移动横火箭，再移动竖火箭'],
 ['双响钟',[[35,'tnt']],[12,9],[49,52],'利用炸弹的上下边缘'],
 ['远方来信',[[18,'tnt'],[45,'rocket','h']],[5,37],[48,55],'先向右挪炸弹，再把火箭下移'],
 ['周末烟火',[[27,'rocket','h'],[28,'tnt']],[16,39,4,60],[11,15,47],'第一手组合，第二手把炸弹向右移']
];
function daily(now=new Date()){
 const y=now.getFullYear(),m=now.getMonth(),d=now.getDate();
 const day=Date.UTC(y,m,d)/86400000;
 const k=day%35,base=k%7,v=Math.floor(k/7),[label,pieces,a,b,tip]=riddles[base],g=R.create(2,day);
 const pos=i=>{
   const x=i%8,y=i>>3;
   return [i,y*8+7-x,(7-y)*8+x,63-i,x*8+y][v]
 };
 const tiles=pieces.map(([i,k,d])=>[pos(i),k,v===4&&d?(d==='v'?'h':'v'):d]);
 const first=a.map(pos),second=b.map(pos);
 const name=['普通','普通','困难','困难','专家'][base>=5?4:v]+' · '+label;
 const hint=v===0?tip:'先瞄准紫环，再换个方向瞄准金环。注意火箭的朝向。';
 g.transform=v;
 for(const [i,k,dir] of tiles)Object.assign(g.cells[i],{special:k,dir});
 g.sand=g.movesLeft=1;g.tools={};g.need={};g.echoLeft=0;
 g.level={...g.level,target:Infinity,echoGoal:0};g.daily={name,day,first,second,hint};
 return g;
}
function checkDaily(g,res){
 const cells=res.waves[0].out.removable,second=!!g.rewinds;
 const targets=second?g.daily.second:g.daily.first;
 if(second&&!res.echoed)return 'miss';
 if(!targets.every(i=>cells.includes(i)))return 'miss';
 return second?'won':'undo';
}
function payDaily(p,day){
 if((p.post.lastDaily??-1)>=day)return false;
 p.post.lastDaily=day;p.post.stamps++;return true;
}
root.TimeGarden={stage,adventure,gates,unlocked,mission,taskList,projects,gifts,repair,memories,stars,available,daily,checkDaily,payDaily,riddles,lessons,step,teach,accept,advance,init,win,claim,send,deliver,times};
if(typeof module!=='undefined')module.exports=root.TimeGarden;
})(globalThis);
