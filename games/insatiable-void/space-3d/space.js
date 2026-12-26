/* Cosmic Playground: original low-poly planet and spacecraft models.
   Geometry uses normalized radius / height, matching the shared physics. */
(()=>{"use strict";
const TAU=Math.PI*2;
const palette={
 sun:[249,171,54],sunDark:[240,144,49],sunLight:[255,200,83],
 gold:[247,202,79],starLight:[255,232,149],rose:[236,138,177],
 stone:[160,168,193],stoneDark:[102,113,146],ice:[133,202,235],iceLight:[211,238,255],
 meteor:[170,110,93],meteorDark:[119,82,97],silver:[213,223,238],steel:[126,145,178],
 blue:[81,134,213],panel:[66,91,173],panelLight:[111,169,230],red:[227,99,99],white:[246,236,215],
 purple:[184,122,215],purpleDark:[110,72,160],turquoise:[79,193,185],teal:[39,134,144],
 mercury:[165,158,166],mercuryDark:[123,120,136],venus:[236,187,116],venusLight:[250,215,148],
 earth:[72,140,222],continent:[96,181,119],continentDark:[68,148,114],cloud:[224,238,248],
 mars:[211,112,77],marsDark:[174,77,62],marsLight:[232,151,104],
 jupiter:[205,152,113],jupiterCream:[244,218,180],jupiterDark:[169,109,88],jupiterSpot:[196,83,66],
 saturn:[226,191,133],saturnLight:[247,221,170],saturnDark:[189,144,99],ring:[235,214,167],ringDark:[159,130,113],
 uranus:[139,219,219],uranusLight:[186,239,228],neptune:[73,110,210],neptuneLight:[126,166,241],
 pluto:[190,159,146],plutoLight:[239,217,189],plutoDark:[146,112,119]
};
function lathe(rings,sides=10,colors=[],offset=0,rib=0){
 const verts=[],faces=[];
 for(const [y,r] of rings)for(let i=0;i<sides;i++){
   const a=TAU*i/sides+offset,rr=r*(1-rib*(i%2));verts.push([Math.cos(a)*rr,y,Math.sin(a)*rr]);
 }
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<sides;i++){
  const a=j*sides+i,b=j*sides+(i+1)%sides;
  faces.push({ids:[a,b,b+sides,a+sides],color:colors[j]||"base",tone:1+((i*7+j*11)%5-2)*.024});
 }
 faces.push({ids:Array.from({length:sides},(_,i)=>sides*(rings.length-1)+i),color:colors.at(-1)||"base",tone:1.06});
 faces.push({ids:Array.from({length:sides},(_,i)=>sides-1-i),color:colors[0]||"base",tone:.8});
 return {verts,faces};
}
// Local component centers preserve outward normals when the object tumbles.
function parts(...components){
 const verts=[],faces=[];
 for(const {shape,shift=[0,0,0],size=[1,1,1],yaw=0,roll=0,color} of components){
  const start=verts.length,cy=Math.cos(yaw),sy=Math.sin(yaw),cr=Math.cos(roll),sr=Math.sin(roll);
  const transform=([x,y,z])=>{
    x*=size[0];y*=size[1];z*=size[2];const X=x*cy-z*sy,Z=x*sy+z*cy;
    return [shift[0]+X*cr-y*sr,shift[1]+X*sr+y*cr,shift[2]+Z];
  };
  for(const v of shape.verts)verts.push(transform(v));
  for(const f of shape.faces)faces.push({...f,ids:f.ids.map(i=>i+start),center:transform(f.center||[0,0,0]),color:color||f.color});
 }
 return {verts,faces};
}
const box=lathe([[-.5,1],[.5,1]],4,[],Math.PI/4);
const sphereRings=[[-.5,.035],[-.44,.475],[-.30,.80],[-.12,.97],[.12,.97],[.30,.80],[.44,.475],[.5,.035]];
function globe(colors,sides=12,patches=[]){
 const m=lathe(sphereRings,sides,colors);
 for(const [j,i,color] of patches){if(j>=0&&j<7)m.faces[j*sides+(i+sides)%sides].color=color;}
 return m;
}
// Ring geometry is truly annular, leaving visible gaps between the bands.
// The two surfaces face opposite ways and use local centers just below/above
// the plane so compound normals remain stable while the mesh is tipped.
function ring(inner,outer,color,sides=20,y=0){
 const verts=[],faces=[];
 for(const r of [inner,outer])for(let i=0;i<sides;i++){let a=i*TAU/sides;verts.push([Math.cos(a)*r,y,Math.sin(a)*r]);}
 for(let i=0;i<sides;i++){
  const n=(i+1)%sides,ids=[i,n,n+sides,i+sides];
  faces.push({ids,color,center:[0,y-.01,0],tone:1},{ids:[...ids].reverse(),color,center:[0,y+.01,0],tone:.82});
 }
 return {verts,faces};
}
const silverBall=globe(["steel","silver","silver","silver","silver","white","white"],8);
const star=lathe([[-.5,.76],[-.25,1],[.25,1],[.5,.76]],10,["gold","gold","starLight","starLight"],Math.PI/10,.48);
const meteor=lathe([[-.5,.22],[-.34,.77],[-.07,1],[.20,.83],[.5,.37]],7,["meteorDark","meteor","meteor","meteor"],.2,.13);
const moon=globe(["stone","stone","stone","stone","stone","stone","iceLight"],8,[[2,0,"stoneDark"],[3,3,"stoneDark"],[4,5,"stoneDark"],[5,1,"stoneDark"]]);
const badge=parts({shape:lathe([[-.5,.85],[-.30,1],[.30,1],[.5,.85]],12,["gold","gold","gold","gold"])},{shape:star,shift:[0,.40,0],size:[.55,.14,.55],color:"starLight"});
const comet=parts({shape:lathe([[-.5,.28],[-.22,.59],[.12,1],[.5,.32]],7,["ice","iceLight","ice"],0,.11),shift:[-.27,0,0],size:[.65,.86,.65]},
 {shape:lathe([[-.5,.28],[.5,1]],6,["iceLight","ice"]),shift:[.38,.03,0],size:[.38,.7,.35],roll:Math.PI/2,color:"ice"});
const satellite=parts({shape:box,size:[.66,.7,.66],color:"silver"},
 {shape:box,shift:[-.60,0,0],size:[.47,.18,.63],color:"panel"},
 {shape:box,shift:[.60,0,0],size:[.47,.18,.63],color:"panelLight"},
 {shape:box,shift:[-.60,.11,0],size:[.35,.08,.11],color:"silver"},
 {shape:box,shift:[.60,.11,0],size:[.35,.08,.11],color:"silver"},
 {shape:lathe([[-.5,.2],[.5,1]],8,["steel","white"]),shift:[0,.39,0],size:[.33,.20,.33]});
const rocket=parts(
 {shape:lathe([[-.5,.54],[-.32,.68],[.22,.68],[.38,.38],[.5,.04]],10,["red","white","white","red","red"]),size:[.77,1,.77]},
 {shape:lathe([[-.5,1],[.5,.86]],8,["blue"]),shift:[0,.07,0],size:[.56,.14,.56]},
 ...[0,1,2].map(i=>{let a=i*TAU/3;return {shape:box,shift:[Math.cos(a)*.59,-.32,Math.sin(a)*.59],size:[.39,.31,.18],yaw:a,color:"red"};}));
const saucer=parts({shape:lathe([[-.5,.34],[-.25,.97],[0,1],[.24,.67],[.33,.43]],12,["steel","silver","purple","silver","silver"])},
 {shape:globe(["blue","turquoise","turquoise","ice","ice","iceLight","iceLight"],10),shift:[0,.26,0],size:[.45,.47,.45]},
 ...Array.from({length:6},(_,i)=>{const a=i*TAU/6;return {shape:box,shift:[.75*Math.cos(a),.06,.75*Math.sin(a)],size:[.13,.09,.13],color:"gold"};}));
const telescope=parts({shape:lathe([[-.5,.65],[-.33,.8],[.5,.8]],8,["steel","silver","blue"]),shift:[0,.03,0],size:[.6,.82,.6],roll:-.42},
 {shape:lathe([[-.5,1],[.5,1]],8,["purpleDark","ice"]),shift:[.22,.39,0],size:[.55,.11,.55],roll:-.42},
 {shape:lathe([[-.5,.75],[.5,.32]],6,["steel","steel"]),shift:[-.18,-.37,0],size:[.75,.22,.75]});
const capsule=parts({shape:lathe([[-.5,.58],[-.37,.84],[.12,.72],[.35,.48],[.5,.24]],10,["steel","white","white","red","red"])},
 {shape:lathe([[-.5,.78],[.5,.78]],10,["blue","ice"]),shift:[0,.13,0],size:[.7,.12,.7]});
const station=parts({shape:box,size:[.42,.53,.42],color:"silver"},
 {shape:box,shift:[0,-.12,0],size:[.95,.14,.25],color:"steel"},
 ...[-1,1].flatMap(side=>[
  {shape:box,shift:[side*.62,.03,-.37],size:[.34,.13,.47],color:"panel"},
  {shape:box,shift:[side*.62,.03,.37],size:[.34,.13,.47],color:"panelLight"},
  {shape:box,shift:[side*.62,.13,0],size:[.11,.10,.62],color:"silver"}
 ]),
 {shape:silverBall,shift:[0,.29,0],size:[.33,.40,.33]});
const planets={
 mercury:globe(Array(7).fill("mercury"),12,[[2,1,"mercuryDark"],[3,4,"mercuryDark"],[4,7,"mercuryDark"],[5,9,"mercuryDark"]]),
 venus:globe(["venus","venusLight","venus","venusLight","venus","venusLight","venus"],14),
 earth:globe(["cloud","earth","earth","earth","earth","earth","earth"],16,[
  [2,0,"continent"],[3,0,"continent"],[4,0,"continentDark"],[4,1,"continent"],[5,1,"continent"],[3,1,"continentDark"],[2,2,"continent"],
  [3,6,"continentDark"],[4,6,"continent"],[4,7,"continent"],[5,7,"continent"],[3,8,"continent"],[2,8,"continentDark"],[2,9,"continent"],[3,10,"continent"],[4,12,"continent"],[5,12,"cloud"]
 ]),
 mars:globe(["marsLight","mars","mars","mars","mars","marsLight","white"],14,[[2,3,"marsDark"],[3,3,"marsDark"],[3,4,"marsDark"],[4,8,"marsDark"],[5,9,"marsDark"]]),
 jupiter:globe(["jupiterCream","jupiterDark","jupiterCream","jupiter","jupiterCream","jupiterDark","jupiterCream"],16,[[2,1,"jupiterSpot"],[2,2,"jupiterSpot"],[3,2,"jupiterSpot"],[2,9,"jupiterSpot"],[3,9,"jupiterSpot"]]),
 saturn:parts({shape:globe(["saturnLight","saturn","saturnDark","saturnLight","saturn","saturnLight","saturn"],14),size:[.65,.88,.65]},
   {shape:ring(.68,.83,"ringDark"),roll:.22},
   {shape:ring(.835,.92,"ring"),roll:.22},
   {shape:ring(.945,1,"saturnLight"),roll:.22}),
 uranus:parts({shape:globe(["uranusLight","uranus","uranus","uranus","uranusLight","uranus","uranusLight"],12),size:[.80,.95,.80]},
  {shape:ring(.88,.95,"uranusLight",18),roll:.35}),
 neptune:globe(["neptuneLight","neptune","neptune","neptune","neptuneLight","neptune","neptuneLight"],14,[[3,3,"blue"],[4,3,"blue"],[2,9,"blue"]]),
 pluto:globe(["pluto","plutoDark","pluto","pluto","pluto","plutoLight","pluto"],12,[[2,1,"plutoLight"],[3,0,"plutoLight"],[3,1,"plutoLight"],[3,2,"plutoLight"],[4,1,"plutoLight"],[4,2,"plutoLight"],[4,8,"plutoDark"],[5,7,"plutoLight"]])
};
const sun=globe(["sun","sun","sun","sun","sun","sun","sunLight"],20,Array.from({length:17},(_,i)=>[(i*3)%7,(i*7)%20,i%4===0?"sunDark":"sunLight"]));
const models={star,moon,meteor,badge,comet,satellite,rocket,saucer,telescope,capsule,station,...planets,sun};
// Normalize each compound mesh to its conservative physical cylinder so
// tall tools, panel corners and the annulus have a truthful fit envelope.
for(const m of Object.values(models)){
 const minY=Math.min(...m.verts.map(v=>v[1])),maxY=Math.max(...m.verts.map(v=>v[1]));
 const maxR=Math.max(1,...m.verts.map(v=>Math.hypot(v[0],v[2])));
 const normalize=([x,y,z])=>[x/maxR,(y-minY)/(maxY-minY)-.5,z/maxR];
 m.verts=m.verts.map(normalize);
 for(const f of m.faces)f.center=normalize(f.center||[0,0,0]);
}
const planetNames=["mercury","venus","earth","mars","jupiter","saturn","uranus","neptune","pluto"];
function heightFor(type,r,h){
 if(type==="saturn")return r*1.3;
 if(type==="uranus")return r*1.6;
 if(planetNames.includes(type)||type==="moon")return r*2;
 if(type==="satellite"||type==="station")return r*.95;
 if(type==="saucer")return r*.86;
 if(type==="star")return r*1.0;
 return h;
}
function populate(patch,add){
 // Tightly ordered starter patches preserve lab pacing; new silhouettes
 // and mixed zones diversify the board without changing the physics.
 patch("star",["gold","starLight"],-4.5,1.5,8,9,.78,.33,.50);
 patch("moon","stone",4.5,1.5,8,9,.78,.33,.56);
 patch("badge","gold",0,-4.2,9,4,.80,.36,.23,2);
 patch("meteor","meteor",0,7.5,9,5,.80,.34,.66);
 patch("comet","ice",-10.9,-5,6,8,1.08,.43,.90);
 patch("satellite","silver",10.9,-5.5,5,7,1.22,.47,1.12);
 patch(["rocket","capsule"],"white",-10.5,8.5,6,7,1.20,.50,1.15);
 patch(["saucer","telescope"],"silver",10.5,10,6,6,1.35,.57,1.4);
 patch(planetNames,"blue",0,-12.5,7,5,1.40,.62,1.65);
 patch("badge","gold",-14.5,-14.3,4,3,1.60,.70,1.05,2);
 patch("badge","gold",14.5,-14.3,4,3,1.60,.70,1.05,2);
 patch(["station","telescope","capsule"],"silver",-9,18,4,3,2.1,.92,2.15);
 patch(planetNames,"blue",9,18,4,3,2.3,1,2.75);
 // Six larger hero planets (including large, genuinely ringed Saturn).
 const heroes=["mercury","venus","earth","mars","jupiter","saturn"];
 for(let i=0;i<heroes.length;i++){const x=(i%3-1)*3.35,z=17.8+(Math.floor(i/3)-.5)*3.35,r=i<2?1.12:i===3?1.24:1.45;add(heroes[i],"blue",x,z,r,heightFor(heroes[i],r,2*r));}
 add("sun","sun",0,-20,3.1,6.2);
}
globalThis.VoidWorld3D={id:"space",rootId:"void-space",collectible:"space treasures",palette,models,populate,
 ground:{outer:"#1b203b",stops:["#424d79","#354368","#29355a"],border:"#7889c071",lines:"#9fafe21a",dots:"#cedaff29",shadow:"14,20,47"},
 planetNames,heightFor};
})();
