/* Browser-independent game and canvas smoke tests. Device performance and
   physical iPad input remain a separate playtest, not measured here. */
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const folder=path.join(__dirname,'..'),source=fs.readFileSync(path.join(folder,'play.js'),'utf8');
const modelsSource=fs.readFileSync(path.join(folder,'orchard.js'),'utf8');
const html=fs.readFileSync(path.join(folder,'index.html'),'utf8'),css=fs.readFileSync(path.join(folder,'style.css'),'utf8');
function harness(width=390,height=820,storage=new Map()){
  const rect={width,height,left:0,top:0},listeners={},docListeners={},winListeners={},frames=new Map();
  let seq=0,t=100,paintCalls=0,resizeCallback;
  const noop=()=>{},gradient={addColorStop:noop};
  const finite=(...args)=>{for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v),'nonfinite canvas coordinate');paintCalls++};
  const ctx=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,moveTo:finite,lineTo:finite,ellipse:finite,arc:finite},{
    get:(o,p)=>p in o?o[p]:noop,set:(o,p,v)=>(o[p]=v,true)
  });
  const canvas={
    getContext:()=>ctx,getBoundingClientRect:()=>rect,addEventListener:(k,fn)=>listeners[k]=fn,
    focus:noop,setPointerCapture(id){this.captured=id;},hasPointerCapture(id){return this.captured===id;},
    releasePointerCapture(id){if(this.captured===id){this.captured=undefined;dispatch('lostpointercapture',{pointerId:id});}}
  };
  const count={},level={},tip={},clear={},fps={},notice={},buttons={};
  function element(sel){return buttons[sel]??=( {open:false,hidden:false,addEventListener(k,fn){listeners[sel+":"+k]=fn},setAttribute(k,v){this[k]=v},showModal(){this.open=true},close(){this.open=false;listeners[sel+":close"]?.()}});}
  const root={isConnected:true,querySelector(sel){return {"canvas":canvas,"[data-count]":count,"[data-level]":level,"[data-fps]":fps,".tip":tip,".clear":clear,".notice":notice}[sel]||element(sel);}};
  const document={hidden:false,getElementById:id=>id==="void-orchard"?root:element(id),addEventListener:(k,fn)=>docListeners[k]=fn};
  const window={addEventListener:(k,fn)=>winListeners[k]=fn,visualViewport:{addEventListener:noop}};
  const context=vm.createContext({
    document,window,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},ResizeObserver:class{constructor(f){resizeCallback=f;}observe(){}},
    matchMedia:()=>({matches:false}),devicePixelRatio:2,requestAnimationFrame:fn=>{frames.set(++seq,fn);return seq;},
    cancelAnimationFrame:id=>frames.delete(id),console
  });
  // Access closure state only in the test process; no debug API in the page.
  const marker='setup();restore();updateMode();resize();schedule();';
  assert.ok(source.includes(marker));
  vm.runInContext(modelsSource,context);
  vm.runInContext(source.replace(marker,`${marker}
    globalThis.debug={physics,draw,setup,resize,hole,levels,project,save,snapshot,targetAt,prepare,
      get items(){return items},get count(){return count},get level(){return level},get mass(){return mass},
      get destination(){return destination},get pointer(){return pointer},
      setVector(dx,dz){pointer={x:80,y:80,dx:dx*45,dy:dz*45,moved:true};},
      setKey(k){keys.clear();if(k)keys.add(k);}
    };`),context);
  const dbg=context.debug;
  function dispatch(type,values={}){
    listeners[type]?.({type,pointerId:1,pointerType:'touch',button:0,clientX:0,clientY:0,preventDefault:noop,...values});
  }
  function tick(n=1,ms=1000/60){for(let i=0;i<n;i++){t+=ms;const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn(t));}}
  function direct(n=1){for(let i=0;i<n;i++)dbg.physics(1/60);}
  function resize(w,h){rect.width=w;rect.height=h;resizeCallback();}
  return {dbg,canvas,count,level,tip,clear,fps,notice,document,frames,tick,direct,dispatch,resize,storage,buttons,click:sel=>listeners[sel+":click"](),
    reset:()=>{listeners[".next:click"]()},visibility:hidden=>{document.hidden=hidden;docListeners.visibilitychange();},
    pagehide:()=>winListeners.pagehide(),get paintCalls(){return paintCalls;}};
}
test('standalone full-viewport page is isolated and loads only its own local files',()=>{
  assert.match(html,/<!doctype html>/i);
  assert.match(html,/viewport-fit=cover/);
  assert.match(html,/src="play\.js\?v=1"/);
  assert.match(html,/href="style\.css\?v=1"/);
  assert.match(css,/html,body\s*\{[^}]*overflow:hidden/);
  assert.match(css,/#void-orchard\s*\{[^}]*height:100dvh/);
  assert.match(css,/canvas\s*\{[^}]*touch-action:none/);
  assert.ok(!source.includes('fetch(')&&!html.includes('http://')&&!html.includes('https://'));
});
test('all 536 original objects, ordered stacks and initial board are preserved on refill',()=>{
  const h=harness(),d=h.dbg;
  assert.equal(d.items.length,536);
  assert.equal(h.count.textContent,'0 / 536');assert.equal(h.level.textContent,1);
  assert.ok(d.items.some(o=>o.type==='appleSlice'&&o.y>o.h/2));
  const fingerprint=()=>crypto.createHash('sha256').update(JSON.stringify(d.items.map(o=>[o.type,o.x,o.y,o.z,o.r,o.h,o.mass]))).digest('hex');
  const initial=fingerprint();
  d.setKey('ArrowRight');h.direct(75);d.setKey('');h.direct(35);
  assert.ok(d.count>0&&d.level>0);
  h.reset();assert.equal(d.count,0);assert.equal(d.level,0);assert.equal(fingerprint(),initial);
});
test('full-screen touch: drag anywhere, optional target mode, release and cancellation',()=>{
  const h=harness(),d=h.dbg;h.tick(1);
  h.dispatch('pointerdown',{clientX:140,clientY:140});assert.equal(h.canvas.captured,1);
  h.dispatch('pointermove',{clientX:230,clientY:140});h.tick(60);
  h.dispatch('pointerup',{clientX:230,clientY:140});h.tick(28);
  assert.ok(d.hole.x>3&&d.count>0);
  assert.equal(h.canvas.captured,undefined);assert.equal(d.destination,null);
  h.reset();
  h.click('.tap-mode');
  const obj=d.items.find(o=>o.type==='blueberry');
  const [x,y]=d.project(obj.x,obj.y,obj.z);
  h.dispatch('pointerdown',{clientX:x,clientY:y});
  h.dispatch('pointerup',{clientX:x,clientY:y});assert.ok(d.destination&&d.destination.object);
  h.tick(110);assert.ok(d.count>0);
  assert.equal(d.destination,null);
  h.click('.tap-mode');h.reset();h.dispatch('pointerdown',{clientX:300,clientY:720});
  h.dispatch('pointercancel',{clientX:300,clientY:720});h.tick(30);
  assert.equal(d.destination,null);assert.equal(d.hole.x,0);assert.equal(d.pointer,null);
});
test('renderer receives finite projected geometry in portrait and landscape; pixel ratio is capped',()=>{
  const h=harness();
  for(const [w,y] of [[320,568],[390,844],[768,1024],[1024,768],[1366,768]]){
    h.resize(w,y);assert.equal(h.canvas.width,Math.round(w*1.65));assert.equal(h.canvas.height,Math.round(y*1.65));
    h.dbg.draw();
  }
  assert.ok(h.paintCalls>100);
});
test('fixed simulation rate preserves motion across refresh rates and shows measured rendered FPS',()=>{
  const a=harness(),b=harness();a.tick(1);b.tick(1);
  a.dbg.setKey('ArrowRight');b.dbg.setKey('ArrowRight');
  a.tick(60,1000/60);b.tick(30,1000/30);
  assert.ok(Math.abs(a.dbg.hole.x-b.dbg.hole.x)<.25);
  assert.ok(Math.abs(a.dbg.count-b.dbg.count)<3);
  a.tick(2);b.tick(2,1000/30);
  assert.ok(Number(a.fps.textContent)>=55&&Number(a.fps.textContent)<=61);
  assert.ok(Number(b.fps.textContent)>=27&&Number(b.fps.textContent)<=31);
});
test('backgrounding stops input and animation; returning does not run catch-up physics',()=>{
  const h=harness();h.tick(1);h.dbg.setKey('ArrowRight');h.tick(12);
  h.visibility(true);const x=h.dbg.hole.x;assert.equal(h.frames.size,0);
  h.tick(20,250);assert.equal(h.dbg.hole.x,x);assert.equal(h.fps.textContent,'—');
  h.visibility(false);h.tick(1,1000);assert.equal(h.dbg.hole.x,x);
  h.tick(12);assert.equal(h.dbg.hole.x,x);
  h.pagehide();assert.equal(h.frames.size,0);
});
test('captured meshes fall continuously, and the full board can be cleared without a timer',()=>{
  const h=harness(),d=h.dbg;
  let captured=null,prior=null;
  d.setKey('ArrowRight');
  for(let n=0;n<80&&!captured;n++){
    const before=new Map(d.items.map(o=>[o.id,{x:o.x,z:o.z,y:o.y}]));
    h.direct();
    captured=d.items.find(o=>o.fall&&!o.gone);if(captured)prior=before.get(captured.id);
  }
  assert.ok(captured&&!captured.gone);
  assert.ok(Math.hypot(captured.x-prior.x,captured.z-prior.z)<.2,'no capture-position snap');
  assert.ok(captured.y<=prior.y+.01,'initial fall does not jump up');
  d.setKey('');h.direct(60);
  assert.ok(captured.gone&&captured.y+Math.hypot(captured.r,captured.h/2)<-.06);
  // Autopilot is only a test driver. It moves through normal physics and
  // targets currently fitting objects until the board is exhausted.
  for(let loop=0;loop<2500&&d.count<d.items.length;loop++){
    const o=d.items.filter(o=>!o.gone&&!o.fall&&o.r<d.levels[d.level].r*.88)
      .sort((a,b)=>Math.hypot(a.x-d.hole.x,a.z-d.hole.z)-Math.hypot(b.x-d.hole.x,b.z-d.hole.z))[0];
    if(!o){h.direct(50);continue;}
    const dx=o.x-d.hole.x,dz=o.z-d.hole.z;
    d.setVector(Math.max(-1,Math.min(1,dx*1.5)),Math.max(-1,Math.min(1,dz*.76*1.5)));h.direct(18);
  }
  assert.equal(d.count,536);assert.equal(d.level,7);assert.equal(h.clear.hidden,false);
  assert.equal(d.mass,d.items.reduce((sum,o)=>sum+o.mass,0));
});


test('all model geometry fits the original object envelope and is finite',()=>{
 const h=harness(),d=h.dbg;
 for(const o of d.items){
   const faces=d.prepare(o);assert.ok(faces.length>0);
   for(const f of faces)for(const p of f.points){assert.ok(Number.isFinite(p.u)&&Number.isFinite(p.v));assert.ok(Math.hypot(p.x,p.y,p.z)<=Math.hypot(o.r,o.h/2)+1e-6);}
 }
});
test('independent versioned progress restores collected items and never overwrites 2D saves',()=>{
 const storage=new Map([['insatiableVoidV1','original 2D progress']]),h=harness(390,820,storage);
 h.dbg.setKey('ArrowRight');h.direct(75);h.dbg.setKey('');h.direct(60);assert.ok(h.dbg.count>0);
 h.click('.tap-mode');h.pagehide();
 const restored=harness(390,820,storage);
 assert.equal(restored.dbg.count,h.dbg.count);assert.equal(restored.dbg.mass,h.dbg.mass);assert.equal(restored.dbg.level,h.dbg.level);
 assert.equal(restored.dbg.hole.x,h.dbg.hole.x);assert.equal(restored.buttons['.tap-mode']['aria-pressed'],'true');
 assert.equal(storage.get('insatiableVoidV1'),'original 2D progress');
 assert.equal(JSON.parse(storage.get('insatiableVoid3DV1:orchard')).version,1);
});
test('future or malformed save is preserved instead of silently overwritten',()=>{
 const raw='{"version":99,"unknown":"future"}',storage=new Map([['insatiableVoid3DV1:orchard',raw]]);
 const h=harness(390,820,storage);h.dbg.save();h.pagehide();
 assert.equal(storage.get('insatiableVoid3DV1:orchard'),raw);assert.equal(h.notice.hidden,false);
});
test('settings pauses gameplay and restart requires a second confirmation',()=>{
 const h=harness();h.tick(1);h.dbg.setKey('ArrowRight');h.tick(60);h.click('gear');
 const before=h.dbg.count;assert.ok(before>0);assert.equal(h.frames.size,0);
 h.click('restart');assert.equal(h.dbg.count,before);assert.equal(h.buttons.confirm.hidden,false);
 h.click('cancel');assert.equal(h.dbg.count,before);
 h.click('restart');h.click('confirm');assert.equal(h.dbg.count,0);assert.equal(h.frames.size,1);
});
