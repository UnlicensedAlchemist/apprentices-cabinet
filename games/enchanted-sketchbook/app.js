'use strict';
const $=id=>document.getElementById(id),canvas=$('ink'),ctx=canvas.getContext('2d'),sheet=$('sheet'),img=$('lineArt'),gallery=$('gallery'),paper=$('paper'),C=SketchCore;
const palette=[['Crimson','#c9304e'],['Orange','#f28c36'],['Gold','#eeca41'],['Lime','#92ce47'],['Emerald','#329c67'],['Teal','#36b5ae'],['Sky','#57b7ed'],['Royal blue','#3c63c5'],['Violet','#8e56cf'],['Rose','#ec78ac'],['Blush','#f5b9c2'],['Peach','#f0a57a'],['Tan','#c18d5e'],['Chocolate','#79503a'],['Pale aqua','#a3e3d9'],['Lavender','#c5a4e5'],['Gray','#92919f'],['Black','#26212b']];
let page=0,map=null,ink=null,history=[],active=null,color=0,brush=1,guided=true,erase=false,busy=false,notice=0,sequence=0,drafts={},saving=false;
const sizes=[{r:13,d:7},{r:36,d:15},{r:85,d:24}];
function say(msg){$('status').textContent=msg;clearTimeout(notice);if(msg)notice=setTimeout(()=>{$('status').textContent=''},2100)}
function readLocal(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
const DRAFT_KEY='enchantedSketchbookDraftsV1';
const draftId=()=>PAGES[page].id+'@'+PAGES[page].mapVersion;
drafts=readLocal(DRAFT_KEY,{});
function persist(){if(!map)return;drafts[draftId()]={version:1,strokes:history};try{localStorage.setItem(DRAFT_KEY,JSON.stringify(drafts))}catch{say('Draft kept for this session only.')}}
function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))}
function sync(){for(const [i,b] of Array.from($('markers').children).entries())b.setAttribute('aria-pressed',String(i===color&&!erase));for(const [i,b] of Array.from($('sizes').children).entries())b.setAttribute('aria-pressed',String(i===brush));$('eraser').setAttribute('aria-pressed',String(erase));$('guide').setAttribute('aria-pressed',String(guided));$('guide').innerHTML=guided?'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 018 0v4M12 14v4"/></svg>':'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 017-2M12 14v4"/></svg>';$('undo').disabled=!history.length||busy;$('saveArt').disabled=busy||saving||!map}
for(const [i,[name,hex]] of palette.entries()){const b=document.createElement('button');b.className='marker';b.type='button';b.style.setProperty('--ink',hex);b.setAttribute('aria-label',name+' marker');b.onclick=()=>{color=i;erase=false;setPanMode(false);sync()};$('markers').append(b)}
for(const [i,o] of sizes.entries()){const b=document.createElement('button');b.className='size';b.setAttribute('aria-label',['Small','Medium','Large'][i]+' marker');const dot=document.createElement('span');dot.style.width=dot.style.height=o.d+'px';b.append(dot);b.onclick=()=>{brush=i;sync()};$('sizes').append(b)}
function renderPart(a,b,s){const dirty=C.segment(ink.data,map,a,b,s);if(dirty.w&&dirty.h&&dirty.changed)ctx.putImageData(ink,0,0,dirty.x,dirty.y,dirty.w,dirty.h)}
function redraw(){ink=ctx.createImageData(map.w,map.h);ctx.clearRect(0,0,map.w,map.h);for(const s of history){C.resetStroke(s);for(let i=0;i<s.points.length;i++)C.segment(ink.data,map,s.points[Math.max(0,i-1)],s.points[i],s);C.resetStroke(s)}ctx.putImageData(ink,0,0);sync()}
async function openPage(index){if(busy)return;finish();persist();page=index;resetViewport();busy=true;map=null;sync();say('Preparing picture…');const ticket=++sequence;img.src=PAGES[index].src;try{await img.decode();if(ticket!==sequence)return;canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;sheet.style.setProperty('--ratio',canvas.width+'/'+canvas.height);sheet.style.setProperty('--ratio-num',String(canvas.width/canvas.height));const tmp=document.createElement('canvas');tmp.width=canvas.width;tmp.height=canvas.height;const t=tmp.getContext('2d',{willReadFrequently:true});t.drawImage(img,0,0);map=PAGES[index].creatorMap?C.creatorMap(PAGES[index].creatorMap,canvas.width,canvas.height):C.regionMap(t.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height,PAGES[index].repairs);history=drafts[draftId()]?.version===1?drafts[draftId()].strokes||[]:[];redraw();say('');}catch(e){say('Could not open picture.')}finally{busy=false;sync()}}
function point(e){const r=canvas.getBoundingClientRect();return {x:Math.max(0,Math.min(canvas.width-.01,(e.clientX-r.left)*canvas.width/r.width)),y:Math.max(0,Math.min(canvas.height-.01,(e.clientY-r.top)*canvas.height/r.height))}}
function begin(p,id){active={id,region:guided?C.regionAt(map,p.x,p.y):0,locked:!guided,radius:sizes[brush].r,rgb:rgb(palette[color][1]),erase,points:[]};if(active.region||active.locked){active.locked=true;active.points.push(p);renderPart(p,p,active)}}
function extend(p){if(!active.locked){active.region=C.regionAt(map,p.x,p.y);if(!active.region)return;active.locked=true;active.points.push(p);renderPart(p,p,active);return}const last=active.points.at(-1);if(last&&Math.hypot(p.x-last.x,p.y-last.y)<.8)return;active.points.push(p);renderPart(last||p,p,active)}
function finish(){if(!active)return;if(active.points.length){C.resetStroke(active);const {id,locked,...record}=active;history.push(record);persist()}active=null;sync()}
// The native-resolution ink buffer is untouched by viewport zoom.
// Transform the common sheet (ink and line art together), not the canvas pixels.
const pointers=new Map(),view={scale:1,x:0,y:0},MAX_ZOOM=4;
let panMode=false,gesture=null,suppressDraw=false;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
function applyViewport(){
 const maxX=Math.max(0,(sheet.clientWidth*view.scale-paper.clientWidth)/2),maxY=Math.max(0,(sheet.clientHeight*view.scale-paper.clientHeight)/2);
 view.x=clamp(view.x,-maxX,maxX);view.y=clamp(view.y,-maxY,maxY);
 if(view.scale===1){view.x=0;view.y=0}
 sheet.style.transform='translate('+view.x+'px,'+view.y+'px) scale('+view.scale+')';
 $('zoomLevel').textContent=(Math.round(view.scale*10)/10)+'×';
 $('zoomOut').disabled=view.scale<=1;$('zoomIn').disabled=view.scale>=MAX_ZOOM;
 $('zoomFit').disabled=view.scale===1;$('pan').disabled=view.scale===1;
 if(view.scale===1&&panMode)setPanMode(false)
}
function center(){const r=paper.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}}
function zoomAt(scale,x,y,base={...view},anchor={x,y}){
 const c=center(),next=clamp(scale,1,MAX_ZOOM),factor=next/base.scale;
 view.scale=next;view.x=x-c.x-(anchor.x-c.x-base.x)*factor;view.y=y-c.y-(anchor.y-c.y-base.y)*factor;applyViewport()
}
function setPanMode(on){panMode=!!on&&view.scale>1;$('pan').setAttribute('aria-pressed',String(panMode));paper.classList.toggle('pan-mode',panMode)}
function resetViewport(){pointers.clear();gesture=null;suppressDraw=false;view.scale=1;view.x=view.y=0;setPanMode(false);applyViewport()}
function cancelStroke(){if(active){C.resetStroke(active);active=null;redraw()}}
function pair(){return [...pointers.values()].slice(0,2)}
function mid(a,b){return {x:(a.x+b.x)/2,y:(a.y+b.y)/2}}
function gap(a,b){return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
function startPinch(){const [a,b]=pair();gesture={type:'pinch',base:{...view},anchor:mid(a,b),gap:gap(a,b)};suppressDraw=true;cancelStroke()}
function startPan(p){gesture={type:'pan',base:{...view},anchor:p};suppressDraw=true}
paper.addEventListener('pointerdown',e=>{
 if(!map||busy||e.button>0||pointers.has(e.pointerId))return;
 e.preventDefault();paper.setPointerCapture(e.pointerId);
 const p={x:e.clientX,y:e.clientY};pointers.set(e.pointerId,p);
 if(pointers.size>=2){startPinch();return}
 if(suppressDraw)return;
 if(panMode){startPan(p);return}
 const r=canvas.getBoundingClientRect();if(p.x>=r.left&&p.x<=r.right&&p.y>=r.top&&p.y<=r.bottom)begin(point(e),e.pointerId)
});
paper.addEventListener('pointermove',e=>{
 if(!pointers.has(e.pointerId))return;e.preventDefault();
 const p={x:e.clientX,y:e.clientY};pointers.set(e.pointerId,p);
 if(gesture?.type==='pinch'&&pointers.size>=2){const [a,b]=pair(),m=mid(a,b);zoomAt(gesture.base.scale*gap(a,b)/gesture.gap,m.x,m.y,gesture.base,gesture.anchor);return}
 if(gesture?.type==='pan'&&pointers.size===1){const a=gesture.anchor;view.x=gesture.base.x+p.x-a.x;view.y=gesture.base.y+p.y-a.y;applyViewport();return}
 if(suppressDraw||active?.id!==e.pointerId)return;
 for(const ev of (e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e]))extend(point(ev))
});
function endPointer(e){
 if(!pointers.delete(e.pointerId))return;
 if(active?.id===e.pointerId)finish();
 if(pointers.size>=2)startPinch();else if(pointers.size===1){gesture=null;suppressDraw=true}else{gesture=null;suppressDraw=false}
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])paper.addEventListener(ev,endPointer);
$('zoomIn').onclick=()=>{finish();const c=center();zoomAt(view.scale*1.5,c.x,c.y)};
$('zoomOut').onclick=()=>{finish();const c=center();zoomAt(view.scale/1.5,c.x,c.y)};
$('zoomFit').onclick=()=>{finish();resetViewport()};
$('pan').onclick=()=>{finish();setPanMode(!panMode);say(panMode?'Move picture':'Color picture')};
paper.addEventListener('wheel',e=>{if(!map||busy)return;e.preventDefault();finish();zoomAt(view.scale*Math.exp(-e.deltaY*.002),e.clientX,e.clientY)},{passive:false});
new ResizeObserver(applyViewport).observe(paper);
$('undo').onclick=()=>{finish();if(history.length){history.pop();redraw();persist()}};
$('eraser').onclick=()=>{erase=!erase;setPanMode(false);sync()};$('guide').onclick=()=>{guided=!guided;sync();say(guided?'Stay inside lines':'Freehand')};
function snapshot(){const c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(canvas,0,0);x.globalCompositeOperation='multiply';x.drawImage(img,0,0);return {id:crypto.randomUUID?.()||String(Date.now()),created:Date.now(),kind:'coloring',image:c.toDataURL('image/png'),width:c.width,height:c.height}}
$('saveArt').onclick=async()=>{if(!map||busy||saving)return;finish();saving=true;sync();try{await albumDB.save(snapshot());say('Saved to Scrapbook!')}catch(e){say('Could not save. Please try again.')}finally{saving=false;sync()}};
function galleryView(){const grid=$('pages');grid.replaceChildren();for(const [i,item] of PAGES.entries()){const b=document.createElement('button');b.className='page';const image=new Image();image.src=item.src;image.alt='';const caption=document.createElement('span');caption.textContent=item.name;b.append(image,caption);b.onclick=()=>{gallery.close();openPage(i)};grid.append(b)}}
$('galleryOpen').onclick=()=>{finish();galleryView();gallery.showModal()};$('close').onclick=()=>gallery.close();$('showPages').onclick=galleryView;$('fresh').onclick=()=>{if(!map||!confirm('Start a fresh copy of this picture? Saved scrapbook art will stay.'))return;finish();history=[];redraw();persist();gallery.close()};
window.addEventListener('pagehide',()=>{finish();persist()});sync();openPage(0);
