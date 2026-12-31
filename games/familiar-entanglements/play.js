'use strict';
const P=SnakePuzzle,$=id=>document.getElementById(id),canvas=$('canvas'),ctx=canvas.getContext('2d'),storage='familiarEntanglementsV1',motion=matchMedia('(prefers-reduced-motion: reduce)');
// Painted atlas: original approved watercolor swatches and head silhouettes.
const colors=[
 ['Lavender corn snake','#63506e','#bda1bd',.19],['Copper corn snake','#874528','#d6a578',.20],['Midnight kingsnake','#29374b','#eee3c8',.19],['Teal garter snake','#245851','#d6b66d',.17],['Plum ball python','#51334f','#d0aa60',.24],['Burgundy kingsnake','#783748','#e9d6b5',.18],['Emerald tree boa','#315d46','#c6d3b3',.21],['Ochre corn snake','#69452f','#d2b17b',.18]
];
// The painted source stays unchanged. Map its individual scale shading to
// Cabinet colors once, at load time; keep the silhouettes and pattern positions.
const palettes=[
 [[0,'#18131e'],[70,'#4e3c60'],[112,'#84648b'],[162,'#bd9dbd'],[220,'#e8d8d9'],[255,'#fffaed']],
 [[0,'#241714'],[66,'#753720'],[110,'#ae633b'],[162,'#d89853'],[220,'#f2d0a2'],[255,'#fff6df']],
 [[0,'#101622'],[54,'#24324a'],[100,'#41536b'],[145,'#85889a'],[190,'#ddcdae'],[235,'#f4ead4'],[255,'#fffaf0']],
 [[0,'#122723'],[58,'#244c48'],[95,'#34756e'],[138,'#5c8a75'],[175,'#c5a34c'],[220,'#f0d692'],[255,'#fff9d9']],
 [[0,'#241823'],[60,'#52304d'],[96,'#794768'],[128,'#a37873'],[162,'#c39b52'],[218,'#eacb86'],[255,'#fff5d7']],
 [[0,'#211b25'],[56,'#47323c'],[100,'#8d384b'],[145,'#aa6270'],[185,'#dfbc96'],[225,'#f0dfbe'],[255,'#fff8e7']],
 [[0,'#14271e'],[72,'#285840'],[115,'#458563'],[155,'#7ca181'],[200,'#bccbad'],[245,'#e9ecd7'],[255,'#faf8e5']],
 [[0,'#241910'],[70,'#69432e'],[115,'#9a6b43'],[165,'#c5a069'],[220,'#e8d3a6'],[255,'#fff5df']]
].map(stops=>stops.map(([l,hex])=>[l,[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))]));
function cabinetAtlas(source){
 const sheet=document.createElement('canvas');sheet.width=source.naturalWidth||source.width;sheet.height=source.naturalHeight||source.height;
 const brush=sheet.getContext('2d',{willReadFrequently:true});brush.drawImage(source,0,0);
 const pixels=brush.getImageData(0,0,sheet.width,sheet.height),data=pixels.data;
 for(let y=0;y<sheet.height;y++){
  const species=Math.floor(y/48),stops=palettes[species];if(!stops)continue;
  for(let x=0;x<sheet.width;x++){
   const i=(y*sheet.width+x)*4;if(!data[i+3])continue;
   const r=data[i],g=data[i+1],b=data[i+2],l=.2126*r+.7152*g+.0722*b;
   let j=1;while(j<stops.length-1&&l>stops[j][0])j++;
   const [a,lo]=stops[j-1],[z,hi]=stops[j],t=(l-a)/(z-a);
   // Retain a little pigment variation and keep near-black ink details.
   const mix=species===1?.72:.94;
   for(let k=0;k<3;k++)data[i+k]=Math.round(data[i+k]*(1-mix)+(lo[k]+(hi[k]-lo[k])*t)*mix);
  }
 }
 brush.putImageData(pixels,0,0);return sheet;
}
let atlasReady=false,atlas;
const dirs=['right','down','left','up'];
let state={version:2,level:1,generator:2,removed:[]};
try{const raw=JSON.parse(localStorage.getItem(storage)||'null');if((raw?.version===1||raw?.version===2)&&Number.isInteger(raw.level)&&raw.level>=1&&raw.level<=1000000)state={version:2,level:raw.level,generator:raw.version===1?1:raw.generator===1?1:2,removed:raw.removed}}catch{}
let board,remaining=[],geometry=new Map(),anim=null,blocked=null,hinted=null,raf=0,side=0;
function save(){try{localStorage.setItem(storage,JSON.stringify(state))}catch{}}
function say(text){$('status').textContent=text}
function configure(){
 board=P.generate(state.level,state.generator);state.removed=P.validHistory(board,state.removed);remaining=board.snakes.filter(s=>!state.removed.includes(s.id));
 geometry=new Map(board.snakes.map(s=>[s.id,route(s)]));anim=blocked=hinted=null;save();sync();requestDraw()
}
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function route(s){
 const nodes=s.path.map(([x,y],i)=>{const p=[x+.5,y+.5];if(i>0&&i<s.path.length-2){const a=s.path[i-1],b=s.path[i+1],dx=b[0]-a[0],dy=b[1]-a[1];if(dx===0||dy===0){const wobble=.13*Math.sin(i*2.1+s.id);p[0]-=dy/2*wobble;p[1]+=dx/2*wobble}}return p}),pts=[nodes[0]];
 for(let i=1;i<nodes.length-1;i++){const a=nodes[i-1],b=nodes[i],c=nodes[i+1];const v=lerp(b,a,.40),w=lerp(b,c,.40);pts.push(v);for(let j=1;j<=8;j++){const t=j/8;pts.push(lerp(lerp(v,b,t),lerp(b,w,t),t))}}
 pts.push(nodes.at(-1));
 const cumulative=[0];for(let i=1;i<pts.length;i++)cumulative.push(cumulative.at(-1)+dist(pts[i],pts[i-1]));return {pts,cumulative,length:cumulative.at(-1),dir:P.DIR[s.dir]}
}
function sample(g,t){if(t>=g.length){const h=g.pts.at(-1),d=g.dir;return [h[0]+(t-g.length)*d[0],h[1]+(t-g.length)*d[1]]}if(t<=0)return g.pts[0];let j=1;while(g.cumulative[j]<t)j++;return lerp(g.pts[j-1],g.pts[j],(t-g.cumulative[j-1])/(g.cumulative[j]-g.cumulative[j-1]))}
function tangent(g,t){const a=sample(g,Math.max(0,t-.025)),b=sample(g,t+.025);return Math.atan2(b[1]-a[1],b[0]-a[0])}
function shape(points){ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath()}
function widthAt(t,r,length){return r*(.035+.965*Math.min(1,t/1.15)**.65)*(.78+.22*Math.min(1,Math.max(0,length-t)/.43))}
function bodyShape(g,shift,r){const left=[],right=[],steps=Math.max(1,Math.ceil(g.length/.045));for(let j=0;j<=steps;j++){const t=g.length*j/steps,p=sample(g,t+shift),a=tangent(g,t+shift),w=widthAt(t,r,g.length);left.push([p[0]-Math.sin(a)*w,p[1]+Math.cos(a)*w]);right.push([p[0]+Math.sin(a)*w,p[1]-Math.cos(a)*w])}return left.concat(right.reverse())}
function drawSnake(s,shift=0,wiggle=0,highlight=false){
 const g=geometry.get(s.id),[name,dark,light,r]=colors[s.color],pts=bodyShape(g,shift,r),row=s.color*48;
 ctx.save();ctx.lineJoin='round';shape(pts);
 ctx.shadowColor=highlight?'#d8a027':'#49332166';ctx.shadowBlur=highlight?13:3;ctx.strokeStyle=highlight?'#d9a62d':dark;ctx.lineWidth=highlight?.12:.025;ctx.stroke();ctx.shadowBlur=0;
 ctx.fillStyle=dark;ctx.fill();ctx.save();shape(pts);ctx.clip();
 // Paint strip follows the rounded spine, tapering to a fine tail.
 for(let t=0;t<=g.length+.035;t+=.052){
   const u=t+shift,p=sample(g,u),a=tangent(g,u),w=widthAt(t,r,g.length);
   ctx.save();ctx.translate(...p);ctx.rotate(a);
   if(atlasReady){const sx=Math.min(155,Math.floor(t*63)%160);ctx.drawImage(atlas,sx,row,5,24,-.065,-w-.025,.13,2*w+.05)}
   else {ctx.fillStyle=light;ctx.globalAlpha=.65;ctx.fillRect(-.065,-w*.75,.13,w*1.5)}
   ctx.restore()
 }
 ctx.restore();
 shape(pts);ctx.strokeStyle=dark+'b0';ctx.lineWidth=.018;ctx.stroke();
 const u=g.length+shift,h=sample(g,u),a=tangent(g,u)+wiggle,headHeight=r*2.45;
 ctx.translate(...h);ctx.rotate(a);
 if(highlight){ctx.shadowBlur=12;ctx.shadowColor='#e8ad25'}
 if(atlasReady){ctx.drawImage(atlas,170,row,76,38,-.33,-headHeight/2,.68,headHeight)}
 else {ctx.beginPath();ctx.ellipse(0,0,.29,headHeight/2,0,0,Math.PI*2);ctx.fillStyle=light;ctx.fill();ctx.strokeStyle=dark;ctx.stroke();ctx.fillStyle='#2c2523';ctx.beginPath();ctx.ellipse(.13,-headHeight*.24,.035,.035,0,0,Math.PI*2);ctx.fill()}
 ctx.restore()
}
function render(now){
 raf=0;if(!side)return;ctx.setTransform(side/board.n,0,0,side/board.n,0,0);ctx.clearRect(0,0,board.n,board.n);
 // Faint lattice cues aid direction without competing with the illustration.
 ctx.strokeStyle='#89694025';ctx.lineWidth=.015;for(let i=1;i<board.n;i++){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,board.n);ctx.moveTo(0,i);ctx.lineTo(board.n,i);ctx.stroke()}
 const moving=anim;
 for(const s of remaining){if(moving?.id===s.id)continue;let wig=0;if(blocked?.id===s.id)wig=Math.sin((now-blocked.start)/48)*.12*(1-Math.min(1,(now-blocked.start)/320));drawSnake(s,0,wig,hinted===s.id)}
 if(moving){const p=Math.min(1,(now-moving.start)/moving.duration);drawSnake(moving.snake,moving.distance*(p*p*(3-2*p)),0,false);if(p===1){state.removed.push(moving.id);remaining=remaining.filter(s=>s.id!==moving.id);anim=null;save();sync();say(remaining.length?'Snake freed!':'All snakes are free!');requestDraw()}}
 if(blocked&&now-blocked.start>=320)blocked=null;if(anim||blocked)requestDraw()
}
function requestDraw(){if(!raf)raf=requestAnimationFrame(render)}
function resize(){const r=canvas.getBoundingClientRect();side=Math.max(1,Math.round(r.width*Math.min(devicePixelRatio||1,2)));canvas.width=canvas.height=side;requestDraw()}
function sync(){
 $('level').textContent=state.level;$('level').setAttribute('aria-label','Puzzle '+state.level);$('undo').disabled=!!anim||!state.removed.length;$('hint').disabled=!!anim||!remaining.length;$('win').hidden=remaining.length!==0;
 const root=$('headControls');root.replaceChildren();
 for(const s of remaining){const [x,y]=s.path.at(-1),b=document.createElement('button');b.className='head-target';b.type='button';b.setAttribute('aria-label',colors[s.color][0]+', facing '+dirs[s.dir]+', row '+(y+1)+', column '+(x+1));b.style.left=(x+.5)/board.n*100+'%';b.style.top=(y+.5)/board.n*100+'%';b.style.width=b.style.height=100/board.n*.85+'%';b.disabled=!!anim;b.onclick=()=>trySnake(s);root.append(b)}
}
function trySnake(s){
 if(anim||!remaining.includes(s)||$('settings').open)return;hinted=null;
 if(!P.canExit(s,remaining,board.n)){blocked={id:s.id,start:performance.now()};say('Another snake is in the way. Try a different one.');requestDraw();return}
 if(motion.matches){state.removed.push(s.id);remaining=remaining.filter(t=>t!==s);save();sync();requestDraw();say(remaining.length?'Snake freed!':'All snakes are free!');return}
 const g=geometry.get(s.id),h=g.pts.at(-1),d=g.dir,edge=d[0]>0?board.n-h[0]:d[0]<0?h[0]:d[1]>0?board.n-h[1]:h[1],distance=edge+g.length+.8;
 anim={id:s.id,snake:s,start:performance.now(),distance,duration:Math.min(950,400+distance*42)};blocked=null;sync();requestDraw()
}
function distanceSegment(q,a,b){const x=b[0]-a[0],y=b[1]-a[1],l=x*x+y*y,t=l?Math.max(0,Math.min(1,((q[0]-a[0])*x+(q[1]-a[1])*y)/l)):0;return dist(q,[a[0]+t*x,a[1]+t*y])}
canvas.addEventListener('pointerup',e=>{if(anim)return;const r=canvas.getBoundingClientRect(),q=[(e.clientX-r.left)/r.width*board.n,(e.clientY-r.top)/r.height*board.n];let best=null,near=.64;for(const s of remaining){const g=geometry.get(s.id);for(let j=1;j<g.pts.length;j++){const d=distanceSegment(q,g.pts[j-1],g.pts[j]);if(d<near){near=d;best=s}}}if(best)trySnake(best)});
$('undo').onclick=()=>{if(anim||!state.removed.length)return;state.removed.pop();configure();say('One snake returned')};
$('hint').onclick=()=>{if(anim)return;const s=remaining.find(s=>P.canExit(s,remaining,board.n));if(s){hinted=s.id;requestDraw();say(colors[s.color][0]+' can leave')}};
$('next').onclick=()=>{if(remaining.length)return;state.level=Math.min(1000000,state.level+1);state.generator=2;state.removed=[];configure();say('Next puzzle')};
$('gear').onclick=()=>$('settings').showModal();$('close').onclick=()=>$('settings').close();
$('restart').onclick=()=>{state.removed=[];configure();$('settings').close()};
$('reset').onclick=()=>{if(confirm('Start again from puzzle one?')){state={version:2,level:1,generator:2,removed:[]};configure();$('settings').close()}};
atlas=new Image();atlas.onload=()=>{try{atlas=cabinetAtlas(atlas)}catch{/* Original painted source remains usable if recoloring is unavailable. */}atlasReady=true;requestDraw()};atlas.src="assets/species-atlas.webp";
configure();new ResizeObserver(resize).observe(canvas);resize();
