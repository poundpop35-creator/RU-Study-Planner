import test from 'node:test';
import assert from 'node:assert/strict';
import {createStudySpace} from '../dist/study-space.js';
import {freshState} from '../dist/core.js';
import {newNote} from '../dist/notebook-core.js';
import {cloudFixture,memoryStorage,imageCache,settingsFetcher} from './cloud-fixture.js';
const make=cloud=>createStudySpace({storage:memoryStorage(),progress:freshState(),clientFactory:()=>cloud.client,imageStore:imageCache(),settingsFetcher});
test('lost save response followed by new local edits does not create a false conflict or duplicate the first write',async()=>{
 const c=cloudFixture(),s=make(c);await s.init();const original=c.client.rpc;let failOnce=true;
 c.client.rpc=async(...args)=>{const r=await original(...args);if(failOnce){failOnce=false;return {error:Error('response lost')};}return r;};
 try{
  s.saveNotebook({version:1,notes:[newNote({id:'n',title:'first'})]});await s.sync();
  assert.equal(s.info().dirty,true);const book=structuredClone(s.notebook());book.notes[0].title='second';s.saveNotebook(book);
  await s.sync();assert.equal(s.info().conflict,false);assert.equal(s.info().dirty,false);assert.equal(c.rows.get(c.owner.id).payload.notebook.notes[0].title,'second');assert.equal(c.calls.filter(x=>x==='workspace').length,2);
  s.saveNotebook(structuredClone(s.notebook()));await s.sync();assert.equal(c.calls.filter(x=>x==='workspace').length,2);
 }finally{s.dispose();}
});
test('editing while an earlier save is in flight retains the newer edit and never calls it a remote conflict',async()=>{
 const c=cloudFixture(),s=make(c);await s.init();const original=c.client.rpc;let enter,release;
 const started=new Promise(r=>enter=r),gate=new Promise(r=>release=r);
 c.client.rpc=async(...args)=>{enter();await gate;return original(...args);};
 try{
  s.saveNotebook({version:1,notes:[newNote({id:'n',title:'first'})]});const saving=s.sync();await started;
  const book=structuredClone(s.notebook());book.notes[0].title='newest';s.saveNotebook(book);release();await saving;
  assert.equal(s.info().dirty,true);assert.equal(s.info().conflict,false);assert.equal(s.notebook().notes[0].title,'newest');await s.sync();assert.equal(c.rows.get(c.owner.id).payload.notebook.notes[0].title,'newest');assert.equal(s.info().dirty,false);
 }finally{s.dispose();}
});
test('automatic sync pauses while editing but explicit save is allowed',async()=>{
 const c=cloudFixture(),s=make(c);await s.init();const release=s.setAutoSyncGuard(()=>false);
 try{s.saveNotebook({version:1,notes:[newNote({id:'n'})]});await s.sync(false,true);assert.equal(c.calls.length,0);await s.flush();assert.equal(c.calls.filter(x=>x==='workspace').length,1);}finally{release();s.dispose();}
});

test('different cloud snapshot is never accepted as acknowledgement of our write',async()=>{
 const c=cloudFixture(),s=make(c);await s.init();const original=c.client.rpc;
 c.client.rpc=async(...args)=>{const r=await original(...args);return {error:Error('response lost')};};
 try{
  s.saveNotebook({version:1,notes:[newNote({id:'n',title:'ours'})]});await s.sync();
  const cloud=c.rows.get(c.owner.id);cloud.payload.notebook.notes[0].title='remote edit';cloud.revision++;
  const book=structuredClone(s.notebook());book.notes[0].title='our newest';s.saveNotebook(book);
  await s.sync();assert.equal(s.info().conflict,true);assert.equal(s.notebook().notes[0].title,'our newest');assert.equal(c.rows.get(c.owner.id).payload.notebook.notes[0].title,'remote edit');
  assert.equal(c.calls.filter(x=>x==='workspace').length,1);
 }finally{s.dispose();}
});
test('manual save then no-op undo state does not require duplicate RPC',async()=>{
 const c=cloudFixture(),s=make(c);await s.init();
 try{
  const initial={version:1,notes:[newNote({id:'n',title:'text'})]};
  s.saveNotebook(initial);await s.flush();const current=structuredClone(s.notebook());
  s.saveNotebook(current);assert.equal(s.info().dirty,false);await s.flush();assert.equal(c.calls.filter(x=>x==='workspace').length,1);
 }finally{s.dispose();}
});

