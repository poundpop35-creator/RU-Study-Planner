import test from 'node:test';
import assert from 'node:assert/strict';
import {inkQueue,addInkSample,appendQueuedInk} from '../dist/paper-ink-queue.js';
import {notebookHistory} from '../dist/paper-page-history.js';
import {readFileSync} from 'node:fs';
const storage=()=>{const m=new Map();return {get length(){return m.size},key:i=>[...m.keys()][i],getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
const stroke=id=>({id,type:'stroke',x:10,y:10,w:5,h:5,width:2,tool:'pen',points:[[0,0,.5],[1,1,.5]]});
test('rapid strokes are journaled separately, recovered and merged idempotently',()=>{
 const s=storage(),q=inkQueue(s,'note:');for(let i=0;i<100;i++)assert.ok(q.append('p',2,stroke('s'+i)));
 assert.equal(s.length,100);const recovered=inkQueue(s,'note:');assert.equal(recovered.entries.length,100);
 const base={version:2,pages:[{id:'p',height:1273,objects:[]}]};
 const next=appendQueuedInk(base,recovered.entries);assert.equal(next.pages[0].objects.length,100);
 assert.equal(appendQueuedInk(next,recovered.entries).pages[0].objects.length,100);
 assert.equal(base.pages[0].objects.length,0);assert.throws(()=>appendQueuedInk({version:1,pages:[]},recovered.entries));
 recovered.clear();assert.equal(s.length,0);
});
test('small strokes and pressure continuity survive pen-up',()=>{
 const p=[];assert.ok(addInkSample(p,10,10,.3));assert.ok(addInkSample(p,10.7,10,.6));assert.equal(addInkSample(p,10.7,10,0,{final:true}),false);
 assert.ok(addInkSample(p,11,10,0,{final:true}));assert.equal(p[1][2],p[2][2]);assert.equal(p.length,3);
});
test('one batched checkpoint still undoes each stroke individually',()=>{
 const h=notebookHistory(),before={id:'p',height:1273,objects:[]},after={...before,objects:[stroke('a'),stroke('b'),stroke('c')]};
 assert.ok(h.recordAppends(before,after,0));let pages=[after];const apply=back=>h.apply(pages,back,next=>{pages=next;return true;});
 apply(true);assert.equal(pages[0].objects.length,2);apply(true);apply(true);assert.deepEqual(pages,[before]);apply(false);assert.equal(pages[0].objects.length,1);
});
test('ordinary strokes do not validate the workspace in pointerup; hand can move despite a draft',()=>{
 const s=readFileSync(new URL('../dist/paper-editor.js',import.meta.url),'utf8');
 assert.match(s,/queueStroke\(stroke\);return;/);
 assert.match(s,/flushInk\(\);\},PAPER_IDLE_MS\)/);
 const down=s.slice(s.indexOf(' function pointerDown(e){'),s.indexOf(' function pointerMove(e){'));
 assert.ok(down.indexOf("if(tool==='hand'||unsaved&&e.pointerType==='touch'")<down.indexOf("if(unsaved){say(draftReason,true);return;}"));
 assert.match(s,/if\(dragPointer&&gesture\?\.kind==='move'\)pointerMove\(dragPointer\)/);
});
