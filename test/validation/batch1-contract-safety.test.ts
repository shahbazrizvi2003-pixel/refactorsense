import { describe, expect, it } from 'vitest';
import { parsePython } from '../../src/parser/python-parser';
import { evaluateCandidates } from '../../src/validation/evidence';
import type { Requirement } from '../../src/requirements/types';
import type { StaticCase } from '../../src/ai/generator';

const req=(id:string,kind:Requirement['kind'],text:string):Requirement=>({id,moduleId:'other',kind,text});
const candidate=(r:Requirement,condition:string,validationType:string,supportedValidation=true):StaticCase=>
 ({id:'case-'+r.id,requirementId:r.id,moduleId:r.moduleId,title:r.text,condition,expectedEvidence:'Bounded case',status:'unverified',validationType,supportedValidation});
const pre=req('x','precondition','Reject registration if the device already has an active registration.');
const post=req('y','postcondition','Successful registration creates an active registration record for the supplied device identifier.');
const count=req('z','postcondition','Successful registration increases the registered device count by exactly one.');
const cases=[candidate(pre,'!device.hasActiveRegistration()','boolean_guard'),candidate(post,'Cannot verify: requires state comparison','state_update',false),candidate(count,'Cannot verify: requires state comparison','state_update',false)];
const requirements=[pre,post,count];
const good=`class DeviceRegistry:
    def __init__(self):
        self.active_registrations = {}
        self.registered_devices = 0
    def register(self, device_id: str, serial: str):
        if device_id in self.active_registrations:
            raise ValueError("duplicate")
        self.active_registrations[device_id] = serial
        self.registered_devices += 1
`;
async function check(src:string,cs=cases,rs=requirements){
 const tree=await parsePython(src);
 try{expect(tree.rootNode.hasError).toBe(false);return evaluateCandidates(cs,tree.rootNode,rs).map(f=>f.status);}
 finally{tree.delete();}
}
describe('Batch 1 non-Hospital contracts and safety boundaries',()=>{
 it('unrelated domain proves membership, record and counter',async()=>expect(await check(good)).toEqual(['passed','passed','passed']));
 it('reversed membership fails; dependent state stays unknown',async()=>expect(await check(good.replace('device_id in','device_id not in'))).toEqual(['failed','unverified','unverified']));
 it('wrong collection identity remains unknown',async()=>expect(await check(good.replaceAll('active_registrations','archived_registrations'))).toEqual(['unverified','unverified','unverified']));
 it('wrong key cannot establish record identity',async()=>expect((await check(good.replace('[device_id]','[serial]')))[1]).toBe('unverified'));
 it('unknown side effect after record update remains unknown',async()=>expect((await check(good+'        self.reset()\n')).slice(1)).toEqual(['unverified','unverified']));
 it('second mutation of same collection is unknown',async()=>expect((await check(good+'        self.active_registrations[serial] = device_id\n'))[1]).toBe('unverified'));
 it('conditional counter is unknown',async()=>expect((await check(good.replace('self.registered_devices += 1','if serial:\n            self.registered_devices += 1')))[2]).toBe('unverified'));
 it('counter wrong delta fails',async()=>expect((await check(good.replace('+= 1','+= 2')))[2]).toBe('failed'));
 it('ambiguous duplicate methods cannot pass',async()=>expect(await check(good+'    def other(self, device_id):\n        if device_id in self.active_registrations:\n            raise ValueError()\n')).toEqual(['unverified','unverified','unverified']));
 it('dynamically inherited class stays unknown',async()=>expect(await check(good.replace('DeviceRegistry:','DeviceRegistry(Base):'))).toEqual(['unverified','unverified','unverified']));
 it('guard contradicting original requirement must not pass',async()=>expect((await check(good,[{...cases[0],condition:'device.hasActiveRegistration()'}]))[0]).toBe('unverified'));
 it('unsupported legacy case with unrelated marker remains unsupported',async()=>expect((await check(good,[{...cases[1],condition:'Cannot verify: requires database query'}]))[0]).toBe('unverified'));
 it('f-string with possible side effect is not record evidence',async()=>expect((await check(good.replace('= serial','= f"{self.reset()}"')))[1]).toBe('unverified'));
 const calc=req('calc','businessRule','Calculate the total as quantity multiplied by unit price plus fee.');
 const calcCase=candidate(calc,'Cannot verify: business rule calculation','unsupported',false);
 const billing=`class Order:
    def compute(self, quantity: int, unit_price: float, fee: float):
        total = quantity * unit_price + fee
        return total
`;
 const formula=(src:string)=>check(src,[calcCase],[calc]);
 it('non-Hospital formula passes',async()=>expect(await formula(billing)).toEqual(['passed']));
 it('wrong arithmetic operator fails',async()=>expect(await formula(billing.replace('+ fee','- fee'))).toEqual(['failed']));
 it('overwritten calculation is unknown',async()=>expect(await formula(billing.replace('return total','total = 0\n        return total'))).toEqual(['unverified']));
 it('dead calculation is unknown',async()=>expect(await formula(billing.replace('return total','return fee'))).toEqual(['unverified']));
 it('returning an unrelated adjustment stays unknown',async()=>expect(await formula(billing.replace('return total','result = total * 2\n        return result'))).toEqual(['unverified']));
 it('ambiguous formula owners are unknown',async()=>expect(await formula(billing+billing.slice(billing.indexOf('    def')).replace('def compute','def other'))).toEqual(['unverified']));
 it('complex external call is unknown',async()=>expect(await formula(billing.replace('return total','self.audit()\n        return total'))).toEqual(['unverified']));
 it('unsupported formula wording is unknown',async()=>expect(await check(billing,[calcCase],[{...calc,text:'Calculate total using a tax table.'}])).toEqual(['unverified']));
});
