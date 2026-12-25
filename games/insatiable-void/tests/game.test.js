const test=require('node:test'),assert=require('node:assert/strict'),G=require('../game.js');
const fs=require('node:fs'),path=require('node:path');
test('500 deterministic layouts have every edible type, clear sprite separation and reachable edges',()=>{
  for(let n=0;n<500;n++){
    const a=G.layout(n);assert.equal(a.length,G.TOTAL);assert.deepEqual(a,G.layout(n));
    assert.equal(new Set(a.map(p=>p.id)).size,G.TOTAL);
    for(const [type,t] of Object.entries(G.TYPES))assert.equal(a.filter(p=>p.type===type).length,t.count);
    for(const p of a){
      assert.ok(p.x-p.w/2>=0&&p.x+p.w/2<=G.W&&p.y-p.h/2>=100&&p.y+p.h/2<=G.H);
      for(const q of a)if(q.id!==p.id)assert.ok(Math.abs(p.x-q.x)>=(p.w+q.w)/2||Math.abs(p.y-q.y)>=(p.h+q.h)/2,'overlap '+n);
    }
    assert.ok(G.isClearable(a),'growth softlock '+n);
  }
  assert.notDeepEqual(G.layout(1),G.layout(2));
});
test('small fruit grows the player and bigger objects, including trees and other portals, are edible at the appropriate size',()=>{
  const a=G.layout(),s=G.fresh(),eaten=new Set();
  const big=a.find(p=>p.type==='apple-tree');s.x=big.x;s.y=big.y;
  assert.ok(!G.canEat(big,G.START_RADIUS));
  assert.equal(G.collect(s,a,eaten,0).eaten.length,0);
  let mass=0;
  for(const p of [...a].sort((a,b)=>a.need-b.need)){
    if(eaten.has(p.id))continue;
    assert.ok(G.canEat(p,G.radius(mass)),p.type);
    s.x=p.x;s.y=p.y;
    const r=G.collect(s,a,eaten,mass);assert.ok(r.eaten.some(e=>e.id===p.id));
    assert.ok(r.mass>mass);mass=r.mass;
  }
  assert.ok(G.complete(s));assert.equal(s.eaten.length,G.TOTAL);
  assert.equal(G.collect(s,a,eaten,mass).eaten.length,0);
  assert.ok(G.radius(mass)>G.START_RADIUS);
  assert.equal(eaten.size,G.TOTAL);assert.ok(a.filter(p=>p.type==='portal').every(p=>eaten.has(p.id)));
  const next=G.next(s);assert.equal(next.round,1);assert.equal(next.eaten.length,0);
});
test('save and reset preserve chosen sound setting and current round; reject bad or duplicate IDs',()=>{
  const a=G.layout(4),s=G.fresh(4,true),p=a.find(p=>p.type==='blueberry');
  s.x=p.x;s.y=p.y;G.collect(s,a);
  assert.deepEqual(G.restore(JSON.stringify(s)),s);
  const bad=G.restore({version:G.VERSION,round:4,x:-55,y:99999,muted:true,eaten:[p.id,p.id,-1,'1',G.TOTAL]});
  assert.deepEqual(bad.eaten,[p.id]);assert.equal(bad.x,0);assert.equal(bad.y,G.H);
  assert.equal(G.next(bad).muted,true);assert.deepEqual(G.restore('bad json'),G.fresh());
});
test('thumb steering is gentle, diagonal speed is capped, release stops, and portal stays centered at every edge',()=>{
  const s=G.fresh(),start={x:s.x,y:s.y};
  assert.equal(G.MOVE_SPEED,260);
  assert.deepEqual(G.steering(2,3),{x:0,y:0});
  assert.equal(Math.hypot(G.steering(120,0).x,G.steering(120,0).y),1);
  const slow=G.steering(20,0);assert.ok(slow.x>0&&slow.x<1);
  assert.equal(G.moveVector(s,{x:0,y:0},.05),false);
  assert.ok(G.moveVector(s,{x:1,y:1},.05));assert.ok(s.x>start.x&&s.y>start.y);
  assert.ok(Math.abs(Math.hypot(s.x-start.x,s.y-start.y)-G.MOVE_SPEED*.05)<1e-5);
  for(let i=0;i<200;i++)G.moveVector(s,{x:-1,y:1},.07);
  assert.equal(s.x,0);assert.equal(s.y,G.H);
  for(const [w,h,thumb] of [[390,844,136],[844,390,78],[768,1024,136],[1366,768,130]])for(const p of [...G.layout(),{x:0,y:0},{x:G.W,y:G.H}]){
    const v=G.camera(w,h,p.x,p.y,thumb),sx=(p.x-v.x)*v.scale,sy=(p.y-v.y)*v.scale;
    assert.ok(Math.abs(sx-w/2)<1e-5&&Math.abs(sy-(h-thumb)/2)<1e-5);
    assert.ok(Math.abs(v.width*v.scale-w)<1e-5&&Math.abs(v.height*v.scale-h)<1e-5,'camera must fill all pixels');
    assert.ok(v.x>=-G.W&&v.x+v.width<=2*G.W&&v.y>=-G.H&&v.y+v.height<=2*G.H,'mirrored background must cover the full canvas');
    const q=G.toWorld(v,sx,sy);assert.ok(Math.abs(q.x-p.x)<1e-5&&Math.abs(q.y-p.y)<1e-5);
  }
});
test('all approved production artwork exists and is a WebP asset',()=>{
  for(const name of ['orchard',...Object.keys(G.TYPES)]){
    const b=fs.readFileSync(path.join(__dirname,'..','assets',name+'.webp'));
    assert.equal(b.subarray(0,4).toString(),'RIFF');assert.equal(b.subarray(8,12).toString(),'WEBP');
  }
  const cabinet=fs.readFileSync(path.join(__dirname,'..','..','..','index.html'),'utf8');
  assert.ok(cabinet.includes('href="games/insatiable-void/index.html"'));
  assert.ok(cabinet.includes("keys:['"+G.KEY+"'"));
});

