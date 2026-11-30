import {shapePoint,isJoinable,linePaths} from './paper-shapes.js?v=20261130-region';
const polar=(n,r=.48)=>Array.from({length:n},(_,i)=>{const a=-Math.PI/2+2*Math.PI*i/n;return [.5+r*Math.cos(a),.5+r*Math.sin(a)];});
function outline(o){
 if(o.type==='stroke')return [o.points.map(p=>({x:o.x+p[0]*o.w,y:o.y+p[1]*o.h}))];
 if(o.type!=='shape')return [];
 if(isJoinable(o))return linePaths(o);
 let p;
 if(['circle','ellipse'].includes(o.kind))p=polar(Math.max(48,Math.min(512,Math.ceil(Math.max(o.w,o.h)/3))),.5);
 else if(o.kind==='triangle')p=o.inverted?[[0,0],[1,0],[.5,1]]:[[.5,0],[1,1],[0,1]];
 else if(o.kind==='diamond')p=[[.5,0],[1,.5],[.5,1],[0,.5]];
 else if(['pentagon','hexagon'].includes(o.kind))p=polar(o.kind==='pentagon'?5:6);
 else if(o.kind==='star')p=Array.from({length:10},(_,i)=>{const a=-Math.PI/2+Math.PI*i/5,r=i%2?.22:.49;return [.5+r*Math.cos(a),.5+r*Math.sin(a)];});
 else if(o.kind==='roundRect'){
  const rad=Math.min(o.w,o.h)*.16,rx=rad/o.w,ry=rad/o.h;
  p=[];for(const [cx,cy,start] of [[1-rx,ry,-90],[1-rx,1-ry,0],[rx,1-ry,90],[rx,ry,180]])for(let i=0;i<=12;i++){const a=(start+i*7.5)*Math.PI/180;p.push([cx+rx*Math.cos(a),cy+ry*Math.sin(a)]);}
 }else p=[[0,0],[1,0],[1,1],[0,1]];
 return [[...p,p[0]].map(([x,y])=>shapePoint(o,{x:o.x+x*o.w,y:o.y+y*o.h}))];
}
function clipLine(a,b,w,h,r){
 let lo=0,hi=1,dx=b.x-a.x,dy=b.y-a.y;
 for(const [p,q] of [[-dx,a.x+r],[dx,w+r-a.x],[-dy,a.y+r],[dy,h+r-a.y]]){
  if(!p){if(q<0)return null;continue;}
  const t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return null;
 }
 return [{x:a.x+dx*lo,y:a.y+dy*lo},{x:a.x+dx*hi,y:a.y+dy*hi}];
}
function maskFor(objects,x,y,step,w,h){
 const mask=new Uint8Array(w*h),xy=p=>({x:(p.x-x)/step,y:(p.y-y)/step});
 function stamp(cx,cy,r){
  for(let j=Math.max(0,Math.floor(cy-r));j<=Math.min(h-1,Math.ceil(cy+r));j++){
   const d=r*r-(j+.5-cy)**2;if(d<0)continue;const reach=Math.sqrt(d);
   const l=Math.max(0,Math.ceil(cx-reach-.5)),right=Math.min(w-1,Math.floor(cx+reach-.5));
   if(right>=l)mask.fill(1,j*w+l,j*w+right+1);
  }
 }
 function segment(a,b,r){
  const pair=clipLine(a,b,w,h,r);if(!pair)return;[a,b]=pair;
  const dx=b.x-a.x,dy=b.y-a.y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)*2));
  for(let i=0;i<=n;i++)stamp(a.x+dx*i/n,a.y+dy*i/n,r);
 }
 for(const o of objects){
  if(o.type==='region')continue;
  const pad=o.type==='shape'?Math.hypot(o.w,o.h)/2+Math.max(20,(o.width||1)*5):Math.max(8,o.width||0);
  if(o.x+o.w+pad<x||o.y+o.h+pad<y||o.x-pad>x+w*step||o.y-pad>y+h*step)continue;
  if(['text','image','table'].includes(o.type)){
   const a=xy(o),b=xy({x:o.x+o.w,y:o.y+o.h});
   for(let j=Math.max(0,Math.floor(a.y));j<Math.min(h,Math.ceil(b.y));j++){const l=Math.max(0,Math.floor(a.x)),rr=Math.min(w,Math.ceil(b.x));if(rr>l)mask.fill(1,j*w+l,j*w+rr);}
   continue;
  }
  const radius=Math.max(.75,(o.width||1)/2/step);
  for(const path of outline(o)){const p=path.map(xy);if(p.length===1)stamp(p[0].x,p[0].y,radius);for(let i=1;i<p.length;i++)segment(p[i-1],p[i],radius);}
 }
 return mask;
}
// Morphological closing bridges small gaps without widening every line.
function filter(src,w,h,r,dilate,horizontal){
 const out=new Uint8Array(src.length),lines=horizontal?h:w,len=horizontal?w:h;
 for(let line=0;line<lines;line++){
  const idx=i=>horizontal?line*w+i:i*w+line;let sum=0;
  for(let i=0;i<=Math.min(r,len-1);i++)sum+=src[idx(i)];
  for(let i=0;i<len;i++){
   out[idx(i)]=dilate?+(sum>0):+(sum===2*r+1);
   if(i-r>=0)sum-=src[idx(i-r)];if(i+r+1<len)sum+=src[idx(i+r+1)];
  }
 }return out;
}
function closeMask(mask,w,h,r){
 return filter(filter(filter(filter(mask,w,h,r,true,true),w,h,r,true,false),w,h,r,false,true),w,h,r,false,false);
}
export function floodMask(mask,w,h,sx,sy){
 if(sx<0||sy<0||sx>=w||sy>=h||mask[sy*w+sx])return null;
 const seen=new Uint8Array(mask.length),queue=new Int32Array(mask.length);let head=0,tail=1;queue[0]=sy*w+sx;seen[queue[0]]=1;
 const add=i=>{if(!mask[i]&&!seen[i]){seen[i]=1;queue[tail++]=i;}};
 while(head<tail){
  const i=queue[head++],x=i%w,y=(i-x)/w;
  if(!x||!y||x===w-1||y===h-1)return null;
  add(i-1);add(i+1);add(i-w);add(i+w);
 }
 return {seen,count:tail};
}
function contoursOf(f,w,h){
 const stride=w+1,edges=new Map(),all=[];
 const add=(x,y,dir)=>{const k=y*stride+x,e={k,dir};let a=edges.get(k);if(!a)edges.set(k,a=[]);a.push(e);all.push(e);};
 // Scan in stable order so a second tap inside the same area recolors it.
 for(let i=0;i<f.seen.length;i++){
  if(!f.seen[i])continue;const x=i%w,y=(i-x)/w,s=f.seen;
  if(!s[i-w])add(x,y,0);if(!s[i+1])add(x+1,y,1);if(!s[i+w])add(x+1,y+1,2);if(!s[i-1])add(x,y+1,3);
 }
 if(all.length>100000)return null;
 const loops=[],delta=[1,stride,-1,-stride];
 for(const first of all){
  if(first.used)continue;let e=first,loop=[],prev=-1;
  while(e&&!e.used){
   e.used=true;
   if(e.dir!==prev)loop.push([e.k%stride,Math.floor(e.k/stride)]);
   prev=e.dir;const next=e.k+delta[e.dir];if(next===first.k)break;
   const choices=edges.get(next)||[];e=[1,0,3,2].map(turn=>choices.find(v=>!v.used&&v.dir===(prev+turn)%4)).find(Boolean);
   if(!e)return null;
  }
  if(loop.length>=3)loops.push(loop);
 }
 return loops;
}
export function enclosedRegion(objects,at,{maxRadius=1536}={}){
 if(!Number.isFinite(at.x)||!Number.isFinite(at.y))return null;
 for(const [radius,step] of [[384,.5],[768,1],[1536,2]]){
  if(radius>maxRadius)break;
  const x=Math.floor((at.x-radius)/step)*step,y=Math.floor((at.y-radius)/step)*step,w=Math.ceil(radius*2/step),h=w;
  const mask=maskFor(objects,x,y,step,w,h),sx=Math.floor((at.x-x)/step),sy=Math.floor((at.y-y)/step);
  let f=floodMask(mask,w,h,sx,sy);
  if(!f)f=floodMask(closeMask(mask,w,h,Math.max(1,Math.round(3/step))),w,h,sx,sy);
  if(!f||f.count*step*step<4)continue;
  const loops=contoursOf(f,w,h);if(!loops?.length)continue;
  const total=loops.reduce((n,p)=>n+p.length,0);if(total>16000||loops.length>4000)return null;
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
  for(const p of loops)for(const [a,c] of p){l=Math.min(l,a);r=Math.max(r,a);t=Math.min(t,c);b=Math.max(b,c);}
  if(r<=l||b<=t)continue;
  const norm=(v,min,size)=>Math.round((v-min)/size*100000)/100000;
  return {x:x+l*step,y:y+t*step,w:Math.max(1,(r-l)*step),h:Math.max(1,(b-t)*step),contours:loops.map(p=>p.map(([a,c])=>[norm(a,l,r-l),norm(c,t,b-t)]))};
 }return null;
}
export function regionContains(o,at){
 if(o?.type!=='region'||at.x<o.x||at.y<o.y||at.x>o.x+o.w||at.y>o.y+o.h)return false;
 const x=(at.x-o.x)/o.w,y=(at.y-o.y)/o.h;let inside=false;
 for(const p of o.contours)for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;}
 return inside;
}
