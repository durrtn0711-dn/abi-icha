'use strict';
const $=id=>document.getElementById(id), film=$('film'), status=$('voiceStatus');
const narration=[
 {start:0,end:10,text:'Tengah malam itu, Icha dan Abi sama-sama iseng bermain Roblox. Mereka tidak pernah menyangka, pertemuan itu akan menjadi awal kisah mereka.'},
 {start:10,end:20,text:'Dari sebuah permainan, mereka berteman berlima bersama Aster, Tap, dan Ket. Semakin sering bermain bersama, mereka pun semakin akrab.'},
 {start:20,end:30,text:'Entah sejak kapan, Icha dan Abi mulai merasa nyaman satu sama lain. Hingga akhirnya mereka memutuskan untuk berpacaran.'},
 {start:30,end:43,text:'Namun, jarak membuat semuanya tidak mudah. Icha di Jawa Tengah, Abi di Pulau Bangka. Icha tidak betah menjalani hubungan jarak jauh, bahkan sempat ingin berpisah.'},
 {start:43,end:51,text:'Karena Abi benar-benar berniat serius, ia memutuskan menyusul Icha dari Bangka ke Jawa Tengah.'},
 {start:51,end:62,text:'Setelah beberapa bulan Abi berada di sana, dengan berbagai pertimbangan dari mereka berdua dan keluarga, Icha dan Abi memutuskan untuk segera menikah.'},
 {start:62,end:74,text:'Kini, kami mengundang Anda untuk merayakan resepsi Icha dan Abi pada Minggu, dua puluh empat Januari dua ribu dua puluh tujuh.'}
];
let useVoice=true,active=-1,synth=window.speechSynthesis,first=false;
function getVoice(){try{return synth?.getVoices().find(v=>v.lang.toLowerCase().startsWith('id'));}catch(e){return null}}
function stopVoice(){if(synth)synth.cancel();active=-1}
function speakAt(t,force=false){
 if(!useVoice||!synth||film.paused&&!force)return;
 let i=narration.findIndex(n=>t>=n.start&&t<n.end);if(i<0||i===active&&!force)return;
 synth.cancel();active=i;let voice=getVoice(),available=synth.getVoices();
 if(!voice&&available.length){status.textContent='Suara bahasa Indonesia belum tersedia di perangkat ini. Subtitle tetap dapat dibaca.';return}
 let n=narration[i],u=new SpeechSynthesisUtterance(n.text);u.lang='id-ID';if(voice)u.voice=voice;u.rate=1.05;u.pitch=1.02;
 u.onstart=()=>{status.textContent='Narasi bahasa Indonesia aktif.';};u.onerror=(e)=>{if(e.error==='canceled'||e.error==='interrupted')return;status.textContent='Narasi suara tidak dapat diputar di perangkat ini. Subtitle tetap tampil.';};
 synth.speak(u)
}
$('playNarrated').onclick=()=>{useVoice=true;$('voiceToggle').textContent='Narasi aktif';$('voiceToggle').setAttribute('aria-pressed','true');if(film.ended)film.currentTime=0;first=true;speakAt(film.currentTime,true);film.play().catch(()=>{status.textContent='Ketuk tombol putar pada video.'})};
$('voiceToggle').onclick=()=>{useVoice=!useVoice;$('voiceToggle').setAttribute('aria-pressed',String(useVoice));$('voiceToggle').textContent=useVoice?'Narasi aktif':'Narasi nonaktif';if(useVoice){if(!film.paused)speakAt(film.currentTime,true);else status.textContent='Putar video untuk mendengar narasi.'}else{stopVoice();status.textContent='Narasi nonaktif. Subtitle tetap tersedia.'}};
film.addEventListener('play',()=>{if(!first){first=true;speakAt(film.currentTime,true)}else if(active===-1)speakAt(film.currentTime,true);$('playNarrated').textContent='▶ Lanjut dengan narasi'});
film.addEventListener('timeupdate',()=>speakAt(film.currentTime));
film.addEventListener('pause',stopVoice);
film.addEventListener('seeking',stopVoice);
film.addEventListener('seeked',()=>speakAt(film.currentTime));
function reveal(){film.pause();stopVoice();$('undangan').classList.add('revealed');history.replaceState(null,'','#undangan');$('undangan').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});updateCountdown()}
film.addEventListener('ended',reveal);
for(let id of ['skip','skipVideo'])$(id).onclick=e=>{e.preventDefault();reveal()};
$('replay').onclick=()=>{history.replaceState(null,'','#awal');film.currentTime=0;$('awal').scrollIntoView({behavior:'smooth'});};
function updateCountdown(){let ms=Date.parse('2027-01-24T11:00:00+07:00')-Date.now(), n=Math.max(0,Math.floor(ms/1000));$('days').textContent=Math.floor(n/86400);$('hours').textContent=String(Math.floor(n/3600)%24).padStart(2,'0');$('minutes').textContent=String(Math.floor(n/60)%60).padStart(2,'0');$('seconds').textContent=String(n%60).padStart(2,'0')}
$('calendar').onclick=()=>{const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Icha Abi//Resepsi//ID','BEGIN:VEVENT','UID:icha-abi-20270124@invitation','DTSTAMP:20261213T160000Z','DTSTART:20270124T040000Z','DTEND:20270124T053000Z','SUMMARY:Resepsi Icha dan Abi','LOCATION:De Anglo Resto\\, Jepara\\, Jawa Tengah','END:VEVENT','END:VCALENDAR',''].join('\r\n');let url=URL.createObjectURL(new Blob([ics],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='Resepsi-Icha-Abi.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
if(!synth){status.textContent='Perangkat ini tidak mendukung narasi suara. Silakan tonton video dengan subtitle.';$('voiceToggle').hidden=true;$('playNarrated').textContent='▶ Putar video';}
updateCountdown();setInterval(updateCountdown,1000);
if(location.hash==='#undangan')reveal();
