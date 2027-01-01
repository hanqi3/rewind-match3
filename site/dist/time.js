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
 [28,20,'火箭上移一行，紫色原位会再清一次']]],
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
 [20,19,'这次向左换色，再看紫格回响']]],
 ['组合与回响','2242545231535515445110555113305434104311335452542202231501021310',325229605,[
 [18,19,'把火箭滑向炸弹，清三行三列']]],
 ['冻结三秒','1234024303123515514310010432145124242554554240213105140202420345',224878,[
 [42,34,'裂纹紫钻上滑，冻结 3 秒，交换不扣步']]]
];
function teach(g){
 const id=g.level.id,lesson=lessons[id];
 if(!lesson)return;
 g.lesson=0;g.seed=lesson[2];
 g.cells.forEach((c,i)=>c.type=Number(lesson[1][i]));
 if(id===5){Object.assign(g.cells[18],{special:'rocket',dir:'h'});g.cells[19].special='tnt'}
 if(id===6)g.cells[42].cracked=true;
}
const step=g=>g&&!g.practice&&g.lesson!=null?lessons[g.level.id]?.[3][g.lesson]:null;
function accept(g,a,b){
 const t=step(g);
 return !t||t[0]===a&&t[1]===b;
}
function advance(g){
 if(step(g)){g.lesson++;if(!step(g))delete g.lesson}
}
function init(p){
 p.post??={coins:0,stamps:0,unread:0,letters:0};
 p.stats.wins??=Object.keys(p.stars).length;
}
function win(p,g,meta){
 const l=g.level,stars=meta.starsFor(l,g.movesLeft),prior=p.stars[l.id]||0;
 const coins=prior?meta.replayReward(stars):l.reward+15*stars;
 const stamp=prior?0:1;
 const box=p.post;
 box.coins+=coins;box.unread+=stamp;box.letters++;
 box.last={id:l.id,echo:g.echoTotal||0};
 if(g.delivery)delete box.flight;
 p.level=Math.max(p.level,Math.min(45,l.id+1));p.stars[l.id]=Math.max(stars,prior);
 p.stats.bestScore=Math.max(p.stats.bestScore||0,g.score);p.stats.wins++;
 delete p.match;
 return {coins,stars,stamp};
}
function claim(p){
 const b=p.post;
 if(!b.letters)return false;
 p.coins+=b.coins;b.stamps+=b.unread;
 b.letters=b.coins=b.unread=0;
 return true;
}
function send(p,type){
 const b=p.post;
 if(b.flight||b.stamps<1||!['sand','double'].includes(type))return false;
 b.stamps--;b.flight={type,due:p.stats.wins+(type==='double'?2:0)};
 return true;
}
function deliver(p,g){
 const f=p.post.flight;
 if(!f||g.delivery||g.practice||g.study||p.stats.wins<f.due)return;
 g.delivery=f.type;
 if(f.type==='sand')g.sand=Math.min(9,g.sand+2);
 else g.doubleEcho=true;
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
 const [name,tiles,first,second,hint]=riddles[day%7],g=R.create(2,day);
 for(const [i,k,dir] of tiles)Object.assign(g.cells[i],{special:k,dir});
 g.sand=g.movesLeft=1;g.tools={};g.need={};g.echoLeft=0;
 g.level={...g.level,target:Infinity,echoGoal:0};g.daily={name,day,first,second,hint};
 return g;
}
function checkDaily(g,res){
 const cells=res.waves[0].out.removable,second=!!g.rewinds;
 const targets=second?g.daily.second:g.daily.first;
 if(!targets.every(i=>cells.includes(i)))return 'miss';
 return second?'won':'undo';
}
function payDaily(p,day){
 if((p.post.lastDaily??-1)>=day)return false;
 p.post.lastDaily=day;p.post.stamps++;return true;
}
root.TimeGarden={daily,checkDaily,payDaily,riddles,lessons,step,teach,accept,advance,init,win,claim,send,deliver,times};
if(typeof module!=='undefined')module.exports=root.TimeGarden;
})(globalThis);
