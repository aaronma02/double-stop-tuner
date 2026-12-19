/* Tritone metronome.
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
const fmt=(v,d=1)=>{const r=Math.round(v*10**d)/10**d;return String(r)};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- settings ---------- */
const CH=['down','beat','sub','p1','p2','p3'];
const CHN={down:'Downbeat',beat:'Beats',sub:'Subdivisions',p1:'Poly voice 2',p2:'Poly voice 3',p3:'Poly voice 4'};
const LV=[0,.28,.62,1];                       /* silent, ghost, normal, accent */
const LVN=['Silent','Ghost','Normal','Accent'];
const mixDef=(snd,v)=>({v,p:0,m:false,s:false,snd});
const DEF={
 bpm:100,unit:1,num:4,den:4,groups:null,acc:null,
 sub:1,subIn:1,swing:50,feel:[],disp:0,
 snd:'wood',count:'bar',master:.9,
 mix:{down:mixDef('pack',.9),beat:mixDef('pack',.75),sub:mixDef('pack',.5),p1:mixDef('cow',.7),p2:mixDef('clave',.7),p3:mixDef('marimba',.7)},
 poly:[{on:false,n:3,pitch:1},{on:false,n:5,pitch:1},{on:false,n:7,pitch:1}],
 lat:0,micLat:null,
 tr:{mode:'off',start:80,target:120,step:4,every:4,unit:'bars',ramp:16,curve:'lin',mins:10,smooth:false,pyr:false,hold:4},
 gap:{mode:'off',on:3,off:1,prob:25,per:'bar',every:8,max:3},
 drift:{on:false,amt:3,period:8,kind:'sine'},
 cin:1,stop:'off',stopBars:32,stopMins:10,wake:false,
 tap:{src:'touch',grid:'beat'},
 mod:{from:'triplet eighth',to:'quarter'}
};
const M=structuredClone(DEF);
(function load(){try{const o=JSON.parse(localStorage.getItem('tritone-metro')||'{}');
 for(const k in o){if(!(k in DEF))continue;
  if(DEF[k]&&typeof DEF[k]==='object'&&!Array.isArray(DEF[k])&&o[k]&&typeof o[k]==='object'){
   if(k==='mix'){for(const c of CH)Object.assign(M.mix[c],o.mix[c]||{})}else Object.assign(M[k],o[k])}
  else if(k==='poly'&&Array.isArray(o.poly)){o.poly.slice(0,3).forEach((p,i)=>Object.assign(M.poly[i],p))}
  else M[k]=o[k]}}catch(e){}})();
let saveT=0;
const save=()=>{clearTimeout(saveT);saveT=setTimeout(()=>{try{localStorage.setItem('tritone-metro',JSON.stringify(M))}catch(e){}},250)};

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
function norm(b,peak=.85){const d=b.getChannelData(0);let mx=0;for(let i=0;i<d.length;i++)mx=Math.max(mx,Math.abs(d[i]));if(mx>0){const k=peak/mx;for(let i=0;i<d.length;i++)d[i]*=k}return b}
async function render(id){
 const sr=ctx.sampleRate,out=[];
 for(let v=0;v<3;v++){const oc=new OfflineAudioContext(1,Math.ceil(sr*.5),sr);synth(oc,id,v);out.push(norm(await oc.startRendering()))}
 bufs[id]=out}
