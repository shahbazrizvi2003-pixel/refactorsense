import { describe, it, expect } from 'vitest';
import { parsePython } from '../../src/parser/python-parser';
import { evaluateCandidates } from '../../src/validation/evidence';
import type { StaticCase } from '../../src/ai/generator';
import type { Requirement } from '../../src/requirements/types';
const check = async (condition:string, text:string, params:string, guards:string[], expected:string) => {
 const r:Requirement={id:'R',moduleId:'M',kind:'constraint',text};
 const c:StaticCase={id:'C',requirementId:'R',moduleId:'M',title:'Rule',condition,expectedEvidence:'Entry guard',status:'unverified'};
 const tree=await parsePython('def process('+params+'):\n'+guards.map(g=>'    if '+g+':\n        raise ValueError()\n').join('')+'    return True\n');
 try {expect(evaluateCandidates([c],tree.rootNode,[r])[0].status).toBe(expected);} finally {tree.delete();}
};
describe('Phase 05C live guard regressions',()=>{
 const blank='itemId != null && !itemId.trim().isEmpty()';
 it('null blank followed by membership',()=>check(blank,'Reject missing or blank item identifier','self, item_id: str',['item_id is None or not item_id.strip()','item_id in self.records'],'passed'));
 it('null blank followed by negative membership',()=>check(blank,'Reject missing or blank item identifier','self, item_id: str',['item_id is None or not item_id.strip()','item_id not in self.records'],'passed'));
 it('membership does not prove missing blank guard',()=>check(blank,'Reject missing or blank item identifier','self, item_id: str',['item_id is None','item_id in self.records'],'unverified'));
 it('reversed whole scalar with type guard',()=>check('days > 0','Days must be a whole number greater than zero','days: int',['type(days) is not int or days > 0'],'failed'));
 it('correct whole scalar with type guard',()=>check('days > 0','Days must be a whole number greater than zero','days: int',['type(days) is not int or days <= 0'],'passed'));
 it('mixed reversed scalar remains unknown',()=>check('days > 0','Days must be a whole number greater than zero','days: int, flag',['type(days) is not int or days > 0 or flag'],'unverified'));
 it('instance field boundary',()=>check('usedSlots < 50','Reject when used slots are 50 or more','self',['self.used_slots >= 50'],'passed'));
 it('instance field off by one',()=>check('usedSlots < 50','Reject when used slots are 50 or more','self',['self.used_slots > 50'],'failed'));
 it('unrelated instance field',()=>check('usedSlots < 50','Reject when used slots are 50 or more','self',['self.other_slots >= 50'],'unverified'));
 it('ambiguous field guards',()=>check('usedSlots < 50','Reject when used slots are 50 or more','self',['self.used_slots >= 50','self.usedSlots >= 50'],'unverified'));
});
