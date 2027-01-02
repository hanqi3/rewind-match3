'use strict';
const medal=kind=>Jewel(kind);
const tune=name=>{if(P.sound)ChronoFX.sound(name)};
const featureText={
 rift:['时间裂隙','让第一波消除击中紫色裂隙，再倒带，换一手让回响修复它。'],
 past:['双生时钟','先清紫钟，倒带后用另一手直接清金钟。两段时间会同时亮起。'],
 now:['金色时钟','在紫钟的回响生效前，用第二手直接击中它。'],
 pump:['逆流沙漏','击中两次即可消除。每走 3 步，未消除的沙漏恢复一层。'],
 seal:['时间封印','先击碎外壳，下一手再命中内核并倒带，换一手让回响解开封印。'],
 portal:['时空传送门','落子经过蓝色入口，会从对侧出口继续下落。'],
 anchor:['时间锚点','花 2 粒砂存下此刻。接下来 3 手内都可返回，超时自动消失。'],
 stasis:['时间凝滞','花 3 粒砂，接下来 2 次有效交换不扣步数。消掉裂纹也能触发。'],
 vine:['时之苔','藤蔓缠住的格子。在苔上完成消除即可割除，回响与道具同样有效。全部割除才能通关。']
};
const infoRow=k=>`<div class="rule">${medal(k)}<div><b>${featureText[k][0]}</b><br>${featureText[k][1]}</div></div>`;
const parts=(ch=P.scene)=>P.repairs[ch]||Array(5).fill(false);
const restored=ch=>parts(ch).every(Boolean);
const scene=(ch,era,preview=false)=>CourtArt.render({parts:parts(ch),era,chapter:ch,mail:!preview&&!!P.post.letters,preview});
function hub(){
 const q=T.mission(P);
 $('#screen').dataset.era=P.era;
 return scene(P.scene,P.era)+garden()+`<div class="modes">
 <button data-act="quest">${medal('stamp')}<span>每日来信</span>${!q.paid&&q.n>=T.taskList[q.idx][1]?'<em>!</em>':''}</button>
 <button data-act="blitz">${medal('blitz')}<span>时光竞速</span></button>
 <button data-act="marathon">${medal('endless')}<span>无尽时空</span></button></div>
 <nav class="harbor"><button data-act="restore">${medal('restore')}修复庭院</button><button data-act="shop">${gem(14)}道具铺</button><button data-act="letters">${medal('stamp')}收藏信件</button></nav>`;
}
function showQuest(){
 const q=T.mission(P),[name,count]=T.taskList[q.idx];
 show('quest','神秘来信',`<div class="prize">${medal('stamp')}</div><p>小雪鸮今天的委托</p><h3>${name}</h3>
 <progress max="${count}" value="${q.n}"></progress><p>主线进度 ${Math.min(count,q.n)} / ${count}</p>
 <div class="loot">${gem(14)} 60 ${medal('stamp')} 1</div>
 ${q.paid?'<p class="success">今日已领取</p>':q.n>=count?btn('payQuest','领取奖励'):btn('close','回庭院选关')}`)
}
function showRestore(ch=P.scene,era=P.era,notice=''){
 const max=Math.min(10,Math.ceil(P.level/10)),name=meta.chapters[ch-1].name;
 const n=parts(ch).filter(Boolean).length;
 show('work','修复时光',`<div class="chap"><button data-act="work-${ch-1}" ${ch<=1?'disabled':''}>${icon('left')}</button>${name} · ${n}/5<button data-act="work-${ch+1}" ${ch>=max?'disabled':''}>${icon('right')}</button></div>
 <div class="diorama" data-era="${era}">${scene(ch,era,true)}</div>
 <input aria-label="庭院时间轴" class="eraBar" type="range" min="0" max="2" step="1" value="${era}" data-ch="${ch}">
 <div class="eras"><span>过去</span><span>现在</span><span>未来预览</span></div>
 <p class="smallMsg">${notice||('可用星星 '+T.available(P)+' 颗 · 每章开放一座庭院')}</p>
 <div class="fixes">${T.projects.map(([name,cost],i)=>`<button data-act="fix-${ch}-${i}" ${parts(ch)[i]?'disabled':''}>${name}<b>${parts(ch)[i]?'已修复':'★ '+cost}</b></button>`).join('')}</div>
 ${n===5?'<p class="success">'+T.memories[ch-1]+'</p>':''}
 ${btn('install-'+ch,'设为主页')}<button class="plain" data-act="album">查看相册</button>`);
}
document.addEventListener('input',e=>{
 const t=e.target;
 if(t.classList.contains('eraBar')){
   const view=$('.diorama');view.dataset.era=t.value;view.innerHTML=scene(+t.dataset.ch,+t.value,true);
 }
});
const giftLabel6=k=>T.gifts[k][2];
let addr=0;
function letterBody(e){
 if(e.synced)return '两座时钟在同一刻响起。你让过去赶上了现在。';
 if(e.anchors)return '你沿着锚点回来，试出了另一条路。';
 if(e.echo)return '你让 '+e.echo+' 格棋子再次消除，其中最大的一次回响覆盖 '+e.peak+' 格。';
 return '终场时还剩 '+e.moves+' 步。最高 '+e.chain+' 连锁，钟楼又亮了一盏灯。';
}
function archive(fav=false){
 const list=P.post.history;
 show('archive','时光信笺',`<div class="tabs"><button data-act="letters">最近来信</button><button data-act="favorites">我的收藏</button></div>
 ${list.some(e=>!fav||e.keep)?list.map((e,i)=>fav&&!e.keep?'':`<div class="mailItem"><button data-act="keep-${i}-${+fav}" aria-label="${e.keep?'取消收藏':'收藏'}">${e.keep?'★':'☆'}</button><b>第 ${e.id} 关 · ${'★'.repeat(e.stars)}</b><p>${letterBody(e)}</p></div>`).join(''):'<p>通关后可在这里收藏你的故事。</p>'}`);
}
function postal(note=''){
 const b=P.post,f=b.flight,w=f?Math.max(0,f.due-P.stats.wins):0;
 const target=f?.to?'第 '+f.to+' 关':'下个新对局';
 const ready=f&&w?'再赢 '+w+' 局后 · '+target:target;
 const received=b.letters?`<div class="letter"><strong>来自第 ${b.last.id} 关的信</strong>
 <p>${b.history[0]?letterBody(b.history[0]):'小雪鸮送来了奖励。'}</p>
 <div class="loot">${gem(14)} +${b.coins} ${b.unread?medal('stamp')+' +'+b.unread:''}</div>
 ${btn('claim','收下奖励'+(b.letters>1?' · '+b.letters+' 封':''))}</div>`:'';
 show('post','时光邮局',`${received}${note?'<p class="success">'+note+'</p>':''}
 <div class="letterTitle">寄给未来的自己 <span>邮票 × ${b.stamps}</span></div>
 ${f?`<div class="flight">${envelope()}<b>${ready}</b><p>${T.gifts[f.type][1]} · ${f.type==='double'?'首次回响两次':f.type==='box'?'光球和炸弹':giftLabel6(f.type)}<br>保留到生效关卡通关。</p></div>${!P.match?.delivery?btn('cancelMail','撤回并退还邮票',true):''}`:
 `<label class="address">送达关卡 <select id="address"><option value="0">下一局</option>${RWLevels.map(l=>'<option value="'+l.id+'" '+(addr===l.id?'selected':'')+'>第 '+l.id+' 关 · '+l.name+'</option>').join('')}</select></label>
 ${Object.entries(T.gifts).map(([k,[cost,name,desc,j]])=>`<button class="send" data-act="mail-${k}" ${b.stamps<cost?'disabled':''}>${medal(j)}<span><b>${name} · ${cost} 张</b><small>${desc}</small></span></button>`).join('')}`}
 <p>首通、每日时谜和每日来信可获得邮票。指定关卡的信在满足条件后开新局生效。</p>
 <button class="plain" data-act="letters">收藏信件</button> <button class="plain" data-act="daily">每日时谜</button>`)
}
const shopItems={hammer:[12,'锤子',45],row:[6,'清行',75],col:[6,'清列',75],shuffle:[13,'洗牌',50]};
function shop(msg=''){
 show('shop','道具铺',`<div class="loot">${gem(14)} ${P.coins}</div><p>${msg||'道具随下一局主线发放，每种最多备 3 个。'}</p>${Object.entries(shopItems).map(([k,[id,name,cost]])=>`<button class="send" data-act="buy-${k}" ${P.coins<cost||P.bag[k]>=3?'disabled':''}>${gem(id,k==='row'?'h':'')}<span><b>${name} · ${cost} 金币</b><small>已备 ${P.bag[k]||0} 个</small></span></button>`).join('')}${btn('close','返回庭院')}`)
}
function stageIntro(id){
 const l=RWLevels[id-1];
 const lessons={6:'stasis',11:'rift',21:'past',31:'anchor',51:'pump',71:'portal',81:'seal'};
 const cards=[...new Set([lessons[id],l.ports.length&&'portal',...l.marks.map(m=>m.kind!=='now'&&m.kind),l.vineCount&&'vine'])].filter(Boolean);
 show('intro','第 '+id+' 关 · '+l.name,`<div class="loot">${l.diff} · ${l.moves} 步</div><p>${l.shape}棋盘　${l.echoGoal?'回响 '+l.echoGoal+' 格':''}</p>
 ${cards.map(infoRow).join('')}<div class="mailItem"><b>三颗星的挑战</b><p>通过关卡　·　剩余 ${l.star3} 步<br>${l.task}</p></div>
 ${P.match?'<p>切换关卡会结束当前对局，保留星星和金币。</p>':''}
 ${btn('enter-'+id,'开始挑战')}`)
}
function timeGuide(){
 show('clock','时间能力',`<div class="rule">${gem(10)}<div><b>倒带 · 1 粒</b><br>退回上一手，换一个动作，紫格会在连锁后再消一次。重复原操作会放弃回响。</div></div>
 ${infoRow('stasis')}<p>第 6 关解锁，冻结期间无法倒带。</p>${infoRow('anchor')}<p>第 31 关解锁。只保留一个锚点，恢复后消失。</p>
 <p>合成光球得 2 粒，其他道具和组合技各得 1 粒，上限 6。没砂时走三步补 1 粒。</p>${btn('close','知道了')}`)
}
function timeBar(){
 if(!g||g.practice||g.daily||g.study)return;
 const el=$('.timebar');
 if(g.blitz){
   const t=g.blitz.left||0,urgent=t<=15?' urgent':'';
   el.innerHTML=`<button class="blitzClock${urgent}" aria-label="剩余时间 ${t} 秒">⏱ ${t}s</button><button data-act="clock">${gem(10)}${g.sand}/6</button><button data-act="ice">${medal('stasis')}${g.freeze?'免费 '+g.freeze+' 手':'凝滞 −3'}</button>`;
   document.body.classList.toggle('frozen',!!g.freeze);
   return;
 }
 const a=g.anchor,open=g.infinite||g.level.id>=31||P.level>=31||g.freeAnchor,ice=g.infinite||g.level.id>=6||P.level>=6;
 el.innerHTML=`<button data-act="pin">${medal('anchor')}${a?'返回 · '+a.age+'/3':open?'锚点 '+(g.freeAnchor?'免费':'−2'):'31 关'}</button><button data-act="clock">${gem(10)}${g.sand}/6</button><button data-act="ice">${medal('stasis')}${g.freeze?'免费 '+g.freeze+' 手':ice?'凝滞 −3':'6 关'}</button>`;
 document.body.classList.toggle('frozen',!!g.freeze);
}
let historyFrames=[],anchorFrames=[];
function useAbility(k){
 if(T.step(g))return toast('先完成当前教学');
 if(k==='pin'&&g.anchor)return g.anchor.age?reverse6(true):toast('已定锚，先走一步');
 if(!g.infinite&&P.level<(k==='pin'?31:6)&&g.level.id<(k==='pin'?31:6)&&!(k==='pin'&&g.freeAnchor))return timeGuide();
 if(g.echo||g.freeze)return toast('请先完成回响或凝滞');
 const cost=k==='pin'?(g.freeAnchor?0:2):3;
 if(!(k==='pin'?R.anchor(g):R.stasis(g)))return toast('时之砂不足');
 if(g.metrics){g.metrics.spent+=cost;g.metrics[k==='pin'?'pins':'stasis']++}
 if(k==='pin'){anchorFrames=[R.frame(g)];tune('anchor');toast('已定锚 · 三手内可返回')}
 else {tune('freeze');toast('下两次有效交换免费')}
 chosen=tool=null;hud();draw();checkpoint();hintLater();
}
async function reverse6(pin=false){
 if(busy)return;
 const old=R.frame(g),frames=pin?anchorFrames:historyFrames;
 if(!(pin?R.recall(g):R.rewind(g)))return toast('先完成一手消除');
 if(g.daily)g.daily.ready=false;
 if(pin){anchorFrames=[];if(g.metrics)g.metrics.recall++}
 else{T.advance(g);if(g.metrics){g.metrics.undo++;g.metrics.spent++}}
 busy=true;close();chosen=tool=queued=drag=null;stopHint();sfx('rewind');tune('rewind');buzz(true);
 try{await ChronoFX.reverse(frames.length>1?frames:[R.frame(g),old])}catch{}
 busy=false;checkpoint();draw();hud();hintLater();
 toast(pin?'已回到锚点':g.echo?'换一手 · 回响 '+g.echo.length+' 格':'已倒带');
}
function overlay(f){
 if(g.daily||g.practice)return;
 for(const m of f.marks){
  const t=tile(m.i);
  t.insertAdjacentHTML('beforeend',`<span class="mark ${m.kind}" aria-hidden="true">${medal(m.kind)}${['seal','pump'].includes(m.kind)?'<b>'+m.hp+'</b>':''}</span>`);
  t.setAttribute('aria-label',featureText[m.kind][0]+t.getAttribute('aria-label'));
 }
 for(const i of f.vines||[])if(!f.marks.some(m=>m.i===i))tile(i).insertAdjacentHTML('beforeend',`<span class="mark vine" aria-hidden="true">${medal('vine')}</span>`)
 for(const i of g.level.ports)tile(i).insertAdjacentHTML('beforeend',`<span class="mark port">${medal('portal')}</span>`)
}
function advice(){
 if(g.freeze)return '凝滞 · 剩余 '+g.freeze+' 次免费交换';
 if(g.echo&&g.marks.some(m=>m.kind==='past'&&g.echo.includes(m.i)))return '紫钟已经记录，换一手直接击中金钟';
 if(g.echo)return '换一手消除，紫格再清一次'+(g.doubleEcho?' ×2':'');
 if(g.record?.length&&g.marks.some(m=>(['past','rift'].includes(m.kind)||m.kind==='seal'&&g.previous?.marks?.some(o=>o.kind==='seal'&&o.hp===1))&&g.record.includes(m.i)))return g.sand?'现在倒带，换一手触发回响':'合成道具补充时之砂';
 if(g.marks.length){
  const m=g.marks[0];return {past:'先击中紫钟，倒带后击中金钟',rift:'击中裂隙后倒带，换一手',pump:'沙漏还需 '+m.hp+' 击 · '+(3-g.beats%3)+' 步后恢复',seal:m.hp===2?'先击中封印，破除外壳':'再次命中封印后倒带，换一手'}[m.kind]
 }
 if(g.vineMask?.size)return '还剩 '+g.vineMask.size+' 处藤蔓 · 在苔上消除即可割除';
}

