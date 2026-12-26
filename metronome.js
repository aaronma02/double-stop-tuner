/* Terzo metronome.
   Every click is scheduled on the audio clock (AudioContext.currentTime) by a lookahead
   scheduler: a worker timer wakes every 25 ms and queues whatever falls in the next 150 ms
   (1.2 s while the page is hidden). Event times are computed, never accumulated from timers,
   so there is no drift however long it runs. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const root=$('metro');
if(!root)return;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const fmt=v=>String(Math.round(v));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- settings ---------- */
const CH=['down','beat','sub','p1','p2','p3'];
const CHN={down:'Downbeat',beat:'Beats',sub:'Subdivisions',p1:'Poly voice 2',p2:'Poly voice 3',p3:'Poly voice 4'};
const LV=[0,.35,.8,1];                       /* silent, ghost, normal, accent */
const LVN=['Silent','Ghost','Normal','Accent'];
const mixDef=(snd,v)=>({v,p:0,m:false,s:false,snd});
const DEF={
 bpm:100,unit:1,num:4,den:4,groups:null,acc:null,
 sub:1,subIn:1,swing:50,feel:[],disp:0,
 snd:'wood',count:'bar',master:1,
 mix:{down:mixDef('pack',1),beat:mixDef('pack',1),sub:mixDef('pack',.75),p1:mixDef('cow',.85),p2:mixDef('clave',.85),p3:mixDef('marimba',.85)},
 poly:[{on:false,n:3,pitch:1},{on:false,n:5,pitch:1},{on:false,n:7,pitch:1}],
 lat:0,micLat:null,
 tr:{mode:'off',start:80,target:120,step:4,every:4,unit:'bars',ramp:16,curve:'lin',mins:10,smooth:false,pyr:false,hold:4},
 gap:{mode:'off',on:3,off:1,prob:25,per:'bar',every:8,max:3},
 drift:{on:false,amt:3,period:8,kind:'sine'},
 cin:1,stop:'off',stopBars:32,stopMins:10,wake:false,
 tap:{src:'touch',grid:'beat'},
 mod:{from:'triplet eighth',to:'quarter'},
 view:'bars',bar:'flash',barCol:true,
 sound:true,
 flash:{on:false,which:'all',amt:.8},torch:false,
 hap:{on:false,amt:1,subs:false},
 keys:{toggle:'Space',tap:'KeyT',up1:'ArrowRight',down1:'ArrowLeft',up5:'ArrowUp',down5:'ArrowDown',fill:'KeyF',stage:'KeyS'},
 midi:{on:false,map:{}}
};
const M=structuredClone(DEF);
(function load(){try{const o=JSON.parse(localStorage.getItem('tritone-metro')||'{}');
 for(const k in o){if(!(k in DEF))continue;
  if(DEF[k]&&typeof DEF[k]==='object'&&!Array.isArray(DEF[k])&&o[k]&&typeof o[k]==='object'){
   if(k==='mix'){for(const c of CH)Object.assign(M.mix[c],o.mix[c]||{})}else Object.assign(M[k],o[k])}
  else if(k==='poly'&&Array.isArray(o.poly)){o.poly.slice(0,3).forEach((p,i)=>Object.assign(M.poly[i],p))}
  else M[k]=o[k]}
 /* drop shortcuts for actions that no longer exist (next/previous song) */
 for(const a in M.keys)if(!(a in DEF.keys))delete M.keys[a];
 for(const a in M.midi.map)if(!(a in DEF.keys))delete M.midi.map[a]}catch(e){}
 /* a volume still at the old, quieter default moves to the new one; one the player chose stays */
 if(M.master===.9)M.master=1;
 for(const[c,v]of[['down',.9],['beat',.75],['sub',.5],['p1',.7],['p2',.7],['p3',.7]])if(M.mix[c].v===v)M.mix[c].v=DEF.mix[c].v;
 /* settings saved before tempos were whole numbers */
 const whole=(o,k)=>{if(isFinite(+o[k]))o[k]=Math.round(+o[k])};
 whole(M,'bpm');whole(M,'swing');for(const k of['start','target','step'])whole(M.tr,k);whole(M.drift,'amt');
 M.tr.step=Math.max(1,M.tr.step);M.drift.amt=Math.max(1,M.drift.amt)})();
let saveT=0;
const saveNow=()=>{clearTimeout(saveT);saveT=0;try{localStorage.setItem('tritone-metro',JSON.stringify(M))}catch(e){}};
const save=()=>{clearTimeout(saveT);saveT=setTimeout(saveNow,250)};
/* a change still waiting is written before the page goes; phones may only report it as hidden */
const saveWaiting=()=>{if(saveT)saveNow()};
addEventListener('pagehide',saveWaiting);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveWaiting()});

/* ---------- meter helpers ---------- */
function defGroups(n,d){
 if(d<=4||n<=3)return Array(n).fill(1);
 if(n%3===0)return Array(n/3).fill(3);
 const g=[];let r=n;while(r>4){g.push(2);r-=2}g.push(r===4?2:r);if(r===4)g.push(2);return g}
function defAcc(n,g){
 const st=new Set();let i=0;for(const x of g){st.add(i);i+=x}
 const all=g.length===n;
 return Array.from({length:n},(_,k)=>k===0?3:st.has(k)&&!all?3:2)}
function fixMeter(){
 M.num=clamp(Math.round(+M.num)||4,1,32);if(![1,2,4,8,16,32].includes(+M.den))M.den=4;M.den=+M.den;
 if(!Array.isArray(M.groups)||M.groups.reduce((a,b)=>a+b,0)!==M.num||M.groups.some(x=>!(x>=1)))M.groups=defGroups(M.num,M.den);
 if(!Array.isArray(M.acc)||M.acc.length!==M.num)M.acc=defAcc(M.num,M.groups);
 const k=M.sub*M.subIn;if(!Array.isArray(M.feel)||M.feel.length!==k)M.feel=Array(k).fill(0);
}
fixMeter();
const groupStarts=()=>{const s=[];let i=0;for(const x of M.groups){s.push(i);i+=x}return s};
function compositions(n){
 const out=[];const go=(r,a)=>{if(out.length>40)return;if(r===0){out.push(a);return}if(r>=2)go(r-2,[...a,2]);if(r>=3)go(r-3,[...a,3])};
 go(n,[]);return out}

/* ---------- tempo helpers ---------- */
const BPM_MIN=10,BPM_MAX=1200;
const MARKS=[[24,'Larghissimo'],[40,'Grave'],[60,'Largo'],[66,'Larghetto'],[76,'Adagio'],[108,'Andante'],[120,'Moderato'],[156,'Allegro'],[176,'Vivace'],[200,'Presto'],[Infinity,'Prestissimo']];
const marking=b=>MARKS.find(m=>b<m[0])[1];
const UNITS=[[1,'Quarter note'],[1.5,'Dotted quarter'],[.5,'Eighth note'],[2,'Half note']];
const NOTE_SVG={
 1:'<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="9" cy="18" rx="4.6" ry="3.4" transform="rotate(-22 9 18)" fill="currentColor"/><path d="M13 17V3" stroke="currentColor" stroke-width="2"/></svg>',
 1.5:'<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="8" cy="18" rx="4.6" ry="3.4" transform="rotate(-22 8 18)" fill="currentColor"/><path d="M12 17V3" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="18" r="1.9" fill="currentColor"/></svg>',
 .5:'<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="8" cy="18" rx="4.6" ry="3.4" transform="rotate(-22 8 18)" fill="currentColor"/><path d="M12 17V3c0 4 6 5 6 10" stroke="currentColor" stroke-width="2" fill="none"/></svg>',
 2:'<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="9" cy="18" rx="4.4" ry="3.2" transform="rotate(-22 9 18)" fill="none" stroke="currentColor" stroke-width="2"/><path d="M13 17V3" stroke="currentColor" stroke-width="2"/></svg>'};
const NOTEVAL=[['whole',4],['dotted half',3],['half',2],['dotted quarter',1.5],['quarter',1],['triplet quarter',2/3],['dotted eighth',.75],['eighth',.5],['triplet eighth',1/3],['sixteenth',.25],['quintuplet sixteenth',.2],['triplet sixteenth',1/6],['thirty-second',.125]];
const nv=n=>(NOTEVAL.find(x=>x[0]===n)||NOTEVAL[4])[1];
const SUBN={1:'none',2:'eighths',3:'triplets',4:'sixteenths',5:'quintuplets',6:'sextuplets',7:'septuplets',8:'thirty-seconds'};
const subName=k=>M.den===4&&SUBN[k]?SUBN[k]:k===1?'none':k+' per beat';

/* ---------- audio ---------- */
let ctx=null,master=null,chans={},ready=null;
const bufs={};                /* bufs[sound] = [hi, mid, lo] */
const voice={};               /* voice[word] = AudioBuffer */
const user=new Map();         /* id -> {name, buf} */
const SOUNDS=[['wood','Woodblock'],['clave','Claves'],['rim','Rimshot'],['cow','Cowbell'],['beep','Sine beep'],['drum','Drum machine'],['marimba','Marimba'],['brush','Brushed snare'],['voice','Voice count']];
const sndName=id=>id==='pack'?'Main sound':(SOUNDS.find(s=>s[0]===id)||[0,(user.get(id)||{}).name||'Sample'])[1];

/* each synthetic sound, drawn in three pitches: 0 high (downbeat), 1 middle (beats), 2 low (subdivisions) */
function synth(oc,id,v){
 const t=0,out=oc.createGain();out.connect(oc.destination);
 const env=(node,a,d,peak=1,at=t)=>{const g=oc.createGain();g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(peak,at+a);g.gain.exponentialRampToValueAtTime(1e-4,at+a+d);node.connect(g);g.connect(out);return g};
 const osc=(type,f)=>{const o=oc.createOscillator();o.type=type;o.frequency.value=f;o.start(t);o.stop(t+.6);return o};
 const noise=()=>{const b=oc.createBuffer(1,oc.sampleRate*.6,oc.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const s=oc.createBufferSource();s.buffer=b;s.start(t);return s};
 const filt=(node,type,f,q=1)=>{const b=oc.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;node.connect(b);return b};
 const m=[1.2,1,.8][v];
 switch(id){
  case'wood':{const f=[1250,940,700][v];env(osc('sine',f),.001,.07);env(osc('sine',f*2.76),.001,.03,.35);env(filt(noise(),'bandpass',f*2,6),.0005,.012,.5);break}
  case'clave':{const f=[2600,2150,1750][v];env(osc('sine',f),.0008,.055);env(filt(noise(),'bandpass',f,10),.0005,.01,.3);break}
  case'rim':{env(filt(osc('square',1700*m),'bandpass',1700*m,3),.0005,.035,.5);env(filt(osc('square',470*m),'bandpass',470*m,2),.0005,.03,.35);env(filt(noise(),'highpass',2200),.0005,.02,.6);break}
  case'cow':{const b=oc.createGain();osc('square',587*m).connect(b);osc('square',845*m).connect(b);const f=filt(b,'bandpass',1000*m,1.6);env(f,.001,.25,.7);break}
  case'beep':{const f=[1760,1320,880][v],o=osc('sine',f),g=oc.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(1,t+.002);g.gain.setValueAtTime(1,t+.035);g.gain.linearRampToValueAtTime(0,t+.055);o.connect(g);g.connect(out);break}
  case'drum':{
   if(v===0){const o=osc('sine',160);o.frequency.setValueAtTime(160,t);o.frequency.exponentialRampToValueAtTime(45,t+.12);env(o,.001,.35);env(filt(noise(),'highpass',3000),.0005,.006,.4)}
   else if(v===1){env(filt(noise(),'highpass',1500),.0008,.14,.8);env(osc('triangle',190),.0008,.08,.6)}
   else env(filt(noise(),'highpass',7500),.0005,.04,.7);break}
  case'marimba':{const f=[1046.5,784,523.25][v];env(osc('sine',f),.003,.45);env(osc('sine',f*3.93),.002,.08,.25);break}
  case'brush':{env(filt(noise(),'bandpass',[4200,3400,2600][v],.7),.012,.18,[1,.8,.6][v]);break}
 }
}
/* a click has to carry over a violin from a phone speaker. Its peak is already at the top, so push the quieter part of
   it up towards the peak: the same peak, but far more sound. */
function loud(b,k){norm(b,1);const d=b.getChannelData(0),q=Math.tanh(k);for(let i=0;i<d.length;i++)d[i]=Math.tanh(k*d[i])/q;return norm(b)}
function norm(b,peak=.98){const d=b.getChannelData(0);let mx=0;for(let i=0;i<d.length;i++)mx=Math.max(mx,Math.abs(d[i]));if(mx>0){const k=peak/mx;for(let i=0;i<d.length;i++)d[i]*=k}return b}
async function render(id){
 const sr=ctx.sampleRate,out=[];
 for(let v=0;v<3;v++){const oc=new OfflineAudioContext(1,Math.ceil(sr*.5),sr);synth(oc,id,v);out.push(loud(await oc.startRendering(),8))}
 bufs[id]=out}
const b64=s=>{const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer};
const decode=ab=>new Promise((res,rej)=>{const p=ctx.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej)});
function setupAudio(){
 if(ready)return ready;
 ctx=window.TritoneAudio.ctx();
 master=ctx.createGain();
 /* clicks that land together add up past full scale: round them off instead of letting them crackle */
 const lim=ctx.createWaveShaper(),cv=new Float32Array(4097);for(let i=0;i<4097;i++){const x=(i/2048-1)*4,a=Math.abs(x);cv[i]=a<.8?x:Math.sign(x)*(.8+.2*Math.tanh((a-.8)/.2))}
 const pre=ctx.createGain();pre.gain.value=.25*Math.SQRT2;/* the panners take 3 dB off a centred sound */lim.curve=cv;master.connect(pre);pre.connect(lim);lim.connect(ctx.destination);
 for(const c of CH){const g=ctx.createGain(),pn=ctx.createStereoPanner?ctx.createStereoPanner():null;
  if(pn){g.connect(pn);pn.connect(master)}else g.connect(master);chans[c]={g,pn}}
 applyMix();
 const c0=ctx,cut='Stopped: the audio was interrupted. Tap Play to carry on.';
 c0.addEventListener('statechange',()=>{if(ctx!==c0||!T||T.calib||c0.state==='running')return;
  /* the tuner opening or closing its microphone pauses the audio for a moment: wake it and carry on */
  if(!window.TritoneMic.moving())return stop(cut);
  c0.resume().catch(()=>{});setTimeout(()=>{if(ctx===c0&&T&&c0.state!=='running')stop(cut)},2000)});
 ready=(async()=>{
  await Promise.all(SOUNDS.filter(s=>s[0]!=='voice').map(s=>render(s[0])));
  const V=window.TRITONE_VOICE||{};
  await Promise.all(Object.keys(V).map(async w=>{try{voice[w]=loud(await decode(b64(V[w])),4)}catch(e){}}));
  await loadUser();
 })();
 return ready}
