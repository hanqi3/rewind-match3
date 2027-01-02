// Animated decorations in the native 1672 × 941 coordinate system of garden.webp.
// Keep each SVG self-contained: previews and the live garden can coexist.
(function(root){
'use strict';
let instance=0;
const paints=[
 ['#ff427a','#a72153','#1abab8','#057c91'],
 ['#ff8c18','#dc4430','#6d71f5','#5537a4'],
 ['#9267fc','#6233ce','#45c1f7','#217ac4'],
 ['#23cca7','#007f99','#4c6dff','#333da8'],
 ['#e261e7','#a02693','#ff9749','#d95512'],
 ['#ff7999','#cb4678','#4ec47b','#0c8d6d'],
 ['#36b9ff','#205ed4','#c57ffe','#7b36d5'],
 ['#f8483e','#af1c4c','#3674c8','#1d3869'],
 ['#955bf4','#4b2db8','#08d7e0','#067bb3'],
 ['#ffa513','#dd4a1e','#ce3371','#7c1c58']
];
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const E=(x,y,rx,ry,c,a='')=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+c+'" '+a+'/>';
const S=(x,y,r=5,c='#fffbd1')=>`<g transform="translate(${x} ${y}) scale(${r/10})"><path class="ca-spark" fill="${c}" d="M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12"/></g>`;
function render({looks=[],parts=[],era=1,chapter=1,mail=false,preview=false}={}){
 const [flora,fountain,lights,balloon,house]=parts;
 const ch=Math.max(1,Math.min(10,Math.round(+chapter)||1));
 const [petal,berry,tile,ink]=paints[ch-1];
 const id='ca'+(++instance)+'_';
 // A Pages entry point may carry a base tag that points inside the asset folder.
 const doc=typeof document!=='undefined'&&document.querySelector('base')?document.URL.split('#')[0].replace(/[&"'()<>\s]/g,c=>'&#'+c.charCodeAt(0)+';'):'';
 const ref=k=>'url('+doc+'#'+id+k+')';
 const stops=cols=>cols.map((c,i)=>'<stop offset="'+i/(cols.length-1)+'" stop-color="'+c+'"/>').join('');
 const grad=(k,...cols)=>`<linearGradient id="${id+k}" x2="0" y2="1">${stops(cols)}</linearGradient>`;
 const ball=(k,...cols)=>`<radialGradient id="${id+k}" cx=".32" cy=".19" r=".87">${stops(cols)}</radialGradient>`;
 const gold=ref('gold'),orb=ref('orb'),pearl=ref('pearl'),water=ref('water'),roof=ref('roof'),pink=ref('pink');
 const defs=`<defs>
  ${grad('gold','#fffee3','#ffe866','#ffbb22','#ec8614','#bb550d')}
  ${ball('orb','#ffffff','#fff481','#fda918','#c45511')}
  ${ball('pearl','#ffffff','#fffaec','#fad8af','#ce7363')}
  ${ball('water','#faffff','#54fcff','#16c2ed','#2370d4')}
  ${ball('pink','#fff8cc',petal,berry)}
  ${grad('roof','#fff5c8',tile,tile,ink)}
  ${ball('green','#ecff8f','#7ecb1f','#218a26','#096c44')}
  ${ball('clock','#fffeea','#fff9cd','#ffe292')}
  ${grad('vapor','#fff','#d1f3ff','#95deff')}
  <radialGradient id="${id}lamp"><stop stop-color="#ffffda" /><stop offset=".24" stop-color="#fff16a" stop-opacity=".92"/><stop offset="1" stop-color="#ffb243" stop-opacity="0"/></radialGradient>
 </defs>`;
 const now=new Date(),t=now.getHours()*3600+now.getMinutes()*60+now.getSeconds();
 const clock=`<g transform="translate(839.7 446)">
  ${E(0,0,47.2,47.2,ref('clock'),'stroke="#dc8a19" stroke-width="1.7"')}
  ${repeat(12,i=>`<rect x="-1.8" y="-44" width="3.6" height="${i%3?6:9}" rx="1.5" fill="#d98819" transform="rotate(${i*30})"/>`)}
  ${[43200,3600,60].map((period,i)=>`<g transform="rotate(${t%period*360/period})"><g class="ca-hand" style="animation-duration:${period}s">${i===2?'<path stroke="#ff6952" stroke-width="1.45" d="M0 12V-40"/>'+E(0,-35,2.1,2.1,petal):`<path fill="${gold}" stroke="#ad580e" stroke-width="1.2" d="M-2.4 4L-2.4 -${i?30:20}H-5L0 -${i?38:29}L5 -${i?30:20}H2.4V4Z"/>`}</g></g>`).join('')}
  ${E(0,0,7,7,orb,'stroke="#be660c" stroke-width="1"')}${E(0,0,3.3,3.3,water)}
  ${lights?E(0,0,55,55,'none','class="ca-clock" stroke="#fff98f" stroke-linecap="round" stroke-width="3.4" stroke-dasharray="1 13.4"'):''}
 </g>`;
 const clouds=[[610,372,.78],[1023,289,.52],[960,408,.63],[479,273,.89],[1180,337,.91]].map(([x,y,s],i)=>`<g transform="translate(${x} ${y}) scale(${s})"><path class="ca-cloud" style="animation-delay:-${i*9}s" fill="${ref('vapor')}" opacity=".79" d="M-85 3Q-91-11-60-12Q-57-35-34-28C-16-79 42-59 44-26Q72-32 77-12Q103-10 93 2C67 14-62 16-85 3Z"/></g>`).join('');
 const lantern=(x,y,n)=>`<g transform="translate(${x} ${y})" class="ca-lamp" style="animation-delay:-${n*.48}s">${E(0,0,26,31,ref('lamp'))}${E(0,0,3,4,'#ffffea')}</g>`;
 const windows=[[698,520],[978,520],[696,610],[978,610],[612,625],[1061,624],[824,626],[853,626]].map(([x,y],i)=>lantern(x,y,i)).join('');
 const strings=[-1,1].map(d=>`<g transform="translate(840 514) scale(${d} 1)"><path d="M53 0Q108 100 177 10" fill="none" stroke="#ab6219" stroke-width="2.8"/>${repeat(6,i=>{
  const u=(i+.5)/6, v=1-u;
  const x=53*v*v+216*u*v+177*u*u,y=200*u*v+10*u*u;
  return `<g transform="translate(${x} ${y})"><path d="M0 0V6" stroke="#af6414" stroke-width="2.5"/>${E(0,10,15,15,ref('lamp'),'class="ca-lamp" style="animation-delay:-'+i*.3+'s"')}${E(0,10,5.7,7,i%2?orb:pink,'stroke="#fffbbe" stroke-width="1.6"')}</g>`;
 })}</g>`).join('');
 const aerostat=`<g transform="translate(965 350) scale(.89)">
 <g class="ca-balloon">
 <path d="M-18 18L-11 44H11L18 18M0 18V44" stroke="#95501e" stroke-width="2.5" fill="none"/>
 <path d="M-14 41H14L11 57Q0 61-11 57Z" fill="${gold}" stroke="#aa5711" stroke-width="2.1"/>
 <rect x="-16" y="40" width="32" height="6" rx="3" fill="${orb}"/>
 <path d="M-16 25C-21 12-44 5-44-25A44 41 0 1 1 44-25C44 3 22 13 16 25Z" fill="${pink}" stroke="${berry}" stroke-width="2"/>
 <path d="M-9 24C-34-10-42-55 0-66C40-55 37-11 8 24Z" fill="${pearl}"/>
 <path d="M-5 24C-10 6-20-56 0-66C20-56 10 8 5 24Z" fill="${pink}"/>
 <path d="M-42-11Q-28 3-18-9Q0 10 18-9Q33 4 42-11" fill="none" stroke="#ffcb31" stroke-width="4"/>
 ${E(0,-2,7,7,orb)}${E(0,-2,4,4,water)}${E(0,24,19,5,gold)}
 <path d="M-34-29Q-32-47-17-54" fill="none" stroke="white" stroke-linecap="round" stroke-width="5" opacity=".62"/>
 ${S(-32,-50,9)}
 </g></g>`;
 const basin=`<g transform="translate(721 693)" stroke-linejoin="round">
 ${E(0,5,54,12,'#75321755')}${E(0,-2,43,12,orb)}
 <path d="M-52-25Q-47 5 0 7Q47 5 52-25Z" fill="${pearl}" stroke="#d77b27" stroke-width="2.4"/>
 ${E(0,-23,54,14,gold)}${E(0,-24,48,10,water,'stroke="#fffabc" stroke-width="2"')}
 <path d="M-13-24Q-2-35-10-57H10Q2-35 13-24Z" fill="${gold}"/>
 <path d="M-31-59Q-26-42 0-41Q26-42 31-59Z" fill="${pearl}"/>
 ${E(0,-58,33,8,gold)}${E(0,-59,29,6,water)}
 ${[-1,1].map(d=>`<g transform="scale(${d} 1)">
 <path d="M0-63C10-112 28-92 22-60M19-60Q38-62 35-23" fill="none" stroke="#3be1ff" stroke-width="6.5" stroke-linecap="round"/>
 <path d="M0-63C10-112 28-92 22-60M19-60Q38-62 35-23" class="ca-stream" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="9 12" stroke-linecap="round"/>
 ${E(35,-23,8,3,'#adffff')}${E(41,-29,2.5,3.4,'#fff','class="ca-splash"')}
 </g>`).join('')}
 ${E(0,-71,10,12,orb)}${E(0,-70,6,7,water)}
 ${S(1,-85,12)}${S(-38,-42)}${S(21,-17,7)}
 </g>`;
 const cottage=`<g transform="translate(955 692)">
 ${E(0,6,51,11,'#73250955')}
 <rect x="-39" y="-66" width="78" height="73" rx="14" fill="${pearl}" stroke="#a95622" stroke-width="2.2"/>
 <path d="M-39 -51Q0 -51 39-51V-39Q0 -53-39-39Z" fill="#9f3e2233"/>
 <path d="M-27 4V-17A27 27 0 0 1 27-17V4Z" fill="${gold}" stroke="#b56019" stroke-width="2"/>
 ${E(0,-17,20,20,'#69312a')}${E(0,-13,17,16,'#401f2d')}
 <rect x="-30" y="-2" width="60" height="9" rx="4.5" fill="${gold}"/>
 <path d="M-50-52Q-29-113 0-106Q34-107 50-52Q0-44-50-52Z" fill="${roof}" stroke="${ink}" stroke-width="2"/>
 <path d="M-49-55Q-24-47-13-57Q0-45 13-57Q25-47 49-55" stroke="url(${doc}#${id}gold)" stroke-width="8" fill="none" stroke-linecap="round"/>
 ${E(0,-108,9,8,orb)}${E(0,-77,13,14,orb)}${E(0,-77,9,10,lights?'#ffffa0':water)}
 <path d="M-9-77H9M0-87V-67" stroke="#ffc739" stroke-width="2"/>
 ${lights?lantern(0,-74,1):''}${S(-29,-78,7)}
 </g>`;
 const buds=[-1,1].map(d=>`<g transform="translate(838 694) scale(${d} 1)">
 ${repeat(13,i=>{
  const x=87+i*10.3,y=6+Math.sin(i*.7)*7+i*1.3;
  return `<g transform="translate(${x} ${y}) scale(${.72+(i%3)*.15})">
  ${E(0,5,18,11,ref('green'))}${E(4,1,14,10,ref('green'))}
  <g class="ca-bloom" style="animation-delay:-${i*1.65}s">
  ${repeat(5,j=>E(0,-7,5.5,7,[pink,pearl,orb,roof][(i+ch)%4],'transform="rotate('+72*j+')"'))}
  ${E(0,0,5,5,orb)}</g></g>`;
 })}</g>`).join('');
 const future=era===2?`<g transform="translate(840 446)">
 ${repeat(2,i=>`<g class="ca-orbit" style="animation-duration:${i?15:26}s"><ellipse cx="0" cy="0" rx="${i?77:93}" ry="${i?77:93}" fill="none" stroke="#f8ffeb" stroke-width="1.65" opacity=".83" stroke-dasharray="${i?'2 11':'62 23'}"/>${E(i?77:-93,0,8,8,i?orb:water)}${S(0,i?-77:93,13)}</g>`)}
 </g>`:'';
 const pennants=lights&&ch>1?[-1,1].map(d=>`<g transform="translate(840 510) scale(${d} 1)">
 <path d="M38 2H59V68L49 59L38 68Z" stroke="#ffe494" stroke-width="2.5" fill="${roof}"/>
 ${S(48.5,28,8,'#fff3a2')}</g>`).join(''):'';
 const style=(k,content)=>'<g style="filter:hue-rotate('+([0,95,222][looks[k]]||0)+'deg) saturate('+(looks[k]?1.35:1)+')" transform="translate(836 570) scale('+([1,1.05,.93][looks[k]]||1)+') translate(-836 -570)">'+content+'</g>';
 const world=`<svg class="ca-world" aria-hidden="true" viewBox="0 0 1672 941" preserveAspectRatio="xMidYMid slice">${defs}${clouds}${balloon?style(3,aerostat):''}${clock}${future}${lights?style(2,windows+strings+pennants):''}${fountain?style(1,basin):''}${house?style(4,cottage):''}${flora?style(0,buds):''}</svg>`;
 const side=d=>`<g transform="scale(${d} 1)">
   <g class="ca-flap">
    <path d="M25-6C50-30 65-38 56-12Q67-5 52 7Q54 22 30 21Z" fill="${ref('feather')}" stroke="#753f54" stroke-width="2.3"/>
    <path d="M35-6Q42-5 56-13M38 10Q43 11 53 5" stroke="#d3a381" stroke-width="2.5" fill="none"/>
   </g>
   ${E(15,35,10,6,orb,'stroke="#a6562c" stroke-width="2"')}
  </g>`;
 const eye=d=>`<g transform="translate(${d*15} -6)">
    ${E(0,0,17,18,ref('feather'))}
    <g class="ca-wink">
     ${E(0,0,12.9,14.8,'white','stroke="#8b5345" stroke-width="1.8"')}
     ${E(d*-1,.7,10,12.5,ref('iris'))}
     ${E(d*-1,0,8,9,'#31182e')}
     ${E(-4,-5,4.1,4.1,'white')}${E(3,3,1.9,1.9,'white')}
    </g>
    ${E(5*d,13.4,6,2.2,'#ffaea0','opacity=".7"')}
   </g>`;
 const goggles=d=>`<g transform="translate(${d*16} -33) rotate(${d*20})">
   ${E(0,0,16,10.5,gold,'stroke="#77412b" stroke-width="2.5"')}${E(0,-1,11,6.4,ref('lens'),'stroke="#9e5516" stroke-width="1.7"')}
   <path d="M-6-3Q-4-5 2-5" stroke="white" stroke-width="2.2" fill="none" stroke-linecap="round"/>
   </g>`;
 const body=`<svg class="ca-bird" viewBox="-65 -54 130 110" aria-hidden="true">
 <defs>
 ${ball('feather','#ffffff','#fffdf7','#ffeace','#cc8a79')}
 ${grad('lens','#04536d','#07c4c9','#69ffeb')}
 ${grad('iris','#391727','#552122','#e98812','#ffcb48')}
 </defs>
 <g class="ca-bob">
 ${side(-1)+side(1)}
 ${E(0,13,31,25,ref('feather'),'stroke="#794450" stroke-width="2"')}
 <path d="M-27 7Q3 23 28 6V15Q19 23 1 22Q-20 23-27 14Z" fill="${roof}" stroke="${ink}" stroke-width="1.5"/>
 ${E(0,21,6,6,orb)}${E(0,21,3,3,water)}
 <g class="ca-nod">
 <path d="M-35-14C-26-41-14-37-8-37C-11-53-3-52 0-42Q18-58 11-40C33-37 44-11 34 3Q27 16 0 16Q-43 14-35-14Z" fill="${ref('feather')}" stroke="#784052" stroke-width="2.3"/>
 ${eye(-1)+eye(1)}
 <path d="M-7 2Q0-7 7 2Q2 18-7 2Z" fill="${gold}" stroke="#ab471a" stroke-width="1.5"/>
 <path d="M-34-20Q-4-43 35-21" stroke="#713627" stroke-width="8" fill="none"/>
 ${goggles(-1)+goggles(1)}
 </g>
 ${mail?`<g transform="translate(0 26) rotate(-8)">
 <rect x="-22" y="-13" width="44" height="27" rx="4" fill="#ffebb1" stroke="#ba5918" stroke-width="2.5"/>
 <path d="M-21-11L0 4L21-11" fill="#fffcef" stroke="#df8828" stroke-width="2.2"/>
 ${E(0,3,6,6,pink,'stroke="#ffc72d" stroke-width="2"')}${S(0,3,3)}
 </g>`:''}
 </g></svg>`;
 return `<div aria-hidden="${!!preview}" class="ca-stage ca-era-${+era===2?2:+era===0?0:1}">${world}${preview?`<div class="ca-owl">${body}</div>`:`<button type="button" class="ca-owl${mail?' ca-letter':''}" data-act="owl" aria-label="小雪鸮${mail?'带来了信件':''}">${body}</button>`}</div>`;
}
root.CourtArt={render};
})(typeof window==='undefined'?globalThis:window);
