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
const LV=[0,.35,.92,1];                      /* silent, ghost, normal, accent */
const LVN=['Silent','Ghost','Normal','Accent'];
const mixDef=(snd,v)=>({v,p:0,m:false,s:false,snd});
const DEF={
 bpm:100,num:4,den:4,groups:null,acc:null,
 sub:1,subIn:1,swing:50,feel:[],
 snd:'wood',own:'',pitch:0,count:'bar',master:1,
 mix:{down:mixDef('pack',1),beat:mixDef('pack',1),sub:mixDef('pack',.75),p1:mixDef('clave',.85),p2:mixDef('rim',.85),p3:mixDef('shaker',.85)},
 poly:[{on:false,n:3,pitch:1},{on:false,n:5,pitch:1},{on:false,n:7,pitch:1}],
 lat:0,micLat:null,
 wake:false,
 mod:{from:'triplet eighth',to:'quarter'},
 view:'bars',bar:'flash',barCol:true,
 sound:true,
 flash:{on:false,which:'all',amt:.8},torch:false,
 hap:{on:false,amt:1,subs:false},
 keys:{toggle:'Space',tap:'KeyT',up1:'ArrowRight',down1:'ArrowLeft',up5:'ArrowUp',down5:'ArrowDown',fill:'KeyF',stage:'KeyS'},
 midi:{on:false,map:{}}
};
/* polyrhythms to try: name, beats in the bar, then each voice: hits per bar, sound, pitch (0 high to 2 low), semitones.
   Major chord and Barbershop are chords slowed down until they are rhythms (4:5:6 and 4:5:6:7) */
const POLYS=[
 ['Hot cup of tea',2,[3,'clave',0]],
 ['Pass the butter',3,[4,'rim',1]],
 ['High five',4,[5,'cow',1]],
 ['Lucky seven',4,[7,'rim',0]],
 ['Major chord',4,[5,'clave',1],[6,'rim',0]],
 ['Barbershop',4,[5,'clave',1],[6,'rim',0],[7,'cow',1]],
 ['Fibonacci',2,[3,'drum',0],[5,'rim',1],[8,'shaker',2]],
 ['Clockwork',4,[12,'pendulum',2],[3,'cow',2]],
 ['Prime time',3,[5,'cow',2],[7,'rim',1],[11,'shaker',2]],
 ['Slow drift',8,[9,'rim',2]],
 ['Total chaos',7,[11,'shaker',2],[13,'rim',2],[16,'clave',1]]];
const ratio=a=>[...a].sort((x,y)=>x-y).join(':');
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
 /* sounds there used to be: the nearest one there is now. A polyrhythm voice left on its old usual sound takes the new one */
 const now=x=>({beep:'sine',marimba:'wood',click:'rim',brush:'shaker',knock:'pendulum',clap:'rim'})[x]||x;M.snd=now(M.snd);
 for(const c of CH)M.mix[c].snd=c==='p1'&&M.mix[c].snd==='knock'?DEF.mix.p1.snd:now(M.mix[c].snd);
 /* a volume still at the old, quieter default moves to the new one; one the player chose stays */
 if(M.master===.9)M.master=1;
 for(const[c,v]of[['down',.9],['beat',.75],['sub',.5],['p1',.7],['p2',.7],['p3',.7]])if(M.mix[c].v===v)M.mix[c].v=DEF.mix[c].v;
 /* settings saved before tempos were whole numbers */
 const whole=(o,k)=>{if(isFinite(+o[k]))o[k]=Math.round(+o[k])};
 whole(M,'bpm');whole(M,'swing');M.pitch=clamp(Math.round(+M.pitch)||0,-12,12)})();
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
const NOTEVAL=[['whole',4],['dotted half',3],['half',2],['dotted quarter',1.5],['quarter',1],['triplet quarter',2/3],['dotted eighth',.75],['eighth',.5],['triplet eighth',1/3],['sixteenth',.25],['quintuplet sixteenth',.2],['triplet sixteenth',1/6],['thirty-second',.125]];
const nv=n=>(NOTEVAL.find(x=>x[0]===n)||NOTEVAL[4])[1];
const SUBN={1:'none',2:'eighths',3:'triplets',4:'sixteenths',5:'quintuplets',6:'sextuplets',7:'septuplets',8:'thirty-seconds'};
const subName=k=>M.den===4&&SUBN[k]?SUBN[k]:k===1?'none':k+' per beat';

/* ---------- audio ---------- */
let ctx=null,played=null,master=null,chans={},ready=null;
const bufs={};                /* bufs[sound] = [hi, mid, lo] */
const voice={};               /* voice[word] = AudioBuffer */
const user=new Map();         /* id -> {name, buf} */
const SOUNDS=[['pendulum','Pendulum tick'],['wood','Woodblock'],['clave','Claves'],['rim','Rimshot'],['cow','Cowbell'],['shaker','Shaker'],['hat','Hi-hat'],['drum','Kick and snare'],['bell','Accent bell'],['sine','Sine click'],['square','Square chirp'],['voice','Voice count']];
const sndName=id=>id==='pack'?'Main sound':(SOUNDS.find(s=>s[0]===id)||[0,(user.get(id)||{}).name||'Sample'])[1];

/* Every sound is worked out here from numbers, the same each time: no recordings. Always at 44100, whatever the device
   runs at, because the noise in them is part of how they sound. Each is drawn three times: 0 the accent, 1 a beat, 2 in
   between; for Kick and snare that is the kick, the snare and the hi-hat. mjayl0508 chose them by ear from samples, so
   changing a number changes a sound that was chosen. 'tick' is only for measuring the delay (calibration) */
const SR=44100,TAU=Math.PI*2,FADE=6.908;/* e to the minus this is 60 dB down */
const blank=sec=>new Float32Array(Math.ceil(sec*SR));
const rng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/2147483648-1};
const noise=(sec,seed)=>{const r=rng(seed),d=blank(sec);for(let i=0;i<d.length;i++)d[i]=r();return d};
const peak=d=>{let m=1e-9;for(const x of d)m=Math.max(m,Math.abs(x));return m};
const scale=(d,k)=>{for(let i=0;i<d.length;i++)d[i]*=k;return d};
const unit=d=>scale(d,1/peak(d));
const add=(o,d,g=1,at=0)=>{const k=Math.round(at*SR),n=Math.min(d.length,o.length-k);for(let i=0;i<n;i++)o[i+k]+=d[i]*g;return o};
const filt=(d,type,f,q=.7)=>{const w=TAU*f/SR,c=Math.cos(w),a=Math.sin(w)/2/q,k=1/(1+a),lp=type==='lp',bp=type==='bp';
 const b0=(bp?a:lp?(1-c)/2:(1+c)/2)*k,b1=(bp?0:lp?1-c:-1-c)*k,b2=bp?-b0:b0,a1=-2*c*k,a2=(1-a)*k,o=new Float32Array(d.length);
 let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<d.length;i++){const x=d[i],y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;o[i]=y}return o};
/* up in a seconds, held, then 60 dB down in fade */
const env=(d,a,hold,fade)=>{const o=new Float32Array(d.length);for(let i=0;i<d.length;i++){const t=i/SR;o[i]=d[i]*(t<a?t/a:t<a+hold?1:Math.exp(-FADE/fade*(t-a-hold)))}return o};
/* a struck body: every [Hz, level, seconds to fade 60 dB] rings by itself. A tone that rings long enough to be taken for part
   of a note is noted for the tuner */
