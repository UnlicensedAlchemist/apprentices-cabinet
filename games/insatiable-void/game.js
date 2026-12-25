/* Shared deterministic layout and forgiving hole-growth rules for every world. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.InsatiableVoid=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  const W=1672,H=941,VERSION=1,MAX_ROUND=1000000;
  const START={x:836,y:500},START_RADIUS=41,MAX_RADIUS=170,MOVE_SPEED=260;
  // Visual sprite width/height, minimum hole radius and growth value.
  // The orchard decor is not part of this list; everything listed is edible.
  const ORCHARD={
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
  // World-specific art and type names share the tested orchard's size ladder.
  // The orchard retains its original seed, IDs, save key and exact layouts.
  const WORLDS={
    orchard:{title:'Enchanted Orchard',names:null,hero:'apple-tree',icons:['strawberry','blueberry','plum'],palette:'#526a38',edge:'rgba(47,65,30,.22)',border:'rgba(99,80,37,.48)'},
    space:{title:'Cosmic Playground',names:['star','moon-pebble','comet','asteroid','ringed-planet','blue-planet','alien-egg','moon','ufo','gas-giant','galaxy','meteor'],hero:'gas-giant',icons:['star','ringed-planet','comet'],palette:'#273359',edge:'rgba(10,16,47,.32)',border:'rgba(199,167,241,.52)'},
    underwater:{title:'Underwater Kingdom',names:['pearl','shell','starfish','sea-glass','spiral-shell','baby-axolotl','jellyfish','coral','treasure','axolotl','purple-coral','amphora'],hero:'axolotl',icons:['shell','baby-axolotl','starfish'],palette:'#38898b',edge:'rgba(17,66,83,.30)',border:'rgba(50,127,133,.60)'},
    prehistoric:{title:'Prehistoric Valley',names:['amber','tooth','fern','ammonite','dino-egg','bone','large-fern','hatchling','fossil-rock','dinosaur','giant-fern','geode'],hero:'dinosaur',icons:['dino-egg','ammonite','amber'],palette:'#707d3b',edge:'rgba(44,56,22,.25)',border:'rgba(103,80,42,.50)'},
    dragon:{title:'Dragon Highlands',names:['ruby','coin','shard','scale','dragon-egg','crystals','golden-egg','baby-dragon','hoard','dragon','amethyst','statue'],hero:'dragon',icons:['dragon-egg','ruby','shard'],palette:'#494f70',edge:'rgba(27,26,52,.28)',border:'rgba(170,146,201,.56)'},
    rainbow:{title:'Rainbow Realm',names:['star','red-crystal','droplet','flower','blue-crystal','cloud','rainbow','cupcake','rainbow-box','unicorn','rainbow-crystals','castle'],hero:'unicorn',icons:['rainbow','droplet','red-crystal'],palette:'#9079ae',edge:'rgba(102,79,144,.22)',border:'rgba(162,117,181,.54)'}
  };
  function makeWorld(id='orchard'){
  if(!Object.hasOwn(WORLDS,id))id='orchard';
  const world=WORLDS[id],KEY=id==='orchard'?'insatiableVoidV1':'insatiableVoidV1:'+id;
  const orchardTypes=Object.keys(ORCHARD).filter(k=>k!=='portal');
  const types=world.names?Object.fromEntries(orchardTypes.map((k,i)=>[world.names[i],{...ORCHARD[k]}])):ORCHARD;
  if(world.names){
    // One additional collectible per new theme, with its count drawn from
    // the same growth tier. Edible miniature portals remain in every world.
    types[world.names[10]].count-=1;
    types[world.names[11]]={...ORCHARD['pear-tree'],count:1};
    types.portal={...ORCHARD.portal};
  }
  const TYPES=types,TOTAL=Object.values(TYPES).reduce((a,t)=>a+t.count,0);
  const starter=world.names?{leaf:world.names[0],blueberry:world.names[1],strawberry:world.names[2]}:{leaf:'leaf',blueberry:'blueberry',strawberry:'strawberry'};
  const background=id==='orchard'?'assets/orchard.webp':'assets/'+id+'/board.webp';
  const asset=type=>type==='portal'||id==='orchard'?'assets/'+type+'.webp':'assets/'+id+'/'+type+'.webp';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const validRound=n=>Number.isSafeInteger(n)&&n>=0&&n<MAX_ROUND?n:0;
  function rng(seed){let t=(seed+1)>>>0;return ()=>{t=(Math.imul(t,1664525)+1013904223)>>>0;return t/4294967296}}
  const overlap=(a,b,pad)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+pad&&Math.abs(a.y-b.y)<(a.h+b.h)/2+pad;
  function layout(round=0){
    round=validRound(round);const rand=rng(round*337+1847+Object.keys(WORLDS).indexOf(id)*131071),items=[],remaining=Object.fromEntries(Object.entries(TYPES).map(([name,t])=>[name,t.count]));
    const add=(type,x,y)=>{const t=TYPES[type];items.push({id:items.length,type,x,y,w:t.w,h:t.h,need:t.need,mass:t.mass});remaining[type]--};
    // An inviting ring of small food immediately around the starting portal.
    add(starter.blueberry,739,498);add(starter.strawberry,910,415);add(starter.blueberry,837,399);
    add(starter.strawberry,955,547);add(starter.leaf,760,606);add(starter.leaf,845,616);
    add(starter.blueberry,940,621);add(starter.strawberry,710,416);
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
        if(!chosen)throw Error(world.title+' could not fit '+type);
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
  function camera(vw,vh,x,y,thumbHeight=0){
    // Render the entire viewport, including beneath the invisible thumb
    // area. Preserve the previous zoom and center of the unobscured area
    // so the active portal never drifts into the player's thumb.
    vw=Math.max(1,vw);vh=Math.max(1,vh);
    const playableHeight=vh-clamp(thumbHeight,0,vh*.35);
    const scale=Math.max(vw/(W*.84),playableHeight/(H*.89)),width=vw/scale,height=vh/scale;
    return {scale,x:x-width/2,y:y-playableHeight/(2*scale),width,height};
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
  return {id,world,WORLDS,forWorld:makeWorld,background,asset,W,H,KEY,VERSION,START,START_RADIUS,MAX_RADIUS,MOVE_SPEED,MAX_ROUND,TYPES,TOTAL,clamp,layout,massFor,radius,canEat,intersects,fresh,restore,next,camera,toWorld,steering,moveVector,collect,complete,isClearable};
  }
  return makeWorld();
});
