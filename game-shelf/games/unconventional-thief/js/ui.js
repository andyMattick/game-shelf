// =====================================================================
//  Menus: title screen, how-to-play and settings panels, pause menu,
//  end-of-night report, and the short intro card.
// =====================================================================
{
const el=id=>document.getElementById(id);
const save=()=>{try{localStorage.setItem('uncThiefSet',JSON.stringify(SET))}catch(e){}};
const ensureAudio=()=>{if(!A.ready)try{audioInit()}catch(e){}};
const blip=()=>{if(A.ready)try{tone(A.master,1400,0.03,0.04,'triangle')}catch(e){}};

// footer: night number and best score
el('seedLbl').textContent='Night #'+SEED;
try{const b=+localStorage.getItem('uncThiefBest');if(b)el('bestLbl').innerHTML='Best score <b></b>',el('bestLbl').querySelector('b').textContent=b}catch(e){}

// panels
let openPanel=null;
function showPanel(id){closePanels();openPanel=el(id);openPanel.classList.add('open');const f=openPanel.querySelector('input,select,button:not(.x)');if(f)f.focus()}
function closePanels(){if(openPanel){openPanel.classList.remove('open');openPanel=null}}
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',closePanels));
el('howBtn').addEventListener('click',()=>{ensureAudio();showPanel('panelHow')});
el('setBtn').addEventListener('click',()=>{ensureAudio();showPanel('panelSet')});
el('pSetBtn').addEventListener('click',()=>showPanel('panelSet'));

// settings
const sens=el('sensSl'),vol=el('volSl'),inv=el('invY');
sens.value=SET.sens;vol.value=SET.vol;inv.checked=!!SET.invertY;
const show=()=>{el('sensOut').textContent=(+SET.sens).toFixed(2)+'×';el('volOut').textContent=Math.round(SET.vol*100)+'%'};show();
sens.addEventListener('input',()=>{SET.sens=+sens.value;show();save()});
vol.addEventListener('input',()=>{SET.vol=+vol.value;show();save();if(A.ready)A.master.gain.setTargetAtTime(SET.vol,A.ctx.currentTime,0.05)});
inv.addEventListener('change',()=>{SET.invertY=inv.checked;save()});
el('seedIn').placeholder=String(SEED);
const goSeed=()=>{const v=parseInt(el('seedIn').value,10);if(v>0)location.search='?seed='+v};
el('seedGo').addEventListener('click',goSeed);el('seedIn').addEventListener('keydown',e=>{if(e.key==='Enter')goSeed()});

// start
el('startBtn').addEventListener('click',()=>{
  ensureAudio();closePanels();
  el('menu').classList.add('hide');
  const intro=el('intro');intro.classList.remove('run');void intro.offsetWidth;intro.classList.add('run');
  startNight(el('shortNight').checked);
});

// pause menu
el('resumeBtn').addEventListener('click',()=>{closePanels();setPaused(false);if(!G.dragLook)lock()});
el('restartBtn').addEventListener('click',()=>{location.search='?seed='+SEED});
el('quitBtn').addEventListener('click',()=>{location.search=''});
setInterval(()=>{if(G.state==='paused')el('pauseInfo').textContent=`${fmtClock()}  ·  ${G.stolen} of 10${O.mode!=='away'?'  ·  he\'s home':''}`;else if(openPanel&&openPanel.id==='panelSet'&&G.state==='play')closePanels()},250);

// end of night
el('againBtn').addEventListener('click',()=>{location.search=''});
el('replayBtn').addEventListener('click',()=>{location.search='?seed='+SEED});

// keyboard: arrows move through whichever menu is showing; Esc closes a panel
addEventListener('keydown',e=>{
  if(openPanel&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closePanels();return}
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
  const scope=G.state==='menu'?el('menu'):G.state==='paused'?el('pause'):G.state==='end'?el('endScr'):null;
  if(!scope||openPanel)return;
  const items=[...scope.querySelectorAll('.mi,.sbtn')];if(!items.length)return;
  e.preventDefault();const i=items.indexOf(document.activeElement);
  items[(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
},true);
document.addEventListener('mouseover',e=>{if(e.target.closest&&e.target.closest('.mi'))blip()});
setTimeout(()=>el('startBtn').focus(),100);
}

// on the shelf: a way back; on a phone: say it needs a keyboard
if(location.pathname.includes('/games/'))document.getElementById('backShelf').hidden=false;
if(matchMedia('(pointer: coarse)').matches&&!matchMedia('(any-pointer: fine)').matches)document.getElementById('needsKeys').hidden=false;
