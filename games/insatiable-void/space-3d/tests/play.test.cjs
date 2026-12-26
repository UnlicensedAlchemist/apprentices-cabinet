const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {harness}=require("../../orchard-3d/tests/harness.cjs");
const space=(w=390,h=820,storage=new Map())=>harness(w,h,storage,"space");
test("cosmic world shares the proven engine and retains all eight planets plus Pluto, Sun and distinct spacecraft",()=>{
 const h=space(),d=h.dbg,types=new Set(d.items.map(o=>o.type));
 assert.equal(d.items.length,536);assert.equal(h.count.textContent,"0 / 536");
 for(const name of ["mercury","venus","earth","mars","jupiter","saturn","uranus","neptune","pluto","sun","star","moon","meteor","badge","comet","satellite","rocket","saucer","telescope","capsule","station"])assert.ok(types.has(name),name);
 assert.equal(d.items.filter(o=>o.type==="sun").length,1);
 assert.equal(d.items.at(-1).type,"sun");assert.ok(d.items.at(-1).r>Math.max(...d.items.slice(0,-1).map(o=>o.r)));
 for(const name of h.world.planetNames)assert.ok(d.items.some(o=>o.type===name&&o.r>.8),name+" has a larger collectible");
 const html=fs.readFileSync(path.join(__dirname,"../index.html"),"utf8");
 assert.match(html,/src="..\/orchard-3d\/play\.js\?v=3"/);
 assert.match(html,/src="space\.js\?v=1"/);
});
test("distinct colored faces and real ring gaps; all model corners fit physics envelope",()=>{
 const h=space(),d=h.dbg,m=h.world.models;
 for(const name of h.world.planetNames){
  const shape=m[name];assert.ok(shape.verts.length>20);assert.ok(new Set(shape.faces.map(f=>f.color)).size>=2,name);
 }
 assert.ok(m.earth.faces.some(f=>f.color==="continent"));
 assert.ok(m.jupiter.faces.some(f=>f.color==="jupiterSpot"));
 assert.ok(m.saturn.faces.filter(f=>f.color==="ring").length>=20);
 // Annular bands do not extend into the body or fill the space between bands.
 const rings=m.saturn.faces.filter(f=>f.color==="ring"||f.color==="ringDark");
 assert.ok(rings.every(f=>f.ids.length===4&&f.ids.every(i=>Math.hypot(m.saturn.verts[i][0],m.saturn.verts[i][2])>.64)));
 for(const o of d.items) {
   const mesh=m[o.type];for(const v of mesh.verts){assert.ok(v.every(Number.isFinite));assert.ok(Math.hypot(v[0],v[2])<=1+1e-8);assert.ok(Math.abs(v[1])<=.5+1e-8);}
   const faces=d.prepare(o);assert.ok(faces.length>0);for(const f of faces)for(const p of f.points)assert.ok(Math.hypot(p.x,p.y,p.z)<=Math.hypot(o.r,o.h/2)+1e-6);
 }
});
test("starting masses and model sizes preserve clearability; every body including Sun can physically fall",()=>{
 const h=space(),d=h.dbg;
 const initialTotal=d.items.reduce((s,o)=>s+o.mass,0);let sunFall=null;
 for(let loop=0;loop<3000&&d.count<d.items.length;loop++){
  const sun=d.items.find(o=>o.type==="sun");if(sun.fall&&!sun.gone)sunFall={y:sun.y,fall:sun.fall};
  const o=d.items.filter(o=>!o.gone&&!o.fall&&o.r<d.levels[d.level].r*.88)
    .sort((a,b)=>Math.hypot(a.x-d.hole.x,a.z-d.hole.z)-Math.hypot(b.x-d.hole.x,b.z-d.hole.z))[0];
  if(!o){h.direct(50);continue;}
  d.setVector(Math.max(-1,Math.min(1,(o.x-d.hole.x)*1.5)),Math.max(-1,Math.min(1,(o.z-d.hole.z)*.76*1.5)));h.direct(18);
 }
 assert.equal(d.count,536);assert.equal(d.level,7);assert.equal(d.mass,initialTotal);assert.equal(h.clear.hidden,false);
 assert.ok(sunFall&&sunFall.fall>0);assert.ok(d.items.at(-1).gone);
});
test("normal steering, tap-to-collect, simulation and save restore share preference but separate progress",()=>{
 const storage=new Map([["insatiableVoidV1:space","old 2d space"],["insatiableVoid3DV1:orchard","old orchard"]]);
 const h=space(390,820,storage),d=h.dbg;
 h.dispatch("pointerdown",{clientX:140,clientY:140});h.dispatch("pointermove",{clientX:230,clientY:140});
 h.tick(76);h.dispatch("pointerup",{clientX:230,clientY:140});h.direct(45);
 assert.ok(d.count>0);h.click(".tap-mode");h.pagehide();
 const reload=space(390,820,storage);assert.equal(reload.dbg.count,d.count);assert.equal(reload.dbg.mass,d.mass);assert.equal(reload.buttons[".tap-mode"]["aria-pressed"],"true");
 assert.equal(storage.get("insatiableVoidV1:space"),"old 2d space");assert.equal(storage.get("insatiableVoid3DV1:orchard"),"old orchard");
 const item=reload.dbg.items.find(o=>!o.gone&&o.type==="moon"&&Math.abs(o.x-reload.dbg.hole.x)<4);assert.ok(item);
 const [x,y]=reload.dbg.project(item.x,item.y,item.z);reload.dispatch("pointerdown",{clientX:x,clientY:y});reload.dispatch("pointerup",{clientX:x,clientY:y});
 assert.ok(reload.dbg.destination?.object);reload.direct(120);assert.ok(reload.dbg.count>d.count);
});
test("dark themed ground and all projected polygons render finite at phone and tablet sizes",()=>{
 const h=space();
 for(const [w,y] of [[320,568],[390,844],[768,1024],[1024,768],[1366,768]]){h.resize(w,y);h.dbg.draw();assert.equal(h.canvas.width,Math.round(w*1.65));}
 assert.ok(h.paintCalls>100);
});