test('all five new worlds have deterministic clearable boards and isolated saves, without changing orchard progress',()=>{
  const old=G.fresh(8,true),first=G.layout(8).find(p=>p.need<=G.START_RADIUS);
  old.x=first.x;old.y=first.y;G.collect(old,G.layout(8));
  const saved=JSON.stringify(old),keys=new Set();
  for(const id of Object.keys(G.WORLDS)){
    const game=G.forWorld(id);assert.ok(!keys.has(game.KEY));keys.add(game.KEY);
    for(let round=0;round<300;round++){
      const a=game.layout(round);
      assert.equal(a.length,game.TOTAL);assert.ok(game.isClearable(a),id+' '+round);
      assert.deepEqual(a,game.layout(round));
      assert.equal(a.filter(p=>p.type==='portal').length,3);
      for(const p of a){
        assert.ok(p.x-p.w/2>=0&&p.x+p.w/2<=game.W&&p.y-p.h/2>=100&&p.y+p.h/2<=game.H);
        for(const q of a)if(q.id!==p.id)assert.ok(Math.abs(p.x-q.x)>=(p.w+q.w)/2||Math.abs(p.y-q.y)>=(p.h+q.h)/2);
      }
    }
    const session=game.fresh(6,true),items=game.layout(6);
    for(const p of [...items].sort((a,b)=>a.need-b.need)){
      session.x=p.x;session.y=p.y;game.collect(session,items);
    }
    assert.ok(game.complete(session));assert.equal(game.next(session).round,7);
    assert.deepEqual(game.restore(JSON.stringify(session)),session);
    assert.deepEqual(G.restore(saved),old);
    assert.equal(game.KEY,id==='orchard'?G.KEY:G.KEY+':'+id);
  }
  assert.equal(keys.size,6);
  assert.equal(G.forWorld('missing').id,'orchard');
});
test('all world selector destinations and new artwork paths exist',()=>{
  const dir=path.join(__dirname,'..'),html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  const cabinet=fs.readFileSync(path.join(dir,'..','..','index.html'),'utf8');
  for(const id of Object.keys(G.WORLDS)){
    const game=G.forWorld(id);
    assert.ok(html.includes('href="?world='+id+'"'));
    assert.ok(cabinet.includes("'"+game.KEY+"'"));
    for(const asset of [game.background,...Object.keys(game.TYPES).map(k=>game.asset(k))]){
      const b=fs.readFileSync(path.join(dir,asset));assert.equal(b.subarray(0,4).toString(),'RIFF');assert.equal(b.subarray(8,12).toString(),'WEBP');
    }
  }
});
