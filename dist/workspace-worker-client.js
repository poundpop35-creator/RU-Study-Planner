export function createWorkspaceWorker(){
 let worker=null,serial=0,failed=false;const pending=new Map();
 function stop(){failed=true;worker?.terminate();worker=null;for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('worker unavailable'));}pending.clear();}
 function request(kind,fields){
  if(failed||typeof Worker!=='function')return Promise.reject(Error('worker unavailable'));
  try{if(!worker){worker=new Worker(new URL('./workspace-worker.js?v=20261202-notebook-save',import.meta.url),{type:'module'});worker.onmessage=({data:m})=>{const p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(m.error)):p.resolve(m.result);};worker.onerror=stop;}}
  catch(err){stop();return Promise.reject(err);}
  return new Promise((resolve,reject)=>{const id=++serial,timer=setTimeout(stop,15000);pending.set(id,{resolve,reject,timer});try{worker.postMessage({id,kind,...fields});}catch(err){clearTimeout(timer);pending.delete(id);reject(err);}});
 }
 return {prepare:(payload,revision)=>request('prepare',{payload,revision}),journal:(key,value)=>request('journal',{key,value}),readJournal:prefixes=>request('readJournal',{prefixes}),dispose:stop};
}
