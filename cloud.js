'use strict';
const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d');
const mobile=matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints>0;
const reset=document.querySelector('#reset');
const random=(a,b)=>a+Math.random()*(b-a), tau=Math.PI*2;
let W,H,u,topEdge,bottomEdge,clouds=[],marks=[],stars=[],time=0,paused=false,press=null,returning=null;
const letters=[
 ['000','000','000','111','000','000','000'],
 ['11111','10000','10000','11110','00001','00001','11110'],
 ['11110','00001','00001','01110','00001','00001','11110'],
 ['10001','10010','10100','11000','10100','10010','10001']
];
// Each cloud has one silhouette and four separately inked versions of it.
function ink(){
 const x=random(-13,6), y=random(-42,-32), b=random(29,37);
 const lines=[
 [-36,23],[-56,22,-56,-7,-36,-8],[-38,-22,-25,-30,x-9,-20],
 [x+1,y-9,29,y,29,-11],[52,-16,58,19,36,22],
 [31,30,19,b,9,25],[-3,b+6,-14,32,-20,25],[-26,29,-34,27,-36,23]
 ];
 if(Math.random()<.5) for(const row of lines) for(let i=0;i<row.length;i+=2)row[i]*=-1;
 function frame(jitter){
  const p=new Path2D();
  lines.forEach((row,i)=>{
   const v=row.map(n=>n+random(-jitter,jitter));
   if(i)p.bezierCurveTo(...v);else p.moveTo(...v);
  });
  p.closePath();return p;
 }
 return {body:Array.from({length:4},()=>frame(2.25)),print:Array.from({length:4},()=>frame(1.2))};
}
function make(x,y,size,vx=0,vy=0){
 const c={x,y,size,vx,vy,r:size*.46,frames:ink(),phase:random(0,4),tilt:random(-.13,.13),rate:random(5,7)};
 c.face=Math.random()<.36?(Math.random()<.65?'smile':'sleep'):null;
 c.hitUntil=0;c.tiles=[];
 clouds.push(c);return c;
}
function layout(){
 W=Math.max(1,innerWidth);H=Math.max(1,innerHeight);
 const d=Math.min(devicePixelRatio,mobile?1.5:2.5);
 canvas.width=Math.round(W*d);canvas.height=Math.round(H*d);
 ctx.setTransform(d,0,0,d,0,0);ctx.lineJoin=ctx.lineCap='round';
 const blend=Math.max(0,Math.min(1,(W-500)/300));
 u=Math.min(W/(24+3*blend),H/12);
 buildRim();
 topEdge=rim;bottomEdge=H-rim;
}
function setup(){
 layout();
 let col=-10.375;
 for(const letter of letters){
  letter.forEach((row,j)=>[...row].forEach((bit,i)=>{
   if(bit==='0')return;
   const x=W/2+(col+i)*u,y=H/2+(j-3)*u*.93;
   const c=make(x,y,u*random(.94,1.005));
   c.home={x,y};marks.push(c);
  }));
  col+=letter[0].length+1.25;
 }
 seed();paint();
}
// Scale the lettering uniformly and stretch only the margins around it.
function resizeScene(){
 const w=W,h=H,unit=u,top=topEdge,bottom=bottomEdge;
 layout();
 const scale=u/unit;
 function remap(offset,span,oldMargin,newMargin){
  if(Math.abs(offset)<=span)return offset*scale;
  return Math.sign(offset)*(span*scale+(Math.abs(offset)-span)*newMargin/oldMargin);
 }
 function move(p){
  const dy=p.y-h/2;
  p.x=W/2+remap(p.x-w/2,11*unit,w/2-11*unit,W/2-11*u);
  p.y=H/2+remap(dy,3.4*unit,(dy<0?h/2-top:bottom-h/2)-3.4*unit,
    (dy<0?H/2-topEdge:bottomEdge-H/2)-3.4*u);
 }
 layoutStars();
 for(const c of new Set([...clouds,...marks])){
  move(c);
  if(c.transit&&!c.transit.emerging)move(c.transit);
  if(c.home)move(c.home);
  if(returning)move(c.start);
  c.size*=scale;c.r=c.size*.46;
  c.vx*=scale;c.vy*=scale;
 }
 if(returning)step(0);
 if(press){press.x*=W/w;press.y*=H/h}
 paint();
}
function seed(){
 scheduleEmission();
 const arrivals=[];
 const spots=[[.095,.28,1.45],[.31,.19,.83],[.59,.24,1.1],[.84,.205,1.65],[.951,.41,.68],[.055,.62,.73],[.176,.79,1.08],[.425,.83,1.53],[.65,.758,.82],[.875,.763,1.27],[.943,.587,.67],[.215,.31,.55]];
 for(const [fx,fy,s] of spots){
  const size=s*Math.max(u,24),x=Math.max(rim+size*.55,Math.min(W-rim-size*.55,W*fx));
  let y=fy*H;
  const gap=u*3.38+size*.56;
  if(Math.abs(x-W/2)<11.4*u)y=fy<.5?Math.min(y,H/2-gap):Math.max(y,H/2+gap);
  if(y<topEdge+size*.49||y>bottomEdge-size*.49){
   if(Math.abs(x-W/2)<11.4*u)continue;
   y=Math.max(topEdge+size*.55,Math.min(bottomEdge-size*.55,y));
  }
  const radius=size*.46;
  let target,clearance=Infinity;
  for(const m of marks){
   const gap=Math.hypot(m.x-x,m.y-y)-m.r-radius;
   if(gap<clearance){clearance=gap;target=m}
  }
  if(clearance<.36*u||clouds.slice(marks.length).some(c=>Math.hypot(c.x-x,c.y-y)<radius+c.r))continue;
  const angle=Math.atan2(H/2-y,W*.5-x)+random(-1.15,1.15);
  const speed=Math.min(random(.55,1.12)*Math.max(30,u),clearance/2.2);
  const c=make(x,y,size,Math.cos(angle)*speed,Math.sin(angle)*speed);
  if(s>1.24)c.face='smile';c.trail=s>1;
  arrivals.push({c,target,clearance});
 }
 // Aim one free cloud at the nearest stroke. All clouds participate from frame one.
 const lead=arrivals.sort((a,b)=>Math.abs(a.clearance-2*u)-Math.abs(b.clearance-2*u))[0];
 if(lead){
  const {c,target,clearance}=lead;
  const speed=clearance/random(2.15,2.75),angle=Math.atan2(target.y-c.y,target.x-c.x);
  c.vx=Math.cos(angle)*speed;c.vy=Math.sin(angle)*speed;
 }
 if(!stars.length)layoutStars();
}

