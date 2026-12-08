import test from 'node:test';
import assert from 'node:assert/strict';
import {workspacePatch} from '../dist/workspace-patch.js';
import {applyWorkspacePatch,createHandler} from '../supabase/functions/personal-study/handler.js';
import {createStudySpace} from '../dist/study-space.js';
import {freshState} from '../dist/core.js';
import {newNote} from '../dist/notebook-core.js';
import {cloudFixture,memoryStorage,imageCache,settingsFetcher} from './cloud-fixture.js';
const base={version:1,progress:{a:1},notebook:{version:1,notes:[{id:'a',text:'unchanged'.repeat(100000)},{id:'b',text:'before'}]}};
test('incremental patch uploads only modified notes, preserves untouched note content and metadata',()=>{
 const next=structuredClone(base);next.notebook.notes[1].text='after';next.notebook.notes.push({id:'c',text:'new'});
 const patch=workspacePatch(base,next);
 assert.deepEqual(patch.upserts.map(n=>n.id),['b','c']);
 assert.ok(JSON.stringify(patch).length<1000);
 assert.deepEqual(applyWorkspacePatch(base,patch),next);
 assert.deepEqual(base.notebook.notes.map(n=>n.id),['a','b']);
});
test('order, deletion, progress, migrations and course materials remain exact',()=>{
 const next={version:1,progress:{a:2},migrations:['x'],notebook:{version:6,courseMaterials:{POL2301:{files:[]}},notes:[base.notebook.notes[1]]}};
 const patch=workspacePatch(base,next);
 assert.equal(patch.upserts.length,0);assert.deepEqual(applyWorkspacePatch(base,patch),next);
 assert.throws(()=>applyWorkspacePatch(base,{...patch,order:['missing']}),/missing/);
 assert.throws(()=>applyWorkspacePatch(base,{...patch,order:['b','b']}),/order/);
});
test('server patch write checks the expected revision and rejects malformed patches without changing data',async()=>{
 let row={payload:structuredClone(base),revision:9};
 const admin={from:()=>({select:columns=>({eq:()=>({maybeSingle:async()=>({data:{id:'test-space',revision:row.revision}}),single:async()=>({data:structuredClone(row)})})}),update:value=>({eq:()=>({eq:(_k,expected)=>({select:()=>({maybeSingle:async()=>{if(expected!==row.revision)return {data:null};row=structuredClone(value);return {data:{revision:row.revision,updated_at:row.updated_at}};}})})})})})};
 const handle=createHandler(admin),url='https://example.test/personal-study/workspace',headers={'x-study-key':'a'.repeat(64),'content-type':'application/json'};
 const get=await handle(new Request(url,{headers}));assert.equal((await get.json()).patch_version,1);
 const next=structuredClone(base);next.notebook.notes[1].text='changed';
 const body={expected_revision:9,patch:workspacePatch(base,next)};
 const post=value=>handle(new Request(url,{method:'POST',headers,body:JSON.stringify(value)}));
 assert.equal((await post({...body,patch:{...body.patch,order:['missing']}})).status,400);assert.equal(row.revision,9);
 assert.equal((await post(body)).status,200);assert.deepEqual(row.payload,next);assert.equal(row.revision,10);
 assert.equal((await post(body)).status,409);assert.deepEqual(row.payload,next);
});
test('study space sends only changed notes and recovers a lost incremental write acknowledgement',async()=>{
 const cloud=cloudFixture(),c=cloud.client,originalFrom=c.from,requests=[];
 c.from=(...args)=>({select:(...a)=>({eq:(...b)=>({maybeSingle:async()=>{const r=await originalFrom(...args).select(...a).eq(...b).maybeSingle();if(r.data)r.data.patch_version=1;return r;}})})});
 let lost=false;
 c.rpcPrepared=async serialized=>{
  const body=JSON.parse(serialized);requests.push(body);
  const row=cloud.rows.get(cloud.owner.id);
  if(body.expected_revision!==(row?.revision||0))return {error:{code:'40001'}};
  const payload=body.patch?applyWorkspacePatch(row.payload,body.patch):body.new_payload;
  const result=await c.rpc('',{expected_revision:body.expected_revision,new_payload:payload});
  if(lost){lost=false;return {error:Error('response lost')};}return result;
 };
 const space=createStudySpace({storage:memoryStorage(),progress:freshState(),clientFactory:()=>c,imageStore:imageCache(),settingsFetcher});
 try{
  await space.init();space.saveNotebook({version:1,notes:[newNote({id:'a',text:'unchanged'}),newNote({id:'b',text:'original'})]});await space.flush();
  let notebook=structuredClone(space.notebook());notebook.notes[1].title='modified';space.saveNotebook(notebook);lost=true;await space.sync();
  assert.deepEqual(requests.at(-1).patch.upserts.map(n=>n.id),['b']);assert.equal(space.info().dirty,true);
  notebook=structuredClone(space.notebook());notebook.notes[1].title='newest';space.saveNotebook(notebook);
  await space.sync();assert.equal(space.info().conflict,false);assert.equal(space.info().dirty,false);
  assert.equal(cloud.rows.get(cloud.owner.id).payload.notebook.notes[1].title,'newest');
  assert.deepEqual(requests.at(-1).patch.upserts.map(n=>n.id),['b']);
 }finally{space.dispose();}
});
