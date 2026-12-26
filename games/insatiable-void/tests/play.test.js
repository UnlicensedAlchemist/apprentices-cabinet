/* Browser-independent DOM/canvas smoke test. Real phone rendering remains
   a separate visual and touch check. */
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),Root=require('../game.js');
for(const id of Object.keys(Root.WORLDS))test(id+': asset readiness, anywhere-on-canvas steering, saves, settings and completion',async()=>{
  const G=Root.forWorld(id);
  const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  const canvasContext=new Proxy({},{
    get(target,key){return target[key]??(()=>{})},set(target,key,value){target[key]=value;return true}
  });
  class Element{
    constructor(id){this.id=id;this.style={};this.listeners={};this.attrs={};this.hidden=id==='completion'||id==='retry';this.open=false}
    getContext(){return canvasContext}getBoundingClientRect(){return this.id==='steering'?{width:390,height:213,left:0,top:607}:{width:390,height:820,left:0,top:0}}
    addEventListener(event,fn){this.listeners[event]=fn}
    setAttribute(key,value){this.attrs[key]=value}
    setPointerCapture(id){this.capture=id}hasPointerCapture(id){return this.capture===id}releasePointerCapture(id){if(this.capture===id){this.capture=undefined;this.dispatch('lostpointercapture',{pointerId:id})}}showModal(){this.open=true}close(){this.open=false;this.listeners.close?.()}
    dispatch(event,data={}){this.listeners[event]?.({pointerId:1,pointerType:'touch',button:0,preventDefault(){},...data})}
  }
  const elements=Object.fromEntries(ids.map(id=>[id,new Element(id)])),doc=new Element('document');doc.hidden=false;doc.getElementById=id=>elements[id];
  const frames=new Map(),storage=new Map(),win=new Element('window');let time=1,seq=0;win.InsatiableVoid=Root;win.devicePixelRatio=1;win.location={search:'?world='+id};
  const loaded=[];class ImageMock{set src(src){this.source=src;loaded.push(src);queueMicrotask(()=>this.onload?.())}}
  const context=vm.createContext({window:win,document:doc,Image:ImageMock,ResizeObserver:class{observe(){}},localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)},matchMedia:()=>({matches:false}),requestAnimationFrame:fn=>{frames.set(++seq,fn);return seq},cancelAnimationFrame:id=>frames.delete(id),performance:{now:()=>time},URLSearchParams,console});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','play.js'),'utf8'),context);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(elements.field.height,820,'canvas fills entire viewport');assert.ok(!elements.thumbstick&&!elements.knob,'steering chrome removed');assert.equal(elements['world-picker'].hidden,true);assert.equal(elements.game.hidden,false);assert.equal(elements.loading.hidden,true);assert.equal(elements.retry.hidden,true);
  const read=()=>JSON.parse(storage.get(G.KEY));
  const tick=(n=1)=>{for(let i=0;i<n;i++){time+=16.67;const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn(time))}};
  const initial=read(),berry=G.layout().find(p=>p.id===0);
  assert.equal(elements.steering.listeners.pointerdown,undefined,'invisible framing reference cannot intercept input');
  if(id==='underwater')assert.ok(loaded.every(src=>!src.includes('axolotl')),'no axolotl illustration loads as a collectible or meter icon');
  // An origin in the top third is now a valid joystick. Touch alone never
  // moves, and a second finger cannot hijack the first finger's direction.
  elements.field.dispatch('pointerdown',{clientX:180,clientY:120});tick(12);
  assert.equal(read().x,initial.x,'touch alone must not move');
  assert.equal(elements.field.capture,1);
  elements.field.dispatch('pointerdown',{pointerId:2,clientX:190,clientY:140});
  elements.field.dispatch('pointermove',{pointerId:2,clientX:250,clientY:120});tick(12);
  assert.equal(read().x,initial.x,'second touch is ignored');
  elements.field.dispatch('pointermove',{clientX:105,clientY:120});
  tick(32);elements.field.dispatch('pointerup',{clientX:105,clientY:120});tick(30);
  assert.ok(read().eaten.includes(berry.id),'upper-field steering collected a starter item');
  assert.ok(Number(elements.progress.attrs['aria-valuenow'])>=1);
  assert.ok(Number(elements.growth.attrs['aria-valuenow'])>0);assert.ok(elements['growth-fill'].style.width!=='0%');
  assert.equal(elements.field.capture,undefined);
  const stopped=read();tick(30);assert.equal(read().x,stopped.x);assert.equal(read().y,stopped.y);
  // Start again in the middle, then the bottom; neither needs a visible
  // controller or a specific starting coordinate.
  elements.field.dispatch('pointerdown',{clientX:150,clientY:390});
  elements.field.dispatch('pointermove',{clientX:220,clientY:390});
  tick(20);elements.field.dispatch('pointerup',{clientX:220,clientY:390});
  assert.ok(read().x>stopped.x);
  const beforeCancel=read();
  elements.field.dispatch('pointerdown',{clientX:150,clientY:755});
  elements.field.dispatch('pointermove',{clientX:220,clientY:570});
  tick(12);elements.field.dispatch('pointercancel');const cancelled=read();
  assert.ok(cancelled.x>beforeCancel.x&&cancelled.y<beforeCancel.y,'drag from bottom into middle still steers');
  tick(25);assert.equal(read().x,cancelled.x);assert.equal(read().y,cancelled.y);
  elements.gear.onclick();assert.equal(elements.settings.open,true);
  const beforeSettings=read();
  elements.field.dispatch('pointerdown',{clientX:180,clientY:300});elements.field.dispatch('pointermove',{clientX:250,clientY:300});tick(20);elements.field.dispatch('pointerup');
  assert.equal(read().x,beforeSettings.x,'open settings blocks steering');
  elements.mute.onclick();assert.equal(read().muted,true);
  elements.restart.onclick();assert.equal(read().eaten.length,0);assert.equal(read().muted,true);
  const completed=G.fresh();completed.eaten=G.layout().map(p=>p.id);storage.set(G.KEY,JSON.stringify(completed));
  win.dispatch('pageshow',{persisted:true});assert.equal(elements.completion.hidden,false);
  elements.next.onclick();assert.equal(read().round,1);assert.equal(read().eaten.length,0);assert.equal(elements.completion.hidden,true);
});
