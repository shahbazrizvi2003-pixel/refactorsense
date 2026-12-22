import {describe,it,expect,vi} from 'vitest';
import {generateCases,validateCasesWithCoverage} from '../../src/ai/generator';
import type {ProjectRequirements} from '../../src/requirements/types';

const project:ProjectRequirements={
  name:'Demo',description:'A demo',problemStatement:'Reject invalid counts',actors:[],
  modules:[{id:'M',name:'Demo',description:'A module'}],
  requirements:['A','B','C','D','E'].map(id=>({id,moduleId:'M',kind:'precondition',text:'Count must be non-negative.'}))
};
const candidate=(requirementId:string)=>({requirementId,moduleId:'M',title:'Count must be non-negative.',condition:'count >= 0',conditionRole:'allowed',expectedEvidence:'Entry guard rejects negative count',supportedValidation:true,validationType:'numeric_guard'});
const ids=(prompt:string)=>[...prompt.matchAll(/^([A-E])\|M\|precondition\|/gm)].map(m=>m[1]);

describe('Phase 07 generation reliability',()=>{
  it('batches and preserves exact coverage across batches',async()=>{
    const transport=vi.fn(async(p:string)=>({cases:ids(p).map(candidate)}));
    const report=await generateCases(project,transport,3,2);
    expect(transport.mock.calls.map(([p])=>ids(p))).toEqual([['A','B'],['C','D'],['E']]);
    expect(report.coveredRequirements).toBe(5);
    expect(report.cases.map(c=>c.id)).toEqual(['CASE-1','CASE-2','CASE-3','CASE-4','CASE-5']);
    expect(report.cases.every(c=>c.conditionRole==='allowed')).toBe(true);
  });
  it('retries only missing requirements, not accepted cases',async()=>{
    const transport=vi.fn(async(p:string)=>({cases:ids(p).slice(0,1).map(candidate)}));
    const report=await generateCases({...project,requirements:project.requirements.slice(0,3)},transport,3,6);
    expect(transport.mock.calls.map(([p])=>ids(p))).toEqual([['A','B','C'],['B','C'],['C']]);
    expect(report.uncoveredRequirements).toEqual([]);
  });
  it('reports missing IDs after retries instead of fabricating cases',async()=>{
    const transport=vi.fn(async(p:string)=>({cases:ids(p).filter(id=>id==='A').map(candidate)}));
    const report=await generateCases({...project,requirements:project.requirements.slice(0,2)},transport,2,6);
    expect(report.uncoveredRequirements).toEqual(['B']);
    expect(report.coveragePercentage).toBe(50);
    expect(report.cases).toHaveLength(1);
  });
  it('keeps broad stories unsupported without invented entry guards',async()=>{
    const story={...project,requirements:[{id:'A',moduleId:'M',kind:'userStory' as const,text:'As a manager, I want to view transactions so that I can review activity.'}]};
    const report=await generateCases(story,async()=>({cases:[candidate('A')]}),2,6);
    expect(report.cases[0]).toMatchObject({supportedValidation:false,validationType:'unsupported',status:'unverified',title:story.requirements[0].text});
    expect(report.cases[0].condition).toMatch(/^Cannot verify/);
  });
  it('retries incorrect inclusive endpoints and preserves the corrected candidate',async()=>{
    const range={...project,requirements:[{id:'A',moduleId:'M',kind:'constraint' as const,text:'Count must be between 0 and 120 inclusive.'}]};
    const make=(condition:string)=>({...candidate('A'),title:range.requirements[0].text,condition});
    const transport=vi.fn().mockResolvedValueOnce({cases:[make('count > 0 && count <= 120')]}).mockResolvedValueOnce({cases:[make('count >= 0 && count <= 120')]});
    const report=await generateCases(range,transport,2,6);
    expect(transport).toHaveBeenCalledTimes(2);
    expect(report.cases[0]).toMatchObject({condition:'count >= 0 && count <= 120',supportedValidation:true});
  });
  it('rejects a case from the wrong module',()=>{
    expect(()=>validateCasesWithCoverage({cases:[{...candidate('A'),moduleId:'OTHER'}]},project)).toThrow(/Incorrect module/);
  });
});
