(()=>{
  "use strict";
  const world=VoidWorld3D;
  const root=document.getElementById(world.rootId);
  const canvas=root.querySelector("canvas"),ctx=canvas.getContext("2d",{alpha:false});
  const countEl=root.querySelector("[data-count]"),levelEl=root.querySelector("[data-level]"),tip=root.querySelector(".tip"),clear=root.querySelector(".clear");
  const tapButton=root.querySelector(".tap-mode"),notice=root.querySelector(".notice");
  const settings=document.getElementById("settings"),restart=document.getElementById("restart"),cancel=document.getElementById("cancel"),confirm=document.getElementById("confirm");
  const SAVE_KEY="insatiableVoid3DV1:"+world.id,MODE_KEY="insatiableVoidTapModeV1";
  let tapMode=false,round=1,saveAllowed=true,lastSave=0;
  try{tapMode=localStorage.getItem(MODE_KEY)==="true"}catch{}
  const fpsEl=root.querySelector("[data-fps]");
  if(!ctx){tip.textContent="This device could not start the playground.";return;}
  const TAU=Math.PI*2, tilt=.76, lift=Math.sqrt(1-tilt*tilt), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W=1,H=1,dpr=1,scale=1,cx=0,cz=0,items=[],effects=[],count=0,mass=0,level=0,clock=0,flash=0,pointer=null,destination=null,keys=new Set(),seed=1;
  const hole={x:0,z:0,r:1.0,vx:0,vz:0};
  const limits={x:20.5,z:23};
  const levels=[{m:0,r:1},{m:12,r:1.32},{m:36,r:1.75},{m:82,r:2.35},{m:150,r:3.05},{m:245,r:3.85},{m:395,r:4.8},{m:620,r:5.8}];
  const {palette,models,populate}=world;
  const graphics=document.getElementById("graphics"),GRAPHICS_KEY="insatiableVoidGraphicsV1";
  let preferSculpted=true,gpu=null,gpuFailed=false;
  try{preferSculpted=localStorage.getItem(GRAPHICS_KEY)!=="classic"}catch{}
  function graphicsStatus(){
    if(!graphics)return;
    const status=gpu?.status();
    graphics.textContent=preferSculpted&&status==="ready"?"Graphics: Sculpted":preferSculpted&&status==="loading"?"Graphics: Loading":preferSculpted&&(gpuFailed||status==="unavailable")?"Graphics: Classic (fallback)":"Graphics: Classic";
    graphics.setAttribute("aria-pressed",String(preferSculpted&&status==="ready"));
  }
  function initGraphics(){
    if(!preferSculpted||gpu||gpuFailed)return;
    try{gpu=globalThis.VoidGPU?.create(canvas,world,graphicsStatus)||null;gpuFailed=!gpu;}catch{gpuFailed=true;gpu=null;}
    graphicsStatus();
  }
  initGraphics();graphicsStatus();
  let shadowStamp=null;
  // One cached soft contact-shadow sprite, reused at every object scale.
  // No per-object gradient or extra GPU draw call is necessary.
  function makeShadowStamp(){
    if(typeof document.createElement!=="function")return null;
    try{
      const c=document.createElement("canvas");c.width=c.height=64;const g=c.getContext("2d");if(!g)return null;
      const color=world.ground?.shadow||"47,64,45",fade=g.createRadialGradient(32,32,1,32,32,32);
      fade.addColorStop(0,"rgba("+color+",0.23)");fade.addColorStop(.55,"rgba("+color+",0.14)");fade.addColorStop(1,"rgba("+color+",0)");
      g.fillStyle=fade;g.fillRect(0,0,64,64);return c;
    }catch{return null;}
  }
  shadowStamp=makeShadowStamp();
  graphics?.addEventListener("click",()=>{
    preferSculpted=!preferSculpted;
    if(preferSculpted){gpuFailed=false;initGraphics();}
    else gpu?.hide();
    try{localStorage.setItem(GRAPHICS_KEY,preferSculpted?"sculpted":"classic")}catch{}
    graphicsStatus();draw();
  });
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  function tone(rgb,s){return "rgb("+rgb.map(v=>Math.round(clamp(v*s,0,255))).join(",")+")";}
  function add(type,color,x,z,r,h,bottom=0){
    items.push({id:items.length,type,color:palette[color],x,z,y:h/2+bottom,r,h,vx:0,vz:0,vy:0,rx:0,rz:0,yaw:rnd()*TAU,fall:0,spin:(rnd()-.5)*4,awake:false,mass:Math.max(1,Math.round(r*r*h*4.4)),gone:false});
  }
  function patch(type,color,x,z,cols,rows,spacing,r,h,stack=1){
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      const px=x+(col-(cols-1)/2)*spacing,pz=z+(row-(rows-1)/2)*spacing;
      const c=Array.isArray(color)?color[(row+col)%color.length]:color;
      const s=.92+rnd()*.13;
      const t=Array.isArray(type)?type[(row*cols+col)%type.length]:type;
      const actualH=world.heightFor?world.heightFor(t,r*s,h):h;
      for(let k=0;k<stack;k++)add(t,c,px,pz,r*s,actualH,k*actualH);
    }
  }
  function setup(){
    seed=1093;lastSave=0;items=[];effects=[];count=0;mass=0;level=0;clock=0;flash=0;Object.assign(hole,{x:0,z:1.5,r:1,vx:0,vz:0});cx=hole.x;cz=hole.z;
    populate(patch,add);
    clear.hidden=true;tip.hidden=false;clearControls();updateHUD();draw();
  }
  function updateHUD(){countEl.textContent=count+" / "+items.length;levelEl.textContent=level+1;clear.hidden=count!==items.length;}
  function updateMode(){
    tapButton.setAttribute("aria-pressed",String(tapMode));
    tip.textContent=tapMode?"Tap "+world.collectible+" to collect it":"Drag anywhere to steer";
    tip.hidden=false;
  }
  function warning(message){notice.textContent=message;notice.hidden=false;}
  // Independent versioned state. Never touch the original 2D world keys.
  function snapshot(){
    return {version:1,round,x:hole.x,z:hole.z,items:items.map(o=>o.gone?null:[o.x,o.z,o.fall?o.h/2:o.y,o.fall?0:o.rx,o.fall?0:o.rz,o.yaw])};
  }
  function save(){
    if(!saveAllowed)return;lastSave=clock;
    try{localStorage.setItem(SAVE_KEY,JSON.stringify(snapshot()));}
    catch{warning("Progress could not be saved on this device.");}
  }
  function restore(){
    let raw;
    try{raw=localStorage.getItem(SAVE_KEY);}catch{saveAllowed=false;warning("Saved progress is unavailable.");return;}
    if(!raw)return;
    try{
      const data=JSON.parse(raw);
      const valid=Number.isFinite;
      if(data.version!==1||!Number.isSafeInteger(data.round)||data.round<1||!valid(data.x)||!valid(data.z)||
         !Array.isArray(data.items)||data.items.length!==items.length||
         !data.items.every(entry=>entry===null||(Array.isArray(entry)&&entry.length===6&&entry.every(valid))))throw Error("Invalid save");
      round=data.round;
      for(let i=0;i<items.length;i++){
        const o=items[i],v=data.items[i];
        if(v===null){o.gone=true;count++;mass+=o.mass;continue;}
        o.x=clamp(v[0],-limits.x,limits.x);o.z=clamp(v[1],-limits.z,limits.z);
        o.y=clamp(v[2],o.h/2,10);o.rx=v[3]%TAU;o.rz=v[4]%TAU;o.yaw=v[5]%TAU;o.awake=true;
      }
      while(level+1<levels.length&&mass>=levels[level+1].m)level++;
      hole.r=levels[level].r;hole.x=cx=clamp(data.x,-limits.x,limits.x);hole.z=cz=clamp(data.z,-limits.z,limits.z);
      updateHUD();
    }catch{saveAllowed=false;warning("Saved board could not be read. Your old save is being kept.");}
  }
  function newBoard(){setup();save();updateMode();}
  function targetAt(p){
    let best=null,bestScore=Infinity;
    for(const o of items){
      if(o.gone||o.fall)continue;
      const [x,y]=project(o.x,o.y,o.z),dx=p.x-x,dy=p.y-y;
      const rx=Math.max(12,o.r*scale),ry=Math.max(12,(o.r*tilt+o.h*lift*.5)*scale);
      const score=(dx/rx)**2+(dy/ry)**2;
      if(score<=1.35&&score<bestScore){best=o;bestScore=score;}
    }
    return best;
  }
  const cellSize=3;
  function physics(dt){
    clock+=dt;let dx=0,dz=0;
    if(pointer&&!tapMode){dx=pointer.dx/45;dz=pointer.dy/45;}
    else if(destination){
      if(destination.object){const o=destination.object;if(o.gone||o.fall){destination=null;}else{destination.x=o.x;destination.z=o.z;}}
      const tx=(destination?.x??hole.x)-hole.x,tz=(destination?.z??hole.z)-hole.z;
      if(Math.hypot(tx,tz)<.18)destination=null;
      else{dx=clamp(tx*1.9,-1,1);dz=clamp(tz*tilt*1.9,-1,1);}
    }
    if(keys.size)destination=null;
    if(keys.has("ArrowLeft")||keys.has("a"))dx=-1;
    if(keys.has("ArrowRight")||keys.has("d"))dx=1;
    if(keys.has("ArrowUp")||keys.has("w"))dz=-1;
    if(keys.has("ArrowDown")||keys.has("s"))dz=1;
    let mag=Math.hypot(dx,dz);if(mag>.08){tip.hidden=true;let strength=Math.min(1,mag);dx=dx/mag*strength;dz=dz/mag*strength;}else{dx=dz=0;}
    const speed=7.4+hole.r*.65,b=Math.min(1,dt*14);
    hole.vx+=(dx*speed-hole.vx)*b;hole.vz+=(dz*speed/tilt-hole.vz)*b;
    hole.x=clamp(hole.x+hole.vx*dt,-limits.x,limits.x);hole.z=clamp(hole.z+hole.vz*dt,-limits.z,limits.z);
    cx+=(hole.x-cx)*Math.min(1,dt*9);cz+=(hole.z-cz)*Math.min(1,dt*9);
    hole.r+=(levels[level].r-hole.r)*Math.min(1,dt*8);flash=Math.max(0,flash-dt*2);
    const grid=new Map();
    const active=items.filter(o=>!o.gone&&!o.fall);
    for(const o of active){
      const x=hole.x-o.x,z=hole.z-o.z,d=Math.hypot(x,z)||.001,fit=o.r<levels[level].r*.88;
      // Only a nearby mouth disturbs quiet stacks. Horizontal impulses,
      // weight-dependent separation, lift and spin carry into neighbors.
      if(d<hole.r+o.r*2+.40){
        o.awake=true;
        if(fit){
          // Contact at the rim gradually destabilizes the object. Outside
          // that contact zone it remains still: no distant magnetic pull.
          const unsupported=clamp((hole.r+o.r*.58-d)/(o.r*.95+.08),0,1);
          if(unsupported>0){
            const roll=unsupported*6.8;
            o.vx+=x/d*roll*dt;o.vz+=z/d*roll*dt;
            o.rx-=z/d*dt*unsupported*3.2;o.rz+=x/d*dt*unsupported*3.2;
          }
          if(d<hole.r-o.r*.05){
            o.fall=.001;
            o.vy=Math.min(0,o.vy);
            o.tumbleX=-z/d*(1.3+rnd()*.8);
            o.tumbleZ=x/d*(1.3+rnd()*.8);
            continue;
          }
        }else if(d<hole.r+o.r*.80){
          const push=clamp((hole.r+o.r*.8-d)*45,0,21);
          o.vx-=x/d*push*dt;o.vz-=z/d*push*dt;o.rz+=x/d*dt*.9;
        }
      }
      const ix=Math.floor(o.x/cellSize),iz=Math.floor(o.z/cellSize),k=ix+","+iz;
      if(!grid.has(k))grid.set(k,[]);grid.get(k).push(o);
    }
    for(const a of active){
      if(a.fall||a.gone)continue;
      const ix=Math.floor(a.x/cellSize),iz=Math.floor(a.z/cellSize);
      let support=0;
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const b of grid.get((ix+i)+","+(iz+j))||[]){
        if(a===b||b.fall)continue;
        const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)||.0001,sep=a.r+b.r;
        const aBottom=a.y-a.h/2,bTop=b.y+b.h/2,bottomGap=aBottom-bTop;
        if(b.y<a.y&&d<Math.min(a.r,b.r)*.9&&bottomGap>-.20&&bottomGap<.20)support=Math.max(support,bTop);
        if(b.id<a.id||d>sep||Math.abs(a.y-b.y)>(a.h+b.h)*.47)continue;
        if(!a.awake&&!b.awake)continue;
        a.awake=b.awake=true;
        const nx=dx/d,nz=dz/d,overlap=sep-d,wa=1/(a.r*a.r+.1),wb=1/(b.r*b.r+.1),total=wa+wb;
        a.x-=nx*overlap*wa/total*.47;a.z-=nz*overlap*wa/total*.47;
        b.x+=nx*overlap*wb/total*.47;b.z+=nz*overlap*wb/total*.47;
        const imp=Math.max(0,(a.vx-b.vx)*nx+(a.vz-b.vz)*nz)*.85+overlap*4;
        a.vx-=nx*imp*wa/total;a.vz-=nz*imp*wa/total;b.vx+=nx*imp*wb/total;b.vz+=nz*imp*wb/total;
        a.rz+=imp*dt*.25;b.rx-=imp*dt*.25;
        if(b.y>b.h*.55&&imp>1)b.vy+=imp*.22;
      }
      if(support===0&&a.y>a.h*.55)a.awake=true;
      if(!a.awake)continue;
      a.vy-=15*dt;a.y+=a.vy*dt;if(a.y-a.h/2<support){a.y=support+a.h/2;a.vy=Math.abs(a.vy)>.85?-a.vy*.18:0;}
      a.x=clamp(a.x+a.vx*dt,-limits.x,limits.x);a.z=clamp(a.z+a.vz*dt,-limits.z,limits.z);
      a.rx+=a.vz*dt*.80;a.rz-=a.vx*dt*.80;a.yaw+=(a.vx+a.vz)*dt*.15;
      a.vx*=Math.exp(-dt*5.7);a.vz*=Math.exp(-dt*5.7);
    }
    for(const o of items){
      if(!o.fall||o.gone)continue;
      o.fall+=dt;
      // Preserve the entry position and velocity. Gravity, angular momentum,
      // and only mild inward drift move the object into the aperture.
      o.vy-=30*dt;o.y+=o.vy*dt;
      const dx=hole.x-o.x,dz=hole.z-o.z,d=Math.hypot(dx,dz)||.001;
      if(d<hole.r+o.r*.35){
        const inward=clamp(d*3.3,0,7.5);
        o.vx+=dx/d*inward*dt;o.vz+=dz/d*inward*dt;
      }
      // No re-centering, scaling or sudden rotation at capture.
      o.x+=o.vx*dt;o.z+=o.vz*dt;
      o.vx*=Math.exp(-dt*1.4);o.vz*=Math.exp(-dt*1.4);
      o.rx+=dt*o.tumbleX;o.rz+=dt*o.tumbleZ;o.yaw+=dt*o.spin*.32;
      o.tumbleX*=1+dt*.85;o.tumbleZ*=1+dt*.85;
      // The conservative bounding sphere must pass below floor level before
      // retirement. This keeps even an upright tall mesh from blinking out.
      if(o.y+Math.hypot(o.r,o.h/2)<-.06){
        o.gone=true;count++;mass+=o.mass;
        const old=level;while(level+1<levels.length&&mass>=levels[level+1].m)level++;
        if(old!==level)flash=1;
        if(!reduced){effects.push({angle:rnd()*TAU,time:0,r:hole.r,color:o.color});if(effects.length>40)effects.shift();}
        updateHUD();if(count===items.length)save();
      }
    }
    effects=effects.filter(p=>(p.time+=dt)<.35);
  }
  function project(x,y,z){return [W*.5+(x-cx)*scale,H*.55+((z-cz)*tilt-y*lift)*scale];}
  function ellipse(x,z,r,ry=r,fill){
    const p=project(x,0,z);ctx.beginPath();ctx.ellipse(p[0],p[1],r*scale,ry*scale*tilt,0,0,TAU);if(fill){ctx.fillStyle=fill;ctx.fill();}return p;
  }
  function path(points){ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.closePath();}
  function ground(){
    const groundColors=world.ground||{outer:"#324d48",stops:["#bccda8","#a9bf9b","#95ac91"],border:"#526f5960",lines:"#526f5923",dots:"#e6eed324",shadow:"47,64,45"};
    ctx.fillStyle=groundColors.outer;ctx.fillRect(0,0,W,H);
    const p0=project(-limits.x-1,0,-limits.z-1),p1=project(limits.x+1,0,limits.z+1);
    const g=ctx.createLinearGradient(0,0,W,H);g.addColorStop(0,groundColors.stops[0]);g.addColorStop(.55,groundColors.stops[1]);g.addColorStop(1,groundColors.stops[2]);
    ctx.fillStyle=g;ctx.fillRect(p0[0],p0[1],p1[0]-p0[0],p1[1]-p0[1]);
    ctx.strokeStyle=groundColors.border;ctx.lineWidth=2;ctx.strokeRect(p0[0]+3,p0[1]+3,p1[0]-p0[0]-6,p1[1]-p0[1]-6);
    // Quiet tile lines, subtle enough that collectibles remain the focus.
    ctx.strokeStyle=groundColors.lines;ctx.lineWidth=1;
    let x0=Math.max(-20,Math.floor((cx-W/scale/2)/4)*4),x1=Math.min(20,cx+W/scale/2+4);
    let z0=Math.max(-24,Math.floor((cz-H/scale/tilt*.55)/4)*4),z1=Math.min(24,cz+H/scale/tilt*.45+4);
    ctx.beginPath();
    for(let x=x0;x<=x1;x+=4){ctx.moveTo(...project(x,0,-24));ctx.lineTo(...project(x,0,24));}
    for(let z=z0;z<=z1;z+=4){ctx.moveTo(...project(-21.5,0,z));ctx.lineTo(...project(21.5,0,z));}
    ctx.stroke();
    ctx.fillStyle=groundColors.dots;for(let x=x0;x<=x1;x+=4)for(let z=z0;z<=z1;z+=4){const [a,b]=project(x,0,z);ctx.beginPath();ctx.arc(a,b,1.8,0,TAU);ctx.fill();}
  }
  function renderHole(){
    const r=hole.r,[x,y]=project(hole.x,0,hole.z);
    ellipse(hole.x,hole.z,r*1.2,r*1.2,"#253b345f");
    ctx.save();ctx.translate(x,y);ctx.scale(1,tilt);
    let a=r*scale;
    const g=ctx.createRadialGradient(0,-a*.14,a*.03,0,0,a);
    g.addColorStop(0,"#090b17");g.addColorStop(.73,"#131226");g.addColorStop(.92,"#2d2243");g.addColorStop(1,"#52385b");
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,a,0,TAU);ctx.fill();
    ctx.lineWidth=Math.max(3,scale*.115);ctx.strokeStyle="#9073a7";ctx.stroke();
    ctx.lineWidth=Math.max(1,scale*.049);ctx.strokeStyle="#d0bce6";ctx.beginPath();ctx.arc(0,0,a+1,Math.PI*.97,Math.PI*1.97);ctx.stroke();
    const l=levels[level],next=levels[level+1],progress=next?clamp((mass-l.m)/(next.m-l.m),0,1):1;
    ctx.lineWidth=Math.max(3,scale*.15);ctx.strokeStyle=flash>0?"#fff4c2":"#f3d88f";ctx.lineCap="round";ctx.beginPath();
    ctx.arc(0,0,a+scale*.21,-Math.PI/2,-Math.PI/2+TAU*Math.max(.015,progress));ctx.stroke();
    if(flash>0&&!reduced){ctx.strokeStyle="rgba(255,237,160,"+flash*.65+")";ctx.lineWidth=scale*.17;ctx.beginPath();ctx.arc(0,0,a+scale*(1-flash)*1.2,0,TAU);ctx.stroke();}
    ctx.restore();return [x,y];
  }
  // Clip individual 3D face polygons against the actual ground plane.
  // Mesh pieces above the plane remain fully visible; submerged geometry
  // is drawn through the aperture, never clipped prematurely on entry.
  function splitFace(points,above){
    const out=[];
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      const ina=above?a.y>=0:a.y<=0,inb=above?b.y>=0:b.y<=0;
      if(ina)out.push(a.p);
      if(ina!==inb){
        const t=a.y/(a.y-b.y);
        out.push(project(a.x+(b.x-a.x)*t,0,a.z+(b.z-a.z)*t));
      }
    }
    return out;
  }
  function prepare(o){
    const cached=o.renderCache;
    if(cached&&cached.yaw===o.yaw&&cached.rx===o.rx&&cached.rz===o.rz)return cached.faces;
    const mesh=models[o.type],cosY=Math.cos(o.yaw),sinY=Math.sin(o.yaw),cosX=Math.cos(o.rx),sinX=Math.sin(o.rx),cosZ=Math.cos(o.rz),sinZ=Math.sin(o.rz);
    function transform([x,y,z]){
      x*=o.r;y*=o.h;z*=o.r;
      let xx=x*cosY-z*sinY,zz=x*sinY+z*cosY,yy=y*cosX-zz*sinX;zz=y*sinX+zz*cosX;
      let X=xx*cosZ-yy*sinZ,Y=xx*sinZ+yy*cosZ;
      return {x:X,y:Y,z:zz,u:X,v:zz*tilt-Y*lift,d:zz*lift+Y*tilt};
    }
    const v=mesh.verts.map(transform);
    const faces=[];
    for(const f of mesh.faces){
      const points=f.ids.map(i=>v[i]),[a,b,c]=points;
      const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
      let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,n=Math.hypot(nx,ny,nz)||1;
      const center=transform(f.center||[0,0,0]);
      if(nx*(a.x-center.x)+ny*(a.y-center.y)+nz*(a.z-center.z)<0){nx=-nx;ny=-ny;nz=-nz;}
      if((ny*tilt+nz*lift)/n<-.035)continue;
      const light=clamp(.78+(-nx*.40+ny*.86-nz*.31)/n*.30,.55,1.17);
      const rgb=f.color==="base"?o.color:palette[f.color]||o.color;
      faces.push({points,fill:tone(rgb,light*f.tone),d:points.reduce((sum,p)=>sum+p.d,0)/points.length});
    }
    faces.sort((a,b)=>a.d-b.d);
    o.renderCache={yaw:o.yaw,rx:o.rx,rz:o.rz,faces};
    return faces;
  }
  function drawObject(o,part="all"){
    const [ox,oy]=project(o.x,o.y,o.z);
    for(const f of prepare(o)){
      const poly=part==="all"?f.points.map(p=>[ox+p.u*scale,oy+p.v*scale]):splitFace(f.points.map(p=>({x:o.x+p.x,y:o.y+p.y,z:o.z+p.z,p:[ox+p.u*scale,oy+p.v*scale]})),part==="above");
      if(poly.length<3)continue;
      path(poly);ctx.fillStyle=f.fill;ctx.fill();
      ctx.strokeStyle=f.fill;ctx.lineWidth=.55;ctx.stroke();
    }
  }
  function draw(){
    if(W<2||H<2)return;
    scale=Math.min(W/(15+hole.r*1.2),H/(12+hole.r*1.5));
    ctx.setTransform(dpr,0,0,dpr,0,0);ground();
    const visible=items.filter(o=>!o.gone&&Math.abs(o.x-cx)<W/scale*.5+o.r+o.h&&Math.abs(o.z-cz)<H/scale/tilt*.6+o.h+o.r);
    for(const o of visible){
      const opacity=o.fall?clamp(1-o.fall*5.5,0,1):1;
      if(opacity<=0)continue;
      const p=project(o.x,0,o.z);
      if(preferSculpted&&!gpuFailed&&gpu?.status()==="ready"&&shadowStamp){
        const rx=o.r*scale*1.12,ry=o.r*scale*.76;
        ctx.globalAlpha=opacity;ctx.drawImage(shadowStamp,p[0]+o.r*scale*.14-rx,p[1]+o.r*scale*.12-ry,rx*2,ry*2);ctx.globalAlpha=1;
        continue;
      }
      ctx.fillStyle="rgba("+(world.ground?.shadow||"47,64,45")+","+(.14*opacity)+")";
      ctx.beginPath();ctx.ellipse(p[0]+o.r*scale*.20,p[1]+o.r*scale*.15,o.r*scale*.91,o.r*scale*.58,0,0,TAU);ctx.fill();
    }
    const [hx,hz]=renderHole();
    let sculpted=false;
    // The GPU layer shares this exact camera and hole. If unavailable, the
    // previously approved CPU renderer still paints the same game state.
    if(preferSculpted&&gpu&&!gpuFailed){
      try{sculpted=gpu.draw(visible,{W,H,scale,cx,cz,tilt,lift,hole,dpr});}
      catch{gpuFailed=true;gpu.hide();graphicsStatus();}
    }
    if(!sculpted){
      gpu?.hide();
      ctx.save();ctx.beginPath();ctx.ellipse(hx,hz,hole.r*scale,hole.r*scale*tilt,0,0,TAU);ctx.clip();
      const falling=visible.filter(o=>o.fall).sort((a,b)=>a.z*lift+a.y*tilt-b.z*lift-b.y*tilt);
      for(const o of falling)drawObject(o,"below");
      ctx.restore();
      visible.sort((a,b)=>a.z*lift+a.y*tilt-b.z*lift-b.y*tilt);
      for(const o of visible)drawObject(o,o.fall?"above":"all");
    }
    for(const p of effects){let t=p.time/.35,rad=hole.r+(.2+t*.7),x=hx+Math.cos(p.angle)*rad*scale,y=hz+Math.sin(p.angle)*rad*scale*tilt;ctx.globalAlpha=(1-t)*.85;ctx.fillStyle=tone(p.color,1.2);ctx.beginPath();ctx.arc(x,y,Math.max(1,scale*.06*(1-t)),0,TAU);ctx.fill();}
    ctx.globalAlpha=1;
    if(destination){
      const [tx,tz]=project(destination.x,0,destination.z);ctx.strokeStyle="#fff4bbd0";ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(tx,tz,5,0,TAU);ctx.stroke();
    }
    if(pointer&&!tapMode&&Math.hypot(pointer.dx,pointer.dy)>5){
      ctx.beginPath();ctx.arc(pointer.x,pointer.y,24,0,TAU);ctx.fillStyle="#1e35322b";ctx.fill();ctx.strokeStyle="#fff4bb60";ctx.lineWidth=1;ctx.stroke();
      const m=Math.hypot(pointer.dx,pointer.dy)||1,k=Math.min(22,m)/m;ctx.beginPath();ctx.arc(pointer.x+pointer.dx*k,pointer.y+pointer.dy*k,9,0,TAU);ctx.fillStyle="#fff4bb70";ctx.fill();
    }
  }
  function resize(){
    const b=canvas.getBoundingClientRect();W=Math.max(1,b.width);H=Math.max(1,b.height);
    dpr=Math.min(devicePixelRatio||1,1.65);
    const width=Math.round(W*dpr),height=Math.round(H*dpr);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    draw();
  }
  function clearControls(){
    const previous=pointer;pointer=null;destination=null;keys.clear();
    if(previous)try{if(canvas.hasPointerCapture(previous.id))canvas.releasePointerCapture(previous.id)}catch{}
    hole.vx=hole.vz=0;
  }
  const point=e=>{const b=canvas.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top};};
  canvas.addEventListener("pointerdown",e=>{
    if(settings.open||count===items.length||pointer||(e.pointerType==="mouse"&&e.button!==0))return;
    const p=point(e);pointer={id:e.pointerId,...p,dx:0,dy:0,moved:false};destination=null;
    try{canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId)}catch{}
    e.preventDefault();
  });
  canvas.addEventListener("pointermove",e=>{
    if(!pointer||e.pointerId!==pointer.id)return;
    const p=point(e);pointer.dx=p.x-pointer.x;pointer.dy=p.y-pointer.y;
    if(Math.hypot(pointer.dx,pointer.dy)>7)pointer.moved=true;
    e.preventDefault();
  });
  function release(e){
    if(pointer?.id!==e.pointerId)return;
    if(tapMode&&e.type==="pointerup"&&!pointer.moved){
      const o=targetAt(point(e));
      if(o&&o.r<levels[level].r*.88)destination={x:o.x,z:o.z,object:o};
      else if(o){tip.textContent="Collect smaller "+world.collectible+" to grow";tip.hidden=false;}
    }
    pointer=null;
    try{if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId)}catch{}
  }
  canvas.addEventListener("pointerup",release);canvas.addEventListener("pointercancel",release);canvas.addEventListener("lostpointercapture",release);
  canvas.addEventListener("touchmove",e=>{if(pointer&&e.cancelable)e.preventDefault();},{passive:false});
  canvas.addEventListener("keydown",e=>{if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","w","a","s","d"].includes(e.key)){keys.add(e.key);e.preventDefault();}});
  canvas.addEventListener("keyup",e=>keys.delete(e.key));
  canvas.addEventListener("blur",()=>keys.clear());
  window.addEventListener("blur",clearControls);
  tapButton.addEventListener("click",()=>{clearControls();tapMode=!tapMode;try{localStorage.setItem(MODE_KEY,String(tapMode));}catch{}updateMode();});
  root.querySelector(".next").addEventListener("click",()=>{round++;newBoard();});
  function resetMenu(){restart.hidden=false;cancel.hidden=true;confirm.hidden=true;}
  document.getElementById("gear").addEventListener("click",()=>{pause();resetMenu();save();settings.showModal();});
  restart.addEventListener("click",()=>{restart.hidden=true;cancel.hidden=false;confirm.hidden=false;});
  cancel.addEventListener("click",resetMenu);
  confirm.addEventListener("click",()=>{newBoard();settings.close();});
  document.getElementById("close").addEventListener("click",()=>settings.close());
  settings.addEventListener("close",()=>{resetMenu();schedule();});
  if(typeof ResizeObserver==="function")new ResizeObserver(resize).observe(canvas);
  window.addEventListener("resize",resize);
  window.visualViewport?.addEventListener("resize",resize);
  // Physics remains the approved gravity simulation. A fixed 60Hz step
  // keeps movement consistent on tablets with varying frame rates, while
  // the FPS display measures actual rendered frames (not synthetic ticks).
  const STEP=1/60;
  let last=0,accumulator=0,raf=0,sampleAt=0,rendered=0;
  function schedule(){if(!raf&&!document.hidden&&!settings.open&&root.isConnected)raf=requestAnimationFrame(frame);}
  function pause(){
    clearControls();if(raf)cancelAnimationFrame(raf);raf=0;
    last=0;accumulator=0;sampleAt=0;rendered=0;fpsEl.textContent="—";
  }
  function frame(t){
    raf=0;if(!root.isConnected||document.hidden||settings.open)return;
    if(!last){last=t;sampleAt=t;schedule();return;}
    accumulator=Math.min(accumulator+Math.min((t-last)/1000,.12),STEP*7);last=t;
    let steps=0;
    while(accumulator+1e-8>=STEP&&steps<7){physics(STEP);accumulator-=STEP;steps++;}
    if(steps){draw();rendered++;if(clock-lastSave>=1)save();}
    if(t-sampleAt>=1000){
      fpsEl.textContent=String(Math.round(rendered*1000/(t-sampleAt)));
      sampleAt=t;rendered=0;
    }
    schedule();
  }
  document.addEventListener("visibilitychange",()=>{if(document.hidden){save();pause();}else schedule()});
  window.addEventListener("pagehide",()=>{save();pause();});
  window.addEventListener("pageshow",e=>{if(e.persisted){setup();restore();updateMode();}resize();schedule()});
  setup();restore();updateMode();resize();schedule();
})();
