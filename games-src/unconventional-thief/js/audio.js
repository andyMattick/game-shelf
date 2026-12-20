// =====================================================================
//  Audio: everything is synthesized in the browser, positioned in 3D
// =====================================================================
const A={ctx:null,loops:{}};
function audioInit(){
  const ctx=A.ctx=new (window.AudioContext||window.webkitAudioContext)();
  A.out=ctx.createBiquadFilter();A.out.type='lowpass';A.out.frequency.value=20000;A.out.connect(ctx.destination); // muffles when you hide
  A.comp=ctx.createDynamicsCompressor();A.comp.threshold.value=-14;A.comp.ratio.value=6;A.comp.connect(A.out);
  A.master=ctx.createGain();A.master.gain.value=SET.vol;A.master.connect(A.comp);
  const n=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;A.noise=n;
  const b=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),bd=b.getChannelData(0);let last=0;for(let i=0;i<bd.length;i++){last=(last+0.02*(Math.random()*2-1))/1.02;bd[i]=last*3.5}A.brown=b;
  loopNoise(A.master,'lowpass',380,0.7,0.14,A.brown);
  const hum=ctx.createOscillator();hum.frequency.value=47;const hg=ctx.createGain();hg.gain.value=0.016;hum.connect(hg).connect(A.master);hum.start();
  A.clockPan=panner(clockPos.x,1.6,clockPos.z,1.2,1.1);
  const fp=panner(6.35,1,0.6,1,1.4);for(const [f,g] of[[60,0.05],[120,0.025],[181,0.01]]){const o=ctx.createOscillator();o.frequency.value=f;const gg=ctx.createGain();gg.gain.value=g;o.connect(gg).connect(fp);o.start()}
  A.firePan=panner(0.9,0.5,11.8,1,1.3);loopNoise(A.firePan,'lowpass',160,0.7,0.12,A.brown);
  A.bathPan=panner(23.3,1,10.4,1,1.2);
  A.ready=true;
}
function panner(x,y,z,ref=1.5,roll=1.3){const p=A.ctx.createPanner();p.panningModel='HRTF';p.distanceModel='inverse';p.refDistance=ref;p.rolloffFactor=roll;p.maxDistance=120;setPos(p,x,y,z);p.connect(A.master);return p}
function setPos(p,x,y,z){if(p.positionX){p.positionX.value=x;p.positionY.value=y;p.positionZ.value=z}else p.setPosition(x,y,z)}
function loopNoise(dest,type,freq,q,gain,buf){const c=A.ctx,s=c.createBufferSource();s.buffer=buf||A.noise;s.loop=true;const f=c.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;const g=c.createGain();g.gain.value=gain;s.connect(f).connect(g).connect(dest);s.start(0,Math.random()*1.5);return{s,f,g}}
function updateListener(x,y,z,yaw){
  if(!A.ctx)return;const L=A.ctx.listener,fx=-Math.sin(yaw),fz=-Math.cos(yaw);
  if(L.positionX){L.positionX.value=x;L.positionY.value=y;L.positionZ.value=z;L.forwardX.value=fx;L.forwardY.value=0;L.forwardZ.value=fz;L.upX.value=0;L.upY.value=1;L.upZ.value=0}
  else{L.setPosition(x,y,z);L.setOrientation(fx,0,fz,0,1,0)}
}
function setMuffled(on){if(A.ctx)A.out.frequency.setTargetAtTime(on?900:20000,A.ctx.currentTime,0.15)}
function env(g,t,a,peak,dec){g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(0.0001,t+a+dec)}
function noiseHit(dest,type,freq,q,peak,dec,when=0){
  const c=A.ctx,t=c.currentTime+when,s=c.createBufferSource();s.buffer=A.noise;const f=c.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;
  const g=c.createGain();env(g,t,0.003,peak,dec);s.connect(f).connect(g).connect(dest);s.start(t,Math.random()*1.5);s.stop(t+dec+0.05);
}
function tone(dest,freq,peak,dec,type='sine',when=0,slideTo){
  const c=A.ctx,t=c.currentTime+when,o=c.createOscillator();o.type=type;o.frequency.setValueAtTime(freq,t);if(slideTo)o.frequency.exponentialRampToValueAtTime(slideTo,t+dec);
  const g=c.createGain();env(g,t,0.005,peak,dec);o.connect(g).connect(dest);o.start(t);o.stop(t+dec+0.05);
}
function creakAt(p,base,len,vol){const c=A.ctx,t=c.currentTime,o=c.createOscillator();o.type='sawtooth';o.frequency.setValueAtTime(base,t);o.frequency.linearRampToValueAtTime(base*1.5,t+len*0.4);o.frequency.linearRampToValueAtTime(base*0.85,t+len);
  const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=700;f.Q.value=4;const g=c.createGain();env(g,t,0.06,vol,len);o.connect(f).connect(g).connect(p);o.start(t);o.stop(t+len+0.15)}
