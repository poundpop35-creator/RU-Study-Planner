import test from 'node:test';
import assert from 'node:assert/strict';
import {createExamHandler} from '../supabase/functions/exam-attempts/handler.js';
import {scoreSet} from '../dist/ram-exams/score.js';
const rows=[{set_key:'1-69',label:'Example',items:[{id:'a',set:'1-69',q:'Q',o:['a','b','c','d','e'],a:null}]}];
const token='a'.repeat(48),digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)),hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
function admin(){return {from(table){let filters={};const q={select(){return q},eq(k,v){filters[k]=v;return q},then(resolve){return Promise.resolve({data:filters.bank_key_hash===hash?rows:[]}).then(resolve)},async maybeSingle(){return {data:table==='ru_study_personal_spaces'?{id:'fixture'}:filters.bank_key_hash===hash?{set_key:filters.set_key}:null}}};return q;}};}
test('private source bank rejects missing or invalid access key',async()=>{
 const h=createExamHandler(admin()),url='https://example.test/exam-attempts?course=POL2301-OWN&bank=1';
 const req=k=>new Request(url,{headers:{'x-study-key':'a'.repeat(64),...(k?{'x-bank-key':k}:{})}});
 assert.equal((await h(req())).status,403);
 assert.equal((await h(req('b'.repeat(48)))).status,403);
 const res=await h(req(token));assert.equal(res.status,200);assert.deepEqual((await res.json()).items,rows[0].items);
});
test('ungraded source question does not change score',()=>{
 const items=[{id:'a',o:['a','b','c','d','e'],a:null},{id:'b',o:['a','b','c','d','e'],a:1}];
 const score=scoreSet(items,q=>q.id==='b'?1:0);
 assert.equal(score.gradable,1);assert.equal(score.percent,100);assert.equal(score.ungraded,1);
});