const b64=s=>{const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer};
const decode=ab=>new Promise((res,rej)=>{const p=ctx.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej)});
function setupAudio(){
 if(ready)return ready;
 ctx=window.TritoneAudio.ctx();
 master=ctx.createGain();master.connect(ctx.destination);
 for(const c of CH){const g=ctx.createGain(),pn=ctx.createStereoPanner?ctx.createStereoPanner():null;
  if(pn){g.connect(pn);pn.connect(master)}else g.connect(master);chans[c]={g,pn}}
 applyMix();
 ctx.addEventListener('statechange',()=>{if(T&&!T.calib&&ctx.state!=='running')stop('Stopped: the audio was interrupted. Tap Play to carry on.')});
 ready=(async()=>{
  await Promise.all(SOUNDS.filter(s=>s[0]!=='voice').map(s=>render(s[0])));
  const V=window.TRITONE_VOICE||{};
  await Promise.all(Object.keys(V).map(async w=>{try{voice[w]=await decode(b64(V[w]))}catch(e){}}));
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
 return norm(o)}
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
 if(navigator.audioSession)try{navigator.audioSession.type='playback'}catch(e){}
 const t0=ctx.currentTime+.08;
 T={t0,next:t0,pc:0,anchor:t0,an:0,apd:0,pulse:0,bar:0,bars:0,cin:opt.calib?0:M.cin,mainStart:t0,barMuted:false,vis:[],grid:[],calib:opt.calib||null,
  trDone:false,lastBpm:M.bpm,startBpm:M.tr.mode!=='off'?M.tr.start:M.bpm};
 if(T.cin===0)T.mainStart=t0;
 timerOn();tick();
 setPlaying(true);
 wake(true);
 if('mediaSession'in navigator){try{navigator.mediaSession.metadata=new MediaMetadata({title:'Metronome',artist:'Tritone'});navigator.mediaSession.playbackState='playing'}catch(e){}}
}
function hardStop(){
 timerOff();const now=ctx?ctx.currentTime:0;
 for(const s of srcs){try{s.stop(now)}catch(e){}}srcs.clear();
 T=null}
function stop(msg){
 const was=!!T,calib=T&&T.calib;hardStop();setPlaying(false);wake(false);
 if('mediaSession'in navigator)try{navigator.mediaSession.playbackState='paused'}catch(e){}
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
  T.barMuted=gapBar(T.bars)}
 const bpm=bpmNow(t);T.lastBpm=bpm;
 const pd=cal?60/bpm:pulseDur(bpm);
 if(cal){
  play(null,p===0?0:1,t,1);T.grid.push({t,kind:'beat',pd});T.vis.push({t,pulse:p,cal:1});
 }else{
  const lvl=inCount?(p===0?3:2):M.acc[p];
  const beatMute=!inCount&&(T.barMuted||(M.gap.mode==='random'&&M.gap.per==='beat'&&Math.random()*100<M.gap.prob));
  const disp=inCount?0:M.disp*pd;
  const k=M.sub*M.subIn;
  const gs=groupStarts(),gi=gs.filter(s=>s<=p).length-1,inGroup=p-gs[gi];
  const word=String(M.count==='group'?inGroup+1:p+1);
  const ch=p===0?'down':'beat',vv=p===0?0:1;
  if(lvl>0&&!beatMute)play(ch,vv,t+disp+(M.feel[0]||0)/1000,LV[lvl],word);
  T.grid.push({t,kind:'beat',pd});
  T.vis.push({t:t+disp,pulse:p,lvl,mute:beatMute||lvl===0,gap:T.barMuted,cin:inCount,bar:T.bars,bpm});
  if(k>1&&!inCount){
   const words=COUNTSUB[k];
   for(let j=1;j<k;j++){
    const tt=t+subPos(j,k)*pd+(M.feel[j]||0)/1000+disp;
    const g=(M.subIn>1&&j%M.subIn===0)?1:M.subIn>1?.6:.85;
    if(!beatMute&&lvl>0)play('sub',2,tt,g,words&&words[j-1]);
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
 /* ch null: calibration clicks, which skip the mixer so a muted channel cannot hide them */
 const b=ch?bufFor(ch,v,word):bufs.wood[v];if(!b)return;
 const s=ctx.createBufferSource();s.buffer=b;
 const g=ctx.createGain();g.gain.value=gain;s.connect(g);g.connect(ch?chans[ch].g:master);
 s.start(Math.max(t,ctx.currentTime));srcs.add(s);if(window.TritoneMetro&&TritoneMetro.log)TritoneMetro.log.push({ch,v,t,gain,word});s.onended=()=>{srcs.delete(s);g.disconnect()}}

/* ---------- interruptions, background, screen ---------- */
if(navigator.mediaDevices&&navigator.mediaDevices.addEventListener)
 navigator.mediaDevices.addEventListener('devicechange',()=>{if(T&&!T.calib)stop('Stopped: the audio output changed. Tap Play to carry on.')});
if('mediaSession'in navigator){try{
 navigator.mediaSession.setActionHandler('play',()=>start());
 navigator.mediaSession.setActionHandler('pause',()=>stop());
 navigator.mediaSession.setActionHandler('stop',()=>stop())}catch(e){}}
let lock=null;
async function wake(on){
 try{if(on&&M.wake&&navigator.wakeLock&&!lock&&document.visibilityState==='visible'){lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>{lock=null})}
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
  const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
  const src=ctx.createMediaStreamSource(stream),node=new AudioWorkletNode(ctx,'tritone-onset');
  const z=ctx.createGain();z.gain.value=0;src.connect(node);node.connect(z);z.connect(ctx.destination);
  node.port.onmessage=e=>micOnset(e.data);
  micOn={stream,node,src,z};return true
 }catch(e){status(e.name==='NotAllowedError'?'Microphone blocked. Allow it for this page.':'The microphone could not start.');return false}}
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

/* ---------- UI ---------- */
const seg=(id,opts,cur,label)=>`<div class="seg mseg" role="group" aria-label="${esc(label)}" id="${id}">${opts.map(([v,t,a])=>`<button data-v="${esc(v)}" aria-pressed="${String(v)===String(cur)}"${a?` aria-label="${esc(a)}"`:''}>${t}</button>`).join('')}</div>`;
const num=(id,v,min,max,step,label,unit)=>`<label class="mnum"><span class="mk">${label}</span><span class="mbox"><input id="${id}" type="number" inputmode="decimal" value="${v}" min="${min}" max="${max}" step="${step}">${unit?`<i>${unit}</i>`:''}</span></label>`;
const MINUS='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11h14v2.4H5z" fill="currentColor"/></svg>';
const PLUS='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.8 5h2.4v6h5.8v2.4h-5.8V19h-2.4v-5.6H5V11h5.8z" fill="currentColor"/></svg>';
const PLAY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>';
const STOP='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6h12v12H6z" fill="currentColor"/></svg>';
const sec=(id,title,body)=>`<details class="msec" id="${id}"><summary><span class="mt">${title}</span><span class="ms" id="${id}S"></span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4"/></svg></summary><div class="mbody">${body}</div></details>`;

root.innerHTML=`
<div class="mgrid">
 <div class="mleft">
 <div class="mmain">
  <section class="mtempo" aria-label="Tempo">
   <div class="mbpm">
    <label class="mbig"><span class="sr">Beats per minute</span><input id="mBpm" type="number" inputmode="decimal" min="${BPM_MIN}" max="${BPM_MAX}" step="0.1"></label>
    <div class="mside"><span class="mlamp" id="mLamp" aria-hidden="true"></span><b id="mMark"></b><span class="mk" id="mUnitL">BPM</span></div>
   </div>
   <div class="msteps" role="group" aria-label="Change tempo">
    <button data-op="half" aria-label="Half time">÷2</button><button data-op="-5" aria-label="Minus 5">−5</button><button data-op="-1" aria-label="Minus 1">−1</button><button data-op="+1" aria-label="Plus 1">+1</button><button data-op="+5" aria-label="Plus 5">+5</button><button data-op="double" aria-label="Double time">×2</button>
   </div>
   <input class="mslide" id="mSlide" type="range" min="0" max="1000" step="1" aria-label="Tempo">
   <div class="mrow2">${seg('mUnit',UNITS.map(([v,n])=>[v,NOTE_SVG[v],n+' gets the beat']),M.unit,'Beat unit')}<button class="mbtn ghost" id="mTapT">Tap tempo</button></div>
  </section>
  <section class="mbeats" aria-label="Beats in the bar">
   <div class="mbhead"><b id="mSig"></b><span class="mk" id="mBarPos">Tap a beat to change its accent</span></div>
   <div class="mcells" id="mCells"></div>
   <div class="mpolys" id="mPolys"></div>
  </section>
 </div>
  <div class="mtrans">
   <button class="mplay" id="mPlay" aria-label="Start metronome">${PLAY}<span>Play</span></button>
   <div class="mstat" id="mStat" role="status" aria-live="polite"></div>
  </div>
 </div>
 <div class="msecs">
 ${sec('sMeter','Meter & grouping',`
  <div class="mline"><span class="mk">Time signature</span>
   <div class="msig"><div class="stp2"><button id="mNumDn" aria-label="Fewer beats">${MINUS}</button><input id="mNum" type="number" min="1" max="32" aria-label="Beats in the bar"><button id="mNumUp" aria-label="More beats">${PLUS}</button></div><span class="mslash">/</span>
   <select class="sel" id="mDen" aria-label="Beat value">${[1,2,4,8,16,32].map(d=>`<option>${d}</option>`).join('')}</select></div></div>
  <div class="mchips" id="mPresets">${['2/4','3/4','4/4','5/4','6/8','5/8','7/8','9/8','12/8','11/16','13/8'].map(s=>`<button data-sig="${s}">${s}</button>`).join('')}</div>
  <div class="mline"><span class="mk">Grouping</span><span class="mval" id="mGrpV"></span></div>
  <div class="mchips" id="mGroups"></div>
  <label class="mtext"><span class="mk">Custom grouping</span><input id="mGrpIn" placeholder="e.g. 3+2+2" autocomplete="off"></label>
  <p class="mnote">Tap the beats above to cycle each one through Accent, Silent, Ghost and Normal.</p>
  <button class="mbtn ghost" id="mAccReset">Reset accents</button>`)}
 ${sec('sSub','Subdivision, swing & feel',`
  <span class="mk">Subdivide each beat</span>${seg('mSub',[1,2,3,4,5,6,7,8].map(k=>[k,k===1?'Off':k]),M.sub,'Subdivision')}
  <span class="mk">Split each subdivision again</span>${seg('mSubIn',[[1,'No'],[2,'×2'],[3,'×3']],M.subIn,'Nested tuplet')}
  <label class="mrange"><span class="mk">Swing <b id="mSwingV"></b></span><input type="range" id="mSwing" min="50" max="75" step="0.1" list="mSwingL"><datalist id="mSwingL"><option value="50"></option><option value="66.7"></option><option value="75"></option></datalist><span class="mticks"><i>Straight 50%</i><i>Triplet 66.7%</i><i>Heavy 75%</i></span></label>
  <span class="mk">Feel: push (−) or lay back (+) each position, in ms</span><div class="mfeel" id="mFeel"></div>`)}
 ${sec('sPoly','Polyrhythm',`<p class="mnote">Extra voices spread evenly across the same bar as the main beat.</p><div id="mPolyEd"></div>`)}
 ${sec('sMix','Sound & mixer',`
  <div class="mline"><span class="mk">Main sound</span><select class="sel" id="mSnd" aria-label="Main sound"></select></div>
  <div class="mline" id="mCountRow"><span class="mk">Count numbers</span>${seg('mCount',[['bar','Through the bar'],['group','Per group']],M.count,'Counting')}</div>
  <label class="mrange"><span class="mk">Master <b id="mMasterV"></b></span><input type="range" id="mMaster" min="0" max="1" step="0.01"></label>
  <div id="mMix"></div>
  <div class="mline"><span class="mk">Your sounds</span><label class="mbtn ghost mfile">Import .wav or .mp3<input type="file" id="mFile" accept="audio/*,.wav,.mp3"></label></div>
  <ul class="muser" id="mUser"></ul>`)}
 ${sec('sTrain','Speed trainer',`
  ${seg('mTr',[['off','Off'],['steps','Steps'],['ramp','Ramp'],['session','Session']],M.tr.mode,'Trainer mode')}
  <div class="mfields">${num('trStart',M.tr.start,10,1200,0.5,'Start','BPM')}${num('trTarget',M.tr.target,10,1200,0.5,'Target','BPM')}</div>
  <div class="mfields" data-tr="steps">${num('trStep',M.tr.step,0.5,100,0.5,'Change by','BPM')}${num('trEvery',M.tr.every,1,999,1,'Every','')}${seg('trUnit',[['bars','bars'],['seconds','seconds']],M.tr.unit,'Step unit')}</div>
  <div class="mfields" data-tr="ramp">${num('trRamp',M.tr.ramp,1,999,1,'Over','bars')}${seg('trCurve',[['lin','Linear'],['ease','Ease in & out']],M.tr.curve,'Curve')}</div>
  <div class="mfields" data-tr="session">${num('trMins',M.tr.mins,1,240,1,'Session','min')}${num('trStep2',M.tr.step,0.5,100,0.5,'Step size','BPM')}</div>
  <label class="mchk" data-tr="steps session"><input type="checkbox" id="trSmooth"><span>Glide between steps instead of jumping</span></label>
  <label class="mchk"><input type="checkbox" id="trPyr"><span>Pyramid: ramp up, hold, ramp back down, then stop</span></label>
  <div class="mfields" id="trHoldF">${num('trHold',M.tr.hold,0,999,1,'Hold at the top','<span id="trHoldU">bars</span>')}</div>`)}
 ${sec('sGap','Gap click',`
  ${seg('mGap',[['off','Off'],['fixed','Fixed'],['random','Random'],['prog','Gradual']],M.gap.mode,'Gap mode')}
  <div class="mfields" data-gap="fixed prog">${num('gOn',M.gap.on,1,64,1,'Play','bars')}</div>
  <div class="mfields" data-gap="fixed">${num('gOff',M.gap.off,0,64,1,'Then mute','bars')}</div>
  <div class="mfields" data-gap="random">${num('gProb',M.gap.prob,1,95,1,'Chance of silence','%')}${seg('gPer',[['bar','Per bar'],['beat','Per beat']],M.gap.per,'Drop unit')}</div>
  <div class="mfields" data-gap="prog">${num('gEvery',M.gap.every,1,256,1,'Add a silent bar every','bars')}${num('gMax',M.gap.max,1,16,1,'Up to','silent bars')}</div>
  <p class="mnote">Keep playing through the silence; the click comes back on the grid if you held the time.</p>`)}
 ${sec('sDrift','Drift & displacement',`
  <label class="mchk"><input type="checkbox" id="dOn"><span>Let the tempo drift around the set BPM</span></label>
  <div class="mfields">${num('dAmt',M.drift.amt,0.5,40,0.5,'By up to ±','BPM')}${num('dPer',M.drift.period,1,256,1,'Over','bars')}${seg('dKind',[['sine','Smooth'],['wander','Wandering']],M.drift.kind,'Drift shape')}</div>
  <span class="mk">Shift the click off the beat</span>${seg('mDisp',[[0,'On the beat'],[.25,'¼'],[1/3,'⅓'],[.5,'½'],[2/3,'⅔'],[.75,'¾']],M.disp,'Displacement in beats')}
  <button class="mbtn ghost" id="mAnd24">Click only on the “and” of 2 and 4</button>`)}
 ${sec('sAcc','Accuracy',`
  <div class="mline"><span class="mk">Listen to</span>${seg('aSrc',[['touch','Taps'],['mic','Microphone']],M.tap.src,'Source')}</div>
  <div class="mline"><span class="mk">Measure against</span>${seg('aGrid',[['beat','Beats'],['sub','Every subdivision']],M.tap.grid,'Grid')}</div>
  <button class="mtap" id="mTap">Tap on the beat<span>or press Space while it plays</span></button>
  <div class="mread"><div><b id="aLast">–</b><span class="mk">Last</span></div><div><b id="aMean">–</b><span class="mk" id="aTend">Average</span></div><div><b id="aSd">–</b><span class="mk">Spread (SD)</span></div><div><b id="aScore">–</b><span class="mk">Consistency</span></div></div>
  <canvas class="mhist" id="aHist" aria-label="Histogram of how early or late each hit was"></canvas>
  <div class="mhx"><span>−60 ms early</span><span>on time</span><span>+60 ms late</span></div>
  <p class="mnote" id="aMicNote">For the microphone, wear headphones so it hears you and not the click. Sharp attacks (a tap on the instrument, a pizzicato) read best.</p>
  <button class="mbtn ghost" id="aReset">Clear results</button>`)}
 ${sec('sSess','Count-in & auto-stop',`
  <span class="mk">Count-in</span>${seg('mCin',[[0,'None'],[1,'1 bar'],[2,'2 bars']],M.cin,'Count-in')}
  <span class="mk">Auto-stop</span>${seg('mStop',[['off','Off'],['bars','After bars'],['mins','After minutes']],M.stop,'Auto-stop')}
  <div class="mfields" data-stop="bars">${num('mStopBars',M.stopBars,1,9999,1,'Stop after','bars')}</div>
  <div class="mfields" data-stop="mins">${num('mStopMins',M.stopMins,1,600,1,'Stop after','min')}</div>
  <label class="mchk"><input type="checkbox" id="mWake"><span>Keep the screen on while it plays</span></label>`)}
 ${sec('sLat','Latency',`
  <p class="mnote">Bluetooth headphones and some interfaces play late. Set how late, so the beat display and the accuracy readings line up with what you hear.</p>
  <label class="mrange"><span class="mk">Output offset <b id="mLatV"></b></span><input type="range" id="mLat" min="-200" max="200" step="1"></label>
  <div class="mline"><button class="mbtn" id="mCalT">Tap to calibrate</button><span class="mk" id="calN"></span></div>
  <button class="mtap" id="mCalPad" hidden>Tap with the click<span>or press Space</span></button>
  <div class="mline"><span class="mk">Microphone latency <b id="mMicLatV"></b></span><button class="mbtn ghost" id="mCalM">Measure with the speakers</button></div>`)}
 ${sec('sMod','Metric modulation',`
  <div class="mmod"><label><span class="mk">Old</span><select class="sel" id="modFrom">${NOTEVAL.map(([n])=>`<option>${n}</option>`).join('')}</select></label><span class="meq">=</span>
  <label><span class="mk">New</span><select class="sel" id="modTo">${NOTEVAL.map(([n])=>`<option>${n}</option>`).join('')}</select></label></div>
  <div class="mline"><span class="mk">New tempo <b id="modRes"></b></span><button class="mbtn" id="modApply">Apply</button></div>`)}
 </div>
</div>`;

/* ---------- binding ---------- */
const segBind=(id,fn)=>{const el=$(id);el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 el.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));fn(b.dataset.v)})};
const segSet=(id,v)=>$(id).querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.v)===String(v)));
const numBind=(id,fn,min,max)=>$(id).addEventListener('change',e=>{let v=parseFloat(e.target.value);if(!isFinite(v))v=min;v=clamp(v,min,max);e.target.value=v;fn(v);save();refresh()});
const status=t=>{$('mStat').textContent=t||''};

