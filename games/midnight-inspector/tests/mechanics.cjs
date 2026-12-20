// Dependency-free mechanical regression checks. Run with node.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const code = html.match(/<script>([\s\S]+)<\/script>/)[1];
const events = {};
const elements = new Map();
const arcs=[],images=[];
const drawing = new Proxy({}, {get(_,key){return key==='createLinearGradient'?()=>({addColorStop(){}}):key==='arc'?(...args)=>arcs.push(args):key==='drawImage'?(...args)=>images.push(args):()=>{}}});
function element(id){
 if(!elements.has(id)) elements.set(id,{textContent:'',classList:{add(){},remove(){}},setAttribute(){},focus(){},replaceChildren(){this.children=[]},append(child){(this.children??=[]).push(child);if(child.id)elements.set(child.id,child)},getContext:()=>drawing,addEventListener:(name,fn)=>events[name]=fn,setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:480,height:680})});
 return elements.get(id);
}
const sandbox = vm.createContext({document:{getElementById:element,createElement(){return element(Symbol('new'))},addEventListener(){}},window:{},requestAnimationFrame(){}});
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
function assertWebDot(x,y){arcs.length=0;run('draw()');assert.ok(arcs.some(a=>a[0]===x&&a[1]===y&&a[2]===5),'web dot must match pointer exactly')}
assert.equal(run('mode'),'choose');
assert.equal(element('roster').children.length,2);
assert.equal(run('activeHero.id'),'moth');
assert.equal(element('choose-rose').children[0].src,'assets/rose-stand.webp');
element('choose-rose').onclick();assert.equal(run('activeHero.id'),'rose');assert.equal(run('mode'),'brief');
element('change-hero').onclick();assert.equal(run('mode'),'choose');element('choose-moth').onclick();assert.equal(run('activeHero.id'),'moth');
element('start').onclick();
assert.equal(run('mode'),'play');
assert.equal(run('updateHud()'),5);
element('game').getBoundingClientRect=()=>({left:25,top:74,width:240,height:340});
assert.deepEqual(state('coord({clientX:145,clientY:269})'),{x:240,y:390});
element('game').getBoundingClientRect=()=>({left:0,top:0,width:480,height:680});
function finishFlight(){for(let i=0;i<30&&run('!!swing');i++)tick(1);assert.equal(run('swing'),null)}
function jumpTo(p){drag(state('hero'),p);finishFlight()}
function put(x,y){run('hero={x:'+x+',y:'+y+'};swing=null;falling=null;resting=null')}
function clearPathTo(t){jumpTo(t)} // direct swings no longer require detours
function completeCase(){
 for(let i=0;i<10&&run('wonAt===null');i++){
  const t=target('enemy')||target('crate');assert.ok(t);
  clearPathTo(t);
  assert.ok(run('targets.some(t=>t.x==='+t.x+'&&t.y==='+t.y+'&&t.done)'), 'target accessible by a direct swing');
 }
 tick(30);assert.equal(run('mode'),'complete');
}
// From below, swinging through a platform reaches the intended wall.
put(125,530);
drag(state('hero'),{x:30,y:370});
assert.deepEqual(state('swing.anchor'),{x:30,y:370});assertWebDot(30,370);finishFlight();
assert.deepEqual(state('hero'),{x:105,y:370});assert.deepEqual(state('resting'),{kind:'wall',side:-1});
// Sideways travel and upward travel never get blocked by deck geometry.
put(240,480);assert.equal(run('moveBody(125,480)'),null);assert.equal(run('hero.x'),125);
assert.equal(run('moveBody(125,370)'),null);assert.equal(run('hero.y'),370);
// A downward swing may pass through multiple deck tops to reach the target.
put(125,180);jumpTo({x:125,y:430});assert.ok(run('targets.some(t=>t.x===125&&t.y===430&&t.done)'));
run('init(0)');element('start').onclick();
// Wall locations between decks still work, using a clear route.
put(240,370);jumpTo({x:30,y:370});
assert.deepEqual(state('hero'),{x:105,y:370});assert.deepEqual(state('resting'),{kind:'wall',side:-1});
put(240,285);jumpTo({x:452,y:285});assert.deepEqual(state('hero'),{x:375,y:285});assert.equal(run('resting.side'),1);
// Aim marker matches release coordinates; midair leaping cannot hang.
put(240,500);
const eventAt=p=>({pointerId:7,button:0,clientX:p.x,clientY:p.y,preventDefault(){}});
events.pointerdown(eventAt(state('hero')));events.pointermove(eventAt({x:240,y:390}));assertWebDot(240,390);
events.pointerup(eventAt({x:243,y:391}));assert.deepEqual(state('swing.anchor'),{x:243,y:391});assertWebDot(243,391);finishFlight();
assert.equal(run('resting'),null);assert.ok(run('falling'));
const airY=run('hero.y');tick(4);assert.ok(run('hero.y')>airY);
tick(40);assert.equal(run('hero.y'),625);assert.equal(run('falling'),null);
// A passive fall through a platform's horizontal range still lands on top.
put(125,330);run('beginFall()');tick(40);assert.equal(run('hero.y'),437);assert.equal(run('falling'),null);
// Player can re-aim and catch a wall while falling.
put(240,290);run('beginFall()');tick(2);jumpTo({x:455,y:285});assert.equal(run('resting.kind'),'wall');
assert.equal(run('updateHud()'),5);
// Actual combat anchor remains exact even when target snapping is enabled.
const e=target('enemy');put(240,e.y-48);
drag(state('hero'),{x:e.x+15,y:e.y-12});assert.deepEqual(state('swing.anchor'),{x:e.x+15,y:e.y-12});assertWebDot(e.x+15,e.y-12);finishFlight();
assert.ok(run('targets.some(t=>t.x==='+e.x+'&&t.y==='+e.y+'&&t.done)'));
// Prove both complete routes also work from their normal starting point.
run('init(0)');element('start').onclick();completeCase();
element('start').onclick();assert.equal(run('level'),1);element('start').onclick();
run('nextDrop=999');clearPathTo(target('enemy'));assert.equal(run('updateHud()'),4);
put(240,330);run('nextDrop=999; hazards=[{x:hero.x,y:hero.y-10,startY:hero.y-10,age:1.2,kind:"hammer"}]');
const progress=run('updateHud()');tick(1);assert.ok(run('falling'));tick(45);assert.equal(run('falling'),null);assert.equal(run('updateHud()'),progress);
for(let i=0;i<3;i++){tick(50);run('hazards=[{x:hero.x,y:hero.y-10,startY:hero.y-10,age:1.2,kind:"bucket"}]');tick(1);assert.ok(run('falling'));tick(50);assert.equal(run('mode'),'play');assert.equal(run('updateHud()'),progress)}
const before=state('hero');events.pointerdown({pointerId:4,button:0,clientX:before.x,clientY:before.y,preventDefault(){}});events.pointercancel({pointerId:4});assert.equal(run('swing'),null);assert.deepEqual(state('hero'),before);completeCase();
console.log('PASS: pass-through swings, one-way landing platforms, gravity, re-aim while falling, wall clinging, exact web dot, direct case completion, repeated recovery and cancellation.');

