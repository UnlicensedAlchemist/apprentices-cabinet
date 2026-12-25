/* Independent data and state for the Bubble & Brew sensory toys. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.BubbleBrew=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  const KEY='bubbleBrewV1';
  // Centers and outer diameters in pixels are registered to the actual,
  // approved toy body crops. The permanently painted dimples are underneath.
  const TOYS=[
    {id:'potion',name:'Potion bottle',w:470,h:524,bubbles:[
      [127,187,73,'purple'],[201,186,73,'gold'],[275,187,72,'teal'],[348,188,72,'pink'],
      [115,263,75,'green'],[196,263,76,'pink'],[276,263,76,'purple'],[357,263,75,'gold'],
      [114,340,76,'teal'],[195,341,76,'green'],[276,341,76,'gold'],[357,341,76,'teal'],
      [115,419,76,'purple'],[196,419,76,'pink'],[276,420,76,'purple'],[357,420,77,'green']
    ]},
    {id:'mushroom',name:'Mushroom',w:490,h:480,bubbles:[
      [248,78,92,'pink'],[157,131,86,'pink'],[341,131,86,'pink'],
      [101,208,89,'pink'],[197,208,88,'pink'],[295,208,88,'pink'],[393,208,89,'pink'],
      [195,312,83,'cream'],[290,312,83,'cream'],[191,398,86,'cream'],[296,398,86,'cream']
    ]},
    {id:'moon',name:'Crescent moon',w:422,h:411,bubbles:[
      [192,79,87,'gold'],[160,160,87,'gold'],[86,217,86,'gold'],
      [176,247,87,'gold'],[120,309,83,'gold'],[201,333,84,'gold'],[290,326,84,'gold']
    ]},
    {id:'eye',name:'Eyeball',w:575,h:399,bubbles:[
      [285,128,85,'teal'],[209,171,85,'teal'],[366,169,85,'teal'],[286,218,88,'purple'],
      [203,257,87,'teal'],[372,253,87,'teal'],[286,309,86,'teal']
    ]}
  ].map(t=>({...t,asset:'assets/toy-'+t.id+'.webp',bubbles:t.bubbles.map(([x,y,d,color],id)=>({id,x,y,d,color}))}));
  const byId=id=>TOYS.find(t=>t.id===id);
  function fresh(){
    return {selected:TOYS[0].id,muted:false,musicMuted:false,toys:Object.fromEntries(TOYS.map(t=>[t.id,{flipped:false,popped:t.bubbles.map(()=>false)}]))};
  }
  function restore(input){
    let raw;try{raw=typeof input==='string'?JSON.parse(input):input}catch{}
    const out=fresh();if(!raw||typeof raw!=='object')return out;
    if(byId(raw.selected))out.selected=raw.selected;
    out.muted=raw.muted===true;
    out.musicMuted=typeof raw.musicMuted==='boolean'?raw.musicMuted:out.muted;
    for(const t of TOYS){
      const old=raw.toys?.[t.id];
      if(!old||!Array.isArray(old.popped)||old.popped.length!==t.bubbles.length)continue;
      out.toys[t.id]={flipped:old.flipped===true,popped:old.popped.map(x=>x===true)};
    }
    return out;
  }
  function pop(state,id){
    const t=byId(state.selected),s=state.toys[state.selected];
    if(!t||!Number.isInteger(id)||id<0||id>=t.bubbles.length||s.popped[id])return false;
    s.popped[id]=true;return true;
  }
  function isComplete(state){return state.toys[state.selected].popped.every(Boolean);}
  function flip(state){
    const s=state.toys[state.selected];s.flipped=!s.flipped;s.popped=s.popped.map(p=>!p);
    return s;
  }
  function select(state,id){if(!byId(id))return false;state.selected=id;return true;}
  function reset(state){
    const clean=fresh();clean.muted=state.muted;clean.musicMuted=state.musicMuted;return clean;
  }
  // Interpolation catches bubbles crossed between pointer events, including a
  // brisk swipe. Sort on projection so sound/visual feedback follows the finger.
  function swipeHits(points,from,to,pad=0){
    const vx=to.x-from.x,vy=to.y-from.y,len2=vx*vx+vy*vy;
    const hits=[];
    for(const p of points){
      const t=len2?Math.max(0,Math.min(1,((p.x-from.x)*vx+(p.y-from.y)*vy)/len2)):0;
      const d=Math.hypot(p.x-(from.x+t*vx),p.y-(from.y+t*vy));
      if(d<=p.r+pad)hits.push({id:p.id,t,d});
    }
    return hits.sort((a,b)=>a.t-b.t||a.d-b.d).map(h=>h.id);
  }
  return {KEY,TOYS,byId,fresh,restore,pop,isComplete,flip,select,reset,swipeHits};
});
