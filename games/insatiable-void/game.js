/* Original, deterministic orchard layout and forgiving hole-growth rules. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.InsatiableVoid=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  const W=1672,H=941,KEY='insatiableVoidV1',VERSION=1,MAX_ROUND=1000000;
  const START={x:836,y:500},START_RADIUS=41,MAX_RADIUS=170,MOVE_SPEED=190;
  // Visual sprite width/height, minimum hole radius and growth value.
  // The orchard decor is not part of this list; everything listed is edible.
  const TYPES={
    leaf:{w:52,h:38,need:23,mass:1,count:12},
    blueberry:{w:38,h:37,need:20,mass:1,count:14},
    strawberry:{w:48,h:56,need:29,mass:2,count:14},
    plum:{w:62,h:71,need:46,mass:3,count:9},
    apple:{w:82,h:83,need:55,mass:4,count:8},
    pear:{w:77,h:95,need:58,mass:4,count:8},
    pumpkin:{w:132,h:104,need:76,mass:8,count:5},
    basket:{w:124,h:130,need:82,mass:9,count:4},
    crate:{w:151,h:143,need:92,mass:10,count:3},
    'apple-tree':{w:208,h:195,need:113,mass:17,count:2},
    'pear-tree':{w:210,h:196,need:116,mass:17,count:2},
    portal:{w:50,h:32,need:30,mass:6,count:3}
  };
  const TOTAL=Object.values(TYPES).reduce((a,t)=>a+t.count,0);
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const validRound=n=>Number.isSafeInteger(n)&&n>=0&&n<MAX_ROUND?n:0;
  function rng(seed){let t=(seed+1)>>>0;return ()=>{t=(Math.imul(t,1664525)+1013904223)>>>0;return t/4294967296}}
  const overlap=(a,b,pad)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+pad&&Math.abs(a.y-b.y)<(a.h+b.h)/2+pad;
  function layout(round=0){
    round=validRound(round);const rand=rng(round*337+1847),items=[],remaining=Object.fromEntries(Object.entries(TYPES).map(([name,t])=>[name,t.count]));
    const add=(type,x,y)=>{const t=TYPES[type];items.push({id:items.length,type,x,y,w:t.w,h:t.h,need:t.need,mass:t.mass});remaining[type]--};
    // An inviting ring of small food immediately around the starting portal.
    add('blueberry',739,498);add('strawberry',910,415);add('blueberry',837,399);
    add('strawberry',955,547);add('leaf',760,606);add('leaf',845,616);
    add('blueberry',940,621);add('strawberry',710,416);
    // Pack the large pieces first, with generous space between sprites. All
    // positions are reachable from the board edges and clear of the top HUD.
    const names=Object.keys(TYPES).sort((a,b)=>TYPES[b].w*TYPES[b].h-TYPES[a].w*TYPES[a].h);
    for(const type of names){
      const t=TYPES[type];
      while(remaining[type]>0){
        const minX=t.w/2+29,maxX=W-minX,minY=t.h/2+111,maxY=H-t.h/2-27;
        let chosen=null;
        const fits=(x,y,pad)=>{
          const q={x,y,w:t.w,h:t.h};
          if(Math.hypot(x-START.x,y-START.y)<(t.need>START_RADIUS?220:72)+Math.min(t.w,t.h)/2)return false;
          return !items.some(o=>overlap(q,o,pad));
        };
        for(let k=0;k<700&&!chosen;k++){
          const x=Math.round(minX+rand()*(maxX-minX)),y=Math.round(minY+rand()*(maxY-minY));
          if(fits(x,y,10))chosen={x,y};
        }
        if(!chosen){
          for(let y=Math.ceil(minY);y<=maxY&&!chosen;y+=8)for(let x=Math.ceil(minX);x<=maxX&&!chosen;x+=8)if(fits(x,y,3))chosen={x,y};
        }
        if(!chosen)throw Error('Orchard could not fit '+type);
        add(type,chosen.x,chosen.y);
      }
    }
    return items;
  }
  function massFor(items,eaten){const ids=new Set(eaten);return items.reduce((n,p)=>n+(ids.has(p.id)?p.mass:0),0)}
  function radius(mass){return Math.min(MAX_RADIUS,Math.sqrt(START_RADIUS*START_RADIUS+92*Math.max(0,mass)))}
  // The portal appears oval in the approved art; generous elliptical hit
  // testing matches that appearance. Larger objects are harmless until fit.
  function canEat(p,r){return r+.01>=p.need}
  function intersects(x,y,p,r){
    return Math.hypot(p.x-x,(p.y-y)/.68)<=r*.86+p.need*.16;
  }
  function fresh(round=0,muted=false){return {version:VERSION,round:validRound(round),x:START.x,y:START.y,eaten:[],muted:muted===true}}
  function restore(input){
    let obj;try{obj=typeof input==='string'?JSON.parse(input):input}catch{}
    const s=fresh(obj?.round,obj?.muted),items=layout(s.round),valid=new Set(items.map(o=>o.id));
    if(!obj||obj.version!==VERSION)return s;
    s.eaten=[...new Set(Array.isArray(obj.eaten)?obj.eaten.filter(id=>valid.has(id)):[])];
    if(Number.isFinite(obj.x))s.x=clamp(obj.x,0,W);
    if(Number.isFinite(obj.y))s.y=clamp(obj.y,0,H);
    return s;
  }
  function next(state){return fresh((state.round+1)%MAX_ROUND,state.muted)}
  function camera(vw,vh,x,y){
    // Keep the player exactly centered in the playfield, independent of the
    // separate thumb pad. A narrow shaded orchard extension is rendered at
    // the world edges rather than letting the portal drift toward a thumb.
    vw=Math.max(1,vw);vh=Math.max(1,vh);
    const scale=Math.max(vw/(W*.84),vh/(H*.89)),width=vw/scale,height=vh/scale;
    return {scale,x:x-width/2,y:y-height/2,width,height};
  }
  function toWorld(view,x,y){return {x:view.x+x/view.scale,y:view.y+y/view.scale}}
  function steering(dx,dy,range=44){
    const distance=Math.hypot(dx,dy),dead=5;
    if(distance<=dead)return {x:0,y:0};
    const strength=clamp((distance-dead)/(Math.max(range,dead+1)-dead),0,1);
    return {x:dx/distance*strength,y:dy/distance*strength};
  }
  function moveVector(state,vector,dt){
    const length=Math.hypot(vector.x,vector.y);
    if(!Number.isFinite(length)||!length||!Number.isFinite(dt))return false;
    const travel=MOVE_SPEED*Math.max(0,Math.min(dt,.075))/Math.max(1,length);
    const oldX=state.x,oldY=state.y;
    state.x=clamp(state.x+vector.x*travel,0,W);
    state.y=clamp(state.y+vector.y*travel,0,H);
    return oldX!==state.x||oldY!==state.y;
  }
  function collect(state,items,eatenSet=new Set(state.eaten),mass=massFor(items,state.eaten)){
    const eaten=[];let r=radius(mass);
    // Growth immediately makes adjacent small objects eligible, but never
    // consumes the player, even when passing over a different portal.
    for(const p of items){
      if(eatenSet.has(p.id)||!canEat(p,r)||!intersects(state.x,state.y,p,r))continue;
      eatenSet.add(p.id);state.eaten.push(p.id);eaten.push(p);mass+=p.mass;r=radius(mass);
    }
    return {eaten,mass,radius:r};
  }
  function complete(state){return state.eaten.length===TOTAL}
  function isClearable(items){
    let mass=0;
    for(const p of [...items].sort((a,b)=>a.need-b.need)){
      if(!canEat(p,radius(mass)))return false;mass+=p.mass;
    }
    return true;
  }
  return {W,H,KEY,VERSION,START,START_RADIUS,MAX_RADIUS,MOVE_SPEED,MAX_ROUND,TYPES,TOTAL,clamp,layout,massFor,radius,canEat,intersects,fresh,restore,next,camera,toWorld,steering,moveVector,collect,complete,isClearable};
});
