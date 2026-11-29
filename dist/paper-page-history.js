import {PAGE_H,MAX_CANVAS_HEIGHT,inkPadding,samePaperValue} from './paper-core.js?v=20261129-safe-merge';
// One entry holds only the affected page, including its ID and insertion position.
// Changes on other pages are preserved. A changed target is never overwritten.
export function notebookHistory(limit=40){
 const undo=[],redo=[];let bytes=0;
 const same=samePaperValue;
 function record(before,after,index,whole=false){
  const beforeJSON=JSON.stringify(before),afterJSON=JSON.stringify(after);
  if(beforeJSON===afterJSON)return;
  const item={beforeJSON,afterJSON,index,whole,bytes:beforeJSON.length+afterJSON.length+64};
  bytes+=item.bytes;undo.push(item);redo.length=0;
  while(undo.length>limit||(undo.length>1&&bytes>4000000))bytes-=undo.shift().bytes;
 }
 function recordMove(before,after,index){
  // Objects are immutable during moves. Keep shared references rather than
  // allocating two serialized copies of every stroke on each drag.
  const item={move:true,before,after,index,whole:false,bytes:128+16*(before.objects.length+after.objects.length)};
  undo.push(item);bytes+=item.bytes;redo.length=0;
  while(undo.length>limit||(undo.length>1&&bytes>4000000))bytes-=undo.shift().bytes;
 }
 function recordAppends(before,after,index){
  const n=before.objects.length,m=after.objects.length;
  if(m===n)return same(before,after);
  const snapshot=(count,height)=>({...after,...(after.height===undefined?{}:{height}),objects:after.objects.slice(0,count)});
  if(m<n||!same(before,snapshot(n,before.height)))return false;
  let height=before.height;
  const batch=[];
  const weight=Math.ceil(JSON.stringify(after).length/(m-n))+64;
  for(let count=n+1;count<=m;count++){
   const o=after.objects[count-1];if(o.type!=='stroke')return false;
   const oldHeight=height;
   if(height!==undefined)height=Math.min(MAX_CANVAS_HEIGHT,Math.max(height,PAGE_H,Math.ceil((o.y+o.h+inkPadding(o))/PAGE_H)*PAGE_H));
   batch.push({append:true,page:after,count,oldHeight,height,index,whole:false,bytes:weight});
  }
  if(!same(after,snapshot(m,height)))return false;
  redo.length=0;
  for(const item of batch){undo.push(item);bytes+=item.bytes;while(undo.length>limit||(undo.length>1&&bytes>4000000))bytes-=undo.shift().bytes;}
  return true;
 }
 function apply(pages,back,save){
  const from=back?undo:redo,to=back?redo:undo,item=from.at(-1);if(!item)return;
  const snap=(count,height)=>({...item.page,...(item.page.height===undefined?{}:{height}),objects:item.page.objects.slice(0,count)});
  const expected=item.move?(back?item.after:item.before):item.append?snap(back?item.count:item.count-1,back?item.height:item.oldHeight):JSON.parse(back?item.afterJSON:item.beforeJSON);
  const newPage=item.move?(back?item.before:item.after):item.append?snap(back?item.count-1:item.count,back?item.oldHeight:item.height):JSON.parse(back?item.beforeJSON:item.afterJSON);
  if(item.whole){
   if(!same(pages,expected.pages))throw Error('สมุดเปลี่ยนไปแล้ว จึงไม่ย้อนทับข้อมูลใหม่');
   if(save(structuredClone(newPage.pages),newPage.pages[0].id,newPage.version)){
    from.pop();to.push(item);bytes+=(back?-1:1)*item.bytes;
   }
   return;
  }
  const id=(expected||newPage).id;
  const at=pages.findIndex(p=>p.id===id),actual=pages[at]||null;
  if(!same(actual,expected)){throw Error('หน้านี้เปลี่ยนไปแล้ว จึงไม่ย้อนทับข้อมูลใหม่');}
  const next=pages.slice();
  if(!newPage){if(next.length===1)throw Error('ต้องเหลืออย่างน้อยหนึ่งหน้า');next.splice(at,1);}
  else if(at<0)next.splice(Math.min(next.length,item.index),0,structuredClone(newPage));
  else next[at]=structuredClone(newPage);
  const focus=newPage?.id||next[Math.min(at,next.length-1)].id;
  if(!save(next,focus))return;
  from.pop();to.push(item);bytes+=(back?-1:1)*item.bytes;
 }
 return {record,recordMove,recordAppends,apply,clear(){undo.length=0;redo.length=0;bytes=0;},
  get canUndo(){return undo.length>0},get canRedo(){return redo.length>0}};
}
