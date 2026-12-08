// All dimensions and positions are paper coordinates. Each image remains an
// independent editable object; never overlap images within an import batch.
export function layoutImages(sizes,anchor,width,height,direction='vertical',gap=24){
 if(!['vertical','horizontal'].includes(direction)||!Number.isFinite(width)||width<=0||!Number.isFinite(height)||height<=0||!Number.isFinite(gap)||gap<0)throw Error('รูปแบบจัดเรียงภาพไม่ถูกต้อง');
 if(!sizes.length)return [];
 const items=sizes.map(({w,h})=>{
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)throw Error('ขนาดภาพไม่ถูกต้อง');
  const scale=Math.min(1,width/w,height/h);return {w:w*scale,h:h*scale};
 });
 const clamp=(v,max)=>Math.max(0,Math.min(max,Number.isFinite(v)?v:0));
 const left=clamp(anchor.x,width-Math.max(...items.map(o=>o.w)));
 let x=left,y=0,rowHeight=0;const result=[];
 for(const o of items){
  if(direction==='horizontal'&&x+o.w>width+1e-6){x=0;y+=rowHeight+gap;rowHeight=0;}
  result.push({...o,x:direction==='vertical'?left:x,y});
  if(direction==='vertical')y+=o.h+gap;
  else{x+=o.w+gap;rowHeight=Math.max(rowHeight,o.h);}
 }
 const bottom=Math.max(...result.map(o=>o.y+o.h));
 if(bottom>height+1e-6)throw Error('ภาพทั้งหมดไม่พอดีกระดาษหน้านี้ กรุณาใช้กระดาษต่อเนื่องหรือแบ่งนำเข้าเป็นชุด');
 const top=clamp(anchor.y,Math.max(0,height-bottom));
 return result.map(o=>({...o,y:o.y+top}));
}
