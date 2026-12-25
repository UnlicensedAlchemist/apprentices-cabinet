/* Original data-driven sliding puzzle engine, independent of DOM artwork. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RunestoneLockbox=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  const SIZE=6,KEY='runestoneLockboxV1';
  const DIR={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
  const OPP={left:'right',right:'left',up:'down',down:'up'};
  const GATES={
    blue:{dir:'up',lane:2,name:'blue star',arrow:'↑'},
    green:{dir:'left',lane:2,name:'green leaf',arrow:'←'},
    pink:{dir:'right',lane:3,name:'pink heart',arrow:'→'},
    purple:{dir:'down',lane:3,name:'purple moon',arrow:'↓'}
  };
  const COLORS=Object.keys(GATES),MAX_LEVEL=1000000;
  const cloneBoard=b=>b.map(p=>({...p}));
  const clonePlan=p=>p.map(m=>({...m}));
  const within=p=>p.x>=0&&p.y>=0&&p.x+p.w<=SIZE&&p.y+p.h<=SIZE;
  function overlaps(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y}
  function dims(color,long){const vertical=GATES[color].dir==='up'||GATES[color].dir==='down';return {w:long&&!vertical?2:1,h:long&&vertical?2:1}}
  function matchesGate(p,dir){
    const g=GATES[p.color];if(!g||g.dir!==dir)return false;
    if(dir==='up')return p.y===0&&p.x===g.lane&&p.w===1;
    if(dir==='down')return p.y+p.h===SIZE&&p.x===g.lane&&p.w===1;
    if(dir==='left')return p.x===0&&p.y===g.lane&&p.h===1;
    return p.x+p.w===SIZE&&p.y===g.lane&&p.h===1;
  }
  function validBoard(board){
    if(!Array.isArray(board)||board.length>9)return false;
    const ids=new Set();
    for(const p of board){
      if(!p||!Number.isInteger(p.id)||ids.has(p.id)||!COLORS.includes(p.color)||![p.x,p.y,p.w,p.h].every(Number.isInteger))return false;
      const d=dims(p.color,p.w+p.h===3);
      if(p.w!==d.w||p.h!==d.h||!within(p))return false;ids.add(p.id);
      if(board.some(q=>q!==p&&overlaps(p,q)))return false;
    }
    return true;
  }
  function step(board,id,dir){
    const i=board.findIndex(p=>p.id===id),v=Object.prototype.hasOwnProperty.call(DIR,dir)?DIR[dir]:null;if(i<0||!v)return null;
    const p=board[i],q={...p,x:p.x+v[0],y:p.y+v[1]};
    if(!within(q)){
      if(!matchesGate(p,dir))return null;
      return {board:board.filter((_,j)=>j!==i),exited:true,piece:p,dir};
    }
    if(board.some((other,j)=>j!==i&&overlaps(q,other)))return null;
    const next=board.slice();next[i]=q;return {board:next,exited:false,piece:q,dir};
  }
  function atGate(color,long,id){
    const g=GATES[color],d=dims(color,long);
    return {id,color,...d,x:g.dir==='left'?0:g.dir==='right'?SIZE-d.w:g.lane,y:g.dir==='up'?0:g.dir==='down'?SIZE-d.h:g.lane};
  }
  function rng(seed){let t=(seed+1)>>>0;return ()=>{t=(Math.imul(t,1664525)+1013904223)>>>0;return t/4294967296}}
  function validLevel(level){return Number.isSafeInteger(level)&&level>=0&&level<MAX_LEVEL?level:0}
  function follow(board,plan){
    let current=board;
    for(const m of plan){
      if(!m||!Number.isInteger(m.id)||!Object.prototype.hasOwnProperty.call(DIR,m.dir))return null;
      const r=step(current,m.id,m.dir);if(!r)return null;current=r.board;
    }
    return current;
  }
  function verified(board,plan){return Array.isArray(plan)&&validBoard(board)&&follow(board,plan)?.length===0}
  // Find a path for one stone through a stationary board. This is tiny (at
  // most 36 positions), and makes hints constructive even after a detour.
  function soloPath(board,id){
    const start=board.find(p=>p.id===id);if(!start)return null;
    const queue=[{board,path:[]}],seen=new Set([start.x+','+start.y]);
    for(let i=0;i<queue.length;i++){
      const q=queue[i];
      for(const dir of Object.keys(DIR)){
        const r=step(q.board,id,dir);if(!r)continue;
        const path=[...q.path,{id,dir}];if(r.exited)return path;
        const k=r.piece.x+','+r.piece.y;if(seen.has(k))continue;
        seen.add(k);queue.push({board:r.board,path});
      }
    }
    return null;
  }
  function bestSoloPath(board){
    let best=null;
    for(const p of board){const path=soloPath(board,p.id);if(path&&(!best||path.length<best.length))best=path;}
    return best;
  }
  function generate(level=0){
    level=validLevel(level);
    if(level===0){
      const board=[{id:0,color:'green',w:1,h:1,x:2,y:2},{id:1,color:'blue',w:1,h:1,x:2,y:4}];
      return {board,plan:[{id:0,dir:'left'},{id:0,dir:'left'},{id:0,dir:'left'},...Array.from({length:5},()=>({id:1,dir:'up'}))]};
    }
    const random=rng(level*941+37),target=Math.min(7,2+Math.floor((level+1)/2));
    let board=[],plan=[];
    // Build puzzle in reverse. Insert from a legal exit and make reversible
    // internal moves; the inverse actions and that exit are a proof of solution.
    for(let id=0;id<target;id++){
      let candidates=[];
      const preferred=COLORS[(id+level)%COLORS.length],colors=[preferred,...COLORS.filter(c=>c!==preferred)];
      for(const color of colors){
        const wantLong=level>=3&&random()<Math.min(.68,.24+level*.028);
        for(const long of wantLong?[true,false]:[false,true]){
          if(long&&level<3)continue;
          const p=atGate(color,long,id);
          if(!board.some(other=>overlaps(p,other)))candidates.push(p);
        }
      }
      if(!candidates.length){
        // Make room at one of the gates using reversible moves. This rarely
        // triggers on the spacious six-by-six board.
        for(let attempt=0;attempt<60&&!candidates.length;attempt++){
          const legal=[];
          for(const p of board)for(const dir of Object.keys(DIR)){const r=step(board,p.id,dir);if(r&&!r.exited)legal.push({id:p.id,dir,r})}
          if(!legal.length)break;
          const m=legal[Math.floor(random()*legal.length)];board=m.r.board;plan.unshift({id:m.id,dir:OPP[m.dir]});
          for(const color of colors){const p=atGate(color,false,id);if(!board.some(other=>overlaps(p,other)))candidates.push(p)}
        }
      }
      if(!candidates.length)break;
      const p=candidates[0];board=[...board,p];plan.unshift({id,dir:GATES[p.color].dir});
      let last=null;
      const steps=level<3?2+id:4+Math.min(5,Math.floor(level/3))+Math.floor(random()*3);
      for(let k=0;k<steps;k++){
        const legal=[];
        for(const dir of Object.keys(DIR)){
          const r=step(board,id,dir);if(r&&!r.exited)legal.push({dir,r});
        }
        if(!legal.length)break;
        const forward=legal.filter(m=>m.dir!==OPP[last]);
        const choices=forward.length?forward:legal;
        // First move inward from its doorway, then vary orthogonal moves.
        const inward=choices.find(m=>m.dir===OPP[GATES[p.color].dir]);
        const m=k===0&&inward?inward:choices[Math.floor(random()*choices.length)];
        board=m.r.board;plan.unshift({id,dir:OPP[m.dir]});last=m.dir;
      }
    }
    return {board,plan};
  }
  function fresh(level=0){
    level=validLevel(level);const {board,plan}=generate(level);return {level,board,plan,history:[]};
  }
  function snap(state){return {board:cloneBoard(state.board),plan:clonePlan(state.plan)}}
  // Every detour is reversible; if a player exits a different stone first,
  // delete its actions from the proof. Its absence can only free space.
  function action(state,id,dir){
    const r=step(state.board,id,dir);if(!r)return null;
    state.board=r.board;
    if(r.exited)state.plan=state.plan.filter(m=>m.id!==id);
    else if(state.plan[0]?.id===id&&state.plan[0]?.dir===dir)state.plan.shift();
    else state.plan.unshift({id,dir:OPP[dir]});
    return r;
  }
  function remember(state,before){if(before)state.history.push(before)}
  function undo(state){const prev=state.history.pop();if(!prev)return false;state.board=prev.board;state.plan=prev.plan;return true}
  function hint(state){
    const direct=bestSoloPath(state.board);
    return direct?.[0]||state.plan[0]||null;
  }
  function restore(input){
    let raw;try{raw=typeof input==='string'?JSON.parse(input):input}catch{}
    const level=validLevel(raw?.level);
    if(!raw||!verified(raw.board,raw.plan))return fresh(level);
    // Undo snapshots also carry a proof; disregard malformed saved entries.
    const history=Array.isArray(raw.history)?raw.history.filter(s=>s&&verified(s.board,s.plan)).map(s=>({board:cloneBoard(s.board),plan:clonePlan(s.plan)})):[];
    return {level,board:cloneBoard(raw.board),plan:clonePlan(raw.plan),history};
  }
  function next(state){return fresh((state.level+1)%MAX_LEVEL)}
  return {SIZE,KEY,DIR,OPP,GATES,COLORS,dims,validBoard,matchesGate,step,verified,generate,fresh,snap,action,remember,undo,hint,restore,next,soloPath};
});
