'use strict';
const $=s=>document.querySelector(s), main=$('main'),dialog=$('dialog'),R=Rewind,A=RWAudio,meta=RWLevelMeta;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const P={level:1,coins:60,stars:{},stats:{},music:true,sound:true,haptics:true,hints:true};
try{Object.assign(P,RWSave.normalize(JSON.parse(localStorage.getItem('rw_meta_v1')||'{}')))}catch{}
P.level=Math.min(100,Math.max(1,Number(P.level)||1));
T.init(P);
let storageWarned=false;
function save(){
  try{localStorage.setItem('rw_meta_v1',JSON.stringify(P));return true}
  catch(e){if(!storageWarned){storageWarned=true;try{toast('进度未能保存，请到设置里导出存档')}catch{}}return false}
}
function recoverScreen(err){
  if(document.getElementById('recover'))return;
  try{console.error('Rewind failed:',err)}catch{}
  const box=document.createElement('div');
  box.id='recover';box.setAttribute('role','alertdialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','recover-title');
  box.innerHTML=`<div class="recover-card"><h2 id="recover-title">出了点状况</h2><p>游戏遇到了意外错误。进度仍保存在本机，通常返回主页即可继续。</p><button type="button" class="primary" data-recover="home">返回主页</button><button type="button" class="secondary" data-recover="match">清除本局存档</button><button type="button" class="secondary" data-recover="reset">重置全部进度</button><p class="note">重置会删除本机全部存档，且无法撤销。定期导出存档可以避免丢失。</p></div>`;
  box.addEventListener('click',e=>{
    const b=e.target.closest('[data-recover]');if(!b)return;
    const how=b.dataset.recover;
    try{
      if(how==='match'){delete P.match;localStorage.setItem('rw_meta_v1',JSON.stringify(P))}
      if(how==='reset')localStorage.removeItem('rw_meta_v1');
    }catch{}
    if(how==='home'){box.remove();try{home()}catch{location.reload()}return}
    location.reload();
  });
  try{if(dialog&&dialog.open)dialog.close();if(main)main.inert=false}catch{}
  document.body.append(box);
}
window.addEventListener('error',e=>{if(e&&e.error)recoverScreen(e.error)});
window.addEventListener('unhandledrejection',e=>{const r=e&&e.reason;if(r&&r.name==='AbortError'){e.preventDefault();return}recoverScreen(r)});
// One local checkpoint, committed after a resolved turn. Never replay a reward.
function checkpoint(){
 if(g?.drill||g?.practice||g?.study||g?.daily||g?.infinite||g?.blitz)return;
 if(!g || R.won(g) || (!g.movesLeft&&!g.freeze&&!R.canUndo(g)))delete P.match;
 else P.match=JSON.parse(JSON.stringify({...g,level:g.level.id},(k,v)=>v instanceof Set?[...v]:v));
 save();
}
function resume(){
 const m=P.match;
 try{
  if(!m||!RWLevels[m.level-1]||m.level>P.level||m.cells?.length!==64)return boot(P.level);
  const saved=JSON.parse(JSON.stringify(m),(k,v)=>k==='crystalMask'||k==='vineMask'?new Set(v):v);
  boot(saved.level,saved);if(!saved.movesLeft&&!saved.freeze)end(false);
 }catch(err){
  console.error('Rewind discarded an unreadable checkpoint',err);
  delete P.match;save();boot(P.level);
 }
}
const paths={
 gear:'M10 1H14L15 4L17 5L20 4L22 8L20 10V14L22 16L20 20L17 19L15 20L14 23H10L9 20L7 19L4 20L2 16L4 14V10L2 8L4 4L7 5L9 4Z M16 12A4 4 0 1 0 8 12A4 4 0 1 0 16 12Z',
 sound:'M2 9H6L12 4V20L6 15H2Z M15 8Q20 12 15 16L16 13Q17 12 16 11ZM18 4Q26 12 18 20L19 17Q24 12 19 7Z',
 mute:'M2 9H6L12 4V20L6 15H2Z M15 10L17 8L19 10L21 8L23 10L21 12L23 14L21 16L19 14L17 16L15 14L17 12Z',
 pause:'M5 4H10V20H5ZM14 4H19V20H14Z',close:'M4 7L7 4L12 9L17 4L20 7L15 12L20 17L17 20L12 15L7 20L4 17L9 12Z',
 undo:'M1 5L5 8A10 10 0 1 1 5 19L8 16A6 6 0 1 0 8 10L12 13H1Z',
 left:'M16 4L8 12L16 20L13 21L4 12L13 3Z',right:'M8 4L16 12L8 20L11 21L20 12L11 3Z',
 map:'M2 5L8 3V19L2 21Z M10 3L15 5V21L10 19ZM17 5L22 3V19L17 21Z',
 book:'M2 4Q7 2 11 5V21Q7 18 2 20Z M13 5Q17 2 22 4V20Q17 18 13 21Z',
};
const icon=id=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="#fffdf2" stroke="white" stroke-width="1" stroke-linejoin="round" fill-rule="evenodd" d="${paths[id]}"/></svg>`;
const gem=(id,dir='')=>`<img draggable="false" alt="" class="gem" src="assets/${id}.webp" ${dir==='h'?'style="rotate:90deg"':''}>`;
const round=(act,id,label,show=false)=>`<button class="round" aria-label="${label}" data-act="${act}">${icon(id)}${show?'<span>'+label+'</span>':''}</button>`;
const btn=(act,label,secondary=false)=>`<button class="${secondary?'secondary':'primary'}" data-act="${act}">${label}</button>`;
let g,busy=false,tool,chosen,drag,timer,toastTimer,chapter,modal='',queued,started=false,caughtPause=false;
const buzz=(strong=false)=>{if(!P.haptics)return;try{window.webkit?.messageHandlers?.impact?.postMessage(strong?'heavy':'light');navigator.vibrate?.(strong?24:9)}catch{}};
const sfx=(n,o)=>{if(P.sound)A.sfx(n,o)};
function audio(){
  A.setSfx(P.sound);A.setMusic(P.music);
  if(started&&P.music&&!document.hidden)A.startMusic(g?'game':'home');else A.stopMusic();
}
document.addEventListener('pointerdown',()=>{if(!started){started=true;A.unlock();audio()}},{capture:true,once:true});
for(let i=0;i<16;i++){new Image().src='assets/'+i+'.webp'}
$('#glints').innerHTML=Array.from({length:33},()=>`<i style="left:${Math.random()*100}%;top:${Math.random()*100}%;animation-delay:-${Math.random()*6}s;animation-duration:${2.5+Math.random()*4}s"></i>`).join('');
function clearEffects(){
 clearTimeout(toastTimer);$('#toast').classList.remove('show');
 $('#effects').replaceChildren();document.querySelectorAll('canvas.energy').forEach(el=>el.remove());
}
function home(){
 clearEffects();stopBlitzTimer();
  g=null;close();clearTimeout(timer);document.body.className='';audio();
  main.innerHTML=`${hub()}<img class="brand" alt="Rewind" src="assets/rewind.webp">
  <div class="hud"><div class="bank" aria-label="金币 ${P.coins}">${gem(14)}${P.coins}</div><div class="bank" aria-label="星星">${gem(2)}${T.available(P)}</div>
  ${round('mute',P.sound||P.music?'sound':'mute','声音') }${round('settings','gear','设置')}</div>
  <div class="startbar">${round('map','map','关卡',true)}
  ${btn('start',(P.match?'继续游戏':P.level===1?'开始游戏':P.stars[100]?'再次挑战':'进入关卡')+'<small>第 '+(P.match?.level||P.level)+' 关</small>')}
  ${round('guide','book','玩法',true)}</div>`;
}
function toast(text){
  const node=$('#toast');node.textContent=text;node.classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.classList.remove('show'),1400);
}
function show(kind,title,html,back='close'){
  if(g?.blitz&&!g.blitz.pausedAt)g.blitz.pausedAt=Date.now();
  modal=kind; stopHint();drag=null;queued=null;
  dialog.innerHTML=`<div class="cap"><h2 id="title">${title}</h2>${back?round(back,'close','关闭'):''}</div><div class="paper">${html}</div>`;
  if(!dialog.open)dialog.show();
  main.inert=true;$('#screen').classList.add('popup');
  dialog.querySelector('button:enabled')?.focus({preventScroll:true});
  dialog.scrollTop=0;dialog.querySelector('.paper').scrollTop=0;
}
function close(){modal='';if(g?.blitz&&blitzTimer!=null&&g.blitz.pausedAt)blitzTick();dialog.close();main.inert=false;$('#screen').classList.remove('popup');if(g&&!busy&&$('#guide'))hintLater()}
function settings(){
  const on=(k,label)=>`<button class="setting" data-act="set-${k}" role="switch" aria-checked="${!!P[k]}">${label}<i></i></button>`;
  const saveRow=`<div class="row saveRow">${btn('exportSave','导出存档',true)}${btn('importSave','导入存档',true)}</div>`;
  const langRow=`<button class="plain langBtn" data-act="lang">语言：中文 / English</button>`;
  show('settings',g?'暂停游戏':'游戏设置',`<div class="settings">${on('music','背景音乐')+on('sound','消除音效')+on('haptics','触感反馈')+on('hints','交换提示')}</div>
  ${g?btn('close','继续游戏')+(T.step(g)?btn('skip','跳过引导',true):'')+'<div class="row">'+btn('restart','重玩',true)+btn('home','主页',true)+'</div>'+saveRow+langRow:`<p class="record"><span>已通关 ${Object.keys(P.stars).length} 关</span><span>最高得分 ${P.stats.bestScore||0}</span></p>${saveRow}${langRow}<button class="plain version" data-act="analytics">仅在本机保存 · Rewind 8.0</button>`}`)
}
let pendingImport=null;
async function copyText(text){
  try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return true}}catch{}
  try{
    const ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');
    ta.style.cssText='position:fixed;left:-9999px;top:0';document.body.append(ta);
    ta.select();ta.setSelectionRange(0,text.length);
    const ok=document.execCommand('copy');ta.remove();return ok;
  }catch{return false}
}
function exportSave(){
  const code=RWSave.encode(P);
  show('save','导出存档',`<p>这段恢复码包含全部进度：关卡、金币、星级、庭院和未完成的一局。把它存到备忘录，或发给自己的文件传输助手。</p>
  <textarea id="save-code" class="code" readonly aria-label="存档恢复码">${code}</textarea>
  <div class="row"><button class="primary" data-act="copyCode">复制恢复码</button></div>
  <p class="note" id="save-note">新设备或清除缓存后，用「导入存档」粘贴即可恢复。请勿公开分享，任何人都能借此读取你的进度。</p>
  ${btn('settings','返回',true)}`,'settings');
  const ta=$('#save-code');if(ta){ta.focus({preventScroll:true});ta.setSelectionRange(0,0)}
}
function importSave(){
  pendingImport=null;
  show('save','导入存档',`<p>粘贴之前导出的恢复码。导入会覆盖本机当前进度。</p>
  <textarea id="save-code" class="code" placeholder="粘贴以 RW1. 开头的恢复码" aria-label="粘贴恢复码"></textarea>
  <div class="row"><button class="primary" data-act="importCheck">校验并继续</button></div>
  <p class="note" id="save-note">恢复码只在本机校验，不会上传到任何服务器。</p>
  ${btn('settings','返回',true)}`,'settings');
  $('#save-code')?.focus({preventScroll:true});
}
function importCheck(){
  const note=$('#save-note');
  const res=RWSave.decode($('#save-code')?.value||'');
  if(!res.ok){if(note){note.textContent=res.error;note.classList.add('bad')}return}
  pendingImport=res;
  const when=res.exportedAt&&!isNaN(new Date(res.exportedAt))?new Date(res.exportedAt):null;
  const stamp=when?` · 导出 ${when.getFullYear()}-${String(when.getMonth()+1).padStart(2,'0')}-${String(when.getDate()).padStart(2,'0')}`:'';
  show('save','确认导入',`<p>本机当前：第 ${P.level} 关 · 金币 ${P.coins} · 已获星 ${Object.keys(P.stars||{}).length} 关${P.match?' · 有一局未完成':''}</p>
  <p>恢复码：第 ${res.meta.level} 关 · 金币 ${res.meta.coins} · 已获星 ${Object.keys(res.meta.stars||{}).length} 关${stamp}</p>
  <p class="warn">导入后本机进度会被完全覆盖，且无法撤销。</p>
  <p class="note" id="save-note"></p>
  ${btn('importApply','覆盖并导入')}${btn('importSave','返回重贴',true)}`,'settings');
}
function importApply(){
  if(!pendingImport)return;
  const meta=pendingImport.meta;pendingImport=null;
  try{localStorage.setItem('rw_meta_v1',JSON.stringify(meta));location.reload()}
  catch(e){const note=$('#save-note');if(note){note.textContent='写入失败：当前浏览器不允许保存，请检查隐私模式或存储空间。';note.classList.add('bad')}}
}
function map(ch=RWLevels[P.level-1].chapter){
  chapter=ch;const l=meta.chapters[ch-1];
  show('map','冒险关卡',`<div class="chap"><button data-act="prev" aria-label="上一章" ${ch===1?'disabled':''}>${icon('left')}</button><div>第 ${ch} 章 · ${l.name}</div><button data-act="next" aria-label="下一章" ${ch===10?'disabled':''}>${icon('right')}</button></div>
  <div class="nodes">${RWLevels.slice(l.from-1,l.to).map(({id})=>`<button class="node ${id===P.level?'current':''}" data-act="level-${id}" ${id>P.level?'disabled':''}>${id>P.level?gem(11):id}<small>${id>P.level?id:'★'.repeat(P.stars[id]||0)}</small></button>`).join('')}</div>
  <p>本章已获得 ${RWLevels.slice(l.from-1,l.to).reduce((n,l)=>n+(P.stars[l.id]||0),0)} / 30 颗星</p>`)
}
function guide(){
 const rows=[[6,'直线四连','横向或纵向清除一整排'],[7,'T 形或 L 形','炸开周围 5 × 5 区域'],[8,'同色 2 × 2 方块','飞向目标，消除周围 3 × 3 区域'],[9,'直线五连','与普通棋子交换，清除该颜色'],[10,'时之砂 · 倒带','光球得 2 粒，其他道具或组合得 1 粒，最多 6 粒。没有砂时，走 3 步补 1 粒。花 1 粒退回上一手，取回步数和棋子。'],[10,'金边格 · 时光回响','倒带会记住上一手第一波清掉的位置。改走另一手，连锁结束后，金边格会额外消除。目标按回响格数累计。回响这手不能再倒带。'],[15,'冻结','消除裂纹可获得 2 次免费交换，期间交换不耗步，也不能倒带。'],[15,'冰晶','消除冰晶上的棋子即可收集'],[11,'时间锁','消除相邻棋子破锁，红色倒计时结束后变为裂纹。']];
 show('guide','玩法手册',`<div class="quest8">${pic8(active8())}${L79('第二关起，倒带后交叉消除触发共鸣。长按倒带预览，撤销收回该手所得砂，每手最多赚两粒。','From level 2, cross an echo for a burst. Hold Rewind to peek. Undo removes sand earned that turn. Gain up to two per move.')}</div>${!g?.practice&&!g?.study?`<button class="primary try" data-act="study-1">练习时之砂</button><div class="shortcuts">${['火箭','炸弹','螺旋桨','光球','组合','冻结'].map((s,i)=>'<button data-act="study-'+(i+1)+'">'+s+'</button>').join('')}</div>`:''}${!g?.practice&&!g?.study?'<button class="primary try" data-act="practice">试用特殊棋子</button>':''}<p>滑动或依次点两颗相邻棋子，连成三个同色即可消除。点一下道具就能引爆，两个道具互换能触发组合技。</p>${rows.map(([id,k,v])=>`<div class="rule">${gem(id)}<div><b>${k}</b><br>${v}</div></div>`).join('')}${Object.keys(featureText).filter(x=>x!=='now').map(infoRow).join('')}${btn('close','知道了')}`)
}
// 目标栏结构化描述：稳定 key 用于节点复用（结构不变时只更新数字，不打断完成动画）。
function goalItems(f){
 const items=[];
 const add=(key,cls,aria,html,text,done)=>items.push({key,cls,aria,html,text:text==null?null:String(text),done:!!done});
 if(f.anchorDone===false)add('return','symbol','Anchor',medal('anchor')+'<b>↩</b>',null,false);
 for(const m of f.marks)add('mark:'+m.kind+':'+m.i,'symbol',featureText[m.kind][0],medal(m.kind)+'<b>'+m.hp+'</b>',m.hp,false);
 if(g.blitz){add('blitz','','','<span>限时冲分</span>',null,false);return items}
 else if(g.infinite){add('stage','','','第 '+g.stage+' 段<br>目标 '+g.next+' 分',null,false);return items}
 if(g.level.echoGoal&&f.echoLeft!=null)add('echo','echoGoal','还需回响 '+f.echoLeft+' 格','<span>回响</span><b>'+(f.echoLeft||'✓')+'</b>',f.echoLeft||'✓',!f.echoLeft);
 if(g.level.vineCount)add('vine','vineGoal','还需清除 '+f.vines.length+' 处藤蔓',medal('vine')+'<b>'+(f.vines.length||'✓')+'</b>',f.vines.length||'✓',!f.vines.length);
 const list=Object.entries(f.need);
 if(g.level.crystalCount||f.ice.length)list.push([15,f.ice.length]);
 if(g.level.lockCount)list.push([11,f.locks]);
 if(g.level.target)list.unshift([14,Math.max(0,g.level.target-f.score)]);
 for(const [id,count] of list)add(id===14?'target':id===15?'ice':id===11?'lock':'need:'+id,id===14?'pointsLeft':'','',(id===14?'<span>还差</span>':gem(id))+'<b>'+(count||'✓')+'</b>',count||'✓',!count);
 return items;
}
const goalWrap=i=>'<div class="goal '+i.cls+(i.done?' done':'')+'"'+(i.key?' data-goal="'+i.key+'"':'')+(i.aria?' aria-label="'+i.aria+'"':'')+'>'+i.html+'</div>';
function goalHTML(f){return goalItems(f).map(goalWrap).join('')}
const tools=[['undo','时之砂倒带',10],['hammer','锤子',12],['row','清行',6],['col','清列',6],['shuffle','洗牌',13]];
let lastHud={score:null,moves:null,done:new Set()};
function hud(f=R.frame(g)){
 if(g.practice)return;
 if(g.daily)return dailyHud();
 if(!g.study)timeBar();
 const goals=$('.goals');
 const items=goalItems(f);
 // 结构未变时复用既有节点：只改数字与 done 态，完成动画不被相邻波次的刷新打断。
 const have=[...goals.children].map(el=>el.dataset.goal);
 const same=have.length===items.length&&items.every((it,i)=>it.key===have[i]);
 if(same){
   items.forEach((it,i)=>{
     const el=goals.children[i];
     if(it.text!=null){
       const b=el.querySelector('b');
       if(b&&b.textContent!==it.text)b.textContent=it.text;
     }else if(el.dataset.rich!==it.html){
       // 无 <b> 的动态文本目标（如无尽第 N 段/下段分数）同步内容，并交由 i18n 观察器自动翻译。
       el.innerHTML=it.html;el.dataset.rich=it.html;
     }
     if(it.aria){if(el.getAttribute('aria-label')!==it.aria)el.setAttribute('aria-label',it.aria)}
     else if(el.hasAttribute('aria-label'))el.removeAttribute('aria-label');
     el.classList.toggle('done',it.done);
   });
 }else goals.innerHTML=items.map(goalWrap).join('');
 const count=goals.children.length;goals.className='goals'+(count>=5?' dense'+(count<=6?' few':''):'');
 if(g.blitz){$('.moves label').textContent='剩余时间';$('.moves b').textContent=g.blitz.left+'s';$('.moves').classList.toggle('low',g.blitz.left<=15)}
 else{$('.moves b').textContent=f.movesLeft;$('.moves').classList.toggle('low',f.movesLeft<=5)}
 $('.score b').textContent=f.score;
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   if(lastHud.score!=null&&f.score>lastHud.score)$('.score b').animate([{scale:1.22},{scale:1}],{duration:180,easing:'ease-out'});
   if(lastHud.moves!=null&&f.movesLeft<lastHud.moves)$('.moves b').animate([{scale:1.25,offset:.2},{scale:1}],{duration:200,easing:'ease-out'});
   const doneKeys=new Set([...goals.children].filter(el=>el.classList.contains('done')).map(el=>el.dataset.goal));
   for(const key of doneKeys)if(!lastHud.done.has(key)){
     const el=goals.querySelector('[data-goal="'+key+'"]');
     el?.animate([{scale:1.35,filter:'brightness(1.6)'},{scale:1,filter:'none'}],{duration:320,easing:'cubic-bezier(.22,1.36,.45,1)'});
   }
   lastHud={score:f.score,moves:f.movesLeft,done:doneKeys};
 }
 for(const [k] of tools){
   const el=$('[data-act="'+k+'"]'),undo=k==='undo';
   const n=undo?f.sand:g.tools[k];
   const t=T.step(g);
   el.disabled=undo?!R.canUndo(g)||!!(t&&t[0]!=='undo'):!n||!!t;
   if(undo){
     el.classList.toggle('call',t?.[0]==='undo'||(R.canUndo(g)&&!t&&!!g.echoLeft&&!!g.record?.length&&!!n&&!g.freeze));
     el.classList.toggle('charged',!!g.echo);
     el.querySelector('strong').textContent=clockText();
     el.setAttribute('aria-label','时之砂 '+n+' 粒，'+clockText());
   }
   el.classList.toggle('active',k===tool);el.querySelector('.badge').textContent=n;
 }
}
let parked=null;
function practice(reset=false,solo=null){
 if(!reset)parked=g;
 const demo=R.create(2);
 demo.practice=true;demo.solo=solo;demo.echoLeft=0;
 demo.level={...demo.level,target:Infinity};demo.movesLeft=999;
 demo.need={0:20,1:20,2:20,3:20,4:20,5:20};
 for(const [index,kind] of (solo?[[27,solo]]:[[10,'rocket'],[11,'tnt'],[44,'propeller'],[45,'light']])){
   demo.cells[index].special=kind;
   if(kind==='rocket')demo.cells[index].dir='h';
 }
 boot(2,demo);
}
function leavePractice(){
 const original=parked;parked=null;
 if(original){boot(original.level.id,original);resumeClock()}else home();
}
function boot(id,restored=null){
 if(!restored&&!g&&P.match?.metrics&&P.match.level!==id){
   g={...P.match,level:RWLevels[P.match.level-1]};recordGame('switch')
 }
 if(g?.blitz&&!g.blitz.pausedAt)g.blitz.pausedAt=Date.now();caughtPause=false;clearEffects();stopBlitzTimer();lastHud={score:null,moves:null,done:new Set()};
 close();stopHint();chosen=tool=drag=queued=null;busy=false;g=restored?{...restored,level:RWLevels[id-1]}:R.create(id);
 // 恢复存档时确保掩码为 Set；v72 前的旧检查点缺 vineMask，由 migrateMatch 按关卡定义重建
 if(restored)RWSave.migrateMatch(g,g.level);
 if(restored&&!g.revision)g.level={...g.level,paradox:false,anchorGoal:false};
 if(restored?.story)g.level=T.stage(g.level);
 if(!restored){
   T.adventure(g,P,!P.stars[id]);
   const options=R.options(g);
   g.opening=options.length;
   g.metricsSeed={initialSpecials:options.filter(m=>m.value>=26).length,initialTargets:options.filter(m=>m.hits?.some(i=>g.crystalMask.has(i)||g.marks.some(t=>t.i===i))).length};
 }
 if(!restored){
   
   if(!g.blitz){T.deliver(P,g);prep8();for(const key in P.bag)g.tools[key]+=P.bag[key];P.bag={}}
 }
 // Preserve pre-update objectives in existing saves, including a checkpoint made mid-lesson.
 if(!g.schema){
   Object.assign(g,{schema:6,marks:[],beats:0,bestEcho:0,toolsUsed:0,legacy:true,freeze:g.freeze?2:0,previous:null,anchor:null,record:null});
   g.sand=Math.min(6,g.sand);g.echoLeft??=0;g.echoTotal??=0
 }
 if(g.legacy){
   const pos=(id-1)%9+1;
   g.level={...g.level,ports:[],holes:[],marks:[],lockCount:R.locks(g),crystalCount:g.crystalMask.size,echoGoal:g.echoLeft,
     target:pos%3===0?Math.round((3500+Math.ceil(id/9)*950+pos*480)/100)*100:0};
 }
 setupStats();
 if(g.blitz)g.blitz.pausedAt??=0;
 if(g.practice||g.daily||g.infinite||g.blitz)g.level={...g.level,target:Infinity,echoGoal:0};
 checkpoint();
 document.body.className='playing';audio();
 main.innerHTML=`<div class="gamebar">${round('settings','pause','暂停')}<div class="timebar"></div>${round('guide','book','玩法')}</div>
 <div class="layout"><div class="panel"><div class="level">第 ${id} 关</div>
 <div class="well moves"><label>剩余步数</label><b></b></div>
 <div class="well tasks"><label>目标</label><div class="goals"></div></div>
 <div class="score">${g.infinite?"无尽":g.blitz?"竞速":"第 "+id+" 关"}<br><b></b></div></div>
 <div id="field"><div class="frame"><div id="board" role="grid" aria-label="三消棋盘" tabindex="0"></div></div><div id="guide" aria-live="polite"></div></div>
 <div class="dock">${tools.map(([k,label,id])=>`<button title="${label}" aria-label="${label}" data-act="${k}" class="tool">${gem(id,k==='row'?'h':'')}${k==='undo'?'<strong></strong>':''}<b class="badge"></b></button>`).join('')}</div></div><div id="freeze"></div>`;
 if(g.practice){
  $('.gamebar').innerHTML=round('leave','left','退出试用')+'<strong>道具试用</strong>'+round('guide','book','玩法');
  $('.panel').classList.add('sandbox');$('.panel').innerHTML=Object.entries(specialID).map(([key,num])=>'<button data-act="solo-'+key+'" class="'+(g.solo===key?'picked':'')+'" aria-label="单独试用'+Powers.names[key]+'">'+gem(num)+'<span>'+Powers.names[key]+'</span></button>').join('');
  $('.dock').classList.add('practiceBar');$('.dock').innerHTML='<button data-act="resetDemo">'+(g.solo?'组合试用':'重新摆放')+'</button><button data-act="leave">退出试用</button>';
 }
 if(g.drill)$('.score').innerHTML=L79('练习','Try')+'<br><b></b>';
 if(g.daily)setupDaily();
 else if(g.study)$('.gamebar').innerHTML=round('leave','left','退出教学')+'<strong>'+T.lessons[id][0]+'</strong>'+round('guide','book','玩法');
 draw();hud();attach();peek8();hintLater(!restored);
 if(!restored&&g.parcel)toast(g.delayGift?L79('倒带后点伙伴延迟回响','Tap companion after rewind to delay'):L79('收到开局炸弹','Bomb delivered'));
 else if(!restored&&g.delivery)toast('来信 · '+giftLabel(g.delivery));
 else if(!g.marks.length&&!g.practice&&!g.daily&&!g.study&&g.echoLeft&&!T.step(g)&&!restored)toast('回响目标 · '+g.echoLeft+' 格');
}
function tip(){
  if(g.blitz)return L79('回响12格 +2秒 · 奖励上限20秒','Echo 12 tiles for +2s · limit +20s');
  if(g.drill&&g.pal===3&&g.altered&&!g.waiting)return L79('现在换一手，接住延迟回响','Make a move to release your echo');
  if(g.drill)return g.pal>=2&&!g.altered&&g.echo?L79('点上方伙伴头像，选择技能','Tap your friend above to use a skill'):g.waiting?L79('先走一手，下一手回响','Set up a move, then echo'):L79('中心下方蓝宝石上滑，穿过金边','Swipe the blue gem below center up');
  if(g.daily)return g.daily.ready?'点沙漏，把紫色目标带回上一手':g.rewinds?'命中所有金环，紫环交给回响':'先用一手同时击中所有紫环';
  if(g.practice){
    if(g.solo)return g.cells.some(c=>c.special)?'按住看范围，松手引爆 · 不消耗步数':'点上方道具再次试用';
    return g.cells.some(c=>c.special)?'点上方单独试用，滑动相邻道具组合':'点「重新摆放」再试一组';
  }
  if(tool)return {row:'点选要清除的一行',col:'点选要清除的一列',hammer:'点选要敲碎的棋子'}[tool];
  if(T.step(g))return T.step(g)[3]?L79(T.step(g)[2],T.step(g)[3]):T.step(g)[2];
  if(g.waiting)return L79('先走一手，下一手回响','Play once, echo on the following move');
  if(g.echo&&g.story&&g.level.id>1)return !g.altered&&(g.pal>=2||g.delayGift)?L79('点伙伴用技能，或直接换招','Tap friend for skill or play a different move'):L79('拖动穿过金边，松手共鸣','Drag across gold, release to burst');
  if(g.foe?.tiles.length)return L79('猫爪将在 '+g.foe.left+' 步后结冰，提前消掉它','Clear paws in '+g.foe.left+' moves before ice forms');
  if(g.story&&g.level.id===3&&!g.rewinds)return L79('试试交叉破冰，或分开清两处','Cross to break ice or cover two areas');
  if(g.story&&g.record?.length&&!g.previous?.sand&&g.sand)return L79('这手刚得到砂，下一手才能倒带','New sand is available next turn');
  if(g.story&&g.record?.length&&R.canUndo(g)&&!g.echoLeft&&!g.marks.length)return L79('长按倒带预览，轻点花 1 砂','Hold Rewind to peek, tap to spend 1');
  if(advice())return advice();
  if(g.infinite)return '冲到 '+g.next+' 分，增加 5 步';
  if(g.echo)return '再走一步，金边格会额外消除'+(g.doubleEcho?'两次':'');
  if(g.echoLeft){
    if(!g.sand)return '合成道具补砂，或再走 '+(3-(g.refill||0))+' 步';
    if(g.record?.length)return '点沙漏倒带，记录 '+g.record.length+' 格回响';
    if(g.cells.some(c=>c.special))return '先引爆道具，再倒带记录大范围回响';
    return '消除后用时之砂倒带，完成回响目标';
  }
  if(g.level.id<4&&g.cells.some(c=>c.special))return '点击引爆道具，或滑向另一个道具';
  if(g.cells.some(c=>c.cracked))return '消除裂纹，获得两次免费交换';
  if(g.crystalMask.size)return '消除冰晶上的棋子，收集冰晶';
  if(g.vineMask?.size)return '在缠着藤蔓的格子上消除，割除时之苔';
  if(R.locks(g))return '消除时间锁旁的棋子，解开锁链';
  if(g.level.target)return '达到 '+g.level.target+' 分';
  if(g.record?.length&&g.level.id<3&&g.sand)return '倒带一次，下一手会再消金边格';
  return '收集目标棋子';
}
function stopHint(){
 clearTimeout(timer);document.querySelectorAll('.hint,.target').forEach(e=>e.classList.remove('hint','target'));
}
function hintLater(first=false){
 stopHint();const gd=$('#guide');if(!g||busy||modal||!gd)return;gd.textContent=tip();
 teachMarks();if(T.step(g)||g.daily||g.practice||!P.hints||tool||chosen!=null)return;
 timer=setTimeout(()=>{
   if(!g||busy||modal||drag)return;
   const {a,b}=R.options(g)[0]||{};
   if(a==null)return;
   tile(a).classList.add('hint');tile(b).classList.add('target');
   tile(a).style.setProperty('--dx',(b%8-a%8)*38+'%');tile(a).style.setProperty('--dy',((b>>3)-(a>>3))*38+'%');
 },first&&g.level.id===1?350:4700)
}
function end(win){
 if(win||!R.canUndo(g))delete P.match;stopHint();
 const l=g.level;
 if(!win){
   if(g.story&&l.id===5&&R.canUndo(g)&&T.step(g)?.[0]==='undo'){
     show('lost',L79('还有一次机会！','One more chance!'),'<div class="quest8">'+pic8(1)+L79('把上排留给回响，再用下排火箭救我！','Let your echo clear the top. Fire below to rescue me!')+'</div>'+btn('rescue',L79('倒带 · 1 砂','Rewind · 1 sand'))+btn('restart',L79('重试','Retry'),true),null);return
   }
   save();const extra=P.coins>=100&&!g.bought?btn('extra','加 5 步　'+gem(14)+'100',true):'';
   show('lost','步数用完了',`<p>第 ${l.id} 关 · 还差一点</p><div class="goals missed">${goalHTML(R.frame(g))}</div>
   ${g.anchor?.age?btn('pin','回到锚点'):''}${R.canUndo(g)?btn('rescue',L79('逆转最后一步 · 1 砂','Rewind last move · 1 sand')):''}${extra}${btn('restart','重新挑战',!!g.previous)}<button class="plain" data-act="home">返回主页</button>`,null);sfx('lose');return;
 }
 recordGame('win');
 const {stars:n,coins:reward,stamp}=T.win(P,g,meta);
 P.post.history[0].story={fails:priorFails(l.id),future:Math.min(100,l.id+1),special:g.shadows||0,tools:g.toolsUsed};
 const reward8=finish8(l.id,stamp);
 if(stamp&&l.id%10===9&&!P.future)P.nextGift=true;
 if(l.id===1)P.learned=true;
 save();sfx('win');buzz(true);
 show('won',l.id===100?'王庭通关！':'关卡完成！',`<div class="stars">${[1,2,3].map(i=>`<div class="${i>n?'grey':''}">${gem(2)}</div>`).join('')}</div>
 <p>第 ${l.id} 关 · ${l.name}</p><div class="points">${g.score} 分</div>
 ${g.echoTotal?'<p class="success">时光回响额外消除了 '+g.echoTotal+' 格</p>':''}
 <div class="loot">${gem(14)} +${reward} ${stamp?'<i class="stamp pic1"></i> 邮票 +1':''}</div>
 <p>${g.movesLeft>=l.star3?'★':'☆'} 剩余 ${l.star3} 步　${n-1-Number(g.movesLeft>=l.star3)?'★':'☆'} ${l.task}</p>
 <p>奖励已寄到庭院的时光邮局</p>
 ${reward8}${celebrate79(l)}${btn('home','返回庭院')}`,null);
}
function undo(){return reverse6()}
function action(k){
 if(busy){if(k==='settings')caughtPause=true;return}
 sfx('click');
 if(handle8(k)||plus(k)||gardenAction(k))return;
 if(g?.practice&&k.startsWith('solo-'))return practice(true,k.slice(5));
 if(k.startsWith('set-')){const key=k.slice(4);P[key]=!P[key];save();audio();settings();return}
 if(k.startsWith('level-')){
   const id=+k.slice(6);
   if(P.match?.level===id)return resume();
   if(id<=P.level)stageIntro(id);
   return;
 }
 if(k.startsWith('enter-'))return boot(+k.slice(6));
 if(g&&g.tools[k]){
   chosen=null;draw();
   if(k==='shuffle'){const at=g.cells.findIndex(c=>!c.hole);move(at,at,k)}
   else{tool=tool===k?null:k;hud();hintLater()}
   return
 }
 switch(k){
 case 'practice':practice();break;
 case 'resetDemo':practice(true);break;
 case 'leave':leavePractice();break;
 case 'mute':P.music=P.sound=!(P.music||P.sound);save();home();break;
 case 'start':if(P.match||P.level<6)resume();else stageIntro(P.level);break;
 case 'map':map();break;
 case 'prev':map(chapter-1);break;
 case 'next':map(chapter+1);break;
 case 'settings':settings();break;
 case 'guide':guide();break;
 case 'close':close();break;
 case 'home':if(modal==='lost'&&standard()){delete P.match;save()}home();break;
 case 'blitz':blitzIntro();break;
 case 'runBlitz':startBlitz();break;
 case 'restart':
   if(g?.blitz)return startBlitz();
   if(modal==='settings'&&g.movesLeft<g.level.moves)show('confirm','重新挑战','<p>本局进度会清空，重新生成棋盘。</p>'+btn('retry','重新开始')+btn('settings','返回',true),'settings');
   else boot(g.level.id);
   break;
 case 'retry':if(g?.blitz)startBlitz();else boot(g.level.id);break;
 case 'skip':delete g.lesson;checkpoint();close();draw();hud();hintLater();break;
 case 'rescue':case 'undo':undo();break;
 case 'extra':if(!g.bought&&P.coins>=100){P.coins-=100;g.bought=true;g.movesLeft+=5;g.previous=null;checkpoint();close();hud()}break;
 case 'exportSave':exportSave();break;
 case 'importSave':importSave();break;
 case 'importCheck':importCheck();break;
 case 'importApply':importApply();break;
 case 'lang':try{RWI18n.toggle()}catch{}break;
 case 'copyCode':{
   const ta=$('#save-code'),note=$('#save-note');
   if(ta)copyText(ta.value).then(ok=>{
     if(!ok){ta.focus();ta.select();ta.setSelectionRange(0,ta.value.length)}
     if(note){note.textContent=ok?'已复制到剪贴板。':'当前环境无法自动复制，已选中全文，请长按或按 Ctrl+C 手动复制。';note.classList.toggle('bad',!ok)}
   });
   break;
 }
 }
}
document.addEventListener('click',e=>{const k=e.target.closest('[data-act]');if(k&&!k.disabled)action(k.dataset.act)});
dialog.addEventListener('cancel',e=>{e.preventDefault();if(modal==='study')leavePractice();else if(!['lost','won','dailyEnd','blitzEnd'].includes(modal))close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal&&!['lost','won','dailyEnd','blitzEnd'].includes(modal)){e.preventDefault();if(modal==='study')leavePractice();else close()}});
document.addEventListener('visibilitychange',()=>{audio();if(document.hidden&&g&&!g.practice&&!g.study&&!g.daily&&!modal)action('settings')});


// Interaction and playback
const tile=i=>$('#t'+i),specialID={rocket:6,tnt:7,propeller:8,light:9};
const loc=i=>'--x:'+i%8+';--y:'+(i>>3);
const duration=ms=>matchMedia('(prefers-reduced-motion: reduce)').matches?Math.round(ms*.35):ms;
function draw(f=R.frame(g),before=null){
 const board=$('#board');
 board.classList.remove('aim');
 board.innerHTML=f.cells.map((c,i)=>{
   const style=loc(i),lock=c.lockHP>0;
   if(c.hole)return `<div style="${style}" class="tile gap" id="t${i}" aria-hidden="true"></div>`;
   return `<div style="${style}" class="slot ${(i%8+(i>>3))%2?'alt':''} ${f.ice.includes(i)?'ice':''} ${f.vines&&f.vines.includes(i)?'vine':''}"></div><div id="t${i}" style="${style}" role="gridcell" aria-label="${lock?'时间锁':RWCore.SPECIAL_NAME[c.special]||RWCore.COLOR_NAME[c.type]}" class="tile${f.echo?.includes(i)?' ghost':''}${c.special?' special '+c.special+' '+(c.dir||''):''}${lock?' lock':''}${i===chosen?' selected':''}${c.cracked?' crack':''}">${c.special?'<i class="halo"></i>':''}${gem(lock?11:specialID[c.special]??c.type,c.dir)}${lock&&(c.lockTimer||c.lockHP>1)?'<b>'+(c.lockTimer?'⏱'+c.lockTimer:'×2')+'</b>':''}</div>`
 }).join('');
 if(g.daily)dailyMarks();else overlay(f);
 if(!before)return;
 const index=new Map(before.cells.map((c,i)=>[c,i]));
 f.cells.forEach((c,i)=>{
   if(c.hole||c.lockHP)return;let j=index.get(c);
   if(j===i)return;
   if(j!=null&&g.level.ports.length&&j%8!==i%8&&j<32&&i>=32&&(j%8+i%8===7)){
     const dx=(j%8-i%8)*100;
     tile(i).animate([{transform:'translate('+dx+'%,'+((j>>3)-(i>>3))*100+'%)'},
       {transform:'translate('+dx+'%,'+(3-(i>>3))*100+'%) scale(.15)',opacity:0,offset:.46},
       {transform:'translate(0,'+(4-(i>>3))*100+'%) scale(.15)',opacity:0,offset:.5},
       {transform:'none',opacity:1}],{duration:duration(290),easing:'ease-in-out'});return;
   }
   if(j==null&&c.special){tile(i).animate([{scale:.12,filter:'brightness(2.2)'},{scale:1.44,offset:.46},{scale:.92,offset:.77},{scale:1}],{duration:duration(330),easing:'ease-out'});return}
   const dx=j==null?0:j%8-i%8,dy=j==null?-Math.min(4,(i>>3)+1):(j>>3)-(i>>3);
   tile(i).animate([{transform:`translate(${dx*100}%,${dy*100}%)`,opacity:j==null?0:1},{transform:'translate(0,6%)',opacity:1,offset:.81},{transform:'none'}],{duration:duration(210),easing:'ease-in',delay:duration(i%8*3),fill:'backwards'});
 })
}
function mark(a){
 if(chosen!=null)tile(chosen).classList.remove('selected');
 chosen=a;if(a!=null)tile(a).classList.add('selected')
}
function tap(i){
 if(g.cells[i].hole){draw();hintLater();return}
 const t=T.step(g);
 if(t){
   if(i===t[0]&&i===t[1])return move(i,i);
   if(i===t[1]&&chosen===t[0])return move(chosen,i);
   mark(i===t[0]?i:null);hintLater();if(i!==t[0])toast(t[0]==='undo'?'点下方发光的沙漏':'跟随金色标记');return;
 }
 if(tool){move(i,i,tool);return}
 if(g.cells[i].lockHP){mark(null);hintLater();toast('消除旁边的棋子来破锁');return}
 if(chosen!=null&&R.adjacent(chosen,i)){move(chosen,i);return}
 if(g.cells[i].special){move(i,i);return}
 mark(chosen===i?null:i);sfx('click');hintLater()
}
function attach(){
 const board=$('#board');
 function cell(e){
   const rect=board.getBoundingClientRect(),size=rect.width/8;
   const col=Math.min(7,Math.max(0,Math.floor((e.clientX-rect.left)/size))),row=Math.min(7,Math.max(0,Math.floor((e.clientY-rect.top)/size)));
   return col+row*8;
 }
 board.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0||modal)return;
   e.preventDefault();stopHint();board.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,a:cell(e),x:e.clientX,y:e.clientY};
   if(!busy&&!tool){
     tile(drag.a).classList.add('selected');
     const kind=g.cells[drag.a].special;
     if(kind){
       board.classList.add('aim');board.style.setProperty('--shine',Powers.colors[kind]);
       R.aim(g,drag.a).forEach(i=>tile(i).classList.add('lit'));
       $('#guide').textContent=Powers.names[kind]+' · 松开引爆，滑动交换';
     }
   }
 };
 function slide(e,release){
   if(drag?.id!==e.pointerId)return;
   const {x,y,a}=drag,dx=e.clientX-x,dy=e.clientY-y,side=board.offsetWidth/8;
   if(tool){
     const k=cell(e);
     board.querySelectorAll('.tile').forEach((t,i)=>t.classList.toggle('target',tool==='row'?(i>>3)===(k>>3):tool==='col'?i%8===k%8:i===k));
     if(release){drag=null;tap(k)}return
   }
   const horiz=Math.abs(dx)>Math.abs(dy),dist=horiz?dx:dy;
   if(!release&&g.story&&g.echo&&!busy){
     const b=a+(horiz?1:8)*Math.sign(dist);
     hint8(a,Math.abs(dist)>=side*.2&&b>=0&&b<64&&R.adjacent(a,b)?b:a);return
   }
   if(Math.abs(dist)>=side*(release?.2:.34)){
     drag=null;
     const b=a+(horiz?1:8)*Math.sign(dist);
     if(b<0||b>63||!R.adjacent(a,b)){if(!busy){draw();hintLater()}return}
     if(busy)queued={a,b,time:performance.now()};else move(a,b);
   }else if(release){
     drag=null;if(!busy){draw();tap(a)}
   }else if(!busy&&!g.cells[a].lockHP)tile(a).style.transform=`translate(${dx*.65*unitScale()}px,${dy*.65*unitScale()}px) scale(1.04)`
 }
 board.onpointermove=e=>slide(e,false);board.onpointerup=e=>slide(e,true);
 board.onpointercancel=()=>{drag=null;if(!busy){draw();hintLater()}};
 let cursor=0;
 board.onkeydown=e=>{
   if(busy||modal)return;
   const d={ArrowUp:-8,ArrowDown:8,ArrowLeft:-1,ArrowRight:1}[e.key];
   if(d){
     e.preventDefault();const j=cursor+d;
     if(j<0||j>=64||!R.adjacent(j,cursor))return;
     if(e.shiftKey)move(cursor,j);cursor=j;
   }else if(e.key===' '||e.key==='Enter'){e.preventDefault();tap(cursor)}
   else if(e.key==='Escape'){e.stopPropagation();if(g.daily)home();else if(g.practice||g.study)leavePractice();else settings();return}
   board.querySelectorAll('.cursor').forEach(el=>el.classList.remove('cursor'));tile(cursor).classList.add('cursor');
 }
}
function unitScale(){const el=$('#screen');return el.offsetWidth/el.getBoundingClientRect().width}
function fx(cls,i,body,frames,ms,delay=0){
 const el=document.createElement('div'),box=tile(i).getBoundingClientRect(),scr=$('#screen').getBoundingClientRect(),scale=unitScale();
 el.className=cls;el.innerHTML=body;el.style.cssText=`left:${(box.left-scr.left+box.width/2)*scale}px;top:${(box.top-scr.top+box.height/2)*scale}px;--u:${box.width*scale}px`;
 $('#effects').append(el);el.animate(frames,{duration:duration(ms),delay:duration(delay),fill:'forwards',easing:'ease-out'}).finished.then(()=>el.remove(),()=>el.remove());
 if(delay)el.animate([{opacity:0},{opacity:0}],duration(delay))
}
function callout(text){
 const bar=$('#guide');
 bar.textContent=text;bar.classList.add('power-msg');
 bar.animate([{scale:.86},{scale:1.05},{scale:1}],duration(255));
}
function fireworks(w,f){
 const {effects,out,chain}=w;
 const plan=Powers.plan(w,f);ChronoFX.wave(w,f,plan);
 const {at,gather,events}=plan;
 sfx('match',{chain});buzz(effects.length>0);
 if(events.length){
   Powers.stage(events);
   const kinds=[...new Set(effects.map(e=>e.kind))];
   if(kinds.length){
     const key=effects.find(e=>e.kind==='light'&&e.targets)?.kind||kinds[0];
     const title={rocket:'火箭发射',tnt:'炸弹引爆',light:'彩虹光球',propeller:'螺旋桨出击'}[key];
     callout(title+' · 命中 '+at.size+' 格');
     for(const kind of kinds.slice(0,3)){
       const event=events.find(e=>kind==='tnt'?e.kind==='burst':e.kind===kind);
       setTimeout(()=>sfx(kind),duration(event?.start||0));
     }
     const impact=events.find(e=>e.kind==='burst');
     if(impact||kinds.includes('rocket')){
       setTimeout(()=>{
         if(!matchMedia('(prefers-reduced-motion:reduce)').matches)$('#field')?.animate([{transform:'none'},{transform:'translate(-3px,3px)'},{transform:'translate(3px,-2px)'},{transform:'translate(-1px,1px)'},{transform:'none'}],175);
         if(impact)buzz(true);
       },duration(impact?.start??80));
     }
   }
 }
 // Carry collected pieces to their own goal counter.
 const goalKeys=Object.keys(f.need).map(Number);
 if(g.level.crystalCount||f.ice.length)goalKeys.push(15);
 if(g.level.lockCount)goalKeys.push(11);
 const flown=new Set();
 function collect(id,i){
   if(flown.has(id)||!goalKeys.includes(id))return;
   const target=$('.goal img[src="assets/'+id+'.webp"]');if(!target)return;
   flown.add(id);
   const t=target.getBoundingClientRect(),o=tile(i).getBoundingClientRect();
   const dx=(t.x+t.width/2-o.x-o.width/2)*unitScale(),dy=(t.y+t.height/2-o.y-o.height/2)*unitScale();
   fx('fly',i,gem(id),[{transform:'scale(.9)'},{transform:'translate('+dx*.45+'px,'+(dy*.45-45)+'px) scale(.85)'},{transform:'translate('+dx+'px,'+dy+'px) scale(.45)',opacity:.5}],365,at.get(i)||0)
 }
 out.crystalsHit.forEach(i=>collect(15,i));out.brokenAt.forEach(i=>collect(11,i));
 out.removable.forEach(i=>{const c=f.cells[i];if(!c.special&&f.need[c.type])collect(c.type,i)});
 if(out.broken)sfx('lock');if(out.crystalsHit.length)sfx('crystal');
 const colors=['#ff4658','#22bbff','#ffdf33','#9bf235','#e888fa','#ff9f31'];
 for(const i of [...out.removable,...out.brokenAt]){
   const delay=at.get(i)||0, dest=gather.get(i);
   if(dest!=null){
     const dx=(dest%8-i%8)*100,dy=((dest>>3)-(i>>3))*100;
     tile(i).style.zIndex=6;
     tile(i).animate([{transform:'none'},{transform:'scale(1.12)',offset:.23,filter:'brightness(1.4)'},{transform:`translate(${dx}%,${dy}%) scale(.22)`,filter:'brightness(2.8)',opacity:.3}],{duration:duration(275),fill:'both',easing:'ease-in-out'});
     continue;
   }
   tile(i).animate([{scale:1},{scale:1.2,filter:'brightness(1.9)',offset:.27},{scale:.12,opacity:0}],{duration:duration(150),delay:duration(delay),fill:'both'});
   for(let j=0;j<(out.removable.length>15?2:5);j++){
     const theta=Math.random()*Math.PI*2,r=18+Math.random()*31;
     fx('spark',i,'',[{scale:1.1,background:j%2?'white':colors[f.cells[i].type]},{transform:`translate(${Math.cos(theta)*r}px,${Math.sin(theta)*r}px) rotate(130deg)`,opacity:0,scale:.38}],340,delay)
   }
 }
 const anchor=out.removable[0]??out.brokenAt[0]??27;
 if(out.gain)fx('gain',anchor,(chain>1?'×'+chain+'　':'')+'+'+out.gain,[{scale:.5},{scale:1.1,offset:.23},{translate:'-50% -150%',opacity:0}],620,at.get(anchor)||0);
 return plan.wait;
}
async function move(a,b,mode=null){
 if(busy||modal)return;
 if(g?.blitz&&(g.blitz.expired||g.blitz.ended||Date.now()>=g.blitz.endsAt)){blitzTick();return}
 if(g.cells[a]?.hole||g.cells[b]?.hole){draw();hintLater();return}
 if(g.daily?.ready){draw();hintLater();toast('点亮起的沙漏倒带');return}
 if(T.step(g)&&(!T.accept(g,a,b)||mode)){chosen=null;draw();hintLater();toast(T.step(g)[0]==='undo'?'点下方发光的沙漏':'请沿箭头滑动');return}
 busy=true;drag=null;stopHint();chosen=tool=null;
 const before=R.frame(g);draw(before);$('#guide').textContent=tip();
 if(!mode&&(g.cells[a].lockHP||g.cells[b].lockHP)){busy=false;toast('先消除时间锁旁的棋子');hintLater();return}
 const res=R.turn(g,a,b,mode);
 if(a!==b){
   const x=(b%8-a%8)*100,y=((b>>3)-(a>>3))*100;
   for(const [i,m] of [[a,1],[b,-1]]){
     tile(i).style.zIndex=i===a?7:6;
     tile(i).animate([{transform:'none'},{transform:`translate(${x*m}%,${y*m}%)`}],{duration:duration(114),iterations:res?1:2,direction:'alternate',fill:'both',easing:'ease-out'})
   }
   sfx(res?'swap':'bad');await sleep(duration(res?115:185));
 }
 if(res){
   historyFrames=[before,res.initial,...res.waves.map(w=>w.after)];
   if(g.anchor)anchorFrames.push(...historyFrames);else anchorFrames=[];
   trackTurn(res,mode);
   T.advance(g);let f=res.initial;draw(f,mode==='shuffle'?before:null);hud(f);
   if(mode){sfx('boosterShuffle');if(mode==='shuffle')await sleep(duration(260))}
   if(res.label){
     sfx('combo',{level:2});toast(res.resonance?L79('跨时组合','Time fusion')+' · '+res.label:res.label);
     for(const i of [a,b])tile(i).animate([{scale:1},{scale:1.36,transform:'translate('+((i===a?b%8-a%8:a%8-b%8)*32)+'%,'+((i===a?(b>>3)-(a>>3):(a>>3)-(b>>3))*32)+'%)',filter:'brightness(1.7)'},{scale:1}],duration(240));
     await sleep(duration(230))
   }
   for(const w of res.waves){
     if(w.chain===1&&res.burst)await pop8(res.burst);
     if(w.replay){tune('echo');await echoFlash(w.replay)}
     if(f.marks.length>w.after.marks.length)tune('seal');
     const time=fireworks(w,f);
     if(g.blitz&&w.chain>1&&!g.blitz.expired)g.blitz.endsAt+=duration(time);
     await sleep(duration(time));
     draw(w.after,f);hud(w.after);f=w.after;
     if(w.out.spawns.some(s=>s.special==='light'))$('#board').animate([{filter:'brightness(.68)'},{filter:'brightness(1.2)'},{filter:'none'}],duration(440));
     if(w.out.spawns.length){
       sfx('propsBurst');
       const born=w.out.spawns;
       Powers.stage(born.map(sp=>({kind:'born',idx:sp.landed,start:0,length:510,tint:Powers.colors[sp.special]})));
       const name=Powers.names[born[0].special];
       callout(name+'合成成功'+(born.length>1?' ×'+born.length:''));
       if(!g.practice&&!g.daily&&w.out.sandGain>0){
         sandFlight(born[0]);toast(name+' · 时之砂 +'+w.out.sandGain)
       }else if(w.chain===1&&!res.label)toast(name+'就绪');
       buzz(true);
     }
     await sleep(duration(w.out.spawns.length?365:w.chain>2?Math.max(105,205-w.chain*16):205))
   }
   if(res.echoed>=12||res.resonance){tune('echo');toast(res.resonance?L79('残影共鸣','Time fusion'):L79('完美回响','Perfect echo'));$('#board').animate([{boxShadow:'0 0 36px 10px #ffcd42',filter:'brightness(1.35)'},{filter:'none'}],duration(540))}
   if(res.attack)toast(res.attack==='ice'?L79('夜猫冻结了猫爪格','Dusk froze the paw marks'):res.attack==='counter'?L79('回响反击！','Echo counter!'):L79('挡住了夜猫！','Attack blocked!'));
   if(res.repeat)toast('重复了原来的一手，回响消散');
   if(res.freeze&&!g.daily&&!g.blitz){sfx('freeze');toast('时间冻结！交换不耗步')}
   if(res.shuffled){toast('没有可行交换，自动洗牌');draw(R.frame(g),f);await sleep(duration(265))}
 }
 draw();hud();busy=false;checkpoint();$('#guide').classList.remove('power-msg');
 if(g.daily){queued=null;caughtPause=false;if(res)resolveDaily(res);else hintLater();return}
 if(g.drill&&res&&(R.won(g)||!g.movesLeft||!g.echo)){
   queued=null;trialEnd8(!!res?.echoed&&(g.pal<2?!!res.burst:!!g.altered)&&!g.crystalMask.size);return
 }
 if(g.study&&!T.step(g)){queued=null;caughtPause=false;finishStudy();return}
 if(g.practice){g.movesLeft=999;g.freeze=0;caughtPause=false;queued=null;hintLater();return}
 if(g.infinite&&checkEndless())return;
 if(g.blitz){
   if(g.blitz.expired||g.blitz.left<=0){g.blitz.expired=false;g.blitz.ended=true;stopBlitzTimer();blitzEnd();return}
   if(caughtPause){caughtPause=false;settings();return}
   hintLater();
   if(queued){const q=queued;queued=null;if(performance.now()-q.time<500)move(q.a,q.b)}
   return
 }
 if(!g.infinite&&!g.drill&&(R.won(g)||(!g.movesLeft&&!g.freeze))){queued=null;caughtPause=false;end(R.won(g));return}
 if(caughtPause){caughtPause=false;settings();return}
 hintLater();
 if(queued){const q=queued;queued=null;if(performance.now()-q.time<500)move(q.a,q.b)}
}
home();
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
 let dir=location.pathname.replace(/site\/dist\/(index\.html)?$/,'');if(!dir.endsWith('/'))dir+='/';
 addEventListener('load',()=>{navigator.serviceWorker.register(dir+'sw.js').catch(()=>{})},{once:true});
}
if(window.webkit?.messageHandlers?.impact){
 const mode=new URLSearchParams(location.search).get('demo');
 if(mode==='map')map();
 if(mode==='tutorial')guide();
 if(mode==='game')boot(1);
 if(mode==='pregame')stageIntro(10);
 if(mode==='login')roster8();
}

