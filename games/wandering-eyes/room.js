'use strict';
const G=window.WanderingEyes;
const $=id=>document.getElementById(id);
const viewport=$('viewport'),world=$('world'),targets=$('targets'),counter=$('count');
let progress;try{progress=G.restoreProgress(localStorage.getItem(G.KEY))}catch{progress=G.restoreProgress(null)}
let state=progress[progress.mode];
const count=()=>G.countFor(progress.mode);
let eyes=[],view=null,previousSize=null,highlight=null;
let pointers=new Map(),gesture=null;
const roomImage=$('roomImage');
let sceneReady=false,loadSequence=0,loadedScene=null,preloadImage=null;
const getSize=()=>({w:Math.max(1,viewport.clientWidth),h:Math.max(1,viewport.clientHeight)});
function persist(){progress[progress.mode]=state;try{localStorage.setItem(G.KEY,JSON.stringify(progress))}catch{}}
function renderView(){
  world.style.transform='translate('+view.x+'px,'+view.y+'px) scale('+view.scale+')';
  const {w,h}=getSize();
  $('zoomOut').disabled=view.scale<=G.fit(w,h)+.002;
  $('zoomIn').disabled=view.scale>=Math.max(w/G.WIDTH,h/G.HEIGHT)*3.2-.002;
}
function resetView(){
  const {w,h}=getSize();view=G.initialView(w,h);previousSize={w,h};renderView();
}
function resize(){
  const {w,h}=getSize();
  if(!view||!previousSize){resetView();return}
  if(previousSize.w===w&&previousSize.h===h)return;
  const old=previousSize;
  // Preserve viewed room center and zoom relative to the fitted scene.
  const cx=(old.w/2-view.x)/view.scale,cy=(old.h/2-view.y)/view.scale;
  const scale=view.scale/G.fit(old.w,old.h)*G.fit(w,h);
  view=G.clampView({scale,x:w/2-cx*scale,y:h/2-cy*scale},w,h);
  previousSize={w,h};renderView();
}
function renderStatus(){
  const n=state.found.length;
  counter.textContent=n+'/'+count();
  counter.setAttribute('aria-label',n+' of '+count()+' eyes found');
  $('finishedCount').textContent=count()+'/'+count();
  $('finishedCount').parentElement.setAttribute('aria-label','All '+count()+' eyes found');
  $('normalMode').setAttribute('aria-pressed',String(progress.mode==='normal'));
  $('hardMode').setAttribute('aria-pressed',String(progress.mode==='hard'));
  $('completion').hidden=!sceneReady||n!==count();
  $('hint').hidden=!sceneReady||n===count();
}
function placeEyes(){
  highlight=null;targets.replaceChildren();eyes=G.layout(state.round,progress.mode);
  for(const eye of eyes){
    if(state.found.includes(eye.id))continue;
    const b=document.createElement('button');b.type='button';b.className='target';b.dataset.eye=eye.id;
    b.setAttribute('aria-label','Collect hidden eyeball');
    b.style.left=eye.x+'px';b.style.top=eye.y+'px';b.style.width=eye.size+'px';b.style.height=eye.size+'px';
    const img=document.createElement('img');img.src='assets/eye-'+eye.color+'.webp';img.alt='';img.draggable=false;
    b.append(img);targets.append(b);
    // Native keyboard activation; pointer gestures are handled at viewport level.
    b.addEventListener('click',e=>{if(e.detail===0)take(eye.id)});
    b.addEventListener('focus',()=>{if(!b.matches(':focus-visible'))return;const {w,h}=getSize();view=G.focusSpot(view,eye,w,h);renderView()});
  }
  renderStatus();
}
function take(id){
  if(!sceneReady)return;
  const next=G.collect(state,id,progress.mode);if(next===state)return;state=next;persist();
  const item=targets.querySelector('[data-eye="'+id+'"]');
  if(item){item.classList.remove('hint');item.classList.add('found');item.disabled=true;item.tabIndex=-1;
    setTimeout(()=>item.remove(),300);}
  if(highlight===id)highlight=null;
  renderStatus();
}
async function showScene(){
  const scene=G.sceneFor(state.round),sequence=++loadSequence;
  sceneReady=false;highlight=null;targets.replaceChildren();eyes=[];
  pointers.clear();gesture=null;viewport.classList.remove('dragging');
  viewport.dataset.state='loading';viewport.setAttribute('aria-busy','true');
  $('sceneLoading').hidden=false;$('sceneRetry').hidden=true;
  renderStatus();
  try{
    if(loadedScene!==scene.id||roomImage.getAttribute('src')!==scene.asset||!roomImage.complete||!roomImage.naturalWidth){
      // Decode only this scene; never show eyes over the previous room.
      roomImage.alt=scene.alt;
      if(typeof roomImage.decode==='function'){
        roomImage.src=scene.asset;
        await roomImage.decode();
      }else{
        await new Promise((resolve,reject)=>{
          roomImage.onload=()=>resolve();roomImage.onerror=()=>reject(new Error('Scene image unavailable'));
          roomImage.src=scene.asset;
        });
      }
    }
    if(sequence!==loadSequence)return;
    if(!roomImage.naturalWidth)throw new Error('Scene image unavailable');
    loadedScene=scene.id;sceneReady=true;viewport.dataset.state='ready';viewport.setAttribute('aria-busy','false');
    $('sceneLoading').hidden=true;placeEyes();
    // Prefetch just the immediate next image to keep replay snappy.
    preloadImage=new Image();preloadImage.src=G.sceneFor(G.nextRound(state.round)).asset;
  }catch{
    if(sequence!==loadSequence)return;
    loadedScene=null;viewport.dataset.state='error';viewport.setAttribute('aria-busy','false');
    $('sceneLoading').hidden=true;$('sceneRetry').hidden=false;
  }
}
function start(round){
  state=G.startState(round);persist();resetView();showScene();
}
function point(e){const r=viewport.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
function midpoint(a,b){return{x:(a.x+b.x)/2,y:(a.y+b.y)/2}}
function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function zoom(scale,x,y){const {w,h}=getSize();view=G.zoomAt(view,scale,x,y,w,h);renderView()}
function pan(dx,dy){const {w,h}=getSize();view=G.clampView({scale:view.scale,x:view.x+dx,y:view.y+dy},w,h);renderView()}
viewport.addEventListener('pointerdown',e=>{
  if(!sceneReady||(e.pointerType==='mouse'&&e.button!==0))return;
  e.preventDefault();
  const p=point(e);pointers.set(e.pointerId,p);
  try{viewport.setPointerCapture(e.pointerId)}catch{}
  if(pointers.size===1)gesture={start:p,moved:false};
  else if(gesture)gesture.moved=true;
});
viewport.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId)||!gesture)return;
  const old=pointers.get(e.pointerId),p=point(e);
  const before=[...pointers.values()];
  pointers.set(e.pointerId,p);
  const after=[...pointers.values()];
  if(after.length>=2){
    gesture.moved=true;
    const oldMid=midpoint(before[0],before[1]),newMid=midpoint(after[0],after[1]);
    const beforeDistance=distance(before[0],before[1]),afterDistance=distance(after[0],after[1]);
    if(beforeDistance>1)zoom(view.scale*afterDistance/beforeDistance,oldMid.x,oldMid.y);
    pan(newMid.x-oldMid.x,newMid.y-oldMid.y);
  }else{
    if(!gesture.moved&&distance(gesture.start,p)>7){gesture.moved=true;pan(p.x-gesture.start.x,p.y-gesture.start.y)}
    else if(gesture.moved)pan(p.x-old.x,p.y-old.y);
  }
  if(gesture.moved)viewport.classList.add('dragging');
});
function end(e,cancelled=false){
  if(!pointers.has(e.pointerId))return;
  const p=point(e);const tap=!cancelled&&pointers.size===1&&gesture&&!gesture.moved&&distance(gesture.start,p)<=9;
  pointers.delete(e.pointerId);
  if(tap){const found=G.nearest(eyes,state.found,view,p.x,p.y,e.pointerType==='mouse'?15:24);if(found)take(found.id)}
  if(!pointers.size){gesture=null;viewport.classList.remove('dragging')}
  else if(gesture)gesture.moved=true;
}
viewport.addEventListener('pointerup',e=>end(e));
viewport.addEventListener('pointercancel',e=>end(e,true));
viewport.addEventListener('lostpointercapture',e=>end(e,true));
viewport.addEventListener('wheel',e=>{e.preventDefault();const p=point(e);zoom(view.scale*Math.exp(-e.deltaY*.002),p.x,p.y)},{passive:false});
$('zoomIn').onclick=()=>{const {w,h}=getSize();zoom(view.scale*1.4,w/2,h/2)};
$('zoomOut').onclick=()=>{const {w,h}=getSize();zoom(view.scale/1.4,w/2,h/2)};
$('hint').onclick=()=>{
  if(!sceneReady)return;
  const next=eyes.find(eye=>!state.found.includes(eye.id)&&eye.id===highlight)||eyes.find(eye=>!state.found.includes(eye.id));
  if(!next)return;
  targets.querySelector('.hint')?.classList.remove('hint');
  const {w,h}=getSize();view=G.focusSpot(view,next,w,h);renderView();highlight=next.id;
  targets.querySelector('[data-eye="'+next.id+'"]')?.classList.add('hint');
};
$('next').onclick=()=>{if(sceneReady&&state.found.length===count())start(G.nextRound(state.round))};
function selectMode(mode){
  if(mode===progress.mode)return;
  persist();progress.mode=mode;state=progress[mode];persist();resetView();showScene();
}
$('normalMode').onclick=()=>selectMode('normal');
$('hardMode').onclick=()=>selectMode('hard');
$('sceneRetry').onclick=()=>showScene();
$('settings').onclick=()=>$('settingsDialog').showModal();
$('close').onclick=()=>$('settingsDialog').close();
$('reset').onclick=()=>{$('settingsDialog').close();progress=G.restoreProgress(null);start(0)};
window.addEventListener('resize',resize);
window.addEventListener('pageshow',e=>{if(!e.persisted)return;try{progress=G.restoreProgress(localStorage.getItem(G.KEY));state=progress[progress.mode]}catch{};persist();resetView();showScene()});
new ResizeObserver(resize).observe(viewport);
persist();resetView();showScene();
