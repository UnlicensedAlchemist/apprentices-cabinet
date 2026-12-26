/* Shared deterministic layout and forgiving hole-growth rules for every world. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.InsatiableVoid=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  const BASE_W=1672,BASE_H=941,W=BASE_W*2,H=BASE_H*2,VERSION=2,MAX_ROUND=1000000;
  const START={x:836,y:500},START_RADIUS=27,MOVE_SPEED=285;
  // Actual black opening is approximately 70% of the artwork width and
  // 53% as deep as it is wide. The glowing illustrated rim is not edible space.
  const OPENING_RATIO=.53,ART_WIDTH_RATIO=.70;
  const GROWTH=[{mass:0,r:27},{mass:8,r:35},{mass:24,r:48},{mass:55,r:65},{mass:105,r:84},{mass:185,r:112},{mass:320,r:145},{mass:530,r:190},{mass:800,r:260}];
  const MAX_RADIUS=GROWTH.at(-1).r;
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
    underwater:{title:'Underwater Kingdom',names:['pearl','shell','starfish','sea-glass','spiral-shell','large-shell','jellyfish','coral','treasure','treasure-hoard','purple-coral','amphora'],hero:'treasure-hoard',icons:['shell','sea-glass','starfish'],palette:'#38898b',edge:'rgba(17,66,83,.30)',border:'rgba(50,127,133,.60)'},
    prehistoric:{title:'Prehistoric Valley',names:['amber','tooth','fern','ammonite','dino-egg','bone','large-fern','hatchling','fossil-rock','dinosaur','giant-fern','geode'],hero:'dinosaur',icons:['dino-egg','ammonite','amber'],palette:'#707d3b',edge:'rgba(44,56,22,.25)',border:'rgba(103,80,42,.50)'},
    dragon:{title:'Dragon Highlands',names:['ruby','coin','shard','scale','dragon-egg','crystals','golden-egg','baby-dragon','hoard','dragon','amethyst','statue'],hero:'dragon',icons:['dragon-egg','ruby','shard'],palette:'#494f70',edge:'rgba(27,26,52,.28)',border:'rgba(170,146,201,.56)'},
    rainbow:{title:'Rainbow Realm',names:['star','red-crystal','droplet','flower','blue-crystal','cloud','rainbow','cupcake','rainbow-box','unicorn','rainbow-crystals','castle'],hero:'unicorn',icons:['rainbow','droplet','red-crystal'],palette:'#9079ae',edge:'rgba(102,79,144,.22)',border:'rgba(162,117,181,.54)'}
  };
  // These are visual variants of existing space-world collectible slots,
  // not new progression tiers. All planets appear on both saved layout versions.
  const PLANETS=['mercury','venus','earth','mars','jupiter','saturn','uranus','neptune','pluto'];
  const SMALL_PLANETS=['mercury','venus','earth','mars','uranus','neptune','pluto'];
  const TAP_MODE_KEY='insatiableVoidTapModeV1';
  const PLANET_ASPECTS={mercury:235/240,venus:237/240,mars:237/240,uranus:236/240,neptune:236/240,pluto:237/240};
  const ASPECTS={"orchard":{"apple-tree":1.06587,"apple":0.99286,"basket":0.95625,"blueberry":1.03743,"crate":1.05921,"leaf":1.37634,"pear-tree":1.07101,"pear":0.80769,"plum":0.86891,"pumpkin":1.26792,"strawberry":0.86},"space":{"alien-egg":0.84804,"asteroid":1.04545,"blue-planet":0.985,"comet":1.37179,"galaxy":1.05603,"gas-giant":0.98283,"meteor":0.95495,"moon-pebble":1.17568,"moon":1.01794,"ringed-planet":1.46541,"star":1.03681,"ufo":1.23656},"prehistoric":{"amber":1.20468,"ammonite":1.06468,"bone":1.08612,"dino-egg":0.80717,"dinosaur":0.8893,"fern":0.90741,"fossil-rock":0.9955,"geode":1.03017,"giant-fern":1.01533,"hatchling":1.10599,"large-fern":1.14667,"tooth":0.86957},"dragon":{"amethyst":0.98374,"baby-dragon":1.10619,"coin":1.02927,"crystals":1.01402,"dragon-egg":0.83511,"dragon":1.18636,"golden-egg":0.78571,"hoard":1.04327,"ruby":1.0618,"scale":0.80476,"shard":0.66518,"statue":0.85075},"rainbow":{"blue-crystal":0.59504,"castle":0.879,"cloud":1.34463,"cupcake":0.73663,"droplet":0.69604,"flower":1.08571,"rainbow-box":1.0362,"rainbow-crystals":0.79924,"rainbow":1.54037,"red-crystal":0.58577,"star":1.03738,"unicorn":0.84946},"underwater":{"amphora":0.775,"treasure-hoard":1.05098,"large-shell":1.32941,"coral":0.98238,"jellyfish":0.75781,"pearl":1.02299,"purple-coral":0.97015,"sea-glass":0.98788,"shell":1.16043,"spiral-shell":1.05435,"starfish":1.07463,"treasure":1.0}};
  // Width and count are independent of art resolution; one giant uses an
  // existing approved hero illustration at a larger scale (no new art).
  const EXPANDED=[{w:23,count:64,mass:1},{w:29,count:66,mass:1},{w:43,count:52,mass:2},{w:65,count:42,mass:3},{w:89,count:32,mass:4},{w:101,count:28,mass:4},{w:144,count:22,mass:8},{w:166,count:14,mass:9},{w:207,count:8,mass:12},{w:268,count:5,mass:20},{w:285,count:4,mass:22}];
  function makeWorld(id='orchard'){
  if(!Object.hasOwn(WORLDS,id))id='orchard';
  const world=WORLDS[id],KEY=id==='orchard'?'insatiableVoidV1':'insatiableVoidV1:'+id;
  const orchardTypes=Object.keys(ORCHARD).filter(k=>k!=='portal');
  const types=world.names?Object.fromEntries(orchardTypes.map((k,i)=>[world.names[i],{...ORCHARD[k]}])):ORCHARD;
  if(world.names){
    // One additional collectible per new theme, with its count drawn from
    // the same growth tier. Portal slots stay in the historical generator
    // only to preserve deterministic placements and saved item IDs.
    types[world.names[10]].count-=1;
    types[world.names[11]]={...ORCHARD['pear-tree'],count:1};
    types.portal={...ORCHARD.portal};
  }
  const TYPES=types,LEGACY_TOTAL=Object.values(TYPES).reduce((a,t)=>a+t.count,0);
  const expanded=Object.fromEntries(orchardTypes.map((k,i)=>[world.names?world.names[i]:k,{...EXPANDED[i]}]));
  if(world.names){expanded[world.names[10]].count--;expanded[world.names[11]]={...EXPANDED[10],count:1};}
  expanded.portal={w:47,count:5,mass:6};
  const TOTAL=Object.values(expanded).reduce((a,t)=>a+t.count,0)+1;
  const starter=world.names?{leaf:world.names[0],blueberry:world.names[1],strawberry:world.names[2]}:{leaf:'leaf',blueberry:'blueberry',strawberry:'strawberry'};
  const background=id==='orchard'?'assets/orchard.webp':'assets/'+id+'/board.webp';
  // Keep the two former creature slots in their original order and with
  // their original physical proportions, mass, and IDs. Only their type
  // and illustration change: both are now inanimate, existing treasures.
  const artAliases=id==='underwater'?{'large-shell':'shell','treasure-hoard':'treasure'}:id==='space'?{earth:'blue-planet',saturn:'ringed-planet',jupiter:'gas-giant'}:{};
  const artName=type=>artAliases[type]||type;
  const artKey=p=>p.planet||p.type;
  const artKeys=[...new Set([...Object.keys(TYPES),...(id==='space'?PLANETS:[])])];
  const asset=type=>type==='portal'||id==='orchard'?'assets/'+type+'.webp':'assets/'+id+'/'+artName(type)+'.webp';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const validRound=n=>Number.isSafeInteger(n)&&n>=0&&n<MAX_ROUND?n:0;
  function rng(seed){let t=(seed+1)>>>0;return ()=>{t=(Math.imul(t,1664525)+1013904223)>>>0;return t/4294967296}}
  const overlap=(a,b,pad)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+pad&&Math.abs(a.y-b.y)<(a.h+b.h)/2+pad;
  function legacyLayout(round=0){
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
        const minX=t.w/2+29,maxX=BASE_W-minX,minY=t.h/2+111,maxY=BASE_H-t.h/2-27;
        let chosen=null;
        const fits=(x,y,pad)=>{
          const q={x,y,w:t.w,h:t.h};
          if(Math.hypot(x-START.x,y-START.y)<(t.need>41?220:72)+Math.min(t.w,t.h)/2)return false;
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
  function boardSize(state){return state?.layoutVersion===1?{w:BASE_W,h:BASE_H}:{w:W,h:H}}
  function itemTotal(state){return state?.layoutVersion===1?LEGACY_TOTAL:TOTAL}
  function dimensions(p){
    const ratio=p.type==='portal'?337/213:ASPECTS[id][p.type];
    const w=Math.min(p.w,p.h*ratio);return {w,h:w/ratio};
  }
  // The reused illustrations keep their natural proportions. Their width
  // remains exactly the physical slot width so swallowing fit is unchanged.
  function artDimensions(p){
    const size=dimensions(p),name=artName(artKey(p));
    return name===p.type?size:{w:size.w,h:size.w/(ASPECTS[id][name]||PLANET_ASPECTS[name])};
  }
  // The apparent width and projected ground footprint govern fit. Tall
  // objects can rotate into the void; they do not need to fit upright.
  function footprint(p){
    const {w,h}=dimensions(p);
    return {w:w/2,depth:Math.min(w*OPENING_RATIO/2,h*.32)};
  }
  function requiredRadius(p){const f=footprint(p);return Math.max(f.w,f.depth/OPENING_RATIO)*1.025}
  function ground(p){return {x:p.x,y:p.y+(p.type==='portal'?0:dimensions(p).h*.18)}}
  // Retire stationary holes without changing IDs, positions, item counts
  // or earned growth. The original generator still reserves those slots,
  // so an existing save never loses progress or rearranges other objects.
  function withoutStationaryHoles(items){
    return items.map(p=>{
      if(p.type!=='portal')return p;
      const replacement={...p,type:starter.strawberry};
      return {...replacement,need:requiredRadius(replacement)};
    });
  }
  function planetVariants(items){
    if(id!=='space')return items;
    let small=0;
    // Leave every original slot's coordinates, physical footprint, ID, mass,
    // and ordering intact. The former blue planets get a stable mix of
    // seven smaller world illustrations; Saturn and Jupiter retain their art.
    return items.map(p=>{
      const planet=p.type==='blue-planet'?SMALL_PLANETS[small++%SMALL_PLANETS.length]:
        p.type==='ringed-planet'?'saturn':p.type==='gas-giant'?'jupiter':null;
      return planet?{...p,planet}:p;
    });
  }
  function layout(round=0,layoutVersion=2){
    if(layoutVersion===1)return planetVariants(withoutStationaryHoles(legacyLayout(round)));
    round=validRound(round);
    const rand=rng(round*337+91371+Object.keys(WORLDS).indexOf(id)*131071),items=[];
    const remaining=Object.fromEntries(Object.entries(expanded).map(([k,v])=>[k,v.count]));
    const spec=(type,giant=false)=>{
      const t=expanded[type],w=giant?486:t.w,ratio=type==='portal'?337/213:ASPECTS[id][type];
      return {type,w,h:w/ratio,mass:giant?78:t.mass,giant};
    };
    const add=(type,x,y,giant=false)=>{
      const p={id:items.length,...spec(type,giant),x,y};p.need=requiredRadius(p);items.push(p);if(!giant)remaining[type]--;
    };
    // Starter ribbon and a handful of little objects close to the player.
    add(starter.blueberry,739,498);add(starter.strawberry,910,415);add(starter.blueberry,837,399);
    add(starter.strawberry,955,547);add(starter.leaf,760,606);add(starter.leaf,845,616);
    add(starter.blueberry,940,621);add(starter.strawberry,710,416);
    // The oversized finale is placed first, well away from the starter.
    add(world.hero,Math.round(W*.78),Math.round(H*.70),true);
    const names=Object.keys(expanded).sort((a,b)=>spec(b).w*spec(b).h-spec(a).w*spec(a).h);
    for(const type of names){
      const t=spec(type),minX=t.w/2+24,maxX=W-minX,minY=t.h/2+85,maxY=H-t.h/2-24;
      // Small objects occur in dense, sweeping patches rather than evenly
      // scattered crumbs. Patch centers are seeded and vary each round.
      const clustered=t.w<=65&&type!=='portal',centers=clustered?Array.from({length:Math.ceil(remaining[type]/22)},(_,i)=>({
        x:i===0?START.x+(rand()-.5)*480:minX+rand()*(maxX-minX),
        y:i===0?START.y+(rand()-.5)*360:minY+rand()*(maxY-minY)
      })):[];
      let placed=0;
      while(remaining[type]>0){
        const center=centers[Math.min(centers.length-1,Math.floor(placed/22))];
        const fits=(x,y,pad)=>{
          if(x<minX||x>maxX||y<minY||y>maxY)return false;
          if(Math.hypot(x-START.x,y-START.y)<(t.w>50?240:49)+Math.min(t.w,t.h)/2)return false;
          return !items.some(o=>overlap({x,y,w:t.w,h:t.h},o,pad));
        };
        let chosen=null;
        for(let k=0;k<900&&!chosen;k++){
          const clusteredAttempt=center&&k<600,reach=110+k*.30;
          const x=Math.round(clusteredAttempt?center.x+(rand()-.5)*reach*2:minX+rand()*(maxX-minX));
          const y=Math.round(clusteredAttempt?center.y+(rand()-.5)*reach*2:minY+rand()*(maxY-minY));
          if(fits(x,y,clustered?5:14))chosen={x,y};
        }
        if(!chosen)for(let y=Math.ceil(minY);y<=maxY&&!chosen;y+=9)for(let x=Math.ceil(minX);x<=maxX&&!chosen;x+=9)if(fits(x,y,3))chosen={x,y};
        if(!chosen)throw Error(world.title+' could not fit '+type);
        add(type,chosen.x,chosen.y);placed++;
      }
    }
    return planetVariants(withoutStationaryHoles(items));
  }
  function massFor(items,eaten){const ids=new Set(eaten);return items.reduce((n,p)=>n+(ids.has(p.id)?p.mass:0),0)}
  function growth(mass){let i=0;while(i+1<GROWTH.length&&mass>=GROWTH[i+1].mass)i++;const current=GROWTH[i],next=GROWTH[i+1];return {level:i+1,radius:current.r,progress:next?clamp((mass-current.mass)/(next.mass-current.mass),0,1):1,nextMass:next?.mass??null}}
  function radius(mass){return growth(mass).radius}
  function canEat(p,r){return r+.01>=requiredRadius(p)}
  function distance(x,y,p){const g=ground(p);return Math.hypot(g.x-x,(g.y-y)/OPENING_RATIO)}
  function intersects(x,y,p,r){return distance(x,y,p)<=r+requiredRadius(p)*.35}
  function zoomFactor(r=START_RADIUS){return 1+clamp((r-START_RADIUS)/(MAX_RADIUS-START_RADIUS),0,1)*1.05}
  function fresh(round=0,muted=false,layoutVersion=2){return {version:VERSION,layoutVersion,round:validRound(round),x:START.x,y:START.y,eaten:[],muted:muted===true}}
  function restore(input){
    let obj;try{obj=typeof input==='string'?JSON.parse(input):input}catch{}
    if(!obj||![1,VERSION].includes(obj.version))return fresh(obj?.round,obj?.muted);
    // Legacy in-progress rounds retain exact saved item IDs and boundaries.
    // Restart or Next starts the larger board without discarding old saves.
    const legacy=obj.version===1||obj.layoutVersion===1;
    const s=fresh(obj.round,obj.muted,legacy?1:2),items=layout(s.round,s.layoutVersion),valid=new Set(items.map(o=>o.id));
    s.eaten=[...new Set(Array.isArray(obj.eaten)?obj.eaten.filter(id=>valid.has(id)):[])];
    const bounds=boardSize(s);
    if(Number.isFinite(obj.x))s.x=clamp(obj.x,0,bounds.w);
    if(Number.isFinite(obj.y))s.y=clamp(obj.y,0,bounds.h);
    return s;
  }
  function next(state){return fresh((state.round+1)%MAX_ROUND,state.muted)}
  function camera(vw,vh,x,y,thumbHeight=0,r=START_RADIUS){
    vw=Math.max(1,vw);vh=Math.max(1,vh);
    const touchHeight=clamp(thumbHeight,0,vh*.35),playableHeight=vh-touchHeight;
    // Enlarge the touch target without zooming out and cancelling the
    // intended increase in apparent movement speed. Center above the actual
    // touch area, but retain the earlier zoom reference.
    const previousThumbHeight=Math.min(vh*.35,vw>vh&&vh<=520?clamp(vh*.20,72,90):clamp(vh*.17,94,136));
    const zoomHeight=vh-Math.min(touchHeight,previousThumbHeight);
    const scale=Math.max(vw/(BASE_W*.84),zoomHeight/(BASE_H*.89))/zoomFactor(r),width=vw/scale,height=vh/scale;
    return {scale,x:x-width/2,y:y-playableHeight/(2*scale),width,height};
  }
  function toWorld(view,x,y){return {x:view.x+x/view.scale,y:view.y+y/view.scale}}
  function steering(dx,dy,range=44){
    const distance=Math.hypot(dx,dy),dead=5;
    if(distance<=dead)return {x:0,y:0};
    const strength=clamp((distance-dead)/(Math.max(range,dead+1)-dead),0,1);
    return {x:dx/distance*strength,y:dy/distance*strength};
  }
  function moveVector(state,vector,dt,r=START_RADIUS){
    const length=Math.hypot(vector.x,vector.y);
    if(!Number.isFinite(length)||!length||!Number.isFinite(dt))return false;
    const travel=MOVE_SPEED*zoomFactor(r)*Math.max(0,Math.min(dt,.075))/Math.max(1,length);
    const oldX=state.x,oldY=state.y;
    const bounds=boardSize(state);
    state.x=clamp(state.x+vector.x*travel,0,bounds.w);
    state.y=clamp(state.y+vector.y*travel,0,bounds.h);
    return oldX!==state.x||oldY!==state.y;
  }
  // Tap-to-collect hit-tests the actual visible sprite, not just its ground
  // pivot. Reverse draw order gives foreground items priority; a small
  // screen-scaled tolerance makes tapping tiny items forgiving.
  function tapTarget(items,eaten,x,y,tolerance=0){
    let nearest=null,best=Infinity;
    for(let i=items.length-1;i>=0;i--){
      const p=items[i];if(eaten.has(p.id))continue;
      const g=ground(p),{w,h}=artDimensions(p);
      const left=g.x-w/2,right=g.x+w/2,top=g.y-h*.68,bottom=g.y+h*.32;
      if(x>=left&&x<=right&&y>=top&&y<=bottom)return {id:p.id,x:g.x,y:g.y};
      const d=Math.hypot(x-clamp(x,left,right),y-clamp(y,top,bottom));
      if(d<=tolerance&&d<best){best=d;nearest={id:p.id,x:g.x,y:g.y}}
    }
    return nearest||{id:null,x,y};
  }
  // Same movement speed as drag mode and no overshoot, even at the largest
  // zoom or when the render frame rate changes.
  function moveToward(state,target,dt,r=START_RADIUS){
    const bounds=boardSize(state),x=clamp(target.x,0,bounds.w),y=clamp(target.y,0,bounds.h);
    const dx=x-state.x,dy=y-state.y,d=Math.hypot(dx,dy),max=MOVE_SPEED*zoomFactor(r)*clamp(dt,0,.075);
    if(d<1e-6)return true;
    if(max<=0)return false;
    const step=Math.min(1,d/max);
    moveVector(state,{x:dx/d*step,y:dy/d*step},dt,r);
    return Math.hypot(x-state.x,y-state.y)<1e-5;
  }
  // Each item enters a reversible rim contact, then a committed tipping
  // and dropping animation. Completion and growth occur only after descent.
  function advanceAbsorption(state,items,eatenSet,mass,active,dt,r=radius(mass),reduced=false){
    const eaten=[],step=clamp(dt,0,.075);
    for(const p of items){
      if(eatenSet.has(p.id))continue;
      const d=distance(state.x,state.y,p),need=requiredRadius(p),fits=canEat(p,r),near=d<=r+need*.35;
      let a=active.get(p.id);
      if(a?.committed){
        a.time+=step;
        if(a.time>=a.duration){
          active.delete(p.id);eatenSet.add(p.id);state.eaten.push(p.id);eaten.push(p);mass+=p.mass;
        }
        continue;
      }
      if(!near){if(a){a.tilt=Math.max(0,a.tilt-step*7);if(a.tilt===0)active.delete(p.id)}continue}
      if(!a){const g=ground(p);a={p,tilt:0,contactTime:0,sign:state.x>=g.x?1:-1,committed:false};active.set(p.id,a)}
      a.contactTime+=step;
      // An oversized item rocks briefly, then settles without shrinking.
      a.tilt=fits?clamp(a.tilt+step*5,0,.40):Math.max(0,.16*Math.sin(a.contactTime*9)*Math.exp(-a.contactTime*2.5));
      // Touching the rim is not enough; the object must reach the opening.
      if(fits&&d<=r-need*.18){
        a.committed=true;a.time=0;
        a.duration=reduced?.12:clamp(.20+need/r*.28+need*.0013,.24,.80);
        const g=ground(p);a.offsetX=g.x-state.x;a.offsetY=g.y-state.y;
      }
    }
    return {eaten,mass,radius:radius(mass)};
  }
  function absorptionPose(a,state,r,reduced=false){
    const p=a.p,g=ground(p),size=dimensions(p);
    if(!a.committed)return {x:g.x,y:g.y,scale:1,angle:reduced?0:a.sign*a.tilt,inside:false};
    const t=clamp(a.time/a.duration,0,1),tip=clamp(t/.46,0,1),fall=clamp((t-.46)/.54,0,1);
    const ease=tip*tip*(3-2*tip),lean=clamp(size.h/size.w,.65,1.55);
    // Keep the pivot near the rim, then turn into the hole and recede.
    return {x:state.x+a.offsetX*(1-ease)*(1-fall),y:state.y+a.offsetY*(1-ease)*(1-fall)+r*OPENING_RATIO*.16*fall,scale:Math.max(.015,1-fall*fall),angle:reduced?0:a.sign*(a.tilt+(lean*.74-a.tilt)*ease),inside:fall>0};
  }
  function complete(state){return state.eaten.length===itemTotal(state)}
  function isClearable(items){
    let mass=0;
    for(const p of [...items].sort((a,b)=>requiredRadius(a)-requiredRadius(b))){
      if(!canEat(p,radius(mass)))return false;mass+=p.mass;
    }
    return true;
  }
  return {id,world,WORLDS,forWorld:makeWorld,background,asset,artKey,artKeys,PLANETS,TAP_MODE_KEY,W,H,BASE_W,BASE_H,OPENING_RATIO,ART_WIDTH_RATIO,KEY,VERSION,START,START_RADIUS,MAX_RADIUS,MOVE_SPEED,MAX_ROUND,TYPES,TOTAL,LEGACY_TOTAL,GROWTH,clamp,layout,legacyLayout,boardSize,itemTotal,dimensions,artDimensions,ground,requiredRadius,massFor,growth,radius,canEat,intersects,fresh,restore,next,camera,toWorld,steering,moveVector,tapTarget,moveToward,advanceAbsorption,absorptionPose,complete,isClearable};
  }
  return makeWorld();
});
