/* Pure puzzle and viewport logic; available to both the browser and Node tests. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WanderingEyes=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  const WIDTH=1672,HEIGHT=941,COUNT=12,HARD_COUNT=24,KEY='wanderingEyesV1';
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
  // The original shop remains scene zero. Each additional background has its
  // own three separately authored groups of twelve hiding positions.
  const SCENES=[
    {id:'curiosity-shop',title:'The Curiosity Shop',alt:'Magical curiosity shop filled with books, plants, treasures and furniture',spots:SPOTS},
    {id:'enchanted-conservatory',title:'The Enchanted Conservatory',alt:'Sunlit conservatory filled with plants, terrariums, flowers and gardening tools',spots:[
      [148,195,31],[371,303,36],[582,454,33],[885,348,35],
      [1129,366,34],[1450,288,30],[1588,534,39],[1180,646,34],
      [928,567,36],[683,796,39],[295,643,39],[142,871,42],
      [247,285,34],[438,303,31],[335,391,34],[479,462,36],
      [743,435,33],[1050,380,31],[1290,274,32],[1504,509,39],
      [1418,774,42],[1104,697,38],[818,558,33],[520,708,42],
      [107,288,32],[176,590,39],[428,576,37],[633,437,31],
      [983,553,35],[1175,432,34],[1589,375,34],[1397,576,37],
      [1291,827,40],[872,824,40],[482,858,42],[255,748,38]
    ]},
    {id:'witch-kitchen',title:'The Witch’s Kitchen',alt:'Warm magical kitchen with copper pots, herbs, pies and baskets of vegetables',spots:[
      [181,145,34],[553,180,32],[689,316,32],[807,333,33],
      [1169,386,34],[1421,428,35],[1576,338,30],[1461,647,43],
      [1074,749,39],[747,768,44],[362,749,41],[110,647,41],
      [345,151,32],[501,281,30],[741,393,35],[1022,418,32],
      [1188,487,37],[1578,424,35],[1621,765,45],[1326,660,37],
      [972,678,38],[614,520,34],[499,576,36],[210,700,43],
      [171,465,35],[413,485,32],[653,404,33],[818,485,34],
      [1118,351,31],[1522,176,31],[1556,572,36],[1372,815,42],
      [1163,763,38],[848,788,36],[559,696,37],[285,813,41]
    ]},
    {id:'midnight-library',title:'The Midnight Library',alt:'Twilight library with towers of books, spiral stairs, lamps, globes and a sleeping cat',spots:[
      [157,230,31],[558,342,31],[751,395,31],[1010,142,30],
      [1433,133,31],[1577,467,36],[1340,702,39],[1166,700,39],
      [856,646,38],[356,650,37],[175,817,43],[645,604,35],
      [84,267,31],[209,451,32],[478,504,35],[647,435,31],
      [931,442,33],[1224,410,32],[1305,456,33],[1620,647,38],
      [1501,793,41],[993,846,42],[784,777,40],[400,839,43],
      [165,506,35],[284,610,36],[559,623,36],[738,316,29],
      [939,343,30],[1247,122,30],[1470,185,31],[1520,516,34],
      [1419,747,39],[1044,658,35],[810,604,35],[351,794,39]
    ]},
    {id:'mermaid-grotto',title:'The Mermaid’s Treasure Grotto',alt:'Turquoise treasure grotto with seashells, coral, shipwreck treasures and a pink axolotl',spots:[
      [158,274,33],[311,188,31],[496,422,38],[731,477,35],
      [1127,315,34],[1464,320,36],[1596,119,31],[1438,548,36],
      [1197,730,39],[916,865,42],[474,862,42],[156,676,42],
      [266,411,33],[399,450,34],[626,550,39],[817,342,33],
      [1032,568,34],[1287,512,36],[1446,382,37],[1563,648,39],
      [1322,836,42],[746,715,42],[323,676,39],[73,569,34],
      [104,278,30],[350,296,33],[524,466,32],[686,624,40],
      [874,487,33],[1195,248,31],[1373,521,34],[1569,846,42],
      [1127,863,40],[1011,752,37],[570,823,41],[223,895,40]
    ]},
    {id:'mushroom-market',title:'The Mushroom Market',alt:'Woodland market village with mushroom houses, stalls, a bridge, blossoms and baskets of produce',spots:[
      [171,437,32],[388,552,36],[553,392,32],[756,365,28],
      [916,356,31],[1125,417,32],[1511,391,32],[1603,661,42],
      [1404,827,45],[1112,708,39],[710,652,39],[218,751,41],
      [93,558,36],[290,554,36],[456,638,37],[621,495,30],
      [821,439,32],[1097,481,35],[1270,502,36],[1498,513,35],
      [1547,710,41],[1178,806,42],[841,764,38],[351,827,42],
      [230,383,32],[191,583,34],[465,441,30],[563,511,34],
      [726,331,28],[1014,548,34],[1218,416,32],[1433,470,34],
      [1511,802,42],[1079,687,37],[657,831,37],[99,815,43]
    ]}
  ].map((scene,index)=>({...scene,asset:'assets/'+scene.id+'.webp',
    spots:index===0?scene.spots:scene.spots.map(([x,y,size],i)=>({id:index*36+i,x,y,size}))}));
  const VERSION=2,MAX_ROUNDS=6000000;
  function random(seed){
    let t=(seed+1)>>>0;
    return ()=>{t=(Math.imul(t,1664525)+1013904223)>>>0;return t/4294967296;};
  }
  function validRound(round){return Number.isSafeInteger(round)&&round>=0&&round<MAX_ROUNDS?round:0;}
  function sceneFor(round=0){return SCENES[validRound(round)%SCENES.length];}
  function countFor(mode){return mode==='hard'?HARD_COUNT:COUNT;}
  function layout(round=0,mode='normal'){
    round=validRound(round);
    const scene=sceneFor(round),visit=Math.floor(round/SCENES.length);
    if(mode==='hard'){
      // Rotate the original, hand-authored hiding positions; maintain a
      // comfortable minimum separation despite the smaller visible eyes.
      const rng=random(round+91337),ordered=scene.spots.slice();
      for(let i=ordered.length-1;i>0;i--){
        const j=Math.floor(rng()*(i+1));[ordered[i],ordered[j]]=[ordered[j],ordered[i]];
      }
      const chosen=[];
      for(const spot of ordered){
        if(chosen.every(other=>Math.hypot(spot.x-other.x,spot.y-other.y)>=48))chosen.push(spot);
        if(chosen.length===HARD_COUNT)break;
      }
      if(chosen.length<HARD_COUNT)return layout(round%SCENES.length,'hard');
      return chosen.map(spot=>({...spot,size:Math.round(spot.size*.68),color:Math.floor(rng()*6)}));
    }
    const start=(visit%3)*COUNT;
    // Shop colors and hiding group match the original save exactly on migration.
    if(scene===SCENES[0]&&visit===0){
      const colors=[0,2,1,3,1,0,2,3,3,2,4,1];
      return scene.spots.slice(0,COUNT).map((spot,i)=>({...spot,color:colors[i]}));
    }
    const rng=random(scene===SCENES[0]?visit:round+101);
    return scene.spots.slice(start,start+COUNT).map(spot=>({...spot,color:Math.floor(rng()*6)}));
  }
  function restore(value,mode='normal'){
    let obj;
    try{obj=typeof value==='string'?JSON.parse(value):value;}catch{}
    // Version 1 was shop-only. Convert its round to the matching shop visit,
    // preserving the exact eye locations, iris colors and collected targets.
    const oldRound=Number.isSafeInteger(obj?.round)&&obj.round>=0?obj.round:0;
    const round=validRound(obj?.version===VERSION?oldRound:oldRound<1000000?oldRound*SCENES.length:0);
    const valid=new Set(layout(round,mode).map(e=>e.id));
    return {version:VERSION,round,found:[...new Set(Array.isArray(obj?.found)?obj.found.filter(id=>valid.has(id)):[])]};
  }
  // The Cabinet still resets the original storage key. Store both modes there
  // and migrate the old single-mode save without touching normal progress.
  function restoreProgress(value){
    let obj;try{obj=typeof value==='string'?JSON.parse(value):value}catch{}
    if(obj?.progressVersion===1)return {progressVersion:1,mode:obj.mode==='hard'?'hard':'normal',normal:restore(obj.normal),hard:restore(obj.hard,'hard')};
    return {progressVersion:1,mode:'normal',normal:restore(obj),hard:startState()};
  }
  function collect(state,id,mode='normal'){
    if(!layout(state.round,mode).some(e=>e.id===id)||state.found.includes(id))return state;
    return {version:VERSION,round:state.round,found:[...state.found,id]};
  }
  function nextRound(round){return (validRound(round)+1)%MAX_ROUNDS;}
  function startState(round=0){return {version:VERSION,round:validRound(round),found:[]};}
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
  return {WIDTH,HEIGHT,COUNT,HARD_COUNT,countFor,KEY,SPOTS,SCENES,VERSION,MAX_ROUNDS,sceneFor,layout,restore,restoreProgress,collect,nextRound,startState,fit,clampView,initialView,zoomAt,focusSpot,nearest};
});
