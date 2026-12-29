// Keep the same bank as the viewport changes. Only the ink jitters.
const absorptionChance=.65;
let rim,edges,outline;
const banks=[];
const pulses=[];
function bankPlan(length){
 const lobes=[];
 let width=0;
 while(width<length){
  const hill=random(.5,1),n=Math.floor(random(2,5)),peak=Math.floor(random(0,n));
  for(let i=0;i<n;i++){
   const main=i===peak;
   const w=main?random(2.4,5.1):random(.85,2.25);
   lobes.push({w,rise:hill*(main?random(.85,1.12):random(.24,.65)),
    shoulder:main?random(.16,.31):0,flip:Math.random()<.5,
    base:i===n-1?random(.11,.28):random(.25,.56)*hill+.08,
    left:random(.01,.33),right:random(.01,.36),lean:random(-.35,.35)});
   width+=w;
  }
 }
 return {lobes,width};
}
function buildRim(){
 rim=Math.min(36,W*.032,H*.044);
 edges=[];
 const corner=1.6*rim,b=rim*.32;
 for(let side=0;side<4;side++){
  const length=side%2?H:W,room=length-2*corner;
  const plan=banks[side]??=bankPlan(room/rim);
  const depth=new Float32Array(Math.ceil(length)+1);
  const segments=[];
  let x=corner,y=b;
  // Sample the unanimated contour for collision detection.
  function curve(a,h,c,k,end,base){
   segments.push([a,h,c,k,end,base]);
   const steps=Math.ceil(3*(end-x));
   for(let i=0;i<=steps;i++){
    const t=i/steps,s=1-t;
    const at=(p,q,r,v)=>s*s*s*p+3*s*s*t*q+3*s*t*t*r+t*t*t*v;
    depth[Math.round(at(x,a,c,end))]=at(y,h,k,base);
   }
   x=end;y=base;
  }
  plan.lobes.forEach(({w,rise,base,left,right,lean,shoulder,flip},i)=>{
   const span=room*w/plan.width;
   const next=i===plan.lobes.length-1?b:rim*base;
   const distance=Math.min(x,length-x-span);
   const inset=side%2===0?Math.min(300,length*.35):130;
   const roomForUI=Math.min(1,Math.max(0,(distance-inset)/70));
   const lift=rise*rim*(.66+.62*roomForUI);
   const end=x+span;
   if(shoulder&&span>32){
    // A smaller billow nestles into one flank of the dominant puff.
    const join=flip?end-span*shoulder:x+span*shoulder;
    const notch=(next+y)*.5+lift*.27;
    const first=flip?1:.44,last=flip?.44:1;
    curve(x+(join-x)*left,y+lift*first*(1+lean),join-(join-x)*.13,notch+lift*first*.71,join,notch);
    curve(join+(end-join)*.1,notch+lift*last*.76,end-(end-join)*right,next+lift*last*(1-lean),end,next);
   }else{
    curve(x+span*left,y+lift*(1+lean),x+span*(1-right),next+lift*(1-lean),end,next);
   }
  });
  for(let i=0;i<Math.round(corner);i++)depth[i]=b+.58*(corner-i);
  for(let i=Math.round(length-corner)+1;i<depth.length;i++)depth[i]=b+.58*(i-length+corner);
  edges.push({length,depth,segments});
 }
 outline=Array.from({length:4},(_,frame)=>rimFrame(frame));
}
function rimFrame(frame,active=[]){
  const corner=1.6*rim,b=rim*.32;
  const path=new Path2D(),folds=new Path2D();
  path.moveTo(corner,b);
  edges.forEach(({length,segments},side)=>{
   const local=active.filter(p=>p.side===side);
   function xy(x,y){
    for(const p of local){
     const offset=(x-p.along*length)/p.radius;
     const taper=Math.max(0,Math.min(1,(Math.min(x,length-x)-corner)/rim));
     y+=p.lift*Math.exp(-offset*offset)*taper;
    }
    switch(side){
     case 0:return [x,y];
     case 1:return [W-y,x];
     case 2:return [W-x,H-y];
     default:return [y,H-x];
    }
   }
   segments.forEach(([a,h,c,k,x,y],i)=>{
    const jitter=Math.sin(i*13+side*27+frame*4)*Math.min(1.4,rim*.06);
    path.bezierCurveTo(...xy(a,h+jitter),...xy(c,k-jitter*.55),...xy(x,y));
    const start=i?segments[i-1][4]:corner;
    const span=x-start;
    if(span>rim*1.45&&Math.max(h,k)>rim*.88){
     const from=start+span*.18,to=start+span*.45;
     const depth=edges[side].depth;
     const inset= Math.min(rim*.23,8);
     folds.moveTo(...xy(from,depth[Math.round(from)]-inset));
     folds.quadraticCurveTo(...xy(start+span*.27,depth[Math.round(start+span*.3)]-inset+jitter),
      ...xy(to,depth[Math.round(to)]-inset*.9));
    }
   });
   const v=Math.sin(frame*4+side)*.025;
   const cornerPoint=(dx,dy)=>xy(length-corner*dx,corner*dy);
   path.bezierCurveTo(...cornerPoint(1.08,.52+v),...cornerPoint(.76,.76),...cornerPoint(.64,.65));
   path.bezierCurveTo(...cornerPoint(.68,.96),...cornerPoint(.36,1.12+v),...cornerPoint(b/corner,1));
   folds.moveTo(...cornerPoint(.82,.4));
   folds.quadraticCurveTo(...cornerPoint(.78,.51+v),...cornerPoint(.65,.49));
  });
  path.closePath();
  const mask=new Path2D(path);mask.rect(-2,-2,W+4,H+4);
  return {path,mask,folds};
}
function edgeDepth(side,pos){
 const {length,depth}=edges[side];
 return depth[Math.round(Math.max(0,Math.min(length,pos)))];
}
function paintRim(){
 const frame=Math.floor(time*5)%4;
 const active=[];
 for(let i=pulses.length-1;i>=0;i--){
  const p=pulses[i],f=(time-p.start)/p.duration;
  if(f>=1){pulses.splice(i,1);continue}
  if(f<0)continue;
  const radius=Math.max(rim,p.width*u);
  const lift=Math.min(rim*.42,radius*.28)*Math.sin(f*Math.PI*2.4)*(1-f)**1.3;
  active.push({...p,radius,lift,f});
 }
 const {path,mask,folds}=active.length?rimFrame(frame,active):outline[frame];
 ctx.fillStyle='white';ctx.fill(mask,'evenodd');
 ctx.lineWidth=W<600?2.1:3;ctx.stroke(path);
 ctx.lineWidth=W<600?1.1:1.6;ctx.stroke(folds);
 // Little hand-inked puffs break off as the edge settles.
 for(const {side,along,radius,f,direction} of active){
  if(f<.25)continue;
  const t=(f-.25)/.75,pos=along*edges[side].length;
  ctx.save();
  ctx.translate([0,W,W,0][side],[0,0,H,H][side]);ctx.rotate(side*Math.PI/2);
  ctx.translate(pos,edgeDepth(side,pos));
  ctx.lineWidth=Math.max(.8,Math.min(2,radius*.04))*(1-t);
  for(let i=0;i<3;i++){
   const x=direction*(i-1.25)*(.12+.52*t)*radius;
   const y=radius*(.12+t*(i===1?.83:.48));
   const r=radius*(i===1?.092:.055)*Math.sin(Math.PI*t);
   ctx.beginPath();ctx.ellipse(x,y,r*1.17,r,.4*i,0,Math.PI*2);
   ctx.fill();ctx.stroke();
  }
  ctx.restore();
 }
}
function ripple(side,pos,c,direction,delay){
 pulses.push({side,along:pos/edges[side].length,width:c.size/u,direction,
  start:time+delay,duration:random(.56,.78)});
}
function wall(c,side,dist,pos,nx,ny){
 if(dist>1.8*rim+c.size)return;
 const overlap=edgeDepth(side,pos)+c.size*(nx ? .49 : .35)-dist;
 if(overlap<=0)return;
 const normal=nx*c.vx+ny*c.vy;
 if(normal<0&&time>=(c.cooldown||0)&&Math.random()<absorptionChance){
  const tangent=-ny*c.vx+nx*c.vy;
  const slope=(edgeDepth(side,pos+c.size*.28)-edgeDepth(side,pos-c.size*.28))/(c.size*.56);
  const drift=tangent/Math.hypot(c.vx,c.vy)-slope*.5;
  const sign=Math.abs(drift)>.12?Math.sign(drift):(Math.random()<.5?-1:1);
  const duration=random(.43,.64);
  c.transit={nx,ny,start:time,x:c.x,y:c.y,duration,
   bend:sign*random(.22,.46),slide:sign*(.32+Math.min(.85,Math.abs(drift)))};
  c.reaction='squint';c.hitUntil=time+duration;
  ripple(side,pos,c,sign,duration*.26);
  return;
 }
 c.x+=nx*overlap;c.y+=ny*overlap;
 if(normal<0){
  c.vx-=2*normal*nx;c.vy-=2*normal*ny;
  c.cooldown=time+.22;
  c.reaction='squint';c.hitUntil=time+.22;
 }
}
// Emission has its own clock and never reuses a swallowed cloud.
let nextEmission=0;
function scheduleEmission(){nextEmission=time+random(7,14)}
function emitCloud(){
 scheduleEmission();
 if(clouds.length>=160)return;
 const side=Math.floor(random(0,4)),along=random(.1,.9);
 const [nx,ny]=[[0,1],[-1,0],[0,-1],[1,0]][side];
 const sign=Math.random()<.5?-1:1;
 const angle=Math.atan2(ny,nx)+sign*random(.25,.86),speed=random(.8,1.6)*Math.max(32,u);
 const size=random(.7,1.35)*Math.max(24,u);
 const c=make(0,0,size,Math.cos(angle)*speed,Math.sin(angle)*speed);
 c.trail=size>u;
 c.transit={emerging:true,along,nx,ny,start:time,duration:random(.65,.9),
  slide:sign*random(.55,1.05),bend:sign*random(.25,.53)};
 ripple(side,(side>=2?1-along:along)*edges[side].length,c,sign,0);
 advanceRim(c);
}
// Cubic interpolation keeps the incoming or outgoing velocity at the join.
function advanceRim(c){
 const a=c.transit,{nx,ny,along,duration}=a;
 const t=Math.min(1,(time-a.start)/duration),ease=t*t*(3-2*t);
 const arc=16*t*t*(1-t)*(1-t)*a.bend*c.size;
 const carry=duration*(a.emerging?t*t*(t-1):t*(1-t)*(1-t));
 let baseX=a.x,baseY=a.y,depth,sideways;
 if(a.emerging){
  baseX=nx?(nx>0?0:W):along*W;
  baseY=ny?(ny>0?0:H):along*H;
  depth=-c.size*.38+ease*(rim*1.65+c.size*1.12);
  sideways=c.size*a.slide*ease-arc;
 }else{
  depth=-(c.size*.8+1.65*rim)*t*t;
  sideways=c.size*a.slide*ease+arc;
 }
 c.x=baseX+nx*depth-ny*sideways+c.vx*carry;
 c.y=baseY+ny*depth+nx*sideways+c.vy*carry;
 if(t<1)return false;
 if(!a.emerging)return true;
 c.transit=null;c.cooldown=time+.45;
 return false;
}
function shapeTransit(c){
 const a=c.transit,t=Math.min(1,(time-a.start)/a.duration);
 const wave=Math.sin(t*Math.PI),tilt=a.bend*wave;
 const size=a.emerging?1-.78*(1-t)**2+.13*Math.sin(2*Math.PI*(t-.27))*wave:1-.85*t*t;
 const squeeze=.22*Math.sin(t*Math.PI*2)*wave;
 const angle=Math.atan2(a.ny,a.nx);
 ctx.translate(c.x,c.y);ctx.rotate(angle+tilt);
 ctx.scale(size*(1-squeeze),size*(1+squeeze));
 ctx.rotate(-angle);ctx.translate(-c.x,-c.y);
}