function setBpm(v){M.bpm=Math.round(clamp(v,BPM_MIN,BPM_MAX)*10)/10;save();showTempo()}
const toSlide=b=>Math.round(Math.log(b/BPM_MIN)/Math.log(BPM_MAX/BPM_MIN)*1000);
const fromSlide=s=>BPM_MIN*(BPM_MAX/BPM_MIN)**(s/1000);
function showTempo(){
 /* a trainer's tempo is shown as it moves; drift stays hidden, that is the point of it */
 const shown=T&&!T.calib&&T.lastBpm&&M.tr.mode!=='off'?T.lastBpm:M.bpm;
 if(document.activeElement!==$('mBpm'))$('mBpm').value=fmt(shown);
 $('mSlide').value=toSlide(M.bpm);
 $('mMark').textContent=marking(shown);
 $('mUnitL').textContent=(M.tr.mode!=='off'&&T?'Trainer · ':M.drift.on&&T?'Drifting · ':'')+'BPM';
 updMod()}
$('mBpm').addEventListener('change',e=>{const v=parseFloat(e.target.value);setBpm(isFinite(v)?v:M.bpm)});
$('mBpm').addEventListener('keydown',e=>{if(e.key==='Enter')e.target.blur()});
$('mSlide').addEventListener('input',e=>setBpm(Math.round(fromSlide(+e.target.value))));
root.querySelector('.msteps').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const o=b.dataset.op;
 setBpm(o==='half'?M.bpm/2:o==='double'?M.bpm*2:M.bpm+(+o))});
