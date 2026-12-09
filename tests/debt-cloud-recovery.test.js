import test from 'node:test';
import assert from 'node:assert/strict';
import {createStudySpace} from '../dist/study-space.js';
import {freshState} from '../dist/core.js';
import {newNote} from '../dist/notebook-core.js';
import {cloudFixture,memoryStorage,imageCache,settingsFetcher} from './cloud-fixture.js';
const key='debtPrivateSchedule_v1';
const make=c=>createStudySpace({storage:memoryStorage(),progress:freshState(),clientFactory:()=>c.client,imageStore:imageCache(),settingsFetcher});
const changeDebt=(s,value)=>s.saveProgress({...s.snapshot().progress,debt:{[key]:value}});
test('adopt reset cloud debt, keep unsynced local notebook, and never revive old ledger',async()=>{
 const c=cloudFixture(),s=make(c);
 try{
  await s.init();changeDebt(s,'before');s.saveNotebook({version:1,notes:[newNote({id:'a',title:'base'})]});await s.flush();
  changeDebt(s,'stale local payment');
  const book=structuredClone(s.notebook());book.notes[0].title='new local work';s.saveNotebook(book);
  const row=c.rows.get(c.owner.id);row.payload.progress.debt[key]='cleared';row.revision++;
  await s.sync();assert.equal(s.info().conflict,true);
  const result=await s.useCloudDebt();
  assert.equal(result.conflict,false);assert.equal(s.snapshot().progress.debt[key],'cleared');
  assert.equal(c.rows.get(c.owner.id).payload.progress.debt[key],'cleared');
  assert.equal(c.rows.get(c.owner.id).payload.notebook.notes[0].title,'new local work');
 }finally{s.dispose();}
});
test('debt-only recovery never overwrites divergent edits to the same note',async()=>{
 const c=cloudFixture(),s=make(c);
 try{
  await s.init();changeDebt(s,'before');s.saveNotebook({version:1,notes:[newNote({id:'a',title:'base'})]});await s.flush();
  changeDebt(s,'stale local payment');const book=structuredClone(s.notebook());book.notes[0].title='local';s.saveNotebook(book);
  const row=c.rows.get(c.owner.id);row.payload.progress.debt[key]='cleared';row.payload.notebook.notes[0].title='remote';row.revision++;
  await s.sync();const result=await s.useCloudDebt();assert.equal(result.conflict,true);
  assert.equal(s.snapshot().progress.debt[key],'cleared');assert.equal(s.notebook().notes[0].title,'local');assert.equal(c.rows.get(c.owner.id).payload.notebook.notes[0].title,'remote');
 }finally{s.dispose();}
});
test('when only stale debt differs, selecting cloud debt clears conflict without posting a new revision',async()=>{
 const c=cloudFixture(),s=make(c);
 try{
  await s.init();changeDebt(s,'before');await s.flush();
  changeDebt(s,'stale local payment');const row=c.rows.get(c.owner.id);row.payload.progress.debt[key]='cleared';row.revision++;
  await s.sync();assert.equal(s.info().conflict,true);
  const rev=row.revision;await s.useCloudDebt();
  assert.equal(s.info().conflict,false);assert.equal(s.info().dirty,false);
  assert.equal(s.snapshot().progress.debt[key],'cleared');assert.equal(c.rows.get(c.owner.id).revision,rev);
 }finally{s.dispose();}
});
