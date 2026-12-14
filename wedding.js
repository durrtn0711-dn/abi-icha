'use strict';
const $=id=>document.getElementById(id);
const welcome=$('welcome'),story=$('story'),gate=$('envelopeScreen'),invite=$('invitation'),film=$('film'),play=$('play'),help=$('playHelp'),sound=$('sound'),soundLabel=$('soundLabel'),envelope=$('envelope'),openEnvelope=$('openEnvelope'),inviteMusic=$('inviteMusic');
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let current=welcome,changing=false,opening=false,soundOn=true,soundChosen=false,audio=null,master=null,birdTimer=null,birdNotes=[];
// Render-clock delays only advance on displayed frames; a sleeping tab never
// completes a scene behind the guest's back.
let visibilityEpoch=0;
const delay=ms=>new Promise(resolve=>{let elapsed=0,last=null,epoch=visibilityEpoch;
 const step=now=>{if(epoch!==visibilityEpoch){last=null;epoch=visibilityEpoch}
  if(last!==null)elapsed+=Math.max(0,now-last);last=now;
  if(elapsed>=ms)resolve();else requestAnimationFrame(step)};
 requestAnimationFrame(step);
});
// A compositor-driven camera rig. Each paper set has independent rear, middle
// and foreground motion; the sheet crossing the lens conceals the set change.
const cameraWipe=$('cameraWipe'),wipeSheet=cameraWipe.querySelector('.wipe-paper'),cinemaForeground=$('cinemaForeground');
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const ease='cubic-bezier(.22,.72,.22,1)';
const activeShots=new Set(),pausedShots=new Set();
function shot(el,frames,duration){
 if(reduce()||!el||!el.animate)return null;
 const a=el.animate(frames,{duration,fill:'both',easing:'linear'});activeShots.add(a);
 if(document.hidden){a.pause();pausedShots.add(a)}return a;
}
function clearShot(a){if(a){activeShots.delete(a);pausedShots.delete(a);try{a.cancel()}catch{}}}
function atShot(a,fraction=1,fallback=0){
 if(!a)return delay(fallback);
 if(fraction>=1&&a.finished)return a.finished.catch(()=>{}).then(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
 const goal=Number(a.effect.getTiming().duration)*fraction;
 return new Promise(resolve=>{const frame=()=>{
  if(a.playState==='idle'||a.playState==='finished'||(Number(a.currentTime)||0)>=goal){resolve();return}
  requestAnimationFrame(frame)};requestAnimationFrame(frame)});
}
document.addEventListener('visibilitychange',()=>{
 visibilityEpoch++;document.documentElement.classList.toggle('motion-paused',document.hidden);
 if(document.hidden){for(const a of activeShots)if(a.playState==='running'||a.playState==='pending'){a.pause();pausedShots.add(a)}}
 else{for(const a of pausedShots)if(activeShots.has(a)&&a.playState==='paused')a.play();pausedShots.clear()}
});
// Monotonic cubic interpolation: velocity continues through intermediate keys
// and eases to zero only at true turns/endpoints. No jerky per-segment stops.
function curvePoint(points,t){
 let j=0;while(j<points.length-2&&t>points[j+1][0])j++;
 const a=points[j],b=points[j+1],dt=b[0]-a[0],u=clamp((t-a[0])/dt,0,1),u2=u*u,u3=u2*u;
 const slope=(k,col)=>{
   if(k===0||k===points.length-1)return 0;
   const p=points[k-1],q=points[k],r=points[k+1],l=(q[col]-p[col])/(q[0]-p[0]),n=(r[col]-q[col])/(r[0]-q[0]);
   return l*n<=0?0:2*l*n/(l+n);
 };
 return a.slice(1).map((v,i)=>(2*u3-3*u2+1)*v+(u3-2*u2+u)*dt*slope(j,i+1)+(-2*u3+3*u2)*b[i+1]+(u3-u2)*dt*slope(j+1,i+1));
}
function track(el,points,duration,pose){
 const n=Math.max(24,Math.ceil(duration/22)),frames=[];
 for(let i=0;i<=n;i++){const t=i/n;frames.push({offset:t,transform:pose(...curvePoint(points,t))})}
 return shot(el,frames,duration);
}
function cameraTrack(el,points,duration){return track(el,points,duration,cameraPose)}
// Cap resolution before a scene begins rather than changing image quality mid-flight.
const canvasScale=()=>Math.min(devicePixelRatio||1,innerWidth*innerHeight>900000?1.15:(navigator.hardwareConcurrency||6)<=4?1.15:1.45);
function frameClock(){let last=null,elapsed=0,epoch=visibilityEpoch;return now=>{
 if(epoch!==visibilityEpoch){epoch=visibilityEpoch;last=null}
 if(last!==null)elapsed+=Math.min(34,Math.max(0,now-last));last=now;return elapsed;
}}
function cameraPose(scale=1,x=0,y=0,pitch=0,yaw=0,roll=0){
 return 'perspective(1100px) translate3d('+x+'px,'+y+'px,0) rotateX('+pitch+'deg) rotateY('+yaw+'deg) rotateZ('+roll+'deg) scale('+scale+')';
}
function focusOffset(stage,target,scale,shiftY=0){
 const a=stage.getBoundingClientRect(),b=target.getBoundingClientRect();
 return {x:clamp((a.left+a.width*.5-b.left-b.width*.5)*scale,-innerWidth*.48,innerWidth*.48),
 y:clamp((a.top+a.height*.5-b.top-b.height*.5+shiftY)*scale,-innerHeight*.44,innerHeight*.44)};
}
function rectPose(r,w,h){return {cx:r.left+r.width/2,cy:r.top+r.height/2,sx:r.width/w,sy:r.height/h}}
function clipRect(r,pad=0){
 return 'inset('+Math.max(0,r.top-pad)+'px '+Math.max(0,innerWidth-r.right-pad)+'px '+Math.max(0,innerHeight-r.bottom-pad)+'px '+Math.max(0,r.left-pad)+'px round 3px)';
}
function portalReveal(scene,r,ms=1540){
 const start=clipRect(r,2);
 return shot(scene,[{clipPath:start,opacity:0,offset:0,easing:'linear'},{clipPath:start,opacity:1,offset:.12,easing:'cubic-bezier(.38,.04,.2,1)'},{clipPath:'inset(0px 0px 0px 0px round 0px)',opacity:1,offset:1}],ms);
}
function revealLinkedPage(old,next,nextIndex){
 old.hidden=true;old.classList.remove('is-leaving','backwards','linked-out');
 for(const cord of old.querySelectorAll('.pull-cord'))resetCord(cord,old);
 next.hidden=false;next.inert=true;next.classList.remove('is-incoming','backwards','first-opening','pop-reveal');
 next.classList.add('is-current','linked-rest');
 paperIndex=nextIndex;updatePaperNav();window.scrollTo({top:0,behavior:'instant'});
}
function finishLinkedPage(next){
 next.inert=false;paperBusy=false;updatePaperNav();
 const h=next.querySelector('h2,h3');if(h){h.setAttribute('tabindex','-1');h.focus({preventScroll:true})}
}
function beginWipe(duration,reverse=false){
 if(reduce())return null;
 cameraWipe.hidden=false;cameraWipe.classList.toggle('reversed',reverse);
 const dir=reverse?-1:1;
 return track(wipeSheet,[
  [0,dir*120,-dir*10,-dir*13,-dir*23],
  [.13,dir*120,-dir*10,-dir*13,-dir*23],
  [.40,0,0,-dir*5,0],
  [.55,0,0,dir*5,0],
  [.87,-dir*125,dir*12,dir*14,dir*20],
  [1,-dir*125,dir*12,dir*14,dir*20]
 ],duration,(x,y,z,ry)=>'translate3d('+x+'%,'+y+'%,0) rotateZ('+z+'deg) rotateY('+ry+'deg)');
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
 for(const [sel,dx,dy] of [['.book-spread',16,5],['.paper-cut-decor',-76,-32],['.pop-up-object',32,18],['.family-star-art',32,18],['.miniature-set',28,20]]){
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
 stopAutoPull();stopBirds();const before=current;before.hidden=true;before.classList.remove('exit','enter');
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
  await atShot(wipe,.43,490);
  showScene(to);clearShot(departure);
  const card=to.querySelector('.welcome-paper,.letter-stage');
  const arrival=shot(card,[{transform:cameraPose(1.27,24,-8,-7,12,4),offset:0,easing:ease},{transform:cameraPose(.975,-4,1,0,-1,-.4),offset:.8,easing:ease},{transform:cameraPose(),offset:1}],710);
  await Promise.all([atShot(arrival,1,710),atShot(wipe,1,710)]);clearShot(arrival);finishWipe(wipe);changing=false;
 }else{
  previous.classList.add('exit');await delay(400);showScene(to);changing=false;
 }
}
function resetEnvelope(){gate.style.visibility='';opening=false;openEnvelope.disabled=false;envelope.classList.remove('opening');gate.classList.remove('cinematic-active');}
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
 // Open the envelope, let the names visibly rise, then launch the paper storm.
 gate.classList.add('cinematic-active');changing=true;
 const stage=gate.querySelector('.letter-stage'),seal=envelope.querySelector('.wax-seal'),letter=envelope.querySelector('.letter-preview');
 const close=focusOffset(stage,seal,1.35);
 const camera=cameraTrack(stage,[[0,1,0,0,0,0,0],[.31,1.35,close.x,close.y,2,-10,-5],[.78,1.10,0,12,-2,4,0],[1,1,0,0,0,0,0]],1800);
 await delay(350);rustle();envelope.classList.add('opening');
 await atShot(camera,1,1720);clearShot(camera);await delay(240);
 // Let guests read Abi & Icha and 24.01.2027 on the card before take-off.
 await delay(450);
 const r=letter.getBoundingClientRect();const launch=paperBurst(r).catch(()=>{storm.hidden=true;stormRunning=false;gate.style.visibility='';showScene(invite);changing=false;scheduleAutoPull();});
 // Hidden by the duplicate flying card instead of disappearing during the rise.
 letter.style.opacity='0';
 await launch;
 letter.style.opacity='';gate.classList.remove('cinematic-active');
});
$('replay').addEventListener('click',()=>{
 if(changing||paperBusy||current!==invite)return;
 stopAutoPull();stopBackground();stopBirds();resetEnvelope();invite.hidden=true;invite.classList.remove('enter');current=story;story.hidden=false;story.classList.remove('enter');void story.offsetWidth;story.classList.add('enter');window.scrollTo(0,0);
 setSound(soundOn);if(soundOn)unlock();film.muted=!soundOn;film.preload='auto';try{film.currentTime=0}catch{}
 film.play().catch(()=>{play.hidden=false;help.hidden=false});
});
$('backHome').addEventListener('click',()=>{
 if(paperBusy||changing||current!==invite)return;
 stopAutoPull();stopBackground();resetEnvelope();move(welcome);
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
let autoPullTimer=0,autoPullFrame=0,autoPullActive=null;
const AUTO_PULL_MS=5000;
function stopAutoPull(){
 clearTimeout(autoPullTimer);autoPullTimer=0;cancelAnimationFrame(autoPullFrame);autoPullFrame=0;
 if(autoPullActive){resetCord(autoPullActive.cord,autoPullActive.slide);autoPullActive=null}
}
function scheduleAutoPull(){
 stopAutoPull();
 if(current!==invite||paperBusy||changing||invite.hidden||document.hidden)return;
 const slide=paperSlides[paperIndex],cord=slide.querySelector('.pull-cord');
 if(!cord||slide.inert||slide.hidden)return;
 const target=paperSlides.findIndex(el=>el.id===cord.dataset.pull);
 if(target<0)return;
 autoPullTimer=setTimeout(()=>{
  autoPullTimer=0;if(current!==invite||paperBusy||changing||document.hidden||paperSlides[paperIndex]!==slide)return;
  if(reduce()){goPaper(target);return}
  autoPullActive={cord,slide};cord.classList.add('dragging');slide.classList.add('pulling');
  const start=performance.now(),duration=620;
  const tick=now=>{
   if(!autoPullActive)return;
   const t=clamp((now-start)/duration,0,1),q=t*t*(3-2*t),pull=72*q;
   cord.style.setProperty('--pull',pull+'px');slide.style.setProperty('--page-pull',pull+'px');slide.style.setProperty('--page-tilt',(-pull*.065)+'deg');
   if(t<1){autoPullFrame=requestAnimationFrame(tick);return}
   autoPullFrame=0;autoPullActive=null;
   slide.style.setProperty('--depart-shift',(pull*.18)+'px');slide.style.setProperty('--depart-tilt',(-pull*.065)+'deg');goPaper(target);
  };autoPullFrame=requestAnimationFrame(tick);
 },AUTO_PULL_MS);
}

function updatePaperNav(){
 paperBack.hidden=paperIndex===0;paperBack.disabled=paperBusy;
 const dots=Array.from(document.querySelectorAll('.paper-progress i'));dots.forEach((d,i)=>d.classList.toggle('on',i===paperIndex));
 document.querySelector('.paper-progress').setAttribute('aria-label','Halaman '+(paperIndex+1)+' dari '+paperSlides.length);
 scheduleAutoPull();
}
function resetCord(el,slide){
 el.style.setProperty('--pull','0px');slide.style.setProperty('--page-pull','0px');slide.style.setProperty('--page-tilt','0deg');slide.style.removeProperty('--depart-shift');slide.style.removeProperty('--depart-tilt');el.classList.remove('dragging');slide.classList.remove('pulling');
}
function resetPaper(){
 stopAutoPull();paperIndex=0;paperBusy=false;bookTurn.hidden=true;bookTurn.className='book-turn';paperBook.classList.remove('cinematic-active');stopForeground();paperSlides.forEach((p,i)=>{
   p.hidden=i!==0;p.inert=i!==0;p.classList.remove('is-current','is-incoming','is-leaving','backwards','pulling','snapback','first-opening','pop-reveal','linked-rest','linked-out','matching-stars','folding-to-final');
   if(i===0)p.classList.add('is-current','first-opening');
   for(const el of p.querySelectorAll('.pull-cord'))resetCord(el,p);
 });updatePaperNav();
}
resetPaper();
// Experimental paper flight and constellation sequence. This is a local preview only.
const storm=$('paperStorm'),stormSheets=$('stormSheets'),stormHero=$('stormHero'),bundleStage=$('bundleStage'),unfoldPaper=$('unfoldPaper'),unfoldScreen=$('unfoldScreen'),starJourney=$('starJourney');
let stormRunning=false;
const sheetPose=(x,y,z,rx,ry,rz,sz=1)=>'translate3d('+x+'px,'+y+'px,'+z+'px) rotateX('+rx+'deg) rotateY('+ry+'deg) rotateZ('+rz+'deg) scale('+sz+')';
function safeRandom(seed){let n=Math.sin(seed*125.317+78.1)*43758.5453;return n-Math.floor(n)}
async function paperBurst(rect){
 stormRunning=true;storm.hidden=false;storm.className='paper-storm';stormHero.style.opacity='';stormSheets.replaceChildren();bundleStage.hidden=true;unfoldScreen.hidden=true;unfoldPaper.disabled=true;bundleStage.className='origami-garden';cancelAnimationFrame(origamiFrame);
 const w=innerWidth,h=innerHeight,m=Math.max(w,h),x0=rect.left+rect.width/2-w/2,y0=rect.top+rect.height/2-h/2,shots=[];
 const heroTransform=(x,y,z,a,b,c,s)=>'translate(-50%,-50%) '+sheetPose(x,y,z,a,b,c,s);
 const startScale=rect.width/Math.min(w*.7,320);
 shots.push(shot(stormHero,[
   {opacity:1,transform:heroTransform(x0,y0,0,0,0,0,startScale),offset:0,easing:ease},
   {opacity:1,transform:heroTransform(x0*.6,y0-90,75,-18,13,-5,startScale*1.12),offset:.18,easing:ease},
   {opacity:1,transform:heroTransform(-w*.18,-h*.12,180,32,-36,-14,1.3),offset:.42,easing:'cubic-bezier(.4,.02,.23,1)'},
   {opacity:1,transform:heroTransform(w*.28,-h*.35,100,-20,58,32,1),offset:.60,easing:ease},
   {opacity:0,transform:heroTransform(w*1.23,-h*.55,-100,50,155,77,.6),offset:.88},
   {opacity:0,transform:heroTransform(w*1.23,-h*.55,-100,50,155,77,.6),offset:1}],2450));
 // Sheets launch from the envelope. A staggered 3x2 cluster passes through the
 // camera plane, then separates into distinct side/top/bottom trajectories.
 const colors=['#fbf6e8','#e6e1ce','#f7f4ec','#ccd6bf','#f8f1e0','#e0e5d6'];
 for(let i=0;i<24;i++){
  const front=i<6,r=safeRandom(i+3),q=safeRandom(i+79),t=safeRandom(i+41),d=document.createElement('i');
  d.className='storm-sheet';const sw=front?Math.max(w*.62,h*.42):Math.max(62,m*(.12+r*.20));
  const sh=front?h*.64:sw*(.66+q*.59);
  d.style.setProperty('--sw',sw+'px');d.style.setProperty('--sh',sh+'px');d.style.setProperty('--paper',colors[i%colors.length]);d.style.zIndex=String(front?22+i:4+i%11);stormSheets.append(d);
  const gx=front?(i%3-1)*w*.34:(r-.5)*w*1.35,gy=front?(Math.floor(i/3)-.5)*h*.5:(q-.5)*h*.94;
  const dir=(i%2?1:-1),xEnd=(r-.5)*w*.6+dir*w*(1.05+t*.55),yEnd=(q-.5)*h*2.5;
  const a=shot(d,[
   {opacity:0,transform:sheetPose(x0,y0-rect.height*.12,-450,35+q*65,-30+r*60,dir*(15+t*70),.10),offset:0},
   {opacity:0,transform:sheetPose(x0,y0-rect.height*.12,-450,35+q*65,-30+r*60,dir*(15+t*70),.10),offset:.08+i%5*.016,easing:'cubic-bezier(.1,.75,.22,1)'},
   {opacity:1,transform:sheetPose(x0+(gx-x0)*.35,y0-100,-40,-24+r*40,dir*40,dir*30,.64),offset:.27+i%3*.015,easing:'cubic-bezier(.38,.03,.21,1)'},
   {opacity:1,transform:sheetPose(gx,gy,front?90:150,front?dir*5:55*q,front?dir*8:dir*42,front?dir*8:dir*75,front?1.32:1.04),offset:.49,easing:'cubic-bezier(.33,.1,.24,1)'},
   {opacity:1,transform:sheetPose(gx+dir*w*.27,gy+dir*h*.13,front?120:30,dir*36,dir*45,dir*(45+q*55),front?1.15:.8),offset:.65,easing:ease},
   {opacity:0,transform:sheetPose(xEnd,yEnd,-280,dir*80,dir*190,dir*180,.45),offset:.94},
   {opacity:0,transform:sheetPose(xEnd,yEnd,-280,dir*80,dir*190,dir*180,.45),offset:1}
  ],2650+Math.round(t*250));shots.push(a);
 }
 const backdrop=storm.querySelector('.storm-backdrop');
 const bg=shot(backdrop,[{opacity:0,offset:0},{opacity:0,offset:.36},{opacity:1,offset:.49},{opacity:1,offset:1}],2700);
 shots.push(bg);rustle();
 // Once the cluster has filled the lens, the fold of the first card disappears.
 await atShot(bg,.51,1350);gate.style.visibility='hidden';
 await atShot(bg,.78,750);
 const flight=butterflyFlight();
 await Promise.all(shots.map(a=>atShot(a,1,1500)));
 backdrop.style.opacity='1';shots.forEach(clearShot);stormSheets.replaceChildren();stormHero.style.opacity='0';
 await flight;
}
// One continuous creased-paper mesh. The same facets fly, fold and flatten.
const origamiCanvas=$('origamiCanvas'),origamiCtx=origamiCanvas.getContext('2d'),bloom=$('origamiBloom');
let origamiFrame=0,origamiW=0,origamiH=0,origamiDpr=1,origamiPose=null,origamiLanding=null;
const mix=(a,b,t)=>a+(b-a)*t,sm=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const origamiRing=[
 // [folded x,y,z, opened x,y]. Shared ring points are joined by crease edges.
 [0,-.43,.04,0,-1], [.56,-.91,.15,.5,-1], [1.12,-.83,.03,1,-1], [.93,-.33,-.03,1,-.5],
 [.36,.02,.12,1,0], [.92,.48,.04,1,.5], [.77,.78,-.01,1,1], [.26,.49,.12,.5,1],
 [0,.56,.03,0,1],[-.26,.49,.12,-.5,1],[-.77,.78,-.01,-1,1],[-.92,.48,.04,-1,.5],
 [-.36,.02,.12,-1,0],[-.93,-.33,-.03,-1,-.5],[-1.12,-.83,.03,-1,-1],[-.56,-.91,.15,-.5,-1]
];
const paperGrainCanvas=document.createElement('canvas');paperGrainCanvas.width=paperGrainCanvas.height=96;
const grainCtx=paperGrainCanvas.getContext('2d');let grain=grainCtx.createImageData(96,96);
for(let i=0;i<96*96;i++){let g=grain.data,k=i*4,r=safeRandom(i+21);g[k]=g[k+1]=g[k+2]=r>.48?255:53;g[k+3]=Math.round(7+17*safeRandom(i+1209))}
grainCtx.putImageData(grain,0,0);
const grainPattern=origamiCtx.createPattern(paperGrainCanvas,'repeat');
function resizeOrigami(){
 const r=bundleStage.getBoundingClientRect();origamiW=r.width||innerWidth;origamiH=r.height||innerHeight;origamiDpr=canvasScale();
 const w=Math.round(origamiW*origamiDpr),h=Math.round(origamiH*origamiDpr);
 if(origamiCanvas.width!==w||origamiCanvas.height!==h){origamiCanvas.width=w;origamiCanvas.height=h}
 origamiCtx.setTransform(origamiDpr,0,0,origamiDpr,0,0);
}
function landingPoint(){
 const a=bundleStage.getBoundingClientRect(),b=bloom.getBoundingClientRect();
 // The center of the first, large ivory orchid in the cut-paper photograph.
 const x=b.left-a.left+b.width*.365,y=b.top-a.top+b.height*.218;
 return {x,y,r:Math.min(origamiW*.184,origamiH*.118,120)};
}
function drawOrigami(p){
 const ctx=origamiCtx;ctx.clearRect(0,0,origamiW,origamiH);if(!p||p.r<1)return;
 const flat=clamp(p.flat||0,0,1),turn=p.turn||0,pitch=p.pitch||0,roll=p.roll||0,flap=p.flap||0;
 const sinY=Math.sin(turn),cosY=Math.cos(turn),sinX=Math.sin(pitch),cosX=Math.cos(pitch),sinZ=Math.sin(roll),cosZ=Math.cos(roll);
 const topOpen=sm((flat-.32)/.68),lowOpen=sm((flat-.10)/.64),sideOpen=sm((flat-.03)/.94);
 let rawRing=origamiRing.map((v,i)=>{
  const time=i===4||i===12?sideOpen:(v[1]>=0?lowOpen:topOpen);
  let x=mix(v[0],v[3],time),y=mix(v[1],v[4],time),z=v[2]*(1-flat);
  // A real hinge at the central fold line. Both wings rotate independently.
  const fa=(1-flat)*flap*(.94+.06*Math.cos(i));const rx=x*Math.cos(fa);z+=Math.abs(x)*Math.sin(fa);
  return {x:rx,y,z};
 });
 const center={x:0,y:0,z:.15*(1-flat)};
 function orient(v){let x=v.x*cosY+v.z*sinY,z=-v.x*sinY+v.z*cosY,y=v.y*cosX-z*sinX;z=v.y*sinX+z*cosX;return {x:x*cosZ-y*sinZ,y:x*sinZ+y*cosZ,z};}
 function point(v){const a=orient(v),f=4.1/Math.max(2.55,4.1-a.z);return {x:p.x+a.x*p.r*f,y:p.y+a.y*p.r*f,z:a.z};}
 let vertices=rawRing.map(point);const c=point(center);
 const trace=pts=>{ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);for(let j=1;j<pts.length;j++)ctx.lineTo(pts[j].x,pts[j].y);ctx.closePath()};
 // Project a soft paper shadow onto the flower or garden behind the folded sheet.
 if(flat<.92){ctx.save();ctx.globalAlpha=.19*(1-flat)*(p.shadow??1);ctx.shadowColor='#5b674b';ctx.shadowBlur=Math.min(8,Math.max(4,p.r*.055));ctx.shadowOffsetX=p.r*.065;ctx.shadowOffsetY=p.r*.14;trace(vertices);ctx.fillStyle='#4c5c40';ctx.fill();ctx.restore();}
 // Each triangular panel has a narrow raised interior crease. The triangulation
 // stays connected as the outer wing corners are opened into a flat square.
 const faces=[];
 for(let i=0;i<rawRing.length;i++){
  const a=rawRing[i],b=rawRing[(i+1)%rawRing.length];
  const mid={x:(a.x+b.x)*.34,y:(a.y+b.y)*.34,z:(a.z+b.z)*.34+(.12+.025*Math.cos(i*2.2))*(1-flat)};
  const m=point(mid),pa=vertices[i],pb=vertices[(i+1)%vertices.length];
  const flip=i>=8?1:-1;
  faces.push({pts:[c,pa,m],depth:(c.z+pa.z+m.z)/3,shade:(i%4===0?-.09:.022)+flip*.032});
  faces.push({pts:[pa,pb,m],depth:(pa.z+pb.z+m.z)/3,shade:i%3===0?-.035:.055});
  faces.push({pts:[pb,c,m],depth:(pb.z+c.z+m.z)/3,shade:i%4===1?-.095:.009});
 }
 faces.sort((a,b)=>a.depth-b.depth);
 ctx.lineJoin='round';ctx.lineCap='round';
 for(const f of faces){
  const [a,b,c]=f.pts;const cross=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  let light=239+f.shade*115*(1-flat)+Math.min(1,Math.max(-1,cross/(p.r*p.r||1)))*7*(1-flat);
  const tint=flat*3;let rr=Math.round(clamp(light+7,0,255)),gg=Math.round(clamp(light+2+tint,0,255)),bb=Math.round(clamp(light-14+tint,0,255));
  const grad=ctx.createLinearGradient(a.x,a.y,b.x===a.x?b.x+.01:b.x,b.y===a.y?b.y+.01:b.y);
  grad.addColorStop(0,'rgb('+Math.min(255,rr+5)+','+Math.min(255,gg+5)+','+Math.min(255,bb+7)+')');
  grad.addColorStop(1,'rgb('+rr+','+gg+','+bb+')');
  trace(f.pts);ctx.fillStyle=grad;ctx.fill();
  ctx.strokeStyle='rgba(144,139,112,'+(.055+.12*(1-flat))+')';ctx.lineWidth=Math.max(.55,Math.min(1.1,p.r*.008));ctx.stroke();
 }
 ctx.save();trace(vertices);ctx.clip();if(grainPattern){ctx.fillStyle=grainPattern;ctx.globalAlpha=.50;ctx.fillRect(p.x-p.r*1.5,p.y-p.r*1.5,p.r*3,p.r*3)}ctx.restore();
 // Exterior paper edge and center body ridge are part of the same folded sheet.
 trace(vertices);ctx.strokeStyle='rgba(154,151,120,'+(.42*(1-flat)+.12)+')';ctx.lineWidth=Math.max(.7,Math.min(1.6,p.r*.01));ctx.stroke();
 if(flat<.97){
   const tip1=point({x:0,y:-.47,z:.15}),tip2=point({x:0,y:.53,z:.135}),l=point({x:-.045*(1-flat),y:.21,z:.19}),r=point({x:.045*(1-flat),y:.21,z:.19});
   ctx.save();ctx.globalAlpha=(1-flat)*.96;trace([tip1,l,tip2,r]);let g=ctx.createLinearGradient(l.x,l.y,r.x||l.x+1,r.y||l.y+1);g.addColorStop(0,'#a89c76');g.addColorStop(.50,'#f9f0d5');g.addColorStop(1,'#c7b994');ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='#a79c7b';ctx.lineWidth=.65;ctx.stroke();ctx.restore();
 }
 origamiPose=p;
}
function tweenOrigami(ms,updater){
 cancelAnimationFrame(origamiFrame);return new Promise(resolve=>{const clock=frameClock();
 const frame=now=>{const elapsed=clock(now),t=clamp(elapsed/ms,0,1);updater(t,elapsed);if(t<1)origamiFrame=requestAnimationFrame(frame);else{origamiFrame=0;resolve()}};
 origamiFrame=requestAnimationFrame(frame)});
}
function pathPoint(points,t){return curvePoint(points,t)}
let origamiResizeDirty=true;
window.addEventListener('resize',()=>{origamiResizeDirty=true},{passive:true});
function restOrigami(){
 const initial=origamiPose?.flap??.18,clock=frameClock();
 const animate=now=>{
  if(!stormRunning||!bundleStage.classList.contains('perched')||bundleStage.classList.contains('opening')){origamiFrame=0;return}
  if(origamiResizeDirty){resizeOrigami();origamiLanding=landingPoint();origamiResizeDirty=false;
   unfoldPaper.style.setProperty('--land-x',origamiLanding.x+'px');unfoldPaper.style.setProperty('--land-y',origamiLanding.y+'px')}
  const t=clock(now),l=origamiLanding,blend=sm(t/500);
  const flap=mix(initial,.18+.075*Math.sin(t/760)+.04*Math.sin(t/1320),blend);
  drawOrigami({x:l.x,y:l.y-2,r:l.r,flat:0,flap,turn:.07,pitch:.12,roll:-.07,shadow:.8});
  origamiFrame=requestAnimationFrame(animate);
 };
 origamiResizeDirty=true;origamiFrame=requestAnimationFrame(animate);
}
async function butterflyFlight(){
 bundleStage.hidden=false;bundleStage.className='origami-garden landing';unfoldPaper.disabled=true;
 resizeOrigami();origamiLanding=landingPoint();const w=origamiW,h=origamiH,l=origamiLanding;
 // The final paper flies back from the right edge, creases into a butterfly,
 // arcs above the flower and banks downward to land.
 void bundleStage.offsetWidth;bundleStage.classList.add('visible');
 const pts=[[0,1.21*w,.25*h,l.r*.55,-.3],[.22,.64*w,.205*h,l.r*.86,-.22],[.43,.30*w,.31*h,l.r*1.10,-.22],[.60,.63*w,.34*h,l.r*1.12,.16],[.76,.68*w,l.y-h*.13,l.r*1.04,.16],[.91,l.x+12,l.y-25,l.r*1.01,-.09],[1,l.x,l.y-2,l.r,-.07]];
 await tweenOrigami(3300,(t,now)=>{
   const [x,y,r,roll]=pathPoint(pts,t);
   const f=1-sm(t/.28),landing=sm((t-.80)/.20);
   const flutter=(.51+.45*Math.sin(now/76))* (1-f)*(1-landing)+landing*.18;
   drawOrigami({x,y:y+Math.sin(now/132)*7*(1-landing)*(1-f),r,flat:f,flap:flutter,turn:.22*Math.sin(t*8)*(1-landing)+.07*landing,pitch:.12+.32*Math.sin(t*6)*(1-landing),roll,shadow:.25+landing*.55});
 });
 bundleStage.classList.add('perched');unfoldPaper.disabled=false;restOrigami();
 // Both the visible butterfly and the accessible label trigger the same unfold.
 unfoldPaper.focus({preventScroll:true});
}
unfoldPaper.addEventListener('click',async()=>{
 if(!stormRunning||unfoldPaper.disabled||current!==gate)return;
 unfoldPaper.disabled=true;bundleStage.classList.add('opening');bundleStage.classList.remove('perched');cancelAnimationFrame(origamiFrame);rustle();
 const start={...(origamiPose||{x:origamiW*.5,y:origamiH*.5,r:Math.min(origamiW*.2,130),flat:0,flap:.15,roll:-.07,turn:0,pitch:.1})};
 const cx=origamiW*.5,cy=origamiH*.43,base=Math.min(origamiW*.38,origamiH*.25,230);
 // Lift from the flower towards the guest and spread the wing hinge first.
 await tweenOrigami(640,t=>{const q=sm(t);drawOrigami({x:mix(start.x,cx,q),y:mix(start.y,cy,q),r:mix(start.r,base*.71,q),flat:0,flap:mix(start.flap||.2,.025,q),turn:mix(start.turn||0,.19*Math.sin(q*Math.PI),q),pitch:mix(start.pitch,.28,q),roll:mix(start.roll,-.09,q),shadow:.8*(1-q)})});
 // The corner folds reopen in sequence, the lower wings then the upper wings,
 // and the center ridge settles flat — not a zoomed static butterfly image.
 await tweenOrigami(1350,t=>{const q=sm(t);drawOrigami({x:cx,y:mix(cy,origamiH*.5,q),r:mix(base*.71,base,q),flat:q,flap:0,turn:.19*Math.sin(q*Math.PI),pitch:mix(.28,0,q),roll:mix(-.09,0,q),shadow:0})});
 // Continue through the very same sheet until it covers the lens.
 await tweenOrigami(680,t=>{const q=sm(t);drawOrigami({x:cx,y:origamiH*.5,r:mix(base,Math.max(origamiW,origamiH)*.7,q),flat:1,flap:0,turn:0,pitch:0,roll:0,shadow:0})});
 gate.style.visibility='';showScene(invite);bundleStage.classList.add('revealing');
 const fade=shot(storm,[{opacity:1,offset:0},{opacity:.95,offset:.12,easing:'cubic-bezier(.36,.02,.22,1)'},{opacity:0,offset:1}],1040);
 await atShot(fade,1,700);storm.hidden=true;clearShot(fade);storm.className='paper-storm';bundleStage.hidden=true;bundleStage.className='origami-garden';storm.querySelector('.storm-backdrop').style.opacity='';stormRunning=false;
 await delay(420);changing=false;scheduleAutoPull();$('inviteHeading').focus({preventScroll:true});
});

function bezier(p,q,c,t){let s=1-t;return {x:s*s*p.x+2*s*t*c.x+t*t*q.x,y:s*s*p.y+2*s*t*c.y+t*t*q.y}}
function flightFrames(p,q,c,size,side){
 const out=[];for(let i=0;i<=60;i++){const u=i/60,t=u*u*(3-2*u);const at=bezier(p,q,c,t);out.push({offset:u,opacity:1,transform:'translate3d('+(at.x-size/2)+'px,'+(at.y-size/2)+'px,0) rotate('+(side*220*t)+'deg) scale('+(0.51+Math.sin(Math.PI*t)*.65+t*.28)+')'})}return out;
}
async function starTransition(old,next,nextIndex){
 starJourney.hidden=true;starJourney.className='star-journey';const sheet=starJourney.querySelector('.map-sheet'),sky=starJourney.querySelector('.journey-sky'),pins=Array.from(starJourney.querySelectorAll('.map-origin-pin')),trails=$('starTrails'),starA=$('flightBangka'),starB=$('flightJepara'),reveal=starJourney.querySelector('.star-reveal-sheet');
 pins.forEach(pin=>{pin.classList.remove('is-lit');pin.querySelector('.pin-star').style.opacity=''});
 trails.replaceChildren();
 const all=[];
 const mapSource=old.querySelector('.pop-location .pop-upright img')||old.querySelector('.pop-location')||old;
 const origin=mapSource.getBoundingClientRect();
 starJourney.hidden=false;sheet.style.opacity='1';
 const r=sheet.getBoundingClientRect(),sx=origin.width/r.width,sy=origin.height/r.height;
 const moveX=origin.left+origin.width/2-r.left-r.width/2,moveY=origin.top+origin.height/2-r.top-r.height/2;
 const aperture=portalReveal(starJourney,origin,1550);
 const mapIn=shot(sheet,[
  {opacity:1,transform:'translate3d('+moveX+'px,'+moveY+'px,0) scale('+sx+','+sy+') rotateX(0deg)',offset:0,easing:'cubic-bezier(.34,.03,.2,1)'},
  {opacity:1,transform:'translate3d(0,0,0) scale(1,1) rotateX(0deg)',offset:1}
 ],1550);
 all.push(mapIn);await Promise.all([atShot(aperture,1,1550),atShot(mapIn,1,1550)]);clearShot(aperture);
 pins.forEach(pin=>pin.classList.add('is-lit'));await delay(780);
 const viewportW=innerWidth,viewportH=innerHeight;
 const centerOf=el=>{const r=el.getBoundingClientRect();return {x:r.left+r.width*.5,y:r.top+r.height*.5}};
 const pp=pins.map(pin=>centerOf(pin.querySelector('.pin-star')));
 const radius=Math.min(viewportW*.19,110),center={x:viewportW*.5,y:viewportH*.34};
 const targets=[{x:center.x-radius,y:center.y},{x:center.x+radius,y:center.y}];
 const controls=[{x:pp[0].x-viewportW*.17,y:viewportH*.07},{x:pp[1].x+viewportW*.12,y:viewportH*.08}];
 const skyShot=shot(sky,[{opacity:0,offset:0,easing:ease},{opacity:1,offset:1}],950);all.push(skyShot);
 clearShot(mapIn);
 all.push(shot(sheet,[{opacity:1,transform:'none',offset:0,easing:'cubic-bezier(.35,.07,.2,1)'},{opacity:1,transform:'translate3d(0,29%,0) rotateX(27deg) scale(.83)',offset:.44,easing:ease},{opacity:0,transform:'translate3d(0,90%,0) rotateX(62deg) scale(.63)',offset:1}],1170));
 const stars=[starA,starB];
 const duration=1320;
 const fly=stars.map((el,i)=>shot(el,flightFrames(pp[i],targets[i],controls[i],40,i?1:-1),duration));
 pins.forEach(pin=>pin.querySelector('.pin-star').style.opacity='0');
 // Small glowing paper fragments follow the star paths with independent delay.
 for(let i=0;i<2;i++)for(let j=0;j<13;j++){
    const el=document.createElement('i');el.style.setProperty('--spark-size',(3+(j*7)%6)+'px');trails.append(el);
    const start=j*.052,at=bezier(pp[i],targets[i],controls[i],Math.min(1,start+.12));
    const end=bezier(pp[i],targets[i],controls[i],Math.min(1,start+.24));
    const tr=(p,s)=>'translate3d('+p.x+'px,'+p.y+'px,0) scale('+s+')';
    const frames=[{opacity:0,transform:tr(at,.2),offset:0},{opacity:0,transform:tr(at,.2),offset:start},{opacity:.95,transform:tr(at,1),offset:start+.055},{opacity:0,transform:tr(end,.45),offset:Math.min(.98,start+.28)},{opacity:0,transform:tr(end,.2),offset:1}];
    all.push(shot(el,frames,duration+240));
 }
 await Promise.all(fly.map(a=>atShot(a,1,duration)));
 const orbit=stars.map((el,i)=>{
   const frames=[];for(let j=0;j<=60;j++){const u=j/60,t=u*u*(3-2*u),angle=Math.PI*(i?0:1)+Math.PI*2*t;const x=center.x+Math.cos(angle)*radius*(1-.17*t),y=center.y+Math.sin(angle)*radius*.70;frames.push({offset:u,opacity:1,transform:'translate3d('+(x-20)+'px,'+(y-20)+'px,0) rotate('+(t*250*(i?1:-1)+(i?220:-220))+'deg) scale('+(0.79+0.15*Math.sin(Math.PI*t))+')'})}
   return shot(el,frames,1380);
 });
 fly.forEach(clearShot);all.push(...orbit);
 await delay(780);
 // The two flying stars themselves become the two stars printed on the
 // family page. The sky dissolves behind them instead of cutting to a sheet.
 next.classList.add('matching-stars');revealLinkedPage(old,next,nextIndex);
 const targetStars=Array.from(next.querySelectorAll('.family-star'));
 const from=stars.map(el=>getComputedStyle(el).transform);
 const aims=targetStars.map(el=>el.getBoundingClientRect());
 starJourney.style.background='transparent';clearShot(skyShot);sky.style.opacity='1';
 const skyFade=shot(sky,[{opacity:1,offset:0,easing:'cubic-bezier(.38,.04,.2,1)'},{opacity:0,offset:1}],1500);
 const land=stars.map((el,i)=>{
   const t=aims[i],mat=new DOMMatrixReadOnly(from[i]==='none'?undefined:from[i]);
   const angle=Math.atan2(mat.b,mat.a)*180/Math.PI,scale=Math.hypot(mat.a,mat.b);
   const endX=t.left+t.width/2-20,endY=t.top+t.height/2-20;
   const first='translate3d('+mat.e+'px,'+mat.f+'px,0) rotate('+angle+'deg) scale('+scale+')';
   const last='translate3d('+endX+'px,'+endY+'px,0) rotate(0deg) scale('+(t.width/40)+')';
   const anim=shot(el,[{opacity:1,transform:first,offset:0,easing:'cubic-bezier(.34,.03,.2,1)'},{opacity:1,transform:last,offset:.91},{opacity:1,transform:last,offset:1}],1500);
   clearShot(orbit[i]);return anim;
 });
 await Promise.all([atShot(skyFade,1,1500),...land.map(a=>atShot(a,1,1500))]);
 starJourney.hidden=true;next.classList.remove('matching-stars');starJourney.style.background='';sheet.style.opacity='';sky.style.opacity='';
 all.forEach(clearShot);land.forEach(clearShot);clearShot(skyFade);trails.replaceChildren();finishLinkedPage(next);

}

// Interactive paper-cut journey. Road and buildings are a stylised route, not GPS.
const roadJourney=$('roadJourney'),roadCanvas=$('roadCanvas'),roadTitle=$('roadTitle'),roadProgress=$('roadProgress'),roadPaperReveal=$('roadPaperReveal'),skipRoad=$('skipRoad');
const routeStopNames=['Tugu Kartini','Gedung Wanita','De Anglo Resto'];
// Side placement relative to the road in this illustrated journey.
const ROAD_SITE_SIDE={gedung:'south',resto:'south'};
const routeGround={x:820,y:270};
const routePoints=[];
function appendRoute(x,y){const prev=routePoints[routePoints.length-1];routePoints.push({x,y,d:prev?prev.d+Math.hypot(x-prev.x,y-prev.y):0})}
appendRoute(820,650);appendRoute(820,370);
for(let i=1;i<=28;i++){let t=i/28,s=1-t;appendRoute(s*s*820+2*s*t*820+t*t*744,s*s*370+2*s*t*310+t*t*310)}
appendRoute(170,310);
const routeLength=routePoints[routePoints.length-1].d;
function roadAt(t){
 const d=clamp(t,0,1)*routeLength;
 let i=1;while(i<routePoints.length-1&&routePoints[i].d<d)i++;
 const a=routePoints[i-1],b=routePoints[i],q=(d-a.d)/(b.d-a.d||1);
 return {x:a.x+(b.x-a.x)*q,y:a.y+(b.y-a.y)*q,angle:Math.atan2(b.y-a.y,b.x-a.x)};
}
function easeLerp(a,b,t){return a+(b-a)*t}
function smooth(t){t=clamp(t,0,1);return t*t*(3-2*t)}
function roadMotion(t){ // gentle pull-away, continuous travel, then braking
 const a=.15,b=.88;
 if(t<a)return .5*t*t/a/(1-(a+1-b)*.5);
 if(t<=b)return (t-a*.5)/(1-(a+1-b)*.5);
 return 1-.5*(1-t)*(1-t)/(1-b)/(1-(a+1-b)*.5);
}
const roadGrain=document.createElement('canvas');roadGrain.width=roadGrain.height=160;
{const c=roadGrain.getContext('2d');c.fillStyle='#627f5420';for(let i=0;i<54;i++)c.fillRect(safeRandom(i+421)*158,safeRandom(i+912)*158,1.1,1.1)}
const roadPatterns=new WeakMap();
function roadTexture(ctx){if(!roadPatterns.has(ctx))roadPatterns.set(ctx,ctx.createPattern(roadGrain,'repeat'));return roadPatterns.get(ctx)}
const discUnit=Array.from({length:24},(_,i)=>[Math.cos(i*Math.PI/12),Math.sin(i*Math.PI/12)]);
function paintVillage(ctx,w,h,progress,elapsed){
 const travel=roadAt(progress),before=roadAt(progress-.009),after=roadAt(progress+.009);travel.angle=Math.atan2(after.y-before.y,after.x-before.x);
 const arrival=smooth((progress-.84)/.16),tilt=easeLerp(-.12,.13,smooth(progress));
 const zoom=Math.min(w/465,h/690)*easeLerp(.94,1.34,arrival);
 const cameraToVenue=ROAD_SITE_SIDE.resto==='south'?407:143;
 const afterTurn=smooth((progress-.31)/.22);
 const gedungY=ROAD_SITE_SIDE.gedung==='south'?82:-115,restoY=ROAD_SITE_SIDE.resto==='south'?82:-115;
 const sidePan=easeLerp(gedungY,restoY,smooth((progress-.64)/.18));
 const roadFocusY=easeLerp(travel.y-115,travel.y+sidePan,afterTurn);
 const lookX=easeLerp(travel.x+Math.cos(travel.angle)*73,168,arrival),lookY=easeLerp(roadFocusY,cameraToVenue,arrival);
 const cos=Math.cos(tilt),sin=Math.sin(tilt);
 const P=(x,y,z=0)=>{const dx=x-lookX,dy=y-lookY;return [w*.5+(dx*cos-dy*sin)*zoom,h*.51+((dx*sin+dy*cos)*.72-z)*zoom]};
 const poly=(v,fill,stroke='',line=1)=>{
   ctx.beginPath();v.forEach((p,i)=>{let q=P(...p);if(i)ctx.lineTo(...q);else ctx.moveTo(...q)});ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line*zoom;ctx.stroke()}
 };
 const line=(v,color,width,dash=[])=>{ctx.beginPath();v.forEach((p,i)=>{const q=P(...p);i?ctx.lineTo(...q):ctx.moveTo(...q)});ctx.strokeStyle=color;ctx.lineWidth=width*zoom;ctx.setLineDash(dash.map(n=>n*zoom));ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();ctx.setLineDash([])};
 function disc(x,y,r,z,color,stroke=''){const points=discUnit.map(([dx,dy])=>[x+dx*r,y+dy*r,z]);poly(points,color,stroke)}
 function box(x,y,ww,dd,hh,colors,z=0){
  const X=x+ww,Y=y+dd,Z=z+hh;
  poly([[x,y,z],[X,y,z],[X,Y,z],[x,Y,z]],'#5a6e492c');
  poly([[X,y,z],[X,Y,z],[X,Y,Z],[X,y,Z]],colors[1]||colors[0]);
  poly([[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],colors[2]||colors[0],'#6d7e642e',.6);
  poly([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],colors[0],'#6b805b35',.7);
 }
 function roof(x,y,ww,dd,z,height,colors){
  const X=x+ww,Y=y+dd,mid=x+ww*.5;
  poly([[mid,y,z+height],[X,y,z],[X,Y,z],[mid,Y,z+height]],colors[1]);
  poly([[x,y,z],[mid,y,z+height],[mid,Y,z+height],[x,Y,z]],colors[0],'#747d5b44',.65);
  poly([[x,Y,z],[X,Y,z],[mid,Y,z+height]],colors[2]||'#ced5bd');
  line([[mid,y,z+height],[mid,Y,z+height]],'#f7f1da80',1.5);
 }
 function facadeWindow(x,y,z,ww,hh,frame='#e9e7d7'){
  poly([[x,y,z],[x+ww,y,z],[x+ww,y,z+hh],[x,y,z+hh]],'#657b70',frame,2.2);
  line([[x+ww*.5,y,z],[x+ww*.5,y,z+hh]],frame,.9);
  line([[x,y,z+hh*.56],[x+ww,y,z+hh*.56]],frame,.9);
 }
 function shadow(x,y,ww,dd){
   poly([[x+7,y+10],[x+ww+13,y+10],[x+ww+30,y+dd+24],[x+19,y+dd+24]],'#43523b26');
 }
 function tree(x,y,size=1){
  const r=15*size;disc(x+6,y+6,r*1.2,0,'#65765a35');
  box(x-2,y-2,4,4,18*size,['#a68b6a','#8b795a','#a68b6a']);
  for(const [dx,dy,z,s,c] of [[0,0,21,1,'#889e79'],[-6,-3,30,.82,'#a4b599'],[5,-2,38,.66,'#bfcbab']])disc(x+dx*size,y+dy*size,r*s,z*size,c,'#7088643d');
 }
 function label(x,y,z,name,emphasis=false){
  const [sx,sy]=P(x,y,z);if(sx<-170||sx>w+170||sy<84||sy>h-140)return;
  ctx.save();ctx.textAlign='center';ctx.font='700 '+Math.max(11,Math.min(17,13*zoom))+'px Manrope, sans-serif';const width=ctx.measureText(name).width+24;
  ctx.fillStyle=emphasis?'#405840':'#fcf7e8';ctx.strokeStyle=emphasis?'#637b60':'#a9b6a0';ctx.lineWidth=1;
  ctx.shadowColor='#253b2b24';ctx.shadowBlur=6;ctx.shadowOffsetY=3;
  ctx.beginPath();if(ctx.roundRect)ctx.roundRect(sx-width/2,sy-20,width,24,3);else ctx.rect(sx-width/2,sy-20,width,24);ctx.fill();ctx.stroke();ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  ctx.fillStyle=emphasis?'#f8f3df':'#405743';ctx.fillText(name,sx,sy-4);
  ctx.restore();
 }
 // Clear the screen and paint a textured, sage-coloured paper base.
 const g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,'#f3efdf');g.addColorStop(.48,'#dce4d3');g.addColorStop(1,'#b8c9b3');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 poly([[-1600,-1500],[2600,-1500],[2600,2200],[-1600,2200]],'#d5dfc9');
 // One cached tile locked to world coordinates; unlike index-based random
 // flecks it cannot flicker when the camera crosses a grid boundary.
 ctx.save();ctx.transform(cos*zoom,sin*.72*zoom,-sin*zoom,cos*.72*zoom,w*.5-(lookX*cos-lookY*sin)*zoom,h*.51-(lookX*sin+lookY*cos)*.72*zoom);
 ctx.fillStyle=roadTexture(ctx);ctx.fillRect(-1600,-1500,4200,3700);ctx.restore();
 // Main road intersection (approach from south, then turn west).
 poly([[-1600,205],[2600,205],[2600,345],[-1600,345]],'#b2b5a7');
 poly([[750,-1500],[900,-1500],[900,2200],[750,2200]],'#b2b5a7');
 poly([[-1600,216],[2600,216],[2600,334],[-1600,334]],'#969f90');
 poly([[762,-1500],[888,-1500],[888,2200],[762,2200]],'#969f90');
 for(const v of [[[-1600,216],[744,216]],[[-1600,334],[744,334]],[[900,216],[2600,216]],[[900,334],[2600,334]],[[762,-1500],[762,205]],[[888,-1500],[888,205]],[[762,345],[762,2200]],[[888,345],[888,2200]]])line(v,'#f2ecdb',2.7);
 line([[-1600,275],[744,275]],'#efeddc',2.2,[12,18]);line([[900,275],[2600,275]],'#efeddc',2.2,[12,18]);line([[825,350],[825,2200]],'#efeddc',2.2,[12,18]);line([[825,-1500],[825,195]],'#efeddc',2.2,[12,18]);
 for(let j=0;j<8;j++)poly([[766+j*15,359],[776+j*15,359],[776+j*15,367],[766+j*15,367]],'#e9eadb');
 for(let j=0;j<8;j++)poly([[730,221+j*15],[738,221+j*15],[738,231+j*15],[730,231+j*15]],'#e9eadb');
 // Garden strips and sidewalks with neatly cut edges.
 poly([[-420,180],[723,180],[723,205],[-420,205]],'#e9e6d2');poly([[-420,345],[730,345],[730,369],[-420,369]],'#e9e6d2');
 for(let j=0;j<13;j++){const x=-150+j*75;if(x>108&&x<680)continue;tree(x,187,.72)}
 for(let y=435;y<830;y+=95){tree(728,y,1);tree(925,y,.86)}
 for(let j=0;j<13;j++){const x=-200+j*81;if(ROAD_SITE_SIDE.resto==='south'&&x>65&&x<280||ROAD_SITE_SIDE.gedung==='south'&&x>370&&x<630)continue;tree(x,399,.83+safeRandom(j)*.25)}
 // Small anonymous background blocks to make the route feel like a miniature town.
 for(const [x,y,ww,dd,ht] of [[-205,64,110,92,25],[60,-22,96,90,26],[335,-55,100,78,28],[660,10,70,105,22],[952,55,130,103,28],[970,393,110,100,25],[530,445,105,65,18]]){
   if(ROAD_SITE_SIDE.gedung==='south'&&x===530&&y===445)continue;shadow(x,y,ww,dd);box(x,y,ww,dd,ht,['#ede7d4','#b0b8a5','#d6dcc6']);roof(x-4,y-4,ww+8,dd+8,ht,20,['#9bab91','#758f78','#c8d0b6']);
 }
 // De Anglo: a stylised cafe frontage with its identifiable text and warm paper windows.
 {
  if(ROAD_SITE_SIDE.resto==='south'){
   const x=92,y=379,ww=155,dd=105,ht=39;
   // Paper driveway joins the road on the north side, then the roof occludes the far facade.
   poly([[x+45,346],[x+115,346],[x+120,y+14],[x+40,y+14]],'#ede6d1');
   shadow(x,y,ww,dd);box(x-17,y-11,ww+34,dd+26,3,['#f4efdc','#b9c4ab','#c7d1b6']);
   box(x+11,y-15,ww-22,19,4,['#678266','#49624c','#5c735a'],32);
   for(const px of [x+14,x+ww-19])box(px,y-14,4,5,31,['#decab0','#9e9273','#c7b898'],2);
   box(x,y,ww,dd,ht,['#f9f0de','#aeb9a2','#e0d9c6'],3);
   roof(x-5,y-5,ww+10,dd+10,ht+3,29,['#627a60','#4e6550','#d8ddc6']);
   for(let k=0;k<3;k++)facadeWindow(x+13+k*47,y+dd+.3,11,32,21,'#e8deb9');
   for(const xx of [x-8,x+ww+7]){box(xx,y+5,11,11,8,['#d6b989','#b1956d','#baa37b']);disc(xx+5.5,y+10,10,11,'#8cab81')}
  }else{
  const x=92,y=66,ww=155,dd=105,ht=39;
  shadow(x,y,ww,dd);box(x-17,y-15,ww+34,dd+30,3,['#f4efdc','#b9c4ab','#c7d1b6']);
  box(x,y,ww,dd,ht,['#f9f0de','#aeb9a2','#e0d9c6'],3);roof(x-5,y-5,ww+10,dd+10,ht+3,29,['#627a60','#4e6550','#d8ddc6']);
  for(let k=0;k<3;k++){facadeWindow(x+13+k*47,y+dd+.2,11,32,21,'#e8deb9')}
  // Folding entrance canopy, warm string of lights, planters.
  box(x+7,y+dd,ww-14,17,4,['#678266','#49624c','#5c735a'],32);
  for(const px of [x+10,x+ww-15])box(px,y+dd+14,4,5,31,['#d9c7a7','#9e9273','#c7b898'],2);
  const sign=P(x+ww/2,y+dd+17,36);ctx.save();ctx.translate(...sign);ctx.fillStyle='#f8f1da';ctx.font='700 '+Math.max(10,14*zoom)+'px Manrope,sans-serif';ctx.textAlign='center';ctx.fillText('de Anglo',0,2*zoom);ctx.restore();
  for(const xx of [x-3,x+ww+5]){box(xx,y+dd+13,11,11,8,['#d6b989','#b1956d','#baa37b']);disc(xx+5.5,y+dd+18,10,11,'#8cab81')}
 }
 }
 // Gedung Wanita, broad civic venue with a gabled portal rather than an invented house.
 {
  if(ROAD_SITE_SIDE.gedung==='south'){
   const x=400,y=373,ww=207,dd=123,ht=46;
   poly([[x+58,346],[x+148,346],[x+158,y+15],[x+48,y+15]],'#eee9d5');
   shadow(x,y,ww,dd);box(x-17,y-11,ww+34,dd+29,4,['#eee9d7','#b9c4ac','#c4d0b7']);
   for(let j=0;j<4;j++)box(x+66+j*22,y-18,6,6,39,['#f2eddb','#c1c5ad','#dedfca'],1);
   box(x+61,y-22,82,32,7,['#f3efdc','#b6c1a9','#d3d8c4'],40);
   roof(x+58,y-25,88,34,47,19,['#7d9379','#617b64','#e9e5d3']);
   box(x,y,ww,dd,ht,['#ebe7d8','#aab49f','#d6dbca'],4);
   roof(x-5,y-5,ww+10,dd+10,ht+4,33,['#99aa92','#758b75','#dedfce']);
   for(let j=0;j<5;j++)facadeWindow(x+12+j*38,y+dd+.3,16,24,25,'#ebebd9');
  }else{
  const x=400,y=54,ww=207,dd=123,ht=46;
  shadow(x,y,ww,dd);box(x-17,y-11,ww+34,dd+29,4,['#eee9d7','#b9c4ac','#c4d0b7']);
  box(x,y,ww,dd,ht,['#ebe7d8','#aab49f','#d6dbca'],4);roof(x-5,y-5,ww+10,dd+10,ht+4,33,['#99aa92','#758b75','#dedfce']);
  for(let j=0;j<5;j++)facadeWindow(x+12+j*38,y+dd+.3,16,24,25,'#ebebd9');
  box(x+61,y+dd-3,82,28,7,['#f3efdc','#b6c1a9','#d3d8c4'],40);
  roof(x+58,y+dd-7,88,34,47,19,['#7d9379','#617b64','#e9e5d3']);
  for(let j=0;j<4;j++)box(x+66+j*22,y+dd+20,6,6,39,['#f2eddb','#c1c5ad','#dedfca'],1);
  box(x+65,y+dd+10,75,14,2,['#eae7d3','#b9c1aa','#d9dac7'],0);
 }
 }
 // Tugu Kartini: roundabout with tiered pedestal and stylised torch-bearing figure.
 {
  const x=850,y=270;
  disc(x+5,y+7,44,0,'#52654b35');disc(x,y,42,1,'#eee9d7','#9fae95');disc(x,y,36,3,'#adbda2');disc(x,y,24,5,'#dcdac5');
  disc(x,y,18,10,'#b7b7a7');disc(x,y,17,12,'#e5dfc8');box(x-10,y-10,20,20,28,['#e8e1cb','#b2b8aa','#d3d5c4'],12);
  box(x-12,y-12,24,24,3,['#f2ead3','#b4b9a5','#d0d1bc'],40);
  const c='#9a8660',cLight='#c4ad79',z=43;
  // Figure silhouette assembled as cut paper, with the torch raised and child beside her.
  poly([[x-9,y,z],[x+6,y,z],[x+4,y,z+19],[x+7,y,z+33],[x-4,y,z+38],[x-11,y,z+25]],c,'#77694d',.5);
  poly([[x-9,y,z+26],[x-18,y,z+44],[x-16,y,z+53],[x-13,y,z+53],[x-12,y,z+44],[x-3,y,z+34]],cLight);
  poly([[x+3,y,z+34],[x+14,y,z+24],[x+19,y,z+22],[x+19,y,z+18],[x+12,y,z+20],[x+2,y,z+28]],c);
  const head=P(x-1,y,z+42);ctx.fillStyle=cLight;ctx.beginPath();ctx.ellipse(head[0],head[1],4.7*zoom,6.2*zoom,0,0,2*Math.PI);ctx.fill();
  line([[x-14,y,z+48],[x-14,y,z+59]],'#806e48',2.3);
  poly([[x-18,y,z+57],[x-13,y,z+67],[x-9,y,z+57]],'#d4bc72');
  poly([[x+14,y,z],[x+25,y,z],[x+24,y,z+20],[x+17,y,z+21]],cLight);const child=P(x+21,y,z+25);ctx.fillStyle=c;ctx.beginPath();ctx.arc(child[0],child[1],4.2*zoom,0,2*Math.PI);ctx.fill();
  poly([[x+24,y-.6,z+10],[x+31,y-.6,z+13],[x+29,y-.6,z+21],[x+23,y-.6,z+18]],'#e5d4aa');
 }
 // A narrow ribbon traces the route already travelled, then the toy car rolls over it.
 const trace=[];for(let i=0;i<=34;i++){const p=roadAt(progress*i/34);trace.push([p.x,p.y,1])}
 if(progress>.012)line(trace,'#e9c88b',4.5);
 const car=travel,ca=Math.cos(car.angle),sa=Math.sin(car.angle);
 function C(f,l,z=0){return [car.x+f*ca-l*sa,car.y+f*sa+l*ca,z]}
 const rect=(f0,f1,l0,l1,z)=>[C(f0,l0,z),C(f1,l0,z),C(f1,l1,z),C(f0,l1,z)];
 poly(rect(-30,30,-16,16,1),'#40513e42');
 // Four wheels protrude from the sculpted body.
 for(const f of [-20,18])for(const l of [-15,15])poly(rect(f-6,f+6,l-4,l+4,3),'#455343');
 const base=rect(-28,28,-14,14,4),top=rect(-28,28,-14,14,12),roofPts=rect(-13,12,-10,10,23);
 poly([base[1],base[2],top[2],top[1]],'#5d7356');poly([base[2],base[3],top[3],top[2]],'#57704f');
 poly([base[0],base[1],top[1],top[0]],'#71866c');poly(top,'#d7d9b7','#fff9e3',1.1);
 poly([C(-15,-11,12),C(15,-11,12),roofPts[1],roofPts[0]],'#809994');
 poly([C(15,11,12),C(-15,11,12),roofPts[3],roofPts[2]],'#6d8b81');
 poly([C(15,-11,12),C(15,11,12),roofPts[2],roofPts[1]],'#91aaa0');poly([C(-15,-11,12),C(-15,11,12),roofPts[3],roofPts[0]],'#7b9890');
 poly(roofPts,'#eee7d1','#f9f5e7',.75);line([C(-6,0,23.2),C(7,0,23.2)],'#bdc9ad',1);
 for(let l of [-9,9])poly(rect(23,28,l-3,l+3,12.2),'#fff2be');for(let l of [-9,9])poly(rect(-28,-24,l-3,l+3,12.2),'#b98d76');
 // The marker rises ahead of the car as the camera tracks into each landmark.
 label(850,270,128,'Tugu Kartini',progress<.44);label(503,ROAD_SITE_SIDE.gedung==='south'?393:157,110,'Gedung Wanita',progress>=.44&&progress<.78);label(170,ROAD_SITE_SIDE.resto==='south'?400:150,103,'De Anglo Resto',progress>=.78);
 // Crossing arrows at the junction, kept visually restrained.
 if(progress<.40){const a=P(785,401,2);ctx.save();ctx.translate(...a);ctx.rotate(-Math.PI*.12+tilt);ctx.font='700 '+Math.max(19,28*zoom)+'px Manrope,sans-serif';ctx.fillStyle='#faf5e2';ctx.textAlign='center';ctx.fillText('↰',0,0);ctx.restore()}
}
// Camera enters the desk set, stamps the real Sunday cell, then tilts up
// into the miniature street. The car remains stationary until the pan ends.
const calendarJourney=$('calendarJourney'),calendarWorld=$('calendarWorld'),calendarDate24=$('calendarDate24'),calendarStamp=$('calendarStamp'),calendarInk=$('calendarInk'),skipCalendar=$('skipCalendar');
async function calendarTransition(old,revealRoad){
 calendarJourney.hidden=true;calendarWorld.style.transform='none';calendarInk.style.opacity='0';calendarStamp.style.opacity='0';calendarJourney.style.transform='none';skipCalendar.disabled=false;
 let skipped=false,roadReady=false,stop,entryWipe=null;
 const calendarWindow=$('calendarWindow'),windowRoad=$('windowRoad');
 const view=(s,x,y,angle=0)=>'translate3d('+x+'px,'+y+'px,0) scale('+s+') rotate('+angle+'deg)';
 const calendarSet=$('calendarSet'),deskCalendar=calendarSet.querySelector('.desk-calendar'),backstand=calendarSet.querySelector('.calendar-backstand');
 const animations=[];
 const interrupt=new Promise(resolve=>stop=resolve);
 const skip=()=>{if(skipped)return;skipped=true;stop();};
 skipCalendar.addEventListener('click',skip);
 const phase=ms=>Promise.race([delay(ms),interrupt]);
 const motion=(a,f=1,ms=0)=>Promise.race([atShot(a,f,ms),interrupt]);
 const animate=(el,frames,ms)=>{const a=shot(el,frames,ms);animations.push(a);return a};
 function ready(){if(!roadReady){roadReady=true;revealRoad()}}
 try {
   // This little postcard is the actual first rendered frame of the road.
   // It will be the next camera destination, rather than a separate scene.
   ready();
   const w=innerWidth,h=innerHeight;
   const origin=(old.querySelector('.date-stamp span')||old).getBoundingClientRect();
   calendarJourney.hidden=false;calendarWorld.style.transform='none';
   // Fit precisely above the desk calendar, avoiding an occluded bottom edge
   // when the camera reaches the postcard. Match the street's aspect ratio.
   const freeHeight=Math.max(h*.115,calendarSet.getBoundingClientRect().top-h*.03-24);
   const postcardWidth=Math.min(w*.33,220,freeHeight*w/h);
   calendarWindow.style.width=postcardWidth+'px';calendarWindow.style.height=(postcardWidth*h/w)+'px';
   windowRoad.width=roadCanvas.width;windowRoad.height=roadCanvas.height;
   windowRoad.getContext('2d').drawImage(roadCanvas,0,0);
   const dateText=calendarDate24.querySelector('span').getBoundingClientRect();
   const scale=origin.height/Math.max(1,dateText.height);
   const entryX=origin.left+origin.width/2-(w/2+(dateText.left+dateText.width/2-w/2)*scale);
   const entryY=origin.top+origin.height/2-(h/2+(dateText.top+dateText.height/2-h/2)*scale);
   const startView=view(scale,entryX,entryY);
   const aperture=portalReveal(calendarJourney,origin,1580);
   const approach=animate(calendarWorld,[
    {transform:startView,offset:0,easing:'cubic-bezier(.34,.03,.20,1)'},
    {transform:view(1,0,0),offset:1}
   ],1580);
   await Promise.all([motion(aperture,1,1580),motion(approach,1,1580)]);
   calendarWorld.style.transform='none';clearShot(aperture);clearShot(approach);
   if(skipped)return;
   await phase(430);if(skipped)return;
   // Aim at the actual DOM rectangle, so the camera centers the 24th even
   // on a small phone or when the device rotates.
   const r=calendarDate24.getBoundingClientRect();
   const zoom=Math.min(5.6,Math.max(3.15,Math.min(w*.46,h*.27)/Math.max(1,r.width)));
   const tx=(w*.5-r.left-r.width*.5)*zoom;
   const ty=(h*.5-r.top-r.height*.5)*zoom-h*.025;
   const close=view(zoom,tx,ty);
   const zoomIn=animate(calendarWorld,[
    {transform:'translate3d(0px,0px,0) scale(1) rotate(0deg)',offset:0,easing:'cubic-bezier(.37,.05,.20,1)'},
    {transform:close,offset:1}],1280);
   await motion(zoomIn,1,1280);calendarWorld.style.transform=close;clearShot(zoomIn);if(skipped)return ready();
   // The physical rubber stamp arrives, makes contact with the paper, then
   // lifts away to leave a slightly irregular pink ink impression.
   const press=animate(calendarStamp,[
    {opacity:0,transform:'translate(-15%,-310%) rotate(-18deg)',offset:0,easing:ease},
    {opacity:1,transform:'translate(-48%,-161%) rotate(5deg)',offset:.52,easing:'cubic-bezier(.48,.01,.24,1)'},
    {opacity:1,transform:'translate(-50%,-101%) rotate(0deg)',offset:.84,easing:'cubic-bezier(.12,.65,.17,1)'},
    {opacity:1,transform:'translate(-50%,-98%) scaleY(.92)',offset:1}],540);
   await motion(press,1,540);if(skipped)return ready();
   calendarInk.style.opacity='1';rustle();
   calendarStamp.style.opacity='1';calendarStamp.style.transform='translate(-50%,-98%) scaleY(.92)';clearShot(press);
   animate(calendarInk,[{opacity:.25,offset:0},{opacity:1,offset:.6},{opacity:.96,offset:1}],170);
   const impact=animate(calendarWorld,[{transform:close,offset:0},{transform:view(zoom*1.008,tx+1,ty+3,-.11),offset:.35},{transform:close,offset:1}],175);await motion(impact,1,175);clearShot(impact);if(skipped)return ready();
   const lift=animate(calendarStamp,[
    {opacity:1,transform:'translate(-50%,-98%) scaleY(.92)',offset:0,easing:ease},
    {opacity:1,transform:'translate(-46%,-171%) rotate(-5deg)',offset:.42,easing:ease},
    {opacity:0,transform:'translate(-10%,-355%) rotate(16deg)',offset:1}],660);
   await motion(lift,1,660);calendarStamp.style.opacity='0';clearShot(lift);if(skipped)return ready();
   await phase(550);if(skipped)return ready();
   // Camera lifts from the stamped date and moves into the actual postcard.
   // Its raster matches the initial canvas frame pixel-for-pixel.
   calendarWorld.style.transform='none';
   const poster=windowRoad.getBoundingClientRect();
   const z=Math.max(w/poster.width,h/poster.height);
   const px=(w/2-poster.left-poster.width/2)*z,py=(h/2-poster.top-poster.height/2)*z;
   calendarWorld.style.transform=close;
   const travel=track(calendarWorld,[
    [0,zoom,tx,ty,0],
    [.43,1.02,0,12,0],
    [.68,1.52,px*.28,py*.38,0],
    [1,z,px,py,0]
   ],2400,view);
   animations.push(travel);
   await motion(travel,1,2400);
   // No dissolve: at the last frame the postcard is the full-size street.
   roadJourney.classList.add('road-entering');roadJourney.hidden=false;
   calendarJourney.hidden=true;clearShot(travel);

 }finally{
   ready();roadJourney.classList.add('road-entering');roadJourney.hidden=false;skipCalendar.removeEventListener('click',skip);calendarJourney.hidden=true;if(entryWipe)finishWipe(entryWipe);cameraWipe.classList.remove('calendar-turn');
   animations.forEach(clearShot);calendarJourney.style.transform='';calendarWorld.style.transform='';calendarStamp.style.opacity='0';skipCalendar.disabled=false;
 }
}

