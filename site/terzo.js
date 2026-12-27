/* terzo.html: the playable tuner demo, the interval table and the note keys */
(()=>{
const $=id=>document.getElementById(id),still=matchMedia('(prefers-reduced-motion: reduce)');
const A4=441;/* the same reference pitch the app starts at */
const G3=A4*4/9,C4=A4*16/27;/* Pythagorean notes from A, like the app's anchor */
const IV=[
 {name:'Major third',f:C4,lo:['C',4],hi:['E',4],p:5,q:4,P:81,Q:64},
 {name:'Fifth',f:G3,lo:['G',3],hi:['D',4],p:3,q:2,P:3,Q:2},
 {name:'Major sixth',f:G3,lo:['G',3],hi:['E',4],p:5,q:3,P:27,Q:16},
 {name:'Octave',f:G3,lo:['G',3],hi:['G',4],p:2,q:1,P:2,Q:1}];
const cents=r=>1200*Math.log2(r),fmt=c=>(c>.04?'+':c<-.04?'−':'')+Math.abs(c).toFixed(1),TOL=2;
const IN=22;/* half the slider handle, so the handle sits over its line on the graph */
let iv=IV[2],off=10,T=0,until=0,raf=0,last=0,glow=0,nudge=0,used=false;
const mv=$('mv'),inkOf=['#1f4fd1','#c4262e'],cv=[$('g0'),$('g1')];

/* pitch wanders a little, as a bowed note does */
const wob=(t,s)=>s?.7*Math.sin(t*2.1)+.5*Math.sin(t*3.7+1):.8*Math.sin(t*1.7+2)+.4*Math.sin(t*4.3);
const hist=[[],[]];
const push=()=>{hist[0].push([T,wob(T,0)]);hist[1].push([T,off+wob(T,1)*(playing?.3:.8)]);for(const h of hist)while(h[0][0]<T-9)h.shift()};

/* sound: two bowed-like tones, a few partials each, so the shared ones really beat */
let ac,playing=null;
function audio(){if(!ac){try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}ac=new(window.AudioContext||window.webkitAudioContext)()}if(ac.state!=='running')ac.resume();return ac}
function tone(f,level){const a=audio(),o=a.createOscillator(),g=a.createGain(),n=8,re=new Float32Array(n+1),im=new Float32Array(n+1);
 for(let k=1;k<=n;k++)im[k]=1/k;o.setPeriodicWave(a.createPeriodicWave(re,im));o.frequency.value=f;
 g.gain.value=0;g.gain.setTargetAtTime(level,a.currentTime,.05);o.connect(g).connect(a.destination);o.start();
 return{o,g,stop(r=.08){g.gain.cancelScheduledValues(a.currentTime);g.gain.setTargetAtTime(0,a.currentTime,r);o.stop(a.currentTime+r*7)}}}
const hi=()=>iv.f*iv.p/iv.q*2**(off/1200);
function start(){playing=[tone(iv.f,.13),tone(hi(),.13)];btn();run()}
function stop(){if(playing)playing.forEach(t=>t.stop());playing=null;btn()}
function btn(){$('play').setAttribute('aria-pressed',!!playing);$('pl').textContent=playing?'Stop':'Hear both notes';$('pi').setAttribute('d',playing?'M2 2h12v12H2z':'M3 1l11 7-11 7z')}
$('play').onclick=()=>{if(playing)return stop();if(nudge)set(10);start()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});

function readout(){const f2=hi(),ok=Math.abs(off)<=TOL,beat=Math.abs(iv.q*f2-iv.p*iv.f),same=iv.p===iv.P;
 [['n0',iv.lo[0]],['o0',iv.lo[1]],['n1',iv.hi[0]],['o1',iv.hi[1]],['h0',iv.f.toFixed(1)],['h1',f2.toFixed(1)],['c1',fmt(off)],['iName',iv.name],
  ['iPk',`Pure ${iv.p}:${iv.q}`],['iYk',`Pythagorean ${iv.P}:${iv.Q}`],['iP',fmt(off)+'¢'],['iY',fmt(off-cents(iv.P*iv.q/iv.Q/iv.p))+'¢'],['iB',beat<.05?'none':beat.toFixed(1)+'/s'],
  ['mvl',ok?(off===0?'Pure. The two notes ring as one.':'In tune.'):`Drag the red handle until the ${iv.hi[0]} is in tune.`]].forEach(([k,v])=>$(k).textContent=v);
 $('iP').className=ok?'ok':'';$('iY').className=same&&ok?'ok':'';$('arw').setAttribute('class',ok?'ok':off<0?'up':'');
 $('c1').style.color=ok?'var(--hi)':'';mv.setAttribute('aria-valuetext',`${fmt(off)} cents from pure, ${beat<.05?'no beats':beat.toFixed(1)+' beats a second'}`);
 if(playing)playing[1].o.frequency.setTargetAtTime(f2,ac.currentTime,.02)}
