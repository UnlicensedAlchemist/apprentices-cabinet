/* Pure puzzle and viewport logic; available to both the browser and Node tests. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WanderingEyes=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  const WIDTH=1672,HEIGHT=941,COUNT=12,KEY='wanderingEyesV1';
  // Authored locations are on shelves, furniture, amongst plants or on the floor.
  // x/y are visual centers in the original, unscaled room artwork.
  const SPOTS=[
    [455,145,35],[445,315,38],[143,384,41],[545,405,38],
    [1001,321,34],[800,546,37],[1256,521,42],[1559,389,35],
    [1542,146,30],[208,850,45],[860,775,42],[1342,727,46],
    [385,153,31],[365,230,31],[415,405,32],[599,417,33],
    [758,418,31],[890,404,33],[978,260,30],[1039,414,32],
    [1159,398,33],[1290,153,29],[1482,199,31],[1515,570,35],
    [1434,711,43],[1231,829,39],[1089,703,40],[1010,728,35],
    [666,744,40],[451,819,38],[311,646,37],[245,597,34],
    [67,545,37],[176,710,36],[343,735,40],[723,573,34]
  ].map(([x,y,size],id)=>({id,x,y,size}));
  function random(seed){
    let t=(seed+1)>>>0;
    return ()=>{t=(Math.imul(t,1664525)+1013904223)>>>0;return t/4294967296;};
  }
  function layout(round=0){
    round=Number.isSafeInteger(round)&&round>=0?round:0;
    if(round===0){
      const colors=[0,2,1,3,1,0,2,3,3,2,4,1];
      return SPOTS.slice(0,COUNT).map((spot,i)=>({...spot,color:colors[i]}));
    }
    // Alternate hiding locations each round. Rotate three sets so every next
    // puzzle is visibly new; shuffle the color assignment deterministically.
    const start=(round%3)*COUNT;
    const rng=random(round);
    return SPOTS.slice(start,start+COUNT).map(spot=>({...spot,color:Math.floor(rng()*6)}));
  }
  function restore(value){
    let obj;
    try{obj=typeof value==='string'?JSON.parse(value):value;}catch{}
    const round=Number.isSafeInteger(obj?.round)&&obj.round>=0&&obj.round<1000000?obj.round:0;
    const valid=new Set(layout(round).map(e=>e.id));
    return {round,found:[...new Set(Array.isArray(obj?.found)?obj.found.filter(id=>valid.has(id)):[])]};
  }
  function collect(state,id){
    if(!layout(state.round).some(e=>e.id===id)||state.found.includes(id))return state;
    return {round:state.round,found:[...state.found,id]};
  }
  function clamp(n,lo,hi){return Math.max(lo,Math.min(hi,n));}
  function fit(w,h){return Math.min(w/WIDTH,h/HEIGHT);}
  function clampView(v,w,h){
    const scale=clamp(v.scale,fit(w,h),Math.max(w/WIDTH,h/HEIGHT)*3.2);
    const iw=WIDTH*scale,ih=HEIGHT*scale;
    return {scale,x:iw<=w?(w-iw)/2:clamp(v.x,w-iw,0),y:ih<=h?(h-ih)/2:clamp(v.y,h-ih,0)};
  }
  function initialView(w,h){
    // Phones held vertically begin in a comfortable, pannable view rather
    // than shrinking the entire illustrated room to postage-stamp size.
    const scale=w<h?Math.min(h/HEIGHT,fit(w,h)*2.5):fit(w,h);
    return clampView({scale,x:(w-WIDTH*scale)/2,y:(h-HEIGHT*scale)/2},w,h);
  }
  function zoomAt(v,nextScale,x,y,w,h){
    const s=clamp(nextScale,fit(w,h),Math.max(w/WIDTH,h/HEIGHT)*3.2);
    return clampView({scale:s,x:x-(x-v.x)*s/v.scale,y:y-(y-v.y)*s/v.scale},w,h);
  }
  function focusSpot(v,spot,w,h){
    const scale=Math.max(v.scale,Math.min(Math.max(w/WIDTH,h/HEIGHT),fit(w,h)*2.5));
    return clampView({scale,x:w/2-spot.x*scale,y:h/2-spot.y*scale},w,h);
  }
  function nearest(eyes,found,v,x,y,minRadius=22){
    let best=null,bestD=Infinity;
    for(const eye of eyes){
      if(found.includes(eye.id))continue;
      const d=Math.hypot(x-(v.x+eye.x*v.scale),y-(v.y+eye.y*v.scale));
      if(d<=Math.max(minRadius,eye.size*v.scale*.70)&&d<bestD){best=eye;bestD=d;}
    }
    return best;
  }
  return {WIDTH,HEIGHT,COUNT,KEY,SPOTS,layout,restore,collect,fit,clampView,initialView,zoomAt,focusSpot,nearest};
});
