// =====================================================================
//  His voice: the browser's built-in speech, pitched low and slow,
//  with subtitles. Volume falls off with distance and walls; if you're
//  too far away to hear him, there's no line and no subtitle.
// =====================================================================
const V={ok:typeof speechSynthesis!=='undefined'&&typeof SpeechSynthesisUtterance!=='undefined',voice:null,cds:{},subT:0};
function pickVoice(){
  if(!V.ok)return;const vs=speechSynthesis.getVoices().filter(v=>/^en/i.test(v.lang));if(!vs.length)return;
  const pref=['Daniel','Google UK English Male','Fred','Arthur','Ralph','David','George','Microsoft Mark','Alex','Male','Guy'];
  V.voice=pref.map(n=>vs.find(v=>v.name.includes(n))).find(Boolean)||vs[0];
}
if(V.ok){pickVoice();speechSynthesis.onvoiceschanged=pickVoice}
const LINES={
  heard:['Hello?','Who\'s there?','Hm?','Is someone there?','What was that?'],
  saw:['Is someone there?','Hello? I can see you.','Who\'s that?'],
  door:['I shut that door.','I didn\'t leave that open.','That door was closed.'],
  item:n=>[`Where's my ${n}?`,`My ${n}... where did it go?`,`That's not right. The ${n} was right here.`],
  calm:['Just the house settling.','Getting jumpy in my old age.','Hm. Nothing.','Old house. Old noises.'],
  search:['I know you\'re still in here.','Where did you go?','You can\'t leave. I locked the door.'],
  searching:['Come out, come out.','I can hear you breathing.','This is my house.','I\'ll find you.','Take what you want. Just come out.','You picked the wrong house.','I know every hiding place in here.'],
  check:['In here?','Are you in there?','Let\'s see.'],
  chase:['Hey!','There you are!','Got you now!'],
  chasing:['Get back here!','You can\'t run forever!','I see you!'],
  lost:['Where are you?'],
  caught:['Found you.','Gotcha.','There. Now. Let\'s have a look at you.'],
  hangup:['Hold on. I\'ll call you back.'],
};
function say(text,o={}){
  const now=performance.now()/1000;
  if(o.cat){if((V.cds[o.cat]||0)>now)return false;V.cds[o.cat]=now+(o.cd||0)}
  if(G.state!=='play'&&G.state!=='caught'&&!o.force)return false;
  if(O.form!=='man'&&!o.force)return false; // the thing doesn't talk
  const d=Math.hypot(O.x-P.x,O.z-P.z),walls=O.lvl!==P.lvl||!clearLine(O.x,LV(O.lvl)+1.6,O.z,P.x,P.base+P.eye,P.z,0.3);
  let vol=clamp(1-d/(walls?11:19),0,1);if(o.urgent)vol=Math.max(vol,0.5);
  if(vol<0.08)return false;
  showSub(text,vol,o.phone);
  if(V.ok){try{
    if(o.urgent)speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text);if(V.voice)u.voice=V.voice;u.pitch=0.3;u.rate=o.phone?0.85:0.8;u.volume=Math.min(1,vol*1.1);
    speechSynthesis.speak(u);
  }catch(e){}}
  return true;
}
const sayOne=(arr,o)=>say(mpick(arr),o);
function showSub(text,vol,phone){
  const el=document.getElementById('sub');if(!el)return;
  el.textContent=(phone?'(on the phone) ':'')+text;el.style.opacity=(0.45+0.55*vol).toFixed(2);
  V.subT=1.2+text.length*0.07;
}
function updateSubs(dt){if(V.subT>0){V.subT-=dt;if(V.subT<=0){const el=document.getElementById('sub');if(el)el.style.opacity=0}}}
function voicePause(on){if(!V.ok)return;try{on?speechSynthesis.pause():speechSynthesis.resume()}catch(e){}}
function voiceStop(){if(!V.ok)return;try{speechSynthesis.cancel()}catch(e){}}

// ---------- The phone call ----------
// One call a night, on the hall phone, while he's going about his routine.
const CALLS=[
  ['Hello?','Yeah. I\'m home. Just got in.','No, it\'s quiet. It\'s always quiet now.','I know. I know.','I still set out two cups some mornings.','Her things are where they\'ve always been. I don\'t move them.','Mm. If anything went missing, I\'d know.','Alright. Goodnight.'],
  ['Hello?','Oh. It\'s you.','The clock? Still running. I wound it when I got in.','No. Nobody\'s been by. Who would come out here?','I keep everything just the way she left it.','Every little thing.','Yes. Night.'],
  ['Who is this?','Hello?','...','I can hear you breathing.','Don\'t call this house again.'],
];
const PHONE={x:2.35,z:7.35};
const phoneApp=nearestFreeXY(2.2,8.05);
