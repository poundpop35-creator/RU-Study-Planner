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
