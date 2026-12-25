const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../game.js');
test('every authored layout has 12 distinct valid eyes, no immediate repeat',()=>{
  for(let n=0;n<60;n++){
    const a=G.layout(n),b=G.layout(n+1);
    assert.equal(a.length,12);assert.equal(new Set(a.map(e=>e.id)).size,12);
    assert.equal(a.filter(e=>b.some(other=>other.id===e.id)).length,0);
    for(const t of a){assert.ok(t.color>=0&&t.color<6);assert.ok(t.x-t.size/2>0&&t.x+t.size/2<G.WIDTH);assert.ok(t.y-t.size/2>0&&t.y+t.size/2<G.HEIGHT)}
    assert.deepEqual(a,G.layout(n));
  }
});
test('puzzle never counts duplicate or invalid targets; save recovery validates state',()=>{
  let s=G.restore('broken');assert.deepEqual(s,{round:0,found:[]});
  s=G.collect(s,0);assert.deepEqual(G.collect(s,0),s);assert.deepEqual(G.collect(s,99),s);
  for(const e of G.layout(0))s=G.collect(s,e.id);
  assert.equal(s.found.length,12);
  assert.deepEqual(G.restore(JSON.stringify(s)),s);
  assert.deepEqual(G.restore({round:1,found:[12,12,0,13,'14']}),{round:1,found:[12,13]});
});
test('viewport clamps panning and supports accurate touch selection when zoomed',()=>{
  for(const [w,h] of [[390,650],[844,390],[1280,720]]){
    const v=G.initialView(w,h);
    const spot=G.layout(0)[6],f=G.focusSpot(v,spot,w,h);
    const x=f.x+spot.x*f.scale,y=f.y+spot.y*f.scale;
    assert.ok(x>=0&&x<=w&&y>=0&&y<=h);
    assert.equal(G.nearest(G.layout(0),[],f,x,y).id,spot.id);
    assert.equal(G.nearest(G.layout(0),[spot.id],f,x,y),null);
    const z=G.zoomAt(f,f.scale*1.5,x,y,w,h);
    assert.ok(z.scale>=f.scale);assert.ok(z.x<=Math.max(0,(w-G.WIDTH*z.scale)/2));
    const far=G.clampView({scale:z.scale,x:1e5,y:-1e5},w,h);
    assert.ok(far.x<=Math.max(0,(w-G.WIDTH*far.scale)/2));assert.ok(far.y>=Math.min(0,h-G.HEIGHT*far.scale));
  }
});