const standard=()=>g&&!g.practice&&!g.study&&!g.daily&&!g.infinite&&!g.blitz;
function setupStats(){
 historyFrames=[];anchorFrames=[];
 if(!standard()||g.metrics)return;
 const n=(P.tries??={});n[g.level.id]=(n[g.level.id]||0)+1;
 g.metrics={attempt:n[g.level.id],turns:0,undo:0,recall:0,pins:0,stasis:0,changed:0,repeat:0,tools:0,spent:0,created:0,combos:0,extra:0}
}
function trackTurn(res,mode){
 if(!standard())return;
 const m=g.metrics,q=T.mission(P);
 m.turns++;if(mode)m.tools++;if(res.repeat)m.repeat++;if(res.echoed)m.changed++;
 m.created+=res.totalMade;if(res.label)m.combos++;
 if(q.idx===0)q.n=Math.min(3,q.n+res.born.filter(x=>x==='rocket').length);
 if(q.idx===2&&res.echoed>=8||q.idx===3&&res.label)q.n=1;
}
function recordGame(result){
 if(!standard()||!g.metrics||g.logged)return;
 const row={date:new Date().toISOString(),id:g.level.id,result,...g.metrics,echo:g.echoTotal,peak:g.bestEcho,score:g.score,chain:g.stats.maxChain,moves:g.movesLeft,home:0,next:'',retries:0};
 P.log.push(row);if(P.log.length>400)P.log.shift();
 g.logged=true;save();
}
let taps=0;
function metricsPanel(){
 const rows=P.log,first=rows.filter(e=>e.attempt===1),mean=(rows,k)=>rows.length?(rows.reduce((s,r)=>s+r[k],0)/rows.length).toFixed(1):'—',pct=(a,b)=>b?Math.round(100*a/b)+'%':'—';
 const group=[...new Set(rows.map(r=>r.id))].sort((a,b)=>a-b);
 show('analytics','本机试玩记录',`<p>最近 ${rows.length} 次已结束的主线挑战 · 首次挑战通关 ${pct(first.filter(r=>r.result==='win').length,first.length)}<br>换招率按倒带后已落子的次数计算</p>
 <div class="tableWrap"><table><thead><tr><th>关</th><th>局</th><th>胜率</th><th>胜余步</th><th>耗砂</th><th>回响格</th><th>工具</th><th>换招</th></tr></thead><tbody>${group.map(i=>{
 const a=rows.filter(e=>e.id===i),w=a.filter(e=>e.result==='win'),n=k=>a.reduce((s,r)=>s+r[k],0);
 return '<tr>'+[i,a.length,pct(w.length,a.length),mean(w,'moves'),mean(a,'spent'),mean(a,'echo'),mean(a,'tools'),pct(n('changed'),n('changed')+n('repeat'))].map(s=>'<td>'+s+'</td>').join('')+'</tr>'
 }).join('')}</tbody></table></div>${rows.length?btn('export','导出 CSV'):''}<p>仅保留最近 400 局，不联网。返回主页继续的同一局只计一次。</p>`)
}
function exportCSV(){
 const keys=Object.keys(P.log[0]),csv='\ufeff'+[keys.join(','),...P.log.map(r=>keys.map(k=>r[k]).join(','))].join('\r\n');
 const bridge=window.webkit?.messageHandlers?.csv;
 if(bridge)return bridge.postMessage(csv);
 const link=document.createElement('a');link.download='Rewind.csv';link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),10000)
}
function endlessIntro(){
 show('marathon','无尽时空',`<div class="prize">${medal('endless')}</div><h3>最高 ${P.record||0} 分 · ${P.chain||0} 连锁</h3><p>从 20 步开始。每过一段，补 5 步，同时增加时间锁和下段目标。跨段会清除锚点与倒带记录。</p><p>主线存档会保留，离开无尽模式即结算。</p>${btn('run','开始挑战')}`)
}
function run(){
 const s=R.makeModeState('endless');boot(2,s)
}
/* ---- 时光竞速：120 秒限时冲分，无步数限制，独立计时与最高分 ---- */
let blitzTimer=null;
function stopBlitzTimer(){if(blitzTimer){clearInterval(blitzTimer);blitzTimer=null}}
function blitzIntro(){
 show('blitz','时光竞速',`<div class="prize">${medal('blitz')}</div><h3>最高 ${P.blitzBest||0} 分</h3>
 <p>120 秒内不限步数，放开手脚冲高分。合成道具、组合技和时光回响照常有效。</p>
 <p>时间结束立即结算，主线进度不受影响。</p>
 ${btn('runBlitz','开始挑战')}${btn('close','返回庭院',true)}`)
}
function startBlitz(){
 const s=R.makeModeState('blitz');boot(2,s);
 sfx('win');toast('时光竞速 · 120 秒');
 // 计时基于真实时钟差值（endsAt），暂停/卡顿只推迟终点，不偷走秒数。
 g.blitz.endsAt=Date.now()+g.blitz.total*1000;g.blitz.pausedAt=0;g.blitz.ended=false;g.blitz.expired=false;
 blitzTimer=setInterval(blitzTick,250);
}
function blitzTick(){
 if(!g||!g.blitz)return stopBlitzTimer();
 const now=Date.now();
 if(modal||document.hidden){if(!g.blitz.pausedAt)g.blitz.pausedAt=now;return}
 if(g.blitz.pausedAt){g.blitz.endsAt+=now-g.blitz.pausedAt;g.blitz.pausedAt=0}
 const left=Math.max(0,Math.ceil((g.blitz.endsAt-now)/1000));
 if(left!==g.blitz.left){g.blitz.left=left;hud()}
 if(left<=0){stopBlitzTimer();endBlitzWhenSettled()}
}
// 时间归零时若连锁还在播放（busy），标记 expired 并等当前一手结算完再统一收尾。
function endBlitzWhenSettled(){
 if(!g||!g.blitz||g.blitz.ended)return;
 if(busy){g.blitz.expired=true;return}
 g.blitz.ended=true;blitzEnd();
}
function blitzEnd(){
 const best=g.score>(P.blitzBest||0);
 if(best){P.blitzBest=g.score;save()}
 tune(best?'win':'lose');buzz(best);
 show('blitzEnd','时间到！',`<div class="points">${g.score} 分</div>
 ${best?'<p class="success">新纪录！</p>':`<p>历史最高 ${P.blitzBest||0} 分</p>`}
 <p>${g.stats.maxChain} 连锁 · 回响 ${g.echoTotal||0} 格</p>
 ${btn('runBlitz','再来一局')}${btn('home','返回庭院',true)}`,null);
}
function updateBest(){P.record=Math.max(P.record||0,g.score);P.chain=Math.max(P.chain||0,g.stats.maxChain);save()}
function checkEndless(){
 if(g.score>=g.next){
   g.stage++;g.next=Math.max(g.next,g.score)+4000+g.stage*1250;g.movesLeft+=5;
   g.anchor=g.previous=g.record=null;
   let n=0;
   for(let i=0;i<64&&n<Math.min(g.stage-1,5)&&R.locks(g)<12;i++){
     const j=(i*29+g.stage*11)%64,c=g.cells[j];if(!RWCore.isColor(c))continue;
     g.cells[j]={...c,lockHP:g.stage>5?2:1,lockTimer:6};
     if(!RWCore.hasMove(g.cells))g.cells[j]=c;else n++;
   }
   toast('第 '+g.stage+' 段 · 增加 5 步');tune('anchor');updateBest();draw();hud()
 }
 if(g.movesLeft||g.freeze)return false;
 updateBest();queued=null;
 show('lost','无尽时空',`<div class="points">${g.score} 分</div><p>第 ${g.stage} 段 · ${g.stats.maxChain} 连锁 · 回响 ${g.echoTotal} 格</p>${g.anchor?.age?btn('pin','回到锚点'):''}${g.sand&&g.previous?btn('undo','倒带一步'):''}${btn('run','再来一局',true)}${btn('home','返回庭院',true)}`,null);return true
}
function plus(k){
 const [cmd,a,b]=k.split('-'),last=P.log.at(-1);
 if(!g&&!modal&&last?.home&&!last.next){last.next=cmd;save()}
 if(cmd!=='analytics')taps=0;
 switch(cmd){
 case 'analytics':if(++taps>=5){taps=0;metricsPanel()}break;
 case 'export':exportCSV();break;
 case 'quest':showQuest();break;case 'owl':P.post.letters?postal():showQuest();break;
 case 'payQuest':{
  const q=T.mission(P);if(!q.paid&&q.n>=T.taskList[q.idx][1]){q.paid=true;P.coins+=60;P.post.stamps++;save();home();sfx('win');showQuest()}break
 }
 case 'post':postal();break;
 case 'claim':if(T.claim(P)){save();home();sfx('propsBurst');buzz(true);postal('奖励已收下')}break;
 case 'cancelMail':if(P.post.flight&&!P.match?.delivery){P.post.stamps+=T.gifts[P.post.flight.type][0];delete P.post.flight;save();home();postal('邮票已退回')}break;
 case 'mail':addr=+$('#address').value;if(T.send(P,a,addr)){save();home();sfx('rewindEnd');postal('信已寄出')}break;
 case 'letters':case 'favorites':archive(cmd==='favorites');break;
 case 'keep':{const m=P.post.history[+a];m.keep=!m.keep;save();archive(!!+b);break}
 case 'shop':shop();break;
 case 'buy':{const [,name,cost]=shopItems[a];if(P.coins>=cost&&!(P.bag[a]>=3)){P.coins-=cost;P.bag[a]=(P.bag[a]||0)+1;save();home();shop('已备好'+name)}break}
 case 'marathon':endlessIntro();break;
 case 'run':run();break;
 case 'restore':showRestore();break;
 case 'work':showRestore(+a,1);break;
 case 'fix':if(T.repair(P,+a,+b)){save();home();tune('repair');showRestore(+a,1,'修复完成 · '+T.projects[+b][0])}else showRestore(+a,1,'再收集一些星星吧');break;
 case 'install':{const v=+$('.eraBar').value;if(v===2&&!restored(+a)){showRestore(+a,v,'修复全部五处后，才能住进未来');break}P.era=v;P.scene=+a;save();home();break}
 case 'pin':case 'ice':useAbility(k);break;
 case 'clock':timeGuide();break;
 case 'home':
   if(g?.infinite)updateBest();
   if(standard()&&['won','lost'].includes(modal)){if(modal==='lost')recordGame('loss');if(P.log.length)P.log.at(-1).home=1;save()}
   return false;
 case 'extra':if(g?.metrics)g.metrics.extra++;return false;
 case 'restart':case 'retry':
   if(g?.infinite){if(modal==='settings')endlessIntro();else run();return true}
   if(cmd==='retry'||modal!=='settings'||g.movesLeft>=g.level.moves){recordGame(modal==='lost'?'loss':'restart');if(P.log.length)P.log.at(-1).retries=1;save()}
   return false;
 default:return false
 }
 return true
}
