/* GPU rendering only: the Canvas physics, aperture, camera, controls,
   saved progress and original fallback models remain authoritative. */
(()=>{
"use strict";
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec3 aColor;
layout(location=3) in float aMaterial;
layout(location=4) in vec2 aUV;
layout(location=5) in vec3 iPosition;
layout(location=6) in vec2 iSize;
layout(location=7) in vec3 iAngles;
layout(location=8) in vec3 iColor;
uniform vec2 uCamera;
uniform vec2 uViewport;
uniform float uScale;
uniform vec2 uTilt;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vColor;
out vec2 vUV;
flat out float vMaterial;
vec3 rotated(vec3 p){
 float ah=cos(iAngles.x),bh=sin(iAngles.x);
 float ax=cos(iAngles.y),bx=sin(iAngles.y);
 float az=cos(iAngles.z),bz=sin(iAngles.z);
 p=vec3(p.x*ah-p.z*bh,p.y,p.x*bh+p.z*ah);
 p=vec3(p.x,p.y*ax-p.z*bx,p.y*bx+p.z*ax);
 return vec3(p.x*az-p.y*bz,p.x*bz+p.y*az,p.z);
}
void main(){
 vec3 size=vec3(iSize.x,iSize.y,iSize.x);
 vWorld=rotated(aPosition*vec3(1.,.5,1.)*size)+iPosition;
 vNormal=normalize(rotated(aNormal/size));
 vColor=aMaterial==1.?min(iColor*1.10,vec3(1.)):aColor;
 vMaterial=aMaterial;vUV=aUV;
 vec2 p=vec2(vWorld.x-uCamera.x,(vWorld.z-uCamera.y)*uTilt.x-vWorld.y*uTilt.y);
 vec2 ndc=vec2(p.x*uScale*2./uViewport.x,-.10-p.y*uScale*2./uViewport.y);
 float depth=-((vWorld.z-uCamera.y)*uTilt.y+vWorld.y*uTilt.x)/100.;
 gl_Position=vec4(ndc,depth,1.);
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vColor;
in vec2 vUV;
flat in float vMaterial;
uniform vec2 uTilt;
uniform vec3 uHole;
uniform sampler2D uTexture;
out vec4 fragColor;
void main(){
 if(vWorld.y<0.){
   vec2 delta=vec2(vWorld.x-uHole.x,(vWorld.z-uHole.y)-vWorld.y*uTilt.y/uTilt.x)/uHole.z;
   if(dot(delta,delta)>1.)discard;
 }
 vec3 n=normalize(vNormal),view=vec3(0.,uTilt.x,uTilt.y);
 if(dot(n,view)<0.)n=-n;
 vec3 albedo=vMaterial==2.?pow(texture(uTexture,vUV).rgb,vec3(2.2)):vColor;
 vec3 light=normalize(vec3(-.44,.82,.38));
 float diffuse=.53+.58*max(dot(n,light),0.);
 vec3 halfVector=normalize(light+view);
 float spec=.046*pow(max(dot(n,halfVector),0.),20.);
 vec3 linearColor=albedo*diffuse+spec;
 fragColor=vec4(pow(clamp(linearColor,0.,1.),vec3(1./2.2)),1.);
}`;
const STRIDE=20,INSTANCE=44;
const linear=rgb=>rgb.map(v=>Math.pow(v/255,2.2));
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const smoothTypes=new Set(["blueberry","plum","pear","moon","mercury","venus","mars","uranus","neptune","pluto","sun","capsule","rocket","saucer","potion"]);
function put(view,offset,p,n,color,mode,uv=[0,0]){
 const qi=(n,m)=>Math.round(Math.max(-1,Math.min(1,n))*m);
 view.setInt16(offset,qi(p[0],32767),true);view.setInt16(offset+2,qi(p[1]*2,32767),true);view.setInt16(offset+4,qi(p[2],32767),true);
 for(let i=0;i<3;i++){view.setInt8(offset+6+i,qi(n[i],127));view.setUint8(offset+9+i,Math.round(Math.max(0,Math.min(1,color[i]))*255));}
 view.setUint8(offset+12,mode);view.setUint16(offset+14,Math.round(uv[0]*65535),true);view.setUint16(offset+16,Math.round(uv[1]*65535),true);
}
function makeMesh(model,palette,type){
 const faces=[],normals=model.verts.map(()=>[0,0,0]),smooth=smoothTypes.has(type);
 for(const f of model.faces){
  const pts=f.ids.map(i=>model.verts[i]),[a,b,c]=pts;
  let n=unit(cross(sub(b,a),sub(c,a)));
  if(dot(n,sub(a,f.center||[0,0,0]))<0)n=n.map(x=>-x);
  if(smooth)for(const id of f.ids)for(let k=0;k<3;k++)normals[id][k]+=n[k];
  faces.push({f,pts,n});
 }
 const count=faces.reduce((a,f)=>a+f.pts.length*3,0),buffer=new ArrayBuffer(count*STRIDE),view=new DataView(buffer),indices=new Uint16Array(count);
 if(count>65535)throw Error("Mesh vertex limit");
 let j=0;
 for(const {f,pts,n} of faces){
  const mid=[0,0,0];for(const p of pts)for(let k=0;k<3;k++)mid[k]+=p[k]/pts.length;
  const color=f.color==="base"?[1,1,1]:linear(palette[f.color]||[230,230,230]),mode=f.color==="base"?1:0;
  for(let i=0;i<pts.length;i++){
   const k=(i+1)%pts.length;
   for(const [p,normal] of [[mid,n],[pts[i],smooth?unit(normals[f.ids[i]]):n],[pts[k],smooth?unit(normals[f.ids[k]]):n]]){put(view,j*STRIDE,p,normal,color,mode);indices[j]=j;j++;}
  }
 }
 return {vertices:new Uint8Array(buffer),indices,count,vertexCount:count};
}
function decode(data){
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const vertices=bytes(data.vertices),raw=bytes(data.indices);
 if(vertices.length!==data.vertexCount*STRIDE||raw.length!==data.count*2)throw Error("Invalid sculpted mesh");
 const indices=new Uint16Array(raw.buffer);
 for(const i of indices)if(i>=data.vertexCount)throw Error("Invalid sculpted triangle");
 return {vertices,indices,count:data.count,vertexCount:data.vertexCount};
}
function program(gl){
 function compile(type,source){
  const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||"Shader compilation failed");
  return s;
 }
 const p=gl.createProgram(),vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment);
 gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);gl.deleteShader(vs);gl.deleteShader(fs);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||"Shader link failed");
 return p;
}
function create(base,world,onStatus=()=>{}){
 if(!base?.after||typeof document.createElement!=="function")return null;
 const overlay=document.createElement("canvas");overlay.className="void-mesh-layer";overlay.setAttribute("aria-hidden","true");overlay.hidden=true;
 const gl=overlay.getContext("webgl2",{alpha:true,depth:true,antialias:true,premultipliedAlpha:true,powerPreference:"high-performance"});
 if(!gl)return null;
 let lost=false,loading=0,disabled=false;const p=program(gl),meshes=new Map();
 const uniform=Object.fromEntries(["uCamera","uViewport","uScale","uTilt","uHole","uTexture"].map(n=>[n,gl.getUniformLocation(p,n)]));
 function texture(src){
  const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  if(src){
   loading++;const img=new Image();
   img.onload=()=>{if(lost)return;try{gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);loading--;onStatus();}catch{disabled=true;overlay.hidden=true;onStatus();}};
   img.onerror=()=>{disabled=true;overlay.hidden=true;onStatus();};img.src=src;
  }
  return tex;
 }
 const white=texture(null),assets=globalThis.VoidSculptedModels||{};
 const required=world.id==="space"?["earth","jupiter","saturn"]:world.id==="orchard"?["apple","strawberry","pumpkin"]:[];
 if(required.some(type=>!assets[type]))return null;
 // Only the two approved textured planets have image textures.
 const sources=world.id==="space"?{earth:"../orchard-3d/sculpted/earth.png",jupiter:"../orchard-3d/sculpted/jupiter.png"}:{};
 for(const [type,model] of Object.entries(world.models)){
  const data=assets[type]?decode(assets[type]):makeMesh(model,world.palette,type);
  const vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer(),instances=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.STATIC_DRAW);
  function attr(i,size,t,normalized,stride,off,divisor=0){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,t,normalized,stride,off);if(divisor)gl.vertexAttribDivisor(i,divisor);}
  attr(0,3,gl.SHORT,true,STRIDE,0);attr(1,3,gl.BYTE,true,STRIDE,6);attr(2,3,gl.UNSIGNED_BYTE,true,STRIDE,9);attr(3,1,gl.UNSIGNED_BYTE,false,STRIDE,12);attr(4,2,gl.UNSIGNED_SHORT,true,STRIDE,14);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER,instances);gl.bufferData(gl.ARRAY_BUFFER,536*INSTANCE,gl.DYNAMIC_DRAW);
  attr(5,3,gl.FLOAT,false,INSTANCE,0,1);attr(6,2,gl.FLOAT,false,INSTANCE,12,1);attr(7,3,gl.FLOAT,false,INSTANCE,20,1);attr(8,3,gl.FLOAT,false,INSTANCE,32,1);
  meshes.set(type,{vao,instances,count:data.count,tex:sources[type]&&assets[type]?texture(sources[type]):white,buffer:new Float32Array(536*11),n:0});
 }
 gl.bindVertexArray(null);
 overlay.addEventListener("webglcontextlost",e=>{e.preventDefault();lost=true;overlay.hidden=true;onStatus();});
 base.after(overlay);
 const status=()=>lost||disabled?"unavailable":loading?"loading":"ready";
 function draw(items,frame){
  if(status()!=="ready"){overlay.hidden=true;return false;}
  const {W,H,scale,cx,cz,tilt,lift,hole,dpr}=frame;
  const width=Math.round(W*Math.min(dpr,1.5)),height=Math.round(H*Math.min(dpr,1.5));
  if(overlay.width!==width||overlay.height!==height){overlay.width=width;overlay.height=height;}
  gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(p);gl.uniform2f(uniform.uCamera,cx,cz);gl.uniform2f(uniform.uViewport,W,H);gl.uniform1f(uniform.uScale,scale);gl.uniform2f(uniform.uTilt,tilt,lift);gl.uniform3f(uniform.uHole,hole.x,hole.z,hole.r);gl.uniform1i(uniform.uTexture,0);gl.activeTexture(gl.TEXTURE0);
  for(const mesh of meshes.values())mesh.n=0;
  for(const o of items){
   const mesh=meshes.get(o.type);if(!mesh)continue;
   if((mesh.n+1)*11>mesh.buffer.length){const next=new Float32Array(mesh.buffer.length*2);next.set(mesh.buffer);mesh.buffer=next;}
   const col=o.gpuColor||(o.gpuColor=linear(o.color));mesh.buffer.set([o.x,o.y,o.z,o.r,o.h,o.yaw,o.rx,o.rz,...col],mesh.n*11);mesh.n++;
  }
  for(const mesh of meshes.values())if(mesh.n){
   gl.bindVertexArray(mesh.vao);gl.bindBuffer(gl.ARRAY_BUFFER,mesh.instances);
   gl.bufferData(gl.ARRAY_BUFFER,mesh.buffer.subarray(0,mesh.n*11),gl.DYNAMIC_DRAW);
   gl.bindTexture(gl.TEXTURE_2D,mesh.tex);gl.drawElementsInstanced(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0,mesh.n);
  }
  gl.bindVertexArray(null);overlay.hidden=false;return true;
 }
 return {draw,status,hide(){overlay.hidden=true;}};
}
globalThis.VoidGPU={create,makeMesh,decode,vertex,fragment};
})();