const S={
  tick(tock){noiseHit(A.clockPan,'bandpass',tock?1700:2300,9,tock?0.5:0.6,0.05)},
  chime(){const base=146.8;[[1,.5,6],[2,.25,4],[2.4,.18,3],[3,.12,2.5],[4.2,.08,1.8],[5.4,.05,1.2]].forEach(([r,g,d])=>tone(A.clockPan,base*r,g,d))},
  step(loud){noiseHit(A.master,'lowpass',220+loud*200,1,0.10+loud*0.18,0.09)},
  rustle(){noiseHit(A.master,'highpass',2200,0.7,0.12,0.25);noiseHit(A.master,'bandpass',900,2,0.06,0.15,0.08)},
  clink(){tone(A.master,1800,0.08,0.3,'triangle');tone(A.master,2650,0.05,0.25,'triangle',0.03);noiseHit(A.master,'bandpass',3000,4,0.06,0.05)},
  paper(up){for(let i=0;i<5;i++)noiseHit(A.master,i%2?'highpass':'bandpass',2500+Math.random()*3500,0.8,(up?0.11:0.07)*(0.5+Math.random()*0.5),0.04+Math.random()*0.05,i*0.045+Math.random()*0.02);noiseHit(A.master,'bandpass',1200,0.7,0.05,0.25)},
  click(x,z){const d=x===undefined?A.master:panner(x,1,z);noiseHit(d,'bandpass',3200,6,0.22,0.03)},
  lightswitch(x,z){const p=panner(x,1.4,z);noiseHit(p,'bandpass',2600,5,0.4,0.025);noiseHit(p,'bandpass',1500,3,0.2,0.04,0.015)},
  creak(x,z,vol=0.2){creakAt(panner(x,1.2,z),110+Math.random()*60,0.6,vol)},
  board(i,x,z,vol){creakAt(panner(x,0.3,z),85+(i*37)%80,0.75+(i%3)*0.12,vol);if(i%2)creakAt(panner(x,0.3,z),150+(i*23)%60,0.4,vol*0.5)},
  thud(x,z,vol=0.5){const p=panner(x,1,z);tone(p,90,vol,0.25,'sine',0,38);noiseHit(p,'lowpass',260,1,vol*0.6,0.18)},
  slam(x,z){const p=panner(x,1,z);tone(p,70,0.9,0.4,'sine',0,30);noiseHit(p,'lowpass',500,0.8,0.8,0.3);noiseHit(p,'bandpass',1800,2,0.3,0.1)},
  gravel(x,z,vol=0.25){const p=panner(x,0.2,z,2);for(let i=0;i<4;i++)noiseHit(p,'bandpass',2200+Math.random()*2500,3,vol*(0.5+Math.random()*0.5),0.03,i*0.022+Math.random()*0.01)},
  keys(x,z){const p=panner(x,1.2,z);for(let i=0;i<9;i++)tone(p,3000+Math.random()*3500,0.05,0.07,'triangle',i*0.06+Math.random()*0.04)},
  lock(x,z){const p=panner(x,1.1,z);noiseHit(p,'bandpass',1300,5,0.5,0.05);noiseHit(p,'bandpass',3000,7,0.35,0.04,0.12)},
  heart(v){tone(A.master,58,0.25*v,0.14,'sine',0,40);tone(A.master,52,0.18*v,0.16,'sine',0.17,36)},
  breath(){noiseHit(A.master,'bandpass',600,0.8,0.05,0.5);noiseHit(A.master,'bandpass',900,0.8,0.035,0.6,0.7)},
  hm(x,z){const c=A.ctx,t=c.currentTime,p=panner(x,1.7,z,1.5,1),o=c.createOscillator();o.type='sawtooth';o.frequency.setValueAtTime(105,t);o.frequency.linearRampToValueAtTime(128,t+0.35);o.frequency.linearRampToValueAtTime(96,t+0.6);
    const f1=c.createBiquadFilter();f1.type='bandpass';f1.frequency.value=480;f1.Q.value=5;const f2=c.createBiquadFilter();f2.type='bandpass';f2.frequency.value=900;f2.Q.value=6;const g=c.createGain();env(g,t,0.08,0.5,0.6);o.connect(f1);o.connect(f2);f1.connect(g);f2.connect(g);g.connect(p);o.start(t);o.stop(t+0.8)},
  ostep(x,z,run){const p=panner(x,0.2,z,1.5,1.2);tone(p,run?75:90,run?0.5:0.32,0.22,'sine',0,36);noiseHit(p,'lowpass',run?420:280,1,run?0.4:0.22,0.15)},
  pop(){noiseHit(A.firePan,'highpass',2500+Math.random()*3000,1,0.05+Math.random()*0.08,0.02)},
  drip(){tone(A.bathPan,900+Math.random()*300,0.07,0.07,'sine',0,1800+Math.random()*600)},
  owl(){const p=panner(-18,6,32,4,1);tone(p,390,0.12,0.35,'sine',0,350);tone(p,380,0.1,0.25,'sine',0.55,360);tone(p,370,0.12,0.6,'sine',0.85,320)},
  wind(){const c=A.ctx,t=c.currentTime,l=loopNoise(A.master,'lowpass',420,0.9,0.0001);l.g.gain.linearRampToValueAtTime(0.09,t+3);l.g.gain.linearRampToValueAtTime(0.0001,t+7.5);l.f.frequency.linearRampToValueAtTime(700,t+3);l.s.stop(t+8)},
  sting(){const c=A.ctx,t=c.currentTime;[55,58.3,82.4,116.5].forEach(f=>{const o=c.createOscillator();o.type='sawtooth';o.frequency.value=f;const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=500;const g=c.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(0.06,t+3);g.gain.exponentialRampToValueAtTime(0.0001,t+9);o.connect(lp).connect(g).connect(A.master);o.start(t);o.stop(t+9.2)})},
  spotted(){const c=A.ctx,t=c.currentTime;[110,116.5,164.8].forEach(f=>{const o=c.createOscillator();o.type='sawtooth';o.frequency.value=f;const g=c.createGain();g.gain.setValueAtTime(0.09,t);g.gain.exponentialRampToValueAtTime(0.0001,t+1.4);o.connect(g).connect(A.master);o.start(t);o.stop(t+1.5)});noiseHit(A.master,'lowpass',1200,0.7,0.3,0.4)},
  caught(){const c=A.ctx,t=c.currentTime;[73.4,77.8,110,155.6,233].forEach((f,i)=>{const o=c.createOscillator();o.type=i%2?'square':'sawtooth';o.frequency.value=f;const g=c.createGain();g.gain.setValueAtTime(0.11,t);g.gain.exponentialRampToValueAtTime(0.0001,t+2.5);o.connect(g).connect(A.master);o.start(t);o.stop(t+2.6)});noiseHit(A.master,'lowpass',900,0.7,0.5,0.8)},
  ring(x,z){const p=panner(x,0.9,z,1.5,1.1);for(let b=0;b<2;b++)for(let k=0;k<22;k++){const t=b*0.55+k*0.045;tone(p,k%2?1350:1150,0.13,0.04,'triangle',t)}},
  hum(x,z){const c=A.ctx,p=panner(x,1.7,z,1.5,1.1),notes=[220,247,262,247,220,196,220,0,220,262,294,262,247];let t=c.currentTime;
    const f1=c.createBiquadFilter();f1.type='bandpass';f1.frequency.value=400;f1.Q.value=4;const g=c.createGain();g.gain.value=0.0001;f1.connect(g).connect(p);
    const o=c.createOscillator();o.type='sawtooth';o.connect(f1);o.start(t);
    for(const n of notes){if(n){o.frequency.setTargetAtTime(n*0.5,t,0.03);g.gain.setTargetAtTime(0.35,t,0.05)}else g.gain.setTargetAtTime(0.0001,t,0.05);t+=0.42}
    g.gain.setTargetAtTime(0.0001,t,0.1);o.stop(t+0.6)},
  crack(x,z){const p=panner(x,1.6,z,1.5,1);for(let i=0;i<4;i++)noiseHit(p,'highpass',1800+Math.random()*2500,1,0.5,0.025,i*0.03+Math.random()*0.02);tone(p,70,0.4,0.12,'square',0,40)},
  clack(x,z){const p=panner(x,0.1,z,1.5,1.1);noiseHit(p,'bandpass',2800+Math.random()*1500,4,0.45,0.03);tone(p,180,0.15,0.05,'triangle')},
  gurgle(x,z){const c=A.ctx,t=c.currentTime,p=panner(x,2,z,2,0.9),o=c.createOscillator();o.type='sawtooth';o.frequency.setValueAtTime(300,t);o.frequency.exponentialRampToValueAtTime(60,t+0.9);
    const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=600;f.Q.value=3;const lfo=c.createOscillator();lfo.frequency.value=23;const lg=c.createGain();lg.gain.value=0.25;const g=c.createGain();env(g,t,0.02,0.4,0.9);lfo.connect(lg).connect(g.gain);o.connect(f).connect(g).connect(p);o.start(t);lfo.start(t);o.stop(t+1);lfo.stop(t+1)},
  carOff(){const p=panner(car.x,0.8,car.z,3,1);noiseHit(p,'bandpass',1800,6,0.4,0.04);tone(p,60,0.3,0.4,'sine',0,30)},
};
for(const k in S){const f=S[k];S[k]=(...a)=>{if(A.ready)try{f(...a)}catch(e){}}} // sounds never break the game
// looping sounds
function startLoop(kind,x,y,z){
  if(!A.ready)return;stopLoop(kind);const p=panner(x,y,z,1.2,1.2),c=A.ctx,t=c.currentTime;let l;
  if(kind==='water'){l=loopNoise(p,'bandpass',2600,0.5,0.0001)}
  else if(kind==='washer'){l=loopNoise(p,'lowpass',170,1,0.0001,A.brown);const lfo=c.createOscillator();lfo.frequency.value=0.8;const lg=c.createGain();lg.gain.value=0.15;lfo.connect(lg).connect(l.g.gain);lfo.start();l.lfo=lfo}
  else{l=loopNoise(p,'bandpass',1150,1.3,0.0001);for(let i=0;i<900;i++)l.g.gain.setValueAtTime(Math.random()<0.25?0.01:0.05+Math.random()*0.09,t+0.6+i*0.11)}
  if(kind!=='tv')l.g.gain.linearRampToValueAtTime(kind==='water'?0.14:0.45,t+0.6);
  A.loops[kind]=l;
}
function stopLoop(kind){const l=A.ready&&A.loops[kind];if(!l)return;const t=A.ctx.currentTime;l.g.gain.cancelScheduledValues(t);l.g.gain.setValueAtTime(0.05,t);l.g.gain.linearRampToValueAtTime(0.0001,t+0.4);l.s.stop(t+0.5);if(l.lfo)l.lfo.stop(t+0.5);delete A.loops[kind]}
let chaseMusic=null;
function chaseMusicOn(on){
  if(!A.ready)return;const c=A.ctx,t=c.currentTime;
  if(on&&!chaseMusic){const g=c.createGain();g.gain.value=0.0001;g.gain.linearRampToValueAtTime(0.11,t+0.8);const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=420;lp.connect(g).connect(A.master);
    const os=[55,55.6,82.4].map(f=>{const o=c.createOscillator();o.type='sawtooth';o.frequency.value=f;o.connect(lp);o.start();return o});
    const lfo=c.createOscillator();lfo.frequency.value=2.2;const lg=c.createGain();lg.gain.value=0.06;lfo.connect(lg).connect(g.gain);lfo.start();chaseMusic={g,os,lfo}}
  else if(!on&&chaseMusic){const m=chaseMusic;chaseMusic=null;m.g.gain.cancelScheduledValues(t);m.g.gain.setValueAtTime(m.g.gain.value,t);m.g.gain.linearRampToValueAtTime(0.0001,t+2.5);m.os.forEach(o=>o.stop(t+2.6));m.lfo.stop(t+2.6)}
}
let engine=null;
function engineStart(){
  if(!A.ready)return;const c=A.ctx,p=panner(car.x,0.6,car.z,3,1),g=c.createGain();g.gain.value=0;
  const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=320;
  const o1=c.createOscillator();o1.type='sawtooth';o1.frequency.value=36;const o2=c.createOscillator();o2.type='square';o2.frequency.value=72;const g2=c.createGain();g2.gain.value=0.3;
  o1.connect(lp);o2.connect(g2).connect(lp);lp.connect(g).connect(p);o1.start();o2.start();
  g.gain.linearRampToValueAtTime(0.55,c.currentTime+3);engine={p,g,o1,o2};
}
function engineStop(){if(!engine)return;const t=A.ctx.currentTime;engine.g.gain.cancelScheduledValues(t);engine.g.gain.setValueAtTime(engine.g.gain.value,t);engine.g.gain.linearRampToValueAtTime(0,t+0.6);engine.o1.stop(t+0.7);engine.o2.stop(t+0.7);engine=null}