// Rendering regression: ensure all approved art files exist, the boards use the
// same collision positions, and optional art loads without altering mechanics.
const sizes={'sky':[720,1080],'wall-left':[258,1099],'wall-right':[258,1100],'deck-left':[222,109],'deck-right':[222,109],'crate':[114,109],'crate-debris':[144,113]};
for(const [name,[w,h]] of Object.entries(sizes)){assert.ok(fs.existsSync(path.join(__dirname,'../assets',name+'.webp')));run('art['+JSON.stringify(name)+']={name:'+JSON.stringify(name)+',complete:true,naturalWidth:'+w+',naturalHeight:'+h+'}')}
run('init(0)'); images.length=0;run('draw()');
assert.ok(images.some(a=>a[0].name==='sky'&&a[1]===0&&a[2]===0&&a[3]===480&&a[4]===680));
const leftTiles=images.filter(a=>a[0].name==='wall-left'&&a[1]===0&&a[3]===86),rightTiles=images.filter(a=>a[0].name==='wall-right'&&a[1]===394&&a[3]===86);
for(const tiles of [leftTiles,rightTiles]){
 assert.ok(tiles[0][2]<0&&tiles[0][2]+tiles[0][4]>0);
 for(let i=1;i<tiles.length;i++)assert.ok(Math.abs(tiles[i-1][2]+tiles[i-1][4]-tiles[i][2])<.001);
 assert.ok(tiles.at(-1)[2]+tiles.at(-1)[4]>=680);
}
assert.notEqual(leftTiles[0][2],rightTiles[0][2]);
for(const target of state('targets')){const left=target.x<240;assert.ok(images.some(a=>a[0].name===(left?'deck-left':'deck-right')&&a[1]===(left?84:322)&&a[2]===target.y+24&&a[3]===74))}
assert.ok(images.some(a=>a[0].name==='crate'));assert.equal(run('updateHud()'),5);
console.log('PASS: independently loaded art layers at logical collision coordinates.');


