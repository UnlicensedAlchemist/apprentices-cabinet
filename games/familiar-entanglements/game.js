/* Deterministic original directional snake puzzles. Paths listed tail to head. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.SnakePuzzle=api})(typeof globalThis==='object'?globalThis:this,()=>{
'use strict';
const DIR=[[1,0],[0,1],[-1,0],[0,-1]], key=([x,y])=>x+','+y;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const inside=(p,n)=>p[0]>=0&&p[1]>=0&&p[0]<n&&p[1]<n;
function rng(seed){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
function ray(s,n){let p=add(s.path.at(-1),DIR[s.dir]),out=[];while(inside(p,n)){out.push(p);p=add(p,DIR[s.dir])}return out}
function blockers(s,snakes,n){const occupied=new Set(snakes.filter(t=>t.id!==s.id).flatMap(t=>t.path.map(key)));return ray(s,n).filter(p=>occupied.has(key(p)))}
function canExit(s,snakes,n){return blockers(s,snakes,n).length===0}
function solve(snakes,n){const remaining=snakes.slice(),order=[];while(remaining.length){const i=remaining.findIndex(s=>canExit(s,remaining,n));if(i<0)return null;order.push(remaining.splice(i,1)[0].id)}return order}
function generate(level,version=3){
 level=Math.max(1,Math.min(1000000,Math.floor(Number(level)||1)));
 const legacy=version===1,skinny=version>=3;
 // Larger boards arrive in spaced stages; the ceiling keeps touch cells usable.
 const tiers=[[4,8,12],[10,9,15],[20,10,18],[35,11,22],[55,12,26],[80,13,31],[110,14,36],[150,15,42],[Infinity,16,48]];
 const tier=tiers.find(([last])=>level<=last);
 const n=skinny?tier[1]:legacy?(level<=2?6:level<=6?7:level<=13?8:level<=24?9:10):(level<=4?8:level<=10?9:10);
 const target=skinny?tier[2]:legacy?(level===1?5:level===2?6:Math.min(18,Math.floor(n*n*.19)+Math.floor(Math.min(level,36)/8))):(level<=4?12:level<=10?15:18);
 const random=rng(Math.imul(level,0x9e3779b1)^0x712fc6d);
 let best=null,bestScore=-Infinity;
 for(let attempt=0;attempt<12;attempt++){
  const used=new Set(),snakes=[];
  for(let i=0;i<target;i++){
   let chosen=null,score=-Infinity;
   const oldRays=new Set(snakes.flatMap(s=>ray(s,n).map(key)));
   for(let trial=0;trial<150;trial++){
    const h=[Math.floor(random()*n),Math.floor(random()*n)],dir=Math.floor(random()*4),d=DIR[dir],neck=[h[0]-d[0],h[1]-d[1]];
    if(used.has(key(h))||!inside(neck,n)||used.has(key(neck)))continue;
    let s={id:i,dir,path:[neck,h]};
    let clear=ray(s,n);if(clear.some(p=>used.has(key(p))))continue;
    let forbidden=new Set([...clear.map(key),key(h),key(neck)]),p=neck;
    const desired=(skinny?3:2)+Math.floor(random()*(skinny?(n>=12&&i>=target*.62?2:3):level===1?4:6));
    while(s.path.length<desired){const opts=DIR.map(v=>add(p,v)).filter(q=>inside(q,n)&&!used.has(key(q))&&!forbidden.has(key(q)));if(!opts.length)break;const q=opts[Math.floor(random()*opts.length)];s.path.unshift(q);forbidden.add(key(q));p=q}
    if(skinny&&s.path.length<3)continue;
    const dependency=s.path.filter(q=>oldRays.has(key(q))).length;
    const value=(skinny?.25:1.1)*s.path.length+dependency*2.1+random()*2;
    if(value>score){score=value;chosen=s}
   }
   if(!chosen)break;
   const adjacent=new Set(chosen.path.flatMap(p=>DIR.map(d=>key(add(p,d)))));
   const neighbors=new Set(snakes.filter(s=>s.path.some(p=>adjacent.has(key(p)))).map(s=>s.color));
   const choices=Array.from({length:8},(_,i)=>i).filter(c=>!neighbors.has(c));
   chosen.color=choices.length?choices[Math.floor(random()*choices.length)]:Math.floor(random()*8);chosen.pattern=Math.floor(random()*3);
   snakes.push(chosen);chosen.path.forEach(p=>used.add(key(p)));
  }
  const blocked=snakes.filter(s=>!canExit(s,snakes,n)).length;
  const score=snakes.length*100+used.size+blocked*5;
  if(score>bestScore){bestScore=score;best={n,snakes}}
 }
 return best;
}
function validHistory(board,list){if(!Array.isArray(list))return [];let left=board.snakes.slice(),out=[];for(const id of list){const s=left.find(s=>s.id===id);if(!s||!canExit(s,left,board.n))break;out.push(id);left=left.filter(t=>t!==s)}return out}
return {DIR,generate,ray,blockers,canExit,solve,validHistory};
});
