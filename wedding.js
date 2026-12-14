'use strict';
const $=id=>document.getElementById(id);
const welcome=$('welcome'),story=$('story'),gate=$('envelopeScreen'),invite=$('invitation'),film=$('film'),play=$('play'),help=$('playHelp'),sound=$('sound'),soundLabel=$('soundLabel'),envelope=$('envelope'),openEnvelope=$('openEnvelope'),inviteMusic=$('inviteMusic');
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let current=welcome,changing=false,opening=false,soundOn=false,soundChosen=false,audio=null,master=null,birdTimer=null,birdNotes=[];
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
// A compositor-driven camera rig. Each paper set has independent rear, middle
// and foreground motion; the sheet crossing the lens conceals the set change.
const cameraWipe=$('cameraWipe'),wipeSheet=cameraWipe.querySelector('.wipe-paper'),cinemaForeground=$('cinemaForeground');
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const ease='cubic-bezier(.22,.72,.22,1)';
function shot(el,frames,duration){
 if(reduce()||!el||!el.animate)return null;
 return el.animate(frames,{duration,fill:'both',easing:'linear'});
}
function clearShot(a){if(a)try{a.cancel()}catch{}}
function cameraPose(scale=1,x=0,y=0,pitch=0,yaw=0,roll=0){
 return 'perspective(1100px) translate3d('+x+'px,'+y+'px,0) rotateX('+pitch+'deg) rotateY('+yaw+'deg) rotateZ('+roll+'deg) scale('+scale+')';
}
function focusOffset(stage,target,scale,shiftY=0){
 const a=stage.getBoundingClientRect(),b=target.getBoundingClientRect();
 return {x:clamp((a.left+a.width*.5-b.left-b.width*.5)*scale,-innerWidth*.48,innerWidth*.48),
 y:clamp((a.top+a.height*.5-b.top-b.height*.5+shiftY)*scale,-innerHeight*.44,innerHeight*.44)};
}
function beginWipe(duration,reverse=false){
 if(reduce())return null;
 cameraWipe.hidden=false;cameraWipe.classList.toggle('reversed',reverse);
 const dir=reverse?-1:1;
 return shot(wipeSheet,[
  {transform:'translate3d('+(dir*120)+'%,'+(-dir*10)+'%,0) rotateZ('+(-dir*13)+'deg) rotateY('+(-dir*23)+'deg)',offset:0,easing:'linear'},
  {transform:'translate3d('+(dir*120)+'%,'+(-dir*10)+'%,0) rotateZ('+(-dir*13)+'deg) rotateY('+(-dir*23)+'deg)',offset:.18,easing:'cubic-bezier(.38,.02,.3,1)'},
  {transform:'translate3d(0%,0%,0) rotateZ('+(-dir*5)+'deg) rotateY(0deg)',offset:.40,easing:'linear'},
  {transform:'translate3d(0%,0%,0) rotateZ('+(dir*5)+'deg) rotateY(0deg)',offset:.53,easing:'cubic-bezier(.32,.04,.22,1)'},
  {transform:'translate3d('+(-dir*121)+'%,'+(dir*12)+'%,0) rotateZ('+(dir*14)+'deg) rotateY('+(dir*20)+'deg)',offset:.82,easing:'linear'},
  {transform:'translate3d('+(-dir*125)+'%,'+(dir*12)+'%,0) rotateZ('+(dir*14)+'deg)',offset:1}
 ],duration);
}
function finishWipe(a){cameraWipe.hidden=true;clearShot(a);}
function startForeground(reverse=false,first=false){
 if(reduce())return;
 cinemaForeground.className='cinema-foreground';void cinemaForeground.offsetWidth;
 cinemaForeground.classList.add('active');if(reverse)cinemaForeground.classList.add('reverse');if(first)cinemaForeground.classList.add('opening');
}
function stopForeground(){cinemaForeground.className='cinema-foreground';}
function planeMotion(slide,enter,dir,duration){
 if(reduce())return [];
 const shots=[];
 for(const [sel,dx,dy] of [['.book-spread',16,5],['.paper-cut-decor',-76,-32],['.pop-up-object',32,18],['.miniature-set',28,20]]){
  const plane=slide.querySelector(sel);if(!plane)continue;
  const p=dx*dir+'px '+dy+'px',zero='0px 0px';
  shots.push(shot(plane,enter?[{translate:p,offset:0,easing:ease},{translate:zero,offset:1}]:[{translate:zero,offset:0,easing:'cubic-bezier(.35,.08,.2,1)'},{translate:p,offset:1}],duration));
 }
 return shots;
}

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
for(let i=0;i<14;i++){
 const p=document.createElement('i');p.className='petal';p.style.setProperty('--x',((i*29+7)%100)+'%');p.style.setProperty('--w',(7+(i*5)%11)+'px');p.style.setProperty('--dur',(8+(i*3)%9)+'s');p.style.setProperty('--delay',(-i*1.67)+'s');document.querySelector('.closing-petals').append(p);
}
function showScene(to){
 stopBirds();const before=current;before.hidden=true;before.classList.remove('exit','enter');
 current=to;to.hidden=false;to.classList.remove('enter');void to.offsetWidth;to.classList.add('enter');
 window.scrollTo({top:0,behavior:'instant'});soundUI();
 if(to!==story)startBirds();
 if(to===welcome)startSignature(welcome);
 if(to===invite){startSignature(to);openBook();}
}
async function move(to){
 if(changing||current===to)return;
 changing=true;stopBirds();
 if(reduce()){showScene(to);changing=false;return;}
 const previous=current;
 if(to===gate||to===welcome){
  const oldCard=previous.querySelector('.welcome-paper,.letter-stage,.player,.slide-center');
  const departure=shot(oldCard,[{transform:cameraPose(),offset:0,easing:ease},{transform:cameraPose(1.56,-18,10,6,-12,-5),offset:1}],550);
  const wipe=beginWipe(1200,to===welcome);
  await delay(490);
  showScene(to);clearShot(departure);
  const card=to.querySelector('.welcome-paper,.letter-stage');
  const arrival=shot(card,[{transform:cameraPose(1.27,24,-8,-7,12,4),offset:0,easing:ease},{transform:cameraPose(.975,-4,1,0,-1,-.4),offset:.8,easing:ease},{transform:cameraPose(),offset:1}],710);
  await delay(710);clearShot(arrival);finishWipe(wipe);changing=false;
 }else{
  previous.classList.add('exit');await delay(400);showScene(to);changing=false;
 }
}
function resetEnvelope(){opening=false;openEnvelope.disabled=false;envelope.classList.remove('opening');gate.classList.remove('cinematic-active');}
function begin(){
 if(changing||current!==welcome)return;
 if(!soundChosen)setSound(true);else if(soundOn)unlock();
 // Start in the user's click context to avoid mobile autoplay rejection.
 welcome.hidden=true;stopBirds();current=story;story.hidden=false;story.classList.add('enter');window.scrollTo(0,0);film.muted=!soundOn;film.preload='auto';
 try{film.currentTime=0}catch{}
 film.play().catch(()=>{play.hidden=false;help.hidden=false;});
}
$('start').addEventListener('click',begin);
$('directOpen').addEventListener('click',()=>{
 if(changing||current!==welcome)return;
 if(!soundChosen)setSound(true);else if(soundOn)unlock();
 resetEnvelope();move(gate);
});
play.addEventListener('click',()=>{if(soundOn)unlock();film.muted=!soundOn;film.play().catch(()=>{play.hidden=false;help.hidden=false})});
film.addEventListener('playing',()=>{play.hidden=true;help.hidden=true});
film.addEventListener('ended',()=>{if(current===story){resetEnvelope();move(gate)}});
film.addEventListener('error',()=>{help.hidden=false;help.textContent='The video could not be played. You can still open the invitation.'});
$('skip').addEventListener('click',()=>{film.pause();resetEnvelope();move(gate)});
openEnvelope.addEventListener('click',async()=>{
 if(opening||changing||current!==gate)return;opening=true;openEnvelope.disabled=true;
 if(!soundChosen&&!soundOn)setSound(true);if(soundOn){unlock();playBackground()}
 resetPaper();
 if(reduce()){envelope.classList.add('opening');showScene(invite);$('inviteHeading').focus({preventScroll:true});return;}
 // Push into the wax seal, orbit as the flap flips, then rise with the card.
 gate.classList.add('cinematic-active');changing=true;
 const stage=gate.querySelector('.letter-stage'),seal=envelope.querySelector('.wax-seal'),letter=envelope.querySelector('.letter-preview');
 const close=focusOffset(stage,seal,1.95),follow=focusOffset(stage,letter,1.35,letter.getBoundingClientRect().height*.56);
 const cardClose=focusOffset(stage,letter,2.7,letter.getBoundingClientRect().height*.66);
 const camera=shot(stage,[
  {transform:cameraPose(),offset:0,easing:'cubic-bezier(.24,.6,.15,1)'},
  {transform:cameraPose(1.95,close.x,close.y,-5,-14,-7),offset:.21,easing:'cubic-bezier(.25,.65,.22,1)'},
  {transform:cameraPose(1.62,close.x*.74,close.y*.62,-10,11,5),offset:.42,easing:ease},
  {transform:cameraPose(1.29,follow.x,follow.y,12,9,3),offset:.65,easing:'cubic-bezier(.35,.02,.28,1)'},
  {transform:cameraPose(2.7,cardClose.x,cardClose.y,5,-8,-3),offset:1}
 ],2630);
 const bg=shot(gate.querySelector('.atmosphere'),[{transform:'translate3d(0,0,0) scale(1)',offset:0,easing:ease},{transform:'translate3d(18px,15px,0) scale(1.12)',offset:.36,easing:ease},{transform:'translate3d(-27px,-9px,0) scale(1.18)',offset:1}],2630);
 await delay(540);rustle();envelope.classList.add('opening');
 await delay(1630);
 const wipe=beginWipe(1140);
 await delay(465);
 gate.classList.remove('cinematic-active');showScene(invite);clearShot(camera);clearShot(bg);
 await delay(675);finishWipe(wipe);changing=false;
 $('inviteHeading').focus({preventScroll:true});
});
$('replay').addEventListener('click',()=>{
 if(changing||paperBusy||current!==invite)return;
 stopBackground();stopBirds();resetEnvelope();invite.hidden=true;invite.classList.remove('enter');current=story;story.hidden=false;story.classList.remove('enter');void story.offsetWidth;story.classList.add('enter');window.scrollTo(0,0);
 setSound(soundOn);if(soundOn)unlock();film.muted=!soundOn;film.preload='auto';try{film.currentTime=0}catch{}
 film.play().catch(()=>{play.hidden=false;help.hidden=false});
});
$('backHome').addEventListener('click',()=>{
 if(paperBusy||changing||current!==invite)return;
 stopBackground();resetEnvelope();move(welcome);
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
let paperIndex=0,paperBusy=false;const TRAVEL_MS=2280,SWAP_MS=940;
function updatePaperNav(){
 paperBack.hidden=paperIndex===0;paperBack.disabled=paperBusy;
 const dots=Array.from(document.querySelectorAll('.paper-progress i'));dots.forEach((d,i)=>d.classList.toggle('on',i===paperIndex));
 document.querySelector('.paper-progress').setAttribute('aria-label','Halaman '+(paperIndex+1)+' dari '+paperSlides.length);
}
function resetCord(el,slide){
 el.style.setProperty('--pull','0px');slide.style.setProperty('--page-pull','0px');slide.style.setProperty('--page-tilt','0deg');slide.style.removeProperty('--depart-shift');slide.style.removeProperty('--depart-tilt');el.classList.remove('dragging');slide.classList.remove('pulling');
}
function resetPaper(){
 paperIndex=0;paperBusy=false;bookTurn.hidden=true;bookTurn.className='book-turn';paperBook.classList.remove('cinematic-active');stopForeground();paperSlides.forEach((p,i)=>{
   p.hidden=i!==0;p.inert=i!==0;p.classList.remove('is-current','is-incoming','is-leaving','backwards','pulling','snapback','first-opening','pop-reveal');
   if(i===0)p.classList.add('is-current','first-opening');
   for(const el of p.querySelectorAll('.pull-cord'))resetCord(el,p);
 });updatePaperNav();
}
resetPaper();
function openBook(){
 if(reduce())return;
 paperBusy=true;paperBook.classList.add('cinematic-active');bookTurn.hidden=false;bookTurn.className='book-turn opening';updatePaperNav();startForeground(false,true);
 const camera=shot(paperBook,[
  {transform:cameraPose(1.95,26,46,13,-15,-5),offset:0,easing:'cubic-bezier(.18,.72,.21,1)'},
  {transform:cameraPose(1.30,-18,18,8,9,3),offset:.43,easing:ease},
  {transform:cameraPose(.96,2,-3,-2,0,0),offset:.84,easing:ease},
  {transform:cameraPose(),offset:1}
 ],1680);
 const layers=planeMotion(paperSlides[0],true,1,1550);
 setTimeout(()=>{bookTurn.hidden=true;bookTurn.className='book-turn';clearShot(camera);layers.forEach(clearShot);stopForeground();paperBook.classList.remove('cinematic-active');paperBusy=false;updatePaperNav()},1700);
}
async function goPaper(nextIndex){
 if(paperBusy||changing||nextIndex<0||nextIndex>=paperSlides.length||nextIndex===paperIndex||current!==invite)return;
 paperBusy=true;updatePaperNav();rustle();
 const old=paperSlides[paperIndex],next=paperSlides[nextIndex],goingBack=nextIndex<paperIndex,dir=goingBack?-1:1,closing=next.id==='closingSlide';
 const active=document.activeElement;if(old.contains(active))active.blur();
 const focus=old.querySelector('.cord-eyelet')||old.querySelector('.pop-up-object,.miniature-set')||old;
 const anchor=focusOffset(paperBook,focus,1.72);
 const fromScroll=scrollY;
 old.classList.remove('is-current','pulling','snapback','first-opening','pop-reveal');old.classList.add('is-leaving');old.inert=true;
 next.inert=true;
 if(goingBack)old.classList.add('backwards');
 let camera=null,wipe=null,oldLayers=[],newLayers=[];
 if(!reduce()){
   paperBook.classList.add('cinematic-active');startForeground(goingBack);
   const sway=Math.min(innerWidth*.19,92)*dir;
   // A pan, an orbit and a dolly through the fold, not a simple scale/fade.
   camera=shot(paperBook,[
    {transform:cameraPose(),offset:0,easing:'cubic-bezier(.25,.52,.2,1)'},
    {transform:cameraPose(1.12,-sway*.36,-10,10,-dir*9,-dir*3),offset:.19,easing:'cubic-bezier(.38,.12,.25,1)'},
    {transform:cameraPose(1.90,anchor.x-sway*.45,anchor.y*.64+fromScroll*.1,13,-dir*18,-dir*6),offset:.40,easing:'linear'},
    {transform:cameraPose(2.08,sway*.57,-28,12,dir*7,dir*4),offset:.51,easing:'cubic-bezier(.19,.72,.2,1)'},
    {transform:cameraPose(closing?1.55:1.31,sway*.55,closing?44:13,closing?15:7,dir*13,dir*4),offset:.65,easing:ease},
    {transform:cameraPose(closing?.88:.97,-sway*.07,-3,-2,0,0),offset:.88,easing:ease},
    {transform:cameraPose(),offset:1}
   ],TRAVEL_MS);
   oldLayers=planeMotion(old,false,dir,SWAP_MS);
   bookTurn.hidden=false;bookTurn.className='book-turn turning';
   wipe=beginWipe(TRAVEL_MS,goingBack);
   await delay(SWAP_MS);
 }
 old.hidden=true;old.classList.remove('is-leaving','backwards');oldLayers.forEach(clearShot);
 for(const cord of old.querySelectorAll('.pull-cord'))resetCord(cord,old);
 next.hidden=false;next.classList.remove('is-incoming','backwards','first-opening');next.classList.add('is-current','pop-reveal');
 paperIndex=nextIndex;updatePaperNav();window.scrollTo({top:0,behavior:'instant'});
 if(nextIndex===0)startSignature(next);
 if(!reduce()){newLayers=planeMotion(next,true,dir,TRAVEL_MS-SWAP_MS);await delay(TRAVEL_MS-SWAP_MS)}
 bookTurn.hidden=true;bookTurn.className='book-turn';finishWipe(wipe);clearShot(camera);newLayers.forEach(clearShot);stopForeground();paperBook.classList.remove('cinematic-active');
 next.inert=false;paperBusy=false;updatePaperNav();
 if(closing&&!reduce())launchBird();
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

// Resting depth responds gently to the guest's pointer/finger; motion is on
// background surfaces only, so buttons never shift out from under a finger.
let parallaxX=0,parallaxY=0;
function idleDepth(x=0,y=0){
 if(reduce()||paperBusy||changing||current!==invite)return;
 parallaxX=clamp(x,-9,9);parallaxY=clamp(y,-6,6);
 paperBook.style.setProperty('--camera-x',parallaxX+'px');
 paperBook.style.setProperty('--camera-y',parallaxY+'px');
}
invite.addEventListener('pointermove',e=>{
 if(e.target.closest('button,a,.pull-cord'))return;
 idleDepth((e.clientX/innerWidth-.5)*14,(e.clientY/innerHeight-.5)*10);
},{passive:true});
invite.addEventListener('pointerleave',()=>idleDepth());
invite.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')idleDepth()},{passive:true});
