import { describe, it, expect } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { evaluateCandidates } from '../../src/validation/evidence';
import type { StaticCase } from '../../src/ai/generator';
import type { Requirement } from '../../src/requirements/types';
const cases: StaticCase[] = ['patientIdentifier != null','currentAdmissions < 50'].map((condition,i)=>({id:`CASE-${i+1}`,requirementId:`REQ-${i+1}`,moduleId:'MOD-01',title:condition,condition,expectedEvidence:'Candidate guard',status:'unverified'}));
const reqs: Requirement[] = cases.map(c=>({id:c.requirementId,moduleId:c.moduleId,kind:'userStory',text:'Natural language requirement for '+c.title}));
async function check(body:string) { const t=await parseJava('class PatientAdmission { void admit(String patientIdentifier,int currentAdmissions) {'+body+'} }'); try {return evaluateCandidates(cases,t.rootNode,reqs).map(f=>f.status);} finally {t.delete();} }
describe('live generated-case regression',()=>{
 it('recognizes consecutive guards',async()=>expect(await check('if(patientIdentifier == null) { throw new RuntimeException(); } if(currentAdmissions >= 50) throw new RuntimeException();')).toEqual(['passed','passed']));
 it('recognizes negation',async()=>expect(await check('if(!(patientIdentifier != null)) throw new RuntimeException(); if(currentAdmissions >= 50) throw new RuntimeException();')).toEqual(['passed','passed']));
 it('rejects reversed null guard',async()=>expect((await check('if(patientIdentifier != null) throw new RuntimeException();'))[0]).toBe('failed'));
 it('does not accept a comment',async()=>expect(await check('// if(patientIdentifier == null) throw new RuntimeException();\n')).toEqual(['unverified','unverified']));
 it('does not accept conditional throw',async()=>expect((await check('if(patientIdentifier == null) { if(currentAdmissions > 0) throw new RuntimeException(); }'))[0]).toBe('unverified'));
 it('does not accept late guards',async()=>expect((await check('System.out.println(patientIdentifier); if(patientIdentifier == null) throw new RuntimeException();'))[0]).toBe('unverified'));
});
