import test from 'node:test';
import assert from 'node:assert/strict';
import {samePaperValue,mergePaper,validatePaper,changeObjectGroups} from '../dist/paper-core.js';
import {pageSVG} from '../dist/paper-render.js';
const base=()=>validatePaper({version:2,pages:[{id:'p',template:'ruled',height:1273,objects:Array.from({length:51},(_,i)=>({id:'s'+i,type:'stroke',x:i*5,y:100,w:4,h:8,width:2,color:'#172033',tool:'pen',points:[[0,0,.5],[1,1,.5]]}))}]});
const reverse=v=>Array.isArray(v)?v.map(reverse):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).reverse().map(([k,x])=>[k,reverse(x)])):v;
test('same device JSON key reorder does not create a 51-object conflict',()=>{const b=base(),l=structuredClone(b);l.pages[0].objects=changeObjectGroups(l.pages[0].objects,new Set(l.pages[0].objects.map(o=>o.id)),'group-1');assert.ok(samePaperValue(b,reverse(b)));assert.deepEqual(mergePaper(b,l,reverse(b)),validatePaper(l));});
test('group membership and move merge; two distinct moves remain conflicts',()=>{const b=base(),l=structuredClone(b),r=structuredClone(b);for(const o of l.pages[0].objects)o.groupId='group-1';for(const o of r.pages[0].objects)o.x+=100;const merged=mergePaper(b,l,r);assert.equal(merged.pages[0].objects.length,51);for(let i=0;i<51;i++){assert.equal(merged.pages[0].objects[i].groupId,'group-1');assert.equal(merged.pages[0].objects[i].x,i*5+100);}l.pages[0].objects[0].x+=30;assert.throws(()=>mergePaper(b,l,r),/พร้อมกัน/);});
test('interactive wrappers retain original layer order and all objects',()=>{const p=base().pages[0],svg=pageSVG(p,new Map(),'paper-lines',1273,900,false,true);assert.equal((svg.match(/data-paper-item=/g)||[]).length,51);assert.ok(svg.indexOf('data-paper-item="s0"')<svg.indexOf('data-paper-item="s50"'));});
