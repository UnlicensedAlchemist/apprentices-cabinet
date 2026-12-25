const assert=require('node:assert/strict');
const g=require('../game.js');
let s=g.init();
assert.deepEqual(g.orderFor(0),{diamond:1});
assert(g.place(s,'ruby'));assert(!g.matches(g.orderFor(0),s.slots));
assert.equal(g.advance(s),s);
assert(g.remove(s,0));assert(g.place(s,'diamond'));assert(g.matches(g.orderFor(0),s.slots));
assert(!g.remove(s,0));assert(!g.place(s,'ruby',0));assert.equal(g.advance(s).index,1);
for(let i=0;i<1000;i++){
 s=g.init(i,i%2===0);const order=g.orderFor(i);
 assert(s.slots.length>=1&&s.slots.length<=6);
 assert(Object.keys(order).length<=3);
 const list=Object.entries(order).flatMap(([g,n])=>Array(n).fill(g)).reverse();
 list.forEach((gem,j)=>assert(g.place(s,gem,j)));
 assert(g.matches(order,s.slots));assert.deepEqual(g.restore(JSON.stringify(s)),s);
 const next=g.advance(s);assert.equal(next.index,i+1);assert.equal(next.muted,s.muted);
 assert(next.slots.every(x=>x===null));
}
assert.deepEqual(g.restore('bad'),g.init());assert.deepEqual(g.restore('{"index":-1}'),g.init());
assert.deepEqual(g.restore('{"index":0,"slots":["invalid"],"muted":true}'),g.init(0,true));
console.log('PASS: 1000 solvable orders, exact type and count, reversible mistakes, valid persistence, independent reset and progression.');