segBind('mUnit',v=>{M.unit=+v;save();showTempo()});
const tapT=[];
$('mTapT').addEventListener('pointerdown',e=>{e.preventDefault();const t=e.timeStamp/1000;if(tapT.length&&t-tapT[tapT.length-1]>2)tapT.length=0;tapT.push(t);if(tapT.length>7)tapT.shift();
 if(tapT.length>=3){const d=(tapT[tapT.length-1]-tapT[0])/(tapT.length-1);setBpm(Math.round(60/d*2)/2)}});

/* beat cells */
function buildCells(){
 const gs=new Set(groupStarts());
 $('mCells').innerHTML=M.acc.map((a,i)=>`<button class="mcell${gs.has(i)&&i?' gs':''}" data-i="${i}" data-l="${a}" aria-label="Beat ${i+1}: ${LVN[a]}"><i></i><span>${i+1}</span></button>`).join('');
 $('mSig').textContent=M.num+'/'+M.den+(M.groups.length>1&&M.groups.length<M.num?' · '+M.groups.join('+'):'');
 buildPolyRows()}
/* accent → silent → ghost → normal → accent */
$('mCells').addEventListener('click',e=>{const b=e.target.closest('.mcell');if(!b)return;const i=+b.dataset.i;
 M.acc[i]=({3:0,0:1,1:2,2:3})[M.acc[i]]??2;b.dataset.l=M.acc[i];b.setAttribute('aria-label',`Beat ${i+1}: ${LVN[M.acc[i]]}`);save();refresh()});
