import test from 'node:test';
import assert from 'node:assert/strict';
import {createStudySpace} from '../dist/study-space.js';
import {freshState} from '../dist/core.js';
import {newNote} from '../dist/notebook-core.js';
import {cloudFixture,memoryStorage,imageCache,settingsFetcher} from './cloud-fixture.js';
const make=(c,storage)=>createStudySpace({storage,progress:freshState(),clientFactory:()=>c.client,imageStore:imageCache(),settingsFetcher});
test('same revision content with bumped cloud revision does not block local edit after reload',async()=>{
 const c=cloudFixture(),storage=memoryStorage();let s=make(c,storage);
 try{
  await s.init();s.saveNotebook({version:1,notes:[newNote({id:'a',title:'base'})]});await s.flush();
  const book=structuredClone(s.notebook());book.notes[0].title='local';s.saveNotebook(book);
  c.rows.get(c.owner.id).revision++;s.dispose();s=make(c,storage);await s.init();
  assert.equal(s.info().conflict,false);assert.equal(s.info().dirty,false);
  assert.equal(c.rows.get(c.owner.id).payload.notebook.notes[0].title,'local');
 }finally{s.dispose();}
});
test('changes to different notebooks merge and preserve both edits',async()=>{
 const c=cloudFixture(),s=make(c,memoryStorage());
 try{
  await s.init();s.saveNotebook({version:1,notes:[newNote({id:'a',title:'A'}),newNote({id:'b',title:'B'})]});await s.flush();
  const book=structuredClone(s.notebook());book.notes[0].title='local';s.saveNotebook(book);
  const cloud=c.rows.get(c.owner.id);cloud.payload.notebook.notes[1].title='remote';cloud.revision++;
  await s.flush();
  assert.equal(s.info().conflict,false);assert.equal(s.info().dirty,false);
  assert.deepEqual(c.rows.get(c.owner.id).payload.notebook.notes.map(n=>n.title),['local','remote']);
 }finally{s.dispose();}
});
test('same notebook divergent edits remain protected; explicit recheck accepts exact matching cloud',async()=>{
 const c=cloudFixture(),s=make(c,memoryStorage());
 try{
  await s.init();s.saveNotebook({version:1,notes:[newNote({id:'a',title:'A'})]});await s.flush();
  const book=structuredClone(s.notebook());book.notes[0].title='local';s.saveNotebook(book);
  const cloud=c.rows.get(c.owner.id);cloud.payload.notebook.notes[0].title='remote';cloud.revision++;
  await s.sync();assert.equal(s.info().conflict,true);
  assert.equal(s.notebook().notes[0].title,'local');
  assert.equal(c.rows.get(c.owner.id).payload.notebook.notes[0].title,'remote');
  cloud.payload=structuredClone(s.snapshot());cloud.revision++;
  await s.sync(true);assert.equal(s.info().conflict,false);assert.equal(s.info().dirty,false);
 }finally{s.dispose();}
});
