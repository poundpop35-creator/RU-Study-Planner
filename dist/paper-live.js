// Broadcasts are disposable drawing previews. Only the normal revision-checked
// workspace save can confirm artwork or change the editable notebook.
import {strokeObject,validatePaper} from './paper-core.js?v=20261130-region';
import {objectSVG} from './paper-render.js?v=20261130-region';

const validId=value=>typeof value==='string'&&/^[\w-]{1,90}$/.test(value);
const ns='http://www.w3.org/2000/svg';
export function inkPreview(g){
 // Each frame stands alone, including after a dropped frame or a late join.
 const step=Math.max(1,Math.ceil(g.points.length/300));
 const samples=g.points.filter((_,i)=>i%step===0||i===g.points.length-1);
 return {...strokeObject(samples,{tool:g.tool,width:g.width,color:g.color,...(g.tip?{tip:g.tip,opacity:g.opacity}:{})}),id:g.id};
}
export function openPaperLive({space,id,svg,page,checkpoint,refresh}){
 const layer=document.createElementNS(ns,'g');
 layer.setAttribute('data-remote-preview','');layer.setAttribute('pointer-events','none');svg.append(layer);
 const badge=document.createElement('span');badge.className='paper-live-state';
 svg.closest('.paper-app')?.querySelector('.paper-cloud')?.after(badge);
 let room,db,closed=false,joined=false,peers=false,lastRevision=space.info().revision;
 let frameTimer,checkpointTimer,pullTimer,latest,seenRevision=0;
 const previews=new Map(),sender=crypto.randomUUID();
 function send(payload){
  if(joined)room.send({type:'broadcast',event:'paper',payload}).catch(()=>{});
 }
 function pull(revision=0){
  seenRevision=Math.max(seenRevision,revision);
  if(pullTimer||closed)return;
  pullTimer=setTimeout(async()=>{
   pullTimer=null;if(closed)return;
   if(space.info().busy){pull();return;}
   await space.sync(true,true);
   if(!closed){refresh();if(space.info().revision<seenRevision&&!space.info().conflict)pull();}
  },revision?180:1000);
 }
 function redraw(){
  const current=page();
  for(const [id,item] of previews){
   const obj=current.objects.find(o=>o.id===id);
   const settled=obj&&(obj.type==='stroke'||obj.type==='text'&&obj.text===item.object.text);
   const expired=Date.now()-item.time>(item.final?90000:15000);
   if(settled||expired){item.node.remove();item.original?.style.removeProperty('visibility');previews.delete(id);continue;}
   item.node.style.display=item.page===current.id?'':'none';
   const original=item.page===current.id&&obj?svg.querySelector('[data-paper-item="'+id+'"]'):null;
   if(original!==item.original){item.original?.style.removeProperty('visibility');item.original=original;}
   if(original)original.style.visibility='hidden';
  }
 }
 function receive({payload:m}){
  if(!m||m.sender===sender)return;
  if(m.kind==='saved'){if(Number.isSafeInteger(m.revision)&&m.revision>space.info().revision)pull(m.revision);return;}
  if(!validId(m.page)||!validId(m.id))return;
  const old=previews.get(m.id);
  if(m.kind==='cancel'){old?.node.remove();old?.original?.style.removeProperty('visibility');previews.delete(m.id);return;}
  if(m.kind!=='preview'||m.object?.id!==m.id||!['text','stroke'].includes(m.object.type))return;
  if(m.object.type==='stroke'&&(!Array.isArray(m.object.points)||m.object.points.length>305))return;
  if(!old&&previews.size>=256)return;
  let object;
  try{object=validatePaper({version:2,pages:[{id:m.page,template:'plain',height:318250,objects:[m.object]}]}).pages[0].objects[0];}catch{return;}
  const node=old?.node||document.createElementNS(ns,'g');
  if(!old)layer.append(node);
  node.innerHTML=objectSVG(object,new Map());
  previews.set(m.id,{node,object,page:m.page,original:old?.original,time:Date.now(),final:m.final===true});
  redraw();
 }
 function status(){
  if(closed)return;
  const revision=space.info().revision;
  if(revision>lastRevision){lastRevision=revision;send({kind:'saved',sender,revision});}
 }
 const unsubscribe=space.subscribeStatus?.(status);
 async function connect(){
  try{
   const config=await space.livePaperRoom?.(id);
   if(!config||closed)return;
   db=config.db;room=db.channel(config.topic,{config:{presence:{key:sender},broadcast:{self:false}}});
   room.on('broadcast',{event:'paper'},receive).on('presence',{event:'sync'},()=>{
    const was=peers;peers=Object.keys(room.presenceState()).some(key=>key!==sender);
    badge.textContent=peers?' • เปิดสมุดร่วมกัน':' • พร้อมแสดงสด';
    if(peers&&!was)queueCheckpoint();
   }).subscribe(state=>{
    if(closed)return;
    joined=state==='SUBSCRIBED';peers=false;
    badge.textContent=joined?' • พร้อมแสดงสด':' • รอเชื่อมต่อสด';
    if(joined){room.track({online:true}).catch(()=>{});pull();}
   });
  }catch{if(!closed)badge.textContent=' • รอเชื่อมต่อสด';}
 }
 function queueCheckpoint(){
  if(!peers||checkpointTimer||closed)return;
  checkpointTimer=setTimeout(()=>{checkpointTimer=null;if(closed)return;
   if(!checkpoint()||space.info().busy){queueCheckpoint();return;}
   if(space.info().dirty&&!space.info().conflict)space.sync(true,true).then(status);
  },750);
 }
 const sweep=setInterval(()=>{redraw();if(peers&&document.visibilityState==='visible'){refresh();if(space.info().dirty)queueCheckpoint();}},2000);
 function wake(){if(joined&&document.visibilityState==='visible')pull();}
 window.addEventListener('online',wake);document.addEventListener('visibilitychange',wake);
 connect();
 return {
  preview(pageId,objectId,make,final=false){
   if(!joined||!peers)return;
   latest=()=>send({sender,kind:'preview',page:pageId,id:objectId,object:make(),final});
   if(final){clearTimeout(frameTimer);frameTimer=null;latest();latest=null;return;}
   if(!frameTimer)frameTimer=setTimeout(()=>{frameTimer=null;latest?.();latest=null;},90);
  },
  cancel(page,id){clearTimeout(frameTimer);frameTimer=null;latest=null;send({sender,kind:'cancel',page,id});},
  queueCheckpoint,redraw,
  close(){closed=true;joined=false;clearTimeout(frameTimer);clearTimeout(checkpointTimer);clearTimeout(pullTimer);clearInterval(sweep);unsubscribe?.();window.removeEventListener('online',wake);document.removeEventListener('visibilitychange',wake);if(room)db.removeChannel(room).catch(()=>{});for(const item of previews.values())item.original?.style.removeProperty('visibility');layer.remove();badge.remove();}
 };
}
