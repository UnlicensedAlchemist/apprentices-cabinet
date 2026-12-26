const test=require('node:test'),assert=require('node:assert/strict'),G=require('../game.js');
const fs=require('node:fs'),path=require('node:path');
function session(game,state=game.fresh()){
  const items=game.layout(state.round,state.layoutVersion),eaten=new Set(state.eaten),active=new Map();
  let mass=game.massFor(items,state.eaten);
  return {state,items,eaten,active,get mass(){return mass},step(dt=.05,r=game.radius(mass)){
    const result=game.advanceAbsorption(state,items,eaten,mass,active,dt,r);mass=result.mass;return result;
  },swallow(p){const g=game.ground(p);state.x=g.x;state.y=g.y;
    for(let i=0;i<30&&!eaten.has(p.id);i++)this.step();
    assert.ok(eaten.has(p.id),p.type+' did not swallow');
  }};
}
test('expanded orchard is deterministic, four times the old area, has abundant tiny items and a giant finale',()=>{
  assert.equal(G.W*G.H,G.BASE_W*G.BASE_H*4);assert.equal(G.TOTAL,343);
  for(let n=0;n<100;n++){
    const a=G.layout(n);assert.equal(a.length,G.TOTAL);assert.deepEqual(a,G.layout(n));
    assert.equal(new Set(a.map(p=>p.id)).size,G.TOTAL);
    assert.equal(a.filter(p=>p.giant).length,1);
    assert.ok(a.filter(p=>p.w<=43).length>=180);
    for(const p of a){
      assert.ok(p.x-p.w/2>=0&&p.x+p.w/2<=G.W&&p.y-p.h/2>=0&&p.y+p.h/2<=G.H);
      for(const q of a)if(q.id!==p.id)assert.ok(Math.abs(p.x-q.x)>=(p.w+q.w)/2||Math.abs(p.y-q.y)>=(p.h+q.h)/2,'overlap '+n);
    }
    assert.ok(G.isClearable(a),'growth softlock '+n);
  }
  assert.notDeepEqual(G.layout(1),G.layout(2));
});
test('physical fit matches the rendered opening; oversized objects cannot be consumed',()=>{
  const sim=session(G),s=sim.state,giant=sim.items.find(p=>p.giant),g=G.ground(giant);
  assert.ok(!G.canEat(giant,G.START_RADIUS));
  assert.ok(G.canEat(giant,G.MAX_RADIUS));
  for(const p of sim.items){
    const need=G.requiredRadius(p);assert.equal(need,p.need);
    assert.ok(need>=G.dimensions(p).w/2);
    assert.ok(!G.canEat(p,need-.1));assert.ok(G.canEat(p,need));
  }
  s.x=g.x;s.y=g.y;
  for(let i=0;i<30;i++)sim.step();
  assert.ok(!sim.eaten.has(giant.id));assert.ok(!sim.active.get(giant.id).committed);
  assert.equal(sim.mass,0);
});
test('rim contact can reverse; committed items tip, descend inside aperture, then count exactly once',()=>{
  const sim=session(G),s=sim.state,p=sim.items[0],g=G.ground(p);
  s.x=g.x-G.START_RADIUS-1;s.y=g.y;sim.step();
  assert.ok(sim.active.has(p.id));assert.ok(!sim.active.get(p.id).committed);
  assert.ok(G.absorptionPose(sim.active.get(p.id),s,G.START_RADIUS).angle!==0);
  s.x=g.x-100;for(let i=0;i<10;i++)sim.step();assert.ok(!sim.active.has(p.id));
  s.x=g.x;s.y=g.y;sim.step();
  assert.ok(sim.active.get(p.id).committed);assert.equal(sim.mass,0);assert.ok(!sim.eaten.has(p.id));
  let falling=false;
  for(let i=0;i<30&&!sim.eaten.has(p.id);i++){
    sim.step(.025);
    if(sim.active.has(p.id)&&G.absorptionPose(sim.active.get(p.id),s,G.START_RADIUS).inside)falling=true;
  }
  assert.ok(falling);assert.ok(sim.eaten.has(p.id));assert.equal(sim.mass,p.mass);
  const m=sim.mass;for(let i=0;i<20;i++)sim.step();assert.equal(sim.mass,m);assert.equal(s.eaten.filter(x=>x===p.id).length,1);
});
test('growth meter fills between milestones, resets at upgrade, and maxes out',()=>{
  let last=0;
  for(const [i,tier] of G.GROWTH.entries()){
    const g=G.growth(tier.mass);
    assert.equal(g.level,i+1);assert.ok(g.radius>last);last=g.radius;
    assert.equal(g.progress,i===G.GROWTH.length-1?1:0);
    if(i>0)assert.ok(G.growth(tier.mass-1).progress>.8);
  }
  assert.equal(G.growth(1).progress,.125);assert.equal(G.radius(7),G.START_RADIUS);assert.equal(G.radius(8),35);
});
test('all six worlds and legacy boards can be cleared with real delayed absorption',()=>{
  for(const id of Object.keys(G.WORLDS)){
    const game=G.forWorld(id);
    for(const layoutVersion of [1,2]){
      const sim=session(game,game.fresh(4,true,layoutVersion));
      for(const p of [...sim.items].sort((a,b)=>game.requiredRadius(a)-game.requiredRadius(b))){
        if(sim.eaten.has(p.id))continue;
        assert.ok(game.canEat(p,game.radius(sim.mass)),id+' '+p.type);
        sim.swallow(p);
      }
      assert.ok(game.complete(sim.state));assert.equal(sim.state.eaten.length,game.itemTotal(sim.state));
      const next=game.next(sim.state);assert.equal(next.round,5);assert.equal(next.layoutVersion,2);assert.equal(next.eaten.length,0);
      assert.deepEqual(game.restore(JSON.stringify(sim.state)),sim.state);
    }
  }
});
test('all six expanded and legacy worlds have clearable deterministic separated layouts across seeds',()=>{
  for(const id of Object.keys(G.WORLDS)){
    const game=G.forWorld(id);
    for(let round=0;round<65;round++){
      for(const version of [1,2]){
        const a=game.layout(round,version),bounds=game.boardSize({layoutVersion:version});
        assert.equal(a.length,version===1?game.LEGACY_TOTAL:game.TOTAL);
        assert.ok(game.isClearable(a),id+' '+round);assert.deepEqual(a,game.layout(round,version));
        assert.equal(a.filter(p=>p.type==='portal').length,0);
        for(const p of a){
          assert.ok(p.x-p.w/2>=0&&p.x+p.w/2<=bounds.w&&p.y-p.h/2>=0&&p.y+p.h/2<=bounds.h);
          for(const q of a)if(q.id!==p.id)assert.ok(Math.abs(p.x-q.x)>=(p.w+q.w)/2||Math.abs(p.y-q.y)>=(p.h+q.h)/2);
        }
      }
    }
  }
});
test('version 1 saves preserve exact round, collected IDs, position, sound and completion',()=>{
  for(const id of Object.keys(G.WORLDS)){
    const game=G.forWorld(id),oldItems=game.layout(5,1);
    const old={version:1,round:5,x:199,y:181,eaten:[0,1,3,8],muted:true};
    const restored=game.restore(old);assert.equal(restored.layoutVersion,1);
    assert.deepEqual(restored.eaten,old.eaten);assert.equal(restored.x,old.x);assert.equal(restored.y,old.y);
    assert.equal(restored.round,old.round);assert.equal(restored.muted,true);
    assert.equal(game.itemTotal(restored),84);assert.deepEqual(game.restore(JSON.stringify(restored)),restored);
    assert.ok(game.complete(game.restore({...old,eaten:oldItems.map(p=>p.id)})));
    assert.deepEqual(game.restore({...old,eaten:[0,0,-1,84]}).eaten,[0]);
  }
  const s=G.fresh(4,true);assert.deepEqual(G.restore(JSON.stringify(s)),s);
  const bad=G.restore({...s,x:-55,y:99999,eaten:[0,0,-1,'1',G.TOTAL]});
  assert.deepEqual(bad.eaten,[0]);assert.equal(bad.x,0);assert.equal(bad.y,G.H);
  assert.deepEqual(G.restore('bad json'),G.fresh());
});
test('active walking route can clear the orchard without teleporting or timing pressure',()=>{
  const sim=session(G),s=sim.state;
  let frames=0;
  for(const p of [...sim.items].sort((a,b)=>G.requiredRadius(a)-G.requiredRadius(b))){
    if(sim.eaten.has(p.id))continue;
    const g=G.ground(p);
    for(let i=0;i<1000&&!sim.eaten.has(p.id);i++){
      const dx=g.x-s.x,dy=g.y-s.y,d=Math.hypot(dx,dy);
      if(d>3)G.moveVector(s,{x:dx/Math.max(d,22),y:dy/Math.max(d,22)},.05,G.radius(sim.mass));
      sim.step();frames++;
    }
    assert.ok(sim.eaten.has(p.id),'path stuck at '+p.id);
  }
  assert.ok(G.complete(s));assert.ok(frames>1000);assert.ok(frames<100000);
});
test('thumb steering remains analog, radius-aware zoom keeps portal above thumb, and legacy bounds hold',()=>{
  const s=G.fresh(),start={x:s.x,y:s.y};assert.equal(G.MOVE_SPEED,285);
  assert.deepEqual(G.steering(2,3),{x:0,y:0});
  assert.equal(Math.hypot(G.steering(120,0).x,G.steering(120,0).y),1);
  assert.ok(G.steering(20,0).x>0&&G.steering(20,0).x<1);
  assert.equal(G.moveVector(s,{x:0,y:0},.05),false);
  assert.ok(G.moveVector(s,{x:1,y:1},.05));assert.ok(Math.abs(Math.hypot(s.x-start.x,s.y-start.y)-G.MOVE_SPEED*.05)<1e-5);
  for(let i=0;i<250;i++)G.moveVector(s,{x:-1,y:1},.07);assert.equal(s.x,0);assert.equal(s.y,G.H);
  const old=G.fresh(0,false,1);for(let i=0;i<250;i++)G.moveVector(old,{x:1,y:1},.07);assert.equal(old.x,G.BASE_W);assert.equal(old.y,G.BASE_H);
  for(const [w,h,thumb] of [[390,844,219],[844,390,109],[768,1024,220],[1366,768,200]])for(const r of G.GROWTH.map(g=>g.r)){
    const v=G.camera(w,h,0,G.H,thumb,r),sx=-v.x*v.scale,sy=(G.H-v.y)*v.scale;
    assert.ok(Math.abs(sx-w/2)<1e-5&&Math.abs(sy-(h-thumb)/2)<1e-5);
    assert.ok(Math.abs(v.width*v.scale-w)<1e-5&&Math.abs(v.height*v.scale-h)<1e-5);
    const world=G.toWorld(v,sx,sy);assert.ok(Math.abs(world.x)<1e-5&&Math.abs(world.y-G.H)<1e-5);
    if(r>G.START_RADIUS)assert.ok(v.scale<G.camera(w,h,0,G.H,thumb).scale);
  }
});
test('all world selector destinations, original approved artwork and save keys still exist',()=>{
  const dir=path.join(__dirname,'..'),html=fs.readFileSync(path.join(dir,'index.html'),'utf8'),cabinet=fs.readFileSync(path.join(dir,'..','..','index.html'),'utf8'),keys=new Set();
  assert.ok(cabinet.includes('href="games/insatiable-void/index.html"'));
  for(const id of Object.keys(G.WORLDS)){
    const game=G.forWorld(id);assert.ok(!keys.has(game.KEY));keys.add(game.KEY);
    assert.ok(html.includes('href="?world='+id+'"'));assert.ok(cabinet.includes("'"+game.KEY+"'"));
    for(const asset of [game.background,...game.artKeys.map(k=>game.asset(k))]){
      const b=fs.readFileSync(path.join(dir,asset));assert.equal(b.subarray(0,4).toString(),'RIFF');assert.equal(b.subarray(8,12).toString(),'WEBP');
    }
  }
});

