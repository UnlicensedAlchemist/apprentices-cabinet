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
class Image {constructor(){this.complete=true;this.naturalWidth=300;this.naturalHeight=100;}}
function load(){
 const document={getElementById:$,createElement:()=>new El()};
 const window={devicePixelRatio:1,addEventListener(){}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../shop.js'),'utf8'),{KittyJewelry:api,document,window,localStorage,Image});
}
const saved=()=>JSON.parse(data.get(api.KEY));
load();assert.equal($('tray').children.length,6);assert.equal($('next').hidden,true);assert.match($('cat').src,/cat-front/);assert.equal($('necklace').hidden,false);
function tap(g){const b=$('tray').children.find(x=>x.dataset.gem===g);b.emit('pointerdown',{button:0,pointerId:1,clientX:20,clientY:480});b.emit('pointerup',{pointerId:1,clientX:20,clientY:480})}
tap('ruby');assert.match($('cat').src,/cat-front/);assert.equal($('necklace').hidden,false);assert.equal(saved().slots[0],'ruby');assert.equal($('slots').children[0].children[0].children[1].src,'assets/mount-ruby.webp');assert.match($('slots').children[0].className,/attention/);assert.equal($('next').hidden,true);
$('slots').children[0].onclick();assert.equal(saved().slots[0],null);assert.equal($('slots').children[0].children[0].children[0].src,'assets/mount-empty.webp');
const b=$('tray').children.find(x=>x.dataset.gem==='diamond');b.emit('pointerdown',{button:0,pointerId:2,clientX:20,clientY:480});b.emit('pointermove',{pointerId:2,clientX:450,clientY:250});assert.equal($('ghost').hidden,false);b.emit('pointerup',{pointerId:2,clientX:450,clientY:250});assert.equal($('ghost').hidden,true);assert.equal($('next').hidden,false);assert.match($('cat').src,/cat-front/);assert.equal($('thankAudio').played,1);assert.equal($('slots').children[0].children[0].children[1].src,'assets/mount-diamond.webp');
$('next').onclick();assert.equal(saved().index,1);assert.equal($('next').hidden,true);assert.match($('cat').src,/cat-front/);
$('gear').onclick();assert.equal($('settings').open,true);$('sound').onclick();assert.equal(saved().muted,true);$('reset').onclick();assert.equal($('confirmation').hidden,false);$('cancel').onclick();assert.equal($('confirmation').hidden,true);assert.equal(saved().index,1);$('reset').onclick();$('confirm').onclick();assert.equal(saved().index,0);assert.equal(saved().muted,true);assert.equal(data.get('unrelated'),'preserve');assert.equal($('settings').open,false);
console.log('PASS: pointer tap, drag, corrections, reveal, thank-you playback invocation, next customer, settings, reset and isolation (mock DOM).');

// Exercise the visual layout from one through six gems at small and large pose sizes.
// The mock checks geometry and mount markup, not browser rendering or physical touch.
for(const w of [220,400,650]){
 for(const index of [0,2,4,9,12,18]){
   const order=api.orderFor(index),initial=api.init(index,true);
   const arranged=Object.entries(order).flatMap(([g,n])=>Array(n).fill(g)).reverse();
   let emptyPositions;
   for(const front of [false,true]){
     const h=w*390/335;
     for(const key of Object.keys(ids))delete ids[key];
     const s=api.init(index,true);
     if(front)s.slots=arranged.slice();
     data.set(api.KEY,JSON.stringify(s));
     $('pose').getBoundingClientRect=()=>({left:0,top:0,right:w,bottom:h,width:w,height:h});
     load();
     assert.equal($('cat').src,'assets/cat-front.webp');
     const settings=$('slots').children;
     assert.equal(settings.length,initial.slots.length);
     const actualPositions=settings.map(b=>[b.style.left,b.style.top,b.style['--mount-height'],b.style['--mount-angle']]);
     if(front)assert.deepEqual(actualPositions,emptyPositions);else emptyPositions=actualPositions;
     let prev=null;
     for(let i=0;i<settings.length;i++){
       const b=settings[i],mount=b.children[0],paint=parseFloat(b.style['--mount-width']),height=parseFloat(b.style['--mount-height']),hit=parseFloat(b.style['--slot-hit']);
       const x=parseFloat(b.style.left)/100*w,y=parseFloat(b.style.top)/100*h;
       assert.equal(mount.className,'mount');
       const art=mount.children.at(-1);
       assert.equal(art.className,'mount-art');
       assert.equal(art.src,'assets/mount-'+(front?arranged[i]:'empty')+'.webp');
       assert(height<=h*.105+1e-6&&hit>=paint);
       assert(parseFloat(b.style['--frame-y'])<0&&parseFloat(b.style['--frame-height'])>height);
       assert(x>0&&x<w&&y>0&&y<h);
       if(prev)assert(x-prev.x>=paint-1e-6&&x-prev.x>=hit-1e-6);
       if(front){assert.equal(mount.children[0].src,'assets/'+arranged[i]+'.webp');assert.equal(mount.children[0].className,'mounted-gem')}
       prev={x,y};
     }
   }
 }
}
console.log('PASS: uninterrupted front-facing pose, close-fit cropped settings, independent touch targets, non-overlapping placement and stable positions/sequence before and after completion at varied pose sizes.');
