import test from 'node:test';
import assert from 'node:assert/strict';
import {paperIdle} from '../dist/paper-idle.js';
import {createPaperDrawCache} from '../dist/paper-draw-cache.js';
test('short gaps, scrolling and simultaneous contact delay checkpoints',()=>{
 let t=0,active=false;const idle=paperIdle({now:()=>t,active:()=>active});
 idle.touch();t=750;assert.equal(idle.ready(),false);t=2500;idle.touch();t=5500;active=true;assert.equal(idle.ready(),false);active=false;assert.equal(idle.ready(),true);idle.touch();assert.equal(idle.ready(),false);
});
test('paper growth changes background only and appended ink keeps settled nodes',()=>{
 const writes=[],layers=[];
 const doc={createElementNS(){return {setAttribute(){},set innerHTML(v){writes.push(v)},insertAdjacentHTML(where,v){writes.push('append:'+v)}}}};
 const svg={ownerDocument:doc,append(...n){layers.push(...n)},insertBefore(n,b){layers.unshift(n)},querySelector(){return null}};
 const cache=createPaperDrawCache(svg);
 cache.render('old ink','selection','background 1');
 cache.render('old ink','selection','background 2');
 assert.ok(cache.append('old ink','new ink'));
 cache.render('old inknew ink','selection','background 2');
 assert.deepEqual(writes,['background 1','old ink','selection','background 2','append:new ink']);
});
