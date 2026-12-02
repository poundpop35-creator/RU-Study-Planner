import {snapshotDigest} from './sync-receipt.js?v=20261129-clear-sync';
import {validateEnvelope,referencedImages} from './notebook-core.js?v=20261130-region';
import {validateState} from './core.js?v=balanced-friday-replays-20261120';
let dbPromise;
function db(){return dbPromise??=new Promise((resolve,reject)=>{const r=indexedDB.open('ru-study-local-work',1);r.onupgradeneeded=()=>r.result.createObjectStore('journal');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function journal(key,value){
 const d=await db();return new Promise((resolve,reject)=>{const t=d.transaction('journal','readwrite'),s=t.objectStore('journal');if(value===null)s.delete(key);else s.put(value,key);t.oncomplete=()=>resolve(true);t.onabort=t.onerror=()=>reject(t.error||Error('IndexedDB failed'));});
}
async function readJournal(prefixes){
 const d=await db();return new Promise((resolve,reject)=>{
  const t=d.transaction('journal','readonly'),r=t.objectStore('journal').openCursor(),values=[];
  r.onsuccess=()=>{const c=r.result;if(!c)return;if(prefixes.some(p=>String(c.key).startsWith(p)))values.push({key:c.key,value:c.value});c.continue();};
  t.oncomplete=()=>resolve(values);t.onabort=t.onerror=()=>reject(t.error||Error('IndexedDB read failed'));
 });
}
self.onmessage=async({data:m})=>{
 try{let result;
  if(m.kind==='prepare'){
   const snapshot=validateEnvelope(m.payload,validateState),serialized=JSON.stringify(snapshot);
   if(new TextEncoder().encode(serialized).byteLength>12000000)throw Error('พื้นที่ข้อมูลเต็ม: เกิน 12 MB กรุณาส่งออกสำรองก่อนเพิ่มงาน');
   result={body:'{"expected_revision":'+m.revision+',"new_payload":'+serialized+'}',images:[...referencedImages(snapshot.notebook)],hash:await snapshotDigest(snapshot).catch(()=>null)};
  }else if(m.kind==='journal')result=await journal(m.key,m.value);
  else if(m.kind==='readJournal')result=await readJournal(m.prefixes);
  else throw Error('unknown work');
  self.postMessage({id:m.id,result});
 }catch(err){self.postMessage({id:m.id,error:err.message||'worker failed'});}
};