// Character art poses use existing movement states without altering body or support.
const characterSizes={'moth-stand':[136,200],'moth-swing':[195,200],'moth-cling':[143,200],'moth-fall':[190,200],'rose-stand':[186,240],'rose-swing':[240,192],'rose-cling':[240,195],'rose-fall':[240,218],'contractor-dance-a':[200,198],'contractor-dance-b':[200,198]};
for(const [name,[w,h]] of Object.entries(characterSizes)){
 assert.ok(fs.existsSync(path.join(__dirname,'../assets',name+'.webp')));
 run('art['+JSON.stringify(name)+']={name:'+JSON.stringify(name)+',complete:true,naturalWidth:'+w+',naturalHeight:'+h+'}');
}
function heroPose(name){const before=state('hero');images.length=0;run('drawHero()');assert.equal(images.length,1);assert.equal(images[0][0].name,name);assert.ok(Math.abs(images[0][2]+images[0][4]-19)<.001);assert.deepEqual(state('hero'),before)}
put(240,330);heroPose('moth-stand');
run('resting={kind:"wall",side:1}');heroPose('moth-cling');
run('resting={kind:"wall",side:-1}');heroPose('moth-cling');
run('beginFall()');heroPose('moth-fall');
run('mode="play";startSwing({x:350,y:270,kind:"air"},{x:351,y:270})');heroPose('moth-swing');assertWebDot(351,270);
run('time=0');images.length=0;run('drawEnemy({x:125,y:430})');const a=images[0][0].name;
run('time=.3');images.length=0;run('drawEnemy({x:125,y:430})');assert.notEqual(images[0][0].name,a);assert.ok(images[0][0].name.startsWith('contractor-dance-'));assert.ok(Math.abs(images[0][2]+images[0][4]-25)<.001);
console.log('PASS: all illustrated hero poses, alternating contractor dance, support alignment and exact release dot with character artwork loaded.');



// A second hero changes presentation, never collision or level progression.
run('init(0)');element('start').onclick();clearPathTo(target('enemy'));
const oldHero=state('hero'),oldProgress=run('updateHud()'),oldTime=run('time');
element('change-hero').onclick();assert.equal(run('mode'),'choose');tick(10);assert.equal(run('time'),oldTime);
element('choose-rose').onclick();assert.equal(run('mode'),'play');assert.deepEqual(state('hero'),oldHero);assert.equal(run('updateHud()'),oldProgress);
put(240,330);heroPose('rose-stand');
run('resting={kind:"wall",side:1}');heroPose('rose-cling');
run('resting={kind:"wall",side:-1}');heroPose('rose-cling');
run('beginFall()');heroPose('rose-fall');
run('startSwing({x:350,y:270,kind:"air"},{x:351,y:270})');heroPose('rose-swing');assertWebDot(351,270);
run('init(0)');element('start').onclick();completeCase();
assert.equal(run('activeHero.id'),'rose');
element('start').onclick();assert.equal(run('level'),1);assert.equal(run('activeHero.id'),'rose');
console.log('PASS: picture roster on launch, mid-case switching with progress retained, all pink hero poses, exact aim with both heroes, case completion and selection persistence.');


