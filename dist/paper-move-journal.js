// Compact net position changes; repeated drags never serialize the notebook.
export function positionEdits(before,after){
 if(before.length!==after.length)return null;
 const edits=[];
 for(let i=0;i<before.length;i++){
  const b=before[i],a=after[i];
  if(b.id!==a.id||b.type!==a.type||b.w!==a.w||b.h!==a.h)return null;
  if(b.x===a.x&&b.y===a.y)continue;
  if(![a.x,a.y,b.x,b.y].every(Number.isFinite))return null;
  edits.push({id:b.id,from:[b.x,b.y],to:[a.x,a.y]});
 }
 return edits;
}
const at=(o,xy)=>o.x===xy[0]&&o.y===xy[1];
export function applyPositionJournal(model,records){
 const pages=model.pages.map(p=>{
  const rec=records.filter(r=>r.pageId===p.id);
  if(!rec.length)return p;
  const byId=new Map(rec.map(r=>[r.id,r]));let found=0;
  const objects=p.objects.map(o=>{
   const r=byId.get(o.id);if(!r)return o;found++;
   if(at(o,r.to))return o;
   if(!at(o,r.from))throw Error('ตำแหน่งวัตถุมีการเปลี่ยนแปลงซ้อนกัน กรุณาสำรองงานค้าง');
   return {...o,x:r.to[0],y:r.to[1]};
  });
  if(found!==rec.length)throw Error('ไม่พบวัตถุที่มีตำแหน่งค้างบันทึก');
  return {...p,objects};
 });
 if(records.some(r=>!pages.some(p=>p.id===r.pageId)))throw Error('ไม่พบหน้าที่มีตำแหน่งค้างบันทึก');
 return {...model,pages};
}
export function moveJournal(storage,key,mirror){
 let records=[],error='';
 try{const raw=storage?.getItem(key);if(raw){const v=JSON.parse(raw);if(!Array.isArray(v)||v.some(r=>typeof r.id!=='string'||typeof r.pageId!=='string'||![r.from,r.to].every(a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite))))throw Error('invalid');records=v;}}
 catch{error='อ่านตำแหน่งที่ค้างในเครื่องไม่สำเร็จ กรุณาสำรองก่อนปิด';}
 return {get records(){return records;},get error(){return error;},stage(pageId,edits){
  const index=new Map(records.map(r=>[r.pageId+'|'+r.id,r]));
  for(const e of edits){const k=pageId+'|'+e.id,prior=index.get(k);index.set(k,{pageId,id:e.id,from:prior?.from||e.from,to:e.to});}
  records=[...index.values()];const value=JSON.stringify(records);
  let ok=true;try{storage.setItem(key,value);}catch{ok=false;}
  mirror?.(key,value);return ok;
 },clear(){records=[];try{storage.removeItem(key);}catch{}mirror?.(key,null);}};
}