// ---------- The scream: detuned saws through vowel formants and distortion, wandering in pitch ----------
let scream=null;
function distCurve(k){const n=1024,c=new Float32Array(n);for(let i=0;i<n;i++){const x=i*2/n-1;c[i]=(1+k)*x/(1+k*Math.abs(x))}return c}
function screamStart(x,z){
  if(!A.ready||scream)return;const c=A.ctx,t=c.currentTime,p=panner(x,2.4,z,2.5,0.75);
  const out=c.createGain();out.gain.setValueAtTime(0.0001,t);out.gain.linearRampToValueAtTime(0.42,t+0.3);out.connect(p);
  const sh=c.createWaveShaper();sh.curve=distCurve(25);sh.connect(out);
  const mix=c.createGain();mix.gain.value=0.5;
  for(const [f,q,g] of[[760,3,1],[1180,5,0.7],[2650,7,0.45],[3400,9,0.25]]){const bp=c.createBiquadFilter();bp.type='bandpass';bp.frequency.value=f;bp.Q.value=q;const gg=c.createGain();gg.gain.value=g;mix.connect(bp).connect(gg).connect(sh)}
  const lfo=c.createOscillator();lfo.frequency.value=6.8;const lg=c.createGain();lg.gain.value=22;lfo.connect(lg);lfo.start(t);
  const oscs=[1,1.008,0.498].map(r=>{const o=c.createOscillator();o.type='sawtooth';o.frequency.value=480*r;lg.connect(o.frequency);o.connect(mix);o.start(t);o.r=r;return o});
  const nz=loopNoise(out,'bandpass',2300,0.7,0.12);
  scream={p,out,oscs,lfo,nz,next:0,breath:mr(2.5,4)};
}
function screamUpdate(dt,x,z,y){
  if(!scream)return;const c=A.ctx,t=c.currentTime;setPos(scream.p,x,y||2.4,z);
  scream.next-=dt;if(scream.next<=0){scream.next=mr(0.3,1.1);const f=mr(340,860);for(const o of scream.oscs)o.frequency.setTargetAtTime(f*o.r,t,mr(0.04,0.3))}
  scream.breath-=dt;if(scream.breath<=0){scream.breath=mr(2.6,4.6);scream.out.gain.setTargetAtTime(0.03,t,0.03);scream.out.gain.setTargetAtTime(0.42,t+0.3,0.05);noiseHit(scream.p,'bandpass',900,0.8,0.25,0.3,0.02)}
}
function screamPeak(){if(!scream)return;const t=A.ctx.currentTime;scream.out.gain.setTargetAtTime(0.7,t,0.05);for(const o of scream.oscs)o.frequency.setTargetAtTime(1100*o.r,t,0.1);scream.next=5;scream.breath=9}
function screamStop(){if(!scream)return;const s=scream;scream=null;const t=A.ctx.currentTime;s.out.gain.cancelScheduledValues(t);s.out.gain.setValueAtTime(s.out.gain.value,t);s.out.gain.linearRampToValueAtTime(0.0001,t+0.5);for(const o of s.oscs)o.stop(t+0.6);s.lfo.stop(t+0.6);s.nz.s.stop(t+0.6)}
