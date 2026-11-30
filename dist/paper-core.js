import {validateLinks} from './word-links.js';
import {validateMarks} from './paper-rich-text.js?v=20261121-paper-format';
import {shapes,lineStyles} from './paper-shapes.js?v=20261130-bucket';
import {validateTableCells} from './paper-table.js?v=20261121-paper-format';
import {validTip} from './paper-pen-tips.js?v=20261124-tips';
export const PAGE_W=900,PAGE_H=1273;
// Continuous sheets grow only as writing reaches lower areas. This generous
// ceiling prevents oversized browser SVG dimensions; there are no manual pages.
export const MAX_CANVAS_HEIGHT=PAGE_H*250;
export function pageHeight(page){return Number.isInteger(page?.height)&&page.height>=PAGE_H?Math.min(MAX_CANVAS_HEIGHT,page.height):PAGE_H;}
export function inkPadding(o){return o.type==="stroke"?o.width*(o.tip?0.8:o.tool==="highlight"?0.5:0.725):0;}
export function continuousContentHeight(page){
 const content=Math.max(PAGE_H,...(page?.objects||[]).map(o=>Math.max(0,o.y+o.h+inkPadding(o))));
 return Math.min(MAX_CANVAS_HEIGHT,Math.ceil(content/PAGE_H)*PAGE_H);
}
// Pen and highlighter widths are independent paper-coordinate stroke widths.
export const PEN_WIDTH_PRESETS=[1,2,3,5,8,12];
export const HIGHLIGHT_WIDTH_PRESETS=[4,8,12,20,28,40];
export function penWidth(value,fallback=5){const n=Number(value);return Number.isInteger(n)&&n>=1&&n<=12?n:fallback;}
export function highlightWidth(value,fallback=12){const n=Number(value);return Number.isInteger(n)&&n>=1&&n<=40?n:fallback;}
export const PAPERS=['plain','ruled','grid','dots'];
const idOK=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,90}$/.test(x);
const num=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const color=x=>typeof x==='string'&&/^#[a-fA-F0-9]{6}$/.test(x);
export const copy=x=>JSON.parse(JSON.stringify(x));
export const uid=()=>crypto.randomUUID();
export const emptyPage=()=>({id:uid(),template:'ruled',objects:[]});
export function imageLink(value){
 const text=String(value??'').trim();
 if(!text)return '';
 let url;
 try{url=new URL(text);}catch{}
 if(!url||!['https:','http:'].includes(url.protocol)||!url.hostname||url.username||url.password||url.href.length>2048)throw Error('กรอกลิงก์เว็บไซต์ที่ขึ้นต้นด้วย https:// หรือ http://');
 return url.href;
}
export function validatePaper(value){
 if(!value||![1,2].includes(value.version)||!Array.isArray(value.pages)||!value.pages.length||value.pages.length>100||
   (value.version===2&&value.pages.length!==1))throw Error('สมุดรองรับกระดาษต่อเนื่องหนึ่งผืน หรือกระดาษแบบหน้า 1–100 หน้า');
 const continuous=value.version===2,ids=new Set();let points=0;
 return {version:value.version,pages:value.pages.map(page=>{
  if(!idOK(page.id)||ids.has(page.id)||!PAPERS.includes(page.template)||!Array.isArray(page.objects)||
    page.objects.length>(continuous?12000:5000)||continuous&&(page.height!==undefined&&
    (!Number.isInteger(page.height)||!num(page.height,PAGE_H,MAX_CANVAS_HEIGHT))))
    throw Error('ข้อมูลหน้ากระดาษไม่ถูกต้อง');
  ids.add(page.id);
  let sections;
  if(continuous&&page.sections!==undefined){
   if(!Array.isArray(page.sections)||!page.sections.length||page.sections.length>100||page.sections.length*PAGE_H>pageHeight(page))throw Error('ข้อมูลพื้นหลังกระดาษไม่ถูกต้อง');
   sections=page.sections.map(({id,template},i)=>{
    if(!idOK(id)||!PAPERS.includes(template)||(i===0?id!==page.id:ids.has(id)))throw Error('ข้อมูลหน้าเดิมไม่ถูกต้อง');
    ids.add(id);return {id,template};
   });
  }
  return {...(sections?{sections}:{}),id:page.id,template:page.template,...(continuous?{height:pageHeight(page)}:{}),objects:page.objects.map(o=>{
   if(!idOK(o.id)||ids.has(o.id)||!['stroke','text','image','shape','table','region'].includes(o.type)||
     !num(o.x,-PAGE_W,continuous?PAGE_W*250:PAGE_W*2)||!num(o.y,-PAGE_H,continuous?MAX_CANVAS_HEIGHT:PAGE_H*2)||
     !num(o.w,1,continuous?PAGE_W*250:PAGE_W*3)||!num(o.h,1,continuous?MAX_CANVAS_HEIGHT:PAGE_H*3)||
     continuous&&o.y+o.h>pageHeight(page)+1)
     throw Error('วัตถุบนกระดาษไม่ถูกต้อง');
   ids.add(o.id);
   const out={id:o.id,type:o.type,x:o.x,y:o.y,w:o.w,h:o.h};
   if(o.groupId!==undefined){if(!idOK(o.groupId))throw Error('รหัสกลุ่มวัตถุไม่ถูกต้อง');out.groupId=o.groupId;}
   if(o.type==='stroke'){
    if(!['pen','highlight'].includes(o.tool)||!color(o.color)||!num(o.width,1,40)||!Array.isArray(o.points)||!o.points.length)throw Error('เส้นปากกาไม่ถูกต้อง');points+=o.points.length;if(points>120000)throw Error('ลายมือในโน้ตนี้เต็มแล้ว กรุณาสร้างโน้ตใหม่');
    if(o.tip!==undefined){if(!validTip(o.tip)||(o.tip==='chisel')!==(o.tool==='highlight'))throw Error('หัวปากกาไม่ถูกต้อง');out.tip=o.tip;}
    if(o.opacity!==undefined){if(!num(o.opacity,.05,1))throw Error('ความทึบปากกาไม่ถูกต้อง');out.opacity=o.opacity;}
    out.tool=o.tool;out.color=o.color;out.width=o.width;out.points=o.points.map(p=>{if(!Array.isArray(p)||p.length!==3||!num(p[0],0,1)||!num(p[1],0,1)||!num(p[2],0,1))throw Error('จุดปากกาไม่ถูกต้อง');return [...p];});
    if(o.fill!==undefined){if(o.tool!=='pen'||!color(o.fill))throw Error('สีพื้นเส้นวาดไม่ถูกต้อง');out.fill=o.fill;}
    if(o.fillOpacity!==undefined){if(!num(o.fillOpacity,0,1))throw Error('ความทึบสีพื้นไม่ถูกต้อง');out.fillOpacity=o.fillOpacity;}
   }else if(o.type==='region'){
    if(!color(o.color)||!num(o.opacity,0,1)||!Array.isArray(o.contours)||!o.contours.length||o.contours.length>4000)throw Error('ข้อมูลพื้นที่เติมสีไม่ถูกต้อง');
    let count=0;
    out.color=o.color;out.opacity=o.opacity;out.contours=o.contours.map(loop=>{
     if(!Array.isArray(loop)||loop.length<3||(count+=loop.length)>16000)throw Error('ขอบเขตพื้นที่เติมสีซับซ้อนเกินไป');
     return loop.map(p=>{if(!Array.isArray(p)||p.length!==2||!num(p[0],0,1)||!num(p[1],0,1))throw Error('จุดพื้นที่เติมสีไม่ถูกต้อง');return [...p];});
    });
    points+=count;if(points>120000)throw Error('ข้อมูลวาดในโน้ตนี้เต็มแล้ว กรุณาสร้างโน้ตใหม่');
   }else if(o.type==='shape'){
    if(!Object.hasOwn(shapes,o.kind)||!color(o.color)||!num(o.width,1,40))throw Error('รูปทรงไม่ถูกต้อง');
    Object.assign(out,{kind:o.kind,color:o.color,width:o.width,reverseX:o.reverseX===true,reverseY:o.reverseY===true});
    if(o.fill!==undefined){if(!color(o.fill))throw Error('สีพื้นรูปทรงไม่ถูกต้อง');out.fill=o.fill;}
    if(o.fillOpacity!==undefined){if(!num(o.fillOpacity,0,1))throw Error('ความทึบสีพื้นไม่ถูกต้อง');out.fillOpacity=o.fillOpacity;}
    if(o.opacity!==undefined){if(!num(o.opacity,0,1))throw Error('ความทึบรูปทรงไม่ถูกต้อง');out.opacity=o.opacity;}
    if(o.kind==='triangle'&&o.inverted===true)out.inverted=true;
    if(o.angle!==undefined){if(!num(o.angle,0,359))throw Error('มุมหมุนรูปทรงไม่ถูกต้อง');out.angle=o.angle;}
    if(o.lineStyle!==undefined){if(!Object.hasOwn(lineStyles,o.lineStyle))throw Error('รูปแบบเส้นไม่ถูกต้อง');out.lineStyle=o.lineStyle;}
    if(o.dash!==undefined){if(!Object.hasOwn(lineStyles,o.dash))throw Error('รูปแบบเส้นไม่ถูกต้อง');out.dash=o.dash;}
   }else if(o.type==='table'){
    out.cells=validateTableCells(o.cells);
    for(const key of ['headerBg','bodyBg','borderColor','textColor','headerTextColor']){
     if(o[key]!==undefined){if(!color(o[key]))throw Error('สีตารางไม่ถูกต้อง');out[key]=o[key].toLowerCase();}
    }
    for(const [key,count] of [['rows',out.cells.length],['columns',out.cells[0].length]]){
     if(o[key]===undefined)continue;
     if(!Array.isArray(o[key])||o[key].length!==count||!o[key].every(n=>Number.isFinite(n)&&n>0&&n<=10000))throw Error('สัดส่วนช่องตารางไม่ถูกต้อง');
     out[key]=[...o[key]];
    }
   }else if(o.type==='text'){
    if(o.border!==undefined){const b=o.border;if(!b||!color(b.color)||!num(b.width,1,20)||!['solid','dashed','dotted'].includes(b.style))throw Error('เส้นขอบกล่องข้อความไม่ถูกต้อง');out.border={color:b.color.toLowerCase(),width:b.width,style:b.style};}
    if(o.align!==undefined){if(!['left','center','right'].includes(o.align))throw Error('การจัดแนวข้อความไม่ถูกต้อง');out.align=o.align;}
    if(typeof o.text!=='string'||o.text.length>20000||!color(o.color)||!num(o.size,10,96))throw Error('ข้อความบนกระดาษไม่ถูกต้อง');Object.assign(out,{text:o.text,color:o.color,size:Math.round(o.size),bold:o.bold===true});if(o.links?.length)out.links=validateLinks(o.links,o.text);if(o.marks?.length)out.marks=validateMarks(o.marks,o.text);
   }else {if(typeof o.imageId!=='string'||!/^[a-f0-9-]{36}\.(png|jpg|webp|gif)$/.test(o.imageId))throw Error('รูปภาพไม่ถูกต้อง');out.imageId=o.imageId;if(o.stretch===true)out.stretch=true;if(o.link)out.link=imageLink(o.link);}
   return out;
  })};
 })};
}
export function paperFor(note){
 if(note.paper)return validatePaper(note.paper);
 let seq=0;const stable=()=>('legacy-'+note.id.slice(0,60)+'-'+seq++).slice(0,90),makePage=()=>({id:stable(),template:'ruled',objects:[]});
 const pages=[makePage()];let page=pages[0],y=64,text='';
 const flush=()=>{if(!text)return;for(const line of text.split('\n')){
  // Conservative wrapping keeps all legacy text on pages; the original Delta is retained unchanged.
  for(let i=0;i<Math.max(1,line.length);i+=50){if(y+38>PAGE_H-64){page=makePage();pages.push(page);y=64;}page.objects.push({id:stable(),type:'text',x:64,y,w:PAGE_W-128,h:38,text:line.slice(i,i+50),size:23,color:'#172033',bold:false});y+=38;}
 }text='';};
 for(const op of note.delta?.ops||[]){if(typeof op.insert==='string')text+=op.insert;else if(op.insert?.studyImage){flush();if(y+400>PAGE_H-64){page=makePage();pages.push(page);y=64;}page.objects.push({id:stable(),type:'image',x:64,y,w:PAGE_W-128,h:400,imageId:op.insert.studyImage});y+=432;}}
 if(text.trim())flush();
 // Empty, newly created notes start on a continuous sheet. Existing legacy
 // notes with text/images retain their original page layout until the user
 // explicitly chooses "กระดาษต่อเนื่อง", never silently changing old work.
 const original={version:1,pages};
 return pages.some(p=>p.objects.length)?validatePaper(original):toContinuousPaper(original);
}
// Conversion happens explicitly for saved notebooks. All text, images, inks,
// shapes, tables, IDs and per-word links retain their original content.
export function toContinuousPaper(source){
 const old=validatePaper(source);
 if(old.version===2)return old;
 const first=old.pages[0],objects=[];
 old.pages.forEach((p,index)=>{
  const shift=index*PAGE_H;
  for(const o of p.objects)objects.push({...copy(o),y:o.y+shift});
 });
 const bottom=objects.reduce((max,o)=>Math.max(max,o.y+o.h),0);
 if(objects.length>12000)throw Error('ข้อมูลจากหลายหน้ามีวัตถุมากเกินไปสำหรับกระดาษต่อเนื่องผืนเดียว');
 const height=Math.ceil(Math.max(PAGE_H,old.pages.length*PAGE_H,bottom)/PAGE_H)*PAGE_H;
 if(height>MAX_CANVAS_HEIGHT)throw Error('สมุดนี้ยาวเกินกว่าจะแปลงเป็นผืนเดียวโดยอัตโนมัติ');
 return validatePaper({version:2,pages:[{id:first.id,template:first.template,sections:old.pages.map(({id,template})=>({id,template})),height,objects}]});
}