function buildPolyRows(){
 $('mPolys').innerHTML=M.poly.map((v,i)=>v.on?`<div class="mprow" data-v="${i}" aria-label="Voice ${i+2}: ${v.n} per bar"><div class="mdots">${Array.from({length:v.n},(_,m)=>`<i style="left:${m/v.n*100}%"></i>`).join('')}</div></div>`:'').join('')}

/* meter */
function setMeter(n,d){M.num=clamp(n,1,32);M.den=d;M.groups=null;M.acc=null;fixMeter();save();refresh();buildCells()}
$('mNumDn').onclick=()=>setMeter(M.num-1,M.den);$('mNumUp').onclick=()=>setMeter(M.num+1,M.den);
$('mNum').addEventListener('change',e=>setMeter(Math.round(+e.target.value)||M.num,M.den));
$('mDen').addEventListener('change',e=>setMeter(M.num,+e.target.value));
$('mPresets').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const[n,d]=b.dataset.sig.split('/').map(Number);setMeter(n,d)});
function setGroups(g){M.groups=g;M.acc=defAcc(M.num,g);save();refresh();buildCells()}
$('mGroups').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;setGroups(b.dataset.g.split('+').map(Number))});
$('mGrpIn').addEventListener('change',e=>{const g=e.target.value.split(/[^0-9]+/).filter(Boolean).map(Number);
 if(g.length&&g.every(x=>x>=1)&&g.reduce((a,b)=>a+b,0)===M.num){setGroups(g);e.target.value='';e.target.removeAttribute('aria-invalid')}
 else{e.target.setAttribute('aria-invalid','true');status('The groups must add up to '+M.num+'.')}});
$('mAccReset').onclick=()=>{M.acc=defAcc(M.num,M.groups);save();buildCells()};

/* subdivision */
segBind('mSub',v=>{M.sub=+v;M.feel=[];fixMeter();save();refresh()});
segBind('mSubIn',v=>{M.subIn=+v;M.feel=[];fixMeter();save();refresh()});
$('mSwing').addEventListener('input',e=>{M.swing=+e.target.value;save();refresh()});
function buildFeel(){
 const k=M.sub*M.subIn,names=k===2?['1','&']:k===3?['1','trip','let']:k===4?['1','e','&','a']:Array.from({length:k},(_,j)=>String(j+1));
 $('mFeel').innerHTML=k<2?'<p class="mnote">Turn on a subdivision to shape its feel.</p>':names.map((n,j)=>`<label class="mfr"><span>${n}</span><input type="range" min="-30" max="30" step="1" value="${M.feel[j]||0}" data-j="${j}" aria-label="Offset for position ${n}"><b>${fmtMs(M.feel[j]||0)}</b></label>`).join('')}
const fmtMs=v=>(v>0?'+':v<0?'−':'')+Math.abs(Math.round(v));
$('mFeel').addEventListener('input',e=>{const j=+e.target.dataset.j;if(isNaN(j))return;M.feel[j]=+e.target.value;e.target.nextElementSibling.textContent=fmtMs(M.feel[j]);save()});

