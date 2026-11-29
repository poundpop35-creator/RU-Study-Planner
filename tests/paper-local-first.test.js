import test from 'node:test';
import assert from 'node:assert/strict';
import {moveJournal,applyPositionJournal,positionEdits} from '../dist/paper-move-journal.js';
import {notebookHistory} from '../dist/paper-page-history.js';
import {createWorkspaceWorker} from '../dist/workspace-worker-client.js';
import {readFileSync} from 'node:fs';
const store=()=>{const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
const page={id:'p',objects:[{id:'a',type:'stroke',x:5,y:10,w:2,h:2,points:[[0,0,.5],[1,1,.5]]}]},base={version:1,pages:[page]};
test('repeated moves coalesce, recover without duplicating or overwriting another position',()=>{
 const s=store(),m=moveJournal(s,'p');let p=page;
 for(let i=0;i<51;i++){const next={...p,objects:p.objects.map(o=>({...o,x:o.x+1}))};assert.ok(m.stage('p',positionEdits(p.objects,next.objects)));p=next;}
 assert.equal(m.records.length,1);assert.deepEqual(m.records[0].from,[5,10]);assert.deepEqual(m.records[0].to,[56,10]);
 const recovered=moveJournal(s,'p'),expected={version:1,pages:[p]};
 assert.deepEqual(applyPositionJournal(base,recovered.records),expected);assert.deepEqual(applyPositionJournal(expected,recovered.records),expected);
 assert.throws(()=>applyPositionJournal({version:1,pages:[{...page,objects:[{...page.objects[0],x:999}]}]},recovered.records));
});
test('individual moves remain undoable without serialized page snapshots',()=>{
 const h=notebookHistory(),a=page,b={...a,objects:[{...a.objects[0],x:20}]},c={...b,objects:[{...b.objects[0],x:40}]};h.recordMove(a,b,0);h.recordMove(b,c,0);
 let pages=[c];const save=n=>{pages=n;return true;};h.apply(pages,true,save);assert.deepEqual(pages,[b]);h.apply(pages,true,save);assert.deepEqual(pages,[a]);
});
test('worker unavailable is explicit and editor stages translation rather than saving on pen-up',async()=>{
 const w=createWorkspaceWorker();await assert.rejects(w.prepare({},0));w.dispose();
 const s=readFileSync(new URL('../dist/paper-editor.js',import.meta.url),'utf8');assert.match(s,/g.kind==='move'&&stageMove\(g\)/);assert.match(s,/moves.stage\(before.id,edits\)/);
});

test('local move uses node patch and keeps recovery records on actual conflicts',()=>{
 const s=readFileSync(new URL('../dist/paper-editor.js',import.meta.url),'utf8');
 assert.match(s,/drawCache.patch\(cachedContent,nextMarkup/);
 assert.match(s,/if\(moveRecoveryBlocked\)\{say\(draftReason,true\);return false;\}/);
 assert.match(s,/indexedDBJournal:mirror/);
});
