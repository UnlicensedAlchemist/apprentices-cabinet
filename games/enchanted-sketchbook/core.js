(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.SketchCore=api})(typeof globalThis==='object'?globalThis:this,()=>{
'use strict';
// Segment white paper at original resolution. Close very small gaps only in
// the invisible boundary mask, then label each connected interior.
function regionMap(rgba,w,h,repairs=null){
 const n=w*h,raw=new Uint8Array(n),dilated=new Uint8Array(n),walls=new Uint8Array(n),labels=new Uint32Array(n),queue=new Int32Array(n);
 for(let i=0;i<n;i++){const j=i*4;raw[i]=(rgba[j]*.2126+rgba[j+1]*.7152+rgba[j+2]*.0722)<170?1:0}
 // A small morphological close bridges gaps in hand-drawn outlines without
 // modifying the artwork. Separable passes keep this linear in pixel count.
 const tmp=new Uint8Array(n),radius=repairs ? (repairs.closeRadius??2) : Math.max(2,Math.round(Math.min(w,h)*.0045));
 function pass(src,dst,horizontal,erode){
  const lines=horizontal?h:w,count=horizontal?w:h,stride=horizontal?1:w;
  for(let j=0;j<lines;j++){const base=horizontal?j*w:j;let sum=0;
   for(let k=0;k<=Math.min(radius,count-1);k++)sum+=src[base+k*stride];
   for(let k=0;k<count;k++){
    const span=Math.min(count-1,k+radius)-Math.max(0,k-radius)+1;dst[base+k*stride]=erode?(sum===span?1:0):(sum>0?1:0);
    if(k-radius>=0)sum-=src[base+(k-radius)*stride];if(k+radius+1<count)sum+=src[base+(k+radius+1)*stride]
   }
  }
 }
 pass(raw,tmp,true,false);pass(tmp,dilated,false,false);pass(dilated,tmp,true,true);pass(tmp,walls,false,true);for(let i=0;i<n;i++)walls[i]|=raw[i];
 // Manual bridges affect only the invisible mask, never the line-art bitmap.
 if(repairs)for(const seg of repairs.lines||[]){const [x1,y1,x2,y2,r=2]=seg,dx=x2-x1,dy=y2-y1,d=dx*dx+dy*dy;for(let y=Math.max(0,Math.floor(Math.min(y1,y2)-r));y<=Math.min(h-1,Math.ceil(Math.max(y1,y2)+r));y++)for(let x=Math.max(0,Math.floor(Math.min(x1,x2)-r));x<=Math.min(w-1,Math.ceil(Math.max(x1,x2)+r));x++){const t=d?Math.max(0,Math.min(1,((x-x1)*dx+(y-y1)*dy)/d)):0;if((x-x1-t*dx)**2+(y-y1-t*dy)**2<=r*r)walls[y*w+x]=1}}
 const sizes=[0];let id=0;
 for(let i=0;i<n;i++){if(walls[i]||labels[i])continue;id++;let a=0,b=1;queue[0]=i;labels[i]=id;
  while(a<b){const p=queue[a++],x=p%w;const visit=q=>{if(!walls[q]&&!labels[q]){labels[q]=id;queue[b++]=q}};if(x>0)visit(p-1);if(x<w-1)visit(p+1);if(p>=w)visit(p-w);if(p<n-w)visit(p+w)}
  sizes[id]=b;
 }
 // Assign pixels directly beneath line art to their nearest white region.
 // This lets ink reach the edges; the original black line art remains on top.
 const owner=labels.slice(),nearest=new Int32Array(n);let a=0,b=0;for(let i=0;i<n;i++)if(labels[i]){queue[b++]=i;nearest[i]=i}
 while(a<b){const p=queue[a++],x=p%w;const visit=q=>{if(!owner[q]){owner[q]=owner[p];nearest[q]=nearest[p];queue[b++]=q}};if(x>0)visit(p-1);if(x<w-1)visit(p+1);if(p>=w)visit(p-w);if(p<n-w)visit(p+w)}
 return {labels,owner,nearest,raw,sizes,w,h,prepared:!!repairs};
}
function creatorMap(data,w,h){if(data.w!==w||data.h!==h)throw Error('Creator map dimensions differ');const owner=new Uint16Array(w*h),sizes=[0];let pos=0;for(let i=0;i<data.runs.length;i+=2){const len=data.runs[i],id=data.runs[i+1];if(!Number.isInteger(len)||len<1||!Number.isInteger(id)||id<1||id>65535||pos+len>owner.length)throw Error('Invalid region data');owner.fill(id,pos,pos+len);pos+=len;sizes[id]=(sizes[id]||0)+len}if(pos!==owner.length)throw Error('Incomplete region data');return {owner,labels:owner,sizes,w,h,prepared:true}}
function regionAt(map,x,y){const ix=Math.floor(x),iy=Math.floor(y);if(ix<0||ix>=map.w||iy<0||iy>=map.h)return 0;return map.labels[iy*map.w+ix]}
// A region label may connect around a distant opening. A marker stroke
// must additionally be reachable WITHIN its swept footprint from the
// actual starting point. This stops brush ink jumping over a solid line.
const traces=new WeakMap();
function resetStroke(stroke){traces.delete(stroke)}
function segment(ink,map,a,b,stroke){
 const {w,h,owner,labels,nearest}=map,r=stroke.radius,pad=stroke.region?Math.max(2,Math.round(Math.min(w,h)*.006)):0,extent=r+pad+1,minX=Math.max(0,Math.floor(Math.min(a.x,b.x)-extent)),maxX=Math.min(w-1,Math.ceil(Math.max(a.x,b.x)+extent)),minY=Math.max(0,Math.floor(Math.min(a.y,b.y)-extent)),maxY=Math.min(h-1,Math.ceil(Math.max(a.y,b.y)+extent));
 const bw=maxX-minX+1,bh=maxY-minY+1;if(bw<=0||bh<=0)return {x:minX,y:minY,w:0,h:0,changed:0};
 const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy,rr=(r+.5)**2,connectRR=(r+pad+.5)**2;
 function distance(x,y){const px=x+.5,py=y+.5,t=l?Math.max(0,Math.min(1,((px-a.x)*dx+(py-a.y)*dy)/l)):0;return (px-a.x-dx*t)**2+(py-a.y-dy*t)**2}
 let reach=null,changed=0;
 if(stroke.region&&!map.prepared){
  let trace=traces.get(stroke);if(!trace||trace.map!==map){trace={map,seen:new Uint8Array(w*h),outside:false};traces.set(stroke,trace);
   const sx=Math.floor(a.x),sy=Math.floor(a.y);if(sx>=0&&sx<w&&sy>=0&&sy<h&&labels[sy*w+sx]===stroke.region)trace.seen[sy*w+sx]=1;
  }
  const visited=trace.seen,queue=new Int32Array(bw*bh);reach=new Uint8Array(bw*bh);let head=0,tail=0;
  // The finger may leave a section and return to it somewhere else. Re-arm
  // when the actual center re-enters that SAME region, rather than requiring
  // the new stroke to overlap old paint. A black line alone does not re-arm.
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/2));for(let j=0;j<=steps;j++){const t=j/steps,x=Math.floor(a.x+dx*t),y=Math.floor(a.y+dy*t);if(x<0||y<0||x>=w||y>=h)continue;const id=labels[y*w+x];if(id&&id!==stroke.region)trace.outside=true;else if(id===stroke.region&&trace.outside){visited[y*w+x]=1;trace.outside=false}}
  // Only pixels touched by this stroke can seed a subsequent segment.
  // Lifting and starting another stroke intentionally chooses a new region.
  for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){const i=y*w+x,j=(y-minY)*bw+x-minX;if(visited[i]&&labels[i]===stroke.region&&distance(x,y)<=rr){reach[j]=1;queue[tail++]=j}}
  function visit(j,x,y){if(reach[j]||labels[y*w+x]!==stroke.region||distance(x,y)>connectRR)return;reach[j]=1;queue[tail++]=j}
  while(head<tail){const j=queue[head++],xx=j%bw,yy=Math.floor(j/bw),x=minX+xx,y=minY+yy;if(distance(x,y)<=rr)visited[y*w+x]=1;
   if(xx>0)visit(j-1,x-1,y);if(xx<bw-1)visit(j+1,x+1,y);if(yy>0)visit(j-bw,x,y-1);if(yy<bh-1)visit(j+bw,x,y+1)
  }
 }
 for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
  const i=y*w+x;if(map.prepared&&stroke.region&&owner[i]!==stroke.region)continue;if(reach){const j=(y-minY)*bw+x-minX;
   if(!reach[j]){
    // Fill the anti-aliased outline right up to its own nearest interior,
    // even under thicker ink and invisible gap closures. The original line
    // art remains on top. Never fill white pixels belonging to another region.
    if(labels[i]||owner[i]!==stroke.region||!traces.get(stroke).seen[nearest[i]])continue;
   }
  }
  const dd=distance(x,y);if(dd>rr)continue;const cov=Math.max(0,Math.min(1,r+.5-Math.sqrt(dd)));if(!cov)continue;const j=i*4,old=ink[j+3]/255;
  if(stroke.erase){ink[j+3]=Math.round(ink[j+3]*(1-cov))}
  else{const alpha=cov+old*(1-cov);for(let k=0;k<3;k++)ink[j+k]=Math.round((stroke.rgb[k]*cov+ink[j+k]*old*(1-cov))/alpha);ink[j+3]=Math.round(alpha*255)}
  changed++
 }
 return {x:minX,y:minY,w:bw,h:bh,changed};
}
return {regionMap,creatorMap,regionAt,segment,resetStroke}
});