function set(c){used=true;nudge=0;mv.step=1;off=Math.max(-50,Math.min(50,Math.round(c)));if(Math.abs(off)<1)off=0;mv.value=off;until=T+1.4;readout();run()}
mv.oninput=()=>set(+mv.value);
const at=e=>{const r=cv[1].getBoundingClientRect();return(e.clientX-r.left-r.width/2)/(r.width/2-IN)*50};
cv[1].onpointerdown=e=>{cv[1].setPointerCapture(e.pointerId);set(at(e))};
cv[1].onpointermove=e=>{if(cv[1].hasPointerCapture(e.pointerId))set(at(e))};
document.querySelectorAll('[name=iv]').forEach(r=>r.onchange=()=>{const was=!!playing;stop();iv=IV[r.value];set(10);if(was)start();$('say').textContent=`${iv.name}, ${iv.lo.join('')} and ${iv.hi.join('')}`});

function draw(s){const c=cv[s],d=devicePixelRatio||1,w=c.clientWidth,h=c.clientHeight;if(!w)return;
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
 const x=c.getContext('2d'),top=18,bot=h-30,X=v=>w/2+Math.max(-50,Math.min(50,v))/50*(w/2-IN),Y=t=>top+(T-t)*56,I=inkOf[s];
 x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,w,h);x.fillStyle='#111';
 for(let g=-40;g<=40;g+=10)if(g){x.globalAlpha=g%20?.1:.22;x.fillRect(Math.round(X(g)),top,1,bot-top)}
 const g=s?glow:1,e=TOL+11*g;x.fillStyle=I;x.globalAlpha=.17*g;x.fillRect(X(-e),top,X(e)-X(-e),bot-top);x.globalAlpha=.12+.18*g;x.fillRect(X(-TOL),top,X(TOL)-X(-TOL),bot-top);x.globalAlpha=1;
 x.fillStyle='#111';x.fillRect(Math.round(w/2)-1,top,2,bot-top);
 const tri=(cx,y,k,f)=>{x.fillStyle=f;x.beginPath();x.moveTo(cx-8,y);x.lineTo(cx+8,y);x.lineTo(cx,y+k*10);x.fill()};
 tri(w/2,top-11,1,'#111');tri(w/2,bot+10,-1,'#111');
 const H=hist[s];x.save();x.beginPath();x.rect(0,top,w,bot-top);x.clip();x.globalCompositeOperation='multiply';
 x.beginPath();x.moveTo(w/2,Y(H[0][0]));for(const p of H)x.lineTo(X(p[1]),Y(p[0]));x.lineTo(w/2,Y(H[H.length-1][0]));x.closePath();x.save();x.clip();x.fillStyle=I;x.globalAlpha=.6;x.beginPath();
 for(let yy=top;yy<bot;yy+=5)for(let xx=w/2-250;xx<w/2+250;xx+=5){x.moveTo(xx+1.35,yy);x.arc(xx,yy,1.35,0,7)}x.fill();x.restore();
 for(const[o,q,f,l]of[[0,0,I,4],[2.5,2,inkOf[1-s],1.8]]){x.beginPath();H.forEach((p,i)=>i?x.lineTo(X(p[1])+o,Y(p[0])+q):x.moveTo(X(p[1])+o,Y(p[0])+q));x.strokeStyle=f;x.lineWidth=l;x.globalAlpha=o?.55:1;x.lineJoin='round';x.stroke()}
 x.restore();tri(X(H[H.length-1][1]),top-11,1,I);
 x.fillStyle='#111';x.font='800 13px Archivo,sans-serif';x.textBaseline='alphabetic';x.textAlign='left';x.fillText('−50',10,h-9);x.textAlign='right';x.fillText('+50',w-10,h-9);
}
/* the graphs move only while a note sounds or the slider moves */
function frame(now){const dt=Math.min(.05,(now-last)/1000||0);last=now;const live=playing||T<until;
 if(nudge&&T<until){const s=nudge-(until-T);off=10+18*Math.sin(s*2.6)*Math.sin(Math.PI*s/nudge);mv.value=off;readout()}else if(nudge){nudge=0;off=mv.value=10;mv.step=1;readout()}
 const ok=Math.abs(off)<=TOL?1:0;
 if(live){T+=dt;push();glow+=(ok-glow)*Math.min(1,dt*5)}
 $('c0').textContent=fmt(wob(T,0));
 if(playing){const b=iv.q*hi()-iv.p*iv.f;$('dot').style.opacity=Math.abs(b)<.05||Math.abs(b)>12?.25:.25+.75*(.5+.5*Math.cos(2*Math.PI*b*T))}else $('dot').style.opacity=.25;
 draw(0);draw(1);raf=live?requestAnimationFrame(frame):0}
