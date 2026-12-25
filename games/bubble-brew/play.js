'use strict';
const G=window.BubbleBrew,$=id=>document.getElementById(id);
const area=$('toyArea'),board=$('board'),tray=$('tray'),music=$('music'),sparkles=$('sparkles');
let state;try{state=G.restore(localStorage.getItem(G.KEY))}catch{state=G.fresh()}
let pointers=new Map(),bubbleButtons=[],miniBoards=[],flipUntil=0;
let trayPage=G.pageFor(state.selected);
let musicActivated=false,sparkleTimer;
music.volume=.65;
function startMusic(){
  if(state.musicMuted||document.hidden)return;
  musicActivated=true;
  if(music.paused)music.play().catch(()=>{});
}
function stopMusic(){music.pause()}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)stopMusic();
  else if(musicActivated&&!state.musicMuted)startMusic();
});
window.addEventListener('pagehide',stopMusic);
function clearSparkles(){clearTimeout(sparkleTimer);sparkles.replaceChildren()}
function celebrate(){
  clearSparkles();
  // Warm jewel-tone stars float outward across the toy, without obscuring
  // the controls or requiring another tap.
  const colors=['#ffe9a0','#ffbf63','#ecb8fc','#8ee2d4','#ffcbd7'];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  for(let i=0;i<(reduced?12:30);i++){
    const s=document.createElement('span');s.textContent=i%3===0?'✦':'✧';
    const angle=i*Math.PI*2/(reduced?12:30),distance=32+(i%4)*13;
    s.style.setProperty('--x',Math.cos(angle)*distance+'cqw');
    s.style.setProperty('--y',Math.sin(angle)*distance+'cqh');
    s.style.setProperty('--delay',(i%5)*.046+'s');
    s.style.setProperty('--color',colors[i%colors.length]);
    s.style.setProperty('--size',(18+(i%4)*7)+'px');
    sparkles.append(s);
  }
  sparkleTimer=setTimeout(clearSparkles,reduced?900:1500);
}
function save(){try{localStorage.setItem(G.KEY,JSON.stringify(state))}catch{}}
const toy=()=>G.byId(state.selected);
const toyState=()=>state.toys[state.selected];
const bubbleAsset=G.bubbleAsset;
function img(src,cls){const i=document.createElement('img');i.src=src;i.className=cls;i.alt='';i.draggable=false;return i}
function register(el,b,t){el.style.left=b.x/t.w*100+'%';el.style.top=b.y/t.h*100+'%';el.style.width=b.d/t.w*100*.96+'%';el.style.height=b.d/t.h*100*.96+'%'}
function fit(el,w,h,maxW,maxH){const scale=Math.max(0,Math.min(maxW/w,maxH/h));el.style.width=w*scale+'px';el.style.height=h*scale+'px'}
function resize(){
  const t=toy();fit(board,t.w,t.h,area.clientWidth,area.clientHeight);
  for(const {mini,t,button} of miniBoards)fit(mini,t.w,t.h,Math.max(1,button.clientWidth*.91),Math.max(1,button.clientHeight*.91));
}
function makeTray(){
  tray.replaceChildren();miniBoards=[];
  for(const t of G.toysOnPage(trayPage)){
    const b=document.createElement('button');b.type='button';b.className='toy-choice';b.dataset.toy=t.id;b.setAttribute('aria-label',t.name);
    const mini=document.createElement('span');mini.className='mini-toy';
    const body=img(t.asset,'mini-body');mini.append(body);
    for(const bubble of t.bubbles){const dome=img(bubbleAsset(bubble.color),'mini-bubble '+bubble.color);register(dome,bubble,t);mini.append(dome)}
    b.append(mini);tray.append(b);miniBoards.push({mini,t,button:b});
    b.onclick=()=>{startMusic();if(t.id===state.selected)return;G.select(state,t.id);save();renderBoard()};
  }
  // Keep the large, directly recognizable thumbnails instead of squeezing
  // eight tiny tap targets into the original four-toy tray.
  const more=document.createElement('button');more.type='button';more.className='tray-page';
  more.textContent=trayPage===G.PAGE_COUNT-1?'←':'→';
  more.setAttribute('aria-label',trayPage===G.PAGE_COUNT-1?'First four toys':'More toys');
  more.title=trayPage===G.PAGE_COUNT-1?'First four toys':'More toys';
  more.onclick=()=>{startMusic();trayPage=(trayPage+1)%G.PAGE_COUNT;makeTray();renderState();resize();tray.querySelector('.tray-page')?.focus({preventScroll:true})};
  tray.append(more);
}
function clearGesture(){pointers.clear()}
function renderBoard(){
  clearGesture();clearSparkles();flipUntil=0;
  const t=toy();board.replaceChildren();board.className='board'+(toyState().flipped?' flipped':'');
  board.setAttribute('aria-label',t.name);board.append(img(t.asset,'toy-body'));bubbleButtons=[];
  for(const p of t.bubbles){
    const b=document.createElement('button');b.type='button';b.className='bubble '+p.color;b.dataset.bubble=p.id;register(b,p,t);
    b.append(img(bubbleAsset(p.color),'dome'));
    b.addEventListener('click',e=>{if(e.detail===0)press(p.id)}); // keyboard / assistive activation
    board.append(b);bubbleButtons.push(b);
  }
  renderState();resize();
}
function renderState(){
  const s=toyState();
  board.classList.toggle('flipped',s.flipped);
  bubbleButtons.forEach((b,i)=>{b.classList.toggle('popped',s.popped[i]);b.setAttribute('aria-label','Bubble '+(i+1)+(s.popped[i]?', popped':', raised'));b.setAttribute('aria-pressed',String(s.popped[i]));});
  for(const m of miniBoards)m.button.setAttribute('aria-pressed',String(m.t.id===state.selected));
  $('mute').textContent=state.muted?'Pop sounds off':'Pop sounds on';
  $('mute').setAttribute('aria-pressed',String(state.muted));
  $('musicMute').textContent=state.musicMuted?'Music off':'Music on';
  $('musicMute').setAttribute('aria-pressed',String(state.musicMuted));
}
// Tiny original, non-musical dry pop. Synthesize locally so swipe interactions
// are not delayed by downloading sound files or triggering media playback.
let audioContext=null,popBuffer=null,lastSound=0;
function unlock(){
  if(state.muted)return;
  try{
    const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
    if(!audioContext){
      audioContext=new Audio();const rate=audioContext.sampleRate,len=Math.floor(rate*.075);
      popBuffer=audioContext.createBuffer(1,len,rate);const data=popBuffer.getChannelData(0);
      let noise=0,seed=87931;
      for(let i=0;i<len;i++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;const raw=seed/4294967296*2-1;
        noise=noise*.55+raw*.45;
        const t=i/rate,env=Math.exp(-t*65),click=Math.sin(2*Math.PI*(165*t-980*t*t))*Math.exp(-t*78);
        data[i]=(noise*.56+click*.46)*env*Math.min(1,i/10);
      }
    }
    if(audioContext.state!=='running')audioContext.resume().catch(()=>{});
  }catch{}
}
function sound(){
  if(state.muted)return;
  unlock();if(!audioContext||!popBuffer)return;
  try{
    // Stagger bubbles crossed in a single input sample slightly, never block.
    const at=Math.max(audioContext.currentTime,Math.min(lastSound+.017,audioContext.currentTime+.05));lastSound=at;
    const src=audioContext.createBufferSource(),gain=audioContext.createGain();src.buffer=popBuffer;src.playbackRate.value=.9+Math.random()*.22;
    gain.gain.value=.42;src.connect(gain);gain.connect(audioContext.destination);src.start(at);src.onended=()=>{src.disconnect();gain.disconnect()};
  }catch{}
}
function press(id){
  if(performance.now()<flipUntil||!G.pop(state,id))return false;
  startMusic();sound();const b=bubbleButtons[id];if(b){b.classList.add('popped');b.setAttribute('aria-label','Bubble '+(id+1)+', popped');b.setAttribute('aria-pressed','true')}
  save();if(G.isComplete(state))celebrate();return true;
}
function points(){
  return bubbleButtons.map((b,id)=>{const r=b.getBoundingClientRect();return {id,x:r.left+r.width/2,y:r.top+r.height/2,r:Math.max(Math.min(r.width,r.height)*.48,16)}});
}
function travel(from,to,initial=false){
  const hits=G.swipeHits(points(),from,to,3);
  if(initial){for(const id of hits){if(press(id))break;}}else for(const id of hits)press(id);
}
board.addEventListener('pointerdown',e=>{
  if((e.pointerType==='mouse'&&e.button!==0)||performance.now()<flipUntil)return;
  e.preventDefault();startMusic();unlock();
  const p={x:e.clientX,y:e.clientY};pointers.set(e.pointerId,p);
  try{board.setPointerCapture(e.pointerId)}catch{}
  travel(p,p,true);
});
board.addEventListener('pointermove',e=>{
  const old=pointers.get(e.pointerId);if(!old)return;
  const events=typeof e.getCoalescedEvents==='function'?e.getCoalescedEvents():[];
  let previous=old;
  for(const m of events.length?events:[e]){const p={x:m.clientX,y:m.clientY};travel(previous,p);previous=p}
  pointers.set(e.pointerId,previous);
});
function endPointer(e){pointers.delete(e.pointerId)}
board.addEventListener('pointerup',endPointer);
board.addEventListener('pointercancel',endPointer);
board.addEventListener('lostpointercapture',endPointer);
$('flip').onclick=()=>{
  if(performance.now()<flipUntil)return;
  startMusic();clearGesture();clearSparkles();flipUntil=performance.now()+180;G.flip(state);renderState();save();
};
$('gear').onclick=()=>{clearGesture();$('settings').showModal()};
$('mute').onclick=()=>{state.muted=!state.muted;save();renderState();if(!state.muted)unlock()};
$('musicMute').onclick=()=>{state.musicMuted=!state.musicMuted;save();renderState();if(state.musicMuted)stopMusic();else startMusic()};
$('reset').onclick=()=>{state=G.reset(state);trayPage=G.pageFor(state.selected);makeTray();save();$('settings').close();renderBoard()};
$('close').onclick=()=>$('settings').close();
window.addEventListener('resize',resize);
window.addEventListener('pageshow',e=>{if(!e.persisted)return;try{state=G.restore(localStorage.getItem(G.KEY))}catch{};if(state.musicMuted)stopMusic();else if(musicActivated)startMusic();trayPage=G.pageFor(state.selected);makeTray();renderBoard()});
new ResizeObserver(resize).observe(area);
new ResizeObserver(resize).observe(tray);
makeTray();renderBoard();
