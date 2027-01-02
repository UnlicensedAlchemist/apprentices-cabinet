'use strict';
const P=SnakePuzzle,$=id=>document.getElementById(id),canvas=$('canvas'),ctx=canvas.getContext('2d'),storage='familiarEntanglementsV1',motion=matchMedia('(prefers-reduced-motion: reduce)');
// Painted atlas: original approved watercolor swatches and head silhouettes.
const colors=[
 ['Lavender corn snake','#63506e','#bda1bd',.19],['Copper corn snake','#874528','#d6a578',.20],['Midnight kingsnake','#29374b','#eee3c8',.19],['Teal garter snake','#245851','#d6b66d',.17],['Plum ball python','#51334f','#d0aa60',.17],['Burgundy kingsnake','#783748','#e9d6b5',.18],['Emerald tree boa','#315d46','#c6d3b3',.21],['Ochre corn snake','#69452f','#d2b17b',.18]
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
let atlasReady=false,atlas,headProfiles=[];
function measureHeads(sheet){
 const c=document.createElement('canvas');c.width=256;c.height=384;const x=c.getContext('2d');x.drawImage(sheet,0,0);const data=x.getImageData(0,0,256,384).data;
 return Array.from({length:8},(_,row)=>{
  const cols=[];for(let sx=170;sx<246;sx++){
   let top=38,bottom=-1;for(let sy=0;sy<38;sy++){if(data[((row*48+sy)*256+sx)*4+3]>64){top=Math.min(top,sy);bottom=Math.max(bottom,sy)}}
   if(bottom>=top)cols.push({sx,top,bottom});
  }
  return cols;
 })
}
function drawJoinedHead(s,g,shift,r,dark,light,wiggle,highlight){
 const cols=headProfiles[s.color],len=g.length,row=s.color*48,back=.26,front=.25;
 const h=sample(g,len+shift),headAngle=tangent(g,len+shift);
 const headRadius=Math.max(.105,r*1.13);
 // Project the painted head onto the same spine as the neck. Each column
 // is centered on the actual path and its rear blends into the neck.
 if(atlasReady&&cols?.length){
  const first=cols[0].sx,last=cols.at(-1).sx,span=Math.max(1,last-first),maxHeight=Math.max(...cols.map(c=>c.bottom-c.top+1));
  for(const c of cols){
   const x=(c.sx-first)/span,offset=-back+(back+front)*x,u=len+shift+offset,p=sample(g,u),angle=tangent(g,u)+wiggle*x;
   const originalWidth=(c.bottom-c.top+1)/maxHeight;
   const neckWidth=widthAt(Math.max(0,len+offset),r,len),blend=Math.min(1,x/.27),w=neckWidth*(1-blend)+headRadius*originalWidth*blend;
   ctx.save();ctx.translate(...p);ctx.rotate(angle);
   ctx.globalAlpha=Math.min(1,x/.20+.15);
   if(highlight){ctx.shadowBlur=8;ctx.shadowColor='#e8ad25'}
   ctx.drawImage(atlas,c.sx,row+c.top,1,c.bottom-c.top+1,-.0065,-w,.0128,2*w);
   ctx.restore()
  }
 }else{ctx.save();ctx.translate(...h);ctx.rotate(headAngle+wiggle);ctx.beginPath();ctx.ellipse(.025,0,.22,headRadius,0,0,Math.PI*2);ctx.fillStyle=light;ctx.fill();ctx.strokeStyle=dark;ctx.stroke();ctx.restore()}
 const nose=sample(g,len+shift+front),a=headAngle+wiggle;
 ctx.save();ctx.translate(...nose);ctx.rotate(a);ctx.strokeStyle='#884c54';ctx.lineWidth=.013;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-.015,0);ctx.lineTo(.07,0);ctx.lineTo(.115,-.025);ctx.moveTo(.07,0);ctx.lineTo(.115,.025);ctx.stroke();ctx.restore()
}
const dirs=['right','down','left','up'];
let state={version:3,level:1,generator:3,removed:[]};
try{const raw=JSON.parse(localStorage.getItem(storage)||'null');if([1,2,3].includes(raw?.version)&&Number.isInteger(raw.level)&&raw.level>=1&&raw.level<=1000000){const removed=Array.isArray(raw.removed)?raw.removed:[],generator=raw.version===1?1:raw.generator===1?1:raw.generator===3?3:2;state={version:3,level:raw.level,generator:removed.length?generator:3,removed}}}catch{}
let board,remaining=[],geometry=new Map(),anim=null,blocked=null,hinted=null,raf=0,side=0,stationaryCanvas=null,stationaryKey="",boardEpoch=0;
function save(){try{localStorage.setItem(storage,JSON.stringify(state))}catch{}}
function say(text){$('status').textContent=text}
function configure(){
 boardEpoch++;board=P.generate(state.level,state.generator);state.removed=P.validHistory(board,state.removed);remaining=board.snakes.filter(s=>!state.removed.includes(s.id));
 geometry=new Map(board.snakes.map(s=>[s.id,route(s)]));anim=blocked=hinted=null;save();sync();requestDraw()
}
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function route(s){
 const nodes=s.path.map(([x,y])=>[x+.5,y+.5]),head=nodes.at(-1),d=P.DIR[s.dir];
 const first=nodes[0],second=nodes[1],tail=[first[0]-.30*(second[0]-first[0]),first[1]-.30*(second[1]-first[1])];
 // Add space within the tail cell, and give the spine flowing cubic curves
 // instead of a sequence of straight sticks with rounded corners.
 const controls=[tail,...nodes],pts=[tail],phase=s.id*1.71;
 const tang=controls.map((p,i)=>{
  if(i===controls.length-1)return d;
  if(i===0)return [second[0]-first[0],second[1]-first[1]];
  const a=controls[i-1],b=controls[i+1],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
  return [dx/len,dy/len]
 });
 for(let i=0;i<controls.length-1;i++){
  const a=controls[i],b=controls[i+1],len=dist(a,b),dx=(b[0]-a[0])/len,dy=(b[1]-a[1])/len,ta=tang[i],tb=tang[i+1];
  const c=[a[0]+ta[0]*len*.40,a[1]+ta[1]*len*.40],e=[b[0]-tb[0]*len*.40,b[1]-tb[1]*len*.40];
  for(let j=1;j<=24;j++){
   const t=j/24,u=1-t,amplitude=i===0?0:.13;
   const ripple=amplitude*Math.sin(Math.PI*t)**2*Math.sin(phase+i*1.65);
   pts.push([u*u*u*a[0]+3*u*u*t*c[0]+3*u*t*t*e[0]+t*t*t*b[0]-dy*ripple,u*u*u*a[1]+3*u*u*t*c[1]+3*u*t*t*e[1]+t*t*t*b[1]+dx*ripple]);
  }
 }
 const cumulative=[0];for(let i=1;i<pts.length;i++)cumulative.push(cumulative.at(-1)+dist(pts[i],pts[i-1]));return {pts,cumulative,length:cumulative.at(-1),dir:d}
}
// Feedback is visual only: deform a temporary copy of the spine. The
// puzzle path, hit target, original body proportions and save stay unchanged.
const BLOCKED_DURATION=600;
function blockedRoute(g,p){
 if(p<=0||p>=1)return g;
 const envelope=Math.sin(Math.PI*p),phase=p*Math.PI*5,pts=g.pts.map((v,i)=>{
  const t=g.cumulative[i]/g.length,a=g.pts[Math.max(0,i-1)],b=g.pts[Math.min(g.pts.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
  const amount=.115*envelope*(.45+.55*t)*Math.sin(phase-t*Math.PI*2.4);
  return [v[0]-dy/len*amount,v[1]+dx/len*amount]
 });
 const cumulative=[0];for(let i=1;i<pts.length;i++)cumulative.push(cumulative.at(-1)+dist(pts[i],pts[i-1]));
 const a=pts.at(-2),b=pts.at(-1),len=dist(a,b)||1;
 return {pts,cumulative,length:cumulative.at(-1),dir:[(b[0]-a[0])/len,(b[1]-a[1])/len]}
}
function sample(g,t){if(t>=g.length){const h=g.pts.at(-1),d=g.dir;return [h[0]+(t-g.length)*d[0],h[1]+(t-g.length)*d[1]]}if(t<=0)return g.pts[0];let j=1;while(g.cumulative[j]<t)j++;return lerp(g.pts[j-1],g.pts[j],(t-g.cumulative[j-1])/(g.cumulative[j]-g.cumulative[j-1]))}
function tangent(g,t){const a=sample(g,Math.max(0,t-.024)),b=sample(g,t+.024);return Math.atan2(b[1]-a[1],b[0]-a[0])}
function shape(points){ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath()}
function widthAt(t,r,length){
 const x=Math.max(0,Math.min(1,t/length)),tail=Math.min(1,x/.27),neck=Math.min(1,(1-x)/.26);
 return r*(.045+.955*Math.sin(tail*Math.PI/2)**.85)*(.49+.51*Math.sin(neck*Math.PI/2))*(.84+.16*Math.sin(Math.PI*x));
}
function bodyShape(g,shift,r){const left=[],right=[],end=g.length-.07,steps=Math.max(1,Math.ceil(end/.025));for(let j=0;j<=steps;j++){const t=end*j/steps,p=sample(g,t+shift),a=tangent(g,t+shift),w=widthAt(t,r,g.length);left.push([p[0]-Math.sin(a)*w,p[1]+Math.cos(a)*w]);right.push([p[0]+Math.sin(a)*w,p[1]-Math.cos(a)*w])}return left.concat(right.reverse())}
function drawSnake(s,shift=0,wiggle=0,highlight=false,visualRoute=null){
 const g=visualRoute||geometry.get(s.id),[name,dark,light,base]=colors[s.color],r=Math.min(base,.19)*.56*(g.length<1.65?.70:1),pts=bodyShape(g,shift,r),row=s.color*48;
 ctx.save();ctx.lineJoin='round';shape(pts);
 ctx.shadowColor=highlight?'#d8a027':'#49332166';ctx.shadowBlur=highlight?13:2;ctx.strokeStyle=highlight?'#d9a62d':dark;ctx.lineWidth=highlight?.095:.018;ctx.stroke();ctx.shadowBlur=0;
 ctx.fillStyle=dark;ctx.fill();ctx.save();shape(pts);ctx.clip();
 // Paint follows the curved spine; narrow flanks are shaded so the snake
 // reads as round, not as a solid flat slab.
 for(let t=0;t<=g.length-.05;t+=.027){
   const u=t+shift,p=sample(g,u),a=tangent(g,u),w=widthAt(t,r,g.length);
   ctx.save();ctx.translate(...p);ctx.rotate(a);
   if(atlasReady){const sx=Math.min(157,Math.floor(t*90)%160);ctx.drawImage(atlas,sx,row,3,24,-.032,-w-.014,.064,2*w+.028)}
   else{ctx.fillStyle=light;ctx.fillRect(-.032,-w,.064,w*2)}
   const shade=ctx.createLinearGradient(0,-w,0,w);shade.addColorStop(0,'rgba(31,18,16,.38)');shade.addColorStop(.22,'rgba(255,245,214,.06)');shade.addColorStop(.44,'rgba(255,245,214,.19)');shade.addColorStop(.66,'rgba(255,245,214,0)');shade.addColorStop(1,'rgba(25,15,13,.30)');ctx.fillStyle=shade;ctx.fillRect(-.016,-w,.032,2*w);
   ctx.restore()
 }
 ctx.restore();shape(pts);ctx.strokeStyle=dark+'aa';ctx.lineWidth=.009;ctx.stroke();
 drawJoinedHead(s,g,shift,r,dark,light,wiggle,highlight);
 ctx.restore()
}
function render(now){
 raf=0;if(!side)return;
 if(blocked&&now-blocked.start>=BLOCKED_DURATION)blocked=null;
 const moving=anim,wiggleSnake=!moving&&blocked?remaining.find(s=>s.id===blocked.id):null,exclude=moving?.id??wiggleSnake?.id;
 const key=[boardEpoch,side,atlasReady,hinted,exclude,remaining.map(s=>s.id).join(",")].join("|");
 // Larger puzzles may have dozens of snakes. Paint stationary snakes once
 // per board/selection/resize change instead of repainting every animation frame.
 if(stationaryKey!==key||!stationaryCanvas){
  ctx.setTransform(side/board.n,0,0,side/board.n,0,0);ctx.clearRect(0,0,board.n,board.n);
  ctx.strokeStyle='#89694025';ctx.lineWidth=.015;for(let i=1;i<board.n;i++){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,board.n);ctx.moveTo(0,i);ctx.lineTo(board.n,i);ctx.stroke()}
  for(const s of remaining)if(s.id!==exclude)drawSnake(s,0,0,hinted===s.id);
  stationaryCanvas??=document.createElement('canvas');if(stationaryCanvas.width!==side||stationaryCanvas.height!==side){stationaryCanvas.width=side;stationaryCanvas.height=side}
  const sc=stationaryCanvas.getContext('2d');sc.clearRect(0,0,side,side);sc.drawImage(canvas,0,0);stationaryKey=key;
 }else{
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,side,side);ctx.drawImage(stationaryCanvas,0,0);
 }
 ctx.setTransform(side/board.n,0,0,side/board.n,0,0);
 if(wiggleSnake){const p=Math.max(0,Math.min(1,(now-blocked.start)/BLOCKED_DURATION));const g=geometry.get(wiggleSnake.id);drawSnake(wiggleSnake,0,0,motion.matches||hinted===wiggleSnake.id,motion.matches?g:blockedRoute(g,p))}
 if(moving){const p=Math.min(1,(now-moving.start)/moving.duration);drawSnake(moving.snake,moving.distance*(p*p*(3-2*p)),0,false);if(p===1){state.removed.push(moving.id);remaining=remaining.filter(s=>s.id!==moving.id);anim=null;save();sync();say(remaining.length?'Snake freed!':'All snakes are free!');requestDraw()}}
 if(anim||blocked)requestDraw()
}
function requestDraw(){if(!raf)raf=requestAnimationFrame(render)}
function resize(){const r=canvas.getBoundingClientRect();side=Math.max(1,Math.round(r.width*Math.min(devicePixelRatio||1,2)));canvas.width=canvas.height=side;stationaryKey="";requestDraw()}
function sync(){
 $('level').textContent=state.level;$('level').setAttribute('aria-label','Puzzle '+state.level);$('undo').disabled=!!anim||!state.removed.length;$('hint').disabled=!!anim||!remaining.length;$('win').hidden=remaining.length!==0;
 const root=$('headControls');root.replaceChildren();
 for(const s of remaining){const [x,y]=s.path.at(-1),b=document.createElement('button');b.className='head-target';b.type='button';b.setAttribute('aria-label',colors[s.color][0]+', facing '+dirs[s.dir]+', row '+(y+1)+', column '+(x+1));b.style.left=(x+.5)/board.n*100+'%';b.style.top=(y+.5)/board.n*100+'%';b.style.width=b.style.height=100/board.n*.85+'%';b.disabled=!!anim;b.onclick=()=>trySnake(s);root.append(b)}
}
function trySnake(s){
 if(anim||!remaining.includes(s)||$('settings').open)return;hinted=null;
 if(!P.canExit(s,remaining,board.n)){blocked={id:s.id,start:performance.now()};say('Another snake is in the way. Try a different one.');requestDraw();return}
 if(motion.matches){blocked=null;state.removed.push(s.id);remaining=remaining.filter(t=>t!==s);save();sync();requestDraw();say(remaining.length?'Snake freed!':'All snakes are free!');return}
 const g=geometry.get(s.id),h=g.pts.at(-1),d=g.dir,edge=d[0]>0?board.n-h[0]:d[0]<0?h[0]:d[1]>0?board.n-h[1]:h[1],distance=edge+g.length+.8;
 anim={id:s.id,snake:s,start:performance.now(),distance,duration:Math.min(950,400+distance*42)};blocked=null;sync();requestDraw()
}
function distanceSegment(q,a,b){const x=b[0]-a[0],y=b[1]-a[1],l=x*x+y*y,t=l?Math.max(0,Math.min(1,((q[0]-a[0])*x+(q[1]-a[1])*y)/l)):0;return dist(q,[a[0]+t*x,a[1]+t*y])}
canvas.addEventListener('pointerup',e=>{if(anim)return;const r=canvas.getBoundingClientRect(),q=[(e.clientX-r.left)/r.width*board.n,(e.clientY-r.top)/r.height*board.n];let best=null,near=.64;for(const s of remaining){const g=geometry.get(s.id);for(let j=1;j<g.pts.length;j++){const d=distanceSegment(q,g.pts[j-1],g.pts[j]);if(d<near){near=d;best=s}}}if(best)trySnake(best)});
$('undo').onclick=()=>{if(anim||!state.removed.length)return;state.removed.pop();configure();say('One snake returned')};
$('hint').onclick=()=>{if(anim)return;const s=remaining.find(s=>P.canExit(s,remaining,board.n));if(s){hinted=s.id;requestDraw();say(colors[s.color][0]+' can leave')}};
$('next').onclick=()=>{if(remaining.length)return;state.level=Math.min(1000000,state.level+1);state.generator=3;state.removed=[];configure();say('Next puzzle')};
$('gear').onclick=()=>$('settings').showModal();$('close').onclick=()=>$('settings').close();
$('restart').onclick=()=>{state.generator=3;state.removed=[];configure();$('settings').close()};
$('reset').onclick=()=>{if(confirm('Start again from puzzle one?')){state={version:3,level:1,generator:3,removed:[]};configure();$('settings').close()}};
atlas=new Image();atlas.onload=()=>{try{atlas=cabinetAtlas(atlas);headProfiles=measureHeads(atlas)}catch{/* Original painted source remains usable if recoloring is unavailable. */}atlasReady=true;requestDraw()};atlas.src="assets/species-atlas.webp";
configure();new ResizeObserver(resize).observe(canvas);resize();
