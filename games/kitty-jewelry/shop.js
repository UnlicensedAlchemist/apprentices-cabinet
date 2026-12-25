'use strict';
const {GEMS,KEY,orderFor,counts,matches,init,restore,place,remove,advance}=KittyJewelry;
const $=id=>document.getElementById(id), asset=name=>'assets/'+name+'.webp';
let state;try{state=restore(localStorage.getItem(KEY))}catch{state=init()}
let drag=null,completed=false;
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
 // Curve stays on the illustrated back during crafting, and across the chest for the reveal.
 return front ? [.16+.57*t,.435+.105*4*t*(1-t)] : [.15+.53*t,.41-.055*t+.135*4*t*(1-t)];
}
function renderChain(){
 const canvas=$('chain'),rect=$('pose').getBoundingClientRect();
 if(!rect.width||!rect.height)return;
 const ratio=Math.min(2,window.devicePixelRatio||1);
 canvas.width=Math.ceil(rect.width*ratio);canvas.height=Math.ceil(rect.height*ratio);
 const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
 const w=rect.width,h=rect.height,front=completed,points=[];
 for(let i=0;i<=32;i++){const [x,y]=chainPoint(i/32,front);points.push([x*w,y*h])}
 // Tiny interlocking gold links, not baked gems: one chain serves every order.
 ctx.lineCap='round';ctx.lineJoin='round';
 ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));
 ctx.lineWidth=Math.max(2,w*.016);ctx.strokeStyle='#81501e';ctx.stroke();
 ctx.lineWidth=Math.max(1,w*.009);ctx.strokeStyle='#d39638';ctx.stroke();
 for(let i=1;i<points.length-1;i++){
   const [x,y]=points[i],a=Math.atan2(points[i+1][1]-points[i-1][1],points[i+1][0]-points[i-1][0]);
   ctx.beginPath();ctx.ellipse(x,y,Math.max(1.5,w*.014),Math.max(1,w*.006),a+(i%2?.26:-.26),0,Math.PI*2);
   ctx.lineWidth=Math.max(1,w*.004);ctx.strokeStyle=i%2?'#ffe6a0':'#cf8a2c';ctx.stroke();
 }
 const n=state.slots.length, gemSize=Math.min(w*.13,w*.50/Math.max(2,n));
 const start=n===1?.5:.09,end=n===1?.5:.91;
 [...$('slots').children].forEach((el,i)=>{
   const t=n===1?.5:start+(end-start)*i/(n-1);
   const [x,y]=chainPoint(t,front);
   const yy=y*h+gemSize*.47;
   el.style.left=x*100+'%';el.style.top=yy/h*100+'%';el.style.setProperty('--gem-size',gemSize+'px');
   ctx.beginPath();ctx.moveTo(x*w,y*h);ctx.lineTo(x*w,yy-gemSize*.32);ctx.lineWidth=Math.max(2,w*.009);ctx.strokeStyle='#d7a14e';ctx.stroke();
 });
}
function render({reward=false}={}){
 const was=completed;completed=matches(orderFor(state.index),state.slots);
 $('shop').classList.toggle('completed',completed);
 $('pose').classList.toggle('front',completed);
 $('cat').src=asset(completed?'cat-front':'cat-side');
 $('cat').alt=completed?'Happy cat showing the finished necklace':'Cat waiting for jewels on its back';
 $('thanks').hidden=!completed;$('next').hidden=!completed;
 $('voice').setAttribute('aria-label',completed?'Hear the cat thank you':'Read customer order');
 renderOrder();const used=counts(state.slots),order=orderFor(state.index),root=$('slots');root.replaceChildren();
 for(const [i,g] of state.slots.entries()){
   const b=document.createElement('button');b.type='button';b.className='setting'+(g?'':' empty');
   if(g&&(used[g]||0)>(order[g]||0))b.classList.add('attention');
   b.disabled=completed;b.setAttribute('aria-label',g?'Remove '+g:'Empty necklace setting '+(i+1));
   b.dataset.slot=i;if(g)b.append(gemImage(g));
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
window.addEventListener('resize',renderChain);
if(typeof ResizeObserver!=='undefined')new ResizeObserver(renderChain).observe($('pose'));
render();
