/* Run with: node games/familiar-entanglements/test.cjs */
const assert=require('node:assert/strict');
const P=require('./game.js');
let total=0;
for(let level=1;level<=200;level++){
 const b=P.generate(level),order=P.solve(b.snakes,b.n);
 assert(order&&order.length===b.snakes.length,'puzzle must be solvable');
 assert.deepEqual(P.validHistory(b,order),order);
 const cells=b.snakes.flatMap(s=>s.path.map(p=>p.join(',')));
 assert.equal(new Set(cells).size,cells.length,'no overlaps');
 for(const s of b.snakes){
  for(let j=1;j<s.path.length;j++)assert.equal(Math.abs(s.path[j][0]-s.path[j-1][0])+Math.abs(s.path[j][1]-s.path[j-1][1]),1);
  const [x,y]=s.path.at(-1),[px,py]=s.path.at(-2);assert.deepEqual([x-px,y-py],P.DIR[s.dir]);
  assert(!P.ray(s,b.n).some(q=>s.path.some(p=>p.join()==q.join())),'cannot self-block');
 }
 assert.deepEqual(P.generate(level),b,'level seed must be reproducible');
 total+=b.snakes.length;
}
for(let level=1;level<=4;level++)assert(P.generate(level).snakes.length>=10,'dense opening');
const b=P.generate(1),blocked=b.snakes.find(s=>!P.canExit(s,b.snakes,b.n));
assert(blocked);assert.deepEqual(P.validHistory(b,[blocked.id]),[]);
const first=P.solve(b.snakes,b.n)[0];assert.deepEqual(P.validHistory(b,[first,first]),[first]);
console.log('200 puzzles validated, '+total+' snakes; all solvable with no overlaps and reproducible histories.');
