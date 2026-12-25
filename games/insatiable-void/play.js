'use strict';
const root=window.InsatiableVoid,$=id=>document.getElementById(id);
const chosen=new URLSearchParams(window.location.search).get('world');
if(chosen&&Object.hasOwn(root.WORLDS,chosen)){
const G=root.forWorld(chosen),field=$('field'),ctx=field.getContext('2d'),steer=$('steering'),stick=$('thumbstick'),knob=$('knob');
$('world-picker').hidden=true;$('game').hidden=false;
$('scene').setAttribute('aria-label',G.world.title);$('scene').style.background=G.world.palette;
$('progress').setAttribute('aria-label',G.world.title+' collected');
$('loading').setAttribute('aria-label','Loading '+G.world.title);
$('check').setAttribute('aria-label',G.world.title+' cleared');
G.world.icons.forEach((name,i)=>{$('icon-'+i).src=G.asset(name)});
let state;try{state=G.restore(localStorage.getItem(G.KEY))}catch{state=G.fresh()}
let items=[],eatenSet=new Set(),mass=0,displayRadius=G.START_RADIUS;
let vw=1,vh=1,dpr=1,view=G.camera(vw,vh,state.x,state.y);
let pointer=null,keys=new Set(),animations=[],stars=[],images={},ready=false,last=0,raf=0,finishAt=0,lastSave=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function save(){try{localStorage.setItem(G.KEY,JSON.stringify(state))}catch{}}
function clearInput(){
  pointer=null;keys.clear();stick.style.left='';stick.style.top='';knob.style.transform='';
}
function updateStatus(){
  const count=state.eaten.length;
  $('progress').setAttribute('aria-valuemax',String(G.TOTAL));$('progress').setAttribute('aria-valuenow',String(count));
  $('fill').style.width=count/G.TOTAL*100+'%';
  $('status').textContent=G.complete(state)?G.world.title+' cleared':count+' of '+G.TOTAL+' objects collected';
  $('mute').textContent=state.muted?'Sound off':'Sound on';$('mute').setAttribute('aria-pressed',String(state.muted));
}
function resetSession(){
  items=G.layout(state.round);eatenSet=new Set(state.eaten);mass=G.massFor(items,state.eaten);
  displayRadius=G.radius(mass);animations=[];stars=[];finishAt=0;clearInput();updateStatus();
  $('completion').hidden=!G.complete(state)||!ready;view=G.camera(vw,vh,state.x,state.y);save();
}
function resize(){
  const rect=field.getBoundingClientRect();vw=Math.max(1,rect.width);vh=Math.max(1,rect.height);
  dpr=Math.max(1,Math.min(window.devicePixelRatio||1,2));field.width=Math.round(vw*dpr);field.height=Math.round(vh*dpr);
  view=G.camera(vw,vh,state.x,state.y);if(ready)draw(performance.now());
}
function picture(name,src){return new Promise((resolve,reject)=>{
  const i=new Image();i.onload=()=>resolve([name,i]);i.onerror=()=>reject(Error('Artwork unavailable'));i.src=src;
})}
async function load(){
  ready=false;$('loading').hidden=false;$('retry').hidden=true;clearInput();
  try{
    const entries=await Promise.all([picture('board',G.background),...Object.keys(G.TYPES).map(type=>picture(type,G.asset(type)))]);
    images=Object.fromEntries(entries);ready=true;$('loading').hidden=true;resetSession();resize();schedule();
  }catch{$('loading').hidden=true;$('retry').hidden=false}
}
function schedule(){if(!raf&&!document.hidden)raf=requestAnimationFrame(tick)}
function sprite(p,x=p.x,y=p.y,scale=1,angle=0,opacity=1,shadow=true){
  const image=images[p.type];if(!image)return;
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=opacity;
  if(shadow&&p.type!=='portal'){
    ctx.fillStyle='rgba(52,66,24,.17)';ctx.beginPath();ctx.ellipse(0,p.h*.29*scale,p.w*.35*scale,Math.max(2,p.h*.11*scale),0,0,Math.PI*2);ctx.fill();
  }
  let w=p.w,h=p.h;
  if(G.id!=='orchard'&&image.naturalWidth&&image.naturalHeight){
    const fit=Math.min(w/image.naturalWidth,h/image.naturalHeight);
    w=image.naturalWidth*fit;h=image.naturalHeight*fit;
  }
  ctx.drawImage(image,-w*scale/2,-h*scale/2,w*scale,h*scale);ctx.restore();
}
function draw(now){
  if(!ready)return;
  view=G.camera(vw,vh,state.x,state.y);
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,vw,vh);
  ctx.save();ctx.scale(view.scale,view.scale);ctx.translate(-view.x,-view.y);
  // Mirrored grass appears only beyond the traversable world and is
  // slightly shaded. This keeps the active portal centered at the edges too.
  for(let iy=-1;iy<=1;iy++)for(let ix=-1;ix<=1;ix++){
    const x=ix*G.W,y=iy*G.H;
    if(x+G.W<=view.x||x>=view.x+view.width||y+G.H<=view.y||y>=view.y+view.height)continue;
    ctx.save();ctx.translate(x+(ix?G.W:0),y+(iy?G.H:0));ctx.scale(ix?-1:1,iy?-1:1);
    ctx.drawImage(images.board,0,0,G.W,G.H);ctx.restore();
    if(ix||iy){ctx.fillStyle=G.world.edge;ctx.fillRect(x,y,G.W,G.H)}
  }
  ctx.strokeStyle=G.world.border;ctx.lineWidth=4;ctx.strokeRect(0,0,G.W,G.H);
  // A subtle expansion follows each successful meal. The approved portal
  // illustration is untouched; only a gentle halo is animated separately.
  const r=displayRadius,w=r*2.28,h=w*213/337;
  if(!reduced.matches){ctx.save();ctx.globalAlpha=.13+.05*Math.sin(now/420);ctx.fillStyle='#d59bff';ctx.beginPath();ctx.ellipse(state.x,state.y,w*.51,h*.48,0,0,Math.PI*2);ctx.fill();ctx.restore()}
  ctx.drawImage(images.portal,state.x-w/2,state.y-h/2,w,h);
  for(const p of items){
    if(eatenSet.has(p.id)||p.x+p.w<view.x||p.x-p.w>view.x+view.width||p.y+p.h<view.y||p.y-p.h>view.y+view.height)continue;
    sprite(p);
  }
  // Shrink, rotate and pull each collectible into the travelling portal.
  for(const a of animations){
    const t=G.clamp((now-a.start)/a.duration,0,1),ease=t*t*(3-2*t),s=Math.max(.001,1-ease);
    sprite(a.p,a.p.x+(state.x-a.p.x)*ease,a.p.y+(state.y-a.p.y)*ease,s,reduced.matches?0:a.spin*ease,1-t*.6,false);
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
    if(vector)G.moveVector(state,vector,dt);
    const result=G.collect(state,items,eatenSet,mass);mass=result.mass;
    if(result.eaten.length){
      for(const p of result.eaten){
        animations.push({p,start:now,duration:reduced.matches?70:230+p.need*.9,spin:(p.id%2===0?-1:1)*.9});
        burst(p.x,p.y,now,p.need>75?9:4);
      }
      plop();updateStatus();save();
      if(G.complete(state)){clearInput();finishAt=now+(reduced.matches?200:1000);burst(state.x,state.y,now,reduced.matches?12:38,true)}
    }
    if(vector&&now-lastSave>800){save();lastSave=now}
  }
  const targetRadius=G.radius(mass);displayRadius=reduced.matches?targetRadius:displayRadius+(targetRadius-displayRadius)*Math.min(1,dt*10);
  if(Math.abs(targetRadius-displayRadius)<.05)displayRadius=targetRadius;
  animations=animations.filter(a=>now-a.start<a.duration);stars=stars.filter(s=>now-s.start<s.duration);
  if(finishAt&&now>=finishAt){finishAt=0;$('completion').hidden=false}
  draw(now);schedule();
}
const point=e=>{const r=steer.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top,w:r.width,h:r.height}};
steer.addEventListener('pointerdown',e=>{
  if(!ready||G.complete(state)||pointer||$('settings').open||(e.pointerType==='mouse'&&e.button!==0))return;
  e.preventDefault();unlock();const p=point(e);
  pointer={id:e.pointerId,startX:p.x,startY:p.y,dx:0,dy:0};
  // Touch anywhere in the lower strip to set a comfortable thumb origin.
  const inset=Math.min(45,p.h/2);
  stick.style.left=G.clamp(p.x,inset,Math.max(inset,p.w-inset))+'px';
  stick.style.top=G.clamp(p.y,inset,Math.max(inset,p.h-inset))+'px';
  knob.style.transform='translate(0,0)';
  try{steer.setPointerCapture(e.pointerId)}catch{}
});
steer.addEventListener('pointermove',e=>{
  if(pointer?.id!==e.pointerId)return;
  const p=point(e);pointer.dx=p.x-pointer.startX;pointer.dy=p.y-pointer.startY;
  const v=G.steering(pointer.dx,pointer.dy);
  knob.style.transform='translate('+v.x*24+'px,'+v.y*24+'px)';
});
function end(e){
  if(pointer?.id!==e.pointerId)return;
  clearInput();save();
}
steer.addEventListener('pointerup',end);steer.addEventListener('pointercancel',end);steer.addEventListener('lostpointercapture',end);
for(const el of [field,steer]){
  el.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();unlock();keys.add(e.key)});
  el.addEventListener('keyup',e=>{if(keys.delete(e.key)){e.preventDefault();save()}});
  el.addEventListener('blur',()=>keys.clear());
}
window.addEventListener('blur',()=>{clearInput();save()});
$('settings').addEventListener('close',clearInput);
$('gear').onclick=()=>{clearInput();save();$('settings').showModal()};
$('close').onclick=()=>$('settings').close();
$('mute').onclick=()=>{state.muted=!state.muted;updateStatus();save();if(!state.muted)unlock()};
$('restart').onclick=()=>{state=G.fresh(state.round,state.muted);$('settings').close();resetSession()};
$('reset').onclick=()=>{state=G.fresh(0,state.muted);$('settings').close();resetSession()};
$('next').onclick=()=>{if(!G.complete(state))return;unlock();state=G.next(state);resetSession()};
$('retry').onclick=load;
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();save();if(raf)cancelAnimationFrame(raf);raf=0;last=0}else schedule()});
window.addEventListener('pagehide',()=>{clearInput();save()});
window.addEventListener('pageshow',e=>{if(!e.persisted)return;try{state=G.restore(localStorage.getItem(G.KEY))}catch{};if(ready)resetSession();last=0;schedule()});
window.addEventListener('resize',resize);new ResizeObserver(resize).observe(field);
resetSession();resize();load();

}
