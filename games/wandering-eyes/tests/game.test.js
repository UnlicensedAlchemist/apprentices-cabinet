const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const G=require('../game.js');
test('all six approved background files exist and the next puzzle cycles across rooms',()=>{
  assert.deepEqual(G.SCENES.map(s=>s.id),['curiosity-shop','enchanted-conservatory','witch-kitchen','midnight-library','mermaid-grotto','mushroom-market']);
  for(const scene of G.SCENES){
    const file=path.join(__dirname,'..',scene.asset);
    const header=fs.readFileSync(file).subarray(0,12);
    assert.equal(header.subarray(0,4).toString(),'RIFF');
    assert.equal(header.subarray(8,12).toString(),'WEBP');
  }
  let state=G.startState();
  for(let n=0;n<36;n++){
    assert.equal(G.sceneFor(state.round),G.SCENES[n%6]);
    for(const eye of G.layout(state.round))state=G.collect(state,eye.id);
    assert.equal(state.found.length,12);
    state=G.startState(G.nextRound(state.round));
    assert.equal(state.found.length,0);
  }
  assert.equal(G.nextRound(G.MAX_ROUNDS-1),0);
});
test('18 authored layouts each have 12 distinct, well-separated, in-bounds eyes',()=>{
  for(const scene of G.SCENES){
    assert.equal(scene.spots.length,36);
    assert.equal(new Set(scene.spots.map(t=>t.id)).size,36);
  }
  for(let n=0;n<60;n++){
    const a=G.layout(n),b=G.layout(n+1),revisit=G.layout(n+6);
    assert.equal(a.length,12);assert.equal(new Set(a.map(e=>e.id)).size,12);
    assert.equal(a.filter(e=>b.some(other=>other.id===e.id)).length,0);
    assert.equal(a.filter(e=>revisit.some(other=>other.id===e.id)).length,0);
    for(const t of a){
      assert.ok(t.color>=0&&t.color<6);
      assert.ok(t.x-t.size/2>0&&t.x+t.size/2<G.WIDTH);
      assert.ok(t.y-t.size/2>0&&t.y+t.size/2<G.HEIGHT);
      for(const other of a)if(other.id!==t.id){
        assert.ok(Math.hypot(t.x-other.x,t.y-other.y)>(t.size+other.size)/2+12,'overlapping targets in '+G.sceneFor(n).id);
      }
    }
    assert.deepEqual(a,G.layout(n));
  }
});
test('original single-shop saves migrate without losing found eyes, hiding group, or colors',()=>{
  const first=G.restore({round:0,found:[0,2,2,99]});
  assert.deepEqual(first,{version:2,round:0,found:[0,2]});
  const second=G.restore({round:1,found:[12,13,0,12]});
  assert.deepEqual(second,{version:2,round:6,found:[12,13]});
  assert.equal(G.sceneFor(second.round).id,'curiosity-shop');
  // Verify the original deterministic RNG for old shop-only rounds.
  for(const old of [1,2,3,15,999999]){
    const a=G.layout(G.restore({round:old,found:[]}).round);
    let seed=(old+1)>>>0;
    const expected=[];
    for(let i=0;i<12;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;expected.push(Math.floor(seed/4294967296*6))}
    assert.deepEqual(a.map(e=>e.color),expected);
    assert.deepEqual(a.map(e=>e.id),Array.from({length:12},(_,i)=>(old%3)*12+i));
  }
  assert.deepEqual(G.restore(JSON.stringify(second)),second);
});
test('save recovery and collection preserve current scene without duplicates',()=>{
  let s=G.restore('broken');assert.deepEqual(s,G.startState());
  s=G.startState(4);const eye=G.layout(4)[0];
  s=G.collect(s,eye.id);assert.equal(G.collect(s,eye.id),s);assert.equal(G.collect(s,99),s);
  for(const e of G.layout(4))s=G.collect(s,e.id);
  assert.equal(s.found.length,12);assert.deepEqual(G.restore(JSON.stringify(s)),s);
  assert.equal(G.sceneFor(s.round).id,'mermaid-grotto');
  assert.deepEqual(G.restore({version:2,round:99999999,found:[]}),G.startState());
});
test('every new location remains reachable with portrait and landscape zoom/hints',()=>{
  for(const [w,h] of [[390,650],[844,390],[1280,720]])for(let round=0;round<18;round++){
    const v=G.initialView(w,h);
    for(const spot of G.layout(round)){
      const f=G.focusSpot(v,spot,w,h),x=f.x+spot.x*f.scale,y=f.y+spot.y*f.scale;
      assert.ok(x>=0&&x<=w&&y>=0&&y<=h);
      assert.equal(G.nearest(G.layout(round),[],f,x,y).id,spot.id);
      const z=G.zoomAt(f,f.scale*1.5,x,y,w,h);
      assert.ok(z.scale>=f.scale);assert.ok(z.x<=Math.max(0,(w-G.WIDTH*z.scale)/2));
      const far=G.clampView({scale:z.scale,x:1e5,y:-1e5},w,h);
      assert.ok(far.x<=Math.max(0,(w-G.WIDTH*far.scale)/2));assert.ok(far.y>=Math.min(0,h-G.HEIGHT*far.scale));
    }
  }
});
test('hard puzzles use 24 smaller distinct separated eyes in every scene',()=>{
  for(let round=0;round<600;round++){
    const eyes=G.layout(round,'hard');
    assert.equal(eyes.length,G.countFor('hard'));
    assert.equal(new Set(eyes.map(e=>e.id)).size,24);
    assert.deepEqual(eyes,G.layout(round,'hard'));
    for(const e of eyes){
      assert.ok(e.size<G.sceneFor(round).spots.find(s=>s.id===e.id).size);
      for(const other of eyes)if(other.id!==e.id)assert.ok(Math.hypot(e.x-other.x,e.y-other.y)>=48);
    }
  }
});
test('normal progress migrates intact and hard progress is independent',()=>{
  const old=G.collect(G.startState(4),G.layout(4)[1].id);
  const progress=G.restoreProgress(JSON.stringify(old));
  assert.deepEqual(progress.normal,old);
  assert.deepEqual(progress.hard,G.startState());
  progress.mode='hard';
  for(const e of G.layout(0,'hard'))progress.hard=G.collect(progress.hard,e.id,'hard');
  assert.equal(progress.hard.found.length,24);
  assert.deepEqual(G.restoreProgress(JSON.stringify(progress)),progress);
  assert.deepEqual(G.restoreProgress(null).normal,G.startState());
  assert.deepEqual(G.restoreProgress(null).hard,G.startState());
});