// Each section contributes the new strip exposed at each depth.
// Normalized coordinates keep the same sky on return and resize.
const layers=[
 {speed:.3,count:35,min:.95,max:1.85},
 {speed:.6,count:13,min:3.2,max:5.4},
 {speed:.85,count:8,min:5.5,max:7.5}
];
function starShape(rand,jitter){
 const p=new Path2D();
 const r=()=>1+jitter*(rand()-.5);
 const tips=[[0,-r()],[.8*r(),0],[0,r()],[-.8*r(),0]];
 p.moveTo(...tips[0]);
 tips.forEach(([x,y],i)=>{
  const [a,b]=tips[(i+1)%4];
  p.quadraticCurveTo((x+a)*.15*r(),(y+b)*.15*r(),a,b);
 });
 p.closePath();
 return p;
}
function layoutStars(){
 const sections=document.querySelectorAll('main>section');
 const heights=Array.from(sections,el=>el.offsetHeight);
 const sky=[];
 layers.forEach(({speed,count,min,max},layer)=>{
  let start=0;
  heights.forEach((height,section)=>{
   const span=section===0?H:speed*height;
   let state=0x53c10d+layer*3793+section*7177;
   function rand(){
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    return state/4294967296;
   }
   const n=Math.ceil(count*(section?speed:1));
   for(let i=0;i<n;i++){
    const x=(.043+.914*rand())*W;
    const y=start+span*(i+rand())/n;
    const r=min+(max-min)*rand();
    const angle=(rand()-.5)*.72,phase=rand()*tau,rate=.55+rand()*.55;
    const paths=layer?Array.from({length:layer===2?4:1},()=>starShape(rand,layer===2?.17:.08)):null;
    sky.push({x,y,r,angle,phase,rate,paths,speed,layer,section});
   }
   start+=span;
  });
 });
 stars=sky;
}
function paintStars(offset,inkOpacity){
 const motion=!reducedMotion.matches;
 for(const s of stars){
  const x=s.x,y=s.y-offset*s.speed;
  if(y < -14 || y > H+14)continue;
  // Give the letters breathing room until the title has scrolled away.
  const border=Math.max(Math.abs(x-W/2)-10.9*u,Math.abs(y+offset-H/2)-3.3*u);
  const alpha=1-inkOpacity*Math.max(0,Math.min(1,1-border/u));
  if(alpha<=0)continue;
  ctx.globalAlpha=alpha;
  if(!s.layer){
   ctx.beginPath();ctx.arc(x,y,s.r,0,tau);ctx.fill();continue;
  }
  const f=motion?Math.floor(time*5+s.phase)%s.paths.length:0;
  const glint=motion?Math.pow(.5+.5*Math.sin(time*s.rate+s.phase),10):0;
  const r=s.r*(1+.18*glint);
  ctx.save();ctx.translate(x,y);ctx.rotate(s.angle);ctx.scale(r,r);
  ctx.fill(s.paths[f]);ctx.restore();
 }
 ctx.globalAlpha=1;
}
function expression(c,t){
 const face=time<c.hitUntil?c.reaction:c.face;
 if(!face||c.size<19)return;
 ctx.beginPath();ctx.lineWidth=5;
 for(const s of [-1,1]){
  if(face==='squint'){
   ctx.moveTo(16*s,-7);ctx.lineTo(9*s,-2);ctx.lineTo(16*s,2);
  }else if(face==='sleep'){
   ctx.moveTo(8*s,-2);ctx.quadraticCurveTo(12*s,3,16*s,-2);
  }else{
   ctx.moveTo(12*s,-5);ctx.lineTo(12*s,0);
  }
 }
 if(face==='shock'){ctx.moveTo(4,7);ctx.arc(0,7,4,0,tau)}
 else if(face==='squint'){ctx.moveTo(-4,8);ctx.quadraticCurveTo(0,3,4,8)}
 else{ctx.moveTo(-5,5);ctx.quadraticCurveTo(0,12+t%3,5,5)}
 ctx.stroke();
}
// Rasterize each ink frame only once. Expressions remain independent of the cache.
function tileFor(c,thin,index){
 const key=index+(thin?4:0);
 const cached=c.tiles[key];
 if(cached&&Math.abs(c.size/cached.baseSize-1)<.15)return cached;
 const tile=document.createElement('canvas'),scale=c.size/100;
 const d=Math.max(2,canvas.width/W);tile.density=d;tile.baseSize=c.size;
 tile.width=Math.ceil(c.size*1.25*d);tile.height=Math.ceil(c.size*1.12*d);
 const g=tile.getContext('2d');
 g.translate(tile.width/2,tile.height/2);g.rotate(c.tilt);g.scale(scale*d,scale*d);
 g.lineJoin=g.lineCap='round';
 inkFrame(g,c,thin,index);
 return c.tiles[key]=tile;
}
function inkFrame(g,c,thin,index){
 const p=(thin?c.frames.print:c.frames.body)[index],scale=c.size/100;
 g.fillStyle='black';
 if(thin){
  g.lineWidth=Math.max(.9/scale,3.1);
  g.setLineDash([Math.max(2.4/scale,10),Math.max(2.8/scale,9)]);
  g.stroke(p);
 }else{
  g.lineWidth=Math.max(1.45/scale,7.3);
  g.save();g.translate(-2,3);g.fill(p);g.stroke(p);g.restore();
  g.fillStyle='white';g.fill(p);g.stroke(p);
 }
}
// One mobile atlas holds the current ink frame for 160 bodies and 49 outlines.
const atlas=mobile?document.createElement('canvas'):null;
const cell=80;
if(atlas){atlas.width=16*cell;atlas.height=14*cell}
const atlasCtx=atlas&&atlas.getContext('2d');
const slots=[];