export function toPagedPaper(source){
 const old=validatePaper(source);
 if(old.version===1)return old;
 const sheet=old.pages[0],sections=sheet.sections||[];
 const rowsByGroup=new Map();for(const o of sheet.objects)if(o.groupId){const row=Math.max(0,Math.floor(o.y/PAGE_H));if(rowsByGroup.has(o.groupId)&&rowsByGroup.get(o.groupId)!==row)throw Error('กลุ่มวัตถุคร่อมหน้า A4 กรุณายกเลิกกลุ่มหรือจัดให้อยู่หน้าเดียวกัน');rowsByGroup.set(o.groupId,row);}
 const pages=Array.from({length:Math.max(1,sections.length)},(_,i)=>({
  id:sections[i]?.id||sheet.id,template:sections[i]?.template||sheet.template,objects:[]
 }));
 for(const obj of sheet.objects){
  const row=Math.max(0,Math.floor(obj.y/PAGE_H)),y=obj.y-row*PAGE_H;
  if(row>=100||obj.x<0||obj.x+obj.w>PAGE_W||y<0||y+obj.h>PAGE_H)
   throw Error('มีวัตถุอยู่นอกหน้าหรือคร่อมขอบ A4 เปิดกรอบ A4 แล้วจัดวัตถุให้อยู่ในหน้าก่อนเปลี่ยน');
  while(pages.length<=row)pages.push({...emptyPage(),template:sheet.template});
  pages[row].objects.push({...obj,y});
 }
 return validatePaper({version:1,pages});
}

