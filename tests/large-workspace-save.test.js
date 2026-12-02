import test from 'node:test';
import assert from 'node:assert/strict';
import {createPersonalClient} from '../dist/personal-client.js';
import {createHandler} from '../supabase/functions/personal-study/handler.js';
import {assertCapacity} from '../dist/study-space.js';
import {memoryStorage} from './cloud-fixture.js';
test('large workspace saves use bounded gzip and preserve exact JSON content and revision',async()=>{
 const payload={version:1,progress:{},notebook:{notes:[{text:'x'.repeat(4200000)}]}};
 assert.doesNotThrow(()=>assertCapacity(payload));
 let saved,revision=9;
 const admin={from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{id:'test-space',revision}})})}),update:value=>({eq:()=>({eq:(_k,expected)=>({select:()=>({maybeSingle:async()=>{if(expected!==revision)return {data:null};saved=value.payload;revision=value.revision;return {data:{revision,updated_at:'2026-12-02'}};}})})})})})};
 const handler=createHandler(admin);
 const client=createPersonalClient({storage:memoryStorage(),accountKey:'a'.repeat(64),location:{origin:'',pathname:'/',hash:''},history:null,fetcher:async(url,options)=>{
  assert.equal(options.headers['Content-Type'],'application/gzip');assert.ok(options.body.size<4194304);
  return handler(new Request(url,options));
 }});
 const result=await client.rpcPrepared(JSON.stringify({expected_revision:9,new_payload:payload}));
 assert.equal(result.error,undefined);assert.equal(result.data.revision,10);assert.deepEqual(saved,payload);
 const rejected=await client.rpcPrepared(JSON.stringify({expected_revision:9,new_payload:payload}));
 assert.equal(rejected.error.code,'40001');assert.equal(revision,10);
});
test('compressed request cannot expand past workspace limit',async()=>{
 const admin={from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{id:'test-space',revision:0}})})})})};
 const handler=createHandler(admin);
 const blob=await new Response(new Blob(['x'.repeat(12002000)]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
 const result=await handler(new Request('https://example.test/personal-study/workspace',{method:'POST',headers:{'x-study-key':'a'.repeat(64),'content-type':'application/gzip'},body:blob}));
 assert.equal(result.status,413);
});
