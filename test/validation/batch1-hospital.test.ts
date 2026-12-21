import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateWorkspace } from '../../src/validation/workspace';

const root=resolve(__dirname,'../fixtures/batch1-hospital');
const read=(name:string)=>readFileSync(resolve(root,name),'utf8').replace(/\r\n/g,'\n');
const files=[
 ['patient_admission.py','MOD-ADMISSION',1],
 ['appointment_booking.py','MOD-APPOINTMENT',7],
 ['patient_discharge.py','MOD-DISCHARGE',13],
 ['hospital_billing.py','MOD-BILLING',19],
] as const;
function change(src:string,from:string,to:string):string{
 expect(src).toContain(from);
 return src.replace(from,to);
}
async function status(src:string,caseNo:number){
 const v=await validateWorkspace(root,src,'python');
 expect(v.findings).toHaveLength(6);
 return v.findings.find(f=>f.ruleId==='CASE-'+caseNo)?.status;
}
describe('Batch 1 actual Hospital Python export (unchanged saved requirements and cases)',()=>{
 for(const [name,moduleId,first] of files){
  it(name+' finds all six explicit cases',async()=>{
   const src=read(name);
   const r=await validateWorkspace(root,src,'python');
   expect(r.context.matchedModuleId).toBe(moduleId);
   expect(r.context.ambiguous).toBe(false);
   expect(r.findings.map(f=>[f.ruleId,f.status])).toEqual(Array.from({length:6},(_,i)=>['CASE-'+(first+i),'passed']));
   expect(r.findings.every(f=>f.line>0)).toBe(true);
  });
  it(name+' remains cursor independent inside and outside each function',async()=>{
   const src=read(name);
   const snap=(r:Awaited<ReturnType<typeof validateWorkspace>>)=>r.findings.map(f=>[f.ruleId,f.status,f.line,f.message]);
   const base=await validateWorkspace(root,src,'python');
   expect(base.findings).toHaveLength(6);
   const lines=src.split('\n');
   const selected=[0,lines.length-1,...lines.flatMap((l,i)=>/^\s+def /.test(l)?[i,i+1]:[])];
   for(const line of selected)expect(snap(await validateWorkspace(root,src,'python',line,0))).toEqual(snap(base));
  });
 }
 const mutations=[
 ['patient_admission.py',4,'patient_id in self.active_admissions','patient_id not in self.active_admissions','failed'],
 ['patient_admission.py',5,'self.active_admissions[patient_id] = age','self.active_admissions[patient_id] = None','unverified'],
 ['patient_admission.py',6,'self.occupied_beds += 1','self.occupied_beds += 2','failed'],
 ['patient_admission.py',6,'self.occupied_beds += 1','if age > 18:\n            self.occupied_beds += 1','unverified'],
 ['appointment_booking.py',9,'duration < 15 or duration > 60','duration >= 15 and duration <= 60','failed'],
 ['appointment_booking.py',11,'slot_key in self.appointments','slot_key not in self.appointments','failed'],
 ['appointment_booking.py',11,'(doctor_id, start_hour)','(patient_id, start_hour)','unverified'],
 ['appointment_booking.py',12,'"patient_id": patient_id','"patient_id": doctor_id','unverified'],
 ['patient_discharge.py',14,'patient_id not in self.active_admissions','patient_id in self.active_admissions','failed'],
 ['patient_discharge.py',17,'del self.active_admissions[patient_id]','self.active_admissions[patient_id] = 0','failed'],
 ['patient_discharge.py',18,'self.occupied_beds -= 1','self.occupied_beds += 1','failed'],
 ['hospital_billing.py',22,'discount_percentage < 0 or discount_percentage > 20','discount_percentage >= 0 and discount_percentage <= 20','failed'],
 ['hospital_billing.py',23,'+ treatment_charges','- treatment_charges','failed'],
 ['hospital_billing.py',24,'discount_percentage / 100','discount_percentage / 10','failed'],
 ['hospital_billing.py',24,'return final_bill','return gross_bill','unverified'],
 ] as const;
 for(const [file,no,from,to,expected] of mutations){
  it(file+' case '+no+': '+to+' -> '+expected,async()=>{
   expect(await status(change(read(file),from,to),no)).toBe(expected);
  });
 }
});