export function strokeObject(samples,style){
 samples=samples.filter((p,i)=>!i||p[0]!==samples[i-1][0]||p[1]!==samples[i-1][1]);
 const xs=samples.map(p=>p[0]),ys=samples.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(1,Math.max(...xs)-x),h=Math.max(1,Math.max(...ys)-y);
 return {id:uid(),type:'stroke',x,y,w,h,...style,points:samples.map(p=>[Math.round((p[0]-x)/w*10000)/10000,Math.round((p[1]-y)/h*10000)/10000,Math.round(p[2]*100)/100])};
}
// Groups are flat, page-local membership; all original objects remain editable.
export function expandSelection(objects,ids){
 const wanted=new Set(ids),groups=new Set(objects.filter(o=>wanted.has(o.id)&&o.groupId).map(o=>o.groupId));
 return new Set(objects.filter(o=>wanted.has(o.id)||groups.has(o.groupId)).map(o=>o.id));
}
export function selectionGroupState(objects,ids){
 const chosen=objects.filter(o=>ids.has(o.id)),groups=new Set(chosen.map(o=>o.groupId).filter(Boolean));
 const single=chosen.length>1&&groups.size===1&&chosen.every(o=>o.groupId)&&objects.filter(o=>o.groupId===chosen[0].groupId).length===chosen.length;
 return {canGroup:chosen.length>1&&!single,canUngroup:groups.size>0,single:!!single};
}
export function changeObjectGroups(objects,ids,groupId){
 const expanded=expandSelection(objects,ids);
 return objects.map(o=>{
  if(!expanded.has(o.id))return o;
  const next={...o};if(groupId)next.groupId=groupId;else delete next.groupId;return next;
 });
}
export function cloneGroupedObjects(objects,dx=0,dy=0){
 const groups=new Map();return objects.map(o=>{
  const next={...copy(o),id:uid(),x:o.x+dx,y:o.y+dy};
  if(o.groupId){if(!groups.has(o.groupId))groups.set(o.groupId,uid());next.groupId=groups.get(o.groupId);}
  return next;
 });
}
export function scaleGroupObject(o,box,f){
 const next={...o,x:box.x+(o.x-box.x)*f,y:box.y+(o.y-box.y)*f,w:Math.max(1,o.w*f),h:Math.max(1,o.h*f)};
 if(o.type==='text'){
  const size=n=>Math.max(10,Math.min(96,Math.round(n*f)));
  next.size=size(o.size);next.h=Math.max(next.h,next.size*1.5);
  if(o.border)next.border={...o.border,width:Math.max(1,Math.min(20,o.border.width*f))};
  if(o.marks)next.marks=o.marks.map(m=>m.size===undefined?{...m}:{...m,size:size(m.size)});
 }else if(o.type==='stroke'||o.type==='shape')next.width=Math.max(1,Math.min(40,o.width*f));
 return next;
}
export function bounds(objects){if(!objects.length)return null;const x=Math.min(...objects.map(o=>o.x)),y=Math.min(...objects.map(o=>o.y));return {x,y,w:Math.max(...objects.map(o=>o.x+o.w))-x,h:Math.max(...objects.map(o=>o.y+o.h))-y};}
export function contains(p,b,pad=0){return p.x>=b.x-pad&&p.x<=b.x+b.w+pad&&p.y>=b.y-pad&&p.y<=b.y+b.h+pad;}
export function inPolygon(p,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside;}
export function strokeHit(o,p,radius=12){
 const points=o.points.map(v=>({x:o.x+v[0]*o.w,y:o.y+v[1]*o.h}));
 for(let i=0;i<points.length;i++){const a=points[i],b=points[Math.max(0,i-1)],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));if(Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)<=radius+o.width/2)return true;}return false;
}
// Keep recent page operations only. Refuse history replay across a remote edit to that page.
export function pageHistory(limit=40){let undo=[],redo=[];return {
 record(before,after){if(JSON.stringify(before)===JSON.stringify(after))return;undo.push({before:copy(before),after:copy(after)});while(undo.length>limit||(undo.length>1&&JSON.stringify(undo).length>4000000))undo.shift();redo=[];},
 step(current,back=true){const from=back?undo:redo,to=back?redo:undo,entry=from.at(-1);if(!entry)return null;const expected=back?entry.after:entry.before;if(JSON.stringify(current)!==JSON.stringify(expected)){undo=[];redo=[];throw Error('หน้านี้มีข้อมูลใหม่ จึงหยุดย้อนกลับเพื่อรักษางานจากอีกเครื่อง');}from.pop();to.push(entry);return copy(back?entry.before:entry.after);},
 get canUndo(){return !!undo.length;},get canRedo(){return !!redo.length;}
};}
// JSON key order is not an edit; arrays keep their order.
export function samePaperValue(a,b){
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 if(Array.isArray(a))return a.length===b.length&&a.every((v,i)=>samePaperValue(v,b[i]));
 const keys=Object.keys(a).filter(k=>a[k]!==undefined),other=Object.keys(b).filter(k=>b[k]!==undefined);
 return keys.length===other.length&&keys.every(k=>Object.hasOwn(b,k)&&samePaperValue(a[k],b[k]));
}
const conflictObject=()=>Error('วัตถุมีข้อมูลแก้ไขพร้อมกันจริง กรุณาสำรองงานที่ค้างก่อน');
// Group membership is independent of geometry/content. Conflicting edits to
// the same geometry/content or membership are still refused.
function mergeObject(before,after,current){
 const same=samePaperValue;
 if(same(before,current)||same(after,current))return after;
 if(!after||!current)throw conflictObject();
 const strip=({groupId,...rest})=>rest;
 const a=strip(after),b=strip(before),c=strip(current);
 const localBody=!same(a,b),remoteBody=!same(c,b);
 if(localBody&&remoteBody&&!same(a,c))throw conflictObject();
 const lg=after.groupId!==before.groupId,rg=current.groupId!==before.groupId;
 if(lg&&rg&&after.groupId!==current.groupId)throw conflictObject();
 const body=copy(localBody?a:c),group=lg?after.groupId:current.groupId;
 if(group!==undefined)body.groupId=group;
 return body;
}
export function mergePaper(base,local,remote){
 const same=samePaperValue,bm=new Map(base.pages.map(p=>[p.id,p])),lm=new Map(local.pages.map(p=>[p.id,p])),rm=new Map(remote.pages.map(p=>[p.id,copy(p)]));
 if(base.version!==local.version||base.version!==remote.version){
  if(same(base,remote)||same(local,remote))return validatePaper(local);
  if(same(base,local))return validatePaper(remote);
  throw Error('รูปแบบสมุดเปลี่ยนพร้อมกับการแก้ไขจากอีกเครื่อง กรุณาสำรองงานค้าง');
 }
 for(const [id,b] of bm){
  const l=lm.get(id),r=rm.get(id);if(same(b,l))continue;
  if(!l){if(r&&!same(b,r))throw Error('หน้าที่ลบมีการแก้จากอีกเครื่อง กรุณาเก็บฉบับนี้ก่อนแล้วลองใหม่');rm.delete(id);continue;}
  if(!r)throw Error('หน้านี้ถูกลบจากอีกเครื่อง กรุณาสำรองงานที่กำลังทำ');
  if(l.template!==b.template){if(r.template!==b.template&&r.template!==l.template)throw Error('รูปแบบกระดาษมีข้อมูลชนกัน');r.template=l.template;}
  if(!same(l.sections,b.sections)){
   if(!same(r.sections,b.sections)&&!same(r.sections,l.sections))throw Error('พื้นหลังกระดาษเปลี่ยนพร้อมกัน');
   if(l.sections===undefined)delete r.sections;else r.sections=copy(l.sections);
  }
  if(local.version===2)r.height=Math.max(pageHeight(l),pageHeight(r));
  const bo=new Map(b.objects.map(o=>[o.id,o])),lo=new Map(l.objects.map(o=>[o.id,o])),ro=new Map(r.objects.map(o=>[o.id,o]));
  const ids=m=>[...m.keys()],baseOrder=ids(bo).filter(k=>lo.has(k)),localOrder=ids(lo).filter(k=>bo.has(k));
  const reordered=!same(baseOrder,localOrder);
  if(reordered&&!same(ids(ro),ids(bo))&&!same(ids(ro),ids(lo)))throw Error('ลำดับเลเยอร์เปลี่ยนจากอีกเครื่อง');
  for(const [oid,before] of bo){const after=lo.get(oid),current=ro.get(oid);if(same(before,after))continue;const merged=mergeObject(before,after,current);if(merged)ro.set(oid,copy(merged));else ro.delete(oid);}
  for(const [oid,o] of lo)if(!bo.has(oid)){if(ro.has(oid)&&!same(ro.get(oid),o))throw conflictObject();ro.set(oid,copy(o));}
  r.objects=reordered?ids(lo).map(k=>ro.get(k)).filter(Boolean):[...ro.values()];
 }
 for(const [id,p] of lm)if(!bm.has(id)){if(rm.has(id)&&!same(rm.get(id),p))throw Error('หน้ากระดาษใหม่มีข้อมูลซ้อนกัน');rm.set(id,copy(p));}
 return validatePaper({version:local.version===2||remote.version===2?2:1,pages:[...rm.values()]});
}