function applyMix(){
 if(!ctx)return;const solo=CH.some(c=>M.mix[c].s),now=ctx.currentTime;
 master.gain.setTargetAtTime(M.master*M.master,now,.01);
 for(const c of CH){const x=M.mix[c],on=!x.m&&(!solo||x.s);
  chans[c].g.gain.setTargetAtTime(on?x.v*x.v:0,now,.01);
  if(chans[c].pn)chans[c].pn.pan.setTargetAtTime(x.p,now,.01)}}
const sndOf=c=>{const s=M.mix[c].snd;return s==='pack'?M.snd:s};
function bufFor(c,v,word){
 const s=sndOf(c);
 if(s==='voice')return(word&&voice[word])||bufs.beep[v];
 if(user.has(s))return user.get(s).buf;
 return(bufs[s]||bufs.wood)[v]}

/* ---------- user samples (IndexedDB) ---------- */
let dbp=null;
const db=()=>dbp||(dbp=new Promise((res,rej)=>{if(!window.indexedDB)return rej();const r=indexedDB.open('tritone',1);r.onupgradeneeded=()=>r.result.createObjectStore('samples',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
const store=async mode=>(await db()).transaction('samples',mode).objectStore('samples');
const req=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
function prep(b){
 /* start at the attack, keep at most 1.5 s, fade the tail */
 const d=b.getChannelData(0);let mx=0;for(const x of d)mx=Math.max(mx,Math.abs(x));
 let s=0;while(s<d.length&&Math.abs(d[s])<mx*.05)s++;
 const n=Math.min(d.length-s,Math.round(b.sampleRate*1.5)),o=ctx.createBuffer(1,n,b.sampleRate),od=o.getChannelData(0);
 for(let c=0;c<b.numberOfChannels;c++){const cd=b.getChannelData(c);for(let i=0;i<n;i++)od[i]+=cd[s+i]/b.numberOfChannels}
 const fl=Math.min(n,Math.round(b.sampleRate*.03));for(let i=0;i<fl;i++)od[n-1-i]*=i/fl;
 return loud(o,3)}
async function loadUser(){try{const all=await req((await store('readonly')).getAll());
 for(const r of all){try{user.set(r.id,{name:r.name,buf:prep(await decode(r.data.slice(0)))})}catch(e){}}}catch(e){}}
async function importFile(f){
 await setupAudio();
 if(f.size>8e6){status('That file is too big. Use a sound under 8 MB.');return}
 const data=await f.arrayBuffer();let buf;
 try{buf=prep(await decode(data.slice(0)))}catch(e){status('That file could not be read as audio. Try a .wav or .mp3.');return}
 const id='u'+Date.now().toString(36),name=f.name.replace(/\.[^.]+$/,'').slice(0,24)||'Sample';
 user.set(id,{name,buf});
 try{await req((await store('readwrite')).put({id,name,data}))}catch(e){status('Imported for this visit only: this browser would not store it.')}
 buildSoundSelects();renderUserList()}
async function removeUser(id){
 user.delete(id);for(const c of CH)if(M.mix[c].snd===id)M.mix[c].snd=c.startsWith('p')?'cow':'pack';if(M.snd===id)M.snd='wood';save();
 try{await req((await store('readwrite')).delete(id))}catch(e){}
 buildSoundSelects();renderUserList()}

/* ---------- transport ---------- */
let T=null;            /* the running transport */
let stageOn=false;     /* stage mode keeps the screen awake whatever the setting */
let wk=null;
function timerOn(){
 if(!wk){try{wk=new Worker(URL.createObjectURL(new Blob(['let i=0;onmessage=e=>{clearInterval(i);if(e.data)i=setInterval(()=>postMessage(0),e.data)}'],{type:'text/javascript'})));wk.onmessage=tick}
  catch(e){wk={postMessage:ms=>{clearInterval(wk.i);if(ms)wk.i=setInterval(tick,ms)}}}}
 wk.postMessage(25)}
const timerOff=()=>wk&&wk.postMessage(0);
const srcs=new Set();

/* the time a sound scheduled for audio time t is heard, in the same frame as heardNow() */
function heardNow(){
 const ts=ctx.getOutputTimestamp&&ctx.getOutputTimestamp();
 if(ts&&ts.performanceTime>0&&ts.contextTime>0)return ts.contextTime+(performance.now()-ts.performanceTime)/1000;
 return ctx.currentTime-(ctx.outputLatency||ctx.baseLatency||0)}
const evTime=e=>heardNow()-Math.max(0,performance.now()-e.timeStamp)/1000;
const userLat=()=>M.lat/1000;

async function start(opt={}){
 fixMeter();
 await setupAudio();
 if(ctx.state!=='running'){try{await ctx.resume()}catch(e){}}
 if(T)hardStop();
 /* playback mode keeps clicking with the ring switch on silent, but it blocks the microphone, so only when no mic is open */
 if(navigator.audioSession&&!micOn&&!window.TritoneMic.live())try{navigator.audioSession.type='playback'}catch(e){}
 const t0=ctx.currentTime+.08;
 T={t0,next:t0,pc:0,anchor:t0,an:0,apd:0,pulse:0,bar:0,bars:0,cin:opt.calib||opt.go?0:M.cin,mainStart:t0,barMuted:false,vis:[],grid:[],calib:opt.calib||null,
  trDone:false,lastBpm:M.bpm,startBpm:M.tr.mode!=='off'?M.tr.start:M.bpm};
 if(T.cin===0)T.mainStart=t0;
 timerOn();tick();
 setPlaying(true);
 wake(true);
 lockPlayer('playing');
}
function hardStop(){
 timerOff();const now=ctx?ctx.currentTime:0;
 for(const s of srcs){try{s.stop(now)}catch(e){}}srcs.clear();
 T=null}
function stop(msg){
 const was=!!T,calib=T&&T.calib;hardStop();setPlaying(false);wake(false);
 lockPlayer(was&&document.hidden?'paused':'none');
 if(calib&&calib.done)calib.done(false);
 status(msg||'');
 if(was&&!calib)finishTaps(msg);
}

/* tempo for the pulse about to play, from trainer, ramp and drift */
function bpmNow(t){
 if(T.calib)return T.calib.bpm;
 let b=M.bpm;
 const inCount=T.cin>0;
 const tr=M.tr;
 if(tr.mode!=='off'){
  if(inCount)b=tr.start;
  else{const r=trainer(t);if(r.done){T.trDone=true}b=r.bpm}}
 if(M.drift.on&&!inCount){const u=T.bars+T.pulse/M.num,P=Math.max(1,M.drift.period);
  const w=M.drift.kind==='sine'?Math.sin(2*Math.PI*u/P):(Math.sin(2*Math.PI*u/P)*.6+Math.sin(2*Math.PI*u/(P*.37)+1.3)*.4);
  b+=M.drift.amt*w}
 return clamp(b,BPM_MIN,BPM_MAX)}
function trainer(t){
 const tr=M.tr,a=+tr.start,bT=+tr.target,dir=Math.sign(bT-a)||1,diff=Math.abs(bT-a);
 const barsU=T.bars+T.pulse/M.num,secsU=t-T.mainStart;
 let x,up,f,hold;
 if(tr.mode==='steps'){
  x=tr.unit==='seconds'?secsU:barsU;const ev=Math.max(1,+tr.every),st=Math.max(.1,+tr.step);
  up=Math.ceil(diff/st)*ev;hold=+tr.hold;
  f=y=>a+dir*Math.min(diff,(tr.smooth?y/ev:Math.floor(y/ev))*st)}
 else if(tr.mode==='ramp'){
  x=barsU;up=Math.max(1,+tr.ramp);hold=+tr.hold;
  const cv=p=>tr.curve==='ease'?p*p*(3-2*p):p;f=y=>a+(bT-a)*cv(clamp(y/up,0,1))}
 else{ /* session: spread evenly over the minutes given */
  x=secsU;const total=Math.max(30,tr.mins*60);hold=tr.pyr?Math.min(+tr.hold,total*.8):0;up=tr.pyr?(total-hold)/2:total;
  const st=Math.max(.1,+tr.step),n=Math.max(1,Math.ceil(diff/st));
  f=y=>{const p=clamp(y/up,0,1);return tr.smooth?a+(bT-a)*p:a+dir*Math.min(diff,Math.floor(p*n+1e-9)*st)}}
 if(x<up)return{bpm:f(x)};
 if(!tr.pyr)return{bpm:bT};
 if(x<up+hold)return{bpm:bT};
 if(x<2*up+hold)return{bpm:f(2*up+hold-x)};
 return{bpm:a,done:true}}

const pulseDur=b=>60/b/M.unit*4/M.den;
/* swing moves every second subdivision of a pair; feel pushes or lays back each position */
function subPos(j,k){
 if(k%2===0&&M.swing!==50&&j%2===1)return(j-1+2*M.swing/100)/k;
 return j/k}
const COUNTSUB={2:['and'],3:['trip','let'],4:['e','and','a']};

function tick(){
 if(!T)return;
 const until=ctx.currentTime+(document.hidden?1.2:.15);
 let guard=0;
 while(T&&T.next<until&&guard++<512)schedulePulse();
 if(T){const old=ctx.currentTime-2;while(T.grid.length&&T.grid[0].t<old)T.grid.shift()}
}
function schedulePulse(){
 const t=T.next,p=T.pulse,inCount=T.cin>0,cal=T.calib;
 const num=cal?4:M.num;
 if(p===0&&!inCount&&!cal){
  /* bar boundary: auto-stop, session end, gap trainer */
  if(T.trDone){finishAt(t,'Session complete.');return}
  if(M.stop==='bars'&&T.bars>=M.stopBars){finishAt(t,'Stopped after '+M.stopBars+' bars.');return}
  if(M.stop==='mins'&&t-T.mainStart>=M.stopMins*60){finishAt(t,'Stopped after '+M.stopMins+' min.');return}
  T.barMuted=gapBar(T.bars);
  T.fillBar=!!T.fillReq;T.fillReq=false}
 const bpm=bpmNow(t);T.lastBpm=bpm;
 const pd=cal?60/bpm:pulseDur(bpm);
 if(cal){
  play(null,p===0?0:1,t,1);T.grid.push({t,kind:'beat',pd});T.vis.push({t,pulse:p,num:4,pd,k:1,lvl:p?2:3,cal:1});
 }else{
  const fill=!inCount&&T.fillBar;
  const lvl=fill?3:inCount?(p===0?3:2):M.acc[p];
  const beatMute=!fill&&!inCount&&(T.barMuted||(M.gap.mode==='random'&&M.gap.per==='beat'&&Math.random()*100<M.gap.prob));
  const disp=inCount?0:M.disp*pd;
  const k=M.sub*M.subIn;
  const gs=groupStarts(),gi=gs.filter(s=>s<=p).length-1,inGroup=p-gs[gi];
  const word=String(M.count==='group'?inGroup+1:p+1);
  /* an accent anywhere takes the high (downbeat) pitch, so it is heard as an accent and not just a little louder */
  const ch=p===0?'down':'beat',vv=p===0||lvl===3?0:1;
  if(lvl>0&&!beatMute)play(ch,vv,t+disp+(M.feel[0]||0)/1000,LV[lvl],word);
  T.grid.push({t,kind:'beat',pd});
  T.vis.push({t:t+disp,pulse:p,num,pd,k,lvl,mute:beatMute||lvl===0,gap:T.barMuted&&!fill,cin:inCount,bar:T.bars,bpm,fill});
  if(fill){ /* a fill: a bar of rising sixteenths over every beat accented */
   for(let j=1;j<4;j++){const tt=t+j/4*pd+disp;play('sub',1,tt,.4+.6*((p*4+j)/(num*4)));T.vis.push({t:tt,sub:j,k:4,pulse:p})}
  }else if(k>1&&!inCount){
   const words=COUNTSUB[k];
   for(let j=1;j<k;j++){
    const tt=t+subPos(j,k)*pd+(M.feel[j]||0)/1000+disp;
    const g=(M.subIn>1&&j%M.subIn===0)?1:M.subIn>1?.6:.85;
    if(!beatMute&&lvl>0)play('sub',2,tt,g,words&&words[j-1]);
    T.vis.push({t:tt,sub:j,k,pulse:p,mute:beatMute||lvl===0});
    T.grid.push({t:t+subPos(j,k)*pd,kind:'sub',pd:pd/k})}}
  if(!inCount)M.poly.forEach((v,i)=>{if(!v.on)return;const n=v.n;
   for(let m=0;m<n;m++){const fr=m/n*num;if(fr<p||fr>=p+1)continue;
    const tt=t+(fr-p)*pd;if(!beatMute)play('p'+(i+1),v.pitch,tt,m===0?1:.78,String(m+1));
    T.vis.push({t:tt,poly:i,m})}});
 }
 /* each pulse time is the anchor plus a whole number of pulses, recomputed, never summed;
    the anchor moves only when the pulse length changes */
 if(pd!==T.apd){T.anchor=t;T.an=T.pc;T.apd=pd}
 T.pc++;T.next=T.anchor+(T.pc-T.an)*pd;
 T.pulse++;
 if(T.pulse>=num){T.pulse=0;
  if(T.cin>0){T.cin--;if(T.cin===0)T.mainStart=T.next}
  else T.bars++}
}
function gapBar(b){
 const g=M.gap;
 if(g.mode==='fixed'){const c=Math.max(1,g.on+g.off);return g.off>0&&b%c>=g.on}
 if(g.mode==='random')return g.per==='bar'&&Math.random()*100<g.prob;
 if(g.mode==='prog'){const off=Math.min(g.max,Math.floor(b/Math.max(1,g.every)));const c=g.on+off;return off>0&&b%c>=g.on}
 return false}
function finishAt(t,msg){
 /* let what is already queued ring out, then stop */
 const delay=Math.max(0,(t-ctx.currentTime)*1000);timerOff();const keep=T;
 setTimeout(()=>{if(T===keep)stop(msg)},delay+30)}
function play(ch,v,t,gain,word){
 if(ch&&!M.sound)return;/* silent on purpose: flash or vibrate only */
 /* ch null: calibration clicks, which skip the mixer so a muted channel cannot hide them */
 /* while the tuner listens, every sound is cut to a short tap: a ringing one would be read as a note */
 const tap=ch&&window.TritoneMic.live();
 const b=tap&&sndOf(ch)==='voice'?bufs.wood[v]:ch?bufFor(ch,v,word):bufs.wood[v];if(!b)return;
 const s=ctx.createBufferSource();s.buffer=b;
 const pt=ch&&!word&&M.mix[ch]?M.mix[ch].pitch||0:0;if(pt)s.playbackRate.value=2**(pt/12);
 const g=ctx.createGain();g.gain.value=gain;if(tap){const a=Math.max(t,ctx.currentTime);g.gain.setValueAtTime(gain,a+.028);g.gain.linearRampToValueAtTime(0,a+.042)}s.connect(g);g.connect(ch?chans[ch].g:master);
 s.start(Math.max(t,ctx.currentTime));srcs.add(s);if(window.TritoneMetro&&TritoneMetro.log)TritoneMetro.log.push({ch,v,t,gain,word});s.onended=()=>{srcs.delete(s);g.disconnect()}}

/* ---------- interruptions, background, screen ---------- */
if(navigator.mediaDevices&&navigator.mediaDevices.addEventListener)
 navigator.mediaDevices.addEventListener('devicechange',()=>{if(T&&!T.calib&&!window.TritoneMic.moving())stop('Stopped: the audio output changed. Tap Play to carry on.')});
/* the lock screen player belongs to a playing metronome only: with handlers set all the time, iOS shows it for the
   tuner too. Stopped from the lock screen, it stays so Play works there, and goes when the page is next seen. */
function lockPlayer(state){
 if(!('mediaSession'in navigator))return;const ms=navigator.mediaSession,on=state!=='none';
 try{ms.metadata=on?new MediaMetadata({title:'Metronome',artist:'Terzo',artwork:[{src:'assets/icon-180.png',sizes:'180x180',type:'image/png'}]}):null;ms.playbackState=state;
  ms.setActionHandler('play',on?()=>start():null);ms.setActionHandler('pause',on?()=>stop():null);ms.setActionHandler('stop',on?()=>stop():null)}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!T)lockPlayer('none')});
let lock=null;
async function wake(on){
 try{if(on&&(M.wake||stageOn)&&navigator.wakeLock&&!lock&&document.visibilityState==='visible'){lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>{lock=null})}
  if(!on&&lock){await lock.release();lock=null}}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(T){tick();if(document.visibilityState==='visible')wake(true)}});