function run(){if(!raf){last=performance.now();raf=requestAnimationFrame(frame)}}
/* history before the page opened: the E drifting, then settling sharp */
for(let i=-9;i<0;i+=.02){hist[0].push([i,wob(i,0)]);hist[1].push([i,10+wob(i,1)*.8+15*Math.sin(i*1.05)*Math.min(1,-i/2.4)])}
push();readout();run();
/* each time the tuner comes into view the handle slides by itself for a moment, until someone has used it */
new IntersectionObserver(([e])=>{if(e.isIntersecting&&!used&&!still.matches){nudge=3.6;until=T+nudge;mv.step='any';run()}},{threshold:.6}).observe(mv);
/* scrolled away: nobody can see what is making the sound, so stop it */
new IntersectionObserver(([e])=>{if(!e.isIntersecting)stop()}).observe($('tuner'));
new ResizeObserver(()=>{if(!raf){draw(0);draw(1)}}).observe(cv[1]);document.fonts?.ready.then(()=>{if(!raf)run()});

/* intervals against pure: worked out here, not typed in */
$('rows').innerHTML=[['Octave',12,2,1,2,1],['Fifth',7,3,2,3,2],['Fourth',5,4,3,4,3],['Major sixth',9,5,3,27,16],['Major third',4,5,4,81,64],['Minor third',3,6,5,32,27]].map(([n,k,p,q,P,Q])=>{
 const e=100*k-cents(p/q),y=cents(P*q/Q/p),b=Math.abs(q*G3*2**(k/12)-p*G3),pos=c=>50+c*1.5,z=c=>Math.abs(c)<.05;
 const both=Math.abs(e-y)<.05,sq=(c,o)=>`<i class="sq${o?' o':''}" style="left:${pos(c)}%"></i>`;
 const side=k===3||k===5||k===12,tx=z(e)?'both pure':fmt(e);
 return`<tr><th scope="row">${n}</th><td>${p}:${q}</td><td class="ax"><div class="tr">${both?sq(e):sq(y,1)+sq(e)}<em${side?'':' class="l"'} style="left:calc(${pos(e)}% ${side?'+':'-'} 14px)">${tx}</em>${z(y)?'':`<em${y<0?' class="l"':''} style="left:calc(${pos(y)}% ${y<0?'-':'+'} 14px)">${fmt(y)}</em>`}</div></td><td>${b<.05?'none':b.toFixed(1)+'/s'}</td></tr>`}).join('');

/* note keys, octave 4, equal temperament */
['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'].forEach((n,i)=>{const b=document.createElement('button');b.type='button';b.textContent=n;if(n[1])b.className='a';
 b.onclick=()=>{stop();const t=tone(A4*2**((i-9)/12),.16);b.classList.add('on');setTimeout(()=>{t.stop(.25);b.classList.remove('on')},1100)};$('pad').append(b)});
})();
