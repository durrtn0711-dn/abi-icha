'use strict';
const scenes=[
 {tag:'Tengah malam',title:'Semuanya dimulai <em>tengah malam.</em>',text:'Tengah malam itu, Icha dan Abi sama-sama sedang gabut. Mereka bertemu saat bermain Roblox, tanpa pernah menyangka kalau pertemuan iseng itu akan menjadi awal dari cerita mereka.',duration:11},
 {tag:'Berawal dari pertemanan',title:'Lima teman, <em>satu dunia.</em>',text:'Icha dan Abi akhirnya berteman dalam sebuah kelompok kecil bersama Ast, Tap, dan Ket. Dari yang awalnya hanya bermain game bersama, mereka semakin akrab.',duration:10},
 {tag:'Lebih dari teman',title:'Lalu, muncul <em>rasa nyaman.</em>',text:'Entah sejak kapan, Icha dan Abi mulai merasa nyaman satu sama lain. Pertemanan itu tumbuh menjadi sesuatu yang lebih, sampai akhirnya keduanya memutuskan untuk berpacaran.',duration:10},
 {tag:'Jarak yang memisahkan',title:'Tapi, jarak <em>tidak mudah.</em>',text:'Icha berada di Jawa Tengah, sementara Abi tinggal di Pulau Bangka, Kepulauan Bangka Belitung. Menjalani LDR tidak mudah bagi Icha. Ia bahkan sempat ingin mengakhiri hubungan mereka karena tidak betah berjauhan.',duration:12},
 {tag:'Sebuah keputusan',title:'Abi memilih <em>untuk datang.</em>',text:'Abi memang berniat serius. Daripada membiarkan jarak memisahkan mereka, ia memutuskan menyusul Icha dari Bangka ke Jawa Tengah.',duration:10},
 {tag:'Menuju hari bahagia',title:'Akhirnya, <em>kami memilih bersama.</em>',text:'Setelah beberapa bulan Abi berada di Jawa Tengah, dengan berbagai pertimbangan dari mereka berdua dan keluarga, Icha dan Abi memutuskan untuk segera menikah. Dari sebuah permainan tengah malam, hingga menuju pelaminan.',duration:12}
];
const $=id=>document.getElementById(id), canvas=$('movie'), c=canvas.getContext('2d'), W=960,H=650;
const colors={icha:'#e58b9c',abi:'#78b5bf',ast:'#d1a45e',tap:'#a5a1dc',ket:'#81b89a'};
let current=0,started=false,playing=false,elapsed=0,sceneStart=performance.now(),last=performance.now(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const rng=(i,k=1)=>{let a=Math.sin(i*127.1+k*311.7)*43758.5453;return a-Math.floor(a)};
function rounded(x,y,w,h,r,fill,stroke=null,l=2){c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=l;c.stroke()}}
function circle(x,y,r,fill,stroke=null,l=2){c.beginPath();c.arc(x,y,r,0,Math.PI*2);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=l;c.stroke()}}
function path(points,fill,stroke=null,line=2){c.beginPath();points.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));if(fill){c.closePath();c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.lineCap='round';c.lineJoin='round';c.stroke()}}
function line(x,y,x2,y2,color,w=2){path([[x,y],[x2,y2]],null,color,w)}
function txt(s,x,y,size=24,col='#f8e9d9',align='center',weight=600){c.save();c.font=weight+' '+size+'px system-ui';c.fillStyle=col;c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y);c.restore()}
function grad(a,b){let g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(0,0,W,H)}
function glow(x,y,r,col){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)}
function sparkle(x,y,r,a){c.save();c.globalAlpha=a;c.strokeStyle='#fff1ca';c.lineWidth=2;c.beginPath();c.moveTo(x-r,y);c.lineTo(x+r,y);c.moveTo(x,y-r);c.lineTo(x,y+r);c.stroke();c.restore()}
function stars(t,count=55){for(let i=0;i<count;i++){let x=rng(i,1)*W,y=rng(i,7)*H*.58,a=.25+.55*(Math.sin(t*1.7+i)+1)/2;circle(x,y,1.5+rng(i,4)*2,'rgba(247,233,202,'+a+')');if(i%11===0)sparkle(x,y,4,a)}}
function moon(x,y,r){glow(x,y,r*2.5,'#ffdd9b35');circle(x,y,r,'#f8dfb5');circle(x+r*.43,y-r*.22,r*.86,'#222849')}
function heart(x,y,s,color='#f193a7',alpha=1){c.save();c.translate(x,y);c.scale(s,s);c.globalAlpha=alpha;c.beginPath();c.moveTo(0,12);c.bezierCurveTo(-24,-3,-24,-20,-10,-20);c.bezierCurveTo(-4,-20,0,-16,0,-11);c.bezierCurveTo(5,-23,23,-22,23,-8);c.bezierCurveTo(23,2,9,10,0,20);c.fillStyle=color;c.fill();c.restore()}
function avatar(x,y,s,kind,t,name='',pose='stand'){
 const pink=kind==='icha',shirt=colors[kind]||'#aaaaaa',bob=pose==='sit'?0:Math.sin(t*2.4+kind.length)*4;
 c.save();c.translate(x,y+bob);c.scale(s,s);c.fillStyle='#060f2740';c.beginPath();c.ellipse(0,0,51,11,0,0,Math.PI*2);c.fill();
 if(pose==='sit'){rounded(-30,-40,60,23,8,'#3c4359');rounded(-33,-23,25,20,5,'#ede1d9');rounded(9,-23,25,20,5,'#ede1d9')}
 else{rounded(-29,-63,25,54,7,'#39485d');rounded(4,-63,25,54,7,'#39485d');rounded(-32,-15,28,16,5,'#eee0d5');rounded(4,-15,28,16,5,'#eee0d5')}
 rounded(-33,-121,66,62,15,shirt);rounded(-7,-115,14,45,7,'#fff8ee34');
 const swing=Math.sin(t*3+kind.length)*5;
 c.save();c.translate(-33,-112);c.rotate(pose==='sit'?-.7:-.14+swing*.01);rounded(-13,0,21,49,9,shirt);rounded(-12,37,20,17,7,'#f1bf9e');c.restore();
 c.save();c.translate(33,-112);c.rotate(pose==='sit'?.7:.14-swing*.01);rounded(-8,0,21,49,9,shirt);rounded(-7,37,20,17,7,'#f1bf9e');c.restore();
 if(pink)rounded(-39,-188,78,78,27,'#4a3048');
 rounded(-31,-177,62,58,19,'#f1bd9a');if(!pink){path([[-32,-155],[-32,-177],[-18,-187],[15,-187],[33,-174],[30,-151],[18,-166],[-5,-168],[-23,-158]],'#322d47');}
 else{path([[-34,-154],[-34,-177],[-20,-190],[18,-190],[35,-177],[35,-146],[22,-165],[-10,-173]],'#4a3048');rounded(-38,-162,11,44,6,'#4a3048');rounded(27,-160,11,46,6,'#4a3048')}
 const blink=Math.sin(t*1.2+kind.length*3)>0.991;line(-15,-147,-15,-147+(blink?1:6),'#312d44',3.8);line(14,-147,14,-147+(blink?1:6),'#312d44',3.8);
 circle(-21,-137,4,'#ec939c80');circle(21,-137,4,'#ec939c80');c.strokeStyle='#984d60';c.lineWidth=2.8;c.beginPath();c.arc(0,-137,8,.15,Math.PI-.15);c.stroke();
 if(name){rounded(-38,-222,76,27,14,'#1b2546dd','#e6d3bb60',1);txt(name,0,-208,18,'#fff4e4')}
 c.restore();
}
function hills(t,warm=false){path([[0,390],[90,310],[175,350],[285,268],[400,350],[525,245],[635,352],[770,294],[960,355],[960,H],[0,H]],warm?'#926b80':'#303b64');path([[0,440],[105,390],[200,418],[350,366],[475,435],[599,355],[738,425],[850,379],[960,432],[960,H],[0,H]],warm?'#6b536c':'#233454');path([[0,475],[145,448],[300,489],[430,450],[580,482],[732,451],[960,485],[960,H],[0,H]],warm?'#50435b':'#182945');for(let i=0;i<60;i++){let x=rng(i,9)*W,y=488+rng(i,11)*H*.25;circle(x,y,1.3+rng(i,12)*2,'#f3d6a12d')}}
function tree(x,y,s,col='#40556b'){c.save();c.translate(x,y);c.scale(s,s);rounded(-8,-70,16,70,7,'#53405b');circle(-20,-92,35,col);circle(17,-107,43,col);circle(48,-83,29,col);c.restore()}
function scene0(t){
 grad('#182443','#473d65');stars(t);moon(480,125,41);
 // two little bedrooms, floating in the night
 for(let i=0;i<2;i++){let x=70+i*465,shirt=i?'abi':'icha';
 rounded(x,233,355,315,25,'#202941','#53617d',2);rounded(x+23,255,309,270,19,'#303950');
 rounded(x+45,275,100,100,6,'#151d3c','#65708f',4);line(x+95,275,x+95,375,'#65708f',3);line(x+45,324,x+145,324,'#65708f',3);circle(x+70,296,13,'#ffe7bc');circle(x+77,293,11,'#151d3c');
 rounded(x+27,455,300,20,7,'#70556a');rounded(x+44,469,13,50,4,'#70556a');rounded(x+301,469,13,50,4,'#70556a');
 glow(x+230,390,125,i?'#72c5e93b':'#ef9bb54b');rounded(x+179,345,122,90,8,'#11172c','#afb6c8',3);rounded(x+188,354,104,70,4,i?'#527e99':'#946d93');path([[x+188,410],[x+216,385],[x+252,408],[x+274,380],[x+292,396],[x+292,424],[x+188,424]],'#3b526d');
 for(let k=0;k<6;k++)circle(x+200+k*15,372+Math.sin(k+t*2)*4,2.5,'#ffedcc');
 rounded(x+234,432,12,15,3,'#b7bccb');rounded(x+217,445,45,6,3,'#b7bccb');
 avatar(x+126,503,.94,shirt,t,i?'Abi':'Icha','sit');rounded(x+91,480,74,13,6,'#796980');
 }
 // subtle connection in the center
 for(let n=0;n<8;n++){let yy=318+Math.sin(n*.7+t)*12;circle(437+n*12,yy,3,'#f7cf9f'+(['44','66','88','aa'][n%4]))}
 txt('00:00',480,180,23,'#ffe0a8', 'center',500);
}
function scene1(t){
 grad('#213c68','#855c80');stars(t);moon(760,105,30);hills(t);
 for(let i=0;i<6;i++){tree(48+i*180,498,.65+rng(i,3)*.4,'#416275')}
 glow(480,440,290,'#a67ca943');rounded(68,480,824,80,33,'#334b69','#59708c',2);rounded(101,496,758,34,18,'#8d719127');let names=['Ast','Icha','Abi','Tap','Ket'],kinds=['ast','icha','abi','tap','ket'];
 names.forEach((n,i)=>avatar(145+i*167,505+Math.sin(t*1.4+i)*3,1.05,kinds[i],t+i,n));
 // floating game world particles
 for(let i=0;i<10;i++)sparkle(90+i*85,190+Math.sin(i+t)*20,3.5,.45+.25*Math.sin(t+i));
}
function scene2(t){
 grad('#37365b','#804c70');stars(t);hills(t,true);
 glow(480,278,290,'#f4aabd32');circle(480,270,172,'#f9c8af0d','#f2c19a39',2);circle(480,270,145,'#ffdae910','#f0c4a31d',2);
 avatar(347,526,1.52,'icha',t,'Icha');avatar(615,526,1.52,'abi',t+1,'Abi');
 heart(480,248+Math.sin(t*2)*9,1.6,'#f9afb1');for(let i=0;i<8;i++){let p=(t*.17+i/8)%1;heart(480+Math.sin(i*3+t*.8)*115,395-p*250,.17+p*.25,'#fbb7c6',Math.sin(p*Math.PI)*.65)}
 rounded(260,548,440,8,4,'#f6c5af31');
}
function scene3(t){
 grad('#1f2d49','#5c3b5f');stars(t);
 c.save();c.beginPath();c.rect(0,0,480,H);c.clip();glow(210,333,310,'#83c0d052');moon(135,118,35);c.restore();
 c.save();c.beginPath();c.rect(480,0,480,H);c.clip();glow(750,333,300,'#ee8fa239');moon(795,118,35);c.restore();
 path([[0,470],[210,435],[480,484],[750,435],[960,470],[960,H],[0,H]],'#19263e');line(480,0,480,H,'#fff5da25',3);
 avatar(255,500,1.36,'abi',t,'Abi');avatar(705,500,1.36,'icha',t+1,'Icha');
 rounded(95,530,320,52,15,'#18243e','#83cad257');txt('Pulau Bangka',255,556,24,'#e3eff2');rounded(545,530,320,52,15,'#231e39','#f0a7b057');txt('Jawa Tengah',705,556,24,'#f9d9e2');
 for(let i=0;i<12;i++){let x=324+i*28;circle(x,297,3.5,'#f6d4b4'+(Math.sin(t*3-i*.6)>0?'bb':'44'))}
 heart(480,298,.85,'#efadba');circle(480,298,44,'#e5a6b110','#e7b9b348',1);
}
function scene4(t){
 grad('#18374b','#527d85');stars(t,24);
 // stylized map, not to scale
 path([[30,205],[87,165],[155,152],[187,186],[218,197],[217,237],[257,279],[247,305],[286,335],[270,366],[228,351],[194,314],[153,307],[109,276],[62,267]],'#4a776c','#8bad91',3);
 path([[292,285],[309,264],[338,270],[344,292],[366,304],[354,328],[327,334],[303,321]],'#9db28a','#b1c3a0',2);
 path([[382,394],[430,382],[491,403],[571,405],[641,429],[709,420],[776,441],[849,445],[920,470],[916,489],[840,479],[775,477],[705,464],[643,466],[582,447],[516,450],[459,432],[394,424]],'#8fae83','#bfd2a6',3);
 // distant shore shapes 
 path([[664,90],[744,65],[850,90],[939,128],[960,111],[960,250],[844,220],[792,178],[690,162]],'#5b897e','#8bad91',2);
 const a=[331,302],b=[655,441],ctrl=[520,200];
 c.save();c.setLineDash([7,11]);c.strokeStyle='#ffe1ae';c.lineWidth=4;c.beginPath();c.moveTo(...a);c.quadraticCurveTo(...ctrl,...b);c.stroke();c.restore();
 const p=Math.min(1,(t%6)/4.7);let x=(1-p)**2*a[0]+2*(1-p)*p*ctrl[0]+p*p*b[0],y=(1-p)**2*a[1]+2*(1-p)*p*ctrl[1]+p*p*b[1];glow(x,y,50,'#ffefb96b');circle(x,y,8,'#fff1bb');circle(...a,11,'#efb4a7','#fff0cd',3);circle(...b,11,'#efb4a7','#fff0cd',3);rounded(214,225,153,43,21,'#182b44e0');txt('Bangka',290,246,21);rounded(646,493,205,43,21,'#182b44e0');txt('Jawa Tengah',748,514,21);for(let i=0;i<17;i++){let xx=rng(i,14)*W,yy=rng(i,20)*H;c.globalAlpha=.12;line(xx,yy,xx+30,yy,'#d3eee4',1);c.globalAlpha=1}
 txt('Bangka  ·  Jawa Tengah',480,590,22,'#e0eee8', 'center',500)
}
function scene5(t){
 grad('#413b5e','#e3a18a');stars(t,42);glow(480,225,320,'#ffdfac66');circle(480,218,82,'#f8d6a5');hills(t,true);
 // arch and foliage, future together
 c.strokeStyle='#e8c9aa';c.lineWidth=9;c.beginPath();c.moveTo(260,500);c.lineTo(260,275);c.arc(480,275,220,Math.PI,0);c.lineTo(700,500);c.stroke();
 for(let i=0;i<24;i++){let ang=Math.PI+i/23*Math.PI,x=480+220*Math.cos(ang),y=275+220*Math.sin(ang);circle(x,y,11+rng(i,4)*8,i%2?'#f5c4ac':'#b5c39c');circle(x+8,y-6,6,'#d68c97')}
 avatar(383,526,1.45,'icha',t,'Icha');avatar(577,526,1.45,'abi',t+1,'Abi');
 heart(480,259+Math.sin(t*2)*5,1.1,'#ffe0bc');
 for(let i=0;i<28;i++){let p=(t*.12+i/28)%1,x=rng(i,13)*W+Math.sin(t+i)*20,y=p*H; c.save();c.translate(x,y);c.rotate(t*.7+i);rounded(-4,-4,8,8,3,i%3===0?'#f6d9ae':'#e5b1bb');c.restore()}
}
const drawers=[scene0,scene1,scene2,scene3,scene4,scene5];
const dots=$('dots'); scenes.forEach((_,i)=>{let b=document.createElement('button');b.className='dot';b.setAttribute('aria-label','Adegan '+(i+1));b.innerHTML='<span class="progress"></span>';b.onclick=()=>{started=true;show(i);};dots.appendChild(b)});
function show(idx){current=idx;elapsed=0;sceneStart=performance.now();$('sceneTag').textContent=scenes[idx].tag;$('heading').innerHTML=scenes[idx].title;$('narration').textContent=scenes[idx].text;$('counter').textContent=(idx+1)+' / '+scenes.length;$('prev').hidden=idx===0;$('next').textContent=idx===scenes.length-1?'Buka undangan':'Lanjut';$('story').classList.remove('swap');void $('story').offsetWidth;$('story').classList.add('swap');Array.from(dots.children).forEach((d,i)=>{d.classList.toggle('done',i<idx);if(i===idx)d.setAttribute('aria-current','step');else d.removeAttribute('aria-current');d.firstElementChild.style.width='0%'});syncPlay();}
function syncPlay(){$('play').textContent=playing?'❚❚ Jeda':started?'▶ Putar cerita':'▶ Mulai cerita';$('watch').textContent=playing?'Cerita diputar otomatis · tanpa suara':'Animasi cerita singkat · tanpa suara'}
function reveal(){playing=false;syncPlay();$('undangan').classList.add('revealed');history.replaceState(null,'','#undangan');$('undangan').scrollIntoView({behavior:reduced?'auto':'smooth'});updateCountdown();}
function forward(){if(current===scenes.length-1){reveal();return}started=true;show(current+1)}
$('play').onclick=()=>{started=true;playing=!playing;syncPlay();};$('next').onclick=forward;$('prev').onclick=()=>{started=true;show(Math.max(0,current-1));};$('skip').onclick=e=>{e.preventDefault();reveal();};$('replay').onclick=()=>{history.replaceState(null,'','#awal');started=false;playing=false;show(0);$('awal').scrollIntoView({behavior:reduced?'auto':'smooth'});};
function frame(now){const dt=Math.min(.1,(now-last)/1000);last=now;if(playing){elapsed+=dt;if(elapsed>=scenes[current].duration){forward()}}let t=reduced?0:(now-sceneStart)/1000;drawers[current](t);dots.children[current].firstElementChild.style.width=(Math.min(1,elapsed/scenes[current].duration)*100)+'%';requestAnimationFrame(frame)}
function updateCountdown(){let ms=Date.parse('2027-01-24T11:00:00+07:00')-Date.now();let n=Math.max(0,Math.floor(ms/1000));$('days').textContent=Math.floor(n/86400);$('hours').textContent=String(Math.floor(n/3600)%24).padStart(2,'0');$('minutes').textContent=String(Math.floor(n/60)%60).padStart(2,'0');$('seconds').textContent=String(n%60).padStart(2,'0');}
$('calendar').onclick=()=>{const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Icha Abi//Resepsi//ID','BEGIN:VEVENT','UID:icha-abi-20270124@invitation','DTSTAMP:20261213T160000Z','DTSTART:20270124T040000Z','DTEND:20270124T053000Z','SUMMARY:Resepsi Icha dan Abi','LOCATION:De Anglo Resto\, Jepara\, Jawa Tengah','END:VEVENT','END:VCALENDAR',''].join('\r\n');let url=URL.createObjectURL(new Blob([ics],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='Resepsi-Icha-Abi.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
show(0);requestAnimationFrame(frame);updateCountdown();setInterval(updateCountdown,1000);if(location.hash==='#undangan')reveal();