/* ---------- accuracy: taps or microphone onsets against the grid ---------- */
const taps=[];          /* offsets in ms */
let micOn=null;         /* {stream,node,src} */
function onTap(heard){
 if(!T){return}
 if(T.calib){T.calib.tap(heard);return}
 const L=userLat(),grid=T.grid,want=M.tap.grid;
 let best=null;
 for(const g of grid){if(want==='beat'&&g.kind!=='beat')continue;const d=heard-(g.t+L);if(!best||Math.abs(d)<Math.abs(best.d))best={d,g}}
 if(!best||Math.abs(best.d)>best.g.pd/2)return;
 const ms=best.d*1000;taps.push(ms);if(taps.length>2000)taps.shift();
 showTaps(ms)}
async function micStart(){
 await setupAudio();
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){status('No microphone here. Open the page over https.');return false}
 if(!ctx.audioWorklet){status('This browser cannot listen for onsets.');return false}
 try{
  if(!micStart.mod){const code=`class O extends AudioWorkletProcessor{constructor(){super();this.p=0;this.s=1e-6;this.h=0;this.f=0}
   process(i){const x=i[0]&&i[0][0];if(!x)return true;let e=0;for(let k=0;k<x.length;k++){const d=x[k]-this.p;this.p=x[k];e+=d*d}e/=x.length;
   const t=currentFrame/sampleRate;
   if(this.h>0)this.h-=x.length/sampleRate;
   else if(e>this.s*8&&e>2e-6){let k=0;for(;k<x.length;k++){if(Math.abs(x[k])>Math.sqrt(e))break}this.port.postMessage(t+k/sampleRate);this.h=.09}
   this.s=this.s*.995+e*.005;return true}}registerProcessor('tritone-onset',O)`;
   await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code],{type:'text/javascript'})));micStart.mod=1}
  let stream;try{stream=await window.TritoneMic.open()}catch(e){status(window.TritoneMic.why(e));return false}
  if(ctx.state!=='running')await ctx.resume().catch(()=>{});
  const src=ctx.createMediaStreamSource(stream),node=new AudioWorkletNode(ctx,'tritone-onset');
  const z=ctx.createGain();z.gain.value=0;src.connect(node);node.connect(z);z.connect(ctx.destination);
  node.port.onmessage=e=>micOnset(e.data);
  micOn={stream,node,src,z};return true
 }catch(e){status('The microphone could not start'+(e&&e.name?' ('+e.name+')':'')+'.');return false}}
function micStop(){if(!micOn)return;micOn.stream.getTracks().forEach(t=>t.stop());try{micOn.src.disconnect();micOn.node.disconnect();micOn.z.disconnect()}catch(e){}micOn=null}
let micCal=null;
/* an onset processed at audio time f was played at f minus the round trip (output plus input
   latency), which the speaker loopback measures; until then, estimate it */
function micOnset(f){
 if(micCal){micCal(f);return}
 onTap(f-(M.micLat!=null?M.micLat/1000:(ctx.outputLatency||ctx.baseLatency||0)+.01))}

/* ---------- calibration ---------- */
function calibrateTap(){
 const offs=[];let n=0;
 status('Tap along with the click. 16 taps.');
 start({calib:{bpm:90,tap:heard=>{
  if(!T)return;let best=null;for(const g of T.grid){const d=heard-g.t;if(!best||Math.abs(d)<Math.abs(best))best=d}
  if(best==null||Math.abs(best)>.33)return;n++;if(n>3)offs.push(best*1000);
  $('calN').textContent=Math.max(0,16-offs.length)+' taps to go';
  if(offs.length>=16){offs.sort((a,b)=>a-b);const med=offs[8];M.lat=clamp(Math.round(med),-200,200);save();stop('Latency set to '+M.lat+' ms.');showLat()}},
  done:()=>{$('calN').textContent='';$('mCalPad').hidden=true}}});
 $('calN').textContent='16 taps to go';$('mCalPad').hidden=false}
async function calibrateMic(){
 if(!micOn&&!(await micStart()))return;
 const ds=[];status('Measuring: keep the room quiet, speakers on, headphones off.');
 micCal=f=>{if(!T)return;let best=null;for(const g of T.grid){const d=f-g.t;if(d>0&&d<.5&&(!best||d<best))best=d}if(best!=null)ds.push(best*1000);
  if(ds.length>=10){ds.sort((a,b)=>a-b);M.micLat=Math.round(ds[5]);save();micCal=null;stop('Microphone latency set to '+M.micLat+' ms.');showLat();if(M.tap.src!=='mic')micStop()}};
 await start({calib:{bpm:80,tap:()=>{},done:()=>{micCal=null}}});
 setTimeout(()=>{if(micCal){micCal=null;stop('No clicks heard. Turn the volume up and try again.');if(M.tap.src!=='mic')micStop()}},12000)}

/* ---------- UI ----------
   Main screen: tool bar, beat display, tempo, a rhythm strip and the transport.
   Quick sheets (meter, rhythm) open over the bottom so the beat stays in view;
   drawers (sound, practice, settings) hold the deeper controls.
   None of this touches the scheduler: it only reads and writes M. */
const ICON={
 sound:'<path d="M6 4v16M12 4v16M18 4v16"/><path d="M3.5 14h5M9.5 8h5M15.5 16h5" stroke-width="3"/>',
 practice:'<path d="M4 18l5-6 4 3 7-9"/><path d="M15 6h5v5"/>',
 settings:'<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
 stage:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
 lock:'<rect x="5" y="11" width="14" height="9"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
 unlock:'<rect x="5" y="11" width="14" height="9"/><path d="M8 11V8a4 4 0 0 1 7.6-1.7"/>',
 close:'<path d="M6 6l12 12M18 6L6 18"/>',
 speaker:'<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9.5v5M20 7v10"/>',
 screen:'<rect x="7" y="5" width="10" height="14"/><path d="M3 5v14M21 5v14" stroke-dasharray="2 4"/><path d="M10 12h4M12 10v4"/>',
 bolt:'<path d="M13.5 3L6 13.5h5.5L10.5 21 18 10.5h-5.5z"/>',
 vibrate:'<rect x="8.5" y="4" width="7" height="16"/><path d="M5 8v8M2 10.5v3M19 8v8M22 10.5v3"/>'};
const ico=(n,cls='')=>`<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true">${ICON[n]}</svg>`;
const MINUS='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11h14v2.4H5z" fill="currentColor"/></svg>';
const PLUS='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.8 5h2.4v6h5.8v2.4h-5.8V19h-2.4v-5.6H5V11h5.8z" fill="currentColor"/></svg>';
const PLAY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>';
const STOP='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6h12v12H6z" fill="currentColor"/></svg>';
const seg=(id,opts,cur,label)=>`<div class="seg mseg" role="group" aria-label="${esc(label)}" id="${id}">${opts.map(([v,t,a])=>`<button data-v="${esc(v)}" aria-pressed="${String(v)===String(cur)}"${a?` aria-label="${esc(a)}"`:''}>${t}</button>`).join('')}</div>`;
const num=(id,v,min,max,step,label,unit)=>`<label class="mnum"><span class="mk">${label}</span><span class="mbox"><input id="${id}" type="number" inputmode="numeric" value="${v}" min="${min}" max="${max}" step="${step}">${unit?`<i>${unit}</i>`:''}</span></label>`;
const slider=(id,label,min,max,step)=>`<label class="mrange"><span class="mrl"><span class="mk">${label}</span><b id="${id}V"></b></span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}"></label>`;
const layer=(id,title,kind,body)=>`<section class="mlayer ${kind}" id="L-${id}" role="dialog" aria-modal="true" aria-labelledby="L-${id}-h" hidden><header class="mlh"><h2 id="L-${id}-h">${title}</h2><button class="ib mclose" data-close aria-label="Close ${esc(title)}">${ico('close')}</button></header><div class="mlb">${body}</div></section>`;
const fold=(title,hint,body,id='')=>`<details class="mdet"${id?` id="${id}"`:''}><summary><h3>${title}</h3><span class="mk">${hint}</span></summary><div class="mdb">${body}</div></details>`;
const group=(title,body,id='')=>`<div class="mgrp"${id?` id="${id}"`:''}><h3>${title}</h3>${body}</div>`;
const go=(to,title,id)=>`<button class="mgo" data-open="${to}"><span>${title}</span><b id="${id}"></b></button>`;
const ACTIONS=[['toggle','Start / stop'],['tap','Tap tempo'],['up1','Tempo +1'],['down1','Tempo −1'],['up5','Tempo +5'],['down5','Tempo −5'],['fill','Play a fill'],['stage','Stage mode']];
const keyName=c=>!c?'none':c==='Space'?'Space':c.startsWith('Key')?c.slice(3):c.startsWith('Digit')?c.slice(5):({ArrowRight:'→',ArrowLeft:'←',ArrowUp:'↑',ArrowDown:'↓',PageDown:'Page Down',PageUp:'Page Up',Enter:'Enter'})[c]||c;