for(const useLocal of [true,false])test('conflict recovery falls back to durable journal when Local Storage is full; local='+useLocal,async()=>{
 const c=cloudFixture(),storage=memoryStorage(),journal=new Map();
 const set=storage.setItem;storage.setItem=(k,v)=>{if(k.includes(':recovery:'))throw Error('QuotaExceededError');set(k,v);};
 const s=createStudySpace({storage,progress:freshState(),clientFactory:()=>c.client,imageStore:imageCache(),settingsFetcher,checkpointStore:{write:async(k,v)=>{journal.set(k,structuredClone(v));return true;},read:async k=>journal.get(k)}});
 try{
  await s.init();s.saveNotebook({version:1,notes:[newNote({id:'n',title:'base'})]});await s.flush();
  const local=structuredClone(s.notebook());local.notes[0].title='local newest';s.saveNotebook(local);
  const remote=c.rows.get(c.owner.id);remote.payload.notebook.notes[0].title='remote';remote.revision++;
  await s.sync();assert.equal(s.info().conflict,true);
  await s.resolve(useLocal);
  const recovery=[...journal.entries()].find(([k])=>k.includes(':recovery:'))?.[1];
  assert.equal(recovery.local.notebook.notes[0].title,'local newest');assert.equal(recovery.remote.notebook.notes[0].title,'remote');
  assert.equal(s.info().conflict,false);assert.equal(s.info().dirty,false);
  assert.equal(s.notebook().notes[0].title,useLocal?'local newest':'remote');
  assert.equal(c.rows.get(c.owner.id).payload.notebook.notes[0].title,useLocal?'local newest':'remote');
 }finally{s.dispose();}
});
test('failed recovery in both storage backends never overwrites either snapshot',async()=>{
 const c=cloudFixture(),storage=memoryStorage(),set=storage.setItem;
 storage.setItem=(k,v)=>{if(k.includes(':recovery:'))throw Error('QuotaExceededError');set(k,v);};
 const s=createStudySpace({storage,progress:freshState(),clientFactory:()=>c.client,imageStore:imageCache(),settingsFetcher,checkpointStore:{write:async()=>{throw Error('disk unavailable');},read:async()=>null}});
 try{
  await s.init();s.saveNotebook({version:1,notes:[newNote({id:'n',title:'base'})]});await s.flush();
  const local=structuredClone(s.notebook());local.notes[0].title='local newest';s.saveNotebook(local);
  const remote=c.rows.get(c.owner.id);remote.payload.notebook.notes[0].title='remote';remote.revision++;
  await s.sync();await assert.rejects(s.resolve(true),/IndexedDB/);
  assert.equal(s.info().conflict,true);assert.equal(s.notebook().notes[0].title,'local newest');
  assert.equal(c.rows.get(c.owner.id).payload.notebook.notes[0].title,'remote');
  assert.equal(c.calls.filter(x=>x==='workspace').length,1);
 }finally{s.dispose();}
});

test('verified recovery file lets local win even when both storage backends fail',async()=>{
 const c=cloudFixture(),storage=memoryStorage(),set=storage.setItem;
 storage.setItem=(k,v)=>{if(k.includes(':recovery:'))throw Error('QuotaExceededError');set(k,v);};
 const s=createStudySpace({storage,progress:freshState(),clientFactory:()=>c.client,imageStore:imageCache(),settingsFetcher,checkpointStore:{write:async()=>{throw Error('disk unavailable');},read:async()=>null}});
 try{
  await s.init();s.saveNotebook({version:1,notes:[newNote({id:'n',title:'base'})]});await s.flush();
  const local=structuredClone(s.notebook());local.notes[0].title='local newest';s.saveNotebook(local);
  const remote=c.rows.get(c.owner.id);remote.payload.notebook.notes[0].title='remote';remote.revision++;
  await s.sync();const file=JSON.parse(JSON.stringify(await s.conflictRecovery()));
  await assert.rejects(s.resolve(true,{...file,revision:0}),/ไม่ตรง/);
  assert.equal(s.info().conflict,true);assert.equal(c.rows.get(c.owner.id).payload.notebook.notes[0].title,'remote');
  await s.resolve(true,file);
  assert.equal(s.info().dirty,false);assert.equal(s.info().conflict,false);
  assert.equal(c.rows.get(c.owner.id).payload.notebook.notes[0].title,'local newest');
 }finally{s.dispose();}
});
