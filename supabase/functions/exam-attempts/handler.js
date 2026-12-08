const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type,apikey,x-study-key,x-bank-key','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{...cors,'Content-Type':'application/json'}});
const coursePattern=/^(POL(?:1101|2104|2106|2107|2200|2301|2303)(?:-OWN)?|PALAD)$/;
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const nonnegative=n=>Number.isSafeInteger(n)&&n>=0;
export function validState(s){
 if(!record(s)||!record(s.answers)||!Array.isArray(s.history)||s.history.length>2000)return false;
 if(Object.keys(s.answers).length>3000||!Object.entries(s.answers).every(([k,v])=>k.length>0&&k.length<=150&&k!=='__proto__'&&k!=='constructor'&&k!=='prototype'&&Number.isInteger(v)&&v>=0&&v<=20))return false;
 return s.history.every(h=>record(h)&&typeof h.at==='string'&&h.at.length<=40&&Number.isFinite(Date.parse(h.at))&&[h.total,h.answered,h.correct,h.gradable,h.percent].every(nonnegative)&&h.total<=3000&&h.answered<=h.total&&h.gradable<=h.total&&h.correct<=Math.min(h.answered,h.gradable)&&h.percent<=100&&typeof h.complete==='boolean');
}
async function readBody(req){
 const max=512000;if(Number(req.headers.get('content-length'))>max)throw Error('too large');
 const reader=req.body?.getReader(),decoder=new TextDecoder();let size=0,body='';
 if(reader)while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();throw Error('too large');}body+=decoder.decode(value,{stream:true});}
 return JSON.parse(body+decoder.decode());
}
export function createExamHandler(admin){return async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 try{
  const key=req.headers.get('x-study-key')||'';
  if(!/^[a-f0-9]{64}$/.test(key))return json({error:'ไม่มีสิทธิ์เข้าถึงพื้นที่เรียน'},401);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
  const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  const {data:space,error:spaceError}=await admin.from('ru_study_personal_spaces').select('id').eq('key_hash',hash).maybeSingle();
  if(spaceError)throw spaceError;if(!space)return json({error:'ไม่พบพื้นที่เรียน'},404);
  const url=new URL(req.url),course=url.searchParams.get('course')||'',set=url.searchParams.get('set')||'';
  if(course==='POL2301-OWN'){
   const bankKey=req.headers.get('x-bank-key')||'';
   if(!/^[a-f0-9]{48}$/.test(bankKey))return json({error:'กรุณาเปิดลิงก์คลังข้อสอบส่วนตัว'},403);
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(bankKey));
   const bankHash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
   const bank=()=>admin.from('ru_study_private_exam_sets').select(url.searchParams.get('bank')==='1'?'set_key,label,items':'set_key').eq('course',course).eq('bank_key_hash',bankHash);
   if(url.searchParams.get('bank')==='1'){
    if(req.method!=='GET')return json({error:'ไม่รองรับคำขอ'},405);
    const {data,error}=await bank();if(error)throw error;if(!data?.length)return json({error:'รหัสเข้าถึงคลังไม่ถูกต้อง'},403);
    const order=['1-69','s-68','2-68','s-67','1-67'];
    data.sort((a,b)=>order.indexOf(a.set_key)-order.indexOf(b.set_key));
    return json({name:'องค์การและการบริหารในภาครัฐ · ข้อสอบจากเอกสาร',sets:Object.fromEntries(data.map(x=>[x.set_key,x.label])),items:data.flatMap(x=>x.items)});
   }
   const {data,error}=await bank().eq('set_key',set).maybeSingle();if(error)throw error;if(!data)return json({error:'ไม่มีสิทธิ์เข้าถึงชุดข้อสอบ'},403);
  }
  if(!coursePattern.test(course)||!set||set.length>150||/[\x00-\x1f]/.test(set))return json({error:'ไม่พบชุดข้อสอบ'},400);
  const table=()=>admin.from('ru_study_exam_attempts');
  const filter=q=>q.eq('space_id',space.id).eq('course',course).eq('set_key',set);
  if(req.method==='GET'){
   const {data,error}=await filter(table().select('state,revision')).maybeSingle();if(error)throw error;return json(data);
  }
  if(req.method!=='POST')return json({error:'ไม่รองรับคำขอ'},405);
  let body;try{body=await readBody(req);}catch{return json({error:'ข้อมูลไม่ถูกต้องหรือมีขนาดใหญ่เกินไป'},400);}
  if(!body||!nonnegative(body.expected_revision)||!validState(body.state))return json({error:'ข้อมูลรอบสอบไม่ถูกต้อง'},400);
  const {expected_revision:rev,state}=body;
  let result;
  if(rev===0)result=await table().insert({space_id:space.id,course,set_key:set,state,revision:1}).select('state,revision').single();
  else result=await filter(table().update({state,revision:rev+1,updated_at:new Date().toISOString()})).eq('revision',rev).select('state,revision').maybeSingle();
  if(result.error?.code==='23505'||!result.error&&!result.data)return json({error:'ชุดนี้มีการเปลี่ยนแปลงจากอีกเครื่อง กรุณาเลือกคำตอบอีกครั้ง',code:'40001'},409);
  if(result.error)throw result.error;return json(result.data);
 }catch{return json({error:'เชื่อมต่อประวัติข้อสอบไม่สำเร็จ กรุณาลองใหม่'},503);}
};}
