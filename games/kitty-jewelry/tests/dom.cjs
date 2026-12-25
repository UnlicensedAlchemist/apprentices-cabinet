const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const api=require('../game.js');
class El {
 constructor(){this.children=[];this.hidden=false;this.style={setProperty(k,v){this[k]=v}};this.dataset={};this.attrs={};this.listeners={};this.className='';this.classList={add:n=>{this.className+=' '+n},toggle:(n,s)=>{const a=this.className.split(' ').filter(x=>x!==n);if(s)a.push(n);this.className=a.join(' ')}};}
 append(...els){this.children.push(...els)} replaceChildren(){this.children=[]}
 setAttribute(k,v){this.attrs[k]=v} addEventListener(k,v){this.listeners[k]=v}
 emit(k,e){this.listeners[k]?.(e)} focus(){} setPointerCapture(){} pause(){} play(){this.played=(this.played||0)+1;return Promise.resolve()}
 showModal(){this.open=true} close(){this.open=false;this.emit('close')}
 getContext(){return new Proxy({}, {get:()=>()=>{},set:()=>true})}
 getBoundingClientRect(){return {left:100,top:100,right:500,bottom:400,width:400,height:300}}
}
const ids={};const $=id=>ids[id]??=new El();
const data=new Map([['unrelated','preserve']]);
const localStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
function load(){const document={getElementById:$,createElement:()=>new El()};const window={devicePixelRatio:1,addEventListener(){}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../shop.js'),'utf8'),{KittyJewelry:api,document,window,localStorage})}
const saved=()=>JSON.parse(data.get(api.KEY));
load();assert.equal($('tray').children.length,6);assert.equal($('next').hidden,true);
function tap(g){const b=$('tray').children.find(x=>x.dataset.gem===g);b.emit('pointerdown',{button:0,pointerId:1,clientX:20,clientY:480});b.emit('pointerup',{pointerId:1,clientX:20,clientY:480})}
tap('ruby');assert.equal(saved().slots[0],'ruby');assert.match($('slots').children[0].className,/attention/);assert.equal($('next').hidden,true);
$('slots').children[0].onclick();assert.equal(saved().slots[0],null);
const b=$('tray').children.find(x=>x.dataset.gem==='diamond');b.emit('pointerdown',{button:0,pointerId:2,clientX:20,clientY:480});b.emit('pointermove',{pointerId:2,clientX:450,clientY:250});assert.equal($('ghost').hidden,false);b.emit('pointerup',{pointerId:2,clientX:450,clientY:250});assert.equal($('ghost').hidden,true);assert.equal($('next').hidden,false);assert.match($('cat').src,/cat-front/);assert.equal($('thankAudio').played,1);
$('next').onclick();assert.equal(saved().index,1);assert.equal($('next').hidden,true);assert.match($('cat').src,/cat-side/);
$('gear').onclick();assert.equal($('settings').open,true);$('sound').onclick();assert.equal(saved().muted,true);$('reset').onclick();assert.equal($('confirmation').hidden,false);$('cancel').onclick();assert.equal($('confirmation').hidden,true);assert.equal(saved().index,1);$('reset').onclick();$('confirm').onclick();assert.equal(saved().index,0);assert.equal(saved().muted,true);assert.equal(data.get('unrelated'),'preserve');assert.equal($('settings').open,false);
console.log('PASS: pointer tap, drag, corrections, reveal, thank-you playback invocation, next customer, settings, reset and isolation (mock DOM).');
