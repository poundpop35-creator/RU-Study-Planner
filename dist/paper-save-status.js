// Local durability and cloud acknowledgement are independent.
export function paperSaveStatus(info,{draft=false,pending=false,journalFailed=false}={}){
 const localError=draft||journalFailed||!!info.recoveryCacheWarning;
 const local=localError?'ในเครื่อง: ยังเก็บไม่ครบ':'ในเครื่อง: เก็บงานแล้ว';
 if(info.conflict)return {local,localPhase:localError?'error':'saved',cloud:'คลาวด์: ข้อมูลชนกัน · ตรวจสอบก่อนซิงก์',cloudPhase:'conflict'};
 if(info.phase==='error')return {local,localPhase:localError?'error':'saved',cloud:'คลาวด์: ยังซิงก์ไม่สำเร็จ',cloudPhase:'error'};
 if(info.busy&&info.phase==='saving')return {local,localPhase:localError?'error':'saved',cloud:pending||info.dirty?'คลาวด์: กำลังซิงก์ · จดต่อได้':'คลาวด์: กำลังซิงก์',cloudPhase:'saving'};
 if(pending||info.dirty||draft)return {local,localPhase:localError?'error':'saved',cloud:'คลาวด์: รอซิงก์',cloudPhase:'pending'};
 return {local,localPhase:localError?'error':'saved',cloud:info.lastSync?'คลาวด์: ซิงก์แล้ว':'คลาวด์: พร้อมใช้งาน',cloudPhase:'saved'};
}