root.innerHTML=`
<div class="mview">
 <section class="mvis" id="mVis" aria-label="Beat display">
  <div class="mvbody" id="mVisBody">
   <div class="vbars" id="vBars"><div class="mcells" id="mCells"></div><div class="mpolys" id="mPolys"></div></div>
   <svg class="vring" id="vRing" viewBox="-120 -120 240 240" role="group" aria-label="Beat ring"></svg>
   <div class="vpend" id="vPend">
    <svg viewBox="-60 -4 120 172" aria-hidden="true"><path class="pbase" d="M-46 168 L-22 24 L22 24 L46 168 Z"/><path class="pscale" d="M-14 40h28M-12 60h24M-10 80h20M-8 100h16M-6 120h12"/>
     <g id="pArm"><path class="prod" d="M0 150V6"/><rect class="pweight" id="pW" x="-15" y="54" width="30" height="22"/></g><circle class="ppivot" cx="0" cy="150" r="6"/></svg>
    <div class="mcells mini" id="mCellsP"></div></div>
  </div>
  <button class="mbeat" id="mBar"><i class="bf" id="mBarF"></i><i class="bp" id="mBarP"></i></button>
 </section>

 <section class="mtempo" aria-label="Tempo">
  <div class="mtrow">
   <button class="mnudge" data-d="-1" aria-label="Slower by 1">${MINUS}</button>
   <div class="mbpmw">
    <div class="mbpmv" id="mBpmV" role="spinbutton" tabindex="0" aria-label="Tempo in beats per minute. Drag sideways to scrub, tap to type." aria-valuemin="${BPM_MIN}" aria-valuemax="${BPM_MAX}"></div>
    <input class="mbpmin" id="mBpm" type="number" inputmode="numeric" min="${BPM_MIN}" max="${BPM_MAX}" step="1" aria-label="Type a tempo" hidden>
    <span class="mk"><span id="mMark"></span> · <span id="mUnitL">BPM</span></span>
   </div>
   <button class="mnudge" data-d="1" aria-label="Faster by 1">${PLUS}</button>
  </div>
  <div class="mstw"><div class="mstrip" id="mStrip" aria-hidden="true" tabindex="-1"><div id="mTicks"></div></div></div>
  <button class="mon" id="mOn" data-open="settings" hidden></button>
 </section>

 <div class="mquick" role="group" aria-label="Rhythm">
  <button class="mq" data-open="meter"><span class="mk">Meter</span><b id="qMeter"></b></button>
  <button class="mq" data-open="rhythm"><span class="mk">Subdivision</span><b id="qSub"></b></button>
 </div>

 <div class="mtrans">
  <div class="mstat" id="mStat" role="status" aria-live="polite"></div>
  <div class="mtbtns">
   <button class="mtapb" id="mTapT" aria-label="Tap tempo"><b>Tap</b><span id="mTapN">tempo</span></button>
   <button class="mplay" id="mPlay" aria-label="Start metronome">${PLAY}<span>Play</span></button>
  </div>
 </div>
</div>

<div class="mscrim" id="mScrim" hidden></div>
${layer('meter','Meter & grouping','msheet',`
 <div class="mline"><span class="mk">Time signature</span>
  <div class="msig"><div class="stp2"><button id="mNumDn" aria-label="Fewer beats">${MINUS}</button><input id="mNum" type="number" min="1" max="32" aria-label="Beats in the bar"><button id="mNumUp" aria-label="More beats">${PLUS}</button></div><span class="mslash">/</span>
  <select class="sel" id="mDen" aria-label="Beat value">${[1,2,4,8,16,32].map(d=>`<option>${d}</option>`).join('')}</select></div></div>
 <div class="mchips" id="mPresets">${['2/4','3/4','4/4','5/4','6/8','5/8','7/8','9/8','12/8','11/16','13/8'].map(s=>`<button data-sig="${s}">${s}</button>`).join('')}</div>
 <p class="mnote">Tap a beat on the main screen to change it: accent, off, ghost, normal.</p>
 ${group('Grouping',`<div class="mchips" id="mGroups"></div>
  <div class="msave"><label class="mtext"><span class="mk">Your own grouping</span><input id="mGrpIn" placeholder="e.g. 3+2+2" autocomplete="off" aria-describedby="mGrpNote"></label><button class="mbtn ghost" id="mAccReset">Reset accents</button></div><p class="mnote" id="mGrpNote" role="status"></p>`)}
 ${fold('Metric modulation','new tempo from a note value',`<div class="mmod"><label><span class="mk">Old</span><select class="sel" id="modFrom">${NOTEVAL.map(([n])=>`<option>${n}</option>`).join('')}</select></label><span class="meq">=</span>
  <label><span class="mk">New</span><select class="sel" id="modTo">${NOTEVAL.map(([n])=>`<option>${n}</option>`).join('')}</select></label></div>
  <div class="mline"><span class="mk">New tempo <b id="modRes"></b></span><button class="mbtn" id="modApply">Apply</button></div>`)}`)}
${layer('rhythm','Rhythm & feel','msheet',`
 <span class="mk">Subdivide each beat</span>${seg('mSub',[1,2,3,4,5,6,7,8].map(k=>[k,k===1?'Off':k]),M.sub,'Subdivision')}
 
 <div class="mstack" id="rSubMore">
  <span class="mk">Split each again (nested tuplets)</span>${seg('mSubIn',[[1,'No'],[2,'×2'],[3,'×3']],M.subIn,'Nested tuplet')}
  <div id="rSwing">${slider('mSwing','Swing',50,75,1)}<span class="mticks"><i>Straight 50%</i><i>Triplet 67%</i><i>Heavy 75%</i></span></div>
  <p class="mnote" id="rSwingNote">Swing needs 2, 4, 6 or 8 per beat.</p>
  ${fold('Micro-timing','push or lay back, ms',`<div class="mfeel" id="mFeel"></div>`)}
 </div>
 ${group('Polyrhythm',`<div id="mPolyEd"></div>`,'rPoly')}`)}
${layer('sound','Sound & mixer','drop',`
 ${group('Kit',`<div class="mline"><span class="mk">Main sound</span><select class="sel" id="mSnd" aria-label="Main sound"></select></div>
  <div class="mline" id="mCountRow"><span class="mk">Count numbers</span>${seg('mCount',[['bar','Through the bar'],['group','Per group']],M.count,'Counting')}</div>
`)}
 ${group('Mixer',`<div id="mMix"></div><p class="mnote" id="mMixNote"></p>`)}
 ${group('Your sounds',`<label class="mbtn ghost mfile">Import .wav or .mp3<input type="file" id="mFile" accept="audio/*,.wav,.mp3"></label><ul class="muser" id="mUser"></ul>`)}`)}
${layer('practice','Practice','drop',`
 <div class="mtabs" role="tablist" aria-label="Trainers">${[['pSpeed','Speed'],['pGap','Gap'],['pDrift','Drift'],['pAcc','Accuracy'],['pSess','Session']].map(([id,t],i)=>`<button role="tab" id="${id}T" aria-controls="${id}" aria-selected="${i===0}">${t}</button>`).join('')}</div>
 <div class="mtp" id="pSpeed" role="tabpanel" aria-labelledby="pSpeedT">
  ${seg('mTr',[['off','Off'],['steps','Steps'],['ramp','Ramp'],['session','Session']],M.tr.mode,'Trainer mode')}
  <div class="mfields" data-tr="steps ramp session">${num('trStart',M.tr.start,10,1200,1,'Start','BPM')}${num('trTarget',M.tr.target,10,1200,1,'Target','BPM')}</div>
  <div class="mfields" data-tr="steps">${num('trStep',M.tr.step,1,100,1,'Change by','BPM')}${num('trEvery',M.tr.every,1,999,1,'Every','')}${seg('trUnit',[['bars','bars'],['seconds','seconds']],M.tr.unit,'Step unit')}</div>
  <div class="mfields" data-tr="ramp">${num('trRamp',M.tr.ramp,1,999,1,'Over','bars')}${seg('trCurve',[['lin','Linear'],['ease','Ease in & out']],M.tr.curve,'Curve')}</div>
  <div class="mfields" data-tr="session">${num('trMins',M.tr.mins,1,240,1,'Session','min')}${num('trStep2',M.tr.step,1,100,1,'Step size','BPM')}</div>
  <label class="mchk" data-tr="steps session"><input type="checkbox" id="trSmooth"><span>Glide between steps instead of jumping</span></label>
  <label class="mchk" data-tr="steps ramp session"><input type="checkbox" id="trPyr"><span>Pyramid: up, hold, back down, then stop</span></label>
  <div class="mfields" id="trHoldF">${num('trHold',M.tr.hold,0,999,1,'Hold at the top','<span id="trHoldU">bars</span>')}</div>
  <p class="mnote" id="trNote"></p></div>
 <div class="mtp" id="pGap" role="tabpanel" aria-labelledby="pGapT" hidden>
  ${seg('mGap',[['off','Off'],['fixed','Fixed'],['random','Random'],['prog','Gradual']],M.gap.mode,'Gap mode')}
  <div class="mfields" data-gap="fixed prog">${num('gOn',M.gap.on,1,64,1,'Play','bars')}</div>
  <div class="mfields" data-gap="fixed">${num('gOff',M.gap.off,0,64,1,'Then mute','bars')}</div>
  <div data-gap="random">${slider('gProb','Chance of silence',1,95,1)}${seg('gPer',[['bar','Per bar'],['beat','Per beat']],M.gap.per,'Drop unit')}</div>
  <div class="mfields" data-gap="prog">${num('gEvery',M.gap.every,1,256,1,'Add a silent bar every','bars')}${num('gMax',M.gap.max,1,16,1,'Up to','silent')}</div>
  <p class="mnote">Keep playing through the silence; the click comes back on the grid if you held the time.</p></div>
 <div class="mtp" id="pDrift" role="tabpanel" aria-labelledby="pDriftT" hidden>
  <label class="mchk"><input type="checkbox" id="dOn"><span>Let the tempo drift around the set BPM (the readout stays put)</span></label>
  ${slider('dAmt','Drift by up to',1,20,1)}
  <div class="mfields">${num('dPer',M.drift.period,1,256,1,'Over','bars')}${seg('dKind',[['sine','Smooth'],['wander','Wandering']],M.drift.kind,'Drift shape')}</div>
  <span class="mk">Shift the click off the beat</span>${seg('mDisp',[[0,'On'],[.25,'¼'],[1/3,'⅓'],[.5,'½'],[2/3,'⅔'],[.75,'¾']],M.disp,'Displacement in beats')}
  <button class="mbtn ghost" id="mAnd24">Click only on the “and” of 2 and 4</button></div>
 <div class="mtp" id="pAcc" role="tabpanel" aria-labelledby="pAccT" hidden>
  <div class="mline"><span class="mk">Listen to</span>${seg('aSrc',[['touch','Taps'],['mic','Microphone']],M.tap.src,'Source')}</div>
  <div class="mline"><span class="mk">Measure against</span>${seg('aGrid',[['beat','Beats'],['sub','Subdivisions']],M.tap.grid,'Grid')}</div>
  <button class="mtap" id="mTap">Tap on the beat<span>or press Space while it plays</span></button>
  <div class="mread"><div><b id="aLast">–</b><span class="mk">Last</span></div><div><b id="aMean">–</b><span class="mk" id="aTend">Average</span></div><div><b id="aSd">–</b><span class="mk">Spread</span></div><div><b id="aScore">–</b><span class="mk">Consistency</span></div></div>
  <canvas class="mhist" id="aHist" aria-label="Histogram of how early or late each hit was"></canvas>
  <div class="mhx"><span>60 ms early</span><span>on time</span><span>60 ms late</span></div>
  <p class="mnote" id="aMicNote">Use headphones so the mic hears you, not the click.</p>
  <button class="mbtn ghost" id="aReset">Clear results</button></div>
 <div class="mtp" id="pSess" role="tabpanel" aria-labelledby="pSessT" hidden>
  <span class="mk">Count-in</span>${seg('mCin',[[0,'None'],[1,'1 bar'],[2,'2 bars']],M.cin,'Count-in')}
  <span class="mk">Auto-stop</span>${seg('mStop',[['off','Off'],['bars','After bars'],['mins','After minutes']],M.stop,'Auto-stop')}
  <div class="mfields" data-stop="bars">${num('mStopBars',M.stopBars,1,9999,1,'Stop after','bars')}</div>
  <div class="mfields" data-stop="mins">${num('mStopMins',M.stopMins,1,600,1,'Stop after','min')}</div></div>`)}
${layer('settings','Metronome settings','drop',`
 ${group('General',`<div class="mmodes" id="mModes" role="group" aria-label="How the beat reaches you">${[['bSound','speaker','Sound'],['bScreen','screen','Flash'],['bLight','bolt','Light'],['bVib','vibrate','Vibrate']].map(([id,i,n])=>`<button id="${id}">${ico(i)}<span>${n}</span></button>`).join('')}</div>
  <p class="mnote" id="sigN" role="status"></p>
  <div class="msub" id="fOpts">${seg('fWhich',[['all','Every beat'],['down','Downbeat only']],M.flash.which,'Flash on')}
   ${slider('fAmt','Flash strength',0.1,1,0.05)}
   <p class="mnote">Fast flashing can trigger seizures in people with photosensitive epilepsy.</p></div>
  <div class="msub" id="hOpts">${slider('hAmt','Vibration strength',0.3,2,0.1)}
   <label class="mchk"><input type="checkbox" id="hSubs"><span>Small buzz on subdivisions</span></label></div>`)}
 ${group('Sound',`${slider('mMaster','Volume',0,1,0.01)}
  ${go('sound','Sounds & mixer','oSnd')}`)}
 ${group('More',`${go('practice','Practice tools','oPrac')}
  ${go('rhythm','Swing & polyrhythm','oFeel')}
  <button class="mgo" id="mStageBtn"><span>Stage mode</span><b>Large display</b></button>
  <button class="mgo" id="mTour"><span>Tutorial</span><b>Show</b></button>`)}
 ${group('Tempo',`<div id="mTempoMore"><div class="mline"><span class="mk">Note the BPM counts</span>${seg('mUnit',UNITS.map(([v,n])=>[v,NOTE_SVG[v],n]),M.unit,'Note the BPM counts')}</div>
  <div class="mline"><span class="mk">Change the tempo to</span><div class="seg mseg"><button data-op="half">Half</button><button data-op="double">Double</button></div></div></div>`)}
 ${group('Beat display',`<div class="mline"><span class="mk">Beats</span>${seg('mView',[['bars','Bars'],['ring','Ring'],['pend','Pendulum']],M.view,'Beat display style')}</div>
  <div class="mline"><span class="mk">Long bar</span>${seg('mBarS',[['flash','Flash'],['pend','Pendulum']],M.bar,'Long bar style')}</div>
  <label class="mchk"><input type="checkbox" id="mBarC"><span>Different colors for accents</span></label>`)}
 ${fold('Timing','Bluetooth delay',`${slider('mLat','Output delay',-200,200,1)}
  <p class="mnote">For Bluetooth: line the display up with what you hear.</p>
  <div class="mbtns"><button class="mbtn ghost" id="mCalT">Tap to calibrate</button><button class="mbtn ghost" id="mCalM">Measure mic</button></div>
  <span class="mk" id="calN"></span>
  <button class="mtap" id="mCalPad" hidden>Tap with the click<span>or press Space</span></button>
  <div class="mline"><span class="mk">Microphone delay</span><b class="mval" id="mMicLatV"></b></div>`)}
 ${group('Screen',`<label class="mchk"><input type="checkbox" id="mWake"><span>Keep the screen on while playing</span></label>`)}
 ${fold('Keys, pedals & MIDI','<span id="kSum"></span>',`
  <div class="mkeys" id="mKeys"></div>
  <label class="mchk"><input type="checkbox" id="midiOn"><span>Listen to MIDI controllers <span class="mk" id="midiN"></span></span></label>`)}`)}

<div class="mflash" id="mFlash" aria-hidden="true"></div>
<section class="mstage" id="mStage" role="dialog" aria-modal="true" aria-label="Stage mode" hidden>
 <div class="sgtop"><button class="sglock" id="sgLock" aria-label="Lock the screen">${ico('lock')}<span>Lock</span></button><span class="sgsp"></span><button class="sgexit" id="sgExit" aria-label="Leave stage mode">${ico('close')}<span>Exit</span></button></div>
 <div class="sgvis" id="sgVis"></div>
 <div class="sgbpm"><button class="sgn" data-d="-1" aria-label="Slower by 1">${MINUS}</button><div><b id="sgBpm"></b><span class="mk" id="sgMark"></span></div><button class="sgn" data-d="1" aria-label="Faster by 1">${PLUS}</button></div>
 <div class="sgbot"><button class="sgtap" id="sgTap">Tap</button><button class="sgplay" id="sgPlay" aria-label="Start metronome">${PLAY}<span>Play</span></button></div>
 <div class="sgshield" id="sgShield" hidden></div>
</section>`;

