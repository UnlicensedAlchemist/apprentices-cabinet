'use strict';
// Run with node games/enchanted-sketchbook/test.cjs from repository root.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),C=require('./core.js');
const P=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'pages.js'),'utf8')+'\nPAGES');
assert(P.length>=1);
for(const p of P){
 const m=C.creatorMap(p.creatorMap,p.creatorMap.w,p.creatorMap.h);
 assert(Number.isInteger(p.mapVersion)&&p.mapVersion>0);
 assert.equal(m.sizes.reduce((a,b)=>a+(b||0),0),m.w*m.h);
 assert.throws(()=>C.creatorMap(p.creatorMap,1,1));
}
const m=C.creatorMap(P[0].creatorMap,1199,1312);
const face=C.regionAt(m,420,410),hair=C.regionAt(m,450,100),star=C.regionAt(m,650,250),tail=C.regionAt(m,1000,610);
assert.equal(new Set([face,hair,star,tail]).size,4);
for(const [x,y] of [[880,850],[1020,780],[905,425],[845,920]])assert.equal(C.regionAt(m,x,y),tail);
const pix=new Uint8ClampedArray(m.w*m.h*4);
C.segment(pix,m,{x:420,y:410},{x:650,y:250},{region:face,rgb:[100,40,210],radius:85,erase:false});
let n=0;for(let i=0;i<m.owner.length;i++)if(pix[i*4+3]){assert.equal(m.owner[i],face);n++}assert(n>500);
console.log('Approved region map and guided marker tests passed.');
