import test from 'node:test';
import assert from 'node:assert/strict';
import {paperSaveStatus} from '../dist/paper-save-status.js';
import {snapshotDigest,receiptStore} from '../dist/sync-receipt.js';
import {createStudySpace} from '../dist/study-space.js';
import {freshState} from '../dist/core.js';
import {newNote} from '../dist/notebook-core.js';
import {cloudFixture,memoryStorage,imageCache,settingsFetcher} from './cloud-fixture.js';
test('local and cloud status remain independent during sync and error',()=>{
 const a=paperSaveStatus({phase:'saving',busy:true,dirty:true},{pending:true});
 assert.equal(a.localPhase,'saved');assert.equal(a.cloudPhase,'saving');assert.match(a.cloud,/จดต่อได้/);
 const b=paperSaveStatus({phase:'error',dirty:true,cacheWarning:'migration warning'});
 assert.equal(b.localPhase,'saved');assert.equal(b.cloudPhase,'error');
 assert.equal(paperSaveStatus({phase:'saved',lastSync:'now',recoveryCacheWarning:'full'}).localPhase,'error');
 assert.equal(paperSaveStatus({phase:'saved',lastSync:'now'},{pending:true}).cloudPhase,'pending');
});
test('receipt compares canonical JSON without ignoring array order',async()=>{
 assert.equal(await snapshotDigest({b:2,a:[1,2]}),await snapshotDigest({a:[1,2],b:2}));
 assert.notEqual(await snapshotDigest({a:[1,2]}),await snapshotDigest({a:[2,1]}));
 const s=memoryStorage(),r=receiptStore(s,'test'),x={revision:2,hash:await snapshotDigest({a:1})};r.write(x);assert.deepEqual(r.read(),x);r.clear();assert.equal(r.read(),null);
});
test('lost cloud response survives reload with newer local changes and no duplicate write',async()=>{
 const c=cloudFixture(),storage=memoryStorage(),make=()=>createStudySpace({storage,progress:freshState(),clientFactory:()=>c.client,imageStore:imageCache(),settingsFetcher});
 let s=make();await s.init();const rpc=c.client.rpc;let lost=true;
 c.client.rpc=async(...args)=>{const r=await rpc(...args);if(lost){lost=false;return {error:Error('lost reply')};}return r;};
 try{
  s.saveNotebook({version:1,notes:[newNote({id:'receipt-note',title:'first'})]});await s.sync();
  const book=structuredClone(s.notebook());book.notes[0].title='latest';s.saveNotebook(book);s.dispose();
  s=make();await s.init();assert.equal(s.info().conflict,false);assert.equal(s.info().dirty,false);assert.equal(c.rows.get(c.owner.id).payload.notebook.notes[0].title,'latest');
  assert.equal(c.calls.filter(x=>x==='workspace').length,2);
 }finally{s.dispose();}
});