/* ---------- binding helpers ---------- */
const segBind=(id,fn)=>{const el=$(id);el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 el.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));fn(b.dataset.v)})};
const segSet=(id,v)=>$(id).querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.v)===String(v)));
const numBind=(id,fn,min,max)=>$(id).addEventListener('change',e=>{let v=Math.round(parseFloat(e.target.value));if(!isFinite(v))v=min;v=clamp(v,min,max);e.target.value=v;fn(v);save();refresh()});
const sliderBind=(id,get,set,show)=>{const el=$(id);el.value=get();$(id+'V').textContent=show(get());el.addEventListener('input',()=>{set(+el.value);$(id+'V').textContent=show(+el.value);save();refreshSoon()})};
let stT=0;
const status=t=>{$('mStat').textContent=t||'';clearTimeout(stT);if(t)stT=setTimeout(()=>{if($('mStat').textContent===t)$('mStat').textContent=''},9000)};
let rq=0;const refreshSoon=()=>{cancelAnimationFrame(rq);rq=requestAnimationFrame(refresh)};

/* ---------- layers: quick sheets and drawers ---------- */
let openL=null,lastFocus=null;
function openLayer(n,go){
 if(stageOn)return;
 const from=openL?lastFocus:document.activeElement;/* from Settings into another sheet: closing goes back to the main screen */
 if(openL&&openL!==n)closeLayer(true);
 const el=$('L-'+n);if(!el)return;
 lastFocus=from;openL=n;
 el.hidden=false;$('mScrim').hidden=false;
 requestAnimationFrame(()=>{el.classList.add('open');$('mScrim').classList.add('open')});
 if(n==='practice')drawHist();
 const tgt=go&&$(go);
 if(tgt){tgt.scrollIntoView({block:'start'});}
 (el.querySelector('[data-close]')).focus({preventScroll:!!tgt});
}
function closeLayer(quick){
 if(!openL)return;const el=$('L-'+openL);openL=null;
 el.classList.remove('open');$('mScrim').classList.remove('open');
 const done=()=>{if(!el.classList.contains('open'))el.hidden=true;if(!openL)$('mScrim').hidden=true};
 if(quick||matchMedia('(prefers-reduced-motion: reduce)').matches)done();else setTimeout(done,220);
 if(lastFocus&&lastFocus.focus&&!quick)lastFocus.focus()}
root.addEventListener('click',e=>{
 const o=e.target.closest('[data-open]');if(o){openLayer(o.dataset.open,o.dataset.go);return}
 if(e.target.closest('[data-close]'))closeLayer()});
$('mScrim').addEventListener('click',()=>closeLayer());
/* keep Tab inside an open layer */
root.addEventListener('keydown',e=>{if(e.key!=='Tab'||!openL)return;const el=$('L-'+openL);
 const f=[...el.querySelectorAll('button,input,select,[tabindex="0"],summary')].filter(x=>!x.disabled&&x.offsetParent!==null);if(!f.length)return;
 if(e.shiftKey&&document.activeElement===f[0]){e.preventDefault();f[f.length-1].focus()}
 else if(!e.shiftKey&&document.activeElement===f[f.length-1]){e.preventDefault();f[0].focus()}});

/* practice tabs */
const ptabs=[...root.querySelectorAll('.mtabs [role=tab]')];
function showPTab(id){ptabs.forEach(t=>{const on=t.id===id+'T';t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;$(t.getAttribute('aria-controls')).hidden=!on});if(id==='pAcc')drawHist()}
ptabs.forEach((t,i)=>{t.addEventListener('click',()=>showPTab(t.getAttribute('aria-controls')));
 t.addEventListener('keydown',e=>{if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;e.preventDefault();e.stopPropagation();const n=ptabs[(i+(e.key==='ArrowRight'?1:ptabs.length-1))%ptabs.length];n.click();n.focus()})});
showPTab('pSpeed');
const accVisible=()=>openL==='practice'&&!$('pAcc').hidden;

/* ---------- tempo ---------- */
function setBpm(v,scrolled){M.bpm=Math.round(clamp(v,BPM_MIN,BPM_MAX));if(!scrolled)rolling=false;save();showTempo()}
/* the tempo strip: a ruler you scroll, one tick a BPM. Only a finger, wheel or mouse on it sets the tempo;
   its own moves (a tapped tempo, the tab opening) never do */
const PX=10,strip=$('mStrip');let rolling=false,held=false,rollT=0;
$('mTicks').style.width=(BPM_MAX-BPM_MIN)*PX+'px';
for(let b=Math.ceil(BPM_MIN/10)*10,h='';b<=BPM_MAX;b+=10){h+=`<span style="left:${(b-BPM_MIN)*PX}px">${b}</span>`;if(b+10>BPM_MAX)$('mTicks').innerHTML=h}
function syncStrip(){if(!rolling)strip.scrollLeft=(M.bpm-BPM_MIN)*PX}
const rollEnd=()=>{clearTimeout(rollT);rollT=setTimeout(()=>{if(held)return;rolling=false;syncStrip()},160)};
strip.addEventListener('scroll',()=>{if(!rolling)return;const b=BPM_MIN+Math.round(strip.scrollLeft/PX);if(b!==M.bpm)setBpm(b,true);rollEnd()},{passive:true});
strip.addEventListener('touchstart',()=>{rolling=held=true},{passive:true});
for(const t of['touchend','touchcancel'])strip.addEventListener(t,()=>{held=false;rollEnd()},{passive:true});
strip.addEventListener('wheel',()=>{rolling=true;rollEnd()},{passive:true});
strip.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')return;rolling=held=true;strip.setPointerCapture(e.pointerId);const x0=e.clientX,s0=strip.scrollLeft;
 const mv=e=>{strip.scrollLeft=s0+x0-e.clientX},up=()=>{held=false;strip.removeEventListener('pointermove',mv);rollEnd()};
 strip.addEventListener('pointermove',mv);strip.addEventListener('lostpointercapture',up,{once:true})});
new ResizeObserver(syncStrip).observe(strip);
let barNote='';/* count-in, fill or silent bar, shown in place of BPM */
function showTempo(){
 /* a trainer's tempo is shown as it moves; drift stays hidden, that is the point of it */
 const shown=T&&!T.calib&&T.lastBpm&&M.tr.mode!=='off'?T.lastBpm:M.bpm,txt=fmt(shown);
 $('mBpmV').textContent=txt;$('mBpmV').style.setProperty('--d',Math.max(3,txt.length));$('mBpmV').setAttribute('aria-valuenow',txt);$('sgBpm').textContent=txt;$('sgBpm').style.setProperty('--d',Math.max(2,txt.length));
 syncStrip();
 $('mMark').textContent=marking(shown);$('sgMark').textContent=marking(shown);
 $('mUnitL').textContent=barNote||(M.tr.mode!=='off'&&T?'trainer · ':'')+'BPM';if(M.unit!==1&&!barNote)$('mUnitL').innerHTML=NOTE_SVG[M.unit]+' = '+$('mUnitL').textContent;
 $('qMetN').textContent=txt;
 updMod()}
root.addEventListener('click',e=>{const b=e.target.closest('[data-d],[data-op]');if(!b||!b.closest('.mtempo,.mstage,#mTempoMore'))return;
 const o=b.dataset.op;setBpm(o==='half'?M.bpm/2:o==='double'?M.bpm*2:M.bpm+(+b.dataset.d))});
/* hold a nudge button to keep going */
root.querySelectorAll('.mnudge,.sgn').forEach(b=>{let rt=0,iv=0;
 const end=()=>{clearTimeout(rt);clearInterval(iv)};
 b.addEventListener('pointerdown',()=>{end();rt=setTimeout(()=>{iv=setInterval(()=>setBpm(M.bpm+(+b.dataset.d)),70)},450)});
 ['pointerup','pointercancel','pointerleave'].forEach(t=>b.addEventListener(t,end))});
segBind('mUnit',v=>{M.unit=+v;save();showTempo()});
/* the big number: drag sideways to scrub (1 BPM per 6 px), tap to type, arrows to nudge */
(()=>{const v=$('mBpmV'),inp=$('mBpm');let sx=0,sb=0,drag=false,down=false;
 v.addEventListener('pointerdown',e=>{down=true;drag=false;sx=e.clientX;sb=M.bpm;v.setPointerCapture(e.pointerId)});
 v.addEventListener('pointermove',e=>{if(!down)return;const dx=e.clientX-sx;if(!drag&&Math.abs(dx)>6){drag=true;v.classList.add('scrub')}
  if(drag)setBpm(Math.round(sb+dx/6))});
 v.addEventListener('pointerup',()=>{down=false;v.classList.remove('scrub');if(!drag)edit()});
 v.addEventListener('pointercancel',()=>{down=false;v.classList.remove('scrub')});
 v.addEventListener('keydown',e=>{const d={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:5,PageDown:-5}[e.key];
  if(d){e.preventDefault();e.stopPropagation();setBpm(M.bpm+d)}else if(e.key==='Enter'){e.preventDefault();edit()}});
 function edit(){inp.value=fmt(M.bpm);v.hidden=true;inp.hidden=false;inp.focus();inp.select()}
 const done=()=>{const x=parseFloat(inp.value);if(isFinite(x))setBpm(x);inp.hidden=true;v.hidden=false};
 inp.addEventListener('blur',done);inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();inp.blur();v.focus()}if(e.key==='Escape'){inp.value=fmt(M.bpm);inp.blur();v.focus()}})})();

/* smart tap tempo: the last 3 to 8 taps, outliers dropped, starts afresh after a pause */
const tapsT=[];let tapAvg=0,tapRT=0;
function tapTempo(ms){
 const last=tapsT[tapsT.length-1];
 if(last!=null&&ms-last>Math.max(2000,(tapAvg||0)*2.5)){tapsT.length=0;tapAvg=0}
 if(last!=null&&ms-last<60)return;
 tapsT.push(ms);if(tapsT.length>8)tapsT.shift();
 let label='tap '+tapsT.length;
 if(tapsT.length>=3){
  const iv=tapsT.slice(1).map((t,i)=>t-tapsT[i]),srt=[...iv].sort((a,b)=>a-b),med=srt[srt.length>>1];
  const keep=iv.filter(x=>Math.abs(x-med)<=med*.25);
  if(keep.length>=2){tapAvg=keep.reduce((a,b)=>a+b,0)/keep.length;setBpm(60000/tapAvg);label=fmt(M.bpm)}}
 $('mTapN').textContent=label;
 clearTimeout(tapRT);tapRT=setTimeout(()=>{$('mTapN').textContent='tempo'},2600)}
$('mTapT').addEventListener('pointerdown',e=>{e.preventDefault();tapTempo(e.timeStamp)});
$('mTapT').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)tapTempo(e.timeStamp)}});
$('sgTap').addEventListener('pointerdown',e=>{e.preventDefault();tapTempo(e.timeStamp)});

/* ---------- beat display ---------- */
$('mTour').onclick=()=>{closeLayer(true);window.TritoneTour()};
segBind('mView',v=>{M.view=v;save();showView()});
function showView(){const v=M.view;$('mVis').dataset.view=v;$('vBars').hidden=v!=='bars';$('vRing').style.display=v==='ring'?'':'none';$('vPend').hidden=v!=='pend';segSet('mView',v);
 root.classList.toggle('bcol',M.barCol);$('mBarC').checked=M.barCol;segSet('mBarS',M.bar);
 const b=$('mBar'),p=M.bar==='pend';b.classList.toggle('pend',p);b.setAttribute('aria-label',`Beat bar: ${p?'pendulum':'flash'}. Tap to change.`)}
