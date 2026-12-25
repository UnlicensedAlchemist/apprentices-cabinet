/* Browser-independent DOM/canvas smoke test. Real phone rendering remains
   a separate visual and touch check. */
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),G=require('../game.js');
test('asset readiness, tap-to-collect, drag steering, save, settings and completion UI',async()=>{
  const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  const canvasContext=new Proxy({},{
    get(target,key){return target[key]??(()=>{})},set(target,key,value){target[key]=value;return true}
  });
  class Element{
    constructor(id){this.id=id;this.style={};this.listeners={};this.attrs={};this.hidden=id==='completion'||id==='retry';this.open=false}
    getContext(){return canvasContext}getBoundingClientRect(){return {width:G.W,height:G.H,left:0,top:0}}
    addEventListener(event,fn){this.listeners[event]=fn}
    setAttribute(key,value){this.attrs[key]=value}
    setPointerCapture(){}showModal(){this.open=true}close(){this.open=false;this.listeners.close?.()}
    dispatch(event,data={}){this.listeners[event]?.({pointerId:1,pointerType:'touch',button:0,preventDefault(){},...data})}
  }
  const elements=Object.fromEntries(ids.map(id=>[id,new Element(id)])),doc=new Element('document');doc.hidden=false;doc.getElementById=id=>elements[id];
  const frames=new Map(),storage=new Map(),win=new Element('window');let time=1,seq=0;win.InsatiableVoid=G;win.devicePixelRatio=1;
  class ImageMock{set src(src){this.source=src;queueMicrotask(()=>this.onload?.())}}
  const context=vm.createContext({window:win,document:doc,Image:ImageMock,ResizeObserver:class{observe(){}},localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)},matchMedia:()=>({matches:false}),requestAnimationFrame:fn=>{frames.set(++seq,fn);return seq},cancelAnimationFrame:id=>frames.delete(id),performance:{now:()=>time},console});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','play.js'),'utf8'),context);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(elements.loading.hidden,true);assert.equal(elements.retry.hidden,true);
  const read=()=>JSON.parse(storage.get(G.KEY));
  const tick=(n=1)=>{for(let i=0;i<n;i++){time+=16.67;const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn(time))}};
  const berry=G.layout().find(p=>p.type==='blueberry');
  elements.field.dispatch('pointerdown',{clientX:berry.x,clientY:berry.y});
  elements.field.dispatch('pointerup',{clientX:berry.x,clientY:berry.y});
  tick(42);
  assert.ok(read().eaten.includes(berry.id),'tap did not collect berry');
  assert.ok(Number(elements.progress.attrs['aria-valuenow'])>=1);
  const before=read().x;
  elements.field.dispatch('pointerdown',{clientX:before,clientY:read().y});
  elements.field.dispatch('pointermove',{clientX:before+160,clientY:read().y});
  tick(20);elements.field.dispatch('pointerup',{clientX:before+160,clientY:read().y});
  assert.ok(read().x>before);
  elements.gear.onclick();assert.equal(elements.settings.open,true);elements.mute.onclick();assert.equal(read().muted,true);
  elements.restart.onclick();assert.equal(read().eaten.length,0);assert.equal(read().muted,true);
  const completed=G.fresh();completed.eaten=G.layout().map(p=>p.id);storage.set(G.KEY,JSON.stringify(completed));
  win.dispatch('pageshow',{persisted:true});assert.equal(elements.completion.hidden,false);
  elements.next.onclick();assert.equal(read().round,1);assert.equal(read().eaten.length,0);assert.equal(elements.completion.hidden,true);
});
