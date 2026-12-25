const test=require('node:test'),assert=require('node:assert/strict'),G=require('../game.js');
const fs=require('node:fs'),path=require('node:path');
const stone=(id,color,x,y,long=false)=>({id,color,x,y,...G.dims(color,long)});
test('walls, collisions and same-color aligned exits enforce the actual geometry',()=>{
  const a=stone(0,'green',0,2),b=stone(1,'blue',1,2);
  assert.ok(G.validBoard([a,b]));
  assert.equal(G.step([a,b],0,'right'),null);
  const exit=G.step([a,b],0,'left');assert.equal(exit.exited,true);assert.deepEqual(exit.board,[b]);
  assert.equal(G.step([stone(0,'blue',0,2)],0,'left'),null);
  assert.equal(G.step([stone(0,'green',0,1)],0,'left'),null);
  assert.equal(G.step([stone(0,'green',0,2)],0,'up').exited,false);
  for(const [color,x,y,dir] of [['green',0,2,'left'],['pink',4,3,'right'],['blue',2,0,'up'],['purple',3,4,'down']]){
    const p=stone(0,color,x,y,true);assert.ok(G.validBoard([p]));assert.equal(G.step([p],0,dir).exited,true);
  }
  // Long rectangular stones may translate on either axis, without rotation.
  const p=stone(0,'blue',2,2,true);const r=G.step([p],0,'right');assert.equal(r.piece.x,3);assert.equal(r.piece.h,2);
});
test('2,000 generated boards are deterministic, valid, and have complete proof solutions',()=>{
  const count=new Set(),layouts=new Set();
  for(let n=0;n<2000;n++){
    const s=G.fresh(n);assert.ok(G.validBoard(s.board));assert.ok(G.verified(s.board,s.plan),'no solution for '+n);
    assert.deepEqual(s,G.fresh(n));count.add(s.board.length);
    assert.equal(s.board.length,G.stoneCount(n));
    assert.ok(s.board.filter(p=>p.w+p.h===3).length>=6);
    assert.ok(G.COLORS.every(color=>s.board.filter(p=>p.color===color).length>=2));
    assert.ok(s.board.filter(p=>G.matchesGate(p,G.GATES[p.color].dir)).length<=(n===0?0:2));
    assert.ok(s.board.filter(p=>!G.soloPath(s.board,p.id)).length>=3);
    layouts.add(JSON.stringify(s.board));
  }
  assert.deepEqual([...count].sort((a,b)=>a-b),[12,13,14]);
  assert.ok(layouts.size>1900,'too many repeated fallback puzzles');
});
test('detours and out-of-order exits preserve guaranteed solutions and hint reachability',()=>{
  let seed=7954;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  for(let level=0;level<80;level++){
    const s=G.fresh(level);
    for(let n=0;n<40&&s.board.length;n++){
      const legal=[];
      for(const p of s.board)for(const dir of Object.keys(G.DIR))if(G.step(s.board,p.id,dir))legal.push({id:p.id,dir});
      if(!legal.length)break;
      const m=legal[Math.floor(random()*legal.length)];assert.ok(G.action(s,m.id,m.dir));assert.ok(G.verified(s.board,s.plan),'invalid proof after detour');
    }
    for(let n=0;s.board.length&&n<1000;n++){
      const m=G.hint(s);assert.ok(m);assert.ok(G.action(s,m.id,m.dir));assert.ok(G.verified(s.board,s.plan))
    }
    assert.equal(s.board.length,0,'hint failed to clear '+level);
  }
});
test('unlimited undo snapshots restore complete moves, including a removed stone; save validation works',()=>{
  let s=G.fresh(0),before=G.snap(s);
  const path=s.board.map(p=>G.soloPath(s.board,p.id)).find(Boolean);
  assert.ok(path);
  for(const m of path)assert.ok(G.action(s,m.id,m.dir));
  G.remember(s,before);assert.equal(s.board.length,11);
  assert.equal(G.undo(s),true);assert.deepEqual(s.board,before.board);assert.deepEqual(s.plan,before.plan);assert.equal(G.undo(s),false);
  for(let n=0;n<45;n++){const m=G.hint(s);if(!m)break;const prev=G.snap(s);G.action(s,m.id,m.dir);G.remember(s,prev)}
  assert.deepEqual(G.restore(JSON.stringify(s)),s);while(s.history.length)assert.ok(G.undo(s));
  assert.deepEqual(s,G.fresh(0));assert.deepEqual(G.restore('bad JSON'),G.fresh());
  assert.deepEqual(G.restore({level:4,board:[{id:1,color:'__proto__',x:0,y:0,w:1,h:1}],plan:[]}),G.fresh(4));
});
test('all approved long/square stones and exit artwork exist and are valid WebP assets',()=>{
  for(const c of G.COLORS){
    for(const name of ['stone-'+c+'-long','stone-'+c+'-square','gate-'+c]){
      const b=fs.readFileSync(path.join(__dirname,'..','assets',name+'.webp'));assert.equal(b.subarray(0,4).toString(),'RIFF');assert.equal(b.subarray(8,12).toString(),'WEBP');
    }
  }
});

test('legacy sparse saves start the new dense board immediately without losing completed level number',()=>{
  const two=[stone(0,'green',2,2),stone(1,'blue',2,4)];
  const moves=[...Array(3).fill({id:0,dir:'left'}),...Array(5).fill({id:1,dir:'up'})];
  assert.ok(G.verified(two,moves));
  const migrated=G.restore({level:0,board:two,plan:moves,history:[]});
  assert.equal(migrated.version,G.VERSION);assert.equal(migrated.board.length,12);
  assert.deepEqual(migrated,G.fresh(0));
  const completed=G.restore({level:3,board:[],plan:[],history:[]});
  assert.equal(completed.level,3);assert.equal(completed.board.length,0);
  assert.equal(G.next(completed).level,4);assert.equal(G.next(completed).board.length,13);
  assert.deepEqual(G.restore(JSON.stringify(migrated)),migrated);
});
