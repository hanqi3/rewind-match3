// Positions are in board cells. Wave timing follows each projectile to its target.
(function(root){
'use strict';
const colors={rocket:'#ffc12b',tnt:'#ff5221',propeller:'#14ffdf',light:'#bf7aff'};
const names={rocket:'火箭',tnt:'炸弹',propeller:'螺旋桨',light:'彩虹光球'};
const x=i=>i%8+.5,y=i=>(i>>3)+.5,dist=(a,b)=>Math.hypot(x(a)-x(b),y(a)-y(b));
const clamp=t=>Math.min(1,Math.max(0,t)),tau=Math.PI*2;
function plan(w,f){
 const removed=[...new Set([...w.out.removable,...w.out.brokenAt,...w.damaged])];
 const at=new Map(),events=[],lit=w.effects.find(e=>e.kind==='light'&&e.targets);
 const arrivals=new Map();
 const hit=(i,t)=>at.set(i,Math.min(t,at.get(i)??Infinity));
 const flash=(idx,start,radius,kind='tnt')=>{
   events.push({kind:'burst',idx,start,radius,tint:colors[kind],length:430});
   for(const i of removed)if(Math.max(Math.abs(x(i)-x(idx)),Math.abs(y(i)-y(idx)))<=radius)hit(i,start+dist(i,idx)*48)
 };
 const effects=lit?[lit,...w.effects.filter(e=>e!==lit)]:w.effects;
 for(const e of effects){
   const {kind,idx,dir,target}=e;
   const start=Math.min(600,arrivals.get(idx)??(lit&&lit!==e?315:at.get(idx)??0));
   const item={...e,start};
   if(kind==='rocket'){
     events.push({...item,length:490});
     for(const i of removed)if(dir==='h'?y(i)===y(idx):x(i)===x(idx))hit(i,start+66+dist(i,idx)*43);
   }else if(kind==='tnt'){
     const fuse=arrivals.has(idx)?0:145;
     events.push({...item,kind:'charge',length:fuse||1});
     flash(idx,start+fuse,e.radius||2);
   }else if(kind==='propeller'){
     const length=Math.min(550,325+dist(idx,target)*38);
     events.push({...item,length});
     hit(idx,start+35);arrivals.set(target,start+length);
     if(!w.effects.some(a=>a.idx===target&&(a.kind==='tnt'||a.kind==='rocket')))flash(target,start+length,1,'propeller');
   }else if(kind==='light'){
     const targets=e.targets||removed.filter(i=>f.cells[i].type===e.color&&!f.cells[i].special);
     events.push({...item,targets,length:505});
     hit(idx,start+300);
     for(const i of targets)hit(i,start+250+dist(idx,i)*21)
   }
 }
 for(const i of removed)if(!at.has(i))hit(i,effects.length?105:0);
 const gather=new Map();
 for(const sp of w.out.spawns){
   for(const i of sp.sources)gather.set(i,sp.idx);
   events.push({kind:'gather',idx:sp.idx,tint:colors[sp.special],start:0,length:290});
 }
 const wait=Math.ceil(Math.max(155,...[...at.values()].map(t=>t+155),...events.map(e=>e.start+e.length-(e.kind==='burst'?150:0))));
 return {at,events,gather,wait};
}
const sprites={};
function sprite(id){
 if(!sprites[id]){const img=new Image();img.src='assets/'+id+'.webp';sprites[id]=img}
 return sprites[id]
}
function stage(events){
 if(!events.length||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
 const screen=document.getElementById('screen'),board=document.getElementById('board');
 const layer=document.createElement('canvas');
 layer.className='energy';
 const rect=screen.getBoundingClientRect(),box=board.getBoundingClientRect(),ratio=screen.offsetWidth/rect.width;
 const step=box.width*ratio/8,pixel=Math.min(2,devicePixelRatio||1);
 layer.width=screen.offsetWidth*pixel;layer.height=screen.offsetHeight*pixel;
 const c=layer.getContext('2d');if(!c)return;
 screen.append(layer);
 const paths=[...events].sort((a,b)=>a.start-b.start);
 const length=Math.max(...paths.map(e=>e.start+e.length));
 const start=performance.now();
 function stroke(points,width,col,opacity=1){
   c.save();c.globalAlpha*=clamp(opacity);c.strokeStyle=col;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';
   c.beginPath();c.moveTo(...points[0]);for(let k=1;k<points.length;k++)c.lineTo(...points[k]);c.stroke();c.restore()
 }
 function dot(a,b,r,col){
   c.beginPath();c.arc(a,b,r,0,tau);c.fillStyle=col;c.fill()
 }
 function glow(a,b,r,col){
   const g=c.createRadialGradient(a,b,0,a,b,r);g.addColorStop(0,'#fff');g.addColorStop(.25,col);g.addColorStop(1,col+'00');dot(a,b,r,g)
 }
 function ring(a,b,r,w,col){
   c.beginPath();c.arc(a,b,r,0,tau);c.lineWidth=w;c.strokeStyle=col;c.stroke()
 }
 function star(a,b,r,col,theta){
   c.save();c.translate(a,b);c.rotate(theta);c.beginPath();
   for(let k=0;k<8;k++){const rad=k%2?r*.28:r;c.lineTo(rad*Math.cos(k*tau/8),rad*Math.sin(k*tau/8))}
   c.closePath();c.fillStyle=col;c.fill();c.restore()
 }
 function piece(id,a,b,size,rad){
   const img=sprite(id);if(!img.naturalWidth)return;
   c.save();c.translate(a,b);c.rotate(rad);c.drawImage(img,-size/2,-size/2,size,size);c.restore()
 }
 function draw(e,ms){
   const p=clamp(ms/e.length),a=x(e.idx),b=y(e.idx),q=1-(1-p)**3;
   c.save();c.translate(a,b);
   if(e.kind==='gather'||e.kind==='born'){
     const born=e.kind==='born',r=born?(.15+q*1.28):1.38*(1-p);
     c.globalAlpha=born?(1-p):clamp(p*3);
     ring(0,0,r,.09*(1-p)+.012,'#fffbc7');
     for(let k=0;k<12;k++){
       const t=tau*k/12+p*1.4;
       star(Math.cos(t)*r,Math.sin(t)*r,.12+Math.sin(p*Math.PI)*.09,k%2?e.tint:'#fff9b8',t)
     }
     if(!born)glow(0,0,.9*p+.05,e.tint)
   }else if(e.kind==='rocket'){
     if(e.dir==='v')c.rotate(Math.PI/2);
     const distance=Math.max(0,(ms-65)/43);
     for(const sign of [-1,1]){
       c.save();c.scale(sign,1);
       const limit=e.dir==='v'?(sign===1?8-b:b):(sign===1?8-a:a);
       const head=Math.min(distance,limit+.38),trail=Math.max(0,distance-3.3);
       if(trail<head){
         const line=[[trail,0],[head,0]];
         stroke(line,.72,'#ff7a19',.45);stroke(line,.42,'#ffbd21',.87);stroke(line,.22,'#fff8a7');stroke(line,.09,'#fff');
         for(let k=0;k<8;k++){
           const t=trail+(head-trail)*((k*.171+p*2)%1),dy=.24*Math.sin(k*32+p*30);
           stroke([[t,dy],[t+.17,dy]],.046,k%2?'white':'#ffdf48');
         }
       }
       if(distance<limit+.56){glow(distance,0,.67,'#ffcb28');piece(6,distance,0,1.04,Math.PI/2)}
       c.restore()
     }
   }else if(e.kind==='charge'){
     glow(0,0,.28+p*.65,'#ff7b34');piece(7,0,0,1+p*.35,Math.sin(24*p)*.09);
     star(.25,-.42,.27,'white',ms*.03)
   }else if(e.kind==='burst'){
     const r=(e.radius+.62)*q,hot=e.tint===colors.tnt;
     c.globalAlpha=(1-p)**.76;
     glow(0,0,r*1.24+.01,hot?'#ffb820':e.tint);
     ring(0,0,r,.24*(1-p)+.02,e.tint);ring(0,0,r*.88,.09,'#fff8af');
     for(let k=0;k<22;k++){
       const theta=k*tau/22,dx=Math.cos(theta),dy=Math.sin(theta),travel=r*(.71+.43*Math.sin(k*43)**2);
       if(k%2===0){
         dot(dx*travel*.67,dy*travel*.67,(1-p)*.45,hot?'#ff963c':'#23ffda');
         dot(dx*travel*.63,dy*travel*.63,(1-p)*.34,'#fffaad');
       }
       stroke([[dx*travel*.47,dy*travel*.47],[dx*travel,dy*travel]],.064,k%2?'white':'#fff049');
       star(dx*travel,dy*travel,.16*(1-p)+.05,k%3?'#fff':'#ffcb46',theta+ms*.008)
     }
   }else if(e.kind==='propeller'){
     const dx=x(e.target)-a,dy=y(e.target)-b;
     const arc=t=>[dx*t+(a>4?-1:1)*Math.sin(t*Math.PI)*.66,dy*t-(b<2?-1:1)*Math.sin(t*Math.PI)*1.55];
     const pos=arc(p);
     ring(dx,dy,.65-.21*p,.057,'#faff95');ring(dx,dy,.56-.21*p,.046,'#17dbc7');
     for(let k=1;k<=12;k++){
       const point=arc(Math.max(0,p-k*.022));
       dot(...point,(13-k)*.022,k%2?'#bafff3':'#2dffdc')
     }
     glow(...pos,.75,'#45ffce');piece(8,...pos,1+Math.sin(Math.PI*p)*.6,p*13*Math.PI)
   }else if(e.kind==='light'){
     c.globalAlpha=clamp((1-p)*3);
     e.targets.forEach((target,k)=>{
       if(target===e.idx||p<.08+(k%8)*.035)return;
       const dx=x(target)-a,dy=y(target)-b,amt=clamp((p-.08-(k%8)*.035)*4),col='hsl('+(k*51+p*210)+',100%,64%)';
       const pts=[[0,0]];
       for(let j=1;j<6;j++)pts.push([dx*j/6*amt+.09*Math.sin(ms/35+j*91+k),dy*j/6*amt+.09*Math.cos(ms/30+j*45)]);
       pts.push([dx*amt,dy*amt]);stroke(pts,.12,col,.8);stroke(pts,.042,'white');
       star(dx*amt,dy*amt,.19,'#fff',ms/90)
     });
     glow(0,0,1.3,'#ca87ff');piece(9,0,0,1.18+.32*Math.sin(Math.PI*p),p*tau);
     if(e.dual)ring(0,0,p*7,.18,'#ffffbb')
   }
   c.restore();
 }
 function tick(now){
   if(!layer.isConnected||now-start>length+20){layer.remove();return}
   c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,layer.width,layer.height);
   c.setTransform(step*pixel,0,0,step*pixel,(box.left-rect.left)*ratio*pixel,(box.top-rect.top)*ratio*pixel);
   for(const e of paths){const ms=now-start-e.start;if(ms>=0&&ms<e.length)draw(e,ms)}
   requestAnimationFrame(tick)
 }
 tick(start)
}
root.Powers={plan,names,colors};
if(typeof module!=='undefined')module.exports=root.Powers;
else {root.Powers.stage=stage;[6,7,8,9].forEach(sprite)}
})(globalThis);

