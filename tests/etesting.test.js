import test from 'node:test';
import assert from 'node:assert/strict';
import {etestingCard,etestingStatus,ETESTING} from '../dist/etesting.js';
test('e-Testing card uses confirmed registration and exam dates and the official URL',()=>{
 assert.equal(etestingStatus('2026-12-20'),'ยังไม่ถึงกำหนดสมัคร');
 for(const date of ['2026-12-21','2026-12-25'])assert.equal(etestingStatus(date),'อยู่ในช่วงลงทะเบียนตามประกาศ');
 assert.equal(etestingStatus('2026-12-26'),'สิ้นสุดช่วงลงทะเบียน · เตรียมสอบ');
 assert.equal(etestingStatus('2027-01-12'),'อยู่ในช่วงจัดสอบ');
 assert.equal(etestingStatus('2027-03-08'),'สิ้นสุดช่วงจัดสอบ');
 const html=etestingCard('2026-12-08');
 assert.ok(html.includes('21–25 ธันวาคม 2569'));assert.ok(html.includes('12 มกราคม – 7 มีนาคม 2570'));assert.ok(html.includes(ETESTING.url));
 for(const c of ETESTING.plannedCourses)assert.ok(html.includes(c));
});
