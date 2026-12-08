import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutImages} from '../dist/paper-image-layout.js';
const sizes=[{w:620,h:850},{w:420,h:300},{w:620,h:880},{w:500,h:700}];
const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
function check(items,width,height){
 for(const [i,a] of items.entries()){
  assert.ok(a.x>=0&&a.y>=0&&a.x+a.w<=width+1e-6&&a.y+a.h<=height+1e-6);
  for(const b of items.slice(i+1))assert.equal(overlap(a,b),false);
 }
}
test('vertical image import retains size, order and cursor alignment',()=>{
 const result=layoutImages(sizes,{x:80,y:200},1800,10000,'vertical');
 assert.equal(result.length,4);check(result,1800,10000);
 assert.deepEqual(result.map(o=>o.y),[200,1074,1398,2302]);assert.ok(result.every(o=>o.x===80));
 assert.deepEqual(result.map(({w,h})=>({w,h})),sizes);
});
test('horizontal import wraps to next row using maximum image height',()=>{
 const result=layoutImages(sizes,{x:80,y:200},1400,10000,'horizontal');
 assert.deepEqual(result.map(o=>[o.x,o.y]),[[80,200],[724,200],[0,1074],[644,1074]]);
 check(result,1400,10000);
});
test('single image stays within page, preserves aspect ratio and rejects an oversized batch before upload',()=>{
 assert.deepEqual(layoutImages([{w:1000,h:500}],{x:900,y:1200},900,1273),[{w:900,h:450,x:0,y:823}]);
 assert.throws(()=>layoutImages(sizes,{x:0,y:0},900,1273,'vertical'),/กระดาษต่อเนื่อง/);
 assert.deepEqual(layoutImages([],{x:0,y:0},900,1273),[]);
});