let noted=[];const tones={};
const body=(sec,parts,seed)=>{const o=blank(sec),r=rng(seed);for(const[f,g,fade]of parts){if(f*fade>30)noted.push(f);
 const p=r()*.5,w=TAU*f/SR,q=Math.exp(-FADE/fade/SR),c=2*q*Math.cos(w),n=Math.min(o.length,Math.ceil(fade*SR*2));
 let y=g*Math.sin(p),z=g/q*Math.sin(p-w);for(let i=0;i<n;i++){o[i]+=y*Math.min(1,i/SR/.0004);const x=c*y-q*q*z;z=y;y=x}}return o};
/* the touch of the stick: noise between two frequencies, gone in a moment */
const touchOf=(sec,seed,lo,hi,fade,hold=.0008)=>env(filt(filt(noise(sec,seed),'hp',lo),'lp',hi),.0002,hold,fade);
const sine=(sec,f)=>{const o=blank(sec);for(let i=0;i<o.length;i++)o[i]=Math.sin(TAU*f*i/SR);return o};
/* a tone falling from one pitch to another, tc seconds for most of the way */
const fall=(sec,from,to,tc)=>{const o=blank(sec);let p=0;for(let i=0;i<o.length;i++){p+=TAU*(to+(from-to)*Math.exp(-i/SR/tc))/SR;o[i]=Math.sin(p)}return o};
/* six square waves that clash: the metal in a hi-hat */
const metal=(sec,f)=>{const o=blank(sec);[2,3,4.16,5.43,6.79,8.21].forEach((m,j)=>{for(let i=0;i<o.length;i++)o[i]+=Math.sin(TAU*(f*m)*i/SR+j)>0?.17:-.17});return o};
/* a click has to carry over a violin from a phone speaker. The first spike is held down by dB, so everything after it can
   be louder; that gain moves over milliseconds, so the wave keeps its shape. Then press rounds the peaks off, which is
   louder still but bends the wave: fine for noise, wood and metal, while a clean tone would get overtones */
const press=(d,k)=>{unit(d);for(let i=0;i<d.length;i++)d[i]=Math.tanh(d[i]*k);return unit(d)};
function full(d,dB,k){
 const n=d.length,w=Math.round(.002*SR),max=peak(d)*10**(-dB/20),low=new Float32Array(n).fill(1),o=new Float32Array(n);
 for(let i=0;i<n;i++){const g=max/Math.abs(d[i]);if(g<1)for(let j=Math.max(0,i-2*w);j<=Math.min(n-1,i+2*w);j++)if(low[j]>g)low[j]=g}
 let s=0,c=0;for(let i=-w;i<n;i++){if(i+w<n){s+=low[i+w];c++}if(i>w){s-=low[i-w-1];c--}if(i>=0)o[i]=d[i]*s/c}
 return k?press(o,k):o}
/* the ringing part of the bell; the tuner takes these out of what it hears (deBell in index.html) */
const BELL=[[784,.12,1.1],[1568,1,1.7],[1572.704,.5,1.5],[3136,.35,.9],[4327.68,.55,.8],[6381.76,.2,.4],[8467.2,.28,.3],[12857.6,.12,.12]];
const DRAW={
 tick(v){const o=blank(.13),n=filt(filt(noise(.13,116),'hp',1500),'lp',10000).map(x=>Math.max(-1,Math.min(1,x*8))),s=sine(.13,[2600,2000,1600][v]);
  add(o,env(s,.001,.017,.004),.15);add(o,env(s,.03,.02,.06),.9);return add(o,env(n,.0003,.018,.025),.85)},
 /* the tock of a wind-up metronome: a small wooden case, and the second touch of its catch */
 pendulum(v){const k=[1.07,1,.84][v],o=blank(.22);
  add(o,body(.22,[[372*k,.5,.075],[655*k,.95,.065],[1010*k,.75,.05],[1490*k,.6,.034],[2240*k,.5,.02],[3350*k,.34,.012]],7+v),.8);
  add(o,touchOf(.05,31+v,1800,7000,.007),1.1);add(o,touchOf(.05,41+v,900,3800,.009),.35,.0065);return full(filt(o,'hp',180),9,6)},
 wood(v){const f=[1290,960,800][v],o=blank(.25);
  add(o,body(.25,[[f,1,.105],[f*1.47,.34,.055],[f*2.58,.42,.032],[f*4.1,.2,.016]],3+v));
  add(o,touchOf(.04,11+v,1200,8000,.008),.8);add(o,env(filt(noise(.1,17+v),'bp',f*1.2,2),.0005,.004,.035),1.1);return full(o,9,2.5)},
 clave(v){const f=[2710,2430,2240][v],o=blank(.25);
  add(o,body(.25,[[f,1,.13],[f*1.012,.25,.09],[f*2.76,.22,.03],[f*.42,.18,.03]],5+v));add(o,touchOf(.03,21+v,2500,11000,.005),.7);return full(o,9,1)},
 rim(v){const k=[1.06,1,.92][v],o=blank(.2);
  add(o,body(.2,[[455*k,.6,.05],[815*k,.7,.045],[1665*k,1,.05],[2480*k,.6,.035],[3720*k,.35,.02]],9+v));add(o,touchOf(.1,51+v,1500,9500,.022,.003),1.5);
  if(!v)add(o,env(filt(noise(.2,57),'bp',2600,.5),.0005,.004,.09),.6);return full(o,12,12)},
 cow(v){const g=[1,.85,.6][v],l=[1,.75,.35][v],o=blank(.45),n=noise(.45,107);
  add(o,body(.45,[[563,.9,.26*l],[847,1,.24*l],[1391,.4,.13*l],[2064,.5,.12*l],[2788,.42,.09*l],[3640,.35,.07*l],[4790,.25,.05*l],[6210,.18,.035*l]],8));
  for(const[f,a]of[[563,.8],[847,1],[2064,.8],[3640,.6]])add(o,env(filt(n,'bp',f,7),.0004,.006,.09*l),a*3.2);
  add(o,touchOf(.03,109+v,1800,9000,.008),1.1*g);return full(o,6,2.2)},
 /* seeds: many tiny hits that bunch up, then scatter */
 shaker(v){const sec=.2,o=blank(sec),r=rng(113+v),n=filt(filt(noise(sec,115+v),'hp',[4200,4800,5400][v]),'lp',13000),up=[.026,.03,.034][v],down=[.095,.07,.05][v];let e=0;
  for(let i=0;i<o.length;i++){const t=i/SR,s=t<up?(t/up)**1.8:Math.exp(-6.9*(t-up)/down);if((r()+1)/2<.055*s+.002)e=Math.max(e,.4+.6*Math.abs(r()));e*=.9955;o[i]=n[i]*(.35*s+e*s)}return full(o,9,12)},
 /* open for an accent, closed for the rest. Nothing under 5 kHz, where the tuner looks for notes */
 hat(v){const sec=v?.16:.62,n=add(env(noise(sec,81+v),.0004,0,9),metal(sec,v?270:262),1.5),o=filt(filt(n,'hp',6800,.8),'hp',5200);
  add(o,filt(filt(n,'bp',9200,1.2),'hp',5000),.5);const e=env(o,.0004,v?.004:.05,[.62,.075,.055][v]);return press(filt(v?full(e,9,6):full(e,0,2),'hp',5200),v?6:2)},
 /* a phone speaker plays nothing as low as a drum: the beater carries the kick there. A closed hi-hat goes along with both */
 drum(v){if(v===2)return DRAW.hat(2);const o=blank(v?.32:.42);
  if(v){add(o,body(.32,[[186,1,.13],[331,.7,.09],[520,.3,.05]],6));add(o,env(filt(filt(noise(.32,103),'hp',1300),'lp',9500),.0006,.006,.2),.95);add(o,touchOf(.03,105,2000,9000,.008))}
  else{add(o,env(fall(.42,210,52,.028),.004,.03,.34));add(o,env(fall(.42,800,140,.012),.0004,.008,.06),.9);add(o,unit(touchOf(.09,101,900,4500,.03,.006)),1.6)}
  add(unit(o),unit(DRAW.hat(1)),.45);return v?env(full(o,9,10),0,.04,.12):full(o,9,7)},
 sine(v){return env(sine(.09,[1500,1000,1000][v]),.0015,.012,v===2?.03:.05)},
 square(v){const f=[1320,880,880][v],o=blank(.09);let p=0;for(let i=0;i<o.length;i++){const g=f*(1+.9*Math.exp(-i/SR/.004));p+=TAU*g/SR;for(let n=1;n<10&&n*g<16000;n+=2)o[i]+=Math.sin(n*p)/n}return env(o,.001,.014,v===2?.02:.035)},
 /* a bell for the accent, a soft tick for the rest */
 bell(v){if(v)return full(add(body(.12,[[1180,.7,.04],[1890,.6,.028],[3100,.3,.014]],4),touchOf(.04,71,1500,7000,.008),.8),6,4);
  return add(body(1.9,BELL,13),touchOf(.03,61,3000,12000,.006),.5)}
};
/* the three buffers of a sound, made when first needed */
const bufOf=id=>bufs[id]||(noted=tones[id]=[],bufs[id]=[0,1,2].map(v=>{const d=DRAW[id](v),n=d.length;scale(d,PEAK/peak(d));for(let i=0;i<200;i++)d[n-1-i]*=i/200;
 const b=ctx.createBuffer(1,n,SR);b.getChannelData(0).set(d);return b}));
