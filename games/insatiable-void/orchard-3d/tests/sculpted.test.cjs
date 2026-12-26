const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const dir=path.join(__dirname,".."),renderer=fs.readFileSync(path.join(dir,"sculpted-renderer.js"),"utf8");
function context(extra={}){
 const c=vm.createContext({atob:s=>Buffer.from(s,"base64").toString("latin1"),...extra});
 vm.runInContext(renderer,c);
 for(const name of ["apple","strawberry","pumpkin","earth","jupiter","saturn"])vm.runInContext(fs.readFileSync(path.join(dir,"sculpted",name+".js"),"utf8"),c);
 vm.runInContext(fs.readFileSync(path.join(dir,"orchard.js"),"utf8"),c);
 return c;
}
test("six approved Blender-derived meshes decode with valid indices, finite normalized bounds, and material modes",()=>{
 const c=context();
 for(const [name,raw] of Object.entries(c.VoidSculptedModels)){
  const m=c.VoidGPU.decode(raw);assert.ok(m.count>100,name);assert.equal(m.count%3,0);
  const v=new DataView(m.vertices.buffer);let minY=1,maxY=-1,modes=new Set();
  for(let i=0;i<m.vertexCount;i++){
   const o=i*20,x=v.getInt16(o,true)/32767,y=v.getInt16(o+2,true)/32767,z=v.getInt16(o+4,true)/32767;
   assert.ok(Math.hypot(x,z)<=1.0001,name+" exceeds physical radius");minY=Math.min(minY,y);maxY=Math.max(maxY,y);
   assert.ok(Math.hypot(v.getInt8(o+6),v.getInt8(o+7),v.getInt8(o+8))>100,name+" invalid normal");modes.add(v.getUint8(o+12));
  }
  assert.equal(minY,-1);assert.equal(maxY,1);
  if(["earth","jupiter"].includes(name))assert.ok(modes.has(2));else if(name!=="saturn")assert.ok(modes.has(1));
 }
 for(const name of ["earth","jupiter"]){const b=fs.readFileSync(path.join(dir,"sculpted",name+".png"));assert.equal(b.subarray(1,4).toString(),"PNG");}
});
test("GPU adapter batches visible models by type, binds the correct complete instance stride and handles context loss",()=>{
 const calls=[],listeners={};let handle=0;
 const noop=()=>{},gl=new Proxy({getShaderParameter:()=>true,getProgramParameter:()=>true,createShader:()=>++handle,createProgram:()=>++handle,createTexture:()=>++handle,createBuffer:()=>++handle,createVertexArray:()=>++handle,getUniformLocation:()=>++handle,
  vertexAttribPointer:(...a)=>calls.push(["attr",...a]),drawElementsInstanced:(...a)=>calls.push(["draw",...a]),bufferData:(...a)=>calls.push(["buffer",a[1]?.length??a[1]]),getShaderInfoLog:()=>"",getProgramInfoLog:()=>""},
  {get:(o,p)=>p in o?o[p]:typeof p==="string"&&p.match(/^[A-Z_0-9]+$/)?p:noop});
 const overlay={hidden:true,setAttribute:noop,getContext:name=>name==="webgl2"?gl:null,addEventListener:(n,f)=>listeners[n]=f};
 const c=context({document:{createElement:()=>overlay}});let status=0;
 const renderer=c.VoidGPU.create({after:o=>assert.equal(o,overlay)},c.VoidWorld3D,()=>status++);
 assert.equal(renderer.status(),"ready");
 const obj=(type,x)=>({type,x,y:.5,z:0,r:.5,h:1,yaw:0,rx:0,rz:0,color:[200,40,60]});
 assert.ok(renderer.draw([obj("apple",0),obj("apple",1),obj("strawberry",2)],{W:390,H:820,scale:25,cx:0,cz:0,tilt:.76,lift:Math.sqrt(1-.76**2),hole:{x:0,z:0,r:1},dpr:2}));
 assert.equal(overlay.hidden,false);assert.equal(overlay.width,585);
 const draw=calls.filter(a=>a[0]==="draw");assert.equal(draw.length,2);assert.deepEqual(draw.map(a=>a.at(-1)).sort(),[1,2]);
 const instanceAttrs=calls.filter(a=>a[0]==="attr"&&a[1]>=5);assert.ok(instanceAttrs.every(a=>a[5]===44));assert.ok(instanceAttrs.some(a=>a[1]===8&&a[6]===32));
 listeners.webglcontextlost({preventDefault:noop});assert.equal(renderer.status(),"unavailable");assert.equal(overlay.hidden,true);assert.equal(status,1);assert.equal(renderer.draw([],{}),false);
});
test("no WebGL2 context leaves the functioning Canvas fallback intact",()=>{
 const c=context({document:{createElement:()=>({setAttribute(){},getContext:()=>null})}});
 assert.equal(c.VoidGPU.create({after(){throw Error("should not attach failed overlay")}},c.VoidWorld3D),null);
});

test("live shared runner selects sculpted mode, preserves identical simulation, and can switch to classic",()=>{
 const {harness}=require("./harness.cjs");
 let draws=0,hides=0;
 const gpu={create:()=>({status:()=>"ready",draw:(items,f)=>{assert.ok(items.length>0&&f.W>0);draws++;return true;},hide:()=>{hides++;}})};
 const store=new Map(),a=harness(390,820,store,"orchard",gpu),b=harness();
 assert.ok(draws>0);assert.equal(a.buttons.graphics["aria-pressed"],"true");
 a.dbg.setKey("ArrowRight");b.dbg.setKey("ArrowRight");a.direct(75);b.direct(75);
 assert.equal(a.dbg.count,b.dbg.count);assert.equal(a.dbg.mass,b.dbg.mass);assert.equal(a.dbg.hole.x,b.dbg.hole.x);
 a.click("graphics");assert.equal(store.get("insatiableVoidGraphicsV1"),"classic");assert.ok(hides>0);assert.equal(a.buttons.graphics["aria-pressed"],"false");
 const count=a.dbg.count;a.click("graphics");assert.equal(store.get("insatiableVoidGraphicsV1"),"sculpted");assert.equal(a.dbg.count,count);assert.equal(a.buttons.graphics["aria-pressed"],"true");
});
