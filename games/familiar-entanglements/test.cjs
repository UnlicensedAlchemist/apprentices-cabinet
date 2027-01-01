/* Run with: node games/familiar-entanglements/test.cjs */
const assert=require('node:assert/strict');
const P=require('./game.js');
const crypto=require('node:crypto');
let total=0,lastSize=0,largestCount=0;
for(let level=1;level<=200;level++){
 const b=P.generate(level);assert(b.n>=lastSize,'grid growth is monotone');lastSize=b.n;largestCount=Math.max(largestCount,b.snakes.length);
 const order=P.solve(b.snakes,b.n);
 assert(order&&order.length===b.snakes.length,'puzzle must be solvable');
 assert.deepEqual(P.validHistory(b,order),order);
 const cells=b.snakes.flatMap(s=>s.path.map(p=>p.join(',')));
 assert.equal(new Set(cells).size,cells.length,'no overlaps');
 for(const s of b.snakes){
  assert(s.path.length>=3,'new snakes occupy at least three cells');
  for(let j=1;j<s.path.length;j++)assert.equal(Math.abs(s.path[j][0]-s.path[j-1][0])+Math.abs(s.path[j][1]-s.path[j-1][1]),1);
  const [x,y]=s.path.at(-1),[px,py]=s.path.at(-2);assert.deepEqual([x-px,y-py],P.DIR[s.dir]);
  assert(!P.ray(s,b.n).some(q=>s.path.some(p=>p.join()==q.join())),'cannot self-block');
 }
 assert.deepEqual(P.generate(level),b,'level seed must be reproducible');
 total+=b.snakes.length;
}
assert.equal(lastSize,16,'late board size');assert(largestCount>=42,'large boards are densely populated');
for(const [level,n,min] of [[1,8,10],[5,9,12],[11,10,16],[21,11,19],[36,12,22],[56,13,27],[81,14,30],[111,15,35],[151,16,40]]){const b=P.generate(level);assert.equal(b.n,n);assert(b.snakes.length>=min,'stage density '+level)}
for(let level=1;level<=4;level++)assert(P.generate(level).snakes.length>=10,'dense opening');
// Saved v1/v2 boards must regenerate exactly as before.
for(const [v,l,hash] of [[1,1,"d49d4f1949d350cf43c38e13037fc31288e264341940474f837c0a738a4096bd"],[1,2,"8755103d711256bdaff48ec757353a76a4fe1e9627c30b11aeaf443de1b468ec"],[1,18,"9561a2b28be01a54f3a66003b221817c4b7fdde47f12b5e9afdf80654de040a8"],[1,100,"b5e10b747f16f12cbc4e0c7c27c72be81c719dfdca0de56ed071bb057766e134"],[2,1,"18db0c4c239cf86ae9c5cb6bc2aa44502b642df898283244d6f26ff25180e108"],[2,2,"50b0e3c4c10620c17334a4994396a79ed8782256da3a773e8518cb9da4860be3"],[2,18,"5968fad1e7232fa99b85ea8f6c57df0a3aefcf8b8504ead3e610434fe165fd32"],[2,100,"b5e10b747f16f12cbc4e0c7c27c72be81c719dfdca0de56ed071bb057766e134"]])assert.equal(crypto.createHash('sha256').update(JSON.stringify(P.generate(l,v))).digest('hex'),hash,'legacy board changed');
const b=P.generate(1),blocked=b.snakes.find(s=>!P.canExit(s,b.snakes,b.n));
assert(blocked);assert.deepEqual(P.validHistory(b,[blocked.id]),[]);
const first=P.solve(b.snakes,b.n)[0];assert.deepEqual(P.validHistory(b,[first,first]),[first]);
console.log('200 puzzles validated, '+total+' snakes; all solvable with no overlaps and reproducible histories.');