async function roadTransition(old,next,nextIndex){
 roadJourney.hidden=true;roadJourney.className='road-journey';roadJourney.style.background='';roadCanvas.style.opacity='';roadPaperReveal.style.opacity='';roadProgress.style.transform='scaleX(0)';roadTitle.textContent=routeStopNames[0];
 const ctx=roadCanvas.getContext('2d',{alpha:false});if(!ctx)throw new Error('Canvas unavailable');
 const stops=Array.from(roadJourney.querySelectorAll('[data-stop]'));stops.forEach((s,i)=>s.classList.toggle('active',i===0));
 let raf=0,finished=false,lastStop=-1,previousW=0,previousH=0;
 const total=6550;
 function prepareRoad(){
    const w=innerWidth,h=innerHeight,dpr=canvasScale();
    roadCanvas.width=Math.round(w*dpr);roadCanvas.height=Math.round(h*dpr);previousW=w;previousH=h;
    ctx.setTransform(roadCanvas.width/w,0,0,roadCanvas.height/h,0,0);paintVillage(ctx,w,h,0,0);
 }
 await calendarTransition(old,prepareRoad);
 const revealUI=shot(roadJourney.querySelector('.road-top'),[{opacity:0,offset:0,easing:ease},{opacity:1,offset:1}],620);
 const revealBottom=shot(roadJourney.querySelector('.road-bottom'),[{opacity:0,offset:0,easing:ease},{opacity:1,offset:1}],620);
 roadJourney.classList.remove('road-entering');
 const clock=frameClock();
 let titleAnim=null,titleVersion=0;
 const intro=null;
 await new Promise(resolve=>{
   const finish=()=>{if(finished)return;finished=true;cancelAnimationFrame(raf);skipRoad.removeEventListener('click',finish);resolve()};
   skipRoad.addEventListener('click',finish);
   const tick=now=>{
     if(finished)return;
     try{
      const w=innerWidth,h=innerHeight,dpr=canvasScale();
      if(w!==previousW||h!==previousH){roadCanvas.width=Math.round(w*dpr);roadCanvas.height=Math.round(h*dpr);previousW=w;previousH=h}
      ctx.setTransform(roadCanvas.width/w,0,0,roadCanvas.height/h,0,0);
      const linear=clamp(clock(now)/total,0,1),t=clamp((linear-.045)/.88,0,1),p=roadMotion(t);
      paintVillage(ctx,w,h,p,linear);
      roadProgress.style.transform='scaleX('+linear+')';
      const step=p<.43?0:p<.78?1:2;
      if(step!==lastStop){lastStop=step;stops.forEach((s,i)=>s.classList.toggle('active',i<=step));
       const ver=++titleVersion;if(roadTitle.textContent!==routeStopNames[step]){clearShot(titleAnim);
        titleAnim=shot(roadTitle,[{opacity:1,transform:'translateY(0)',offset:0,easing:ease},{opacity:0,transform:'translateY(-8px)',offset:1}],180);
        const previous=titleAnim;atShot(previous,1,180).then(()=>{if(ver!==titleVersion||finished)return;roadTitle.textContent=routeStopNames[step];clearShot(previous);
          titleAnim=shot(roadTitle,[{opacity:0,transform:'translateY(8px)',offset:0,easing:ease},{opacity:1,transform:'translateY(0)',offset:1}],230)})}
      }
      if(linear===1){finish();return}raf=requestAnimationFrame(tick);
     }catch(e){finish();}
   };
   raf=requestAnimationFrame(tick);
 });
 clearShot(titleAnim);clearShot(revealUI);clearShot(revealBottom);roadJourney.classList.add('is-arriving');
 revealLinkedPage(old,next,nextIndex);
 const target=next.querySelector('.pop-location .pop-upright img')||next.querySelector('.pop-location')||next;
 const r=target.getBoundingClientRect(),p=rectPose(r,innerWidth,innerHeight),miniScale=Math.min(p.sx,p.sy);
 // Pull back from the street: it becomes a miniature paper map on the actual
 // location page. The page remains visible around the shrinking street.
 const pullBack=shot(roadJourney,[
  {transform:'translate3d(0,0,0) scale(1,1)',opacity:1,offset:0,easing:'cubic-bezier(.35,.04,.2,1)'},
  {transform:'translate3d('+(p.cx-innerWidth/2)+'px,'+(p.cy-innerHeight/2)+'px,0) scale('+miniScale+','+miniScale+')',opacity:1,offset:.82,easing:'linear'},
  {transform:'translate3d('+(p.cx-innerWidth/2)+'px,'+(p.cy-innerHeight/2)+'px,0) scale('+miniScale+','+miniScale+')',opacity:0,offset:1}
 ],1850);
 await atShot(pullBack,1,1850);roadJourney.hidden=true;clearShot(pullBack);roadJourney.style.background='';roadCanvas.style.opacity='';
 finishLinkedPage(next);

}

