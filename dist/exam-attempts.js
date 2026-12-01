import {supabaseConfig as cfg} from './supabase-config.js';
import {sharedKey} from './shared-space.js?v=20261130-region';
export function summarizeAttempt(items,answers,{key=q=>String(q.id),gradable=q=>Number.isInteger(q.a),correct=(q,v)=>q.a===v}={}){
 const answered=items.filter(q=>Object.hasOwn(answers,key(q))),graded=items.filter(gradable),n=answered.filter(q=>gradable(q)&&correct(q,answers[key(q)])).length;
 return {total:items.length,answered:answered.length,gradable:graded.length,correct:n,percent:graded.length?Math.round(n*100/graded.length):0,complete:answered.length===items.length};
}
export function restartAttempt(state,summary,at=new Date().toISOString()){
 return {answers:{},history:[...state.history,...(summary.answered?[{...summary,at}]:[])]};
}
export function createExamAttempts({course,request,legacy=()=>({}),onChange=()=>{},onStatus=()=>{}}){
 const rows=new Map(),pending=new Set();
 const call=request||(async(set,body)=>{
  const url=cfg.url+'/functions/v1/exam-attempts?'+new URLSearchParams({course,set});
  const response=await fetch(url,{method:body?'POST':'GET',headers:{apikey:cfg.publishableKey,'x-study-key':sharedKey,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(20000)});
  const value=await response.json();if(!response.ok){const err=Error(value.error||'เชื่อมต่อประวัติข้อสอบไม่สำเร็จ');err.code=value.code;throw err;}return value;
 });
 const state=set=>rows.get(String(set))?.state||{answers:legacy(String(set)),history:[]};
 const ready=set=>rows.has(String(set));
 async function load(set){set=String(set);if(pending.has(set))return;pending.add(set);
  try{const row=await call(set);const changed=!rows.has(set)||JSON.stringify(rows.get(set))!==JSON.stringify(row);rows.set(set,row);if(changed)onChange(set);onStatus(set,'ซิงก์ประวัติข้อสอบแล้ว');}
  catch(err){onStatus(set,err.message||'โหลดประวัติไม่สำเร็จ');throw err;}finally{pending.delete(set);}
 }
 async function change(set,fn){set=String(set);if(pending.has(set))throw Error('กำลังบันทึกหรือโหลดชุดนี้ กรุณาลองอีกครั้ง');
  if(!ready(set))await load(set);
  pending.add(set);onStatus(set,'กำลังบันทึก Cloud…');
  try{const row=rows.get(set),next=fn(structuredClone(state(set)));const result=await call(set,{expected_revision:row?.revision||0,state:next});rows.set(set,result);onChange(set);onStatus(set,'ซิงก์ประวัติข้อสอบแล้ว');return result.state;}
  catch(err){if(err.code==='40001')try{rows.set(set,await call(set));onChange(set);}catch{}onStatus(set,err.message||'บันทึกไม่สำเร็จ');throw err;}finally{pending.delete(set);}
 }
 return {state,ready,managed:set=>!!rows.get(String(set)),busy:set=>pending.has(String(set)),load,answer:(set,key,value)=>change(set,s=>({...s,answers:{...s.answers,[String(key)]:value}})),reset:(set,summary)=>change(set,s=>restartAttempt(s,summary))};
}
export function renderAttemptHistory(root,history,current){
 if(!root)return;root.replaceChildren();
 const complete=[...history.filter(h=>h.complete),...(current?.complete?[current]:[])],scores=complete.map(h=>h.percent),summary=document.createElement('p');
 summary.textContent='รอบที่ '+(history.length+1)+' · รอบก่อน '+history.length+' ครั้ง · คะแนนล่าสุด '+(complete.length?complete.at(-1).percent+'%':'—')+' · สูงสุด '+(scores.length?Math.max(...scores)+'%':'—');
 root.append(summary);
 if(current?.complete){const p=document.createElement('p');p.textContent='รอบปัจจุบัน '+current.correct+'/'+current.gradable+' ('+current.percent+'%)';root.append(p);}
 if(history.length){const list=document.createElement('ol');for(const [i,h] of history.entries()){const li=document.createElement('li');li.textContent='ครั้งที่ '+(i+1)+' · '+h.correct+'/'+h.gradable+' ('+h.percent+'%) · '+(h.complete?'ครบชุด':'ยังไม่ครบ '+h.answered+'/'+h.total)+' · '+new Date(h.at).toLocaleString('th-TH');list.append(li);}root.append(list);}
}
