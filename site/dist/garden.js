'use strict';
const T=TimeGarden;
const cleared=()=>Object.keys(P.stars).length;
// Small enamel post box with an opening letter and a wax seal.
function envelope(){
 return '<span class="envelope" aria-hidden="true"><i></i><b>★</b></span>';
}
function mailbox(){
 const b=P.post, f=b.flight;
 if(b.letters)return '领取奖励';
 if(f)return f.due>P.stats.wins?'在途 · '+(f.due-P.stats.wins):'待开局';
 return '时光邮局';
}
function garden(){
 const b=P.post,view=P.sky||0;
 $('#screen').dataset.sky=view;
 const weather=$('#weather');
 weather.innerHTML=Array.from({length:27},(_,i)=>`<i style="--l:${(7+i*53)%100}%;--sec:${5+i%6}s;--lag:-${i*1.73}s"></i>`).join('');
 const fresh=!P.learned;
 return `<button class="postBtn ${b.letters?'mailReady':''}" data-act="post" aria-label="${mailbox()==='时光邮局'?'时光邮局':'时光邮局 '+mailbox()}">
  ${envelope()}${b.letters?'<em>'+b.letters+'</em>':''}<span>${mailbox()}</span></button>
  <button class="albumBtn" data-act="album"><i class="stamp pic${view}"></i><span>时光相册</span>${T.times.some(([x],i)=>x&&cleared()>=x&&i>(P.seen||0))?'<em>!</em>':''}</button>
  ${fresh?'<button class="teachBtn" data-act="study-1">'+gem(10)+'时之砂教学</button>':'<button class="teachBtn" data-act="daily">'+gem(10)+'每日时谜</button>'}`;
}
function giftLabel(type){return type==='sand'?'开局多 2 粒时之砂':'首次回响连续触发两次'}
function post(note=''){
 const b=P.post,f=b.flight,wait=f?Math.max(0,f.due-P.stats.wins):0;
 const ready=f?(wait?'再赢 '+wait+' 局送达':(g?.delivery||P.match?.delivery?'本局已启用':'下次开新局送达')):'';
 const collect=b.letters?`<div class="letter"><strong>来自第 ${b.last.id} 关的信</strong>
 <p>${b.last.echo?'你让 '+b.last.echo+' 格棋子再次消除了。':'小雪鸮捎来了你的通关奖励。'}</p>
 <div class="loot">${gem(14)} +${b.coins} ${b.unread?'<i class="stamp pic1"></i> +'+b.unread:''}</div>
 ${btn('claim','收下'+(b.letters>1?'全部 '+b.letters+' 封':'奖励'))}</div>`:'';
 const send=(type,k,title,desc)=>`<button data-act="send-${type}" class="send" ${!b.stamps?'disabled':''}>${gem(k)}<span><b>${title}</b><small>${desc}</small></span>›</button>`;
 show('post','时光邮局',`${collect}${note?'<p class="success">'+note+'</p>':''}
 <div class="letterTitle">寄给未来的自己 <span>邮票 × ${b.stamps}</span></div>
 ${f?`<div class="flight">${envelope()}<b>${ready}</b><p>${giftLabel(f.type)}<br>这份礼物保留到通关。</p></div>`:
 `<p>每关首次通关送一张邮票。用一张寄出一份礼物，选好后由小雪鸮送达。</p>
 ${send('sand',10,'下一局 · 沙漏补给','开新局多 2 粒时之砂')}
 ${send('double',9,'再赢两局 · 双重回响','之后开新局，首次回响触发两次')}`}
 <button class="plain" data-act="daily">挑战每日时谜</button><button class="plain" data-act="close">回到庭院</button>`);
}
function album(i=P.sky||0){
 const [min,name,story]=T.times[i],n=cleared(),unlocked=min<=n;
 P.seen=T.times.filter(t=>t[0]<=n).length-1;save();
 show('album','时光相册',`<div class="memory pic${i}"><strong>${name} · 钟楼庭院</strong></div>
 <p>${unlocked?story:'再通过 '+(min-n)+' 个新关卡，就能找回这段时光。'}</p>
 <div class="prints">${T.times.map(([count,label],j)=>`<button class="${i===j?'viewed':''} ${n<count?'closed':''}" data-act="sky-${j}" aria-label="${label}"><i class="stamp pic${j}"></i>${n<count?count+' 关':label}</button>`).join('')}</div>
 ${unlocked?btn('setSky-'+i,i===P.sky||(!i&&!P.sky)?'返回庭院':'设为主页 · '+name):btn('close','返回庭院',true)}`);
}
function gardenAction(k){
 if(k==='daily'){boot(2,T.daily());return true}
 if(k==='riddleHelp'){dailyHelp();return true}
 if(k.startsWith('study-')){study(+k.slice(6));return true}
 if(k.startsWith('sky-')){album(+k.slice(4));return true}
 if(k.startsWith('setSky-')){P.sky=+k.slice(7);save();home();sfx('rewindEnd');return true}
 if(k==='album'){album();$('.albumBtn em')?.remove();return true}
 if(k==='post'){post();return true}
 if(k==='claim'){
   if(T.claim(P)){save();home();sfx('propsBurst');buzz(true);post('奖励已收下')}
   return true
 }
 if(k.startsWith('send-')){
   if(T.send(P,k.slice(5))){save();home();sfx('rewindEnd');post('信已寄出！')}
   return true
 }
 return false;
}
function study(id){
 if(!g?.study)parked=g;
 const demo=R.create(id);T.teach(demo);demo.study=true;boot(id,demo);
}
function finishStudy(){
 const id=g.level.id;
 if(id===1)P.learned=true;
 save();stopHint();sfx('win');
 show('study','练习完成',`<div class="loot">${gem(10)}${T.lessons[id][0]}</div><p>${id===1?'倒带取回了火箭和步数，再用回响多清了一行。':'试试在正式关卡里换一种走法。'}<br>原对局和存档不变。</p>${btn('leave',parked?'返回原对局':'回到庭院')}${id<6?btn('study-'+(id+1),'练习 · '+T.lessons[id+1][0],true):''}`,'leave');
}
function clockText(){
 if(T.step(g)&&T.step(g)[0]!=='undo'&&!g.echo)return '时之砂';
 if(g.echo)return '回响 '+g.echo.length+' 格'+(g.doubleEcho?' ×2':'');
 if(!g.sand)return '再走 '+(3-(g.refill||0))+' 步补砂';
 if(g.freeze)return '冻结中';
 return g.record?.length?'倒带 · '+g.record.length+' 格':'时之砂';
}
function teachMarks(){
 const board=$('#board'),t=T.step(g);
 board.querySelectorAll('.teacher,.lessonTarget').forEach(e=>e.classList.remove('teacher','lessonTarget'));
 board.classList.toggle('learning',!!t);
 if(!t)return;
 const [a,b]=t;
 if(a==='undo')return;
 const src=tile(a);
 src.classList.add('teacher');tile(b).classList.add('lessonTarget');
 src.dataset.sign=a===b?'点':b-a===1?'→':b-a===-1?'←':b>a?'↓':'↑';
 src.style.setProperty('--mx',(b%8-a%8)*50+'%');
 src.style.setProperty('--my',((b>>3)-(a>>3))*50+'%');
}
async function echoFlash(indices){
 sfx('rewindEnd');buzz(true);
 callout('时光回响 · 再消 '+indices.length+' 格');
 const board=$('#board');
 board.classList.add('returning');
 for(const i of indices){
   tile(i).classList.add('ghost');
   tile(i).animate([{scale:1},{scale:1.14,filter:'brightness(1.65)'},{scale:1}],{duration:duration(330),delay:duration((i%8)*19)});
 }
 await sleep(duration(460));board.classList.remove('returning');
}
function sandFlight(sp){
 const source=tile(sp.landed).getBoundingClientRect(),dest=$('[data-act="undo"]').getBoundingClientRect();
 const dx=(dest.x+dest.width*.24-source.x-source.width/2)*unitScale(),dy=(dest.y+dest.height/2-source.y-source.height/2)*unitScale();
 fx('fly hour',sp.landed,gem(10),[{scale:.3},{scale:1.22,offset:.25},{transform:'translate('+dx+'px,'+dy+'px)',scale:.75}],460);
}
function setupDaily(){
 $('.gamebar').innerHTML=round('home','left','返回庭院')+'<strong>时谜 · '+g.daily.name+'</strong>'+round('riddleHelp','book','时谜规则');
 $('.panel').innerHTML='<div class="riddleSteps"><b>① 紫环</b><i>›</i><b>② 倒带</b><i>›</i><b>③ 金环</b></div>';
 $('.dock').innerHTML='<button data-act="undo" class="tool" aria-label="时之砂倒带">'+gem(10)+'<strong>倒带 × 1</strong></button><button data-act="riddleHelp">看提示</button><button data-act="daily">重试</button>';
 $('.dock').classList.add('riddleDock');
}
function dailyHud(){
 const button=$('.riddleDock .tool');
 button.disabled=!g.daily.ready;
 button.classList.toggle('call',!!g.daily.ready);
 button.querySelector('strong').textContent=g.rewinds?'回响就绪':'倒带 × 1';
 document.querySelectorAll('.riddleSteps b').forEach((el,i)=>el.classList.toggle('now',i===(g.rewinds?2:g.daily.ready?1:0)));
}
function dailyMarks(){
 for(const key of ['first','second']){
  for(const i of g.daily[key]){
   const node=document.createElement('span');
   node.className='ring '+key;node.style.cssText=loc(i);
   $('#board').append(node);
   tile(i).setAttribute('aria-label',(key==='first'?'紫环 ':'金环 ')+tile(i).getAttribute('aria-label'));
  }
 }
}
function dailyHelp(){
 show('dailyHelp','一粒砂，两种走法','<p>第一手一次击中所有紫环，点沙漏恢复原盘。第二手击中所有金环，之前的紫环会由回响接力。</p><p>两手都只计算第一波消除，后续掉落连锁不计。每天首次解开可得一张邮票。</p><p class="success">'+g.daily.hint+'</p>'+btn('close','继续解谜'));
}
function resolveDaily(res){
 const result=T.checkDaily(g,res),day=g.daily.day;
 g.freeze=0;g.sand=g.rewinds?0:1;
 if(result==='undo'){g.daily.ready=true;dailyHud();hintLater();toast('紫环已点亮');return}
 const won=result==='won',prize=won&&T.payDaily(P,day);
 if(prize)save();
 sfx(won?'win':'bad');
 show('dailyEnd',won?'时谜解开了':'还差一点',won?'<div class="loot"><i class="stamp pic1"></i>'+(prize?'邮票 +1':'今日邮票已领取')+'</div><p>紫环与金环在两段时间里同时亮起。</p>'+btn('home','回到庭院')+btn('daily','再试一次',true):
 '<p>第一波没有击中所有'+(g.rewinds?'金环':'紫环')+'。连锁不计入目标。</p><p class="success">'+g.daily.hint+'</p>'+btn('daily','重新解谜')+btn('home','回到庭院',true),null);
}
