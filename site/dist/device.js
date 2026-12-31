(() => {
  const root=document.documentElement;
  const desktop=matchMedia('(min-width: 610px) and (min-height: 480px), (pointer:fine) and (min-width: 540px)');
  function fit(){
    const show=desktop.matches && !window.webkit?.messageHandlers?.impact;
    root.classList.toggle('handset',show);
    root.style.setProperty('--zoom',Math.min((innerHeight-38)/882,(innerWidth-44)/425,1.36));
  }
  fit();
  addEventListener('resize',fit);
  const clock=document.querySelector('#statusbar time');
  function time(){
    const date=new Date();
    clock.textContent=date.getHours()+':'+String(date.getMinutes()).padStart(2,'0');
  }
  time();setInterval(time,10000);
  const dust=document.getElementById('dust');
  for(let i=0;i<74;i++){
    const node=document.createElement('i');
    node.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*100+'%;--d:'+(3+Math.random()*9)+'px;animation-delay:-'+Math.random()*6+'s';
    dust.append(node)
  }
})();
