import test from 'node:test';
import assert from 'node:assert/strict';
import {createExamAttempts,summarizeAttempt,restartAttempt} from '../dist/exam-attempts.js';
import {validState} from '../supabase/functions/exam-attempts/handler.js';
const items=[{id:'a',a:0},{id:'b',a:1}];
test('restart archives the score and never changes other sets or the legacy answers',async()=>{
 const db=new Map(),legacy={a:0,b:0};
 const request=async(set,body)=>{
  const row=db.get(set);if(!body)return row?structuredClone(row):null;
  if((row?.revision||0)!==body.expected_revision){const e=Error('conflict');e.code='40001';throw e;}
  const next={revision:(row?.revision||0)+1,state:structuredClone(body.state)};db.set(set,next);return structuredClone(next);
 };
 const client=createExamAttempts({course:'POL2106',request,legacy:()=>({...legacy})});
 await client.load('one');await client.load('two');
 const score=summarizeAttempt(items,client.state('one').answers);
 assert.equal(score.percent,50);await client.reset('one',score);
 assert.deepEqual(client.state('one').answers,{});assert.equal(client.state('one').history[0].correct,1);
 assert.deepEqual(client.state('two').answers,legacy);assert.deepEqual(legacy,{a:0,b:0});
 await client.answer('one','a',0);
 const other=createExamAttempts({course:'POL2106',request});await other.load('one');
 assert.deepEqual(other.state('one').answers,{a:0});assert.equal(other.state('one').history.length,1);
 await client.answer('one','b',1);await assert.rejects(other.reset('one',summarizeAttempt(items,other.state('one').answers)),/conflict/);
 assert.equal(other.state('one').answers.b,1);
 assert.equal(validState(client.state('one')),true);
});
test('empty reset does not add an attempt and incomplete attempts are flagged',()=>{
 assert.deepEqual(restartAttempt({answers:{},history:[]},summarizeAttempt(items,{})).history,[]);
 const x=restartAttempt({answers:{a:0},history:[]},summarizeAttempt(items,{a:0}),'2026-12-01T00:00:00Z');
 assert.equal(x.history[0].complete,false);assert.equal(x.history[0].percent,50);
 assert.equal(validState(x),true);assert.equal(validState({answers:{a:99},history:[]}),false);
});