// Current cases never drop equipment, even if player waits for a long time.
for(const id of ['moth','rose']){
 for(let i=0;i<run('cases.length');i++){
  run('init('+i+')');element('change-hero').onclick();element('choose-'+id).onclick();element('start').onclick();
  const before=state('hero'),progress=run('updateHud()');
  tick(2400); // two minutes of active play, past many former spawn intervals
  assert.equal(run('hazards.length'),0);assert.equal(run('dropIndex'),0);
  assert.deepEqual(state('hero'),before);assert.equal(run('updateHud()'),progress);
  assert.equal(run('falling'),null);assert.equal(run('mode'),'play');
 }
}
console.log('PASS: no falling equipment or knockdowns during two minutes of waiting in either case with either hero.');


// Chimney Witch pilot: independent frame cells, fixed support and unchanged targeting.
assert.ok(fs.existsSync(path.join(__dirname,'../assets/chimney-witch-animation.webp')));
const atlasName='chimney-witch-animation';
run('art["chimney-witch"]={name:"chimney-witch",complete:true,naturalWidth:320,naturalHeight:316}; activeHero=roster[0]; init(0); mode="play"');
const witch=state('targets.find(t=>t.kind==="enemy"&&villainName(t)==="chimney-witch")');
const targetExpr='targets.find(t=>t.kind==="enemy"&&villainName(t)==="chimney-witch")';
function drawWitchAt(phase){
 run('time='+((phase-witch.y*.013+10.4)%5.2));
 images.length=0;run('drawEnemy('+targetExpr+')');return images[0];
}
assert.equal(drawWitchAt(0)[0].name,'chimney-witch'); // static fallback
run('art["chimney-witch-animation"]={name:"chimney-witch-animation",complete:true,naturalWidth:1408,naturalHeight:896}');
const idle0=drawWitchAt(.01),idle1=drawWitchAt(.34),gesture=drawWitchAt(4.45);
for(const a of [idle0,idle1,gesture]){
 assert.equal(a[0].name,atlasName);assert.equal(a.length,9);
 assert.equal(a[3],352);assert.equal(a[4],224);
 assert.ok(Math.abs(a[6]+211*.475-25)<.001);
 assert.deepEqual(a.slice(5),idle0.slice(5),'pose changes never translate the sprite anchor');
}
assert.notDeepEqual(idle0.slice(1,3),idle1.slice(1,3));
assert.notDeepEqual(idle0.slice(1,3),gesture.slice(1,3));
assert.deepEqual(state(targetExpr),witch);
const witchProgress=run('updateHud()');
run('impact('+targetExpr+')');
assert.equal(run('updateHud()'),witchProgress-1);
assert.equal(run('effects.length'),1);
assert.equal(run('effects[0].villain'),'chimney-witch');
function defeatFrame(age){
 run('effects[0].age='+age);images.length=0;run('drawChimneyDefeat(effects[0])');return images[0];
}
for(const [age,frame] of [[.05,10],[.23,11],[.53,12]]){
 const a=defeatFrame(age);assert.equal(a[0].name,atlasName);assert.equal(a[1],frame%4*352);assert.equal(a[2],Math.floor(frame/4)*224);assert.deepEqual(a.slice(5),idle0.slice(5));
}
run('activeHero=roster[1]');assert.equal(defeatFrame(.6),undefined);
run('activeHero=roster[0]; update(.26)');assert.equal(run('effects.length'),0);
assert.equal(run('updateHud()'),witchProgress-1);
console.log('PASS: Chimney Witch uses registered independent idle, gesture and defeat frames, static asset fallback, immediate combat credit and roster-safe effects.');
