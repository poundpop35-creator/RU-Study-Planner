import {checkpointActivePaper,completeActivePaperExit} from './paper-editor.js?v=20261210-save-on-exit';
import {scrollQuestion,cancelQuestionScroll} from './quiz-scroll.js?v=20261126-shared';
import {pol2106Tutorial} from './pol2106-tutorial.js';
import {examReader,mountExamReader} from './exam-reader.js?v=20261201-retry';
import {courseMaterialLabel,uploadSharedCourseFile} from './course-materials-ui.js?v=20261124-file-tab';
import {registrationChecklist,enrollmentControl} from './registration-checklist.js?v=registration-status';
import {readingStart,afterPlan,firstChecklist,weekView,mayConfirm} from './after-class.js?v=20261112a';
import {importPanel,resolvePlan} from './debt-import.js?v=20261125-surplus';
import {updatedPage,updateAction,snapshotKey} from './debt-update.js?v=20261125-surplus';
import {saveRates,rateFields} from './debt-interest.js?v=20261027c';
import {debtPage,debtAction} from './debt-view.js?v=20261123-debt-mobile-scroll-v2';
import {documentsPage} from './documents-view.js?v=20261027c';
import {examEvidenceTable,examEvidenceCard,readingExamFormats,registrationExam} from './exam-evidence.js?v=20261113b';
import {sections,sectionFor,sectionTabs} from './navigation.js';
import {prepNotice,classroomPage} from './study-sections.js?v=20261125-auto-coursebooks';
import {createStudySpace} from './study-space.js?v=20261210-save-on-exit';
import {notebookPage,notePage,mountEditor,refreshPaper,destroyEditor,notebookAction,notebookSearch,notebookFilter,importNotebook} from './notebook-view.js?v=20261210-save-on-exit';
import {accountPage,accountAction} from './account-view.js?v=20261209-debt-recovery';
import {courseResources,resourcesPage} from './resources-view.js?v=20261027c';
import {calendarPage,calendarAction,calendarCourse,calendarDownload,lectureInfo} from './calendar-view.js?v=balanced-friday-replays-20261120';
import {personalReplayEvents,personalSkimEvents} from './calendar-core.js?v=balanced-replay-20261120';
import {contentStatus} from './content.js?v=20261027c';
import {meta,courses,terms,categories,categoryTargets,sources,courseColors,readingWeek,studyPhases,studyHours} from './data.js?v=20261027c';
import {lessons} from './lessons.js?v=20261027c';
import {isEnrolled,DEBT_KEYS,validateState,loadState,escapeHTML as e,thaiDate,today,daysBetween,courseProgress,progress,nextLesson,exams,examClashes,planSummary,cardsForReview,reviewCard,quizItems,examICS,dailyPlan,phaseFor,hoursUntil,streak,prepResult,STUDY_START,weeklyCourses,addDays} from './core.js?v=balanced-friday-replays-20261120';
import {XP,XP_SOURCES,LEVELS,xpParts,xpTotal,levelInfo,bestStreak,weekDays,badges,nextBadge} from './gamify.js?v=20261027c';
import {mascot,confetti,floatXP,levelUp,closeLevelUp} from './fun.js?v=20261027c';

