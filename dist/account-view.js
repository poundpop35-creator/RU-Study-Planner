import {escapeHTML as e} from './core.js?v=20261027c';
export function accountPage(space){const i=space.info();return `<div class="page-heading"><div><div class="eyebrow">SHARED STUDY SPACE</div><h1>ข้อมูลและการซิงก์</h1><p>พื้นที่กลางเดียวกันทุกเบราว์เซอร์ ทุกเครื่อง ไม่ต้องเข้าสู่ระบบ</p></div></div><section class="panel account-panel"><div class="notebook-status"><span class="status-dot"></span><strong data-sync-status>${e(i.status)}</strong></div><h2>เปิดเว็บนี้ก็เห็นงานชุดเดียวกัน</h2><p>โน้ต รูปภาพ และความคืบหน้าเก็บในพื้นที่กลางบน Supabase เมื่อแก้ไขหรือกลับมาเปิดหน้านี้ ระบบจะซิงก์ข้อมูลให้ และตรวจข้อมูลใหม่ทุก 5 วินาทีขณะที่เปิดแอปอยู่</p><p class="quiet-note">พื้นที่นี้เปิดให้ผู้ที่เข้าถึงเว็บอ่าน แก้ไข และลบงานร่วมกันได้</p><div class="button-row"><button class="button primary" data-action="account-sync">บันทึกและซิงก์ตอนนี้</button><button class="button secondary" data-action="account-reload">ลองเชื่อมต่ออีกครั้ง</button></div><p>ซิงก์ล่าสุด: <span id="last-sync">${i.lastSync?e(new Date(i.lastSync).toLocaleString('th-TH')):'ยังไม่มี'}</span></p><p id="account-message" role="status" class="account-message"></p><div id="sync-conflict" ${i.conflict?'':'hidden'} class="notice danger"><h3>ข้อมูลในเครื่องต่างจาก Cloud</h3><p>เลือกฉบับที่จะใช้ ระบบจะเก็บสำเนาทั้งสองฉบับก่อนแทนที่ หากพื้นที่ในเบราว์เซอร์ใช้ไม่ได้ ให้บันทึกไฟล์กู้คืนและเลือกไฟล์นั้นกลับมา</p><div class="button-row"><button class="button secondary" data-action="account-remote">ใช้ฉบับคลาวด์</button><button class="button secondary" data-action="account-local">ใช้ฉบับเครื่องนี้</button><button class="button secondary" data-action="account-cloud-debt">รับเฉพาะยอดหนี้จาก Cloud</button></div><div class="button-row"><button class="button secondary" data-action="account-recovery-export">1. สร้างไฟล์กู้คืนทั้งสองฉบับ</button><a id="recovery-download" class="button secondary" hidden>บันทึกไฟล์กู้คืนลงเครื่อง</a><button class="button secondary" data-action="account-recovery-local">2. เลือกไฟล์ที่บันทึกแล้วและใช้ฉบับเครื่องนี้</button></div><p class="quiet-note">ไฟล์นี้เก็บข้อมูลสมุดและความคืบหน้าทั้งสองฉบับ รวมรายการอ้างอิงรูปและไฟล์แนบ ไม่ได้ฝังไฟล์แนบทั้งหมด</p></div></section><section class="panel"><h2>โน้ตจากระบบเดิม</h2><p>เปิดเว็บรุ่นใหม่นี้หนึ่งครั้งในเบราว์เซอร์เดิมที่เคยจด ระบบจะคัดลอกโน้ตและรูปเดิมเข้าพื้นที่กลางอัตโนมัติ จากนั้นทุกเครื่องจะเห็นร่วมกัน ต้นฉบับในพื้นที่เดิมยังเก็บไว้</p><p>หากนำเข้าไม่สำเร็จ ระบบจะแจ้งด้านบน ให้ตรวจอินเทอร์เน็ตแล้วกดลองเชื่อมต่ออีกครั้ง</p><a class="button secondary" href="#settings">ตั้งค่าและสำรองข้อมูล</a></section>`;}
export async function accountAction(action,space,render,toast){
 const say=text=>{const msg=document.getElementById('account-message');if(msg)msg.textContent=text;};
 try{
  if(action==='account-recovery-export'){
   say('กำลังสร้างไฟล์กู้คืน…');
   const value=await space.conflictRecovery(),link=document.getElementById('recovery-download');
   if(!link)throw Error('กรุณาเปิดหน้าข้อมูลและการซิงก์อีกครั้ง');
   if(link.href.startsWith('blob:'))URL.revokeObjectURL(link.href);
   link.href=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:'application/json'}));
   link.download='ru-study-conflict-recovery-'+Date.now()+'.json';link.hidden=false;
   say('กดบันทึกไฟล์กู้คืนลงเครื่อง จากนั้นเลือกไฟล์เดิมในขั้นตอนที่ 2');return;
  }
  if(action==='account-recovery-local'){
   const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.style.display='none';document.body.append(input);
   input.addEventListener('cancel',()=>input.remove(),{once:true});
   input.addEventListener('change',async()=>{
    const file=input.files?.[0];input.remove();if(!file)return;
    try{
     if(file.size>16*1024*1024)throw Error('ไฟล์กู้คืนใหญ่เกินขนาดที่รองรับ');
     const value=JSON.parse(await file.text());
     if(!confirm('ยืนยันใช้ข้อมูลเครื่องนี้แทนคลาวด์ โดยเก็บไฟล์กู้คืนที่เลือกไว้?'))return;
     await space.resolve(true,value);render();toast('ใช้ฉบับเครื่องนี้และซิงก์สำเร็จ');
    }catch(err){say(err.message);toast(err.message);}
   },{once:true});input.click();return;
  }
  if(action==='account-cloud-debt'){
   if(!confirm('ใช้ยอดหนี้และประวัติการจ่ายจาก Cloud แทนข้อมูลหนี้ในเครื่องนี้เท่านั้น? สมุดและงานอื่นจะไม่ถูกเขียนทับหากยังมีงานค้าง'))return;
   const result=await space.useCloudDebt();render(true);toast(result.conflict?'รับยอดหนี้แล้ว · งานอื่นยังต้องตรวจสอบการซิงก์':'รับยอดหนี้จาก Cloud แล้ว');return;
  }
  if(action==='account-reload'){location.reload();return;}
  if(action==='account-sync'){await space.sync(true);say(space.info().status);}
  if(['account-remote','account-local'].includes(action)&&confirm('ยืนยันใช้ฉบับที่เลือก? อีกฉบับจะเก็บเป็นสำเนากู้คืน')){await space.resolve(action==='account-local');render();}
 }catch(err){const text=err.message||'ดำเนินการไม่สำเร็จ';say(text);toast(text);}
}