/* the spoken words and imported sounds: their peak is already at the top, so raise the quieter part after it by pow. The
   gain follows the loudness slowly (over 25 ms), never the wave itself, which would put overtones on it */
function lift(b,pow=.7){
 norm(b,1);const d=b.getChannelData(0),n=d.length,w=Math.round(b.sampleRate*.0125),top=new Float32Array(n),q=[];
 for(let i=0,j=0;i<n;i++){for(;j<n&&j<=i+w;j++){const a=Math.abs(d[j]);while(q.length&&Math.abs(d[q[q.length-1]])<=a)q.pop();q.push(j)}while(q[0]<i-w)q.shift();top[i]=Math.min(4,Math.max(Math.abs(d[q[0]]),1e-4)**-pow)}
 let sum=0,c=0;const g=new Float32Array(n);for(let i=-w;i<n;i++){if(i+w<n){sum+=top[i+w];c++}if(i-w-1>=0){sum-=top[i-w-1];c--}if(i>=0)g[i]=sum/c}
 for(let i=0;i<n;i++)d[i]*=g[i];return norm(b)}
/* PEAK is also where the limiter in setupAudio starts to round, so one sound alone is never bent */
const PEAK=.9;
function norm(b,peak=PEAK){const d=b.getChannelData(0);let mx=0;for(let i=0;i<d.length;i++)mx=Math.max(mx,Math.abs(d[i]));if(mx>0){const k=peak/mx;for(let i=0;i<d.length;i++)d[i]*=k}return b}
const b64=s=>{const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer};
const decode=ab=>new Promise((res,rej)=>{const p=ctx.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej)});
function setupAudio(){
 if(ready)return ready;
 ctx=window.TritoneAudio.ctx();
 master=ctx.createGain();
 /* clicks that land together add up past full scale: round them off instead of letting them crackle */
 const lim=ctx.createWaveShaper(),cv=new Float32Array(4097);for(let i=0;i<4097;i++){const x=(i/2048-1)*4,a=Math.abs(x);cv[i]=a<=PEAK?x:Math.sign(x)*(PEAK+(1-PEAK)*Math.tanh((a-PEAK)/(1-PEAK)))}
 const pre=ctx.createGain();pre.gain.value=.25*Math.SQRT2;/* the panners take 3 dB off a centred sound */lim.curve=cv;master.connect(pre);pre.connect(lim);lim.connect(ctx.destination);
 /* what was just played, for the tuner to compare with what it hears */
 played=ctx.createAnalyser();played.fftSize=32768;const none=ctx.createGain();none.gain.value=0;lim.connect(played);played.connect(none);none.connect(ctx.destination);
 for(const c of CH){const g=ctx.createGain(),pn=ctx.createStereoPanner?ctx.createStereoPanner():null;
  if(pn){g.connect(pn);pn.connect(master)}else g.connect(master);chans[c]={g,pn}}
 applyMix();
 const c0=ctx,cut='Stopped: the audio was interrupted. Tap Play to carry on.';
 c0.addEventListener('statechange',()=>{if(ctx!==c0||!T||T.calib||c0.state==='running')return;
  /* the tuner opening or closing its microphone pauses the audio for a moment: wake it and carry on */
  if(!window.TritoneMic.moving())return stop(cut);
  c0.resume().catch(()=>{});setTimeout(()=>{if(ctx===c0&&T&&c0.state!=='running')stop(cut)},2000)});
 ready=(async()=>{
  for(const c of CH)if(DRAW[sndOf(c)])bufOf(sndOf(c));
  /* the rest one at a time, so the page stays quick; one that is asked for sooner is made on the spot */
  Object.keys(DRAW).forEach((id,i)=>setTimeout(()=>{if(ctx)bufOf(id)},200+i*60));
  const V=window.TRITONE_VOICE||{};
  await Promise.all(Object.keys(V).map(async w=>{try{voice[w]=lift(await decode(b64(V[w])))}catch(e){}}));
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
 if(s==='voice')return(word&&voice[word])||bufOf('wood')[v];
 if(user.has(s))return user.get(s).buf||bufOf('wood')[v];
 return bufOf(DRAW[s]?s:'wood')[v]}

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
 return lift(o)}
/* the names of your own sounds are needed at once, or a saved choice would look unknown; the audio itself can wait */
let named=false;
async function loadNames(){try{for(const x of await req((await store('readonly')).getAll()))if(!user.has(x.id))user.set(x.id,{name:x.name})}catch(e){}
 named=true;buildSoundSelects();renderUserList();refresh()}
async function loadUser(){try{const all=await req((await store('readonly')).getAll());
 for(const r of all){try{user.set(r.id,{name:r.name,buf:prep(await decode(r.data.slice(0)))})}catch(e){}}}catch(e){}}
const sndMsg=t=>$('mSndMsg').textContent=t;/* by the boxes: the panel covers the usual message line */
async function importFile(f){
 sndMsg('');await setupAudio();
 if(f.size>8e6){sndMsg('That file is too big. Use a sound under 8 MB.');return}
 const data=await f.arrayBuffer();let buf;
 try{buf=prep(await decode(data.slice(0)))}catch(e){sndMsg('That file could not be read as audio. Try a .wav or .mp3.');return}
 const id='u'+Date.now().toString(36),name=f.name.replace(/\.[^.]+$/,'').slice(0,24)||'Sample';
 user.set(id,{name,buf});M.snd=M.own=id;save();/* a new sound is the one you want to hear */
 try{await req((await store('readwrite')).put({id,name,data}))}catch(e){sndMsg('Imported for this visit only: this browser would not store it.')}
 buildSoundSelects();renderUserList();refresh();hear()}
async function removeUser(id){
 user.delete(id);for(const c of CH)if(M.mix[c].snd===id)M.mix[c].snd=DEF.mix[c].snd;if(M.snd===id)M.snd='wood';save();
 try{await req((await store('readwrite')).delete(id))}catch(e){}
 buildSoundSelects();renderUserList();refresh()}

/* ---------- transport ---------- */
let T=null;            /* the running transport */
let hearN=0;           /* counts previews, so only the newest one plays */
let stageOn=false;     /* stage mode keeps the screen awake whatever the setting */
let wk=null;
function timerOn(){
 if(!wk){try{wk=new Worker(URL.createObjectURL(new Blob(['let i=0;onmessage=e=>{clearInterval(i);if(e.data)i=setInterval(()=>postMessage(0),e.data)}'],{type:'text/javascript'})));wk.onmessage=tick}
  catch(e){wk={postMessage:ms=>{clearInterval(wk.i);if(ms)wk.i=setInterval(tick,ms)}}}}
 wk.postMessage(25)}
const timerOff=()=>wk&&wk.postMessage(0);
const srcs=new Map();let heardTo=0;/* what is sounding or about to, and when the last of it ends */

/* the time a sound scheduled for audio time t is heard, in the same frame as heardNow() */
function heardNow(){
 const ts=ctx.getOutputTimestamp&&ctx.getOutputTimestamp();
 if(ts&&ts.performanceTime>0&&ts.contextTime>0)return ts.contextTime+(performance.now()-ts.performanceTime)/1000;
 return ctx.currentTime-(ctx.outputLatency||ctx.baseLatency||0)}
const evTime=e=>heardNow()-Math.max(0,performance.now()-e.timeStamp)/1000;
const userLat=()=>M.lat/1000;

async function start(opt={}){
 fixMeter();
 window.TritoneTuner.hush();/* a recording playing back would fight the beat */
 await setupAudio();
 if(ctx.state!=='running'){try{await ctx.resume()}catch(e){}}
 hearN++;hardStop();/* a preview still sounding stops too */
 /* playback mode keeps clicking with the ring switch on silent, but it blocks the microphone, so only when no mic is open */
 if(navigator.audioSession&&!micOn&&!window.TritoneMic.live())try{navigator.audioSession.type='playback'}catch(e){}
 const t0=ctx.currentTime+.08;
 T={t0,next:t0,pc:0,anchor:t0,an:0,apd:0,pulse:0,vis:[],grid:[],calib:opt.calib||null};
 timerOn();tick();
 setPlaying(true);
 if(app.haptic&&M.hap.on)tell({warm:1});
 wake(true);
 lockPlayer('playing');
}
function hardStop(){
 timerOff();const now=ctx?ctx.currentTime:0;
 /* what has not begun is dropped; what is ringing fades at once, so a bell does not end in a tick */
 for(const[s,{g,at}]of srcs){try{if(at>now)s.stop(now);else{g.gain.cancelScheduledValues(now);g.gain.setTargetAtTime(0,now,.012);s.stop(now+.08)}}catch(e){}}srcs.clear();heardTo=Math.min(heardTo,now+.08);
 T=null}
function stop(msg){
 const was=!!T,calib=T&&T.calib;hardStop();setPlaying(false);wake(false);
 lockPlayer(was&&document.hidden?'paused':'none');
 if(calib&&calib.done)calib.done(false);
 status(msg||'');
}

const bpmNow=()=>T.calib?T.calib.bpm:M.bpm;
const pulseDur=b=>60/b;/* one click a beat, whatever the meter: 100 BPM in 6/8 is 100 eighths */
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
 const t=T.next,p=T.pulse,cal=T.calib;
 const num=cal?4:M.num;
 if(p===0&&!cal){T.fillBar=!!T.fillReq;T.fillReq=false}
 const bpm=bpmNow();
 const pd=cal?60/bpm:pulseDur(bpm);
 if(cal){
  play(null,p===0?0:1,t,1);T.grid.push({t});T.vis.push({t,pulse:p,num:4,pd,k:1,lvl:p?2:3,cal:1});
 }else{
  const fill=T.fillBar;
  const lvl=fill?3:M.acc[p];
  const k=M.sub*M.subIn;
  if(lvl>0)playBeat(p,t+(M.feel[0]||0)/1000,lvl);
  T.vis.push({t,pulse:p,num,pd,k,lvl,mute:lvl===0,fill});
  if(fill){ /* a fill: a bar of rising sixteenths over every beat accented */
   for(let j=1;j<4;j++){const tt=t+j/4*pd;play('sub',1,tt,.4+.6*((p*4+j)/(num*4)));T.vis.push({t:tt,sub:j,k:4,pulse:p})}
  }else if(k>1){
   const words=COUNTSUB[k];
   for(let j=1;j<k;j++){
    const tt=t+subPos(j,k)*pd+(M.feel[j]||0)/1000;
    const g=(M.subIn>1&&j%M.subIn===0)?1:M.subIn>1?.6:.85;
    if(lvl>0)play('sub',2,tt,g,words&&words[j-1]);
    T.vis.push({t:tt,sub:j,k,pulse:p,mute:lvl===0});}}
  M.poly.forEach((v,i)=>{if(!v.on)return;const n=v.n;
   for(let m=0;m<n;m++){const fr=m/n*num;if(fr<p||fr>=p+1)continue;
    const tt=t+(fr-p)*pd;playVoice(i,m,tt);
    T.vis.push({t:tt,poly:i,m})}});
 }
 /* each pulse time is the anchor plus a whole number of pulses, recomputed, never summed;
    the anchor moves only when the pulse length changes */
 if(pd!==T.apd){T.anchor=t;T.an=T.pc;T.apd=pd}
 T.pc++;T.next=T.anchor+(T.pc-T.an)*pd;
 if(++T.pulse>=num)T.pulse=0;
}
/* beat p of the bar in the main sound. An accent anywhere takes the first drawing, so it is heard as an accent and not just
   a little louder. Kick and snare take turns, as on a kit, and so do a pendulum's tick and tock. The turns are counted
   through the bar, or through each group when the meter has groups; a snare that is accented gets the kick as well */