segBind('mBarS',v=>{M.bar=v;save();showView()});
$('mBarC').addEventListener('change',e=>{M.barCol=e.target.checked;save();showView()});
$('mBar').onclick=()=>{M.bar=M.bar==='pend'?'flash':'pend';save();showView()};
function cellsHTML(withOrbs){
 const gs=new Set(groupStarts()),k=M.sub*M.subIn;
 return M.acc.map((a,i)=>`<button class="mcell${gs.has(i)&&i?' gs':''}" data-i="${i}" data-l="${a}" aria-label="Beat ${i+1}: ${LVN[a]}"><i><u></u><u></u><u></u></i>${withOrbs&&k>1?`<span class="orbs">${'<em></em>'.repeat(Math.min(k,16))}</span>`:''}<span class="cn">${i+1}</span></button>`).join('')}
function buildCells(){
 $('mCells').innerHTML=cellsHTML(true);$('mCellsP').innerHTML=cellsHTML(false);
 const sig=M.num+'/'+M.den+(M.groups.length>1&&M.groups.length<M.num?' · '+M.groups.join('+'):'');
 buildPolyRows();buildRing()}
/* accent → silent → ghost → normal → accent */
function cycleAcc(i){M.acc[i]=({3:0,0:1,1:2,2:3})[M.acc[i]]??2;save();status(`Beat ${i+1}: ${['Silent, off','Ghost, soft','Normal','Accent, loud'][M.acc[i]]}`);
 root.querySelectorAll(`.mcell[data-i="${i}"]`).forEach(b=>{b.dataset.l=M.acc[i];b.setAttribute('aria-label',`Beat ${i+1}: ${LVN[M.acc[i]]}`)});buildRing()}
root.addEventListener('click',e=>{const b=e.target.closest('.mcell');if(b)cycleAcc(+b.dataset.i)});
function buildPolyRows(){
 $('mPolys').innerHTML=M.poly.map((v,i)=>v.on?`<div class="mprow" data-v="${i}" aria-label="Voice ${i+2}: ${v.n} per bar"><div class="mdots">${Array.from({length:v.n},(_,m)=>`<i style="left:${m/v.n*100}%"></i>`).join('')}</div></div>`:'').join('')}
/* ring: the bar as a circle, beats as arcs (thickness = accent), subdivisions as ticks, poly voices inside */
const arc=(r,a0,a1)=>{const p=a=>[r*Math.sin(a),-r*Math.cos(a)].map(x=>x.toFixed(2)).join(' ');return`M${p(a0)}A${r} ${r} 0 ${a1-a0>Math.PI?1:0} 1 ${p(a1)}`};
function buildRing(){
 const n=M.num,gs=new Set(groupStarts()),k=M.sub*M.subIn,step=2*Math.PI/n,R=100;
 let h='';
 for(let i=0;i<n;i++){const gap=(gs.has(i)&&M.groups.length<n?.09:.035)*Math.min(1,8/n)+.01,a0=i*step+gap,a1=(i+1)*step-.02;
  h+=`<g class="rseg" data-i="${i}" data-l="${M.acc[i]}" role="button" tabindex="0" aria-label="Beat ${i+1}: ${LVN[M.acc[i]]}"><path class="rhit" d="${arc(R,a0,a1)}"/><path class="rarc" d="${arc(R,a0,a1)}"/></g>`;
  if(k>1)for(let j=1;j<k;j++){const a=(i+j/k)*step,c=Math.sin(a),s=-Math.cos(a);h+=`<path class="rtick" data-p="${i}" data-j="${j}" d="M${(84*c).toFixed(2)} ${(84*s).toFixed(2)}L${(78*c).toFixed(2)} ${(78*s).toFixed(2)}"/>`}}
 M.poly.forEach((v,i)=>{if(!v.on)return;const r=66-i*14;h+=`<circle class="rpc" r="${r}"/>`;
  for(let m=0;m<v.n;m++){const a=m/v.n*2*Math.PI;h+=`<rect class="rpd" data-v="${i}" data-m="${m}" x="${(r*Math.sin(a)-4).toFixed(2)}" y="${(-r*Math.cos(a)-4).toFixed(2)}" width="8" height="8"/>`}});
 h+=`<path class="rhand" id="rHand" d="M0 -44V-114"/><text class="rnum" id="rNum" y="13" text-anchor="middle"></text>`;
 $('vRing').innerHTML=h}
$('vRing').addEventListener('click',e=>{const g=e.target.closest('.rseg');if(g)cycleAcc(+g.dataset.i)});
$('vRing').addEventListener('keydown',e=>{const g=e.target.closest('.rseg');if(g&&(e.key==='Enter'||e.key===' ')){e.preventDefault();cycleAcc(+g.dataset.i);$('vRing').querySelector(`.rseg[data-i="${g.dataset.i}"]`).focus()}});

/* ---------- meter ---------- */
function setMeter(n,d){M.num=clamp(n,1,32);M.den=d;M.groups=null;M.acc=null;fixMeter();save();refresh();buildCells();$('mGrpIn').value='';readGroups()}
$('mNumDn').onclick=()=>setMeter(M.num-1,M.den);$('mNumUp').onclick=()=>setMeter(M.num+1,M.den);
$('mNum').addEventListener('change',e=>setMeter(Math.round(+e.target.value)||M.num,M.den));
$('mDen').addEventListener('change',e=>setMeter(M.num,+e.target.value));
$('mPresets').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const[n,d]=b.dataset.sig.split('/').map(Number);setMeter(n,d)});
function setGroups(g){M.groups=g;M.acc=defAcc(M.num,g);save();refresh();buildCells()}
$('mGroups').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;$('mGrpIn').value='';setGroups(b.dataset.g.split('+').map(Number));readGroups()});
/* your own grouping: applied as soon as it adds up; "322" is read as 3+2+2 */
function readGroups(done){
 const inp=$('mGrpIn'),t=inp.value.trim(),sum=a=>a.reduce((x,y)=>x+y,0);
 let g=(t.match(/\d+/g)||[]).map(Number);
 if(g.length===1&&g[0]!==M.num&&sum([...t.replace(/\D/g,'')].map(Number))===M.num)g=[...t.replace(/\D/g,'')].map(Number);
 const ok=g.length>0&&g.every(x=>x>=1)&&sum(g)===M.num,bad=!ok&&t!==''&&(done||sum(g)>M.num);
 if(ok&&g.join('+')!==M.groups.join('+'))setGroups(g);
 bad?inp.setAttribute('aria-invalid','true'):inp.removeAttribute('aria-invalid');
 $('mGrpNote').textContent=ok?'Using '+g.join('+')+'.':bad?(g.includes(0)?'Each group needs at least 1 beat.':`That adds up to ${sum(g)}. It needs to be ${M.num}.`):`The groups need to add up to ${M.num}.`}
$('mGrpIn').addEventListener('input',()=>readGroups(false));
$('mGrpIn').addEventListener('change',()=>readGroups(true));
$('mAccReset').onclick=()=>{M.acc=defAcc(M.num,M.groups);save();buildCells()};
function updMod(){const f=nv($('modFrom').value),t=nv($('modTo').value),nb=M.bpm*t/f;
 $('modRes').textContent=nb>=BPM_MIN&&nb<=BPM_MAX?fmt(nb)+' BPM':'out of range';return nb}
$('modFrom').addEventListener('change',e=>{M.mod.from=e.target.value;save();updMod()});
$('modTo').addEventListener('change',e=>{M.mod.to=e.target.value;save();updMod()});
$('modApply').onclick=()=>{const nb=updMod();if(nb>=BPM_MIN&&nb<=BPM_MAX){setBpm(nb);status('Tempo is now '+fmt(nb)+' BPM.')}};

/* ---------- rhythm ---------- */
segBind('mSub',v=>{M.sub=+v;M.feel=[];fixMeter();save();refresh();buildCells()});
segBind('mSubIn',v=>{M.subIn=+v;M.feel=[];fixMeter();save();refresh();buildCells()});
sliderBind('mSwing',()=>M.swing,v=>M.swing=v,v=>fmt(v)+'%');
const fmtMs=v=>(v>0?'+':v<0?'−':'')+Math.abs(Math.round(v));
function buildFeel(){
 const k=M.sub*M.subIn,names=k===2?['1','&']:k===3?['1','trip','let']:k===4?['1','e','&','a']:Array.from({length:k},(_,j)=>String(j+1));
 $('mFeel').innerHTML=k<2?'<p class="mnote">Turn on a subdivision to nudge its positions.</p>':names.map((n,j)=>`<label class="mfr"><span>${n}</span><input type="range" min="-30" max="30" step="1" value="${M.feel[j]||0}" data-j="${j}" aria-label="Offset for position ${n}, in milliseconds"><b>${fmtMs(M.feel[j]||0)}</b></label>`).join('')}
$('mFeel').addEventListener('input',e=>{const j=+e.target.dataset.j;if(isNaN(j))return;M.feel[j]=+e.target.value;e.target.nextElementSibling.textContent=fmtMs(M.feel[j]);save()});
function buildPolyEd(){
 $('mPolyEd').innerHTML=M.poly.map((v,i)=>`<div class="mpoly${v.on?' on':''}" data-i="${i}">
  <label class="mchk"><input type="checkbox" data-k="on"${v.on?' checked':''}><span>Voice ${i+2}</span></label>
  <div class="mpo"><div class="stp2"><button data-k="dn" aria-label="Fewer hits for voice ${i+2}">${MINUS}</button><input type="number" min="1" max="16" value="${v.n}" data-k="n" aria-label="Hits per bar for voice ${i+2}"><button data-k="up" aria-label="More hits for voice ${i+2}">${PLUS}</button></div>
  <span class="mk">per bar</span>${seg('pP'+i,[[0,'High'],[1,'Mid'],[2,'Low']],v.pitch,'Pitch of voice '+(i+2))}</div></div>`).join('');
 M.poly.forEach((v,i)=>segBind('pP'+i,x=>{v.pitch=+x;save()}))}
$('mPolyEd').addEventListener('change',e=>{const r=e.target.closest('.mpoly');if(!r)return;const v=M.poly[+r.dataset.i];
 if(e.target.dataset.k==='on'){v.on=e.target.checked;r.classList.toggle('on',v.on)}if(e.target.dataset.k==='n'){v.n=clamp(Math.round(+e.target.value)||v.n,1,16);e.target.value=v.n}save();refresh();buildCells();buildMix()});
$('mPolyEd').addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(!b)return;const r=b.closest('.mpoly'),v=M.poly[+r.dataset.i];
 v.n=clamp(v.n+(b.dataset.k==='up'?1:-1),1,16);r.querySelector('input[data-k=n]').value=v.n;save();refresh();buildCells()});

/* ---------- sound & mixer ---------- */
function soundOptions(withPack){
 return(withPack?'<option value="pack">Main sound</option>':'')+SOUNDS.map(([v,n])=>`<option value="${v}">${n}</option>`).join('')+
  [...user].map(([id,u])=>`<option value="${id}">${esc(u.name)}</option>`).join('')}
function buildSoundSelects(){
 $('mSnd').innerHTML=soundOptions(false);$('mSnd').value=M.snd;if($('mSnd').value!==M.snd){M.snd='wood';$('mSnd').value='wood'}
 buildMix()}
const panTxt=p=>Math.abs(p)<.03?'C':(p<0?'L':'R')+Math.round(Math.abs(p)*100);
const pitTxt=p=>(p>0?'+':p<0?'−':'')+Math.abs(p)+' st';
const mixSum=c=>{const x=M.mix[c];return sndName(x.snd)+' · '+panTxt(x.p)+(x.pitch?' · '+pitTxt(x.pitch):'')};
/* one compact row per channel: name (opens sound, pan and pitch), level, mute, solo. Voices that are off stay out. */
function buildMix(){
 const vis=CH.filter(c=>c[0]!=='p'||M.poly[+c[1]-1].on),open=new Set([...$('mMix').querySelectorAll('.mxn[aria-expanded=true]')].map(b=>b.closest('.mxr').dataset.c));
 $('mMix').innerHTML=vis.map(c=>{const x=M.mix[c],o=open.has(c);x.pitch=x.pitch||0;
  return`<div class="mxr" data-c="${c}"><div class="mxh"><button class="mxn" aria-expanded="${o}" aria-controls="mxd-${c}"><b>${CHN[c]}</b><span class="mxs">${esc(mixSum(c))}</span></button>
   <button class="mms" data-k="m" aria-pressed="${x.m}" aria-label="Mute ${CHN[c]}">M</button><button class="mms" data-k="s" aria-pressed="${x.s}" aria-label="Solo ${CHN[c]}">S</button></div>
   <label class="mxl"><input type="range" min="0" max="1" step="0.01" value="${x.v}" data-k="v" aria-label="Level for ${CHN[c]}"><b>${Math.round(x.v*100)}%</b></label>
   <div class="mxd" id="mxd-${c}"${o?'':' hidden'}><select class="sel" data-k="snd" aria-label="Sound for ${CHN[c]}">${soundOptions(c[0]!=='p')}</select>
   <label class="mfader"><span class="mrl"><span class="mk">Pan</span><b>${panTxt(x.p)}</b></span><input type="range" min="-1" max="1" step="0.05" value="${x.p}" data-k="p" aria-label="Pan for ${CHN[c]}"></label>
   <label class="mfader"><span class="mrl"><span class="mk">Pitch</span><b>${pitTxt(x.pitch)}</b></span><input type="range" min="-12" max="12" step="1" value="${x.pitch}" data-k="pitch" aria-label="Pitch for ${CHN[c]}, in semitones"></label></div></div>`}).join('');
 $('mMixNote').textContent=vis.length<CH.length?'Polyrhythm voices show here when on.':'';
 $('mMix').querySelectorAll('select').forEach(sl=>{const c=sl.closest('.mxr').dataset.c;sl.value=M.mix[c].snd;if(sl.value!==M.mix[c].snd){M.mix[c].snd=c[0]==='p'?'cow':'pack';sl.value=M.mix[c].snd}})}