const icons={home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',book:'<path d="M12 5v16M3 4h5a4 4 0 0 1 4 3 4 4 0 0 1 4-3h5v15h-5a4 4 0 0 0-4 2 4 4 0 0 0-4-2H3z"/>',cards:'<rect x="7" y="3" width="13" height="16" rx="2"/><path d="M4 7H3v14h13v-1M11 8h5m-5 4h5"/>',plan:'<path d="M8 5h13M8 12h13M8 19h13m-19-15 1 1 2-2m-3 8 1 1 2-2m-3 8 1 1 2-2"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18m-13 4h2m4 0h2m-8 3h2"/>',notes:'<path d="M14 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-9M9 15l2-5 8-8 3 3-8 8z"/>',link:'<path d="M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2"/>',arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',check:'<path d="m5 12 4 4L19 6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',flame:'<path d="M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 1-5 0-9z"/>',bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',bulb:'<path d="M9 18h6m-5 3h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',star:'<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',alert:'<path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',spark:'<path d="M12 3v4m0 10v4M3 12h4m10 0h4M6 6l2.5 2.5m7 7L18 18M6 18l2.5-2.5m7-7L18 6"/>',quote:'<path d="M7 7h4v4c0 3-1.5 5-4 6m6-10h4v4c0 3-1.5 5-4 6"/>',trophy:'<path d="M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3m10-5h3v2a3 3 0 0 1-3 3"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',school:'<path d="m2 9 10-5 10 5-10 5zM6 11.5V16c3 2.5 9 2.5 12 0v-4.5M22 9v5"/>',device:'<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',doc:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6"/>',flag:'<path d="M5 21V4m0 0h12l-2.5 4L17 12H5"/>',wallet:'<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2M6 6l9-3 1 3"/>'};
const icon=(name,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.book}</svg>`;
let storage;try{storage=window.localStorage;}catch{storage={getItem(){throw Error('unavailable')},setItem(){throw Error('unavailable')}};}
const loaded=loadState(storage);let state=loaded.state;let locked=!!loaded.error;
let currentView='home',currentId='',prepMode='practice',reviewMode='cards',reviewCourse='',mistakesOnly=false,includeUnread=false,quizIndex=0,flipped=false,searchQuery='',reviewQueue=null;
const main=document.querySelector('#main');
let studySpace;
const navHelp={settings:'ไฟล์สำรองและส่งออกแผน',about:'ที่มาของบทเรียนและข้อตกลงของแผน',home:'งานอ่านของวันนี้ และนับถอยหลังวันสอบ',courses:`${lessons.length} บท ปูพื้นฐานทั้ง 7 วิชา`,classroom:'สมุดจดที่บันทึกไว้และเอกสารหลักประจำวิชา',practice:'ทำโจทย์ อ่านเฉลย วนข้อที่ผิด',review:'แฟลชการ์ดและคำถามจากบทติว',exams:'วันสอบ 7 วิชา และข้อสอบเสมือนรายวิชา',notes:'พิมพ์ เขียนด้วยปากกา เก็บรูป',plan:'วันนี้–สัปดาห์นี้อ่านวิชาไหน กี่ชั่วโมง',calendar:'วันบรรยาย ห้องเรียน และวันสอบของ ม.',registration:'ภาคหน้าลงวิชาอะไร ครบหลักสูตรเมื่อไร',documents:'หลักสูตร ม.ร.30 และเอกสารที่เคยส่ง',resources:'RU on Demand, Cyber Classroom, ร้านหนังสือ',awards:'XP เลเวล และเหรียญจากการเรียน',account:'ตรวจการบันทึกและแก้ข้อมูลที่ซิงก์ชนกัน',debt:'เครื่องมือส่วนตัว แยกจากการเรียน'};
// Phones get five places. Every page lights up the place it belongs to, so the bottom bar always shows where you are.
const places=[['home','home','วันนี้'],['courses','book','เรียน'],['plan','calendar','แผน'],['notes','notes','สมุดจด'],['menu','menu','เมนู']];
const placeOf=view=>{
 const parent=sectionFor(view)?.pages[0][0];
 return places.some(([key])=>key===parent)?parent:'menu';
};
const courseEmoji={POL1101:'🏛️',POL2104:'🗳️',POL2106:'🦉',POL2107:'⚖️',POL2200:'🌏',POL2301:'🏢',POL2303:'🤝'};
const emojiOf=id=>courseEmoji[id]||'📘';
// fresh marks the one element a click just changed, so only it animates after the full re-render.
let fresh=null,sessionReviewed=0,planToolsOpen=false;
let toastTimer;
let registrationTerm=0,regQuery='',regFocus='';
let planDate=today()<readingStart?readingStart:today();
function toast(msg){const el=document.querySelector('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3000);}
function storageWarning(message){const el=document.querySelector('#storage-warning');el.hidden=!message;el.textContent=message||'';}
if(loaded.error)storageWarning(loaded.error);
if(contentStatus.warning){const el=document.querySelector('#content-warning');el.hidden=false;el.textContent=contentStatus.warning;}
// Debt numbers ride in the synced progress record so they open on every device.
// The browser copy is kept too; it seeds the account once, and is never preferred over synced data.
const debtStore={
 getItem(k){return Object.hasOwn(state.debt||{},k)?state.debt[k]:k===snapshotKey?null:storage.getItem(k);},
 setItem(k,v){const before=state.debt;state.debt={...state.debt,[k]:v};if(!save()){state.debt=before;const err=Error('not saved');err.userMessage='ยังบันทึกเข้าพื้นที่ออนไลน์ไม่ได้ (กำลังเชื่อมต่อ) กรุณาลองอีกครั้งในอีกสักครู่';throw err;}try{if(k!==snapshotKey)storage.setItem(k,v);}catch{/* the synced copy is the record */}}
};
function adoptLocalDebt(){
 const missing=DEBT_KEYS.filter(k=>k!==snapshotKey&&!Object.hasOwn(state.debt||{},k)).map(k=>{try{return [k,storage.getItem(k)];}catch{return [k,null];}}).filter(([,v])=>typeof v==='string');
 if(!missing.length||!studySpace.info().canEdit)return;
 const before=state.debt;state.debt={...state.debt,...Object.fromEntries(missing)};if(!save())state.debt=before;
}
function save(){try{const ok=studySpace.saveProgress(state);storageWarning(studySpace.info().cacheWarning);return ok;}catch(err){storageWarning(err.message);return false;}}
const link=(hash,text,cls='button primary')=>`<a class="${cls}" href="#${hash}">${text}</a>`;
const badge=(txt,cls='')=>`<span class="badge ${cls}">${e(txt)}</span>`;
const courseById=id=>courses.find(c=>c.id===id);
const lessonById=id=>lessons.find(l=>l.id===id);
const colorOf=id=>courseColors[Math.max(0,courses.findIndex(v=>v.id===id))%courseColors.length];
const loadLabel={'หนัก':'เนื้อหาหนัก','กลาง':'ปานกลาง','เบากว่า':'อ่านคล่อง'};
function heading(title,description,action=''){return `<div class="page-heading"><div><h1>${title}</h1>${description?`<details class="action-help"><summary>รายละเอียด</summary><p>${description}</p></details>`:''}</div>${action}</div>`;}
function smallProgress(p){return `<div class="progress-label"><span>ติวแล้ว ${p.done} / ${p.total} บท</span><b>${p.percent}%</b></div><div class="progress-track" role="progressbar" aria-valuenow="${p.percent}" aria-valuemin="0" aria-valuemax="100" aria-label="ความคืบหน้าติวก่อนเรียน"><span style="width:${p.percent}%"></span></div>`;}
function bangkokHour(){return Number(new Intl.DateTimeFormat('en-GB',{hour:'numeric',hourCycle:'h23',timeZone:'Asia/Bangkok'}).format(new Date()));}
function greeting(){const h=bangkokHour();return h<5?'ดึกแล้ว พักบ้างนะ':h<12?'สวัสดีตอนเช้า':h<17?'สวัสดีตอนบ่าย':'สวัสดีตอนเย็น';}
function meter(pct,label){return `<div class="xp-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${e(label)}"><span style="width:${pct}%"></span></div>`;}
function card(c){const p=courseProgress(state,c.id),all=p.done>=p.total;return `<a class="course-card${all?' complete':''}" href="#course/${c.id}" style="--course:${colorOf(c.id)}"><div class="cc-top"><span class="cc-emoji" aria-hidden="true">${emojiOf(c.id)}</span><div class="cc-tags"><span class="cc-code">${c.id}</span><span class="cc-load">${e(loadLabel[c.load]||c.load)}</span></div>${all?'<span class="cc-crown" title="ติวครบทุกบทแล้ว">👑</span>':''}</div><h3>${e(c.title)}</h3><p>${e(c.reason)}</p>${smallProgress(p)}<div class="cc-foot"><span class="cc-exam">${icon('calendar',16)} สอบ ${thaiDate(c.exam,true)} · คาบ ${c.slot}</span><span class="cc-go">${all?'ทบทวน':p.done?'ติวต่อ':'เริ่มติว'} ${icon('arrow',16)}</span></div></a>`;}

function blockRow(b,doneIds){const done=doneIds.includes(b.id);return `<li class="block ${done?'is-done':''} ${b.id==='examday'?'is-exam':''}" style="--course:${b.course?colorOf(b.course):'var(--blue)'}"${fresh==='block:'+b.id?' data-fresh':''}><button type="button" class="block-check" data-action="block" data-id="${b.id}" aria-pressed="${done}" aria-label="${done?'ยกเลิกเครื่องหมาย':'ทำช่วงนี้แล้ว'}: ${e(b.title)}">${icon('check',20)}</button><div class="block-body"><div class="block-top"><span class="block-time">${b.minutes?`${icon('clock',15)} ${b.minutes} นาที`:`${icon('star',15)} วันสอบ`}</span>${b.course?`<span class="chip">${emojiOf(b.course)} ${b.course}</span>`:''}${b.href?`<a class="block-go" href="${b.href}" aria-label="เริ่ม: ${e(b.title)}">เริ่ม ${icon('arrow',16)}</a>`:''}</div><h3>${e(b.title)}</h3><p>${e(b.detail)}</p></div></li>`;}
// The day's blocks come first; picking another date or fewer hours folds away under the list.
const useAfter=day=>day>=readingStart;
const viewedPlan=(day)=>useAfter(day)?afterPlan(state,day):dailyPlan(state,day);
function afterDayHTML(){
 const v=afterPlan(state,planDate),end=planDate>'2027-03-22',pre=today()<readingStart;
 return `<section class="today panel"><div class="eyebrow">แผนอ่านส่วนตัว · ${thaiDate(planDate,true)}</div><h2>${end?'สิ้นสุดแผนภาคนี้':v.code?'หลังคาบ · '+v.code:'รอเรียนคาบแรกก่อนอ่าน'}</h2><p>${pre?'เริ่มจันทร์ 16 พ.ย. 2569 ตอนนี้ยังไม่ต้องอ่านล่วงหน้า':end?'พักได้เลย':v.code?'อ่าน 1 ชั่วโมงพอ ถ้ามีแรงค่อยเพิ่มอีก 1 ชั่วโมง':'เมื่อเรียนสดหรือดูย้อนหลังจบ กด “เรียนคาบแรกแล้ว” ที่วิชานั้น'}</p>
 ${v.lectures.length?'<p><b>คาบในวันที่เลือก:</b> '+v.lectures.map(x=>x.course+' '+x.time+' · '+e(x.room)+(x.clash?' (ชน)':'')).join(' / ')+'</p>':''}
 ${!end?firstChecklist(state):''}
 ${v.code?`<label>วิชาที่จะทวน <select id="after-course">${v.allowed.map(c=>`<option value="${c}" ${v.code===c?'selected':''}>${c} · ${e(courseById(c).title)}</option>`).join('')}</select></label><ol class="blocks">${v.blocks.map(b=>blockRow(b,state.planDone[planDate]||[])).join('')}</ol><button class="button secondary" data-action="reading-extra" aria-pressed="${v.hours===2}">${v.hours===2?'กลับเป็น 1 ชั่วโมง':'มีเวลาเพิ่มอีก 1 ชั่วโมง'}</button>`:''}
 <details class="plan-tools"${planToolsOpen?' open':''}><summary>เปลี่ยนวันที่อ่าน</summary><label>เลือกวันอ่าน <input type="date" id="study-plan-date" value="${planDate}" min="${STUDY_START}" max="2027-03-22"></label> <button class="button secondary small" data-action="plan-today">${pre?'วันเริ่มแผน':'วันนี้'}</button></details></section>`;
}
function todayPlanHTML(){
 if(useAfter(planDate))return afterDayHTML();
 const day=planDate,plan=dailyPlan(state,day),doneIds=state.planDone[day]||[];
 if(!plan.blocks.length)return `<section class="today panel"><div class="today-head"><div><span class="eyebrow">แผนอ่านส่วนตัว</span><h2>สอบครบทั้ง 7 วิชาแล้ว 🎉</h2><p>พักให้เต็มที่ แล้วบันทึกผลสอบในหน้าแผนลงทะเบียน</p></div></div>${link('registration','ไปที่แผนลงทะเบียน')}</section>`;
 const pct=Math.round(plan.done/plan.blocks.length*100),complete=plan.done===plan.blocks.length,time=plan.minutes>=60?`${Math.round(plan.minutes/6)/10} ชั่วโมง`:`${plan.minutes} นาที`;
 return `<section class="today panel${complete?' is-complete':''}" aria-labelledby="today-title"><div class="today-head"><div><span class="eyebrow">แผนอ่านส่วนตัว · ${thaiDate(day,true)}</span><h2 id="today-title">${complete?'ครบแผนวันนี้แล้ว เก่งมาก! 🎉':`อ่าน ${time} · แบ่ง ${plan.blocks.length} ช่วง`}</h2><p>${complete?'พักสายตาแล้วพรุ่งนี้มาต่อกัน หรือทบทวนการ์ดเพิ่มก็ได้':`ทำทีละช่วง เสร็จแล้วแตะวงกลม · ช่วงละ +${XP.block} XP`}</p></div><div class="today-ring" style="--p:${pct}%" role="img" aria-label="ทำแล้ว ${plan.done} จาก ${plan.blocks.length} ช่วง"><b>${plan.done}/${plan.blocks.length}</b><span>ช่วง</span></div></div>
 <ol class="blocks">${plan.blocks.map(b=>blockRow(b,doneIds)).join('')}</ol>
 <details class="plan-tools"${planToolsOpen?' open':''}><summary>${icon('calendar',17)}<span>เปลี่ยนวันที่ หรือเวลาอ่าน</span><b>${plan.hours} ชม.</b></summary><div class="plan-date-controls"><label>เลือกวันอ่าน <input type="date" id="study-plan-date" value="${day}" min="${STUDY_START}" max="2027-03-22"></label><button class="button secondary small" data-action="plan-today">${today()<STUDY_START?'วันเริ่มแผน':'วันนี้'}</button></div><div class="hours-picker" role="group" aria-label="เวลาอ่านส่วนตัวของวันที่เลือก"><span>วันที่เลือกมีเวลา</span>${studyHours.map(h=>`<button type="button" class="hour-chip ${plan.hours===h?'active':''}" data-action="hours" data-value="${h}" aria-pressed="${plan.hours===h}">${h} ชม.${h===1?' <small>วันยุ่ง</small>':''}</button>`).join('')}</div><p class="plan-note">แอปจัดวันอ่านให้ครบ 7 วิชาต่อสัปดาห์ เริ่ม 1 พ.ย. 2569 · วันอ่านอาจไม่ตรงวันบรรยาย <a href="#calendar">ดูวันบรรยาย →</a></p></details></section>`;
}
function journeyHTML(day){const current=phaseFor(day);const idx=studyPhases.indexOf(current);return `<section class="journey"><div class="section-heading"><div><h2>เส้นทางถึงวันสอบ</h2><p>แบ่งเป็น 4 ช่วง แผนอ่านส่วนตัวจะเปลี่ยนตามช่วงให้อัตโนมัติ</p></div></div><ol class="journey-steps">${studyPhases.map((p,i)=>`<li class="${i<idx?'past':i===idx?'current':''}"><span class="step">${i<idx?icon('check',16):i+1}</span><div><b>${e(p.name)}</b><small>${e(p.range)}</small><p>${e(p.goal)}</p></div></li>`).join('')}</ol></section>`;}
// The coach line reacts to the day: first lesson, partly done, finished, or too late at night.
function coach(plan){
 if(useAfter(plan.day)&&!plan.blocks.length&&plan.day<='2027-03-22')return ['happy','เรียนคาบแรกก่อน แล้วค่อยทวนจากโน้ตของวิชานั้น วันละ 1 ชั่วโมงพอ'];
 const h=bangkokHour(),left=plan.blocks.length-plan.done;
 if(!plan.blocks.length)return ['cheer','สอบครบแล้ว! เก่งมาก บันทึกผลสอบไว้ในแผนลงทะเบียนได้เลย'];
 if(!left)return ['cheer','ครบแผนวันนี้แล้ว เก่งมาก! พักผ่อนให้เต็มที่ แล้วพรุ่งนี้มาลุยต่อกัน'];
 if(today()<STUDY_START&&!plan.done)return ['happy','ติวล่วงหน้าได้เลย! แผนอ่านเริ่ม 1 พ.ย. 2569 ลองดูช่วงอ่านวันแรกไว้ก่อนก็ได้'];
 if(h<5||h>=23)return ['sleepy','ดึกแล้วนะ อ่านเบา ๆ สัก 10 นาทีพอ แล้วไปพักผ่อนกัน'];
 if(!state.completed.length&&!plan.done)return ['happy',`เริ่มบทแรกกันเลย! อ่าน “เข้าใจใน 1 นาที” ก่อน อ่านจบรับ +${XP.lesson} XP`];
 if(plan.done)return ['happy',`อีก ${left} ช่วงก็ครบแผนวันนี้แล้ว สู้ ๆ นะ 💪`];
 return ['happy',`วันนี้มี ${plan.blocks.length} ช่วง เริ่มจากช่วงแรกสั้น ๆ ก่อนก็ได้`];
}
function weekPanel(day){const s=streak(state,day),best=bestStreak(state),week=weekDays(state,day),active=week.filter(d=>d.active).length;return `<section class="panel week-panel" aria-labelledby="week-title"><div class="panel-head"><h3 id="week-title">🔥 สัปดาห์นี้เรียน ${active} วัน</h3><span>สูงสุด ${best} วันติด</span></div><ol class="week-dots">${week.map(d=>`<li class="${d.active?'on':''}${d.today?' is-today':''}${d.future?' future':''}" aria-label="${d.label} ${d.active?'เรียนแล้ว':d.future?'ยังไม่ถึง':'ยังไม่ได้เรียน'}"><span>${d.active?'✓':''}</span><small>${d.label}</small></li>`).join('')}</ol><p>${s?`เรียนต่อเนื่อง ${s} วันแล้ว มาต่ออีกวันนะ`:'ติ๊กแผนวันนี้สัก 1 ช่วง เพื่อเริ่มนับวันต่อเนื่อง'}</p></section>`;}
function progressText(b){return b.unit==='%'?`${b.have}% / ${b.need}%`:`${b.have} / ${b.need} ${b.unit}`;}
function badgePanel(){const list=badges(state),got=list.filter(b=>b.earned).length,b=nextBadge(state);return `<a class="panel badge-next" href="#awards"><span class="eyebrow">เหรียญรางวัล · ได้แล้ว ${got}/${list.length}</span>${b?`<div class="bn-row"><span class="bn-icon" aria-hidden="true">${b.icon}</span><div><b>เหรียญถัดไป: ${e(b.title)}</b><small>${e(b.detail)}</small></div></div>${meter(Math.round(b.have/b.need*100),`ความคืบหน้าเหรียญ ${b.title}`)}<small class="bn-left">${progressText(b)}</small>`:'<div class="bn-row"><span class="bn-icon" aria-hidden="true">👑</span><div><b>ได้ครบทุกเหรียญแล้ว</b><small>สุดยอดมาก!</small></div></div>'}<em>ดูรางวัลทั้งหมด ${icon('arrow',16)}</em></a>`;}
// Home answers one question: what do I do now? One button for the next step, today's blocks, then everything else.
import {etestingCard} from './etesting.js?v=20261208';
function home(){
 const day=today(),p=progress(state),list=exams(),next=list.find(c=>c.exam>=day),phase=phaseFor(day);
 const due=cardsForReview(state).length,days=next?daysBetween(day,next.exam):0;
 const plan=viewedPlan(planDate),doneIds=state.planDone[planDate]||[];
 const resume=state.lastLesson&&!state.completed.includes(state.lastLesson)?lessonById(state.lastLesson):null;
 // The next step: the first unfinished block (skipping an empty card review), else the lesson left open, else the next unread lesson.
 const quest=plan.blocks.find(b=>b.href&&!doneIds.includes(b.id)&&!(b.href==='#review'&&!due)),first=nextLesson(state);
 const cta=useAfter(planDate)&&!plan.blocks.length?{href:'#plan',label:'ดูแผนอ่านหลังคาบ',sub:'เริ่มหลังเรียนครั้งแรกของแต่ละวิชา'}:quest?{href:quest.href,label:'เริ่มช่วงถัดไปในแผน',sub:quest.title}:resume?{href:`#lesson/${resume.id}`,label:'อ่านต่อจากที่ค้างไว้',sub:`${resume.course} · บทที่ ${resume.n} ${resume.title}`}:{href:`#lesson/${first.id}`,label:p.done>=p.total?'ทบทวนบทติว':'ติวบทถัดไป',sub:`${first.course} · บทที่ ${first.n} ${first.title}`};
 const [mood,line]=coach(plan);
 return `<section class="start-card" aria-label="ภาพรวมวันนี้"><div class="start-top"><span>วันนี้</span><span>${e(phase.name)}</span></div><h1>${greeting()} 👋</h1><nav class="start-actions" aria-label="เริ่มทำงาน"><a href="#practice">${icon('target',23)} ทำข้อสอบ</a><button data-action="nb-new" data-source="general">${icon('notes',23)} เขียนโน้ต</button></nav><a class="start-resume" href="${cta.href}">${e(cta.label)} →</a></section>
 <details class="fold-panel"><summary>ภาพรวมและทางลัดวันนี้</summary><p>${next?'สอบวิชาแรก '+next.id+' · '+thaiDate(next.exam,true):'สอบครบแล้ว'}</p><nav class="practice-links">${link('review','การ์ดรอทบทวน '+due+' ใบ')}${link(resume?'lesson/'+resume.id:'courses','อ่านบทติวต่อ')}</nav></details>
 ${etestingCard(day)}
 <div class="home-grid"><div class="home-main">${todayPlanHTML()}</div><aside class="home-side">${weekPanel(day)}${badgePanel()}<details class="tip-card"><summary>เคล็ดลับคนทำงาน</summary><p>หลังจบคาบ เปิดโน้ตที่เพิ่งจดก่อน แล้วค่อยอ่านบทติวที่ตรงกับเรื่องที่อาจารย์สอน</p></details></aside></div>
 <div class="section-heading"><div><h2>7 วิชาที่ลงเรียน</h2><p>ติวก่อนเรียน อ่านจบแล้ว ${p.done} จาก ${p.total} บท</p></div>${link('courses','ดูทั้งหมด →','text-link')}</div>
 <div class="course-grid course-rail">${courses.filter(c=>c.enrolled).map(card).join('')}</div>
 <p class="other-tools">เครื่องมืออื่นที่ไม่เกี่ยวกับการเรียน: <a href="#debt">แผนจัดการหนี้ →</a></p>
 <p class="quiet-note">${e(meta.scope)} · XP และเหรียญเป็นแรงจูงใจในแอป ไม่ใช่ผลการเรียน</p>`;
}
function courseLibrary(){return `${heading('ติวก่อนเรียน',`${lessons.length} บทปูพื้นฐานทั้ง 7 วิชา · อ่านก่อนเข้าห้องเรียน`)}${prepNotice()}<label class="searchbox">${icon('search')}<input id="lesson-search" type="search" placeholder="ค้นหา เช่น ฮอบส์ POSDCORB ความชอบธรรม" value="${e(searchQuery)}" aria-label="ค้นหาเนื้อหาติวก่อนเรียน"></label><div id="library-results">${libraryResults()}</div>`;}
function libraryResults(){if(!searchQuery.trim())return `<div class="course-grid">${courses.filter(c=>c.enrolled).map(card).join('')}</div>`;const q=searchQuery.toLocaleLowerCase();const found=lessons.filter(l=>(l.course+l.title+l.intro+l.sections.map(s=>s.heading+' '+s.body).join(' ')+(l.easy?[l.easy.one,...l.easy.points,l.easy.analogy,l.easy.remember]:[]).join(' ')+l.cards.map(c=>c.front+' '+c.back).join(' ')).toLocaleLowerCase().includes(q));return `<p class="result-count">พบ ${found.length} บทเรียน</p><div class="lesson-list">${found.map(l=>lessonRow(l)).join('')||'<div class="empty">ยังไม่พบหัวข้อนี้ ลองใช้คำสั้นลงหรือค้นด้วยรหัสวิชา</div>'}</div>`;}
function lessonRow(l,isNext=false){const done=state.completed.includes(l.id);return `<a class="lesson-row ${done?'done':''}${isNext?' next':''}" href="#lesson/${l.id}" style="--course:${colorOf(l.course)}"><span class="lesson-number">${done?'★':String(l.n).padStart(2,'0')}</span><div><span class="code">${l.course} · บทที่ ${l.n}${l.part===2?' · ภาค 2 เจาะตำรา':''}${isNext?' <em class="next-flag">▶ บทถัดไป</em>':''}</span><h3>${e(l.title)}</h3><p>${e(l.easy?.one||l.intro)}</p></div><span class="lesson-duration">${l.minutes} นาที<b>${done?'อ่านจบแล้ว ✓':'เริ่มอ่าน →'}</b></span></a>`;}
function coursePage(id){const c=courseById(id);if(!c||!c.enrolled)return missing();const ls=lessons.filter(l=>l.course===id),p=courseProgress(state,id),left=daysBetween(today(),c.exam),up=nextLesson(state,id),upId=p.done<p.total?up.id:null;return `${link('courses','← ติวก่อนเรียนทุกวิชา','back-link')}<header class="course-hero" style="--course:${colorOf(id)}"><span class="course-emoji" aria-hidden="true">${emojiOf(id)}</span><div class="course-hero-main"><div class="hero-tags"><span class="cc-code">${c.id}</span><span class="origin-chip">ติวก่อนเรียน</span></div><h1>${e(c.title)}</h1><p>${e(c.reason)}</p><div class="course-facts"><span>${icon('calendar',17)} สอบ ${thaiDate(c.exam)} · คาบ ${c.slot}${left>0?` · อีก ${left} วัน`:''}</span><span>${icon('book',17)} ${e(categories[c.category])} · 3 หน่วยกิต</span><span>${icon('target',17)} ${e(loadLabel[c.load]||c.load)}</span></div></div><div class="course-hero-progress">${smallProgress(p)}${link('lesson/'+up.id,`${p.done>=p.total?'ทบทวนบทแรก':p.done?'ติวบทถัดไป':'เริ่มติวบทแรก'} ${icon('arrow',16)}`,'button white')}</div></header><nav class="classroom-course-actions" aria-label="งานในรายวิชา"><button class="button primary" data-action="nb-new" data-course="${c.id}" data-source="classroom">เขียนโน้ต</button>${link('practice','ฝึกข้อสอบ','button secondary')}<button class="button secondary" data-action="nb-filter-course" data-course="${c.id}">สมุดจดวิชานี้</button><button type="button" class="button secondary" data-action="nb-course-materials" data-course="${c.id}">${courseMaterialLabel(studySpace.notebook(),c.id)}</button></nav>${id==='POL2106'?pol2106Tutorial():''}${lectureInfo(id)}${partBlock('ภาค 1 · พื้นฐานที่ต้องเข้าใจ','แนวคิดหลักของวิชา อ่านเป็นลำดับแรก แต่ละบทมีส่วนเจาะลึกต่อท้าย',ls.filter(l=>l.part!==2),upId)}${partBlock('ภาค 2 · เจาะเนื้อหาตามตำรา','หัวข้อตามสารบัญตำราและเรื่องที่ข้อสอบมักถาม เขียนแบบจัดเต็มพร้อมตารางสรุป',ls.filter(l=>l.part===2),upId)}${courseResources(id)}<p class="quiet-note">เนื้อหาติววิชานี้มี ${ls.length} บท เรียบเรียงใหม่และมีแหล่งอ้างอิงท้ายบท ไม่ใช่คำบรรยายหรือเอกสารของอาจารย์ ใช้คู่ตำราและคำบรรยาย · ขอบเขตและรูปแบบสอบภาค 2/2569 ยังต้องตรวจประกาศผู้สอน</p>`;}
function partBlock(title,sub,list,upId=null){return list.length?`<div class="part-head"><h2>${title}</h2><p>${sub}</p></div><div class="lesson-list lesson-path">${list.map(l=>lessonRow(l,l.id===upId)).join('')}</div>`:'';}
function bodyHTML(text){return String(text).split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean).map(p=>`<p>${e(p)}</p>`).join('');}
function tableHTML(t){return `<div class="table-scroll sec-table"><table><thead><tr>${t.head.map(h=>`<th>${e(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r=>`<tr>${r.map((c,j)=>`<td data-label="${e(t.head[j])}">${e(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;}
function sectionHTML(s,i){return `<section id="section-${i}" class="reading-section"><span class="section-num">${i+1}</span><div><h2>${e(s.heading)}</h2>${bodyHTML(s.body)}${s.list?`<ul class="sec-list">${s.list.map(x=>`<li>${e(x)}</li>`).join('')}</ul>`:''}${s.table?tableHTML(s.table):''}</div></section>`;}
function sectionsHTML(l){const firstDeep=l.sections.findIndex(s=>s.deep);return l.sections.map((s,i)=>`${i===firstDeep?`<div class="part-title deep"><span>${icon('target',16)} เจาะลึก</span></div>`:''}${sectionHTML(s,i)}`).join('');}
function refsHTML(l){if(!l.refs?.length)return '';return `<section class="refs" id="section-refs"><h2>แหล่งอ้างอิงและอ่านต่อ</h2><ol>${l.refs.map(r=>`<li><b>${r.url?`<a href="${e(r.url)}" target="_blank" rel="noopener noreferrer">${e(r.title)} ↗</a>`:e(r.title)}</b><span>${e(r.detail)}</span></li>`).join('')}</ol><p class="quiet-note">เนื้อหาบทนี้เรียบเรียงใหม่โดยอาศัยแหล่งข้างต้นและความรู้พื้นฐานในสาขา ลิงก์ตรวจจากผลค้นหา ณ ต.ค. 2569 ให้เทียบกับตำราฉบับที่ใช้ภาคนี้เสมอ</p></section>`;}
function nextHTML(l,next){if(next)return `<a class="next-card" href="#lesson/${next.id}" style="--course:${colorOf(next.course)}"><span class="eyebrow">บทถัดไป · บทที่ ${next.n}</span><b>${e(next.title)}</b>${l.teaser?`<p>${e(l.teaser)}</p>`:''}<em>อ่านต่อ ${icon('arrow',16)}</em></a>`;return link('practice','เลือกวิชาฝึกทำข้อสอบ','button secondary');}
function quickHTML(l){const x=l.easy;if(!x)return '';return `<section id="section-quick" class="quick" aria-labelledby="quick-title"><div class="quick-head">${icon('bolt',18)}<span id="quick-title">เข้าใจใน 1 นาที</span></div><p class="quick-one">${e(x.one)}</p><ol class="key-points">${x.points.map(t=>`<li>${e(t)}</li>`).join('')}</ol><div class="analogy"><b>${icon('bulb',18)} เปรียบเทียบให้เห็นภาพ</b><p>${e(x.analogy)}</p></div><div class="memory"><b>${icon('star',17)} จำง่าย ๆ</b><p>${e(x.remember)}</p></div></section>`;}
function lessonPage(id){const l=lessonById(id);if(!l)return missing();const c=courseById(l.course),ls=lessons.filter(v=>v.course===l.course),next=ls.find(v=>v.n===l.n+1),done=state.completed.includes(id);
 const steps=[l.hook?['hook','✨ เปิดเรื่อง']:null,l.easy?['quick','⚡ 1 นาที']:null,['0','📖 อ่านละเอียด'],['terms','🔑 คำสำคัญ'],['finish','🏁 จบบท']].filter(Boolean);
 return `${link('course/'+l.course,'← '+l.course+' · ดูบทติวทั้งหมด','back-link')}
 <header class="lesson-hero" style="--course:${colorOf(l.course)}"><div class="lesson-hero-top"><span class="cc-code">${emojiOf(l.course)} ${l.course}</span><span class="origin-chip">ติวก่อนเรียน</span><span>บทที่ ${l.n} / ${ls.length} · ${l.part===2?'ภาค 2 เจาะตำรา':'ภาค 1 พื้นฐาน'} · ประมาณ ${l.minutes} นาที</span><button class="font-toggle" data-action="font">${state.font==='large'?'ก ลดตัวอักษร':'ก+ ขยายตัวอักษร'}</button></div><h1>${e(l.title)}</h1><p>${e(c.title)} · ${e(l.intro)}</p><div class="lesson-hero-foot"><div class="lesson-dots" aria-label="บทในวิชานี้">${ls.map(v=>`<a href="#lesson/${v.id}" class="${v.id===id?'here':''} ${state.completed.includes(v.id)?'read':''}" aria-label="บทที่ ${v.n}${state.completed.includes(v.id)?' อ่านจบแล้ว':''}">${v.n}</a>`).join('')}</div><span class="reward-chip${done?' got':''}">${done?`✓ ได้ +${XP.lesson} XP แล้ว`:`🎁 อ่านจบรับ +${XP.lesson} XP`}</span></div></header>
 <nav class="lesson-steps" aria-label="ไปยังส่วนของบทเรียน">${steps.map(([k,t])=>`<button type="button" data-action="section" data-index="${k}">${t}</button>`).join('')}</nav>
 <div class="reader-layout"><article class="reading-article">${l.hook?`<section class="hook" id="section-hook"><span class="hook-label">${icon('spark',16)} เปิดเรื่อง</span><p>${e(l.hook)}</p></section>`:''}${quickHTML(l)}<div class="part-title"><span>อ่านละเอียด</span></div>${sectionsHTML(l)}
 <section class="worked-example"><div class="eyebrow">ลองใช้แนวคิด</div><h2>จากสถานการณ์สู่การวิเคราะห์</h2><p>${e(l.example.situation)}</p><div class="analysis-box"><strong>วิธีมองเรื่องนี้</strong><p>${e(l.example.analysis)}</p></div></section><div class="trap"><strong>${icon('alert',18)} จุดที่มักสับสน</strong><p>${e(l.trap)}</p></div>
 <section class="recap" id="section-terms"><div class="recap-head"><div><h2>คำสำคัญและชื่อที่ควรจำ</h2><p class="recap-note">แตะการ์ดเพื่อทายความหมายก่อนเปิดดู · คำเหล่านี้จะเข้าแฟลชการ์ดให้ทบทวนตามรอบ หลังกด “อ่านจบ”</p></div><button type="button" class="text-button" data-action="terms-all">เปิดดูทั้งหมด</button></div><div class="term-grid">${l.cards.map(c=>`<button type="button" class="term" data-action="term" aria-pressed="false"><span class="term-front"><b>${e(c.front)}</b><small>แตะเพื่อดูความหมาย</small></span><span class="term-back"><b>${e(c.front)}</b><span>${e(c.back)}</span></span></button>`).join('')}</div></section>
 ${refsHTML(l)}<div class="reflection"><strong>อธิบายให้ตัวเองฟัง</strong><p>${e(l.reflection)}</p></div>
 <section class="lesson-finish${done?' is-done':''}" id="section-finish"${fresh==='complete:'+id?' data-fresh':''}><div class="finish-mascot">${mascot(done?'cheer':'happy',92)}</div><div class="finish-body"><h2>${done?'อ่านจบบทนี้แล้ว เก่งมาก! 🎉':'อ่านจบแล้วใช่ไหม?'}</h2><p>${done?'การ์ดคำสำคัญเข้าคิวทบทวนแล้ว ไปต่อบทถัดไปหรือทบทวนการ์ดก็ได้':`กดเพื่อเก็บ <b>+${XP.lesson} XP</b> และส่งการ์ดคำสำคัญเข้าคิวทบทวน`}</p><div class="button-row"><button class="button ${done?'secondary':'gold'}" data-action="complete" data-id="${id}">${icon('check')} ${done?'อ่านจบแล้ว · ยกเลิกเครื่องหมาย':'ทำเครื่องหมายว่าอ่านจบ'}</button>${link('review','ทบทวนด้วยแฟลชการ์ด →','button secondary')}</div></div></section>${nextHTML(l,next)}<p class="quiet-note">เรียบเรียงใหม่ ต.ค. 2569 · ไม่ใช่คำบรรยายของอาจารย์หรือขอบเขตข้อสอบทางการ · <a href="#about">แหล่งเรียนรู้</a></p></article>
 <aside class="reading-side"><div class="sticky-side"><div class="panel"><span class="eyebrow">ในบทนี้</span><ol class="toc">${l.easy?'<li><button data-action="section" data-index="quick">เข้าใจใน 1 นาที</button></li>':''}${l.sections.map((s,i)=>`<li><button data-action="section" data-index="${i}">${e(s.heading)}</button></li>`).join('')}<li><button data-action="section" data-index="terms">คำสำคัญและชื่อที่ควรจำ</button></li>${l.refs?.length?'<li><button data-action="section" data-index="refs">แหล่งอ้างอิงและอ่านต่อ</button></li>':''}</ol></div><div class="panel note-panel"><h3>${icon('notes')} บันทึกของฉัน</h3><button class="button secondary" data-action="nb-from-lesson" data-lesson="${id}">ไฮไลต์ / แทรกรูปในสมุดจด →</button><p>เขียนสิ่งที่เข้าใจ หรือคำถามที่จะกลับมาค้น</p><label class="sr-only" for="lesson-note">บันทึกบท ${e(l.title)}</label><textarea id="lesson-note" data-lesson="${id}" maxlength="50000" placeholder="ลองสรุปด้วยภาษาของตัวเอง…">${e(state.notes[id]||'')}</textarea><span id="note-status" class="save-status" role="status">บันทึกโน้ตใน Supabase อัตโนมัติ</span></div></div></aside></div>`;}
function scrollReviewCard(){const card=main.querySelector?.('.flashcard,.review-empty');if(card)scrollQuestion(card,card.querySelector('h2'),document.querySelector('.topbar'));}
function review(){const due=cardsForReview(state,reviewCourse,today(),includeUnread);return `${heading('ทบทวนบทเรียน','แฟลชการ์ดจากบทที่อ่าน')}<label>วิชา<select id="review-course"><option value="">ทุกวิชา</option>${courses.filter(c=>c.enrolled).map(c=>`<option value="${c.id}" ${reviewCourse===c.id?'selected':''}>${c.id} · ${e(c.title)}</option>`).join('')}</select></label>${flashcardHTML(due)}`;}
function flashcardHTML(due){const toggle=`<label class="check-label"><input type="checkbox" id="include-unread" ${includeUnread?'checked':''}> รวมการ์ดของบทที่ยังไม่ได้กดอ่านจบ</label>`;if(!due.length)return `${toggle}<div class="empty panel review-empty">${mascot(state.completed.length||includeUnread?'cheer':'happy',104)}<h2>${state.completed.length||includeUnread?'ทบทวนครบสำหรับวันนี้แล้ว 🎉':'อ่านจบบทแรก แล้วการ์ดจะมารอที่นี่'}</h2><p>${state.completed.length||includeUnread?'บัตรที่ตอบแล้วจะกลับมาตามรอบ 1, 3 หรือ 7 วัน':'การ์ดของแต่ละบทเข้าคิวทบทวนหลังกด “ทำเครื่องหมายว่าอ่านจบ” หรือเลือกรวมการ์ดทั้งหมดด้านบน'}</p>${link('courses','กลับไปเรียนบทอื่น')}</div>`;
 const c=due[0],level=state.reviews[c.id]?.level??0,total=due.length+sessionReviewed,pct=Math.round(sessionReviewed/total*100);
 return `${toggle}<div class="deck-bar"><div class="review-counter">พร้อมทบทวน ${due.length} ใบ <span>${sessionReviewed?`รอบนี้ทบทวนแล้ว ${sessionReviewed} ใบ 🔥`:`ใบใหม่ที่ทบทวนครั้งแรกได้ +${XP.card} XP`}</span></div>${meter(pct,'ความคืบหน้าการทบทวนรอบนี้')}</div><div class="flashcard ${flipped?'flipped':''}" style="--course:${colorOf(c.course)}"><div class="fc-top"><span class="cc-code">${emojiOf(c.course)} ${c.course}</span><span class="fc-level" role="img" aria-label="ระดับความจำ ${level} จาก 3">${[1,2,3].map(n=>`<i class="${level>=n?'on':''}"></i>`).join('')}</span></div><span class="eyebrow">${flipped?'คำอธิบาย':'ลองนึกความหมาย'}</span>${flipped?`<p class="fc-term">${e(c.front)}</p>`:''}<h2>${e(flipped?c.back:c.front)}</h2><p>${e(c.title)}</p>${flipped?`<div class="review-actions"><button class="button again" data-action="remember" data-id="${c.id}" data-value="no"><span>😅 ยังไม่แม่น</span><small>เจอกันอีกพรุ่งนี้</small></button><button class="button success" data-action="remember" data-id="${c.id}" data-value="yes"><span>😎 จำได้แล้ว</span><small>เว้นระยะนานขึ้น</small></button></div><button class="text-button" data-action="flip">กลับไปดูคำถาม</button>`:'<button class="button primary" data-action="flip">👀 เปิดคำอธิบาย</button>'}</div>${flipped?'':'<p class="center muted">ลองตอบออกเสียงสั้น ๆ ก่อนเปิดการ์ด</p>'}${link('lesson/'+c.lesson,'กลับไปอ่านบทนี้ →','center text-link')}`;}
function hourTemplate(){return [['1 ชม.','วันยุ่ง','ทวน 5 → อ่าน 25 → ทำข้อสอบ 15 → เฉลย 10 → จด 5 นาที'],['2 ชม.','ทุกวัน','ทวน 15 → อ่าน 50 → ทำข้อสอบ 30 → เฉลย 20 → จด 5 นาที'],['3 ชม.','เพิ่มคำบรรยาย','แบบ 2 ชม. + ฟังคำบรรยาย RU on Demand วิชาหลัก 60 นาที'],['4 ชม.','วันหยุด','แบบ 3 ชม. + ฝึกข้อสอบเพิ่มเติม 60 นาที']];}
// Phones have no sidebar, so this page lists every place with a line on what it is for.
function menuPage(){
 const groups=sections.filter(section=>!places.some(([key])=>key===section.pages[0][0])).map(section=>{
  const [key]=section.pages[0];
  return `<a href="#${key}">${icon(section.icon,22)}<span><b>${section.label}</b><small>${section.pages.length>1?section.pages.map(p=>p[1]).join(' · '):navHelp[key]}</small></span></a>`;
 });
 return heading('เมนูเพิ่มเติม','เรียน แผน และสมุดจด เปิดได้จากแถบหลัก')+`<section class="panel"><div class="menu-tiles">${groups.join('')}</div></section>`;
}
function plan(){const day=today();if(useAfter(planDate))return heading('แผนอ่าน','เริ่ม 16 พ.ย. 2569 · เรียนก่อน อ่านตามคาบ วันละ 1–2 ชั่วโมง')+todayPlanHTML()+readingExamFormats()+weekView(planDate);return `${heading('แผนอ่าน','งานอ่านแต่ละวัน แบ่งเป็นช่วงสั้น ๆ · เลือกวันและปรับจำนวนชั่วโมงได้')}
 ${todayPlanHTML()}
 <details class="reading-settings"><summary>ตั้งเวลาอ่านประจำวัน</summary> <section class="panel hours-panel"><div><h2>เวลาอ่านส่วนตัวของฉัน</h2><p>กำหนดเวลาเริ่มต้นของแต่ละวัน หรือเลือกวันที่แล้วปรับเฉพาะวันได้ในแผนด้านบน</p></div><div class="hours-fields"><label class="field">วันทำงาน (จ.–ศ.)<select id="hours-weekday">${studyHours.map(h=>`<option value="${h}" ${state.hours.weekday===h?'selected':''}>${h} ชั่วโมง</option>`).join('')}</select></label><label class="field">วันหยุด (ส.–อา.)<select id="hours-weekend">${studyHours.map(h=>`<option value="${h}" ${state.hours.weekend===h?'selected':''}>${h} ชั่วโมง</option>`).join('')}</select></label></div><ul class="hour-templates">${hourTemplate().map(([h,label,text])=>`<li><b>${h}</b><span>${label}</span><p>${text}</p></li>`).join('')}</ul></section>
</details>
 <div class="section-heading"><div><h2>ตารางอ่านส่วนตัวประจำสัปดาห์</h2><p>ครบทั้ง 7 วิชาทุกสัปดาห์ สลับอ่านและทำโจทย์ทุกวัน · หลัง 1 ก.พ. วนทวนตามลำดับวันสอบ</p></div></div><div class="week-grid">${readingWeek.map(([dayName],i)=>{const primary=weeklyCourses[i];return `<div class="day-card ${((new Date(`${day}T12:00:00Z`).getUTCDay()+6)%7)===i?'today':''}" style="--course:${colorOf(primary)}"><span class="eyebrow">อ่านวัน${dayName}</span><b>${primary}</b><small>${e(courseById(primary).title)}</small><span class="day-second">อ่าน + ทำข้อสอบ + ทวนข้อผิด</span><span class="day-hours">${i>=5?state.hours.weekend:state.hours.weekday} ชม.</span></div>`;}).join('')}</div>
 ${readingExamFormats()}
 ${journeyHTML(day)}
`;}
// Where each planned course sits now (a moved course follows state.termMoves), so the student can look a code up.
function regResults(){const q=regQuery.replace(/\s+/g,'').toLocaleLowerCase();if(!q)return '';const rows=planSummary(state).termRows;const found=courses.filter(c=>(c.id+c.title.replace(/\s+/g,'')).toLocaleLowerCase().includes(q));if(!found.length)return `<div class="reg-results empty">ไม่พบ “${e(regQuery.trim())}” ในแผน ${courses.length} วิชานี้ · ถ้าเป็นวิชาเทียบโอนหรือวิชาอื่นนอกแผน ให้ตรวจกับระบบทะเบียน</div>`;return `<p class="result-count">พบ ${found.length} วิชา</p><ul class="reg-results">${found.slice(0,12).map(c=>{const t=rows.find(r=>r.courses.includes(c));const status=state.grades[c.id]?`ผลสอบ ${state.grades[c.id]}`:isEnrolled(state,c)?'ลงทะเบียนแล้ว':(state.termMoves[c.id]!==undefined&&state.termMoves[c.id]!==c.term)?'ย้ายภาคเองแล้ว':'แผน';return `<li><button type="button" data-action="registration-find" data-term="${t.id}" data-course="${c.id}"><span class="reg-code">${c.id}</span><span class="reg-title">${e(c.title)}</span><span class="reg-term">${e(t.name)} <small>${status}</small></span></button></li>`;}).join('')}</ul>${found.length>12?'<p class="muted">พิมพ์เพิ่มเพื่อให้แคบลง</p>':''}`;}
function registration(){const s=planSummary(state),enrolled=courses.filter(c=>isEnrolled(state,c));return `${heading('แผนลงทะเบียน','วิชาที่ลงแล้วเทอมนี้ วิชาที่จะลงภาคถัดไป และหน่วยกิตจนจบหลักสูตร',`<button class="button secondary" data-action="export-plan">${icon('download')} ส่งออกแผน (.csv)</button>`)}
 <div class="registration-summary"><div><span>ลงทะเบียนแล้ว</span><b>${enrolled.length} วิชา</b><small>${enrolled.reduce((n,c)=>n+c.credits,0)} หน่วยกิต · รวมทุกภาค</small></div><div><span>วิชาในแผนทั้งหมด</span><b>${courses.length} วิชา</b><small>${courses.reduce((n,c)=>n+c.credits,0)} หน่วยกิต · รวมที่ลงแล้ว</small></div><div><span>สอบผ่านที่บันทึก</span><b>${s.earned} นก.</b><small>เทียบโอนยืนยันแล้ว ${s.transfer} นก.</small></div></div>
 ${registrationChecklist(state,s)}
 <details class="registration-goal"><summary>เป้าหมายและเงื่อนไขของแผน</summary><div class="plan-banner"><div><span class="eyebrow">เป้าหมายทั้งหลักสูตร</span><h2>แผนเร่ง · เป้าจบฤดูร้อน/2570</h2><p>เทอมปกติ 7 วิชา · ซัมเมอร์แรก 3 วิชา · ซัมเมอร์สุดท้าย 4 วิชา (12 หน่วยกิต) ต้องได้รับอนุมัติจากคณะก่อนลงทะเบียน</p></div><b>84 <small>หน่วยกิตในแผน</small></b></div><div class="notice">แผนนี้คาดว่าเทียบโอนได้ 42 หน่วยกิต แต่ยังไม่ถือว่าอนุมัติแล้ว ทุกภาคถัดไปต้องปรับตามวิชาเปิด คาบสอบ และผลสอบจริง ระดับหนัก/กลาง/เบากว่าเป็นการประเมินเพื่อกระจายภาระ ไม่ใช่สถิติความง่าย</div>
</details>
 <div class="section-heading"><div><h2>วิชานี้ต้องลงภาคไหน</h2><p>พิมพ์รหัสหรือชื่อวิชา แล้วแตะผลค้นหาเพื่อเปิดภาคนั้น</p></div></div><label class="searchbox reg-search">${icon('search')}<input id="registration-search" type="search" autocomplete="off" placeholder="เช่น 3382, POL3382 หรือ ท้องถิ่น" value="${e(regQuery)}" aria-label="ค้นหาวิชาว่าอยู่ภาคไหน"></label><div id="registration-search-results" aria-live="polite">${regResults()}</div>
 <div class="section-heading"><div><h2>เลือกภาคเรียน</h2><p>ติ๊กช่องข้างรายวิชาเมื่อลงทะเบียนแล้ว · เอาติ๊กออกเพื่อกลับเป็นรอตามแผน</p></div></div><div class="registration-terms" role="group" aria-label="เลือกภาคเรียน">${s.termRows.map(t=>`<button type="button" class="registration-term ${registrationTerm===t.id?'active':''}" data-action="registration-term" data-term="${t.id}" aria-pressed="${registrationTerm===t.id}"><strong>${e(t.name)}</strong><span>${t.courses.length} วิชา · ${t.credits} นก.${t.over?' · เกินเพดาน':''}</span></button>`).join('')}</div>${s.termRows.filter(t=>t.id===registrationTerm).map(t=>`<section class="term-panel panel ${t.over?'over':''}"><div class="term-title"><div><span class="term-number">${t.id===6?'เผื่อ':String(t.id+1).padStart(2,'0')}</span><div><h3>${t.name}</h3><span>${t.courses.filter(c=>isEnrolled(state,c)).length} จาก ${t.courses.length} วิชาลงทะเบียนแล้ว</span></div></div><div><b>${t.credits} นก.</b><span>หนัก ${t.heavy} / กลาง ${t.courses.filter(c=>c.load==='กลาง').length} / เบากว่า ${t.courses.filter(c=>c.load==='เบากว่า').length}</span></div></div>${t.over?`<div class="notice danger">เกินเพดานวางแผน ${t.cap} หน่วยกิต ต้องลดหรือขอสิทธิตามระเบียบก่อนลงจริง</div>`:''}${t.heavy>2?'<div class="notice">วิชาที่ประเมินว่าหนักเกิน 2 วิชาในภาคนี้ ลองกระจายภาระอีกครั้ง</div>':''}${t.courses.length?`<div class="table-scroll"><table><thead><tr><th>วิชา</th><th>หมวด / ภาระ</th><th>วันสอบ</th><th>ผลสอบที่บันทึกเอง</th>${t.id?' <th>ย้ายไปภาค</th>':''}</tr></thead><tbody>${t.courses.map(c=>`<tr id="reg-row-${c.id}"${regFocus===c.id?' class="reg-hit"':''}><td><b>${c.id}</b><div>${e(c.title)}</div>${enrollmentControl(state,c)}${registrationExam(c.id,t.name)}<small>${e(c.reason)}</small></td><td>${e(categories[c.category])}<br>${badge(c.load,c.load==='หนัก'?'amber':'')}</td><td>${c.exam?`${thaiDate(c.exam,true)}<br>คาบ ${c.slot}`:'รอประกาศ'}</td><td><select class="grade-select" data-course="${c.id}" aria-label="ผลสอบ ${c.id}"><option value="">${isEnrolled(state,c)?'ลงแล้ว / รอสอบ':'ยังไม่บันทึก'}</option>${['A','B+','B','C+','C','D+','D','F'].map(g=>`<option ${state.grades[c.id]===g?'selected':''}>${g}</option>`).join('')}</select></td>${t.id?`<td><select class="move-select" data-course="${c.id}" aria-label="ย้าย ${c.id}">${terms.filter(v=>v.id>0).map(v=>`<option value="${v.id}" ${v.id===t.id?'selected':''}>${v.name}</option>`).join('')}</select></td>`:''}</tr>`).join('')}</tbody></table></div>`:'<p class="muted">ยังไม่มีวิชา ใช้เผื่อวิชาที่ต้องเลื่อนหรือสอบใหม่</p>'}</section>`).join('')}
 <div class="split-grid"><section class="panel"><h2>ติดตามผลที่ยืนยันแล้ว</h2><p>กรอกเฉพาะหน่วยกิตที่มหาวิทยาลัยอนุมัติ</p><label class="field">ศึกษาทั่วไปที่อนุมัติ (0–30)<input id="transfer-general" type="number" min="0" max="30" step="1" value="${state.transfer.general}"></label><label class="field">เลือกเสรีที่อนุมัติ (0–12)<input id="transfer-free" type="number" min="0" max="12" step="1" value="${state.transfer.free}"></label><button class="button secondary" data-action="save-transfer">บันทึกผลเทียบโอน</button><div class="metrics-line">เทียบโอนยืนยัน <b>${s.transfer}</b> · สอบผ่าน <b>${s.earned}</b> · ยังไม่ยืนยันครบหลักสูตร <b>${s.remaining}</b> นก.</div><p>GPA จำลองจากเกรดที่บันทึก: <b>${s.gpa===null?'ยังไม่มีข้อมูล':s.gpa.toFixed(2)}</b></p><small>ไม่รวมเทียบโอน; ไม่จำลองกฎสอบซ้ำหรือแทนเกรด ใช้ผลทางการตัดสินจบ และต้องครบหมวด + GPA ตามเกณฑ์</small></section><section class="panel"><h2>ก่อนลงทะเบียนภาคถัดไป</h2><ul class="simple-list"><li>ตรวจรายวิชาที่เปิดรับและวันสอบจากประกาศของภาคนั้น</li><li>นำผลสอบจริงมาปรับแผน แล้วกระจายวิชาหนักให้เหมาะกับเวลาอ่าน</li><li>หากวิชาไม่เปิดหรือสอบชน ให้สลับวิชาในหมวดเดิม พร้อมตรวจหน่วยกิตไม่ซ้ำ</li><li>วิชาเทอมแรกลงแล้ว การเพิ่ม–ถอนต้องทำตามปฏิทินมหาวิทยาลัย</li></ul></section></div>
 <p class="quiet-note">ลำดับในแผนเป็นคำแนะนำในการปูพื้นฐาน ไม่ใช่การยืนยันวิชาบังคับก่อนตามทะเบียน · ยังไม่ยืนยันรูปแบบข้อสอบของแต่ละวิชา</p>`;}
function examPage(){const items=exams(),clashes=examClashes(items),day=today();return `${heading('ฝึกทำข้อสอบ','เลือกรายวิชาเพื่อเปิดชุดข้อสอบ',`<button class="button secondary" data-action="calendar">${icon('download')} เพิ่มลงปฏิทิน</button>`)}${etestingCard(day)}<article class="panel"><span class="cc-code">สอบแข่งขัน · เป้าหมายปี 2571</span><h2>ติวสอบปลัด</h2><a class="button secondary" href="./ram-exams/practice.html?course=PALAD">เปิดคลังข้อสอบปลัด →</a></article><div class="exam-summary"><span class="stat-icon">${icon('check')}</span><div><b>${clashes.length?'พบคาบสอบซ้ำ':'7 วิชา · วันและคาบไม่ชนกันในรายการนี้'}</b><p>สอบระหว่าง 10–22 มีนาคม 2570 · A/B เป็นรหัสคาบ ให้ตรวจชั่วโมงสอบและห้องสอบจากตารางรายบุคคล</p></div></div><div class="exam-timeline">${items.map(c=>{const left=daysBetween(day,c.exam);return `<article class="exam-item ${left<0?'past':''}" style="--course:${colorOf(c.id)}"><div class="exam-date"><b>${Number(c.exam.slice(8))}</b><span>มี.ค. 2570</span></div><div class="exam-info"><span class="cc-code">${emojiOf(c.id)} ${c.id}</span><h3>${e(c.title)}</h3><span class="muted">3 หน่วยกิต · ${left>0?`อีก ${left} วัน`:left===0?'สอบวันนี้':'สอบแล้ว'}</span></div><span class="slot">คาบ ${c.slot}</span><div class="exam-actions">${c.id==='POL2106'?'<a class="button primary small" href="#practice/POL2106">ทำข้อสอบเก่า · 7 ชุด</a>':c.id==='POL2301'?'<a class="button primary small" href="./ram-exams/practice.html?course=POL2301-OWN">ข้อสอบเก่า · 5 ภาค</a>':''}<a class="button secondary small" href="./ram-exams/practice.html?course=${c.id}">ฝึกชุด Ram Test Hub</a></div></article>`;}).join('')}</div>`;}
function notes(){return notebookPage(studySpace,state);}
function about(){return `${heading('แหล่งเรียนรู้และข้อตกลงของแผน','ข้อมูลที่ใช้สร้างห้องเรียนนี้ · อัปเดตตุลาคม 2569')}<div class="panel source-intro"><h2>อ่านบทพื้นฐาน แล้วเรียนต่อกับอาจารย์</h2><p>${e(meta.scope)} เนื้อหาแนวคิดและตัวอย่างในแอปเป็นงานเรียบเรียงใหม่ ไม่ได้คัดลอกตำราหรือถอดคำบรรยายมหาวิทยาลัย คำถามเป็นแบบฝึกของแอป ไม่ใช่ข้อสอบจริง ส่วน “เข้าใจใน 1 นาที” เป็นสรุปภาษาง่ายและชื่อแนวคิดที่ตำรารัฐศาสตร์ใช้ทั่วไป</p><p>ยังไม่ได้ตรวจความครอบคลุมกับแผนการสอนของผู้สอนภาค 2/2569 ทุกคน ให้นำหัวข้อที่อาจารย์ประกาศมาเทียบและเพิ่มบันทึกหลังเรียน โดยเฉพาะกฎหมาย กติกาสถาบัน และเหตุการณ์ร่วมสมัยที่เปลี่ยนได้</p></div><div class="source-grid">${sources.map(s=>`<article class="panel"><span class="source-icon">${icon(s.url?'link':'notes')}</span><h3>${e(s.title)}</h3><p>${e(s.detail)}</p>${s.url?`<a class="text-link" href="${e(s.url)}" target="_blank" rel="noopener noreferrer">เปิดแหล่งข้อมูล ↗</a>`:badge('หลักฐานจากผู้เรียน','green')}${s.backupUrl?`<p><a class="button secondary small" href="${e(s.backupUrl)}" target="_blank" rel="noopener noreferrer">เปิดสำเนาตารางในแอป ↗</a></p>`:''}${s.listingUrl?`<p><a class="text-link" href="${e(s.listingUrl)}" target="_blank" rel="noopener noreferrer">หน้ารวมประกาศของมหาวิทยาลัย ↗</a></p>`:''}${s.accessNote?`<p class="quiet-note">${e(s.accessNote)}</p>`:''}</article>`).join('')}</div><section class="panel context"><h2>สิ่งที่ตกลงไว้สำหรับแผนนี้</h2><ul class="simple-list"><li>เรียนปริญญาตรีใบที่สอง ใช้สิทธิเทียบโอนวุฒิจากสถาบันอื่น ฐานแผน C บริหารรัฐกิจ ส่วนกลาง</li><li>เรียนไปด้วยทำงานไปด้วย มีเวลาเรียนวันละ 1–4 ชั่วโมง แผนรายวันจึงแบ่งเป็นช่วงสั้น เลือกได้ตั้งแต่ 1 ถึง 4 ชั่วโมงในแต่ละวัน</li><li>ให้การเรียนจบเร็วและสอบผ่านเป็นเป้าหมายหลัก ไม่เลือกวิชาเพื่อนำไปประยุกต์กับงานเดิม</li><li>เป้าหมายเดิมเรื่องสอบปลัดยังเป็นบริบทระยะยาว แต่แผนนี้ไม่บังคับอ่านติวเพิ่ม และไม่คาดเดาวันเปิดสอบรอบหน้า</li><li>เทอมแรกใช้ 7 วิชาที่ลงจริงตามภาพ ไม่ใช้รายการตัวอย่างหรือรายการในแผน Excel เก่าแทน</li><li>POL2104 นับเป็นวิชาเลือกในคณะของแผน C ส่วน POL2301 และ POL2303 เป็นเอกบังคับ C</li><li>การลงข้ามกลุ่มวิชาไม่ได้ทำให้ยืนยันขั้นตอนประกาศแผนกับคณะได้ อาศัยโครงสร้างที่เรียนครบและข้อมูลทะเบียนของมหาวิทยาลัย</li><li>คาดเทียบโอน 42 นก. และวางแผนเรียน 84 นก. ผลอนุมัติรายบุคคลและการสำเร็จการศึกษาต้องใช้หลักฐานทางการ</li></ul><details><summary>ข้อมูลค่าใช้จ่ายที่เคยคุยกัน</summary><p>ภาพใบสมัครแสดงยอด 3,825 บาท และรายการเทียบโอนจากสถาบันอื่น 100 บาท ยอดในภาพไม่ใช่หลักฐานว่าจ่ายแล้ว ผลเทียบโอนและยอดคงเหลือต้องตรวจมหาวิทยาลัย ไม่แสดงว่าระบบจะคำนวณอัตโนมัติแน่นอน</p><p>ตามฐานประมาณ 42 นก. × 100 บาท = 4,200 บาท หาก 100 บาทแรกชำระและนับหักได้ จะคงเหลือประมาณ 4,100 บาท ทั้งนี้ขึ้นกับจำนวนอนุมัติจริงและการแจ้งยอดของคณะ</p></details></section>`;}
function settings(){return `${heading('ตั้งค่าและสำรองข้อมูล','ความคืบหน้า คำตอบ แฟลชการ์ด และบันทึกของคุณ')}<div class="split-grid"><section class="panel"><h2>เวลาอ่านส่วนตัว</h2><p>เริ่มที่ 1 ชั่วโมงหลังคาบ เพิ่มชั่วโมงที่สองเฉพาะวันที่สะดวกได้ใน <a href="#plan">แผนอ่าน</a></p></section><section class="panel"><h2>ย้ายเครื่องหรือเก็บสำรอง</h2><p>เปิดเว็บเดียวกันบนอีกเครื่องเพื่อใช้พื้นที่กลางร่วมกัน ตรวจการบันทึกได้ที่ <a href="#account">สถานะการซิงก์</a></p><button class="button primary" data-action="export">${icon('download')} ส่งออกความคืบหน้าและบันทึกข้อความ (.json)</button><label class="import-label">นำเข้าไฟล์สำรอง<input type="file" id="import-backup" accept=".json,application/json"></label><p class="quiet-note">นำเข้าจะแทนที่ข้อมูลบัญชีนี้หลังยืนยันและส่งเข้า Supabase แนะนำส่งออกก่อนทุกครั้ง ไฟล์รองรับขนาดไม่เกิน 2 MB</p>${locked?'<button class="button secondary" data-action="recover-session">ใช้ข้อมูลของรอบนี้แทนข้อมูลเดิมที่อ่านไม่ได้</button>':''}</section></div><section class="panel"><h2>นำแผนไปใช้งาน</h2><p>ส่งออกแผนทุกภาคเป็น CSV สำหรับเปิดใน Excel และวันสอบเป็นปฏิทินได้</p><div class="button-row"><button class="button secondary" data-action="export-plan">ดาวน์โหลดแผน (.csv)</button><button class="button secondary" data-action="calendar">ดาวน์โหลดปฏิทิน (.ics)</button></div><p class="quiet-note">CSV เป็นตารางข้อมูล ไม่ใช่สมุดงาน Excel หลายชีต วันสอบอนาคตระบุ “รอประกาศ”</p></section>${contentSettings()}`;}
function contentSettings(){return `<section class="panel content-settings"><h2>เนื้อหาบทเรียนและปฏิทิน</h2><p>${contentStatus.source==='supabase'?'เชื่อมต่อ Supabase แล้ว · แก้เนื้อหาในฐานข้อมูลแล้วโหลดหน้านี้ใหม่ได้':contentStatus.source==='bundled'?'ใช้เนื้อหาฉบับแก้ไขล่าสุดที่มากับแอป ซึ่งใหม่กว่าข้อมูลในฐานข้อมูล':contentStatus.source==='cache'?'กำลังใช้สำเนาข้อมูลล่าสุดที่เคยโหลดจาก Supabase':'กำลังใช้สำเนาเนื้อหาของแอป กรุณาลองโหลดข้อมูลล่าสุดอีกครั้ง'}</p><p>ข้อมูลชุดวันที่ ${thaiDate(contentStatus.catalog.updated)} · โน้ต รูปภาพ แผนส่วนตัว และความคืบหน้าเก็บใน Supabase ตามลิงก์ส่วนตัว</p><button class="button secondary" data-action="refresh-content">โหลดเนื้อหาล่าสุด</button></section>`;}
function missing(){return `<div class="empty panel">${mascot('sleepy',96)}<h1>ไม่พบหน้าที่เลือก</h1><p>เลือกบทเรียนจากรายการอีกครั้งได้เลย</p>${link('courses','ไปที่บทเรียน')}</div>`;}
function badgeHTML(b){const pct=Math.round(b.have/b.need*100);return `<article class="badge-card ${b.earned?'earned':'locked'}"><span class="bc-icon" aria-hidden="true">${b.icon}</span><b>${e(b.title)}</b><small>${e(b.detail)}</small>${b.earned?'<span class="bc-state">ได้แล้ว ✓</span>':`${meter(pct,`ความคืบหน้าเหรียญ ${b.title}`)}<span class="bc-state">${progressText(b)}</span>`}</article>`;}
function awards(){
 const xp=xpTotal(state),lv=levelInfo(xp),parts=xpParts(state),list=badges(state),got=list.filter(b=>b.earned).length,best=bestStreak(state),n=v=>v.toLocaleString('th-TH');
 return `${heading('รางวัลของฉัน','เรียนทุกวันเพื่อเก็บ XP เลเวลอัป และปลดล็อกเหรียญ · คำนวณจากความคืบหน้าที่บันทึกไว้')}
 <section class="level-hero">${mascot(lv.next===null?'cheer':'happy',120)}<div class="lh-body"><span class="lv-chip"><span aria-hidden="true">${lv.icon}</span> เลเวล ${lv.level}</span><h2>${e(lv.title)}</h2>${meter(lv.percent,'ความคืบหน้าสู่เลเวลถัดไป')}<p><b>${n(xp)} XP</b>${lv.next===null?' · เลเวลสูงสุดแล้ว 👑':` · อีก ${n(lv.toNext)} XP ถึงเลเวล ${lv.level+1}`}</p></div><div class="lh-stats"><div><b>${got}/${list.length}</b><span>เหรียญ</span></div><div><b>${best}</b><span>วันติดสูงสุด</span></div></div></section>
 <div class="section-heading"><div><h2>🏅 เหรียญรางวัล</h2><p>ได้แล้ว ${got} จาก ${list.length} เหรียญ · เหรียญที่ยังล็อกบอกว่าเหลืออีกเท่าไร</p></div></div>
 <div class="badge-grid">${list.map(badgeHTML).join('')}</div>
 <div class="split-grid"><section class="panel"><h2>วิธีเก็บ XP</h2><ul class="xp-list">${XP_SOURCES.map(([key,ic,label,rule])=>`<li><span class="xp-ic" aria-hidden="true">${ic}</span><div><b>${label}</b><small>${rule}</small></div><strong>${n(parts[key])} XP</strong></li>`).join('')}</ul></section><section class="panel"><h2>เส้นทางเลเวล</h2><ol class="level-ladder">${LEVELS.map(([min,title,ic],i)=>`<li class="${i+1<lv.level?'past':i+1===lv.level?'current':''}"><span aria-hidden="true">${ic}</span><b>เลเวล ${i+1} · ${e(title)}</b><small>${n(min)} XP</small></li>`).join('')}</ol></section></div>
 <p class="quiet-note">XP และเหรียญเป็นแรงจูงใจในแอปเท่านั้น ไม่ใช่คะแนนหรือผลการเรียนของมหาวิทยาลัย · ยกเลิกเครื่องหมายอ่านจบ XP ของบทนั้นจะหายไปด้วย ส่วน XP จากโจทย์ที่ตอบถูกแล้วยังอยู่</p>`;
}
function updateNav(){
 const section=sectionFor(currentView),active=section?.pages[0][0],place=placeOf(currentView);
 const xp=xpTotal(state),lv=levelInfo(xp),s=streak(state,today());
 const navLink=([key,i,label])=>`<a class="nav-link ${active===key?'active':''}" href="#${key}" ${active===key?'aria-current="page"':''}>${icon(i)}<span>${label}</span>${key==='courses'?`<small>${lessons.length}</small>`:''}</a>`;
 document.querySelector('#navigation').innerHTML=sections.map(({label,icon,pages})=>{
  const key=pages[0][0],item=navLink([key,icon,label]);
  return key==='debt'?`<div class="nav-group nav-other"><span class="nav-group-title">เครื่องมือส่วนตัว</span>${item}</div>`:item;
 }).join('');
 document.querySelector('#bottom-nav').innerHTML=places.map(([key,i,label])=>`<a class="${place===key?'active':''}" href="#${key}" ${place===key?'aria-current="page"':''}>${icon(i,22)}<span>${label}</span></a>`).join('');
 document.querySelector('#top-stats').innerHTML=`<a class="top-chip" href="#awards" aria-label="เรียนต่อเนื่อง ${s} วัน · เลเวล ${lv.level} ${e(lv.title)} ${xp} XP"><span aria-hidden="true">🔥</span><b>${s}</b><i aria-hidden="true"></i><span aria-hidden="true">${lv.icon}</span><b>Lv.${lv.level}</b></a>`;
 document.querySelector('#side-level').innerHTML=`<span class="sl-icon" aria-hidden="true">${lv.icon}</span><span class="sl-body"><b>Lv.${lv.level} ${e(lv.title)}</b>${meter(lv.percent,'ความคืบหน้าสู่เลเวลถัดไป')}<small>${xp.toLocaleString('th-TH')} XP${lv.next===null?' · สูงสุดแล้ว':` · อีก ${lv.toNext.toLocaleString('th-TH')} XP`}</small></span>`;
 document.querySelector('#breadcrumb').textContent=currentView==='lesson'?`${currentId.split('-')[0]} / ติวก่อนเรียน`:currentView==='prep'?`${currentId} / แนวข้อสอบ`:(section?.pages.find(([key])=>key===currentView)?.[1]||{course:'ติวก่อนเรียนรายวิชา',about:'แหล่งเรียนรู้',settings:'ตั้งค่า',note:'สมุดจด',menu:'เมนูทั้งหมด'}[currentView]||'ห้องเรียน');
}
// Thin bar at the top of a lesson that fills as the learner scrolls through it.
function readProgress(){const root=document.documentElement,bar=document.getElementById('read-progress');if(!bar?.style||!root.scrollHeight)return;const max=root.scrollHeight-(globalThis.innerHeight||0);bar.style.setProperty('--read',currentView==='lesson'&&max>0?Math.min(1,Math.max(0,(globalThis.scrollY||0)/max)).toFixed(3):'0');}
let closeExamReader;
function render(keepScroll=false){
 const inReader=currentView==='practice'&&currentId==='POL2106';
 if(inReader&&closeExamReader){updateNav();return;}
 closeExamReader?.();closeExamReader=null;
 destroyEditor();const oldY=window.scrollY;document.documentElement.dataset.font=state.font;document.documentElement.dataset.view=currentView;updateNav();
 const info=studySpace.info();
 main.innerHTML=inReader?examReader():sectionTabs(currentView)+({home,debt:()=>{adoptLocalDebt();if(!info.hydrated&&info.phase==='loading')return '<section class="panel" role="status">กำลังโหลดแผนหนี้และประวัติการจ่ายของพื้นที่นี้…</section>';if(!info.hydrated||!info.canEdit)return '<section class="panel" role="status">ยังโหลดแผนหนี้จากพื้นที่ออนไลน์ไม่เสร็จ กรุณาตรวจสถานะการเชื่อมต่อและลองเปิดใหม่</section>';const latest=updatedPage(debtStore,currentId,info.canEdit);return latest?'<section class="panel"><button class="button secondary" data-action="account-cloud-debt">รับเฉพาะยอดหนี้จาก Cloud</button><p class="quiet-note">ใช้เมื่อยอดที่แสดงไม่ตรงกับ Cloud โดยรักษาสมุดจดและงานอื่นที่ยังไม่ได้ซิงก์</p></section>'+latest:('<section class="panel" role="alert"><h2>ยังไม่พบแผนหนี้ฉบับล่าสุด</h2><p>ไม่แสดงแผนเก่าและยอดค้างเก่าที่อาจผิด กรุณาตรวจพื้นที่ซิงก์ หรือนำเข้าแผนฉบับใหม่</p></section>'+importPanel());},practice:examPage,documents:()=>documentsPage(currentId),courses:courseLibrary,classroom:()=>classroomPage(studySpace),course:()=>coursePage(currentId),prep:examPage,lesson:()=>lessonPage(currentId),review,plan,registration,calendar:()=>calendarPage(state,info.canEdit),menu:menuPage,exams:examPage,notes,note:()=>notePage(studySpace,currentId),account:()=>accountPage(studySpace),resources:()=>resourcesPage(state),about,settings,awards}[currentView]||missing)();
 if(inReader)closeExamReader=mountExamReader(main.querySelector('#exam-reader'));
 fresh=null;
 if(typeof document.querySelectorAll==='function')document.querySelectorAll('[data-sync-status]').forEach(el=>{if(el.classList?.contains('paper-cloud')&&el.closest?.('.paper-has-draft,.paper-ink-pending'))return;el.textContent=info.status;if(el.classList?.contains('paper-cloud'))el.dataset.phase=info.phase;});
 document.title=`${currentView==='lesson'?(lessonById(currentId)?.title||'บทเรียน'):document.querySelector('#breadcrumb').textContent} · RU Study Planner`;
 if(info.canEdit&&currentView==='note'&&typeof window.location!=='undefined')mountEditor(studySpace,currentId);
 if(keepScroll)window.scrollTo(0,oldY);else window.scrollTo(0,0);
 readProgress();
}
let renderedHash=null,leaving=false;
function showExitSaving(){
 const d=document.createElement('dialog');d.className='exit-save-dialog';d.setAttribute('aria-label','กำลังบันทึกก่อนออก');
 d.innerHTML='<h2>กำลังบันทึกก่อนออก…</h2><p role="status" aria-live="polite">กำลังซิงก์ข้อมูลล่าสุดกับ Cloud</p>';
 d.addEventListener('cancel',event=>event.preventDefault());document.body.append(d);d.showModal();return ()=>{d.close();d.remove();};
}
function navigate(){
 if(leaving)return;
 const previous=renderedHash,requested=location.hash;
 if(previous===null||requested===previous||!globalThis.window?.history?.replaceState){applyNavigation();return;}
 const stay=()=>{window.history.replaceState(window.history.state,'',previous||location.pathname+location.search);};
 try{
  if(currentView==='note'&&!checkpointActivePaper()){stay();toast('ยังออกไม่ได้ · กรุณาบันทึกงานที่ค้างให้สำเร็จ');return;}
 }catch(err){stay();toast(err.message||'ยังเก็บงานก่อนออกไม่ได้');return;}
 const info=studySpace.info();
 if(!info.dirty&&!info.localCheckpointPending&&completeActivePaperExit()){applyNavigation();return;}
 if(!info.canEdit){stay();toast('ยังบันทึกไม่ได้ กรุณาตรวจการเชื่อมต่อ');return;}
 leaving=true;
 let close=()=>{};
 void (async()=>{
  try{
   close=showExitSaving();
   await studySpace.flush();
   const done=studySpace.info();
   if(done.dirty||done.conflict||done.locked||!completeActivePaperExit())throw Error('ยังมีงานค้าง กรุณาซิงก์อีกครั้ง');
   close();close=()=>{};leaving=false;
   if(location.hash!==previous)applyNavigation();
  }catch(err){stay();toast('ยังไม่ออกจากหน้านี้ · '+(err.message||'บันทึกไม่สำเร็จ'));}
  finally{close();leaving=false;}
 })();
}
function applyNavigation(){renderedHash=location.hash;cancelQuestionScroll();const raw=location.hash.startsWith('#space=')?'home':location.hash.slice(1)||'home';const [view,id]=raw.split('/');if(view!=='review')sessionReviewed=0;currentView=['prep','exams'].includes(view)?'practice':view;currentId=['prep','exams'].includes(view)?'':id||'';reviewQueue=null;if(currentView==='lesson'&&lessonById(currentId)&&studySpace.info().canEdit){state.lastLesson=currentId;save();}render();main.classList.remove('page-enter');void main.offsetWidth;main.classList.add('page-enter');main.focus({preventScroll:true});}
function download(name,content,type){const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function exportAll(){download(`ru-study-backup-${today()}.json`,JSON.stringify(state,null,2),'application/json');toast('ส่งออกไฟล์สำรองแล้ว');}
function exportPlan(){const rows=[['ภาค','รหัส','รายวิชา','หน่วยกิต','หมวด','ภาระประมาณ','วันสอบ','คาบ','สถานะลงทะเบียน','ผลสอบที่บันทึกเอง','เหตุผลลำดับเรียน'],...planSummary(state).termRows.flatMap(t=>t.courses.map(c=>[t.name,c.id,c.title,3,categories[c.category],c.load,c.exam?thaiDate(c.exam):'รอประกาศ',c.slot||'',isEnrolled(state,c)?'ลงแล้ว':'รอตามแผน',state.grades[c.id]||'',c.reason]))];const csv='﻿'+rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');download('ru-study-plan-all-terms.csv',csv,'text/csv;charset=utf-8');}
function toggleBlock(id,rect){const day=planDate,list=state.planDone[day]||[];state.planDone[day]=list.includes(id)?list.filter(v=>v!==id):[...list,id];const keep=Object.keys(state.planDone).sort().slice(-400);for(const k of Object.keys(state.planDone))if(!keep.includes(k))delete state.planDone[k];fresh='block:'+id;save();render(true);const plan=viewedPlan(day),all=plan.done===plan.blocks.length;if(!list.includes(id)){toast(all?'ครบแผนวันนี้แล้ว เก่งมาก! 🎉':'ทำเสร็จอีกหนึ่งช่วง ✓');if(all)confetti(rect);}}
// XP floats up on every gain; a new level also gets the level-up card.
function reward(before,rect){const after=xpTotal(state);if(after<=before)return;floatXP(rect,after-before);const was=levelInfo(before),now=levelInfo(after);if(now.level>was.level){levelUp(now);toast(`เลเวลอัป! เลเวล ${now.level} · ${now.title} ${now.icon}`);}}
document.addEventListener('click',event=>{const b=event.target.closest('[data-action]');if(!b)return;const action=b.dataset.action;
 if(action==='fx-close'){closeLevelUp();return;}
 if(action==='term'){b.setAttribute?.('aria-pressed',String(b.getAttribute?.('aria-pressed')!=='true'));return;}
 if(action==='terms-all'){const list=typeof document.querySelectorAll==='function'?[...document.querySelectorAll('#section-terms .term')]:[],open=list.some(t=>t.getAttribute('aria-pressed')!=='true');list.forEach(t=>t.setAttribute('aria-pressed',String(open)));b.textContent=open?'ปิดคำอธิบายทั้งหมด':'เปิดดูทั้งหมด';return;}
 if(action==='debt-activate'&&currentView==='debt'){const error=updateAction('activate',debtStore,{token:currentId});if(!error)location.hash='debt';toast(error||'บันทึกแผนหนี้แล้ว');render(true);return;}
 if(['debt-full-due','debt-fill-due','debt-prefill-due'].includes(action)){
  if(currentView!=='debt'||!studySpace.info().canEdit||!debtStore.getItem(snapshotKey))return;
  if(action==='debt-full-due'){
   const amount=(Number(b.dataset.cents)/100).toLocaleString('th-TH',{maximumFractionDigits:2});
   if(!confirm('ยืนยันว่าจ่าย '+b.dataset.label+' เต็มงวดแล้ว '+amount+' บาท? ระบบจะบันทึกยอดจริง ไม่ได้โอนเงินให้'))return;
   const error=updateAction('full',debtStore,b.dataset);render(true);toast(error||'บันทึกจ่ายเต็มงวดแล้ว');return;
  }
  const form=document.querySelector('#debt-payment-form'),month=document.querySelector('#debt-payment-month'),creditor=document.querySelector('#debt-creditor');
  if(!form||!month||!creditor)return;
  if(action==='debt-fill-due'){
   month.value=b.dataset.month;syncDebtPaymentOptions();
   const target=[...creditor.options].find(o=>!o.disabled&&o.value===b.dataset.creditor&&o.dataset.month===month.value);if(!target)return;
   creditor.selectedIndex=target.index;
  }
  const option=creditor.selectedOptions[0];if(!option?.dataset.due||option.disabled)return;
  document.querySelector('#debt-payment-amount').value=String(Number(option.dataset.due)/100);
  document.querySelector('#debt-payment-interest').value='0';syncDebtPaymentOptions(false);
  form.scrollIntoView({block:'center',behavior:'instant'});
  if(option.dataset.interest==='1')toast('ใส่ยอดโอนรวมและดอกเบี้ยจริงก่อนบันทึก');
  return;
 }
 if(action==='debt-remove'){if(currentView!=='debt'||!confirm('ลบรายการจ่ายนี้? ยอดสะสมและเงินต้นคงเหลือจะคำนวณใหม่'))return;const error=debtStore.getItem(snapshotKey)?updateAction('remove',debtStore,b.dataset):debtAction(action,b.dataset,debtStore);const keepOpen=document.querySelector('#debt-history')?.open;render(true);if(keepOpen)document.querySelector('#debt-history')?.setAttribute?.('open','');toast(error||'ลบรายการจ่ายแล้ว');return;}
 if(action.startsWith('account-')){accountAction(action,studySpace,render,toast);return;}
 if(action.startsWith('nb-')&&!studySpace.info().canEdit){toast(studySpace.info().status);return;}
 if(action.startsWith('nb-')){notebookAction(action,b.dataset,studySpace,state,render,toast);return;}
 if(action==='cal-scroll-time'){
   const scroller=document.querySelector('.unified-scroll');
   const track=scroller?.querySelector?.('.unified-weekday-track');
   if(scroller&&track&&['day','night'].includes(b.dataset.target)){
    const hour=b.dataset.target==='night'?20:9;
    const left=Math.max(0,60+8+(hour-9)/16*track.clientWidth-78);
    scroller.scrollTo?.({left,behavior:'smooth'});
   }
   return;
  }
  if(action==='cal-skim-done'){
   const previousHorizontalScroll=document.querySelector('.unified-scroll')?.scrollLeft||0;
   if(!studySpace.info().canEdit){toast('กำลังเชื่อมต่อพื้นที่ส่วนตัว กรุณาลองอีกครั้ง');return;}
   const key=b.dataset.key;
   if(!personalSkimEvents().some(x=>x.key===key))return;
   const before=state.skimDone||{},next={...before};
   if(next[key])delete next[key];else next[key]=true;
   state.skimDone=next;
   if(!save()){state.skimDone=before;toast('บันทึกการทวนเบา ๆ ไม่สำเร็จ');}
   else toast(next[key]?'บันทึกว่าทวนเบา ๆ แล้ว (ยังไม่ถือว่าดูจริงจังจบ)':'ยกเลิกสถานะทวนแล้ว');
   render(true);
   const nextScroller=document.querySelector('.unified-scroll');if(nextScroller)nextScroller.scrollLeft=previousHorizontalScroll;
   return;
  }
  if(action==='cal-replay-done'||action==='cal-replay-reset'){
   const previousHorizontalScroll=document.querySelector('.unified-scroll')?.scrollLeft||0;
   if(!studySpace.info().canEdit){toast('กำลังเชื่อมต่อพื้นที่ส่วนตัว กรุณาลองอีกครั้ง');return;}
   const key=b.dataset.key;
   if(!personalReplayEvents().some(x=>x.key===key))return;
   const before=state.replay||{},previous=before[key]||{};
   const next=action==='cal-replay-done'?{...previous,done:!previous.done}:{...previous};
   if(!next.done)delete next.done;
   if(action==='cal-replay-reset'){delete next.date;delete next.time;}
   const copy={...before};if(Object.keys(next).length)copy[key]=next;else delete copy[key];
   state.replay=copy;
   if(!save()){state.replay=before;toast('บันทึกไม่สำเร็จ กรุณาลองใหม่');}
   else toast(action==='cal-replay-reset'?'คืนวันและเวลาเริ่มดูเป็นค่าเดิมแล้ว':next.done?'บันทึกว่าดูคลิปนี้แล้ว':'ยกเลิกสถานะดูแล้ว');
   render(true);
   const nextScroller=document.querySelector('.unified-scroll');
   if(nextScroller)nextScroller.scrollLeft=previousHorizontalScroll;
   return;
  }
  if(action.startsWith('cal-')){if(action==='cal-export'){download('ru-study-calendar-2-2569.ics',calendarDownload(state),'text/calendar;charset=utf-8');toast('ดาวน์โหลดปฏิทินตามตัวกรองแล้ว');}else if(calendarAction(action,b.dataset))render(true);return;}
 if(action==='registration-term'||action==='registration-find'){const id=Number(b.dataset.term);if(terms.some(t=>t.id===id)){registrationTerm=id;regFocus=action==='registration-find'?b.dataset.course:'';render(true);document.querySelector('.registration-term.active')?.scrollIntoView?.({block:'nearest',inline:'nearest'});if(regFocus)document.querySelector('#reg-row-'+regFocus)?.scrollIntoView?.({block:'center',behavior:'smooth'});}return;}
 if(action==='refresh-content'){location.reload();return;}
 if(!studySpace.info().canEdit&&!['plan-today','section','mode','flip','next','prev','review-course'].includes(action)){toast('กำลังเชื่อมต่อพื้นที่บันทึก คุณอ่านบทเรียนและดูตารางได้ระหว่างรอ');return;}
 const rect=typeof b.getBoundingClientRect==='function'?b.getBoundingClientRect():null,before=xpTotal(state);
 if(action==='plan-today'){planDate=today()<readingStart?readingStart:today();planToolsOpen=true;render(true);return;}
 if(action==='font'){state.font=state.font==='large'?'normal':'large';save();render(true);}
 if(action==='section')document.getElementById(`section-${b.dataset.index}`)?.scrollIntoView({behavior:'smooth',block:'start'});
 if(action==='heard-first'){const c=b.dataset.course;if(state.firstHeard[c])delete state.firstHeard[c];else if(mayConfirm(c))state.firstHeard[c]=today();else return;save();render(true);return;}
 if(action==='reading-extra'){if(!afterPlan(state,planDate).code)return;if(state.readExtra[planDate])delete state.readExtra[planDate];else state.readExtra[planDate]=true;save();render(true);return;}
 if(action==='block'&&viewedPlan(planDate).blocks.some(x=>x.id===b.dataset.id))toggleBlock(b.dataset.id,rect);
 if(action==='hours'){const v=Number(b.dataset.value);if(!studyHours.includes(v))return;state.hourOverrides[planDate]=v;planToolsOpen=true;save();render(true);toast(`ปรับแผนวันที่เลือกเป็น ${v} ชั่วโมงแล้ว`);}
 if(action==='complete'){const id=b.dataset.id;if(!lessonById(id))return;if(state.completed.includes(id)){state.completed=state.completed.filter(v=>v!==id);state.sessions=state.sessions.filter(v=>!(v.lesson===id&&v.date===today()));}else {state.completed.push(id);if(!state.sessions.some(v=>v.lesson===id&&v.date===today()))state.sessions.push({lesson:id,date:today()});}const now=state.completed.includes(id);if(now)fresh='complete:'+id;save();render(true);toast(now?'อ่านจบแล้ว เก่งมาก! 🎉 การ์ดของบทนี้เข้าคิวทบทวนแล้ว':'ยกเลิกเครื่องหมายแล้ว');if(now)confetti(rect);}
 if(action==='mode'){reviewMode=b.dataset.mode;quizIndex=0;flipped=false;reviewQueue=null;render(true);}
 if(action==='flip'){flipped=!flipped;render(true);}
 if(action==='remember'){reviewCard(state,b.dataset.id,b.dataset.value==='yes');sessionReviewed++;save();flipped=false;render(true);scrollReviewCard();if(!cardsForReview(state,reviewCourse,today(),includeUnread).length){toast('ทบทวนครบสำหรับวันนี้แล้ว เก่งมาก! 🎉');confetti(rect);}}
 if(action==='calendar'){download('ru-exams-2-2569.ics',examICS(),'text/calendar;charset=utf-8');toast('ดาวน์โหลดปฏิทินแบบทั้งวันพร้อมรหัสคาบแล้ว');}
 if(action==='export')exportAll();
 if(action==='export-plan')exportPlan();
 if(action==='export-notes'){const text=lessons.filter(l=>state.notes[l.id]?.trim()).map(l=>`# ${l.course} — ${l.title}\n\n${state.notes[l.id]}`).join('\n\n---\n\n');download('ru-study-notes.md',text||'# ยังไม่มีบันทึก\n','text/markdown;charset=utf-8');}
 if(action==='audit-transfer'){event.preventDefault();document.querySelector('#transfer-general')?.focus();return;}
 if(action==='save-transfer'){const general=Number(document.querySelector('#transfer-general').value),free=Number(document.querySelector('#transfer-free').value);if(!Number.isInteger(general)||general<0||general>30||!Number.isInteger(free)||free<0||free>12){toast('กรอกจำนวนเต็มตามช่วงที่ระบุ');return;}state.transfer={general,free};save();render(true);toast('บันทึกหน่วยกิตที่ยืนยันแล้ว');}
 if(action==='recover-session'&&confirm('ใช้ข้อมูลรอบนี้แทนข้อมูลเดิมที่อ่านไม่ได้? ควรส่งออกข้อมูลรอบนี้ก่อน')){locked=false;save();render(true);}
 reward(before,rect);
});
function syncDebtPaymentOptions(reset=true){
 const month=document.querySelector('#debt-payment-month'),creditor=document.querySelector('#debt-creditor');
 if(!month||!creditor)return;
 const previous=creditor.selectedOptions[0];
 for(const o of creditor.options){if(!o.dataset.month)continue;o.hidden=o.dataset.month!==month.value;o.disabled=o.hidden||o.dataset.eligible!=='1';}
 if(reset&&(!previous||previous.disabled||previous.hidden))creditor.selectedIndex=0;
 const o=creditor.selectedOptions[0],valid=!!o?.dataset.due&&!o.disabled;
 const button=document.querySelector('[data-action="debt-prefill-due"]'),hint=document.querySelector('#debt-selected-due');
 button.disabled=!valid;button.textContent=valid?'ใส่ยอดเต็มงวด '+(Number(o.dataset.due)/100).toLocaleString('th-TH',{maximumFractionDigits:2})+' บาท':'ใส่ยอดเต็มงวด';
 hint.textContent=valid?'ยอดค้างของงวดที่เลือก (ยังไม่รวมดอกจริง)':'เลือกเจ้าหนี้ที่มีงวดค้างเก่าสุด';
}
document.addEventListener('submit',async event=>{
 if(currentView!=='debt')return;
 if(event.target.id==='debt-import-form'){
  event.preventDefault();const info=studySpace.info(),msg=document.querySelector('#debt-import-message');
  if(!info.canEdit){msg.textContent='รอให้พื้นที่เรียนเดิมเชื่อมต่อแล้วกดอีกครั้ง';return;}
  const field=document.querySelector('#debt-import-value'),button=event.submitter;if(button?.disabled)return;if(button)button.disabled=true;
  msg.textContent='กำลังเปิดแผน…';
  try{const token=await resolvePlan(field.value);
   if(currentView!=='debt'||studySpace.info().scope!==info.scope||!studySpace.info().canEdit)throw Error('พื้นที่เรียนเปลี่ยน กรุณาเปิดหน้าแผนหนี้อีกครั้ง');
   const error=updateAction('activate',debtStore,{token});if(error)throw Error(error);
   currentId='';render();toast('อัปเดตแผนหนี้ในพื้นที่เดิมแล้ว');
  }catch(err){msg.textContent=err.message||'รับแผนไม่สำเร็จ';}finally{if(button)button.disabled=false;}
  return;
 }
 if(event.target.id==='debt-rate-form'){
  event.preventDefault();const values=Object.fromEntries(rateFields.map(f=>[f.key,document.querySelector('#debt-rate-'+f.key).value]));
  const error=saveRates(debtStore,values);if(error){const warning=document.querySelector('#debt-rate-error');warning.textContent=error;warning.hidden=false;return;}
  render(true);document.querySelector('#debt-interest-details')?.setAttribute?.('open','');toast('บันทึกอัตราและคำนวณประมาณการใหม่แล้ว');return;
 }
 if(event.target.id!=='debt-payment-form')return;
 event.preventDefault();
 const creditor=document.querySelector('#debt-creditor').value,amount=document.querySelector('#debt-payment-amount').value;
 const interest=document.querySelector('#debt-payment-interest')?.value||'0',fee=document.querySelector('#debt-payment-fee')?.value||'0',month=document.querySelector('#debt-payment-month')?.value;
 const error=debtStore.getItem(snapshotKey)?updateAction('add',debtStore,{creditor,amount,interest,month}):debtAction('debt-add',{creditor,amount,interest,fee},debtStore);
 if(error){const warning=document.querySelector('#debt-payment-error');warning.textContent=error;warning.hidden=false;return;}
 render(true);toast('บันทึกยอดจ่ายสะสมแล้ว');
});
document.addEventListener('input',event=>{const el=event.target;if(el.id==='registration-search'){regQuery=el.value;document.querySelector('#registration-search-results').innerHTML=regResults();return;}if(!studySpace.info().canEdit&&el.id!=='lesson-search')return;if(el.id==='notebook-search'){notebookSearch(studySpace,el.value);return;}if(el.id==='lesson-search'){searchQuery=el.value;document.querySelector('#library-results').innerHTML=libraryResults();}if(el.id==='lesson-note'){state.notes[el.dataset.lesson]=el.value;const ok=save();document.querySelector('#note-status').textContent=ok?studySpace.info().status:'ยังไม่บันทึกใน Supabase กรุณาลองอีกครั้ง';}});
document.addEventListener('change',async event=>{const el=event.target;
 if(el.id==='debt-payment-month'||el.id==='debt-creditor'){syncDebtPaymentOptions();return;}
 if(el.dataset?.courseUploadDirect){
  const file=el.files?.[0],course=el.dataset.courseUploadDirect;
  if(!file)return;
  el.disabled=true;
  try{await uploadSharedCourseFile(studySpace,course,file,()=>render(true),toast);}
  catch(err){toast(err.message||'แนบไฟล์หลักไม่สำเร็จ');}
  finally{el.value='';el.disabled=false;}
  return;
 }
 if(!studySpace.info().canEdit&&!['study-plan-date','calendar-course','review-course','mistakes-only','include-unread'].includes(el.id))return;
 if(el.id==='notebook-course'||el.id==='notebook-source'){notebookFilter(el.value,el.id==='notebook-source'?'source':'course');render(true);return;}
 if(el.id==='notebook-import'){try{if(el.files?.[0]){await importNotebook(el.files[0],studySpace);render();}}catch(err){toast(err.message);}return;}
 if(el.id==='after-course'){if(afterPlan(state,planDate).allowed.includes(el.value)){state.readCourse[planDate]=el.value;save();render(true);}return;}
 if(el.id==='study-plan-date'){if(/^\d{4}-\d{2}-\d{2}$/.test(el.value)&&el.value>=STUDY_START&&el.value<='2027-03-22'){planDate=el.value;planToolsOpen=true;render(true);}return;}
 if(el.classList?.contains?.('replay-date')||el.classList?.contains?.('replay-time-input')){
   const key=el.dataset.key;
   const initial=personalReplayEvents().find(x=>x.key===key);
   if(!initial||!studySpace.info().canEdit)return;
   const isDate=el.classList.contains('replay-date');
   if(isDate?(!/^\d{4}-\d{2}-\d{2}$/.test(el.value)||!Number.isFinite(Date.parse(el.value))||el.value<initial.availableOn||el.value>'2027-05-21'):!/^([01]\d|2[0-3]):[0-5]\d$/.test(el.value)){toast('วันหรือเวลาไม่ถูกต้อง');render(true);return;}
   const old=state.replay||{},next={...old,[key]:{...old[key],[isDate?'date':'time']:el.value}};
   state.replay=next;
   if(!save()){state.replay=old;toast('บันทึกเวลาเรียนย้อนหลังไม่สำเร็จ');}
   else toast('บันทึกวันและเวลาสำหรับดูย้อนหลังแล้ว');
   render(true);return;
  }
  if(el.id==='calendar-course'){calendarCourse(el.value);render(true);return;}
 if(el.id==='review-course'){reviewCourse=el.value;quizIndex=0;flipped=false;reviewQueue=null;render(true);scrollReviewCard();}
 if(el.id==='mistakes-only'){mistakesOnly=el.checked;quizIndex=0;reviewQueue=null;render(true);}
 if(el.id==='include-unread'){includeUnread=el.checked;flipped=false;render(true);scrollReviewCard();}
 if(el.classList.contains('enrollment-check')){
  const course=courses.find(c=>c.id===el.dataset.course);
  if(!course||state.grades[course.id])return;
  const previous=state.enrollment;
  state.enrollment={...previous,[course.id]:el.checked};
  const ok=save();if(!ok)state.enrollment=previous;
  render(true);toast(ok?(el.checked?'เปลี่ยนเป็นลงทะเบียนแล้ว':'เปลี่ยนเป็นรอตามแผนแล้ว'):'บันทึกสถานะไม่สำเร็จ');return;
 }
 if(el.classList.contains('grade-select')){if(el.value)state.grades[el.dataset.course]=el.value;else delete state.grades[el.dataset.course];save();render(true);toast('บันทึกผลที่กรอกแล้ว');}
 if(el.classList.contains('move-select')){state.termMoves[el.dataset.course]=Number(el.value);save();render(true);toast('ปรับภาคเรียนแล้ว ตรวจเพดานและวิชาเปิดก่อนลงจริง');}
 if(el.id==='hours-weekday'||el.id==='hours-weekend'){const v=Number(el.value);if(!studyHours.includes(v))return;state.hours[el.id==='hours-weekday'?'weekday':'weekend']=v;save();render(true);toast('ปรับเวลาอ่านส่วนตัวแล้ว แผนอ่านเปลี่ยนตาม');}
 if(el.id==='font-choice'){state.font=el.value;save();render(true);}
 if(el.id==='import-backup'){const file=el.files?.[0];if(!file)return;try{if(file.size>2*1024*1024)throw new Error('ไฟล์เกิน 2 MB');const candidate=validateState(JSON.parse(await file.text()));if(!confirm(`นำเข้าบทที่อ่านจบ ${candidate.completed.length} บท และบันทึก ${Object.keys(candidate.notes).length} รายการ เพื่อแทนที่ข้อมูลบัญชีนี้และบันทึกเข้า Supabase?`)){el.value='';return;}state=candidate;locked=false;save();render();toast('นำเข้าข้อมูลสำเร็จ');}catch(err){toast('นำเข้าไม่สำเร็จ: '+(err.message||'รูปแบบไฟล์ไม่ถูกต้อง'));el.value='';}}
});
// Remember whether the plan tools are open, so ticking a block or changing the date does not fold them away.
document.addEventListener('toggle',event=>{if(event.target?.classList?.contains('plan-tools'))planToolsOpen=event.target.open;},true);
studySpace=createStudySpace({storage,progress:state,onProgress:value=>{state=validateState(value);locked=false;},onChange:()=>{if(currentView==='note'&&refreshPaper(studySpace,currentId))return;render(true);},onStatus:info=>{
 if(typeof document.querySelectorAll==='function')document.querySelectorAll('[data-sync-status]').forEach(el=>{if(el.classList?.contains('paper-cloud')&&el.closest?.('.paper-has-draft,.paper-ink-pending'))return;el.textContent=info.status;if(el.classList?.contains('paper-cloud'))el.dataset.phase=info.phase;});
 const bar=document.getElementById('cloud-status-bar');if(bar){bar.dataset.phase=info.phase;bar.hidden=false;}
 for(const id of ['note-status','rich-note-status']){const el=document.getElementById(id);if(el)el.textContent=info.status;}
 storageWarning(info.cacheWarning);
 const google=document.getElementById('google-signin');if(google)google.disabled=!info.providers.google;
 const setup=document.getElementById('google-setup-note');if(setup)setup.hidden=!!info.providers.google;
 const conflict=document.getElementById('sync-conflict');if(conflict)conflict.hidden=!info.conflict;
 const last=document.getElementById('last-sync');if(last)last.textContent=info.lastSync?new Date(info.lastSync).toLocaleString('th-TH'):'ยังไม่มี';
}});
window.addEventListener('hashchange',navigate);
window.addEventListener('scroll',readProgress,{passive:true});
navigate();
export const appReady=studySpace.init();
