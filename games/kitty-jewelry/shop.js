'use strict';
const {GEMS,KEY,orderFor,counts,matches,init,restore,place,remove,advance}=KittyJewelry;
const $=id=>document.getElementById(id), asset=name=>'assets/'+name+'.webp';
let state;try{state=restore(localStorage.getItem(KEY))}catch{state=init()}
let drag=null,completed=false;
// Use the approved mounts, cropping their long bails at render time.
// Each entry: original frame width, aperture center/size fractions, and body crop Y/height (in 240px frame coordinates).
const MOUNTS={
 empty:[142,.50,.63,.77,.53,70,165],
 diamond:[165,.50,.63,.76,.53,70,165],
 emerald:[135,.49,.63,.78,.55,69,167],
 ruby:[148,.50,.63,.78,.54,69,167],
 sapphire:[141,.50,.60,.83,.56,65,172],
 amethyst:[163,.51,.62,.83,.55,68,169],
 citrine:[171,.50,.62,.82,.56,73,164]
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
   const placed=used[g]||0;
   for(let i=0;i<n;i++){
     const dot=document.createElement('i');
     if(placed>n&&i===n-1){dot.className='excess';dot.textContent='×'}
     else if(i<placed){dot.className='checked';dot.textContent='✓'}
     tally.append(dot);
   }
   row.append(number,img,tally);root.append(row);
 }
}
function chainPoint(t){
 // Trace the original approved front-facing necklace: its asymmetric curve follows the ruff.
 const bow=4*t*(1-t);
 return [.16+.52*t,.46-.018*t+.073*bow];
}
function drawStrand(ctx,w,h){
 const points=Array.from({length:81},(_,i)=>{
   const [x,y]=chainPoint(i/80);return {x:x*w,y:y*h,d:0};
 });
 for(let i=1;i<points.length;i++)points[i].d=points[i-1].d+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
 const length=points[points.length-1].d;
 // Fallback only while the painted chain sprite loads.
 if(!chainArt.complete||!chainArt.naturalWidth){
   ctx.lineCap='round';ctx.beginPath();points.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));
   ctx.lineWidth=Math.max(1.5,w*.008);ctx.strokeStyle='#d7a65a';ctx.stroke();return;
 }
 const target=w*.068,count=Math.max(1,Math.ceil(length/(target*.84))),step=length/count;
 let k=1;
 for(let i=0;i<count;i++){
   const d=(i+.5)*step;
   while(k<points.length-1&&points[k].d<d)k++;
   const a=points[k-1],b=points[k],f=(d-a.d)/Math.max(.0001,b.d-a.d);
   const x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f;
   const width=step*1.15,height=width*chainArt.naturalHeight/chainArt.naturalWidth;
   ctx.save();ctx.shadowColor='#32190f88';ctx.shadowBlur=1.2;ctx.shadowOffsetY=1;
   ctx.translate(x,y);ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x));
   ctx.globalAlpha=Math.min(1,(i+.5)/count/.11,(count-i-.5)/count/.11);
   ctx.drawImage(chainArt,-width/2,-height/2,width,height);ctx.restore();
 }
}
function renderChain(){
 const canvas=$('chain'),rect=$('pose').getBoundingClientRect();
 if(!rect.width||!rect.height)return;
 const ratio=Math.min(2,window.devicePixelRatio||1);
 canvas.width=Math.ceil(rect.width*ratio);canvas.height=Math.ceil(rect.height*ratio);
 const ctx=canvas.getContext('2d');if(!ctx)return;ctx.scale(ratio,ratio);
 const w=rect.width,h=rect.height,n=state.slots.length;
 drawStrand(ctx,w,h);
 const span=.52,start=n===1?.5:.11,end=n===1?.5:.89;
 const neighborSpacing=n===1?w*.19:w*span*(end-start)/(n-1);
 const bodyHeight=Math.min(h*.105,neighborSpacing*.92);
 const hitSize=Math.min(Math.max(44,bodyHeight*.92),neighborSpacing*.98);
 const emptyMasks=[];
 [...$('slots').children].forEach((el,i)=>{
   const t=n===1?.5:start+(end-start)*i/(n-1),[x,y]=chainPoint(t);
   const [x1,y1]=chainPoint(Math.max(0,t-.008)),[x2,y2]=chainPoint(Math.min(1,t+.008));
   const angle=Math.atan2((y2-y1)*h,(x2-x1)*w)*.42;
   const offset=n===1?.34:.06+.25*(1-Math.abs(2*t-1));
   const [rawWidth,gx,gy,gw,gh,cropY,cropHeight]=MOUNTS[state.slots[i]||'empty'];
   const mountWidth=bodyHeight*rawWidth/cropHeight,yy=y*h+bodyHeight*offset;
   el.style.left=x*100+'%';el.style.top=yy/h*100+'%';
   el.style.setProperty('--mount-height',bodyHeight+'px');
   el.style.setProperty('--mount-width',mountWidth+'px');
   el.style.setProperty('--mount-angle',angle+'rad');
   el.style.setProperty('--slot-hit',Math.max(mountWidth,hitSize)+'px');
   el.style.setProperty('--frame-height',bodyHeight*240/cropHeight+'px');
   el.style.setProperty('--frame-y',-bodyHeight*cropY/cropHeight+'px');
   el.style.setProperty('--stone-x',gx*100+'%');
   el.style.setProperty('--stone-y',(gy*240-cropY)/cropHeight*100+'%');
   el.style.setProperty('--stone-w',gw*100+'%');
   el.style.setProperty('--stone-h',gh*240/cropHeight*100+'%');
   if(!state.slots[i])emptyMasks.push({x:x*w,y:yy,mountWidth,angle});
 });
 // Chain links attach around the empty oval; the opening shows the cat's fur, not a line.
 ctx.save();ctx.globalCompositeOperation='destination-out';
 for(const m of emptyMasks){
   ctx.save();ctx.translate(m.x,m.y);ctx.rotate(m.angle);
   ctx.beginPath();ctx.ellipse(0,0,m.mountWidth*.40,bodyHeight*.42,0,0,Math.PI*2);ctx.fill();ctx.restore();
 }
 ctx.restore();
 // Clip the chain to the approved cat silhouette; nothing extends into the background.
 const cat=$('cat');
 if(cat.complete&&cat.naturalWidth){
   ctx.save();ctx.globalCompositeOperation='destination-in';ctx.drawImage(cat,0,0,w,h);ctx.restore();
 }
}
function render({reward=false}={}){
 const was=completed;completed=matches(orderFor(state.index),state.slots);
 $('shop').classList.toggle('completed',completed);
 $('cat').alt=completed?'Happy cat wearing the finished necklace':'Cat waiting for jewels on its necklace';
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
 if(!completed)return;cancelVoice();state=advance(state);persist();render();sayStatus('A new customer is ready.');readOrder();
};
$('voice').onclick=readOrder;
function settingsMenu(){ $('choices').hidden=false;$('confirmation').hidden=true;$('sound').textContent=state.muted?'Sound: Off — Turn on':'Sound: On — Turn off'}
$('gear').onclick=()=>{clearDrag();cancelVoice();settingsMenu();$('settings').showModal()};
$('close').onclick=()=>$('settings').close();
$('sound').onclick=()=>{state.muted=!state.muted;if(state.muted)cancelVoice();persist();settingsMenu()};
$('reset').onclick=()=>{$('choices').hidden=true;$('confirmation').hidden=false;$('cancel').focus()};
$('cancel').onclick=()=>{settingsMenu();$('reset').focus()};
$('confirm').onclick=()=>{cancelVoice();state=init(0,state.muted);persist();render();$('settings').close();sayStatus('The first customer is ready.')};
$('settings').addEventListener('close',()=>{$('gear').focus()});
window.addEventListener('pagehide',()=>{clearDrag();cancelVoice()});
window.addEventListener('pageshow',e=>{if(e.persisted){try{state=restore(localStorage.getItem(KEY))}catch{};render()}});
$('cat').addEventListener('load',renderChain);
window.addEventListener('resize',renderChain);
if(typeof ResizeObserver!=='undefined')new ResizeObserver(renderChain).observe($('pose'));
$('cat').src=asset('cat-front');
render();