$('mMix').addEventListener('input',e=>{const r=e.target.closest('.mxr'),k=e.target.dataset.k;if(!r||!['v','p','pitch'].includes(k))return;const c=r.dataset.c,x=M.mix[c];
 x[k]=+e.target.value;e.target.closest('label').querySelector('b').textContent=k==='v'?Math.round(x.v*100)+'%':k==='p'?panTxt(x.p):pitTxt(x.pitch);r.querySelector('.mxs').textContent=mixSum(c);applyMix();save()});
$('mMix').addEventListener('change',e=>{const r=e.target.closest('.mxr');if(!r||e.target.dataset.k!=='snd')return;M.mix[r.dataset.c].snd=e.target.value;r.querySelector('.mxs').textContent=mixSum(r.dataset.c);save();refresh()});
$('mMix').addEventListener('click',e=>{
 const n=e.target.closest('.mxn');if(n){const d=$(n.getAttribute('aria-controls')),o=d.hidden;d.hidden=!o;n.setAttribute('aria-expanded',o);return}
 const b=e.target.closest('.mms');if(!b)return;const x=M.mix[b.closest('.mxr').dataset.c];x[b.dataset.k]=!x[b.dataset.k];b.setAttribute('aria-pressed',x[b.dataset.k]);applyMix();save();refresh()});
$('mSnd').addEventListener('change',e=>{M.snd=e.target.value;save();refresh()});
segBind('mCount',v=>{M.count=v;save()});
sliderBind('mMaster',()=>M.master,v=>{M.master=v;applyMix()},v=>Math.round(v*100)+'%');
$('mFile').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)importFile(f)});
function renderUserList(){$('mUser').innerHTML=[...user].map(([id,u])=>`<li><span>${esc(u.name)}</span><button class="mbtn ghost" data-del="${id}">Remove</button></li>`).join('')||'<li class="mnote">None yet.</li>'}
$('mUser').addEventListener('click',e=>{const b=e.target.closest('[data-del]');if(b)removeUser(b.dataset.del)});

/* ---------- practice ---------- */
segBind('mTr',v=>{M.tr.mode=v;save();refresh()});
numBind('trStart',v=>M.tr.start=v,10,1200);numBind('trTarget',v=>M.tr.target=v,10,1200);
numBind('trStep',v=>{M.tr.step=v;$('trStep2').value=v},1,100);numBind('trStep2',v=>{M.tr.step=v;$('trStep').value=v},1,100);
numBind('trEvery',v=>M.tr.every=v,1,999);numBind('trRamp',v=>M.tr.ramp=v,1,999);numBind('trMins',v=>M.tr.mins=v,1,240);numBind('trHold',v=>M.tr.hold=v,0,999);
segBind('trUnit',v=>{M.tr.unit=v;save();refresh()});segBind('trCurve',v=>{M.tr.curve=v;save()});
$('trSmooth').addEventListener('change',e=>{M.tr.smooth=e.target.checked;save()});
$('trPyr').addEventListener('change',e=>{M.tr.pyr=e.target.checked;save();refresh()});
segBind('mGap',v=>{M.gap.mode=v;save();refresh()});
numBind('gOn',v=>M.gap.on=v,1,64);numBind('gOff',v=>M.gap.off=v,0,64);
sliderBind('gProb',()=>M.gap.prob,v=>M.gap.prob=v,v=>v+'%');
numBind('gEvery',v=>M.gap.every=v,1,256);numBind('gMax',v=>M.gap.max=v,1,16);segBind('gPer',v=>{M.gap.per=v;save()});
$('dOn').addEventListener('change',e=>{M.drift.on=e.target.checked;save();refresh()});
sliderBind('dAmt',()=>M.drift.amt,v=>M.drift.amt=v,v=>'±'+fmt(v)+' BPM');
numBind('dPer',v=>M.drift.period=v,1,256);segBind('dKind',v=>{M.drift.kind=v;save()});
segBind('mDisp',v=>{M.disp=+v;save();refresh()});
$('mAnd24').onclick=()=>{M.num=4;M.den=4;M.groups=null;M.acc=null;fixMeter();M.acc=[0,2,0,2];M.disp=.5;save();buildCells();refresh();$('mGrpIn').value='';readGroups();status('Clicks now land on the “and” of 2 and 4. Count the beat yourself.')};
segBind('aSrc',async v=>{M.tap.src=v;save();if(v==='mic'){if(!(await micStart())){M.tap.src='touch';segSet('aSrc','touch')}}else micStop();refresh()});
segBind('aGrid',v=>{M.tap.grid=v;save()});
$('mTap').addEventListener('pointerdown',e=>{e.preventDefault();if(!ctx||!T){status('Start the metronome, then tap along.');return}onTap(evTime(e))});
$('aReset').onclick=()=>{taps.length=0;showTaps()};
function stats(){const n=taps.length;if(!n)return null;const mean=taps.reduce((a,b)=>a+b,0)/n;const sd=Math.sqrt(taps.reduce((a,b)=>a+(b-mean)**2,0)/n);return{n,mean,sd,score:Math.round(100*Math.exp(-sd/40))}}
const msTxt=v=>(v>0?'+':v<0?'−':'')+Math.abs(Math.round(v))+' ms';
function showTaps(last){
 const s=stats();
 $('aLast').textContent=last==null?'–':msTxt(last)+(Math.abs(last)<3?'':last<0?' early':' late');
 $('aMean').textContent=s?msTxt(s.mean):'–';
 $('aTend').textContent=!s||s.n<4?'Average':Math.abs(s.mean)<4?'Centred':s.mean<0?'Rushing':'Dragging';
 $('aSd').textContent=s&&s.n>1?Math.round(s.sd)+' ms':'–';
 $('aScore').textContent=s&&s.n>=4?s.score:'–';
 drawHist()}
function drawHist(){
 const c=$('aHist'),r=c.getBoundingClientRect();if(!r.width)return;const d=devicePixelRatio||1;c.width=Math.round(r.width*d);c.height=Math.round(r.height*d);
 const x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);const w=r.width,h=r.height,B=24,bins=new Array(B).fill(0);
 for(const t of taps){const i=Math.floor((clamp(t,-59.99,59.99)+60)/5);bins[i]++}
 const mx=Math.max(1,...bins),cs=getComputedStyle(c);
 x.fillStyle=cs.getPropertyValue('--pink').trim()||'#ff48b0';x.fillRect(w/2-1,0,2,h);
 x.fillStyle=cs.getPropertyValue('--ink').trim()||'#1d1d4f';
 bins.forEach((b,i)=>{if(!b)return;const bh=b/mx*(h-6);x.fillRect(i*w/B+1,h-bh,w/B-2,bh)})}
function finishTaps(msg){const s=stats();if(s&&s.n>=4)status((msg?msg+' ':'')+`Session: ${s.n} hits, average ${msTxt(s.mean)}, spread ${Math.round(s.sd)} ms, consistency ${s.score}.`)}
segBind('mCin',v=>{M.cin=+v;save()});segBind('mStop',v=>{M.stop=v;save();refresh()});
numBind('mStopBars',v=>M.stopBars=v,1,9999);numBind('mStopMins',v=>M.stopMins=v,1,600);

/* ---------- settings: latency, flash, vibration, screen, keys ---------- */
function showLat(){$('mLat').value=M.lat;$('mLatV').textContent=(M.lat>0?'+':'')+M.lat+' ms';$('mMicLatV').textContent=M.micLat==null?'not measured':M.micLat+' ms'}
$('mLat').addEventListener('input',e=>{M.lat=+e.target.value;save();showLat()});
$('mCalT').onclick=calibrateTap;$('mCalM').onclick=calibrateMic;
$('mCalPad').addEventListener('pointerdown',e=>{e.preventDefault();if(T&&T.calib)onTap(evTime(e))});
segBind('fWhich',v=>{M.flash.which=v;save()});
sliderBind('fAmt',()=>M.flash.amt,v=>M.flash.amt=v,v=>Math.round(v*100)+'%');
/* the iPhone app offers its own vibration and light (TritoneApp.swift); Safari has neither */
const app=window.TerzoNative||{},tell=m=>{try{webkit.messageHandlers.terzo.postMessage(m)}catch(e){}};
const touch=matchMedia('(any-pointer:coarse)').matches,canVib=!!app.haptic||('vibrate'in navigator&&touch);
const buzz=ms=>app.haptic?tell({vibrate:Math.round(ms)}):canVib&&navigator.vibrate(Math.round(ms));
sliderBind('hAmt',()=>M.hap.amt,v=>M.hap.amt=v,v=>fmt(v*100)+'%');
$('hSubs').addEventListener('change',e=>{M.hap.subs=e.target.checked;save()});
/* the light: straight from the iPhone app, or in a browser through the camera, if both allow it */
let torch=null;
const canLight=!!app.torch||!!(!window.TerzoNative&&touch&&navigator.mediaDevices&&navigator.mediaDevices.getSupportedConstraints&&navigator.mediaDevices.getSupportedConstraints().torch);
if(!app.torch)M.torch=false;/* a browser needs the camera asked for again each visit */
async function torchOn(on){
 if(app.torch)return true;
 if(!on){if(torch){torch.getTracks().forEach(t=>t.stop());torch=null}return true}
 try{const st=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});const tr=st.getVideoTracks()[0];
  const cap=tr.getCapabilities?tr.getCapabilities():{};if(!cap.torch){st.getTracks().forEach(t=>t.stop());$('sigN').textContent='This browser cannot use the light.';return false}
  torch=st;return true}catch(e){$('sigN').textContent='The light needs the camera, which is blocked or busy.';return false}}
const torchPulse=()=>{if(app.torch)return tell({light:70});if(!torch)return;const tr=torch.getVideoTracks()[0];tr.applyConstraints({advanced:[{torch:true}]}).catch(()=>{});setTimeout(()=>tr.applyConstraints({advanced:[{torch:false}]}).catch(()=>{}),70)};
/* how the beat reaches you, in any mix: the keys at the top of Settings */
const SIG={
 bSound:[()=>M.sound,on=>{M.sound=on}],
 bScreen:[()=>M.flash.on,on=>{M.flash.on=on}],
 bLight:[()=>M.torch,async on=>{if(await torchOn(on))M.torch=on}],
 bVib:[()=>M.hap.on&&canVib,on=>{M.hap.on=on;if(on)buzz(40)}]};
for(const id in SIG)$(id).onclick=async()=>{$('sigN').textContent='';await SIG[id][1](!SIG[id][0]());save();refresh()};
$('bLight').hidden=!canLight;$('bVib').hidden=!canVib;
/* never more than three flashes a second: above 180 beats a minute only the downbeat flashes */
let flashAt=-1e9;
function mayFlash(v){const now=performance.now();if(v.pulse!==0&&(M.flash.which!=='all'||v.pd<1/3)||now-flashAt<330)return false;flashAt=now;return true}
$('mWake').addEventListener('change',e=>{M.wake=e.target.checked;save();if(T)wake(M.wake);if(!M.wake&&!stageOn)wake(false)});

let learn=null; /* {act, kind:'key'|'midi'} */
function renderKeys(){
 $('mKeys').innerHTML=ACTIONS.map(([a,n])=>{const lk=learn&&learn.act===a,kw=lk&&learn.kind==='key',mw=lk&&learn.kind==='midi';
  return`<div class="mkey"><span>${n}</span><button class="kchip${kw?' wait':''}" data-learn="${a}" aria-label="${n}: ${esc(keyName(M.keys[a]))}. Change">${kw?'Press…':esc(keyName(M.keys[a]))}</button>${M.midi.on?`<button class="kchip${mw?' wait':''}" data-midi="${a}" aria-label="MIDI control for ${n}">${mw?'Play…':M.midi.map[a]?esc(M.midi.map[a]):'MIDI'}</button>`:''}</div>`}).join('');
 $('kSum').textContent=['toggle','tap','fill','stage'].map(a=>keyName(M.keys[a])).join(' · ')}
$('mKeys').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 learn={act:b.dataset.learn||b.dataset.midi,kind:b.dataset.learn?'key':'midi'};renderKeys()});
let midiAcc=null;
$('midiOn').addEventListener('change',async e=>{
 if(e.target.checked){if(!navigator.requestMIDIAccess){$('midiN').textContent='(not in this browser)';e.target.checked=false;return}
  try{midiAcc=await navigator.requestMIDIAccess();const hook=()=>{for(const i of midiAcc.inputs.values())i.onmidimessage=onMidi;$('midiN').textContent='('+midiAcc.inputs.size+' connected)'};hook();midiAcc.onstatechange=hook}
  catch(x){$('midiN').textContent='(blocked)';e.target.checked=false;return}}
 else if(midiAcc){for(const i of midiAcc.inputs.values())i.onmidimessage=null;$('midiN').textContent=''}
 M.midi.on=e.target.checked;save();renderKeys()});
function onMidi(ev){const[st,d1,d2]=ev.data,type=st&0xf0;let id=null;
 if(type===0x90&&d2>0)id='Note '+d1;else if(type===0xB0&&d2>=64)id='CC '+d1;if(!id)return;
 if(learn&&learn.kind==='midi'){M.midi.map[learn.act]=id;learn=null;save();renderKeys();return}
 const a=Object.keys(M.midi.map).find(k=>M.midi.map[k]===id);if(a)act(a,performance.now())}

function act(a,ts){
 if(a==='toggle')togglePlay();
 else if(a==='tap')tapTempo(ts);
 else if(a==='up1'||a==='down1'||a==='up5'||a==='down5')setBpm(M.bpm+({up1:1,down1:-1,up5:5,down5:-5})[a]);
 else if(a==='fill'){if(T&&!T.calib){T.fillReq=true;status('Fill on the next bar.')}}
 else if(a==='stage')stageOn?stageExit():stageEnter()}