/* polyrhythm */
function buildPolyEd(){
 $('mPolyEd').innerHTML=M.poly.map((v,i)=>`<div class="mpoly" data-i="${i}">
  <label class="mchk"><input type="checkbox" data-k="on"${v.on?' checked':''}><span>Voice ${i+2}</span></label>
  <div class="stp2"><button data-k="dn" aria-label="Fewer hits for voice ${i+2}">${MINUS}</button><input type="number" min="1" max="16" value="${v.n}" data-k="n" aria-label="Hits per bar for voice ${i+2}"><button data-k="up" aria-label="More hits for voice ${i+2}">${PLUS}</button></div>
  <span class="mk">per bar</span>
  ${seg('pP'+i,[[0,'High'],[1,'Mid'],[2,'Low']],v.pitch,'Pitch of voice '+(i+2))}</div>`).join('')+'<p class="mnote">Each voice\'s sound, level and pan are in Sound & mixer.</p>';
 M.poly.forEach((v,i)=>segBind('pP'+i,x=>{v.pitch=+x;save()}))}
$('mPolyEd').addEventListener('change',e=>{const r=e.target.closest('.mpoly');if(!r)return;const v=M.poly[+r.dataset.i];
 if(e.target.dataset.k==='on')v.on=e.target.checked;if(e.target.dataset.k==='n')v.n=clamp(Math.round(+e.target.value)||v.n,1,16);save();refresh();buildCells();buildMix()});
$('mPolyEd').addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(!b)return;const r=b.closest('.mpoly'),v=M.poly[+r.dataset.i];
 v.n=clamp(v.n+(b.dataset.k==='up'?1:-1),1,16);r.querySelector('input[data-k=n]').value=v.n;save();refresh();buildCells()});

/* mixer */
function soundOptions(withPack){
 return(withPack?'<option value="pack">Main sound</option>':'')+SOUNDS.map(([v,n])=>`<option value="${v}">${n}</option>`).join('')+
  [...user].map(([id,u])=>`<option value="${id}">${esc(u.name)}</option>`).join('')}
function buildSoundSelects(){
 $('mSnd').innerHTML=soundOptions(false);$('mSnd').value=M.snd;if($('mSnd').value!==M.snd){M.snd='wood';$('mSnd').value='wood'}
 buildMix()}
function buildMix(){
 $('mMix').innerHTML=CH.map(c=>{const x=M.mix[c],pi=c[0]==='p'?+c[1]-1:-1,off=pi>=0&&!M.poly[pi].on;
  return`<div class="mch${off?' off':''}" data-c="${c}"><div class="mchh"><b>${CHN[c]}</b>${off?'<span class="mk">off</span>':''}
   <button class="mms" data-k="m" aria-pressed="${x.m}" aria-label="Mute ${CHN[c]}">M</button><button class="mms" data-k="s" aria-pressed="${x.s}" aria-label="Solo ${CHN[c]}">S</button></div>
   <select class="sel" data-k="snd" aria-label="Sound for ${CHN[c]}">${soundOptions(pi<0)}</select>
   <label class="mfader"><span class="mk">Level</span><input type="range" min="0" max="1" step="0.01" value="${x.v}" data-k="v" aria-label="Level for ${CHN[c]}"></label>
   <label class="mfader"><span class="mk">Pan</span><input type="range" min="-1" max="1" step="0.05" value="${x.p}" data-k="p" aria-label="Pan for ${CHN[c]}"></label></div>`}).join('');
 $('mMix').querySelectorAll('select').forEach(s=>{const c=s.closest('.mch').dataset.c;s.value=M.mix[c].snd;if(s.value!==M.mix[c].snd){M.mix[c].snd=c[0]==='p'?'cow':'pack';s.value=M.mix[c].snd}})}
$('mMix').addEventListener('input',e=>{const r=e.target.closest('.mch');if(!r)return;const x=M.mix[r.dataset.c],k=e.target.dataset.k;
 if(k==='v'||k==='p'){x[k]=+e.target.value;applyMix();save()}});
$('mMix').addEventListener('change',e=>{const r=e.target.closest('.mch');if(!r)return;if(e.target.dataset.k==='snd'){M.mix[r.dataset.c].snd=e.target.value;save();refresh()}});
$('mMix').addEventListener('click',e=>{const b=e.target.closest('.mms');if(!b)return;const x=M.mix[b.closest('.mch').dataset.c];x[b.dataset.k]=!x[b.dataset.k];b.setAttribute('aria-pressed',x[b.dataset.k]);applyMix();save()});
$('mSnd').addEventListener('change',e=>{M.snd=e.target.value;save();refresh()});
segBind('mCount',v=>{M.count=v;save()});
$('mMaster').addEventListener('input',e=>{M.master=+e.target.value;applyMix();save();$('mMasterV').textContent=Math.round(M.master*100)+'%'});
$('mFile').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)importFile(f)});
function renderUserList(){$('mUser').innerHTML=[...user].map(([id,u])=>`<li><span>${esc(u.name)}</span><button class="mbtn ghost" data-del="${id}">Remove</button></li>`).join('')||'<li class="mk">None yet. Imported sounds appear in every sound menu.</li>'}
$('mUser').addEventListener('click',e=>{const b=e.target.closest('[data-del]');if(b)removeUser(b.dataset.del)});

