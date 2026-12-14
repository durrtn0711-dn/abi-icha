'use strict';
const $=id=>document.getElementById(id);
const welcome=$('welcome'),story=$('story'),gate=$('envelopeScreen'),invite=$('invitation'),film=$('film'),play=$('play'),help=$('playHelp'),sound=$('sound'),soundLabel=$('soundLabel'),envelope=$('envelope'),openEnvelope=$('openEnvelope'),inviteMusic=$('inviteMusic');
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let current=welcome,changing=false,opening=false,soundOn=false,soundChosen=false,audio=null,master=null,birdTimer=null,birdNotes=[];
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function unlock(){
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(!Audio)return;
 try{if(!audio){audio=new Audio();master=audio.createGain();master.gain.value=.48;master.connect(audio.destination)}if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}
}
function stopNotes(){for(const note of birdNotes){try{note.stop()}catch{}}birdNotes=[]}
function stopBirds(){clearTimeout(birdTimer);birdTimer=null;stopNotes()}
function soundUI(){
 const isInvitation=current===invite;
 const enabled=isInvitation?!inviteMusic.paused:soundOn;
 sound.setAttribute('aria-pressed',String(enabled));
 sound.setAttribute('aria-label',isInvitation?(enabled?'Hentikan musik undangan':'Putar musik undangan'):(enabled?'Mute sound':'Enable sound'));
 soundLabel.textContent=isInvitation?(enabled?'Musik on':'Musik off'):(enabled?'Sound on':'Sound off');
}
function setSound(on){soundOn=on;if(soundOn)unlock();else stopNotes();film.muted=!soundOn;soundUI()}
function playBackground(){
 inviteMusic.volume=.65;
 // Start while the user's tap is still active (including mobile browsers).
 const promise=inviteMusic.play();if(promise)promise.then(soundUI).catch(soundUI);
}
function stopBackground(){inviteMusic.pause();try{inviteMusic.currentTime=0}catch{}soundUI()}
inviteMusic.addEventListener('playing',soundUI);inviteMusic.addEventListener('pause',soundUI);inviteMusic.addEventListener('error',soundUI);
sound.addEventListener('click',()=>{
 soundChosen=true;
 if(current===invite){if(inviteMusic.paused){setSound(true);playBackground()}else{inviteMusic.pause();setSound(false)}return}
 setSound(!soundOn);if(current===gate&&opening&&!soundOn)inviteMusic.pause();if(soundOn&&current!==story)callBirds()
});
function chirp(at,base,duration,volume){
 if(!audio||!master||audio.state!=='running'||!soundOn||current===story)return;
 const osc=audio.createOscillator(),gain=audio.createGain();
 osc.type='sine';const curve=new Float32Array(32);
 for(let i=0;i<32;i++){const t=i/31;curve[i]=base*(.83+.36*Math.sin(Math.PI*t)+.045*Math.sin(t*15)-.15*t)}
 osc.frequency.setValueCurveAtTime(curve,at,duration);
 gain.gain.setValueAtTime(0.0001,at);gain.gain.exponentialRampToValueAtTime(volume,at+.025);gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
 osc.connect(gain);gain.connect(master);osc.start(at);osc.stop(at+duration+.015);birdNotes.push(osc);
 osc.onended=()=>{birdNotes=birdNotes.filter(n=>n!==osc);osc.disconnect();gain.disconnect()};
}
function callBirds(){
 if(!soundOn||!audio||audio.state!=='running'||current===story||document.hidden)return;
 const n=audio.currentTime+.1;
 chirp(n,2500,.17,.039);chirp(n+.21,3150,.19,.045);chirp(n+.46,2850,.14,.022);
 chirp(n+1.5,1950,.22,.027);chirp(n+1.76,2400,.16,.032);chirp(n+2.07,2100,.18,.02);
}
function rustle(){
 if(!soundOn||!audio||!master||audio.state!=='running')return;
 const frames=Math.floor(audio.sampleRate*.9),buf=audio.createBuffer(1,frames,audio.sampleRate),data=buf.getChannelData(0);
 let last=0;for(let i=0;i<frames;i++){const t=i/frames,noise=Math.random()*2-1;last=.73*last+.27*noise;data[i]=last*(Math.sin(Math.PI*t)**1.3)*(.55+.45*Math.abs(Math.sin(t*26)))}
 const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();source.buffer=buf;filter.type='bandpass';filter.frequency.value=1300;filter.Q.value=.7;gain.gain.value=.16;source.connect(filter);filter.connect(gain);gain.connect(master);source.start(audio.currentTime+.12);
 source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect()};
}
function launchBird(){
 if(current===story||current.hidden||document.hidden||reduce())return;
 const holder=current.querySelector('.atmosphere, .paper-birds');
 if(!holder)return;
 const group=document.createElement('div');group.className='bird-group';group.innerHTML='<span class="bird"><i class="wing back"></i><i class="wing"></i></span><span class="bird"><i class="wing back"></i><i class="wing"></i></span>';holder.append(group);
 group.addEventListener('animationend',()=>group.remove(),{once:true});callBirds();
}
function startBirds(){clearTimeout(birdTimer);if(current===story||reduce())return;const tick=()=>{if(current!==story&&!document.hidden){launchBird();birdTimer=setTimeout(tick,15500)}};birdTimer=setTimeout(tick,1800)}
for(const holder of document.querySelectorAll('.atmosphere')){
 for(const cls of ['left','right',...(holder.closest('#invitation')?[]:['bottom left','bottom right'])]){
  const img=document.createElement('img');img.src='./orchid-spray.png';img.alt='';img.className='spray '+cls;img.decoding='async';holder.append(img);
 }
 for(let i=0;i<9;i++){const p=document.createElement('i');p.className='petal';p.style.setProperty('--x',((i*31+9)%100)+'%');p.style.setProperty('--w',(8+(i*7)%10)+'px');p.style.setProperty('--dur',(13+(i*3)%10)+'s');p.style.setProperty('--delay',(-i*3.71)+'s');holder.append(p)}
}
async function move(to){
 if(changing||current===to)return;changing=true;stopBirds();
 const previous=current;previous.classList.add('exit');if(!reduce())await delay(520);
 previous.hidden=true;previous.classList.remove('exit','enter');current=to;to.hidden=false;to.classList.remove('enter');void to.offsetWidth;to.classList.add('enter');window.scrollTo({top:0,behavior:'instant'});changing=false;
 if(to!==story)startBirds();
 if(to===invite){startSignature(to);soundUI();openBook();}
}
function resetEnvelope(){opening=false;openEnvelope.disabled=false;envelope.classList.remove('opening');}
function begin(){
 if(changing||current!==welcome)return;
 if(!soundChosen)setSound(true);else if(soundOn)unlock();
 // Start in the user's click context to avoid mobile autoplay rejection.
 welcome.hidden=true;stopBirds();current=story;story.hidden=false;story.classList.add('enter');window.scrollTo(0,0);film.muted=!soundOn;
 try{film.currentTime=0}catch{}
 film.play().catch(()=>{play.hidden=false;help.hidden=false;});
}
$('start').addEventListener('click',begin);
play.addEventListener('click',()=>{if(soundOn)unlock();film.muted=!soundOn;film.play().catch(()=>{play.hidden=false;help.hidden=false})});
film.addEventListener('playing',()=>{play.hidden=true;help.hidden=true});
film.addEventListener('ended',()=>{if(current===story){resetEnvelope();move(gate)}});
film.addEventListener('error',()=>{help.hidden=false;help.textContent='The video could not be played. You can still open the invitation.'});
$('skip').addEventListener('click',()=>{film.pause();resetEnvelope();move(gate)});
openEnvelope.addEventListener('click',async()=>{
 if(opening||changing||current!==gate)return;opening=true;openEnvelope.disabled=true;
 if(!soundChosen&&!soundOn)setSound(true);if(soundOn){unlock();playBackground()}rustle();resetPaper();envelope.classList.add('opening');
 if(!reduce())await delay(2300);
 await move(invite);
 $('inviteHeading').focus({preventScroll:true});
});
$('replay').addEventListener('click',()=>{
 if(changing||current!==invite)return;
 stopBackground();stopBirds();resetEnvelope();invite.hidden=true;invite.classList.remove('enter');current=story;story.hidden=false;story.classList.remove('enter');void story.offsetWidth;story.classList.add('enter');window.scrollTo(0,0);
 setSound(soundOn);if(soundOn)unlock();film.muted=!soundOn;try{film.currentTime=0}catch{}
 film.play().catch(()=>{play.hidden=false;help.hidden=false});
});
$('calendar').addEventListener('click',()=>{
 const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Abi Icha//Resepsi//ID','BEGIN:VEVENT','UID:abi-icha-20270124@invitation','DTSTAMP:20261213T160000Z','DTSTART:20270124T040000Z','DTEND:20270124T053000Z','SUMMARY:Resepsi Abi dan Icha','LOCATION:De Anglo Resto\\, Jepara\\, Jawa Tengah','END:VEVENT','END:VCALENDAR',''].join('\r\n');
 const url=URL.createObjectURL(new Blob([ics],{type:'text/calendar;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='Resepsi-Abi-Icha.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopBirds()}else if(current!==story)startBirds()});
startBirds();
$('copyAddress').addEventListener('click',async()=>{
 const address='de Anglo Resto Jepara, Jl. HOS. Cokroaminoto No. 15, Demaan, Kecamatan Jepara, Kabupaten Jepara, Jawa Tengah 59419, Indonesia';
 const status=$('copyStatus');status.hidden=false;
 try{if(!navigator.clipboard)throw Error('clipboard');await navigator.clipboard.writeText(address);status.textContent='Alamat berhasil disalin.'}
 catch{const input=document.createElement('textarea');input.value=address;document.body.append(input);input.select();let ok=false;try{ok=document.execCommand('copy')}catch{}input.remove();status.textContent=ok?'Alamat berhasil disalin.':'Salin alamat: '+address}
});

// Both names are drawn in sequence, held, erased backwards, and redrawn in a natural cycle.
const signatureAnimations=new WeakMap();
function startSignature(root){
 for(const svg of root.querySelectorAll('.signature')){
  for(const a of signatureAnimations.get(svg)||[])a.cancel();
  if(reduce())continue;
  const ps=Array.from(svg.querySelectorAll('path'));const ls=ps.map(p=>Math.max(1,p.getTotalLength()));const all=ls.reduce((a,b)=>a+b,0);
  let cum=0;const animations=[];
  ps.forEach((p,i)=>{
   const before=cum/all;cum+=ls[i];const after=cum/all;
   const begin=.025+.42*before,end=.025+.42*after;
   const eraseBegin=.745+.23*(1-after),eraseEnd=.745+.23*(1-before);
   animations.push(p.animate([{strokeDashoffset:'1',opacity:0,offset:0},{strokeDashoffset:'1',opacity:0,offset:begin},{strokeDashoffset:'0',opacity:1,offset:end},{strokeDashoffset:'0',opacity:1,offset:eraseBegin},{strokeDashoffset:'1',opacity:0,offset:eraseEnd},{strokeDashoffset:'1',opacity:0,offset:1}],{duration:9600,iterations:Infinity,easing:'linear',fill:'both'}));
  });signatureAnimations.set(svg,animations);
 }
}
startSignature(welcome);

// A real paper-book controller. A drag stretches the cord and moves the page;
// a tap, Enter, or Space gives guests the same transition without requiring a gesture.
const paperBook=$('paperBook'), paperSlides=Array.from(paperBook.querySelectorAll('.invite-slide')),paperBack=$('paperBack'),bookTurn=$('bookTurn');
let paperIndex=0,paperBusy=false;
function updatePaperNav(){
 paperBack.hidden=paperIndex===0;paperBack.disabled=paperBusy;
 const dots=Array.from(document.querySelectorAll('.paper-progress i'));dots.forEach((d,i)=>d.classList.toggle('on',i===paperIndex));
 document.querySelector('.paper-progress').setAttribute('aria-label','Halaman '+(paperIndex+1)+' dari '+paperSlides.length);
}
function resetCord(el,slide){
 el.style.setProperty('--pull','0px');slide.style.setProperty('--page-pull','0px');slide.style.setProperty('--page-tilt','0deg');slide.style.removeProperty('--depart-shift');slide.style.removeProperty('--depart-tilt');el.classList.remove('dragging');slide.classList.remove('pulling');
}
function resetPaper(){
 paperIndex=0;paperBusy=false;bookTurn.hidden=true;bookTurn.className='book-turn';paperSlides.forEach((p,i)=>{
   p.hidden=i!==0;p.inert=i!==0;p.classList.remove('is-current','is-incoming','is-leaving','backwards','pulling','snapback','first-opening','pop-reveal');
   if(i===0)p.classList.add('is-current','first-opening');
   for(const el of p.querySelectorAll('.pull-cord'))resetCord(el,p);
 });updatePaperNav();
}
resetPaper();
function openBook(){
 if(reduce())return;
 paperBusy=true;bookTurn.hidden=false;bookTurn.className='book-turn opening';updatePaperNav();
 setTimeout(()=>{bookTurn.hidden=true;bookTurn.className='book-turn';paperBusy=false;updatePaperNav()},1320);
}
async function goPaper(nextIndex){
 if(paperBusy||nextIndex<0||nextIndex>=paperSlides.length||nextIndex===paperIndex||current!==invite)return;
 paperBusy=true;updatePaperNav();rustle();
 const old=paperSlides[paperIndex],next=paperSlides[nextIndex],goingBack=nextIndex<paperIndex;
 const active=document.activeElement;if(old.contains(active))active.blur();
 old.classList.remove('is-current','pulling','snapback','first-opening','pop-reveal');old.classList.add('is-leaving');old.inert=true;
 next.inert=true;
 if(goingBack)old.classList.add('backwards');
 window.scrollTo({top:0,behavior:'instant'});
 if(!reduce()){
   // Close both actual folding leaves before changing the spread behind them.
   bookTurn.hidden=false;bookTurn.className='book-turn turning';
   await delay(660);
 }
 old.hidden=true;old.classList.remove('is-leaving','backwards');for(const cord of old.querySelectorAll('.pull-cord'))resetCord(cord,old);
 next.hidden=false;next.classList.remove('is-incoming','backwards','first-opening');next.classList.add('is-current','pop-reveal');
 paperIndex=nextIndex;updatePaperNav();
 if(nextIndex===0)startSignature(next);
 // As the book leaves swing open, the sculpted pop-up rises from its hinged paper foot.
 if(!reduce())await delay(1000);
 bookTurn.hidden=true;bookTurn.className='book-turn';next.inert=false;paperBusy=false;updatePaperNav();
 const heading=next.querySelector('h2,h3');if(heading){heading.setAttribute('tabindex','-1');heading.focus({preventScroll:true})}
}
paperBack.addEventListener('click',()=>goPaper(paperIndex-1));
for(const cord of document.querySelectorAll('.pull-cord')){
 const slide=cord.closest('.invite-slide'),target=paperSlides.findIndex(el=>el.id===cord.dataset.pull);
 let pointer=null,startY=0,lastPull=0,dragged=false,suppressUntil=0;
 cord.addEventListener('pointerdown',e=>{
  if(paperBusy||current!==invite||(e.pointerType==='mouse'&&e.button!==0))return;
  pointer=e.pointerId;startY=e.clientY;lastPull=0;dragged=false;cord.setPointerCapture(pointer);
  slide.classList.remove('snapback');cord.classList.add('dragging');slide.classList.add('pulling');
 });
 cord.addEventListener('pointermove',e=>{
  if(e.pointerId!==pointer)return;
  lastPull=Math.max(0,Math.min(88,e.clientY-startY));if(Math.abs(e.clientY-startY)>8)dragged=true;
  cord.style.setProperty('--pull',lastPull+'px');slide.style.setProperty('--page-pull',lastPull+'px');slide.style.setProperty('--page-tilt',(-lastPull*.065)+'deg');
 });
 function release(e,cancel=false){
  if(e.pointerId!==pointer)return;pointer=null;
  try{cord.releasePointerCapture(e.pointerId)}catch{}
  const success=!cancel&&lastPull>=44;
  if(dragged||success)suppressUntil=performance.now()+550;
  if(success){slide.style.setProperty('--depart-shift',(lastPull*.18)+'px');slide.style.setProperty('--depart-tilt',(-lastPull*.065)+'deg');goPaper(target)}
  else{slide.classList.add('snapback');resetCord(cord,slide);setTimeout(()=>slide.classList.remove('snapback'),350)}
  lastPull=0;
 }
 cord.addEventListener('pointerup',e=>release(e));
 cord.addEventListener('pointercancel',e=>release(e,true));
 cord.addEventListener('click',e=>{if(paperBusy||performance.now()<suppressUntil){e.preventDefault();return}goPaper(target)});
}