test('converted worlds are primary 3D choices; classic links preserve original routes',()=>{
 const dir=path.join(__dirname,'..'),html=fs.readFileSync(path.join(dir,'index.html'),'utf8'),cabinet=fs.readFileSync(path.join(dir,'..','..','index.html'),'utf8');
 const primary=html.match(/<nav class="world-grid"[\s\S]*?<\/nav>/)[0];
 const classic=html.match(/<nav class="classic-worlds"[\s\S]*?<\/nav>/)[0];
 assert.equal((primary.match(/class="world-card"/g)||[]).length,6);
 for(const world of ['orchard','space']){
  assert.ok(primary.includes('href="'+world+'-3d/"'));assert.ok(classic.includes('href="?world='+world+'"'));
  assert.ok(!primary.includes('href="?world='+world+'"'));
  assert.ok(fs.existsSync(path.join(dir,world+'-3d/index.html')));
  assert.ok(cabinet.includes("'insatiableVoid3DV1:"+world+"'"));
 }
 for(const world of ['underwater','prehistoric','dragon','rainbow'])assert.ok(primary.includes('href="?world='+world+'"'));
});

test('larger touch area preserves previous zoom while moving portal above the thumb',()=>{
  const css=fs.readFileSync(path.join(__dirname,'..','style.css'),'utf8');
  assert.ok(css.includes('height:min(35%,clamp(145px,26dvh,220px))'));
  assert.ok(css.includes('height:min(35%,clamp(96px,28dvh,132px))'));
  for(const [w,h,previous,larger] of [[390,844,136,219],[844,390,78,109],[768,1024,136,220],[1366,768,130.56,199.68]]){
    const a=G.camera(w,h,G.START.x,G.START.y,previous),b=G.camera(w,h,G.START.x,G.START.y,larger);
    assert.ok(larger>previous);assert.equal(a.scale,b.scale);
    assert.ok(Math.abs((G.START.y-b.y)*b.scale-(h-larger)/2)<1e-5);
    assert.ok(G.MOVE_SPEED*b.scale>260*a.scale);
  }
});
test('stationary portal slots retain earned growth in old saves but no other portals are drawn or collected',()=>{
  for(const id of Object.keys(G.WORLDS)){
    const game=G.forWorld(id),old=game.legacyLayout(7),newItems=game.layout(7,1);
    const former=old.filter(p=>p.type==='portal');
    assert.equal(former.length,3);
    for(const p of former){
      const replacement=newItems.find(q=>q.id===p.id);
      assert.ok(replacement);assert.notEqual(replacement.type,'portal');
      assert.equal(replacement.mass,p.mass);assert.equal(replacement.x,p.x);assert.equal(replacement.y,p.y);
    }
    const saved={version:1,round:7,x:500,y:500,eaten:former.map(p=>p.id),muted:true};
    const migrated=game.restore(saved);
    assert.deepEqual(migrated.eaten,saved.eaten);
    assert.equal(game.massFor(newItems,migrated.eaten),game.massFor(old,saved.eaten));
    assert.equal(game.itemTotal(migrated),old.length);
  }
});


