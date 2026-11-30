import {shapePoint,isJoinable} from './paper-shapes.js?v=20261130-region';
export function closedInk(o){
 if(o?.type!=='stroke'||o.tool!=='pen'||o.points.length<4)return false;
 const a=o.points[0],b=o.points.at(-1),diag=Math.hypot(o.w,o.h);
 if(Math.min(o.w,o.h)<Math.max(4,o.width)||Math.hypot((a[0]-b[0])*o.w,(a[1]-b[1])*o.h)>Math.min(16,Math.max(3,o.width*1.5,diag*.035)))return false;
 let area=0;for(let i=0;i<o.points.length;i++){const p=o.points[i],q=o.points[(i+1)%o.points.length];area+=p[0]*q[1]-q[0]*p[1];}
 return Math.abs(area)*o.w*o.h/2>Math.max(12,o.width**2);
}
function polygonHit(p,points){
 let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a[1]>p.y)!==(b[1]>p.y)&&p.x<(b[0]-a[0])*(p.y-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;
}
export function fillable(o){return o?.type==='shape'&&!isJoinable(o)||closedInk(o);}
export function fillContains(o,point){
 if(!fillable(o))return false;
 const p=o.type==='shape'?shapePoint(o,point,true):point;
 const at={x:(p.x-o.x)/o.w,y:(p.y-o.y)/o.h};
 if(at.x<0||at.x>1||at.y<0||at.y>1)return false;
 if(o.type==='stroke')return polygonHit(at,o.points);
 if(['circle','ellipse'].includes(o.kind))return (at.x-.5)**2+(at.y-.5)**2<=.25;
 if(o.kind==='triangle')return polygonHit(at,o.inverted?[[0,0],[1,0],[.5,1]]:[[.5,0],[1,1],[0,1]]);
 if(o.kind==='diamond')return polygonHit(at,[[.5,0],[1,.5],[.5,1],[0,.5]]);
 if(['pentagon','hexagon','star'].includes(o.kind)){
 const n=o.kind==='star'?10:o.kind==='pentagon'?5:6;
 return polygonHit(at,Array.from({length:n},(_,i)=>{const a=-Math.PI/2+2*Math.PI*i/n,r=o.kind==='star'?(i%2?.22:.49):.48;return [.5+r*Math.cos(a),.5+r*Math.sin(a)];}));
 }
 if(o.kind==='roundRect'){const radius=Math.min(o.w,o.h)*.16,x=at.x*o.w,y=at.y*o.h,dx=x-Math.max(radius,Math.min(o.w-radius,x)),dy=y-Math.max(radius,Math.min(o.h-radius,y));return dx*dx+dy*dy<=radius*radius;}
 return true;
}
export function bucketTarget(objects,point){return [...objects].reverse().find(o=>fillContains(o,point));}
export function setBucketFill(o,color,opacity=1){
 if(!fillable(o))return false;
 if(color===null){delete o.fill;delete o.fillOpacity;return true;}
 if(!/^#[0-9a-f]{6}$/i.test(color)||!Number.isFinite(opacity)||opacity<0||opacity>1)return false;
 o.fill=color.toLowerCase();o.fillOpacity=opacity;return true;
}