function playBeat(p,t,lvl){
 const gs=groupStarts(),g=gs.filter(s=>s<=p).length-1,inGroup=p-gs[g],whole=gs.length===M.num,i=whole?p:inGroup,n=whole?M.num:M.groups[g];
 const ch=p?'beat':'down',s=sndOf(ch),word=String(M.count==='group'?inGroup+1:p+1),high=!p||lvl===3;
 if(s!=='drum')return play(ch,high?0:s==='pendulum'&&i%2&&M.sub*M.subIn===1?2:1,t,LV[lvl],word);
 const kick=i%2===0&&(!i||i<n-1);
 if(kick||high)play(ch,0,t,LV[lvl]*(high?1:.8));if(!kick)play(ch,1,t,LV[lvl])}
/* hit m of polyrhythm voice i. A bell rings for the first hit whatever its pitch, or it would never be heard */
function playVoice(i,m,t){const c='p'+(i+1);play(c,!m&&sndOf(c)==='bell'?0:M.poly[i].pitch,t,m?.78:1,String(m+1))}
/* clicks that come fast are cut shorter, down to 20 ms, so each one stays separate and the tuner can hear a string
   between them. 0: slow enough to play in full */
function cutAt(){const gap=60/M.bpm*M.num/(M.num*M.sub*M.subIn+M.poly.reduce((a,v)=>a+(v.on?v.n:0),0));return gap<.25?Math.max(.02,gap*.3):0}
let openHat=null;const bells=new Map();/* pitch -> when a bell at that pitch has died away */
function play(ch,v,t,gain,word){
 if(ch&&!M.sound)return;/* silent on purpose: flash or vibrate only */
 /* ch null: calibration clicks, which skip the mixer so a muted channel cannot hide them */
 /* the sound is the same whether or not the tuner is listening: the tuner takes the clicks out itself (deClick in index.html) */
 const b=ch?bufFor(ch,v,word):bufOf('tick')[v];if(!b)return;
 const id=ch&&sndOf(ch),own=id&&(id==='voice'||user.has(id)),at=Math.max(t,ctx.currentTime),s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;g.gain.value=gain;
 /* the spoken count keeps its own voice */const pt=id&&id!=='voice'?M.pitch+(M.mix[ch].pitch||0):0,rate=2**(pt/12);if(pt)s.playbackRate.value=rate;
 /* the bell rings on, and an open hi-hat until the next one shuts it */
 const rings=!v&&(id==='bell'||id==='hat'),cut=id&&!own&&!rings?cutAt():0;if(cut){g.gain.setValueAtTime(gain,at+cut-.01);g.gain.linearRampToValueAtTime(0,at+cut)}
 if(id==='hat'){if(openHat&&at>openHat.at+.03&&at<openHat.at+.7)openHat.g.gain.setTargetAtTime(0,at,.006);if(rings)openHat={g,at}}
 else if(rings)bells.set(rate,at+1.9/rate+.4);
 s.connect(g);g.connect(ch?chans[ch].g:master);
 s.start(at);srcs.set(s,{g,at});heardTo=Math.max(heardTo,at+b.duration/rate);if(window.TritoneMetro&&TritoneMetro.log)TritoneMetro.log.push({ch,v,t,gain,word,id});s.onended=()=>{srcs.delete(s);g.disconnect()}}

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

