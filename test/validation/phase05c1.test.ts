import { describe, it, expect, vi } from 'vitest';
import { validateWorkspace } from '../../src/validation/workspace';
import { loadRequirements } from '../../src/requirements/repository';
import { loadCases } from '../../src/cases/repository';
import type { ProjectRequirements } from '../../src/requirements/types';
import type { StaticCase } from '../../src/ai/generator';
vi.mock('../../src/requirements/repository', () => ({ loadRequirements: vi.fn() }));
vi.mock('../../src/cases/repository', () => ({ loadCases: vi.fn() }));
const project: ProjectRequirements = { name:'Demo', description:'Demo', problemStatement:'Demo', actors:[], modules:[{id:'M',name:'Patient Admission',description:'Admission'}], requirements:[{id:'R',moduleId:'M',kind:'constraint',text:'Reject missing or blank patient identifier'}] };
const cases: StaticCase[] = [{id:'C',requirementId:'R',moduleId:'M',title:'Identifier',condition:'patientId != null && !patientId.trim().isEmpty()',expectedEvidence:'Entry guard',status:'unverified'}];
vi.mocked(loadRequirements).mockResolvedValue(project);
vi.mocked(loadCases).mockResolvedValue({version:1,requirementsHash:'test',generatedAt:'test',cases,coverage:{} as Awaited<ReturnType<typeof loadCases>>['coverage']});
const source = `class PatientAdmission:
    def __init__(self):
        self.records = {}
    def admit_patient(self, patient_id: str):
        if patient_id is None or not patient_id.strip():
            raise ValueError()
        if patient_id in self.records:
            raise ValueError()
        self.records[patient_id] = True
    def has_active_admission(self, patient_id):
        return patient_id in self.records
`;
async function check(code:string, line?:number, column?:number) {
 const result=await validateWorkspace('mock',code,'python',line,column);
 return {module:result.context.matchedModuleId,status:result.findings[0]?.status,line:result.findings[0]?.line};
}
describe('Phase 05C.1 file-level validation',()=>{
 for(const [label,line,column] of [['constructor',2,10],['operation',5,12],['lookup',10,10],['end',11,0]] as const) {
  it('same evidence at '+label,async()=>expect(await check(source,line,column)).toEqual({module:'M',status:'passed',line:5}));
 }
 it('no cursor required',async()=>expect((await check(source)).status).toBe('passed'));
 it('missing blank guard stays unverified',async()=>expect((await check(source.replace(' or not patient_id.strip()',''))).status).toBe('unverified'));
 it('reversed null guard fails',async()=>expect((await check(source.replace('patient_id is None or not patient_id.strip()','patient_id is not None'))).status).toBe('failed'));
 it('two competing operation owners remain unverified',async()=>expect((await check(source+'    def other(self, patient_id):\n        if patient_id is None:\n            raise ValueError()\n')).status).toBe('unverified'));
 it('lookup alone cannot prove guard',async()=>expect((await check('class PatientAdmission:\n    def has_active_admission(self, patient_id):\n        return patient_id in self.records\n')).status).toBe('unverified'));
});