function openBook(){
 if(reduce()){scheduleAutoPull();return;} 
 paperBusy=true;paperBook.classList.add('cinematic-active');bookTurn.hidden=false;bookTurn.className='book-turn opening';updatePaperNav();startForeground(false,true);
 const camera=cameraTrack(paperBook,[
  [0,1.95,26,46,13,-15,-5],[.43,1.30,-18,18,8,9,3],[.84,.98,2,-3,-2,0,0],[1,1,0,0,0,0,0]
 ],1680);
 const layers=planeMotion(paperSlides[0],true,1,1550);
 atShot(camera,1,1700).then(()=>{bookTurn.hidden=true;bookTurn.className='book-turn';clearShot(camera);layers.forEach(clearShot);stopForeground();paperBook.classList.remove('cinematic-active');paperBusy=false;updatePaperNav()});
}
async function foldToClosing(old,next,nextIndex){
 old.classList.add('linked-out','folding-to-final');old.inert=true;
 next.hidden=false;next.inert=true;next.classList.remove('pop-reveal','first-opening','backwards');next.classList.add('is-current','linked-rest');
 const outgoing=shot(old,[
  {transform:getComputedStyle(old).transform,opacity:1,offset:0,easing:'cubic-bezier(.36,.04,.2,1)'},
  {transform:'perspective(1400px) rotateY(-87deg) translateZ(0px)',opacity:1,offset:.82},
  {transform:'perspective(1400px) rotateY(-94deg) translateZ(0px)',opacity:0,offset:1}
 ],1780);
 const incoming=shot(next,[{transform:'scale(.965)',offset:0,easing:ease},{transform:'scale(1)',offset:1}],1780);
 const miniature=next.querySelector('.miniature-book');
 const unfold=shot(miniature,[{transform:'rotateX(53deg) rotate(-3deg) scale(.91)',offset:0,easing:'cubic-bezier(.3,.04,.2,1)'},{transform:'rotateX(28deg) rotate(-3deg) scale(1)',offset:1}],1780);
 await Promise.all([atShot(outgoing,1,1780),atShot(incoming,1,1780),atShot(unfold,1,1780)]);
 old.classList.remove('folding-to-final');revealLinkedPage(old,next,nextIndex);clearShot(outgoing);clearShot(incoming);clearShot(unfold);finishLinkedPage(next);launchBird();
}
async function goPaper(nextIndex){
 if(paperBusy||changing||nextIndex<0||nextIndex>=paperSlides.length||nextIndex===paperIndex||current!==invite)return;
 stopAutoPull();paperBusy=true;updatePaperNav();rustle();
 const old=paperSlides[paperIndex],next=paperSlides[nextIndex],goingBack=nextIndex<paperIndex,dir=goingBack?-1:1,closing=next.id==='closingSlide';
 const active=document.activeElement;if(old.contains(active))active.blur();
 const focus=old.querySelector('.cord-eyelet')||old.querySelector('.pop-up-object,.miniature-set')||old;
 const anchor=focusOffset(paperBook,focus,1.72);
 const fromScroll=scrollY;
 old.classList.remove('is-current','pulling','snapback','first-opening','pop-reveal');old.classList.add('is-leaving');
 if(!goingBack&&!reduce())old.classList.add('linked-out');else old.classList.remove('linked-out','linked-rest');
 next.classList.remove('linked-rest','matching-stars','linked-out');old.inert=true;
 next.inert=true;
 if(goingBack)old.classList.add('backwards');
 if(!goingBack&&next.id==='eventSlide'&&!reduce()){
   try{await roadTransition(old,next,nextIndex)}catch{
    calendarJourney.hidden=true;roadJourney.hidden=true;old.hidden=true;old.classList.remove('is-leaving','backwards','linked-out');
    next.hidden=false;next.inert=false;next.classList.add('is-current','pop-reveal');paperIndex=nextIndex;paperBusy=false;updatePaperNav();window.scrollTo(0,0);
   }return;
 }
 if(!goingBack&&next.id==='familySlide'&&!reduce()){
   try{await starTransition(old,next,nextIndex)}catch{
    starJourney.hidden=true;cameraWipe.hidden=true;cameraWipe.classList.remove('calendar-turn');old.hidden=true;old.classList.remove('is-leaving','backwards','linked-out');next.classList.remove('matching-stars');
    next.hidden=false;next.inert=false;next.classList.add('is-current','pop-reveal');paperIndex=nextIndex;paperBusy=false;updatePaperNav();window.scrollTo(0,0);
   }return;
 }
 if(!goingBack&&closing&&!reduce()){await foldToClosing(old,next,nextIndex);return;}
 let camera=null,wipe=null,oldLayers=[],newLayers=[];
 if(!reduce()){
   paperBook.classList.add('cinematic-active');startForeground(goingBack);
   const sway=Math.min(innerWidth*.19,92)*dir;
   // A pan, an orbit and a dolly through the fold, not a simple scale/fade.
   camera=cameraTrack(paperBook,[
    [0,1,0,0,0,0,0],
    [.19,1.12,-sway*.36,-10,10,-dir*9,-dir*3],
    [.40,1.85,anchor.x-sway*.45,anchor.y*.64+fromScroll*.1,13,-dir*18,-dir*6],
    [.51,2.01,sway*.57,-28,12,dir*7,dir*4],
    [.65,closing?1.51:1.31,sway*.55,closing?44:13,closing?15:7,dir*13,dir*4],
    [.88,closing?.94:.985,-sway*.07,-3,-2,0,0],
    [1,1,0,0,0,0,0]
   ],TRAVEL_MS);
   oldLayers=planeMotion(old,false,dir,SWAP_MS);
   bookTurn.hidden=false;bookTurn.className='book-turn turning';
   wipe=beginWipe(TRAVEL_MS,goingBack);
   await atShot(wipe,.43,SWAP_MS);
 }
 old.hidden=true;old.classList.remove('is-leaving','backwards');oldLayers.forEach(clearShot);
 for(const cord of old.querySelectorAll('.pull-cord'))resetCord(cord,old);
 next.hidden=false;next.classList.remove('is-incoming','backwards','first-opening');next.classList.add('is-current','pop-reveal');
 paperIndex=nextIndex;updatePaperNav();window.scrollTo({top:0,behavior:'instant'});
 if(nextIndex===0)startSignature(next);
 if(!reduce()){newLayers=planeMotion(next,true,dir,TRAVEL_MS-SWAP_MS);await Promise.all([atShot(camera,1,TRAVEL_MS-SWAP_MS),atShot(wipe,1,TRAVEL_MS-SWAP_MS),...newLayers.map(a=>atShot(a,1,TRAVEL_MS-SWAP_MS))])}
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
  stopAutoPull();pointer=e.pointerId;startY=e.clientY;lastPull=0;dragged=false;cord.setPointerCapture(pointer);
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
  else{slide.classList.add('snapback');resetCord(cord,slide);setTimeout(()=>slide.classList.remove('snapback'),350);scheduleAutoPull()}
  lastPull=0;
 }
 cord.addEventListener('pointerup',e=>release(e));
 cord.addEventListener('pointercancel',e=>release(e,true));
 cord.addEventListener('click',e=>{if(paperBusy||performance.now()<suppressUntil){e.preventDefault();return}goPaper(target)});
}

// Do not pull a page while a guest is interacting with it or the tab is hidden.
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAutoPull();else scheduleAutoPull()});
invite.addEventListener('pointerdown',e=>{if(!e.target.closest('.pull-cord'))stopAutoPull()},{passive:true});
invite.addEventListener('pointerup',e=>{if(!e.target.closest('.pull-cord'))scheduleAutoPull()},{passive:true});
invite.addEventListener('pointercancel',e=>{if(!e.target.closest('.pull-cord'))scheduleAutoPull()},{passive:true});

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
