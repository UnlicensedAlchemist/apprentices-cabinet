// Dependency-free mechanical regression checks. Run with node.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const code = html.match(/<script>([\s\S]+)<\/script>/)[1];
const events = {};
const elements = new Map();
const drawing = new Proxy({}, {get(_,key){return key==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}}});
function element(id){
 if(!elements.has(id)) elements.set(id,{textContent:'',classList:{add(){},remove(){}},setAttribute(){},focus(){},getContext:()=>drawing,addEventListener:(name,fn)=>events[name]=fn,setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:480,height:680})});
 return elements.get(id);
}
const sandbox = vm.createContext({document:{getElementById:element,addEventListener(){}},window:{},requestAnimationFrame(){}});
vm.runInContext(code,sandbox);
const run = code=>vm.runInContext(code,sandbox);
const tick = (n=20)=>run('for(let i=0;i<'+n+';i++)update(.05); draw()');
const state = code=>JSON.parse(run('JSON.stringify(('+code+')??null)'));
function drag(from,to){
 const event=(p)=>({pointerId:1,button:0,clientX:p.x,clientY:p.y,preventDefault(){}});
 events.pointerdown(event(from));
 events.pointermove(event(to));
 events.pointerup(event(to));
}
function target(kind){return state('targets.find(t=>t.kind==="'+kind+'"&&!t.done)')}
function swingTo(t){drag(state('hero'),t);tick()}
element('start').onclick();
assert.equal(run('mode'),'play');
assert.equal(run('updateHud()'),5);
const e=target('enemy');swingTo(e);
assert.equal(run('targets.filter(t=>t.kind==="enemy"&&t.done).length'),1);
const b=target('crate');swingTo(b);
assert.ok(run('targets.some(t=>t.kind==="crate"&&t.done)'));
while(run('wonAt===null')){const t=target('enemy')||target('crate');assert.ok(t);swingTo(t)}
tick(30);
assert.equal(run('mode'),'complete');
element('start').onclick();assert.equal(run('level'),1);
element('start').onclick();
assert.equal(run('mode'),'play');
const e2=target('enemy');swingTo(e2);
const progress=run('updateHud()');
// Place a falling object just above the player to exercise collision/recovery.
run('hazards=[{x:hero.x,y:hero.y-10,startY:hero.y-10,age:1.2,kind:"hammer"}]; nextDrop=999');
tick(1);
assert.equal(run('swing.kind'),'fall');
tick(20);
assert.deepEqual(state('hero'),state('cases[level].safe'));
assert.equal(run('updateHud()'),progress);
assert.ok(run('invincible>0'));
tick(40);
// Repeated knocks never cause game over or reset progress.
for(let i=0;i<3;i++){run('hazards=[{x:hero.x,y:hero.y-10,startY:hero.y-10,age:1.2,kind:"bucket"}]');tick(1);assert.equal(run('swing.kind'),'fall');tick(50);assert.equal(run('mode'),'play');assert.equal(run('updateHud()'),progress)}
// Cancelled gesture does not move the player.
const before=state('hero');
events.pointerdown({pointerId:4,button:0,clientX:before.x,clientY:before.y,preventDefault(){}});
events.pointercancel({pointerId:4});
assert.equal(run('swing'),null);
assert.deepEqual(state('hero'),before);
while(run('wonAt===null')){const t=target('enemy')||target('crate');assert.ok(t);swingTo(t)}
tick(30);assert.equal(run('mode'),'complete');
element('start').onclick();assert.equal(run('level'),0);
console.log('PASS: drag and release, combat, crates, both cases, tool collision, repeated recovery, preserved progress, cancellation, replay.');
