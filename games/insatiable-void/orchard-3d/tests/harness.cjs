/* Shared simulated DOM/canvas harness; never shipped as a debug API. */
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const folder=path.join(__dirname,".."),source=fs.readFileSync(path.join(folder,"play.js"),"utf8");
function harness(width=390,height=820,storage=new Map(),theme="orchard",gpu=null){
  const modelsSource=fs.readFileSync(path.join(folder,"..",theme+"-3d",theme+".js"),"utf8");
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
  const document={hidden:false,getElementById:id=>id==="void-"+theme?root:element(id),addEventListener:(k,fn)=>docListeners[k]=fn};
  const window={addEventListener:(k,fn)=>winListeners[k]=fn,visualViewport:{addEventListener:noop}};
  const context=vm.createContext({
    document,window,VoidGPU:gpu,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},ResizeObserver:class{constructor(f){resizeCallback=f;}observe(){}},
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
  return {dbg,world:context.VoidWorld3D,canvas,count,level,tip,clear,fps,notice,document,frames,tick,direct,dispatch,resize,storage,buttons,click:sel=>listeners[sel+":click"](),
    reset:()=>{listeners[".next:click"]()},visibility:hidden=>{document.hidden=hidden;docListeners.visibilitychange();},
    pagehide:()=>winListeners.pagehide(),get paintCalls(){return paintCalls;}};
}

module.exports={harness};
