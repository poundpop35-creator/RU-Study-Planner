export const ETESTING=Object.freeze({
 registrationStart:'2026-12-21',registrationEnd:'2026-12-25',
 examStart:'2027-01-12',examEnd:'2027-03-07',
 url:'https://elearn02.ru.ac.th/',source:'https://sites.google.com/rumail.ru.ac.th/easi',
 plannedCourses:Object.freeze(['POL2106','POL2107','POL2301'])
});
export function etestingStatus(day){
 if(day<ETESTING.registrationStart)return 'ยังไม่ถึงกำหนดสมัคร';
 if(day<=ETESTING.registrationEnd)return 'อยู่ในช่วงลงทะเบียนตามประกาศ';
 if(day<ETESTING.examStart)return 'สิ้นสุดช่วงลงทะเบียน · เตรียมสอบ';
 if(day<=ETESTING.examEnd)return 'อยู่ในช่วงจัดสอบ';
 return 'สิ้นสุดช่วงจัดสอบ';
}
export function etestingCard(day){
 return `<section class="panel" id="etesting-registration" aria-label="ลงทะเบียนสอบ e-Testing"><span class="cc-code">e-Testing · ภาค 2/2569</span><h2>ลงทะเบียนสอบ e-Testing</h2><p><strong>21–25 ธันวาคม 2569</strong> · ${etestingStatus(day)}</p><p>ช่วงจัดสอบ 12 มกราคม – 7 มีนาคม 2570</p><p>วิชาที่วางแผนสมัคร: ${ETESTING.plannedCourses.join(' · ')}</p><div class="button-row"><a class="button primary" href="${ETESTING.url}" target="_blank" rel="noopener noreferrer">เปิดระบบลงทะเบียน e-Testing ↗</a><a class="button secondary" href="${ETESTING.source}" target="_blank" rel="noopener noreferrer">ตรวจประกาศมหาวิทยาลัย ↗</a></div><p class="quiet-note">กำหนดการตามประกาศมหาวิทยาลัย ตรวจสอบรายวิชา รอบสอบ และสถานะเปิดรับสมัครจริงจากระบบก่อนทำรายการ</p></section>`;
}
