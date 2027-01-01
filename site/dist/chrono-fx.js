/* The hourglass. All drawing uses board coordinates, never changing game state. */
(function(root){
'use strict';
const TAU=2*Math.PI, X=i=>i%8+.5,Y=i=>Math.floor(i/8)+.5;
const clamp=t=>Math.max(0,Math.min(t,1)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const colors=['#ff5b77','#27c6ff','#ffcf20','#81de26','#d076ff','#ff8e2b'];
const valid=c=>c&&!c.hole;
const ids={rocket:6,tnt:7,propeller:8,light:9};
const spriteOf=c=>c.lockHP?11:ids[c.special]??c.type;
const img=[];
function sprite(n){
  if(!img[n]){
    const s=new Image();s.src='assets/'+n+'.webp';img[n]=s;
  }
  return img[n];
}
function reduced(){return root.matchMedia?.('(prefers-reduced-motion:reduce)').matches}
function viewport(board){
  const layer=document.createElement('canvas');
  const side=Math.min(1080,Math.round(board.offsetWidth*Math.min(2,root.devicePixelRatio||1)));
  if(!side)return;
  layer.width=layer.height=side;
  layer.className='chrono-film';
  layer.setAttribute('aria-hidden','true');
  const c=layer.getContext('2d');if(!c)return;
  c.setTransform(side/8,0,0,side/8,0,0);c.lineCap='round';
  board.appendChild(layer);
  return {c,layer};
}
function ring(c,x,y,r,w,color,a=0,b=TAU,back=false){
  c.beginPath();c.arc(x,y,r,a,b,back);c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function dot(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill();
}
function line(c,x,y,u,v,w,col){
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function glint(c,x,y,r,color){
  c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r*.19,y-r*.15);c.lineTo(x+r*.84,y);
  c.lineTo(x+r*.19,y+r*.15);c.lineTo(x,y+r);c.lineTo(x-r*.19,y+r*.15);
  c.lineTo(x-r*.84,y);c.lineTo(x-r*.19,y-r*.15);c.closePath();c.fillStyle=color;c.fill();
}
function gem(c,cell,x,y,s,alpha){
  if(alpha<=.01||s<=0)return;
  const im=sprite(spriteOf(cell));if(!im.naturalWidth)return;
  c.save();c.translate(x,y);c.globalAlpha=clamp(alpha);
  if(cell.lockHP){
    c.fillStyle='#514885';c.fillRect(-s*.53,-s*.53,s*1.06,s*1.06);
  }else if(cell.special)dot(c,0,0,.5*s,'#fff7c4');
  if(cell.dir==='h'&&cell.special==='rocket')c.rotate(Math.PI/2);
  c.drawImage(im,-s*.5,-s*.5,s,s);c.restore();
}
// Live frames share object identities. Checkpoints may instead contain plain clones.
function path(from,to){
  const a=from.cells,b=to.cells,ends=new Map(),taken=new Set(),matches=new Map();
  const same=(u,v)=>valid(u)&&valid(v)&&spriteOf(u)===spriteOf(v)&&u.dir===v.dir;
  const pair=(i,j)=>{taken.add(j);matches.set(i,j)};
  b.forEach((v,i)=>{if(valid(v))ends.set(v,i)});
  a.forEach((v,i)=>{if(valid(v)&&ends.has(v))pair(i,ends.get(v))});
  const identified=matches.size>0;
  // Select the nearest surviving pieces without crossing a lock. A displaced
  // horizontal pair in a restored final swap can be recognized independently.
  a.forEach((v,i)=>{
    if(!valid(v)||matches.has(i))return;
    if(identified&&!v.lockHP)return;
    if(same(v,b[i])&&!taken.has(i)){pair(i,i);return}
    if(i%8!==7&&same(v,b[i+1])&&same(a[i+1],b[i])&&!taken.has(i+1)&&!taken.has(i)&&!matches.has(i+1)){
      pair(i,i+1);pair(i+1,i);return;
    }
    for(let j=i-8;j>=0;j-=8){
      if(b[j]?.lockHP)break;
      if(!taken.has(j)&&same(v,b[j])){pair(i,j);break}
    }
  });
  const survivors=[],exiting=[],forming=[];
  a.forEach((v,i)=>{
    if(!valid(v))return;
    const j=matches.get(i);
    if(j==null)exiting.push({v,i});
    else survivors.push({v:b[j],i,j});
  });
  b.forEach((v,i)=>{if(valid(v)&&!taken.has(i))forming.push({v,i})});
  const ice=[...(to.ice||[])].filter(i=>!from.ice?.includes(i));
  return {survivors,exiting,forming,ice};
}
function reconstruct(c,p,t){
  const u=smooth(clamp(t*1.25)),v=smooth(clamp((t-.28)/.72));
  c.globalAlpha=v*.64;
  for(const i of p.ice){
    c.fillStyle='#40f6ff';c.fillRect(X(i)-.46,Y(i)-.46,.92,.92);
    c.strokeStyle='#fff';c.lineWidth=.05;c.strokeRect(X(i)-.46,Y(i)-.46,.92,.92);
  }
  c.globalAlpha=1;
  for(const {v:piece,i} of p.exiting){
    const x=X(i),y=Y(i);
    gem(c,piece,x,y-u*Math.min(y+.5,1.8),.92-.48*u,1-u);
  }
  for(const {v:piece,i,j} of p.survivors){
    const x=mix(X(i),X(j),u),y=mix(Y(i),Y(j),u);
    if(i!==j){
      const m=Math.sin(Math.PI*u),dx=X(i)-X(j),dy=Y(i)-Y(j);
      c.globalAlpha=m*.52;
      line(c,x,y,x+.33*dx,y+.33*dy,.25,'#96f8ff');
      c.globalAlpha=1;
      gem(c,piece,x+dx*.18*m,y+dy*.18*m,.87,.21*m);
      gem(c,piece,x+dx*.08*m,y+dy*.08*m,.91,.38*m);
    }
    gem(c,piece,x,y,piece.special ? .99 : .92,1);
  }
  for(const {v:piece,i} of p.forming){
    const x=X(i),y=Y(i);
    if(v>0&&v<1){
      c.globalAlpha=Math.sin(v*Math.PI);
      for(let j=0;j<4;j++){
        const angle=j*TAU/4+i*2.4-v*2.2,r=.15+1.06*(1-v);
        glint(c,x+Math.cos(angle)*r,y+Math.sin(angle)*r,.115,j%2?'#fff':colors[piece.type]||'#c2ffff');
      }
      c.globalAlpha=1;
      ring(c,x,y,.62-.19*v,.05,'#c3ffff');
    }
    gem(c,piece,x,y,.92*v+.24*Math.sin(Math.PI*v),clamp(v*2.7));
  }
}
function dial(c,t,shimmer){
  const a=-TAU*(.25+1.25*smooth(t)),env=Math.min(1,t*6,(1-t)*6);
  c.save();c.translate(4,4);c.globalAlpha=env;
  c.fillStyle=shimmer;c.fillRect(-4,-4,8,8);
  c.globalAlpha=env*.83;
  ring(c,0,0,3.54,.07,'#8d82ff');ring(c,0,0,3.45,.026,'#fff');
  ring(c,0,0,3.02,.024,'#9ffcff');
  for(let i=0;i<60;i++){
    const th=i*TAU/60,dx=Math.cos(th),dy=Math.sin(th),h=i%5===0;
    const r=h?3.08:3.25;
    line(c,dx*r,dy*r,dx*3.34,dy*3.34,h?.067:.027,h?'#fff4b8':'#d6fbff');
    if(h)glint(c,dx*3.7,dy*3.7,.114,'#fff8ca');
  }
  for(let i=0;i<12;i++){
    c.globalAlpha=env*(1-i/12)*.92;
    ring(c,0,0,3.56,.076,'#ecffff',a+i*.11,a+i*.11+.115);
    c.globalAlpha=env*(1-i/12)*.6;
    ring(c,0,0,2.92,.055,'#ffcf67',-a-i*.085,-a-i*.085-.086,true);
  }
  c.globalAlpha=env;
  for(const [angle,len] of [[a,2.96],[a*.19-1.2,1.88]]){
    const x=Math.cos(angle),y=Math.sin(angle);
    line(c,-.42*x,-.42*y,len*x,len*y,.15,'#6536d3a6');
    line(c,-.42*x,-.42*y,len*x,len*y,.074,'#fff6cd');
    glint(c,len*x,len*y,.15,'#fff');
  }
  dot(c,0,0,.22,'#7746d9');dot(c,0,0,.16,'#ffde78');dot(c,0,0,.08,'#fff');
  for(let i=0;i<38;i++){
    const angle=2.4*i-t*(i%4+2),r=5.7-5.35*((i*.131+t*.93)%1);
    c.globalAlpha=env*(.47+.52*Math.cos(i+7*t)**2);
    glint(c,Math.cos(angle)*r,Math.sin(angle)*r,.047+.022*(i%4),i%3?'#fff':'#79fdff');
  }
  c.restore();
}
async function reverse(frames){
  const board=document.getElementById('board');
  if(!board||reduced()||!Array.isArray(frames)||frames.length<2)return;
  const replay=frames.filter(f=>Array.isArray(f?.cells)).reverse();
  if(replay.length<2)return;
  const paths=replay.slice(1).map((f,k)=>path(replay[k],f));
  const view=viewport(board);if(!view)return;
  const {c,layer}=view;
  const shimmer=c.createRadialGradient(0,0,0,0,0,5.5);
  shimmer.addColorStop(0,'#6442be1a');shimmer.addColorStop(.58,'#4041bc5c');
  shimmer.addColorStop(.75,'#39cefe73');shimmer.addColorStop(1,'#5221c0bf');
  board.classList.add('chrono-running');
  try{
    await new Promise(resolve=>{
      const start=performance.now();
      function draw(now){
        if(!layer.isConnected||now-start>=760||document.hidden)return resolve();
        const t=clamp((now-start)/760),q=clamp((t-.035)/.92)*paths.length;
        const k=Math.min(paths.length-1,Math.floor(q));
        try{
          c.clearRect(0,0,8,8);
          reconstruct(c,paths[k],q-k);
          dial(c,t,shimmer);
        }catch{return resolve()} // A lost canvas context must not stall a turn.
        requestAnimationFrame(draw);
      }
      draw(start);
    });
  }finally{
    board.classList.remove('chrono-running');layer.remove();
  }
}
// Small chips follow the direction of impact. Only adjacent survivors move.
// Fireworks and travelling power-up sprites remain in the existing stage.
function wave(w,f,plan){
  const board=document.getElementById('board'),field=document.getElementById('field');
  if(!board||!field||reduced()||!plan?.at?.size)return;
  const view=viewport(board);if(!view)return;
  const {layer,c}=view;
  const rect=board.getBoundingClientRect(),frame=field.getBoundingClientRect();
  const scale=field.offsetWidth/(frame.width||1);
  layer.classList.add('chrono-wave');
  Object.assign(layer.style,{left:(rect.left-frame.left)*scale+'px',top:(rect.top-frame.top)*scale+'px',
    width:rect.width*scale+'px',height:rect.height*scale+'px'});
  field.appendChild(layer);
  const dual=w.effects?.find(e=>e.kind==='light'&&e.dual),echo=!!w.replay;
  if(dual){
    const aura=document.createElement('div');aura.className='chrono-aurora';
    document.getElementById('screen')?.append(aura);
    aura.addEventListener('animationend',()=>aura.remove(),{once:true});
    setTimeout(()=>aura.remove(),830);
  }
  const pieces=[],neighbors=new Map(),intense=plan.at.size>18;
  for(const [i,ms] of plan.at){
    const cell=f.cells[i];if(!valid(cell))continue;
    const color=echo?'#bf6afa':cell.lockHP||w.out.brokenAt?.includes(i)?'#efc164':colors[cell.type]||'#70fffa';
    if(!plan.gather?.has(i))pieces.push({x:X(i),y:Y(i),color,i,ms});
    for(const j of [i-8,i+8,i-1,i+1]){
      if(Math.abs(X(j)-X(i))+Math.abs(Y(j)-Y(i))!==1||!valid(f.cells[j])||plan.at.has(j))continue;
      if(!neighbors.has(j)||neighbors.get(j).ms>ms)neighbors.set(j,{ms,i});
    }
  }
  for(const [j,{ms,i}] of neighbors){
    const image=document.getElementById('t'+j)?.querySelector('img');
    if(!image?.animate||f.cells[j].lockHP||f.cells[j].special)continue;
    const push=w.effects?.length?11:5;
    const dx=(X(j)-X(i))*push,dy=(Y(j)-Y(i))*push;
    image.animate([{transform:'translate(0,0)'},{transform:'translate('+dx+'%,'+dy+'%) scale(.96)',offset:.36},
     {transform:'translate('+(-dx*.28)+'%,'+(-dy*.28)+'%)',offset:.78},{transform:'translate(0,0)'}],
     {delay:ms+12,duration:134,easing:'ease-out'});
  }
  const start=performance.now(),end=Math.max(dual?650:0,280+Math.max(...plan.at.values()));
  function draw(now){
    const dt=now-start;
    if(!layer.isConnected||dt>end||document.hidden){layer.remove();return}
    c.clearRect(0,0,8,8);
    for(const p of pieces){
      const u=(dt-p.ms)/278;
      if(u<0||u>=1)continue;
      const fade=1-u,travel=1-fade*fade;
      c.globalAlpha=.78*fade;
      ring(c,p.x,p.y,.17+.5*travel,.062*fade+.008,echo?'#dc9eff':'#fffde7');
      for(let j=0;j<(intense?2:4);j++){
        const a=p.i*2.4+j*TAU/(intense?2:4);
        const r=(.48+.25*Math.cos(17*j+p.i)**2)*travel+.09;
        c.save();c.translate(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r-.35*u+.6*u*u);
        c.rotate(a+u*5);c.scale(fade**.7,fade**.7);
        c.fillStyle=p.color;c.beginPath();c.moveTo(.11,0);c.lineTo(.02,.063);
        c.lineTo(-.094,.036);c.lineTo(-.071,-.08);c.closePath();c.fill();
        line(c,-.055,-.05,.05,-.02,.016,'#fff');c.restore();
      }
    }
    if(dual&&dt<=650){
      const t=clamp(dt/650),r=.12+7*t*t;
      c.globalAlpha=.74*Math.sin(t*Math.PI);
      for(let j=0;j<6;j++)ring(c,X(dual.idx),Y(dual.idx),r+j*.1,.074,colors[j]);
      c.globalAlpha=clamp(1-t*2);
      glint(c,X(dual.idx),Y(dual.idx),.45+t*4,'#fffbea');
    }
    c.globalAlpha=1;
    requestAnimationFrame(draw);
  }
  draw(start);
}

// Filtered, shaped noise only. Never starts on page load. Can share the existing
// WebAudio effects bus when the host exposes it through RWAudio.effectsBus().
let audio=null,noise=null,noiseContext=null;
const voices={
  anchor:[[0,.12,1400,220,.13,.002],[.099,.2,450,130,.22,.006],[.135,.055,5200,1300,.062,.002]],
  rewind:[[0,.62,240,2900,.14,.45],[.035,.62,1600,400,.08,.29],[.62,.13,900,160,.22,.005]],
  freeze:[[0,.11,3500,8600,.067,.015],[.065,.27,6000,1900,.058,.012],[.16,.11,7500,4200,.05,.002]],
  echo:[[0,.19,3100,670,.09,.041],[.13,.17,2650,535,.064,.019],[.25,.15,2310,390,.039,.015]],
  seal:[[0,.17,2200,380,.13,.004],[.044,.07,7600,1700,.055,.001],[.087,.21,500,100,.2,.003]],
  repair:[[0,.084,800,180,.18,.002],[.081,.058,2100,480,.11,.001],[.159,.22,920,5400,.066,.12]]
};
function sound(name){
  if(!Object.hasOwn(voices,name)||document.hidden||root.RWAudio?.getState?.().sfxEnabled===false)return;
  try{
    const bus=root.RWAudio?.effectsBus?.(),AC=root.AudioContext||root.webkitAudioContext;
    if(!bus&&!AC)return;
    const ctx=bus?.context||(audio??=new AC());
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    if(!noise||noiseContext!==ctx){
      noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.82),ctx.sampleRate);noiseContext=ctx;
      const samples=noise.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    }
    const t=ctx.currentTime+.004;
    for(const [offset,length,lo,hi,volume,rise] of voices[name]){
      const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),env=ctx.createGain();
      const at=t+offset;
      source.buffer=noise;filter.type='bandpass';filter.Q.value=.82;
      filter.frequency.setValueAtTime(lo,at);filter.frequency.exponentialRampToValueAtTime(hi,at+length);
      env.gain.setValueAtTime(.0001,at);env.gain.linearRampToValueAtTime(volume,at+rise);
      env.gain.exponentialRampToValueAtTime(.0001,at+length);
      source.connect(filter);filter.connect(env);env.connect(bus||ctx.destination);
      source.onended=()=>{source.disconnect();filter.disconnect();env.disconnect()};
      source.start(at,Math.random()*.12);source.stop(at+length+.01);
    }
  }catch{/* Degraded WebViews can still run the visuals. */}
}
root.ChronoFX=Object.freeze({reverse,wave,sound});
})(globalThis);