/* trainer */
segBind('mTr',v=>{M.tr.mode=v;save();refresh()});
numBind('trStart',v=>M.tr.start=v,10,1200);numBind('trTarget',v=>M.tr.target=v,10,1200);
numBind('trStep',v=>{M.tr.step=v;$('trStep2').value=v},.5,100);numBind('trStep2',v=>{M.tr.step=v;$('trStep').value=v},.5,100);
numBind('trEvery',v=>M.tr.every=v,1,999);numBind('trRamp',v=>M.tr.ramp=v,1,999);numBind('trMins',v=>M.tr.mins=v,1,240);numBind('trHold',v=>M.tr.hold=v,0,999);
segBind('trUnit',v=>{M.tr.unit=v;save();refresh()});segBind('trCurve',v=>{M.tr.curve=v;save()});
$('trSmooth').addEventListener('change',e=>{M.tr.smooth=e.target.checked;save()});
$('trPyr').addEventListener('change',e=>{M.tr.pyr=e.target.checked;save();refresh()});

/* gap */
segBind('mGap',v=>{M.gap.mode=v;save();refresh()});
numBind('gOn',v=>M.gap.on=v,1,64);numBind('gOff',v=>M.gap.off=v,0,64);numBind('gProb',v=>M.gap.prob=v,1,95);
numBind('gEvery',v=>M.gap.every=v,1,256);numBind('gMax',v=>M.gap.max=v,1,16);segBind('gPer',v=>{M.gap.per=v;save()});

/* drift & displacement */
$('dOn').addEventListener('change',e=>{M.drift.on=e.target.checked;save();refresh()});
numBind('dAmt',v=>M.drift.amt=v,.5,40);numBind('dPer',v=>M.drift.period=v,1,256);segBind('dKind',v=>{M.drift.kind=v;save()});
segBind('mDisp',v=>{M.disp=+v;save();refresh()});
$('mAnd24').onclick=()=>{M.num=4;M.den=4;M.groups=null;M.acc=null;fixMeter();M.acc=[0,2,0,2];M.disp=.5;save();buildCells();refresh();status('Clicks now land on the “and” of 2 and 4. Count the beat yourself.')};

/* accuracy */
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
 const mx=Math.max(1,...bins),cs=getComputedStyle(document.documentElement);
 x.fillStyle=cs.getPropertyValue('--pink').trim()||'#ff48b0';x.fillRect(w/2-1,0,2,h);
 x.fillStyle=cs.getPropertyValue('--ink').trim()||'#1d1d4f';
 bins.forEach((b,i)=>{if(!b)return;const bh=b/mx*(h-6);x.fillRect(i*w/B+1,h-bh,w/B-2,bh)})}
function finishTaps(msg){const s=stats();if(s&&s.n>=4)status((msg?msg+' ':'')+`Session: ${s.n} hits, average ${msTxt(s.mean)}, spread ${Math.round(s.sd)} ms, consistency ${s.score}.`)}

/* session */
segBind('mCin',v=>{M.cin=+v;save()});segBind('mStop',v=>{M.stop=v;save();refresh()});
numBind('mStopBars',v=>M.stopBars=v,1,9999);numBind('mStopMins',v=>M.stopMins=v,1,600);
$('mWake').addEventListener('change',e=>{M.wake=e.target.checked;save();if(T)wake(M.wake);if(!M.wake)wake(false)});

/* latency */
function showLat(){$('mLat').value=M.lat;$('mLatV').textContent=(M.lat>0?'+':'')+M.lat+' ms';$('mMicLatV').textContent=M.micLat==null?'not measured':M.micLat+' ms'}
$('mLat').addEventListener('input',e=>{M.lat=+e.target.value;save();showLat()});
$('mCalT').onclick=calibrateTap;
$('mCalPad').addEventListener('pointerdown',e=>{e.preventDefault();if(T&&T.calib)onTap(evTime(e))});$('mCalM').onclick=calibrateMic;

/* metric modulation */
function updMod(){const f=nv($('modFrom').value),t=nv($('modTo').value),nb=M.bpm*t/f;
 $('modRes').textContent=nb>=BPM_MIN&&nb<=BPM_MAX?fmt(nb)+' BPM':'out of range';return nb}
$('modFrom').addEventListener('change',e=>{M.mod.from=e.target.value;save();updMod()});
$('modTo').addEventListener('change',e=>{M.mod.to=e.target.value;save();updMod()});
$('modApply').onclick=()=>{const nb=updMod();if(nb>=BPM_MIN&&nb<=BPM_MAX){setBpm(nb);status('Tempo is now '+fmt(nb)+' BPM.')}};

/* play */
function setPlaying(on){
 const b=$('mPlay');b.innerHTML=(on?STOP:PLAY)+`<span>${on?'Stop':'Play'}</span>`;b.setAttribute('aria-label',on?'Stop metronome':'Start metronome');b.classList.toggle('on',on);
 if(!on){root.querySelectorAll('.mcell.now').forEach(c=>c.classList.remove('now'));$('mBarPos').textContent='Tap a beat to change its accent';$('mLamp').className='mlamp';showTempo()}}
$('mPlay').onclick=()=>{if(T)stop();else{status('');taps.length=0;showTaps();start()}};
addEventListener('keydown',e=>{
 if(root.offsetParent===null)return;
 if(e.code!=='Space'||e.repeat)return;const tg=e.target;if(tg.matches('input,select,textarea,button,summary'))return;
 e.preventDefault();
 if(T&&($('sAcc').open||T.calib))onTap(evTime(e));else $('mPlay').click()});

