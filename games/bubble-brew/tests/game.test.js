const test=require('node:test'),assert=require('node:assert/strict'),G=require('../game.js');
const fs=require('node:fs'),path=require('node:path');
test('eight approved toy bodies, exact socket counts, every bubble fits within its artwork',()=>{
  assert.deepEqual(G.TOYS.map(t=>[t.id,t.bubbles.length]),[['potion',16],['mushroom',11],['moon',7],['eye',7],['fire',9],['blood',10],['broom',10],['witch-cat',9]]);
  for(const t of G.TOYS){
    assert.ok(fs.existsSync(path.join(__dirname,'..',t.asset)));
    for(const b of t.bubbles){
      assert.ok(b.x-b.d/2>=0&&b.y-b.d/2>=0&&b.x+b.d/2<=t.w&&b.y+b.d/2<=t.h);
      assert.ok(fs.existsSync(path.join(__dirname,'..',G.bubbleAsset(b.color))));
      for(const other of t.bubbles)if(other.id!==b.id){assert.ok(Math.hypot(b.x-other.x,b.y-other.y)>(b.d+other.d)*.43,'overlapping bubbles: '+t.id)}
    }
  }
});
test('bubbles pop only once on their face; flip inverts the actual physical toy',()=>{
  const s=G.fresh();assert.equal(s.selected,'potion');assert.equal(G.pop(s,0),true);assert.equal(G.pop(s,0),false);assert.equal(G.pop(s,99),false);
  assert.equal(G.flip(s).flipped,true);assert.equal(s.toys.potion.popped[0],false);assert.ok(s.toys.potion.popped.slice(1).every(Boolean));
  G.flip(s);assert.equal(s.toys.potion.flipped,false);assert.equal(s.toys.potion.popped[0],true);assert.ok(s.toys.potion.popped.slice(1).every(x=>!x));
  for(let i=0;i<16;i++)G.pop(s,i);G.flip(s);assert.ok(s.toys.potion.popped.every(x=>!x));
});
test('switching, saving, and resetting preserve independent toys and mute preference',()=>{
  const s=G.fresh();G.pop(s,4);G.select(s,'moon');G.pop(s,2);G.flip(s);s.muted=true;
  assert.equal(G.restore(JSON.stringify(s)).toys.potion.popped[4],true);
  assert.deepEqual(G.restore(JSON.stringify(s)),s);
  assert.equal(G.select(s,'nonexistent'),false);
  const reset=G.reset(s);assert.equal(reset.muted,true);assert.equal(reset.selected,'potion');assert.ok(Object.values(reset.toys).every(t=>!t.flipped&&t.popped.every(x=>!x)));
  assert.deepEqual(G.restore('invalid json'),G.fresh());
  assert.deepEqual(G.restore({selected:'missing',toys:{potion:{popped:[true]}}}),G.fresh());
});
test('fast swipes cross all bubbles in finger order, but miss off-path bubbles',()=>{
  const pts=[{id:1,x:30,y:40,r:12},{id:2,x:90,y:40,r:12},{id:3,x:150,y:40,r:12},{id:4,x:90,y:80,r:12}];
  assert.deepEqual(G.swipeHits(pts,{x:0,y:40},{x:180,y:40}),[1,2,3]);
  assert.deepEqual(G.swipeHits(pts,{x:180,y:40},{x:0,y:40}),[3,2,1]);
  assert.deepEqual(G.swipeHits(pts,{x:90,y:40},{x:90,y:40}),[2]);
  assert.deepEqual(G.swipeHits(pts,{x:0,y:4},{x:180,y:4}),[]);
});
test('single completion per face, with free flip and no time or scoring',()=>{
  for(const t of G.TOYS){
    const s=G.fresh();G.select(s,t.id);let completed=0;
    for(let face=0;face<2;face++){
      for(const b of t.bubbles){
        assert.ok(!G.isComplete(s));
        if(G.pop(s,b.id)&&G.isComplete(s))completed++;
        assert.equal(G.pop(s,b.id),false);
      }
      assert.ok(G.isComplete(s));G.flip(s);assert.ok(!G.isComplete(s));
    }
    assert.equal(completed,2);
  }
});
test('music is separately switchable, and old mute preferences are honored',()=>{
  assert.equal(G.restore({muted:true}).musicMuted,true);
  const s=G.fresh();s.musicMuted=true;
  assert.equal(G.restore(JSON.stringify(s)).musicMuted,true);
  assert.equal(G.reset(s).musicMuted,true);
  assert.equal(G.reset(s).muted,false);
});

test('four toys per tray page, with the original order preserved',()=>{
  assert.equal(G.PAGE_COUNT,2);
  assert.deepEqual(G.toysOnPage(0).map(t=>t.id),['potion','mushroom','moon','eye']);
  assert.deepEqual(G.toysOnPage(1).map(t=>t.id),['fire','blood','broom','witch-cat']);
  assert.deepEqual(G.toysOnPage(99),G.toysOnPage(0));
  for(const t of G.TOYS)assert.ok(G.toysOnPage(G.pageFor(t.id)).includes(t));
});
test('old four-toy saves extend safely with four independently saved new toys',()=>{
  const old=G.fresh();for(const id of ['fire','blood','broom','witch-cat'])delete old.toys[id];
  G.select(old,'moon');G.pop(old,1);G.flip(old);old.muted=true;old.musicMuted=false;
  const next=G.restore(JSON.stringify(old));
  assert.equal(next.selected,'moon');assert.deepEqual(next.toys.moon,old.toys.moon);
  assert.equal(next.muted,true);assert.equal(next.musicMuted,false);
  for(const id of ['fire','blood','broom','witch-cat']){
    assert.ok(next.toys[id].popped.every(x=>!x));assert.equal(next.toys[id].flipped,false);
    G.select(next,id);assert.ok(G.pop(next,1));G.flip(next);
  }
  assert.deepEqual(G.restore(JSON.stringify(next)),next);
  assert.deepEqual(next.toys.moon,old.toys.moon);
  const reset=G.reset(next);assert.equal(reset.selected,'potion');
  assert.ok(Object.values(reset.toys).every(t=>!t.flipped&&t.popped.every(x=>!x)));
});
