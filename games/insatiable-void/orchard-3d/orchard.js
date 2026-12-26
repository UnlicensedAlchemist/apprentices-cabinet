/* Original, low-poly orchard models. All dimensions normalized to each
   object's physics radius and height. No texture downloads or sprite billboards. */
(()=>{"use strict";
const TAU=2*Math.PI;
const palette={
 strawberry:[216,72,77],rose:[231,114,106],blueberry:[87,105,179],indigo:[114,96,162],
 apple:[199,48,65],appleGold:[235,178,65],pear:[170,193,72],pearGold:[214,189,79],
 plum:[154,78,153],plumBlue:[101,89,166],pumpkin:[232,139,52],pumpkinGold:[237,174,65],
 cream:[250,224,161],skin:[193,79,72],seed:[238,191,112],leaf:[103,151,72],
 darkleaf:[70,118,64],stem:[124,77,43],wood:[173,116,70],slat:[211,155,94],
 weave:[183,122,66],rim:[224,171,104],twig:[118,78,49]
};
function lathe(rings,sides=8,colors=[],offset=0,rib=0){
 const verts=[],faces=[];
 for(const [y,r] of rings)for(let i=0;i<sides;i++){
  const a=TAU*i/sides+offset,rr=r*(1-rib*(i%2));verts.push([Math.cos(a)*rr,y,Math.sin(a)*rr]);
 }
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<sides;i++){
  const a=j*sides+i,b=j*sides+(i+1)%sides;
  faces.push({ids:[a,b,b+sides,a+sides],color:colors[j]||"base",tone:1+((i*13+j*7)%5-2)*.032});
 }
 faces.push({ids:Array.from({length:sides},(_,i)=>sides*(rings.length-1)+i),color:colors[rings.length-1]||colors.at(-1)||"base",tone:1.07});
 faces.push({ids:Array.from({length:sides},(_,i)=>sides-1-i),color:colors[0]||"base",tone:.78});
 return {verts,faces};
}
function parts(...components){
 const verts=[],faces=[];
 for(const {shape,shift=[0,0,0],size=[1,1,1],angle=0,color} of components){
  const start=verts.length,cs=Math.cos(angle),sn=Math.sin(angle);
  for(const [x,y,z] of shape.verts)verts.push([shift[0]+x*size[0]*cs-z*size[2]*sn,shift[1]+y*size[1],shift[2]+x*size[0]*sn+z*size[2]*cs]);
  for(const f of shape.faces)faces.push({...f,ids:f.ids.map(i=>i+start),center:shift,color:color||f.color});
 }
 return {verts,faces};
}
const stem=lathe([[-.5,.78],[.5,1]],5,["stem"]);
const leaf=lathe([[-.5,.38],[0,1],[.5,.15]],4,["leaf","leaf"],Math.PI/4);
const cap=lathe([[-.5,.76],[0,1],[.5,.28]],10,["darkleaf","leaf"],0,.55);
const fruit=(shape,capY=.36,withLeaf=true)=>parts(
 {shape},{shape:stem,shift:[0,capY+.06,0],size:[.09,.13,.09]},
 ...(withLeaf?[{shape:leaf,shift:[.27,capY+.065,.02],size:[.39,.12,.17],angle:.30}]:[])
);
const strawberryBody=lathe([[-.5,.10],[-.29,.58],[.04,.94],[.24,1],[.36,.68]],8);
// Pale seed marks are polygons lying directly on the berry's curved surface.
for(let j=1;j<=2;j++)for(let i=0;i<8;i+=2){
 const ids=strawberryBody.faces[j*8+i].ids,vs=ids.map(k=>strawberryBody.verts[k]);
 const pt=(u,v)=>vs[0].map((a,k)=>((a*(1-u)+vs[1][k]*u)*(1-v)+(vs[3][k]*(1-u)+vs[2][k]*u)*v)* (k===1?1:1.008));
 const start=strawberryBody.verts.length;
 strawberryBody.verts.push(pt(.44,.24),pt(.57,.49),pt(.44,.72),pt(.31,.49));
 strawberryBody.faces.push({ids:[start,start+1,start+2,start+3],color:"seed",tone:1});
}
const berry=lathe([[-.5,.16],[-.32,.77],[0,1],[.32,.77],[.43,.36]],8);
const models={
 strawberry:parts({shape:strawberryBody},{shape:cap,shift:[0,.40,0],size:[.63,.17,.63]}),
 blueberry:parts({shape:berry},{shape:cap,shift:[0,.43,0],size:[.34,.13,.34],color:"indigo"}),
 appleSlice:lathe([[-.5,.86],[-.26,1],[.26,1],[.5,.86]],10,["skin","cream","skin","cream"]),
 plum:fruit(lathe([[-.5,.13],[-.32,.76],[0,1],[.29,.80],[.40,.38]],8),.36,false),
 pear:fruit(lathe([[-.5,.32],[-.35,.85],[-.08,1],[.16,.60],[.38,.31]],8),.36),
 apple:fruit(lathe([[-.5,.36],[-.35,.81],[-.05,1],[.23,.95],[.36,.65]],10),.36),
 pumpkin:fruit(lathe([[-.5,.38],[-.34,.84],[-.02,1],[.27,.90],[.36,.43]],12,[],0,.12),.36,false),
 basket:parts({shape:lathe([[-.5,.64],[-.36,.76],[.20,.96],[.34,1],[.37,.85]],10,["wood","weave","rim","rim","weave"])},
  {shape:lathe([[-.5,.44],[0,1],[.5,.44]],8),shift:[-.30,.40,0],size:[.35,.16,.35],color:"apple"},
  {shape:lathe([[-.5,.44],[0,1],[.5,.44]],8),shift:[.32,.40,0],size:[.34,.16,.34],color:"pearGold"}),
 crate:parts({shape:lathe([[-.5,.94],[-.40,1],[-.11,1],[-.06,1],[.22,1],[.28,1],[.5,.94]],4,["slat","wood","slat","wood","slat","wood","slat"],Math.PI/4)},
  {shape:lathe([[-.5,1],[.5,1]],4,[],Math.PI/4),shift:[0,.44,0],size:[.92,.10,.92],color:"rim"}),
};
function populate(patch,add){
 // Exact tested lab arrangement, dimensions, stack counts and mass curve.
 patch("strawberry",["strawberry","rose"],-4.5,1.5,8,9,.78,.33,.50);
 patch("blueberry",["blueberry","indigo"],4.5,1.5,8,9,.78,.33,.56);
 patch("appleSlice","cream",0,-4.2,9,4,.80,.36,.23,2);
 patch("plum",["plum","plumBlue"],0,7.5,9,5,.80,.34,.66);
 patch("pear",["pear","pearGold"],-10.9,-5,6,8,1.08,.43,.90);
 patch("apple",["apple","appleGold"],10.9,-5.5,5,7,1.22,.47,1.12);
 patch("apple",["apple","rose"],-10.5,8.5,6,7,1.20,.50,1.15);
 patch("pear",["pear","pearGold"],10.5,10,6,6,1.35,.57,1.4);
 patch("pumpkin",["pumpkin","pumpkinGold"],0,-12.5,7,5,1.40,.62,1.65);
 patch("crate","wood",-14.5,-14.3,4,3,1.60,.70,1.05,2);
 patch("crate","slat",14.5,-14.3,4,3,1.60,.70,1.05,2);
 patch("basket","weave",-9,18,4,3,2.1,.92,2.15);
 patch("pear",["pear","pearGold"],9,18,4,3,2.3,1,2.75);
 patch("pumpkin",["pumpkin","pumpkinGold"],0,17.8,3,2,3.35,1.45,3.80);
 add("pumpkin","pumpkin",0,-20,2.45,5.1);
}
globalThis.VoidWorld3D={id:"orchard",rootId:"void-orchard",collectible:"fruit",palette,models,populate};
})();
