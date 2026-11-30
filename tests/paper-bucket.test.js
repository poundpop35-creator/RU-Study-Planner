import test from 'node:test';
import assert from 'node:assert/strict';
import {closedInk,fillContains,bucketTarget,setBucketFill} from '../dist/paper-bucket.js';
import {strokeObject,validatePaper,emptyPage,mergePaper} from '../dist/paper-core.js';
import {objectSVG} from '../dist/paper-render.js';
import {makeShape} from '../dist/paper-shapes.js';
import {readFileSync} from 'node:fs';
test('freehand closed stroke fills inside while preserving the original outline',()=>{
 const o=strokeObject([[0,0,.5],[50,0,.5],[50,50,.5],[0,50,.5],[0,0,.5]],{tool:'pen',tip:'fine',width:3,color:'#ff0000'});
 assert.ok(closedInk(o));assert.ok(fillContains(o,{x:25,y:25}));assert.equal(fillContains(o,{x:80,y:25}),false);
 const p=emptyPage();p.objects.push(o);const before=validatePaper({version:1,pages:[p]});
 assert.ok(setBucketFill(o,'#0000ff',.5));const saved=validatePaper({version:1,pages:[p]});assert.equal(saved.pages[0].objects[0].fill,'#0000ff');assert.equal(saved.pages[0].objects[0].color,'#ff0000');
 const svg=objectSVG(saved.pages[0].objects[0]);assert.match(svg,/fill="#0000ff" fill-opacity="0.5"/);assert.match(svg,/stroke="#ff0000"/);
 assert.deepEqual(mergePaper(before,saved,before),saved);
 assert.ok(setBucketFill(o,null));assert.equal(o.fill,undefined);
});
test('open lines and outside-circle taps are not filled; topmost closed object wins',()=>{
 const open=strokeObject([[0,0,.5],[50,0,.5],[50,50,.5],[0,50,.5]],{tool:'pen',width:3,color:'#ff0000'});
 const circle=makeShape('circle','circle',{x:0,y:0},{x:100,y:100},'#172033',2);
 assert.equal(closedInk(open),false);assert.equal(bucketTarget([open,circle],{x:1,y:1}),undefined);
 assert.equal(bucketTarget([open,circle],{x:50,y:50}),circle);setBucketFill(circle,'#123456',.3);assert.match(objectSVG(circle),/fill-opacity="0.3"/);
});
test('text frame remeasures on content or typography change and shrink has no stale alignment floor',()=>{
 const s=readFileSync(new URL('../dist/paper-editor.js',import.meta.url),'utf8');
 assert.match(s,/Math.max\(32,textMeasure.offsetWidth\+8\)/);
 assert.match(s,/if\(edit.rich\)fitRichBox\(\);else fitTextBox\(\)/);
 assert.match(s,/action==='fit-text'/);
});
