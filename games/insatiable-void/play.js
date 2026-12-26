'use strict';
const root=window.InsatiableVoid,$=id=>document.getElementById(id);
const chosen=new URLSearchParams(window.location.search).get('world');
if(chosen&&Object.hasOwn(root.WORLDS,chosen)){
const G=root.forWorld(chosen),field=$('field'),ctx=field.getContext('2d'),steer=$('steering');
$('world-picker').hidden=true;$('game').hidden=false;
$('scene').setAttribute('aria-label',G.world.title);$('scene').style.background=G.world.palette;
$('progress').setAttribute('aria-label',G.world.title+' collected');
$('loading').setAttribute('aria-label','Loading '+G.world.title);
$('check').setAttribute('aria-label',G.world.title+' cleared');
G.world.icons.forEach((name,i)=>{$('icon-'+i).src=G.asset(name)});
let state;try{state=G.restore(localStorage.getItem(G.KEY))}catch{state=G.fresh()}
let items=[],eatenSet=new Set(),mass=0,displayRadius=G.START_RADIUS;
let vw=1,vh=1,dpr=1,thumbHeight=0,view=G.camera(vw,vh,state.x,state.y,thumbHeight,displayRadius);
let pointer=null,keys=new Set(),autoTarget=null,active=new Map(),stars=[],images={},ready=false,last=0,raf=0,finishAt=0,lastSave=0;
// An optional global preference, independent of world progress and restarts.
let tapMode=false;try{tapMode=localStorage.getItem(G.TAP_MODE_KEY)==='true'}catch{}
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function save(){try{localStorage.setItem(G.KEY,JSON.stringify(state))}catch{}}
function clearInput(){
  const previous=pointer;pointer=null;keys.clear();autoTarget=null;
  if(previous)try{if(field.hasPointerCapture(previous.id))field.releasePointerCapture(previous.id)}catch{}
}
function updateStatus(){
  const count=state.eaten.length,total=G.itemTotal(state),growth=G.growth(mass);
  $('progress').setAttribute('aria-valuemax',String(total));$('progress').setAttribute('aria-valuenow',String(count));
  $('fill').style.width=count/total*100+'%';
  $('growth-fill').style.width=growth.progress*100+'%';
  $('growth').setAttribute('aria-valuenow',String(Math.round(growth.progress*100)));
  $('growth').setAttribute('aria-valuetext',growth.nextMass===null?'Largest size':Math.round(growth.progress*100)+'% to size '+(growth.level+1));
  $('growth-level').textContent=growth.nextMass===null?growth.level:growth.level+1;
  $('status').textContent=G.complete(state)?G.world.title+' cleared':count+' of '+total+' objects collected, size '+growth.level;
  $('tap-mode').setAttribute('aria-pressed',String(tapMode));
  $('mute').textContent=state.muted?'Sound off':'Sound on';$('mute').setAttribute('aria-pressed',String(state.muted));
}
function resetSession(){
  items=G.layout(state.round,state.layoutVersion);eatenSet=new Set(state.eaten);mass=G.massFor(items,state.eaten);
  displayRadius=G.radius(mass);active=new Map();stars=[];finishAt=0;clearInput();updateStatus();
  $('completion').hidden=!G.complete(state)||!ready;view=G.camera(vw,vh,state.x,state.y,thumbHeight,displayRadius);save();
}
function resize(){
  const rect=field.getBoundingClientRect();vw=Math.max(1,rect.width);vh=Math.max(1,rect.height);thumbHeight=steer.getBoundingClientRect().height;
  dpr=Math.max(1,Math.min(window.devicePixelRatio||1,2));field.width=Math.round(vw*dpr);field.height=Math.round(vh*dpr);
  view=G.camera(vw,vh,state.x,state.y,thumbHeight,displayRadius);if(ready)draw(performance.now());
}
function picture(name,src){return new Promise((resolve,reject)=>{
  const i=new Image();i.onload=()=>resolve([name,i]);i.onerror=()=>reject(Error('Artwork unavailable'));i.src=src;
})}
async function load(){
  ready=false;$('loading').hidden=false;$('retry').hidden=true;clearInput();
  try{
    const entries=await Promise.all([picture('board',G.background),...G.artKeys.map(type=>picture(type,G.asset(type)))]);
    images=Object.fromEntries(entries);ready=true;$('loading').hidden=true;resetSession();resize();schedule();
  }catch{$('loading').hidden=true;$('retry').hidden=false}
}
function schedule(){if(!raf&&!document.hidden)raf=requestAnimationFrame(tick)}
function sprite(p,x=G.ground(p).x,y=G.ground(p).y,scale=1,angle=0,opacity=1,shadow=true){
  const image=images[G.artKey(p)];if(!image)return;
  const {w,h}=G.artDimensions(p);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=opacity;
  if(shadow&&p.type!=='portal'){
    ctx.fillStyle='rgba(52,66,24,.17)';ctx.beginPath();ctx.ellipse(0,h*.11*scale,w*.35*scale,Math.max(2,h*.11*scale),0,0,Math.PI*2);ctx.fill();
  }
  // Pivot about the object's ground contact rather than its center.
  ctx.drawImage(image,-w*scale/2,-h*scale*(p.type==='portal'?.5:.68),w*scale,h*scale);ctx.restore();
}
function draw(now){
  if(!ready)return;
  view=G.camera(vw,vh,state.x,state.y,thumbHeight,displayRadius);
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,vw,vh);
  ctx.save();ctx.scale(view.scale,view.scale);ctx.translate(-view.x,-view.y);
  const bounds=G.boardSize(state);
  // Reuse the approved painting at its original scale. Reflections align
  // at tile edges; only tiles outside the traversable world are shaded.
  const firstX=Math.floor(view.x/G.BASE_W),lastX=Math.ceil((view.x+view.width)/G.BASE_W);
  const firstY=Math.floor(view.y/G.BASE_H),lastY=Math.ceil((view.y+view.height)/G.BASE_H);
  for(let iy=firstY;iy<lastY;iy++)for(let ix=firstX;ix<lastX;ix++){
    const x=ix*G.BASE_W,y=iy*G.BASE_H,flipX=Math.abs(ix%2)===1,flipY=Math.abs(iy%2)===1;
    ctx.save();ctx.translate(x+(flipX?G.BASE_W:0),y+(flipY?G.BASE_H:0));ctx.scale(flipX?-1:1,flipY?-1:1);
    ctx.drawImage(images.board,0,0,G.BASE_W,G.BASE_H);ctx.restore();
    if(x<0||y<0||x>=bounds.w||y>=bounds.h){ctx.fillStyle=G.world.edge;ctx.fillRect(x,y,G.BASE_W,G.BASE_H)}
  }
  ctx.strokeStyle=G.world.border;ctx.lineWidth=4;ctx.strokeRect(0,0,bounds.w,bounds.h);
  // Render the approved rim at a size that makes the black aperture match
  // the very same radius used for physical fit.
  const r=displayRadius,w=r*2/G.ART_WIDTH_RATIO,h=w*213/337;
  if(!reduced.matches){ctx.save();ctx.globalAlpha=.13+.05*Math.sin(now/420);ctx.fillStyle='#d59bff';ctx.beginPath();ctx.ellipse(state.x,state.y,w*.51,h*.48,0,0,Math.PI*2);ctx.fill();ctx.restore()}
  ctx.drawImage(images.portal,state.x-w/2,state.y-h/2,w,h);
  // Falling sprites are clipped to the dark aperture so they visibly
  // disappear below the rim, not just shrink across the ground.
  for(const a of active.values()){
    if(!a.committed)continue;
    const pose=G.absorptionPose(a,state,r,reduced.matches);
    if(!pose.inside)continue;
    ctx.save();ctx.beginPath();ctx.ellipse(state.x,state.y,r,r*G.OPENING_RATIO,0,0,Math.PI*2);ctx.clip();
    sprite(a.p,pose.x,pose.y,pose.scale,pose.angle,1,false);ctx.restore();
  }
  for(const p of items){
    if(eatenSet.has(p.id))continue;
    const a=active.get(p.id);
    if(a){
      const pose=G.absorptionPose(a,state,r,reduced.matches);
      if(!pose.inside)sprite(p,pose.x,pose.y,pose.scale,pose.angle,1,!a.committed);
      continue;
    }
    if(p.x+p.w<view.x||p.x-p.w>view.x+view.width||p.y+p.h<view.y||p.y-p.h>view.y+view.height)continue;
    sprite(p);
  }
  for(const p of stars){
    const t=G.clamp((now-p.start)/p.duration,0,1);if(t>=1)continue;
    const dist=reduced.matches?.65:Math.sin(t*Math.PI/2);
    ctx.save();ctx.globalAlpha=reduced.matches?.9:(1-t)*.95;ctx.fillStyle=p.color;
    ctx.font='bold '+p.size+'px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText('✦',p.x+Math.cos(p.angle)*p.distance*dist,p.y+Math.sin(p.angle)*p.distance*dist*.66);ctx.restore();
  }
  ctx.restore();
}
let audioContext=null,lastSound=0;
function unlock(){
  if(state.muted)return;
  try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;if(!audioContext)audioContext=new AC();if(audioContext.state!=='running')audioContext.resume().catch(()=>{})}catch{}
}
function plop(){
  if(state.muted||!audioContext||audioContext.state!=='running')return;
  try{
    const t=audioContext.currentTime;if(t-lastSound<.055)return;lastSound=t;
    const osc=audioContext.createOscillator(),gain=audioContext.createGain();
    osc.type='sine';osc.frequency.setValueAtTime(235,t);osc.frequency.exponentialRampToValueAtTime(71,t+.11);
    gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.22,t+.012);gain.gain.exponentialRampToValueAtTime(.001,t+.13);
    osc.connect(gain);gain.connect(audioContext.destination);osc.start(t);osc.stop(t+.14);
    osc.onended=()=>{osc.disconnect();gain.disconnect()};
  }catch{}
}
function burst(x,y,now,count=6,large=false){
  const colors=['#ffe4a0','#eac0ff','#fff8dc','#d5a0ff','#f7cf82'];
  for(let i=0;i<count;i++)stars.push({x,y,start:now,duration:large?1200:470+Math.random()*160,angle:i*Math.PI*2/count,distance:(large?180:42)+Math.random()*(large?120:45),size:(large?24:13)+Math.random()*(large?20:10),color:colors[i%colors.length]});
  if(stars.length>120)stars.splice(0,stars.length-120);
}
function getVector(){
  if(keys.size){
    let x=0,y=0;for(const k of keys){x+=k==='ArrowLeft'?-1:k==='ArrowRight'?1:0;y+=k==='ArrowUp'?-1:k==='ArrowDown'?1:0}
    return {x,y};
  }
  return pointer?G.steering(pointer.dx,pointer.dy):null;
}
function tick(now){
  raf=0;const dt=last?Math.min((now-last)/1000,.075):0;last=now;
  if(!ready||document.hidden)return;
  if(!$('settings').open&&!G.complete(state)){
    const vector=getVector();
    let autoMoving=false,arrived=false;
    if(keys.size){autoTarget=null;if(vector)G.moveVector(state,vector,dt,displayRadius)}
    else if(tapMode&&autoTarget){
      if(autoTarget.id!==null&&eatenSet.has(autoTarget.id))autoTarget=null;
      else{
        autoMoving=true;arrived=G.moveToward(state,autoTarget,dt,displayRadius);
        if(arrived)autoTarget=null;
      }
    }else if(!tapMode&&vector)G.moveVector(state,vector,dt,displayRadius);
    const previousLevel=G.growth(mass).level;
    const result=G.advanceAbsorption(state,items,eatenSet,mass,active,dt,displayRadius,reduced.matches);mass=result.mass;
    if(result.eaten.length){
      for(const p of result.eaten){
        burst(state.x,state.y,now,G.requiredRadius(p)>75?9:3);
      }
      if(G.growth(mass).level>previousLevel)burst(state.x,state.y,now,reduced.matches?6:18,true);
      plop();updateStatus();save();
      if(G.complete(state)){clearInput();finishAt=now+(reduced.matches?200:1000);burst(state.x,state.y,now,reduced.matches?12:38,true)}
    }
    if(arrived||((vector||autoMoving)&&now-lastSave>800)){save();lastSave=now}
  }
  const targetRadius=G.radius(mass);displayRadius=reduced.matches?targetRadius:displayRadius+(targetRadius-displayRadius)*Math.min(1,dt*10);
  if(Math.abs(targetRadius-displayRadius)<.05)displayRadius=targetRadius;
  stars=stars.filter(s=>now-s.start<s.duration);
  if(finishAt&&now>=finishAt){finishAt=0;$('completion').hidden=false}
  draw(now);schedule();
}
// A floating, invisible analog origin follows the initial touch anywhere
// on the playfield, with the same speed and dead zone as the previous strip.
field.addEventListener('pointerdown',e=>{
  if(!ready||G.complete(state)||pointer||$('settings').open||(e.pointerType==='mouse'&&e.button!==0))return;
  e.preventDefault();unlock();
  pointer={id:e.pointerId,startX:e.clientX,startY:e.clientY,dx:0,dy:0,target:null};
  if(tapMode){
    // A fresh tap interrupts the previous route. Capture what was under the
    // finger at touch-down, even if the camera was moving a moment earlier.
    autoTarget=null;
    const bounds=field.getBoundingClientRect(),point=G.toWorld(view,e.clientX-bounds.left,e.clientY-bounds.top);
    pointer.target=G.tapTarget(items,eatenSet,point.x,point.y,14/view.scale);
  }
  try{field.setPointerCapture(e.pointerId)}catch{}
});
field.addEventListener('pointermove',e=>{
  if(pointer?.id!==e.pointerId)return;
  e.preventDefault();pointer.dx=e.clientX-pointer.startX;pointer.dy=e.clientY-pointer.startY;
});
function end(e){
  if(pointer?.id!==e.pointerId)return;
  const target=tapMode&&e.type==='pointerup'&&Math.hypot(pointer.dx,pointer.dy)<=24?pointer.target:null;
  clearInput();
  if(target)autoTarget=target;
  save();
}
field.addEventListener('pointerup',end);field.addEventListener('pointercancel',end);field.addEventListener('lostpointercapture',end);
for(const el of [field]){
  el.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();unlock();autoTarget=null;keys.add(e.key)});
  el.addEventListener('keyup',e=>{if(keys.delete(e.key)){e.preventDefault();save()}});
  el.addEventListener('blur',()=>keys.clear());
}
window.addEventListener('blur',()=>{clearInput();save()});
$('settings').addEventListener('close',clearInput);
$('gear').onclick=()=>{clearInput();save();$('settings').showModal()};
$('tap-mode').onclick=()=>{
  clearInput();tapMode=!tapMode;
  try{localStorage.setItem(G.TAP_MODE_KEY,String(tapMode))}catch{}
  updateStatus();save();if(tapMode)unlock();
};
$('close').onclick=()=>$('settings').close();
$('mute').onclick=()=>{state.muted=!state.muted;updateStatus();save();if(!state.muted)unlock()};
$('restart').onclick=()=>{state=G.fresh(state.round,state.muted);$('settings').close();resetSession()};
$('reset').onclick=()=>{state=G.fresh(0,state.muted);$('settings').close();resetSession()};
$('next').onclick=()=>{if(!G.complete(state))return;unlock();state=G.next(state);resetSession()};
$('retry').onclick=load;
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();save();if(raf)cancelAnimationFrame(raf);raf=0;last=0}else schedule()});
window.addEventListener('pagehide',()=>{clearInput();save()});
window.addEventListener('pageshow',e=>{if(!e.persisted)return;try{state=G.restore(localStorage.getItem(G.KEY))}catch{};if(ready)resetSession();last=0;schedule()});
window.addEventListener('resize',resize);const observer=new ResizeObserver(resize);observer.observe(field);observer.observe(steer);
resetSession();resize();load();

}
