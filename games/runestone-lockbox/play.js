'use strict';
const G=window.RunestoneLockbox,$=id=>document.getElementById(id),board=$('board'),pieces=$('pieces');
let state;try{state=G.restore(localStorage.getItem(G.KEY))}catch{state=G.fresh()}
let gesture=null,suggestion=null,finishTimer=0,exitTimers=new Set();
const $piece=id=>pieces.querySelector('[data-id="'+id+'"]');
function save(){try{localStorage.setItem(G.KEY,JSON.stringify(state))}catch{}}
function clearTimers(){clearTimeout(finishTimer);finishTimer=0;for(const t of exitTimers)clearTimeout(t);exitTimers.clear()}
function clearHint(){
  suggestion=null;pieces.querySelector('.suggested')?.classList.remove('suggested');
  board.querySelectorAll('.gate.active').forEach(g=>g.classList.remove('active'));
}
function position(el,p){
  const cell=100/G.SIZE,inset=cell*.035;
  el.style.left=p.x*cell+inset+'%';el.style.top=p.y*cell+inset+'%';
  el.style.width=p.w*cell-2*inset+'%';el.style.height=p.h*cell-2*inset+'%';
}
function renderStatus(delay=false){
  const cleared=state.board.length===0;
  $('undo').disabled=!state.history.length;$('hint').disabled=cleared;
  $('status').textContent=cleared?'Puzzle complete':state.board.length+' stones remaining';
  if(!cleared){clearTimeout(finishTimer);$('completion').hidden=true}
  else if(delay){clearTimeout(finishTimer);finishTimer=setTimeout(()=>{$('completion').hidden=false;finishTimer=0},390)}
  else $('completion').hidden=false;
}
function renderBoard(){
  clearTimers();gesture=null;suggestion=null;pieces.replaceChildren();
  board.querySelectorAll('.gate.active').forEach(g=>g.classList.remove('active'));
  for(const p of state.board){
    const b=document.createElement('button');b.type='button';b.className='stone';b.dataset.id=p.id;
    b.setAttribute('aria-label',G.GATES[p.color].name+(p.w+p.h===3?' long stone':' stone'));
    const i=document.createElement('img');i.src='assets/stone-'+p.color+'-'+(p.w+p.h===3?'long':'square')+'.webp';i.alt='';i.draggable=false;
    b.append(i);position(b,p);pieces.append(b);
  }
  renderStatus();
}
function sparkle(color){
  const gate=G.GATES[color],s=document.createElement('span');s.className='spark';s.textContent='✦';s.setAttribute('aria-hidden','true');
  if(gate.dir==='left'||gate.dir==='right'){s.style.left=gate.dir==='left'?'0%':'100%';s.style.top=(gate.lane+.5)*100/G.SIZE+'%'}
  else{s.style.left=(gate.lane+.5)*100/G.SIZE+'%';s.style.top=gate.dir==='up'?'0%':'100%'}
  board.append(s);const timer=setTimeout(()=>{s.remove();exitTimers.delete(timer)},560);exitTimers.add(timer);
}
function animateExit(el,r){
  if(!el)return;const p=r.piece,[dx,dy]=G.DIR[r.dir],distance=(dx?p.w:p.h)+.45;
  el.classList.remove('dragging','suggested');el.classList.add('exiting');el.disabled=true;el.tabIndex=-1;
  position(el,{...p,x:p.x+dx*distance,y:p.y+dy*distance});
  sparkle(p.color);
  const timer=setTimeout(()=>{el.remove();exitTimers.delete(timer)},325);exitTimers.add(timer);
}
function perform(id,dir){
  const r=G.action(state,id,dir);if(!r)return null;
  const el=$piece(id);clearHint();
  if(r.exited)animateExit(el,r);else if(el)position(el,r.piece);
  return r;
}
function commitGesture(){
  if(!gesture)return;
  const g=gesture;gesture=null;$piece(g.id)?.classList.remove('dragging');
  if(g.changed){G.remember(state,g.before);save();renderStatus(g.exited)}
}
function oneMove(id,dir){
  if(gesture)commitGesture();
  const before=G.snap(state),r=perform(id,dir);
  if(r){G.remember(state,before);save();renderStatus(r.exited)}
  return r;
}
function markGate(color){board.querySelectorAll('.gate.active').forEach(g=>g.classList.remove('active'));board.querySelector('.gate.'+color)?.classList.add('active')}
board.addEventListener('pointerdown',e=>{
  if(gesture||state.board.length===0||(e.pointerType==='mouse'&&e.button!==0))return;
  const el=e.target.closest('.stone');if(!el||el.disabled)return;
  const id=Number(el.dataset.id),p=state.board.find(x=>x.id===id);if(!p)return;
  e.preventDefault();clearHint();markGate(p.color);
  const rect=board.getBoundingClientRect();
  gesture={pointer:e.pointerId,id,startX:e.clientX,startY:e.clientY,cellX:rect.width/G.SIZE,cellY:rect.height/G.SIZE,axis:null,offset:0,before:G.snap(state),changed:false,exited:false};
  el.classList.add('dragging');try{board.setPointerCapture(e.pointerId)}catch{}
});
board.addEventListener('pointermove',e=>{
  const g=gesture;if(!g||g.pointer!==e.pointerId)return;
  const dx=(e.clientX-g.startX)/g.cellX,dy=(e.clientY-g.startY)/g.cellY;
  if(!g.axis){if(Math.max(Math.abs(dx),Math.abs(dy))<.17)return;g.axis=Math.abs(dx)>=Math.abs(dy)?'x':'y'}
  const raw=g.axis==='x'?dx:dy;
  // Crossing half a cell commits that legal step; smooth snapped transitions
  // track the finger and never allow a stone to tunnel through another.
  let target=Math.round(raw);
  while(g.offset!==target){
    const sign=target>g.offset?1:-1,dir=g.axis==='x'?(sign>0?'right':'left'):(sign>0?'down':'up');
    const r=perform(g.id,dir);if(!r)break;
    g.offset+=sign;g.changed=true;
    if(r.exited){g.exited=true;commitGesture();try{board.releasePointerCapture(e.pointerId)}catch{};return}
  }
  if(gesture){const p=state.board.find(p=>p.id===g.id);if(p)markGate(p.color)}
});
function end(e){if(gesture?.pointer===e.pointerId){commitGesture();clearHint()}}
board.addEventListener('pointerup',end);board.addEventListener('pointercancel',end);board.addEventListener('lostpointercapture',end);
pieces.addEventListener('keydown',e=>{
  const el=e.target.closest('.stone');if(!el)return;
  const dir={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'}[e.key];if(!dir)return;e.preventDefault();oneMove(Number(el.dataset.id),dir);
});
$('undo').onclick=()=>{if(gesture)commitGesture();if(G.undo(state)){save();renderBoard()}};
$('hint').onclick=()=>{
  if(gesture)commitGesture();
  if(suggestion){const {id,dir}=suggestion;oneMove(id,dir);clearHint();return}
  const hint=G.hint(state);if(!hint)return;const el=$piece(hint.id),p=state.board.find(b=>b.id===hint.id);if(!el||!p)return;
  clearHint();suggestion=hint;el.classList.add('suggested');el.dataset.arrow={left:'←',right:'→',up:'↑',down:'↓'}[hint.dir];markGate(p.color);
};
$('next').onclick=()=>{if(state.board.length)return;state=G.next(state);save();renderBoard()};
$('gear').onclick=()=>{if(gesture)commitGesture();clearHint();$('settings').showModal()};
$('restart').onclick=()=>{state=G.fresh(state.level);save();$('settings').close();renderBoard()};
$('reset').onclick=()=>{state=G.fresh();save();$('settings').close();renderBoard()};
$('close').onclick=()=>$('settings').close();
window.addEventListener('pageshow',e=>{if(!e.persisted)return;try{state=G.restore(localStorage.getItem(G.KEY))}catch{};renderBoard()});
save();renderBoard();