/* ---------- the microphone, to measure its delay ---------- */
let micOn=null;         /* {stream,node,src} */
const onTap=heard=>{if(T&&T.calib)T.calib.tap(heard)};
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
const micOnset=f=>{if(micCal)micCal(f)};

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
  if(ds.length>=10){ds.sort((a,b)=>a-b);M.micLat=Math.round(ds[5]);save();micCal=null;stop('Microphone latency set to '+M.micLat+' ms.');showLat();micStop()}};
 await start({calib:{bpm:80,tap:()=>{},done:()=>{micCal=null}}});
 setTimeout(()=>{if(micCal){micCal=null;stop('No clicks heard. Turn the volume up and try again.');micStop()}},12000)}

/* ---------- UI ----------
   Main screen: tool bar, beat display, tempo, a rhythm strip and the transport.
   Quick sheets (meter, rhythm) open over the bottom so the beat stays in view;
   drawers (sound, settings) hold the deeper controls.
   None of this touches the scheduler: it only reads and writes M. */
const ICON={
 sound:'<path d="M6 4v16M12 4v16M18 4v16"/><path d="M3.5 14h5M9.5 8h5M15.5 16h5" stroke-width="3"/>',
 settings:'<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
 lock:'<rect x="5" y="11" width="14" height="9"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
 unlock:'<rect x="5" y="11" width="14" height="9"/><path d="M8 11V8a4 4 0 0 1 7.6-1.7"/>',
 close:'<path d="M6 6l12 12M18 6L6 18"/>'};