/* summaries and conditional fields */
function refresh(){
 fixMeter();
 $('mNum').value=M.num;$('mDen').value=M.den;
 const comps=M.num<=16?compositions(M.num).filter(g=>g.length>1):[];
 const opts=[Array(M.num).fill(1),...comps.slice(0,12)];
 const cur=M.groups.join('+');if(!opts.some(g=>g.join('+')===cur))opts.push(M.groups);
 $('mGroups').innerHTML=opts.map(g=>{const k=g.join('+');return`<button data-g="${k}" aria-pressed="${k===cur}">${g.length===M.num?'Every beat':k}</button>`}).join('');
 $('mGrpV').textContent=M.groups.length===M.num?'Every beat':cur;
 $('sMeterS').textContent=M.num+'/'+M.den+(M.groups.length<M.num&&M.groups.length>1?' · '+cur:'');
 const k=M.sub*M.subIn;
 segSet('mSub',M.sub);segSet('mSubIn',M.subIn);
 $('mSwing').value=M.swing;$('mSwingV').textContent=fmt(M.swing)+'%';$('mSwing').disabled=k%2!==0;
 $('sSubS').textContent=(k>1?subName(M.sub)+(M.subIn>1?' ×'+M.subIn:''):'No subdivision')+(k%2===0&&M.swing!==50?' · swing '+fmt(M.swing)+'%':'');
 buildFeel();
 const on=M.poly.filter(v=>v.on).map(v=>v.n);
 $('sPolyS').textContent=on.length?[...on,M.num].sort((a,b)=>a-b).join(':'):'Off';
 $('sMixS').textContent=sndName(M.snd)+(CH.some(c=>M.mix[c].s)?' · solo':'');
 $('mCountRow').hidden=!CH.some(c=>sndOf(c)==='voice');
 $('mMaster').value=M.master;$('mMasterV').textContent=Math.round(M.master*100)+'%';
 const tr=M.tr;segSet('mTr',tr.mode);
 root.querySelectorAll('[data-tr]').forEach(el=>el.hidden=tr.mode==='off'||!el.dataset.tr.split(' ').includes(tr.mode));
 root.querySelectorAll('#sTrain .mfields:not([data-tr]),#sTrain .mchk:not([data-tr])').forEach(el=>el.hidden=tr.mode==='off');
 $('trHoldF').hidden=tr.mode==='off'||!tr.pyr;
 $('trHoldU').textContent=tr.mode==='session'||(tr.mode==='steps'&&tr.unit==='seconds')?'seconds':'bars';
 $('trSmooth').checked=tr.smooth;$('trPyr').checked=tr.pyr;
 $('sTrainS').textContent=tr.mode==='off'?'Off':`${fmt(tr.start)} → ${fmt(tr.target)} BPM`+(tr.pyr?' and back':'');
 segSet('mGap',M.gap.mode);root.querySelectorAll('[data-gap]').forEach(el=>el.hidden=!el.dataset.gap.split(' ').includes(M.gap.mode));
 $('sGapS').textContent={off:'Off',fixed:`${M.gap.on} on, ${M.gap.off} off`,random:`${M.gap.prob}% per ${M.gap.per}`,prog:'Progressive'}[M.gap.mode];
 $('dOn').checked=M.drift.on;segSet('mDisp',M.disp);
 $('sDriftS').textContent=[M.drift.on?'Drift ±'+fmt(M.drift.amt):'',M.disp?'Shifted '+({.25:'¼',.5:'½',.75:'¾'}[M.disp]||(Math.abs(M.disp-1/3)<1e-6?'⅓':'⅔'))+' beat':''].filter(Boolean).join(' · ')||'Off';
 segSet('aSrc',M.tap.src);segSet('aGrid',M.tap.grid);$('aMicNote').hidden=M.tap.src!=='mic';
 const s=stats();$('sAccS').textContent=s&&s.n>=4?'Consistency '+s.score:M.tap.src==='mic'?'Microphone':'Taps';
 segSet('mCin',M.cin);segSet('mStop',M.stop);root.querySelectorAll('[data-stop]').forEach(el=>el.hidden=el.dataset.stop!==M.stop);
 $('mWake').checked=M.wake;
 $('sSessS').textContent=(M.cin?M.cin+'-bar count-in':'No count-in')+(M.stop==='bars'?' · stop at '+M.stopBars+' bars':M.stop==='mins'?' · stop at '+M.stopMins+' min':'');
 $('sLatS').textContent=(M.lat>0?'+':'')+M.lat+' ms';
 $('modFrom').value=M.mod.from;$('modTo').value=M.mod.to;$('sModS').textContent='';
 showTempo()}

/* ---------- beat display, timed to what you hear ---------- */
function frame(){
 requestAnimationFrame(frame);
 if(!T||!ctx||root.offsetParent===null)return;
 const now=heardNow()-userLat();
 let last=null;
 while(T.vis.length&&T.vis[0].t<=now){const v=T.vis.shift();if(v.t<now-.25)continue;show(v)}
}
let lampT=0;
function show(v){
 if(v.poly!=null){const row=$('mPolys').querySelector(`[data-v="${v.poly}"]`);if(!row)return;const ds=row.querySelectorAll('i');ds.forEach((d,i)=>d.classList.toggle('now',i===v.m));return}
 const cells=$('mCells').children;
 for(let i=0;i<cells.length;i++)cells[i].classList.toggle('now',i===v.pulse);
 const lamp=$('mLamp');lamp.className='mlamp '+(v.mute?'':v.pulse===0?'big':'on');clearTimeout(lampT);lampT=setTimeout(()=>lamp.className='mlamp',90);
 if(v.cal){$('mBarPos').textContent='Calibrating';return}
 $('mBarPos').textContent=v.cin?'Count-in · '+(v.pulse+1):'Bar '+(v.bar+1)+' · beat '+(v.pulse+1)+(v.gap?' · silent':'');
 if(M.tr.mode!=='off'||M.drift.on)showTempo()}
requestAnimationFrame(frame);

/* ---------- start-up ---------- */
buildCells();buildPolyEd();buildSoundSelects();renderUserList();refresh();showLat();showTaps();
$('modFrom').value=M.mod.from;$('modTo').value=M.mod.to;updMod();
addEventListener('resize',()=>{if(root.offsetParent!==null)drawHist()});
window.TritoneMetro={shown(){drawHist()},get running(){return!!T},log:null,_M:M,_start:start,_stop:stop,_T:()=>T,_tap:t=>onTap(t),_taps:taps};
})();
