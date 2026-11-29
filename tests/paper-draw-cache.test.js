import test from 'node:test';
import assert from 'node:assert/strict';
import {createPaperDrawCache} from '../dist/paper-draw-cache.js';
import {readFileSync} from 'node:fs';
test('selection changes preserve all settled SVG nodes and remove transient ink',()=>{
 const layers=[],writes=[];let removed=0;
 const doc={createElementNS(ns,tag){return {setAttribute(){},set innerHTML(value){writes.push([layers.indexOf(this),value]);}};}};
 const svg={ownerDocument:doc,append(...nodes){layers.push(...nodes);},querySelector(){return {remove(){removed++;}};}};
 const cache=createPaperDrawCache(svg);
 cache.render('entire notebook of ink','selection');
 cache.render('entire notebook of ink','group outline');
 cache.render('entire notebook of ink','group outline');
 assert.deepEqual(writes,[[0,'entire notebook of ink'],[1,'selection'],[1,'group outline']]);
 assert.equal(removed,3);
 cache.render('new stroke','group outline');assert.deepEqual(writes.at(-1),[0,'new stroke']);
});
test('group transaction is guarded during active gesture or pending draft and avoids duplicate redraw',()=>{
 const js=readFileSync(new URL('../dist/paper-editor.js',import.meta.url),'utf8');
 const group=js.slice(js.indexOf("if(action==='group'||action==='ungroup')"),js.indexOf("if(action==='delete-object')"));
 assert.match(group,/if\(gesture\|\|editing\|\|pointers.size\)/);
 assert.match(group,/if\(unsaved\)/);
 assert.match(group,/stopEdgeScroll\(\);cancelSmartTimer\(\)/);
 assert.match(group,/else\{multiSelect=wasMulti;draw\(\);\}/);
 assert.match(js,/drawCache.render\(content,decorations,cachedBackground\)/);
});