function prepareInk(c,thin,id){
 const index=Math.floor(time*c.rate+c.phase)%4;
 const key=thin?'markSlot':'bodySlot';
 const slot=slots[id]||(slots[id]={id});
 c[key]=slot;
 const sx=slot.id%16*cell,sy=Math.floor(slot.id/16)*cell;
 if(slot.path!==c.frames||slot.index!==index||slot.size!==c.size){
  const g=atlasCtx;
  g.save();g.clearRect(sx,sy,cell,cell);
  g.translate(sx+cell/2,sy+cell/2);g.rotate(c.tilt);g.scale(.6,.6);
  g.lineJoin=g.lineCap='round';
  inkFrame(g,c,thin,index);
  g.restore();
  slot.path=c.frames;slot.index=index;slot.size=c.size;
 }
}
function mobileInk(c,thin,x,y){
 const {id}=thin?c.markSlot:c.bodySlot;
 const sx=id%16*cell,sy=Math.floor(id/16)*cell;
 const size=c.size*cell/60;
 ctx.drawImage(atlas,sx,sy,cell,cell,x-size/2,y-size/2,size,size);
}
function drawCloud(c,thin){
 const {x,y}=thin?c.home:c,t=Math.floor(time*c.rate+c.phase),scale=c.size/100;
 if(atlasCtx){
  mobileInk(c,thin,x,y);
 }else{
  const tile=tileFor(c,thin,t%4),ratio=c.size/tile.baseSize/tile.density;
  const w=tile.width*ratio,h=tile.height*ratio;
  ctx.drawImage(tile,x-w/2,y-h/2,w,h);
 }
 if(thin)return;
 if(c.face||time<c.hitUntil){
  ctx.save();ctx.translate(x,y);ctx.rotate(c.tilt);ctx.scale(scale,scale);
  expression(c,t);ctx.restore();
 }
 if(c.trail&&Math.hypot(c.vx,c.vy)>12){
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(c.vy,c.vx));ctx.scale(scale,scale);
  ctx.lineWidth=3.6;ctx.beginPath();ctx.moveTo(-60,-7);ctx.lineTo(-89-t%4,-6);ctx.moveTo(-56,5);ctx.lineTo(-74,6);ctx.stroke();ctx.restore();
 }
}
// UI outlines live in the DOM. Only the visual clock is shared with the scene.
function uiInk(){
 const nodes=['#reset .shell path','.down path','.paper path','.hello path','.list .paper path','.sign path:nth-child(4)'].map(selector=>document.querySelector(selector));
 const outlines=nodes.map((path,i)=>{
  const original=path.getAttribute('d'),jitter=[1.5,1.6,2.3,1,2.3,1.3][i];
  const frames=Array.from({length:4},()=>original.replace(/-?\d+/g,n=>(Number(n)+random(-jitter,jitter)).toFixed(2)));
  return {path,frames,last:-1,phase:random(0,4),rate:random(5,6)};
 });
 return ()=>{
  for(const o of outlines){
   const index=Math.floor(time*o.rate+o.phase)%4;
   if(index!==o.last){o.path.setAttribute('d',o.frames[index]);o.last=index}
  }
 };
}
document.querySelector(".list").prepend(document.querySelector(".paper").cloneNode(true));
const drawUI=uiInk();
// A single demonstration per visit. Time spent in a hidden tab doesn't count.
const guide={idleSince:0,done:false,target:null,clicked:false};
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function dismissGuide(){guide.done=true}
for(const event of ['pointerdown','keydown','wheel','scroll','click']){
 window.addEventListener(event,dismissGuide,{passive:true,capture:true});
}
document.addEventListener('visibilitychange',()=>{
 if(guide.target)dismissGuide();
 guide.idleSince=time;
});
function emptySpot(){
 let best=-Infinity,spot;
 for(const fy of [.73,.27,.68,.32]){
  for(const fx of [.29,.7,.39,.61]){
   const x=W*fx,y=H*fy;
   const space=Math.min(...clouds.map(c=>Math.hypot(c.x-x,c.y-y)-c.r));
   if(space>best){best=space;spot={fx,fy}}
  }
 }
 return spot;
}
const cursor=new Path2D('M0 0 Q3 16 9 34 L15 24 L24 37 L31 32 L21 20 L33 18 Z');
const chargeSeconds=1.1;
function drawCharge(x,y,q){
 ctx.lineWidth=3;ctx.beginPath();
 ctx.arc(x,y,18+q*14,-Math.PI/2,tau*q-Math.PI/2);ctx.stroke();
}
function showGuide(){
 if(guide.done||paused||scrollY>0||document.hidden||reducedMotion.matches)return;
 const t=time-guide.idleSince-3;
 if(t<0)return;
 const hold=t-.95,release=hold-chargeSeconds;
 if(release>1.1){dismissGuide();return}
 guide.target??=emptySpot();
 const x=W*guide.target.fx,y=H*guide.target.fy;
 if(release>=0&&!guide.clicked){
  guide.clicked=true;
  spawnPairBurst(x,y,1,-.25);
 }
 const approach=Math.max(0,1-t/.84)**2,leave=Math.max(0,release-.47);
 const pressed=Math.max(0,Math.min(1,1+hold*9,1-release*9));
 const size=(W<600?.85:1.1)*(1-.22*pressed);
 ctx.save();
 ctx.globalAlpha=Math.min(1,t*4,(1.1-release)*2.5);
 if(hold>=0&&release<0)drawCharge(x,y,hold/chargeSeconds);
 if(release>=0&&release<.52){
  const f=release/.52;
  ctx.save();ctx.translate(x,y);ctx.lineWidth=3*(1-f);
  ctx.beginPath();ctx.arc(0,0,32+24*f,0,tau);ctx.stroke();
  for(let i=0;i<7;i++){
   ctx.rotate(tau/7);ctx.beginPath();ctx.moveTo(13+26*f,0);ctx.lineTo(21+32*f,0);ctx.stroke();
  }
  ctx.restore();
 }
 ctx.translate(x+approach*Math.min(W*.17,130)+leave*65,y+approach*50+leave*60);
 ctx.rotate(approach*.28-leave*.3);ctx.scale(size,size);
 ctx.lineWidth=4.5;ctx.strokeStyle='white';ctx.stroke(cursor);
 ctx.fillStyle='black';ctx.fill(cursor);
 ctx.restore();
}
function paint(){
 drawUI();
 ctx.clearRect(0,0,W,H);ctx.fillStyle='black';
 // Only the scrolling title fades.
 const progress=Math.min(1,Math.max(0,scrollY/(H*.55)));
 const opacity=1-progress*progress*(3-2*progress);
 paintStars(scrollY,opacity);
 // Finish all atlas updates before sampling it to avoid repeated bitmap copies.
 if(atlasCtx){
  for(let i=0;i<clouds.length;i++)prepareInk(clouds[i],false,i);
  if(opacity>0)for(let i=0;i<marks.length;i++)prepareInk(marks[i],true,160+i);
 }
 // Scroll the ink underneath the bodies without changing their physics or reset targets.
 ctx.save();
 ctx.globalAlpha=opacity;
 ctx.translate(0,-scrollY);
 for(const c of marks){
  if(!opacity)break;
  const y=c.home.y-scrollY;
  if(y < -c.size || y > H+c.size)continue;
  if(c.absorbed||Math.hypot(c.x-c.home.x,c.y-y)>.5)drawCloud(c,true);
 }
 ctx.restore();
 for(const c of clouds){
  if(c.transit){ctx.save();shapeTransit(c)}
  drawCloud(c,false);
  if(c.transit)ctx.restore();
 }
 paintRim();
 showGuide();
 if(press)drawCharge(press.x,press.y,charge());
}
function collide(a,b){
 const x=b.x-a.x,y=b.y-a.y,r=a.r+b.r;
 if(Math.abs(x)>=r||Math.abs(y)>=r)return;
 const d=Math.hypot(x,y);if(d>=r)return;
 const nx=d?x/d:1,ny=d?y/d:0;
 const f=b.r**2/(a.r**2+b.r**2);
 const v=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
 a.x-=nx*(r-d)*f;a.y-=ny*(r-d)*f;
 b.x+=nx*(r-d)*(1-f);b.y+=ny*(r-d)*(1-f);
 if(v>0){
  if(v>Math.max(10,u*.38)){
   for(const c of [a,b])if(time>=c.hitUntil){
    c.reaction=Math.random()<.5?'shock':'squint';
    c.hitUntil=time+.36;
   }
  }
  a.vx-=2*v*nx*f;a.vy-=2*v*ny*f;
  b.vx+=2*v*nx*(1-f);b.vy+=2*v*ny*(1-f);
 }
}
function step(dt){
 time+=dt;
 if(returning){
  const t=Math.min(1,(time-returning)/.85),ease=t*t*(3-2*t);
  for(const c of marks){
   c.x=c.start.x+(c.home.x-c.start.x)*ease;
   c.y=c.start.y+(c.home.y-c.start.y)*ease;
  }
  if(t===1){
   for(const c of marks){c.x=c.home.x;c.y=c.home.y}
   returning=null;seed();
  }
  return;
 }
 if(time>=nextEmission)emitCloud();
 for(let i=0;i<clouds.length;i++){
  const c=clouds[i];
  if(c.transit){
   if(advanceRim(c)){
    clouds.splice(i--,1);
    c.absorbed=true;c.transit=null;
   }
   continue;
  }
  c.x+=c.vx*dt;c.y+=c.vy*dt;
  for(let j=0;j<i;j++)if(!clouds[j].transit)collide(c,clouds[j]);
  if(c.y<H/2)wall(c,0,c.y,c.x,0,1);
  else wall(c,2,H-c.y,W-c.x,0,-1);
  if(c.transit)continue;
  if(c.x<W/2)wall(c,3,c.x,H-c.y,1,0);
  else wall(c,1,W-c.x,c.y,-1,0);
 }
}
function charge(){return Math.min(1,(performance.now()-press.start)/(chargeSeconds*1000))}
window.onpointerdown=e=>{
 if(e.target!==canvas&&e.target!==document.body&&e.target!==document.documentElement)return;
 if(e.button||press||returning)return;

 press={x:e.clientX,y:e.clientY,id:e.pointerId,start:performance.now()};
};
window.addEventListener('pointermove',e=>{
 if(press&&e.pointerType==='touch'&&e.pointerId===press.id&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>12)press=null;
},{passive:true});
window.onpointercancel=()=>{press=null};
window.onpointerup=e=>{
 if(!press||press.id!==e.pointerId)return;
 const {x,y}=press,q=charge();
 press=null;
 if(paused)toggle();
 spawnPairBurst(x,y,q);
};
function spawnPairBurst(x,y,q,angle=random(0,tau)){
 const pairs=1+Math.floor(q*4);
 while(clouds.length+2*pairs>160)clouds.splice(clouds.findIndex(c=>!c.home),1);
 for(let i=0;i<pairs;i++){
  const a=angle+i*Math.PI/pairs,s=random(.54,.9)*Math.max(25,u);
  const speed=(2+q*3)*Math.max(38,u);
  for(const sign of [-1,1]){
   const dx=sign*Math.cos(a),dy=sign*Math.sin(a);
   make(x+dx*s*.5,y+dy*s*.5,s,dx*speed,dy*speed);
  }
 }
};
function toggle(){paused=!paused}
reset.onclick=()=>{
 if(paused)toggle();
 pulses.length=0;
 press=null;returning=time||.0001;clouds=marks.slice();
 for(const c of marks){
  c.absorbed=false;
  if(c.transit){c.x=c.transit.x;c.y=c.transit.y;c.transit=null}
  c.start={x:c.x,y:c.y};c.vx=c.vy=0
 }
};
window.onkeydown=e=>{
 if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.code==='KeyR')reset.click();
 if(e.code==='Space'&&e.target!==reset){e.preventDefault();toggle()}
};
let last=performance.now(),acc=0;
function frame(now){
 if(!paused){
  acc+=Math.min(.05,(now-last)/1000);
  while(acc>=1/120){step(1/120);acc-=1/120}
 }
 if(!paused||press)paint();
 last=now;requestAnimationFrame(frame);
}
window.addEventListener('scroll',()=>{if(paused)paint()},{passive:true});
window.onresize=resizeScene;setup();requestAnimationFrame(frame);




if('IntersectionObserver' in window){
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(entry.isIntersecting){
    entry.target.classList.remove('waiting');
    observer.unobserve(entry.target);
   }
  }
 },{threshold:.08});
 for(const el of document.querySelectorAll('#about article,.directory')){
  el.classList.add('reveal','waiting');
  observer.observe(el);
 }
}

