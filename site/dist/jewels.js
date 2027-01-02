// Rewind's tiny enamel badges. Each instance owns only the paint servers it uses.
(function (root) {
  'use strict';
  let serial = 0;
  const palettes = {
    gold: 'fffde2 fff57b ffc21e ff9811 ffd43f',
    amber: 'fff67b ffa014 df5205 b33606',
    teal: 'dbffff 3ffbe5 01babf 007c9c 035874',
    ice: 'ffffff a4ffff 4ce7ff 228dff 4256f0',
    ocean: '71fdff 04baff 006acb 1f2c9c',
    violet: 'ffe1ff ed7dff 9d3cff 601de3 982bfd',
    amethyst: '9d4dff 6725d3 340e89 260659',
    rose: 'fff3fa ff68da fc2d83 b5006f',
    fire: 'fff55a ffa819 ff4a0f b71009',
    red: 'ff9083 ff353e e40c39 9f0030',
    leaf: 'feffb4 a6ff31 41d21e 079960',
    night: '4c7bfd 2924b4 2a067b 710fc5',
    frost: 'cfffff 59fbff 0785fb 2227cb',
    plum: 'ffbcff f460ff 892dea 4b11a9'
  };
  // The GitHub Pages entry points have a <base> element. Resolve paint in the hosting
  // document, not in the game's asset directory.
  const doc = root.document;
  const self = doc && doc.querySelector('base[href]') ?
    doc.URL.split('#')[0].replace(/&/g,'&amp;').replace(/"/g,'%22').replace(/</g,'%3C') : '';
  root.Jewel = function Jewel(kind) {
    const id = 'rw-j' + (++serial) + '-';
    const defs = new Map();
    function paint(key) {
      if (!Object.hasOwn(palettes,key)) return key || 'none';
      if (!defs.has(key)) {
        const colors = palettes[key].split(' ');
        const stops = colors.map((c,i) => '<stop offset="' + Math.round(i*100/(colors.length-1)) + '%" stop-color="#' + c + '"/>').join('');
        defs.set(key, '<linearGradient id="'+id+key+'" x1="35%" y1="0%" x2="54%" y2="100%">'+stops+'</linearGradient>');
      }
      return self?'url(&quot;'+self+'#'+id+key+'&quot;)':'url(#'+id+key+')';
    }
    const pen = (fill,stroke,width) => ' fill="'+paint(fill)+'"'+(stroke?' stroke="'+paint(stroke)+'" stroke-width="'+width+'"':'');
    const path = (d,f,s,w) => '<path d="'+d+'"'+pen(f,s,w)+'/>';
    const line = (d,s,w) => path(d,null,s,w);
    const circ = (x,y,r,f,s,w) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'"'+pen(f,s,w)+'/>';
    const group = (transform,body) => '<g transform="'+transform+'">'+body+'</g>';
    const translate = (x,y,body) => group('translate('+x+' '+y+')',body);
    const turn = (a,body) => group('rotate('+a+' 50 50)',body);
    const ar = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
    const shine = (x,y,r=8) => group('translate('+x+' '+y+') scale('+(r/10)+')',path('M0-10Q1-1 9 0Q1 1 0 10Q-1 1-9 0Q-1-1 0-10','#fff'));
    const gloss = d => '<path d="'+d+'" fill="white" opacity=".42"/>';
    const bevel = (d,f,edge='#a93c05',dark='#6a2051') => translate(0,3,path(d,edge,dark,5))+path(d,f,edge,3);
    const star = 'M50 26L58 41L77 44L63 57L66 75L50 66L34 75L37 57L23 44L42 41Z';
    const jewel = (x,y,r,color) => circ(x,y,r,color,'#fefad4',2)+circ(x-r*.3,y-r*.4,r*.24,'#fff');
    const face = (tone,edge,ccw) => {
      const ice = tone==='frost';
      const needle = ccw?'M32 39L50 50V25':'M50 25V50L67 40';
      return circ(50,50,39,ice?'ice':'gold',edge,3)
        + circ(50,50,33,tone,edge,2.5)
        + gloss('M20 51A30 30 0 0 1 79 41Q50 36 20 51')
        + ar(12,i=>turn(i*30,line('M50 22V25',i%3?'#fffbc3':'#fff',i%3?2.3:3.4)))
        + translate(0,2,line(needle,edge,10))
        + line(needle,ice?'#fff':'#fffde3',7.3)
        + circ(50,50,7,ice?'ice':'gold',edge,2.5)
        + circ(48,48,2.5,'#fff');
    };
    function clock(reverse) {
      const rim = reverse?'violet':'gold', side=reverse?'#6012ac':'#b84902', deep=reverse?'#360c79':'#8d2e09';
      const hook = 'M9 38A44 44 0 0 1 70 11L75 4L83 25L60 24L65 17A36 36 0 0 0 9 38Z';
      return translate(0,2,circ(50,50,43,side,deep,4))
        +circ(50,50,43,rim,side,2.5)
        +face(reverse?'amethyst':'amber',deep,reverse)
        +line('M13 38Q20 15 45 12','#fffce3',2.7)
        +turn(reverse?0:180,reverse?group('translate(100 0) scale(-1 1)',bevel(hook,'ice','#3745bb','#351276')):bevel(hook,'gold','#e86808','#8c3102'))
        +shine(18,26,10)+shine(83,73,7);
    }
    function stasis() {
      const flake=ar(6,i=>turn(i*60,line('M50 48V9M39 16L50 25L61 16','#1261b2',12)));
      const crust=ar(6,i=>turn(i*60,line('M50 48V9M39 16L50 25L61 16','#98fcff',7)+line('M50 20V7','#fff',3)));
      return translate(0,2,flake)+crust+group('translate(10 10) scale(.8)',face('frost','#0046b4',false))
        +shine(25,25,9)+shine(81,69,8);
    }
    function anchor() {
      const d='M43 29H57L56 39H72Q77 39 77 44Q77 50 72 50H56L57 75Q69 73 77 62L70 59L90 49L92 71L85 67Q80 83 60 89L50 95L40 89Q20 83 15 67L8 71L10 49L30 59L23 62Q31 73 43 75L44 50H28Q22 50 23 44Q23 39 28 39H44Z';
      return group('translate(0 -2)',bevel(d,'gold','#af4806','#5d2050')
        +line('M30 42H71M48 52V72','#fff7a5',3.3)
        +line('M15 56L22 58M85 56L78 58','#fff',2.9)
        +path('M14 67Q25 84 44 83L50 90L56 83Q74 84 86 67Q78 86 58 88L50 94L42 88Q22 85 14 67','amber')
        +circ(50,25,20,'gold','#9c3b04',3)+circ(50,25,15,'teal','#04678c',2.5)
        +line('M50 15V25L59 29','#00577f',6)+line('M50 14V24L59 28','#ffffec',4)
        +jewel(50,80,6,'teal')+shine(35,14,9)+shine(86,54,8));
    }
    function rift() {
      const shape='M12 34L28 12L53 8L45 34L58 27L46 51L58 50L35 89L8 62Z';
      const shard='M68 12L88 31L94 57L74 85L46 92L76 50L61 53L75 23L60 31Z';
      return bevel(shape,'violet','#651ab6','#35105b')
        +bevel(shard,'plum','#6717af','#300867')
        +path('M12 34L28 12L31 31L22 53Z','#d970ff')
        +path('M28 12L53 8L31 31Z','#ffe4ff')
        +path('M31 31L45 34L53 9Z','#c887ff')
        +path('M31 31L22 53L35 89L46 51Z','amethyst')
        +path('M8 62L22 53L35 89Z','#a558ff')
        +path('M75 24L88 31L77 54L61 53Z','amethyst')
        +path('M88 31L94 57L76 50Z','#fcbaff')
        +path('M46 92L74 85L77 53Z','amethyst')
        +path('M56 6L41 43L56 36L38 64L53 56L38 94L77 43L60 47L74 25L56 32L66 6Z','ice','#5a07cb',2.5)
        +path('M61 4L47 39L62 32L46 58L58 53L44 84L70 47L56 49L68 29L52 36Z','#fff')
        +shine(25,22,9)+shine(83,64,8);
    }
    function hourglass(tint="teal") {
      const glass='M29 20H71Q71 40 57 50Q71 61 71 81H29Q29 61 43 50Q29 40 29 20Z';
      const rail='M24 17Q24 11 31 11H69Q76 11 76 17Q76 22 69 22H31Q24 22 24 17Z';
      return bevel(glass,tint,'#783412','#572245')
        +path('M34 30H66Q63 42 52 48V62H48V48Q36 40 34 30','gold')
        +path('M33 78Q34 69 50 59Q65 69 67 78Z','gold')
        +line('M36 29Q37 36 43 40M36 68Q38 62 43 58','#fff',3)
        +bevel(rail,'gold')+translate(0,64,bevel(rail,'gold'))
        +line('M32 14H62M32 78H63','#fffbd3',3);
    }
    function seal() {
      const shield='M50 5Q69 16 91 18L89 47Q86 79 50 93Q14 79 11 47L9 18Q32 16 50 5Z';
      return bevel(shield,'ice','#0564ce','#173782')
        +group('translate(7 7) scale(.86)',path(shield,'ocean','#f0ffff',2))
        +gloss('M15 23Q36 19 50 11Q65 22 84 23L83 32Q49 30 19 50Z')
        +group('translate(9 6) scale(.82)',hourglass())
        +line('M56 65V56A11 11 0 0 1 78 56V65','#35216b',10)
        +line('M56 65V56A11 11 0 0 1 78 56V65','#fff8cc',6)
        +bevel('M53 60H81Q84 60 84 64V81Q84 85 80 85H54Q50 85 50 81V64Q50 60 53 60','gold')
        +path('M64 72A5 5 0 1 1 70 72L71 79H63Z','#663160')
        +shine(19,24,10);
    }
    function pump() {
      const arrow='M12 60A39 39 0 0 1 65 12L68 4L84 24L58 28L61 20Q24 11 12 60Z';
      return group('translate(7 7) scale(.86)',hourglass('fire'))
        +bevel(arrow,'leaf','#067849','#134135')
        +turn(180,bevel(arrow,'leaf','#067849','#134135'))
        +line('M24 24Q37 7 63 14','#fffebd',2.6)
        +shine(24,24,9)+shine(71,78,8);
    }
    function portal() {
      const swirl='M16 76A43 43 0 0 1 80 18C59 3 6 30 41 61Q52 68 61 53Q54 83 16 76Z';
      return circ(50,50,44,'night','#261c75',4)
        +path(swirl,'ice','#3641dd',2)
        +turn(180,path(swirl,'rose','#671bc1',2))
        +line('M17 65C11 34 32 10 63 14M83 36C91 66 65 90 39 85','#d6ffff',3.5)
        +line('M26 55C27 39 37 33 49 33M74 45C74 61 63 68 50 67','#fa92ff',3)
        +circ(50,50,11,'amethyst','#ffcaff',2)
        +shine(50,50,9)+shine(25,23,11)+shine(82,69,11);
    }
    function endless() {
      const flame='M23 79Q0 68 13 33L24 44Q32 38 29 17Q44 20 46 38Q63 23 56 6Q78 15 75 39Q84 38 87 26Q99 51 85 73L65 88L48 76L28 87Z';
      const loop='M50 56C32 31 11 34 11 56S34 82 50 56S89 34 89 56S68 81 50 56Z';
      return bevel(flame,'fire','#ab2813','#801630')
        +path('M30 49Q40 48 37 32L48 47Q63 40 65 22Q75 44 68 51Z','#fff075')
        +translate(0,3,line(loop,'#7d242b',21))
        +line(loop,'amber',17)+line(loop,'gold',13)
        +line('M10 52Q20 25 46 48M54 48Q79 26 89 52','#fffbb1',3.4)
        +line('M39 44L61 68','#8d340a',17)
        +line('M39 44L61 68','gold',13)
        +line('M37 40L60 65','#fff79d',3)
        +shine(24,37,11)+shine(79,73,10);
    }
    function restore() {
      return line('M63 89Q62 74 69 64','#117648',7)
        +bevel('M66 77Q61 50 93 49Q93 74 66 77','leaf','#137930','#095835')
        +bevel('M62 84Q45 89 43 69Q63 67 62 84','leaf','#137930','#095835')
        +line('M66 77L82 60M62 84L51 75','#d2ff70',2.5)
        +group('translate(4 9) scale(.91) rotate(39 47 45)',
          bevel('M39 23H55L58 84Q56 91 46 90Q35 90 36 84Z','teal','#15506b','#372353')
         +line('M42 43V79','#8bfff6',3)
         +bevel('M36 81H58V88H36Z','gold')
         +bevel('M19 13H73V36H19Z','gold')
         +bevel('M14 10H25Q28 10 28 13V35Q28 39 25 39H14Q10 39 10 35V13Q10 10 14 10Z','gold')
         +bevel('M68 10H79Q83 10 83 13V35Q83 39 79 39H68Q65 39 65 35V13Q65 10 68 10Z','gold')
         +jewel(47,24,8,'teal')+shine(20,13,8));
    }
    function stamp() {
      const edge='M12 12Q19 18 25 12Q31 18 37 12Q43 18 50 12Q56 18 63 12Q69 18 75 12Q81 18 88 12Q83 18 88 25Q82 31 88 37Q82 43 88 50Q82 56 88 63Q82 69 88 75Q82 81 88 88Q81 82 75 88Q69 82 63 88Q57 82 50 88Q43 82 37 88Q31 82 25 88Q19 82 12 88Q18 82 12 75Q18 69 12 63Q18 57 12 50Q18 43 12 37Q18 31 12 25Q18 19 12 12Z';
      return turn(-9,bevel(edge,'gold','#a64507','#761845')
        +path('M23 22H77V78H23Z','violet','#fff1b3',3)
        +gloss('M25 24H75V34L25 55Z')
        +bevel(star,'gold','#ae4300','#641760')
        +path('M50 26L50 54L42 41ZM23 44L50 54L37 57ZM34 75L50 54L50 66ZM66 75L50 54L63 57ZM77 44L50 54L58 41Z','#ffdc48')
        +line('M32 46L43 44L49 33','#fffdd2',3)
        +shine(23,23,8)+shine(76,68,8));
    }
    function gift() {
      const ribbon='M51 30Q24-9 16 20Q13 33 48 37Z';
      return bevel('M16 37H84V84Q84 90 77 90H23Q16 90 16 84Z','red','#a3112e','#690b37')
        +path('M22 54H78V64Q73 57 22 69Z','#a50431')
        +path('M41 50H59V90H41Z','gold','#bb4206',2)
        +line('M21 65V81M45 62V83','#ffb599',2.5)
        +bevel('M11 33Q11 28 17 28H83Q89 28 89 33V48Q89 52 84 52H16Q11 52 11 48Z','red','#a41026','#7b1029')
        +path('M39 29H61V52H39Z','gold','#c64e08',2.5)
        +line('M16 33H35M66 33H84','#ffa385',3)
        +bevel(ribbon,'gold')+group('translate(100 0) scale(-1 1)',bevel(ribbon,'gold'))
        +path('M40 29Q21 13 22 24Q23 29 40 29M60 29Q79 13 78 24Q77 29 60 29','amber')
        +circ(50,30,11,'gold','#a8340d',2.5)
        +jewel(50,29,7,'red')+shine(26,13,10)+shine(77,67,7);
    }
    function vine() {
      const curl='M64 84Q40 84 36 64Q33 46 48 42Q60 39 62 50Q63 58 54 59Q48 60 47 54';
      return bevel('M16 86Q8 62 24 42Q40 22 64 26Q86 30 90 52Q93 72 74 80Q52 88 30 86Z','leaf','#0b6b33','#094224')
        +line('M30 82Q22 62 34 46Q44 34 58 36','#2fae57',5)
        +line(curl,'#0e7a3d',6.5)+line(curl,'#9dff6a',3)
        +ar(3,i=>bevel('M'+(26+i*18)+' '+(80-i*16)+'q7 -13 18 -9q-2 11 -18 9','leaf','#0b6b33','#094224'))
        +jewel(70,40,6,'leaf')+shine(32,38,8)+shine(76,66,7);
    }
    function blitz() {
      const bolt='M56 10L28 52H45L37 90L74 42H53L63 10Z';
      return translate(0,2,circ(50,50,43,'#712716','#8a3c1d',4))
        +circ(50,50,43,'gold','#b34908',3)
        +gloss('M18 44A33 33 0 0 1 62 22Q36 26 22 52Z')
        +bevel(bolt,'gold','#b34908','#7d2a06')
        +line('M16 30Q30 20 46 24','#fff9c9',3)
        +line('M12 48Q24 44 34 46','#fff9c9',2.5)
        +line('M84 62Q76 72 66 74','#fff9c9',2.5)
        +shine(28,26,9)+shine(72,70,8);
    }
    const make = {anchor,stasis,rift,past:()=>clock(true),now:()=>clock(false),seal,pump,portal,endless,restore,stamp,gift,vine,blitz};
    if (!Object.hasOwn(make,kind)) return '';
    const art=make[kind]();
    return '<svg class="jewel" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round"><defs>'+Array.from(defs.values()).join('')+'</defs>'+art+'</svg>';
  };
})(typeof window==='undefined'?globalThis:window);