const ico=(n,cls='')=>`<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true">${ICON[n]}</svg>`;
const MINUS='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11h14v2.4H5z" fill="currentColor"/></svg>';
const PLUS='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.8 5h2.4v6h5.8v2.4h-5.8V19h-2.4v-5.6H5V11h5.8z" fill="currentColor"/></svg>';
const PLAY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>';
const STOP='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6h12v12H6z" fill="currentColor"/></svg>';
const seg=(id,opts,cur,label)=>`<div class="seg mseg" role="group" aria-label="${esc(label)}" id="${id}">${opts.map(([v,t,a])=>`<button data-v="${esc(v)}" aria-pressed="${String(v)===String(cur)}"${a?` aria-label="${esc(a)}"`:''}>${t}</button>`).join('')}</div>`;
const slider=(id,label,min,max,step)=>`<label class="mrange"><span class="mrl"><span class="mk">${label}</span><b id="${id}V"></b></span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}"></label>`;
const layer=(id,title,kind,body)=>`<section class="mlayer ${kind}" id="L-${id}" role="dialog" aria-modal="true" aria-labelledby="L-${id}-h" hidden><header class="mlh"><h2 id="L-${id}-h">${title}</h2><button class="ib mclose" data-close aria-label="Close ${esc(title)}">${ico('close')}</button></header><div class="mlb">${body}</div></section>`;
const fold=(title,hint,body,id='')=>`<details class="mdet"${id?` id="${id}"`:''}><summary><h3>${title}</h3><span class="mk">${hint}</span></summary><div class="mdb">${body}</div></details>`;
const group=(title,body,id='')=>`<div class="mgrp"${id?` id="${id}"`:''}><h3>${title}</h3>${body}</div>`;
const CHEV='<svg class="lc" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>';
const sw=(id,name)=>`<button class="li" id="${id}"><span>${name}</span><i class="sw"></i></button>`;
/* a line in Settings: its choices open under it (TritoneRows in index.html) */
const row=(id,title,body,val='')=>`<div class="lf"><button class="li" id="r-${id}" aria-expanded="false" aria-controls="p-${id}"><span>${title}</span><b class="lv"${val?` id="${val}"`:''}></b>${CHEV}</button><div class="lp" id="p-${id}" hidden>${body}</div></div>`;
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

 <div class="mquick" role="group" aria-label="Rhythm and sound">
  <button class="mq" data-open="meter"><span class="mk">Meter</span><b id="qMeter"></b></button>
  <button class="mq" data-open="rhythm"><span class="mk">Subdivision<span class="mqx"> / Polyrhythm</span></span><b id="qSub"></b></button>
  <button class="mq" data-open="sound"><span class="mk">Sound</span><b id="qSnd"></b></button>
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
 ${fold('Metric modulation','by note value',`<div class="mmod"><label><span class="mk">Old</span><select class="sel" id="modFrom">${NOTEVAL.map(([n])=>`<option>${n}</option>`).join('')}</select></label><span class="meq">=</span>
  <label><span class="mk">New</span><select class="sel" id="modTo">${NOTEVAL.map(([n])=>`<option>${n}</option>`).join('')}</select></label></div>
  <div class="mline"><span class="mk">New tempo <b id="modRes"></b></span><button class="mbtn" id="modApply">Apply</button></div>`)}`)}
${layer('rhythm','Subdivision / Polyrhythm','msheet',`
 <span class="mk">Split each beat into</span>${seg('mSub',[1,2,3,4,5,6,7,8].map(k=>[k,k===1?'Off':k]),M.sub,'Subdivision')}
 <div class="mstack" id="rSubMore">
  <span class="mk">Split each again (nested tuplets)</span>${seg('mSubIn',[[1,'No'],[2,'×2'],[3,'×3']],M.subIn,'Nested tuplet')}
  <div id="rSwing">${slider('mSwing','Swing',50,75,1)}<span class="mticks"><i>Straight 50%</i><i>Triplet 67%</i><i>Heavy 75%</i></span></div>
  <p class="mnote" id="rSwingNote">Swing needs 2, 4, 6 or 8 per beat.</p>
  ${fold('Micro-timing','push or lay back, ms',`<div class="mfeel" id="mFeel"></div>`)}
 </div>
 ${group('Polyrhythm',`<div class="msnds" id="mPolyPre" role="group" aria-label="Polyrhythms to try"><button data-i="-1">Off</button>${POLYS.map(([n,b,...v],i)=>`<button data-i="${i}">${n}<small>${ratio([b,...v.map(x=>x[0])])}</small></button>`).join('')}</div><div id="mPolyEd"></div>`,'rPoly')}`)}
${layer('sound','Sound','msheet',`
 <div class="msnds" id="mSnds" role="group" aria-label="Main sound"></div><p class="mnote" id="mSndMsg" role="status"></p>
 <div class="mline" id="mCountRow"><span class="mk">Count numbers</span>${seg('mCount',[['bar','Through the bar'],['group','Per group']],M.count,'Counting')}</div>
 <div id="mPitRow">${slider('mPit','Pitch',-12,12,1)}<span class="mticks"><i>Lower</i><i>Higher</i></span></div>
 ${slider('mMaster','Volume',0,1,0.01)}
 ${fold('Mixer','level and sound of each part',`<div id="mMix"></div><p class="mnote" id="mMixNote"></p>`,'fMix')}
 ${fold('Your sounds','import your own',`<label class="mbtn ghost mfile">Import .wav or .mp3<input type="file" id="mFile" accept="audio/*,.wav,.mp3"></label><ul class="muser" id="mUser"></ul>`)}`)}
${layer('settings','Metronome settings','drop',`
 <div class="lg" role="group" aria-label="How the beat reaches you">${sw('bSound','Play sound')}${sw('bScreen','Flash screen')}${sw('bLight','Camera light')}
  <p class="mnote" id="sigN" role="status"></p>
  <div class="msub" id="fOpts">${seg('fWhich',[['all','Every beat'],['down','Downbeat only']],M.flash.which,'Flash on')}
   ${slider('fAmt','Flash strength',0.1,1,0.05)}
   <p class="mnote">Fast flashing can trigger seizures in people with photosensitive epilepsy.</p></div>
  ${sw('bVib','Vibrate')}
  <div class="msub" id="hOpts">${slider('hAmt','Vibration length',0.3,2,0.1)}
   <label class="mchk"><input type="checkbox" id="hSubs"><span>Small buzz on subdivisions</span></label></div>
  <button class="li" data-open="sound"><span>Sound</span><b class="lv" id="oSnd"></b>${CHEV}</button></div>
 <div class="lg">
  ${row('view','Beats',seg('mView',[['bars','Bars'],['ring','Ring'],['pend','Pendulum']],M.view,'Beat display style'))}
  ${row('barS','Long bar',seg('mBarS',[['flash','Flash'],['pend','Pendulum']],M.bar,'Long bar style'))}
  <label class="li"><span>Accent colors</span><input type="checkbox" class="sw" role="switch" id="mBarC"></label>
  <label class="li"><span>Keep screen on</span><input type="checkbox" class="sw" role="switch" id="mWake"></label></div>
 <div class="lg">
  ${row('time','Bluetooth delay',`<div class="mdb">${slider('mLat','Output delay',-200,200,1)}
   <div class="mbtns"><button class="mbtn ghost" id="mCalT">Tap to calibrate</button><button class="mbtn ghost" id="mCalM">Measure mic</button></div>
   <span class="mk" id="calN"></span>
   <button class="mtap" id="mCalPad" hidden>Tap with the click<span>or press Space</span></button>
   <div class="mline"><span class="mk">Microphone delay</span><b class="mval" id="mMicLatV"></b></div></div>`,'latV')}
  ${row('keys','Keys, pedals, MIDI',`<div class="mdb"><div class="mkeys" id="mKeys"></div>
   <label class="mchk"><input type="checkbox" id="midiOn"><span>Listen to MIDI controllers <span class="mk" id="midiN"></span></span></label></div>`,'kSum')}
  <button class="li" id="mTour"><span>Tutorial</span>${CHEV}</button></div>`)}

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
const sliderBind=(id,get,set,show)=>{const el=$(id);el.value=get();$(id+'V').textContent=show(get());el.addEventListener('input',()=>{set(+el.value);$(id+'V').textContent=show(+el.value);save();refreshSoon()})};
let stT=0;
const status=t=>{$('mStat').textContent=t||'';clearTimeout(stT);if(t)stT=setTimeout(()=>{if($('mStat').textContent===t)$('mStat').textContent=''},9000)};
let rq=0;const refreshSoon=()=>{cancelAnimationFrame(rq);rq=requestAnimationFrame(refresh)};

/* ---------- layers: quick sheets and drawers ---------- */
const rows=TritoneRows($('L-settings'));
let openL=null,lastFocus=null;
function openLayer(n,go){
 if(stageOn)return;
 const from=openL?lastFocus:document.activeElement;/* from Settings into another sheet: closing goes back to the main screen */
 if(openL&&openL!==n)closeLayer(true);
 const el=$('L-'+n);if(!el)return;
 lastFocus=from;openL=n;
 el.hidden=false;$('mScrim').hidden=false;
 requestAnimationFrame(()=>{el.classList.add('open');$('mScrim').classList.add('open')});
 const tgt=go&&$(go);
 if(tgt){if(tgt.matches('details'))tgt.open=true;tgt.scrollIntoView({block:'start'});}
 (el.querySelector('[data-close]')).focus({preventScroll:!!tgt});
}
function closeLayer(quick){
 if(!openL)return;const el=$('L-'+openL);openL=null;
 if(!T){hearN++;hardStop()}/* a preview does not outlast its panel */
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
let barNote='';/* a fill, shown in place of BPM */
function showTempo(){
 const txt=fmt(M.bpm);
 $('mBpmV').textContent=txt;$('mBpmV').style.setProperty('--d',Math.max(3,txt.length));$('mBpmV').setAttribute('aria-valuenow',txt);$('sgBpm').textContent=txt;$('sgBpm').style.setProperty('--d',Math.max(2,txt.length));
 syncStrip();
 $('mMark').textContent=$('sgMark').textContent=marking(M.bpm);
 $('mUnitL').textContent=barNote||'BPM';
 $('qMetN').textContent=txt;
 updMod()}
root.addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(b&&b.closest('.mtempo,.mstage'))setBpm(M.bpm+(+b.dataset.d))});
/* hold a nudge button to keep going */
root.querySelectorAll('.mnudge,.sgn').forEach(b=>{let rt=0,iv=0;
 const end=()=>{clearTimeout(rt);clearInterval(iv)};
 b.addEventListener('pointerdown',()=>{end();rt=setTimeout(()=>{iv=setInterval(()=>setBpm(M.bpm+(+b.dataset.d)),70)},450)});
 ['pointerup','pointercancel','pointerleave'].forEach(t=>b.addEventListener(t,end))});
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
$('mTour').onclick=()=>{closeLayer(true);window.TritoneTour('metro')};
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
function cycleAcc(i){M.acc[i]=({3:0,0:1,1:2,2:3})[M.acc[i]]??2;save();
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
  <span class="mk">per bar</span>${seg('pP'+i,[[0,'High'],[1,'Mid'],[2,'Low']],v.pitch,'Pitch of voice '+(i+2))}<label class="mps"><span class="mk">Sound</span><select class="sel" data-k="snd" aria-label="Sound of voice ${i+2}"></select></label></div></div>`).join('');polySnds();
 M.poly.forEach((v,i)=>segBind('pP'+i,x=>{v.pitch=+x;save()}))}
const polySnds=()=>$('mPolyEd').querySelectorAll('select').forEach((sl,i)=>{sl.innerHTML=soundOptions(false);sl.value=M.mix['p'+(i+1)].snd});/* the same choice as in the mixer */
$('mPolyEd').addEventListener('change',e=>{const r=e.target.closest('.mpoly');if(!r)return;const v=M.poly[+r.dataset.i];
 if(e.target.dataset.k==='on'){v.on=e.target.checked;r.classList.toggle('on',v.on)}if(e.target.dataset.k==='n'){v.n=clamp(Math.round(+e.target.value)||v.n,1,16);e.target.value=v.n}if(e.target.dataset.k==='snd')M.mix['p'+(+r.dataset.i+1)].snd=e.target.value;save();refresh();buildCells();buildMix()});
$('mPolyEd').addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(!b)return;const r=b.closest('.mpoly'),v=M.poly[+r.dataset.i];
 v.n=clamp(v.n+(b.dataset.k==='up'?1:-1),1,16);r.querySelector('input[data-k=n]').value=v.n;save();refresh();buildCells()});

/* which one is on: its number, -1 when no voice is on, -2 for one of the player's own */
function polyNow(){const on=M.poly.filter(v=>v.on).map(v=>v.n);if(!on.length)return-1;
 const i=M.sub*M.subIn>1?-1:POLYS.findIndex(([,b,...v])=>b===M.num&&v.map(x=>x[0]).join()===on.join());return i<0?-2:i}
