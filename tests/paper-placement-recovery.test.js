import test from 'node:test';
import assert from 'node:assert/strict';
import {paperPlacement,fitPlacement} from '../dist/paper-placement.js';
import {createStudySpace} from '../dist/study-space.js';
import {freshState} from '../dist/core.js';
import {newNote} from '../dist/notebook-core.js';
import {cloudFixture,memoryStorage,imageCache,settingsFetcher} from './cloud-fixture.js';
import {readFileSync} from 'node:fs';
test('paste uses cursor in a zoomed and scrolled sheet and falls back to visible center',()=>{
 const sheet={left:-100,top:-700,right:800,bottom:1300,width:900,height:2000},viewport={left:0,top:100,right:600,bottom:600};
 assert.deepEqual(paperPlacement({x:250,y:300},sheet,viewport,1800,4000),{x:700,y:2000});
 assert.deepEqual(paperPlacement({x:700,y:90},sheet,viewport,1800,4000),{x:800,y:2100});
 assert.deepEqual(fitPlacement({x:1750,y:3900},200,300,1800,4000),{x:1600,y:3700});
});
test('editing color compares committed object and file paste/drop use the captured point',()=>{
 const s=readFileSync(new URL('../dist/paper-editor.js',import.meta.url),'utf8');
 assert.match(s,/samePaperValue\(o,page\(\).objects.find\(v=>v.id===o.id\)\)/);
 assert.match(s,/bind\(\$\('#paper-global-text-color'\),'change'/);
 assert.match(s,/async function insertImages\(files,anchor=placement\(\)\)/);
 assert.match(s,/insertImages\(\[\.\.\.e.dataTransfer.files\],\{pageId,\.\.\.point\(e\)\}\)/);
});
test('full localStorage uses durable IndexedDB fallback and recovers the latest unsynced edit',async()=>{
 const c=cloudFixture(),storage=memoryStorage(),map=new Map();
 const write=storage.setItem;storage.setItem=(k,v)=>{if(k.startsWith('ru-study-workspace.v1:')&&!k.endsWith(':submitted'))throw Error('quota');write(k,v);};
 const checkpointStore={write:async(k,v)=>{map.set(k,structuredClone(v));},read:async k=>map.get(k)};
 const make=()=>createStudySpace({storage,progress:freshState(),clientFactory:()=>c.client,imageStore:imageCache(),settingsFetcher,checkpointStore});
 let s=make();await s.init();const release=s.setAutoSyncGuard(()=>false);
 try{
  s.saveNotebook({version:1,notes:[newNote({id:'local',title:'latest'})]});
  await new Promise(r=>setTimeout(r,0));assert.equal(s.info().recoveryCacheWarning,'');assert.equal(s.info().dirty,true);assert.equal(c.calls.length,0);release();s.dispose();
  s=make();await s.init();assert.equal(s.notebook().notes[0].title,'latest');assert.equal(c.rows.get(c.owner.id).payload.notebook.notes[0].title,'latest');
 }finally{s.dispose();}
});
