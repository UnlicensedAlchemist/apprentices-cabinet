'use strict';
const P=SnakePuzzle,$=id=>document.getElementById(id),canvas=$('canvas'),ctx=canvas.getContext('2d'),storage='familiarEntanglementsV1',motion=matchMedia('(prefers-reduced-motion: reduce)');
const colors=[
 ['Emerald','#245f4f','#88b59a','#b9d2a0','#254a36'],['Amethyst','#6b4387','#bb9aca','#e7c8e7','#483053'],['Ruby','#963f50','#dc8a89','#f4c29e','#612c36'],['Sapphire','#356a91','#93bdcb','#d0e6d7','#25445f'],['Amber','#9a601f','#e1ad5d','#ffe1a6','#664118'],['Jade','#547b35','#aabd65','#e4df9b','#344d25'],['Rose','#ad5e83','#e7aabb','#f8d8c4','#6f3a55'],['Turquoise','#227f80','#76c4bc','#b4e5d0','#225359']
];
const dirs=['right','down','left','up'];
let state={version:1,level:1,removed:[]};
try{const raw=JSON.parse(localStorage.getItem(storage)||'null');if(raw?.version===1&&Number.isInteger(raw.level)&&raw.level>=1&&raw.level<=1000000)state={version:1,level:raw.level,removed:raw.removed}}catch{}
let board,remaining=[],geometry=new Map(),anim=null,blocked=null,hinted=null,raf=0,side=0;
function save(){try{localStorage.setItem(storage,JSON.stringify(state))}catch{}}
function say(text){$('status').textContent=text}
function configure(){
 board=P.generate(state.level);state.removed=P.validHistory(board,state.removed);remaining=board.snakes.filter(s=>!state.removed.includes(s.id));
 geometry=new Map(board.snakes.map(s=>[s.id,route(s)]));anim=blocked=hinted=null;save();sync();requestDraw()
}
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function route(s){
 const nodes=s.path.map(([x,y])=>[x+.5,y+.5]),pts=[nodes[0]];
 for(let i=1;i<nodes.length-1;i++){const a=nodes[i-1],b=nodes[i],c=nodes[i+1];const v=lerp(b,a,.22),w=lerp(b,c,.22);pts.push(v);for(let j=1;j<=8;j++){const t=j/8;pts.push(lerp(lerp(v,b,t),lerp(b,w,t),t))}}
 pts.push(nodes.at(-1));
 const cumulative=[0];for(let i=1;i<pts.length;i++)cumulative.push(cumulative.at(-1)+dist(pts[i],pts[i-1]));return {pts,cumulative,length:cumulative.at(-1),dir:P.DIR[s.dir]}
}
function sample(g,t){if(t>=g.length){const h=g.pts.at(-1),d=g.dir;return [h[0]+(t-g.length)*d[0],h[1]+(t-g.length)*d[1]]}if(t<=0)return g.pts[0];let j=1;while(g.cumulative[j]<t)j++;return lerp(g.pts[j-1],g.pts[j],(t-g.cumulative[j-1])/(g.cumulative[j]-g.cumulative[j-1]))}
function tangent(g,t){const a=sample(g,Math.max(0,t-.025)),b=sample(g,t+.025);return Math.atan2(b[1]-a[1],b[0]-a[0])}
function shape(points){ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath()}
function widthAt(t){return .34*Math.min(1,.26+t*2.3)}
function bodyShape(g,shift){const left=[],right=[];for(let j=0;j<=Math.ceil(g.length/.055);j++){const t=g.length*j/Math.ceil(g.length/.055),p=sample(g,t+shift),a=tangent(g,t+shift),w=widthAt(t);left.push([p[0]-Math.sin(a)*w,p[1]+Math.cos(a)*w]);right.push([p[0]+Math.sin(a)*w,p[1]-Math.cos(a)*w])}return left.concat(right.reverse())}
function ellipse(x,y,rx,ry,fill,stroke=null,lw=.02){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke()}}
function strokeLine(points,color,lw){ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.strokeStyle=color;ctx.lineWidth=lw;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke()}
function drawSnake(s,shift=0,wiggle=0,highlight=false){
 const g=geometry.get(s.id),[name,dark,mid,light,outline]=colors[s.color],pts=bodyShape(g,shift);
 ctx.save();ctx.lineJoin='round';
 if(highlight){ctx.shadowColor='#c8912b';ctx.shadowBlur=12;shape(pts);ctx.strokeStyle='#d5a52e';ctx.lineWidth=.14;ctx.stroke();ctx.shadowBlur=0}
 shape(pts);ctx.fillStyle=dark;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=.048;ctx.stroke();
 ctx.save();shape(pts);ctx.clip();
 // Layered bands and tessellated inked scales are drawn along each moving spine, not baked puzzle tiles.
 const start=shift;
 for(let t=0;t<g.length;t+=.18){
   const u=t+start,p=sample(g,u),a=tangent(g,u),w=widthAt(t);
   ctx.save();ctx.translate(...p);ctx.rotate(a);
   const grad=ctx.createRadialGradient(0,-w*.12,0,0,-w*.12,Math.max(.22,w));grad.addColorStop(0,mid+'cc');grad.addColorStop(1,dark+'00');
   ctx.fillStyle=grad;ctx.beginPath();ctx.ellipse(0,0,.24,w,0,0,Math.PI*2);ctx.fill();
   for(let r=-1;r<=1;r++){const sy=r*w*.56,rx=.13,ry=w*.39;ctx.beginPath();ctx.moveTo(-rx,sy);ctx.quadraticCurveTo(0,sy-ry,rx,sy);ctx.quadraticCurveTo(0,sy+ry,-rx,sy);ctx.fillStyle=(Math.floor(t/.18)+r+s.id)%5===0?light+'89':mid+'64';ctx.fill();ctx.strokeStyle=outline+'b0';ctx.lineWidth=.014;ctx.stroke();strokeLine([[-.065,sy-ry*.38],[.015,sy-ry*.5]],light+'55',.012)}
   if(s.pattern===0&&Math.floor(t/.18)%4===0){shape([[0,-w*.6],[.15,0],[0,w*.6],[-.15,0]]);ctx.fillStyle=light+'b0';ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=.015;ctx.stroke()}
   if(s.pattern===1&&Math.floor(t/.18)%5===0){strokeLine([[0,-w],[.08,0],[0,w]],light+'be',.045)}
   if(s.pattern===2&&Math.floor(t/.18)%3===0){ellipse(0,0,.064,.08,light+'bb',outline,.012)}
   ctx.restore();
 }
 ctx.restore();
 // Wide rounded head with forward-pointing nose, two golden eyes and narrow neck.
 const u=g.length+shift,h=sample(g,u),a=tangent(g,u)+wiggle;
 ctx.translate(...h);ctx.rotate(a);
 if(highlight){ctx.shadowBlur=9;ctx.shadowColor='#e8ad25'}
 ctx.beginPath();ctx.moveTo(-.35,-.25);ctx.quadraticCurveTo(-.16,-.42,.15,-.34);ctx.quadraticCurveTo(.43,-.25,.43,0);ctx.quadraticCurveTo(.43,.25,.15,.34);ctx.quadraticCurveTo(-.16,.42,-.35,.25);ctx.closePath();
 const grad=ctx.createLinearGradient(0,-.37,0,.37);grad.addColorStop(0,dark);grad.addColorStop(.5,mid);grad.addColorStop(1,dark);ctx.fillStyle=grad;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=.048;ctx.stroke();ctx.shadowBlur=0;
 for(const y of [-.207,.207]){ellipse(.13,y,.13,.109,'#f4d491',outline,.023);ellipse(.18,y,.062,.078,'#2c2523');ellipse(.194,y-.025,.023,.023,'#fff9df')}
 shape([[-.19,0],[-.07,-.105],[.06,0],[-.07,.105]]);ctx.fillStyle=light;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=.014;ctx.stroke();
 for(const y of [-.075,.075])ellipse(.34,y,.022,.017,outline);
 ctx.restore();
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
 for(const s of remaining){const [x,y]=s.path.at(-1),b=document.createElement('button');b.className='head-target';b.type='button';b.setAttribute('aria-label',colors[s.color][0]+' snake, facing '+dirs[s.dir]+', row '+(y+1)+', column '+(x+1));b.style.left=(x+.5)/board.n*100+'%';b.style.top=(y+.5)/board.n*100+'%';b.style.width=b.style.height=100/board.n*.85+'%';b.disabled=!!anim;b.onclick=()=>trySnake(s);root.append(b)}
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
$('hint').onclick=()=>{if(anim)return;const s=remaining.find(s=>P.canExit(s,remaining,board.n));if(s){hinted=s.id;requestDraw();say(colors[s.color][0]+' snake can leave')}};
$('next').onclick=()=>{if(remaining.length)return;state.level=Math.min(1000000,state.level+1);state.removed=[];configure();say('Next puzzle')};
$('gear').onclick=()=>$('settings').showModal();$('close').onclick=()=>$('settings').close();
$('restart').onclick=()=>{state.removed=[];configure();$('settings').close()};
$('reset').onclick=()=>{if(confirm('Start again from puzzle one?')){state={version:1,level:1,removed:[]};configure();$('settings').close()}};
configure();new ResizeObserver(resize).observe(canvas);resize();