/* a preset changes the meter, the subdivision and the voices; Off gives back what was there before the first one */
const PV=['p1','p2','p3'];let before=null;
$('mPolyPre').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const i=+b.dataset.i,was=polyNow();
 if(i>=0){
  if(was<0){const{num,den,groups,acc,sub,subIn,feel,poly}=M;before=structuredClone({M:{num,den,groups,acc,sub,subIn,feel,poly},mix:PV.map(c=>({snd:M.mix[c].snd,pitch:M.mix[c].pitch||0}))})}
  const[,n,...vs]=POLYS[i];Object.assign(M,{num:n,den:4,groups:null,acc:null,sub:1,subIn:1,feel:[]});
  M.poly.forEach((v,j)=>{const x=vs[j];v.on=!!x;if(x){v.n=x[0];v.pitch=x[2];Object.assign(M.mix[PV[j]],{snd:x[1],pitch:x[3]||0})}});
 }else{
  if(was>=0&&before){Object.assign(M,before.M);PV.forEach((c,j)=>Object.assign(M.mix[c],before.mix[j]))}
  before=null;for(const v of M.poly)v.on=false}
 save();refresh();buildCells();buildPolyEd();buildMix();$('mGrpIn').value='';readGroups();
 if(T){if(!T.calib)start()}else i<0?hardStop():hearBar()});

/* ---------- sound & mixer ---------- */
function soundOptions(withPack){
 return(withPack?'<option value="pack">Main sound</option>':'')+SOUNDS.map(([v,n])=>`<option value="${v}">${n}</option>`).join('')+
  [...user].map(([id,u])=>`<option value="${id}">${esc(u.name)}</option>`).join('')}
function buildSoundSelects(){
 const all=[...SOUNDS,...[...user].map(([id,u])=>[id,u.name])];if(named&&!all.some(x=>x[0]===M.snd))M.snd='wood';
 if(user.has(M.snd))M.own=M.snd;
 $('mSnds').innerHTML=[...SOUNDS,['own','Custom']].map(([v,n])=>`<button data-v="${v}">${n}</button>`).join('');markSnd();
 buildMix();polySnds()}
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
 $('mMix').querySelectorAll('select').forEach(sl=>{const c=sl.closest('.mxr').dataset.c;sl.value=M.mix[c].snd;if(named&&sl.value!==M.mix[c].snd){M.mix[c].snd=DEF.mix[c].snd;sl.value=M.mix[c].snd}})}
$('mMix').addEventListener('input',e=>{const r=e.target.closest('.mxr'),k=e.target.dataset.k;if(!r||!['v','p','pitch'].includes(k))return;const c=r.dataset.c,x=M.mix[c];
 x[k]=+e.target.value;e.target.closest('label').querySelector('b').textContent=k==='v'?Math.round(x.v*100)+'%':k==='p'?panTxt(x.p):pitTxt(x.pitch);r.querySelector('.mxs').textContent=mixSum(c);applyMix();save()});
$('mMix').addEventListener('change',e=>{const r=e.target.closest('.mxr');if(!r||e.target.dataset.k!=='snd')return;M.mix[r.dataset.c].snd=e.target.value;r.querySelector('.mxs').textContent=mixSum(r.dataset.c);polySnds();save();refresh()});
$('mMix').addEventListener('click',e=>{
 const n=e.target.closest('.mxn');if(n){const d=$(n.getAttribute('aria-controls')),o=d.hidden;d.hidden=!o;n.setAttribute('aria-expanded',o);return}
 const b=e.target.closest('.mms');if(!b)return;const x=M.mix[b.closest('.mxr').dataset.c];x[b.dataset.k]=!x[b.dataset.k];b.setAttribute('aria-pressed',x[b.dataset.k]);applyMix();save();refresh()});
/* choosing a sound, a pitch or a polyrhythm plays it, unless the metronome is already going */
async function preview(fn){const n=++hearN;if(T)return;await setupAudio();if(navigator.audioSession&&!micOn&&!window.TritoneMic.live())try{navigator.audioSession.type='playback'}catch(e){}
 if(ctx.state!=='running')await ctx.resume().catch(()=>{});if(T||n!==hearN)return;
 hardStop();fn(ctx.currentTime+.03)}
const hear=()=>preview(t=>{playBeat(0,t,3);playBeat(1,t+.4,2)});
/* one bar, up to where the voices meet again; a very slow bar is cut after 6 seconds */
const hearBar=()=>preview(t=>{const bar=M.num*pulseDur(M.bpm);
 const line=(n,hit)=>{for(let m=0;m<=n;m++){const s=m/n*bar;if(s<=6)hit(m%n,t+s)}};
 line(M.num,(m,s)=>{if(M.acc[m])playBeat(m,s,M.acc[m])});
 M.poly.forEach((v,i)=>{if(v.on)line(v.n,(m,s)=>playVoice(i,m,s))})});
/* Custom is one box for all imported sounds: it plays the last one used, and asks for a file when there is none */
const isOwn=()=>!SOUNDS.some(s=>s[0]===M.snd);
function markSnd(){$('mSnds').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===(isOwn()?'own':M.snd)));
 $('mUser').querySelectorAll('[data-use]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.use===M.snd))}
function useSnd(id){sndMsg('');M.snd=id;if(user.has(id))M.own=id;markSnd();save();refresh();hear()}
$('mSnds').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;let v=b.dataset.v;
 if(v==='own'){v=user.has(M.own)?M.own:[...user.keys()].pop();if(!v)return $('mFile').click()}
 useSnd(v)});
sliderBind('mPit',()=>M.pitch,v=>M.pitch=v,v=>v?(v>0?'+':'−')+Math.abs(v)+(Math.abs(v)===1?' semitone':' semitones'):'Normal');
$('mPit').addEventListener('change',hear);
segBind('mCount',v=>{M.count=v;save()});
sliderBind('mMaster',()=>M.master,v=>{M.master=v;applyMix()},v=>Math.round(v*100)+'%');
$('mFile').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)importFile(f)});
function renderUserList(){$('mUser').innerHTML=[...user].map(([id,u])=>`<li><button class="muse" data-use="${id}" aria-pressed="${id===M.snd}">${esc(u.name)}</button><button class="mbtn ghost" data-del="${id}" aria-label="Remove ${esc(u.name)}">Remove</button></li>`).join('')||'<li class="mnote">None yet.</li>'}
$('mUser').addEventListener('click',e=>{const u=e.target.closest('[data-use]');if(u)return useSnd(u.dataset.use);const b=e.target.closest('[data-del]');if(b)removeUser(b.dataset.del)});