addEventListener('keydown',e=>{
 if(learn&&learn.kind==='key'){e.preventDefault();e.stopPropagation();if(e.key!=='Escape'){for(const k in M.keys)if(M.keys[k]===e.code)M.keys[k]='';M.keys[learn.act]=e.code;save()}learn=null;renderKeys();return}
 if(root.offsetParent===null&&!stageOn)return;
 if(e.key==='Escape'){if(stageOn&&!locked)stageExit();else if(openL)closeLayer();return}
 const tg=e.target;if(tg.matches('input,select,textarea,[role=tab],[role=spinbutton]')||e.ctrlKey||e.metaKey||e.altKey)return;
 const a=Object.keys(M.keys).find(k=>M.keys[k]&&M.keys[k]===e.code);if(!a)return;
 if(a==='toggle'&&!stageOn&&tg.matches('button,summary,[role=button]'))return;
 if(e.repeat&&!['up1','down1','up5','down5'].includes(a))return;
 e.preventDefault();
 if(a==='toggle'&&T&&(accVisible()||T.calib)){onTap(evTime(e));return}
 act(a,e.timeStamp)},true);

/* ---------- stage mode ---------- */
let locked=false,holdT=0;
async function stageEnter(){
 closeLayer(true);stageOn=true;$('mStage').hidden=false;$('sgVis').append($('mVisBody'),$('mBar'));
 document.documentElement.classList.add('stage-on');
 try{if(document.documentElement.requestFullscreen&&!document.fullscreenElement)await document.documentElement.requestFullscreen({navigationUI:'hide'})}catch(e){}
 wake(true);setLock(false);$('sgPlay').focus();refresh()}
function stageExit(){
 stageOn=false;setLock(false);$('mStage').hidden=true;$('mVis').append($('mVisBody'),$('mBar'));
 document.documentElement.classList.remove('stage-on');
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
 if(!(T&&M.wake))wake(false);$('mStageBtn').focus();refresh()}
function setLock(on){locked=on;$('sgShield').hidden=!on;$('mStage').classList.toggle('locked',on);
 $('sgLock').innerHTML=ico(on?'unlock':'lock')+`<span>${on?'Hold to unlock':'Lock'}</span>`;$('sgLock').setAttribute('aria-label',on?'Press and hold to unlock':'Lock the screen')}
$('mStageBtn').onclick=stageEnter;$('sgExit').onclick=stageExit;
$('sgLock').addEventListener('pointerdown',e=>{if(!locked){setLock(true);return}
 $('sgLock').classList.add('holding');holdT=setTimeout(()=>{$('sgLock').classList.remove('holding');setLock(false)},900)});
['pointerup','pointercancel','pointerleave'].forEach(t=>$('sgLock').addEventListener(t,()=>{clearTimeout(holdT);$('sgLock').classList.remove('holding')}));
$('sgLock').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setLock(!locked)}});
$('sgShield').addEventListener('pointerdown',e=>{e.preventDefault();status('Locked. Press and hold the lock to unlock.')});
$('sgPlay').onclick=()=>togglePlay();
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&stageOn&&!locked){/* left full screen with the system gesture: stay in stage, just not full screen */}});

/* ---------- play ---------- */
function togglePlay(){if(T)stop();else{status('');taps.length=0;showTaps();start()}}
const qN=$('qMetN');/* the small play button on the tuner tab */
function setPlaying(on){
 for(const id of['mPlay','sgPlay']){const b=$(id);b.innerHTML=(on?STOP:PLAY)+`<span>${on?'Stop':'Play'}</span>`;b.setAttribute('aria-label',on?'Stop metronome':'Start metronome');b.classList.toggle('on',on)}
 if(!on){root.querySelectorAll('.now').forEach(c=>c.classList.remove('now'));barNote='';lastBeat=null;beatN=0;delete $('mBar').dataset.l;showTempo();pose()}
 const q=$('qMet');q.innerHTML=on?STOP:PLAY;q.append(qN);q.setAttribute('aria-pressed',on);q.classList.remove('now')}
$('mPlay').onclick=togglePlay;$('qMet').onclick=togglePlay;

/* ---------- summaries and conditional fields ---------- */
function refresh(){
 fixMeter();
 $('mNum').value=M.num;$('mDen').value=M.den;
 const comps=M.num<=16?compositions(M.num).filter(g=>g.length>1):[];
 const opts=[Array(M.num).fill(1),...comps.slice(0,12)];
 const cur=M.groups.join('+');if(!opts.some(g=>g.join('+')===cur))opts.push(M.groups);
 $('mGroups').innerHTML=opts.map(g=>{const k=g.join('+');return`<button data-g="${k}" aria-pressed="${k===cur}">${g.length===M.num?'Every beat':k}</button>`}).join('');
 $('qMeter').textContent=M.num+'/'+M.den;/* the bars show the grouping */
 const k=M.sub*M.subIn;
 segSet('mSub',M.sub);segSet('mSubIn',M.subIn);
 $('mSwing').value=M.swing;$('mSwingV').textContent=fmt(M.swing)+'%';
 $('rSubMore').hidden=k<2;$('rSwing').hidden=k%2!==0;$('rSwingNote').hidden=k%2===0;
 $('qSub').textContent=k>1?(subName(M.sub)+(M.subIn>1?' ×'+M.subIn:'')):'Off';
 buildFeel();
 const on=M.poly.filter(v=>v.on).map(v=>v.n);
 $('mCountRow').hidden=!CH.some(c=>sndOf(c)==='voice');
 const tr=M.tr;segSet('mTr',tr.mode);
 root.querySelectorAll('[data-tr]').forEach(el=>el.hidden=tr.mode==='off'||!el.dataset.tr.split(' ').includes(tr.mode));
 $('trHoldF').hidden=tr.mode==='off'||!tr.pyr;
 $('trHoldU').textContent=tr.mode==='session'||(tr.mode==='steps'&&tr.unit==='seconds')?'seconds':'bars';
 $('trSmooth').checked=tr.smooth;$('trPyr').checked=tr.pyr;
 $('trNote').textContent=tr.mode==='off'?'':`From ${fmt(tr.start)} to ${fmt(tr.target)} BPM`+(tr.pyr?', then back down.':'.');
 segSet('mGap',M.gap.mode);root.querySelectorAll('[data-gap]').forEach(el=>el.hidden=!el.dataset.gap.split(' ').includes(M.gap.mode));
 $('dOn').checked=M.drift.on;segSet('mDisp',M.disp);
 segSet('aSrc',M.tap.src);segSet('aGrid',M.tap.grid);$('aMicNote').hidden=M.tap.src!=='mic';
 segSet('mCin',M.cin);segSet('mStop',M.stop);root.querySelectorAll('[data-stop]').forEach(el=>el.hidden=el.dataset.stop!==M.stop);
 for(const id in SIG)$(id).setAttribute('aria-pressed',!!SIG[id][0]());
 $('fOpts').hidden=!M.flash.on&&!M.torch;$('fAmt').closest('label').hidden=!M.flash.on;$('hOpts').hidden=!(M.hap.on&&canVib);
 $('hSubs').checked=M.hap.subs;$('mWake').checked=M.wake;$('midiOn').checked=!!midiAcc&&M.midi.on;
 $('modFrom').value=M.mod.from;$('modTo').value=M.mod.to;
 /* Settings says what is on in each sheet, and the main screen says so too, so nothing changes the beat unseen */
 const feel=[k%2===0&&M.swing!==50&&'Swing '+fmt(M.swing)+'%',on.length&&[...on,M.num].sort((a,b)=>a-b).join(':')].filter(Boolean),
  prac=[tr.mode!=='off'&&'Speed trainer',M.gap.mode!=='off'&&'Silent bars',M.drift.on&&'Drift',M.disp&&'Shifted click',M.stop!=='off'&&'Auto-stop'].filter(Boolean),
  mute=M.sound&&CH.some(c=>M.mix[c].m||M.mix[c].s);
 $('oFeel').textContent=feel.join(' · ')||'Off';$('oPrac').textContent=prac.join(' · ')||'Off';$('oSnd').textContent=sndName(M.snd);
 const all=[...feel,...prac,mute&&'Some sounds muted'].filter(Boolean);$('mOn').textContent=[!M.sound&&'Sound off',all.length&&'On: '+all.join(' · ')].filter(Boolean).join(' · ');$('mOn').hidden=!$('mOn').textContent;
 showTempo()}

/* ---------- display, timed to what you hear ---------- */
let lastBeat=null,beatN=0;
function frame(){
 requestAnimationFrame(frame);
 if(!ctx)return;
 if(T){
  const now=heardNow()-userLat();
  while(T.vis.length&&T.vis[0].t<=now){const v=T.vis.shift();if(v.t<now-.25)continue;show(v)}
 }
 if(stageOn||root.offsetParent!==null)pose()}
/* continuous parts: the ring's hand and the pendulum */
function pose(){
 let ph=0,pulse=0,num=M.num,sign=1;
 if(T&&lastBeat){const now=heardNow()-userLat();ph=clamp((now-lastBeat.t)/lastBeat.pd,0,1);pulse=lastBeat.pulse;num=lastBeat.num;sign=beatN%2?-1:1}
 if(M.view==='ring'){const h=$('rHand');if(h)h.setAttribute('transform',`rotate(${((pulse+ph)/num*360).toFixed(2)})`)}
 if(M.view==='pend'){const a=T&&lastBeat?28*Math.cos(Math.PI*ph)*sign:0;$('pArm').setAttribute('transform',`rotate(${a.toFixed(2)} 0 150)`)}
 /* the marker is at an end on every beat; 15% wide, so 85% of the bar to cross */
 if(M.bar==='pend'){const x=T&&lastBeat?(1+Math.cos(Math.PI*ph)*sign)/2:0;$('mBarP').style.transform=`translateX(${(x*8500/15).toFixed(1)}%)`}}
function show(v){
 if(v.poly!=null){root.querySelectorAll(`.mprow[data-v="${v.poly}"] i`).forEach((d,i)=>d.classList.toggle('now',i===v.m));
  $('vRing').querySelectorAll(`.rpd[data-v="${v.poly}"]`).forEach(d=>d.classList.toggle('now',+d.dataset.m===v.m));return}
 if(v.sub!=null){
  const cell=$('mCells').children[v.pulse];if(cell){cell.querySelectorAll('.orbs em').forEach((o,i)=>o.classList.toggle('now',i===v.sub))}
  $('vRing').querySelectorAll('.rtick.now').forEach(t=>t.classList.remove('now'));const tk=$('vRing').querySelector(`.rtick[data-p="${v.pulse}"][data-j="${v.sub}"]`);if(tk)tk.classList.add('now');
  if(M.hap.on&&M.hap.subs&&canVib&&!v.mute)buzz(8*M.hap.amt);
  return}
 /* a beat */
 lastBeat=v;beatN++;
 root.querySelectorAll('.mcell.now,.rseg.now').forEach(c=>c.classList.remove('now'));
 root.querySelectorAll(`.mcell[data-i="${v.pulse}"],.rseg[data-i="${v.pulse}"]`).forEach(c=>c.classList.add('now'));
 $('mCells').querySelectorAll('.orbs em.now').forEach(o=>o.classList.remove('now'));const cell=$('mCells').children[v.pulse];if(cell){const o=cell.querySelector('.orbs em');if(o)o.classList.add('now')}
 /* the long bar: lights on every click. Past 180 a minute only the downbeat lights fully, the rest stay faint */
 $('mBar').dataset.l=v.mute?0:v.lvl;
 if(M.bar==='flash'&&!v.mute)$('mBarF').animate([{opacity:v.pd<1/3&&v.pulse?.3:1},{opacity:0}],{duration:Math.min(v.pd*800,350),easing:'ease-in'});
 const rn=$('rNum');if(rn)rn.textContent=v.pulse+1;
 const pw=$('pW');if(pw){pw.classList.toggle('hit',!v.mute);pw.classList.toggle('down',v.pulse===0)}
 if(!v.mute){
  if((M.flash.on||M.torch)&&mayFlash(v)){if(M.flash.on)flash(v.pulse===0);if(M.torch)torchPulse()}
  if(M.hap.on&&canVib)buzz((v.pulse===0?55:25)*M.hap.amt)}
 const q=$('qMet');q.classList.add('now');setTimeout(()=>q.classList.remove('now'),90);
 const note=v.cal?'':v.cin?'count-in':v.fill?'fill':v.gap?'silent bar':'';
 if(note!==barNote){barNote=note;showTempo()}
 if(M.tr.mode!=='off')showTempo()}
function flash(down){
 const f=$('mFlash'),cs=getComputedStyle(stageOn?$('mStage'):document.documentElement);f.style.transition='none';f.style.background=cs.getPropertyValue(down?'--now':'--ink');f.style.opacity=M.flash.amt;
 void f.offsetWidth;f.style.transition='opacity .16s ease-out';f.style.opacity=0}
requestAnimationFrame(frame);

/* ---------- start-up ---------- */
buildCells();buildPolyEd();buildSoundSelects();renderUserList();refresh();readGroups();showLat();showTaps();showView();renderKeys();
$('modFrom').value=M.mod.from;$('modTo').value=M.mod.to;updMod();
addEventListener('resize',()=>{if(root.offsetParent!==null)drawHist()});
window.TritoneMetro={shown(){drawHist()},settings(){openLayer('settings')},get micOpen(){return!!micOn},_reset(){if(T)stop('');if(micOn){micStop();M.tap.src='touch';refresh()}micStart.mod=0;ready=null;ctx=null;master=null;chans={}},get running(){return!!T},log:null,_M:M,_start:start,_stop:stop,_T:()=>T,_tap:t=>onTap(t),_taps:taps,_act:act,_tapTempo:tapTempo};
})();
