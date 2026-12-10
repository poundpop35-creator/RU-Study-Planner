import {openPaperLive,inkPreview} from './paper-live.js';
import {layoutImages} from './paper-image-layout.js?v=20261208-image-layout';
import {computeRegion} from './paper-region-client.js?v=20261130-region';
import {regionContains} from './paper-region-fill.js?v=20261130-region';
import {bucketTarget,setBucketFill,fillContains,fillable} from './paper-bucket.js?v=20261130-region';
import {paperPlacement,fitPlacement} from './paper-placement.js?v=20261130-placement';
import {paperSaveStatus} from './paper-save-status.js?v=20261129-clear-sync';
import {moveJournal,positionEdits,applyPositionJournal} from './paper-move-journal.js?v=20261129-local-first';
import {paperIdle,PAPER_IDLE_MS} from './paper-idle.js?v=20261129-quiet';
import {inkQueue,addInkSample,appendQueuedInk} from './paper-ink-queue.js?v=20261129-fastink';
import {createPaperDrawCache} from './paper-draw-cache.js?v=20261129-local-first';
import {PEN_TIPS,tipSettings,validTip} from './paper-pen-tips.js?v=20261129-smooth-nib';
import {paperColors} from './paper-colors.js?v=20261124-seven-colors';
import {notebookHistory} from './paper-page-history.js?v=20261130-region';
import {confirmNoteDelete} from './note-delete-dialog.js?v=20261118-edit2';
import {PAGE_W,PAGE_H,MAX_CANVAS_HEIGHT,pageHeight,continuousContentHeight,toContinuousPaper,toPagedPaper,emptyPage,uid,paperFor,imageLink,validatePaper,strokeObject,bounds,contains,inPolygon,strokeHit,pageHistory,copy,mergePaper,samePaperValue,penWidth,highlightWidth,PEN_WIDTH_PRESETS,HIGHLIGHT_WIDTH_PRESETS,expandSelection,selectionGroupState,changeObjectGroups,cloneGroupedObjects,scaleGroupObject} from './paper-core.js?v=20261130-region';
import {printBoundaryGuides,pageSVG,printableSheets,objectSVG,esc} from './paper-render.js?v=20261130-region';
import {singlePrintSheet} from './paper-single-print.js?v=20261130-region';
import {imageHandles,resizeImage,cropImage} from './paper-images.js';
import {readAttachment,downloadAttachment} from './note-files.js?v=20261124-documents20';
import {replaceLink,moveLinks} from './word-links.js';
import {textSize,textColor,formattedTextHTML,normalizeMarks,toggleTextFormat,applyTextFormat,moveMarks} from './paper-rich-text.js?v=20261121-paper-format';
import {applyListPrefix} from './paper-list-prefix.js?v=20261123-list-v1';
import {chooseWordTarget} from './word-link-dialog.js?v=20261124-documents20';
import {openNoteFile,openNoteFileTab} from './file-viewer.js?v=20261124-file-tab';
import {openSharedCourseMaterials,courseMaterialLabel} from './course-materials-ui.js?v=20261124-file-tab';
import {makeShape,resizeShape,shapeAngle,shapeContains,eraserTargetHit,isJoinable,snapLinePoint,snapMovedLine} from './paper-shapes.js?v=20261130-region';
import {recognizeHeldShape,recognizeDrawnShape,diagramSegments,hasBranchJunction,rulerProject,rulerSnap,rulerSVG} from './paper-geometry.js?v=20261123-shapes-eraser-v4';
import {mountTableEditor} from './paper-table-ui.js?v=20261124-notebook-v2';
import {tableWithCells,tableGrid,tableStyle} from './paper-table.js?v=20261121-paper-format';
import {isCourseNotebook,sessionSections,appendSession,contentBottom,assertLinkedHeadings,protectsNote} from './course-notebook.js?v=20261130-region';
let active=null,objectClipboard=null;
const objectMime='application/x-ru-notebook-selection';
export function checkpointActivePaper(){return active?.checkpointExit()??true;}
export function completeActivePaperExit(){return active?.completeExit()??true;}
export function refreshPaper(space,id){return active?.id===id?active.refresh(space):false;}
export function mountPaper(space,id,{onLegacy=()=>{},startInk=false,startSection=''}={}){
 const root=document.querySelector('.paper-app');if(!root)return ()=>{};
 let note=space.notebook().notes.find(n=>n.id===id);if(!note)return ()=>{};
 let conversionWarning='';let initial;
 try{initial=paperFor(note);}
 catch(err){throw Error('อ่านหน้ากระดาษเดิมไม่สำเร็จ: '+(err?.message||'รูปแบบข้อมูลไม่รองรับ')+' · ไม่มีการลบหรือบันทึกทับต้นฉบับ');}
 let model=initial,pageId=model.pages[0].id,virtualHeight=initial.version===2?Math.min(MAX_CANVAS_HEIGHT,pageHeight(initial.pages[0])+PAGE_H):PAGE_H,tool=startInk?'pen':window.matchMedia('(max-width:600px)').matches?'hand':'text',color='#172033',defaultTextColor='#172033',width=5,highlighterSize=12,fontSize=16,bold=false,finger=startInk,selected=new Set(),zoom=1,fit=1,scale=1,gesture=null,closed=false,raf=0,editing=null,unsaved=null,loadingImages=0;
 let multiSelect=false,wordSelection=null,lineStyle='solid',eraserKind='stroke',smartEnabled=true,smartTimer=0,lastTextTap=null,lastMouseTextTap=null;
 let lastSelectionSignature='';
 let virtualWidth=PAGE_W*2;const canvasWidth=()=>model.version===2?virtualWidth:PAGE_W;
 let ruler={active:false,x:PAGE_W/2,y:PAGE_H/2,angle:0,length:440,height:44};
 function cancelSmartTimer(){clearTimeout(smartTimer);smartTimer=0;}
 function scheduleSmartHold(g){
  cancelSmartTimer();g.snap=null;
  if(!smartEnabled||g.kind!=='stroke'||g.tool!=='pen'||(!g.straighten&&g.tip!=='fine')||g.rulerEdge||g.points.length<3)return;
  smartTimer=setTimeout(()=>{
   if(closed||gesture!==g)return;
   const found=g.straighten?recognizeDrawnShape(g.points):recognizeHeldShape(g.points);
   if(found){g.snap=makeShape(uid(),found.kind,found.start,found.end,g.color,g.width,lineStyle);if(found.inverted)g.snap.inverted=true;scheduleDraw();say('วาดเป็นรูปทรงแล้ว · ยกปากกาเพื่อบันทึก · ย้อนกลับได้');}
  },550);
 }
 let storedBase=copy(initial),lastStored=JSON.stringify(note.paper||null),pendingRemote=false,draftBase=null;
 let cachedPage=null,cachedContent='',cachedBackground='',cachedBackgroundKey='',imageVersion=0,cachedImageVersion=-1;
 let committedRef=note.paper;
 const scope=space.info().scope,images=new Map(),loading=new Set(),history=notebookHistory(),events=[],pointers=new Map();
 const draftKey='ru-paper-draft:'+scope+':'+id;
 const ink=inkQueue((()=>{try{return localStorage;}catch{return null;}})(),'ru-paper-ink:'+scope+':'+id+':');let inkTimer=0,inkStorageFailed=false,draftReason='';
 const moves=moveJournal((()=>{try{return localStorage;}catch{return null;}})(),'ru-paper-moves:'+scope+':'+id,(key,value)=>space.mirrorJournal?.(key,value));
 const pendingEdits=()=>ink.entries.length||moves.records.length;
 let moveRecoveryBlocked=false;
 const widthKey='ru-paper-pen-width.v1:'+scope,highlightKey='ru-paper-highlight-width.v1:'+scope,pagesKey='ru-paper-pages-open.v1',textSizeKey='ru-paper-text-font-size.v2';
 const palmKey='ru-paper-palm-guard.v1',fingerKey='ru-paper-finger.v3';
 let palmGuard=false;finger=false;
 try{palmGuard=localStorage.getItem(palmKey)==='true';finger=!palmGuard&&localStorage.getItem(fingerKey)==='true';}catch{}
 try{width=penWidth(localStorage.getItem(widthKey));}catch{/* unavailable device preference: keep 5 */}
 try{highlighterSize=highlightWidth(localStorage.getItem(highlightKey));}catch{/* keep 12 */}
 const tipsKey='ru-paper-pen-tips.v1:'+scope;let tip='fine',lastPenTip='fine',inkOpacity=1;
 let tipPrefs={fine:tipSettings('fine',{width}),chisel:tipSettings('chisel',{width:highlighterSize})};
 try{const saved=JSON.parse(localStorage.getItem(tipsKey)||'{}');for(const key of Object.keys(PEN_TIPS))if(saved[key])tipPrefs[key]=tipSettings(key,saved[key]);}catch{}
 const inkTool=()=>tool==='pen'||tool==='highlight';
 function rememberTip(){if(!inkTool())return;tipPrefs[tip]=tipSettings(tip,{width:tool==='highlight'?highlighterSize:width,color,opacity:inkOpacity});try{localStorage.setItem(tipsKey,JSON.stringify(tipPrefs));}catch{}}
 function loadTip(key){tip=key;if(key!=='chisel')lastPenTip=key;const v=tipSettings(key,tipPrefs[key]);color=v.color;inkOpacity=v.opacity;if(key==='chisel')highlighterSize=v.width;else width=v.width;}
 if(tool==='pen')loadTip('fine');
 try{if(localStorage.getItem(pagesKey)==='1')root.classList.add('pages-open');}catch{/* default collapsed */}
 // Default new typed text to 16 pt on each note-opening session.
 const $=s=>root.querySelector(s),svg=$('#paper-svg'),sheet=$('#paper-sheet'),wrap=$('#paper-wrap'),viewport=$('#paper-viewport'),textarea=$('#paper-text-input');
 const drawCache=createPaperDrawCache(svg);
 const pendingInkLayer=document.createElementNS('http://www.w3.org/2000/svg','g');pendingInkLayer.setAttribute('data-pending-ink','');pendingInkLayer.setAttribute('pointer-events','none');svg.append(pendingInkLayer);
 const bind=(el,type,fn,opts)=>{el.addEventListener(type,fn,opts);events.push(()=>el.removeEventListener(type,fn,opts));};
 const printButton=document.createElement('button');
 printButton.type='button';printButton.textContent='พิมพ์ / PDF หน้าเดียว';printButton.dataset.paper='print-pages';
 $('.paper-context-actions').append(printButton);
 bind(printButton,'click',async()=>{
  if(composingScribble){say('รอให้แปลงลายมือเสร็จก่อนพิมพ์',true);return;}
  finishText();flushInk();
  const preview=window.open('','_blank');
  if(!preview){say('กรุณาอนุญาตหน้าต่างตัวอย่างก่อนพิมพ์',true);return;}
  preview.opener=null;
  const doc=preview.document;doc.documentElement.lang='th';doc.title=note.title;
  doc.body.textContent='กำลังเตรียมหน้ากระดาษ…';
  try{
   const printable=copy(unsaved||model),pages=printable.pages,assets=new Map();
   const ids=new Set(pages.flatMap(p=>p.objects.filter(o=>o.type==='image').map(o=>o.imageId)));
   for(const imageId of ids){
    const blob=await space.image(imageId);
    if(preview.closed)return;
    const url=preview.URL.createObjectURL(blob),img=new preview.Image();
    img.src=url;await img.decode();assets.set(imageId,url);
   }
   if(preview.closed)return;
   const font=document.querySelector('link[rel="stylesheet"][href*="fonts.googleapis.com/css2"]');
   if(font){const link=doc.createElement('link');link.rel='stylesheet';link.href=font.href;doc.head.append(link);}
   const css=doc.createElement('style'),pageCSS=doc.createElement('style');
   css.textContent='*{box-sizing:border-box}body{--print-margin:0mm;margin:0;background:#edf1f6;font-family:"Noto Sans Thai",sans-serif;color:#203050}svg{display:block;width:100%;height:100%}article{background:white;margin:12px auto;overflow:hidden;box-shadow:0 2px 15px #22335530}article.a4{width:210mm;height:297mm;padding:var(--print-margin)}article.single{width:min(calc(100% - 24px),1100px);height:auto}article.single svg{width:100%;height:auto}.print-actions{position:sticky;top:0;z-index:2;display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;padding:12px;background:#f8fbff;border-bottom:1px solid #c7d4e8}.print-actions button{padding:10px 22px;border:0;border-radius:9px;background:#2b50b9;color:white;font-size:14px;cursor:pointer}.print-actions label{font-size:13px;display:flex;align-items:center;gap:8px}.print-actions select{padding:7px;border-radius:8px;border:1px solid #c1cbe1}.print-info{flex-basis:100%;text-align:center;font-size:12px;color:#526079;margin:0}@media print{.print-actions{display:none!important}html,body{margin:0!important;padding:0!important;background:white;print-color-adjust:exact;-webkit-print-color-adjust:exact}article{margin:0;box-shadow:none}article.a4{break-after:page}article.a4:last-child{break-after:auto}article.single{break-after:auto;break-inside:avoid}article.single svg{width:100%;height:100%}}';
   doc.head.append(css,pageCSS);doc.body.replaceChildren();
   const actions=doc.createElement('div');actions.className='print-actions';
   const modeLabel=doc.createElement('label');modeLabel.textContent='รูปแบบ PDF';
   const mode=doc.createElement('select');mode.setAttribute('aria-label','รูปแบบ PDF');
   for(const [v,labelText] of [['single','หน้าเดียว · กระดาษต่อเนื่อง'],['a4','แยกหน้า A4']]){
    const option=doc.createElement('option');option.value=v;option.textContent=labelText;mode.append(option);
   }
   mode.value='single';modeLabel.append(mode);
   const label=doc.createElement('label');label.textContent='ระยะขอบกระดาษ';
   const marginSelect=doc.createElement('select');
   for(const [n,labelText] of [[0,'ชิดขอบ'],[5,'5 มม.'],[10,'10 มม.'],[15,'15 มม.']]){
    const option=doc.createElement('option');option.value=String(n);option.textContent=labelText;marginSelect.append(option);
   }
   label.append(marginSelect);
   const print=doc.createElement('button');print.textContent='พิมพ์ / บันทึก PDF';
   print.onclick=async()=>{print.disabled=true;try{await Promise.race([doc.fonts?.ready||Promise.resolve(),new Promise(resolve=>setTimeout(resolve,3000))]);if(!preview.closed)preview.print();}finally{print.disabled=false;}};
   const info=doc.createElement('p');info.className='print-info';
   actions.append(modeLabel,label,print,info);doc.body.append(actions);
   const pagesRoot=doc.createElement('main');doc.body.append(pagesRoot);
   function renderPrint(){
    const margin=Number(marginSelect.value);doc.body.style.setProperty('--print-margin',margin+'mm');
    pagesRoot.replaceChildren();
    if(mode.value==='single'){
     const r=singlePrintSheet(printable,assets,margin);
     pageCSS.textContent='@page{size:'+r.pageWidth+'px '+r.pageHeight+'px;margin:0}@media print{article.single{width:'+(r.pageWidth-.5)+'px;height:'+(r.pageHeight-.5)+'px}}';
     const article=doc.createElement('article');article.className='single';article.innerHTML=r.markup;pagesRoot.append(article);
     info.textContent='หน้าเดียว · '+Math.round(r.pageWidth*25.4/96)+' × '+Math.round(r.pageHeight*25.4/96)+' มม. · เลือกบันทึก PDF ปิดหัว/ท้ายกระดาษ · โปรแกรมพิมพ์ต้องรองรับขนาดกระดาษกำหนดเอง';
    }else{
     pageCSS.textContent='@page{size:A4 portrait;margin:0}';
     for(const markup of printableSheets(printable,assets)){
      const article=doc.createElement('article');article.className='a4';article.innerHTML=markup;pagesRoot.append(article);
     }
     info.textContent='A4 · '+pagesRoot.children.length+' หน้า';
    }
   }
   mode.onchange=marginSelect.onchange=renderPrint;renderPrint();
  }catch{if(!preview.closed)doc.body.textContent='เตรียมหน้ากระดาษไม่สำเร็จ กรุณาปิดหน้านี้แล้วลองพิมพ์อีกครั้ง';}
 });
 const palmToggle=$('#paper-palm-guard');
 const syncInputControls=()=>{
  $('#paper-finger').checked=finger;
  $('#paper-pencil-only').checked=!finger;
  palmToggle.checked=palmGuard;
 };
 syncInputControls();root.classList.toggle('paper-palm-guard-on',palmGuard);
 const page=()=>model.pages.find(p=>p.id===pageId)||model.pages[0];
 const continuous=()=>model.version===2;
 const canvasLimit=()=>continuous()?MAX_CANVAS_HEIGHT:PAGE_H;
 function ensureCanvasHeight(required,extra=PAGE_H){
  if(!continuous()||required<virtualHeight-180)return;
  const next=Math.min(MAX_CANVAS_HEIGHT,Math.ceil(Math.max(required+extra,PAGE_H)/PAGE_H)*PAGE_H);
  if(next>virtualHeight){virtualHeight=next;sizing();scheduleDraw();}
 }

 const livePaper=openPaperLive({space,id,svg,page,refresh:()=>{if(pendingRemote)refresh(space);},
  checkpoint:()=>!gesture&&!unsaved&&!loadingImages&&(!pendingEdits()||flushInk())});
 function syncLocalStatus(info=space.info()){
  root.classList.toggle('paper-has-draft',!!unsaved);
  root.classList.toggle('paper-ink-pending',!!pendingEdits());
  root.classList.toggle('paper-recovery-warning',!!(inkStorageFailed||info.recoveryCacheWarning));
  // An IndexedDB checkpoint acknowledgement releases the retained ink journal
  // without waiting for a cloud save or requiring a manual retry.
  if(inkStorageFailed&&!info.recoveryCacheWarning&&pendingEdits()&&!inkTimer&&!closed)scheduleInk();
  const state=paperSaveStatus(info,{draft:!!unsaved,pending:!!pendingEdits(),journalFailed:inkStorageFailed});
  for(const [el,label,phase] of [[$('.paper-local'),state.local,state.localPhase],[$('.paper-cloud'),state.cloud,state.cloudPhase]]){
   if(!el)continue;if(el.textContent!==label)el.textContent=label;if(el.dataset.phase!==phase)el.dataset.phase=phase;
   el.title=el.classList.contains('paper-cloud')?info.status:(info.recoveryCacheWarning||state.local);
  }
 }
 const say=(text,bad=false)=>{const el=$('#paper-hint');el.textContent=unsaved?(draftReason||'มีงานที่บันทึกไม่สำเร็จ')+' · กดบันทึกงานหรือสำรองงานค้าง':text;el.classList.toggle('error',bad||!!unsaved);syncLocalStatus();};
 const unsubscribeStatus=space.subscribeStatus?.(syncLocalStatus);
 const idle=paperIdle({active:()=>!!(gesture||editing||pointers.size||navigationTouches.size)});
 const cloudIdle=paperIdle({delay:300000,active:()=>!!(gesture||editing||pointers.size||navigationTouches.size||pendingEdits()||unsaved||loadingImages)});
 cloudIdle.touch();
 const releaseSyncGuard=space.setAutoSyncGuard?.(()=>cloudIdle.ready());
 function activity(){idle.touch();cloudIdle.touch();if(pendingEdits()&&!inkTimer)scheduleInk();}
 function scheduleInk(){clearTimeout(inkTimer);inkTimer=setTimeout(()=>{inkTimer=0;if(closed)return;if(!idle.ready()){scheduleInk();return;}flushInk();},PAPER_IDLE_MS);}
 function queueStroke(stroke){
  if(!ink.append(pageId,model.version,stroke))inkStorageFailed=true;
  space.mirrorJournal?.('ru-paper-ink:'+scope+':'+id+':'+stroke.id,JSON.stringify(ink.entries.at(-1)));
  // Commit only this SVG stroke; the settled sheet stays mounted.
  svg.querySelector('[data-live-ink]')?.remove();
  pendingInkLayer.insertAdjacentHTML('beforeend',objectSVG(stroke,images));
  $('[data-paper="undo"]').disabled=false;
  if(ink.entries.length===1||inkStorageFailed)say(inkStorageFailed?'เก็บลายมือในหน่วยความจำ · อย่าปิดจนกว่าจะบันทึกสำเร็จ':'เก็บลายมือในเครื่องแล้ว · ซิงก์เมื่อพัก');
  activity();livePaper.queueCheckpoint();
 }
 function flushInk(){
  clearTimeout(inkTimer);inkTimer=0;if(moveRecoveryBlocked){say(draftReason,true);return false;}if(!pendingEdits())return true;
  if(gesture)return false;
  const before=model;
  let next;
  try{
   next=appendQueuedInk(unsaved||model,ink.entries);
   if(next.version===2)for(const p of next.pages)p.height=Math.max(pageHeight(p),continuousContentHeight(p));
  }catch(err){draftReason=err.message;unsaved??=copy(model);draftBase??=copy(model);say(draftReason,true);return false;}
  if(!persist(next,false,[],true))return false;
  // Record individual strokes for undo, without serializing the whole page per stroke.
  try{for(const p of model.pages){const prior=before.pages.find(v=>v.id===p.id);if(prior&&!history.recordAppends(prior,p,before.pages.indexOf(prior)))history.clear();}}catch{history.clear();}
  // Do not erase the stroke journal if the workspace recovery cache failed.
  // It remains until an explicit successful online save, or the next checkpoint.
  if(space.info().recoveryCacheWarning){inkStorageFailed=true;pendingInkLayer.replaceChildren();say(space.info().localCheckpointPending?'กำลังเก็บสำรองในเครื่อง · ไม่เกี่ยวกับคลาวด์':'สำรองสมุดในเครื่องไม่สำเร็จ · กดซิงก์ตอนนี้หรือสำรองงาน',true);return false;}
  clearLocalEdits();inkStorageFailed=false;pendingInkLayer.replaceChildren();syncLocalStatus();
  $('[data-paper="undo"]').disabled=!history.canUndo;
  return true;
 }
 function clearLocalEdits(){for(const e of ink.entries)space.mirrorJournal?.('ru-paper-ink:'+scope+':'+id+':'+e.stroke.id,null);ink.clear();moves.clear();}
 function stageMove(g){
  if(unsaved||!g.preview)return false;
  const before=page(),edits=positionEdits(before.objects,g.preview);
  if(!edits)return false;if(!edits.length)return true;
  let after={...before,objects:g.preview};
  if(model.version===2)after.height=Math.max(pageHeight(before),continuousContentHeight(after));
  if(!moves.stage(before.id,edits))inkStorageFailed=true;
  model={...model,pages:model.pages.map(p=>p.id===before.id?after:p)};
  history.recordMove(before,after,model.pages.indexOf(after));
  if(cachedPage===before&&cachedImageVersion===imageVersion){
   const nextMarkup=objectMarkup(after.objects),changed=new Set(edits.map(e=>e.id));
   if(drawCache.patch(cachedContent,nextMarkup,after.objects.filter(o=>changed.has(o.id)).map(o=>({id:o.id,markup:inkMarkup(o)})))){cachedPage=after;cachedContent=nextMarkup;}
  }
  activity();say(inkStorageFailed?'มีงานในหน่วยความจำ · กดบันทึกก่อนปิด':'เก็บตำแหน่งในเครื่อง · ซิงก์เมื่อพัก');
  scheduleDraw();return true;
 }
 function setPalmGuard(value){
  palmGuard=!!value;palmToggle.checked=palmGuard;
  root.classList.toggle('paper-palm-guard-on',palmGuard);
  if(palmGuard){finger=false;pointers.clear();gesture=null;cancelSmartTimer();scheduleDraw();}
  syncInputControls();
  try{
   localStorage.setItem(palmKey,String(palmGuard));
   if(palmGuard)localStorage.setItem(fingerKey,'false');
  }catch{}
  say(palmGuard?'กันฝ่ามือแล้ว · ปากกาเขียน · นิ้วเลื่อน · สองนิ้วซูม':'ปิดกันฝ่ามือแล้ว · ใช้สองนิ้วซูมได้');
 }
 const selectIds=ids=>expandSelection(page().objects,ids);
 const currentNote=()=>space.notebook().notes.find(n=>n.id===id);
 const writable=()=>{const i=space.info();if(i.scope!==scope||!i.canEdit)throw Error('ยังเชื่อมต่อพื้นที่จดไม่ได้ กรุณารอหรือลองเชื่อมต่อใหม่');if(i.conflict)throw Error('ข้อมูลในเครื่องต่างจาก Cloud กดซิงก์ตอนนี้เพื่อตรวจสอบ หรือเปิดข้อมูลและการซิงก์');};
 function persist(next,record=true,attachments=[],inkOnly=false){
  cloudIdle.touch();
  let previous,before,oldPages,added,removed,after;
  const proposed=next;
  try{
   assertLinkedHeadings(model,next);
   writable();const live=currentNote();if(!live)throw Error('โน้ตถูกลบจากอีกเครื่อง');
   next=validatePaper(next);previous=model;before=page();oldPages=model.pages;
   added=next.pages.find(p=>!oldPages.some(old=>old.id===p.id));
   removed=oldPages.find(p=>!next.pages.some(now=>now.id===p.id));
   const current=live.paper&&live.paper!==committedRef?paperFor(live):storedBase,base=draftBase||storedBase;
   if(!samePaperValue(current,base))next=mergePaper(base,next,current);
   assertLinkedHeadings(live.paper,next);
   const oldBook=space.notebook(),target={...live,paper:next,updatedAt:new Date().toISOString()},book={...oldBook,notes:oldBook.notes.map(n=>n.id===id?target:n)};
   if(attachments.length){const existing=new Set((target.files||[]).map(f=>f.id));target.files=[...(target.files||[]),...attachments.filter(f=>!existing.has(f.id))];}
   // A render/history exception after commit must not become a false unsaved draft.
   const serialized=JSON.stringify(next);after=next.pages.find(p=>p.id===before.id);
   if(live.paper&&samePaperValue(current,next)&&!attachments.length)space.retryLocalCache?.();else space.saveNotebook(book,live);model=next;storedBase=next;committedRef=currentNote()?.paper;lastStored=serialized;unsaved=null;draftBase=null;draftReason='';try{localStorage.removeItem(draftKey);}catch{}
  }catch(err){
   draftBase??=copy(storedBase);unsaved=copy(proposed);draftReason=err.message||'บันทึกสมุดไม่สำเร็จ';
   try{localStorage.setItem(draftKey,JSON.stringify({paper:unsaved,base:draftBase,reason:draftReason}));}catch{}
   say(draftReason,true);return false;
  }
  try{
   if(previous.version!==next.version && record)history.record(previous,next,0,true);
   else if(record){if(added)history.record(null,added,next.pages.findIndex(p=>p.id===added.id));else if(removed)history.record(removed,null,oldPages.indexOf(removed));else if(after)history.record(before,after,oldPages.indexOf(before));}
   if(!model.pages.some(p=>p.id===pageId))pageId=model.pages[0].id;
   if(continuous())ensureCanvasHeight(pageHeight(page()),PAGE_H);
   // On an append-only checkpoint reuse the already settled SVG nodes.
   const now=page(),n=before.objects.length;
   if(inkOnly&&cachedPage===before&&cachedImageVersion===imageVersion&&now.id===before.id&&now.objects.length>=n&&samePaperValue(before,{...now,...(before.height===undefined?{}:{height:before.height}),objects:now.objects.slice(0,n)})){
    const markup=objectMarkup(now.objects.slice(n));
    if(drawCache.append(cachedContent,markup)){cachedContent+=markup;cachedPage=now;}
   }
   livePaper.queueCheckpoint();say('แก้ไขในเครื่องแล้ว · ซิงก์เมื่อพัก');draw();thumbs();return true;
  }catch(err){say('เก็บข้อมูลแล้ว แต่แสดงผลหรือประวัติผิดพลาด: '+err.message,true);scheduleDraw();return true;}
 }
 function change(fn,attachments=[]){
  if(unsaved){say(draftReason,true);return false;}
  if(pendingEdits()&&!flushInk())return false;
  const next=copy(model),p=next.pages.find(p=>p.id===pageId);
  fn(p,next);
  const prior=new Map(page().objects.map(o=>[o.id,o]));
  for(const o of p.objects){const old=prior.get(o.id);if(o.type==='text'&&old&&(!samePaperValue(o.text,old.text)||o.size!==old.size||o.bold!==old.bold||!samePaperValue(o.marks,old.marks))){const {w,h}=measureTextFrame(o,o.text,o.marks||[]);o.w=w;o.h=h;}}
  try{assertLinkedHeadings(model,next);}catch(err){say(err.message,true);draw();return false;}
  if(next.version===2){
   const actual=p.objects.reduce((max,o)=>Math.max(max,o.y+o.h),0);
   if(actual>MAX_CANVAS_HEIGHT)throw Error('กระดาษยาวถึงขีดจำกัดทางเทคนิคแล้ว กรุณาแยกเป็นสมุดใหม่');
   p.height=Math.max(pageHeight(p),continuousContentHeight(p));
  }
  return persist(next,true,attachments);
 }
 function scheduleDraw(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw();});}
 const markupCache=new WeakMap();
 const inkMarkup=o=>{const hit=markupCache.get(o);if(hit?.version===imageVersion)return hit.markup;const markup=objectSVG(o,images);markupCache.set(o,{version:imageVersion,markup});return markup;};
 const objectMarkup=objects=>objects.map(o=>'<g data-paper-item="'+esc(o.id)+'">'+inkMarkup(o)+'</g>').join('');
 function draw(){
  livePaper.redraw();
  // Keep the settled page and controls mounted while only the live ink changes.
  if(gesture?.kind==='stroke'){
   const writing=gesture;livePaper.preview(pageId,writing.id,()=>inkPreview(writing));
   let layer=svg.querySelector('[data-live-ink]');
   if(!layer){layer=document.createElementNS('http://www.w3.org/2000/svg','g');layer.setAttribute('data-live-ink','');layer.setAttribute('pointer-events','none');svg.append(layer);}
   if(!gesture.snap&&gesture.tool==='pen'&&['fine','marker'].includes(gesture.tip)){
    // Freeze completed chunks; only the last few samples change each frame.
    const g=gesture;
    if(g.liveLayer!==layer||g.liveSnap){
     layer.replaceChildren();g.liveLayer=layer;g.liveStart=0;g.liveTail=null;g.liveSnap=false;
    }
    layer.setAttribute('opacity',String(g.opacity??1));
    const renderChunk=(start,end)=>objectSVG(strokeObject(g.points.slice(start,end),{tool:g.tool,tip:g.tip,width:g.width,color:g.color,opacity:1}),images);
    g.liveTail?.remove();
    while(g.points.length-g.liveStart>65){
     layer.insertAdjacentHTML('beforeend',renderChunk(g.liveStart,g.liveStart+65));
     g.liveStart+=64;
    }
    layer.insertAdjacentHTML('beforeend',renderChunk(g.liveStart,g.points.length));
    g.liveTail=layer.lastElementChild;return;
   }
   gesture.liveSnap=true;layer.removeAttribute('opacity');
   layer.innerHTML=gesture.snap?objectSVG(gesture.snap,images):objectSVG(strokeObject(gesture.points,{tool:gesture.tool,color:gesture.color,width:gesture.width,...(gesture.tip?{tip:gesture.tip,opacity:gesture.opacity}:{})}),images);
   return;
  }
  if(!editing){selected=selectIds(selected);if(tool==='select'&&selected.size&&!['page','ruler'].includes(activePanel))activePanel='select';}
  const signature=[...selected].sort().join('|');
  if(signature!==lastSelectionSignature){lastSelectionSignature=signature;selectionScroll.scrollLeft=0;}
  const p=page();if(model.version===2&&cachedPage!==p){const end=p.objects.reduce((v,o)=>Math.max(v,o.x+o.w),0);virtualWidth=Math.min(PAGE_W*250,Math.max(virtualWidth,(Math.ceil(end/PAGE_W)+1)*PAGE_W));sizing();}if(model.version===2&&virtualHeight<Math.min(MAX_CANVAS_HEIGHT,pageHeight(p)+PAGE_H)){
   virtualHeight=Math.min(MAX_CANVAS_HEIGHT,pageHeight(p)+PAGE_H);sizing();
  }
  const renderHeight=model.version===2?virtualHeight:PAGE_H;
  if(cachedPage!==p||cachedImageVersion!==imageVersion){
   cachedContent=objectMarkup(p.objects);cachedPage=p;cachedImageVersion=imageVersion;
  }
  const backgroundKey=JSON.stringify([p.template,p.sections||[],renderHeight,canvasWidth()]);
  if(backgroundKey!==cachedBackgroundKey){
   cachedBackground=pageSVG({...p,objects:[]},images,'paper-lines',renderHeight,canvasWidth());cachedBackgroundKey=backgroundKey;
  }
  let content=cachedContent;
  if(editing&&scribbleActive){
   const preview={...editing.object,text:textarea.value,marks:editing.marks||[],links:editing.links||[],
    w:editing.paperWidth||editing.object.w,
    h:editing.paperHeight||editing.object.h};
   const objects=p.objects.some(o=>o.id===editing.id)
     ?p.objects.map(o=>o.id===editing.id?preview:o):[...p.objects,preview];
   content=objectMarkup(objects);
  }else if(editing)content=objectMarkup(p.objects.filter(o=>o.id!==editing.id));
  const visible=gesture?.preview||p.objects;
  const movingGroup=gesture?.kind==='move'&&gesture.groupDelta&&gesture.preview&&!editing;
  if(gesture?.preview&&!movingGroup)content=objectMarkup(visible);
  let decorations=gesture?.kind==='shape'&&gesture.object?objectSVG(gesture.object):'';
  const chosen=visible.filter(o=>selected.has(o.id)),box=bounds(chosen);
  const groupState=selectionGroupState(visible,selected);
  if(chosen.length>1&&chosen.length<=150&&!groupState.single)for(const o of chosen)decorations+=`<rect x="${o.x-2}" y="${o.y-2}" width="${o.w+4}" height="${o.h+4}" fill="none" stroke="#7590fc" stroke-width="1" pointer-events="none"/>`;
  const singleImage=selected.size===1&&visible.find(o=>selected.has(o.id)&&o.type==="image");
   const singleShape=selected.size===1&&visible.find(o=>selected.has(o.id)&&o.type==="shape");
   const singleTable=selected.size===1&&visible.find(o=>selected.has(o.id)&&o.type==='table');
  if(box&&!editing)decorations+=`<rect x="${box.x-6}" y="${box.y-6}" width="${box.w+12}" height="${box.h+12}" fill="none" stroke="#3155d9" stroke-width="2" stroke-dasharray="7 5"/>${singleImage||singleShape?imageHandles(box,scale):`<rect data-resize="true" x="${box.x+box.w-9}" y="${box.y+box.h-9}" width="18" height="18" rx="4" fill="#3155d9"/>`}`;
  if(showA4)decorations+=printBoundaryGuides(renderHeight,canvasWidth());
  decorations+=rulerSVG(ruler);
  if(gesture?.kind==='lasso')decorations+=`<path d="${gesture.points.map((p,i)=>(i?'L':'M')+p.x+' '+p.y).join(' ')}" fill="#3155d910" stroke="#3155d9" stroke-width="2" stroke-dasharray="6 4"/>`;
  drawCache.render(content,decorations,cachedBackground);
  if(movingGroup){drawCache.translate(selected,gesture.groupDelta);return;}
  tableUI.sync(!multiSelect&&['select','text'].includes(tool)&&!gesture&&singleTable);svg.dataset.tool=tool;root.dataset.paperTool=tool;
  updateContextToolBar();
  const continuous=model.version===2;
  root.dataset.paperContinuous=continuous?'true':'false';
  $('#paper-page-label').textContent=continuous?(showA4?'กระดาษอิสระ · แสดงกรอบ A4':'กระดาษอิสระ'):`หน้า ${model.pages.findIndex(p=>p.id===pageId)+1} / ${model.pages.length}`;
  for(const button of root.querySelectorAll('[data-paper="continuous"]')){
   button.hidden=continuous;
  }
  $('[data-paper="pages"]').hidden=continuous;
  for(const button of root.querySelectorAll('[data-paper="add-page"],[data-paper="duplicate-page"],[data-paper="delete-page"]'))button.hidden=continuous;
  $('#paper-template').value=p.template;
  $('[data-paper="multi"]').setAttribute('aria-pressed',String(multiSelect));
  $('#paper-shape-options').hidden=true;
  $('#paper-line-options').hidden=activePanel!=='shape';
  const rulerButton=$('[data-paper="ruler"]');
  $('#paper-ruler-angles').hidden=!ruler.active;
  rulerButton.setAttribute('aria-pressed',String(ruler.active));
  rulerButton.textContent=ruler.active?'📏 ปิดไม้บรรทัด':'📏 เปิดไม้บรรทัด';
  root.querySelectorAll('[data-paper]').forEach(b=>{
   if(['pen','highlight','eraser','text','shape','select','hand','line','arrow','straighten'].includes(b.dataset.paper))
    b.setAttribute('aria-pressed',String(['line','arrow'].includes(b.dataset.paper)
     ?tool==='shape'&&$('#paper-shape').value===b.dataset.paper:b.dataset.paper==='pen'?inkTool():tool===b.dataset.paper));
  });
  root.querySelectorAll('[data-paper-color]').forEach(b=>b.setAttribute('aria-pressed',String(color===b.dataset.paperColor)));
  root.querySelectorAll('button[data-pen-tip]').forEach(b=>b.setAttribute('aria-pressed',String(inkTool()&&b.dataset.penTip===tip)));
  const opacityPicker=$('#paper-ink-opacity');if(document.activeElement!==opacityPicker)opacityPicker.value=String(Math.round(inkOpacity*100));
  const inkPicker=$('#paper-ink-custom');if(document.activeElement!==inkPicker)inkPicker.value=color;
   root.querySelectorAll('[data-shape-pick]').forEach(b=>b.setAttribute('aria-pressed',
    String(b.dataset.shapePick===$('#paper-shape').value)));

  const currentIcon=root.querySelector('[data-shape-pick="'+$('#paper-shape').value+'"] svg');
  if(currentIcon&&shapeGallery.dataset.kind!==$('#paper-shape').value){
   shapeGallery.dataset.kind=$('#paper-shape').value;shapeGallery.replaceChildren(currentIcon.cloneNode(true));
  }
  $('[data-paper="undo"]').disabled=!history.canUndo&&!ink.entries.length; $('[data-paper="redo"]').disabled=!history.canRedo||!!ink.entries.length;
  const tools=$('#paper-selection-tools');tools.hidden=!selected.size||!!editing;$('[data-paper="object-paste"]').disabled=!clipboardHere();$('#paper-selected-count').textContent=groupState.single?'กลุ่ม · '+selected.size:selected.size; $('[data-paper="group"]').disabled=!groupState.canGroup;$('[data-paper="ungroup"]').disabled=!groupState.canUngroup;if(!tools.hidden)requestAnimationFrame(()=>{placeSelectedTools();updateSelectionScroll();});
   $('#paper-table-selection').hidden=!singleTable;
   if(singleTable){$('[data-paper="table-remove-row"]').disabled=singleTable.cells.length<=1;$('[data-paper="table-remove-col"]').disabled=singleTable.cells[0].length<=1;const palette=tableStyle(singleTable);root.querySelectorAll('[data-table-style]').forEach(input=>{if(document.activeElement!==input)input.value=palette[input.dataset.tableStyle];});}
   const globalPicker=$('#paper-global-text-color');
   if(document.activeElement!==globalPicker)globalPicker.value=editing?.object?.color||visible.find(o=>selected.has(o.id)&&o.type==='text')?.color||singleTable?.textColor||defaultTextColor;
   syncPaint();
   $('#paper-selected-text-paint').hidden=!visible.some(o=>selected.has(o.id)&&o.type==='text');fitTextButton.hidden=$('#paper-selected-text-paint').hidden;
   if(document.activeElement!==$('#paper-selected-text-color'))$('#paper-selected-text-color').value=globalPicker.value;
   syncTextBorder();syncQuickColors();
   const shapePanel=$('#paper-shape-selection');shapePanel.hidden=!singleShape;
   if(singleShape){$('#paper-selected-shape').value=singleShape.kind;$('#paper-selected-line-style').value=singleShape.dash||singleShape.lineStyle||'solid';const angleInput=$('#paper-shape-angle');if(document.activeElement!==angleInput)angleInput.value=String(shapeAngle(singleShape.angle));}
  const linkButton=$('[data-paper="image-link"]'),openLink=$('#paper-open-link');
  linkButton.hidden=!singleImage;linkButton.textContent=singleImage?.link?'แก้ลิงก์':'ใส่ลิงก์';
  openLink.hidden=!singleImage?.link;
  if(singleImage?.link)openLink.href=singleImage.link;else openLink.removeAttribute('href');
  $('[data-paper="crop"]').hidden=!singleImage;
  const texts=p.objects.filter(o=>selected.has(o.id)&&o.type==='text');$('[data-paper="bold"]').setAttribute('aria-pressed',String(!!texts.length&&texts.every(o=>o.bold)));$('[data-paper="edit-text"]').hidden=texts.length!==1;$('#paper-font-size').parentElement.hidden=!texts.length;$('[data-paper="bold"]').hidden=!texts.length;
  const alignGroup=$('#paper-align');
  const alignHost=editing?ribbon:selectionScroll;
  if(alignGroup.parentElement!==alignHost)alignHost.prepend(alignGroup);
  alignGroup.hidden=!editing&&!texts.length;
  if(!editing)for(const button of alignGroup.children)button.setAttribute('aria-pressed',String(texts.length>0&&texts.every(t=>(t.align||'left')===button.dataset.textAlign)));
  else textRibbonState();
  $('#paper-font-size').value=Math.round(texts[0]?.size||fontSize);
  $('#paper-default-text-size').value=fontSize;
  loadImages();
  updateCourseSections();
 }
 function thumbs(){
  if(model.version===2){$('#paper-page-list').replaceChildren();return;}
  if(!root.classList.contains('pages-open'))return;
  $('#paper-page-list').innerHTML=model.pages.map((p,i)=>{
   let thumb='';
   try{thumb=pageSVG(p,images,'thumb-'+p.id);}
   catch(err){thumb='<text x="20" y="80" font-size="26">รูปตัวอย่างไม่พร้อม</text>';}
   return `<button class="paper-thumb ${p.id===pageId?'active':''}" data-paper-page="${p.id}" aria-label="หน้า ${i+1}" aria-current="${p.id===pageId?'page':'false'}"><svg viewBox="0 0 ${PAGE_W} ${PAGE_H}" aria-hidden="true">${thumb}</svg><span>${i+1}</span></button>`;
  }).join('');
 }
 // Course notebook navigation is local view state only. The reference pane never mounts a second editor.
 let sectionBar=null,sectionSelect=null,reference=null,refSelect=null,refScroll=null,returnPoint=null,sectionSignature='',refSignature='';
 if(isCourseNotebook(note)){
  sectionBar=document.createElement('div');sectionBar.className='course-section-bar';
  sectionBar.innerHTML='<label>ครั้งเรียน <select aria-label="สารบัญครั้งเรียน"></select></label><button type="button" data-section-add>＋ ครั้งเรียน</button><button type="button" data-section-return disabled>กลับจุดจด</button><button type="button" data-section-compare aria-pressed="false">ดูครั้งก่อน</button>';
  $('.paper-workspace').before(sectionBar);sectionSelect=sectionBar.querySelector('select');
  reference=document.createElement('aside');reference.className='course-section-reference';reference.hidden=true;
  reference.innerHTML='<div class="course-reference-header"><strong>ทบทวน (อ่านอย่างเดียว)</strong><button type="button" aria-label="ปิดการทบทวน">×</button><select aria-label="เลือกครั้งเรียนที่ต้องการทบทวน"></select></div><div class="course-reference-scroll"></div>';
  $('.paper-workspace').prepend(reference);refSelect=reference.querySelector('select');refScroll=reference.querySelector('.course-reference-scroll');
  const savePosition=()=>({left:viewport.scrollLeft/scale,top:viewport.scrollTop/scale});
  function jumpToSection(sectionId){
   finishText();if(editing||unsaved||gesture)return say('กรุณาจบการแก้ไขหรือบันทึกงานก่อนเปลี่ยนตำแหน่ง',true);
   const o=sessionSections(model).find(o=>o.id===sectionId);if(!o)return;
   if(!returnPoint)returnPoint=savePosition();
   sectionBar.querySelector('[data-section-return]').disabled=false;
   viewport.scrollTop=Math.max(0,(o.y-24)*scale);viewport.scrollLeft=0;selected.clear();draw();
  }
  bind(sectionSelect,'change',()=>jumpToSection(sectionSelect.value));
  bind(sectionBar.querySelector('[data-section-return]'),'click',()=>{
   finishText();if(!returnPoint||editing||unsaved||gesture)return;
   viewport.scrollLeft=returnPoint.left*scale;viewport.scrollTop=returnPoint.top*scale;returnPoint=null;
   sectionBar.querySelector('[data-section-return]').disabled=true;
  });
  async function addSection(){
   try{
    finishText();if(!flushInk())throw Error('กรุณาบันทึกงานก่อนเพิ่มครั้งเรียน');writable();if(editing||unsaved||gesture)throw Error('กรุณาบันทึกงานก่อนเพิ่มครั้งเรียน');
    if(!continuous())throw Error('กรุณาเปลี่ยนกลับเป็นกระดาษต่อเนื่องก่อน');
    const max=Math.max(0,...sessionSections(model).map(o=>Number(o.text.match(/^ครั้งที่\s*(\d+)/)?.[1]||0)));
    const d=document.createElement('dialog');d.className='paper-sheet-dialog';
    d.innerHTML='<form method="dialog"><h2>เพิ่มครั้งเรียน</h2><label>ชื่อหัวข้อ<input required maxlength="160" name="label"></label><div class="paper-dialog-actions"><button value="save">เพิ่มต่อท้าย</button><button value="cancel" formnovalidate>ยกเลิก</button></div></form>';
    d.querySelector('input').value='ครั้งที่ '+(max+1);
    root.append(d);let label;
    try{await new Promise(resolve=>{d.onclose=resolve;d.showModal();});if(d.returnValue!=='save')return;label=d.querySelector('input').value;}finally{d.remove();}
    if(closed)return;writable();if(unsaved||editing||gesture)throw Error('สมุดเปลี่ยนแล้ว กรุณาลองใหม่');
    const live=currentNote();if(!live||live.paper&&!samePaperValue(paperFor(live),storedBase))throw Error('สมุดมีข้อมูลใหม่ กรุณาลองใหม่');
    const result=appendSession(model,label);
    if(persist(result.paper)){returnPoint=null;sectionBar.querySelector('[data-section-return]').disabled=true;const o=sessionSections(model).find(o=>o.id===result.sectionId);viewport.scrollTop=Math.max(0,(o.y-24)*scale);sectionSelect.value=o.id;say('เพิ่มครั้งเรียนแล้ว · เก็บในเครื่อง');}
   }catch(err){say(err.message,true);}
  }
  bind(sectionBar.querySelector('[data-section-add]'),'click',addSection);
  const compare=sectionBar.querySelector('[data-section-compare]');
  function toggleReference(open){
   reference.hidden=!open;compare.setAttribute('aria-pressed',String(open));refSignature='';
   const old=savePosition();sizing();viewport.scrollTop=old.top*scale;viewport.scrollLeft=old.left*scale;
   updateCourseSections();
  }
  bind(compare,'click',()=>toggleReference(reference.hidden));
  bind(reference.querySelector('button'),'click',()=>toggleReference(false));
  bind(refSelect,'change',()=>{refSignature='';refScroll.scrollTop=0;updateCourseSections();});
 }
 function updateCourseSections(){
  if(!sectionBar)return;
  const sections=sessionSections(model),active=continuous();
  sectionBar.querySelector('[data-section-add]').disabled=!active;
  sectionBar.querySelector('[data-section-compare]').disabled=!active||!sections.length;
  const signature=JSON.stringify(sections.map(o=>[o.id,o.text,o.y]));
  if(signature!==sectionSignature){
   sectionSignature=signature;
   for(const select of [sectionSelect,refSelect]){
    const prev=select.value;select.replaceChildren(new Option(select===sectionSelect?'ไปยังครั้งเรียน…':'เลือกครั้งเรียน…',''),...sections.map(o=>new Option(o.text,o.id)));
    select.value=sections.some(o=>o.id===prev)?prev:(select===refSelect?sections[0]?.id||'':'');
   }
  }
  if(reference.hidden)return;
  const section=sections.find(o=>o.id===refSelect.value);
  if(!section){refScroll.textContent='ยังไม่มีหัวข้อครั้งเรียน';return;}
  const index=sections.indexOf(section),start=Math.max(0,section.y-16);
  const end=sections[index+1]?.y??Math.max(section.y+section.h+48,contentBottom(page().objects)+32);
  const height=Math.max(120,end-start),objects=page().objects.filter(o=>o.y+o.h>=start&&o.y<end);
  const width=Math.max(PAGE_W,...objects.map(o=>o.x+o.w+16));
  const nextSignature=JSON.stringify([section.id,start,height,width,objects,imageVersion]);
  if(nextSignature===refSignature)return;
  refSignature=nextSignature;
  refScroll.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="ตัวอย่างครั้งเรียน" viewBox="0 '+start+' '+width+' '+height+'" style="width:100%;height:auto;display:block;background:white">'+objects.map(o=>objectSVG(o,images,false)).join('')+'</svg>';
 }
 const missingImages=new Set(),retryImages=document.createElement('button');
 retryImages.type='button';retryImages.hidden=true;retryImages.textContent='โหลดรูปอีกครั้ง';
 $('#paper-hint').after(retryImages);
 bind(retryImages,'click',()=>{missingImages.clear();retryImages.hidden=true;loadImages();});
 function loadImages(){
  const objects=root.classList.contains('pages-open')?model.pages.flatMap(p=>p.objects):page().objects;
  for(const o of objects){if(o.type!=='image'||images.has(o.imageId)||loading.has(o.imageId)||missingImages.has(o.imageId))continue;loading.add(o.imageId);
   space.image(o.imageId).then(blob=>{if(closed)return;images.set(o.imageId,URL.createObjectURL(blob));imageVersion++;scheduleDraw();thumbs();}).catch(()=>{if(!closed){missingImages.add(o.imageId);retryImages.hidden=false;say('โหลดรูปไม่สำเร็จ',true);}}).finally(()=>loading.delete(o.imageId));
  }
 }
 function sizing(){
  const horizontalInset=window.matchMedia('(max-width:600px)').matches?18:48;
  fit=Math.min(1,Math.max(.2,(viewport.clientWidth-horizontalInset)/PAGE_W));scale=fit*zoom;
  const h=model.version===2?virtualHeight:PAGE_H;
  sheet.style.width=svg.style.width=canvasWidth()+'px';wrap.style.width=canvasWidth()*scale+'px';wrap.style.height=h*scale+'px';
  sheet.style.height=h+'px';svg.style.height=h+'px';
  svg.setAttribute('viewBox','0 0 '+canvasWidth()+' '+h);
  sheet.style.transform=`scale(${scale})`;
  $('#paper-zoom').textContent=Math.round(zoom*100)+'%';
 }
 function zoomAt(next,cx=viewport.clientWidth/2,cy=viewport.clientHeight/2){const old=scale,x=(viewport.scrollLeft+cx)/old,y=(viewport.scrollTop+cy)/old;zoom=Math.min(4,Math.max(.5,next));sizing();viewport.scrollLeft=x*scale-cx;viewport.scrollTop=y*scale-cy;}
 function point(e,r=svg.getBoundingClientRect()){
  const h=model.version===2?virtualHeight:PAGE_H;
  return {x:Math.max(0,Math.min(canvasWidth(),(e.clientX-r.left)/Math.max(1,r.width)*canvasWidth())),
   y:Math.max(0,Math.min(h,(e.clientY-r.top)/Math.max(1,r.height)*h))};
 }
 function extendVisibleCanvas(){
  if(closed||model.version!==2)return;
  if(virtualWidth<PAGE_W*250&&(viewport.scrollLeft+viewport.clientWidth)/scale>virtualWidth-PAGE_W*.3){virtualWidth+=PAGE_W;sizing();scheduleDraw();}
  if(virtualHeight>=MAX_CANVAS_HEIGHT)return;
  // Blank space is virtual: browsing down never writes a new page to
  // Supabase. Only ink/text actually placed below gets persisted.
  const nearBottom=(viewport.scrollTop+viewport.clientHeight)/Math.max(scale,.01)>=virtualHeight-PAGE_H*.45;
  if(!nearBottom)return;
  virtualHeight=Math.min(MAX_CANVAS_HEIGHT,virtualHeight+PAGE_H);
  sizing();scheduleDraw();
 }
 bind(viewport,'scroll',()=>{activity();extendVisibleCanvas();},{passive:true});
 function syncPenWidthControls(){
  const highlight=tool==='highlight',value=highlight?highlighterSize:width,settings=inkTool()?PEN_TIPS[tip]:PEN_TIPS.fine,wide=settings.max===40;
  const slider=$('#paper-width'),preview=$('#paper-pen-preview');
  slider.max=String(settings.max);
  slider.value=String(value);
  slider.setAttribute('aria-label',highlight?'ปรับความหนาไฮไลท์':'ปรับความหนาปากกา');
  $('#paper-width-value').textContent=String(value);
  $('#paper-width-mobile-value').textContent=String(value);
  $('#paper-size-label').textContent='ความหนา'+settings.label+' (1–'+settings.max+') · เลือกขนาดหรือเลื่อนแถบ';
  const toggle=$('[data-paper-size-toggle]');toggle.title='ปรับความหนา'+settings.label;
  const presets=settings.presets;
  root.querySelectorAll('[data-paper-width]').forEach((button,index)=>{
   const size=presets[index];button.dataset.paperWidth=String(size);
   button.setAttribute('aria-label',(highlight?'ไฮไลท์':'ปากกา')+' ขนาด '+size);
   button.title=(highlight?'ไฮไลท์':'ปากกา')+' ขนาด '+size;
   button.setAttribute('aria-pressed',String(size===value));
   const dot=button.querySelector('span');
   if(dot){dot.style.width=Math.max(3,Math.min(20,highlight?size*.5:size+2))+'px';dot.style.height=Math.max(3,Math.min(20,highlight?size*.5:size+2))+'px';dot.style.borderRadius=highlight?'3px':'50%';}
  });
  preview.style.width=highlight?'22px':value+'px';
  preview.style.height=(highlight?Math.max(3,Math.min(20,value*.5)):value)+'px';
  preview.style.borderRadius=highlight?'3px':'50%';
  preview.style.background=color;
  preview.style.opacity=String(inkTool()?inkOpacity:1);
 }
 function updatePenWidth(value){
  if(tool==='highlight'){
   highlighterSize=highlightWidth(value,highlighterSize);
   try{localStorage.setItem(highlightKey,String(highlighterSize));}catch{}
  }else{
   width=inkTool()&&PEN_TIPS[tip].max===40?highlightWidth(value,width):penWidth(value,width);
   if(!inkTool()||tip==='fine')try{localStorage.setItem(widthKey,String(width));}catch{}
  }
  rememberTip();syncPenWidthControls();
 }
 function setPagesOpen(value){
  root.classList.toggle('pages-open',!!value);
  if(value)try{thumbs();loadImages();}catch(err){say('เปิดรายการหน้าแล้ว แต่รูปตัวอย่างบางหน้าไม่พร้อม: '+err.message,true);}
  const toggle=$('[data-paper="pages"]');toggle.setAttribute('aria-expanded',String(!!value));
  toggle.setAttribute('aria-label',value?'ซ่อนรายการหน้ากระดาษ':'แสดงรายการหน้ากระดาษ');
  toggle.textContent=value?'▤ ซ่อนหน้า':'▤ หน้า';
  try{localStorage.setItem(pagesKey,value?'1':'0');}catch{}
  sizing();
 }
 function closePenSizePicker(){
  const picker=$('.paper-pen-sizes'),toggle=$('[data-paper-size-toggle]');
  picker?.classList.remove('is-open');
  if(toggle)toggle.setAttribute('aria-expanded','false');
 }
 function closeExtraTools(){const menu=$('#paper-toolbar-more');if(menu)menu.open=false;}
 function setShapesOpen(open){
  const panel=$('#paper-shapes-popup');panel.hidden=!open;
  if(open){
   const anchor=$('[data-paper="shape"]').getBoundingClientRect();
   panel.style.left=Math.max(8,Math.min(anchor.left,window.innerWidth-360))+'px';
   panel.style.top=Math.max(8,Math.min(anchor.bottom+6,window.innerHeight-250))+'px';
  }
 }
 function setTool(next,chosenTip){
  rememberTip();
  cancelSmartTimer();closePenSizePicker();closeEraserMenu();finishText();pointers.clear();gesture=null;stopEdgeScroll();
  if(!['pen','highlight','straighten','hand','select'].includes(next))flushInk();
  activePanel=['line','arrow','branch3'].includes(next)?'shape':next;
  if(next==='line'||next==='arrow'||next==='branch3'){
   $('#paper-shape').value=next;tool='shape';
  }else tool=next;
  if(inkTool())loadTip(next==='highlight'?'chisel':validTip(chosenTip)&&chosenTip!=='chisel'?chosenTip:lastPenTip);
  else if(['shape','straighten'].includes(tool))width=penWidth(width,tipSettings('fine',tipPrefs.fine).width);
  closeExtraTools();setShapesOpen(false);
  if(typeof collapsePhoneMore==='function'&&phoneQuickTools.has(tool))collapsePhoneMore();
  if(next!=='select')multiSelect=false;
  if(!['select','text'].includes(tool))selected.clear();
  syncPenWidthControls();showTextRibbon();
  say(({shape:'เลือกชนิดรูปทรงจากไอคอน แล้วลากบนกระดาษ',
   straighten:'วาดรูปทรงหรือผังกิ่งก้าน แล้วยกปากกาเพื่อจัดเส้น',
   pen:'ใช้ปากกาเขียน · เปิดนิ้วเขียนหากต้องการ',
   bucket:'แตะพื้นที่ปิดจากเส้นเดียวหรือหลายเส้น · ลากนิ้วเพื่อเลื่อน',highlight:'ลากเพื่อไฮไลต์',eraser:'ลากผ่านเส้นเพื่อลบทั้งเส้น',
   select:'คลิกเพื่อเลือก · ดับเบิลคลิกข้อความเพื่อแก้ทันที',
   text:'คลิกข้อความเดิมเพื่อแก้ · คลิกพื้นที่ว่างเพื่อสร้างใหม่',
   hand:'ลากเพื่อเลื่อน · สองนิ้วเพื่อซูมเมื่อปิดกันฝ่ามือ'})[tool]);draw();
 }
 const textMeasure=document.createElement('span');
 Object.assign(textMeasure.style,{position:'absolute',visibility:'hidden',pointerEvents:'none',whiteSpace:'pre',width:'max-content',maxWidth:'none',left:'0',top:'0'});
 const measureClip=document.createElement('div');
 Object.assign(measureClip.style,{position:'absolute',width:'0',height:'0',overflow:'hidden'});
 measureClip.append(textMeasure);sheet.append(measureClip);
 const ribbon=$('#paper-text-ribbon'),wordMenu=$('#paper-word-menu'),rich=document.createElement('div');
 const selectionTools=$('#paper-selection-tools');
 const selectionGrip=selectionTools.querySelector('.paper-selection-drag');
 const fitTextButton=document.createElement('button');fitTextButton.type='button';fitTextButton.textContent='พอดีข้อความ';fitTextButton.dataset.paper='fit-text';selectionTools.append(fitTextButton);
 const selectionScroll=document.createElement('div');selectionScroll.className='paper-selection-scroll';
 selectionScroll.setAttribute('aria-label','เครื่องมือวัตถุ · เลื่อนซ้ายขวา');selectionScroll.setAttribute('role','group');
 for(const node of [...selectionTools.children])if(node!==selectionGrip)selectionScroll.append(node);
 const selectionArrow=(direction)=>{
  const b=document.createElement('button');b.type='button';b.className='paper-selection-arrow';
  b.textContent=direction<0?'‹':'›';b.setAttribute('aria-label',direction<0?'เลื่อนเครื่องมือไปทางซ้าย':'เลื่อนเครื่องมือไปทางขวา');
  b.title=b.getAttribute('aria-label');bind(b,'click',()=>selectionScroll.scrollBy({left:direction*Math.max(150,selectionScroll.clientWidth*.7),behavior:'smooth'}));return b;
 };
 const selectionPrev=selectionArrow(-1),selectionNext=selectionArrow(1);
 selectionTools.append(selectionPrev,selectionScroll,selectionNext);
 function updateSelectionScroll(){
  const max=Math.max(0,selectionScroll.scrollWidth-selectionScroll.clientWidth);
  selectionPrev.disabled=selectionScroll.scrollLeft<=2;selectionNext.disabled=selectionScroll.scrollLeft>=max-2;
 }
 bind(selectionScroll,'scroll',updateSelectionScroll);
 bind(selectionScroll,'wheel',e=>{
  if(!e.ctrlKey&&!e.metaKey&&Math.abs(e.deltaY)>Math.abs(e.deltaX)&&selectionScroll.scrollWidth>selectionScroll.clientWidth){
   e.preventDefault();selectionScroll.scrollLeft+=e.deltaY*(e.deltaMode===1?16:1);
  }
 },{passive:false});
 const selectionResize=new ResizeObserver(updateSelectionScroll);selectionResize.observe(selectionScroll);
 const selectedDesktop=window.matchMedia('(min-width:901px) and (pointer:fine)');
 const selectedPositionKey='ru-paper-object-toolbar-xy-v1';
 let selectionPosition=null,selectionDrag=null;
 try{
  const old=JSON.parse(localStorage.getItem(selectedPositionKey)||'null');
  if(old&&Number.isFinite(old.x)&&Number.isFinite(old.y))selectionPosition={x:old.x,y:old.y};
 }catch{}
 function placeSelectedTools(){
  if(!selectedDesktop.matches||selectionTools.hidden||!selectionTools.isConnected)return;
  const rect=selectionTools.getBoundingClientRect();
  const point=selectionPosition||{x:(window.innerWidth-rect.width)/2,y:window.innerHeight-rect.height-90};
  const x=Math.max(8,Math.min(point.x,window.innerWidth-rect.width-8));
  const y=Math.max(8,Math.min(point.y,window.innerHeight-rect.height-8));
  selectionTools.style.setProperty('--paper-selection-x',x+'px');
  selectionTools.style.setProperty('--paper-selection-y',y+'px');
 }
 bind(selectionGrip,'pointerdown',e=>{
  if(!selectedDesktop.matches||e.button!==0)return;
  e.preventDefault();
  const rect=selectionTools.getBoundingClientRect();
  selectionDrag={id:e.pointerId,x:e.clientX,y:e.clientY,left:rect.left,top:rect.top};
  selectionGrip.setPointerCapture(e.pointerId);
 });
 bind(selectionGrip,'pointermove',e=>{
  if(!selectionDrag||selectionDrag.id!==e.pointerId)return;
  e.preventDefault();
  selectionPosition={x:selectionDrag.left+e.clientX-selectionDrag.x,y:selectionDrag.top+e.clientY-selectionDrag.y};
  placeSelectedTools();
 });
 const finishSelectionDrag=e=>{
  if(selectionDrag?.id!==e.pointerId)return;
  selectionDrag=null;
  const rect=selectionTools.getBoundingClientRect();
  selectionPosition={x:rect.left,y:rect.top};
  try{localStorage.setItem(selectedPositionKey,JSON.stringify(selectionPosition));}catch{}
 };
 bind(selectionGrip,'pointerup',finishSelectionDrag);
 bind(selectionGrip,'pointercancel',finishSelectionDrag);
 bind(window,'resize',placeSelectedTools);
 bind(selectedDesktop,'change',placeSelectedTools);
 // Restore one familiar tool row. Move drawing colors out of the advanced
 // dropdown so pen/highlighter colors cannot be hidden by a clipped menu.
 const eraserMenu=$('#paper-eraser-menu');
 const eraserButton=$('[data-paper="eraser"]');
 eraserButton.setAttribute('aria-haspopup','true');
 eraserButton.setAttribute('aria-expanded','false');
 eraserButton.setAttribute('aria-controls','paper-eraser-menu');
 function closeEraserMenu(){eraserMenu.hidden=true;eraserButton.setAttribute('aria-expanded','false');}
 function toggleEraserMenu(){
  if(!eraserMenu.hidden){closeEraserMenu();return;}
  eraserMenu.hidden=false;
  const anchor=eraserButton.getBoundingClientRect(),parent=$('.paper-toolbar').getBoundingClientRect();
  eraserMenu.style.left=Math.max(6,Math.min(anchor.left-parent.left,parent.width-eraserMenu.offsetWidth-6))+'px';
  eraserButton.setAttribute('aria-expanded','true');
  for(const b of eraserMenu.querySelectorAll('[data-eraser-kind]'))
   b.setAttribute('aria-pressed',String(b.dataset.eraserKind===eraserKind));
 }
 const mainTools=$('.paper-toolset');
 // A compact phone tool dock: five common tools are always visible.
 // Less frequent tools can be expanded in place without duplicating buttons
 // or changing their event handlers, notebook data, or desktop/tablet UI.
 const phoneMore=document.createElement('button');
 phoneMore.type='button';phoneMore.className='paper-mobile-more';
 phoneMore.id='paper-mobile-more';phoneMore.setAttribute('aria-expanded','false');
 phoneMore.setAttribute('aria-label','แสดงเครื่องมือเพิ่มเติม');
 phoneMore.innerHTML='<span aria-hidden="true">⊞</span><small>เพิ่มเติม</small>';
 mainTools.append(phoneMore);
 const captureButton=document.createElement('button');
 captureButton.type='button';
 captureButton.innerHTML='<span aria-hidden="true">▣</span><small>แคปหน้าจอ</small>';
 captureButton.setAttribute('aria-label','แคปหน้าจอแล้วแทรกในสมุด');
 $('[data-paper="image"]').after(captureButton);
 const captureHelp=document.createElement('dialog');
 captureHelp.style.cssText='width:min(360px,90vw);padding:20px;border:1px solid #dce2ec;border-radius:16px;color:#203050';
 captureHelp.setAttribute('aria-label','นำภาพหน้าจอเข้าโน้ต');
 captureHelp.innerHTML='<strong>นำภาพหน้าจอเข้าโน้ต</strong><p></p><a href="#account">เปิดข้อมูลและการซิงก์</a> <button type="button">เลือกรูปหน้าจอ</button> <button type="button">ปิด</button>';
 root.append(captureHelp);
 const [chooseCapture,closeCapture]=captureHelp.querySelectorAll('button');
 bind(closeCapture,'click',()=>captureHelp.close());
 bind(chooseCapture,'click',()=>{captureHelp.close();chooseImageFile();});
 function explainCapture(conflict){
  captureHelp.querySelector('p').textContent=conflict?'สมุดมีข้อมูลสองฉบับ จึงยังเพิ่มรูปไม่ได้ เปิดข้อมูลและการซิงก์เพื่อตรวจฉบับที่จะเก็บ แล้วกลับมาเพิ่มรูปอีกครั้ง':'บน iPhone ที่มี Face ID ให้กดปุ่มด้านข้างและเพิ่มเสียงพร้อมกัน บันทึกภาพไปที่รูปภาพ แล้วกด “เลือกรูปหน้าจอ” หากใช้เครื่องอื่น ให้แคปด้วยปุ่มของเครื่องก่อน';
  captureHelp.querySelector('a').hidden=!conflict;
  chooseCapture.hidden=conflict;
  captureHelp.showModal();
 }
 bind(captureButton,'click',async()=>{
  if(space.info().conflict){explainCapture(true);return;}
  if(!navigator.mediaDevices?.getDisplayMedia){
   explainCapture(false);
   return;
  }
  captureButton.disabled=true;
  let stream;
  const video=document.createElement('video');
  video.muted=true;
  video.playsInline=true;
  const targetPage=pageId;
  try{
   writable();
   stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
   video.srcObject=stream;
   await video.play();
   if(closed||pageId!==targetPage)return;
   const canvas=document.createElement('canvas');
   const ratio=Math.min(1,1920/Math.max(video.videoWidth,video.videoHeight));
   canvas.width=Math.round(video.videoWidth*ratio);
   canvas.height=Math.round(video.videoHeight*ratio);
   canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
   stream.getTracks().forEach(track=>track.stop());
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
   if(!blob)throw Error('สร้างภาพหน้าจอไม่ได้ กรุณาลองอีกครั้ง');
   if(!closed&&pageId===targetPage)await insertImages([new File([blob],'ภาพหน้าจอ.png',{type:blob.type})]);
  }catch(error){
   if(!closed&&['NotSupportedError','TypeError'].includes(error.name)){explainCapture(false);return;}
   if(!closed)say(error.name==='NotAllowedError'?'ยังไม่ได้แชร์หน้าจอ · เลือกปุ่มรูปเพื่อนำเข้าภาพที่แคปไว้ได้':error.message,true);
  }finally{
   stream?.getTracks().forEach(track=>track.stop());
   video.srcObject=null;
   captureButton.disabled=false;
  }
 });
 const phoneQuickTools=new Set(['select','hand','pen','text','eraser','multi']);
 bind(phoneMore,'click',()=>{
  const expanded=root.classList.toggle('paper-mobile-tools-expanded');
  phoneMore.setAttribute('aria-expanded',String(expanded));
  phoneMore.setAttribute('aria-label',expanded?'ซ่อนเครื่องมือเพิ่มเติม':'แสดงเครื่องมือเพิ่มเติม');
  const label=phoneMore.querySelector('small');
  if(label)label.textContent=expanded?'ย่อเมนู':'เพิ่มเติม';
 });
 function collapsePhoneMore(){
  root.classList.remove('paper-mobile-tools-expanded');
  phoneMore.setAttribute('aria-expanded','false');
  phoneMore.setAttribute('aria-label','แสดงเครื่องมือเพิ่มเติม');
  phoneMore.querySelector('small').textContent='เพิ่มเติม';
 }
 // Use a contextual settings strip, not a nested options popup. Keep the
 // actual controls and IDs intact so their existing event bindings survive.
 const contextWrap=document.createElement('div');
 contextWrap.className='paper-context-wrap';contextWrap.hidden=true;
 const contextBar=document.createElement('div');
 contextBar.className='paper-context-controls';contextBar.setAttribute('role','toolbar');
 contextBar.setAttribute('aria-label','การตั้งค่าของเครื่องมือที่เลือก');
 contextWrap.append(contextBar);
 // Keep the writing device and palm-protection choices visible beside the
 // drawing tools instead of burying them inside a horizontally scrolled menu.
 const inputStrip=document.createElement('div');
 inputStrip.id='paper-input-strip';inputStrip.className='paper-input-strip';
 inputStrip.setAttribute('role','group');inputStrip.setAttribute('aria-label','วิธีเขียนและป้องกันฝ่ามือ');
 inputStrip.hidden=true;
 inputStrip.append($('.paper-input-switch'),$('.paper-palm-guard'),$('.paper-geometry-check'));
 root.querySelector('.paper-toolbar').after(inputStrip,contextWrap);
 let activePanel=tool;
 let bucketColor='#7aa7ff',bucketOpacity=1,bucketClear=false,bucketRequest=0;
 const settingsRow=(name,label)=>{const node=document.createElement('div');node.className='paper-context-section paper-context-'+name;node.hidden=true;node.setAttribute('aria-label',label);contextBar.append(node);return node;};
 const inkOptions=settingsRow('ink','สีและความหนาเส้น');
 const shapeOptions=settingsRow('shape','การเลือกและปรับรูปทรง');
 const textOptions=settingsRow('text','การพิมพ์ข้อความ');
 const pageOptions=settingsRow('page','แบบหน้ากระดาษ');
 const selectOptions=settingsRow('select','การเลือกวัตถุ');
 const rulerOptions=settingsRow('ruler','องศาไม้บรรทัด');
 const bucketOptions=settingsRow('bucket','เติมสีพื้นที่ปิด');
 bucketOptions.innerHTML='<span>เติมสี</span><label>สี <input id="paper-bucket-color" type="color" value="#7aa7ff" aria-label="สีพื้น"></label><label>ทึบ <input id="paper-bucket-opacity" type="number" min="0" max="100" step="5" value="100" aria-label="ความทึบสีพื้น">%</label><button type="button" id="paper-bucket-clear" aria-pressed="false">ล้างสีพื้น</button>';
 bind($('#paper-bucket-color'),'change',e=>{bucketColor=e.target.value;bucketClear=false;$('#paper-bucket-clear').setAttribute('aria-pressed','false');});
 bind($('#paper-bucket-opacity'),'change',e=>{bucketOpacity=Math.max(0,Math.min(100,Number(e.target.value)||0))/100;e.target.value=String(bucketOpacity*100);});
 bind($('#paper-bucket-clear'),'click',e=>{bucketClear=!bucketClear;e.currentTarget.setAttribute('aria-pressed',String(bucketClear));});
 const mainSettings=document.createElement('button');
 mainSettings.type='button';mainSettings.dataset.paper='page-settings';
 mainSettings.textContent='เลือกกระดาษ';mainSettings.className='paper-main-settings-button';
 mainTools.append($('[data-paper="ruler"]'));
 const shortcuts=document.createElement('div');
 shortcuts.className='paper-menu-shortcuts';
 $('.paper-save').before(shortcuts);
 shortcuts.append(mainSettings,$('[data-paper="course-materials"]'));
 refreshCourseButton();
 inkOptions.hidden=false;
 shapeOptions.append($('#paper-shape-options'),$('#paper-line-options'));
 const shapeGallery=document.createElement('button');shapeGallery.type='button';shapeGallery.dataset.openShapes='context';
 shapeGallery.setAttribute('aria-label','เลือกรูปทรง');shapeGallery.title='เลือกรูปทรง';shapeOptions.prepend(shapeGallery);
 textOptions.append($('.paper-default-text-size'),$('.paper-global-ink'),$('[data-paper="scribble-text"]'));
 const boldPreset=document.createElement('button');
 boldPreset.type='button';boldPreset.textContent='B';boldPreset.style.fontWeight='700';
 boldPreset.setAttribute('aria-label','พิมพ์กล่องใหม่เป็นตัวหนา');boldPreset.setAttribute('aria-pressed',String(bold));
 textOptions.prepend(boldPreset);
 bind(boldPreset,'click',()=>{bold=!bold;boldPreset.setAttribute('aria-pressed',String(bold));});
 let showA4=false;
 try{showA4=localStorage.getItem('ru-paper-a4-guides')==='true';}catch{}
 const a4Toggle=document.createElement('button');a4Toggle.type='button';
 a4Toggle.textContent='กรอบ A4';a4Toggle.setAttribute('aria-pressed',String(showA4));
 a4Toggle.title='เปิดหรือปิดกรอบกระดาษ A4 สำหรับจัดพิมพ์';mainTools.append(a4Toggle);
 bind(a4Toggle,'click',()=>{showA4=!showA4;a4Toggle.setAttribute('aria-pressed',String(showA4));try{localStorage.setItem('ru-paper-a4-guides',String(showA4));}catch{}draw();});
 const modeLabel=document.createElement('label');
 modeLabel.innerHTML='รูปแบบ <select id="paper-mode-choice"><option value="2">กระดาษต่อเนื่อง</option><option value="1">กระดาษปกติ (A4)</option></select>';
 pageOptions.append(modeLabel,$('.paper-template-tool'));
 const modeSelect=modeLabel.querySelector('select');
 bind(modeSelect,'change',()=>{
  try{
   if(editing)finishText(true);
   const next=modeSelect.value==='1'?toPagedPaper(unsaved||model):toContinuousPaper(unsaved||model);
   if(persist(next)){
    pageId=next.pages[0].id;selected.clear();viewport.scrollTop=0;viewport.scrollLeft=0;
    virtualHeight=next.version===2?Math.min(MAX_CANVAS_HEIGHT,pageHeight(next.pages[0])+PAGE_H):PAGE_H;
    sizing();draw();thumbs();
   }
  }catch(error){say(error.message,true);}
  modeSelect.value=String(model.version);
 });
 selectOptions.append($('[data-paper="select-all"]'));
 const pasteEmpty=document.createElement('button');pasteEmpty.id='paper-paste-empty';pasteEmpty.type='button';pasteEmpty.textContent='วางวัตถุ';pasteEmpty.title='Ctrl+V';selectOptions.append(pasteEmpty);bind(pasteEmpty,'click',()=>clipboardCommand('paste'));
 const multiButton=$('[data-paper="multi"]');multiButton.innerHTML='<span aria-hidden="true">▣</span><small>เลือกหลายชิ้น</small>';mainTools.insertBefore(multiButton,phoneMore);
 const stack=document.createElement('select');stack.setAttribute('aria-label','เลือกเลเยอร์วัตถุ');selectOptions.append(stack);
 let stackKey='';
 bind(stack,'change',()=>{selected=new Set(stack.value?[stack.value]:[]);draw();});
 const chosenShapes=()=>page().objects.filter(o=>selected.has(o.id)&&o.type==='shape');
 const strokeColorInput=$('#paper-selected-stroke-color'),strokeWidthInput=$('#paper-selected-stroke-width'),fillColorInput=$('#paper-selected-fill-color'),opacityInput=$('#paper-selected-opacity');
 const selectedInk=()=>page().objects.filter(o=>selected.has(o.id)&&['shape','stroke'].includes(o.type));
 const applySelectedPaint=(key,value)=>{
  if(!selected.size)return;
  change(p=>p.objects.forEach(o=>{
   if(!selected.has(o.id))return;
   if(key==='color'||key==='width'){if(['shape','stroke'].includes(o.type))o[key]=value;}
   else if(o.type==='shape'&&(key!=='fill'||!isJoinable(o))){if(value===null)delete o[key];else o[key]=value;}
  }));
 };
 bind(strokeColorInput,'change',()=>applySelectedPaint('color',strokeColorInput.value));
 bind(strokeWidthInput,'change',()=>{const n=Number(strokeWidthInput.value);if(Number.isFinite(n)&&strokeWidthInput.value!=='')applySelectedPaint('width',Math.max(1,Math.min(40,n)));else syncPaint();});
 bind(fillColorInput,'change',()=>applySelectedPaint('fill',fillColorInput.value));
 bind($('#paper-selected-no-fill'),'click',()=>applySelectedPaint('fill',null));
 bind(opacityInput,'change',()=>{const n=Number(opacityInput.value);if(Number.isFinite(n)&&opacityInput.value!=='')applySelectedPaint('opacity',Math.max(0,Math.min(100,n))/100);else syncPaint();});
 function syncPaint(){
  const shapes=chosenShapes(),ink=selectedInk(),fillable=shapes.filter(o=>!isJoinable(o));
  $('#paper-selected-paint').hidden=!ink.length;
  $('#paper-selected-fill-tools').hidden=!fillable.length;
  $('#paper-selected-opacity-wrap').hidden=!shapes.length;
  const syncInput=(input,value)=>{if(document.activeElement!==input)input.value=String(value);};
  if(ink.length){
   syncInput(strokeColorInput,ink[0].color);
   syncInput(strokeWidthInput,Math.round(ink[0].width*100)/100);
   strokeColorInput.title=ink.every(o=>o.color===ink[0].color)?'เปลี่ยนสีเส้น':'หลายสี · เลือกเพื่อเปลี่ยนทั้งหมด';
   strokeWidthInput.title=ink.every(o=>o.width===ink[0].width)?'ความหนาเส้น':'หลายความหนา · กรอกเพื่อเปลี่ยนทั้งหมด';
  }
  if(fillable.length){syncInput(fillColorInput,fillable[0].fill||'#ffffff');$('#paper-selected-no-fill').setAttribute('aria-pressed',String(fillable.every(o=>!o.fill)));}
  if(shapes.length)syncInput(opacityInput,Math.round((shapes[0].opacity??1)*100));
 }
 function reorderSelection(action){
  if(!selected.size)return;
  change(p=>{
   if(action==='layer-front'||action==='layer-back'){
    const chosen=p.objects.filter(o=>selected.has(o.id)),rest=p.objects.filter(o=>!selected.has(o.id));
    p.objects=action==='layer-front'?[...rest,...chosen]:[...chosen,...rest];return;
   }
   const direction=action==='layer-up'?1:-1;
   const indices=p.objects.map((o,i)=>i);if(direction>0)indices.reverse();
   for(const i of indices){const j=i+direction;if(j>=0&&j<p.objects.length&&selected.has(p.objects[i].id)&&!selected.has(p.objects[j].id))[p.objects[i],p.objects[j]]=[p.objects[j],p.objects[i]];}
  });
  say(({ 'layer-front':'ย้ายไว้หน้าสุด','layer-back':'ย้ายไว้หลังสุด','layer-up':'ขึ้นหนึ่งชั้น','layer-down':'ลงหนึ่งชั้น'})[action]);
 }
 rulerOptions.append($('#paper-ruler-angles'));
 $('#paper-ruler-angles').insertAdjacentHTML('beforeend','<label class="paper-angle-input">องศา <input id="paper-ruler-angle" type="number" min="0" max="359" step="1" value="0" aria-label="องศาไม้บรรทัด"></label>');
 bind($('#paper-ruler-angle'),'change',event=>{
  const n=Number(event.target.value);
  if(!Number.isFinite(n)){event.target.value=String(ruler.angle);return;}
  ruler.angle=((Math.round(n)%360)+360)%360;
  ruler.active=true;activePanel='ruler';draw();
 });
 const oldAdvanced=$('#paper-toolbar-more');oldAdvanced.hidden=true;oldAdvanced.open=false;
 const mainPrev=document.createElement('button'),mainNext=document.createElement('button');
 for(const [el,d,label] of [[mainPrev,-1,'เลื่อนเครื่องมือไปทางซ้าย'],[mainNext,1,'เลื่อนเครื่องมือไปทางขวา']]){
  el.type='button';el.className='paper-strip-arrow';el.textContent=d<0?'‹':'›';el.setAttribute('aria-label',label);
  bind(el,'click',()=>mainTools.scrollBy({left:d*225,behavior:'smooth'}));
 }
 mainTools.before(mainPrev);mainTools.after(mainNext);
 const optsPrev=document.createElement('button'),optsNext=document.createElement('button');
 for(const [el,d,label] of [[optsPrev,-1,'เลื่อนการตั้งค่าไปทางซ้าย'],[optsNext,1,'เลื่อนการตั้งค่าไปทางขวา']]){
  el.type='button';el.className='paper-strip-arrow';el.textContent=d<0?'‹':'›';el.setAttribute('aria-label',label);
  bind(el,'click',()=>contextBar.scrollBy({left:d*250,behavior:'smooth'}));
 }
 contextWrap.prepend(optsPrev);contextWrap.append(optsNext);
 function updateContextToolBar(){
  const showInk=['pen','highlight','shape','straighten'].includes(activePanel);
  bucketOptions.hidden=activePanel!=='bucket';
  inkOptions.hidden=!showInk;
  inputStrip.hidden=!['pen','highlight','eraser','straighten','shape'].includes(activePanel);
  $('.paper-geometry-check').hidden=activePanel!=='straighten'&&(activePanel!=='pen'||tip!=='fine');
  tipBar.hidden=!inkTool();inkOpacityWrap.hidden=!inkTool();
  shapeOptions.hidden=activePanel!=='shape';
  textOptions.hidden=activePanel!=='text'||!!editing;boldPreset.hidden=!!editing;
  modeSelect.value=String(model.version);
  pageOptions.hidden=activePanel!=='page';
  selectOptions.hidden=activePanel!=='select';
  pasteEmpty.hidden=!!selected.size;pasteEmpty.disabled=!clipboardHere();
  if(!selectOptions.hidden){
   const objects=page().objects,chosen=objects.filter(o=>selected.has(o.id));
   const key=JSON.stringify(objects.map(o=>[o.id,o.text?.slice(0,24)]));
   if(key!==stackKey){stackKey=key;stack.replaceChildren(new Option('เลเยอร์ · หน้าสุดก่อน',''),...objects.slice().reverse().map((o,i)=>new Option((objects.length-i)+' · '+({shape:'รูปทรง',text:o.text?.slice(0,24)||'ข้อความ',image:'รูปภาพ',stroke:'ลายมือ',table:'ตาราง',region:'พื้นที่เติมสี'}[o.type]),o.id)));}
   stack.value=chosen.length===1?chosen[0].id:'';
  }
  rulerOptions.hidden=activePanel!=='ruler'||!ruler.active;
  ribbon.hidden=activePanel!=='text'||!editing||!wordMenu.hidden;
  inkBar.hidden=!showInk;
  contextWrap.hidden=[inkOptions,shapeOptions,textOptions,pageOptions,selectOptions,rulerOptions,bucketOptions,ribbon].every(el=>el.hidden);
  $('#paper-shape-options').hidden=true;
  $('#paper-line-options').hidden=activePanel!=='shape';
  const angleInput=$('#paper-ruler-angle');
  if(document.activeElement!==angleInput)angleInput.value=String(((ruler.angle%360)+360)%360);
 }
 // A temporary, native editable handwriting surface. The writing surface
 // never changes the selected object's ID or x/y page coordinates.
 let scribbleActive=false;
 const scribblePad=document.createElement('section');
 scribblePad.className='paper-scribble-panel';scribblePad.hidden=true;
 scribblePad.innerHTML='<header><b class="paper-scribble-title">✍️ เขียนในพื้นที่สีฟ้า · ข้อความไปยังกล่องเดิม</b><div class="paper-scribble-actions" role="group" aria-label="ปุ่มแก้ข้อความระหว่างเขียน"><button type="button" data-pencil-edit="backspace" aria-label="ลบตัวอักษรก่อนเคอร์เซอร์">⌫ ลบ</button><button type="button" data-pencil-edit="space">เว้นวรรค</button><button type="button" data-pencil-edit="enter">Enter ↵</button><button type="button" data-pencil-keyboard>⌨️ แป้นพิมพ์</button><button type="button" data-pencil-finish>✓ เสร็จสิ้น</button></div></header><div class="paper-scribble-formats" role="toolbar" aria-label="จัดรูปแบบตัวพิมพ์ในพื้นที่เขียน"><span class="paper-scribble-format-label">ตัวพิมพ์</span><button type="button" data-pencil-format="bold" aria-label="ตัวหนา" aria-pressed="false"><b>B</b></button><button type="button" data-pencil-format="italic" aria-label="ตัวเอียง" aria-pressed="false"><i>I</i></button><button type="button" data-pencil-format="underline" aria-label="ขีดเส้นใต้" aria-pressed="false"><u>U</u></button><span class="paper-scribble-format-label">สี</span>'+paperColors.map(([name,value])=>'<button type="button" data-pencil-color="'+value+'" class="paper-pencil-swatch" style="--pencil-ink:'+value+'" aria-label="สี'+name+'" title="สี'+name+'"></button>').join('')+'<label class="paper-pencil-custom">สีอื่น <input type="color" data-pencil-custom-color value="#172033" aria-label="เลือกสีตัวพิมพ์เพิ่มเติม"></label></div><textarea class="paper-scribble-input" lang="th" inputmode="none" spellcheck="false" aria-label="พื้นที่เขียนด้วย Apple Pencil ลงกล่องข้อความที่เลือก" placeholder="ใช้ Apple Pencil เขียนภายในพื้นที่นี้ หรือเปิดแป้นพิมพ์…"></textarea><textarea class="paper-keyboard-input" inputmode="text" lang="th" spellcheck="false" enterkeyhint="enter" aria-label="พิมพ์ข้อความด้วยแป้นพิมพ์ของ iPad" placeholder="พิมพ์ข้อความด้วยแป้นพิมพ์…" hidden></textarea>';
 viewport.append(scribblePad);

 const scribbleInput=scribblePad.querySelector('.paper-scribble-input');
 const keyboardInput=scribblePad.querySelector('.paper-keyboard-input');
 let keyboardActive=false;
 const activeScribbleInput=()=>keyboardActive?keyboardInput:scribbleInput;
 // Formatting chosen at a collapsed caret applies to future Scribble or typed input.
 // Selected text is formatted immediately using the same persisted mark ranges
 // used by the ordinary notebook editor; no separate text object is created.
 let scribblePending={};
 function scribbleSelection(){
  return {start:activeScribbleInput().selectionStart,end:activeScribbleInput().selectionEnd};
 }
 function refreshScribbleControls(){
  if(!scribbleActive||!editing)return;
  const range=scribbleSelection();
  const mark=range.end>range.start?
   (editing.marks||[]).find(m=>m.start<=range.start&&m.end>=range.end):null;
  for(const button of scribblePad.querySelectorAll('[data-pencil-format]')){
   const kind=button.dataset.pencilFormat;
   button.setAttribute('aria-pressed',String(range.end>range.start?!!mark?.[kind]:!!scribblePending[kind]));
  }
  const ink=textColor(range.end>range.start?mark?.color:(scribblePending.color||editing.object.color),editing.object.color||'#172033');
  for(const button of scribblePad.querySelectorAll('[data-pencil-color]'))
   button.setAttribute('aria-pressed',String(button.dataset.pencilColor===ink));
  const custom=scribblePad.querySelector('[data-pencil-custom-color]');
  if(document.activeElement!==custom)custom.value=ink;
 }
 function closeScribblePanel(){
  scribbleActive=false;scribblePad.hidden=true;
  keyboardActive=false;keyboardInput.hidden=true;scribbleInput.hidden=false;
  root.classList.remove('paper-scribble-open');
 }
 function openScribblePanel(){
  if(!editing)return;
  scribbleActive=true;scribblePending={};root.classList.add('paper-scribble-open');
  scribblePad.hidden=false;textarea.hidden=true;
  keyboardActive=false;
  keyboardInput.hidden=true;scribbleInput.hidden=false;
  scribbleInput.value=keyboardInput.value=textarea.value;
  // Keep inputmode fixed per field: iOS Safari does not reliably refresh
  // its software keyboard when inputmode changes on the focused textarea.
  scribblePad.querySelector('[data-pencil-keyboard]').textContent='⌨️ แป้นพิมพ์';
  fitTextBox();draw();refreshScribbleControls();
  activeScribbleInput().focus({preventScroll:true});
  const caret=activeScribbleInput().value.length;activeScribbleInput().setSelectionRange(caret,caret);
 }
 let composingScribble=false;
 for(const field of [scribbleInput,keyboardInput]){
  bind(field,'compositionstart',()=>{composingScribble=true;clearTimeout(textTimer)});
  bind(field,'compositionend',()=>{composingScribble=false;applyScribble()});
  bind(field,'input',event=>{if(!event.isComposing&&!composingScribble)applyScribble()});
  bind(field,'select',refreshScribbleControls);
 }
 function applyScribble(){
  if(!scribbleActive||!editing)return;
  const before=editing.lastText,next=activeScribbleInput().value;
  let from=0,oldEnd=before.length,newEnd=next.length;
  while(from<oldEnd&&from<newEnd&&before[from]===next[from])from++;
  while(oldEnd>from&&newEnd>from&&before[oldEnd-1]===next[newEnd-1]){oldEnd--;newEnd--;}
  editing.links=moveLinks(editing.links,before,next);
  editing.marks=moveMarks(editing.marks,before,next);
  if(newEnd>from){
   for(const [kind,value] of Object.entries(scribblePending)){
    if(value===true||kind==='color'&&value)
     editing.marks=applyTextFormat(editing.marks,next,from,newEnd,kind,value);
   }
  }
  editing.lastText=next;textarea.value=next;
  fitTextBox();draw();refreshScribbleControls();
  clearTimeout(textTimer);textTimer=setTimeout(()=>finishText(true),700);
 }
 // Native textarea text insertion keeps iPadOS Scribble recognition in place.
 // Buttons provide a reliable alternative when iPadOS does not recognize
 // handwriting for spaces, newlines, or a backward-delete gesture.
 function editScribble(action){
  if(!scribbleActive||!editing||composingScribble)return;
  const range=scribbleSelection();let from=range.start,insert='';
  if(action==='space')insert=' ';
  else if(action==='enter')insert='\n';
  else if(action==='backspace'&&from===range.end){
   if(from===0)return;
   if(typeof Intl.Segmenter==='function'){
    for(const segment of new Intl.Segmenter('th',{granularity:'grapheme'}).segment(activeScribbleInput().value.slice(0,from)))from=segment.index;
   }else{
    from--;if(from>0&&/[\uDC00-\uDFFF]/.test(activeScribbleInput().value[from]))from--;
    while(from>0&&/[\u0300-\u036f\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/.test(activeScribbleInput().value[from]))from--;
   }
  }
  activeScribbleInput().setRangeText(insert,from,range.end,'end');
  applyScribble();
  activeScribbleInput().focus({preventScroll:true});
  refreshScribbleControls();
 }
 function formatScribble(kind,value,refocus=true){
  if(!scribbleActive||!editing||composingScribble)return;
  const range=scribbleSelection(),selected=range.end>range.start;
  if(selected){
   editing.marks=kind==='color'?
    applyTextFormat(editing.marks,activeScribbleInput().value,range.start,range.end,'color',textColor(value,editing.object.color)):
    toggleTextFormat(editing.marks,activeScribbleInput().value,range.start,range.end,kind);
   clearTimeout(textTimer);finishText(true);
  }else if(kind==='color')scribblePending.color=textColor(value,editing.object.color);
  else scribblePending[kind]=!scribblePending[kind];
  if(refocus){
   activeScribbleInput().focus({preventScroll:true});
   activeScribbleInput().setSelectionRange(range.start,range.end);
  }
  refreshScribbleControls();
 }
 // Keep the textarea selection when tapping formatting buttons on an iPad.
 bind(scribblePad.querySelector('.paper-scribble-formats'),'pointerdown',event=>{
  if(event.target.closest('button'))event.preventDefault();
 });
 for(const button of scribblePad.querySelectorAll('[data-pencil-edit]'))
  bind(button,'click',()=>editScribble(button.dataset.pencilEdit));
 for(const button of scribblePad.querySelectorAll('[data-pencil-format]'))
  bind(button,'click',()=>formatScribble(button.dataset.pencilFormat));
 for(const button of scribblePad.querySelectorAll('[data-pencil-color]'))
  bind(button,'click',()=>formatScribble('color',button.dataset.pencilColor));
 const scribbleCustom=scribblePad.querySelector('[data-pencil-custom-color]');
 bind(scribbleCustom,'input',event=>formatScribble('color',event.target.value,false));
 bind(scribbleCustom,'change',()=>{activeScribbleInput().focus({preventScroll:true});refreshScribbleControls();});
 bind(scribblePad.querySelector('[data-pencil-keyboard]'),'click',event=>{
  if(!scribbleActive||!editing||composingScribble)return;
  // A fresh, visibly editable text-mode field is focused synchronously
  // inside the user's tap. This avoids Safari retaining inputmode="none".
  const current=activeScribbleInput();
  const start=current.selectionStart,end=current.selectionEnd;
  const value=current.value;
  const next=keyboardActive?scribbleInput:keyboardInput;
  next.value=value;
  current.blur();
  current.hidden=true;
  keyboardActive=!keyboardActive;
  next.hidden=false;
  next.focus({preventScroll:true});
  next.setSelectionRange(start,end);
  event.currentTarget.textContent=keyboardActive?'✍️ กลับไปใช้ปากกา':'⌨️ แป้นพิมพ์';
  refreshScribbleControls();
 });
 bind(scribblePad.querySelector('[data-pencil-finish]'),'click',()=>{
  if(composingScribble)return;
  finishText();setTool('select');say('บันทึกข้อความไว้ที่กล่องเดิมแล้ว');
 });
 const inkBar=document.createElement('div');
 inkBar.className='paper-ink-bar';inkBar.setAttribute('role','toolbar');
 inkBar.setAttribute('aria-label','สีปากกาและขนาดเส้น');inkBar.hidden=true;
 const tipBar=document.createElement('div');tipBar.className='paper-pen-tips';tipBar.setAttribute('role','group');tipBar.setAttribute('aria-label','เลือกหัวปากกา');
 // Reuse the old highlighter action in the new pen-tip row, without a second main tool.
 const highlighterButton=$('[data-paper="highlight"]');
 for(const [key,config] of Object.entries(PEN_TIPS)){
  const b=key==='chisel'?highlighterButton:document.createElement('button');b.type='button';b.dataset.penTip=key;
  b.setAttribute('aria-label',config.label);b.title=config.label;
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+config.icon+'"/></svg><span>'+config.label+'</span>';tipBar.append(b);
  bind(b,'click',e=>{e.stopPropagation();setTool(key==='chisel'?'highlight':'pen',key);});
 }
 inkBar.append(tipBar,$('.paper-colors'),$('.paper-pen-sizes'));
 const inkOpacityWrap=document.createElement('label');inkOpacityWrap.className='paper-ink-opacity';
 inkOpacityWrap.innerHTML='ทึบ <input id="paper-ink-opacity" type="number" min="5" max="100" step="5" value="100" aria-label="ความทึบหมึก"> %';
 inkBar.append(inkOpacityWrap);
 bind(inkOpacityWrap.querySelector('input'),'change',e=>{const n=Number(e.target.value);if(e.target.value&&Number.isFinite(n))inkOpacity=Math.max(.05,Math.min(1,n/100));rememberTip();draw();});
 const inkCustom=document.createElement('label');
 inkCustom.className='paper-ink-custom';
 inkCustom.innerHTML='สีอื่น <input type="color" id="paper-ink-custom" value="#172033" aria-label="กำหนดสีปากกาหรือไฮไลต์เอง">';
 inkBar.append(inkCustom);
 inkOptions.append(inkBar);
 contextBar.append(ribbon);
 // Explicit scroll controls make the Word ribbon operable even when iPadOS
 // intercepts a horizontal swipe during selection or Pencil input.
 ribbon.insertAdjacentHTML('afterbegin','<button type="button" class="paper-ribbon-scroll paper-ribbon-prev" data-ribbon-scroll="-1" aria-label="เลื่อนเครื่องมือข้อความไปทางซ้าย">‹</button>');
 ribbon.insertAdjacentHTML('beforeend','<button type="button" class="paper-ribbon-scroll paper-ribbon-next" data-ribbon-scroll="1" aria-label="เลื่อนเครื่องมือข้อความไปทางขวา">›</button>');
 bind(ribbon,'click',event=>{
  const marker=event.target.closest('[data-list-prefix]');
  if(marker){event.preventDefault();toggleTextList(marker.dataset.listPrefix);return;}
  const button=event.target.closest('[data-ribbon-scroll]');
  if(button){event.preventDefault();ribbon.scrollBy({left:Number(button.dataset.ribbonScroll)*245,behavior:'smooth'});}
 });
 // On desktop the Word toolbar floats above the canvas; it is independent
 // from the horizontally clipped tool-settings strip. Tablet and phone keep
 // the existing in-flow placement.
 const desktopRibbon=window.matchMedia('(min-width:721px) and (pointer:fine)');
 const dragGrip=ribbon.querySelector('.paper-ribbon-drag');
 let ribbonDrag=null,ribbonPoint=null;
 const savedRibbonKey='ru-paper-word-ribbon-xy-v1';
 try{
  const xy=JSON.parse(localStorage.getItem(savedRibbonKey)||'null');
  if(xy&&Number.isFinite(xy.x)&&Number.isFinite(xy.y))ribbonPoint={x:xy.x,y:xy.y};
 }catch{}
 const clampRibbon=()=>{
  if(!desktopRibbon.matches)return;
  const bounds=ribbon.getBoundingClientRect();
  const xy=ribbonPoint||{x:Math.max(12,(window.innerWidth-Math.min(790,window.innerWidth-20))/2),y:110};
  const x=Math.max(8,Math.min(xy.x,window.innerWidth-bounds.width-8));
  const y=Math.max(8,Math.min(xy.y,window.innerHeight-bounds.height-8));
  ribbon.style.left=x+'px';ribbon.style.top=y+'px';
 };
 const hostRibbon=()=>{
  if(desktopRibbon.matches){
   if(ribbon.parentElement!==root)root.append(ribbon);
   ribbon.dataset.floating='true';
   dragGrip.hidden=false;
   requestAnimationFrame(clampRibbon);
  }else{
   if(ribbon.parentElement!==contextBar)contextBar.append(ribbon);
   delete ribbon.dataset.floating;
   ribbon.style.left='';ribbon.style.top='';
   dragGrip.hidden=true;
  }
 };
 hostRibbon();
 bind(desktopRibbon,'change',hostRibbon);
 bind(window,'resize',clampRibbon);
 bind(dragGrip,'pointerdown',event=>{
  if(!desktopRibbon.matches||event.button!==0)return;
  event.preventDefault();
  ribbonDrag={id:event.pointerId,x:event.clientX,y:event.clientY,left:ribbon.offsetLeft,top:ribbon.offsetTop};
  dragGrip.setPointerCapture(event.pointerId);
 });
 bind(dragGrip,'pointermove',event=>{
  if(!ribbonDrag||ribbonDrag.id!==event.pointerId)return;
  event.preventDefault();
  ribbonPoint={x:ribbonDrag.left+event.clientX-ribbonDrag.x,y:ribbonDrag.top+event.clientY-ribbonDrag.y};
  clampRibbon();
 });
 const finishRibbonDrag=event=>{
  if(!ribbonDrag||ribbonDrag.id!==event.pointerId)return;
  ribbonDrag=null;
  ribbonPoint={x:ribbon.offsetLeft,y:ribbon.offsetTop};
  try{localStorage.setItem(savedRibbonKey,JSON.stringify(ribbonPoint));}catch{}
 };
 bind(dragGrip,'pointerup',finishRibbonDrag);
 bind(dragGrip,'pointercancel',finishRibbonDrag);
 bind($('#paper-ink-custom'),'input',event=>{
  const next=textColor(event.target.value);
  if(!next)return;
  color=next;rememberTip();draw();say('เลือกสีปากกา '+next+' แล้ว · เริ่มเขียนได้เลย');
 });

 // Detect native on-screen keyboard viewport shrink and keep secondary UI
 // from covering the editable field. No note data is changed.
 const updateKeyboardClass=()=>{
  const vv=window.visualViewport;
  const occlusion=vv?Math.max(0,window.innerHeight-vv.height-vv.offsetTop):0;
  const visible=occlusion>120;
  root.classList.toggle('paper-keyboard-visible',visible);
  root.style.setProperty('--paper-keyboard-inset',visible?Math.round(occlusion)+'px':'0px');
  if(visible&&editing)requestAnimationFrame(()=>{
   if(!closed&&editing){
    const field=scribbleActive?activeScribbleInput():editing.rich?rich:textarea;
    field?.scrollIntoView?.({block:'nearest',inline:'nearest'});
   }
  });
 };
 if(window.visualViewport){bind(window.visualViewport,'resize',updateKeyboardClass);bind(window.visualViewport,'scroll',updateKeyboardClass);}
 updateKeyboardClass();
 rich.id='paper-rich-editor';rich.contentEditable='true';rich.setAttribute('role','textbox');
 rich.setAttribute('aria-label','แก้ข้อความพร้อมตัวหนา ตัวเอียง ขีดเส้นใต้ และขนาดเฉพาะคำ');
 rich.spellcheck=false;rich.hidden=true;sheet.append(rich);
 let richSelection=null,wordMenuSelection=null,menuDrag=null,menuPosition=null;
 // Native color pickers and toolbar inputs can blur a textarea with
 // relatedTarget=null (especially desktop Safari/Chromium). Keep the editing
 // object and a valid text selection alive until the formatting action ends.
 let formattingControlActive=false,formattingSelection=null;
 const selectedOffsets=()=>{
  if(!editing)return null;
  const live=editing.rich?richOffsets():{start:textarea.selectionStart,end:textarea.selectionEnd};
  if(live?.end>live?.start)return live;
  if(formattingControlActive)return formattingSelection||((editing.rich&&richSelection?.end>richSelection?.start)?richSelection:null);
  return live;
 };
 const menuBounds=()=>{const vv=window.visualViewport;return {left:vv?.offsetLeft||0,top:vv?.offsetTop||0,width:vv?.width||window.innerWidth,height:vv?.height||window.innerHeight};};
 function moveMenu(x,y){
  const b=menuBounds(),w=wordMenu.offsetWidth,h=wordMenu.offsetHeight;
  const left=Math.max(b.left+8,Math.min(x,b.left+b.width-w-8));
  const top=Math.max(b.top+8,Math.min(y,b.top+b.height-h-8));
  wordMenu.style.left=left+'px';wordMenu.style.top=top+'px';menuPosition={x:left,y:top};
 }
 function closeWordMenu(){
  wordMenu.hidden=true;wordMenuSelection=null;
  ribbon.hidden=activePanel!=='text'||!editing;
  if(!ribbon.hidden&&desktopRibbon.matches)requestAnimationFrame(clampRibbon);
 }
 function richOffsets(){
  const sel=window.getSelection();
  if(!sel?.rangeCount||!rich.contains(sel.anchorNode)||!rich.contains(sel.focusNode))return null;
  const count=(node,offset)=>{const r=document.createRange();r.selectNodeContents(rich);r.setEnd(node,offset);return r.toString().length;};
  const a=count(sel.anchorNode,sel.anchorOffset),b=count(sel.focusNode,sel.focusOffset);
  return {start:Math.min(a,b),end:Math.max(a,b)};
 }
 function selectRichOffsets(start,end){
  const walker=document.createTreeWalker(rich,NodeFilter.SHOW_TEXT),nodes=[];let node,total=0;
  while((node=walker.nextNode())){nodes.push({node,start:total,end:total+node.textContent.length});total+=node.textContent.length;}
  if(!nodes.length)return;
  const locate=n=>{for(const item of nodes)if(n<=item.end)return {node:item.node,offset:Math.max(0,n-item.start)};const last=nodes.at(-1);return {node:last.node,offset:last.node.textContent.length};};
  const a=locate(start),b=locate(end),range=document.createRange(),selection=window.getSelection();
  range.setStart(a.node,a.offset);range.setEnd(b.node,b.offset);selection.removeAllRanges();selection.addRange(range);
  richSelection={start,end};
 }
 function readRich(){
  let text='',parts=[];
  const append=(value,style)=>{if(!value)return;const from=text.length;text+=value;if(Object.keys(style).length)parts.push({start:from,end:text.length,...style});};
  const walk=(node,style)=>{
   if(node.nodeType===Node.TEXT_NODE){append(node.textContent||'',style);return;}
   if(node.nodeType!==Node.ELEMENT_NODE)return;
   if(node.tagName==='BR'){append('\n',style);return;}
   const s={...style},tag=node.tagName.toLowerCase(),css=node.style||{};
   if(tag==='b'||tag==='strong'||/^(bold|[6-9]00)$/.test(css.fontWeight||''))s.bold=true;
   if(tag==='i'||tag==='em'||css.fontStyle==='italic')s.italic=true;
   if(tag==='u'||(css.textDecorationLine||'').includes('underline'))s.underline=true;
   if(tag==='s'||tag==='strike'||(css.textDecorationLine||'').includes('line-through'))s.strike=true;
   if(css.fontSize){const size=textSize(parseInt(css.fontSize,10),null);if(size)s.size=size;}
   if(css.color){const ink=textColor(css.color);if(ink)s.color=ink;}
   if(css.display==='block'&&['left','center','right'].includes(css.textAlign))s.align=css.textAlign;
   const block=tag==='div'||tag==='p';
   if(block&&text&&!text.endsWith('\n'))append('\n',style);
   for(const child of node.childNodes)walk(child,s);
  };
  for(const child of rich.childNodes)walk(child,{});
  return {text,marks:normalizeMarks(parts,text.length)};
 }
 function textRibbonState(){
  const alignSelection=editing?(editing.rich?(richOffsets()||richSelection):{start:textarea.selectionStart,end:textarea.selectionEnd}):null;
  const alignMarks=editing?(editing.rich?readRich().marks:editing.marks||[]):[];
  const selectedAlign=alignSelection?.end>alignSelection?.start?alignMarks.find(m=>m.start<=alignSelection.start&&m.end>=alignSelection.end)?.align:null;
  for(const b of ribbon.querySelectorAll('[data-text-align]'))b.setAttribute('aria-pressed',String(b.dataset.textAlign===(selectedAlign||editing?.align||'left')));
  const range=editing?(editing.rich?(richOffsets()||richSelection):{start:textarea.selectionStart,end:textarea.selectionEnd}):null;
  const marks=editing?(editing.rich?readRich().marks:editing.marks||[]):[];
  const active=range?marks.find(m=>m.start<=range.start&&m.end>=Math.max(range.start+1,range.end)):null;
  const ink=active?.color||editing?.object?.color||color;
  for(const button of ribbon.querySelectorAll('[data-word-format]')){
   button.disabled=!editing;
   button.setAttribute('aria-pressed',String(!!active?.[button.dataset.wordFormat]));
  }
  for(const button of ribbon.querySelectorAll('[data-word-color]')){
   button.setAttribute('aria-pressed',String(button.dataset.wordColor.toLowerCase()===ink.toLowerCase()));
  }
  $('#paper-word-custom-color').value=textColor(ink,'#172033');
  $('#paper-word-size').value=active?.size||editing?.object?.size||fontSize;
  ribbon.querySelector('[data-paper="word-link"]').disabled=!editing;
  ribbon.querySelector('[data-paper="finish-text"]').hidden=!editing;
  ribbon.querySelector('.paper-ribbon-help').textContent=editing?'เลือกคำเพื่อจัดรูปแบบเฉพาะคำ · ไม่เลือก = ทั้งกล่อง':'แตะข้อความเพื่อแก้ · ใช้ ✍ เขียน→ตัวพิมพ์ สำหรับ Apple Pencil';
 }
 function showTextRibbon(){
  ribbon.hidden=activePanel!=='text'||!editing||!wordMenu.hidden;
  textRibbonState();
  if(!ribbon.hidden&&desktopRibbon.matches)requestAnimationFrame(clampRibbon);
 }
 // Word-style mini toolbar follows a real selection without changing the stored
 // text or its per-word format. This is shared by mouse right-click and touch.
 function currentWordSelection(){
  if(!editing)return null;
  const range=editing.rich?(richOffsets()||richSelection):{start:textarea.selectionStart,end:textarea.selectionEnd};
  if(!range||range.end<=range.start)return null;
  const text=editing.rich?readRich().text:textarea.value;
  if(range.end>text.length)return null;
  return {start:range.start,end:range.end,text};
 }
 function restoreMenuSelection(){
  if(!editing||!wordMenuSelection)return false;
  const {start,end}=wordMenuSelection;
  if(editing.rich){rich.focus();selectRichOffsets(start,end);}
  else{textarea.focus();textarea.setSelectionRange(start,end);}
  return true;
 }
 function showWordMenu(event){
  // On touch-first iPads, keep formatting in the scrollable top ribbon.
  // Do not create a second floating toolbar over the virtual keyboard.
  if(event?.type!=='contextmenu'&&window.matchMedia('(pointer:coarse)').matches){closeWordMenu();return false;}
  const selection=currentWordSelection();
  if(!selection){closeWordMenu();return false;}
  wordMenuSelection={start:selection.start,end:selection.end};
  const marks=editing.rich?readRich().marks:editing.marks||[];
  const active=marks.find(m=>m.start<=selection.start&&m.end>=selection.end);
  const ink=textColor(active?.color||editing.object.color,'#172033');
  for(const b of wordMenu.querySelectorAll('[data-word-menu-align]'))b.setAttribute('aria-pressed',String(b.dataset.wordMenuAlign===(active?.align||editing.align||'left')));
  for(const b of wordMenu.querySelectorAll('[data-word-menu-format]'))
   b.setAttribute('aria-pressed',String(!!active?.[b.dataset.wordMenuFormat]));
  for(const b of wordMenu.querySelectorAll('[data-word-menu-color]'))
   b.setAttribute('aria-pressed',String(b.dataset.wordMenuColor.toLowerCase()===ink));
  $('#paper-word-menu-custom').value=ink;
  $('#paper-word-menu-size').value=String(active?.size||editing.object.size);
  wordMenu.hidden=false;ribbon.hidden=true;
  const el=editing.rich?rich:textarea,rect=el.getBoundingClientRect();
  const box=wordMenu.getBoundingClientRect(),visual=window.visualViewport;
  const visualLeft=visual?.offsetLeft||0,visualTop=visual?.offsetTop||0;
  const visualRight=visualLeft+(visual?.width||window.innerWidth),visualBottom=visualTop+(visual?.height||window.innerHeight);
  const x=event?.clientX>0?event.clientX:rect.left+Math.min(70,rect.width/2);
  const y=event?.clientY>0?event.clientY:rect.top+Math.min(36,rect.height/2);
  const below=y+12,above=y-box.height-12;
  wordMenu.style.left=Math.max(visualLeft+8,Math.min(x,visualRight-box.width-8))+'px';
  wordMenu.style.top=Math.max(visualTop+8,Math.min(below+box.height<=visualBottom-8?below:above,visualBottom-box.height-8))+'px';
  if(menuPosition)moveMenu(menuPosition.x,menuPosition.y);
  return true;
 }
 function measureTextFrame(o,text,marks=[],alignmentWidth=0){
  const available=Math.max(1,Math.min(PAGE_W,canvasWidth()-o.x));
  Object.assign(textMeasure.style,{display:'inline-block',fontFamily:getComputedStyle(textarea).fontFamily,
   fontSize:o.size+'px',fontWeight:o.bold?'700':'400',lineHeight:'1.5',
   width:'max-content',maxWidth:'none',whiteSpace:'pre',overflowWrap:'normal'});
  if(marks.length)textMeasure.innerHTML=formattedTextHTML({text,marks},esc,false,false);
  else textMeasure.textContent=text;
  // Keep the empty line containing the caret after a final Enter.
  if(!text||text.endsWith('\n'))textMeasure.append('\u200b');
  // offsetWidth is in paper coordinates even when the sheet is zoomed.
  const w=Math.min(available,Math.max(32,textMeasure.offsetWidth+8));
  Object.assign(textMeasure.style,{width:w+'px',maxWidth:w+'px',whiteSpace:'pre-wrap',overflowWrap:'anywhere'});
  return {w,h:Math.max(Math.ceil(o.size*1.5),textMeasure.offsetHeight+3)};
 }
 function fitRichBox(){
  if(!editing?.rich)return;
  const {text,marks}=readRich(),o=editing.object;
  const {w,h}=measureTextFrame(o,text,marks,editing.alignWidth);
  editing.paperWidth=w;
  editing.paperHeight=Math.min(Math.max(1,canvasLimit()-o.y),h);
  ensureCanvasHeight(o.y+editing.paperHeight);
  rich.style.width=w+'px';rich.style.maxWidth=w+'px';
  rich.style.minHeight='0px';rich.style.height='auto';
  editing.paperHeight=Math.min(Math.max(1,canvasLimit()-o.y),Math.max(editing.paperHeight,rich.scrollHeight));
  rich.style.minHeight=editing.paperHeight+'px';ensureCanvasHeight(o.y+editing.paperHeight);
 }
 function activateRich(){
  if(!editing)return;
  if(editing.rich)return;
  const selection={start:textarea.selectionStart,end:textarea.selectionEnd};
  editing.rich=true;editing.lastText=textarea.value;
  const original={text:textarea.value,marks:editing.marks||[]};
  // Normalize old whole-object bold into range styling so individual words can be toggled.
  if(editing.object.bold){original.marks=applyTextFormat(original.marks,original.text,0,original.text.length,'bold',true);editing.object.bold=false;}
  editing.marks=original.marks;
  rich.innerHTML=formattedTextHTML(original,esc,false,false);
  rich.style.textAlign=editing.align||'left';rich.style.left=editing.object.x+'px';
  rich.style.top=editing.object.y+'px';
  rich.style.fontSize=editing.object.size+'px';rich.style.fontWeight='400';rich.style.color=editing.object.color;
  rich.hidden=false;textarea.hidden=true;
  
  fitRichBox();rich.focus();selectRichOffsets(selection.start,selection.end);textRibbonState();
 }
 function applyWordFormat(kind,value){
  if(!editing){
   if(kind==='color')color=textColor(value,color);
   else if(kind==='size'){
    fontSize=textSize(value,fontSize);
    $('#paper-default-text-size').value=String(fontSize);
    try{localStorage.setItem(textSizeKey,String(fontSize));}catch{}
   }else{say('คลิกข้อความบนกระดาษ แล้วลากเลือกคำที่ต้องการก่อน',true);return;}
   draw();showTextRibbon();return;
  }
  let selectedBefore=selectedOffsets();
  if(!selectedBefore||selectedBefore.start===selectedBefore.end){
   const text=editing.rich?readRich().text:textarea.value;
   if(text.length){selectedBefore={start:0,end:text.length};formattingSelection=selectedBefore;}
   else{
    const o=editing.object;
    if(kind==='color')o.color=textColor(value,o.color);
    else if(kind==='size')o.size=textSize(value,o.size);
    else if(kind==='bold')o.bold=!o.bold;
    else {say('พิมพ์ข้อความก่อน แล้วเลือกคำเพื่อใช้รูปแบบนี้');return;}
    Object.assign(textarea.style,{color:o.color,fontSize:o.size+'px',fontWeight:o.bold?'700':'400'});
    textarea.focus({preventScroll:true});fitTextBox();textRibbonState();return;
   }
  }
  // When a native color picker takes focus, the browser may collapse the
  // visible range. Restore the range before switching textarea → rich editor.
  if(!editing.rich){
   textarea.setSelectionRange(selectedBefore.start,selectedBefore.end);
   activateRich();
  }
  const before=readRich(),current=richOffsets();
  const range=current?.end>current?.start?current:(formattingSelection?.end>formattingSelection?.start?formattingSelection:richSelection)||selectedBefore;
  if(!range||range.start===range.end)return;
  if(kind==='align'&&!editing.alignWidth)editing.alignWidth=Math.min(canvasWidth()-editing.object.x,Math.max(editing.object.w,420));
  const marks=kind==='size'?applyTextFormat(before.marks,before.text,range.start,range.end,'size',textSize(value,editing.object.size)):
   kind==='color'?applyTextFormat(before.marks,before.text,range.start,range.end,'color',textColor(value,editing.object.color)):
   kind==='align'?applyTextFormat(before.marks,before.text,range.start,range.end,'align',value):
   toggleTextFormat(before.marks,before.text,range.start,range.end,kind);
  rich.innerHTML=formattedTextHTML({text:before.text,marks},esc,false,false);
  rich.focus();selectRichOffsets(range.start,range.end);
  formattingSelection={start:range.start,end:range.end};
  editing.marks=marks;
  fitRichBox();textRibbonState();
  clearTimeout(textTimer);textTimer=setTimeout(()=>finishText(true),450);
 }
 // List markers are real plain-text prefixes, not extra SVG decorations:
 // word formatting, links, copying and old saved notes retain their offsets.
 function toggleTextList(kind){
  if(!editing){say('ดับเบิลคลิกข้อความที่ต้องการ แล้วเลือกสัญลักษณ์รายการ',true);return;}
  const wasRich=editing.rich;
  const value=wasRich?readRich():{text:textarea.value,marks:editing.marks||[]};
  const range=wasRich?(richOffsets()||richSelection):{start:textarea.selectionStart,end:textarea.selectionEnd};
  if(!range)return;
  let next;
  try{next=applyListPrefix(value.text,range.start,range.end,kind);}catch(err){say(err.message,true);return;}
  let marks=value.marks||[],links=editing.links||[];
  for(const op of next.operations){
   marks=moveMarks(marks,op.before,op.after);
   links=moveLinks(links,op.before,op.after);
  }
  editing.marks=marks;editing.links=links;editing.lastText=next.text;
  if(wasRich){
   rich.innerHTML=formattedTextHTML({text:next.text,marks},esc,false,false);
   rich.focus();selectRichOffsets(next.start,next.end);fitRichBox();
  }else{
   textarea.value=next.text;
   textarea.focus({preventScroll:true});
   textarea.setSelectionRange(next.start,next.end);
   fitTextBox();
  }
  textRibbonState();clearTimeout(textTimer);
  textTimer=setTimeout(()=>finishText(true),450);
 }
 function fitTextBox(){
  if(!editing)return;
  const o=editing.object;
  const availableWidth=Math.max(1,canvasWidth()-o.x);
  const {w:width,h}=measureTextFrame(o,textarea.value,[],editing.alignWidth);
  editing.paperWidth=width;
  editing.paperHeight=Math.min(Math.max(1,canvasLimit()-o.y),h);
  ensureCanvasHeight(o.y+editing.paperHeight);
  // Keep a comfortable editing target on iPad/phones even when the
  // text object itself is short. As text grows, the target expands past 250px
  // and the saved box uses its naturally measured width.
  const visualWidth=editing.mobile?Math.min(availableWidth,Math.max(250,width)):width;
  textarea.style.width=visualWidth+'px';
  textarea.style.overflowY='hidden';
  textarea.style.height='1px';
  const height=Math.min(Math.max(1,canvasLimit()-o.y),Math.max(editing.paperHeight,textarea.scrollHeight));
  ensureCanvasHeight(o.y+height);
  textarea.style.height=height+'px';
  if(textarea.scrollHeight>height)textarea.style.overflowY='auto';
 }
 function rememberWord(){
  if(!editing)return;
  const range=editing.rich?(richOffsets()||richSelection):{start:textarea.selectionStart,end:textarea.selectionEnd};
  const content=editing.rich?readRich().text:textarea.value;
  if(editing.rich&&range)richSelection=range;
  if(range&&range.end>range.start){
   wordSelection={pageId,id:editing.id,start:range.start,end:range.end,text:content};
   formattingSelection={start:range.start,end:range.end};
  }else if(!formattingControlActive){
   wordSelection=null;formattingSelection=null;
  }
  textRibbonState();
 }
 async function linkWord(){
  if(editing)rememberWord();
  const range=wordSelection;
  if(!range||range.pageId!==pageId){say('เลือกคำในกล่องข้อความก่อน แล้วกดเชื่อมคำกับเว็บ/ไฟล์',true);return;}
  finishText();
  const findTarget=()=>page().objects.find(o=>o.id===range.id&&o.text===range.text);
  const object=findTarget();if(!object)return;
  const old=object.links?.find(link=>link.start<range.end&&link.end>range.start);
  const result=await chooseWordTarget(range.text.slice(range.start,range.end),old,currentNote().files||[],space);
  if(!result||closed)return;
  if(!findTarget()||pageId!==range.pageId)throw Error('ข้อความเปลี่ยนแล้ว กรุณาเลือกคำอีกครั้ง');
  if(result.attachment)updateFiles(files=>[...files,result.attachment]);
  if(result.target?.fileId&&!currentNote().files?.some(f=>f.id===result.target.fileId))throw Error('ไม่พบไฟล์ที่เลือกแล้ว');
  if(change(p=>{const o=p.objects.find(o=>o.id===range.id);o.links=replaceLink(o.links||[],range.start,range.end,result.target);}))say(result.target?'แตะคำที่ขีดเส้นใต้เพื่อเปิด':'ลบลิงก์จากคำแล้ว');
  wordSelection=null;
 }
 // iPhone: enlarge the actual paper, keeping the caret on its original
 // coordinates instead of detaching the field into a floating dialog.
 function focusInlineText(o){
  if(!editing?.mobile)return;
  const targetScale=Math.min(1.45,Math.max(1,17/Math.max(10,o.size)));
  if(scale<targetScale)zoomAt(Math.min(4,targetScale/fit));
  viewport.scrollLeft=Math.max(0,(o.x-24)*scale);
  viewport.scrollTop=Math.max(0,(o.y-54)*scale);
 }
 function startText(o,caret=null,{wideArea=false}={}){
  closeWordMenu();finishText();wordSelection=null;richSelection=null;
  formattingSelection=null;formattingControlActive=false;
  activePanel='text';
  editing={align:o.align,alignWidth:(o.align&&o.align!=='left'||o.marks?.some(m=>m.align&&m.align!=='left'))?o.w:0,lastText:o.text,links:o.links||[],marks:o.marks||[],rich:false,id:o.id,before:copy(page()),fresh:!page().objects.some(x=>x.id===o.id),object:copy(o)};
  selected=new Set([o.id]);textarea.value=o.text;
  editing.mobile=window.matchMedia('(max-width:720px)').matches;
   if(editing.mobile){
    editing.view={zoom,left:viewport.scrollLeft,top:viewport.scrollTop};
    root.classList.add('paper-is-editing');
   }
   ribbon.hidden=false;
  $('#paper-word-size').value=o.size;
  Object.assign(textarea.style,{textAlign:o.align||'left',left:o.x+'px',top:o.y+'px',fontSize:o.size+'px',fontWeight:o.bold?'700':'400',color:o.color});textarea.hidden=false;
  const style=getComputedStyle(textarea);
  Object.assign(textMeasure.style,{fontFamily:style.fontFamily,fontSize:style.fontSize,fontWeight:style.fontWeight,letterSpacing:style.letterSpacing});
  fitTextBox();draw();
  if(!wideArea){focusInlineText(o);textarea.focus({preventScroll:true});}
  const cursor=caret??textarea.value.length;textarea.setSelectionRange(cursor,cursor);
  if(o.marks?.length&&!wideArea)activateRich();
  textRibbonState();
  if(!wideArea&&!editing.mobile&&!editing.rich)textarea.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 let textTimer;
 function finishText(keepOpen=false){
  if(scribbleActive&&composingScribble)return;
  const wasScribble=scribbleActive;
  if(!keepOpen){closeWordMenu();closeScribblePanel();}
  clearTimeout(textTimer);
  if(!editing)return;
  const edit=editing;
  if(edit.rich)fitRichBox();else fitTextBox();
  const content=edit.rich?readRich():{text:textarea.value,marks:edit.marks||[]};
  const w=parseFloat(textarea.style.width),h=parseFloat(textarea.style.height);
  const o={...edit.object,text:content.text,w:edit.paperWidth??w,h:edit.paperHeight??h};
  if(edit.align)o.align=edit.align;
  if(edit.links.length)o.links=edit.links;else delete o.links;
  if(content.marks.length)o.marks=content.marks;else delete o.marks;
  if(!keepOpen){
   editing=null;rich.hidden=true;textarea.hidden=true;richSelection=null;
   formattingSelection=null;formattingControlActive=false;
   if(edit.mobile){
     root.classList.remove('paper-is-editing');
     if(edit.view){zoom=edit.view.zoom;sizing();viewport.scrollLeft=edit.view.left;viewport.scrollTop=edit.view.top;}
    }
   showTextRibbon();
  }
  if(edit.fresh&&!o.text.trim()){livePaper.cancel(pageId,o.id);selected.clear();draw();return;}
  // Compare against the committed object, not the editable copy whose color/format may already have changed.
  const unchanged=!edit.fresh&&samePaperValue(o,page().objects.find(v=>v.id===o.id));
  if(unchanged){if(!keepOpen)draw();return;}
  if(change(p=>{const i=p.objects.findIndex(v=>v.id===o.id);if(i>=0)p.objects[i]=o;else p.objects.push(o);})){
   livePaper.preview(pageId,o.id,()=>o,true);
   if(keepOpen){edit.object=o;edit.fresh=false;}
  }
 }
 bind(textarea,'select',rememberWord);
 for(const linkButton of root.querySelectorAll('[data-paper="word-link"]'))bind(linkButton,'pointerdown',e=>{if(editing){rememberWord();e.preventDefault();}});
 bind(ribbon,'pointerdown',e=>{
   const formatTarget=e.target.closest('button,input,select,label');
   if(formatTarget&&editing){
    rememberWord();formattingControlActive=true;
   }
   // Buttons never need focus, so keep the selection highlighted.
   // Do not cancel pointerdown on input[type=color]: that would block the
   // operating system's color picker from opening.
   if(e.target.closest('button'))e.preventDefault();
  });
 bind(ribbon,'focusin',e=>{
  if(editing&&e.target.matches('input,select,button')){
   rememberWord();formattingControlActive=true;
  }
 });
 function showLiveText(){
  if(!editing)return;
  const edit=editing;
  livePaper.preview(pageId,edit.id,()=>{
   const content=edit.rich?readRich():{text:textarea.value,marks:edit.marks};
   return {...edit.object,...content,links:[],w:edit.paperWidth||edit.object.w,h:edit.paperHeight||edit.object.h};
  });
 }
 bind(textarea,'input',()=>{
  activity();
  if(editing&&!editing.rich){
   editing.links=moveLinks(editing.links,editing.lastText,textarea.value);
   editing.marks=moveMarks(editing.marks,editing.lastText,textarea.value);
   editing.lastText=textarea.value;
  }
  clearTimeout(textTimer);textTimer=setTimeout(()=>finishText(true),1200);fitTextBox();showLiveText();
 });
 bind(textarea,'blur',e=>{
  if(!closed&&!scribbleActive&&!editing?.rich&&!formattingControlActive&&!e.relatedTarget?.closest?.('.paper-text-ribbon,.paper-word-menu,.paper-scribble-panel')){rememberWord();finishText();}
 });
 bind(rich,'input',()=>{
  activity();
  if(!editing?.rich)return;
  const current=readRich();editing.links=moveLinks(editing.links,editing.lastText,current.text);editing.lastText=current.text;
  richSelection=richOffsets();fitRichBox();textRibbonState();showLiveText();
  clearTimeout(textTimer);textTimer=setTimeout(()=>finishText(true),1200);
 });
  // Normal selection uses the existing text ribbon. Only an explicit right-click
 // switches to the alternative menu, and never displays both toolbars.
 for(const editor of [textarea,rich]){
  bind(editor,'contextmenu',e=>{if(showWordMenu(e))e.preventDefault();});
  bind(editor,'mouseup',e=>{if(e.button===0){closeWordMenu();rememberWord();}});
  bind(editor,'touchend',()=>{closeWordMenu();rememberWord();});
 }
 bind(wordMenu,'pointerdown',e=>{
  if(editing){rememberWord();formattingControlActive=true;}
  if(e.target.closest('button'))e.preventDefault();
 });
 const dragHandle=wordMenu.querySelector('.paper-word-menu-heading');
 bind(dragHandle,'pointerdown',e=>{
  if(e.target.closest('button')||e.button!==0)return;
  e.preventDefault();menuDrag={id:e.pointerId,x:e.clientX,y:e.clientY,left:wordMenu.offsetLeft,top:wordMenu.offsetTop};
  dragHandle.setPointerCapture(e.pointerId);
 });
 bind(dragHandle,'pointermove',e=>{
  if(!menuDrag||e.pointerId!==menuDrag.id)return;
  e.preventDefault();moveMenu(menuDrag.left+e.clientX-menuDrag.x,menuDrag.top+e.clientY-menuDrag.y);
 });
 const endDrag=e=>{if(menuDrag?.id===e.pointerId)menuDrag=null;};
 bind(dragHandle,'pointerup',endDrag);bind(dragHandle,'pointercancel',endDrag);
 if(window.visualViewport)bind(window.visualViewport,'resize',()=>{if(!wordMenu.hidden)moveMenu(wordMenu.offsetLeft,wordMenu.offsetTop);});
 bind(wordMenu,'click',async e=>{
  e.stopPropagation();
  const button=e.target.closest('button');
  if(!button)return;
  const range=wordMenuSelection;
  if(button.hasAttribute('data-word-menu-close')){restoreMenuSelection();closeWordMenu();textRibbonState();return;}
  if(button.hasAttribute('data-word-menu-done')){finishText();return;}
  if(!range||!restoreMenuSelection()){closeWordMenu();return;}
  try{
   if(button.dataset.wordMenuPrefix){toggleTextList(button.dataset.wordMenuPrefix);return;}
   if(button.dataset.wordMenuFormat){applyWordFormat(button.dataset.wordMenuFormat);return;}
   if(button.dataset.wordMenuAlign){applyWordFormat('align',button.dataset.wordMenuAlign);return;}
   if(button.dataset.wordMenuColor){applyWordFormat('color',button.dataset.wordMenuColor);return;}
   if(button.hasAttribute('data-word-menu-copy')){
    const value=editing.rich?readRich().text:textarea.value;
    const copied=value.slice(range.start,range.end);
    if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(copied);
    else{const source=editing.rich?rich:textarea;source.focus();document.execCommand('copy');}
    closeWordMenu();say('คัดลอกข้อความที่เลือกแล้ว');return;
   }
   if(button.hasAttribute('data-word-menu-link')){closeWordMenu();await linkWord();return;}
  }catch(err){say(err.message,true);}
 });
 bind($('#paper-word-menu-size'),'change',e=>{
  if(restoreMenuSelection())applyWordFormat('size',textSize(e.target.value,editing.object.size));
 });
 bind($('#paper-word-menu-custom'),'input',e=>{
  if(restoreMenuSelection())applyWordFormat('color',e.target.value);
 });
bind(rich,'keyup',()=>{
  richSelection=richOffsets();
  if(richSelection?.end>richSelection?.start)formattingSelection=richSelection;
  else if(!formattingControlActive)formattingSelection=null;
  textRibbonState();
 });
 bind(rich,'pointerup',()=>{
  richSelection=richOffsets();
  if(richSelection?.end>richSelection?.start)formattingSelection=richSelection;
  else if(!formattingControlActive)formattingSelection=null;
  textRibbonState();
 });
 bind(rich,'blur',e=>{
  if(!closed&&!formattingControlActive&&!e.relatedTarget?.closest?.('.paper-text-ribbon,.paper-word-menu')){
   rememberWord();finishText();
  }
 });
 bind(rich,'paste',e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData?.getData('text/plain')||'');});
 bind(rich,'dragover',event=>event.preventDefault());
 bind(rich,'drop',event=>{
  event.preventDefault();
  const text=event.dataTransfer?.getData('text/plain');
  if(!text)return;
  const caret=document.caretRangeFromPoint?.(event.clientX,event.clientY);
  if(caret&&rich.contains(caret.startContainer)){
   const selection=window.getSelection();
   selection.removeAllRanges();selection.addRange(caret);
  }
  if(rich.contains(window.getSelection()?.anchorNode))document.execCommand('insertText',false,text);
 });
 bind(rich,'beforeinput',e=>{if(e.inputType==='insertParagraph'){e.preventDefault();document.execCommand('insertText',false,'\n');}});
 const textKeydown=e=>{
  if(e.ctrlKey||e.metaKey){
   const shortcut={b:'bold',i:'italic',u:'underline'}[e.key.toLowerCase()];
   if(shortcut){e.preventDefault();applyWordFormat(shortcut);return;}
   if(e.key.toLowerCase()==='k'){e.preventDefault();linkWord().catch(err=>say(err.message,true));return;}
  }
  if(e.key==='Escape'){e.preventDefault();finishText();}
 };
 bind(textarea,'keydown',textKeydown);
 bind(rich,'keydown',textKeydown);
 // Follow-up Scribble strokes placed slightly after the last word should
 // reopen that very same text object rather than create a separate textbox.
 function findTextToContinue(p){
  const objects=[...page().objects].reverse().filter(o=>o.type==='text');
  const exact=objects.find(o=>contains(p,o,3));if(exact)return exact;
  const near=objects.filter(o=>o.text&&p.x>=o.x+o.w-8&&
   p.x<=o.x+o.w+Math.min(150,o.size*7)&&p.y>=o.y-12&&
   p.y<=o.y+o.h+Math.min(12,o.size*.5));
  return near.sort((a,b)=>Math.abs(p.x-(a.x+a.w))-Math.abs(p.x-(b.x+b.w)))[0]||null;
 }
 const tableUI=mountTableEditor(root,{page,change,writable,finishText,closeExtraTools,setShapesOpen,viewport,
  getScale:()=>scale,getCanvasLimit:canvasLimit,onSaved:tableId=>{multiSelect=false;setTool('select');selected=new Set([tableId]);draw();},say});
 // In-app Word-style right-click menu. This is local to the notebook canvas,
 // so browser menus elsewhere in the application are not affected.
 const canvasMenu=$('#paper-context-menu');
 let contextAnchor={x:100,y:100},pasteCount=0,lastCanvasCursor=null,filePlacement=null;
 function trackCanvasCursor(e){if(e.pointerType!=='touch'&&svg.contains(e.target)&&!navigationTouches.has(e.pointerId))lastCanvasCursor={x:e.clientX,y:e.clientY,pageId};}
 function placement(){const cursor=lastCanvasCursor?.pageId===pageId?lastCanvasCursor:null;return {pageId,...paperPlacement(cursor,svg.getBoundingClientRect(),viewport.getBoundingClientRect(),canvasWidth(),continuous()?virtualHeight:PAGE_H)};}
 function chooseImageFile(){filePlacement=placement();$('#paper-image-file').click();}
 const clipboardHere=()=>objectClipboard?.scope===scope&&objectClipboard.objects.length>0;
 const inTextField=target=>!!target?.closest?.('input,textarea,select,[contenteditable=true]');
 const modalOpen=()=>!!document.querySelector('dialog[open]');
 const keyboardAllowed=e=>root.isConnected&&!e.defaultPrevented&&!editing&&!inTextField(e.target)&&!modalOpen();
 function copyObjects(){
  const objects=copy(page().objects.filter(o=>selected.has(o.id)));if(!objects.length)return null;
  const ids=new Set(objects.flatMap(o=>(o.links||[]).map(l=>l.fileId).filter(Boolean)));
  const files=copy((currentNote()?.files||[]).filter(f=>ids.has(f.id)));
  const token=uid(),plain=objects.every(o=>o.type==='text')?objects.map(o=>o.text).join('\n'):'[RU Study Planner · '+objects.length+' วัตถุ · '+token+']';
  objectClipboard={scope,objects,files,token,plain,source:id,pageId};pasteCount=0;
  $('[data-paper="object-paste"]').disabled=false;$('#paper-paste-empty').disabled=false;
  say('คัดลอก '+objects.length+' วัตถุแล้ว · Ctrl+V เพื่อวาง');return objectClipboard;
 }
 function selectAllObjects(){
  setTool('select');selected=new Set(page().objects.map(o=>o.id));draw();
 }
 function clipboardCommand(action){
  if(action==='paste'){pasteObjects();return;}
  const clip=copyObjects();if(!clip)return;
  if(navigator.clipboard?.writeText)navigator.clipboard.writeText(clip.plain).catch(()=>{});
  if(action==='cut'&&change(p=>{p.objects=p.objects.filter(o=>!selected.has(o.id));})){selected.clear();draw();say('ตัดวัตถุแล้ว');}
 }
 function pasteObjects(anchor){
  if(!clipboardHere())return false;
  writable();const clip=objectClipboard,box=bounds(clip.objects);if(!box)return false;
  const at=anchor||placement();
  if(box.w>canvasWidth()||box.h>canvasLimit())throw Error('กลุ่มใหญ่เกินพื้นที่กระดาษนี้');
  const dx=Math.max(-box.x,Math.min(canvasWidth()-box.x-box.w,at.x-box.x));
  const dy=Math.max(-box.y,Math.min(canvasLimit()-box.y-box.h,at.y-box.y));
  const pasted=cloneGroupedObjects(clip.objects,dx,dy);
  if(change(p=>p.objects.push(...pasted),clip.files)){pasteCount++;selected=new Set(pasted.map(o=>o.id));setTool('select');draw();say('วาง '+pasted.length+' วัตถุแล้ว');return true;}
  return false;
 }
 function pasteText(value){
  if(!value.trim())return;
  if(value.length>20000)throw Error('ข้อความยาวเกิน 20,000 ตัวอักษร กรุณาแบ่งวาง');
  const at=placement(),x=Math.min(canvasWidth()-32,Math.max(0,at.x));
  const y=Math.max(0,at.y);
  const {w,h}=measureTextFrame({x,size:fontSize},value);
  if(y+h>canvasLimit())throw Error('ข้อความยาวเกินพื้นที่กระดาษ');
  const item={id:uid(),type:'text',x,y,w,h,text:value,size:fontSize,color:defaultTextColor,bold:false};
  if(change(p=>p.objects.push(item))){selected=new Set([item.id]);setTool('select');draw();}
 }
 function writeObjectClipboard(event,cut=false){
  if(!keyboardAllowed(event)||!selected.size||!event.clipboardData)return;
  try{
   const clip=copyObjects();if(!clip)return;
   event.clipboardData.setData('text/plain',clip.plain);
   try{event.clipboardData.setData(objectMime,clip.token);}catch{}
   event.preventDefault();
   if(cut&&change(p=>{p.objects=p.objects.filter(o=>!selected.has(o.id));})){selected.clear();draw();say('ตัดวัตถุแล้ว · Ctrl+V เพื่อวาง');}
  }catch(err){say(err.message,true);}
 }
 bind(document,'copy',e=>writeObjectClipboard(e));
 bind(document,'cut',e=>writeObjectClipboard(e,true));
 bind(document,'paste',e=>{
  if(!root.isConnected||modalOpen()||!e.clipboardData)return;
  const data=e.clipboardData,files=[...data.files].filter(f=>/^image\/(png|jpeg|webp|gif)$/.test(f.type));
  if(!files.length)for(const item of data.items||[]){if(item.kind==='file'&&/^image\/(png|jpeg|webp|gif)$/.test(item.type)){const f=item.getAsFile();if(f)files.push(f);}}
  if(files.length&&(!inTextField(e.target)||e.target===textarea||e.target===rich)){e.preventDefault();insertImages(files);return;}
  if(!keyboardAllowed(e))return;
  const plain=data.getData('text/plain'),token=data.getData(objectMime);
  try{
   if(clipboardHere()&&(token===objectClipboard.token||(!token&&plain===objectClipboard.plain))){e.preventDefault();pasteObjects();return;}
   if(plain){e.preventDefault();pasteText(plain);}
  }catch(err){say(err.message,true);}
 });
 const closeCanvasMenu=()=>{canvasMenu.hidden=true;};
 function showCanvasMenu(event){
  if(!event.target.closest('#paper-sheet'))return;
  // Pen/touch long presses are navigation or ink, never a canvas menu.
  if(!editing&&event.button!==2&&(inkTools.has(tool)||event.pointerType==='pen'||event.pointerType==='touch')){
   event.preventDefault();return;
  }
  // Text with a highlighted range uses the existing rich-text mini toolbar;
  // a new right-click elsewhere must replace it, not fall through to Safari.
  if(!wordMenu.hidden&&event.target.closest('#paper-text-input,#paper-rich-editor'))return;
  closeWordMenu();
  event.preventDefault();
  trackCanvasCursor(event);const at=point(event);
  contextAnchor={x:Math.max(0,Math.min(canvasWidth(),at.x)),y:Math.max(0,Math.min(canvasLimit(),at.y))};
  const target=[...page().objects].reverse().find(o=>
   o.type==='region'?regionContains(o,at):o.type==='stroke'?(strokeHit(o,at,8/scale)||!!o.fill&&fillContains(o,at)):
   o.type==='shape'?shapeContains(o,at,8/scale):contains(at,o,3/scale));
  // A right-click on an existing object should select that exact object,
  // including when the pen or highlighter was the previous tool.
  if(target){
   if(editing)finishText();
   if(tool!=='select')setTool('select');
   if(!selected.has(target.id))selected=selectIds([target.id]);
   draw();
  }else{
   if(editing)finishText();
   selected.clear();draw();
  }
  const any=selected.size>0;
  const shape=any&&page().objects.some(o=>selected.has(o.id)&&o.type==='shape');
  const onlyText=any&&selected.size===1&&page().objects.some(o=>selected.has(o.id)&&o.type==='text');
  const onlyImage=selected.size===1&&target?.type==='image',onlyTable=selected.size===1&&target?.type==='table';
  const visible={
   'edit-text':onlyText,'table-edit':onlyTable,'crop':onlyImage,'image-link':onlyImage,'copy':any,'cut':any,'paste':clipboardHere(),'select-all':page().objects.length>0,'text-border':onlyText,
   duplicate:any,'layer-front':any,'layer-up':any,'layer-down':any,'layer-back':any,group:selectionGroupState(page().objects,selected).canGroup,ungroup:selectionGroupState(page().objects,selected).canUngroup,'rotate-left':shape,'rotate-right':shape,delete:any,
   'add-text':!any,'add-image':!any,'add-table':!any,'select-tool':tool!=='select','pen-tool':tool!=='pen',undo:true,redo:true
  };
  for(const button of canvasMenu.querySelectorAll('[data-context-action]')){
   button.hidden=!visible[button.dataset.contextAction];
   button.disabled=button.dataset.contextAction==='undo'?!history.canUndo:
    button.dataset.contextAction==='redo'?!history.canRedo:false;
  }
  $('#paper-context-caption').textContent=any
   ?(selected.size>1?'เลือก '+selected.size+' วัตถุ':
     ({text:'ข้อความ',shape:'รูปทรง',image:'รูปภาพ',stroke:'เส้นปากกา',table:'ตาราง'}[target?.type]||'วัตถุ'))
   :'คำสั่งบนกระดาษ';
  closeWordMenu();
  canvasMenu.hidden=false;
  const left=Math.max(8,Math.min(event.clientX,window.innerWidth-canvasMenu.offsetWidth-8));
  const top=Math.max(8,Math.min(event.clientY,window.innerHeight-canvasMenu.offsetHeight-8));
  canvasMenu.style.left=left+'px';canvasMenu.style.top=top+'px';
 }
 bind(root,'contextmenu',showCanvasMenu);
 const inkTools=new Set(['pen','highlight','eraser','straighten','shape','bucket']);
 function guardInkSelection(e){
  if(!inkTools.has(tool)||e.target.closest('input,textarea,select,[contenteditable="true"],dialog'))return;
  if(e.target.closest('#paper-sheet,.paper-bottom,.paper-header,.paper-toolbar'))e.preventDefault();
 }
 bind(root,'selectstart',guardInkSelection);
 bind(document,'selectionchange',()=>{
  if(!inkTools.has(tool)||editing)return;
  const selection=window.getSelection(),active=document.activeElement;
  if(active?.closest?.('input,textarea,[contenteditable="true"]'))return;
  if(selection&&!selection.isCollapsed&&(root.contains(selection.anchorNode)||root.contains(selection.focusNode)))selection.removeAllRanges();
 });
 bind(root,'contextmenu',guardInkSelection);
 const navigationTouches=new Map();
 let edgeFrame=0,dragPointer=null;
 function stopEdgeScroll(){cancelAnimationFrame(edgeFrame);edgeFrame=0;dragPointer=null;}
 function edgeScroll(){
  edgeFrame=0;
  if(!dragPointer||gesture?.kind!=='move'||closed||navigationTouches.size)return;
  const r=viewport.getBoundingClientRect(),e=dragPointer;
  const speed=(n,lo,hi)=>n<lo+48?-Math.min(18,(lo+48-n)/3):n>hi-48?Math.min(18,(n-hi+48)/3):0;
  const dx=speed(e.clientX,r.left,r.right),dy=speed(e.clientY,r.top,r.bottom);
  const left=viewport.scrollLeft,top=viewport.scrollTop;
  viewport.scrollLeft+=dx;viewport.scrollTop+=dy;
  if(left!==viewport.scrollLeft||top!==viewport.scrollTop)pointerMove(e);
  if(!edgeFrame&&(dx||dy))edgeFrame=requestAnimationFrame(edgeScroll);
 }
 function moveNavigation(e){
  const old=[...navigationTouches.values()];
  const previous=navigationTouches.get(e.pointerId);
  navigationTouches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const next=[...navigationTouches.values()];
  if(next.length===2&&!palmGuard){
   const distance=a=>Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);
   const r=viewport.getBoundingClientRect();
   if(!gesture&&distance(old)>0)zoomAt(zoom*distance(next)/distance(old),(next[0].x+next[1].x)/2-r.left,(next[0].y+next[1].y)/2-r.top);
  }
  viewport.scrollLeft-=e.clientX-previous.x;viewport.scrollTop-=e.clientY-previous.y;
  if(dragPointer&&gesture?.kind==='move')pointerMove(dragPointer);
 }
 function pointerDown(e){
  trackCanvasCursor(e);activity();
  // Navigation touches remain independent of a Pencil object drag.
  if(e.pointerType==='pen'&&gesture?.fingerObject){e.preventDefault();return;}
  if(e.pointerType==='pen'&&finger){finger=false;syncInputControls();}
  const bucketTap=e.pointerType==='touch'&&tool==='bucket'&&!gesture&&!pointers.size&&!navigationTouches.size&&!unsaved&&(!palmGuard||Math.min(e.width||0,e.height||0)<=90);
  if(e.pointerType==='touch'&&!bucketTap&&(!finger||unsaved||gesture?.kind==='move'&&[...pointers.values()].some(p=>p.pointerType==='pen'))&&(tool!=='text'||gesture?.kind==='move')){
   e.preventDefault();
   // Large contacts are likely a resting palm; small contacts can navigate.
   if(palmGuard&&Math.min(e.width||0,e.height||0)>90)return;
   if(tool==='pen'&&!gesture&&!navigationTouches.size&&!pointers.size&&svg.contains(e.target)&&!unsaved){
    const start=point(e);
    const hit=[...page().objects].reverse().find(o=>
     (o.type==='text'||o.type==='image')&&contains(start,o,0));
    if(hit){
     if(ink.entries.length&&!flushInk())return;
     try{writable();}catch(err){say(err.message,true);return;}
     selected=selectIds([hit.id]);
     gesture={kind:'move',fingerObject:true,start,before:page().objects.slice()};
     pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,pointerType:'touch'});
     svg.setPointerCapture(e.pointerId);draw();return;
    }
   }
   navigationTouches.set(e.pointerId,{x:e.clientX,y:e.clientY});
   svg.setPointerCapture(e.pointerId);return;
  }
  // The phone's More drawer must never remain over the paper after the user
  // starts working with a tool or selects a shape/text box.
  if(root.classList.contains('paper-mobile-tools-expanded'))collapsePhoneMore();
  if(inkTools.has(tool)){
   const selection=window.getSelection();
   if(selection&&!selection.isCollapsed&&root.contains(selection.anchorNode))selection.removeAllRanges();
  }
  if(e.pointerType==='pen'&&inkTools.has(tool)){
   // A palm already resting on the sheet must not turn the pen into a pinch.
   for(const [id,contact] of pointers){
    if(contact.pointerType!=='touch')continue;
    pointers.delete(id);
    if(svg.hasPointerCapture(id))svg.releasePointerCapture(id);
    gesture=null;cancelSmartTimer();
   }
  }
  // Resting hands are often interpreted as a two-finger pinch by the browser.
  // Ignore touch contact on the page while protected or immediately after pen use.
  const cell=e.target.closest('[data-table-row][data-table-col]');
  if(cell&&['select','text'].includes(tool)&&!multiSelect&&!e.shiftKey&&e.isPrimary!==false&&e.button===0){
   const item=page().objects.find(o=>o.id===cell.closest('[data-object]').dataset.object);
   if(item&&!(tool==='select'&&item.groupId)){e.preventDefault();try{tableUI.open(item,Number(cell.dataset.tableRow),Number(cell.dataset.tableCol));}catch(err){say(err.message,true);}return;}
  }
  const guardedTextTap=e.pointerType==='touch'&&palmGuard&&tool==='text'&&e.isPrimary!==false&&!multiSelect&&page().objects.some(o=>o.type==='text'&&contains(point(e),o,2));
  if(e.pointerType==='touch'&&((palmGuard&&!guardedTextTap&&!(['select','hand','bucket'].includes(tool)&&e.isPrimary!==false))||[...pointers.values()].some(p=>p.pointerType==='pen'))){if(e.cancelable)e.preventDefault();return;}
  if(e.target.closest('[data-word-link],[data-word-file]')&&['text','select','hand'].includes(tool)&&!multiSelect&&!e.shiftKey)return;
  wordSelection=null;
  if(e.pointerType==='mouse'&&e.button!==0)return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,pointerType:e.pointerType});
  if(pointers.size===2&&gesture?.image){
   const [a,b]=[...pointers.values()];gesture={kind:'image-pinch',image:gesture.preview?.find(o=>o.id===gesture.image.id)||gesture.image,before:gesture.before,distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),cx:(a.x+b.x)/2,cy:(a.y+b.y)/2};
   svg.setPointerCapture(e.pointerId);e.preventDefault();return;
  }
  if(pointers.size===2){finishText();const [a,b]=[...pointers.values()];gesture={kind:'pinch',distance:Math.hypot(a.x-b.x,a.y-b.y),zoom,cx:(a.x+b.x)/2,cy:(a.y+b.y)/2};scheduleDraw();svg.setPointerCapture(e.pointerId);e.preventDefault();return;}
  if(pointers.size>2)return;
  const p=point(e);finishText();e.preventDefault();svg.setPointerCapture(e.pointerId);
  const rulerHit=e.target.closest('[data-ruler]');
  if(ruler.active&&rulerHit){
   gesture={kind:rulerHit.dataset.ruler==='rotate'?'ruler-rotate':'ruler-move',
    start:p,startX:ruler.x,startY:ruler.y,startAngle:ruler.angle};
   return;
  }
  if(tool==='hand'||unsaved&&e.pointerType==='touch'||e.pointerType==='touch'&&!finger&&['pen','highlight','eraser','straighten','shape'].includes(tool)){gesture={kind:'pan',px:e.clientX,py:e.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};return;}
  if(unsaved){say(draftReason,true);return;}
  if((!['pen','highlight','straighten','select'].includes(tool)||tool==='select'&&ink.entries.length)&&!flushInk())return;
  try{writable();}catch(err){say(err.message,true);return;}
  if(tool==='bucket'){gesture={kind:'bucket',start:p,px:e.clientX,py:e.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};return;}
  if((tool==='select'||tool==='text')&&(e.shiftKey||multiSelect)){
   tool='select';
   const hit=[...page().objects].reverse().find(o=>o.type==='region'?regionContains(o,p):o.type==='stroke'?(strokeHit(o,p,8)||!!o.fill&&fillContains(o,p)):(o.type==='shape'?shapeContains(o,p,8):contains(p,o,0)));
   if(hit){
    const alreadySelected=selected.has(hit.id);
    selected=selectIds([...selected,hit.id]);
    gesture={kind:'move',start:p,before:page().objects.slice(),multiTap:hit.id,alreadySelected,px:e.clientX,py:e.clientY};
   }
   draw();return;
  }
  if(tool==='text'&&!e.target.closest('[data-edge]')){
   const existing=[...page().objects].reverse().find(o=>o.type==='text'&&contains(p,o,2));
   if(existing){
    const host=svg.querySelector('[data-object="'+CSS.escape(existing.id)+'"]');
    const pos=document.caretPositionFromPoint?.(e.clientX,e.clientY);
    const range=pos?null:document.caretRangeFromPoint?.(e.clientX,e.clientY);
    const node=pos?.offsetNode||range?.startContainer;let offset=null;
    if(node&&host?.contains(node)){const prefix=document.createRange();prefix.selectNodeContents(host);prefix.setEnd(node,pos?.offset??range.startOffset);offset=Math.min(existing.text.length,prefix.toString().length);}
    startText(existing,offset);return;
   }
  }
  if(['text','select'].includes(tool)){
   const edge=e.target.closest('[data-edge]')?.dataset.edge;
   const hit=edge?page().objects.find(o=>selected.has(o.id)&&(o.type==='image'||o.type==='shape')):[...page().objects].reverse().find(o=>o.type==='region'?regionContains(o,p):o.type==='stroke'?(strokeHit(o,p,8)||!!o.fill&&fillContains(o,p)):(o.type==='shape'?shapeContains(o,p,8):contains(p,o,0)));
   if(hit?.type==='shape'&&edge){selected=new Set([hit.id]);gesture={kind:'shape-resize',edge,shape:hit,start:p,before:page().objects.slice()};draw();return;}
   if(hit?.type==='image'&&!(tool==='select'&&hit.groupId)&&(edge||tool==='text'||selected.size<=1||!selected.has(hit.id))){
    selected=new Set([hit.id]);gesture={kind:edge?'image-resize':'move',edge,image:hit,start:p,before:page().objects.slice()};if(!edge)dragPointer={pointerId:e.pointerId,pointerType:e.pointerType,clientX:e.clientX,clientY:e.clientY,preventDefault(){}};draw();return;
   }
  }
  if(tool==='text'){
   const table=[...page().objects].reverse().find(o=>o.type==='table'&&contains(p,o));
   if(table){selected=new Set([table.id]);tableUI.open(table);draw();return;}
   const target=findTextToContinue(p);
   startText(target||{id:uid(),type:'text',x:Math.min(p.x,canvasWidth()-32),y:Math.min(p.y,canvasLimit()-Math.ceil(fontSize*1.5)),w:32,h:Math.ceil(fontSize*1.5),text:'',size:fontSize,color:defaultTextColor,bold});
   if(target)say('กำลังเขียนต่อในกล่องเดิม · เขียนจากเคอร์เซอร์ได้เลย');
   return;
  }
  if(tool==='select'){
   const box=bounds(page().objects.filter(o=>selected.has(o.id)));
   if(box&&contains(p,{x:box.x+box.w-15,y:box.y+box.h-15,w:30,h:30})){gesture={kind:'resize',start:p,before:page().objects.slice(),box};return;}
   const hit=[...page().objects].reverse().find(o=>o.type==='region'?regionContains(o,p):o.type==='stroke'?(strokeHit(o,p,8)||!!o.fill&&fillContains(o,p)):(o.type==='shape'?shapeContains(o,p,8):contains(p,o,0)));
   if(hit){if(!selected.has(hit.id))selected=selectIds([hit.id]);gesture={kind:'move',start:p,before:page().objects.slice()};dragPointer={pointerId:e.pointerId,pointerType:e.pointerType,clientX:e.clientX,clientY:e.clientY,preventDefault(){}};}
   else if(box&&selectionGroupState(page().objects,selected).single&&contains(p,box)){gesture={kind:'move',start:p,before:page().objects.slice()};dragPointer={pointerId:e.pointerId,pointerType:e.pointerType,clientX:e.clientX,clientY:e.clientY,preventDefault(){}};}
   else{selected.clear();gesture={kind:'lasso',points:[p]};}draw();return;
  }
  if(tool==='shape'){
   const kind=$('#paper-shape').value;
   const join=isJoinable({type:'shape',kind})&&kind!=='branch3';
   gesture={kind:'shape',id:uid(),shape:kind,start:join?snapLinePoint(p,page().objects,10/scale):p,join,color,width,lineStyle};
   return;
  }
  if(tool==='eraser'){gesture={kind:'erase',eraseMode:eraserKind,last:p,before:page().objects.slice(),preview:copy(page().objects)};sweepErase(gesture,p);scheduleDraw();return;}
  const snapped=tool==='pen'&&tip==='fine'?rulerSnap(p,ruler):null,initial=snapped||p;
  gesture={kind:'stroke',id:uid(),tool:tool==='straighten'?'pen':tool,straighten:tool==='straighten',color,width:tool==='highlight'?highlighterSize:width,...(inkTool()?{tip,opacity:inkOpacity}:{}),
   points:[[initial.x,initial.y,e.pointerType==='pen'&&e.pressure>0?Math.min(1,e.pressure):.5]],
   rulerEdge:snapped?.edge||0,pointer:e.pointerId};
  scheduleDraw();
 }
 function pointerMove(e){
  trackCanvasCursor(e);
  if(navigationTouches.has(e.pointerId)||pointers.has(e.pointerId))activity();
  if(navigationTouches.has(e.pointerId)){e.preventDefault();moveNavigation(e);return;}
  if(gesture?.kind==='move'&&pointers.has(e.pointerId)){
   dragPointer={pointerId:e.pointerId,pointerType:e.pointerType,clientX:e.clientX,clientY:e.clientY,preventDefault(){}};
   if(!edgeFrame)edgeFrame=requestAnimationFrame(edgeScroll);
  }
  if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,pointerType:e.pointerType});if(!gesture)return;e.preventDefault();
  if(gesture.multiTap&&!gesture.moved){
   if(Math.hypot(e.clientX-gesture.px,e.clientY-gesture.py)<4)return;
   gesture.moved=true;
  }
  if(gesture.kind==='image-pinch'){
   const [a,b]=[...pointers.values()];if(!b)return;
   const o=gesture.image,f=Math.min(2700/o.w,3819/o.h,Math.max(12/Math.min(o.w,o.h),Math.hypot(a.x-b.x,a.y-b.y)/gesture.distance));
   const w=o.w*f,h=o.h*f;
   const x=Math.max(-900,Math.min(1800,o.x+(o.w-w)/2+((a.x+b.x)/2-gesture.cx)/scale));
   const y=Math.max(-PAGE_H,Math.min(canvasLimit()-h,o.y+(o.h-h)/2+((a.y+b.y)/2-gesture.cy)/scale));
   gesture.preview=gesture.before.map(item=>item.id===o.id?{...o,x,y,w,h}:item);scheduleDraw();return;
  }
  if(gesture.kind==='pinch'&&pointers.size>=2){const [a,b]=[...pointers.values()],r=viewport.getBoundingClientRect(),cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;zoomAt(gesture.zoom*Math.hypot(a.x-b.x,a.y-b.y)/Math.max(10,gesture.distance),cx-r.left,cy-r.top);viewport.scrollLeft-=cx-gesture.cx;viewport.scrollTop-=cy-gesture.cy;gesture.cx=cx;gesture.cy=cy;return;}
  if(gesture.kind==='bucket'&&e.pointerType==='touch'&&Math.hypot(e.clientX-gesture.px,e.clientY-gesture.py)>8)gesture.kind='pan';
  if(gesture.kind==='pan'){viewport.scrollLeft=gesture.left-(e.clientX-gesture.px);viewport.scrollTop=gesture.top-(e.clientY-gesture.py);return;}
  const p=point(e);
  if(gesture.kind==='ruler-move'){
   ruler.x=Math.max(30,Math.min(canvasWidth()-30,gesture.startX+p.x-gesture.start.x));
   ruler.y=Math.max(30,Math.min(canvasLimit()-30,gesture.startY+p.y-gesture.start.y));scheduleDraw();return;
  }
  if(gesture.kind==='ruler-rotate'){
   ruler.angle=Math.round(Math.atan2(p.y-ruler.y,p.x-ruler.x)*180/Math.PI/5)*5; scheduleDraw();return;
  }
  if(gesture.kind==='shape'){
   gesture.object=makeShape(gesture.id,gesture.shape,gesture.start,gesture.join?snapLinePoint(p,page().objects,10/scale):p,gesture.color,gesture.width,gesture.lineStyle);
  }else if(gesture.kind==='stroke'){
   const samples=e.getCoalescedEvents?.(),rect=svg.getBoundingClientRect();
   for(const sample of samples?.length?[...samples,e]:[e]){
    const pt=point(sample,rect),target=gesture.rulerEdge?rulerProject(pt,ruler,gesture.rulerEdge):pt;
    addInkSample(gesture.points,target.x,target.y,sample.pressure,{pen:sample.pointerType==='pen'});
   }
   scheduleSmartHold(gesture);
  }else if(gesture.kind==='erase')sweepErase(gesture,p);
  else if(gesture.kind==='lasso')gesture.points.push(p);
  else if(gesture.kind==='move'){
   const targets=gesture.moveTargets??=gesture.before.filter(o=>!selected.has(o.id));
   const groupBounds=gesture.moveBounds??=bounds(gesture.before.filter(o=>selected.has(o.id)));
   const dx=groupBounds?Math.max(-groupBounds.x,Math.min(canvasWidth()-groupBounds.x-groupBounds.w,p.x-gesture.start.x)):0;
   const dy=groupBounds?Math.max(-groupBounds.y,Math.min(canvasLimit()-groupBounds.y-groupBounds.h,p.y-gesture.start.y)):0;
   if(selected.size>1&&groupBounds){gesture.groupDelta={x:dx,y:dy};ensureCanvasHeight(groupBounds.y+groupBounds.h+dy);}
   gesture.preview=gesture.before.map(o=>{
    if(!selected.has(o.id))return o;
    if(selected.size>1)return {...o,x:o.x+dx,y:o.y+dy};
    const moved={...o,x:Math.max(-PAGE_W,-o.w/2,Math.min(canvasWidth()-o.w/2,o.x+p.x-gesture.start.x)),y:Math.max(-PAGE_H,-o.h/2,Math.min(canvasLimit()-o.h/2,o.y+p.y-gesture.start.y))};
    ensureCanvasHeight(moved.y+moved.h);
    const snapped=selected.size===1?snapMovedLine(moved,targets,10/scale):moved;
    const result={...snapped,x:Math.max(-PAGE_W,snapped.x),y:Math.max(-PAGE_H,Math.min(canvasLimit()-snapped.h,snapped.y))};
    if(result.w===o.w&&result.h===o.h)gesture.groupDelta={x:result.x-o.x,y:result.y-o.y};else gesture.groupDelta=null;
    return result;
   });
  }
  else if(gesture.kind==='image-resize')gesture.preview=gesture.before.map(o=>o.id===gesture.image.id?resizeImage(o,gesture.edge,p.x-gesture.start.x,p.y-gesture.start.y):o);
   else if(gesture.kind==='shape-resize')gesture.preview=gesture.before.map(o=>o.id===gesture.shape.id?resizeShape(o,gesture.edge,p.x-gesture.start.x,p.y-gesture.start.y):o);
  else if(gesture.kind==='resize'){
   const b=gesture.box,dx=p.x-gesture.start.x,dy=p.y-gesture.start.y;
   const desired=Math.max(.15,Math.min(4,Math.max((p.x-b.x)/Math.max(1,b.w),(p.y-b.y)/Math.max(1,b.h))));
   const f=Math.min(desired,Math.max(.01,(canvasWidth()-b.x)/Math.max(1,b.w)),Math.max(.01,(canvasLimit()-b.y)/Math.max(1,b.h)));
   gesture.preview=gesture.before.map(o=>{
    if(!selected.has(o.id))return o;
    if(selected.size>1){const next=scaleGroupObject(o,b,f);ensureCanvasHeight(next.y+next.h);return next;}
    if(o.type==='text'){
     // Dragging the corner changes only the editable box dimensions.
     // Font size and per-word formatting are deliberately untouched.
     const next={...o,w:Math.max(32,Math.min(canvasWidth()-o.x,o.w+dx)),h:Math.max(o.size*1.5,Math.min(canvasLimit()-o.y,o.h+dy))};
     ensureCanvasHeight(next.y+next.h);return next;
    }
    return {...o,x:b.x+(o.x-b.x)*f,y:b.y+(o.y-b.y)*f,w:Math.max(1,o.w*f),h:Math.max(1,o.h*f)};
   });
  }
  scheduleDraw();
 }
 async function fillAt(at){
  const request=++bucketRequest,source=page(),color=bucketColor,opacity=bucketOpacity,clear=bucketClear;
  const existing=[...source.objects].reverse().find(o=>regionContains(o,at)||o.fill&&fillContains(o,at));
  if(clear){
   if(!existing){say('ไม่มีสีพื้นตรงที่แตะ');return;}
   if(change(p=>{if(existing.type==='region')p.objects=p.objects.filter(o=>o.id!==existing.id);else setBucketFill(p.objects.find(o=>o.id===existing.id),null);}))say('ล้างสีพื้นแล้ว · ย้อนกลับได้');return;
  }
  say('กำลังตรวจขอบเขตพื้นที่…');
  try{
   const region=await computeRegion(source.objects,at);
   if(closed||request!==bucketRequest||page()!==source||pendingEdits()||gesture||editing||tool!=='bucket')return;
   if(!region){say('ยังไม่พบพื้นที่ปิด · ลองเชื่อมช่องว่างหรือแตะด้านในอีกครั้ง',true);return;}
   const same=[...source.objects].reverse().find(o=>o.type==='region'&&o.x===region.x&&o.y===region.y&&o.w===region.w&&o.h===region.h&&samePaperValue(o.contours,region.contours));
   if(change(p=>{
    if(same){const o=p.objects.find(o=>o.id===same.id);o.color=color;o.opacity=opacity;}
    else p.objects.push({id:uid(),type:'region',...region,color,opacity});
   }))say('เติมสีพื้นที่ปิดแล้ว · ย้อนกลับได้');
  }catch(err){if(!closed&&request===bucketRequest)say(err.message||'เติมสีไม่สำเร็จ',true);}
 }
 function sweepErase(g,p){g.preview=g.preview.filter(o=>!eraserTargetHit(o,g.last,p,g.eraseMode,10/scale));g.last=p;}
 function pointerUp(e){
  activity();
  if(navigationTouches.delete(e.pointerId)){if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);return;}
  if(dragPointer?.pointerId===e.pointerId)stopEdgeScroll();
  if(!pointers.has(e.pointerId))return;const g=gesture;
  cancelSmartTimer();
  if(g?.kind==='stroke'&&e.type==='pointercancel')livePaper.cancel(pageId,g.id);
  if(g?.kind==='erase'&&e.type==='pointerup')sweepErase(g,point(e));
  if(g?.kind==='stroke'&&e.type==='pointerup'){const p=point(e),to=g.rulerEdge?rulerProject(p,ruler,g.rulerEdge):p;addInkSample(g.points,to.x,to.y,e.pressure,{final:true,pen:e.pointerType==='pen'});}
  pointers.delete(e.pointerId);if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);
  if(g?.kind==='pinch'){if(pointers.size<2)gesture=null;return;}
  gesture=null;
  if(g?.kind==='bucket'){
   if(e.type==='pointerup'&&Math.hypot(point(e).x-g.start.x,point(e).y-g.start.y)<12/scale){
    fillAt(point(e));
   }return;
  }
  if(g?.multiTap&&!g.moved&&g.alreadySelected&&e.type==='pointerup')for(const member of selectIds([g.multiTap]))selected.delete(member);
  // Mouse clicks can lose their native dblclick event when the SVG rerenders
   // its selection outline between clicks. Detect the same object twice.
   if(e.type==='pointerup'&&e.pointerType==='mouse'&&['select','hand'].includes(tool)
      &&(g?.kind==='move'&&!g.preview||g?.kind==='pan')){
    const at=point(e),hit=[...page().objects].reverse().find(o=>o.type==='text'&&contains(at,o,4/scale));
    const previous=lastMouseTextTap,now=Date.now();
    lastMouseTextTap=hit?{id:hit.id,time:now,x:at.x,y:at.y}:null;
    if(hit&&previous?.id===hit.id&&now-previous.time<550&&Math.hypot(at.x-previous.x,at.y-previous.y)<15){
     lastMouseTextTap=null;
     if(tool==='hand')setTool('select');
     startText(hit);return;
    }
   }
   // iOS does not reliably dispatch dblclick on SVG. Two short taps on the
   // same text enter inline editing, without treating drags as taps.
   if(e.type==='pointerup'&&tool==='select'&&['touch','pen'].includes(e.pointerType)&&g?.kind==='move'&&!g.preview){
    const at=point(e),hit=[...page().objects].reverse().find(o=>o.type==='text'&&contains(at,o,4));
    const now=Date.now(),prior=lastTextTap;
    lastTextTap=hit?{id:hit.id,time:now,x:at.x,y:at.y}:null;
    if(hit&&prior?.id===hit.id&&now-prior.time<420&&Math.hypot(at.x-prior.x,at.y-prior.y)<28){
     lastTextTap=null;startText(hit);return;
    }
   }
   if(g?.kind==='stroke'&&e.type!=='pointercancel'){
   let result,branches;
   if(g.straighten){
    // The old implementation connected the first/last samples as a line,
    // destroying circles whenever the stroke began and ended together.
    // Recognize the whole gesture when the Pencil is lifted instead.
    const found=recognizeDrawnShape(g.points);
    const segments=diagramSegments(g.points);
    // Keep recognition of closed outlines. Open corners and retraced branches
    // are represented by individual lines so the next stroke can snap to them.
    if(segments&&(!found||found.kind==='line'||hasBranchJunction(segments))){
     branches=segments.map(({start,end})=>{
      const horizontal=start.y===end.y;
      const a=snapLinePoint(start,page().objects,8/scale),b=snapLinePoint(end,page().objects,8/scale);
      const level=horizontal?(a!==start?a.y:b!==end?b.y:start.y):(a!==start?a.x:b!==end?b.x:start.x);
      return makeShape(uid(),'line',horizontal?{x:a.x,y:level}:{x:level,y:a.y},horizontal?{x:b.x,y:level}:{x:level,y:b.y},g.color,g.width,lineStyle);
     });
    }else if(found){
     result=makeShape(uid(),found.kind,found.start,found.end,g.color,g.width,lineStyle);
     if(found.inverted)result.inverted=true;
    }
    else if(g.snap)result=g.snap;
   }
   else if(g.snap)result=g.snap;
   else if(g.rulerEdge&&g.points.length>1){
    const first=g.points[0],last=g.points.at(-1);
    result=makeShape(uid(),'line',{x:first[0],y:first[1]},{x:last[0],y:last[1]},g.color,g.width,lineStyle);
   }
   if(branches||result||!(g.points.length>1||g.tip))livePaper.cancel(pageId,g.id);
   if(branches)change(p=>p.objects.push(...branches));
   else if(result)change(p=>p.objects.push(result));
   else if(g.points.length>1||g.tip){const stroke=strokeObject(g.points,{tool:g.tool,color:g.color,width:g.width,...(g.tip?{tip:g.tip,opacity:g.opacity}:{})});cancelAnimationFrame(raf);raf=0;stroke.id=g.id;livePaper.preview(pageId,g.id,()=>inkPreview(g),true);queueStroke(stroke);return;}
  }
  else if(g?.kind==='shape'&&e.type==='pointerup'){
   const end=point(e);
   if(Math.hypot(end.x-g.start.x,end.y-g.start.y)>2){
    const shape=makeShape(g.id,g.shape,g.start,g.join?snapLinePoint(end,page().objects,10/scale):end,g.color,g.width,g.lineStyle);
    if(change(p=>p.objects.push(shape))){tool='select';activePanel='select';selected=new Set([shape.id]);$('#paper-geometry-menu').open=false;setShapesOpen(false);showTextRibbon();}
   }
  }
  else if(g?.preview&&e.type!=='pointercancel'){if(g.kind==='move'&&stageMove(g))return;change(p=>{p.objects=g.preview;});}
  else if(g?.kind==='lasso'){selected=new Set(page().objects.filter(o=>o.type==='stroke'?o.points.some(pt=>inPolygon({x:o.x+pt[0]*o.w,y:o.y+pt[1]*o.h},g.points)):inPolygon({x:o.x+o.w/2,y:o.y+o.h/2},g.points)).map(o=>o.id));}
  if(g?.kind==='pan')return;
  draw();if(pendingRemote)refresh(space);
 }
 bind(svg,'click',e=>{
  const link=e.target.closest('[data-word-link],[data-word-file]');if(!link)return;
  if(!['text','select','hand'].includes(tool)||multiSelect||e.shiftKey){e.preventDefault();return;}
  if(link.dataset.wordFile){
   const file=currentNote()?.files?.find(f=>f.id===link.dataset.wordFile);
   if(file)openNoteFile(file,space).catch(err=>say(err.message,true));else say('ไฟล์แนบนี้ถูกลบแล้ว',true);
  }
 });
 // Capture navigation on the entire viewport, including margins around the sheet.
 bind(viewport,'pointerdown',e=>{
  if(e.pointerType==='touch'&&(!finger||unsaved||gesture?.kind==='move')&&!editing&&(tool!=='text'||gesture?.kind==='move')){
   pointerDown(e);e.stopPropagation();
  }
 },true);
 // Safari also needs cancellation of native Touch Events to suppress selection
 // and Quick Note callouts. Keep normal selection in actual text editors.
 const guardNativeTouch=e=>{
  if(editing||tool==='text'||e.target.closest('button,a,input,textarea,select,[contenteditable="true"]'))return;
  if(e.cancelable)e.preventDefault();
 };
 bind(viewport,'touchstart',guardNativeTouch,{passive:false});
 bind(viewport,'touchmove',guardNativeTouch,{passive:false});
 bind(svg,'pointerdown',pointerDown);
 bind(viewport,'pointermove',pointerMove);bind(viewport,'pointerup',pointerUp);bind(viewport,'pointercancel',pointerUp);
 bind(svg,'lostpointercapture',e=>{navigationTouches.delete(e.pointerId);if(dragPointer?.pointerId===e.pointerId)stopEdgeScroll();if(pointers.delete(e.pointerId)){if(gesture?.kind==='stroke')livePaper.cancel(pageId,gesture.id);cancelSmartTimer();gesture=null;scheduleDraw();}});
 function editFromDesktopDoubleClick(e){
   if(editing||!['select','text','hand'].includes(tool))return false;
   // Resolve the text by page coordinates instead of the event's SVG child,
   // which may have been re-rendered after the first click.
   const p=point(e);
   const o=[...page().objects].reverse().find(item=>
    (item.type==='text'||item.type==='table')&&contains(p,item,3/scale));
   if(!o)return false;
   e.preventDefault();
   if(tool==='hand')setTool('select');
   if(o.type==='table')tableUI.open(o);else startText(o);
   return true;
 }
 bind(svg,'dblclick',e=>{editFromDesktopDoubleClick(e);});
 bind(svg,'click',e=>{
  // Some desktop browsers dispatch the second click but not dblclick when
  // the selection rectangle is replaced on the first click.
  if(e.detail>=2)editFromDesktopDoubleClick(e);
 });
 bind(viewport,'wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();const r=viewport.getBoundingClientRect();zoomAt(zoom*Math.exp(-e.deltaY*.005),e.clientX-r.left,e.clientY-r.top);}},{passive:false});
 async function chooseImageLayout(count){
  const d=$('#paper-image-layout-dialog');
  $('#paper-image-layout-count').textContent='เลือกวิธีวาง '+count+' ภาพ ตามลำดับไฟล์ที่เลือก';
  d.returnValue='cancel';const closed=new Promise(resolve=>d.addEventListener('close',resolve,{once:true}));d.showModal();await closed;
  return ['vertical','horizontal'].includes(d.returnValue)?d.returnValue:null;
 }
 async function insertImages(files,anchor=placement()){
  files=files.filter(f=>/^image\/(png|jpeg|webp|gif)$/.test(f.type));
  if(!files.length)return;
  if(loadingImages||$('#paper-image-layout-dialog').open){say('กำลังนำเข้ารูปชุดก่อนหน้า กรุณาให้เสร็จก่อน',true);return;}
  finishText();loadingImages++;let n=0;const pending=[];
  try{
   const direction=files.length>1?await chooseImageLayout(files.length):'vertical';if(!direction||closed)return;
   if(pageId!==anchor.pageId)throw Error('เปลี่ยนหน้ากระดาษแล้ว กรุณาเลือกตำแหน่งแทรกรูปใหม่');
   writable();say('กำลังตรวจขนาดรูป '+files.length+' ภาพ…');
   for(const file of files){
    const url=URL.createObjectURL(file),item={file,url};pending.push(item);
    const img=new Image();img.src=url;await img.decode();if(closed)return;
    const w=Math.min(620,img.naturalWidth),h=Math.min(900,w*img.naturalHeight/img.naturalWidth);
    item.w=h*img.naturalWidth/img.naturalHeight;item.h=h;
   }
   const positions=layoutImages(pending,anchor,canvasWidth(),canvasLimit(),direction);
   for(const [i,item] of pending.entries()){
    if(closed||pageId!==anchor.pageId)throw Error('เปลี่ยนหน้ากระดาษแล้ว กรุณาเลือกตำแหน่งแทรกรูปใหม่');
    writable();say('กำลังนำเข้ารูป '+(i+1)+' / '+files.length+'…');
    const imageId=await space.uploadImage(item.file);if(closed)return;
    if(pageId!==anchor.pageId)throw Error('เปลี่ยนหน้ากระดาษแล้ว กรุณาแทรกรูปใหม่');
    const at=positions[i];ensureCanvasHeight(at.y+at.h);
    images.set(imageId,item.url);item.retained=true;imageVersion++;
    const o={id:uid(),type:'image',...at,imageId};
    if(!change(p=>p.objects.push(o)))throw Error('บันทึกตำแหน่งภาพไม่สำเร็จ กรุณาตรวจสถานะการบันทึก');
    n++;selected=new Set([o.id]);tool='select';activePanel='select';collapsePhoneMore();draw();
   }
   say('นำเข้า '+n+' ภาพแล้ว · เก็บในเครื่องและรอซิงก์');
  }catch(err){say('นำเข้าแล้ว '+n+' / '+files.length+' ภาพ · '+err.message,true);}
  finally{for(const item of pending)if(!item.retained)URL.revokeObjectURL(item.url);loadingImages--;}
 }
 bind($('#paper-image-file'),'change',e=>{const at=filePlacement||placement();filePlacement=null;insertImages([...e.target.files],at);e.target.value='';});
 bind(svg,'dragover',e=>e.preventDefault());bind(svg,'drop',e=>{e.preventDefault();insertImages([...e.dataTransfer.files],{pageId,...point(e)});});

 function fileList(){
  const files=currentNote()?.files||[];
  $('#paper-file-list').innerHTML=files.map(f=>`<li><button data-preview="${f.id}">${esc(f.name)}</button> <button data-tab="${f.id}">↗ เปิดแท็บใหม่</button><button data-download="${f.id}">ดาวน์โหลด</button><button data-remove="${f.id}" aria-label="ลบ ${esc(f.name)}">ลบ</button></li>`).join('');
 }
 function updateFiles(fn){
  writable();const book=copy(space.notebook()),target=book.notes.find(n=>n.id===id);
  const before=target.files||[];target.files=fn(before);
  const removed=new Set(before.filter(f=>!target.files.some(next=>next.id===f.id)).map(f=>f.id));
  if(removed.size)for(const p of target.paper?.pages||[])for(const o of p.objects)if(o.links)o.links=o.links.filter(link=>!removed.has(link.fileId));
  target.updatedAt=new Date().toISOString();space.saveNotebook(book);fileList();
 }
 bind($('#paper-doc-file'),'change',async e=>{
  const input=e.target,file=input.files[0];if(!file)return;
  input.disabled=true;const status=$('#paper-file-status');
  try{status.textContent='กำลังอัปโหลดเอกสาร…';const item=await readAttachment(file,space);if(closed)return;updateFiles(files=>[...files,item]);status.textContent='แนบไฟล์แล้ว · รอซิงก์สมุด';}
  catch(err){status.textContent=err.message;}finally{input.value='';input.disabled=false;}
 });
 bind($('#paper-file-list'),'click',async e=>{
  const {download,remove,preview,tab}=e.target.dataset,file=currentNote()?.files?.find(f=>f.id===(download||remove||preview||tab));if(!file)return;
  try{if(preview)await openNoteFile(file,space);else if(tab)await openNoteFileTab(file,space);else if(download)await downloadAttachment(file,space);else {
   const dialog=$('#paper-files');dialog.close();
   const confirmed=await confirmNoteDelete(file.name,'ไฟล์แนบ');
   if(closed)return;
   dialog.showModal();if(confirmed)updateFiles(files=>files.filter(f=>f.id!==remove));
  }}
  catch(err){$('#paper-file-status').textContent=err.message;}
 });
 bind(root,'click',async e=>{
  const b=e.target.closest('button');if(!b||!root.contains(b))return;
  try{
   if(b.dataset.contextAction){
    const cmd=b.dataset.contextAction;closeCanvasMenu();
    if(cmd==='copy'||cmd==='cut'){clipboardCommand(cmd);return;}
    if(cmd==='paste'){pasteObjects(contextAnchor);return;}
    if(cmd==='select-all'){selectAllObjects();return;}
    if(cmd==='text-border'){$('#paper-text-border-toggle').click();return;}
    if(['table-edit','crop','image-link','add-image','add-table'].includes(cmd)){const action=({'add-image':'image','add-table':'table'})[cmd]||cmd;$('[data-paper="'+action+'"]').click();return;}
    if(cmd.startsWith('layer-')){reorderSelection(cmd);return;}
    if(cmd==='group'||cmd==='ungroup'){root.querySelector('[data-paper="'+cmd+'"]').click();return;}
    if(cmd==='duplicate'||cmd==='delete'){root.querySelector('[data-paper="'+(cmd==='duplicate'?'duplicate':'delete-object')+'"]')?.click();return;}
    if(cmd==='rotate-left'||cmd==='rotate-right'){
     const delta=cmd==='rotate-left'?-15:15;
     change(p=>p.objects.forEach(o=>{if(selected.has(o.id)&&o.type==='shape')o.angle=shapeAngle((o.angle||0)+delta);}));
     return;
    }
    if(cmd==='edit-text'){
     const o=page().objects.find(o=>selected.has(o.id)&&o.type==='text');
     if(o){setTool('text');startText(o);}
     return;
    }
    if(cmd==='add-text'){
     setTool('text');
     startText({id:uid(),type:'text',
      x:Math.min(canvasWidth()-32,Math.max(0,contextAnchor.x)),
      y:Math.min(canvasLimit()-Math.ceil(fontSize*1.5),Math.max(0,contextAnchor.y)),
      w:32,h:Math.ceil(fontSize*1.5),text:'',size:fontSize,color:defaultTextColor,bold});
     return;
    }
    if(cmd==='select-tool'||cmd==='pen-tool'){setTool(cmd==='select-tool'?'select':'pen');return;}
    if(cmd==='undo'||cmd==='redo'){root.querySelector('[data-paper="'+cmd+'"]')?.click();return;}
    return;
   }
   if(b.dataset.textAlign&&!editing){
    change(p=>{for(const o of p.objects)if(selected.has(o.id)&&o.type==='text')o.align=b.dataset.textAlign;});return;
   }
   if(b.dataset.textAlign&&editing){
    if(currentWordSelection()){applyWordFormat('align',b.dataset.textAlign);return;}
    if(!editing.align)editing.alignWidth=parseFloat((editing.rich?rich:textarea).style.width);
    editing.align=b.dataset.textAlign;
    textarea.style.textAlign=rich.style.textAlign=editing.align;
    if(editing.rich)fitRichBox();else fitTextBox();
    finishText(true);textRibbonState();return;
   }
   if(b.dataset.wordFormat){applyWordFormat(b.dataset.wordFormat);return;}
   if(b.dataset.wordColor){applyWordFormat('color',b.dataset.wordColor);return;}
   if(b.dataset.wordStep){
    const size=textSize(Number($('#paper-word-size').value)+Number(b.dataset.wordStep),editing?.object?.size||fontSize);
    $('#paper-word-size').value=size;applyWordFormat('size',size);return;
   }
   const readOnlyActions=['save','draft','discard-draft','pages','hand','zoom-in','zoom-out','fit','shortcuts','info','page-settings','ruler','ruler-minus','ruler-plus','ruler-zero','print-pages','object-copy','select'];
   if(unsaved&&!readOnlyActions.includes(b.dataset.paper)&&!b.dataset.paperPage)throw Error(draftReason||'มีงานค้าง กรุณาบันทึกหรือสำรองก่อนทำรายการต่อ');
   if(pendingEdits()&&!['pen','highlight','hand','select','zoom-in','zoom-out','fit','save','draft','discard-draft'].includes(b.dataset.paper)&&!flushInk())return;
   if(b.dataset.paperPage){finishText();pageId=b.dataset.paperPage;selected.clear();viewport.scrollTop=0;if(window.matchMedia('(max-width:720px)').matches)setPagesOpen(false);draw();thumbs();return;}
   if(b.hasAttribute('data-open-shapes')){setShapesOpen($('#paper-shapes-popup').hidden);return;}
   if(b.hasAttribute('data-shapes-close')){setShapesOpen(false);return;}
   if(b.dataset.eraserKind){
    if(!['stroke','shape','text'].includes(b.dataset.eraserKind))return;
    eraserKind=b.dataset.eraserKind;
    for(const item of eraserMenu.querySelectorAll('[data-eraser-kind]'))
     item.setAttribute('aria-pressed',String(item.dataset.eraserKind===eraserKind));
    setTool('eraser');
    eraserButton.title='ยางลบ · '+({stroke:'ลบเส้นปากกา',shape:'ลบรูปทรง',text:'ลบข้อความ'})[eraserKind];
    say('ยางลบ: '+({stroke:'ปาดหรือลากเพื่อลบเส้นปากกาและไฮไลต์',shape:'แตะหรือลากเพื่อลบรูปทรงและลูกศร',text:'แตะหรือลากเพื่อลบกล่องข้อความ'})[eraserKind]);
    return;
   }
   if(b.dataset.shapeRotate){
    const delta=b.dataset.shapeRotate==='reset'?null:Number(b.dataset.shapeRotate);
    if(delta!==null&&!Number.isFinite(delta))return;
    change(p=>p.objects.forEach(o=>{
     if(selected.has(o.id)&&o.type==='shape')o.angle=delta===null?0:shapeAngle((o.angle||0)+delta);
    }));
    return;
   }
   if(b.dataset.shapePick){
    const kind=b.dataset.shapePick;
    const single=page().objects.find(o=>selected.size===1&&selected.has(o.id)&&o.type==='shape');
    if(single&&tool==='select'){
     change(p=>p.objects.forEach(o=>{
      if(o.id===single.id){o.kind=kind;if(['square','circle'].includes(kind)){const side=Math.max(o.w,o.h);o.w=side;o.h=side;}}
     }));
    }else{$('#paper-shape').value=kind;setTool('shape');}
    setShapesOpen(false);draw();return;
   }
    if(b.dataset.paperColor){
     color=b.dataset.paperColor;rememberTip();
     if(selected.size&&activePanel==='select')change(p=>{p.objects=p.objects.map(o=>selected.has(o.id)&&['stroke','shape'].includes(o.type)?{...o,color}:o);});
     draw();return;
    }
    if(b.dataset.paperSizeToggle){
     const picker=$('.paper-pen-sizes'),open=picker.classList.toggle('is-open');
     b.setAttribute('aria-expanded',String(open));return;
    }
    if(b.dataset.paperWidth){
     updatePenWidth(b.dataset.paperWidth);
     closePenSizePicker();
     return;
    }
   const action=b.dataset.paper;if(!action)return;
   const noteMenu=b.closest("details.paper-menu");
   if(noteMenu)noteMenu.open=false;
   if(action==='fit-text'){change(p=>{for(const o of p.objects)if(o.type==='text'&&selected.has(o.id))Object.assign(o,measureTextFrame(o,o.text,o.marks||[]));});return;}
   if(['object-copy','object-cut','object-paste'].includes(action)){clipboardCommand(action.slice(7));return;}
   if(action==='select-all'){selectAllObjects();return;}
   if(action==='shortcuts'){$('#paper-shortcuts').showModal();return;}
   if(action==='finish-text'){finishText();return;}
   if(action==='scribble-text'){
    const targetId=editing?.id||page().objects.find(o=>selected.has(o.id)&&o.type==='text')?.id;
    if(editing)finishText();
    const existing=page().objects.find(o=>o.id===targetId&&o.type==='text');
    tool='text';activePanel='text';selected=existing?new Set([existing.id]):new Set();
    const x=Math.max(28,Math.min(canvasWidth()-440,viewport.scrollLeft/scale+75));
    const y=Math.max(35,Math.min(canvasLimit()-70,viewport.scrollTop/scale+110));
    startText(existing||{id:uid(),type:'text',x,y,w:440,h:Math.ceil(fontSize*1.5),text:'',size:fontSize,color:defaultTextColor,bold},null,{wideArea:true});
    openScribblePanel();
    say('เขียนด้วย Apple Pencil ในพื้นที่สีฟ้า · ข้อความที่ iPadOS แปลงจะไปที่กล่องเดิม');
    return;
   }
   if(action==='ruler'){ruler.active=!ruler.active;activePanel=ruler.active?'ruler':tool;draw();return;}
   if(action==='page-settings'){activePanel=activePanel==='page'?tool:'page';draw();return;}
   if(['ruler-minus','ruler-plus','ruler-zero'].includes(action)){
    ruler.angle=action==='ruler-zero'?0:Math.round((ruler.angle+(action==='ruler-plus'?15:-15)+360)%360);ruler.active=true;activePanel='ruler';draw();return;
   }
   if(action==='word-link'){await linkWord();return;}
   if(action==='multi'){
    multiSelect=!multiSelect;setTool('select');
    say(multiSelect?'แตะเพื่อเพิ่มหรือนำออกจากกลุ่ม · ลากชิ้นที่เลือกเพื่อย้ายพร้อมกัน':'แตะเพื่อเลือก · Shift + คลิกเพื่อเลือกเพิ่ม');return;
   }
   if(action==='eraser'){toggleEraserMenu();return;}
   if(action==='shape'){setTool('shape');setShapesOpen(true);return;}
   if(['select','pen','highlight','eraser','text','hand','line','arrow','straighten','bucket'].includes(action)){setTool(action);return;}
   if(action==='table'){$('.paper-menu').open=false;tableUI.open();return;}
   if(action==='table-edit'){const item=page().objects.find(o=>selected.size===1&&selected.has(o.id)&&o.type==='table');if(item)tableUI.open(item);return;}
   if(['table-add-row','table-remove-row','table-add-col','table-remove-col'].includes(action)){
    const item=page().objects.find(o=>selected.size===1&&selected.has(o.id)&&o.type==='table');if(!item)return;
    const r=item.cells.length,c=item.cells[0].length;
    if(action==='table-remove-row'&&r<=1||action==='table-remove-col'&&c<=1)return;
    const rows=r+(action==='table-add-row'?1:action==='table-remove-row'?-1:0);
    const cols=c+(action==='table-add-col'?1:action==='table-remove-col'?-1:0);
    if(change(p=>{const i=p.objects.findIndex(o=>o.id===item.id);p.objects[i]=tableWithCells(p.objects[i],tableGrid(item.cells,rows,cols));}))
     say('ปรับตารางแล้ว · แตะช่องเพื่อพิมพ์');
    return;
   }
   if(action==='files'){fileList();$('#paper-files').showModal();return;}
   if(action==='course-materials'){
    const course=currentNote()?.course;
    if(!course){$('#paper-info').hidden=false;$('#paper-course').focus();say('ใส่รหัสวิชา เช่น POL1101 แล้วเปิดไฟล์หลักของวิชานี้');return;}
    await openSharedCourseMaterials(space,course,refreshCourseButton,say);
    return;
   }
   if(action==='image-link'){
    const target=page().objects.find(o=>selected.has(o.id)&&o.type==='image');
    if(!target)return;
    const dialog=$('#paper-link-dialog'),form=dialog.querySelector('form'),input=form.elements.url;
    input.value=target.link||'';dialog.querySelector('p').textContent='';
    dialog.querySelector('[value="remove"]').hidden=!target.link;
    form.onsubmit=event=>{
     const choice=event.submitter?.value;
     if(choice==='cancel')return;
     try{
      const link=choice==='remove'?'':imageLink(input.value);
      if(!change(p=>{const image=p.objects.find(o=>o.id===target.id);if(!image)throw Error('ไม่พบรูปนี้บนหน้าแล้ว');if(link)image.link=link;else delete image.link;}))throw Error('บันทึกลิงก์ไม่สำเร็จ');
     }catch(err){event.preventDefault();dialog.querySelector('p').textContent=err.message;}
    };
    dialog.showModal();return;
   }
   if(action==='crop'){
    const o=page().objects.find(o=>selected.has(o.id)&&o.type==='image');
    if(!o||!images.has(o.imageId))throw Error('กรุณารอให้โหลดรูปก่อน');
    const result=await cropImage(images.get(o.imageId));if(!result||closed)return;
    const imageId=await space.uploadImage(result.blob);if(closed)return;
    change(p=>{const target=p.objects.find(item=>item.id===o.id);if(target&&target.imageId===o.imageId)Object.assign(target,{imageId,w:Math.max(1,target.w*result.widthFraction),h:Math.max(1,target.h*result.heightFraction)});});return;
   }
   if(action==='image'){chooseImageFile();return;}
   finishText();
   if(action==='save'){b.disabled=true;try{const ok=flushInk();if(!ok&&(unsaved||!inkStorageFailed)||unsaved&&!persist(unsaved))return;await space.flush();if(pendingEdits()&&inkStorageFailed&&!gesture&&samePaperValue(model,storedBase)&&ink.entries.every(e=>model.pages.some(p=>p.id===e.pageId&&p.objects.some(o=>o.id===e.stroke.id)))){clearLocalEdits();inkStorageFailed=false;pendingInkLayer.replaceChildren();}say(pendingEdits()||space.info().dirty?'งานล่าสุดยังรอซิงก์ · จดต่อได้':'ซิงก์คลาวด์สำเร็จ');}finally{b.disabled=false;}return;}
   if(action==='discard-draft'){if(await confirmNoteDelete('งานค้างที่ยังไม่บันทึก (ควรกดสำรองงานค้างก่อน)')){unsaved=null;draftBase=null;draftReason='';moveRecoveryBlocked=false;clearLocalEdits();model=storedBase;cachedPage=null;draw();pendingInkLayer.replaceChildren();inkStorageFailed=false;localStorage.removeItem(draftKey);syncLocalStatus();refresh(space);say('กลับมาที่ฉบับที่บันทึกแล้ว');}}
   if(action==='draft'){const mirror=await space.readJournal?.(['ru-paper-ink:'+scope+':'+id+':','ru-paper-moves:'+scope+':'+id]).catch(()=>[])||[];const blob=new Blob([JSON.stringify({format:'ru-paper-recovery',version:1,note:{...currentNote(),paper:unsaved||model},queuedInk:ink.entries,queuedMoves:moves.records,indexedDBJournal:mirror})],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='ru-paper-recovery.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
   if(action==='undo'||action==='redo'){history.apply(model.pages,action==='undo',(pages,focus,version=model.version)=>{if(!persist({version,pages},false))return false;pageId=focus;selected.clear();sizing();return true;});draw();thumbs();}
   if(action==='pages'){setPagesOpen(!root.classList.contains('pages-open'));return;}
   if(action==='info')$('#paper-info').hidden=!$('#paper-info').hidden;
   if(action==='zoom-in')zoomAt(zoom*1.2);if(action==='zoom-out')zoomAt(zoom/1.2);if(action==='fit'){zoom=1;sizing();viewport.scrollLeft=0;}
   if(action==='continuous'){
    if(continuous())return;
    const next=toContinuousPaper(unsaved||model);
    if(persist(next)){
     pageId=next.pages[0].id;selected.clear();
     virtualHeight=Math.min(MAX_CANVAS_HEIGHT,pageHeight(next.pages[0])+PAGE_H);
     setPagesOpen(false);sizing();draw();thumbs();
     say('ใช้กระดาษต่อเนื่องแล้ว · เลื่อนลงได้เรื่อย ๆ · เปิดกรอบ A4 เพื่อช่วยจัดพิมพ์');
    }
    return;
   }
   if(action==='add-page'){const next=copy(model),p=emptyPage();p.template=page().template;next.pages.push(p);if(persist(next)){if(window.matchMedia('(max-width:720px)').matches)setPagesOpen(false);pageId=p.id;selected.clear();viewport.scrollTop=0;draw();thumbs();}}
   if(action==='duplicate-page'){const next=copy(model),p=copy(page());p.id=uid();p.objects=cloneGroupedObjects(p.objects);next.pages.splice(next.pages.findIndex(p=>p.id===pageId)+1,0,p);if(persist(next)){if(window.matchMedia('(max-width:720px)').matches)setPagesOpen(false);pageId=p.id;selected.clear();draw();thumbs();}}
   if(action==='delete-page'){
    const current=page(),target=pageId;
    if(model.pages.length===1){
     if(current.objects.length)throw Error('หน้านี้มีเนื้อหาอยู่ ต้องเหลือกระดาษอย่างน้อยหนึ่งผืน · เลือกกระดาษต่อเนื่องเพื่อไม่ต้องสร้างหน้าเพิ่ม');
     // Deleting the final blank page is equivalent to an empty infinite
     // sheet: there is no meaningful "page 0" to keep in the database.
     const next=toContinuousPaper(model);
     if(persist(next)){virtualHeight=PAGE_H*2;setPagesOpen(false);sizing();say('ลบหน้าว่างแล้ว · เปลี่ยนเป็นกระดาษต่อเนื่อง');}
     return;
    }
    if(!current.objects.length||await confirmNoteDelete('หน้ากระดาษ '+(model.pages.findIndex(p=>p.id===target)+1))){
     const next=copy(model);next.pages=next.pages.filter(p=>p.id!==target);
     if(persist(next)){selected.clear();draw();thumbs();}
    }
    return;
   }
   if(['layer-front','layer-back','layer-up','layer-down'].includes(action)){reorderSelection(action);return;}
   if(action==='group'||action==='ungroup'){
    if(gesture||editing||pointers.size){say('ยกปากกาหรือจบการแก้ข้อความก่อนจัดกลุ่ม',true);return;}
    if(unsaved){say('มีงานค้าง กรุณาบันทึกหรือสำรองก่อนจัดกลุ่ม',true);return;}
    const state=selectionGroupState(page().objects,selected);if(action==='group'?!state.canGroup:!state.canUngroup)return;
    stopEdgeScroll();cancelSmartTimer();
    const wasMulti=multiSelect;multiSelect=false;
    if(change(p=>{p.objects=changeObjectGroups(p.objects,selected,action==='group'?uid():null);})){
     say(action==='group'?'จัดกลุ่มแล้ว · คลิกชิ้นใดก็เลือกทั้งกลุ่ม':'ยกเลิกกลุ่มแล้ว · เลือกแต่ละชิ้นได้');
    }else{multiSelect=wasMulti;draw();}
    return;
   }
   if(action==='delete-object'){change(p=>{p.objects=p.objects.filter(o=>!selected.has(o.id));});selected.clear();draw();}
   if(action==='duplicate'){const ids=[];change(p=>{const objects=cloneGroupedObjects(p.objects.filter(o=>selected.has(o.id)),24,24);ids.push(...objects.map(o=>o.id));p.objects.push(...objects);});selected=new Set(ids);draw();}
   if(action==='edit-text'){const o=page().objects.find(o=>selected.has(o.id)&&o.type==='text');if(o)startText(o);}
   if(action==='bold'){const texts=page().objects.filter(o=>selected.has(o.id)&&o.type==='text');const next=!texts.every(o=>o.bold);change(p=>p.objects.forEach(o=>{if(selected.has(o.id)&&o.type==='text'){o.bold=next;if(o.marks)o.marks=o.marks.map(m=>{const n={...m};delete n.bold;return n;});}}));}
   if(action==='legacy'){if(unsaved)throw Error('กรุณาบันทึกหรือสำรองงานค้างก่อนเปิดต้นฉบับ');onLegacy();}
  }catch(err){say(err.message,true);}
 });
 bind($('#paper-selected-shape'),'change',e=>{
  const next=e.target.value;
  if(!selected.size)return;
  change(p=>p.objects.forEach(o=>{
   if(!selected.has(o.id)||o.type!=='shape')return;
   o.kind=next;
   if(next==='square'||next==='circle'){const side=Math.max(o.w,o.h);o.w=side;o.h=side;}
  }));
 });
 bind($('#paper-shape-angle'),'change',e=>{
  const raw=Number(e.target.value);
  if(!Number.isFinite(raw)){draw();return;}
  const angle=shapeAngle(raw);
  change(p=>p.objects.forEach(o=>{if(selected.has(o.id)&&o.type==='shape')o.angle=angle;}));
 });
 bind($('#paper-selected-line-style'),'change',e=>{
  const style=e.target.value;
  if(!selected.size)return;
  change(p=>p.objects.forEach(o=>{
   if(!selected.has(o.id)||o.type!=='shape')return;
   delete o.dash;delete o.lineStyle;
   if(style!=='solid')o.dash=style;
  }));
 });
  bind($('#paper-width'),'input',e=>updatePenWidth(e.target.value));
 bind($('#paper-width'),'change',e=>{updatePenWidth(e.target.value);closePenSizePicker();closeExtraTools();});
 bind(root,'pointerdown',e=>{
  if(!e.target.closest('#paper-context-menu'))closeCanvasMenu();
  if(!e.target.closest('.paper-text-ribbon,.paper-word-menu')){
   formattingControlActive=false;
  }
  if(!e.target.closest('.paper-shapes-popup,[data-open-shapes],[data-paper="shape"]'))setShapesOpen(false);if(!e.target.closest('.paper-word-menu,.paper-text-ribbon,#paper-text-input,#paper-rich-editor'))closeWordMenu();if(!e.target.closest('.paper-pen-sizes'))closePenSizePicker();if(!e.target.closest('#paper-toolbar-more'))closeExtraTools();if(!e.target.closest('#paper-eraser-menu,[data-paper="eraser"]'))closeEraserMenu();});
 bind(root,'pointerdown',e=>{const menu=$('.paper-menu');if(menu.open&&!menu.contains(e.target))menu.open=false;});
 bind(root,'click',e=>{const menu=$('.paper-menu');if(e.target.closest('.paper-menu [data-action]'))menu.open=false;});
 bind(root,'keydown',e=>{if(e.key==='Escape'){const menu=$('.paper-menu');if(menu.open){menu.open=false;menu.querySelector('summary').focus({preventScroll:true});}setShapesOpen(false);closeWordMenu();closeCanvasMenu();closePenSizePicker();closeExtraTools();closeEraserMenu();}});
  bind($('#paper-finger'),'change',e=>{
   if(!e.target.checked)return;
   if(palmGuard)setPalmGuard(false);
   finger=true;syncInputControls();
   try{localStorage.setItem(fingerKey,'true');}catch{}
   say('ใช้นิ้วเขียนได้แล้ว · Apple Pencil ยังเขียนได้ตามปกติ');
  });
  bind($('#paper-pencil-only'),'change',e=>{
   if(!e.target.checked)return;
   finger=false;syncInputControls();
   try{localStorage.setItem(fingerKey,'false');}catch{}
   say('ใช้ Apple Pencil เขียน · นิ้วใช้เลื่อนกระดาษ ไม่สร้างเส้น');
  });
  bind(palmToggle,'change',e=>setPalmGuard(e.target.checked));
 bind($('#paper-template'),'change',e=>change(p=>{p.template=e.target.value;for(const section of p.sections||[])section.template=p.template;}));
 bind($('#paper-shape'),'change',()=>{closeExtraTools();});
 bind($('#paper-smart-shape'),'change',e=>{smartEnabled=e.target.checked;if(!smartEnabled)cancelSmartTimer();});
 bind($('#paper-line-style'),'change',e=>{
  lineStyle=e.target.value;
  if(selected.size)change(p=>{p.objects=p.objects.map(o=>selected.has(o.id)&&o.type==='shape'?{...o,dash:lineStyle}:o);});
  closeExtraTools();
 });
 for(const button of selectionTools.querySelectorAll('[data-box-size-step]'))bind(button,'click',()=>{
  const input=$('#paper-font-size');
  const next=textSize(Number(input.value)+Number(button.dataset.boxSizeStep),fontSize);
  if(Number(input.value)===next)return;
  input.value=String(next);
  input.dispatchEvent(new Event('change',{bubbles:true}));
 });
 bind($('#paper-font-size'),'change',e=>{
  const size=textSize(e.target.value,fontSize);e.target.value=String(size);fontSize=size;
  change(p=>p.objects.forEach(o=>{if(selected.has(o.id)&&o.type==='text'){o.size=size;o.h=Math.max(o.h,Math.ceil(size*1.5));}}));
 });
 bind($('#paper-word-custom-color'),'change',e=>applyWordFormat('color',e.target.value));
 bind($('#paper-global-text-color'),'change',e=>{
  const ink=textColor(e.target.value);if(!ink)return;
  if(editing)applyWordFormat('color',ink);
  else if(selected.size)change(p=>p.objects.forEach(o=>{if(selected.has(o.id)){if(o.type==='text'){o.color=ink;if(o.marks)o.marks=o.marks.map(m=>{const next={...m};delete next.color;return next;});}else if(o.type==='table')o.textColor=ink;}}));
  else{defaultTextColor=ink;say('ตั้งสีตัวอักษรสำหรับกล่องข้อความใหม่แล้ว');}
 });
 for(const input of root.querySelectorAll('[data-table-style]'))bind(input,'change',e=>{
  const ink=textColor(e.target.value),key=e.target.dataset.tableStyle;
  if(!ink||!['headerBg','bodyBg','borderColor','textColor','headerTextColor'].includes(key))return;
  change(p=>p.objects.forEach(o=>{if(selected.has(o.id)&&o.type==='table')o[key]=ink;}));
 });
 // Direct color chips use the same existing validated handlers as the custom inputs.
 function addQuickColors(input,eventType){
  const label=input.closest('label');if(!label)return;
  const box=document.createElement('div');box.className='paper-quick-color-field';
  label.before(box);box.append(label);label.title='เลือกสีเอง';
  const caption=document.createElement('span');caption.className='paper-color-field-caption';caption.textContent=label.textContent.trim();
  for(const node of [...label.childNodes])if(node.nodeType===3)node.remove();
  box.prepend(caption);
  const swatches=document.createElement('div');swatches.className='paper-quick-swatches';swatches.setAttribute('role','group');swatches.setAttribute('aria-label',input.getAttribute('aria-label')+' · สีสำเร็จรูป');
  box.insertBefore(swatches,label);
  const custom=document.createElement('span');custom.className='paper-custom-color-caption';custom.textContent='สีอื่น';input.before(custom);input.title='เลือกสีอื่นตามต้องการ';
  for(const [name,value] of paperColors){
   const button=document.createElement('button');button.type='button';button.className='paper-quick-swatch';button.dataset.quickColor=value;button.style.setProperty('--quick-ink',value);
   button.title=name;button.setAttribute('aria-label',input.getAttribute('aria-label')+' · '+name);button.setAttribute('aria-pressed','false');swatches.append(button);
   bind(button,'pointerdown',e=>e.preventDefault());
   bind(button,'click',()=>{input.value=value;input.dispatchEvent(new Event(eventType,{bubbles:true}));syncQuickColors();});
  }
  return box;
 }
 function syncQuickColors(){
  for(const box of root.querySelectorAll('.paper-quick-color-field')){
   const input=box.querySelector('input[type=color]');if(!input)continue;
   const noFill=(input.id==='paper-selected-fill-color'&&$('#paper-selected-no-fill').getAttribute('aria-pressed')==='true')||(input.id==='paper-text-border-color'&&!textTargets().some(o=>o.border));
   for(const button of box.querySelectorAll('[data-quick-color]'))button.setAttribute('aria-pressed',String(!noFill&&input.value.toLowerCase()===button.dataset.quickColor));
  }
 }
 const selectedTextPicker=$('#paper-selected-text-color');
 const borderColor=$('#paper-text-border-color'),borderWidth=$('#paper-text-border-width'),borderStyle=$('#paper-text-border-style'),borderToggle=$('#paper-text-border-toggle');
 const textTargets=()=>page().objects.filter(o=>selected.has(o.id)&&o.type==='text');
 const defaultBorder=()=>({color:'#172033',width:1,style:'solid'});
 function syncTextBorder(){
  const targets=textTargets(),b=targets.find(o=>o.border)?.border||defaultBorder();
  if(document.activeElement!==borderColor)borderColor.value=b.color;
  if(document.activeElement!==borderWidth)borderWidth.value=b.width;
  if(document.activeElement!==borderStyle)borderStyle.value=b.style;
  borderToggle.setAttribute('aria-pressed',String(!!targets.length&&targets.every(o=>o.border)));
  $('#paper-text-border-none').disabled=!targets.some(o=>o.border);
 }
 function setTextBorder(patch){
  change(p=>p.objects.forEach(o=>{
   if(o.type!=='text'||!selected.has(o.id))return;
   if(patch===null)delete o.border;
   else o.border={...(o.border||defaultBorder()),...patch};
  }));
 }
 bind(borderToggle,'click',()=>setTextBorder(textTargets().every(o=>o.border)?null:{}));
 bind($('#paper-text-border-none'),'click',()=>setTextBorder(null));
 bind(borderColor,'change',()=>setTextBorder({color:borderColor.value}));
 bind(borderWidth,'change',()=>{const n=Number(borderWidth.value);if(borderWidth.value&&Number.isFinite(n))setTextBorder({width:Math.max(1,Math.min(20,n))});else syncTextBorder();});
 bind(borderStyle,'change',()=>setTextBorder({style:borderStyle.value}));
 bind(selectedTextPicker,'change',()=>{const input=$('#paper-global-text-color');input.value=selectedTextPicker.value;input.dispatchEvent(new Event('change',{bubbles:true}));});
 for(const id of ['paper-selected-stroke-color','paper-selected-fill-color','paper-text-border-color'])addQuickColors($('#'+id),'change');
 for(const id of ['paper-global-text-color','paper-selected-text-color'])addQuickColors($('#'+id),'change');
 const tableTarget=$('#paper-table-color-target');
 const tableColorFields=[...root.querySelectorAll('[data-table-style]')].map(input=>({key:input.dataset.tableStyle,box:addQuickColors(input,'change')}));
 const showTableColor=()=>{for(const item of tableColorFields)item.box.hidden=item.key!==tableTarget.value;};
 bind(tableTarget,'change',showTableColor);showTableColor();
 for(const input of root.querySelectorAll('.paper-quick-color-field input[type=color]')){bind(input,'input',syncQuickColors);bind(input,'change',syncQuickColors);}
 bind($('#paper-word-size'),'change',e=>{
  const size=textSize(e.target.value,editing?.object?.size||fontSize);e.target.value=String(size);
  applyWordFormat('size',size);
 });
 bind($('#paper-default-text-size'),'change',e=>{
  fontSize=textSize(e.target.value,fontSize);e.target.value=String(fontSize);
  try{localStorage.setItem(textSizeKey,String(fontSize));}catch{}
 });
 for(const [selector,key] of [['#paper-title','title'],['#paper-course','course'],['#paper-source','source'],['#paper-tags','tags'],['#paper-question','question'],['#paper-answer','answer']])bind($(selector),'change',e=>{try{writable();const book=copy(space.notebook()),n=book.notes.find(n=>n.id===id);if(['course','source'].includes(key)&&protectsNote(book,n)){e.target.value=n[key];throw Error('สมุดหลักที่เชื่อมโน้ตแล้วไม่สามารถเปลี่ยนวิชาหรือประเภท');}n[key]=key==='course'?e.target.value.trim().toUpperCase():e.target.value;if(key==='course'&&n[key]&&!/^POL\d{4}$/.test(n[key]))throw Error('กรอกรหัสวิชา เช่น POL1101');n.updatedAt=new Date().toISOString();space.saveNotebook(book);if(key==='course')refreshCourseButton();}catch(err){say(err.message,true);}});
 bind(document,'keydown',e=>{
  if(!root.isConnected||e.defaultPrevented||modalOpen()||e.isComposing)return;
  const key=e.code?.startsWith('Key')?e.code.slice(3).toLowerCase():e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey;
  if(mod&&key==='s'){e.preventDefault();$('[data-paper="save"]').click();return;}
  if(!keyboardAllowed(e))return; // native editing shortcuts remain active inside text and form controls
  if(mod&&key==='a'){e.preventDefault();selectAllObjects();return;}
  if(mod&&key==='d'&&selected.size){e.preventDefault();$('[data-paper="duplicate"]').click();return;}
  if(mod&&key==='g'&&selected.size){e.preventDefault();$('[data-paper="'+(e.shiftKey?'ungroup':'group')+'"]').click();return;}
  if(mod&&(key==='z'||key==='y')){e.preventDefault();$('[data-paper="'+(key==='y'||e.shiftKey?'redo':'undo')+'"]').click();return;}
  if(e.key==='Escape'){selected.clear();draw();return;}
  if((e.key==='Delete'||e.key==='Backspace')&&selected.size){e.preventDefault();$('[data-paper="delete-object"]').click();return;}
  if(!mod&&!e.altKey&&selected.size&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();const step=e.shiftKey?10:1,box=bounds(page().objects.filter(o=>selected.has(o.id)));if(!box)return;
   const dx=Math.max(-box.x,Math.min(canvasWidth()-box.x-box.w,({ArrowLeft:-step,ArrowRight:step})[e.key]||0));
   const dy=Math.max(-box.y,Math.min(canvasLimit()-box.y-box.h,({ArrowUp:-step,ArrowDown:step})[e.key]||0));
   if(dx||dy)change(p=>p.objects.forEach(o=>{if(selected.has(o.id)){o.x+=dx;o.y+=dy;}}));
  }
 });
 // Finish pending text and ink while the editor is still mounted.
 function checkpointExit(){
  if(closed)return true;
  if(gesture||loadingImages||composingScribble||moveRecoveryBlocked){say('ยังมีงานกำลังดำเนินการ กรุณาทำให้เสร็จก่อนออก',true);return false;}
  finishText();
  if(editing)return false;
  const ok=flushInk();
  if(unsaved&&!persist(unsaved))return false;
  return ok||(!unsaved&&inkStorageFailed);
 }
 function completeExit(){
  if(gesture||editing||loadingImages||composingScribble||unsaved||moveRecoveryBlocked)return false;
  if(pendingEdits()&&inkStorageFailed&&!space.info().dirty&&!space.info().conflict&&samePaperValue(model,storedBase)&&ink.entries.every(e=>model.pages.some(p=>p.id===e.pageId&&p.objects.some(o=>o.id===e.stroke.id)))){
   clearLocalEdits();inkStorageFailed=false;pendingInkLayer.replaceChildren();syncLocalStatus();
  }
  return !pendingEdits();
 }
 function exitBestEffort(){try{const ready=checkpointExit();if(ready&&space.info().dirty)void space.sync(true);return ready;}catch{return false;}}
 bind(document,'visibilitychange',()=>{if(document.visibilityState==='hidden')exitBestEffort();});
 bind(window,'pagehide',exitBestEffort);
 bind(window,'beforeunload',e=>{const ready=exitBestEffort();if(!ready||unsaved||pendingEdits()||editing||gesture||loadingImages||space.info().dirty||space.info().localCheckpointPending){e.preventDefault();e.returnValue='';}});
 const ro=new ResizeObserver(()=>sizing());ro.observe(viewport);
 function refreshCourseButton(){
  const button=$('[data-paper="course-materials"]');
  if(button){button.textContent='เอกสารหลักของวิชา';button.title=courseMaterialLabel(space.notebook(),currentNote()?.course);}
 }
 function refresh(nextSpace){
  if(closed||nextSpace.info().scope!==scope||!nextSpace.info().canEdit)return false;
  const live=currentNote();if(!live)return false;
  refreshCourseButton();
  if($('#paper-files').open)fileList();
  if(!idle.ready()||unsaved||pendingEdits()){pendingRemote=true;return true;}
  pendingRemote=false;const serialized=JSON.stringify(live.paper||null);
  if(serialized!==lastStored){const current=paperFor(live);lastStored=serialized;if(!samePaperValue(current,storedBase)){model=current;storedBase=model;committedRef=live.paper;if(!model.pages.some(p=>p.id===pageId))pageId=model.pages[0].id;selected=new Set([...selected].filter(id=>page().objects.some(o=>o.id===id)));draw();thumbs();say('อัปเดตข้อมูลสมุดแล้ว');}}
  for(const [selector,key] of [['#paper-title','title'],['#paper-course','course'],['#paper-source','source'],['#paper-tags','tags'],['#paper-question','question'],['#paper-answer','answer']])if(document.activeElement!==$(selector))$(selector).value=live[key];return true;
 }
 const backup=document.createElement('button');backup.dataset.paper='draft';backup.className='paper-draft-button';backup.textContent='สำรองงานค้าง';$('.paper-bottom').append(backup);const discard=backup.cloneNode();discard.dataset.paper='discard-draft';discard.textContent='ละทิ้งงานค้าง';$('.paper-bottom').append(discard);
 try{const raw=localStorage.getItem(draftKey);if(raw){const draft=JSON.parse(raw);unsaved=draft.paper;draftBase=validatePaper(draft.base);draftReason=draft.reason||'มีงานค้างจากครั้งก่อน';say(draftReason,true);}}catch{}
 if(moves.records.length){try{const recovered=applyPositionJournal(unsaved||model,moves.records);const next=recovered.version===2?{...recovered,pages:recovered.pages.map(p=>({...p,height:Math.max(pageHeight(p),continuousContentHeight(p))}))}:recovered;if(unsaved)unsaved=next;else model=next;}catch(err){moveRecoveryBlocked=true;unsaved??=copy(model);draftBase??=storedBase;draftReason=err.message;say(draftReason,true);}}
 if(moves.error){moveRecoveryBlocked=true;draftReason=moves.error;unsaved??=copy(model);draftBase??=storedBase;say(draftReason,true);}
 syncLocalStatus();document.body.classList.add('paper-mode');active={id,refresh,checkpointExit,completeExit};syncPenWidthControls();setPagesOpen(root.classList.contains('pages-open'));sizing();draw();showTextRibbon();thumbs();if(startSection&&sectionSelect){const section=sessionSections(model).find(o=>o.id===startSection);if(section){sectionSelect.value=section.id;viewport.scrollTop=Math.max(0,(section.y-24)*scale);viewport.scrollLeft=0;}}if(ink.entries.length){for(const item of ink.entries)if(item.pageId===pageId)pendingInkLayer.insertAdjacentHTML('beforeend',objectSVG(item.stroke,images));syncLocalStatus();if(!unsaved)scheduleInk();}if(moves.records.length&&!unsaved){syncLocalStatus();scheduleInk();}if(ink.recoveryError){draftReason=ink.recoveryError;unsaved??=copy(model);draftBase??=copy(model);say(draftReason,true);}if(conversionWarning)say(conversionWarning,true);
 return ()=>{stopEdgeScroll();navigationTouches.clear();finishText();gesture=null;flushInk();livePaper.close();releaseSyncGuard?.();unsubscribeStatus?.();clearTimeout(inkTimer);tableUI.close();closed=true;cancelAnimationFrame(raf);events.forEach(fn=>fn());ro.disconnect();selectionResize.disconnect();for(const url of images.values())URL.revokeObjectURL(url);document.body.classList.remove('paper-mode');if(active?.id===id)active=null;};
}