test('underwater replaces both axolotl tiers and giant with approved treasures while preserving all saved slots',()=>{
  const U=G.forWorld('underwater'),crypto=require('node:crypto');
  // Baseline hashes from the prior release over ten seeds per layout version,
  // with ONLY the two creature type labels renamed to their replacements.
  const expected={1:'c9469542685e6444e4734d844fc4ef2d30a61fbfaf877d2ff9202e3a16d05763',
    2:'9564acbe6cfa7c76f746536f58fda1b2f97b0344d41adfb03e8f9e94cd548595'};
  assert.equal(U.asset('large-shell'),'assets/underwater/shell.webp');
  assert.equal(U.asset('treasure-hoard'),'assets/underwater/treasure.webp');
  assert.ok(Object.keys(U.TYPES).every(type=>!type.includes('axolotl')));
  assert.ok(U.world.icons.every(type=>!type.includes('axolotl')));
  for(const version of [1,2]){
    const boards=Array.from({length:10},(_,n)=>U.layout(n,version));
    assert.equal(crypto.createHash('sha256').update(JSON.stringify(boards)).digest('hex'),expected[version]);
    for(const items of boards)for(const item of items)if(['large-shell','treasure-hoard'].includes(item.type)){
      assert.ok(!U.asset(item.type).includes('axolotl'));
      const art=U.artDimensions(item),physical=U.dimensions(item);
      assert.equal(art.w,physical.w);
      assert.ok(Math.abs(art.w/art.h-(item.type==='large-shell'?1.16043:1))<1e-6);
    }
    const state=U.fresh(5,true,version),items=U.layout(5,version);
    state.eaten=items.filter(p=>['large-shell','treasure-hoard'].includes(p.type)).map(p=>p.id);
    assert.deepEqual(U.restore(JSON.stringify(state)),state);
    assert.equal(U.massFor(items,state.eaten),items.filter(p=>state.eaten.includes(p.id)).reduce((total,p)=>total+p.mass,0));
  }
  assert.equal(U.layout().find(p=>p.giant).type,'treasure-hoard');
  const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
  assert.ok(!html.includes('underwater/axolotl.webp'));
  assert.ok(html.includes('underwater/treasure.webp'));
});
test('the full canvas is touch-enabled while camera reference and HUD controls retain their layering',()=>{
  const dir=path.join(__dirname,'..'),html=fs.readFileSync(path.join(dir,'index.html'),'utf8'),css=fs.readFileSync(path.join(dir,'style.css'),'utf8');
  assert.match(html,/<canvas id="field"[^>]*drag anywhere on the playfield/);
  assert.match(html,/<div class="steering" id="steering" aria-hidden="true">/);
  assert.match(css,/#field\{[^}]*touch-action:none/);
  assert.match(css,/\.steering\{[^}]*pointer-events:none/);
  assert.match(css,/\.hud>\*\{pointer-events:auto\}/);
  assert.match(css,/\.meters\{[^}]*pointer-events:none/);
});


test('space has all eight planets and Pluto in both board versions without moving or renumbering original items',()=>{
  const space=G.forWorld('space'),crypto=require('node:crypto'),dir=path.join(__dirname,'..');
  const expected={1:'d68d0c3e2a0b70107c65093698b6c1c980bf335541b87c9cb30d9956bc3efa0b',
    2:'276e01112d673b22a106dc04a94c052a8061678fd8944b12421fa4704d6a9d23'};
  assert.deepEqual([...space.PLANETS].sort(),['earth','jupiter','mars','mercury','neptune','pluto','saturn','uranus','venus']);
  for(const version of [1,2]){
    const boards=Array.from({length:10},(_,round)=>space.layout(round,version));
    for(const items of boards){
      for(const planet of space.PLANETS){
        const item=items.find(p=>p.planet===planet);assert.ok(item,planet+' missing');
        const asset=space.asset(space.artKey(item)),b=fs.readFileSync(path.join(dir,asset));
        assert.equal(b.subarray(0,4).toString(),'RIFF');assert.equal(b.subarray(8,12).toString(),'WEBP');
        assert.equal(space.artDimensions(item).w,space.dimensions(item).w);
        assert.ok(Number.isFinite(space.artDimensions(item).h));
      }
      assert.ok(space.isClearable(items));
    }
    const physical=boards.map(items=>items.map(({planet,...item})=>item));
    assert.equal(crypto.createHash('sha256').update(JSON.stringify(physical)).digest('hex'),expected[version]);
    const state=space.fresh(5,true,version),items=space.layout(5,version);
    state.eaten=items.filter(p=>p.planet).slice(0,9).map(p=>p.id);
    assert.deepEqual(space.restore(JSON.stringify(state)),state);
  }
});
test('tap targeting selects real visible artwork, skips swallowed items and supports tapping empty ground',()=>{
  const items=G.layout(),p=items[0],g=G.ground(p),{w,h}=G.artDimensions(p),eaten=new Set();
  assert.deepEqual(G.tapTarget([p],eaten,g.x,g.y-.6*h),{id:p.id,x:g.x,y:g.y});
  assert.equal(G.tapTarget([p],eaten,g.x+w/2+3,g.y,5).id,p.id);
  eaten.add(p.id);
  assert.deepEqual(G.tapTarget([p],eaten,g.x,g.y),{id:null,x:g.x,y:g.y});
  assert.deepEqual(G.tapTarget([],new Set(),100,200),{id:null,x:100,y:200});
});
test('tap travel uses existing speed, stops exactly on arrival and cannot bypass size gating',()=>{
  const sim=session(G),p=sim.items[0],g=G.ground(p),initial={x:sim.state.x,y:sim.state.y};
  assert.equal(G.moveToward(sim.state,g,.05,G.START_RADIUS),false);
  assert.ok(Math.abs(Math.hypot(sim.state.x-initial.x,sim.state.y-initial.y)-G.MOVE_SPEED*.05)<1e-5);
  for(let n=0;n<1000&&!sim.eaten.has(p.id);n++){G.moveToward(sim.state,g,.05,G.START_RADIUS);sim.step(.05)}
  assert.ok(sim.eaten.has(p.id));
  assert.equal(G.moveToward(sim.state,g,.05,G.START_RADIUS),true);
  assert.ok(Math.hypot(sim.state.x-g.x,sim.state.y-g.y)<1e-5);
  const giant=sim.items.find(p=>p.giant),big=G.ground(giant);
  for(let n=0;n<1000;n++){G.moveToward(sim.state,big,.05,G.START_RADIUS);sim.step(.05,G.START_RADIUS)}
  assert.ok(!sim.eaten.has(giant.id),'tap mode cannot swallow an oversized object');
});
