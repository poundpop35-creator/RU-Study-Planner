import {enclosedRegion} from './paper-region-fill.js?v=20261130-region';
export function computeRegion(objects,at){
 const near=objects.filter(o=>o.type!=='region'&&o.x+o.w+Math.max(60,o.w,o.h)>=at.x-1536&&o.x-Math.max(60,o.w,o.h)<=at.x+1536&&o.y+o.h+Math.max(60,o.w,o.h)>=at.y-1536&&o.y-Math.max(60,o.w,o.h)<=at.y+1536);
 if(typeof Worker!=='function')return Promise.resolve().then(()=>enclosedRegion(near,at,{maxRadius:768}));
 return new Promise((resolve,reject)=>{
  let worker;try{worker=new Worker(new URL('./paper-region-worker.js?v=20261130-region',import.meta.url),{type:'module'});}catch{return resolve(enclosedRegion(near,at,{maxRadius:768}));}
  const done=(fn,v)=>{clearTimeout(timer);worker.terminate();fn(v);},timer=setTimeout(()=>done(reject,Error('ค้นหาพื้นที่นานเกินไป')),8000);
  worker.onmessage=({data})=>data.error?done(reject,Error(data.error)):done(resolve,data.region);
  worker.onerror=()=>done(reject,Error('คำนวณพื้นที่ไม่สำเร็จ'));
  try{worker.postMessage({objects:near,at});}catch(err){done(reject,err);}
 });
}
