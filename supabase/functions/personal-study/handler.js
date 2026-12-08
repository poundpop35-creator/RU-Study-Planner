const cors={
 'Access-Control-Allow-Origin':'*',
 'Access-Control-Allow-Headers':'content-type,apikey,x-study-key',
 'Access-Control-Allow-Methods':'GET,POST,OPTIONS',
 'Cache-Control':'no-store',
 'X-Content-Type-Options':'nosniff'
};
const types={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif'};
const imagePattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp|gif)$/i;
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json'}});
async function limitedBody(req,max){
 if(Number(req.headers.get('content-length'))>max)throw {status:413};
 return limitedStream(req.body,max);
}
async function limitedStream(stream,max){
 const chunks=[];let size=0;const reader=stream?.getReader();
 if(reader)while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();throw {status:413};}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}return bytes;
}
// Apply against the exact revision read from the database. The final CAS
// protects against concurrent legacy full saves as well as incremental saves.
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const validNoteId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,90}$/.test(id);
export function applyWorkspacePatch(base,patch){
 if(!record(base)||!record(base.notebook)||!Array.isArray(base.notebook.notes)||!record(patch)||patch.version!==1||!Array.isArray(patch.order)||!Array.isArray(patch.upserts)||patch.order.length>500||patch.upserts.length>500)throw Error('invalid patch');
 const order=new Set(patch.order);
 if(order.size!==patch.order.length||!patch.order.every(validNoteId))throw Error('invalid order');
 const notes=new Map(base.notebook.notes.map(n=>[n.id,n])),seen=new Set();
 for(const n of patch.upserts){
  if(!record(n)||!validNoteId(n.id)||!order.has(n.id)||seen.has(n.id))throw Error('invalid note');
  seen.add(n.id);notes.set(n.id,n);
 }
 if(patch.order.some(id=>!notes.has(id)))throw Error('missing note');
 if('workspace' in patch&&(!record(patch.workspace)||'notebook' in patch.workspace||patch.workspace.version!==1||!record(patch.workspace.progress)))throw Error('invalid workspace');
 if('notebook' in patch&&(!record(patch.notebook)||'notes' in patch.notebook||![1,2,3,4,5,6,7,8,9,10].includes(patch.notebook.version)))throw Error('invalid notebook');
 const omit=(obj,key)=>Object.fromEntries(Object.entries(obj).filter(([k])=>k!==key));
 return {...(patch.workspace??omit(base,'notebook')),notebook:{...(patch.notebook??omit(base.notebook,'notes')),notes:patch.order.map(id=>notes.get(id))}};
}
// Custom authentication: a 256-bit secret is required for EVERY data operation.
// The database stores only SHA-256(secret); URLs and logs never receive the key.
export function createHandler(admin){return async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 try{
  const key=req.headers.get('x-study-key')||'';
  if(!/^[0-9a-f]{64}$/.test(key))return json({error:'ไม่มีลิงก์ส่วนตัวที่ถูกต้อง'},401);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
  const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  const route=new URL(req.url).pathname.split('/personal-study').pop();
  const table=()=>admin.from('ru_study_personal_spaces');
  let {data:space,error}=await table().select('id,revision,updated_at').eq('key_hash',hash).maybeSingle();
  if(error)throw error;
  if(route==='/open'&&req.method==='POST'){
   if(!space){
    const inserted=await table().insert({key_hash:hash}).select('id,revision,updated_at').single();
    if(inserted.error?.code==='23505'){
     const found=await table().select('id,revision,updated_at').eq('key_hash',hash).single();
     if(found.error)throw found.error;space=found.data;
    }else {if(inserted.error)throw inserted.error;space=inserted.data;}
   }
   return json({id:space.id});
  }
  if(!space)return json({error:'ไม่พบข้อมูลสำหรับลิงก์นี้'},404);
  if(route==='/workspace'&&req.method==='GET'){
   const {data,error}=await table().select('payload,revision,updated_at').eq('id',space.id).single();
   if(error)throw error;return json(data.payload?{...data,patch_version:1}:null);
  }
  if(route==='/workspace'&&req.method==='POST'){
   let body;try{let bytes=await limitedBody(req,4194304);if(req.headers.get('content-type')==='application/gzip'){bytes=await limitedStream(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),12001000);}body=JSON.parse(new TextDecoder().decode(bytes));}catch(err){if(err.status)throw err;return json({error:'รูปแบบข้อมูลไม่ถูกต้อง'},400);}
   if(!record(body))return json({error:'รูปแบบพื้นที่เรียนไม่ถูกต้อง'},400);
   const {expected_revision}=body;let new_payload=body.new_payload;
   if(!Number.isSafeInteger(expected_revision)||expected_revision<0)return json({error:'รูปแบบพื้นที่เรียนไม่ถูกต้อง'},400);
   if(expected_revision!==space.revision)return json({error:'มีข้อมูลใหม่จากอีกเครื่อง',code:'40001'},409);
   if('patch' in body){
    if('new_payload' in body)return json({error:'ส่งข้อมูลซ้ำรูปแบบ'},400);
    const {data:base,error}=await table().select('payload,revision').eq('id',space.id).single();
    if(error)throw error;
    if(base.revision!==expected_revision)return json({error:'มีข้อมูลใหม่จากอีกเครื่อง',code:'40001'},409);
    try{new_payload=applyWorkspacePatch(base.payload,body.patch);}catch{return json({error:'ข้อมูลส่วนที่แก้ไขไม่ตรงกับฉบับเดิม กรุณาลองซิงก์ใหม่'},400);}
   }
   if(!new_payload||new_payload.version!==1||!record(new_payload.progress)||!Array.isArray(new_payload.notebook?.notes))return json({error:'รูปแบบพื้นที่เรียนไม่ถูกต้อง'},400);
   if(new TextEncoder().encode(JSON.stringify(new_payload)).byteLength>12000000)return json({error:'ข้อมูลสมุดรวมเกิน 12 MB กรุณาส่งออกสำรองก่อนเพิ่มงาน'},413);
   const {data,error}=await table().update({payload:new_payload,revision:expected_revision+1,updated_at:new Date().toISOString()}).eq('id',space.id).eq('revision',expected_revision).select('revision,updated_at').maybeSingle();
   if(error?.code==='23514')return json({error:'ข้อมูลสมุดเกินขนาดที่ฐานข้อมูลรองรับ',code:'WORKSPACE_CAPACITY'},413);if(error)throw error;if(!data)return json({error:'มีข้อมูลใหม่จากอีกเครื่อง',code:'40001'},409);return json(data);
  }
  if(route.startsWith('/document/')){
   const id=route.slice(10);
   if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|doc|docx|ppt|pptx)$/.test(id))return json({error:'ชื่อเอกสารไม่ถูกต้อง'},400);
   const bucket=admin.storage.from('ru-study-personal-documents'),path=space.id+'/'+id;
   if(req.method==='POST'){
    if(req.headers.get('content-type')!=='application/octet-stream')return json({error:'ชนิดข้อมูลไม่ถูกต้อง'},415);
    const bytes=await limitedBody(req,20971520);if(!bytes.length)return json({error:'ไฟล์เอกสารว่าง'},400);
    const {error}=await bucket.upload(path,bytes,{contentType:'application/octet-stream',upsert:false});
    if(error&&!['409','Duplicate'].includes(String(error.statusCode||error.error))&&!/already exists|duplicate/i.test(error.message||''))throw error;
    return json({ok:true});
   }
   if(req.method==='GET'){
    const {data,error}=await bucket.download(path);if(error)return json({error:'ไม่พบเอกสารในพื้นที่เรียนนี้'},404);
    return new Response(data,{headers:{...cors,'Content-Type':'application/octet-stream','Content-Disposition':'attachment'}});
   }
  }
  if(route.startsWith('/image/')){
   const id=route.slice(7);if(!imagePattern.test(id))return json({error:'ชื่อรูปไม่ถูกต้อง'},400);
   const bucket=admin.storage.from('ru-study-personal-notes'),path=space.id+'/'+id;
   if(req.method==='POST'){
    const type=req.headers.get('content-type')||'';
    if(!types[type]||!id.endsWith('.'+types[type]))return json({error:'ชนิดรูปไม่ถูกต้อง'},415);
    const bytes=await limitedBody(req,5242880);if(!bytes.length)return json({error:'รูปว่าง'},400);
    const {error}=await bucket.upload(path,bytes,{contentType:type,upsert:false});
    if(error&&!['409','Duplicate'].includes(String(error.statusCode||error.error))&&!/already exists|duplicate/i.test(error.message||''))throw error;
    return json({ok:true});
   }
   if(req.method==='GET'){
    const {data,error}=await bucket.download(path);if(error)return json({error:'ไม่พบรูปในห้องเรียนนี้'},404);
    return new Response(data,{headers:{...cors,'Content-Type':data.type}});
   }
  }
  return json({error:'ไม่พบรายการที่ต้องการ'},404);
 }catch(err){return json({error:err.status===413?'ไฟล์ใหญ่เกินขนาดที่รองรับ':'เชื่อมต่อพื้นที่เรียนไม่สำเร็จ กรุณาลองอีกครั้ง'},err.status||503);}
};}