/* ---------- settings: latency, flash, vibration, screen, keys ---------- */
function showLat(){$('mLat').value=M.lat;$('mLatV').textContent=$('latV').textContent=(M.lat>0?'+':'')+M.lat+' ms';$('mMicLatV').textContent=M.micLat==null?'not measured':M.micLat+' ms'}
$('mLat').addEventListener('input',e=>{M.lat=+e.target.value;save();showLat()});
$('mCalT').onclick=calibrateTap;$('mCalM').onclick=calibrateMic;
$('mCalPad').addEventListener('pointerdown',e=>{e.preventDefault();if(T&&T.calib)onTap(evTime(e))});
segBind('fWhich',v=>{M.flash.which=v;save()});
sliderBind('fAmt',()=>M.flash.amt,v=>M.flash.amt=v,v=>Math.round(v*100)+'%');
/* the iPhone app offers its own vibration and light (TerzoApp.swift); Safari has neither */
const app=window.TerzoNative||{},tell=m=>{try{webkit.messageHandlers.terzo.postMessage(m)}catch(e){}};
const touch=matchMedia('(any-pointer:coarse)').matches,canVib=!!app.haptic||('vibrate'in navigator&&touch);
const buzz=(ms,wait=0)=>app.haptic?tell({vibrate:Math.round(ms),wait:Math.max(0,Math.round(wait*1000))}):canVib&&navigator.vibrate(Math.round(ms));
/* one beat or subdivision, felt; wait: seconds until it is heard. Short enough that quick ones stay apart */
function feel(v,wait){
 if(v.mute||v.poly!=null||!M.hap.on||!canVib||(v.sub!=null&&!M.hap.subs))return;
 const gap=pulseDur(bpmNow())/(M.hap.subs?v.k||1:1),ms=app.haptic?(v.sub!=null?40:v.pulse===0?130:90):(v.sub!=null?8:v.pulse===0?55:25);
 buzz(Math.min(ms*M.hap.amt,gap*600),wait)}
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
/* how the beat reaches you, in any mix: the switches at the top of Settings */
const SIG={
 bSound:[()=>M.sound,on=>{M.sound=on}],
 bScreen:[()=>M.flash.on,on=>{M.flash.on=on}],
 bLight:[()=>M.torch,async on=>{if(await torchOn(on))M.torch=on}],
 bVib:[()=>M.hap.on&&canVib,on=>{M.hap.on=on;if(on)buzz(app.haptic?130:40)}]};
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
 if(a==='toggle'&&T&&T.calib){onTap(evTime(e));return}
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
function togglePlay(){if(T)stop();else{status('');start()}}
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
 const cur=M.groups.join('+');for(const x of[defGroups(M.num,M.den),M.groups])if(!opts.some(g=>g.join('+')===x.join('+')))opts.push(x);/* the usual grouping and the one in use are always offered */
 $('mGroups').innerHTML=opts.map(g=>{const k=g.join('+');return`<button data-g="${k}" aria-pressed="${k===cur}">${g.length===M.num?'Every beat':k}</button>`}).join('');
 $('qMeter').textContent=M.num+'/'+M.den;/* the bars show the grouping */
 const k=M.sub*M.subIn;
 segSet('mSub',M.sub);segSet('mSubIn',M.subIn);
 $('mSwing').value=M.swing;$('mSwingV').textContent=fmt(M.swing)+'%';
 $('rSubMore').hidden=k<2;$('rSwing').hidden=k%2!==0;$('rSwingNote').hidden=k%2===0;
 const on=M.poly.filter(v=>v.on).map(v=>v.n),pn=polyNow();
 for(const b of $('mPolyPre').children)b.setAttribute('aria-pressed',+b.dataset.i===pn);
 $('qSub').textContent=[k>1&&subName(M.sub)+(M.subIn>1?' ×'+M.subIn:''),on.length&&ratio([...on,M.num])].filter(Boolean).join(' · ')||'Off';
 $('qSub').classList.toggle('long',$('qSub').textContent.length>10);
 buildFeel();
 $('mCountRow').hidden=!CH.some(c=>sndOf(c)==='voice');$('mPitRow').hidden=['down','beat','sub'].every(c=>sndOf(c)==='voice');
 for(const id in SIG)$(id).setAttribute('aria-pressed',!!SIG[id][0]());
 $('fOpts').hidden=!M.flash.on&&!M.torch;$('fAmt').closest('label').hidden=!M.flash.on;$('hOpts').hidden=!(M.hap.on&&canVib);
 $('hSubs').checked=M.hap.subs;$('mWake').checked=M.wake;$('midiOn').checked=!!midiAcc&&M.midi.on;
 $('modFrom').value=M.mod.from;$('modTo').value=M.mod.to;
 /* the main screen names what is on out of sight, so nothing changes the beat unseen; a tap opens the place to change it */
 const swing=k%2===0&&M.swing!==50&&'Swing '+fmt(M.swing)+'%',mute=M.sound&&CH.some(c=>M.mix[c].m||M.mix[c].s)&&'Some sounds muted';
 $('oSnd').textContent=$('qSnd').textContent=sndName(M.snd);$('qSnd').classList.toggle('long',$('qSnd').textContent.length>10);
 $('mOn').textContent=[!M.sound&&'Sound off',mute,swing].filter(Boolean).join(' · ');$('mOn').hidden=!$('mOn').textContent;$('mOn').dataset.open=!M.sound?'settings':mute?'sound':'rhythm';$('mOn').dataset.go=mute&&M.sound?'fMix':'';
 showTempo()}

/* ---------- display, timed to what you hear ---------- */
let lastBeat=null,beatN=0;
function frame(){
 requestAnimationFrame(frame);
 if(!ctx)return;
 if(T){
  const now=heardNow()-userLat();
  /* the iPhone needs a moment to start a vibration, so it is told ahead, with the time left */
  if(app.haptic)for(const v of T.vis)if(!v.felt&&v.t<now+.1){v.felt=1;feel(v,v.t-now)}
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
  if(!app.haptic)feel(v);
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
  if((M.flash.on||M.torch)&&mayFlash(v)){if(M.flash.on)flash(v.pulse===0);if(M.torch)torchPulse()}}
 if(!app.haptic)feel(v);
 const q=$('qMet');q.classList.add('now');setTimeout(()=>q.classList.remove('now'),90);
 const note=v.fill?'fill':'';
 if(note!==barNote){barNote=note;showTempo()}}
function flash(down){
 const f=$('mFlash'),cs=getComputedStyle(stageOn?$('mStage'):document.documentElement);f.style.transition='none';f.style.background=cs.getPropertyValue(down?'--now':'--ink');f.style.opacity=M.flash.amt;
 void f.offsetWidth;f.style.transition='opacity .16s ease-out';f.style.opacity=0}
requestAnimationFrame(frame);

/* ---------- start-up ---------- */
buildCells();buildPolyEd();buildSoundSelects();renderUserList();refresh();readGroups();showLat();showView();renderKeys();
$('modFrom').value=M.mod.from;$('modTo').value=M.mod.to;updMod();loadNames();
/* is a sound like this on, in a voice that is heard? */
const used=(f,only)=>CH.some(c=>(!only||c===only)&&(c[0]!=='p'||M.poly[+c[1]-1].on)&&!M.mix[c].m&&(c!=='sub'||M.sub*M.subIn>1)&&f(sndOf(c)));
window.TritoneMetro={say:status,stop:()=>{if(T)stop()},settings(){rows.fold();openLayer('settings');$('L-settings').querySelector('.mlb').scrollTop=0},get micOpen(){return!!micOn},_reset(){if(T)stop('');micStop();micStart.mod=0;ready=null;ctx=null;played=null;master=null;chans={}},get running(){return!!T},get played(){return played},
 /* a sound is on that goes on longer than a click: words, or one the player imported */
 get long(){return!!played&&used(s=>s==='voice'||user.has(s))}, get busy(){return cutAt()>0},
 /* sounding, or a moment ago: the room still echoes */
 get near(){return!!T||!!ctx&&ctx.currentTime<heardTo+1},
 /* the tones in the sounds that are on, in Hz */
 get tones(){const o=[];for(const c of CH)if(used(()=>true,c))for(const f of tones[sndOf(c)]||[])o.push(f*2**((M.pitch+(M.mix[c].pitch||0))/12));return o},
 /* what rings on in a bell that is sounding: [Hz, seconds to fade 60 dB] */
 get bell(){const o=[];for(const[r,end]of bells)if(ctx&&ctx.currentTime<end)for(const[f,,fade]of BELL)o.push([f*r,fade/r]);else if(!ctx||ctx.currentTime>=end)bells.delete(r);return o},log:null,_M:M,_start:start,_stop:stop,_T:()=>T,_act:act,_tapTempo:tapTempo};
})();
