// Each completed stroke is a small independent recovery record. The expensive
// workspace validation and cloud checkpoint happen once per idle batch.
export function inkQueue(storage,prefix){
 const entries=[];
 let recoveryError='';
 try{
  for(let i=0;i<storage.length;i++){
   const key=storage.key(i);if(!key?.startsWith(prefix))continue;
   try{const entry=JSON.parse(storage.getItem(key));
    if(!entry?.stroke?.id||!entry.pageId||![1,2].includes(entry.version)||key!==prefix+entry.stroke.id)throw Error('invalid record');
    entries.push(entry);
   }catch{recoveryError='มีรายการสำรองลายมือที่อ่านไม่ได้ กรุณาสำรองก่อนปิดสมุด';}
  }
 }catch{recoveryError='อ่านพื้นที่สำรองในเครื่องไม่ได้';}
 entries.sort((a,b)=>a.at-b.at||a.order-b.order);
 let serial=entries.reduce((n,e)=>Math.max(n,e.order||0),0);
 return {entries,get recoveryError(){return recoveryError;},append(pageId,version,stroke){
  const entry={pageId,version,stroke,at:Date.now(),order:++serial};
  entries.push(entry);
  try{storage.setItem(prefix+stroke.id,JSON.stringify(entry));return true;}
  catch{return false;}
 },clear(){
  for(const e of entries){try{storage.removeItem(prefix+e.stroke.id);}catch{}}
  entries.length=0;
 }};
}
// Keep tiny letters, dots and tight curves. Do not synthesize a new pressure
// spike at pen-up; pressure on a lifted Pencil is normally zero.
export function addInkSample(points,x,y,pressure,{final=false,pen=true,limit=12000}={}){
 if(!Number.isFinite(x)||!Number.isFinite(y)||points.length>=limit)return false;
 const last=points.at(-1),raw=pen&&Number.isFinite(pressure)&&pressure>0?Math.min(1,pressure):last?.[2]??.5;
 if(last){
  const distance=Math.hypot(x-last[0],y-last[1]);
  if(distance<(final?.02:.55))return false;
  const smoothed=final?last[2]:pen?last[2]*.35+raw*.65:.5;
  points.push([x,y,smoothed]);
 }else points.push([x,y,raw]);
 return true;
}
export function appendQueuedInk(model,entries){
 const next={...model,pages:model.pages.map(p=>({...p,objects:[...p.objects]}))};
 for(const e of entries){
  if(e.version!==model.version)throw Error('รูปแบบกระดาษเปลี่ยนจากอีกเครื่อง ยังไม่สามารถรวมลายมือที่ค้างได้');
  const p=next.pages.find(p=>p.id===e.pageId);
  if(!p)throw Error('หน้าที่มีลายมือค้างถูกเปลี่ยนหรือลบ กรุณาสำรองงานก่อน');
  if(!p.objects.some(o=>o.id===e.stroke.id))p.objects.push(e.stroke);
 }
 return next;
}
