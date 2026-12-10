import {baselineNote,workspaceBaseline,validBaseline,rebaseWorkspace} from './workspace-rebase.js?v=20261209-live';
import {workspacePatch} from './workspace-patch.js?v=20261208-delta';
import {snapshotDigest,receiptStore} from './sync-receipt.js?v=20261129-clear-sync';
import {samePaperValue} from './paper-core.js?v=20261130-region';
import {createWorkspaceWorker} from './workspace-worker-client.js?v=20261202-notebook-save';
import {protectsNote} from './course-notebook.js?v=20261130-region';
import {createSharedClient,legacyKeys,migrateLegacy} from './shared-space.js?v=20261209-live';
import {accountClient,lookupAccount,sessionKey} from './notebook-account.js';
import {createPersonalClient,personalKey} from './personal-client.js?v=20261202-notebook-save';
import {supabaseConfig as config} from './supabase-config.js?v=20261027c';
import {freshState,validateState} from './core.js?v=balanced-friday-replays-20261120';
import {freshNotebook,validateEnvelope,validateNotebook,referencedImages} from './notebook-core.js?v=20261130-region';
import {getImage,putImage,newImageId} from './image-store.js?v=20261027c';
import {attachmentPath,storedDocuments,documentFromBackup,validateFiles} from './note-files.js?v=20261124-documents20';
// Access IndexedDB directly if the worker is blocked or has timed out.
function directJournal(kind,key,value){
 return new Promise((resolve,reject)=>{
  if(!globalThis.indexedDB){reject(Error('IndexedDB unavailable'));return;}
  let db,tx,done=false;
  const finish=(err,result)=>{if(done)return;done=true;clearTimeout(timer);db?.close();err?reject(err):resolve(result);};
  const timer=setTimeout(()=>{try{tx?.abort();}catch{}finish(Error('IndexedDB timeout'));},10000);
  try{
   const req=indexedDB.open('ru-study-local-work',1);
   req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('journal'))req.result.createObjectStore('journal');};
   req.onerror=()=>finish(req.error||Error('IndexedDB open failed'));
   req.onblocked=()=>finish(Error('IndexedDB blocked'));
   req.onsuccess=()=>{
    db=req.result;if(done){db.close();return;}
    try{
     tx=db.transaction('journal',kind==='write'?'readwrite':'readonly');
     const store=tx.objectStore('journal'),op=kind==='write'?store.put(value,key):store.get(key);
     tx.oncomplete=()=>finish(null,kind==='write'?true:op.result);
     tx.onabort=tx.onerror=()=>finish(tx.error||Error('IndexedDB transaction failed'));
    }catch(err){finish(err);}
   };
  }catch(err){finish(err);}
 });
}
export const workspaceKey=id=>'ru-study-workspace.v1:'+id;
const scriptLoads=new Map();
export function loadScript(src){if(!scriptLoads.has(src))scriptLoads.set(src,new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>{scriptLoads.delete(src);reject(Error('โหลดเครื่องมือไม่สำเร็จ กรุณาลองอีกครั้ง'));};document.head.append(s);}));return scriptLoads.get(src);}
const empty=()=>({version:1,progress:freshState(),notebook:freshNotebook()});
export function assertCapacity(payload){if(payload?.progress&&new TextEncoder().encode(JSON.stringify(payload.progress)).byteLength>3800000)throw Error('พื้นที่ข้อมูลความคืบหน้าเต็ม กรุณาส่งออกสำรองก่อนเพิ่มงาน');if(new TextEncoder().encode(JSON.stringify(payload)).byteLength>12000000)throw Error('พื้นที่ข้อมูลเต็ม: เกิน 12 MB กรุณาส่งออกสำรองก่อนเพิ่มงาน');}
const clone=value=>JSON.parse(JSON.stringify(value));
const message=err=>err?.code==='40001'?'ข้อมูลในเครื่องต่างจาก Cloud กรุณาตรวจสอบฉบับก่อนซิงก์':err?.message||'เชื่อมต่อ Supabase ไม่ได้ กรุณาลองอีกครั้ง';
// Supabase is authoritative. Device storage is only a recovery queue/cache.
export function createStudySpace({storage,progress,onProgress=()=>{},onChange=()=>{},onStatus=()=>{},clientFactory,settingsFetcher=fetch,imageStore={get:getImage,put:putImage},checkpointStore}){
 let membership={},migrationWarning='';
 let scope='guest',user=null,client=null,revision=0,dirty=false,conflict=false,timer,poll,busy=false,epoch=0,edit=0,locked=false,initialized=false,hydrated=false,disposed=false;
 let status='กำลังเชื่อมต่อพื้นที่เรียน…',phase='loading',lastSync='',providers={},cacheWarning='',payload=empty(),subscription;
 const uploaded=new Set(),removeListeners=[],work=createWorkspaceWorker();let autoSyncGuard=null;
 const canAutoSync=()=>!autoSyncGuard||autoSyncGuard();
 const PAPER_CLOUD_IDLE=300000;
 const statusListeners=new Set();let receipt=null,cacheSerial=0,cacheSavedAt=0,localCheckpointPending=false,useIndexedCache=false;
 const checkpointKey=()=>workspaceKey(scope)+':checkpoint';
 const localCheckpoint=checkpointStore||{write:(key,value)=>directJournal('write',key,value).catch(()=>work.journal(key,value)),read:async key=>directJournal('read',key).catch(async()=>(await work.readJournal([key])).find(x=>x.key===key)?.value)};
 const receiptCache=()=>receiptStore(storage,workspaceKey(scope)+':submitted');
 function clearAttempt(){pendingAttempt=null;receipt=null;receiptCache().clear();}
 let baseline=null,pendingAttempt=null,lastNotebookJSON=JSON.stringify(payload.notebook);
 const attemptedSnapshot=()=>pendingAttempt?.body?JSON.parse(pendingAttempt.body).new_payload:pendingAttempt?.snapshot;
 function rememberNotebook(){lastNotebookJSON=JSON.stringify(payload.notebook);}
 function automaticSync(){return sync(false,true);}
 function notify(){const info=api.info();onStatus(info);for(const fn of statusListeners){try{fn(info);}catch{}}}
 function setStatus(text,state){if(status===text&&phase===state)return;status=text;phase=state;notify();}
 function cacheBackup(suffix,value){try{storage.setItem(workspaceKey(scope)+':'+suffix+':'+Date.now(),JSON.stringify(value));return true;}catch{return false;}}
 async function recoveryBackup(value){
  const suffix='recovery',key=workspaceKey(scope)+':'+suffix+':'+Date.now();
  // Large notebooks can exceed the synchronous storage quota. Reuse the
  // durable IndexedDB journal, but keep the recovery record separate from
  // the rolling checkpoint so later edits cannot overwrite it.
  if(cacheBackup(suffix,value))return;
  try{if(await localCheckpoint.write(key,value)===false)throw Error('recovery write failed');}
  catch{throw Error('เก็บฉบับกู้คืนไม่สำเร็จทั้งในเครื่องและ IndexedDB ให้สร้างและบันทึกไฟล์กู้คืนด้านล่าง แล้วเลือกไฟล์นั้นเพื่อใช้ฉบับเครื่องนี้');}
 }
 let resolving=false;
 async function restore(){
  payload=empty();revision=0;dirty=false;lastSync='';locked=false;cacheWarning='';baseline=null;pendingAttempt=null;receipt=receiptCache().read();
  cacheSavedAt=0;useIndexedCache=false;localCheckpointPending=false;cacheSerial++;
  const ticket=epoch,key=checkpointKey();let local=null,backup=null;
  const decode=v=>{if(!v)return null;const x=typeof v==='string'?JSON.parse(v):v;return {...x,payload:validateEnvelope(x.payload,validateState)};};
  try{local=decode(storage.getItem(workspaceKey(scope)));}catch{cacheWarning='อ่านสำเนาในเครื่องไม่ได้';}
  try{backup=decode(await localCheckpoint.read(key));}catch{}
  if(ticket!==epoch||disposed)return;
  const useBackup=backup&&(!local||Number(backup.savedAt||0)>Number(local.savedAt||0));
  const v=useBackup?backup:local;
  if(v){payload=v.payload;revision=Number.isSafeInteger(v.revision)&&v.revision>=0?v.revision:0;dirty=v.dirty===true;lastSync=v.lastSync||'';cacheSavedAt=Number(v.savedAt)||0;useIndexedCache=!!useBackup;cacheWarning='';baseline=validBaseline(v.baseline,revision)?v.baseline:null;}
  rememberNotebook();
 }
 function persist(){
  const savedAt=cacheSavedAt=Math.max(Date.now(),cacheSavedAt+1),record={payload:{...payload},revision,dirty,lastSync,savedAt,...(validBaseline(baseline,revision)?{baseline}:{})},serial=++cacheSerial,ticket=epoch,key=checkpointKey();
  if(!useIndexedCache)try{storage.setItem(workspaceKey(scope),JSON.stringify(record));cacheWarning='';localCheckpointPending=false;return true;}catch{useIndexedCache=true;}
  // IndexedDB can hold the recovery copy when the synchronous browser quota
  // is full. Do not report durable until its transaction has committed.
  localCheckpointPending=true;cacheWarning='กำลังเก็บสำรองใน IndexedDB';
  Promise.resolve().then(()=>localCheckpoint.write(key,record)).then(()=>{
   if(ticket!==epoch||disposed||serial!==cacheSerial)return;
   localCheckpointPending=false;cacheWarning='';notify();
  },()=>{
   if(ticket!==epoch||disposed||serial!==cacheSerial)return;
   localCheckpointPending=false;cacheWarning='เก็บสำเนาในเครื่องไม่สำเร็จ กรุณาซิงก์หรือสำรองก่อนปิด';notify();
  });
  return false;
 }
 function requireAccount(){if(!user)throw Error('กำลังเชื่อมต่อพื้นที่บันทึกใน Supabase กรุณาลองอีกครั้ง');if(!hydrated||locked)throw Error('ยังโหลดข้อมูลบัญชีจาก Supabase ไม่สำเร็จ กรุณาลองเชื่อมต่ออีกครั้ง');}
 function schedule(delay=autoSyncGuard?PAPER_CLOUD_IDLE:3000){clearTimeout(timer);timer=setTimeout(automaticSync,delay);timer?.unref?.();}
 function changed(){requireAccount();edit++;dirty=true;rememberNotebook();persist();setStatus(autoSyncGuard?'เก็บงานในเครื่องแล้ว · ซิงก์เมื่อพัก':'กำลังรอบันทึกใน Supabase…','pending');schedule();return true;}
 const journaledBases=new Map();
 const paperBaseKey=id=>workspaceKey(scope)+':live-base:'+id;
 function rememberPaperBase(note){
  const hash=baseline?.notes?.[note.id],base=baselineNote(baseline,note.id);
  if(!hash||!base||journaledBases.get(note.id)===hash)return;
  journaledBases.set(note.id,hash);
  localCheckpoint.write(paperBaseKey(note.id),{hash,note:base}).catch(()=>{if(journaledBases.get(note.id)===hash)journaledBases.delete(note.id);});
 }
 async function readPaperBase(id,hash){
  const entry=await localCheckpoint.read(paperBaseKey(id)).catch(()=>null);
  return entry?.hash===hash?entry.note:null;
 }
 async function fetchRemote(uid){const {data,error}=await client.from('ru_study_workspaces').select('payload,revision,updated_at').eq('user_id',uid).maybeSingle();if(error)throw error;return data;}
 async function upload(id,blob,uid){const {error}=await client.storage.from('ru-study-notes').upload(uid+'/'+id,blob,{contentType:blob.type,upsert:false});if(error&&!['409','Duplicate'].includes(String(error.statusCode||error.error))&&!/already exists|duplicate/i.test(error.message||''))throw error;}
 async function sync(force=false,automatic=false){
  if(!user||!client||busy||(conflict&&automatic)||disposed)return;
  if(automatic&&!force&&hydrated&&!canAutoSync()){if(dirty)schedule();return;}
  const ticket=epoch,uid=user.id,wasHydrated=hydrated;busy=true;clearTimeout(timer);
  if(dirty||!wasHydrated)setStatus(dirty?'กำลังบันทึกใน Supabase…':'กำลังตรวจข้อมูลจาก Supabase…',dirty?'saving':'loading');
  try{
   const remote=await fetchRemote(uid);if(ticket!==epoch)return;
   if(automatic&&!force&&wasHydrated&&!canAutoSync()){setStatus(dirty?'เก็บงานแล้ว · รอจังหวะพักเพื่อซิงก์':'เชื่อมต่อ Supabase แล้ว',dirty?'pending':'saved');return;}
   if(remote){
    const incoming=validateEnvelope(remote.payload,validateState);
    const oldBaseline=baseline,remoteBaseline=await workspaceBaseline(incoming,remote.revision).catch(()=>null);if(ticket!==epoch||disposed)return;
    referencedImages(incoming.notebook).forEach(id=>uploaded.add(id));
    // The cloud is authoritative: even an equal revision is insufficient
    // evidence that a device's cached notebook is complete and current.
    // The response to a previous write may have been lost after the server
    // committed it. Recognize only an exact acknowledged snapshot, never
    // assume an arbitrary newer revision is ours.
    let acknowledged=!!(pendingAttempt&&remote.revision===pendingAttempt.revision+1&&samePaperValue(incoming,attemptedSnapshot()));
    if(!acknowledged&&receipt&&remote.revision===receipt.revision+1){
     const hash=await snapshotDigest(incoming).catch(()=>null);if(ticket!==epoch)return;
     acknowledged=!!hash&&hash===receipt?.hash;
    }
    if(acknowledged){
     revision=remote.revision;lastSync=remote.updated_at;baseline=remoteBaseline;conflict=false;
     dirty=!samePaperValue(payload,incoming);if(persist())clearAttempt();
    }else if(dirty&&samePaperValue(incoming,payload)){
     revision=remote.revision;lastSync=remote.updated_at;baseline=remoteBaseline;conflict=false;dirty=false;if(persist())clearAttempt();
    }else{
     const staleCache=!dirty&&!samePaperValue(incoming,payload);
     if(remote.revision!==revision||staleCache){
      if(dirty){
       const editAtCheck=edit,local=clone(payload);
       const merged=validBaseline(oldBaseline,revision)?await rebaseWorkspace(oldBaseline,local,incoming,remote.revision,readPaperBase).catch(()=>null):null;
       if(ticket!==epoch||disposed)return;
       if(edit!==editAtCheck){setStatus('มีงานใหม่ระหว่างตรวจข้อมูล · จะตรวจใหม่อีกครั้ง','pending');return;}
       if(!merged){hydrated=true;conflict=true;clearAttempt();throw {code:'40001'};}
       const changedByCloud=!samePaperValue(payload,merged.payload);
       payload=merged.payload;rememberNotebook();revision=remote.revision;lastSync=remote.updated_at;baseline=merged.baseline;hydrated=true;conflict=false;
       dirty=!samePaperValue(payload,incoming);clearAttempt();persist();
       if(changedByCloud){onProgress(payload.progress);onChange();}
      }else{
       payload=incoming;rememberNotebook();revision=remote.revision;lastSync=remote.updated_at;baseline=remoteBaseline;hydrated=true;conflict=false;persist();onProgress(payload.progress);onChange();
      }
     }else{
      // Same cloud revision: remember its exact baseline even for an old dirty cache.
      const hadBaseline=validBaseline(baseline,revision);baseline=remoteBaseline;conflict=false;if(!hadBaseline&&baseline)persist();
     }
    }
   }else if(revision>0){locked=true;throw Error('ไม่พบข้อมูลบัญชีที่เคยบันทึกใน Supabase หยุดการเขียนทับเพื่อรักษาข้อมูลเดิม');}
   if(!remote&&revision===0&&!baseline){baseline=await workspaceBaseline(empty(),0).catch(()=>null);if(ticket!==epoch||disposed)return;}
   hydrated=true;
   if(dirty){
    const savedEdit=edit,expectedRevision=revision,source={...payload};let prepared=null,snapshot=null;
    if(client.rpcPrepared){try{prepared=await work.prepare(source,expectedRevision);}catch{}if(ticket!==epoch)return;}
    if(!prepared){snapshot=clone(source);assertCapacity(snapshot);}
    if(automatic&&!force&&!canAutoSync()){setStatus('เก็บงานแล้ว · รอจังหวะพักเพื่อซิงก์','pending');return;}
    for(const id of prepared?prepared.images:referencedImages(snapshot.notebook)){
     if(uploaded.has(id))continue;
     let blob;try{blob=await imageStore.get(scope,id);}catch{}
     if(ticket!==epoch)return;
     if(!blob)throw Error('รูปบางรูปยังส่งเข้า Supabase ไม่ครบ กรุณาเปิดเครื่องเดิมแล้วซิงก์อีกครั้ง');
     await upload(id,blob,uid);if(ticket!==epoch)return;uploaded.add(id);
    }
    // Capture the submitted data, not the subsequently edited workspace.
    if(automatic&&!force&&!canAutoSync()){setStatus('เก็บงานแล้ว · รอจังหวะพักเพื่อซิงก์','pending');return;}
    const hash=prepared?prepared.hash:await snapshotDigest(snapshot).catch(()=>null);if(ticket!==epoch)return;
    if(automatic&&!force&&!canAutoSync()){setStatus('เก็บงานแล้ว · รอจังหวะพักเพื่อซิงก์','pending');return;}
    pendingAttempt=prepared?{revision:expectedRevision,body:prepared.body}:{revision:expectedRevision,snapshot};
    receipt=hash?{revision:expectedRevision,hash}:null;
    if(receipt)receiptCache().write(receipt);else receiptCache().clear();
    // Use an incremental request only when the server explicitly supports
    // it and the baseline is exactly the revision we intend to update.
    // Keep the full submitted snapshot/receipt for lost-response recovery.
    let deltaBody=null;
    if(client.rpcPrepared&&remote?.patch_version===1&&remote.revision===expectedRevision&&remote.payload){
     const submitted=prepared?attemptedSnapshot():snapshot;
     deltaBody=JSON.stringify({expected_revision:expectedRevision,patch:workspacePatch(remote.payload,submitted)});
    }
    const {data,error}=await (deltaBody?client.rpcPrepared(deltaBody):prepared?client.rpcPrepared(prepared.body):client.rpc('ru_study_save_workspace',{expected_revision:expectedRevision,new_payload:snapshot}));if(error)throw error;if(ticket!==epoch)return;
    const confirmed=prepared?attemptedSnapshot():snapshot;
    baseline=await workspaceBaseline(confirmed,data.revision).catch(()=>null);if(ticket!==epoch||disposed)return;
    revision=data.revision;lastSync=data.updated_at;dirty=edit!==savedEdit;if(persist())clearAttempt();
   }
   setStatus(dirty?'กำลังรอบันทึกใน Supabase…':lastSync?'บันทึกใน Supabase แล้ว':'เชื่อมต่อ Supabase แล้ว',dirty?'pending':'saved');
  }catch(err){
   if(ticket!==epoch)return;
   if(err.code==='40001'&&!pendingAttempt)conflict=true;
   // A CAS rejection while a submitted snapshot exists is checked against the
   // cloud on retry; never treat it as a successful save without evidence.
   setStatus(conflict?message(err):dirty?'ยังไม่บันทึกออนไลน์ · '+message(err):message(err),conflict?'conflict':'error');
  }finally{
   busy=false;
   if(ticket===epoch&&!wasHydrated&&hydrated){onProgress(payload.progress);onChange();}
   notify();
   if(ticket!==epoch&&user&&!disposed)schedule(0);
   else if(dirty&&!conflict&&!locked&&!disposed)schedule(autoSyncGuard?PAPER_CLOUD_IDLE:phase==='pending'?3000:10000);
  }
 }
 async function switchUser(next){
  if(disposed)return;
  if((next?.id||'guest')===scope){user=next;if(user)await sync();else setStatus('เข้าสู่ระบบเพื่อเปิดข้อมูลจาก Supabase','auth');return;}
  clearTimeout(timer);epoch++;edit=0;baseline=null;pendingAttempt=null;receipt=null;user=next;scope=user?.id||'guest';conflict=false;hydrated=false;uploaded.clear();
  if(user)await restore();else{payload=empty();revision=0;dirty=false;lastSync='';locked=false;cacheWarning='';localCheckpointPending=false;rememberNotebook();}
  if(disposed||user!==next)return;
  setStatus(user?'กำลังโหลดข้อมูลบัญชีจาก Supabase…':'เข้าสู่ระบบเพื่อเปิดข้อมูลจาก Supabase',user?'loading':'auth');onProgress(payload.progress);onChange();
  if(user)await sync();
 }
 function listen(target,event,fn){target?.addEventListener?.(event,fn);removeListeners.push(()=>target?.removeEventListener?.(event,fn));}
 async function restoreWorkspace(value,readImage){
  requireAccount();
  const next=validateEnvelope(value,validateState),ticket=epoch,startEdit=edit,uid=user.id;
  const expectedRevision=revision+(dirty?1:0);
  function checkCurrent(){
   if(disposed||ticket!==epoch||edit!==startEdit||revision!==expectedRevision||conflict||locked)
    throw Error('ข้อมูลเปลี่ยนระหว่างนำเข้า กรุณาตรวจข้อมูลแล้วลองอีกครั้ง');
  }
  if(payload.migrations)next.migrations=[...new Set([...(next.migrations||[]),...payload.migrations])];
  assertCapacity(next);
  await api.flush();
  checkCurrent();
  if(!cacheBackup('before-import',payload))throw Error('เก็บสำเนาก่อนนำเข้าไม่ได้ กรุณาเพิ่มพื้นที่ในเครื่องแล้วลองอีกครั้ง');
  for(const id of referencedImages(next.notebook)){
   const blob=await readImage(id);
   checkCurrent();
   if(blob){
    newImageId(blob);await upload(id,blob,uid);checkCurrent();uploaded.add(id);
    try{await imageStore.put(scope,id,blob);}catch{}
   }else await api.image(id);
   checkCurrent();
  }
  for(const file of storedDocuments(next.notebook)){await api.document(file);checkCurrent();}
  payload=next;changed();onProgress(payload.progress);onChange();await api.flush();
 }
 const api={
  dispose(){work.dispose();statusListeners.clear();disposed=true;clearTimeout(timer);clearInterval(poll);epoch++;subscription?.unsubscribe();removeListeners.forEach(fn=>fn());},
  info:()=>({scope,user,revision,shared:!!client?.shared,accountEmail:membership.email,linked:!!membership.key,status,phase,lastSync,dirty,busy,conflict,locked,personal:!!client?.personal,providers,ready:!!client,initialized,hydrated,canEdit:!!user&&hydrated&&!locked,localCheckpointPending,recoveryCacheWarning:cacheWarning,cacheWarning:migrationWarning||(client?.access?.().remembered===false?'เครื่องนี้จำลิงก์ส่วนตัวไม่ได้ กรุณาคัดลอกลิงก์ในเมนูข้อมูลไว้ก่อนปิดแอป':cacheWarning)}),
  async livePaperRoom(noteId){
   if(!user||!client?.liveTopic||!payload.notebook.notes.some(n=>n.id===noteId))return null;
   const ticket=epoch,topic=await client.liveTopic(noteId),db=await accountClient(loadScript);
   return ticket===epoch&&!disposed?{db,topic}:null;
  },
  access:()=>client?.access?.()||null,
  subscribeStatus(fn){statusListeners.add(fn);return ()=>statusListeners.delete(fn);},
  retryLocalCache(){if(cacheWarning&&!localCheckpointPending)persist();return !cacheWarning;},
  mirrorJournal(key,value){work.journal(key,value).catch(()=>{});},
  readJournal(prefixes){return work.readJournal(prefixes);},
  setAutoSyncGuard(fn){autoSyncGuard=fn;if(dirty)schedule();return ()=>{if(autoSyncGuard===fn){autoSyncGuard=null;if(dirty)schedule();}};},
  notebook:()=>payload.notebook,
  snapshot:()=>clone(payload),
  requireAccount,
  saveProgress(value){requireAccount();const next=validateState(value);if(JSON.stringify(next)===JSON.stringify(payload.progress))return true;assertCapacity({...payload,progress:next});payload.progress=next;return changed();},
  saveNotebook(value,editedPaper){requireAccount();if(editedPaper)rememberPaperBase(editedPaper);const next=validateNotebook(value);if(JSON.stringify(next)===lastNotebookJSON)return true;assertCapacity({...payload,notebook:next});payload.notebook=next;return changed();},
  sync,
  async flush(){
   requireAccount();const ticket=epoch,deadline=Date.now()+90000;
   do{
    while(busy){if(Date.now()>deadline)throw Error('การบันทึกใช้เวลานาน กรุณาตรวจการเชื่อมต่อ');await new Promise(resolve=>setTimeout(resolve,50));}
    if(ticket!==epoch||disposed)throw Error('พื้นที่เปลี่ยน กรุณาเปิดโน้ตใหม่');
    if(locked)throw Error(status);
    await sync(true);if(ticket!==epoch||disposed)throw Error('พื้นที่เปลี่ยน กรุณาเปิดโน้ตใหม่');if(conflict||locked||phase==='error')throw Error(status);
    if(Date.now()>deadline)throw Error('ยังบันทึกไม่เสร็จ กรุณาลองอีกครั้ง');
   }while(dirty||busy);
  },
  async init(){
   try{
    if(clientFactory)client=await clientFactory();else {
     const keys=legacyKeys(storage);
     let hasSession=false;try{hasSession=!!storage.getItem(sessionKey);}catch{}
     if(hasSession)try{membership=await lookupAccount(await accountClient(loadScript));if(membership.key)keys.push(membership.key);}catch{migrationWarning='ยังอ่านพื้นที่บัญชีเดิมไม่ได้ ต้นฉบับยังอยู่ กรุณาลองเชื่อมต่ออีกครั้ง';}
     client=createSharedClient({storage});
     try{await migrateLegacy({client,keys,storage,imageStore,progress});}catch(err){migrationWarning='นำข้อมูลเดิมเข้าพื้นที่กลางยังไม่สำเร็จ: '+message(err);}
    }
    const listener=client.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>switchUser(session?.user||null),0);});subscription=listener?.data?.subscription;
    const {data,error}=await client.auth.getSession();if(error)throw error;await switchUser(data.session?.user||null);
    if(!client.personal)try{const r=await settingsFetcher(config.url+'/auth/v1/settings',{headers:{apikey:config.publishableKey}});if(r.ok)providers=(await r.json()).external||{};}catch{}

    listen(globalThis.window,'online',automaticSync);listen(globalThis.window,'focus',automaticSync);
    listen(globalThis.document,'visibilitychange',()=>{if(document.visibilityState==='visible'&&!autoSyncGuard)automaticSync();else if(document.visibilityState==='hidden'&&!autoSyncGuard&&dirty)void sync(true);});
    listen(globalThis.window,'pagehide',()=>{if(dirty&&!autoSyncGuard)void sync(true);});
    listen(globalThis.window,'beforeunload',event=>{if(dirty||localCheckpointPending){if(!autoSyncGuard&&dirty)void sync(true);event.preventDefault();event.returnValue='';}});
    poll=setInterval(()=>{if(!autoSyncGuard&&!dirty&&(!globalThis.document||document.visibilityState!=='hidden'))automaticSync();},15000);poll?.unref?.();
   }catch(err){setStatus(message(err),'error');}
   finally{initialized=true;notify();onChange();}
  },
  async signIn(email,password){if(!client)throw Error('ระบบบัญชียังไม่พร้อม กรุณาโหลดหน้าใหม่');const {data,error}=await client.auth.signInWithPassword({email,password});if(error)throw error;if(data?.user)await switchUser(data.user);},
  async signUp(email,password){if(!client)throw Error('ระบบบัญชียังไม่พร้อม');const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}});if(error)throw error;if(data.session?.user)await switchUser(data.session.user);return !!data.session;},
  async google(){if(!providers.google)throw Error('ยังไม่เปิด Google ใน Supabase Authentication');const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});if(error)throw error;},
  async signOut(){if(dirty||busy)await sync();if(dirty||busy||conflict)throw Error('ยังมีข้อมูลไม่บันทึกใน Supabase กรุณารอให้สำเร็จก่อนออกจากระบบ');const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;await switchUser(null);},
  // Explicit recovery of only the debt ledger, without overwriting any notes
  // or unrelated progress. Do not advance the revision of divergent local work.
  async useCloudDebt(){
   requireAccount();
   if(busy||resolving)throw Error('กำลังซิงก์ กรุณาลองอีกครั้ง');
   const ticket=epoch,startEdit=edit;
   const guard=()=>{if(disposed||epoch!==ticket||edit!==startEdit)throw Error('ข้อมูลเปลี่ยนระหว่างรับยอด กรุณาลองใหม่');};
   busy=true;resolving=true;clearTimeout(timer);
   try{
    const remote=await fetchRemote(user.id);guard();
    if(!remote)throw Error('ไม่พบข้อมูลแผนหนี้บน Cloud');
    const incoming=validateEnvelope(remote.payload,validateState);
    if(!Object.hasOwn(incoming.progress.debt||{},'debtPrivateSchedule_v1'))throw Error('ไม่พบแผนหนี้บน Cloud');
    if(!samePaperValue(payload.progress.debt,incoming.progress.debt)){
     await recoveryBackup({kind:'debt-only',local:clone(payload.progress.debt||{}),remote:clone(incoming.progress.debt),revision:remote.revision});guard();
    }
    const next={...payload,progress:{...payload.progress,debt:clone(incoming.progress.debt)}};
    const equal=samePaperValue(next,incoming);
    const confirmed=(equal||!dirty&&!conflict)?await workspaceBaseline(incoming,remote.revision).catch(()=>null):null;guard();
    if(!dirty&&!conflict){
     // No unsaved local edits: normal authoritative refresh can safely adopt all.
     payload=incoming;revision=remote.revision;lastSync=remote.updated_at;baseline=confirmed;
     dirty=false;conflict=false;
    }else if(equal){
     payload=next;revision=remote.revision;lastSync=remote.updated_at;baseline=confirmed;dirty=false;conflict=false;
    }else{
     // Retain all other local edits and their old revision. Existing rebase
     // logic will verify them; never force a full workspace overwrite.
     payload=next;dirty=true;
    }
    edit++;rememberNotebook();const saved=persist();if(!dirty&&saved)clearAttempt();
    onProgress(payload.progress);onChange();
    setStatus(conflict?'รับยอดหนี้จาก Cloud แล้ว · ข้อมูลส่วนอื่นยังต้องตรวจสอบ':dirty?'รับยอดหนี้จาก Cloud แล้ว · งานอื่นรอซิงก์':'รับยอดหนี้จาก Cloud แล้ว',conflict?'conflict':dirty?'pending':'saved');
   }finally{busy=false;resolving=false;notify();}
   await sync(true);
   return {conflict,dirty};
  },
  async conflictRecovery(){
   if(!user||!conflict)throw Error('ไม่มีข้อมูลชนกัน');
   const ticket=epoch,startEdit=edit,remote=await fetchRemote(user.id);
   if(ticket!==epoch||disposed||edit!==startEdit||!conflict||!remote)throw Error('ข้อมูลเปลี่ยน กรุณาลองใหม่');
   return {kind:'ru-study-conflict-recovery',version:1,local:clone(payload),remote:remote.payload,revision:remote.revision};
  },
  async resolve(useLocal,recoveryFile){
   if(!user||!conflict||resolving)return;
   resolving=true;
   const ticket=epoch,startEdit=edit;
   const current=()=>{if(ticket!==epoch||disposed||edit!==startEdit||!conflict)throw Error('ข้อมูลเปลี่ยนระหว่างสำรอง กรุณาเลือกฉบับอีกครั้ง');};
   try{
    const remote=await fetchRemote(user.id);current();
    if(!remote)throw Error('ไม่พบฉบับคลาวด์ ยังไม่ได้แทนที่ข้อมูลเครื่องนี้');
    const incoming=validateEnvelope(remote.payload,validateState);
    if(recoveryFile!==undefined){
     if(!useLocal||recoveryFile?.kind!=='ru-study-conflict-recovery'||recoveryFile.version!==1||recoveryFile.revision!==remote.revision||!samePaperValue(recoveryFile.local,payload)||!samePaperValue(recoveryFile.remote,remote.payload))
      throw Error('ไฟล์กู้คืนไม่ตรงกับข้อมูลล่าสุด กรุณาสร้างและบันทึกไฟล์ใหม่');
    }else await recoveryBackup({local:clone(payload),remote:remote.payload,revision:remote.revision});
    const resolvedBaseline=await workspaceBaseline(incoming,remote.revision).catch(()=>null);current();
    if(!useLocal){payload=incoming;dirty=false;onProgress(payload.progress);onChange();}
    else{
     if(remote.payload.migrations)payload.migrations=[...new Set([...(payload.migrations||[]),...remote.payload.migrations])];
     dirty=true;
    }
    revision=remote.revision;lastSync=remote.updated_at;baseline=resolvedBaseline;
    conflict=false;clearAttempt();rememberNotebook();persist();await sync(true);
    if(conflict||phase==='error'||dirty)throw Error(status);
   }finally{resolving=false;}
  },
  async deleteNote(id){
   requireAccount();const ticket=epoch,deadline=Date.now()+90000;
   const flush=async()=>{
    do{
     while(busy){if(Date.now()>deadline)throw Error('ยังซิงก์ไม่เสร็จ กรุณาลองลบอีกครั้ง');await new Promise(resolve=>setTimeout(resolve,50));}
     if(ticket!==epoch||disposed)throw Error('พื้นที่เปลี่ยน กรุณาเปิดโน้ตใหม่');
     if(conflict||locked)throw Error(status);
     await sync();
     if(conflict||locked||phase==='error')throw Error(status);
     if(Date.now()>deadline)throw Error('ยังบันทึกไม่เสร็จ กรุณาตรวจสถานะการซิงก์');
    }while(dirty||busy);
   };
   // Finish any in-flight autosave and load current data before removing one note.
   await flush();requireAccount();
   const next=clone(payload.notebook);if(protectsNote(next,next.notes.find(n=>n.id===id)))throw Error('โน้ตเชื่อมกับสมุดหลักอยู่ จึงไม่ลบเพื่อรักษาข้อมูล');next.notes=next.notes.filter(note=>note.id!==id);
   api.saveNotebook(next);await flush();
  },
  async importGuest(){
   requireAccount();const raw=storage.getItem(workspaceKey('guest'));const guest=raw?validateEnvelope(JSON.parse(raw).payload,validateState):{...empty(),progress};
   await restoreWorkspace(guest,async id=>{
    const blob=await imageStore.get('guest',id);
    if(!blob)throw Error('ไม่พบรูปเดิม กรุณานำเข้าจากเครื่องที่เคยจด');
    return blob;
   });
  },
  async uploadImage(file){
   requireAccount();const ticket=epoch,uid=user.id,id=newImageId(file);setStatus('กำลังส่งรูปเข้า Supabase…','saving');
   try{await upload(id,file,uid);if(ticket!==epoch)throw Error('บัญชีเปลี่ยน กรุณาเพิ่มรูปอีกครั้ง');uploaded.add(id);try{await imageStore.put(scope,id,file);}catch{}setStatus('ส่งรูปเข้า Supabase แล้ว','saved');return id;}
   catch(err){setStatus('ส่งรูปเข้า Supabase ไม่สำเร็จ · '+message(err),'error');throw err;}
  },
  async image(id){requireAccount();const ticket=epoch,uid=user.id;let blob;try{blob=await imageStore.get(scope,id);}catch{}if(!blob){const {data,error}=await client.storage.from('ru-study-notes').download(uid+'/'+id);if(error)throw error;if(ticket!==epoch)throw Error('บัญชีเปลี่ยน');blob=data;try{await imageStore.put(scope,id,blob);}catch{}}return blob;},
  async uploadDocument(file,blob){
   requireAccount();const ticket=epoch;const [item]=validateFiles([file]);
   if(item.storage!=='document'||blob.size!==item.size||!client.documents)throw Error('ไฟล์เอกสารไม่ถูกต้อง');
   const {error}=await client.documents.upload(attachmentPath(item),blob);if(error)throw error;
   if(ticket!==epoch||disposed)throw Error('พื้นที่เปลี่ยน กรุณาแนบไฟล์อีกครั้ง');
  },
  async document(file){
   requireAccount();const ticket=epoch;const [item]=validateFiles([file]);
   if(item.storage!=='document'||!client.documents)throw Error('ไม่พบพื้นที่เก็บเอกสาร');
   const {data,error}=await client.documents.download(attachmentPath(item));if(error)throw error;
   if(ticket!==epoch||disposed)throw Error('พื้นที่เปลี่ยน กรุณาเปิดไฟล์อีกครั้ง');
   if(data.size!==item.size)throw Error('ขนาดเอกสารไม่ตรงกับข้อมูลที่บันทึก');
   return data;
  },
  async restoreNotebook(plan,baseline,images,documents={}){
   await api.flush();requireAccount();
   const uid=user.id,ticket=epoch;
   const guard=()=>{requireAccount();if(ticket!==epoch||conflict||baseline!==JSON.stringify(payload.notebook))throw Error('สมุดจดเปลี่ยนแล้ว กรุณาตรวจรายการอีกครั้ง');};
   guard();assertCapacity({...payload,notebook:plan.next});
   if(!cacheBackup('before-notebook-import',payload.notebook))throw Error('เก็บสำเนาก่อนนำเข้าไม่ได้');
   for(const id of plan.imageIds){
    const value=images[id];
    if(value===undefined){await api.image(id);guard();continue;}
    if(typeof value!=='string'||value.length>7100000||!/^data:image\/(png|jpeg|webp|gif);base64,/.test(value))throw Error('รูปในสำเนาไม่ถูกต้อง');
    const blob=await (await fetch(value)).blob();newImageId(blob);guard();
    await upload(id,blob,uid);guard();uploaded.add(id);
   }
   const previous=new Set(storedDocuments(payload.notebook).map(f=>f.id));
   for(const file of storedDocuments(plan.next)){
    if(previous.has(file.id))continue;
    if(Object.hasOwn(documents,file.id))await api.uploadDocument(file,documentFromBackup(file,documents[file.id]));
    else await api.document(file);
    guard();
   }
   guard();api.saveNotebook(plan.next);onChange();await api.flush();
  },
  async importSnapshot(value,images={}){
   await restoreWorkspace(value,async id=>{
    if(!Object.hasOwn(images,id))return null;
    const data=images[id];
    if(typeof data!=='string'||data.length>7100000||!/^data:image\/(png|jpeg|webp|gif);base64,/.test(data))throw Error('รูปในไฟล์สำรองไม่ถูกต้อง');
    return (await fetch(data)).blob();
   });
  }
 };
 return api;
}
