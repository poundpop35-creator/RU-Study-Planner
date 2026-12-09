import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {freshState} from '../../dist/core.js';
import {newNote} from '../../dist/notebook-core.js';

const noteId=crypto.randomUUID();
const row={revision:1,updated_at:new Date().toISOString(),payload:{version:1,progress:freshState(),notebook:{version:1,notes:[newNote({id:noteId,title:'Live ink test'})]}}};
const server=createServer(async(req,res)=>{
 try{const file=resolve('dist','.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
  if(!file.startsWith(resolve('dist')+'/'))throw Error();
  const bytes=await readFile(file);res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css'})[extname(file)]||'application/octet-stream');res.end(bytes);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,...(process.env.LIVE_PROXY?{proxy:{server:process.env.HTTPS_PROXY,bypass:'127.0.0.1,localhost'}}:{})});
const rooms=new Map(),errors=[];
async function open(){
 const context=await browser.newContext({ignoreHTTPSErrors:!!process.env.LIVE_PROXY,viewport:{width:1280,height:1000}});
 // Simulate a network relay between isolated browsers. The application uses
 // the vendored Supabase client, presence protocol and actual editor events.
 if(!process.env.LIVE_RELAY)await context.routeWebSocket('**/realtime/v1/websocket**',socket=>{
  let joined,key,joinRef;
  const deliver=(event,payload)=>socket.send(JSON.stringify([joinRef,null,joined,event,payload]));
  const state=()=>Object.fromEntries([...rooms.get(joined)||[]].filter(c=>c.key).map(c=>[c.key,{metas:[{phx_ref:c.key}]}]));
  const member={deliver,key:null};
  socket.onMessage(raw=>{
   if(Buffer.isBuffer(raw)){
    // Realtime v2 client broadcast: 7 header bytes, join ref, ref, topic, event, payload.
    const start=7+raw[1]+raw[2]+raw[3]+raw[4]+raw[5];
    const payload=JSON.parse(raw.subarray(start).toString());
    for(const peer of rooms.get(joined))if(peer!==member)peer.deliver('broadcast',{event:'paper',type:'broadcast',payload});
    return;
   }
   const [jr,ref,topic,event,payload]=JSON.parse(String(raw));const msg={ref,topic,event,payload};
   const reply=()=>socket.send(JSON.stringify([jr,ref,topic,'phx_reply',{status:'ok',response:{}}]));
   if(msg.event==='phx_join'){
    joinRef=jr;joined=msg.topic;key=msg.payload.config.presence.key;
    if(!rooms.has(joined))rooms.set(joined,new Set());rooms.get(joined).add(member);reply();deliver('presence_state',state());
   }else if(msg.event==='presence'){
    member.key=key;reply();for(const peer of rooms.get(joined))peer.deliver('presence_state',state());
   }else if(msg.event==='broadcast'){
    for(const peer of rooms.get(joined))if(peer!==member)peer.deliver('broadcast',msg.payload);reply();
   }else reply();
  });
  socket.onClose(()=>{const group=rooms.get(joined);group?.delete(member);for(const peer of group||[])peer.deliver('presence_state',state());});
 });
 await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 await context.route('**/functions/v1/personal-study/**',route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(path.endsWith('/open'))return route.fulfill({json:{id:'isolated-workspace'}});
  if(!path.endsWith('/workspace'))return route.abort();
  if(req.method()==='POST'){
   const body=req.postDataJSON();
   if(body.expected_revision!==row.revision)return route.fulfill({status:409,json:{code:'40001'}});
   row.payload=body.new_payload;row.revision++;row.updated_at=new Date().toISOString();
  }
  return route.fulfill({json:row});
 });
 const page=await context.newPage();page.on('pageerror',err=>errors.push(err.message));
 await page.goto(origin+'/#note/'+noteId);
 await page.locator('#paper-svg').waitFor();return page;
}
try{
 const writer=await open(),viewer=await open();
 await Promise.all([writer,viewer].map(p=>p.getByText('เปิดสมุดร่วมกัน',{exact:false}).waitFor({timeout:20000})));
 assert.equal(row.revision,1,'opening two viewers must not write');
 await writer.locator('[data-paper="pen"]').first().click();
 const position=await writer.locator('#paper-svg').boundingBox();
 const x=position.x+130,y=position.y+110;
 await writer.mouse.move(x,y);await writer.mouse.down();
 await writer.mouse.move(x+45,y+20,{steps:9});
 const preview=viewer.locator('[data-remote-preview] [data-object]').first();
 await preview.waitFor({timeout:5000});
 const first=await preview.evaluate(n=>n.outerHTML),id=await preview.getAttribute('data-object');
 await writer.mouse.move(x+90,y-15,{steps:12});
 await viewer.waitForFunction(first=>{const shape=document.querySelector('[data-remote-preview] [data-object]');return shape&&shape.outerHTML!==first;},first,{timeout:3000});
 assert.equal(row.revision,1,'preview must not save a partial stroke');
 await writer.mouse.up();
 const settled=viewer.locator('[data-paper-item="'+id+'"]');
 await settled.waitFor({timeout:20000});
 assert.equal(await viewer.locator('[data-remote-preview] [data-object="'+id+'"]').count(),0);
 assert.equal(row.payload.notebook.notes[0].paper.pages[0].objects.filter(o=>o.id===id).length,1);
 await viewer.reload();await settled.waitFor();assert.equal(await settled.count(),1);
 assert.deepEqual(errors,[]);console.log('Live ink before release, growing stroke, one durable object after reload: passed.');
}finally{await browser.close();server.closeAllConnections();server.close();}
