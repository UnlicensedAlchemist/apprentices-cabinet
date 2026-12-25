'use strict';
const {GEMS,KEY,orderFor,counts,matches,init,restore,place,remove,advance}=KittyJewelry;
const $=id=>document.getElementById(id), asset=name=>'assets/'+name+'.webp';
let state;try{state=restore(localStorage.getItem(KEY))}catch{state=init()}
let drag=null,completed=false,greeting=false,greetingTimer=null;
// All art is cropped from approved sprites. Ratios and aperture coordinates match those crops.
const MOUNTS={
 empty:[142/240,.50,.63,.77,.53],
 diamond:[165/240,.50,.63,.76,.53],
 emerald:[135/240,.49,.63,.78,.55],
 ruby:[148/240,.50,.63,.78,.54],
 sapphire:[141/240,.50,.60,.83,.56],
 amethyst:[163/240,.51,.62,.83,.55],
 citrine:[171/240,.50,.62,.82,.56]
};
const chainArt=new Image();chainArt.onload=()=>renderChain();chainArt.src=asset('chain-links');
const sayStatus=s=>$('status').textContent=s;
function persist(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{}}
function gemImage(g){const el=document.createElement('img');el.src=asset(g);el.alt='';el.draggable=false;return el}
function cancelVoice(){
 const a=$('thankAudio');a.pause();a.currentTime=0;
 if('speechSynthesis'in window)window.speechSynthesis.cancel();
}
function speakText(text){
 if(state.muted||!('speechSynthesis'in window))return;
 window.speechSynthesis.cancel();
 const voice=new SpeechSynthesisUtterance(text);voice.rate=.87;voice.pitch=1.12;window.speechSynthesis.speak(voice);
}
function thank(){
 if(state.muted)return;
 cancelVoice();const a=$('thankAudio');
 // Play in the activation event that finished the necklace, for mobile autoplay restrictions.
 const fallback=()=>speakText('Thank you for giving me my diamonds!');
 try{const p=a.play();if(p&&p.catch)p.catch(fallback)}catch{fallback()}
}
function readOrder(){
 if(completed){thank();return}
 const words=Object.entries(orderFor(state.index)).map(([g,n])=>n+' '+g+(n===1?'':'s'));
 speakText('Please give me '+words.join(' and ')+'.');
}
function renderOrder(){
 const order=orderFor(state.index),used=counts(state.slots),root=$('order');root.replaceChildren();
 for(const [g,n] of Object.entries(order)){
   const row=document.createElement('div');row.className='order-row'+((used[g]||0)>n?' excess':'');
   row.setAttribute('aria-label',n+' '+g+(n===1?'':'s')+', '+(used[g]||0)+' placed');
   const number=document.createElement('span');number.className='order-number';number.textContent=n+'×';
   const img=gemImage(g);img.className='order-gem';
   const tally=document.createElement('span');tally.className='order-tally';tally.setAttribute('aria-hidden','true');
   for(let i=0;i<n;i++){const dot=document.createElement('i');if(i<(used[g]||0))dot.className='filled';tally.append(dot)}
   row.append(number,img,tally);root.append(row);
 }
}
function chainPoint(t,front){
 // The visible part of the necklace lies across the ruff on both poses.
 // Ends tuck into the fur; there is no floating second strand.
 const bow=4*t*(1-t);
 return front?[.17+.51*t,.44-.012*t+.065*bow]:
   [.20+.53*t,.33+.015*t+.075*bow];
}
function drawStrand(ctx,w,h,front){
 const points=Array.from({length:81},(_,i)=>{
   const [x,y]=chainPoint(i/80,front);return {x:x*w,y:y*h,d:0};
 });
 for(let i=1;i<points.length;i++)points[i].d=points[i-1].d+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
 const length=points[points.length-1].d;
 // A fallback only while the painted chain sprite loads.
 if(!chainArt.complete||!chainArt.naturalWidth){
   ctx.lineCap='round';ctx.beginPath();points.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));
   ctx.lineWidth=Math.max(1.5,w*.008);ctx.strokeStyle='#d7a65a';ctx.stroke();return;
 }
 const target=w*.056,count=Math.max(1,Math.ceil(length/(target*.84))),step=length/count;
 let k=1;
 for(let i=0;i<count;i++){
   const d=(i+.5)*step;
   while(k<points.length-1&&points[k].d<d)k++;
   const a=points[k-1],b=points[k],f=(d-a.d)/Math.max(.0001,b.d-a.d);
   const x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f;
   const width=step*1.12,height=width*chainArt.naturalHeight/chainArt.naturalWidth;
   ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x));
   // End links gently disappear into the fur.
   ctx.globalAlpha=count===1?1:i===0||i===count-1?.78:1;
   ctx.drawImage(chainArt,-width/2,-height/2,width,height);ctx.restore();
 }
}
function renderChain(){
 const canvas=$('chain'),rect=$('pose').getBoundingClientRect();
 if(!rect.width||!rect.height)return;
 const ratio=Math.min(2,window.devicePixelRatio||1);
 canvas.width=Math.ceil(rect.width*ratio);canvas.height=Math.ceil(rect.height*ratio);
 const ctx=canvas.getContext('2d');if(!ctx)return;ctx.scale(ratio,ratio);
 if(greeting)return;
 const w=rect.width,h=rect.height,front=completed,n=state.slots.length;
 drawStrand(ctx,w,h,front);
 const span=front?.51:.53,start=n===1?.5:.07,end=n===1?.5:.93;
 const neighborSpacing=n===1?w*.22:w*span*(end-start)/(n-1);
 // All mounts share one painted height; the widest cut determines the spacing cap.
 const mountHeight=Math.min(w*.145,neighborSpacing*.86/.72);
 const hitSize=Math.min(Math.max(44,mountHeight*.92),neighborSpacing*.98);
 [...$('slots').children].forEach((el,i)=>{
   const t=n===1?.5:start+(end-start)*i/(n-1),[x,y]=chainPoint(t,front);
   const [aspect,gx,gy,gw,gh]=MOUNTS[state.slots[i]||'empty'];
   const mountWidth=mountHeight*aspect,yy=y*h+mountHeight*.59;
   el.style.left=x*100+'%';el.style.top=yy/h*100+'%';
   el.style.setProperty('--mount-height',mountHeight+'px');
   el.style.setProperty('--mount-width',mountWidth+'px');
   el.style.setProperty('--slot-hit',Math.max(mountWidth,hitSize)+'px');
   el.style.setProperty('--stone-x',gx*100+'%');el.style.setProperty('--stone-y',gy*100+'%');
   el.style.setProperty('--stone-w',gw*100+'%');el.style.setProperty('--stone-h',gh*100+'%');
 });
}
function finishGreeting(){
 if(greetingTimer!==null){window.clearTimeout(greetingTimer);greetingTimer=null}
 if(greeting){greeting=false;render()}
}
function startGreeting(){
 if(greetingTimer!==null){window.clearTimeout(greetingTimer);greetingTimer=null}
 // Purely decorative, never blocks a move; existing progress skips the greeting.
 greeting=state.slots.every(g=>g===null);
 render();
 if(greeting)greetingTimer=window.setTimeout(finishGreeting,650);
}
function render({reward=false}={}){
 const was=completed;completed=matches(orderFor(state.index),state.slots);
 $('shop').classList.toggle('completed',completed);
 $('pose').classList.toggle('front',completed);
 $('pose').classList.toggle('back',!completed&&!greeting);
 $('necklace').hidden=greeting;
 $('cat').src=asset(completed?'cat-front':greeting?'cat-side':'cat-back');
 $('cat').alt=completed?'Happy cat showing the finished necklace':greeting?'Cat greeting its jeweler':'Cat turned around, waiting for jewels on its back';
 $('thanks').hidden=!completed;$('next').hidden=!completed;
 $('voice').setAttribute('aria-label',completed?'Hear the cat thank you':'Read customer order');
 renderOrder();const used=counts(state.slots),order=orderFor(state.index),root=$('slots');root.replaceChildren();
 for(const [i,g] of state.slots.entries()){
   const b=document.createElement('button');b.type='button';b.className='setting'+(g?'':' empty');
   if(g&&(used[g]||0)>(order[g]||0))b.classList.add('attention');
   b.disabled=completed;b.setAttribute('aria-label',g?'Remove '+g:'Empty necklace setting '+(i+1));
   b.dataset.slot=i;
   const mount=document.createElement('span');mount.className='mount';mount.setAttribute('aria-hidden','true');
   if(g){const gem=gemImage(g);gem.className='mounted-gem';mount.append(gem)}
   const frame=gemImage('mount-'+(g||'empty'));frame.className='mount-art';mount.append(frame);
   b.append(mount);
   b.onclick=()=>{if(remove(state,i)){persist();render();sayStatus('Jewel returned to the tray.')}};
   root.append(b);
 }
 for(const b of $('tray').children)b.disabled=completed;
 renderChain();
 if(reward&&completed&&!was){sayStatus('Thank you for giving me my diamonds!');thank()}
}
function addGem(g,i){
 finishGreeting();
 if(place(state,g,i)){persist();render({reward:true});
   if(!completed){
     const order=orderFor(state.index),used=counts(state.slots);
     sayStatus((used[g]||0)>(order[g]||0)?'Try a different jewel. Tap a jewel to remove it.':g+' placed on the necklace.');
   }
 }else if(!completed)sayStatus('Tap a jewel on the cat to make room.');
}
function clearDrag(){
 drag=null;$('ghost').hidden=true;
}
function nearestSlot(x,y){
 let closest=-1,best=Infinity;
 [...$('slots').children].forEach((b,i)=>{
    const r=b.getBoundingClientRect(),d=Math.hypot(x-r.left-r.width/2,y-r.top-r.height/2);
    if(d<best){closest=i;best=d}
 });
 return closest;
}
for(const g of GEMS){
 const b=document.createElement('button');b.className='gem-button';b.type='button';b.dataset.gem=g;b.setAttribute('aria-label','Add '+g);b.append(gemImage(g));
 b.addEventListener('pointerdown',e=>{
   if(completed||drag||e.button!==0)return;
   finishGreeting();
   drag={id:e.pointerId,gem:g,x:e.clientX,y:e.clientY,moved:false};
   b.setPointerCapture(e.pointerId);
 });
 b.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>7){drag.moved=true;$('ghost').src=asset(g);$('ghost').hidden=false}
   if(drag.moved){$('ghost').style.left=e.clientX+'px';$('ghost').style.top=e.clientY+'px'}
 });
 b.addEventListener('pointerup',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const moved=drag.moved;clearDrag();if(!moved){addGem(g);return}
   const r=$('catArea').getBoundingClientRect();
   if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom){
     const i=nearestSlot(e.clientX,e.clientY);
     if(i>=0){
       const target=$('slots').children[i].getBoundingClientRect(),distance=Math.hypot(e.clientX-target.left-target.width/2,e.clientY-target.top-target.height/2);
       // A precise drop chooses a setting; a drop anywhere on the cat fills the next empty one.
       addGem(g,distance<=Math.max(25,target.width*.9)?i:undefined);
     }
   }
 });
 b.addEventListener('pointercancel',e=>{if(drag?.id===e.pointerId)clearDrag()});
 b.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)clearDrag()});
 b.addEventListener('click',e=>{if(e.detail===0&&!drag)addGem(g)}); // keyboard/switch access
 $('tray').append(b);
}
$('next').onclick=()=>{
 if(!completed)return;cancelVoice();state=advance(state);persist();startGreeting();sayStatus('A new customer is ready.');readOrder();
};
$('voice').onclick=readOrder;
function settingsMenu(){ $('choices').hidden=false;$('confirmation').hidden=true;$('sound').textContent=state.muted?'Sound: Off — Turn on':'Sound: On — Turn off'}
$('gear').onclick=()=>{clearDrag();cancelVoice();settingsMenu();$('settings').showModal()};
$('close').onclick=()=>$('settings').close();
$('sound').onclick=()=>{state.muted=!state.muted;if(state.muted)cancelVoice();persist();settingsMenu()};
$('reset').onclick=()=>{$('choices').hidden=true;$('confirmation').hidden=false;$('cancel').focus()};
$('cancel').onclick=()=>{settingsMenu();$('reset').focus()};
$('confirm').onclick=()=>{cancelVoice();state=init(0,state.muted);persist();startGreeting();$('settings').close();sayStatus('The first customer is ready.')};
$('settings').addEventListener('close',()=>{$('gear').focus()});
window.addEventListener('pagehide',()=>{clearDrag();cancelVoice()});
window.addEventListener('pageshow',e=>{if(e.persisted){finishGreeting();try{state=restore(localStorage.getItem(KEY))}catch{};render()}});
window.addEventListener('resize',renderChain);
if(typeof ResizeObserver!=='undefined')new ResizeObserver(renderChain).observe($('pose'));
startGreeting();
